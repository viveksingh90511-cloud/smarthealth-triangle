import React from "react";
import { useNavigate } from "react-router-dom";
import { Activity, ShieldCheck, Stethoscope, Users } from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import Button from "../../components/ui/Button.jsx";
import { Card, CardContent, CardHeader } from "../../components/ui/Card.jsx";
import StatCard from "../../components/ui/StatCard.jsx";
import { PageHeader } from "../../components/ui/StateFeedback.jsx";
import { MOCK_URGENCY_DISTRIBUTION, MOCK_WEEKLY_TRIAGE_CHART } from "../../mocks/mockAppointments.js";
import { MOCK_DOCTORS, MOCK_SPECIALIZATIONS } from "../../mocks/mockDoctors.js";
import { MOCK_ALL_USERS } from "../../mocks/mockUsers.js";

export default function AdminDashboard() {
  const navigate = useNavigate();
  const pendingDocs = MOCK_DOCTORS.filter((d) => d.verificationStatus === "PENDING").length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admin Operations Dashboard"
        subtitle="System-wide metrics, doctor verification queue, and triage urgency distribution."
        action={
          <Button size="sm" onClick={() => navigate("/admin/doctors")}>
            Review Pending Doctors ({pendingDocs})
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Registered Users" value={MOCK_ALL_USERS.length} helper="Patients, Doctors & Admins" icon={Users} accent="teal" />
        <StatCard label="Pending Verifications" value={pendingDocs} helper="Doctor credential review" icon={ShieldCheck} accent="amber" />
        <StatCard label="Active Specializations" value={MOCK_SPECIALIZATIONS.length} helper="With GP fallback rule" icon={Stethoscope} accent="sky" />
        <StatCard label="Emergency Escalations" value={11} helper="Last 7 days (mock)" icon={Activity} accent="red" />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Weekly Triage Volume & Escalations" subtitle="Daily sessions vs urgent/emergency flags (mock)" />
          <CardContent>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={MOCK_WEEKLY_TRIAGE_CHART}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="day" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Area type="monotone" dataKey="sessions" name="Total Sessions" stroke="#0d9488" fill="#ccfbf1" />
                  <Area type="monotone" dataKey="urgent" name="Urgent" stroke="#f59e0b" fill="#fef3c7" />
                  <Area type="monotone" dataKey="emergency" name="Emergency" stroke="#dc2626" fill="#fee2e2" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader title="Urgency Tier Share" subtitle="4-tier safety-first stratification" />
          <CardContent>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={MOCK_URGENCY_DISTRIBUTION}
                    dataKey="count"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={45}
                    outerRadius={78}
                    paddingAngle={3}
                  >
                    {MOCK_URGENCY_DISTRIBUTION.map((entry) => (
                      <Cell key={entry.name} fill={entry.fill} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-2 flex flex-wrap justify-center gap-3 text-xs">
              {MOCK_URGENCY_DISTRIBUTION.map((d) => (
                <span key={d.name} className="flex items-center gap-1.5 text-slate-600">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: d.fill }} />
                  {d.name} ({d.count})
                </span>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
