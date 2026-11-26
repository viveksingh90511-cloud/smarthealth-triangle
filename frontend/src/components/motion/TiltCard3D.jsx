import React, { useCallback, useState } from "react";

const GLOW_COLORS = {
  cyan: "rgba(6, 182, 212, 0.18)",
  indigo: "rgba(79, 70, 229, 0.18)",
  teal: "rgba(13, 148, 136, 0.18)",
  violet: "rgba(124, 58, 237, 0.18)",
};

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/**
 * Interactive 3D perspective card with cursor-tracked specular glow.
 * Falls back cleanly to static rendering under reduced motion or non-hover pointers.
 */
export default function TiltCard3D({
  children,
  className = "",
  intensity = 6,
  glare = true,
  glow = "cyan",
  as: Component = "div",
  style,
  ...rest
}) {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, mx: 50, my: 50, active: false });

  const handleMouseMove = useCallback(
    (e) => {
      if (prefersReducedMotion()) return;
      const rect = e.currentTarget.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const px = (e.clientX - rect.left) / rect.width;
      const py = (e.clientY - rect.top) / rect.height;
      const ry = (px - 0.5) * intensity * 2;
      const rx = (0.5 - py) * intensity * 2;
      setTilt({
        rx: Number(rx.toFixed(2)),
        ry: Number(ry.toFixed(2)),
        mx: Math.round(px * 100),
        my: Math.round(py * 100),
        active: true,
      });
    },
    [intensity]
  );

  const handleMouseLeave = useCallback(() => {
    setTilt((prev) => (prev.active ? { rx: 0, ry: 0, mx: 50, my: 50, active: false } : prev));
  }, []);

  const transformStyle = tilt.active
    ? `perspective(950px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) translate3d(0, -3px, 0)`
    : "perspective(950px) rotateX(0deg) rotateY(0deg) translate3d(0, 0, 0)";

  return (
    <Component
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={`relative overflow-hidden transition-transform duration-200 ease-out will-change-transform ${className}`}
      style={{
        transform: transformStyle,
        transformStyle: "preserve-3d",
        ...style,
      }}
      {...rest}
    >
      {glare && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 transition-opacity duration-300"
          style={{
            opacity: tilt.active ? 1 : 0,
            background: `radial-gradient(360px circle at ${tilt.mx}% ${tilt.my}%, ${GLOW_COLORS[glow] || GLOW_COLORS.cyan}, transparent 65%)`,
          }}
        />
      )}
      {children}
    </Component>
  );
}
