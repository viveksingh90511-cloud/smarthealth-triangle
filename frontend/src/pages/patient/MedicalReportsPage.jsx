import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileJson,
  FileText,
  Gauge,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { analyzeOcrReport, fetchOcrReportFileUrl } from "../../api/ocrApi.js";
import {
  deleteMedicalReport,
  listMedicalReports,
  uploadMedicalReport,
  verifyMedicalReport,
} from "../../api/reportsApi.js";
import OcrAnalysisPanel from "../../components/ocr/OcrAnalysisPanel.jsx";
import OcrParametersTable from "../../components/ocr/OcrParametersTable.jsx";
import OcrUploadZone from "../../components/ocr/OcrUploadZone.jsx";
import { Badge, StatusBadge } from "../../components/ui/Badge.jsx";
import Button from "../../components/ui/Button.jsx";
import { Card, CardContent, CardHeader } from "../../components/ui/Card.jsx";
import { TableSkeleton } from "../../components/ui/Skeleton.jsx";
import { EmptyState, ErrorState, PageHeader } from "../../components/ui/StateFeedback.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { useToast } from "../../context/ToastContext.jsx";
import { MOCK_MEDICAL_REPORTS } from "../../mocks/mockTriageData.js";

const ALLOWED_TYPES = ["application/pdf", "image/png", "image/jpeg", "image/jpg"];
const ALLOWED_EXTS = [".pdf", ".png", ".jpg", ".jpeg"];
const MAX_BYTES = 5 * 1024 * 1024;

function normalizeReport(doc, isPreview) {
  if (isPreview) {
    const tests = Array.isArray(doc.extractedTests)
      ? doc.extractedTests
      : Object.entries(doc.structuredFields || {}).map(([name, value]) => ({
        test_name: name,
        value: String(value),
        unit: "",
        reference_range: null,
        status: "needs_reference_range",
      }));
    return {
      ...doc,
      mimeType: doc.mimeType || (String(doc.fileName).endsWith(".pdf") ? "application/pdf" : "image/png"),
      ocrAvailable: true,
      ocrEngine: doc.ocrEngine || "preview-mock",
      panelType: doc.panelType || "CBC",
      averageConfidence: doc.averageConfidence ?? 0.92,
      lowConfidenceWarning: Boolean(doc.lowConfidenceWarning),
      warnings: doc.warnings || [],
      hasRichTests: tests.length > 0 && Array.isArray(doc.extractedTests),
      editableTests: tests,
      patientInfo: doc.patientInfo || {},
      labInfo: doc.labInfo || {},
      analysisResults: doc.analysisResults || null,
      mlIntegration: doc.mlIntegration || null,
      structuredList: Object.entries(doc.structuredFields || {}).map(([name, value]) => ({
        name,
        value: String(value),
        unit: "",
      })),
    };
  }

  const verifiedTests = Array.isArray(doc.verifiedTests) ? doc.verifiedTests : [];
  const extractedTests = Array.isArray(doc.extractedTests) ? doc.extractedTests : [];
  const hasRichTests = verifiedTests.length > 0 || extractedTests.length > 0;
  const activeTests = verifiedTests.length > 0 ? verifiedTests : extractedTests;

  const structuredList = Array.isArray(doc.structuredFields)
    ? doc.structuredFields.map((sf) => ({
      name: sf.test_name || sf.name || "Parameter",
      value: String(sf.value ?? ""),
      unit: sf.unit || "",
    }))
    : [];

  return {
    id: doc._id,
    fileName: doc.originalFileName,
    mimeType: doc.mimeType || "application/pdf",
    uploadedAt: doc.createdAt ? new Date(doc.createdAt).toLocaleDateString() : "",
    fileSize: `${Math.max(1, Math.round((doc.fileSizeBytes || 0) / 1024))} KB`,
    status: doc.verificationStatus,
    processingStatus: doc.processingStatus || null,
    ocrText: doc.patientVerifiedText || doc.rawOcrText || "",
    rawOcrText: doc.rawOcrText || "",
    ocrAvailable: Boolean(doc.ocrAvailable),
    ocrEngine: doc.ocrEngine || "unavailable",
    documentType: doc.documentType || "OTHER",
    panelType: doc.panelType || "OTHER",
    reportDate: doc.reportDate || "",
    patientInfo: doc.patientInfo || {},
    labInfo: doc.labInfo || {},
    imageQuality: doc.imageQuality || null,
    averageConfidence: doc.averageConfidence,
    lowConfidenceWarning: Boolean(doc.lowConfidenceWarning),
    warnings: Array.isArray(doc.warnings) ? doc.warnings : [],
    hasRichTests,
    editableTests: activeTests,
    structuredList,
    analysisResults: doc.analysisResults || null,
    mlIntegration: doc.mlIntegration || null,
    userCorrections: Array.isArray(doc.userCorrections) ? doc.userCorrections : [],
  };
}

