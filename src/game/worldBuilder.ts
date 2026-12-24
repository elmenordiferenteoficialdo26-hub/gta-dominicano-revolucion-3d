import * as THREE from 'three';
import {
  ELEVADO_27,
  getTerrainHeight,
  isOceanAt,
  ROAD_SEGMENTS,
  TRAFFIC_LIGHT_NODES,
} from './worldData';
import { ProceduralTextures } from './textures';
import { WorldColliders } from './types';

export interface TrafficLightRig {
  x: number;
  z: number;
  redMat: THREE.MeshStandardMaterial;
  yellowMat: THREE.MeshStandardMaterial;
  greenMat: THREE.MeshStandardMaterial;
}

export interface WorldRefs {
  group: THREE.Group;
  ocean: THREE.Mesh;
  oceanNormal: THREE.CanvasTexture;
  flagMesh: THREE.Mesh;
  flagBasePos: Float32Array;
  smallFlags: Array<{ mesh: THREE.Mesh; basePos: Float32Array; phase: number }>;
  fountainSprays: THREE.Mesh[];
  lampBulbs: THREE.MeshStandardMaterial;
  beaconGroup: THREE.Group;
  colliders: WorldColliders;
  trafficLights: TrafficLightRig[];
  dispose: () => void;
}

function addAABB(
  colliders: WorldColliders,
  x: number,
  z: number,
  w: number,
  d: number,
  height: number,
  rotY = 0,
  minY?: number,
  maxY?: number
) {
  const cos = Math.abs(Math.cos(rotY));
  const sin = Math.abs(Math.sin(rotY));
  const effW = w * cos + d * sin;
  const effD = w * sin + d * cos;
  colliders.aabbs.push({
    x,
    z,
    halfW: effW * 0.5,
    halfD: effD * 0.5,
    height,
    minY,
    maxY,
  });
}

function addCircle(
  colliders: WorldColliders,
  x: number,
  z: number,
  r: number,
  minY?: number,
  maxY?: number
) {
  colliders.circles.push({ x, z, r, minY, maxY });
}

function addSignBoard(
  parent: THREE.Group,
  tex: THREE.CanvasTexture,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  rotY = 0
) {
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.32,
    metalness: 0.12,
    emissive: '#ffffff',
    emissiveMap: tex,
    emissiveIntensity: 0.38,
  });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.24), mat);
  mesh.position.set(x, y, z);
  mesh.rotation.y = rotY;
  parent.add(mesh);
}

function addLandmarkLabel(
  parent: THREE.Group,
  lines: string[],
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  accent: string,
  rotY = 0,
  emissive = false
) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#10251d';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 14;
  ctx.strokeRect(10, 10, canvas.width - 20, canvas.height - 20);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f8fafc';
  const fontSize = lines.length === 1 ? 92 : 64;
  ctx.font = `800 ${fontSize}px Arial`;
  lines.forEach((line, index) => {
    ctx.fillText(line, canvas.width / 2, lines.length === 1 ? 128 : 88 + index * 80);
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  const material = new THREE.MeshStandardMaterial({
    map: texture,
    roughness: 0.35,
    metalness: 0.12,
    emissive: emissive ? accent : '#000000',
    emissiveMap: emissive ? texture : null,
    emissiveIntensity: emissive ? 2.2 : 0,
  });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.18), material);
  mesh.position.set(x, y, z);
  mesh.rotation.y = rotY;
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

function makeBarrioHouse(
  parent: THREE.Group,
  colliders: WorldColliders,
  x: number,
  z: number,
  w: number,
  h: number,
  d: number,
  color: string,
  textures: ProceduralTextures,
  rotY = 0,
  zinc = true,
  isColonial = false
) {
  const y0 = getTerrainHeight(x, z);
  const g = new THREE.Group();
  g.position.set(x, y0, z);
  g.rotation.y = rotY;

  const wallMat = isColonial
    ? new THREE.MeshStandardMaterial({
        color,
        map: textures.colonialBrick,
        normalMap: textures.colonialBump,
        normalScale: new THREE.Vector2(0.8, 0.8),
        roughness: 0.86,
        metalness: 0.04,
      })
    : new THREE.MeshStandardMaterial({
        color,
        map: textures.concreteWall,
        bumpMap: textures.concreteBump,
        bumpScale: 0.08,
        roughness: 0.82,
        metalness: 0.05,
      });

  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
  body.position.y = h / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  const cornice = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.55, 0.35, d + 0.55),
    new THREE.MeshStandardMaterial({ color: '#e7e5e4', roughness: 0.72 })
  );
  cornice.position.y = h + 0.06;
  g.add(cornice);

  if (zinc) {
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.9, 0.22, d + 0.9),
      new THREE.MeshStandardMaterial({ map: textures.zincRoof, roughness: 0.5, metalness: 0.7 })
    );
    roof.position.y = h + 0.36;
    roof.rotation.z = 0.06;
    roof.castShadow = true;
    g.add(roof);
  } else {
    const parapet = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.45, 0.72, d + 0.45),
      new THREE.MeshStandardMaterial({ color: '#f5f5f4', roughness: 0.75 })
    );
    parapet.position.y = h + 0.48;
    g.add(parapet);
  }

  const winMat = new THREE.MeshStandardMaterial({
    color: '#0f172a',
    emissive: '#fbbf24',
    emissiveIntensity: 0.35,
    roughness: 0.12,
    metalness: 0.65,
  });
  const cols = Math.max(1, Math.floor(w / 4.2));
  for (let i = 0; i < cols; i++) {
    const wx = -w * 0.32 + (cols === 1 ? w * 0.32 : (i / (cols - 1)) * w * 0.64);
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.5, 0.22), winMat);
    win.position.set(wx, Math.min(h * 0.56, 3.0), d / 2 + 0.04);
    g.add(win);

    if (h > 6.5) {
      const win2 = win.clone();
      win2.position.y = h * 0.78;
      g.add(win2);
    }
  }

  const door = new THREE.Mesh(
    new THREE.BoxGeometry(1.4, 2.4, 0.22),
    new THREE.MeshStandardMaterial({ color: '#3b2416', roughness: 0.68 })
  );
  door.position.set(0, 1.2, d / 2 + 0.05);
  g.add(door);

  parent.add(g);

  // Register exact solid AABB collider automatically!
  addAABB(colliders, x, z, w + 0.2, d + 0.2, h, rotY);
}

