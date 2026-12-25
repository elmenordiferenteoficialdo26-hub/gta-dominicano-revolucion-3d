import { Component, createElement, Fragment, ReactNode, Suspense, useEffect, useRef } from 'react';
import { useGLTF } from '@react-three/drei';
import { useLoader } from '@react-three/fiber';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { VehicleType } from '../types';

// Local bundled official Three.js GLB models (downloaded directly into public/models/ to avoid CORS/network failures!)
export const SOLDIER_URL = '/models/player.glb';
export const MICHELLE_URL = '/models/npc.glb';
export const FERRARI_URL = '/models/ferrari.glb';
export const DRACO_PATH = '/draco/';

// Custom protagonist: Mixamo character GLB (embedded original texture) + Mixamo FBX animations
export const CHARACTER_URL = '/models/character%20(3).glb';
export const IDLE_FBX_URL = '/models/Idle.fbx';
export const WALKING_FBX_URL = '/models/Walking.fbx';

export interface PartialGlbAssets {
  soldierScene?: THREE.Object3D;
  soldierClips?: THREE.AnimationClip[];
  michelleScene?: THREE.Object3D;
  michelleClips?: THREE.AnimationClip[];
  ferrariScene?: THREE.Object3D;
  characterScene?: THREE.Object3D;
  characterIdleScene?: THREE.Object3D;
  characterWalkScene?: THREE.Object3D;
}

export interface GlbAssetBundle {
  soldierScene?: THREE.Object3D;
  soldierClips?: THREE.AnimationClip[];
  michelleScene?: THREE.Object3D;
  michelleClips?: THREE.AnimationClip[];
  ferrariScene?: THREE.Object3D;
  characterScene?: THREE.Object3D;
  characterIdleScene?: THREE.Object3D;
  characterWalkScene?: THREE.Object3D;
  retargetedMichelleClips?: {
    idle?: THREE.AnimationClip;
    walk?: THREE.AnimationClip;
    run?: THREE.AnimationClip;
  };
}

// Preload all 3 official Three.js GLB models locally + the custom protagonist GLB
useGLTF.preload(SOLDIER_URL);
useGLTF.preload(MICHELLE_URL);
useGLTF.preload(FERRARI_URL, DRACO_PATH);
useGLTF.preload(CHARACTER_URL, DRACO_PATH);

class GlbErrorBoundary extends Component<
  { name: string; children?: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: unknown) {
    console.warn(`[GLB] Failed to load ${this.props.name}:`, error);
  }

  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

function SoldierLoader({ onLoad }: { onLoad: (patch: PartialGlbAssets) => void }) {
  const gltf = useGLTF(SOLDIER_URL);
  const sent = useRef(false);
  useEffect(() => {
    if (!sent.current && gltf?.scene) {
      sent.current = true;
      onLoad({ soldierScene: gltf.scene, soldierClips: gltf.animations });
    }
  }, [gltf, onLoad]);
  return null;
}

function MichelleLoader({ onLoad }: { onLoad: (patch: PartialGlbAssets) => void }) {
  const gltf = useGLTF(MICHELLE_URL);
  const sent = useRef(false);
  useEffect(() => {
    if (!sent.current && gltf?.scene) {
      sent.current = true;
      onLoad({ michelleScene: gltf.scene, michelleClips: gltf.animations });
    }
  }, [gltf, onLoad]);
  return null;
}

function FerrariLoader({ onLoad }: { onLoad: (patch: PartialGlbAssets) => void }) {
  const gltf = useGLTF(FERRARI_URL, DRACO_PATH);
  const sent = useRef(false);
  useEffect(() => {
    if (!sent.current && gltf?.scene) {
      sent.current = true;
      onLoad({ ferrariScene: gltf.scene });
    }
  }, [gltf, onLoad]);
  return null;
}

function CharacterGlbLoader({ onLoad }: { onLoad: (patch: PartialGlbAssets) => void }) {
  const gltf = useLoader(GLTFLoader, CHARACTER_URL, (loader) => {
    const draco = new DRACOLoader();
    draco.setDecoderPath(DRACO_PATH);
    (loader as GLTFLoader).setDRACOLoader(draco);
  });
  const sent = useRef(false);
  useEffect(() => {
    if (!sent.current && gltf?.scene) {
      sent.current = true;
      onLoad({ characterScene: gltf.scene });
    }
  }, [gltf, onLoad]);
  return null;
}

