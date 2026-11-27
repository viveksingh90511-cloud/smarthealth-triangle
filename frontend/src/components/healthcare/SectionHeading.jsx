import React from "react";

export default function SectionHeading({
  eyebrow,
  title,
  subtitle,
  align = "left",
  className = "",
}) {
  const alignClass = align === "center" ? "text-center mx-auto" : "text-left";
  return (
    <div className={`max-w-2xl ${alignClass} ${className}`}>
      {eyebrow && (
        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#2563EB]">
          {eyebrow}
        </p>
      )}
      <h2 className="mt-1.5 font-[var(--font-display)] text-2xl font-extrabold tracking-tight text-[#102A43] sm:text-3xl">
        {title}
      </h2>
      {subtitle && (
        <p className="mt-2 text-sm leading-relaxed text-slate-600">{subtitle}</p>
      )}
    </div>
  );
}
