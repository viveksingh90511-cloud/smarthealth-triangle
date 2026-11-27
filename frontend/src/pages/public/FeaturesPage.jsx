import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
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
import FeatureCard from "../../components/healthcare/FeatureCard.jsx";
import PhotoCard from "../../components/healthcare/PhotoCard.jsx";
import SectionHeading from "../../components/healthcare/SectionHeading.jsx";
import Button from "../../components/ui/Button.jsx";

const FEATURE_CARDS = [
  {
    index: "01",
    badge: "AI TRIAGE",
    icon: Languages,
    tone: "from-[#4F46E5] to-[#06B6D4]",
    title: "Multi-Turn EN & Hindi/Hinglish Triage",
    desc: "Adaptive clinical intake that asks one focused question at a time to capture onset, duration, severity, and medical history.",
    tags: ["Bilingual NLP", "Follow-up Prompts", "Symptom Memory", "Mobile Ready"],
  },
  {
    index: "02",
    badge: "SAFETY ENGINE",
    icon: ShieldAlert,
    tone: "from-[#DC2626] to-[#F97316]",
    title: "Independent Emergency Safety Engine",
    desc: "Deterministic red-flag clinical rules screen every reply outside the LLM so chest pain, stroke signs, or dyspnea escalate immediately.",
    tags: ["Zero-Hallucination Guard", "Instant Escalation", "Negation Aware", "112 / 108 Alert"],
  },
  {
    index: "03",
    badge: "ML ENGINE",
    icon: Cpu,
    tone: "from-[#0D9488] to-[#06B6D4]",
    title: "Calibrated ML & Uncertainty Analysis",
    desc: "Python FastAPI BernoulliNB classifier computes calibrated Top-K probabilities, local log-odds symptom drivers, and Shannon entropy.",
    tags: ["Top-K Ranked", "Entropy Tiers", "OOD Guardrail", "Non-Diagnostic"],
  },
  {
    index: "04",
    badge: "ROUTING",
    icon: Stethoscope,
    tone: "from-[#2563EB] to-[#4F46E5]",
    title: "Specialist Routing & Conflict-Locked Booking",
    desc: "Matches patterns across 12+ medical specializations with a General Physician fallback and real-time slot reservation.",
    tags: ["12+ Specialties", "GP Fallback", "Slot Locking", "Instant Booking"],
  },
  {
    index: "05",
    badge: "LAB OCR",
    icon: FileSearch,
    tone: "from-[#F59E0B] to-[#EA580C]",
    title: "Medical Report OCR Assistance",
    desc: "Extracts structured CBC, LFT, KFT, and Lipid values from PDFs and images with mandatory patient verification before ML use.",
    tags: ["PyMuPDF + OCR", "Editable Table", "Patient Verify", "Trend Notes"],
  },
  {
    index: "06",
    badge: "HANDOFF",
    icon: CalendarCheck,
    tone: "from-[#06B6D4] to-[#0D9488]",
    title: "Doctor-Verified Clinical Handoff",
    desc: "Delivers concise AI-labelled pre-consultation summaries that assigned clinicians review, edit, and annotate during appointments.",
    tags: ["AI-Labelled Summary", "Doctor Review", "Clinical Notes", "RBAC Scoped"],
  },
];

export default function FeaturesPage() {
  const navigate = useNavigate();
  const [activeIdx, setActiveIdx] = useState(0);

  const active = FEATURE_CARDS[activeIdx];
  const ActiveIcon = active.icon;

  return (
    <div className="bg-[#F8FAFC] text-[#172B4D]">
      <div className="container-xl space-y-14 px-4 py-10 sm:px-6 lg:py-14">
        {/* Split Showcase: Interactive Feature Spotlight + Static Diagnostic Equipment Photo */}
        <section className="row g-4 g-lg-5 align-items-center">
          <div className="col-12 col-lg-7 space-y-5">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-[#2563EB]">
                Core Capabilities
              </p>
              <h1 className="mt-2 font-[var(--font-display)] text-3xl font-extrabold tracking-tight text-[#102A43] sm:text-5xl">
                Clinical Features
              </h1>
            </div>

            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-md sm:p-8">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div
                    className={`flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br ${active.tone} text-white shadow-xs`}
                  >
                    <ActiveIcon className="h-5 w-5" />
                  </div>
                  <span className="font-[var(--font-mono)] text-xs font-extrabold tracking-widest text-[#2563EB]">
                    {active.index} / 06
                  </span>
                </div>
                <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-600">
                  {active.badge}
                </span>
              </div>

              <h2 className="mt-5 text-2xl font-extrabold text-[#102A43]">{active.title}</h2>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600">{active.desc}</p>

              <div className="mt-5 flex flex-wrap gap-2">
                {active.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>

            {/* Navigation Controls */}
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                {FEATURE_CARDS.map((card, i) => (
                  <button
                    key={card.index}
                    type="button"
                    aria-label={`Select feature ${card.index}`}
                    onClick={() => setActiveIdx(i)}
                    className={`h-2 rounded-full transition-all duration-200 ${
                      i === activeIdx
                        ? "w-8 bg-[#2563EB]"
                        : "w-2 bg-slate-300 hover:bg-slate-400"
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
                  className="rounded-xl border border-slate-200 bg-white p-2 text-slate-700 shadow-xs transition-colors hover:border-blue-300 hover:bg-slate-50"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="Next feature"
                  onClick={() => setActiveIdx((prev) => (prev + 1) % FEATURE_CARDS.length)}
                  className="rounded-xl border border-slate-200 bg-white p-2 text-slate-700 shadow-xs transition-colors hover:border-blue-300 hover:bg-slate-50"
                >
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          <div className="col-12 col-lg-5">
            <PhotoCard
              src="/images/medical-equipment.jpg"
              alt="Modern clinical diagnostic room with stethoscope and vital signs monitor"
              badge="Clinical Diagnostics"
              caption="Evidence-based diagnostic prep paired with deterministic red-flag safety checks."
              aspectClass="aspect-[4/3]"
              priority
            />
          </div>
        </section>

        {/* All 6 Feature Cards Grid */}
        <section className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-bold text-[#2563EB]">
                <Sparkles className="h-3.5 w-3.5" />
                All Capabilities
              </span>
              <SectionHeading
                title="End-to-End Clinical Platform Stack"
                className="mt-2"
              />
            </div>

            <Button variant="outline" size="sm" onClick={() => navigate("/workflow")}>
              Explore Workflow
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>

          <div className="row g-4">
            {FEATURE_CARDS.map((card, idx) => (
              <div key={card.index} className="col-12 col-md-6 col-lg-4">
                <FeatureCard
                  {...card}
                  active={idx === activeIdx}
                  onClick={() => setActiveIdx(idx)}
                />
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
