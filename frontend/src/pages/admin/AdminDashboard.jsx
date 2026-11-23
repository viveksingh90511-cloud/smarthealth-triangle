import React, { useCallback, useEffect, useState } from "react";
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
import { getAdminStats } from "../../api/adminApi.js";
import Button from "../../components/ui/Button.jsx";
import { Card, CardContent, CardHeader } from "../../components/ui/Card.jsx";
import { DashboardSkeleton } from "../../components/ui/Skeleton.jsx";
import StatCard from "../../components/ui/StatCard.jsx";
import { ErrorState, PageHeader } from "../../components/ui/StateFeedback.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { MOCK_URGENCY_DISTRIBUTION, MOCK_WEEKLY_TRIAGE_CHART } from "../../mocks/mockAppointments.js";
import { MOCK_DOCTORS, MOCK_SPECIALIZATIONS } from "../../mocks/mockDoctors.js";
import { MOCK_ALL_USERS } from "../../mocks/mockUsers.js";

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
          <Button size="sm" onClick={() => navigate("/admin/doctors")}>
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
                  subtitle={isPreviewMode ? "Daily sessions vs urgent/emergency flags (mock)" : "Live 7-day MongoDB triage trends"}
                />
                <CardContent>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={weeklyChart}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="day" tick={{ fontSize: 12 }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                        <Tooltip />
                        <Area type="monotone" dataKey="sessions" name="Total Sessions" stroke="#0D9488" fill="#CCFBF1" />
                        <Area type="monotone" dataKey="urgent" name="Urgent" stroke="#F59E0B" fill="#FEF3C7" />
                        <Area type="monotone" dataKey="emergency" name="Emergency" stroke="#DC2626" fill="#FEE2E2" />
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
                        innerRadius={45}
                        outerRadius={78}
                        paddingAngle={3}
                      >
                        {urgencyDistribution.map((entry) => (
                          <Cell key={entry.name} fill={entry.fill} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-2 flex flex-wrap justify-center gap-3 text-xs">
                  {urgencyDistribution.map((d) => (
                    <span key={d.name} className="flex items-center gap-1.5 text-[#64748B]">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: d.fill }} />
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
