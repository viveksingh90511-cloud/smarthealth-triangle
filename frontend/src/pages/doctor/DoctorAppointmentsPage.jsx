import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { StatusBadge, UrgencyBadge } from "../../components/ui/Badge.jsx";
import Button from "../../components/ui/Button.jsx";
import { Card } from "../../components/ui/Card.jsx";
import { PageHeader } from "../../components/ui/StateFeedback.jsx";
import { useToast } from "../../context/ToastContext.jsx";
import { MOCK_APPOINTMENTS } from "../../mocks/mockAppointments.js";

export default function DoctorAppointmentsPage() {
  const navigate = useNavigate();
  const { addToast } = useToast();
  const [rows, setRows] = useState(MOCK_APPOINTMENTS);

  const updateStatus = (id, status) => {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
    addToast({
      type: "success",
      title: `Status Updated -> ${status}`,
      message: "Doctor appointment status updates persist in MongoDB starting Phase 7.",
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Doctor Appointments" subtitle="Confirm, complete, or inspect pre-consultation triage summaries for scheduled patients." />

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Patient</th>
                <th className="px-4 py-3">Schedule</th>
                <th className="px-4 py-3">Urgency</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((apt) => (
                <tr key={apt.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900">{apt.patientName}</p>
                    <p className="text-xs text-slate-500">{apt.chiefComplaint}</p>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-700">{apt.date} · {apt.slot}</td>
                  <td className="px-4 py-3"><UrgencyBadge urgency={apt.urgency} /></td>
                  <td className="px-4 py-3"><StatusBadge status={apt.status} /></td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1.5">
                      <Button size="sm" variant="outline" onClick={() => navigate(`/doctor/patients/${apt.triageSessionId}`)}>
                        Summary
                      </Button>
                      {apt.status === "BOOKED" && (
                        <Button size="sm" onClick={() => updateStatus(apt.id, "CONFIRMED")}>
                          Confirm
                        </Button>
                      )}
                      {apt.status === "CONFIRMED" && (
                        <Button size="sm" variant="secondary" onClick={() => updateStatus(apt.id, "COMPLETED")}>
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
    </div>
  );
}
