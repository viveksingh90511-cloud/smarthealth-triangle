import * as THREE from "three";

export function shouldDisableWebGL() {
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

export function disposeThreeScene(scene) {
  scene.traverse((obj) => {
    if (obj.geometry) obj.geometry.dispose();
    if (obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((m) => {
        if (m.map) m.map.dispose();
        m.dispose();
      });
    }
  });
}

export function createMedicalCross3D(colorHex = 0x38bdf8, emissiveHex = 0x06b6d4, scale = 1, opacity = 0.9) {
  const group = new THREE.Group();
  const mat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    emissive: emissiveHex,
    emissiveIntensity: 0.48,
    roughness: 0.16,
    metalness: 0.22,
    transmission: 0.45,
    transparent: true,
    opacity,
  });

  const vMesh = new THREE.Mesh(new THREE.BoxGeometry(0.62 * scale, 2.0 * scale, 0.36 * scale), mat);
  const hMesh = new THREE.Mesh(new THREE.BoxGeometry(2.0 * scale, 0.62 * scale, 0.36 * scale), mat);
  group.add(vMesh, hMesh);

  const wireMat = new THREE.MeshBasicMaterial({
    color: 0x67e8f9,
    wireframe: true,
    transparent: true,
    opacity: 0.28,
  });
  const wireV = new THREE.Mesh(new THREE.BoxGeometry(0.68 * scale, 2.06 * scale, 0.42 * scale), wireMat);
  const wireH = new THREE.Mesh(new THREE.BoxGeometry(2.06 * scale, 0.68 * scale, 0.42 * scale), wireMat);
  group.add(wireV, wireH);
  return group;
}

export function createMedicalCapsule3D(colorA = 0x06b6d4, colorB = 0xf8fafc, radius = 0.15, length = 0.38) {
  const group = new THREE.Group();
  const matA = new THREE.MeshStandardMaterial({
    color: colorA,
    emissive: colorA,
    emissiveIntensity: 0.28,
    roughness: 0.22,
    metalness: 0.3,
    transparent: true,
    opacity: 0.92,
  });
  const matB = new THREE.MeshStandardMaterial({
    color: colorB,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.15,
    roughness: 0.24,
    metalness: 0.2,
    transparent: true,
    opacity: 0.92,
  });

  const cylGeo = new THREE.CylinderGeometry(radius, radius, length * 0.5, 14);
  const capGeo = new THREE.SphereGeometry(radius, 14, 10);

  const topCyl = new THREE.Mesh(cylGeo, matA);
  topCyl.position.y = length * 0.25;
  const topCap = new THREE.Mesh(capGeo, matA);
  topCap.position.y = length * 0.5;

  const botCyl = new THREE.Mesh(cylGeo, matB);
  botCyl.position.y = -length * 0.25;
  const botCap = new THREE.Mesh(capGeo, matB);
  botCap.position.y = -length * 0.5;

  group.add(topCyl, topCap, botCyl, botCap);
  return group;
}

  function createStrandLink3D(p1, p2, radius, mat) {
    const dir = new THREE.Vector3().subVectors(p2, p1);
    const len = dir.length();
    const geo = new THREE.CylinderGeometry(radius, radius, len, 8);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.addVectors(p1, p2).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    return mesh;
  }

  export function createDnaHelix3D({ pairs = 18, radius = 0.58, height = 3.4, scale = 1 } = {}) {
    const group = new THREE.Group();
      const sphereGeo = new THREE.SphereGeometry(0.115 * scale, 14, 12);
      const halfRungGeo = new THREE.CylinderGeometry(0.03 * scale, 0.03 * scale, radius * 0.92 * scale, 8);
      halfRungGeo.rotateZ(Math.PI / 2);
      const bondGeo = new THREE.SphereGeometry(0.045 * scale, 10, 8);
      const bondMat = new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        emissive: 0x67e8f9,
        emissiveIntensity: 0.75,
        roughness: 0.15,
      });

      const dnaPairs = [];
      let prevA = null;
      let prevB = null;

      for(let i = 0; i<pairs; i += 1) {
        const frac = i / (pairs - 1) - 0.5;
    const y = frac * height * scale;
    const angle = i * 0.54;
    const x = Math.cos(angle) * radius * scale;
    const z = Math.sin(angle) * radius * scale;

    const baseHueA = (i / pairs) % 1;
    const baseHueB = (baseHueA + 0.48) % 1;

    const matA = new THREE.MeshStandardMaterial({
      color: new THREE.Color().setHSL(baseHueA, 0.92, 0.58),
      emissive: new THREE.Color().setHSL(baseHueA, 0.95, 0.45),
      emissiveIntensity: 0.65,
      roughness: 0.2,
      metalness: 0.3,
    });
    const matB = new THREE.MeshStandardMaterial({
      color: new THREE.Color().setHSL(baseHueB, 0.92, 0.58),
      emissive: new THREE.Color().setHSL(baseHueB, 0.95, 0.45),
      emissiveIntensity: 0.65,
      roughness: 0.2,
      metalness: 0.3,
    });

    const posA = new THREE.Vector3(x, y, z);
    const posB = new THREE.Vector3(-x, y, -z);

    const nodeA = new THREE.Mesh(sphereGeo, matA);
    nodeA.position.copy(posA);
    const nodeB = new THREE.Mesh(sphereGeo, matB);
    nodeB.position.copy(posB);

    const halfOffset = (radius * 0.46) * scale;
    const rungA = new THREE.Mesh(halfRungGeo, matA);
    rungA.position.set(Math.cos(angle) * halfOffset, y, Math.sin(angle) * halfOffset);
    rungA.rotation.y = -angle;

    const rungB = new THREE.Mesh(halfRungGeo, matB);
    rungB.position.set(-Math.cos(angle) * halfOffset, y, -Math.sin(angle) * halfOffset);
    rungB.rotation.y = -angle;

    const centerBond = new THREE.Mesh(bondGeo, bondMat);
    centerBond.position.set(0, y, 0);

    if (prevA && prevB) {
      group.add(createStrandLink3D(prevA, posA, 0.026 * scale, matA));
      group.add(createStrandLink3D(prevB, posB, 0.026 * scale, matB));
    }
    prevA = posA;
    prevB = posB;

    group.add(nodeA, nodeB, rungA, rungB, centerBond);
    dnaPairs.push({
      nodeA,
      nodeB,
      matA,
      matB,
      baseHueA,
      baseHueB,
      phase: i * 0.42,
    });
  }

  group.userData.dnaPairs = dnaPairs;
  return group;
}

