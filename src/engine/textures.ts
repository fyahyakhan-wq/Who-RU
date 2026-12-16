import * as THREE from 'three';

export interface ShipTextures {
  teakWood: THREE.CanvasTexture;
  mahogany: THREE.CanvasTexture;
  steelHull: THREE.CanvasTexture;
  persianRug: THREE.CanvasTexture;
  tileFloor: THREE.CanvasTexture;
  brassGauge: THREE.CanvasTexture;
  radarScreen: THREE.CanvasTexture;
  worldMap: THREE.CanvasTexture;
  painting: THREE.CanvasTexture;
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createShipTextures(maxAnisotropy: number): ShipTextures {
  const aniso = Math.min(8, Math.max(1, maxAnisotropy));

  // 1. Teak Ship Deck Planks
  const teakCanvas = document.createElement('canvas');
  teakCanvas.width = 512;
  teakCanvas.height = 512;
  const tctx = teakCanvas.getContext('2d')!;
  tctx.fillStyle = '#5a3921';
  tctx.fillRect(0, 0, 512, 512);
  const plankCount = 8;
  const plankW = 512 / plankCount;
  for (let i = 0; i < plankCount; i++) {
    const shade = (i % 3) * 8 - 8;
    tctx.fillStyle = `rgb(${94 + shade}, ${60 + shade}, ${34 + Math.floor(shade / 2)})`;
    tctx.fillRect(i * plankW + 2, 0, plankW - 4, 512);
    // Wood grain lines
    tctx.strokeStyle = 'rgba(30, 16, 8, 0.25)';
    tctx.lineWidth = 1.5;
    for (let g = 0; g < 10; g++) {
      const gx = i * plankW + 6 + g * 5;
      tctx.beginPath();
      tctx.moveTo(gx, 0);
      tctx.bezierCurveTo(gx + 3, 170, gx - 3, 340, gx, 512);
      tctx.stroke();
    }
    // Seam caulking
    tctx.fillStyle = '#1b110a';
    tctx.fillRect(i * plankW, 0, 3, 512);
    // Horizontal plank joints + brass nails
    const jointY = ((i * 173) % 420) + 40;
    tctx.fillRect(i * plankW, jointY, plankW, 3);
    tctx.fillStyle = '#c89d54';
    tctx.beginPath();
    tctx.arc(i * plankW + 10, jointY - 8, 2.2, 0, Math.PI * 2);
    tctx.arc(i * plankW + plankW - 10, jointY - 8, 2.2, 0, Math.PI * 2);
    tctx.fill();
  }
  const teakWood = finalizeTexture(teakCanvas, aniso, 8, 12);

  // 2. Polished Mahogany (Banquet Table & Saloon Trim)
  const mahCanvas = document.createElement('canvas');
  mahCanvas.width = 512;
  mahCanvas.height = 512;
  const mctx = mahCanvas.getContext('2d')!;
  const mGrad = mctx.createLinearGradient(0, 0, 512, 512);
  mGrad.addColorStop(0, '#4a1b12');
  mGrad.addColorStop(0.5, '#632619');
  mGrad.addColorStop(1, '#3d150e');
  mctx.fillStyle = mGrad;
  mctx.fillRect(0, 0, 512, 512);
  mctx.strokeStyle = 'rgba(20, 6, 4, 0.35)';
  for (let i = 0; i < 45; i++) {
    mctx.lineWidth = 1 + (i % 3);
    mctx.beginPath();
    mctx.moveTo(0, i * 12);
    mctx.bezierCurveTo(180, i * 12 + 12, 340, i * 12 - 12, 512, i * 12);
    mctx.stroke();
  }
  // Subtle gold inlay border
  mctx.strokeStyle = 'rgba(212, 163, 83, 0.45)';
  mctx.lineWidth = 6;
  mctx.strokeRect(18, 18, 476, 476);
  const mahogany = finalizeTexture(mahCanvas, aniso, 1, 1);

  // 3. Riveted Steel Bulkhead Walls
  const steelCanvas = document.createElement('canvas');
  steelCanvas.width = 512;
  steelCanvas.height = 512;
  const sctx = steelCanvas.getContext('2d')!;
  sctx.fillStyle = '#243040';
  sctx.fillRect(0, 0, 512, 512);
  // Panel grid
  for (let y = 0; y < 2; y++) {
    for (let x = 0; x < 2; x++) {
      const px = x * 256;
      const py = y * 256;
      sctx.fillStyle = (x + y) % 2 === 0 ? '#2a384b' : '#253244';
      sctx.fillRect(px + 4, py + 4, 248, 248);
      sctx.strokeStyle = '#141c27';
      sctx.lineWidth = 4;
      sctx.strokeRect(px + 4, py + 4, 248, 248);
      // Rivets
      sctx.fillStyle = '#5b6e86';
      for (let r = 20; r <= 236; r += 36) {
        [px + 14, px + 242].forEach((rx) => {
          sctx.beginPath();
          sctx.arc(rx, py + r, 3.2, 0, Math.PI * 2);
          sctx.fill();
        });
      }
    }
  }
  // Brass trim band
  sctx.fillStyle = '#9c7838';
  sctx.fillRect(0, 492, 512, 20);
  const steelHull = finalizeTexture(steelCanvas, aniso, 4, 2);

  // 4. Ornate Persian Saloon Carpet
  const rugCanvas = document.createElement('canvas');
  rugCanvas.width = 512;
  rugCanvas.height = 512;
  const rctx = rugCanvas.getContext('2d')!;
  rctx.fillStyle = '#5c141d';
  rctx.fillRect(0, 0, 512, 512);
  rctx.strokeStyle = '#d4a353';
  rctx.lineWidth = 14;
  rctx.strokeRect(20, 20, 472, 472);
  rctx.strokeStyle = '#1d2d44';
  rctx.lineWidth = 8;
  rctx.strokeRect(42, 42, 428, 428);
  rctx.strokeStyle = '#d4a353';
  rctx.lineWidth = 3;
  rctx.strokeRect(56, 56, 400, 400);
  // Central medallion
  rctx.save();
  rctx.translate(256, 256);
  for (let k = 0; k < 12; k++) {
    rctx.rotate((Math.PI * 2) / 12);
    rctx.fillStyle = k % 2 === 0 ? '#8c232e' : '#c99748';
    rctx.beginPath();
    rctx.moveTo(0, -140);
    rctx.lineTo(26, -70);
    rctx.lineTo(0, -25);
    rctx.lineTo(-26, -70);
    rctx.closePath();
    rctx.fill();
  }
  rctx.fillStyle = '#1b283b';
  rctx.beginPath();
  rctx.arc(0, 0, 52, 0, Math.PI * 2);
  rctx.fill();
  rctx.strokeStyle = '#d4a353';
  rctx.lineWidth = 4;
  rctx.stroke();
  rctx.restore();
  const persianRug = finalizeTexture(rugCanvas, aniso, 1, 2);

  // 5. Medbay / Galley Clean Checkered Tile
  const tileCanvas = document.createElement('canvas');
  tileCanvas.width = 256;
  tileCanvas.height = 256;
  const fctx = tileCanvas.getContext('2d')!;
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      fctx.fillStyle = (x + y) % 2 === 0 ? '#cbd5e1' : '#94a3b8';
      fctx.fillRect(x * 64, y * 64, 64, 64);
      fctx.strokeStyle = '#64748b';
      fctx.strokeRect(x * 64, y * 64, 64, 64);
    }
  }
  const tileFloor = finalizeTexture(tileCanvas, aniso, 4, 4);

  // 6. Brass Engine Pressure Gauge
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
  const brassGauge = finalizeTexture(gaugeCanvas, aniso, 1, 1);

  // 7. Bridge Radar / Navigation Screen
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
  const radarScreen = finalizeTexture(radCanvas, aniso, 1, 1);

  // 8. Nautical Parchment Map
  const mapCanvas = document.createElement('canvas');
  mapCanvas.width = 256;
  mapCanvas.height = 256;
  const pctx = mapCanvas.getContext('2d')!;
  pctx.fillStyle = '#e7d5b0';
  pctx.fillRect(0, 0, 256, 256);
  pctx.strokeStyle = '#8b6f47';
  pctx.lineWidth = 2;
  pctx.strokeRect(12, 12, 232, 232);
  // Compass rose
  pctx.beginPath();
  pctx.arc(64, 64, 24, 0, Math.PI * 2);
  pctx.stroke();
  // Route line
  pctx.strokeStyle = '#991b1b';
  pctx.setLineDash([6, 4]);
  pctx.beginPath();
  pctx.moveTo(40, 200);
  pctx.quadraticCurveTo(130, 120, 210, 60);
  pctx.stroke();
  const worldMap = finalizeTexture(mapCanvas, aniso, 1, 1);

  // 9. Framed Maritime Painting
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
  // Silhouette ship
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
  const painting = finalizeTexture(artCanvas, aniso, 1, 1);

  return {
    teakWood,
    mahogany,
    steelHull,
    persianRug,
    tileFloor,
    brassGauge,
    radarScreen,
    worldMap,
    painting,
  };
}
