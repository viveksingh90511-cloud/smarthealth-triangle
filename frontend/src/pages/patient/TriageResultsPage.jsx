import React from "react";
import { useNavigate, useParams } from "react-router-dom";
import { AlertCircle, CalendarPlus, ShieldCheck, Stethoscope } from "lucide-react";
import { Badge, UrgencyBadge } from "../../components/ui/Badge.jsx";
import Button from "../../components/ui/Button.jsx";
import { Card, CardContent, CardHeader } from "../../components/ui/Card.jsx";
import { DisclaimerBanner, PageHeader } from "../../components/ui/StateFeedback.jsx";
import { MOCK_TRIAGE_SESSIONS } from "../../mocks/mockTriageData.js";

export default function TriageResultsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const session = MOCK_TRIAGE_SESSIONS.find((s) => s.id === id) || MOCK_TRIAGE_SESSIONS[0];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Triage Assessment Result"
        subtitle={`Session ${session.id} · Recorded ${session.date}`}
        action={
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => navigate("/patient/doctors")}>
              Browse Specialists
            </Button>
            <Button size="sm" onClick={() => navigate("/patient/appointments/book/doc-02")}>
              <CalendarPlus className="h-4 w-4" />
              Book {session.recommendedSpecialization}
            </Button>
          </div>
        }
      />

      <DisclaimerBanner compact />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title="Safety-First Decision Engine Output"
            subtitle="Combines Emergency Safety Rules + LLM Symptom Assessment + ML Classifier (conservative escalation)"
            action={<UrgencyBadge urgency={session.urgency} />}
          />
          <CardContent className="space-y-5">
            <div className="rounded-xl border border-teal-200 bg-teal-50/70 p-4">
              <div className="flex items-start gap-3">
                <Stethoscope className="mt-0.5 h-5 w-5 text-teal-700" />
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-teal-800">
                    Recommended Medical Specialization
                  </p>
                  <p className="mt-0.5 text-lg font-bold text-slate-900">
                    {session.recommendedSpecialization}
                  </p>
                  <p className="mt-1 text-xs text-slate-700">{session.specialistReason}</p>
                  <p className="mt-2 text-xs text-slate-600">
                    <strong>Alternative / Fallback:</strong> {session.alternativeSpecialization}
                  </p>
                </div>
              </div>
            </div>

            <div>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                Possible Conditions to Discuss With a Doctor (Non-Diagnostic)
              </h4>
              <div className="space-y-2">
                {session.possibleConditions.map((cond) => (
                  <div
                    key={cond.name}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 px-3.5 py-2.5"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{cond.name}</p>
                      <p className="text-xs text-slate-500">{cond.modelNote}</p>
                    </div>
                    <Badge tone="sky">Relevance: {cond.relevance}</Badge>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
              <p className="flex items-center gap-1.5 font-semibold">
                <AlertCircle className="h-4 w-4 text-amber-600" />
                Uncertainty &amp; Limitations
              </p>
              <p className="mt-1">{session.uncertaintyNote}</p>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Emergency Safety Status" />
            <CardContent className="space-y-2 text-xs text-slate-700">
              <div className="flex items-start gap-2 text-emerald-800">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>{session.safetyEngineStatus}</span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader title="Doctor Handoff Summary" subtitle="Clearly AI-labelled pre-consultation summary" />
            <CardContent className="space-y-2 text-xs text-slate-700">
              <p><strong>Chief Complaint:</strong> {session.chiefComplaint}</p>
              <p><strong>Duration:</strong> {session.duration}</p>
              <p><strong>Severity:</strong> {session.severity}</p>
              <div>
                <strong>Structured Symptoms:</strong>
                <div className="mt-1 flex flex-wrap gap-1">
                  {session.extractedSymptoms.map((s) => (
                    <Badge key={s} tone="slate">{s}</Badge>
                  ))}
                </div>
              </div>
              <p><strong>History:</strong> {session.medicalHistory.join(", ") || "None reported"}</p>
              <p><strong>Current Meds:</strong> {session.currentMedications.join(", ") || "None reported"}</p>
              <div>
                <strong>Unanswered Questions for Doctor:</strong>
                <ul className="mt-1 list-disc pl-4 space-y-0.5">
                  {session.unansweredQuestions.map((q) => (
                    <li key={q}>{q}</li>
                  ))}
                </ul>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
