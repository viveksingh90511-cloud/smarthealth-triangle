import React, { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  Calendar,
  ClipboardList,
  FileText,
  Plus,
  Search,
  Sparkles,
  Stethoscope,
  Upload,
  UserCheck,
} from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { getDashboardSummary } from "../../api/appointmentsApi.js";
import AmbientBackground from "../../components/motion/AmbientBackground.jsx";
import TiltCard3D from "../../components/motion/TiltCard3D.jsx";
import { StatusBadge, UrgencyBadge } from "../../components/ui/Badge.jsx";
import Button from "../../components/ui/Button.jsx";
import { Card, CardContent, CardHeader } from "../../components/ui/Card.jsx";
import { DashboardSkeleton } from "../../components/ui/Skeleton.jsx";
import StatCard from "../../components/ui/StatCard.jsx";
import { DisclaimerBanner, ErrorState, PageHeader } from "../../components/ui/StateFeedback.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { MOCK_APPOINTMENTS, MOCK_PATIENT_ACTIVITY_CHART } from "../../mocks/mockAppointments.js";
import { MOCK_MEDICAL_REPORTS, MOCK_TRIAGE_SESSIONS } from "../../mocks/mockTriageData.js";

const DARK_TOOLTIP_STYLE = {
  backgroundColor: "rgba(6, 13, 30, 0.92)",
  border: "1px solid rgba(56, 189, 248, 0.25)",
  borderRadius: "12px",
  color: "#F8FAFC",
  fontSize: "12px",
};

function getPreviewSummary() {
  const upcoming = MOCK_APPOINTMENTS.filter(
    (a) => a.patientName === "Aarav Sharma" && (a.status === "CONFIRMED" || a.status === "BOOKED")
  );
  return {
    stats: {
      triageCount: MOCK_TRIAGE_SESSIONS.length,
      upcomingAppointmentsCount: upcoming.length,
      reportsCount: MOCK_MEDICAL_REPORTS.length,
      pendingOcrCount: 1,
      latestUrgency: "URGENT",
      latestSpecialization: "Pulmonologist recommended",
    },
    activityChart: MOCK_PATIENT_ACTIVITY_CHART,
    upcomingAppointments: upcoming,
    recentSessions: MOCK_TRIAGE_SESSIONS.map((s) => ({
      id: s.id,
      resultId: s.id,
      chiefComplaint: s.chiefComplaint,
      dateLabel: s.date,
      language: s.language,
      urgency: s.urgency,
      recommendedSpecialization: s.recommendedSpecialization,
    })),
  };
}

