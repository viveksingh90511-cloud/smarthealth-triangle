import React from "react";

const TONES = {
  slate: "bg-slate-100 text-slate-700 border-slate-200",
  teal: "bg-teal-50 text-teal-700 border-teal-200",
  sky: "bg-sky-50 text-sky-700 border-sky-200",
  emerald: "bg-emerald-50 text-emerald-700 border-emerald-200",
  amber: "bg-amber-50 text-amber-800 border-amber-200",
  red: "bg-red-50 text-red-700 border-red-200",
};

export function Badge({ children, tone = "slate", className = "" }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${TONES[tone] || TONES.slate} ${className}`}
    >
      {children}
    </span>
  );
}

const URGENCY_CONFIG = {
  SELF_CARE: { label: "SELF CARE", tone: "emerald" },
  ROUTINE: { label: "ROUTINE", tone: "sky" },
  URGENT: { label: "URGENT", tone: "amber" },
  EMERGENCY: { label: "EMERGENCY", tone: "red" },
};

export function UrgencyBadge({ urgency }) {
  const cfg = URGENCY_CONFIG[urgency] || { label: urgency || "UNKNOWN", tone: "slate" };
  return <Badge tone={cfg.tone}>{cfg.label}</Badge>;
}

const STATUS_TONES = {
  ACTIVE: "emerald",
  VERIFIED: "emerald",
  VERIFIED_BY_PATIENT: "emerald",
  CONFIRMED: "teal",
  BOOKED: "sky",
  COMPLETED: "slate",
  PENDING: "amber",
  PENDING_VERIFICATION: "amber",
  CANCELLED: "red",
  REJECTED: "red",
};

export function StatusBadge({ status }) {
  const label = String(status || "").replaceAll("_", " ");
  return <Badge tone={STATUS_TONES[status] || "slate"}>{label}</Badge>;
}
