import React from "react";
import AnimatedNumber from "../motion/AnimatedNumber.jsx";
import TiltCard3D from "../motion/TiltCard3D.jsx";

const ACCENT_STYLES = {
  teal: {
    icon: "bg-gradient-to-br from-[#0D9488] to-[#06B6D4] text-white shadow-[0_6px_16px_-4px_rgba(13,148,136,0.45)]",
    bar: "from-[#0D9488] via-[#06B6D4] to-transparent",
    glow: "teal",
  },
  sky: {
    icon: "bg-gradient-to-br from-[#2563EB] to-[#06B6D4] text-white shadow-[0_6px_16px_-4px_rgba(37,99,235,0.45)]",
    bar: "from-[#2563EB] via-[#38BDF8] to-transparent",
    glow: "cyan",
  },
  blue: {
    icon: "bg-gradient-to-br from-[#4F46E5] to-[#2563EB] text-white shadow-[0_6px_16px_-4px_rgba(79,70,229,0.45)]",
    bar: "from-[#4F46E5] via-[#2563EB] to-transparent",
    glow: "indigo",
  },
  navy: {
    icon: "bg-gradient-to-br from-[#0B1730] to-[#1E3A5F] text-cyan-300 shadow-[0_6px_16px_-4px_rgba(16,42,67,0.45)]",
    bar: "from-[#102A43] via-[#4F46E5] to-transparent",
    glow: "indigo",
  },
  amber: {
    icon: "bg-gradient-to-br from-[#F59E0B] to-[#F97316] text-white shadow-[0_6px_16px_-4px_rgba(245,158,11,0.45)]",
    bar: "from-[#F59E0B] via-[#FB923C] to-transparent",
    glow: "cyan",
  },
  red: {
    icon: "bg-gradient-to-br from-[#DC2626] to-[#E11D48] text-white shadow-[0_6px_16px_-4px_rgba(220,38,38,0.45)]",
    bar: "from-[#DC2626] via-[#FB7185] to-transparent",
    glow: "violet",
  },
};

export default function StatCard({ label, value, helper, icon: Icon, accent = "teal" }) {
  const style = ACCENT_STYLES[accent] || ACCENT_STYLES.teal;

  return (
    <TiltCard3D
      intensity={5}
      glow={style.glow}
      className="rounded-2xl border border-slate-200/80 bg-white/92 p-5 backdrop-blur-md shadow-[0_2px_8px_-2px_rgba(16,42,67,0.06),0_12px_28px_-12px_rgba(16,42,67,0.08)] hover:border-[#4F46E5]/30 hover:shadow-[0_18px_36px_-12px_rgba(16,42,67,0.14)]"
    >
      <span
        aria-hidden="true"
        className={`absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r ${style.bar}`}
      />
      <div className="relative z-20 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">{label}</p>
          <p className="mt-2 truncate font-[var(--font-display)] text-2xl font-extrabold tabular-nums text-[#102A43]">
            <AnimatedNumber value={value} />
          </p>
          {helper && <p className="mt-1 truncate text-xs text-[#64748B]">{helper}</p>}
        </div>
        {Icon && (
          <div className={`shrink-0 rounded-xl p-2.5 ${style.icon}`}>
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>
    </TiltCard3D>
  );
}