function triggerDownload(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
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
  const [editableTests, setEditableTests] = useState(() =>
    isPreviewMode ? normalizeReport(MOCK_MEDICAL_REPORTS[1], true).editableTests : []
  );
  const [testsTouched, setTestsTouched] = useState(false);
  const [patientNameInput, setPatientNameInput] = useState("");
  const [labNameInput, setLabNameInput] = useState("");
  const [reportDateInput, setReportDateInput] = useState("");
  const [symptomInput, setSymptomInput] = useState("");

  const [loading, setLoading] = useState(!isPreviewMode);
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [ocrStageIndex, setOcrStageIndex] = useState(-1);
  const [verifying, setVerifying] = useState(false);
  const [analyzingMl, setAnalyzingMl] = useState(false);
  const [loadingStoredPreview, setLoadingStoredPreview] = useState(false);
  const [previewUrls, setPreviewUrls] = useState({});
  const objectUrlsRef = useRef([]);
  const resetProgressTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (resetProgressTimerRef.current) {
        clearTimeout(resetProgressTimerRef.current);
      }
      objectUrlsRef.current.forEach((u) => {
        try {
          URL.revokeObjectURL(u);
        } catch {
          // ignore
        }
      });
    };
  }, []);

  const syncEditorToReport = useCallback((rep) => {
    if (!rep) {
      setDraftText("");
      setEditableTests([]);
      setPatientNameInput("");
      setLabNameInput("");
      setReportDateInput("");
      setTestsTouched(false);
      return;
    }
    setDraftText(rep.ocrText || "");
    setEditableTests(Array.isArray(rep.editableTests) ? rep.editableTests : []);
    setPatientNameInput(rep.patientInfo?.patient_name || "");
    setLabNameInput(rep.labInfo?.lab_name || "");
    setReportDateInput(rep.reportDate || "");
    setTestsTouched(false);
  }, []);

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
          syncEditorToReport(found);
          return found.id;
        });
      } else {
        setActiveId(null);
        syncEditorToReport(null);
      }
    } catch (err) {
      setError(err.message || "Unable to load uploaded medical reports.");
    } finally {
      setLoading(false);
    }
}, [syncEditorToReport]);

useEffect(() => {
  if (!isPreviewMode) {
    loadReports();
  } else {
    const norm = MOCK_MEDICAL_REPORTS.map((r) => normalizeReport(r, true));
    setReports(norm);
    setActiveId(norm[1].id);
    syncEditorToReport(norm[1]);
    setLoading(false);
  }
  }, [isPreviewMode, loadReports, syncEditorToReport]);

const activeReport = reports.find((r) => r.id === activeId) || reports[0] || null;
const activePreviewUrl = activeReport ? previewUrls[activeReport.id] || "" : "";

