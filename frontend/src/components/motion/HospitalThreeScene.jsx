import React, { useEffect, useRef } from "react";
import * as THREE from "three";
import {
  animateDnaHelix3D,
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

const HOLOGRAPHIC_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  uniform float uTime;
  uniform vec2 uMouse;

  void main() {
    vUv = uv;
    vec3 pos = position;
    float wave = sin(pos.x * 0.9 + uTime * 1.15) * cos(pos.y * 0.8 - uTime * 0.9) * 0.22;
    float dist = distance(uv, uMouse);
    float ripple = exp(-dist * 4.5) * sin(dist * 18.0 - uTime * 3.5) * 0.14;
    pos.z += wave + ripple;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const HOLOGRAPHIC_FRAGMENT_SHADER = /* glsl */ `
  varying vec2 vUv;
  uniform float uTime;
  uniform vec2 uMouse;
  uniform vec3 uColorA;
  uniform vec3 uColorB;

  void main() {
    float waveBand = sin((vUv.x * 5.0 - vUv.y * 3.0) + uTime * 0.9) * 0.5 + 0.5;
    float radial = smoothstep(0.95, 0.08, distance(vUv, vec2(0.55, 0.5)));
    float pointerGlow = exp(-distance(vUv, uMouse) * 5.2) * 0.65;
    vec3 col = mix(uColorA, uColorB, waveBand);
    float alpha = (radial * 0.16 + pointerGlow * 0.18) * (0.65 + 0.35 * waveBand);
    gl_FragColor = vec4(col, alpha);
  }
`;

function getShaderPalette(mode) {
  if (mode === "patient" || mode === "triage") {
    return [new THREE.Color(0x06b6d4), new THREE.Color(0x0d9488)];
  }
  if (mode === "doctor" || mode === "clinical" || mode === "features") {
    return [new THREE.Color(0x2563eb), new THREE.Color(0x38bdf8)];
  }
  if (mode === "admin" || mode === "network") {
    return [new THREE.Color(0x7c3aed), new THREE.Color(0x2dd4bf)];
  }
  if (mode === "workflow") {
    return [new THREE.Color(0x4f46e5), new THREE.Color(0x14b8a6)];
  }
  return [new THREE.Color(0x4f46e5), new THREE.Color(0x06b6d4)];
}

/**
 * Multi-mode WebGL Three.js + GLSL shader renderer supporting unique 3D medical compositions
 * across Dashboards (patient, triage, tools, doctor, clinical, admin, network) and dedicated
 * public pages (features, workflow, hero).
 */
export default function HospitalThreeScene({ mode = "hero", interactive = true, className = "" }) {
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
    const initialW = container.clientWidth || window.innerWidth || 1280;
    const initialH = container.clientHeight || window.innerHeight || 720;
    const camera = new THREE.PerspectiveCamera(45, initialW / initialH, 0.1, 100);
    camera.position.set(0, 0, mode === "features" || mode === "workflow" ? 6.8 : 8.8);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(initialW, initialH);
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";
    container.appendChild(renderer.domElement);

    const [shaderColA, shaderColB] = getShaderPalette(mode);
    const shaderUniforms = {
      uTime: { value: 0 },
      uMouse: { value: new THREE.Vector2(0.55, 0.5) },
      uColorA: { value: shaderColA },
      uColorB: { value: shaderColB },
    };
    const shaderPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 11, 32, 20),
      new THREE.ShaderMaterial({
        uniforms: shaderUniforms,
        vertexShader: HOLOGRAPHIC_VERTEX_SHADER,
        fragmentShader: HOLOGRAPHIC_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    shaderPlane.position.set(0, 0, -3.4);
    scene.add(shaderPlane);

    const ambient = new THREE.AmbientLight(0xcffafe, 0.9);
    const keyLight = new THREE.PointLight(0x38bdf8, 40, 28);
    keyLight.position.set(4, 4, 5);
    const fillLight = new THREE.PointLight(0x4f46e5, 34, 28);
    fillLight.position.set(-4, -3, 4);
    scene.add(ambient, keyLight, fillLight);

    // Floating bio-particles
    const particleCount = 120;
    const posArr = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i += 1) {
      posArr[i * 3] = ((i * 73) % 100 - 50) * 0.22;
      posArr[i * 3 + 1] = ((i * 41) % 100 - 50) * 0.14;
      posArr[i * 3 + 2] = ((i * 29) % 100 - 50) * 0.16;
    }
    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute("position", new THREE.BufferAttribute(posArr, 3));
    const particles = new THREE.Points(
      particleGeo,
      new THREE.PointsMaterial({
        color: mode === "admin" || mode === "network" ? 0xa78bfa : 0x67e8f9,
        size: 0.055,
        transparent: true,
        opacity: 0.58,
      })
    );
    scene.add(particles);

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    // Deep-Space Universe Layer (Moving Saturn, Orbital Satellite, Airspace Craft & Shooting Stars)
    // (features/workflow pages already render a full-page SpaceBackground3D, so skip duplicates)
    const hasPageSpaceBackground = mode === "features" || mode === "workflow";
    const universe = hasPageSpaceBackground
      ? null
      : createCosmicUniverseLayer({ prominent: mode === "hero" });
    if (universe) scene.add(universe.group);

    const spinners = [];
    const floaters = [];
    const rings = [];
    const dnaHelices = [];
    let ambulanceObj = null;
    let robotObj = null;
    let hospitalObj = null;
    let ecgLine = null;
    let pulseHeartObj = null;

    const addRing = (radius, colorHex, rotX, tube = 0.028) => {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(radius, tube, 12, 64),
        new THREE.MeshStandardMaterial({
          color: colorHex,
          emissive: colorHex,
          emissiveIntensity: 0.55,
          transparent: true,
          opacity: 0.62,
        })
      );
      ring.rotation.x = rotX;
      rings.push(ring);
      rootGroup.add(ring);
      return ring;
    };

    if (mode === "patient") {
      rootGroup.position.set(2.5, 0.05, -0.4);
      const dna = createDnaHelix3D({ pairs: 16, radius: 0.54, height: 3.1, scale: 0.95 });
      dnaHelices.push(dna);
      rootGroup.add(dna);
      addRing(1.9, 0x2dd4bf, 1.12);
      for (let i = 0; i < 8; i += 1) {
        const cap = createMedicalCapsule3D(0x06b6d4, 0xe0f2fe, 0.12, 0.32);
        const a = (i / 8) * Math.PI * 2;
        cap.position.set(Math.cos(a) * 2.2, ((i % 4) - 1.5) * 0.7, Math.sin(a) * 1.1);
        cap.userData = { baseY: cap.position.y, phase: i * 0.75 };
        floaters.push(cap);
        rootGroup.add(cap);
      }
    } else if (mode === "triage") {
      rootGroup.position.set(2.3, 0.35, -0.4);
      pulseHeartObj = createMedicalCross3D(0x2dd4bf, 0x06b6d4, 0.85, 0.9);
      rootGroup.add(pulseHeartObj);
      addRing(1.75, 0x38bdf8, 1.2);
      ecgLine = createEcgWaveLine({ count: 120, width: 14, color: 0x2dd4bf, opacity: 0.85 });
      ecgLine.line.position.set(0, -1.65, 0.35);
      scene.add(ecgLine.line);
    } else if (mode === "tools") {
      rootGroup.position.set(2.45, 0.1, -0.4);
      const steth = createStethoscope3D(1.35);
      steth.position.set(-0.55, 0.35, 0.2);
      spinners.push(steth);
      const syr = createSyringe3D(1.25);
      syr.position.set(0.85, -0.35, 0.4);
      spinners.push(syr);
      const cross = createMedicalCross3D(0x38bdf8, 0x06b6d4, 0.42, 0.85);
      cross.position.set(0.65, 1.1, -0.3);
      spinners.push(cross);
      rootGroup.add(steth, syr, cross);
      addRing(2.1, 0x06b6d4, 1.05);
    } else if (mode === "doctor") {
      rootGroup.position.set(2.55, 0.25, -0.3);
      robotObj = createRobotDoctor3D(1.05);
      rootGroup.add(robotObj);
      addRing(1.85, 0x3b82f6, 1.18);
      ecgLine = createEcgWaveLine({ count: 120, width: 14, color: 0x38bdf8, opacity: 0.8 });
      ecgLine.line.position.set(0, -1.8, 0.3);
      scene.add(ecgLine.line);
    } else if (mode === "clinical") {
      rootGroup.position.set(2.5, 0.05, -0.4);
      const dna = createDnaHelix3D({ pairs: 15, radius: 0.5, height: 2.9, scale: 0.9 });
      dna.position.set(-0.4, 0.1, 0);
      dnaHelices.push(dna);
      const steth = createStethoscope3D(1.1);
      steth.position.set(0.95, -0.35, 0.5);
      spinners.push(steth);
      rootGroup.add(dna, steth);
      addRing(2.15, 0x60a5fa, -1.0);
    } else if (mode === "admin") {
      rootGroup.position.set(2.45, 0.0, -0.4);
      hospitalObj = createModernHospitalBuilding3D(0.92);
      rootGroup.add(hospitalObj);
      ambulanceObj = createMovingAmbulance3D(0.76);
      ambulanceObj.position.set(0, -1.55, 1.5);
      rootGroup.add(ambulanceObj);
      addRing(2.5, 0xa78bfa, 1.32);
    } else if (mode === "network") {
      rootGroup.position.set(2.45, 0.1, -0.4);
      const cross = createMedicalCross3D(0xa78bfa, 0x6366f1, 0.85, 0.88);
      spinners.push(cross);
      rootGroup.add(cross);
      addRing(1.8, 0xa78bfa, 1.15);
      addRing(2.35, 0x2dd4bf, -0.95);
    } else if (mode === "features") {
      rootGroup.position.set(0.1, 0.0, 0);
      const dna = createDnaHelix3D({ pairs: 18, radius: 0.56, height: 3.2, scale: 1.0 });
      dna.position.set(-0.45, 0.0, 0.1);
      dna.rotation.z = 0.25;
      dnaHelices.push(dna);
      const steth = createStethoscope3D(1.05);
      steth.position.set(1.05, -0.55, 0.45);
      spinners.push(steth);
      const orb = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.32, 0),
        new THREE.MeshStandardMaterial({
          color: 0x3b82f6,
          emissive: 0x2563eb,
          emissiveIntensity: 0.7,
          flatShading: true,
        })
      );
      orb.position.set(0.95, 1.25, -0.25);
      orb.userData = { baseY: 1.25, phase: 0.4 };
      floaters.push(orb);
      spinners.push(orb);
      rootGroup.add(dna, steth, orb);
      addRing(2.05, 0x38bdf8, 1.15);
    } else if (mode === "workflow") {
      rootGroup.position.set(0.05, 0.05, 0);
      hospitalObj = createModernHospitalBuilding3D(0.75);
      rootGroup.add(hospitalObj);
      ambulanceObj = createMovingAmbulance3D(0.78);
      ambulanceObj.position.set(0, -1.45, 1.35);
      rootGroup.add(ambulanceObj);
      addRing(2.1, 0x2dd4bf, 1.26);
    } else {
      rootGroup.position.set(2.35, 0.05, 0);
      pulseHeartObj = createMedicalCross3D(0x38bdf8, 0x06b6d4, 0.95, 0.9);
      rootGroup.add(pulseHeartObj);
      addRing(2.0, 0x6366f1, 1.15);
      addRing(2.5, 0x2dd4bf, -0.95);
    }

    const pointer = { tx: 0, ty: 0, cx: 0, cy: 0, uvx: 0.55, uvy: 0.5 };
    const onPointerMove = (e) => {
      if (!interactive) return;
      const nx = e.clientX / (window.innerWidth || 1);
      const ny = e.clientY / (window.innerHeight || 1);
      pointer.tx = (nx - 0.5) * 1.1;
      pointer.ty = (ny - 0.5) * 0.7;
      pointer.uvx = nx;
      pointer.uvy = 1.0 - ny;
    };
    if (interactive) {
      window.addEventListener("pointermove", onPointerMove, { passive: true });
    }

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      if (w <= 0 || h <= 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", handleResize, { passive: true });

    let rafId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      const t = clock.getElapsedTime();
      pointer.cx += (pointer.tx - pointer.cx) * 0.055;
      pointer.cy += (pointer.ty - pointer.cy) * 0.055;

      shaderUniforms.uTime.value = t;
      shaderUniforms.uMouse.value.lerp(new THREE.Vector2(pointer.uvx, pointer.uvy), 0.08);

      camera.position.x = pointer.cx * 0.85;
      camera.position.y = -pointer.cy * 0.55;
      camera.lookAt(0, 0, 0);

      particles.rotation.y = t * 0.035;

      spinners.forEach((obj, idx) => {
        obj.rotation.y = t * (0.45 + (idx % 3) * 0.14);
      });

      dnaHelices.forEach((dna) => animateDnaHelix3D(dna, t));

      floaters.forEach((f) => {
        const { baseY = 0, phase = 0 } = f.userData;
        f.position.y = baseY + Math.sin(t * 1.2 + phase) * 0.2;
      });

      rings.forEach((ring, idx) => {
        ring.rotation.z = t * (idx % 2 === 0 ? 0.35 : -0.28);
      });

      if (pulseHeartObj) {
        const pulse = 1 + Math.pow(Math.max(0, Math.sin(t * 3.0)), 6) * 0.12;
        pulseHeartObj.scale.setScalar(pulse);
        pulseHeartObj.rotation.y = t * 0.45;
      }

      if (robotObj) {
        robotObj.rotation.y = -0.35 + Math.sin(t * 0.7) * 0.25;
        robotObj.position.y = Math.sin(t * 1.2) * 0.14;
        if (robotObj.userData.rightArm) {
          robotObj.userData.rightArm.rotation.z = 0.72 + Math.sin(t * 2.1) * 0.26;
        }
        if (robotObj.userData.hoverRing) {
          robotObj.userData.hoverRing.rotation.z = t * 1.3;
        }
      }

      if (hospitalObj) {
        hospitalObj.rotation.y = t * 0.28;
        if (hospitalObj.userData.roofCross) {
          hospitalObj.userData.roofCross.rotation.y = -t * 1.2;
        }
      }

      if (ambulanceObj) {
        const a = t * 0.65;
        ambulanceObj.position.x = Math.cos(a) * 1.9;
        ambulanceObj.position.z = Math.sin(a) * 1.45;
        ambulanceObj.rotation.y = -a + Math.PI * 0.5;
        if (ambulanceObj.userData.wheels) {
          ambulanceObj.userData.wheels.forEach((w) => {
            w.rotation.z = -t * 6.0;
          });
        }
        const blink = Math.floor(t * 6) % 2 === 0;
        if (ambulanceObj.userData.sirenRedMat && ambulanceObj.userData.sirenBlueMat) {
          ambulanceObj.userData.sirenRedMat.color.setHex(blink ? 0xff2b4a : 0x450a0a);
          ambulanceObj.userData.sirenBlueMat.color.setHex(blink ? 0x172554 : 0x60a5fa);
        }
      }

      if (ecgLine) {
        ecgLine.update(t);
      }
      if (universe) universe.update(t);

      renderer.render(scene, camera);
      rafId = window.requestAnimationFrame(animate);
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", handleResize);
      if (interactive) {
        window.removeEventListener("pointermove", onPointerMove);
      }
      disposeThreeScene(scene);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [mode, interactive]);

  return (
    <div
      ref={hostRef}
      aria-hidden="true"
      className={`pointer-events-none h-full w-full ${className}`}
    />
  );
}
