import React, { Suspense, lazy, useEffect, useRef } from "react";
import SceneErrorBoundary from "./SceneErrorBoundary.jsx";

const LazyHospitalThreeScene = lazy(() => import("./HospitalThreeScene.jsx"));

const BACKDROP_VARIANTS = {
  HERO: {
    image: "/visuals/hospital-hero-3d.jpg",
    motionClass: "animate-motion-4d-glide",
    sceneMode: "hero",
    veil: "from-[#040916]/72 via-[#061028]/54 to-[#040916]/86",
    orbPrimary: "bg-[#4F46E5]/28",
    orbSecondary: "bg-[#06B6D4]/24",
  },
  PATIENT_DASHBOARD: {
    image: "/visuals/hospital-patient-3d.jpg",
    motionClass: "animate-motion-4d-orbit",
    sceneMode: "patient",
    veil: "from-[#040D1C]/72 via-[#07162E]/56 to-[#040916]/84",
    orbPrimary: "bg-[#06B6D4]/24",
    orbSecondary: "bg-[#0D9488]/22",
  },
  PATIENT_TRIAGE: {
    image: "/visuals/bg-patient-3d.jpg",
    motionClass: "animate-motion-4d-pulse",
    sceneMode: "triage",
    veil: "from-[#04111F]/74 via-[#061B32]/58 to-[#040916]/86",
    orbPrimary: "bg-[#14B8A6]/26",
    orbSecondary: "bg-[#3B82F6]/22",
  },
  PATIENT_TOOLS: {
    image: "/visuals/hero-3d-neural.jpg",
    motionClass: "animate-motion-4d-float",
    sceneMode: "tools",
    veil: "from-[#040B1A]/72 via-[#0A1736]/56 to-[#040916]/85",
    orbPrimary: "bg-[#3B82F6]/24",
    orbSecondary: "bg-[#06B6D4]/24",
  },
  DOCTOR_DASHBOARD: {
    image: "/visuals/hospital-doctor-3d.jpg",
    motionClass: "animate-motion-4d-pulse",
    sceneMode: "doctor",
    veil: "from-[#050B1E]/74 via-[#081330]/58 to-[#040916]/86",
    orbPrimary: "bg-[#2563EB]/25",
    orbSecondary: "bg-[#4F46E5]/24",
  },
  DOCTOR_CLINICAL: {
    image: "/visuals/bg-doctor-3d.jpg",
    motionClass: "animate-motion-4d-float",
    sceneMode: "clinical",
    veil: "from-[#040C1E]/74 via-[#0B1739]/58 to-[#040916]/86",
    orbPrimary: "bg-[#06B6D4]/24",
    orbSecondary: "bg-[#2563EB]/25",
  },
  ADMIN_DASHBOARD: {
    image: "/visuals/hospital-admin-3d.jpg",
    motionClass: "animate-motion-4d-glide",
    sceneMode: "admin",
    veil: "from-[#050817]/76 via-[#0B112B]/62 to-[#040916]/88",
    orbPrimary: "bg-[#7C3AED]/25",
    orbSecondary: "bg-[#06B6D4]/20",
  },
  ADMIN_NETWORK: {
    image: "/visuals/bg-admin-3d.jpg",
    motionClass: "animate-motion-4d-orbit",
    sceneMode: "network",
    veil: "from-[#07071A]/76 via-[#110D33]/60 to-[#040916]/88",
    orbPrimary: "bg-[#6366F1]/26",
    orbSecondary: "bg-[#2DD4BF]/20",
  },
};

export function resolveBackdropVariant(role = "PATIENT", pathname = "") {
  const upperRole = String(role || "PATIENT").toUpperCase();
  const path = String(pathname || "").toLowerCase();

  if (upperRole === "HERO" || upperRole === "AUTH" || upperRole === "ABOUT") {
    return "HERO";
  }
  if (upperRole === "DOCTOR") {
    if (
      path.includes("/appointments") ||
      path.includes("/patients") ||
      path.includes("/availability") ||
      path.includes("/notes")
    ) {
      return "DOCTOR_CLINICAL";
    }
    return "DOCTOR_DASHBOARD";
  }
  if (upperRole === "ADMIN") {
    if (
      path.includes("/users") ||
      path.includes("/doctors") ||
      path.includes("/appointments") ||
      path.includes("/specializations")
    ) {
      return "ADMIN_NETWORK";
    }
    return "ADMIN_DASHBOARD";
  }

  // PATIENT routes
  if (path.includes("/triage")) {
    return "PATIENT_TRIAGE";
  }
  if (path.includes("/doctors") || path.includes("/appointments") || path.includes("/reports")) {
    return "PATIENT_TOOLS";
  }
  return "PATIENT_DASHBOARD";
}

