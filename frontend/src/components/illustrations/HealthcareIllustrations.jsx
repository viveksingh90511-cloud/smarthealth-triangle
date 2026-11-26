import React from "react";
import { Activity, Bot, CheckCircle2, Cpu, Lock, ShieldCheck, Sparkles, Stethoscope } from "lucide-react";
import TiltCard3D from "../motion/TiltCard3D.jsx";

export function HeroClinicalIllustration() {
  return (
    <div className="relative mx-auto w-full max-w-lg select-none" aria-hidden="true">
      {/* 4D ambient aura */}
      <div className="animate-orb-drift pointer-events-none absolute -top-10 -right-8 h-60 w-60 rounded-full bg-[#06B6D4]/25 blur-3xl" />
      <div className="animate-orb-drift pointer-events-none absolute -bottom-10 -left-8 h-60 w-60 rounded-full bg-[#4F46E5]/30 blur-3xl" />

      {/* Top-right floating 3D ML badge */}
      <div className="animate-float-slow relative z-30 -mb-4 ml-auto mr-3 flex w-fit items-center gap-2 rounded-2xl border border-cyan-400/30 bg-[#0B1730]/90 px-3.5 py-2 text-xs text-white shadow-[0_14px_34px_-8px_rgba(6,182,212,0.45)] backdrop-blur-md">
        <Cpu className="h-3.5 w-3.5 text-[#06B6D4]" />
        <span className="font-semibold">Calibrated ML ·</span>
        <span className="font-[var(--font-mono)] font-bold text-teal-300">99.1% Top-3</span>
      </div>

      {/* Main 3D Glass Clinical Telemetry Console */}
      <TiltCard3D
        intensity={7}
        glow="cyan"
        className="sht-glass-dark rounded-3xl p-5"
      >
        <div className="relative z-20">
          {/* Top Window Header */}
          <div className="flex items-center justify-between border-b border-white/10 pb-3.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#4F46E5] to-[#06B6D4] text-white shadow-[0_6px_16px_-4px_rgba(6,182,212,0.6)]">
                <Bot className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs font-bold text-white">AI Clinical Intake</p>
                <p className="flex items-center gap-1.5 text-[11px] font-medium text-teal-300">
                  <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
                  Safety Engine Screening Active
                </p>
              </div>
            </div>
            <span className="rounded-full border border-cyan-400/25 bg-cyan-500/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-cyan-200">
              EN + Hinglish
            </span>
          </div>

          {/* Simulated Clinical Exchange */}
          <div className="mt-4 space-y-3">
            <div className="ml-auto max-w-[85%] rounded-2xl rounded-tr-sm bg-gradient-to-r from-[#4F46E5] via-[#2563EB] to-[#06B6D4] px-3.5 py-2.5 text-xs text-white shadow-md">
              &ldquo;Mujhe 4 din se dry cough aur mild chest tightness ho rahi hai.&rdquo;
            </div>
            <div className="max-w-[92%] rounded-2xl rounded-tl-sm border border-white/12 bg-white/8 px-3.5 py-2.5 text-xs text-slate-200 backdrop-blur-sm">
              <div className="mb-1 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-cyan-300">
                <ShieldCheck className="h-3.5 w-3.5" />
                Red-Flag Check Complete · Severity 6/10
              </div>
              Collected 4 symptoms. Mapping pattern with calibrated BernoulliNB classifier...
            </div>
          </div>

          {/* Animated ECG & Urgency Telemetry Strip */}
          <div className="mt-4 rounded-2xl border border-white/10 bg-[#060D1E]/90 p-3.5 text-white">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-medium text-sky-200">ML Pattern Confidence (Informational)</span>
              <span className="rounded-md border border-teal-400/25 bg-teal-400/10 px-2 py-0.5 font-semibold text-teal-300">
                Non-Diagnostic
              </span>
            </div>
            <svg viewBox="0 0 320 44" className="mt-2 h-9 w-full overflow-visible">
              <defs>
                <linearGradient id="pulseStroke" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#818CF8" />
                  <stop offset="50%" stopColor="#06B6D4" />
                  <stop offset="100%" stopColor="#2DD4BF" />
                </linearGradient>
              </defs>
              <path
                d="M0 24 L56 24 L68 24 L76 11 L86 38 L98 4 L110 34 L118 24 L172 24 L184 24 L192 14 L201 34 L211 9 L222 33 L230 24 L320 24"
                fill="none"
                stroke="rgba(56, 189, 248, 0.22)"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M0 24 L56 24 L68 24 L76 11 L86 38 L98 4 L110 34 L118 24 L172 24 L184 24 L192 14 L201 34 L211 9 L222 33 L230 24 L320 24"
                fill="none"
                stroke="url(#pulseStroke)"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="animate-ecg-draw"
              />
            </svg>
            <div className="mt-1 grid grid-cols-3 gap-2 border-t border-white/10 pt-2.5 text-center">
              <div>
                <p className="text-[10px] text-slate-400">Urgency Tier</p>
                <p className="text-xs font-bold text-amber-300">URGENT</p>
              </div>
              <div>
                <p className="text-[10px] text-slate-400">Recommended</p>
                <p className="text-xs font-bold text-white">Pulmonologist</p>
              </div>
              <div>
                <p className="text-[10px] text-slate-400">Fallback</p>
                <p className="text-xs font-bold text-teal-300">Gen. Physician</p>
              </div>
            </div>
          </div>
        </div>
      </TiltCard3D>

      {/* Floating Bottom-Left Specialist Pill */}
      <div
        className="animate-float-slow relative z-30 -mt-4 ml-4 inline-flex items-center gap-2.5 rounded-2xl border border-slate-200/90 bg-white/95 px-4 py-2.5 shadow-[0_16px_38px_-10px_rgba(6,13,30,0.35)] backdrop-blur-md sm:ml-6"
        style={{ animationDelay: "-2s" }}
      >
        <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#4F46E5] to-[#06B6D4] text-white shadow-xs">
          <Stethoscope className="h-4 w-4" />
        </div>
        <div>
          <p className="text-xs font-bold text-[#102A43]">Verified Specialist Sync</p>
          <p className="text-[11px] text-[#64748B]">Conflict-locked clinic scheduling</p>
        </div>
        <CheckCircle2 className="h-4 w-4 text-[#16A34A]" />
      </div>
    </div>
  );
}