const handleSelectReport = (rep) => {
  setActiveId(rep.id);
  syncEditorToReport(rep);
};

    const handleFileSelect = async (file) => {
      if (!file) return;
      const lowerName = (file.name || "").toLowerCase();
      const validType =
        ALLOWED_TYPES.includes(file.type) || ALLOWED_EXTS.some((ext) => lowerName.endsWith(ext));

      if (!validType) {
        addToast({ type: "error", title: "Unsupported File Type", message: "Upload PDF, PNG, or JPG files only." });
        return;
      }
      if (file.size === 0) {
        addToast({ type: "error", title: "Empty File", message: "The selected file is empty." });
        return;
      }
      if (file.size > MAX_BYTES) {
        addToast({ type: "error", title: "File Too Large", message: "Maximum upload size is 5 MB." });
        return;
      }

      let localBlobUrl = "";
      try {
        if (typeof URL.createObjectURL === "function") {
          localBlobUrl = URL.createObjectURL(file);
          objectUrlsRef.current.push(localBlobUrl);
        }
      } catch {
        localBlobUrl = "";
      }

        if (isPreviewMode) {
          const created = normalizeReport(
            {
              id: `rep-${Date.now()}`,
              fileName: file.name,
              mimeType: file.type,
              uploadedAt: new Date().toISOString().slice(0, 10),
              fileSize: `${Math.max(1, Math.round(file.size / 1024))} KB`,
              status: "PENDING_VERIFICATION",
              ocrText: `[Preview Mode]\nSelected: ${file.name}\nLive EasyOCR + OpenCV runs when logged into the FastAPI + Express stack.`,
              extractedTests: [],
              structuredFields: {},
            },
            true
          );
          if (localBlobUrl) {
            setPreviewUrls((prev) => ({ ...prev, [created.id]: localBlobUrl }));
          }
          setReports((prev) => [created, ...prev]);
          handleSelectReport(created);
          addToast({ type: "info", title: "File Validated (Preview)", message: "Ready for live OCR extraction." });
          return;
        }

        setUploading(true);
        setUploadProgress(15);
        setOcrStageIndex(0);
        const stageTimer = setInterval(() => {
          setOcrStageIndex((prev) => (prev < 3 ? prev + 1 : prev));
        }, 650);

        try {
          const res = await uploadMedicalReport(file, null, (evt) => {
            if (evt.total) {
              const pct = Math.min(90, Math.round((evt.loaded / evt.total) * 70) + 15);
              setUploadProgress(pct);
              if (pct >= 65) setOcrStageIndex((s) => Math.max(s, 1));
            }
          });
          setUploadProgress(100);
          setOcrStageIndex(4);
          const created = normalizeReport(res.report, false);
          if (localBlobUrl) {
            setPreviewUrls((prev) => ({ ...prev, [created.id]: localBlobUrl }));
          }
          setReports((prev) => [created, ...prev]);
          handleSelectReport(created);
          addToast({
            type: created.lowConfidenceWarning || !created.ocrAvailable ? "warning" : "success",
            title: "Document Processed (Pending Verification)",
            message: created.lowConfidenceWarning
              ? "Low OCR confidence detected — please carefully review and edit extracted values."
              : created.ocrAvailable
                ? "Review extracted parameters and confirm before analysis or ML integration."
                : "OCR engine could not extract text automatically; enter or edit values manually.",
          });
        } catch (err) {
          addToast({ type: "error", title: "Upload Failed", message: err.message });
        } finally {
          clearInterval(stageTimer);
          setUploading(false);
          if (resetProgressTimerRef.current) clearTimeout(resetProgressTimerRef.current);
          resetProgressTimerRef.current = setTimeout(() => {
            setUploadProgress(0);
            setOcrStageIndex(-1);
          }, 600);
        }
      };

        const handleLoadStoredPreview = async () => {
          if (!activeReport || isPreviewMode) return;
          setLoadingStoredPreview(true);
          try {
            const url = await fetchOcrReportFileUrl(activeReport.id);
            objectUrlsRef.current.push(url);
            setPreviewUrls((prev) => ({ ...prev, [activeReport.id]: url }));
          } catch (err) {
            addToast({ type: "error", title: "Preview Unavailable", message: err.message });
          } finally {
            setLoadingStoredPreview(false);
          }
        };

        const handleChangeTest = (index, field, val) => {
          setTestsTouched(true);
          setEditableTests((prev) =>
            prev.map((row, idx) => (idx === index ? { ...row, [field]: val } : row))
          );
        };

        const handleAddTest = () => {
          setTestsTouched(true);
          setEditableTests((prev) => [
            ...prev,
            {
              test_name: "",
              value: "",
              unit: "",
              reference_range: "",
              status: "needs_reference_range",
              flags: [],
            },
          ]);
        };

        const handleRemoveTest = (index) => {
          setTestsTouched(true);
          setEditableTests((prev) => prev.filter((_, idx) => idx !== index));
        };

        const handleVerify = async () => {
          if (!activeReport) return;
          const validTests = editableTests.filter((t) => String(t.test_name || "").trim());

          if (!draftText.trim() && validTests.length === 0) {
            addToast({
              type: "error",
              title: "Verification Input Empty",
              message: "Please enter report text or at least one medical parameter before confirming.",
            });
            return;
          }

          if (isPreviewMode) {
            setReports((prev) =>
              prev.map((r) =>
                r.id === activeReport.id
                  ? { ...r, ocrText: draftText, editableTests: validTests, status: "VERIFIED_BY_PATIENT" }
                  : r
              )
            );
            addToast({ type: "success", title: "Verified (Preview)", message: "Marked patient-verified locally." });
            return;
          }

          setVerifying(true);
          try {
            let payload;
            if (activeReport.hasRichTests || testsTouched) {
              const symptoms = symptomInput
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean);
              payload = {
                verifiedText: draftText,
                tests: validTests,
                patientInfo: { ...(activeReport.patientInfo || {}), patient_name: patientNameInput || null },
                labInfo: { ...(activeReport.labInfo || {}), lab_name: labNameInput || null },
                reportDate: reportDateInput || null,
                ...(symptoms.length > 0 ? { symptoms } : {}),
              };
            } else {
              payload = { verifiedText: draftText };
            }

            const res = await verifyMedicalReport(activeReport.id, payload);
            const updated = normalizeReport(res.report, false);
            setReports((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
            syncEditorToReport(updated);
            addToast({
              type: "success",
              title: "Medical Report Verified & Analyzed",
              message: "Saved verified parameters, corrections, and ML features safely.",
            });
          } catch (err) {
            addToast({ type: "error", title: "Verification Failed", message: err.message });
          } finally {
            setVerifying(false);
          }
        };

            const handleRunMlAnalysis = async () => {
              if (!activeReport || isPreviewMode) return;
              setAnalyzingMl(true);
              try {
                const symptoms = symptomInput
                  .split(",")
                  .map((s) => s.trim())
                  .filter(Boolean);
                const res = await analyzeOcrReport({
                  reportId: activeReport.id,
                  tests: editableTests.filter((t) => String(t.test_name || "").trim()),
                  symptoms,
                });
                setReports((prev) =>
                  prev.map((r) =>
                    r.id === activeReport.id
                      ? { ...r, analysisResults: res.analysis, mlIntegration: res.mlIntegration }
                      : r
                  )
                );
                addToast({
                  type: "success",
                  title: "Analysis Refreshed",
                  message: "Updated interpretation and verified ML feature mapping.",
                });
              } catch (err) {
                addToast({ type: "error", title: "Analysis Failed", message: err.message });
              } finally {
                setAnalyzingMl(false);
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
                    syncEditorToReport(next[0] || null);
                  }
                  return next;
                });
                addToast({ type: "info", title: "Report Deleted", message: "Removed uploaded document." });
              } catch (err) {
                addToast({ type: "error", title: "Delete Failed", message: err.message });
              }
            };

            const handleDownloadJson = () => {
              if (!activeReport) return;
              const exportPayload = {
                reportId: activeReport.id,
                fileName: activeReport.fileName,
                status: activeReport.status,
                documentType: activeReport.documentType,
                panelType: activeReport.panelType,
                reportDate: reportDateInput || activeReport.reportDate,
                patientInfo: { ...(activeReport.patientInfo || {}), patient_name: patientNameInput || null },
                labInfo: { ...(activeReport.labInfo || {}), lab_name: labNameInput || null },
                averageOcrConfidence: activeReport.averageConfidence,
                tests: editableTests,
                analysis: activeReport.analysisResults,
                mlIntegration: activeReport.mlIntegration,
                disclaimer: "Educational decision-support output only — NOT a medical diagnosis.",
              };
              triggerDownload(
                `${activeReport.fileName.replace(/\.[^.]+$/, "")}_processed.json`,
                JSON.stringify(exportPayload, null, 2),
                "application/json"
              );
            };

  const handleDownloadTextSummary = () => {
    if (!activeReport) return;
                const lines = [
                `SMART HEALTH TRIAGE — PROCESSED MEDICAL REPORT SUMMARY`,
                `File: ${activeReport.fileName} | Panel: ${activeReport.panelType} | Status: ${activeReport.status}`,
                `Patient: ${patientNameInput || "Not listed"} | Date: ${reportDateInput || "Not listed"} | Lab: ${labNameInput || "Not listed"}`,
                `OCR Confidence: ${typeof activeReport.averageConfidence === "number" ? `${Math.round(activeReport.averageConfidence * 100)}%` : "N/A"}`,
                ``,
                `PARAMETERS:`,
                ...editableTests.map(
        (t) =>
                `- ${t.test_name}: ${t.value ?? "Unreadable"} ${t.unit || ""} | Ref: ${t.reference_range || "Not in report"} | Status: ${String(t.status || "").toUpperCase()}`
                ),
                ``,
                `ANALYSIS SUMMARY:`,
                activeReport.analysisResults?.overall_summary || "Pending verification / analysis.",
                ``,
                `DISCLAIMER: Educational decision-support output only. Always consult a qualified physician.`,
                ];
                triggerDownload(
                `${activeReport.fileName.replace(/\.[^.]+$/, "")}_summary.txt`,
                lines.join("\n"),
                "text/plain"
                );
  };

                const isVerified = activeReport?.status === "VERIFIED_BY_PATIENT";

                    return (
                    <div className="space-y-6">
                      <PageHeader
                        eyebrow="Lab Documents · OpenCV & EasyOCR"
                        title="Medical Reports & OCR Analysis"
                        subtitle="Upload CBC, LFT, KFT, Lipid, Thyroid, Blood Sugar, or Vitamin reports for automated extraction, verification, and plain-language interpretation."
                      />

                          <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/90 p-4 text-xs text-amber-950">
                            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B]" />
                            <p className="leading-relaxed">
                              <strong>Clinical &amp; OCR Safety Policy:</strong> Automated OCR output is never automatically
                              trusted as medical truth, never invents missing reference ranges, and never enters the ML pipeline
                              until you verify and confirm your values. Discuss all abnormal findings with a qualified physician.
                            </p>
                          </div>

                          <div className="grid gap-6 lg:grid-cols-3">
                            {/* Left Sidebar: Upload Zone + Report History */}
                            <div className="space-y-5">
                              <Card>
                                <CardHeader title="Upload Medical Report" subtitle="PDF, PNG, JPG, JPEG · Max 5 MB" />
                                <CardContent>
                                  <OcrUploadZone
                                    uploading={uploading}
                                    uploadProgress={uploadProgress}
                                    ocrStageIndex={ocrStageIndex}
                                    previewUrl={activePreviewUrl}
                                    previewMimeType={activeReport?.mimeType}
                                    previewFileName={activeReport?.fileName}
                                    onFileSelect={handleFileSelect}
                                    onLoadStoredPreview={handleLoadStoredPreview}
                                    loadingStoredPreview={loadingStoredPreview}
                                    canLoadStoredPreview={Boolean(activeReport && !isPreviewMode)}
                                  />
                                </CardContent>
                              </Card>

                              <Card>
                                <CardHeader title="Medical Report History" subtitle="Your private encrypted documents" />
                                <CardContent className="space-y-2.5 p-4">
                                  {loading ? (
                                    <TableSkeleton rows={3} />
                                  ) : !isPreviewMode && error ? (
                                    <ErrorState title="Could not load reports" message={error} onRetry={loadReports} />
                                  ) : reports.length === 0 ? (
                                    <p className="p-3 text-center text-xs text-[#64748B]">No medical documents uploaded yet.</p>
                                  ) : (
                                    reports.map((rep) => (
                                      <div
                                        key={rep.id}
                                        className={`flex items-start justify-between gap-2 rounded-xl border p-3 transition ${rep.id === activeReport?.id
                                            ? "border-[#0D9488] bg-teal-50/60"
                                            : "border-slate-200 hover:bg-[#F5F8FC]"
                                          }`}
                                      >
                                        <button
                                          type="button"
                                          onClick={() => handleSelectReport(rep)}
                                          className="min-w-0 flex-1 text-left"
                                        >
                                          <p className="flex items-center gap-1.5 truncate text-xs font-bold text-[#102A43]">
                                            <FileText className="h-3.5 w-3.5 shrink-0 text-[#0D9488]" />
                                            {rep.fileName}
                                          </p>
                                          <p className="mt-0.5 text-[11px] text-[#64748B]">
                                            {rep.uploadedAt} · {rep.fileSize} · {rep.panelType}
                                          </p>
                                        </button>
                                        <div className="flex flex-col items-end gap-1.5">
                                          <StatusBadge status={rep.status} />
                                          <button
                                            type="button"
                                            aria-label={`Delete ${rep.fileName}`}
                                            onClick={() => handleDelete(rep.id)}
                                            className="rounded-lg p-1 text-slate-400 transition hover:bg-red-50 hover:text-[#DC2626]"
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

                                    {/* Main Workspace: Verification Editor + Table + Analysis + Verified ML */}
                                    <div className="space-y-6 lg:col-span-2">
                                      <Card>
                                        {!activeReport ? (
                                          <CardContent className="p-8">
                                            <EmptyState
                                              title="Select or upload a medical report"
                                              description="Uploaded PDFs and images undergo OpenCV enhancement, EasyOCR extraction, and structured parsing for your verification."
                                            />
                                          </CardContent>
                                        ) : (
                                          <>
                                            <CardHeader
                                              title={`Review & Verify OCR Extract — ${activeReport.fileName}`}
                                              subtitle={`Engine: ${activeReport.ocrEngine} · Panel: ${activeReport.panelType}`}
                                              action={
                                                <div className="flex flex-wrap items-center gap-2">
                                                  {typeof activeReport.averageConfidence === "number" && (
                                                    <Badge tone={activeReport.lowConfidenceWarning ? "amber" : "teal"}>
                                                      <Gauge className="h-3 w-3" />
                                                      OCR Confidence: {Math.round(activeReport.averageConfidence * 100)}%
                                                    </Badge>
                                                  )}
                                                  <StatusBadge status={activeReport.status} />
                                                </div>
                                              }
                                            />
                                            <CardContent className="space-y-5">
                                              {/* Low-confidence & Image Quality Warnings */}
                                              {(activeReport.lowConfidenceWarning ||
                                                activeReport.imageQuality?.is_low_quality ||
                                                activeReport.warnings.length > 0) && (
                                                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950">
                                                    <p className="flex items-center gap-1.5 font-bold">
                                                      <AlertTriangle className="h-4 w-4 text-[#F59E0B]" />
                                                      {activeReport.lowConfidenceWarning
                                                        ? "Low OCR Confidence — Manual Verification Required"
                                                        : "Extraction & Image Quality Notes"}
                                                    </p>
                                                    <ul className="mt-1 list-disc space-y-0.5 pl-4">
                                                      {activeReport.warnings.map((w, idx) => (
                                                        <li key={idx}>{w}</li>
                                                      ))}
                                                    </ul>
                                                  </div>
                                                )}

                                              {/* Patient / Lab Metadata Strip */}
                                              <div className="grid gap-3 rounded-xl border border-slate-200 bg-[#F5F8FC] p-3.5 sm:grid-cols-3">
                                                <div>
                                                  <label className="sht-label text-[10px]">Patient Name</label>
                                                  <input
                                                    type="text"
                                                    value={patientNameInput}
                                                    onChange={(e) => setPatientNameInput(e.target.value)}
                                                    placeholder="Not detected"
                                                    className="sht-input text-xs"
                                                  />
                                                </div>
                                                <div>
                                                  <label className="sht-label text-[10px]">Laboratory Name</label>
                                                  <input
                                                    type="text"
                                                    value={labNameInput}
                                                    onChange={(e) => setLabNameInput(e.target.value)}
                                                    placeholder="Not detected"
                                                    className="sht-input text-xs"
                                                  />
                                                </div>
                                                <div>
                                                  <label className="sht-label text-[10px]">Report Date</label>
                                                  <input
                                                    type="text"
                                                    value={reportDateInput}
                                                    onChange={(e) => setReportDateInput(e.target.value)}
                                                    placeholder="YYYY-MM-DD"
                                                    className="sht-input text-xs"
                                                  />
                                                </div>
                                              </div>

                  {/* Quick Legacy Structured Pills */}
                                        {activeReport.structuredList.length > 0 && (
                                          <div>
                                            <p className="mb-2 text-xs font-bold uppercase tracking-wider text-[#64748B]">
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

                                        {/* Editable Medical Parameters Table */}
                                        <OcrParametersTable
                                          tests={editableTests}
                                          onChangeTest={handleChangeTest}
                                          onAddTest={handleAddTest}
                                          onRemoveTest={handleRemoveTest}
                                        />

                                        {/* Raw / Verified Text Box */}
                                        <div>
                                          <label className="sht-label text-[11px]">Raw / Verified Report Text</label>
                                          <textarea
                                            rows={6}
                                            value={draftText}
                                            onChange={(e) => setDraftText(e.target.value)}
                                            placeholder="Enter or verify extracted lab report text here..."
                                            className="sht-input resize-y font-mono text-xs"
                                          />
                                        </div>

                                        {/* Confirm + Download Actions */}
                                        <div className="flex flex-wrap items-center justify-between gap-3">
                                          <div className="flex flex-wrap gap-2">
                                            <Button type="button" size="sm" variant="outline" onClick={handleDownloadJson}>
                                              <FileJson className="h-3.5 w-3.5" />
                                              Download JSON
                                            </Button>
                                            <Button type="button" size="sm" variant="outline" onClick={handleDownloadTextSummary}>
                                              <Download className="h-3.5 w-3.5" />
                                              Download Summary
                                            </Button>
                                          </div>
                                          <Button loading={verifying} onClick={handleVerify}>
                                            <CheckCircle2 className="h-4 w-4" />
                                            Confirm &amp; Mark Verified
                                          </Button>
                                        </div>
                                      </CardContent>
                                    </>
            )}
                                  </Card>

                                  {activeReport && (
                                    <OcrAnalysisPanel
                                      analysis={activeReport.analysisResults}
                                      mlIntegration={activeReport.mlIntegration}
                                      isVerified={isVerified}
                                      ocrConfidence={activeReport.averageConfidence}
                                      symptomInput={symptomInput}
                                      onSymptomInputChange={setSymptomInput}
                                      onRunMlAnalysis={handleRunMlAnalysis}
                                      analyzingMl={analyzingMl}
                                    />
                                  )}
                    </div>
                  </div>
                </div>
                );
}
