import React from "react";
import { ShieldCheck } from "lucide-react";

export default function AuthShell({ title, subtitle, stepBadge, children, footer }) {
  return (
    <div className="min-h-[calc(100vh-8rem)] bg-gradient-to-b from-sky-50/70 via-white to-slate-50 px-4 py-10">
      <div className="mx-auto w-full max-w-lg">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-600 text-white shadow-sm">
            <ShieldCheck className="h-6 w-6" />
          </div>
          {stepBadge && (
            <div className="mb-2">
              <span className="inline-block rounded-full border border-sky-200 bg-sky-50 px-3 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-sky-700">
                {stepBadge}
              </span>
            </div>
          )}
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
          {subtitle && <p className="mt-1.5 text-sm text-slate-600">{subtitle}</p>}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          {children}
        </div>

        {footer && <div className="mt-5 text-center text-xs text-slate-600">{footer}</div>}
      </div>
    </div>
  );
}
