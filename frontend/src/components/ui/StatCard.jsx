import React from "react";
import { motion, useReducedMotion } from "framer-motion";
import AnimatedNumber from "../motion/AnimatedNumber.jsx";

const ACCENT_STYLES = {
  teal: {
    icon: "bg-gradient-to-br from-[#0D9488] to-[#06B6D4] text-white shadow-[0_6px_16px_-4px_rgba(13,148,136,0.45)]",
    bar: "from-[#0D9488] via-[#06B6D4] to-transparent",
  },
  sky: {
    icon: "bg-gradient-to-br from-[#2563EB] to-[#06B6D4] text-white shadow-[0_6px_16px_-4px_rgba(37,99,235,0.45)]",
    bar: "from-[#2563EB] via-[#38BDF8] to-transparent",
  },
  blue: {
    icon: "bg-gradient-to-br from-[#4F46E5] to-[#2563EB] text-white shadow-[0_6px_16px_-4px_rgba(79,70,229,0.45)]",
    bar: "from-[#4F46E5] via-[#2563EB] to-transparent",
  },
  navy: {
    icon: "bg-gradient-to-br from-[#0B1730] to-[#1E3A5F] text-cyan-300 shadow-[0_6px_16px_-4px_rgba(16,42,67,0.45)]",
    bar: "from-[#102A43] via-[#4F46E5] to-transparent",
  },
  amber: {
    icon: "bg-gradient-to-br from-[#F59E0B] to-[#F97316] text-white shadow-[0_6px_16px_-4px_rgba(245,158,11,0.45)]",
    bar: "from-[#F59E0B] via-[#FB923C] to-transparent",
  },
  red: {
    icon: "bg-gradient-to-br from-[#DC2626] to-[#E11D48] text-white shadow-[0_6px_16px_-4px_rgba(220,38,38,0.45)]",
    bar: "from-[#DC2626] via-[#FB7185] to-transparent",
  },
};

export default function StatCard({ label, value, helper, icon: Icon, accent = "teal" }) {
  const style = ACCENT_STYLES[accent] || ACCENT_STYLES.teal;
  const reduceMotion = useReducedMotion() || import.meta.env.MODE === "test";

  return (
    <motion.div
      initial={reduceMotion ? false : { opacity: 0, y: 12 }}
      animate={reduceMotion ? undefined : { opacity: 1, y: 0 }}
      whileHover={reduceMotion ? undefined : { y: -3, transition: { duration: 0.18 } }}
      transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
      className="sht-cinema-card relative overflow-hidden rounded-2xl p-5 transition-colors hover:border-cyan-300/70 hover:shadow-[0_24px_48px_-14px_rgba(2,6,23,0.55)]"
    >
      <span
        aria-hidden="true"
        className={`absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r ${style.bar}`}
      />
      <div className="relative z-10 flex items-start justify-between gap-3">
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
    </motion.div>
  );
}