/**
 * Viewport-locked 4D smart hospital backdrop combining route-specific futuristic hospital
 * visuals with 4D perspective CSS keyframes, subtle pointer tilt, and a WebGL Three.js scene.
 */
export default function DashboardBackdrop({
  role = "PATIENT",
  pathname = "",
  enabled = true,
  fixed = true,
  className = "",
}) {
  const variantKey = resolveBackdropVariant(role, pathname);
  const cfg = BACKDROP_VARIANTS[variantKey] || BACKDROP_VARIANTS.PATIENT_DASHBOARD;
  const positionClass = fixed ? "fixed inset-0 z-0" : "absolute inset-0 z-0";
  const isTest = import.meta.env.MODE === "test";
  const allowWebGL = enabled && !isTest;
  const parallaxRef = useRef(null);

  useEffect(() => {
    if (!enabled || isTest || typeof window === "undefined") return undefined;
    if (
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return undefined;
    }

    let rafId = 0;
    let targetX = 0;
    let targetY = 0;

    const applyTransform = () => {
      rafId = 0;
      if (parallaxRef.current) {
        parallaxRef.current.style.transform = `perspective(1200px) rotateX(${(-targetY * 2.2).toFixed(2)}deg) rotateY(${(targetX * 2.6).toFixed(2)}deg) translate3d(${(targetX * -14).toFixed(1)}px, ${(targetY * -10).toFixed(1)}px, 0) scale(1.06)`;
      }
    };

    const onPointerMove = (e) => {
      targetX = e.clientX / (window.innerWidth || 1) - 0.5;
      targetY = e.clientY / (window.innerHeight || 1) - 0.5;
      if (!rafId) rafId = window.requestAnimationFrame(applyTransform);
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [enabled, isTest]);

  return (
    <div
      aria-hidden="true"
      data-backdrop-variant={variantKey}
      data-backdrop-image={cfg.image}
      className={`pointer-events-none overflow-hidden bg-[#040916] ${positionClass} ${className}`}
    >
      {/* Layer 1: Route & Role specific 4D visual with smooth CSS 4D motion + mouse perspective */}
      <div
        ref={parallaxRef}
        className="h-full w-full transition-transform duration-300 ease-out will-change-transform"
      >
        <img
          src={cfg.image}
          alt=""
          loading="eager"
          decoding="async"
          className={`h-full w-full object-cover opacity-90 ${enabled ? cfg.motionClass : "scale-105 opacity-45"
            }`}
        />
      </div>

      {/* Layer 2: Ambient hospital lighting auroras */}
      <div
        className={`animate-orb-drift absolute -top-24 -left-16 h-96 w-96 rounded-full blur-3xl ${cfg.orbPrimary}`}
      />
      <div
        className={`animate-orb-drift absolute right-0 bottom-0 h-[28rem] w-[28rem] rounded-full blur-3xl ${cfg.orbSecondary}`}
        style={{ animationDelay: "-6s" }}
      />

      {/* Layer 3: Lazy-loaded WebGL Three.js + GLSL holographic medical scene */}
      {allowWebGL && (
        <div className="absolute inset-0">
          <SceneErrorBoundary>
            <Suspense fallback={null}>
              <LazyHospitalThreeScene mode={cfg.sceneMode} interactive />
            </Suspense>
          </SceneErrorBoundary>
        </div>
      )}

      {/* Layer 4: Subtle holographic light sweep + contrast-preserving veil */}
      {enabled && (
        <div className="animate-cinema-scan absolute inset-y-0 -left-1/3 w-1/2 bg-gradient-to-r from-transparent via-cyan-300/10 to-transparent" />
      )}
      <div className={`absolute inset-0 bg-gradient-to-br ${cfg.veil}`} />
      <div className="sht-grid-pattern absolute inset-0 opacity-18" />
    </div>
  );
}
