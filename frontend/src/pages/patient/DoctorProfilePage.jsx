import React from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, BadgeCheck, Building2, Calendar, Clock, Languages } from "lucide-react";
import { Badge } from "../../components/ui/Badge.jsx";
import Button from "../../components/ui/Button.jsx";
import { Card, CardContent, CardHeader } from "../../components/ui/Card.jsx";
import { MOCK_DOCTORS } from "../../mocks/mockDoctors.js";

export default function DoctorProfilePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const doctor = MOCK_DOCTORS.find((d) => d.id === id) || MOCK_DOCTORS[0];

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Button variant="ghost" size="sm" onClick={() => navigate("/patient/doctors")}>
        <ArrowLeft className="h-4 w-4" />
        Back to Directory
      </Button>

      <Card>
        <CardContent className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold text-slate-900">{doctor.name}</h1>
              <Badge tone="emerald">
                <BadgeCheck className="h-3.5 w-3.5" />
                Verified Profile
              </Badge>
            </div>
            <p className="text-sm font-semibold text-teal-700">{doctor.specialization}</p>
            <p className="text-xs text-slate-600">{doctor.qualification} · Reg: {doctor.registrationNumber}</p>
            <div className="flex flex-wrap gap-4 pt-2 text-xs text-slate-600">
              <span className="flex items-center gap-1.5">
                <Building2 className="h-4 w-4 text-slate-400" />
                {doctor.hospital}, {doctor.city}
              </span>
              <span className="flex items-center gap-1.5">
                <Languages className="h-4 w-4 text-slate-400" />
                {doctor.languages.join(", ")}
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-right">
            <p className="text-xs text-slate-500">Consultation Fee</p>
            <p className="text-xl font-bold text-slate-900">₹{doctor.fee}</p>
            <Button
              size="sm"
              className="mt-3 w-full"
              onClick={() => navigate(`/patient/appointments/book/${doctor.id}`)}
            >
              <Calendar className="h-4 w-4" />
              Book Appointment
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader title="Clinical Biography" />
          <CardContent className="text-sm leading-relaxed text-slate-700">
            {doctor.bio}
          </CardContent>
        </Card>

        <Card>
          <CardHeader title="Sample Upcoming Slots (Phase 1 Preview)" subtitle="Live availability & double-booking locks connect in Phase 7" />
          <CardContent className="flex flex-wrap gap-2">
            {doctor.sampleSlots.map((slot) => (
              <button
                key={slot}
                type="button"
                onClick={() => navigate(`/patient/appointments/book/${doctor.id}`, { state: { preferredSlot: slot } })}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:border-teal-500 hover:text-teal-700"
              >
                <Clock className="h-3.5 w-3.5" />
                {slot}
              </button>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
