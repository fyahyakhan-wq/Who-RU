import type { RoomId, ShipTask } from '../types/game';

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

export const WALKABLE_ZONES: ZoneBox[] = [
  // Grand Dining Saloon (Center)
  { id: 'saloon', nameEn: 'Grand Saloon', nameUr: 'Shahi Dining Hall', xMin: -10.2, xMax: 10.2, zMin: -12.2, zMax: 12.2, indoor: true },
  // Forward Corridor & Cross-Wing
  { id: 'corridor', nameEn: 'Forward Passage', nameUr: 'Agli Rahdari', xMin: -3.6, xMax: 3.6, zMin: -23.2, zMax: -11.8, indoor: true },
  { id: 'corridor', nameEn: 'Cross Passage', nameUr: 'Markazi Rahdari', xMin: -11.5, xMax: 11.5, zMin: -18.5, zMax: -14.2, indoor: true },
  // Captain's Bridge
  { id: 'bridge', nameEn: "Captain's Bridge", nameUr: 'Captain Bridge', xMin: -8.5, xMax: 8.5, zMin: -35.0, zMax: -22.8, indoor: true },
  // Radio & Comms (NW)
  { id: 'comms', nameEn: 'Radio & Comms', nameUr: 'Radio Room', xMin: -20.2, xMax: -10.8, zMin: -23.0, zMax: -11.0, indoor: true },
  // Infirmary / Medbay (NE)
  { id: 'medbay', nameEn: 'Infirmary', nameUr: 'Ilaj Gah (Medbay)', xMin: 10.8, xMax: 20.2, zMin: -23.0, zMax: -11.0, indoor: true },
  // Cargo Hold (W) & Doorway to Saloon
  { id: 'cargo', nameEn: 'Cargo Hold', nameUr: 'Saman Godam', xMin: -20.2, xMax: -10.8, zMin: -9.5, zMax: 10.0, indoor: true },
  { id: 'corridor', nameEn: 'Port Archway', nameUr: 'Bayen Darwaza', xMin: -11.5, xMax: -9.5, zMin: -2.6, zMax: 2.6, indoor: true },
  // Galley / Kitchen (E) & Doorway to Saloon
  { id: 'galley', nameEn: 'Ship Galley', nameUr: 'Bawarchi Khana', xMin: 10.8, xMax: 20.2, zMin: -9.5, zMax: 10.0, indoor: true },
  { id: 'corridor', nameEn: 'Starboard Archway', nameUr: 'Dayen Darwaza', xMin: 9.5, xMax: 11.5, zMin: -2.6, zMax: 2.6, indoor: true },
  // Aft Corridor & Engine Room
  { id: 'corridor', nameEn: 'Aft Passage', nameUr: 'Pichli Rahdari', xMin: -3.6, xMax: 3.6, zMin: 11.8, zMax: 22.4, indoor: true },
  { id: 'engine', nameEn: 'Engine Room', nameUr: 'Engine Kamra', xMin: -13.0, xMax: 13.0, zMin: 21.8, zMax: 35.0, indoor: true },
  // Outer Promenade Decks & Airlock Doors
  { id: 'deck_port', nameEn: 'Port Promenade Deck', nameUr: 'Bayen Khula Deck', xMin: -25.2, xMax: -20.4, zMin: -37.5, zMax: 33.5, indoor: false },
  { id: 'deck_starboard', nameEn: 'Starboard Promenade Deck', nameUr: 'Dayen Khula Deck', xMin: 20.4, xMax: 25.2, zMin: -37.5, zMax: 33.5, indoor: false },
  { id: 'deck_bow', nameEn: 'Bow Forecastle Deck', nameUr: 'Agla Samandari Deck', xMin: -25.2, xMax: 25.2, zMin: -41.5, zMax: -35.6, indoor: false },
  // Deck Doors
  { id: 'corridor', nameEn: 'Port Deck Door', nameUr: 'Deck Darwaza', xMin: -21.0, xMax: -19.5, zMin: -2.2, zMax: 2.2, indoor: false },
  { id: 'corridor', nameEn: 'Starboard Deck Door', nameUr: 'Deck Darwaza', xMin: 19.5, xMax: 21.0, zMin: -2.2, zMax: 2.2, indoor: false },
];

