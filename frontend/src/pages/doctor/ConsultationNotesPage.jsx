import React, { useState } from "react";
import { useForm } from "react-hook-form";
import { Badge } from "../../components/ui/Badge.jsx";
import Button from "../../components/ui/Button.jsx";
import { Card, CardContent, CardHeader } from "../../components/ui/Card.jsx";
import { PageHeader } from "../../components/ui/StateFeedback.jsx";
import { useToast } from "../../context/ToastContext.jsx";
import { MOCK_APPOINTMENTS, MOCK_CONSULTATION_NOTES } from "../../mocks/mockAppointments.js";

export default function ConsultationNotesPage() {
  const { addToast } = useToast();
  const [notes, setNotes] = useState(MOCK_CONSULTATION_NOTES);
  const { register, handleSubmit, reset } = useForm({
    defaultValues: {
      appointmentId: MOCK_APPOINTMENTS[0].id,
      diagnosisNotes: "",
      followUpPlan: "",
      aiSummaryVerified: true,
    },
  });

  const onSubmit = (data) => {
    const apt = MOCK_APPOINTMENTS.find((a) => a.id === data.appointmentId);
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
    addToast({ type: "success", title: "Consultation Note Added (Preview)", message: "Persisted via MongoDB in Phase 8." });
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Consultation Notes" subtitle="Record clinical findings, follow-up instructions, and AI triage verification." />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="New Consultation Note" />
          <CardContent>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Appointment</label>
                <select className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" {...register("appointmentId")}>
                  {MOCK_APPOINTMENTS.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.id} — {a.patientName} ({a.date})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Clinical Findings &amp; Assessment *</label>
                <textarea rows={4} required placeholder="Exam findings, vitals, clinical impression..." className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" {...register("diagnosisNotes", { required: true })} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Treatment / Follow-up Plan *</label>
                <textarea rows={3} required placeholder="Prescriptions, diagnostics ordered, return precautions..." className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" {...register("followUpPlan", { required: true })} />
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-700">
                <input type="checkbox" className="h-4 w-4 text-teal-600" {...register("aiSummaryVerified")} />
                I reviewed and verified the AI pre-consultation summary directly with the patient.
              </label>
              <Button type="submit">Save Consultation Note</Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader title="Recent Notes" subtitle={`${notes.length} recorded notes (mock)`} />
          <CardContent className="space-y-3">
            {notes.map((n) => (
              <div key={n.id} className="rounded-lg border border-slate-200 p-3.5 text-xs space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900">{n.patientName} ({n.appointmentId})</span>
                  <Badge tone={n.aiSummaryVerified ? "emerald" : "amber"}>
                    {n.aiSummaryVerified ? "AI Summary Verified" : "Unverified"}
                  </Badge>
                </div>
                <p className="text-slate-700"><strong>Findings:</strong> {n.diagnosisNotes}</p>
                <p className="text-slate-700"><strong>Plan:</strong> {n.followUpPlan}</p>
                <p className="text-[11px] text-slate-400">{n.date}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
