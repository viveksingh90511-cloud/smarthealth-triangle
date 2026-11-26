import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Calendar, ClipboardCheck, Clock, Sparkles, Users } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { getDashboardSummary } from "../../api/appointmentsApi.js";
import AmbientBackground from "../../components/motion/AmbientBackground.jsx";
import { StatusBadge, UrgencyBadge } from "../../components/ui/Badge.jsx";
import Button from "../../components/ui/Button.jsx";
import { Card, CardContent, CardHeader } from "../../components/ui/Card.jsx";
import { DashboardSkeleton } from "../../components/ui/Skeleton.jsx";
import StatCard from "../../components/ui/StatCard.jsx";
import { ErrorState, PageHeader } from "../../components/ui/StateFeedback.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { MOCK_APPOINTMENTS, MOCK_URGENCY_DISTRIBUTION } from "../../mocks/mockAppointments.js";

const DARK_TOOLTIP_STYLE = {
  backgroundColor: "rgba(6, 13, 30, 0.92)",
  border: "1px solid rgba(56, 189, 248, 0.25)",
  borderRadius: "12px",
  color: "#F8FAFC",
  fontSize: "12px",
};

function buildPreviewData() {
  return {
    stats: {
      scheduledCount: MOCK_APPOINTMENTS.length,
      pendingSummariesCount: 1,
      completedCount: 28,
      nextSlot: "09:30 AM",
      nextPatient: "Priya Nair · URGENT",
    },
    urgencyDistribution: MOCK_URGENCY_DISTRIBUTION,
    queue: MOCK_APPOINTMENTS,
  };
}

export default function DoctorDashboard() {
  const navigate = useNavigate();
  const { isPreviewMode } = useAuth();
  const [loading, setLoading] = useState(!isPreviewMode);
  const [error, setError] = useState("");
  const [data, setData] = useState(() => (isPreviewMode ? buildPreviewData() : null));

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await getDashboardSummary();
      setData(res);
    } catch (err) {
      setError(err.message || "Unable to load doctor dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isPreviewMode) loadDashboard();
    else {
      setData(buildPreviewData());
      setLoading(false);
    }
  }, [isPreviewMode, loadDashboard]);

  const stats = data?.stats || {};
  const queue = data?.queue || [];
  const urgencyDistribution = data?.urgencyDistribution || [];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Clinician Workspace"
        title="Doctor Clinical Dashboard"
        subtitle="Review pre-consultation AI triage summaries, manage appointments, and update availability."
        action={
          <Button size="sm" variant="secondary" onClick={() => navigate("/doctor/availability")}>
            Manage Availability
          </Button>
        }
      />

      {loading ? (
        <DashboardSkeleton />
      ) : !isPreviewMode && error ? (
        <ErrorState title="Could not load dashboard" message={error} onRetry={loadDashboard} />
      ) : (
        <>
          <div className="sht-mesh-dark relative overflow-hidden rounded-3xl p-5 text-white shadow-[0_18px_44px_-14px_rgba(6,13,30,0.4)] sm:px-7">
            <AmbientBackground variant="dark" interactive={false} />
            <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/30 bg-white/10 px-3 py-0.5 text-[11px] font-bold text-cyan-200">
                  <Sparkles className="h-3 w-3 text-[#06B6D4]" />
                  Pre-Consultation Triage Queue
                </span>
                <p className="mt-2 text-sm font-semibold text-slate-200">
                  AI-labelled symptom summaries and patient-verified lab extracts ready for clinical
                  review.
                </p>
              </div>
              <Button size="sm" variant="primary" onClick={() => navigate("/doctor/patients")}>
                Open Patient Summaries
              </Button>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Scheduled Visits"
              value={stats.scheduledCount ?? 0}
              helper="Active upcoming queue"
              icon={Calendar}
              accent="teal"
            />
            <StatCard
              label="Pending Summaries"
              value={stats.pendingSummariesCount ?? 0}
              helper="Awaiting doctor verification"
              icon={ClipboardCheck}
              accent="amber"
            />
            <StatCard
              label="Completed Visits"
              value={stats.completedCount ?? 0}
              helper={isPreviewMode ? "Mock preview count" : "Live database count"}
              icon={Users}
              accent="sky"
            />
            <StatCard
              label="Next Slot"
              value={stats.nextSlot || "None"}
              helper={stats.nextPatient || "No upcoming visits"}
              icon={Clock}
              accent="red"
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader
                title="Priority Patient Queue"
                subtitle="Click Summary to inspect AI-labelled symptoms and verify clinical details"
              />
              <CardContent className="divide-y divide-slate-100 p-0">
                {queue.length === 0 ? (
                  <p className="px-6 py-8 text-center text-xs text-[#64748B]">
                    No appointments in your queue yet.
                  </p>
                ) : (
                  queue.map((apt) => (
                    <div
                      key={apt.id}
                      className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 transition hover:bg-[#F4F7FC]"
                    >
                      <div>
                        <p className="text-sm font-bold text-[#102A43]">
                          {apt.patientName}{" "}
                          {apt.patientAge ? (
                            <span className="font-normal text-[#64748B]">({apt.patientAge}y)</span>
                          ) : null}
                        </p>
                        <p className="text-xs text-[#172B4D]">
                          {apt.chiefComplaint || "Pre-consultation visit"}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#64748B]">
                          {apt.date} · {apt.slot}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <UrgencyBadge urgency={apt.urgency} />
                        <StatusBadge status={apt.status} />
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={!isPreviewMode && !apt.triageSessionId}
                          onClick={() =>
                            navigate(
                              apt.triageSessionId
                                ? `/doctor/patients/${apt.triageSessionId}`
                                : "/doctor/patients"
                            )
                          }
                        >
                          Summary
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader
                title="Triage Urgency Mix"
                subtitle={
                  isPreviewMode ? "Pre-triaged patient volume (mock)" : "Live patient urgency distribution"
                }
              />
              <CardContent>
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={urgencyDistribution} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: "#64748B" }} />
                      <YAxis
                        dataKey="name"
                        type="category"
                        width={85}
                        tick={{ fontSize: 11, fill: "#475569" }}
                      />
                      <Tooltip contentStyle={DARK_TOOLTIP_STYLE} />
                      <Bar dataKey="count" radius={[0, 6, 6, 0]}>
                        {urgencyDistribution.map((entry) => (
                          <Cell key={entry.name} fill={entry.fill} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
