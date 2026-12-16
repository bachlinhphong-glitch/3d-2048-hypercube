import * as THREE from 'three';

export function createStudioEnvMap(renderer, type = 'c1') {
  if (!renderer) return null;
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  pmremGenerator.compileEquirectangularShader();

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  if (type === 'boss') {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#07030a');
    grad.addColorStop(0.28, '#1a0a18');
    grad.addColorStop(0.5, '#3b0b19');
    grad.addColorStop(0.72, '#140610');
    grad.addColorStop(1, '#040206');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);

    // Crisp white-rose studio strip for sharp metallic edge reflections on dark titanium
    const strip = ctx.createLinearGradient(180, 12, 330, 120);
    strip.addColorStop(0, 'rgba(255,255,255,0)');
    strip.addColorStop(0.5, 'rgba(255,235,238,0.92)');
    strip.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = strip;
    ctx.fillRect(140, 16, 232, 34);

    const key = ctx.createRadialGradient(385, 85, 6, 385, 85, 145);
    key.addColorStop(0, 'rgba(255, 86, 86, 0.95)');
    key.addColorStop(0.35, 'rgba(225, 29, 72, 0.55)');
    key.addColorStop(0.75, 'rgba(136, 19, 55, 0.14)');
    key.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = key;
    ctx.fillRect(210, 0, 302, 210);

    const rim = ctx.createRadialGradient(110, 95, 6, 110, 95, 135);
    rim.addColorStop(0, 'rgba(168, 85, 247, 0.9)');
    rim.addColorStop(0.45, 'rgba(109, 40, 217, 0.35)');
    rim.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = rim;
    ctx.fillRect(0, 0, 240, 210);
  } else if (type === 'tilepedia') {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#07111f');
    grad.addColorStop(0.45, '#132642');
    grad.addColorStop(0.55, '#0e1d36');
    grad.addColorStop(1, '#040914');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);

    const overhead = ctx.createRadialGradient(256, 36, 8, 256, 36, 175);
    overhead.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
    overhead.addColorStop(0.32, 'rgba(186, 230, 253, 0.65)');
    overhead.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = overhead;
    ctx.fillRect(0, 0, 512, 180);

    const sideWarm = ctx.createRadialGradient(410, 105, 6, 410, 105, 120);
    sideWarm.addColorStop(0, 'rgba(253, 224, 71, 0.72)');
    sideWarm.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = sideWarm;
    ctx.fillRect(280, 20, 232, 190);
  } else {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#070d1f');
    grad.addColorStop(0.28, '#162d5c');
    grad.addColorStop(0.48, '#3b5fa8');
    grad.addColorStop(0.56, '#213c75');
    grad.addColorStop(0.75, '#0e1b38');
    grad.addColorStop(1, '#040710');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);

    const topBox = ctx.createRadialGradient(256, 28, 6, 256, 28, 185);
    topBox.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
    topBox.addColorStop(0.32, 'rgba(241, 248, 255, 0.82)');
    topBox.addColorStop(0.7, 'rgba(186, 220, 255, 0.25)');
    topBox.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = topBox;
    ctx.fillRect(0, 0, 512, 185);

    // High-contrast studio reflection horizon strips for mirror sterling silver reflections
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(68, 52, 28, 128);
    ctx.fillRect(416, 52, 28, 128);
    ctx.fillStyle = 'rgba(226, 240, 255, 0.55)';
    ctx.fillRect(190, 96, 132, 34);

    const goldKey = ctx.createRadialGradient(360, 100, 8, 360, 100, 130);
    goldKey.addColorStop(0, 'rgba(255, 222, 125, 0.9)');
    goldKey.addColorStop(0.4, 'rgba(245, 180, 50, 0.42)');
    goldKey.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = goldKey;
    ctx.fillRect(220, 15, 280, 185);

    const azureRim = ctx.createRadialGradient(130, 95, 8, 130, 95, 125);
    azureRim.addColorStop(0, 'rgba(56, 189, 248, 0.85)');
    azureRim.addColorStop(0.45, 'rgba(14, 165, 233, 0.28)');
    azureRim.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = azureRim;
    ctx.fillRect(10, 15, 240, 185);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const pmremTarget = pmremGenerator.fromEquirectangular(texture);
  pmremGenerator.dispose();
  texture.dispose();
  return pmremTarget;
}

