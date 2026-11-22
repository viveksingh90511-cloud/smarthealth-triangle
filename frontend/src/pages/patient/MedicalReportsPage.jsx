import React, { useState } from "react";
import { CheckCircle2, FileText, ShieldAlert, Upload } from "lucide-react";
import { StatusBadge } from "../../components/ui/Badge.jsx";
import Button from "../../components/ui/Button.jsx";
import { Card, CardContent, CardHeader } from "../../components/ui/Card.jsx";
import { PageHeader } from "../../components/ui/StateFeedback.jsx";
import { useToast } from "../../context/ToastContext.jsx";
import { MOCK_MEDICAL_REPORTS } from "../../mocks/mockTriageData.js";

const ALLOWED_TYPES = ["application/pdf", "image/png", "image/jpeg"];
const MAX_BYTES = 5 * 1024 * 1024;

export default function MedicalReportsPage() {
  const { addToast } = useToast();
  const [reports, setReports] = useState(MOCK_MEDICAL_REPORTS);
  const [activeId, setActiveId] = useState(MOCK_MEDICAL_REPORTS[1].id);
  const activeReport = reports.find((r) => r.id === activeId) || reports[0];
  const [draftText, setDraftText] = useState(activeReport.ocrText);

  const handleSelectReport = (rep) => {
    setActiveId(rep.id);
    setDraftText(rep.ocrText);
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!ALLOWED_TYPES.includes(file.type)) {
      addToast({ type: "error", title: "Unsupported File Type", message: "Upload PDF, PNG, or JPG files only." });
      return;
    }
    if (file.size > MAX_BYTES) {
      addToast({ type: "error", title: "File Too Large", message: "Maximum upload size is 5 MB." });
      return;
    }
    const created = {
      id: `rep-${Date.now()}`,
      fileName: file.name,
      uploadedAt: new Date().toISOString().slice(0, 10),
      fileSize: `${Math.max(1, Math.round(file.size / 1024))} KB`,
      status: "PENDING_VERIFICATION",
      ocrText: `[Phase 1 Local Preview]\nFile selected: ${file.name}\nLive OpenCV + EasyOCR extraction will run on ml-service in Phase 9.`,
      structuredFields: {},
    };
    setReports((prev) => [created, ...prev]);
    handleSelectReport(created);
    addToast({ type: "info", title: "File Validated (Preview)", message: "Ready for Phase 9 EasyOCR pipeline." });
  };

  const handleVerify = () => {
    setReports((prev) =>
      prev.map((r) =>
        r.id === activeReport.id ? { ...r, ocrText: draftText, status: "VERIFIED_BY_PATIENT" } : r
      )
    );
    addToast({
      type: "success",
      title: "OCR Text Verified",
      message: "Marked as patient-verified locally. Persistent storage arrives in Phase 9.",
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Medical Reports & OCR Extraction"
        subtitle="Upload lab results or prescriptions and manually verify OCR text before sharing with doctors."
      />

      <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
        <p>
          <strong>OCR Safety Rule:</strong> Automated OCR output is never automatically trusted as
          confirmed medical truth and never modifies emergency rules without validation. Always
          review and correct extracted values below.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-4">
          <Card>
            <CardHeader title="Upload Document" subtitle="PDF, PNG, JPG · Max 5 MB" />
            <CardContent>
              <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-6 text-center transition hover:border-teal-500 hover:bg-teal-50/40">
                <Upload className="mb-2 h-6 w-6 text-teal-600" />
                <span className="text-xs font-semibold text-slate-800">Click to select a medical file</span>
                <span className="mt-1 text-[11px] text-slate-500">EasyOCR extraction runs in Phase 9</span>
                <input type="file" accept=".pdf,.png,.jpg,.jpeg" className="hidden" onChange={handleFileChange} />
              </label>
            </CardContent>
          </Card>

          <Card>
            <CardHeader title="Uploaded Documents" />
            <CardContent className="space-y-2 p-3">
              {reports.map((rep) => (
                <button
                  key={rep.id}
                  type="button"
                  onClick={() => handleSelectReport(rep)}
                  className={`flex w-full items-start justify-between gap-2 rounded-lg border p-3 text-left transition ${
                    rep.id === activeReport.id
                      ? "border-teal-500 bg-teal-50/60"
                      : "border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 truncate text-xs font-semibold text-slate-900">
                      <FileText className="h-3.5 w-3.5 shrink-0 text-teal-600" />
                      {rep.fileName}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {rep.uploadedAt} · {rep.fileSize}
                    </p>
                  </div>
                  <StatusBadge status={rep.status} />
                </button>
              ))}
            </CardContent>
          </Card>
        </div>

        <Card className="lg:col-span-2">
          <CardHeader
            title={`Review & Verify OCR Extract — ${activeReport.fileName}`}
            subtitle="Edit any misread digits or units before confirming"
            action={<StatusBadge status={activeReport.status} />}
          />
          <CardContent className="space-y-4">
            <textarea
              rows={9}
              value={draftText}
              onChange={(e) => setDraftText(e.target.value)}
              className="w-full rounded-lg border border-slate-300 font-mono text-xs p-3 focus:border-teal-500 focus:outline-none"
            />
            <div className="flex justify-end">
              <Button onClick={handleVerify}>
                <CheckCircle2 className="h-4 w-4" />
                Confirm &amp; Mark Verified
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
