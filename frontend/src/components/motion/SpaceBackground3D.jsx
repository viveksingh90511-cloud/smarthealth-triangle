import React, { useEffect, useRef } from "react";
import * as THREE from "three";
import {
  createCosmicUniverseLayer,
  disposeThreeScene,
  shouldDisableWebGL,
} from "./medicalThreeModels.js";

function makeStarField(count, size, color, opacity, seed) {
  const arr = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    const r1 = Math.abs(Math.sin(i * 12.9898 + seed * 78.233)) * 43758.5453;
    const r2 = Math.abs(Math.sin(i * 39.3468 + seed * 11.135)) * 24634.6345;
    const r3 = Math.abs(Math.sin(i * 73.1562 + seed * 5.719)) * 13579.2468;
    arr[i * 3] = ((r1 % 1) - 0.5) * 36;
    arr[i * 3 + 1] = ((r2 % 1) - 0.5) * 22;
    arr[i * 3 + 2] = -2 - (r3 % 1) * 14;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(arr, 3));
  return new THREE.Points(
    geo,
    new THREE.PointsMaterial({ color, size, transparent: true, opacity, depthWrite: false })
  );
}

/**
 * Fixed full-viewport deep-space background (Resolutes-style): twinkling stars, glossy striped
 * crater planet, neon-ringed blue planet, tumbling asteroids, satellite, airspace craft and
 * shooting stars with pointer + scroll parallax. Skipped in tests and reduced-motion.
 */
export default function SpaceBackground3D({ className = "" }) {
  const hostRef = useRef(null);

  useEffect(() => {
    if (shouldDisableWebGL()) return undefined;
    const container = hostRef.current;
    if (!container) return undefined;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: "high-performance",
      });
    } catch {
      return undefined;
    }

    const scene = new THREE.Scene();
    const w0 = container.clientWidth || window.innerWidth || 1280;
    const h0 = container.clientHeight || window.innerHeight || 720;
    const camera = new THREE.PerspectiveCamera(45, w0 / h0, 0.1, 100);
    camera.position.set(0, 0, 9);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(w0, h0);
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";
    container.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight(0xcbd5e1, 0.85));
    const key = new THREE.DirectionalLight(0xffffff, 1.5);
    key.position.set(-3, 4, 6);
    const blueRim = new THREE.PointLight(0x3b82f6, 22, 30);
    blueRim.position.set(4, 2, 3);
    const violetRim = new THREE.PointLight(0x8b5cf6, 16, 30);
    violetRim.position.set(-5, -2, 2);
    scene.add(key, blueRim, violetRim);

    const starsFar = makeStarField(380, 0.045, 0xe2e8f0, 0.7, 1);
    const starsNear = makeStarField(140, 0.085, 0x93c5fd, 0.85, 2);
    scene.add(starsFar, starsNear);

    const universe = createCosmicUniverseLayer({ prominent: true });
    scene.add(universe.group);

    const pointer = { tx: 0, ty: 0, cx: 0, cy: 0 };
    const onPointerMove = (e) => {
      pointer.tx = e.clientX / (window.innerWidth || 1) - 0.5;
      pointer.ty = e.clientY / (window.innerHeight || 1) - 0.5;
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });

    const fitToViewport = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      if (w <= 0 || h <= 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      universe.group.scale.setScalar(Math.max(0.45, Math.min(1, camera.aspect / 1.5)));
    };
    fitToViewport();
    window.addEventListener("resize", fitToViewport, { passive: true });

    let rafId = 0;
    let running = true;
    const clock = new THREE.Clock();

    const animate = () => {
      if (!running) return;
      const t = clock.getElapsedTime();
      pointer.cx += (pointer.tx - pointer.cx) * 0.05;
      pointer.cy += (pointer.ty - pointer.cy) * 0.05;

      const scrollOffset = Math.min(window.scrollY || 0, 2400) * 0.0016;
      camera.position.x = pointer.cx * 0.8;
      camera.position.y = -pointer.cy * 0.5 - scrollOffset;
      camera.lookAt(0, -scrollOffset * 0.6, 0);

      starsFar.rotation.y = t * 0.006;
      starsNear.rotation.y = t * 0.012;
      starsNear.material.opacity = 0.65 + Math.sin(t * 1.4) * 0.2;

      universe.update(t);

      renderer.render(scene, camera);
      rafId = window.requestAnimationFrame(animate);
    };

    const onVisibility = () => {
      if (document.hidden) {
        running = false;
        window.cancelAnimationFrame(rafId);
      } else if (!running) {
        running = true;
        rafId = window.requestAnimationFrame(animate);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    rafId = window.requestAnimationFrame(animate);

    return () => {
      running = false;
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", fitToViewport);
      window.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("visibilitychange", onVisibility);
      disposeThreeScene(scene);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={hostRef}
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 z-0 ${className}`}
    />
  );
}
