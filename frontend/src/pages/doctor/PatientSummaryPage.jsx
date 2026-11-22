import React, { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Bot, CheckCircle2, FileText, NotebookPen } from "lucide-react";
import { Badge, StatusBadge, UrgencyBadge } from "../../components/ui/Badge.jsx";
import Button from "../../components/ui/Button.jsx";
import { Card, CardContent, CardHeader } from "../../components/ui/Card.jsx";
import { PageHeader } from "../../components/ui/StateFeedback.jsx";
import { useToast } from "../../context/ToastContext.jsx";
import { MOCK_MEDICAL_REPORTS, MOCK_TRIAGE_SESSIONS } from "../../mocks/mockTriageData.js";

export default function PatientSummaryPage() {
  const { sessionId } = useParams();
  const navigate = useNavigate();
  const { addToast } = useToast();
  const session = MOCK_TRIAGE_SESSIONS.find((s) => s.id === sessionId) || MOCK_TRIAGE_SESSIONS[0];
  const [verified, setVerified] = useState(session.aiSummaryVerifiedByDoctor);

  const handleToggleVerify = () => {
    setVerified((prev) => !prev);
    addToast({
      type: "success",
      title: !verified ? "AI Summary Marked Clinician-Verified" : "Verification Removed",
      message: "Verification flags persist in Phase 8 Consultation Notes API.",
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Patient Triage Summary — ${session.patientName}`}
        subtitle={`Session ${session.id} · Age ${session.patientAge} · Authorized Doctor View`}
        action={
          <div className="flex gap-2">
            <Button size="sm" variant={verified ? "outline" : "primary"} onClick={handleToggleVerify}>
              <CheckCircle2 className="h-4 w-4" />
              {verified ? "Verified by Doctor" : "Mark AI Summary Verified"}
            </Button>
            <Button size="sm" variant="secondary" onClick={() => navigate("/doctor/notes")}>
              <NotebookPen className="h-4 w-4" />
              Add Consultation Note
            </Button>
          </div>
        }
      />

      <div className="flex items-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-xs text-sky-900">
        <Bot className="h-4 w-4 shrink-0 text-sky-700" />
        <span>
          <strong>AI-Generated Pre-Consultation Summary:</strong> Verify all symptoms, red flags,
          and medications directly with the patient during examination.
        </span>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title="Structured Clinical Handoff"
            action={<UrgencyBadge urgency={session.urgency} />}
          />
          <CardContent className="grid gap-4 text-sm sm:grid-cols-2">
            <div className="sm:col-span-2">
              <p className="text-xs font-semibold uppercase text-slate-500">Chief Complaint</p>
              <p className="mt-1 font-medium text-slate-900">{session.chiefComplaint}</p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase text-slate-500">Duration &amp; Severity</p>
              <p className="mt-1 text-slate-700">{session.duration} · {session.severity}</p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase text-slate-500">Recommended Specialization</p>
              <p className="mt-1 font-medium text-teal-700">{session.recommendedSpecialization}</p>
            </div>
            <div className="sm:col-span-2">
              <p className="text-xs font-semibold uppercase text-slate-500">Associated Symptoms</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {session.extractedSymptoms.map((sym) => (
                  <Badge key={sym} tone="teal">{sym}</Badge>
                ))}
              </div>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase text-slate-500">Medical History</p>
              <p className="mt-1 text-slate-700">{session.medicalHistory.join(", ") || "None"}</p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase text-slate-500">Current Medications</p>
              <p className="mt-1 text-slate-700">{session.currentMedications.join(", ") || "None"}</p>
            </div>
            <div className="sm:col-span-2">
              <p className="text-xs font-semibold uppercase text-slate-500">Possible Conditions (AI/ML Prototype — Non-Diagnostic)</p>
              <ul className="mt-1 list-disc pl-5 text-slate-700">
                {session.possibleConditions.map((c) => (
                  <li key={c.name}>{c.name} ({c.relevance} relevance)</li>
                ))}
              </ul>
            </div>
            <div className="sm:col-span-2">
              <p className="text-xs font-semibold uppercase text-slate-500">Important Unanswered Questions</p>
              <ul className="mt-1 list-disc pl-5 text-slate-700">
                {session.unansweredQuestions.map((q) => (
                  <li key={q}>{q}</li>
                ))}
              </ul>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader title="Uploaded Medical Reports" subtitle="OCR verification status shown clearly" />
          <CardContent className="space-y-3">
            {MOCK_MEDICAL_REPORTS.map((rep) => (
              <div key={rep.id} className="rounded-lg border border-slate-200 p-3 text-xs space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1 font-semibold text-slate-900">
                    <FileText className="h-3.5 w-3.5 text-teal-600" />
                    {rep.fileName}
                  </span>
                  <StatusBadge status={rep.status} />
                </div>
                <pre className="whitespace-pre-wrap rounded bg-slate-50 p-2 font-mono text-[11px] text-slate-700">
                  {rep.ocrText}
                </pre>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
