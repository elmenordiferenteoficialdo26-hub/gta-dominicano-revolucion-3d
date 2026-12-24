import {
  BuildingCollider,
  CelebrityNpcSpec,
  MissionSpec,
  RegionId,
  VehicleSpec,
  VehicleState,
  VehicleType,
} from './types';

export const WORLD_HALF_SIZE = 340;

export const REGION_INFO: Record<
  RegionId,
  { name: string; subtitle: string; centerX: number; centerZ: number }
> = {
  haina: {
    name: 'Bajos de Haina',
    subtitle: 'Puerto · Puente Haina · Barrio',
    centerX: -125,
    centerZ: 70,
  },
  santo_domingo: {
    name: 'Santo Domingo',
    subtitle: 'Malecón · Zona Colonial · La 42',
    centerX: 45,
    centerZ: 75,
  },
  santiago: {
    name: 'Santiago de los Caballeros',
    subtitle: 'El Cibao · El Monumento',
    centerX: -5,
    centerZ: -135,
  },
  punta_cana: {
    name: 'Punta Cana / La Romana',
    subtitle: 'Autopista del Coral · El Este',
    centerX: 210,
    centerZ: 35,
  },
  samana: {
    name: 'Samaná / El Sur',
    subtitle: 'Carretera Costera · El Mirador',
    centerX: -215,
    centerZ: -65,
  },
};

export interface RoadSegment {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  width: number;
  label?: string;
  isBridge?: boolean;
  isElevated?: boolean;
}

// Connected asphalt highway network linking all 5 iconic regions of RD
export const ROAD_SEGMENTS: RoadSegment[] = [
  // 0: Haina main industrial-to-bridge boulevard
  { x1: -185, z1: 72, x2: -82, z2: 72, width: 14, label: 'Av. Refinería Haina' },
  // 1: Puente sobre el Río Haina (spans river channel x = -82..-26)
  { x1: -82, z1: 72, x2: -26, z2: 72, width: 15, isBridge: true, label: 'Puente Río Haina' },
  // 2: West/East Malecón / Ave. George Washington (Haina Bridge -> SD -> Autopista del Coral)
  { x1: -26, z1: 72, x2: 118, z2: 72, width: 16, label: 'Av. George Washington' },
  // 3: El Malecón coastal strip
  { x1: -18, z1: 126, x2: 118, z2: 126, width: 15, label: 'El Malecón' },
  // 4
  { x1: -18, z1: 72, x2: -18, z2: 126, width: 12 },
  // 5
  { x1: 118, z1: 72, x2: 118, z2: 126, width: 12 },
  // 6
  { x1: 45, z1: 18, x2: 45, z2: 126, width: 13, label: 'Av. Máximo Gómez' },
  // 7: Barrio La 42 cross-street
  { x1: -5, z1: 22, x2: 105, z2: 22, width: 12, label: 'Calle La 42' },
  // 8: Autopista del Coral (Santo Domingo -> Punta Cana / La Romana)
  { x1: 118, z1: 72, x2: 200, z2: 38, width: 16, label: 'Autopista del Coral' },
  // 9
  { x1: 200, z1: 38, x2: 235, z2: -28, width: 13, label: 'Bulevar Punta Cana' },
  // 10
  { x1: 200, z1: 38, x2: 200, z2: 105, width: 13, label: 'Acceso Playas' },
  // 11: Autopista Duarte (Santo Domingo -> Santiago El Monumento)
  { x1: 45, z1: 22, x2: 45, z2: -60, width: 16, label: 'Autopista Duarte' },
  // 12
  { x1: 45, z1: -60, x2: -5, z2: -108, width: 15, label: 'Entrada El Cibao' },
  // 13
  { x1: -5, z1: -108, x2: -70, z2: -108, width: 13, label: 'Av. Las Carreras' },
  // 14
  { x1: -5, z1: -108, x2: 65, z2: -108, width: 13, label: 'Av. Monumental' },
  // 15: Scenic coastal road Santiago <-> Samaná / El Sur <-> Haina
  { x1: -70, z1: -108, x2: -158, z2: -86, width: 12, label: 'Carretera del Norte' },
  // 16
  { x1: -158, z1: -86, x2: -210, z2: -62, width: 12, label: 'Ruta Samaná' },
  // 17
  { x1: -210, z1: -62, x2: -195, z2: 12, width: 12, label: 'Curvas del Sur' },
  // 18
  { x1: -195, z1: 12, x2: -185, z2: 72, width: 12, label: 'Bajada Haina' },
  // 19: Haina barrio internal streets
  { x1: -125, z1: 28, x2: -125, z2: 112, width: 11, label: 'Calle El Taller' },
  // 20
  { x1: -185, z1: 30, x2: -92, z2: 30, width: 10 },
  // 21
  { x1: -185, z1: 112, x2: -92, z2: 112, width: 10 },
  // 22: Connection from SD Zona Colonial/27 to eastern highway
  { x1: 105, z1: 22, x2: 165, z2: 52, width: 11 },
];

// Key signalized intersections (semáforos)
export const TRAFFIC_LIGHT_NODES: Array<{ x: number; z: number; id: string }> = [
  { id: 'tl_haina_sd', x: -18, z: 72 },
  { id: 'tl_sd_east', x: 118, z: 72 },
  { id: 'tl_la42', x: 45, z: 22 },
  { id: 'tl_malecon', x: 45, z: 126 },
];

// Elevado de la 27 de Febrero (real drivable elevated ramp!)
export const ELEVADO_27 = {
  z: 48,
  width: 11,
  deckY: 5.8,
  rampWestStart: -14,
  rampWestEnd: 14,
  flatEnd: 78,
  rampEastEnd: 106,
};