export function animateDnaHelix3D(dnaGroup, t) {
  if (!dnaGroup) return;
  dnaGroup.rotation.y = t * 0.85;
  const pairs = dnaGroup.userData?.dnaPairs;
  if (!Array.isArray(pairs)) return;

  for (let i = 0; i < pairs.length; i += 1) {
    const p = pairs[i];
    const hA = (p.baseHueA + t * 0.14) % 1;
    const hB = (p.baseHueB + t * 0.14) % 1;
    p.matA.color.setHSL(hA, 0.92, 0.58);
    p.matA.emissive.setHSL(hA, 0.95, 0.44);
    p.matB.color.setHSL(hB, 0.92, 0.58);
    p.matB.emissive.setHSL(hB, 0.95, 0.44);

    const pulse = 0.55 + Math.sin(t * 3.2 - p.phase) * 0.35;
    p.matA.emissiveIntensity = pulse;
    p.matB.emissiveIntensity = 0.55 + Math.cos(t * 3.2 - p.phase) * 0.35;

    const sphereScale = 1 + Math.sin(t * 3.0 - p.phase) * 0.16;
    p.nodeA.scale.setScalar(sphereScale);
    p.nodeB.scale.setScalar(1 + Math.cos(t * 3.0 - p.phase) * 0.16);
  }
}

export function createRobotDoctor3D(scale = 1) {
  const group = new THREE.Group();

  const shellMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    emissive: 0x1e293b,
    emissiveIntensity: 0.12,
    roughness: 0.24,
    metalness: 0.45,
  });
  const jointMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.4,
    metalness: 0.7,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: 0x020617,
    emissive: 0x0f172a,
    roughness: 0.1,
    metalness: 0.8,
  });
  const glowMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

  // Head & futuristic medical visor
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.76 * scale, 0.56 * scale, 0.64 * scale), shellMat);
  head.position.y = 1.08 * scale;
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.62 * scale, 0.24 * scale, 0.08 * scale), visorMat);
  visor.position.set(0, 1.1 * scale, 0.31 * scale);

  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.055 * scale, 10, 10), glowMat);
  eyeL.position.set(-0.14 * scale, 1.1 * scale, 0.35 * scale);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.14 * scale;

  // Headband cyan lamp
  const headBeacon = new THREE.Mesh(new THREE.CylinderGeometry(0.08 * scale, 0.08 * scale, 0.06 * scale, 12), glowMat);
  headBeacon.rotation.x = Math.PI / 2;
  headBeacon.position.set(0, 1.29 * scale, 0.31 * scale);

  // Torso with chest medical emblem
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.46 * scale, 0.36 * scale, 1.05 * scale, 16), shellMat);
  torso.position.y = 0.24 * scale;

  const chestPanel = new THREE.Mesh(new THREE.BoxGeometry(0.42 * scale, 0.42 * scale, 0.08 * scale), jointMat);
  chestPanel.position.set(0, 0.34 * scale, 0.42 * scale);
  const chestCross = createMedicalCross3D(0x2dd4bf, 0x06b6d4, 0.14 * scale, 0.95);
  chestCross.position.set(0, 0.34 * scale, 0.47 * scale);

  // Articulated arms (right arm slightly raised like greeting / scanning)
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.58 * scale, 0.52 * scale, 0);
  const armGeo = new THREE.CylinderGeometry(0.11 * scale, 0.09 * scale, 0.72 * scale, 12);
  const lMesh = new THREE.Mesh(armGeo, shellMat);
  lMesh.position.y = -0.25 * scale;
  const lHand = new THREE.Mesh(new THREE.SphereGeometry(0.11 * scale, 10, 10), jointMat);
  lHand.position.y = -0.62 * scale;
  leftArm.add(lMesh, lHand);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.58 * scale, 0.52 * scale, 0);
  const rMesh = new THREE.Mesh(armGeo, shellMat);
  rMesh.position.y = -0.25 * scale;
  const rHand = new THREE.Mesh(new THREE.SphereGeometry(0.11 * scale, 10, 10), glowMat);
  rHand.position.y = -0.62 * scale;
  rightArm.add(rMesh, rHand);
  rightArm.rotation.z = 0.65;

  // Hover base ring
  const hoverRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.55 * scale, 0.032 * scale, 10, 48),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.7 })
  );
  hoverRing.rotation.x = Math.PI / 2;
  hoverRing.position.y = -0.58 * scale;

  group.add(head, visor, eyeL, eyeR, headBeacon, torso, chestPanel, chestCross, leftArm, rightArm, hoverRing);
  group.userData.rightArm = rightArm;
  group.userData.leftArm = leftArm;
  group.userData.hoverRing = hoverRing;
  return group;
}

