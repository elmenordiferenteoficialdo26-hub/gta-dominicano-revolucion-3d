import * as THREE from 'three';
import { VehicleType } from '../types';
import { ProceduralTextures } from '../textures';
import { VehicleRig } from './vehicles';

export const RD_FLEET_TYPES = new Set<VehicleType>([
  'amg_suv',
  'mercedes_van',
  'guagua',
  'hilux',
  'daihatsu',
  'toyota_red',
  'motor115',
  'suzuki',
  'motor90',
  'pn_pickup',
  'pn_explorer',
  'pn_suv',
  'pn_moto',
  'mitsubishi',
  'rolls_royce',
]);

function makeWheel(
  radius: number,
  width: number,
  rimColor: string,
  spokes: number,
  mats: THREE.Material[],
  isMoto = false
): THREE.Group {
  const g = new THREE.Group();
  const tireMat = new THREE.MeshStandardMaterial({ color: '#111318', roughness: 0.88, metalness: 0.05 });
  const rimMat = new THREE.MeshPhysicalMaterial({
    color: rimColor,
    metalness: 0.94,
    roughness: 0.14,
    clearcoat: 0.8,
  });
  const discMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.92, roughness: 0.25 });
  mats.push(tireMat, rimMat, discMat);

  const tire = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 0.78, radius * 0.22, 12, 26),
    tireMat
  );
  tire.scale.set(1, 1, width / (radius * 0.44));
  tire.rotation.y = Math.PI / 2;
  tire.castShadow = true;
  g.add(tire);

  const barrel = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.62, radius * 0.62, width * 0.84, 20, 1, true),
    rimMat
  );
  barrel.rotation.z = Math.PI / 2;
  g.add(barrel);

  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.18, radius * 0.18, width * 0.9, 12),
    rimMat
  );
  hub.rotation.z = Math.PI / 2;
  g.add(hub);

  const disc = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.44, radius * 0.44, 0.04, 16),
    discMat
  );
  disc.rotation.z = Math.PI / 2;
  g.add(disc);

  const thick = isMoto ? 0.015 : 0.038;
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI * 2;
    const sp = new THREE.Mesh(new THREE.BoxGeometry(width * 0.3, radius * 0.56, thick), rimMat);
    sp.position.set(0, Math.cos(a) * radius * 0.3, Math.sin(a) * radius * 0.3);
    sp.rotation.x = a;
    g.add(sp);
  }
  return g;
}

function makeExtrudeProfile(pts: Array<[number, number]>, width: number, bevel = 0.08): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i - 1];
    const c = pts[i];
    shape.quadraticCurveTo(p[0], p[1], (p[0] + c[0]) * 0.5, (p[1] + c[1]) * 0.5);
  }
  const last = pts[pts.length - 1];
  shape.lineTo(last[0], last[1]);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel * 0.65,
    bevelSegments: 3,
    curveSegments: 12,
  });
  geo.translate(0, 0, -(width - bevel * 2) / 2);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

