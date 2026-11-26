import React from "react";
import { useNavigate } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  CalendarCheck,
  CheckCircle2,
  Cpu,
  FileSearch,
  Languages,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  UserCheck,
} from "lucide-react";
import { HeroClinicalIllustration } from "../../components/illustrations/HealthcareIllustrations.jsx";
import AnimatedNumber from "../../components/motion/AnimatedNumber.jsx";
import DashboardBackdrop from "../../components/motion/DashboardBackdrop.jsx";
import ScrollReveal from "../../components/motion/ScrollReveal.jsx";
import TiltCard3D from "../../components/motion/TiltCard3D.jsx";
import Button from "../../components/ui/Button.jsx";
import { DisclaimerBanner } from "../../components/ui/StateFeedback.jsx";
import { useAuth } from "../../context/AuthContext.jsx";

const PLATFORM_METRICS = [
  { value: "60", label: "Curated Conditions", sub: "Deduplicated clinical cohort", glow: "indigo" },
  { value: "179", label: "Canonical Symptoms", sub: "Mapped EN & Hinglish lexicon", glow: "cyan" },
  { value: "98.0%", label: "Specialist Match Rate", sub: "12 specializations + GP fallback", glow: "teal" },
  { value: "24/7", label: "Safety Guardrails", sub: "Independent red-flag rules", glow: "violet" },
];

const FEATURES = [
  {
    icon: Languages,
    tone: "bg-gradient-to-br from-[#4F46E5] to-[#06B6D4] text-white",
    glow: "cyan",
    title: "Multi-Turn English & Hindi/Hinglish Triage",
    desc: "Asks one targeted follow-up question at a time to capture onset, duration, severity, and medical history before generating guidance.",
  },
  {
    icon: ShieldAlert,
    tone: "bg-gradient-to-br from-[#DC2626] to-[#F97316] text-white",
    glow: "violet",
    title: "Independent Emergency Safety Engine",
    desc: "Deterministic red-flag rules screen every message independently of the LLM so chest pain, stroke signs, or severe dyspnea immediately escalate.",
  },
  {
    icon: Cpu,
    tone: "bg-gradient-to-br from-[#0D9488] to-[#06B6D4] text-white",
    glow: "teal",
    title: "Calibrated ML & Uncertainty Analysis",
    desc: "Python FastAPI BernoulliNB classifier computes calibrated Top-K probabilities, local log-odds explanations, and Shannon entropy uncertainty.",
  },
  {
    icon: Stethoscope,
    tone: "bg-gradient-to-br from-[#2563EB] to-[#4F46E5] text-white",
    glow: "indigo",
    title: "Specialist Routing & Booking",
    desc: "Matches symptom patterns across 12+ medical specializations with a General Physician fallback and conflict-locked clinic appointments.",
  },
  {
    icon: FileSearch,
    tone: "bg-gradient-to-br from-[#F59E0B] to-[#EA580C] text-white",
    glow: "cyan",
    title: "Medical Report OCR Assistance",
    desc: "Supports PDF and image lab extraction with mandatory patient verification before clinicians rely on uploaded values.",
  },
  {
    icon: CalendarCheck,
    tone: "bg-gradient-to-br from-[#06B6D4] to-[#0D9488] text-white",
    glow: "teal",
    title: "Doctor-Verified Clinical Handoff",
    desc: "Produces concise, clearly AI-labelled pre-consultation summaries that assigned doctors inspect, edit, and verify during visits.",
  },
];

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Describe Your Symptoms",
    desc: "Start an intake in plain English or Hindi/Hinglish. No complex medical terminology required.",
  },
  {
    step: "02",
    title: "Safety & Structured Intake",
    desc: "Our independent Emergency Safety Engine checks every reply while gathering duration, severity (1–10), and history.",
  },
  {
    step: "03",
    title: "ML Pattern & Uncertainty Check",
    desc: "FastAPI returns ranked candidate patterns, local symptom drivers, OOD guardrails, and an urgency tier.",
  },
  {
    step: "04",
    title: "Book Verified Specialist",
    desc: "Reserve an open clinic slot with zero double-booking and attach your AI handoff summary + lab reports.",
  },
];

