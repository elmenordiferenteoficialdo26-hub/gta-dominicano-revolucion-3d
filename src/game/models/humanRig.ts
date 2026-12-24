import * as THREE from 'three';
import { ProceduralTextures } from '../textures';

export interface HumanAppearance {
  skinColor: string;
  shirtColor: string;
  jacketColor?: string;
  pantsColor: string;
  shoeColor: string;
  hairStyle: 'fade' | 'braids' | 'curls' | 'cap';
  hairColor: string;
  hasCap?: boolean;
  capColor?: string;
  hasGlasses?: boolean;
  glassesColor?: string;
  hasChain?: boolean;
  chainColor?: string;
  isCargo?: boolean;
  prop?: 'mic' | 'guitar' | 'none';
}

export type HumanAnimMode =
  | 'idle'
  | 'walk'
  | 'run'
  | 'jump'
  | 'dance'
  | 'drive_car'
  | 'drive_moto'
  | 'guitar'
  | 'dembow';

export type HumanClipName = 'idle' | 'walk' | 'run' | 'jump' | 'dance' | 'dembow' | 'guitar';

export interface HumanRig {
  root: THREE.Group;
  model: THREE.Group;
  contactShadow: THREE.Mesh;
  baseGroundOffset: number;
  hip: THREE.Group;
  spine: THREE.Group;
  head: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  leftSoleMarker: THREE.Object3D;
  rightSoleMarker: THREE.Object3D;
  headYawSmooth: number;
  headPitchSmooth: number;
  mixer: THREE.AnimationMixer;
  actions: Record<HumanClipName, THREE.AnimationAction>;
  activeClip: HumanClipName;
  dispose: () => void;
}

export type HumanTextures = Pick<
  ProceduralTextures,
  'skinMap' | 'skinRoughness' | 'eyeIris' | 'contactShadow'
>;

// Reusable scratch vectors (zero GC in render loop!)
const _soleL = new THREE.Vector3();
const _soleR = new THREE.Vector3();

// Shared sculpted anatomical geometries
const sharedGeos: {
  torso?: THREE.LatheGeometry;
  pelvis?: THREE.LatheGeometry;
  upperArm?: THREE.LatheGeometry;
  foreArm?: THREE.LatheGeometry;
  thigh?: THREE.LatheGeometry;
  shin?: THREE.LatheGeometry;
  head?: THREE.LatheGeometry;
  neck?: THREE.CylinderGeometry;
  palm?: THREE.BoxGeometry;
  finger?: THREE.CapsuleGeometry;
  shoeUpper?: THREE.SphereGeometry;
  shoeSole?: THREE.BoxGeometry;
  chainLink?: THREE.TorusGeometry;
  shadowPlane?: THREE.PlaneGeometry;
} = {};

function ensureSharedGeos() {
  if (sharedGeos.torso) return;

  sharedGeos.torso = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.01, 0.0),
      new THREE.Vector2(0.145, 0.01),
      new THREE.Vector2(0.155, 0.14),
      new THREE.Vector2(0.175, 0.28),
      new THREE.Vector2(0.205, 0.42),
      new THREE.Vector2(0.185, 0.5),
      new THREE.Vector2(0.072, 0.53),
    ],
    18
  );
  sharedGeos.torso.scale(1.06, 1.0, 0.68);

  sharedGeos.pelvis = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.01, -0.09),
      new THREE.Vector2(0.145, -0.06),
      new THREE.Vector2(0.16, 0.02),
      new THREE.Vector2(0.148, 0.1),
      new THREE.Vector2(0.01, 0.11),
    ],
    16
  );
  sharedGeos.pelvis.scale(1.05, 1.0, 0.72);

  sharedGeos.upperArm = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.044, -0.28),
      new THREE.Vector2(0.052, -0.18),
      new THREE.Vector2(0.06, -0.06),
      new THREE.Vector2(0.056, 0.02),
      new THREE.Vector2(0.01, 0.045),
    ],
    12
  );

  sharedGeos.foreArm = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.032, -0.25),
      new THREE.Vector2(0.042, -0.12),
      new THREE.Vector2(0.046, -0.01),
      new THREE.Vector2(0.01, 0.02),
    ],
    12
  );

  sharedGeos.thigh = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.058, -0.42),
      new THREE.Vector2(0.072, -0.24),
      new THREE.Vector2(0.088, -0.06),
      new THREE.Vector2(0.08, 0.03),
      new THREE.Vector2(0.01, 0.05),
    ],
    14
  );

  sharedGeos.shin = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.042, -0.41),
      new THREE.Vector2(0.052, -0.28),
      new THREE.Vector2(0.064, -0.14),
      new THREE.Vector2(0.056, -0.01),
      new THREE.Vector2(0.01, 0.02),
    ],
    14
  );

  // Sculpted anatomical head contour (chin -> tapered jaw -> cheekbones -> rounded cranium)
  sharedGeos.head = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.005, -0.122),
      new THREE.Vector2(0.044, -0.114), // chin
      new THREE.Vector2(0.074, -0.082), // jawline
      new THREE.Vector2(0.095, -0.042), // cheeks
      new THREE.Vector2(0.104, 0.005),  // zygomatic / temples
      new THREE.Vector2(0.105, 0.052),  // forehead
      new THREE.Vector2(0.086, 0.098),  // upper cranium
      new THREE.Vector2(0.048, 0.126),  // crown
      new THREE.Vector2(0.005, 0.132),
    ],
    22
  );
  sharedGeos.head.scale(0.95, 1.0, 1.06);

  sharedGeos.neck = new THREE.CylinderGeometry(0.049, 0.058, 0.13, 14);
  sharedGeos.palm = new THREE.BoxGeometry(0.052, 0.072, 0.024);
  sharedGeos.finger = new THREE.CapsuleGeometry(0.0085, 0.042, 4, 6);
  sharedGeos.shoeUpper = new THREE.SphereGeometry(0.066, 12, 10);
  sharedGeos.shoeUpper.scale(0.86, 0.72, 1.75);
  sharedGeos.shoeSole = new THREE.BoxGeometry(0.096, 0.028, 0.245);
  sharedGeos.chainLink = new THREE.TorusGeometry(0.082, 0.011, 8, 18);
  sharedGeos.shadowPlane = new THREE.PlaneGeometry(0.95, 0.95);
  sharedGeos.shadowPlane.rotateX(-Math.PI / 2);
}

