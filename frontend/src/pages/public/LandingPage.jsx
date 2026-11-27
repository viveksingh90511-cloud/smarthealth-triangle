import React from "react";
import { useNavigate } from "react-router-dom";
import { Activity, ArrowRight } from "lucide-react";
import ClinicalIntakePreview from "../../components/healthcare/ClinicalIntakePreview.jsx";
import HospitalPhotoSlideshow from "../../components/healthcare/HospitalPhotoSlideshow.jsx";
import PhotoCard from "../../components/healthcare/PhotoCard.jsx";
import TrustDisclaimerBar from "../../components/healthcare/TrustDisclaimerBar.jsx";
import { useAuth } from "../../context/AuthContext.jsx";

const FACILITY_PHOTOS = [
  {
    src: "/images/hospital-hero.jpg",
    alt: "Modern sunlit hospital exterior and glass atrium",
    badge: "Modern Hospital",
    caption: "24/7 Clinical Care & Digital Triage Coordination",
  },
  {
    src: "/images/doctor-consultation.jpg",
    alt: "Specialist doctor reviewing health insights with a patient",
    badge: "Verified Specialists",
    caption: "Structured Pre-Consultation Handoff for Doctors",
  },
  {
    src: "/images/medical-equipment.jpg",
    alt: "Modern hospital diagnostic room with stethoscope and vital monitor",
    badge: "Clinical Diagnostics",
    caption: "Automated Lab OCR & Safety Screening Integration",
  },
];

export default function LandingPage() {
  const navigate = useNavigate();
  const { loginAsPreviewRole, allowPreviewMode } = useAuth();

  const handleQuickDemo = (role) => {
    loginAsPreviewRole(role);
    navigate(`/${role.toLowerCase()}/dashboard`);
  };

  return (
    <div className="bg-[#F8FAFC] text-[#172B4D]">
      {/* Hero Banner with Vivid Auto-Scrolling Hospital Photography */}
      <section className="relative overflow-hidden bg-slate-900">
        <HospitalPhotoSlideshow
          intervalMs={4000}
          showIndicators
          overlayClassName="bg-gradient-to-r from-slate-950/75 via-slate-900/55 to-slate-900/35"
        />
        <div className="container-xl relative z-10 px-4 py-10 sm:px-6 lg:py-16">
          <div className="row g-4 g-lg-5 align-items-center">
            {/* Left Hero Copy */}
            <div className="col-12 col-lg-6">
              <div className="inline-flex max-w-full items-center gap-2 rounded-full border border-white/25 bg-slate-900/55 px-3.5 py-1.5 text-xs font-semibold text-cyan-200 backdrop-blur-sm">
                <Activity className="h-3.5 w-3.5 shrink-0 text-teal-300" />
                <span className="truncate">Safety-First Conversational AI · MERN + FastAPI ML</span>
              </div>

              <h1 className="mt-4 font-[var(--font-display)] text-3xl font-extrabold leading-[1.1] tracking-tight text-white sm:mt-5 sm:text-5xl">
                Your Health,{" "}
                <span className="bg-gradient-to-r from-sky-300 to-teal-300 bg-clip-text text-transparent">
                  Smarter Decisions.
                </span>
              </h1>

              <p className="mt-4 max-w-xl text-sm leading-relaxed text-slate-100 sm:text-base">
                Describe symptoms naturally in English or Hindi/Hinglish. Smart Health Triage
                conducts structured multi-turn pre-consultation intake, runs independent emergency
                safety screening, and guides you to verified specialists with transparent ML
                insights.
              </p>

              <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                <button
                  type="button"
                  onClick={() => navigate("/register")}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#0D9488] px-5 py-3 text-sm font-bold text-white shadow-md transition-opacity hover:opacity-95 sm:w-auto"
                >
                  <span>Start Patient Registration</span>
                  <ArrowRight className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={() => navigate("/about")}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-white/30 bg-white/15 px-5 py-3 text-sm font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/25 sm:w-auto"
                >
                  Explore Architecture
                </button>
              </div>
            </div>

            {/* Right Clinical Intake Preview Card */}
            <div className="col-12 col-lg-6">
              <ClinicalIntakePreview />
            </div>
          </div>
        </div>
      </section>

      {/* Static Healthcare Photography Showcase + Trust Disclaimer */}
      <section className="container-xl px-4 py-10 sm:px-6">
        <div className="row g-3 g-md-4">
          {FACILITY_PHOTOS.map((photo, idx) => (
            <div key={photo.src} className="col-12 col-md-4">
              <PhotoCard
                src={photo.src}
                alt={photo.alt}
                badge={photo.badge}
                caption={photo.caption}
                priority={idx === 0}
              />
            </div>
          ))}
        </div>

        <div className="mt-8">
          <TrustDisclaimerBar
            allowPreviewMode={allowPreviewMode}
            onQuickDemo={handleQuickDemo}
            onSignIn={() => navigate("/login")}
          />
        </div>
      </section>
    </div>
  );
}
