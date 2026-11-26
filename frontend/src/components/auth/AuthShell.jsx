import React from "react";
import { motion, useReducedMotion } from "framer-motion";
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
  const isTest = import.meta.env.MODE === "test";
  const reduceMotion = useReducedMotion() || isTest;
  const maxWidthClass = size === "md" ? "max-w-[440px]" : "max-w-[390px]";

  const cardInner = (
    <div className="relative overflow-hidden rounded-3xl border border-white/25 bg-white/94 shadow-[0_28px_80px_-16px_rgba(2,6,23,0.85),0_0_40px_-10px_rgba(6,182,212,0.35)] backdrop-blur-2xl">
      <span
        aria-hidden="true"
        className="animate-gradient-flow block h-1.5 w-full bg-gradient-to-r from-[#4F46E5] via-[#06B6D4] to-[#14B8A6]"
      />

      <div className="p-6 sm:p-7">
        <div className="mb-5 text-center">
          <div className="mx-auto mb-3 inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#4F46E5] via-[#2563EB] to-[#06B6D4] text-white shadow-[0_10px_24px_-6px_rgba(37,99,235,0.65)]">
            <HeartPulse className="h-5 w-5" />
          </div>

          {stepBadge && (
            <div className="mb-2">
              <span className="inline-flex items-center rounded-full border border-indigo-200/80 bg-gradient-to-r from-indigo-50 to-cyan-50 px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#4F46E5]">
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
  );

  return (
    <div className="relative flex min-h-[calc(100vh-4rem)] items-center justify-center overflow-hidden bg-[#040916] px-4 py-8 sm:py-10">
      <DashboardBackdrop role="AUTH" enabled fixed={false} />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 h-[360px] w-[360px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-gradient-to-tr from-[#4F46E5]/30 via-[#06B6D4]/25 to-[#14B8A6]/20 blur-3xl"
      />

      {reduceMotion ? (
        <div className={`relative z-10 w-full ${maxWidthClass}`}>{cardInner}</div>
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 18, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: "spring", stiffness: 320, damping: 26 }}
          className={`relative z-10 w-full ${maxWidthClass}`}
        >
          {cardInner}
        </motion.div>
      )}
    </div>
  );
}
