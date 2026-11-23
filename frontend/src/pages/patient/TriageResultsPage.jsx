import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  CalendarPlus,
  CheckCircle2,
  Cpu,
  HeartHandshake,
  Info,
  ShieldAlert,
  ShieldCheck,
  Stethoscope,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { getTriageResult, listTriageSessions } from "../../api/triageApi.js";
import { Badge, UrgencyBadge } from "../../components/ui/Badge.jsx";
import Button from "../../components/ui/Button.jsx";
import { Card, CardContent, CardHeader } from "../../components/ui/Card.jsx";
import { DashboardSkeleton } from "../../components/ui/Skeleton.jsx";
import { DisclaimerBanner, EmptyState, ErrorState, PageHeader } from "../../components/ui/StateFeedback.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { MOCK_TRIAGE_SESSIONS } from "../../mocks/mockTriageData.js";

function formatLabel(val) {
  return String(val || "").replaceAll("_", " ");
}

function getUrgencyGuidance(urgency) {
  switch (urgency) {
    case "EMERGENCY":
      return {
        guidance:
          "Immediate medical attention is required. Do not wait for a routine clinic slot—call 112 (India emergency) or 108 (ambulance), or visit the nearest emergency department immediately.",
        precautions: [
          "Avoid driving yourself to the hospital if experiencing chest pain, fainting, or breathlessness.",
          "Keep a list of current medications and allergies ready for paramedics.",
          "Share any sudden symptom worsening immediately with emergency responders.",
        ],
      };
    case "URGENT":
      return {
        guidance:
          "Same-day or prompt in-person medical evaluation with the recommended specialist (or urgent care / General Physician) is advised.",
        precautions: [
          "Seek immediate emergency care (112/108) if breathing worsens, chest pain radiates, or fever spikes persistently.",
          "Rest, maintain adequate hydration, and monitor symptom progression every 4–6 hours.",
          "Bring any recent lab reports or medication strips to your appointment.",
        ],
      };
    case "SELF_CARE":
      return {
        guidance:
          "Mild symptoms may be monitored with supportive home care, hydration, and rest. Book a General Physician consult if symptoms persist beyond 3–5 days.",
        precautions: [
          "Watch closely for new red-flag signs such as high fever, shortness of breath, confusion, or dizziness.",
          "Do not self-medicate with antibiotics or unprescribed steroids.",
          "Follow up with a licensed doctor if pain escalates above 6/10.",
        ],
      };
    default:
      return {
        guidance:
          "Schedule a routine clinic consultation with the recommended specialist or a General Physician for an in-person clinical exam.",
        precautions: [
          "Escalate to urgent or emergency care immediately if new severe pain, breathing difficulty, or fainting occurs.",
          "Record symptom frequency, triggers, and temperature readings before your visit.",
          "Verify all AI-summarized history points directly with your doctor.",
        ],
      };
  }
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
    confidenceTier: "MODERATE",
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
  const entropyBits = ml.uncertainty?.shannon_entropy_bits ?? ml.uncertainty?.entropy_bits;
  const uncertaintyDetail =
    ml.uncertainty?.reason ||
    doc.uncertainty ||
    (entropyBits !== undefined
        ? `Shannon entropy: ${Number(entropyBits).toFixed(2)} bits (${ml.uncertainty?.confidence_tier || ml.uncertainty?.status || "evaluated"}).`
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
    confidenceTier: ml.uncertainty?.confidence_tier || null,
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
      <div className="space-y-6">
        <PageHeader
          eyebrow="ML & Clinical Decision Output"
          title="Triage Assessment Result"
          subtitle="Loading calibrated model scores and specialist recommendations..."
        />
        <DashboardSkeleton />
      </div>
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

  const chartData = view.possibleConditions.map((c, idx) => ({
    name: c.name.length > 26 ? `${c.name.slice(0, 24)}…` : c.name,
    probability: typeof c.score === "number" ? Math.round(c.score * 1000) / 10 : 0,
    fill: idx === 0 ? "#2563EB" : idx === 1 ? "#0D9488" : "#64748B",
  }));

  const clinicalAdvice = getUrgencyGuidance(view.urgency);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Informational ML Triage Decision Support"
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
        <div className="animate-fade-in-up rounded-2xl border-2 border-[#DC2626] bg-red-50 p-5 text-xs text-red-950 shadow-md" role="alert">
          <p className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wide text-[#DC2626]">
            <ShieldAlert className="h-5 w-5 shrink-0" />
            Emergency Safety Engine Escalation Active
          </p>
          <p className="mt-1.5 leading-relaxed">{view.safetyStatusText}</p>
        </div>
      )}

      {/* Specialist Recommendation Banner Card */}
      <div className="overflow-hidden rounded-3xl bg-gradient-to-br from-[#102A43] via-[#133B5C] to-[#0D9488] p-6 text-white shadow-lg sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/15 text-teal-300">
              <Stethoscope className="h-6 w-6" />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-sky-200">
                Recommended Medical Specialization
              </p>
              <h2 className="mt-1 text-2xl font-extrabold text-white sm:text-3xl">
                {view.recommendedSpecialization}
              </h2>
              <p className="mt-2 max-w-2xl text-xs leading-relaxed text-slate-200">
                {view.specialistReason}
              </p>
              <p className="mt-2 text-xs text-teal-200">
                <strong>Alternative / Fallback:</strong> {view.alternativeSpecialization}
              </p>
            </div>
          </div>

          <div className="flex flex-col items-end gap-2.5">
            <UrgencyBadge urgency={view.urgency} />
            {view.confidenceTier && (
              <span className="rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold text-white">
                Confidence Tier: {view.confidenceTier}
              </span>
            )}
          </div>
        </div>
      </div>

            <div className="grid gap-6 lg:grid-cols-3">
              <div className="space-y-6 lg:col-span-2">
                <Card>
                  <CardHeader
                    title="ML Candidate Pattern Predictions (Non-Diagnostic)"
                    subtitle={`Classifier: ${view.mlModelLabel} · Assessment: ${view.llmProvider}`}
                    action={<UrgencyBadge urgency={view.urgency} />}
                  />
                  <CardContent className="space-y-5">
                    {!view.mlAvailable && (
                      <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950" role="alert">
                        <p className="flex items-center gap-1.5 font-bold">
                          <AlertTriangle className="h-4 w-4 text-[#F59E0B]" />
                          ML Service Unavailable — Fallback Applied (No Fabricated Predictions)
                        </p>
                        <p className="mt-1 leading-relaxed">
                          {view.mlError ||
                            "The Python ML inference service did not return disease probabilities. Specialization follows deterministic safety & cluster rules."}
                        </p>
                      </div>
                    )}

                    {view.mlAvailable && view.insufficientInfo && (
                      <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950" role="alert">
                        <p className="flex items-center gap-1.5 font-bold">
                          <AlertTriangle className="h-4 w-4 text-[#F59E0B]" />
                          Insufficient Symptom Information for High-Confidence Differential
                        </p>
                        <p className="mt-1 leading-relaxed">
                          {view.insufficientReason ||
                            "Too few canonical symptoms matched the trained vocabulary. Conservative fallback recommended."}
                        </p>
                      </div>
                    )}

                    {view.mlAvailable && view.oodDetected && (
                      <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950" role="alert">
                        <p className="flex items-center gap-1.5 font-bold">
                          <AlertTriangle className="h-4 w-4 text-[#F59E0B]" />
                          Out-of-Distribution (OOD) Symptom Pattern Guardrail Triggered
                        </p>
                        <p className="mt-1 leading-relaxed">
                          {(view.oodReasons || []).join(" · ") ||
                            "Reported symptom combination fell outside the training log-likelihood distribution; please consult a clinician directly."}
                        </p>
                      </div>
                    )}

                    {chartData.length > 0 && (
                      <div className="rounded-2xl border border-slate-100 bg-[#F5F8FC] p-4">
                        <p className="mb-3 text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                          Model Confidence Distribution (%) — Informational Only
                        </p>
                        <div className="h-44 w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={chartData} layout="vertical" margin={{ left: 8, right: 16 }}>
                              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                              <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11 }} unit="%" />
                              <YAxis dataKey="name" type="category" width={130} tick={{ fontSize: 11 }} />
                              <Tooltip formatter={(v) => `${v}%`} />
                              <Bar dataKey="probability" name="Model Confidence" radius={[0, 6, 6, 0]}>
                                {chartData.map((entry) => (
                                  <Cell key={entry.name} fill={entry.fill} />
                                ))}
                              </Bar>
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                      </div>
                    )}

              <div>
                <h4 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-[#64748B]">
                  Possible Conditions to Discuss With a Doctor (Non-Diagnostic)
                </h4>
                {view.possibleConditions.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-300 bg-[#F5F8FC] px-4 py-4 text-xs text-[#64748B]">
                    No candidate disease patterns returned (either insufficient symptoms were matched or the ML service was offline).
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {view.possibleConditions.map((cond) => {
                      const pct = typeof cond.score === "number" ? Math.round(cond.score * 1000) / 10 : null;
                      return (
                        <div
                          key={cond.name}
                          className="rounded-2xl border border-slate-200/90 bg-white px-4 py-3 space-y-2 transition hover:border-[#2563EB]/30"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <p className="text-sm font-bold capitalize text-[#102A43]">{cond.name}</p>
                              <p className="text-xs text-[#64748B]">{cond.modelNote}</p>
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
                            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                              <div
                                className="h-full rounded-full bg-gradient-to-r from-[#2563EB] to-[#0D9488] transition-all duration-300"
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
                                  <h4 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#64748B]">
                                    <Activity className="h-3.5 w-3.5 text-[#0D9488]" />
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

                        <div className="rounded-2xl border border-amber-200 bg-amber-50/90 p-4 text-xs text-amber-950">
                          <p className="flex items-center gap-1.5 font-bold">
                            <AlertCircle className="h-4 w-4 text-[#F59E0B]" />
                            Uncertainty &amp; Limitations
                          </p>
                          <p className="mt-1 leading-relaxed">{view.uncertaintyText}</p>
                        </div>
                      </CardContent>
                    </Card>

                    {/* Medical Guidance & Important Precautions */}
                    <div className="grid gap-5 sm:grid-cols-2">
                      <Card>
                        <CardHeader
                          title={
                            <span className="flex items-center gap-2 text-sm">
                              <HeartHandshake className="h-4 w-4 text-[#0D9488]" />
                              Medical Guidance
                            </span>
                          }
                        />
                        <CardContent className="text-xs leading-relaxed text-[#172B4D]">
                          {clinicalAdvice.guidance}
                        </CardContent>
                      </Card>

                      <Card>
                        <CardHeader
                          title={
                            <span className="flex items-center gap-2 text-sm">
                              <Info className="h-4 w-4 text-[#2563EB]" />
                              Important Precautions
                            </span>
                          }
                        />
                        <CardContent>
                          <ul className="space-y-1.5 text-xs leading-relaxed text-[#64748B]">
                            {clinicalAdvice.precautions.map((p) => (
                              <li key={p}>• {p}</li>
                            ))}
                          </ul>
                        </CardContent>
                      </Card>
                    </div>
                  </div>

                  {/* Right Clinical Summary Sidebar */}
                  <div className="space-y-5">
                    <Card>
                      <CardHeader title="Emergency Safety Status" />
                      <CardContent className="space-y-2 text-xs">
                        <div
                          className={`flex items-start gap-2.5 rounded-xl border p-3.5 ${view.emergencyTriggered
                              ? "border-red-200 bg-red-50 text-red-900"
                              : "border-emerald-200 bg-emerald-50 text-emerald-900"
                            }`}
                        >
                          {view.emergencyTriggered ? (
                            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" />
                          ) : (
                            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#16A34A]" />
                          )}
                          <span className="leading-relaxed font-medium">{view.safetyStatusText}</span>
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
                <CardContent className="space-y-3 text-xs text-[#172B4D]">
                  {view.llmSummary && (
                    <p className="rounded-xl border border-slate-200/80 bg-[#F5F8FC] p-3 leading-relaxed">
                      {view.llmSummary}
                    </p>
                  )}
                  <p>
                    <strong className="text-[#102A43]">Chief Complaint:</strong> {view.chiefComplaint}
                  </p>
                  <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#F5F8FC] p-3">
                    <p>
                      <span className="block text-[10px] font-bold uppercase text-[#64748B]">Duration</span>
                      <span className="font-semibold text-[#102A43]">{view.duration}</span>
                    </p>
                    <p>
                      <span className="block text-[10px] font-bold uppercase text-[#64748B]">Severity</span>
                      <span className="font-semibold text-[#102A43]">{view.severity}</span>
                    </p>
                  </div>
                  <div>
                    <strong className="text-[#102A43]">Structured Symptoms:</strong>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {view.symptoms.length === 0 ? (
                        <span className="text-[#64748B]">None recorded</span>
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
                    <strong className="text-[#102A43]">History:</strong>{" "}
                    {view.medicalHistory.join(", ") || "None reported"}
                  </p>
                  <p>
                    <strong className="text-[#102A43]">Current Meds:</strong>{" "}
                    {view.currentMedications.join(", ") || "None reported"}
                  </p>
                  {view.unansweredQuestions.length > 0 && (
                    <div>
                      <strong className="text-[#102A43]">Questions for Doctor:</strong>
                      <ul className="mt-1 list-disc pl-4 space-y-0.5 text-[#64748B]">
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
