import React, { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, FileText, ShieldAlert, Trash2, Upload } from "lucide-react";
import {
  deleteMedicalReport,
  listMedicalReports,
  uploadMedicalReport,
  verifyMedicalReport,
} from "../../api/reportsApi.js";
import { Badge, StatusBadge } from "../../components/ui/Badge.jsx";
import Button from "../../components/ui/Button.jsx";
import { Card, CardContent, CardHeader } from "../../components/ui/Card.jsx";
import { EmptyState, ErrorState, PageHeader } from "../../components/ui/StateFeedback.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { useToast } from "../../context/ToastContext.jsx";
import { MOCK_MEDICAL_REPORTS } from "../../mocks/mockTriageData.js";

const ALLOWED_TYPES = ["application/pdf", "image/png", "image/jpeg"];
const MAX_BYTES = 5 * 1024 * 1024;

function normalizeReport(doc, isPreview) {
  if (isPreview) {
    return {
      ...doc,
      ocrAvailable: true,
      ocrEngine: "preview-mock",
      warnings: [],
      structuredList: Object.entries(doc.structuredFields || {}).map(([name, value]) => ({
        name,
        value: String(value),
        unit: "",
      })),
    };
  }

  return {
    id: doc._id,
    fileName: doc.originalFileName,
    uploadedAt: doc.createdAt ? new Date(doc.createdAt).toLocaleDateString() : "",
    fileSize: `${Math.max(1, Math.round((doc.fileSizeBytes || 0) / 1024))} KB`,
    status: doc.verificationStatus,
    ocrText: doc.patientVerifiedText || doc.rawOcrText || "",
    rawOcrText: doc.rawOcrText || "",
    ocrAvailable: Boolean(doc.ocrAvailable),
    ocrEngine: doc.ocrEngine || "unavailable",
    documentType: doc.documentType || "OTHER",
    averageConfidence: doc.averageConfidence,
    warnings: Array.isArray(doc.warnings) ? doc.warnings : [],
    structuredList: Array.isArray(doc.structuredFields) ? doc.structuredFields : [],
  };
}

