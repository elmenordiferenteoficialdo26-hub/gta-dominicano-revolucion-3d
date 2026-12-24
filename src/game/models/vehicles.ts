import * as THREE from 'three';
import { VehicleType } from '../types';
import { ProceduralTextures } from '../textures';
import { createRdFleetRig, RD_FLEET_TYPES } from './rdFleet';

export interface VehicleRig {
  root: THREE.Group;
  body: THREE.Group;
  wheels: THREE.Object3D[];
  frontSteerPivots: THREE.Object3D[];
  headlights: THREE.Mesh[];
  taillights: THREE.Mesh[];
  headlightBeam?: THREE.SpotLight;
  headlightTarget?: THREE.Object3D;
  sirenRed?: THREE.Mesh;
  sirenBlue?: THREE.Mesh;
  sirenLight?: THREE.PointLight;
  neonMesh?: THREE.Mesh;
  sparkGroup?: THREE.Group;
  exhaustFlames?: THREE.Group;
  backfireGroup?: THREE.Group;
  dispose: () => void;
}

export interface HelicopterRig {
  root: THREE.Group;
  mainRotor: THREE.Group;
  tailRotor: THREE.Group;
  searchlight: THREE.SpotLight;
  searchlightBeam: THREE.Mesh;
  strobeRed: THREE.Mesh;
  dispose: () => void;
}

// Sculpted low-profile alloy wheel with treaded rubber tire, ventilated disc brake & red caliper
function makeSportWheel(
  radius: number,
  width: number,
  rimColor: string,
  caliperColor: string,
  spokeCount: number,
  mats: THREE.Material[],
  isMoto = false
): THREE.Group {
  const w = new THREE.Group();
  const tireMat = new THREE.MeshStandardMaterial({ color: '#111317', roughness: 0.9, metalness: 0.04 });
  const rimMat = new THREE.MeshPhysicalMaterial({
    color: rimColor,
    roughness: 0.12,
    metalness: 0.96,
    clearcoat: 0.7,
    envMapIntensity: 1.5,
  });
  const discMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.25, metalness: 0.94 });
  const calMat = new THREE.MeshStandardMaterial({ color: caliperColor, roughness: 0.26, metalness: 0.65 });
  mats.push(tireMat, rimMat, discMat, calMat);

  const tireTread = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 0.8, radius * 0.21, 14, 28),
    tireMat
  );
  tireTread.scale.set(1, 1, width / (radius * 0.44));
  tireTread.rotation.y = Math.PI / 2;
  tireTread.castShadow = true;
  w.add(tireTread);

  const rimBarrel = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.66, radius * 0.66, width * 0.88, 22, 1, true),
    rimMat
  );
  rimBarrel.rotation.z = Math.PI / 2;
  w.add(rimBarrel);

  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.18, radius * 0.2, width * 0.92, 14),
    rimMat
  );
  hub.rotation.z = Math.PI / 2;
  w.add(hub);

  // Ventilated brake disc rotor
  const disc = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.46, radius * 0.46, 0.045, 20),
    discMat
  );
  disc.rotation.z = Math.PI / 2;
  w.add(disc);

  // Bright performance brake caliper (red/gold/cyan)
  const caliper = new THREE.Mesh(new THREE.BoxGeometry(width * 0.42, radius * 0.26, radius * 0.19), calMat);
  caliper.position.set(0, radius * 0.28, -radius * 0.24);
  w.add(caliper);

  const spokeThick = isMoto ? 0.018 : 0.036;
  const spokeLen = radius * 0.56;
  for (let i = 0; i < spokeCount; i++) {
    const a = (i / spokeCount) * Math.PI * 2;
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(width * 0.28, spokeLen, spokeThick), rimMat);
    spoke.position.set(0, Math.cos(a) * spokeLen * 0.52, Math.sin(a) * spokeLen * 0.52);
    spoke.rotation.x = a;
    w.add(spoke);
  }

  return w;
}

function makeAerodynamicBody(
  profilePoints: Array<[number, number]>,
  bodyWidth: number,
  bevelSize: number
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(profilePoints[0][0], profilePoints[0][1]);
  for (let i = 1; i < profilePoints.length; i++) {
    const prev = profilePoints[i - 1];
    const curr = profilePoints[i];
    const midX = (prev[0] + curr[0]) * 0.5;
    const midY = (prev[1] + curr[1]) * 0.5;
    shape.quadraticCurveTo(prev[0], prev[1], midX, midY);
  }
  const last = profilePoints[profilePoints.length - 1];
  shape.lineTo(last[0], last[1]);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: bodyWidth - bevelSize * 2,
    bevelEnabled: true,
    bevelThickness: bevelSize,
    bevelSize: bevelSize * 0.72,
    bevelSegments: 4,
    curveSegments: 16,
  });
  geo.translate(0, 0, -(bodyWidth - bevelSize * 2) / 2);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