// Río Haina channel centerline (running north-south between Haina and Santo Domingo)
export function isInHainaRiver(x: number, z: number): boolean {
  if (z < -35 || z > 180) return false;
  const centerX = -54 + Math.sin(z * 0.025) * 6;
  const halfWidth = 19;
  return Math.abs(x - centerX) < halfWidth;
}

export function getHainaRiverCenterX(z: number): number {
  return -54 + Math.sin(z * 0.025) * 6;
}

// Island organic coastline boundary
export function isOceanAt(x: number, z: number): boolean {
  if (z > 142 + Math.sin(x * 0.018) * 10) return true;
  if (x > 258 + Math.cos(z * 0.022) * 12) return true;
  if (z < -195 + Math.sin(x * 0.02) * 12) return true;
  if (x < -252 + Math.sin(z * 0.024) * 14) return true;
  if (z > 110 && isInHainaRiver(x, z)) return true;
  const distCorner = Math.hypot(x * 0.88, (z + 18) * 1.08);
  if (distCorner > 292) return true;
  return false;
}

// Smooth heightfield across the 5 iconic regions of RD
export function getTerrainHeight(x: number, z: number): number {
  let h = 0.0;

  // River bed depression for Río Haina
  if (z > -38 && z < 165) {
    const rx = getHainaRiverCenterX(z);
    const d = Math.abs(x - rx);
    if (d < 25) {
      const t = Math.max(0, 1 - d / 25);
      h -= t * t * 3.8;
    }
  }

  // Santiago El Monumento gentle hill
  const dMonumento = Math.hypot(x + 5, z + 148);
  if (dMonumento < 52) {
    const t = Math.max(0, 1 - dMonumento / 52);
    h += t * t * (3 - 2 * t) * 7.5;
  }

  // Cibao green mountains behind Santiago (north ridge)
  const dNorthHills = Math.max(0, -(z + 158));
  if (dNorthHills > 0) {
    const ridge = (Math.sin(x * 0.032) * 0.5 + 0.5) * 12 + (Math.cos(x * 0.017) * 0.5 + 0.5) * 8;
    h += Math.min(1, dNorthHills / 45) * ridge;
  }

  // Samaná / El Sur scenic coastal hills
  const dSamanaHill = Math.hypot(x + 215, z + 110);
  if (dSamanaHill < 82) {
    const t = Math.max(0, 1 - dSamanaHill / 82);
    h += t * t * 14.0;
  }
  const dSouthWestHill = Math.hypot(x + 225, z - 5);
  if (dSouthWestHill < 58) {
    const t = Math.max(0, 1 - dSouthWestHill / 58);
    h += t * t * 9.5;
  }

  // Flatten playable roads smoothly
  const minRoadDist = getDistanceToNearestRoad(x, z);
  if (minRoadDist < 12) {
    const blend = Math.max(0, Math.min(1, (minRoadDist - 7) / 5));
    const targetH = Math.max(0, h * blend);
    if (x > -26 && x < 12 && z > -140 && z < -100) {
      h = Math.max(0, h * 0.65);
    } else {
      h = targetH;
    }
  }

  // Punta Cana white sand beach slopes smoothly toward ocean
  if (x > 218 && z > -70 && z < 130) {
    const t = Math.max(0, Math.min(1, (x - 218) / 40));
    h = h * (1 - t) - t * 0.5;
  }

  // Southern Malecón seawall drops straight to Caribbean water
  if (z > 138 && x > -30 && x < 145) {
    const t = Math.max(0, Math.min(1, (z - 138) / 8));
    h = h * (1 - t) - t * 1.4;
  }

  if (isOceanAt(x, z)) {
    return Math.min(h, -1.6);
  }

  return Math.max(-3.6, h);
}

