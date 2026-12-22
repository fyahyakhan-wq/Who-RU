import type { MapId, RoomId, SabotageType, ShipTask } from '../types/game';

export interface ZoneBox {
  id: RoomId | 'corridor';
  nameEn: string;
  nameUr: string;
  xMin: number;
  xMax: number;
  zMin: number;
  zMax: number;
  indoor: boolean;
}

export interface ObstacleBox {
  xMin: number;
  xMax: number;
  zMin: number;
  zMax: number;
}

export interface WallSegment {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  style: 'steel' | 'mahogany' | 'cream';
  thickness?: number;
}

export interface VentNode {
  id: string;
  roomId: RoomId;
  x: number;
  z: number;
  linksTo: string[];
}

export interface Waypoint {
  id: string;
  x: number;
  z: number;
  neighbors: string[];
}

export interface SeatTransform {
  x: number;
  z: number;
  yaw: number;
}

export interface MinimapRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface BoardingPath {
  startX: number;
  startZ: number;
  endX: number;
  endZ: number;
  plankX1: number;
  plankZ1: number;
  plankX2: number;
  plankZ2: number;
}

export interface MapDefinition {
  id: MapId;
  nameEn: string;
  nameUr: string;
  subtitleEn: string;
  subtitleUr: string;
  badgeColor: string;
  skyColor: number;
  fogColor: number;
  fogDensity: number;
  oceanColor: number;
  walkableZones: ZoneBox[];
  wallSegments: WallSegment[];
  furnitureColliders: ObstacleBox[];
  solidColliders: ObstacleBox[];
  banquetSeats: SeatTransform[];
  saloonSpawns: Array<{ x: number; z: number; yaw: number }>;
  emergencyBellPos: { x: number; z: number; radius: number };
  tasks: ShipTask[];
  vents: VentNode[];
  waypoints: Waypoint[];
  boundsClamp: { xMin: number; xMax: number; zMin: number; zMax: number };
  sabotageFixPoints: Record<
    Exclude<SabotageType, 'none'>,
    Array<{ id: string; roomId: RoomId; x: number; z: number; fixed: boolean }>
  >;
  minimapViewBox: string;
  minimapOutlinePath: string;
  minimapRooms: MinimapRect[];
  deckRect: { width: number; length: number; centerZ: number; bowTipZ?: number; bowLen?: number };
  roofBoxes: Array<{ x: number; z: number; w: number; l: number }>;
  helmPos: { x: number; z: number };
  boardingPath: BoardingPath;
  lightingPoints: Array<{ x: number; z: number; color: number }>;
  deckLampPoints: Array<{ x: number; z: number }>;
  engineZones: Array<{ x: number; z: number; kind: 'piston' | 'reactor' | 'cannon' }>;
  tileRects: Array<{ x: number; z: number; w: number; l: number; color?: number }>;
  propSpots: {
    crates: Array<{ x: number; z: number; w?: number; h?: number; d?: number }>;
    medBeds: Array<{ x: number; z: number }>;
    radioDesks: Array<{ x: number; z: number }>;
    galleyCounters: Array<{ x: number; z: number }>;
    palms?: Array<[number, number, number]>;
    rocks?: Array<[number, number, number]>;
    masts?: Array<{ x: number; z: number; height: number }>;
  };
}

function buildWallColliders(segments: WallSegment[]): ObstacleBox[] {
  return segments.map((w) => {
    const halfT = (w.thickness ?? 0.45) / 2;
    return {
      xMin: Math.min(w.x1, w.x2) - halfT,
      xMax: Math.max(w.x1, w.x2) + halfT,
      zMin: Math.min(w.z1, w.z2) - halfT,
      zMax: Math.max(w.z1, w.z2) + halfT,
    };
  });
}

// ============================================================================
// SHARED SALOON BANQUET SEATS & SPAWNS (Sized cleanly for larger saloons)
// ============================================================================
export const BANQUET_SEATS: SeatTransform[] = [
  { x: 0, z: -7.6, yaw: 0 },
  { x: 0, z: 7.6, yaw: Math.PI },
  { x: -3.5, z: -4.2, yaw: Math.PI / 2 },
  { x: -3.5, z: -1.4, yaw: Math.PI / 2 },
  { x: -3.5, z: 1.4, yaw: Math.PI / 2 },
  { x: -3.5, z: 4.2, yaw: Math.PI / 2 },
  { x: 3.5, z: -4.2, yaw: -Math.PI / 2 },
  { x: 3.5, z: -1.4, yaw: -Math.PI / 2 },
  { x: 3.5, z: 1.4, yaw: -Math.PI / 2 },
  { x: 3.5, z: 4.2, yaw: -Math.PI / 2 },
];

export const SALOON_SPAWNS: Array<{ x: number; z: number; yaw: number }> = [
  { x: 0, z: -9.8, yaw: 0 },
  { x: 0, z: 9.8, yaw: Math.PI },
  { x: -6.4, z: -5.4, yaw: Math.PI / 2 },
  { x: -6.4, z: -1.8, yaw: Math.PI / 2 },
  { x: -6.4, z: 1.8, yaw: Math.PI / 2 },
  { x: -6.4, z: 5.4, yaw: Math.PI / 2 },
  { x: 6.4, z: -5.4, yaw: -Math.PI / 2 },
  { x: 6.4, z: -1.8, yaw: -Math.PI / 2 },
  { x: 6.4, z: 1.8, yaw: -Math.PI / 2 },
  { x: 6.4, z: 5.4, yaw: -Math.PI / 2 },
];

export const EMERGENCY_BELL_POS = { x: 0, z: 0, radius: 3.6 };

const SHARED_BANQUET_COLLIDERS: ObstacleBox[] = [
  { xMin: -2.25, xMax: 2.25, zMin: -6.2, zMax: 6.2 },
  ...BANQUET_SEATS.map((s) => ({ xMin: s.x - 0.36, xMax: s.x + 0.36, zMin: s.z - 0.36, zMax: s.z + 0.36 })),
];

// ============================================================================
// MAP 1: S.S. SOVEREIGN — Giant 3-Deck Luxury Ocean Liner (~83m x 117m)
// Saloon + Ballroom + Observation Lounge + Boiler + Twin Engine + Full Promenades
// ============================================================================
export const WALKABLE_ZONES: ZoneBox[] = [
  { id: 'saloon', nameEn: 'Grand Saloon', nameUr: 'Shahi Dining Hall', xMin: -14, xMax: 14, zMin: -14, zMax: 14, indoor: true },
  { id: 'corridor', nameEn: 'Forward Grand Spine', nameUr: 'Agli Rahdari', xMin: -3.8, xMax: 3.8, zMin: -36, zMax: -13.2, indoor: true },
  { id: 'corridor', nameEn: 'North Cross Promenade', nameUr: 'Shumali Rahdari', xMin: -22, xMax: 22, zMin: -30.5, zMax: -23.5, indoor: true },
  { id: 'bridge', nameEn: "Captain's Bridge", nameUr: 'Captain Bridge', xMin: -12, xMax: 12, zMin: -52, zMax: -35, indoor: true },
  { id: 'comms', nameEn: 'Marconi Radio Room', nameUr: 'Radio Room', xMin: -35, xMax: -21, zMin: -35, zMax: -20, indoor: true },
  { id: 'medbay', nameEn: 'Royal Infirmary', nameUr: 'Ilaj Gah (Medbay)', xMin: 21, xMax: 35, zMin: -35, zMax: -20, indoor: true },
  { id: 'cargo', nameEn: 'Port Cargo Bay', nameUr: 'Saman Godam', xMin: -35, xMax: -17, zMin: -15, zMax: 15, indoor: true },
  { id: 'corridor', nameEn: 'Port Archway', nameUr: 'Bayen Darwaza', xMin: -18, xMax: -13.2, zMin: -3.8, zMax: 3.8, indoor: true },
  { id: 'galley', nameEn: 'Royal Galley & Bakery', nameUr: 'Bawarchi Khana', xMin: 17, xMax: 35, zMin: -15, zMax: 15, indoor: true },
  { id: 'corridor', nameEn: 'Starboard Archway', nameUr: 'Dayen Darwaza', xMin: 13.2, xMax: 18, zMin: -3.8, zMax: 3.8, indoor: true },
  { id: 'corridor', nameEn: 'Aft Promenade', nameUr: 'Pichli Rahdari', xMin: -3.8, xMax: 3.8, zMin: 13.2, zMax: 24, indoor: true },
  { id: 'ballroom', nameEn: 'Imperial Ballroom', nameUr: 'Shahi Ballroom', xMin: -18, xMax: 18, zMin: 23, zMax: 39, indoor: true },
  { id: 'observation', nameEn: 'Observation Veranda', nameUr: 'Nazara Veranda', xMin: -35, xMax: -17.2, zMin: 22, zMax: 39, indoor: true },
  { id: 'boiler', nameEn: 'Steam Boiler Room', nameUr: 'Steam Boiler Kamra', xMin: 17.2, xMax: 35, zMin: 22, zMax: 39, indoor: true },
  { id: 'corridor', nameEn: 'Turbine Tunnel', nameUr: 'Engine Tunnel', xMin: -3.8, xMax: 3.8, zMin: 38.2, zMax: 45, indoor: true },
  { id: 'engine', nameEn: 'Twin Turbine Engine', nameUr: 'Bada Engine Kamra', xMin: -22, xMax: 22, zMin: 44, zMax: 56, indoor: true },
  // Open Ocean Promenades & Bow Loops
  { id: 'deck_port', nameEn: 'Port Promenade Deck', nameUr: 'Bayen Khula Deck', xMin: -41.5, xMax: -34.2, zMin: -54, zMax: 48, indoor: false },
  { id: 'deck_starboard', nameEn: 'Starboard Promenade Deck', nameUr: 'Dayen Khula Deck', xMin: 34.2, xMax: 41.5, zMin: -54, zMax: 48, indoor: false },
  { id: 'deck_bow', nameEn: 'Bow Forecastle Deck', nameUr: 'Agla Samandari Deck', xMin: -41.5, xMax: 41.5, zMin: -61, zMax: -52.5, indoor: false },
  { id: 'corridor', nameEn: 'Port Bow Passage', nameUr: 'Agla Bayen Rasta', xMin: -35.5, xMax: -11.2, zMin: -45, zMax: -39, indoor: false },
  { id: 'corridor', nameEn: 'Starboard Bow Passage', nameUr: 'Agla Dayen Rasta', xMin: 11.2, xMax: 35.5, zMin: -45, zMax: -39, indoor: false },
];

export const SHIP_WALL_SEGMENTS: WallSegment[] = [
  // Saloon perimeter (doors N/S/W/E at ±3.8)
  { x1: -14, z1: -14, x2: -3.8, z2: -14, style: 'mahogany' },
  { x1: 3.8, z1: -14, x2: 14, z2: -14, style: 'mahogany' },
  { x1: -14, z1: 14, x2: -3.8, z2: 14, style: 'mahogany' },
  { x1: 3.8, z1: 14, x2: 14, z2: 14, style: 'mahogany' },
  { x1: -14, z1: -14, x2: -14, z2: -3.8, style: 'mahogany' },
  { x1: -14, z1: 3.8, x2: -14, z2: 14, style: 'mahogany' },
  { x1: 14, z1: -14, x2: 14, z2: -3.8, style: 'mahogany' },
  { x1: 14, z1: 3.8, x2: 14, z2: 14, style: 'mahogany' },
  // Forward Spine & North Cross
  { x1: -3.8, z1: -35, x2: -3.8, z2: -30.5, style: 'steel' },
  { x1: 3.8, z1: -35, x2: 3.8, z2: -30.5, style: 'steel' },
  { x1: -3.8, z1: -23.5, x2: -3.8, z2: -14, style: 'steel' },
  { x1: 3.8, z1: -23.5, x2: 3.8, z2: -14, style: 'steel' },
  { x1: -21, z1: -30.5, x2: -3.8, z2: -30.5, style: 'steel' },
  { x1: 3.8, z1: -30.5, x2: 21, z2: -30.5, style: 'steel' },
  { x1: -21, z1: -23.5, x2: -3.8, z2: -23.5, style: 'steel' },
  { x1: 3.8, z1: -23.5, x2: 21, z2: -23.5, style: 'steel' },
  // Comms (NW)
  { x1: -35, z1: -35, x2: -21, z2: -35, style: 'steel' },
  { x1: -35, z1: -20, x2: -21, z2: -20, style: 'steel' },
  { x1: -35, z1: -35, x2: -35, z2: -20, style: 'steel' },
  { x1: -21, z1: -35, x2: -21, z2: -30.5, style: 'steel' },
  { x1: -21, z1: -23.5, x2: -21, z2: -20, style: 'steel' },
  // Medbay (NE)
  { x1: 21, z1: -35, x2: 35, z2: -35, style: 'cream' },
  { x1: 21, z1: -20, x2: 35, z2: -20, style: 'cream' },
  { x1: 35, z1: -35, x2: 35, z2: -20, style: 'cream' },
  { x1: 21, z1: -35, x2: 21, z2: -30.5, style: 'cream' },
  { x1: 21, z1: -23.5, x2: 21, z2: -20, style: 'cream' },
  // Cargo (W)
  { x1: -35, z1: -15, x2: -17, z2: -15, style: 'steel' },
  { x1: -35, z1: 15, x2: -17, z2: 15, style: 'steel' },
  { x1: -35, z1: -15, x2: -35, z2: -3.8, style: 'steel' },
  { x1: -35, z1: 3.8, x2: -35, z2: 15, style: 'steel' },
  { x1: -17, z1: -15, x2: -17, z2: -3.8, style: 'steel' },
  { x1: -17, z1: 3.8, x2: -17, z2: 15, style: 'steel' },
  // Galley (E)
  { x1: 17, z1: -15, x2: 35, z2: -15, style: 'cream' },
  { x1: 17, z1: 15, x2: 35, z2: 15, style: 'cream' },
  { x1: 35, z1: -15, x2: 35, z2: -3.8, style: 'cream' },
  { x1: 35, z1: 3.8, x2: 35, z2: 15, style: 'cream' },
  { x1: 17, z1: -15, x2: 17, z2: -3.8, style: 'cream' },
  { x1: 17, z1: 3.8, x2: 17, z2: 15, style: 'cream' },
  // Bridge (N — glass bow at -52, doors S & W/E at z=-45..-39)
  { x1: -12, z1: -35, x2: -3.8, z2: -35, style: 'steel' },
  { x1: 3.8, z1: -35, x2: 12, z2: -35, style: 'steel' },
  { x1: -12, z1: -52, x2: -12, z2: -45, style: 'steel' },
  { x1: -12, z1: -39, x2: -12, z2: -35, style: 'steel' },
  { x1: 12, z1: -52, x2: 12, z2: -45, style: 'steel' },
  { x1: 12, z1: -39, x2: 12, z2: -35, style: 'steel' },
  // Aft Spine
  { x1: -3.8, z1: 14, x2: -3.8, z2: 23, style: 'mahogany' },
  { x1: 3.8, z1: 14, x2: 3.8, z2: 23, style: 'mahogany' },
  // Ballroom (South Center)
  { x1: -18, z1: 23, x2: -3.8, z2: 23, style: 'mahogany' },
  { x1: 3.8, z1: 23, x2: 18, z2: 23, style: 'mahogany' },
  { x1: -18, z1: 39, x2: -3.8, z2: 39, style: 'mahogany' },
  { x1: 3.8, z1: 39, x2: 18, z2: 39, style: 'mahogany' },
  { x1: -18, z1: 23, x2: -18, z2: 28, style: 'mahogany' },
  { x1: -18, z1: 34, x2: -18, z2: 39, style: 'mahogany' },
  { x1: 18, z1: 23, x2: 18, z2: 28, style: 'mahogany' },
  { x1: 18, z1: 34, x2: 18, z2: 39, style: 'mahogany' },
  // Observation Veranda (SW)
  { x1: -35, z1: 22, x2: -18, z2: 22, style: 'cream' },
  { x1: -35, z1: 39, x2: -18, z2: 39, style: 'cream' },
  { x1: -35, z1: 22, x2: -35, z2: 28, style: 'cream' },
  { x1: -35, z1: 34, x2: -35, z2: 39, style: 'cream' },
  // Steam Boiler Room (SE)
  { x1: 18, z1: 22, x2: 35, z2: 22, style: 'steel' },
  { x1: 18, z1: 39, x2: 35, z2: 39, style: 'steel' },
  { x1: 35, z1: 22, x2: 35, z2: 28, style: 'steel' },
  { x1: 35, z1: 34, x2: 35, z2: 39, style: 'steel' },
  // Turbine Tunnel & Twin Engine Room (Far Aft)
  { x1: -3.8, z1: 39, x2: -3.8, z2: 44, style: 'steel' },
  { x1: 3.8, z1: 39, x2: 3.8, z2: 44, style: 'steel' },
  { x1: -22, z1: 44, x2: -3.8, z2: 44, style: 'steel' },
  { x1: 3.8, z1: 44, x2: 22, z2: 44, style: 'steel' },
  { x1: -22, z1: 44, x2: -22, z2: 56, style: 'steel' },
  { x1: 22, z1: 44, x2: 22, z2: 56, style: 'steel' },
  { x1: -22, z1: 56, x2: 22, z2: 56, style: 'steel' },
];