export default function MedicalReportsPage() {
  const { addToast } = useToast();
  const { isPreviewMode } = useAuth();

  const [reports, setReports] = useState(() =>
    isPreviewMode ? MOCK_MEDICAL_REPORTS.map((r) => normalizeReport(r, true)) : []
  );
  const [activeId, setActiveId] = useState(() =>
    isPreviewMode ? MOCK_MEDICAL_REPORTS[1].id : null
  );
  const [draftText, setDraftText] = useState(() =>
    isPreviewMode ? MOCK_MEDICAL_REPORTS[1].ocrText : ""
  );
  const [loading, setLoading] = useState(!isPreviewMode);
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(false);
  const [verifying, setVerifying] = useState(false);

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await listMedicalReports();
      const normalized = (res.reports || []).map((r) => normalizeReport(r, false));
      setReports(normalized);
      if (normalized.length > 0) {
        setActiveId((prev) => {
          const found = normalized.find((item) => item.id === prev) || normalized[0];
          setDraftText(found.ocrText || "");
          return found.id;
        });
      } else {
        setActiveId(null);
        setDraftText("");
      }
    } catch (err) {
      setError(err.message || "Unable to load uploaded medical reports.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isPreviewMode) {
      loadReports();
    } else {
      const norm = MOCK_MEDICAL_REPORTS.map((r) => normalizeReport(r, true));
      setReports(norm);
      setActiveId(norm[1].id);
      setDraftText(norm[1].ocrText);
      setLoading(false);
    }
  }, [isPreviewMode, loadReports]);

  const activeReport = reports.find((r) => r.id === activeId) || reports[0] || null;

  const handleSelectReport = (rep) => {
    setActiveId(rep.id);
    setDraftText(rep.ocrText || "");
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!ALLOWED_TYPES.includes(file.type)) {
      addToast({ type: "error", title: "Unsupported File Type", message: "Upload PDF, PNG, or JPG files only." });
      return;
    }
    if (file.size > MAX_BYTES) {
      addToast({ type: "error", title: "File Too Large", message: "Maximum upload size is 5 MB." });
      return;
    }

    if (isPreviewMode) {
      const created = normalizeReport(
        {
          id: `rep-${Date.now()}`,
          fileName: file.name,
          uploadedAt: new Date().toISOString().slice(0, 10),
          fileSize: `${Math.max(1, Math.round(file.size / 1024))} KB`,
          status: "PENDING_VERIFICATION",
          ocrText: `[Phase 1 Local Preview]\nFile selected: ${file.name}\nLive extraction runs when logged in against FastAPI + Express.`,
          structuredFields: {},
        },
        true
      );
      setReports((prev) => [created, ...prev]);
      handleSelectReport(created);
      addToast({ type: "info", title: "File Validated (Preview)", message: "Ready for OCR pipeline." });
      return;
    }

    setUploading(true);
    try {
      const res = await uploadMedicalReport(file);
      const created = normalizeReport(res.report, false);
      setReports((prev) => [created, ...prev]);
      handleSelectReport(created);
      addToast({
        type: created.ocrAvailable ? "success" : "warning",
        title: "Document Uploaded (Pending Verification)",
        message: created.ocrAvailable
          ? "Please review and confirm extracted text before relying on it."
          : "OCR engine did not extract text automatically; please type/verify summary manually.",
      });
    } catch (err) {
      addToast({ type: "error", title: "Upload Failed", message: err.message });
    } finally {
      setUploading(false);
    }
  };

  const handleVerify = async () => {
    if (!activeReport) return;
    if (!draftText.trim()) {
      addToast({ type: "error", title: "Verification Text Empty", message: "Please enter or review the report text before verifying." });
      return;
    }

    if (isPreviewMode) {
      setReports((prev) =>
        prev.map((r) =>
          r.id === activeReport.id ? { ...r, ocrText: draftText, status: "VERIFIED_BY_PATIENT" } : r
        )
      );
      addToast({
        type: "success",
        title: "OCR Text Verified",
        message: "Marked as patient-verified locally.",
      });
      return;
    }

    setVerifying(true);
    try {
      const res = await verifyMedicalReport(activeReport.id, { verifiedText: draftText });
      const updated = normalizeReport(res.report, false);
      setReports((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      addToast({
        type: "success",
        title: "Medical Report Verified",
        message: "Saved patient-verified text to MongoDB.",
      });
    } catch (err) {
      addToast({ type: "error", title: "Verification Failed", message: err.message });
    } finally {
      setVerifying(false);
    }
  };

  const handleDelete = async (repId) => {
    if (isPreviewMode) {
      setReports((prev) => prev.filter((r) => r.id !== repId));
      return;
    }
    try {
      await deleteMedicalReport(repId);
      setReports((prev) => {
        const next = prev.filter((r) => r.id !== repId);
        if (activeId === repId) {
          setActiveId(next[0]?.id || null);
          setDraftText(next[0]?.ocrText || "");
        }
        return next;
      });
      addToast({ type: "info", title: "Report Deleted", message: "Removed uploaded document." });
    } catch (err) {
      addToast({ type: "error", title: "Delete Failed", message: err.message });
    }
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
          confirmed medical truth and never modifies emergency rules without patient verification.
          Always review and correct extracted values below.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-4">
          <Card>
            <CardHeader title="Upload Document" subtitle="PDF, PNG, JPG · Max 5 MB" />
            <CardContent>
              <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-6 text-center transition hover:border-teal-500 hover:bg-teal-50/40">
                <Upload className="mb-2 h-6 w-6 text-teal-600" />
                <span className="text-xs font-semibold text-slate-800">
                  {uploading ? "Uploading & Extracting..." : "Click to select a medical file"}
                </span>
                <span className="mt-1 text-[11px] text-slate-500">
                  Digital PDF extraction + OpenCV/OCR preprocessing
                </span>
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg"
                  disabled={uploading}
                  className="hidden"
                  onChange={handleFileChange}
                />
              </label>
            </CardContent>
          </Card>

          <Card>
            <CardHeader title="Uploaded Documents" />
            <CardContent className="space-y-2 p-3">
              {loading ? (
                <p className="p-3 text-xs text-slate-500">Loading reports...</p>
              ) : !isPreviewMode && error ? (
                <ErrorState title="Could not load reports" message={error} onRetry={loadReports} />
              ) : reports.length === 0 ? (
                <p className="p-3 text-xs text-slate-500">No medical documents uploaded yet.</p>
              ) : (
                reports.map((rep) => (
                  <div
                    key={rep.id}
                    className={`flex items-start justify-between gap-2 rounded-lg border p-3 transition ${
                      rep.id === activeReport?.id
                        ? "border-teal-500 bg-teal-50/60"
                        : "border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectReport(rep)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className="flex items-center gap-1.5 truncate text-xs font-semibold text-slate-900">
                        <FileText className="h-3.5 w-3.5 shrink-0 text-teal-600" />
                        {rep.fileName}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {rep.uploadedAt} · {rep.fileSize} · {rep.ocrEngine}
                      </p>
                    </button>
                    <div className="flex flex-col items-end gap-1">
                      <StatusBadge status={rep.status} />
                      <button
                        type="button"
                        aria-label={`Delete ${rep.fileName}`}
                        onClick={() => handleDelete(rep.id)}
                        className="text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>

        <Card className="lg:col-span-2">
          {!activeReport ? (
            <CardContent className="p-8">
              <EmptyState
                title="Select or upload a medical report"
                description="Uploaded PDFs and images appear here for review and mandatory patient verification."
              />
            </CardContent>
          ) : (
            <>
              <CardHeader
                title={`Review & Verify OCR Extract — ${activeReport.fileName}`}
                subtitle={`Engine: ${activeReport.ocrEngine} · Edit any misread digits or units before confirming`}
                action={<StatusBadge status={activeReport.status} />}
              />
              <CardContent className="space-y-4">
                {activeReport.warnings.length > 0 && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                    <p className="flex items-center gap-1.5 font-semibold">
                      <AlertTriangle className="h-4 w-4 text-amber-600" />
                      Extraction Warnings
                    </p>
                    <ul className="mt-1 list-disc pl-4 space-y-0.5">
                      {activeReport.warnings.map((w, idx) => (
                        <li key={idx}>{w}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {activeReport.structuredList.length > 0 && (
                  <div>
                    <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Parsed Structured Lab Fields / Entities
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {activeReport.structuredList.map((sf, idx) => (
                        <Badge key={`${sf.name}-${idx}`} tone="sky">
                          {sf.name}: {sf.value} {sf.unit || ""}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                <textarea
                  rows={9}
                  value={draftText}
                  onChange={(e) => setDraftText(e.target.value)}
                  placeholder="Enter or verify extracted lab report text here..."
                  className="w-full rounded-lg border border-slate-300 p-3 font-mono text-xs focus:border-teal-500 focus:outline-none"
                />
                <div className="flex justify-end">
                  <Button loading={verifying} onClick={handleVerify}>
                    <CheckCircle2 className="h-4 w-4" />
                    Confirm &amp; Mark Verified
                  </Button>
                </div>
              </CardContent>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