function quatTrack(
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

function posTrack(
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

let sharedClips: Record<HumanClipName, THREE.AnimationClip> | null = null;

function ensureSharedClips(): Record<HumanClipName, THREE.AnimationClip> {
  if (sharedClips) return sharedClips;

  // 1. IDLE (natural relaxed breathing, weight shift, micro glance)
  const idleClip = new THREE.AnimationClip('idle', 3.2, [
    posTrack('hip', [0, 0.8, 1.6, 2.4, 3.2], [
      [0, 0.94, 0], [0.008, 0.948, 0], [0, 0.94, 0], [-0.008, 0.948, 0], [0, 0.94, 0],
    ]),
    quatTrack('spine', [0, 1.6, 3.2], [[0.015, -0.03, 0], [0.04, 0.03, 0], [0.015, -0.03, 0]]),
    quatTrack('head', [0, 0.9, 2.2, 3.2], [[0, 0.04, 0], [-0.015, -0.05, 0], [0.01, 0.03, 0], [0, 0.04, 0]]),
    quatTrack('leftShoulder', [0, 1.6, 3.2], [[0.04, 0, 0.09], [0.07, 0, 0.11], [0.04, 0, 0.09]]),
    quatTrack('rightShoulder', [0, 1.6, 3.2], [[0.04, 0, -0.09], [0.07, 0, -0.11], [0.04, 0, -0.09]]),
    quatTrack('leftElbow', [0, 3.2], [[-0.2, 0, 0], [-0.2, 0, 0]]),
    quatTrack('rightElbow', [0, 3.2], [[-0.2, 0, 0], [-0.2, 0, 0]]),
    quatTrack('leftHip', [0, 3.2], [[0, 0, 0.03], [0, 0, 0.03]]),
    quatTrack('rightHip', [0, 3.2], [[0, 0, -0.03], [0, 0, -0.03]]),
    quatTrack('leftKnee', [0, 3.2], [[0.02, 0, 0], [0.02, 0, 0]]),
    quatTrack('rightKnee', [0, 3.2], [[0.02, 0, 0], [0.02, 0, 0]]),
  ]);

  // 2. WALK (realistic human gait with knee lift, pelvis counter-rotation & synchronized arm swing)
  const walkT = [0, 0.25, 0.5, 0.75, 1.0];
  const walkClip = new THREE.AnimationClip('walk', 1.0, [
    posTrack('hip', walkT, [
      [0, 0.94, 0], [0, 0.97, 0], [0, 0.94, 0], [0, 0.97, 0], [0, 0.94, 0],
    ]),
    quatTrack('hip', walkT, [[0, -0.06, 0.02], [0, 0, 0], [0, 0.06, -0.02], [0, 0, 0], [0, -0.06, 0.02]]),
    quatTrack('spine', walkT, [[0.06, 0.09, -0.02], [0.05, 0, 0], [0.06, -0.09, 0.02], [0.05, 0, 0], [0.06, 0.09, -0.02]]),
    quatTrack('head', walkT, [[-0.02, -0.03, 0], [-0.01, 0, 0], [-0.02, 0.03, 0], [-0.01, 0, 0], [-0.02, -0.03, 0]]),
    quatTrack('leftHip', walkT, [[0.46, 0, 0], [-0.04, 0, 0], [-0.46, 0, 0], [0.18, 0, 0], [0.46, 0, 0]]),
    quatTrack('rightHip', walkT, [[-0.46, 0, 0], [0.18, 0, 0], [0.46, 0, 0], [-0.04, 0, 0], [-0.46, 0, 0]]),
    quatTrack('leftKnee', walkT, [[0.08, 0, 0], [0.08, 0, 0], [0.56, 0, 0], [0.32, 0, 0], [0.08, 0, 0]]),
    quatTrack('rightKnee', walkT, [[0.56, 0, 0], [0.32, 0, 0], [0.08, 0, 0], [0.08, 0, 0], [0.56, 0, 0]]),
    quatTrack('leftShoulder', walkT, [[-0.42, 0, 0.08], [0, 0, 0.08], [0.42, 0, 0.08], [0, 0, 0.08], [-0.42, 0, 0.08]]),
    quatTrack('rightShoulder', walkT, [[0.42, 0, -0.08], [0, 0, -0.08], [-0.42, 0, -0.08], [0, 0, -0.08], [0.42, 0, -0.08]]),
    quatTrack('leftElbow', walkT, [[-0.42, 0, 0], [-0.24, 0, 0], [-0.14, 0, 0], [-0.28, 0, 0], [-0.42, 0, 0]]),
    quatTrack('rightElbow', walkT, [[-0.14, 0, 0], [-0.28, 0, 0], [-0.42, 0, 0], [-0.24, 0, 0], [-0.14, 0, 0]]),
  ]);

  // 3. RUN (fast agile athletic stride with forward lean & high knee drive)
  const runT = [0, 0.16, 0.32, 0.48, 0.64];
  const runClip = new THREE.AnimationClip('run', 0.64, [
    posTrack('hip', runT, [
      [0, 0.94, 0], [0, 1.02, 0], [0, 0.94, 0], [0, 1.02, 0], [0, 0.94, 0],
    ]),
    quatTrack('hip', runT, [[0.06, -0.1, 0.03], [0.05, 0, 0], [0.06, 0.1, -0.03], [0.05, 0, 0], [0.06, -0.1, 0.03]]),
    quatTrack('spine', runT, [[0.24, 0.12, -0.02], [0.22, 0, 0], [0.24, -0.12, 0.02], [0.22, 0, 0], [0.24, 0.12, -0.02]]),
    quatTrack('head', runT, [[-0.14, -0.04, 0], [-0.14, 0, 0], [-0.14, 0.04, 0], [-0.14, 0, 0], [-0.14, -0.04, 0]]),
    quatTrack('leftHip', runT, [[0.92, 0, 0], [0.1, 0, 0], [-0.88, 0, 0], [0.28, 0, 0], [0.92, 0, 0]]),
    quatTrack('rightHip', runT, [[-0.88, 0, 0], [0.28, 0, 0], [0.92, 0, 0], [0.1, 0, 0], [-0.88, 0, 0]]),
    quatTrack('leftKnee', runT, [[0.18, 0, 0], [0.35, 0, 0], [1.22, 0, 0], [0.75, 0, 0], [0.18, 0, 0]]),
    quatTrack('rightKnee', runT, [[1.22, 0, 0], [0.75, 0, 0], [0.18, 0, 0], [0.35, 0, 0], [1.22, 0, 0]]),
    quatTrack('leftShoulder', runT, [[-0.9, 0, 0.1], [0, 0, 0.1], [0.9, 0, 0.1], [0, 0, 0.1], [-0.9, 0, 0.1]]),
    quatTrack('rightShoulder', runT, [[0.9, 0, -0.1], [0, 0, -0.1], [-0.9, 0, -0.1], [0, 0, -0.1], [0.9, 0, -0.1]]),
    quatTrack('leftElbow', runT, [[-1.12, 0, 0], [-0.96, 0, 0], [-0.85, 0, 0], [-0.96, 0, 0], [-1.12, 0, 0]]),
    quatTrack('rightElbow', runT, [[-0.85, 0, 0], [-0.96, 0, 0], [-1.12, 0, 0], [-0.96, 0, 0], [-0.85, 0, 0]]),
  ]);

  // 4. JUMP (athletic GTA jump pose with knee tuck & balancing arms)
  const jT = [0, 0.28, 0.6];
  const jumpClip = new THREE.AnimationClip('jump', 0.6, [
    posTrack('hip', jT, [[0, 0.94, 0], [0, 0.98, 0], [0, 0.94, 0]]),
    quatTrack('spine', jT, [[0.14, 0, 0], [0.06, 0, 0], [0.18, 0, 0]]),
    quatTrack('head', jT, [[-0.08, 0, 0], [0, 0, 0], [0.04, 0, 0]]),
    quatTrack('leftHip', jT, [[-0.65, 0, 0.08], [-0.45, 0, 0.1], [-0.28, 0, 0.06]]),
    quatTrack('rightHip', jT, [[0.24, 0, -0.08], [-0.15, 0, -0.1], [-0.28, 0, -0.06]]),
    quatTrack('leftKnee', jT, [[1.15, 0, 0], [0.85, 0, 0], [0.32, 0, 0]]),
    quatTrack('rightKnee', jT, [[0.45, 0, 0], [0.55, 0, 0], [0.32, 0, 0]]),
    quatTrack('leftShoulder', jT, [[-0.75, 0, 0.45], [-0.55, 0, 0.65], [-0.25, 0, 0.3]]),
    quatTrack('rightShoulder', jT, [[0.35, 0, -0.45], [-0.55, 0, -0.65], [-0.25, 0, -0.3]]),
    quatTrack('leftElbow', jT, [[-0.65, 0, 0], [-0.5, 0, 0], [-0.35, 0, 0]]),
    quatTrack('rightElbow', jT, [[-0.65, 0, 0], [-0.5, 0, 0], [-0.35, 0, 0]]),
  ]);

  // 5. DEMBOW
  const dT = [0, 0.25, 0.5, 0.75, 1.0];
  const dembowClip = new THREE.AnimationClip('dembow', 1.0, [
    posTrack('hip', dT, [[0, 0.92, 0], [0, 0.97, 0], [0, 0.92, 0], [0, 0.97, 0], [0, 0.92, 0]]),
    quatTrack('spine', dT, [[0.18, 0.16, 0.06], [0.24, 0, 0], [0.18, -0.16, -0.06], [0.24, 0, 0], [0.18, 0.16, 0.06]]),
    quatTrack('head', dT, [[0.14, 0.1, 0], [-0.1, 0, 0], [0.14, -0.1, 0], [-0.1, 0, 0], [0.14, 0.1, 0]]),
    quatTrack('leftShoulder', dT, [[-0.95, 0.3, 0.35], [-0.45, 0.3, 0.42], [-1.05, 0.3, 0.3], [-0.45, 0.3, 0.42], [-0.95, 0.3, 0.35]]),
    quatTrack('leftElbow', dT, [[-0.85, 0, 0], [-0.6, 0, 0], [-0.85, 0, 0], [-0.6, 0, 0], [-0.85, 0, 0]]),
    quatTrack('rightShoulder', dT, [[-1.35, -0.2, -0.15], [-1.2, -0.2, -0.15], [-1.35, -0.2, -0.15], [-1.2, -0.2, -0.15], [-1.35, -0.2, -0.15]]),
    quatTrack('rightElbow', dT, [[-1.05, 0, 0], [-1.05, 0, 0], [-1.05, 0, 0], [-1.05, 0, 0], [-1.05, 0, 0]]),
    quatTrack('leftHip', dT, [[0.16, 0, 0.06], [0, 0, 0.06], [-0.16, 0, 0.06], [0, 0, 0.06], [0.16, 0, 0.06]]),
    quatTrack('rightHip', dT, [[-0.16, 0, -0.06], [0, 0, -0.06], [0.16, 0, -0.06], [0, 0, -0.06], [-0.16, 0, -0.06]]),
    quatTrack('leftKnee', dT, [[0.2, 0, 0], [0.08, 0, 0], [0.2, 0, 0], [0.08, 0, 0], [0.2, 0, 0]]),
    quatTrack('rightKnee', dT, [[0.2, 0, 0], [0.08, 0, 0], [0.2, 0, 0], [0.08, 0, 0], [0.2, 0, 0]]),
  ]);

  // 6. DANCE
  const danceClip = new THREE.AnimationClip('dance', 1.2, [
    posTrack('hip', [0, 0.3, 0.6, 0.9, 1.2], [[0, 0.92, 0], [0, 0.96, 0], [0, 0.92, 0], [0, 0.96, 0], [0, 0.92, 0]]),
    quatTrack('spine', [0, 0.6, 1.2], [[0.06, 0.22, 0.09], [0.06, -0.22, -0.09], [0.06, 0.22, 0.09]]),
    quatTrack('head', [0, 0.3, 0.6, 0.9, 1.2], [[0.08, -0.14, 0], [-0.08, 0, 0], [0.08, 0.14, 0], [-0.08, 0, 0], [0.08, -0.14, 0]]),
    quatTrack('leftShoulder', [0, 0.6, 1.2], [[-0.65, 0.1, 0.35], [-0.25, 0.1, 0.35], [-0.65, 0.1, 0.35]]),
    quatTrack('rightShoulder', [0, 0.6, 1.2], [[-0.25, -0.1, -0.35], [-0.65, -0.1, -0.35], [-0.25, -0.1, -0.35]]),
    quatTrack('leftElbow', [0, 1.2], [[-0.65, 0, 0], [-0.65, 0, 0]]),
    quatTrack('rightElbow', [0, 1.2], [[-0.65, 0, 0], [-0.65, 0, 0]]),
    quatTrack('leftHip', [0, 0.6, 1.2], [[0.14, 0, 0.05], [-0.14, 0, 0.05], [0.14, 0, 0.05]]),
    quatTrack('rightHip', [0, 0.6, 1.2], [[-0.14, 0, -0.05], [0.14, 0, -0.05], [-0.14, 0, -0.05]]),
    quatTrack('leftKnee', [0, 1.2], [[0.14, 0, 0], [0.14, 0, 0]]),
    quatTrack('rightKnee', [0, 1.2], [[0.14, 0, 0], [0.14, 0, 0]]),
  ]);

  // 7. GUITAR
  const gT = [0, 0.2, 0.4, 0.6, 0.8];
  const guitarClip = new THREE.AnimationClip('guitar', 0.8, [
    posTrack('hip', gT, [[0, 0.94, 0], [0, 0.955, 0], [0, 0.94, 0], [0, 0.955, 0], [0, 0.94, 0]]),
    quatTrack('spine', gT, [[0.08, 0.08, 0.03], [0.08, 0, 0], [0.08, -0.08, -0.02], [0.08, 0, 0], [0.08, 0.08, 0.03]]),
    quatTrack('head', gT, [[0.14, 0.14, 0.04], [0.12, 0, 0], [0.14, -0.14, -0.04], [0.12, 0, 0], [0.14, 0.14, 0.04]]),
    quatTrack('leftShoulder', gT, [[-0.65, 0.42, 0.3], [-0.65, 0.42, 0.3], [-0.65, 0.42, 0.3], [-0.65, 0.42, 0.3], [-0.65, 0.42, 0.3]]),
    quatTrack('leftElbow', gT, [[-0.75, 0, 0], [-0.75, 0, 0], [-0.75, 0, 0], [-0.75, 0, 0], [-0.75, 0, 0]]),
    quatTrack('rightShoulder', gT, [[-0.52, -0.25, -0.12], [-0.52, -0.25, -0.12], [-0.52, -0.25, -0.12], [-0.52, -0.25, -0.12], [-0.52, -0.25, -0.12]]),
    quatTrack('rightElbow', gT, [[-0.55, 0, 0], [-1.05, 0, 0], [-0.55, 0, 0], [-1.05, 0, 0], [-0.55, 0, 0]]),
  ]);

  sharedClips = {
    idle: idleClip,
    walk: walkClip,
    run: runClip,
    jump: jumpClip,
    dance: danceClip,
    dembow: dembowClip,
    guitar: guitarClip,
  };
  return sharedClips;
}

function createHand(skinMat: THREE.Material, isLeft: boolean): THREE.Group {
  const hand = new THREE.Group();
  const palm = new THREE.Mesh(sharedGeos.palm!, skinMat);
  palm.position.set(0, -0.036, 0);
  palm.castShadow = true;
  hand.add(palm);

  const fingerX = [-0.02, -0.007, 0.007, 0.02];
  const fingerLen = [0.88, 1.02, 0.96, 0.78];
  const fingerCurl = [0.22, 0.18, 0.25, 0.34];

  for (let i = 0; i < 4; i++) {
    const f = new THREE.Mesh(sharedGeos.finger!, skinMat);
    f.scale.set(1, fingerLen[i], 1);
    f.position.set(fingerX[i], -0.092 - (fingerLen[i] - 1) * 0.015, 0.008);
    f.rotation.x = fingerCurl[i];
    hand.add(f);
  }

  const thumb = new THREE.Mesh(sharedGeos.finger!, skinMat);
  thumb.scale.set(1.15, 0.76, 1.15);
  const side = isLeft ? 1 : -1;
  thumb.position.set(side * 0.034, -0.048, 0.016);
  thumb.rotation.z = side * -0.62;
  thumb.rotation.x = 0.28;
  hand.add(thumb);

  return hand;
}

function createSneaker(
  shoeMat: THREE.Material,
  soleMat: THREE.Material,
  accentMat: THREE.Material
): { foot: THREE.Group; soleMarker: THREE.Object3D } {
  const foot = new THREE.Group();
  const sole = new THREE.Mesh(sharedGeos.shoeSole!, soleMat);
  sole.position.set(0, -0.044, 0.055);
  sole.castShadow = true;
  foot.add(sole);

  const upper = new THREE.Mesh(sharedGeos.shoeUpper!, shoeMat);
  upper.position.set(0, -0.012, 0.06);
  upper.castShadow = true;
  foot.add(upper);

  const heel = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.058, 0.045), accentMat);
  heel.position.set(0, -0.008, -0.048);
  foot.add(heel);

  const tongue = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.042, 0.05), soleMat);
  tongue.position.set(0, 0.02, 0.055);
  tongue.rotation.x = -0.35;
  foot.add(tongue);

  // Exact bottom center marker of sneaker sole for dynamic anti-sink foot clamping!
  const soleMarker = new THREE.Object3D();
  soleMarker.position.set(0, -0.058, 0.04);
  foot.add(soleMarker);

  return { foot, soleMarker };
}