export const FURNITURE_COLLIDERS: ObstacleBox[] = [
  ...SHARED_BANQUET_COLLIDERS,
  // Bridge Glass Bow & Helm Pedestal
  { xMin: -12.25, xMax: 12.25, zMin: -52.25, zMax: -51.75 },
  { xMin: -2.0, xMax: 2.0, zMin: -50.2, zMax: -48.2 },
  // Comms Radio Desks
  { xMin: -32.2, xMax: -28.2, zMin: -33.2, zMax: -31.2 },
  // Medbay Beds
  { xMin: 29.0, xMax: 33.0, zMin: -33.2, zMax: -31.2 },
  { xMin: 29.0, xMax: 33.0, zMin: -24.5, zMax: -22.5 },
  // Cargo Crates
  { xMin: -32.5, xMax: -28.5, zMin: 8.5, zMax: 12.5 },
  { xMin: -32.5, xMax: -29.5, zMin: -12.5, zMax: -9.5 },
  // Galley Counters
  { xMin: 27.5, xMax: 32.0, zMin: 6.5, zMax: 11.5 },
  // Twin Engine Pistons & Reactor Turbine
  { xMin: -16.5, xMax: -10.5, zMin: 47.5, zMax: 52.8 },
  { xMin: 10.5, xMax: 16.5, zMin: 47.5, zMax: 52.8 },
  { xMin: -2.2, xMax: 2.2, zMin: 52.5, zMax: 55.8 },
  // Outer Promenade Railings
  { xMin: -41.9, xMax: -41.3, zMin: -61.5, zMax: 48.5 },
  { xMin: 41.3, xMax: 41.9, zMin: -61.5, zMax: 48.5 },
  { xMin: -41.9, xMax: 41.9, zMin: -61.5, zMax: -60.9 },
  { xMin: -41.9, xMax: -22, zMin: 47.8, zMax: 48.4 },
  { xMin: 22, xMax: 41.9, zMin: 47.8, zMax: 48.4 },
];

export const WALL_COLLIDERS: ObstacleBox[] = buildWallColliders(SHIP_WALL_SEGMENTS);
export const SOLID_COLLIDERS: ObstacleBox[] = [...WALL_COLLIDERS, ...FURNITURE_COLLIDERS];

export const DEFAULT_TASKS: ShipTask[] = [
  { id: 'task_helm', roomId: 'bridge', type: 'helm', labelEn: 'Calibrate Ship Helm & Compass', labelUr: 'Jahaz ka Compass Seedha Karein', x: 0, z: -46.0, completed: false },
  { id: 'task_chart', roomId: 'bridge', type: 'radar', labelEn: 'Plot Transatlantic Course', labelUr: 'Samandari Rasta Set Karein', x: -7.5, z: -40.0, completed: false },
  { id: 'task_radar', roomId: 'comms', type: 'radar', labelEn: 'Align Marconi Ocean Frequency', labelUr: 'Radio Signal Milayein', x: -29.5, z: -28.0, completed: false },
  { id: 'task_radio_wires', roomId: 'comms', type: 'wires', labelEn: 'Splice Antenna Relay Wires', labelUr: 'Antenna Taarein Jodein', x: -25.0, z: -22.0, completed: false },
  { id: 'task_medscan', roomId: 'medbay', type: 'medscan', labelEn: 'Submit Biometric Vitals Scan', labelUr: 'Medical Vitals Scan Karein', x: 25.5, z: -28.0, completed: false },
  { id: 'task_med_kit', roomId: 'medbay', type: 'manifest', labelEn: 'Audit Infirmary Medicine Stock', labelUr: 'Dawaiyan Ginti Karein', x: 28.0, z: -22.0, completed: false },
  { id: 'task_manifest', roomId: 'cargo', type: 'manifest', labelEn: 'Verify Port Cargo Manifest', labelUr: 'Cargo Saman ki Ginti Karein', x: -25.0, z: -8.0, completed: false },
  { id: 'task_cargo_fuel', roomId: 'cargo', type: 'fuel', labelEn: 'Transfer Reserve Oil Drums', labelUr: 'Tel ke Drum Muntaqil Karein', x: -24.5, z: 9.0, completed: false },
  { id: 'task_wires', roomId: 'galley', type: 'wires', labelEn: 'Reconnect Galley Power Junction', labelUr: 'Kitchen ki Taarein Jodein', x: 25.0, z: -8.0, completed: false },
  { id: 'task_galley_valves', roomId: 'galley', type: 'valves', labelEn: 'Regulate Galley Steam Ovens', labelUr: 'Kitchen Steam Valve Set Karein', x: 24.5, z: 10.5, completed: false },
  { id: 'task_ballroom_chandelier', roomId: 'ballroom', type: 'wires', labelEn: 'Balance Ballroom Chandelier Grid', labelUr: 'Ballroom Jhoomar Bijli Set Karein', x: -9.5, z: 31.0, completed: false },
  { id: 'task_ballroom_manifest', roomId: 'ballroom', type: 'manifest', labelEn: 'Inspect Royal Banquet Ledger', labelUr: 'Guest Register Check Karein', x: 9.5, z: 31.0, completed: false },
  { id: 'task_obs_radar', roomId: 'observation', type: 'radar', labelEn: 'Log Horizon Stars & Sextant', labelUr: 'Sitaron ka Rasta Note Karein', x: -27.0, z: 30.5, completed: false },
  { id: 'task_boiler_valves', roomId: 'boiler', type: 'valves', labelEn: 'Vent High-Pressure Steam Boilers', labelUr: 'Boiler Steam Pressure Kam Karein', x: 26.5, z: 30.5, completed: false },
  { id: 'task_valves', roomId: 'engine', type: 'valves', labelEn: 'Balance Twin Turbine Valves', labelUr: 'Engine Steam Valves Set Karein', x: -4.5, z: 49.5, completed: false },
  { id: 'task_fuel', roomId: 'engine', type: 'fuel', labelEn: 'Refuel Sovereign Main Furnaces', labelUr: 'Engine Tank mein Fuel Dalein', x: 5.5, z: 49.5, completed: false },
  { id: 'task_artifact', roomId: 'deck_bow', type: 'artifact', labelEn: 'Claim Cursed Sovereign Crown (2x Coins)', labelUr: 'Shahi Taj Uthayein (2x Coins)', x: 0, z: -57.5, completed: false, isCursedArtifact: true },
];

export const SHIP_VENTS: VentNode[] = [
  { id: 'vent_comms', roomId: 'comms', x: -31.5, z: -22.5, linksTo: ['vent_cargo', 'vent_medbay'] },
  { id: 'vent_medbay', roomId: 'medbay', x: 23.5, z: -22.5, linksTo: ['vent_comms', 'vent_galley'] },
  { id: 'vent_cargo', roomId: 'cargo', x: -21.0, z: 11.5, linksTo: ['vent_comms', 'vent_obs'] },
  { id: 'vent_galley', roomId: 'galley', x: 21.0, z: 11.5, linksTo: ['vent_medbay', 'vent_boiler'] },
  { id: 'vent_obs', roomId: 'observation', x: -26.5, z: 25.0, linksTo: ['vent_cargo', 'vent_engine'] },
  { id: 'vent_boiler', roomId: 'boiler', x: 26.5, z: 25.0, linksTo: ['vent_galley', 'vent_engine'] },
  { id: 'vent_engine', roomId: 'engine', x: 0, z: 46.5, linksTo: ['vent_obs', 'vent_boiler'] },
];

export const BOT_WAYPOINTS: Waypoint[] = [
  { id: 'saloon_n', x: 0, z: -11.0, neighbors: ['saloon_w', 'saloon_e', 'fwd_spine_1'] },
  { id: 'saloon_s', x: 0, z: 11.0, neighbors: ['saloon_w', 'saloon_e', 'aft_spine'] },
  { id: 'saloon_w', x: -9.5, z: 0, neighbors: ['saloon_n', 'saloon_s', 'cargo_east'] },
  { id: 'saloon_e', x: 9.5, z: 0, neighbors: ['saloon_n', 'saloon_s', 'galley_west'] },
  { id: 'fwd_spine_1', x: 0, z: -27.0, neighbors: ['saloon_n', 'bridge_entry', 'comms_mid', 'medbay_mid'] },
  { id: 'bridge_entry', x: 0, z: -42.0, neighbors: ['fwd_spine_1', 'bridge_helm', 'port_bow_walk', 'star_bow_walk'] },
  { id: 'bridge_helm', x: 0, z: -45.5, neighbors: ['bridge_entry'] },
  { id: 'comms_mid', x: -26.0, z: -27.0, neighbors: ['fwd_spine_1'] },
  { id: 'medbay_mid', x: 25.5, z: -27.0, neighbors: ['fwd_spine_1'] },
  { id: 'cargo_east', x: -21.0, z: 0, neighbors: ['saloon_w', 'cargo_n', 'cargo_s', 'deck_port_mid'] },
  { id: 'cargo_n', x: -25.0, z: -8.0, neighbors: ['cargo_east'] },
  { id: 'cargo_s', x: -24.5, z: 9.0, neighbors: ['cargo_east'] },
  { id: 'galley_west', x: 21.0, z: 0, neighbors: ['saloon_e', 'galley_n', 'galley_s', 'deck_star_mid'] },
  { id: 'galley_n', x: 25.0, z: -8.0, neighbors: ['galley_west'] },
  { id: 'galley_s', x: 24.5, z: 10.5, neighbors: ['galley_west'] },
  { id: 'aft_spine', x: 0, z: 19.0, neighbors: ['saloon_s', 'ballroom_c'] },
  { id: 'ballroom_c', x: 0, z: 31.0, neighbors: ['aft_spine', 'obs_mid', 'boiler_mid', 'engine_entry'] },
  { id: 'obs_mid', x: -26.5, z: 31.0, neighbors: ['ballroom_c', 'deck_port_aft'] },
  { id: 'boiler_mid', x: 26.5, z: 31.0, neighbors: ['ballroom_c', 'deck_star_aft'] },
  { id: 'engine_entry', x: 0, z: 48.0, neighbors: ['ballroom_c'] },
  { id: 'deck_port_mid', x: -38.0, z: 0, neighbors: ['cargo_east', 'deck_port_aft', 'deck_port_bow'] },
  { id: 'deck_port_aft', x: -38.0, z: 31.0, neighbors: ['deck_port_mid', 'obs_mid'] },
  { id: 'deck_port_bow', x: -38.0, z: -42.0, neighbors: ['deck_port_mid', 'port_bow_walk', 'deck_port_corner'] },
  { id: 'port_bow_walk', x: -22.0, z: -42.0, neighbors: ['deck_port_bow', 'bridge_entry'] },
  { id: 'deck_port_corner', x: -38.0, z: -57.0, neighbors: ['deck_port_bow', 'deck_bow_c'] },
  { id: 'deck_bow_c', x: 0, z: -57.0, neighbors: ['deck_port_corner', 'deck_star_corner'] },
  { id: 'deck_star_corner', x: 38.0, z: -57.0, neighbors: ['deck_bow_c', 'deck_star_bow'] },
  { id: 'deck_star_bow', x: 38.0, z: -42.0, neighbors: ['deck_star_corner', 'star_bow_walk', 'deck_star_mid'] },
  { id: 'star_bow_walk', x: 22.0, z: -42.0, neighbors: ['deck_star_bow', 'bridge_entry'] },
  { id: 'deck_star_mid', x: 38.0, z: 0, neighbors: ['galley_west', 'deck_star_bow', 'deck_star_aft'] },
  { id: 'deck_star_aft', x: 38.0, z: 31.0, neighbors: ['deck_star_mid', 'boiler_mid'] },
];

