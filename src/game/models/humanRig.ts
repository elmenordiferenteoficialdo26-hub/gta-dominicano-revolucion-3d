import * as THREE from 'three';
import { ProceduralTextures } from '../textures';

export interface HumanAppearance {
  skinColor: string;
  shirtColor: string;
  jacketColor?: string;
  pantsColor: string;
  shoeColor: string;
  hairStyle: 'fade' | 'braids' | 'curls' | 'afro' | 'cap';
  hairColor: string;
  hasCap?: boolean;
  capColor?: string;
  hasGlasses?: boolean;
  glassesColor?: string;
  hasChain?: boolean;
  chainColor?: string;
  isCargo?: boolean;
  isOversize?: boolean;
  hasWatch?: boolean;
  prop?: 'mic' | 'guitar' | 'none';
}

export type HumanClipName =
  | 'idle'
  | 'walk'
  | 'run'
  | 'jump'
  | 'enter_vehicle'
  | 'exit_vehicle'
  | 'punch_right'
  | 'punch_left'
  | 'kick'
  | 'hit_react'
  | 'drive_car'
  | 'drive_moto'
  | 'dance'
  | 'dembow'
  | 'guitar';

export type HandPose = 'relaxed' | 'fist' | 'grip' | 'reach';

export interface HumanRig {
  root: THREE.Group;
  model: THREE.Group;
  skeleton: THREE.Skeleton;
  contactShadow: THREE.Mesh;
  baseGroundOffset: number;
  hips: THREE.Bone;
  spine: THREE.Bone;
  chest: THREE.Bone;
  head: THREE.Bone;
  jaw: THREE.Bone;
  leftHand: THREE.Bone;
  rightHand: THREE.Bone;
  leftFingers: THREE.Group[];
  rightFingers: THREE.Group[];
  leftThumb: THREE.Group;
  rightThumb: THREE.Group;
  leftSoleMarker: THREE.Object3D;
  rightSoleMarker: THREE.Object3D;
  handCurlSmooth: number;
  headYawSmooth: number;
  headPitchSmooth: number;
  mixer: THREE.AnimationMixer;
  actions: Record<HumanClipName, THREE.AnimationAction>;
  talkAction: THREE.AnimationAction;
  activeClip: HumanClipName;
  dispose: () => void;
}

export type HumanTextures = Pick<
  ProceduralTextures,
  'skinMap' | 'skinRoughness' | 'eyeIris' | 'contactShadow'
>;

// Scratch vectors (zero GC in render loop)
const _soleL = new THREE.Vector3();
const _soleR = new THREE.Vector3();

interface SkinRing {
  x: number;
  y: number;
  z: number;
  rx: number;
  rz: number;
  b0: number;
  b1: number;
  w0: number;
  w1: number;
}

