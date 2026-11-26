import React, { useEffect, useRef, useState } from "react";

const VARIANT_HIDDEN = {
  "fade-up": "opacity-0 translate-y-4",
  "scale-in": "opacity-0 scale-95",
  "slide-left": "opacity-0 -translate-x-4",
  "slide-right": "opacity-0 translate-x-4",
};

function shouldSkipAnimation() {
  if (import.meta.env.MODE === "test") return true;
  if (typeof window === "undefined" || typeof IntersectionObserver === "undefined") return true;
  if (
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    return true;
  }
  return false;
}

/**
 * Lightweight IntersectionObserver scroll-reveal wrapper with immediate viewport check and
 * safety timer so content never remains stuck hidden after React Router navigations.
 */
export default function ScrollReveal({
  children,
  variant = "fade-up",
  delay = 0,
  className = "",
}) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(() => shouldSkipAnimation());

  useEffect(() => {
    if (visible) return undefined;
    const node = ref.current;
    if (!node) return undefined;

    const rect = node.getBoundingClientRect();
    if (rect.top < (window.innerHeight || 900) + 80) {
      setVisible(true);
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.disconnect();
          }
        });
      },
      { threshold: 0.01, rootMargin: "80px 0px 80px 0px" }
    );

    observer.observe(node);
    const fallbackTimer = window.setTimeout(() => {
      setVisible(true);
      observer.disconnect();
    }, 550);

    return () => {
      observer.disconnect();
      window.clearTimeout(fallbackTimer);
    };
  }, [visible]);

  const hiddenClass = VARIANT_HIDDEN[variant] || VARIANT_HIDDEN["fade-up"];

  return (
    <div
      ref={ref}
      style={delay ? { transitionDelay: `${delay}ms` } : undefined}
      className={`transition-all duration-500 ease-out ${
        visible ? "opacity-100 translate-x-0 translate-y-0 scale-100" : hiddenClass
      } ${className}`}
    >
      {children}
    </div>
  );
}
