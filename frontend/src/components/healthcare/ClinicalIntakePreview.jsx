import React from "react";
import { Bot, CheckCircle2, ShieldCheck, Sparkles, Stethoscope } from "lucide-react";

export default function ClinicalIntakePreview() {
  return (
    <div className="relative">
      <div className="mb-2.5 flex justify-end">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-white px-3 py-1 text-[11px] font-semibold text-slate-700 shadow-xs">
          <Sparkles className="h-3 w-3 text-[#2563EB]" />
          Calibrated ML · <strong className="text-[#0D9488]">99.1% Top-3</strong>
        </span>
      </div>

      <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-lg sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#2563EB] to-[#0D9488] text-white shadow-xs">
              <Bot className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-[#102A43]">AI Clinical Intake</p>
              <p className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-700">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Safety Engine Screening Active
              </p>
            </div>
          </div>
          <span className="rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1 text-[10px] font-bold tracking-wider text-[#2563EB]">
            EN + HINGLISH
          </span>
        </div>

        <div className="mt-4 flex justify-end">
          <div className="max-w-[92%] rounded-2xl rounded-tr-sm bg-[#2563EB] px-4 py-2.5 text-xs font-medium text-white shadow-xs sm:text-sm">
            &ldquo;Mujhe 4 din se dry cough aur mild chest tightness ho rahi hai.&rdquo;
          </div>
        </div>

        <div className="mt-3.5 rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
          <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#2563EB]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#2563EB]" />
            RED-FLAG CHECK COMPLETE · SEVERITY 6/10
          </p>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            Collected 4 symptoms. Mapping pattern with calibrated BernoulliNB classifier...
          </p>
        </div>

        <div className="mt-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-700">
              ML Pattern Confidence (Informational)
            </span>
            <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
              Non-Diagnostic
            </span>
          </div>

          <div className="my-3 flex items-center justify-center">
            <svg viewBox="0 0 320 38" className="h-9 w-full" fill="none" aria-hidden="true">
              <defs>
                <linearGradient id="clinicalEcgGrad" x1="0" y1="0" x2="320" y2="0">
                  <stop offset="0%" stopColor="#2563EB" />
                  <stop offset="50%" stopColor="#06B6D4" />
                  <stop offset="100%" stopColor="#0D9488" />
                </linearGradient>
              </defs>
              <path
                d="M0 20 H65 L74 20 L80 12 L86 28 L93 5 L100 33 L106 20 H195 L204 20 L210 12 L216 28 L223 5 L230 33 L236 20 H320"
                stroke="url(#clinicalEcgGrad)"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>

          <div className="grid grid-cols-1 gap-2.5 border-t border-slate-200 pt-3 text-center sm:grid-cols-3 sm:gap-2">
            <div>
              <p className="text-[10px] text-slate-500">Urgency Tier</p>
              <p className="mt-0.5 text-xs font-extrabold text-amber-600">URGENT</p>
            </div>
            <div>
              <p className="text-[10px] text-slate-500">Recommended</p>
              <p className="mt-0.5 text-xs font-bold text-[#102A43]">Pulmonologist</p>
            </div>
            <div>
              <p className="text-[10px] text-slate-500">Fallback</p>
              <p className="mt-0.5 text-xs font-bold text-[#0D9488]">Gen. Physician</p>
            </div>
          </div>
        </div>

        <div className="mt-3.5 flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-[#102A43] shadow-xs">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#2563EB] to-[#0D9488] text-white">
              <Stethoscope className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs font-bold text-[#102A43]">Verified Specialist Sync</p>
              <p className="text-[11px] text-slate-500">Conflict-locked clinic scheduling</p>
            </div>
          </div>
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
        </div>
      </div>
    </div>
  );
}
