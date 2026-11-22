import React from "react";
import { AlertTriangle, FlaskConical, Inbox, ShieldAlert } from "lucide-react";
import Button from "./Button.jsx";

export function PageHeader({ title, subtitle, action }) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-600">{subtitle}</p>}
      </div>
      {action && <div className="flex flex-wrap items-center gap-2">{action}</div>}
    </div>
  );
}

export function DisclaimerBanner({ compact = false }) {
  return (
    <div
      className={`flex items-start gap-3 rounded-xl border border-sky-200 bg-sky-50 text-sky-900 ${compact ? "px-3.5 py-2.5 text-xs" : "px-4 py-3 text-sm"}`}
    >
      <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
      <p>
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
    <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs text-amber-900">
      <div className="flex items-center gap-2">
        <FlaskConical className="h-4 w-4 shrink-0 text-amber-600" />
        <span>
          <strong>Phase 1 Frontend Preview (Mock Data):</strong> Displayed records are clearly
          separated frontend fixtures (<code className="rounded bg-amber-100 px-1">src/mocks/</code>).
          Real MongoDB, Gemini AI, ML &amp; OCR integrations connect in Phases 2–9.
        </span>
      </div>
    </div>
  );
}

export function EmptyState({ title, description, actionLabel, onAction }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
      <div className="mb-3 rounded-full bg-slate-100 p-3 text-slate-500">
        <Inbox className="h-6 w-6" />
      </div>
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-xs text-slate-500">{description}</p>}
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
    <div className="flex flex-col items-center justify-center rounded-xl border border-red-200 bg-red-50 px-6 py-10 text-center">
      <AlertTriangle className="mb-2 h-6 w-6 text-red-600" />
      <h3 className="text-sm font-semibold text-red-900">{title}</h3>
      {message && <p className="mt-1 max-w-md text-xs text-red-700">{message}</p>}
      {onRetry && (
        <Button variant="outline" size="sm" className="mt-4" onClick={onRetry}>
          Try Again
        </Button>
      )}
    </div>
  );
}