// Build a smooth organic multi-ring BufferGeometry with vertex skin indices & weights!
function createSkinnedTube(rings: SkinRing[], radialSegs = 16): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const skinIndices: number[] = [];
  const skinWeights: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r];
    const v = r / Math.max(1, rings.length - 1);
    for (let s = 0; s <= radialSegs; s++) {
      const u = s / radialSegs;
      const theta = u * Math.PI * 2;
      const px = ring.x + Math.cos(theta) * ring.rx;
      const pz = ring.z + Math.sin(theta) * ring.rz;
      positions.push(px, ring.y, pz);
      uvs.push(u, v);
      skinIndices.push(ring.b0, ring.b1, 0, 0);
      skinWeights.push(ring.w0, ring.w1, 0, 0);
    }
  }

  const stride = radialSegs + 1;
  for (let r = 0; r < rings.length - 1; r++) {
    for (let s = 0; s < radialSegs; s++) {
      const a = r * stride + s;
      const b = a + 1;
      const c = (r + 1) * stride + s;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Helper for quaternion keyframe tracks baked from Euler XYZ
function qTrack(
  nodeName: string,
  times: number[],
  eulers: Array<[number, number, number]>
): THREE.QuaternionKeyframeTrack {
  const values: number[] = [];
  const q = new THREE.Quaternion();
  const e = new THREE.Euler(0, 0, 0, 'XYZ');
  for (let i = 0; i < eulers.length; i++) {
    e.set(eulers[i][0], eulers[i][1], eulers[i][2]);
    q.setFromEuler(e);
    values.push(q.x, q.y, q.z, q.w);
  }
  return new THREE.QuaternionKeyframeTrack(`${nodeName}.quaternion`, times, values);
}

function pTrack(
  nodeName: string,
  times: number[],
  positions: Array<[number, number, number]>
): THREE.VectorKeyframeTrack {
  const values: number[] = [];
  for (let i = 0; i < positions.length; i++) {
    values.push(positions[i][0], positions[i][1], positions[i][2]);
  }
  return new THREE.VectorKeyframeTrack(`${nodeName}.position`, times, values);
}

// Shared motion-capture-style AnimationClips driven purely by THREE.AnimationMixer!
let sharedClips: Record<HumanClipName, THREE.AnimationClip> | null = null;
let sharedTalkClip: THREE.AnimationClip | null = null;

function ensureClips() {
  if (sharedClips && sharedTalkClip) return { clips: sharedClips, talkClip: sharedTalkClip };

  // 1. IDLE (natural breathing, chest expand, relaxed weight shift, subtle glance)
  const idle = new THREE.AnimationClip('idle', 3.6, [
    pTrack('hips', [0, 0.9, 1.8, 2.7, 3.6], [
      [0, 0.94, 0], [0.01, 0.948, 0], [0, 0.94, 0], [-0.01, 0.948, 0], [0, 0.94, 0],
    ]),
    qTrack('spine', [0, 1.8, 3.6], [[0.01, -0.025, 0], [0.032, 0.025, 0], [0.01, -0.025, 0]]),
    qTrack('chest', [0, 1.8, 3.6], [[-0.02, 0.02, 0], [0.028, -0.02, 0], [-0.02, 0.02, 0]]),
    qTrack('neck', [0, 1.8, 3.6], [[0, 0.02, 0], [0.01, -0.02, 0], [0, 0.02, 0]]),
    qTrack('head', [0, 1.2, 2.6, 3.6], [[0, 0.04, 0], [-0.015, -0.05, 0], [0.012, 0.03, 0], [0, 0.04, 0]]),
    qTrack('leftUpperArm', [0, 1.8, 3.6], [[0.05, 0, 0.11], [0.08, 0, 0.13], [0.05, 0, 0.11]]),
    qTrack('rightUpperArm', [0, 1.8, 3.6], [[0.05, 0, -0.11], [0.08, 0, -0.13], [0.05, 0, -0.11]]),
    qTrack('leftForearm', [0, 3.6], [[-0.18, 0, 0], [-0.18, 0, 0]]),
    qTrack('rightForearm', [0, 3.6], [[-0.18, 0, 0], [-0.18, 0, 0]]),
    qTrack('leftThigh', [0, 3.6], [[0, 0, 0.025], [0, 0, 0.025]]),
    qTrack('rightThigh', [0, 3.6], [[0, 0, -0.025], [0, 0, -0.025]]),
    qTrack('leftShin', [0, 3.6], [[0.03, 0, 0], [0.03, 0, 0]]),
    qTrack('rightShin', [0, 3.6], [[0.03, 0, 0], [0.03, 0, 0]]),
    qTrack('leftFoot', [0, 3.6], [[0, 0, 0], [0, 0, 0]]),
    qTrack('rightFoot', [0, 3.6], [[0, 0, 0], [0, 0, 0]]),
  ]);

  // 2. WALK (realistic heel-to-toe gait with ankle roll, hip sway, counter-twist & arm swing)
  const wT = [0, 0.25, 0.5, 0.75, 1.0];
  const walk = new THREE.AnimationClip('walk', 1.0, [
    pTrack('hips', wT, [[0, 0.93, 0], [0, 0.968, 0], [0, 0.93, 0], [0, 0.968, 0], [0, 0.93, 0]]),
    qTrack('hips', wT, [[0, -0.07, 0.025], [0, 0, 0], [0, 0.07, -0.025], [0, 0, 0], [0, -0.07, 0.025]]),
    qTrack('spine', wT, [[0.04, 0.06, -0.02], [0.03, 0, 0], [0.04, -0.06, 0.02], [0.03, 0, 0], [0.04, 0.06, -0.02]]),
    qTrack('chest', wT, [[0.02, 0.07, 0], [0.02, 0, 0], [0.02, -0.07, 0], [0.02, 0, 0], [0.02, 0.07, 0]]),
    qTrack('head', wT, [[-0.02, -0.05, 0], [-0.01, 0, 0], [-0.02, 0.05, 0], [-0.01, 0, 0], [-0.02, -0.05, 0]]),
    qTrack('leftThigh', wT, [[0.46, 0, 0], [-0.06, 0, 0], [-0.46, 0, 0], [0.22, 0, 0], [0.46, 0, 0]]),
    qTrack('rightThigh', wT, [[-0.46, 0, 0], [0.22, 0, 0], [0.46, 0, 0], [-0.06, 0, 0], [-0.46, 0, 0]]),
    qTrack('leftShin', wT, [[0.08, 0, 0], [0.08, 0, 0], [0.58, 0, 0], [0.34, 0, 0], [0.08, 0, 0]]),
    qTrack('rightShin', wT, [[0.58, 0, 0], [0.34, 0, 0], [0.08, 0, 0], [0.08, 0, 0], [0.58, 0, 0]]),
    // Heel-to-toe ankle pitch roll!
    qTrack('leftFoot', wT, [[-0.22, 0, 0], [0.04, 0, 0], [0.28, 0, 0], [-0.08, 0, 0], [-0.22, 0, 0]]),
    qTrack('rightFoot', wT, [[0.28, 0, 0], [-0.08, 0, 0], [-0.22, 0, 0], [0.04, 0, 0], [0.28, 0, 0]]),
    qTrack('leftUpperArm', wT, [[-0.42, 0, 0.09], [0, 0, 0.09], [0.42, 0, 0.09], [0, 0, 0.09], [-0.42, 0, 0.09]]),
    qTrack('rightUpperArm', wT, [[0.42, 0, -0.09], [0, 0, -0.09], [-0.42, 0, -0.09], [0, 0, -0.09], [0.42, 0, -0.09]]),
    qTrack('leftForearm', wT, [[-0.44, 0, 0], [-0.26, 0, 0], [-0.14, 0, 0], [-0.28, 0, 0], [-0.44, 0, 0]]),
    qTrack('rightForearm', wT, [[-0.14, 0, 0], [-0.28, 0, 0], [-0.44, 0, 0], [-0.26, 0, 0], [-0.14, 0, 0]]),
  ]);

  // 3. RUN (fast agile athletic sprint with strong forward lean & toe push-off)
  const rT = [0, 0.16, 0.32, 0.48, 0.64];
  const run = new THREE.AnimationClip('run', 0.64, [
    pTrack('hips', rT, [[0, 0.92, 0], [0, 1.01, 0], [0, 0.92, 0], [0, 1.01, 0], [0, 0.92, 0]]),
    qTrack('hips', rT, [[0.08, -0.11, 0.03], [0.06, 0, 0], [0.08, 0.11, -0.03], [0.06, 0, 0], [0.08, -0.11, 0.03]]),
    qTrack('spine', rT, [[0.14, 0.09, -0.02], [0.12, 0, 0], [0.14, -0.09, 0.02], [0.12, 0, 0], [0.14, 0.09, -0.02]]),
    qTrack('chest', rT, [[0.11, 0.08, 0], [0.1, 0, 0], [0.11, -0.08, 0], [0.1, 0, 0], [0.11, 0.08, 0]]),
    qTrack('head', rT, [[-0.16, -0.05, 0], [-0.15, 0, 0], [-0.16, 0.05, 0], [-0.15, 0, 0], [-0.16, -0.05, 0]]),
    qTrack('leftThigh', rT, [[0.92, 0, 0], [0.08, 0, 0], [-0.88, 0, 0], [0.3, 0, 0], [0.92, 0, 0]]),
    qTrack('rightThigh', rT, [[-0.88, 0, 0], [0.3, 0, 0], [0.92, 0, 0], [0.08, 0, 0], [-0.88, 0, 0]]),
    qTrack('leftShin', rT, [[0.18, 0, 0], [0.32, 0, 0], [1.24, 0, 0], [0.78, 0, 0], [0.18, 0, 0]]),
    qTrack('rightShin', rT, [[1.24, 0, 0], [0.78, 0, 0], [0.18, 0, 0], [0.32, 0, 0], [1.24, 0, 0]]),
    qTrack('leftFoot', rT, [[-0.25, 0, 0], [0.1, 0, 0], [0.38, 0, 0], [-0.05, 0, 0], [-0.25, 0, 0]]),
    qTrack('rightFoot', rT, [[0.38, 0, 0], [-0.05, 0, 0], [-0.25, 0, 0], [0.1, 0, 0], [0.38, 0, 0]]),
    qTrack('leftUpperArm', rT, [[-0.92, 0, 0.1], [0, 0, 0.1], [0.92, 0, 0.1], [0, 0, 0.1], [-0.92, 0, 0.1]]),
    qTrack('rightUpperArm', rT, [[0.92, 0, -0.1], [0, 0, -0.1], [-0.92, 0, -0.1], [0, 0, -0.1], [0.92, 0, -0.1]]),
    qTrack('leftForearm', rT, [[-1.18, 0, 0], [-0.98, 0, 0], [-0.88, 0, 0], [-0.98, 0, 0], [-1.18, 0, 0]]),
    qTrack('rightForearm', rT, [[-0.88, 0, 0], [-0.98, 0, 0], [-1.18, 0, 0], [-0.98, 0, 0], [-0.88, 0, 0]]),
  ]);

  // 4. JUMP
  const jT = [0, 0.28, 0.6];
  const jump = new THREE.AnimationClip('jump', 0.6, [
    pTrack('hips', jT, [[0, 0.94, 0], [0, 0.99, 0], [0, 0.94, 0]]),
    qTrack('spine', jT, [[0.14, 0, 0], [0.06, 0, 0], [0.18, 0, 0]]),
    qTrack('chest', jT, [[0.04, 0, 0], [0.02, 0, 0], [0.08, 0, 0]]),
    qTrack('leftThigh', jT, [[-0.65, 0, 0.08], [-0.45, 0, 0.1], [-0.28, 0, 0.06]]),
    qTrack('rightThigh', jT, [[0.24, 0, -0.08], [-0.15, 0, -0.1], [-0.28, 0, -0.06]]),
    qTrack('leftShin', jT, [[1.15, 0, 0], [0.85, 0, 0], [0.32, 0, 0]]),
    qTrack('rightShin', jT, [[0.45, 0, 0], [0.55, 0, 0], [0.32, 0, 0]]),
    qTrack('leftUpperArm', jT, [[-0.75, 0, 0.45], [-0.55, 0, 0.65], [-0.25, 0, 0.3]]),
    qTrack('rightUpperArm', jT, [[0.35, 0, -0.45], [-0.55, 0, -0.65], [-0.25, 0, -0.3]]),
    qTrack('leftForearm', jT, [[-0.65, 0, 0], [-0.5, 0, 0], [-0.35, 0, 0]]),
    qTrack('rightForearm', jT, [[-0.65, 0, 0], [-0.5, 0, 0], [-0.35, 0, 0]]),
  ]);

  // 5. ENTER VEHICLE (reach hand to open door handle, pivot hips, duck head & step in!)
  const eT = [0, 0.18, 0.38, 0.62];
  const enter_vehicle = new THREE.AnimationClip('enter_vehicle', 0.62, [
    pTrack('hips', eT, [[0, 0.94, 0], [0, 0.9, 0.08], [0, 0.78, 0.16], [0, 0.62, 0.18]]),
    qTrack('spine', eT, [[0, 0, 0], [0.16, -0.12, 0], [0.28, 0.08, 0], [0.14, 0, 0]]),
    qTrack('chest', eT, [[0, 0, 0], [0.12, -0.18, 0], [0.18, 0.12, 0], [0.08, 0, 0]]),
    qTrack('head', eT, [[0, 0, 0], [0.08, 0.1, 0], [0.18, 0, 0], [0, 0, 0]]),
    qTrack('leftUpperArm', eT, [[0.04, 0, 0.1], [-0.95, 0.2, 0.22], [-0.75, 0.32, 0.18], [-1.05, 0.24, 0.15]]),
    qTrack('leftForearm', eT, [[-0.2, 0, 0], [-0.28, 0, 0], [-0.62, 0, 0], [-0.48, 0, 0]]),
    qTrack('rightUpperArm', eT, [[0.04, 0, -0.1], [-0.35, -0.1, -0.2], [-0.85, -0.22, -0.18], [-1.05, -0.24, -0.15]]),
    qTrack('rightForearm', eT, [[-0.2, 0, 0], [-0.55, 0, 0], [-0.65, 0, 0], [-0.48, 0, 0]]),
    qTrack('leftThigh', eT, [[0, 0, 0], [-0.42, 0, 0.1], [-1.05, 0, 0.12], [-1.32, 0, 0]]),
    qTrack('leftShin', eT, [[0, 0, 0], [0.65, 0, 0], [1.15, 0, 0], [1.12, 0, 0]]),
    qTrack('rightThigh', eT, [[0, 0, 0], [0.1, 0, 0], [-0.72, 0, 0], [-1.32, 0, 0]]),
    qTrack('rightShin', eT, [[0, 0, 0], [0.15, 0, 0], [0.9, 0, 0], [1.12, 0, 0]]),
  ]);

  // 6. EXIT VEHICLE (push door, swing legs out, stand upright!)
  const exT = [0, 0.22, 0.45];
  const exit_vehicle = new THREE.AnimationClip('exit_vehicle', 0.45, [
    pTrack('hips', exT, [[0, 0.68, 0], [0, 0.85, 0.08], [0, 0.94, 0]]),
    qTrack('spine', exT, [[0.22, 0.15, 0], [0.14, 0, 0], [0.02, 0, 0]]),
    qTrack('leftUpperArm', exT, [[-0.95, 0.2, 0.2], [-0.45, 0.1, 0.24], [0.05, 0, 0.11]]),
    qTrack('rightUpperArm', exT, [[-0.8, -0.2, -0.2], [-0.35, -0.1, -0.2], [0.05, 0, -0.11]]),
    qTrack('leftThigh', exT, [[-0.95, 0, 0.1], [-0.28, 0, 0.05], [0, 0, 0]]),
    qTrack('leftShin', exT, [[0.92, 0, 0], [0.28, 0, 0], [0.03, 0, 0]]),
    qTrack('rightThigh', exT, [[-0.82, 0, -0.08], [-0.22, 0, -0.05], [0, 0, 0]]),
    qTrack('rightShin', exT, [[0.85, 0, 0], [0.24, 0, 0], [0.03, 0, 0]]),
  ]);

  // 7. PUNCH RIGHT (explosive right cross with hip/chest torque, guard hand up!)
  const prT = [0, 0.09, 0.17, 0.3, 0.42];
  const punch_right = new THREE.AnimationClip('punch_right', 0.42, [
    pTrack('hips', prT, [[0, 0.92, 0], [0, 0.9, -0.04], [0, 0.91, 0.12], [0, 0.92, 0.04], [0, 0.94, 0]]),
    qTrack('hips', prT, [[0, -0.18, 0], [0, -0.45, 0], [0, 0.38, 0], [0, 0.16, 0], [0, 0, 0]]),
    qTrack('spine', prT, [[0.08, -0.1, 0], [0.08, -0.28, 0], [0.16, 0.36, 0], [0.1, 0.12, 0], [0.02, 0, 0]]),
    qTrack('chest', prT, [[0.06, -0.12, 0], [0.06, -0.32, 0], [0.14, 0.42, 0], [0.06, 0.14, 0], [0, 0, 0]]),
    qTrack('head', prT, [[-0.08, 0.25, 0], [-0.08, 0.55, 0], [-0.1, -0.58, 0], [-0.04, -0.22, 0], [0, 0, 0]]),
    qTrack('rightUpperArm', prT, [[-0.85, 0, -0.28], [-0.65, -0.32, -0.48], [-1.58, 0.12, -0.06], [-1.1, 0.05, -0.16], [-0.55, 0, -0.18]]),
    qTrack('rightForearm', prT, [[-1.55, 0, 0], [-1.72, 0, 0], [-0.08, 0, 0], [-0.95, 0, 0], [-1.15, 0, 0]]),
    qTrack('leftUpperArm', prT, [[-0.95, 0.25, 0.22], [-0.88, 0.28, 0.22], [-1.02, 0.35, 0.28], [-0.92, 0.25, 0.22], [-0.55, 0, 0.18]]),
    qTrack('leftForearm', prT, [[-1.7, 0, 0], [-1.72, 0, 0], [-1.85, 0, 0], [-1.62, 0, 0], [-1.15, 0, 0]]),
    qTrack('leftThigh', prT, [[-0.25, 0, 0.08], [-0.32, 0, 0.08], [-0.46, 0, 0.08], [-0.28, 0, 0.05], [0, 0, 0.03]]),
    qTrack('rightThigh', prT, [[0.25, 0, -0.08], [0.32, 0, -0.08], [0.42, 0, -0.08], [0.22, 0, -0.05], [0, 0, -0.03]]),
    qTrack('leftShin', prT, [[0.24, 0, 0], [0.32, 0, 0], [0.45, 0, 0], [0.24, 0, 0], [0.03, 0, 0]]),
    qTrack('rightShin', prT, [[0.18, 0, 0], [0.22, 0, 0], [0.15, 0, 0], [0.16, 0, 0], [0.03, 0, 0]]),
  ]);

  // 8. PUNCH LEFT (snappy left jab/hook combo follow-up!)
  const plT = [0, 0.08, 0.16, 0.29, 0.42];
  const punch_left = new THREE.AnimationClip('punch_left', 0.42, [
    pTrack('hips', plT, [[0, 0.92, 0], [0, 0.91, -0.03], [0, 0.91, 0.14], [0, 0.92, 0.04], [0, 0.94, 0]]),
    qTrack('hips', plT, [[0, 0.18, 0], [0, 0.42, 0], [0, -0.36, 0], [0, -0.14, 0], [0, 0, 0]]),
    qTrack('spine', plT, [[0.08, 0.12, 0], [0.08, 0.26, 0], [0.16, -0.34, 0], [0.08, -0.12, 0], [0.02, 0, 0]]),
    qTrack('chest', plT, [[0.06, 0.14, 0], [0.06, 0.3, 0], [0.14, -0.4, 0], [0.06, -0.12, 0], [0, 0, 0]]),
    qTrack('head', plT, [[-0.08, -0.25, 0], [-0.08, -0.5, 0], [-0.1, 0.54, 0], [-0.04, 0.18, 0], [0, 0, 0]]),
    qTrack('leftUpperArm', plT, [[-0.85, 0, 0.28], [-0.62, 0.3, 0.48], [-1.58, -0.12, 0.06], [-1.08, -0.05, 0.16], [-0.55, 0, 0.18]]),
    qTrack('leftForearm', plT, [[-1.55, 0, 0], [-1.72, 0, 0], [-0.08, 0, 0], [-0.95, 0, 0], [-1.15, 0, 0]]),
    qTrack('rightUpperArm', plT, [[-0.95, -0.25, -0.22], [-0.88, -0.28, -0.22], [-1.02, -0.35, -0.28], [-0.92, -0.25, -0.22], [-0.55, 0, -0.18]]),
    qTrack('rightForearm', plT, [[-1.7, 0, 0], [-1.72, 0, 0], [-1.85, 0, 0], [-1.62, 0, 0], [-1.15, 0, 0]]),
    qTrack('rightThigh', plT, [[-0.22, 0, -0.08], [-0.3, 0, -0.08], [-0.42, 0, -0.08], [-0.25, 0, -0.05], [0, 0, -0.03]]),
    qTrack('leftThigh', plT, [[0.22, 0, 0.08], [0.3, 0, 0.08], [0.38, 0, 0.08], [0.22, 0, 0.05], [0, 0, 0.03]]),
  ]);

  // 9. KICK (powerful front/roundhouse kick with high chamber, snap extension & counter-lean!)
  const kT = [0, 0.14, 0.24, 0.38, 0.56];
  const kick = new THREE.AnimationClip('kick', 0.56, [
    pTrack('hips', kT, [[0, 0.94, 0], [0, 0.92, 0], [0, 0.93, 0.08], [0, 0.92, 0.02], [0, 0.94, 0]]),
    qTrack('hips', kT, [[0, 0, 0], [-0.14, -0.22, 0.08], [-0.24, -0.32, 0.18], [-0.1, -0.14, 0.06], [0, 0, 0]]),
    qTrack('spine', kT, [[0, 0, 0], [-0.18, 0.12, -0.08], [-0.32, 0.22, -0.16], [-0.12, 0.08, -0.05], [0, 0, 0]]),
    qTrack('head', kT, [[0, 0, 0], [0.24, 0.08, 0], [0.38, 0.06, 0.06], [0.16, 0, 0], [0, 0, 0]]),
    qTrack('rightThigh', kT, [[0, 0, 0], [-1.25, -0.12, -0.16], [-1.62, -0.18, -0.22], [-0.95, -0.08, -0.12], [0, 0, -0.03]]),
    qTrack('rightShin', kT, [[0.04, 0, 0], [1.45, 0, 0], [0.08, 0, 0], [0.92, 0, 0], [0.04, 0, 0]]),
    qTrack('rightFoot', kT, [[0, 0, 0], [0.42, 0, 0], [-0.35, 0, 0], [0.2, 0, 0], [0, 0, 0]]),
    qTrack('leftThigh', kT, [[0, 0, 0.03], [0.08, 0, 0.05], [0.12, 0, 0.08], [0.05, 0, 0.04], [0, 0, 0.03]]),
    qTrack('leftUpperArm', kT, [[-0.5, 0, 0.2], [-0.85, 0.2, 0.42], [-0.35, 0.1, 0.65], [-0.65, 0.1, 0.3], [0.04, 0, 0.11]]),
    qTrack('rightUpperArm', kT, [[-0.5, 0, -0.2], [-0.95, -0.2, -0.45], [-0.25, -0.2, -0.68], [-0.55, -0.1, -0.32], [0.04, 0, -0.11]]),
    qTrack('leftForearm', kT, [[-1.0, 0, 0], [-1.35, 0, 0], [-1.15, 0, 0], [-1.05, 0, 0], [-0.18, 0, 0]]),
    qTrack('rightForearm', kT, [[-1.0, 0, 0], [-1.35, 0, 0], [-1.05, 0, 0], [-1.05, 0, 0], [-0.18, 0, 0]]),
  ]);

  // 10. HIT REACT (authentic physical recoil stagger when punched/kicked!)
  const hT = [0, 0.1, 0.26, 0.44];
  const hit_react = new THREE.AnimationClip('hit_react', 0.44, [
    pTrack('hips', hT, [[0, 0.94, 0], [0, 0.89, -0.12], [0, 0.91, -0.06], [0, 0.94, 0]]),
    qTrack('spine', hT, [[0, 0, 0], [-0.36, 0.28, 0.12], [-0.18, 0.12, 0.05], [0, 0, 0]]),
    qTrack('chest', hT, [[0, 0, 0], [-0.28, 0.22, 0.08], [-0.12, 0.08, 0.02], [0, 0, 0]]),
    qTrack('head', hT, [[0, 0, 0], [-0.42, -0.38, -0.18], [-0.18, -0.12, -0.06], [0, 0, 0]]),
    qTrack('leftUpperArm', hT, [[0.04, 0, 0.1], [-0.65, 0.2, 0.52], [-0.35, 0.1, 0.28], [0.04, 0, 0.1]]),
    qTrack('rightUpperArm', hT, [[0.04, 0, -0.1], [-0.55, -0.2, -0.58], [-0.3, -0.1, -0.32], [0.04, 0, -0.1]]),
    qTrack('leftThigh', hT, [[0, 0, 0], [0.35, 0, 0.08], [0.18, 0, 0.04], [0, 0, 0]]),
    qTrack('rightThigh', hT, [[0, 0, 0], [-0.28, 0, -0.06], [-0.12, 0, -0.03], [0, 0, 0]]),
  ]);

  // 11. DRIVE CAR (seated gripping steering wheel)
  const drive_car = new THREE.AnimationClip('drive_car', 1.0, [
    pTrack('hips', [0, 1], [[0, 0.58, 0], [0, 0.58, 0]]),
    qTrack('spine', [0, 1], [[0.1, 0, 0], [0.1, 0, 0]]),
    qTrack('chest', [0, 1], [[0.06, 0, 0], [0.06, 0, 0]]),
    qTrack('head', [0, 1], [[-0.08, 0, 0], [-0.08, 0, 0]]),
    qTrack('leftThigh', [0, 1], [[-1.35, 0, 0], [-1.35, 0, 0]]),
    qTrack('rightThigh', [0, 1], [[-1.35, 0, 0], [-1.35, 0, 0]]),
    qTrack('leftShin', [0, 1], [[1.15, 0, 0], [1.15, 0, 0]]),
    qTrack('rightShin', [0, 1], [[1.15, 0, 0], [1.15, 0, 0]]),
    qTrack('leftUpperArm', [0, 1], [[-1.08, 0.25, 0.14], [-1.08, 0.25, 0.14]]),
    qTrack('rightUpperArm', [0, 1], [[-1.08, -0.25, -0.14], [-1.08, -0.25, -0.14]]),
    qTrack('leftForearm', [0, 1], [[-0.5, 0, 0], [-0.5, 0, 0]]),
    qTrack('rightForearm', [0, 1], [[-0.5, 0, 0], [-0.5, 0, 0]]),
  ]);

  // 12. DRIVE MOTO (leaning forward gripping handlebars firmly!)
  const drive_moto = new THREE.AnimationClip('drive_moto', 1.0, [
    pTrack('hips', [0, 1], [[0, 0.86, 0], [0, 0.86, 0]]),
    qTrack('spine', [0, 1], [[0.2, 0, 0], [0.2, 0, 0]]),
    qTrack('chest', [0, 1], [[0.14, 0, 0], [0.14, 0, 0]]),
    qTrack('head', [0, 1], [[-0.24, 0, 0], [-0.24, 0, 0]]),
    qTrack('leftThigh', [0, 1], [[-0.74, 0, 0.28], [-0.74, 0, 0.28]]),
    qTrack('rightThigh', [0, 1], [[-0.74, 0, -0.28], [-0.74, 0, -0.28]]),
    qTrack('leftShin', [0, 1], [[1.15, 0, 0], [1.15, 0, 0]]),
    qTrack('rightShin', [0, 1], [[1.15, 0, 0], [1.15, 0, 0]]),
    qTrack('leftUpperArm', [0, 1], [[-1.02, 0.24, 0.22], [-1.02, 0.24, 0.22]]),
    qTrack('rightUpperArm', [0, 1], [[-1.02, -0.24, -0.22], [-1.02, -0.24, -0.22]]),
    qTrack('leftForearm', [0, 1], [[-0.48, 0, 0], [-0.48, 0, 0]]),
    qTrack('rightForearm', [0, 1], [[-0.48, 0, 0], [-0.48, 0, 0]]),
  ]);

  // 13. DANCE
  const dance = new THREE.AnimationClip('dance', 1.2, [
    pTrack('hips', [0, 0.3, 0.6, 0.9, 1.2], [[0, 0.92, 0], [0, 0.96, 0], [0, 0.92, 0], [0, 0.96, 0], [0, 0.92, 0]]),
    qTrack('spine', [0, 0.6, 1.2], [[0.04, 0.14, 0.06], [0.04, -0.14, -0.06], [0.04, 0.14, 0.06]]),
    qTrack('chest', [0, 0.6, 1.2], [[0.04, 0.12, 0.04], [0.04, -0.12, -0.04], [0.04, 0.12, 0.04]]),
    qTrack('head', [0, 0.3, 0.6, 0.9, 1.2], [[0.06, -0.12, 0], [-0.06, 0, 0], [0.06, 0.12, 0], [-0.06, 0, 0], [0.06, -0.12, 0]]),
    qTrack('leftUpperArm', [0, 0.6, 1.2], [[-0.65, 0.1, 0.35], [-0.25, 0.1, 0.35], [-0.65, 0.1, 0.35]]),
    qTrack('rightUpperArm', [0, 0.6, 1.2], [[-0.25, -0.1, -0.35], [-0.65, -0.1, -0.35], [-0.25, -0.1, -0.35]]),
    qTrack('leftForearm', [0, 1.2], [[-0.65, 0, 0], [-0.65, 0, 0]]),
    qTrack('rightForearm', [0, 1.2], [[-0.65, 0, 0], [-0.65, 0, 0]]),
    qTrack('leftThigh', [0, 0.6, 1.2], [[0.14, 0, 0.05], [-0.14, 0, 0.05], [0.14, 0, 0.05]]),
    qTrack('rightThigh', [0, 0.6, 1.2], [[-0.14, 0, -0.05], [0.14, 0, -0.05], [-0.14, 0, -0.05]]),
    qTrack('leftShin', [0, 1.2], [[0.14, 0, 0], [0.14, 0, 0]]),
    qTrack('rightShin', [0, 1.2], [[0.14, 0, 0], [0.14, 0, 0]]),
  ]);

  // 14. DEMBOW
  const dT = [0, 0.25, 0.5, 0.75, 1.0];
  const dembow = new THREE.AnimationClip('dembow', 1.0, [
    pTrack('hips', dT, [[0, 0.92, 0], [0, 0.97, 0], [0, 0.92, 0], [0, 0.97, 0], [0, 0.92, 0]]),
    qTrack('spine', dT, [[0.1, 0.1, 0.04], [0.14, 0, 0], [0.1, -0.1, -0.04], [0.14, 0, 0], [0.1, 0.1, 0.04]]),
    qTrack('chest', dT, [[0.08, 0.1, 0.03], [0.1, 0, 0], [0.08, -0.1, -0.03], [0.1, 0, 0], [0.08, 0.1, 0.03]]),
    qTrack('head', dT, [[0.12, 0.1, 0], [-0.1, 0, 0], [0.12, -0.1, 0], [-0.1, 0, 0], [0.12, 0.1, 0]]),
    qTrack('leftUpperArm', dT, [[-0.95, 0.3, 0.35], [-0.45, 0.3, 0.42], [-1.05, 0.3, 0.3], [-0.45, 0.3, 0.42], [-0.95, 0.3, 0.35]]),
    qTrack('leftForearm', dT, [[-0.85, 0, 0], [-0.6, 0, 0], [-0.85, 0, 0], [-0.6, 0, 0], [-0.85, 0, 0]]),
    qTrack('rightUpperArm', dT, [[-1.35, -0.2, -0.15], [-1.2, -0.2, -0.15], [-1.35, -0.2, -0.15], [-1.2, -0.2, -0.15], [-1.35, -0.2, -0.15]]),
    qTrack('rightForearm', dT, [[-1.05, 0, 0], [-1.05, 0, 0], [-1.05, 0, 0], [-1.05, 0, 0], [-1.05, 0, 0]]),
  ]);

  // 15. GUITAR
  const gT = [0, 0.2, 0.4, 0.6, 0.8];
  const guitar = new THREE.AnimationClip('guitar', 0.8, [
    pTrack('hips', gT, [[0, 0.94, 0], [0, 0.955, 0], [0, 0.94, 0], [0, 0.955, 0], [0, 0.94, 0]]),
    qTrack('spine', gT, [[0.06, 0.06, 0.02], [0.06, 0, 0], [0.06, -0.06, -0.02], [0.06, 0, 0], [0.06, 0.06, 0.02]]),
    qTrack('head', gT, [[0.14, 0.14, 0.04], [0.12, 0, 0], [0.14, -0.14, -0.04], [0.12, 0, 0], [0.14, 0.14, 0.04]]),
    qTrack('leftUpperArm', gT, [[-0.65, 0.42, 0.3], [-0.65, 0.42, 0.3], [-0.65, 0.42, 0.3], [-0.65, 0.42, 0.3], [-0.65, 0.42, 0.3]]),
    qTrack('leftForearm', gT, [[-0.75, 0, 0], [-0.75, 0, 0], [-0.75, 0, 0], [-0.75, 0, 0], [-0.75, 0, 0]]),
    qTrack('rightUpperArm', gT, [[-0.52, -0.25, -0.12], [-0.52, -0.25, -0.12], [-0.52, -0.25, -0.12], [-0.52, -0.25, -0.12], [-0.52, -0.25, -0.12]]),
    qTrack('rightForearm', gT, [[-0.55, 0, 0], [-1.05, 0, 0], [-0.55, 0, 0], [-1.05, 0, 0], [-0.55, 0, 0]]),
  ]);

  // 16. SPEAKING JAW LIP-SYNC CLIP (pure AnimationMixer keyframe curve!)
  const talkClip = new THREE.AnimationClip('talk', 0.9, [
    qTrack('jaw', [0, 0.14, 0.28, 0.42, 0.56, 0.72, 0.9], [
      [0, 0, 0], [0.22, 0, 0], [0.05, 0, 0], [0.26, 0, 0], [0.08, 0, 0], [0.18, 0, 0], [0, 0, 0],
    ]),
  ]);

  sharedClips = {
    idle,
    walk,
    run,
    jump,
    enter_vehicle,
    exit_vehicle,
    punch_right,
    punch_left,
    kick,
    hit_react,
    drive_car,
    drive_moto,
    dance,
    dembow,
    guitar,
  };
  sharedTalkClip = talkClip;
  return { clips: sharedClips, talkClip };
}

function buildArticulatedHand(skinMat: THREE.Material, isLeft: boolean) {
  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.072, 0.024), skinMat);
  palm.position.set(0, -0.036, 0);
  palm.castShadow = true;

  const fingers: THREE.Group[] = [];
  const fingerX = [-0.021, -0.007, 0.007, 0.021];
  const fingerLen = [0.044, 0.052, 0.049, 0.039];
  const fGeo = new THREE.CapsuleGeometry(0.0072, 0.036, 4, 6);

  for (let i = 0; i < 4; i++) {
    const fGroup = new THREE.Group();
    fGroup.position.set(fingerX[i], -0.068, 0.004);
    const fMesh = new THREE.Mesh(fGeo, skinMat);
    fMesh.scale.set(1, fingerLen[i] / 0.048, 1);
    fMesh.position.set(0, -fingerLen[i] * 0.45, 0);
    fGroup.add(fMesh);
    fingers.push(fGroup);
  }

  const side = isLeft ? 1 : -1;
  const thumb = new THREE.Group();
  thumb.position.set(side * 0.032, -0.04, 0.012);
  thumb.rotation.z = side * -0.58;
  const tMesh = new THREE.Mesh(fGeo, skinMat);
  tMesh.scale.set(1.15, 0.72, 1.15);
  tMesh.position.set(0, -0.018, 0);
  thumb.add(tMesh);

  return { palm, fingers, thumb };
}