function CharacterFbxLoader({ onLoad }: { onLoad: (patch: PartialGlbAssets) => void }) {
  const idleFbx = useLoader(FBXLoader, IDLE_FBX_URL);
  const walkFbx = useLoader(FBXLoader, WALKING_FBX_URL);
  const sent = useRef(false);
  useEffect(() => {
    if (!sent.current && idleFbx && walkFbx) {
      sent.current = true;
      onLoad({ characterIdleScene: idleFbx, characterWalkScene: walkFbx });
    }
  }, [idleFbx, walkFbx, onLoad]);
  return null;
}

// Loads each GLB independently inside its own ErrorBoundary + Suspense
// so a problem with any one model can NEVER block the other two!
export function GlbAssetLoader({
  onAssetPatch,
}: {
  onAssetPatch: (patch: PartialGlbAssets) => void;
}) {
  return createElement(
    Fragment,
    null,
    createElement(
      GlbErrorBoundary,
      { name: 'Soldier.glb' },
      createElement(
        Suspense,
        { fallback: null },
        createElement(SoldierLoader, { onLoad: onAssetPatch })
      )
    ),
    createElement(
      GlbErrorBoundary,
      { name: 'Michelle.glb' },
      createElement(
        Suspense,
        { fallback: null },
        createElement(MichelleLoader, { onLoad: onAssetPatch })
      )
    ),
    createElement(
      GlbErrorBoundary,
      { name: 'ferrari.glb' },
      createElement(
        Suspense,
        { fallback: null },
        createElement(FerrariLoader, { onLoad: onAssetPatch })
      )
    ),
    createElement(
      GlbErrorBoundary,
      { name: 'character.glb' },
      createElement(
        Suspense,
        { fallback: null },
        createElement(CharacterGlbLoader, { onLoad: onAssetPatch })
      )
    ),
    createElement(
      GlbErrorBoundary,
      { name: 'Mixamo FBX animations' },
      createElement(
        Suspense,
        { fallback: null },
        createElement(CharacterFbxLoader, { onLoad: onAssetPatch })
      )
    )
  );
}

// Helper: find first SkinnedMesh inside a loaded GLTF scene
function findSkinnedMesh(root: THREE.Object3D): THREE.SkinnedMesh | null {
  let found: THREE.SkinnedMesh | null = null;
  root.traverse((obj) => {
    if (!found && (obj as THREE.SkinnedMesh).isSkinnedMesh) {
      found = obj as THREE.SkinnedMesh;
    }
  });
  return found;
}

// Retarget Soldier.glb's Idle/Walk/Run clips cleanly onto Michelle.glb
// (handles the opposite root Character rotation: Soldier -90° X vs Michelle +90° X
// and opposite mixamorig:Hips Z translation so Michelle stays upright on y = 0!)
export function buildRetargetedMichelleClips(
  soldierScene: THREE.Object3D,
  soldierClips: THREE.AnimationClip[],
  michelleScene: THREE.Object3D
): {
  idle?: THREE.AnimationClip;
  walk?: THREE.AnimationClip;
  run?: THREE.AnimationClip;
} {
  try {
    const srcClone = SkeletonUtils.clone(soldierScene);
    const dstClone = SkeletonUtils.clone(michelleScene);

    // Orient both rigs facing +Z in world space before retargeting
    srcClone.rotation.y = Math.PI;
    dstClone.rotation.y = 0;
    srcClone.updateMatrixWorld(true);
    dstClone.updateMatrixWorld(true);

    const srcSkin = findSkinnedMesh(srcClone);
    const dstSkin = findSkinnedMesh(dstClone);
    if (!srcSkin || !dstSkin) return {};

    // Check bone name format (GLTFLoader sanitizes `:` to ``)
    const dstHipBone = dstSkin.skeleton.bones.find((b) =>
      b.name.toLowerCase().includes('hips')
    );
    const srcHipBone = srcSkin.skeleton.bones.find((b) =>
      b.name.toLowerCase().includes('hips')
    );
    if (!dstHipBone || !srcHipBone) return {};

    const hipName = srcHipBone.name;
    const dstHipRest = dstHipBone.position.clone();

    const retargetOne = (clipName: string): THREE.AnimationClip | undefined => {
      const srcClip = soldierClips.find((c) => c.name === clipName);
      if (!srcClip) return undefined;

      const retargeted = SkeletonUtils.retargetClip(dstSkin, srcSkin, srcClip, {
        hip: hipName,
        fps: 24,
        preserveBoneMatrix: false,
        useFirstFramePosition: false,
      });

      // Keep Michelle's hips anchored safely around her native rest position so she never sinks/flips
      retargeted.tracks = retargeted.tracks.filter((track) => {
        if (track.name.toLowerCase().includes('hips.position')) {
          // Lock X/Z sway & keep vertical offset grounded around native rest height
          const vals = track.values;
          if (vals.length >= 3) {
            const firstY = vals[1];
            const firstZ = vals[2];
            const isZUp = Math.abs(dstHipRest.z) > Math.abs(dstHipRest.y);
            for (let i = 0; i < vals.length; i += 3) {
              if (isZUp) {
                vals[i] = dstHipRest.x;
                vals[i + 1] = dstHipRest.y;
                vals[i + 2] = dstHipRest.z + (vals[i + 2] - firstZ) * 0.25;
              } else {
                vals[i] = dstHipRest.x;
                vals[i + 1] = dstHipRest.y + (vals[i + 1] - firstY) * 0.25;
                vals[i + 2] = dstHipRest.z;
              }
            }
          }
        }
        return true;
      });
      return retargeted;
    };

    return {
      idle: retargetOne('Idle'),
      walk: retargetOne('Walk'),
      run: retargetOne('Run'),
    };
  } catch (err) {
    console.warn('[GLB] Retarget Soldier -> Michelle failed, keeping native clips:', err);
    return {};
  }
}