export function createHumanRig(app: HumanAppearance, textures?: HumanTextures): HumanRig {
  ensureSharedGeos();
  const clips = ensureSharedClips();

  const matsToDispose: THREE.Material[] = [];
  const makeMat = (
    params: THREE.MeshStandardMaterialParameters | THREE.MeshPhysicalMaterialParameters,
    phys = false
  ) => {
    const m = phys ? new THREE.MeshPhysicalMaterial(params) : new THREE.MeshStandardMaterial(params);
    matsToDispose.push(m);
    return m;
  };

  // Real PBR textured skin with micro-pores & natural sheen
  const skinMat = makeMat(
    {
      color: app.skinColor,
      map: textures?.skinMap,
      roughnessMap: textures?.skinRoughness,
      roughness: 0.62,
      metalness: 0.02,
      sheen: 0.35,
      sheenRoughness: 0.6,
      sheenColor: new THREE.Color(app.skinColor).lerp(new THREE.Color('#ffbfa8'), 0.38),
    },
    true
  );

  const shirtMat = makeMat({ color: app.shirtColor, roughness: 0.84, metalness: 0.02 });
  const jacketMat = app.jacketColor
    ? makeMat({ color: app.jacketColor, roughness: 0.56, metalness: 0.14 })
    : shirtMat;
  const pantsMat = makeMat({ color: app.pantsColor, roughness: 0.88, metalness: 0.0 });
  const shoeMat = makeMat({ color: app.shoeColor, roughness: 0.38, metalness: 0.08 });
  const soleMat = makeMat({ color: '#f8fafc', roughness: 0.68, metalness: 0.0 });
  const hairMat = makeMat({ color: app.hairColor, roughness: 0.78, metalness: 0.04 });
  const lipMat = makeMat(
    { color: new THREE.Color(app.skinColor).lerp(new THREE.Color('#8c3c3c'), 0.58), roughness: 0.38, clearcoat: 0.25 },
    true
  );
  const eyelidMat = makeMat({ color: new THREE.Color(app.skinColor).multiplyScalar(0.84), roughness: 0.55 });

  // Glossy cornea/sclera eye material using procedural iris texture!
  const eyeMat = makeMat(
    textures?.eyeIris
      ? {
          map: textures.eyeIris,
          roughness: 0.08,
          metalness: 0.0,
          clearcoat: 1.0,
          clearcoatRoughness: 0.04,
        }
      : { color: '#f8fafc', roughness: 0.08, clearcoat: 1.0 },
    true
  );
  const scleraSideMat = makeMat({ color: '#f5f3ef', roughness: 0.1, clearcoat: 0.9 }, true);

  const root = new THREE.Group();

  // Contact shadow disc placed directly at local ground y = 0.018!
  const shadowMat = makeMat({
    map: textures?.contactShadow,
    color: '#000000',
    transparent: true,
    opacity: textures?.contactShadow ? 0.62 : 0.32,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const contactShadow = new THREE.Mesh(sharedGeos.shadowPlane!, shadowMat);
  contactShadow.position.y = 0.02;
  contactShadow.renderOrder = 2;
  root.add(contactShadow);

  // Articulated character container (auto-grounded via Box3().setFromObject(model)!)
  const model = new THREE.Group();
  root.add(model);

  const hip = new THREE.Group();
  hip.name = 'hip';
  hip.position.set(0, 0.94, 0);
  model.add(hip);

  const pelvis = new THREE.Mesh(sharedGeos.pelvis!, pantsMat);
  pelvis.castShadow = true;
  hip.add(pelvis);

  const belt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.156, 0.156, 0.04, 16),
    makeMat({ color: '#18181b', roughness: 0.32, metalness: 0.38 })
  );
  belt.scale.set(1.06, 1, 0.72);
  belt.position.set(0, 0.085, 0);
  hip.add(belt);

  const buckle = new THREE.Mesh(
    new THREE.BoxGeometry(0.055, 0.044, 0.025),
    makeMat({ color: '#facc15', roughness: 0.18, metalness: 0.92 })
  );
  buckle.position.set(0, 0.085, 0.118);
  hip.add(buckle);

  const spine = new THREE.Group();
  spine.name = 'spine';
  spine.position.set(0, 0.09, 0);
  hip.add(spine);

  const torso = new THREE.Mesh(sharedGeos.torso!, shirtMat);
  torso.castShadow = true;
  torso.receiveShadow = true;
  spine.add(torso);

  if (app.jacketColor) {
    const jacketLeft = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.44, 0.25), jacketMat);
    jacketLeft.position.set(0.12, 0.26, -0.01);
    jacketLeft.castShadow = true;
    spine.add(jacketLeft);

    const jacketRight = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.44, 0.25), jacketMat);
    jacketRight.position.set(-0.12, 0.26, -0.01);
    jacketRight.castShadow = true;
    spine.add(jacketRight);

    const jacketBack = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.45, 0.08), jacketMat);
    jacketBack.position.set(0, 0.265, -0.105);
    jacketBack.castShadow = true;
    spine.add(jacketBack);
  }

  if (app.hasChain) {
    const goldMat = makeMat(
      { color: app.chainColor || '#fbbf24', roughness: 0.16, metalness: 0.95 },
      true
    );
    const chain = new THREE.Mesh(sharedGeos.chainLink!, goldMat);
    chain.position.set(0, 0.465, 0.028);
    chain.rotation.x = Math.PI * 0.42;
    spine.add(chain);

    const chain2 = new THREE.Mesh(sharedGeos.chainLink!, goldMat);
    chain2.scale.set(1.22, 1.28, 1.15);
    chain2.position.set(0, 0.42, 0.052);
    chain2.rotation.x = Math.PI * 0.36;
    spine.add(chain2);

    const pendant = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.032, 0),
      makeMat({ color: '#fef08a', roughness: 0.08, metalness: 0.98, emissive: '#ca8a04', emissiveIntensity: 0.25 })
    );
    pendant.scale.set(1, 1.2, 0.45);
    pendant.position.set(0, 0.335, 0.145);
    spine.add(pendant);
  }

  const neck = new THREE.Mesh(sharedGeos.neck!, skinMat);
  neck.position.set(0, 0.565, 0);
  neck.castShadow = true;
  spine.add(neck);

  // SCULPTED REALISTIC HEAD & FACE
  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, 0.688, 0.01);
  spine.add(head);

  const skull = new THREE.Mesh(sharedGeos.head!, skinMat);
  skull.castShadow = true;
  head.add(skull);

  // Sculpted Nose (bridge + rounded tip + nostril wings)
  const noseBridge = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.044, 0.028), skinMat);
  noseBridge.position.set(0, 0.0, 0.108);
  noseBridge.rotation.x = -0.2;
  const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.0155, 10, 10), skinMat);
  noseTip.scale.set(1.15, 0.82, 1.0);
  noseTip.position.set(0, -0.022, 0.122);
  const nostrilL = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 8, 8), skinMat);
  nostrilL.position.set(0.014, -0.025, 0.114);
  const nostrilR = nostrilL.clone();
  nostrilR.position.x = -0.014;
  head.add(noseBridge, noseTip, nostrilL, nostrilR);

  // Sculpted Upper & Lower Lips
  const upperLip = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), lipMat);
  upperLip.scale.set(1.18, 0.34, 0.58);
  upperLip.position.set(0, -0.056, 0.101);
  const lowerLip = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 8), lipMat);
  lowerLip.scale.set(1.08, 0.42, 0.64);
  lowerLip.position.set(0, -0.066, 0.098);
  head.add(upperLip, lowerLip);

  // Subtle goatee / urban stubble line for mature realistic facial definition
  const beardMat = makeMat({
    color: app.hairColor,
    roughness: 0.9,
    transparent: true,
    opacity: 0.28,
  });
  const stubble = new THREE.Mesh(
    new THREE.SphereGeometry(0.086, 14, 10, -Math.PI * 0.45, Math.PI * 0.9, Math.PI * 0.58, Math.PI * 0.36),
    beardMat
  );
  stubble.scale.set(0.92, 0.96, 1.02);
  stubble.position.set(0, -0.036, 0.018);
  head.add(stubble);

  // Sculpted Ears
  const earGeo = new THREE.SphereGeometry(0.026, 10, 8);
  earGeo.scale(0.42, 1.08, 0.72);
  const earL = new THREE.Mesh(earGeo, skinMat);
  earL.position.set(0.102, 0.002, -0.004);
  const earR = new THREE.Mesh(earGeo, skinMat);
  earR.position.set(-0.102, 0.002, -0.004);
  head.add(earL, earR);

  // Realistic 3D Eyes (glossy cornea sphere + iris disc + upper/lower eyelids + arched brows!)
  const irisGeo = new THREE.CircleGeometry(0.0165, 16);
  const browGeo = new THREE.BoxGeometry(0.038, 0.0075, 0.012);
  [-0.035, 0.035].forEach((ex) => {
    // White sclera sphere
    const eyeball = new THREE.Mesh(new THREE.SphereGeometry(0.0175, 12, 10), scleraSideMat);
    eyeball.scale.set(1.06, 0.84, 0.76);
    eyeball.position.set(ex, 0.022, 0.094);
    head.add(eyeball);

    // Detailed procedural iris + pupil + catchlight facing straight forward (+Z)
    const irisDisc = new THREE.Mesh(irisGeo, eyeMat);
    irisDisc.scale.set(1.0, 0.86, 1.0);
    irisDisc.position.set(ex, 0.022, 0.1078);
    head.add(irisDisc);

    // Upper & lower sculpted eyelids wrapping slightly around eyeball
    const lidTop = new THREE.Mesh(new THREE.TorusGeometry(0.017, 0.0038, 6, 12, Math.PI), eyelidMat);
    lidTop.position.set(ex, 0.023, 0.102);
    lidTop.rotation.x = 0.25;
    head.add(lidTop);

    const lidBot = new THREE.Mesh(new THREE.TorusGeometry(0.0165, 0.0025, 6, 10, Math.PI), eyelidMat);
    lidBot.position.set(ex, 0.02, 0.101);
    lidBot.rotation.z = Math.PI;
    head.add(lidBot);

    // Defined arched eyebrow
    const brow = new THREE.Mesh(browGeo, hairMat);
    brow.position.set(ex, 0.046, 0.105);
    brow.rotation.z = ex > 0 ? -0.1 : 0.1;
    brow.rotation.y = ex > 0 ? 0.18 : -0.18;
    head.add(brow);
  });

  // Optional urban sunglasses (semi-transparent tinted visor lenses so realistic eyes stay subtly visible!)
  if (app.hasGlasses) {
    const frameMat = makeMat({ color: '#111827', roughness: 0.22, metalness: 0.88 });
    const lensMat = makeMat(
      {
        color: app.glassesColor || '#0f172a',
        roughness: 0.06,
        metalness: 0.65,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.56,
      },
      true
    );
    const lensL = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.031, 0.008), lensMat);
    lensL.position.set(0.036, 0.022, 0.12);
    const lensR = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.031, 0.008), lensMat);
    lensR.position.set(-0.036, 0.022, 0.12);
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.007, 0.009), frameMat);
    bridge.position.set(0, 0.027, 0.121);
    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.008, 0.112), frameMat);
    armL.position.set(0.066, 0.024, 0.066);
    const armR = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.008, 0.112), frameMat);
    armR.position.set(-0.066, 0.024, 0.066);
    head.add(lensL, lensR, bridge, armL, armR);
  }

  // Sculpted Urban Hairstyles
  const hairBase = new THREE.Mesh(
    new THREE.SphereGeometry(0.106, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
    hairMat
  );
  hairBase.scale.set(0.96, 1.02, 1.08);
  hairBase.position.set(0, 0.036, -0.006);
  head.add(hairBase);

  if (app.hairStyle === 'fade') {
    const fadeTop = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.094, 0.028, 14), hairMat);
    fadeTop.scale.set(0.95, 1, 1.06);
    fadeTop.position.set(0, 0.118, 0.004);
    head.add(fadeTop);
  } else if (app.hairStyle === 'braids') {
    for (let i = -3; i <= 3; i++) {
      const braid = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.009, 0.17, 6), hairMat);
      braid.position.set(i * 0.025, -0.012, -0.098 + Math.abs(i) * 0.012);
      braid.rotation.x = 0.28;
      head.add(braid);
    }
  } else if (app.hairStyle === 'curls') {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const curl = new THREE.Mesh(new THREE.SphereGeometry(0.029, 7, 7), hairMat);
      curl.position.set(Math.cos(a) * 0.072, 0.112 + (i % 2) * 0.014, Math.sin(a) * 0.07 - 0.008);
      head.add(curl);
    }
  }

  // Curved Baseball Cap
  if (app.hasCap) {
    const capMat = makeMat({ color: app.capColor || '#0f172a', roughness: 0.72, metalness: 0.05 });
    const crown = new THREE.Mesh(
      new THREE.SphereGeometry(0.111, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
      capMat
    );
    crown.scale.set(0.98, 1.04, 1.1);
    crown.position.set(0, 0.04, -0.005);
    crown.castShadow = true;
    head.add(crown);

    const visor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.115, 0.118, 0.013, 18, 1, false, -Math.PI * 0.38, Math.PI * 0.76),
      capMat
    );
    visor.position.set(0, 0.056, 0.068);
    visor.rotation.x = 0.08;
    visor.castShadow = true;
    head.add(visor);
  }

  const armOuterMat = app.jacketColor ? jacketMat : shirtMat;

  const buildArm = (isLeft: boolean) => {
    const side = isLeft ? 1 : -1;
    const prefix = isLeft ? 'left' : 'right';
    const shoulder = new THREE.Group();
    shoulder.name = `${prefix}Shoulder`;
    shoulder.position.set(side * 0.235, 0.445, 0);
    spine.add(shoulder);

    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.058, 0.16, 12), armOuterMat);
    sleeve.position.set(0, -0.06, 0);
    sleeve.castShadow = true;
    shoulder.add(sleeve);

    const upper = new THREE.Mesh(sharedGeos.upperArm!, app.jacketColor ? jacketMat : skinMat);
    upper.castShadow = true;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.name = `${prefix}Elbow`;
    elbow.position.set(0, -0.27, 0);
    shoulder.add(elbow);

    const forearm = new THREE.Mesh(sharedGeos.foreArm!, app.jacketColor ? jacketMat : skinMat);
    forearm.castShadow = true;
    elbow.add(forearm);

    const hand = createHand(skinMat, isLeft);
    hand.position.set(0, -0.245, 0);
    elbow.add(hand);

    return { shoulder, elbow, hand };
  };

  const leftArm = buildArm(true);
  const rightArm = buildArm(false);

  if (app.prop === 'mic') {
    const micGroup = new THREE.Group();
    const handle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.012, 0.17, 10),
      makeMat({ color: '#18181b', roughness: 0.35, metalness: 0.6 })
    );
    const grille = new THREE.Mesh(
      new THREE.SphereGeometry(0.026, 12, 10),
      makeMat({ color: '#d4af37', roughness: 0.22, metalness: 0.92 })
    );
    grille.position.set(0, 0.1, 0);
    micGroup.add(handle, grille);
    micGroup.position.set(0, -0.06, 0.03);
    micGroup.rotation.x = Math.PI * 0.38;
    rightArm.hand.add(micGroup);
  } else if (app.prop === 'guitar') {
    const guitar = new THREE.Group();
    const woodMat = makeMat({ color: '#92400e', roughness: 0.32, metalness: 0.12 });
    const body1 = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.07, 18), woodMat);
    body1.rotation.x = Math.PI / 2;
    const body2 = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.07, 16), woodMat);
    body2.rotation.x = Math.PI / 2;
    body2.position.set(0.15, 0.08, 0);
    const hole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, 0.074, 14),
      makeMat({ color: '#1c1917', roughness: 0.9 })
    );
    hole.rotation.x = Math.PI / 2;
    hole.position.set(0.06, 0.04, 0);
    const gNeck = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.042, 0.025),
      makeMat({ color: '#451a03', roughness: 0.55 })
    );
    gNeck.position.set(0.42, 0.22, 0.01);
    gNeck.rotation.z = 0.45;
    guitar.add(body1, body2, hole, gNeck);
    guitar.position.set(-0.08, 0.16, 0.21);
    guitar.rotation.z = -0.15;
    spine.add(guitar);
  }

  const buildLeg = (isLeft: boolean) => {
    const side = isLeft ? 1 : -1;
    const prefix = isLeft ? 'left' : 'right';
    const legHip = new THREE.Group();
    legHip.name = `${prefix}Hip`;
    legHip.position.set(side * 0.098, -0.05, 0);
    hip.add(legHip);

    const thigh = new THREE.Mesh(sharedGeos.thigh!, pantsMat);
    thigh.castShadow = true;
    legHip.add(thigh);

    if (app.isCargo) {
      const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.13, 0.11), pantsMat);
      pocket.position.set(side * 0.082, -0.22, 0);
      legHip.add(pocket);
    }

    const knee = new THREE.Group();
    knee.name = `${prefix}Knee`;
    knee.position.set(0, -0.41, 0);
    legHip.add(knee);

    const shin = new THREE.Mesh(sharedGeos.shin!, pantsMat);
    shin.castShadow = true;
    knee.add(shin);

    const { foot, soleMarker } = createSneaker(shoeMat, soleMat, shirtMat);
    foot.position.set(0, -0.415, 0);
    knee.add(foot);

    return { legHip, knee, soleMarker };
  };

  const leftLeg = buildLeg(true);
  const rightLeg = buildLeg(false);

  // Attach real THREE.AnimationMixer with crossfadeable clips!
  const mixer = new THREE.AnimationMixer(model);
  const actions: Record<HumanClipName, THREE.AnimationAction> = {
    idle: mixer.clipAction(clips.idle),
    walk: mixer.clipAction(clips.walk),
    run: mixer.clipAction(clips.run),
    jump: mixer.clipAction(clips.jump),
    dance: mixer.clipAction(clips.dance),
    dembow: mixer.clipAction(clips.dembow),
    guitar: mixer.clipAction(clips.guitar),
  };
  actions.idle.play();
  mixer.update(0);

  // AUTOMATIC Box3 GROUNDING: position.y = -box.min.y so sneaker soles sit EXACTLY on y = 0!
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const baseGroundOffset = -box.min.y;
  model.position.y = baseGroundOffset;

  return {
    root,
    model,
    contactShadow,
    baseGroundOffset,
    hip,
    spine,
    head,
    leftShoulder: leftArm.shoulder,
    leftElbow: leftArm.elbow,
    rightShoulder: rightArm.shoulder,
    rightElbow: rightArm.elbow,
    leftHip: leftLeg.legHip,
    leftKnee: leftLeg.knee,
    rightHip: rightLeg.legHip,
    rightKnee: rightLeg.knee,
    leftSoleMarker: leftLeg.soleMarker,
    rightSoleMarker: rightLeg.soleMarker,
    headYawSmooth: 0,
    headPitchSmooth: 0,
    mixer,
    actions,
    activeClip: 'idle',
    dispose() {
      mixer.stopAllAction();
      matsToDispose.forEach((m) => m.dispose());
    },
  };
}