export function createRdFleetRig(
  type: VehicleType,
  paintColor: string,
  textures: ProceduralTextures
): VehicleRig {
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
  const body = new THREE.Group();
  root.add(body);

  const wheels: THREE.Object3D[] = [];
  const frontSteerPivots: THREE.Object3D[] = [];
  const headlights: THREE.Mesh[] = [];
  const taillights: THREE.Mesh[] = [];

  const paintMat = regMat(
    new THREE.MeshPhysicalMaterial({
      color: paintColor,
      roughness: 0.14,
      metalness: paintColor.toLowerCase() === '#f8fafc' || paintColor.toLowerCase() === '#ffffff' ? 0.48 : 0.85,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.55,
    })
  );
  const chromeMat = regMat(
    new THREE.MeshPhysicalMaterial({
      color: '#f8fafc',
      metalness: 0.98,
      roughness: 0.08,
      clearcoat: 0.9,
      envMapIntensity: 1.65,
    })
  );
  const blackMat = regMat(
    new THREE.MeshStandardMaterial({ color: '#14171d', roughness: 0.42, metalness: 0.45 })
  );
  const policeBlueMat = regMat(
    new THREE.MeshPhysicalMaterial({
      color: '#1d4ed8',
      roughness: 0.2,
      metalness: 0.65,
      clearcoat: 1.0,
    })
  );
  const glassMat = regMat(
    new THREE.MeshPhysicalMaterial({
      color: '#08121d',
      roughness: 0.05,
      metalness: 0.18,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.72,
      envMapIntensity: 1.8,
    })
  );
  const drlMat = regMat(
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: '#e0f2fe',
      emissiveIntensity: 3.4,
      toneMapped: false,
    })
  );
  const tailMat = regMat(
    new THREE.MeshStandardMaterial({
      color: '#ff2b2b',
      emissive: '#dc2626',
      emissiveIntensity: 3.2,
      toneMapped: false,
    })
  );
  const seatMat = regMat(new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.85 }));

  let sirenRed: THREE.Mesh | undefined;
  let sirenBlue: THREE.Mesh | undefined;
  let sirenLight: THREE.PointLight | undefined;
  let sparkGroup: THREE.Group | undefined;

  const isMoto = type === 'motor115' || type === 'suzuki' || type === 'motor90' || type === 'pn_moto';

  if (isMoto) {
    // Classic Dominican motorcycles (#10 Motor 115, #11 Suzuki, #12 Motor 90, #16 Moto Patrulla PN)
    const isPnMoto = type === 'pn_moto';
    const is90 = type === 'motor90';
    const is115 = type === 'motor115';
    const isSuzuki = type === 'suzuki';

    body.position.set(0, 0.35, -0.74);
    const wR = isPnMoto ? 0.36 : 0.34;
    const wheelF = makeWheel(wR, 0.12, isPnMoto ? '#18181b' : '#e2e8f0', 12, mats, true);
    const steerPivot = new THREE.Group();
    steerPivot.position.set(0, 0, isPnMoto ? 1.54 : 1.48);
    steerPivot.add(wheelF);
    body.add(steerPivot);
    frontSteerPivots.push(steerPivot);
    wheels.push(wheelF);

    const wheelR = makeWheel(wR, isPnMoto ? 0.16 : 0.13, isPnMoto ? '#18181b' : '#e2e8f0', 12, mats, true);
    wheelR.position.set(0, 0, 0);
    body.add(wheelR);
    wheels.push(wheelR);

    // Steel tubular double cradle frame + chrome swingarm
    [-0.1, 0.1].forEach((sx) => {
      const arm = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.036, 0.065, 0.68)), chromeMat);
      arm.position.set(sx, 0.04, 0.34);
      body.add(arm);
    });

    // Air-cooled engine block with cooling fins
    const eng = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.145, 0.155, 0.34, 14)), chromeMat);
    eng.position.set(0, 0.25, 0.78);
    eng.rotation.x = 0.2;
    body.add(eng);
    for (let i = 0; i < 6; i++) {
      const fin = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.175, 0.175, 0.015, 14)), blackMat);
      fin.position.set(0, 0.19 + i * 0.035, 0.78);
      body.add(fin);
    }

    // Sculpted tank
    const tankGeo = makeExtrudeProfile([
      [0.48, 0.54],
      [0.64, 0.78],
      [1.0, 0.82],
      [1.18, 0.68],
      [1.06, 0.5],
      [0.52, 0.5],
    ], isPnMoto ? 0.42 : 0.34, 0.055);
    const tank = new THREE.Mesh(regGeo(tankGeo), paintMat);
    tank.castShadow = true;
    body.add(tank);

    // Long classic bench seat
    const seatGeo = makeExtrudeProfile([
      [-0.1, 0.54],
      [0.06, 0.62],
      [0.5, 0.6],
      [0.54, 0.48],
      [-0.12, 0.48],
    ], 0.24, 0.03);
    body.add(new THREE.Mesh(regGeo(seatGeo), seatMat));

    // Side decal plates ("115" / "SUZUKI" / "90" / "POLICÍA NACIONAL")
    const decalTex = is115
      ? textures.decal115
      : isSuzuki
      ? textures.decalSuzuki
      : is90
      ? textures.decal90
      : textures.pnMotoSide;
    const decalMat = regMat(new THREE.MeshStandardMaterial({ map: decalTex, roughness: 0.28, metalness: 0.2 }));
    [-0.185, 0.185].forEach((sx) => {
      const pl = new THREE.Mesh(regGeo(new THREE.PlaneGeometry(0.38, 0.14)), decalMat);
      pl.position.set(sx, isPnMoto ? 0.58 : 0.52, isSuzuki ? 0.82 : 0.45);
      pl.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
      body.add(pl);
    });

    // Chrome fenders front & rear
    const fFender = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.14, 0.035, 0.56)), isPnMoto ? paintMat : chromeMat);
    fFender.position.set(0, 0.38, 1.48);
    fFender.rotation.x = 0.08;
    const rFender = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.16, 0.035, 0.52)), isPnMoto ? paintMat : chromeMat);
    rFender.position.set(0, 0.52, -0.05);
    rFender.rotation.x = -0.22;
    body.add(fFender, rFender);

    // Chrome dual forks + handlebars + side mirrors
    [-0.11, 0.11].forEach((fx) => {
      const fork = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.026, 0.022, 0.9, 10)), chromeMat);
      fork.position.set(fx, 0.41, 1.35);
      fork.rotation.x = -0.35;
      body.add(fork);
    });
    const bar = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.017, 0.017, 0.72, 10)), chromeMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, 0.86, 1.12);
    body.add(bar);
    [-0.3, 0.3].forEach((mx) => {
      const stem = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.008, 0.008, 0.22, 6)), chromeMat);
      stem.position.set(mx, 0.96, 1.12);
      const mir = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.09, 0.065, 0.016)), chromeMat);
      mir.position.set(mx, 1.07, 1.12);
      body.add(stem, mir);
    });

    // Headlight (round chrome for 115/Suzuki, square retro for 90, full fairing for PN Moto!)
    if (isPnMoto) {
      const fairing = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.46, 0.42, 0.3)), paintMat);
      fairing.position.set(0, 0.82, 1.3);
      fairing.rotation.x = -0.22;
      body.add(fairing);
      const wind = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.42, 0.34, 0.03)), glassMat);
      wind.position.set(0, 1.12, 1.24);
      wind.rotation.x = -0.45;
      body.add(wind);

      // White Police side panniers stamped POLICÍA NACIONAL!
      [-0.28, 0.28].forEach((px) => {
        const box = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.22, 0.32, 0.48)), paintMat);
        box.position.set(px, 0.44, 0.06);
        box.castShadow = true;
        body.add(box);
        const stripe = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.23, 0.05, 0.48)), policeBlueMat);
        stripe.position.set(px, 0.52, 0.06);
        body.add(stripe);
      });

      // Red & blue strobes!
      sirenRed = new THREE.Mesh(
        regGeo(new THREE.BoxGeometry(0.11, 0.09, 0.09)),
        regMat(new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#dc2626', emissiveIntensity: 0.6, toneMapped: false }))
      );
      sirenRed.position.set(-0.26, 0.72, 1.34);
      sirenBlue = new THREE.Mesh(
        regGeo(new THREE.BoxGeometry(0.11, 0.09, 0.09)),
        regMat(new THREE.MeshStandardMaterial({ color: '#3b82f6', emissive: '#2563eb', emissiveIntensity: 0.6, toneMapped: false }))
      );
      sirenBlue.position.set(0.26, 0.72, 1.34);
      body.add(sirenRed, sirenBlue);
      sirenLight = new THREE.PointLight('#3b82f6', 0, 16, 2);
      sirenLight.position.set(0, 1.15, 1.3);
      body.add(sirenLight);
    }

    const hlMesh = is90
      ? new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.17, 0.13, 0.06)), drlMat)
      : new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.095, 0.095, 0.04, 16)), drlMat);
    if (!is90) hlMesh.rotation.x = Math.PI / 2;
    hlMesh.position.set(0, isPnMoto ? 0.76 : 0.68, isPnMoto ? 1.46 : 1.38);
    body.add(hlMesh);
    headlights.push(hlMesh);

    const tl = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.16, 0.055, 0.05)), tailMat);
    tl.position.set(0, 0.56, -0.22);
    body.add(tl);
    taillights.push(tl);

    // Chrome exhaust pipe
    const exh = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.036, 0.042, 0.85, 10)), chromeMat);
    exh.rotation.x = Math.PI / 2 - 0.08;
    exh.position.set(0.22, 0.22, 0.12);
    body.add(exh);

    sparkGroup = new THREE.Group();
    sparkGroup.visible = false;
    sparkGroup.position.set(0, 0.0, -0.34);
    const spMat = regMat(new THREE.MeshBasicMaterial({ color: '#fde047', toneMapped: false }));
    for (let i = 0; i < 10; i++) {
      const s = new THREE.Mesh(regGeo(new THREE.OctahedronGeometry(0.046, 0)), spMat);
      s.position.set((Math.random() - 0.5) * 0.28, Math.random() * 0.14, -Math.random() * 0.8);
      sparkGroup.add(s);
    }
    body.add(sparkGroup);
  } else {
    // 4-wheel sculpted Dominican fleet vehicles
    const isRolls = type === 'rolls_royce';
    const isAmg = type === 'amg_suv';
    const isVan = type === 'mercedes_van';
    const isGuagua = type === 'guagua';
    const isHilux = type === 'hilux';
    const isDaihatsu = type === 'daihatsu';
    const isToyotaRed = type === 'toyota_red';
    const isPnPickup = type === 'pn_pickup';
    const isPnExplorer = type === 'pn_explorer';
    const isPnSuv = type === 'pn_suv';
    const isMitsubishi = type === 'mitsubishi';
    const isPolice = isPnPickup || isPnExplorer || isPnSuv;
    const isPickup = isHilux || isToyotaRed || isPnPickup;

    const wLen = isRolls ? 5.38 : isDaihatsu ? 4.95 : isPickup ? 5.22 : isGuagua || isVan ? 4.86 : 4.92;
    const wWid = isRolls ? 2.12 : isGuagua || isVan ? 2.02 : isPickup || isAmg || isMitsubishi ? 2.08 : 2.04;
    const wR = isRolls ? 0.42 : isGuagua || isVan || isDaihatsu ? 0.39 : 0.45;
    const rimCol = isRolls || isAmg || isHilux || isMitsubishi || isPolice ? '#14171d' : '#cbd5e1';

    const zF = wLen * 0.31;
    const zR = -wLen * 0.31;
    const xW = wWid * 0.48;
    [
      { x: xW, z: zF, front: true },
      { x: -xW, z: zF, front: true },
      { x: xW, z: zR, front: false },
      { x: -xW, z: zR, front: false },
    ].forEach((pos) => {
      const w = makeWheel(wR, 0.28, rimCol, isRolls ? 10 : 7, mats);
      if (pos.front) {
        const pv = new THREE.Group();
        pv.position.set(pos.x, wR, pos.z);
        pv.add(w);
        root.add(pv);
        frontSteerPivots.push(pv);
      } else {
        w.position.set(pos.x, wR, pos.z);
        root.add(w);
      }
      wheels.push(w);
    });

    if (isDaihatsu) {
      // #8 Camión Daihatsu rojo de carga (cab-over truck + wooden/steel slatted cargo bed!)
      const cab = new THREE.Mesh(
        regGeo(makeExtrudeProfile([
          [0.55, 0.46],
          [0.55, 2.25],
          [1.92, 2.24],
          [2.32, 1.38],
          [2.38, 0.48],
        ], wWid, 0.08)),
        paintMat
      );
      cab.castShadow = true;
      body.add(cab);

      const wind = new THREE.Mesh(regGeo(new THREE.BoxGeometry(wWid * 0.88, 0.68, 0.08)), glassMat);
      wind.position.set(0, 1.66, 2.18);
      wind.rotation.x = -0.34;
      body.add(wind);

      // Flatbed cargo tray + slatted red rails
      const bed = new THREE.Mesh(regGeo(new THREE.BoxGeometry(wWid * 1.04, 0.18, 2.95)), paintMat);
      bed.position.set(0, 0.72, -1.0);
      bed.castShadow = true;
      body.add(bed);
      [-wWid * 0.5, wWid * 0.5].forEach((rx) => {
        const rail = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.1, 0.62, 2.92)), paintMat);
        rail.position.set(rx, 1.12, -1.0);
        rail.castShadow = true;
        body.add(rail);
      });
      const tailGate = new THREE.Mesh(regGeo(new THREE.BoxGeometry(wWid * 1.04, 0.62, 0.1)), paintMat);
      tailGate.position.set(0, 1.12, -2.44);
      body.add(tailGate);

      // Dark front bumper + "DAIHATSU" decals front & rear!
      const bumper = new THREE.Mesh(regGeo(new THREE.BoxGeometry(wWid * 1.02, 0.24, 0.18)), blackMat);
      bumper.position.set(0, 0.5, 2.42);
      body.add(bumper);
      const dm = regMat(new THREE.MeshStandardMaterial({ map: textures.daihatsuSign, roughness: 0.35 }));
      const df = new THREE.Mesh(regGeo(new THREE.PlaneGeometry(1.38, 0.32)), dm);
      df.position.set(0, 1.06, 2.38);
      const dr = new THREE.Mesh(regGeo(new THREE.PlaneGeometry(1.42, 0.34)), dm);
      dr.position.set(0, 1.14, -2.51);
      dr.rotation.y = Math.PI;
      body.add(df, dr);
    } else if (isGuagua || isVan) {
      // #6 Guagua Pública Roja ("VICIC") or #4 Mercedes Vito White Van
      const vanProfile = isGuagua
        ? [[-2.35, 0.44], [-2.36, 2.08], [-1.9, 2.22], [1.45, 2.2], [2.25, 1.5], [2.38, 0.46]] as Array<[number, number]>
        : [[-2.38, 0.44], [-2.35, 1.94], [-1.9, 2.02], [0.95, 1.98], [1.68, 1.32], [2.42, 0.88], [2.4, 0.44]] as Array<[number, number]>;
      const hull = new THREE.Mesh(regGeo(makeExtrudeProfile(vanProfile, wWid, 0.09)), paintMat);
      hull.castShadow = true;
      hull.receiveShadow = true;
      body.add(hull);

      // Wrap-around dark tinted passenger windows
      const sideGlass = new THREE.Mesh(regGeo(new THREE.BoxGeometry(wWid + 0.03, 0.62, 3.6)), glassMat);
      sideGlass.position.set(0, isGuagua ? 1.54 : 1.48, -0.35);
      body.add(sideGlass);
      const fGlass = new THREE.Mesh(regGeo(new THREE.BoxGeometry(wWid * 0.88, 0.64, 0.1)), glassMat);
      fGlass.position.set(0, isGuagua ? 1.58 : 1.5, isGuagua ? 2.15 : 1.45);
      fGlass.rotation.x = isGuagua ? -0.36 : -0.68;
      body.add(fGlass);

      if (isGuagua) {
        const vm = regMat(new THREE.MeshStandardMaterial({ map: textures.vicicSign, roughness: 0.3 }));
        const vf = new THREE.Mesh(regGeo(new THREE.PlaneGeometry(1.18, 0.32)), vm);
        vf.position.set(0, 1.02, 2.34);
        const vr = new THREE.Mesh(regGeo(new THREE.PlaneGeometry(1.25, 0.34)), vm);
        vr.position.set(0, 1.04, -2.38);
        vr.rotation.y = Math.PI;
        body.add(vf, vr);
      } else {
        // Mercedes grille emblem
        const gBar = new THREE.Mesh(regGeo(new THREE.BoxGeometry(1.05, 0.32, 0.12)), blackMat);
        gBar.position.set(0, 0.82, 2.38);
        const star = new THREE.Mesh(regGeo(new THREE.TorusGeometry(0.11, 0.022, 8, 18)), chromeMat);
        star.position.set(0, 0.82, 2.45);
        body.add(gBar, star);
      }
    } else if (isPickup) {
      // #7 Toyota Hilux white, #9 Toyota Pickup red, #13 Patrulla PN Pickup!
      const lower = new THREE.Mesh(
        regGeo(makeExtrudeProfile([
          [-2.52, 0.48], [-2.52, 1.24], [1.22, 1.26], [2.42, 1.18], [2.56, 0.52], [-2.42, 0.46],
        ], wWid, 0.09)),
        paintMat
      );
      lower.castShadow = true;
      lower.receiveShadow = true;
      body.add(lower);

      const cab = new THREE.Mesh(
        regGeo(makeExtrudeProfile([
          [-0.45, 1.2], [-0.4, 1.98], [0.95, 1.98], [1.35, 1.22],
        ], wWid * 0.9, 0.08)),
        glassMat
      );
      cab.castShadow = true;
      body.add(cab);
      const roof = new THREE.Mesh(regGeo(new THREE.BoxGeometry(wWid * 0.85, 0.09, 1.48)), paintMat);
      roof.position.set(0, 1.98, 0.28);
      body.add(roof);

      // Open pickup cargo bed interior dark liner
      const liner = new THREE.Mesh(regGeo(new THREE.BoxGeometry(wWid * 0.82, 0.12, 1.92)), blackMat);
      liner.position.set(0, 1.22, -1.48);
      body.add(liner);

      // Bold black front grille + "TOYOTA" badge on Hilux & red Toyota!
      const grille = new THREE.Mesh(regGeo(new THREE.BoxGeometry(wWid * 0.56, 0.42, 0.12)), blackMat);
      grille.position.set(0, 0.92, 2.54);
      body.add(grille);

      if (isHilux || isToyotaRed) {
        const tm = regMat(new THREE.MeshStandardMaterial({ map: textures.toyotaWhite, roughness: 0.35 }));
        const frontBadge = new THREE.Mesh(regGeo(new THREE.PlaneGeometry(0.95, 0.22)), tm);
        frontBadge.position.set(0, 0.94, 2.61);
        const rearBadge = new THREE.Mesh(regGeo(new THREE.PlaneGeometry(1.18, 0.28)), tm);
        rearBadge.position.set(0, 0.96, -2.56);
        rearBadge.rotation.y = Math.PI;
        body.add(frontBadge, rearBadge);
      }
      if (isPnPickup) {
        const bullbar = new THREE.Mesh(regGeo(new THREE.BoxGeometry(1.12, 0.62, 0.16)), blackMat);
        bullbar.position.set(0, 0.88, 2.62);
        body.add(bullbar);
      }
    } else if (isRolls) {
      // #19 Rolls-Royce Ghost White Luxury Sedan!
      const lower = new THREE.Mesh(
        regGeo(makeExtrudeProfile([
          [-2.62, 0.38], [-2.64, 1.06], [1.18, 1.08], [2.42, 1.02], [2.62, 0.92], [2.6, 0.38],
        ], wWid, 0.1)),
        paintMat
      );
      lower.castShadow = true;
      lower.receiveShadow = true;
      body.add(lower);

      const cabin = new THREE.Mesh(
        regGeo(makeExtrudeProfile([
          [-1.85, 1.0], [-1.32, 1.56], [0.55, 1.56], [1.18, 1.0],
        ], wWid * 0.86, 0.08)),
        glassMat
      );
      cabin.castShadow = true;
      body.add(cabin);
      const roof = new THREE.Mesh(regGeo(new THREE.BoxGeometry(wWid * 0.8, 0.08, 1.92)), paintMat);
      roof.position.set(0, 1.56, -0.35);
      body.add(roof);

      // Iconic tall vertical gleaming chrome PANTHEON GRILLE!
      const pantheon = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.92, 0.66, 0.14)), chromeMat);
      pantheon.position.set(0, 0.72, 2.6);
      body.add(pantheon);
      for (let s = -4; s <= 4; s++) {
        const bar = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.025, 0.62, 0.16)), blackMat);
        bar.position.set(s * 0.095, 0.72, 2.62);
        body.add(bar);
      }
      // Tiny gleaming chrome Spirit of Ecstasy hood ornament
      const spirit = new THREE.Mesh(regGeo(new THREE.ConeGeometry(0.04, 0.14, 8)), chromeMat);
      spirit.position.set(0, 1.12, 2.52);
      body.add(spirit);
    } else {
      // Sculpted SUV (#3 AMG SUV, #14 PN Explorer, #15 PN SUV, #17 Mitsubishi!)
      const lower = new THREE.Mesh(
        regGeo(makeExtrudeProfile([
          [-2.38, 0.46], [-2.42, 1.24], [1.15, 1.26], [2.22, 1.18], [2.44, 0.96], [2.42, 0.46],
        ], wWid, 0.1)),
        paintMat
      );
      lower.castShadow = true;
      lower.receiveShadow = true;
      body.add(lower);

      const cabin = new THREE.Mesh(
        regGeo(makeExtrudeProfile([
          [-2.15, 1.2], [-1.92, 1.92], [0.68, 1.94], [1.22, 1.2],
        ], wWid * 0.88, 0.08)),
        glassMat
      );
      cabin.castShadow = true;
      body.add(cabin);
      const roof = new THREE.Mesh(regGeo(new THREE.BoxGeometry(wWid * 0.82, 0.08, 2.65)), paintMat);
      roof.position.set(0, 1.93, -0.58);
      body.add(roof);

      if (isAmg) {
        // Vertical chrome Panamericana AMG grille + Mercedes star ring!
        const pg = new THREE.Mesh(regGeo(new THREE.BoxGeometry(1.12, 0.42, 0.12)), blackMat);
        pg.position.set(0, 0.88, 2.42);
        body.add(pg);
        for (let g = -5; g <= 5; g++) {
          const slat = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.028, 0.38, 0.14)), chromeMat);
          slat.position.set(g * 0.095, 0.88, 2.44);
          body.add(slat);
        }
        const star = new THREE.Mesh(regGeo(new THREE.TorusGeometry(0.11, 0.024, 8, 18)), chromeMat);
        star.position.set(0, 0.88, 2.47);
        body.add(star);
      } else if (isMitsubishi) {
        // Bold chrome X-shield front grille
        const shield = new THREE.Mesh(regGeo(new THREE.BoxGeometry(1.04, 0.46, 0.12)), blackMat);
        shield.position.set(0, 0.84, 2.42);
        body.add(shield);
        [-0.58, 0.58].forEach((sx) => {
          const trim = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.08, 0.52, 0.14)), chromeMat);
          trim.position.set(sx, 0.84, 2.44);
          trim.rotation.z = sx > 0 ? 0.2 : -0.2;
          body.add(trim);
        });
      } else if (isPnExplorer) {
        const push = new THREE.Mesh(regGeo(new THREE.BoxGeometry(1.18, 0.68, 0.18)), blackMat);
        push.position.set(0, 0.86, 2.52);
        body.add(push);
      }
    }

    // Shared Headlights & Taillights
    [-wWid * 0.36, wWid * 0.36].forEach((lx) => {
      const hl = new THREE.Mesh(regGeo(new THREE.BoxGeometry(isRolls ? 0.34 : 0.4, 0.12, 0.12)), drlMat);
      hl.position.set(lx, isDaihatsu ? 0.92 : isRolls ? 0.82 : 0.96, wLen * 0.485);
      body.add(hl);
      headlights.push(hl);
    });
    const tailBar = new THREE.Mesh(regGeo(new THREE.BoxGeometry(wWid * 0.82, 0.12, 0.1)), tailMat);
    tailBar.position.set(0, isRolls ? 0.82 : 0.96, -wLen * 0.485);
    body.add(tailBar);
    taillights.push(tailBar);

    // Police livery: blue stripes, Policía Nacional crest decals, flashing red/blue lightbar!
    if (isPolice) {
      [-wWid * 0.51, wWid * 0.51].forEach((sx) => {
        const stripe = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.04, 0.16, wLen * 0.82)), policeBlueMat);
        stripe.position.set(sx, 1.06, -0.05);
        body.add(stripe);
      });
      const doorMat = regMat(new THREE.MeshStandardMaterial({ map: textures.pnDoor, roughness: 0.3 }));
      const doorR = new THREE.Mesh(regGeo(new THREE.PlaneGeometry(1.65, 0.56)), doorMat);
      doorR.position.set(wWid * 0.52, 0.88, 0.25);
      doorR.rotation.y = Math.PI / 2;
      const doorL = doorR.clone();
      doorL.position.x = -wWid * 0.52;
      doorL.rotation.y = -Math.PI / 2;
      body.add(doorR, doorL);

      const hoodDecal = new THREE.Mesh(
        regGeo(new THREE.PlaneGeometry(1.18, 0.42)),
        regMat(new THREE.MeshStandardMaterial({ map: textures.pnHood, roughness: 0.28 }))
      );
      hoodDecal.rotation.x = -Math.PI / 2 + 0.08;
      hoodDecal.position.set(0, 1.27, 1.72);
      body.add(hoodDecal);

      const barY = isPickup ? 2.08 : 2.02;
      const base = new THREE.Mesh(regGeo(new THREE.BoxGeometry(1.38, 0.09, 0.32)), blackMat);
      base.position.set(0, barY, 0.22);
      body.add(base);
      sirenRed = new THREE.Mesh(
        regGeo(new THREE.BoxGeometry(0.56, 0.16, 0.24)),
        regMat(new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#dc2626', emissiveIntensity: 0.45, toneMapped: false }))
      );
      sirenRed.position.set(-0.34, barY + 0.1, 0.22);
      sirenBlue = new THREE.Mesh(
        regGeo(new THREE.BoxGeometry(0.56, 0.16, 0.24)),
        regMat(new THREE.MeshStandardMaterial({ color: '#3b82f6', emissive: '#2563eb', emissiveIntensity: 0.45, toneMapped: false }))
      );
      sirenBlue.position.set(0.34, barY + 0.1, 0.22);
      body.add(sirenRed, sirenBlue);
      sirenLight = new THREE.PointLight('#ef4444', 0, 22, 2);
      sirenLight.position.set(0, barY + 0.5, 0.22);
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
    sparkGroup,
    dispose() {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}
