import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { Activity, Calendar, ClipboardList, FileText, Plus } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { StatusBadge, UrgencyBadge } from "../../components/ui/Badge.jsx";
import Button from "../../components/ui/Button.jsx";
import { Card, CardContent, CardHeader } from "../../components/ui/Card.jsx";
import StatCard from "../../components/ui/StatCard.jsx";
import { DisclaimerBanner, PageHeader } from "../../components/ui/StateFeedback.jsx";
import { MOCK_APPOINTMENTS, MOCK_PATIENT_ACTIVITY_CHART } from "../../mocks/mockAppointments.js";
import { MOCK_MEDICAL_REPORTS, MOCK_TRIAGE_SESSIONS } from "../../mocks/mockTriageData.js";

export default function PatientDashboard() {
  const navigate = useNavigate();
  const upcomingAppointments = MOCK_APPOINTMENTS.filter(
    (a) => a.patientName === "Aarav Sharma" && (a.status === "CONFIRMED" || a.status === "BOOKED")
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Patient Dashboard"
        subtitle="Track your pre-consultation triage sessions, specialist referrals, and upcoming visits."
        action={
          <Button onClick={() => navigate("/patient/triage/new")}>
            <Plus className="h-4 w-4" />
            Start New Triage
          </Button>
        }
      />

      <DisclaimerBanner compact />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Triage Sessions" value={MOCK_TRIAGE_SESSIONS.length} helper="Last: Nov 19, 2026" icon={Activity} accent="teal" />
        <StatCard label="Upcoming Visits" value={upcomingAppointments.length} helper="Next: Dr. Arjun Kulkarni" icon={Calendar} accent="sky" />
        <StatCard label="Medical Reports" value={MOCK_MEDICAL_REPORTS.length} helper="1 pending OCR verification" icon={FileText} accent="amber" />
        <StatCard label="Latest Urgency" value="URGENT" helper="Pulmonologist recommended" icon={ClipboardList} accent="amber" />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Health Activity Overview" subtitle="Monthly triage sessions vs booked consultations (mock data)" />
          <CardContent>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={MOCK_PATIENT_ACTIVITY_CHART}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="sessions" name="Triage Sessions" fill="#0d9488" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="appointments" name="Appointments" fill="#0284c7" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader
            title="Upcoming Appointments"
            action={
              <Link to="/patient/appointments" className="text-xs font-semibold text-teal-700 hover:underline">
                View all
              </Link>
            }
          />
          <CardContent className="space-y-3">
            {upcomingAppointments.map((apt) => (
              <div key={apt.id} className="rounded-lg border border-slate-200 p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-slate-900">{apt.doctorName}</p>
                  <StatusBadge status={apt.status} />
                </div>
                <p className="text-xs text-teal-700">{apt.specialization}</p>
                <p className="mt-1.5 text-xs text-slate-600">
                  {apt.date} at {apt.slot}
                </p>
              </div>
            ))}
            <Button variant="outline" size="sm" className="w-full" onClick={() => navigate("/patient/doctors")}>
              Search Verified Doctors
            </Button>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Recent Triage Reports"
          subtitle="Click any session to inspect urgency, specialist recommendation, and doctor summary"
        />
        <CardContent className="divide-y divide-slate-100 p-0">
          {MOCK_TRIAGE_SESSIONS.map((session) => (
            <div
              key={session.id}
              className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 hover:bg-slate-50"
            >
              <div>
                <p className="text-sm font-semibold text-slate-900">{session.chiefComplaint}</p>
                <p className="mt-0.5 text-xs text-slate-500">
                  {session.date} · {session.language} · Recommended: {session.recommendedSpecialization}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <UrgencyBadge urgency={session.urgency} />
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => navigate(`/patient/triage/results/${session.id}`)}
                >
                  Open Report
                </Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
