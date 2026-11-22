import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { STAGES, triageEngine } from "../engine/index.js";

export const ASSISTANT_TYPING_DELAY_MS = 500;
export const TRIAGE_STORAGE_KEY = "sht_phase1_triage_conversation_v1";

function loadInitialState(initialComplaint) {
  if (typeof initialComplaint === "string" && initialComplaint.trim()) {
    const base = triageEngine.createInitialState();
    const res = triageEngine.processPatientMessage(base, initialComplaint);
    return triageEngine.appendAssistantMessages(res.state, res.replies);
  }

  try {
    const raw = sessionStorage.getItem(TRIAGE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.schemaVersion === 1 && Array.isArray(parsed.history)) {
        return parsed;
      }
    }
  } catch {
    // Ignore corrupt sessionStorage payloads
  }

  return triageEngine.createInitialState();
}

export function useTriageConversation(initialComplaint = "") {
  const [state, setState] = useState(() => loadInitialState(initialComplaint));
  const [isTyping, setIsTyping] = useState(false);

  const stateRef = useRef(state);
  const busyRef = useRef(false);
  const timerRef = useRef(null);

  useEffect(() => {
    stateRef.current = state;
    try {
      sessionStorage.setItem(TRIAGE_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota issues
    }
  }, [state]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const sendMessage = useCallback((rawText) => {
    const trimmed = typeof rawText === "string" ? rawText.trim() : "";
    const curState = stateRef.current;

    if (!trimmed || busyRef.current || curState.stage === STAGES.EMERGENCY_ESCALATED) {
      return false;
    }

    const result = triageEngine.processPatientMessage(curState, trimmed);
    if (result.ignored) return false;

    // Emergency advisories bypass artificial typing delay so care is never delayed
    if (result.emergency) {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      const escalatedState = triageEngine.appendAssistantMessages(result.state, result.replies);
      stateRef.current = escalatedState;
      busyRef.current = false;
      setIsTyping(false);
      setState(escalatedState);
      return true;
    }

    busyRef.current = true;
    stateRef.current = result.state;
    setIsTyping(true);
    setState(result.state);

    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      setState((prev) => {
        const updated = triageEngine.appendAssistantMessages(prev, result.replies);
        stateRef.current = updated;
        return updated;
      });
      busyRef.current = false;
      setIsTyping(false);
    }, ASSISTANT_TYPING_DELAY_MS);

    return true;
  }, []);

  const restart = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    busyRef.current = false;
    setIsTyping(false);
    try {
      sessionStorage.removeItem(TRIAGE_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    const fresh = triageEngine.createInitialState();
    stateRef.current = fresh;
    setState(fresh);
  }, []);

  const stageProgress = useMemo(() => triageEngine.getStageProgress(state), [state]);
  const checklist = useMemo(() => triageEngine.getQuestionChecklist(state), [state]);
  const safetySummary = useMemo(() => triageEngine.getSafetySummary(state), [state]);

  return {
    state,
    isTyping,
    sendMessage,
    restart,
    stageProgress,
    checklist,
    safetySummary,
    isEmergency: state.stage === STAGES.EMERGENCY_ESCALATED,
    isCompleted: state.stage === STAGES.COMPLETED,
  };
}
