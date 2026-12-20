import * as THREE from 'three';

export interface ShipTextures {
  teakWood: THREE.Texture;
  teakNormal: THREE.Texture;
  teakRoughness: THREE.Texture;
  mahogany: THREE.Texture;
  mahoganyNormal: THREE.Texture;
  mahoganyRoughness: THREE.Texture;
  steelHull: THREE.Texture;
  steelNormal: THREE.Texture;
  steelRoughness: THREE.Texture;
  stoneAlbedo: THREE.Texture;
  stoneNormal: THREE.Texture;
  sandAlbedo: THREE.Texture;
  sandNormal: THREE.Texture;
  plasterAlbedo: THREE.Texture;
  plasterNormal: THREE.Texture;
  oceanNormal: THREE.Texture;
  oceanNormal2: THREE.Texture;
  fabricNormal: THREE.Texture;
  leatherNormal: THREE.Texture;
  persianRug: THREE.Texture;
  rugNormal: THREE.Texture;
  skyClouds: THREE.Texture;
  waterBump: THREE.Texture;
  tileFloor: THREE.Texture;
  brassGauge: THREE.Texture;
  radarScreen: THREE.Texture;
  worldMap: THREE.Texture;
  painting: THREE.Texture;
  disposeAll: () => void;
}

function resolvePublicAsset(relPath: string): string {
  const base =
    typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL
      ? import.meta.env.BASE_URL
      : '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}${relPath.replace(/^\/+/, '')}`;
}

function makeFlatNormalCanvas(r = 128, g = 128, b = 255): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 4;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(0, 0, 4, 4);
  }
  return c;
}

function makeSolidCanvas(hex: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 8;
  c.height = 8;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = hex;
    ctx.fillRect(0, 0, 8, 8);
  }
  return c;
}

