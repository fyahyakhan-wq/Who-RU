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
  minimapOutlinePath: string;
  minimapRooms: MinimapRect[];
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
// MAP 1: S.S. SOVEREIGN (Classic Luxury Ocean Liner)
// ============================================================================
export const WALKABLE_ZONES: ZoneBox[] = [
  { id: 'saloon', nameEn: 'Grand Saloon', nameUr: 'Shahi Dining Hall', xMin: -10.2, xMax: 10.2, zMin: -12.2, zMax: 12.2, indoor: true },
  { id: 'corridor', nameEn: 'Forward Passage', nameUr: 'Agli Rahdari', xMin: -3.6, xMax: 3.6, zMin: -23.2, zMax: -11.8, indoor: true },
  { id: 'corridor', nameEn: 'Cross Passage', nameUr: 'Markazi Rahdari', xMin: -11.5, xMax: 11.5, zMin: -18.5, zMax: -14.2, indoor: true },
  { id: 'bridge', nameEn: "Captain's Bridge", nameUr: 'Captain Bridge', xMin: -8.5, xMax: 8.5, zMin: -35.0, zMax: -22.8, indoor: true },
  { id: 'comms', nameEn: 'Radio & Comms', nameUr: 'Radio Room', xMin: -20.2, xMax: -10.8, zMin: -23.0, zMax: -11.0, indoor: true },
  { id: 'medbay', nameEn: 'Infirmary', nameUr: 'Ilaj Gah (Medbay)', xMin: 10.8, xMax: 20.2, zMin: -23.0, zMax: -11.0, indoor: true },
  { id: 'cargo', nameEn: 'Cargo Hold', nameUr: 'Saman Godam', xMin: -20.2, xMax: -10.8, zMin: -9.5, zMax: 10.0, indoor: true },
  { id: 'corridor', nameEn: 'Port Archway', nameUr: 'Bayen Darwaza', xMin: -11.5, xMax: -9.5, zMin: -2.6, zMax: 2.6, indoor: true },
  { id: 'galley', nameEn: 'Ship Galley', nameUr: 'Bawarchi Khana', xMin: 10.8, xMax: 20.2, zMin: -9.5, zMax: 10.0, indoor: true },
  { id: 'corridor', nameEn: 'Starboard Archway', nameUr: 'Dayen Darwaza', xMin: 9.5, xMax: 11.5, zMin: -2.6, zMax: 2.6, indoor: true },
  { id: 'corridor', nameEn: 'Aft Passage', nameUr: 'Pichli Rahdari', xMin: -3.6, xMax: 3.6, zMin: 11.8, zMax: 22.4, indoor: true },
  { id: 'engine', nameEn: 'Engine Room', nameUr: 'Engine Kamra', xMin: -13.0, xMax: 13.0, zMin: 21.8, zMax: 35.0, indoor: true },
  { id: 'deck_port', nameEn: 'Port Promenade Deck', nameUr: 'Bayen Khula Deck', xMin: -25.2, xMax: -20.4, zMin: -37.5, zMax: 33.5, indoor: false },
  { id: 'deck_starboard', nameEn: 'Starboard Promenade Deck', nameUr: 'Dayen Khula Deck', xMin: 20.4, xMax: 25.2, zMin: -37.5, zMax: 33.5, indoor: false },
  { id: 'deck_bow', nameEn: 'Bow Forecastle Deck', nameUr: 'Agla Samandari Deck', xMin: -25.2, xMax: 25.2, zMin: -41.5, zMax: -35.6, indoor: false },
  { id: 'corridor', nameEn: 'Port Deck Door', nameUr: 'Deck Darwaza', xMin: -21.0, xMax: -19.5, zMin: -2.2, zMax: 2.2, indoor: false },
  { id: 'corridor', nameEn: 'Starboard Deck Door', nameUr: 'Deck Darwaza', xMin: 19.5, xMax: 21.0, zMin: -2.2, zMax: 2.2, indoor: false },
];

export const SHIP_WALL_SEGMENTS: WallSegment[] = [
  { x1: -10.2, z1: -12.2, x2: -3.6, z2: -12.2, style: 'mahogany' },
  { x1: 3.6, z1: -12.2, x2: 10.2, z2: -12.2, style: 'mahogany' },
  { x1: -10.2, z1: 12.2, x2: -3.6, z2: 12.2, style: 'mahogany' },
  { x1: 3.6, z1: 12.2, x2: 10.2, z2: 12.2, style: 'mahogany' },
  { x1: -10.2, z1: -12.2, x2: -10.2, z2: -2.6, style: 'mahogany' },
  { x1: -10.2, z1: 2.6, x2: -10.2, z2: 12.2, style: 'mahogany' },
  { x1: 10.2, z1: -12.2, x2: 10.2, z2: -2.6, style: 'mahogany' },
  { x1: 10.2, z1: 2.6, x2: 10.2, z2: 12.2, style: 'mahogany' },
  { x1: -3.6, z1: -23.0, x2: -3.6, z2: -18.5, style: 'steel' },
  { x1: 3.6, z1: -23.0, x2: 3.6, z2: -18.5, style: 'steel' },
  { x1: -3.6, z1: -14.2, x2: -3.6, z2: -12.2, style: 'steel' },
  { x1: 3.6, z1: -14.2, x2: 3.6, z2: -12.2, style: 'steel' },
  { x1: -10.8, z1: -18.5, x2: -3.6, z2: -18.5, style: 'steel' },
  { x1: 3.6, z1: -18.5, x2: 10.8, z2: -18.5, style: 'steel' },
  { x1: -10.8, z1: -14.2, x2: -3.6, z2: -14.2, style: 'steel' },
  { x1: 3.6, z1: -14.2, x2: 10.8, z2: -14.2, style: 'steel' },
  { x1: -20.2, z1: -23.0, x2: -10.8, z2: -23.0, style: 'steel' },
  { x1: -20.2, z1: -11.0, x2: -10.8, z2: -11.0, style: 'steel' },
  { x1: -20.2, z1: -23.0, x2: -20.2, z2: -11.0, style: 'steel' },
  { x1: -10.8, z1: -23.0, x2: -10.8, z2: -18.5, style: 'steel' },
  { x1: -10.8, z1: -14.2, x2: -10.8, z2: -11.0, style: 'steel' },
  { x1: 10.8, z1: -23.0, x2: 20.2, z2: -23.0, style: 'cream' },
  { x1: 10.8, z1: -11.0, x2: 20.2, z2: -11.0, style: 'cream' },
  { x1: 20.2, z1: -23.0, x2: 20.2, z2: -11.0, style: 'cream' },
  { x1: 10.8, z1: -23.0, x2: 10.8, z2: -18.5, style: 'cream' },
  { x1: 10.8, z1: -14.2, x2: 10.8, z2: -11.0, style: 'cream' },
  { x1: -20.2, z1: -9.5, x2: -10.8, z2: -9.5, style: 'steel' },
  { x1: -20.2, z1: 10.0, x2: -10.8, z2: 10.0, style: 'steel' },
  { x1: -20.2, z1: -9.5, x2: -20.2, z2: -2.2, style: 'steel' },
  { x1: -20.2, z1: 2.2, x2: -20.2, z2: 10.0, style: 'steel' },
  { x1: -10.8, z1: -9.5, x2: -10.8, z2: -2.6, style: 'steel' },
  { x1: -10.8, z1: 2.6, x2: -10.8, z2: 10.0, style: 'steel' },
  { x1: 10.8, z1: -9.5, x2: 20.2, z2: -9.5, style: 'steel' },
  { x1: 10.8, z1: 10.0, x2: 20.2, z2: 10.0, style: 'steel' },
  { x1: 20.2, z1: -9.5, x2: 20.2, z2: -2.2, style: 'steel' },
  { x1: 20.2, z1: 2.2, x2: 20.2, z2: 10.0, style: 'steel' },
  { x1: 10.8, z1: -9.5, x2: 10.8, z2: -2.6, style: 'steel' },
  { x1: 10.8, z1: 2.6, x2: 10.8, z2: 10.0, style: 'steel' },
  { x1: -8.5, z1: -22.8, x2: -3.6, z2: -22.8, style: 'steel' },
  { x1: 3.6, z1: -22.8, x2: 8.5, z2: -22.8, style: 'steel' },
  { x1: -8.5, z1: -35.0, x2: -8.5, z2: -22.8, style: 'steel' },
  { x1: 8.5, z1: -35.0, x2: 8.5, z2: -22.8, style: 'steel' },
  { x1: -3.6, z1: 12.2, x2: -3.6, z2: 22.0, style: 'steel' },
  { x1: 3.6, z1: 12.2, x2: 3.6, z2: 22.0, style: 'steel' },
  { x1: -13.0, z1: 22.0, x2: -3.6, z2: 22.0, style: 'steel' },
  { x1: 3.6, z1: 22.0, x2: 13.0, z2: 22.0, style: 'steel' },
  { x1: -13.0, z1: 22.0, x2: -13.0, z2: 35.0, style: 'steel' },
  { x1: 13.0, z1: 22.0, x2: 13.0, z2: 35.0, style: 'steel' },
  { x1: -13.0, z1: 35.0, x2: 13.0, z2: 35.0, style: 'steel' },
];

export const BANQUET_SEATS: SeatTransform[] = [
  { x: 0, z: -6.95, yaw: 0 },
  { x: 0, z: 6.95, yaw: Math.PI },
  { x: -3.25, z: -3.9, yaw: Math.PI / 2 },
  { x: -3.25, z: -1.3, yaw: Math.PI / 2 },
  { x: -3.25, z: 1.3, yaw: Math.PI / 2 },
  { x: -3.25, z: 3.9, yaw: Math.PI / 2 },
  { x: 3.25, z: -3.9, yaw: -Math.PI / 2 },
  { x: 3.25, z: -1.3, yaw: -Math.PI / 2 },
  { x: 3.25, z: 1.3, yaw: -Math.PI / 2 },
  { x: 3.25, z: 3.9, yaw: -Math.PI / 2 },
];

