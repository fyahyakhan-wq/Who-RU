import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type {
  DeadBody,
  GameSettings,
  PlayerState,
  SabotageState,
  ShipTask,
} from '../types/game';
import { createShipTextures } from '../engine/textures';
import { buildShipWorld, type ShipWorldHandles } from '../engine/shipBuilder';
import {
  createCharacterModel,
  createDeadBodyMesh,
  createKnifeGroup,
  type CharacterRig,
} from '../engine/characterBuilder';
import {
  BANQUET_SEATS,
  EMERGENCY_BELL_POS,
  SHIP_VENTS,
  getRoomAt,
  resolvePlayerMovement,
} from '../engine/shipLayout';
import { soundEngine } from '../engine/audio';

export type ViewportMode = 'menu_preview' | 'intro_cinematic' | 'playing' | 'frozen';

export interface NearbyPrompt {
  kind: 'task' | 'bell' | 'body' | 'kill' | 'vent' | 'fix';
  labelEn: string;
  labelUr: string;
  targetId: string;
}

export interface ShipViewportProps {
  mode: ViewportMode;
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
  onPointerLockChange?: (locked: boolean) => void;
  triggerKnifeSwingRef?: React.MutableRefObject<(() => void) | null>;
  mobileMoveRef?: React.MutableRefObject<{ x: number; y: number; sprint: boolean }>;
}

