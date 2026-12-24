import { useEffect } from 'react';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

export const SOLDIER_URL = '/models/Soldier.glb';
export const MICHELLE_URL = '/models/Michelle.glb';
export const FERRARI_URL = '/models/ferrari.glb';
export const DRACO_PATH = '/draco/';

export interface GlbAssetBundle {
  soldierScene: THREE.Object3D;
  soldierClips: THREE.AnimationClip[];
  michelleScene: THREE.Object3D;
  michelleClips: THREE.AnimationClip[];
  ferrariScene: THREE.Object3D;
}

// Preload all 3 official Three.js GLB models locally (zero CORS / zero 404s!)
useGLTF.preload(SOLDIER_URL);
useGLTF.preload(MICHELLE_URL);
useGLTF.preload(FERRARI_URL, DRACO_PATH);

export function GlbAssetLoader({
  onLoaded,
}: {
  onLoaded: (bundle: GlbAssetBundle) => void;
}) {
  const soldier = useGLTF(SOLDIER_URL);
  const michelle = useGLTF(MICHELLE_URL);
  const ferrari = useGLTF(FERRARI_URL, DRACO_PATH);

  useEffect(() => {
    if (soldier?.scene && michelle?.scene && ferrari?.scene) {
      onLoaded({
        soldierScene: soldier.scene,
        soldierClips: soldier.animations,
        michelleScene: michelle.scene,
        michelleClips: michelle.animations,
        ferrariScene: ferrari.scene,
      });
    }
  }, [soldier, michelle, ferrari, onLoaded]);

  return null;
}

export interface GlbHumanRig {
  root: THREE.Group;
  model: THREE.Object3D;
  contactShadow: THREE.Mesh;
  mixer: THREE.AnimationMixer;
  actions: {
    idle?: THREE.AnimationAction;
    walk?: THREE.AnimationAction;
    run?: THREE.AnimationAction;
    dance?: THREE.AnimationAction;
  };
  activeMode: 'idle' | 'walk' | 'run' | 'dance';
  tintMeshes: THREE.Mesh[];
  dispose: () => void;
}

export function createGlbHumanRig(
  bundle: GlbAssetBundle,
  variant: 'soldier' | 'michelle',
  options: {
    tintColor?: string;
    scale?: number;
    contactShadowTex?: THREE.Texture;
    isDancing?: boolean;
  } = {}
): GlbHumanRig {
  const root = new THREE.Group();
  const isMichelle = variant === 'michelle';
  const sourceScene = isMichelle ? bundle.michelleScene : bundle.soldierScene;
  const sourceClips = isMichelle ? bundle.michelleClips : bundle.soldierClips;

  const model = SkeletonUtils.clone(sourceScene);
  const scale = options.scale ?? (isMichelle ? 1.0 : 1.0);
  model.scale.setScalar(scale);

  // Soldier.glb faces -Z in Three.js examples; rotate Math.PI around Y so front faces +Z!
  model.rotation.y = isMichelle ? 0 : Math.PI;

  const tintMeshes: THREE.Mesh[] = [];
  const matsToDispose: THREE.Material[] = [];

  model.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const m = child as THREE.Mesh;
      m.castShadow = true;
      m.receiveShadow = true;
      m.frustumCulled = false;
      if (m.material) {
        const clonedMat = Array.isArray(m.material)
          ? m.material.map((mm) => mm.clone())
          : m.material.clone();
        m.material = clonedMat;
        const list = Array.isArray(clonedMat) ? clonedMat : [clonedMat];
        list.forEach((mm) => {
          matsToDispose.push(mm);
          if (mm instanceof THREE.MeshStandardMaterial) {
            if (options.tintColor && !isMichelle && mm.name !== 'Vanguard_VisorMat') {
              mm.color.multiply(new THREE.Color(options.tintColor).lerp(new THREE.Color('#ffffff'), 0.45));
            }
            mm.envMapIntensity = 1.15;
            mm.needsUpdate = true;
          }
        });
        tintMeshes.push(m);
      }
    }
  });

  // Strict Box3 grounding so shoe soles rest EXACTLY at y = 0 (never sinking or floating!)
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  if (Number.isFinite(box.min.y)) {
    model.position.y = -box.min.y;
  }
  root.add(model);

  // Soft radial contact shadow beneath feet
  const shadowGeo = new THREE.PlaneGeometry(0.95, 0.95);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: options.contactShadowTex ?? null,
    color: '#000000',
    transparent: true,
    opacity: options.contactShadowTex ? 0.65 : 0.3,
    depthWrite: false,
  });
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.025;
  root.add(contactShadow);

  const mixer = new THREE.AnimationMixer(model);
  const findClip = (names: string[]) =>
    sourceClips.find((c) => names.some((n) => c.name.toLowerCase().includes(n.toLowerCase())));

  const actions: GlbHumanRig['actions'] = {};
  const idleClip = findClip(['Idle']);
  const walkClip = findClip(['Walk']);
  const runClip = findClip(['Run']);
  const danceClip = findClip(['SambaDance', 'Dance']);

  // Also borrow Soldier's locomotion clips for Michelle since both use Mixamo `mixamorig:*` bones!
  const fallbackIdle = bundle.soldierClips.find((c) => c.name === 'Idle');
  const fallbackWalk = bundle.soldierClips.find((c) => c.name === 'Walk');
  const fallbackRun = bundle.soldierClips.find((c) => c.name === 'Run');

  const resolvedIdle = idleClip ?? fallbackIdle;
  const resolvedWalk = walkClip ?? fallbackWalk;
  const resolvedRun = runClip ?? fallbackRun;

  if (resolvedIdle) actions.idle = mixer.clipAction(resolvedIdle);
  if (resolvedWalk) actions.walk = mixer.clipAction(resolvedWalk);
  if (resolvedRun) actions.run = mixer.clipAction(resolvedRun);
  if (danceClip) actions.dance = mixer.clipAction(danceClip);

  const startMode: GlbHumanRig['activeMode'] =
    options.isDancing && actions.dance ? 'dance' : 'idle';
  const startAction = actions[startMode] ?? actions.idle ?? actions.dance;
  if (startAction) {
    startAction.reset().play();
  }

  return {
    root,
    model,
    contactShadow,
    mixer,
    actions,
    activeMode: startMode,
    tintMeshes,
    dispose() {
      mixer.stopAllAction();
      shadowGeo.dispose();
      shadowMat.dispose();
      matsToDispose.forEach((m) => m.dispose());
    },
  };
}

