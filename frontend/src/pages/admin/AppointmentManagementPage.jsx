import React, { useCallback, useEffect, useState } from "react";
import { getAdminAppointments } from "../../api/adminApi.js";
import { StatusBadge, UrgencyBadge } from "../../components/ui/Badge.jsx";
import { Card } from "../../components/ui/Card.jsx";
import { TableSkeleton } from "../../components/ui/Skeleton.jsx";
import { ErrorState, PageHeader } from "../../components/ui/StateFeedback.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { MOCK_APPOINTMENTS } from "../../mocks/mockAppointments.js";

export default function AppointmentManagementPage() {
  const { isPreviewMode } = useAuth();
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [liveRows, setLiveRows] = useState([]);
  const [loading, setLoading] = useState(!isPreviewMode);
  const [error, setError] = useState("");

  const loadAppointments = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await getAdminAppointments(statusFilter);
      setLiveRows(res.appointments || []);
    } catch (err) {
      setError(err.message || "Unable to fetch system appointments.");
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    if (!isPreviewMode) loadAppointments();
    else setLoading(false);
  }, [isPreviewMode, loadAppointments]);

  const filtered = isPreviewMode
    ? MOCK_APPOINTMENTS.filter((a) => statusFilter === "ALL" || a.status === statusFilter)
    : liveRows;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Platform Scheduling Audit"
        title="System Appointment Management"
        subtitle="Audit all scheduled, completed, and cancelled consultations."
        action={
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="sht-select !w-auto !py-1.5 text-xs font-semibold"
          >
            <option value="ALL">All Statuses</option>
            <option value="BOOKED">Booked</option>
            <option value="CONFIRMED">Confirmed</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        }
      />

      {!isPreviewMode && error ? (
        <ErrorState title="Could not load appointments" message={error} onRetry={loadAppointments} />
      ) : loading ? (
        <TableSkeleton rows={5} />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-[#F5F8FC] text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                  <tr>
                    <th className="px-5 py-3.5">ID</th>
                    <th className="px-5 py-3.5">Patient</th>
                    <th className="px-5 py-3.5">Doctor</th>
                    <th className="px-5 py-3.5">Slot</th>
                    <th className="px-5 py-3.5">Urgency</th>
                    <th className="px-5 py-3.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((apt) => (
                        <tr key={apt.id} className="transition hover:bg-[#F5F8FC]/70">
                          <td className="px-5 py-3.5 font-mono text-xs text-[#64748B]">{String(apt.id).slice(-8)}</td>
                          <td className="px-5 py-3.5 font-bold text-[#102A43]">{apt.patientName}</td>
                          <td className="px-5 py-3.5">
                            <p className="font-semibold text-[#102A43]">{apt.doctorName}</p>
                            <p className="text-xs text-[#0D9488]">{apt.specialization}</p>
                          </td>
                          <td className="px-5 py-3.5 text-xs text-[#172B4D]">{apt.date} · {apt.slot}</td>
                          <td className="px-5 py-3.5"><UrgencyBadge urgency={apt.urgency} /></td>
                          <td className="px-5 py-3.5"><StatusBadge status={apt.status} /></td>
                        </tr>
                ))}
                      </tbody>
                    </table>
          </div>
        </Card>
      )}
    </div>
  );
}