export default function PatientDashboard() {
  const navigate = useNavigate();
  const { user, isPreviewMode } = useAuth();
  const [loading, setLoading] = useState(!isPreviewMode);
  const [error, setError] = useState("");
  const [summary, setSummary] = useState(() => (isPreviewMode ? getPreviewSummary() : null));

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await getDashboardSummary();
      setSummary({
        ...data,
        recentSessions: (data.recentSessions || []).map((s) => ({
          ...s,
          dateLabel: s.createdAt ? new Date(s.createdAt).toLocaleDateString() : "",
        })),
      });
    } catch (err) {
      setError(err.message || "Unable to load patient dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isPreviewMode) {
      loadDashboard();
    } else {
      setSummary(getPreviewSummary());
      setLoading(false);
    }
  }, [isPreviewMode, loadDashboard]);

  const stats = summary?.stats || {};
  const upcomingAppointments = summary?.upcomingAppointments || [];
  const activityChart = summary?.activityChart || [];
  const recentSessions = summary?.recentSessions || [];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Personal Health Hub"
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

      {loading ? (
        <DashboardSkeleton />
      ) : !isPreviewMode && error ? (
        <ErrorState title="Could not load dashboard" message={error} onRetry={loadDashboard} />
      ) : (
        <>
          {/* Futuristic Personalized Hero + 3D Profile Card */}
          <div className="grid gap-5 lg:grid-cols-3">
            <div className="sht-mesh-dark relative overflow-hidden rounded-3xl p-6 text-white shadow-[0_20px_50px_-14px_rgba(6,13,30,0.45)] lg:col-span-2">
              <AmbientBackground variant="dark" interactive={false} />
              <div className="relative z-10 flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/30 bg-white/10 px-3 py-1 text-[11px] font-bold text-cyan-200 backdrop-blur-sm">
                    <Sparkles className="h-3.5 w-3.5 text-[#06B6D4]" />
                    AI Symptom Assessment Ready
                  </span>
                  <h2 className="text-xl font-extrabold text-white sm:text-2xl">
                    Hello, {user?.name || "Patient"}
                  </h2>
                  <p className="max-w-lg text-xs leading-relaxed text-slate-300">
                    Start a multi-turn English or Hindi/Hinglish triage chat, upload lab reports for
                    OCR check, or schedule a slot with a verified specialist.
                  </p>
                </div>
                <div className="rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-xs backdrop-blur-md">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-cyan-200">
                    Recommended Focus
                  </p>
                  <p className="mt-1 flex items-center gap-1.5 font-bold text-white">
                    <Stethoscope className="h-4 w-4 text-teal-300" />
                    {stats.latestSpecialization || "General Physician"}
                  </p>
                </div>
              </div>

              <div className="relative z-10 mt-5 flex flex-wrap gap-2.5">
                <Button size="sm" variant="primary" onClick={() => navigate("/patient/triage/new")}>
                  Start Symptom Check
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="!border-white/25 !bg-white/10 !text-white hover:!bg-white/20"
                  onClick={() => navigate("/patient/reports")}
                >
                  <Upload className="h-3.5 w-3.5" />
                  Upload Medical Report
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="!border-white/25 !bg-white/10 !text-white hover:!bg-white/20"
                  onClick={() => navigate("/patient/doctors")}
                >
                  <Search className="h-3.5 w-3.5" />
                  Find Specialists
                </Button>
              </div>
            </div>

            <TiltCard3D
              intensity={5}
              glow="indigo"
              className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white/92 p-5 backdrop-blur-md shadow-[0_12px_30px_-12px_rgba(16,42,67,0.12)]"
            >
              <div className="relative z-20 flex h-full flex-col justify-between">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                      Patient Profile Card
                    </p>
                    <p className="mt-1 text-base font-extrabold text-[#102A43]">
                      {user?.name || "Patient"}
                    </p>
                    <p className="text-xs text-[#64748B]">
                      {user?.email || "Verified Patient Account"}
                    </p>
                  </div>
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#4F46E5] to-[#06B6D4] text-white shadow-sm">
                    <UserCheck className="h-5 w-5" />
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl border border-slate-200/70 bg-[#F4F7FC] p-3 text-xs">
                  <div>
                    <span className="text-[10px] font-bold uppercase text-[#64748B]">Reports</span>
                    <p className="font-bold text-[#102A43]">{stats.reportsCount ?? 0} uploaded</p>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase text-[#64748B]">
                      Pending OCR
                    </span>
                    <p className="font-bold text-[#F59E0B]">{stats.pendingOcrCount ?? 0} to verify</p>
                  </div>
                </div>

                <Button
                  variant="outline"
                  size="sm"
                  className="mt-4 w-full"
                  onClick={() => navigate("/patient/profile")}
                >
                  Manage Clinical Profile
                </Button>
              </div>
            </TiltCard3D>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Triage Sessions"
              value={stats.triageCount ?? 0}
              helper={
                recentSessions[0]?.dateLabel ? `Last: ${recentSessions[0].dateLabel}` : "No sessions yet"
              }
              icon={Activity}
              accent="teal"
            />
            <StatCard
              label="Upcoming Visits"
              value={stats.upcomingAppointmentsCount ?? 0}
              helper={
                upcomingAppointments[0]?.doctorName
                  ? `Next: ${upcomingAppointments[0].doctorName}`
                  : "None scheduled"
              }
              icon={Calendar}
              accent="sky"
            />
            <StatCard
              label="Medical Reports"
              value={stats.reportsCount ?? 0}
              helper={`${stats.pendingOcrCount ?? 0} pending verification`}
              icon={FileText}
              accent="amber"
            />
            <StatCard
              label="Latest Urgency"
              value={stats.latestUrgency || "NONE"}
              helper={stats.latestSpecialization || "Start triage to assess"}
              icon={ClipboardList}
              accent={stats.latestUrgency === "EMERGENCY" ? "red" : "blue"}
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader
                title="Health Activity Overview"
                subtitle={
                  isPreviewMode
                    ? "Monthly triage sessions vs booked consultations (mock data)"
                    : "Monthly triage sessions vs booked consultations (live MongoDB records)"
                }
              />
              <CardContent>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={activityChart}>
                      <defs>
                        <linearGradient id="patientSessionsGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#06B6D4" />
                          <stop offset="100%" stopColor="#0D9488" />
                        </linearGradient>
                        <linearGradient id="patientApptGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#6366F1" />
                          <stop offset="100%" stopColor="#2563EB" />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="month" tick={{ fontSize: 12, fill: "#64748B" }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#64748B" }} />
                      <Tooltip contentStyle={DARK_TOOLTIP_STYLE} />
                      <Bar
                        dataKey="sessions"
                        name="Triage Sessions"
                        fill="url(#patientSessionsGrad)"
                        radius={[6, 6, 0, 0]}
                      />
                      <Bar
                        dataKey="appointments"
                        name="Appointments"
                        fill="url(#patientApptGrad)"
                        radius={[6, 6, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader
                title="Upcoming Appointments"
                action={
                  <Link
                    to="/patient/appointments"
                    className="text-xs font-bold text-[#4F46E5] hover:underline"
                  >
                    View all
                  </Link>
                }
              />
              <CardContent className="space-y-3">
                {upcomingAppointments.length === 0 ? (
                  <p className="rounded-xl bg-[#F4F7FC] p-4 text-center text-xs text-[#64748B]">
                    No upcoming appointments booked.
                  </p>
                ) : (
                  upcomingAppointments.map((apt) => (
                    <div
                      key={apt.id}
                      className="rounded-xl border border-slate-200/80 bg-[#F4F7FC]/90 p-3.5 transition hover:border-[#4F46E5]/35 hover:bg-white"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-bold text-[#102A43]">{apt.doctorName}</p>
                        <StatusBadge status={apt.status} />
                      </div>
                      <p className="mt-0.5 text-xs font-semibold text-[#0D9488]">
                        {apt.specialization}
                      </p>
                      <p className="mt-1.5 text-xs text-[#64748B]">
                        {apt.date} at {apt.slot}
                      </p>
                    </div>
                  ))
                )}
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full"
                  onClick={() => navigate("/patient/doctors")}
                >
                  Search Verified Doctors
                </Button>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader
              title="Recent Triage Reports"
              subtitle="Click any session to inspect urgency, calibrated ML predictions, and doctor summary"
            />
            <CardContent className="divide-y divide-slate-100 p-0">
              {recentSessions.length === 0 ? (
                <div className="px-6 py-8 text-center text-xs text-[#64748B]">
                  No triage sessions recorded yet. Click &quot;Start New Triage&quot; above to begin.
                </div>
              ) : (
                recentSessions.map((session) => (
                  <div
                    key={session.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 transition hover:bg-[#F4F7FC]"
                  >
                    <div>
                      <p className="text-sm font-bold text-[#102A43]">{session.chiefComplaint}</p>
                      <p className="mt-0.5 text-xs text-[#64748B]">
                        {session.dateLabel} · {session.language} · Recommended:{" "}
                        <span className="font-semibold text-[#0D9488]">
                          {session.recommendedSpecialization}
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <UrgencyBadge urgency={session.urgency} />
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          navigate(`/patient/triage/results/${session.resultId || session.id}`)
                        }
                      >
                        Open Report
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
