import * as THREE from 'three';
import type { HatId, PetId, RoleId, VisorId } from '../types/game';
import type { ShipTextures } from './textures';

export interface CharacterRig {
  group: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  headGroup: THREE.Group;
  knifeGroup: THREE.Group;
  shieldRing: THREE.Mesh;
  nameSprite: THREE.Sprite;
  suitMat: THREE.MeshStandardMaterial;
  setSitting: (sitting: boolean) => void;
  setColor: (hex: string, displayName?: string) => void;
  setKnifeVisible: (visible: boolean) => void;
  setShielded: (shielded: boolean) => void;
  animateWalk: (speed: number, time: number) => void;
}

function makeNameplateTexture(name: string, colorHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 72;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 320, 72);

  ctx.fillStyle = 'rgba(7, 11, 18, 0.82)';
  ctx.beginPath();
  ctx.roundRect(14, 10, 292, 52, 12);
  ctx.fill();

  ctx.strokeStyle = colorHex;
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 26px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name.slice(0, 14), 160, 37);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createKnifeGroup(): THREE.Group {
  const knife = new THREE.Group();

  const handleMat = new THREE.MeshStandardMaterial({
    color: 0x3b1810,
    roughness: 0.55,
    metalness: 0.12,
  });
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.14, 10), handleMat);
  handle.position.y = 0.05;
  knife.add(handle);

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4a353,
    roughness: 0.24,
    metalness: 0.9,
  });
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.018, 0.036), brassMat);
  guard.position.y = 0.125;
  knife.add(guard);

  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(-0.022, 0);
  bladeShape.lineTo(0.022, 0);
  bladeShape.quadraticCurveTo(0.028, 0.14, 0.0, 0.28);
  bladeShape.quadraticCurveTo(-0.014, 0.16, -0.022, 0);

  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.008,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.003,
    bevelSegments: 2,
  });
  bladeGeo.center();

  const bladeMat = new THREE.MeshPhysicalMaterial({
    color: 0xe2e8f0,
    metalness: 0.96,
    roughness: 0.1,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
  });
  const blade = new THREE.Mesh(bladeGeo, bladeMat);
  blade.position.y = 0.26;
  blade.castShadow = true;
  knife.add(blade);

  return knife;
}

export function createFuelCanGroup(): THREE.Group {
  const can = new THREE.Group();

  const jerryRedMat = new THREE.MeshPhysicalMaterial({
    color: 0xdc2626,
    roughness: 0.34,
    metalness: 0.35,
    clearcoat: 0.45,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.45,
    metalness: 0.72,
  });
  const brassSpoutMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.25,
    metalness: 0.85,
  });

  // Main ribbed jerrycan body
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.26, 0.11), jerryRedMat);
  body.castShadow = true;
  can.add(body);

  // Embossed X-rib panel on front & back
  [-0.056, 0.056].forEach((z) => {
    const ribA = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.018, 0.01), jerryRedMat);
    ribA.position.set(0, 0, z);
    ribA.rotation.z = 0.65;
    can.add(ribA);
    const ribB = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.018, 0.01), jerryRedMat);
    ribB.position.set(0, 0, z);
    ribB.rotation.z = -0.65;
    can.add(ribB);
  });

  // Top handle bridge
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.025, 0.03), darkMetalMat);
  handle.position.set(-0.02, 0.145, 0);
  can.add(handle);

  // Yellow marine fuel stripe label
  const stripe = new THREE.Mesh(
    new THREE.BoxGeometry(0.184, 0.04, 0.114),
    new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.4 }),
  );
  stripe.position.y = -0.04;
  can.add(stripe);

  // Angled pouring nozzle + brass collar
  const capBase = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.028, 10), brassSpoutMat);
  capBase.position.set(0.055, 0.138, 0);
  capBase.rotation.z = -0.45;
  can.add(capBase);

  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.016, 0.11, 10), brassSpoutMat);
  nozzle.position.set(0.095, 0.18, 0);
  nozzle.rotation.z = -0.78;
  can.add(nozzle);

  return can;
}

