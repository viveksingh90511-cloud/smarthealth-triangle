import React, { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Activity, Calendar, ClipboardList, FileText, Plus } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { getDashboardSummary } from "../../api/appointmentsApi.js";
import { StatusBadge, UrgencyBadge } from "../../components/ui/Badge.jsx";
import Button from "../../components/ui/Button.jsx";
import { Card, CardContent, CardHeader } from "../../components/ui/Card.jsx";
import StatCard from "../../components/ui/StatCard.jsx";
import { DisclaimerBanner, ErrorState, PageHeader } from "../../components/ui/StateFeedback.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { MOCK_APPOINTMENTS, MOCK_PATIENT_ACTIVITY_CHART } from "../../mocks/mockAppointments.js";
import { MOCK_MEDICAL_REPORTS, MOCK_TRIAGE_SESSIONS } from "../../mocks/mockTriageData.js";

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
  const { isPreviewMode } = useAuth();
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
        <Card className="p-8 text-center text-sm text-slate-500">
          Loading patient dashboard...
        </Card>
      ) : !isPreviewMode && error ? (
        <ErrorState title="Could not load dashboard" message={error} onRetry={loadDashboard} />
      ) : (
        <>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Triage Sessions"
          value={stats.triageCount ?? 0}
          helper={recentSessions[0]?.dateLabel ? `Last: ${recentSessions[0].dateLabel}` : "No sessions yet"}
          icon={Activity}
          accent="teal"
        />
        <StatCard
          label="Upcoming Visits"
          value={stats.upcomingAppointmentsCount ?? 0}
          helper={upcomingAppointments[0]?.doctorName ? `Next: ${upcomingAppointments[0].doctorName}` : "None scheduled"}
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
          accent={stats.latestUrgency === "EMERGENCY" ? "red" : "amber"}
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
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={activityChart}>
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
            {upcomingAppointments.length === 0 ? (
              <p className="text-xs text-slate-500">No upcoming appointments booked.</p>
            ) : (
              upcomingAppointments.map((apt) => (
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
              ))
            )}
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
          {recentSessions.length === 0 ? (
            <div className="px-5 py-6 text-center text-xs text-slate-500">
              No triage sessions recorded yet. Click &quot;Start New Triage&quot; above to begin.
            </div>
          ) : (
            recentSessions.map((session) => (
              <div
                key={session.id}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 hover:bg-slate-50"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900">{session.chiefComplaint}</p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {session.dateLabel} · {session.language} · Recommended: {session.recommendedSpecialization}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <UrgencyBadge urgency={session.urgency} />
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => navigate(`/patient/triage/results/${session.resultId || session.id}`)}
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
