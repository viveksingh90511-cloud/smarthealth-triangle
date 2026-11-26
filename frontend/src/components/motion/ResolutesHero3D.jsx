import React, { useEffect, useRef } from "react";
import * as THREE from "three";
import {
  animateDnaHelix3D,
  createCareTeamFigures3D,
  createCosmicUniverseLayer,
  createDnaHelix3D,
  createEcgWaveLine,
  createMedicalCapsule3D,
  createMedicalCross3D,
  createModernHospitalBuilding3D,
  createMovingAmbulance3D,
  createRobotDoctor3D,
  createStethoscope3D,
  createSyringe3D,
  disposeThreeScene,
  shouldDisableWebGL,
} from "./medicalThreeModels.js";

function createExtrudedWordmarkGroup(label = "Smart Health") {
  const group = new THREE.Group();

  const makeFaceTexture = (fillTop, fillBottom, strokeCol = null) => {
    const canvas = document.createElement("canvas");
    canvas.width = 2048;
    canvas.height = 512;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.font = '900 250px "Plus Jakarta Sans", "Inter", system-ui, -apple-system, sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    const grad = ctx.createLinearGradient(0, 80, canvas.width, 430);
    grad.addColorStop(0, fillTop);
    grad.addColorStop(1, fillBottom);

    if (strokeCol) {
      ctx.lineWidth = 18;
      ctx.lineJoin = "round";
      ctx.strokeStyle = strokeCol;
      ctx.strokeText(label, canvas.width / 2, canvas.height / 2 + 6);
    }

    ctx.fillStyle = grad;
    ctx.fillText(label, canvas.width / 2, canvas.height / 2 + 6);

    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
  };

  const frontTex = makeFaceTexture("#60A5FA", "#2DD4BF", "#1D4ED8");
  const midTex = makeFaceTexture("#2563EB", "#1D4ED8", "#1E40AF");
  const backTex = makeFaceTexture("#172554", "#1E3A8A", "#172554");

  const planeGeo = new THREE.PlaneGeometry(6.4, 1.6);
  const slices = 20;
  const totalDepth = 0.4;

  for (let i = 0; i < slices; i += 1) {
    const isFront = i === slices - 1;
    const isNearFront = i >= slices - 5;
    const tex = isFront ? frontTex : isNearFront ? midTex : backTex;

    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      alphaTest: 0.14,
      depthWrite: true,
      side: THREE.DoubleSide,
    });
    const sliceMesh = new THREE.Mesh(planeGeo, mat);
    sliceMesh.position.z = -totalDepth * 0.5 + (i / (slices - 1)) * totalDepth;
    group.add(sliceMesh);
  }

  group.rotation.y = -0.14;
  group.rotation.z = -0.03;
  group.rotation.x = 0.04;
  return group;
}

