import React from "react";
import HospitalPhotoSlideshow, {
  DEFAULT_HOSPITAL_SLIDES,
} from "../healthcare/HospitalPhotoSlideshow.jsx";

const BACKDROP_VARIANTS = {
  HERO: {
    image: "/images/hospital-hero.jpg",
  },
  PATIENT_DASHBOARD: {
    image: "/images/patient-care.jpg",
  },
  PATIENT_TRIAGE: {
    image: "/images/medical-equipment.jpg",
  },
  PATIENT_TOOLS: {
    image: "/images/doctor-consultation.jpg",
  },
  DOCTOR_DASHBOARD: {
    image: "/images/doctor-consultation.jpg",
  },
  DOCTOR_CLINICAL: {
    image: "/images/doctor-team.jpg",
  },
  ADMIN_DASHBOARD: {
    image: "/images/hospital-operations.jpg",
  },
  ADMIN_NETWORK: {
    image: "/images/hospital-hero.jpg",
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

  if (path.includes("/triage")) {
    return "PATIENT_TRIAGE";
  }
  if (path.includes("/doctors") || path.includes("/appointments") || path.includes("/reports")) {
    return "PATIENT_TOOLS";
  }
  return "PATIENT_DASHBOARD";
}

function buildOrderedSlides(primaryImage) {
  const primary =
    DEFAULT_HOSPITAL_SLIDES.find((s) => s.src === primaryImage) || { src: primaryImage, alt: "" };
  const rest = DEFAULT_HOSPITAL_SLIDES.filter((s) => s.src !== primaryImage);
  return [primary, ...rest];
}

/**
 * Lightweight auto-changing hospital photography backdrop for Auth and Portal views.
 */
export default function DashboardBackdrop({
  role = "PATIENT",
  pathname = "",
  fixed = true,
  className = "",
}) {
  const variantKey = resolveBackdropVariant(role, pathname);
  const cfg = BACKDROP_VARIANTS[variantKey] || BACKDROP_VARIANTS.PATIENT_DASHBOARD;
  const positionClass = fixed ? "fixed inset-0 z-0" : "absolute inset-0 z-0";
  const isAuth = String(role || "").toUpperCase() === "AUTH";
  const slides = buildOrderedSlides(cfg.image);

  return (
    <div
      aria-hidden={!isAuth}
      data-backdrop-variant={variantKey}
      data-backdrop-image={cfg.image}
      className={`pointer-events-none overflow-hidden bg-[#F4F7FC] ${positionClass} ${className}`}
    >
      <HospitalPhotoSlideshow
        images={slides}
        intervalMs={4500}
        activeOpacityClass={isAuth ? "opacity-100" : "opacity-30"}
        overlayClassName={
          isAuth
            ? "bg-gradient-to-br from-slate-900/45 via-slate-900/25 to-teal-950/45"
            : "bg-gradient-to-b from-white/55 via-[#F4F7FC]/65 to-[#F4F7FC]/80"
        }
        showIndicators={isAuth}
      />
    </div>
  );
}