export const FURNITURE_COLLIDERS: ObstacleBox[] = [
  { xMin: -2.15, xMax: 2.15, zMin: -5.85, zMax: 5.85 },
  ...BANQUET_SEATS.map((s) => ({ xMin: s.x - 0.36, xMax: s.x + 0.36, zMin: s.z - 0.36, zMax: s.z + 0.36 })),
  { xMin: -8.75, xMax: 8.75, zMin: -35.25, zMax: -34.75 },
  { xMin: -1.75, xMax: 1.75, zMin: -33.0, zMax: -31.3 },
  { xMin: -9.5, xMax: -4.5, zMin: 25.4, zMax: 31.6 },
  { xMin: 4.5, xMax: 9.5, zMin: 25.4, zMax: 31.6 },
  { xMin: -1.9, xMax: 1.9, zMin: 31.4, zMax: 35.0 },
  { xMin: -18.2, xMax: -14.8, zMin: -21.9, zMax: -20.5 },
  { xMin: -18.4, xMax: -15.8, zMin: 5.2, zMax: 8.0 },
  { xMin: -18.6, xMax: -16.9, zMin: -8.3, zMax: -6.7 },
  { xMin: 15.0, xMax: 18.4, zMin: 2.4, zMax: 7.2 },
  { xMin: 15.9, xMax: 19.1, zMin: -21.3, zMax: -19.3 },
  { xMin: 15.9, xMax: 19.1, zMin: -15.1, zMax: -13.1 },
  { xMin: -25.5, xMax: -25.0, zMin: -42.0, zMax: 34.0 },
  { xMin: 25.0, xMax: 25.5, zMin: -42.0, zMax: 34.0 },
  { xMin: -25.5, xMax: 25.5, zMin: -41.8, zMax: -41.3 },
  { xMin: -25.5, xMax: -13.0, zMin: 33.3, zMax: 33.8 },
  { xMin: 13.0, xMax: 25.5, zMin: 33.3, zMax: 33.8 },
];

export const WALL_COLLIDERS: ObstacleBox[] = buildWallColliders(SHIP_WALL_SEGMENTS);
export const SOLID_COLLIDERS: ObstacleBox[] = [...WALL_COLLIDERS, ...FURNITURE_COLLIDERS];

export const SALOON_SPAWNS: Array<{ x: number; z: number; yaw: number }> = [
  { x: 0, z: -8.6, yaw: 0 },
  { x: 0, z: 8.6, yaw: Math.PI },
  { x: -5.4, z: -5.2, yaw: Math.PI / 2 },
  { x: -5.4, z: -1.8, yaw: Math.PI / 2 },
  { x: -5.4, z: 1.8, yaw: Math.PI / 2 },
  { x: -5.4, z: 5.2, yaw: Math.PI / 2 },
  { x: 5.4, z: -5.2, yaw: -Math.PI / 2 },
  { x: 5.4, z: -1.8, yaw: -Math.PI / 2 },
  { x: 5.4, z: 1.8, yaw: -Math.PI / 2 },
  { x: 5.4, z: 5.2, yaw: -Math.PI / 2 },
];

export const EMERGENCY_BELL_POS = { x: 0, z: 0, radius: 3.4 };

export const DEFAULT_TASKS: ShipTask[] = [
  { id: 'task_helm', roomId: 'bridge', type: 'helm', labelEn: 'Calibrate Ship Helm & Compass', labelUr: 'Jahaz ka Compass Seedha Karein', x: 0, z: -30.2, completed: false },
  { id: 'task_radar', roomId: 'comms', type: 'radar', labelEn: 'Align Ocean Radio Frequency', labelUr: 'Radio Signal Milayein', x: -16.5, z: -19.5, completed: false },
  { id: 'task_medscan', roomId: 'medbay', type: 'medscan', labelEn: 'Submit Biometric Vitals Scan', labelUr: 'Medical Vitals Scan Karein', x: 13.5, z: -20.0, completed: false },
  { id: 'task_manifest', roomId: 'cargo', type: 'manifest', labelEn: 'Verify Cargo Hold Manifest', labelUr: 'Cargo Saman ki Ginti Karein', x: -16.5, z: -5.8, completed: false },
  { id: 'task_wires', roomId: 'galley', type: 'wires', labelEn: 'Reconnect Galley Power Junction', labelUr: 'Kitchen ki Taarein Jodein', x: 17.5, z: -5.5, completed: false },
  { id: 'task_valves', roomId: 'engine', type: 'valves', labelEn: 'Balance Boiler Steam Valves', labelUr: 'Engine Steam Valves Set Karein', x: 0, z: 30.2, completed: false },
  { id: 'task_fuel', roomId: 'engine', type: 'fuel', labelEn: 'Pour Fuel into Engine Reserve Tank', labelUr: 'Engine Tank mein Fuel Dalein', x: 10.5, z: 24.2, completed: false },
];

export const SHIP_VENTS: VentNode[] = [
  { id: 'vent_comms', roomId: 'comms', x: -18.0, z: -13.0, linksTo: ['vent_cargo', 'vent_medbay'] },
  { id: 'vent_medbay', roomId: 'medbay', x: 18.0, z: -13.0, linksTo: ['vent_comms', 'vent_galley'] },
  { id: 'vent_cargo', roomId: 'cargo', x: -18.0, z: 7.5, linksTo: ['vent_comms', 'vent_engine'] },
  { id: 'vent_galley', roomId: 'galley', x: 18.0, z: 7.5, linksTo: ['vent_medbay', 'vent_engine'] },
  { id: 'vent_engine', roomId: 'engine', x: 0, z: 24.5, linksTo: ['vent_cargo', 'vent_galley'] },
];

export const BOT_WAYPOINTS: Waypoint[] = [
  { id: 'saloon_n', x: 0, z: -8.8, neighbors: ['saloon_w', 'saloon_e', 'corridor_mid'] },
  { id: 'saloon_s', x: 0, z: 8.8, neighbors: ['saloon_w', 'saloon_e', 'aft_mid'] },
  { id: 'saloon_w', x: -6.2, z: 0, neighbors: ['saloon_n', 'saloon_s', 'cargo_mid'] },
  { id: 'saloon_e', x: 6.2, z: 0, neighbors: ['saloon_n', 'saloon_s', 'galley_mid'] },
  { id: 'corridor_mid', x: 0, z: -16.4, neighbors: ['saloon_n', 'bridge_mid', 'comms_mid', 'medbay_mid'] },
  { id: 'bridge_mid', x: 0, z: -27.5, neighbors: ['corridor_mid'] },
  { id: 'comms_mid', x: -15.2, z: -16.4, neighbors: ['corridor_mid'] },
  { id: 'medbay_mid', x: 14.0, z: -16.4, neighbors: ['corridor_mid'] },
  { id: 'cargo_mid', x: -14.2, z: 0, neighbors: ['saloon_w', 'cargo_task', 'deck_port_mid'] },
  { id: 'cargo_task', x: -15.5, z: -5.8, neighbors: ['cargo_mid'] },
  { id: 'galley_mid', x: 13.5, z: 0, neighbors: ['saloon_e', 'galley_task', 'deck_star_mid'] },
  { id: 'galley_task', x: 16.5, z: -5.5, neighbors: ['galley_mid'] },
  { id: 'aft_mid', x: 0, z: 17.0, neighbors: ['saloon_s', 'engine_entry'] },
  { id: 'engine_entry', x: 0, z: 24.5, neighbors: ['aft_mid', 'engine_back'] },
  { id: 'engine_back', x: 0, z: 29.8, neighbors: ['engine_entry'] },
  { id: 'deck_port_mid', x: -22.8, z: 0, neighbors: ['cargo_mid', 'deck_port_bow'] },
  { id: 'deck_port_bow', x: -22.8, z: -38.5, neighbors: ['deck_port_mid', 'deck_bow_center'] },
  { id: 'deck_bow_center', x: 0, z: -38.5, neighbors: ['deck_port_bow', 'deck_star_bow'] },
  { id: 'deck_star_bow', x: 22.8, z: -38.5, neighbors: ['deck_bow_center', 'deck_star_mid'] },
  { id: 'deck_star_mid', x: 22.8, z: 0, neighbors: ['galley_mid', 'deck_star_bow'] },
];