export function createModernHospitalBuilding3D(scale = 1) {
  const group = new THREE.Group();

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    emissive: 0x1d4ed8,
    emissiveIntensity: 0.25,
    roughness: 0.16,
    metalness: 0.25,
    transparent: true,
    opacity: 0.85,
  });
  const wireMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    wireframe: true,
    transparent: true,
    opacity: 0.35,
  });
  const floorGlowMat = new THREE.MeshBasicMaterial({
    color: 0x67e8f9,
    transparent: true,
    opacity: 0.7,
  });

  const towers = [
    { w: 1.5, h: 2.7, d: 1.35, x: 0, y: 0.1 },
    { w: 1.15, h: 1.75, d: 1.1, x: -1.42, y: -0.38 },
    { w: 1.15, h: 1.95, d: 1.1, x: 1.42, y: -0.28 },
  ];

  towers.forEach((t) => {
    const body = new THREE.Mesh(new THREE.BoxGeometry(t.w * scale, t.h * scale, t.d * scale), glassMat);
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry((t.w + 0.04) * scale, (t.h + 0.04) * scale, (t.d + 0.04) * scale),
      wireMat
    );
    body.position.set(t.x * scale, t.y * scale, 0);
    frame.position.set(t.x * scale, t.y * scale, 0);
    group.add(body, frame);
  });

  // Illuminated floor strips on central tower
  for (let i = -2; i <= 2; i += 1) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(1.56 * scale, 0.055 * scale, 1.4 * scale), floorGlowMat);
    strip.position.set(0, (0.1 + i * 0.42) * scale, 0);
    group.add(strip);
  }

  // Helipad / roof deck
  const helipad = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55 * scale, 0.55 * scale, 0.06 * scale, 24),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.5, roughness: 0.3 })
  );
  helipad.position.set(-1.42 * scale, 0.52 * scale, 0);
  group.add(helipad);

  // Rotating glowing rooftop cross
  const roofCross = createMedicalCross3D(0x2dd4bf, 0x06b6d4, 0.42 * scale, 0.95);
  roofCross.position.set(0, 1.85 * scale, 0);
  group.add(roofCross);
  group.userData.roofCross = roofCross;

  return group;
}

export function createMovingAmbulance3D(scale = 1) {
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.22,
    metalness: 0.25,
  });
  const stripeMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const cabinGlassMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.4,
    roughness: 0.1,
  });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.65 });

  // Main rear box & front cab
  const cargo = new THREE.Mesh(new THREE.BoxGeometry(1.15 * scale, 0.62 * scale, 0.56 * scale), bodyMat);
  cargo.position.set(-0.18 * scale, 0.28 * scale, 0);

  const cab = new THREE.Mesh(new THREE.BoxGeometry(0.48 * scale, 0.44 * scale, 0.54 * scale), bodyMat);
  cab.position.set(0.6 * scale, 0.19 * scale, 0);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.14 * scale, 0.24 * scale, 0.46 * scale), cabinGlassMat);
  windshield.position.set(0.76 * scale, 0.27 * scale, 0);

  // Emergency stripes & side cross
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.17 * scale, 0.09 * scale, 0.58 * scale), stripeMat);
  stripe.position.set(-0.18 * scale, 0.22 * scale, 0);

  const crossF = createMedicalCross3D(0xef4444, 0xdc2626, 0.13 * scale, 0.95);
  crossF.position.set(-0.22 * scale, 0.36 * scale, 0.29 * scale);
  const crossB = crossF.clone();
  crossB.position.z = -0.29 * scale;

  // Wheels
  const wheelGeo = new THREE.CylinderGeometry(0.14 * scale, 0.14 * scale, 0.1 * scale, 16);
  wheelGeo.rotateX(Math.PI / 2);
  const wheelOffsets = [
    [-0.48, 0.02, 0.28],
    [0.52, 0.02, 0.28],
    [-0.48, 0.02, -0.28],
    [0.52, 0.02, -0.28],
  ];
  const wheels = wheelOffsets.map(([x, y, z]) => {
    const w = new THREE.Mesh(wheelGeo, wheelMat);
    w.position.set(x * scale, y * scale, z * scale);
    group.add(w);
    return w;
  });

  // Flashing roof beacons (red & electric blue)
  const sirenRedMat = new THREE.MeshBasicMaterial({ color: 0xff2b4a });
  const sirenBlueMat = new THREE.MeshBasicMaterial({ color: 0x3b82f6 });
  const sirenRed = new THREE.Mesh(new THREE.BoxGeometry(0.14 * scale, 0.09 * scale, 0.16 * scale), sirenRedMat);
  sirenRed.position.set(0.45 * scale, 0.46 * scale, 0.12 * scale);
  const sirenBlue = new THREE.Mesh(new THREE.BoxGeometry(0.14 * scale, 0.09 * scale, 0.16 * scale), sirenBlueMat);
  sirenBlue.position.set(0.45 * scale, 0.46 * scale, -0.12 * scale);

  // Glowing headlights
  const headlightMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const hlL = new THREE.Mesh(new THREE.SphereGeometry(0.045 * scale, 8, 8), headlightMat);
  hlL.position.set(0.85 * scale, 0.1 * scale, 0.17 * scale);
  const hlR = hlL.clone();
  hlR.position.z = -0.17 * scale;

  group.add(cargo, cab, windshield, stripe, crossF, crossB, sirenRed, sirenBlue, hlL, hlR);
  group.userData.sirenRedMat = sirenRedMat;
  group.userData.sirenBlueMat = sirenBlueMat;
  group.userData.wheels = wheels;
  return group;
}

