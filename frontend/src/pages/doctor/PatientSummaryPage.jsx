import React, { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { AlertTriangle, Bot, CheckCircle2, FileText, NotebookPen } from "lucide-react";
import { listAppointments } from "../../api/appointmentsApi.js";
import { getTriageSession, verifyTriageSummary } from "../../api/triageApi.js";
import { Badge, StatusBadge, UrgencyBadge } from "../../components/ui/Badge.jsx";
import Button from "../../components/ui/Button.jsx";
import { Card, CardContent, CardHeader } from "../../components/ui/Card.jsx";
import { EmptyState, ErrorState, PageHeader } from "../../components/ui/StateFeedback.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { useToast } from "../../context/ToastContext.jsx";
import { MOCK_MEDICAL_REPORTS, MOCK_TRIAGE_SESSIONS } from "../../mocks/mockTriageData.js";

function mapMockView() {
  return MOCK_TRIAGE_SESSIONS.map((s) => ({
    sessionId: s.id,
    resultId: s.id,
    patientName: s.patientName,
    patientAge: s.patientAge,
    chiefComplaint: s.chiefComplaint,
    duration: s.duration,
    severity: s.severity,
    urgency: s.urgency,
    recommendedSpecialization: s.recommendedSpecialization,
    extractedSymptoms: s.extractedSymptoms || [],
    medicalHistory: s.medicalHistory || [],
    currentMedications: s.currentMedications || [],
    possibleConditions: s.possibleConditions || [],
    unansweredQuestions: s.unansweredQuestions || [],
    aiSummaryText: s.specialistReason || "",
    verified: Boolean(s.aiSummaryVerifiedByDoctor),
    reports: MOCK_MEDICAL_REPORTS,
  }));
}

export default function PatientSummaryPage() {
  const { sessionId } = useParams();
  const navigate = useNavigate();
  const { addToast } = useToast();
  const { isPreviewMode } = useAuth();

  const [loading, setLoading] = useState(!isPreviewMode);
  const [error, setError] = useState("");
  const [candidateAppointments, setCandidateAppointments] = useState([]);
  const [summaryData, setSummaryData] = useState(() => {
    if (!isPreviewMode) return null;
    const all = mapMockView();
    return all.find((x) => x.sessionId === sessionId) || all[0];
  });
  const [verified, setVerified] = useState(Boolean(summaryData?.verified));
  const [editedSummary, setEditedSummary] = useState(summaryData?.aiSummaryText || "");
  const [savingVerify, setSavingVerify] = useState(false);

  const loadLiveSession = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      if (!sessionId) {
        const aptsRes = await listAppointments("ALL");
        const withTriage = (aptsRes.appointments || []).filter((a) => a.triageSessionId);
        setCandidateAppointments(withTriage);
        setSummaryData(null);
        setLoading(false);
        return;
      }

      const data = await getTriageSession(sessionId);
      const sess = data.session || {};
      const resDoc = data.result || {};
      const s = sess.structuredState || {};

      const durText = resDoc.duration || (s.duration?.text ? s.duration.text : "Not provided");
      const sevText =
        resDoc.severity ||
        (typeof s.severity?.value === "number" ? `${s.severity.value} / 10` : "Not provided");

      const mapped = {
        sessionId: sess._id,
        resultId: resDoc._id || null,
        patientName: sess.patientId?.name || "Assigned Patient",
        patientAge: null,
        chiefComplaint: resDoc.chiefComplaint || sess.chiefComplaint || "Not provided",
        duration: durText,
        severity: sevText,
        urgency: resDoc.finalUrgency || (sess.status === "EMERGENCY_ESCALATED" ? "EMERGENCY" : "ROUTINE"),
        recommendedSpecialization: resDoc.recommendedSpecialization || "General Physician",
        extractedSymptoms: resDoc.symptoms || s.confirmedSymptoms || [],
        medicalHistory: resDoc.relevantHistory || s.medicalHistory?.conditions || [],
        currentMedications: resDoc.currentMedications || s.currentMedications || [],
        possibleConditions: resDoc.possibleConditions || [],
        unansweredQuestions: resDoc.llmAssessment?.unansweredQuestionsForDoctor || [],
        aiSummaryText: resDoc.aiSummary?.clinicianEditedSummary || resDoc.llmAssessment?.summary || "",
        verified: Boolean(resDoc.aiSummary?.doctorVerified),
        reports: (data.medicalDocuments || []).map((rep) => ({
          id: rep._id,
          fileName: rep.originalFileName,
          status: rep.verificationStatus,
          ocrText: rep.patientVerifiedText || rep.rawOcrText || "Not provided / awaiting OCR entry",
        })),
      };
      setSummaryData(mapped);
      setVerified(mapped.verified);
      setEditedSummary(mapped.aiSummaryText);
    } catch (err) {
      setError(err.message || "Unable to load patient triage summary.");
    } finally {
      setLoading(false);
    }
  }, [sessionId]);

  useEffect(() => {
    if (!isPreviewMode) {
      loadLiveSession();
    } else {
      const all = mapMockView();
      const found = all.find((x) => x.sessionId === sessionId) || all[0];
      setSummaryData(found);
      setVerified(found.verified);
      setEditedSummary(found.aiSummaryText);
      setLoading(false);
    }
  }, [isPreviewMode, sessionId, loadLiveSession]);

  const handleToggleVerify = async () => {
    if (!summaryData) return;
    const nextVal = !verified;

    if (isPreviewMode) {
      setVerified(nextVal);
      addToast({
        type: "success",
        title: nextVal ? "AI Summary Marked Clinician-Verified" : "Verification Removed",
        message: "Updated locally in preview mode.",
      });
      return;
    }

    if (!summaryData.resultId) {
      addToast({
        type: "error",
        title: "No finalized triage result",
        message: "Patient has not finalized this triage session yet.",
      });
      return;
    }

    setSavingVerify(true);
    try {
      await verifyTriageSummary(summaryData.resultId, {
        doctorVerified: nextVal,
        clinicianEditedSummary: editedSummary,
      });
      setVerified(nextVal);
      addToast({
        type: "success",
        title: nextVal ? "AI Summary Marked Clinician-Verified" : "Verification Removed",
        message: "Clinician verification saved to MongoDB.",
      });
    } catch (err) {
      addToast({ type: "error", title: "Verification update failed", message: err.message });
    } finally {
      setSavingVerify(false);
    }
  };

  if (loading) {
    return <Card className="p-8 text-center text-sm text-slate-500">Loading patient triage summary...</Card>;
  }

  if (!isPreviewMode && error) {
    return <ErrorState title="Could not load summary" message={error} onRetry={loadLiveSession} />;
  }

  if (!isPreviewMode && !sessionId) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Patient Summaries"
          subtitle="Select an assigned patient appointment to inspect their AI-labelled triage summary and medical reports."
        />
        {candidateAppointments.length === 0 ? (
          <EmptyState
            title="No assigned patient triage summaries yet"
            description="Once a patient books an appointment with an attached triage session, it appears here."
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {candidateAppointments.map((apt) => (
              <Card key={apt.id}>
                <CardContent className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{apt.patientName}</p>
                    <p className="text-xs text-slate-600">{apt.chiefComplaint || "Pre-consultation triage"}</p>
                    <p className="mt-1 text-[11px] text-slate-500">{apt.date} · {apt.slot}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <UrgencyBadge urgency={apt.urgency} />
                    <Button size="sm" onClick={() => navigate(`/doctor/patients/${apt.triageSessionId}`)}>
                      Inspect
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (!summaryData) return null;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Patient Triage Summary — ${summaryData.patientName}`}
        subtitle={`Session ${String(summaryData.sessionId).slice(-8)} · ${
          summaryData.patientAge ? `Age ${summaryData.patientAge} · ` : ""
        }Authorized Doctor View`}
        action={
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              loading={savingVerify}
              variant={verified ? "outline" : "primary"}
              onClick={handleToggleVerify}
            >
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
          <strong>AI-Generated Pre-Consultation Summary — Doctor Verification Required:</strong> Verify
          all symptoms, red flags, and medications directly with the patient during examination.
        </span>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title="Structured Clinical Handoff"
            action={<UrgencyBadge urgency={summaryData.urgency} />}
          />
          <CardContent className="grid gap-4 text-sm sm:grid-cols-2">
            <div className="sm:col-span-2">
              <p className="text-xs font-semibold uppercase text-slate-500">Chief Complaint</p>
              <p className="mt-1 font-medium text-slate-900">{summaryData.chiefComplaint}</p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase text-slate-500">Duration &amp; Severity</p>
              <p className="mt-1 text-slate-700">{summaryData.duration} · {summaryData.severity}</p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase text-slate-500">Recommended Specialization</p>
              <p className="mt-1 font-medium text-teal-700">{summaryData.recommendedSpecialization}</p>
            </div>
            <div className="sm:col-span-2">
              <p className="text-xs font-semibold uppercase text-slate-500">Associated Symptoms</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {summaryData.extractedSymptoms.length === 0 ? (
                  <span className="text-xs text-slate-500">Not provided</span>
                ) : (
                  summaryData.extractedSymptoms.map((sym) => (
                    <Badge key={sym} tone="teal">{String(sym).replaceAll("_", " ")}</Badge>
                  ))
                )}
              </div>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase text-slate-500">Medical History</p>
              <p className="mt-1 text-slate-700">
                {summaryData.medicalHistory.join(", ") || "Not provided"}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase text-slate-500">Current Medications</p>
              <p className="mt-1 text-slate-700">
                {summaryData.currentMedications.join(", ") || "Not provided"}
              </p>
            </div>
            <div className="sm:col-span-2">
              <p className="text-xs font-semibold uppercase text-slate-500">
                Possible Conditions (ML Differential — Non-Diagnostic)
              </p>
              {summaryData.possibleConditions.length === 0 ? (
                <p className="mt-1 text-xs text-slate-500">Not provided / ML predictions unavailable</p>
              ) : (
                <ul className="mt-1 list-disc pl-5 text-slate-700">
                  {summaryData.possibleConditions.map((c) => (
                    <li key={c.name}>
                      {c.name} ({typeof c.score === "number" ? `${(c.score * 100).toFixed(1)}% · ` : ""}{c.relevance})
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="sm:col-span-2">
              <p className="mb-1 text-xs font-semibold uppercase text-slate-500">
                Clinician-Editable AI Pre-Consultation Note
              </p>
              <textarea
                rows={3}
                value={editedSummary}
                onChange={(e) => setEditedSummary(e.target.value)}
                placeholder="Edit AI summary before marking clinician-verified..."
                className="w-full rounded-lg border border-slate-300 p-2.5 text-xs focus:border-teal-500 focus:outline-none"
              />
            </div>
            {summaryData.unansweredQuestions.length > 0 && (
              <div className="sm:col-span-2">
                <p className="text-xs font-semibold uppercase text-slate-500">Important Unanswered Questions</p>
                <ul className="mt-1 list-disc pl-5 text-slate-700">
                  {summaryData.unansweredQuestions.map((q) => (
                    <li key={q}>{q}</li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader title="Uploaded Medical Reports" subtitle="OCR verification status shown clearly" />
          <CardContent className="space-y-3">
            {summaryData.reports.length === 0 ? (
              <p className="text-xs text-slate-500">No medical reports uploaded by this patient.</p>
            ) : (
              summaryData.reports.map((rep) => (
                <div key={rep.id} className="space-y-1.5 rounded-lg border border-slate-200 p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1 font-semibold text-slate-900">
                      <FileText className="h-3.5 w-3.5 text-teal-600" />
                      {rep.fileName}
                    </span>
                    <StatusBadge status={rep.status} />
                  </div>
                  {rep.status !== "VERIFIED_BY_PATIENT" && (
                    <p className="flex items-center gap-1 text-[11px] font-medium text-amber-700">
                      <AlertTriangle className="h-3 w-3 shrink-0" />
                      Unverified OCR extract — confirm values directly with patient
                    </p>
                  )}
                  <pre className="whitespace-pre-wrap rounded bg-slate-50 p-2 font-mono text-[11px] text-slate-700">
                    {rep.ocrText}
                  </pre>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