const SOVEREIGN_MAP: MapDefinition = {
  id: 'sovereign',
  nameEn: 'S.S. Sovereign',
  nameUr: 'S.S. Sovereign (Shahi Jahaz)',
  subtitleEn: 'Grand midnight ocean liner with luxury saloon & promenade',
  subtitleUr: 'Aadhi raat ka shahi samandari jahaz aur shahi dining hall',
  badgeColor: '#d4a353',
  skyColor: 0x2c68a8,
  fogColor: 0x4b87c2,
  fogDensity: 0.0048,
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
  boundsClamp: { xMin: -24.2, xMax: 24.2, zMin: -40.5, zMax: 34.2 },
  sabotageFixPoints: {
    lights: [{ id: 'fix_lights', roomId: 'cargo', x: -16.5, z: -5.8, fixed: false }],
    comms: [{ id: 'fix_comms', roomId: 'comms', x: -16.5, z: -19.5, fixed: false }],
    engine: [
      { id: 'fix_eng1', roomId: 'engine', x: -7, z: 24.5, fixed: false },
      { id: 'fix_eng2', roomId: 'engine', x: 7, z: 24.5, fixed: false },
    ],
    hull: [
      { id: 'fix_hull1', roomId: 'engine', x: -7, z: 24.5, fixed: false },
      { id: 'fix_hull2', roomId: 'engine', x: 7, z: 24.5, fixed: false },
    ],
    kraken: [
      { id: 'fix_kraken1', roomId: 'deck_bow', x: -12, z: -38.0, fixed: false },
      { id: 'fix_kraken2', roomId: 'deck_bow', x: 12, z: -38.0, fixed: false },
    ],
  },
  minimapOutlinePath: 'M -25 -36 L 0 -44 L 25 -36 L 25 34 L -25 34 Z',
  minimapRooms: [
    { x: -10, y: -12, w: 20, h: 24 },
    { x: -8.5, y: -35, w: 17, h: 12 },
    { x: -20, y: -23, w: 9, h: 12 },
    { x: 11, y: -23, w: 9, h: 12 },
    { x: -20, y: -9.5, w: 9, h: 19.5 },
    { x: 11, y: -9.5, w: 9, h: 19.5 },
    { x: -13, y: 22, w: 26, h: 13 },
  ],
};

// ============================================================================
// MAP 2: LEVIATHAN ABYSS (Deep-Sea Research Submarine)
// ============================================================================
const SUB_WALKABLE: ZoneBox[] = [
  { id: 'saloon', nameEn: 'Command Mess Hall', nameUr: 'Markazi Submarine Hall', xMin: -8.5, xMax: 8.5, zMin: -10.5, zMax: 10.5, indoor: true },
  { id: 'corridor', nameEn: 'Forward Pressure Spine', nameUr: 'Agli Pressure Tunnel', xMin: -3.2, xMax: 3.2, zMin: -23.8, zMax: -10.0, indoor: true },
  { id: 'corridor', nameEn: 'Mid-Sub Bulkhead Cross', nameUr: 'Markazi Cross Tunnel', xMin: -10.5, xMax: 10.5, zMin: -19.0, zMax: -14.5, indoor: true },
  { id: 'bridge', nameEn: 'Sonar & Torpedo Bow', nameUr: 'Sonar & Torpedo Control', xMin: -7.5, xMax: 7.5, zMin: -35.5, zMax: -23.2, indoor: true },
  { id: 'comms', nameEn: 'Hydrophone Array', nameUr: 'Hydrophone Radar Room', xMin: -18.5, xMax: -9.8, zMin: -22.0, zMax: -11.5, indoor: true },
  { id: 'medbay', nameEn: 'Decompression Clinic', nameUr: 'Submarine Clinic', xMin: 9.8, xMax: 18.5, zMin: -22.0, zMax: -11.5, indoor: true },
  { id: 'cargo', nameEn: 'Cryo Specimen Lab', nameUr: 'Cryo Lab', xMin: -18.5, xMax: -9.2, zMin: -8.5, zMax: 8.5, indoor: true },
  { id: 'corridor', nameEn: 'Port Hatchway', nameUr: 'Bayen Hatch', xMin: -9.8, xMax: -8.0, zMin: -2.5, zMax: 2.5, indoor: true },
  { id: 'galley', nameEn: 'Dive Airlock & Galley', nameUr: 'Airlock & Kitchen', xMin: 9.2, xMax: 18.5, zMin: -8.5, zMax: 8.5, indoor: true },
  { id: 'corridor', nameEn: 'Starboard Hatchway', nameUr: 'Dayen Hatch', xMin: 8.0, xMax: 9.8, zMin: -2.5, zMax: 2.5, indoor: true },
  { id: 'corridor', nameEn: 'Reactor Spine', nameUr: 'Reactor Tunnel', xMin: -3.2, xMax: 3.2, zMin: 10.0, zMax: 21.5, indoor: true },
  { id: 'engine', nameEn: 'Abyssal Reactor Core', nameUr: 'Nuclear Reactor Bay', xMin: -10.5, xMax: 10.5, zMin: 21.0, zMax: 33.5, indoor: true },
];

const SUB_WALLS: WallSegment[] = [
  // Central Command Mess Hall
  { x1: -8.5, z1: -10.5, x2: -3.2, z2: -10.5, style: 'steel' },
  { x1: 3.2, z1: -10.5, x2: 8.5, z2: -10.5, style: 'steel' },
  { x1: -8.5, z1: 10.5, x2: -3.2, z2: 10.5, style: 'steel' },
  { x1: 3.2, z1: 10.5, x2: 8.5, z2: 10.5, style: 'steel' },
  { x1: -8.5, z1: -10.5, x2: -8.5, z2: -2.5, style: 'steel' },
  { x1: -8.5, z1: 2.5, x2: -8.5, z2: 10.5, style: 'steel' },
  { x1: 8.5, z1: -10.5, x2: 8.5, z2: -2.5, style: 'steel' },
  { x1: 8.5, z1: 2.5, x2: 8.5, z2: 10.5, style: 'steel' },
  // Forward & Cross Spine
  { x1: -3.2, z1: -23.5, x2: -3.2, z2: -19.0, style: 'steel' },
  { x1: 3.2, z1: -23.5, x2: 3.2, z2: -19.0, style: 'steel' },
  { x1: -3.2, z1: -14.5, x2: -3.2, z2: -10.5, style: 'steel' },
  { x1: 3.2, z1: -14.5, x2: 3.2, z2: -10.5, style: 'steel' },
  { x1: -9.8, z1: -19.0, x2: -3.2, z2: -19.0, style: 'steel' },
  { x1: 3.2, z1: -19.0, x2: 9.8, z2: -19.0, style: 'steel' },
  { x1: -9.8, z1: -14.5, x2: -3.2, z2: -14.5, style: 'steel' },
  { x1: 3.2, z1: -14.5, x2: 9.8, z2: -14.5, style: 'steel' },
  // Hydrophone Array (NW)
  { x1: -18.5, z1: -22.0, x2: -9.8, z2: -22.0, style: 'steel' },
  { x1: -18.5, z1: -11.5, x2: -9.8, z2: -11.5, style: 'steel' },
  { x1: -18.5, z1: -22.0, x2: -18.5, z2: -11.5, style: 'steel' },
  { x1: -9.8, z1: -22.0, x2: -9.8, z2: -19.0, style: 'steel' },
  { x1: -9.8, z1: -14.5, x2: -9.8, z2: -11.5, style: 'steel' },
  // Decompression Clinic (NE)
  { x1: 9.8, z1: -22.0, x2: 18.5, z2: -22.0, style: 'cream' },
  { x1: 9.8, z1: -11.5, x2: 18.5, z2: -11.5, style: 'cream' },
  { x1: 18.5, z1: -22.0, x2: 18.5, z2: -11.5, style: 'cream' },
  { x1: 9.8, z1: -22.0, x2: 9.8, z2: -19.0, style: 'cream' },
  { x1: 9.8, z1: -14.5, x2: 9.8, z2: -11.5, style: 'cream' },
  // Cryo Specimen Lab (W)
  { x1: -18.5, z1: -8.5, x2: -9.2, z2: -8.5, style: 'steel' },
  { x1: -18.5, z1: 8.5, x2: -9.2, z2: 8.5, style: 'steel' },
  { x1: -18.5, z1: -8.5, x2: -18.5, z2: 8.5, style: 'steel' },
  { x1: -9.2, z1: -8.5, x2: -9.2, z2: -2.5, style: 'steel' },
  { x1: -9.2, z1: 2.5, x2: -9.2, z2: 8.5, style: 'steel' },
  // Dive Airlock & Galley (E)
  { x1: 9.2, z1: -8.5, x2: 18.5, z2: -8.5, style: 'steel' },
  { x1: 9.2, z1: 8.5, x2: 18.5, z2: 8.5, style: 'steel' },
  { x1: 18.5, z1: -8.5, x2: 18.5, z2: 8.5, style: 'steel' },
  { x1: 9.2, z1: -8.5, x2: 9.2, z2: -2.5, style: 'steel' },
  { x1: 9.2, z1: 2.5, x2: 9.2, z2: 8.5, style: 'steel' },
  // Torpedo & Sonar Bow
  { x1: -7.5, z1: -23.2, x2: -3.2, z2: -23.2, style: 'steel' },
  { x1: 3.2, z1: -23.2, x2: 7.5, z2: -23.2, style: 'steel' },
  { x1: -7.5, z1: -35.5, x2: -7.5, z2: -23.2, style: 'steel' },
  { x1: 7.5, z1: -35.5, x2: 7.5, z2: -23.2, style: 'steel' },
  { x1: -7.5, z1: -35.5, x2: 7.5, z2: -35.5, style: 'steel' },
  // Reactor Spine & Nuclear Core (Aft)
  { x1: -3.2, z1: 10.5, x2: -3.2, z2: 21.0, style: 'steel' },
  { x1: 3.2, z1: 10.5, x2: 3.2, z2: 21.0, style: 'steel' },
  { x1: -10.5, z1: 21.0, x2: -3.2, z2: 21.0, style: 'steel' },
  { x1: 3.2, z1: 21.0, x2: 10.5, z2: 21.0, style: 'steel' },
  { x1: -10.5, z1: 21.0, x2: -10.5, z2: 33.5, style: 'steel' },
  { x1: 10.5, z1: 21.0, x2: 10.5, z2: 33.5, style: 'steel' },
  { x1: -10.5, z1: 33.5, x2: 10.5, z2: 33.5, style: 'steel' },
];

