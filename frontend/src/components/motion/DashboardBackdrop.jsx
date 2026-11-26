import React from "react";
import CinematicScene3D from "./CinematicScene3D.jsx";

const BACKDROP_CONFIG = {
  HERO: {
    image: "/visuals/hero-3d-neural.jpg",
    sceneMode: "hero",
    veil: "from-[#040916]/72 via-[#061028]/58 to-[#040916]/88",
    orbPrimary: "bg-[#4F46E5]/30",
    orbSecondary: "bg-[#06B6D4]/25",
  },
  PATIENT: {
    image: "/visuals/bg-patient-3d.jpg",
    sceneMode: "patient",
    veil: "from-[#040D1C]/74 via-[#07162E]/62 to-[#040916]/84",
    orbPrimary: "bg-[#06B6D4]/24",
    orbSecondary: "bg-[#0D9488]/22",
  },
  DOCTOR: {
    image: "/visuals/bg-doctor-3d.jpg",
    sceneMode: "doctor",
    veil: "from-[#050B1E]/76 via-[#081330]/62 to-[#040916]/86",
    orbPrimary: "bg-[#2563EB]/25",
    orbSecondary: "bg-[#4F46E5]/24",
  },
  ADMIN: {
    image: "/visuals/bg-admin-3d.jpg",
    sceneMode: "admin",
    veil: "from-[#050817]/78 via-[#0B112B]/66 to-[#040916]/88",
    orbPrimary: "bg-[#7C3AED]/25",
    orbSecondary: "bg-[#06B6D4]/20",
  },
};

/**
 * Full-bleed animated cinema backdrop pairing a Ken Burns looping 3D visual
 * with a live 60fps perspective-projected 3D canvas overlay per portal role.
 */
export default function DashboardBackdrop({
  role = "PATIENT",
  enabled = true,
  fixed = true,
  className = "",
}) {
  const cfg = BACKDROP_CONFIG[String(role || "PATIENT").toUpperCase()] || BACKDROP_CONFIG.PATIENT;
  const positionClass = fixed ? "fixed inset-0 z-0" : "absolute inset-0 z-0";

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none overflow-hidden bg-[#040916] ${positionClass} ${className}`}
    >
      {/* Layer 1: High-res bespoke 3D backdrop with continuous Ken Burns cinema motion */}
      <img
        src={cfg.image}
        alt=""
        loading="eager"
        decoding="async"
        className={`h-full w-full object-cover opacity-85 ${
          enabled ? "animate-cinema-pan" : "scale-105 opacity-45"
        }`}
      />

      {/* Layer 2: Ambient color aurora glows */}
      <div
        className={`animate-orb-drift absolute -top-24 -left-16 h-96 w-96 rounded-full blur-3xl ${cfg.orbPrimary}`}
      />
      <div
        className={`animate-orb-drift absolute right-0 bottom-0 h-[28rem] w-[28rem] rounded-full blur-3xl ${cfg.orbSecondary}`}
        style={{ animationDelay: "-6s" }}
      />

      {/* Layer 3: Real-time 60fps interactive 3D geometry + starfield */}
      {enabled && (
        <div className="absolute inset-0">
          <CinematicScene3D mode={cfg.sceneMode} interactive />
        </div>
      )}

      {/* Layer 4: Subtle holographic light sweep + contrast-preserving obsidian veil */}
      {enabled && (
        <div className="animate-cinema-scan absolute inset-y-0 -left-1/3 w-1/2 bg-gradient-to-r from-transparent via-cyan-300/10 to-transparent" />
      )}
      <div className={`absolute inset-0 bg-gradient-to-br ${cfg.veil}`} />
      <div className="sht-grid-pattern absolute inset-0 opacity-20" />
    </div>
  );
}