// Retarget Mixamo FBX clips (Idle / Walking) onto the custom character GLB skeleton.
// Sanitizes FBX `mixamorig:` bone/track names to glTF `mixamorigHips` form and re-anchors
// the hips position track (FBX centimeters -> GLB meters) so the character never sinks or flies.
export function buildCustomCharacterClips(
  characterScene: THREE.Object3D,
  fbxIdle: THREE.Object3D | undefined,
  fbxWalk: THREE.Object3D | undefined
): { idle?: THREE.AnimationClip; walk?: THREE.AnimationClip } {
  try {
    const dstClone = SkeletonUtils.clone(characterScene);
    dstClone.updateMatrixWorld(true);
    const dstSkin = findSkinnedMesh(dstClone);
    if (!dstSkin) return {};
    const dstHipBone = dstSkin.skeleton.bones.find((b) =>
      b.name.toLowerCase().includes('hips')
    );
    if (!dstHipBone) return {};
    const dstHipRest = dstHipBone.position.clone();

    const retargetOne = (fbxScene: THREE.Object3D): THREE.AnimationClip | undefined => {
      const srcClip = fbxScene.animations[0];
      if (!srcClip) return undefined;
      const srcClone = SkeletonUtils.clone(fbxScene);
      // Normalize FBX `mixamorig:` names to the sanitized glTF form on bones AND tracks
      srcClone.traverse((o) => {
        o.name = o.name.replace(/:/g, '');
      });
      const clip = srcClip.clone();
      clip.tracks.forEach((t) => {
        t.name = t.name.replace(/:/g, '');
      });
      srcClone.updateMatrixWorld(true);
      const srcSkin = findSkinnedMesh(srcClone);
      if (!srcSkin) return undefined;

      const retargeted = SkeletonUtils.retargetClip(dstSkin, srcSkin, clip, {
        hip: dstHipBone.name,
        fps: 30,
        preserveBoneMatrix: false,
        useFirstFramePosition: false,
      });

      // Anchor hips to the GLB's native rest position; scale the vertical bob (cm -> m)
      retargeted.tracks = retargeted.tracks.map((track) => {
        if (!track.name.toLowerCase().includes('hips.position')) return track;
        const vals = track.values as Float32Array;
        if (vals.length >= 3) {
          const firstY = vals[1];
          const restScale =
            Math.abs(firstY) > 0.001 ? Math.abs(dstHipRest.y) / Math.abs(firstY) : 0.01;
          for (let i = 0; i < vals.length; i += 3) {
            vals[i] = dstHipRest.x;
            vals[i + 1] = dstHipRest.y + (vals[i + 1] - firstY) * restScale;
            vals[i + 2] = dstHipRest.z;
          }
        }
        return track;
      });
      return retargeted;
    };

    return {
      idle: fbxIdle ? retargetOne(fbxIdle) : undefined,
      walk: fbxWalk ? retargetOne(fbxWalk) : undefined,
    };
  } catch (err) {
    console.warn('[GLB] Custom character retarget failed:', err);
    return {};
  }
}

