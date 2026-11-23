import React, { useCallback, useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import {
  createAdminSpecialization,
  deleteAdminSpecialization,
  getAdminSpecializations,
} from "../../api/adminApi.js";
import { Badge } from "../../components/ui/Badge.jsx";
import Button from "../../components/ui/Button.jsx";
import { Card, CardContent } from "../../components/ui/Card.jsx";
import Modal from "../../components/ui/Modal.jsx";
import { CardSkeleton } from "../../components/ui/Skeleton.jsx";
import { ErrorState, PageHeader } from "../../components/ui/StateFeedback.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { useToast } from "../../context/ToastContext.jsx";
import { MOCK_SPECIALIZATIONS } from "../../mocks/mockDoctors.js";

export default function SpecializationManagementPage() {
  const { addToast } = useToast();
  const { isPreviewMode } = useAuth();
  const [items, setItems] = useState(() => (isPreviewMode ? MOCK_SPECIALIZATIONS : []));
  const [loading, setLoading] = useState(!isPreviewMode);
  const [error, setError] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState("");
  const [symptomHint, setSymptomHint] = useState("");
  const [saving, setSaving] = useState(false);

  const loadSpecs = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await getAdminSpecializations();
      setItems(res.specializations || []);
    } catch (err) {
      setError(err.message || "Unable to fetch specializations.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isPreviewMode) loadSpecs();
    else {
      setItems(MOCK_SPECIALIZATIONS);
      setLoading(false);
    }
  }, [isPreviewMode, loadSpecs]);

    const handleAdd = async () => {
      if (!name.trim()) return;

          if(isPreviewMode) {
            const slug = name.trim().toLowerCase().replace(/\s+/g, "-");
            setItems((prev) => [
              {
                id: `spec-${Date.now()}`,
                name: name.trim(),
        slug,
          doctorsCount: 0,
            symptomHint: symptomHint.trim() || "Configured prototype mapping",
              active: true,
        },
        ...prev,
      ]);
  setName("");
  setSymptomHint("");
  setModalOpen(false);
  addToast({ type: "success", title: "Specialization Added (Preview)", message: "Added locally." });
  return;
}

setSaving(true);
try {
  const res = await createAdminSpecialization({
    name: name.trim(),
    symptomHint: symptomHint.trim() || "Specialist referral category",
  });
  setItems((prev) => [...prev, res.specialization]);
  setName("");
  setSymptomHint("");
  setModalOpen(false);
  addToast({ type: "success", title: "Specialization Created", message: "Persisted to MongoDB." });
} catch (err) {
  addToast({ type: "error", title: "Create Failed", message: err.message });
} finally {
  setSaving(false);
}
  };

  const handleDelete = async (spec) => {
    if (isPreviewMode) return;
    try {
      await deleteAdminSpecialization(spec.id);
      setItems((prev) => prev.filter((item) => item.id !== spec.id));
    addToast({type: "info", title: "Specialization Removed", message: spec.name });
    } catch (err) {
      addToast({ type: "error", title: "Cannot Delete", message: err.message });
    }
  };

                return (
                <div className="space-y-6">
                  <PageHeader
                    eyebrow="Routing Taxonomy"
                    title="Specialization Management"
                    subtitle="Configure supported medical specializations and symptom mapping hints."
                    action={
                      <Button size="sm" onClick={() => setModalOpen(true)}>
                        <Plus className="h-4 w-4" />
                        Add Specialization
                      </Button>
                    }
                  />

                  {!isPreviewMode && error ? (
                    <ErrorState title="Could not load specializations" message={error} onRetry={loadSpecs} />
                  ) : loading ? (
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      <CardSkeleton />
                      <CardSkeleton />
                      <CardSkeleton />
                    </div>
                  ) : (
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {items.map((spec) => (
                        <Card key={spec.id} hoverable>
                          <CardContent className="space-y-2.5">
                            <div className="flex items-start justify-between gap-2">
                              <h3 className="text-sm font-bold text-[#102A43]">{spec.name}</h3>
                              <div className="flex items-center gap-1.5">
                                <Badge tone="teal">{spec.doctorsCount} docs</Badge>
                                {!isPreviewMode && spec.doctorsCount === 0 && (
                                  <button
                                    type="button"
                                    aria-label={`Delete ${spec.name}`}
                                    onClick={() => handleDelete(spec)}
                                    className="rounded-lg p-1 text-slate-400 transition hover:bg-red-50 hover:text-[#DC2626]"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </div>
                </div>
                <p className="text-xs leading-relaxed text-[#64748B]">{spec.symptomHint}</p>
                <p className="font-mono text-[11px] text-slate-400">/{spec.slug}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    )}

        <Modal
          open={modalOpen}
          title="Add Medical Specialization"
          description="Prototype specialization mapping requires clinical review before real-world use."
          confirmText={saving ? "Saving..." : "Save Specialization"}
          onClose={() => setModalOpen(false)}
          onConfirm={handleAdd}
        >
          <div className="space-y-3">
            <div>
              <label className="sht-label">Specialization Name</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Endocrinologist"
                className="sht-input"
              />
            </div>
      <div>
        <label className="sht-label">Symptom Mapping Hint</label>
        <input
          value={symptomHint}
          onChange={(e) => setSymptomHint(e.target.value)}
          placeholder="e.g., Thyroid imbalance, uncontrolled blood sugar"
          className="sht-input"
        />
      </div>
  </div>
      </Modal >
    </div >
  );
}
