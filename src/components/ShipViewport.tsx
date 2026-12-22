import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type {
  DeadBody,
  GameSettings,
  LobbyPlayer,
  LobbyTheme,
  MapId,
  PetId,
  PlayerState,
  SabotageState,
  ShipTask,
  TimeOfDay,
  WeatherMode,
} from '../types/game';
import { DEFAULT_KEYBINDS, formatKeyCode } from '../types/game';
import { createShipTextures } from '../engine/textures';
import { buildShipWorld, type ShipWorldHandles } from '../engine/shipBuilder';
import { buildLobbyRoomWorld } from '../engine/lobbyRoomBuilder';
import {
  createCharacterModel,
  createDeadBodyMesh,
  createFuelCanGroup,
  createKnifeGroup,
  createPetModel,
  type CharacterRig,
} from '../engine/characterBuilder';
import {
  getMapDefinition,
  getRoomAt,
  resolvePlayerMovement,
} from '../engine/shipLayout';
import { soundEngine } from '../engine/audio';

export type ViewportMode = 'menu_preview' | 'lobby_room' | 'intro_cinematic' | 'playing' | 'frozen';

export interface NearbyPrompt {
  kind: 'task' | 'bell' | 'body' | 'kill' | 'vent' | 'fix';
  labelEn: string;
  labelUr: string;
  targetId: string;
}

export interface ShipViewportProps {
  mode: ViewportMode;
  mapId: MapId;
  weatherMode?: WeatherMode;
  timeOfDay?: TimeOfDay;
  lobbyTheme?: LobbyTheme;
  settings: GameSettings;
  playersRef: React.MutableRefObject<PlayerState[]>;
  bodiesRef: React.MutableRefObject<DeadBody[]>;
  tasksRef: React.MutableRefObject<ShipTask[]>;
  sabotageRef: React.MutableRefObject<SabotageState>;
  localPlayerId: string;
  sonarActiveUntil: number;
  cinematicKillerSeatIndex: number;
  onIntroPhaseChange?: (phase: 1 | 2) => void;
  onIntroComplete?: () => void;
  onStepGameplay?: (dt: number) => void;
  onNearbyChange?: (prompt: NearbyPrompt | null, roomNameEn: string, roomNameUr: string) => void;
  onActionKey?: (key: 'E' | 'F' | 'R' | 'Q' | 'V' | 'Tab') => void;
  onPauseToggle?: () => void;
  onOpenLobbyWardrobe?: () => void;
  onOpenLobbyMiniGame?: () => void;
  onLobbyBellRing?: () => void;
  onCycleJukebox?: () => void;
  onPointerLockChange?: (locked: boolean) => void;
  triggerKnifeSwingRef?: React.MutableRefObject<(() => void) | null>;
  toggleFlashlightRef?: React.MutableRefObject<(() => void) | null>;
  mobileMoveRef?: React.MutableRefObject<{ x: number; y: number; sprint: boolean }>;
  activeTaskType?: ShipTask['type'] | null;
  lobbyPlayersRef?: React.MutableRefObject<LobbyPlayer[]>;
  lobbyRemotePosRef?: React.MutableRefObject<Map<string, { x: number; z: number; yaw: number; speed: number }>>;
  onLobbyLocalMove?: (x: number, z: number, yaw: number, speed: number) => void;
  onMovementTelemetry?: (staminaPct: number, flashlightOn: boolean) => void;
  moveSpeedMult?: number;
}