const SUB_SEATS: SeatTransform[] = [
  { x: 0, z: -6.2, yaw: 0 },
  { x: 0, z: 6.2, yaw: Math.PI },
  { x: -3.1, z: -3.6, yaw: Math.PI / 2 },
  { x: -3.1, z: -1.2, yaw: Math.PI / 2 },
  { x: -3.1, z: 1.2, yaw: Math.PI / 2 },
  { x: -3.1, z: 3.6, yaw: Math.PI / 2 },
  { x: 3.1, z: -3.6, yaw: -Math.PI / 2 },
  { x: 3.1, z: -1.2, yaw: -Math.PI / 2 },
  { x: 3.1, z: 1.2, yaw: -Math.PI / 2 },
  { x: 3.1, z: 3.6, yaw: -Math.PI / 2 },
];

const SUB_FURNITURE: ObstacleBox[] = [
  { xMin: -2.0, xMax: 2.0, zMin: -5.2, zMax: 5.2 },
  ...SUB_SEATS.map((s) => ({ xMin: s.x - 0.36, xMax: s.x + 0.36, zMin: s.z - 0.36, zMax: s.z + 0.36 })),
  // Torpedo tubes / sonar desk
  { xMin: -1.6, xMax: 1.6, zMin: -34.2, zMax: -32.6 },
  // Central Glowing Reactor Core (players walk all around it!)
  { xMin: -2.3, xMax: 2.3, zMin: 26.2, zMax: 30.2 },
  // Hydrophone Console
  { xMin: -17.2, xMax: -14.2, zMin: -21.2, zMax: -19.8 },
  // Cryo tanks
  { xMin: -17.2, xMax: -15.4, zMin: -7.2, zMax: -5.2 },
  // Galley console
  { xMin: 14.5, xMax: 17.5, zMin: 2.8, zMax: 6.8 },
  // Clinic beds
  { xMin: 14.8, xMax: 17.6, zMin: -20.8, zMax: -18.8 },
];

const SUBMERSIBLE_MAP: MapDefinition = {
  id: 'submersible',
  nameEn: 'Leviathan Abyss',
  nameUr: 'Leviathan Submarine',
  subtitleEn: 'Pressurized deep-ocean submarine with glowing nuclear reactor core',
  subtitleUr: 'Gehre samandar ki submarine aur chamakta nuclear reactor',
  badgeColor: '#06b6d4',
  skyColor: 0x06385e,
  fogColor: 0x084875,
  fogDensity: 0.008,
  oceanColor: 0x0b5882,
  walkableZones: SUB_WALKABLE,
  wallSegments: SUB_WALLS,
  furnitureColliders: SUB_FURNITURE,
  solidColliders: [...buildWallColliders(SUB_WALLS), ...SUB_FURNITURE],
  banquetSeats: SUB_SEATS,
  saloonSpawns: [
    { x: 0, z: -7.8, yaw: 0 },
    { x: 0, z: 7.8, yaw: Math.PI },
    { x: -4.9, z: -4.8, yaw: Math.PI / 2 },
    { x: -4.9, z: -1.6, yaw: Math.PI / 2 },
    { x: -4.9, z: 1.6, yaw: Math.PI / 2 },
    { x: -4.9, z: 4.8, yaw: Math.PI / 2 },
    { x: 4.9, z: -4.8, yaw: -Math.PI / 2 },
    { x: 4.9, z: -1.6, yaw: -Math.PI / 2 },
    { x: 4.9, z: 1.6, yaw: -Math.PI / 2 },
    { x: 4.9, z: 4.8, yaw: -Math.PI / 2 },
  ],
  emergencyBellPos: { x: 0, z: 0, radius: 3.3 },
  tasks: [
    { id: 'task_helm', roomId: 'bridge', type: 'helm', labelEn: 'Aim Torpedo & Dive Rudders', labelUr: 'Submarine Rudder Set Karein', x: 0, z: -30.5, completed: false },
    { id: 'task_radar', roomId: 'comms', type: 'radar', labelEn: 'Ping Deep-Sea Hydrophone', labelUr: 'Sonar Signal Check Karein', x: -15.5, z: -18.5, completed: false },
    { id: 'task_medscan', roomId: 'medbay', type: 'medscan', labelEn: 'Check Oxygen Decompression', labelUr: 'Oxygen Level Scan Karein', x: 13.5, z: -18.5, completed: false },
    { id: 'task_manifest', roomId: 'cargo', type: 'manifest', labelEn: 'Log Cryo Specimen Pods', labelUr: 'Cryo Tanks Check Karein', x: -15.0, z: 4.5, completed: false },
    { id: 'task_wires', roomId: 'galley', type: 'wires', labelEn: 'Seal Airlock Power Circuits', labelUr: 'Airlock Ki Taarein Jodein', x: 15.0, z: -4.5, completed: false },
    { id: 'task_valves', roomId: 'engine', type: 'valves', labelEn: 'Cool Abyssal Reactor Valves', labelUr: 'Reactor Valves Thanda Karein', x: 0, z: 23.2, completed: false },
    { id: 'task_fuel', roomId: 'engine', type: 'fuel', labelEn: 'Refuel Abyssal Backup Turbine', labelUr: 'Submarine Tank mein Fuel Dalein', x: 6.8, z: 27.5, completed: false },
  ],
  vents: [
    { id: 'vent_comms', roomId: 'comms', x: -16.5, z: -13.0, linksTo: ['vent_cargo', 'vent_medbay'] },
    { id: 'vent_medbay', roomId: 'medbay', x: 16.5, z: -13.0, linksTo: ['vent_comms', 'vent_galley'] },
    { id: 'vent_cargo', roomId: 'cargo', x: -16.5, z: 6.5, linksTo: ['vent_comms', 'vent_engine'] },
    { id: 'vent_galley', roomId: 'galley', x: 16.5, z: 6.5, linksTo: ['vent_medbay', 'vent_engine'] },
    { id: 'vent_engine', roomId: 'engine', x: -6.5, z: 24.5, linksTo: ['vent_cargo', 'vent_galley'] },
  ],
  waypoints: [
    { id: 'saloon_n', x: 0, z: -7.8, neighbors: ['saloon_w', 'saloon_e', 'corridor_mid'] },
    { id: 'saloon_s', x: 0, z: 7.8, neighbors: ['saloon_w', 'saloon_e', 'aft_mid'] },
    { id: 'saloon_w', x: -5.5, z: 0, neighbors: ['saloon_n', 'saloon_s', 'cargo_mid'] },
    { id: 'saloon_e', x: 5.5, z: 0, neighbors: ['saloon_n', 'saloon_s', 'galley_mid'] },
    { id: 'corridor_mid', x: 0, z: -16.7, neighbors: ['saloon_n', 'bridge_mid', 'comms_mid', 'medbay_mid'] },
    { id: 'bridge_mid', x: 0, z: -28.5, neighbors: ['corridor_mid'] },
    { id: 'comms_mid', x: -13.8, z: -16.7, neighbors: ['corridor_mid'] },
    { id: 'medbay_mid', x: 13.8, z: -16.7, neighbors: ['corridor_mid'] },
    { id: 'cargo_mid', x: -13.5, z: 0, neighbors: ['saloon_w', 'cargo_task'] },
    { id: 'cargo_task', x: -14.8, z: 4.5, neighbors: ['cargo_mid'] },
    { id: 'galley_mid', x: 13.5, z: 0, neighbors: ['saloon_e', 'galley_task'] },
    { id: 'galley_task', x: 14.8, z: -4.5, neighbors: ['galley_mid'] },
    { id: 'aft_mid', x: 0, z: 16.0, neighbors: ['saloon_s', 'engine_entry'] },
    { id: 'engine_entry', x: 0, z: 23.2, neighbors: ['aft_mid', 'engine_left', 'engine_right'] },
    { id: 'engine_left', x: -6.2, z: 28.0, neighbors: ['engine_entry'] },
    { id: 'engine_right', x: 6.2, z: 28.0, neighbors: ['engine_entry'] },
  ],
  boundsClamp: { xMin: -18.0, xMax: 18.0, zMin: -35.0, zMax: 33.0 },
  sabotageFixPoints: {
    lights: [{ id: 'fix_lights', roomId: 'cargo', x: -15.0, z: 4.5, fixed: false }],
    comms: [{ id: 'fix_comms', roomId: 'comms', x: -15.5, z: -18.5, fixed: false }],
    engine: [
      { id: 'fix_eng1', roomId: 'engine', x: -6.2, z: 24.5, fixed: false },
      { id: 'fix_eng2', roomId: 'engine', x: 6.2, z: 24.5, fixed: false },
    ],
    hull: [
      { id: 'fix_hull1', roomId: 'engine', x: -6.2, z: 24.5, fixed: false },
      { id: 'fix_hull2', roomId: 'engine', x: 6.2, z: 24.5, fixed: false },
    ],
    kraken: [
      { id: 'fix_kraken1', roomId: 'engine', x: -6.2, z: 24.5, fixed: false },
      { id: 'fix_kraken2', roomId: 'engine', x: 6.2, z: 24.5, fixed: false },
    ],
  },
  minimapOutlinePath: 'M -10 -36 Q 0 -42 10 -36 L 19 -22 L 19 20 L 11 34 L -11 34 L -19 20 L -19 -22 Z',
  minimapRooms: [
    { x: -8.5, y: -10.5, w: 17, h: 21 },
    { x: -7.5, y: -35.5, w: 15, h: 12.3 },
    { x: -18.5, y: -22, w: 8.7, h: 10.5 },
    { x: 9.8, y: -22, w: 8.7, h: 10.5 },
    { x: -18.5, y: -8.5, w: 9.3, h: 17 },
    { x: 9.2, y: -8.5, w: 9.3, h: 17 },
    { x: -10.5, y: 21, w: 21, h: 12.5 },
  ],
};