export const ShipViewport: React.FC<ShipViewportProps> = ({
  mode,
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
  onPointerLockChange,
  triggerKnifeSwingRef,
  mobileMoveRef,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);

  // Store reactive props in refs so WebGLRenderer is never torn down on state changes
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const localIdRef = useRef(localPlayerId);
  localIdRef.current = localPlayerId;
  const sonarRef = useRef(sonarActiveUntil);
  sonarRef.current = sonarActiveUntil;
  const killerSeatRef = useRef(cinematicKillerSeatIndex);
  killerSeatRef.current = cinematicKillerSeatIndex;

  const callbacksRef = useRef({
    onIntroPhaseChange,
    onIntroComplete,
    onStepGameplay,
    onNearbyChange,
    onActionKey,
    onPointerLockChange,
  });
  callbacksRef.current = {
    onIntroPhaseChange,
    onIntroComplete,
    onStepGameplay,
    onNearbyChange,
    onActionKey,
    onPointerLockChange,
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
    const container = mountRef.current;
    if (!container) return;

    // Software WebGL Guard
    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = !isSoftwareGl && settingsRef.current.shadows;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const applyQuality = () => {
      const q = settingsRef.current.graphicsQuality;
      const maxDpr = q === 'high' ? 2 : q === 'medium' ? 1.35 : 0.9;
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, maxDpr));
      renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    };
    applyQuality();

    const canvas = renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    container.appendChild(canvas);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x050a14);
    scene.fog = new THREE.FogExp2(0x050a14, 0.011);

    const camera = new THREE.PerspectiveCamera(
      settingsRef.current.fov,
      (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
      0.1,
      400,
    );
    scene.add(camera);

    // Studio Environment Reflection (PMREM)
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Warm/Cool Nautical Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0x8bb8e8, 0x2a1b12, 0.72);
    scene.add(hemiLight);

    const moonKey = new THREE.DirectionalLight(0xcbe2ff, 1.35);
    moonKey.position.set(-28, 42, -45);
    moonKey.castShadow = !isSoftwareGl && settingsRef.current.shadows;
    moonKey.shadow.mapSize.set(1024, 1024);
    moonKey.shadow.camera.near = 5;
    moonKey.shadow.camera.far = 140;
    moonKey.shadow.camera.left = -45;
    moonKey.shadow.camera.right = 45;
    moonKey.shadow.camera.top = 45;
    moonKey.shadow.camera.bottom = -45;
    moonKey.shadow.bias = -0.0005;
    moonKey.shadow.normalBias = 0.02;
    scene.add(moonKey);

    const textures = createShipTextures(renderer.capabilities.getMaxAnisotropy());
    const shipWorld: ShipWorldHandles = buildShipWorld(
      scene,
      textures,
      !isSoftwareGl && settingsRef.current.shadows,
    );

    // First-person Viewmodel (Right hand + Optional Gleaming Knife)
    const viewModel = new THREE.Group();
    const vmHand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.052, 0.3, 10),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 }),
    );
    vmHand.rotation.x = Math.PI / 2 - 0.35;
    vmHand.position.set(0.28, -0.26, -0.42);
    viewModel.add(vmHand);

    const vmKnife = createKnifeGroup();
    vmKnife.position.set(0.29, -0.22, -0.56);
    vmKnife.rotation.set(-0.65, -0.2, 0.15);
    viewModel.add(vmKnife);
    viewModel.visible = false;
    camera.add(viewModel);

    // Character Rigs & Dead Body Meshes Maps
    const charRigs = new Map<string, CharacterRig>();
    const bodyMeshes = new Map<string, THREE.Group>();

    // Cinematic helper light for dramatic knife reveal
    const knifeSpot = new THREE.PointLight(0xfef08a, 0, 7, 1.5);
    scene.add(knifeSpot);

    // First-Person Controls State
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

      if (modeRef.current !== 'playing') return;
      if (e.code === 'KeyE') callbacksRef.current.onActionKey?.('E');
      else if (e.code === 'KeyF') callbacksRef.current.onActionKey?.('F');
      else if (e.code === 'KeyR') callbacksRef.current.onActionKey?.('R');
      else if (e.code === 'KeyQ') callbacksRef.current.onActionKey?.('Q');
      else if (e.code === 'KeyV') callbacksRef.current.onActionKey?.('V');
      else if (e.code === 'Tab') {
        e.preventDefault();
        callbacksRef.current.onActionKey?.('Tab');
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keys[e.code] = false;
    };

    const onMouseDown = (e: MouseEvent) => {
      if (modeRef.current !== 'playing') return;
      if (e.target !== canvas) return;
      isDragging = true;
      lastMouseX = e.clientX;
      lastMouseY = e.clientY;
      if (!isPointerLocked && canvas.requestPointerLock) {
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

    let lookTouchId: number | null = null;
    let lastTouchX = 0;
    let lastTouchY = 0;

    const onTouchStart = (e: TouchEvent) => {
      if (modeRef.current !== 'playing') return;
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
      if (modeRef.current !== 'playing' || lookTouchId === null) return;
      const local = playersRef.current.find((p) => p.id === localIdRef.current);
      if (!local) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === lookTouchId) {
          const dx = t.clientX - lastTouchX;
          const dy = t.clientY - lastTouchY;
          lastTouchX = t.clientX;
          lastTouchY = t.clientY;
          const sens = 0.004 * settingsRef.current.mouseSensitivity;
          local.yaw -= dx * sens;
          local.pitch = THREE.MathUtils.clamp(local.pitch - dy * sens, -1.25, 1.25);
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
    canvas.addEventListener('webglcontextlost', onContextLost);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Reusable math vectors (zero GC in loop)
    const _lookTarget = new THREE.Vector3();
    const _camGoal = new THREE.Vector3();
    const _euler = new THREE.Euler(0, 0, 0, 'YXZ');

    const clock = new THREE.Clock();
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

      // Sync Character Rigs
      const activeIds = new Set(players.map((p) => p.id));
      for (const [id, rig] of charRigs.entries()) {
        if (!activeIds.has(id)) {
          shipWorld.shipGroup.remove(rig.group);
          charRigs.delete(id);
        }
      }

      for (const p of players) {
        let rig = charRigs.get(p.id);
        if (!rig) {
          rig = createCharacterModel(p.name, p.color, p.role);
          shipWorld.shipGroup.add(rig.group);
          charRigs.set(p.id, rig);
        }

        // Disguise handling (Deceiver role)
        if (p.disguisedAsId) {
          const target = players.find((o) => o.id === p.disguisedAsId);
          if (target) rig.setColor(target.color, target.name);
        } else {
          rig.setColor(p.color, p.name);
        }

        rig.setShielded(p.shielded);

        if (currentMode === 'intro_cinematic') {
          rig.group.visible = true;
          const seat = BANQUET_SEATS[p.seatIndex % BANQUET_SEATS.length];
          rig.group.position.set(seat.x, 0, seat.z);
          rig.group.rotation.y = seat.yaw;
          rig.setSitting(true);
          rig.setKnifeVisible(p.seatIndex === killerSeatRef.current);
          rig.nameSprite.visible = false;
        } else {
          rig.setSitting(false);
          rig.nameSprite.visible = p.id !== localIdRef.current && p.alive;
          rig.group.visible = p.alive && !p.inVent && p.id !== localIdRef.current;
          rig.group.position.x = THREE.MathUtils.lerp(rig.group.position.x, p.x, 0.32);
          rig.group.position.z = THREE.MathUtils.lerp(rig.group.position.z, p.z, 0.32);
          rig.group.rotation.y = p.yaw;
          rig.setKnifeVisible(false);
          rig.animateWalk(p.speed, elapsed);
        }
      }

      // Sync Dead Bodies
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

      // Sync Task Beacons + Sonar Pulse highlight
      const sonarOn = elapsed < sonarRef.current;
      tasksRef.current.forEach((t) => {
        const beacon = shipWorld.taskBeacons.get(t.id);
        if (!beacon) return;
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

    const tick = () => {
      if (disposed) return;

      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.getElapsedTime();
      const currentMode = modeRef.current;

      // Reset intro timer when entering intro_cinematic
      if (currentMode !== lastViewportMode) {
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

      // Update FOV / Shadows if changed in Options
      if (camera.fov !== settingsRef.current.fov) {
        camera.fov = settingsRef.current.fov;
        camera.updateProjectionMatrix();
      }
      renderer.shadowMap.enabled = !isSoftwareGl && settingsRef.current.shadows;

      const sab = sabotageRef.current;
      shipWorld.update(
        elapsed,
        sab.active === 'lights',
        sab.active === 'engine' || sab.active === 'hull',
      );

      syncEntities(elapsed);

      if (currentMode === 'menu_preview') {
        viewModel.visible = false;
        knifeSpot.intensity = 0;
        // Dramatic sweeping camera outside & over the ship bow and moonlit sea
        const angle = elapsed * 0.14;
        camera.position.set(
          Math.sin(angle) * 34,
          12.5 + Math.sin(elapsed * 0.35) * 1.5,
          -24 + Math.cos(angle) * 26,
        );
        camera.lookAt(0, 2.2, -8);
      } else if (currentMode === 'intro_cinematic') {
        viewModel.visible = false;
        introElapsed += dt;

        const killerSeat = BANQUET_SEATS[killerSeatRef.current % BANQUET_SEATS.length];
        const dirX = Math.sin(killerSeat.yaw);
        const dirZ = Math.cos(killerSeat.yaw);

        if (introElapsed < 4.2) {
          // Orbit around the 10 passengers seated at the mahogany banquet table
          const p = introElapsed / 4.2;
          const sweep = -Math.PI * 0.8 + p * Math.PI * 1.25;
          camera.position.set(
            Math.sin(sweep) * 7.8,
            3.35 - p * 0.9,
            Math.cos(sweep) * 9.5,
          );
          camera.lookAt(0, 1.15, 0);
          knifeSpot.intensity = 0;
        } else {
          if (!introPhase2Triggered) {
            introPhase2Triggered = true;
            callbacksRef.current.onIntroPhaseChange?.(2);
          }
          if (introElapsed > 5.0 && !introStingPlayed) {
            introStingPlayed = true;
            soundEngine.playKnifeSting();
          }

          // Zoom onto the killer's hand gripping the steel knife (chako)
          const t = Math.min(1, (introElapsed - 4.2) / 3.2);
          const handX = killerSeat.x + dirX * 0.45 - dirZ * 0.32;
          const handZ = killerSeat.z + dirZ * 0.45 + dirX * 0.32;
          _camGoal.set(
            handX + dirZ * 1.45 + dirX * 0.6,
            1.45 - t * 0.32,
            handZ - dirX * 1.45 + dirZ * 0.6,
          );
          camera.position.lerp(_camGoal, 0.08);
          _lookTarget.set(handX, 0.82, handZ);
          camera.lookAt(_lookTarget);

          knifeSpot.position.set(handX + dirX * 0.4, 1.5, handZ + dirZ * 0.4);
          knifeSpot.intensity = 10 + Math.sin(elapsed * 10) * 2.5;

          if (introElapsed >= 8.4 && !introFinished) {
            introFinished = true;
            callbacksRef.current.onIntroComplete?.();
          }
        }
      } else if (currentMode === 'playing') {
        knifeSpot.intensity = 0;
        callbacksRef.current.onStepGameplay?.(dt);

        const local = playersRef.current.find((p) => p.id === localIdRef.current);
        if (local) {
          // Local First-Person Movement (Keyboard + Mobile Touch Joystick)
          const joy = mobileMoveRef?.current || { x: 0, y: 0, sprint: false };
          const rawForward =
            (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0) -
            (keys['KeyS'] || keys['ArrowDown'] ? 1 : 0) +
            joy.y;
          const rawStrafe =
            (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0) -
            (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0) +
            joy.x;
          const forward = THREE.MathUtils.clamp(rawForward, -1, 1);
          const strafe = THREE.MathUtils.clamp(rawStrafe, -1, 1);

          if (local.alive && !local.inVent) {
            const sprinting = keys['ShiftLeft'] || keys['ShiftRight'] || joy.sprint;
            const moveSpeed = sprinting ? 6.6 : 4.6;

            if (Math.abs(forward) > 0.05 || Math.abs(strafe) > 0.05) {
              const sinY = Math.sin(local.yaw);
              const cosY = Math.cos(local.yaw);
              let vx = -sinY * forward + cosY * strafe;
              let vz = -cosY * forward - sinY * strafe;
              const mag = Math.min(1, Math.hypot(forward, strafe));
              const len = Math.hypot(vx, vz) || 1;
              vx = (vx / len) * moveSpeed * mag * dt;
              vz = (vz / len) * moveSpeed * mag * dt;

              // Sub-stepped circle-vs-AABB wall & furniture collision solver
              const resolved = resolvePlayerMovement(local.x, local.z, local.x + vx, local.z + vz, 0.62);
              local.x = resolved.x;
              local.z = resolved.z;
              local.speed = moveSpeed * mag;

              stepAccumulator += dt * (sprinting ? 2.8 : 2.0);
              if (stepAccumulator >= 1) {
                stepAccumulator = 0;
                const room = getRoomAt(local.x, local.z);
                soundEngine.playFootstep(room?.indoor ?? true);
              }
            } else {
              local.speed = 0;
            }
          }

          // Ghost free-camera bounded to ship perimeter if eliminated
          if (!local.alive) {
            const sinY = Math.sin(local.yaw);
            const cosY = Math.cos(local.yaw);
            local.x = THREE.MathUtils.clamp(local.x + (-sinY * forward + cosY * strafe) * 7 * dt, -24.2, 24.2);
            local.z = THREE.MathUtils.clamp(local.z + (-cosY * forward - sinY * strafe) * 7 * dt, -40.5, 34.2);
          }

          // Camera Placement & Head Bobbing
          const bobOffset =
            settingsRef.current.headBob && local.speed > 0.2 && local.alive
              ? Math.sin(elapsed * 11) * 0.045
              : 0;
          const eyeHeight = local.inVent ? 0.55 : local.alive ? 1.62 + bobOffset : 2.1;

          camera.position.set(local.x, eyeHeight, local.z);
          _euler.set(local.pitch, local.yaw, 0, 'YXZ');
          camera.quaternion.setFromEuler(_euler);

          // First-person Viewmodel
          viewModel.visible = local.alive && !local.inVent;
          vmKnife.visible = local.team === 'imposter';
          if (knifeSwingTimeRef.current > 0) {
            knifeSwingTimeRef.current = Math.max(0, knifeSwingTimeRef.current - dt);
            const swing = Math.sin((knifeSwingTimeRef.current / 0.35) * Math.PI);
            viewModel.position.set(0, 0, -swing * 0.28);
            viewModel.rotation.x = -swing * 0.7;
          } else {
            viewModel.position.set(0, Math.sin(elapsed * 2.5) * 0.008, 0);
            viewModel.rotation.x = 0;
          }

          // Throttled Nearby Interaction Check (10Hz)
          if (elapsed - lastNearbyCheck > 0.1) {
            lastNearbyCheck = elapsed;
            const room = getRoomAt(local.x, local.z);
            let prompt: NearbyPrompt | null = null;

            // Priority 1: Report Dead Body
            const nearBody = bodiesRef.current.find(
              (b) => !b.reported && Math.hypot(b.x - local.x, b.z - local.z) < 3.2,
            );
            if (nearBody && local.alive) {
              prompt = {
                kind: 'body',
                labelEn: `[R] Report ${nearBody.playerName}'s Body`,
                labelUr: `[R] ${nearBody.playerName} ki Laash Report Karein`,
                targetId: nearBody.id,
              };
            }

            // Priority 2: Imposter Kill Target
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
                  labelEn: `[F] Eliminate ${target.name}`,
                  labelUr: `[F] ${target.name} ko Khatam Karein`,
                  targetId: target.id,
                };
              }
            }

            // Priority 3: Fix Active Sabotage
            if (!prompt && local.alive && sab.active !== 'none') {
              const fix = sab.fixPoints.find(
                (fp) => !fp.fixed && Math.hypot(fp.x - local.x, fp.z - local.z) < 2.8,
              );
              if (fix) {
                prompt = {
                  kind: 'fix',
                  labelEn: `[E] Repair Ship Sabotage`,
                  labelUr: `[E] Jahaz ki Kharabi Theek Karein`,
                  targetId: fix.id,
                };
              }
            }

            // Priority 4: Emergency Bell
            if (
              !prompt &&
              local.alive &&
              Math.hypot(local.x - EMERGENCY_BELL_POS.x, local.z - EMERGENCY_BELL_POS.z) <
                EMERGENCY_BELL_POS.radius
            ) {
              prompt = {
                kind: 'bell',
                labelEn: '[E] Ring Emergency Ship Bell',
                labelUr: '[E] Emergency Ghanti Bajayein',
                targetId: 'bell',
              };
            }

            // Priority 5: Task Terminal
            if (!prompt && local.alive && local.team === 'crewmate') {
              const task = tasksRef.current.find(
                (t) => !t.completed && Math.hypot(t.x - local.x, t.z - local.z) < 2.5,
              );
              if (task) {
                prompt = {
                  kind: 'task',
                  labelEn: `[E] ${task.labelEn}`,
                  labelUr: `[E] ${task.labelUr}`,
                  targetId: task.id,
                };
              }
            }

            // Priority 6: Imposter Vent
            if (!prompt && local.alive && local.team === 'imposter') {
              const vent = SHIP_VENTS.find((v) => Math.hypot(v.x - local.x, v.z - local.z) < 2.1);
              if (vent) {
                prompt = {
                  kind: 'vent',
                  labelEn: '[V] Hop Through Ship Vent',
                  labelUr: '[V] Khufiya Vent Istemal Karein',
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
      canvas.removeEventListener('webglcontextlost', onContextLost);
      if (document.pointerLockElement === canvas) {
        document.exitPointerLock?.();
      }
      renderer.dispose();
      if (canvas.parentElement === container) {
        container.removeChild(canvas);
      }
    };
  }, []);

  return <div ref={mountRef} className="w-full h-full select-none" />;
};
