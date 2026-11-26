import React, { Suspense, lazy, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  CalendarCheck,
  Cpu,
  FileSearch,
  Languages,
  ShieldAlert,
  Sparkles,
  Stethoscope,
} from "lucide-react";
import ScrollReveal from "../../components/motion/ScrollReveal.jsx";
import SceneErrorBoundary from "../../components/motion/SceneErrorBoundary.jsx";
import TiltCard3D from "../../components/motion/TiltCard3D.jsx";
import Button from "../../components/ui/Button.jsx";

const LazyHospitalThreeScene = lazy(() => import("../../components/motion/HospitalThreeScene.jsx"));

const FEATURE_CARDS = [
  {
    index: "01",
    badge: "AI TRIAGE",
    icon: Languages,
    tone: "from-[#4F46E5] to-[#06B6D4]",
    glow: "cyan",
    title: "Multi-Turn EN & Hindi/Hinglish Triage",
    desc: "Adaptive clinical intake that asks one focused question at a time to capture onset, duration, severity, and medical history.",
    tags: ["Bilingual NLP", "Follow-up Prompts", "Symptom Memory", "Mobile Ready"],
  },
  {
    index: "02",
    badge: "SAFETY ENGINE",
    icon: ShieldAlert,
    tone: "from-[#DC2626] to-[#F97316]",
    glow: "violet",
    title: "Independent Emergency Safety Engine",
    desc: "Deterministic red-flag clinical rules screen every reply outside the LLM so chest pain, stroke signs, or dyspnea escalate immediately.",
    tags: ["Zero-Hallucination Guard", "Instant Escalation", "Negation Aware", "112 / 108 Alert"],
  },
  {
    index: "03",
    badge: "ML ENGINE",
    icon: Cpu,
    tone: "from-[#0D9488] to-[#06B6D4]",
    glow: "teal",
    title: "Calibrated ML & Uncertainty Analysis",
    desc: "Python FastAPI BernoulliNB classifier computes calibrated Top-K probabilities, local log-odds symptom drivers, and Shannon entropy.",
    tags: ["Top-K Ranked", "Entropy Tiers", "OOD Guardrail", "Non-Diagnostic"],
  },
  {
    index: "04",
    badge: "ROUTING",
    icon: Stethoscope,
    tone: "from-[#2563EB] to-[#4F46E5]",
    glow: "indigo",
    title: "Specialist Routing & Conflict-Locked Booking",
    desc: "Matches patterns across 12+ medical specializations with a General Physician fallback and real-time slot reservation.",
    tags: ["12+ Specialties", "GP Fallback", "Slot Locking", "Instant Booking"],
  },
  {
    index: "05",
    badge: "LAB OCR",
    icon: FileSearch,
    tone: "from-[#F59E0B] to-[#EA580C]",
    glow: "cyan",
    title: "Medical Report OCR Assistance",
    desc: "Extracts structured CBC, LFT, KFT, and Lipid values from PDFs and images with mandatory patient verification before ML use.",
    tags: ["PyMuPDF + OCR", "Editable Table", "Patient Verify", "Trend Notes"],
  },
  {
    index: "06",
    badge: "HANDOFF",
    icon: CalendarCheck,
    tone: "from-[#06B6D4] to-[#0D9488]",
    glow: "teal",
    title: "Doctor-Verified Clinical Handoff",
    desc: "Delivers concise AI-labelled pre-consultation summaries that assigned clinicians review, edit, and annotate during appointments.",
    tags: ["AI-Labelled Summary", "Doctor Review", "Clinical Notes", "RBAC Scoped"],
  },
];