// Effective drivable surface height including Puente Haina & Elevado de la 27 de Febrero
export function getSurfaceHeight(x: number, z: number, currentY = 0): number {
  let surface = getTerrainHeight(x, z);

  // Puente sobre el Río Haina deck (x = -82..-26, z = 72 ± 8)
  if (x >= -84 && x <= -24 && Math.abs(z - 72) <= 8.2) {
    const mid = -54;
    const norm = Math.abs(x - mid) / 30;
    const arch = Math.max(0, 1 - norm * norm) * 2.1;
    const bridgeY = Math.max(0.15, arch) + 0.29;
    surface = Math.max(surface, bridgeY);
  }

  // Elevado de la 27 de Febrero
  if (
    x >= ELEVADO_27.rampWestStart &&
    x <= ELEVADO_27.rampEastEnd &&
    Math.abs(z - ELEVADO_27.z) <= ELEVADO_27.width * 0.52
  ) {
    let deckY = ELEVADO_27.deckY;
    if (x < ELEVADO_27.rampWestEnd) {
      const t = (x - ELEVADO_27.rampWestStart) / (ELEVADO_27.rampWestEnd - ELEVADO_27.rampWestStart);
      deckY = t * ELEVADO_27.deckY;
    } else if (x > ELEVADO_27.flatEnd) {
      const t = 1 - (x - ELEVADO_27.flatEnd) / (ELEVADO_27.rampEastEnd - ELEVADO_27.flatEnd);
      deckY = t * ELEVADO_27.deckY;
    }
    const nearRamp = x < ELEVADO_27.rampWestStart + 6 || x > ELEVADO_27.rampEastEnd - 6;
    if (nearRamp || currentY > deckY - 2.6) {
      surface = Math.max(surface, deckY);
    }
  }

  // Road asphalt top surface (roads sit at yBase + 0.09 with 0.18 thickness -> top is max(0.17, terrain + 0.19))
  const roadDist = getDistanceToNearestRoad(x, z);
  if (roadDist <= 0.15) {
    surface = Math.max(surface, Math.max(0.17, surface + 0.19));
  }

  // Plaza de la Bandera roundabout, green lawn, cross esplanade & sunburst disc (centered at 45, 72)
  const dPB = Math.hypot(x - 45, z - 72);
  if (dPB <= 30.9) {
    const pbBase = getTerrainHeight(45, 72);
    if (dPB <= 9.75) {
      surface = Math.max(surface, pbBase + 0.55); // central sunburst disc
    } else if ((Math.abs(x - 45) <= 3.8 || Math.abs(z - 72) <= 3.8) && dPB <= 19.6) {
      surface = Math.max(surface, pbBase + 0.5); // cross travertine esplanade
    } else if (dPB <= 21.85) {
      surface = Math.max(surface, pbBase + 0.42); // green grass lawn
    } else {
      surface = Math.max(surface, pbBase + 0.22); // 3-lane asphalt roundabout
    }
  }

  // El Malecón white coastal promenade (x: -32..136, z: 131..138.6)
  if (x >= -32 && x <= 136 && z >= 131 && z <= 138.6) {
    surface = Math.max(surface, 0.5);
  }

  // Bajos de Haina basketball court (-130, 96, 24 x 13)
  if (Math.abs(x + 130) <= 12 && Math.abs(z - 96) <= 6.5) {
    surface = Math.max(surface, 0.25);
  }

  // La 42 Stage (24, 6, 16 x 8)
  if (Math.abs(x - 24) <= 8 && Math.abs(z - 6) <= 4) {
    surface = Math.max(surface, 1.35);
  }

  // El Monumento terraced plaza stairs
  const dMon = Math.hypot(x + 5, z + 148);
  if (dMon < 24) {
    const base = getTerrainHeight(x, z);
    surface = Math.max(surface, base + 0.15);
  }

  return surface;
}

export function getDistanceToNearestRoad(x: number, z: number): number {
  let minD = 9999;
  for (let i = 0; i < ROAD_SEGMENTS.length; i++) {
    const s = ROAD_SEGMENTS[i];
    const vx = s.x2 - s.x1;
    const vz = s.z2 - s.z1;
    const lenSq = vx * vx + vz * vz;
    if (lenSq < 0.001) continue;
    let t = ((x - s.x1) * vx + (z - s.z1) * vz) / lenSq;
    t = Math.max(0, Math.min(1, t));
    const px = s.x1 + vx * t;
    const pz = s.z1 + vz * t;
    const d = Math.hypot(x - px, z - pz) - s.width * 0.5;
    if (d < minD) minD = d;
  }
  return Math.max(0, minD);
}

export function getRegionAt(x: number, z: number): RegionId {
  if (x > 132) return 'punta_cana';
  if (z < -68 && x > -108) return 'santiago';
  if (x < -125 && z < 8) return 'samana';
  if (x < -54) return 'haina';
  return 'santo_domingo';
}

