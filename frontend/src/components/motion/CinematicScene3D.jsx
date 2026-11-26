import React, { useEffect, useRef } from "react";

function shouldDisable3DCanvas() {
  if (import.meta.env.MODE === "test" || typeof window === "undefined") {
    return true;
  }
  if (
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    return true;
  }
  return false;
}

function buildFibonacciSphere(count = 78, radius = 190) {
  const pts = [];
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < count; i += 1) {
    const y = 1 - (i / (count - 1)) * 2;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = goldenAngle * i;
    pts.push({
      x: Math.cos(theta) * r * radius,
      y: y * radius,
      z: Math.sin(theta) * r * radius,
    });
  }
  const edges = [];
  const maxDistSq = (radius * 0.44) ** 2;
  for (let i = 0; i < pts.length; i += 1) {
    for (let j = i + 1; j < pts.length; j += 1) {
      const dx = pts[i].x - pts[j].x;
      const dy = pts[i].y - pts[j].y;
      const dz = pts[i].z - pts[j].z;
      if (dx * dx + dy * dy + dz * dz <= maxDistSq) {
        edges.push([i, j]);
      }
    }
  }
  return { pts, edges };
}

function buildStars(count = 55, spread = 460) {
  const stars = [];
  for (let i = 0; i < count; i += 1) {
    const a = (i * 137.5 * Math.PI) / 180;
    const b = ((i * 73.1) % 360) * (Math.PI / 180);
    const dist = spread * (0.45 + ((i * 29) % 100) / 140);
    stars.push({
      x: Math.cos(a) * Math.sin(b) * dist,
      y: ((i * 53) % 420) - 210,
      z: Math.sin(a) * dist,
      r: 0.9 + (i % 3) * 0.55,
      hue: i % 2 === 0 ? "56, 189, 248" : "129, 140, 248",
    });
  }
  return stars;
}

function buildAdminLattice() {
  const nodes = [];
  const coords = [-145, 0, 145];
  for (const x of coords) {
    for (const y of coords) {
      for (const z of coords) {
        if (Math.abs(x) + Math.abs(y) + Math.abs(z) > 0) {
          nodes.push({ x, y, z });
        }
      }
    }
  }
  const edges = [];
  const stepSq = 148 * 148;
  for (let i = 0; i < nodes.length; i += 1) {
    for (let j = i + 1; j < nodes.length; j += 1) {
      const dx = nodes[i].x - nodes[j].x;
      const dy = nodes[i].y - nodes[j].y;
      const dz = nodes[i].z - nodes[j].z;
      if (dx * dx + dy * dy + dz * dz <= stepSq) {
        edges.push([i, j]);
      }
    }
  }
  return { nodes, edges };
}

function rotate3D(p, rotY, rotX) {
  const cosY = Math.cos(rotY);
  const sinY = Math.sin(rotY);
  const x1 = p.x * cosY - p.z * sinY;
  const z1 = p.x * sinY + p.z * cosY;

  const cosX = Math.cos(rotX);
  const sinX = Math.sin(rotX);
  const y2 = p.y * cosX - z1 * sinX;
  const z2 = p.y * sinX + z1 * cosX;

  return { x: x1, y: y2, z: z2 };
}

function project(p, cx, cy, fov = 620) {
  const denom = Math.max(120, fov + p.z);
  const scale = fov / denom;
  return {
    sx: cx + p.x * scale,
    sy: cy + p.y * scale,
    scale,
    z: p.z,
  };
}

function ecgPulseY(phase) {
  const t = ((phase % 1) + 1) % 1;
  if (t > 0.18 && t < 0.26) return -Math.sin(((t - 0.18) / 0.08) * Math.PI) * 10;
  if (t >= 0.34 && t < 0.37) return 14;
  if (t >= 0.37 && t < 0.41) return -52;
  if (t >= 0.41 && t < 0.45) return 22;
  if (t >= 0.56 && t < 0.68) return -Math.sin(((t - 0.56) / 0.12) * Math.PI) * 14;
  return 0;
}

/**
 * Lightweight 60fps 3D perspective-projected wireframe & particle engine.
 * Zero external 3D library dependency, pointer-reactive, and skips execution in tests/reduced-motion.
 */