// REALISTIC_HEIGHT: matches an average Dominican adult next to the car fleet & buildings
const REALISTIC_HEIGHT = 1.78;

export function createCustomCharacterRig(
  characterScene: THREE.Object3D,
  clips: { idle?: THREE.AnimationClip; walk?: THREE.AnimationClip },
  options: { contactShadowTex?: THREE.Texture; height?: number } = {}
): GlbHumanRig | null {
  const root = new THREE.Group();
  // SkeletonUtils.clone shares geometries/materials -> original texture stays crisp & full color
  const model = SkeletonUtils.clone(characterScene);

  // Keep the original baked texture untouched; only enable shadows
  model.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const m = child as THREE.Mesh;
      m.castShadow = true;
      m.receiveShadow = true;
      m.frustumCulled = false;
    }
  });

  // Scale to a realistic human height using the actual model bounding box
  model.scale.setScalar(1);
  model.updateMatrixWorld(true);
  const rawBox = new THREE.Box3().setFromObject(model);
  const rawHeight = rawBox.max.y - rawBox.min.y;
  if (!Number.isFinite(rawHeight) || rawHeight <= 0.001) return null;
  const scale = (options.height ?? REALISTIC_HEIGHT) / rawHeight;
  model.scale.setScalar(scale);

  const mixer = new THREE.AnimationMixer(model);
  const actions: GlbHumanRig['actions'] = {};
  if (clips.idle) actions.idle = mixer.clipAction(clips.idle);
  if (clips.walk) {
    actions.walk = mixer.clipAction(clips.walk);
    actions.run = actions.walk; // no Run FBX provided -> fast walk covers sprint
  }
  const startAction = actions.idle ?? actions.walk;
  if (startAction) {
    startAction.reset().play();
    mixer.update(0.01);
  }

  // Ground soles exactly at y = 0 AFTER the final scale
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  if (Number.isFinite(box.min.y)) {
    model.position.y = -box.min.y;
  }
  root.add(model);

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

  return {
    root,
    model,
    contactShadow,
    mixer,
    actions,
    activeMode: actions.idle ? 'idle' : 'walk',
    tintMeshes: [],
    dispose() {
      mixer.stopAllAction();
      shadowGeo.dispose();
      shadowMat.dispose();
    },
  };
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
): GlbHumanRig | null {
  const isMichelle = variant === 'michelle';
  const sourceScene = isMichelle ? bundle.michelleScene : bundle.soldierScene;
  const sourceClips = isMichelle ? bundle.michelleClips : bundle.soldierClips;
  if (!sourceScene || !sourceClips) return null;

  const root = new THREE.Group();
  const model = SkeletonUtils.clone(sourceScene);
  const scale = options.scale ?? (isMichelle ? 1.02 : 1.0);
  model.scale.setScalar(scale);

  // Soldier.glb faces -Z -> rotate PI so front faces +Z. Michelle.glb already faces +Z.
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
              // Subtle outfit tint while keeping original textures crisp and bright
              mm.color.lerp(new THREE.Color(options.tintColor), 0.28);
            }
            mm.envMapIntensity = 1.15;
            mm.needsUpdate = true;
          }
        });
        tintMeshes.push(m);
      }
    }
  });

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

  if (isMichelle) {
    const danceClip = findClip(['SambaDance', 'Dance']);
    const retargeted = bundle.retargetedMichelleClips;
    if (danceClip) actions.dance = mixer.clipAction(danceClip);
    if (retargeted?.idle) actions.idle = mixer.clipAction(retargeted.idle);
    if (retargeted?.walk) actions.walk = mixer.clipAction(retargeted.walk);
    if (retargeted?.run) actions.run = mixer.clipAction(retargeted.run);
  } else {
    const idleClip = findClip(['Idle']);
    const walkClip = findClip(['Walk']);
    const runClip = findClip(['Run']);
    if (idleClip) actions.idle = mixer.clipAction(idleClip);
    if (walkClip) actions.walk = mixer.clipAction(walkClip);
    if (runClip) actions.run = mixer.clipAction(runClip);
  }

  const startMode: GlbHumanRig['activeMode'] =
    options.isDancing && actions.dance
      ? 'dance'
      : actions.idle
      ? 'idle'
      : actions.dance
      ? 'dance'
      : 'walk';
  const startAction = actions[startMode] ?? actions.idle ?? actions.dance ?? actions.walk;
  if (startAction) {
    startAction.reset().play();
    mixer.update(0.01);
  }

  // Strict Box3 grounding AFTER initial animation pose so soles sit EXACTLY on y = 0!
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  if (Number.isFinite(box.min.y)) {
    model.position.y = -box.min.y;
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
      prev.crossFadeTo(desired, 0.22, true);
    }
    rig.activeMode = mode;
  }

  desired.timeScale =
    mode === 'run'
      ? Math.max(0.85, speedRatio * 1.15)
      : mode === 'walk'
      ? Math.max(0.7, speedRatio)
      : 1.0;
  rig.mixer.update(dt);
}

