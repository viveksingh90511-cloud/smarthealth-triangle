import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Calendar, Plus } from "lucide-react";
import { StatusBadge, UrgencyBadge } from "../../components/ui/Badge.jsx";
import Button from "../../components/ui/Button.jsx";
import { Card, CardContent } from "../../components/ui/Card.jsx";
import Modal from "../../components/ui/Modal.jsx";
import { EmptyState, PageHeader } from "../../components/ui/StateFeedback.jsx";
import { useToast } from "../../context/ToastContext.jsx";
import { MOCK_APPOINTMENTS } from "../../mocks/mockAppointments.js";

const TABS = ["ALL", "UPCOMING", "COMPLETED", "CANCELLED"];

export default function MyAppointmentsPage() {
  const navigate = useNavigate();
  const { addToast } = useToast();
  const [appointments, setAppointments] = useState(
    MOCK_APPOINTMENTS.filter((a) => a.patientName === "Aarav Sharma")
  );
  const [tab, setTab] = useState("ALL");
  const [cancelTarget, setCancelTarget] = useState(null);

  const filtered = appointments.filter((a) => {
    if (tab === "ALL") return true;
    if (tab === "UPCOMING") return a.status === "BOOKED" || a.status === "CONFIRMED";
    return a.status === tab;
  });

  const handleConfirmCancel = () => {
    if (!cancelTarget) return;
    setAppointments((prev) =>
      prev.map((item) => (item.id === cancelTarget.id ? { ...item, status: "CANCELLED" } : item))
    );
    addToast({
      type: "warning",
      title: "Appointment Cancelled (UI Preview)",
      message: `${cancelTarget.doctorName} (${cancelTarget.date}) marked cancelled locally.`,
    });
    setCancelTarget(null);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Appointments"
        subtitle="Review upcoming visits, reschedule slots, or inspect completed consultations."
        action={
          <Button size="sm" onClick={() => navigate("/patient/doctors")}>
            <Plus className="h-4 w-4" />
            Book New Appointment
          </Button>
        }
      />

      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              tab === t
                ? "bg-teal-600 text-white"
                : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No appointments in this category"
          description="Book a verified specialist based on your latest triage assessment."
          actionLabel="Find Doctors"
          onAction={() => navigate("/patient/doctors")}
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((apt) => (
            <Card key={apt.id}>
              <CardContent className="flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-semibold text-slate-900">{apt.doctorName}</h3>
                    <StatusBadge status={apt.status} />
                    <UrgencyBadge urgency={apt.urgency} />
                  </div>
                  <p className="text-xs font-medium text-teal-700">{apt.specialization}</p>
                  <p className="flex items-center gap-1.5 text-xs text-slate-600">
                    <Calendar className="h-3.5 w-3.5 text-slate-400" />
                    {apt.date} at {apt.slot} · Complaint: {apt.chiefComplaint}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => navigate(`/patient/triage/results/${apt.triageSessionId}`)}
                  >
                    Triage Summary
                  </Button>
                  {(apt.status === "CONFIRMED" || apt.status === "BOOKED") && (
                    <>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => navigate(`/patient/appointments/book/${apt.doctorId}`)}
                      >
                        Reschedule
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => setCancelTarget(apt)}
                      >
                        Cancel
                      </Button>
                    </>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(cancelTarget)}
        title="Cancel Appointment?"
        description={
          cancelTarget
            ? `Cancel consultation with ${cancelTarget.doctorName} on ${cancelTarget.date} at ${cancelTarget.slot}?`
            : ""
        }
        confirmText="Yes, Cancel Appointment"
        confirmVariant="danger"
        onClose={() => setCancelTarget(null)}
        onConfirm={handleConfirmCancel}
      />
    </div>
  );
}
