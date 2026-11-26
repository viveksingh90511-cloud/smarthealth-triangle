import React from "react";

export function Card({ children, hoverable = false, className = "" }) {
  return (
    <div
      className={`rounded-2xl border border-slate-200/80 bg-white/90 backdrop-blur-md shadow-[0_2px_8px_-2px_rgba(16,42,67,0.06),0_12px_28px_-12px_rgba(16,42,67,0.08)] ${
        hoverable ? "sht-card-hover hover:border-[#4F46E5]/35" : ""
      } ${className}`}
    >
      {children}
    </div>
  );
}

export function CardHeader({ title, subtitle, action, className = "" }) {
  return (
    <div
      className={`flex flex-wrap items-start justify-between gap-3 border-b border-slate-100/90 bg-gradient-to-r from-slate-50/60 to-transparent px-6 py-4 ${className}`}
    >
      <div>
        <h3 className="text-base font-bold text-[#102A43]">{title}</h3>
        {subtitle && <p className="mt-0.5 text-xs text-[#64748B]">{subtitle}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function CardContent({ children, className = "" }) {
  return <div className={`p-6 ${className}`}>{children}</div>;
}