// Which vehicle types should use the REAL official Three.js `ferrari.glb` 3D car model!
export function shouldUseFerrariGlb(type: VehicleType): boolean {
  return (
    type !== 'cg150' &&
    type !== 'enduro' &&
    type !== 'superbike' &&
    type !== 'motor115' &&
    type !== 'suzuki' &&
    type !== 'motor90' &&
    type !== 'pn_moto'
  );
}

// Build a REAL Ferrari 458 GLB-based vehicle with distinct luxury colors (rojo, azul, negro, blanco, etc.)
// and optional Policía Nacional lightbar for patrol cars!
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
  sirenRed?: THREE.Mesh;
  sirenBlue?: THREE.Mesh;
  sirenLight?: THREE.PointLight;
  headlights: THREE.Mesh[];
  taillights: THREE.Mesh[];
  dispose: () => void;
}

const VARIANT_PALETTE: Partial<
  Record<
    VehicleType,
    { body: string; accent: string; rim: string; caliper: string; metalness: number; roughness: number; scale?: [number, number, number] }
  >
> = {
  bugatti: { body: '#070b14', accent: '#1d4ed8', rim: '#1d4ed8', caliper: '#38bdf8', metalness: 0.92, roughness: 0.12 },
  ferrari: { body: '#dc2626', accent: '#111318', rim: '#14171f', caliper: '#facc15', metalness: 0.88, roughness: 0.14 },
  lamborghini: { body: '#0062e8', accent: '#0f172a', rim: '#111318', caliper: '#facc15', metalness: 0.9, roughness: 0.13 },
  bmwm4: { body: '#f8fafc', accent: '#0ea5e9', rim: '#18181b', caliper: '#38bdf8', metalness: 0.55, roughness: 0.18 },
  rolls_royce: { body: '#f1f5f9', accent: '#cbd5e1', rim: '#d1d5db', caliper: '#94a3b8', metalness: 0.62, roughness: 0.16, scale: [1.04, 1.12, 1.06] },
  amg_suv: { body: '#e2e8f0', accent: '#1e293b', rim: '#18181b', caliper: '#ef4444', metalness: 0.65, roughness: 0.18, scale: [1.04, 1.18, 1.02] },
  mercedes_van: { body: '#f8fafc', accent: '#1e293b', rim: '#334155', caliper: '#94a3b8', metalness: 0.45, roughness: 0.22, scale: [1.02, 1.24, 1.06] },
  guagua: { body: '#dc2626', accent: '#facc15', rim: '#1e293b', caliper: '#f59e0b', metalness: 0.52, roughness: 0.22, scale: [1.02, 1.22, 1.05] },
  hilux: { body: '#f8fafc', accent: '#111827', rim: '#1f2937', caliper: '#64748b', metalness: 0.48, roughness: 0.2, scale: [1.02, 1.18, 1.04] },
  daihatsu: { body: '#b91c1c', accent: '#fef08a', rim: '#334155', caliper: '#64748b', metalness: 0.42, roughness: 0.24, scale: [1.0, 1.18, 1.0] },
  toyota_red: { body: '#dc2626', accent: '#cbd5e1', rim: '#d1d5db', caliper: '#ef4444', metalness: 0.72, roughness: 0.18, scale: [1.0, 1.14, 1.0] },
  mitsubishi: { body: '#cbd5e1', accent: '#1e293b', rim: '#111827', caliper: '#64748b', metalness: 0.74, roughness: 0.16, scale: [1.02, 1.16, 1.02] },
  clasico: { body: '#b91c1c', accent: '#f8fafc', rim: '#e2e8f0', caliper: '#ef4444', metalness: 0.85, roughness: 0.16 },
  civic: { body: '#f8fafc', accent: '#dc2626', rim: '#111827', caliper: '#dc2626', metalness: 0.62, roughness: 0.16 },
  sonata: { body: '#e5e7eb', accent: '#06b6d4', rim: '#1f2937', caliper: '#06b6d4', metalness: 0.68, roughness: 0.18 },
  g63: { body: '#f8fafc', accent: '#e2e8f0', rim: '#111827', caliper: '#ef4444', metalness: 0.9, roughness: 0.14, scale: [1.04, 1.2, 1.02] },
  jeepeta: { body: '#0f172a', accent: '#d4af37', rim: '#1e293b', caliper: '#d4af37', metalness: 0.88, roughness: 0.15, scale: [1.04, 1.18, 1.04] },
  concho: { body: '#f59e0b', accent: '#1d4ed8', rim: '#334155', caliper: '#f59e0b', metalness: 0.62, roughness: 0.2 },
  patrulla: { body: '#f8fafc', accent: '#1d4ed8', rim: '#1e3a8a', caliper: '#3b82f6', metalness: 0.58, roughness: 0.16 },
  pn_pickup: { body: '#f8fafc', accent: '#1d4ed8', rim: '#1e293b', caliper: '#3b82f6', metalness: 0.58, roughness: 0.16, scale: [1.02, 1.16, 1.03] },
  pn_explorer: { body: '#f8fafc', accent: '#1e3a8a', rim: '#111827', caliper: '#2563eb', metalness: 0.58, roughness: 0.16, scale: [1.03, 1.18, 1.02] },
  pn_suv: { body: '#f8fafc', accent: '#2563eb', rim: '#0f172a', caliper: '#3b82f6', metalness: 0.62, roughness: 0.16, scale: [1.03, 1.16, 1.02] },
};

