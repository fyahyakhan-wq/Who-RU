import * as THREE from 'three';

import type { LobbyTheme } from '../types/game';
import type { ShipTextures } from './textures';

export interface LobbyRoomWorld {
  group: THREE.Group;
  wardrobeStation: THREE.Vector3;
  minigameStation: THREE.Vector3;
  bellStation: THREE.Vector3;
  jukeboxStation: THREE.Vector3;
  seatPositions: THREE.Vector3[];
  tableCenter: THREE.Vector3;
  roomHalfW: number;
  roomHalfD: number;
  setTheme: (theme: LobbyTheme) => void;
  update: (elapsed: number) => void;
  dispose: () => void;
}

const LOBBY_THEME_COLORS: Record<
  LobbyTheme,
  { wall: number; floor: number; rug: number; accent: number; windowGlow: number; hemiTop: number }
> = {
  royal_gold: { wall: 0x3b2418, floor: 0xc29e7a, rug: 0xffffff, accent: 0xd4a353, windowGlow: 0x0ea5e9, hemiTop: 0xfef3c7 },
  pirate_tavern: { wall: 0x452719, floor: 0xb08962, rug: 0xf2c9a0, accent: 0xf59e0b, windowGlow: 0x0d9488, hemiTop: 0xfde68a },
  winter_snow: { wall: 0x26354a, floor: 0x8ea0b5, rug: 0x7dd3fc, accent: 0xbae6fd, windowGlow: 0x7dd3fc, hemiTop: 0xe0f2fe },
  halloween: { wall: 0x2b193d, floor: 0x6e5561, rug: 0xc084fc, accent: 0xf97316, windowGlow: 0x7e22ce, hemiTop: 0xfdba74 },
};

