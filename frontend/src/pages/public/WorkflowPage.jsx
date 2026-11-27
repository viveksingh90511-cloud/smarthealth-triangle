import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Activity, ArrowRight, CheckCircle2, ShieldCheck } from "lucide-react";
import PhotoCard from "../../components/healthcare/PhotoCard.jsx";
import Button from "../../components/ui/Button.jsx";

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
  const [activeStep, setActiveStep] = useState(0);

  const current = WORKFLOW_STAGES[activeStep];

  return (
    <div className="bg-[#F8FAFC] text-[#172B4D]">
      <div className="container-xl space-y-12 px-4 py-10 sm:px-6 lg:py-14">
        {/* Hero Split: Active Stage Details + Static Consultation Photo */}
        <section className="row g-4 g-lg-5 align-items-center">
          <div className="col-12 col-lg-7 space-y-5">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#2563EB]">
                <Activity className="h-3.5 w-3.5 text-[#0D9488]" />
                Patient Workflow
              </span>
              <h1 className="mt-3 font-[var(--font-display)] text-3xl font-extrabold tracking-tight text-[#102A43] sm:text-5xl">
                How Smart Health Triage Works
              </h1>
              <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-slate-600">
                Four guided stages from natural-language symptom intake to verified specialist
                appointment booking.
              </p>
            </div>

            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-md sm:p-8">
              <div className="flex items-center gap-3">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#2563EB] to-[#0D9488] font-[var(--font-mono)] text-sm font-extrabold text-white shadow-xs">
                  {current.step}
                </span>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-widest text-[#2563EB]">
                    Stage {current.step} of 04
                  </p>
                  <h2 className="text-xl font-extrabold text-[#102A43]">{current.title}</h2>
                </div>
              </div>
              <p className="mt-4 text-sm font-semibold text-[#102A43]">{current.summary}</p>
              <p className="mt-2 text-xs leading-relaxed text-slate-600 sm:text-sm">
                {current.detail}
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <Button size="lg" variant="primary" onClick={() => navigate("/register")}>
                Start Patient Assessment
                <ArrowRight className="h-4 w-4" />
              </Button>
              <Button size="lg" variant="outline" onClick={() => navigate("/login")}>
                <ShieldCheck className="h-4 w-4" />
                Sign In to Portal
              </Button>
            </div>
          </div>

          <div className="col-12 col-lg-5">
            <PhotoCard
              src="/images/doctor-consultation.jpg"
              alt="Specialist doctor discussing patient health metrics on a digital tablet"
              badge="Guided Clinical Care"
              caption="Pre-consultation AI intake helps specialists prepare before you walk into the clinic."
              aspectClass="aspect-[4/3]"
              priority
            />
          </div>
        </section>

        {/* 4 Interactive Stage Selector Cards */}
        <section>
          <div className="row g-3 g-md-4">
            {WORKFLOW_STAGES.map((item, idx) => {
              const isActive = idx === activeStep;
              return (
                <div key={item.step} className="col-12 col-sm-6 col-lg-3">
                  <button
                    type="button"
                    onClick={() => setActiveStep(idx)}
                    className={`h-full w-full rounded-2xl border bg-white p-6 text-left transition-all duration-200 ${
                      isActive
                        ? "border-[#2563EB] shadow-md ring-2 ring-blue-100"
                        : "border-slate-200 shadow-xs hover:border-blue-300 hover:shadow-md"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#2563EB] to-[#0D9488] font-[var(--font-mono)] text-xs font-extrabold text-white shadow-xs">
                        {item.step}
                      </span>
                      {isActive && <CheckCircle2 className="h-4 w-4 text-[#2563EB]" />}
                    </div>
                    <h3 className="mt-4 text-base font-bold text-[#102A43]">{item.title}</h3>
                    <p className="mt-2 text-xs leading-relaxed text-slate-600">{item.summary}</p>
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
