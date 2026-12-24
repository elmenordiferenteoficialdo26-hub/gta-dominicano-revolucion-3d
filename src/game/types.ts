export type RegionId =
  | 'haina'
  | 'santo_domingo'
  | 'santiago'
  | 'punta_cana'
  | 'samana';

export type TimeMode = 'day' | 'sunset' | 'night';

export type RadioStationId = 'dembow' | 'bachata' | 'rap' | 'off';

export type VehicleType =
  | 'bugatti'
  | 'ferrari'
  | 'amg_suv'
  | 'mercedes_van'
  | 'bmwm4'
  | 'guagua'
  | 'hilux'
  | 'daihatsu'
  | 'toyota_red'
  | 'motor115'
  | 'suzuki'
  | 'motor90'
  | 'pn_pickup'
  | 'pn_explorer'
  | 'pn_suv'
  | 'pn_moto'
  | 'mitsubishi'
  | 'lamborghini'
  | 'rolls_royce'
  | 'cg150'
  | 'enduro'
  | 'superbike'
  | 'clasico'
  | 'civic'
  | 'g63'
  | 'concho'
  | 'sonata'
  | 'jeepeta'
  | 'patrulla';

export interface VehicleSpec {
  type: VehicleType;
  name: string;
  shortName: string;
  maxSpeed: number; // m/s
  accel: number;
  brake: number;
  turnRate: number;
  length: number;
  width: number;
  height: number;
  isMoto: boolean;
  defaultColor: string;
  accentColor?: string;
}

export interface VehicleState {
  id: string;
  type: VehicleType;
  name: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  steer: number;
  wheelRot: number;
  nitro: number; // 0..100
  isDrifting: boolean;
  isNitro: boolean;
  wheelieAngle: number; // CG-150 Q calibrado
  leanAngle: number; // Superbike / moto dynamic corner lean angle
  backfireTimer: number; // Exhaust flame pop timer
  prevThrottle: number; // For detecting lift-off backfire crackles
  corteCooldown: number;
  color: string;
  neonColor: string;
  lightsOn: boolean;
  sirenOn: boolean;
  isPoliceAI: boolean;
  isCivilianAI?: boolean;
  roadSegIndex?: number;
  roadDir?: 1 | -1;
  aiProgress?: number; // 0..1 along assigned road segment
  aiTargetSpeed?: number;
  aiTargetX: number;
  aiTargetZ: number;
  aiTimer: number;
  hp: number;
  lastHitTime: number;
  hornActive: boolean;
}

export interface CelebrityNpcSpec {
  id: string;
  name: string;
  alias: string;
  regionId: RegionId;
  x: number;
  z: number;
  yaw: number;
  missionId: string;
  role: 'dembow' | 'podcaster' | 'bachata' | 'piloto';
  skinColor: string;
  shirtColor: string;
  jacketColor?: string;
  pantsColor: string;
  shoeColor: string;
  hairStyle: 'fade' | 'braids' | 'curls' | 'afro' | 'cap';
  hairColor: string;
  hasCap: boolean;
  capColor?: string;
  hasGlasses: boolean;
  glassesColor?: string;
  hasChain: boolean;
  chainColor?: string;
  dialogue: string;
  accentColor: string;
}

export interface MissionSpec {
  id: string;
  title: string;
  giverId: string;
  giverName: string;
  regionLabel: string;
  description: string;
  targetX: number;
  targetZ: number;
  targetLabel: string;
  rewardRD: number;
  timeLimit: number; // seconds
  requireVehicleType?: VehicleType;
  stuntNote?: string;
}

export interface ActiveMission {
  spec: MissionSpec;
  timeLeft: number;
  startX: number;
  startZ: number;
}

export interface AmbientNpcState {
  id: string;
  x: number;
  z: number;
  yaw: number;
  baseX: number;
  baseZ: number;
  patrolRadius: number;
  speed: number;
  phase: number;
  skinColor: string;
  shirtColor: string;
  pantsColor: string;
  shoeColor: string;
  hairStyle: 'fade' | 'braids' | 'curls' | 'afro' | 'cap';
  hairColor: string;
  hasCap: boolean;
  capColor?: string;
  hasGlasses: boolean;
  hasChain: boolean;
  chainColor?: string;
  isOversize?: boolean;
  isDancing?: boolean;
  alertedTimer: number;
  hp: number;
  knockbackVx: number;
  knockbackVz: number;
  hitTimer: number;
  staggerDir: number;
  downedTimer: number;
}

export interface BuildingCollider {
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  height: number;
  minY?: number;
  maxY?: number;
}

export interface CircleCollider {
  x: number;
  z: number;
  r: number;
  minY?: number;
  maxY?: number;
}

export interface WorldColliders {
  aabbs: BuildingCollider[];
  circles: CircleCollider[];
}

export interface HudSnapshot {
  started: boolean;
  money: number;
  health: number;
  armor: number;
  wantedStars: number; // 0..5
  wantedCooldown: number; // 0..1
  regionId: RegionId;
  regionName: string;
  playerX: number;
  playerY: number;
  playerZ: number;
  playerYaw: number;
  inVehicleId: string | null;
  vehicleType: VehicleType | null;
  vehicleName: string | null;
  speedKmh: number;
  gear: string;
  nitro: number;
  wheelieActive: boolean;
  sirenOn: boolean;
  lightsOn: boolean;
  radioStation: RadioStationId;
  radioVolume: number;
  timeMode: TimeMode;
  timeOfDay: number; // 0..24
  interactPrompt: {
    key: string;
    label: string;
    sublabel?: string;
  } | null;
  activeMission: {
    title: string;
    targetLabel: string;
    distance: number;
    timeLeft: number;
    rewardRD: number;
  } | null;
  completedMissions: string[];
  dialogueNpc: CelebrityNpcSpec | null;
  toast: {
    title: string;
    detail?: string;
    tone: 'gold' | 'red' | 'blue' | 'green';
    id: number;
  } | null;
  minimapVehicles: Array<{ x: number; z: number; isPolice: boolean; siren: boolean; isPlayer: boolean }>;
  minimapMissions: Array<{ x: number; z: number; id: string; completed: boolean }>;
  minimapTarget: { x: number; z: number; label: string } | null;
  busted: boolean;
  wasted: boolean;
}

export interface GameInput {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  sprint: boolean; // Shift / Nitro
  drift: boolean; // Space
  wheelie: boolean; // Q
  horn: boolean; // H
}