export const ShipViewport: React.FC<ShipViewportProps> = ({
  mode,
  mapId,
  weatherMode = 'clear',
  timeOfDay = 'day',
  lobbyTheme = 'royal_gold',
  settings,
  playersRef,
  bodiesRef,
  tasksRef,
  sabotageRef,
  localPlayerId,
  sonarActiveUntil,
  cinematicKillerSeatIndex,
  onIntroPhaseChange,
  onIntroComplete,
  onStepGameplay,
  onNearbyChange,
  onActionKey,
  onPauseToggle,
  onOpenLobbyWardrobe,
  onOpenLobbyMiniGame,
  onLobbyBellRing,
  onCycleJukebox,
  onPointerLockChange,
  triggerKnifeSwingRef,
  toggleFlashlightRef,
  mobileMoveRef,
  activeTaskType = null,
  lobbyPlayersRef,
  lobbyRemotePosRef,
  onLobbyLocalMove,
  onMovementTelemetry,
  moveSpeedMult = 1,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);

  const modeRef = useRef(mode);
  modeRef.current = mode;
  const moveSpeedMultRef = useRef(moveSpeedMult);
  moveSpeedMultRef.current = Number.isFinite(moveSpeedMult) ? Math.max(0.6, Math.min(2.0, moveSpeedMult)) : 1;
  const mapIdRef = useRef<MapId>(mapId);
  mapIdRef.current = mapId;
  const weatherRef = useRef<WeatherMode>(weatherMode);
  weatherRef.current = weatherMode;
  const timeOfDayRef = useRef<TimeOfDay>(timeOfDay);
  timeOfDayRef.current = timeOfDay;
  const lobbyThemeRef = useRef<LobbyTheme>(lobbyTheme);
  lobbyThemeRef.current = lobbyTheme;
  const applyLobbyThemeRef = useRef<((theme: LobbyTheme) => void) | null>(null);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const localIdRef = useRef(localPlayerId);
  localIdRef.current = localPlayerId;
  const sonarRef = useRef(sonarActiveUntil);
  sonarRef.current = sonarActiveUntil;
  const killerSeatRef = useRef(cinematicKillerSeatIndex);
  killerSeatRef.current = cinematicKillerSeatIndex;
  const activeTaskTypeRef = useRef<ShipTask['type'] | null>(activeTaskType);
  activeTaskTypeRef.current = activeTaskType;

  const rebuildMapWorldRef = useRef<((nextMapId: MapId) => void) | null>(null);
  const applyQualityRef = useRef<(() => void) | null>(null);

  const callbacksRef = useRef({
    onIntroPhaseChange,
    onIntroComplete,
    onStepGameplay,
    onNearbyChange,
    onActionKey,
    onPauseToggle,
    onOpenLobbyWardrobe,
    onOpenLobbyMiniGame,
    onLobbyBellRing,
    onCycleJukebox,
    onPointerLockChange,
    onLobbyLocalMove,
    onMovementTelemetry,
  });
  callbacksRef.current = {
    onIntroPhaseChange,
    onIntroComplete,
    onStepGameplay,
    onNearbyChange,
    onActionKey,
    onPauseToggle,
    onOpenLobbyWardrobe,
    onOpenLobbyMiniGame,
    onLobbyBellRing,
    onCycleJukebox,
    onPointerLockChange,
    onLobbyLocalMove,
    onMovementTelemetry,
  };

  const knifeSwingTimeRef = useRef(0);
  useEffect(() => {
    if (triggerKnifeSwingRef) {
      triggerKnifeSwingRef.current = () => {
        knifeSwingTimeRef.current = 0.35;
      };
    }
  }, [triggerKnifeSwingRef]);

  useEffect(() => {
    rebuildMapWorldRef.current?.(mapId);
  }, [mapId, weatherMode, timeOfDay]);

  useEffect(() => {
    applyLobbyThemeRef.current?.(lobbyTheme);
  }, [lobbyTheme]);

  useEffect(() => {
    applyQualityRef.current?.();
  }, [settings.graphicsQuality, settings.shadows]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const isMobileGpu =
      Boolean(window.matchMedia?.('(pointer: coarse)').matches) ||
      /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
      window.innerWidth < 860;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl && !isMobileGpu,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.22;
    renderer.shadowMap.enabled = !isSoftwareGl && settingsRef.current.shadows;
    renderer.shadowMap.type = THREE.PCFShadowMap;

    const hemiLight = new THREE.HemisphereLight(0xc2e4ff, 0x1a4259, isMobileGpu ? 1.18 : 0.96);
    const moonKey = new THREE.DirectionalLight(0xfff0cc, 1.88);
    moonKey.position.set(-48, 68, -82);
    moonKey.castShadow = !isSoftwareGl && settingsRef.current.shadows;
    moonKey.shadow.mapSize.set(isMobileGpu ? 1024 : 2048, isMobileGpu ? 1024 : 2048);
    moonKey.shadow.camera.near = 5;
    moonKey.shadow.camera.far = 230;
    moonKey.shadow.camera.left = -72;
    moonKey.shadow.camera.right = 72;
    moonKey.shadow.camera.top = 72;
    moonKey.shadow.camera.bottom = -72;
    moonKey.shadow.bias = -0.00045;
    moonKey.shadow.normalBias = 0.022;

    const applyQuality = () => {
      const q = settingsRef.current.graphicsQuality;
      const shadowsOn = !isSoftwareGl && settingsRef.current.shadows;
      const maxDpr = isMobileGpu
        ? q === 'high'
          ? 1.35
          : q === 'medium'
            ? 1.0
            : 0.75
        : q === 'high'
          ? 2
          : q === 'medium'
            ? 1.35
            : 0.9;
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, maxDpr));
      renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
      renderer.shadowMap.enabled = shadowsOn;
      moonKey.castShadow = shadowsOn;
    };
    applyQualityRef.current = applyQuality;
    applyQuality();

    const canvas = renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    container.appendChild(canvas);

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(
      settingsRef.current.fov,
      (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
      0.1,
      400,
    );
    scene.add(camera);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    scene.add(hemiLight);
    scene.add(moonKey);

    const textures = createShipTextures(isMobileGpu ? 2 : renderer.capabilities.getMaxAnisotropy());
    let shipWorld: ShipWorldHandles = buildShipWorld(
      scene,
      textures,
      !isSoftwareGl && settingsRef.current.shadows,
      mapIdRef.current,
      isMobileGpu,
      weatherRef.current,
      timeOfDayRef.current,
    );

    const lobbyRoomWorld = buildLobbyRoomWorld(lobbyThemeRef.current, textures);
    lobbyRoomWorld.group.visible = false;
    scene.add(lobbyRoomWorld.group);
    applyLobbyThemeRef.current = (t: LobbyTheme) => lobbyRoomWorld.setTheme(t);

    // First-Person ViewModel (Tactile Woven Sleeves + Leather Gloves + Knife / Torch / Fuel Can / Wrench)
    const viewModel = new THREE.Group();
    const vmSleeveMat = new THREE.MeshStandardMaterial({
      normalMap: textures.fabricNormal,
      normalScale: new THREE.Vector2(0.85, 0.85),
      color: 0x2563eb,
      roughness: 0.72,
      metalness: 0.06,
    });
    const vmGloveMat = new THREE.MeshStandardMaterial({
      normalMap: textures.leatherNormal,
      normalScale: new THREE.Vector2(0.9, 0.9),
      color: 0x111827,
      roughness: 0.42,
      metalness: 0.18,
    });
    const vmBrassMat = new THREE.MeshStandardMaterial({ color: 0xd4a353, roughness: 0.22, metalness: 0.92 });

    // Tactical Camera-Mounted Brass Officer Flashlight (Left/Off-Hand + SpotLight)
    const flashSpot = new THREE.SpotLight(0xfff1d0, 0, 32, Math.PI * 0.23, 0.55, 1.3);
    flashSpot.position.set(-0.22, -0.14, -0.25);
    const flashTarget = new THREE.Object3D();
    flashTarget.position.set(0, -0.08, -12);
    camera.add(flashTarget);
    flashSpot.target = flashTarget;
    camera.add(flashSpot);

    const vmFlashGroup = new THREE.Group();
    const flArm = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.05, 0.28, 12), vmSleeveMat);
    flArm.rotation.set(Math.PI / 2 - 0.25, 0, -0.18);
    flArm.position.set(-0.26, -0.27, -0.38);
    vmFlashGroup.add(flArm);
    const flCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.048, 0.05, 12), vmBrassMat);
    flCuff.rotation.set(Math.PI / 2 - 0.25, 0, -0.18);
    flCuff.position.set(-0.24, -0.23, -0.49);
    vmFlashGroup.add(flCuff);
    const flGlove = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 10), vmGloveMat);
    flGlove.position.set(-0.24, -0.22, -0.52);
    vmFlashGroup.add(flGlove);
    const flBody = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.024, 0.19, 14), vmBrassMat);
    flBody.rotation.x = Math.PI / 2 - 0.08;
    flBody.position.set(-0.24, -0.20, -0.56);
    vmFlashGroup.add(flBody);
    const flLens = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.03, 0.04, 14),
      new THREE.MeshBasicMaterial({ color: 0xfef3c7 }),
    );
    flLens.rotation.x = Math.PI / 2 - 0.08;
    flLens.position.set(-0.24, -0.19, -0.66);
    vmFlashGroup.add(flLens);
    vmFlashGroup.visible = false;
    camera.add(vmFlashGroup);

    // 1. Imposter Blade ViewModel (Cuffed Officer Forearm + Brass Ring + Leather Grip)
    const vmKnifeGroup = new THREE.Group();
    const vmHand = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.052, 0.28, 12), vmSleeveMat);
    vmHand.rotation.x = Math.PI / 2 - 0.35;
    vmHand.position.set(0.28, -0.27, -0.4);
    vmKnifeGroup.add(vmHand);
    const vmHandCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.05, 0.045, 12), vmBrassMat);
    vmHandCuff.rotation.x = Math.PI / 2 - 0.35;
    vmHandCuff.position.set(0.28, -0.23, -0.5);
    vmKnifeGroup.add(vmHandCuff);
    const vmGlove = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), vmGloveMat);
    vmGlove.position.set(0.28, -0.22, -0.53);
    vmKnifeGroup.add(vmGlove);

    const vmKnife = createKnifeGroup();
    vmKnife.position.set(0.29, -0.22, -0.56);
    vmKnife.rotation.set(-0.65, -0.2, 0.15);
    vmKnifeGroup.add(vmKnife);
    viewModel.add(vmKnifeGroup);

    // 2. Active Fuel Pouring ViewModel (Hands + Tilting 3D Red Fuel Jerrycan + Flowing Amber Droplets)
    const vmFuelGroup = new THREE.Group();
    const pourRightArm = new THREE.Group();
    pourRightArm.position.set(0.22, -0.18, -0.48);
    const pourSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.054, 0.3, 12), vmSleeveMat);
    pourSleeve.rotation.x = Math.PI / 2 - 0.25;
    pourSleeve.position.set(0.08, -0.06, 0.12);
    pourRightArm.add(pourSleeve);

    const vmFuelCan = createFuelCanGroup();
    vmFuelCan.rotation.set(0.18, -0.35, 0.72);
    pourRightArm.add(vmFuelCan);
    vmFuelGroup.add(pourRightArm);

    // Left hand steadying a brass funnel target
    const leftFunnelArm = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.05, 0.28, 12), vmSleeveMat);
    leftFunnelArm.rotation.set(Math.PI / 2 - 0.2, 0, -0.3);
    leftFunnelArm.position.set(-0.24, -0.28, -0.46);
    vmFuelGroup.add(leftFunnelArm);
    const funnelCup = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.035, 0.13, 14), vmBrassMat);
    funnelCup.position.set(-0.08, -0.26, -0.62);
    vmFuelGroup.add(funnelCup);

    const fuelDroplets: THREE.Mesh[] = [];
    const dropMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
    const dropGeo = new THREE.SphereGeometry(0.016, 8, 8);
    for (let d = 0; d < 12; d++) {
      const drop = new THREE.Mesh(dropGeo, dropMat);
      vmFuelGroup.add(drop);
      fuelDroplets.push(drop);
    }
    vmFuelGroup.visible = false;
    viewModel.add(vmFuelGroup);

    // 3. Calibration / Engineer Brass Wrench ViewModel (helm / radar / valves)
    const vmWrenchGroup = new THREE.Group();
    const wrenchArm = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.05, 0.28, 12), vmSleeveMat);
    wrenchArm.rotation.x = Math.PI / 2 - 0.3;
    wrenchArm.position.set(0.24, -0.25, -0.42);
    vmWrenchGroup.add(wrenchArm);
    const wrenchBar = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.24, 0.018), vmBrassMat);
    wrenchBar.position.set(0.22, -0.15, -0.56);
    wrenchBar.rotation.set(-0.3, 0, 0.25);
    vmWrenchGroup.add(wrenchBar);
    vmWrenchGroup.visible = false;
    viewModel.add(vmWrenchGroup);

    // 4. Wires & Manifest Crimping Pliers + Animated Spark ViewModel
    const vmWiresGroup = new THREE.Group();
    const wireArmL = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.048, 0.26, 12), vmSleeveMat);
    wireArmL.rotation.set(Math.PI / 2 - 0.25, 0, -0.25);
    wireArmL.position.set(-0.2, -0.25, -0.43);
    vmWiresGroup.add(wireArmL);
    const wireArmR = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.048, 0.26, 12), vmSleeveMat);
    wireArmR.rotation.set(Math.PI / 2 - 0.25, 0, 0.25);
    wireArmR.position.set(0.2, -0.25, -0.43);
    vmWiresGroup.add(wireArmR);
    const plierTip = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.024, 0.14, 10), vmBrassMat);
    plierTip.rotation.x = Math.PI / 2 - 0.2;
    plierTip.position.set(0.07, -0.18, -0.56);
    vmWiresGroup.add(plierTip);
    const wireSparks: THREE.Mesh[] = [];
    const sparkMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const sparkGeo = new THREE.SphereGeometry(0.016, 8, 8);
    for (let s = 0; s < 6; s++) {
      const sp = new THREE.Mesh(sparkGeo, sparkMat);
      vmWiresGroup.add(sp);
      wireSparks.push(sp);
    }
    vmWiresGroup.visible = false;
    viewModel.add(vmWiresGroup);

    // 5. Medscan Handheld Biometric Scanner + Oscillating Laser ViewModel
    const vmScannerGroup = new THREE.Group();
    const scanArm = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.05, 0.28, 12), vmSleeveMat);
    scanArm.rotation.x = Math.PI / 2 - 0.25;
    scanArm.position.set(0.22, -0.25, -0.42);
    vmScannerGroup.add(scanArm);
    const scanBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.11, 0.05),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.65 }),
    );
    scanBody.position.set(0.16, -0.17, -0.54);
    vmScannerGroup.add(scanBody);
    const scanLaser = new THREE.Mesh(
      new THREE.PlaneGeometry(0.24, 0.018),
      new THREE.MeshBasicMaterial({ color: 0x10b981, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }),
    );
    scanLaser.position.set(0.02, -0.15, -0.64);
    vmScannerGroup.add(scanLaser);
    vmScannerGroup.visible = false;
    viewModel.add(vmScannerGroup);

    viewModel.visible = false;
    camera.add(viewModel);

    const charRigs = new Map<string, CharacterRig>();
    const petMeshes = new Map<string, { group: THREE.Group; petId: PetId }>();
    const bodyMeshes = new Map<string, THREE.Group>();
    const lobbyRigs = new Map<string, { rig: CharacterRig; pet: THREE.Group | null; lookKey: string }>();
    const lobbyLocalPos = { x: 0, z: 2.8, yaw: 0, pitch: -0.05 };
    let lobbyNetSendAcc = 0;

    // Dedicated anonymous shadow figure for the boarding intro knife reveal (never reveals who killer is!)
    const anonShadowRig = createCharacterModel('', '#06090f', 'assassin', {
      hatId: 'beanie',
      visorId: 'standard',
      showRoleGear: false,
      textures,
    });
    anonShadowRig.nameSprite.visible = false;
    anonShadowRig.group.visible = false;
    const shadowCloakMat = new THREE.MeshStandardMaterial({
      color: 0x070b12,
      roughness: 0.94,
      metalness: 0.04,
    });
    anonShadowRig.group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        let inKnife = false;
        let cur: THREE.Object3D | null = obj;
        while (cur) {
          if (cur === anonShadowRig.knifeGroup) {
            inKnife = true;
            break;
          }
          cur = cur.parent;
        }
        if (!inKnife) {
          (obj as THREE.Mesh).material = shadowCloakMat;
        }
      }
    });
    shipWorld.shipGroup.add(anonShadowRig.group);

    rebuildMapWorldRef.current = (nextMapId: MapId) => {
      for (const rig of charRigs.values()) {
        shipWorld.shipGroup.remove(rig.group);
      }
      charRigs.clear();
      for (const pm of petMeshes.values()) {
        shipWorld.shipGroup.remove(pm.group);
      }
      petMeshes.clear();
      for (const bm of bodyMeshes.values()) {
        shipWorld.shipGroup.remove(bm);
      }
      bodyMeshes.clear();
      shipWorld.shipGroup.remove(anonShadowRig.group);
      shipWorld.dispose();
      shipWorld = buildShipWorld(
        scene,
        textures,
        !isSoftwareGl && settingsRef.current.shadows,
        nextMapId,
        isMobileGpu,
        weatherRef.current,
        timeOfDayRef.current,
      );
      shipWorld.shipGroup.add(anonShadowRig.group);
    };

    const knifeSpot = new THREE.PointLight(0xfef08a, 0, 7, 1.5);
    scene.add(knifeSpot);

    const keys: Record<string, boolean> = {};
    let isPointerLocked = false;
    let isDragging = false;
    let lastMouseX = 0;
    let lastMouseY = 0;
    let stepAccumulator = 0;
    let introElapsed = 0;
    let introPhase2Triggered = false;
    let introStingPlayed = false;
    let introFinished = false;
    let lastNearbyCheck = 0;
    let lastViewportMode: ViewportMode = modeRef.current;

    // Realistic Movement Physics, Sprint Stamina & Tactical Flashlight State
    let physVelX = 0;
    let physVelZ = 0;
    let stamina = 100;
    let sprintExhausted = false;
    let dynamicFovOffset = 0;
    let camStrafeRoll = 0;
    let lastTelemetryPush = 0;
    let flashlightOn = timeOfDayRef.current === 'night' || mapIdRef.current === 'submersible';
    let flashlightUserOverride = false;

    const toggleFlashlight = () => {
      flashlightOn = !flashlightOn;
      flashlightUserOverride = true;
      soundEngine.playFlashlightClick();
      callbacksRef.current.onMovementTelemetry?.(Math.round(stamina), flashlightOn);
    };
    if (toggleFlashlightRef) {
      toggleFlashlightRef.current = toggleFlashlight;
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (document.activeElement && ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) {
        return;
      }
      keys[e.code] = true;

      if (modeRef.current === 'intro_cinematic' && e.code === 'Space') {
        e.preventDefault();
        if (!introFinished) {
          introFinished = true;
          callbacksRef.current.onIntroComplete?.();
        }
        return;
      }

      if (e.code === 'Escape') {
        if (modeRef.current === 'playing' || modeRef.current === 'frozen') {
          e.preventDefault();
          callbacksRef.current.onPauseToggle?.();
        }
        return;
      }

      const kb = settingsRef.current.keybinds || DEFAULT_KEYBINDS;

      if (modeRef.current === 'lobby_room') {
        if (e.code === kb.interact || e.code === 'KeyE') {
          const distWard = Math.hypot(
            lobbyLocalPos.x - lobbyRoomWorld.wardrobeStation.x,
            lobbyLocalPos.z - lobbyRoomWorld.wardrobeStation.z,
          );
          const distMini = Math.hypot(
            lobbyLocalPos.x - lobbyRoomWorld.minigameStation.x,
            lobbyLocalPos.z - lobbyRoomWorld.minigameStation.z,
          );
          const distBell = Math.hypot(
            lobbyLocalPos.x - lobbyRoomWorld.bellStation.x,
            lobbyLocalPos.z - lobbyRoomWorld.bellStation.z,
          );
          const distJuke = Math.hypot(
            lobbyLocalPos.x - lobbyRoomWorld.jukeboxStation.x,
            lobbyLocalPos.z - lobbyRoomWorld.jukeboxStation.z,
          );
          if (distWard < 3.0) callbacksRef.current.onOpenLobbyWardrobe?.();
          else if (distMini < 2.6) callbacksRef.current.onOpenLobbyMiniGame?.();
          else if (distJuke < 2.6) callbacksRef.current.onCycleJukebox?.();
          else if (distBell < 2.4) callbacksRef.current.onLobbyBellRing?.();
        }
        return;
      }

      if (modeRef.current !== 'playing') return;
      if (e.code === kb.interact) callbacksRef.current.onActionKey?.('E');
      else if (e.code === kb.strike) callbacksRef.current.onActionKey?.('F');
      else if (e.code === kb.report) callbacksRef.current.onActionKey?.('R');
      else if (e.code === kb.ability) callbacksRef.current.onActionKey?.('Q');
      else if (e.code === kb.vent) callbacksRef.current.onActionKey?.('V');
      else if (e.code === kb.flashlight || e.code === 'KeyT') toggleFlashlight();
      else if (e.code === kb.sabotage) {
        e.preventDefault();
        callbacksRef.current.onActionKey?.('Tab');
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keys[e.code] = false;
    };

    const onMouseDown = (e: MouseEvent) => {
      if (modeRef.current !== 'playing' && modeRef.current !== 'lobby_room') return;
      if (e.target !== canvas) return;
      isDragging = true;
      lastMouseX = e.clientX;
      lastMouseY = e.clientY;
      if (modeRef.current === 'playing' && !isPointerLocked && canvas.requestPointerLock) {
        try {
          canvas.requestPointerLock();
        } catch {
          // fallback drag-to-look remains active
        }
      }
    };

    const onMouseUp = () => {
      isDragging = false;
    };

    const onMouseMove = (e: MouseEvent) => {
      if (modeRef.current === 'lobby_room') {
        if (!isDragging) return;
        const dx = e.clientX - lastMouseX;
        const dy = e.clientY - lastMouseY;
        lastMouseX = e.clientX;
        lastMouseY = e.clientY;
        const sens = 0.004 * settingsRef.current.mouseSensitivity;
        lobbyLocalPos.yaw -= dx * sens;
        lobbyLocalPos.pitch = THREE.MathUtils.clamp(lobbyLocalPos.pitch - dy * sens, -0.7, 0.7);
        return;
      }
      if (modeRef.current !== 'playing') return;
      const local = playersRef.current.find((p) => p.id === localIdRef.current);
      if (!local) return;

      const sens = 0.0022 * settingsRef.current.mouseSensitivity;
      if (document.pointerLockElement === canvas) {
        local.yaw -= e.movementX * sens;
        local.pitch = THREE.MathUtils.clamp(local.pitch - e.movementY * sens, -1.25, 1.25);
      } else if (isDragging) {
        const dx = e.clientX - lastMouseX;
        const dy = e.clientY - lastMouseY;
        lastMouseX = e.clientX;
        lastMouseY = e.clientY;
        local.yaw -= dx * sens * 1.4;
        local.pitch = THREE.MathUtils.clamp(local.pitch - dy * sens * 1.4, -1.25, 1.25);
      }
    };

    const onPointerLockChangeEvt = () => {
      isPointerLocked = document.pointerLockElement === canvas;
      callbacksRef.current.onPointerLockChange?.(isPointerLocked);
    };

    const onResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
    };
    const onContextRestored = () => {
      applyQuality();
    };
    const clearStuckKeys = () => {
      for (const k of Object.keys(keys)) keys[k] = false;
      isDragging = false;
      if (mobileMoveRef?.current) {
        mobileMoveRef.current.x = 0;
        mobileMoveRef.current.y = 0;
      }
    };
    const onVisibilityChange = () => {
      if (document.hidden) clearStuckKeys();
    };

    let lookTouchId: number | null = null;
    let lastTouchX = 0;
    let lastTouchY = 0;

    const onTouchStart = (e: TouchEvent) => {
      if (modeRef.current !== 'playing' && modeRef.current !== 'lobby_room') return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (lookTouchId === null && t.target === canvas) {
          lookTouchId = t.identifier;
          lastTouchX = t.clientX;
          lastTouchY = t.clientY;
        }
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if ((modeRef.current !== 'playing' && modeRef.current !== 'lobby_room') || lookTouchId === null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === lookTouchId) {
          const dx = t.clientX - lastTouchX;
          const dy = t.clientY - lastTouchY;
          lastTouchX = t.clientX;
          lastTouchY = t.clientY;
          const sens = 0.004 * settingsRef.current.mouseSensitivity;
          if (modeRef.current === 'lobby_room') {
            lobbyLocalPos.yaw -= dx * sens;
            lobbyLocalPos.pitch = THREE.MathUtils.clamp(lobbyLocalPos.pitch - dy * sens, -0.7, 0.7);
          } else {
            const local = playersRef.current.find((p) => p.id === localIdRef.current);
            if (local) {
              local.yaw -= dx * sens;
              local.pitch = THREE.MathUtils.clamp(local.pitch - dy * sens, -1.25, 1.25);
            }
          }
        }
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === lookTouchId) {
          lookTouchId = null;
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('mousemove', onMouseMove);
    canvas.addEventListener('touchstart', onTouchStart, { passive: true });
    canvas.addEventListener('touchmove', onTouchMove, { passive: true });
    canvas.addEventListener('touchend', onTouchEnd);
    canvas.addEventListener('touchcancel', onTouchEnd);
    document.addEventListener('pointerlockchange', onPointerLockChangeEvt);
    window.addEventListener('resize', onResize);
    window.addEventListener('blur', clearStuckKeys);
    document.addEventListener('visibilitychange', onVisibilityChange);
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const _lookTarget = new THREE.Vector3();
    const _camGoal = new THREE.Vector3();
    const _euler = new THREE.Euler(0, 0, 0, 'YXZ');

    const timer = new THREE.Timer();
    let frameId = 0;
    let disposed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const syncEntities = (elapsed: number) => {
      const currentMode = modeRef.current;
      const players = playersRef.current;
      const activeMap = getMapDefinition(mapIdRef.current);

      const activeIds = new Set(players.map((p) => p.id));
      for (const [id, rig] of charRigs.entries()) {
        if (!activeIds.has(id)) {
          shipWorld.shipGroup.remove(rig.group);
          charRigs.delete(id);
        }
      }
      for (const [id, pm] of petMeshes.entries()) {
        if (!activeIds.has(id)) {
          shipWorld.shipGroup.remove(pm.group);
          petMeshes.delete(id);
        }
      }

      for (const p of players) {
        let rig = charRigs.get(p.id);
        if (!rig) {
          rig = createCharacterModel(p.name, p.color, p.role, {
            hatId: p.hatId,
            visorId: p.visorId,
            textures,
          });
          shipWorld.shipGroup.add(rig.group);
          charRigs.set(p.id, rig);
        }

        const wantPet: PetId = p.petId || 'none';
        const existingPet = petMeshes.get(p.id);
        if (existingPet && existingPet.petId !== wantPet) {
          shipWorld.shipGroup.remove(existingPet.group);
          petMeshes.delete(p.id);
        }
        if (wantPet !== 'none' && !petMeshes.has(p.id)) {
          const petObj = createPetModel(wantPet);
          if (petObj) {
            shipWorld.shipGroup.add(petObj);
            petMeshes.set(p.id, { group: petObj, petId: wantPet });
          }
        }

        if (p.disguisedAsId) {
          const target = players.find((o) => o.id === p.disguisedAsId);
          if (target) rig.setColor(target.color, target.name);
        } else {
          rig.setColor(p.color, p.name);
        }

        rig.setShielded(p.shielded);

        const localPlayerTeam = players.find((pl) => pl.id === localIdRef.current)?.team;
        const isCloaked = Boolean(p.cloakedUntil && Date.now() < p.cloakedUntil);
        const hiddenByCloak = isCloaked && localPlayerTeam !== 'imposter';

        if (currentMode === 'intro_cinematic') {
          rig.setSitting(false);
          rig.setKnifeVisible(false);
          rig.nameSprite.visible = false;
          const pm = petMeshes.get(p.id);
          if (pm) pm.group.visible = false;

          const bp = activeMap.boardingPath;
          if (introElapsed < 4.55) {
            rig.group.visible = true;
            // Stagger passengers walking up from Harbor Pier -> Gangplank -> Ship Deck
            const stagger = (p.seatIndex % Math.max(1, players.length)) * 0.14;
            const prog = THREE.MathUtils.clamp((introElapsed / 4.5) * 1.18 - stagger * 0.65, 0, 1);
            const laneOffset = ((p.seatIndex % 2) - 0.5) * 0.72;
            let px = bp.plankX1 - 3.6;
            let py = -0.55;
            let pz = bp.plankZ1 + laneOffset;
            if (prog < 0.25) {
              const s = prog / 0.25;
              px = THREE.MathUtils.lerp(bp.plankX1 - 3.6, bp.plankX1, s);
              py = -0.55;
            } else if (prog < 0.7) {
              const s = (prog - 0.25) / 0.45;
              px = THREE.MathUtils.lerp(bp.plankX1, bp.plankX2, s);
              pz = THREE.MathUtils.lerp(bp.plankZ1 + laneOffset * 0.65, bp.plankZ2 + laneOffset * 0.5, s);
              py = THREE.MathUtils.lerp(-0.55, 0, s);
            } else {
              const s = (prog - 0.7) / 0.3;
              px = THREE.MathUtils.lerp(bp.plankX2, bp.endX + (p.seatIndex % 3) * 0.85, s);
              pz = THREE.MathUtils.lerp(bp.plankZ2 + laneOffset * 0.5, bp.endZ + laneOffset * 1.8, s);
              py = 0;
            }
            rig.group.position.set(px, py, pz);
            rig.group.rotation.y = Math.PI * 0.5;
            rig.animateWalk(3.4, elapsed + p.seatIndex * 0.55);
            rig.group.position.y += py;
          } else {
            rig.group.visible = false;
          }
        } else {
          rig.setSitting(false);
          rig.nameSprite.visible = p.id !== localIdRef.current && p.alive && !hiddenByCloak;
          rig.group.visible = p.alive && !p.inVent && !hiddenByCloak && p.id !== localIdRef.current;
          rig.group.position.x = THREE.MathUtils.lerp(rig.group.position.x, p.x, 0.32);
          rig.group.position.z = THREE.MathUtils.lerp(rig.group.position.z, p.z, 0.32);
          rig.group.rotation.y = p.yaw;
          rig.setKnifeVisible(false);
          rig.animateWalk(p.speed, elapsed);

          const pm = petMeshes.get(p.id);
          if (pm) {
            pm.group.visible = p.alive && !p.inVent && !hiddenByCloak && p.id !== localIdRef.current;
            const sideX = Math.cos(p.yaw) * 0.72;
            const sideZ = -Math.sin(p.yaw) * 0.72;
            const flying = pm.petId === 'parrot' || pm.petId === 'brass_drone' || pm.petId === 'mini_kraken';
            pm.group.position.x = THREE.MathUtils.lerp(pm.group.position.x, p.x + sideX, 0.16);
            pm.group.position.z = THREE.MathUtils.lerp(pm.group.position.z, p.z + sideZ, 0.16);
            pm.group.position.y = flying ? 0.92 + Math.sin(elapsed * 3.1) * 0.08 : Math.abs(Math.sin(elapsed * 4.0)) * (p.speed > 0.2 ? 0.09 : 0.02);
            pm.group.rotation.y = p.yaw;
          }
        }
      }

      // Position anonymous shadowed killer silhouette during Phase 2 of onboarding intro
      if (currentMode === 'intro_cinematic' && introElapsed >= 4.5) {
        const bp = activeMap.boardingPath;
        anonShadowRig.group.visible = true;
        anonShadowRig.group.position.set(bp.plankX2 + 1.85, 0, bp.plankZ2);
        anonShadowRig.group.rotation.y = Math.PI * 0.35;
        anonShadowRig.setSitting(false);
        const bladeShown = introElapsed >= 4.85 && introElapsed < 6.75;
        anonShadowRig.setKnifeVisible(bladeShown);
        if (bladeShown) {
          const pull = Math.min(1, (introElapsed - 4.85) / 0.4);
          anonShadowRig.rightArm.rotation.x = -0.35 - pull * 0.65 + Math.sin((introElapsed - 4.85) * 2.8) * 0.08;
        } else {
          anonShadowRig.rightArm.rotation.x = THREE.MathUtils.lerp(anonShadowRig.rightArm.rotation.x, 0.05, 0.2);
        }
      } else {
        anonShadowRig.group.visible = false;
      }

      const bodyIds = new Set(bodiesRef.current.map((b) => b.id));
      for (const [id, mesh] of bodyMeshes.entries()) {
        if (!bodyIds.has(id)) {
          shipWorld.shipGroup.remove(mesh);
          bodyMeshes.delete(id);
        }
      }
      for (const b of bodiesRef.current) {
        if (!bodyMeshes.has(b.id)) {
          const mesh = createDeadBodyMesh(b.color, b.playerName);
          mesh.position.set(b.x, 0, b.z);
          shipWorld.shipGroup.add(mesh);
          bodyMeshes.set(b.id, mesh);
        }
      }

      const localForTasks = players.find((p) => p.id === localIdRef.current);
      const assignedSet =
        localForTasks?.assignedTaskIds && localForTasks.assignedTaskIds.length > 0
          ? new Set(localForTasks.assignedTaskIds)
          : null;
      const sonarOn = elapsed < sonarRef.current;
      tasksRef.current.forEach((t) => {
        const beacon = shipWorld.taskBeacons.get(t.id);
        if (!beacon) return;
        const isAssigned = !assignedSet || assignedSet.has(t.id);
        beacon.visible = isAssigned || localForTasks?.team === 'imposter';
        const mat = beacon.material as THREE.MeshStandardMaterial;
        if (t.completed) {
          mat.color.setHex(0x10b981);
          mat.emissive.setHex(0x059669);
          beacon.scale.setScalar(0.65);
        } else if (sonarOn) {
          mat.color.setHex(0xfbbf24);
          mat.emissive.setHex(0xd97706);
          beacon.scale.setScalar(1.35 + Math.sin(elapsed * 8) * 0.15);
        } else {
          mat.color.setHex(0x38bdf8);
          mat.emissive.setHex(0x0284c7);
          beacon.scale.setScalar(1.0);
        }
      });
    };

    let lastRenderAt = 0;
    const tick = () => {
      if (disposed) return;

      const capFps = settingsRef.current.fpsCap || 60;
      const minIntervalMs = capFps >= 120 ? 0 : 1000 / Math.max(24, capFps);
      const nowMs = performance.now();
      if (!isSoftwareGl && minIntervalMs > 0 && nowMs - lastRenderAt < minIntervalMs - 1) {
        frameId = requestAnimationFrame(tick);
        return;
      }
      lastRenderAt = nowMs;

      timer.update();
      const dt = Math.min(0.05, timer.getDelta());
      const elapsed = timer.getElapsed();
      const currentMode = modeRef.current;
      const currentMapId = mapIdRef.current;
      const activeMap = getMapDefinition(currentMapId);

      if (currentMode !== lastViewportMode) {
        clearStuckKeys();
        if (currentMode === 'intro_cinematic') {
          introElapsed = 0;
          introPhase2Triggered = false;
          introStingPlayed = false;
          introFinished = false;
        }
        if (currentMode !== 'playing' && document.pointerLockElement === canvas) {
          document.exitPointerLock?.();
        }
        lastViewportMode = currentMode;
      }

      const targetBaseFov = settingsRef.current.fov + dynamicFovOffset;
      if (Math.abs(camera.fov - targetBaseFov) > 0.05) {
        camera.fov = targetBaseFov;
        camera.updateProjectionMatrix();
      }
      renderer.shadowMap.enabled = !isSoftwareGl && settingsRef.current.shadows;

      const inLobby = currentMode === 'lobby_room';
      lobbyRoomWorld.group.visible = inLobby;
      shipWorld.shipGroup.visible = !inLobby;
      hemiLight.visible = !inLobby;
      moonKey.visible = !inLobby;

      if (inLobby) {
        viewModel.visible = false;
        knifeSpot.intensity = 0;
        lobbyRoomWorld.update(elapsed);

        const kb = settingsRef.current.keybinds || DEFAULT_KEYBINDS;
        const joy = mobileMoveRef?.current || { x: 0, y: 0, sprint: false };
        const rawFwd =
          (keys[kb.moveForward] || keys['ArrowUp'] ? 1 : 0) -
          (keys[kb.moveBackward] || keys['ArrowDown'] ? 1 : 0) +
          joy.y;
        const rawStrafe =
          (keys[kb.moveRight] || keys['ArrowRight'] ? 1 : 0) -
          (keys[kb.moveLeft] || keys['ArrowLeft'] ? 1 : 0) +
          joy.x;
        const fwd = THREE.MathUtils.clamp(rawFwd, -1, 1);
        const str = THREE.MathUtils.clamp(rawStrafe, -1, 1);
        const moveMag = Math.min(1, Math.hypot(fwd, str));
        let curSpeed = 0;
        if (moveMag > 0.05) {
          const speed = 3.8 * moveMag;
          const sinY = Math.sin(lobbyLocalPos.yaw);
          const cosY = Math.cos(lobbyLocalPos.yaw);
          let vx = -sinY * fwd + cosY * str;
          let vz = -cosY * fwd - sinY * str;
          const vLen = Math.hypot(vx, vz) || 1;
          vx = (vx / vLen) * speed * dt;
          vz = (vz / vLen) * speed * dt;
          const nextX = THREE.MathUtils.clamp(lobbyLocalPos.x + vx, -lobbyRoomWorld.roomHalfW, lobbyRoomWorld.roomHalfW);
          const nextZ = THREE.MathUtils.clamp(lobbyLocalPos.z + vz, -lobbyRoomWorld.roomHalfD, lobbyRoomWorld.roomHalfD);
          // Smooth slide around central round chart table
          const dxT = nextX - lobbyRoomWorld.tableCenter.x;
          const dzT = nextZ - lobbyRoomWorld.tableCenter.z;
          const dTable = Math.hypot(dxT, dzT);
          if (dTable > 1.85) {
            lobbyLocalPos.x = nextX;
            lobbyLocalPos.z = nextZ;
          } else if (dTable > 0.001) {
            lobbyLocalPos.x = THREE.MathUtils.clamp(
              lobbyRoomWorld.tableCenter.x + (dxT / dTable) * 1.86,
              -lobbyRoomWorld.roomHalfW,
              lobbyRoomWorld.roomHalfW,
            );
            lobbyLocalPos.z = THREE.MathUtils.clamp(
              lobbyRoomWorld.tableCenter.z + (dzT / dTable) * 1.86,
              -lobbyRoomWorld.roomHalfD,
              lobbyRoomWorld.roomHalfD,
            );
          }
          curSpeed = speed;
        }

        // Third-person cozy cabin orbit camera behind player so you see yourself & your pet!
        const camBack = 2.85;
        const camX = THREE.MathUtils.clamp(
          lobbyLocalPos.x + Math.sin(lobbyLocalPos.yaw) * camBack,
          -lobbyRoomWorld.roomHalfW - 0.1,
          lobbyRoomWorld.roomHalfW + 0.1,
        );
        const camZ = THREE.MathUtils.clamp(
          lobbyLocalPos.z + Math.cos(lobbyLocalPos.yaw) * camBack,
          -lobbyRoomWorld.roomHalfD - 0.1,
          lobbyRoomWorld.roomHalfD + 0.1,
        );
        camera.position.set(camX, 2.25 + lobbyLocalPos.pitch * -0.9, camZ);
        camera.lookAt(lobbyLocalPos.x, 1.25, lobbyLocalPos.z);

        lobbyNetSendAcc += dt;
        if (lobbyNetSendAcc > 0.12) {
          lobbyNetSendAcc = 0;
          callbacksRef.current.onLobbyLocalMove?.(lobbyLocalPos.x, lobbyLocalPos.z, lobbyLocalPos.yaw, curSpeed);
        }

        // Render all joined lobby players & pets inside the decorated room
        const lPlayers = lobbyPlayersRef?.current || [];
        const lIds = new Set(lPlayers.map((lp) => lp.id));
        for (const [id, entry] of lobbyRigs.entries()) {
          if (!lIds.has(id)) {
            lobbyRoomWorld.group.remove(entry.rig.group);
            if (entry.pet) lobbyRoomWorld.group.remove(entry.pet);
            lobbyRigs.delete(id);
          }
        }
        lPlayers.forEach((lp, idx) => {
          const petKey: PetId = lp.petId || 'none';
          const lookKey = `${lp.name}|${lp.color}|${lp.hatId}|${lp.visorId}|${petKey}`;
          let entry = lobbyRigs.get(lp.id);
          if (!entry || entry.lookKey !== lookKey) {
            if (entry) {
              lobbyRoomWorld.group.remove(entry.rig.group);
              if (entry.pet) lobbyRoomWorld.group.remove(entry.pet);
            }
            const rig = createCharacterModel(lp.name, lp.color, 'captain', {
              hatId: lp.hatId,
              visorId: lp.visorId,
              showRoleGear: false,
              textures,
            });
            lobbyRoomWorld.group.add(rig.group);
            const pet = createPetModel(petKey);
            if (pet) lobbyRoomWorld.group.add(pet);
            entry = { rig, pet, lookKey };
            lobbyRigs.set(lp.id, entry);
          }

          let tx = Math.cos((idx * Math.PI * 2) / Math.max(1, lPlayers.length)) * 2.9;
          let tz = Math.sin((idx * Math.PI * 2) / Math.max(1, lPlayers.length)) * 2.6;
          let tyaw = -idx * 0.8;
          let tspeed = 0;

          if (lp.id === localIdRef.current) {
            tx = lobbyLocalPos.x;
            tz = lobbyLocalPos.z;
            tyaw = lobbyLocalPos.yaw + Math.PI;
            tspeed = curSpeed;
          } else {
            const remote = lobbyRemotePosRef?.current?.get(lp.id);
            if (remote) {
              tx = THREE.MathUtils.clamp(remote.x, -lobbyRoomWorld.roomHalfW, lobbyRoomWorld.roomHalfW);
              tz = THREE.MathUtils.clamp(remote.z, -lobbyRoomWorld.roomHalfD, lobbyRoomWorld.roomHalfD);
              tyaw = remote.yaw + Math.PI;
              tspeed = remote.speed;
            }
          }

          entry.rig.group.position.x = THREE.MathUtils.lerp(entry.rig.group.position.x, tx, 0.28);
          entry.rig.group.position.z = THREE.MathUtils.lerp(entry.rig.group.position.z, tz, 0.28);
          entry.rig.group.rotation.y = tyaw;
          entry.rig.nameSprite.visible = true;
          entry.rig.animateWalk(tspeed, elapsed);

          if (entry.pet) {
            const flying = petKey === 'parrot' || petKey === 'brass_drone' || petKey === 'mini_kraken';
            entry.pet.position.x = THREE.MathUtils.lerp(entry.pet.position.x, tx + 0.72, 0.16);
            entry.pet.position.z = THREE.MathUtils.lerp(entry.pet.position.z, tz + 0.22, 0.16);
            entry.pet.position.y = flying
              ? 0.96 + Math.sin(elapsed * 3.1 + idx) * 0.08
              : Math.abs(Math.sin(elapsed * 3.8 + idx)) * (tspeed > 0.2 ? 0.08 : 0.02);
            entry.pet.rotation.y = tyaw;
          }
        });

        if (elapsed - lastNearbyCheck > 0.15) {
          lastNearbyCheck = elapsed;
          const distWard = Math.hypot(
            lobbyLocalPos.x - lobbyRoomWorld.wardrobeStation.x,
            lobbyLocalPos.z - lobbyRoomWorld.wardrobeStation.z,
          );
          const distMini = Math.hypot(
            lobbyLocalPos.x - lobbyRoomWorld.minigameStation.x,
            lobbyLocalPos.z - lobbyRoomWorld.minigameStation.z,
          );
          const distBell = Math.hypot(
            lobbyLocalPos.x - lobbyRoomWorld.bellStation.x,
            lobbyLocalPos.z - lobbyRoomWorld.bellStation.z,
          );
          const distJuke = Math.hypot(
            lobbyLocalPos.x - lobbyRoomWorld.jukeboxStation.x,
            lobbyLocalPos.z - lobbyRoomWorld.jukeboxStation.z,
          );
          const prompt: NearbyPrompt | null =
            distWard < 3.0
              ? {
                  kind: 'task',
                  labelEn: '[E] Open Wardrobe (Skins & Pets)',
                  labelUr: '[E] Wardrobe Kholein (Skins & Pets)',
                  targetId: 'lobby_wardrobe',
                }
              : distMini < 2.6
                ? {
                    kind: 'task',
                    labelEn: '[E] Play Cabin Mini-Games (+Coins)',
                    labelUr: '[E] Cabin Mini-Game Khelein (+Coins)',
                    targetId: 'lobby_minigame',
                  }
                : distJuke < 2.6
                  ? {
                      kind: 'task',
                      labelEn: '[E] Switch Jukebox Music Track',
                      labelUr: '[E] Jukebox Music Badlein',
                      targetId: 'lobby_jukebox',
                    }
                  : distBell < 2.4
                    ? {
                        kind: 'bell',
                        labelEn: '[E] Ring Captain Bell',
                        labelUr: '[E] Captain Ghanti Bajayein',
                        targetId: 'lobby_bell',
                      }
                    : null;
          callbacksRef.current.onNearbyChange?.(
            prompt,
            "Captain's Cabin",
            'Captain ka Kamra',
          );
        }
      } else {
        const sab = sabotageRef.current;
        shipWorld.update(
          elapsed,
          sab.active === 'lights',
          sab.active === 'engine' || sab.active === 'hull',
          sab.active === 'kraken',
        );
        syncEntities(elapsed);
      }

      if (currentMode === 'menu_preview') {
        viewModel.visible = false;
        vmFlashGroup.visible = false;
        flashSpot.intensity = 0;
        knifeSpot.intensity = 0;
        const angle = elapsed * 0.14;
        camera.position.set(
          Math.sin(angle) * 34,
          12.5 + Math.sin(elapsed * 0.35) * 1.5,
          -24 + Math.cos(angle) * 26,
        );
        camera.lookAt(0, 2.2, -8);
      } else if (currentMode === 'lobby_room') {
        vmFlashGroup.visible = false;
        flashSpot.intensity = 0;
      } else if (currentMode === 'intro_cinematic') {
        viewModel.visible = false;
        vmFlashGroup.visible = false;
        flashSpot.intensity = 0;
        introElapsed += dt;

        const bp = activeMap.boardingPath;

        if (introElapsed < 4.5) {
          const p = introElapsed / 4.5;
          const midX = (bp.plankX1 + bp.plankX2) * 0.5;
          camera.position.set(
            THREE.MathUtils.lerp(bp.plankX1 - 3.5, bp.plankX2 + 5.5, p),
            4.8 - p * 1.4,
            bp.plankZ1 + 9.2 - p * 2.2,
          );
          camera.lookAt(midX + 1.5, 0.7, bp.plankZ1);
          knifeSpot.intensity = 0;
        } else {
          if (!introPhase2Triggered) {
            introPhase2Triggered = true;
            callbacksRef.current.onIntroPhaseChange?.(2);
          }
          if (introElapsed > 4.95 && !introStingPlayed) {
            introStingPlayed = true;
            soundEngine.playKnifeSting();
          }

          // Dramatic shadowed silhouette close-up focusing strictly on coat hand + hidden blade
          const figX = bp.plankX2 + 1.85;
          const figZ = bp.plankZ2;
          const bladeGlow =
            introElapsed >= 4.85 && introElapsed < 6.75
              ? 12 + Math.sin(elapsed * 9) * 2.5
              : Math.max(0, 4 * (1 - Math.min(1, (introElapsed - 6.75) / 1.0)));

          _camGoal.set(figX + 1.15, 1.08, figZ + 1.45);
          if (introElapsed < 4.65) {
            camera.position.copy(_camGoal);
          } else {
            camera.position.lerp(_camGoal, 0.14);
          }
          _lookTarget.set(figX + 0.18, 0.96, figZ + 0.08);
          camera.lookAt(_lookTarget);

          knifeSpot.position.set(figX + 0.65, 1.15, figZ + 0.55);
          knifeSpot.intensity = bladeGlow;

          if (introElapsed >= 8.8 && !introFinished) {
            introFinished = true;
            callbacksRef.current.onIntroComplete?.();
          }
        }
      } else if (currentMode === 'playing') {
        knifeSpot.intensity = 0;
        callbacksRef.current.onStepGameplay?.(dt);

        const local = playersRef.current.find((p) => p.id === localIdRef.current);
        if (local) {
          const kb = settingsRef.current.keybinds || DEFAULT_KEYBINDS;
          const joy = mobileMoveRef?.current || { x: 0, y: 0, sprint: false };
          const rawForward =
            (keys[kb.moveForward] || keys['ArrowUp'] ? 1 : 0) -
            (keys[kb.moveBackward] || keys['ArrowDown'] ? 1 : 0) +
            joy.y;
          const rawStrafe =
            (keys[kb.moveRight] || keys['ArrowRight'] ? 1 : 0) -
            (keys[kb.moveLeft] || keys['ArrowLeft'] ? 1 : 0) +
            joy.x;
          const forward = THREE.MathUtils.clamp(rawForward, -1, 1);
          const strafe = THREE.MathUtils.clamp(rawStrafe, -1, 1);

          // NaN/finite coordinate recovery guard
          if (!Number.isFinite(local.x) || !Number.isFinite(local.z)) {
            const safeSpawn = activeMap.saloonSpawns[0] || { x: 0, z: 0 };
            local.x = safeSpawn.x;
            local.z = safeSpawn.z;
          }
          if (!Number.isFinite(local.yaw)) local.yaw = 0;
          if (!Number.isFinite(local.pitch)) local.pitch = 0;

          let activeSprint = false;
          if (local.alive && !local.inVent) {
            const wantSprint = Boolean(keys[kb.sprint] || keys['ShiftRight'] || joy.sprint);
            const movingInput = Math.abs(forward) > 0.05 || Math.abs(strafe) > 0.05;

            if (wantSprint && movingInput && !sprintExhausted && stamina > 1) {
              activeSprint = true;
              stamina = Math.max(0, stamina - dt * 21);
              if (stamina <= 0.5) sprintExhausted = true;
            } else {
              stamina = Math.min(100, stamina + dt * (movingInput ? 11 : 18));
              if (sprintExhausted && stamina >= 18) sprintExhausted = false;
            }

            const moveSpeed = (activeSprint ? 6.8 : 4.55) * moveSpeedMultRef.current;
            let targetVx = 0;
            let targetVz = 0;
            if (movingInput) {
              const sinY = Math.sin(local.yaw);
              const cosY = Math.cos(local.yaw);
              const rawVx = -sinY * forward + cosY * strafe;
              const rawVz = -cosY * forward - sinY * strafe;
              const mag = Math.min(1, Math.hypot(forward, strafe));
              const len = Math.hypot(rawVx, rawVz) || 1;
              targetVx = (rawVx / len) * moveSpeed * mag;
              targetVz = (rawVz / len) * moveSpeed * mag;
            }

            // Physical acceleration & surface inertia
            const accelRate = movingInput ? 14.5 : 11.5;
            const lerpT = Math.min(1, dt * accelRate);
            physVelX = THREE.MathUtils.lerp(physVelX, targetVx, lerpT);
            physVelZ = THREE.MathUtils.lerp(physVelZ, targetVz, lerpT);
            const curSpeed = Math.hypot(physVelX, physVelZ);

            if (curSpeed > 0.06) {
              const resolved = resolvePlayerMovement(
                local.x,
                local.z,
                local.x + physVelX * dt,
                local.z + physVelZ * dt,
                0.62,
                currentMapId,
              );
              local.x = Number.isFinite(resolved.x) ? resolved.x : local.x;
              local.z = Number.isFinite(resolved.z) ? resolved.z : local.z;
              local.speed = curSpeed;

              stepAccumulator += dt * (curSpeed / 2.25);
              if (stepAccumulator >= 1) {
                stepAccumulator = 0;
                const room = getRoomAt(local.x, local.z, currentMapId);
                const surfaceKind =
                  currentMapId === 'submersible'
                    ? 'metal'
                    : room?.id === 'engine'
                      ? 'metal'
                      : currentMapId === 'island' && !(room?.indoor ?? false)
                        ? 'sand'
                        : 'wood';
                soundEngine.playFootstep(surfaceKind, activeSprint);
              }
            } else {
              physVelX = 0;
              physVelZ = 0;
              local.speed = 0;
            }
          }

          if (!local.alive) {
            const sinY = Math.sin(local.yaw);
            const cosY = Math.cos(local.yaw);
            let gvx = -sinY * forward + cosY * strafe;
            let gvz = -cosY * forward - sinY * strafe;
            const gLen = Math.hypot(gvx, gvz);
            const gMag = Math.min(1, Math.hypot(forward, strafe));
            if (gLen > 0.001 && gMag > 0.05) {
              gvx = (gvx / gLen) * 7 * gMag * dt;
              gvz = (gvz / gLen) * 7 * gMag * dt;
              local.x = THREE.MathUtils.clamp(
                local.x + gvx,
                activeMap.boundsClamp.xMin,
                activeMap.boundsClamp.xMax,
              );
              local.z = THREE.MathUtils.clamp(
                local.z + gvz,
                activeMap.boundsClamp.zMin,
                activeMap.boundsClamp.zMax,
              );
            }
          }

          // Dynamic Sprint FOV, Two-Beat Realistic Stride Bob & Subtle Camera Lean
          dynamicFovOffset = THREE.MathUtils.lerp(
            dynamicFovOffset,
            activeSprint && local.speed > 5.0 ? 4.2 : 0,
            Math.min(1, dt * 8),
          );
          camStrafeRoll = THREE.MathUtils.lerp(
            camStrafeRoll,
            local.alive && !local.inVent ? -strafe * 0.017 : 0,
            Math.min(1, dt * 10),
          );

          const cadenceFreq = activeSprint ? 12.6 : 9.4;
          const bobMag = THREE.MathUtils.clamp(local.speed / 5.5, 0, 1);
          const bobOffset =
            settingsRef.current.headBob && local.speed > 0.25 && local.alive
              ? Math.sin(elapsed * cadenceFreq) * 0.048 * bobMag
              : Math.sin(elapsed * 1.9) * 0.008;
          const bobSwayX =
            settingsRef.current.headBob && local.speed > 0.25 && local.alive
              ? Math.cos(elapsed * cadenceFreq * 0.5) * 0.018 * bobMag
              : 0;
          const eyeHeight = local.inVent ? 0.55 : local.alive ? 1.62 + bobOffset : 2.1;

          const swellRoll =
            currentMapId === 'submersible' || currentMapId === 'island'
              ? 0
              : Math.sin(elapsed * 0.72) * 0.008;
          camera.position.set(
            local.x + Math.cos(local.yaw) * bobSwayX,
            eyeHeight,
            local.z - Math.sin(local.yaw) * bobSwayX,
          );
          _euler.set(local.pitch, local.yaw, swellRoll + camStrafeRoll, 'YXZ');
          camera.quaternion.setFromEuler(_euler);

          // Automatic Flashlight activation during blackouts if player hasn't manually toggled
          if (sabotageRef.current.active === 'lights' && !flashlightUserOverride) {
            flashlightOn = true;
          }

          const taskMode = activeTaskTypeRef.current;
          vmSleeveMat.color.set(local.color);

          const showTorch =
            flashlightOn &&
            local.alive &&
            !local.inVent &&
            taskMode !== 'wires' &&
            taskMode !== 'manifest' &&
            taskMode !== 'fuel';
          vmFlashGroup.visible = showTorch;
          flashSpot.intensity = flashlightOn && local.alive && !local.inVent ? 18 : 0;
          if (showTorch) {
            vmFlashGroup.position.set(
              bobSwayX * 0.4,
              Math.sin(elapsed * 2.5) * 0.007 + (local.speed > 0.3 ? Math.sin(elapsed * cadenceFreq) * 0.012 : 0),
              0,
            );
          }

          if (elapsed - lastTelemetryPush > 0.12) {
            lastTelemetryPush = elapsed;
            callbacksRef.current.onMovementTelemetry?.(Math.round(stamina), flashlightOn);
          }

          const showFuelAnim = local.alive && !local.inVent && taskMode === 'fuel';
          const showWiresAnim =
            local.alive && !local.inVent && (taskMode === 'wires' || taskMode === 'manifest');
          const showScanAnim = local.alive && !local.inVent && taskMode === 'medscan';
          const showWrenchAnim =
            local.alive &&
            !local.inVent &&
            taskMode !== null &&
            taskMode !== 'fuel' &&
            taskMode !== 'wires' &&
            taskMode !== 'manifest' &&
            taskMode !== 'medscan';
          const showKnifeAnim =
            local.alive && !local.inVent && taskMode === null && local.team === 'imposter';

          viewModel.visible =
            showFuelAnim || showWiresAnim || showScanAnim || showWrenchAnim || showKnifeAnim;
          vmFuelGroup.visible = showFuelAnim;
          vmWiresGroup.visible = showWiresAnim;
          vmScannerGroup.visible = showScanAnim;
          vmWrenchGroup.visible = showWrenchAnim;
          vmKnifeGroup.visible = showKnifeAnim;

          if (showFuelAnim) {
            pourRightArm.rotation.z = 0.18 + Math.sin(elapsed * 3.5) * 0.06;
            pourRightArm.position.y = -0.15 + Math.sin(elapsed * 3.5) * 0.015;
            fuelDroplets.forEach((drop, idx) => {
              const t = (elapsed * 2.2 + idx / fuelDroplets.length) % 1;
              drop.position.set(
                THREE.MathUtils.lerp(0.05, -0.08, t),
                THREE.MathUtils.lerp(-0.04, -0.25, t * t),
                THREE.MathUtils.lerp(-0.56, -0.62, t),
              );
            });
            viewModel.position.set(0, 0, 0);
            viewModel.rotation.x = 0;
          } else if (showWiresAnim) {
            plierTip.rotation.z = Math.sin(elapsed * 8) * 0.18;
            wireSparks.forEach((sp, idx) => {
              const a = elapsed * 10 + idx * 1.1;
              const r = 0.03 + ((elapsed * 3 + idx * 0.25) % 0.08);
              sp.position.set(
                Math.cos(a) * r * 0.8,
                -0.16 + Math.sin(a * 1.3) * r * 0.7,
                -0.62 + Math.cos(a * 0.7) * 0.02,
              );
            });
            viewModel.position.set(0, 0, 0);
            viewModel.rotation.x = 0;
          } else if (showScanAnim) {
            scanLaser.position.y = -0.15 + Math.sin(elapsed * 5.2) * 0.08;
            scanBody.rotation.z = Math.sin(elapsed * 2.2) * 0.06;
            viewModel.position.set(0, 0, 0);
            viewModel.rotation.x = 0;
          } else if (showWrenchAnim) {
            wrenchBar.rotation.z = 0.25 + Math.sin(elapsed * 6.0) * 0.45;
            viewModel.position.set(0, 0, 0);
            viewModel.rotation.x = 0;
          } else if (knifeSwingTimeRef.current > 0) {
            knifeSwingTimeRef.current = Math.max(0, knifeSwingTimeRef.current - dt);
            const swing = Math.sin((knifeSwingTimeRef.current / 0.35) * Math.PI);
            viewModel.position.set(0, 0, -swing * 0.28);
            viewModel.rotation.x = -swing * 0.7;
          } else {
            viewModel.position.set(0, Math.sin(elapsed * 2.5) * 0.008, 0);
            viewModel.rotation.x = 0;
          }

          if (elapsed - lastNearbyCheck > 0.1) {
            lastNearbyCheck = elapsed;
            const kbPrompt = settingsRef.current.keybinds || DEFAULT_KEYBINDS;
            const kUse = formatKeyCode(kbPrompt.interact);
            const kRep = formatKeyCode(kbPrompt.report);
            const kKill = formatKeyCode(kbPrompt.strike);
            const kVent = formatKeyCode(kbPrompt.vent);
            const room = getRoomAt(local.x, local.z, currentMapId);
            let prompt: NearbyPrompt | null = null;

            const nearBody = bodiesRef.current.find(
              (b) => !b.reported && Math.hypot(b.x - local.x, b.z - local.z) < 3.2,
            );
            if (nearBody && local.alive) {
              prompt = {
                kind: 'body',
                labelEn: `[${kRep}] Report ${nearBody.playerName}'s Body`,
                labelUr: `[${kRep}] ${nearBody.playerName} ki Laash Report Karein`,
                targetId: nearBody.id,
              };
            }

            if (!prompt && local.alive && local.team === 'imposter' && local.killCooldown <= 0) {
              const target = playersRef.current.find(
                (p) =>
                  p.alive &&
                  !p.shielded &&
                  p.team === 'crewmate' &&
                  Math.hypot(p.x - local.x, p.z - local.z) < 2.6,
              );
              if (target) {
                prompt = {
                  kind: 'kill',
                  labelEn: `[${kKill}] Eliminate ${target.name}`,
                  labelUr: `[${kKill}] ${target.name} ko Khatam Karein`,
                  targetId: target.id,
                };
              }
            }

            const sab = sabotageRef.current;
            if (!prompt && local.alive && sab.active !== 'none') {
              const fix = sab.fixPoints.find(
                (fp) => !fp.fixed && Math.hypot(fp.x - local.x, fp.z - local.z) < 2.8,
              );
              if (fix) {
                prompt = {
                  kind: 'fix',
                  labelEn: `[${kUse}] Repair Ship Sabotage`,
                  labelUr: `[${kUse}] Jahaz ki Kharabi Theek Karein`,
                  targetId: fix.id,
                };
              }
            }

            if (
              !prompt &&
              local.alive &&
              Math.hypot(
                local.x - activeMap.emergencyBellPos.x,
                local.z - activeMap.emergencyBellPos.z,
              ) < activeMap.emergencyBellPos.radius
            ) {
              prompt = {
                kind: 'bell',
                labelEn: `[${kUse}] Ring Emergency Ship Bell`,
                labelUr: `[${kUse}] Emergency Ghanti Bajayein`,
                targetId: 'bell',
              };
            }

            if (!prompt && local.alive && local.team === 'crewmate') {
              const myAssigned =
                local.assignedTaskIds && local.assignedTaskIds.length > 0
                  ? new Set(local.assignedTaskIds)
                  : null;
              const task = tasksRef.current.find(
                (t) =>
                  !t.completed &&
                  (!myAssigned || myAssigned.has(t.id)) &&
                  Math.hypot(t.x - local.x, t.z - local.z) < 2.5,
              );
              if (task) {
                prompt = {
                  kind: 'task',
                  labelEn: `[${kUse}] ${task.labelEn}`,
                  labelUr: `[${kUse}] ${task.labelUr}`,
                  targetId: task.id,
                };
              }
            }

            if (!prompt && local.alive && local.team === 'imposter') {
              const vent = activeMap.vents.find(
                (v) => Math.hypot(v.x - local.x, v.z - local.z) < 2.1,
              );
              if (vent) {
                prompt = {
                  kind: 'vent',
                  labelEn: `[${kVent}] Hop Through Ship Vent`,
                  labelUr: `[${kVent}] Khufiya Vent Istemal Karein`,
                  targetId: vent.id,
                };
              }
            }

            callbacksRef.current.onNearbyChange?.(
              prompt,
              room?.nameEn || 'Outer Deck',
              room?.nameUr || 'Khula Deck',
            );
          }
        }
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('mousemove', onMouseMove);
      canvas.removeEventListener('touchstart', onTouchStart);
      canvas.removeEventListener('touchmove', onTouchMove);
      canvas.removeEventListener('touchend', onTouchEnd);
      canvas.removeEventListener('touchcancel', onTouchEnd);
      document.removeEventListener('pointerlockchange', onPointerLockChangeEvt);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('blur', clearStuckKeys);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      if (document.pointerLockElement === canvas) {
        document.exitPointerLock?.();
      }
      timer.dispose();
      lobbyRoomWorld.dispose();
      shipWorld.dispose();
      textures.disposeAll();
      renderer.dispose();
      if (canvas.parentElement === container) {
        container.removeChild(canvas);
      }
    };
  }, []);

  return <div ref={mountRef} className="w-full h-full select-none" />;
};