export const VEHICLE_SPECS: Record<VehicleType, VehicleSpec> = {
  cg150: {
    type: 'cg150',
    name: 'Motor CG-150 Preparao',
    shortName: 'CG-150',
    maxSpeed: 39,
    accel: 27,
    brake: 32,
    turnRate: 2.9,
    length: 2.1,
    width: 0.86,
    height: 1.25,
    isMoto: true,
    defaultColor: '#2563eb',
    accentColor: '#facc15',
  },
  enduro: {
    type: 'enduro',
    name: 'Enduro / Cross 250cc (Blanca)',
    shortName: 'Enduro 250cc',
    maxSpeed: 43,
    accel: 31,
    brake: 34,
    turnRate: 3.15,
    length: 2.15,
    width: 0.86,
    height: 1.38,
    isMoto: true,
    defaultColor: '#f8fafc',
    accentColor: '#dc2626',
  },
  superbike: {
    type: 'superbike',
    name: 'Superbike Deportiva 1000cc',
    shortName: 'Superbike 1000cc',
    maxSpeed: 58,
    accel: 42,
    brake: 42,
    turnRate: 3.1,
    length: 2.18,
    width: 0.84,
    height: 1.18,
    isMoto: true,
    defaultColor: '#16a34a',
    accentColor: '#22c55e',
  },
  bmwm4: {
    type: 'bmwm4',
    name: 'Sedán Deportivo M4 (Blanco)',
    shortName: 'BMW M4',
    maxSpeed: 58,
    accel: 39,
    brake: 40,
    turnRate: 2.68,
    length: 4.78,
    width: 2.02,
    height: 1.38,
    isMoto: false,
    defaultColor: '#f8fafc',
    accentColor: '#38bdf8',
  },
  clasico: {
    type: 'clasico',
    name: 'Clásico Americano 64 (Rojo)',
    shortName: 'Clásico 64',
    maxSpeed: 46,
    accel: 28,
    brake: 28,
    turnRate: 2.15,
    length: 5.18,
    width: 2.04,
    height: 1.38,
    isMoto: false,
    defaultColor: '#dc2626',
    accentColor: '#f8fafc',
  },
  civic: {
    type: 'civic',
    name: 'Honda Civic Type-R (Chipeao)',
    shortName: 'Civic Type-R',
    maxSpeed: 49,
    accel: 33,
    brake: 35,
    turnRate: 2.55,
    length: 4.65,
    width: 1.98,
    height: 1.4,
    isMoto: false,
    defaultColor: '#f8fafc',
    accentColor: '#ef4444',
  },
  ferrari: {
    type: 'ferrari',
    name: 'Ferrari F8 Tributo',
    shortName: 'Ferrari F8',
    maxSpeed: 62,
    accel: 44,
    brake: 44,
    turnRate: 2.65,
    length: 4.62,
    width: 2.08,
    height: 1.21,
    isMoto: false,
    defaultColor: '#dc2626',
    accentColor: '#facc15',
  },
  bugatti: {
    type: 'bugatti',
    name: 'Bugatti Chiron',
    shortName: 'Bugatti Chiron',
    maxSpeed: 74,
    accel: 52,
    brake: 48,
    turnRate: 2.5,
    length: 4.68,
    width: 2.16,
    height: 1.21,
    isMoto: false,
    defaultColor: '#0284c7',
    accentColor: '#0f172a',
  },
  g63: {
    type: 'g63',
    name: 'Mercedes-Benz AMG G63',
    shortName: 'AMG G63',
    maxSpeed: 44,
    accel: 28,
    brake: 32,
    turnRate: 2.05,
    length: 4.92,
    width: 2.14,
    height: 1.98,
    isMoto: false,
    defaultColor: '#0b0f19',
    accentColor: '#e2e8f0',
  },
  concho: {
    type: 'concho',
    name: 'Carro Público (Concho)',
    shortName: 'Concho',
    maxSpeed: 28,
    accel: 16,
    brake: 24,
    turnRate: 2.1,
    length: 4.3,
    width: 1.85,
    height: 1.48,
    isMoto: false,
    defaultColor: '#f59e0b',
    accentColor: '#1d4ed8',
  },
  sonata: {
    type: 'sonata',
    name: 'Sonata Y20 Chipeao',
    shortName: 'Sonata Y20',
    maxSpeed: 42,
    accel: 25,
    brake: 30,
    turnRate: 2.35,
    length: 4.65,
    width: 1.92,
    height: 1.42,
    isMoto: false,
    defaultColor: '#f8fafc',
    accentColor: '#06b6d4',
  },
  jeepeta: {
    type: 'jeepeta',
    name: 'Jeepeta Land Cruiser Negra',
    shortName: 'Jeepeta',
    maxSpeed: 36,
    accel: 21,
    brake: 27,
    turnRate: 1.9,
    length: 5.05,
    width: 2.12,
    height: 1.95,
    isMoto: false,
    defaultColor: '#0f172a',
    accentColor: '#d4af37',
  },
  patrulla: {
    type: 'patrulla',
    name: 'Patrulla PN',
    shortName: 'Patrulla PN',
    maxSpeed: 39,
    accel: 24,
    brake: 29,
    turnRate: 2.2,
    length: 4.95,
    width: 2.04,
    height: 1.82,
    isMoto: false,
    defaultColor: '#f1f5f9',
    accentColor: '#1e3a8a',
  },
  // === FLOTA OFICIAL 19 VEHÍCULOS DE REPÚBLICA DOMINICANA ===
  amg_suv: {
    type: 'amg_suv',
    name: 'Mercedes-Benz AMG GLE SUV',
    shortName: 'AMG GLE',
    maxSpeed: 50,
    accel: 34,
    brake: 36,
    turnRate: 2.2,
    length: 4.94,
    width: 2.12,
    height: 1.82,
    isMoto: false,
    defaultColor: '#f8fafc',
    accentColor: '#1e293b',
  },
  mercedes_van: {
    type: 'mercedes_van',
    name: 'Mercedes-Benz Vito Van',
    shortName: 'Mercedes Van',
    maxSpeed: 37,
    accel: 20,
    brake: 26,
    turnRate: 1.95,
    length: 5.14,
    width: 2.02,
    height: 1.92,
    isMoto: false,
    defaultColor: '#f8fafc',
    accentColor: '#334155',
  },
  guagua: {
    type: 'guagua',
    name: 'Guagua Pública Roja (VICIC)',
    shortName: 'Guagua VICIC',
    maxSpeed: 33,
    accel: 18,
    brake: 24,
    turnRate: 1.85,
    length: 5.05,
    width: 1.96,
    height: 2.08,
    isMoto: false,
    defaultColor: '#dc2626',
    accentColor: '#facc15',
  },
  hilux: {
    type: 'hilux',
    name: 'Toyota Hilux / Tacoma Blanca',
    shortName: 'Toyota Hilux',
    maxSpeed: 42,
    accel: 25,
    brake: 30,
    turnRate: 2.05,
    length: 5.18,
    width: 2.0,
    height: 1.85,
    isMoto: false,
    defaultColor: '#f8fafc',
    accentColor: '#111827',
  },
  daihatsu: {
    type: 'daihatsu',
    name: 'Camión Daihatsu Carga (Rojo)',
    shortName: 'Daihatsu',
    maxSpeed: 29,
    accel: 14,
    brake: 22,
    turnRate: 1.8,
    length: 4.82,
    width: 1.86,
    height: 2.12,
    isMoto: false,
    defaultColor: '#dc2626',
    accentColor: '#fef08a',
  },
  toyota_red: {
    type: 'toyota_red',
    name: 'Toyota Pickup Clásica (Roja)',
    shortName: 'Toyota Roja',
    maxSpeed: 40,
    accel: 24,
    brake: 28,
    turnRate: 2.1,
    length: 4.92,
    width: 1.92,
    height: 1.78,
    isMoto: false,
    defaultColor: '#dc2626',
    accentColor: '#e2e8f0',
  },
  motor115: {
    type: 'motor115',
    name: 'Motor 115cc Calibración (Rojo)',
    shortName: 'Motor 115',
    maxSpeed: 36,
    accel: 26,
    brake: 30,
    turnRate: 3.1,
    length: 2.02,
    width: 0.78,
    height: 1.18,
    isMoto: true,
    defaultColor: '#dc2626',
    accentColor: '#f8fafc',
  },
  suzuki: {
    type: 'suzuki',
    name: 'Suzuki AX100 / GN125 (Azul)',
    shortName: 'Suzuki Azul',
    maxSpeed: 38,
    accel: 27,
    brake: 31,
    turnRate: 3.05,
    length: 2.05,
    width: 0.8,
    height: 1.2,
    isMoto: true,
    defaultColor: '#1d4ed8',
    accentColor: '#f8fafc',
  },
  motor90: {
    type: 'motor90',
    name: 'Motor 90cc Callejero (Negro)',
    shortName: 'Motor 90',
    maxSpeed: 34,
    accel: 24,
    brake: 29,
    turnRate: 3.15,
    length: 1.98,
    width: 0.76,
    height: 1.14,
    isMoto: true,
    defaultColor: '#0f172a',
    accentColor: '#94a3b8',
  },
  pn_pickup: {
    type: 'pn_pickup',
    name: 'Patrulla PN Pickup Blanca',
    shortName: 'PN Pickup',
    maxSpeed: 43,
    accel: 27,
    brake: 31,
    turnRate: 2.15,
    length: 5.15,
    width: 2.0,
    height: 1.88,
    isMoto: false,
    defaultColor: '#f8fafc',
    accentColor: '#1d4ed8',
  },
  pn_explorer: {
    type: 'pn_explorer',
    name: 'Patrulla PN Tumba-Burro',
    shortName: 'PN Explorer',
    maxSpeed: 45,
    accel: 29,
    brake: 32,
    turnRate: 2.2,
    length: 5.08,
    width: 2.04,
    height: 1.9,
    isMoto: false,
    defaultColor: '#f8fafc',
    accentColor: '#1e3a8a',
  },
  pn_suv: {
    type: 'pn_suv',
    name: 'Patrulla PN SUV Táctica',
    shortName: 'PN SUV',
    maxSpeed: 46,
    accel: 30,
    brake: 33,
    turnRate: 2.22,
    length: 4.96,
    width: 2.08,
    height: 1.9,
    isMoto: false,
    defaultColor: '#f8fafc',
    accentColor: '#2563eb',
  },
  pn_moto: {
    type: 'pn_moto',
    name: 'Moto Patrulla PN',
    shortName: 'PN Moto',
    maxSpeed: 44,
    accel: 33,
    brake: 35,
    turnRate: 3.18,
    length: 2.14,
    width: 0.86,
    height: 1.32,
    isMoto: true,
    defaultColor: '#f8fafc',
    accentColor: '#1d4ed8',
  },
  mitsubishi: {
    type: 'mitsubishi',
    name: 'Mitsubishi L200 / Montero Blanca',
    shortName: 'Mitsubishi',
    maxSpeed: 41,
    accel: 24,
    brake: 29,
    turnRate: 2.08,
    length: 5.06,
    width: 1.98,
    height: 1.84,
    isMoto: false,
    defaultColor: '#f1f5f9',
    accentColor: '#1e293b',
  },
  lamborghini: {
    type: 'lamborghini',
    name: 'Lamborghini Huracán (Azul)',
    shortName: 'Lamborghini',
    maxSpeed: 68,
    accel: 48,
    brake: 46,
    turnRate: 2.68,
    length: 4.64,
    width: 2.12,
    height: 1.19,
    isMoto: false,
    defaultColor: '#0062e8',
    accentColor: '#38bdf8',
  },
  rolls_royce: {
    type: 'rolls_royce',
    name: 'Rolls-Royce Ghost (Blanco)',
    shortName: 'Rolls-Royce',
    maxSpeed: 52,
    accel: 32,
    brake: 34,
    turnRate: 2.0,
    length: 5.42,
    width: 2.12,
    height: 1.56,
    isMoto: false,
    defaultColor: '#f8fafc',
    accentColor: '#cbd5e1',
  },
};