export function AuthHealthcareIllustration() {
  return (
    <div className="space-y-4" aria-hidden="true">
      <div className="rounded-2xl border border-white/15 bg-white/8 p-5 backdrop-blur-md shadow-[0_16px_40px_-14px_rgba(2,6,23,0.5)]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#0D9488] to-[#06B6D4] text-white shadow-sm">
              <Activity className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs font-bold text-white">Safety-First Pre-Triage</p>
              <p className="text-[11px] text-cyan-200">Independent Red-Flag Screening</p>
            </div>
          </div>
          <Sparkles className="h-4 w-4 text-cyan-300" />
        </div>

        <svg viewBox="0 0 280 38" className="mt-4 h-8 w-full">
          <path
            d="M0 20 L48 20 L58 20 L66 10 L75 31 L86 4 L97 29 L104 20 L165 20 L173 12 L182 28 L192 6 L202 27 L210 20 L280 20"
            fill="none"
            stroke="#2DD4BF"
            strokeWidth="2.25"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="animate-ecg-draw"
          />
        </svg>

        <div className="mt-3 grid grid-cols-2 gap-2.5 text-[11px]">
          <div className="rounded-xl border border-white/10 bg-white/8 p-2.5">
            <p className="text-cyan-200">Curated ML Cohort</p>
            <p className="mt-0.5 font-bold text-white">60 Conditions · 179 Symptoms</p>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/8 p-2.5">
            <p className="text-cyan-200">Secure Access</p>
            <p className="mt-0.5 flex items-center gap-1 font-bold text-teal-300">
              <Lock className="h-3 w-3" /> JWT &amp; RBAC Protected
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