// ============================================================================
// MAP 3: BLACK KRAKEN GALLEON (Haunted Stormy Pirate Galleon)
// ============================================================================
const GALLEON_WALKABLE: ZoneBox[] = [
  { id: 'saloon', nameEn: 'Corsair Feast Deck', nameUr: 'Qazzaq Shahi Hall', xMin: -9.5, xMax: 9.5, zMin: -11.5, zMax: 11.5, indoor: true },
  { id: 'corridor', nameEn: 'Main Mast Passage', nameUr: 'Agla Mast Rasta', xMin: -3.4, xMax: 3.4, zMin: -23.0, zMax: -11.0, indoor: false },
  { id: 'corridor', nameEn: 'Quarter Crossing', nameUr: 'Markazi Deck', xMin: -10.5, xMax: 10.5, zMin: -18.5, zMax: -14.0, indoor: false },
  { id: 'bridge', nameEn: 'Forecastle Helm', nameUr: 'Agla Helm Deck', xMin: -8.2, xMax: 8.2, zMin: -34.5, zMax: -22.5, indoor: false },
  { id: 'comms', nameEn: 'Cartographer Chartroom', nameUr: 'Naqsha Room', xMin: -19.2, xMax: -10.2, zMin: -22.5, zMax: -11.0, indoor: true },
  { id: 'medbay', nameEn: 'Ship Apothecary', nameUr: 'Hakeem Khana', xMin: 10.2, xMax: 19.2, zMin: -22.5, zMax: -11.0, indoor: true },
  { id: 'cargo', nameEn: 'Treasure Vault & Brig', nameUr: 'Khazana Godam', xMin: -19.2, xMax: -10.2, zMin: -9.2, zMax: 9.5, indoor: true },
  { id: 'corridor', nameEn: 'Port Timber Arch', nameUr: 'Bayen Rasta', xMin: -10.8, xMax: -8.8, zMin: -2.6, zMax: 2.6, indoor: true },
  { id: 'galley', nameEn: 'Rum Galley', nameUr: 'Qazzaq Kitchen', xMin: 10.2, xMax: 19.2, zMin: -9.2, zMax: 9.5, indoor: true },
  { id: 'corridor', nameEn: 'Starboard Timber Arch', nameUr: 'Dayen Rasta', xMin: 8.8, xMax: 10.8, zMin: -2.6, zMax: 2.6, indoor: true },
  { id: 'corridor', nameEn: 'Stern Powder Gangway', nameUr: 'Barood Rasta', xMin: -3.4, xMax: 3.4, zMin: 11.0, zMax: 22.0, indoor: true },
  { id: 'engine', nameEn: 'Cannon & Powder Hold', nameUr: 'Top Khana (Cannons)', xMin: -12.0, xMax: 12.0, zMin: 21.5, zMax: 33.5, indoor: true },
  { id: 'deck_port', nameEn: 'Port Gunwale', nameUr: 'Bayen Top Deck', xMin: -23.8, xMax: -19.4, zMin: -36.0, zMax: 32.0, indoor: false },
  { id: 'deck_starboard', nameEn: 'Starboard Gunwale', nameUr: 'Dayen Top Deck', xMin: 19.4, xMax: 23.8, zMin: -36.0, zMax: 32.0, indoor: false },
  { id: 'deck_bow', nameEn: 'Bowsprit Prow', nameUr: 'Agla Samandari Prow', xMin: -23.8, xMax: 23.8, zMin: -40.0, zMax: -34.8, indoor: false },
  { id: 'corridor', nameEn: 'Port Deck Gate', nameUr: 'Port Gate', xMin: -20.0, xMax: -18.5, zMin: -2.2, zMax: 2.2, indoor: false },
  { id: 'corridor', nameEn: 'Starboard Deck Gate', nameUr: 'Starboard Gate', xMin: 18.5, xMax: 20.0, zMin: -2.2, zMax: 2.2, indoor: false },
];

const GALLEON_WALLS: WallSegment[] = [
  // Corsair Saloon walls
  { x1: -9.5, z1: -11.5, x2: -3.4, z2: -11.5, style: 'mahogany' },
  { x1: 3.4, z1: -11.5, x2: 9.5, z2: -11.5, style: 'mahogany' },
  { x1: -9.5, z1: 11.5, x2: -3.4, z2: 11.5, style: 'mahogany' },
  { x1: 3.4, z1: 11.5, x2: 9.5, z2: 11.5, style: 'mahogany' },
  { x1: -9.5, z1: -11.5, x2: -9.5, z2: -2.6, style: 'mahogany' },
  { x1: -9.5, z1: 2.6, x2: -9.5, z2: 11.5, style: 'mahogany' },
  { x1: 9.5, z1: -11.5, x2: 9.5, z2: -2.6, style: 'mahogany' },
  { x1: 9.5, z1: 2.6, x2: 9.5, z2: 11.5, style: 'mahogany' },
  // Chartroom (NW)
  { x1: -19.2, z1: -22.5, x2: -10.2, z2: -22.5, style: 'mahogany' },
  { x1: -19.2, z1: -11.0, x2: -10.2, z2: -11.0, style: 'mahogany' },
  { x1: -19.2, z1: -22.5, x2: -19.2, z2: -11.0, style: 'mahogany' },
  { x1: -10.2, z1: -22.5, x2: -10.2, z2: -18.5, style: 'mahogany' },
  { x1: -10.2, z1: -14.0, x2: -10.2, z2: -11.0, style: 'mahogany' },
  // Apothecary (NE)
  { x1: 10.2, z1: -22.5, x2: 19.2, z2: -22.5, style: 'cream' },
  { x1: 10.2, z1: -11.0, x2: 19.2, z2: -11.0, style: 'cream' },
  { x1: 19.2, z1: -22.5, x2: 19.2, z2: -11.0, style: 'cream' },
  { x1: 10.2, z1: -22.5, x2: 10.2, z2: -18.5, style: 'cream' },
  { x1: 10.2, z1: -14.0, x2: 10.2, z2: -11.0, style: 'cream' },
  // Treasure Vault (W)
  { x1: -19.2, z1: -9.2, x2: -10.2, z2: -9.2, style: 'mahogany' },
  { x1: -19.2, z1: 9.5, x2: -10.2, z2: 9.5, style: 'mahogany' },
  { x1: -19.2, z1: -9.2, x2: -19.2, z2: -2.2, style: 'mahogany' },
  { x1: -19.2, z1: 2.2, x2: -19.2, z2: 9.5, style: 'mahogany' },
  { x1: -10.2, z1: -9.2, x2: -10.2, z2: -2.6, style: 'mahogany' },
  { x1: -10.2, z1: 2.6, x2: -10.2, z2: 9.5, style: 'mahogany' },
  // Rum Galley (E)
  { x1: 10.2, z1: -9.2, x2: 19.2, z2: -9.2, style: 'mahogany' },
  { x1: 10.2, z1: 9.5, x2: 19.2, z2: 9.5, style: 'mahogany' },
  { x1: 19.2, z1: -9.2, x2: 19.2, z2: -2.2, style: 'mahogany' },
  { x1: 19.2, z1: 2.2, x2: 19.2, z2: 9.5, style: 'mahogany' },
  { x1: 10.2, z1: -9.2, x2: 10.2, z2: -2.6, style: 'mahogany' },
  { x1: 10.2, z1: 2.6, x2: 10.2, z2: 9.5, style: 'mahogany' },
  // Forecastle Helm (Low half-railing boundaries handled via furniture + timber sides)
  { x1: -8.2, z1: -22.5, x2: -3.4, z2: -22.5, style: 'mahogany' },
  { x1: 3.4, z1: -22.5, x2: 8.2, z2: -22.5, style: 'mahogany' },
  { x1: -8.2, z1: -34.5, x2: -8.2, z2: -22.5, style: 'mahogany' },
  { x1: 8.2, z1: -34.5, x2: 8.2, z2: -22.5, style: 'mahogany' },
  // Stern Gangway & Cannon Powder Hold
  { x1: -3.4, z1: 11.5, x2: -3.4, z2: 21.5, style: 'mahogany' },
  { x1: 3.4, z1: 11.5, x2: 3.4, z2: 21.5, style: 'mahogany' },
  { x1: -12.0, z1: 21.5, x2: -3.4, z2: 21.5, style: 'mahogany' },
  { x1: 3.4, z1: 21.5, x2: 12.0, z2: 21.5, style: 'mahogany' },
  { x1: -12.0, z1: 21.5, x2: -12.0, z2: 33.5, style: 'mahogany' },
  { x1: 12.0, z1: 21.5, x2: 12.0, z2: 33.5, style: 'mahogany' },
  { x1: -12.0, z1: 33.5, x2: 12.0, z2: 33.5, style: 'mahogany' },
];

