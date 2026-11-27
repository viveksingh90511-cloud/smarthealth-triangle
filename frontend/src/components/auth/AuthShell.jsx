import React from "react";
import { HeartPulse } from "lucide-react";
import DashboardBackdrop from "../motion/DashboardBackdrop.jsx";

export default function AuthShell({
  title,
  subtitle,
  stepBadge,
  size = "sm",
  children,
  footer,
}) {
  const maxWidthClass = size === "md" ? "max-w-[440px]" : "max-w-[390px]";

  return (
    <div className="relative flex min-h-[calc(100vh-4rem)] items-center justify-center overflow-hidden bg-[#F4F7FC] px-4 py-8 sm:py-10">
      <DashboardBackdrop role="AUTH" fixed={false} />

      <div className={`relative z-10 w-full ${maxWidthClass}`}>
        <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl">
          <span
            aria-hidden="true"
            className="block h-1.5 w-full bg-gradient-to-r from-[#2563EB] to-[#0D9488]"
          />

          <div className="p-6 sm:p-7">
            <div className="mb-5 text-center">
              <div className="mx-auto mb-3 inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#2563EB] to-[#0D9488] text-white shadow-sm">
                <HeartPulse className="h-5 w-5" />
              </div>

              {stepBadge && (
                <div className="mb-2">
                  <span className="inline-flex items-center rounded-full border border-blue-200 bg-blue-50 px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#2563EB]">
                    {stepBadge}
                  </span>
                </div>
              )}

              <h1 className="text-xl font-extrabold tracking-tight text-[#102A43] sm:text-2xl">
                {title}
              </h1>
              {subtitle && (
                <p className="mt-1 text-xs leading-relaxed text-[#64748B]">{subtitle}</p>
              )}
            </div>

            {children}

            {footer && (
              <div className="mt-5 border-t border-slate-100 pt-4 text-center text-xs text-[#64748B]">
                {footer}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