export function createGlbSupercarRig(
  bundle: GlbAssetBundle,
  variant: VehicleType,
  paintColor: string,
  neonColor: string
): GlbSupercarRig | null {
  if (!bundle.ferrariScene) return null;

  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const carModel = bundle.ferrariScene.clone(true);
  // Official Three.js ferrari.glb faces -Z -> rotate PI around Y so front faces +Z!
  carModel.rotation.y = Math.PI;

  const palette = VARIANT_PALETTE[variant] ?? {
    body: paintColor || '#dc2626',
    accent: '#111318',
    rim: '#18181b',
    caliper: '#ef4444',
    metalness: 0.88,
    roughness: 0.14,
  };
  if (palette.scale) {
    carModel.scale.set(palette.scale[0], palette.scale[1], palette.scale[2]);
  }

  const isBugatti = variant === 'bugatti';
  const isLambo = variant === 'lamborghini';
  const isPolice =
    variant === 'patrulla' ||
    variant === 'pn_pickup' ||
    variant === 'pn_explorer' ||
    variant === 'pn_suv';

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

  // Glossy automotive clearcoat MeshPhysicalMaterial (clearcoat 1.0!)
  const bodyMat = regMat(
    new THREE.MeshPhysicalMaterial({
      color: palette.body,
      metalness: palette.metalness,
      roughness: palette.roughness,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      envMapIntensity: 1.85,
    })
  );
  const accentMat = regMat(
    new THREE.MeshPhysicalMaterial({
      color: palette.accent,
      metalness: 0.9,
      roughness: 0.16,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.55,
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
      color: palette.rim,
      metalness: 0.94,
      roughness: 0.16,
      clearcoat: 0.85,
      envMapIntensity: 1.65,
    })
  );
  const caliperMat = regMat(
    new THREE.MeshStandardMaterial({
      color: palette.caliper,
      metalness: 0.65,
      roughness: 0.25,
    })
  );
  const headEmissiveMat = regMat(
    new THREE.MeshStandardMaterial({
      color: '#fffbeb',
      emissive: '#fff7d6',
      emissiveIntensity: 2.2,
      roughness: 0.1,
    })
  );
  const tailEmissiveMat = regMat(
    new THREE.MeshStandardMaterial({
      color: '#ef4444',
      emissive: '#dc2626',
      emissiveIntensity: 2.4,
      roughness: 0.15,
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
      const matName =
        m.material instanceof THREE.Material ? m.material.name : '';

      if (mn === 'body' || matName === 'Body_Color') {
        m.material = bodyMat;
      } else if (mn === 'glass' || matName === 'Glass_Gray') {
        m.material = glassMat;
      } else if (mn.startsWith('rim_') || mn === 'nuts') {
        m.material = rimMat;
      } else if (mn === 'brake' || mn === 'brakes') {
        m.material = caliperMat;
      } else if (mn === 'leds' || mn === 'lights' || matName === 'Turn_Signal_LED') {
        m.material = headEmissiveMat;
      } else if (mn === 'lights_red' || matName === 'Taillight_Glass') {
        m.material = tailEmissiveMat;
      } else if (mn === 'trim' || mn === 'carbon_fibre_trim' || mn === 'blue' || mn === 'yellow_trim') {
        if (isBugatti || isPolice || variant === 'bmwm4') {
          m.material = accentMat;
        }
      }
    }
  });

  // Collect wheel nodes AND preserve their original glTF X rotation (-Math.PI / 2)
  // so spinning wheels in useFrame NEVER flip flat sideways!
  ['wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr'].forEach((wn) => {
    const node = carModel.getObjectByName(wn);
    if (node) {
      node.userData.baseRotX = node.rotation.x;
      wheels.push(node);
    }
  });

  // Ground wheels strictly at y = 0 via Box3
  carModel.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(carModel);
  if (Number.isFinite(box.min.y)) {
    carModel.position.y = -box.min.y;
  }
  body.add(carModel);

  const topY = Number.isFinite(box.max.y) ? box.max.y - box.min.y : 1.24;

  // Signature detail accents on top of the real Ferrari GLB chassis
  if (isBugatti) {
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
    const wing = new THREE.Mesh(regGeo(new THREE.BoxGeometry(1.86, 0.05, 0.36)), accentMat);
    wing.position.set(0, topY - 0.14, -2.06);
    wing.rotation.x = -0.1;
    body.add(wing);
    [-0.58, 0.58].forEach((px) => {
      const p = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.05, 0.24, 0.16)), accentMat);
      p.position.set(px, topY - 0.28, -2.02);
      body.add(p);
    });
    const lip = new THREE.Mesh(regGeo(new THREE.BoxGeometry(1.96, 0.055, 0.26)), accentMat);
    lip.position.set(0, 0.2, 2.24);
    body.add(lip);
  }

  // Real flashing Police lightbar on Policía Nacional interceptors!
  let sirenRed: THREE.Mesh | undefined;
  let sirenBlue: THREE.Mesh | undefined;
  let sirenLight: THREE.PointLight | undefined;
  if (isPolice) {
    const barMount = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(1.12, 0.06, 0.22)),
      regMat(new THREE.MeshStandardMaterial({ color: '#0f172a', metalness: 0.7, roughness: 0.3 }))
    );
    barMount.position.set(0, topY + 0.04, -0.08);
    body.add(barMount);

    sirenRed = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(0.46, 0.09, 0.18)),
      regMat(
        new THREE.MeshStandardMaterial({
          color: '#ef4444',
          emissive: '#ef4444',
          emissiveIntensity: 0.3,
          toneMapped: false,
        })
      )
    );
    sirenRed.position.set(-0.28, topY + 0.09, -0.08);
    body.add(sirenRed);

    sirenBlue = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(0.46, 0.09, 0.18)),
      regMat(
        new THREE.MeshStandardMaterial({
          color: '#3b82f6',
          emissive: '#3b82f6',
          emissiveIntensity: 0.3,
          toneMapped: false,
        })
      )
    );
    sirenBlue.position.set(0.28, topY + 0.09, -0.08);
    body.add(sirenBlue);

    sirenLight = new THREE.PointLight('#3b82f6', 0, 26);
    sirenLight.position.set(0, topY + 0.65, -0.08);
    body.add(sirenLight);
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
  const fMat = regMat(
    new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.85, toneMapped: false })
  );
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
  const bfMat = regMat(
    new THREE.MeshBasicMaterial({ color: '#f97316', transparent: true, opacity: 0.92, toneMapped: false })
  );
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
    sirenRed,
    sirenBlue,
    sirenLight,
    headlights: [],
    taillights: [],
    dispose() {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}
