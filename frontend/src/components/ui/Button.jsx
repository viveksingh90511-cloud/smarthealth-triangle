import React from "react";
import { Loader2 } from "lucide-react";

const VARIANTS = {
  primary:
    "bg-[#0D9488] text-white hover:bg-[#0F766E] focus:ring-[#0D9488] shadow-[0_2px_8px_-2px_rgba(13,148,136,0.4)] hover:shadow-[0_4px_12px_-2px_rgba(13,148,136,0.45)] active:scale-[0.98]",
  secondary:
    "bg-[#2563EB] text-white hover:bg-[#1D4ED8] focus:ring-[#2563EB] shadow-[0_2px_8px_-2px_rgba(37,99,235,0.4)] hover:shadow-[0_4px_12px_-2px_rgba(37,99,235,0.45)] active:scale-[0.98]",
  navy:
    "bg-[#102A43] text-white hover:bg-[#1E3A5F] focus:ring-[#102A43] shadow-xs active:scale-[0.98]",
  outline:
    "border border-slate-300 bg-white text-[#172B4D] hover:border-slate-400 hover:bg-[#F5F8FC] focus:ring-[#2563EB] active:scale-[0.99]",
  ghost:
    "text-[#64748B] hover:bg-slate-100 hover:text-[#102A43] focus:ring-slate-400",
  danger:
    "bg-[#DC2626] text-white hover:bg-[#B91C1C] focus:ring-[#DC2626] shadow-xs active:scale-[0.98]",
};

const SIZES = {
  sm: "px-3.5 py-1.5 text-xs rounded-xl",
  md: "px-4 py-2.5 text-sm rounded-xl",
  lg: "px-5 py-3 text-sm rounded-xl",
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
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 font-semibold transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-55 ${VARIANTS[variant] || VARIANTS.primary} ${SIZES[size] || SIZES.md} ${className}`}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
}