export function createCharacterModel(
  name: string,
  colorHex: string,
  role: RoleId,
  options?: { showRoleGear?: boolean; hatId?: HatId; visorId?: VisorId; textures?: ShipTextures },
): CharacterRig {
  const group = new THREE.Group();
  const showGear = options?.showRoleGear ?? true;
  const hatId: HatId = options?.hatId || 'none';
  const visorId: VisorId = options?.visorId || 'standard';
  const textures = options?.textures;

  const suitColor = new THREE.Color(colorHex);
  const darkerTrim = suitColor.clone().multiplyScalar(0.55);

  const suitMat = new THREE.MeshStandardMaterial({
    normalMap: textures?.fabricNormal || null,
    normalScale: new THREE.Vector2(0.85, 0.85),
    color: suitColor,
    roughness: 0.72,
    metalness: 0.06,
  });
  const lapelMat = new THREE.MeshStandardMaterial({
    normalMap: textures?.fabricNormal || null,
    normalScale: new THREE.Vector2(0.85, 0.85),
    color: darkerTrim,
    roughness: 0.74,
    metalness: 0.08,
  });
  const trouserMat = new THREE.MeshStandardMaterial({
    normalMap: textures?.fabricNormal || null,
    normalScale: new THREE.Vector2(0.7, 0.7),
    color: 0x161f2e,
    roughness: 0.78,
    metalness: 0.06,
  });
  const turtleneckMat = new THREE.MeshStandardMaterial({
    normalMap: textures?.fabricNormal || null,
    normalScale: new THREE.Vector2(0.55, 0.55),
    color: 0xe2e8f0,
    roughness: 0.84,
    metalness: 0.02,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4a353,
    roughness: 0.2,
    metalness: 0.92,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    normalMap: textures?.leatherNormal || null,
    normalScale: new THREE.Vector2(0.95, 0.95),
    color: 0x12151a,
    roughness: 0.42,
    metalness: 0.22,
  });
  const frameDarkMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.32,
    metalness: 0.78,
  });
  const visorMat = new THREE.MeshPhysicalMaterial({
    color: 0xa5f3fc,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.42,
    roughness: 0.1,
    metalness: 0.35,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });

  // ============================================================================
  // 1. TORSO GROUP (Double-Breasted Maritime Officer Coat + Backpack)
  // ============================================================================
  const torsoGroup = new THREE.Group();
  group.add(torsoGroup);

  // Upper tailored coat chest
  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.285, 0.235, 0.52, 20), suitMat);
  chest.position.y = 1.12;
  chest.castShadow = true;
  chest.receiveShadow = true;
  torsoGroup.add(chest);

  // Rounded broad shoulders
  const shoulderBar = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.34, 8, 14), suitMat);
  shoulderBar.rotation.z = Math.PI / 2;
  shoulderBar.position.y = 1.32;
  shoulderBar.castShadow = true;
  torsoGroup.add(shoulderBar);

  // Flared coat tail skirt around waist & hips
  const coatSkirt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.32, 0.38, 20, 1, false),
    suitMat,
  );
  coatSkirt.position.y = 0.72;
  coatSkirt.castShadow = true;
  coatSkirt.receiveShadow = true;
  torsoGroup.add(coatSkirt);

  // Inner white/grey turtleneck + V-neck front opening
  const turtleneck = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.15, 0.14, 16), turtleneckMat);
  turtleneck.position.y = 1.39;
  torsoGroup.add(turtleneck);

  const chestV = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.26, 4), turtleneckMat);
  chestV.rotation.x = Math.PI;
  chestV.rotation.y = Math.PI / 4;
  chestV.scale.set(1.0, 1.0, 0.45);
  chestV.position.set(0, 1.26, 0.21);
  torsoGroup.add(chestV);

  // Wide tailored coat lapels + standing collar
  [-1, 1].forEach((side) => {
    const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.26, 0.045), lapelMat);
    lapel.position.set(side * 0.088, 1.23, 0.235);
    lapel.rotation.z = side * -0.26;
    lapel.rotation.y = side * 0.18;
    torsoGroup.add(lapel);

    const collar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.12), lapelMat);
    collar.position.set(side * 0.11, 1.38, 0.03);
    collar.rotation.z = side * 0.18;
    torsoGroup.add(collar);

    // Shoulder Epaulets with gold buttons
    const ep = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.036, 0.11), lapelMat);
    ep.position.set(side * 0.25, 1.40, 0);
    ep.rotation.z = side * -0.14;
    torsoGroup.add(ep);

    const epRim = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.015, 0.115), brassMat);
    epRim.position.set(side * 0.25, 1.418, 0);
    epRim.rotation.z = side * -0.14;
    torsoGroup.add(epRim);
  });

  // Double-breasted brass buttons (6 polished buttons)
  for (let i = 0; i < 3; i++) {
    [-0.075, 0.075].forEach((bx) => {
      const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.018, 10), brassMat);
      btn.rotation.x = Math.PI / 2;
      btn.position.set(bx, 0.92 + i * 0.115, 0.245 + i * 0.008);
      torsoGroup.add(btn);
    });
  }

  // Leather Waist Belt & Engraved Brass Buckle
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.255, 0.26, 0.078, 20), bootMat);
  belt.position.y = 0.84;
  torsoGroup.add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.092, 0.045), brassMat);
  buckle.position.set(0, 0.84, 0.248);
  torsoGroup.add(buckle);

  // Heavy Naval Survival / Oxygen Backpack + Dual Canisters
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.44, 0.18), trouserMat);
  pack.position.set(0, 1.12, -0.27);
  pack.castShadow = true;
  torsoGroup.add(pack);

  const packPlate = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.3, 0.04), frameDarkMat);
  packPlate.position.set(0, 1.13, -0.355);
  torsoGroup.add(packPlate);

  [-0.09, 0.09].forEach((tx) => {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.34, 12), brassMat);
    tank.position.set(tx, 1.1, -0.39);
    torsoGroup.add(tank);
  });

  // ============================================================================
  // 2. HEAD GROUP + SLEEK CURVED VISORS & SCULPTED HATS
  // ============================================================================
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.48, 0);
  group.add(headGroup);

  // Sculpted rounded marine helm/head
  const head = new THREE.Mesh(new THREE.CapsuleGeometry(0.205, 0.07, 10, 20), suitMat);
  head.position.y = 0.14;
  head.castShadow = true;
  headGroup.add(head);

  // Side communication earpods
  [-0.21, 0.21].forEach((ex) => {
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.04, 14), frameDarkMat);
    pod.rotation.z = Math.PI / 2;
    pod.position.set(ex, 0.14, 0);
    headGroup.add(pod);
    const podTrim = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.046, 12), brassMat);
    podTrim.rotation.z = Math.PI / 2;
    podTrim.position.set(ex, 0.14, 0);
    headGroup.add(podTrim);
  });

  // Visor / Eyewear customization (Sleek rounded wrap-around visor silhouette)
  const buildStandardWrapVisor = () => {
    const bezel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.222, 0.222, 0.135, 18, 1, false, -Math.PI * 0.36, Math.PI * 0.72),
      frameDarkMat,
    );
    bezel.position.set(0, 0.155, 0.02);
    headGroup.add(bezel);

    const glass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.227, 0.227, 0.10, 18, 1, false, -Math.PI * 0.32, Math.PI * 0.64),
      visorMat,
    );
    glass.position.set(0, 0.155, 0.025);
    headGroup.add(glass);
  };

  if (visorId === 'gold_shades') {
    buildStandardWrapVisor();
    const goldMat = new THREE.MeshPhysicalMaterial({
      color: 0xfbbf24,
      emissive: 0x78350f,
      emissiveIntensity: 0.25,
      roughness: 0.1,
      metalness: 0.92,
      clearcoat: 1.0,
    });
    [-0.085, 0.085].forEach((gx) => {
      const lens = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.085, 0.045), goldMat);
      lens.position.set(gx, 0.16, 0.235);
      lens.rotation.y = gx < 0 ? -0.18 : 0.18;
      headGroup.add(lens);
    });
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.02, 0.04), brassMat);
    bridge.position.set(0, 0.175, 0.242);
    headGroup.add(bridge);
  } else if (visorId === 'night_goggles') {
    buildStandardWrapVisor();
    const goggleGlow = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x10b981,
      emissiveIntensity: 1.05,
      roughness: 0.15,
    });
    [-0.082, 0.082].forEach((gx) => {
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.052, 0.11, 14), frameDarkMat);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(gx, 0.16, 0.235);
      headGroup.add(barrel);
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.02, 14), goggleGlow);
      lens.rotation.x = Math.PI / 2;
      lens.position.set(gx, 0.16, 0.285);
      headGroup.add(lens);
    });
  } else if (visorId === 'eyepatch') {
    buildStandardWrapVisor();
    const patch = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.055, 0.032, 14), bootMat);
    patch.rotation.x = Math.PI / 2;
    patch.position.set(0.08, 0.16, 0.248);
    headGroup.add(patch);
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.022, 0.02), bootMat);
    strap.position.set(0, 0.18, 0.225);
    strap.rotation.z = -0.35;
    headGroup.add(strap);
  } else if (visorId === 'monocle') {
    buildStandardWrapVisor();
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.014, 10, 20), brassMat);
    ring.position.set(-0.08, 0.16, 0.252);
    headGroup.add(ring);
    const glass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.058, 0.058, 0.01, 16),
      new THREE.MeshPhysicalMaterial({ color: 0xfef3c7, transparent: true, opacity: 0.45, roughness: 0.05 }),
    );
    glass.rotation.x = Math.PI / 2;
    glass.position.set(-0.08, 0.16, 0.252);
    headGroup.add(glass);
  } else if (visorId === 'cyber_visor') {
    buildStandardWrapVisor();
    const neonMat = new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0xe11d48,
      emissiveIntensity: 1.4,
      roughness: 0.12,
    });
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.058, 0.075), neonMat);
    strip.position.set(0, 0.16, 0.232);
    headGroup.add(strip);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.082, 0.055), frameDarkMat);
    frame.position.set(0, 0.16, 0.22);
    headGroup.add(frame);
  } else if (visorId === 'captain_shades') {
    buildStandardWrapVisor();
    const darkLens = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.08, metalness: 0.9 });
    [-0.085, 0.085].forEach((gx) => {
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.056, 0.025, 12), darkLens);
      lens.rotation.x = Math.PI / 2;
      lens.position.set(gx, 0.155, 0.242);
      headGroup.add(lens);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.008, 8, 16), brassMat);
      rim.position.set(gx, 0.155, 0.25);
      headGroup.add(rim);
    });
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.012, 0.018), brassMat);
    bar.position.set(0, 0.195, 0.248);
    headGroup.add(bar);
  } else if (visorId === 'diver_mask') {
    const brassRing = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.022, 10, 22), brassMat);
    brassRing.position.set(0, 0.155, 0.225);
    headGroup.add(brassRing);
    const port = new THREE.Mesh(
      new THREE.CylinderGeometry(0.145, 0.145, 0.04, 20),
      new THREE.MeshStandardMaterial({ color: 0x67e8f9, emissive: 0x0891b2, emissiveIntensity: 0.45, roughness: 0.1 }),
    );
    port.rotation.x = Math.PI / 2;
    port.position.set(0, 0.155, 0.215);
    headGroup.add(port);
  } else if (visorId === 'masquerade') {
    buildStandardWrapVisor();
    const maskMat = new THREE.MeshStandardMaterial({ color: 0xd4a353, roughness: 0.2, metalness: 0.85 });
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.12, 0.03), maskMat);
    plate.position.set(0, 0.165, 0.238);
    headGroup.add(plate);
    const plume = new THREE.Mesh(
      new THREE.ConeGeometry(0.045, 0.22, 8),
      new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.7 }),
    );
    plume.position.set(0.21, 0.29, 0.19);
    plume.rotation.z = -0.5;
    headGroup.add(plume);
  } else {
    buildStandardWrapVisor();
  }

  // Hat customization (Richly sculpted 3D Officer / Maritime headgear matching promo screenshots)
  const effectiveHat: HatId | 'role' =
    hatId !== 'none' ? hatId : options?.hatId === 'none' ? 'none' : showGear ? 'role' : 'none';

  if (effectiveHat === 'captain_cap' || (effectiveHat === 'role' && role === 'captain')) {
    // Classic Naval Peaked Officer Cap (with forward dark visor bill, gold braid, flared crown & crest!)
    const capBand = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.215, 0.075, 22), bootMat);
    capBand.position.set(0, 0.305, 0);
    headGroup.add(capBand);

    const goldCord = new THREE.Mesh(new THREE.TorusGeometry(0.218, 0.012, 8, 24), brassMat);
    goldCord.rotation.x = Math.PI / 2;
    goldCord.position.set(0, 0.285, 0);
    headGroup.add(goldCord);

    // Glossy angled officer visor bill projecting forward
    const peakGeo = new THREE.CylinderGeometry(0.215, 0.23, 0.025, 18, 1, false, -Math.PI * 0.38, Math.PI * 0.76);
    const peak = new THREE.Mesh(peakGeo, bootMat);
    peak.position.set(0, 0.275, 0.07);
    peak.rotation.x = 0.22;
    headGroup.add(peak);

    // Flared saucer top crown
    const capCrown = new THREE.Mesh(
      new THREE.CylinderGeometry(0.275, 0.215, 0.115, 22),
      suitMat,
    );
    capCrown.position.set(0, 0.385, -0.01);
    capCrown.rotation.x = -0.06;
    capCrown.castShadow = true;
    headGroup.add(capCrown);

    const capTopCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.275, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.22),
      suitMat,
    );
    capTopCap.position.set(0, 0.33, -0.01);
    capTopCap.scale.set(1.0, 0.42, 1.04);
    headGroup.add(capTopCap);

    // Gold front crest emblem
    const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.042, 0), brassMat);
    crest.scale.set(0.95, 1.25, 0.5);
    crest.position.set(0, 0.375, 0.245);
    headGroup.add(crest);
  } else if (effectiveHat === 'beanie') {
    const beanieDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.222, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.55),
      suitMat,
    );
    beanieDome.position.y = 0.215;
    beanieDome.castShadow = true;
    headGroup.add(beanieDome);
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.212, 0.036, 10, 22), lapelMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.y = 0.245;
    headGroup.add(cuff);
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 12), brassMat);
    pom.position.y = 0.455;
    headGroup.add(pom);
  } else if (effectiveHat === 'chef_hat') {
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.48 });
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.215, 0.21, 0.14, 20), whiteMat);
    band.position.y = 0.32;
    headGroup.add(band);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const lobe = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), whiteMat);
      lobe.position.set(Math.cos(a) * 0.09, 0.45, Math.sin(a) * 0.09);
      headGroup.add(lobe);
    }
    const centerPuff = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 12), whiteMat);
    centerPuff.position.y = 0.47;
    headGroup.add(centerPuff);
  } else if (effectiveHat === 'pirate_hat') {
    const tricornMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.58 });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.38, 0.045, 3), tricornMat);
    brim.position.set(0, 0.315, 0.02);
    brim.rotation.y = Math.PI;
    brim.castShadow = true;
    headGroup.add(brim);
    const goldBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.40, 0.40, 0.015, 3), brassMat);
    goldBrim.position.set(0, 0.335, 0.02);
    goldBrim.rotation.y = Math.PI;
    headGroup.add(goldBrim);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.22, 0.15, 16), tricornMat);
    crown.position.set(0, 0.385, 0);
    headGroup.add(crown);
    const emblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.045, 0), brassMat);
    emblem.position.set(0, 0.38, 0.22);
    headGroup.add(emblem);
  } else if (effectiveHat === 'diving_helm') {
    const copperHelmMat = new THREE.MeshStandardMaterial({
      color: 0xb87333,
      roughness: 0.28,
      metalness: 0.88,
    });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.278, 20, 16), copperHelmMat);
    dome.position.y = 0.16;
    dome.castShadow = true;
    headGroup.add(dome);
    const collarRing = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.032, 10, 20), brassMat);
    collarRing.rotation.x = Math.PI / 2;
    collarRing.position.y = -0.02;
    headGroup.add(collarRing);
    const portRim = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.022, 10, 18), brassMat);
    portRim.position.set(0, 0.17, 0.265);
    headGroup.add(portRim);
    const portGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.04, 16), visorMat);
    portGlass.rotation.x = Math.PI / 2;
    portGlass.position.set(0, 0.17, 0.255);
    headGroup.add(portGlass);
  } else if (effectiveHat === 'crown') {
    const crownMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.16, metalness: 0.94 });
    const velvetCap = new THREE.Mesh(new THREE.SphereGeometry(0.195, 16, 12), new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.85 }));
    velvetCap.position.y = 0.34;
    headGroup.add(velvetCap);
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.215, 0.195, 0.11, 18), crownMat);
    ring.position.y = 0.35;
    headGroup.add(ring);
    const gemMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x991b1b, emissiveIntensity: 0.6, roughness: 0.1 });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.11, 6), crownMat);
      spike.position.set(Math.cos(a) * 0.185, 0.45, Math.sin(a) * 0.185);
      headGroup.add(spike);
      const gem = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), gemMat);
      gem.position.set(Math.cos(a) * 0.21, 0.35, Math.sin(a) * 0.21);
      headGroup.add(gem);
    }
  } else if (effectiveHat === 'top_hat') {
    const silkMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.45, metalness: 0.15 });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.028, 22), silkMat);
    brim.position.y = 0.305;
    headGroup.add(brim);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.205, 0.055, 22), new THREE.MeshStandardMaterial({ color: 0xbe123c, roughness: 0.5 }));
    band.position.y = 0.345;
    headGroup.add(band);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.225, 0.195, 0.28, 22), silkMat);
    crown.position.y = 0.455;
    crown.castShadow = true;
    headGroup.add(crown);
  } else if (effectiveHat === 'viking_helm') {
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.32, metalness: 0.85 });
    const hornMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.45 });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.23, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.56), ironMat);
    dome.position.y = 0.23;
    headGroup.add(dome);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.228, 0.025, 8, 22), brassMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.26;
    headGroup.add(rim);
    [-1, 1].forEach((side) => {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.24, 10), hornMat);
      horn.position.set(side * 0.27, 0.4, 0);
      horn.rotation.z = side * -0.95;
      headGroup.add(horn);
    });
  } else if (effectiveHat === 'wizard_hat') {
    const wizMat = new THREE.MeshStandardMaterial({ color: 0x4c1d95, roughness: 0.65 });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.026, 20), wizMat);
    brim.position.y = 0.3;
    headGroup.add(brim);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.21, 0.46, 18), wizMat);
    cone.position.set(0, 0.52, -0.03);
    cone.rotation.x = -0.18;
    headGroup.add(cone);
    const starBand = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.018, 8, 20), brassMat);
    starBand.rotation.x = Math.PI / 2;
    starBand.position.y = 0.32;
    headGroup.add(starBand);
  } else if (effectiveHat === 'halo') {
    const haloMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfacc15,
      emissiveIntensity: 1.5,
      roughness: 0.15,
      metalness: 0.8,
    });
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.022, 10, 28), haloMat);
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 0.52;
    headGroup.add(halo);
  } else if (effectiveHat === 'role') {
    if (role === 'medic') {
      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.22, 0.065, 18),
        turtleneckMat,
      );
      band.position.y = 0.27;
      headGroup.add(band);
      const lamp = new THREE.Mesh(
        new THREE.CylinderGeometry(0.046, 0.046, 0.04, 14),
        new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x10b981, emissiveIntensity: 0.9 }),
      );
      lamp.rotation.x = Math.PI / 2;
      lamp.position.set(0, 0.28, 0.22);
      headGroup.add(lamp);
    } else if (role === 'engineer') {
      const goggleStrap = new THREE.Mesh(new THREE.CylinderGeometry(0.225, 0.225, 0.05, 18), bootMat);
      goggleStrap.position.y = 0.265;
      headGroup.add(goggleStrap);
      [-0.08, 0.08].forEach((gx) => {
        const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.05, 14), brassMat);
        lens.rotation.x = Math.PI / 2;
        lens.position.set(gx, 0.27, 0.21);
        headGroup.add(lens);
      });
    } else if (role === 'assassin' || role === 'deceiver') {
      const cowl = new THREE.Mesh(new THREE.ConeGeometry(0.245, 0.28, 16), lapelMat);
      cowl.position.set(0, 0.32, -0.02);
      headGroup.add(cowl);
    } else if (role === 'saboteur') {
      const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 8), brassMat);
      antenna.position.set(0.18, 0.34, -0.04);
      headGroup.add(antenna);
    }
  }

  // ============================================================================
  // 3. ARTICULATED ARMS WITH CUFFS & GLOVED HANDS
  // ============================================================================
  const buildArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.34, 1.31, 0);
    group.add(arm);

    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.068, 0.48, 14), suitMat);
    sleeve.position.y = -0.23;
    sleeve.castShadow = true;
    arm.add(sleeve);

    // Coat cuff & brass cuff ring
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.078, 0.075, 14), lapelMat);
    cuff.position.y = -0.44;
    arm.add(cuff);
    const cuffTrim = new THREE.Mesh(new THREE.TorusGeometry(0.074, 0.009, 8, 16), brassMat);
    cuffTrim.rotation.x = Math.PI / 2;
    cuffTrim.position.y = -0.41;
    arm.add(cuffTrim);

    // Gloved hand + thumb silhouette
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.066, 12, 12), bootMat);
    palm.scale.set(0.95, 1.15, 0.85);
    palm.position.y = -0.52;
    arm.add(palm);

    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.035, 6, 8), bootMat);
    thumb.position.set(-side * 0.045, -0.51, 0.04);
    thumb.rotation.z = side * 0.55;
    arm.add(thumb);

    return arm;
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  const knifeGroup = createKnifeGroup();
  knifeGroup.position.set(0, -0.53, 0.05);
  knifeGroup.rotation.x = Math.PI / 2 - 0.25;
  knifeGroup.visible = false;
  rightArm.add(knifeGroup);

  // ============================================================================
  // 4. ARTICULATED LEGS WITH KNEE-HIGH MARITIME BOOTS
  // ============================================================================
  const buildLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.135, 0.66, 0);
    group.add(leg);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.084, 0.34, 14), trouserMat);
    thigh.position.y = -0.17;
    thigh.castShadow = true;
    leg.add(thigh);

    const bootShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.084, 0.072, 0.28, 14), bootMat);
    bootShaft.position.y = -0.45;
    bootShaft.castShadow = true;
    leg.add(bootShaft);

    const bootCuff = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.015, 8, 16), bootMat);
    bootCuff.rotation.x = Math.PI / 2;
    bootCuff.position.y = -0.32;
    leg.add(bootCuff);

    const bootFoot = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.115, 0.255), bootMat);
    bootFoot.position.set(0, -0.59, 0.045);
    bootFoot.castShadow = true;
    leg.add(bootFoot);

    return leg;
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  // ============================================================================
  // 5. SHIELD AURA & NAMEPLATE
  // ============================================================================
  const shieldRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.48, 0.03, 10, 32),
    new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.85 }),
  );
  shieldRing.rotation.x = Math.PI / 2;
  shieldRing.position.y = 0.12;
  shieldRing.visible = false;
  group.add(shieldRing);

  const nameTex = makeNameplateTexture(name, colorHex);
  const nameSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: nameTex, transparent: true, depthWrite: false }),
  );
  nameSprite.position.set(0, 2.18, 0);
  nameSprite.scale.set(1.35, 0.3, 1);
  group.add(nameSprite);

  const setSitting = (sitting: boolean) => {
    if (sitting) {
      leftLeg.rotation.x = -Math.PI / 2.1;
      rightLeg.rotation.x = -Math.PI / 2.1;
      torsoGroup.position.y = -0.2;
      headGroup.position.y = 1.28;
      leftArm.position.y = 1.11;
      rightArm.position.y = 1.11;
      leftLeg.position.y = 0.5;
      rightLeg.position.y = 0.5;
      leftArm.rotation.x = -0.55;
      rightArm.rotation.x = -0.55;
    } else {
      leftLeg.rotation.x = 0;
      rightLeg.rotation.x = 0;
      leftArm.rotation.x = 0;
      rightArm.rotation.x = 0;
      torsoGroup.position.y = 0;
      headGroup.position.y = 1.48;
      leftArm.position.y = 1.31;
      rightArm.position.y = 1.31;
      leftLeg.position.y = 0.66;
      rightLeg.position.y = 0.66;
    }
  };

  let lastColorHex = colorHex;
  let lastDisplayName = name;

  const setColor = (hex: string, displayName?: string) => {
    const targetName = displayName || lastDisplayName;
    if (hex === lastColorHex && targetName === lastDisplayName) return;

    if (hex !== lastColorHex) {
      suitMat.color.set(hex);
      lapelMat.color.set(hex).multiplyScalar(0.55);
    }

    if (displayName && (displayName !== lastDisplayName || hex !== lastColorHex)) {
      const oldMap = nameSprite.material.map;
      nameSprite.material.map = makeNameplateTexture(displayName, hex);
      nameSprite.material.needsUpdate = true;
      oldMap?.dispose();
    }

    lastColorHex = hex;
    lastDisplayName = targetName;
  };

  const setKnifeVisible = (visible: boolean) => {
    knifeGroup.visible = visible;
    if (visible) {
      rightArm.rotation.x = -0.92;
    }
  };

  const setShielded = (shielded: boolean) => {
    shieldRing.visible = shielded;
  };

  const animateWalk = (speed: number, time: number) => {
    if (speed > 0.25) {
      const freq = speed > 5.4 ? 11.2 : 9.2;
      const swing = Math.sin(time * freq) * Math.min(0.68, speed * 0.135);
      leftLeg.rotation.x = swing;
      rightLeg.rotation.x = -swing;
      leftArm.rotation.x = -swing * 0.74;
      if (!knifeGroup.visible) {
        rightArm.rotation.x = swing * 0.74;
      }
      torsoGroup.rotation.y = swing * 0.09;
      torsoGroup.rotation.z = Math.cos(time * freq) * 0.025;
      headGroup.rotation.y = THREE.MathUtils.lerp(headGroup.rotation.y, 0, 0.12);
      group.position.y = Math.abs(Math.sin(time * freq)) * 0.045;
    } else {
      leftLeg.rotation.x = THREE.MathUtils.lerp(leftLeg.rotation.x, 0, 0.15);
      rightLeg.rotation.x = THREE.MathUtils.lerp(rightLeg.rotation.x, 0, 0.15);
      leftArm.rotation.x = THREE.MathUtils.lerp(leftArm.rotation.x, 0, 0.15);
      if (!knifeGroup.visible) {
        rightArm.rotation.x = THREE.MathUtils.lerp(rightArm.rotation.x, Math.sin(time * 1.9) * 0.03, 0.15);
      }
      torsoGroup.rotation.y = THREE.MathUtils.lerp(torsoGroup.rotation.y, 0, 0.15);
      torsoGroup.rotation.z = THREE.MathUtils.lerp(torsoGroup.rotation.z, 0, 0.15);
      torsoGroup.scale.y = 1 + Math.sin(time * 2.1) * 0.012;
      headGroup.rotation.y = Math.sin(time * 0.7) * 0.08;
      group.position.y = THREE.MathUtils.lerp(group.position.y, 0, 0.15);
    }
    if (shieldRing.visible) {
      shieldRing.rotation.z = time * 2.2;
      shieldRing.position.y = 0.25 + Math.sin(time * 3) * 0.12;
    }
  };

  return {
    group,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    headGroup,
    knifeGroup,
    shieldRing,
    nameSprite,
    suitMat,
    setSitting,
    setColor,
    setKnifeVisible,
    setShielded,
    animateWalk,
  };
}

