import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Calendar, Clock, Plus } from "lucide-react";
import { cancelAppointment, listAppointments, rescheduleAppointment } from "../../api/appointmentsApi.js";
import { getDoctorSlots } from "../../api/doctorsApi.js";
import { StatusBadge, UrgencyBadge } from "../../components/ui/Badge.jsx";
import Button from "../../components/ui/Button.jsx";
import { Card, CardContent } from "../../components/ui/Card.jsx";
import Modal from "../../components/ui/Modal.jsx";
import { EmptyState, ErrorState, PageHeader } from "../../components/ui/StateFeedback.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { useToast } from "../../context/ToastContext.jsx";
import { MOCK_APPOINTMENTS } from "../../mocks/mockAppointments.js";

const TABS = ["ALL", "UPCOMING", "COMPLETED", "CANCELLED"];

function tomorrowIso() {
  return new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
}

export default function MyAppointmentsPage() {
  const navigate = useNavigate();
  const { addToast } = useToast();
  const { isPreviewMode } = useAuth();

  const [appointments, setAppointments] = useState(() =>
    isPreviewMode ? MOCK_APPOINTMENTS.filter((a) => a.patientName === "Aarav Sharma") : []
  );
  const [loading, setLoading] = useState(!isPreviewMode);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("ALL");
  const [cancelTarget, setCancelTarget] = useState(null);

  // Reschedule state
  const [reschedTarget, setReschedTarget] = useState(null);
  const [reschedDate, setReschedDate] = useState(tomorrowIso);
  const [reschedSlots, setReschedSlots] = useState([]);
  const [reschedSlot, setReschedSlot] = useState("");
  const [reschedBusy, setReschedBusy] = useState(false);

  const loadAppointments = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await listAppointments("ALL");
      setAppointments(res.appointments || []);
    } catch (err) {
      setError(err.message || "Unable to fetch appointments.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isPreviewMode) {
      loadAppointments();
    } else {
      setAppointments(MOCK_APPOINTMENTS.filter((a) => a.patientName === "Aarav Sharma"));
      setLoading(false);
    }
  }, [isPreviewMode, loadAppointments]);

  const loadReschedSlots = useCallback(async (doctorId, dt) => {
    if (isPreviewMode || !doctorId || !dt) return;
    try {
      const res = await getDoctorSlots(doctorId, dt);
      const avail = (res.slots || []).filter((s) => s.available);
      setReschedSlots(avail);
      setReschedSlot(avail[0]?.slot || "");
    } catch {
      setReschedSlots([]);
      setReschedSlot("");
    }
  }, [isPreviewMode]);

  const openReschedule = (apt) => {
    if (isPreviewMode) {
      navigate(`/patient/appointments/book/${apt.doctorId}`);
      return;
    }
    const nextDate = apt.date >= new Date().toISOString().slice(0, 10) ? apt.date : tomorrowIso();
    setReschedTarget(apt);
    setReschedDate(nextDate);
    loadReschedSlots(apt.doctorId, nextDate);
  };

  const handleConfirmReschedule = async () => {
    if (!reschedTarget || !reschedSlot) return;
    setReschedBusy(true);
    try {
      await rescheduleAppointment(reschedTarget.id, { date: reschedDate, slot: reschedSlot });
      addToast({
        type: "success",
        title: "Appointment Rescheduled",
        message: `Moved to ${reschedDate} at ${reschedSlot}.`,
      });
      setReschedTarget(null);
      loadAppointments();
    } catch (err) {
      addToast({ type: "error", title: "Reschedule failed", message: err.message });
    } finally {
      setReschedBusy(false);
    }
  };

  const filtered = appointments.filter((a) => {
    if (tab === "ALL") return true;
    if (tab === "UPCOMING") return a.status === "BOOKED" || a.status === "CONFIRMED";
    return a.status === tab;
  });

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    if (isPreviewMode) {
      setAppointments((prev) =>
        prev.map((item) => (item.id === cancelTarget.id ? { ...item, status: "CANCELLED" } : item))
      );
      addToast({
        type: "warning",
        title: "Appointment Cancelled (UI Preview)",
        message: `${cancelTarget.doctorName} (${cancelTarget.date}) marked cancelled locally.`,
      });
      setCancelTarget(null);
      return;
    }

    try {
      await cancelAppointment(cancelTarget.id, "Cancelled by patient via portal");
      addToast({
        type: "warning",
        title: "Appointment Cancelled",
        message: `${cancelTarget.doctorName} (${cancelTarget.date}) cancelled.`,
      });
      setCancelTarget(null);
      loadAppointments();
    } catch (err) {
      addToast({ type: "error", title: "Cancel failed", message: err.message });
    }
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

      {loading ? (
        <Card className="p-8 text-center text-sm text-slate-500">Loading your appointments...</Card>
      ) : !isPreviewMode && error ? (
        <ErrorState title="Could not load appointments" message={error} onRetry={loadAppointments} />
      ) : filtered.length === 0 ? (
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
                    {apt.date} at {apt.slot} · Complaint: {apt.chiefComplaint || "Pre-consultation visit"}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {(apt.triageResultId || apt.triageSessionId) && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        navigate(`/patient/triage/results/${apt.triageResultId || apt.triageSessionId}`)
                      }
                    >
                      Triage Summary
                    </Button>
                  )}
                  {(apt.status === "CONFIRMED" || apt.status === "BOOKED") && (
                    <>
                      <Button variant="outline" size="sm" onClick={() => openReschedule(apt)}>
                        Reschedule
                      </Button>
                      <Button variant="danger" size="sm" onClick={() => setCancelTarget(apt)}>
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

      {reschedTarget && (
        <Card className="border-teal-300 bg-teal-50/40">
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-semibold text-slate-900">
                Reschedule {reschedTarget.doctorName}
              </h4>
              <Button variant="ghost" size="sm" onClick={() => setReschedTarget(null)}>
                Close
              </Button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">New Date</label>
                <input
                  type="date"
                  min={new Date().toISOString().slice(0, 10)}
                  value={reschedDate}
                  onChange={(e) => {
                    setReschedDate(e.target.value);
                    loadReschedSlots(reschedTarget.doctorId, e.target.value);
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Available Slot</label>
                <div className="flex flex-wrap gap-1.5">
                  {reschedSlots.length === 0 ? (
                    <span className="text-xs text-slate-500">No slots open on {reschedDate}.</span>
                  ) : (
                    reschedSlots.map((s) => (
                      <button
                        key={s.slot}
                        type="button"
                        onClick={() => setReschedSlot(s.slot)}
                        className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs ${
                          reschedSlot === s.slot
                            ? "border-teal-600 bg-teal-600 text-white"
                            : "border-slate-300 bg-white text-slate-700"
                        }`}
                      >
                        <Clock className="h-3 w-3" />
                        {s.slot}
                      </button>
                    ))
                  )}
                </div>
              </div>
            </div>
            <Button size="sm" disabled={!reschedSlot} loading={reschedBusy} onClick={handleConfirmReschedule}>
              Confirm New Slot
            </Button>
          </CardContent>
        </Card>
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