export function createHumanRig(app: HumanAppearance, textures?: HumanTextures): HumanRig {
  const { clips, talkClip } = ensureClips();
  const geosToDispose: THREE.BufferGeometry[] = [];
  const matsToDispose: THREE.Material[] = [];

  const regGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geosToDispose.push(g);
    return g;
  };
  const makeMat = (
    params: THREE.MeshStandardMaterialParameters | THREE.MeshPhysicalMaterialParameters,
    phys = false
  ) => {
    const m = phys ? new THREE.MeshPhysicalMaterial(params) : new THREE.MeshStandardMaterial(params);
    matsToDispose.push(m);
    return m;
  };

  // Authentic PBR human skin material (roughness: 0.55, subtle warm sheen, pore texture)
  const skinMat = makeMat(
    {
      color: app.skinColor,
      map: textures?.skinMap,
      roughnessMap: textures?.skinRoughness,
      roughness: 0.55,
      metalness: 0.02,
      sheen: 0.35,
      sheenRoughness: 0.62,
      sheenColor: new THREE.Color(app.skinColor).lerp(new THREE.Color('#ffbfa8'), 0.4),
    },
    true
  );

  const shirtMat = makeMat({ color: app.shirtColor, roughness: 0.82, metalness: 0.02 });
  const jacketMat = app.jacketColor
    ? makeMat({ color: app.jacketColor, roughness: 0.54, metalness: 0.14 })
    : shirtMat;
  const pantsMat = makeMat({ color: app.pantsColor, roughness: 0.86, metalness: 0.0 });
  const shoeMat = makeMat({ color: app.shoeColor, roughness: 0.38, metalness: 0.08 });
  const soleMat = makeMat({ color: '#f8fafc', roughness: 0.68, metalness: 0.0 });
  const hairMat = makeMat({ color: app.hairColor, roughness: 0.78, metalness: 0.04 });
  const lipMat = makeMat(
    {
      color: new THREE.Color(app.skinColor).lerp(new THREE.Color('#8f3b3b'), 0.62),
      roughness: 0.36,
      clearcoat: 0.32,
    },
    true
  );
  const eyelidMat = makeMat({
    color: new THREE.Color(app.skinColor).multiplyScalar(0.84),
    roughness: 0.54,
  });
  const eyeMat = makeMat(
    textures?.eyeIris
      ? { map: textures.eyeIris, roughness: 0.06, metalness: 0.0, clearcoat: 1.0, clearcoatRoughness: 0.03 }
      : { color: '#f8fafc', roughness: 0.06, clearcoat: 1.0 },
    true
  );
  const scleraMat = makeMat({ color: '#f7f4f0', roughness: 0.08, clearcoat: 1.0 }, true);

  const root = new THREE.Group();

  // Contact shadow disc
  const shadowMat = makeMat({
    map: textures?.contactShadow,
    color: '#000000',
    transparent: true,
    opacity: textures?.contactShadow ? 0.6 : 0.32,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const shadowGeo = regGeo(new THREE.PlaneGeometry(0.95, 0.95));
  shadowGeo.rotateX(-Math.PI / 2);
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.position.y = 0.02;
  contactShadow.renderOrder = 2;
  root.add(contactShadow);

  const model = new THREE.Group();
  root.add(model);

  // BUILD REAL 18-BONE HUMANOID SKELETON
  const makeBone = (name: string, x: number, y: number, z: number, parent?: THREE.Object3D) => {
    const b = new THREE.Bone();
    b.name = name;
    b.position.set(x, y, z);
    if (parent) parent.add(b);
    return b;
  };

  const hips = makeBone('hips', 0, 0.94, 0, model);            // 0
  const spine = makeBone('spine', 0, 0.14, 0, hips);            // 1 (world 1.08)
  const chest = makeBone('chest', 0, 0.18, 0, spine);           // 2 (world 1.26)
  const neck = makeBone('neck', 0, 0.25, 0, chest);             // 3 (world 1.51)
  const head = makeBone('head', 0, 0.12, 0.01, neck);           // 4 (world 1.63)

  const leftUpperArm = makeBone('leftUpperArm', 0.215, 0.19, 0, chest);     // 5
  const leftForearm = makeBone('leftForearm', 0, -0.27, 0, leftUpperArm);   // 6
  const leftHand = makeBone('leftHand', 0, -0.25, 0, leftForearm);          // 7

  const rightUpperArm = makeBone('rightUpperArm', -0.215, 0.19, 0, chest);  // 8
  const rightForearm = makeBone('rightForearm', 0, -0.27, 0, rightUpperArm);// 9
  const rightHand = makeBone('rightHand', 0, -0.25, 0, rightForearm);       // 10

  const leftThigh = makeBone('leftThigh', 0.098, -0.04, 0, hips);           // 11
  const leftShin = makeBone('leftShin', 0, -0.42, 0, leftThigh);            // 12
  const leftFoot = makeBone('leftFoot', 0, -0.41, 0, leftShin);             // 13

  const rightThigh = makeBone('rightThigh', -0.098, -0.04, 0, hips);        // 14
  const rightShin = makeBone('rightShin', 0, -0.42, 0, rightThigh);         // 15
  const rightFoot = makeBone('rightFoot', 0, -0.41, 0, rightShin);          // 16

  const jaw = makeBone('jaw', 0, -0.046, 0.042, head);                      // 17

  const bones: THREE.Bone[] = [
    hips, spine, chest, neck, head,
    leftUpperArm, leftForearm, leftHand,
    rightUpperArm, rightForearm, rightHand,
    leftThigh, leftShin, leftFoot,
    rightThigh, rightShin, rightFoot,
    jaw,
  ];
  const skeleton = new THREE.Skeleton(bones);

  const attachSkinned = (geo: THREE.BufferGeometry, mat: THREE.Material) => {
    regGeo(geo);
    const sm = new THREE.SkinnedMesh(geo, mat);
    sm.castShadow = true;
    sm.receiveShadow = true;
    sm.frustumCulled = false;
    sm.add(hips);
    sm.bind(skeleton);
    return sm;
  };

  model.updateMatrixWorld(true);

  // 1. CONTINUOUS ORGANIC SKINNED TORSO (Pelvis -> Waist -> Chest -> Shoulders -> Neck base!)
  const os = app.isOversize ? 1.11 : 1.0;
  const torsoGeo = createSkinnedTube([
    { x: 0, y: 0.85, z: 0, rx: 0.145 * os, rz: 0.105 * os, b0: 0, b1: 0, w0: 1, w1: 0 },
    { x: 0, y: 0.94, z: 0, rx: 0.168 * os, rz: 0.118 * os, b0: 0, b1: 1, w0: 0.85, w1: 0.15 },
    { x: 0, y: 1.04, z: 0, rx: 0.155 * os, rz: 0.108 * os, b0: 0, b1: 1, w0: 0.35, w1: 0.65 },
    { x: 0, y: 1.14, z: 0, rx: 0.165 * os, rz: 0.112 * os, b0: 1, b1: 2, w0: 0.65, w1: 0.35 },
    { x: 0, y: 1.26, z: 0, rx: 0.188 * os, rz: 0.128 * os, b0: 1, b1: 2, w0: 0.25, w1: 0.75 },
    { x: 0, y: 1.38, z: 0, rx: 0.214 * os, rz: 0.132 * os, b0: 2, b1: 2, w0: 1, w1: 0 },
    { x: 0, y: 1.48, z: 0, rx: 0.175 * os, rz: 0.108 * os, b0: 2, b1: 3, w0: 0.8, w1: 0.2 },
    { x: 0, y: 1.52, z: 0, rx: 0.068, rz: 0.064, b0: 3, b1: 2, w0: 0.7, w1: 0.3 },
  ], 20);
  const torsoMesh = new THREE.SkinnedMesh(regGeo(torsoGeo), app.jacketColor ? jacketMat : shirtMat);
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  torsoMesh.frustumCulled = false;
  torsoMesh.bind(skeleton);
  model.add(torsoMesh);

  // Shirt front strip visible beneath open jacket!
  if (app.jacketColor) {
    const innerShirt = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.145, 0.48, 0.032)), shirtMat);
    innerShirt.position.set(0, 0.08, 0.114);
    chest.add(innerShirt);
  }

  // 2. CONTINUOUS ORGANIC SKINNED ARMS (smooth elbow bend!)
  const makeArmMesh = (isLeft: boolean) => {
    const x = isLeft ? 0.215 : -0.215;
    const bU = isLeft ? 5 : 8;
    const bF = isLeft ? 6 : 9;
    const bH = isLeft ? 7 : 10;
    const geo = createSkinnedTube([
      { x, y: 1.47, z: 0, rx: 0.064, rz: 0.064, b0: 2, b1: bU, w0: 0.45, w1: 0.55 },
      { x, y: 1.38, z: 0, rx: 0.058, rz: 0.058, b0: bU, b1: bU, w0: 1, w1: 0 },
      { x, y: 1.24, z: 0, rx: 0.05, rz: 0.05, b0: bU, b1: bF, w0: 0.75, w1: 0.25 },
      { x, y: 1.18, z: 0, rx: 0.047, rz: 0.047, b0: bU, b1: bF, w0: 0.5, w1: 0.5 },
      { x, y: 1.12, z: 0, rx: 0.046, rz: 0.046, b0: bU, b1: bF, w0: 0.25, w1: 0.75 },
      { x, y: 0.99, z: 0, rx: 0.038, rz: 0.038, b0: bF, b1: bH, w0: 0.85, w1: 0.15 },
      { x, y: 0.93, z: 0, rx: 0.034, rz: 0.032, b0: bF, b1: bH, w0: 0.5, w1: 0.5 },
    ], 14);
    const mesh = new THREE.SkinnedMesh(regGeo(geo), app.jacketColor ? jacketMat : skinMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.bind(skeleton);
    model.add(mesh);
  };
  makeArmMesh(true);
  makeArmMesh(false);

  // Short-sleeve cap when no jacket (wider drop-shoulder sleeve for oversize urban tees!)
  if (!app.jacketColor) {
    const slR = app.isOversize ? 0.082 : 0.068;
    const slL = app.isOversize ? 0.21 : 0.15;
    [leftUpperArm, rightUpperArm].forEach((b) => {
      const sleeve = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(slR, slR * 0.88, slL, 14)), shirtMat);
      sleeve.position.set(0, app.isOversize ? -0.07 : -0.045, 0);
      b.add(sleeve);
    });
  }

  // 3. CONTINUOUS ORGANIC SKINNED LEGS (smooth knee bend!)
  const makeLegMesh = (isLeft: boolean) => {
    const x = isLeft ? 0.098 : -0.098;
    const bT = isLeft ? 11 : 14;
    const bS = isLeft ? 12 : 15;
    const bFt = isLeft ? 13 : 16;
    const geo = createSkinnedTube([
      { x, y: 0.93, z: 0, rx: 0.092, rz: 0.092, b0: 0, b1: bT, w0: 0.45, w1: 0.55 },
      { x, y: 0.82, z: 0, rx: 0.088, rz: 0.088, b0: bT, b1: bT, w0: 1, w1: 0 },
      { x, y: 0.64, z: 0, rx: 0.072, rz: 0.072, b0: bT, b1: bT, w0: 0.92, w1: 0.08 },
      { x, y: 0.48, z: 0, rx: 0.062, rz: 0.064, b0: bT, b1: bS, w0: 0.5, w1: 0.5 },
      { x, y: 0.34, z: 0, rx: 0.064, rz: 0.066, b0: bS, b1: bS, w0: 1, w1: 0 },
      { x, y: 0.14, z: 0, rx: 0.046, rz: 0.048, b0: bS, b1: bFt, w0: 0.85, w1: 0.15 },
      { x, y: 0.07, z: 0, rx: 0.044, rz: 0.046, b0: bS, b1: bFt, w0: 0.35, w1: 0.65 },
    ], 16);
    const mesh = new THREE.SkinnedMesh(regGeo(geo), pantsMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.bind(skeleton);
    model.add(mesh);

    if (app.isCargo) {
      const pocket = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.032, 0.13, 0.11)), pantsMat);
      pocket.position.set(isLeft ? 0.086 : -0.086, -0.22, 0);
      (isLeft ? leftThigh : rightThigh).add(pocket);
    }
  };
  makeLegMesh(true);
  makeLegMesh(false);

  // Belt & gold buckle on hips
  const belt = new THREE.Mesh(
    regGeo(new THREE.CylinderGeometry(0.168, 0.168, 0.042, 18)),
    makeMat({ color: '#18181b', roughness: 0.32, metalness: 0.38 })
  );
  belt.scale.set(1.03, 1, 0.72);
  belt.position.set(0, 0.075, 0);
  hips.add(belt);
  const buckle = new THREE.Mesh(
    regGeo(new THREE.BoxGeometry(0.056, 0.044, 0.025)),
    makeMat({ color: '#facc15', roughness: 0.18, metalness: 0.92 })
  );
  buckle.position.set(0, 0.075, 0.125);
  hips.add(buckle);

  // Iced Silver / Gold Cuban Chain + Round Medallion + Luxury Wristwatch (metalness: 0.9, roughness: 0.15)
  if (app.hasChain) {
    const chainCol = app.chainColor || '#e2e8f0';
    const chainMat = makeMat({ color: chainCol, roughness: 0.15, metalness: 0.9, clearcoat: 0.85 }, true);
    const linkGeo = regGeo(new THREE.TorusGeometry(0.092, 0.013, 10, 22));
    const c1 = new THREE.Mesh(linkGeo, chainMat);
    c1.position.set(0, 0.185, app.isOversize ? 0.054 : 0.042);
    c1.rotation.x = Math.PI * 0.4;
    const c2 = new THREE.Mesh(linkGeo, chainMat);
    c2.scale.set(1.24, 1.32, 1.18);
    c2.position.set(0, 0.125, app.isOversize ? 0.082 : 0.068);
    c2.rotation.x = Math.PI * 0.35;
    const medallion = new THREE.Mesh(
      regGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.012, 18)),
      makeMat({ color: '#f8fafc', roughness: 0.12, metalness: 0.94, clearcoat: 1.0 })
    );
    medallion.rotation.x = Math.PI / 2;
    medallion.position.set(0, 0.042, app.isOversize ? 0.168 : 0.15);
    const bezel = new THREE.Mesh(
      regGeo(new THREE.TorusGeometry(0.034, 0.0055, 8, 18)),
      chainMat
    );
    bezel.position.set(0, 0.042, app.isOversize ? 0.169 : 0.151);
    chest.add(c1, c2, medallion, bezel);
  }

  // Metallic wristwatch on left wrist
  if (app.hasWatch || app.hasChain) {
    const watchMat = makeMat({ color: app.chainColor || '#e2e8f0', roughness: 0.15, metalness: 0.9 }, true);
    const watchBand = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.042, 0.042, 0.024, 14)), watchMat);
    watchBand.position.set(0, -0.215, 0);
    const watchDial = new THREE.Mesh(
      regGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.012, 14)),
      makeMat({ color: '#0f172a', roughness: 0.1, metalness: 0.5, clearcoat: 1.0 })
    );
    watchDial.rotation.z = Math.PI / 2;
    watchDial.position.set(0.04, -0.215, 0);
    leftForearm.add(watchBand, watchDial);
  }

  // Neck cylinder
  const neckMesh = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.049, 0.058, 0.14, 14)), skinMat);
  neckMesh.position.set(0, 0.05, 0);
  neck.add(neckMesh);

  // HEAD, EXPRESSIVE EYES, NOSE, SPEAKING JAW/LIPS & VOLUMINOUS HAIR
  const headGeo = regGeo(new THREE.LatheGeometry([
    new THREE.Vector2(0.005, -0.12),
    new THREE.Vector2(0.046, -0.112),
    new THREE.Vector2(0.075, -0.08),
    new THREE.Vector2(0.096, -0.04),
    new THREE.Vector2(0.105, 0.006),
    new THREE.Vector2(0.106, 0.054),
    new THREE.Vector2(0.087, 0.1),
    new THREE.Vector2(0.048, 0.128),
    new THREE.Vector2(0.005, 0.134),
  ], 24));
  headGeo.scale(0.95, 1.0, 1.06);
  const skull = new THREE.Mesh(headGeo, skinMat);
  skull.castShadow = true;
  head.add(skull);

  // Nose
  const nBridge = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.02, 0.044, 0.028)), skinMat);
  nBridge.position.set(0, 0.0, 0.108);
  nBridge.rotation.x = -0.2;
  const nTip = new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.0155, 10, 10)), skinMat);
  nTip.scale.set(1.15, 0.82, 1.0);
  nTip.position.set(0, -0.022, 0.122);
  const nosL = new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.0085, 8, 8)), skinMat);
  nosL.position.set(0.014, -0.025, 0.114);
  const nosR = nosL.clone();
  nosR.position.x = -0.014;
  head.add(nBridge, nTip, nosL, nosR);

  // Upper Lip (fixed) & Lower Lip (mounted on articulated `jaw` bone for speaking lip-sync!)
  const upperLip = new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.024, 10, 8)), lipMat);
  upperLip.scale.set(1.18, 0.34, 0.58);
  upperLip.position.set(0, -0.054, 0.101);
  head.add(upperLip);

  const lowerLip = new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.025, 10, 8)), lipMat);
  lowerLip.scale.set(1.08, 0.42, 0.64);
  lowerLip.position.set(0, -0.02, 0.056);
  jaw.add(lowerLip);

  // Ears (+ diamond stud earrings matching the cover protagonist!)
  const earGeo = regGeo(new THREE.SphereGeometry(0.026, 10, 8));
  earGeo.scale(0.42, 1.08, 0.72);
  const earL = new THREE.Mesh(earGeo, skinMat);
  earL.position.set(0.102, 0.002, -0.004);
  const earR = new THREE.Mesh(earGeo, skinMat);
  earR.position.set(-0.102, 0.002, -0.004);
  head.add(earL, earR);
  if (app.hasChain) {
    const studMat = makeMat({ color: '#ffffff', roughness: 0.05, metalness: 0.95, emissive: '#e0f2fe', emissiveIntensity: 0.28 });
    const studGeo = regGeo(new THREE.OctahedronGeometry(0.007, 0));
    const sL = new THREE.Mesh(studGeo, studMat);
    sL.position.set(0.108, -0.015, 0.004);
    const sR = new THREE.Mesh(studGeo, studMat);
    sR.position.set(-0.108, -0.015, 0.004);
    head.add(sL, sR);
  }

  // Realistic 3D Eyes (glossy sclera + detailed iris + eyelids + brows!)
  const irisGeo = regGeo(new THREE.CircleGeometry(0.0165, 16));
  const browGeo = regGeo(new THREE.BoxGeometry(0.038, 0.0075, 0.012));
  [-0.035, 0.035].forEach((ex) => {
    const eyeball = new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.0175, 12, 10)), scleraMat);
    eyeball.scale.set(1.06, 0.84, 0.76);
    eyeball.position.set(ex, 0.022, 0.094);
    const irisDisc = new THREE.Mesh(irisGeo, eyeMat);
    irisDisc.scale.set(1.0, 0.86, 1.0);
    irisDisc.position.set(ex, 0.022, 0.108);
    const lidTop = new THREE.Mesh(regGeo(new THREE.TorusGeometry(0.017, 0.0038, 6, 12, Math.PI)), eyelidMat);
    lidTop.position.set(ex, 0.023, 0.102);
    lidTop.rotation.x = 0.25;
    const brow = new THREE.Mesh(browGeo, hairMat);
    brow.position.set(ex, 0.046, 0.105);
    brow.rotation.z = ex > 0 ? -0.1 : 0.1;
    brow.rotation.y = ex > 0 ? 0.18 : -0.18;
    head.add(eyeball, irisDisc, lidTop, brow);
  });

  if (app.hasGlasses) {
    const fMat = makeMat({ color: '#111827', roughness: 0.22, metalness: 0.88 });
    const lMat = makeMat({
      color: app.glassesColor || '#0f172a', roughness: 0.06, metalness: 0.62,
      clearcoat: 1.0, transparent: true, opacity: 0.56,
    }, true);
    const l1 = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.048, 0.03, 0.008)), lMat);
    l1.position.set(0.036, 0.022, 0.12);
    const l2 = l1.clone();
    l2.position.x = -0.036;
    const br = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.028, 0.007, 0.009)), fMat);
    br.position.set(0, 0.027, 0.121);
    head.add(l1, l2, br);
  }

  // Voluminous 3D Dominican Hairstyles (fade, braids, curls, afro!)
  const hairBase = new THREE.Mesh(
    regGeo(new THREE.SphereGeometry(0.108, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52)),
    hairMat
  );
  hairBase.scale.set(0.96, 1.02, 1.08);
  hairBase.position.set(0, 0.036, -0.006);
  head.add(hairBase);

  if (app.hairStyle === 'fade') {
    const top = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.088, 0.095, 0.032, 14)), hairMat);
    top.scale.set(0.95, 1, 1.06);
    top.position.set(0, 0.118, 0.004);
    head.add(top);
  } else if (app.hairStyle === 'braids') {
    // Back cornrow braids
    for (let i = -3; i <= 3; i++) {
      const braid = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.011, 0.009, 0.22, 6)), hairMat);
      braid.position.set(i * 0.026, -0.024, -0.098 + Math.abs(i) * 0.012);
      braid.rotation.x = 0.24;
      head.add(braid);
    }
    // Signature face-framing hanging front braids matching the cover protagonist!
    [-1, 1].forEach((side) => {
      const b1 = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.008, 0.006, 0.24, 6)), hairMat);
      b1.position.set(side * 0.098, -0.048, 0.042);
      b1.rotation.z = side * 0.08;
      b1.rotation.x = 0.08;
      const b2 = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.0075, 0.0055, 0.21, 6)), hairMat);
      b2.position.set(side * 0.108, -0.042, 0.008);
      b2.rotation.z = side * 0.11;
      head.add(b1, b2);
    });
  } else if (app.hairStyle === 'curls') {
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const curl = new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.031, 8, 8)), hairMat);
      curl.position.set(Math.cos(a) * 0.072, 0.112 + (i % 2) * 0.016, Math.sin(a) * 0.07 - 0.008);
      head.add(curl);
    }
  } else if (app.hairStyle === 'afro') {
    const afroMain = new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.148, 18, 14)), hairMat);
    afroMain.scale.set(1.06, 0.96, 1.04);
    afroMain.position.set(0, 0.078, -0.02);
    head.add(afroMain);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const puff = new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.056, 8, 8)), hairMat);
      puff.position.set(Math.cos(a) * 0.098, 0.1 + (i % 2) * 0.025, Math.sin(a) * 0.095 - 0.022);
      head.add(puff);
    }
  }

  if (app.hasCap) {
    const capMat = makeMat({ color: app.capColor || '#0f172a', roughness: 0.72, metalness: 0.05 });
    const crown = new THREE.Mesh(
      regGeo(new THREE.SphereGeometry(0.113, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5)),
      capMat
    );
    crown.scale.set(0.99, 1.06, 1.12);
    crown.position.set(0, 0.042, -0.005);
    crown.castShadow = true;
    // Crisp flat-brim streetwear visor + embroidered white front emblem!
    const visor = new THREE.Mesh(
      regGeo(new THREE.CylinderGeometry(0.118, 0.118, 0.012, 20, 1, false, -Math.PI * 0.4, Math.PI * 0.8)),
      capMat
    );
    visor.position.set(0, 0.058, 0.072);
    visor.rotation.x = 0.03;
    visor.castShadow = true;
    const emblem = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(0.042, 0.038, 0.008)),
      makeMat({ color: '#f8fafc', roughness: 0.45, metalness: 0.08 })
    );
    emblem.position.set(0, 0.104, 0.112);
    emblem.rotation.x = -0.34;
    head.add(crown, visor, emblem);
  }

  // Articulated 5-finger hands!
  const lh = buildArticulatedHand(skinMat, true);
  leftHand.add(lh.palm, lh.thumb, ...lh.fingers);
  const rh = buildArticulatedHand(skinMat, false);
  rightHand.add(rh.palm, rh.thumb, ...rh.fingers);

  // Props (Mic / Guitar)
  if (app.prop === 'mic') {
    const mic = new THREE.Group();
    const handle = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.014, 0.012, 0.17, 10)), makeMat({ color: '#18181b', roughness: 0.35, metalness: 0.6 }));
    const grille = new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.026, 12, 10)), makeMat({ color: '#d4af37', roughness: 0.22, metalness: 0.92 }));
    grille.position.set(0, 0.1, 0);
    mic.add(handle, grille);
    mic.position.set(0, -0.055, 0.032);
    mic.rotation.x = Math.PI * 0.38;
    rightHand.add(mic);
  } else if (app.prop === 'guitar') {
    const guitar = new THREE.Group();
    const woodMat = makeMat({ color: '#92400e', roughness: 0.32, metalness: 0.12 });
    const b1 = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.16, 0.16, 0.07, 18)), woodMat);
    b1.rotation.x = Math.PI / 2;
    const b2 = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.12, 0.12, 0.07, 16)), woodMat);
    b2.rotation.x = Math.PI / 2;
    b2.position.set(0.15, 0.08, 0);
    const gNeck = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.46, 0.042, 0.025)), makeMat({ color: '#451a03', roughness: 0.55 }));
    gNeck.position.set(0.42, 0.22, 0.01);
    gNeck.rotation.z = 0.45;
    guitar.add(b1, b2, gNeck);
    guitar.position.set(-0.08, -0.04, 0.21);
    guitar.rotation.z = -0.15;
    chest.add(guitar);
  }

  // Sneakers attached directly to foot bones (with exact sole bottom markers!)
  const makeFoot = (bone: THREE.Bone) => {
    const sole = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.098, 0.028, 0.245)), soleMat);
    sole.position.set(0, -0.046, 0.056);
    sole.castShadow = true;
    const upperGeo = regGeo(new THREE.SphereGeometry(0.066, 12, 10));
    upperGeo.scale(0.86, 0.72, 1.75);
    const upper = new THREE.Mesh(upperGeo, shoeMat);
    upper.position.set(0, -0.014, 0.06);
    upper.castShadow = true;
    const heel = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.088, 0.058, 0.045)), shirtMat);
    heel.position.set(0, -0.01, -0.048);
    bone.add(sole, upper, heel);
    const marker = new THREE.Object3D();
    marker.position.set(0, -0.06, 0.04);
    bone.add(marker);
    return marker;
  };
  const leftSoleMarker = makeFoot(leftFoot);
  const rightSoleMarker = makeFoot(rightFoot);

  // Attach real THREE.AnimationMixer to model!
  const mixer = new THREE.AnimationMixer(model);
  const actions = {} as Record<HumanClipName, THREE.AnimationAction>;
  (Object.keys(clips) as HumanClipName[]).forEach((name) => {
    const act = mixer.clipAction(clips[name]);
    const isOneShot =
      name === 'punch_right' ||
      name === 'punch_left' ||
      name === 'kick' ||
      name === 'hit_react' ||
      name === 'enter_vehicle' ||
      name === 'exit_vehicle';
    if (isOneShot) {
      act.setLoop(THREE.LoopOnce, 1);
      act.clampWhenFinished = true;
    }
    actions[name] = act;
  });
  actions.idle.play();

  // Lip-sync talking action running additively on jaw bone!
  const talkAction = mixer.clipAction(talkClip);
  talkAction.setEffectiveWeight(0);
  talkAction.play();

  mixer.update(0);

  // Automatic Box3 Grounding so shoe soles sit EXACTLY on y = 0!
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const baseGroundOffset = -box.min.y;
  model.position.y = baseGroundOffset;

  // Keep reference to avoid unused helper warning
  void attachSkinned;

  return {
    root,
    model,
    skeleton,
    contactShadow,
    baseGroundOffset,
    hips,
    spine,
    chest,
    head,
    jaw,
    leftHand,
    rightHand,
    leftFingers: lh.fingers,
    rightFingers: rh.fingers,
    leftThumb: lh.thumb,
    rightThumb: rh.thumb,
    leftSoleMarker,
    rightSoleMarker,
    handCurlSmooth: 0.18,
    headYawSmooth: 0,
    headPitchSmooth: 0,
    mixer,
    actions,
    talkAction,
    activeClip: 'idle',
    dispose() {
      mixer.stopAllAction();
      geosToDispose.forEach((g) => g.dispose());
      matsToDispose.forEach((m) => m.dispose());
    },
  };
}