export function createStethoscope3D(scale = 1) {
  const group = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.25,
    roughness: 0.2,
    metalness: 0.8,
  });
  const tubeMat = new THREE.MeshStandardMaterial({
    color: 0x06b6d4,
    emissive: 0x0284c7,
    emissiveIntensity: 0.35,
    roughness: 0.32,
  });

  const earArc = new THREE.Mesh(new THREE.TorusGeometry(0.32 * scale, 0.035 * scale, 10, 28, Math.PI), metalMat);
  earArc.rotation.z = Math.PI;
  earArc.position.y = 0.28 * scale;

  const tube = new THREE.Mesh(new THREE.TorusGeometry(0.42 * scale, 0.032 * scale, 10, 32, Math.PI * 1.15), tubeMat);
  tube.rotation.z = -Math.PI * 0.2;
  tube.position.set(0.12 * scale, -0.25 * scale, 0);

  const chestPiece = new THREE.Mesh(new THREE.CylinderGeometry(0.19 * scale, 0.19 * scale, 0.07 * scale, 20), metalMat);
  chestPiece.rotation.x = Math.PI / 2;
  chestPiece.position.set(0.48 * scale, -0.45 * scale, 0.04 * scale);

  group.add(earArc, tube, chestPiece);
  return group;
}

export function createSyringe3D(scale = 1) {
  const group = new THREE.Group();
  const barrelMat = new THREE.MeshPhysicalMaterial({
    color: 0xe0f2fe,
    roughness: 0.15,
    transparent: true,
    opacity: 0.55,
  });
  const serumMat = new THREE.MeshStandardMaterial({
    color: 0x06b6d4,
    emissive: 0x06b6d4,
    emissiveIntensity: 0.65,
    transparent: true,
    opacity: 0.85,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.2,
    metalness: 0.9,
  });

  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.12 * scale, 0.12 * scale, 0.72 * scale, 16), barrelMat);
  const serum = new THREE.Mesh(new THREE.CylinderGeometry(0.09 * scale, 0.09 * scale, 0.44 * scale, 16), serumMat);
  serum.position.y = 0.08 * scale;
  const plunger = new THREE.Mesh(new THREE.CylinderGeometry(0.035 * scale, 0.035 * scale, 0.42 * scale, 12), steelMat);
  plunger.position.y = -0.52 * scale;
  const thumbPad = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * scale, 0.14 * scale, 0.04 * scale, 14), steelMat);
  thumbPad.position.y = -0.73 * scale;
  const needle = new THREE.Mesh(new THREE.CylinderGeometry(0.015 * scale, 0.008 * scale, 0.48 * scale, 8), steelMat);
  needle.position.y = 0.58 * scale;

  group.add(barrel, serum, plunger, thumbPad, needle);
  group.rotation.z = -0.52;
  return group;
}

export function createCareTeamFigures3D(scale = 1) {
  const group = new THREE.Group();
  const buildPerson = (coatColor, badgeColor) => {
    const p = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({
      color: coatColor,
      emissive: badgeColor,
      emissiveIntensity: 0.3,
      roughness: 0.3,
      transparent: true,
      opacity: 0.9,
    });
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.11 * scale, 12, 10), mat);
    head.position.y = 0.34 * scale;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.1 * scale, 0.14 * scale, 0.38 * scale, 12), mat);
    body.position.y = 0.06 * scale;
    p.add(head, body);
    return p;
  };

  const doctor = buildPerson(0xe0f2fe, 0x3b82f6);
  doctor.position.set(-0.22 * scale, 0, 0);
  const nurse = buildPerson(0xccfbf1, 0x14b8a6);
  nurse.position.set(0.22 * scale, 0, 0.06 * scale);
  group.add(doctor, nurse);
  group.userData.doctor = doctor;
  group.userData.nurse = nurse;
  return group;
}

export function ecgWaveY(phase) {
  const t = ((phase % 1) + 1) % 1;
  if (t > 0.18 && t < 0.25) return Math.sin(((t - 0.18) / 0.07) * Math.PI) * 0.22;
  if (t >= 0.34 && t < 0.37) return -0.28;
  if (t >= 0.37 && t < 0.41) return 1.15;
  if (t >= 0.41 && t < 0.45) return -0.45;
  if (t >= 0.56 && t < 0.68) return Math.sin(((t - 0.56) / 0.12) * Math.PI) * 0.28;
  return 0;
}

