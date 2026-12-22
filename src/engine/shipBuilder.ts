import * as THREE from 'three';
import type { MapId, TimeOfDay, WeatherMode } from '../types/game';
import type { ShipTextures } from './textures';
import { getMapDefinition } from './shipLayout';

export interface ShipWorldHandles {
  worldRoot: THREE.Group;
  shipGroup: THREE.Group;
  oceanMesh: THREE.Mesh;
  oceanUniforms: { uTime: { value: number } };
  interiorLights: THREE.PointLight[];
  alarmLights: THREE.PointLight[];
  taskBeacons: Map<string, THREE.Mesh>;
  bellMesh: THREE.Group;
  update: (
    time: number,
    lightsSabotaged: boolean,
    criticalSabotage: boolean,
    krakenActive?: boolean,
  ) => void;
  dispose: () => void;
}

export function buildShipWorld(
  scene: THREE.Scene,
  textures: ShipTextures,
  shadowsEnabled: boolean,
  mapId: MapId = 'sovereign',
  isMobile = false,
  weatherMode: WeatherMode = 'clear',
  timeOfDay: TimeOfDay = 'day',
): ShipWorldHandles {
  const mapDef = getMapDefinition(mapId);
  const worldRoot = new THREE.Group();
  const shipGroup = new THREE.Group();
  worldRoot.add(shipGroup);
  scene.add(worldRoot);

  const interiorLights: THREE.PointLight[] = [];
  const alarmLights: THREE.PointLight[] = [];
  const taskBeacons = new Map<string, THREE.Mesh>();
  const animatedSpinners: THREE.Object3D[] = [];
  const pistons: THREE.Mesh[] = [];
  const flywheels: THREE.Mesh[] = [];
  const chandeliers: THREE.Group[] = [];
  const smokePuffs: Array<{ mesh: THREE.Mesh; seed: number }> = [];
  const sprayDrops: Array<{ mesh: THREE.Mesh; seed: number; side: number }> = [];
  const lighthouseBeams: THREE.Object3D[] = [];
  const candleFlames: THREE.Mesh[] = [];

  // ============================================================================
  // 0. FULL PBR MATERIALS (Albedo + Tangent-Space Normal + Roughness)
  // ============================================================================
  const teakMat = new THREE.MeshStandardMaterial({
    map: textures.teakWood,
    normalMap: textures.teakNormal,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: textures.teakRoughness,
    color: mapId === 'galleon' ? 0x876246 : mapId === 'island' ? 0xd2b38c : 0xffffff,
    roughness: 0.72,
    metalness: 0.05,
  });
  const mahoganyMat = new THREE.MeshStandardMaterial({
    map: textures.mahogany,
    normalMap: textures.mahoganyNormal,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughnessMap: textures.mahoganyRoughness,
    color: mapId === 'galleon' ? 0x72402b : 0xffffff,
    roughness: 0.56,
    metalness: 0.1,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    map: textures.steelHull,
    normalMap: textures.steelNormal,
    normalScale: new THREE.Vector2(1.2, 1.2),
    roughnessMap: textures.steelRoughness,
    color: mapId === 'submersible' ? 0x3b5875 : 0xffffff,
    roughness: mapId === 'submersible' ? 0.58 : 0.64,
    metalness: 0.72,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.stoneAlbedo,
    normalMap: textures.stoneNormal,
    normalScale: new THREE.Vector2(1.25, 1.25),
    roughness: 0.88,
    metalness: 0.04,
  });
  const sandMat = new THREE.MeshStandardMaterial({
    map: textures.sandAlbedo,
    normalMap: textures.sandNormal,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughness: 0.94,
    metalness: 0.02,
  });
  const darkIronMat = new THREE.MeshStandardMaterial({
    normalMap: textures.steelNormal,
    normalScale: new THREE.Vector2(0.6, 0.6),
    color: mapId === 'submersible' ? 0x102030 : 0x1b232e,
    roughness: 0.44,
    metalness: 0.82,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: mapId === 'submersible' ? 0x38bdf8 : 0xd4a353,
    roughness: 0.22,
    metalness: 0.92,
  });
  const copperMat = new THREE.MeshStandardMaterial({
    color: mapId === 'submersible' ? 0x0ea5e9 : 0xb86b3a,
    roughness: 0.26,
    metalness: 0.86,
  });
  const velvetMat = new THREE.MeshStandardMaterial({
    normalMap: textures.fabricNormal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    color: mapId === 'submersible' ? 0x0f3b57 : 0x7f1d1d,
    roughness: 0.88,
    metalness: 0.04,
  });
  const creamWallMat = new THREE.MeshStandardMaterial({
    map: textures.plasterAlbedo,
    normalMap: textures.plasterNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    color: mapId === 'submersible' ? 0xd2eaf7 : 0xf4ede0,
    roughness: 0.76,
    metalness: 0.04,
  });
  const ropeMat = new THREE.MeshStandardMaterial({
    normalMap: textures.fabricNormal,
    normalScale: new THREE.Vector2(1.0, 1.0),
    color: 0xc29b61,
    roughness: 0.92,
    metalness: 0.02,
  });
  const tileMat = new THREE.MeshStandardMaterial({
    map: textures.tileFloor,
    roughness: 0.34,
    metalness: 0.08,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const glassMat = isMobile
    ? new THREE.MeshStandardMaterial({
        color: 0xbae6fd,
        roughness: 0.1,
        metalness: 0.18,
        transparent: true,
        opacity: 0.36,
      })
    : new THREE.MeshPhysicalMaterial({
        color: 0xbae6fd,
        roughness: 0.05,
        metalness: 0.12,
        transparent: true,
        opacity: 0.36,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
      });
  const warmGlowMat = new THREE.MeshBasicMaterial({
    color: mapId === 'submersible' ? 0x67e8f9 : 0xffd27d,
  });

  // ============================================================================
  // 1. ATMOSPHERIC SKY DOME, CLOUD LAYER, DISTANT HORIZON & DYNAMIC PBR OCEAN
  // ============================================================================
  const baseSky =
    mapId === 'submersible'
      ? mapDef.skyColor
      : timeOfDay === 'night'
        ? 0x050b18
        : timeOfDay === 'sunset'
          ? 0xa14d2c
          : mapDef.skyColor;
  const baseFog =
    mapId === 'submersible'
      ? mapDef.fogColor
      : timeOfDay === 'night'
        ? 0x0a1629
        : timeOfDay === 'sunset'
          ? 0xc46b45
          : mapDef.fogColor;
  const fogDensity =
    weatherMode === 'fog'
      ? 0.019
      : weatherMode === 'storm'
        ? 0.0095
        : mapDef.fogDensity * 0.88;
  scene.background = new THREE.Color(baseSky);
  scene.fog = new THREE.FogExp2(baseFog, fogDensity);

  const zenithCol = new THREE.Color(
    mapId === 'submersible'
      ? 0x02172b
      : timeOfDay === 'night'
        ? 0x030712
        : timeOfDay === 'sunset'
          ? 0x2b2548
          : mapId === 'galleon'
            ? 0x26385e
            : mapId === 'island'
              ? 0x1a68b2
              : 0x164a85,
  );
  const horizonCol = new THREE.Color(baseFog);
  const skyGeo = new THREE.SphereGeometry(290, 32, 20);
  const skyPosAttr = skyGeo.attributes.position;
  const skyColors = new Float32Array(skyPosAttr.count * 3);
  const _tmpCol = new THREE.Color();
  for (let i = 0; i < skyPosAttr.count; i++) {
    const y = skyPosAttr.getY(i);
    const t = THREE.MathUtils.clamp((y + 12) / 170, 0, 1);
    _tmpCol.copy(horizonCol).lerp(zenithCol, Math.pow(t, 0.85));
    skyColors[i * 3] = _tmpCol.r;
    skyColors[i * 3 + 1] = _tmpCol.g;
    skyColors[i * 3 + 2] = _tmpCol.b;
  }
  skyGeo.setAttribute('color', new THREE.BufferAttribute(skyColors, 3));
  const skyDome = new THREE.Mesh(
    skyGeo,
    new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false }),
  );
  worldRoot.add(skyDome);

  // Volumetric Panoramic Cloud Canopy Sphere (visible on surface maps)
  let cloudDome: THREE.Mesh | null = null;
  if (mapId !== 'submersible') {
    const cloudTint =
      timeOfDay === 'night'
        ? 0x3b4d70
        : timeOfDay === 'sunset'
          ? 0xffb38a
          : weatherMode === 'storm'
            ? 0x64748b
            : 0xffffff;
    cloudDome = new THREE.Mesh(
      new THREE.SphereGeometry(265, 32, 18),
      new THREE.MeshBasicMaterial({
        map: textures.skyClouds,
        color: cloudTint,
        transparent: true,
        opacity: timeOfDay === 'night' ? 0.28 : weatherMode === 'storm' ? 0.58 : 0.42,
        side: THREE.BackSide,
        depthWrite: false,
        fog: true,
      }),
    );
    worldRoot.add(cloudDome);
  }

  // Distant Maritime Horizon Silhouettes (Islands / Lighthouses / Vessels)
  if (mapId !== 'submersible') {
    const distantMat = new THREE.MeshStandardMaterial({
      color: mapId === 'island' ? 0x264b3b : 0x1e2c3d,
      roughness: 0.92,
      metalness: 0.04,
    });
    const distantIsles: Array<[number, number, number, number]> = [
      [-155, -140, 32, 14],
      [148, -110, 40, 18],
      [-140, 125, 28, 12],
      [165, 130, 36, 15],
    ];
    distantIsles.forEach(([ix, iz, rad, h]) => {
      const m = new THREE.Mesh(new THREE.ConeGeometry(rad, h, 9), distantMat);
      m.position.set(ix, h * 0.35 - 2.0, iz);
      worldRoot.add(m);
    });
  }

  // Dynamic Gerstner-Style Ocean with True Normal Map & Whitecap Crest Blending
  const oceanUniforms = { uTime: { value: 0 } };
  const oceanSegs = isMobile ? 72 : 128;
  const oceanGeo = new THREE.PlaneGeometry(580, 580, oceanSegs, oceanSegs);
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanMat = isMobile
    ? new THREE.MeshStandardMaterial({
        color: mapDef.oceanColor,
        normalMap: textures.oceanNormal,
        normalScale: new THREE.Vector2(1.15, 1.15),
        roughness: mapId === 'submersible' ? 0.32 : 0.14,
        metalness: mapId === 'submersible' ? 0.35 : 0.56,
        emissive: mapId === 'submersible' ? 0x052c47 : 0x06344f,
        emissiveIntensity: 0.32,
      })
    : new THREE.MeshPhysicalMaterial({
        color: mapDef.oceanColor,
        normalMap: textures.oceanNormal,
        normalScale: new THREE.Vector2(1.35, 1.35),
        roughness: mapId === 'submersible' ? 0.28 : 0.09,
        metalness: mapId === 'submersible' ? 0.38 : 0.62,
        clearcoat: 0.92,
        clearcoatRoughness: 0.08,
        emissive: mapId === 'submersible' ? 0x052c47 : 0x06344f,
        emissiveIntensity: 0.3,
      });
  oceanMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = oceanUniforms.uTime;
    shader.vertexShader =
      `uniform float uTime;\nvarying float vWaveCrest;\nvarying float vShoreDist;\n` +
      shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       float wave1 = sin(position.x * 0.11 + uTime * 1.65) * 0.58;
       float wave2 = cos(position.z * 0.095 + uTime * 1.25) * 0.48;
       float wave3 = sin((position.x + position.z) * 0.21 - uTime * 2.4) * 0.26;
       float wave4 = cos((position.x - position.z * 0.7) * 0.31 + uTime * 2.9) * 0.14;
       float totalH = wave1 + wave2 + wave3 + wave4;
       transformed.y += totalH;
       vWaveCrest = smoothstep(0.55, 1.30, totalH);
       vShoreDist = length(position.xz);
      `,
    );
    shader.fragmentShader =
      `varying float vWaveCrest;\nvarying float vShoreDist;\n` + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <dithering_fragment>',
      `
       float shallowRing = 1.0 - smoothstep(26.0, 56.0, vShoreDist);
       gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.08, 0.52, 0.62), shallowRing * ${mapId === 'island' ? '0.45' : '0.12'});
       gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.84, 0.94, 0.99), vWaveCrest * 0.28);
       #include <dithering_fragment>
      `,
    );
  };
  const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
  oceanMesh.position.y = -1.25;
  oceanMesh.receiveShadow = true;
  worldRoot.add(oceanMesh);

  // Sparkling sun/moon reflection wake & hull sea-foam along both sides
  const wakeMat = new THREE.MeshBasicMaterial({
    color: mapId === 'submersible' ? 0x7dd3fc : 0xe0f2fe,
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
  });
  const wakeHalfX = mapDef.deckRect.width / 2 + 2.5;
  const wakeLen = mapDef.deckRect.length + 14;
  const portWake = new THREE.Mesh(new THREE.PlaneGeometry(3.8, wakeLen), wakeMat);
  portWake.rotation.x = -Math.PI / 2;
  portWake.position.set(-wakeHalfX, -0.8, mapDef.deckRect.centerZ);
  portWake.visible = mapId !== 'island';
  worldRoot.add(portWake);

  const stbdWake = new THREE.Mesh(new THREE.PlaneGeometry(3.8, wakeLen), wakeMat);
  stbdWake.rotation.x = -Math.PI / 2;
  stbdWake.position.set(wakeHalfX, -0.8, mapDef.deckRect.centerZ);
  stbdWake.visible = mapId !== 'island';
  worldRoot.add(stbdWake);

  const bowWakeBaseZ = (mapDef.deckRect.bowTipZ ?? -55) + 4;
  const bowWake = new THREE.Mesh(
    new THREE.RingGeometry(wakeHalfX * 0.55, wakeHalfX * 0.72, 30, 1, Math.PI * 0.15, Math.PI * 0.7),
    wakeMat,
  );
  bowWake.rotation.x = -Math.PI / 2;
  bowWake.position.set(0, -0.76, bowWakeBaseZ);
  bowWake.visible = mapId !== 'island';
  worldRoot.add(bowWake);

  // Starfield / deep-sea bioluminescence
  const starGeo = new THREE.BufferGeometry();
  const starCount = 540;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI * 0.45;
    const r = mapId === 'submersible' ? 85 : 225;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi) + 8;
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starPoints = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({
      color: mapId === 'submersible' ? 0x38bdf8 : 0xfef9e7,
      size: mapId === 'submersible' ? 1.15 : 0.78,
      sizeAttenuation: true,
      transparent: true,
      opacity: mapId === 'submersible' ? 0.85 : timeOfDay === 'sunset' ? 0.28 : 0.76,
    }),
  );
  starPoints.visible = mapId === 'submersible' || timeOfDay !== 'day';
  worldRoot.add(starPoints);

  // Sea-Spray Ocean Mist Particles sweeping past moving ships' bows
  const sprayMat = new THREE.MeshBasicMaterial({
    color: mapId === 'submersible' ? 0x7dd3fc : 0xe0f2fe,
    transparent: true,
    opacity: 0.42,
  });
  const sprayGeo = new THREE.SphereGeometry(0.14, 6, 6);
  if (mapId !== 'island') {
    for (let i = 0; i < 20; i++) {
      const drop = new THREE.Mesh(sprayGeo, sprayMat);
      const side = i % 2 === 0 ? -1 : 1;
      drop.position.set(side * (23 + Math.random() * 4), 0.5, -42 + i * 3);
      worldRoot.add(drop);
      sprayDrops.push({ mesh: drop, seed: i * 0.61, side });
    }
  }

  // Radiant Sun / Harvest Moon + Corona + Shimmering Light
  const sunPos = new THREE.Vector3(-56, timeOfDay === 'sunset' ? 22 : 52, -135);
  const sunColor =
    mapId === 'submersible'
      ? 0x7dd3fc
      : timeOfDay === 'night'
        ? 0xe2e8f0
        : timeOfDay === 'sunset'
          ? 0xff9e5e
          : mapId === 'galleon'
            ? 0xffb74d
            : 0xfff6d1;
  const sunSphere = new THREE.Mesh(
    new THREE.SphereGeometry(mapId === 'submersible' ? 7.5 : 12, 28, 28),
    new THREE.MeshBasicMaterial({ color: sunColor, fog: false }),
  );
  sunSphere.position.copy(sunPos);
  worldRoot.add(sunSphere);

  const sunHalo = new THREE.Mesh(
    new THREE.SphereGeometry(mapId === 'submersible' ? 13 : 23, 24, 24),
    new THREE.MeshBasicMaterial({
      color: mapId === 'submersible' ? 0x38bdf8 : timeOfDay === 'night' ? 0x94a3b8 : 0xfbbf24,
      transparent: true,
      opacity: 0.24,
      fog: false,
    }),
  );
  sunHalo.position.copy(sunPos);
  worldRoot.add(sunHalo);

  const sunCorona = new THREE.Mesh(
    new THREE.SphereGeometry(mapId === 'submersible' ? 19 : 36, 24, 24),
    new THREE.MeshBasicMaterial({
      color: mapId === 'submersible' ? 0x0ea5e9 : timeOfDay === 'night' ? 0x64748b : 0xf59e0b,
      transparent: true,
      opacity: 0.1,
      fog: false,
    }),
  );
  sunCorona.position.copy(sunPos);
  worldRoot.add(sunCorona);

  const sunDirectLight = new THREE.DirectionalLight(
    mapId === 'submersible'
      ? 0x7dd3fc
      : timeOfDay === 'night'
        ? 0xcbd5e1
        : timeOfDay === 'sunset'
          ? 0xffb074
          : 0xffe8b8,
    mapId === 'submersible' ? 1.15 : timeOfDay === 'night' ? 0.95 : 1.85,
  );
  sunDirectLight.position.set(-42, 48, -95);
  worldRoot.add(sunDirectLight);

  // ============================================================================
  // 2. VESSEL DECK, HULL, ISLAND BEACH TERRAIN, LIFEBOATS & WINCH
  // ============================================================================
  const deckFloorMat =
    mapId === 'submersible' ? steelMat : mapId === 'island' ? stoneMat : teakMat;
  const deckWidth = mapDef.deckRect.width;
  const deckLen = mapDef.deckRect.length;
  const deckCenterZ = mapDef.deckRect.centerZ;
  const bowJoinZ = deckCenterZ - deckLen / 2;
  const bowLen = mapDef.deckRect.bowLen ?? 20;

  const mainDeck = new THREE.Mesh(new THREE.BoxGeometry(deckWidth, 0.5, deckLen), deckFloorMat);
  mainDeck.position.set(0, -0.25, deckCenterZ);
  mainDeck.receiveShadow = true;
  shipGroup.add(mainDeck);

  // Checkered Tile Floors & Forest Clearing Grounds from mapDef.tileRects
  mapDef.tileRects.forEach((tr) => {
    const mat = tr.color
      ? new THREE.MeshStandardMaterial({
          color: tr.color,
          roughness: 0.65,
          metalness: 0.08,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        })
      : tileMat;
    const tileMesh = new THREE.Mesh(new THREE.PlaneGeometry(tr.w, tr.l), mat);
    tileMesh.rotation.x = -Math.PI / 2;
    tileMesh.position.set(tr.x, 0.018, tr.z);
    tileMesh.receiveShadow = true;
    shipGroup.add(tileMesh);
  });

  // Harbor Pier + Inclined Boarding Gangplank (used in Opening Boarding Cinematic + World Detail)
  {
    const bp = mapDef.boardingPath;
    const pierGroup = new THREE.Group();
    const pierW = 8.5;
    const pierL = 16.0;
    const pierPlatform = new THREE.Mesh(new THREE.BoxGeometry(pierW, 0.6, pierL), teakMat);
    pierPlatform.position.set(bp.plankX1 - 3.6, -0.85, bp.plankZ1);
    pierPlatform.receiveShadow = true;
    pierGroup.add(pierPlatform);

    // Timber pilings in sea under dock
    [-6, 0, 6].forEach((pz) => {
      [-3, 3].forEach((px) => {
        const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 3.6, 8), mahoganyMat);
        pile.position.set(bp.plankX1 - 3.6 + px, -2.0, bp.plankZ1 + pz);
        pierGroup.add(pile);
      });
    });

    // Inclined wooden gangplank connecting dock (-0.55y) up onto ship deck (+0.05y)
    const dxP = bp.plankX2 - bp.plankX1;
    const dzP = bp.plankZ2 - bp.plankZ1;
    const plankLen = Math.hypot(dxP, dzP) + 1.2;
    const plankGroup = new THREE.Group();
    plankGroup.position.set((bp.plankX1 + bp.plankX2) / 2, -0.22, (bp.plankZ1 + bp.plankZ2) / 2);
    plankGroup.rotation.y = Math.atan2(dxP, dzP);
    const plankDeck = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.22, plankLen), teakMat);
    plankDeck.rotation.x = -0.055;
    plankDeck.receiveShadow = true;
    plankGroup.add(plankDeck);
    [-1.78, 1.78].forEach((rx) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.9, plankLen), ropeMat);
      rail.position.set(rx, 0.45, 0);
      plankGroup.add(rail);
    });
    pierGroup.add(plankGroup);
    shipGroup.add(pierGroup);
  }

  if (mapId === 'island') {
    const islandSandApron = new THREE.Mesh(new THREE.CylinderGeometry(64, 78, 1.65, 36), sandMat);
    islandSandApron.scale.set(0.95, 1, 1.28);
    islandSandApron.position.set(0, -1.08, deckCenterZ);
    islandSandApron.receiveShadow = true;
    shipGroup.add(islandSandApron);

    const seawall = new THREE.Mesh(
      new THREE.BoxGeometry(deckWidth + 1.6, 1.8, deckLen + 1.2),
      stoneMat,
    );
    seawall.position.set(0, -1.15, deckCenterZ);
    shipGroup.add(seawall);

    const boardwalk = new THREE.Mesh(new THREE.BoxGeometry(deckWidth - 2, 0.08, 7.2), teakMat);
    boardwalk.position.set(0, 0.03, -62.5);
    boardwalk.receiveShadow = true;
    shipGroup.add(boardwalk);

    // Towering Rotating Lighthouse Beacon atop Cliff Lighthouse
    const lhGroup = new THREE.Group();
    lhGroup.position.set(0, 4.2, -55.0);
    const lhTower = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 2.3, 8.2, 18), creamWallMat);
    lhTower.position.y = 4.1;
    lhGroup.add(lhTower);
    const lhBand = new THREE.Mesh(new THREE.CylinderGeometry(2.02, 2.15, 1.4, 18), velvetMat);
    lhBand.position.y = 3.6;
    lhGroup.add(lhBand);
    const lhGlass = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.42, 1.6, 16), glassMat);
    lhGlass.position.y = 9.0;
    lhGroup.add(lhGlass);
    const lhRoof = new THREE.Mesh(new THREE.ConeGeometry(2.0, 1.5, 16), copperMat);
    lhRoof.position.y = 10.55;
    lhGroup.add(lhRoof);
    const beamPivot = new THREE.Group();
    beamPivot.position.y = 9.0;
    beamPivot.add(new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 12), warmGlowMat));
    const coneMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const beamCone = new THREE.Mesh(new THREE.ConeGeometry(5.2, 42, 14, 1, true), coneMat);
    beamCone.rotation.x = Math.PI / 2;
    beamCone.position.z = 21.2;
    beamPivot.add(beamCone);
    lhGroup.add(beamPivot);
    lighthouseBeams.push(beamPivot);
    shipGroup.add(lhGroup);
  } else {
    const hullSkirt = new THREE.Mesh(
      new THREE.BoxGeometry(deckWidth + 1.8, 3.8, deckLen + 1.4),
      mapId === 'galleon' ? mahoganyMat : darkIronMat,
    );
    hullSkirt.position.set(0, -2.15, deckCenterZ);
    shipGroup.add(hullSkirt);

    if (mapId !== 'submersible') {
      const waterlineTrim = new THREE.Mesh(
        new THREE.BoxGeometry(deckWidth + 1.95, 0.28, deckLen + 1.5),
        brassMat,
      );
      waterlineTrim.position.set(0, -0.5, deckCenterZ);
      shipGroup.add(waterlineTrim);
    }

    const halfW = deckWidth / 2;
    const bowShape = new THREE.Shape();
    bowShape.moveTo(-halfW, 0);
    bowShape.lineTo(halfW, 0);
    bowShape.lineTo(0, -bowLen);
    bowShape.closePath();
    const bowHull = new THREE.Mesh(
      new THREE.ExtrudeGeometry(bowShape, { depth: 3.8, bevelEnabled: false }),
      mapId === 'galleon' ? mahoganyMat : darkIronMat,
    );
    bowHull.rotation.x = Math.PI / 2;
    bowHull.position.set(0, 0, bowJoinZ);
    shipGroup.add(bowHull);

    const bowDeck = new THREE.Mesh(
      new THREE.ExtrudeGeometry(bowShape, { depth: 0.4, bevelEnabled: false }),
      deckFloorMat,
    );
    bowDeck.rotation.x = Math.PI / 2;
    bowDeck.position.set(0, 0.01, bowJoinZ);
    bowDeck.receiveShadow = true;
    shipGroup.add(bowDeck);
  }

  // Outer railings, Lifeboats on Davits, Mooring Bollards, Coiled Ropes & Anchor Winch
  const addRailingSegment = (
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    topMat = mahoganyMat,
    barMat = brassMat,
    postMat = darkIronMat,
  ) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    if (len < 0.05) return;
    const railGroup = new THREE.Group();
    railGroup.position.set((x1 + x2) / 2, 0, (z1 + z2) / 2);
    railGroup.rotation.y = Math.atan2(dx, dz);

    const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, len), topMat);
    topBar.position.y = 1.08;
    railGroup.add(topBar);
    const midBar = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, len), barMat);
    midBar.position.y = 0.62;
    railGroup.add(midBar);
    const lowBar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, len), barMat);
    lowBar.position.y = 0.3;
    railGroup.add(lowBar);
    const baseCurb = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, len), postMat);
    baseCurb.position.y = 0.07;
    railGroup.add(baseCurb);
    const posts = Math.max(2, Math.floor(len / 3));
    for (let i = 0; i <= posts; i++) {
      const pz = -len / 2 + (i / posts) * len;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 1.08, 8), postMat);
      post.position.set(0, 0.54, pz);
      railGroup.add(post);
    }
    shipGroup.add(railGroup);
  };

  if (mapId === 'sovereign' || mapId === 'galleon' || mapId === 'island') {
    const rxBound = mapId === 'galleon' ? 39.0 : mapId === 'island' ? 50.0 : 41.5;
    const lxBound = mapId === 'galleon' ? -39.0 : mapId === 'island' ? -51.0 : -41.5;
    const zBow = mapId === 'galleon' ? -61.0 : mapId === 'island' ? -66.0 : -61.0;
    const zStern = mapId === 'galleon' ? 46.0 : mapId === 'island' ? 48.0 : 48.0;
    const sternWingX = mapId === 'galleon' ? 18.0 : mapId === 'island' ? 24.0 : 22.0;

    addRailingSegment(lxBound, zStern, lxBound, zBow);
    addRailingSegment(rxBound, zStern, rxBound, zBow);
    addRailingSegment(lxBound, zBow, rxBound, zBow);
    addRailingSegment(lxBound, zStern, -sternWingX, zStern);
    addRailingSegment(sternWingX, zStern, rxBound, zStern);

    [
      [lxBound, zBow],
      [rxBound, zBow],
      [lxBound, zStern],
      [rxBound, zStern],
    ].forEach(([cx, cz]) => {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.32, 0.42), mahoganyMat);
      pillar.position.set(cx, 0.66, cz);
      shipGroup.add(pillar);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.16, 0.5), brassMat);
      cap.position.set(cx, 1.35, cz);
      shipGroup.add(cap);
    });

    [-32, 22].forEach((bz) => {
      [lxBound + 0.9, rxBound - 0.9].forEach((bx, sIdx) => {
        const side = sIdx === 0 ? -1 : 1;
        const bollard = new THREE.Group();
        bollard.position.set(bx, 0, bz);
        const plate = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.08, 1.5), darkIronMat);
        plate.position.y = 0.04;
        bollard.add(plate);
        [-0.36, 0.36].forEach((pz) => {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.52, 12), brassMat);
          post.position.set(0, 0.3, pz);
          bollard.add(post);
        });
        const ropeCoil = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.075, 8, 18), ropeMat);
        ropeCoil.rotation.x = Math.PI / 2;
        ropeCoil.position.set(side * -0.55, 0.08, 0.35);
        bollard.add(ropeCoil);
        shipGroup.add(bollard);
      });
    });

    if (mapId === 'sovereign' || mapId === 'galleon') {
      const boatMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.45 });
      [-20, 18].forEach((lz) => {
        [lxBound - 0.15, rxBound + 0.15].forEach((bx, sIdx) => {
          const side = sIdx === 0 ? -1 : 1;
          const davit = new THREE.Group();
          davit.position.set(bx, 0.2, lz);
          [-1.9, 1.9].forEach((dz) => {
            const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.2, 10), darkIronMat);
            arm.position.set(side * 0.45, 1.5, dz);
            arm.rotation.z = side * -0.35;
            davit.add(arm);
          });
          const hull = new THREE.Mesh(new THREE.CapsuleGeometry(0.65, 3.2, 8, 14), boatMat);
          hull.rotation.x = Math.PI / 2;
          hull.scale.set(1.0, 0.72, 1.0);
          hull.position.set(side * 1.1, 2.2, 0);
          davit.add(hull);
          const keelTrim = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.12, 3.6), mahoganyMat);
          keelTrim.position.set(side * 1.1, 2.42, 0);
          davit.add(keelTrim);
          shipGroup.add(davit);
        });
      });

      const windlass = new THREE.Group();
      windlass.position.set(0, 0, zBow + 2.0);
      const capstanDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.68, 0.85, 16), darkIronMat);
      capstanDrum.position.y = 0.42;
      windlass.add(capstanDrum);
      const capstanTop = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.55, 0.16, 16), brassMat);
      capstanTop.position.y = 0.9;
      windlass.add(capstanTop);
      shipGroup.add(windlass);
    }

    if (mapId === 'island') {
      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7c5333, roughness: 0.9 });
      const leafMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.65, side: THREE.DoubleSide });
      const nutMat = new THREE.MeshStandardMaterial({ color: 0x4b2e19, roughness: 0.85 });
      const palmCoords = mapDef.propSpots.palms || [];
      palmCoords.forEach(([px, pz, lean]) => {
        const palm = new THREE.Group();
        palm.position.set(px, -0.4, pz);
        const mound = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.5, 0.5, 10), sandMat);
        mound.position.y = 0.25;
        palm.add(mound);
        let topX = 0;
        let topY = 0.4;
        for (let s = 0; s < 5; s++) {
          const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.28 - s * 0.03, 0.34 - s * 0.03, 1.5, 8), trunkMat);
          seg.position.set(topX + Math.sin(lean) * 0.18, topY + 0.72, 0);
          seg.rotation.z = -lean * 0.55;
          palm.add(seg);
          topX += Math.sin(lean) * 0.32;
          topY += 1.38;
        }
        for (let f = 0; f < 6; f++) {
          const angle = (f / 6) * Math.PI * 2;
          const frond = new THREE.Mesh(new THREE.ConeGeometry(0.62, 3.6, 4), leafMat);
          frond.scale.set(1.0, 1.0, 0.18);
          frond.position.set(topX + Math.cos(angle) * 1.4, topY + 0.15, Math.sin(angle) * 1.4);
          frond.rotation.y = -angle;
          frond.rotation.z = -Math.PI * 0.42;
          palm.add(frond);
        }
        for (let c = 0; c < 3; c++) {
          const ca = (c / 3) * Math.PI * 2;
          const nut = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), nutMat);
          nut.position.set(topX + Math.cos(ca) * 0.24, topY - 0.12, Math.sin(ca) * 0.24);
          palm.add(nut);
        }
        shipGroup.add(palm);
      });

      const rockCoords = mapDef.propSpots.rocks || [];
      rockCoords.forEach(([rx, rz, rs], idx) => {
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(rs, 1), stoneMat);
        rock.scale.set(1.2, 0.72, 1.0);
        rock.rotation.y = idx * 0.9;
        rock.position.set(rx, -0.55, rz);
        shipGroup.add(rock);
      });
    }
  }

  if (mapId === 'sovereign') {
    const funnel = new THREE.Group();
    funnel.position.set(0, 4.2, 48);
    const stackBody = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 3.0, 10.5, 24), darkIronMat);
    stackBody.position.y = 5.25;
    funnel.add(stackBody);
    const stackBand = new THREE.Mesh(new THREE.CylinderGeometry(2.48, 2.58, 1.6, 24), brassMat);
    stackBand.position.y = 7.4;
    funnel.add(stackBand);
    shipGroup.add(funnel);

    const smokeMat = new THREE.MeshBasicMaterial({
      color: 0x94a3b8,
      transparent: true,
      opacity: 0.24,
    });
    const puffGeo = new THREE.SphereGeometry(1.3, 10, 10);
    for (let s = 0; s < 14; s++) {
      const puff = new THREE.Mesh(puffGeo, smokeMat);
      puff.position.set(0, 14.8 + s * 1.1, 48 + s * 0.6);
      worldRoot.add(puff);
      smokePuffs.push({ mesh: puff, seed: s / 14 });
    }
  } else if (mapId === 'galleon') {
    const sailMat = new THREE.MeshStandardMaterial({
      normalMap: textures.fabricNormal,
      normalScale: new THREE.Vector2(0.8, 0.8),
      color: 0xe7dcc8,
      roughness: 0.88,
      side: THREE.DoubleSide,
    });
    (mapDef.propSpots.masts || []).forEach((ms) => {
      const mastH = ms.height;
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.52, mastH, 10), mahoganyMat);
      mast.position.set(ms.x, mastH / 2, ms.z);
      shipGroup.add(mast);

      const yard = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 15.0, 8), mahoganyMat);
      yard.rotation.z = Math.PI / 2;
      yard.position.set(ms.x, mastH * 0.68, ms.z);
      shipGroup.add(yard);

      const sail = new THREE.Mesh(new THREE.PlaneGeometry(13.5, 8.2), sailMat);
      sail.position.set(ms.x, mastH * 0.52, ms.z + 0.18);
      shipGroup.add(sail);
    });
  } else if (mapId === 'submersible') {
    const ez = mapDef.engineZones[0] || { x: 0, z: 62.2 };
    const reactor = new THREE.Group();
    reactor.position.set(ez.x, 0, ez.z);
    const corePillar = new THREE.Mesh(
      new THREE.CylinderGeometry(1.7, 1.8, 4.1, 20),
      new THREE.MeshStandardMaterial({
        color: 0x06b6d4,
        emissive: 0x0891b2,
        emissiveIntensity: 1.5,
        roughness: 0.15,
      }),
    );
    corePillar.position.y = 2.05;
    reactor.add(corePillar);

    for (let r = 0; r < 3; r++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.12, 10, 28), brassMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.8 + r * 1.15;
      reactor.add(ring);
      animatedSpinners.push(ring);
    }
    shipGroup.add(reactor);
  }

  // ============================================================================
  // 3. ARCHITECTURAL WALLS WITH PILASTERS, WAINSCOTING, PORTHOLES & ART
  // ============================================================================
  const WALL_H = 4.2;
  const addWall = (x1: number, z1: number, x2: number, z2: number, mat = steelMat, thickness = 0.45) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const rawLen = Math.hypot(dx, dz);
    const len = rawLen + thickness;
    const yaw = Math.atan2(dx, dz);
    const cx = (x1 + x2) / 2;
    const cz = (z1 + z2) / 2;

    const mesh = new THREE.Mesh(new THREE.BoxGeometry(thickness, WALL_H, len), mat);
    mesh.position.set(cx, WALL_H / 2, cz);
    mesh.rotation.y = yaw;
    mesh.castShadow = shadowsEnabled;
    mesh.receiveShadow = true;
    shipGroup.add(mesh);

    // Lower baseboard + chair-rail wainscoting trim
    const trim = new THREE.Mesh(new THREE.BoxGeometry(thickness + 0.08, 0.22, len), brassMat);
    trim.position.set(cx, 0.11, cz);
    trim.rotation.y = yaw;
    shipGroup.add(trim);

    const chairRail = new THREE.Mesh(new THREE.BoxGeometry(thickness + 0.07, 0.1, len), mahoganyMat);
    chairRail.position.set(cx, 1.32, cz);
    chairRail.rotation.y = yaw;
    shipGroup.add(chairRail);

    // Crown cornice molding
    const crown = new THREE.Mesh(new THREE.BoxGeometry(thickness + 0.12, 0.18, len), brassMat);
    crown.position.set(cx, WALL_H - 0.09, cz);
    crown.rotation.y = yaw;
    shipGroup.add(crown);

    // Vertical Structural Ribs / Architrave Pilasters at both ends (gives walls rich depth!)
    [
      [x1, z1],
      [x2, z2],
    ].forEach(([px, pz]) => {
      const pilaster = new THREE.Mesh(
        new THREE.BoxGeometry(thickness + 0.14, WALL_H, thickness + 0.14),
        mapId === 'submersible' ? darkIronMat : mahoganyMat,
      );
      pilaster.position.set(px, WALL_H / 2, pz);
      pilaster.castShadow = shadowsEnabled;
      shipGroup.add(pilaster);
    });
  };

  mapDef.wallSegments.forEach((w) => {
    const mat =
      w.style === 'mahogany' ? mahoganyMat : w.style === 'cream' ? creamWallMat : steelMat;
    addWall(w.x1, w.z1, w.x2, w.z2, mat, w.thickness ?? 0.45);
  });

  // Glowing Brass Portholes along Outer Promenade & Saloon Side Walls
  const portholeSeaMat = new THREE.MeshBasicMaterial({
    color: mapId === 'submersible' ? 0x0891b2 : timeOfDay === 'night' ? 0x0f2d4a : 0x266396,
  });
  const addPorthole = (x: number, z: number, rotY: number) => {
    const pGroup = new THREE.Group();
    pGroup.position.set(x, 2.25, z);
    pGroup.rotation.y = rotY;
    const brassRing = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.09, 10, 24), brassMat);
    pGroup.add(brassRing);
    const pane = new THREE.Mesh(new THREE.CircleGeometry(0.56, 20), portholeSeaMat);
    pane.material.side = THREE.DoubleSide;
    pGroup.add(pane);
    shipGroup.add(pGroup);
  };

  if (mapId === 'sovereign') {
    [-8, 8].forEach((pz) => {
      addPorthole(-14.25, pz, Math.PI / 2);
      addPorthole(14.25, pz, Math.PI / 2);
      addPorthole(-35.25, pz, Math.PI / 2);
      addPorthole(35.25, pz, Math.PI / 2);
    });
  } else if (mapId === 'submersible') {
    [-8, 8].forEach((pz) => {
      addPorthole(-12.75, pz, Math.PI / 2);
      addPorthole(12.75, pz, Math.PI / 2);
      addPorthole(-22.75, pz, Math.PI / 2);
      addPorthole(22.75, pz, Math.PI / 2);
    });
  } else if (mapId === 'island') {
    [-28, 28].forEach((px) => {
      addPorthole(px, -39.25, 0);
    });
  }

  // Framed Maritime Paintings & Chart Displays
  const artMat = new THREE.MeshStandardMaterial({ map: textures.painting, roughness: 0.45 });
  const chartMat = new THREE.MeshStandardMaterial({ map: textures.worldMap, roughness: 0.55 });
  const radarMat = new THREE.MeshStandardMaterial({
    map: textures.radarScreen,
    emissive: 0x059669,
    emissiveIntensity: 0.65,
  });
  const gaugeMat = new THREE.MeshStandardMaterial({ map: textures.brassGauge, roughness: 0.3 });

  const saloonNorthWallZ = mapId === 'galleon' ? -14.0 : -14.0;
  const artOffsetX = 7.8;

  if (mapId !== 'galleon') {
    const saloonFrame = new THREE.Group();
    saloonFrame.position.set(-artOffsetX, 2.35, saloonNorthWallZ + 0.28);
    saloonFrame.add(new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.5, 0.08), brassMat));
    const canvasMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.85, 1.28), artMat);
    canvasMesh.position.z = 0.05;
    saloonFrame.add(canvasMesh);
    shipGroup.add(saloonFrame);

    const chartFrame = new THREE.Group();
    chartFrame.position.set(artOffsetX, 2.35, saloonNorthWallZ + 0.28);
    chartFrame.add(new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.5, 0.08), brassMat));
    const chartMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 1.25), chartMat);
    chartMesh.position.z = 0.05;
    chartFrame.add(chartMesh);
    shipGroup.add(chartFrame);
  }

  // Forward Bridge / Cliff Lighthouse Front Observation Glass Window
  if (mapId === 'sovereign' || mapId === 'island' || mapId === 'galleon') {
    const winW = mapId === 'island' ? 22.4 : 24.4;
    const winZ = mapId === 'island' ? -60.0 : mapId === 'galleon' ? -54.0 : -52.0;
    const baseMat = mapId === 'island' ? creamWallMat : mapId === 'galleon' ? mahoganyMat : steelMat;
    const bridgeLower = new THREE.Mesh(new THREE.BoxGeometry(winW, 1.35, 0.45), baseMat);
    bridgeLower.position.set(0, 0.675, winZ);
    shipGroup.add(bridgeLower);
    const bridgeHeader = new THREE.Mesh(new THREE.BoxGeometry(winW, 0.45, 0.45), baseMat);
    bridgeHeader.position.set(0, WALL_H - 0.225, winZ);
    shipGroup.add(bridgeHeader);
    const bridgeGlass = new THREE.Mesh(new THREE.BoxGeometry(winW - 0.4, 2.45, 0.14), glassMat);
    bridgeGlass.position.set(0, 2.55, winZ);
    shipGroup.add(bridgeGlass);
  }

  const ceilingMat = new THREE.MeshStandardMaterial({
    normalMap: textures.mahoganyNormal,
    normalScale: new THREE.Vector2(0.5, 0.5),
    color:
      mapId === 'submersible'
        ? 0x0b1c2c
        : mapId === 'galleon'
          ? 0x26150d
          : mapId === 'island'
            ? 0x3b2a1e
            : 0x1e2530,
    roughness: 0.72,
    metalness: mapId === 'island' ? 0.08 : 0.2,
  });

  // Data-driven Individual Room Ceilings (never blocks open-sky courtyards or walkways!)
  mapDef.roofBoxes.forEach((rb) => {
    const roof = new THREE.Mesh(new THREE.BoxGeometry(rb.w, 0.34, rb.l), ceilingMat);
    roof.position.set(rb.x, WALL_H + 0.17, rb.z);
    shipGroup.add(roof);
    const fascia = new THREE.Mesh(new THREE.BoxGeometry(rb.w + 0.25, 0.14, rb.l + 0.25), brassMat);
    fascia.position.set(rb.x, WALL_H + 0.05, rb.z);
    shipGroup.add(fascia);
  });

  // ============================================================================
  // 4. GRAND BANQUET SALOON, LINEN RUNNER, CANDELABRAS, CHANDELIERS & BELL
  // ============================================================================
  const rugMat = new THREE.MeshStandardMaterial({
    map: textures.persianRug,
    normalMap: textures.rugNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    color: mapId === 'submersible' ? 0x0b4a5e : 0xffffff,
    roughness: 0.9,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(12.5, 18.0), rugMat);
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(0, 0.025, 0);
  rug.receiveShadow = true;
  shipGroup.add(rug);

  const tableGroup = new THREE.Group();
  const tableTopMat = mapId === 'submersible' ? steelMat : mahoganyMat;
  const tableTop = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.16, 10.6), tableTopMat);
  tableTop.position.y = 0.88;
  tableTop.castShadow = shadowsEnabled;
  tableTop.receiveShadow = true;
  tableGroup.add(tableTop);

  // Velvet table runner along center of banquet table
  const runner = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.02, 10.1), velvetMat);
  runner.position.y = 0.97;
  tableGroup.add(runner);

  const tableTrim = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.06, 10.7), brassMat);
  tableTrim.position.y = 0.85;
  tableGroup.add(tableTrim);

  [-3.4, 0, 3.4].forEach((tz) => {
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.44, 0.82, 14), tableTopMat);
    ped.position.set(0, 0.41, tz);
    tableGroup.add(ped);
  });

  // Brass candlesticks on table (excluding center emergency bell zone)
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffd166 });
  [-2.9, 2.9].forEach((cz) => {
    const holder = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.14, 0.24, 10), brassMat);
    holder.position.set(0, 1.09, cz);
    tableGroup.add(holder);
    const wax = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.034, 0.18, 8), creamWallMat);
    wax.position.set(0, 1.29, cz);
    tableGroup.add(wax);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.09, 6), flameMat);
    flame.position.set(0, 1.42, cz);
    tableGroup.add(flame);
    candleFlames.push(flame);
  });

  const plateMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.18, metalness: 0.1 });
  mapDef.banquetSeats.forEach((seat, idx) => {
    const chair = new THREE.Group();
    chair.position.set(seat.x, 0, seat.z);
    chair.rotation.y = seat.yaw;

    const seatCushion = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.1, 0.62), velvetMat);
    seatCushion.position.y = 0.48;
    chair.add(seatCushion);
    const chairBack = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.8, 0.1), tableTopMat);
    chairBack.position.set(0, 0.88, -0.27);
    chair.add(chairBack);
    // Four chair legs
    [-0.26, 0.26].forEach((lx) => {
      [-0.24, 0.24].forEach((lz) => {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.025, 0.46, 6), tableTopMat);
        leg.position.set(lx, 0.23, lz);
        chair.add(leg);
      });
    });
    shipGroup.add(chair);

    const dirX = Math.sin(seat.yaw);
    const dirZ = Math.cos(seat.yaw);
    const px = seat.x + dirX * 1.35;
    const pz = seat.z + dirZ * 1.35;
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.16, 0.03, 14), plateMat);
    plate.position.set(px, 0.97, pz);
    tableGroup.add(plate);
    const goblet = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.04, 0.16, 10), brassMat);
    goblet.position.set(px + (idx % 2 === 0 ? 0.22 : -0.22), 1.04, pz);
    tableGroup.add(goblet);
  });

  // Central Emergency Bell
  const bellMesh = new THREE.Group();
  bellMesh.position.set(mapDef.emergencyBellPos.x, 0.96, mapDef.emergencyBellPos.z);
  const bellStand = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.34, 0.28, 16), darkIronMat);
  bellStand.position.y = 0.14;
  bellMesh.add(bellStand);
  const bellDome = new THREE.Mesh(
    new THREE.ConeGeometry(0.24, 0.36, 18),
    new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.16, metalness: 0.94 }),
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

  // Swaying Ornate Brass Chandeliers
  [-3.8, 3.8].forEach((cz) => {
    const chand = new THREE.Group();
    chand.position.set(0, WALL_H, cz);
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.72, 8), brassMat);
    chain.position.y = -0.36;
    chand.add(chain);
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.045, 8, 24), brassMat);
    hoop.rotation.x = Math.PI / 2;
    hoop.position.y = -0.74;
    chand.add(hoop);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 10), warmGlowMat);
      bulb.position.set(Math.cos(a) * 0.68, -0.63, Math.sin(a) * 0.68);
      chand.add(bulb);
    }
    shipGroup.add(chand);
    chandeliers.push(chand);
  });

  // ============================================================================
  // 5. BRIDGE CONSOLE, ENGINES / CANNONS, CARGO CRATES & GALLEY FURNITURE
  // ============================================================================
  const helmConsole = new THREE.Group();
  helmConsole.position.set(mapDef.helmPos.x, 0, mapDef.helmPos.z);
  const helmStand = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.15, 1.4), tableTopMat);
  helmStand.position.y = 0.575;
  helmConsole.add(helmStand);
  const radarDisplay = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.65), radarMat);
  radarDisplay.position.set(0.8, 1.25, 0.35);
  radarDisplay.rotation.x = -0.45;
  helmConsole.add(radarDisplay);
  const helmWheel = new THREE.Group();
  helmWheel.position.set(0, 1.35, 0.72);
  helmWheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.05, 10, 24), tableTopMat));
  for (let sp = 0; sp < 4; sp++) {
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.96, 8), brassMat);
    spoke.rotation.z = (sp / 4) * Math.PI;
    helmWheel.add(spoke);
  }
  helmConsole.add(helmWheel);
  animatedSpinners.push(helmWheel);
  shipGroup.add(helmConsole);

  // Data-driven crates, medbay beds, radio desks, galley stoves & engines/cannons across all 4 enlarged maps
  mapDef.propSpots.crates.forEach((cr) => {
    const w = cr.w ?? 2.4;
    const h = cr.h ?? 1.8;
    const d = cr.d ?? 2.4;
    const crateMain = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), teakMat);
    crateMain.position.set(cr.x, h / 2, cr.z);
    crateMain.castShadow = shadowsEnabled;
    shipGroup.add(crateMain);
  });

  mapDef.propSpots.galleyCounters.forEach((gc) => {
    const stove = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.05, 3.8), steelMat);
    stove.position.set(gc.x, 0.525, gc.z);
    shipGroup.add(stove);
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.36, 12), copperMat);
    pot.position.set(gc.x - 0.3, 1.23, gc.z - 0.6);
    shipGroup.add(pot);
  });

  mapDef.propSpots.medBeds.forEach((mb) => {
    const bed = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.72, 1.8), creamWallMat);
    bed.position.set(mb.x, 0.36, mb.z);
    shipGroup.add(bed);
  });

  mapDef.propSpots.radioDesks.forEach((rd) => {
    const desk = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.0, 1.6), darkIronMat);
    desk.position.set(rd.x, 0.5, rd.z);
    shipGroup.add(desk);
  });

  mapDef.engineZones.forEach((ez) => {
    if (ez.kind === 'piston') {
      const engBlock = new THREE.Group();
      engBlock.position.set(ez.x, 0, ez.z);
      const base = new THREE.Mesh(new THREE.BoxGeometry(5.0, 1.4, 5.2), darkIronMat);
      base.position.y = 0.7;
      engBlock.add(base);
      for (let p = -1.6; p <= 1.6; p += 1.6) {
        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.2, 14), copperMat);
        cyl.position.set(0, 1.9, p);
        engBlock.add(cyl);
        const piston = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.1, 12), brassMat);
        piston.position.set(0, 2.2, p);
        engBlock.add(piston);
        pistons.push(piston);
      }
      const wheel = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.14, 10, 24), brassMat);
      wheel.rotation.y = Math.PI / 2;
      wheel.position.set(ez.x < 0 ? 2.65 : -2.65, 1.3, 0);
      engBlock.add(wheel);
      flywheels.push(wheel);
      const gauge = new THREE.Mesh(new THREE.CircleGeometry(0.38, 18), gaugeMat);
      gauge.position.set(ez.x < 0 ? 2.55 : -2.55, 1.65, 1.7);
      gauge.rotation.y = ez.x < 0 ? Math.PI / 2 : -Math.PI / 2;
      engBlock.add(gauge);
      shipGroup.add(engBlock);
    } else if (ez.kind === 'cannon') {
      const cannon = new THREE.Group();
      cannon.position.set(ez.x, 0.65, ez.z);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.5, 3.0, 14), darkIronMat);
      barrel.rotation.z = ez.x < 0 ? Math.PI / 2 : -Math.PI / 2;
      cannon.add(barrel);
      const carriage = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.8, 1.6), mahoganyMat);
      carriage.position.y = -0.32;
      cannon.add(carriage);
      shipGroup.add(cannon);
    }
  });

  // Lighting Rig (Data-driven room ceiling lamps + outdoor deck lamp posts)
  const addCeilingLamp = (
    x: number,
    y: number,
    z: number,
    col: number,
    intensity = 32,
    attachLight = true,
  ) => {
    const lampY = WALL_H - 0.38;
    const fixture = new THREE.Group();
    fixture.position.set(x, lampY, z);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.36, 8), brassMat);
    stem.position.y = 0.2;
    fixture.add(stem);
    const rosette = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.06, 12), brassMat);
    rosette.position.y = 0.35;
    fixture.add(rosette);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.34, 0.22, 12), brassMat);
    fixture.add(cap);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 12), warmGlowMat);
    bulb.position.y = -0.14;
    fixture.add(bulb);
    shipGroup.add(fixture);

    if (attachLight) {
      const pLight = new THREE.PointLight(col, intensity, isMobile ? 42 : 38, 1.2);
      pLight.position.set(x, y, z);
      shipGroup.add(pLight);
      interiorLights.push(pLight);
    }
  };

  const addDeckLampPost = (x: number, z: number, col: number, intensity = 26, attachLight = true) => {
    const post = new THREE.Group();
    post.position.set(x, 0, z);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.32, 0.24, 12), darkIronMat);
    base.position.y = 0.12;
    post.add(base);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 3.1, 10), darkIronMat);
    pole.position.y = 1.65;
    post.add(pole);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.1, 0.16, 10), brassMat);
    collar.position.y = 3.22;
    post.add(collar);
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 12), warmGlowMat);
    globe.position.y = 3.42;
    post.add(globe);
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.22, 10), brassMat);
    hat.position.y = 3.7;
    post.add(hat);
    shipGroup.add(post);

    if (attachLight) {
      const pLight = new THREE.PointLight(col, intensity, isMobile ? 36 : 30, 1.25);
      pLight.position.set(x, 3.35, z);
      shipGroup.add(pLight);
      interiorLights.push(pLight);
    }
  };

  mapDef.lightingPoints.forEach((lp, idx) => {
    const attach = !isMobile || idx < 6;
    addCeilingLamp(lp.x, 3.4, lp.z, lp.color, isMobile ? 34 : 30, attach);
  });

  mapDef.deckLampPoints.forEach((dl, idx) => {
    addDeckLampPost(dl.x, dl.z, 0xffd27d, 26, !isMobile && idx < 6);
  });

  // Add subtle pier lantern at boarding ramp entrance for dramatic intro lighting
  {
    const bp = mapDef.boardingPath;
    addDeckLampPost(bp.plankX1 - 1.5, bp.plankZ1 - 2.8, 0xffbe55, 28, true);
  }

  const alarmPositions = isMobile
    ? ([[0, 3.6, 0]] as const)
    : ([
        [0, 3.6, 0],
        [0, 3.6, 42],
        [0, 3.6, -42],
      ] as const);
  alarmPositions.forEach(([x, y, z]) => {
    const al = new THREE.PointLight(0xef4444, 0, isMobile ? 48 : 38, 1.3);
    al.position.set(x, y, z);
    shipGroup.add(al);
    alarmLights.push(al);
  });

  // ============================================================================
  // 6. DETAILED 3D PHYSICAL INTERACTIVE TASK STATIONS + VENTS
  // ============================================================================
  mapDef.tasks.forEach((t) => {
    const ped = new THREE.Group();
    ped.position.set(t.x, 0, t.z);

    if (t.type === 'fuel') {
      // Heavy Marine Fuel Reservoir Barrel + Brass Funnel + Gauge + Pressure Pipe
      const drum = new THREE.Mesh(
        new THREE.CylinderGeometry(0.44, 0.46, 1.0, 20),
        new THREE.MeshStandardMaterial({
          normalMap: textures.steelNormal,
          color: 0xb91c1c,
          roughness: 0.42,
          metalness: 0.48,
        }),
      );
      drum.position.y = 0.5;
      drum.castShadow = shadowsEnabled;
      ped.add(drum);
      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(0.455, 0.455, 0.16, 20),
        new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.32 }),
      );
      band.position.y = 0.54;
      ped.add(band);
      const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.05, 0.22, 14), brassMat);
      funnel.position.y = 1.1;
      ped.add(funnel);
    } else if (t.type === 'helm') {
      // Brass Ship Compass Binnacle & Telegraph
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 1.02, 16), mahoganyMat);
      col.position.y = 0.51;
      ped.add(col);
      const binnacle = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 12), brassMat);
      binnacle.position.y = 1.1;
      ped.add(binnacle);
    } else if (t.type === 'radar') {
      // Radio Telemetry Console + Oscilloscope Screen
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.86, 1.02, 0.55), darkIronMat);
      box.position.y = 0.51;
      box.castShadow = shadowsEnabled;
      ped.add(box);
      const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.46), radarMat);
      screen.position.set(0, 0.78, 0.285);
      ped.add(screen);
      const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.025, 0.5, 8), brassMat);
      antenna.position.set(0.28, 1.24, -0.1);
      ped.add(antenna);
    } else if (t.type === 'medscan') {
      // Biometric Vitals Pod Stand + Medical Screen
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.46, 0.14, 18), steelMat);
      base.position.y = 0.07;
      ped.add(base);
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.26, 1.05, 0.22), creamWallMat);
      pillar.position.set(0, 0.56, -0.2);
      ped.add(pillar);
      const screen = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.34, 0.06),
        new THREE.MeshStandardMaterial({
          color: 0x064e3b,
          emissive: 0x10b981,
          emissiveIntensity: 0.75,
        }),
      );
      screen.position.set(0, 1.14, -0.1);
      ped.add(screen);
    } else if (t.type === 'wires') {
      // Electrical Breaker Cabinet + Colored Wires
      const cab = new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.16, 0.36), darkIronMat);
      cab.position.y = 0.58;
      cab.castShadow = shadowsEnabled;
      ped.add(cab);
      [0xef4444, 0x3b82f6, 0xfacc15].forEach((wc, wi) => {
        const wire = new THREE.Mesh(
          new THREE.CylinderGeometry(0.024, 0.024, 0.52, 8),
          new THREE.MeshStandardMaterial({ color: wc, roughness: 0.35 }),
        );
        wire.position.set(-0.18 + wi * 0.18, 0.75, 0.2);
        ped.add(wire);
      });
    } else if (t.type === 'valves') {
      // Copper Boiler Manifold + Pressure Wheel + Dial
      const manifold = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.32, 1.02, 14), copperMat);
      manifold.position.y = 0.51;
      ped.add(manifold);
      const valveWheel = new THREE.Mesh(
        new THREE.TorusGeometry(0.26, 0.038, 8, 18),
        new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 }),
      );
      valveWheel.position.set(0, 0.92, 0.26);
      ped.add(valveWheel);
      const dial = new THREE.Mesh(new THREE.CircleGeometry(0.16, 14), gaugeMat);
      dial.position.set(0, 1.06, 0.28);
      ped.add(dial);
    } else {
      // Manifest Crate & Clipboard Podium
      const crate = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.94, 0.78), teakMat);
      crate.position.y = 0.47;
      crate.castShadow = shadowsEnabled;
      ped.add(crate);
      const manifestPaper = new THREE.Mesh(
        new THREE.BoxGeometry(0.36, 0.04, 0.46),
        new THREE.MeshStandardMaterial({ map: textures.worldMap, roughness: 0.6 }),
      );
      manifestPaper.position.y = 0.96;
      ped.add(manifestPaper);
    }

    const beacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.2, 0),
      new THREE.MeshStandardMaterial({
        color: t.type === 'fuel' ? 0xf59e0b : 0x38bdf8,
        emissive: t.type === 'fuel' ? 0xd97706 : 0x0284c7,
        emissiveIntensity: 0.9,
        roughness: 0.2,
        metalness: 0.3,
      }),
    );
    beacon.position.y = 1.56;
    ped.add(beacon);
    taskBeacons.set(t.id, beacon);

    const floorRing = new THREE.Mesh(
      new THREE.RingGeometry(0.72, 0.85, 24),
      new THREE.MeshBasicMaterial({
        color: t.type === 'fuel' ? 0xf59e0b : 0x38bdf8,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.68,
      }),
    );
    floorRing.rotation.x = -Math.PI / 2;
    floorRing.position.y = 0.035;
    ped.add(floorRing);
    shipGroup.add(ped);
  });

  mapDef.vents.forEach((v) => {
    const ventGroup = new THREE.Group();
    ventGroup.position.set(v.x, 0.03, v.z);
    ventGroup.add(new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.06, 1.1), darkIronMat));
    for (let i = -0.35; i <= 0.35; i += 0.175) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 0.06), brassMat);
      slat.position.z = i;
      ventGroup.add(slat);
    }
    shipGroup.add(ventGroup);
  });

  // Dynamic Rain / Storm Particles
  let rainPoints: THREE.Points | null = null;
  let lightningLight: THREE.DirectionalLight | null = null;
  if (weatherMode === 'rain' || weatherMode === 'storm') {
    const count = isMobile ? 280 : 580;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 60;
      positions[i * 3 + 1] = Math.random() * 22;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 86;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const rainMat = new THREE.PointsMaterial({
      color: 0xcbe9ff,
      size: 0.16,
      transparent: true,
      opacity: weatherMode === 'storm' ? 0.72 : 0.45,
    });
    rainPoints = new THREE.Points(rainGeo, rainMat);
    worldRoot.add(rainPoints);
    if (weatherMode === 'storm') {
      lightningLight = new THREE.DirectionalLight(0xe0f2fe, 0);
      lightningLight.position.set(18, 40, -15);
      worldRoot.add(lightningLight);
    }
  }

  // Kraken Attack Giant 3D Segmented Tentacles
  const krakenGroup = new THREE.Group();
  const krakenMat = new THREE.MeshStandardMaterial({
    color: 0x0f766e,
    emissive: 0x064e3b,
    emissiveIntensity: 0.4,
    roughness: 0.42,
    metalness: 0.12,
  });
  const tentacleX = mapDef.deckRect.width / 2 + 2.5;
  const tentacleCoords: Array<[number, number]> = [
    [-tentacleX, -38],
    [tentacleX, -34],
    [-tentacleX, 10],
    [tentacleX, 18],
    [-18, (mapDef.deckRect.bowTipZ ?? -66) - 4],
    [18, (mapDef.deckRect.bowTipZ ?? -66) - 4],
  ];
  const tentacles: THREE.Mesh[] = [];
  tentacleCoords.forEach(([tx, tz]) => {
    const tMesh = new THREE.Mesh(new THREE.ConeGeometry(1.9, 18, 12), krakenMat);
    tMesh.position.set(tx, -12, tz);
    krakenGroup.add(tMesh);
    tentacles.push(tMesh);
  });
  krakenGroup.visible = false;
  worldRoot.add(krakenGroup);

  return {
    worldRoot,
    shipGroup,
    oceanMesh,
    oceanUniforms,
    interiorLights,
    alarmLights,
    taskBeacons,
    bellMesh,
    update: (
      time: number,
      lightsSabotaged: boolean,
      criticalSabotage: boolean,
      krakenActive = false,
    ) => {
      oceanUniforms.uTime.value = time;
      textures.oceanNormal.offset.set(time * 0.022, time * 0.016);
      textures.waterBump.offset.set(time * 0.025, time * 0.018);

      if (cloudDome) {
        cloudDome.rotation.y = time * 0.004;
      }

      lighthouseBeams.forEach((b) => {
        b.rotation.y = time * 0.85;
      });
      candleFlames.forEach((fl, idx) => {
        const s = 0.88 + Math.sin(time * 14 + idx * 2.1) * 0.14;
        fl.scale.set(1, s, 1);
      });

      const weatherSway = weatherMode === 'storm' ? 1.85 : weatherMode === 'rain' ? 1.25 : 1.0;
      const swayMult =
        mapId === 'island'
          ? 0
          : (mapId === 'submersible' ? 0.35 : mapId === 'galleon' ? 1.55 : 1.0) * weatherSway;
      const roll = Math.sin(time * 0.72) * 0.014 * swayMult;
      const pitch = Math.cos(time * 0.48) * 0.009 * swayMult;
      shipGroup.rotation.z = roll;
      shipGroup.rotation.x = pitch;

      if (rainPoints) {
        const attr = rainPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
        for (let i = 0; i < attr.count; i++) {
          let ry = attr.getY(i) - 0.55;
          if (ry < 0) ry = 22;
          attr.setY(i, ry);
        }
        attr.needsUpdate = true;
      }

      if (lightningLight) {
        const flash = Math.sin(time * 1.9) > 0.985 || Math.sin(time * 5.3) > 0.996;
        lightningLight.intensity = flash ? 6.5 : 0;
      }

      krakenGroup.visible = krakenActive;
      if (krakenActive) {
        tentacles.forEach((tMesh, idx) => {
          tMesh.position.y = THREE.MathUtils.lerp(
            tMesh.position.y,
            5.2 + Math.sin(time * 2.4 + idx) * 1.8,
            0.08,
          );
          tMesh.rotation.z = Math.sin(time * 2.1 + idx * 1.2) * 0.32;
          tMesh.rotation.x = Math.cos(time * 1.7 + idx) * 0.25;
        });
      }

      chandeliers.forEach((ch, i) => {
        ch.rotation.z = -roll * 2.2 + Math.sin(time * 1.4 + i) * 0.02;
        ch.rotation.x = -pitch * 1.8;
      });

      smokePuffs.forEach(({ mesh, seed }) => {
        const life = (time * 0.14 + seed) % 1;
        mesh.position.set(
          Math.sin(time * 0.6 + seed * 6) * (0.4 + life * 1.6),
          14.8 + life * 18,
          48 + life * 12,
        );
        const s = 0.75 + life * 2.5;
        mesh.scale.set(s, s * 0.75, s);
      });

      sprayDrops.forEach(({ mesh, seed, side }) => {
        const p = (time * 0.55 + seed) % 1;
        mesh.position.set(
          side * (wakeHalfX - 2 + p * 4.0),
          Math.sin(p * Math.PI) * 1.9 - 0.3,
          bowWakeBaseZ + p * 22,
        );
      });

      helmWheel.rotation.z = Math.sin(time * 0.5) * 0.22;
      animatedSpinners.forEach((sp, i) => {
        if (sp !== helmWheel) sp.rotation.z = time * (1.2 + i * 0.4);
      });
      pistons.forEach((p, idx) => {
        p.position.y = 2.25 + Math.sin(time * 8 + idx * 1.5) * 0.24;
      });
      flywheels.forEach((fw) => {
        fw.rotation.x = time * 4.2;
      });
      let bIdx = 0;
      taskBeacons.forEach((b) => {
        b.rotation.y = time * 1.6;
        b.position.y = 1.56 + Math.sin(time * 2.5 + bIdx) * 0.07;
        bIdx++;
      });

      wakeMat.opacity = 0.28 + Math.sin(time * 2.4) * 0.14;
      bowWake.position.z = bowWakeBaseZ + Math.sin(time * 2.2) * 0.65;

      const timeDim = timeOfDay === 'night' ? 0.68 : timeOfDay === 'sunset' ? 0.85 : 1.0;
      const flicker = lightsSabotaged && Math.sin(time * 23) > 0.78 ? 0.4 : 1.0;
      const targetIntensity = (lightsSabotaged ? 2.2 * flicker : 30) * timeDim;
      interiorLights.forEach((l) => {
        l.intensity = THREE.MathUtils.lerp(l.intensity, targetIntensity, 0.12);
      });

      const alarmPulse =
        criticalSabotage || krakenActive ? Math.max(0, Math.sin(time * 7)) * 34 : 0;
      alarmLights.forEach((al) => {
        al.intensity = alarmPulse;
      });
    },
    dispose: () => {
      worldRoot.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
          obj.geometry?.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material?.dispose();
          }
        }
      });
      scene.remove(worldRoot);
    },
  };
}
