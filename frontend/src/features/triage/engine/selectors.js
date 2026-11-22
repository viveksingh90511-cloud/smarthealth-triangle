/**
 * Pure UI state selectors for the Phase 1 Mock Triage Engine.
 */

import { SCREENING_PARTS, STAGES, STAGE_LABELS, STAGE_ORDER } from "./constants.js";
import { CONDITION_BY_KEY } from "./lexicon.js";

function slotStatus(isAnswered, currentQuestionId, slotId) {
  if (isAnswered) return "answered";
  if (currentQuestionId === slotId) return "current";
  return "pending";
}

function formatLabels(keys, map) {
  return keys.map((k) => map[k]?.label || k.replaceAll("_", " "));
}

/**
 * Derive stage stepper items for the UI progress panel.
 */
export function getStageProgress(state) {
  const isHalted = state.stage === STAGES.EMERGENCY_ESCALATED;
  const currentIdx = STAGE_ORDER.indexOf(state.stage);

  return STAGE_ORDER.map((stageKey, idx) => {
    let status = "pending";
    if (isHalted) {
      status = idx === 0 && state.chiefComplaint ? "done" : "halted";
    } else if (state.stage === STAGES.COMPLETED) {
      status = "done";
    } else if (idx < currentIdx) {
      status = "done";
    } else if (idx === currentIdx) {
      status = "current";
    }

    return {
      key: stageKey,
      label: STAGE_LABELS[stageKey],
      status,
    };
  });
}

/**
 * Derive completed vs pending question checklist for the sidebar panel.
 */
export function getQuestionChecklist(state) {
  const curId = state.currentQuestion?.id;
  const condLabels = formatLabels(state.medicalHistory.conditions, CONDITION_BY_KEY);
  const deniedCondLabels = formatLabels(state.medicalHistory.denied, CONDITION_BY_KEY);

  return [
    {
      id: "chief_complaint",
      label: "Chief complaint",
      status: slotStatus(Boolean(state.chiefComplaint), curId, "chief_complaint"),
      answerSummary: state.chiefComplaint || null,
    },
    {
      id: "screen_breathlessness",
      label: "Severe breathlessness check",
      status: slotStatus(state.screening.breathlessness !== null, curId, "emergency_screening"),
      answerSummary:
        state.screening.breathlessness === null
          ? null
          : state.screening.breathlessness
            ? "Reported YES"
            : "Denied",
    },
    {
      id: "screen_fainting",
      label: "Fainting / LOC check",
      status: slotStatus(state.screening.fainting !== null, curId, "emergency_screening"),
      answerSummary:
        state.screening.fainting === null
          ? null
          : state.screening.fainting
            ? "Reported YES"
            : "Denied",
    },
    {
      id: "screen_radiating",
      label: "Arm / jaw radiating pain check",
      status: slotStatus(state.screening.radiatingPain !== null, curId, "emergency_screening"),
      answerSummary:
        state.screening.radiatingPain === null
          ? null
          : state.screening.radiatingPain
            ? "Reported YES"
            : "Denied",
    },
    {
      id: "duration",
      label: "Symptom duration",
      status: slotStatus(state.duration !== null, curId, "duration"),
      answerSummary: state.duration?.text || null,
    },
    {
      id: "severity",
      label: "Severity rating (1–10)",
      status: slotStatus(state.severity !== null, curId, "severity"),
      answerSummary: state.severity
        ? `${state.severity.approximate ? "~" : ""}${state.severity.value}/10`
        : null,
    },
    {
      id: "fever",
      label: "Fever check",
      status: slotStatus(state.fever !== null, curId, "fever"),
      answerSummary: state.fever === null ? null : state.fever ? "Present" : "Absent",
    },
    {
      id: "other_symptoms",
      label: "Other associated symptoms",
      status: slotStatus(
        state.otherSymptomsAnswered,
        curId === "other_symptoms_detail" ? "other_symptoms" : curId,
        "other_symptoms"
      ),
      answerSummary: state.otherSymptomsAnswered ? "Collected" : null,
    },
    {
      id: "medical_history",
      label: "Medical history & conditions",
      status: slotStatus(
        state.medicalHistory.noneReported !== null ||
          state.medicalHistory.conditions.length > 0 ||
          state.medicalHistory.denied.length > 0,
        curId === "medical_history_detail" ? "medical_history" : curId,
        "medical_history"
      ),
      answerSummary:
        condLabels.length > 0
          ? condLabels.join(", ")
          : state.medicalHistory.noneReported
            ? "None reported"
            : deniedCondLabels.length > 0
              ? `No ${deniedCondLabels.join(", ")}`
              : null,
    },
  ];
}

/**
 * Derive accurate safety-check summary for the UI panel.
 * Never reports CLEAR unless all 3 screening items have explicitly been answered.
 */
export function getSafetySummary(state) {
  const { status, triggeredRules } = state.safety;
  const answeredCount = SCREENING_PARTS.filter(
    (p) => state.screening[p.key] !== null
  ).length;

  if (status === "EMERGENCY") {
    const ruleText = triggeredRules.map((r) => `${r.ruleId} (${r.label})`).join(", ");
    return {
      status,
      title: "Emergency advisory active",
      detail: `Triggered: ${ruleText}. Every message is scanned.`,
    };
  }
  if (status === "CLEAR") {
    return {
      status,
      title: "No red flags reported in screening answers (Phase 1 mock rules — not clinically validated)",
      detail: "All 3 baseline screening questions answered negatively. Every message is scanned.",
    };
  }
  if (status === "PARTIAL") {
    return {
      status,
      title: `Screening in progress — ${answeredCount} of 3 answered`,
      detail: "Remaining red-flag questions still pending. Every message is scanned.",
    };
  }
  return {
    status: "NOT_SCREENED",
    title: "Not yet screened",
    detail: "Awaiting explicit answers to emergency screening questions. Every message is scanned.",
  };
}