const GALLEON_FURNITURE: ObstacleBox[] = [
  { xMin: -2.15, xMax: 2.15, zMin: -5.85, zMax: 5.85 },
  ...BANQUET_SEATS.map((s) => ({ xMin: s.x - 0.36, xMax: s.x + 0.36, zMin: s.z - 0.36, zMax: s.z + 0.36 })),
  // Forecastle helm pedestal & front timber railing
  { xMin: -8.4, xMax: 8.4, zMin: -34.8, zMax: -34.3 },
  { xMin: -1.6, xMax: 1.6, zMin: -32.2, zMax: -30.8 },
  // Center wooden mast trunk collider in North crossing
  { xMin: -0.9, xMax: 0.9, zMin: -20.2, zMax: -18.8 },
  // Treasure chests in Vault (W)
  { xMin: -17.5, xMax: -14.8, zMin: 5.0, zMax: 7.8 },
  // Cannons in Powder Hold (Aft)
  { xMin: -10.5, xMax: -6.5, zMin: 26.0, zMax: 29.8 },
  { xMin: 6.5, xMax: 10.5, zMin: 26.0, zMax: 29.8 },
  // Outer Gunwale Bulwarks
  { xMin: -24.1, xMax: -23.6, zMin: -40.5, zMax: 32.5 },
  { xMin: 23.6, xMax: 24.1, zMin: -40.5, zMax: 32.5 },
  { xMin: -24.1, xMax: 24.1, zMin: -40.3, zMax: -39.8 },
  { xMin: -24.1, xMax: -12.0, zMin: 31.8, zMax: 32.3 },
  { xMin: 12.0, xMax: 24.1, zMin: 31.8, zMax: 32.3 },
];

const GALLEON_MAP: MapDefinition = {
  id: 'galleon',
  nameEn: 'Black Kraken',
  nameUr: 'Kala Kraken (Qazzaq Jahaz)',
  subtitleEn: 'Stormy haunted pirate galleon with cannon deck & treasure hold',
  subtitleUr: 'Toofani qazzaq jahaz, top khana aur sone ka khazana',
  badgeColor: '#f97316',
  skyColor: 0x3b4d78,
  fogColor: 0x5c688f,
  fogDensity: 0.0052,
  oceanColor: 0x106482,
  walkableZones: GALLEON_WALKABLE,
  wallSegments: GALLEON_WALLS,
  furnitureColliders: GALLEON_FURNITURE,
  solidColliders: [...buildWallColliders(GALLEON_WALLS), ...GALLEON_FURNITURE],
  banquetSeats: BANQUET_SEATS,
  saloonSpawns: SALOON_SPAWNS,
  emergencyBellPos: EMERGENCY_BELL_POS,
  tasks: [
    { id: 'task_helm', roomId: 'bridge', type: 'helm', labelEn: "Steer Kraken's Oak Wheel", labelUr: 'Qazzaq Jahaz ka Chakka Ghumayein', x: 0, z: -29.2, completed: false },
    { id: 'task_radar', roomId: 'comms', type: 'radar', labelEn: 'Decode Cursed Sea Chart', labelUr: 'Samandari Naqsha Parhein', x: -15.5, z: -18.5, completed: false },
    { id: 'task_medscan', roomId: 'medbay', type: 'medscan', labelEn: 'Brew Apothecary Remedy', labelUr: 'Dawai Tayyar Karein', x: 14.5, z: -18.5, completed: false },
    { id: 'task_manifest', roomId: 'cargo', type: 'manifest', labelEn: 'Count Gold Treasure Chests', labelUr: 'Sone ke Sandook Ginein', x: -15.5, z: -5.5, completed: false },
    { id: 'task_wires', roomId: 'galley', type: 'wires', labelEn: 'Light Storm Deck Lanterns', labelUr: 'Toofani Lalten Jalayein', x: 16.0, z: -5.0, completed: false },
    { id: 'task_valves', roomId: 'engine', type: 'valves', labelEn: 'Prime Broadside Cannons', labelUr: 'Topon ka Barood Check Karein', x: 0, z: 28.5, completed: false },
    { id: 'task_fuel', roomId: 'engine', type: 'fuel', labelEn: 'Pour Lantern & Furnace Fuel', labelUr: 'Jahaz Tank mein Fuel Dalein', x: 8.2, z: 23.6, completed: false },
  ],
  vents: [
    { id: 'vent_comms', roomId: 'comms', x: -16.8, z: -13.0, linksTo: ['vent_cargo', 'vent_medbay'] },
    { id: 'vent_medbay', roomId: 'medbay', x: 16.8, z: -13.0, linksTo: ['vent_comms', 'vent_galley'] },
    { id: 'vent_cargo', roomId: 'cargo', x: -16.8, z: 7.0, linksTo: ['vent_comms', 'vent_engine'] },
    { id: 'vent_galley', roomId: 'galley', x: 16.8, z: 7.0, linksTo: ['vent_medbay', 'vent_engine'] },
    { id: 'vent_engine', roomId: 'engine', x: 0, z: 24.0, linksTo: ['vent_cargo', 'vent_galley'] },
  ],
  waypoints: [
    { id: 'saloon_n', x: 0, z: -8.6, neighbors: ['saloon_w', 'saloon_e', 'corridor_mid'] },
    { id: 'saloon_s', x: 0, z: 8.6, neighbors: ['saloon_w', 'saloon_e', 'aft_mid'] },
    { id: 'saloon_w', x: -6.0, z: 0, neighbors: ['saloon_n', 'saloon_s', 'cargo_mid'] },
    { id: 'saloon_e', x: 6.0, z: 0, neighbors: ['saloon_n', 'saloon_s', 'galley_mid'] },
    { id: 'corridor_mid', x: 0, z: -16.2, neighbors: ['saloon_n', 'bridge_mid', 'comms_mid', 'medbay_mid'] },
    { id: 'bridge_mid', x: 0, z: -27.2, neighbors: ['corridor_mid'] },
    { id: 'comms_mid', x: -14.5, z: -16.2, neighbors: ['corridor_mid'] },
    { id: 'medbay_mid', x: 14.5, z: -16.2, neighbors: ['corridor_mid'] },
    { id: 'cargo_mid', x: -14.0, z: 0, neighbors: ['saloon_w', 'cargo_task', 'deck_port_mid'] },
    { id: 'cargo_task', x: -15.5, z: -5.5, neighbors: ['cargo_mid'] },
    { id: 'galley_mid', x: 14.0, z: 0, neighbors: ['saloon_e', 'galley_task', 'deck_star_mid'] },
    { id: 'galley_task', x: 16.0, z: -5.0, neighbors: ['galley_mid'] },
    { id: 'aft_mid', x: 0, z: 16.5, neighbors: ['saloon_s', 'engine_entry'] },
    { id: 'engine_entry', x: 0, z: 24.0, neighbors: ['aft_mid', 'engine_back'] },
    { id: 'engine_back', x: 0, z: 28.5, neighbors: ['engine_entry'] },
    { id: 'deck_port_mid', x: -21.6, z: 0, neighbors: ['cargo_mid', 'deck_port_bow'] },
    { id: 'deck_port_bow', x: -21.6, z: -37.2, neighbors: ['deck_port_mid', 'deck_bow_center'] },
    { id: 'deck_bow_center', x: 0, z: -37.2, neighbors: ['deck_port_bow', 'deck_star_bow'] },
    { id: 'deck_star_bow', x: 21.6, z: -37.2, neighbors: ['deck_bow_center', 'deck_star_mid'] },
    { id: 'deck_star_mid', x: 21.6, z: 0, neighbors: ['galley_mid', 'deck_star_bow'] },
  ],
  boundsClamp: { xMin: -23.0, xMax: 23.0, zMin: -39.2, zMax: 32.5 },
  sabotageFixPoints: {
    lights: [{ id: 'fix_lights', roomId: 'cargo', x: -15.5, z: -5.5, fixed: false }],
    comms: [{ id: 'fix_comms', roomId: 'comms', x: -15.5, z: -18.5, fixed: false }],
    engine: [
      { id: 'fix_eng1', roomId: 'engine', x: -5.5, z: 24.0, fixed: false },
      { id: 'fix_eng2', roomId: 'engine', x: 5.5, z: 24.0, fixed: false },
    ],
    hull: [
      { id: 'fix_hull1', roomId: 'engine', x: -5.5, z: 24.0, fixed: false },
      { id: 'fix_hull2', roomId: 'engine', x: 5.5, z: 24.0, fixed: false },
    ],
    kraken: [
      { id: 'fix_kraken1', roomId: 'deck_bow', x: -12, z: -37.2, fixed: false },
      { id: 'fix_kraken2', roomId: 'deck_bow', x: 12, z: -37.2, fixed: false },
    ],
  },
  minimapOutlinePath: 'M -24 -35 L 0 -43 L 24 -35 L 24 32 L -24 32 Z',
  minimapRooms: [
    { x: -9.5, y: -11.5, w: 19, h: 23 },
    { x: -8.2, y: -34.5, w: 16.4, h: 12 },
    { x: -19.2, y: -22.5, w: 9, h: 11.5 },
    { x: 10.2, y: -22.5, w: 9, h: 11.5 },
    { x: -19.2, y: -9.2, w: 9, h: 18.7 },
    { x: 10.2, y: -9.2, w: 9, h: 18.7 },
    { x: -12, y: 21.5, w: 24, h: 12 },
  ],
};

