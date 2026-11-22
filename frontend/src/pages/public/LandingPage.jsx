import React from "react";
import { useNavigate } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  CalendarCheck,
  Cpu,
  FileSearch,
  Languages,
  ShieldAlert,
  Stethoscope,
} from "lucide-react";
import Button from "../../components/ui/Button.jsx";
import { Card } from "../../components/ui/Card.jsx";
import { DisclaimerBanner } from "../../components/ui/StateFeedback.jsx";
import { useAuth } from "../../context/AuthContext.jsx";

const FEATURES = [
  {
    icon: Languages,
    title: "Multi-Turn English & Hindi/Hinglish Triage",
    desc: "Asks one targeted follow-up question at a time to collect onset, duration, severity, and relevant history before generating guidance.",
  },
  {
    icon: ShieldAlert,
    title: "Independent Emergency Safety Engine",
    desc: "Deterministic red-flag rules scan every message independently of the LLM so emergency signs are never overridden.",
  },
  {
    icon: Cpu,
    title: "Hybrid AI + Machine Learning Pipeline",
    desc: "Combines structured LLM understanding with a Python Scikit-learn classifier using conservative urgency escalation.",
  },
  {
    icon: Stethoscope,
    title: "Specialist Matching & Booking",
    desc: "Maps collected symptoms to 12+ medical specializations with a General Physician fallback and conflict-safe appointments.",
  },
  {
    icon: FileSearch,
    title: "Medical Report OCR Assistance",
    desc: "Supports EasyOCR document text extraction with mandatory patient verification before clinician review.",
  },
  {
    icon: CalendarCheck,
    title: "Doctor-Ready Clinical Summaries",
    desc: "Produces concise, clearly AI-labelled pre-consultation summaries that doctors can inspect and verify.",
  },
];

export default function LandingPage() {
  const navigate = useNavigate();
  const { loginAsPreviewRole } = useAuth();

  const handleQuickDemo = (role) => {
    loginAsPreviewRole(role);
    navigate(`/${role.toLowerCase()}/dashboard`);
  };

  return (
    <div>
      <section className="border-b border-slate-200 bg-gradient-to-b from-teal-50/70 via-white to-slate-50">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
          <div className="mx-auto max-w-3xl text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800">
              <Activity className="h-3.5 w-3.5" />
              MERN + Gemini AI + FastAPI ML Research Prototype
            </span>
            <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
              Safety-First Conversational AI for{" "}
              <span className="text-teal-700">Pre-Consultation Triage</span>
            </h1>
            <p className="mt-4 text-base text-slate-600 sm:text-lg">
              Describe symptoms naturally in English or Hindi/Hinglish. Smart Health Triage gathers
              structured clinical context turn-by-turn, screens for red-flag emergencies, and guides
              you to the right medical specialist.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Button size="lg" onClick={() => navigate("/register")}>
                Start Patient Registration
                <ArrowRight className="h-4 w-4" />
              </Button>
              <Button variant="outline" size="lg" onClick={() => navigate("/about")}>
                Explore Architecture
              </Button>
            </div>

            <div className="mt-8 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Phase 1 Interactive UI Preview (Mock Data)
              </p>
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                <Button size="sm" variant="secondary" onClick={() => handleQuickDemo("PATIENT")}>
                  Preview Patient Portal
                </Button>
                <Button size="sm" variant="outline" onClick={() => handleQuickDemo("DOCTOR")}>
                  Preview Doctor Portal
                </Button>
                <Button size="sm" variant="outline" onClick={() => handleQuickDemo("ADMIN")}>
                  Preview Admin Portal
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <DisclaimerBanner />

        <div className="mt-12 text-center">
          <h2 className="text-2xl font-bold text-slate-900">How Smart Health Triage Works</h2>
          <p className="mt-2 text-sm text-slate-600">
            Designed with defense-in-depth safety rules, modular microservices, and transparent AI disclaimers.
          </p>
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, desc }) => (
            <Card key={title} className="p-6 transition hover:border-teal-300">
              <div className="mb-3 inline-flex rounded-lg bg-teal-50 p-2.5 text-teal-700">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="text-base font-semibold text-slate-900">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{desc}</p>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
