import React from "react";
import { Cpu, Database, Lock, Server, ShieldCheck } from "lucide-react";
import { Card, CardContent, CardHeader } from "../../components/ui/Card.jsx";
import { DisclaimerBanner, PageHeader } from "../../components/ui/StateFeedback.jsx";

const ARCHITECTURE_LAYERS = [
  {
    icon: Server,
    title: "1. React + Vite + Tailwind Frontend",
    desc: "Responsive role-based portal for Patients, Doctors, and Admins. Communicates strictly with the Express REST API — never holds AI or database secrets.",
  },
  {
    icon: Lock,
    title: "2. Node.js + Express Application Gateway",
    desc: "Enforces JWT authentication, bcrypt hashing, role-based access control, multi-turn conversation state, independent emergency safety rules, and conflict-safe appointment booking.",
  },
  {
    icon: Cpu,
    title: "3. Python + FastAPI ML & OCR Microservice",
    desc: "Dedicated service for structured symptom vectorization, Scikit-learn Random Forest & Decision Tree classification, and EasyOCR medical document extraction.",
  },
  {
    icon: Database,
    title: "4. MongoDB Atlas Persistence",
    desc: "Stores 11 normalized Mongoose schemas covering users, clinical profiles, triage sessions, conversation turns, appointments, consultation notes, and verified OCR records.",
  },
];

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
      <PageHeader
        title="About Smart Health Triage"
        subtitle="Final-Year B.Tech CSE Capstone Project & Research Prototype"
      />

      <DisclaimerBanner />

      <Card>
        <CardHeader
          title="Research Objective"
          subtitle="Smart Health Triage: A MERN-Based Conversational AI System for Symptom Assessment and Specialist Recommendation"
        />
        <CardContent className="space-y-3 text-sm leading-relaxed text-slate-700">
          <p>
            Many patients struggle to determine whether symptoms require self-care, a routine clinic
            visit, urgent evaluation, or immediate emergency care—and which medical specialist to
            consult first. Smart Health Triage explores a safe, multi-layered architecture combining
            conversational symptom gathering, deterministic red-flag safety checks, and supervised
            machine learning.
          </p>
          <p>
            Unlike single-prompt symptom checkers, our system guides patients through a controlled
            multi-turn state machine, supports both English and Hindi/Hinglish descriptions, applies
            conservative urgency escalation, and delivers concise AI-labelled handoff summaries to
            doctors prior to consultation.
          </p>
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2">
        {ARCHITECTURE_LAYERS.map(({ icon: Icon, title, desc }) => (
          <Card key={title} className="p-5">
            <div className="mb-3 inline-flex rounded-lg bg-sky-50 p-2 text-sky-700">
              <Icon className="h-5 w-5" />
            </div>
            <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{desc}</p>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader title="Safety & Ethical Guardrails" />
        <CardContent className="grid gap-3 text-xs text-slate-700 sm:grid-cols-2">
          <div className="flex items-start gap-2">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" />
            <span>Emergency red-flag rules run independently of LLM output and can never be downgraded.</span>
          </div>
          <div className="flex items-start gap-2">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" />
            <span>ML classifier outputs are never presented as calibrated diagnostic probabilities.</span>
          </div>
          <div className="flex items-start gap-2">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" />
            <span>OCR extracted text always requires explicit patient review and verification.</span>
          </div>
          <div className="flex items-start gap-2">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" />
            <span>Doctor summaries explicitly flag AI-generated sections for clinician verification.</span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