const SOVEREIGN_MAP: MapDefinition = {
  id: 'sovereign',
  nameEn: 'S.S. Sovereign',
  nameUr: 'S.S. Sovereign (Shahi Jahaz)',
  subtitleEn: 'Massive 3-deck ocean liner with Ballroom, Observation & Promenade loops',
  subtitleUr: 'Bada 3-manzila shahi jahaz — Ballroom, Veranda aur khula promenade',
  badgeColor: '#d4a353',
  skyColor: 0x2c68a8,
  fogColor: 0x4b87c2,
  fogDensity: 0.0032,
  oceanColor: 0x0c7296,
  walkableZones: WALKABLE_ZONES,
  wallSegments: SHIP_WALL_SEGMENTS,
  furnitureColliders: FURNITURE_COLLIDERS,
  solidColliders: SOLID_COLLIDERS,
  banquetSeats: BANQUET_SEATS,
  saloonSpawns: SALOON_SPAWNS,
  emergencyBellPos: EMERGENCY_BELL_POS,
  tasks: DEFAULT_TASKS,
  vents: SHIP_VENTS,
  waypoints: BOT_WAYPOINTS,
  boundsClamp: { xMin: -40.5, xMax: 40.5, zMin: -60.0, zMax: 55.0 },
  sabotageFixPoints: {
    lights: [{ id: 'fix_lights', roomId: 'cargo', x: -25.0, z: -8.0, fixed: false }],
    comms: [{ id: 'fix_comms', roomId: 'comms', x: -29.5, z: -28.0, fixed: false }],
    engine: [
      { id: 'fix_eng1', roomId: 'engine', x: -7.5, z: 48.0, fixed: false },
      { id: 'fix_eng2', roomId: 'engine', x: 7.5, z: 48.0, fixed: false },
    ],
    hull: [
      { id: 'fix_hull1', roomId: 'boiler', x: 26.5, z: 30.5, fixed: false },
      { id: 'fix_hull2', roomId: 'observation', x: -27.0, z: 30.5, fixed: false },
    ],
    kraken: [
      { id: 'fix_kraken1', roomId: 'deck_bow', x: -16, z: -57.0, fixed: false },
      { id: 'fix_kraken2', roomId: 'deck_bow', x: 16, z: -57.0, fixed: false },
    ],
  },
  minimapViewBox: '-48 -68 96 132',
  minimapOutlinePath: 'M -41.5 -53 L 0 -64 L 41.5 -53 L 41.5 48 L 22 48 L 22 56 L -22 56 L -22 48 L -41.5 48 Z',
  minimapRooms: [
    { x: -14, y: -14, w: 28, h: 28 },
    { x: -12, y: -52, w: 24, h: 17 },
    { x: -35, y: -35, w: 14, h: 15 },
    { x: 21, y: -35, w: 14, h: 15 },
    { x: -35, y: -15, w: 18, h: 30 },
    { x: 17, y: -15, w: 18, h: 30 },
    { x: -18, y: 23, w: 36, h: 16 },
    { x: -35, y: 22, w: 17, h: 17 },
    { x: 18, y: 22, w: 17, h: 17 },
    { x: -22, y: 44, w: 44, h: 12 },
  ],
  deckRect: { width: 83, length: 112, centerZ: -5, bowTipZ: -66, bowLen: 20 },
  roofBoxes: [
    { x: 0, z: 0, w: 28.4, l: 28.4 },
    { x: 0, z: -43.5, w: 24.4, l: 17.4 },
    { x: -28, z: -27.5, w: 14.4, l: 15.4 },
    { x: 28, z: -27.5, w: 14.4, l: 15.4 },
    { x: -26, z: 0, w: 18.4, l: 30.4 },
    { x: 26, z: 0, w: 18.4, l: 30.4 },
    { x: 0, z: 31, w: 36.4, l: 16.4 },
    { x: -26.5, z: 30.5, w: 17.4, l: 17.4 },
    { x: 26.5, z: 30.5, w: 17.4, l: 17.4 },
    { x: 0, z: 50, w: 44.4, l: 12.4 },
  ],
  helmPos: { x: 0, z: -49.2 },
  boardingPath: { startX: -53, startZ: -42, endX: -37.5, endZ: -42, plankX1: -55, plankZ1: -42, plankX2: -41.5, plankZ2: -42 },
  lightingPoints: [
    { x: 0, z: 0, color: 0xffd28a },
    { x: 0, z: -44, color: 0xffe4b5 },
    { x: -28, z: -27.5, color: 0x38bdf8 },
    { x: 28, z: -27.5, color: 0xf1f5f9 },
    { x: -26, z: 0, color: 0xfbbf24 },
    { x: 26, z: 0, color: 0xfee2b3 },
    { x: 0, z: 31, color: 0xffd28a },
    { x: -26.5, z: 30.5, color: 0xa5f3fc },
    { x: 26.5, z: 30.5, color: 0xf97316 },
    { x: 0, z: 50, color: 0xff7b3b },
  ],
  deckLampPoints: [
    { x: -38, z: -54 }, { x: 38, z: -54 },
    { x: -38, z: -28 }, { x: 38, z: -28 },
    { x: -38, z: 0 }, { x: 38, z: 0 },
    { x: -38, z: 28 }, { x: 38, z: 28 },
    { x: -38, z: 45 }, { x: 38, z: 45 },
  ],
  engineZones: [
    { x: -13.5, z: 50, kind: 'piston' },
    { x: 13.5, z: 50, kind: 'piston' },
    { x: 0, z: 54.5, kind: 'reactor' },
  ],
  tileRects: [
    { x: 28, z: -27.5, w: 14, l: 15, color: 0x94a3b8 },
    { x: 0, z: 31, w: 36, l: 16, color: 0xc29356 },
  ],
  propSpots: {
    crates: [
      { x: -30.5, z: 10.5, w: 3.6, h: 2.2, d: 3.6 },
      { x: -31.0, z: -11.0, w: 2.8, h: 1.8, d: 2.8 },
    ],
    medBeds: [
      { x: 31.0, z: -32.2 },
      { x: 31.0, z: -23.5 },
    ],
    radioDesks: [{ x: -30.2, z: -32.2 }],
    galleyCounters: [{ x: 29.8, z: 9.0 }],
  },
};

// ============================================================================
// MAP 2: LEVIATHAN ABYSS — Deep-Sea Twin-Spine Submarine (~46m x 146m)
// Triple Parallel Pressure Lanes + Torpedo Bow + Cryo + Airlock + Reactor Core
// NO outer open decks — distinct submarine tunnel warfare!
// ============================================================================
const SUB_WALKABLE: ZoneBox[] = [
  { id: 'saloon', nameEn: 'Command Mess Hall', nameUr: 'Markazi Submarine Hall', xMin: -12.5, xMax: 12.5, zMin: -14, zMax: 14, indoor: true },
  { id: 'corridor', nameEn: 'Port Pressure Spine', nameUr: 'Bayen Pressure Tunnel', xMin: -22.5, xMax: -15.5, zMin: -50, zMax: 54.5, indoor: true },
  { id: 'corridor', nameEn: 'Starboard Pressure Spine', nameUr: 'Dayen Pressure Tunnel', xMin: 15.5, xMax: 22.5, zMin: -50, zMax: 54.5, indoor: true },
  { id: 'corridor', nameEn: 'Forward Central Spine', nameUr: 'Agli Markazi Tunnel', xMin: -3.6, xMax: 3.6, zMin: -42.5, zMax: -13.2, indoor: true },
  { id: 'corridor', nameEn: 'Forward Spine Junction', nameUr: 'Agla Cross Tunnel', xMin: -22.5, xMax: 22.5, zMin: -42.5, zMax: -35.5, indoor: true },
  { id: 'bridge', nameEn: 'Sonar & Dive Bridge', nameUr: 'Sonar & Dive Control', xMin: -11.5, xMax: 11.5, zMin: -56, zMax: -42, indoor: true },
  { id: 'torpedo', nameEn: 'Bow Torpedo Bay', nameUr: 'Torpedo Kamra', xMin: -9, xMax: 9, zMin: -72, zMax: -55.2, indoor: true },
  { id: 'cryo', nameEn: 'Cryo Specimen Vault', nameUr: 'Cryo Lab', xMin: -14.8, xMax: -4.4, zMin: -34.5, zMax: -15.5, indoor: true },
  { id: 'medbay', nameEn: 'Hyperbaric Clinic', nameUr: 'Decompression Clinic', xMin: 4.4, xMax: 14.8, zMin: -34.5, zMax: -15.5, indoor: true },
  // Doors linking Cryo/Medbay to Spines & Center
  { id: 'corridor', nameEn: 'Port Upper Hatch', nameUr: 'Bayen Hatch', xMin: -16.2, xMax: -14.0, zMin: -28, zMax: -22, indoor: true },
  { id: 'corridor', nameEn: 'Cryo Inner Hatch', nameUr: 'Cryo Hatch', xMin: -5.0, xMax: -3.0, zMin: -28, zMax: -22, indoor: true },
  { id: 'corridor', nameEn: 'Starboard Upper Hatch', nameUr: 'Dayen Hatch', xMin: 14.0, xMax: 16.2, zMin: -28, zMax: -22, indoor: true },
  { id: 'corridor', nameEn: 'Clinic Inner Hatch', nameUr: 'Clinic Hatch', xMin: 3.0, xMax: 5.0, zMin: -28, zMax: -22, indoor: true },
  // Mid Doors from Saloon to Port/Starboard Spines
  { id: 'corridor', nameEn: 'Port Mess Hatch', nameUr: 'Bayen Hatch', xMin: -16.2, xMax: -12.0, zMin: -3.6, zMax: 3.6, indoor: true },
  { id: 'corridor', nameEn: 'Starboard Mess Hatch', nameUr: 'Dayen Hatch', xMin: 12.0, xMax: 16.2, zMin: -3.6, zMax: 3.6, indoor: true },
  // Aft Spine + 4 Aft Pods + Aft Cross + Nuclear Core
  { id: 'corridor', nameEn: 'Aft Central Spine', nameUr: 'Pichli Markazi Tunnel', xMin: -3.6, xMax: 3.6, zMin: 13.2, zMax: 55, indoor: true },
  { id: 'airlock', nameEn: 'Deep-Dive Airlock', nameUr: 'Deep Dive Airlock', xMin: -14.8, xMax: -4.4, zMin: 15.5, zMax: 33.5, indoor: true },
  { id: 'comms', nameEn: 'Hydrophone Array', nameUr: 'Hydrophone Room', xMin: 4.4, xMax: 14.8, zMin: 15.5, zMax: 33.5, indoor: true },
  { id: 'corridor', nameEn: 'Airlock Outer Hatch', nameUr: 'Hatch', xMin: -16.2, xMax: -14.0, zMin: 21.5, zMax: 27.5, indoor: true },
  { id: 'corridor', nameEn: 'Airlock Inner Hatch', nameUr: 'Hatch', xMin: -5.0, xMax: -3.0, zMin: 21.5, zMax: 27.5, indoor: true },
  { id: 'corridor', nameEn: 'Comms Outer Hatch', nameUr: 'Hatch', xMin: 14.0, xMax: 16.2, zMin: 21.5, zMax: 27.5, indoor: true },
  { id: 'corridor', nameEn: 'Comms Inner Hatch', nameUr: 'Hatch', xMin: 3.0, xMax: 5.0, zMin: 21.5, zMax: 27.5, indoor: true },
  { id: 'cargo', nameEn: 'Ballast & Munitions', nameUr: 'Ballast Godam', xMin: -14.8, xMax: -4.4, zMin: 35.5, zMax: 48.5, indoor: true },
  { id: 'galley', nameEn: 'Submarine Mess Galley', nameUr: 'Submarine Kitchen', xMin: 4.4, xMax: 14.8, zMin: 35.5, zMax: 48.5, indoor: true },
  { id: 'corridor', nameEn: 'Ballast Outer Hatch', nameUr: 'Hatch', xMin: -16.2, xMax: -14.0, zMin: 39, zMax: 45, indoor: true },
  { id: 'corridor', nameEn: 'Ballast Inner Hatch', nameUr: 'Hatch', xMin: -5.0, xMax: -3.0, zMin: 39, zMax: 45, indoor: true },
  { id: 'corridor', nameEn: 'Galley Outer Hatch', nameUr: 'Hatch', xMin: 14.0, xMax: 16.2, zMin: 39, zMax: 45, indoor: true },
  { id: 'corridor', nameEn: 'Galley Inner Hatch', nameUr: 'Hatch', xMin: 3.0, xMax: 5.0, zMin: 39, zMax: 45, indoor: true },
  { id: 'corridor', nameEn: 'Aft Spine Junction', nameUr: 'Pichla Cross Tunnel', xMin: -22.5, xMax: 22.5, zMin: 49, zMax: 55, indoor: true },
  { id: 'engine', nameEn: 'Abyssal Nuclear Core', nameUr: 'Nuclear Reactor Bay', xMin: -15, xMax: 15, zMin: 54.2, zMax: 70, indoor: true },
];

const SUB_WALLS: WallSegment[] = [
  // Saloon
  { x1: -12.5, z1: -14, x2: -3.6, z2: -14, style: 'steel' },
  { x1: 3.6, z1: -14, x2: 12.5, z2: -14, style: 'steel' },
  { x1: -12.5, z1: 14, x2: -3.6, z2: 14, style: 'steel' },
  { x1: 3.6, z1: 14, x2: 12.5, z2: 14, style: 'steel' },
  { x1: -12.5, z1: -14, x2: -12.5, z2: -3.6, style: 'steel' },
  { x1: -12.5, z1: 3.6, x2: -12.5, z2: 14, style: 'steel' },
  { x1: 12.5, z1: -14, x2: 12.5, z2: -3.6, style: 'steel' },
  { x1: 12.5, z1: 3.6, x2: 12.5, z2: 14, style: 'steel' },
  // Outer Submarine Pressure Hull Walls (Port -22.5, Starboard +22.5)
  { x1: -22.5, z1: -42.5, x2: -22.5, z2: 55, style: 'steel' },
  { x1: 22.5, z1: -42.5, x2: 22.5, z2: 55, style: 'steel' },
  // Inner Wall of Port Spine (x = -15.5) with doors at [-28,-22], [-3.6,3.6], [21.5,27.5], [39,45]
  { x1: -15.5, z1: -35.5, x2: -15.5, z2: -28, style: 'steel' },
  { x1: -15.5, z1: -22, x2: -15.5, z2: -3.6, style: 'steel' },
  { x1: -15.5, z1: 3.6, x2: -15.5, z2: 21.5, style: 'steel' },
  { x1: -15.5, z1: 27.5, x2: -15.5, z2: 39, style: 'steel' },
  { x1: -15.5, z1: 45, x2: -15.5, z2: 49, style: 'steel' },
  // Inner Wall of Starboard Spine (x = 15.5)
  { x1: 15.5, z1: -35.5, x2: 15.5, z2: -28, style: 'steel' },
  { x1: 15.5, z1: -22, x2: 15.5, z2: -3.6, style: 'steel' },
  { x1: 15.5, z1: 3.6, x2: 15.5, z2: 21.5, style: 'steel' },
  { x1: 15.5, z1: 27.5, x2: 15.5, z2: 39, style: 'steel' },
  { x1: 15.5, z1: 45, x2: 15.5, z2: 49, style: 'steel' },
  // Mid Saloon Hatch connector walls
  { x1: -15.5, z1: -3.6, x2: -12.5, z2: -3.6, style: 'steel' },
  { x1: -15.5, z1: 3.6, x2: -12.5, z2: 3.6, style: 'steel' },
  { x1: 12.5, z1: -3.6, x2: 15.5, z2: -3.6, style: 'steel' },
  { x1: 12.5, z1: 3.6, x2: 15.5, z2: 3.6, style: 'steel' },
  // Cryo Pod (NW) & Hyperbaric Clinic (NE)
  { x1: -14.8, z1: -34.5, x2: -4.4, z2: -34.5, style: 'steel' },
  { x1: -14.8, z1: -15.5, x2: -4.4, z2: -15.5, style: 'steel' },
  { x1: -4.4, z1: -34.5, x2: -4.4, z2: -28, style: 'steel' },
  { x1: -4.4, z1: -22, x2: -4.4, z2: -15.5, style: 'steel' },
  { x1: 4.4, z1: -34.5, x2: 14.8, z2: -34.5, style: 'cream' },
  { x1: 4.4, z1: -15.5, x2: 14.8, z2: -15.5, style: 'cream' },
  { x1: 4.4, z1: -34.5, x2: 4.4, z2: -28, style: 'cream' },
  { x1: 4.4, z1: -22, x2: 4.4, z2: -15.5, style: 'cream' },
  // Forward Cross Junction + Sonar Bridge + Torpedo Bow
  { x1: -22.5, z1: -42.5, x2: -11.5, z2: -42.5, style: 'steel' },
  { x1: 11.5, z1: -42.5, x2: 22.5, z2: -42.5, style: 'steel' },
  { x1: -11.5, z1: -42, x2: -3.6, z2: -42, style: 'steel' },
  { x1: 3.6, z1: -42, x2: 11.5, z2: -42, style: 'steel' },
  { x1: -11.5, z1: -56, x2: -11.5, z2: -42, style: 'steel' },
  { x1: 11.5, z1: -56, x2: 11.5, z2: -42, style: 'steel' },
  { x1: -11.5, z1: -56, x2: -3.6, z2: -56, style: 'steel' },
  { x1: 3.6, z1: -56, x2: 11.5, z2: -56, style: 'steel' },
  { x1: -9, z1: -72, x2: -9, z2: -56, style: 'steel' },
  { x1: 9, z1: -72, x2: 9, z2: -56, style: 'steel' },
  { x1: -9, z1: -72, x2: 9, z2: -72, style: 'steel' },
  // Lower Pods: Airlock (SW), Hydrophone Comms (SE), Ballast (SW2), Galley (SE2)
  { x1: -14.8, z1: 15.5, x2: -4.4, z2: 15.5, style: 'steel' },
  { x1: -14.8, z1: 33.5, x2: -4.4, z2: 33.5, style: 'steel' },
  { x1: -4.4, z1: 15.5, x2: -4.4, z2: 21.5, style: 'steel' },
  { x1: -4.4, z1: 27.5, x2: -4.4, z2: 33.5, style: 'steel' },
  { x1: 4.4, z1: 15.5, x2: 14.8, z2: 15.5, style: 'steel' },
  { x1: 4.4, z1: 33.5, x2: 14.8, z2: 33.5, style: 'steel' },
  { x1: 4.4, z1: 15.5, x2: 4.4, z2: 21.5, style: 'steel' },
  { x1: 4.4, z1: 27.5, x2: 4.4, z2: 33.5, style: 'steel' },
  { x1: -14.8, z1: 35.5, x2: -4.4, z2: 35.5, style: 'steel' },
  { x1: -14.8, z1: 48.5, x2: -4.4, z2: 48.5, style: 'steel' },
  { x1: -4.4, z1: 35.5, x2: -4.4, z2: 39, style: 'steel' },
  { x1: -4.4, z1: 45, x2: -4.4, z2: 48.5, style: 'steel' },
  { x1: 4.4, z1: 35.5, x2: 14.8, z2: 35.5, style: 'cream' },
  { x1: 4.4, z1: 48.5, x2: 14.8, z2: 48.5, style: 'cream' },
  { x1: 4.4, z1: 35.5, x2: 4.4, z2: 39, style: 'cream' },
  { x1: 4.4, z1: 45, x2: 4.4, z2: 48.5, style: 'cream' },
  // Aft Cross & Abyssal Nuclear Core
  { x1: -22.5, z1: 55, x2: -15, z2: 55, style: 'steel' },
  { x1: 15, z1: 55, x2: 22.5, z2: 55, style: 'steel' },
  { x1: -15, z1: 54.5, x2: -3.6, z2: 54.5, style: 'steel' },
  { x1: 3.6, z1: 54.5, x2: 15, z2: 54.5, style: 'steel' },
  { x1: -15, z1: 54.5, x2: -15, z2: 70, style: 'steel' },
  { x1: 15, z1: 54.5, x2: 15, z2: 70, style: 'steel' },
  { x1: -15, z1: 70, x2: 15, z2: 70, style: 'steel' },
];

