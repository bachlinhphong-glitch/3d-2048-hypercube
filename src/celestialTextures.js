import * as THREE from 'three';

export function getAsteroidTexture(value = 2) {
  const key = `asteroid_v2_tex_${value}`;
  if (this.textureCache.has(key)) return this.textureCache.get(key);

  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Clean moonstone / metallic platinum-slate crystal foundation (distinct from dark board!)
  const isVal4 = value >= 4;
  const grad = ctx.createLinearGradient(0, 0, size, size);
  if (isVal4) {
    grad.addColorStop(0, '#67e8f9');
    grad.addColorStop(0.35, '#0284c7');
    grad.addColorStop(0.75, '#1e3a5f');
    grad.addColorStop(1, '#0f172a');
  } else {
    grad.addColorStop(0, '#cbd5e1');
    grad.addColorStop(0.4, '#64748b');
    grad.addColorStop(0.8, '#334155');
    grad.addColorStop(1, '#1e293b');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Clean luminous mineral crystal veins (no dirty noise speckles)
  ctx.save();
  ctx.strokeStyle = isVal4 ? 'rgba(186, 230, 253, 0.55)' : 'rgba(224, 242, 254, 0.42)';
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  const veins = [
    [[40, 120], [160, 185], [270, 150], [420, 220]],
    [[160, 185], [210, 310], [340, 390]],
    [[90, 360], [210, 310], [450, 140]]
  ];
  veins.forEach(pts => {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.stroke();
  });
  ctx.restore();

  // Soft sculpted impact basins
  const craters = [
    { x: 140, y: 150, r: 42 },
    { x: 370, y: 180, r: 52 },
    { x: 250, y: 340, r: 44 }
  ];
  craters.forEach(c => {
    const cGrad = ctx.createRadialGradient(c.x, c.y, c.r * 0.1, c.x, c.y, c.r);
    cGrad.addColorStop(0, isVal4 ? 'rgba(12, 74, 110, 0.65)' : 'rgba(15, 23, 42, 0.55)');
    cGrad.addColorStop(0.75, 'rgba(51, 65, 85, 0.2)');
    cGrad.addColorStop(1, 'rgba(255, 255, 255, 0.18)');
    ctx.fillStyle = cGrad;
    ctx.beginPath();
    ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
    ctx.fill();
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  this.textureCache.set(key, tex);
  return tex;
}

export function getMagmaTexture(value = 8) {
  const key = `magma_v2_tex_${value}`;
  if (this.textureCache.has(key)) return this.textureCache.get(key);

  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const isEmerald8 = value <= 8;
  const baseGrad = ctx.createLinearGradient(0, 0, size, size);
  if (isEmerald8) {
    baseGrad.addColorStop(0, '#064e3b');
    baseGrad.addColorStop(0.5, '#022c22');
    baseGrad.addColorStop(1, '#052e16');
  } else {
    baseGrad.addColorStop(0, '#431407');
    baseGrad.addColorStop(0.5, '#290d05');
    baseGrad.addColorStop(1, '#1c0a04');
  }
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, size, size);

  // Smooth Bezier volcanic plasma rivers (clean curves, no jagged zigzags)
  const curves = [
    [[0, 170], [130, 120], [260, 220], [512, 160]],
    [[0, 340], [160, 390], [320, 290], [512, 350]],
    [[180, 0], [150, 170], [240, 330], [210, 512]],
    [[350, 0], [380, 160], [310, 340], [360, 512]]
  ];

  ctx.lineCap = 'round';
  ctx.shadowColor = isEmerald8 ? '#10b981' : '#f97316';
  ctx.shadowBlur = 22;
  ctx.strokeStyle = isEmerald8 ? '#059669' : '#ea580c';
  ctx.lineWidth = 18;
  curves.forEach(([p0, p1, p2, p3]) => {
    ctx.beginPath();
    ctx.moveTo(p0[0], p0[1]);
    ctx.bezierCurveTo(p1[0], p1[1], p2[0], p2[1], p3[0], p3[1]);
    ctx.stroke();
  });

  ctx.shadowColor = isEmerald8 ? '#6ee7b7' : '#fde047';
  ctx.shadowBlur = 10;
  ctx.strokeStyle = isEmerald8 ? '#a7f3d0' : '#fef08a';
  ctx.lineWidth = 5;
  curves.forEach(([p0, p1, p2, p3]) => {
    ctx.beginPath();
    ctx.moveTo(p0[0], p0[1]);
    ctx.bezierCurveTo(p1[0], p1[1], p2[0], p2[1], p3[0], p3[1]);
    ctx.stroke();
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  this.textureCache.set(key, tex);
  return tex;
}

export function getGasGiantTexture(value = 32) {
  const key = `gas_giant_v2_tex_${value}`;
  if (this.textureCache.has(key)) return this.textureCache.get(key);

  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Clean, luminous planetary atmosphere gradients (no muddy brown noise!)
  const g = ctx.createLinearGradient(0, 0, 0, size);
  if (value <= 32) {
    // Sunset Tangerine Jupiter
    g.addColorStop(0.0, '#7c2d12');
    g.addColorStop(0.18, '#ea580c');
    g.addColorStop(0.32, '#fdba74');
    g.addColorStop(0.48, '#c2410c');
    g.addColorStop(0.64, '#ffedd5');
    g.addColorStop(0.80, '#f97316');
    g.addColorStop(1.0, '#7c2d12');
  } else if (value <= 64) {
    // Rose Nebula Exoplanet
    g.addColorStop(0.0, '#4c0519');
    g.addColorStop(0.2, '#be123c');
    g.addColorStop(0.36, '#fda4af');
    g.addColorStop(0.52, '#e11d48');
    g.addColorStop(0.7, '#ffe4e6');
    g.addColorStop(0.85, '#f43f5e');
    g.addColorStop(1.0, '#4c0519');
  } else if (value <= 128) {
    // Fuchsia Saturnian Giant
    g.addColorStop(0.0, '#4a044e');
    g.addColorStop(0.22, '#a21caf');
    g.addColorStop(0.42, '#f0abfc');
    g.addColorStop(0.58, '#c026d3');
    g.addColorStop(0.76, '#fae8ff');
    g.addColorStop(1.0, '#4a044e');
  } else {
    // Hyper Ice Cyan-Sapphire Giant (256+)
    g.addColorStop(0.0, '#082f49');
    g.addColorStop(0.22, '#0284c7');
    g.addColorStop(0.4, '#7dd3fc');
    g.addColorStop(0.56, '#0ea5e9');
    g.addColorStop(0.74, '#e0f2fe');
    g.addColorStop(0.88, '#0369a1');
    g.addColorStop(1.0, '#082f49');
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  // Silky translucent atmospheric wave ribbons
  for (let b = 0; b < 7; b++) {
    const y = (b + 0.5) * (size / 7);
    ctx.strokeStyle = b % 2 === 0 ? 'rgba(255, 255, 255, 0.22)' : 'rgba(15, 23, 42, 0.14)';
    ctx.lineWidth = 10 + (b % 3) * 4;
    ctx.beginPath();
    for (let x = 0; x <= size; x += 16) {
      const wy = y + Math.sin((x / size) * Math.PI * 2 + b) * 7;
      if (x === 0) ctx.moveTo(x, wy);
      else ctx.lineTo(x, wy);
    }
    ctx.stroke();
  }

  // Smooth glowing Great Storm Vortex
  const sx = size * 0.65;
  const sy = size * 0.62;
  const sg = ctx.createRadialGradient(sx, sy, 4, sx, sy, 52);
  sg.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
  sg.addColorStop(0.45, 'rgba(255, 255, 255, 0.3)');
  sg.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.ellipse(sx, sy, 52, 28, -0.1, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  this.textureCache.set(key, tex);
  return tex;
}

export function getSaturnRingTexture(value = 128) {
  const key = `saturn_ring_v2_tex_${value}`;
  if (this.textureCache.has(key)) return this.textureCache.get(key);

  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, size, size);
  const cx = size / 2;
  const cy = size / 2;

  const style = this.getStyle(value);
  const col = new THREE.Color(style.rim || style.emissive || '#bae6fd');
  const cr = Math.round(col.r * 255);
  const cg = Math.round(col.g * 255);
  const cb = Math.round(col.b * 255);

  // Clean, silky luminous ice-crystal planetary ring with crisp Cassini division
  const ringGrad = ctx.createRadialGradient(cx, cy, 138, cx, cy, 248);
  ringGrad.addColorStop(0.0, 'rgba(255, 255, 255, 0)');
  ringGrad.addColorStop(0.08, `rgba(${cr}, ${cg}, ${cb}, 0.55)`);
  ringGrad.addColorStop(0.28, 'rgba(255, 255, 255, 0.88)');
  ringGrad.addColorStop(0.48, `rgba(${cr}, ${cg}, ${cb}, 0.72)`);
  ringGrad.addColorStop(0.56, 'rgba(10, 14, 28, 0.08)'); // Clean Cassini Gap
  ringGrad.addColorStop(0.64, 'rgba(255, 255, 255, 0.85)');
  ringGrad.addColorStop(0.84, `rgba(${cr}, ${cg}, ${cb}, 0.48)`);
  ringGrad.addColorStop(1.0, 'rgba(255, 255, 255, 0)');

  ctx.fillStyle = ringGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, 248, 0, Math.PI * 2);
  ctx.fill();

  // Subtle specular highlight arcs along the rings
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.lineWidth = 2;
  [164, 198, 224].forEach(r => {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  this.textureCache.set(key, tex);
  return tex;
}

export function getPulsarCoronaTexture(value = 512) {
  const key = `pulsar_v2_tex_${value}`;
  if (this.textureCache.has(key)) return this.textureCache.get(key);

  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const cx = size / 2;
  const cy = size / 2;
  const isSolar = value >= 1024;
  const coreGrad = ctx.createRadialGradient(cx, cy, 12, cx, cy, 248);
  if (isSolar) {
    coreGrad.addColorStop(0, '#ffffff');
    coreGrad.addColorStop(0.28, '#fef08a');
    coreGrad.addColorStop(0.62, '#38bdf8');
    coreGrad.addColorStop(1, '#0369a1');
  } else {
    coreGrad.addColorStop(0, '#ffffff');
    coreGrad.addColorStop(0.26, '#c7d2fe');
    coreGrad.addColorStop(0.6, '#6366f1');
    coreGrad.addColorStop(1, '#312e81');
  }
  ctx.fillStyle = coreGrad;
  ctx.fillRect(0, 0, size, size);

  // Clean symmetric plasma latitude ribbons (no messy random sticks)
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
  ctx.lineWidth = 3;
  for (let i = 1; i <= 5; i++) {
    ctx.beginPath();
    ctx.arc(cx, cy, i * 42, 0, Math.PI * 2);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  this.textureCache.set(key, tex);
  return tex;
}

export function getBlackHoleDiskTexture(value = 2048) {
  const key = `black_hole_disk_v2_tex_${value}`;
  if (this.textureCache.has(key)) return this.textureCache.get(key);

  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const cx = size / 2;
  const cy = size / 2;
  ctx.clearRect(0, 0, size, size);

  // High-contrast, razor-clean relativistic accretion disk (tinted cleanly per value)
  const style = value ? this.getStyle(value) : { emissive: '#f59e0b', bg: '#fbbf24' };
  const col = new THREE.Color(value === 2048 || !value ? '#f59e0b' : (style.emissive && style.emissive !== '#000000' ? style.emissive : style.bg));
  const cr = Math.round(col.r * 255);
  const cg = Math.round(col.g * 255);
  const cb = Math.round(col.b * 255);

  const diskGrad = ctx.createRadialGradient(cx, cy, 108, cx, cy, 248);
  diskGrad.addColorStop(0.0, 'rgba(255, 255, 255, 0)');
  diskGrad.addColorStop(0.06, 'rgba(255, 255, 255, 0.96)');
  diskGrad.addColorStop(0.22, 'rgba(254, 249, 195, 0.92)');
  diskGrad.addColorStop(0.48, `rgba(${cr}, ${cg}, ${cb}, 0.78)`);
  diskGrad.addColorStop(0.76, `rgba(${cr}, ${cg}, ${cb}, 0.28)`);
  diskGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');

  ctx.fillStyle = diskGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, 248, 0, Math.PI * 2);
  ctx.fill();

  // Clean golden photon orbital streams (subtle, smooth, zero muddy streaks)
  [138, 166, 194].forEach((r, idx) => {
    ctx.strokeStyle = idx === 0 ? 'rgba(255, 255, 255, 0.75)' : 'rgba(254, 240, 138, 0.42)';
    ctx.lineWidth = idx === 0 ? 3.0 : 1.8;
    ctx.beginPath();
    ctx.arc(cx, cy, r, idx * 0.7, idx * 0.7 + Math.PI * 1.45);
    ctx.stroke();
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  this.textureCache.set(key, tex);
  return tex;
}

export function getCelestialMaterial(stage, value = 2) {
  const key = `celestial_v2_mat_${stage}_${value}`;
  if (this.materialCache.has(key)) return this.materialCache.get(key);

  let mat;
  if (stage === 'asteroid') {
    mat = new THREE.MeshPhysicalMaterial({
      map: this.getAsteroidTexture(value),
      roughness: 0.35,
      metalness: 0.45,
      clearcoat: 0.65,
      flatShading: true
    });
  } else if (stage === 'magma') {
    const magmaTex = this.getMagmaTexture(value);
    mat = new THREE.MeshPhysicalMaterial({
      map: magmaTex,
      emissiveMap: magmaTex,
      emissive: new THREE.Color(value <= 8 ? 0x10b981 : 0xf97316),
      emissiveIntensity: 0.85,
      roughness: 0.25,
      metalness: 0.35,
      clearcoat: 0.85
    });
  } else if (stage === 'gas_giant') {
    mat = new THREE.MeshPhysicalMaterial({
      map: this.getGasGiantTexture(value),
      roughness: 0.24,
      metalness: 0.12,
      clearcoat: 0.75,
      clearcoatRoughness: 0.14
    });
  } else if (stage === 'saturn') {
    mat = new THREE.MeshPhysicalMaterial({
      map: this.getGasGiantTexture(value),
      roughness: 0.22,
      metalness: 0.18,
      clearcoat: 0.8,
      clearcoatRoughness: 0.12
    });
  } else if (stage === 'saturn_ring') {
    mat = new THREE.MeshBasicMaterial({
      map: this.getSaturnRingTexture(value),
      transparent: true,
      opacity: 0.94,
      side: THREE.DoubleSide,
      depthWrite: false
    });
  } else if (stage === 'pulsar') {
    const pulsarTex = this.getPulsarCoronaTexture(value);
    mat = new THREE.MeshPhysicalMaterial({
      map: pulsarTex,
      emissiveMap: pulsarTex,
      emissive: new THREE.Color(value >= 1024 ? 0x38bdf8 : 0x6366f1),
      emissiveIntensity: 0.85,
      roughness: 0.12,
      metalness: 0.35,
      clearcoat: 0.9
    });
  } else if (stage === 'black_hole_core') {
    mat = new THREE.MeshPhysicalMaterial({
      color: 0x020206,
      emissive: 0x090414,
      emissiveIntensity: 0.25,
      roughness: 0.04,
      metalness: 0.94,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      reflectivity: 1.0
    });
  } else if (stage === 'black_hole_disk') {
    const diskTex = this.getBlackHoleDiskTexture(value);
    mat = new THREE.MeshBasicMaterial({
      map: diskTex,
      transparent: true,
      opacity: 0.96,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
  } else if (stage === 'einstein_ring') {
    const style = value ? this.getStyle(value) : { rim: '#fde047' };
    const rimCol = value === 2048 ? 0xfde047 : new THREE.Color(style.rim || '#fde047').getHex();
    mat = new THREE.MeshBasicMaterial({
      color: rimCol,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
  } else {
    mat = this.getSculptedBodyMaterial(value);
  }

  this.materialCache.set(key, mat);
  return mat;
}