export function buildLobbyRoomWorld(
  initialTheme: LobbyTheme = 'royal_gold',
  textures?: ShipTextures,
): LobbyRoomWorld {
  const group = new THREE.Group();
  const roomHalfW = 7.4;
  const roomHalfD = 6.2;
  const roomH = 4.3;

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // Warm photorealistic PBR nautical materials
  const floorMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures?.teakWood || null,
      normalMap: textures?.teakNormal || null,
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughnessMap: textures?.teakRoughness || null,
      color: 0xc29e7a,
      roughness: 0.68,
      metalness: 0.06,
    }),
  );
  const plankAltMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures?.teakWood || null,
      normalMap: textures?.teakNormal || null,
      color: 0x9e7754,
      roughness: 0.62,
      metalness: 0.06,
    }),
  );
  const wallMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures?.plasterAlbedo || null,
      normalMap: textures?.plasterNormal || null,
      normalScale: new THREE.Vector2(0.8, 0.8),
      color: 0x3b2418,
      roughness: 0.72,
      metalness: 0.08,
    }),
  );
  const wainscotingMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures?.mahogany || null,
      normalMap: textures?.mahoganyNormal || null,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughnessMap: textures?.mahoganyRoughness || null,
      color: 0xffffff,
      roughness: 0.52,
      metalness: 0.12,
    }),
  );
  const ceilingMat = trackMat(
    new THREE.MeshStandardMaterial({
      normalMap: textures?.mahoganyNormal || null,
      color: 0x1a120d,
      roughness: 0.85,
      metalness: 0.05,
    }),
  );
  const brassMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xd4a353, roughness: 0.22, metalness: 0.92 }),
  );
  const darkMetalMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures?.stoneAlbedo || null,
      normalMap: textures?.stoneNormal || null,
      normalScale: new THREE.Vector2(1.15, 1.15),
      color: 0x5c5c63,
      roughness: 0.75,
      metalness: 0.25,
    }),
  );
  const rugMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures?.persianRug || null,
      normalMap: textures?.rugNormal || null,
      normalScale: new THREE.Vector2(0.9, 0.9),
      color: 0xffffff,
      roughness: 0.9,
      metalness: 0.02,
    }),
  );
  const rugBorderMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xd4a353, roughness: 0.72, metalness: 0.24 }),
  );
  const creamClothMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures?.worldMap || null,
      color: 0xf1e6d0,
      roughness: 0.78,
      metalness: 0.04,
    }),
  );
  const oceanGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: 0x0b4c7a,
      emissiveIntensity: 1.4,
      roughness: 0.15,
      metalness: 0.3,
    }),
  );
  const mirrorGlassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x9bd7f5,
      emissive: 0x1e4d6b,
      emissiveIntensity: 0.65,
      roughness: 0.06,
      metalness: 0.92,
    }),
  );
  const plantLeafMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.68, metalness: 0.04 }),
  );
  const lanternGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff0b8,
      emissive: 0xf59e0b,
      emissiveIntensity: 2.2,
      roughness: 0.1,
    }),
  );
  const emberMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffb347,
      emissive: 0xea580c,
      emissiveIntensity: 2.4,
      roughness: 0.3,
    }),
  );
  const velvetBlueMat = trackMat(
    new THREE.MeshStandardMaterial({
      normalMap: textures?.leatherNormal || null,
      normalScale: new THREE.Vector2(0.85, 0.85),
      color: 0x1d3f6b,
      roughness: 0.65,
      metalness: 0.08,
    }),
  );
  const bookColors = [0x991b1b, 0x1e3a8a, 0x14532d, 0x854d0e, 0x581c87];

  // Floor base + alternating oak planks
  const floor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(roomHalfW * 2 + 0.6, 0.2, roomHalfD * 2 + 0.6)), floorMat);
  floor.position.y = -0.1;
  group.add(floor);

  for (let i = -6; i <= 6; i++) {
    if (i % 2 === 0) continue;
    const strip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(roomHalfW * 2, 0.015, 0.78)), plankAltMat);
    strip.position.set(0, 0.004, i * 0.92);
    group.add(strip);
  }

  // Persian crimson & gold center rug
  const rugBorder = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.6, 0.025, 5.4)), rugBorderMat);
  rugBorder.position.set(0, 0.012, 0.2);
  group.add(rugBorder);
  const rug = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.1, 0.032, 4.9)), rugMat);
  rug.position.set(0, 0.015, 0.2);
  group.add(rug);
  const rugInner = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.2, 0.036, 3.2)), rugBorderMat);
  rugInner.position.set(0, 0.016, 0.2);
  group.add(rugInner);
  const rugCore = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.9, 0.04, 2.9)), rugMat);
  rugCore.position.set(0, 0.017, 0.2);
  group.add(rugCore);

  // Ceiling + heavy timber beams
  const ceiling = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(roomHalfW * 2 + 0.6, 0.2, roomHalfD * 2 + 0.6)), ceilingMat);
  ceiling.position.y = roomH + 0.1;
  group.add(ceiling);

  for (let x = -5; x <= 5; x += 2.5) {
    const beam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.28, roomHalfD * 2)), wainscotingMat);
    beam.position.set(x, roomH - 0.14, 0);
    group.add(beam);
  }

  // Four walls + mahogany wainscoting & brass trim
  const addWall = (w: number, d: number, x: number, z: number, rotY = 0) => {
    const wall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, roomH, d)), wallMat);
    wall.position.set(x, roomH / 2, z);
    wall.rotation.y = rotY;
    group.add(wall);

    const panel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w - 0.2, 1.35, d + 0.06)), wainscotingMat);
    panel.position.set(x, 0.675, z);
    panel.rotation.y = rotY;
    group.add(panel);

    const rail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w - 0.15, 0.07, d + 0.1)), brassMat);
    rail.position.set(x, 1.38, z);
    rail.rotation.y = rotY;
    group.add(rail);
  };

  addWall(roomHalfW * 2 + 0.4, 0.3, 0, -roomHalfD - 0.15);
  addWall(roomHalfW * 2 + 0.4, 0.3, 0, roomHalfD + 0.15);
  addWall(roomHalfD * 2 + 0.4, 0.3, -roomHalfW - 0.15, 0, Math.PI / 2);
  addWall(roomHalfD * 2 + 0.4, 0.3, roomHalfW + 0.15, 0, Math.PI / 2);

  // Corner timber columns with brass collars
  const corners = [
    [-roomHalfW, -roomHalfD],
    [roomHalfW, -roomHalfD],
    [-roomHalfW, roomHalfD],
    [roomHalfW, roomHalfD],
  ];
  for (const [cx, cz] of corners) {
    const col = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.45, roomH, 0.45)), wainscotingMat);
    col.position.set(cx, roomH / 2, cz);
    group.add(col);
    const band = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.52, 0.1, 0.52)), brassMat);
    band.position.set(cx, 1.4, cz);
    group.add(band);
  }

  // Three glowing arched ocean windows on the north wall (-Z)
  for (const wx of [-4.2, 0, 4.2]) {
    const frame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.15, 1.95, 0.16)), brassMat);
    frame.position.set(wx, 2.55, -roomHalfD + 0.06);
    group.add(frame);

    const glass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.9, 1.7, 0.2)), oceanGlowMat);
    glass.position.set(wx, 2.55, -roomHalfD + 0.08);
    group.add(glass);

    const sill = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.4, 0.1, 0.3)), wainscotingMat);
    sill.position.set(wx, 1.56, -roomHalfD + 0.12);
    group.add(sill);

    // Window mullions
    const mullionV = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 1.7, 0.24)), brassMat);
    mullionV.position.set(wx, 2.55, -roomHalfD + 0.09);
    group.add(mullionV);
    const mullionH = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.9, 0.06, 0.24)), brassMat);
    mullionH.position.set(wx, 2.65, -roomHalfD + 0.09);
    group.add(mullionH);
  }

  // Cozy Stone Fireplace / Hearth on East Wall (+X)
  const hearthX = roomHalfW - 0.5;
  const hearthBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 0.18, 2.8)), darkMetalMat);
  hearthBase.position.set(hearthX, 0.09, 0.2);
  group.add(hearthBase);
  const mantleBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.6, 2.2, 2.4)), darkMetalMat);
  mantleBack.position.set(hearthX + 0.2, 1.15, 0.2);
  group.add(mantleBack);
  const mantleShelf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.15, 0.16, 2.9)), wainscotingMat);
  mantleShelf.position.set(hearthX, 2.22, 0.2);
  group.add(mantleShelf);
  const emberMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.45, 0.55, 1.25)), emberMat);
  emberMesh.position.set(hearthX - 0.05, 0.48, 0.2);
  group.add(emberMesh);

  // Brass Ship Wheel trophy mounted above fireplace
  const wheelGroup = new THREE.Group();
  const wheelRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.52, 0.05, 8, 24)), brassMat);
  wheelGroup.add(wheelRing);
  for (let i = 0; i < 8; i++) {
    const spoke = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 1.38, 6)), brassMat);
    spoke.rotation.z = (i * Math.PI) / 4;
    wheelGroup.add(spoke);
  }
  wheelGroup.rotation.y = -Math.PI / 2;
  wheelGroup.position.set(roomHalfW - 0.15, 3.05, 0.2);
  group.add(wheelGroup);

  const fireLight = new THREE.PointLight(0xff8c2b, 4.5, 10, 1.6);
  fireLight.position.set(hearthX - 0.7, 0.9, 0.2);
  group.add(fireLight);

  // Glowing Wardrobe & Mirror Station on West Wall (-X)
  const wardrobeX = -roomHalfW + 0.65;
  const wardrobeZ = 0.0;
  const wardrobeBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 0.22, 2.9)), wainscotingMat);
  wardrobeBase.position.set(wardrobeX, 0.11, wardrobeZ);
  group.add(wardrobeBase);
  const wardrobeBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 2.65, 2.55)), wainscotingMat);
  wardrobeBack.position.set(wardrobeX - 0.38, 1.4, wardrobeZ);
  group.add(wardrobeBack);
  const mirrorFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 2.25, 1.95)), brassMat);
  mirrorFrame.position.set(wardrobeX - 0.22, 1.45, wardrobeZ);
  group.add(mirrorFrame);
  const mirrorGlass = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 2.0, 1.7)), mirrorGlassMat);
  mirrorGlass.position.set(wardrobeX - 0.17, 1.45, wardrobeZ);
  group.add(mirrorGlass);
  const wardRing = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.9, 1.08, 32)), brassMat);
  wardRing.rotation.x = -Math.PI / 2;
  wardRing.position.set(wardrobeX + 0.85, 0.045, wardrobeZ);
  group.add(wardRing);

  // Wooden Wardrobe Sign Sprite
  const wardCanvas = document.createElement('canvas');
  wardCanvas.width = 512;
  wardCanvas.height = 112;
  const wCtx = wardCanvas.getContext('2d');
  if (wCtx) {
    wCtx.fillStyle = 'rgba(10, 16, 28, 0.9)';
    wCtx.strokeStyle = '#d4a353';
    wCtx.lineWidth = 6;
    wCtx.fillRect(8, 8, 496, 96);
    wCtx.strokeRect(8, 8, 496, 96);
    wCtx.fillStyle = '#fef3c7';
    wCtx.font = '700 34px system-ui, sans-serif';
    wCtx.textAlign = 'center';
    wCtx.textBaseline = 'middle';
    wCtx.fillText('WARDROBE & PETS [E]', 256, 56);
  }
  const wardTex = new THREE.CanvasTexture(wardCanvas);
  const wardSpriteMat = new THREE.SpriteMaterial({ map: wardTex, transparent: true });
  materials.push(wardSpriteMat);
  const wardSprite = new THREE.Sprite(wardSpriteMat);
  wardSprite.scale.set(2.5, 0.55, 1);
  wardSprite.position.set(wardrobeX + 0.15, 3.05, wardrobeZ);
  group.add(wardSprite);

  const wardrobeLight = new THREE.PointLight(0x7dd3fc, 2.2, 7, 1.6);
  wardrobeLight.position.set(wardrobeX + 0.9, 2.1, wardrobeZ);
  group.add(wardrobeLight);

  // Trophy Bookshelf on South Wall (+Z)
  const shelfX = 0;
  const shelfZ = roomHalfD - 0.45;
  const shelfUnit = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.8, 2.5, 0.65)), wainscotingMat);
  shelfUnit.position.set(shelfX, 1.25, shelfZ);
  group.add(shelfUnit);
  for (let row = 0; row < 3; row++) {
    const plank = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.6, 0.06, 0.72)), brassMat);
    plank.position.set(shelfX, 0.68 + row * 0.62, shelfZ - 0.02);
    group.add(plank);
    for (let b = 0; b < 9; b++) {
      const bMat = trackMat(
        new THREE.MeshStandardMaterial({ color: bookColors[(b + row * 2) % bookColors.length], roughness: 0.7 }),
      );
      const book = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.36 + ((b + row) % 3) * 0.05, 0.35)), bMat);
      book.position.set(shelfX - 1.5 + b * 0.36, 0.9 + row * 0.62, shelfZ - 0.08);
      group.add(book);
    }
  }

  // Central Round Brass Chart Table with glowing map lamp
  const tableCenter = new THREE.Vector3(0, 0, -0.5);
  const tableBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.55, 0.75, 0.78, 20)), wainscotingMat);
  tableBase.position.set(tableCenter.x, 0.39, tableCenter.z);
  group.add(tableBase);
  const tableTop = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.48, 1.48, 0.1, 32)), wainscotingMat);
  tableTop.position.set(tableCenter.x, 0.82, tableCenter.z);
  group.add(tableTop);
  const tableRim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(1.48, 0.05, 10, 36)), brassMat);
  tableRim.rotation.x = Math.PI / 2;
  tableRim.position.set(tableCenter.x, 0.85, tableCenter.z);
  group.add(tableRim);
  const chartSheet = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.12, 1.12, 0.02, 24)), creamClothMat);
  chartSheet.position.set(tableCenter.x, 0.88, tableCenter.z);
  group.add(chartSheet);

  // Brass tabletop globe
  const globeStand = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.18, 0.24, 12)), brassMat);
  globeStand.position.set(0.35, 1.0, -0.55);
  group.add(globeStand);
  const globe = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.22, 16, 12)), oceanGlowMat);
  globe.position.set(0.35, 1.24, -0.55);
  group.add(globe);

  // Plush lounge chairs flanking the room
  const addChair = (x: number, z: number, rotY: number) => {
    const chair = new THREE.Group();
    const seat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.9, 0.42, 0.85)), velvetBlueMat);
    seat.position.y = 0.26;
    chair.add(seat);
    const back = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.9, 0.72, 0.18)), velvetBlueMat);
    back.position.set(0, 0.66, -0.34);
    chair.add(back);
    const trim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.94, 0.06, 0.9)), brassMat);
    trim.position.y = 0.48;
    chair.add(trim);
    chair.position.set(x, 0, z);
    chair.rotation.y = rotY;
    group.add(chair);
  };
  addChair(-4.2, -3.5, 0.65);
  addChair(4.2, -3.5, -0.65);
  addChair(-4.4, 3.8, 2.35);
  addChair(4.4, 3.8, -2.35);

  // Potted decorative deck palms in the 4 corners
  const addPlant = (x: number, z: number) => {
    const pot = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.36, 0.26, 0.56, 12)), brassMat);
    pot.position.set(x, 0.28, z);
    group.add(pot);
    const stem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.05, 0.07, 1.1, 8)), floorMat);
    stem.position.set(x, 0.95, z);
    group.add(stem);
    for (let i = 0; i < 6; i++) {
      const leaf = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.18, 0.85, 6)), plantLeafMat);
      leaf.position.set(x, 1.48, z);
      leaf.rotation.z = 0.65;
      leaf.rotation.y = (i * Math.PI) / 3;
      group.add(leaf);
    }
  };
  addPlant(-roomHalfW + 0.9, -roomHalfD + 0.9);
  addPlant(roomHalfW - 0.9, -roomHalfD + 0.9);
  addPlant(-roomHalfW + 0.9, roomHalfD - 0.9);
  addPlant(roomHalfW - 0.9, roomHalfD - 0.9);

  // Colorful nautical bunting flags strung across the ceiling
  const flagPalette = [0xe11d48, 0xf59e0b, 0x0ea5e9, 0x10b981, 0xfef3c7];
  for (let i = -5; i <= 5; i++) {
    const flagMat = trackMat(
      new THREE.MeshStandardMaterial({ color: flagPalette[Math.abs(i) % flagPalette.length], roughness: 0.7, side: THREE.DoubleSide }),
    );
    const flag = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.22, 0.42, 3)), flagMat);
    flag.rotation.z = Math.PI;
    flag.position.set(i * 1.15, roomH - 0.65 - Math.cos(i * 0.25) * 0.22, -2.5);
    group.add(flag);

    const flag2 = flag.clone();
    flag2.position.set(i * 1.15, roomH - 0.65 - Math.cos(i * 0.25) * 0.22, 2.5);
    group.add(flag2);
  }

  // Hanging Brass Chandeliers / Lanterns
  const lanternLights: THREE.PointLight[] = [];
  const lanternPositions: Array<[number, number, number]> = [
    [0, 3.35, -0.5],
    [-3.8, 3.45, 0.0],
    [3.8, 3.45, 0.0],
  ];
  for (const [lx, ly, lz] of lanternPositions) {
    const chain = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.025, 0.025, roomH - ly, 6)), darkMetalMat);
    chain.position.set(lx, (roomH + ly) / 2, lz);
    group.add(chain);
    const cap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.32, 0.22, 8)), brassMat);
    cap.position.set(lx, ly + 0.14, lz);
    group.add(cap);
    const bulb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.18, 12, 10)), lanternGlowMat);
    bulb.position.set(lx, ly - 0.04, lz);
    group.add(bulb);
    const pt = new THREE.PointLight(0xffdfb0, lx === 0 ? 5.2 : 3.2, 14, 1.3);
    pt.position.set(lx, ly - 0.2, lz);
    group.add(pt);
    lanternLights.push(pt);
  }

  // Ambient lighting for clear bright cabin readability
  const hemi = new THREE.HemisphereLight(0xfef3c7, 0x2b1911, 1.45);
  group.add(hemi);

  const keyDir = new THREE.DirectionalLight(0xffe8c2, 1.15);
  keyDir.position.set(-4, 7, 5);
  group.add(keyDir);

  // Interactive Jukebox Cabinet (Right Front Corner)
  const jukeboxX = roomHalfW - 1.25;
  const jukeboxZ = -2.2;
  const jukeboxBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 1.75, 0.75)), darkMetalMat);
  jukeboxBody.position.set(jukeboxX, 0.875, jukeboxZ);
  group.add(jukeboxBody);
  const jukeboxGlow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.7, 0.52, 0.08)), oceanGlowMat);
  jukeboxGlow.position.set(jukeboxX, 1.32, jukeboxZ + 0.36);
  group.add(jukeboxGlow);

  // Interactive Mini-Game Dart/Cannon Kiosk (Right Back)
  const minigameX = roomHalfW - 1.25;
  const minigameZ = 2.0;
  const dartStand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.4, 2.0, 1.15)), wainscotingMat);
  dartStand.position.set(minigameX, 1.0, minigameZ);
  group.add(dartStand);
  const dartBoard = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.42, 0.42, 0.08, 18)), rugMat);
  dartBoard.rotation.z = Math.PI / 2;
  dartBoard.position.set(minigameX - 0.24, 1.45, minigameZ);
  group.add(dartBoard);
  const bullseye = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 0.1, 14)), brassMat);
  bullseye.rotation.z = Math.PI / 2;
  bullseye.position.set(minigameX - 0.24, 1.45, minigameZ);
  group.add(bullseye);

  // Interactive Golden Lobby Bell on the center chart table
  const bellBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.2, 0.26, 0.1, 14)), darkMetalMat);
  bellBase.position.set(0.85, 0.96, 0.4);
  group.add(bellBase);
  const bellDome = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.18, 0.24, 14)), brassMat);
  bellDome.position.set(0.85, 1.12, 0.4);
  group.add(bellDome);

  // =========================================================================
  // v5.0.0 LUXURY LOBBY DECOR: Compass Rose, Chest, Braziers, Halos, Particles
  // =========================================================================
  // 1. Rotating glowing compass rose ring beneath the chart table
  const compassRing = new THREE.Mesh(trackGeo(new THREE.RingGeometry(1.72, 1.88, 48)), brassMat);
  compassRing.rotation.x = -Math.PI / 2;
  compassRing.position.set(tableCenter.x, 0.046, tableCenter.z);
  group.add(compassRing);
  const compassOuter = new THREE.Mesh(trackGeo(new THREE.RingGeometry(2.15, 2.22, 48)), rugBorderMat);
  compassOuter.rotation.x = -Math.PI / 2;
  compassOuter.position.set(tableCenter.x, 0.044, tableCenter.z);
  group.add(compassOuter);

  // 2. Interactive-style Glowing Station Rings (Jukebox & Mini-Game)
  const jukeRing = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.65, 0.78, 28)), oceanGlowMat);
  jukeRing.rotation.x = -Math.PI / 2;
  jukeRing.position.set(jukeboxX - 0.95, 0.045, jukeboxZ);
  group.add(jukeRing);
  const dartRing = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.65, 0.78, 28)), brassMat);
  dartRing.rotation.x = -Math.PI / 2;
  dartRing.position.set(minigameX - 0.95, 0.045, minigameZ);
  group.add(dartRing);

  // 3. Decorative Glowing Treasure Chest beside South bookshelf
  const chestX = -3.1;
  const chestZ = roomHalfD - 0.78;
  const chestBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.15, 0.62, 0.72)), wainscotingMat);
  chestBody.position.set(chestX, 0.31, chestZ);
  group.add(chestBody);
  const chestBand1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.66, 0.76)), brassMat);
  chestBand1.position.set(chestX - 0.36, 0.33, chestZ);
  group.add(chestBand1);
  const chestBand2 = chestBand1.clone();
  chestBand2.position.set(chestX + 0.36, 0.33, chestZ);
  group.add(chestBand2);
  const chestLid = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.36, 0.36, 1.16, 14, 1, false, 0, Math.PI)), wainscotingMat);
  chestLid.rotation.z = Math.PI / 2;
  chestLid.position.set(chestX, 0.62, chestZ);
  group.add(chestLid);
  const chestGlow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 0.06, 0.16)), lanternGlowMat);
  chestGlow.position.set(chestX, 0.64, chestZ - 0.28);
  group.add(chestGlow);

  // 4. Twin Brass Hearth Braziers flanking the fireplace
  for (const bz of [-1.45, 1.85]) {
    const ped = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.24, 0.95, 10)), darkMetalMat);
    ped.position.set(hearthX - 0.35, 0.475, bz);
    group.add(ped);
    const bowl = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.28, 0.16, 0.22, 12)), brassMat);
    bowl.position.set(hearthX - 0.35, 1.0, bz);
    group.add(bowl);
    const flame = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.14, 0.34, 8)), emberMat);
    flame.position.set(hearthX - 0.35, 1.24, bz);
    group.add(flame);
  }

  // 5. Brass Chandelier Halo Rings
  const haloRings: THREE.Mesh[] = [];
  for (const [lx, ly, lz] of lanternPositions) {
    const halo = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(lx === 0 ? 0.56 : 0.36, 0.028, 8, 28)), brassMat);
    halo.rotation.x = Math.PI / 2;
    halo.position.set(lx, ly + 0.02, lz);
    group.add(halo);
    haloRings.push(halo);
  }

  // 6. Floating Ambient Golden Dust Motes / Fireflies
  const dustCount = 72;
  const dustPositions = new Float32Array(dustCount * 3);
  const dustBaseY = new Float32Array(dustCount);
  for (let i = 0; i < dustCount; i++) {
    dustPositions[i * 3] = (Math.random() - 0.5) * (roomHalfW * 1.8);
    const by = 0.6 + Math.random() * 3.1;
    dustPositions[i * 3 + 1] = by;
    dustBaseY[i] = by;
    dustPositions[i * 3 + 2] = (Math.random() - 0.5) * (roomHalfD * 1.8);
  }
  const dustGeo = trackGeo(new THREE.BufferGeometry());
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dustMat = trackMat(
    new THREE.PointsMaterial({
      color: 0xfde68a,
      size: 0.09,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
    }),
  );
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  group.add(dustPoints);

  const setTheme = (theme: LobbyTheme) => {
    const pal = LOBBY_THEME_COLORS[theme] || LOBBY_THEME_COLORS.royal_gold;
    wallMat.color.setHex(pal.wall);
    floorMat.color.setHex(pal.floor);
    rugMat.color.setHex(pal.rug);
    brassMat.color.setHex(pal.accent);
    oceanGlowMat.color.setHex(pal.windowGlow);
    oceanGlowMat.emissive.setHex(pal.windowGlow);
    hemi.color.setHex(pal.hemiTop);
    dustMat.color.setHex(pal.accent);
  };
  setTheme(initialTheme);

  const update = (elapsed: number) => {
    fireLight.intensity = 4.2 + Math.sin(elapsed * 8.5) * 0.55 + Math.cos(elapsed * 13.1) * 0.3;
    emberMat.emissiveIntensity = 2.1 + Math.sin(elapsed * 7.2) * 0.4;
    globe.rotation.y = elapsed * 0.45;
    wheelGroup.rotation.x = Math.sin(elapsed * 0.55) * 0.14;
    compassRing.rotation.z = elapsed * 0.18;
    const pulse = 1 + Math.sin(elapsed * 3.0) * 0.06;
    jukeRing.scale.setScalar(pulse);
    dartRing.scale.setScalar(1 + Math.cos(elapsed * 2.6) * 0.05);
    wardRing.scale.setScalar(1 + Math.sin(elapsed * 2.2) * 0.05);
    chestGlow.scale.x = 0.94 + Math.sin(elapsed * 2.4) * 0.06;
    lanternGlowMat.emissiveIntensity = 2.0 + Math.sin(elapsed * 3.4) * 0.22;
    oceanGlowMat.emissiveIntensity = 1.25 + Math.sin(elapsed * 1.4) * 0.2;
    for (let i = 0; i < lanternLights.length; i++) {
      lanternLights[i].intensity = (i === 0 ? 5.0 : 3.2) + Math.sin(elapsed * (2.2 + i * 0.7)) * 0.28;
    }
    for (let i = 0; i < haloRings.length; i++) {
      haloRings[i].rotation.z = elapsed * (0.25 + i * 0.08);
    }
    // Gentle floating golden dust drift
    const attr = dustGeo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < dustCount; i++) {
      attr.setY(i, dustBaseY[i] + Math.sin(elapsed * 0.75 + i * 0.6) * 0.22);
    }
    attr.needsUpdate = true;
    dustPoints.rotation.y = elapsed * 0.03;
  };

  const dispose = () => {
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    wardTex.dispose();
  };

  return {
    group,
    wardrobeStation: new THREE.Vector3(wardrobeX + 0.85, 0, wardrobeZ),
    minigameStation: new THREE.Vector3(minigameX - 0.95, 0, minigameZ),
    bellStation: new THREE.Vector3(0.85, 0, 1.75),
    jukeboxStation: new THREE.Vector3(jukeboxX - 0.95, 0, jukeboxZ),
    seatPositions: [
      new THREE.Vector3(-2.35, 0, 0.2),
      new THREE.Vector3(2.35, 0, 0.2),
      new THREE.Vector3(0, 0, -2.1),
      new THREE.Vector3(0, 0, 2.5),
    ],
    tableCenter,
    roomHalfW: roomHalfW - 0.9,
    roomHalfD: roomHalfD - 0.9,
    setTheme,
    update,
    dispose,
  };
}
