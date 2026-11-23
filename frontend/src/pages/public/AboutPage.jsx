import React from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Cpu, Database, Lock, Server, ShieldCheck } from "lucide-react";
import Button from "../../components/ui/Button.jsx";
import { Card, CardContent, CardHeader } from "../../components/ui/Card.jsx";
import { DisclaimerBanner, PageHeader } from "../../components/ui/StateFeedback.jsx";

const ARCHITECTURE_LAYERS = [
  {
    icon: Server,
    tone: "bg-[#E0F2FE] text-[#2563EB]",
    title: "1. React + Vite + Tailwind Frontend",
    desc: "Responsive role-based portal for Patients, Doctors, and Admins. Communicates strictly with the Express REST API — never holds AI or database secrets.",
  },
  {
    icon: Lock,
    tone: "bg-teal-50 text-[#0D9488]",
    title: "2. Node.js + Express Application Gateway",
    desc: "Enforces JWT authentication, bcrypt hashing, RBAC, multi-turn conversation state, independent emergency safety rules, and conflict-locked booking.",
  },
  {
    icon: Cpu,
    tone: "bg-sky-50 text-[#2563EB]",
    title: "3. Python + FastAPI ML & OCR Microservice",
    desc: "Serves calibrated BernoulliNB_alpha0.1 predictions (60 diseases, 179 symptoms), Shannon entropy uncertainty, local log-odds attributions, and PDF/image extraction.",
  },
  {
    icon: Database,
    tone: "bg-slate-100 text-[#102A43]",
    title: "4. MongoDB Persistence Layer",
    desc: "Stores 13 Mongoose schemas covering users, clinical profiles, triage sessions, turns, ML results, appointments, consultation notes, and OCR documents.",
  },
];

export default function AboutPage() {
  const navigate = useNavigate();

  return (
      <div className="mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6 lg:px-8 animate-fade-in-up">
        <PageHeader
          eyebrow="Platform Architecture & Safety"
          title="About Smart Health Triage"
          subtitle="Final-Year B.Tech CSE Capstone Project & Healthcare AI Research Prototype"
          action={
            <Button size="sm" onClick={() => navigate("/register")}>
              Try Live Assessment
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          }
        />

        <DisclaimerBanner />

        <Card>
          <CardHeader
            title="Research Objective"
            subtitle="Smart Health Triage: A MERN-Based Conversational AI System for Symptom Assessment and Specialist Recommendation"
          />
            <CardContent className="space-y-3 text-sm leading-relaxed text-[#172B4D]">
              <p>
                Many patients struggle to determine whether symptoms require self-care, a routine clinic
                visit, urgent evaluation, or immediate emergency care—and which medical specialist to
                consult first. Smart Health Triage explores a safe, multi-layered architecture combining
                conversational symptom gathering, deterministic red-flag safety checks, and supervised
                machine learning.
              </p>
                <p className="text-[#64748B]">
                  Unlike single-prompt symptom checkers, our system guides patients through a controlled
                  multi-turn state machine, supports English and Hindi/Hinglish descriptions, applies
                  conservative urgency escalation, and delivers concise AI-labelled handoff summaries to
                  doctors prior to consultation.
                </p>
            </CardContent>
        </Card>

        <div className="grid gap-4 sm:grid-cols-2">
                {ARCHITECTURE_LAYERS.map(({ icon: Icon, tone, title, desc }) => (
                  <Card key={title} hoverable className="p-6">
                    <div className={`mb-3.5 inline-flex rounded-xl p-2.5 ${tone}`}>
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="text-sm font-bold text-[#102A43]">{title}</h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#64748B]">{desc}</p>
                  </Card>
                ))}
              </div>

              <Card>
                    <CardHeader title="Safety & Ethical Guardrails" subtitle="Hard-enforced invariants across every workflow" />
                    <CardContent className="grid gap-3.5 text-xs text-[#172B4D] sm:grid-cols-2">
                      <div className="flex items-start gap-2.5 rounded-xl bg-[#F5F8FC] p-3">
                        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#0D9488]" />
                        <span>Emergency red-flag rules run independently of LLM output and can never be downgraded.</span>
                      </div>
                        <div className="flex items-start gap-2.5 rounded-xl bg-[#F5F8FC] p-3">
                          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#0D9488]" />
                          <span>ML classifier probabilities are explicitly labelled as non-diagnostic pattern indicators.</span>
                        </div>
                          <div className="flex items-start gap-2.5 rounded-xl bg-[#F5F8FC] p-3">
                            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#0D9488]" />
                            <span>OCR extracted text always requires explicit patient review and verification before doctor use.</span>
                          </div>
                            <div className="flex items-start gap-2.5 rounded-xl bg-[#F5F8FC] p-3">
                              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#0D9488]" />
                              <span>Doctor summaries explicitly flag AI-generated sections for clinician verification.</span>
                            </div>
                          </CardContent>
                        </Card>
                      </div>
                      );
}