const ISLAND_WALKABLE: ZoneBox[] = [
  { id: 'saloon', nameEn: 'Harbor Tavern', nameUr: 'Bandar-gah Tavern', xMin: -10.0, xMax: 10.0, zMin: -11.0, zMax: 11.0, indoor: true },
  { id: 'corridor', nameEn: 'Palm Boardwalk', nameUr: 'Khajoor Rasta', xMin: -3.8, xMax: 3.8, zMin: -23.0, zMax: -10.5, indoor: false },
  { id: 'corridor', nameEn: 'Market Crosswalk', nameUr: 'Bazaar Rasta', xMin: -11.2, xMax: 11.2, zMin: -18.5, zMax: -14.0, indoor: false },
  { id: 'bridge', nameEn: 'Cliff Lighthouse', nameUr: 'Roshni Minar', xMin: -8.0, xMax: 8.0, zMin: -35.0, zMax: -22.5, indoor: true },
  { id: 'comms', nameEn: 'Signal Tower', nameUr: 'Ishara Tower', xMin: -19.8, xMax: -10.5, zMin: -22.5, zMax: -11.0, indoor: true },
  { id: 'medbay', nameEn: 'Island Herbalist', nameUr: 'Jazeere ka Hakeem', xMin: 10.5, xMax: 19.8, zMin: -22.5, zMax: -11.0, indoor: true },
  { id: 'cargo', nameEn: 'Smuggler Dock', nameUr: 'Smuggler Godi', xMin: -19.8, xMax: -10.5, zMin: -9.5, zMax: 9.5, indoor: false },
  { id: 'corridor', nameEn: 'West Pier Gate', nameUr: 'Maghribi Rasta', xMin: -11.2, xMax: -9.2, zMin: -2.8, zMax: 2.8, indoor: false },
  { id: 'galley', nameEn: 'Beach Grill & Rum', nameUr: 'Sahil Kitchen', xMin: 10.5, xMax: 19.8, zMin: -9.5, zMax: 9.5, indoor: false },
  { id: 'corridor', nameEn: 'East Pier Gate', nameUr: 'Mashriqi Rasta', xMin: 9.2, xMax: 11.2, zMin: -2.8, zMax: 2.8, indoor: false },
  { id: 'corridor', nameEn: 'Jungle Shortcut', nameUr: 'Jungle Rasta', xMin: -3.8, xMax: 3.8, zMin: 10.5, zMax: 21.8, indoor: false },
  { id: 'engine', nameEn: 'Sunken Treasure Cove', nameUr: 'Khazana Ghaar', xMin: -12.5, xMax: 12.5, zMin: 21.2, zMax: 34.0, indoor: true },
  { id: 'deck_port', nameEn: 'West Beach', nameUr: 'Maghribi Sahil', xMin: -24.5, xMax: -19.8, zMin: -36.5, zMax: 32.5, indoor: false },
  { id: 'deck_starboard', nameEn: 'East Beach', nameUr: 'Mashriqi Sahil', xMin: 19.8, xMax: 24.5, zMin: -36.5, zMax: 32.5, indoor: false },
  { id: 'deck_bow', nameEn: 'North Lagoon Pier', nameUr: 'Shumali Godi', xMin: -24.5, xMax: 24.5, zMin: -40.5, zMax: -35.0, indoor: false },
  { id: 'corridor', nameEn: 'West Beach Path', nameUr: 'Sahil Rasta', xMin: -20.5, xMax: -19.0, zMin: -2.5, zMax: 2.5, indoor: false },
  { id: 'corridor', nameEn: 'East Beach Path', nameUr: 'Sahil Rasta', xMin: 19.0, xMax: 20.5, zMin: -2.5, zMax: 2.5, indoor: false },
];

const ISLAND_WALLS: WallSegment[] = [
  // Harbor Tavern (Saloon)
  { x1: -10.0, z1: -11.0, x2: -3.8, z2: -11.0, style: 'mahogany' },
  { x1: 3.8, z1: -11.0, x2: 10.0, z2: -11.0, style: 'mahogany' },
  { x1: -10.0, z1: 11.0, x2: -3.8, z2: 11.0, style: 'mahogany' },
  { x1: 3.8, z1: 11.0, x2: 10.0, z2: 11.0, style: 'mahogany' },
  { x1: -10.0, z1: -11.0, x2: -10.0, z2: -2.8, style: 'mahogany' },
  { x1: -10.0, z1: 2.8, x2: -10.0, z2: 11.0, style: 'mahogany' },
  { x1: 10.0, z1: -11.0, x2: 10.0, z2: -2.8, style: 'mahogany' },
  { x1: 10.0, z1: 2.8, x2: 10.0, z2: 11.0, style: 'mahogany' },
  // Palm Boardwalk & Market Crosswalk framing
  { x1: -3.8, z1: -22.5, x2: -3.8, z2: -18.5, style: 'mahogany' },
  { x1: 3.8, z1: -22.5, x2: 3.8, z2: -18.5, style: 'mahogany' },
  { x1: -3.8, z1: -14.0, x2: -3.8, z2: -11.0, style: 'mahogany' },
  { x1: 3.8, z1: -14.0, x2: 3.8, z2: -11.0, style: 'mahogany' },
  { x1: -10.5, z1: -18.5, x2: -3.8, z2: -18.5, style: 'mahogany' },
  { x1: 3.8, z1: -18.5, x2: 10.5, z2: -18.5, style: 'mahogany' },
  { x1: -10.5, z1: -14.0, x2: -3.8, z2: -14.0, style: 'mahogany' },
  { x1: 3.8, z1: -14.0, x2: 10.5, z2: -14.0, style: 'mahogany' },
  // Signal Tower (Comms - NW)
  { x1: -19.8, z1: -22.5, x2: -10.5, z2: -22.5, style: 'cream' },
  { x1: -19.8, z1: -11.0, x2: -10.5, z2: -11.0, style: 'cream' },
  { x1: -19.8, z1: -22.5, x2: -19.8, z2: -11.0, style: 'cream' },
  { x1: -10.5, z1: -22.5, x2: -10.5, z2: -18.5, style: 'cream' },
  { x1: -10.5, z1: -14.0, x2: -10.5, z2: -11.0, style: 'cream' },
  // Island Herbalist (Medbay - NE)
  { x1: 10.5, z1: -22.5, x2: 19.8, z2: -22.5, style: 'cream' },
  { x1: 10.5, z1: -11.0, x2: 19.8, z2: -11.0, style: 'cream' },
  { x1: 19.8, z1: -22.5, x2: 19.8, z2: -11.0, style: 'cream' },
  { x1: 10.5, z1: -22.5, x2: 10.5, z2: -18.5, style: 'cream' },
  { x1: 10.5, z1: -14.0, x2: 10.5, z2: -11.0, style: 'cream' },
  // Smuggler Dock (Cargo - W)
  { x1: -19.8, z1: -9.5, x2: -10.5, z2: -9.5, style: 'mahogany' },
  { x1: -19.8, z1: 9.5, x2: -10.5, z2: 9.5, style: 'mahogany' },
  { x1: -19.8, z1: -9.5, x2: -19.8, z2: -2.5, style: 'mahogany' },
  { x1: -19.8, z1: 2.5, x2: -19.8, z2: 9.5, style: 'mahogany' },
  { x1: -10.5, z1: -9.5, x2: -10.5, z2: -2.8, style: 'mahogany' },
  { x1: -10.5, z1: 2.8, x2: -10.5, z2: 9.5, style: 'mahogany' },
  // Beach Grill & Rum (Galley - E)
  { x1: 10.5, z1: -9.5, x2: 19.8, z2: -9.5, style: 'mahogany' },
  { x1: 10.5, z1: 9.5, x2: 19.8, z2: 9.5, style: 'mahogany' },
  { x1: 19.8, z1: -9.5, x2: 19.8, z2: -2.5, style: 'mahogany' },
  { x1: 19.8, z1: 2.5, x2: 19.8, z2: 9.5, style: 'mahogany' },
  { x1: 10.5, z1: -9.5, x2: 10.5, z2: -2.8, style: 'mahogany' },
  { x1: 10.5, z1: 2.8, x2: 10.5, z2: 9.5, style: 'mahogany' },
  // Cliff Lighthouse (Bridge - N; front observation window built in shipBuilder)
  { x1: -8.0, z1: -22.5, x2: -3.8, z2: -22.5, style: 'cream' },
  { x1: 3.8, z1: -22.5, x2: 8.0, z2: -22.5, style: 'cream' },
  { x1: -8.0, z1: -35.0, x2: -8.0, z2: -22.5, style: 'cream' },
  { x1: 8.0, z1: -35.0, x2: 8.0, z2: -22.5, style: 'cream' },
  // Jungle Shortcut & Sunken Treasure Cove (S)
  { x1: -3.8, z1: 11.0, x2: -3.8, z2: 21.2, style: 'mahogany' },
  { x1: 3.8, z1: 11.0, x2: 3.8, z2: 21.2, style: 'mahogany' },
  { x1: -12.5, z1: 21.2, x2: -3.8, z2: 21.2, style: 'mahogany' },
  { x1: 3.8, z1: 21.2, x2: 12.5, z2: 21.2, style: 'mahogany' },
  { x1: -12.5, z1: 21.2, x2: -12.5, z2: 34.0, style: 'mahogany' },
  { x1: 12.5, z1: 21.2, x2: 12.5, z2: 34.0, style: 'mahogany' },
  { x1: -12.5, z1: 34.0, x2: 12.5, z2: 34.0, style: 'mahogany' },
];

const ISLAND_FURNITURE: ObstacleBox[] = [
  { xMin: -2.15, xMax: 2.15, zMin: -5.85, zMax: 5.85 },
  ...BANQUET_SEATS.map((s) => ({ xMin: s.x - 0.36, xMax: s.x + 0.36, zMin: s.z - 0.36, zMax: s.z + 0.36 })),
  // Cliff Lighthouse front window wall & helm pedestal
  { xMin: -8.25, xMax: 8.25, zMin: -35.25, zMax: -34.75 },
  { xMin: -1.75, xMax: 1.75, zMin: -32.7, zMax: -31.1 },
  // Outer harbor balustrade perimeter colliders
  { xMin: -24.8, xMax: -24.3, zMin: -41.0, zMax: 33.0 },
  { xMin: 24.3, xMax: 24.8, zMin: -41.0, zMax: 33.0 },
  { xMin: -24.8, xMax: 24.8, zMin: -40.8, zMax: -40.3 },
  { xMin: -24.8, xMax: -12.5, zMin: 32.3, zMax: 32.8 },
  { xMin: 12.5, xMax: 24.8, zMin: 32.3, zMax: 32.8 },
];

