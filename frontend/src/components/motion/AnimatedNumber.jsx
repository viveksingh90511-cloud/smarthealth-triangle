import React, { useEffect, useState } from "react";

function parseMetric(raw) {
  const text = String(raw ?? "");
  const match = text.match(/^([+-]?\d+(?:\.\d+)?)(.*)$/);
  if (!match) return null;
  // Do not animate time/date/ratio formats like "24/7" or "09:30 AM"
  if (match[2] && /^[/:]/.test(match[2])) return null;
  const num = Number(match[1]);
  if (!Number.isFinite(num)) return null;
  const decimals = match[1].includes(".") ? match[1].split(".")[1].length : 0;
  return { num, suffix: match[2] || "", decimals };
}

/**
 * Smooth ease-out animated counter for numeric dashboard/platform stats.
 * Non-numeric values (e.g. "URGENT", "24/7", "09:30 AM") render immediately as-is.
 */
export default function AnimatedNumber({ value, duration = 700 }) {
  const parsed = parseMetric(value);
  const skipAnimation =
    !parsed ||
    import.meta.env.MODE === "test" ||
    typeof window === "undefined" ||
    typeof requestAnimationFrame === "undefined" ||
    (typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  const [display, setDisplay] = useState(() => String(value ?? ""));

  useEffect(() => {
    if (skipAnimation || !parsed) {
      setDisplay(String(value ?? ""));
      return undefined;
    }

    let rafId = null;
    const start = performance.now();

    const tick = (now) => {
      const elapsed = now - start;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = parsed.num * eased;
      const formatted =
        parsed.decimals > 0 ? current.toFixed(parsed.decimals) : Math.round(current).toString();
      setDisplay(`${formatted}${parsed.suffix}`);
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [value, duration, skipAnimation]);

  return <span>{display}</span>;
}
