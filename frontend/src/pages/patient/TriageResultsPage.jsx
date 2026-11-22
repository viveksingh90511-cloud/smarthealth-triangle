import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  CalendarPlus,
  CheckCircle2,
  Cpu,
  ShieldAlert,
  ShieldCheck,
  Stethoscope,
} from "lucide-react";
import { getTriageResult, listTriageSessions } from "../../api/triageApi.js";
import { Badge, UrgencyBadge } from "../../components/ui/Badge.jsx";
import Button from "../../components/ui/Button.jsx";
import { Card, CardContent, CardHeader } from "../../components/ui/Card.jsx";
import { DisclaimerBanner, EmptyState, ErrorState, PageHeader } from "../../components/ui/StateFeedback.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { MOCK_TRIAGE_SESSIONS } from "../../mocks/mockTriageData.js";

function formatLabel(val) {
  return String(val || "").replaceAll("_", " ");
}

function normalizeMockResult(session) {
  return {
    id: session.id,
    recordedLabel: `Session ${session.id} · Recorded ${session.date}`,
    urgency: session.urgency,
    recommendedSpecialization: session.recommendedSpecialization,
    alternativeSpecialization: session.alternativeSpecialization,
    specialistReason: session.specialistReason,
    possibleConditions: (session.possibleConditions || []).map((c) => ({
      name: c.name,
      score: c.relevance === "High" ? 0.72 : c.relevance === "Moderate" ? 0.24 : 0.08,
      relevance: c.relevance,
      modelNote: c.modelNote,
      recommendedSpecialization: session.recommendedSpecialization,
    })),
    mlAvailable: true,
    mlModelLabel: "Prototype Mock (Preview)",
    insufficientInfo: false,
    insufficientReason: "",
    oodDetected: false,
    oodReasons: [],
    contributingFeatures: [],
    uncertaintyText: session.uncertaintyNote,
    emergencyTriggered: session.urgency === "EMERGENCY",
    safetyStatusText: session.safetyEngineStatus,
    llmSummary: session.specialistReason,
    llmProvider: "Phase 1 Mock",
    doctorVerified: Boolean(session.aiSummaryVerifiedByDoctor),
    chiefComplaint: session.chiefComplaint,
    duration: session.duration,
    severity: session.severity,
    symptoms: session.extractedSymptoms || [],
    medicalHistory: session.medicalHistory || [],
    currentMedications: session.currentMedications || [],
    unansweredQuestions: session.unansweredQuestions || [],
  };
}

function normalizeLiveResult(doc) {
  const ml = doc.mlPredictions || {};
  const entropyBits = ml.uncertainty?.shannon_entropy_bits;
  const uncertaintyDetail =
    ml.uncertainty?.reason ||
    doc.uncertainty ||
    (entropyBits !== undefined
      ? `Shannon entropy: ${Number(entropyBits).toFixed(2)} bits (${ml.uncertainty.status || "evaluated"}).`
      : "No uncertainty telemetry recorded.");

  return {
    id: doc._id,
    recordedLabel: `Result ${String(doc._id).slice(-8)} · Recorded ${new Date(doc.createdAt).toLocaleString()}`,
    urgency: doc.finalUrgency,
    recommendedSpecialization: doc.recommendedSpecialization,
    alternativeSpecialization: doc.alternativeSpecialization,
    specialistReason: doc.specialistReason,
    possibleConditions: doc.possibleConditions || [],
    mlAvailable: Boolean(ml.available),
    mlError: ml.error || "",
    mlModelLabel: ml.modelVersion || ml.modelName || "BernoulliNB Classifier",
    insufficientInfo: Boolean(ml.insufficientInformation),
    insufficientReason: ml.insufficientInformationReason || "",
    oodDetected: Boolean(ml.oodDetected),
    oodReasons: Array.isArray(ml.oodReasons) ? ml.oodReasons : [],
    contributingFeatures: Array.isArray(ml.contributingFeatures) ? ml.contributingFeatures : [],
    uncertaintyText: uncertaintyDetail,
    emergencyTriggered: Boolean(doc.emergencyRules?.triggered),
    triggeredRules: doc.emergencyRules?.rules || [],
    safetyStatusText: doc.emergencyRules?.actionGuidance || "No emergency red flags triggered.",
    llmSummary: doc.aiSummary?.clinicianEditedSummary || doc.llmAssessment?.summary || doc.explanation || "",
    llmProvider: doc.llmAssessment?.provider || "deterministic-fallback",
    doctorVerified: Boolean(doc.aiSummary?.doctorVerified),
    chiefComplaint: doc.chiefComplaint || "Not provided",
    duration: doc.duration || "Not provided",
    severity: doc.severity || "Not provided",
    symptoms: doc.symptoms || [],
    medicalHistory: doc.relevantHistory || [],
    currentMedications: doc.currentMedications || [],
    unansweredQuestions: doc.llmAssessment?.unansweredQuestionsForDoctor || [],
    safetyDisclaimer: doc.safetyDisclaimer,
  };
}