export function createDeadBodyMesh(colorHex: string, playerName: string): THREE.Group {
  const g = new THREE.Group();
  const suitMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(colorHex),
    roughness: 0.65,
    metalness: 0.08,
  });
  const trouserMat = new THREE.MeshStandardMaterial({ color: 0x161f2e, roughness: 0.78 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x12151a, roughness: 0.45 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a353, roughness: 0.25, metalness: 0.9 });
  const bloodMat = new THREE.MeshStandardMaterial({
    color: 0x7f1d1d,
    roughness: 0.14,
    metalness: 0.08,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const pool = new THREE.Mesh(new THREE.CircleGeometry(0.76, 24), bloodMat);
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = 0.025;
  g.add(pool);

  // Slumped coat torso + trousers lying on deck
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.56, 14), suitMat);
  body.rotation.z = Math.PI / 2;
  body.position.set(0.05, 0.23, 0);
  body.castShadow = true;
  g.add(body);

  const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.44, 12), trouserMat);
  legs.rotation.z = Math.PI / 2;
  legs.rotation.y = 0.22;
  legs.position.set(-0.36, 0.16, 0.08);
  g.add(legs);

  const boot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.22), bootMat);
  boot.position.set(-0.62, 0.12, 0.14);
  g.add(boot);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.255, 0.255, 0.07, 14), bootMat);
  belt.rotation.z = Math.PI / 2;
  belt.position.set(-0.14, 0.22, 0);
  g.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 0.05), brassMat);
  buckle.position.set(-0.14, 0.44, 0);
  g.add(buckle);

  const bone = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.055, 0.24, 10),
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.4 }),
  );
  bone.rotation.z = Math.PI / 2;
  bone.position.set(0.42, 0.24, 0);
  g.add(bone);

  const tex = makeNameplateTexture(`† ${playerName}`, '#ef4444');
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
  sprite.position.set(0, 0.95, 0);
  sprite.scale.set(1.18, 0.26, 1);
  g.add(sprite);

  return g;
}

