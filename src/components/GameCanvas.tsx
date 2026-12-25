import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import {
  ActiveMission,
  AmbientNpcState,
  CelebrityNpcSpec,
  GameInput,
  HudSnapshot,
  RadioStationId,
  TimeMode,
  VehicleState,
  VehicleType,
  WorldColliders,
} from '../game/types';
import {
  CELEBRITY_NPCS,
  createInitialVehicles,
  getRegionAt,
  getSurfaceHeight,
  isOceanAt,
  MISSIONS,
  NPC_PALETTE,
  REGION_INFO,
  ROAD_SEGMENTS,
  TRAFFIC_LIGHT_NODES,
  VEHICLE_SPECS,
  WORLD_HALF_SIZE,
} from '../game/worldData';
import { createProceduralTextures } from '../game/textures';
import { buildDominicanWorld } from '../game/worldBuilder';
import { createHumanRig, HumanRig, updateHumanAnimation } from '../game/models/humanRig';
import { createVehicleRig, createHelicopterRig, HelicopterRig, VehicleRig } from '../game/models/vehicles';
import {
  buildCustomCharacterClips,
  buildRetargetedMichelleClips,
  createCustomCharacterRig,
  createGlbHumanRig,
  createGlbSupercarRig,
  GlbAssetBundle,
  GlbAssetLoader,
  GlbHumanRig,
  PartialGlbAssets,
  shouldUseFerrariGlb,
  updateGlbHumanAnimation,
} from '../game/models/glbAssets';
import { DominicanSoundEngine } from '../game/audio/soundEngine';

const SAVE_KEY = 'gta_dominicano_save_v1';

const isPoliceVehicleType = (type: VehicleType): boolean =>
  type === 'patrulla' ||
  type === 'pn_pickup' ||
  type === 'pn_explorer' ||
  type === 'pn_suv' ||
  type === 'pn_moto';

const isSoftwareGl = (() => {
  if (typeof document === 'undefined') return false;
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
})();

export interface GameControllerHandle {
  startGame: () => void;
  enableIntroMusic: () => boolean;
  toggleIntroMusic: () => boolean;
  acceptMission: (npc: CelebrityNpcSpec) => void;
  closeDialogue: () => void;
  cycleRadio: () => void;
  setRadioStation: (station: RadioStationId) => void;
  setRadioVolume: (v: number) => void;
  cycleTimeMode: () => void;
  teleportToRegion: (x: number, z: number) => void;
  respawn: () => void;
}

interface InnerProps {
  started: boolean;
  timeMode: TimeMode;
  onHudUpdate: (snap: HudSnapshot) => void;
  controllerRef: React.MutableRefObject<GameControllerHandle | null>;
  onStartedChange: (started: boolean) => void;
  onTimeModeChange: (mode: TimeMode) => void;
  onRadioWheelOpenChange: (open: boolean) => void;
}

interface SparkParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
}

const _camTarget = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _lookAt = new THREE.Vector3();
const _skyTop = new THREE.Color();
const _skyMid = new THREE.Color();
const _skyBot = new THREE.Color();
const _sunCol = new THREE.Color();
const _sunDir = new THREE.Vector3();
const _hemiSky = new THREE.Color();
const _hemiGnd = new THREE.Color();

function CaribbeanSkyDome({ timeMode }: { timeMode: TimeMode }) {
  const matRef = useRef<THREE.ShaderMaterial | null>(null);
  const uniforms = useMemo(
    () => ({
      uTopColor: { value: new THREE.Color('#0f4c81') },
      uMidColor: { value: new THREE.Color('#5da9e0') },
      uHorizonColor: { value: new THREE.Color('#cbe8f6') },
      uSunDir: { value: new THREE.Vector3(0.55, 0.65, 0.45).normalize() },
      uSunColor: { value: new THREE.Color('#fff5d6') },
    }),
    []
  );

  useFrame(() => {
    if (!matRef.current) return;
    if (timeMode === 'day') {
      _skyTop.set('#0b4a7d');
      _skyMid.set('#4aa3df');
      _skyBot.set('#cfeaf7');
      _sunCol.set('#fff5d1');
      _sunDir.set(0.55, 0.68, 0.42).normalize();
    } else if (timeMode === 'sunset') {
      _skyTop.set('#1e1b4b');
      _skyMid.set('#be4c45');
      _skyBot.set('#ff9e53');
      _sunCol.set('#ffdd99');
      _sunDir.set(-0.78, 0.16, 0.56).normalize();
    } else {
      _skyTop.set('#020617');
      _skyMid.set('#0a1936');
      _skyBot.set('#162d54');
      _sunCol.set('#cbd5e1');
      _sunDir.set(0.4, 0.52, -0.7).normalize();
    }
    uniforms.uTopColor.value.lerp(_skyTop, 0.08);
    uniforms.uMidColor.value.lerp(_skyMid, 0.08);
    uniforms.uHorizonColor.value.lerp(_skyBot, 0.08);
    uniforms.uSunColor.value.lerp(_sunCol, 0.08);
    uniforms.uSunDir.value.lerp(_sunDir, 0.08).normalize();
  });

  return (
    <mesh renderOrder={-10} frustumCulled={false}>
      <sphereGeometry args={[620, 32, 20]} />
      <shaderMaterial
        ref={matRef}
        side={THREE.BackSide}
        depthWrite={false}
        uniforms={uniforms}
        vertexShader={`
          varying vec3 vWorldPos;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `}
        fragmentShader={`
          uniform vec3 uTopColor;
          uniform vec3 uMidColor;
          uniform vec3 uHorizonColor;
          uniform vec3 uSunDir;
          uniform vec3 uSunColor;
          varying vec3 vWorldPos;
          void main() {
            vec3 dir = normalize(vWorldPos);
            float h = clamp(dir.y, 0.0, 1.0);
            vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.28, h));
            col = mix(col, uTopColor, smoothstep(0.24, 0.88, h));
            float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
            float glow = pow(sunDot, 16.0) * 0.42;
            float disc = smoothstep(0.9965, 0.9988, sunDot) * 1.4;
            col += uSunColor * (glow + disc);
            gl_FragColor = vec4(col, 1.0);
          }
        `}
      />
    </mesh>
  );
}

function BloomComposer({ active }: { active: boolean }) {
  const { gl, scene, camera, size } = useThree();
  const composerRef = useRef<EffectComposer | null>(null);

  useEffect(() => {
    if (!active || isSoftwareGl) return;
    const composer = new EffectComposer(gl);
    composer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    composer.setSize(size.width, size.height);
    composer.addPass(new RenderPass(scene, camera));
    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(size.width, size.height),
      0.32,
      0.42,
      0.92
    );
    composer.addPass(bloomPass);
    composer.addPass(new OutputPass());
    composerRef.current = composer;

    return () => {
      composer.dispose();
      composerRef.current = null;
    };
  }, [active, gl, scene, camera, size.width, size.height]);

  useFrame(() => {
    if (active && composerRef.current) {
      composerRef.current.render();
    } else {
      gl.render(scene, camera);
    }
  }, 1);

  return null;
}

function createAmbientNpcs(): AmbientNpcState[] {
  const spots: Array<[number, number, boolean?]> = [
    [16, 17, true], [22, 18, true], [30, 17, true], [35, 19, true],
    [20, 129, false], [52, 131, false], [78, 128, false],
    [-144, 58, true], [-152, 60, false], [-128, 92, false], [-132, 99, false],
    [-12, -120, false], [6, -120, false], [12, -135, false],
    [232, 12, false], [234, 42, true],
    [-208, -62, false],
  ];

  return spots.map(([x, z, dancing], idx) => ({
    id: `amb_${idx}`,
    x,
    z,
    yaw: Math.random() * Math.PI * 2,
    baseX: x,
    baseZ: z,
    patrolRadius: dancing ? 0.5 : 4.2 + Math.random() * 4.5,
    speed: dancing ? 0 : 1.1 + Math.random() * 0.65,
    phase: Math.random() * 10,
    skinColor: NPC_PALETTE.skins[idx % NPC_PALETTE.skins.length],
    shirtColor: NPC_PALETTE.shirts[(idx * 3) % NPC_PALETTE.shirts.length],
    pantsColor: NPC_PALETTE.pants[idx % NPC_PALETTE.pants.length],
    shoeColor: NPC_PALETTE.shoes[idx % NPC_PALETTE.shoes.length],
    hairStyle: (['fade', 'braids', 'curls', 'afro', 'cap'] as const)[idx % 5],
    hairColor: '#111111',
    hasCap: idx % 2 === 0,
    capColor: NPC_PALETTE.caps[idx % NPC_PALETTE.caps.length],
    hasGlasses: idx % 4 === 1,
    hasChain: idx % 2 === 0 || idx % 3 === 0,
    chainColor: idx % 2 === 0 ? '#e5e7eb' : '#fbbf24',
    isOversize: true,
    isDancing: dancing,
    alertedTimer: 0,
    hp: 100,
    knockbackVx: 0,
    knockbackVz: 0,
    hitTimer: 0,
    staggerDir: 1,
    downedTimer: 0,
  }));
}

// Strict unified AABB + Circle solid collision resolver (supports elevation ranges for Elevado!)
function resolveSolidCollisions(
  x: number,
  y: number,
  z: number,
  radius: number,
  colliders: WorldColliders
): { x: number; z: number; hit: boolean; nx: number; nz: number } {
  let px = x;
  let pz = z;
  let hit = false;
  let outNx = 0;
  let outNz = 0;

  // 1. Solid AABBs (buildings, houses, seawall, bridge guardrails, resorts, containers, monuments)
  for (let i = 0; i < colliders.aabbs.length; i++) {
    const b = colliders.aabbs[i];
    if (b.minY !== undefined && y < b.minY) continue;
    if (b.maxY !== undefined && y > b.maxY) continue;

    const minX = b.x - b.halfW - radius;
    const maxX = b.x + b.halfW + radius;
    const minZ = b.z - b.halfD - radius;
    const maxZ = b.z + b.halfD + radius;

    if (px > minX && px < maxX && pz > minZ && pz < maxZ) {
      hit = true;
      const dLeft = Math.abs(px - minX);
      const dRight = Math.abs(maxX - px);
      const dTop = Math.abs(pz - minZ);
      const dBot = Math.abs(maxZ - pz);
      const m = Math.min(dLeft, dRight, dTop, dBot);
      if (m === dLeft) {
        px = minX;
        outNx = -1;
        outNz = 0;
      } else if (m === dRight) {
        px = maxX;
        outNx = 1;
        outNz = 0;
      } else if (m === dTop) {
        pz = minZ;
        outNx = 0;
        outNz = -1;
      } else {
        pz = maxZ;
        outNx = 0;
        outNz = 1;
      }
    }
  }

  // 2. Solid Circles (ALL palm trees, lamp poles, Plaza de la Bandera island/arch pillars, colonnade, traffic light poles)
  for (let i = 0; i < colliders.circles.length; i++) {
    const c = colliders.circles[i];
    if (c.minY !== undefined && y < c.minY) continue;
    if (c.maxY !== undefined && y > c.maxY) continue;

    const dx = px - c.x;
    const dz = pz - c.z;
    const minD = c.r + radius;
    const distSq = dx * dx + dz * dz;
    if (distSq < minD * minD) {
      hit = true;
      const dist = Math.sqrt(distSq) || 0.001;
      const nx = dx / dist;
      const nz = dz / dist;
      px = c.x + nx * minD;
      pz = c.z + nz * minD;
      outNx = nx;
      outNz = nz;
    }
  }

  return { x: px, z: pz, hit, nx: outNx, nz: outNz };
}

