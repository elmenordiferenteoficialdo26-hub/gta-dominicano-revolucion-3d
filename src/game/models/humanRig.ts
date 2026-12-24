import * as THREE from 'three';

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
  | 'dance'
  | 'drive_car'
  | 'drive_moto'
  | 'guitar'
  | 'dembow';

export interface HumanRig {
  root: THREE.Group;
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
  mixer: THREE.AnimationMixer;
  actions: Record<'idle' | 'walk' | 'run' | 'dance' | 'dembow' | 'guitar', THREE.AnimationAction>;
  activeClip: 'idle' | 'walk' | 'run' | 'dance' | 'dembow' | 'guitar';
  dispose: () => void;
}

// Shared sculpted geometries
const sharedGeos: {
  torso?: THREE.LatheGeometry;
  pelvis?: THREE.LatheGeometry;
  upperArm?: THREE.LatheGeometry;
  foreArm?: THREE.LatheGeometry;
  thigh?: THREE.LatheGeometry;
  shin?: THREE.LatheGeometry;
  head?: THREE.SphereGeometry;
  neck?: THREE.CylinderGeometry;
  palm?: THREE.BoxGeometry;
  finger?: THREE.CapsuleGeometry;
  shoeUpper?: THREE.SphereGeometry;
  shoeSole?: THREE.BoxGeometry;
  chainLink?: THREE.TorusGeometry;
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

  sharedGeos.head = new THREE.SphereGeometry(0.118, 22, 18);
  sharedGeos.head.scale(0.89, 1.08, 0.96);

  sharedGeos.neck = new THREE.CylinderGeometry(0.05, 0.058, 0.12, 12);
  sharedGeos.palm = new THREE.BoxGeometry(0.052, 0.072, 0.024);
  sharedGeos.finger = new THREE.CapsuleGeometry(0.0085, 0.042, 4, 6);
  sharedGeos.shoeUpper = new THREE.SphereGeometry(0.066, 12, 10);
  sharedGeos.shoeUpper.scale(0.86, 0.72, 1.75);
  sharedGeos.shoeSole = new THREE.BoxGeometry(0.095, 0.028, 0.245);
  sharedGeos.chainLink = new THREE.TorusGeometry(0.082, 0.011, 8, 18);
}

// Helper to bake a quaternion keyframe track from Euler XYZ samples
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

// Shared keyframed AnimationClips for natural human locomotion & urban flair
let sharedClips: Record<'idle' | 'walk' | 'run' | 'dance' | 'dembow' | 'guitar', THREE.AnimationClip> | null = null;