// Single source of truth for BOTH 3D rendered bulkheads and physical wall collision!
export const SHIP_WALL_SEGMENTS: WallSegment[] = [
  // Saloon Walls (with N, S, W, E doorways)
  { x1: -10.2, z1: -12.2, x2: -3.6, z2: -12.2, style: 'mahogany' },
  { x1: 3.6, z1: -12.2, x2: 10.2, z2: -12.2, style: 'mahogany' },
  { x1: -10.2, z1: 12.2, x2: -3.6, z2: 12.2, style: 'mahogany' },
  { x1: 3.6, z1: 12.2, x2: 10.2, z2: 12.2, style: 'mahogany' },
  { x1: -10.2, z1: -12.2, x2: -10.2, z2: -2.6, style: 'mahogany' },
  { x1: -10.2, z1: 2.6, x2: -10.2, z2: 12.2, style: 'mahogany' },
  { x1: 10.2, z1: -12.2, x2: 10.2, z2: -2.6, style: 'mahogany' },
  { x1: 10.2, z1: 2.6, x2: 10.2, z2: 12.2, style: 'mahogany' },

  // Forward Corridor & Cross-Wing
  { x1: -3.6, z1: -23.0, x2: -3.6, z2: -18.5, style: 'steel' },
  { x1: 3.6, z1: -23.0, x2: 3.6, z2: -18.5, style: 'steel' },
  { x1: -3.6, z1: -14.2, x2: -3.6, z2: -12.2, style: 'steel' },
  { x1: 3.6, z1: -14.2, x2: 3.6, z2: -12.2, style: 'steel' },
  { x1: -10.8, z1: -18.5, x2: -3.6, z2: -18.5, style: 'steel' },
  { x1: 3.6, z1: -18.5, x2: 10.8, z2: -18.5, style: 'steel' },
  { x1: -10.8, z1: -14.2, x2: -3.6, z2: -14.2, style: 'steel' },
  { x1: 3.6, z1: -14.2, x2: 10.8, z2: -14.2, style: 'steel' },

  // Comms Room (NW)
  { x1: -20.2, z1: -23.0, x2: -10.8, z2: -23.0, style: 'steel' },
  { x1: -20.2, z1: -11.0, x2: -10.8, z2: -11.0, style: 'steel' },
  { x1: -20.2, z1: -23.0, x2: -20.2, z2: -11.0, style: 'steel' },
  { x1: -10.8, z1: -23.0, x2: -10.8, z2: -18.5, style: 'steel' },
  { x1: -10.8, z1: -14.2, x2: -10.8, z2: -11.0, style: 'steel' },

  // Medbay (NE)
  { x1: 10.8, z1: -23.0, x2: 20.2, z2: -23.0, style: 'cream' },
  { x1: 10.8, z1: -11.0, x2: 20.2, z2: -11.0, style: 'cream' },
  { x1: 20.2, z1: -23.0, x2: 20.2, z2: -11.0, style: 'cream' },
  { x1: 10.8, z1: -23.0, x2: 10.8, z2: -18.5, style: 'cream' },
  { x1: 10.8, z1: -14.2, x2: 10.8, z2: -11.0, style: 'cream' },

  // Cargo Hold (W)
  { x1: -20.2, z1: -9.5, x2: -10.8, z2: -9.5, style: 'steel' },
  { x1: -20.2, z1: 10.0, x2: -10.8, z2: 10.0, style: 'steel' },
  { x1: -20.2, z1: -9.5, x2: -20.2, z2: -2.2, style: 'steel' },
  { x1: -20.2, z1: 2.2, x2: -20.2, z2: 10.0, style: 'steel' },
  { x1: -10.8, z1: -9.5, x2: -10.8, z2: -2.6, style: 'steel' },
  { x1: -10.8, z1: 2.6, x2: -10.8, z2: 10.0, style: 'steel' },

  // Galley (E)
  { x1: 10.8, z1: -9.5, x2: 20.2, z2: -9.5, style: 'steel' },
  { x1: 10.8, z1: 10.0, x2: 20.2, z2: 10.0, style: 'steel' },
  { x1: 20.2, z1: -9.5, x2: 20.2, z2: -2.2, style: 'steel' },
  { x1: 20.2, z1: 2.2, x2: 20.2, z2: 10.0, style: 'steel' },
  { x1: 10.8, z1: -9.5, x2: 10.8, z2: -2.6, style: 'steel' },
  { x1: 10.8, z1: 2.6, x2: 10.8, z2: 10.0, style: 'steel' },

  // Bridge (Bow)
  { x1: -8.5, z1: -22.8, x2: -3.6, z2: -22.8, style: 'steel' },
  { x1: 3.6, z1: -22.8, x2: 8.5, z2: -22.8, style: 'steel' },
  { x1: -8.5, z1: -35.0, x2: -8.5, z2: -22.8, style: 'steel' },
  { x1: 8.5, z1: -35.0, x2: 8.5, z2: -22.8, style: 'steel' },

  // Aft Corridor & Engine Room
  { x1: -3.6, z1: 12.2, x2: -3.6, z2: 22.0, style: 'steel' },
  { x1: 3.6, z1: 12.2, x2: 3.6, z2: 22.0, style: 'steel' },
  { x1: -13.0, z1: 22.0, x2: -3.6, z2: 22.0, style: 'steel' },
  { x1: 3.6, z1: 22.0, x2: 13.0, z2: 22.0, style: 'steel' },
  { x1: -13.0, z1: 22.0, x2: -13.0, z2: 35.0, style: 'steel' },
  { x1: 13.0, z1: 22.0, x2: 13.0, z2: 35.0, style: 'steel' },
  { x1: -13.0, z1: 35.0, x2: 13.0, z2: 35.0, style: 'steel' },
];