export default function CinematicScene3D({ mode = "hero", interactive = true, className = "" }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (shouldDisable3DCanvas()) return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;

    const heroSphere = buildFibonacciSphere(78, 195);
    const doctorSphere = buildFibonacciSphere(56, 155);
    const adminLattice = buildAdminLattice();
    const stars = buildStars(52, 460);

    const pointer = { targetX: 0, targetY: 0, curX: 0, curY: 0 };
    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId = 0;
    const startTime = performance.now();

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(320, rect.width || window.innerWidth);
      height = Math.max(240, rect.height || window.innerHeight);
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener("resize", resize, { passive: true });

    const onPointerMove = (e) => {
      if (!interactive) return;
      pointer.targetX = (e.clientX / (window.innerWidth || 1) - 0.5) * 0.55;
      pointer.targetY = (e.clientY / (window.innerHeight || 1) - 0.5) * 0.35;
    };
    if (interactive) {
      window.addEventListener("pointermove", onPointerMove, { passive: true });
    }

    const drawHero = (t) => {
      const cx = width > 900 ? width * 0.72 : width * 0.5;
      const cy = height * 0.48;
      const rotY = t * 0.28 + pointer.curX;
      const rotX = 0.22 + Math.sin(t * 0.35) * 0.09 + pointer.curY;

      const projected = heroSphere.pts.map((p) => {
        const r = rotate3D(p, rotY, rotX);
        return project(r, cx, cy, 680);
      });

      // Neural sphere edges
      ctx.lineWidth = 0.9;
      for (const [i, j] of heroSphere.edges) {
        const a = projected[i];
        const b = projected[j];
        const depth = (a.z + b.z) * 0.5;
        const alpha = Math.max(0.05, Math.min(0.32, (260 - depth) / 900));
        ctx.strokeStyle = `rgba(56, 189, 248, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(a.sx, a.sy);
        ctx.lineTo(b.sx, b.sy);
        ctx.stroke();
      }

      // Dual orbital rings
      for (let ring = 0; ring < 2; ring += 1) {
        const radius = ring === 0 ? 245 : 275;
        const tiltX = ring === 0 ? 1.15 : -0.85;
        ctx.beginPath();
        for (let step = 0; step <= 72; step += 1) {
          const ang = (step / 72) * Math.PI * 2;
          const pt = rotate3D(
            { x: Math.cos(ang) * radius, y: Math.sin(ang) * radius * 0.36, z: Math.sin(ang) * radius },
            rotY * (ring === 0 ? 1.15 : -0.9),
            rotX + tiltX
          );
          const pr = project(pt, cx, cy, 680);
          if (step === 0) ctx.moveTo(pr.sx, pr.sy);
          else ctx.lineTo(pr.sx, pr.sy);
        }
        ctx.strokeStyle = ring === 0 ? "rgba(99, 102, 241, 0.38)" : "rgba(45, 212, 191, 0.30)";
        ctx.lineWidth = 1.25;
        ctx.stroke();
      }

      // Neural nodes
      for (const p of projected) {
        const alpha = Math.max(0.18, Math.min(0.85, (280 - p.z) / 520));
        ctx.fillStyle = `rgba(103, 232, 249, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, Math.max(1.2, 2.4 * p.scale), 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const drawPatientDna = (t) => {
      const cx = width * 0.78;
      const cy = height * 0.5;
      const rotY = t * 0.55 + pointer.curX * 1.4;
      const rotX = 0.14 + pointer.curY * 0.8;
      const steps = 28;
      const radius = Math.min(130, width * 0.14);
      const spanY = Math.min(540, height * 0.78);

      const strandA = [];
      const strandB = [];
      for (let i = 0; i < steps; i += 1) {
        const frac = i / (steps - 1) - 0.5;
        const y = frac * spanY;
        const twist = frac * Math.PI * 3.2 + t * 0.9;
        const pA = rotate3D({ x: Math.cos(twist) * radius, y, z: Math.sin(twist) * radius }, rotY, rotX);
        const pB = rotate3D(
          { x: Math.cos(twist + Math.PI) * radius, y, z: Math.sin(twist + Math.PI) * radius },
          rotY,
          rotX
        );
        strandA.push(project(pA, cx, cy, 660));
        strandB.push(project(pB, cx, cy, 660));
      }

      // Rungs
      for (let i = 0; i < steps; i += 1) {
        const a = strandA[i];
        const b = strandB[i];
        const alpha = Math.max(0.08, Math.min(0.42, (240 - (a.z + b.z) * 0.5) / 620));
        ctx.strokeStyle = `rgba(45, 212, 191, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(a.sx, a.sy);
        ctx.lineTo(b.sx, b.sy);
        ctx.stroke();
      }

      // Backbones + glowing base spheres
      [
        { list: strandA, color: "56, 189, 248" },
        { list: strandB, color: "20, 184, 166" },
      ].forEach(({ list, color }) => {
        ctx.beginPath();
        list.forEach((pt, idx) => {
          if (idx === 0) ctx.moveTo(pt.sx, pt.sy);
          else ctx.lineTo(pt.sx, pt.sy);
        });
        ctx.strokeStyle = `rgba(${color}, 0.45)`;
        ctx.lineWidth = 2;
        ctx.stroke();

        list.forEach((pt) => {
          const alpha = Math.max(0.25, Math.min(0.9, (250 - pt.z) / 480));
          ctx.fillStyle = `rgba(${color}, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(pt.sx, pt.sy, Math.max(2, 4.2 * pt.scale), 0, Math.PI * 2);
          ctx.fill();
        });
      });
    };

    const drawDoctorTelemetry = (t) => {
      const cx = width * 0.8;
      const cy = height * 0.34;
      const rotY = t * 0.25 + pointer.curX;
      const rotX = 0.25 + pointer.curY;
      const projected = doctorSphere.pts.map((p) => project(rotate3D(p, rotY, rotX), cx, cy, 660));

      ctx.lineWidth = 0.85;
      for (const [i, j] of doctorSphere.edges) {
        const a = projected[i];
        const b = projected[j];
        const alpha = Math.max(0.05, Math.min(0.28, (220 - (a.z + b.z) * 0.5) / 860));
        ctx.strokeStyle = `rgba(96, 165, 250, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(a.sx, a.sy);
        ctx.lineTo(b.sx, b.sy);
        ctx.stroke();
      }

      for (const pt of projected) {
        const alpha = Math.max(0.18, Math.min(0.75, (230 - pt.z) / 520));
        ctx.fillStyle = `rgba(56, 189, 248, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(pt.sx, pt.sy, Math.max(1.2, 2.2 * pt.scale), 0, Math.PI * 2);
        ctx.fill();
      }

      // Live scrolling multi-ribbon 3D ECG waveform across lower backdrop
      for (let layer = 0; layer < 2; layer += 1) {
        const baseY = height * (0.68 + layer * 0.04) + pointer.curY * 24;
        const amp = layer === 0 ? 1.0 : 0.55;
        ctx.beginPath();
        const segs = 120;
        for (let s = 0; s <= segs; s += 1) {
          const xFrac = s / segs;
          const x = xFrac * width;
          const y = baseY + ecgPulseY(xFrac * 2.2 - t * 0.26 + layer * 0.08) * amp;
          if (s === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = layer === 0 ? "rgba(56, 189, 248, 0.58)" : "rgba(99, 102, 241, 0.34)";
        ctx.lineWidth = layer === 0 ? 2.2 : 1.4;
        ctx.stroke();
      }
    };

    const drawAdminLattice = (t) => {
      const cx = width * 0.74;
      const cy = height * 0.48;
      const rotY = t * 0.22 + pointer.curX * 1.1;
      const rotX = 0.32 + Math.sin(t * 0.3) * 0.1 + pointer.curY;

      const projected = adminLattice.nodes.map((n) => project(rotate3D(n, rotY, rotX), cx, cy, 680));

      ctx.lineWidth = 0.9;
      adminLattice.edges.forEach(([i, j], idx) => {
        const a = projected[i];
        const b = projected[j];
        const alpha = Math.max(0.05, Math.min(0.28, (250 - (a.z + b.z) * 0.5) / 860));
        ctx.strokeStyle =
          idx % 3 === 0
            ? `rgba(167, 139, 250, ${alpha.toFixed(3)})`
            : `rgba(52, 211, 153, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(a.sx, a.sy);
        ctx.lineTo(b.sx, b.sy);
        ctx.stroke();
      });

      projected.forEach((pt, idx) => {
        const pulse = 1 + Math.sin(t * 2.5 + idx) * 0.25;
        const alpha = Math.max(0.2, Math.min(0.85, (250 - pt.z) / 500));
        ctx.fillStyle =
          idx % 2 === 0
            ? `rgba(167, 139, 250, ${alpha.toFixed(3)})`
            : `rgba(45, 212, 191, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(pt.sx, pt.sy, Math.max(1.5, 2.8 * pt.scale * pulse), 0, Math.PI * 2);
        ctx.fill();
      });
    };

    const frame = (now) => {
      const t = (now - startTime) * 0.001;
      pointer.curX += (pointer.targetX - pointer.curX) * 0.06;
      pointer.curY += (pointer.targetY - pointer.curY) * 0.06;

      ctx.clearRect(0, 0, width, height);

      // Ambient parallax 3D starfield
      const starCx = width * 0.5;
      const starCy = height * 0.5;
      const starRot = t * 0.06 + pointer.curX * 0.4;
      for (const star of stars) {
        const rotated = rotate3D(star, starRot, pointer.curY * 0.4);
        const pr = project(rotated, starCx, starCy, 760);
        const alpha = Math.max(0.08, Math.min(0.55, (420 - pr.z) / 900));
        ctx.fillStyle = `rgba(${star.hue}, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(pr.sx, pr.sy, star.r * pr.scale, 0, Math.PI * 2);
        ctx.fill();
      }

      if (mode === "patient") {
        drawPatientDna(t);
      } else if (mode === "doctor") {
        drawDoctorTelemetry(t);
      } else if (mode === "admin") {
        drawAdminLattice(t);
      } else {
        drawHero(t);
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      if (interactive) {
        window.removeEventListener("pointermove", onPointerMove);
      }
    };
  }, [mode, interactive]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none h-full w-full ${className}`}
    />
  );
}
