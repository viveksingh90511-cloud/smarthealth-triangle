import React, { useEffect, useState } from "react";

export const DEFAULT_HOSPITAL_SLIDES = [
  { src: "/images/hospital-hero.jpg", alt: "Modern sunlit hospital exterior and atrium" },
  { src: "/images/doctor-consultation.jpg", alt: "Specialist doctor consulting with a patient" },
  { src: "/images/medical-equipment.jpg", alt: "Modern clinical diagnostic equipment room" },
  { src: "/images/patient-care.jpg", alt: "Welcoming hospital outpatient reception lounge" },
  { src: "/images/doctor-team.jpg", alt: "Medical specialists collaborating in hospital corridor" },
  { src: "/images/hospital-operations.jpg", alt: "Clinical coordination and healthcare workspace" },
];

function shouldPauseSlideshow() {
  if (import.meta.env.MODE === "test") return true;
  if (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    return true;
  }
  return false;
}

export default function HospitalPhotoSlideshow({
  images = DEFAULT_HOSPITAL_SLIDES,
  intervalMs = 4000,
  activeOpacityClass = "opacity-100",
  overlayClassName = "bg-gradient-to-br from-slate-900/45 via-slate-900/25 to-teal-950/45",
  className = "",
  showIndicators = false,
}) {
  const slides = (images && images.length > 0 ? images : DEFAULT_HOSPITAL_SLIDES).map((item) =>
    typeof item === "string" ? { src: item, alt: "" } : item
  );
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    setActiveIndex(0);
  }, [slides[0]?.src]);

  useEffect(() => {
    if (slides.length <= 1 || shouldPauseSlideshow()) return undefined;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slides.length);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [slides.length, intervalMs]);

  return (
    <div
      aria-hidden={!showIndicators}
      className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}
    >
      <div
        className={`flex h-full w-full transition-transform duration-700 ease-in-out ${activeOpacityClass}`}
        style={{ transform: `translateX(-${activeIndex * 100}%)` }}
      >
        {slides.map((slide, idx) => (
          <img
            key={slide.src}
            src={slide.src}
            alt={slide.alt || ""}
            loading={idx === 0 ? "eager" : "lazy"}
            decoding="async"
            className="h-full w-full shrink-0 object-cover"
          />
        ))}
      </div>

      {overlayClassName && <div className={`absolute inset-0 ${overlayClassName}`} />}

      {showIndicators && slides.length > 1 && (
        <div className="pointer-events-auto absolute right-5 bottom-4 z-20 flex items-center gap-1.5 rounded-full border border-white/25 bg-slate-900/50 px-2.5 py-1.5 backdrop-blur-sm">
          {slides.map((slide, idx) => (
            <button
              key={slide.src}
              type="button"
              aria-label={`Show hospital photo ${idx + 1}`}
              onClick={() => setActiveIndex(idx)}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                idx === activeIndex ? "w-5 bg-white" : "w-1.5 bg-white/50 hover:bg-white/80"
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