export function createInitialVehicles(): VehicleState[] {
  const configs: Array<{
    id: string;
    type: VehicleType;
    x: number;
    z: number;
    yaw: number;
    color?: string;
    neonColor?: string;
    isPoliceAI?: boolean;
    isCivilianAI?: boolean;
    roadSegIndex?: number;
    roadDir?: 1 | -1;
    aiProgress?: number;
  }> = [
    // === EXHIBICIÓN COMPLETA: LOS 19 VEHÍCULOS DE RD EN SANTO DOMINGO (sur de Plaza de la Bandera, z=105..122) ===
    // Fila principal frente al jugador (z = 108..110)
    { id: 'v_bugatti_sd', type: 'bugatti', x: 35, z: 108, yaw: Math.PI - 0.16, color: '#060a14', neonColor: '#2563eb' },
    { id: 'v_ferrari_sd', type: 'ferrari', x: 40, z: 108, yaw: Math.PI - 0.08, color: '#dc2626', neonColor: '#facc15' },
    { id: 'v_lambo_sd', type: 'lamborghini', x: 50, z: 108, yaw: Math.PI + 0.08, color: '#0062e8', neonColor: '#38bdf8' },
    { id: 'v_rolls_sd', type: 'rolls_royce', x: 56, z: 108, yaw: Math.PI + 0.16, color: '#f8fafc', neonColor: '#cbd5e1' },
    { id: 'v_bmwm4_sd', type: 'bmwm4', x: 30, z: 109, yaw: Math.PI - 0.22, color: '#f8fafc', neonColor: '#38bdf8' },
    { id: 'v_amg_sd', type: 'amg_suv', x: 62, z: 109, yaw: Math.PI + 0.22, color: '#f8fafc', neonColor: '#94a3b8' },
    { id: 'v_civic_sd', type: 'civic', x: 45, z: 109, yaw: Math.PI, color: '#f8fafc', neonColor: '#ef4444' },
    { id: 'v_g63_sd', type: 'g63', x: 68, z: 108, yaw: Math.PI + 0.28, color: '#f8fafc', neonColor: '#e2e8f0' },

    // Motores dominicanos calibrables (tecla Q)
    { id: 'v_m115_sd', type: 'motor115', x: 42.5, z: 105.5, yaw: Math.PI - 0.05, color: '#dc2626' },
    { id: 'v_suzuki_sd', type: 'suzuki', x: 45, z: 105.5, yaw: Math.PI, color: '#1d4ed8' },
    { id: 'v_m90_sd', type: 'motor90', x: 47.5, z: 105.5, yaw: Math.PI + 0.05, color: '#0f172a' },
    { id: 'v_pnmoto_sd', type: 'pn_moto', x: 66.5, z: 112.5, yaw: Math.PI + 0.3, color: '#f8fafc' },

    // Segunda fila utilitaria, pickups y patrullas PN (z = 115..117)
    { id: 'v_mvan_sd', type: 'mercedes_van', x: 24, z: 115, yaw: Math.PI - 0.25, color: '#f8fafc' },
    { id: 'v_guagua_sd', type: 'guagua', x: 30, z: 115.5, yaw: Math.PI - 0.18, color: '#dc2626' },
    { id: 'v_hilux_sd', type: 'hilux', x: 36, z: 116, yaw: Math.PI - 0.1, color: '#f8fafc' },
    { id: 'v_daihatsu_sd', type: 'daihatsu', x: 54, z: 116, yaw: Math.PI + 0.1, color: '#dc2626' },
    { id: 'v_toyred_sd', type: 'toyota_red', x: 60, z: 115.5, yaw: Math.PI + 0.18, color: '#dc2626' },
    { id: 'v_mitsu_sd', type: 'mitsubishi', x: 66, z: 115, yaw: Math.PI + 0.25, color: '#f1f5f9' },

    // Trío estacionado de Patrullas PN sobre el borde oeste del Malecón
    { id: 'v_pnpick_sd', type: 'pn_pickup', x: 18, z: 112, yaw: Math.PI * 0.5, color: '#f8fafc' },
    { id: 'v_pnexp_sd', type: 'pn_explorer', x: 18, z: 117.5, yaw: Math.PI * 0.5, color: '#f8fafc' },
    { id: 'v_pnsuv_sd', type: 'pn_suv', x: 12, z: 114.5, yaw: Math.PI * 0.5, color: '#f8fafc' },

    // Bajos de Haina (Taller de Motores & Calle El Taller)
    { id: 'v_m115_haina', type: 'motor115', x: -119, z: 60, yaw: 0.3, color: '#dc2626' },
    { id: 'v_suzuki_haina', type: 'suzuki', x: -124, z: 59, yaw: 0.1, color: '#1d4ed8' },
    { id: 'v_m90_haina', type: 'motor90', x: -129, z: 60, yaw: -0.35, color: '#0f172a' },
    { id: 'v_daihatsu_haina', type: 'daihatsu', x: -148, z: 64, yaw: Math.PI / 2, color: '#dc2626' },
    { id: 'v_guagua_haina', type: 'guagua', x: -115, z: 77, yaw: Math.PI / 2, color: '#dc2626' },
    { id: 'v_enduro_haina', type: 'enduro', x: -134, z: 61, yaw: -0.2, color: '#f8fafc' },

    // Santiago (El Cibao / Monumento)
    { id: 'v_rolls_sti', type: 'rolls_royce', x: 15, z: -114, yaw: Math.PI / 2, color: '#f8fafc' },
    { id: 'v_toyred_sti', type: 'toyota_red', x: -24, z: -114, yaw: -Math.PI / 2, color: '#dc2626' },
    { id: 'v_hilux_sti', type: 'hilux', x: 52, z: -104, yaw: Math.PI, color: '#f8fafc' },

    // Punta Cana / La Romana
    { id: 'v_bugatti_pc', type: 'bugatti', x: 192, z: 42, yaw: -0.6, color: '#060a14', neonColor: '#2563eb' },
    { id: 'v_lambo_pc', type: 'lamborghini', x: 205, z: 80, yaw: 0, color: '#0062e8', neonColor: '#38bdf8' },
    { id: 'v_ferrari_pc', type: 'ferrari', x: 214, z: 58, yaw: -0.4, color: '#dc2626', neonColor: '#facc15' },

    // Samaná / El Sur
    { id: 'v_mitsu_sam', type: 'mitsubishi', x: -206, z: -55, yaw: 0.9, color: '#f1f5f9' },
    { id: 'v_pnmoto_sam', type: 'pn_moto', x: -198, z: -58, yaw: 0.5, color: '#f8fafc' },

    // Strict Lane-Following Civilian Traffic AI (starts cleanly on road segment lanes)
    { id: 'ai_guagua_1', type: 'guagua', x: 10, z: 129, yaw: Math.PI / 2, color: '#dc2626', isCivilianAI: true, roadSegIndex: 3, roadDir: 1, aiProgress: 0.25 },
    { id: 'ai_bmwm4_1', type: 'bmwm4', x: 92, z: 123, yaw: -Math.PI / 2, color: '#f8fafc', isCivilianAI: true, roadSegIndex: 3, roadDir: -1, aiProgress: 0.2 },
    { id: 'ai_daihatsu_1', type: 'daihatsu', x: -135, z: 75, yaw: Math.PI / 2, color: '#dc2626', isCivilianAI: true, roadSegIndex: 0, roadDir: 1, aiProgress: 0.48 },
    { id: 'ai_hilux_1', type: 'hilux', x: 22, z: 25, yaw: Math.PI / 2, color: '#f8fafc', isCivilianAI: true, roadSegIndex: 7, roadDir: 1, aiProgress: 0.3 },
    { id: 'ai_amg_1', type: 'amg_suv', x: 48, z: -20, yaw: Math.PI, color: '#f8fafc', isCivilianAI: true, roadSegIndex: 11, roadDir: 1, aiProgress: 0.5 },
    { id: 'ai_mvan_1', type: 'mercedes_van', x: 162, z: 54, yaw: 1.95, color: '#f8fafc', isCivilianAI: true, roadSegIndex: 8, roadDir: 1, aiProgress: 0.55 },

    // Active Policía Nacional Patrol Units (mix of Pickup, Explorer, SUV & Moto PN)
    { id: 'pn_1', type: 'pn_pickup', x: 86, z: 75, yaw: Math.PI / 2, isPoliceAI: true, roadSegIndex: 2, roadDir: 1, aiProgress: 0.78 },
    { id: 'pn_2', type: 'pn_explorer', x: -102, z: 69, yaw: -Math.PI / 2, isPoliceAI: true, roadSegIndex: 0, roadDir: -1, aiProgress: 0.22 },
    { id: 'pn_3', type: 'pn_suv', x: 42, z: -38, yaw: 0, isPoliceAI: true, roadSegIndex: 11, roadDir: -1, aiProgress: 0.28 },
    { id: 'pn_4', type: 'pn_moto', x: 142, z: 62, yaw: 1.95, isPoliceAI: true, roadSegIndex: 8, roadDir: 1, aiProgress: 0.3 },
  ];

  return configs.map((c) => {
    const spec = VEHICLE_SPECS[c.type];
    const y = getSurfaceHeight(c.x, c.z);
    return {
      id: c.id,
      type: c.type,
      name: spec.name,
      x: c.x,
      y,
      z: c.z,
      yaw: c.yaw,
      speed: c.isCivilianAI || c.isPoliceAI ? 11 : 0,
      steer: 0,
      wheelRot: 0,
      nitro: 100,
      isDrifting: false,
      isNitro: false,
      wheelieAngle: 0,
      leanAngle: 0,
      backfireTimer: 0,
      prevThrottle: 0,
      corteCooldown: 0,
      color: c.color ?? spec.defaultColor,
      neonColor: c.neonColor ?? spec.accentColor ?? '#06b6d4',
      lightsOn: true,
      sirenOn: false,
      isPoliceAI: Boolean(c.isPoliceAI),
      isCivilianAI: Boolean(c.isCivilianAI),
      roadSegIndex: c.roadSegIndex,
      roadDir: c.roadDir,
      aiProgress: c.aiProgress,
      aiTargetSpeed: c.isPoliceAI ? 12 : 10,
      aiTargetX: c.x,
      aiTargetZ: c.z,
      aiTimer: 2,
      hp: 100,
      lastHitTime: 0,
      hornActive: false,
    };
  });
}