export function updateGlbHumanAnimation(
  rig: GlbHumanRig,
  mode: 'idle' | 'walk' | 'run' | 'dance',
  dt: number,
  speedRatio = 1.0
) {
  const desired =
    rig.actions[mode] ??
    rig.actions.idle ??
    rig.actions.walk ??
    rig.actions.dance;
  if (!desired) return;

  if (rig.activeMode !== mode) {
    const prev = rig.actions[rig.activeMode];
    desired.reset();
    desired.setEffectiveTimeScale(1);
    desired.setEffectiveWeight(1);
    desired.play();
    if (prev && prev !== desired) {
      prev.crossFadeTo(desired, 0.25, true);
    }
    rig.activeMode = mode;
  }

  desired.timeScale = mode === 'run' ? Math.max(0.85, speedRatio * 1.15) : mode === 'walk' ? Math.max(0.7, speedRatio) : 1.0;
  rig.mixer.update(dt);
}

// Build a REAL Ferrari 458 GLB-based Supercar (#1 Bugatti Chiron, #2 Ferrari Red, #18 Lamborghini Huracán Blue)!
export interface GlbSupercarRig {
  root: THREE.Group;
  body: THREE.Group;
  wheels: THREE.Object3D[];
  frontSteerPivots: THREE.Object3D[];
  headlightBeam: THREE.SpotLight;
  headlightTarget: THREE.Object3D;
  neonMesh: THREE.Mesh;
  exhaustFlames: THREE.Group;
  backfireGroup: THREE.Group;
  headlights: THREE.Mesh[];
  taillights: THREE.Mesh[];
  dispose: () => void;
}

