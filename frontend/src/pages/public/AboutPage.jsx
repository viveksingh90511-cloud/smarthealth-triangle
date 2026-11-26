import React from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  CheckCircle2,
  Cpu,
  Database,
  Lock,
  Server,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  UserCheck,
} from "lucide-react";
import AnimatedNumber from "../../components/motion/AnimatedNumber.jsx";
import ScrollReveal from "../../components/motion/ScrollReveal.jsx";
import TiltCard3D from "../../components/motion/TiltCard3D.jsx";
import Button from "../../components/ui/Button.jsx";
import { DisclaimerBanner, PageHeader } from "../../components/ui/StateFeedback.jsx";

const PLATFORM_METRICS = [
  { value: "60", label: "Curated Conditions", sub: "Deduplicated clinical cohort", glow: "indigo" },
  { value: "179", label: "Canonical Symptoms", sub: "Mapped EN & Hinglish lexicon", glow: "cyan" },
  { value: "98.0%", label: "Specialist Match Rate", sub: "12 specializations + GP fallback", glow: "teal" },
  { value: "24/7", label: "Safety Guardrails", sub: "Independent red-flag rules", glow: "violet" },
];

const ARCHITECTURE_LAYERS = [
  {
    icon: Server,
    tone: "bg-gradient-to-br from-[#4F46E5] to-[#2563EB] text-white",
    glow: "indigo",
    title: "1. React + Three.js + Motion Frontend",
    desc: "Responsive role-based portal for Patients, Doctors, and Admins with WebGL 3D visuals. Communicates strictly with Express REST API — never holds AI or DB secrets.",
  },
  {
    icon: Lock,
    tone: "bg-gradient-to-br from-[#0D9488] to-[#06B6D4] text-white",
    glow: "teal",
    title: "2. Node.js + Express Application Gateway",
    desc: "Enforces JWT authentication, bcrypt hashing, RBAC, multi-turn conversation state, independent emergency safety rules, and conflict-locked booking.",
  },
  {
    icon: Cpu,
    tone: "bg-gradient-to-br from-[#06B6D4] to-[#2563EB] text-white",
    glow: "cyan",
    title: "3. Python + FastAPI ML & OCR Microservice",
    desc: "Serves calibrated BernoulliNB_alpha0.1 predictions (60 diseases, 179 symptoms), Shannon entropy uncertainty, local log-odds attributions, and PDF/image OCR.",
  },
  {
    icon: Database,
    tone: "bg-gradient-to-br from-[#0B1730] to-[#4F46E5] text-white",
    glow: "violet",
    title: "4. MongoDB Persistence Layer",
    desc: "Stores Mongoose schemas covering users, clinical profiles, triage sessions, turns, ML results, appointments, consultation notes, and OCR documents.",
  },
];

const GUARDRAILS = [
  "Emergency red-flag rules run independently of LLM output and can never be downgraded.",
  "ML classifier probabilities are explicitly labelled as non-diagnostic pattern indicators.",
  "OCR extracted text always requires explicit patient review and verification before doctor use.",
  "Doctor summaries explicitly flag AI-generated sections for clinician verification.",
];