export function createEcgWaveLine({ count = 140, width = 15, color = 0x38bdf8, opacity = 0.82 } = {}) {
  const positions = new Float32Array(count * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity });
  const line = new THREE.Line(geo, mat);

  const pulseHead = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 14, 14),
    new THREE.MeshBasicMaterial({ color: 0x67e8f9 })
  );
  line.add(pulseHead);

  const update = (t) => {
    for (let i = 0; i < count; i += 1) {
      const frac = i / (count - 1);
      positions[i * 3] = (frac - 0.5) * width;
      positions[i * 3 + 1] = ecgWaveY(frac * 2.1 - t * 0.26);
      positions[i * 3 + 2] = Math.sin(frac * 4 + t) * 0.3;
    }
    line.geometry.attributes.position.needsUpdate = true;
    const leadIdx = Math.floor(((t * 0.26) % 1) * (count - 1));
    pulseHead.position.set((leadIdx / (count - 1) - 0.5) * width, ecgWaveY(0.39), 0);
  };

  return { line, update };
}

export function createSaturnPlanet3D(scale = 1, opacity = 0.96) {
  const group = new THREE.Group();

  // Procedural banded Saturn surface texture
  const bodyCanvas = document.createElement("canvas");
  bodyCanvas.width = 512;
  bodyCanvas.height = 256;
  const bCtx = bodyCanvas.getContext("2d");
  const bodyGrad = bCtx.createLinearGradient(0, 0, 0, 256);
  bodyGrad.addColorStop(0.0, "#1e293b");
  bodyGrad.addColorStop(0.18, "#d4a373");
  bodyGrad.addColorStop(0.32, "#fde68a");
  bodyGrad.addColorStop(0.46, "#b48a5a");
  bodyGrad.addColorStop(0.62, "#f3e8c8");
  bodyGrad.addColorStop(0.76, "#7dd3fc");
  bodyGrad.addColorStop(1.0, "#0f172a");
  bCtx.fillStyle = bodyGrad;
  bCtx.fillRect(0, 0, 512, 256);

  // Faint atmospheric swirl stripes
  bCtx.fillStyle = "rgba(255, 255, 255, 0.14)";
  for (let y = 24; y < 235; y += 22) {
    bCtx.fillRect(0, y, 512, 5);
  }
  const planetTex = new THREE.CanvasTexture(bodyCanvas);
  planetTex.needsUpdate = true;

  const planetBody = new THREE.Mesh(
    new THREE.SphereGeometry(1.0 * scale, 28, 22),
    new THREE.MeshStandardMaterial({
      map: planetTex,
      roughness: 0.58,
      metalness: 0.12,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.1,
      transparent: opacity < 1,
      opacity,
    })
  );

  // Multi-band translucent Saturn rings with Cassini division
  const ringCanvas = document.createElement("canvas");
  ringCanvas.width = 512;
  ringCanvas.height = 512;
  const rCtx = ringCanvas.getContext("2d");
  const cx = 256;
  const cy = 256;
  const rGrad = rCtx.createRadialGradient(cx, cy, 130, cx, cy, 252);
  rGrad.addColorStop(0.0, "rgba(0,0,0,0)");
  rGrad.addColorStop(0.12, "rgba(253, 230, 138, 0.72)");
  rGrad.addColorStop(0.36, "rgba(212, 163, 115, 0.85)");
  rGrad.addColorStop(0.47, "rgba(15, 23, 42, 0.08)"); // Cassini gap
  rGrad.addColorStop(0.56, "rgba(125, 211, 252, 0.65)");
  rGrad.addColorStop(0.84, "rgba(56, 189, 248, 0.35)");
  rGrad.addColorStop(1.0, "rgba(0,0,0,0)");
  rCtx.fillStyle = rGrad;
  rCtx.fillRect(0, 0, 512, 512);
  const ringTex = new THREE.CanvasTexture(ringCanvas);
  ringTex.needsUpdate = true;

  const ringGeo = new THREE.RingGeometry(1.36 * scale, 2.42 * scale, 64);
  // Map radial planar UVs so radial ring gradient aligns cleanly
  const uv = ringGeo.attributes.uv;
  const pos = ringGeo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const px = pos.getX(i) / (2.42 * scale);
    const py = pos.getY(i) / (2.42 * scale);
    uv.setXY(i, px * 0.5 + 0.5, py * 0.5 + 0.5);
  }
  const rings = new THREE.Mesh(
    ringGeo,
    new THREE.MeshBasicMaterial({
      map: ringTex,
      transparent: true,
      opacity: opacity * 0.92,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  rings.rotation.x = Math.PI * 0.4;
  rings.rotation.z = 0.24;

  // Faint atmospheric rim glow
  const halo = new THREE.Mesh(
    new THREE.SphereGeometry(1.16 * scale, 20, 16),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.1 * opacity,
      side: THREE.BackSide,
      depthWrite: false,
    })
  );

  // Orbiting tiny moon
  const moonPivot = new THREE.Group();
  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(0.16 * scale, 12, 10),
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      emissive: 0x60a5fa,
      emissiveIntensity: 0.35,
      roughness: 0.5,
    })
  );
  moon.position.set(2.85 * scale, 0.35 * scale, 0);
  moonPivot.add(moon);

  group.add(planetBody, rings, halo, moonPivot);
  group.rotation.z = -0.22;
  group.userData = { planetBody, rings, moonPivot };
  return group;
}

