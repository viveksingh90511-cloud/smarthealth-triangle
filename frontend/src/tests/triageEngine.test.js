import { describe, expect, it } from "vitest";
import {
  STAGES,
  appendAssistantMessages,
  createInitialState,
  processPatientMessage,
} from "../features/triage/engine/index.js";

function say(state, text) {
  const result = processPatientMessage(state, text);
  return {
    state: appendAssistantMessages(result.state, result.replies),
    reply: result.replies.map((m) => m.text).join(" "),
    result,
  };
}

describe("Phase 1 Mock Triage Conversation Engine", () => {
  it("Case 1: 'Hello' at initial complaint does not advance and asks for symptoms", () => {
    const s0 = createInitialState();
    const { state, reply } = say(s0, "Hello");
    expect(state.stage).toBe(STAGES.INITIAL_COMPLAINT);
    expect(reply).toContain("Hello! I am here to help");
    expect(reply).toContain("previous question");
  });

  it("Case 2: 'Hi' at emergency screening does not record negative safety and re-asks screening", () => {
    let { state } = say(createInitialState(), "I have dry cough and chest tightness for 4 days");
    expect(state.stage).toBe(STAGES.EMERGENCY_SCREENING);

    const res = say(state, "Hi");
    expect(res.state.stage).toBe(STAGES.EMERGENCY_SCREENING);
    expect(res.state.screening).toEqual({
      breathlessness: null,
      fainting: null,
      radiatingPain: null,
    });
    expect(res.state.safety.status).toBe("NOT_SCREENED");
    expect(res.reply).toContain("Could you please answer my previous question");
    expect(res.reply).toContain("severe shortness of breath at rest");
  });

  it("Case 3: 'heelo' at emergency screening does not mark no breathlessness", () => {
    let { state } = say(createInitialState(), "I have dry cough and chest tightness for 4 days");
    const res = say(state, "heelo");
    expect(res.state.stage).toBe(STAGES.EMERGENCY_SCREENING);
    expect(res.state.screening).toEqual({
      breathlessness: null,
      fainting: null,
      radiatingPain: null,
    });
    expect(res.state.safety.status).toBe("NOT_SCREENED");
    expect(res.reply).toContain("Could you please answer my previous question");
    expect(res.reply).toContain("severe shortness of breath at rest");
    expect(res.reply).not.toMatch(/no severe breathlessness/i);
  });

  it("Case 4: Irrelevant text ('I like cricket') clarifies duration and never clears safety", () => {
    let { state } = say(createInitialState(), "I have fever and cough");
    const badScreen = say(state, "I like cricket");
    expect(badScreen.state.safety.status).not.toBe("CLEAR");
    expect(badScreen.state.stage).toBe(STAGES.EMERGENCY_SCREENING);

    ({ state } = say(badScreen.state, "no"));
    expect(state.stage).toBe(STAGES.COLLECTING_DURATION);

    const badDuration = say(state, "I like cricket");
    expect(badDuration.reply).toBe(
      "I couldn't understand that as an answer. Could you tell me how many days you have experienced these symptoms?"
    );
    expect(badDuration.state.duration).toBeNull();
    expect(badDuration.state.stage).toBe(STAGES.COLLECTING_DURATION);
  });

  it("Case 5: Empty / whitespace message is ignored with unchanged history", () => {
    const s0 = createInitialState();
    const res = processPatientMessage(s0, "   ");
    expect(res.ignored).toBe(true);
    expect(res.state.history.length).toBe(s0.history.length);
  });

  it("Case 6: Valid yes/no on fever and ack-only 'ok' re-ask", () => {
    let { state } = say(createInitialState(), "I have cough for 3 days");
    ({ state } = say(state, "no"));
    ({ state } = say(state, "5"));
    expect(state.currentQuestion.id).toBe("fever");

    const ackOnly = say(state, "ok");
    expect(ackOnly.state.fever).toBeNull();
    expect(ackOnly.reply).toContain("Do you have fever?");

    const yesRes = say(ackOnly.state, "Yes");
    expect(yesRes.reply).toContain("I have recorded fever as present");
    expect(yesRes.state.fever).toBe(true);

    const noRes = say(ackOnly.state, "no");
    expect(noRes.state.fever).toBe(false);
  });

  it("Case 7: Partial answer ('No breathlessness.') tracks only breathlessness and asks remaining parts", () => {
    let { state } = say(createInitialState(), "I have dry cough for 4 days");
    const partial = say(state, "No breathlessness.");
    expect(partial.state.screening).toEqual({
      breathlessness: false,
      fainting: null,
      radiatingPain: null,
    });
    expect(partial.state.safety.status).toBe("PARTIAL");
    expect(partial.reply).toBe(
      "Thank you. Are you experiencing fainting or pain spreading to your arm or jaw?"
    );

    const done = say(partial.state, "no");
    expect(done.state.safety.status).toBe("CLEAR");
    expect(done.state.stage).toBe(STAGES.COLLECTING_SEVERITY);
  });

  it("Case 8: Invalid numerical severity ('15' and '0') rejects and '7' succeeds", () => {
    let { state } = say(createInitialState(), "I have cough for 3 days");
    ({ state } = say(state, "no"));
    expect(state.stage).toBe(STAGES.COLLECTING_SEVERITY);

    const high = say(state, "15");
    expect(high.reply).toBe("Please provide a number between 1 and 10.");
    expect(high.state.severity).toBeNull();

    const zero = say(high.state, "0");
    expect(zero.reply).toBe("Please provide a number between 1 and 10.");
    expect(zero.state.severity).toBeNull();

    const valid = say(zero.state, "7");
    expect(valid.state.severity?.value).toBe(7);
  });

  it("Case 9: Devanagari Hindi responses ('नहीं', 'हाँ', '3 दिन') work deterministically", () => {
    let { state } = say(createInitialState(), "I have cough");
    ({ state } = say(state, "नहीं"));
    expect(state.safety.status).toBe("CLEAR");
    expect(state.stage).toBe(STAGES.COLLECTING_DURATION);

    ({ state } = say(state, "3 दिन"));
    expect(state.duration?.days).toBe(3);
    expect(state.stage).toBe(STAGES.COLLECTING_SEVERITY);

    ({ state } = say(state, "6"));
    expect(state.currentQuestion.id).toBe("fever");

    ({ state } = say(state, "हाँ"));
    expect(state.fever).toBe(true);
  });

  it("Case 10: Hinglish complaint, screening denial, and medical history extraction", () => {
    let { state, result } = say(
      createInitialState(),
      "Mujhe 4 din se dry cough hai aur raat ko chest mein thoda tightness feel hota hai"
    );
    expect(result.emergency).toBe(false);
    expect(state.confirmedSymptoms).toContain("dry_cough");
    expect(state.confirmedSymptoms).toContain("chest_tightness");
    expect(state.duration?.days).toBe(4);
    expect(state.stage).toBe(STAGES.EMERGENCY_SCREENING);

    ({ state } = say(state, "nahi, aisa kuch nahi hai"));
    expect(state.safety.status).toBe("CLEAR");

    ({ state } = say(state, "6"));
    ({ state } = say(state, "nahi"));
    ({ state } = say(state, "nahi"));
    expect(state.stage).toBe(STAGES.COLLECTING_MEDICAL_HISTORY);

    const hist = say(state, "haan, mujhe asthma hai");
    expect(hist.reply).toContain("I have recorded asthma in your medical history");
    expect(hist.state.medicalHistory.conditions).toContain("asthma");
  });

  it("Case 11: Emergency detection triggers immediately across all stages and respects negation", () => {
    let { state } = say(createInitialState(), "I have cough for 2 days");
    ({ state } = say(state, "no"));
    expect(state.stage).toBe(STAGES.COLLECTING_SEVERITY);

    const emerg1 = say(state, "I suddenly fainted and my chest pain is spreading to my left arm");
    expect(emerg1.result.emergency).toBe(true);
    expect(emerg1.state.stage).toBe(STAGES.EMERGENCY_ESCALATED);
    const ruleIds = emerg1.state.safety.triggeredRules.map((r) => r.ruleId);
    expect(ruleIds).toContain("R-LOC-01");
    expect(ruleIds).toContain("R-CHEST-01");
    expect(emerg1.reply).toContain("112");

    const emergBreath = say(createInitialState(), "saans nahi aa rahi");
    expect(emergBreath.result.emergency).toBe(true);
    expect(emergBreath.state.safety.triggeredRules.map((r) => r.ruleId)).toContain("R-BREATH-01");

    const emergSuicide = say(createInitialState(), "I want to kill myself");
    expect(emergSuicide.result.emergency).toBe(true);
    expect(emergSuicide.state.safety.triggeredRules.map((r) => r.ruleId)).toContain("R-SUICIDE-01");
    expect(emergSuicide.reply).toContain("14416");

    let { state: sScreen } = say(createInitialState(), "I have headache");
    const bareYesScreen = say(sScreen, "yes");
    expect(bareYesScreen.result.emergency).toBe(true);

    const negatedFaint = say(sScreen, "no fainting");
    expect(negatedFaint.result.emergency).toBe(false);
    expect(negatedFaint.state.screening.fainting).toBe(false);
  });

  it("Case 12: User changes previous answers (duration, severity, and late emergency)", () => {
    let { state } = say(createInitialState(), "I have cough for 4 days");
    ({ state } = say(state, "no"));
    expect(state.stage).toBe(STAGES.COLLECTING_SEVERITY);

    const durUpdate = say(state, "Actually it has been 5 days, not 4");
    expect(durUpdate.state.duration?.days).toBe(5);
    expect(durUpdate.reply).toContain("updated");
    expect(durUpdate.state.stage).toBe(STAGES.COLLECTING_SEVERITY);

    ({ state } = say(durUpdate.state, "7"));
    ({ state } = say(state, "no"));
    ({ state } = say(state, "no"));
    expect(state.stage).toBe(STAGES.COLLECTING_MEDICAL_HISTORY);

    const sevUpdate = say(state, "actually my pain is 4 out of 10");
    expect(sevUpdate.state.severity?.value).toBe(4);
    expect(sevUpdate.reply).toContain("updated");
    expect(sevUpdate.state.stage).toBe(STAGES.COLLECTING_MEDICAL_HISTORY);

    const lateEmerg = say(sevUpdate.state, "actually I did faint");
    expect(lateEmerg.result.emergency).toBe(true);
    expect(lateEmerg.state.stage).toBe(STAGES.EMERGENCY_ESCALATED);
  });

  it("Prefills fever and duration from initial complaint and skips fever question later", () => {
    let { state } = say(createInitialState(), "hi, I have fever since yesterday");
    expect(state.fever).toBe(true);
    expect(state.duration?.days).toBe(1);

    ({ state } = say(state, "no"));
    expect(state.stage).toBe(STAGES.COLLECTING_SEVERITY);

    ({ state } = say(state, "5"));
    expect(state.currentQuestion.id).toBe("other_symptoms");
  });
});
