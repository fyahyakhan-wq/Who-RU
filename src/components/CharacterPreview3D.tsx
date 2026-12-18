import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { HatId, PetId, VisorId } from '../types/game';
import { createCharacterModel, createPetModel, type CharacterRig } from '../engine/characterBuilder';

interface CharacterPreview3DProps {
  playerName: string;
  skinColor: string;
  hatId: HatId;
  visorId: VisorId;
  petId?: PetId;
  hintText?: string;
}

export const CharacterPreview3D: React.FC<CharacterPreview3DProps> = ({
  playerName,
  skinColor,
  hatId,
  visorId,
  petId = 'none',
  hintText,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const rigSlotRef = useRef<{
    stage: THREE.Group;
    currentRig: CharacterRig | null;
    currentPet: THREE.Group | null;
    currentPetId: PetId;
    updateModel: (name: string, color: string, hat: HatId, visor: VisorId, pet: PetId) => void;
  } | null>(null);

  const propsRef = useRef({ playerName, skinColor, hatId, visorId, petId });
  propsRef.current = { playerName, skinColor, hatId, visorId, petId };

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

    const isMobile =
      Boolean(window.matchMedia?.('(pointer: coarse)').matches) ||
      /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);

    const w = container.clientWidth || 440;
    const h = container.clientHeight || 256;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl && !isMobile,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.24;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, isMobile ? 1.4 : 2));
    renderer.setSize(w, h);

    const canvas = renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    container.appendChild(canvas);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x070d18);

    const camera = new THREE.PerspectiveCamera(34, w / h, 0.1, 30);
    camera.position.set(0, 1.32, 3.85);
    camera.lookAt(0, 1.04, 0);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x162436, 0.95);
    scene.add(hemi);

    const warmKey = new THREE.DirectionalLight(0xffe9c2, 2.2);
    warmKey.position.set(2.4, 3.8, 3.4);
    scene.add(warmKey);

    const oceanRim = new THREE.DirectionalLight(0x38bdf8, 1.45);
    oceanRim.position.set(-2.8, 2.3, -2.5);
    scene.add(oceanRim);

    const turntable = new THREE.Group();
    scene.add(turntable);

    // Polished brass maritime plinth under boots
    const plinthBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 0.76, 0.12, 36),
      new THREE.MeshStandardMaterial({ color: 0x101929, roughness: 0.42, metalness: 0.6 }),
    );
    plinthBase.position.y = -0.06;
    turntable.add(plinthBase);

    const plinthRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.69, 0.022, 10, 42),
      new THREE.MeshStandardMaterial({ color: 0xd4a353, roughness: 0.22, metalness: 0.92 }),
    );
    plinthRing.rotation.x = Math.PI / 2;
    plinthRing.position.y = 0.005;
    turntable.add(plinthRing);

    const stage = new THREE.Group();
    turntable.add(stage);

    const disposeGroup = (grp: THREE.Object3D) => {
      grp.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry?.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material?.dispose();
          }
        } else if (obj instanceof THREE.Sprite) {
          obj.material.map?.dispose();
          obj.material.dispose();
        }
      });
    };

    const updateModel = (name: string, color: string, hat: HatId, visor: VisorId, pet: PetId) => {
      if (rigSlotRef.current?.currentRig) {
        const old = rigSlotRef.current.currentRig.group;
        stage.remove(old);
        disposeGroup(old);
      }
      if (rigSlotRef.current?.currentPet) {
        const oldPet = rigSlotRef.current.currentPet;
        stage.remove(oldPet);
        disposeGroup(oldPet);
        rigSlotRef.current.currentPet = null;
      }
      const nextRig = createCharacterModel(name || 'Captain', color, 'captain', {
        hatId: hat,
        visorId: visor,
        showRoleGear: false,
      });
      nextRig.nameSprite.visible = false;
      nextRig.group.rotation.y = 0.22;
      nextRig.group.position.x = pet !== 'none' ? -0.14 : 0;
      stage.add(nextRig.group);

      const nextPet = createPetModel(pet);
      if (nextPet) {
        nextPet.position.set(0.54, nextPet.position.y, 0.16);
        stage.add(nextPet);
      }

      if (rigSlotRef.current) {
        rigSlotRef.current.currentRig = nextRig;
        rigSlotRef.current.currentPet = nextPet;
        rigSlotRef.current.currentPetId = pet;
      }
    };

    rigSlotRef.current = {
      stage,
      currentRig: null,
      currentPet: null,
      currentPetId: 'none',
      updateModel,
    };

    const p = propsRef.current;
    updateModel(p.playerName, p.skinColor, p.hatId, p.visorId, p.petId);

    // Interactive 360 drag rotation
    let isDragging = false;
    let lastX = 0;
    let userYaw = 0;

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      lastX = e.clientX;
      canvas.setPointerCapture?.(e.pointerId);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging) return;
      const dx = e.clientX - lastX;
      lastX = e.clientX;
      userYaw += dx * 0.012;
    };
    const onPointerUp = (e: PointerEvent) => {
      isDragging = false;
      canvas.releasePointerCapture?.(e.pointerId);
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);

    const ro = new ResizeObserver(() => {
      const nw = container.clientWidth || 440;
      const nh = container.clientHeight || 256;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    });
    ro.observe(container);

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
          frameId = window.setTimeout(cb, 70);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposed) return;
      timer.update();
      const dt = Math.min(0.05, timer.getDelta());
      const elapsed = timer.getElapsed();

      if (!isDragging) {
        userYaw += dt * 0.45;
      }
      turntable.rotation.y = userYaw;
      if (rigSlotRef.current?.currentRig) {
        rigSlotRef.current.currentRig.headGroup.rotation.y = Math.sin(elapsed * 1.1) * 0.14;
      }
      if (rigSlotRef.current?.currentPet) {
        const pid = rigSlotRef.current.currentPetId;
        const flying = pid === 'parrot' || pid === 'brass_drone' || pid === 'mini_kraken';
        rigSlotRef.current.currentPet.position.y = flying
          ? 0.92 + Math.sin(elapsed * 3.1) * 0.08
          : Math.abs(Math.sin(elapsed * 3.4)) * 0.04;
        rigSlotRef.current.currentPet.rotation.y = Math.sin(elapsed * 1.2) * 0.25;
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
      ro.disconnect();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      if (rigSlotRef.current?.currentRig) {
        disposeGroup(rigSlotRef.current.currentRig.group);
      }
      if (rigSlotRef.current?.currentPet) {
        disposeGroup(rigSlotRef.current.currentPet);
      }
      disposeGroup(turntable);
      timer.dispose();
      rigSlotRef.current = null;
      renderer.dispose();
      if (canvas.parentElement === container) {
        container.removeChild(canvas);
      }
    };
  }, []);

  useEffect(() => {
    rigSlotRef.current?.updateModel(playerName, skinColor, hatId, visorId, petId);
  }, [playerName, skinColor, hatId, visorId, petId]);

  return (
    <div className="relative w-full h-48 sm:h-64 rounded-xl overflow-hidden bg-[#070d18] border border-[#d4a353]/40 select-none">
      <div
        ref={mountRef}
        className="w-full h-full cursor-grab active:cursor-grabbing"
      />
      {hintText && (
        <div className="pointer-events-none absolute bottom-2.5 left-1/2 -translate-x-1/2 px-3 py-1 rounded bg-[#070b12]/90 border border-white/15 text-[11px] text-[#d4a353] font-medium whitespace-nowrap">
          {hintText}
        </div>
      )}
    </div>
  );
};
