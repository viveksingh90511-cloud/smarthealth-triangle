import React, { useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { CalendarCheck, Clock } from "lucide-react";
import Button from "../../components/ui/Button.jsx";
import { Card, CardContent, CardHeader } from "../../components/ui/Card.jsx";
import Modal from "../../components/ui/Modal.jsx";
import { PageHeader } from "../../components/ui/StateFeedback.jsx";
import { useToast } from "../../context/ToastContext.jsx";
import { MOCK_DOCTORS } from "../../mocks/mockDoctors.js";
import { MOCK_TRIAGE_SESSIONS } from "../../mocks/mockTriageData.js";

export default function AppointmentBookingPage() {
  const { doctorId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { addToast } = useToast();

  const verifiedDoctors = MOCK_DOCTORS.filter((d) => d.verificationStatus === "VERIFIED");
  const initialDoc = verifiedDoctors.find((d) => d.id === doctorId) || verifiedDoctors[0];

  const [selectedDocId, setSelectedDocId] = useState(initialDoc.id);
  const [date, setDate] = useState("2026-11-24");
  const [slot, setSlot] = useState(location.state?.preferredSlot || initialDoc.sampleSlots[0]);
  const [triageSessionId, setTriageSessionId] = useState(MOCK_TRIAGE_SESSIONS[0].id);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const selectedDoc = verifiedDoctors.find((d) => d.id === selectedDocId) || verifiedDoctors[0];

  const handleConfirm = () => {
    setConfirmOpen(false);
    addToast({
      type: "success",
      title: "Appointment Preview Confirmed",
      message: `${selectedDoc.name} on ${date} at ${slot}. Real conflict-locked persistence arrives in Phase 7.`,
    });
    navigate("/patient/appointments");
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        title="Book Specialist Appointment"
        subtitle="Select a verified doctor, preferred slot, and attach your pre-consultation triage summary."
      />

      <Card>
        <CardHeader title="Appointment Details" subtitle="Phase 7 adds transactional double-booking protection" />
        <CardContent className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Select Verified Doctor</label>
              <select
                value={selectedDocId}
                onChange={(e) => {
                  const next = verifiedDoctors.find((d) => d.id === e.target.value);
                  setSelectedDocId(e.target.value);
                  if (next) setSlot(next.sampleSlots[0]);
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
              >
                {verifiedDoctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} — {d.specialization} (₹{d.fee})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Appointment Date</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-2 block text-xs font-medium text-slate-700">Available Time Slots (Demo)</label>
            <div className="flex flex-wrap gap-2">
              {selectedDoc.sampleSlots.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSlot(s)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition ${
                    slot === s
                      ? "border-teal-600 bg-teal-600 text-white"
                      : "border-slate-300 bg-white text-slate-700 hover:border-teal-400"
                  }`}
                >
                  <Clock className="h-3.5 w-3.5" />
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Attach Triage Summary for Doctor Review
            </label>
            <select
              value={triageSessionId}
              onChange={(e) => setTriageSessionId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-500 focus:outline-none"
            >
              <option value="">Do not attach a triage report</option>
              {MOCK_TRIAGE_SESSIONS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.id} — {s.chiefComplaint} ({s.urgency})
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
            <div>
              <p className="font-semibold text-slate-900">{selectedDoc.name}</p>
              <p className="text-slate-600">{selectedDoc.hospital} · {date} at {slot}</p>
            </div>
            <p className="text-base font-bold text-slate-900">₹{selectedDoc.fee}</p>
          </div>

          <Button size="lg" onClick={() => setConfirmOpen(true)}>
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