export function createGlbSupercarRig(
  bundle: GlbAssetBundle,
  variant: 'bugatti' | 'ferrari' | 'lamborghini',
  paintColor: string,
  neonColor: string
): GlbSupercarRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const carModel = bundle.ferrariScene.clone(true);
  // Official Three.js ferrari.glb faces -Z -> rotate PI around Y so front faces +Z!
  carModel.rotation.y = Math.PI;

  const isBugatti = variant === 'bugatti';
  const isLambo = variant === 'lamborghini';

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

  // Glossy automotive clearcoat MeshPhysicalMaterial (exact requested spec: clearcoat 1.0, metalness 0.9!)
  const bodyMat = regMat(
    new THREE.MeshPhysicalMaterial({
      color: isBugatti ? '#060a14' : isLambo ? '#0062e8' : paintColor || '#dc2626',
      metalness: 0.9,
      roughness: 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      envMapIntensity: 1.85,
    })
  );
  const accentMat = regMat(
    new THREE.MeshPhysicalMaterial({
      color: isBugatti ? '#1d4ed8' : isLambo ? '#0f172a' : '#111318',
      metalness: 0.92,
      roughness: 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.6,
    })
  );
  const glassMat = regMat(
    new THREE.MeshPhysicalMaterial({
      color: '#08121f',
      metalness: 0.15,
      roughness: 0.04,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.62,
      envMapIntensity: 1.9,
    })
  );
  const rimMat = regMat(
    new THREE.MeshPhysicalMaterial({
      color: isBugatti ? '#1d4ed8' : '#14171f',
      metalness: 0.94,
      roughness: 0.16,
      clearcoat: 0.8,
      envMapIntensity: 1.6,
    })
  );
  const caliperMat = regMat(
    new THREE.MeshStandardMaterial({
      color: isBugatti ? '#38bdf8' : isLambo ? '#facc15' : '#ef4444',
      metalness: 0.6,
      roughness: 0.25,
    })
  );

  const wheels: THREE.Object3D[] = [];
  const frontSteerPivots: THREE.Object3D[] = [];

  carModel.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const m = child as THREE.Mesh;
      m.castShadow = true;
      m.receiveShadow = true;
      const mn = m.name.toLowerCase();
      if (mn === 'body' || (m.material instanceof THREE.Material && m.material.name === 'Body_Color')) {
        m.material = bodyMat;
      } else if (mn === 'glass' || (m.material instanceof THREE.Material && m.material.name === 'Glass_Gray')) {
        m.material = glassMat;
      } else if (mn.startsWith('rim_') || mn === 'nuts') {
        m.material = rimMat;
      } else if (mn === 'brake' || mn === 'brakes') {
        m.material = caliperMat;
      } else if (mn === 'trim' || mn === 'carbon_fibre_trim' || mn === 'blue') {
        m.material = isBugatti ? accentMat : m.material;
      }
    }
  });

  // Collect wheel nodes for live spinning rotation!
  ['wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr'].forEach((wn) => {
    const node = carModel.getObjectByName(wn);
    if (node) wheels.push(node);
  });

  // Ground wheels strictly at y = 0 via Box3
  carModel.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(carModel);
  if (Number.isFinite(box.min.y)) {
    carModel.position.y = -box.min.y;
  }
  body.add(carModel);

  // Subtle signature silhouette upgrades on top of real Ferrari.glb chassis:
  if (isBugatti) {
    // Bugatti Chiron glowing blue horseshoe grille + blue lower trim accent!
    const horse = new THREE.Mesh(
      regGeo(new THREE.TorusGeometry(0.24, 0.038, 10, 20, Math.PI)),
      regMat(new THREE.MeshBasicMaterial({ color: '#2563eb', toneMapped: false }))
    );
    horse.position.set(0, 0.34, 2.28);
    body.add(horse);
    const blueSkirt = new THREE.Mesh(regGeo(new THREE.BoxGeometry(1.94, 0.07, 2.65)), accentMat);
    blueSkirt.position.set(0, 0.2, -0.05);
    body.add(blueSkirt);
  } else if (isLambo) {
    // Lamborghini Huracán carbon GT rear wing & aggressive blue-black aero splitter!
    const wing = new THREE.Mesh(regGeo(new THREE.BoxGeometry(1.86, 0.05, 0.36)), accentMat);
    wing.position.set(0, 1.02, -2.06);
    wing.rotation.x = -0.1;
    body.add(wing);
    [-0.58, 0.58].forEach((px) => {
      const p = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.05, 0.24, 0.16)), accentMat);
      p.position.set(px, 0.88, -2.02);
      body.add(p);
    });
    const lip = new THREE.Mesh(regGeo(new THREE.BoxGeometry(1.96, 0.055, 0.26)), accentMat);
    lip.position.set(0, 0.2, 2.24);
    body.add(lip);
  }

  // Underglow Neon
  const neonMat = regMat(
    new THREE.MeshBasicMaterial({
      color: neonColor,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      toneMapped: false,
    })
  );
  const neonMesh = new THREE.Mesh(regGeo(new THREE.PlaneGeometry(2.35, 4.95)), neonMat);
  neonMesh.rotation.x = -Math.PI / 2;
  neonMesh.position.set(0, 0.07, 0);
  root.add(neonMesh);

  // Nitro Flames
  const exhaustFlames = new THREE.Group();
  exhaustFlames.visible = false;
  const fMat = regMat(new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.85, toneMapped: false }));
  [-0.55, 0.55].forEach((ex) => {
    const cone = new THREE.Mesh(regGeo(new THREE.ConeGeometry(0.085, 0.9, 10)), fMat);
    cone.rotation.x = -Math.PI / 2;
    cone.position.set(ex, 0.34, -2.65);
    exhaustFlames.add(cone);
  });
  body.add(exhaustFlames);

  // Backfire Flame Pops
  const backfireGroup = new THREE.Group();
  backfireGroup.visible = false;
  const bfMat = regMat(new THREE.MeshBasicMaterial({ color: '#f97316', transparent: true, opacity: 0.92, toneMapped: false }));
  [-0.55, 0.55].forEach((ex) => {
    const burst = new THREE.Mesh(regGeo(new THREE.ConeGeometry(0.11, 0.55, 8)), bfMat);
    burst.rotation.x = -Math.PI / 2;
    burst.position.set(ex, 0.34, -2.5);
    backfireGroup.add(burst);
  });
  body.add(backfireGroup);

  const headlightTarget = new THREE.Object3D();
  headlightTarget.position.set(0, -0.3, 18);
  root.add(headlightTarget);
  const headlightBeam = new THREE.SpotLight('#fff7e0', 0, 50, Math.PI * 0.28, 0.55, 1.4);
  headlightBeam.position.set(0, 0.95, 2.35);
  headlightBeam.target = headlightTarget;
  root.add(headlightBeam);

  return {
    root,
    body,
    wheels,
    frontSteerPivots,
    headlightBeam,
    headlightTarget,
    neonMesh,
    exhaustFlames,
    backfireGroup,
    headlights: [],
    taillights: [],
    dispose() {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}