const SUB_FURNITURE: ObstacleBox[] = [
  ...SHARED_BANQUET_COLLIDERS,
  { xMin: -2.0, xMax: 2.0, zMin: -70.6, zMax: -68.6 }, // Torpedo guidance console
  { xMin: -2.8, xMax: 2.8, zMin: 60.0, zMax: 64.4 }, // Glowing Nuclear Reactor Core
  { xMin: 11.2, xMax: 14.2, zMin: -33.6, zMax: -31.6 }, // Clinic Med Bed
  { xMin: 11.0, xMax: 14.0, zMin: 16.5, zMax: 18.6 }, // Hydrophone desk
  { xMin: -13.8, xMax: -10.8, zMin: 44.5, zMax: 47.5 }, // Ballast crates
  { xMin: 10.6, xMax: 13.8, zMin: 36.4, zMax: 38.6 }, // Galley counter
];

const SUBMERSIBLE_MAP: MapDefinition = {
  id: 'submersible',
  nameEn: 'Leviathan Abyss',
  nameUr: 'Leviathan Submarine',
  subtitleEn: 'Huge 145m twin-spine pressure submarine with Torpedo Bow & Nuclear Core',
  subtitleUr: '145m lambi dual-tunnel submarine, Torpedo Bow aur Nuclear Reactor Core',
  badgeColor: '#06b6d4',
  skyColor: 0x06385e,
  fogColor: 0x084875,
  fogDensity: 0.0046,
  oceanColor: 0x0b5882,
  walkableZones: SUB_WALKABLE,
  wallSegments: SUB_WALLS,
  furnitureColliders: SUB_FURNITURE,
  solidColliders: [...buildWallColliders(SUB_WALLS), ...SUB_FURNITURE],
  banquetSeats: BANQUET_SEATS,
  saloonSpawns: SALOON_SPAWNS,
  emergencyBellPos: EMERGENCY_BELL_POS,
  tasks: [
    { id: 'task_helm', roomId: 'bridge', type: 'helm', labelEn: 'Aim Depth Dive Planes', labelUr: 'Submarine Depth Set Karein', x: 0, z: -50.0, completed: false },
    { id: 'task_bridge_radar', roomId: 'bridge', type: 'radar', labelEn: 'Track Abyssal Sonar Contacts', labelUr: 'Sonar Targets Track Karein', x: 7.2, z: -48.0, completed: false },
    { id: 'task_torpedo_valves', roomId: 'torpedo', type: 'valves', labelEn: 'Flood Bow Torpedo Tubes', labelUr: 'Torpedo Tubes Flood Karein', x: -4.8, z: -63.0, completed: false },
    { id: 'task_torpedo_wires', roomId: 'torpedo', type: 'wires', labelEn: 'Arm Torpedo Guidance Bus', labelUr: 'Torpedo Wiring Jodein', x: 5.0, z: -63.0, completed: false },
    { id: 'task_cryo_manifest', roomId: 'cryo', type: 'manifest', labelEn: 'Log Cryo Specimen Pods', labelUr: 'Cryo Tanks Check Karein', x: -9.5, z: -29.5, completed: false },
    { id: 'task_cryo_valves', roomId: 'cryo', type: 'valves', labelEn: 'Stabilize Liquid Nitrogen Lines', labelUr: 'Thandi Gas Valves Set Karein', x: -9.5, z: -20.5, completed: false },
    { id: 'task_medscan', roomId: 'medbay', type: 'medscan', labelEn: 'Check Oxygen Decompression', labelUr: 'Oxygen Level Scan Karein', x: 9.2, z: -26.5, completed: false },
    { id: 'task_med_manifest', roomId: 'medbay', type: 'manifest', labelEn: 'Verify Rebreather Cartridges', labelUr: 'Oxygen Cylinders Ginein', x: 9.2, z: -19.5, completed: false },
    { id: 'task_airlock_valves', roomId: 'airlock', type: 'valves', labelEn: 'Equalize Dive Airlock Seals', labelUr: 'Airlock Pressure Barabar Karein', x: -9.5, z: 24.5, completed: false },
    { id: 'task_airlock_wires', roomId: 'airlock', type: 'wires', labelEn: 'Reset Outer Hatch Interlock', labelUr: 'Airlock Ki Taarein Jodein', x: -9.5, z: 18.5, completed: false },
    { id: 'task_radar', roomId: 'comms', type: 'radar', labelEn: 'Ping Deep-Sea Hydrophone', labelUr: 'Hydrophone Signal Check Karein', x: 9.5, z: 24.5, completed: false },
    { id: 'task_comms_wires', roomId: 'comms', type: 'wires', labelEn: 'Tune Abyssal Acoustic Relay', labelUr: 'Acoustic Relay Jodein', x: 9.5, z: 29.5, completed: false },
    { id: 'task_manifest', roomId: 'cargo', type: 'manifest', labelEn: 'Inspect Ballast Trim Weights', labelUr: 'Ballast Wazan Check Karein', x: -9.5, z: 40.5, completed: false },
    { id: 'task_wires', roomId: 'galley', type: 'wires', labelEn: 'Fix Submarine Mess Induction', labelUr: 'Submarine Kitchen Bijli Theek Karein', x: 9.2, z: 43.0, completed: false },
    { id: 'task_valves', roomId: 'engine', type: 'valves', labelEn: 'Cool Abyssal Reactor Valves', labelUr: 'Reactor Valves Thanda Karein', x: -7.5, z: 62.0, completed: false },
    { id: 'task_fuel', roomId: 'engine', type: 'fuel', labelEn: 'Refuel Abyssal Turbine Reserve', labelUr: 'Submarine Tank mein Fuel Dalein', x: 7.5, z: 62.0, completed: false },
    { id: 'task_artifact', roomId: 'torpedo', type: 'artifact', labelEn: 'Claim Abyssal Relic (2x Coins)', labelUr: 'Gehra Relic Uthayein (2x Coins)', x: 0, z: -65.0, completed: false, isCursedArtifact: true },
  ],
  vents: [
    { id: 'vent_torpedo', roomId: 'torpedo', x: 0, z: -59.5, linksTo: ['vent_cryo', 'vent_medbay'] },
    { id: 'vent_cryo', roomId: 'cryo', x: -9.5, z: -25.0, linksTo: ['vent_torpedo', 'vent_airlock'] },
    { id: 'vent_medbay', roomId: 'medbay', x: 9.5, z: -25.0, linksTo: ['vent_torpedo', 'vent_comms'] },
    { id: 'vent_airlock', roomId: 'airlock', x: -9.5, z: 29.0, linksTo: ['vent_cryo', 'vent_engine'] },
    { id: 'vent_comms', roomId: 'comms', x: 9.5, z: 20.0, linksTo: ['vent_medbay', 'vent_engine'] },
    { id: 'vent_engine', roomId: 'engine', x: 0, z: 57.5, linksTo: ['vent_airlock', 'vent_comms'] },
  ],
  waypoints: [
    { id: 'saloon_n', x: 0, z: -10.5, neighbors: ['saloon_w', 'saloon_e', 'c_fwd_cross'] },
    { id: 'saloon_s', x: 0, z: 10.5, neighbors: ['saloon_w', 'saloon_e', 'c_aft_1'] },
    { id: 'saloon_w', x: -8.0, z: 0, neighbors: ['saloon_n', 'saloon_s', 'p_mid'] },
    { id: 'saloon_e', x: 8.0, z: 0, neighbors: ['saloon_n', 'saloon_s', 's_mid'] },
    // Port Spine (x = -19)
    { id: 'p_top', x: -19.0, z: -39.0, neighbors: ['p_cryo', 'c_fwd_cross'] },
    { id: 'p_cryo', x: -19.0, z: -25.0, neighbors: ['p_top', 'p_mid', 'cryo_c'] },
    { id: 'p_mid', x: -19.0, z: 0, neighbors: ['p_cryo', 'p_airlock', 'saloon_w'] },
    { id: 'p_airlock', x: -19.0, z: 24.5, neighbors: ['p_mid', 'p_cargo', 'airlock_c'] },
    { id: 'p_cargo', x: -19.0, z: 42.0, neighbors: ['p_airlock', 'p_bot', 'cargo_c'] },
    { id: 'p_bot', x: -19.0, z: 52.0, neighbors: ['p_cargo', 'c_aft_cross'] },
    // Starboard Spine (x = +19)
    { id: 's_top', x: 19.0, z: -39.0, neighbors: ['s_med', 'c_fwd_cross'] },
    { id: 's_med', x: 19.0, z: -25.0, neighbors: ['s_top', 's_mid', 'med_c'] },
    { id: 's_mid', x: 19.0, z: 0, neighbors: ['s_med', 's_comms', 'saloon_e'] },
    { id: 's_comms', x: 19.0, z: 24.5, neighbors: ['s_mid', 's_galley', 'comms_c'] },
    { id: 's_galley', x: 19.0, z: 42.0, neighbors: ['s_comms', 's_bot', 'galley_c'] },
    { id: 's_bot', x: 19.0, z: 52.0, neighbors: ['s_galley', 'c_aft_cross'] },
    // Center Spine & Pods
    { id: 'c_fwd_cross', x: 0, z: -39.0, neighbors: ['saloon_n', 'p_top', 's_top', 'bridge_c'] },
    { id: 'bridge_c', x: 0, z: -49.0, neighbors: ['c_fwd_cross', 'torpedo_c'] },
    { id: 'torpedo_c', x: 0, z: -63.0, neighbors: ['bridge_c'] },
    { id: 'cryo_c', x: -9.5, z: -25.0, neighbors: ['p_cryo'] },
    { id: 'med_c', x: 9.5, z: -25.0, neighbors: ['s_med'] },
    { id: 'c_aft_1', x: 0, z: 24.5, neighbors: ['saloon_s', 'c_aft_2', 'airlock_c', 'comms_c'] },
    { id: 'airlock_c', x: -9.5, z: 24.5, neighbors: ['p_airlock', 'c_aft_1'] },
    { id: 'comms_c', x: 9.5, z: 24.5, neighbors: ['s_comms', 'c_aft_1'] },
    { id: 'c_aft_2', x: 0, z: 42.0, neighbors: ['c_aft_1', 'c_aft_cross', 'cargo_c', 'galley_c'] },
    { id: 'cargo_c', x: -9.5, z: 42.0, neighbors: ['p_cargo', 'c_aft_2'] },
    { id: 'galley_c', x: 9.5, z: 42.0, neighbors: ['s_galley', 'c_aft_2'] },
    { id: 'c_aft_cross', x: 0, z: 52.0, neighbors: ['c_aft_2', 'p_bot', 's_bot', 'reactor_n'] },
    { id: 'reactor_n', x: 0, z: 57.5, neighbors: ['c_aft_cross', 'reactor_w', 'reactor_e'] },
    { id: 'reactor_w', x: -7.5, z: 62.0, neighbors: ['reactor_n'] },
    { id: 'reactor_e', x: 7.5, z: 62.0, neighbors: ['reactor_n'] },
  ],
  boundsClamp: { xMin: -21.8, xMax: 21.8, zMin: -71.2, zMax: 69.2 },
  sabotageFixPoints: {
    lights: [{ id: 'fix_lights', roomId: 'cargo', x: -9.5, z: 40.5, fixed: false }],
    comms: [{ id: 'fix_comms', roomId: 'comms', x: 9.5, z: 24.5, fixed: false }],
    engine: [
      { id: 'fix_eng1', roomId: 'engine', x: -7.5, z: 62.0, fixed: false },
      { id: 'fix_eng2', roomId: 'engine', x: 7.5, z: 62.0, fixed: false },
    ],
    hull: [
      { id: 'fix_hull1', roomId: 'airlock', x: -9.5, z: 24.5, fixed: false },
      { id: 'fix_hull2', roomId: 'torpedo', x: 0, z: -63.0, fixed: false },
    ],
    kraken: [
      { id: 'fix_kraken1', roomId: 'bridge', x: -6.5, z: -49.0, fixed: false },
      { id: 'fix_kraken2', roomId: 'bridge', x: 6.5, z: -49.0, fixed: false },
    ],
  },
  minimapViewBox: '-30 -78 60 154',
  minimapOutlinePath: 'M -10 -72 Q 0 -80 10 -72 L 22.5 -43 L 22.5 55 L 15 70 L -15 70 L -22.5 55 L -22.5 -43 Z',
  minimapRooms: [
    { x: -12.5, y: -14, w: 25, h: 28 },
    { x: -9, y: -72, w: 18, h: 16 },
    { x: -11.5, y: -56, w: 23, h: 14 },
    { x: -14.8, y: -34.5, w: 10.4, h: 19 },
    { x: 4.4, y: -34.5, w: 10.4, h: 19 },
    { x: -14.8, y: 15.5, w: 10.4, h: 18 },
    { x: 4.4, y: 15.5, w: 10.4, h: 18 },
    { x: -14.8, y: 35.5, w: 10.4, h: 13 },
    { x: 4.4, y: 35.5, w: 10.4, h: 13 },
    { x: -15, y: 54.5, w: 30, h: 15.5 },
  ],
  deckRect: { width: 45, length: 144, centerZ: -1, bowTipZ: -84, bowLen: 22 },
  roofBoxes: [
    { x: 0, z: 0, w: 25.4, l: 28.4 },
    { x: -19, z: 2.5, w: 7.4, l: 104 },
    { x: 19, z: 2.5, w: 7.4, l: 104 },
    { x: 0, z: -64, w: 18.4, l: 16.4 },
    { x: 0, z: -49, w: 23.4, l: 14.4 },
    { x: -9.6, z: -25, w: 10.8, l: 19.4 },
    { x: 9.6, z: -25, w: 10.8, l: 19.4 },
    { x: -9.6, z: 24.5, w: 10.8, l: 18.4 },
    { x: 9.6, z: 24.5, w: 10.8, l: 18.4 },
    { x: -9.6, z: 42, w: 10.8, l: 13.4 },
    { x: 9.6, z: 42, w: 10.8, l: 13.4 },
    { x: 0, z: 62.2, w: 30.4, l: 16 },
  ],
  helmPos: { x: 0, z: -53.5 },
  boardingPath: { startX: -33, startZ: -40, endX: -19, endZ: -40, plankX1: -34, plankZ1: -40, plankX2: -22.5, plankZ2: -40 },
  lightingPoints: [
    { x: 0, z: 0, color: 0x38bdf8 },
    { x: 0, z: -64, color: 0xf43f5e },
    { x: 0, z: -49, color: 0x38bdf8 },
    { x: -9.5, z: -25, color: 0x67e8f9 },
    { x: 9.5, z: -25, color: 0xe2e8f0 },
    { x: -9.5, z: 24.5, color: 0x22d3ee },
    { x: 9.5, z: 24.5, color: 0x38bdf8 },
    { x: -9.5, z: 42, color: 0xfbbf24 },
    { x: 9.5, z: 42, color: 0xfde68a },
    { x: 0, z: 62, color: 0x22d3ee },
    { x: -19, z: 0, color: 0x0ea5e9 },
    { x: 19, z: 0, color: 0x0ea5e9 },
  ],
  deckLampPoints: [],
  engineZones: [{ x: 0, z: 62.2, kind: 'reactor' }],
  tileRects: [
    { x: 9.6, z: -25, w: 10.4, l: 19, color: 0x94a3b8 },
    { x: -9.6, z: -25, w: 10.4, l: 19, color: 0x0ea5e9 },
  ],
  propSpots: {
    crates: [{ x: -12.3, z: 46.0, w: 2.6, h: 2.0, d: 2.6 }],
    medBeds: [{ x: 12.7, z: -32.6 }],
    radioDesks: [{ x: 12.5, z: 17.5 }],
    galleyCounters: [{ x: 12.2, z: 37.5 }],
  },
};