export function buildDominicanWorld(textures: ProceduralTextures): WorldRefs {
  const group = new THREE.Group();
  const colliders: WorldColliders = { aabbs: [], circles: [] };
  const trafficLights: TrafficLightRig[] = [];

  const lampBulbs = new THREE.MeshStandardMaterial({
    color: '#fffbeb',
    emissive: '#fbbf24',
    emissiveIntensity: 2.2,
    roughness: 0.15,
    toneMapped: false,
  });

  // 1. Sculpted Organic Island Terrain
  const terrainSize = 680;
  const segs = 128;
  const terrainGeo = new THREE.PlaneGeometry(terrainSize, terrainSize, segs, segs);
  terrainGeo.rotateX(-Math.PI / 2);
  const pos = terrainGeo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const h = getTerrainHeight(x, z);
    pos.setY(i, h);

    if (h < -0.55) {
      c.set('#0e7490');
    } else if (x > 215 && z > -75 && z < 135) {
      c.set('#f5e6c4');
    } else if (z > 128 && x > -25 && x < 145) {
      c.set('#d1d5db');
    } else if (x < -150 && z < -30) {
      c.set(h > 5 ? '#166534' : '#3f6212');
    } else if (z < -88) {
      c.set(h > 4 ? '#15803d' : '#4d7c0f');
    } else if (x < -60) {
      c.set('#64748b');
    } else {
      c.set('#466939');
    }
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: textures.grass,
    roughness: 0.92,
    metalness: 0.02,
  });
  const terrain = new THREE.Mesh(terrainGeo, terrainMat);
  terrain.receiveShadow = true;
  group.add(terrain);

  // 2. Photorealistic Caribbean Sea
  const oceanGeo = new THREE.PlaneGeometry(1600, 1600, 96, 96);
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanMat = new THREE.MeshPhysicalMaterial({
    color: '#06738c',
    roughness: 0.08,
    metalness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    normalMap: textures.waterNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    transparent: true,
    opacity: 0.9,
    envMapIntensity: 1.5,
  });
  const ocean = new THREE.Mesh(oceanGeo, oceanMat);
  ocean.position.y = -0.78;
  ocean.receiveShadow = true;
  group.add(ocean);

  // 3. Connected Asphalt Road Network
  const roadMat = new THREE.MeshStandardMaterial({
    map: textures.asphalt,
    normalMap: textures.asphaltNormal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: textures.asphaltRoughness,
    roughness: 0.95,
    metalness: 0.06,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const curbMat = new THREE.MeshStandardMaterial({ color: '#9ca3af', roughness: 0.85 });

  ROAD_SEGMENTS.forEach((seg) => {
    const dx = seg.x2 - seg.x1;
    const dz = seg.z2 - seg.z1;
    const len = Math.hypot(dx, dz);
    const angle = Math.atan2(dx, dz);
    const mx = (seg.x1 + seg.x2) / 2;
    const mz = (seg.z1 + seg.z2) / 2;
    const yBase = seg.isBridge ? 0.18 : Math.max(0.08, getTerrainHeight(mx, mz) + 0.1);

    const mesh = new THREE.Mesh(new THREE.BoxGeometry(seg.width, 0.18, len + 2.5), roadMat);
    mesh.position.set(mx, yBase, mz);
    mesh.rotation.y = angle;
    mesh.receiveShadow = true;
    if (!seg.isBridge) group.add(mesh);

    if (!seg.isBridge && len > 25) {
      [-seg.width / 2 - 0.65, seg.width / 2 + 0.65].forEach((offset) => {
        const curb = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.24, len), curbMat);
        curb.position.set(
          mx + Math.cos(angle) * offset,
          yBase + 0.06,
          mz - Math.sin(angle) * offset
        );
        curb.rotation.y = angle;
        curb.receiveShadow = true;
        group.add(curb);
      });
    }
  });

  // 4. LA PLAZA DE LA BANDERA — Fiel a las fotografías aéreas y frontales reales!
  const plazaBandera = new THREE.Group();
  const pbX = 45;
  const pbZ = 72;
  const pbY = getTerrainHeight(pbX, pbZ);
  plazaBandera.position.set(pbX, pbY, pbZ);
  const smallFlags: Array<{ mesh: THREE.Mesh; basePos: Float32Array; phase: number }> = [];

  const whiteArchMat = new THREE.MeshStandardMaterial({
    color: '#f5f0e6',
    map: textures.marble,
    bumpMap: textures.marbleBump,
    bumpScale: 0.05,
    roughness: 0.42,
    metalness: 0.04,
  });
  const travertineMat = new THREE.MeshStandardMaterial({
    color: '#e5dac6',
    map: textures.concreteWall,
    roughness: 0.56,
    metalness: 0.04,
  });
  const bronzeMat = new THREE.MeshPhysicalMaterial({
    color: '#312b24',
    roughness: 0.34,
    metalness: 0.88,
    clearcoat: 0.35,
  });
  const silverPoleMat = new THREE.MeshStandardMaterial({
    color: '#e2e8f0',
    roughness: 0.22,
    metalness: 0.92,
  });

  // Outer multi-lane circular asphalt roundabout with white dashed lane lines
  const roundabout = new THREE.Mesh(
    new THREE.RingGeometry(21.8, 30.8, 64),
    new THREE.MeshStandardMaterial({
      map: textures.roundaboutAsphalt,
      normalMap: textures.asphaltNormal,
      roughness: 0.84,
      side: THREE.DoubleSide,
    })
  );
  roundabout.rotation.x = -Math.PI / 2;
  roundabout.position.y = 0.22;
  roundabout.receiveShadow = true;
  plazaBandera.add(roundabout);

  // Outer concrete roundabout ring curb
  const curbRing = new THREE.Mesh(
    new THREE.TorusGeometry(21.8, 0.28, 8, 64),
    whiteArchMat
  );
  curbRing.rotation.x = Math.PI / 2;
  curbRing.position.y = 0.24;
  plazaBandera.add(curbRing);

  // Giant circular green grass lawn inside the roundabout (matches aerial photo!)
  const greenLawn = new THREE.Mesh(
    new THREE.CylinderGeometry(21.8, 22.1, 0.42, 64),
    new THREE.MeshStandardMaterial({ color: '#3b7d2c', map: textures.grass, roughness: 0.92 })
  );
  greenLawn.position.y = 0.21;
  greenLawn.receiveShadow = true;
  plazaBandera.add(greenLawn);

  // Giant Cross-shaped travertine stone esplanade crossing the green lawn!
  const crossMat = new THREE.MeshStandardMaterial({ color: '#ede7db', map: textures.marble, roughness: 0.62 });
  const crossNS = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.48, 39.2), crossMat);
  crossNS.position.y = 0.26;
  crossNS.receiveShadow = true;
  const crossEW = new THREE.Mesh(new THREE.BoxGeometry(39.2, 0.48, 7.6), crossMat);
  crossEW.position.y = 0.26;
  crossEW.receiveShadow = true;
  plazaBandera.add(crossNS, crossEW);

  // Cross inner grass-border walkway frame accents (like aerial photo #1!)
  const subRing = new THREE.Mesh(
    new THREE.TorusGeometry(13.8, 0.45, 6, 48),
    crossMat
  );
  subRing.rotation.x = Math.PI / 2;
  subRing.position.y = 0.42;
  plazaBandera.add(subRing);

  // Central sunburst radial-paved circular plaza floor directly under the arch
  const sunburstDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(9.6, 9.9, 0.54, 48),
    new THREE.MeshStandardMaterial({ map: textures.plazaSunburst, roughness: 0.58 })
  );
  sunburstDisc.position.y = 0.28;
  sunburstDisc.receiveShadow = true;
  plazaBandera.add(sunburstDisc);

  // Two tall rectangular travertine monument piers flanking the parabolic arch!
  [-6.8, 6.8].forEach((px, idx) => {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(3.3, 12.2, 4.1), travertineMat);
    pier.position.set(px, 6.3, 0);
    pier.castShadow = true;
    pier.receiveShadow = true;
    plazaBandera.add(pier);

    // Pedestal dark granite cap on front edge + heroic bronze relief statue!
    const subPed = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.4, 1.8), new THREE.MeshStandardMaterial({ color: '#1c1917', roughness: 0.5 }));
    subPed.position.set(px, 1.1, 2.3);
    plazaBandera.add(subPed);

    const relief = new THREE.Group();
    const torsoB = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.56, 3.8, 10), bronzeMat);
    torsoB.position.set(0, 2.1, 0);
    const wingB = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.2, 1.8), bronzeMat);
    wingB.position.set(idx === 0 ? -0.35 : 0.35, 3.1, -0.15);
    wingB.rotation.z = idx === 0 ? 0.25 : -0.25;
    const headB = new THREE.Mesh(new THREE.SphereGeometry(0.38, 10, 10), bronzeMat);
    headB.position.set(0, 4.4, 0);
    relief.add(torsoB, wingB, headB);
    relief.position.set(px + (idx === 0 ? -0.1 : 0.1), 1.9, 2.25);
    relief.castShadow = true;
    plazaBandera.add(relief);

    addAABB(colliders, pbX + px, pbZ, 3.6, 4.8, 14);
  });

  // Tall, slender, soaring white parabolic Arco Triunfal (exact photo silhouette!)
  const archPts: THREE.Vector3[] = [];
  const archSteps = 32;
  for (let i = 0; i <= archSteps; i++) {
    const t = (i / archSteps) * 2 - 1; // -1..1
    const ax = t * 6.8;
    const ay = 11.4 + (1 - t * t) * 14.2; // rises smoothly from piers (11.4m) up to 25.6m peak!
    archPts.push(new THREE.Vector3(ax, ay, 0));
  }
  const archCurve = new THREE.CatmullRomCurve3(archPts);
  const mainArch = new THREE.Mesh(new THREE.TubeGeometry(archCurve, 48, 0.92, 8, false), whiteArchMat);
  mainArch.scale.set(1, 1, 1.45);
  mainArch.castShadow = true;
  mainArch.receiveShadow = true;
  plazaBandera.add(mainArch);

  // Inner slender white bevel rib under the soaring parabolic arch
  const innerRib = new THREE.Mesh(new THREE.TubeGeometry(archCurve, 40, 0.56, 8, false), whiteArchMat);
  innerRib.scale.set(0.96, 0.98, 2.1);
  innerRib.position.y = -0.35;
  plazaBandera.add(innerRib);

  // Central heroic Bronze Sculpture on cylindrical stone pedestal (Tomb of the Unknown Soldier)
  const centerPed = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 2.1, 2.4, 16), travertineMat);
  centerPed.position.set(0, 1.6, 0);
  centerPed.castShadow = true;
  plazaBandera.add(centerPed);
  addCircle(colliders, pbX, pbZ, 2.3);

  const heroGroup = new THREE.Group();
  const hBase = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.1, 0.55, 12), bronzeMat);
  const hBody1 = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.48, 2.6, 10), bronzeMat);
  hBody1.position.set(-0.28, 1.6, 0);
  const hBody2 = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.42, 2.2, 10), bronzeMat);
  hBody2.position.set(0.32, 1.4, 0.15);
  const hHead1 = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 10), bronzeMat);
  hHead1.position.set(-0.28, 3.1, 0);
  const hHead2 = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 10), bronzeMat);
  hHead2.position.set(0.32, 2.75, 0.15);
  heroGroup.add(hBase, hBody1, hBody2, hHead1, hHead2);
  heroGroup.position.set(0, 2.95, 0);
  plazaBandera.add(heroGroup);

  // Giant Dominican Flag hanging from the TOP apex of the parabolic arch!
  const apexPole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 2.4, 10), silverPoleMat);
  apexPole.position.set(0, 24.4, 0);
  plazaBandera.add(apexPole);

  const flagGeo = new THREE.PlaneGeometry(7.2, 4.4, 22, 12);
  flagGeo.translate(3.6, 0, 0);
  const flagBasePos = new Float32Array(flagGeo.attributes.position.array);
  const flagMat = new THREE.MeshStandardMaterial({
    map: textures.dominicanFlag,
    roughness: 0.65,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const flagMesh = new THREE.Mesh(flagGeo, flagMat);
  flagMesh.position.set(0, 22.8, 0);
  flagMesh.castShadow = true;
  plazaBandera.add(flagMesh);

  // Ring of 8 tall silver flagpoles circling the Plaza de la Bandera esplanade!
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const fx = Math.cos(a) * 15.2;
    const fz = Math.sin(a) * 15.2;
    const fPole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 10.6, 8), silverPoleMat);
    fPole.position.set(fx, 5.5, fz);
    plazaBandera.add(fPole);
    addCircle(colliders, pbX + fx, pbZ + fz, 0.35);

    const sfGeo = new THREE.PlaneGeometry(3.2, 2.0, 10, 6);
    sfGeo.translate(1.6, 0, 0);
    const sfBase = new Float32Array(sfGeo.attributes.position.array);
    const sfMesh = new THREE.Mesh(sfGeo, flagMat);
    sfMesh.position.set(fx, 9.6, fz);
    plazaBandera.add(sfMesh);
    smallFlags.push({ mesh: sfMesh, basePos: sfBase, phase: i * 0.9 });
  }
  const fountainSprays: THREE.Mesh[] = [];
  group.add(plazaBandera);

  // 5. EL MALECÓN Y OBELISCO MACHO — Fiel a las fotos con murales coloridos y paseo blanco!
  const obeliskGroup = new THREE.Group();
  const obX = 45;
  const obZ = 134;
  const obY = getTerrainHeight(obX, obZ);
  obeliskGroup.position.set(obX, obY, obZ);

  // Yellow & white raised curbed traffic island ring around Obelisco Macho (exact photo detail!)
  const obCurb = new THREE.Mesh(
    new THREE.CylinderGeometry(6.8, 7.2, 0.55, 28),
    new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.65 })
  );
  obCurb.position.y = 0.28;
  obCurb.receiveShadow = true;
  obeliskGroup.add(obCurb);

  const obPlinth = new THREE.Mesh(
    new THREE.BoxGeometry(5.6, 1.4, 5.6),
    new THREE.MeshStandardMaterial({ color: '#9a3412', roughness: 0.68 })
  );
  obPlinth.position.y = 1.05;
  obeliskGroup.add(obPlinth);

  // Tall tapered 4-sided shaft wrapped in vivid Mirabal Sisters / butterflies mural!
  const muralMat = new THREE.MeshStandardMaterial({
    map: textures.obeliskMural,
    roughness: 0.42,
    metalness: 0.06,
  });
  const obShaftGeo = new THREE.CylinderGeometry(1.12, 2.02, 25.5, 4);
  obShaftGeo.rotateY(Math.PI / 4);
  const obShaft = new THREE.Mesh(obShaftGeo, muralMat);
  obShaft.position.y = 14.2;
  obShaft.castShadow = true;
  obeliskGroup.add(obShaft);

  // Clean white marble pyramid cap matching photos #5-#7
  const obCapGeo = new THREE.ConeGeometry(1.58, 3.2, 4);
  obCapGeo.rotateY(Math.PI / 4);
  const obCap = new THREE.Mesh(obCapGeo, new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.35 }));
  obCap.position.y = 28.55;
  obCap.castShadow = true;
  obeliskGroup.add(obCap);
  addAABB(colliders, obX, obZ, 6.2, 6.2, 29);

  const obLight = new THREE.PointLight('#fef3c7', 5.0, 38, 1.5);
  obLight.position.set(0, 6.0, 5.2);
  obeliskGroup.add(obLight);
  group.add(obeliskGroup);

  // White coastal pedestrian promenade & reef boulders along El Malecón
  const promenade = new THREE.Mesh(
    new THREE.BoxGeometry(168, 0.5, 7.6),
    new THREE.MeshStandardMaterial({ color: '#f1f5f9', map: textures.marble, roughness: 0.68 })
  );
  promenade.position.set(52, 0.25, 134.8);
  promenade.receiveShadow = true;
  group.add(promenade);

  const rockMat = new THREE.MeshStandardMaterial({ color: '#57534e', roughness: 0.92 });
  for (let x = -22; x <= 128; x += 9.5) {
    const r = new THREE.Mesh(new THREE.DodecahedronGeometry(1.4 + Math.random() * 1.1, 0), rockMat);
    r.position.set(x + Math.random() * 3, -0.45 + Math.random() * 0.4, 141.5 + Math.random() * 3.5);
    r.scale.set(1.2, 0.72, 1.1);
    r.rotation.set(Math.random(), Math.random(), Math.random());
    group.add(r);
  }

  // 6. Puente sobre el Río Haina — Fiel a las fotos reales (concreto desgastado, baranda beige y tubería blanca!)
  const bridgeGroup = new THREE.Group();
  const hainaConcMat = new THREE.MeshStandardMaterial({
    map: textures.weatheredConcrete,
    color: '#d4d0c6',
    roughness: 0.88,
    metalness: 0.04,
  });
  const railBeigeMat = new THREE.MeshStandardMaterial({
    color: '#c9b489',
    roughness: 0.62,
    metalness: 0.35,
  });
  const whitePipeMat = new THREE.MeshStandardMaterial({
    color: '#f1f5f9',
    roughness: 0.35,
    metalness: 0.15,
  });

  // Calm olive-green Río Haina river channel tint strip under the bridge
  const riverTint = new THREE.Mesh(
    new THREE.PlaneGeometry(52, 210),
    new THREE.MeshPhysicalMaterial({
      color: '#4e5b3c',
      roughness: 0.14,
      metalness: 0.12,
      clearcoat: 1.0,
      envMapIntensity: 1.25,
    })
  );
  riverTint.rotation.x = -Math.PI / 2;
  riverTint.position.set(-54, -0.72, 72);
  bridgeGroup.add(riverTint);

  const deckSegs = 10;
  const xStart = -82;
  const xEnd = -26;
  const bSpan = xEnd - xStart;
  for (let i = 0; i < deckSegs; i++) {
    const tm = (i + 0.5) / deckSegs;
    const xm = xStart + tm * bSpan;
    const norm = Math.abs(xm + 54) / 30;
    const archY = Math.max(0.15, (1 - norm * norm) * 2.1); // subtle flat concrete highway profile!
    const segLen = bSpan / deckSegs + 0.35;

    // Main concrete girder deck
    const deck = new THREE.Mesh(new THREE.BoxGeometry(segLen, 1.35, 16.4), hainaConcMat);
    deck.position.set(xm, archY - 0.55, 72);
    deck.receiveShadow = true;
    deck.castShadow = true;
    bridgeGroup.add(deck);

    // Asphalt highway top surface
    const roadTop = new THREE.Mesh(new THREE.BoxGeometry(segLen, 0.18, 13.8), roadMat);
    roadTop.position.set(xm, archY + 0.2, 72);
    roadTop.receiveShadow = true;
    bridgeGroup.add(roadTop);

    // Center concrete Jersey divider barrier (from aerial photo #15)
    const jersey = new THREE.Mesh(new THREE.BoxGeometry(segLen, 0.72, 0.55), hainaConcMat);
    jersey.position.set(xm, archY + 0.55, 72);
    bridgeGroup.add(jersey);

    // Raised concrete pedestrian sidewalks + pale tan/beige tubular metal guardrails!
    [-7.6, 7.6].forEach((rz) => {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(segLen, 0.36, 1.25), hainaConcMat);
      curb.position.set(xm, archY + 0.32, 72 + rz * 0.96);
      bridgeGroup.add(curb);

      const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.12, 0.18), railBeigeMat);
      post.position.set(xm, archY + 0.88, 72 + rz);
      bridgeGroup.add(post);

      [0.72, 1.04, 1.34].forEach((ry) => {
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, segLen, 8), railBeigeMat);
        bar.rotation.z = Math.PI / 2;
        bar.position.set(xm, archY + ry, 72 + rz);
        bridgeGroup.add(bar);
      });
    });
  }

  // Iconic large WHITE industrial utility pipeline running across south side (photo #16!)
  const bigPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, bSpan + 6, 16), whitePipeMat);
  bigPipe.rotation.z = Math.PI / 2;
  bigPipe.position.set(-54, 1.85, 72 + 8.65);
  bigPipe.castShadow = true;
  bridgeGroup.add(bigPipe);

  // Thick weathered rectangular concrete river piers supporting the bridge!
  [-72, -60, -48, -36].forEach((px) => {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(2.4, 6.2, 16.6), hainaConcMat);
    pier.position.set(px, -1.8, 72);
    pier.castShadow = true;
    bridgeGroup.add(pier);
  });

  // Solid side guardrails so cars bounce off instead of falling into the river!
  addAABB(colliders, -54, 72 - 7.6, 56, 0.9, 5);
  addAABB(colliders, -54, 72 + 7.6, 56, 0.9, 5);

  // Dense lush tropical riverbank vegetation & trees on both sides of Río Haina!
  const bushMat = new THREE.MeshStandardMaterial({ color: '#2d5a27', roughness: 0.9 });
  const bushDarkMat = new THREE.MeshStandardMaterial({ color: '#1e421c', roughness: 0.92 });
  for (let i = 0; i < 24; i++) {
    const side = i % 2 === 0 ? -79 : -29;
    const zOff = (i - 12) * 8.5;
    if (Math.abs(zOff) < 11) continue; // keep highway clear
    const bx = side + (Math.random() - 0.5) * 8;
    const bz = 72 + zOff;
    const r = 2.6 + Math.random() * 2.4;
    const bush = new THREE.Mesh(
      new THREE.DodecahedronGeometry(r, 1),
      i % 3 === 0 ? bushDarkMat : bushMat
    );
    bush.position.set(bx, r * 0.45, bz);
    bush.scale.set(1.25, 0.85, 1.15);
    bush.castShadow = true;
    bridgeGroup.add(bush);
    addCircle(colliders, bx, bz, r * 0.65);
  }
  group.add(bridgeGroup);

  // 7. Elevado de la 27 de Febrero (Ground pillars + Elevated deck barriers!)
  const elevGroup = new THREE.Group();
  const concMat = new THREE.MeshStandardMaterial({ color: '#b4b8bf', map: textures.concreteWall, roughness: 0.8 });
  const rampWLen = ELEVADO_27.rampWestEnd - ELEVADO_27.rampWestStart;
  const rampWSlope = Math.atan2(ELEVADO_27.deckY, rampWLen);
  const rampW = new THREE.Mesh(new THREE.BoxGeometry(Math.hypot(rampWLen, ELEVADO_27.deckY) + 1, 0.55, ELEVADO_27.width), roadMat);
  rampW.position.set((ELEVADO_27.rampWestStart + ELEVADO_27.rampWestEnd) / 2, ELEVADO_27.deckY / 2 - 0.1, ELEVADO_27.z);
  rampW.rotation.z = rampWSlope;
  rampW.castShadow = true;
  rampW.receiveShadow = true;
  elevGroup.add(rampW);

  const flatLen = ELEVADO_27.flatEnd - ELEVADO_27.rampWestEnd;
  const flatDeck = new THREE.Mesh(new THREE.BoxGeometry(flatLen + 0.5, 0.65, ELEVADO_27.width), roadMat);
  flatDeck.position.set((ELEVADO_27.rampWestEnd + ELEVADO_27.flatEnd) / 2, ELEVADO_27.deckY - 0.2, ELEVADO_27.z);
  flatDeck.castShadow = true;
  flatDeck.receiveShadow = true;
  elevGroup.add(flatDeck);

  [-ELEVADO_27.width / 2 + 0.25, ELEVADO_27.width / 2 - 0.25].forEach((bz) => {
    const barrier = new THREE.Mesh(new THREE.BoxGeometry(flatLen, 0.9, 0.45), concMat);
    barrier.position.set((ELEVADO_27.rampWestEnd + ELEVADO_27.flatEnd) / 2, ELEVADO_27.deckY + 0.3, ELEVADO_27.z + bz);
    elevGroup.add(barrier);
    addAABB(
      colliders,
      (ELEVADO_27.rampWestEnd + ELEVADO_27.flatEnd) / 2,
      ELEVADO_27.z + bz,
      flatLen,
      0.8,
      2,
      0,
      ELEVADO_27.deckY - 1.5,
      ELEVADO_27.deckY + 4
    );
  });

  const rampELen = ELEVADO_27.rampEastEnd - ELEVADO_27.flatEnd;
  const rampE = new THREE.Mesh(new THREE.BoxGeometry(Math.hypot(rampELen, ELEVADO_27.deckY) + 1, 0.55, ELEVADO_27.width), roadMat);
  rampE.position.set((ELEVADO_27.flatEnd + ELEVADO_27.rampEastEnd) / 2, ELEVADO_27.deckY / 2 - 0.1, ELEVADO_27.z);
  rampE.rotation.z = -rampWSlope;
  rampE.castShadow = true;
  rampE.receiveShadow = true;
  elevGroup.add(rampE);

  for (let px = ELEVADO_27.rampWestEnd + 2; px <= ELEVADO_27.flatEnd - 2; px += 18) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.3, ELEVADO_27.deckY, 14), concMat);
    pillar.position.set(px, ELEVADO_27.deckY / 2 - 0.2, ELEVADO_27.z);
    pillar.castShadow = true;
    elevGroup.add(pillar);
    addCircle(colliders, px, ELEVADO_27.z, 1.35, -2, ELEVADO_27.deckY - 1.2);
  }
  group.add(elevGroup);

  // 8. REGION 1: BAJOS DE HAINA
  const steelMat = new THREE.MeshStandardMaterial({
    color: '#334155',
    roughness: 0.36,
    metalness: 0.86,
    envMapIntensity: 1.3,
  });
  const hainaGroup = new THREE.Group();
  makeBarrioHouse(hainaGroup, colliders, -148, 48, 16, 5.8, 12, '#22c55e', textures, 0, true);
  addSignBoard(hainaGroup, textures.signColmadon, -148, 5.0, 54.4, 9.6, 3.2, 0);
  makeBarrioHouse(hainaGroup, colliders, -168, 48, 12, 4.8, 10, '#fef9c3', textures, 0, true);
  addSignBoard(hainaGroup, textures.signBanca, -168, 4.5, 53.4, 8.2, 2.8, 0);
  makeBarrioHouse(hainaGroup, colliders, -125, 44, 20, 5.4, 11, '#7f1d1d', textures, 0, true);
  addSignBoard(hainaGroup, textures.signTaller, -125, 5.8, 49.9, 12, 3.4, 0);
  makeBarrioHouse(hainaGroup, colliders, -102, 48, 14, 6.8, 11, '#f97316', textures, 0, true);
  makeBarrioHouse(hainaGroup, colliders, -158, 92, 16, 6.2, 12, '#38bdf8', textures, Math.PI, true);
  makeBarrioHouse(hainaGroup, colliders, -106, 92, 14, 5.5, 11, '#facc15', textures, Math.PI, true);

  // Cancha de Básquet
  const court = new THREE.Mesh(
    new THREE.BoxGeometry(24, 0.22, 13),
    new THREE.MeshStandardMaterial({ map: textures.basketballCourt, roughness: 0.72 })
  );
  court.position.set(-130, 0.14, 96);
  court.receiveShadow = true;
  hainaGroup.add(court);
  [-11.2, 11.2].forEach((hx) => {
    const poleB = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 4.2, 8), steelMat);
    poleB.position.set(-130 + hx, 2.1, 96);
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.5, 2.2), new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.4 }));
    board.position.set(-130 + hx - Math.sign(hx) * 0.4, 3.8, 96);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.04, 6, 14), new THREE.MeshStandardMaterial({ color: '#ea580c', roughness: 0.35 }));
    rim.rotation.x = Math.PI / 2;
    rim.position.set(-130 + hx - Math.sign(hx) * 0.85, 3.35, 96);
    hainaGroup.add(poleB, board, rim);
    addCircle(colliders, -130 + hx, 96, 0.35);
  });

  // Cargo ship & container stacks + crane legs
  const ship = new THREE.Group();
  ship.position.set(-132, 0.1, 152);
  const hull = new THREE.Mesh(
    new THREE.BoxGeometry(44, 5.5, 11),
    new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.55, metalness: 0.42 })
  );
  hull.position.y = 1.6;
  hull.castShadow = true;
  ship.add(hull);
  const waterline = new THREE.Mesh(
    new THREE.BoxGeometry(44.2, 1.8, 11.2),
    new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: 0.65 })
  );
  waterline.position.y = -0.3;
  ship.add(waterline);
  const shipBridge = new THREE.Mesh(
    new THREE.BoxGeometry(7.5, 9.5, 9.6),
    new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.45 })
  );
  shipBridge.position.set(-15, 8.8, 0);
  shipBridge.castShadow = true;
  ship.add(shipBridge);
  const containerColors = ['#dc2626', '#1d4ed8', '#eab308', '#15803d', '#ea580c'];
  for (let r = 0; r < 2; r++) {
    for (let k = 0; k < 4; k++) {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(7.2, 2.5, 8.4),
        new THREE.MeshStandardMaterial({ color: containerColors[(r + k) % containerColors.length], map: textures.zincRoof, roughness: 0.55, metalness: 0.5 })
      );
      box.position.set(-4 + k * 7.6, 5.6 + r * 2.6, 0);
      ship.add(box);
    }
  }
  hainaGroup.add(ship);
  addAABB(colliders, -132, 152, 44, 11.5, 10);

  // Port container stacks on dock
  const portStack1 = new THREE.Mesh(new THREE.BoxGeometry(24, 5.4, 8), new THREE.MeshStandardMaterial({ color: '#b91c1c', map: textures.zincRoof, roughness: 0.55, metalness: 0.5 }));
  portStack1.position.set(-168, 2.7, 126);
  portStack1.castShadow = true;
  hainaGroup.add(portStack1);
  addAABB(colliders, -168, 126, 24.4, 8.4, 5.5);

  const portStack2 = new THREE.Mesh(new THREE.BoxGeometry(19, 5.4, 8), new THREE.MeshStandardMaterial({ color: '#1d4ed8', map: textures.zincRoof, roughness: 0.55, metalness: 0.5 }));
  portStack2.position.set(-135, 2.7, 128);
  portStack2.castShadow = true;
  hainaGroup.add(portStack2);
  addAABB(colliders, -135, 128, 19.4, 8.4, 5.5);

  const craneMat = new THREE.MeshPhysicalMaterial({ color: '#075985', roughness: 0.28, metalness: 0.82, clearcoat: 0.65 });
  const cLeg1 = new THREE.Mesh(new THREE.BoxGeometry(1.4, 24, 1.4), craneMat);
  cLeg1.position.set(-140, 12, 136);
  const cLeg2 = cLeg1.clone();
  cLeg2.position.set(-126, 12, 136);
  const cBoom = new THREE.Mesh(new THREE.BoxGeometry(26, 1.6, 2.4), craneMat);
  cBoom.position.set(-133, 24, 144);
  cBoom.rotation.y = Math.PI / 2;
  hainaGroup.add(cLeg1, cLeg2, cBoom);
  addAABB(colliders, -140, 136, 1.6, 1.6, 24);
  addAABB(colliders, -126, 136, 1.6, 1.6, 24);
  group.add(hainaGroup);

  // 9. REGION 2: SANTO DOMINGO
  const sdGroup = new THREE.Group();
  makeBarrioHouse(sdGroup, colliders, 16, 111, 18, 9.5, 11, '#e07a5f', textures, Math.PI, false, true);
  makeBarrioHouse(sdGroup, colliders, 72, 111, 16, 11.5, 11, '#f2cc8f', textures, Math.PI, false, true);
  makeBarrioHouse(sdGroup, colliders, 4, 4, 15, 8.8, 12, '#f4a261', textures, 0, false, true);
  makeBarrioHouse(sdGroup, colliders, 74, 6, 16, 9.6, 12, '#3d5a80', textures, 0, false, true);
  makeBarrioHouse(sdGroup, colliders, 96, 6, 14, 7.6, 11, '#e76f51', textures, 0, false, true);

  makeBarrioHouse(sdGroup, colliders, 90, 96, 18, 8.4, 14, '#0f172a', textures, Math.PI, false);
  addSignBoard(sdGroup, textures.signRadio, 90, 7.2, 88.6, 12.6, 3.8, Math.PI);
  const towerPole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.45, 18, 6), steelMat);
  towerPole.position.set(94, 17, 98);
  sdGroup.add(towerPole);

  // La 42 Stage + Speakers
  const stage = new THREE.Mesh(new THREE.BoxGeometry(16, 1.35, 8), new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.72 }));
  stage.position.set(24, 0.68, 6);
  stage.receiveShadow = true;
  stage.castShadow = true;
  sdGroup.add(stage);
  addAABB(colliders, 24, 6, 16.5, 8.5, 4);

  [-6.8, 6.8].forEach((sx) => {
    const stack = new THREE.Mesh(new THREE.BoxGeometry(2.6, 5.2, 2.2), new THREE.MeshStandardMaterial({ color: '#09090b', roughness: 0.62 }));
    stack.position.set(24 + sx, 3.2, 5.2);
    stack.castShadow = true;
    sdGroup.add(stack);

    [1.8, 3.2, 4.6].forEach((sy) => {
      const cone = new THREE.Mesh(
        new THREE.CylinderGeometry(0.68, 0.56, 0.2, 16),
        new THREE.MeshStandardMaterial({ color: '#facc15', emissive: '#ca8a04', emissiveIntensity: 1.4, toneMapped: false })
      );
      cone.rotation.x = Math.PI / 2;
      cone.position.set(24 + sx, sy, 6.38);
      sdGroup.add(cone);
    });
  });
  addSignBoard(sdGroup, textures.signLa42, 24, 6.8, 2.5, 15.6, 4.2, 0);

  // El Malecón Seawall (SOLID so zero driving straight into the ocean!)
  const seawall = new THREE.Mesh(
    new THREE.BoxGeometry(168, 1.35, 2.2),
    new THREE.MeshStandardMaterial({ color: '#d1d5db', map: textures.concreteWall, roughness: 0.85 })
  );
  seawall.position.set(52, 0.55, 138);
  seawall.receiveShadow = true;
  sdGroup.add(seawall);
  addAABB(colliders, 52, 138, 168, 2.6, 3);
  group.add(sdGroup);

  // 10. REGION 3: SANTIAGO — El Monumento a los Héroes de la Restauración (Fiel a las fotos reales!)
  const stGroup = new THREE.Group();
  const monX = -5;
  const monZ = -148;
  const monGround = getTerrainHeight(monX, monZ);
  const marbleMat = new THREE.MeshStandardMaterial({
    map: textures.marble,
    bumpMap: textures.marbleBump,
    bumpScale: 0.06,
    color: '#f5f0e6',
    roughness: 0.42,
    metalness: 0.05,
  });
  const baseGrayMat = new THREE.MeshStandardMaterial({
    map: textures.concreteWall,
    color: '#cfd4d8',
    roughness: 0.72,
    metalness: 0.06,
  });
  const shaftSpiralMat = new THREE.MeshStandardMaterial({
    map: textures.monumentoShaft,
    color: '#f4efe4',
    roughness: 0.44,
    metalness: 0.04,
  });
  const goldMat = new THREE.MeshPhysicalMaterial({
    color: '#c99738',
    roughness: 0.24,
    metalness: 0.94,
    clearcoat: 0.55,
  });
  const ironDoorMat = new THREE.MeshStandardMaterial({ color: '#1c1f24', roughness: 0.55, metalness: 0.65 });

  const monument = new THREE.Group();
  monument.position.set(monX, monGround - 0.5, monZ);

  // Broad manicured green hill stepped terrace & 4 grand staircases!
  const plazaTerrace = new THREE.Mesh(new THREE.BoxGeometry(36, 1.4, 36), marbleMat);
  plazaTerrace.position.y = 0.7;
  plazaTerrace.receiveShadow = true;
  monument.add(plazaTerrace);

  for (let s = 0; s < 5; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(16, 0.34, 4.4 - s * 0.65), marbleMat);
    step.position.set(0, s * 0.28 + 0.15, 19.6 - s * 0.55);
    step.receiveShadow = true;
    monument.add(step);
  }

  // LEVEL 1: Rusticated gray/white stone base with dark arched iron doors (photos #10 & #13!)
  const level1 = new THREE.Mesh(new THREE.BoxGeometry(16.2, 6.2, 16.2), baseGrayMat);
  level1.position.y = 4.4;
  level1.castShadow = true;
  level1.receiveShadow = true;
  monument.add(level1);

  // Double arched wrought-iron entrance gates on all 4 facades
  [0, Math.PI / 2, Math.PI, -Math.PI / 2].forEach((rot) => {
    const face = new THREE.Group();
    face.rotation.y = rot;
    [-3.1, 3.1].forEach((dx) => {
      const gate = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.8, 0.35), ironDoorMat);
      gate.position.set(dx, 3.4, 8.05);
      const arch = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 0.36, 12, 1, false, 0, Math.PI), ironDoorMat);
      arch.rotation.x = Math.PI / 2;
      arch.rotation.z = Math.PI / 2;
      arch.position.set(dx, 5.25, 8.05);
      face.add(gate, arch);
    });
    monument.add(face);
  });

  // LEVEL 2: Cream neoclassical colonnade gallery + dark multi-pane windows + golden crest!
  const level2Core = new THREE.Mesh(new THREE.BoxGeometry(12.2, 7.6, 12.2), marbleMat);
  level2Core.position.y = 11.2;
  level2Core.castShadow = true;
  monument.add(level2Core);

  // Fluted neoclassical corner piers & columns surrounding Level 2 on all 4 sides
  [0, Math.PI / 2, Math.PI, -Math.PI / 2].forEach((rot) => {
    const face = new THREE.Group();
    face.rotation.y = rot;
    [-6.6, -2.2, 2.2, 6.6].forEach((cx) => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.56, 7.5, 12), marbleMat);
      col.position.set(cx, 11.2, 6.9);
      col.castShadow = true;
      face.add(col);
    });
    // Recessed dark multi-pane windows between columns
    [-4.4, 0, 4.4].forEach((wx) => {
      const win = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.4, 0.25), ironDoorMat);
      win.position.set(wx, 11.4, 6.08);
      face.add(win);
      const winLow = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.8, 0.25), ironDoorMat);
      winLow.position.set(wx, 8.8, 6.08);
      face.add(winLow);
    });
    monument.add(face);
  });

  // Neoclassical entablature cornice + stepped pediment + Dominican crest plaque!
  const cornice2 = new THREE.Mesh(new THREE.BoxGeometry(16.6, 1.35, 16.6), marbleMat);
  cornice2.position.y = 15.5;
  cornice2.castShadow = true;
  monument.add(cornice2);

  const attic = new THREE.Mesh(new THREE.BoxGeometry(10.8, 2.8, 10.8), marbleMat);
  attic.position.y = 17.5;
  monument.add(attic);

  const crest = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.35, 16), goldMat);
  crest.rotation.x = Math.PI / 2;
  crest.position.set(0, 17.6, 5.5);
  monument.add(crest);

  // Tall spiral-fluted cylindrical marble tower shaft (exact photo texture!)
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(2.65, 3.35, 25.5, 28), shaftSpiralMat);
  shaft.position.y = 31.2;
  shaft.castShadow = true;
  monument.add(shaft);

  // Upper observation balcony ring + lamp sconces + ribbed dome
  const balcony = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.1, 1.8, 24), marbleMat);
  balcony.position.y = 44.2;
  monument.add(balcony);

  const dome = new THREE.Mesh(new THREE.SphereGeometry(2.85, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2), marbleMat);
  dome.position.y = 45.0;
  monument.add(dome);

  // Iconic crowning bronze Peace statue ("El Ángel de la Paz") with raised arms!
  const topStatue = new THREE.Group();
  const sBody = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.44, 2.8, 10), goldMat);
  const sHead = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 10), goldMat);
  sHead.position.y = 1.65;
  const sArms = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.24, 0.24), goldMat);
  sArms.position.y = 1.15;
  sArms.rotation.z = 0.22;
  topStatue.add(sBody, sHead, sArms);
  topStatue.position.y = 49.0;
  monument.add(topStatue);

  // Solid base collider for Monumento
  addAABB(colliders, monX, monZ, 16.5, 16.5, 50);

  // Bronze heroic statues on stone pedestals at front steps & corners (photos #10/#11!)
  [
    [-8.5, 10.5],
    [8.5, 10.5],
    [0, 13.8],
  ].forEach(([sx, sz]) => {
    const pStone = new THREE.Mesh(new THREE.BoxGeometry(1.7, 2.4, 1.7), baseGrayMat);
    pStone.position.set(sx, 2.1, sz);
    const stat = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 2.8, 10), bronzeMat);
    stat.position.set(sx, 4.7, sz);
    monument.add(pStone, stat);
    addAABB(colliders, monX + sx, monZ + sz, 2.0, 2.0, 6);
  });

  // 3 tall silver flagpoles on the green hill lawn in front (photo #9!)
  [-4.2, 0, 4.2].forEach((fx, idx) => {
    const fp = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 16.5, 8), silverPoleMat);
    fp.position.set(fx + 14.5, 7.6, 15.5);
    monument.add(fp);
    addCircle(colliders, monX + fx + 14.5, monZ + 15.5, 0.35);

    const mfGeo = new THREE.PlaneGeometry(3.6, 2.2, 10, 6);
    mfGeo.translate(1.8, 0, 0);
    const mfBase = new Float32Array(mfGeo.attributes.position.array);
    const mfMat = idx === 1 ? flagMat : new THREE.MeshStandardMaterial({ color: '#f8fafc', side: THREE.DoubleSide, roughness: 0.65 });
    const mfMesh = new THREE.Mesh(mfGeo, mfMat);
    mfMesh.position.set(fx + 14.5, 14.8, 15.5);
    monument.add(mfMesh);
    smallFlags.push({ mesh: mfMesh, basePos: mfBase, phase: idx * 1.4 });
  });

  addSignBoard(stGroup, textures.signMonumento, monX, monGround + 4.8, monZ + 8.4, 11.5, 2.8, 0);
  stGroup.add(monument);

  makeBarrioHouse(stGroup, colliders, -46, -92, 18, 8.2, 13, '#fef3c7', textures, 0, false);
  makeBarrioHouse(stGroup, colliders, 32, -90, 20, 9.4, 14, '#e2e8f0', textures, 0, false);
  makeBarrioHouse(stGroup, colliders, -52, -128, 18, 7.6, 14, '#fde68a', textures, Math.PI / 2, false);
  group.add(stGroup);

  // 11. REGION 4: PUNTA CANA / LA ROMANA
  const pcGroup = new THREE.Group();
  const resortMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', map: textures.concreteWall, roughness: 0.42 });
  const terracottaMat = new THREE.MeshStandardMaterial({ color: '#c2410c', roughness: 0.68 });

  const makeResort = (rx: number, rz: number, rw: number, rh: number) => {
    const r = new THREE.Group();
    r.position.set(rx, getTerrainHeight(rx, rz), rz);
    const body = new THREE.Mesh(new THREE.BoxGeometry(rw, rh, 14), resortMat);
    body.position.y = rh / 2;
    body.castShadow = true;
    r.add(body);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(rw * 0.65, 3.8, 4), terracottaMat);
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1, 1, 0.62);
    roof.position.y = rh + 1.8;
    r.add(roof);
    for (let f = 1; f < 3; f++) {
      const bal = new THREE.Mesh(new THREE.BoxGeometry(rw - 1.5, 0.45, 14.8), new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.25 }));
      bal.position.y = f * 3.8;
      r.add(bal);
    }
    pcGroup.add(r);
    addAABB(colliders, rx, rz, rw + 0.5, 14.5, rh);
  };
  makeResort(204, 8, 24, 12);
  makeResort(222, -48, 22, 11);
  makeResort(184, 92, 20, 10);
  addSignBoard(pcGroup, textures.signResort, 204, 8.8, 15.6, 13.5, 3.8, 0);

  const pool = new THREE.Mesh(
    new THREE.BoxGeometry(16, 0.35, 10),
    new THREE.MeshPhysicalMaterial({ color: '#22d3ee', emissive: '#06b6d4', emissiveIntensity: 0.45, roughness: 0.08, clearcoat: 1 })
  );
  pool.position.set(222, 0.18, 26);
  pcGroup.add(pool);

  const umbColors = ['#f97316', '#0ea5e9', '#facc15', '#ec4899'];
  for (let i = 0; i < 8; i++) {
    const ux = 236 + (i % 2) * 8;
    const uz = -24 + i * 14;
    const uPole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 3.2, 6), new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.8 }));
    uPole.position.set(ux, 1.5, uz);
    const uTop = new THREE.Mesh(new THREE.ConeGeometry(2.6, 1.1, 8), new THREE.MeshStandardMaterial({ color: umbColors[i % umbColors.length], roughness: 0.65 }));
    uTop.position.set(ux, 3.1, uz);
    pcGroup.add(uPole, uTop);
    addCircle(colliders, ux, uz, 0.28);
  }
  group.add(pcGroup);

  // 12. DESTINOS EMBLEMÁTICOS ADICIONALES DE REPÚBLICA DOMINICANA
  // Puerto de Haina: señal vial verde junto al complejo portuario y sus grúas azules.
  const highwaySign = new THREE.Group();
  const signPoleMat = new THREE.MeshStandardMaterial({ color: '#64748b', metalness: 0.72, roughness: 0.34 });
  [-2.7, 2.7].forEach((offset) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 5.5, 8), signPoleMat);
    pole.position.set(-190 + offset, 2.75, 77);
    highwaySign.add(pole);
    addCircle(colliders, -190 + offset, 77, 0.28);
  });
  addLandmarkLabel(highwaySign, ['Haina  ↑', 'San Cristóbal  →'], -190, 5.0, 77, 11.5, 2.7, '#86efac', Math.PI / 2);
  group.add(highwaySign);

  // Zona Colonial: fortaleza de piedra, torres, cañones y bandera dominicana.
  const colonialGroup = new THREE.Group();
  const colonialStone = new THREE.MeshStandardMaterial({ map: textures.colonialBrick, normalMap: textures.colonialBump, color: '#a8957c', roughness: 0.88 });
  const colonialDark = new THREE.MeshStandardMaterial({ color: '#292524', roughness: 0.72, metalness: 0.25 });
  const fortX = 88;
  const fortZ = 38;
  const fortY = getTerrainHeight(fortX, fortZ);
  const fort = new THREE.Mesh(new THREE.BoxGeometry(19, 5.4, 12), colonialStone);
  fort.position.set(fortX, fortY + 2.7, fortZ);
  fort.castShadow = true;
  fort.receiveShadow = true;
  colonialGroup.add(fort);
  [-8.4, 8.4].forEach((fx) => {
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.35, 7.2, 12), colonialStone);
    tower.position.set(fortX + fx, fortY + 3.6, fortZ);
    tower.castShadow = true;
    colonialGroup.add(tower);
    addCircle(colliders, fortX + fx, fortZ, 2.15);
  });
  const gate = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3.5, 0.5), colonialDark);
  gate.position.set(fortX, fortY + 1.8, fortZ - 6.1);
  colonialGroup.add(gate);
  [-4.5, 4.5].forEach((cx) => {
    const cannon = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 2.6, 10), colonialDark);
    cannon.rotation.x = Math.PI / 2;
    cannon.position.set(fortX + cx, fortY + 1.25, fortZ - 7.0);
    cannon.castShadow = true;
    colonialGroup.add(cannon);
  });
  const fortPole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 8.5, 8), silverPoleMat);
  fortPole.position.set(fortX, fortY + 9.0, fortZ);
  colonialGroup.add(fortPole);
  const fortFlagGeo = new THREE.PlaneGeometry(3.8, 2.2, 8, 4);
  const fortFlag = new THREE.Mesh(fortFlagGeo, flagMat);
  fortFlag.position.set(fortX + 1.9, fortY + 11.6, fortZ);
  colonialGroup.add(fortFlag);
  addLandmarkLabel(colonialGroup, ['ZONA', 'COLONIAL'], fortX, fortY + 7.5, fortZ - 6.5, 10.5, 2.8, '#fbbf24');
  addAABB(colliders, fortX, fortZ, 19.5, 12.5, 6.2);
  group.add(colonialGroup);

  // Estadio Quisqueya: graderías circulares y cubierta monumental.
  const stadiumGroup = new THREE.Group();
  const stadiumX = 92;
  const stadiumZ = -22;
  const stadiumY = getTerrainHeight(stadiumX, stadiumZ);
  const stadiumMat = new THREE.MeshStandardMaterial({ color: '#d6d3d1', roughness: 0.74, metalness: 0.08 });
  const stadium = new THREE.Mesh(new THREE.CylinderGeometry(13, 15, 6.5, 32), stadiumMat);
  stadium.position.set(stadiumX, stadiumY + 3.25, stadiumZ);
  stadium.castShadow = true;
  stadiumGroup.add(stadium);
  const stadiumRoof = new THREE.Mesh(new THREE.CylinderGeometry(15.8, 14.2, 1.1, 32), new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.45, metalness: 0.12 }));
  stadiumRoof.position.set(stadiumX, stadiumY + 7.0, stadiumZ);
  stadiumGroup.add(stadiumRoof);
  const field = new THREE.Mesh(new THREE.CylinderGeometry(8.2, 8.2, 0.18, 32), new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.9 }));
  field.position.set(stadiumX, stadiumY + 6.05, stadiumZ);
  stadiumGroup.add(field);
  addLandmarkLabel(stadiumGroup, ['ESTADIO', 'QUISQUEYA'], stadiumX, stadiumY + 8.2, stadiumZ - 13.5, 12.5, 2.6, '#facc15');
  addAABB(colliders, stadiumX, stadiumZ, 27, 27, 7.5);
  group.add(stadiumGroup);

  // Puente Juan Bosch: tablero sobre el río con cables morados y dorados nocturnos.
  const boschGroup = new THREE.Group();
  const bridgeX = 84;
  const bridgeZ = 96;
  const bridgeY = getTerrainHeight(bridgeX, bridgeZ) + 2.0;
  const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(34, 0.7, 8), hainaConcMat);
  bridgeDeck.position.set(bridgeX, bridgeY, bridgeZ);
  bridgeDeck.castShadow = true;
  boschGroup.add(bridgeDeck);
  const cablePurple = new THREE.MeshStandardMaterial({ color: '#a855f7', emissive: '#7e22ce', emissiveIntensity: 3.5, toneMapped: false, metalness: 0.55, roughness: 0.2 });
  const cableGold = new THREE.MeshStandardMaterial({ color: '#facc15', emissive: '#eab308', emissiveIntensity: 3.2, toneMapped: false, metalness: 0.48, roughness: 0.22 });
  const pylonMat = new THREE.MeshPhysicalMaterial({ color: '#334155', metalness: 0.8, roughness: 0.25, clearcoat: 0.55 });
  const cableBetween = (a: THREE.Vector3, b: THREE.Vector3, material: THREE.Material) => {
    const delta = new THREE.Vector3().subVectors(b, a);
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, delta.length(), 6), material);
    cable.position.copy(a).add(b).multiplyScalar(0.5);
    cable.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
    boschGroup.add(cable);
  };
  [-10, 10].forEach((px) => {
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.9, 13, 0.9), pylonMat);
    pylon.position.set(bridgeX + px, bridgeY + 6.5, bridgeZ);
    pylon.castShadow = true;
    boschGroup.add(pylon);
    addCircle(colliders, bridgeX + px, bridgeZ, 0.7);
    for (let i = 0; i < 5; i++) {
      const endX = bridgeX + px + (px < 0 ? 1 : -1) * (i + 1) * 1.8;
      const endZ = bridgeZ + (i % 2 === 0 ? -3.0 : 3.0);
      cableBetween(new THREE.Vector3(bridgeX + px, bridgeY + 12.5 - i * 0.55, bridgeZ), new THREE.Vector3(endX, bridgeY + 0.6, endZ), i % 2 === 0 ? cablePurple : cableGold);
    }
  });
  addLandmarkLabel(boschGroup, ['PUENTE', 'JUAN BOSCH'], bridgeX, bridgeY + 15.0, bridgeZ, 12.5, 2.6, '#a855f7', 0, true);
  addAABB(colliders, bridgeX, bridgeZ - 4.3, 34, 0.7, 5);
  addAABB(colliders, bridgeX, bridgeZ + 4.3, 34, 0.7, 5);
  group.add(boschGroup);

  // Santiago: arco de entrada sobre la carretera hacia el Monumento.
  const santiagoGate = new THREE.Group();
  const gateX = -5;
  const gateZ = -118;
  const gateY = getTerrainHeight(gateX, gateZ);
  const gateStone = new THREE.MeshStandardMaterial({ color: '#d6c5ad', map: textures.concreteWall, roughness: 0.62 });
  [-10, 10].forEach((gx) => {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(2.2, 9.5, 2.2), gateStone);
    pillar.position.set(gateX + gx, gateY + 4.75, gateZ);
    pillar.castShadow = true;
    santiagoGate.add(pillar);
    addAABB(colliders, gateX + gx, gateZ, 2.6, 2.6, 10);
  });
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(22, 2.4, 2.2), gateStone);
  lintel.position.set(gateX, gateY + 9.2, gateZ);
  lintel.castShadow = true;
  santiagoGate.add(lintel);
  const gateCrest = new THREE.Mesh(new THREE.ConeGeometry(1.15, 2.1, 4), goldMat);
  gateCrest.position.set(gateX, gateY + 11.4, gateZ);
  santiagoGate.add(gateCrest);
  addLandmarkLabel(santiagoGate, ['SANTIAGO'], gateX, gateY + 9.2, gateZ - 1.25, 14.5, 1.55, '#facc15');
  group.add(santiagoGate);

  // Aeropuerto Las Américas: terminal, torre de control y pista iluminada.
  const airportGroup = new THREE.Group();
  const airportX = 226;
  const airportZ = -92;
  const airportY = getTerrainHeight(airportX, airportZ);
  const airportBody = new THREE.Mesh(new THREE.BoxGeometry(28, 5.2, 9), new THREE.MeshStandardMaterial({ color: '#e5e7eb', map: textures.concreteWall, roughness: 0.6 }));
  airportBody.position.set(airportX, airportY + 2.6, airportZ);
  airportBody.castShadow = true;
  airportGroup.add(airportBody);
  const airportGlassMat = new THREE.MeshPhysicalMaterial({ color: '#082f49', roughness: 0.08, metalness: 0.2, clearcoat: 1, transparent: true, opacity: 0.78 });
  const airportGlass = new THREE.Mesh(new THREE.BoxGeometry(24, 1.5, 0.2), airportGlassMat);
  airportGlass.position.set(airportX, airportY + 2.8, airportZ - 4.6);
  airportGroup.add(airportGlass);
  const airportTowerMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.5 });
  const controlTower = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.2, 13, 12), airportTowerMat);
  controlTower.position.set(airportX + 12, airportY + 6.5, airportZ + 1.5);
  airportGroup.add(controlTower);
  const runway = new THREE.Mesh(new THREE.BoxGeometry(36, 0.08, 5), new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.9 }));
  runway.position.set(airportX, airportY + 0.08, airportZ + 9);
  airportGroup.add(runway);
  addLandmarkLabel(airportGroup, ['AEROPUERTO', 'LAS AMÉRICAS'], airportX, airportY + 7.2, airportZ - 4.7, 16.5, 2.8, '#38bdf8');
  addAABB(colliders, airportX, airportZ, 28.5, 9.5, 6);
  group.add(airportGroup);

  // Punta Cana: playa turquesa y arco de entrada.
  const puntaGate = new THREE.Group();
  const puntaX = 232;
  const puntaZ = 14;
  const puntaY = getTerrainHeight(puntaX, puntaZ);
  const turquoise = new THREE.MeshPhysicalMaterial({ color: '#22d3ee', roughness: 0.08, metalness: 0.16, clearcoat: 1, emissive: '#0891b2', emissiveIntensity: 0.18 });
  const beachLagoon = new THREE.Mesh(new THREE.CylinderGeometry(11, 11, 0.16, 40), turquoise);
  beachLagoon.scale.z = 0.48;
  beachLagoon.position.set(puntaX, puntaY + 0.1, puntaZ + 9);
  puntaGate.add(beachLagoon);
  const beachSand = new THREE.Mesh(new THREE.CylinderGeometry(14, 14, 0.12, 40), new THREE.MeshStandardMaterial({ color: '#f5e6c4', roughness: 0.9 }));
  beachSand.scale.z = 0.48;
  beachSand.position.set(puntaX, puntaY + 0.04, puntaZ + 9);
  puntaGate.add(beachSand);
  addLandmarkLabel(puntaGate, ['PUNTA CANA'], puntaX, puntaY + 5.5, puntaZ, 15.5, 2.2, '#06b6d4');
  addAABB(colliders, puntaX, puntaZ, 16.5, 1.2, 6);
  group.add(puntaGate);

  // Boca Chica: letrero nocturno neón junto a la costa.
  const bocaGroup = new THREE.Group();
  const bocaX = 146;
  const bocaZ = 96;
  const bocaY = getTerrainHeight(bocaX, bocaZ);
  const bocaLight = new THREE.PointLight('#22d3ee', 7, 28, 2);
  bocaLight.position.set(bocaX, bocaY + 4.5, bocaZ);
  bocaGroup.add(bocaLight);
  addLandmarkLabel(bocaGroup, ['BOCA CHICA'], bocaX, bocaY + 4.5, bocaZ, 14.5, 2.8, '#06b6d4', 0, true);
  addCircle(colliders, bocaX - 5.5, bocaZ, 0.35);
  addCircle(colliders, bocaX + 5.5, bocaZ, 0.35);
  group.add(bocaGroup);

  // 13. REGION 5: SAMANÁ / EL SUR
  const samGroup = new THREE.Group();
  const mirX = -212;
  const mirZ = -64;
  const mirY = getTerrainHeight(mirX, mirZ);
  const deckWood = new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.78 });
  const platform = new THREE.Mesh(new THREE.BoxGeometry(16, 0.65, 12), deckWood);
  platform.position.set(mirX, mirY + 0.35, mirZ);
  platform.receiveShadow = true;
  platform.castShadow = true;
  samGroup.add(platform);
  const rail = new THREE.Mesh(new THREE.BoxGeometry(16, 1.1, 0.35), deckWood);
  rail.position.set(mirX, mirY + 1.15, mirZ - 5.8);
  samGroup.add(rail);
  addAABB(colliders, mirX, mirZ - 5.8, 16, 0.6, 2);
  group.add(samGroup);

  // 13. Instanced Royal Caribbean Palm Trees — EVERY TRUNK HAS SOLID CIRCLE COLLIDER!
  const palmPositions: Array<{ x: number; y: number; z: number; s: number; r: number }> = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.25;
    const px = pbX + Math.cos(a) * 34.5;
    const pz = pbZ + Math.sin(a) * 34.5;
    if (Math.abs(px - pbX) < 10 || Math.abs(pz - pbZ) < 10) continue;
    palmPositions.push({ x: px, y: getTerrainHeight(px, pz), z: pz, s: 1.08, r: a });
  }
  for (let x = -12; x <= 116; x += 14) {
    if (Math.abs(x - obX) < 10) continue;
    palmPositions.push({ x, y: getTerrainHeight(x, 134), z: 134, s: 0.9 + Math.random() * 0.35, r: Math.random() * Math.PI * 2 });
  }
  for (let z = -60; z <= 110; z += 15) {
    const px = 228 + Math.sin(z) * 5;
    palmPositions.push({ x: px, y: getTerrainHeight(px, z), z, s: 0.95 + Math.random() * 0.4, r: Math.random() * Math.PI * 2 });
  }
  for (let i = 0; i < 55; i++) {
    const x = (Math.random() - 0.5) * 440;
    const z = (Math.random() - 0.5) * 300;
    if (isOceanAt(x, z)) continue;
    const h = getTerrainHeight(x, z);
    if (h < 0.1) continue;
    if (Math.hypot(x - pbX, z - pbZ) < 36) continue;
    if (Math.abs(z - 72) < 12 || Math.abs(z - 126) < 12 || Math.abs(x - 45) < 12 || Math.abs(z + 108) < 12) continue;
    palmPositions.push({ x, y: h, z, s: 0.8 + Math.random() * 0.65, r: Math.random() * Math.PI * 2 });
  }

  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.34, 9.2, 8);
  trunkGeo.translate(0, 4.6, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#785a3c', roughness: 0.92 });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, palmPositions.length);
  trunks.castShadow = true;

  const frondCountPerPalm = 7;
  const frondGeo = new THREE.BoxGeometry(0.9, 0.08, 4.4, 1, 1, 4);
  const fPos = frondGeo.attributes.position;
  for (let i = 0; i < fPos.count; i++) {
    const z = fPos.getZ(i) + 2.2;
    const t = z / 4.4;
    const taper = Math.sin(t * Math.PI) * 1.15 + 0.15;
    fPos.setX(i, fPos.getX(i) * taper);
    fPos.setY(i, fPos.getY(i) - t * t * 1.45 + t * 0.65);
    fPos.setZ(i, z);
  }
  frondGeo.computeVertexNormals();
  const crownMat = new THREE.MeshStandardMaterial({ color: '#22c55e', roughness: 0.78 });
  const crowns = new THREE.InstancedMesh(frondGeo, crownMat, palmPositions.length * frondCountPerPalm);
  crowns.castShadow = true;

  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  let frondIdx = 0;
  palmPositions.forEach((p, idx) => {
    dummy.position.set(p.x, p.y, p.z);
    dummy.rotation.set(0.08, p.r, 0.05);
    dummy.scale.set(p.s, p.s, p.s);
    dummy.updateMatrix();
    trunks.setMatrixAt(idx, dummy.matrix);

    // Solid circle collider for every single palm tree trunk!
    addCircle(colliders, p.x, p.z, 0.52 * p.s);

    const topX = p.x + Math.sin(p.r) * 0.45 * p.s;
    const topY = p.y + 8.95 * p.s;
    const topZ = p.z + Math.cos(p.r) * 0.45 * p.s;
    for (let f = 0; f < frondCountPerPalm; f++) {
      const fYaw = p.r + (f / frondCountPerPalm) * Math.PI * 2 + (idx % 3) * 0.2;
      const fPitch = -0.18 + (f % 2) * 0.28;
      dummy.position.set(topX, topY, topZ);
      dummy.rotation.set(fPitch, fYaw, 0);
      dummy.scale.set(p.s * 0.95, p.s, p.s * (0.9 + (f % 2) * 0.16));
      dummy.updateMatrix();
      crowns.setMatrixAt(frondIdx, dummy.matrix);
      tint.setHSL(0.28 + ((f + idx) % 4) * 0.015, 0.62, 0.28 + (f % 2) * 0.08);
      crowns.setColorAt(frondIdx, tint);
      frondIdx++;
    }
  });
  trunks.computeBoundingSphere();
  crowns.computeBoundingSphere();
  group.add(trunks, crowns);

  // 14. Street Lamps (solid base poles!)
  const poleMat = new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.42, metalness: 0.78 });
  const lampCoords: Array<[number, number]> = [];
  for (let x = -165; x <= 115; x += 28) {
    if (x > -82 && x < -26) continue;
    if (Math.hypot(x - pbX, 81 - pbZ) > 33) lampCoords.push([x, 81]);
    if (Math.hypot(x - pbX, 118 - pbZ) > 33) lampCoords.push([x, 118]);
  }
  for (let z = -100; z <= 10; z += 30) {
    lampCoords.push([54, z]);
  }
  lampCoords.forEach(([lx, lz]) => {
    const ly = getTerrainHeight(lx, lz);
    const poleL = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 7.2, 6), poleMat);
    poleL.position.set(lx, ly + 3.6, lz);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), lampBulbs);
    bulb.position.set(lx, ly + 7.2, lz);
    group.add(poleL, bulb);
    addCircle(colliders, lx, lz, 0.28);
  });

  // 15. Glowing Traffic Lights (Semáforos) at key intersections
  TRAFFIC_LIGHT_NODES.forEach((node) => {
    const ly = getTerrainHeight(node.x + 8.5, node.z + 8.5);
    const redMat = new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#dc2626', emissiveIntensity: 0.2, toneMapped: false });
    const yellowMat = new THREE.MeshStandardMaterial({ color: '#facc15', emissive: '#eab308', emissiveIntensity: 0.2, toneMapped: false });
    const greenMat = new THREE.MeshStandardMaterial({ color: '#22c55e', emissive: '#16a34a', emissiveIntensity: 2.8, toneMapped: false });

    const tGroup = new THREE.Group();
    tGroup.position.set(node.x + 8.5, ly, node.z + 8.5);
    const tPole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 6.2, 8), poleMat);
    tPole.position.y = 3.1;
    const tArm = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.18, 0.18), poleMat);
    tArm.position.set(-1.8, 5.8, 0);
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.55, 0.45), poleMat);
    box.position.set(-3.1, 5.6, 0);
    const lRed = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 8), redMat);
    lRed.position.set(-3.1, 6.08, 0.22);
    const lYellow = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 8), yellowMat);
    lYellow.position.set(-3.1, 5.6, 0.22);
    const lGreen = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 8), greenMat);
    lGreen.position.set(-3.1, 5.12, 0.22);
    tGroup.add(tPole, tArm, box, lRed, lYellow, lGreen);
    group.add(tGroup);
    addCircle(colliders, node.x + 8.5, node.z + 8.5, 0.34);

    trafficLights.push({ x: node.x, z: node.z, redMat, yellowMat, greenMat });
  });

  // 16. Golden Mission Waypoint Beacon
  const beaconGroup = new THREE.Group();
  beaconGroup.visible = false;
  const beamMat = new THREE.MeshBasicMaterial({
    color: '#facc15',
    transparent: true,
    opacity: 0.36,
    side: THREE.DoubleSide,
    depthWrite: false,
    toneMapped: false,
  });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 52, 20, 1, true), beamMat);
  beam.position.y = 26;
  const ringGround = new THREE.Mesh(
    new THREE.TorusGeometry(4.4, 0.35, 8, 28),
    new THREE.MeshBasicMaterial({ color: '#facc15', toneMapped: false })
  );
  ringGround.rotation.x = Math.PI / 2;
  ringGround.position.y = 0.28;
  beaconGroup.add(beam, ringGround);
  group.add(beaconGroup);

  return {
    group,
    ocean,
    oceanNormal: textures.waterNormal,
    flagMesh,
    flagBasePos,
    smallFlags,
    fountainSprays,
    lampBulbs,
    beaconGroup,
    colliders,
    trafficLights,
    dispose() {
      group.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
    },
  };
}
