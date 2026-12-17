import * as THREE from 'three';
import type { HatId, RoleId, VisorId } from '../types/game';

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

  ctx.fillStyle = 'rgba(7, 11, 18, 0.78)';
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
    roughness: 0.6,
    metalness: 0.1,
  });
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.14, 10), handleMat);
  handle.position.y = 0.05;
  knife.add(handle);

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4a353,
    roughness: 0.25,
    metalness: 0.9,
  });
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.018, 0.036), brassMat);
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

export function createCharacterModel(
  name: string,
  colorHex: string,
  role: RoleId,
  options?: { showRoleGear?: boolean; hatId?: HatId; visorId?: VisorId },
): CharacterRig {
  const group = new THREE.Group();
  const showGear = options?.showRoleGear ?? true;
  const hatId: HatId = options?.hatId || 'none';
  const visorId: VisorId = options?.visorId || 'standard';

  const suitMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(colorHex),
    roughness: 0.48,
    metalness: 0.12,
  });
  const darkCoatMat = new THREE.MeshStandardMaterial({
    color: 0x161f2e,
    roughness: 0.65,
    metalness: 0.15,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4a353,
    roughness: 0.24,
    metalness: 0.88,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: 0x111317,
    roughness: 0.4,
    metalness: 0.25,
  });
  const visorMat = new THREE.MeshPhysicalMaterial({
    color: 0xa5f3fc,
    emissive: 0x0e7490,
    emissiveIntensity: 0.35,
    roughness: 0.12,
    metalness: 0.4,
    clearcoat: 1.0,
  });

  // 1. Torso + Tailored Naval Coat
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.24, 0.72, 16), suitMat);
  torso.position.y = 1.02;
  torso.castShadow = true;
  torso.receiveShadow = true;
  group.add(torso);

  const coat = new THREE.Mesh(
    new THREE.CylinderGeometry(0.285, 0.31, 0.56, 16, 1, true, -Math.PI * 0.8, Math.PI * 1.6),
    darkCoatMat,
  );
  coat.position.y = 0.96;
  coat.castShadow = true;
  group.add(coat);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.08, 16), bootMat);
  belt.position.y = 0.74;
  group.add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, 0.05), brassMat);
  buckle.position.set(0, 0.74, 0.25);
  group.add(buckle);

  for (let i = 0; i < 3; i++) {
    [-0.08, 0.08].forEach((bx) => {
      const btn = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), brassMat);
      btn.position.set(bx, 0.92 + i * 0.12, 0.26);
      group.add(btn);
    });
  }

  [-0.29, 0.29].forEach((sx) => {
    const ep = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.16), brassMat);
    ep.position.set(sx, 1.36, 0);
    group.add(ep);
  });

  // 2. Backpack
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.44, 0.18), darkCoatMat);
  pack.position.set(0, 1.05, -0.27);
  pack.castShadow = true;
  group.add(pack);
  const packTank = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.38, 10), brassMat);
  packTank.position.set(0.09, 1.06, -0.35);
  group.add(packTank);

  // 3. Head Group + Custom Visors & Hats
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.48, 0);
  group.add(headGroup);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 18, 16), suitMat);
  head.position.y = 0.12;
  head.castShadow = true;
  headGroup.add(head);

  // Visor / Eyewear customization
  if (visorId === 'gold_shades') {
    const shades = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.11, 0.16),
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.15, metalness: 0.85 }),
    );
    shades.position.set(0, 0.15, 0.15);
    headGroup.add(shades);
  } else if (visorId === 'night_goggles') {
    const goggleGlow = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x10b981,
      emissiveIntensity: 0.9,
      roughness: 0.2,
    });
    [-0.085, 0.085].forEach((gx) => {
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.08, 12), goggleGlow);
      lens.rotation.x = Math.PI / 2;
      lens.position.set(gx, 0.15, 0.2);
      headGroup.add(lens);
    });
  } else if (visorId === 'eyepatch') {
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.16), visorMat);
    visor.position.set(0, 0.14, 0.14);
    headGroup.add(visor);
    const patch = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.04), bootMat);
    patch.position.set(0.075, 0.15, 0.22);
    headGroup.add(patch);
  } else if (visorId === 'monocle') {
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.16), visorMat);
    visor.position.set(0, 0.14, 0.14);
    headGroup.add(visor);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.015, 8, 16), brassMat);
    ring.position.set(-0.075, 0.15, 0.23);
    headGroup.add(ring);
  } else {
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.16), visorMat);
    visor.position.set(0, 0.14, 0.14);
    headGroup.add(visor);
    const visorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.17, 0.04), brassMat);
    visorFrame.position.set(0, 0.14, 0.19);
    headGroup.add(visorFrame);
  }

  // Hat customization (falls back to role gear if 'none' not explicitly requested)
  const effectiveHat: HatId | 'role' =
    hatId !== 'none' ? hatId : options?.hatId === 'none' ? 'none' : showGear ? 'role' : 'none';

  if (effectiveHat === 'captain_cap' || (effectiveHat === 'role' && role === 'captain')) {
    const capBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.03, 18), bootMat);
    capBrim.position.set(0, 0.28, 0.04);
    headGroup.add(capBrim);
    const capCrown = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.21, 0.12, 18),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 }),
    );
    capCrown.position.set(0, 0.35, 0);
    headGroup.add(capCrown);
    const badge = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), brassMat);
    badge.position.set(0, 0.35, 0.21);
    headGroup.add(badge);
  } else if (effectiveHat === 'beanie') {
    const beanie = new THREE.Mesh(new THREE.SphereGeometry(0.23, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), suitMat);
    beanie.position.y = 0.2;
    headGroup.add(beanie);
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), brassMat);
    pom.position.y = 0.44;
    headGroup.add(pom);
  } else if (effectiveHat === 'chef_hat') {
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.12, 16), whiteMat);
    band.position.y = 0.3;
    headGroup.add(band);
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), whiteMat);
    puff.position.y = 0.44;
    headGroup.add(puff);
  } else if (effectiveHat === 'pirate_hat') {
    const tricornMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.6 });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.04, 3), tricornMat);
    brim.position.set(0, 0.31, 0);
    headGroup.add(brim);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.22, 0.14, 14), tricornMat);
    crown.position.set(0, 0.38, 0);
    headGroup.add(crown);
    const emblem = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), brassMat);
    emblem.position.set(0, 0.36, 0.22);
    headGroup.add(emblem);
  } else if (effectiveHat === 'diving_helm') {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.275, 16, 14), brassMat);
    dome.position.y = 0.15;
    headGroup.add(dome);
    const port = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 12), visorMat);
    port.rotation.x = Math.PI / 2;
    port.position.set(0, 0.16, 0.25);
    headGroup.add(port);
  } else if (effectiveHat === 'crown') {
    const crownMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.18, metalness: 0.92 });
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.18, 0.12, 16), crownMat);
    ring.position.y = 0.36;
    headGroup.add(ring);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.1, 6), crownMat);
      spike.position.set(Math.cos(a) * 0.17, 0.45, Math.sin(a) * 0.17);
      headGroup.add(spike);
    }
  } else if (effectiveHat === 'role') {
    if (role === 'medic') {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.225, 0.225, 0.06, 16), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 }));
      band.position.y = 0.26;
      headGroup.add(band);
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 12), new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x10b981, emissiveIntensity: 0.8 }));
      lamp.rotation.x = Math.PI / 2;
      lamp.position.set(0, 0.27, 0.22);
      headGroup.add(lamp);
    } else if (role === 'engineer') {
      const goggleStrap = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.05, 16), bootMat);
      goggleStrap.position.y = 0.25;
      headGroup.add(goggleStrap);
      [-0.08, 0.08].forEach((gx) => {
        const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.05, 12), brassMat);
        lens.rotation.x = Math.PI / 2;
        lens.position.set(gx, 0.26, 0.2);
        headGroup.add(lens);
      });
    } else if (role === 'assassin' || role === 'deceiver') {
      const cowl = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.28, 12), darkCoatMat);
      cowl.position.set(0, 0.31, -0.02);
      headGroup.add(cowl);
    } else if (role === 'saboteur') {
      const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 8), brassMat);
      antenna.position.set(0.18, 0.34, -0.04);
      headGroup.add(antenna);
    }
  }

  // 4. Articulated Arms
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.33, 1.3, 0);
  group.add(leftArm);
  const lSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.065, 0.52, 12), suitMat);
  lSleeve.position.y = -0.24;
  lSleeve.castShadow = true;
  leftArm.add(lSleeve);
  const lHand = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 10), bootMat);
  lHand.position.y = -0.52;
  leftArm.add(lHand);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.33, 1.3, 0);
  group.add(rightArm);
  const rSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.065, 0.52, 12), suitMat);
  rSleeve.position.y = -0.24;
  rSleeve.castShadow = true;
  rightArm.add(rSleeve);
  const rHand = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 10), bootMat);
  rHand.position.y = -0.52;
  rightArm.add(rHand);

  const knifeGroup = createKnifeGroup();
  knifeGroup.position.set(0, -0.52, 0.04);
  knifeGroup.rotation.x = Math.PI / 2 - 0.25;
  knifeGroup.visible = false;
  rightArm.add(knifeGroup);

  // 5. Articulated Legs
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.13, 0.68, 0);
  group.add(leftLeg);
  const lPant = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.08, 0.56, 12), darkCoatMat);
  lPant.position.y = -0.28;
  lPant.castShadow = true;
  leftLeg.add(lPant);
  const lBoot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.24), bootMat);
  lBoot.position.set(0, -0.6, 0.04);
  leftLeg.add(lBoot);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.13, 0.68, 0);
  group.add(rightLeg);
  const rPant = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.08, 0.56, 12), darkCoatMat);
  rPant.position.y = -0.28;
  rPant.castShadow = true;
  rightLeg.add(rPant);
  const rBoot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.24), bootMat);
  rBoot.position.set(0, -0.6, 0.04);
  rightLeg.add(rBoot);

  // 6. Shield Aura Ring
  const shieldRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.48, 0.03, 10, 32),
    new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.85 }),
  );
  shieldRing.rotation.x = Math.PI / 2;
  shieldRing.position.y = 0.12;
  shieldRing.visible = false;
  group.add(shieldRing);

  // 7. Floating Nameplate Sprite
  const nameTex = makeNameplateTexture(name, colorHex);
  const nameSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: nameTex, transparent: true, depthWrite: false }),
  );
  nameSprite.position.set(0, 2.15, 0);
  nameSprite.scale.set(1.35, 0.3, 1);
  group.add(nameSprite);

  const setSitting = (sitting: boolean) => {
    if (sitting) {
      leftLeg.rotation.x = -Math.PI / 2.1;
      rightLeg.rotation.x = -Math.PI / 2.1;
      torso.position.y = 0.82;
      coat.position.y = 0.76;
      belt.position.y = 0.54;
      buckle.position.y = 0.54;
      pack.position.y = 0.85;
      packTank.position.y = 0.86;
      headGroup.position.y = 1.28;
      leftArm.position.y = 1.1;
      rightArm.position.y = 1.1;
      leftLeg.position.y = 0.52;
      rightLeg.position.y = 0.52;
      leftArm.rotation.x = -0.55;
      rightArm.rotation.x = -0.55;
    } else {
      leftLeg.rotation.x = 0;
      rightLeg.rotation.x = 0;
      leftArm.rotation.x = 0;
      rightArm.rotation.x = 0;
      torso.position.y = 1.02;
      coat.position.y = 0.96;
      belt.position.y = 0.74;
      buckle.position.y = 0.74;
      pack.position.y = 1.05;
      packTank.position.y = 1.06;
      headGroup.position.y = 1.48;
      leftArm.position.y = 1.3;
      rightArm.position.y = 1.3;
      leftLeg.position.y = 0.68;
      rightLeg.position.y = 0.68;
    }
  };

  const setColor = (hex: string, displayName?: string) => {
    suitMat.color.set(hex);
    if (displayName) {
      const oldMap = nameSprite.material.map;
      nameSprite.material.map = makeNameplateTexture(displayName, hex);
      nameSprite.material.needsUpdate = true;
      oldMap?.dispose();
    }
  };

  const setKnifeVisible = (visible: boolean) => {
    knifeGroup.visible = visible;
    if (visible) {
      rightArm.rotation.x = -0.9;
    }
  };

  const setShielded = (shielded: boolean) => {
    shieldRing.visible = shielded;
  };

  const animateWalk = (speed: number, time: number) => {
    if (speed > 0.25) {
      const swing = Math.sin(time * 9.5) * Math.min(0.65, speed * 0.14);
      leftLeg.rotation.x = swing;
      rightLeg.rotation.x = -swing;
      leftArm.rotation.x = -swing * 0.7;
      if (!knifeGroup.visible) {
        rightArm.rotation.x = swing * 0.7;
      }
      group.position.y = Math.abs(Math.sin(time * 9.5)) * 0.04;
    } else {
      leftLeg.rotation.x = THREE.MathUtils.lerp(leftLeg.rotation.x, 0, 0.15);
      rightLeg.rotation.x = THREE.MathUtils.lerp(rightLeg.rotation.x, 0, 0.15);
      leftArm.rotation.x = THREE.MathUtils.lerp(leftArm.rotation.x, 0, 0.15);
      if (!knifeGroup.visible) {
        rightArm.rotation.x = THREE.MathUtils.lerp(rightArm.rotation.x, 0, 0.15);
      }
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
    roughness: 0.5,
    metalness: 0.1,
  });
  const bloodMat = new THREE.MeshStandardMaterial({
    color: 0x7f1d1d,
    roughness: 0.2,
    metalness: 0.1,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const pool = new THREE.Mesh(new THREE.CircleGeometry(0.68, 20), bloodMat);
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = 0.025;
  g.add(pool);

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.65, 14), suitMat);
  body.rotation.z = Math.PI / 2;
  body.position.set(0, 0.24, 0);
  body.castShadow = true;
  g.add(body);

  const bone = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.06, 0.26, 10),
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.4 }),
  );
  bone.rotation.z = Math.PI / 2;
  bone.position.set(0.42, 0.25, 0);
  g.add(bone);

  const tex = makeNameplateTexture(`† ${playerName}`, '#ef4444');
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
  sprite.position.set(0, 0.9, 0);
  sprite.scale.set(1.15, 0.25, 1);
  g.add(sprite);

  return g;
}
