import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { listAppointments, updateAppointmentStatus } from "../../api/appointmentsApi.js";
import { StatusBadge, UrgencyBadge } from "../../components/ui/Badge.jsx";
import Button from "../../components/ui/Button.jsx";
import { Card } from "../../components/ui/Card.jsx";
import { TableSkeleton } from "../../components/ui/Skeleton.jsx";
import { EmptyState, ErrorState, PageHeader } from "../../components/ui/StateFeedback.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { useToast } from "../../context/ToastContext.jsx";
import { MOCK_APPOINTMENTS } from "../../mocks/mockAppointments.js";

export default function DoctorAppointmentsPage() {
  const navigate = useNavigate();
  const { addToast } = useToast();
  const { isPreviewMode } = useAuth();
  const [rows, setRows] = useState(() => (isPreviewMode ? MOCK_APPOINTMENTS : []));
  const [loading, setLoading] = useState(!isPreviewMode);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);

  const loadRows = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await listAppointments("ALL");
      setRows(res.appointments || []);
    } catch (err) {
      setError(err.message || "Unable to load doctor appointments.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isPreviewMode) loadRows();
    else {
      setRows(MOCK_APPOINTMENTS);
      setLoading(false);
    }
  }, [isPreviewMode, loadRows]);

    const handleUpdateStatus = async (id, status) => {
      if (isPreviewMode) {
        setRows((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
        addToast({
          type: "success",
          title: `Status Updated -> ${status}`,
          message: "Updated locally in preview mode.",
        });
        return;
      }

    setBusyId(id);
    try {
      await updateAppointmentStatus(id, status);
      setRows((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
      addToast({
        type: "success",
        title: `Appointment ${status}`,
        message: "Status persisted to MongoDB.",
      });
    } catch (err) {
      addToast({ type: "error", title: "Status update failed", message: err.message });
    } finally {
      setBusyId(null);
    }
  };

        return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Appointment Queue"
          title="Doctor Appointments"
          subtitle="Confirm, complete, or inspect pre-consultation triage summaries for scheduled patients."
        />

        {loading ? (
          <TableSkeleton rows={5} />
        ) : !isPreviewMode && error ? (
          <ErrorState title="Could not load appointments" message={error} onRetry={loadRows} />
        ) : rows.length === 0 ? (
          <EmptyState
            title="No appointments scheduled"
            description="Patients booking slots with you will appear here alongside their linked triage summaries."
          />
                          ) : (
                          <Card className="overflow-hidden">
                            <div className="overflow-x-auto">
                              <table className="w-full text-left text-sm">
                                <thead className="border-b border-slate-200 bg-[#F5F8FC] text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                                  <tr>
                                    <th className="px-5 py-3.5">Patient</th>
                                    <th className="px-5 py-3.5">Schedule</th>
                                    <th className="px-5 py-3.5">Urgency</th>
                                    <th className="px-5 py-3.5">Status</th>
                                    <th className="px-5 py-3.5 text-right">Actions</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                  {rows.map((apt) => (
                                    <tr key={apt.id} className="transition hover:bg-[#F5F8FC]/70">
                                      <td className="px-5 py-3.5">
                                        <p className="font-bold text-[#102A43]">{apt.patientName}</p>
                                        <p className="text-xs text-[#64748B]">{apt.chiefComplaint || "Pre-consultation visit"}</p>
                                      </td>
                                      <td className="px-5 py-3.5 text-xs font-medium text-[#172B4D]">{apt.date} · {apt.slot}</td>
                                      <td className="px-5 py-3.5"><UrgencyBadge urgency={apt.urgency} /></td>
                                      <td className="px-5 py-3.5"><StatusBadge status={apt.status} /></td>
                                      <td className="px-5 py-3.5">
                                        <div className="flex justify-end gap-2">
                                          <Button
                                            size="sm"
                                            variant="outline"
                                            disabled={!isPreviewMode && !apt.triageSessionId}
                                            onClick={() =>
                                              navigate(apt.triageSessionId ? `/doctor/patients/${apt.triageSessionId}` : "/doctor/patients")
                                            }
                                          >
                                            Summary
                                          </Button>
                                          {apt.status === "BOOKED" && (
                                        <Button
                                          size="sm"
                                          loading={busyId === apt.id}
                                          onClick={() => handleUpdateStatus(apt.id, "CONFIRMED")}
                                        >
                                          Confirm
                                        </Button>
                        )}
                                        {apt.status === "CONFIRMED" && (
                                          <Button
                                            size="sm"
                                            variant="secondary"
                                            loading={busyId === apt.id}
                                            onClick={() => handleUpdateStatus(apt.id, "COMPLETED")}
                                          >
                                            Complete
                                          </Button>
                                        )}
                                      </div>
                                    </td>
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