// Smooth crossFadeTo(next, 0.25, true) AnimationMixer updater + 5-finger hand pose + lip sync + sole grounding!
export function updateHumanAnimation(
  rig: HumanRig,
  mode: HumanClipName,
  dt: number,
  speedRatio = 1,
  headYawTarget = 0,
  headPitchTarget = 0,
  isSpeaking = false
) {
  const isDriving = mode === 'drive_car' || mode === 'drive_moto';
  rig.contactShadow.visible = !isDriving;

  if (rig.activeClip !== mode) {
    const prev = rig.actions[rig.activeClip];
    const next = rig.actions[mode];
    const isFastCombat =
      mode === 'punch_right' || mode === 'punch_left' || mode === 'kick' || mode === 'hit_react';
    next.reset().setEffectiveTimeScale(1).play();
    prev.crossFadeTo(next, isFastCombat ? 0.1 : 0.25, true);
    rig.activeClip = mode;
  }

  rig.actions[mode].timeScale =
    mode === 'walk' || mode === 'run' ? Math.max(0.55, speedRatio) : 1.0;

  // Lip-sync jaw animation weight when NPC speaks!
  const targetTalkW = isSpeaking ? 1.0 : 0.0;
  const curTalkW = rig.talkAction.getEffectiveWeight();
  rig.talkAction.setEffectiveWeight(THREE.MathUtils.damp(curTalkW, targetTalkW, 10, dt));

  rig.mixer.update(dt);

  // Articulated 5-finger hand pose curl (open -> reach -> grip -> tight fist!)
  const targetCurl =
    mode === 'punch_right' || mode === 'punch_left' || mode === 'kick'
      ? 1.48 // tight closed fist!
      : mode === 'drive_car' || mode === 'drive_moto'
      ? 1.12 // firm wheel/handlebar grip!
      : mode === 'enter_vehicle' || mode === 'exit_vehicle'
      ? 0.55 // reaching/opening car door!
      : 0.22; // relaxed natural hand!
  rig.handCurlSmooth = THREE.MathUtils.damp(rig.handCurlSmooth, targetCurl, 14, dt);
  for (let i = 0; i < 4; i++) {
    rig.leftFingers[i].rotation.x = rig.handCurlSmooth;
    rig.rightFingers[i].rotation.x = rig.handCurlSmooth;
  }
  rig.leftThumb.rotation.x = rig.handCurlSmooth * 0.55;
  rig.rightThumb.rotation.x = rig.handCurlSmooth * 0.55;

  // Smooth additive head look-at tracking
  if (!isDriving && mode !== 'hit_react') {
    rig.headYawSmooth = THREE.MathUtils.damp(
      rig.headYawSmooth,
      THREE.MathUtils.clamp(headYawTarget, -0.58, 0.58),
      7.5,
      dt
    );
    rig.headPitchSmooth = THREE.MathUtils.damp(
      rig.headPitchSmooth,
      THREE.MathUtils.clamp(headPitchTarget, -0.22, 0.22),
      7.5,
      dt
    );
    rig.head.rotation.y += rig.headYawSmooth;
    rig.head.rotation.x += rig.headPitchSmooth;
  }

  // Dynamic foot-sole grounding clamp so planted shoe NEVER sinks below ground!
  if (!isDriving && mode !== 'jump') {
    rig.root.updateMatrixWorld(true);
    rig.leftSoleMarker.getWorldPosition(_soleL);
    rig.rightSoleMarker.getWorldPosition(_soleR);
    const lowestSoleWorldY = Math.min(_soleL.y, _soleR.y);
    const deltaToFloor = rig.root.position.y - lowestSoleWorldY;
    rig.model.position.y = THREE.MathUtils.damp(
      rig.model.position.y,
      rig.model.position.y + deltaToFloor,
      24,
      dt
    );
  } else {
    rig.model.position.y = THREE.MathUtils.damp(rig.model.position.y, rig.baseGroundOffset, 12, dt);
  }
}