// ============================================================================
// MAP 3: BLACK KRAKEN GALLEON — 3-Mast Pirate Warship (~78m x 126m)
// Open Forward War Plaza + Twin 36m Broadside Gun Decks + Brig + Quarterdeck + Tavern
// ============================================================================
const GALLEON_WALKABLE: ZoneBox[] = [
  { id: 'saloon', nameEn: 'Corsair Grand Deck', nameUr: 'Qazzaq Markazi Deck', xMin: -14, xMax: 14, zMin: -14, zMax: 14, indoor: false },
  { id: 'corridor', nameEn: 'Main Mast War Plaza', nameUr: 'Bada Mast Plaza', xMin: -14, xMax: 14, zMin: -39.5, zMax: -13.2, indoor: false },
  { id: 'bridge', nameEn: 'Forecastle Oak Helm', nameUr: 'Agla Helm Deck', xMin: -12, xMax: 12, zMin: -54, zMax: -39, indoor: true },
  { id: 'comms', nameEn: 'Cartographer Chartroom', nameUr: 'Naqsha Cabin', xMin: -32.5, xMax: -16, zMin: -39, zMax: -20, indoor: true },
  { id: 'medbay', nameEn: 'Ship Apothecary', nameUr: 'Hakeem Khana', xMin: 16, xMax: 32.5, zMin: -39, zMax: -20, indoor: true },
  { id: 'corridor', nameEn: 'Chartroom Arch', nameUr: 'Naqsha Darwaza', xMin: -16.8, xMax: -13.5, zMin: -33, zMax: -26, indoor: false },
  { id: 'corridor', nameEn: 'Apothecary Arch', nameUr: 'Hakeem Darwaza', xMin: 13.5, xMax: 16.8, zMin: -33, zMax: -26, indoor: false },
  { id: 'cargo', nameEn: 'Port Broadside Gun Deck', nameUr: 'Bayen Topon ka Deck', xMin: -32.5, xMax: -16, zMin: -18, zMax: 18, indoor: true },
  { id: 'galley', nameEn: 'Starboard Rum & Ammo', nameUr: 'Dayen Kitchen & Barood', xMin: 16, xMax: 32.5, zMin: -18, zMax: 18, indoor: true },
  { id: 'corridor', nameEn: 'Port Broadside Arch', nameUr: 'Bayen Darwaza', xMin: -16.8, xMax: -13.5, zMin: -3.5, zMax: 3.5, indoor: true },
  { id: 'corridor', nameEn: 'Starboard Broadside Arch', nameUr: 'Dayen Darwaza', xMin: 13.5, xMax: 16.8, zMin: -3.5, zMax: 3.5, indoor: true },
  { id: 'corridor', nameEn: 'Stern Stairway', nameUr: 'Pichli Seedhiyan', xMin: -4.2, xMax: 4.2, zMin: 13.2, zMax: 23, indoor: false },
  { id: 'quarterdeck', nameEn: 'Raised Quarterdeck', nameUr: 'Bala Quarterdeck', xMin: -16, xMax: 16, zMin: 22, zMax: 40, indoor: false },
  { id: 'brig', nameEn: 'Iron Prison Brig', nameUr: 'Qaid Khana (Brig)', xMin: -32.5, xMax: -18, zMin: 21, zMax: 40, indoor: true },
  { id: 'tavern', nameEn: 'Corsair Rum Tavern', nameUr: 'Sharab Khana', xMin: 18, xMax: 32.5, zMin: 21, zMax: 40, indoor: true },
  { id: 'corridor', nameEn: 'Brig Gate', nameUr: 'Brig Darwaza', xMin: -18.8, xMax: -15.2, zMin: 28, zMax: 34, indoor: true },
  { id: 'corridor', nameEn: 'Tavern Gate', nameUr: 'Tavern Darwaza', xMin: 15.2, xMax: 18.8, zMin: 28, zMax: 34, indoor: true },
  { id: 'corridor', nameEn: 'Powder Corridor', nameUr: 'Barood Tunnel', xMin: -4.2, xMax: 4.2, zMin: 39.2, zMax: 43, indoor: true },
  { id: 'engine', nameEn: 'Powder & Cannon Hold', nameUr: 'Barood Khana', xMin: -18, xMax: 18, zMin: 42, zMax: 58, indoor: true },
  // Gunwale Rims & Bow Loops
  { id: 'deck_port', nameEn: 'Port Gunwale Rim', nameUr: 'Bayen Khula Deck', xMin: -39, xMax: -31.8, zMin: -54, zMax: 46, indoor: false },
  { id: 'deck_starboard', nameEn: 'Starboard Gunwale Rim', nameUr: 'Dayen Khula Deck', xMin: 31.8, xMax: 39, zMin: -54, zMax: 46, indoor: false },
  { id: 'deck_bow', nameEn: 'Bowsprit Prow', nameUr: 'Samandari Prow', xMin: -39, xMax: 39, zMin: -61, zMax: -52.5, indoor: false },
  { id: 'corridor', nameEn: 'Port Helm Walk', nameUr: 'Bayen Rasta', xMin: -33, xMax: -11.2, zMin: -48, zMax: -42, indoor: false },
  { id: 'corridor', nameEn: 'Starboard Helm Walk', nameUr: 'Dayen Rasta', xMin: 11.2, xMax: 33, zMin: -48, zMax: -42, indoor: false },
];

const GALLEON_WALLS: WallSegment[] = [
  // Central Saloon (open top but timber bulkhead framing)
  { x1: -14, z1: -14, x2: -14, z2: -3.5, style: 'mahogany' },
  { x1: -14, z1: 3.5, x2: -14, z2: 14, style: 'mahogany' },
  { x1: 14, z1: -14, x2: 14, z2: -3.5, style: 'mahogany' },
  { x1: 14, z1: 3.5, x2: 14, z2: 14, style: 'mahogany' },
  { x1: -14, z1: 14, x2: -4.2, z2: 14, style: 'mahogany' },
  { x1: 4.2, z1: 14, x2: 14, z2: 14, style: 'mahogany' },
  // Chartroom (NW)
  { x1: -32.5, z1: -39, x2: -16, z2: -39, style: 'mahogany' },
  { x1: -32.5, z1: -20, x2: -16, z2: -20, style: 'mahogany' },
  { x1: -32.5, z1: -39, x2: -32.5, z2: -20, style: 'mahogany' },
  { x1: -16, z1: -39, x2: -16, z2: -33, style: 'mahogany' },
  { x1: -16, z1: -26, x2: -16, z2: -20, style: 'mahogany' },
  // Apothecary (NE)
  { x1: 16, z1: -39, x2: 32.5, z2: -39, style: 'cream' },
  { x1: 16, z1: -20, x2: 32.5, z2: -20, style: 'cream' },
  { x1: 32.5, z1: -39, x2: 32.5, z2: -20, style: 'cream' },
  { x1: 16, z1: -39, x2: 16, z2: -33, style: 'cream' },
  { x1: 16, z1: -26, x2: 16, z2: -20, style: 'cream' },
  // Port Broadside Gun Deck (W)
  { x1: -32.5, z1: -18, x2: -16, z2: -18, style: 'mahogany' },
  { x1: -32.5, z1: 18, x2: -16, z2: 18, style: 'mahogany' },
  { x1: -32.5, z1: -18, x2: -32.5, z2: -3.5, style: 'mahogany' },
  { x1: -32.5, z1: 3.5, x2: -32.5, z2: 18, style: 'mahogany' },
  { x1: -16, z1: -18, x2: -16, z2: -3.5, style: 'mahogany' },
  { x1: -16, z1: 3.5, x2: -16, z2: 18, style: 'mahogany' },
  // Starboard Rum & Ammo Deck (E)
  { x1: 16, z1: -18, x2: 32.5, z2: -18, style: 'mahogany' },
  { x1: 16, z1: 18, x2: 32.5, z2: 18, style: 'mahogany' },
  { x1: 32.5, z1: -18, x2: 32.5, z2: -3.5, style: 'mahogany' },
  { x1: 32.5, z1: 3.5, x2: 32.5, z2: 18, style: 'mahogany' },
  { x1: 16, z1: -18, x2: 16, z2: -3.5, style: 'mahogany' },
  { x1: 16, z1: 3.5, x2: 16, z2: 18, style: 'mahogany' },
  // Forecastle Helm (doors S wide open or ±4.5 & side walks at z=-48..-42)
  { x1: -12, z1: -39, x2: -4.5, z2: -39, style: 'mahogany' },
  { x1: 4.5, z1: -39, x2: 12, z2: -39, style: 'mahogany' },
  { x1: -12, z1: -54, x2: -12, z2: -48, style: 'mahogany' },
  { x1: -12, z1: -42, x2: -12, z2: -39, style: 'mahogany' },
  { x1: 12, z1: -54, x2: 12, z2: -48, style: 'mahogany' },
  { x1: 12, z1: -42, x2: 12, z2: -39, style: 'mahogany' },
  // Stern Stairway & Quarterdeck
  { x1: -4.2, z1: 14, x2: -4.2, z2: 22, style: 'mahogany' },
  { x1: 4.2, z1: 14, x2: 4.2, z2: 22, style: 'mahogany' },
  { x1: -16, z1: 22, x2: -4.2, z2: 22, style: 'mahogany' },
  { x1: 4.2, z1: 22, x2: 16, z2: 22, style: 'mahogany' },
  { x1: -16, z1: 40, x2: -4.2, z2: 40, style: 'mahogany' },
  { x1: 4.2, z1: 40, x2: 16, z2: 40, style: 'mahogany' },
  { x1: -16, z1: 22, x2: -16, z2: 28, style: 'mahogany' },
  { x1: -16, z1: 34, x2: -16, z2: 40, style: 'mahogany' },
  { x1: 16, z1: 22, x2: 16, z2: 28, style: 'mahogany' },
  { x1: 16, z1: 34, x2: 16, z2: 40, style: 'mahogany' },
  // Prison Brig (SW)
  { x1: -32.5, z1: 21, x2: -18, z2: 21, style: 'steel' },
  { x1: -32.5, z1: 40, x2: -18, z2: 40, style: 'steel' },
  { x1: -32.5, z1: 21, x2: -32.5, z2: 28, style: 'steel' },
  { x1: -32.5, z1: 34, x2: -32.5, z2: 40, style: 'steel' },
  { x1: -18, z1: 21, x2: -18, z2: 28, style: 'steel' },
  { x1: -18, z1: 34, x2: -18, z2: 40, style: 'steel' },
  // Rum Tavern (SE)
  { x1: 18, z1: 21, x2: 32.5, z2: 21, style: 'mahogany' },
  { x1: 18, z1: 40, x2: 32.5, z2: 40, style: 'mahogany' },
  { x1: 32.5, z1: 21, x2: 32.5, z2: 28, style: 'mahogany' },
  { x1: 32.5, z1: 34, x2: 32.5, z2: 40, style: 'mahogany' },
  { x1: 18, z1: 21, x2: 18, z2: 28, style: 'mahogany' },
  { x1: 18, z1: 34, x2: 18, z2: 40, style: 'mahogany' },
  // Powder Hold (Far Aft)
  { x1: -4.2, z1: 40, x2: -4.2, z2: 42, style: 'mahogany' },
  { x1: 4.2, z1: 40, x2: 4.2, z2: 42, style: 'mahogany' },
  { x1: -18, z1: 42, x2: -4.2, z2: 42, style: 'mahogany' },
  { x1: 4.2, z1: 42, x2: 18, z2: 42, style: 'mahogany' },
  { x1: -18, z1: 42, x2: -18, z2: 58, style: 'mahogany' },
  { x1: 18, z1: 42, x2: 18, z2: 58, style: 'mahogany' },
  { x1: -18, z1: 58, x2: 18, z2: 58, style: 'mahogany' },
];