// =============================================================================
// PROCEDURAL TEXTURE HELPERS (NO BLOCKY PIXELS, NO HARD CUTOFFS)
// =============================================================================
export function createSoftParticleTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const rad = ctx.createRadialGradient(32, 32, 0, 32, 32, 30);
  rad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  rad.addColorStop(0.3, 'rgba(255, 248, 225, 0.8)');
  rad.addColorStop(0.65, 'rgba(255, 230, 170, 0.25)');
  rad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

export function createSparkleTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  const rad = ctx.createRadialGradient(64, 64, 0, 64, 64, 58);
  rad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  rad.addColorStop(0.16, 'rgba(255, 238, 180, 0.88)');
  rad.addColorStop(0.42, 'rgba(255, 215, 0, 0.28)');
  rad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, 128, 128);

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(64, 8); ctx.lineTo(64, 120);
  ctx.moveTo(8, 64); ctx.lineTo(120, 64);
  ctx.stroke();

  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(26, 26); ctx.lineTo(102, 102);
  ctx.moveTo(102, 26); ctx.lineTo(26, 102);
  ctx.stroke();

  return new THREE.CanvasTexture(canvas);
}

export function createGodRayTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const vGrad = ctx.createLinearGradient(0, 0, 0, 256);
  vGrad.addColorStop(0, 'rgba(255, 240, 160, 0)');
  vGrad.addColorStop(0.28, 'rgba(255, 235, 145, 0.45)');
  vGrad.addColorStop(0.65, 'rgba(255, 215, 70, 0.85)');
  vGrad.addColorStop(1, 'rgba(255, 215, 70, 0)');
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, 128, 256);
  return new THREE.CanvasTexture(canvas);
}

export function createAccretionTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const cx = 256;
  const cy = 256;

  ctx.clearRect(0, 0, 512, 512);
  const ringGrad = ctx.createRadialGradient(cx, cy, 85, cx, cy, 248);
  ringGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
  ringGrad.addColorStop(0.16, 'rgba(255, 247, 237, 0.95)');
  ringGrad.addColorStop(0.32, 'rgba(251, 146, 60, 0.85)');
  ringGrad.addColorStop(0.55, 'rgba(239, 68, 68, 0.65)');
  ringGrad.addColorStop(0.78, 'rgba(168, 85, 247, 0.32)');
  ringGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = ringGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, 248, 0, Math.PI * 2);
  ctx.fill();

  // Swirling relativistic plasma arcs
  for (let i = 0; i < 18; i++) {
    const startA = (i / 18) * Math.PI * 2;
    const r = 128 + (i % 4) * 24;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(254, 240, 138, 0.65)' : 'rgba(248, 113, 113, 0.55)';
    ctx.lineWidth = 3 + (i % 3);
    ctx.beginPath();
    ctx.arc(cx, cy, r, startA, startA + 0.9);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createMandalaTexture(type = 'c1') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const cx = 256;
  const cy = 256;

  ctx.clearRect(0, 0, 512, 512);

  if (type === 'boss') {
    ctx.strokeStyle = '#fb7185';
    ctx.shadowColor = '#e11d48';
    ctx.shadowBlur = 12;

    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 222, 0, Math.PI * 2);
    ctx.stroke();

    ctx.lineWidth = 1.8;
    ctx.setLineDash([10, 7]);
    ctx.beginPath();
    ctx.arc(cx, cy, 198, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.lineWidth = 2.5;
    for (let i = 0; i < 8; i++) {
      const a1 = (i / 8) * Math.PI * 2;
      const a2 = ((i + 3) / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a1) * 195, cy + Math.sin(a1) * 195);
      ctx.lineTo(cx + Math.cos(a2) * 195, cy + Math.sin(a2) * 195);
      ctx.stroke();
    }

    ctx.strokeStyle = '#a855f7';
    ctx.beginPath();
    ctx.arc(cx, cy, 88, 0, Math.PI * 2);
    ctx.stroke();
  } else if (type === 'tilepedia') {
    ctx.strokeStyle = '#ffffff';
    ctx.shadowColor = '#ffffff';
    ctx.shadowBlur = 10;

    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, 215, 0, Math.PI * 2);
    ctx.stroke();

    ctx.lineWidth = 1.5;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.arc(cx, cy, 185, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 168, cy + Math.sin(a) * 168);
      ctx.lineTo(cx + Math.cos(a) * 204, cy + Math.sin(a) * 204);
      ctx.stroke();
    }
  } else {
    ctx.strokeStyle = '#ffd700';
    ctx.shadowColor = '#f59e0b';
    ctx.shadowBlur = 12;

    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 226, 0, Math.PI * 2);
    ctx.stroke();

    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(cx, cy, 206, 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 172, cy + Math.sin(a) * 172);
      ctx.lineTo(cx + Math.cos(a) * 206, cy + Math.sin(a) * 206);
      ctx.stroke();
    }

    for (let pass = 0; pass < 2; pass++) {
      const offset = pass * (Math.PI / 8);
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + offset;
        const x = cx + Math.cos(a) * 168;
        const y = cy + Math.sin(a) * 168;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.stroke();
    }
  }

  return new THREE.CanvasTexture(canvas);
}

