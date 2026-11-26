import React from "react";
import { CheckCircle2, HeartPulse, ShieldCheck } from "lucide-react";
import { AuthHealthcareIllustration } from "../illustrations/HealthcareIllustrations.jsx";

export default function AuthShell({ title, subtitle, stepBadge, children, footer }) {
  return (
            <div className="min-h-[calc(100vh-8rem)] bg-[#F5F8FC] px-4 py-8 sm:py-12">
              <div className="mx-auto grid max-w-5xl overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-[0_20px_50px_-14px_rgba(16,42,67,0.12)] lg:grid-cols-12">
                {/* Left Clinical Trust Panel */}
                <div className="hidden flex-col justify-between bg-gradient-to-br from-[#102A43] via-[#133B5C] to-[#0D9488] p-8 text-white lg:col-span-5 lg:flex">
                  <div className="space-y-6">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 text-teal-300 backdrop-blur-xs">
                        <HeartPulse className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="text-sm font-extrabold text-white">Smart Health Triage</p>
                        <p className="text-[11px] text-sky-200">Trusted Pre-Consultation Gateway</p>
                      </div>
                    </div>

                    <div>
                      <h2 className="text-2xl font-extrabold leading-snug text-white">
                        Safer triage intake before every consultation.
                      </h2>
                      <p className="mt-2 text-xs leading-relaxed text-slate-200">
                        Multi-turn EN &amp; Hindi/Hinglish symptom assessment backed by deterministic emergency
                        rules and calibrated ML specialist routing.
                      </p>
                    </div>

                    <AuthHealthcareIllustration />
                  </div>

                  <ul className="mt-6 space-y-2.5 border-t border-white/15 pt-5 text-xs text-slate-200">
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-300" />
                      Independent red-flag emergency safety engine
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-300" />
                      JWT session &amp; bcrypt password security
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-300" />
                      Strict server-side data &amp; RBAC isolation
                    </li>
                  </ul>
                </div>

                  {/* Right Form Panel */}
                  <div className="flex flex-col justify-center bg-white p-6 sm:p-10 lg:col-span-7">
                    <div className="mx-auto w-full max-w-md animate-fade-in-up">
                      <div className="mb-6">
                        <div className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#E0F2FE] text-[#2563EB] lg:hidden">
                          <ShieldCheck className="h-5 w-5" />
                        </div>
                        {stepBadge && (
                          <div className="mb-2.5">
                            <span className="inline-flex items-center rounded-full border border-sky-200 bg-[#E0F2FE] px-3 py-0.5 text-[11px] font-bold uppercase tracking-wide text-[#2563EB]">
                              {stepBadge}
                            </span>
                          </div>
                        )}
                        <h1 className="text-2xl font-extrabold tracking-tight text-[#102A43]">{title}</h1>
                        {subtitle && <p className="mt-1.5 text-sm leading-relaxed text-[#64748B]">{subtitle}</p>}
                      </div>

                      {children}

                      {footer && <div className="mt-6 border-t border-slate-100 pt-5 text-center text-xs text-[#64748B]">{footer}</div>}
                    </div>
                  </div>
                </div>
              </div>
              );
}