const GALLEON_FURNITURE: ObstacleBox[] = [
  ...SHARED_BANQUET_COLLIDERS,
  { xMin: -12.2, xMax: 12.2, zMin: -54.2, zMax: -53.7 },
  { xMin: -1.8, xMax: 1.8, zMin: -51.6, zMax: -49.8 },
  // Giant Timber Masts on War Plaza & Quarterdeck
  { xMin: -1.1, xMax: 1.1, zMin: -28.0, zMax: -25.8 },
  { xMin: -1.0, xMax: 1.0, zMin: 30.0, zMax: 32.0 },
  // Cannon Batteries
  { xMin: -14.8, xMax: -10.8, zMin: 48.0, zMax: 52.0 },
  { xMin: 10.8, xMax: 14.8, zMin: 48.0, zMax: 52.0 },
  { xMin: -29.8, xMax: -26.8, zMin: 11.0, zMax: 14.5 },
  // Gunwale Railings
  { xMin: -39.4, xMax: -38.8, zMin: -61.5, zMax: 46.5 },
  { xMin: 38.8, xMax: 39.4, zMin: -61.5, zMax: 46.5 },
  { xMin: -39.4, xMax: 39.4, zMin: -61.4, zMax: -60.8 },
  { xMin: -39.4, xMax: -18, zMin: 45.8, zMax: 46.4 },
  { xMin: 18, xMax: 39.4, zMin: 45.8, zMax: 46.4 },
];

const GALLEON_MAP: MapDefinition = {
  id: 'galleon',
  nameEn: 'Black Kraken',
  nameUr: 'Kala Kraken (Qazzaq Jahaz)',
  subtitleEn: 'Huge 3-mast pirate galleon with Broadside Cannon Decks, Iron Brig & Tavern',
  subtitleUr: 'Bada 3-mast qazzaq jahaz — Topon ka deck, Qaid khana aur Sharab khana',
  badgeColor: '#f97316',
  skyColor: 0x3b4d78,
  fogColor: 0x5c688f,
  fogDensity: 0.0036,
  oceanColor: 0x106482,
  walkableZones: GALLEON_WALKABLE,
  wallSegments: GALLEON_WALLS,
  furnitureColliders: GALLEON_FURNITURE,
  solidColliders: [...buildWallColliders(GALLEON_WALLS), ...GALLEON_FURNITURE],
  banquetSeats: BANQUET_SEATS,
  saloonSpawns: SALOON_SPAWNS,
  emergencyBellPos: EMERGENCY_BELL_POS,
  tasks: [
    { id: 'task_helm', roomId: 'bridge', type: 'helm', labelEn: "Steer Kraken's Oak Wheel", labelUr: 'Qazzaq Jahaz ka Chakka Ghumayein', x: 0, z: -47.0, completed: false },
    { id: 'task_bow_wires', roomId: 'bridge', type: 'wires', labelEn: 'Secure Crow Nest Rigging Lamps', labelUr: 'Mast Lalten Jodein', x: 7.5, z: -43.5, completed: false },
    { id: 'task_radar', roomId: 'comms', type: 'radar', labelEn: 'Decode Cursed Sea Chart', labelUr: 'Samandari Naqsha Parhein', x: -24.5, z: -30.0, completed: false },
    { id: 'task_comms_manifest', roomId: 'comms', type: 'manifest', labelEn: 'Log Plundered Trade Routes', labelUr: 'Loot Ka Record Check Karein', x: -23.5, z: -23.5, completed: false },
    { id: 'task_medscan', roomId: 'medbay', type: 'medscan', labelEn: 'Brew Apothecary Remedy', labelUr: 'Dawai Tayyar Karein', x: 24.5, z: -30.0, completed: false },
    { id: 'task_med_valves', roomId: 'medbay', type: 'valves', labelEn: 'Distill Herbal Tonic Flasks', labelUr: 'Arq Tayyar Karein', x: 24.5, z: -23.0, completed: false },
    { id: 'task_manifest', roomId: 'cargo', type: 'manifest', labelEn: 'Count Gold Treasure Chests', labelUr: 'Sone ke Sandook Ginein', x: -24.0, z: -9.5, completed: false },
    { id: 'task_cargo_valves', roomId: 'cargo', type: 'valves', labelEn: 'Align Port Broadside Cannons', labelUr: 'Bayen Topein Seedhi Karein', x: -23.5, z: 7.5, completed: false },
    { id: 'task_wires', roomId: 'galley', type: 'wires', labelEn: 'Light Storm Deck Lanterns', labelUr: 'Toofani Lalten Jalayein', x: 24.5, z: -9.5, completed: false },
    { id: 'task_galley_fuel', roomId: 'galley', type: 'fuel', labelEn: 'Fill Lantern Rum & Oil Casks', labelUr: 'Oil Barrel Bharein', x: 24.5, z: 9.0, completed: false },
    { id: 'task_quarter_helm', roomId: 'quarterdeck', type: 'helm', labelEn: 'Trim Mizzen Sail Winches', labelUr: 'Pichla Mast Rassa Khinchein', x: -8.5, z: 31.0, completed: false },
    { id: 'task_quarter_radar', roomId: 'quarterdeck', type: 'radar', labelEn: 'Scan Horizon via Spyglass', labelUr: 'Doorbeen Se Nazar Rakhein', x: 8.5, z: 31.0, completed: false },
    { id: 'task_brig_manifest', roomId: 'brig', type: 'manifest', labelEn: 'Check Iron Brig Padlocks', labelUr: 'Qaid Khane ke Taale Check Karein', x: -25.0, z: 31.0, completed: false },
    { id: 'task_tavern_wires', roomId: 'tavern', type: 'wires', labelEn: 'Hang Corsair Tavern Chandeliers', labelUr: 'Tavern Lalten Lagayein', x: 25.0, z: 31.0, completed: false },
    { id: 'task_valves', roomId: 'engine', type: 'valves', labelEn: 'Prime Stern Powder Cannons', labelUr: 'Topon ka Barood Check Karein', x: 0, z: 51.0, completed: false },
    { id: 'task_fuel', roomId: 'engine', type: 'fuel', labelEn: 'Pour Furnace & Cannon Fuel', labelUr: 'Jahaz Tank mein Fuel Dalein', x: 7.5, z: 46.0, completed: false },
    { id: 'task_artifact', roomId: 'deck_bow', type: 'artifact', labelEn: 'Claim Cursed Kraken Idol (2x Coins)', labelUr: 'Qazzaq But Uthayein (2x Coins)', x: 0, z: -57.0, completed: false, isCursedArtifact: true },
  ],
  vents: [
    { id: 'vent_comms', roomId: 'comms', x: -28.0, z: -23.0, linksTo: ['vent_cargo', 'vent_medbay'] },
    { id: 'vent_medbay', roomId: 'medbay', x: 28.0, z: -23.0, linksTo: ['vent_comms', 'vent_galley'] },
    { id: 'vent_cargo', roomId: 'cargo', x: -20.5, z: 12.0, linksTo: ['vent_comms', 'vent_brig'] },
    { id: 'vent_galley', roomId: 'galley', x: 20.5, z: 12.0, linksTo: ['vent_medbay', 'vent_tavern'] },
    { id: 'vent_brig', roomId: 'brig', x: -25.5, z: 24.5, linksTo: ['vent_cargo', 'vent_engine'] },
    { id: 'vent_tavern', roomId: 'tavern', x: 25.5, z: 24.5, linksTo: ['vent_galley', 'vent_engine'] },
    { id: 'vent_engine', roomId: 'engine', x: 0, z: 45.0, linksTo: ['vent_brig', 'vent_tavern'] },
  ],
  waypoints: [
    { id: 'saloon_n', x: 0, z: -10.5, neighbors: ['saloon_w', 'saloon_e', 'plaza_w', 'plaza_e'] },
    { id: 'saloon_s', x: 0, z: 10.5, neighbors: ['saloon_w', 'saloon_e', 'aft_stair'] },
    { id: 'saloon_w', x: -8.5, z: 0, neighbors: ['saloon_n', 'saloon_s', 'cargo_mid'] },
    { id: 'saloon_e', x: 8.5, z: 0, neighbors: ['saloon_n', 'saloon_s', 'galley_mid'] },
    { id: 'plaza_w', x: -7.0, z: -29.5, neighbors: ['saloon_n', 'comms_mid', 'bridge_entry'] },
    { id: 'plaza_e', x: 7.0, z: -29.5, neighbors: ['saloon_n', 'medbay_mid', 'bridge_entry'] },
    { id: 'bridge_entry', x: 0, z: -45.0, neighbors: ['plaza_w', 'plaza_e', 'port_helm_w', 'star_helm_w'] },
    { id: 'comms_mid', x: -24.5, z: -29.5, neighbors: ['plaza_w'] },
    { id: 'medbay_mid', x: 24.5, z: -29.5, neighbors: ['plaza_e'] },
    { id: 'cargo_mid', x: -21.0, z: 0, neighbors: ['saloon_w', 'deck_port_mid', 'cargo_n', 'cargo_s'] },
    { id: 'cargo_n', x: -24.0, z: -9.5, neighbors: ['cargo_mid'] },
    { id: 'cargo_s', x: -23.5, z: 7.5, neighbors: ['cargo_mid'] },
    { id: 'galley_mid', x: 21.0, z: 0, neighbors: ['saloon_e', 'deck_star_mid', 'galley_n', 'galley_s'] },
    { id: 'galley_n', x: 24.5, z: -9.5, neighbors: ['galley_mid'] },
    { id: 'galley_s', x: 24.5, z: 9.0, neighbors: ['galley_mid'] },
    { id: 'aft_stair', x: 0, z: 18.0, neighbors: ['saloon_s', 'qdeck_n'] },
    { id: 'qdeck_n', x: 0, z: 26.5, neighbors: ['aft_stair', 'qdeck_w', 'qdeck_e'] },
    { id: 'qdeck_w', x: -8.5, z: 31.0, neighbors: ['qdeck_n', 'brig_mid', 'qdeck_s'] },
    { id: 'qdeck_e', x: 8.5, z: 31.0, neighbors: ['qdeck_n', 'tavern_mid', 'qdeck_s'] },
    { id: 'qdeck_s', x: 0, z: 35.5, neighbors: ['qdeck_w', 'qdeck_e', 'engine_mid'] },
    { id: 'brig_mid', x: -25.0, z: 31.0, neighbors: ['qdeck_w', 'deck_port_aft'] },
    { id: 'tavern_mid', x: 25.0, z: 31.0, neighbors: ['qdeck_e', 'deck_star_aft'] },
    { id: 'engine_mid', x: 0, z: 50.0, neighbors: ['qdeck_s'] },
    { id: 'deck_port_mid', x: -35.5, z: 0, neighbors: ['cargo_mid', 'deck_port_aft', 'deck_port_helm'] },
    { id: 'deck_port_aft', x: -35.5, z: 31.0, neighbors: ['deck_port_mid', 'brig_mid'] },
    { id: 'deck_port_helm', x: -35.5, z: -45.0, neighbors: ['deck_port_mid', 'port_helm_w', 'deck_port_bow'] },
    { id: 'port_helm_w', x: -21.0, z: -45.0, neighbors: ['deck_port_helm', 'bridge_entry'] },
    { id: 'deck_port_bow', x: -35.5, z: -57.0, neighbors: ['deck_port_helm', 'deck_bow_c'] },
    { id: 'deck_bow_c', x: 0, z: -57.0, neighbors: ['deck_port_bow', 'deck_star_bow'] },
    { id: 'deck_star_bow', x: 35.5, z: -57.0, neighbors: ['deck_bow_c', 'deck_star_helm'] },
    { id: 'deck_star_helm', x: 35.5, z: -45.0, neighbors: ['deck_star_bow', 'star_helm_w', 'deck_star_mid'] },
    { id: 'star_helm_w', x: 21.0, z: -45.0, neighbors: ['deck_star_helm', 'bridge_entry'] },
    { id: 'deck_star_mid', x: 35.5, z: 0, neighbors: ['galley_mid', 'deck_star_helm', 'deck_star_aft'] },
    { id: 'deck_star_aft', x: 35.5, z: 31.0, neighbors: ['deck_star_mid', 'tavern_mid'] },
  ],
  boundsClamp: { xMin: -38.2, xMax: 38.2, zMin: -60.2, zMax: 57.2 },
  sabotageFixPoints: {
    lights: [{ id: 'fix_lights', roomId: 'cargo', x: -24.0, z: -9.5, fixed: false }],
    comms: [{ id: 'fix_comms', roomId: 'comms', x: -24.5, z: -29.5, fixed: false }],
    engine: [
      { id: 'fix_eng1', roomId: 'engine', x: -7.5, z: 46.5, fixed: false },
      { id: 'fix_eng2', roomId: 'engine', x: 7.5, z: 46.5, fixed: false },
    ],
    hull: [
      { id: 'fix_hull1', roomId: 'brig', x: -25.0, z: 31.0, fixed: false },
      { id: 'fix_hull2', roomId: 'tavern', x: 25.0, z: 31.0, fixed: false },
    ],
    kraken: [
      { id: 'fix_kraken1', roomId: 'deck_bow', x: -16, z: -57.0, fixed: false },
      { id: 'fix_kraken2', roomId: 'deck_bow', x: 16, z: -57.0, fixed: false },
    ],
  },
  minimapViewBox: '-46 -68 92 134',
  minimapOutlinePath: 'M -39 -52 L 0 -64 L 39 -52 L 39 46 L 18 46 L 18 58 L -18 58 L -18 46 L -39 46 Z',
  minimapRooms: [
    { x: -14, y: -14, w: 28, h: 28 },
    { x: -12, y: -54, w: 24, h: 15 },
    { x: -32.5, y: -39, w: 16.5, h: 19 },
    { x: 16, y: -39, w: 16.5, h: 19 },
    { x: -32.5, y: -18, w: 16.5, h: 36 },
    { x: 16, y: -18, w: 16.5, h: 36 },
    { x: -16, y: 22, w: 32, h: 18 },
    { x: -32.5, y: 21, w: 14.5, h: 19 },
    { x: 18, y: 21, w: 14.5, h: 19 },
    { x: -18, y: 42, w: 36, h: 16 },
  ],
  deckRect: { width: 78, length: 112, centerZ: -5, bowTipZ: -66, bowLen: 20 },
  roofBoxes: [
    { x: 0, z: -46.5, w: 24.4, l: 15.4 },
    { x: -24.25, z: -29.5, w: 16.8, l: 19.4 },
    { x: 24.25, z: -29.5, w: 16.8, l: 19.4 },
    { x: -24.25, z: 0, w: 16.8, l: 36.4 },
    { x: 24.25, z: 0, w: 16.8, l: 36.4 },
    { x: -25.25, z: 30.5, w: 14.8, l: 19.4 },
    { x: 25.25, z: 30.5, w: 14.8, l: 19.4 },
    { x: 0, z: 50, w: 36.4, l: 16.4 },
  ],
  helmPos: { x: 0, z: -50.6 },
  boardingPath: { startX: -51, startZ: -44, endX: -35.5, endZ: -44, plankX1: -53, plankZ1: -44, plankX2: -39, plankZ2: -44 },
  lightingPoints: [
    { x: 0, z: 0, color: 0xffa857 },
    { x: 0, z: -27, color: 0xffb366 },
    { x: 0, z: -46.5, color: 0xffc878 },
    { x: -24.5, z: -29.5, color: 0xf59e0b },
    { x: 24.5, z: -29.5, color: 0xfef3c7 },
    { x: -24, z: 0, color: 0xf59e0b },
    { x: 24, z: 0, color: 0xfb923c },
    { x: 0, z: 31, color: 0xffb366 },
    { x: -25, z: 30.5, color: 0x93c5fd },
    { x: 25, z: 30.5, color: 0xfbbf24 },
    { x: 0, z: 50, color: 0xff6b35 },
  ],
  deckLampPoints: [
    { x: -35.5, z: -54 }, { x: 35.5, z: -54 },
    { x: -35.5, z: -26 }, { x: 35.5, z: -26 },
    { x: -35.5, z: 0 }, { x: 35.5, z: 0 },
    { x: -35.5, z: 28 }, { x: 35.5, z: 28 },
  ],
  engineZones: [
    { x: -12.8, z: 50, kind: 'cannon' },
    { x: 12.8, z: 50, kind: 'cannon' },
  ],
  tileRects: [
    { x: 24.25, z: -29.5, w: 16.5, l: 19, color: 0x94a3b8 },
    { x: -25.25, z: 30.5, w: 14.5, l: 19, color: 0x475569 },
  ],
  propSpots: {
    crates: [{ x: -28.2, z: 12.8, w: 2.8, h: 2.2, d: 2.8 }],
    medBeds: [{ x: 29.5, z: -36.5 }],
    radioDesks: [{ x: -29.5, z: -36.8 }],
    galleyCounters: [{ x: 29.2, z: 14.5 }],
    masts: [
      { x: 0, z: -26.8, height: 34 },
      { x: 0, z: 31.0, height: 28 },
      { x: 0, z: -57.0, height: 22 },
    ],
  },
};

