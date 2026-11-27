import React from "react";
import { ShieldAlert } from "lucide-react";

export default function TrustDisclaimerBar({
  allowPreviewMode = false,
  onQuickDemo,
  onSignIn,
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-700 shadow-xs">
      <p className="flex items-start gap-2 sm:items-center">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#2563EB] sm:mt-0" />
        <span>
          <strong>Educational &amp; Pre-Consultation Research Prototype:</strong> Smart Health
          Triage does <strong>not</strong> provide a medical diagnosis. In an emergency, contact
          local emergency services immediately.
        </span>
      </p>

      {allowPreviewMode && (
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onQuickDemo?.("PATIENT")}
            className="rounded-lg bg-[#2563EB] px-3 py-1.5 text-[11px] font-bold text-white transition-colors hover:bg-[#1D4ED8]"
          >
            Preview Patient Portal
          </button>
          <button
            type="button"
            onClick={() => onQuickDemo?.("DOCTOR")}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 transition-colors hover:bg-slate-100"
          >
            Doctor
          </button>
          <button
            type="button"
            onClick={() => onQuickDemo?.("ADMIN")}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 transition-colors hover:bg-slate-100"
          >
            Admin
          </button>
          <button
            type="button"
            onClick={onSignIn}
            className="ml-1 text-[11px] font-semibold text-[#2563EB] transition-colors hover:underline"
          >
            Sign In →
          </button>
        </div>
      )}
    </div>
  );
}
