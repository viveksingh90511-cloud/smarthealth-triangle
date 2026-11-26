import React from "react";

const TONES = {
  slate: "bg-slate-100/90 text-[#475569] border-slate-200/90",
  teal: "bg-teal-50/95 text-[#0D9488] border-teal-200/80 shadow-[0_1px_4px_rgba(13,148,136,0.08)]",
  sky: "bg-sky-50/95 text-[#2563EB] border-sky-200/80 shadow-[0_1px_4px_rgba(37,99,235,0.08)]",
  blue: "bg-indigo-50/95 text-[#4F46E5] border-indigo-200/80 shadow-[0_1px_4px_rgba(79,70,229,0.08)]",
  navy: "bg-[#0B1730] text-cyan-200 border-[#1E3A5F]",
  emerald: "bg-emerald-50/95 text-[#16A34A] border-emerald-200/80 shadow-[0_1px_4px_rgba(22,163,74,0.08)]",
  amber: "bg-amber-50/95 text-amber-800 border-amber-200/80",
  red: "bg-red-50/95 text-[#DC2626] border-red-200/80 shadow-[0_1px_4px_rgba(220,38,38,0.1)]",
};

export function Badge({ children, tone = "slate", className = "" }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold backdrop-blur-xs transition-colors ${TONES[tone] || TONES.slate} ${className}`}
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
