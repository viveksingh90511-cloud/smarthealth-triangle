import React, { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, BadgeCheck, Building2, Calendar, Clock, Languages } from "lucide-react";
import { getDoctorById, getDoctorSlots } from "../../api/doctorsApi.js";
import { Badge } from "../../components/ui/Badge.jsx";
import Button from "../../components/ui/Button.jsx";
import { Card, CardContent, CardHeader } from "../../components/ui/Card.jsx";
import { CardSkeleton } from "../../components/ui/Skeleton.jsx";
import { ErrorState } from "../../components/ui/StateFeedback.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { MOCK_DOCTORS } from "../../mocks/mockDoctors.js";

function tomorrowIsoDate() {
  const d = new Date(Date.now() + 86_400_000);
  return d.toISOString().slice(0, 10);
}

export default function DoctorProfilePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isPreviewMode } = useAuth();
  const previewDate = tomorrowIsoDate();

  const [loading, setLoading] = useState(!isPreviewMode);
  const [error, setError] = useState("");
  const [doctor, setDoctor] = useState(() =>
    isPreviewMode ? MOCK_DOCTORS.find((d) => d.id === id) || MOCK_DOCTORS[0] : null
  );
  const [liveSlots, setLiveSlots] = useState([]);

  const loadDoctor = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [docRes, slotsRes] = await Promise.all([
        getDoctorById(id),
        getDoctorSlots(id, previewDate).catch(() => ({ slots: [] })),
      ]);
      setDoctor(docRes.doctor);
      setLiveSlots((slotsRes.slots || []).filter((s) => s.available).map((s) => s.slot));
    } catch (err) {
      setError(err.message || "Unable to load doctor profile.");
    } finally {
      setLoading(false);
    }
  }, [id, previewDate]);

  useEffect(() => {
    if (!isPreviewMode && id) {
      loadDoctor();
    } else {
      setDoctor(MOCK_DOCTORS.find((d) => d.id === id) || MOCK_DOCTORS[0]);
      setLoading(false);
    }
  }, [id, isPreviewMode, loadDoctor]);

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl space-y-5">
        <CardSkeleton lines={4} />
        <CardSkeleton lines={4} />
      </div>
    );
  }

  if (!isPreviewMode && error) {
    return <ErrorState title="Could not load doctor profile" message={error} onRetry={loadDoctor} />;
  }

  if (!doctor) return null;

  const slots = isPreviewMode ? doctor.sampleSlots || [] : liveSlots;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Button variant="ghost" size="sm" onClick={() => navigate("/patient/doctors")}>
        <ArrowLeft className="h-4 w-4" />
        Back to Directory
      </Button>

              <div className="overflow-hidden rounded-3xl bg-gradient-to-br from-[#102A43] via-[#133B5C] to-[#0D9488] p-6 text-white shadow-lg sm:p-8">
                <div className="flex flex-wrap items-start justify-between gap-6">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h1 className="text-2xl font-extrabold text-white sm:text-3xl">{doctor.name}</h1>
                      <Badge tone="emerald">
                        <BadgeCheck className="h-3.5 w-3.5" />
                        {doctor.verificationStatus === "VERIFIED" ? "Verified Profile" : doctor.verificationStatus}
                      </Badge>
                    </div>
                      <p className="text-sm font-bold text-teal-300">{doctor.specialization}</p>
                      <p className="text-xs text-slate-200">{doctor.qualification} · Reg: {doctor.registrationNumber}</p>
                      <div className="flex flex-wrap gap-4 pt-2 text-xs text-slate-200">
                        <span className="flex items-center gap-1.5">
                          <Building2 className="h-4 w-4 text-sky-300" />
                          {doctor.hospital}, {doctor.city}
                        </span>
                        <span className="flex items-center gap-1.5">
                          <Languages className="h-4 w-4 text-sky-300" />
                          {(doctor.languages || []).join(", ")}
                        </span>
                      </div>
                    </div>

                      <div className="rounded-2xl border border-white/15 bg-white/10 p-5 text-right backdrop-blur-xs">
                        <p className="text-xs text-sky-200">Consultation Fee</p>
                        <p className="text-2xl font-extrabold text-white">₹{doctor.fee}</p>
                        <Button
                          size="sm"
                          className="mt-3 w-full"
                          onClick={() => navigate(`/patient/appointments/book/${doctor.id}`)}
                        >
                          <Calendar className="h-4 w-4" />
                          Book Appointment
                        </Button>
                      </div>
                </div>
              </div>

              <div className="grid gap-6 md:grid-cols-2">
                <Card>
                  <CardHeader title="Clinical Biography" />
                    <CardContent className="text-sm leading-relaxed text-[#172B4D]">
                      {doctor.bio || "Verified specialist accepting pre-consultation triage summaries."}
                    </CardContent>
                </Card>

                <Card>
                  <CardHeader
                    title={isPreviewMode ? "Sample Upcoming Slots (Phase 1 Preview)" : `Available Slots (${previewDate})`}
                    subtitle="Live availability & double-booking locks enforced by backend"
                  />
                  <CardContent className="flex flex-wrap gap-2">
                    {slots.length === 0 ? (
                        <p className="text-xs text-[#64748B]">
                          No free slots on {previewDate}. Click &quot;Book Appointment&quot; to check another date.
                        </p>
                        ) : (
              slots.slice(0, 8).map((slot) => (
                        <button
                          key={slot}
                          type="button"
                          onClick={() =>
                            navigate(`/patient/appointments/book/${doctor.id}`, {
                              state: { preferredSlot: slot, preferredDate: previewDate },
                            })
                          }
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-[#F5F8FC] px-3.5 py-2 text-xs font-semibold text-[#102A43] transition hover:border-[#0D9488] hover:bg-teal-50 hover:text-[#0D9488]"
                        >
                          <Clock className="h-3.5 w-3.5" />
                          {slot}
                        </button>
                        ))
            )}
                      </CardContent>
        </Card>
              </div>
            </div>
            );
}
