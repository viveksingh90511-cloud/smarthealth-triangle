import React, { useEffect, useState } from "react";

const PARTICLES = [
  { top: "14%", left: "10%", size: "h-1.5 w-1.5", delay: "0s", color: "bg-cyan-400/50" },
  { top: "24%", left: "82%", size: "h-2 w-2", delay: "1.2s", color: "bg-indigo-400/45" },
  { top: "62%", left: "16%", size: "h-1.5 w-1.5", delay: "2.1s", color: "bg-teal-400/45" },
  { top: "74%", left: "78%", size: "h-2 w-2", delay: "0.7s", color: "bg-sky-400/45" },
  { top: "40%", left: "48%", size: "h-1 w-1", delay: "1.8s", color: "bg-violet-400/55" },
  { top: "82%", left: "34%", size: "h-1.5 w-1.5", delay: "2.8s", color: "bg-cyan-300/40" },
];

/**
 * Layered 4D ambient background with animated aurora orbs, subtle tech grid,
 * floating particles, and lightweight pointer parallax.
 */
export default function AmbientBackground({ variant = "dark", interactive = true, className = "" }) {
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  useEffect(() => {
    if (!interactive || import.meta.env.MODE === "test" || typeof window === "undefined") {
      return undefined;
    }
    if (
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return undefined;
    }

    const handleMove = (e) => {
      const x = ((e.clientX / (window.innerWidth || 1)) - 0.5) * 16;
      const y = ((e.clientY / (window.innerHeight || 1)) - 0.5) * 16;
      setOffset({ x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) });
    };

    window.addEventListener("pointermove", handleMove, { passive: true });
    return () => window.removeEventListener("pointermove", handleMove);
  }, [interactive]);

  const isDark = variant === "dark";

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}
    >
      {/* Subtle 3D Grid */}
      <div
        className={`sht-grid-pattern absolute inset-0 ${isDark ? "opacity-35" : "opacity-45"}`}
      />

      {/* Mouse-parallax aurora layer */}
      <div
        className="absolute inset-0 transition-transform duration-500 ease-out"
        style={{ transform: `translate3d(${offset.x}px, ${offset.y}px, 0)` }}
      >
        <div
          className={`animate-orb-drift absolute -top-24 -left-16 h-80 w-80 rounded-full blur-3xl ${
            isDark ? "bg-[#4F46E5]/30" : "bg-[#2563EB]/12"
          }`}
        />
        <div
          className={`animate-orb-drift absolute top-1/4 -right-20 h-96 w-96 rounded-full blur-3xl ${
            isDark ? "bg-[#06B6D4]/22" : "bg-[#0D9488]/12"
          }`}
          style={{ animationDelay: "-5s" }}
        />
        <div
          className={`animate-orb-drift absolute -bottom-24 left-1/3 h-80 w-80 rounded-full blur-3xl ${
            isDark ? "bg-[#7C3AED]/22" : "bg-[#4F46E5]/10"
          }`}
          style={{ animationDelay: "-9s" }}
        />
      </div>

      {/* Subtle floating light particles */}
      {isDark &&
        PARTICLES.map((p, idx) => (
          <span
            key={idx}
            className={`animate-float-slow absolute rounded-full ${p.size} ${p.color}`}
            style={{ top: p.top, left: p.left, animationDelay: p.delay }}
          />
        ))}
    </div>
  );
}
