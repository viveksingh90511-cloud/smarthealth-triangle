import React, { useEffect, useRef } from "react";
import * as THREE from "three";
import {
  animateDnaHelix3D,
  createCosmicUniverseLayer,
  createDnaHelix3D,
  disposeThreeScene,
  shouldDisableWebGL,
} from "./medicalThreeModels.js";

/**
 * Clean futuristic Three.js background for the Home page:
 * - Colorful animated 3D DNA Double Helix
 * - Subtle cosmic starfield + moving planets/universe motion
 * - Mouse-responsive parallax drift
 */
export default function ResolutesHero3D() {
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
    const initW = container.clientWidth || window.innerWidth || 1280;
    const initH = container.clientHeight || window.innerHeight || 720;
    const camera = new THREE.PerspectiveCamera(42, initW / initH, 0.1, 100);
    camera.position.set(0, 0.15, 9.8);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(initW, initH);
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";
    container.appendChild(renderer.domElement);

    const ambient = new THREE.AmbientLight(0xcffafe, 0.85);
    const topLight = new THREE.DirectionalLight(0xe2e8f0, 1.3);
    topLight.position.set(-4, 6, 6);
    const blueRim = new THREE.PointLight(0x3b82f6, 26, 30);
    blueRim.position.set(2.5, -1, 5);
    const cyanBack = new THREE.PointLight(0x06b6d4, 22, 30);
    cyanBack.position.set(-4.5, 2.5, -3);
    scene.add(ambient, topLight, blueRim, cyanBack);

    // Subtle cosmic starfield
    const starCount = 160;
    const starArr = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i += 1) {
      starArr[i * 3] = ((i * 89) % 240 - 120) * 0.16;
      starArr[i * 3 + 1] = ((i * 53) % 160 - 80) * 0.12;
      starArr[i * 3 + 2] = -((i * 37) % 120) * 0.15 - 1.5;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute("position", new THREE.BufferAttribute(starArr, 3));
    const stars = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ color: 0x7dd3fc, size: 0.045, transparent: true, opacity: 0.55 })
    );
    scene.add(stars);

    // Colorful Animated 3D DNA Double Helix
    const dnaHelix = createDnaHelix3D({ pairs: 20, radius: 0.62, height: 4.2, scale: 1.05 });
    dnaHelix.position.set(0.1, 0, -1.6);
    dnaHelix.rotation.z = 0.28;
    scene.add(dnaHelix);

    // Subtle cosmic universe layer (planets + drifting stars)
    const universe = createCosmicUniverseLayer({ prominent: false });
    scene.add(universe.group);

    const pointer = { tx: 0, ty: 0, cx: 0, cy: 0 };
    const onPointerMove = (e) => {
      pointer.tx = (e.clientX / (window.innerWidth || 1) - 0.5) * 1.1;
      pointer.ty = (e.clientY / (window.innerHeight || 1) - 0.5) * 0.7;
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      if (w <= 0 || h <= 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", onResize, { passive: true });

    let rafId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      const t = clock.getElapsedTime();
      pointer.cx += (pointer.tx - pointer.cx) * 0.05;
      pointer.cy += (pointer.ty - pointer.cy) * 0.05;

      camera.position.x = pointer.cx * 0.75 + Math.sin(t * 0.22) * 0.22;
      camera.position.y = 0.15 - pointer.cy * 0.45 + Math.cos(t * 0.2) * 0.1;
      camera.lookAt(0, 0, 0);

      stars.rotation.y = t * 0.015;

      animateDnaHelix3D(dnaHelix, t);
      dnaHelix.position.y = Math.sin(t * 0.8) * 0.14;

      universe.update(t);

      renderer.render(scene, camera);
      rafId = window.requestAnimationFrame(animate);
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onPointerMove);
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
      className="pointer-events-none h-full w-full"
    />
  );
}
