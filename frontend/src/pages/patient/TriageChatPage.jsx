import React, { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { AlertTriangle, RotateCcw } from "lucide-react";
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

  const initialComplaint = location.state?.initialIntake?.chiefComplaint || "";
  const {
    state,
    isTyping,
    sendMessage,
    restart,
    stageProgress,
    checklist,
    safetySummary,
    isEmergency,
    isCompleted,
  } = useTriageConversation(initialComplaint);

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

      const handleConfirmRestart = () => {
        restart();
        setRestartModalOpen(false);
        addToast({
          type: "info",
          title: "Conversation Restarted",
          message: "All triage responses and collected symptoms have been cleared.",
        });
      };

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
                    disabled={isEmergency || isTyping}
                    onClick={handleSimulateRedFlag}
                  >
                    <AlertTriangle className="h-3.5 w-3.5 text-red-600" />
                    Simulate Red-Flag Advisory
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setRestartModalOpen(true)}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Restart Conversation
                  </Button>
                  <Button size="sm" onClick={() => navigate("/patient/triage/results/tri-101")}>
                    View Sample Triage Result
                  </Button>
                </div>
        }
      />

      {isEmergency && (
                  <EmergencyAdvisoryBanner triggeredRules={state.safety.triggeredRules} />
                )}

                <div className="grid gap-6 lg:grid-cols-3">
                    <Card className="flex h-[580px] flex-col lg:col-span-2">
                      <CardHeader
                        title="Live Triage Conversation"
                        subtitle={triageEngine.info.note}
                        action={
                          <div className="flex flex-wrap gap-1.5">
                            <Badge tone="amber">Phase 1 Mock Rule Engine — not an LLM</Badge>
                            <Badge tone="teal">EN / Hinglish</Badge>
                          </div>
                        }
                      />

                              <ChatMessageList messages={state.history} isTyping={isTyping} />

                      <ChatComposer
                        onSend={sendMessage}
                        isTyping={isTyping}
                        isEmergency={isEmergency}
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

                      {isCompleted && (
                        <Button
                          className="w-full"
                          onClick={() => navigate("/patient/triage/results/tri-101")}
                        >
                          View Triage Result (sample)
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
