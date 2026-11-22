import React, { useState } from "react";
import { StatusBadge } from "../../components/ui/Badge.jsx";
import Button from "../../components/ui/Button.jsx";
import { Card, CardContent } from "../../components/ui/Card.jsx";
import Modal from "../../components/ui/Modal.jsx";
import { PageHeader } from "../../components/ui/StateFeedback.jsx";
import { useToast } from "../../context/ToastContext.jsx";
import { MOCK_DOCTORS } from "../../mocks/mockDoctors.js";

export default function DoctorVerificationPage() {
  const { addToast } = useToast();
  const [doctors, setDoctors] = useState(MOCK_DOCTORS);
  const [actionTarget, setActionTarget] = useState(null);

  const handleConfirm = () => {
    if (!actionTarget) return;
    const { doctor, nextStatus } = actionTarget;
    setDoctors((prev) =>
      prev.map((d) => (d.id === doctor.id ? { ...d, verificationStatus: nextStatus } : d))
    );
    addToast({
      type: nextStatus === "VERIFIED" ? "success" : "warning",
      title: `Doctor ${nextStatus}`,
      message: `${doctor.name} marked ${nextStatus} locally. Real admin RBAC API connects in Phase 7.`,
    });
    setActionTarget(null);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Doctor Verification Queue"
        subtitle="Verify medical registration credentials before doctors appear in patient search."
      />

      <div className="space-y-3">
        {doctors.map((doc) => (
          <Card key={doc.id}>
            <CardContent className="flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-semibold text-slate-900">{doc.name}</h3>
                  <StatusBadge status={doc.verificationStatus} />
                </div>
                <p className="text-xs font-medium text-teal-700">
                  {doc.specialization} · {doc.qualification}
                </p>
                <p className="text-xs text-slate-600">
                  Reg No: <strong>{doc.registrationNumber}</strong> · {doc.hospital}, {doc.city}
                </p>
              </div>

              <div className="flex gap-2">
                {doc.verificationStatus !== "VERIFIED" && (
                  <Button
                    size="sm"
                    onClick={() => setActionTarget({ doctor: doc, nextStatus: "VERIFIED" })}
                  >
                    Approve &amp; Verify
                  </Button>
                )}
                {doc.verificationStatus !== "REJECTED" && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setActionTarget({ doctor: doc, nextStatus: "REJECTED" })}
                  >
                    Reject
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Modal
        open={Boolean(actionTarget)}
        title={`Confirm Doctor ${actionTarget?.nextStatus || ""}`}
        description={
          actionTarget
            ? `Update verification status for ${actionTarget.doctor.name} (${actionTarget.doctor.registrationNumber}) to ${actionTarget.nextStatus}?`
            : ""
        }
        confirmText="Confirm Update"
        confirmVariant={actionTarget?.nextStatus === "REJECTED" ? "danger" : "primary"}
        onClose={() => setActionTarget(null)}
        onConfirm={handleConfirm}
      />
    </div>
  );
}
