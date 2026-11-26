import React from "react";
import { CheckCircle2, HeartPulse, ShieldCheck } from "lucide-react";
import { AuthHealthcareIllustration } from "../illustrations/HealthcareIllustrations.jsx";
import AmbientBackground from "../motion/AmbientBackground.jsx";

export default function AuthShell({ title, subtitle, stepBadge, children, footer }) {
  return (
    <div className="sht-mesh-light relative min-h-[calc(100vh-8rem)] px-4 py-8 sm:py-12">
      <div className="animate-scale-in relative mx-auto grid max-w-5xl overflow-hidden rounded-3xl border border-slate-200/80 bg-white/95 shadow-[0_24px_64px_-16px_rgba(6,13,30,0.18)] backdrop-blur-xl lg:grid-cols-12">
        {/* Left Deep Obsidian 3D Clinical Trust Panel */}
        <div className="sht-mesh-dark relative hidden flex-col justify-between overflow-hidden p-8 text-white lg:col-span-5 lg:flex">
          <AmbientBackground variant="dark" interactive={false} />
          <div className="relative z-10 space-y-6">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#4F46E5] to-[#06B6D4] text-white shadow-md">
                <HeartPulse className="h-5 w-5" />
              </div>
              <div>
                <p className="font-[var(--font-display)] text-sm font-extrabold text-white">
                  Smart Health Triage
                </p>
                <p className="text-[11px] text-cyan-200">Trusted Pre-Consultation Gateway</p>
              </div>
            </div>

            <div>
              <h2 className="text-2xl font-extrabold leading-snug text-white">
                Safer triage intake before every consultation.
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-slate-300">
                Multi-turn EN &amp; Hindi/Hinglish symptom assessment backed by deterministic emergency
                rules and calibrated ML specialist routing.
              </p>
            </div>

            <AuthHealthcareIllustration />
          </div>

          <ul className="relative z-10 mt-6 space-y-2.5 border-t border-white/15 pt-5 text-xs text-slate-200">
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-cyan-300" />
              Independent red-flag emergency safety engine
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-cyan-300" />
              JWT session &amp; bcrypt password security
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-cyan-300" />
              Strict server-side data &amp; RBAC isolation
            </li>
          </ul>
        </div>

        {/* Right Form Panel */}
        <div className="flex flex-col justify-center bg-white p-6 sm:p-10 lg:col-span-7">
          <div className="animate-fade-in-up mx-auto w-full max-w-md">
            <div className="mb-6">
              <div className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#4F46E5]/15 to-[#06B6D4]/20 text-[#4F46E5] lg:hidden">
                <ShieldCheck className="h-5 w-5" />
              </div>
              {stepBadge && (
                <div className="mb-2.5">
                  <span className="inline-flex items-center rounded-full border border-indigo-200/80 bg-gradient-to-r from-indigo-50 to-cyan-50 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wide text-[#4F46E5]">
                    {stepBadge}
                  </span>
                </div>
              )}
              <h1 className="text-2xl font-extrabold tracking-tight text-[#102A43]">{title}</h1>
              {subtitle && <p className="mt-1.5 text-sm leading-relaxed text-[#64748B]">{subtitle}</p>}
            </div>

            {children}

            {footer && (
              <div className="mt-6 border-t border-slate-100 pt-5 text-center text-xs text-[#64748B]">
                {footer}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