// ============================================================================
// MAP 4: CORSAIR ISLAND PORT — Giant Asymmetric Tropical Harbor (~104m x 130m)
// Harbor Tavern + Cliff Lighthouse + Smuggler Cove + Coral Tavern + Jungle + Sunken Cave
// ============================================================================
const ISLAND_WALKABLE: ZoneBox[] = [
  { id: 'saloon', nameEn: 'Harbor Tavern Plaza', nameUr: 'Bandar-gah Tavern', xMin: -14, xMax: 14, zMin: -14, zMax: 14, indoor: false },
  { id: 'corridor', nameEn: 'Lighthouse Boardwalk', nameUr: 'Minar Boardwalk', xMin: -4.2, xMax: 4.2, zMin: -44, zMax: -13.2, indoor: false },
  { id: 'corridor', nameEn: 'Grand Bazaar Avenue', nameUr: 'Bazaar Promenade', xMin: -46, xMax: 46, zMin: -23.5, zMax: -16, indoor: false },
  { id: 'lighthouse', nameEn: 'Cliff Lighthouse', nameUr: 'Roshni Minar', xMin: -11, xMax: 11, zMin: -60, zMax: -43, indoor: true },
  { id: 'comms', nameEn: 'Harbor Signal Tower', nameUr: 'Ishara Tower', xMin: -36, xMax: -17, zMin: -39, zMax: -22.5, indoor: true },
  { id: 'medbay', nameEn: 'Island Apothecary Hut', nameUr: 'Jazeere ka Hakeem', xMin: 16, xMax: 36, zMin: -39, zMax: -22.5, indoor: true },
  // Asymmetric West Wing: Huge Smuggler Cove + Drydock Cargo
  { id: 'cove', nameEn: 'Smuggler Shipwreck Cove', nameUr: 'Smuggler Ghaar Cove', xMin: -45, xMax: -19, zMin: -15, zMax: 12, indoor: false },
  { id: 'corridor', nameEn: 'Cove Harbor Gate', nameUr: 'Cove Rasta', xMin: -20, xMax: -13.2, zMin: -4, zMax: 4, indoor: false },
  { id: 'cargo', nameEn: 'Port Drydock Store', nameUr: 'Drydock Godam', xMin: -42, xMax: -20, zMin: 15, zMax: 36, indoor: true },
  { id: 'corridor', nameEn: 'Drydock Path', nameUr: 'Godam Rasta', xMin: -21, xMax: -13, zMin: 22, zMax: 29, indoor: false },
  { id: 'corridor', nameEn: 'Cove-Drydock Trail', nameUr: 'Sahil Rasta', xMin: -35, xMax: -27, zMin: 11.2, zMax: 16, indoor: false },
  // Asymmetric East Wing: Tiki Beach Grill + Coral Rum Shack
  { id: 'galley', nameEn: 'Tiki Beach Grill', nameUr: 'Sahil Tiki Kitchen', xMin: 19, xMax: 43, zMin: -15, zMax: 7, indoor: false },
  { id: 'corridor', nameEn: 'Tiki Gate', nameUr: 'Mashriqi Rasta', xMin: 13.2, xMax: 20, zMin: -4, zMax: 4, indoor: false },
  { id: 'tavern', nameEn: 'Coral Rum Shack', nameUr: 'Coral Sharab Shack', xMin: 18, xMax: 40, zMin: 11, zMax: 34, indoor: true },
  { id: 'corridor', nameEn: 'Rum Shack Path', nameUr: 'Shack Rasta', xMin: 13, xMax: 19, zMin: 20, zMax: 27, indoor: false },
  { id: 'corridor', nameEn: 'East Palm Path', nameUr: 'Khajoor Rasta', xMin: 26, xMax: 34, zMin: 6.2, zMax: 12, indoor: false },
  // South Jungle + Sunken Cave
  { id: 'jungle', nameEn: 'Deep Jungle Clearing', nameUr: 'Gehra Jungle Rasta', xMin: -14, xMax: 14, zMin: 13.2, zMax: 42, indoor: false },
  { id: 'engine', nameEn: 'Sunken Treasure Cavern', nameUr: 'Khazana Ghaar', xMin: -24, xMax: 24, zMin: 41, zMax: 60, indoor: true },
  // North Cliff Walks & Outer Tropical Beaches
  { id: 'deck_port', nameEn: 'West Lagoon Beach', nameUr: 'Maghribi Sahil', xMin: -51, xMax: -44, zMin: -60, zMax: 48, indoor: false },
  { id: 'deck_starboard', nameEn: 'East Coral Beach', nameUr: 'Mashriqi Sahil', xMin: 42.5, xMax: 50, zMin: -60, zMax: 48, indoor: false },
  { id: 'deck_bow', nameEn: 'North Lagoon Pier', nameUr: 'Shumali Godi', xMin: -51, xMax: 50, zMin: -66, zMax: -59, indoor: false },
  { id: 'corridor', nameEn: 'West Cliff Trail', nameUr: 'Maghribi Chataan', xMin: -46, xMax: -10.2, zMin: -52, zMax: -45, indoor: false },
  { id: 'corridor', nameEn: 'East Cliff Trail', nameUr: 'Mashriqi Chataan', xMin: 10.2, xMax: 44, zMin: -52, zMax: -45, indoor: false },
  { id: 'corridor', nameEn: 'West Cavern Trail', nameUr: 'Ghaar Rasta', xMin: -46, xMax: -23, zMin: 42, zMax: 49, indoor: false },
  { id: 'corridor', nameEn: 'East Cavern Trail', nameUr: 'Ghaar Rasta', xMin: 23, xMax: 44, zMin: 42, zMax: 49, indoor: false },
];

const ISLAND_WALLS: WallSegment[] = [
  // Tavern timber framing
  { x1: -14, z1: -14, x2: -4.2, z2: -14, style: 'mahogany' },
  { x1: 4.2, z1: -14, x2: 14, z2: -14, style: 'mahogany' },
  { x1: -14, z1: -14, x2: -14, z2: -4, style: 'mahogany' },
  { x1: -14, z1: 4, x2: -14, z2: 14, style: 'mahogany' },
  { x1: 14, z1: -14, x2: 14, z2: -4, style: 'mahogany' },
  { x1: 14, z1: 4, x2: 14, z2: 14, style: 'mahogany' },
  // Signal Tower (NW — door S to Bazaar Avenue [-30,-23])
  { x1: -36, z1: -39, x2: -17, z2: -39, style: 'cream' },
  { x1: -36, z1: -22.5, x2: -30, z2: -22.5, style: 'cream' },
  { x1: -23, z1: -22.5, x2: -17, z2: -22.5, style: 'cream' },
  { x1: -36, z1: -39, x2: -36, z2: -22.5, style: 'cream' },
  { x1: -17, z1: -39, x2: -17, z2: -22.5, style: 'cream' },
  // Apothecary Hut (NE — door S to Bazaar Avenue [23,30])
  { x1: 16, z1: -39, x2: 36, z2: -39, style: 'cream' },
  { x1: 16, z1: -22.5, x2: 23, z2: -22.5, style: 'cream' },
  { x1: 30, z1: -22.5, x2: 36, z2: -22.5, style: 'cream' },
  { x1: 16, z1: -39, x2: 16, z2: -22.5, style: 'cream' },
  { x1: 36, z1: -39, x2: 36, z2: -22.5, style: 'cream' },
  // Cliff Lighthouse (N — doors S, W, E)
  { x1: -11, z1: -43, x2: -4.2, z2: -43, style: 'cream' },
  { x1: 4.2, z1: -43, x2: 11, z2: -43, style: 'cream' },
  { x1: -11, z1: -60, x2: -11, z2: -52, style: 'cream' },
  { x1: -11, z1: -45, x2: -11, z2: -43, style: 'cream' },
  { x1: 11, z1: -60, x2: 11, z2: -52, style: 'cream' },
  { x1: 11, z1: -45, x2: 11, z2: -43, style: 'cream' },
  // Drydock Store (SW)
  { x1: -42, z1: 15, x2: -35, z2: 15, style: 'mahogany' },
  { x1: -27, z1: 15, x2: -20, z2: 15, style: 'mahogany' },
  { x1: -42, z1: 36, x2: -20, z2: 36, style: 'mahogany' },
  { x1: -42, z1: 15, x2: -42, z2: 36, style: 'mahogany' },
  { x1: -20, z1: 15, x2: -20, z2: 22, style: 'mahogany' },
  { x1: -20, z1: 29, x2: -20, z2: 36, style: 'mahogany' },
  // Coral Rum Shack (SE)
  { x1: 18, z1: 11, x2: 26, z2: 11, style: 'mahogany' },
  { x1: 34, z1: 11, x2: 40, z2: 11, style: 'mahogany' },
  { x1: 18, z1: 34, x2: 40, z2: 34, style: 'mahogany' },
  { x1: 40, z1: 11, x2: 40, z2: 34, style: 'mahogany' },
  { x1: 18, z1: 11, x2: 18, z2: 20, style: 'mahogany' },
  { x1: 18, z1: 27, x2: 18, z2: 34, style: 'mahogany' },
  // Sunken Treasure Cavern (S)
  { x1: -24, z1: 41, x2: -6, z2: 41, style: 'steel' },
  { x1: 6, z1: 41, x2: 24, z2: 41, style: 'steel' },
  { x1: -24, z1: 41, x2: -24, z2: 42, style: 'steel' },
  { x1: -24, z1: 49, x2: -24, z2: 60, style: 'steel' },
  { x1: 24, z1: 41, x2: 24, z2: 42, style: 'steel' },
  { x1: 24, z1: 49, x2: 24, z2: 60, style: 'steel' },
  { x1: -24, z1: 60, x2: 24, z2: 60, style: 'steel' },
];

const ISLAND_FURNITURE: ObstacleBox[] = [
  ...SHARED_BANQUET_COLLIDERS,
  { xMin: -11.2, xMax: 11.2, zMin: -60.2, zMax: -59.7 },
  { xMin: -1.8, xMax: 1.8, zMin: -57.2, zMax: -55.4 },
  // Drydock crates & Tiki counter
  { xMin: -40.2, xMax: -36.8, zMin: 29.0, zMax: 33.5 },
  { xMin: 36.5, xMax: 41.2, zMin: -13.0, zMax: -9.0 },
  { xMin: 30.0, xMax: 34.5, zMin: -36.8, zMax: -34.2 },
  { xMin: -34.2, xMax: -29.8, zMin: -36.8, zMax: -34.2 },
  // Harbor Outer Balustrades
  { xMin: -51.4, xMax: -50.8, zMin: -66.5, zMax: 48.5 },
  { xMin: 49.8, xMax: 50.4, zMin: -66.5, zMax: 48.5 },
  { xMin: -51.4, xMax: 50.4, zMin: -66.4, zMax: -65.8 },
  { xMin: -51.4, xMax: -24, zMin: 47.8, zMax: 48.4 },
  { xMin: 24, xMax: 50.4, zMin: 47.8, zMax: 48.4 },
];

