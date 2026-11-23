import React from "react";
import { Activity, BrainCircuit, CheckCircle2, Lock, ShieldCheck, Stethoscope } from "lucide-react";
import { Badge } from "../ui/Badge.jsx";
import Button from "../ui/Button.jsx";

export default function OcrAnalysisPanel({
  analysis,
  mlIntegration,
  isVerified = false,
  ocrConfidence = null,
  symptomInput = "",
  onSymptomInputChange,
  onRunMlAnalysis,
  analyzingMl = false,
}) {
  const counts = analysis?.summary_counts || null;
  const abnormal = Array.isArray(analysis?.abnormal_findings) ? analysis.abnormal_findings : [];
  const analyzedTests = Array.isArray(analysis?.analyzed_tests) ? analysis.analyzed_tests : [];
  const specialists = Array.isArray(analysis?.recommended_specialists_to_discuss)
    ? analysis.recommended_specialists_to_discuss
    : [];

  const ocrConfSummary = mlIntegration?.ocr_confidence_summary || {
    average_ocr_confidence: ocrConfidence,
    low_confidence_flag: typeof ocrConfidence === "number" && ocrConfidence < 0.75,
  };
  const mlConfSummary = mlIntegration?.ml_confidence_summary || null;
  const normFeatures = mlIntegration?.normalized_lab_features
    ? Object.entries(mlIntegration.normalized_lab_features)
    : [];
  const mlPreds = Array.isArray(mlIntegration?.ml_predictions?.predictions)
    ? mlIntegration.ml_predictions.predictions
    : [];

  return (
    <div className="space-y-5">
      {counts && counts.total_tests > 0 && (
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-sm font-bold text-[#102A43]">
              <Activity className="h-4 w-4 text-[#0D9488]" />
              Report Analysis &amp; Plain-Language Interpretation
            </h3>
            <span className="text-[11px] font-semibold text-[#64748B]">Non-Diagnostic Summary</span>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
            <div className="rounded-xl bg-[#F5F8FC] p-2.5 text-center">
              <p className="text-[10px] font-bold uppercase text-[#64748B]">Total</p>
              <p className="text-lg font-extrabold text-[#102A43]">{counts.total_tests}</p>
            </div>
            <div className="rounded-xl bg-emerald-50 p-2.5 text-center">
              <p className="text-[10px] font-bold uppercase text-[#16A34A]">Normal</p>
              <p className="text-lg font-extrabold text-[#16A34A]">{counts.normal || 0}</p>
            </div>
            <div className="rounded-xl bg-red-50 p-2.5 text-center">
              <p className="text-[10px] font-bold uppercase text-[#DC2626]">High</p>
              <p className="text-lg font-extrabold text-[#DC2626]">{counts.high || 0}</p>
            </div>
            <div className="rounded-xl bg-amber-50 p-2.5 text-center">
              <p className="text-[10px] font-bold uppercase text-amber-800">Low</p>
              <p className="text-lg font-extrabold text-amber-800">{counts.low || 0}</p>
            </div>
            <div className="rounded-xl bg-slate-100 p-2.5 text-center">
              <p className="text-[10px] font-bold uppercase text-[#64748B]">Needs Ref</p>
              <p className="text-lg font-extrabold text-[#172B4D]">{counts.needs_reference_range || 0}</p>
            </div>
          </div>

          {analysis?.overall_summary && (
            <p className="rounded-xl bg-[#F5F8FC] p-3 text-xs leading-relaxed text-[#172B4D]">
              {analysis.overall_summary}
            </p>
          )}

          {abnormal.length > 0 && (
            <div className="space-y-2.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                Findings Outside Reference Range
              </p>
              {abnormal.map((item, idx) => (
                <div
                  key={`${item.test_name}-${idx}`}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-[#102A43]">
                      {item.test_name}: {item.value} {item.unit || ""} (Ref: {item.reference_range})
                    </span>
                    <Badge tone={item.status === "high" ? "red" : "amber"}>
                      {String(item.status).toUpperCase()}
                    </Badge>
                  </div>
                  <p className="text-[#172B4D]">{item.plain_explanation}</p>
                  {Array.isArray(item.possible_reasons) && item.possible_reasons.length > 0 && (
                    <p className="text-[11px] text-[#64748B]">
                      <strong>Possible non-diagnostic reasons:</strong> {item.possible_reasons.join(" · ")}
                    </p>
                  )}
                  <p className="text-[11px] font-medium text-[#0D9488]">{item.doctor_discussion_prompt}</p>
                </div>
              ))}
            </div>
          )}

          {analyzedTests.some((t) => t.status === "needs_reference_range") && (
            <div className="rounded-xl border border-slate-200 bg-[#F5F8FC] p-3 text-[11px] text-[#64748B]">
              Some tests had no printed reference range in the uploaded report and were not guessed. Add your
              laboratory&apos;s printed range in the table above to evaluate High/Low status.
            </div>
          )}

          {specialists.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
              <span className="flex items-center gap-1 font-semibold text-[#102A43]">
                <Stethoscope className="h-3.5 w-3.5 text-[#2563EB]" />
                Recommended Doctors to Discuss With:
              </span>
              {specialists.map((sp) => (
                <Badge key={sp} tone="teal">
                  {sp}
                </Badge>
              ))}
            </div>
          )}

          {analysis?.clinical_disclaimer && (
            <p className="text-[11px] italic text-[#64748B]">{analysis.clinical_disclaimer}</p>
          )}
        </div>
      )}

      {/* Strictly Separated Verified-Only ML Integration Panel */}
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-sm font-bold text-[#102A43]">
            <BrainCircuit className="h-4 w-4 text-[#2563EB]" />
            Verified ML Pipeline Integration
          </h3>
          {isVerified ? (
            <Badge tone="emerald">
              <ShieldCheck className="h-3 w-3" />
              Verified Data Active
            </Badge>
          ) : (
            <Badge tone="amber">
              <Lock className="h-3 w-3" />
              Locked Until Patient Confirms
            </Badge>
          )}
        </div>

        {!isVerified ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-3.5 text-xs text-amber-950">
            Unverified OCR values are <strong>never fed directly into ML models</strong>. Review, correct any
            errors above, and click <strong>Confirm &amp; Mark Verified</strong> to normalize lab features and run
            verified ML integration.
          </div>
        ) : (
          <div className="space-y-3.5">
            {/* Strictly separated OCR vs ML confidence display */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-[#F5F8FC] p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                  OCR Extraction Confidence
                </p>
                <p className="mt-1 text-base font-extrabold text-[#102A43]">
                  {typeof ocrConfSummary?.average_ocr_confidence === "number"
                    ? `${Math.round(ocrConfSummary.average_ocr_confidence * 100)}%`
                    : "Manual / N/A"}
                </p>
                <p className="mt-0.5 text-[11px] text-[#64748B]">
                  Document text legibility only (separate from clinical probability)
                </p>
              </div>

              <div className="rounded-xl border border-sky-200 bg-[#E0F2FE]/50 p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#2563EB]">
                  ML Prediction Confidence
                </p>
                {mlConfSummary?.ml_model_invoked ? (
                  <>
                    <p className="mt-1 text-base font-extrabold text-[#102A43]">
                      {mlConfSummary.confidence_tier || "COMPUTED"} (
                      {typeof mlConfSummary.top_prediction_score === "number"
                        ? `${(mlConfSummary.top_prediction_score * 100).toFixed(1)}%`
                        : "N/A"}
                      )
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#172B4D]">
                      {mlConfSummary.model_name} · Entropy: {mlConfSummary.entropy_bits} bits
                    </p>
                  </>
                ) : (
                  <>
                    <p className="mt-1 text-sm font-bold text-[#102A43]">Not Invoked (No Symptoms Supplied)</p>
                    <p className="mt-0.5 text-[11px] text-[#64748B]">
                      Missing symptom features are never fabricated from lab values alone.
                    </p>
                  </>
                )}
              </div>
            </div>

            {normFeatures.length > 0 && (
              <div>
                <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                  Standardized Numerical Lab Features ({normFeatures.length} present ·{" "}
                  {mlIntegration?.missing_lab_features?.length ?? 0} unmeasured not fabricated)
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {normFeatures.map(([featKey, meta]) => (
                    <Badge key={featKey} tone="blue">
                      <CheckCircle2 className="h-3 w-3" />
                      {featKey}: {meta.value} {meta.standard_unit}
                      {meta.unit_converted ? " (converted)" : ""}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {/* Optional Symptom-Combined ML Prediction */}
            <div className="rounded-xl border border-slate-200 bg-[#F5F8FC] p-3 space-y-2">
              <label className="block text-[11px] font-bold text-[#102A43]">
                Optional: Combine Verified Lab Report with Current Symptoms (for Symptom-Disease ML)
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  value={symptomInput}
                  onChange={(e) => onSymptomInputChange?.(e.target.value)}
                  placeholder="e.g. fatigue, dizziness, pale_skin"
                  className="sht-input flex-1 text-xs"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  loading={analyzingMl}
                  onClick={onRunMlAnalysis}
                >
                  Run Combined ML Analysis
                </Button>
              </div>
              {mlIntegration?.ml_model_not_invoked_reason && (
                <p className="text-[11px] text-[#64748B]">{mlIntegration.ml_model_not_invoked_reason}</p>
              )}
            </div>

            {mlPreds.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                  ML Pattern Output (Calibrated Symptom Model · Recommended Specialist:{" "}
                  {mlIntegration?.ml_predictions?.recommended_specialization})
                </p>
                <div className="grid gap-1.5 sm:grid-cols-2">
                  {mlPreds.slice(0, 4).map((p) => (
                    <div
                      key={p.condition}
                      className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
                    >
                      <span className="font-semibold capitalize text-[#102A43]">{p.condition}</span>
                      <span className="font-mono font-bold text-[#2563EB]">
                        {(Number(p.score) * 100).toFixed(1)}% ({p.recommended_specialization})
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