/**
 * Futuristic interactive Three.js 3D hospital stage:
 * - Rotating Smart Hospital Building with rooftop glowing cross & care team figures
 * - Rotating 3D DNA Double Helix
 * - Animated Modern 3D AI Robot Doctor
 * - Moving 3D Ambulance with flashing beacons & rotating wheels
 * - Floating 3D Stethoscope, Syringe, Medical Crosses & Capsules
 * - Live animated 3D ECG heartbeat wave + mouse-responsive parallax & camera drift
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
    const topLight = new THREE.DirectionalLight(0xe2e8f0, 1.4);
    topLight.position.set(-4, 6, 6);
    const blueRim = new THREE.PointLight(0x3b82f6, 30, 30);
    blueRim.position.set(2.5, -1, 5);
    const cyanBack = new THREE.PointLight(0x06b6d4, 24, 30);
    cyanBack.position.set(-4.5, 2.5, -3);
    scene.add(ambient, topLight, blueRim, cyanBack);

    // Interactive bio-particle starfield
    const starCount = 260;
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
      new THREE.PointsMaterial({ color: 0x7dd3fc, size: 0.05, transparent: true, opacity: 0.6 })
    );
    scene.add(stars);

    // 1. Extruded 3D Smart Health wordmark centerpiece
    const wordmark = createExtrudedWordmarkGroup("Smart Health");
    wordmark.position.set(0, -0.35, 0.15);
    scene.add(wordmark);

    // 2. Rotating Modern 3D Hospital Complex (upper center-back)
    const hospital = createModernHospitalBuilding3D(0.76);
    hospital.position.set(0, 1.85, -2.5);
    scene.add(hospital);

    // 3. Holographic Doctor & Nurse Figures near hospital entrance
    const careTeam = createCareTeamFigures3D(0.85);
    careTeam.position.set(1.55, 0.95, -1.6);
    scene.add(careTeam);

    // 4. Colorful Animated 3D DNA Double Helix (left foreground/midground)
    const dnaHelix = createDnaHelix3D({ pairs: 18, radius: 0.58, height: 3.4, scale: 0.96 });
    dnaHelix.position.set(-3.75, 0.15, -0.4);
    dnaHelix.rotation.z = 0.24;
    scene.add(dnaHelix);

    // 5. Futuristic 3D AI Robot Doctor (right foreground/midground)
    const robotDoctor = createRobotDoctor3D(1.0);
    robotDoctor.position.set(3.75, 0.1, -0.35);
    robotDoctor.rotation.y = -0.42;
    scene.add(robotDoctor);

    // 6. Moving 3D Ambulance with alternating sirens & rotating wheels
    const ambulance = createMovingAmbulance3D(0.95);
    ambulance.position.set(-2.2, -1.95, 0.35);
    scene.add(ambulance);

    // 7. Rotating Medical Tools: Stethoscope, Syringe, Medical Crosses & Capsules
    const stethoscope = createStethoscope3D(1.25);
    stethoscope.position.set(-2.25, -1.35, 0.85);
    scene.add(stethoscope);

    const syringe = createSyringe3D(1.1);
    syringe.position.set(2.35, 1.85, 0.1);
    scene.add(syringe);

    const crosses = [
      { x: -2.4, y: 2.05, z: -1.1, s: 0.38 },
      { x: 2.65, y: -1.45, z: 0.4, s: 0.34 },
    ].map((c, idx) => {
      const m = createMedicalCross3D(0x38bdf8, 0x06b6d4, c.s, 0.85);
      m.position.set(c.x, c.y, c.z);
      m.userData = { baseY: c.y, phase: idx * 1.3 };
      scene.add(m);
      return m;
    });

    const capsules = [];
    for (let i = 0; i < 6; i += 1) {
      const cap = createMedicalCapsule3D(
        i % 2 === 0 ? 0x06b6d4 : 0x3b82f6,
        0xf8fafc,
        0.13,
        0.34
      );
      const angle = (i / 6) * Math.PI * 2;
      cap.position.set(Math.cos(angle) * 4.5, ((i % 3) - 1) * 1.45, -1.4 + Math.sin(angle) * 0.9);
      cap.userData = { baseY: cap.position.y, phase: i * 0.9 };
      capsules.push(cap);
      scene.add(cap);
    }

    // 8. Live Animated 3D ECG Heartbeat Wave (subtle depth accent over Health4DBackground ECG)
    const ecg = createEcgWaveLine({ count: 140, width: 14.5, color: 0x2dd4bf, opacity: 0.32 });
    ecg.line.position.set(0, -1.25, -1.6);
    scene.add(ecg.line);

    // 9. Deep-Space Universe Layer (Moving Saturn + Satellite + Airspace Craft + Shooting Stars)
    const universe = createCosmicUniverseLayer({ prominent: true });
    scene.add(universe.group);

    const pointer = { tx: 0, ty: 0, cx: 0, cy: 0 };
    const onPointerMove = (e) => {
      pointer.tx = (e.clientX / (window.innerWidth || 1) - 0.5) * 1.3;
      pointer.ty = (e.clientY / (window.innerHeight || 1) - 0.5) * 0.85;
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
      pointer.cx += (pointer.tx - pointer.cx) * 0.055;
      pointer.cy += (pointer.ty - pointer.cy) * 0.055;

      // Subtle cinematic camera drift + mouse parallax
      camera.position.x = pointer.cx * 0.95 + Math.sin(t * 0.25) * 0.28;
      camera.position.y = 0.15 - pointer.cy * 0.55 + Math.cos(t * 0.22) * 0.12;
      camera.lookAt(0, 0, 0);

      stars.rotation.y = t * 0.02;

      wordmark.position.y = -0.35 + Math.sin(t * 0.9) * 0.08;
      wordmark.rotation.y = -0.14 + pointer.cx * 0.15 + Math.sin(t * 0.4) * 0.04;
      wordmark.rotation.x = 0.04 - pointer.cy * 0.1;

      // Rotating modern hospital + rooftop cross + heartbeat pulse
      hospital.rotation.y = Math.sin(t * 0.3) * 0.35 + t * 0.14;
      if (hospital.userData.roofCross) {
        hospital.userData.roofCross.rotation.y = -t * 1.1;
      }

      // Animated doctor & nurse care team
      if (careTeam.userData.doctor) {
        careTeam.userData.doctor.position.y = Math.sin(t * 1.8) * 0.06;
      }
      if (careTeam.userData.nurse) {
        careTeam.userData.nurse.position.y = Math.cos(t * 1.8) * 0.06;
      }

      // Colorful rotating & pulsing 3D DNA double helix
      animateDnaHelix3D(dnaHelix, t);
      dnaHelix.position.y = 0.15 + Math.sin(t * 0.85) * 0.16;

      // Animated AI Robot Doctor (hovering + scanning wave + heartbeat scale)
      robotDoctor.position.y = 0.1 + Math.sin(t * 1.15) * 0.15;
      robotDoctor.rotation.y = -0.42 + Math.sin(t * 0.6) * 0.24 + pointer.cx * 0.15;
      if (robotDoctor.userData.rightArm) {
        robotDoctor.userData.rightArm.rotation.z = 0.75 + Math.sin(t * 2.2) * 0.3;
      }
      if (robotDoctor.userData.hoverRing) {
        robotDoctor.userData.hoverRing.rotation.z = t * 1.4;
      }

      // Moving ambulance looping left-to-right across curved hospital lane
      const ambPhase = ((t * 0.13) % 1) * 2 - 1; // -1 .. +1
      ambulance.position.x = ambPhase * 5.2;
      ambulance.position.z = 0.35 + Math.cos(ambPhase * Math.PI * 0.5) * 0.45;
      ambulance.position.y = -2.02 + Math.abs(Math.sin(t * 5.0)) * 0.02;
      ambulance.rotation.y = -Math.sin(ambPhase * Math.PI * 0.5) * 0.18;
      if (ambulance.userData.wheels) {
        ambulance.userData.wheels.forEach((w) => {
          w.rotation.z = -t * 6.5;
        });
      }
      const blink = Math.floor(t * 6) % 2 === 0;
      if (ambulance.userData.sirenRedMat && ambulance.userData.sirenBlueMat) {
        ambulance.userData.sirenRedMat.color.setHex(blink ? 0xff2b4a : 0x450a0a);
        ambulance.userData.sirenBlueMat.color.setHex(blink ? 0x172554 : 0x60a5fa);
      }

      // Rotating medical tools & heartbeat pulse
      stethoscope.rotation.y = t * 0.65;
      stethoscope.rotation.x = Math.sin(t * 0.8) * 0.25;
      stethoscope.position.y = -1.35 + Math.sin(t * 1.1) * 0.14;

      syringe.rotation.y = -t * 0.75;
      syringe.position.y = 1.85 + Math.cos(t * 1.0) * 0.14;

      const lubDub = 1 + Math.pow(Math.max(0, Math.sin(t * 3.1)), 6) * 0.14;
      crosses.forEach((cr) => {
        cr.rotation.y = t * 0.5 + cr.userData.phase;
        cr.scale.setScalar(lubDub);
        cr.position.y = cr.userData.baseY + Math.sin(t * 1.2 + cr.userData.phase) * 0.12;
      });

      capsules.forEach((cap) => {
        cap.position.y = cap.userData.baseY + Math.sin(t * 1.05 + cap.userData.phase) * 0.22;
        cap.rotation.x = t * 0.6 + cap.userData.phase;
        cap.rotation.z = t * 0.42 + cap.userData.phase;
      });

      ecg.update(t);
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
