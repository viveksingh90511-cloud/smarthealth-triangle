import React, { useState } from "react";
import { Plus } from "lucide-react";
import { Badge } from "../../components/ui/Badge.jsx";
import Button from "../../components/ui/Button.jsx";
import { Card, CardContent } from "../../components/ui/Card.jsx";
import Modal from "../../components/ui/Modal.jsx";
import { PageHeader } from "../../components/ui/StateFeedback.jsx";
import { useToast } from "../../context/ToastContext.jsx";
import { MOCK_SPECIALIZATIONS } from "../../mocks/mockDoctors.js";

export default function SpecializationManagementPage() {
  const { addToast } = useToast();
  const [items, setItems] = useState(MOCK_SPECIALIZATIONS);
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState("");
  const [symptomHint, setSymptomHint] = useState("");

  const handleAdd = () => {
    if (!name.trim()) return;
    const slug = name.trim().toLowerCase().replace(/\s+/g, "-");
    setItems((prev) => [
      { id: `spec-${Date.now()}`, name: name.trim(), slug, doctorsCount: 0, symptomHint: symptomHint.trim() || "Configured prototype mapping", active: true },
      ...prev,
    ]);
    setName("");
    setSymptomHint("");
    setModalOpen(false);
    addToast({ type: "success", title: "Specialization Added (Preview)", message: "MongoDB specialization CRUD arrives in Phase 6/7." });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Specialization Management"
        subtitle="Configure supported medical specializations and prototype symptom mapping hints."
        action={
          <Button size="sm" onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" />
            Add Specialization
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((spec) => (
          <Card key={spec.id}>
            <CardContent className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900">{spec.name}</h3>
                <Badge tone="teal">{spec.doctorsCount} docs</Badge>
              </div>
              <p className="text-xs text-slate-600">{spec.symptomHint}</p>
              <p className="font-mono text-[11px] text-slate-400">/{spec.slug}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Modal
        open={modalOpen}
        title="Add Medical Specialization"
        description="Prototype specialization mapping requires clinical review before real-world use."
        confirmText="Save Specialization"
        onClose={() => setModalOpen(false)}
        onConfirm={handleAdd}
      >
        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Specialization Name</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Endocrinologist"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Symptom Mapping Hint</label>
            <input
              value={symptomHint}
              onChange={(e) => setSymptomHint(e.target.value)}
              placeholder="e.g., Thyroid imbalance, uncontrolled blood sugar"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>
      </Modal>
    </div>
  );
}