// Find connected road segment when an AI vehicle reaches an endpoint
function pickNextRoadSegment(currentIdx: number, endX: number, endZ: number): { segIdx: number; dir: 1 | -1 } {
  const candidates: Array<{ segIdx: number; dir: 1 | -1 }> = [];
  for (let i = 0; i < ROAD_SEGMENTS.length; i++) {
    if (i === currentIdx) continue;
    const seg = ROAD_SEGMENTS[i];
    if (Math.hypot(seg.x1 - endX, seg.z1 - endZ) < 10) {
      candidates.push({ segIdx: i, dir: 1 });
    } else if (Math.hypot(seg.x2 - endX, seg.z2 - endZ) < 10) {
      candidates.push({ segIdx: i, dir: -1 });
    }
  }
  if (candidates.length === 0) {
    // Reverse cleanly along same road
    return { segIdx: currentIdx, dir: -1 };
  }
  return candidates[Math.floor(Math.random() * candidates.length)];
}

function DominicanWorldScene({
  started,
  timeMode,
  onHudUpdate,
  controllerRef,
  onStartedChange,
  onTimeModeChange,
  onRadioWheelOpenChange,
}: InnerProps) {
  const { gl, scene, camera } = useThree();

  const soundRef = useRef<DominicanSoundEngine | null>(null);
  if (!soundRef.current) {
    soundRef.current = new DominicanSoundEngine();
  }

  const worldBundle = useMemo(() => {
    const maxAniso = gl.capabilities.getMaxAnisotropy();
    const textures = createProceduralTextures(maxAniso);
    const world = buildDominicanWorld(textures);
    return { textures, world };
  }, [gl]);

  const initialSave = useMemo(() => {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          money: typeof parsed.money === 'number' ? parsed.money : 15000,
          completedMissions: Array.isArray(parsed.completedMissions) ? parsed.completedMissions : [],
        };
      }
    } catch {
      // ignore
    }
    return { money: 15000, completedMissions: [] as string[] };
  }, []);

  const simRef = useRef({
    started,
    timeMode,
    timeOfDay: timeMode === 'day' ? 13 : timeMode === 'sunset' ? 17.8 : 22.5,
    money: initialSave.money,
    health: 100,
    armor: 100,
    wantedStars: 0,
    wantedTimer: 0,
    playerX: 45,
    playerY: getSurfaceHeight(45, 112),
    playerZ: 112,
    playerYaw: Math.PI, // straight at Plaza de la Bandera arch + exotic fleet!
    playerMoveSpeed: 0,
    playerVelY: 0,
    onGround: true,
    inVehicleId: null as string | null,
    enteringVehId: null as string | null,
    enteringPhase: 'none' as 'none' | 'walk_to_door' | 'open_enter',
    enterTimer: 0,
    exitTimer: 0,
    combatAction: null as 'punch_right' | 'punch_left' | 'kick' | null,
    combatTimer: 0,
    combatDuration: 0,
    combatHitDone: false,
    combatComboLeft: false,
    combatHitsGiven: 0,
    camYaw: Math.PI,
    camYawOffset: 0,
    camDragging: false,
    shakeTime: 0,
    shakeIntensity: 0,
    trafficPhase: 0,
    completedMissions: new Set<string>(initialSave.completedMissions),
    activeMission: null as ActiveMission | null,
    dialogueNpc: null as CelebrityNpcSpec | null,
    toast: null as HudSnapshot['toast'],
    toastTimer: 0,
    toastCounter: 0,
    busted: false,
    wasted: false,
    vehicles: createInitialVehicles(),
    ambients: createAmbientNpcs(),
    radioVolume: 0.55,
    hudTimer: 0,
    elapsed: 0,
  });

  useEffect(() => {
    simRef.current.started = started;
  }, [started]);

  useEffect(() => {
    simRef.current.timeMode = timeMode;
    simRef.current.timeOfDay = timeMode === 'day' ? 13 : timeMode === 'sunset' ? 17.8 : 22.5;
  }, [timeMode]);

  const inputRef = useRef<GameInput>({
    forward: false,
    backward: false,
    left: false,
    right: false,
    sprint: false,
    drift: false,
    wheelie: false,
    horn: false,
  });

  const actorGroupRef = useRef<THREE.Group | null>(null);
  const sparksRef = useRef<SparkParticle[]>([]);
  const sunLightRef = useRef<THREE.DirectionalLight | null>(null);
  const hemiLightRef = useRef<THREE.HemisphereLight | null>(null);
  const fillLightRef = useRef<THREE.DirectionalLight | null>(null);

  const [glbBundle, setGlbBundle] = useState<GlbAssetBundle>({});
  const handleGlbPatch = useCallback((patch: PartialGlbAssets) => {
    setGlbBundle((prev) => ({ ...prev, ...patch }));
  }, []);

  const glbAppliedRef = useRef({
    soldier: false,
    michelle: false,
    michelleRetargeted: false,
    ferrari: false,
    character: false,
  });

  const rigsRef = useRef<{
    player: HumanRig;
    celebrities: Map<string, HumanRig>;
    ambients: Map<string, HumanRig>;
    vehicles: Map<string, VehicleRig>;
    helicopter: HelicopterRig;
    glbPlayer?: GlbHumanRig;
    glbCelebrities?: Map<string, GlbHumanRig>;
    glbAmbients?: Map<string, GlbHumanRig>;
  } | null>(null);

  const spawnImpactSparks = (x: number, y: number, z: number, nx: number, nz: number, count = 12) => {
    const pool = sparksRef.current;
    let spawned = 0;
    for (let i = 0; i < pool.length && spawned < count; i++) {
      const p = pool[i];
      if (p.life <= 0) {
        p.life = 0.28 + Math.random() * 0.28;
        p.mesh.visible = true;
        p.mesh.position.set(x, y + 0.55, z);
        p.vx = nx * (4 + Math.random() * 7) + (Math.random() - 0.5) * 6;
        p.vy = 2.8 + Math.random() * 5.2;
        p.vz = nz * (4 + Math.random() * 7) + (Math.random() - 0.5) * 6;
        spawned++;
      }
    }
  };

  useEffect(() => {
    const actorGroup = new THREE.Group();
    actorGroupRef.current = actorGroup;
    scene.add(actorGroup);

    // Pre-allocate impact sparks particle pool (zero allocations during gameplay!)
    const sparkGeo = new THREE.OctahedronGeometry(0.11, 0);
    const sparkMat = new THREE.MeshBasicMaterial({ color: '#fde047', toneMapped: false });
    const sparkPool: SparkParticle[] = [];
    for (let i = 0; i < 40; i++) {
      const mesh = new THREE.Mesh(sparkGeo, sparkMat);
      mesh.visible = false;
      actorGroup.add(mesh);
      sparkPool.push({ mesh, vx: 0, vy: 0, vz: 0, life: 0 });
    }
    sparksRef.current = sparkPool;

    // Protagonist faithful to the official GTA Dominicano cover art:
    // exposed cornrow braids, black oversize tee, iced silver Cuban chain + medallion, watch, diamond earrings, cargos!
    const playerRig = createHumanRig(
      {
        skinColor: '#946242',
        shirtColor: '#0d0f14',
        pantsColor: '#18181b',
        shoeColor: '#f8fafc',
        hairStyle: 'braids',
        hairColor: '#0b0c0e',
        hasCap: false,
        hasGlasses: false, // keep glossy 3D eyes, iris & eyelids crisp and visible!
        hasChain: true,
        chainColor: '#e5e7eb',
        isOversize: true,
        hasWatch: true,
        isCargo: true,
      },
      worldBundle.textures
    );
    playerRig.root.visible = false; // Hide procedural geometry — Soldier.glb renders the real player!
    actorGroup.add(playerRig.root);

    const celebMap = new Map<string, HumanRig>();
    CELEBRITY_NPCS.forEach((c) => {
      const rig = createHumanRig(
        {
          skinColor: c.skinColor,
          shirtColor: c.shirtColor,
          jacketColor: c.jacketColor,
          pantsColor: c.pantsColor,
          shoeColor: c.shoeColor,
          hairStyle: c.hairStyle,
          hairColor: c.hairColor,
          hasCap: c.hasCap,
          capColor: c.capColor,
          hasGlasses: c.hasGlasses,
          glassesColor: c.glassesColor,
          hasChain: c.hasChain,
          chainColor: c.chainColor,
          prop: c.role === 'dembow' ? 'mic' : c.role === 'bachata' ? 'guitar' : 'none',
        },
        worldBundle.textures
      );
      const y = getSurfaceHeight(c.x, c.z);
      rig.root.position.set(c.x, y, c.z);
      rig.root.rotation.y = c.yaw;
      rig.root.visible = false; // Hide procedural geometry — Soldier.glb / Michelle.glb render real NPCs!
      actorGroup.add(rig.root);

      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.15, 0.06, 8, 24),
        new THREE.MeshBasicMaterial({ color: c.accentColor, toneMapped: false })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.set(c.x, y + 0.14, c.z);
      actorGroup.add(ring);

      celebMap.set(c.id, rig);
    });

    const ambMap = new Map<string, HumanRig>();
    simRef.current.ambients.forEach((a) => {
      const rig = createHumanRig(
        {
          skinColor: a.skinColor,
          shirtColor: a.shirtColor,
          pantsColor: a.pantsColor,
          shoeColor: a.shoeColor,
          hairStyle: a.hairStyle,
          hairColor: a.hairColor,
          hasCap: a.hasCap,
          capColor: a.capColor,
          hasGlasses: a.hasGlasses,
          hasChain: a.hasChain,
          chainColor: a.chainColor,
          isOversize: a.isOversize,
          hasWatch: a.hasChain,
        },
        worldBundle.textures
      );
      rig.root.position.set(a.x, getSurfaceHeight(a.x, a.z), a.z);
      rig.root.visible = false; // Hide procedural geometry — Michelle.glb renders real pedestrians!
      actorGroup.add(rig.root);
      ambMap.set(a.id, rig);
    });

    const vehMap = new Map<string, VehicleRig>();
    simRef.current.vehicles.forEach((v) => {
      const rig = createVehicleRig(v.type, v.color, v.neonColor, worldBundle.textures);
      rig.root.position.set(v.x, v.y, v.z);
      rig.root.rotation.y = v.yaw;
      if (shouldUseFerrariGlb(v.type)) {
        // Hide procedural box car — real ferrari.glb replaces it immediately!
        rig.root.visible = false;
      }
      actorGroup.add(rig.root);
      vehMap.set(v.id, rig);
    });

    // Overhead Black-and-White Helicopter matching the cover collage!
    const heliRig = createHelicopterRig();
    heliRig.root.position.set(45, 34, 62);
    actorGroup.add(heliRig.root);

    rigsRef.current = {
      player: playerRig,
      celebrities: celebMap,
      ambients: ambMap,
      vehicles: vehMap,
      helicopter: heliRig,
    };

    scene.fog = new THREE.FogExp2('#c4936a', 0.0022);

    return () => {
      scene.remove(actorGroup);
      sparkGeo.dispose();
      sparkMat.dispose();
      playerRig.dispose();
      celebMap.forEach((r) => r.dispose());
      ambMap.forEach((r) => r.dispose());
      rigsRef.current?.glbPlayer?.dispose();
      rigsRef.current?.glbCelebrities?.forEach((r) => r.dispose());
      rigsRef.current?.glbAmbients?.forEach((r) => r.dispose());
      vehMap.forEach((r) => r.dispose());
      heliRig.dispose();
      worldBundle.world.dispose();
      worldBundle.textures.dispose();
      soundRef.current?.dispose();
    };
  }, [gl, scene, worldBundle]);

  // Mount real Soldier.glb, Michelle.glb, and ferrari.glb independently as soon as each file finishes loading!
  useEffect(() => {
    const actorGroup = actorGroupRef.current;
    const rigs = rigsRef.current;
    if (!actorGroup || !rigs) return;

    const contactTex = worldBundle.textures.contactShadow;
    const applied = glbAppliedRef.current;

    // 0. CUSTOM PROTAGONIST character (3).glb + Mixamo Idle/Walking FBX -> REPLACES Soldier player
    // Build retargeted clips when both the GLB and the FBX scenes are available
    const canBuildCustom =
      glbBundle.characterScene && (glbBundle.characterIdleScene || glbBundle.characterWalkScene);
    if (glbBundle.characterScene && !applied.character) {
      applied.character = true;
      // Mount immediately with native clips if any; retargeted clips swap in once FBX arrives
      const customRig = createCustomCharacterRig(glbBundle.characterScene, {}, {
        contactShadowTex: contactTex,
      });
      if (customRig) {
        customRig.root.position.set(simRef.current.playerX, simRef.current.playerY, simRef.current.playerZ);
        customRig.root.rotation.y = simRef.current.playerYaw;
        actorGroup.add(customRig.root);
        if (rigs.glbPlayer) {
          actorGroup.remove(rigs.glbPlayer.root);
          rigs.glbPlayer.dispose();
        }
        rigs.player.root.visible = false;
        rigs.glbPlayer = customRig;
      }
    }
    if (canBuildCustom && !applied.characterRetargeted) {
      applied.characterRetargeted = true;
      const clips = buildCustomCharacterClips(
        glbBundle.characterScene,
        glbBundle.characterIdleScene,
        glbBundle.characterWalkScene
      );
      const customRig = createCustomCharacterRig(glbBundle.characterScene, clips, {
        contactShadowTex: contactTex,
      });
      if (customRig) {
        customRig.root.position.set(simRef.current.playerX, simRef.current.playerY, simRef.current.playerZ);
        customRig.root.rotation.y = simRef.current.playerYaw;
        actorGroup.add(customRig.root);
        if (rigs.glbPlayer) {
          actorGroup.remove(rigs.glbPlayer.root);
          rigs.glbPlayer.dispose();
        }
        rigs.player.root.visible = false;
        rigs.glbPlayer = customRig;
      }
    }

    // 1. REAL Soldier.glb -> Protagonist + standing Celebrity contacts
    // (Protagonist slot is reserved for the custom character GLB; Soldier only serves NPC retarget source)
    if (glbBundle.soldierScene && glbBundle.soldierClips && !applied.soldier) {
      applied.soldier = true;
      if (!rigs.glbPlayer) {
        const glbPlayer = createGlbHumanRig(glbBundle, 'soldier', {
          tintColor: '#e2e8f0',
          scale: 1.0,
          contactShadowTex: contactTex,
        });
        if (glbPlayer) {
          glbPlayer.root.position.set(simRef.current.playerX, simRef.current.playerY, simRef.current.playerZ);
          glbPlayer.root.rotation.y = simRef.current.playerYaw;
          actorGroup.add(glbPlayer.root);
          rigs.player.root.visible = false;
          rigs.glbPlayer = glbPlayer;
        }
      }

      const glbCelebs = rigs.glbCelebrities ?? new Map<string, GlbHumanRig>();
      CELEBRITY_NPCS.forEach((c) => {
        if (c.role === 'dembow' || glbCelebs.has(c.id)) return;
        const rig = createGlbHumanRig(glbBundle, 'soldier', {
          tintColor: c.shirtColor,
          scale: 1.0,
          contactShadowTex: contactTex,
        });
        if (rig) {
          rig.root.position.set(c.x, getSurfaceHeight(c.x, c.z), c.z);
          rig.root.rotation.y = c.yaw;
          actorGroup.add(rig.root);
          glbCelebs.set(c.id, rig);
        }
      });
      rigs.glbCelebrities = glbCelebs;
    }

    // 2. REAL Michelle.glb -> ALL pedestrians + Dembow celebrity dancer (with retargeted Walk/Run/Idle once Soldier is ready!)
    const canRetargetNow = Boolean(
      glbBundle.soldierScene && glbBundle.soldierClips && glbBundle.michelleScene
    );
    if (
      glbBundle.michelleScene &&
      glbBundle.michelleClips &&
      (!applied.michelle || (canRetargetNow && !applied.michelleRetargeted))
    ) {
      applied.michelle = true;
      const enrichedBundle: GlbAssetBundle = { ...glbBundle };
      if (canRetargetNow && glbBundle.soldierScene && glbBundle.soldierClips) {
        applied.michelleRetargeted = true;
        enrichedBundle.retargetedMichelleClips = buildRetargetedMichelleClips(
          glbBundle.soldierScene,
          glbBundle.soldierClips,
          glbBundle.michelleScene
        );
      }

      // Cleanly replace Michelle celebrity dancer
      const glbCelebs = rigs.glbCelebrities ?? new Map<string, GlbHumanRig>();
      CELEBRITY_NPCS.forEach((c) => {
        if (c.role !== 'dembow') return;
        const old = glbCelebs.get(c.id);
        if (old) {
          actorGroup.remove(old.root);
          old.dispose();
        }
        const rig = createGlbHumanRig(enrichedBundle, 'michelle', {
          scale: 1.02,
          contactShadowTex: contactTex,
          isDancing: true,
        });
        if (rig) {
          rig.root.position.set(c.x, getSurfaceHeight(c.x, c.z), c.z);
          rig.root.rotation.y = c.yaw;
          actorGroup.add(rig.root);
          glbCelebs.set(c.id, rig);
        }
      });
      rigs.glbCelebrities = glbCelebs;

      // Replace ALL ambient pedestrians with real Michelle.glb!
      const glbAmbs = rigs.glbAmbients ?? new Map<string, GlbHumanRig>();
      simRef.current.ambients.forEach((a) => {
        const old = glbAmbs.get(a.id);
        if (old) {
          actorGroup.remove(old.root);
          old.dispose();
        }
        const rig = createGlbHumanRig(enrichedBundle, 'michelle', {
          scale: 1.02,
          contactShadowTex: contactTex,
          isDancing: Boolean(a.isDancing),
        });
        if (rig) {
          rig.root.position.set(a.x, getSurfaceHeight(a.x, a.z), a.z);
          rig.root.rotation.y = a.yaw;
          actorGroup.add(rig.root);
          glbAmbs.set(a.id, rig);
        }
      });
      rigs.glbAmbients = glbAmbs;
    }

    // 3. REAL ferrari.glb -> ALL luxury, sport, sedan, SUV, van, pickup & PN patrol cars in distinct glossy colors!
    if (glbBundle.ferrariScene && !applied.ferrari) {
      applied.ferrari = true;
      simRef.current.vehicles.forEach((v) => {
        if (!shouldUseFerrariGlb(v.type)) return;
        const prev = rigs.vehicles.get(v.id);
        if (prev) {
          actorGroup.remove(prev.root);
          prev.dispose();
        }
        const realCar = createGlbSupercarRig(glbBundle, v.type, v.color, v.neonColor);
        if (realCar) {
          realCar.root.position.set(v.x, v.y, v.z);
          realCar.root.rotation.y = v.yaw;
          actorGroup.add(realCar.root);
          rigs.vehicles.set(v.id, realCar);
        }
      });
    }
  }, [glbBundle, worldBundle]);

  const persistSave = () => {
    try {
      localStorage.setItem(
        SAVE_KEY,
        JSON.stringify({
          money: simRef.current.money,
          completedMissions: Array.from(simRef.current.completedMissions),
        })
      );
    } catch {
      // ignore
    }
  };

  const pushToast = (title: string, detail: string | undefined, tone: 'gold' | 'red' | 'blue' | 'green') => {
    simRef.current.toastCounter += 1;
    simRef.current.toast = { title, detail, tone, id: simRef.current.toastCounter };
    simRef.current.toastTimer = 4.0;
  };

  useEffect(() => {
    controllerRef.current = {
      startGame() {
        soundRef.current?.unlock();
        if (soundRef.current?.getStation() === 'off') soundRef.current.setStation('dembow');
        simRef.current.started = true;
        onStartedChange(true);
        pushToast('Santo Domingo', '19 Vehículos · Bugatti · Ferrari · Lamborghini · PN · Motores', 'gold');
      },
      enableIntroMusic() {
        soundRef.current?.unlock();
        if (soundRef.current?.getStation() === 'off') soundRef.current.setStation('dembow');
        return Boolean(soundRef.current?.isMusicActive());
      },
      toggleIntroMusic() {
        return Boolean(soundRef.current?.toggleIntroMusic());
      },
      acceptMission(npc) {
        const spec = MISSIONS[npc.missionId];
        if (!spec) return;
        simRef.current.activeMission = {
          spec,
          timeLeft: spec.timeLimit,
          startX: simRef.current.playerX,
          startZ: simRef.current.playerZ,
        };
        simRef.current.dialogueNpc = null;
        pushToast(spec.title, `${spec.targetLabel} · +RD$ ${spec.rewardRD.toLocaleString()}`, 'gold');
      },
      closeDialogue() {
        simRef.current.dialogueNpc = null;
      },
      cycleRadio() {
        soundRef.current?.unlock();
        soundRef.current?.cycleStation();
      },
      setRadioStation(station) {
        soundRef.current?.unlock();
        soundRef.current?.setStation(station);
      },
      setRadioVolume(v) {
        simRef.current.radioVolume = v;
        soundRef.current?.setVolume(v);
      },
      cycleTimeMode() {
        const next: TimeMode =
          simRef.current.timeMode === 'day'
            ? 'sunset'
            : simRef.current.timeMode === 'sunset'
            ? 'night'
            : 'day';
        simRef.current.timeMode = next;
        onTimeModeChange(next);
      },
      teleportToRegion(x, z) {
        const s = simRef.current;
        s.inVehicleId = null;
        s.enteringVehId = null;
        s.enteringPhase = 'none';
        s.enterTimer = 0;
        s.exitTimer = 0;
        s.combatAction = null;
        s.combatTimer = 0;
        const y = getSurfaceHeight(x, z);
        const res = resolveSolidCollisions(x, y, z, 0.7, worldBundle.world.colliders);
        s.playerX = res.x;
        s.playerZ = res.z;
        s.playerY = getSurfaceHeight(res.x, res.z);
        const r = getRegionAt(res.x, res.z);
        pushToast(REGION_INFO[r].name, REGION_INFO[r].subtitle, 'blue');
      },
      respawn() {
        const s = simRef.current;
        s.health = 100;
        s.armor = 100;
        s.wantedStars = 0;
        s.wantedTimer = 0;
        s.busted = false;
        s.wasted = false;
        s.inVehicleId = null;
        s.enteringVehId = null;
        s.enteringPhase = 'none';
        s.enterTimer = 0;
        s.exitTimer = 0;
        s.combatAction = null;
        s.combatTimer = 0;
        s.combatHitDone = false;
        s.combatHitsGiven = 0;
        s.playerX = 45;
        s.playerZ = 112;
        s.playerY = getSurfaceHeight(45, 112);
        s.playerYaw = Math.PI;
        s.camYaw = Math.PI;
        s.playerMoveSpeed = 0;
        s.playerVelY = 0;
        s.onGround = true;
      },
    };
  }, [controllerRef, onStartedChange, onTimeModeChange, worldBundle]);

  useEffect(() => {
    let radioDownTime = 0;

    const onKeyDown = (e: KeyboardEvent) => {
      const code = e.code;
      const inp = inputRef.current;
      const s = simRef.current;

      if (code === 'KeyW' || code === 'ArrowUp') inp.forward = true;
      if (code === 'KeyS' || code === 'ArrowDown') inp.backward = true;
      if (code === 'KeyA' || code === 'ArrowLeft') inp.left = true;
      if (code === 'KeyD' || code === 'ArrowRight') inp.right = true;
      if (code === 'ShiftLeft' || code === 'ShiftRight') inp.sprint = true;
      if (code === 'Space') {
        inp.drift = true;
        if (s.started && !s.inVehicleId && s.onGround) {
          s.playerVelY = 8.6; // Crisp athletic GTA jump impulse!
          s.onGround = false;
        }
      }
      if (code === 'KeyQ') inp.wheelie = true;
      if (code === 'KeyH') inp.horn = true;

      if (!s.started) return;

      const triggerKick = () => {
        if (
          s.inVehicleId ||
          s.dialogueNpc ||
          s.enteringVehId ||
          s.busted ||
          s.wasted ||
          s.combatTimer > 0 ||
          s.exitTimer > 0
        ) {
          return;
        }
        soundRef.current?.unlock();
        soundRef.current?.playPunchWhoosh();
        s.combatAction = 'kick';
        s.combatDuration = 0.56;
        s.combatTimer = 0.56;
        s.combatHitDone = false;
      };

      if (code === 'KeyV' && !e.repeat) {
        triggerKick();
        return;
      }

      if (code === 'KeyR' && !e.repeat) {
        radioDownTime = performance.now();
        soundRef.current?.unlock();
        onRadioWheelOpenChange(true);
      }

      if (code === 'KeyF' || code === 'KeyE') {
        if (s.dialogueNpc) {
          if (code === 'KeyE') controllerRef.current?.acceptMission(s.dialogueNpc);
          return;
        }
        if (code === 'KeyE' && !s.inVehicleId) {
          const nearNpc = CELEBRITY_NPCS.find(
            (n) => Math.hypot(n.x - s.playerX, n.z - s.playerZ) < 6.2
          );
          if (nearNpc) {
            s.dialogueNpc = nearNpc;
            s.enteringVehId = null;
            s.enteringPhase = 'none';
            s.combatAction = null;
            s.combatTimer = 0;
            return;
          }
        }
        if (s.inVehicleId) {
          const v = s.vehicles.find((x) => x.id === s.inVehicleId);
          if (v) {
            soundRef.current?.unlock();
            soundRef.current?.playDoorLatch();
            s.inVehicleId = null;
            s.enteringVehId = null;
            s.enteringPhase = 'none';
            s.combatAction = null;
            s.combatTimer = 0;
            s.exitTimer = 0.45;
            const isMoto = VEHICLE_SPECS[v.type].isMoto;
            const doorOff = isMoto ? 1.35 : 2.15;
            const ex = v.x + Math.cos(v.yaw) * doorOff;
            const ez = v.z - Math.sin(v.yaw) * doorOff;
            const exitCheck = resolveSolidCollisions(ex, v.y, ez, 0.55, worldBundle.world.colliders);
            s.playerX = exitCheck.x;
            s.playerZ = exitCheck.z;
            s.playerY = getSurfaceHeight(s.playerX, s.playerZ);
            s.playerYaw = v.yaw;
            if (isPoliceVehicleType(v.type)) v.sirenOn = false;
          }
          return;
        }
        if (s.enteringVehId) {
          s.enteringVehId = null;
          s.enteringPhase = 'none';
          s.enterTimer = 0;
          return;
        }
        let bestV: VehicleState | null = null;
        let bestD = 6.2;
        for (const v of s.vehicles) {
          const d = Math.hypot(v.x - s.playerX, v.z - s.playerZ);
          if (d < bestD) {
            bestD = d;
            bestV = v;
          }
        }
        if (bestV) {
          soundRef.current?.unlock();
          s.combatAction = null;
          s.combatTimer = 0;
          s.enteringVehId = bestV.id;
          if (bestD < 2.6) {
            s.enteringPhase = 'open_enter';
            s.enterTimer = 0.62;
            s.playerYaw = Math.atan2(bestV.x - s.playerX, bestV.z - s.playerZ);
            soundRef.current?.playDoorLatch();
          } else {
            s.enteringPhase = 'walk_to_door';
            s.enterTimer = 0;
          }
        }
      }

      if (code === 'KeyT') controllerRef.current?.cycleTimeMode();
      if (code === 'KeyL' && s.inVehicleId) {
        const v = s.vehicles.find((x) => x.id === s.inVehicleId);
        if (v) v.lightsOn = !v.lightsOn;
      }
      if (code === 'Escape' && s.dialogueNpc) {
        s.dialogueNpc = null;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const code = e.code;
      const inp = inputRef.current;
      if (code === 'KeyW' || code === 'ArrowUp') inp.forward = false;
      if (code === 'KeyS' || code === 'ArrowDown') inp.backward = false;
      if (code === 'KeyA' || code === 'ArrowLeft') inp.left = false;
      if (code === 'KeyD' || code === 'ArrowRight') inp.right = false;
      if (code === 'ShiftLeft' || code === 'ShiftRight') inp.sprint = false;
      if (code === 'Space') inp.drift = false;
      if (code === 'KeyQ') inp.wheelie = false;
      if (code === 'KeyH') inp.horn = false;

      if (code === 'KeyR') {
        const heldMs = performance.now() - radioDownTime;
        if (heldMs < 240) {
          controllerRef.current?.cycleRadio();
        }
        onRadioWheelOpenChange(false);
      }
    };

    let dragging = false;
    let lastX = 0;
    let downTime = 0;
    let downX = 0;
    let downY = 0;
    let downButton = -1;

    const onPointerDown = (e: PointerEvent) => {
      if ((e.target as HTMLElement).tagName === 'CANVAS') {
        dragging = true;
        simRef.current.camDragging = true;
        lastX = e.clientX;
        downTime = performance.now();
        downX = e.clientX;
        downY = e.clientY;
        downButton = e.button;
      }
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      lastX = e.clientX;
      simRef.current.camYaw -= dx * 0.0065;
      simRef.current.camYawOffset -= dx * 0.0065;
    };
    const onPointerUp = (e: PointerEvent) => {
      const s = simRef.current;
      if (dragging) {
        const elapsedMs = performance.now() - downTime;
        const movedPx = Math.hypot(e.clientX - downX, e.clientY - downY);
        if (
          elapsedMs < 220 &&
          movedPx < 8 &&
          s.started &&
          !s.inVehicleId &&
          !s.dialogueNpc &&
          !s.enteringVehId &&
          !s.busted &&
          !s.wasted &&
          s.combatTimer <= 0 &&
          s.exitTimer <= 0
        ) {
          if (downButton === 0) {
            soundRef.current?.unlock();
            soundRef.current?.playPunchWhoosh();
            s.combatAction = s.combatComboLeft ? 'punch_left' : 'punch_right';
            s.combatComboLeft = !s.combatComboLeft;
            s.combatDuration = 0.42;
            s.combatTimer = 0.42;
            s.combatHitDone = false;
          } else if (downButton === 2) {
            soundRef.current?.unlock();
            soundRef.current?.playPunchWhoosh();
            s.combatAction = 'kick';
            s.combatDuration = 0.56;
            s.combatTimer = 0.56;
            s.combatHitDone = false;
          }
        }
      }
      dragging = false;
      downButton = -1;
      simRef.current.camDragging = false;
    };
    const onContextMenu = (e: MouseEvent) => {
      if ((e.target as HTMLElement).tagName === 'CANVAS' && simRef.current.started) {
        e.preventDefault();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('contextmenu', onContextMenu);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('contextmenu', onContextMenu);
    };
  }, [controllerRef, onRadioWheelOpenChange, worldBundle]);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const s = simRef.current;
    const inp = inputRef.current;
    const rigs = rigsRef.current;
    const colliders = worldBundle.world.colliders;
    s.elapsed += dt;

    if (s.toastTimer > 0) {
      s.toastTimer -= dt;
      if (s.toastTimer <= 0) s.toast = null;
    }

    // Cycle Semáforos (Green 8s -> Yellow 2s -> Red 8s)
    s.trafficPhase = (s.elapsed % 18);
    const isRedLight = s.trafficPhase >= 10;
    const isYellowLight = s.trafficPhase >= 8 && s.trafficPhase < 10;
    worldBundle.world.trafficLights.forEach((tl) => {
      tl.redMat.emissiveIntensity = isRedLight ? 3.2 : 0.15;
      tl.yellowMat.emissiveIntensity = isYellowLight ? 3.2 : 0.15;
      tl.greenMat.emissiveIntensity = !isRedLight && !isYellowLight ? 3.2 : 0.15;
    });

    // Update impact spark particles physics
    const pool = sparksRef.current;
    for (let i = 0; i < pool.length; i++) {
      const p = pool[i];
      if (p.life > 0) {
        p.life -= dt;
        p.vy -= 18 * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        const sc = Math.max(0.1, p.life * 2.2);
        p.mesh.scale.setScalar(sc);
        if (p.life <= 0) p.mesh.visible = false;
      }
    }

    if (s.shakeTime > 0) s.shakeTime = Math.max(0, s.shakeTime - dt);

    // Dynamic lighting preset tuning
    if (s.timeMode === 'day') {
      _skyMid.set('#c4dff0');
      _sunCol.set('#fff3d1');
      _hemiSky.set('#a8dcfa');
      _hemiGnd.set('#4c6b3a');
      worldBundle.world.lampBulbs.emissiveIntensity = 0.45;
      if (sunLightRef.current) {
        sunLightRef.current.position.set(110, 145, 90);
        sunLightRef.current.intensity = 2.65;
      }
      if (hemiLightRef.current) hemiLightRef.current.intensity = 0.92;
      if (fillLightRef.current) fillLightRef.current.intensity = 0.45;
    } else if (s.timeMode === 'sunset') {
      _skyMid.set('#d98457');
      _sunCol.set('#ffb067');
      _hemiSky.set('#fb923c');
      _hemiGnd.set('#2c3a47');
      worldBundle.world.lampBulbs.emissiveIntensity = 2.4;
      if (sunLightRef.current) {
        sunLightRef.current.position.set(-160, 40, 115);
        sunLightRef.current.intensity = 2.35;
      }
      if (hemiLightRef.current) hemiLightRef.current.intensity = 0.78;
      if (fillLightRef.current) fillLightRef.current.intensity = 0.35;
    } else {
      _skyMid.set('#0e1d3b');
      _sunCol.set('#93c5fd');
      _hemiSky.set('#1e3a8a');
      _hemiGnd.set('#0f172a');
      worldBundle.world.lampBulbs.emissiveIntensity = 3.8;
      if (sunLightRef.current) {
        sunLightRef.current.position.set(80, 120, -90);
        sunLightRef.current.intensity = 0.82;
      }
      if (hemiLightRef.current) hemiLightRef.current.intensity = 0.48;
      if (fillLightRef.current) fillLightRef.current.intensity = 0.32;
    }

    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.lerp(_skyMid, 0.08);
      scene.fog.density = s.timeMode === 'night' ? 0.0034 : 0.0021;
    }
    if (sunLightRef.current) sunLightRef.current.color.lerp(_sunCol, 0.08);
    if (hemiLightRef.current) {
      hemiLightRef.current.color.lerp(_hemiSky, 0.08);
      hemiLightRef.current.groundColor.lerp(_hemiGnd, 0.08);
    }

    // Ocean wave scrolling
    worldBundle.world.ocean.position.y = -0.78 + Math.sin(s.elapsed * 1.35) * 0.14;
    worldBundle.world.oceanNormal.offset.x += dt * 0.032;
    worldBundle.world.oceanNormal.offset.y += dt * 0.021;

    // Live Dominican Flag Cloth Simulation
    const fAttr = worldBundle.world.flagMesh.geometry.attributes.position as THREE.BufferAttribute;
    const fBase = worldBundle.world.flagBasePos;
    for (let i = 0; i < fAttr.count; i++) {
      const bx = fBase[i * 3];
      const by = fBase[i * 3 + 1];
      const weight = Math.max(0, bx / 6.8);
      const wave =
        Math.sin(bx * 1.15 - s.elapsed * 5.2 + by * 0.3) * 0.42 * weight +
        Math.sin(bx * 2.2 - s.elapsed * 8.4) * 0.16 * weight;
      fAttr.setZ(i, wave);
    }
    fAttr.needsUpdate = true;
    worldBundle.world.flagMesh.geometry.computeVertexNormals();

    worldBundle.world.smallFlags.forEach((sf) => {
      const attr = sf.mesh.geometry.attributes.position as THREE.BufferAttribute;
      const base = sf.basePos;
      for (let i = 0; i < attr.count; i++) {
        const bx = base[i * 3];
        const by = base[i * 3 + 1];
        const weight = Math.max(0, bx / 3.2);
        const wave =
          Math.sin(bx * 1.4 - s.elapsed * 5.0 + sf.phase + by * 0.35) * 0.24 * weight +
          Math.sin(bx * 2.5 - s.elapsed * 7.8 + sf.phase) * 0.08 * weight;
        attr.setZ(i, wave);
      }
      attr.needsUpdate = true;
      sf.mesh.geometry.computeVertexNormals();
    });

    worldBundle.world.fountainSprays.forEach((sp, i) => {
      sp.scale.y = 0.8 + Math.sin(s.elapsed * 5 + i * 0.9) * 0.25;
    });

    if (!rigs) return;

    // Update Celebrity NPCs via THREE.AnimationMixer (real GLB Soldier/Michelle when loaded!)
    CELEBRITY_NPCS.forEach((npc) => {
      const glbRig = rigs.glbCelebrities?.get(npc.id);
      if (glbRig) {
        updateGlbHumanAnimation(glbRig, npc.role === 'dembow' ? 'dance' : 'idle', dt, 1);
        return;
      }
      const rig = rigs.celebrities.get(npc.id);
      if (!rig) return;
      const isSpeaking = s.dialogueNpc?.id === npc.id;
      const headDiff = isSpeaking
        ? Math.atan2(s.playerX - npc.x, s.playerZ - npc.z) - npc.yaw
        : 0;
      const headYaw = Math.abs(Math.atan2(Math.sin(headDiff), Math.cos(headDiff))) < 1.5
        ? Math.atan2(Math.sin(headDiff), Math.cos(headDiff)) * 0.6
        : 0;
      if (npc.role === 'dembow') updateHumanAnimation(rig, 'dembow', dt, 1, headYaw, 0, isSpeaking);
      else if (npc.role === 'bachata') updateHumanAnimation(rig, 'guitar', dt, 1, headYaw, 0, isSpeaking);
      else updateHumanAnimation(rig, 'idle', dt, 1, headYaw, 0, isSpeaking);
    });

    // Update Ambient NPCs via THREE.AnimationMixer with hit reaction & knockback physics
    s.ambients.forEach((a) => {
      const glbRig = rigs.glbAmbients?.get(a.id);
      const rig = rigs.ambients.get(a.id);
      if (!rig && !glbRig) return;
      if (a.downedTimer > 0) a.downedTimer = Math.max(0, a.downedTimer - dt);

      let mode: 'idle' | 'walk' | 'run' | 'dance' = 'idle';
      let speedRatio = 1.0;

      if (a.hitTimer > 0) {
        a.hitTimer = Math.max(0, a.hitTimer - dt);
        const nx = a.x + a.knockbackVx * dt;
        const nz = a.z + a.knockbackVz * dt;
        const col = resolveSolidCollisions(nx, getSurfaceHeight(nx, nz), nz, 0.55, colliders);
        if (!isOceanAt(col.x, col.z)) {
          a.x = col.x;
          a.z = col.z;
        }
        const damp = Math.exp(-6.5 * dt);
        a.knockbackVx *= damp;
        a.knockbackVz *= damp;
        if (glbRig) {
          updateGlbHumanAnimation(glbRig, 'idle', dt, 1.0);
          glbRig.model.rotation.z = Math.sin(a.hitTimer * 24) * 0.25;
        } else if (rig) {
          updateHumanAnimation(rig, 'hit_react', dt, 1.0);
        }
      } else if (a.isDancing) {
        mode = 'dance';
        if (glbRig) {
          glbRig.model.rotation.z = 0;
          updateGlbHumanAnimation(glbRig, 'dance', dt, 1.0);
        } else if (rig) {
          updateHumanAnimation(rig, 'dance', dt);
        }
      } else {
        const prevX = a.x;
        const prevZ = a.z;
        a.phase += dt * a.speed * 0.35;
        const tx = a.baseX + Math.cos(a.phase) * a.patrolRadius;
        const tz = a.baseZ + Math.sin(a.phase * 0.8) * a.patrolRadius;
        const col = resolveSolidCollisions(tx, getSurfaceHeight(tx, tz), tz, 0.55, colliders);
        const stepSpeed = Math.hypot(col.x - prevX, col.z - prevZ) / Math.max(dt, 0.001);
        if (stepSpeed > 0.15) {
          a.yaw = Math.atan2(col.x - prevX, col.z - prevZ);
          mode = 'walk';
          speedRatio = THREE.MathUtils.clamp(stepSpeed / 1.45, 0.65, 1.4);
        }
        a.x = col.x;
        a.z = col.z;
        if (glbRig) {
          glbRig.model.rotation.z = 0;
          updateGlbHumanAnimation(glbRig, mode, dt, speedRatio);
        } else if (rig) {
          updateHumanAnimation(rig, mode === 'walk' ? 'walk' : 'idle', dt, THREE.MathUtils.clamp(stepSpeed / 2.2, 0.6, 1.3));
        }
      }
      const gy = getSurfaceHeight(a.x, a.z);
      if (glbRig) {
        glbRig.root.position.set(a.x, gy, a.z);
        glbRig.root.rotation.y = a.yaw;
      } else if (rig) {
        rig.root.position.set(a.x, gy, a.z);
        rig.root.rotation.y = a.yaw;
      }
    });

    if (s.wantedStars > 0 && !s.busted && !s.wasted) {
      s.wantedTimer -= dt;
      if (s.wantedTimer <= 0) {
        s.wantedStars = Math.max(0, s.wantedStars - 1);
        s.wantedTimer = s.wantedStars > 0 ? 18 : 0;
      }
    }

    if (s.activeMission) {
      s.activeMission.timeLeft -= dt;
      const dist = Math.hypot(
        s.playerX - s.activeMission.spec.targetX,
        s.playerZ - s.activeMission.spec.targetZ
      );
      worldBundle.world.beaconGroup.visible = true;
      worldBundle.world.beaconGroup.position.set(
        s.activeMission.spec.targetX,
        getSurfaceHeight(s.activeMission.spec.targetX, s.activeMission.spec.targetZ),
        s.activeMission.spec.targetZ
      );
      worldBundle.world.beaconGroup.rotation.y += dt * 1.4;

      if (dist < 10.5) {
        const reward = s.activeMission.spec.rewardRD;
        s.money += reward;
        s.completedMissions.add(s.activeMission.spec.id);
        s.wantedStars = 0;
        s.wantedTimer = 0;
        soundRef.current?.playCashChime();
        persistSave();
        pushToast('Misión Completada', `+RD$ ${reward.toLocaleString()} · ${s.activeMission.spec.title}`, 'gold');
        s.activeMission = null;
        worldBundle.world.beaconGroup.visible = false;
      } else if (s.activeMission.timeLeft <= 0) {
        pushToast('Tiempo Agotado', 'Vuelve con el contacto', 'red');
        s.activeMission = null;
        worldBundle.world.beaconGroup.visible = false;
      }
    } else {
      worldBundle.world.beaconGroup.visible = false;
    }

    let activeVeh: VehicleState | null = null;
    let sirenMax = 0;

    if (s.started && !s.dialogueNpc && !s.busted && !s.wasted) {
      if (s.inVehicleId) {
        const v = s.vehicles.find((x) => x.id === s.inVehicleId);
        if (v) {
          activeVeh = v;
          const spec = VEHICLE_SPECS[v.type];
          const throttle = (inp.forward ? 1 : 0) - (inp.backward ? 1 : 0);
          const steerIn = (inp.left ? 1 : 0) - (inp.right ? 1 : 0);

          // Trigger exhaust backfire pop on high-RPM throttle lift-off!
          const isBackfireCar =
            v.type === 'civic' ||
            v.type === 'bmwm4' ||
            v.type === 'ferrari' ||
            v.type === 'bugatti' ||
            v.type === 'lamborghini' ||
            v.type === 'superbike';
          if (isBackfireCar && v.prevThrottle > 0 && throttle <= 0 && v.speed > spec.maxSpeed * 0.36) {
            v.backfireTimer = 0.22;
            soundRef.current?.playBackfirePop();
          }
          v.prevThrottle = throttle;
          if (v.backfireTimer > 0) v.backfireTimer = Math.max(0, v.backfireTimer - dt);

          v.isNitro = inp.sprint && inp.forward && v.nitro > 4;
          const maxSpd = spec.maxSpeed * (v.isNitro ? 1.38 : 1.0);
          const acc = spec.accel * (v.isNitro ? 1.65 : 1.0);

          if (v.isNitro) v.nitro = Math.max(0, v.nitro - dt * 28);
          else v.nitro = Math.min(100, v.nitro + dt * 9);

          if (throttle > 0) v.speed += acc * dt;
          else if (throttle < 0) v.speed -= (v.speed > 0 ? spec.brake : spec.accel * 0.65) * dt;
          else v.speed *= Math.exp(-1.9 * dt);

          if (inp.drift) v.speed *= Math.exp(-1.3 * dt);
          v.speed = THREE.MathUtils.clamp(v.speed, -spec.maxSpeed * 0.38, maxSpd);
          v.isDrifting = inp.drift && Math.abs(v.speed) > 8;
          v.hornActive = inp.horn;

          const speedFactor = Math.min(1, Math.abs(v.speed) / 6.5) * (v.speed >= -0.1 ? 1 : -1);
          const driftMult = v.isDrifting ? 1.48 : 1.0;
          v.yaw += steerIn * spec.turnRate * driftMult * speedFactor * dt;
          v.steer = THREE.MathUtils.damp(v.steer, steerIn * 0.48, 10, dt);

          // Real dynamic corner lean angle for Superbike 1000cc & CG-150!
          const targetLean = spec.isMoto
            ? -steerIn * Math.min(1, Math.abs(v.speed) / 18) * (v.type === 'superbike' ? 0.56 : 0.36)
            : 0;
          v.leanAngle = THREE.MathUtils.damp(v.leanAngle, targetLean, 9.5, dt);

          // SUB-STEPPED SOLID COLLISION SWEEP (prevents tunneling through ANY wall/house/tree!)
          const moveDist = Math.abs(v.speed) * dt;
          const subSteps = Math.max(1, Math.ceil(moveDist / 0.65));
          const stepDt = dt / subSteps;
          const colRadius = spec.isMoto ? 0.52 : Math.max(spec.width * 0.56, 1.05);

          let hitAnyWall = false;
          let hitNx = 0;
          let hitNz = 0;
          for (let step = 0; step < subSteps; step++) {
            const tryX = v.x + Math.sin(v.yaw) * v.speed * stepDt;
            const tryZ = v.z + Math.cos(v.yaw) * v.speed * stepDt;
            const res = resolveSolidCollisions(tryX, v.y, tryZ, colRadius, colliders);

            if (!isOceanAt(res.x, res.z) && Math.abs(res.x) < WORLD_HALF_SIZE - 15 && Math.abs(res.z) < WORLD_HALF_SIZE - 15) {
              v.x = res.x;
              v.z = res.z;
            } else {
              hitAnyWall = true;
              hitNx = -Math.sin(v.yaw);
              hitNz = -Math.cos(v.yaw);
              break;
            }

            if (res.hit) {
              hitAnyWall = true;
              hitNx = res.nx;
              hitNz = res.nz;
              break;
            }
          }

          if (hitAnyWall) {
            const impactSpd = Math.abs(v.speed);
            if (impactSpd > 6) {
              soundRef.current?.playCrash();
              spawnImpactSparks(v.x - hitNx * colRadius * 0.8, v.y, v.z - hitNz * colRadius * 0.8, hitNx, hitNz, Math.min(18, Math.floor(impactSpd * 0.6)));
              s.shakeTime = 0.22;
              s.shakeIntensity = Math.min(0.65, impactSpd * 0.018);
              if (impactSpd > 14) {
                if (s.armor > 0) s.armor = Math.max(0, s.armor - Math.round(impactSpd * 0.22));
                else s.health = Math.max(0, s.health - Math.round(impactSpd * 0.16));
                if (s.health <= 0) s.wasted = true;
              }
            }
            // Realistic bounce restitution along surface normal
            v.speed = -v.speed * 0.28;
          }

          v.y = getSurfaceHeight(v.x, v.z, v.y);
          v.wheelRot += (v.speed / (spec.isMoto ? 0.34 : 0.38)) * dt;

          if (spec.isMoto && inp.wheelie && v.speed > 4) {
            v.wheelieAngle = THREE.MathUtils.damp(v.wheelieAngle, -0.58, 7.5, dt);
            v.corteCooldown -= dt;
            if (v.corteCooldown <= 0) {
              v.corteCooldown = 0.09 + Math.random() * 0.08;
              soundRef.current?.playCortePop();
            }
          } else {
            v.wheelieAngle = THREE.MathUtils.damp(v.wheelieAngle, 0, 8.5, dt);
          }

          if (!s.camDragging) {
            const diffCam = Math.atan2(Math.sin(v.yaw - s.camYaw), Math.cos(v.yaw - s.camYaw));
            s.camYaw += diffCam * (1 - Math.exp(-3.8 * dt));
          }
          s.camYawOffset = THREE.MathUtils.damp(s.camYawOffset, 0, 2.2, dt);
          s.playerX = v.x;
          s.playerY = v.y;
          s.playerZ = v.z;
          s.playerYaw = v.yaw;
          s.playerMoveSpeed = 0;
          if (v.sirenOn) sirenMax = Math.max(sirenMax, 0.75);
        }
      } else {
        // TRUE CAMERA-RELATIVE GTA ON-FOOT MOVEMENT (independent camYaw — zero spinning like a car!)
        const moveF = (inp.forward ? 1 : 0) - (inp.backward ? 1 : 0);
        const moveR = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
        const hasInput = moveF !== 0 || moveR !== 0;

        // Player movement cancels any pending vehicle walk-in sequence
        if (hasInput && s.enteringVehId) {
          s.enteringVehId = null;
          s.enteringPhase = 'none';
          s.enterTimer = 0;
        }

        let specialClip: 'walk' | 'enter_vehicle' | 'exit_vehicle' | 'punch_right' | 'punch_left' | 'kick' | null = null;
        let specialSpeed = 1.0;
        const enteringVeh = s.enteringVehId
          ? s.vehicles.find((x) => x.id === s.enteringVehId) ?? null
          : null;

        if (enteringVeh) {
          const isMoto = VEHICLE_SPECS[enteringVeh.type].isMoto;
          const doorOff = isMoto ? 1.15 : 1.85;
          const doorX = enteringVeh.x + Math.cos(enteringVeh.yaw) * doorOff;
          const doorZ = enteringVeh.z - Math.sin(enteringVeh.yaw) * doorOff;

          if (s.enteringPhase === 'walk_to_door') {
            const dx = doorX - s.playerX;
            const dz = doorZ - s.playerZ;
            const dist = Math.hypot(dx, dz);
            if (dist < 0.78) {
              s.enteringPhase = 'open_enter';
              s.enterTimer = 0.62;
              soundRef.current?.playDoorLatch();
            } else {
              const walkSpd = 5.2;
              const nx = s.playerX + (dx / dist) * walkSpd * dt;
              const nz = s.playerZ + (dz / dist) * walkSpd * dt;
              const res = resolveSolidCollisions(nx, s.playerY, nz, 0.5, colliders);
              if (!isOceanAt(res.x, res.z)) {
                s.playerX = res.x;
                s.playerZ = res.z;
              }
              const targetYaw = Math.atan2(dx, dz);
              const diff = Math.atan2(Math.sin(targetYaw - s.playerYaw), Math.cos(targetYaw - s.playerYaw));
              s.playerYaw += diff * Math.min(1, dt * 12);
              s.playerMoveSpeed = walkSpd;
              specialClip = 'walk';
              specialSpeed = 1.25;
            }
          }

          if (s.enteringPhase === 'open_enter') {
            s.enterTimer -= dt;
            const faceVehYaw = Math.atan2(enteringVeh.x - s.playerX, enteringVeh.z - s.playerZ);
            const diff = Math.atan2(Math.sin(faceVehYaw - s.playerYaw), Math.cos(faceVehYaw - s.playerYaw));
            s.playerYaw += diff * Math.min(1, dt * 10);
            s.playerMoveSpeed = 0;
            specialClip = 'enter_vehicle';
            specialSpeed = 1.0;

            if (s.enterTimer <= 0) {
              s.inVehicleId = enteringVeh.id;
              s.enteringVehId = null;
              s.enteringPhase = 'none';
              enteringVeh.isCivilianAI = false;
              s.playerX = enteringVeh.x;
              s.playerZ = enteringVeh.z;
              if (enteringVeh.isPoliceAI || isPoliceVehicleType(enteringVeh.type)) {
                enteringVeh.isPoliceAI = false;
                enteringVeh.sirenOn = true;
                if (s.wantedStars < 2) {
                  s.wantedStars = 2;
                  s.wantedTimer = 28;
                  pushToast('Patrulla PN Robada', '2 Estrellas · Alerta Policial', 'red');
                }
              }
            }
          }
        } else if (s.exitTimer > 0) {
          s.exitTimer = Math.max(0, s.exitTimer - dt);
          s.playerMoveSpeed = 0;
          specialClip = 'exit_vehicle';
        } else if (s.combatAction && s.combatTimer > 0) {
          s.combatTimer -= dt;
          const elapsed = s.combatDuration - s.combatTimer;
          const isKick = s.combatAction === 'kick';

          // Subtle physical step-in momentum during active swing
          if (elapsed > 0.06 && elapsed < 0.24) {
            const lunge = (isKick ? 2.4 : 1.7) * dt;
            const nx = s.playerX + Math.sin(s.playerYaw) * lunge;
            const nz = s.playerZ + Math.cos(s.playerYaw) * lunge;
            const res = resolveSolidCollisions(nx, s.playerY, nz, 0.56, colliders);
            if (!isOceanAt(res.x, res.z)) {
              s.playerX = res.x;
              s.playerZ = res.z;
            }
          }

          // Hit detection at impact apex
          const apex = isKick ? 0.22 : 0.14;
          if (!s.combatHitDone && elapsed >= apex) {
            s.combatHitDone = true;
            const reach = isKick ? 2.85 : 2.4;
            const fwdX = Math.sin(s.playerYaw);
            const fwdZ = Math.cos(s.playerYaw);
            let landedAny = false;
            s.ambients.forEach((a) => {
              const dx = a.x - s.playerX;
              const dz = a.z - s.playerZ;
              const dist = Math.hypot(dx, dz);
              if (dist > reach || dist < 0.01) return;
              const dot = (dx * fwdX + dz * fwdZ) / dist;
              if (dot < 0.25) return;
              landedAny = true;
              const nx = dx / dist;
              const nz = dz / dist;
              const kb = isKick ? 7.6 : 4.8;
              a.knockbackVx = nx * kb;
              a.knockbackVz = nz * kb;
              a.hitTimer = 0.46;
              a.hp = Math.max(0, a.hp - (isKick ? 26 : 16));
              a.yaw = Math.atan2(-dx, -dz);
              spawnImpactSparks((s.playerX + a.x) * 0.5, s.playerY + 0.7, (s.playerZ + a.z) * 0.5, nx, nz, isKick ? 12 : 8);
            });
            if (landedAny) {
              if (isKick) soundRef.current?.playKickImpact();
              else soundRef.current?.playPunchImpact();
              s.shakeTime = 0.14;
              s.shakeIntensity = isKick ? 0.28 : 0.18;
              s.combatHitsGiven += 1;
              if (s.combatHitsGiven % 2 === 0 && s.wantedStars < 3) {
                s.wantedStars = Math.min(3, s.wantedStars + 1);
                s.wantedTimer = 24;
                pushToast('Pelea Callejera', `${s.wantedStars} Estrella(s) · Alerta PN`, 'red');
              }
            }
          }

          s.playerMoveSpeed = 0;
          specialClip = s.combatAction;
          if (s.combatTimer <= 0) {
            s.combatAction = null;
            s.combatTimer = 0;
          }
        } else {
          const targetSpeed = hasInput ? (inp.sprint ? 8.8 : 4.2) : 0; // Double-speed agile sprint!
          s.playerMoveSpeed = THREE.MathUtils.damp(s.playerMoveSpeed, targetSpeed, hasInput ? 11 : 14, dt);

          if (hasInput) {
            // forward = (+sin(camYaw), +cos(camYaw)); right = (-cos(camYaw), +sin(camYaw))
            const vx = Math.sin(s.camYaw) * moveF - Math.cos(s.camYaw) * moveR;
            const vz = Math.cos(s.camYaw) * moveF + Math.sin(s.camYaw) * moveR;
            const len = Math.hypot(vx, vz) || 1;
            const nx = s.playerX + (vx / len) * s.playerMoveSpeed * dt;
            const nz = s.playerZ + (vz / len) * s.playerMoveSpeed * dt;
            const res = resolveSolidCollisions(nx, s.playerY, nz, 0.56, colliders);
            if (!isOceanAt(res.x, res.z)) {
              s.playerX = res.x;
              s.playerZ = res.z;
            }
            const targetYaw = Math.atan2(vx, vz);
            const diff = Math.atan2(Math.sin(targetYaw - s.playerYaw), Math.cos(targetYaw - s.playerYaw));
            s.playerYaw += diff * Math.min(1, dt * 11.5);
          }
        }

        // Dynamic floor height INCLUDING landing solidly on car roofs!
        let supportY = getSurfaceHeight(s.playerX, s.playerZ, s.playerY);
        for (let i = 0; i < s.vehicles.length; i++) {
          const veh = s.vehicles[i];
          const vSpec = VEHICLE_SPECS[veh.type];
          if (vSpec.isMoto) continue;
          const dx = s.playerX - veh.x;
          const dz = s.playerZ - veh.z;
          const cos = Math.cos(-veh.yaw);
          const sin = Math.sin(-veh.yaw);
          const lx = dx * cos - dz * sin;
          const lz = dx * sin + dz * cos;
          if (Math.abs(lx) <= vSpec.width * 0.5 + 0.12 && Math.abs(lz) <= vSpec.length * 0.5 + 0.12) {
            const roofY = veh.y + vSpec.height - 0.08;
            if (s.playerY >= roofY - 0.65 && roofY > supportY) {
              supportY = roofY;
            }
          }
        }

        // Realistic gravity (-20 m/s^2) and crisp landing on ground or car roofs
        if (!s.onGround || s.playerY > supportY + 0.28) {
          s.onGround = false;
          s.playerVelY -= 20.0 * dt;
          s.playerY += s.playerVelY * dt;
          if (s.playerY <= supportY) {
            s.playerY = supportY;
            s.playerVelY = 0;
            s.onGround = true;
          }
        } else {
          s.playerY = THREE.MathUtils.damp(s.playerY, supportY, 20, dt);
        }

        // Scale & fade contact shadow beneath feet based on jump height above floor/roof
        const heightAbove = Math.max(0, s.playerY - supportY);
        const shadowScale = Math.max(0.45, 1.0 - heightAbove * 0.18);
        const shadowTarget = rigs.glbPlayer ? rigs.glbPlayer.contactShadow : rigs.player.contactShadow;
        shadowTarget.scale.setScalar(shadowScale);
        shadowTarget.position.y = -heightAbove + 0.025;
        (shadowTarget.material as THREE.MeshBasicMaterial | THREE.MeshStandardMaterial).opacity =
          Math.max(0.18, 0.62 - heightAbove * 0.14);

        // Smooth head look-at tracking toward camera direction
        const headDiff = Math.atan2(Math.sin(s.camYaw - s.playerYaw), Math.cos(s.camYaw - s.playerYaw));
        const headLookYaw = Math.abs(headDiff) < 1.8 ? headDiff * 0.65 : 0;

        // Exact animation clip sync via THREE.AnimationMixer!
        if (rigs.glbPlayer) {
          if (specialClip === 'walk') {
            updateGlbHumanAnimation(rigs.glbPlayer, 'walk', dt, specialSpeed);
          } else if (specialClip) {
            updateGlbHumanAnimation(rigs.glbPlayer, 'idle', dt, 1.0);
          } else if (!s.onGround) {
            updateGlbHumanAnimation(rigs.glbPlayer, 'run', dt, 0.55);
          } else if (s.playerMoveSpeed < 0.35) {
            updateGlbHumanAnimation(rigs.glbPlayer, 'idle', dt, 1.0);
          } else if (inp.sprint && s.playerMoveSpeed > 4.6) {
            updateGlbHumanAnimation(rigs.glbPlayer, 'run', dt, THREE.MathUtils.clamp(s.playerMoveSpeed / 6.2, 0.9, 1.45));
          } else {
            updateGlbHumanAnimation(rigs.glbPlayer, 'walk', dt, THREE.MathUtils.clamp(s.playerMoveSpeed / 2.6, 0.75, 1.55));
          }
        } else {
          if (specialClip) {
            updateHumanAnimation(rigs.player, specialClip, dt, specialSpeed, 0, 0);
          } else if (!s.onGround) {
            updateHumanAnimation(rigs.player, 'jump', dt, 1.0, headLookYaw, 0);
          } else if (s.playerMoveSpeed < 0.35) {
            updateHumanAnimation(rigs.player, 'idle', dt, 1.0, headLookYaw, 0);
          } else if (inp.sprint && s.playerMoveSpeed > 4.6) {
            updateHumanAnimation(rigs.player, 'run', dt, 1.4, headLookYaw * 0.3, -0.05);
          } else {
            updateHumanAnimation(rigs.player, 'walk', dt, s.playerMoveSpeed / 3.4, headLookYaw * 0.5, 0);
          }
        }
      }
    } else if (!s.inVehicleId) {
      if (rigs.glbPlayer) updateGlbHumanAnimation(rigs.glbPlayer, 'idle', dt);
      else updateHumanAnimation(rigs.player, 'idle', dt);
    }

    // Strict Lane-Following AI Traffic & PN Patrols + Solid Collision Enforcement
    s.vehicles.forEach((v) => {
      if (v.id !== s.inVehicleId) {
        const spec = VEHICLE_SPECS[v.type];
        const colRadius = spec.isMoto ? 0.52 : 1.18;

        if ((v.isCivilianAI || v.isPoliceAI) && v.roadSegIndex !== undefined) {
          const chasing = v.isPoliceAI && s.started && s.wantedStars >= 1;
          v.sirenOn = chasing;

          if (chasing) {
            const dx = s.playerX - v.x;
            const dz = s.playerZ - v.z;
            const dist = Math.hypot(dx, dz);
            const desiredYaw = Math.atan2(dx, dz);
            const diff = Math.atan2(Math.sin(desiredYaw - v.yaw), Math.cos(desiredYaw - v.yaw));
            v.yaw += diff * Math.min(1, dt * 3.1);
            const chaseSpd = 18 + s.wantedStars * 3.6;
            v.speed = THREE.MathUtils.damp(v.speed, dist > 6.5 ? chaseSpd : 5, 3.0, dt);
            sirenMax = Math.max(sirenMax, THREE.MathUtils.clamp(1 - dist / 90, 0, 1));
          } else {
            // Strict right-hand lane following along ROAD_SEGMENTS!
            const seg = ROAD_SEGMENTS[v.roadSegIndex];
            const dir = v.roadDir ?? 1;
            const sx = dir === 1 ? seg.x1 : seg.x2;
            const sz = dir === 1 ? seg.z1 : seg.z2;
            const ex = dir === 1 ? seg.x2 : seg.x1;
            const ez = dir === 1 ? seg.z2 : seg.z1;
            const segDx = ex - sx;
            const segDz = ez - sz;
            const segLen = Math.hypot(segDx, segDz) || 1;
            const ux = segDx / segLen;
            const uz = segDz / segLen;
            // Right-hand lane perpendicular offset
            const rightX = -uz;
            const rightZ = ux;
            const laneOffset = seg.width * 0.24;

            // Obstacle & red traffic light braking lookahead!
            let blocked = false;
            for (let j = 0; j < s.vehicles.length; j++) {
              const other = s.vehicles[j];
              if (other.id === v.id) continue;
              const odx = other.x - v.x;
              const odz = other.z - v.z;
              const ahead = odx * Math.sin(v.yaw) + odz * Math.cos(v.yaw);
              const lateral = Math.abs(odx * Math.cos(v.yaw) - odz * Math.sin(v.yaw));
              if (ahead > 0 && ahead < 9.5 && lateral < 2.6) {
                blocked = true;
                break;
              }
            }
            if (!blocked && isRedLight) {
              for (let k = 0; k < TRAFFIC_LIGHT_NODES.length; k++) {
                const tl = TRAFFIC_LIGHT_NODES[k];
                const tdx = tl.x - v.x;
                const tdz = tl.z - v.z;
                const ahead = tdx * Math.sin(v.yaw) + tdz * Math.cos(v.yaw);
                const lateral = Math.abs(tdx * Math.cos(v.yaw) - tdz * Math.sin(v.yaw));
                if (ahead > 6 && ahead < 13 && lateral < 5.5) {
                  blocked = true;
                  break;
                }
              }
            }

            const cruise = blocked ? 0 : (v.aiTargetSpeed ?? 10.5);
            v.speed = THREE.MathUtils.damp(v.speed, cruise, blocked ? 5.0 : 2.5, dt);

            const prog = (v.aiProgress ?? 0) + (v.speed * dt) / segLen;
            if (prog >= 1.0) {
              const next = pickNextRoadSegment(v.roadSegIndex, ex, ez);
              v.roadSegIndex = next.segIdx;
              v.roadDir = next.dir;
              v.aiProgress = 0.04;
            } else {
              v.aiProgress = prog;
            }

            const targetX = sx + segDx * v.aiProgress + rightX * laneOffset;
            const targetZ = sz + segDz * v.aiProgress + rightZ * laneOffset;
            const dx = targetX - v.x;
            const dz = targetZ - v.z;
            if (Math.hypot(dx, dz) > 0.2) {
              const targetYaw = Math.atan2(dx, dz);
              const diff = Math.atan2(Math.sin(targetYaw - v.yaw), Math.cos(targetYaw - v.yaw));
              v.yaw += diff * Math.min(1, dt * 6.5);
            }
            v.x = THREE.MathUtils.damp(v.x, targetX, 5.0, dt);
            v.z = THREE.MathUtils.damp(v.z, targetZ, 5.0, dt);
          }

          if (chasing) {
            const nx = v.x + Math.sin(v.yaw) * v.speed * dt;
            const nz = v.z + Math.cos(v.yaw) * v.speed * dt;
            const res = resolveSolidCollisions(nx, v.y, nz, colRadius, colliders);
            if (!isOceanAt(res.x, res.z)) {
              v.x = res.x;
              v.z = res.z;
            }
          } else {
            const res = resolveSolidCollisions(v.x, v.y, v.z, colRadius, colliders);
            v.x = res.x;
            v.z = res.z;
          }

          v.y = getSurfaceHeight(v.x, v.z, v.y);
          v.wheelRot += (v.speed / 0.4) * dt;
        } else {
          v.speed *= Math.exp(-3 * dt);
          v.wheelieAngle = THREE.MathUtils.damp(v.wheelieAngle, 0, 8, dt);
          v.leanAngle = THREE.MathUtils.damp(v.leanAngle, 0, 8, dt);
        }

        // Player vehicle vs Parked/AI vehicle solid impact + sparks!
        if (activeVeh) {
          const d = Math.hypot(v.x - activeVeh.x, v.z - activeVeh.z);
          if (d < 3.4 && s.elapsed - v.lastHitTime > 0.55) {
            v.lastHitTime = s.elapsed;
            soundRef.current?.playCrash();
            const pushX = (activeVeh.x - v.x) / (d || 1);
            const pushZ = (activeVeh.z - v.z) / (d || 1);
            spawnImpactSparks((activeVeh.x + v.x) * 0.5, activeVeh.y, (activeVeh.z + v.z) * 0.5, pushX, pushZ, 12);
            activeVeh.x += pushX * 0.85;
            activeVeh.z += pushZ * 0.85;
            activeVeh.speed *= 0.32;
            s.shakeTime = 0.2;
            s.shakeIntensity = 0.45;

            if (v.isPoliceAI) {
              s.wantedStars = Math.min(5, s.wantedStars + 1);
              s.wantedTimer = 26;
              if (s.armor > 0) s.armor = Math.max(0, s.armor - 12);
              else s.health = Math.max(0, s.health - 14);
              pushToast('Choque con la PN', `${s.wantedStars} Estrella(s)`, 'red');
              if (s.health <= 0) s.wasted = true;
            }
          }
        }
      }

      const rig = rigs.vehicles.get(v.id);
      if (rig) {
        rig.root.position.set(v.x, v.y, v.z);
        rig.root.rotation.y = v.yaw;
        rig.body.rotation.x = v.wheelieAngle;
        rig.body.rotation.z = v.leanAngle; // Real Superbike corner lean!
        rig.frontSteerPivots.forEach((p) => {
          p.rotation.y = v.steer;
        });
        rig.wheels.forEach((w) => {
          const baseX = typeof w.userData.baseRotX === 'number' ? w.userData.baseRotX : 0;
          w.rotation.x = baseX + v.wheelRot;
        });
        if (rig.sparkGroup) {
          rig.sparkGroup.visible = v.wheelieAngle < -0.35 && v.speed > 6;
          if (rig.sparkGroup.visible) rig.sparkGroup.rotation.z += dt * 22;
        }
        if (rig.exhaustFlames) {
          rig.exhaustFlames.visible = v.isNitro;
          if (v.isNitro) rig.exhaustFlames.scale.setScalar(0.85 + Math.random() * 0.35);
        }
        if (rig.backfireGroup) {
          rig.backfireGroup.visible = v.backfireTimer > 0;
          if (rig.backfireGroup.visible) {
            rig.backfireGroup.scale.setScalar(0.75 + Math.random() * 0.55);
          }
        }
        if (rig.headlightBeam) {
          const isPlayerCar = v.id === s.inVehicleId;
          rig.headlightBeam.intensity = isPlayerCar && v.lightsOn ? (s.timeMode === 'night' ? 88 : s.timeMode === 'sunset' ? 42 : 14) : 0;
        }
        if (rig.neonMesh) {
          rig.neonMesh.visible = v.lightsOn || s.timeMode !== 'day';
        }
        if (rig.sirenRed && rig.sirenBlue && rig.sirenLight) {
          const flash = v.sirenOn && Math.floor(s.elapsed * 9) % 2 === 0;
          (rig.sirenRed.material as THREE.MeshStandardMaterial).emissiveIntensity = flash ? 4.5 : 0.25;
          (rig.sirenBlue.material as THREE.MeshStandardMaterial).emissiveIntensity = v.sirenOn && !flash ? 4.5 : 0.25;
          rig.sirenLight.intensity = v.sirenOn ? 14 : 0;
          rig.sirenLight.color.set(flash ? '#ef4444' : '#3b82f6');
        }
      }
    });

    // Animate overhead Helicopter (patrols city sky or tracks player with searchlight when wanted >= 2!)
    const heli = rigs.helicopter;
    if (heli) {
      heli.mainRotor.rotation.y += dt * 24;
      heli.tailRotor.rotation.x += dt * 38;
      const chasingHeli = s.started && s.wantedStars >= 2;
      const orbitCenterX = chasingHeli ? s.playerX : 45;
      const orbitCenterZ = chasingHeli ? s.playerZ : 70;
      const orbitR = chasingHeli ? 34 : 62;
      const orbitSpd = chasingHeli ? 0.58 : 0.24;
      const ang = s.elapsed * orbitSpd;
      const tx = orbitCenterX + Math.cos(ang) * orbitR;
      const tz = orbitCenterZ + Math.sin(ang) * orbitR;
      const ty = (chasingHeli ? 27 : 34) + Math.sin(s.elapsed * 0.9) * 2.2;
      const hx = THREE.MathUtils.damp(heli.root.position.x, tx, 2.2, dt);
      const hz = THREE.MathUtils.damp(heli.root.position.z, tz, 2.2, dt);
      const hy = THREE.MathUtils.damp(heli.root.position.y, ty, 2.2, dt);
      const vx = hx - heli.root.position.x;
      const vz = hz - heli.root.position.z;
      heli.root.position.set(hx, hy, hz);
      if (Math.hypot(vx, vz) > 0.005) {
        heli.root.rotation.y = Math.atan2(vx, vz);
      }
      heli.root.rotation.x = chasingHeli ? 0.14 : 0.08;
      heli.root.rotation.z = chasingHeli ? 0.16 : 0.09;
      const lightOn = chasingHeli || s.timeMode !== 'day';
      heli.searchlight.intensity = lightOn ? (chasingHeli ? 95 : 55) : 0;
      heli.searchlightBeam.visible = lightOn;
      (heli.strobeRed.material as THREE.MeshBasicMaterial).color.set(
        Math.floor(s.elapsed * 4) % 2 === 0 ? '#ef4444' : '#450a0a'
      );
    }

    if (activeVeh) {
      const isMoto = VEHICLE_SPECS[activeVeh.type].isMoto;
      const motoOffsetY = activeVeh.type === 'enduro' || activeVeh.type === 'pn_moto' ? 0.32 : 0.14;
      if (rigs.glbPlayer) {
        rigs.player.root.visible = false;
        rigs.glbPlayer.root.visible = isMoto;
        if (isMoto) {
          rigs.glbPlayer.root.position.set(
            activeVeh.x - Math.sin(activeVeh.yaw) * 0.16,
            activeVeh.y + motoOffsetY,
            activeVeh.z - Math.cos(activeVeh.yaw) * 0.16
          );
          rigs.glbPlayer.root.rotation.set(activeVeh.wheelieAngle * 0.85, activeVeh.yaw, activeVeh.leanAngle * 0.9);
          updateGlbHumanAnimation(rigs.glbPlayer, 'idle', dt);
        }
      } else {
        rigs.player.root.visible = isMoto;
        if (isMoto) {
          rigs.player.root.position.set(
            activeVeh.x - Math.sin(activeVeh.yaw) * 0.16,
            activeVeh.y + motoOffsetY,
            activeVeh.z - Math.cos(activeVeh.yaw) * 0.16
          );
          rigs.player.root.rotation.set(activeVeh.wheelieAngle * 0.85, activeVeh.yaw, activeVeh.leanAngle * 0.9);
          updateHumanAnimation(rigs.player, 'drive_moto', dt);
        }
      }
    } else if (rigs.glbPlayer) {
      rigs.player.root.visible = false;
      rigs.glbPlayer.root.visible = true;
      rigs.glbPlayer.root.position.set(s.playerX, s.playerY, s.playerZ);
      rigs.glbPlayer.root.rotation.set(0, s.playerYaw, 0);
    } else {
      // Keep fallback procedural player hidden while Soldier.glb loads
      rigs.player.root.position.set(s.playerX, s.playerY, s.playerZ);
      rigs.player.root.rotation.set(0, s.playerYaw, 0);
    }

    soundRef.current?.update(
      dt,
      Boolean(activeVeh),
      activeVeh?.type ?? null,
      activeVeh ? activeVeh.speed / VEHICLE_SPECS[activeVeh.type].maxSpeed : 0,
      Boolean(activeVeh && activeVeh.wheelieAngle < -0.35),
      Boolean(activeVeh && activeVeh.hornActive),
      sirenMax
    );

    if (!s.started) {
      const ang = s.elapsed * 0.14;
      const fx = 45 + Math.sin(ang) * 54;
      const fz = 72 + Math.cos(ang) * 54;
      camera.position.set(fx, 19 + Math.sin(ang * 1.4) * 4.5, fz);
      camera.lookAt(45, 10, 72);
    } else {
      const activeCamYaw = s.camYaw;
      const isMoto = activeVeh && VEHICLE_SPECS[activeVeh.type].isMoto;
      const dist = activeVeh ? (isMoto ? 6.8 : 9.6) : 5.4;
      const height = activeVeh ? (isMoto ? 2.9 : 3.6) : 2.55;

      _camDesired.set(
        s.playerX - Math.sin(activeCamYaw) * dist,
        s.playerY + height,
        s.playerZ - Math.cos(activeCamYaw) * dist
      );
      _camTarget.set(s.playerX, s.playerY + (activeVeh ? 1.35 : 1.55), s.playerZ);
      camera.position.lerp(_camDesired, 1 - Math.exp(-7.0 * dt));

      // Subtle collision camera shake!
      if (s.shakeTime > 0) {
        const mag = s.shakeIntensity * (s.shakeTime / 0.22);
        camera.position.x += (Math.random() - 0.5) * mag;
        camera.position.y += (Math.random() - 0.5) * mag;
      }

      _lookAt.copy(_camTarget);
      camera.lookAt(_lookAt);

      if (camera instanceof THREE.PerspectiveCamera) {
        const targetFov = activeVeh
          ? 56 + Math.min(20, Math.abs(activeVeh.speed) * 0.34) + (activeVeh.isNitro ? 7 : 0)
          : 56;
        camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 6, dt);
        camera.updateProjectionMatrix();
      }
    }

    s.hudTimer += dt;
    if (s.hudTimer >= 0.08) {
      s.hudTimer = 0;
      const reg = getRegionAt(s.playerX, s.playerZ);
      let prompt: HudSnapshot['interactPrompt'] = null;
      if (s.started && !s.dialogueNpc) {
        if (activeVeh) {
          const isMoto = VEHICLE_SPECS[activeVeh.type].isMoto;
          prompt = {
            key: 'F',
            label: activeVeh.name,
            sublabel: isMoto ? 'Q calibrar · A/D inclinar · Shift nitro' : 'Espacio derrape · Shift nitro',
          };
        } else {
          const nearNpc = CELEBRITY_NPCS.find(
            (n) => Math.hypot(n.x - s.playerX, n.z - s.playerZ) < 6.2
          );
          if (nearNpc) {
            prompt = { key: 'E', label: nearNpc.name, sublabel: nearNpc.alias };
          } else {
            const nearV = s.vehicles.find(
              (v) => Math.hypot(v.x - s.playerX, v.z - s.playerZ) < 5.6
            );
            if (nearV) prompt = { key: 'F', label: nearV.name };
          }
        }
      }

      const spdKmh = activeVeh ? Math.round(Math.abs(activeVeh.speed) * 3.9) : 0;
      const gear = !activeVeh
        ? 'N'
        : activeVeh.speed < -0.6
        ? 'R'
        : spdKmh < 24 ? '1' : spdKmh < 55 ? '2' : spdKmh < 95 ? '3' : spdKmh < 145 ? '4' : spdKmh < 210 ? '5' : '6';

      onHudUpdate({
        started: s.started,
        money: s.money,
        health: Math.round(s.health),
        armor: Math.round(s.armor),
        wantedStars: s.wantedStars,
        wantedCooldown: s.wantedStars > 0 ? Math.min(1, s.wantedTimer / 26) : 0,
        regionId: reg,
        regionName: REGION_INFO[reg].name,
        playerX: s.playerX,
        playerY: s.playerY,
        playerZ: s.playerZ,
        playerYaw: s.playerYaw,
        inVehicleId: s.inVehicleId,
        vehicleType: activeVeh?.type ?? null,
        vehicleName: activeVeh?.name ?? null,
        speedKmh: spdKmh,
        gear,
        nitro: Math.round(activeVeh?.nitro ?? 100),
        wheelieActive: Boolean(activeVeh && activeVeh.wheelieAngle < -0.35),
        sirenOn: Boolean(activeVeh?.sirenOn),
        lightsOn: Boolean(activeVeh?.lightsOn),
        radioStation: soundRef.current?.getStation() ?? 'dembow',
        radioVolume: s.radioVolume,
        timeMode: s.timeMode,
        timeOfDay: s.timeOfDay,
        interactPrompt: prompt,
        activeMission: s.activeMission
          ? {
              title: s.activeMission.spec.title,
              targetLabel: s.activeMission.spec.targetLabel,
              distance: Math.round(
                Math.hypot(
                  s.activeMission.spec.targetX - s.playerX,
                  s.activeMission.spec.targetZ - s.playerZ
                )
              ),
              timeLeft: Math.max(0, Math.ceil(s.activeMission.timeLeft)),
              rewardRD: s.activeMission.spec.rewardRD,
            }
          : null,
        completedMissions: Array.from(s.completedMissions),
        dialogueNpc: s.dialogueNpc,
        toast: s.toast,
        minimapVehicles: s.vehicles.map((v) => ({
          x: v.x,
          z: v.z,
          isPolice: v.isPoliceAI,
          siren: v.sirenOn,
          isPlayer: v.id === s.inVehicleId,
        })),
        minimapMissions: CELEBRITY_NPCS.map((n) => ({
          x: n.x,
          z: n.z,
          id: n.id,
          completed: s.completedMissions.has(n.missionId),
        })),
        minimapTarget: s.activeMission
          ? {
              x: s.activeMission.spec.targetX,
              z: s.activeMission.spec.targetZ,
              label: s.activeMission.spec.targetLabel,
            }
          : null,
        busted: s.busted,
        wasted: s.wasted,
      });
    }
  });

  return (
    <>
      <CaribbeanSkyDome timeMode={timeMode} />
      <Environment resolution={256} frames={1} environmentIntensity={timeMode === 'night' ? 0.45 : timeMode === 'sunset' ? 0.95 : 1.1}>
        <Lightformer
          form="ring"
          intensity={timeMode === 'sunset' ? 3.2 : 2.2}
          position={[0, 12, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={24}
          color={timeMode === 'sunset' ? '#fdba74' : timeMode === 'night' ? '#3b82f6' : '#bae6fd'}
        />
        <Lightformer
          form="rect"
          intensity={timeMode === 'sunset' ? 4.5 : 3.0}
          position={[-14, 5, 10]}
          scale={[14, 8, 1]}
          color={timeMode === 'sunset' ? '#ff9f4a' : '#fff7ed'}
        />
        <Lightformer
          form="rect"
          intensity={1.5}
          position={[14, 8, -10]}
          scale={[16, 10, 1]}
          color={timeMode === 'night' ? '#1d4ed8' : '#e0f2fe'}
        />
      </Environment>

      <primitive object={worldBundle.world.group} />
      <hemisphereLight ref={hemiLightRef} args={['#a8dcfa', '#4c6b3a', 0.92]} />
      <directionalLight
        ref={sunLightRef}
        position={[110, 145, 90]}
        intensity={2.65}
        color="#fff3d1"
        castShadow={!isSoftwareGl}
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-190}
        shadow-camera-right={190}
        shadow-camera-top={190}
        shadow-camera-bottom={-190}
        shadow-camera-near={10}
        shadow-camera-far={440}
        shadow-bias={-0.0005}
        shadow-normalBias={0.04}
      />
      <directionalLight ref={fillLightRef} position={[-120, 60, -100]} intensity={0.45} color="#7dd3fc" />

      <GlbAssetLoader onAssetPatch={handleGlbPatch} />

      {!isSoftwareGl && <BloomComposer active={true} />}
    </>
  );
}

export function GameCanvas(props: InnerProps) {
  return (
    <div className="fixed inset-0 w-full h-full bg-[#090d16]">
      <Canvas
        shadows={!isSoftwareGl}
        dpr={isSoftwareGl ? 1 : [1, 2]}
        camera={{ fov: 56, near: 0.4, far: 1000, position: [92, 22, 118] }}
        gl={{
          antialias: !isSoftwareGl,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.08,
        }}
        onCreated={({ gl }) => {
          gl.outputColorSpace = THREE.SRGBColorSpace;
          gl.domElement.addEventListener('webglcontextlost', (e) => e.preventDefault());
        }}
      >
        <DominicanWorldScene {...props} />
      </Canvas>
    </div>
  );
}
