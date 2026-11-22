import React, { useCallback, useEffect, useState } from "react";
import { getAdminDoctors, verifyDoctorProfile } from "../../api/adminApi.js";
import { StatusBadge } from "../../components/ui/Badge.jsx";
import Button from "../../components/ui/Button.jsx";
import { Card, CardContent } from "../../components/ui/Card.jsx";
import Modal from "../../components/ui/Modal.jsx";
import { ErrorState, PageHeader } from "../../components/ui/StateFeedback.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { useToast } from "../../context/ToastContext.jsx";
import { MOCK_DOCTORS } from "../../mocks/mockDoctors.js";

export default function DoctorVerificationPage() {
  const { addToast } = useToast();
  const { isPreviewMode } = useAuth();
  const [doctors, setDoctors] = useState(() => (isPreviewMode ? MOCK_DOCTORS : []));
  const [loading, setLoading] = useState(!isPreviewMode);
  const [error, setError] = useState("");
  const [actionTarget, setActionTarget] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const loadDoctors = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await getAdminDoctors();
      setDoctors(res.doctors || []);
    } catch (err) {
      setError(err.message || "Unable to load doctor profiles.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isPreviewMode) loadDoctors();
    else {
      setDoctors(MOCK_DOCTORS);
      setLoading(false);
    }
  }, [isPreviewMode, loadDoctors]);

  const handleConfirm = async () => {
    if (!actionTarget) return;
    const { doctor, nextStatus } = actionTarget;

    if (isPreviewMode) {
      setDoctors((prev) =>
        prev.map((d) => (d.id === doctor.id ? { ...d, verificationStatus: nextStatus } : d))
      );
      addToast({
        type: nextStatus === "VERIFIED" ? "success" : "warning",
        title: `Doctor ${nextStatus}`,
        message: `${doctor.name} marked ${nextStatus} locally.`,
      });
      setActionTarget(null);
      return;
    }

    setSubmitting(true);
    try {
      await verifyDoctorProfile(doctor.id, nextStatus);
      setDoctors((prev) =>
        prev.map((d) => (d.id === doctor.id ? { ...d, verificationStatus: nextStatus } : d))
      );
      addToast({
        type: nextStatus === "VERIFIED" ? "success" : "warning",
        title: `Doctor ${nextStatus}`,
        message: `${doctor.name} status saved in MongoDB.`,
      });
      setActionTarget(null);
    } catch (err) {
      addToast({ type: "error", title: "Verification Failed", message: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Doctor Verification Queue"
        subtitle="Verify medical registration credentials before doctors appear in patient search."
      />

      {loading ? (
        <Card className="p-8 text-center text-sm text-slate-500">Loading doctor credentials...</Card>
      ) : !isPreviewMode && error ? (
        <ErrorState title="Could not load doctor queue" message={error} onRetry={loadDoctors} />
      ) : (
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
                      disabled={submitting}
                      onClick={() => setActionTarget({ doctor: doc, nextStatus: "VERIFIED" })}
                    >
                      Approve &amp; Verify
                    </Button>
                  )}
                  {doc.verificationStatus !== "REJECTED" && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={submitting}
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
      )}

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