export function createPetModel(petId: PetId): THREE.Group | null {
  if (!petId || petId === 'none') return null;
  const g = new THREE.Group();

  if (petId === 'ship_cat') {
    const furMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.72 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.75 });
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2 });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.16, 8, 12), furMat);
    body.rotation.x = Math.PI / 2;
    body.position.y = 0.18;
    body.castShadow = true;
    g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 12), furMat);
    head.position.set(0, 0.3, 0.12);
    g.add(head);
    const chest = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 10), whiteMat);
    chest.position.set(0, 0.2, 0.11);
    g.add(chest);
    [-0.065, 0.065].forEach((ex) => {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.085, 6), furMat);
      ear.position.set(ex, 0.4, 0.11);
      ear.rotation.z = ex < 0 ? 0.28 : -0.28;
      g.add(ear);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), eyeMat);
      eye.position.set(ex * 0.68, 0.315, 0.22);
      g.add(eye);
    });
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.016, 0.22, 8), furMat);
    tail.position.set(0, 0.27, -0.16);
    tail.rotation.x = -0.5;
    g.add(tail);
  } else if (petId === 'parrot') {
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.45 });
    const wingMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 });
    const beakMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.3 });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.14, 8, 12), bodyMat);
    body.position.y = 0.85;
    g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.082, 12, 12), bodyMat);
    head.position.set(0, 1.0, 0.03);
    g.add(head);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.08, 6), beakMat);
    beak.rotation.x = Math.PI / 2 + 0.35;
    beak.position.set(0, 0.99, 0.11);
    g.add(beak);
    [-1, 1].forEach((side) => {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.025, 0.11), wingMat);
      wing.position.set(side * 0.14, 0.9, 0);
      wing.rotation.z = side * 0.35;
      g.add(wing);
    });
  } else if (petId === 'sea_pup') {
    const furMat = new THREE.MeshStandardMaterial({ color: 0xd6b48a, roughness: 0.78 });
    const earMat = new THREE.MeshStandardMaterial({ color: 0x7c4a2d, roughness: 0.8 });
    const collarMat = new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.4 });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.18, 8, 12), furMat);
    body.rotation.x = Math.PI / 2;
    body.position.y = 0.2;
    body.castShadow = true;
    g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.125, 12, 12), furMat);
    head.position.set(0, 0.31, 0.14);
    g.add(head);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.018, 8, 16), collarMat);
    collar.position.set(0, 0.24, 0.1);
    collar.rotation.x = Math.PI / 2;
    g.add(collar);
    [-0.1, 0.1].forEach((ex) => {
      const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.08, 6, 8), earMat);
      ear.position.set(ex, 0.3, 0.12);
      ear.rotation.z = ex < 0 ? 0.3 : -0.3;
      g.add(ear);
    });
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 8), earMat);
    nose.position.set(0, 0.3, 0.26);
    g.add(nose);
  } else if (petId === 'brass_drone') {
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a353, roughness: 0.22, metalness: 0.92 });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.5,
      roughness: 0.1,
    });
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 16), brassMat);
    orb.position.y = 0.9;
    g.add(orb);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.018, 8, 24), brassMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.9;
    g.add(ring);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.04, 14), eyeMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(0, 0.9, 0.12);
    g.add(lens);
  } else if (petId === 'mini_kraken') {
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x14b8a6,
      emissive: 0x0f766e,
      emissiveIntensity: 0.35,
      roughness: 0.35,
    });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 14), bodyMat);
    dome.position.y = 0.36;
    dome.scale.set(1, 1.2, 1);
    g.add(dome);
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 0.9 });
    [-0.055, 0.055].forEach((ex) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), eyeMat);
      eye.position.set(ex, 0.36, 0.13);
      g.add(eye);
    });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const tent = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.18, 8), bodyMat);
      tent.position.set(Math.cos(a) * 0.11, 0.18, Math.sin(a) * 0.11);
      tent.rotation.x = Math.PI;
      tent.rotation.z = Math.cos(a) * 0.35;
      g.add(tent);
    }
  }

  return g;
}
