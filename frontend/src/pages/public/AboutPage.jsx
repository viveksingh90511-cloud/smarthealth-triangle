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
import PhotoCard from "../../components/healthcare/PhotoCard.jsx";
import Button from "../../components/ui/Button.jsx";
import { DisclaimerBanner, PageHeader } from "../../components/ui/StateFeedback.jsx";

const PLATFORM_METRICS = [
  { value: "60", label: "Curated Conditions", sub: "Deduplicated clinical cohort" },
  { value: "179", label: "Canonical Symptoms", sub: "Mapped EN & Hinglish lexicon" },
  { value: "98.0%", label: "Specialist Match Rate", sub: "12 specializations + GP fallback" },
  { value: "24/7", label: "Safety Guardrails", sub: "Independent red-flag rules" },
];

const ARCHITECTURE_LAYERS = [
  {
    icon: Server,
    tone: "bg-gradient-to-br from-[#2563EB] to-[#1D4ED8] text-white",
    title: "1. React + Bootstrap 5 + Tailwind CSS Frontend",
    desc: "Lightweight responsive role-based portal for Patients, Doctors, and Admins. Communicates strictly with the Express REST API — never holds AI or DB secrets.",
  },
  {
    icon: Lock,
    tone: "bg-gradient-to-br from-[#0D9488] to-[#06B6D4] text-white",
    title: "2. Node.js + Express Application Gateway",
    desc: "Enforces JWT authentication, bcrypt hashing, RBAC, multi-turn conversation state, independent emergency safety rules, and conflict-locked booking.",
  },
  {
    icon: Cpu,
    tone: "bg-gradient-to-br from-[#06B6D4] to-[#2563EB] text-white",
    title: "3. Python + FastAPI ML & OCR Microservice",
    desc: "Serves calibrated BernoulliNB_alpha0.1 predictions (60 diseases, 179 symptoms), Shannon entropy uncertainty, local log-odds attributions, and PDF/image OCR.",
  },
  {
    icon: Database,
    tone: "bg-gradient-to-br from-[#0F172A] to-[#2563EB] text-white",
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
    <div className="bg-[#F8FAFC] text-[#172B4D]">
      <div className="container-xl space-y-8 px-4 py-10 sm:px-6">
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

        {/* Platform Metrics Grid */}
        <div className="row g-3 g-md-4">
          {PLATFORM_METRICS.map((item) => (
            <div key={item.label} className="col-12 col-sm-6 col-lg-3">
              <div className="sht-card-hover h-full rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <p className="font-[var(--font-display)] text-3xl font-extrabold tabular-nums sht-text-gradient">
                  {item.value}
                </p>
                <p className="mt-1 text-sm font-bold text-[#102A43]">{item.label}</p>
                <p className="mt-0.5 text-xs text-slate-500">{item.sub}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Research Objective + Clinical Team Photo */}
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          <div className="row g-4 align-items-center">
            <div className="col-12 col-lg-7">
              <h2 className="text-lg font-extrabold text-[#102A43]">Research Objective</h2>
              <p className="mt-1 text-xs font-semibold text-[#2563EB]">
                Smart Health Triage: A MERN-Based Conversational AI System for Symptom Assessment
                and Specialist Recommendation
              </p>
              <div className="mt-4 space-y-3 text-sm leading-relaxed text-slate-700">
                <p>
                  Many patients struggle to determine whether symptoms require self-care, a routine
                  clinic visit, urgent evaluation, or immediate emergency care—and which medical
                  specialist to consult first. Smart Health Triage explores a safe, multi-layered
                  architecture combining conversational symptom gathering, deterministic red-flag
                  safety checks, and supervised machine learning.
                </p>
                <p className="text-slate-600">
                  Unlike single-prompt symptom checkers, our system guides patients through a
                  controlled multi-turn state machine, supports English and Hindi/Hinglish
                  descriptions, applies conservative urgency escalation, and delivers concise
                  AI-labelled handoff summaries to doctors prior to consultation.
                </p>
              </div>
            </div>
            <div className="col-12 col-lg-5">
              <PhotoCard
                src="/images/doctor-team.jpg"
                alt="Diverse specialist medical team reviewing clinical patient records together"
                badge="Clinical Collaboration"
                caption="Designed to streamline pre-consultation triage for both patients and specialists."
                aspectClass="aspect-[16/10]"
              />
            </div>
          </div>
        </div>

        {/* 4 Architecture Layers */}
        <div className="row g-3 g-md-4">
          {ARCHITECTURE_LAYERS.map(({ icon: Icon, tone, title, desc }) => (
            <div key={title} className="col-12 col-md-6">
              <div className="sht-card-hover h-full rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
                <div className={`mb-3.5 inline-flex rounded-xl p-2.5 shadow-xs ${tone}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-sm font-bold text-[#102A43]">{title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{desc}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Calibrated ML Predictions & Uncertainty */}
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          <div className="row g-4 align-items-center">
            <div className="col-12 col-lg-6 space-y-4">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-bold text-[#2563EB]">
                <Sparkles className="h-3.5 w-3.5" />
                Transparent AI &amp; ML Decision Support
              </span>
              <h2 className="text-2xl font-extrabold text-[#102A43]">
                Calibrated ML Predictions With Honest Uncertainty Reporting
              </h2>
              <p className="text-sm leading-relaxed text-slate-600">
                Instead of hiding behind overconfident single labels, our FastAPI ML engine reports
                Top-K calibrated probabilities alongside Shannon entropy confidence tiers, local
                log-odds symptom contributions, and Out-of-Distribution (OOD) alerts—defaulting
                safely to a General Physician whenever symptom information is insufficient.
              </p>
              <ul className="space-y-2 text-xs text-slate-700">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  Monotonic urgency escalation: SELF_CARE &lt; ROUTINE &lt; URGENT &lt; EMERGENCY
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  Offline resilience: Never fabricates predictions if ML service is unreachable
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  Curated on 56,762 leak-free symptom vectors (StratifiedGroupKFold verified)
                </li>
              </ul>
            </div>

            <div className="col-12 col-lg-6">
              <div className="row g-3">
                <div className="col-12 col-sm-6">
                  <div className="h-full rounded-2xl border border-slate-200 bg-[#F8FAFC] p-5">
                    <div className="mb-2.5 flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#0D9488] to-[#06B6D4] text-white shadow-xs">
                      <UserCheck className="h-4 w-4" />
                    </div>
                    <h3 className="text-sm font-bold text-[#102A43]">Benefits for Patients</h3>
                    <ul className="mt-2.5 space-y-1.5 text-xs text-slate-600">
                      <li>• Clear next steps in English or Hinglish</li>
                      <li>• Faster specialist discovery &amp; booking</li>
                      <li>• Editable OCR report verification</li>
                    </ul>
                  </div>
                </div>
                <div className="col-12 col-sm-6">
                  <div className="h-full rounded-2xl border border-slate-200 bg-[#F8FAFC] p-5">
                    <div className="mb-2.5 flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#2563EB] to-[#4F46E5] text-white shadow-xs">
                      <Stethoscope className="h-4 w-4" />
                    </div>
                    <h3 className="text-sm font-bold text-[#102A43]">Benefits for Clinicians</h3>
                    <ul className="mt-2.5 space-y-1.5 text-xs text-slate-600">
                      <li>• Structured pre-visit symptom handoffs</li>
                      <li>• One-click AI summary verification &amp; edits</li>
                      <li>• Conflict-free clinic schedule controls</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Safety & Ethical Guardrails */}
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:p-7">
          <h2 className="text-lg font-extrabold text-[#102A43]">Safety &amp; Ethical Guardrails</h2>
          <p className="mt-1 text-xs text-slate-500">
            Hard-enforced invariants across every workflow
          </p>
          <div className="row g-3 mt-2 text-xs text-slate-700">
            {GUARDRAILS.map((rule) => (
              <div key={rule} className="col-12 col-sm-6">
                <div className="flex h-full items-start gap-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#2563EB]" />
                  <span>{rule}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Trust Bottom Banner */}
        <div className="rounded-3xl bg-gradient-to-r from-[#0F172A] to-[#1E3A5F] p-8 text-white shadow-lg sm:p-10">
          <div className="flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
            <div className="max-w-2xl space-y-3">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold text-cyan-200">
                <Lock className="h-3.5 w-3.5" />
                Trust, Security &amp; Patient Privacy First
              </div>
              <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
                Strict server-side data isolation &amp; transparent safety boundaries.
              </h2>
              <p className="text-sm leading-relaxed text-slate-200">
                All triage inference, emergency screening, and medical report verification run on
                verified backend services with explicit clinician-handoff labels.
              </p>
            </div>
            <Button variant="secondary" size="lg" onClick={() => navigate("/register")}>
              Start Free Assessment
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
