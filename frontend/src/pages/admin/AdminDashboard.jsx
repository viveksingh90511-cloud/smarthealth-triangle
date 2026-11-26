import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Activity, ShieldCheck, Sparkles, Stethoscope, Users } from "lucide-react";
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
import { getAdminStats } from "../../api/adminApi.js";
import AmbientBackground from "../../components/motion/AmbientBackground.jsx";
import Button from "../../components/ui/Button.jsx";
import { Card, CardContent, CardHeader } from "../../components/ui/Card.jsx";
import { DashboardSkeleton } from "../../components/ui/Skeleton.jsx";
import StatCard from "../../components/ui/StatCard.jsx";
import { ErrorState, PageHeader } from "../../components/ui/StateFeedback.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { MOCK_URGENCY_DISTRIBUTION, MOCK_WEEKLY_TRIAGE_CHART } from "../../mocks/mockAppointments.js";
import { MOCK_DOCTORS, MOCK_SPECIALIZATIONS } from "../../mocks/mockDoctors.js";
import { MOCK_ALL_USERS } from "../../mocks/mockUsers.js";

const DARK_TOOLTIP_STYLE = {
  backgroundColor: "rgba(6, 13, 30, 0.92)",
  border: "1px solid rgba(56, 189, 248, 0.25)",
  borderRadius: "12px",
  color: "#F8FAFC",
  fontSize: "12px",
};

function buildPreviewStats() {
  return {
    stats: {
      usersCount: MOCK_ALL_USERS.length,
      pendingDoctorsCount: MOCK_DOCTORS.filter((d) => d.verificationStatus === "PENDING").length,
      verifiedDoctorsCount: MOCK_DOCTORS.filter((d) => d.verificationStatus === "VERIFIED").length,
      specializationsCount: MOCK_SPECIALIZATIONS.length,
      emergencyEscalations: 11,
      totalSessions: 42,
      appointmentsCount: 6,
    },
    weeklyTriageChart: MOCK_WEEKLY_TRIAGE_CHART,
    urgencyDistribution: MOCK_URGENCY_DISTRIBUTION,
  };
}

export default function AdminDashboard() {
  const navigate = useNavigate();
  const { isPreviewMode } = useAuth();
  const [loading, setLoading] = useState(!isPreviewMode);
  const [error, setError] = useState("");
  const [data, setData] = useState(() => (isPreviewMode ? buildPreviewStats() : null));

  const loadStats = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await getAdminStats();
      setData(res);
    } catch (err) {
      setError(err.message || "Unable to load admin operations dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isPreviewMode) loadStats();
    else {
      setData(buildPreviewStats());
      setLoading(false);
    }
  }, [isPreviewMode, loadStats]);

  const stats = data?.stats || {};
  const weeklyChart = data?.weeklyTriageChart || [];
  const urgencyDistribution = data?.urgencyDistribution || [];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Platform Governance"
        title="Admin Operations Dashboard"
        subtitle="System-wide metrics, doctor verification queue, and triage urgency distribution."
        action={
          <Button size="sm" variant="secondary" onClick={() => navigate("/admin/doctors")}>
            Review Pending Doctors ({stats.pendingDoctorsCount ?? 0})
          </Button>
        }
      />

      {loading ? (
        <DashboardSkeleton />
      ) : !isPreviewMode && error ? (
        <ErrorState title="Could not load admin dashboard" message={error} onRetry={loadStats} />
      ) : (
        <>
          <div className="sht-mesh-dark relative overflow-hidden rounded-3xl p-5 text-white shadow-[0_18px_44px_-14px_rgba(6,13,30,0.4)] sm:px-7">
            <AmbientBackground variant="dark" interactive={false} />
            <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/30 bg-white/10 px-3 py-0.5 text-[11px] font-bold text-cyan-200">
                  <Sparkles className="h-3 w-3 text-[#06B6D4]" />
                  Live Telemetry &amp; RBAC Governance
                </span>
                <p className="mt-2 text-sm font-semibold text-slate-200">
                  Monitor platform triage volume, emergency escalation spikes, and specialist
                  onboarding status in real time.
                </p>
              </div>
              <Button size="sm" variant="primary" onClick={() => navigate("/admin/users")}>
                Manage Users
              </Button>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Registered Users"
              value={stats.usersCount ?? 0}
              helper="Patients, Doctors & Admins"
              icon={Users}
              accent="teal"
            />
            <StatCard
              label="Pending Verifications"
              value={stats.pendingDoctorsCount ?? 0}
              helper={`${stats.verifiedDoctorsCount ?? 0} verified doctors`}
              icon={ShieldCheck}
              accent="amber"
            />
            <StatCard
              label="Active Specializations"
              value={stats.specializationsCount ?? 0}
              helper="With GP fallback rule"
              icon={Stethoscope}
              accent="sky"
            />
            <StatCard
              label="Emergency Escalations"
              value={stats.emergencyEscalations ?? 0}
              helper={`Across ${stats.totalSessions ?? 0} triage sessions`}
              icon={Activity}
              accent="red"
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader
                title="Weekly Triage Volume & Escalations"
                subtitle={
                  isPreviewMode
                    ? "Daily sessions vs urgent/emergency flags (mock)"
                    : "Live 7-day MongoDB triage trends"
                }
              />
              <CardContent>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={weeklyChart}>
                      <defs>
                        <linearGradient id="adminSessionsArea" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#06B6D4" stopOpacity={0.35} />
                          <stop offset="100%" stopColor="#0D9488" stopOpacity={0.02} />
                        </linearGradient>
                        <linearGradient id="adminUrgentArea" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#F59E0B" stopOpacity={0.35} />
                          <stop offset="100%" stopColor="#F59E0B" stopOpacity={0.02} />
                        </linearGradient>
                        <linearGradient id="adminEmergencyArea" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#DC2626" stopOpacity={0.35} />
                          <stop offset="100%" stopColor="#DC2626" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="day" tick={{ fontSize: 12, fill: "#64748B" }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#64748B" }} />
                      <Tooltip contentStyle={DARK_TOOLTIP_STYLE} />
                      <Area
                        type="monotone"
                        dataKey="sessions"
                        name="Total Sessions"
                        stroke="#0D9488"
                        strokeWidth={2}
                        fill="url(#adminSessionsArea)"
                      />
                      <Area
                        type="monotone"
                        dataKey="urgent"
                        name="Urgent"
                        stroke="#F59E0B"
                        strokeWidth={2}
                        fill="url(#adminUrgentArea)"
                      />
                      <Area
                        type="monotone"
                        dataKey="emergency"
                        name="Emergency"
                        stroke="#DC2626"
                        strokeWidth={2}
                        fill="url(#adminEmergencyArea)"
                      />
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
                        data={urgencyDistribution}
                        dataKey="count"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={48}
                        outerRadius={80}
                        paddingAngle={3}
                      >
                        {urgencyDistribution.map((entry) => (
                          <Cell key={entry.name} fill={entry.fill} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={DARK_TOOLTIP_STYLE} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-2 flex flex-wrap justify-center gap-2 text-xs">
                  {urgencyDistribution.map((d) => (
                    <span
                      key={d.name}
                      className="flex items-center gap-1.5 rounded-full border border-slate-200/80 bg-[#F4F7FC] px-2.5 py-0.5 text-[#475569]"
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: d.fill }}
                      />
                      {d.name} ({d.count})
                    </span>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