export interface SeatTransform {
  x: number;
  z: number;
  yaw: number;
}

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
  // Grand Banquet Table
  { xMin: -2.15, xMax: 2.15, zMin: -5.85, zMax: 5.85 },
  // 10 Banquet Chairs
  ...BANQUET_SEATS.map((s) => ({
    xMin: s.x - 0.36,
    xMax: s.x + 0.36,
    zMin: s.z - 0.36,
    zMax: s.z + 0.36,
  })),
  // Bridge Front Panoramic Bulkhead Window
  { xMin: -8.75, xMax: 8.75, zMin: -35.25, zMax: -34.75 },
  // Bridge Helm Pedestal
  { xMin: -1.75, xMax: 1.75, zMin: -33.0, zMax: -31.3 },
  // Twin Marine Engines
  { xMin: -9.5, xMax: -4.5, zMin: 25.4, zMax: 31.6 },
  { xMin: 4.5, xMax: 9.5, zMin: 25.4, zMax: 31.6 },
  // Stern Boiler Furnace
  { xMin: -1.9, xMax: 1.9, zMin: 31.4, zMax: 35.0 },
  // Comms Radio Rack
  { xMin: -18.2, xMax: -14.8, zMin: -21.9, zMax: -20.5 },
  // Cargo Crates & Barrels
  { xMin: -18.4, xMax: -15.8, zMin: 5.2, zMax: 8.0 },
  { xMin: -18.6, xMax: -16.9, zMin: -8.3, zMax: -6.7 },
  // Galley Island Counter
  { xMin: 15.0, xMax: 18.4, zMin: 2.4, zMax: 7.2 },
  // Medbay Beds
  { xMin: 15.9, xMax: 19.1, zMin: -21.3, zMax: -19.3 },
  { xMin: 15.9, xMax: 19.1, zMin: -15.1, zMax: -13.1 },
  // Outer Promenade Railings
  { xMin: -25.5, xMax: -25.0, zMin: -42.0, zMax: 34.0 },
  { xMin: 25.0, xMax: 25.5, zMin: -42.0, zMax: 34.0 },
  { xMin: -25.5, xMax: 25.5, zMin: -41.8, zMax: -41.3 },
  { xMin: -25.5, xMax: -13.0, zMin: 33.3, zMax: 33.8 },
  { xMin: 13.0, xMax: 25.5, zMin: 33.3, zMax: 33.8 },
];