export default function TriageResultsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isPreviewMode } = useAuth();

  const [loading, setLoading] = useState(!isPreviewMode);
  const [error, setError] = useState("");
  const [liveDoc, setLiveDoc] = useState(null);

  const loadLiveResult = async () => {
    setLoading(true);
    setError("");
    try {
      if (id && id !== "tri-101") {
        const res = await getTriageResult(id);
        setLiveDoc(res.result);
      } else {
        const sessionsRes = await listTriageSessions();
        const withResult = (sessionsRes.sessions || []).find((s) => s.resultId);
        if (withResult) {
          const rid = typeof withResult.resultId === "object" ? withResult.resultId._id : withResult.resultId;
          const res = await getTriageResult(rid);
          setLiveDoc(res.result);
        } else {
          setLiveDoc(null);
        }
      }
    } catch (err) {
      setError(err.message || "Unable to load triage result.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isPreviewMode) {
      loadLiveResult();
    } else {
      setLoading(false);
    }
  }, [id, isPreviewMode]);

  if (loading) {
    return (
      <Card className="p-8 text-center text-sm text-slate-500">
        Loading calibrated ML triage report...
      </Card>
    );
  }

  if (!isPreviewMode && error) {
    return <ErrorState title="Could not load triage result" message={error} onRetry={loadLiveResult} />;
  }

  const view = isPreviewMode
    ? normalizeMockResult(MOCK_TRIAGE_SESSIONS.find((s) => s.id === id) || MOCK_TRIAGE_SESSIONS[0])
    : liveDoc
      ? normalizeLiveResult(liveDoc)
      : null;

  if (!view) {
    return (
      <EmptyState
        title="No completed triage report yet"
        description="Complete a multi-turn triage assessment to generate your ML-assisted specialist recommendation."
        actionLabel="Start New Triage"
        onAction={() => navigate("/patient/triage/new")}
      />
    );
  }

  const bookTarget = isPreviewMode
    ? "/patient/appointments/book/doc-02"
    : `/patient/doctors?specialization=${encodeURIComponent(view.recommendedSpecialization)}`;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Triage Assessment Result"
        subtitle={view.recordedLabel}
        action={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => navigate("/patient/doctors")}>
              Browse Specialists
            </Button>
            <Button size="sm" onClick={() => navigate(bookTarget)}>
              <CalendarPlus className="h-4 w-4" />
              Book {view.recommendedSpecialization}
            </Button>
          </div>
        }
      />

      <DisclaimerBanner compact />

      {view.emergencyTriggered && (
        <div className="rounded-xl border-2 border-red-500 bg-red-50 p-4 text-xs text-red-900" role="alert">
          <p className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-red-800">
            <ShieldAlert className="h-5 w-5 text-red-600" />
            Emergency Safety Engine Escalation Active
          </p>
          <p className="mt-1">{view.safetyStatusText}</p>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title="Safety-First Decision Engine Output"
            subtitle={`Combines Emergency Safety Rules + LLM Symptom Assessment (${view.llmProvider}) + ML Classifier (${view.mlModelLabel})`}
            action={<UrgencyBadge urgency={view.urgency} />}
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
                    {view.recommendedSpecialization}
                  </p>
                  <p className="mt-1 text-xs text-slate-700">{view.specialistReason}</p>
                  <p className="mt-2 text-xs text-slate-600">
                    <strong>Alternative / Fallback:</strong> {view.alternativeSpecialization}
                  </p>
                </div>
              </div>
            </div>

            {!view.mlAvailable && (
              <div className="rounded-lg border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900" role="alert">
                <p className="flex items-center gap-1.5 font-semibold">
                  <AlertTriangle className="h-4 w-4 text-amber-600" />
                  ML Service Unavailable — Fallback Applied (No Fabricated Predictions)
                </p>
                <p className="mt-1">
                  {view.mlError ||
                    "The Python ML inference service did not return disease probabilities. Specialization follows deterministic safety & cluster rules."}
                </p>
              </div>
            )}

            {view.mlAvailable && view.insufficientInfo && (
              <div className="rounded-lg border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900" role="alert">
                <p className="flex items-center gap-1.5 font-semibold">
                  <AlertTriangle className="h-4 w-4 text-amber-600" />
                  Insufficient Symptom Information for High-Confidence Differential
                </p>
                <p className="mt-1">
                  {view.insufficientReason ||
                    "Too few canonical symptoms matched the trained vocabulary. Conservative fallback recommended."}
                </p>
              </div>
            )}

            {view.mlAvailable && view.oodDetected && (
              <div className="rounded-lg border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900" role="alert">
                <p className="flex items-center gap-1.5 font-semibold">
                  <AlertTriangle className="h-4 w-4 text-amber-600" />
                  Out-of-Distribution (OOD) Symptom Pattern Guardrail Triggered
                </p>
                <p className="mt-1">
                  {(view.oodReasons || []).join(" · ") ||
                    "Reported symptom combination fell outside the training log-likelihood distribution; please consult a clinician directly."}
                </p>
              </div>
            )}

            <div>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                Possible Conditions to Discuss With a Doctor (Non-Diagnostic)
              </h4>
              {view.possibleConditions.length === 0 ? (
                <p className="rounded-lg border border-dashed border-slate-200 px-3.5 py-3 text-xs text-slate-500">
                  No candidate disease patterns returned (either insufficient symptoms were matched or the ML service was offline).
                </p>
              ) : (
                <div className="space-y-2">
                  {view.possibleConditions.map((cond) => {
                    const pct = typeof cond.score === "number" ? Math.round(cond.score * 1000) / 10 : null;
                    return (
                      <div
                        key={cond.name}
                        className="rounded-lg border border-slate-200 px-3.5 py-2.5 space-y-1.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="text-sm font-semibold text-slate-900">{cond.name}</p>
                            <p className="text-xs text-slate-500">{cond.modelNote}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            {cond.recommendedSpecialization && (
                              <Badge tone="teal">{cond.recommendedSpecialization}</Badge>
                            )}
                            <Badge tone="sky">
                              {pct !== null ? `${pct}% · ` : ""}Relevance: {cond.relevance}
                            </Badge>
                          </div>
                        </div>
                        {pct !== null && (
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full rounded-full bg-teal-600 transition-all"
                              style={{ width: `${Math.min(100, Math.max(4, pct))}%` }}
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {view.contributingFeatures.length > 0 && (
              <div>
                <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <Activity className="h-3.5 w-3.5 text-teal-600" />
                  Top Contributing Symptoms (Local Model Explainability)
                </h4>
                <div className="flex flex-wrap gap-2">
                  {view.contributingFeatures.map((cf, idx) => (
                    <Badge key={cf.symptom || idx} tone={cf.direction === "opposes" ? "amber" : "teal"}>
                      {formatLabel(cf.symptom)}
                      {typeof cf.contribution_score === "number"
                        ? ` (${cf.contribution_score >= 0 ? "+" : ""}${cf.contribution_score.toFixed(2)})`
                        : typeof cf.weight === "number"
                          ? ` (${cf.weight.toFixed(2)})`
                          : ""}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
              <p className="flex items-center gap-1.5 font-semibold">
                <AlertCircle className="h-4 w-4 text-amber-600" />
                Uncertainty &amp; Limitations
              </p>
              <p className="mt-1">{view.uncertaintyText}</p>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Emergency Safety Status" />
            <CardContent className="space-y-2 text-xs text-slate-700">
              <div
                className={`flex items-start gap-2 ${
                  view.emergencyTriggered ? "text-red-800" : "text-emerald-800"
                }`}
              >
                {view.emergencyTriggered ? (
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                ) : (
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                )}
                <span>{view.safetyStatusText}</span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader
              title="Doctor Handoff Summary"
              subtitle="Clearly AI-labelled pre-consultation summary"
              action={
                view.doctorVerified ? (
                  <Badge tone="emerald">
                    <CheckCircle2 className="h-3 w-3" /> Clinician Verified
                  </Badge>
                ) : (
                  <Badge tone="amber">
                    <Cpu className="h-3 w-3" /> AI-Generated · Unverified
                  </Badge>
                )
              }
            />
            <CardContent className="space-y-2 text-xs text-slate-700">
              {view.llmSummary && (
                <p className="rounded-md bg-slate-50 p-2.5 text-slate-700 border border-slate-200">
                  {view.llmSummary}
                </p>
              )}
              <p>
                <strong>Chief Complaint:</strong> {view.chiefComplaint}
              </p>
              <p>
                <strong>Duration:</strong> {view.duration}
              </p>
              <p>
                <strong>Severity:</strong> {view.severity}
              </p>
              <div>
                <strong>Structured Symptoms:</strong>
                <div className="mt-1 flex flex-wrap gap-1">
                  {view.symptoms.length === 0 ? (
                    <span className="text-slate-400">None recorded</span>
                  ) : (
                    view.symptoms.map((s) => (
                      <Badge key={s} tone="slate">
                        {formatLabel(s)}
                      </Badge>
                    ))
                  )}
                </div>
              </div>
              <p>
                <strong>History:</strong> {view.medicalHistory.join(", ") || "None reported"}
              </p>
              <p>
                <strong>Current Meds:</strong> {view.currentMedications.join(", ") || "None reported"}
              </p>
              {view.unansweredQuestions.length > 0 && (
                <div>
                  <strong>Questions for Doctor:</strong>
                  <ul className="mt-1 list-disc pl-4 space-y-0.5">
                    {view.unansweredQuestions.map((q) => (
                      <li key={q}>{q}</li>
                    ))}
                  </ul>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
