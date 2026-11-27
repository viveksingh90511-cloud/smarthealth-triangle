import React from "react";
import { Loader2 } from "lucide-react";

const VARIANTS = {
  primary:
    "bg-gradient-to-r from-[#0D9488] to-[#06B6D4] text-white hover:from-[#0F766E] hover:to-[#0891B2] focus:ring-[#06B6D4] shadow-[0_4px_16px_-2px_rgba(13,148,136,0.45)] hover:shadow-[0_8px_24px_-4px_rgba(6,182,212,0.5)] active:scale-[0.97]",
  secondary:
    "bg-gradient-to-r from-[#4F46E5] to-[#2563EB] text-white hover:from-[#4338CA] hover:to-[#1D4ED8] focus:ring-[#4F46E5] shadow-[0_4px_16px_-2px_rgba(79,70,229,0.45)] hover:shadow-[0_8px_24px_-4px_rgba(37,99,235,0.5)] active:scale-[0.97]",
  navy:
    "bg-[#0B1730] text-white border border-white/15 hover:bg-[#102A43] hover:border-cyan-400/40 focus:ring-[#2563EB] shadow-[0_4px_14px_-2px_rgba(6,13,30,0.4)] active:scale-[0.97]",
  outline:
    "border border-slate-300/90 bg-white/85 backdrop-blur-xs text-[#172B4D] hover:border-[#4F46E5]/45 hover:bg-white hover:shadow-xs focus:ring-[#4F46E5] active:scale-[0.98]",
  ghost:
    "text-[#64748B] hover:bg-slate-100/80 hover:text-[#102A43] focus:ring-slate-400 active:scale-[0.98]",
  danger:
    "bg-gradient-to-r from-[#DC2626] to-[#E11D48] text-white hover:from-[#B91C1C] hover:to-[#BE123C] focus:ring-[#DC2626] shadow-[0_4px_14px_-2px_rgba(220,38,38,0.4)] active:scale-[0.97]",
};

const SIZES = {
  sm: "min-h-[38px] sm:min-h-0 px-3.5 py-2 sm:py-1.5 text-xs rounded-xl",
  md: "min-h-[44px] px-4 py-2.5 text-sm rounded-xl",
  lg: "min-h-[48px] px-5.5 py-3 text-sm rounded-xl",
};

export default function Button({
  children,
  variant = "primary",
  size = "md",
  loading = false,
  disabled = false,
  className = "",
  type = "button",
  ...props
}) {
  const showSheen = variant === "primary" || variant === "secondary" || variant === "navy";

  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 font-semibold transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-55 ${showSheen ? "sht-btn-sheen" : ""} ${VARIANTS[variant] || VARIANTS.primary} ${SIZES[size] || SIZES.md} ${className}`}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
}
