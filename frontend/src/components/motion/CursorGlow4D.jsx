import React, { useEffect, useRef } from "react";

function shouldDisableCursorGlow() {
  if (import.meta.env.MODE === "test" || typeof window === "undefined") {
    return true;
  }
  if (typeof window.matchMedia === "function") {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return true;
    if (window.matchMedia("(pointer: coarse)").matches) return true;
  }
  return false;
}

/**
 * 4D pointer-following electric-blue dot-ring cursor & soft ambient spotlight.
 * Automatically disabled on touch devices, reduced-motion, and Vitest test runs.
 */
export default function CursorGlow4D({ color = "rgba(59, 130, 246, 0.12)", size = 380 }) {
  const orbRef = useRef(null);
  const ringRef = useRef(null);

  useEffect(() => {
    if (shouldDisableCursorGlow()) return undefined;
    const orb = orbRef.current;
    const ring = ringRef.current;
    if (!orb || !ring) return undefined;

    const target = { x: window.innerWidth * 0.5, y: window.innerHeight * 0.4 };
    const orbCur = { ...target };
    const ringCur = { ...target };
    let rafId = 0;

    const onMove = (e) => {
      target.x = e.clientX;
      target.y = e.clientY;
    };

    window.addEventListener("pointermove", onMove, { passive: true });

    const tick = () => {
      orbCur.x += (target.x - orbCur.x) * 0.11;
      orbCur.y += (target.y - orbCur.y) * 0.11;
      orb.style.transform = `translate3d(${(orbCur.x - size / 2).toFixed(1)}px, ${(
        orbCur.y -
        size / 2
      ).toFixed(1)}px, 0)`;

      ringCur.x += (target.x - ringCur.x) * 0.24;
      ringCur.y += (target.y - ringCur.y) * 0.24;
      ring.style.transform = `translate3d(${(ringCur.x - 15).toFixed(1)}px, ${(
        ringCur.y - 15
      ).toFixed(1)}px, 0)`;

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", onMove);
    };
  }, [size]);

  if (import.meta.env.MODE === "test") return null;

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-30 overflow-hidden">
      <div
        ref={orbRef}
        style={{
          width: `${size}px`,
          height: `${size}px`,
          background: `radial-gradient(circle, ${color} 0%, rgba(79, 70, 229, 0.05) 42%, transparent 72%)`,
          willChange: "transform",
        }}
        className="rounded-full blur-2xl"
      />
      <div
        ref={ringRef}
        style={{ willChange: "transform" }}
        className="absolute top-0 left-0 flex h-[30px] w-[30px] items-center justify-center rounded-full border border-blue-400/35"
      >
        <span className="h-1.5 w-1.5 rounded-full bg-blue-400 shadow-[0_0_8px_#60A5FA]" />
      </div>
    </div>
  );
}