export const WALL_COLLIDERS: ObstacleBox[] = SHIP_WALL_SEGMENTS.map((w) => {
  const halfT = (w.thickness ?? 0.45) / 2;
  return {
    xMin: Math.min(w.x1, w.x2) - halfT,
    xMax: Math.max(w.x1, w.x2) + halfT,
    zMin: Math.min(w.z1, w.z2) - halfT,
    zMax: Math.max(w.z1, w.z2) + halfT,
  };
});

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
  {
    id: 'task_helm',
    roomId: 'bridge',
    type: 'helm',
    labelEn: 'Calibrate Ship Helm & Compass',
    labelUr: 'Jahaz ka Compass Seedha Karein',
    x: 0,
    z: -30.2,
    completed: false,
  },
  {
    id: 'task_radar',
    roomId: 'comms',
    type: 'radar',
    labelEn: 'Align Ocean Radio Frequency',
    labelUr: 'Radio Signal Milayein',
    x: -16.5,
    z: -19.5,
    completed: false,
  },
  {
    id: 'task_medscan',
    roomId: 'medbay',
    type: 'medscan',
    labelEn: 'Submit Biometric Vitals Scan',
    labelUr: 'Medical Vitals Scan Karein',
    x: 13.5,
    z: -20.0,
    completed: false,
  },
  {
    id: 'task_manifest',
    roomId: 'cargo',
    type: 'manifest',
    labelEn: 'Verify Cargo Hold Manifest',
    labelUr: 'Cargo Saman ki Ginti Karein',
    x: -16.5,
    z: -5.8,
    completed: false,
  },
  {
    id: 'task_wires',
    roomId: 'galley',
    type: 'wires',
    labelEn: 'Reconnect Galley Power Junction',
    labelUr: 'Kitchen ki Taarein Jodein',
    x: 17.5,
    z: -5.5,
    completed: false,
  },
  {
    id: 'task_valves',
    roomId: 'engine',
    type: 'valves',
    labelEn: 'Balance Boiler Steam Valves',
    labelUr: 'Engine Steam Valves Set Karein',
    x: 0,
    z: 30.2,
    completed: false,
  },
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

export function isInsideShipBounds(x: number, z: number): boolean {
  for (const zone of WALKABLE_ZONES) {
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
): { x: number; z: number } {
  const steps = 4;
  let x = curX;
  let z = curZ;
  const stepX = (targetX - curX) / steps;
  const stepZ = (targetZ - curZ) / steps;

  for (let s = 0; s < steps; s++) {
    let nx = x + stepX;
    let nz = z + stepZ;

    // Push out of every solid wall & furniture collider (3 solver passes for corners)
    for (let pass = 0; pass < 3; pass++) {
      for (const box of SOLID_COLLIDERS) {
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
            // Center inside AABB: push out toward nearest edge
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

    // Keep player inside valid walkable floor zones
    if (isInsideShipBounds(nx, nz)) {
      x = nx;
      z = nz;
    } else if (isInsideShipBounds(nx, z)) {
      x = nx;
    } else if (isInsideShipBounds(x, nz)) {
      z = nz;
    }
  }

  return { x, z };
}

export function getRoomAt(x: number, z: number): ZoneBox | null {
  for (const zone of WALKABLE_ZONES) {
    if (x >= zone.xMin && x <= zone.xMax && z >= zone.zMin && z <= zone.zMax) {
      return zone;
    }
  }
  return null;
}