// 4 Iconic Dominican Parody Urban Culture Characters (Homage style GTA)
export const CELEBRITY_NPCS: CelebrityNpcSpec[] = [
  {
    id: 'npc_dembow',
    name: 'El Rey del Dembow',
    alias: 'Leyenda de La 42',
    regionId: 'santo_domingo',
    x: 24,
    z: 14,
    yaw: 0,
    missionId: 'm_dembow',
    role: 'dembow',
    skinColor: '#6f452d',
    shirtColor: '#f8fafc',
    jacketColor: '#dc2626',
    pantsColor: '#1e293b',
    shoeColor: '#ef4444',
    hairStyle: 'braids',
    hairColor: '#111111',
    hasCap: true,
    capColor: '#111827',
    hasGlasses: true,
    glassesColor: '#facc15',
    hasChain: true,
    chainColor: '#fbbf24',
    dialogue:
      '¡Qué lo qué tiguerón! La gente en El Malecón está encendía esperando el máster del nuevo dembow. Agarra el Ferrari, el Civic Type-R o tu motor y llévaselo volando frente al Obelisco Macho. ¡Te suelto RD$ 25,000 en efectivo!',
    accentColor: '#f59e0b',
  },
  {
    id: 'npc_podcaster',
    name: 'El Podcaster #1',
    alias: 'La Cabina 104.5 FM',
    regionId: 'santo_domingo',
    x: 84,
    z: 84,
    yaw: -Math.PI * 0.7,
    missionId: 'm_podcaster',
    role: 'podcaster',
    skinColor: '#8d5c3e',
    shirtColor: '#0f172a',
    jacketColor: '#1e3a8a',
    pantsColor: '#334155',
    shoeColor: '#f8fafc',
    hairStyle: 'fade',
    hairColor: '#111111',
    hasCap: true,
    capColor: '#0f172a',
    hasGlasses: true,
    glassesColor: '#09090b',
    hasChain: true,
    chainColor: '#e2e8f0',
    dialogue:
      '¡Dímelo hermano, estamos al aire! Tenemos una primicia explosiva para el canal en vivo desde El Monumento de Santiago. Cruza el elevado de la 27 y sube por la Autopista Duarte a toda máquina. ¡Pago RD$ 35,000!',
    accentColor: '#3b82f6',
  },
  {
    id: 'npc_bachata',
    name: 'El Maestro de la Bachata',
    alias: 'Orgullo del Cibao',
    regionId: 'santiago',
    x: -5,
    z: -124,
    yaw: 0,
    missionId: 'm_bachata',
    role: 'bachata',
    skinColor: '#7c4d32',
    shirtColor: '#fefce8',
    jacketColor: '#78350f',
    pantsColor: '#1c1917',
    shoeColor: '#92400e',
    hairStyle: 'curls',
    hairColor: '#18181b',
    hasCap: false,
    hasGlasses: true,
    glassesColor: '#713f12',
    hasChain: true,
    chainColor: '#d4af37',
    dialogue:
      'Saludo mi pana, desde lo alto de El Monumento. Tengo el requinto de oro listo para el concierto privado frente al mar en Punta Cana. Tira por la Autopista del Coral en tu AMG G63 o Bugatti y llégale al resort. ¡Hay RD$ 50,000 para ti!',
    accentColor: '#eab308',
  },
  {
    id: 'npc_piloto',
    name: 'El Piloto del Bloque',
    alias: 'Taller Los Mellos · Haina',
    regionId: 'haina',
    x: -125,
    z: 56,
    yaw: 0,
    missionId: 'm_piloto',
    role: 'piloto',
    skinColor: '#613b26',
    shirtColor: '#dc2626',
    pantsColor: '#1f2937',
    shoeColor: '#facc15',
    hairStyle: 'fade',
    hairColor: '#09090b',
    hasCap: true,
    capColor: '#b91c1c',
    hasGlasses: true,
    glassesColor: '#0f172a',
    hasChain: true,
    chainColor: '#f59e0b',
    dialogue:
      '¡Atención en Haina! Acabo de dejar ese CG-150 y la Superbike 1000cc al corte con bujía racing. Sube por las curvas panorámicas hasta el Mirador de Samaná y demuestra que sabes calibrar (tecla Q). ¡Te doy RD$ 40,000 cash!',
    accentColor: '#ef4444',
  },
];

