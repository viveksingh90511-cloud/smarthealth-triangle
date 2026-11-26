import React, { Suspense, lazy, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Activity, ArrowRight, CheckCircle2, ShieldCheck } from "lucide-react";
import ScrollReveal from "../../components/motion/ScrollReveal.jsx";
import SceneErrorBoundary from "../../components/motion/SceneErrorBoundary.jsx";
import TiltCard3D from "../../components/motion/TiltCard3D.jsx";
import Button from "../../components/ui/Button.jsx";

const LazyHospitalThreeScene = lazy(() => import("../../components/motion/HospitalThreeScene.jsx"));

const WORKFLOW_STAGES = [
  {
    step: "01",
    title: "Describe Your Symptoms",
    summary: "Start natural symptom intake in plain English or Hindi/Hinglish.",
    detail:
      "Patients enter complaints conversationally without medical jargon. Quick chips help describe common pain, respiratory, digestive, or fever patterns.",
  },
  {
    step: "02",
    title: "Safety & Structured Intake",
    summary: "Independent Emergency Safety Engine checks every turn before ML runs.",
    detail:
      "Deterministic clinical red-flag rules scan for chest pain, acute breathlessness, stroke indicators, or severe bleeding while gathering duration and severity.",
  },
  {
    step: "03",
    title: "ML Pattern & Uncertainty Check",
    summary: "FastAPI returns calibrated probabilities, OOD checks & urgency tiers.",
    detail:
      "Instead of overconfident black-box answers, our model reports Shannon entropy confidence, local log-odds drivers, and conservative General Physician fallbacks.",
  },
  {
    step: "04",
    title: "Book Verified Specialist",
    summary: "Reserve conflict-locked slots and attach your AI handoff summary & reports.",
    detail:
      "Patients pick an admin-verified doctor matching the recommended specialty and share verified OCR lab results directly with the clinician before the visit.",
  },
];

export default function WorkflowPage() {
  const navigate = useNavigate();
  const isTest = import.meta.env.MODE === "test";
  const reduceMotion = useReducedMotion() || isTest;
  const [activeStep, setActiveStep] = useState(0);

  useEffect(() => {
    if (reduceMotion) return undefined;
    const timer = window.setInterval(() => {
      setActiveStep((prev) => (prev + 1) % WORKFLOW_STAGES.length);
    }, 4200);
    return () => window.clearInterval(timer);
  }, [reduceMotion]);

  const current = WORKFLOW_STAGES[activeStep];

  return (
    <div className="relative min-h-[calc(100vh-4rem)] overflow-hidden text-white">
      <div className="mx-auto max-w-7xl space-y-14 px-5 py-12 sm:px-8 lg:py-16">
        {/* Hero Split: Active Moving Stage + 3D Rotating Hospital & Moving Ambulance */}
        <section className="grid items-center gap-10 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-400/35 bg-indigo-500/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-indigo-200">
                <Activity className="h-3.5 w-3.5 text-cyan-300" />
                Patient Workflow
              </span>
              <h1 className="mt-3 font-[var(--font-display)] text-4xl font-extrabold tracking-tight text-white sm:text-5xl">
                How Smart Health Triage Works
              </h1>
              <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-slate-300">
                Four guided stages from natural-language symptom intake to verified specialist
                appointment booking.
              </p>
            </div>

            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={current.step}
                initial={reduceMotion ? false : { opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={reduceMotion ? undefined : { opacity: 0, x: -12 }}
                transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                className="rounded-3xl border border-white/15 bg-[#0B1224]/92 p-6 shadow-[0_24px_64px_-16px_rgba(2,6,23,0.85)] backdrop-blur-2xl sm:p-8"
              >
                <div className="flex items-center gap-3">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#3B82F6] to-[#06B6D4] font-[var(--font-mono)] text-sm font-extrabold text-white shadow-md">
                    {current.step}
                  </span>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-widest text-cyan-300">
                      Stage {current.step} of 04
                    </p>
                    <h2 className="text-xl font-extrabold text-white">{current.title}</h2>
                  </div>
                </div>
                <p className="mt-4 text-sm font-semibold text-cyan-100">{current.summary}</p>
                <p className="mt-2 text-xs leading-relaxed text-slate-300">{current.detail}</p>
              </motion.div>
            </AnimatePresence>

            <div className="flex flex-wrap gap-3">
              <Button size="lg" variant="primary" onClick={() => navigate("/register")}>
                Start Patient Assessment
                <ArrowRight className="h-4 w-4" />
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="!border-white/20 !bg-white/5 !text-white hover:!bg-white/15"
                onClick={() => navigate("/login")}
              >
                <ShieldCheck className="h-4 w-4" />
                Sign In to Portal
              </Button>
            </div>
          </div>

          <div className="relative h-[300px] sm:h-[360px] lg:col-span-5 lg:h-[420px]">
            {!isTest && (
              <SceneErrorBoundary>
                <Suspense fallback={null}>
                  <LazyHospitalThreeScene mode="workflow" interactive />
                </Suspense>
              </SceneErrorBoundary>
            )}
          </div>
        </section>

        {/* Moving 4-Stage Interactive Cards */}
        <section className="relative">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-11 right-12 left-12 hidden h-[2px] bg-gradient-to-r from-[#4F46E5]/60 via-[#06B6D4] to-[#0D9488]/60 lg:block"
          />

          <div className="relative grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {WORKFLOW_STAGES.map((item, idx) => {
              const isActive = idx === activeStep;
              return (
                <ScrollReveal key={item.step} delay={idx * 70}>
                  <TiltCard3D
                    intensity={6}
                    glow={isActive ? "cyan" : "indigo"}
                    onClick={() => setActiveStep(idx)}
                    className={`relative h-full cursor-pointer rounded-2xl border p-6 backdrop-blur-md transition ${isActive
                        ? "border-cyan-400/65 bg-[#0F1B38]/95 shadow-[0_18px_45px_-12px_rgba(6,182,212,0.45)]"
                        : "border-white/10 bg-[#080F22]/85 hover:border-blue-400/40"
                      }`}
                  >
                    <div className="relative z-20">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#3B82F6] to-[#06B6D4] font-[var(--font-mono)] text-xs font-extrabold text-white shadow-md">
                          {item.step}
                        </span>
                        {isActive && (
                          <CheckCircle2 className="h-4 w-4 text-cyan-300" />
                        )}
                      </div>
                      <h3 className="mt-4 text-base font-bold text-white">{item.title}</h3>
                      <p className="mt-2 text-xs leading-relaxed text-slate-400">{item.summary}</p>
                    </div>
                  </TiltCard3D>
                </ScrollReveal>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
