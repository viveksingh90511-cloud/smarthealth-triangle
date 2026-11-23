import React, { useRef, useState } from "react";
import { CheckCircle2, Eye, FileText, Image as ImageIcon, Loader2, Upload } from "lucide-react";
import Button from "../ui/Button.jsx";

const PIPELINE_STEPS = [
  { id: "upload", label: "Upload" },
  { id: "preprocess", label: "OpenCV Clean" },
  { id: "ocr", label: "EasyOCR Read" },
  { id: "parse", label: "Structuring" },
];

export default function OcrUploadZone({
  uploading = false,
  uploadProgress = 0,
  ocrStageIndex = -1,
  previewUrl = "",
  previewMimeType = "",
  previewFileName = "",
  onFileSelect,
  onLoadStoredPreview,
  loadingStoredPreview = false,
  canLoadStoredPreview = false,
}) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  const handleInputChange = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file && onFileSelect) {
      onFileSelect(file);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragging(false);
    if (uploading) return;
    const file = e.dataTransfer?.files?.[0];
    if (file && onFileSelect) {
      onFileSelect(file);
    }
  };

  const isPdf = previewMimeType === "application/pdf" || String(previewFileName).toLowerCase().endsWith(".pdf");

  return (
    <div className="space-y-4">
      <div
        role="region"
        aria-label="Medical document drag and drop upload area"
        onDragOver={(e) => {
          e.preventDefault();
          if (!uploading) setDragging(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          setDragging(false);
        }}
        onDrop={handleDrop}
        className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center transition ${
          dragging
            ? "border-[#2563EB] bg-[#E0F2FE]/60"
            : "border-slate-300 bg-[#F5F8FC] hover:border-[#0D9488] hover:bg-teal-50/40"
        }`}
      >
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-[#E0F2FE] text-[#2563EB]">
          {uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Upload className="h-5 w-5" />}
        </div>
        <p className="text-xs font-bold text-[#102A43]">
          {uploading ? "Processing medical document..." : "Drag & drop your lab report here"}
        </p>
        <p className="mt-1 text-[11px] text-[#64748B]">
          PDF, JPG, JPEG, PNG · Max 5 MB · PyMuPDF + OpenCV + EasyOCR
        </p>

        <div className="mt-3.5">
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
          >
            Browse Files
          </Button>
          <input
            ref={inputRef}
            type="file"
            accept=".pdf,.png,.jpg,.jpeg"
            disabled={uploading}
            className="hidden"
            onChange={handleInputChange}
          />
        </div>

        {(uploading || uploadProgress > 0) && (
          <div className="mt-4 w-full space-y-2 text-left">
            <div className="flex items-center justify-between text-[11px] font-semibold text-[#102A43]">
              <span>Upload &amp; OCR Progress</span>
              <span>{Math.min(100, Math.round(uploadProgress))}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#2563EB] to-[#0D9488] transition-all duration-300"
                style={{ width: `${Math.min(100, Math.max(8, uploadProgress))}%` }}
              />
            </div>
            <div className="grid grid-cols-4 gap-1 pt-1">
              {PIPELINE_STEPS.map((st, idx) => {
                const done = ocrStageIndex > idx;
                const active = ocrStageIndex === idx;
                return (
                  <div
                    key={st.id}
                    className={`flex items-center justify-center gap-1 rounded-lg px-1.5 py-1 text-[10px] font-semibold ${
                      done
                        ? "bg-emerald-50 text-[#16A34A]"
                        : active
                        ? "bg-[#E0F2FE] text-[#2563EB]"
                        : "bg-white text-[#64748B]"
                    }`}
                  >
                    {done && <CheckCircle2 className="h-3 w-3 shrink-0" />}
                    {active && <Loader2 className="h-3 w-3 shrink-0 animate-spin" />}
                    <span className="truncate">{st.label}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {previewUrl ? (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-100 bg-[#F5F8FC] px-3.5 py-2 text-[11px] font-semibold text-[#102A43]">
            <span className="flex items-center gap-1.5 truncate">
              {isPdf ? <FileText className="h-3.5 w-3.5 text-[#2563EB]" /> : <ImageIcon className="h-3.5 w-3.5 text-[#0D9488]" />}
              Preview: {previewFileName || "Uploaded Report"}
            </span>
          </div>
          {isPdf ? (
            <iframe
              title={`PDF Preview — ${previewFileName || "Medical Report"}`}
              src={previewUrl}
              className="h-64 w-full bg-slate-50"
            />
          ) : (
            <div className="flex max-h-72 items-center justify-center bg-slate-50 p-2">
              <img
                src={previewUrl}
                alt={previewFileName || "Medical report preview"}
                className="max-h-64 w-auto rounded-lg object-contain shadow-sm"
              />
            </div>
          )}
        </div>
      ) : canLoadStoredPreview ? (
        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs">
          <span className="text-[#64748B]">Original file stored securely</span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            loading={loadingStoredPreview}
            onClick={onLoadStoredPreview}
          >
            <Eye className="h-3.5 w-3.5" />
            Load Document Preview
          </Button>
        </div>
      ) : null}
    </div>
  );
}
