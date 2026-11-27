import React from "react";
import { AlertTriangle, Plus, Trash2 } from "lucide-react";
import { Badge } from "../ui/Badge.jsx";
import Button from "../ui/Button.jsx";

const STATUS_BADGES = {
  normal: { label: "NORMAL", tone: "emerald" },
  high: { label: "HIGH", tone: "red" },
  low: { label: "LOW", tone: "amber" },
  needs_reference_range: { label: "NEEDS REF RANGE", tone: "slate" },
  unreadable: { label: "UNREADABLE", tone: "red" },
};

function computeLiveStatus(test) {
  const rawVal = test.value;
  if (rawVal === null || rawVal === undefined || String(rawVal).trim() === "") return "unreadable";
  const cleanedVal = String(rawVal).replace(/,/g, "").trim();
  const numVal = Number(cleanedVal);
  if (!Number.isFinite(numVal)) return "unreadable";

  const refStr = String(test.reference_range || "").trim();
  if (!refStr) return "needs_reference_range";

  const band = refStr.match(/(\d[\d,]*(?:\.\d+)?)\s*(?:-|–|to)\s*(\d[\d,]*(?:\.\d+)?)/i);
  if (band) {
    const low = Number(band[1].replace(/,/g, ""));
    const high = Number(band[2].replace(/,/g, ""));
    if (Number.isFinite(low) && Number.isFinite(high) && low <= high) {
      if (numVal < low) return "low";
      if (numVal > high) return "high";
      return "normal";
    }
  }

  const upper = refStr.match(/^<=?\s*(\d[\d,]*(?:\.\d+)?)$/);
  if (upper) {
    const high = Number(upper[1].replace(/,/g, ""));
    if (Number.isFinite(high)) return numVal > high ? "high" : "normal";
  }

  const lower = refStr.match(/^>=?\s*(\d[\d,]*(?:\.\d+)?)$/);
  if (lower) {
    const low = Number(lower[1].replace(/,/g, ""));
    if (Number.isFinite(low)) return numVal < low ? "low" : "normal";
  }

  return test.status || "needs_reference_range";
}

export default function OcrParametersTable({
  tests = [],
  onChangeTest,
  onAddTest,
  onRemoveTest,
}) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
            Extracted Medical Parameters (Editable)
          </p>
          <p className="text-[11px] text-[#64748B]">
            Correct any OCR digit or unit errors, and enter missing reference ranges directly from your lab sheet.
          </p>
        </div>
        <Button type="button" size="sm" variant="outline" onClick={onAddTest}>
          <Plus className="h-3.5 w-3.5" />
          Add Parameter
        </Button>
      </div>

      {tests.length === 0 ? (
        <div className="space-y-1.5 rounded-xl border border-dashed border-slate-300 bg-[#F5F8FC] p-4 text-center text-xs text-[#64748B]">
          <p>
            No structured lab rows detected automatically. Click <strong>Add Parameter</strong> or
            enter values in the text box below.
          </p>
          <p className="text-[11px] text-[#475569]">
            Tip: Upload the original lab PDF or a sharp high-res photo (&gt;600px wide) rather than
            a small thumbnail. Or paste/type lab lines (e.g.{" "}
            <code className="rounded bg-white px-1 py-0.5 text-[10px]">
              Hemoglobin: 12.5 g/dL (13.0 - 17.0)
            </code>
            ) in the text box below and click <strong>Confirm &amp; Verify</strong> to auto-parse
            them.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead className="border-b border-slate-200 bg-[#F5F8FC] text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
              <tr>
                <th className="px-3 py-2.5">Test Name</th>
                <th className="px-3 py-2.5">Value</th>
                <th className="px-3 py-2.5">Unit</th>
                <th className="px-3 py-2.5">Reference Range</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5">OCR Conf</th>
                <th className="px-2 py-2.5 text-right">Remove</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {tests.map((test, idx) => {
                const liveStatus = computeLiveStatus(test);
                const badge = STATUS_BADGES[liveStatus] || STATUS_BADGES.needs_reference_range;
                const flags = Array.isArray(test.flags) ? test.flags : [];
                return (
                  <tr key={`param-row-${idx}`} className="hover:bg-slate-50/70">
                    <td className="px-3 py-2">
                      <input
                        type="text"
                        aria-label={`Test name row ${idx + 1}`}
                        value={test.test_name ?? ""}
                        onChange={(e) => onChangeTest(idx, "test_name", e.target.value)}
                        className="w-full rounded-lg border border-slate-200 px-2 py-1 text-xs font-semibold text-[#102A43] focus:border-[#2563EB] focus:outline-none"
                      />
                      {flags.length > 0 && (
                        <div className="mt-1 flex flex-wrap gap-1">
                          {flags.map((f) => (
                            <span
                              key={f}
                              className="inline-flex items-center gap-0.5 rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-800"
                            >
                              <AlertTriangle className="h-2.5 w-2.5" />
                              {f.replaceAll("_", " ")}
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="text"
                        aria-label={`Value row ${idx + 1}`}
                        value={test.value ?? ""}
                        onChange={(e) => onChangeTest(idx, "value", e.target.value)}
                        placeholder="Value"
                        className="w-24 rounded-lg border border-slate-200 px-2 py-1 font-mono text-xs text-[#102A43] focus:border-[#2563EB] focus:outline-none"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="text"
                        aria-label={`Unit row ${idx + 1}`}
                        value={test.unit ?? ""}
                        onChange={(e) => onChangeTest(idx, "unit", e.target.value)}
                        placeholder="e.g. g/dL"
                        className="w-24 rounded-lg border border-slate-200 px-2 py-1 text-xs text-[#172B4D] focus:border-[#2563EB] focus:outline-none"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="text"
                        aria-label={`Reference range row ${idx + 1}`}
                        value={test.reference_range ?? ""}
                        onChange={(e) => onChangeTest(idx, "reference_range", e.target.value)}
                        placeholder="Not in report"
                        className="w-32 rounded-lg border border-slate-200 px-2 py-1 text-xs text-[#172B4D] focus:border-[#2563EB] focus:outline-none"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <Badge tone={badge.tone}>{badge.label}</Badge>
                    </td>
                    <td className="px-3 py-2 font-mono text-[11px] text-[#64748B]">
                      {typeof test.ocr_confidence === "number"
                        ? `${Math.round(test.ocr_confidence * 100)}%`
                        : "Manual"}
                    </td>
                    <td className="px-2 py-2 text-right">
                      <button
                        type="button"
                        aria-label={`Remove parameter row ${idx + 1}`}
                        onClick={() => onRemoveTest(idx)}
                        className="rounded-lg p-1 text-slate-400 transition hover:bg-red-50 hover:text-[#DC2626]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
