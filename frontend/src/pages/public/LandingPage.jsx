import React, { Suspense, lazy } from "react";
import { useNavigate } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  Bot,
  CheckCircle2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Stethoscope,
} from "lucide-react";
import SceneErrorBoundary from "../../components/motion/SceneErrorBoundary.jsx";
import { useAuth } from "../../context/AuthContext.jsx";

const LazyHealth4DBackground = lazy(() => import("../../components/motion/Health4DBackground.jsx"));
const LazyResolutesHero3D = lazy(() => import("../../components/motion/ResolutesHero3D.jsx"));

export default function LandingPage() {
  const navigate = useNavigate();
  const { loginAsPreviewRole, allowPreviewMode } = useAuth();
  const isTest = import.meta.env.MODE === "test";

  const handleQuickDemo = (role) => {
    loginAsPreviewRole(role);
    navigate(`/${role.toLowerCase()}/dashboard`);
  };

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-[#050b1a] text-white">
      <section
        aria-label="3D Smart Hospital Stage"
        className="relative flex min-h-screen w-full flex-col justify-between pt-20 pb-5"
      >
        {!isTest && (
          <>
            {/* Base 4D Cosmic Health Constellation, Moving Stars, DNA & ECG Heartbeat Layer */}
            <div className="pointer-events-none absolute inset-0 z-0">
              <SceneErrorBoundary>
                <Suspense fallback={null}>
                  <LazyHealth4DBackground />
                </Suspense>
              </SceneErrorBoundary>
            </div>

            {/* Clean Foreground 3D Colorful DNA + Subtle Cosmic Universe Layer */}
            <div className="pointer-events-none absolute inset-0 z-10">
              <SceneErrorBoundary>
                <Suspense fallback={null}>
                  <LazyResolutesHero3D />
                </Suspense>
              </SceneErrorBoundary>
            </div>
          </>
        )}

        {/* Main Hero Content matching the clinical intake showcase */}
        <div className="relative z-20 mx-auto my-auto grid w-full max-w-7xl items-center gap-10 px-4 py-6 sm:px-6 lg:grid-cols-12 lg:gap-12">
          {/* Left Hero Copy */}
          <div className="lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/30 bg-[#060E21]/70 px-3.5 py-1.5 text-xs font-semibold text-cyan-200 backdrop-blur-md">
              <Activity className="h-3.5 w-3.5 text-[#38BDF8]" />
              <span>Safety-First Conversational AI · MERN + FastAPI ML</span>
            </div>

            <h1 className="mt-5 font-[var(--font-display)] text-4xl font-extrabold leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-[3.4rem]">
              Your Health,{" "}
              <span className="sht-text-gradient animate-gradient-flow">Smarter Decisions.</span>
            </h1>

            <p className="mt-4 max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
              Describe symptoms naturally in English or Hindi/Hinglish. Smart Health Triage
              conducts structured multi-turn pre-consultation intake, runs independent emergency
              safety screening, and guides you to verified specialists with transparent ML insights.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={() => navigate("/register")}
                className="sht-btn-sheen inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#0D9488] via-[#06B6D4] to-[#2563EB] px-5 py-3 text-sm font-bold text-white shadow-[0_10px_28px_-6px_rgba(6,182,212,0.6)] transition hover:brightness-110"
              >
                <span>Start Patient Registration</span>
                <ArrowRight className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => navigate("/about")}
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] px-5 py-3 text-sm font-semibold text-slate-100 backdrop-blur-md transition hover:border-cyan-400/40 hover:bg-white/[0.12]"
              >
                Explore Architecture
              </button>
            </div>
          </div>

          {/* Right Column: AI Clinical Intake Glassmorphic Preview Card */}
          <div className="relative lg:col-span-6">
            <div className="mb-2.5 flex justify-end">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-400/30 bg-[#0A142D]/85 px-3 py-1 text-[11px] font-semibold text-slate-200 shadow-lg backdrop-blur-md">
                <Sparkles className="h-3 w-3 text-cyan-300" />
                Calibrated ML · <strong className="text-cyan-300">99.1% Top-3</strong>
              </span>
            </div>

            <div className="sht-glass-dark sht-border-glow relative rounded-3xl p-5 sm:p-6">
              {/* Card Header */}
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#2563EB] to-[#06B6D4] text-white shadow-[0_6px_18px_-4px_rgba(6,182,212,0.55)]">
                    <Bot className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-white">AI Clinical Intake</p>
                    <p className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-300">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_#34d399]" />
                      Safety Engine Screening Active
                    </p>
                  </div>
                </div>
                <span className="rounded-lg border border-cyan-400/25 bg-cyan-500/10 px-2.5 py-1 text-[10px] font-bold tracking-wider text-cyan-200">
                  EN + HINGLISH
                </span>
              </div>

              {/* Sample Patient Symptom Bubble */}
              <div className="mt-4 flex justify-end">
                <div className="max-w-[90%] rounded-2xl rounded-tr-sm bg-gradient-to-r from-[#2563EB] to-[#06B6D4] px-4 py-2.5 text-xs font-medium text-white shadow-md sm:text-sm">
                  &ldquo;Mujhe 4 din se dry cough aur mild chest tightness ho rahi hai.&rdquo;
                </div>
              </div>

              {/* Red-Flag Screening Box */}
              <div className="mt-3.5 rounded-2xl border border-white/10 bg-white/[0.06] p-3.5 backdrop-blur-md">
                <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-cyan-300">
                  <ShieldCheck className="h-3.5 w-3.5 text-cyan-300" />
                  RED-FLAG CHECK COMPLETE · SEVERITY 6/10
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-200">
                  Collected 4 symptoms. Mapping pattern with calibrated BernoulliNB classifier...
                </p>
              </div>

              {/* ML Pattern Confidence Box */}
              <div className="mt-3.5 rounded-2xl border border-white/10 bg-[#050B1C]/80 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-200">
                    ML Pattern Confidence (Informational)
                  </span>
                  <span className="rounded-md border border-emerald-400/30 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                    Non-Diagnostic
                  </span>
                </div>

                {/* Animated ECG Waveform */}
                <div className="my-3 flex items-center justify-center">
                  <svg
                    viewBox="0 0 320 38"
                    className="h-9 w-full"
                    fill="none"
                    aria-hidden="true"
                  >
                    <defs>
                      <linearGradient id="landingEcgGrad" x1="0" y1="0" x2="320" y2="0">
                        <stop offset="0%" stopColor="#6366F1" />
                        <stop offset="50%" stopColor="#38BDF8" />
                        <stop offset="100%" stopColor="#2DD4BF" />
                      </linearGradient>
                    </defs>
                    <path
                      d="M0 20 H65 L74 20 L80 12 L86 28 L93 5 L100 33 L106 20 H195 L204 20 L210 12 L216 28 L223 5 L230 33 L236 20 H320"
                      stroke="url(#landingEcgGrad)"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>

                <div className="grid grid-cols-3 gap-2 border-t border-white/10 pt-3 text-center">
                  <div>
                    <p className="text-[10px] text-slate-400">Urgency Tier</p>
                    <p className="mt-0.5 text-xs font-extrabold text-amber-400">URGENT</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-400">Recommended</p>
                    <p className="mt-0.5 text-xs font-bold text-white">Pulmonologist</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-400">Fallback</p>
                    <p className="mt-0.5 text-xs font-bold text-cyan-300">Gen. Physician</p>
                  </div>
                </div>
              </div>

              {/* Verified Specialist Sync Floating Pill */}
              <div className="mt-3.5 flex items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white/95 px-4 py-2.5 text-[#102A43] shadow-lg">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#4F46E5] to-[#06B6D4] text-white">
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
        </div>

        {/* Bottom Glass Disclaimer & Quick Demo Dock */}
        <div className="relative z-20 mx-auto flex w-[calc(100%-2rem)] max-w-7xl flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#060B18]/75 px-4 py-2.5 text-[11px] text-slate-300 backdrop-blur-xl">
          <p className="flex items-center gap-2 text-slate-200">
            <ShieldAlert className="h-4 w-4 shrink-0 text-cyan-300" />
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
                onClick={() => handleQuickDemo("PATIENT")}
                className="rounded-lg bg-gradient-to-r from-[#2563EB] to-[#06B6D4] px-2.5 py-1 text-[11px] font-bold text-white transition hover:brightness-110"
              >
                Preview Patient Portal
              </button>
              <button
                type="button"
                onClick={() => handleQuickDemo("DOCTOR")}
                className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-slate-200 transition hover:bg-white/15 hover:text-white"
              >
                Doctor
              </button>
              <button
                type="button"
                onClick={() => handleQuickDemo("ADMIN")}
                className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-slate-200 transition hover:bg-white/15 hover:text-white"
              >
                Admin
              </button>
              <button
                type="button"
                onClick={() => navigate("/login")}
                className="ml-1 text-[11px] font-semibold text-cyan-300 transition hover:text-white hover:underline"
              >
                Sign In →
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