export function createVehicleRig(
  type: VehicleType,
  paintColor: string,
  neonColor: string,
  textures: ProceduralTextures
): VehicleRig {
  if (RD_FLEET_TYPES.has(type)) {
    return createRdFleetRig(type, paintColor, textures);
  }
  const mats: THREE.Material[] = [];
  const reg = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const wheels: THREE.Object3D[] = [];
  const frontSteerPivots: THREE.Object3D[] = [];
  const headlights: THREE.Mesh[] = [];
  const taillights: THREE.Mesh[] = [];

  const paintMat = reg(
    new THREE.MeshPhysicalMaterial({
      color: paintColor,
      roughness: 0.14,
      metalness: 0.86,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.6,
    })
  );
  const darkTwoToneMat = reg(
    new THREE.MeshPhysicalMaterial({
      color: '#0f172a',
      roughness: 0.18,
      metalness: 0.88,
      clearcoat: 1.0,
      clearcoatRoughness: 0.07,
      envMapIntensity: 1.5,
    })
  );
  const chromeMat = reg(
    new THREE.MeshPhysicalMaterial({
      color: '#f8fafc',
      roughness: 0.08,
      metalness: 0.98,
      clearcoat: 0.85,
      envMapIntensity: 1.65,
    })
  );
  const goldMat = reg(
    new THREE.MeshPhysicalMaterial({
      color: '#facc15',
      roughness: 0.18,
      metalness: 0.95,
      clearcoat: 0.7,
    })
  );
  const redAccentMat = reg(
    new THREE.MeshPhysicalMaterial({
      color: '#dc2626',
      roughness: 0.2,
      metalness: 0.72,
      clearcoat: 1.0,
    })
  );
  const carbonMat = reg(
    new THREE.MeshStandardMaterial({
      color: '#11141a',
      roughness: 0.38,
      metalness: 0.42,
    })
  );
  const glassMat = reg(
    new THREE.MeshPhysicalMaterial({
      color: '#09131e',
      roughness: 0.04,
      metalness: 0.15,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      transparent: true,
      opacity: type === 'g63' ? 0.86 : 0.68,
      envMapIntensity: 1.9,
    })
  );
  const drlMat = reg(
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: '#e0f2fe',
      emissiveIntensity: 3.6,
      roughness: 0.1,
      toneMapped: false,
    })
  );
  const tailLedMat = reg(
    new THREE.MeshStandardMaterial({
      color: '#ff2b2b',
      emissive: '#dc2626',
      emissiveIntensity: 3.4,
      roughness: 0.12,
      toneMapped: false,
    })
  );
  const interiorMat = reg(new THREE.MeshStandardMaterial({ color: '#1a1817', roughness: 0.88 }));

  let sirenRed: THREE.Mesh | undefined;
  let sirenBlue: THREE.Mesh | undefined;
  let sirenLight: THREE.PointLight | undefined;
  let neonMesh: THREE.Mesh | undefined;
  let sparkGroup: THREE.Group | undefined;
  let exhaustFlames: THREE.Group | undefined;
  let backfireGroup: THREE.Group | undefined;

  if (type === 'cg150' || type === 'superbike' || type === 'enduro') {
    const isSuper = type === 'superbike';
    const isEnduro = type === 'enduro';
    body.position.set(0, isEnduro ? 0.39 : 0.35, -0.74);
    const zMid = 0.74;

    const wheelRadius = isEnduro ? 0.38 : 0.34;
    const wheelF = makeSportWheel(
      wheelRadius,
      isSuper ? 0.14 : isEnduro ? 0.12 : 0.11,
      isSuper || isEnduro ? '#18181b' : '#e5e7eb',
      isEnduro ? '#ef4444' : '#ef4444',
      isEnduro ? 12 : 10,
      mats,
      true
    );
    const steerPivot = new THREE.Group();
    steerPivot.position.set(0, 0, isSuper ? 1.54 : isEnduro ? 1.56 : 1.48);
    steerPivot.add(wheelF);
    body.add(steerPivot);
    frontSteerPivots.push(steerPivot);
    wheels.push(wheelF);

    const wheelR = makeSportWheel(
      wheelRadius,
      isSuper ? 0.2 : isEnduro ? 0.15 : 0.13,
      isSuper || isEnduro ? '#18181b' : '#e5e7eb',
      '#dc2626',
      isEnduro ? 12 : 10,
      mats,
      true
    );
    wheelR.position.set(0, 0, 0);
    body.add(wheelR);
    wheels.push(wheelR);

    if (isEnduro) {
      // White Enduro / Cross 250cc Dirtbike matching the cover top-right wheelie photo!
      [-0.12, 0.12].forEach((sx) => {
        const swing = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.085, 0.74), chromeMat);
        swing.position.set(sx, 0.04, 0.34);
        body.add(swing);
      });

      // Exposed high-ground-clearance motocross chassis & engine
      const engCore = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.36, 12), chromeMat);
      engCore.position.set(0, 0.3, zMid + 0.05);
      engCore.rotation.x = 0.22;
      body.add(engCore);

      // White & red side racing shrouds + slim high fuel tank
      const shroudGeo = makeAerodynamicBody(
        [
          [0.42, 0.62],
          [0.64, 0.88],
          [1.08, 0.94],
          [1.36, 0.78],
          [1.16, 0.56],
          [0.48, 0.56],
        ],
        0.34,
        0.045
      );
      const shroud = new THREE.Mesh(shroudGeo, paintMat);
      shroud.castShadow = true;
      body.add(shroud);

      // Red/navy race graphic accent panels on both shrouds
      [-0.175, 0.175].forEach((sx) => {
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.14, 0.44), redAccentMat);
        stripe.position.set(sx, 0.74, 0.92);
        stripe.rotation.x = -0.25;
        body.add(stripe);
      });

      // Long narrow dirtbike seat sweeping up to tank
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.075, 0.76), interiorMat);
      seat.position.set(0, 0.72, 0.44);
      seat.rotation.x = -0.14;
      body.add(seat);

      // Signature elevated white front motocross fender!
      const fFender = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.042, 0.68), paintMat);
      fFender.position.set(0, 0.64, 1.54);
      fFender.rotation.x = 0.14;
      fFender.castShadow = true;
      body.add(fFender);

      // High kicked-up rear white fender + red tail lamp
      const rFender = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.04, 0.58), paintMat);
      rFender.position.set(0, 0.8, -0.06);
      rFender.rotation.x = -0.28;
      body.add(rFender);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.045, 0.04), tailLedMat);
      tl.position.set(0, 0.86, -0.32);
      body.add(tl);
      taillights.push(tl);

      // Long-travel inverted front forks
      [-0.12, 0.12].forEach((fx) => {
        const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.024, 1.06, 12), chromeMat);
        fork.position.set(fx, 0.48, 1.38);
        fork.rotation.x = -0.36;
        body.add(fork);
      });

      // High wide motocross handlebars + crossbar pad
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.82, 10), carbonMat);
      bar.rotation.z = Math.PI / 2;
      bar.position.set(0, 1.03, 1.18);
      body.add(bar);
      const barPad = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.24, 10), redAccentMat);
      barPad.rotation.z = Math.PI / 2;
      barPad.position.set(0, 1.05, 1.18);
      body.add(barPad);

      // Compact white front mask & LED trail headlight
      const mask = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.12), paintMat);
      mask.position.set(0, 0.86, 1.34);
      mask.rotation.x = -0.25;
      body.add(mask);
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.05), drlMat);
      hl.position.set(0, 0.82, 1.41);
      body.add(hl);
      headlights.push(hl);

      // High-mounted right-side dirtbike exhaust silencer
      const exh = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.048, 0.48, 12), chromeMat);
      exh.rotation.x = Math.PI / 2 - 0.22;
      exh.position.set(0.18, 0.56, -0.02);
      body.add(exh);
    } else if (isSuper) {
      // Aerodynamic Superbike Deportiva 1000cc full-fairing chassis!
      [-0.13, 0.13].forEach((sx) => {
        const swing = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.11, 0.72), carbonMat);
        swing.position.set(sx, 0.04, 0.34);
        body.add(swing);
      });

      // Full sculpted track fairing wrapping engine + nose
      const fairingGeo = makeAerodynamicBody(
        [
          [0.34, 0.2],
          [0.44, 0.72],
          [0.95, 0.88],
          [1.46, 0.82],
          [1.68, 0.62],
          [1.38, 0.24],
          [0.82, 0.14],
        ],
        0.44,
        0.065
      );
      const fairing = new THREE.Mesh(fairingGeo, paintMat);
      fairing.castShadow = true;
      body.add(fairing);

      // Sharp race tail cowl
      const tailGeo = makeAerodynamicBody(
        [
          [-0.24, 0.68],
          [0.06, 0.76],
          [0.48, 0.56],
          [0.38, 0.44],
          [-0.18, 0.58],
        ],
        0.3,
        0.045
      );
      const tail = new THREE.Mesh(tailGeo, paintMat);
      tail.castShadow = true;
      body.add(tail);

      // Sculpted padded racing seat
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.07, 0.48), interiorMat);
      seat.position.set(0, 0.58, 0.42);
      body.add(seat);

      // Double-bubble tinted race windscreen
      const screen = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.48), glassMat);
      screen.scale.set(0.95, 0.78, 1.85);
      screen.position.set(0, 0.83, 1.24);
      screen.rotation.x = 0.55;
      body.add(screen);

      // USD Gold inverted front forks
      [-0.13, 0.13].forEach((fx) => {
        const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.024, 0.9, 12), goldMat);
        fork.position.set(fx, 0.39, 1.38);
        fork.rotation.x = -0.38;
        body.add(fork);
      });

      // Aggressive twin LED ram-air headlights
      [-0.12, 0.12].forEach((hx) => {
        const hl = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.045, 0.06), drlMat);
        hl.position.set(hx, 0.68, 1.62);
        hl.rotation.y = hx > 0 ? 0.25 : -0.25;
        body.add(hl);
        headlights.push(hl);
      });

      // Clip-on sport handlebars
      const clipBar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.62, 10), carbonMat);
      clipBar.rotation.z = Math.PI / 2;
      clipBar.position.set(0, 0.82, 1.18);
      body.add(clipBar);

      // Twin titanium Akrapovic-style under-tail exhausts
      [-0.14, 0.14].forEach((ex) => {
        const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, 0.36, 12), chromeMat);
        tip.rotation.x = Math.PI / 2 + 0.16;
        tip.position.set(ex, 0.54, -0.14);
        body.add(tip);
      });

      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.045, 0.05), tailLedMat);
      tl.position.set(0, 0.72, -0.22);
      body.add(tl);
      taillights.push(tl);
    } else {
      // Classic Dominican Motor CG-150 Preparao
      [
        [new THREE.Vector3(0.08, 0.04, 0.1), new THREE.Vector3(0.08, 0.52, 0.72), new THREE.Vector3(0.05, 0.74, 1.24)],
        [new THREE.Vector3(-0.08, 0.04, 0.1), new THREE.Vector3(-0.08, 0.52, 0.72), new THREE.Vector3(-0.05, 0.74, 1.24)],
      ].forEach((pts) => {
        const curve = new THREE.CatmullRomCurve3(pts);
        const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.024, 8, false), carbonMat);
        tube.castShadow = true;
        body.add(tube);
      });

      [-0.1, 0.1].forEach((sx) => {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.07, 0.68), chromeMat);
        arm.position.set(sx, 0.03, 0.34);
        body.add(arm);
      });

      const engCore = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.34, 14), chromeMat);
      engCore.position.set(0, 0.24, zMid + 0.08);
      engCore.rotation.x = 0.2;
      body.add(engCore);
      for (let f = 0; f < 6; f++) {
        const fin = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.175, 0.015, 14), carbonMat);
        fin.position.set(0, 0.18 + f * 0.036, zMid + 0.08 + f * 0.008);
        fin.rotation.x = 0.2;
        body.add(fin);
      }

      const tankShape = makeAerodynamicBody(
        [
          [0.45, 0.52],
          [0.62, 0.74],
          [0.98, 0.79],
          [1.14, 0.66],
          [1.06, 0.5],
          [0.5, 0.48],
        ],
        0.34,
        0.06
      );
      const tank = new THREE.Mesh(tankShape, paintMat);
      tank.castShadow = true;
      body.add(tank);

      const seatGeo = makeAerodynamicBody(
        [
          [-0.08, 0.54],
          [0.12, 0.6],
          [0.48, 0.58],
          [0.52, 0.47],
          [-0.12, 0.46],
        ],
        0.24,
        0.035
      );
      body.add(new THREE.Mesh(seatGeo, interiorMat));

      const tailArc = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.11, 0.48, -0.05),
        new THREE.Vector3(-0.1, 0.62, -0.26),
        new THREE.Vector3(0.1, 0.62, -0.26),
        new THREE.Vector3(0.11, 0.48, -0.05),
      ]);
      body.add(new THREE.Mesh(new THREE.TubeGeometry(tailArc, 18, 0.02, 8, false), chromeMat));

      [-0.11, 0.11].forEach((fx) => {
        const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.02, 0.88, 12), chromeMat);
        fork.position.set(fx, 0.39, 1.33);
        fork.rotation.x = -0.35;
        body.add(fork);
      });

      const barCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.38, 0.84, 1.05),
        new THREE.Vector3(-0.16, 0.82, 1.18),
        new THREE.Vector3(0.16, 0.82, 1.18),
        new THREE.Vector3(0.38, 0.84, 1.05),
      ]);
      body.add(new THREE.Mesh(new THREE.TubeGeometry(barCurve, 18, 0.017, 8, false), chromeMat));

      const hlHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.09, 0.14, 18), carbonMat);
      hlHousing.rotation.x = Math.PI / 2;
      hlHousing.position.set(0, 0.66, 1.34);
      body.add(hlHousing);
      const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.03, 18), drlMat);
      hl.rotation.x = Math.PI / 2;
      hl.position.set(0, 0.66, 1.42);
      body.add(hl);
      headlights.push(hl);

      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 0.05), tailLedMat);
      tl.position.set(0, 0.56, -0.2);
      body.add(tl);
      taillights.push(tl);

      const exhCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.12, 0.24, 0.92),
        new THREE.Vector3(0.24, 0.08, 0.72),
        new THREE.Vector3(0.25, 0.12, 0.12),
        new THREE.Vector3(0.26, 0.24, -0.25),
      ]);
      body.add(new THREE.Mesh(new THREE.TubeGeometry(exhCurve, 22, 0.038, 10, false), chromeMat));
    }

    // Wheelie sparks & corte flame group
    sparkGroup = new THREE.Group();
    sparkGroup.visible = false;
    sparkGroup.position.set(0, 0.0, -0.34);
    const sparkMat = reg(new THREE.MeshBasicMaterial({ color: '#fde047', toneMapped: false }));
    for (let i = 0; i < 12; i++) {
      const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.048, 0), sparkMat);
      s.position.set((Math.random() - 0.5) * 0.3, Math.random() * 0.16, -Math.random() * 0.85);
      sparkGroup.add(s);
    }
    body.add(sparkGroup);
  } else {
    const isG63 = type === 'g63';
    const isSUV = type === 'jeepeta' || type === 'patrulla' || isG63;
    const isFerrari = type === 'ferrari';
    const isBugatti = type === 'bugatti';
    const isBmw = type === 'bmwm4';
    const isClasico = type === 'clasico';
    const isCivic = type === 'civic';
    const isSonata = type === 'sonata';
    const isConcho = type === 'concho';
    const isExotic = isFerrari || isBugatti;

    const wLen = isClasico ? 5.18 : isSUV ? 5.0 : isBmw ? 4.78 : isExotic ? 4.68 : isCivic ? 4.65 : isSonata ? 4.82 : 4.4;
    const wWid = isBugatti ? 2.16 : isFerrari ? 2.08 : isSUV ? 2.12 : isClasico ? 2.04 : isBmw ? 2.02 : isCivic ? 1.98 : isSonata ? 1.96 : 1.86;
    const wheelR = isSUV ? 0.46 : isExotic || isBmw ? 0.37 : 0.36;
    const rimCol = isClasico || isG63 || isBugatti ? '#f1f5f9' : isFerrari ? '#eab308' : isBmw || isCivic ? '#14171d' : type === 'jeepeta' ? '#d4af37' : '#cbd5e1';
    const caliperCol = isFerrari || isCivic || isG63 || isBmw ? '#ef4444' : isBugatti ? '#38bdf8' : isSonata ? '#06b6d4' : '#f59e0b';

    const zF = wLen * 0.32;
    const zR = -wLen * 0.31;
    const xW = wWid * 0.49;

    [
      { x: xW, z: zF, front: true },
      { x: -xW, z: zF, front: true },
      { x: xW, z: zR, front: false },
      { x: -xW, z: zR, front: false },
    ].forEach((pos) => {
      const wheel = makeSportWheel(wheelR, isExotic ? 0.32 : 0.28, rimCol, caliperCol, isBugatti ? 10 : isCivic ? 10 : 7, mats);
      if (pos.front) {
        const pivot = new THREE.Group();
        pivot.position.set(pos.x, wheelR, pos.z);
        pivot.add(wheel);
        root.add(pivot);
        frontSteerPivots.push(pivot);
      } else {
        wheel.position.set(pos.x, wheelR, pos.z);
        root.add(wheel);
      }
      wheels.push(wheel);
    });

    // Sculpted side profile per iconic vehicle
    const lowerProfile: Array<[number, number]> = isG63
      ? [
          [-2.42, 0.52],
          [-2.42, 1.36],
          [1.22, 1.36],
          [2.28, 1.34],
          [2.48, 1.24],
          [2.48, 0.54],
          [2.28, 0.44],
          [-2.2, 0.44],
        ]
      : isSUV
      ? [
          [-2.48, 0.48],
          [-2.52, 0.92],
          [-2.44, 1.32],
          [-2.18, 1.36],
          [1.22, 1.32],
          [2.16, 1.24],
          [2.52, 1.06],
          [2.52, 0.56],
          [2.28, 0.42],
          [-2.2, 0.42],
        ]
      : isFerrari
      ? [
          [-2.32, 0.28],
          [-2.36, 0.72],
          [-2.04, 0.88],
          [-1.2, 0.92],
          [0.9, 0.86],
          [1.82, 0.68],
          [2.34, 0.44],
          [2.32, 0.22],
          [-2.18, 0.22],
        ]
      : isBugatti
      ? [
          [-2.32, 0.28],
          [-2.36, 0.74],
          [-1.85, 0.96],
          [-0.9, 0.94],
          [1.0, 0.86],
          [1.92, 0.66],
          [2.34, 0.44],
          [2.3, 0.22],
          [-2.18, 0.22],
        ]
      : isCivic
      ? [
          [-2.28, 0.3],
          [-2.34, 0.78],
          [-2.12, 0.98],
          [-1.4, 1.0],
          [1.05, 0.96],
          [2.02, 0.82],
          [2.34, 0.56],
          [2.3, 0.26],
          [-2.1, 0.26],
        ]
      : isSonata
      ? [
          [-2.38, 0.34],
          [-2.44, 0.72],
          [-2.22, 0.98],
          [-1.55, 1.02],
          [1.1, 0.98],
          [2.05, 0.84],
          [2.42, 0.64],
          [2.4, 0.32],
          [2.1, 0.28],
          [-2.12, 0.28],
        ]
      : [
          [-2.18, 0.36],
          [-2.2, 0.88],
          [-1.95, 0.98],
          [1.05, 0.96],
          [1.92, 0.86],
          [2.22, 0.66],
          [2.18, 0.36],
        ];

    const lowerMesh = new THREE.Mesh(makeAerodynamicBody(lowerProfile, wWid, isG63 ? 0.08 : 0.12), paintMat);
    lowerMesh.castShadow = true;
    lowerMesh.receiveShadow = true;
    body.add(lowerMesh);

    const cabinProfile: Array<[number, number]> = isG63
      ? [
          [-2.32, 1.32],
          [-2.26, 2.02],
          [1.0, 2.04],
          [1.24, 1.32],
        ]
      : isSUV
      ? [
          [-2.25, 1.28],
          [-2.08, 1.94],
          [-1.15, 2.02],
          [0.65, 1.98],
          [1.28, 1.3],
        ]
      : isExotic
      ? [
          [-1.65, 0.86],
          [-0.95, 1.2],
          [-0.08, 1.24],
          [0.58, 1.18],
          [1.38, 0.78],
        ]
      : isCivic
      ? [
          [-1.88, 0.92],
          [-1.22, 1.38],
          [-0.12, 1.44],
          [0.62, 1.36],
          [1.38, 0.9],
        ]
      : isSonata
      ? [
          [-1.78, 0.94],
          [-1.08, 1.38],
          [-0.08, 1.46],
          [0.58, 1.38],
          [1.36, 0.94],
        ]
      : [
          [-1.5, 0.92],
          [-1.05, 1.48],
          [-0.05, 1.52],
          [0.68, 1.46],
          [1.22, 0.94],
        ];

    const cabinMesh = new THREE.Mesh(makeAerodynamicBody(cabinProfile, wWid * (isG63 ? 0.92 : 0.84), 0.07), glassMat);
    cabinMesh.castShadow = true;
    body.add(cabinMesh);

    const roofY = isG63 ? 2.04 : isSUV ? 2.0 : isExotic ? 1.23 : isCivic ? 1.42 : isSonata ? 1.44 : 1.5;
    const roofZ = isG63 ? -0.64 : isSUV ? -0.68 : isExotic ? -0.25 : -0.24;
    const roofLen = isG63 ? 3.2 : isSUV ? 2.85 : isExotic ? 1.15 : 1.5;
    const roofCap = new THREE.Mesh(
      new THREE.BoxGeometry(wWid * (isG63 ? 0.88 : 0.78), 0.08, roofLen),
      isBugatti ? darkTwoToneMat : paintMat
    );
    roofCap.position.set(0, roofY, roofZ);
    body.add(roofCap);

    // Flared sculpted fender arches
    const archMat = isSUV ? carbonMat : paintMat;
    [
      [wWid * 0.48, zF],
      [-wWid * 0.48, zF],
      [wWid * 0.48, zR],
      [-wWid * 0.48, zR],
    ].forEach(([ax, az]) => {
      const arch = new THREE.Mesh(new THREE.TorusGeometry(wheelR + 0.08, 0.08, 8, 18, Math.PI), archMat);
      arch.rotation.y = Math.PI / 2;
      arch.position.set(ax, wheelR + 0.02, az);
      body.add(arch);
    });

    // Side mirrors
    [-wWid * 0.52, wWid * 0.52].forEach((mx) => {
      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.24), paintMat);
      mirror.position.set(mx, isSUV ? 1.38 : isExotic ? 0.86 : 1.04, 0.78);
      mirror.rotation.y = mx > 0 ? -0.25 : 0.25;
      body.add(mirror);
    });

    // --- SIGNATURE FRONT & REAR DETAILS ---
    if (isBugatti) {
      // Iconic Bugatti Chiron Horseshoe Front Grille
      const horseshoe = new THREE.Mesh(
        new THREE.TorusGeometry(0.28, 0.055, 10, 20, Math.PI),
        chromeMat
      );
      horseshoe.position.set(0, 0.42, wLen * 0.5);
      body.add(horseshoe);
      const grilleFill = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.25, 0.08, 16), carbonMat);
      grilleFill.rotation.x = Math.PI / 2;
      grilleFill.position.set(0, 0.44, wLen * 0.495);
      body.add(grilleFill);

      // Quad horizontal LED headlights
      [-wWid * 0.34, wWid * 0.34].forEach((lx) => {
        const hl = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.065, 0.12), drlMat);
        hl.position.set(lx, 0.56, wLen * 0.485);
        body.add(hl);
        headlights.push(hl);
      });

      // Signature C-line two-tone side swoop
      [-wWid * 0.495, wWid * 0.495].forEach((sx) => {
        const cLine = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.045, 8, 22, Math.PI * 1.15), chromeMat);
        cLine.rotation.y = Math.PI / 2;
        cLine.rotation.z = -Math.PI * 0.56;
        cLine.position.set(sx, 0.72, -0.35);
        body.add(cLine);
      });

      // Massive hypercar rear wing
      const bWing = new THREE.Mesh(new THREE.BoxGeometry(wWid * 0.9, 0.055, 0.4), carbonMat);
      bWing.position.set(0, 0.96, -wLen * 0.46);
      body.add(bWing);
    } else if (isFerrari) {
      // Ferrari F8 Tributo sharp LED headlights + rear glass V8 engine showcase!
      [-wWid * 0.35, wWid * 0.35].forEach((lx) => {
        const hl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.075, 0.16), drlMat);
        hl.position.set(lx, 0.56, wLen * 0.47);
        hl.rotation.y = lx > 0 ? 0.32 : -0.32;
        body.add(hl);
        headlights.push(hl);
      });

      // Visible Rear V8 Engine Bay under clear glass louvers!
      const engineBay = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.18, 0.95), carbonMat);
      engineBay.position.set(0, 0.88, -1.28);
      body.add(engineBay);
      [-0.22, 0.22].forEach((ex) => {
        const plenum = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.74), redAccentMat);
        plenum.position.set(ex, 0.96, -1.28);
        body.add(plenum);
      });
      const bayGlass = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.03, 1.05), glassMat);
      bayGlass.position.set(0, 1.02, -1.28);
      bayGlass.rotation.x = 0.08;
      body.add(bayGlass);

      // Quad round Ferrari taillights
      [-0.68, -0.44, 0.44, 0.68].forEach((tx) => {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.025, 8, 16), tailLedMat);
        ring.position.set(tx, 0.64, -wLen * 0.495);
        body.add(ring);
        taillights.push(ring);
      });

      // Front aero splitter
      const splitter = new THREE.Mesh(new THREE.BoxGeometry(wWid * 0.94, 0.06, 0.34), carbonMat);
      splitter.position.set(0, 0.24, wLen * 0.48);
      body.add(splitter);
    } else if (isG63) {
      // Mercedes-Benz AMG G63 Panamericana Chrome Grille + Round Halo Headlights + Spare Tire!
      const panGrille = new THREE.Mesh(new THREE.BoxGeometry(wWid * 0.56, 0.44, 0.14), carbonMat);
      panGrille.position.set(0, 0.96, wLen * 0.495);
      body.add(panGrille);
      for (let g = -5; g <= 5; g++) {
        const slat = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.42, 0.16), chromeMat);
        slat.position.set(g * 0.095, 0.96, wLen * 0.5);
        body.add(slat);
      }

      // Iconic round LED halo headlights
      [-wWid * 0.36, wWid * 0.36].forEach((lx) => {
        const halo = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.032, 10, 20), drlMat);
        halo.position.set(lx, 0.98, wLen * 0.496);
        body.add(halo);
        headlights.push(halo);
      });

      // Rear-mounted luxury spare tire cover!
      const spare = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.26, 22), paintMat);
      spare.rotation.x = Math.PI / 2;
      spare.position.set(0.18, 1.18, -wLen * 0.51);
      body.add(spare);
      const spareRing = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.035, 10, 22), chromeMat);
      spareRing.position.set(0.18, 1.18, -wLen * 0.53);
      body.add(spareRing);

      // Dual chrome side-exit AMG exhaust pipes
      [-wWid * 0.51, wWid * 0.51].forEach((sx) => {
        [-0.4, -0.15].forEach((sz) => {
          const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.22, 10), chromeMat);
          pipe.rotation.z = Math.PI / 2;
          pipe.position.set(sx, 0.42, sz);
          body.add(pipe);
        });
      });

      // Hood amber turn signals
      [-wWid * 0.38, wWid * 0.38].forEach((ax) => {
        const sig = new THREE.Mesh(
          new THREE.BoxGeometry(0.12, 0.08, 0.16),
          reg(new THREE.MeshStandardMaterial({ color: '#f59e0b', emissive: '#d97706', emissiveIntensity: 1.5, toneMapped: false }))
        );
        sig.position.set(ax, 1.38, wLen * 0.41);
        body.add(sig);
      });
    } else if (isBmw) {
      // White BMW M4 Sport Sedan matching the cover middle-right photo!
      // Signature twin black kidney grilles
      [-0.24, 0.24].forEach((kx) => {
        const frame = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.34, 0.12), carbonMat);
        frame.position.set(kx, 0.56, wLen * 0.49);
        body.add(frame);
        const outer = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.38, 0.06), darkTwoToneMat);
        outer.position.set(kx, 0.56, wLen * 0.48);
        body.add(outer);
      });
      // Aggressive lower M-sport splitter intakes
      const splitter = new THREE.Mesh(new THREE.BoxGeometry(wWid * 0.96, 0.07, 0.34), carbonMat);
      splitter.position.set(0, 0.27, wLen * 0.48);
      body.add(splitter);
      // Glowing double LED ANGEL-EYES headlights!
      [-wWid * 0.34, wWid * 0.34].forEach((lx) => {
        const housing = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.13, 0.14), carbonMat);
        housing.position.set(lx, 0.68, wLen * 0.47);
        housing.rotation.y = lx > 0 ? 0.22 : -0.22;
        body.add(housing);
        [-0.11, 0.11].forEach((ox) => {
          const halo = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.014, 8, 18), drlMat);
          halo.position.set(lx + ox, 0.68, wLen * 0.492);
          halo.rotation.y = lx > 0 ? 0.22 : -0.22;
          body.add(halo);
          headlights.push(halo);
        });
      });
      // Subtle gloss-black side skirts & ducktail trunk lip
      [-wWid * 0.505, wWid * 0.505].forEach((sx) => {
        const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 2.5), carbonMat);
        skirt.position.set(sx, 0.28, 0);
        body.add(skirt);
      });
      const ducktail = new THREE.Mesh(new THREE.BoxGeometry(wWid * 0.84, 0.07, 0.2), carbonMat);
      ducktail.position.set(0, 0.99, -wLen * 0.46);
      ducktail.rotation.x = -0.35;
      body.add(ducktail);
    } else if (isClasico) {
      // Glossy Red 1964 American Classic Muscle/Impala matching cover bottom-right photo!
      // Wide heavy gleaming CHROME front & rear bumpers
      const fBumper = new THREE.Mesh(new THREE.BoxGeometry(wWid * 1.04, 0.22, 0.24), chromeMat);
      fBumper.position.set(0, 0.42, wLen * 0.495);
      fBumper.castShadow = true;
      const rBumper = new THREE.Mesh(new THREE.BoxGeometry(wWid * 1.04, 0.22, 0.24), chromeMat);
      rBumper.position.set(0, 0.42, -wLen * 0.495);
      rBumper.castShadow = true;
      body.add(fBumper, rBumper);

      // Horizontal chrome egg-crate grille
      const cGrille = new THREE.Mesh(new THREE.BoxGeometry(wWid * 0.88, 0.22, 0.08), chromeMat);
      cGrille.position.set(0, 0.62, wLen * 0.478);
      body.add(cGrille);

      // Twin classic round chrome-ring headlights on each side
      [-0.78, -0.56, 0.56, 0.78].forEach((hx) => {
        const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.018, 8, 18), chromeMat);
        bezel.position.set(hx, 0.64, wLen * 0.486);
        const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.04, 16), drlMat);
        lamp.rotation.x = Math.PI / 2;
        lamp.position.set(hx, 0.64, wLen * 0.482);
        body.add(bezel, lamp);
        headlights.push(lamp);
      });

      // Chrome side spear molding & classic white/chrome license plate trim
      [-wWid * 0.506, wWid * 0.506].forEach((sx) => {
        const spear = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.045, wLen * 0.88), chromeMat);
        spear.position.set(sx, 0.68, 0);
        body.add(spear);
      });
    } else {
      // Standard grille + LEDs (Civic Type-R, Sonata, Concho, Jeepeta, Patrulla)
      const grille = new THREE.Mesh(
        new THREE.BoxGeometry(wWid * 0.58, isSUV ? 0.42 : 0.24, 0.14),
        isSUV ? chromeMat : carbonMat
      );
      grille.position.set(0, isSUV ? 0.92 : 0.52, wLen * 0.495);
      body.add(grille);

      [-wWid * 0.36, wWid * 0.36].forEach((lx) => {
        const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.1, 0.12), drlMat);
        hl.position.set(lx, isSUV ? 1.04 : 0.68, wLen * 0.485);
        hl.rotation.y = lx > 0 ? 0.18 : -0.18;
        body.add(hl);
        headlights.push(hl);
      });
    }

    if (!isFerrari) {
      const tailBar = new THREE.Mesh(
        new THREE.BoxGeometry(wWid * 0.84, 0.1, 0.12),
        tailLedMat
      );
      tailBar.position.set(0, isSUV ? 1.04 : isBugatti ? 0.68 : 0.76, -wLen * 0.488);
      body.add(tailBar);
      taillights.push(tailBar);
    }

    // Rear diffuser + exhaust tips
    const diff = new THREE.Mesh(new THREE.BoxGeometry(wWid * 0.88, 0.16, 0.2), carbonMat);
    diff.position.set(0, isSUV ? 0.46 : 0.32, -wLen * 0.49);
    body.add(diff);

    if (isCivic) {
      // Honda Civic Type-R signature TRIPLE center exhaust + red front splitter + huge GT wing!
      [-0.14, 0, 0.14].forEach((ex, i) => {
        const tip = new THREE.Mesh(new THREE.CylinderGeometry(i === 1 ? 0.048 : 0.062, i === 1 ? 0.048 : 0.062, 0.28, 12), chromeMat);
        tip.rotation.x = Math.PI / 2;
        tip.position.set(ex, 0.34, -wLen * 0.52);
        body.add(tip);
      });
      const frontLip = new THREE.Mesh(new THREE.BoxGeometry(wWid * 0.98, 0.07, 0.3), redAccentMat);
      frontLip.position.set(0, 0.28, wLen * 0.48);
      body.add(frontLip);
      const wing = new THREE.Mesh(new THREE.BoxGeometry(wWid * 0.96, 0.065, 0.38), carbonMat);
      wing.position.set(0, 1.32, -wLen * 0.45);
      wing.rotation.x = -0.14;
      body.add(wing);
      [-0.64, 0.64].forEach((px) => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.36, 0.18), carbonMat);
        post.position.set(px, 1.12, -wLen * 0.44);
        body.add(post);
      });
    } else if (isBmw) {
      // Quad M4 sport exhaust tips
      [-0.62, -0.46, 0.46, 0.62].forEach((ex) => {
        const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.24, 12), chromeMat);
        tip.rotation.x = Math.PI / 2;
        tip.position.set(ex, 0.34, -wLen * 0.51);
        body.add(tip);
      });
    } else {
      [-0.56, 0.56].forEach((ex) => {
        const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.062, 0.24, 14), chromeMat);
        tip.rotation.x = Math.PI / 2;
        tip.position.set(ex, isSUV ? 0.46 : 0.34, -wLen * 0.51);
        body.add(tip);
      });
    }

    // Nitro Flame Cones (Shift!)
    exhaustFlames = new THREE.Group();
    exhaustFlames.visible = false;
    const flameMat = reg(
      new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.85, toneMapped: false })
    );
    (isCivic ? [-0.14, 0, 0.14] : [-0.56, 0.56]).forEach((ex) => {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.85, 10), flameMat);
      cone.rotation.x = -Math.PI / 2;
      cone.position.set(ex, isSUV ? 0.46 : 0.34, -wLen * 0.56 - 0.36);
      exhaustFlames!.add(cone);
    });
    body.add(exhaustFlames);

    // Backfire Crackle Flame Pops (orange/yellow flashes on lift-off!)
    backfireGroup = new THREE.Group();
    backfireGroup.visible = false;
    const bfMat = reg(
      new THREE.MeshBasicMaterial({ color: '#f97316', transparent: true, opacity: 0.92, toneMapped: false })
    );
    (isCivic ? [0] : [-0.56, 0.56]).forEach((ex) => {
      const burst = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.58, 8), bfMat);
      burst.rotation.x = -Math.PI / 2;
      burst.position.set(ex, isSUV ? 0.46 : 0.34, -wLen * 0.55 - 0.2);
      backfireGroup!.add(burst);
    });
    body.add(backfireGroup);

    // Underglow Neon for BMW M4, Civic Type-R, Sonata, Ferrari, Bugatti
    if (isBmw || isCivic || isSonata || isExotic) {
      const neonMat = reg(
        new THREE.MeshBasicMaterial({
          color: neonColor,
          transparent: true,
          opacity: 0.72,
          side: THREE.DoubleSide,
          toneMapped: false,
        })
      );
      neonMesh = new THREE.Mesh(new THREE.PlaneGeometry(wWid + 0.4, wLen + 0.4), neonMat);
      neonMesh.rotation.x = -Math.PI / 2;
      neonMesh.position.set(0, 0.08, 0);
      root.add(neonMesh);
    }

    if (isConcho) {
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(wWid + 0.04, 0.14, wLen * 0.9),
        reg(new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.35 }))
      );
      stripe.position.set(0, 0.66, 0);
      body.add(stripe);

      const signMat = reg(new THREE.MeshStandardMaterial({ map: textures.conchoSign, emissive: '#facc15', emissiveIntensity: 0.28, roughness: 0.35 }));
      const sign = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.28, 0.24), signMat);
      sign.position.set(0, 1.66, 0.1);
      body.add(sign);
    }

    if (isSonata) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(wWid * 0.94, 0.06, 0.36), carbonMat);
      wing.position.set(0, 1.18, -wLen * 0.46);
      wing.rotation.x = -0.14;
      body.add(wing);
      [-0.64, 0.64].forEach((px) => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.16), carbonMat);
        post.position.set(px, 1.04, -wLen * 0.45);
        body.add(post);
      });
    }

    if (type === 'jeepeta') {
      [-wWid * 0.38, wWid * 0.38].forEach((rx) => {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 2.75), chromeMat);
        rail.position.set(rx, roofY + 0.07, roofZ);
        body.add(rail);
      });
      [-wWid * 0.52, wWid * 0.52].forEach((bx) => {
        const board = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.07, 2.4), chromeMat);
        board.position.set(bx, 0.44, 0);
        body.add(board);
      });
    }

    if (type === 'patrulla') {
      const pnMat = reg(new THREE.MeshStandardMaterial({ map: textures.pnDoor, roughness: 0.32, metalness: 0.2 }));
      const doorR = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.64), pnMat);
      doorR.position.set(wWid * 0.505, 0.92, 0.12);
      doorR.rotation.y = Math.PI / 2;
      const doorL = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.64), pnMat);
      doorL.position.set(-wWid * 0.505, 0.92, 0.12);
      doorL.rotation.y = -Math.PI / 2;
      body.add(doorR, doorL);

      const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.09, 0.34), carbonMat);
      barBase.position.set(0, roofY + 0.08, 0.12);
      body.add(barBase);

      sirenRed = new THREE.Mesh(
        new THREE.BoxGeometry(0.58, 0.16, 0.26),
        reg(new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#dc2626', emissiveIntensity: 0.4, toneMapped: false }))
      );
      sirenRed.position.set(-0.34, roofY + 0.16, 0.12);
      sirenBlue = new THREE.Mesh(
        new THREE.BoxGeometry(0.58, 0.16, 0.26),
        reg(new THREE.MeshStandardMaterial({ color: '#3b82f6', emissive: '#2563eb', emissiveIntensity: 0.4, toneMapped: false }))
      );
      sirenBlue.position.set(0.34, roofY + 0.16, 0.12);
      body.add(sirenRed, sirenBlue);

      sirenLight = new THREE.PointLight('#ef4444', 0, 22, 2);
      sirenLight.position.set(0, roofY + 0.6, 0.12);
      body.add(sirenLight);
    }
  }

  const headlightTarget = new THREE.Object3D();
  headlightTarget.position.set(0, -0.3, 18);
  root.add(headlightTarget);

  const headlightBeam = new THREE.SpotLight('#fff7e0', 0, 48, Math.PI * 0.28, 0.55, 1.4);
  headlightBeam.position.set(0, 1.0, 2.3);
  headlightBeam.target = headlightTarget;
  root.add(headlightBeam);

  return {
    root,
    body,
    wheels,
    frontSteerPivots,
    headlights,
    taillights,
    headlightBeam,
    headlightTarget,
    sirenRed,
    sirenBlue,
    sirenLight,
    neonMesh,
    sparkGroup,
    exhaustFlames,
    backfireGroup,
    dispose() {
      mats.forEach((m) => m.dispose());
    },
  };
}