export function createOrbitalSatellite3D(scale = 1) {
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.28,
    metalness: 0.72,
  });
  const solarMat = new THREE.MeshStandardMaterial({
    color: 0x1d4ed8,
    emissive: 0x2563eb,
    emissiveIntensity: 0.45,
    roughness: 0.18,
    metalness: 0.5,
  });

  const bus = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * scale, 0.22 * scale, 0.62 * scale, 10), bodyMat);
  bus.rotation.z = Math.PI / 2;

  const dish = new THREE.Mesh(new THREE.ConeGeometry(0.24 * scale, 0.18 * scale, 16, 1, true), bodyMat);
  dish.rotation.z = -Math.PI / 2;
  dish.position.set(-0.4 * scale, 0, 0);

  const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.03 * scale, 0.03 * scale, 1.9 * scale, 8), bodyMat);
  const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.46 * scale, 0.72 * scale, 0.03 * scale), solarMat);
  wingL.position.y = 0.62 * scale;
  const wingR = wingL.clone();
  wingR.position.y = -0.62 * scale;

  const beaconMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.065 * scale, 8, 8), beaconMat);
  beacon.position.set(0.35 * scale, 0, 0);

  group.add(bus, dish, strut, wingL, wingR, beacon);
  group.userData = { beaconMat };
  return group;
}

export function createAirspaceCraft3D(scale = 1) {
  const group = new THREE.Group();

  const hullMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.2,
    metalness: 0.55,
  });
  const wingMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.28,
    metalness: 0.65,
  });
  const canopyMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const engineGlowMat = new THREE.MeshBasicMaterial({
    color: 0x67e8f9,
    transparent: true,
    opacity: 0.88,
  });

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.16 * scale, 0.9 * scale, 12), hullMat);
  nose.rotation.z = -Math.PI / 2;
  nose.position.x = 0.25 * scale;

  const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * scale, 0.14 * scale, 0.55 * scale, 12), hullMat);
  fuselage.rotation.z = -Math.PI / 2;
  fuselage.position.x = -0.25 * scale;

  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.11 * scale, 10, 8), canopyMat);
  canopy.scale.set(1.5, 0.7, 0.85);
  canopy.position.set(0.1 * scale, 0.1 * scale, 0);

  // Swept delta wings
  const wingGeo = new THREE.BoxGeometry(0.45 * scale, 0.03 * scale, 1.15 * scale);
  const wings = new THREE.Mesh(wingGeo, wingMat);
  wings.position.set(-0.22 * scale, -0.02 * scale, 0);

  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.28 * scale, 0.26 * scale, 0.03 * scale), wingMat);
  fin.position.set(-0.4 * scale, 0.14 * scale, 0);

  // Dual glowing ion thrusters + subtle trail beam
  const thruster = new THREE.Mesh(new THREE.ConeGeometry(0.09 * scale, 0.42 * scale, 10), engineGlowMat);
  thruster.rotation.z = Math.PI / 2;
  thruster.position.set(-0.68 * scale, 0, 0);

  const navLightMat = new THREE.MeshBasicMaterial({ color: 0x3b82f6 });
  const tipL = new THREE.Mesh(new THREE.SphereGeometry(0.035 * scale, 8, 8), navLightMat);
  tipL.position.set(-0.22 * scale, 0, 0.58 * scale);
  const tipR = tipL.clone();
  tipR.position.z = -0.58 * scale;

  group.add(nose, fuselage, canopy, wings, fin, thruster, tipL, tipR);
  group.userData = { thruster, engineGlowMat, navLightMat };
  return group;
}

export function createShootingStars3D(count = 4) {
  const group = new THREE.Group();
  const streaks = [];

  for (let i = 0; i < count; i += 1) {
    const mat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? 0x93c5fd : 0x67e8f9,
      transparent: true,
      opacity: 0,
    });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.022, 0.022), mat);
    mesh.rotation.z = -0.34 - (i % 3) * 0.1;
    streaks.push({
      mesh,
      mat,
      period: 5.5 + i * 2.1,
      offset: i * 1.9,
      yBase: 2.8 - i * 0.9,
      zBase: -5.2 - (i % 2) * 0.9,
    });
    group.add(mesh);
  }

  const update = (t) => {
    streaks.forEach((s) => {
      const cycle = ((t + s.offset) % s.period) / s.period;
      if (cycle < 0.22) {
        const p = cycle / 0.22;
        s.mesh.position.set(-7 + p * 14, s.yBase - p * 3.4, s.zBase);
        s.mat.opacity = Math.sin(p * Math.PI) * 0.85;
      } else {
        s.mat.opacity = 0;
      }
    });
  };

  return { group, update };
}