export function createShipTextures(maxAnisotropy: number): ShipTextures {
  const aniso = Math.min(8, Math.max(1, maxAnisotropy));
  const loader = new THREE.ImageLoader();
  const createdTextures: THREE.Texture[] = [];

  const createHybridTexture = (
    fallbackCanvas: HTMLCanvasElement,
    publicRelPath: string | null,
    repeatX = 1,
    repeatY = 1,
    isColor = true,
    clampV = false,
  ): THREE.Texture => {
    const tex = new THREE.Texture<TexImageSource>(fallbackCanvas);
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = clampV ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = aniso;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    createdTextures.push(tex);

    if (publicRelPath && typeof window !== 'undefined') {
      loader.load(
        resolvePublicAsset(publicRelPath),
        (img) => {
          tex.image = img;
          tex.needsUpdate = true;
        },
        undefined,
        () => {
          // Keep instant procedural fallback seamlessly if offline/missing
        },
      );
    }
    return tex;
  };

  // Instant Fallback Canvases (prevent 0ms black frames while 1024px PNGs stream from local assets)
  const teakFallback = document.createElement('canvas');
  teakFallback.width = 256;
  teakFallback.height = 256;
  const tctx = teakFallback.getContext('2d')!;
  tctx.fillStyle = '#6c4527';
  tctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 8; i++) {
    tctx.fillStyle = i % 2 === 0 ? '#744b2c' : '#633e22';
    tctx.fillRect(i * 32 + 2, 0, 29, 256);
    tctx.fillStyle = '#1b1109';
    tctx.fillRect(i * 32, 0, 2, 256);
  }

  const teakWood = createHybridTexture(teakFallback, 'assets/pbr/teak_albedo.png', 7, 10, true);
  const teakNormal = createHybridTexture(makeFlatNormalCanvas(), 'assets/pbr/teak_normal.png', 7, 10, false);
  const teakRoughness = createHybridTexture(makeSolidCanvas('#969696'), 'assets/pbr/teak_roughness.png', 7, 10, false);

  const mahFallback = document.createElement('canvas');
  mahFallback.width = 128;
  mahFallback.height = 128;
  const mctx = mahFallback.getContext('2d')!;
  mctx.fillStyle = '#532116';
  mctx.fillRect(0, 0, 128, 128);
  mctx.strokeStyle = '#d4a353';
  mctx.lineWidth = 3;
  mctx.strokeRect(8, 8, 112, 112);

  const mahogany = createHybridTexture(mahFallback, 'assets/pbr/mahogany_albedo.png', 2, 1, true);
  const mahoganyNormal = createHybridTexture(makeFlatNormalCanvas(), 'assets/pbr/mahogany_normal.png', 2, 1, false);
  const mahoganyRoughness = createHybridTexture(makeSolidCanvas('#686868'), 'assets/pbr/mahogany_roughness.png', 2, 1, false);

  const steelFallback = document.createElement('canvas');
  steelFallback.width = 128;
  steelFallback.height = 128;
  const sctx = steelFallback.getContext('2d')!;
  sctx.fillStyle = '#36485c';
  sctx.fillRect(0, 0, 128, 128);
  sctx.strokeStyle = '#1b2633';
  sctx.lineWidth = 3;
  sctx.strokeRect(3, 3, 122, 122);

  const steelHull = createHybridTexture(steelFallback, 'assets/pbr/steel_albedo.png', 3, 2, true);
  const steelNormal = createHybridTexture(makeFlatNormalCanvas(), 'assets/pbr/steel_normal.png', 3, 2, false);
  const steelRoughness = createHybridTexture(makeSolidCanvas('#747474'), 'assets/pbr/steel_roughness.png', 3, 2, false);

  const stoneAlbedo = createHybridTexture(makeSolidCanvas('#968b7a'), 'assets/pbr/stone_albedo.png', 4, 3, true);
  const stoneNormal = createHybridTexture(makeFlatNormalCanvas(), 'assets/pbr/stone_normal.png', 4, 3, false);

  const sandAlbedo = createHybridTexture(makeSolidCanvas('#dfc28c'), 'assets/pbr/sand_albedo.png', 8, 12, true);
  const sandNormal = createHybridTexture(makeFlatNormalCanvas(), 'assets/pbr/sand_normal.png', 8, 12, false);

  const plasterAlbedo = createHybridTexture(makeSolidCanvas('#dcd2c0'), 'assets/pbr/plaster_albedo.png', 2, 1, true);
  const plasterNormal = createHybridTexture(makeFlatNormalCanvas(), 'assets/pbr/plaster_normal.png', 2, 1, false);

  const oceanNormal = createHybridTexture(makeFlatNormalCanvas(), 'assets/pbr/ocean_normal.png', 24, 24, false);
  const oceanNormal2 = createHybridTexture(makeFlatNormalCanvas(), 'assets/pbr/ocean_normal2.png', 36, 36, false);
  const fabricNormal = createHybridTexture(makeFlatNormalCanvas(), 'assets/pbr/fabric_normal.png', 3, 3, false);
  const leatherNormal = createHybridTexture(makeFlatNormalCanvas(), 'assets/pbr/leather_normal.png', 3, 3, false);

  const rugFallback = document.createElement('canvas');
  rugFallback.width = 128;
  rugFallback.height = 128;
  const rctx = rugFallback.getContext('2d')!;
  rctx.fillStyle = '#681620';
  rctx.fillRect(0, 0, 128, 128);
  rctx.strokeStyle = '#d4a353';
  rctx.lineWidth = 6;
  rctx.strokeRect(8, 8, 112, 112);

  const persianRug = createHybridTexture(rugFallback, 'assets/pbr/rug_albedo.png', 1, 2, true);
  const rugNormal = createHybridTexture(makeFlatNormalCanvas(), 'assets/pbr/rug_normal.png', 1, 2, false);

  const skyFallback = makeSolidCanvas('#5e8ec2');
  const skyClouds = createHybridTexture(skyFallback, 'assets/pbr/sky_clouds.png', 1, 1, true, true);

  // Seamless Procedural Capillary Water Bump (lightweight companion for scroll)
  const waterCanvas = document.createElement('canvas');
  waterCanvas.width = 256;
  waterCanvas.height = 256;
  const wctx = waterCanvas.getContext('2d')!;
  const wImg = wctx.createImageData(256, 256);
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 256; x++) {
      const u = (x / 256) * Math.PI * 2;
      const v = (y / 256) * Math.PI * 2;
      const h =
        Math.sin(u * 3 + Math.cos(v * 2)) * 0.35 +
        Math.cos(v * 5 - Math.sin(u * 3)) * 0.3 +
        Math.sin((u + v) * 7) * 0.2 +
        Math.cos((u - v * 2) * 4) * 0.15;
      const lum = Math.max(0, Math.min(255, Math.round((h * 0.5 + 0.5) * 255)));
      const idx = (y * 256 + x) * 4;
      wImg.data[idx] = lum;
      wImg.data[idx + 1] = lum;
      wImg.data[idx + 2] = lum;
      wImg.data[idx + 3] = 255;
    }
  }
  wctx.putImageData(wImg, 0, 0);
  const waterBump = createHybridTexture(waterCanvas, null, 28, 28, false);

  // Clean Checkered Ship Tile (Medbay / Galley)
  const tileCanvas = document.createElement('canvas');
  tileCanvas.width = 256;
  tileCanvas.height = 256;
  const fctx = tileCanvas.getContext('2d')!;
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      fctx.fillStyle = (x + y) % 2 === 0 ? '#dbe4ee' : '#94a3b8';
      fctx.fillRect(x * 64, y * 64, 64, 64);
      fctx.strokeStyle = '#64748b';
      fctx.strokeRect(x * 64, y * 64, 64, 64);
    }
  }
  const tileFloor = createHybridTexture(tileCanvas, null, 4, 4, true);

  // Brass Engine Pressure Gauge
  const gaugeCanvas = document.createElement('canvas');
  gaugeCanvas.width = 256;
  gaugeCanvas.height = 256;
  const gctx = gaugeCanvas.getContext('2d')!;
  gctx.fillStyle = '#f8f3e6';
  gctx.beginPath();
  gctx.arc(128, 128, 120, 0, Math.PI * 2);
  gctx.fill();
  gctx.strokeStyle = '#b48332';
  gctx.lineWidth = 16;
  gctx.stroke();
  for (let a = 0; a < 12; a++) {
    const ang = (a / 12) * Math.PI * 1.5 + Math.PI * 0.75;
    gctx.strokeStyle = a > 9 ? '#dc2626' : '#1e293b';
    gctx.lineWidth = 4;
    gctx.beginPath();
    gctx.moveTo(128 + Math.cos(ang) * 84, 128 + Math.sin(ang) * 84);
    gctx.lineTo(128 + Math.cos(ang) * 102, 128 + Math.sin(ang) * 102);
    gctx.stroke();
  }
  gctx.strokeStyle = '#dc2626';
  gctx.lineWidth = 5;
  gctx.beginPath();
  gctx.moveTo(128, 128);
  gctx.lineTo(192, 76);
  gctx.stroke();
  const brassGauge = createHybridTexture(gaugeCanvas, null, 1, 1, true);

  // Bridge Radar / Navigation Screen
  const radCanvas = document.createElement('canvas');
  radCanvas.width = 256;
  radCanvas.height = 256;
  const dctx = radCanvas.getContext('2d')!;
  dctx.fillStyle = '#031712';
  dctx.fillRect(0, 0, 256, 256);
  dctx.strokeStyle = '#10b981';
  dctx.lineWidth = 2;
  [35, 70, 105].forEach((r) => {
    dctx.beginPath();
    dctx.arc(128, 128, r, 0, Math.PI * 2);
    dctx.stroke();
  });
  dctx.beginPath();
  dctx.moveTo(128, 10);
  dctx.lineTo(128, 246);
  dctx.moveTo(10, 128);
  dctx.lineTo(246, 128);
  dctx.stroke();
  dctx.fillStyle = '#34d399';
  dctx.beginPath();
  dctx.arc(165, 84, 5, 0, Math.PI * 2);
  dctx.arc(88, 170, 4, 0, Math.PI * 2);
  dctx.fill();
  const radarScreen = createHybridTexture(radCanvas, null, 1, 1, true);

  // Nautical Parchment Map
  const mapCanvas = document.createElement('canvas');
  mapCanvas.width = 256;
  mapCanvas.height = 256;
  const pctx = mapCanvas.getContext('2d')!;
  pctx.fillStyle = '#e7d5b0';
  pctx.fillRect(0, 0, 256, 256);
  pctx.strokeStyle = '#8b6f47';
  pctx.lineWidth = 2;
  pctx.strokeRect(12, 12, 232, 232);
  pctx.beginPath();
  pctx.arc(64, 64, 24, 0, Math.PI * 2);
  pctx.stroke();
  pctx.strokeStyle = '#991b1b';
  pctx.setLineDash([6, 4]);
  pctx.beginPath();
  pctx.moveTo(40, 200);
  pctx.quadraticCurveTo(130, 120, 210, 60);
  pctx.stroke();
  const worldMap = createHybridTexture(mapCanvas, null, 1, 1, true);

  // Framed Maritime Painting
  const artCanvas = document.createElement('canvas');
  artCanvas.width = 256;
  artCanvas.height = 192;
  const actx = artCanvas.getContext('2d')!;
  const sky = actx.createLinearGradient(0, 0, 0, 130);
  sky.addColorStop(0, '#0f172a');
  sky.addColorStop(1, '#b45309');
  actx.fillStyle = sky;
  actx.fillRect(0, 0, 256, 130);
  actx.fillStyle = '#0c4a6e';
  actx.fillRect(0, 130, 256, 62);
  actx.fillStyle = '#fef3c7';
  actx.beginPath();
  actx.arc(195, 52, 18, 0, Math.PI * 2);
  actx.fill();
  actx.fillStyle = '#1e1b18';
  actx.beginPath();
  actx.moveTo(65, 132);
  actx.lineTo(145, 132);
  actx.lineTo(135, 148);
  actx.lineTo(75, 148);
  actx.closePath();
  actx.fill();
  actx.fillRect(102, 82, 4, 52);
  actx.beginPath();
  actx.moveTo(106, 85);
  actx.lineTo(138, 120);
  actx.lineTo(106, 125);
  actx.closePath();
  actx.fill();
  const painting = createHybridTexture(artCanvas, null, 1, 1, true);

  return {
    teakWood,
    teakNormal,
    teakRoughness,
    mahogany,
    mahoganyNormal,
    mahoganyRoughness,
    steelHull,
    steelNormal,
    steelRoughness,
    stoneAlbedo,
    stoneNormal,
    sandAlbedo,
    sandNormal,
    plasterAlbedo,
    plasterNormal,
    oceanNormal,
    oceanNormal2,
    fabricNormal,
    leatherNormal,
    persianRug,
    rugNormal,
    skyClouds,
    waterBump,
    tileFloor,
    brassGauge,
    radarScreen,
    worldMap,
    painting,
    disposeAll: () => {
      createdTextures.forEach((t) => t.dispose());
    },
  };
}