export default function LandingPage() {
  const navigate = useNavigate();
  const { loginAsPreviewRole, allowPreviewMode } = useAuth();

  const handleQuickDemo = (role) => {
    loginAsPreviewRole(role);
    navigate(`/${role.toLowerCase()}/dashboard`);
  };

  return (
    <div className="relative bg-[#040916] text-white">
      {/* Cinematic Resolutes-Style Obsidian 3D Hero Section */}
      <section className="relative overflow-hidden border-b border-white/10 text-white">
        <DashboardBackdrop role="HERO" enabled fixed={false} />
        <div className="relative z-10 mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <div className="animate-fade-in-up space-y-6 lg:col-span-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/35 bg-white/10 px-3.5 py-1.5 text-xs font-bold text-cyan-200 backdrop-blur-md">
                <Activity className="h-3.5 w-3.5 text-[#06B6D4]" />
                <span>Safety-First Conversational AI · MERN + FastAPI ML</span>
              </div>

              <h1 className="text-4xl font-extrabold leading-[1.06] tracking-tight text-white sm:text-5xl lg:text-[58px]">
                Your Health,{" "}
                <span className="sht-text-gradient animate-gradient-flow">
                  Smarter Decisions.
                </span>
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg">
                Describe symptoms naturally in English or Hindi/Hinglish. Smart Health Triage
                conducts structured multi-turn pre-consultation intake, runs independent emergency
                safety screening, and guides you to verified specialists with transparent ML
                insights.
              </p>

              <div className="flex flex-wrap items-center gap-3.5 pt-1">
                <Button size="lg" variant="primary" onClick={() => navigate("/register")}>
                  Start Patient Registration
                  <ArrowRight className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  size="lg"
                  className="!border-white/25 !bg-white/10 !text-white hover:!border-cyan-300/60 hover:!bg-white/18"
                  onClick={() => navigate("/about")}
                >
                  Explore Architecture
                </Button>
              </div>

              {allowPreviewMode && (
                <div className="sht-glass-dark rounded-2xl p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-cyan-200">
                      Interactive UI Portal Preview (Mock Data)
                    </p>
                    <button
                      type="button"
                      onClick={() => navigate("/login")}
                      className="text-xs font-semibold text-cyan-300 transition hover:text-white hover:underline"
                    >
                      Or use Seeded JWT Login →
                    </button>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button size="sm" variant="secondary" onClick={() => handleQuickDemo("PATIENT")}>
                      Preview Patient Portal
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="!border-white/20 !bg-white/10 !text-white hover:!bg-white/20"
                      onClick={() => handleQuickDemo("DOCTOR")}
                    >
                      Preview Doctor Portal
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="!border-white/20 !bg-white/10 !text-white hover:!bg-white/20"
                      onClick={() => handleQuickDemo("ADMIN")}
                    >
                      Preview Admin Portal
                    </Button>
                  </div>
                </div>
              )}
            </div>

            <div className="animate-fade-in lg:col-span-6">
              <HeroClinicalIllustration />
            </div>
          </div>
        </div>
      </section>

      {/* Clinical Disclaimer + 3D Obsidian Platform Metrics */}
      <section className="mx-auto max-w-7xl px-4 pt-10 sm:px-6 lg:px-8">
        <ScrollReveal>
          <DisclaimerBanner />
        </ScrollReveal>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {PLATFORM_METRICS.map((item, idx) => (
            <ScrollReveal key={item.label} delay={idx * 70}>
              <TiltCard3D
                intensity={7}
                glow={item.glow}
                className="sht-glass-dark rounded-2xl p-5 text-center hover:border-cyan-400/45 sm:text-left"
              >
                <div className="relative z-20">
                  <p className="font-[var(--font-display)] text-3xl font-extrabold tabular-nums sht-text-gradient">
                    <AnimatedNumber value={item.value} />
                  </p>
                  <p className="mt-1 text-sm font-bold text-white">{item.label}</p>
                  <p className="mt-0.5 text-xs text-slate-300">{item.sub}</p>
                </div>
              </TiltCard3D>
            </ScrollReveal>
          ))}
        </div>
      </section>

      {/* 3D Interactive Features Grid */}
      <section id="features" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <ScrollReveal>
          <div className="mx-auto max-w-2xl text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/30 bg-cyan-500/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-cyan-300">
              <Sparkles className="h-3.5 w-3.5" />
              Core Capabilities
            </span>
            <h2 className="mt-3 text-3xl font-extrabold text-white">
              Clinical-Grade Pre-Triage Architecture
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              Engineered with defense-in-depth safety checks, calibrated probability outputs, and
              explicit uncertainty flags—never black-box diagnoses.
            </p>
          </div>
        </ScrollReveal>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, tone, glow, title, desc }, idx) => (
            <ScrollReveal key={title} delay={(idx % 3) * 80}>
              <TiltCard3D
                intensity={7}
                glow={glow}
                className="sht-glass-dark h-full rounded-2xl p-6 hover:border-cyan-400/40"
              >
                <div className="relative z-20">
                  <div className={`mb-4 inline-flex rounded-xl p-3 shadow-md ${tone}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-base font-bold text-white">{title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-300">{desc}</p>
                </div>
              </TiltCard3D>
            </ScrollReveal>
          ))}
        </div>
      </section>

      {/* How It Works — Connected 3D Pipeline */}
      <section
        id="how-it-works"
        className="relative border-y border-white/10 bg-[#060E21]/75 py-16 backdrop-blur-md"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <ScrollReveal>
            <div className="mx-auto max-w-2xl text-center">
              <span className="inline-flex rounded-full border border-indigo-400/30 bg-indigo-500/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-indigo-300">
                Patient Workflow
              </span>
              <h2 className="mt-3 text-3xl font-extrabold text-white">
                How Smart Health Triage Works
              </h2>
              <p className="mt-2 text-sm text-slate-300">
                Four guided stages from natural-language symptom intake to verified doctor booking.
              </p>
            </div>
          </ScrollReveal>

          <div className="relative mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-11 left-12 right-12 hidden h-[2px] bg-gradient-to-r from-[#4F46E5]/50 via-[#06B6D4]/70 to-[#0D9488]/50 lg:block"
            />
            {WORKFLOW_STEPS.map((item, idx) => (
              <ScrollReveal key={item.step} delay={idx * 80}>
                <TiltCard3D
                  intensity={6}
                  glow="indigo"
                  className="sht-glass-dark relative h-full rounded-2xl p-6 hover:border-cyan-400/45"
                >
                  <div className="relative z-20">
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#4F46E5] via-[#2563EB] to-[#06B6D4] font-[var(--font-mono)] text-xs font-extrabold text-white shadow-[0_6px_18px_-4px_rgba(6,182,212,0.6)]">
                      {item.step}
                    </span>
                    <h3 className="mt-4 text-base font-bold text-white">{item.title}</h3>
                    <p className="mt-2 text-xs leading-relaxed text-slate-300">{item.desc}</p>
                  </div>
                </TiltCard3D>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>

      {/* AI Health Assessment & Benefits + Futuristic CTA */}
      <section className="mx-auto max-w-7xl space-y-12 px-4 py-16 sm:px-6 lg:px-8">
        <ScrollReveal>
          <div className="sht-glass-dark grid items-center gap-8 rounded-3xl p-6 sm:p-10 lg:grid-cols-2">
            <div className="space-y-4">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-400/35 bg-indigo-500/15 px-3 py-1 text-xs font-bold text-indigo-200">
                <Sparkles className="h-3.5 w-3.5 text-[#06B6D4]" />
                Transparent AI &amp; ML Decision Support
              </span>
              <h2 className="text-2xl font-extrabold text-white sm:text-3xl">
                Calibrated ML Predictions With Honest Uncertainty Reporting
              </h2>
              <p className="text-sm leading-relaxed text-slate-300">
                Instead of hiding behind overconfident single labels, our FastAPI ML engine reports
                Top-K calibrated probabilities alongside Shannon entropy confidence tiers, local
                log-odds symptom contributions, and Out-of-Distribution (OOD) alerts—defaulting
                safely to a General Physician whenever symptom information is insufficient.
              </p>
              <ul className="space-y-2 text-xs text-slate-200">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  Monotonic urgency escalation: SELF_CARE &lt; ROUTINE &lt; URGENT &lt; EMERGENCY
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  Offline resilience: Never fabricates predictions if ML service is unreachable
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  Curated on 56,762 leak-free symptom vectors (StratifiedGroupKFold verified)
                </li>
              </ul>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <TiltCard3D
                intensity={6}
                glow="teal"
                className="rounded-2xl border border-white/15 bg-white/8 p-5 backdrop-blur-md"
              >
                <div className="relative z-20">
                  <div className="mb-2.5 flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#0D9488] to-[#06B6D4] text-white shadow-xs">
                    <UserCheck className="h-4 w-4" />
                  </div>
                  <h3 className="text-sm font-bold text-white">Benefits for Patients</h3>
                  <ul className="mt-2.5 space-y-1.5 text-xs text-slate-300">
                    <li>• Clear next steps in English or Hinglish</li>
                    <li>• Faster specialist discovery &amp; booking</li>
                    <li>• Editable OCR report verification</li>
                  </ul>
                </div>
              </TiltCard3D>
              <TiltCard3D
                intensity={6}
                glow="indigo"
                className="rounded-2xl border border-white/15 bg-white/8 p-5 backdrop-blur-md"
              >
                <div className="relative z-20">
                  <div className="mb-2.5 flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#4F46E5] to-[#2563EB] text-white shadow-xs">
                    <Stethoscope className="h-4 w-4" />
                  </div>
                  <h3 className="text-sm font-bold text-white">Benefits for Clinicians</h3>
                  <ul className="mt-2.5 space-y-1.5 text-xs text-slate-300">
                    <li>• Structured pre-visit symptom handoffs</li>
                    <li>• One-click AI summary verification &amp; edits</li>
                    <li>• Conflict-free clinic schedule controls</li>
                  </ul>
                </div>
              </TiltCard3D>
            </div>
          </div>
        </ScrollReveal>

        {/* Trust & Privacy Futuristic Banner */}
        <ScrollReveal variant="scale-in">
          <div className="sht-mesh-dark relative overflow-hidden rounded-3xl border border-cyan-400/20 p-8 text-white shadow-[0_24px_60px_-14px_rgba(2,6,23,0.75)] sm:p-12">
            <div className="relative z-10 flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-center">
              <div className="max-w-2xl space-y-3">
                <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/30 bg-white/10 px-3 py-1 text-xs font-semibold text-cyan-200 backdrop-blur-sm">
                  <Lock className="h-3.5 w-3.5" />
                  Trust, Security &amp; Patient Privacy First
                </div>
                <h2 className="text-2xl font-extrabold text-white sm:text-3xl">
                  Protected by JWT Authentication, RBAC &amp; Server-Side Isolation
                </h2>
                <p className="text-sm leading-relaxed text-slate-300">
                  All AI credentials, JWT refresh families, bcrypt password hashes, and authorized
                  doctor-patient session mappings remain strictly behind Express RBAC guards.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Button size="lg" variant="primary" onClick={() => navigate("/register")}>
                  Create Free Account
                  <ArrowRight className="h-4 w-4" />
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  className="!border-white/30 !bg-white/10 !text-white hover:!bg-white/20"
                  onClick={() => navigate("/login")}
                >
                  <ShieldCheck className="h-4 w-4" />
                  Sign In
                </Button>
              </div>
            </div>
          </div>
        </ScrollReveal>
      </section>
    </div>
  );
}
