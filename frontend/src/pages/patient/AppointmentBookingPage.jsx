import React, { useCallback, useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { CalendarCheck, Clock } from "lucide-react";
import { bookAppointment } from "../../api/appointmentsApi.js";
import { getDoctorSlots, searchDoctors } from "../../api/doctorsApi.js";
import { listTriageSessions } from "../../api/triageApi.js";
import Button from "../../components/ui/Button.jsx";
import { Card, CardContent, CardHeader } from "../../components/ui/Card.jsx";
import Modal from "../../components/ui/Modal.jsx";
import { EmptyState, ErrorState, PageHeader } from "../../components/ui/StateFeedback.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { useToast } from "../../context/ToastContext.jsx";
import { MOCK_DOCTORS } from "../../mocks/mockDoctors.js";
import { MOCK_TRIAGE_SESSIONS } from "../../mocks/mockTriageData.js";

function tomorrowIso() {
  return new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
}

export default function AppointmentBookingPage() {
  const { doctorId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { addToast } = useToast();
  const { isPreviewMode } = useAuth();

  const previewVerified = MOCK_DOCTORS.filter((d) => d.verificationStatus === "VERIFIED");

  const [doctors, setDoctors] = useState(() => (isPreviewMode ? previewVerified : []));
  const [selectedDocId, setSelectedDocId] = useState(() => {
    if (isPreviewMode) {
      const match = previewVerified.find((d) => d.id === doctorId);
      return (match || previewVerified[0]).id;
    }
    return doctorId || "";
  });
  const [date, setDate] = useState(() => location.state?.preferredDate || tomorrowIso());
  const [slots, setSlots] = useState([]);
  const [slotsBlocked, setSlotsBlocked] = useState(false);
  const [slot, setSlot] = useState(() => location.state?.preferredSlot || "");
  const [triageSessions, setTriageSessions] = useState(() => (isPreviewMode ? MOCK_TRIAGE_SESSIONS : []));
  const [triageSessionId, setTriageSessionId] = useState(() =>
    isPreviewMode ? MOCK_TRIAGE_SESSIONS[0].id : ""
  );
  const [confirmOpen, setConfirmOpen] = useState(false);

  const [loadingInit, setLoadingInit] = useState(!isPreviewMode);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [bookingError, setBookingError] = useState("");

  const loadInitialData = useCallback(async () => {
    setLoadingInit(true);
    setError("");
    try {
      const [docsRes, triageRes] = await Promise.all([
        searchDoctors({}),
        listTriageSessions().catch(() => ({ sessions: [] })),
      ]);
      const docs = docsRes.doctors || [];
      setDoctors(docs);
      const preferred = docs.find((d) => d.id === doctorId) || docs[0];
      if (preferred) setSelectedDocId(preferred.id);

      const sessions = triageRes.sessions || [];
      setTriageSessions(sessions);
      if (sessions[0]?._id) setTriageSessionId(sessions[0]._id);
    } catch (err) {
      setError(err.message || "Unable to load doctors or triage sessions.");
    } finally {
      setLoadingInit(false);
    }
  }, [doctorId]);

  useEffect(() => {
    if (isPreviewMode) {
      const doc = previewVerified.find((d) => d.id === selectedDocId) || previewVerified[0];
      setSlots((doc.sampleSlots || []).map((s) => ({ slot: s, available: true })));
      if (!slot && doc.sampleSlots?.[0]) setSlot(doc.sampleSlots[0]);
      setLoadingInit(false);
    } else {
      loadInitialData();
    }
  }, [isPreviewMode, loadInitialData]);

  const loadSlots = useCallback(async ({ clearError = true } = {}) => {
    if (isPreviewMode || !selectedDocId || !date) return;
    setLoadingSlots(true);
    if (clearError) setBookingError("");
    try {
      const res = await getDoctorSlots(selectedDocId, date);
      setSlotsBlocked(Boolean(res.blocked));
      const fetched = res.slots || [];
      setSlots(fetched);
      const firstAvail = fetched.find((s) => s.available);
      setSlot((prev) => {
        if (prev && fetched.some((s) => s.slot === prev && s.available)) return prev;
        return firstAvail ? firstAvail.slot : "";
      });
    } catch (err) {
      setSlots([]);
      setBookingError(err.message || "Unable to fetch available slots for selected date.");
    } finally {
      setLoadingSlots(false);
    }
  }, [isPreviewMode, selectedDocId, date]);

  useEffect(() => {
    if (!isPreviewMode) {
      loadSlots();
    } else {
      const doc = previewVerified.find((d) => d.id === selectedDocId) || previewVerified[0];
      setSlots((doc.sampleSlots || []).map((s) => ({ slot: s, available: true })));
    }
  }, [isPreviewMode, selectedDocId, date, loadSlots]);

  const selectedDoc = doctors.find((d) => d.id === selectedDocId) || doctors[0];

  const handleConfirm = async () => {
    if (!selectedDoc || !slot) return;
    setConfirmOpen(false);
    setBookingError("");

    if (isPreviewMode) {
      addToast({
        type: "success",
        title: "Appointment Preview Confirmed",
        message: `${selectedDoc.name} on ${date} at ${slot}.`,
      });
      navigate("/patient/appointments");
      return;
    }

    setSubmitting(true);
    try {
      await bookAppointment({
        doctorId: selectedDoc.id,
        date,
        slot,
        triageSessionId: triageSessionId || undefined,
      });
      addToast({
        type: "success",
        title: "Appointment Booked",
        message: `Confirmed slot with ${selectedDoc.name} on ${date} at ${slot}.`,
      });
      navigate("/patient/appointments");
    } catch (err) {
      setBookingError(err.message || "Could not confirm booking.");
      addToast({
        type: "error",
        title: err.status === 409 ? "Slot Conflict" : "Booking Failed",
        message: err.message || "Please choose another slot.",
      });
      loadSlots({ clearError: false });
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingInit) {
    return <Card className="p-8 text-center text-sm text-slate-500">Loading verified doctors...</Card>;
  }

  if (!isPreviewMode && error) {
    return <ErrorState title="Could not load booking page" message={error} onRetry={loadInitialData} />;
  }

  if (!selectedDoc) {
    return (
      <EmptyState
        title="No verified doctors available"
        description="Please ask an administrator to verify a doctor profile first."
        actionLabel="Back to Directory"
        onAction={() => navigate("/patient/doctors")}
      />
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        title="Book Specialist Appointment"
        subtitle="Select a verified doctor, conflict-checked time slot, and attach your pre-consultation triage summary."
      />

      {bookingError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800" role="alert">
          {bookingError}
        </div>
      )}

      <Card>
        <CardHeader
          title="Appointment Details"
          subtitle="Transactional slot locking prevents double-booking and past-date scheduling"
        />
        <CardContent className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="bookingDoctorSelect" className="mb-1 block text-xs font-medium text-slate-700">
                Select Verified Doctor
              </label>
              <select
                id="bookingDoctorSelect"
                value={selectedDocId}
                onChange={(e) => {
                  setSelectedDocId(e.target.value);
                  setSlot("");
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
              >
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} — {d.specialization} (₹{d.fee})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="bookingDateInput" className="mb-1 block text-xs font-medium text-slate-700">
                Appointment Date
              </label>
              <input
                id="bookingDateInput"
                type="date"
                min={new Date().toISOString().slice(0, 10)}
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-2 block text-xs font-medium text-slate-700">
              {isPreviewMode ? "Available Time Slots (Demo)" : `Available Time Slots (${date})`}
            </label>
            {loadingSlots ? (
              <p className="text-xs text-slate-500">Checking doctor availability...</p>
            ) : slotsBlocked ? (
              <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                Doctor has marked {date} as blocked/unavailable. Please select another date.
              </p>
            ) : slots.length === 0 ? (
              <p className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-500">
                No consulting hours scheduled on this date. Please select another day.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {slots.map((s) => (
                  <button
                    key={s.slot}
                    type="button"
                    disabled={!s.available}
                    onClick={() => setSlot(s.slot)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition ${
                      !s.available
                        ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400 line-through"
                        : slot === s.slot
                          ? "border-teal-600 bg-teal-600 text-white"
                          : "border-slate-300 bg-white text-slate-700 hover:border-teal-400"
                    }`}
                  >
                    <Clock className="h-3.5 w-3.5" />
                    {s.slot}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <label htmlFor="bookingTriageSelect" className="mb-1 block text-xs font-medium text-slate-700">
              Attach Triage Summary for Doctor Review
            </label>
            <select
              id="bookingTriageSelect"
              value={triageSessionId}
              onChange={(e) => setTriageSessionId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
            >
              <option value="">Do not attach a triage report</option>
              {triageSessions.map((s) => {
                const sid = s._id || s.id;
                const urg = s.resultId?.finalUrgency || s.urgency || "ASSESSED";
                return (
                  <option key={sid} value={sid}>
                    {s.chiefComplaint || "Triage Session"} ({urg})
                  </option>
                );
              })}
            </select>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
            <div>
              <p className="font-semibold text-slate-900">{selectedDoc.name}</p>
              <p className="text-slate-600">
                {selectedDoc.hospital} · {date} {slot ? `at ${slot}` : "— choose an available slot"}
              </p>
            </div>
            <p className="text-base font-bold text-slate-900">₹{selectedDoc.fee}</p>
          </div>

          <Button size="lg" disabled={!slot || submitting} loading={submitting} onClick={() => setConfirmOpen(true)}>
            <CalendarCheck className="h-4 w-4" />
            Confirm Booking
          </Button>
        </CardContent>
      </Card>

      <Modal
        open={confirmOpen}
        title="Confirm Appointment Booking"
        description={`Book ${selectedDoc.name} (${selectedDoc.specialization}) on ${date} at ${slot}?`}
        confirmText="Book Appointment"
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirm}
      />
    </div>
  );
}