export const MISSIONS: Record<string, MissionSpec> = {
  m_dembow: {
    id: 'm_dembow',
    title: 'El Show del Malecón',
    giverId: 'npc_dembow',
    giverName: 'El Rey del Dembow',
    regionLabel: 'Santo Domingo · La 42 → El Malecón',
    description: 'Entrega el máster USB frente al Obelisco Macho en El Malecón.',
    targetX: 45,
    targetZ: 126,
    targetLabel: 'Obelisco Macho · El Malecón',
    rewardRD: 25000,
    timeLimit: 75,
  },
  m_podcaster: {
    id: 'm_podcaster',
    title: 'Primicia en Vivo',
    giverId: 'npc_podcaster',
    giverName: 'El Podcaster #1',
    regionLabel: 'La Capital → Santiago',
    description: 'Lleva el disco con la entrevista exclusiva hasta El Monumento en Santiago.',
    targetX: -5,
    targetZ: -128,
    targetLabel: 'Plaza El Monumento',
    rewardRD: 35000,
    timeLimit: 110,
  },
  m_bachata: {
    id: 'm_bachata',
    title: 'Noche en Punta Cana',
    giverId: 'npc_bachata',
    giverName: 'El Maestro de la Bachata',
    regionLabel: 'Santiago → Punta Cana',
    description: 'Cruza la Autopista del Coral y entrega el requinto en el resort del Este.',
    targetX: 215,
    targetZ: 42,
    targetLabel: 'Resort Punta Cana',
    rewardRD: 50000,
    timeLimit: 140,
  },
  m_piloto: {
    id: 'm_piloto',
    title: 'Ruta del Mirador',
    giverId: 'npc_piloto',
    giverName: 'El Piloto del Bloque',
    regionLabel: 'Bajos de Haina → Samaná',
    description: 'Domina las curvas de la costa hasta el Mirador de Samaná (usa Q para calibrar en el CG-150).',
    targetX: -212,
    targetZ: -64,
    targetLabel: 'Mirador de Samaná',
    rewardRD: 40000,
    timeLimit: 120,
    stuntNote: 'Calibra con Q en el CG-150',
  },
};

