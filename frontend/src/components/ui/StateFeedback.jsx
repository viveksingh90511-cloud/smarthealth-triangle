import React from "react";
import { AlertTriangle, FlaskConical, Inbox, ShieldAlert, Sparkles } from "lucide-react";
import Button from "./Button.jsx";

export function PageHeader({ title, subtitle, eyebrow, action }) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div>
        {eyebrow && (
          <div className="mb-1.5 inline-flex items-center gap-1.5 rounded-full border border-indigo-200/80 bg-gradient-to-r from-indigo-50/90 to-cyan-50/90 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#4F46E5]">
            <Sparkles className="h-3 w-3 text-[#06B6D4]" />
            <span>{eyebrow}</span>
          </div>
        )}
        <h1 className="text-2xl font-extrabold tracking-tight text-[#102A43] sm:text-[28px]">
          {title}
        </h1>
        {subtitle && <p className="mt-1 text-sm text-[#64748B]">{subtitle}</p>}
      </div>
      {action && <div className="flex flex-wrap items-center gap-2.5">{action}</div>}
    </div>
  );
}

export function DisclaimerBanner({ compact = false }) {
  return (
    <div
      className={`flex items-start gap-3 rounded-2xl border border-sky-200/90 bg-gradient-to-r from-[#E0F2FE]/80 via-white/90 to-teal-50/75 text-[#102A43] backdrop-blur-sm shadow-2xs ${
        compact ? "px-4 py-2.5 text-xs" : "px-5 py-3.5 text-sm"
      }`}
    >
      <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#2563EB] to-[#06B6D4] text-white shadow-xs">
        <ShieldAlert className="h-4 w-4" />
      </div>
      <p className="leading-relaxed">
        <strong>Educational &amp; Pre-Consultation Research Prototype:</strong> Smart Health Triage
        does <strong>not</strong> provide a medical diagnosis. If you experience chest pain, severe
        breathing difficulty, stroke signs, or any medical emergency, contact local emergency
        services immediately.
      </p>
    </div>
  );
}

export function DemoDataBanner() {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200/90 bg-gradient-to-r from-amber-50/95 to-orange-50/80 px-4 py-2.5 text-xs text-amber-950 backdrop-blur-xs shadow-xs">
      <div className="flex items-center gap-2.5">
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-[#F59E0B]">
          <FlaskConical className="h-3.5 w-3.5" />
        </span>
        <span>
          <strong>Phase 1 Frontend Preview (Mock Data):</strong> Displayed records are clearly
          separated frontend fixtures (<code className="rounded bg-amber-100 px-1.5 py-0.5">src/mocks/</code>).
          Sign in with a real account to use MongoDB, Gemini AI, FastAPI ML &amp; OCR APIs.
        </span>
      </div>
    </div>
  );
}

export function EmptyState({ title, description, actionLabel, onAction }) {
  return (
    <div className="relative flex flex-col items-center justify-center overflow-hidden rounded-2xl border border-dashed border-slate-300/90 bg-white/85 px-6 py-12 text-center backdrop-blur-sm shadow-xs">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#E0F2FE] to-indigo-50 text-[#2563EB] ring-1 ring-indigo-100">
        <Inbox className="h-6 w-6" />
      </div>
      <h3 className="text-sm font-bold text-[#102A43]">{title}</h3>
      {description && (
        <p className="mt-1 max-w-sm text-xs leading-relaxed text-[#64748B]">{description}</p>
      )}
      {actionLabel && onAction && (
        <Button className="mt-4" size="sm" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </div>
  );
}

export function ErrorState({ title = "Something went wrong", message, onRetry }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-red-200/90 bg-red-50/90 px-6 py-10 text-center backdrop-blur-sm">
      <div className="mb-2.5 flex h-11 w-11 items-center justify-center rounded-full bg-red-100 text-[#DC2626] ring-4 ring-red-50">
        <AlertTriangle className="h-5 w-5" />
      </div>
      <h3 className="text-sm font-bold text-red-900">{title}</h3>
      {message && <p className="mt-1 max-w-md text-xs leading-relaxed text-red-700">{message}</p>}
      {onRetry && (
        <Button variant="outline" size="sm" className="mt-4" onClick={onRetry}>
          Try Again
        </Button>
      )}
    </div>
  );
}
