import React, { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { AlertTriangle, CheckCircle2, RotateCcw } from "lucide-react";
import { Badge } from "../../components/ui/Badge.jsx";
import Button from "../../components/ui/Button.jsx";
import { Card, CardHeader } from "../../components/ui/Card.jsx";
import Modal from "../../components/ui/Modal.jsx";
import { PageHeader } from "../../components/ui/StateFeedback.jsx";
import { useToast } from "../../context/ToastContext.jsx";
import AssessmentProgressPanel from "../../features/triage/components/AssessmentProgressPanel.jsx";
import ChatComposer from "../../features/triage/components/ChatComposer.jsx";
import ChatMessageList from "../../features/triage/components/ChatMessageList.jsx";
import CollectedSymptomsPanel from "../../features/triage/components/CollectedSymptomsPanel.jsx";
import EmergencyAdvisoryBanner from "../../features/triage/components/EmergencyAdvisoryBanner.jsx";
import SafetyStatusPanel from "../../features/triage/components/SafetyStatusPanel.jsx";
import { triageEngine } from "../../features/triage/engine/index.js";
import { useTriageConversation } from "../../features/triage/hooks/useTriageConversation.js";

export default function TriageChatPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { addToast } = useToast();

  const initialIntake = location.state?.initialIntake || "";
  const {
    state,
    isTyping,
    sendMessage,
    restart,
    completeEarly,
    stageProgress,
    checklist,
    safetySummary,
    isEmergency,
    isCompleted,
    isLiveApi,
    sessionId,
    resultId,
    apiLoading,
    apiError,
  } = useTriageConversation(initialIntake);

  const [restartModalOpen, setRestartModalOpen] = useState(false);

  // Clear navigation state after initialization so refreshing does not re-submit
  useEffect(() => {
    if (location.state?.initialIntake) {
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.pathname, location.state, navigate]);

  const handleSimulateRedFlag = () => {
    sendMessage("I fainted and my chest pain is spreading to my left arm");
  };

  const handleConfirmRestart = async () => {
    await restart();
    setRestartModalOpen(false);
    addToast({
      type: "info",
      title: "Conversation Restarted",
      message: "All triage responses and collected symptoms have been cleared.",
    });
  };

  const handleGenerateReportNow = async () => {
    const res = await completeEarly();
    const targetId = res?.result?._id || res?.session?._id || sessionId;
    if (targetId) {
      navigate(`/patient/triage/results/${targetId}`);
    }
  };

  const resolvedResultPath =
    resultId || sessionId
      ? `/patient/triage/results/${resultId || sessionId}`
      : "/patient/triage/results/tri-101";

  return (
    <div className="space-y-5">
      <PageHeader
        title="Conversational Triage Assistant"
        subtitle="Multi-turn symptom assessment (EN + Hindi/Hinglish) — asks one focused question per turn"
        action={
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={isEmergency || isTyping || apiLoading}
              onClick={handleSimulateRedFlag}
            >
              <AlertTriangle className="h-3.5 w-3.5 text-red-600" />
              Simulate Red-Flag Advisory
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={apiLoading}
              onClick={() => setRestartModalOpen(true)}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Restart Conversation
            </Button>
            {isLiveApi ? (
              resultId || isCompleted || isEmergency ? (
                <Button size="sm" onClick={() => navigate(resolvedResultPath)}>
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  View ML Triage Result
                </Button>
              ) : (
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={isTyping || apiLoading || !state.confirmedSymptoms.length}
                  onClick={handleGenerateReportNow}
                >
                  Complete &amp; Analyze
                </Button>
              )
            ) : (
              <Button size="sm" onClick={() => navigate("/patient/triage/results/tri-101")}>
                View Sample Triage Result
              </Button>
            )}
          </div>
        }
      />

      {apiError && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-800" role="alert">
          {apiError}
        </div>
      )}

      {isEmergency && <EmergencyAdvisoryBanner triggeredRules={state.safety.triggeredRules} />}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="flex h-[580px] flex-col lg:col-span-2">
          <CardHeader
            title="Live Triage Conversation"
            subtitle={
              isLiveApi
                ? "Connected to Express + MongoDB + Independent Safety Engine + FastAPI ML & Gemini extractor."
                : triageEngine.info.note
            }
            action={
              <div className="flex flex-wrap gap-1.5">
                {isLiveApi ? (
                  <Badge tone="teal">Live AI + Safety + ML Engine</Badge>
                ) : (
                  <Badge tone="amber">Phase 1 Mock Rule Engine — not an LLM</Badge>
                )}
                <Badge tone="teal">EN / Hinglish</Badge>
              </div>
            }
          />

          {apiLoading ? (
            <div className="flex flex-1 items-center justify-center bg-slate-50/70 text-sm text-slate-500">
              Initializing live triage session...
            </div>
          ) : (
            <ChatMessageList messages={state.history} isTyping={isTyping} />
          )}

          <ChatComposer
            onSend={sendMessage}
            isTyping={isTyping || apiLoading}
            isEmergency={isEmergency}
            isLiveApi={isLiveApi}
          />
        </Card>

        <div className="space-y-4">
          <AssessmentProgressPanel
            stage={state.stage}
            stageProgress={stageProgress}
            checklist={checklist}
          />

          <SafetyStatusPanel safetySummary={safetySummary} />

          <CollectedSymptomsPanel state={state} />

          {(isCompleted || resultId) && (
            <Button className="w-full" onClick={() => navigate(resolvedResultPath)}>
              {isLiveApi ? "Open Full ML Triage Report" : "View Triage Result (sample)"}
            </Button>
          )}
        </div>
      </div>

      <Modal
        open={restartModalOpen}
        title="Restart conversation?"
        description="This clears the current conversation and collected answers."
        confirmText="Yes, Restart"
        confirmVariant="danger"
        onClose={() => setRestartModalOpen(false)}
        onConfirm={handleConfirmRestart}
      />
    </div>
  );
}
