import React, { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { AlertTriangle, Bot, CheckCircle2, RotateCcw, Sparkles } from "lucide-react";
import { Badge } from "../../components/ui/Badge.jsx";
import Button from "../../components/ui/Button.jsx";
import { Card, CardHeader } from "../../components/ui/Card.jsx";
import Modal from "../../components/ui/Modal.jsx";
import { ChatSkeleton } from "../../components/ui/Skeleton.jsx";
import { PageHeader } from "../../components/ui/StateFeedback.jsx";
import { useToast } from "../../context/ToastContext.jsx";
import AssessmentProgressPanel from "../../features/triage/components/AssessmentProgressPanel.jsx";
import ChatComposer from "../../features/triage/components/ChatComposer.jsx";
import ChatMessageList from "../../features/triage/components/ChatMessageList.jsx";
import CollectedSymptomsPanel from "../../features/triage/components/CollectedSymptomsPanel.jsx";
import ConversationHistorySidebar from "../../features/triage/components/ConversationHistorySidebar.jsx";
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
    chatHistory,
    historyLoading,
    selectConversation,
    startNewConversation,
    deleteConversationById,
    aiEngineMeta,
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
        eyebrow="Gemini Conversational AI · EN / Hindi / Hinglish"
        title="Conversational Triage Assistant"
        subtitle="Describe symptoms naturally in English, Hindi, Hinglish, or casual text — asks one smart question at a time"
        action={
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={isEmergency || isTyping || apiLoading}
              onClick={handleSimulateRedFlag}
            >
              <AlertTriangle className="h-3.5 w-3.5 text-[#DC2626]" />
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
                  <Sparkles className="h-3.5 w-3.5" />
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
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800" role="alert">
          {apiError}
        </div>
      )}

      {isEmergency && <EmergencyAdvisoryBanner triggeredRules={state.safety.triggeredRules} />}

          <div className="grid gap-6 lg:grid-cols-12">
            <Card className="flex h-[68dvh] min-h-[420px] flex-col overflow-hidden border-indigo-200/60 shadow-[0_20px_50px_-16px_rgba(6,13,30,0.16)] sm:h-[600px] lg:col-span-8 lg:h-[640px]">
              <span
                aria-hidden="true"
                className="block h-[2px] w-full bg-gradient-to-r from-[#4F46E5] via-[#06B6D4] to-[#0D9488]"
              />
              <CardHeader
                className="bg-gradient-to-r from-[#060D1E]/[0.04] via-[#4F46E5]/[0.04] to-[#06B6D4]/[0.06]"
                title={
                  <span className="flex items-center gap-2.5">
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#060D1E] via-[#4F46E5] to-[#06B6D4] text-white shadow-sm">
                      <Bot className="h-4 w-4" />
                    </span>
                    Live Triage Conversation
                  </span>
                }
                subtitle={
                  isLiveApi
                    ? `Connected to Express + MongoDB + Independent Safety Engine · Engine: ${aiEngineMeta.provider}`
                    : triageEngine.info.note
                }
                action={
                  <div className="flex flex-wrap gap-1.5">
                    {isLiveApi ? (
                      <Badge tone="teal">
                        {aiEngineMeta.mode === "gemini-live" ? "Gemini AI + Safety + ML" : "Live AI + Safety + ML Engine"}
                      </Badge>
                    ) : (
                      <Badge tone="amber">Phase 1 Mock Rule Engine — not an LLM</Badge>
                    )}
                    <Badge tone="sky">EN / Hindi / Hinglish</Badge>
                  </div>
                }
              />

                {
                  apiLoading?(
            <ChatSkeleton />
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

          <div className="space-y-4 lg:col-span-4">
            {isLiveApi && (
              <ConversationHistorySidebar
                conversations={chatHistory}
                activeConversationId={sessionId}
                loading={historyLoading}
                onSelectConversation={selectConversation}
                onNewConversation={startNewConversation}
                onDeleteConversation={deleteConversationById}
              />
            )}

            <AssessmentProgressPanel
              stage={state.stage}
              stageProgress={stageProgress}
              checklist={checklist}
            />

            <SafetyStatusPanel safetySummary={safetySummary} />

          <CollectedSymptomsPanel state={state} />

          {(isCompleted || resultId) && (
              <Button className="w-full" size="lg" onClick={() => navigate(resolvedResultPath)}>
                <CheckCircle2 className="h-4 w-4" />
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
    </div >
  );
}