export function createLegacyCosmicUniverseLayer({ prominent = true } = {}) {
  const group = new THREE.Group();
  const opacity = prominent ? 0.95 : 0.72;

  const saturn = createSaturnPlanet3D(prominent ? 1.05 : 0.76, opacity);
  saturn.position.set(prominent ? -4.4 : -3.8, prominent ? 2.15 : 2.1, -5.2);
  group.add(saturn);

  const satellite = createOrbitalSatellite3D(prominent ? 0.72 : 0.56);
  satellite.position.set(prominent ? 4.35 : 3.7, prominent ? 2.25 : 2.0, -4.4);
  group.add(satellite);

  const aircraft = createAirspaceCraft3D(prominent ? 0.65 : 0.5);
  aircraft.position.set(-5.0, prominent ? 1.05 : -1.8, -3.4);
  group.add(aircraft);

  const shootingStars = createShootingStars3D(prominent ? 4 : 3);
  group.add(shootingStars.group);

  const update = (t) => {
    // Moving ringed Saturn gliding gently on deep-space arc
    saturn.position.x = (prominent ? -4.3 : -3.7) + Math.sin(t * 0.14) * 0.7;
    saturn.position.y = (prominent ? 2.15 : 2.05) + Math.cos(t * 0.18) * 0.25;
    if (saturn.userData.planetBody) {
      saturn.userData.planetBody.rotation.y = t * 0.18;
    }
    if (saturn.userData.rings) {
      saturn.userData.rings.rotation.z = 0.24 + Math.sin(t * 0.25) * 0.06;
    }
    if (saturn.userData.moonPivot) {
      saturn.userData.moonPivot.rotation.y = t * 0.7;
    }

    // Orbital telemetry satellite drifting & blinking
    satellite.position.x = (prominent ? 4.25 : 3.65) + Math.cos(t * 0.2) * 0.65;
    satellite.position.y = (prominent ? 2.2 : 1.95) + Math.sin(t * 0.26) * 0.32;
    satellite.rotation.y = -0.55 + Math.sin(t * 0.35) * 0.35;
    satellite.rotation.x = 0.22 + Math.cos(t * 0.28) * 0.12;
    if (satellite.userData.beaconMat) {
      satellite.userData.beaconMat.color.setHex(Math.floor(t * 3) % 2 === 0 ? 0x38bdf8 : 0x1e3a8a);
    }

    // Airspace aero-shuttle cruising smoothly across upper sky corridor
    const airCycle = ((t * 0.11 + 0.35) % 1) * 2 - 1; // -1 .. +1
    aircraft.position.x = airCycle * 6.4;
    aircraft.position.y = (prominent ? 1.15 : -1.55) + Math.sin(airCycle * Math.PI) * 0.55;
    aircraft.position.z = -3.4 + Math.cos(airCycle * Math.PI * 0.5) * 0.6;
    aircraft.rotation.x = Math.sin(t * 1.4) * 0.12;
    aircraft.rotation.z = Math.cos(airCycle * Math.PI) * 0.12;
    if (aircraft.userData.engineGlowMat) {
      aircraft.userData.engineGlowMat.opacity = 0.65 + Math.sin(t * 12) * 0.25;
    }

    shootingStars.update(t);
  };

  return { group, update };
}

/* ============================================================
   Resolutes-style glossy stylized space props
   ============================================================ */

export function createStripedCraterPlanet3D(scale = 1) {
  const group = new THREE.Group();

  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  const bands = ["#6d28d9", "#8b5cf6", "#5b21b6", "#a78bfa", "#7c3aed", "#4c1d95", "#8b5cf6", "#6d28d9"];
  const bandH = 256 / bands.length;
  bands.forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.fillRect(0, i * bandH, 512, bandH + 1);
  });
  ctx.fillStyle = "rgba(255,255,255,0.07)";
  for (let y = 10; y < 256; y += 32) ctx.fillRect(0, y, 512, 6);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;

  const tilt = new THREE.Group();
  tilt.rotation.z = -0.38;

  const body = new THREE.Mesh(
    new THREE.SphereGeometry(1.0 * scale, 32, 24),
    new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.3,
      metalness: 0.22,
      emissive: 0x4c1d95,
      emissiveIntensity: 0.2,
    })
  );
  tilt.add(body);

  // Dark crater hole with glossy rim on the front face
  const dir = new THREE.Vector3(0.4, 0.38, 0.83).normalize();
  const crater = new THREE.Group();
  const hole = new THREE.Mesh(
    new THREE.CircleGeometry(0.25 * scale, 28),
    new THREE.MeshBasicMaterial({ color: 0x2e1065, side: THREE.DoubleSide })
  );
  const rim = new THREE.Mesh(
    new THREE.RingGeometry(0.25 * scale, 0.32 * scale, 28),
    new THREE.MeshBasicMaterial({ color: 0xc4b5fd, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
  );
  crater.add(hole, rim);
  crater.position.copy(dir).multiplyScalar(1.04 * scale);
  crater.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
  tilt.add(crater);

  group.add(tilt);
  group.userData = { body };
  return group;
}

export function createNeonRingPlanet3D(scale = 1) {
  const group = new THREE.Group();

  const body = new THREE.Mesh(
    new THREE.SphereGeometry(0.82 * scale, 32, 24),
    new THREE.MeshStandardMaterial({
      color: 0x1d4ed8,
      emissive: 0x1e40af,
      emissiveIntensity: 0.55,
      roughness: 0.24,
      metalness: 0.32,
    })
  );

  const ringGroup = new THREE.Group();
  const ringCore = new THREE.Mesh(
    new THREE.TorusGeometry(1.55 * scale, 0.04 * scale, 12, 96),
    new THREE.MeshBasicMaterial({ color: 0xbae6fd })
  );
  const ringGlow = new THREE.Mesh(
    new THREE.TorusGeometry(1.55 * scale, 0.13 * scale, 12, 96),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  ringGroup.add(ringCore, ringGlow);
  ringGroup.rotation.x = Math.PI * 0.42;
  ringGroup.rotation.z = -0.35;

  group.add(body, ringGroup);
  group.userData = { body, ringGroup };
  return group;
}

export function createAsteroid3D(scale = 1, seed = 1) {
  const geo = new THREE.IcosahedronGeometry(0.5 * scale, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const n = 0.82 + 0.34 * Math.abs(Math.sin(vx * 4.1 + vy * 3.3 + vz * 2.7 + seed * 1.9));
    pos.setXYZ(i, vx * n, vy * n * 0.9, vz * n);
  }
  geo.computeVertexNormals();
  return new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.86, metalness: 0.1, flatShading: true })
  );
}

