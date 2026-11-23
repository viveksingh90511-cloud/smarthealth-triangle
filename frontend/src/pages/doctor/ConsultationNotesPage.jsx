import React, { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { createConsultationNote, listAppointments, listConsultationNotes } from "../../api/appointmentsApi.js";
import { Badge } from "../../components/ui/Badge.jsx";
import Button from "../../components/ui/Button.jsx";
import { Card, CardContent, CardHeader } from "../../components/ui/Card.jsx";
import { DashboardSkeleton } from "../../components/ui/Skeleton.jsx";
import { ErrorState, PageHeader } from "../../components/ui/StateFeedback.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { useToast } from "../../context/ToastContext.jsx";
import { MOCK_APPOINTMENTS, MOCK_CONSULTATION_NOTES } from "../../mocks/mockAppointments.js";

export default function ConsultationNotesPage() {
  const { addToast } = useToast();
  const { isPreviewMode } = useAuth();
  const [notes, setNotes] = useState(() => (isPreviewMode ? MOCK_CONSULTATION_NOTES : []));
  const [appointments, setAppointments] = useState(() => (isPreviewMode ? MOCK_APPOINTMENTS : []));
  const [loading, setLoading] = useState(!isPreviewMode);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const { register, handleSubmit, reset } = useForm({
    defaultValues: {
      appointmentId: isPreviewMode ? MOCK_APPOINTMENTS[0].id : "",
      diagnosisNotes: "",
      followUpPlan: "",
      aiSummaryVerified: true,
    },
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [notesRes, aptsRes] = await Promise.all([listConsultationNotes(), listAppointments("ALL")]);
      const aptList = aptsRes.appointments || [];
      setAppointments(aptList);
      setNotes(
        (notesRes.notes || []).map((n) => ({
          ...n,
          date: n.appointmentDate || (n.createdAt ? new Date(n.createdAt).toLocaleDateString() : ""),
        }))
      );
      reset({
        appointmentId: aptList[0]?.id || "",
        diagnosisNotes: "",
        followUpPlan: "",
        aiSummaryVerified: true,
      });
    } catch (err) {
      setError(err.message || "Unable to load consultation notes.");
    } finally {
      setLoading(false);
    }
  }, [reset]);

  useEffect(() => {
    if (!isPreviewMode) loadData();
    else {
      setAppointments(MOCK_APPOINTMENTS);
      setNotes(MOCK_CONSULTATION_NOTES);
      setLoading(false);
    }
  }, [isPreviewMode, loadData]);

    const onSubmit = async (data) => {
      if (isPreviewMode) {
        const apt = appointments.find((a) => a.id === data.appointmentId);
        const created = {
          id: `note-${Date.now()}`,
          appointmentId: data.appointmentId,
          patientName: apt?.patientName || "Patient",
          doctorName: "Dr. Meera Iyer",
          date: new Date().toISOString().slice(0, 10),
          aiSummaryVerified: data.aiSummaryVerified,
          diagnosisNotes: data.diagnosisNotes,
          followUpPlan: data.followUpPlan,
        };
        setNotes((prev) => [created, ...prev]);
        reset({ appointmentId: data.appointmentId, diagnosisNotes: "", followUpPlan: "", aiSummaryVerified: true });
        addToast({ type: "success", title: "Consultation Note Added (Preview)", message: "Saved locally in preview mode." });
        return;
      }

      if (!data.appointmentId) {
        addToast({ type: "error", title: "Select Appointment", message: "No assigned appointment selected." });
        return;
      }

        setSaving(true);
        try {
          await createConsultationNote(data.appointmentId, {
            diagnosisNotes: data.diagnosisNotes,
            followUpPlan: data.followUpPlan,
            aiSummaryVerified: Boolean(data.aiSummaryVerified),
          });
          addToast({ type: "success", title: "Consultation Note Saved", message: "Clinical note persisted to MongoDB." });
          await loadData();
        } catch (err) {
          addToast({ type: "error", title: "Save Failed", message: err.message });
        } finally {
          setSaving(false);
        }
      };

          if (loading) {
    return <DashboardSkeleton />;
  }

                    if (!isPreviewMode && error) {
    return <ErrorState title="Could not load consultation notes" message={error} onRetry={loadData} />;
  }

                    return (
                    <div className="space-y-6">
                      <PageHeader
                        eyebrow="Clinical Documentation"
                        title="Consultation Notes"
                        subtitle="Record clinical findings, follow-up instructions, and AI triage verification."
                      />

                      <div className="grid gap-6 lg:grid-cols-2">
                        <Card>
                          <CardHeader title="New Consultation Note" />
                          <CardContent>
                            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                              <div>
                                <label className="sht-label">Appointment</label>
                                <select className="sht-select" {...register("appointmentId", { required: true })}>
                                  {appointments.length === 0 && <option value="">No assigned appointments yet</option>}
                                  {appointments.map((a) => (
                                    <option key={a.id} value={a.id}>
                                      {a.patientName} — {a.date} {a.slot} ({a.status})
                                    </option>
                                  ))}
                                </select>
                              </div>
                        <div>
                          <label className="sht-label">Clinical Findings &amp; Assessment *</label>
                          <textarea
                            rows={4}
                            required
                            placeholder="Exam findings, vitals, clinical impression..."
                            className="sht-input resize-y"
                            {...register("diagnosisNotes", { required: true })}
                          />
                        </div>
                        <div>
                          <label className="sht-label">Treatment / Follow-up Plan *</label>
                          <textarea
                            rows={3}
                            required
                            placeholder="Prescriptions, diagnostics ordered, return precautions..."
                            className="sht-input resize-y"
                            {...register("followUpPlan", { required: true })}
                          />
                        </div>
                        <label className="flex cursor-pointer items-center gap-2.5 rounded-xl bg-[#F5F8FC] p-3 text-xs text-[#172B4D]">
                          <input type="checkbox" className="h-4 w-4 rounded text-[#0D9488]" {...register("aiSummaryVerified")} />
                          I reviewed and verified the AI pre-consultation summary directly with the patient.
                        </label>
                        <Button type="submit" loading={saving} disabled={appointments.length === 0}>
                          Save Consultation Note
                        </Button>
                      </form>
                    </CardContent>
                  </Card>

                            <Card>
                              <CardHeader
                                title="Recent Notes"
                                subtitle={isPreviewMode ? `${notes.length} recorded notes (mock)` : `${notes.length} recorded notes`}
                              />
                              <CardContent className="space-y-3">
                                {notes.length === 0 ? (
                                  <p className="text-xs text-[#64748B]">No consultation notes recorded yet.</p>
                                ) : (
                                  notes.map((n) => (
                                    <div key={n.id} className="space-y-1.5 rounded-2xl border border-slate-200/80 bg-[#F5F8FC] p-4 text-xs">
                                      <div className="flex items-center justify-between gap-2">
                                          <span className="font-bold text-[#102A43]">
                                            {n.patientName} ({String(n.appointmentId).slice(-6)})
                                          </span>
                                          <Badge tone={n.aiSummaryVerified ? "emerald" : "amber"}>
                                            {n.aiSummaryVerified ? "AI Summary Verified" : "Unverified"}
                                          </Badge>
                                      </div>
                                      <p className="text-[#172B4D]"><strong>Findings:</strong> {n.diagnosisNotes}</p>
                                      <p className="text-[#172B4D]"><strong>Plan:</strong> {n.followUpPlan}</p>
                                      <p className="text-[11px] text-[#64748B]">{n.date}</p>
                                    </div>
                                ))
            )}
                            </CardContent>
                          </Card>
                  </div>
                </div>
                );
}
