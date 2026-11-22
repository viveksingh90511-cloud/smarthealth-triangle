import React from "react";
import { useNavigate } from "react-router-dom";
import { Calendar, ClipboardCheck, Clock, Users } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { StatusBadge, UrgencyBadge } from "../../components/ui/Badge.jsx";
import Button from "../../components/ui/Button.jsx";
import { Card, CardContent, CardHeader } from "../../components/ui/Card.jsx";
import StatCard from "../../components/ui/StatCard.jsx";
import { PageHeader } from "../../components/ui/StateFeedback.jsx";
import { MOCK_APPOINTMENTS, MOCK_URGENCY_DISTRIBUTION } from "../../mocks/mockAppointments.js";

export default function DoctorDashboard() {
  const navigate = useNavigate();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Doctor Clinical Dashboard"
        subtitle="Review pre-consultation AI triage summaries, manage appointments, and update availability."
        action={
          <Button size="sm" onClick={() => navigate("/doctor/availability")}>
            Manage Availability
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Scheduled Visits" value={MOCK_APPOINTMENTS.length} helper="2 urgent pre-triaged" icon={Calendar} accent="teal" />
        <StatCard label="Pending Summaries" value={1} helper="Awaiting doctor verification" icon={ClipboardCheck} accent="amber" />
        <StatCard label="Patients Reviewed" value={28} helper="Last 30 days (mock)" icon={Users} accent="sky" />
        <StatCard label="Next Slot" value="09:30 AM" helper="Priya Nair · URGENT" icon={Clock} accent="red" />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Priority Patient Queue" subtitle="Click Summary to inspect AI-labelled symptoms and verify clinical details" />
          <CardContent className="divide-y divide-slate-100 p-0">
            {MOCK_APPOINTMENTS.map((apt) => (
              <div key={apt.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 hover:bg-slate-50">
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    {apt.patientName} <span className="font-normal text-slate-500">({apt.patientAge}y)</span>
                  </p>
                  <p className="text-xs text-slate-600">{apt.chiefComplaint}</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">{apt.date} · {apt.slot}</p>
                </div>
                <div className="flex items-center gap-2">
                  <UrgencyBadge urgency={apt.urgency} />
                  <StatusBadge status={apt.status} />
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => navigate(`/doctor/patients/${apt.triageSessionId}`)}
                  >
                    Summary
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader title="Triage Urgency Mix" subtitle="Pre-triaged patient volume (mock)" />
          <CardContent>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={MOCK_URGENCY_DISTRIBUTION} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis type="number" tick={{ fontSize: 11 }} />
                  <YAxis dataKey="name" type="category" width={85} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" radius={[0, 6, 6, 0]}>
                    {MOCK_URGENCY_DISTRIBUTION.map((entry) => (
                      <Cell key={entry.name} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