function ensureSharedClips() {
  if (sharedClips) return sharedClips;

  // 1. IDLE (subtle breathing, relaxed weight shift, micro head scan)
  const idleClip = new THREE.AnimationClip('idle', 3.2, [
    posTrack('hip', [0, 0.8, 1.6, 2.4, 3.2], [
      [0, 0.94, 0], [0.008, 0.952, 0], [0, 0.94, 0], [-0.008, 0.952, 0], [0, 0.94, 0],
    ]),
    quatTrack('spine', [0, 1.6, 3.2], [[0.02, -0.04, 0], [0.045, 0.04, 0], [0.02, -0.04, 0]]),
    quatTrack('head', [0, 0.9, 2.2, 3.2], [[0, 0.06, 0], [-0.02, -0.08, 0], [0.01, 0.04, 0], [0, 0.06, 0]]),
    quatTrack('leftShoulder', [0, 1.6, 3.2], [[0.04, 0, 0.09], [0.08, 0, 0.11], [0.04, 0, 0.09]]),
    quatTrack('rightShoulder', [0, 1.6, 3.2], [[0.04, 0, -0.09], [0.08, 0, -0.11], [0.04, 0, -0.09]]),
    quatTrack('leftElbow', [0, 3.2], [[-0.2, 0, 0], [-0.2, 0, 0]]),
    quatTrack('rightElbow', [0, 3.2], [[-0.2, 0, 0], [-0.2, 0, 0]]),
    quatTrack('leftHip', [0, 3.2], [[0, 0, 0.03], [0, 0, 0.03]]),
    quatTrack('rightHip', [0, 3.2], [[0, 0, -0.03], [0, 0, -0.03]]),
    quatTrack('leftKnee', [0, 3.2], [[0.04, 0, 0], [0.04, 0, 0]]),
    quatTrack('rightKnee', [0, 3.2], [[0.04, 0, 0], [0.04, 0, 0]]),
  ]);

  // 2. WALK (realistic human stride with hip bob, pelvis counter-rotation, knee bend & arm swing)
  const walkT = [0, 0.25, 0.5, 0.75, 1.0];
  const walkClip = new THREE.AnimationClip('walk', 1.0, [
    posTrack('hip', walkT, [
      [0, 0.92, 0], [0, 0.96, 0], [0, 0.92, 0], [0, 0.96, 0], [0, 0.92, 0],
    ]),
    quatTrack('hip', walkT, [[0, -0.07, 0.02], [0, 0, 0], [0, 0.07, -0.02], [0, 0, 0], [0, -0.07, 0.02]]),
    quatTrack('spine', walkT, [[0.07, 0.09, -0.02], [0.06, 0, 0], [0.07, -0.09, 0.02], [0.06, 0, 0], [0.07, 0.09, -0.02]]),
    quatTrack('head', walkT, [[-0.03, -0.04, 0], [-0.02, 0, 0], [-0.03, 0.04, 0], [-0.02, 0, 0], [-0.03, -0.04, 0]]),
    quatTrack('leftHip', walkT, [[0.52, 0, 0], [0, 0, 0], [-0.48, 0, 0], [0.18, 0, 0], [0.52, 0, 0]]),
    quatTrack('rightHip', walkT, [[-0.48, 0, 0], [0.18, 0, 0], [0.52, 0, 0], [0, 0, 0], [-0.48, 0, 0]]),
    quatTrack('leftKnee', walkT, [[0.14, 0, 0], [0.12, 0, 0], [0.58, 0, 0], [0.35, 0, 0], [0.14, 0, 0]]),
    quatTrack('rightKnee', walkT, [[0.58, 0, 0], [0.35, 0, 0], [0.14, 0, 0], [0.12, 0, 0], [0.58, 0, 0]]),
    quatTrack('leftShoulder', walkT, [[-0.42, 0, 0.08], [0, 0, 0.08], [0.42, 0, 0.08], [0, 0, 0.08], [-0.42, 0, 0.08]]),
    quatTrack('rightShoulder', walkT, [[0.42, 0, -0.08], [0, 0, -0.08], [-0.42, 0, -0.08], [0, 0, -0.08], [0.42, 0, -0.08]]),
    quatTrack('leftElbow', walkT, [[-0.42, 0, 0], [-0.25, 0, 0], [-0.15, 0, 0], [-0.28, 0, 0], [-0.42, 0, 0]]),
    quatTrack('rightElbow', walkT, [[-0.15, 0, 0], [-0.28, 0, 0], [-0.42, 0, 0], [-0.25, 0, 0], [-0.15, 0, 0]]),
  ]);

  // 3. RUN (athletic forward lean, higher stride amplitude, tucked elbows)
  const runT = [0, 0.16, 0.32, 0.48, 0.64];
  const runClip = new THREE.AnimationClip('run', 0.64, [
    posTrack('hip', runT, [
      [0, 0.90, 0], [0, 0.99, 0], [0, 0.90, 0], [0, 0.99, 0], [0, 0.90, 0],
    ]),
    quatTrack('hip', runT, [[0.06, -0.1, 0.03], [0.05, 0, 0], [0.06, 0.1, -0.03], [0.05, 0, 0], [0.06, -0.1, 0.03]]),
    quatTrack('spine', runT, [[0.22, 0.12, -0.02], [0.2, 0, 0], [0.22, -0.12, 0.02], [0.2, 0, 0], [0.22, 0.12, -0.02]]),
    quatTrack('head', runT, [[-0.14, -0.05, 0], [-0.14, 0, 0], [-0.14, 0.05, 0], [-0.14, 0, 0], [-0.14, -0.05, 0]]),
    quatTrack('leftHip', runT, [[0.92, 0, 0], [0.1, 0, 0], [-0.88, 0, 0], [0.25, 0, 0], [0.92, 0, 0]]),
    quatTrack('rightHip', runT, [[-0.88, 0, 0], [0.25, 0, 0], [0.92, 0, 0], [0.1, 0, 0], [-0.88, 0, 0]]),
    quatTrack('leftKnee', runT, [[0.22, 0, 0], [0.35, 0, 0], [1.22, 0, 0], [0.75, 0, 0], [0.22, 0, 0]]),
    quatTrack('rightKnee', runT, [[1.22, 0, 0], [0.75, 0, 0], [0.22, 0, 0], [0.35, 0, 0], [1.22, 0, 0]]),
    quatTrack('leftShoulder', runT, [[-0.85, 0, 0.1], [0, 0, 0.1], [0.85, 0, 0.1], [0, 0, 0.1], [-0.85, 0, 0.1]]),
    quatTrack('rightShoulder', runT, [[0.85, 0, -0.1], [0, 0, -0.1], [-0.85, 0, -0.1], [0, 0, -0.1], [0.85, 0, -0.1]]),
    quatTrack('leftElbow', runT, [[-1.08, 0, 0], [-0.95, 0, 0], [-0.85, 0, 0], [-0.95, 0, 0], [-1.08, 0, 0]]),
    quatTrack('rightElbow', runT, [[-0.85, 0, 0], [-0.95, 0, 0], [-1.08, 0, 0], [-0.95, 0, 0], [-0.85, 0, 0]]),
  ]);

  // 4. DEMBOW (energetic stage mic bounce)
  const dT = [0, 0.25, 0.5, 0.75, 1.0];
  const dembowClip = new THREE.AnimationClip('dembow', 1.0, [
    posTrack('hip', dT, [[0, 0.91, 0], [0, 0.97, 0], [0, 0.91, 0], [0, 0.97, 0], [0, 0.91, 0]]),
    quatTrack('spine', dT, [[0.18, 0.16, 0.06], [0.24, 0, 0], [0.18, -0.16, -0.06], [0.24, 0, 0], [0.18, 0.16, 0.06]]),
    quatTrack('head', dT, [[0.14, 0.1, 0], [-0.1, 0, 0], [0.14, -0.1, 0], [-0.1, 0, 0], [0.14, 0.1, 0]]),
    quatTrack('leftShoulder', dT, [[-0.95, 0.3, 0.35], [-0.45, 0.3, 0.42], [-1.05, 0.3, 0.3], [-0.45, 0.3, 0.42], [-0.95, 0.3, 0.35]]),
    quatTrack('leftElbow', dT, [[-0.85, 0, 0], [-0.6, 0, 0], [-0.85, 0, 0], [-0.6, 0, 0], [-0.85, 0, 0]]),
    quatTrack('rightShoulder', dT, [[-1.35, -0.2, -0.15], [-1.2, -0.2, -0.15], [-1.35, -0.2, -0.15], [-1.2, -0.2, -0.15], [-1.35, -0.2, -0.15]]),
    quatTrack('rightElbow', dT, [[-1.05, 0, 0], [-1.05, 0, 0], [-1.05, 0, 0], [-1.05, 0, 0], [-1.05, 0, 0]]),
    quatTrack('leftHip', dT, [[0.16, 0, 0.06], [0, 0, 0.06], [-0.16, 0, 0.06], [0, 0, 0.06], [0.16, 0, 0.06]]),
    quatTrack('rightHip', dT, [[-0.16, 0, -0.06], [0, 0, -0.06], [0.16, 0, -0.06], [0, 0, -0.06], [-0.16, 0, -0.06]]),
    quatTrack('leftKnee', dT, [[0.22, 0, 0], [0.1, 0, 0], [0.22, 0, 0], [0.1, 0, 0], [0.22, 0, 0]]),
    quatTrack('rightKnee', dT, [[0.22, 0, 0], [0.1, 0, 0], [0.22, 0, 0], [0.1, 0, 0], [0.22, 0, 0]]),
  ]);

  // 5. DANCE (crowd vibe)
  const danceClip = new THREE.AnimationClip('dance', 1.2, [
    posTrack('hip', [0, 0.3, 0.6, 0.9, 1.2], [[0, 0.91, 0], [0, 0.96, 0], [0, 0.91, 0], [0, 0.96, 0], [0, 0.91, 0]]),
    quatTrack('spine', [0, 0.6, 1.2], [[0.06, 0.22, 0.09], [0.06, -0.22, -0.09], [0.06, 0.22, 0.09]]),
    quatTrack('head', [0, 0.3, 0.6, 0.9, 1.2], [[0.08, -0.14, 0], [-0.08, 0, 0], [0.08, 0.14, 0], [-0.08, 0, 0], [0.08, -0.14, 0]]),
    quatTrack('leftShoulder', [0, 0.6, 1.2], [[-0.65, 0.1, 0.35], [-0.25, 0.1, 0.35], [-0.65, 0.1, 0.35]]),
    quatTrack('rightShoulder', [0, 0.6, 1.2], [[-0.25, -0.1, -0.35], [-0.65, -0.1, -0.35], [-0.25, -0.1, -0.35]]),
    quatTrack('leftElbow', [0, 1.2], [[-0.65, 0, 0], [-0.65, 0, 0]]),
    quatTrack('rightElbow', [0, 1.2], [[-0.65, 0, 0], [-0.65, 0, 0]]),
    quatTrack('leftHip', [0, 0.6, 1.2], [[0.14, 0, 0.05], [-0.14, 0, 0.05], [0.14, 0, 0.05]]),
    quatTrack('rightHip', [0, 0.6, 1.2], [[-0.14, 0, -0.05], [0.14, 0, -0.05], [-0.14, 0, -0.05]]),
    quatTrack('leftKnee', [0, 1.2], [[0.18, 0, 0], [0.18, 0, 0]]),
    quatTrack('rightKnee', [0, 1.2], [[0.18, 0, 0], [0.18, 0, 0]]),
  ]);

  // 6. GUITAR (El Maestro de la Bachata strumming requinto)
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

function createSneaker(shoeMat: THREE.Material, soleMat: THREE.Material, accentMat: THREE.Material): THREE.Group {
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

  return foot;
}

export function createHumanRig(app: HumanAppearance): HumanRig {
  ensureSharedGeos();
  const clips = ensureSharedClips();

  const matsToDispose: THREE.Material[] = [];
  const makeMat = (params: THREE.MeshStandardMaterialParameters | THREE.MeshPhysicalMaterialParameters, phys = false) => {
    const m = phys ? new THREE.MeshPhysicalMaterial(params) : new THREE.MeshStandardMaterial(params);
    matsToDispose.push(m);
    return m;
  };

  const skinMat = makeMat({ color: app.skinColor, roughness: 0.52, metalness: 0.02 });
  const shirtMat = makeMat({ color: app.shirtColor, roughness: 0.82, metalness: 0.02 });
  const jacketMat = app.jacketColor
    ? makeMat({ color: app.jacketColor, roughness: 0.58, metalness: 0.12 })
    : shirtMat;
  const pantsMat = makeMat({ color: app.pantsColor, roughness: 0.86, metalness: 0.0 });
  const shoeMat = makeMat({ color: app.shoeColor, roughness: 0.42, metalness: 0.08 });
  const soleMat = makeMat({ color: '#f8fafc', roughness: 0.65, metalness: 0.0 });
  const hairMat = makeMat({ color: app.hairColor, roughness: 0.78, metalness: 0.04 });
  const eyeWhiteMat = makeMat({ color: '#f8fafc', roughness: 0.15, metalness: 0.0 });
  const irisMat = makeMat({ color: '#1c1917', roughness: 0.1, metalness: 0.05 });
  const lipMat = makeMat({ color: '#6b3830', roughness: 0.45, metalness: 0.0 });

  const root = new THREE.Group();
  const hip = new THREE.Group();
  hip.name = 'hip';
  hip.position.set(0, 0.94, 0);
  root.add(hip);

  const pelvis = new THREE.Mesh(sharedGeos.pelvis!, pantsMat);
  pelvis.castShadow = true;
  hip.add(pelvis);

  const belt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.156, 0.156, 0.04, 16),
    makeMat({ color: '#18181b', roughness: 0.35, metalness: 0.35 })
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
    const goldMat = makeMat({
      color: app.chainColor || '#fbbf24',
      roughness: 0.16,
      metalness: 0.95,
    }, true);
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
  neck.position.set(0, 0.56, 0);
  neck.castShadow = true;
  spine.add(neck);

  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, 0.68, 0.01);
  spine.add(head);

  const skull = new THREE.Mesh(sharedGeos.head!, skinMat);
  skull.castShadow = true;
  head.add(skull);

  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.068, 0.085), skinMat);
  jaw.position.set(0, -0.072, 0.042);
  head.add(jaw);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.055, 6), skinMat);
  nose.position.set(0, -0.004, 0.115);
  nose.rotation.x = Math.PI * 0.18;
  head.add(nose);

  const lips = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.014, 0.022), lipMat);
  lips.position.set(0, -0.056, 0.104);
  head.add(lips);

  const earGeo = new THREE.SphereGeometry(0.026, 8, 8);
  earGeo.scale(0.45, 1.1, 0.72);
  const earL = new THREE.Mesh(earGeo, skinMat);
  earL.position.set(0.102, 0.0, -0.005);
  const earR = new THREE.Mesh(earGeo, skinMat);
  earR.position.set(-0.102, 0.0, -0.005);
  head.add(earL, earR);

  [-0.036, 0.036].forEach((ex) => {
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 8), eyeWhiteMat);
    sclera.scale.set(1.15, 0.78, 0.6);
    sclera.position.set(ex, 0.018, 0.098);
    head.add(sclera);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 8, 8), irisMat);
    iris.position.set(ex, 0.018, 0.108);
    head.add(iris);

    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.009, 0.012), hairMat);
    brow.position.set(ex, 0.04, 0.105);
    brow.rotation.z = ex > 0 ? -0.08 : 0.08;
    head.add(brow);
  });

  if (app.hasGlasses) {
    const frameMat = makeMat({ color: '#111827', roughness: 0.25, metalness: 0.85 });
    const lensMat = makeMat({ color: app.glassesColor || '#09090b', roughness: 0.08, metalness: 0.92 });
    const lensL = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.034, 0.012), lensMat);
    lensL.position.set(0.036, 0.018, 0.118);
    const lensR = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.034, 0.012), lensMat);
    lensR.position.set(-0.036, 0.018, 0.118);
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.008, 0.01), frameMat);
    bridge.position.set(0, 0.024, 0.118);
    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.009, 0.11), frameMat);
    armL.position.set(0.068, 0.022, 0.066);
    const armR = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.009, 0.11), frameMat);
    armR.position.set(-0.068, 0.022, 0.066);
    head.add(lensL, lensR, bridge, armL, armR);
  }

  const hairBase = new THREE.Mesh(
    new THREE.SphereGeometry(0.114, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.54),
    hairMat
  );
  hairBase.scale.set(0.92, 1.0, 1.0);
  hairBase.position.set(0, 0.024, -0.008);
  head.add(hairBase);

  if (app.hairStyle === 'braids') {
    for (let i = -3; i <= 3; i++) {
      const braid = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.009, 0.17, 6), hairMat);
      braid.position.set(i * 0.026, -0.015, -0.095 + Math.abs(i) * 0.012);
      braid.rotation.x = 0.28;
      head.add(braid);
    }
  } else if (app.hairStyle === 'curls') {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const curl = new THREE.Mesh(new THREE.SphereGeometry(0.03, 7, 7), hairMat);
      curl.position.set(Math.cos(a) * 0.075, 0.11 + (i % 2) * 0.014, Math.sin(a) * 0.072 - 0.01);
      head.add(curl);
    }
  }

  if (app.hasCap) {
    const capMat = makeMat({ color: app.capColor || '#0f172a', roughness: 0.72, metalness: 0.05 });
    const crown = new THREE.Mesh(
      new THREE.SphereGeometry(0.118, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
      capMat
    );
    crown.scale.set(0.94, 1.02, 1.02);
    crown.position.set(0, 0.028, -0.005);
    crown.castShadow = true;
    head.add(crown);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.016, 0.135), capMat);
    visor.position.set(0, 0.038, 0.125);
    visor.rotation.x = 0.1;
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

    const sneaker = createSneaker(shoeMat, soleMat, shirtMat);
    sneaker.position.set(0, -0.415, 0);
    knee.add(sneaker);

    return { legHip, knee };
  };

  const leftLeg = buildLeg(true);
  const rightLeg = buildLeg(false);

  // Attach real THREE.AnimationMixer with crossfadeable keyframed clips!
  const mixer = new THREE.AnimationMixer(root);
  const actions = {
    idle: mixer.clipAction(clips.idle),
    walk: mixer.clipAction(clips.walk),
    run: mixer.clipAction(clips.run),
    dance: mixer.clipAction(clips.dance),
    dembow: mixer.clipAction(clips.dembow),
    guitar: mixer.clipAction(clips.guitar),
  };
  actions.idle.play();

  return {
    root,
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
    mixer,
    actions,
    activeClip: 'idle',
    dispose() {
      mixer.stopAllAction();
      matsToDispose.forEach((m) => m.dispose());
    },
  };
}

// Smooth crossfading AnimationMixer controller + direct driving poses
export function updateHumanAnimation(
  rig: HumanRig,
  mode: HumanAnimMode,
  dt: number,
  speedRatio = 1
) {
  if (mode === 'drive_car') {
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

  if (rig.activeClip !== mode) {
    const prev = rig.actions[rig.activeClip];
    const next = rig.actions[mode];
    next.reset().play();
    prev.crossFadeTo(next, 0.2, false);
    rig.activeClip = mode;
  }

  rig.actions[mode].timeScale = mode === 'walk' || mode === 'run' ? Math.max(0.6, speedRatio) : 1.0;
  rig.mixer.update(dt);
}