// Smooth crossfading AnimationMixer controller + dynamic sole grounding + smooth head look-at!
export function updateHumanAnimation(
  rig: HumanRig,
  mode: HumanAnimMode,
  dt: number,
  speedRatio = 1,
  headYawTarget = 0,
  headPitchTarget = 0
) {
  if (mode === 'drive_car') {
    rig.model.position.y = rig.baseGroundOffset;
    rig.contactShadow.visible = false;
    rig.hip.position.set(0, 0.58, 0);
    rig.hip.rotation.set(0, 0, 0);
    rig.spine.rotation.set(0.12, 0, 0);
    rig.head.rotation.set(-0.08, 0, 0);
    rig.leftHip.rotation.set(-1.35, 0, 0);
    rig.rightHip.rotation.set(-1.35, 0, 0);
    rig.leftKnee.rotation.set(1.15, 0, 0);
    rig.rightKnee.rotation.set(1.15, 0, 0);
    rig.leftShoulder.rotation.set(-1.1, 0.25, 0.15);
    rig.rightShoulder.rotation.set(-1.1, -0.25, -0.15);
    rig.leftElbow.rotation.set(-0.5, 0, 0);
    rig.rightElbow.rotation.set(-0.5, 0, 0);
    return;
  }

  if (mode === 'drive_moto') {
    rig.model.position.y = rig.baseGroundOffset;
    rig.contactShadow.visible = false;
    rig.hip.position.set(0, 0.86, 0);
    rig.hip.rotation.set(0, 0, 0);
    rig.spine.rotation.set(0.32, 0, 0);
    rig.head.rotation.set(-0.24, 0, 0);
    rig.leftHip.rotation.set(-0.74, 0, 0.28);
    rig.rightHip.rotation.set(-0.74, 0, -0.28);
    rig.leftKnee.rotation.set(1.15, 0, 0);
    rig.rightKnee.rotation.set(1.15, 0, 0);
    rig.leftShoulder.rotation.set(-1.02, 0.24, 0.24);
    rig.rightShoulder.rotation.set(-1.02, -0.24, -0.24);
    rig.leftElbow.rotation.set(-0.48, 0, 0);
    rig.rightElbow.rotation.set(-0.48, 0, 0);
    return;
  }

  rig.contactShadow.visible = true;

  if (rig.activeClip !== mode) {
    const prev = rig.actions[rig.activeClip];
    const next = rig.actions[mode];
    next.reset().play();
    prev.crossFadeTo(next, 0.18, false);
    rig.activeClip = mode;
  }

  rig.actions[mode].timeScale =
    mode === 'walk' || mode === 'run' ? Math.max(0.55, speedRatio) : 1.0;
  rig.mixer.update(dt);

  // Smooth additive head tracking toward camera direction (natural human neck limits)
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

  // Dynamic foot-sole grounding clamp so the planted shoe NEVER sinks below y = 0!
  if (mode !== 'jump') {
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
