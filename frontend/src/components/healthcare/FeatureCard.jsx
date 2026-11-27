import React from "react";

export default function FeatureCard({
  index,
  badge,
  icon: Icon,
  tone = "from-[#2563EB] to-[#0D9488]",
  title,
  desc,
  tags = [],
  active = false,
  onClick,
}) {
  return (
    <div
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onClick={onClick}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      className={`h-full rounded-2xl border bg-white p-6 transition-all duration-200 ${
        onClick ? "cursor-pointer" : ""
      } ${
        active
          ? "border-[#2563EB] shadow-md ring-2 ring-blue-100"
          : "border-slate-200 shadow-xs hover:border-blue-300 hover:shadow-md"
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {Icon && (
            <div
              className={`flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${tone} text-white shadow-xs`}
            >
              <Icon className="h-5 w-5" />
            </div>
          )}
          {index && (
            <span className="font-[var(--font-mono)] text-xs font-bold tracking-wider text-slate-400">
              {index}
            </span>
          )}
        </div>
        {badge && (
          <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-600">
            {badge}
          </span>
        )}
      </div>

      <h3 className="mt-4 text-base font-bold text-[#102A43]">{title}</h3>
      <p className="mt-2 text-xs leading-relaxed text-slate-600 sm:text-sm">{desc}</p>

      {tags.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-1.5">
          {tags.map((tag) => (
            <span
              key={tag}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700"
            >
              {tag}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