export default function AboutPage() {
  const navigate = useNavigate();

  return (
    <div className="relative min-h-[calc(100vh-4rem)] overflow-hidden text-white">
      {/* Deep-space motion background is rendered by PublicLayout */}

      <div className="animate-fade-in-up relative z-10 mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
        <PageHeader
          eyebrow="Platform Architecture & Safety"
          title="About Smart Health Triage"
          subtitle="Final-Year B.Tech CSE Capstone Project & Healthcare AI Research Prototype"
          action={
            <Button size="sm" variant="secondary" onClick={() => navigate("/register")}>
              Try Live Assessment
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          }
        />

        <DisclaimerBanner />

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {PLATFORM_METRICS.map((item, idx) => (
            <ScrollReveal key={item.label} delay={idx * 60}>
              <TiltCard3D
                intensity={7}
                glow={item.glow}
                className="rounded-2xl border border-white/12 bg-[#0A1328]/85 p-5 backdrop-blur-xl hover:border-blue-400/45"
              >
                <div className="relative z-20">
                  <p className="font-[var(--font-display)] text-3xl font-extrabold tabular-nums sht-text-gradient">
                    <AnimatedNumber value={item.value} />
                  </p>
                  <p className="mt-1 text-sm font-bold text-white">{item.label}</p>
                  <p className="mt-0.5 text-xs text-slate-400">{item.sub}</p>
                </div>
              </TiltCard3D>
            </ScrollReveal>
          ))}
        </div>

        <ScrollReveal>
          <div className="rounded-3xl border border-white/15 bg-[#0A1328]/88 p-6 backdrop-blur-2xl shadow-[0_24px_60px_-14px_rgba(2,6,23,0.7)] sm:p-7">
            <h2 className="text-lg font-extrabold text-white">Research Objective</h2>
            <p className="mt-1 text-xs font-medium text-cyan-300">
              Smart Health Triage: A MERN-Based Conversational AI System for Symptom Assessment and
              Specialist Recommendation
            </p>
            <div className="mt-4 space-y-3 text-sm leading-relaxed text-slate-200">
              <p>
                Many patients struggle to determine whether symptoms require self-care, a routine
                clinic visit, urgent evaluation, or immediate emergency care—and which medical
                specialist to consult first. Smart Health Triage explores a safe, multi-layered
                architecture combining conversational symptom gathering, deterministic red-flag
                safety checks, and supervised machine learning.
              </p>
              <p className="text-slate-400">
                Unlike single-prompt symptom checkers, our system guides patients through a
                controlled multi-turn state machine, supports English and Hindi/Hinglish
                descriptions, applies conservative urgency escalation, and delivers concise
                AI-labelled handoff summaries to doctors prior to consultation.
              </p>
            </div>
          </div>
        </ScrollReveal>

        <div className="grid gap-4 sm:grid-cols-2">
          {ARCHITECTURE_LAYERS.map(({ icon: Icon, tone, glow, title, desc }, idx) => (
            <ScrollReveal key={title} delay={idx * 70}>
              <TiltCard3D
                intensity={6}
                glow={glow}
                className="sht-glass-dark sht-border-glow h-full rounded-2xl p-6 hover:border-cyan-400/45"
              >
                <div className="relative z-20">
                  <div className={`mb-3.5 inline-flex rounded-xl p-2.5 shadow-sm ${tone}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-sm font-bold text-white">{title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-300">{desc}</p>
                </div>
              </TiltCard3D>
            </ScrollReveal>
          ))}
        </div>

        <ScrollReveal>
          <div className="grid items-center gap-8 rounded-3xl border border-white/15 bg-[#0A1328]/88 p-6 backdrop-blur-2xl sm:p-8 lg:grid-cols-2">
            <div className="space-y-4">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-400/35 bg-indigo-500/15 px-3 py-1 text-xs font-bold text-indigo-200">
                <Sparkles className="h-3.5 w-3.5 text-[#3B82F6]" />
                Transparent AI &amp; ML Decision Support
              </span>
              <h2 className="text-2xl font-extrabold text-white">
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
                className="rounded-2xl border border-white/12 bg-white/[0.04] p-5 backdrop-blur-md"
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
                className="rounded-2xl border border-white/12 bg-white/[0.04] p-5 backdrop-blur-md"
              >
                <div className="relative z-20">
                  <div className="mb-2.5 flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#3B82F6] to-[#4F46E5] text-white shadow-xs">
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

        <ScrollReveal>
          <div className="rounded-3xl border border-white/15 bg-[#0A1328]/88 p-6 backdrop-blur-2xl shadow-[0_24px_60px_-14px_rgba(2,6,23,0.7)] sm:p-7">
            <h2 className="text-lg font-extrabold text-white">Safety &amp; Ethical Guardrails</h2>
            <p className="mt-1 text-xs text-slate-300">
              Hard-enforced invariants across every workflow
            </p>
            <div className="mt-4 grid gap-3.5 text-xs text-slate-200 sm:grid-cols-2">
              {GUARDRAILS.map((rule) => (
                <div
                  key={rule}
                  className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-white/[0.04] p-3.5"
                >
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300" />
                  <span>{rule}</span>
                </div>
              ))}
            </div>
          </div>
        </ScrollReveal>

        <ScrollReveal variant="scale-in">
          <div className="relative overflow-hidden rounded-3xl border border-blue-400/20 bg-gradient-to-br from-[#081229]/95 via-[#0B1736]/95 to-[#060B18]/95 p-8 text-white shadow-[0_24px_60px_-14px_rgba(2,6,23,0.75)] sm:p-10">
            <div className="relative z-10 flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
              <div className="max-w-2xl space-y-3">
                <div className="inline-flex items-center gap-2 rounded-full border border-blue-400/30 bg-white/10 px-3 py-1 text-xs font-semibold text-blue-200">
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
                  className="!border-white/25 !bg-white/10 !text-white hover:!bg-white/20"
                  onClick={() => navigate("/login")}
                >
                  <ShieldCheck className="h-4 w-4" />
                  Sign In
                </Button>
              </div>
            </div>
          </div>
        </ScrollReveal>
      </div>
    </div>
  );
}
