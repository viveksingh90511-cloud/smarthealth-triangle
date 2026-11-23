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
import Button from "../../components/ui/Button.jsx";
import { Card } from "../../components/ui/Card.jsx";
import { DisclaimerBanner } from "../../components/ui/StateFeedback.jsx";
import { useAuth } from "../../context/AuthContext.jsx";

const PLATFORM_METRICS = [
  { value: "60", label: "Curated Conditions", sub: "Deduplicated clinical cohort" },
  { value: "179", label: "Canonical Symptoms", sub: "Mapped EN & Hinglish lexicon" },
  { value: "98.0%", label: "Specialist Match Rate", sub: "12 specializations + GP fallback" },
  { value: "24/7", label: "Safety Guardrails", sub: "Independent red-flag rules" },
];

const FEATURES = [
  {
    icon: Languages,
    tone: "bg-[#E0F2FE] text-[#2563EB]",
    title: "Multi-Turn English & Hindi/Hinglish Triage",
    desc: "Asks one targeted follow-up question at a time to capture onset, duration, severity, and medical history before generating guidance.",
  },
  {
    icon: ShieldAlert,
    tone: "bg-red-50 text-[#DC2626]",
    title: "Independent Emergency Safety Engine",
    desc: "Deterministic red-flag rules screen every message independently of the LLM so chest pain, stroke signs, or severe dyspnea immediately escalate.",
  },
  {
    icon: Cpu,
    tone: "bg-teal-50 text-[#0D9488]",
    title: "Calibrated ML & Uncertainty Analysis",
    desc: "Python FastAPI BernoulliNB classifier computes calibrated Top-K probabilities, local log-odds explanations, and Shannon entropy uncertainty.",
  },
  {
    icon: Stethoscope,
    tone: "bg-[#E0F2FE] text-[#2563EB]",
    title: "Specialist Routing & Booking",
    desc: "Matches symptom patterns across 12+ medical specializations with a General Physician fallback and conflict-locked clinic appointments.",
  },
  {
    icon: FileSearch,
    tone: "bg-amber-50 text-[#F59E0B]",
    title: "Medical Report OCR Assistance",
    desc: "Supports PDF and image lab extraction with mandatory patient verification before clinicians rely on uploaded values.",
  },
  {
    icon: CalendarCheck,
    tone: "bg-teal-50 text-[#0D9488]",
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
            <div className="bg-[#F5F8FC]">
              {/* Hero Section */}
              <section className="relative overflow-hidden border-b border-slate-200/80 bg-gradient-to-b from-white via-[#F5F8FC] to-[#E0F2FE]/45">
                <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
                  <div className="grid items-center gap-12 lg:grid-cols-12">
                    <div className="space-y-6 lg:col-span-6 animate-fade-in-up">
                      <div className="inline-flex items-center gap-2 rounded-full border border-sky-200 bg-[#E0F2FE] px-3.5 py-1.5 text-xs font-bold text-[#102A43]">
                        <Activity className="h-3.5 w-3.5 text-[#0D9488]" />
                        <span>Safety-First Conversational AI · MERN + FastAPI ML</span>
                      </div>

                      <h1 className="text-4xl font-extrabold leading-[1.1] tracking-tight text-[#102A43] sm:text-5xl lg:text-[54px]">
                        Your Health,{" "}
                        <span className="bg-gradient-to-r from-[#2563EB] to-[#0D9488] bg-clip-text text-transparent">
                          Smarter Decisions.
                        </span>
                      </h1>

                          <p className="max-w-xl text-base leading-relaxed text-[#64748B] sm:text-lg">
                            Describe symptoms naturally in English or Hindi/Hinglish. Smart Health Triage conducts
                            structured multi-turn pre-consultation intake, runs independent emergency safety
                            screening, and guides you to verified specialists with transparent ML insights.
                          </p>

                              <div className="flex flex-wrap items-center gap-3.5 pt-1">
                                <Button size="lg" onClick={() => navigate("/register")}>
                                  Start Patient Registration
                                  <ArrowRight className="h-4 w-4" />
                                </Button>
                                  <Button variant="outline" size="lg" onClick={() => navigate("/about")}>
                                    Explore Architecture
                                  </Button>
                              </div>

                              {allowPreviewMode && (
                                <div className="rounded-2xl border border-slate-200/90 bg-white/95 p-4 shadow-xs">
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                                      Interactive UI Portal Preview (Mock Data)
                                    </p>
                                    <button
                                      type="button"
                                      onClick={() => navigate("/login")}
                                      className="text-xs font-semibold text-[#2563EB] hover:underline"
                                    >
                                      Or use Seeded JWT Login →
                                    </button>
                                  </div>
                                  <div className="mt-3 flex flex-wrap gap-2">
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
                              )}
                          </div>

                          <div className="lg:col-span-6 animate-fade-in">
                            <HeroClinicalIllustration />
                          </div>
                      </div>
                    </div>
                  </section>

                    {/* Clinical Disclaimer + Key Platform Metrics */}
                    <section className="mx-auto max-w-7xl px-4 pt-10 sm:px-6 lg:px-8">
                      <DisclaimerBanner />

                          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                            {PLATFORM_METRICS.map((item) => (
                              <Card key={item.label} hoverable className="p-5 text-center sm:text-left">
                                <p className="text-3xl font-extrabold tabular-nums text-[#2563EB]">{item.value}</p>
                                <p className="mt-1 text-sm font-bold text-[#102A43]">{item.label}</p>
                                <p className="mt-0.5 text-xs text-[#64748B]">{item.sub}</p>
                              </Card>
                            ))}
                          </div>
                        </section>

                        {/* Features Grid */}
                        <section id="features" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
                          <div className="mx-auto max-w-2xl text-center">
                            <p className="text-xs font-bold uppercase tracking-wider text-[#0D9488]">Core Capabilities</p>
                            <h2 className="mt-2 text-3xl font-extrabold text-[#102A43]">
                              Clinical-Grade Pre-Triage Architecture
                            </h2>
                            <p className="mt-3 text-sm leading-relaxed text-[#64748B]">
                              Engineered with defense-in-depth safety checks, calibrated probability outputs, and explicit
                              uncertainty flags—never black-box diagnoses.
                            </p>
                          </div>

                                  <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                                    {FEATURES.map(({ icon: Icon, tone, title, desc }) => (
                                      <Card key={title} hoverable className="p-6">
                                        <div className={`mb-4 inline-flex rounded-xl p-3 ${tone}`}>
                                          <Icon className="h-5 w-5" />
                                        </div>
                                        <h3 className="text-base font-bold text-[#102A43]">{title}</h3>
                                        <p className="mt-2 text-sm leading-relaxed text-[#64748B]">{desc}</p>
                                      </Card>
                                    ))}
                                  </div>
                                </section>

                                {/* How It Works */}
                                <section id="how-it-works" className="border-y border-slate-200/80 bg-white py-16">
                                  <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                                    <div className="mx-auto max-w-2xl text-center">
                                      <p className="text-xs font-bold uppercase tracking-wider text-[#2563EB]">Patient Workflow</p>
                                      <h2 className="mt-2 text-3xl font-extrabold text-[#102A43]">How Smart Health Triage Works</h2>
                                      <p className="mt-2 text-sm text-[#64748B]">
                                        Four guided stages from natural-language symptom intake to verified doctor booking.
                                      </p>
                                    </div>

                                    <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                                      {WORKFLOW_STEPS.map((item) => (
                                        <div
                                          key={item.step}
                                          className="sht-card-hover relative rounded-2xl border border-slate-200/80 bg-[#F5F8FC] p-6"
                                        >
                                          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#102A43] text-xs font-extrabold text-white">
                                            {item.step}
                                          </span>
                                          <h3 className="mt-4 text-base font-bold text-[#102A43]">{item.title}</h3>
                                          <p className="mt-2 text-xs leading-relaxed text-[#64748B]">{item.desc}</p>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                </section>

                                {/* AI Health Assessment & Benefits */}
                                <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 space-y-12">
                                  <div className="grid items-center gap-8 rounded-3xl border border-slate-200/90 bg-white p-6 shadow-sm sm:p-10 lg:grid-cols-2">
                                    <div className="space-y-4">
                                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E0F2FE] px-3 py-1 text-xs font-bold text-[#2563EB]">
                                        <Sparkles className="h-3.5 w-3.5" />
                                        Transparent AI &amp; ML Decision Support
                                      </span>
                                      <h2 className="text-2xl font-extrabold text-[#102A43] sm:text-3xl">
                                        Calibrated ML Predictions With Honest Uncertainty Reporting
                                      </h2>
                                      <p className="text-sm leading-relaxed text-[#64748B]">
                                        Instead of hiding behind overconfident single labels, our FastAPI ML engine reports
                                        Top-K calibrated probabilities alongside Shannon entropy confidence tiers, local
                                        log-odds symptom contributions, and Out-of-Distribution (OOD) alerts—defaulting safely
                                        to a General Physician whenever symptom information is insufficient.
                                      </p>
                                      <ul className="space-y-2 text-xs text-[#172B4D]">
                                        <li className="flex items-center gap-2">
                                          <CheckCircle2 className="h-4 w-4 text-[#16A34A]" />
                                          Monotonic urgency escalation: SELF_CARE &lt; ROUTINE &lt; URGENT &lt; EMERGENCY
                                        </li>
                                        <li className="flex items-center gap-2">
                                          <CheckCircle2 className="h-4 w-4 text-[#16A34A]" />
                                          Offline resilience: Never fabricates predictions if ML service is unreachable
                                        </li>
                                        <li className="flex items-center gap-2">
                                          <CheckCircle2 className="h-4 w-4 text-[#16A34A]" />
                                          Curated on 56,762 leak-free symptom vectors (StratifiedGroupKFold verified)
                                        </li>
                                      </ul>
                                    </div>

                                    <div className="grid gap-4 sm:grid-cols-2">
                                      <Card className="bg-[#F5F8FC] p-5 border-slate-200/80">
                                        <div className="mb-2.5 flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-[#0D9488]">
                                          <UserCheck className="h-4 w-4" />
                                        </div>
                                        <h3 className="text-sm font-bold text-[#102A43]">Benefits for Patients</h3>
                                        <ul className="mt-2.5 space-y-1.5 text-xs text-[#64748B]">
                                          <li>• Clear next steps in English or Hinglish</li>
                                          <li>• Faster specialist discovery &amp; booking</li>
                                          <li>• Editable OCR report verification</li>
                                        </ul>
                                      </Card>
                                      <Card className="bg-[#F5F8FC] p-5 border-slate-200/80">
                                        <div className="mb-2.5 flex h-9 w-9 items-center justify-center rounded-xl bg-[#E0F2FE] text-[#2563EB]">
                                          <Stethoscope className="h-4 w-4" />
                                        </div>
                                        <h3 className="text-sm font-bold text-[#102A43]">Benefits for Clinicians</h3>
                                        <ul className="mt-2.5 space-y-1.5 text-xs text-[#64748B]">
                                          <li>• Structured pre-visit symptom handoffs</li>
                                          <li>• One-click AI summary verification &amp; edits</li>
                                          <li>• Conflict-free clinic schedule controls</li>
                                        </ul>
                                      </Card>
                                    </div>
                                  </div>

                                  {/* Trust & Privacy Navy Banner */}
                                  <div className="overflow-hidden rounded-3xl bg-gradient-to-br from-[#102A43] via-[#133B5C] to-[#0D9488] p-8 text-white shadow-xl sm:p-12">
                                    <div className="flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-center">
                                      <div className="max-w-2xl space-y-3">
                                        <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-teal-200">
                                          <Lock className="h-3.5 w-3.5" />
                                          Trust, Security &amp; Patient Privacy First
                                        </div>
                                        <h2 className="text-2xl font-extrabold text-white sm:text-3xl">
                                          Protected by Dual OTP Identity, RBAC &amp; Server-Side Isolation
                                        </h2>
                                        <p className="text-sm leading-relaxed text-slate-200">
                                          All AI credentials, JWT refresh families, bcrypt password hashes, and authorized
                                          doctor-patient session mappings remain strictly behind Express RBAC guards.
                                        </p>
                                      </div>
                                      <div className="flex flex-wrap gap-3">
                                        <Button size="lg" variant="primary" onClick={() => navigate("/register")}>
                                          Create Verified Account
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
                                </section>
                              </div>
                            );
}
