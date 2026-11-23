import React from "react";

const TONES = {
  slate: "bg-slate-100 text-[#64748B] border-slate-200/90",
  teal: "bg-teal-50 text-[#0D9488] border-teal-200/90",
  sky: "bg-[#E0F2FE] text-[#2563EB] border-sky-200/90",
  blue: "bg-[#E0F2FE] text-[#2563EB] border-sky-200/90",
  navy: "bg-[#102A43] text-white border-[#102A43]",
  emerald: "bg-emerald-50 text-[#16A34A] border-emerald-200/90",
  amber: "bg-amber-50 text-amber-800 border-amber-200/90",
  red: "bg-red-50 text-[#DC2626] border-red-200/90",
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
  SUSPENDED: "red",
};

export function StatusBadge({ status }) {
  const label = String(status || "").replaceAll("_", " ");
  return <Badge tone={STATUS_TONES[status] || "slate"}>{label}</Badge>;
}
