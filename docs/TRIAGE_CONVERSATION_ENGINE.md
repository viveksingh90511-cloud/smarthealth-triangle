# Smart Health Triage — Phase 1 Mock Conversation Engine

> **Status & Scope:** Deterministic rule-based frontend engine (`mock-rules-v1`) built for Phase 1 UI validation. **Not an LLM and not clinically validated.** In **Phase 3**, the Gemini structured-JSON conversational engine replaces this mock behind `frontend/src/features/triage/engine/index.js`, and in **Phase 4**, the independent backend Emergency Safety Engine becomes authoritative.

---

## 1. Purpose

Early UI mockups often blindly advance a script on every message—causing unrelated inputs like `"heelo"` or `"I like cricket"` to be falsely recorded as negative clinical answers. This engine enforces a **strict state machine** where:
- Every patient message is scanned for emergency red flags **first**, before stage logic runs.
- Invalid, greeting, or off-topic responses **never** mutate clinical fields or clear safety checks.
- Multi-part screening questions track each part independently.
- Already-answered details (e.g., duration or fever mentioned in the opening complaint) are prefilled and skipped later, and patients can correct earlier answers mid-chat.

---

## 2. State Machine Diagram

```mermaid
stateDiagram-v2
    [*] --> INITIAL_COMPLAINT
    INITIAL_COMPLAINT --> EMERGENCY_SCREENING: Valid symptom extracted
    EMERGENCY_SCREENING --> COLLECTING_DURATION: All 3 screening parts answered NO
    EMERGENCY_SCREENING --> COLLECTING_SEVERITY: Screening clear & duration prefilled
    COLLECTING_DURATION --> COLLECTING_SEVERITY: Valid duration parsed
    COLLECTING_SEVERITY --> COLLECTING_ASSOCIATED_SYMPTOMS: Integer 1..10 parsed
    COLLECTING_ASSOCIATED_SYMPTOMS --> COLLECTING_MEDICAL_HISTORY: Fever & other symptoms answered
    COLLECTING_MEDICAL_HISTORY --> COMPLETED: Conditions or none recorded

    INITIAL_COMPLAINT --> EMERGENCY_ESCALATED: Red flag detected
    EMERGENCY_SCREENING --> EMERGENCY_ESCALATED: Red flag or YES to screening
    COLLECTING_DURATION --> EMERGENCY_ESCALATED: Red flag detected
    COLLECTING_SEVERITY --> EMERGENCY_ESCALATED: Red flag detected
    COLLECTING_ASSOCIATED_SYMPTOMS --> EMERGENCY_ESCALATED: Red flag detected
    COLLECTING_MEDICAL_HISTORY --> EMERGENCY_ESCALATED: Red flag detected
    COMPLETED --> EMERGENCY_ESCALATED: Late red flag detected
```

---

## 3. Per-Message Processing Order

1. **Empty Check**: Whitespace-only strings are ignored with zero state mutation.
2. **Escalation Lock**: If already in `EMERGENCY_ESCALATED`, repeat the emergency advisory and keep normal chat paused.
3. **Priority Safety Scan (`scanForRedFlags`)**: Scans all clauses for breathing distress (`R-BREATH-01`), chest pain with concerning features (`R-CHEST-01`), stroke signs (`R-STROKE-01`), severe bleeding (`R-BLEED-01`), loss of consciousness (`R-LOC-01`), anaphylaxis (`R-ANAPH-01`), and self-harm (`R-SUICIDE-01`).
4. **Global Extraction**: Extracts symptoms, conditions, conversational intent (`GREETING`, `SMALL_TALK`, `ACK_ONLY`), and correction markers.
5. **Partial Screening & Prefill / Corrections**: Updates unasked/corrected duration, severity, fever, or medical history without dropping the current question.
6. **Current Question Validation**: Accepts or clarifies the expected answer type (`FREE_TEXT_COMPLAINT`, `MULTI_PART_YES_NO`, `DURATION`, `SEVERITY_1_10`, `YES_NO`, `SYMPTOM_LIST_OR_NONE`, `CONDITION_LIST_OR_NONE`).
7. **Stage Transition**: Advances to the next missing slot and emits one focused question.

---

## 4. Partial Screening, Corrections & Multilingual Support

- **Partial Screening**: Answering `"No breathlessness."` sets only `screening.breathlessness = false` (`safety.status = "PARTIAL"`) and re-asks only `fainting` and `pain spreading to your arm or jaw`.
- **Corrections**: Messages containing markers like `"actually"`, `"sorry"`, `"i meant"`, or `"galti se"` update the targeted prior field (or escalate immediately if a red flag is newly reported) and re-ask the active question.
- **English, Hinglish & Devanagari**: Space-padded Unicode matching (`containsPhrase`) preserves `\p{M}` combining vowel marks (matras) and recognizes phrases like `"हाँ"`, `"नहीं"`, `"3 दिन"`, `"Mujhe 4 din se dry cough hai"`, `"nahi, aisa kuch nahi hai"`, and `"haan, mujhe asthma hai"`.

---

## 5. Running the Engine & Chat Tests

```powershell
cd frontend
npm test
npm run build
```

---

## 6. Documented Limitations

- **Keyword & Pattern Rules**: Relies on finite lexicons rather than semantic NLU; uncommon phrasing or misspellings outside greeting tolerance may trigger clarification.
- **Clause-Level Negation**: Splitting splits on punctuation and words like `and`/`but`/`aur`/`lekin` (not `or`). A phrase such as `"no breathlessness and fainting"` is conservatively interpreted as `breathlessness: false` and `fainting: true` (safety-first).
- **Not Clinically Validated**: Intended strictly as a Phase 1 UI/UX research prototype.

---

## 7. B.Tech CSE Learning Notes

- **What it does**: Validates conversational inputs against expected clinical slots before advancing, while enforcing an independent priority safety check on every turn.
- **Why pure JS reducer + hook**: Keeping the engine pure (no React imports) in `engine/` lets Vitest run dozens of clinical/edge-case scenarios in milliseconds and makes swapping in the Phase 3 Gemini backend trivial via `engine/index.js`.
- **Data Flow**: `ChatComposer` -> `useTriageConversation.sendMessage()` -> `triageEngine.processPatientMessage()` -> immediate `SYSTEM` alert if emergency, or 500 ms `TypingIndicator` -> `appendAssistantMessages()` -> `sessionStorage` + UI side panels.
- **Important Files**:
  - `frontend/src/features/triage/engine/constants.js`
  - `frontend/src/features/triage/engine/textUtils.js`
  - `frontend/src/features/triage/engine/lexicon.js`
  - `frontend/src/features/triage/engine/parsers.js`
  - `frontend/src/features/triage/engine/mockSafetyRules.js`
  - `frontend/src/features/triage/engine/mockTriageEngine.js`
  - `frontend/src/features/triage/hooks/useTriageConversation.js`
  - `frontend/src/pages/patient/TriageChatPage.jsx`
- **Common Errors & Solutions**:
  - *Devanagari text not matching*: Never use regex `\b` on Unicode Devanagari or strip `\p{M}` combining marks in normalization; always use `containsPhrase`.
  - *React StrictMode double messages*: Initialize initial complaint state lazily inside `useState(() => ...)` rather than inside `useEffect`.