export default function FeaturesPage() {
  const navigate = useNavigate();
  const isTest = import.meta.env.MODE === "test";
  const reduceMotion = useReducedMotion() || isTest;
  const [activeIdx, setActiveIdx] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused || reduceMotion) return undefined;
    const timer = window.setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % FEATURE_CARDS.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [paused, reduceMotion]);

  const active = FEATURE_CARDS[activeIdx];
  const ActiveIcon = active.icon;

  return (
    <div className="relative min-h-[calc(100vh-4rem)] overflow-hidden text-white">
      <div className="mx-auto max-w-7xl space-y-16 px-5 py-12 sm:px-8 lg:py-16">
        {/* Resolutes-inspired Split Showcase: Stacked Moving Feature Deck + Rotating 3D DNA/Stethoscope */}
        <section className="grid items-center gap-10 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.3em] text-blue-400">
                Core Capabilities
              </p>
              <h1 className="mt-2 font-[var(--font-display)] text-4xl font-extrabold tracking-tight text-white sm:text-5xl">
                Clinical Features
              </h1>
            </div>

            {/* Interactive Moving Stacked Deck */}
            <div
              className="relative pt-1 pb-6"
              onMouseEnter={() => setPaused(true)}
              onMouseLeave={() => setPaused(false)}
            >
              {/* Layered cards underneath for 3D stack depth */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-4 top-6 bottom-2 rounded-3xl border border-indigo-400/20 bg-gradient-to-r from-[#1E1B4B]/70 to-[#0F172A]/70 opacity-75"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-8 top-9 bottom-0 rounded-3xl border border-cyan-400/20 bg-gradient-to-r from-[#083344]/60 to-[#0F172A]/60 opacity-55"
              />

              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={active.index}
                  initial={reduceMotion ? false : { opacity: 0, y: 14, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={reduceMotion ? undefined : { opacity: 0, y: -10, scale: 0.98 }}
                  transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                  className="relative z-10 overflow-hidden rounded-3xl border border-white/15 bg-[#0B1224]/92 p-6 shadow-[0_28px_70px_-16px_rgba(2,6,23,0.85)] backdrop-blur-2xl sm:p-8"
                >
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div
                        className={`flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br ${active.tone} text-white shadow-lg`}
                      >
                        <ActiveIcon className="h-5 w-5" />
                      </div>
                      <span className="font-[var(--font-mono)] text-xs font-extrabold tracking-widest text-cyan-300">
                        {active.index} / 06
                      </span>
                    </div>
                    <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-300">
                      {active.badge}
                    </span>
                  </div>

                  <h2 className="mt-5 text-2xl font-extrabold text-white">{active.title}</h2>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-300">{active.desc}</p>

                  <div className="mt-5 flex flex-wrap gap-2">
                    {active.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-lg border border-white/12 bg-white/[0.04] px-3 py-1 text-xs font-medium text-slate-200"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Deck Navigation Controls */}
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                {FEATURE_CARDS.map((card, i) => (
                  <button
                    key={card.index}
                    type="button"
                    aria-label={`Select feature ${card.index}`}
                    onClick={() => setActiveIdx(i)}
                    className={`h-2 rounded-full transition-all duration-300 ${i === activeIdx
                        ? "w-8 bg-gradient-to-r from-[#3B82F6] to-[#06B6D4]"
                        : "w-2 bg-white/25 hover:bg-white/50"
                      }`}
                  />
                ))}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Previous feature"
                  onClick={() =>
                    setActiveIdx((prev) => (prev - 1 + FEATURE_CARDS.length) % FEATURE_CARDS.length)
                  }
                  className="rounded-xl border border-white/15 bg-white/5 p-2 text-slate-200 transition hover:border-cyan-400/50 hover:bg-white/15"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="Next feature"
                  onClick={() => setActiveIdx((prev) => (prev + 1) % FEATURE_CARDS.length)}
                  className="rounded-xl border border-white/15 bg-white/5 p-2 text-slate-200 transition hover:border-cyan-400/50 hover:bg-white/15"
                >
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Right Live Interactive 3D DNA + Stethoscope Scene */}
          <div className="relative h-[320px] sm:h-[380px] lg:col-span-5 lg:h-[440px]">
            {!isTest && (
              <SceneErrorBoundary>
                <Suspense fallback={null}>
                  <LazyHospitalThreeScene mode="features" interactive />
                </Suspense>
              </SceneErrorBoundary>
            )}
          </div>
        </section>

        {/* Interactive 3D Hover Feature Cards Grid */}
        <section className="space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-400/30 bg-blue-500/10 px-3 py-1 text-xs font-bold text-blue-300">
                <Sparkles className="h-3.5 w-3.5" />
                All Capabilities
              </span>
              <h2 className="mt-2 text-2xl font-extrabold text-white sm:text-3xl">
                End-to-End Clinical Platform Stack
              </h2>
            </div>

            <div className="flex gap-3">
              <Button
                variant="outline"
                size="sm"
                className="!border-white/20 !bg-white/5 !text-white hover:!bg-white/15"
                onClick={() => navigate("/workflow")}
              >
                Explore Workflow
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURE_CARDS.map(({ index, icon: Icon, tone, glow, title, desc }, idx) => (
              <ScrollReveal key={index} delay={idx * 60}>
                <TiltCard3D
                  intensity={7}
                  glow={glow}
                  onClick={() => setActiveIdx(idx)}
                  className="h-full cursor-pointer rounded-2xl border border-white/10 bg-white/[0.03] p-6 backdrop-blur-md hover:border-cyan-400/45"
                >
                  <div className="relative z-20">
                    <div className="mb-4 flex items-center justify-between">
                      <div className={`inline-flex rounded-xl bg-gradient-to-br p-3 text-white shadow-md ${tone}`}>
                        <Icon className="h-5 w-5" />
                      </div>
                      <span className="font-[var(--font-mono)] text-xs font-bold text-slate-400">
                        {index}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-white">{title}</h3>
                    <p className="mt-2 text-xs leading-relaxed text-slate-400">{desc}</p>
                  </div>
                </TiltCard3D>
              </ScrollReveal>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