// Sleek Black-and-White Dominican City / Patrol Helicopter matching the cover collage!
export function createHelicopterRig(): HelicopterRig {
  const mats: THREE.Material[] = [];
  const geos: THREE.BufferGeometry[] = [];
  const regMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };
  const regGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };

  const root = new THREE.Group();
  const whitePaint = regMat(
    new THREE.MeshPhysicalMaterial({
      color: '#f8fafc',
      roughness: 0.16,
      metalness: 0.52,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    })
  );
  const blackMat = regMat(
    new THREE.MeshPhysicalMaterial({
      color: '#0d111a',
      roughness: 0.22,
      metalness: 0.65,
      clearcoat: 0.9,
      clearcoatRoughness: 0.1,
    })
  );
  const glassMat = regMat(
    new THREE.MeshPhysicalMaterial({
      color: '#071320',
      roughness: 0.06,
      metalness: 0.25,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.72,
    })
  );
  const metalMat = regMat(new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.28, metalness: 0.9 }));

  // Fuselage body
  const hullGeo = regGeo(new THREE.SphereGeometry(1.45, 22, 16));
  hullGeo.scale(0.95, 0.88, 2.05);
  const hull = new THREE.Mesh(hullGeo, whitePaint);
  hull.castShadow = true;
  root.add(hull);

  // Black lower tactical stripe matching the cover helicopter
  const stripeGeo = regGeo(new THREE.SphereGeometry(1.46, 20, 12, 0, Math.PI * 2, Math.PI * 0.54, Math.PI * 0.35));
  stripeGeo.scale(0.96, 0.88, 2.04);
  root.add(new THREE.Mesh(stripeGeo, blackMat));

  // Front tinted bubble canopy
  const canopyGeo = regGeo(new THREE.SphereGeometry(1.38, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52));
  canopyGeo.scale(0.86, 0.8, 1.32);
  const canopy = new THREE.Mesh(canopyGeo, glassMat);
  canopy.position.set(0, 0.16, 1.48);
  canopy.rotation.x = Math.PI * 0.34;
  root.add(canopy);

  // Tail boom sweeping aft
  const boom = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.18, 0.54, 6.2, 14)), whitePaint);
  boom.rotation.x = Math.PI / 2;
  boom.position.set(0, 0.34, -4.7);
  boom.castShadow = true;
  root.add(boom);

  // Black vertical & horizontal tail stabilizers
  const fin = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.14, 1.75, 0.92)), blackMat);
  fin.position.set(0, 0.72, -7.45);
  fin.rotation.x = -0.28;
  root.add(fin);
  const hStab = new THREE.Mesh(regGeo(new THREE.BoxGeometry(2.3, 0.12, 0.48)), blackMat);
  hStab.position.set(0, 0.36, -6.65);
  root.add(hStab);

  // Landing skids + struts
  [-1.12, 1.12].forEach((sx) => {
    const skid = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.08, 0.08, 4.2, 10)), metalMat);
    skid.rotation.x = Math.PI / 2;
    skid.position.set(sx, -1.62, 0.35);
    root.add(skid);
    [-0.9, 1.0].forEach((sz) => {
      const strut = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.055, 0.055, 1.1, 8)), metalMat);
      strut.position.set(sx * 0.78, -1.16, sz);
      strut.rotation.z = sx > 0 ? 0.35 : -0.35;
      root.add(strut);
    });
  });

  // Main rotor mast + spinning 4-blade assembly
  const mast = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.16, 0.22, 0.78, 12)), metalMat);
  mast.position.set(0, 1.48, 0.2);
  root.add(mast);

  const mainRotor = new THREE.Group();
  mainRotor.position.set(0, 1.88, 0.2);
  const bladeGeo = regGeo(new THREE.BoxGeometry(0.28, 0.035, 10.6));
  const b1 = new THREE.Mesh(bladeGeo, blackMat);
  const b2 = new THREE.Mesh(bladeGeo, blackMat);
  b2.rotation.y = Math.PI / 2;
  const hub = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.18, 12)), metalMat);
  mainRotor.add(hub, b1, b2);
  root.add(mainRotor);

  // Spinning tail rotor
  const tailRotor = new THREE.Group();
  tailRotor.position.set(0.24, 0.92, -7.52);
  const tbGeo = regGeo(new THREE.BoxGeometry(0.04, 1.85, 0.16));
  const tb1 = new THREE.Mesh(tbGeo, blackMat);
  const tb2 = new THREE.Mesh(tbGeo, blackMat);
  tb2.rotation.x = Math.PI / 2;
  tailRotor.add(tb1, tb2);
  root.add(tailRotor);

  // Aviation strobe + downward searchlight cone
  const strobeRed = new THREE.Mesh(
    regGeo(new THREE.SphereGeometry(0.16, 10, 8)),
    regMat(new THREE.MeshBasicMaterial({ color: '#ef4444', toneMapped: false }))
  );
  strobeRed.position.set(0, 1.62, -7.45);
  root.add(strobeRed);

  const slTarget = new THREE.Object3D();
  slTarget.position.set(0, -32, 10);
  root.add(slTarget);
  const searchlight = new THREE.SpotLight('#fffbe6', 0, 95, Math.PI * 0.16, 0.65, 1.1);
  searchlight.position.set(0, -1.25, 2.15);
  searchlight.target = slTarget;
  root.add(searchlight);

  const beamGeo = regGeo(new THREE.ConeGeometry(8.5, 36, 20, 1, true));
  beamGeo.translate(0, -18, 0);
  const searchlightBeam = new THREE.Mesh(
    beamGeo,
    regMat(
      new THREE.MeshBasicMaterial({
        color: '#fef9c3',
        transparent: true,
        opacity: 0.11,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    )
  );
  searchlightBeam.position.set(0, -1.25, 2.15);
  searchlightBeam.rotation.x = -0.26;
  searchlightBeam.visible = false;
  root.add(searchlightBeam);

  return {
    root,
    mainRotor,
    tailRotor,
    searchlight,
    searchlightBeam,
    strobeRed,
    dispose() {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}