// Static fallback list (worldBuilder.ts exports the exhaustive single-source-of-truth collider list!)
export const BUILDING_COLLIDERS: BuildingCollider[] = [];

export const NPC_PALETTE = {
  skins: ['#6b422a', '#7f5034', '#946242', '#a87553', '#5c3822', '#b3805d'],
  shirts: ['#0d0f14', '#111318', '#0f172a', '#f8fafc', '#18181b', '#dc2626', '#0d0f14', '#1e293b'],
  pants: ['#0f172a', '#1e293b', '#1d4ed8', '#27272a', '#f1f5f9', '#111827'],
  shoes: ['#f8fafc', '#0f172a', '#ef4444', '#f8fafc', '#1e293b'],
  caps: ['#090b10', '#0f172a', '#dc2626', '#1e3a8a', '#111827'],
};

export function createRoadWaypoints(): Array<{ x: number; z: number }> {
  return [
    { x: -165, z: 72 },
    { x: -115, z: 72 },
    { x: -54, z: 72 },
    { x: 4, z: 72 },
    { x: 45, z: 72 },
    { x: 105, z: 72 },
    { x: 118, z: 126 },
    { x: 45, z: 126 },
    { x: -18, z: 126 },
    { x: 45, z: 22 },
    { x: 45, z: -55 },
    { x: -5, z: -108 },
    { x: -68, z: -108 },
    { x: -158, z: -86 },
    { x: -206, z: -58 },
    { x: 196, z: 40 },
    { x: 225, z: -15 },
    { x: 200, z: 95 },
  ];
}