export function createPlaqueTexture({ title, subtitle, gradStops, borderColor, innerBorderColor, titleColor, titleGlow, subColor }) {
  const plaqueCanvas = document.createElement('canvas');
  plaqueCanvas.width = 1024;
  plaqueCanvas.height = 280;
  const pCtx = plaqueCanvas.getContext('2d');

  const pGrad = pCtx.createLinearGradient(0, 0, 1024, 280);
  pGrad.addColorStop(0, gradStops[0]);
  pGrad.addColorStop(0.5, gradStops[1]);
  pGrad.addColorStop(1, gradStops[2]);
  pCtx.fillStyle = pGrad;
  pCtx.fillRect(0, 0, 1024, 280);

  pCtx.strokeStyle = borderColor;
  pCtx.lineWidth = 10;
  pCtx.strokeRect(10, 10, 1004, 260);
  pCtx.strokeStyle = innerBorderColor;
  pCtx.lineWidth = 3;
  pCtx.strokeRect(24, 24, 976, 232);

  // Subtle corner rivets
  [
    [42, 42], [982, 42], [42, 238], [982, 238]
  ].forEach(([rx, ry]) => {
    pCtx.fillStyle = borderColor;
    pCtx.beginPath();
    pCtx.arc(rx, ry, 7, 0, Math.PI * 2);
    pCtx.fill();
  });

  pCtx.textAlign = 'center';
  pCtx.textBaseline = 'middle';

  pCtx.font = '800 58px "Be Vietnam Pro", "Segoe UI", Arial, sans-serif';
  pCtx.fillStyle = titleColor;
  pCtx.shadowColor = titleGlow;
  pCtx.shadowBlur = 20;
  pCtx.fillText(title, 512, 98, 920);

  pCtx.font = '700 34px "Be Vietnam Pro", "Segoe UI", Arial, sans-serif';
  pCtx.fillStyle = subColor;
  pCtx.shadowColor = titleGlow;
  pCtx.shadowBlur = 10;
  pCtx.fillText(subtitle, 512, 190, 920);

  const tex = new THREE.CanvasTexture(plaqueCanvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// Helper for crisp 2048 front medallion & crown face textures
export function create2048EmblemTexture(isGold = true) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 256, 256);
  if (isGold) {
    g.addColorStop(0, '#fffbeb');
    g.addColorStop(0.45, '#fde047');
    g.addColorStop(1, '#d97706');
  } else {
    g.addColorStop(0, '#1e293b');
    g.addColorStop(0.5, '#0f172a');
    g.addColorStop(1, '#020617');
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = isGold ? '#f59e0b' : '#f87171';
  ctx.lineWidth = 14;
  ctx.strokeRect(10, 10, 236, 236);
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 24, 208, 208);

  ctx.fillStyle = isGold ? '#0f172a' : '#fef2f2';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 84px "Be Vietnam Pro", "Segoe UI", Arial, sans-serif';
  ctx.shadowColor = isGold ? 'rgba(255, 255, 255, 0.55)' : '#ef4444';
  ctx.shadowBlur = 14;
  ctx.fillText('2048', 128, 132);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}


// =============================================================================
// 1. MASTER OF 2048 TROPHY (Sculpted Sterling Silver & 24K Gold Hypercube Chalice)
// =============================================================================
