import * as THREE from 'three';
import type { ShipTextures } from './textures';
import { BANQUET_SEATS, DEFAULT_TASKS, EMERGENCY_BELL_POS, SHIP_VENTS, SHIP_WALL_SEGMENTS } from './shipLayout';

export interface ShipWorldHandles {
  shipGroup: THREE.Group;
  oceanMesh: THREE.Mesh;
  oceanUniforms: { uTime: { value: number } };
  helmWheel: THREE.Group;
  pistons: THREE.Mesh[];
  flywheels: THREE.Mesh[];
  chandelierLights: THREE.PointLight[];
  interiorLights: THREE.PointLight[];
  alarmLights: THREE.PointLight[];
  taskBeacons: Map<string, THREE.Mesh>;
  bellMesh: THREE.Group;
  radarDish: THREE.Group;
  update: (time: number, lightsSabotaged: boolean, criticalSabotage: boolean) => void;
}

export function buildShipWorld(
  scene: THREE.Scene,
  textures: ShipTextures,
  shadowsEnabled: boolean,
): ShipWorldHandles {
  const shipGroup = new THREE.Group();
  scene.add(shipGroup);

  const chandelierLights: THREE.PointLight[] = [];
  const interiorLights: THREE.PointLight[] = [];
  const alarmLights: THREE.PointLight[] = [];
  const pistons: THREE.Mesh[] = [];
  const flywheels: THREE.Mesh[] = [];
  const taskBeacons = new Map<string, THREE.Mesh>();

  // Shared PBR Materials
  const teakMat = new THREE.MeshStandardMaterial({
    map: textures.teakWood,
    roughness: 0.65,
    metalness: 0.05,
  });
  const mahoganyMat = new THREE.MeshStandardMaterial({
    map: textures.mahogany,
    roughness: 0.28,
    metalness: 0.12,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    map: textures.steelHull,
    roughness: 0.45,
    metalness: 0.55,
  });
  const darkIronMat = new THREE.MeshStandardMaterial({
    color: 0x1a222d,
    roughness: 0.5,
    metalness: 0.78,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4a353,
    roughness: 0.22,
    metalness: 0.9,
  });
  const copperMat = new THREE.MeshStandardMaterial({
    color: 0xb86b3a,
    roughness: 0.28,
    metalness: 0.85,
  });
  const velvetMat = new THREE.MeshStandardMaterial({
    color: 0x7f1d1d,
    roughness: 0.85,
    metalness: 0.05,
  });
  const creamWallMat = new THREE.MeshStandardMaterial({
    color: 0xd9cdb8,
    roughness: 0.75,
    metalness: 0.05,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xbae6fd,
    roughness: 0.08,
    metalness: 0.1,
    transparent: true,
    opacity: 0.32,
  });
  const warmGlowMat = new THREE.MeshBasicMaterial({ color: 0xffd27d });

  // ============================================================================
  // 1. MOONLIT OCEAN & NIGHT SKY
  // ============================================================================
  const oceanUniforms = { uTime: { value: 0 } };
  const oceanGeo = new THREE.PlaneGeometry(460, 460, 72, 72);
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanMat = new THREE.MeshStandardMaterial({
    color: 0x062038,
    roughness: 0.18,
    metalness: 0.65,
  });
  oceanMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = oceanUniforms.uTime;
    shader.vertexShader = `uniform float uTime;\n` + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       float wave1 = sin(position.x * 0.11 + uTime * 1.4) * 0.42;
       float wave2 = cos(position.z * 0.09 + uTime * 1.1) * 0.38;
       float wave3 = sin((position.x + position.z) * 0.18 - uTime * 2.0) * 0.18;
       transformed.y += wave1 + wave2 + wave3;
      `,
    );
  };
  const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
  oceanMesh.position.y = -2.1;
  oceanMesh.receiveShadow = true;
  scene.add(oceanMesh);

  // Starfield & Moon
  const starGeo = new THREE.BufferGeometry();
  const starCount = 550;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI * 0.42;
    const r = 180;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi) + 12;
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xe2e8f0, size: 0.9, sizeAttenuation: true })));

  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(9, 24, 24),
    new THREE.MeshBasicMaterial({ color: 0xfef3c7 }),
  );
  moon.position.set(-70, 68, -130);
  scene.add(moon);

  // ============================================================================
  // 2. SHIP HULL, MAIN DECK & OUTER PROMENADE
  // ============================================================================
  // Main Deck Surface
  const mainDeck = new THREE.Mesh(new THREE.BoxGeometry(51, 0.5, 78), teakMat);
  mainDeck.position.set(0, -0.25, -3);
  mainDeck.receiveShadow = true;
  shipGroup.add(mainDeck);

  // Lower Outer Hull Skirt
  const hullSkirt = new THREE.Mesh(new THREE.BoxGeometry(52.4, 3.4, 79), darkIronMat);
  hullSkirt.position.set(0, -2.0, -3);
  shipGroup.add(hullSkirt);

  // Pointed Ship Bow (Triangle Extrude at North -Z)
  const bowShape = new THREE.Shape();
  bowShape.moveTo(-25.5, 0);
  bowShape.lineTo(25.5, 0);
  bowShape.lineTo(0, 18);
  bowShape.closePath();
  const bowGeo = new THREE.ExtrudeGeometry(bowShape, { depth: 3.6, bevelEnabled: false });
  bowGeo.rotateX(Math.PI / 2);
  const bowHull = new THREE.Mesh(bowGeo, darkIronMat);
  bowHull.position.set(0, 0, -42);
  shipGroup.add(bowHull);

  const bowDeck = new THREE.Mesh(
    new THREE.ExtrudeGeometry(bowShape, { depth: 0.4, bevelEnabled: false }),
    teakMat,
  );
  bowDeck.rotation.x = Math.PI / 2;
  bowDeck.position.set(0, 0.01, -42);
  bowDeck.receiveShadow = true;
  shipGroup.add(bowDeck);

  // Perimeter Railings around Outer Promenade Deck
  const addRailingSegment = (x1: number, z1: number, x2: number, z2: number) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const angle = Math.atan2(dx, dz);
    const railGroup = new THREE.Group();
    railGroup.position.set((x1 + x2) / 2, 0, (z1 + z2) / 2);
    railGroup.rotation.y = angle;

    const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, len), mahoganyMat);
    topBar.position.y = 1.05;
    railGroup.add(topBar);

    const midBar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, len), brassMat);
    midBar.position.y = 0.58;
    railGroup.add(midBar);

    const posts = Math.max(2, Math.floor(len / 3));
    for (let i = 0; i <= posts; i++) {
      const pz = -len / 2 + (i / posts) * len;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.05, 8), darkIronMat);
      post.position.set(0, 0.52, pz);
      railGroup.add(post);
    }
    shipGroup.add(railGroup);
  };

  addRailingSegment(-25.2, 33.5, -25.2, -41.5);
  addRailingSegment(25.2, 33.5, 25.2, -41.5);
  addRailingSegment(-25.2, -41.5, 25.2, -41.5);
  addRailingSegment(-25.2, 33.5, -13.2, 33.5);
  addRailingSegment(13.2, 33.5, 25.2, 33.5);

  // Deck Lanterns & Orange Life Rings on Outer Promenade
  const lifeRingMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.45 });
  [-25.0, 25.0].forEach((rx) => {
    for (let z = -30; z <= 24; z += 18) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.12, 10, 20), lifeRingMat);
      ring.rotation.y = Math.PI / 2;
      ring.position.set(rx + (rx < 0 ? 0.15 : -0.15), 0.72, z);
      shipGroup.add(ring);

      // Deck lamp post
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.7, 8), darkIronMat);
      pole.position.set(rx + (rx < 0 ? 0.35 : -0.35), 1.35, z + 6);
      shipGroup.add(pole);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), warmGlowMat);
      bulb.position.set(rx + (rx < 0 ? 0.35 : -0.35), 2.75, z + 6);
      shipGroup.add(bulb);
    }
  });

  // Twin Lifeboats Hanging on Outer Flanks
  [-26.3, 26.3].forEach((lx) => {
    const boat = new THREE.Group();
    boat.position.set(lx, 1.4, -14);
    const hull = new THREE.Mesh(new THREE.CapsuleGeometry(0.9, 4.2, 6, 12), creamWallMat);
    hull.rotation.x = Math.PI / 2;
    hull.scale.set(1, 1, 0.65);
    boat.add(hull);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.18, 4.4), lifeRingMat);
    stripe.position.y = 0.2;
    boat.add(stripe);
    shipGroup.add(boat);
  });

  // Tall Smokestack at Stern & Foremast at Bow
  const funnel = new THREE.Group();
  funnel.position.set(0, 4.2, 29);
  const stackBody = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.5, 8.5, 24), darkIronMat);
  stackBody.position.y = 4.25;
  funnel.add(stackBody);
  const stackBand = new THREE.Mesh(new THREE.CylinderGeometry(2.08, 2.18, 1.4, 24), brassMat);
  stackBand.position.y = 6.2;
  funnel.add(stackBand);
  shipGroup.add(funnel);

  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.32, 14, 12), mahoganyMat);
  mast.position.set(0, 7, -47);
  shipGroup.add(mast);
  const mastYard = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 7.5, 8), mahoganyMat);
  mastYard.rotation.z = Math.PI / 2;
  mastYard.position.set(0, 10.5, -47);
  shipGroup.add(mastYard);

  // ============================================================================
  // 3. ARCHITECTURAL BULKHEAD WALLS & CEILINGS
  // ============================================================================
  const WALL_H = 4.2;
  const addWall = (x1: number, z1: number, x2: number, z2: number, mat = steelMat, thickness = 0.45) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(thickness, WALL_H, len), mat);
    mesh.position.set((x1 + x2) / 2, WALL_H / 2, (z1 + z2) / 2);
    mesh.rotation.y = Math.atan2(dx, dz);
    mesh.castShadow = shadowsEnabled;
    mesh.receiveShadow = true;
    shipGroup.add(mesh);

    // Brass skirting trim along floor
    const trim = new THREE.Mesh(new THREE.BoxGeometry(thickness + 0.08, 0.22, len), brassMat);
    trim.position.set((x1 + x2) / 2, 0.11, (z1 + z2) / 2);
    trim.rotation.y = Math.atan2(dx, dz);
    shipGroup.add(trim);
  };

  // Render every architectural bulkhead wall directly from SHIP_WALL_SEGMENTS
  // so 3D visuals and physical collision boxes stay 100% synchronized.
  SHIP_WALL_SEGMENTS.forEach((w) => {
    const mat =
      w.style === 'mahogany' ? mahoganyMat : w.style === 'cream' ? creamWallMat : steelMat;
    addWall(w.x1, w.z1, w.x2, w.z2, mat, w.thickness ?? 0.45);
  });

  // Bridge Front Panoramic Glass Window
  const bridgeLower = new THREE.Mesh(new THREE.BoxGeometry(17.4, 1.35, 0.45), steelMat);
  bridgeLower.position.set(0, 0.675, -35.0);
  shipGroup.add(bridgeLower);
  const bridgeGlass = new THREE.Mesh(new THREE.BoxGeometry(17.0, 2.6, 0.14), glassMat);
  bridgeGlass.position.set(0, 2.65, -35.0);
  shipGroup.add(bridgeGlass);

  // Indoor Ceiling Roof Deck (keeps rooms cozy & framed)
  const ceilingMat = new THREE.MeshStandardMaterial({ color: 0x1e2530, roughness: 0.7, metalness: 0.2 });
  const centerRoof = new THREE.Mesh(new THREE.BoxGeometry(40.8, 0.3, 45.4), ceilingMat);
  centerRoof.position.set(0, WALL_H + 0.15, -12.3);
  shipGroup.add(centerRoof);
  const aftRoof = new THREE.Mesh(new THREE.BoxGeometry(26.4, 0.3, 24.0), ceilingMat);
  aftRoof.position.set(0, WALL_H + 0.15, 23.2);
  shipGroup.add(aftRoof);

  // ============================================================================
  // 4. GRAND DINING SALOON (10-SEAT INTRO TABLE + DECORATIONS)
  // ============================================================================
  // Ornate Persian Carpet under banquet table
  const rugMat = new THREE.MeshStandardMaterial({
    map: textures.persianRug,
    roughness: 0.9,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(13.5, 19.5), rugMat);
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(0, 0.025, 0);
  rug.receiveShadow = true;
  shipGroup.add(rug);

  // Grand Mahogany Banquet Table
  const tableGroup = new THREE.Group();
  const tableTop = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.16, 11.4), mahoganyMat);
  tableTop.position.y = 0.88;
  tableTop.castShadow = shadowsEnabled;
  tableTop.receiveShadow = true;
  tableGroup.add(tableTop);

  // Brass edge molding around table
  const tableTrim = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.06, 11.5), brassMat);
  tableTrim.position.y = 0.85;
  tableGroup.add(tableTrim);

  // Pedestal legs
  [-3.8, 0, 3.8].forEach((tz) => {
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.44, 0.82, 14), mahoganyMat);
    ped.position.set(0, 0.41, tz);
    tableGroup.add(ped);
  });

  // Tableware for all 10 seats (Plates, Golden Goblets, Candles)
  const plateMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.2, metalness: 0.1 });
  BANQUET_SEATS.forEach((seat, idx) => {
    // 10 Ornate Chairs
    const chair = new THREE.Group();
    chair.position.set(seat.x, 0, seat.z);
    chair.rotation.y = seat.yaw;

    const seatCushion = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.1, 0.64), velvetMat);
    seatCushion.position.y = 0.48;
    chair.add(seatCushion);

    const chairBack = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.82, 0.1), mahoganyMat);
    chairBack.position.set(0, 0.9, -0.28);
    chair.add(chairBack);
    const backVelvet = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.6, 0.12), velvetMat);
    backVelvet.position.set(0, 0.92, -0.27);
    chair.add(backVelvet);

    [-0.28, 0.28].forEach((cx) => {
      [-0.26, 0.26].forEach((cz) => {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.025, 0.48, 8), mahoganyMat);
        leg.position.set(cx, 0.24, cz);
        chair.add(leg);
      });
    });
    shipGroup.add(chair);

    // Plate & Goblet positioned on table edge near each seat
    const dirX = Math.sin(seat.yaw);
    const dirZ = Math.cos(seat.yaw);
    const px = seat.x + dirX * 1.45;
    const pz = seat.z + dirZ * 1.45;

    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.03, 16), plateMat);
    plate.position.set(px, 0.97, pz);
    tableGroup.add(plate);

    const goblet = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.04, 0.18, 10), brassMat);
    goblet.position.set(px + (idx % 2 === 0 ? 0.25 : -0.25), 1.05, pz);
    tableGroup.add(goblet);
  });

  // Candelabras on Table
  [-3.2, 3.2].forEach((cz) => {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 0.38, 12), brassMat);
    base.position.set(0, 1.15, cz);
    tableGroup.add(base);
    [-0.22, 0, 0.22].forEach((cx) => {
      const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.22, 8), plateMat);
      candle.position.set(cx, 1.42, cz);
      tableGroup.add(candle);
      const flame = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), warmGlowMat);
      flame.position.set(cx, 1.56, cz);
      tableGroup.add(flame);
    });
  });

  // Central Emergency Brass Bell Pedestal (at 0, 0)
  const bellMesh = new THREE.Group();
  bellMesh.position.set(EMERGENCY_BELL_POS.x, 0.96, EMERGENCY_BELL_POS.z);
  const bellStand = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.34, 0.28, 16), darkIronMat);
  bellStand.position.y = 0.14;
  bellMesh.add(bellStand);
  const bellDome = new THREE.Mesh(
    new THREE.ConeGeometry(0.24, 0.36, 18),
    new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.18, metalness: 0.92 }),
  );
  bellDome.position.y = 0.44;
  bellMesh.add(bellDome);
  const bellRing = new THREE.Mesh(
    new THREE.RingGeometry(0.45, 0.55, 24),
    new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide }),
  );
  bellRing.rotation.x = -Math.PI / 2;
  bellRing.position.y = 0.02;
  bellMesh.add(bellRing);
  tableGroup.add(bellMesh);

  shipGroup.add(tableGroup);

  // Twin Hanging Brass Chandeliers in Saloon
  [-4.0, 4.0].forEach((cz) => {
    const chand = new THREE.Group();
    chand.position.set(0, WALL_H - 0.1, cz);
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.9, 8), brassMat);
    chain.position.y = -0.45;
    chand.add(chain);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.06, 10, 24), brassMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -0.9;
    chand.add(ring);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const globe = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), warmGlowMat);
      globe.position.set(Math.cos(a) * 0.95, -0.78, Math.sin(a) * 0.95);
      chand.add(globe);
    }
    shipGroup.add(chand);

    const pLight = new THREE.PointLight(0xffbe6b, 22, 22, 1.5);
    pLight.position.set(0, 3.0, cz);
    shipGroup.add(pLight);
    chandelierLights.push(pLight);
    interiorLights.push(pLight);
  });

  // Framed Maritime Oil Paintings on Saloon Walls
  const artMat = new THREE.MeshStandardMaterial({ map: textures.painting, roughness: 0.4 });
  [
    { x: -9.92, y: 2.3, z: -7.2, ry: Math.PI / 2 },
    { x: -9.92, y: 2.3, z: 7.2, ry: Math.PI / 2 },
    { x: 9.92, y: 2.3, z: -7.2, ry: -Math.PI / 2 },
    { x: 9.92, y: 2.3, z: 7.2, ry: -Math.PI / 2 },
  ].forEach((p) => {
    const frame = new THREE.Group();
    frame.position.set(p.x, p.y, p.z);
    frame.rotation.y = p.ry;
    const outer = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.6, 0.1), brassMat);
    frame.add(outer);
    const canvasMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.35), artMat);
    canvasMesh.position.z = 0.06;
    frame.add(canvasMesh);
    shipGroup.add(frame);
  });

  // ============================================================================
  // 5. CAPTAIN'S BRIDGE (BOW)
  // ============================================================================
  const helmConsole = new THREE.Group();
  helmConsole.position.set(0, 0, -32.2);
  const helmStand = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.15, 1.4), mahoganyMat);
  helmStand.position.y = 0.575;
  helmConsole.add(helmStand);

  const helmWheel = new THREE.Group();
  helmWheel.position.set(0, 1.35, 0.78);
  const wheelRing = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.05, 10, 24), mahoganyMat);
  helmWheel.add(wheelRing);
  const wheelHub = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.15, 12), brassMat);
  wheelHub.rotation.x = Math.PI / 2;
  helmWheel.add(wheelHub);
  for (let s = 0; s < 8; s++) {
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.15, 6), brassMat);
    spoke.rotation.z = (s / 8) * Math.PI;
    helmWheel.add(spoke);
  }
  helmConsole.add(helmWheel);

  // Bridge Radar Monitor & Map Table
  const bridgeMap = new THREE.Mesh(
    new THREE.PlaneGeometry(1.2, 0.9),
    new THREE.MeshStandardMaterial({ map: textures.worldMap, roughness: 0.6 }),
  );
  bridgeMap.rotation.x = -Math.PI / 2;
  bridgeMap.position.set(-0.85, 1.16, 0);
  helmConsole.add(bridgeMap);

  const bridgeRadar = new THREE.Mesh(
    new THREE.PlaneGeometry(0.75, 0.75),
    new THREE.MeshBasicMaterial({ map: textures.radarScreen }),
  );
  bridgeRadar.rotation.x = -Math.PI / 3;
  bridgeRadar.position.set(0.95, 1.38, 0.1);
  helmConsole.add(bridgeRadar);
  shipGroup.add(helmConsole);

  // ============================================================================
  // 6. ENGINE ROOM (STERN) - ANIMATED PISTONS, BOILER & PIPES
  // ============================================================================
  [-7.0, 7.0].forEach((ex) => {
    const engBlock = new THREE.Group();
    engBlock.position.set(ex, 0, 28.5);
    const base = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.4, 5.6), darkIronMat);
    base.position.y = 0.7;
    engBlock.add(base);

    // 3 Moving Pistons per engine
    for (let p = -1.6; p <= 1.6; p += 1.6) {
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.2, 14), copperMat);
      cyl.position.set(0, 1.9, p);
      engBlock.add(cyl);
      const piston = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.1, 12), brassMat);
      piston.position.set(0, 2.2, p);
      engBlock.add(piston);
      pistons.push(piston);
    }

    // Spinning Flywheel
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.14, 10, 24), brassMat);
    wheel.rotation.y = Math.PI / 2;
    wheel.position.set(ex < 0 ? 2.35 : -2.35, 1.3, 0);
    engBlock.add(wheel);
    flywheels.push(wheel);

    // Pressure Gauges
    const gauge = new THREE.Mesh(
      new THREE.CircleGeometry(0.32, 18),
      new THREE.MeshBasicMaterial({ map: textures.brassGauge }),
    );
    gauge.position.set(0, 1.9, -2.82);
    gauge.rotation.y = Math.PI;
    engBlock.add(gauge);

    shipGroup.add(engBlock);
  });

  // Glowing Boiler Furnace at Stern wall
  const boiler = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.8, 3.2, 18), darkIronMat);
  boiler.position.set(0, 1.6, 33.4);
  shipGroup.add(boiler);
  const furnaceGlow = new THREE.Mesh(
    new THREE.CircleGeometry(0.85, 16),
    new THREE.MeshBasicMaterial({ color: 0xf97316 }),
  );
  furnaceGlow.position.set(0, 1.1, 31.58);
  furnaceGlow.rotation.y = Math.PI;
  shipGroup.add(furnaceGlow);

  // ============================================================================
  // 7. MEDBAY (NE), COMMS (NW), CARGO (W), GALLEY (E) DECORATIONS
  // ============================================================================
  // Medbay Checkered Floor + Beds + Green Cross
  const medFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(9.2, 11.8),
    new THREE.MeshStandardMaterial({
      map: textures.tileFloor,
      roughness: 0.35,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  medFloor.rotation.x = -Math.PI / 2;
  medFloor.position.set(15.5, 0.02, -17.0);
  shipGroup.add(medFloor);

  [-20.3, -14.1].forEach((bz) => {
    const bed = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.55, 1.8), creamWallMat);
    bed.position.set(17.5, 0.275, bz);
    shipGroup.add(bed);
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.18, 1.2), new THREE.MeshStandardMaterial({ color: 0x38bdf8 }));
    pillow.position.set(18.5, 0.62, bz);
    shipGroup.add(pillow);
  });

  // Medbay Scanner Pad
  const scanPad = new THREE.Mesh(
    new THREE.CylinderGeometry(1.0, 1.1, 0.1, 20),
    new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x059669, emissiveIntensity: 0.6 }),
  );
  scanPad.position.set(13.5, 0.06, -20.0);
  shipGroup.add(scanPad);

  // Comms Radio Racks & Rotating Radar Dish outside
  const radioRack = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.5, 1.1), darkIronMat);
  radioRack.position.set(-16.5, 1.25, -21.2);
  shipGroup.add(radioRack);
  const oscScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(1.4, 0.8),
    new THREE.MeshBasicMaterial({ map: textures.radarScreen }),
  );
  oscScreen.position.set(-16.5, 1.65, -20.62);
  shipGroup.add(oscScreen);

  const radarDish = new THREE.Group();
  radarDish.position.set(-16.5, WALL_H + 0.5, -18.0);
  const dishPed = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.35, 1.2, 10), darkIronMat);
  radarDish.add(dishPed);
  const dishBowl = new THREE.Mesh(new THREE.ConeGeometry(1.1, 0.5, 16, 1, true), brassMat);
  dishBowl.rotation.x = Math.PI / 3;
  dishBowl.position.y = 0.85;
  radarDish.add(dishBowl);
  shipGroup.add(radarDish);

  // Cargo Hold Crates & Barrels
  const crateMat = new THREE.MeshStandardMaterial({ map: textures.teakWood, roughness: 0.85 });
  const crateCoords = [
    { x: -17.2, y: 0.75, z: 6.5, s: 1.5 },
    { x: -17.1, y: 2.1, z: 6.5, s: 1.2 },
    { x: -17.8, y: 0.65, z: -7.5, s: 1.3 },
  ];
  crateCoords.forEach((c) => {
    const crate = new THREE.Mesh(new THREE.BoxGeometry(c.s, c.s, c.s), crateMat);
    crate.position.set(c.x, c.y, c.z);
    crate.castShadow = shadowsEnabled;
    shipGroup.add(crate);
  });
  [-15.2, -13.4].forEach((bx, i) => {
    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.45, 1.25, 14),
      new THREE.MeshStandardMaterial({ color: i === 0 ? 0x1d4ed8 : 0xb91c1c, roughness: 0.4, metalness: 0.5 }),
    );
    barrel.position.set(bx, 0.625, 7.2);
    shipGroup.add(barrel);
  });

  // Galley Counter & Copper Pots
  const galleyCounter = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.0, 4.6), mahoganyMat);
  galleyCounter.position.set(16.7, 0.5, 4.8);
  shipGroup.add(galleyCounter);
  const pot1 = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.38, 14), copperMat);
  pot1.position.set(16.5, 1.19, 3.8);
  shipGroup.add(pot1);
  const pot2 = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.22, 0.3, 14), copperMat);
  pot2.position.set(16.7, 1.15, 5.2);
  shipGroup.add(pot2);

  // ============================================================================
  // 8. ROOM POINT LIGHTS & ALARM LIGHTS
  // ============================================================================
  const roomLights: Array<[number, number, number, number]> = [
    [0, 3.4, -29.0, 0x93c5fd], // Bridge cool instrument glow
    [-15.5, 3.4, -17.0, 0xfcd34d], // Comms
    [15.5, 3.4, -17.0, 0xd1fae5], // Medbay
    [-15.5, 3.4, 0, 0xfbbf24], // Cargo
    [15.5, 3.4, 0, 0xfef08a], // Galley
    [0, 3.4, 28.5, 0xfb923c], // Engine boiler warmth
    [0, 3.4, -16.5, 0xfde68a], // Forward corridor
    [0, 3.4, 17.0, 0xfde68a], // Aft corridor
  ];
  roomLights.forEach(([x, y, z, col]) => {
    const l = new THREE.PointLight(col, 15, 20, 1.5);
    l.position.set(x, y, z);
    shipGroup.add(l);
    interiorLights.push(l);
  });

  // Red Sabotage Alarm Lights
  [
    [0, 3.6, 0],
    [0, 3.6, 26],
    [0, 3.6, -28],
  ].forEach(([x, y, z]) => {
    const al = new THREE.PointLight(0xef4444, 0, 26, 1.4);
    al.position.set(x, y, z);
    shipGroup.add(al);
    alarmLights.push(al);
  });

  // ============================================================================
  // 9. INTERACTIVE TASK TERMINALS & IMPOSTER VENTS
  // ============================================================================
  DEFAULT_TASKS.forEach((t) => {
    const ped = new THREE.Group();
    ped.position.set(t.x, 0, t.z);
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, 1.05, 12), brassMat);
    stand.position.y = 0.525;
    ped.add(stand);

    const beacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.24, 0),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.9,
        roughness: 0.2,
        metalness: 0.3,
      }),
    );
    beacon.position.y = 1.42;
    ped.add(beacon);
    taskBeacons.set(t.id, beacon);

    const floorRing = new THREE.Mesh(
      new THREE.RingGeometry(0.7, 0.82, 24),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.65 }),
    );
    floorRing.rotation.x = -Math.PI / 2;
    floorRing.position.y = 0.035;
    ped.add(floorRing);

    shipGroup.add(ped);
  });

  SHIP_VENTS.forEach((v) => {
    const ventGroup = new THREE.Group();
    ventGroup.position.set(v.x, 0.03, v.z);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.06, 1.1), darkIronMat);
    ventGroup.add(frame);
    for (let i = -0.35; i <= 0.35; i += 0.175) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 0.06), brassMat);
      slat.position.z = i;
      ventGroup.add(slat);
    }
    shipGroup.add(ventGroup);
  });

  return {
    shipGroup,
    oceanMesh,
    oceanUniforms,
    helmWheel,
    pistons,
    flywheels,
    chandelierLights,
    interiorLights,
    alarmLights,
    taskBeacons,
    bellMesh,
    radarDish,
    update: (time: number, lightsSabotaged: boolean, criticalSabotage: boolean) => {
      oceanUniforms.uTime.value = time;
      // Gentle ship roll & pitch in the waves
      shipGroup.rotation.z = Math.sin(time * 0.65) * 0.012;
      shipGroup.rotation.x = Math.cos(time * 0.45) * 0.008;

      helmWheel.rotation.z = Math.sin(time * 0.5) * 0.22;
      radarDish.rotation.y = time * 1.1;

      pistons.forEach((p, idx) => {
        p.position.y = 2.25 + Math.sin(time * 8 + idx * 1.5) * 0.24;
      });
      flywheels.forEach((fw) => {
        fw.rotation.x = time * 4.2;
      });

      taskBeacons.forEach((b, idx) => {
        b.rotation.y = time * 1.6;
        b.position.y = 1.42 + Math.sin(time * 2.5 + idx.length) * 0.08;
      });

      const targetIntensity = lightsSabotaged ? 1.8 : 16;
      interiorLights.forEach((l) => {
        l.intensity = THREE.MathUtils.lerp(l.intensity, targetIntensity, 0.08);
      });

      const alarmPulse = criticalSabotage ? Math.max(0, Math.sin(time * 7)) * 32 : 0;
      alarmLights.forEach((al) => {
        al.intensity = alarmPulse;
      });
    },
  };
}
