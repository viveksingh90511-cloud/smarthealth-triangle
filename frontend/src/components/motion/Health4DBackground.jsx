import React, { useEffect, useRef } from "react";

const gaussian = (p, mean, sigma) => Math.exp(-0.5 * ((p - mean) / sigma) ** 2);

const ecgBeat = (p) =>
  0.15 * gaussian(p, 0.3, 0.03) -
  0.12 * gaussian(p, 0.44, 0.01) +
  1.0 * gaussian(p, 0.48, 0.01) -
  0.28 * gaussian(p, 0.52, 0.012) +
  0.3 * gaussian(p, 0.7, 0.04);

/**
 * Full-bleed HTML5 Canvas 4D Health & Universe Background:
 * - Deep-space radial cosmic glow (#0e2a4a -> #081330 -> #030814)
 * - Drifting multi-depth starfield & shooting star streaks
 * - 150-node 4D particle constellation (depth Z + time-phase W color shifts)
 * - Glowing 46-pair 4D DNA helix & Gaussian P-QRS-T ECG heartbeat waveform
 * - Pointer-responsive parallax & vignette framing
 */
export default function Health4DBackground({ className = "" }) {
  const canvasRef = useRef(null);
  const isTest = import.meta.env.MODE === "test";

  useEffect(() => {
    if (isTest || typeof window === "undefined") return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext?.("2d");
    if (!ctx) return undefined;

    const reduceMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let W = window.innerWidth || 1280;
    let H = window.innerHeight || 720;
    let D = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      D = Math.min(window.devicePixelRatio || 1, 2);
      W = canvas.clientWidth || window.innerWidth || 1280;
      H = canvas.clientHeight || window.innerHeight || 720;
      canvas.width = Math.max(1, Math.floor(W * D));
      canvas.height = Math.max(1, Math.floor(H * D));
      ctx.setTransform(D, 0, 0, D, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize, { passive: true });

    let mx = 0;
    let my = 0;
    let sx = 0;
    let sy = 0;
    const onPointerMove = (e) => {
      mx = e.clientX / (W || 1) - 0.5;
      my = e.clientY / (H || 1) - 0.5;
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });

    // Drifting deep-universe starfield + shooting stars
    const stars = Array.from({ length: 160 }, (_, i) => ({
      x: ((i * 197) % 1000) / 1000,
      y: ((i * 313) % 1000) / 1000,
      depth: 0.25 + ((i * 71) % 75) / 100,
      r: 0.6 + ((i * 29) % 10) * 0.13,
      phase: i * 0.73,
    }));

    const shootingStars = Array.from({ length: 3 }, (_, i) => ({
      period: 6.2 + i * 2.7,
      offset: i * 2.1,
      yStart: 0.12 + i * 0.16,
    }));

    // 150-node 4D particle field
    const particles = Array.from({ length: 150 }, () => ({
      x: Math.random() * 2 - 1,
      y: Math.random() * 2 - 1,
      z: Math.random() * 2 - 1,
      s: Math.random() * 0.4 + 0.1,
      w: Math.random(),
    }));

    let rafId = 0;
    let active = true;

    const renderFrame = (ms) => {
      if (!active) return;
      const t = reduceMotion ? 0 : ms / 1000;
      sx += (mx - sx) * 0.05;
      sy += (my - sy) * 0.05;

      // Radial cosmic background glow
      const bg = ctx.createRadialGradient(
        W * (0.7 + sx * 0.06),
        H * (0.45 + sy * 0.06),
        0,
        W * 0.7,
        H * 0.45,
        Math.max(W, H) * 0.85
      );
      bg.addColorStop(0, "#0e2a4a");
      bg.addColorStop(0.5, "#081330");
      bg.addColorStop(1, "#030814");
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = "lighter";

      // Moving deep-universe stars with parallax & twinkle
      for (const st of stars) {
        const starX = (((st.x + t * 0.008 * st.depth + sx * 0.08 * st.depth) % 1) + 1) % 1 * W;
        const starY = (((st.y + t * 0.002 * st.depth + sy * 0.06 * st.depth) % 1) + 1) % 1 * H;
        const alpha = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(t * 1.8 + st.phase));
        ctx.fillStyle = `rgba(186, 230, 253, ${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(starX, starY, st.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Shooting stars streaking across universe sky
      for (const sh of shootingStars) {
        const cycle = ((t + sh.offset) % sh.period) / sh.period;
        if (cycle < 0.18) {
          const p = cycle / 0.18;
          const x1 = W * (0.1 + p * 0.85);
          const y1 = H * (sh.yStart + p * 0.22);
          const grad = ctx.createLinearGradient(x1 - 95, y1 - 26, x1, y1);
          grad.addColorStop(0, "rgba(56, 189, 248, 0)");
          grad.addColorStop(1, `rgba(186, 230, 253, ${(Math.sin(p * Math.PI) * 0.8).toFixed(2)})`);
          ctx.strokeStyle = grad;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(x1 - 95, y1 - 26);
          ctx.lineTo(x1, y1);
          ctx.stroke();
        }
      }

      // 4D particle field: depth (z) + time-phase (w) drives color
      const sc = Math.max(W, H) * 0.6;
      const angle = t * 0.07 + sx * 1.2;
      const ca = Math.cos(angle);
      const sa = Math.sin(angle);
      const pts = particles.map((p) => {
        const X = p.x * ca - p.z * sa;
        const Z = p.x * sa + p.z * ca;
        const Y = p.y + Math.sin(t * p.s + p.w * 6) * 0.06 + sy * 0.2;
        const f = 1 / (1.8 - Z * 0.8);
        return {
          px: W / 2 + X * sc * f,
          py: H / 2 + Y * sc * f,
          f,
          h: 170 + 70 * Math.sin(t * 0.3 + p.w * 6),
        };
      });

      for (let i = 0; i < pts.length; i += 1) {
        const p = pts[i];
        for (let j = i + 1; j < pts.length; j += 1) {
          const q = pts[j];
          const dx = p.px - q.px;
          const dy = p.py - q.py;
          const d = dx * dx + dy * dy;
          if (d < 8100) {
            ctx.strokeStyle = `hsla(${p.h},90%,65%,${(1 - d / 8100) * 0.18})`;
            ctx.lineWidth = 0.6;
            ctx.beginPath();
            ctx.moveTo(p.px, p.py);
            ctx.lineTo(q.px, q.py);
            ctx.stroke();
          }
        }
      }

      for (const p of pts) {
        ctx.fillStyle = `hsla(${p.h},95%,68%,${0.25 + 0.5 * (p.f - 0.55)})`;
        ctx.beginPath();
        ctx.arc(p.px, p.py, 1.4 * p.f * 2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Glowing 4D DNA double helix backdrop
      const cx = W < 720 ? W * 0.5 : W * 0.74 + sx * 30;
      const cy = H * 0.46;
      const R = Math.min(W, H) * 0.13;
      const N = 46;
      const tilt = 0.28 + sx * 0.25;
      const ct = Math.cos(tilt);
      const st = Math.sin(tilt);
      const strands = [[], []];

      for (let i = 0; i < N; i += 1) {
        const u = i / (N - 1);
        const yy = (u - 0.5) * H * 0.8;
        const ph = u * Math.PI * 4 + t * 0.7;
        for (let s = 0; s < 2; s += 1) {
          const a2 = ph + s * Math.PI;
          const X = Math.cos(a2) * R;
          const Z = Math.sin(a2) * R;
          const rx = X * ct - yy * st;
          const ry = X * st + yy * ct;
          const k = 1 + Z / (R * 3.2);
          strands[s].push({
            x: cx + rx * k,
            y: cy + ry * k,
            k,
            h: 175 + s * 75 + 40 * Math.sin(t * 0.4 + u * 5),
          });
        }
      }

      for (let i = 0; i < N; i += 1) {
        const A = strands[0][i];
        const B = strands[1][i];
        if (i % 2 === 0) {
          ctx.strokeStyle = `hsla(${(A.h + B.h) / 2},90%,70%,${(0.22 * (A.k + B.k)) / 2})`;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(A.x, A.y);
          ctx.lineTo(B.x, B.y);
          ctx.stroke();
        }
        for (let s = 0; s < 2; s += 1) {
          const p = strands[s][i];
          const next = strands[s][i + 1];
          if (next) {
            ctx.strokeStyle = `hsla(${p.h},95%,65%,${0.45 * p.k})`;
            ctx.lineWidth = 2 * p.k;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(next.x, next.y);
            ctx.stroke();
          }
          ctx.shadowColor = `hsl(${p.h},100%,60%)`;
          ctx.shadowBlur = 14;
          ctx.fillStyle = `hsla(${p.h},100%,72%,${0.5 + 0.4 * (p.k - 0.7)})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 4.2 * p.k, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
        }
      }

      // Gaussian P-QRS-T ECG heartbeat wave
      const by = H * 0.84;
      const amp = H * 0.1;
      const lg = ctx.createLinearGradient(0, 0, W, 0);
      lg.addColorStop(0, "rgba(45,212,191,0)");
      lg.addColorStop(0.25, "rgba(45,212,191,0.9)");
      lg.addColorStop(0.75, "rgba(129,140,248,0.9)");
      lg.addColorStop(1, "rgba(129,140,248,0)");
      ctx.strokeStyle = lg;
      ctx.lineWidth = 2;
      ctx.shadowColor = "#2dd4bf";
      ctx.shadowBlur = 10;
      ctx.beginPath();
      for (let px = 0; px <= W; px += 3) {
        const phase = (((px / (W || 1)) * 2.5 - t * 0.22) % 1 + 1) % 1;
        const y = by - ecgBeat(phase) * amp;
        if (px === 0) ctx.moveTo(px, y);
        else ctx.lineTo(px, y);
      }
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Soft dark cosmic vignette
      ctx.globalCompositeOperation = "source-over";
      const vignette = ctx.createRadialGradient(
        W / 2,
        H / 2,
        Math.min(W, H) * 0.4,
        W / 2,
        H / 2,
        Math.max(W, H) * 0.75
      );
      vignette.addColorStop(0, "rgba(3,8,20,0)");
      vignette.addColorStop(1, "rgba(3,8,20,0.72)");
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, W, H);

      if (!reduceMotion && active) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    const onVisibility = () => {
      if (document.hidden) {
        active = false;
        window.cancelAnimationFrame(rafId);
      } else if (!active) {
        active = true;
        if (!reduceMotion) rafId = window.requestAnimationFrame(renderFrame);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    rafId = window.requestAnimationFrame(renderFrame);

    return () => {
      active = false;
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [isTest]);

  if (isTest) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none block h-full w-full ${className}`}
    />
  );
}
