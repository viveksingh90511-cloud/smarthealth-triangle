import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  completeTriageSession,
  deleteTriageConversation,
  getTriageChatHistory,
  getTriageSession,
  sendTriageChatMessage,
} from "../../../api/triageApi.js";
import { useAuth } from "../../../context/AuthContext.jsx";
import { STAGES, triageEngine } from "../engine/index.js";

export const ASSISTANT_TYPING_DELAY_MS = 500;
export const TRIAGE_STORAGE_KEY = "sht_phase1_triage_conversation_v1";
export const LIVE_SESSION_STORAGE_KEY = "sht_active_triage_session_id";

  const LIVE_WELCOME_MESSAGE = {
    id: "live-welcome-intro",
    sender: "ASSISTANT",
    text: "Hello! I am your Smart Health Triage AI assistant (English, Hindi & Hinglish). Tell me naturally how you feel—for example, 'mere pet me dard h', 'I have fever and headache', or pick an example below.",
    timestamp: "",
    meta: { stage: STAGES.INITIAL_COMPLAINT, kind: "QUESTION", engine: "live-api" },
  };

  function formatClock(dateVal) {
    try {
      const dt = dateVal ? new Date(dateVal) : new Date();
      return dt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    } catch {
      return "";
    }
  }

    export function mapBackendSessionToUiState(session, messages = [], isLiveApi = true) {
      if (!session) {
        if (!isLiveApi) return triageEngine.createInitialState();
        return {
          ...triageEngine.createInitialState(),
          schemaVersion: 2,
          engineId: "live-api",
          memory: null,
          history: [{ ...LIVE_WELCOME_MESSAGE, timestamp: formatClock() }],
        };
      }

        const s = session.structuredState || {};
        const hasDuration = Boolean(s.duration && (s.duration.text || s.duration.value !== null));
        const hasSeverity = Boolean(s.severity && typeof s.severity.value === "number");

          const mappedMessages = (Array.isArray(messages) ? messages : []).map((m, idx) => ({
            id: m._id || m.id || `live-msg-${m.turnNumber || idx + 1}`,
            sender: m.sender || "ASSISTANT",
            text: m.text || "",
            timestamp: formatClock(m.createdAt),
            meta: {
              stage: m.stage || session.stage,
              kind: m.kind || "INFO",
              engine: isLiveApi ? "live-api" : triageEngine.info.id,
              structuredData: m.structuredData || null,
              aiMeta: m.aiMeta || null,
            },
          }));

          return {
            schemaVersion: 2,
            engineId: isLiveApi ? "live-api" : triageEngine.info.id,
            stage: session.stage || STAGES.INITIAL_COMPLAINT,
            currentQuestion: session.currentQuestion || {
              id: "chief_complaint",
              text: "What is bothering you today?",
              expectedAnswerType: "FREE_TEXT_COMPLAINT",
            },
            chiefComplaint: session.chiefComplaint || "",
            screening: {
              breathlessness: s.screening?.breathlessness ?? null,
              fainting: s.screening?.fainting ?? null,
              radiatingPain: s.screening?.radiatingPain ?? null,
            },
            duration: hasDuration ? s.duration : null,
            severity: hasSeverity ? s.severity : null,
            fever: s.fever ?? null,
            otherSymptomsAnswered: Boolean(s.otherSymptomsAnswered),
            awaitingOtherSymptomDetail: Boolean(s.awaitingOtherSymptomDetail),
            medicalHistory: {
              conditions: Array.isArray(s.medicalHistory?.conditions) ? s.medicalHistory.conditions : [],
              denied: Array.isArray(s.medicalHistory?.denied) ? s.medicalHistory.denied : [],
              noneReported: s.medicalHistory?.noneReported ?? null,
            },
            awaitingConditionDetail: Boolean(s.awaitingConditionDetail),
            confirmedSymptoms: Array.isArray(s.confirmedSymptoms) ? s.confirmedSymptoms : [],
            deniedSymptoms: Array.isArray(s.deniedSymptoms) ? s.deniedSymptoms : [],
            currentMedications: Array.isArray(s.currentMedications) ? s.currentMedications : [],
            memory: session.memory || null,
            safety: {
              status: s.safetyStatus || "NOT_SCREENED",
              triggeredRules: Array.isArray(s.triggeredRedFlags) ? s.triggeredRedFlags : [],
            },
            history: mappedMessages.length > 0 ? mappedMessages : [{ ...LIVE_WELCOME_MESSAGE, timestamp: formatClock() }],
            turnCount: session.turnCount || 0,
          };
        }

        function loadInitialPreviewState(initialInput) {
          const initialComplaint =
            typeof initialInput === "string"
              ? initialInput
              : initialInput?.chiefComplaint || "";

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

        export function useTriageConversation(initialInput = "") {
          const { isPreviewMode } = useAuth();

          // Preview state (unchanged for preview mode + triageChat.test.jsx)
          const [previewState, setPreviewState] = useState(() =>
            isPreviewMode ? loadInitialPreviewState(initialInput) : triageEngine.createInitialState()
          );

          // Live API state
          const [liveSession, setLiveSession] = useState(() =>
            !isPreviewMode && initialInput && typeof initialInput === "object" && initialInput.session
              ? initialInput.session
              : null
          );
          const [liveMessages, setLiveMessages] = useState(() =>
            !isPreviewMode && initialInput && typeof initialInput === "object" && Array.isArray(initialInput.messages)
              ? initialInput.messages
              : []
          );
          const [liveResult, setLiveResult] = useState(() =>
            !isPreviewMode && initialInput && typeof initialInput === "object" ? initialInput.result || null : null
          );
          const [chatHistory, setChatHistory] = useState([]);
          const [historyLoading, setHistoryLoading] = useState(false);
          const [aiEngineMeta, setAiEngineMeta] = useState({ provider: "gemini", mode: "ready" });
          const [apiLoading, setApiLoading] = useState(
            !isPreviewMode && !(initialInput && typeof initialInput === "object" && initialInput.session)
          );
          const [apiError, setApiError] = useState("");
          const [isTyping, setIsTyping] = useState(false);

          const stateRef = useRef(previewState);
          const busyRef = useRef(false);
          const timerRef = useRef(null);
          const liveInitRef = useRef(false);

          useEffect(() => {
            if (!isPreviewMode) return;
            stateRef.current = previewState;
            try {
              sessionStorage.setItem(TRIAGE_STORAGE_KEY, JSON.stringify(previewState));
            } catch {
              // Ignore storage quota issues
            }
          }, [previewState, isPreviewMode]);

        useEffect(() => {
          return () => {
            if (timerRef.current) clearTimeout(timerRef.current);
          };
        }, []);

          const refreshHistory = useCallback(async () => {
            if (isPreviewMode) return;
            setHistoryLoading(true);
            try {
              const res = await getTriageChatHistory();
              setChatHistory(res.conversations || res.sessions || []);
            } catch {
              // Non-blocking history fetch
            } finally {
              setHistoryLoading(false);
            }
          }, [isPreviewMode]);

          useEffect(() => {
            if (isPreviewMode || liveInitRef.current) return;
            liveInitRef.current = true;
            let cancelled = false;

            async function initLive() {
              refreshHistory();

                if (initialInput && typeof initialInput === "object" && initialInput.session?._id) {
                  try {
                    sessionStorage.setItem(LIVE_SESSION_STORAGE_KEY, initialInput.session._id);
                  } catch {
                    // Ignore
                  }
              setApiLoading(false);
              return;
            }

            setApiLoading(true);
            setApiError("");

              const intakeComplaint =
                typeof initialInput === "string"
                  ? initialInput.trim()
                  : initialInput?.chiefComplaint?.trim() || "";
              const intakeLang =
                typeof initialInput === "object" && initialInput?.language === "en" ? "en" : "hi-en";

              try {
                if (intakeComplaint) {
                  const res = await sendTriageChatMessage({
                    message: intakeComplaint,
                    language: intakeLang,
                  });
                  if (cancelled) return;
                  setLiveSession(res.session);
                  setLiveMessages(res.messages || []);
                  setLiveResult(res.result || null);
                  if (res.aiProvider) setAiEngineMeta({ provider: res.aiProvider, mode: res.aiMode || "live" });
                  try {
                    sessionStorage.setItem(LIVE_SESSION_STORAGE_KEY, res.conversationId || res.session._id);
                  } catch {
                    // Ignore
                  }
                  refreshHistory();
                  setApiLoading(false);
                  return;
                }

                  const savedId = sessionStorage.getItem(LIVE_SESSION_STORAGE_KEY);
                  if (savedId) {
                    try {
                      const loaded = await getTriageSession(savedId);
                      if (cancelled) return;
                      setLiveSession(loaded.session);
                      setLiveMessages(loaded.messages || []);
                      setLiveResult(loaded.result || null);
                      setApiLoading(false);
                      return;
                    } catch {
                      sessionStorage.removeItem(LIVE_SESSION_STORAGE_KEY);
                    }
                  }

                  // Ready immediately for first natural message without creating blank DB row upfront
                  if (!cancelled) {
                    setLiveSession(null);
                    setLiveMessages([]);
                    setLiveResult(null);
                  }
                } catch (err) {
                  if (!cancelled) {
                    setApiError(err.message || "Unable to connect to conversational triage service.");
                  }
                } finally {
                  if (!cancelled) setApiLoading(false);
                }
              }

              initLive();
              return () => {
                cancelled = true;
              };
            }, [isPreviewMode, initialInput, refreshHistory]);

              const liveUiState = useMemo(
                () => (isPreviewMode ? previewState : mapBackendSessionToUiState(liveSession, liveMessages, true)),
                [isPreviewMode, previewState, liveSession, liveMessages]
              );

              const state = isPreviewMode ? previewState : liveUiState;

  const sendMessage = useCallback(
            (rawText) => {
              const trimmed = typeof rawText === "string" ? rawText.trim() : "";

          if (isPreviewMode) {
            const curState = stateRef.current;
            if (!trimmed || busyRef.current || curState.stage === STAGES.EMERGENCY_ESCALATED) {
              return false;
            }

            const result = triageEngine.processPatientMessage(curState, trimmed);
            if (result.ignored) return false;

            if (result.emergency) {
              if (timerRef.current) {
                clearTimeout(timerRef.current);
                timerRef.current = null;
              }
              const escalatedState = triageEngine.appendAssistantMessages(result.state, result.replies);
              stateRef.current = escalatedState;
              busyRef.current = false;
              setIsTyping(false);
              setPreviewState(escalatedState);
              return true;
            }

                busyRef.current = true;
                stateRef.current = result.state;
                setIsTyping(true);
                setPreviewState(result.state);

                  timerRef.current = setTimeout(() => {
                    timerRef.current = null;
                    setPreviewState((prev) => {
                      const updated = triageEngine.appendAssistantMessages(prev, result.replies);
                      stateRef.current = updated;
                      return updated;
                    });
                    busyRef.current = false;
                    setIsTyping(false);
                  }, ASSISTANT_TYPING_DELAY_MS);

                  return true;
                }

                // Live Gemini + Safety + ML conversational endpoint (/api/triage/chat)
                if (!trimmed || busyRef.current || liveSession?.stage === STAGES.EMERGENCY_ESCALATED) {
                  return false;
                }

                busyRef.current = true;
                setIsTyping(true);
                setApiError("");

                const optimisticMsg = {
                  _id: `opt-${Date.now()}`,
                  sender: "PATIENT",
                  text: trimmed,
                  stage: liveSession?.stage || STAGES.INITIAL_COMPLAINT,
                  kind: "INFO",
                  createdAt: new Date().toISOString(),
                };
                setLiveMessages((prev) => [...prev, optimisticMsg]);

      sendTriageChatMessage({
                message: trimmed,
                conversationId: liveSession?._id || null,
                language: liveSession?.language || "hi-en",
              })
                .then((res) => {
                  setLiveSession(res.session);
                  setLiveMessages(res.messages || []);
                  if (res.result) setLiveResult(res.result);
                  if (res.aiProvider) {
                    setAiEngineMeta({ provider: res.aiProvider, mode: res.aiMode || "live" });
                  }
                  const nextId = res.conversationId || res.session?._id;
                  if (nextId) {
                    try {
                      sessionStorage.setItem(LIVE_SESSION_STORAGE_KEY, nextId);
                    } catch {
                      // Ignore
                    }
                  }
                  refreshHistory();
                })
                .catch((err) => {
                  setApiError(err.message || "Failed to send message.");
                  setLiveMessages((prev) => prev.filter((m) => m._id !== optimisticMsg._id));
                })
                .finally(() => {
                  busyRef.current = false;
                  setIsTyping(false);
                });

            return true;
          },
          [isPreviewMode, liveSession, refreshHistory]
  );

          const selectConversation = useCallback(async (conversationId) => {
            if (isPreviewMode || !conversationId) return;
            setApiLoading(true);
            setApiError("");
            try {
              const loaded = await getTriageSession(conversationId);
              setLiveSession(loaded.session);
              setLiveMessages(loaded.messages || []);
              setLiveResult(loaded.result || null);
              try {
                sessionStorage.setItem(LIVE_SESSION_STORAGE_KEY, conversationId);
              } catch {
                // Ignore
              }
            } catch (err) {
              setApiError(err.message || "Unable to load selected conversation.");
            } finally {
              setApiLoading(false);
            }
          }, [isPreviewMode]);

          const startNewConversation = useCallback(() => {
            if (isPreviewMode) return;
            try {
              sessionStorage.removeItem(LIVE_SESSION_STORAGE_KEY);
            } catch {
              // Ignore
            }
            setLiveSession(null);
            setLiveMessages([]);
            setLiveResult(null);
            setApiError("");
          }, [isPreviewMode]);

          const deleteConversationById = useCallback(
            async (conversationId) => {
              if (isPreviewMode || !conversationId) return;
              try {
                await deleteTriageConversation(conversationId);
                setChatHistory((prev) => prev.filter((c) => (c.conversationId || c._id) !== conversationId));
                if (liveSession?._id === conversationId) {
                  startNewConversation();
                }
              } catch (err) {
                setApiError(err.message || "Unable to delete conversation.");
              }
            },
            [isPreviewMode, liveSession?._id, startNewConversation]
          );

              const completeEarly = useCallback(async () => {
                if (isPreviewMode || !liveSession?._id) return null;
                setIsTyping(true);
                setApiError("");
                try {
                  const res = await completeTriageSession(liveSession._id);
                  setLiveSession(res.session);
                  if (res.result) setLiveResult(res.result);
                  return res;
                } catch (err) {
                  setApiError(err.message || "Unable to complete triage session.");
                  return null;
                } finally {
                  setIsTyping(false);
                }
              }, [isPreviewMode, liveSession]);

              const restart = useCallback(async () => {
                if (timerRef.current) {
                  clearTimeout(timerRef.current);
                  timerRef.current = null;
                }
                busyRef.current = false;
                setIsTyping(false);

                if (isPreviewMode) {
                  try {
                    sessionStorage.removeItem(TRIAGE_STORAGE_KEY);
                  } catch {
                    // Ignore
                  }
                  const fresh = triageEngine.createInitialState();
                  stateRef.current = fresh;
                  setPreviewState(fresh);
                  return;
                }

                  if (liveSession?._id) {
                    await deleteConversationById(liveSession._id);
                  } else {
                    startNewConversation();
                  }
            }, [isPreviewMode, liveSession?._id, deleteConversationById, startNewConversation]);

          const stageProgress = useMemo(() => triageEngine.getStageProgress(state), [state]);
          const checklist = useMemo(() => triageEngine.getQuestionChecklist(state), [state]);
          const safetySummary = useMemo(() => {
            const base = triageEngine.getSafetySummary(state);
            if (!isPreviewMode && base.status === "CLEAR") {
              return {
                ...base,
                title: "No red flags detected (Safety Engine + Gemini active)",
              };
            }
            return base;
          }, [state, isPreviewMode]);

          const resultId =
            liveResult?._id ||
            (typeof liveSession?.resultId === "object" ? liveSession?.resultId?._id : liveSession?.resultId) ||
            null;

          return {
            state,
            isTyping,
            sendMessage,
            restart,
            completeEarly,
            chatHistory,
            historyLoading,
            selectConversation,
            startNewConversation,
            deleteConversationById,
            aiEngineMeta,
            stageProgress,
            checklist,
            safetySummary,
            isEmergency: state.stage === STAGES.EMERGENCY_ESCALATED,
            isCompleted: state.stage === STAGES.COMPLETED,
            isLiveApi: !isPreviewMode,
            sessionId: liveSession?._id || null,
            resultId,
            liveResult,
            apiLoading,
            apiError,
          };
        }
