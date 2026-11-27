import React from "react";

const ACCENT_STYLES = {
  teal: {
    icon: "bg-gradient-to-br from-[#0D9488] to-[#06B6D4] text-white shadow-xs",
    bar: "from-[#0D9488] via-[#06B6D4] to-transparent",
  },
  sky: {
    icon: "bg-gradient-to-br from-[#2563EB] to-[#06B6D4] text-white shadow-xs",
    bar: "from-[#2563EB] via-[#38BDF8] to-transparent",
  },
  blue: {
    icon: "bg-gradient-to-br from-[#4F46E5] to-[#2563EB] text-white shadow-xs",
    bar: "from-[#4F46E5] via-[#2563EB] to-transparent",
  },
  navy: {
    icon: "bg-gradient-to-br from-[#0F172A] to-[#1E3A5F] text-cyan-200 shadow-xs",
    bar: "from-[#102A43] via-[#2563EB] to-transparent",
  },
  amber: {
    icon: "bg-gradient-to-br from-[#F59E0B] to-[#F97316] text-white shadow-xs",
    bar: "from-[#F59E0B] via-[#FB923C] to-transparent",
  },
  red: {
    icon: "bg-gradient-to-br from-[#DC2626] to-[#E11D48] text-white shadow-xs",
    bar: "from-[#DC2626] via-[#FB7185] to-transparent",
  },
};

export default function StatCard({ label, value, helper, icon: Icon, accent = "teal" }) {
  const style = ACCENT_STYLES[accent] || ACCENT_STYLES.teal;

  return (
    <div className="sht-cinema-card sht-card-hover relative overflow-hidden rounded-2xl p-5">
      <span
        aria-hidden="true"
        className={`absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r ${style.bar}`}
      />
      <div className="relative z-10 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">{label}</p>
          <p className="mt-2 truncate font-[var(--font-display)] text-2xl font-extrabold tabular-nums text-[#102A43]">
            {value}
          </p>
          {helper && <p className="mt-1 truncate text-xs text-[#64748B]">{helper}</p>}
        </div>
        {Icon && (
          <div className={`shrink-0 rounded-xl p-2.5 ${style.icon}`}>
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>
    </div>
  );
}