/**
 * Resolutes-style living space layer: glossy striped crater planet, neon-ringed blue planet,
 * tumbling asteroids, orbital satellite, airspace craft & shooting stars.
 */
export function createCosmicUniverseLayer({ prominent = true } = {}) {
  const group = new THREE.Group();
  const k = prominent ? 1 : 0.72;

  const neon = createNeonRingPlanet3D(0.92 * k);
  neon.position.set(7.0, 3.15, -4.9);
  group.add(neon);

  const purple = createStripedCraterPlanet3D(0.95 * k);
  purple.position.set(-7.1, 3.15, -5.0);
  group.add(purple);

  const satellite = createOrbitalSatellite3D(0.68 * k);
  satellite.position.set(-3.1, 3.25, -4.8);
  group.add(satellite);

  const aircraft = createAirspaceCraft3D(0.62 * k);
  aircraft.position.set(-5.5, 2.45, -3.8);
  group.add(aircraft);

  const asteroidSpecs = [
    { x: 0.8, y: 3.15, z: -4.4, s: 0.34 },
    { x: -1.9, y: -2.65, z: -3.9, s: 0.28 },
    { x: 5.8, y: -1.95, z: -4.6, s: 0.42 },
  ];
  const asteroids = asteroidSpecs.map((spec, idx) => {
    const a = createAsteroid3D(spec.s * k, idx + 1);
    a.position.set(spec.x, spec.y, spec.z);
    a.userData = { base: a.position.clone(), phase: idx * 1.7 };
    group.add(a);
    return a;
  });

  const shootingStars = createShootingStars3D(prominent ? 4 : 3);
  group.add(shootingStars.group);

  const update = (t) => {
    // Top-right ringed planet cruising smoothly across upper-right sky
    neon.position.x = 7.0 + Math.cos(t * 0.42) * 0.78;
    neon.position.y = 3.15 + Math.sin(t * 0.56) * 0.36;
    if (neon.userData.body) neon.userData.body.rotation.y = t * 0.36;
    if (neon.userData.ringGroup) {
      neon.userData.ringGroup.rotation.z = -0.35 + Math.sin(t * 0.48) * 0.12;
    }

    // Top-left striped crater planet cruising smoothly across upper-left sky
    purple.position.x = -7.1 + Math.sin(t * 0.45) * 0.78;
    purple.position.y = 3.15 + Math.cos(t * 0.55) * 0.36;
    if (purple.userData.body) purple.userData.body.rotation.y = t * 0.32;

    satellite.position.x = -3.1 + Math.cos(t * 0.24) * 0.65;
    satellite.position.y = 3.25 + Math.sin(t * 0.32) * 0.25;
    satellite.rotation.y = -0.5 + Math.sin(t * 0.35) * 0.4;
    satellite.rotation.x = 0.22 + Math.cos(t * 0.28) * 0.12;
    if (satellite.userData.beaconMat) {
      satellite.userData.beaconMat.color.setHex(Math.floor(t * 3) % 2 === 0 ? 0x38bdf8 : 0x1e3a8a);
    }

    const airCycle = ((t * 0.11 + 0.35) % 1) * 2 - 1;
    aircraft.position.x = airCycle * 6.8;
    aircraft.position.y = 2.45 + Math.sin(airCycle * Math.PI) * 0.45;
    aircraft.position.z = -3.8 + Math.cos(airCycle * Math.PI * 0.5) * 0.55;
    aircraft.rotation.x = Math.sin(t * 1.4) * 0.12;
    aircraft.rotation.z = Math.cos(airCycle * Math.PI) * 0.12;
    if (aircraft.userData.engineGlowMat) {
      aircraft.userData.engineGlowMat.opacity = 0.65 + Math.sin(t * 12) * 0.25;
    }

    asteroids.forEach((a, i) => {
      const { base, phase } = a.userData;
      a.position.x = base.x + Math.sin(t * 0.25 + phase) * 0.35;
      a.position.y = base.y + Math.cos(t * 0.31 + phase) * 0.28;
      a.rotation.x = t * (0.3 + i * 0.08);
      a.rotation.y = t * (0.22 + i * 0.06);
    });

    shootingStars.update(t);
  };

  return { group, update };
}
