import React from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Cpu, Database, Lock, Server, ShieldCheck } from "lucide-react";
import ScrollReveal from "../../components/motion/ScrollReveal.jsx";
import TiltCard3D from "../../components/motion/TiltCard3D.jsx";
import Button from "../../components/ui/Button.jsx";
import { Card, CardContent, CardHeader } from "../../components/ui/Card.jsx";
import { DisclaimerBanner, PageHeader } from "../../components/ui/StateFeedback.jsx";

const ARCHITECTURE_LAYERS = [
  {
    icon: Server,
    tone: "bg-gradient-to-br from-[#4F46E5] to-[#2563EB] text-white",
    glow: "indigo",
    title: "1. React + Vite + Tailwind Frontend",
    desc: "Responsive role-based portal for Patients, Doctors, and Admins. Communicates strictly with the Express REST API — never holds AI or database secrets.",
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
    desc: "Serves calibrated BernoulliNB_alpha0.1 predictions (60 diseases, 179 symptoms), Shannon entropy uncertainty, local log-odds attributions, and PDF/image extraction.",
  },
  {
    icon: Database,
    tone: "bg-gradient-to-br from-[#0B1730] to-[#4F46E5] text-white",
    glow: "violet",
    title: "4. MongoDB Persistence Layer",
    desc: "Stores Mongoose schemas covering users, clinical profiles, triage sessions, turns, ML results, appointments, consultation notes, and OCR documents.",
  },
];

export default function AboutPage() {
  const navigate = useNavigate();

  return (
    <div className="sht-mesh-light">
      <div className="animate-fade-in-up mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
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

        <ScrollReveal>
          <Card>
            <CardHeader
              title="Research Objective"
              subtitle="Smart Health Triage: A MERN-Based Conversational AI System for Symptom Assessment and Specialist Recommendation"
            />
            <CardContent className="space-y-3 text-sm leading-relaxed text-[#172B4D]">
              <p>
                Many patients struggle to determine whether symptoms require self-care, a routine
                clinic visit, urgent evaluation, or immediate emergency care—and which medical
                specialist to consult first. Smart Health Triage explores a safe, multi-layered
                architecture combining conversational symptom gathering, deterministic red-flag
                safety checks, and supervised machine learning.
              </p>
              <p className="text-[#64748B]">
                Unlike single-prompt symptom checkers, our system guides patients through a
                controlled multi-turn state machine, supports English and Hindi/Hinglish
                descriptions, applies conservative urgency escalation, and delivers concise
                AI-labelled handoff summaries to doctors prior to consultation.
              </p>
            </CardContent>
          </Card>
        </ScrollReveal>

        <div className="grid gap-4 sm:grid-cols-2">
          {ARCHITECTURE_LAYERS.map(({ icon: Icon, tone, glow, title, desc }, idx) => (
            <ScrollReveal key={title} delay={idx * 70}>
              <TiltCard3D
                intensity={6}
                glow={glow}
                className="h-full rounded-2xl border border-slate-200/80 bg-white/92 p-6 backdrop-blur-md shadow-[0_6px_24px_-10px_rgba(16,42,67,0.08)] hover:border-[#4F46E5]/35"
              >
                <div className="relative z-20">
                  <div className={`mb-3.5 inline-flex rounded-xl p-2.5 shadow-sm ${tone}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-sm font-bold text-[#102A43]">{title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#64748B]">{desc}</p>
                </div>
              </TiltCard3D>
            </ScrollReveal>
          ))}
        </div>

        <ScrollReveal>
          <Card>
            <CardHeader
              title="Safety & Ethical Guardrails"
              subtitle="Hard-enforced invariants across every workflow"
            />
            <CardContent className="grid gap-3.5 text-xs text-[#172B4D] sm:grid-cols-2">
              <div className="flex items-start gap-2.5 rounded-xl border border-slate-200/70 bg-[#F4F7FC] p-3">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#0D9488]" />
                <span>
                  Emergency red-flag rules run independently of LLM output and can never be
                  downgraded.
                </span>
              </div>
              <div className="flex items-start gap-2.5 rounded-xl border border-slate-200/70 bg-[#F4F7FC] p-3">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#0D9488]" />
                <span>
                  ML classifier probabilities are explicitly labelled as non-diagnostic pattern
                  indicators.
                </span>
              </div>
              <div className="flex items-start gap-2.5 rounded-xl border border-slate-200/70 bg-[#F4F7FC] p-3">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#0D9488]" />
                <span>
                  OCR extracted text always requires explicit patient review and verification before
                  doctor use.
                </span>
              </div>
              <div className="flex items-start gap-2.5 rounded-xl border border-slate-200/70 bg-[#F4F7FC] p-3">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#0D9488]" />
                <span>
                  Doctor summaries explicitly flag AI-generated sections for clinician verification.
                </span>
              </div>
            </CardContent>
          </Card>
        </ScrollReveal>
      </div>
    </div>
  );
}