const ISLAND_MAP: MapDefinition = {
  id: 'island',
  nameEn: 'Corsair Island Port',
  nameUr: 'Qazzaq Jazeera Port',
  subtitleEn: 'Giant tropical island port with Cliff Lighthouse, Smuggler Cove, Jungle & Cavern',
  subtitleUr: 'Bada sahili jazeera — Minar, Smuggler Cove, Jungle aur Khazana Ghaar',
  badgeColor: '#10b981',
  skyColor: 0x3b82b6,
  fogColor: 0x76b4d9,
  fogDensity: 0.0028,
  oceanColor: 0x0e8c9e,
  walkableZones: ISLAND_WALKABLE,
  wallSegments: ISLAND_WALLS,
  furnitureColliders: ISLAND_FURNITURE,
  solidColliders: [...buildWallColliders(ISLAND_WALLS), ...ISLAND_FURNITURE],
  banquetSeats: BANQUET_SEATS,
  saloonSpawns: SALOON_SPAWNS,
  emergencyBellPos: EMERGENCY_BELL_POS,
  tasks: [
    { id: 'task_helm', roomId: 'lighthouse', type: 'helm', labelEn: 'Aim Lighthouse Fresnel Lens', labelUr: 'Roshni Minar Set Karein', x: 0, z: -52.0, completed: false },
    { id: 'task_light_wires', roomId: 'lighthouse', type: 'wires', labelEn: 'Ignite Cliff Beacon Lamps', labelUr: 'Minar Ki Batti Jalayein', x: 6.5, z: -48.5, completed: false },
    { id: 'task_radar', roomId: 'comms', type: 'radar', labelEn: 'Hoist Harbor Signal Flags', labelUr: 'Bandar-gah Signal Bhejein', x: -25.5, z: -31.0, completed: false },
    { id: 'task_comms_manifest', roomId: 'comms', type: 'manifest', labelEn: 'Inspect Dockyard Ship Registry', labelUr: 'Jahaz Register Check Karein', x: -22.5, z: -26.5, completed: false },
    { id: 'task_medscan', roomId: 'medbay', type: 'medscan', labelEn: 'Prepare Island Herbal Remedy', labelUr: 'Hakeem Dawai Banayein', x: 25.0, z: -31.0, completed: false },
    { id: 'task_med_valves', roomId: 'medbay', type: 'valves', labelEn: 'Purify Fresh Lagoon Water', labelUr: 'Saaf Pani Filter Karein', x: 21.5, z: -26.5, completed: false },
    { id: 'task_cove_manifest', roomId: 'cove', type: 'manifest', labelEn: 'Survey Shipwreck Cove Loot', labelUr: 'Shipwreck Saman Ginein', x: -32.0, z: -7.5, completed: false },
    { id: 'task_cove_fuel', roomId: 'cove', type: 'fuel', labelEn: 'Refuel Longboat Lanterns', labelUr: 'Kashti mein Fuel Dalein', x: -32.0, z: 5.5, completed: false },
    { id: 'task_manifest', roomId: 'cargo', type: 'manifest', labelEn: 'Count Drydock Smuggler Crates', labelUr: 'Godam Crates Ginein', x: -30.5, z: 24.5, completed: false },
    { id: 'task_wires', roomId: 'galley', type: 'wires', labelEn: 'Wire Tiki Beach Lanterns', labelUr: 'Sahil Lalten Jodein', x: 30.0, z: -5.0, completed: false },
    { id: 'task_galley_valves', roomId: 'galley', type: 'valves', labelEn: 'Clean Grill & Rum Barrels', labelUr: 'Barrel Valves Set Karein', x: 30.0, z: 2.0, completed: false },
    { id: 'task_tavern_manifest', roomId: 'tavern', type: 'manifest', labelEn: 'Audit Coral Shack Ledgers', labelUr: 'Tavern Hisab Kitab Check Karein', x: 28.5, z: 22.5, completed: false },
    { id: 'task_jungle_radar', roomId: 'jungle', type: 'radar', labelEn: 'Map Hidden Jungle Compass Marks', labelUr: 'Jungle Rasta Compass Set Karein', x: -8.0, z: 27.5, completed: false },
    { id: 'task_jungle_wires', roomId: 'jungle', type: 'wires', labelEn: 'String Jungle Camp Torches', labelUr: 'Jungle Mashaal Jalayein', x: 8.0, z: 27.5, completed: false },
    { id: 'task_valves', roomId: 'engine', type: 'valves', labelEn: 'Unlock Sunken Cavern Floodgate', labelUr: 'Khazana Darwaza Kholein', x: -8.5, z: 51.0, completed: false },
    { id: 'task_fuel', roomId: 'engine', type: 'fuel', labelEn: 'Refuel Sunken Cave Generator', labelUr: 'Generator mein Fuel Dalein', x: 8.5, z: 51.0, completed: false },
    { id: 'task_artifact', roomId: 'deck_bow', type: 'artifact', labelEn: 'Claim Golden Lagoon Artifact (2x Coins)', labelUr: 'Shahi Artifact Uthayein (2x Coins)', x: 0, z: -63.0, completed: false, isCursedArtifact: true },
  ],
  vents: [
    { id: 'vent_comms', roomId: 'comms', x: -20.5, z: -26.0, linksTo: ['vent_cove', 'vent_medbay'] },
    { id: 'vent_medbay', roomId: 'medbay', x: 20.5, z: -26.0, linksTo: ['vent_comms', 'vent_galley'] },
    { id: 'vent_cove', roomId: 'cove', x: -40.5, z: -10.5, linksTo: ['vent_comms', 'vent_cargo'] },
    { id: 'vent_galley', roomId: 'galley', x: 23.0, z: 3.0, linksTo: ['vent_medbay', 'vent_tavern'] },
    { id: 'vent_cargo', roomId: 'cargo', x: -24.5, z: 31.5, linksTo: ['vent_cove', 'vent_engine'] },
    { id: 'vent_tavern', roomId: 'tavern', x: 35.0, z: 29.0, linksTo: ['vent_galley', 'vent_engine'] },
    { id: 'vent_engine', roomId: 'engine', x: 0, z: 45.0, linksTo: ['vent_cargo', 'vent_tavern'] },
  ],
  waypoints: [
    { id: 'saloon_n', x: 0, z: -10.5, neighbors: ['saloon_w', 'saloon_e', 'bazaar_c'] },
    { id: 'saloon_s', x: 0, z: 10.5, neighbors: ['saloon_w', 'saloon_e', 'jungle_n'] },
    { id: 'saloon_w', x: -8.5, z: 0, neighbors: ['saloon_n', 'saloon_s', 'cove_mid'] },
    { id: 'saloon_e', x: 8.5, z: 0, neighbors: ['saloon_n', 'saloon_s', 'galley_mid'] },
    { id: 'bazaar_c', x: 0, z: -19.8, neighbors: ['saloon_n', 'bazaar_w', 'bazaar_e', 'light_s'] },
    { id: 'bazaar_w', x: -26.5, z: -19.8, neighbors: ['bazaar_c', 'comms_mid', 'bazaar_far_w'] },
    { id: 'bazaar_far_w', x: -47.5, z: -19.8, neighbors: ['bazaar_w', 'beach_w_n', 'beach_w_s'] },
    { id: 'comms_mid', x: -26.5, z: -30.0, neighbors: ['bazaar_w'] },
    { id: 'bazaar_e', x: 26.5, z: -19.8, neighbors: ['bazaar_c', 'medbay_mid', 'bazaar_far_e'] },
    { id: 'bazaar_far_e', x: 46.5, z: -19.8, neighbors: ['bazaar_e', 'beach_e_n', 'beach_e_s'] },
    { id: 'medbay_mid', x: 26.5, z: -30.0, neighbors: ['bazaar_e'] },
    { id: 'light_s', x: 0, z: -48.5, neighbors: ['bazaar_c', 'cliff_w', 'cliff_e'] },
    { id: 'cliff_w', x: -28.0, z: -48.5, neighbors: ['light_s', 'beach_w_n'] },
    { id: 'cliff_e', x: 28.0, z: -48.5, neighbors: ['light_s', 'beach_e_n'] },
    { id: 'beach_w_n', x: -47.5, z: -48.5, neighbors: ['cliff_w', 'bazaar_far_w', 'pier_w'] },
    { id: 'pier_w', x: -47.5, z: -62.5, neighbors: ['beach_w_n', 'pier_c'] },
    { id: 'pier_c', x: 0, z: -62.5, neighbors: ['pier_w', 'pier_e'] },
    { id: 'pier_e', x: 46.5, z: -62.5, neighbors: ['pier_c', 'beach_e_n'] },
    { id: 'beach_e_n', x: 46.5, z: -48.5, neighbors: ['cliff_e', 'pier_e', 'bazaar_far_e'] },
    { id: 'cove_mid', x: -31.0, z: 0, neighbors: ['saloon_w', 'cargo_n'] },
    { id: 'cargo_n', x: -31.0, z: 25.5, neighbors: ['cove_mid', 'jungle_w'] },
    { id: 'galley_mid', x: 30.0, z: 0, neighbors: ['saloon_e', 'tavern_mid'] },
    { id: 'tavern_mid', x: 30.0, z: 23.5, neighbors: ['galley_mid', 'jungle_e'] },
    { id: 'jungle_n', x: 0, z: 25.5, neighbors: ['saloon_s', 'jungle_w', 'jungle_e', 'cave_c'] },
    { id: 'jungle_w', x: -11.0, z: 25.5, neighbors: ['jungle_n', 'cargo_n'] },
    { id: 'jungle_e', x: 11.0, z: 23.5, neighbors: ['jungle_n', 'tavern_mid'] },
    { id: 'cave_c', x: 0, z: 45.5, neighbors: ['jungle_n', 'cave_w_trail', 'cave_e_trail'] },
    { id: 'cave_w_trail', x: -47.5, z: 45.5, neighbors: ['cave_c', 'beach_w_s'] },
    { id: 'beach_w_s', x: -47.5, z: 12.0, neighbors: ['bazaar_far_w', 'cave_w_trail'] },
    { id: 'cave_e_trail', x: 46.5, z: 45.5, neighbors: ['cave_c', 'beach_e_s'] },
    { id: 'beach_e_s', x: 46.5, z: 12.0, neighbors: ['bazaar_far_e', 'cave_e_trail'] },
  ],
  boundsClamp: { xMin: -50.2, xMax: 49.2, zMin: -65.2, zMax: 59.2 },
  sabotageFixPoints: {
    lights: [{ id: 'fix_lights', roomId: 'cargo', x: -30.5, z: 24.5, fixed: false }],
    comms: [{ id: 'fix_comms', roomId: 'comms', x: -25.5, z: -31.0, fixed: false }],
    engine: [
      { id: 'fix_eng1', roomId: 'engine', x: -8.5, z: 51.0, fixed: false },
      { id: 'fix_eng2', roomId: 'engine', x: 8.5, z: 51.0, fixed: false },
    ],
    hull: [
      { id: 'fix_hull1', roomId: 'cove', x: -32.0, z: 0, fixed: false },
      { id: 'fix_hull2', roomId: 'tavern', x: 28.5, z: 22.5, fixed: false },
    ],
    kraken: [
      { id: 'fix_kraken1', roomId: 'deck_bow', x: -18, z: -62.5, fixed: false },
      { id: 'fix_kraken2', roomId: 'deck_bow', x: 18, z: -62.5, fixed: false },
    ],
  },
  minimapViewBox: '-58 -72 116 142',
  minimapOutlinePath: 'M -46 -58 Q 0 -70 46 -58 Q 53 0 49 48 L 24 48 L 24 60 L -24 60 L -24 48 L -51 48 Q -55 0 -46 -58 Z',
  minimapRooms: [
    { x: -14, y: -14, w: 28, h: 28 },
    { x: -11, y: -60, w: 22, h: 17 },
    { x: -36, y: -39, w: 19, h: 16.5 },
    { x: 16, y: -39, w: 20, h: 16.5 },
    { x: -45, y: -15, w: 26, h: 27 },
    { x: -42, y: 15, w: 22, h: 21 },
    { x: 19, y: -15, w: 24, h: 22 },
    { x: 18, y: 11, w: 22, h: 23 },
    { x: -14, y: 14, w: 28, h: 27 },
    { x: -24, y: 41, w: 48, h: 19 },
  ],
  deckRect: { width: 102, length: 120, centerZ: -6, bowTipZ: -74, bowLen: 24 },
  roofBoxes: [
    { x: 0, z: -51.5, w: 22.4, l: 17.4 },
    { x: -26.5, z: -30.75, w: 19.4, l: 16.8 },
    { x: 26, z: -30.75, w: 20.4, l: 16.8 },
    { x: -31, z: 25.5, w: 22.4, l: 21.4 },
    { x: 29, z: 22.5, w: 22.4, l: 23.4 },
    { x: 0, z: 50.5, w: 48.4, l: 19.4 },
  ],
  helmPos: { x: 0, z: -56.2 },
  boardingPath: { startX: -62, startZ: -19.8, endX: -46, endZ: -19.8, plankX1: -64, plankZ1: -19.8, plankX2: -51, plankZ2: -19.8 },
  lightingPoints: [
    { x: 0, z: 0, color: 0xffe4a0 },
    { x: 0, z: -51.5, color: 0xfff3c4 },
    { x: -26.5, z: -30.75, color: 0x38bdf8 },
    { x: 26, z: -30.75, color: 0x86efac },
    { x: -32, z: -2, color: 0xfde68a },
    { x: -31, z: 25.5, color: 0xfbbf24 },
    { x: 31, z: -4, color: 0xfb923c },
    { x: 29, z: 22.5, color: 0xfbbf24 },
    { x: 0, z: 27, color: 0x4ade80 },
    { x: 0, z: 50.5, color: 0xf59e0b },
  ],
  deckLampPoints: [
    { x: -47.5, z: -58 }, { x: 46.5, z: -58 },
    { x: -47.5, z: -20 }, { x: 46.5, z: -20 },
    { x: -47.5, z: 16 }, { x: 46.5, z: 16 },
    { x: -47.5, z: 45 }, { x: 46.5, z: 45 },
  ],
  engineZones: [
    { x: -16, z: 51, kind: 'piston' },
    { x: 16, z: 51, kind: 'piston' },
  ],
  tileRects: [
    { x: 26, z: -30.75, w: 20, l: 16.5, color: 0x94a3b8 },
    { x: 0, z: 27, w: 28, l: 27, color: 0x1e4d2b },
  ],
  propSpots: {
    crates: [{ x: -38.5, z: 31.2, w: 3.0, h: 2.2, d: 3.2 }],
    medBeds: [{ x: 32.2, z: -35.5 }],
    radioDesks: [{ x: -32.0, z: -35.5 }],
    galleyCounters: [{ x: 38.8, z: -11.0 }],
    palms: [
      [-16, 17, 1.0], [16, 17, 0.95], [-16, 38, 1.1], [16, 38, 1.0],
      [-45, -42, 1.1], [44, -42, 1.0], [-45, 38, 0.95], [44, 38, 1.15],
      [-37, -14, 0.9], [38, -14, 0.95], [-18, -42, 1.0], [18, -42, 1.05],
      [-26, -56, 0.9], [26, -56, 0.95],
    ],
    rocks: [
      [-48, -56, 2.2], [46, -56, 2.0], [-49, 44, 2.4], [47, 44, 2.1],
      [-22, 56, 2.0], [22, 56, 2.0],
    ],
  },
};

export const MAPS: Record<MapId, MapDefinition> = {
  sovereign: SOVEREIGN_MAP,
  submersible: SUBMERSIBLE_MAP,
  galleon: GALLEON_MAP,
  island: ISLAND_MAP,
};

export const MAP_LIST: MapDefinition[] = [SOVEREIGN_MAP, SUBMERSIBLE_MAP, GALLEON_MAP, ISLAND_MAP];

export function getMapDefinition(mapId: MapId = 'sovereign'): MapDefinition {
  return MAPS[mapId] || SOVEREIGN_MAP;
}

export function isInsideShipBounds(x: number, z: number, mapId: MapId = 'sovereign'): boolean {
  const zones = getMapDefinition(mapId).walkableZones;
  for (const zone of zones) {
    if (x >= zone.xMin && x <= zone.xMax && z >= zone.zMin && z <= zone.zMax) {
      return true;
    }
  }
  return false;
}

/**
 * Bulletproof circle-vs-AABB sub-stepped collision solver.
 * Prevents players from walking inside or clipping through any wall or piece of furniture.
 */
export function resolvePlayerMovement(
  curX: number,
  curZ: number,
  targetX: number,
  targetZ: number,
  radius = 0.62,
  mapId: MapId = 'sovereign',
): { x: number; z: number } {
  const colliders = getMapDefinition(mapId).solidColliders;
  const steps = 4;
  let x = curX;
  let z = curZ;
  const stepX = (targetX - curX) / steps;
  const stepZ = (targetZ - curZ) / steps;

  for (let s = 0; s < steps; s++) {
    let nx = x + stepX;
    let nz = z + stepZ;

    for (let pass = 0; pass < 3; pass++) {
      for (const box of colliders) {
        const closestX = Math.max(box.xMin, Math.min(nx, box.xMax));
        const closestZ = Math.max(box.zMin, Math.min(nz, box.zMax));
        const dx = nx - closestX;
        const dz = nz - closestZ;
        const distSq = dx * dx + dz * dz;

        if (distSq < radius * radius) {
          if (distSq > 1e-6) {
            const dist = Math.sqrt(distSq);
            const push = radius - dist;
            nx += (dx / dist) * push;
            nz += (dz / dist) * push;
          } else {
            const leftPen = Math.abs(nx - box.xMin);
            const rightPen = Math.abs(box.xMax - nx);
            const topPen = Math.abs(nz - box.zMin);
            const botPen = Math.abs(box.zMax - nz);
            const minPen = Math.min(leftPen, rightPen, topPen, botPen);
            if (minPen === leftPen) nx = box.xMin - radius;
            else if (minPen === rightPen) nx = box.xMax + radius;
            else if (minPen === topPen) nz = box.zMin - radius;
            else nz = box.zMax + radius;
          }
        }
      }
    }

    if (isInsideShipBounds(nx, nz, mapId)) {
      x = nx;
      z = nz;
    } else if (isInsideShipBounds(nx, z, mapId)) {
      x = nx;
    } else if (isInsideShipBounds(x, nz, mapId)) {
      z = nz;
    }
  }

  return { x, z };
}

export function getRoomAt(x: number, z: number, mapId: MapId = 'sovereign'): ZoneBox | null {
  const zones = getMapDefinition(mapId).walkableZones;
  for (const zone of zones) {
    if (x >= zone.xMin && x <= zone.xMax && z >= zone.zMin && z <= zone.zMax) {
      return zone;
    }
  }
  return null;
}