const ISLAND_MAP: MapDefinition = {
  id: 'island',
  nameEn: 'Corsair Island Port',
  nameUr: 'Qazzaq Jazeera Port',
  subtitleEn: 'Sun-bleached pirate lagoon with harbor tavern, cliff lighthouse & treasure cove',
  subtitleUr: 'Qazzaq jazeera, sahili tavern, roshni minar aur khazana ghaar',
  badgeColor: '#10b981',
  skyColor: 0x3b82b6,
  fogColor: 0x76b4d9,
  fogDensity: 0.004,
  oceanColor: 0x0e8c9e,
  walkableZones: ISLAND_WALKABLE,
  wallSegments: ISLAND_WALLS,
  furnitureColliders: ISLAND_FURNITURE,
  solidColliders: [...buildWallColliders(ISLAND_WALLS), ...ISLAND_FURNITURE],
  banquetSeats: BANQUET_SEATS,
  saloonSpawns: SALOON_SPAWNS,
  emergencyBellPos: EMERGENCY_BELL_POS,
  tasks: [
    { id: 'task_helm', roomId: 'bridge', type: 'helm', labelEn: 'Aim Lighthouse Beacon', labelUr: 'Roshni Minar Set Karein', x: 0, z: -29.2, completed: false },
    { id: 'task_radar', roomId: 'comms', type: 'radar', labelEn: 'Send Harbor Flag Signal', labelUr: 'Bandar-gah Signal Bhejein', x: -15.5, z: -18.5, completed: false },
    { id: 'task_medscan', roomId: 'medbay', type: 'medscan', labelEn: 'Prepare Island Tonic', labelUr: 'Hakeem Dawai Banayein', x: 14.5, z: -18.5, completed: false },
    { id: 'task_manifest', roomId: 'cargo', type: 'manifest', labelEn: 'Inspect Smuggler Crates', labelUr: 'Godam Crates Ginein', x: -15.5, z: -5.5, completed: false },
    { id: 'task_wires', roomId: 'galley', type: 'wires', labelEn: 'Wire Beach Tiki Lanterns', labelUr: 'Sahil Lalten Jodein', x: 16.0, z: -5.0, completed: false },
    { id: 'task_valves', roomId: 'engine', type: 'valves', labelEn: 'Unlock Sunken Vault Gate', labelUr: 'Khazana Darwaza Kholein', x: 0, z: 28.5, completed: false },
    { id: 'task_fuel', roomId: 'engine', type: 'fuel', labelEn: 'Refuel Cove Generator', labelUr: 'Generator mein Fuel Dalein', x: 8.2, z: 23.6, completed: false },
    { id: 'task_artifact', roomId: 'deck_bow', type: 'artifact', labelEn: 'Claim Cursed Artifact (2x Coins)', labelUr: 'Shahi Artifact Uthayein (2x Coins)', x: 0, z: -38.0, completed: false, isCursedArtifact: true },
  ],
  vents: [
    { id: 'vent_comms', roomId: 'comms', x: -16.8, z: -13.0, linksTo: ['vent_cargo', 'vent_medbay'] },
    { id: 'vent_medbay', roomId: 'medbay', x: 16.8, z: -13.0, linksTo: ['vent_comms', 'vent_galley'] },
    { id: 'vent_cargo', roomId: 'cargo', x: -16.8, z: 7.0, linksTo: ['vent_comms', 'vent_engine'] },
    { id: 'vent_galley', roomId: 'galley', x: 16.8, z: 7.0, linksTo: ['vent_medbay', 'vent_engine'] },
    { id: 'vent_engine', roomId: 'engine', x: 0, z: 24.0, linksTo: ['vent_cargo', 'vent_galley'] },
  ],
  waypoints: [
    { id: 'saloon_n', x: 0, z: -8.6, neighbors: ['saloon_w', 'saloon_e', 'corridor_mid'] },
    { id: 'saloon_s', x: 0, z: 8.6, neighbors: ['saloon_w', 'saloon_e', 'aft_mid'] },
    { id: 'saloon_w', x: -6.0, z: 0, neighbors: ['saloon_n', 'saloon_s', 'cargo_mid'] },
    { id: 'saloon_e', x: 6.0, z: 0, neighbors: ['saloon_n', 'saloon_s', 'galley_mid'] },
    { id: 'corridor_mid', x: 0, z: -16.2, neighbors: ['saloon_n', 'bridge_mid', 'comms_mid', 'medbay_mid'] },
    { id: 'bridge_mid', x: 0, z: -27.2, neighbors: ['corridor_mid'] },
    { id: 'comms_mid', x: -14.5, z: -16.2, neighbors: ['corridor_mid'] },
    { id: 'medbay_mid', x: 14.5, z: -16.2, neighbors: ['corridor_mid'] },
    { id: 'cargo_mid', x: -14.0, z: 0, neighbors: ['saloon_w', 'cargo_task', 'deck_port_mid'] },
    { id: 'cargo_task', x: -15.5, z: -5.5, neighbors: ['cargo_mid'] },
    { id: 'galley_mid', x: 14.0, z: 0, neighbors: ['saloon_e', 'galley_task', 'deck_star_mid'] },
    { id: 'galley_task', x: 16.0, z: -5.0, neighbors: ['galley_mid'] },
    { id: 'aft_mid', x: 0, z: 16.5, neighbors: ['saloon_s', 'engine_entry'] },
    { id: 'engine_entry', x: 0, z: 24.0, neighbors: ['aft_mid', 'engine_back'] },
    { id: 'engine_back', x: 0, z: 28.5, neighbors: ['engine_entry'] },
    { id: 'deck_port_mid', x: -21.6, z: 0, neighbors: ['cargo_mid', 'deck_port_bow'] },
    { id: 'deck_port_bow', x: -21.6, z: -37.2, neighbors: ['deck_port_mid', 'deck_bow_center'] },
    { id: 'deck_bow_center', x: 0, z: -37.2, neighbors: ['deck_port_bow', 'deck_star_bow'] },
    { id: 'deck_star_bow', x: 21.6, z: -37.2, neighbors: ['deck_bow_center', 'deck_star_mid'] },
    { id: 'deck_star_mid', x: 21.6, z: 0, neighbors: ['galley_mid', 'deck_star_bow'] },
  ],
  boundsClamp: { xMin: -23.5, xMax: 23.5, zMin: -39.5, zMax: 33.0 },
  sabotageFixPoints: {
    lights: [{ id: 'fix_lights', roomId: 'cargo', x: -15.5, z: -5.5, fixed: false }],
    comms: [{ id: 'fix_comms', roomId: 'comms', x: -15.5, z: -18.5, fixed: false }],
    engine: [
      { id: 'fix_eng1', roomId: 'engine', x: -5.5, z: 24.0, fixed: false },
      { id: 'fix_eng2', roomId: 'engine', x: 5.5, z: 24.0, fixed: false },
    ],
    hull: [
      { id: 'fix_hull1', roomId: 'engine', x: -5.5, z: 24.0, fixed: false },
      { id: 'fix_hull2', roomId: 'engine', x: 5.5, z: 24.0, fixed: false },
    ],
    kraken: [
      { id: 'fix_kraken1', roomId: 'deck_bow', x: -12, z: -37.5, fixed: false },
      { id: 'fix_kraken2', roomId: 'deck_bow', x: 12, z: -37.5, fixed: false },
    ],
  },
  minimapOutlinePath: 'M -24 -36 Q 0 -45 24 -36 Q 26 0 24 33 L -24 33 Q -26 0 -24 -36 Z',
  minimapRooms: [
    { x: -10, y: -11, w: 20, h: 22 },
    { x: -8, y: -35, w: 16, h: 12.5 },
    { x: -19.8, y: -22.5, w: 9.3, h: 11.5 },
    { x: 10.5, y: -22.5, w: 9.3, h: 11.5 },
    { x: -19.8, y: -9.5, w: 9.3, h: 19 },
    { x: 10.5, y: -9.5, w: 9.3, h: 19 },
    { x: -12.5, y: 21.2, w: 25, h: 12.8 },
  ],
};

// Inject Cursed Artifact task onto classic maps cleanly
if (!SOVEREIGN_MAP.tasks.some((t) => t.id === 'task_artifact')) {
  SOVEREIGN_MAP.tasks.push({
    id: 'task_artifact',
    roomId: 'deck_bow',
    type: 'artifact',
    labelEn: 'Claim Cursed Artifact (2x Coins)',
    labelUr: 'Shahi Artifact Uthayein (2x Coins)',
    x: 0,
    z: -38.2,
    completed: false,
    isCursedArtifact: true,
  });
}
if (!SUBMERSIBLE_MAP.tasks.some((t) => t.id === 'task_artifact')) {
  SUBMERSIBLE_MAP.tasks.push({
    id: 'task_artifact',
    roomId: 'bridge',
    type: 'artifact',
    labelEn: 'Claim Abyssal Relic (2x Coins)',
    labelUr: 'Gehra Relic Uthayein (2x Coins)',
    x: -4.8,
    z: -30.5,
    completed: false,
    isCursedArtifact: true,
  });
}
if (!GALLEON_MAP.tasks.some((t) => t.id === 'task_artifact')) {
  GALLEON_MAP.tasks.push({
    id: 'task_artifact',
    roomId: 'deck_bow',
    type: 'artifact',
    labelEn: 'Claim Cursed Idol (2x Coins)',
    labelUr: 'Qazzaq But Uthayein (2x Coins)',
    x: 0,
    z: -37.2,
    completed: false,
    isCursedArtifact: true,
  });
}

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
