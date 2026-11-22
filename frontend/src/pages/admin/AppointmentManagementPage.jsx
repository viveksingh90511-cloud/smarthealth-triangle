import React, { useCallback, useEffect, useState } from "react";
import { getAdminAppointments } from "../../api/adminApi.js";
import { StatusBadge, UrgencyBadge } from "../../components/ui/Badge.jsx";
import { Card } from "../../components/ui/Card.jsx";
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
        title="System Appointment Management"
        subtitle="Audit all scheduled, completed, and cancelled consultations."
        action={
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium"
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
        <Card className="p-8 text-center text-sm text-slate-500">Loading appointments...</Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">ID</th>
                  <th className="px-4 py-3">Patient</th>
                  <th className="px-4 py-3">Doctor</th>
                  <th className="px-4 py-3">Slot</th>
                  <th className="px-4 py-3">Urgency</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((apt) => (
                  <tr key={apt.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-xs text-slate-500">{String(apt.id).slice(-8)}</td>
                    <td className="px-4 py-3 font-medium text-slate-900">{apt.patientName}</td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{apt.doctorName}</p>
                      <p className="text-xs text-slate-500">{apt.specialization}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">{apt.date} · {apt.slot}</td>
                    <td className="px-4 py-3"><UrgencyBadge urgency={apt.urgency} /></td>
                    <td className="px-4 py-3"><StatusBadge status={apt.status} /></td>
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
