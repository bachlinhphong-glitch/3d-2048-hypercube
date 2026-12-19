import * as THREE from 'three';

/**
 * High-Craft Procedural 3D Planetary & Cosmic Tiles for 3D 2048 & Hypercube.
 * - True 3D spherical fBM noise (zero longitude seam, zero polar pinching).
 * - Custom GLSL Fresnel atmosphere / photon-ring / solar-corona shader.
 * - Separate spinning 3D cloud shell + ocean/land roughnessMap for Earth.
 * - Radial banded rings (Saturn Cassini division, swirling Gargantua accretion disk).
 * - Shared texture/geometry caches + per-tile cloned materials for safe Tile3D disposal & 3x3x3 slice dimming.
 */

export const PLANETARY_TIERS = Object.freeze({
  2:    { id: 'moon',       name: 'Moon',       accent: '#CBD5E1', roughness: 0.95, bumpScale: 0.028, spin: 0.22 },
  4:    { id: 'mercury',    name: 'Mercury',    accent: '#B8A898', roughness: 0.92, bumpScale: 0.032, spin: 0.25 },
  8:    { id: 'mars',       name: 'Mars',       accent: '#E06B43', roughness: 0.88, bumpScale: 0.026, spin: 0.32 },
  16:   { id: 'venus',      name: 'Venus',      accent: '#F0CB85', roughness: 0.62, spin: -0.20, atmosphere: '#FBBF24' },
  32:   { id: 'earth',      name: 'Earth',      accent: '#38BDF8', roughness: 0.55, bumpScale: 0.016, spin: 0.38, clouds: true, atmosphere: '#38BDF8' },
  64:   { id: 'neptune',    name: 'Neptune',    accent: '#60A5FA', roughness: 0.48, spin: 0.45, atmosphere: '#3B82F6' },
  128:  { id: 'uranus',     name: 'Uranus',     accent: '#7DD3FC', roughness: 0.44, spin: 0.36, bodyScale: 0.80, atmosphere: '#67E8F9', ring: { inner: 1.20, outer: 1.40, style: 'ice', tiltX: 1.42 } },
  256:  { id: 'saturn',     name: 'Saturn',     accent: '#F3D69B', roughness: 0.54, spin: 0.42, bodyScale: 0.70, ring: { inner: 1.20, outer: 1.66, style: 'saturn', tiltX: 1.18 } },
  512:  { id: 'jupiter',    name: 'Jupiter',    accent: '#E09F6B', roughness: 0.56, spin: 0.52 },
  1024: { id: 'sun',        name: 'Sun',        accent: '#FBBF24', roughness: 0.18, spin: 0.26, emissiveIntensity: 1.55, fresnelGlow: '#FF9E1B' },
  2048: { id: 'black_hole', name: 'Black Hole', accent: '#FF7B00', roughness: 0.05, spin: 0.90, bodyScale: 0.66, ring: { inner: 1.16, outer: 1.76, style: 'accretion', tiltX: 1.24, additive: true }, fresnelGlow: '#FFB703', photonRing: true },
  4096: { id: 'supernova',  name: 'Supernova',  accent: '#D8B4FE', roughness: 0.14, spin: 0.72, emissiveIntensity: 1.65, fresnelGlow: '#A855F7' }
});

const cache = {
  textures: new Map(),
  materials: new Map(),
  geometries: new Map()
};

function getTier(value) {
  if (PLANETARY_TIERS[value]) return PLANETARY_TIERS[value];
  return value > 4096 ? PLANETARY_TIERS[4096] : PLANETARY_TIERS[2];
}

function getSharedGeo(key, factory) {
  if (!cache.geometries.has(key)) cache.geometries.set(key, factory());
  return cache.geometries.get(key);
}

function getSharedMat(key, factory) {
  if (!cache.materials.has(key)) cache.materials.set(key, factory());
  return cache.materials.get(key);
}

function getSharedTex(key, factory) {
  if (!cache.textures.has(key)) cache.textures.set(key, factory());
  return cache.textures.get(key);
}

// Precomputed equirectangular longitude trig LUT (eliminates 65k sin/cos calls per planet)
const MAP_W = 256;
const MAP_H = 128;
const COS_PHI = new Float32Array(MAP_W);
const SIN_PHI = new Float32Array(MAP_W);
for (let i = 0; i < MAP_W; i++) {
  const phi = ((i + 0.5) / MAP_W) * Math.PI * 2;
  COS_PHI[i] = Math.cos(phi);
  SIN_PHI[i] = Math.sin(phi);
}
// Reusable 5-slot pixel output [r, g, b, heightVal, roughVal] — zero per-pixel heap allocations
const _surf = [0, 0, 0, 0.5, 200];

function hash3(ix, iy, iz, seed) {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(iz, 2147483647) + Math.imul(seed, 1274126177);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function noise3(x, y, z, seed) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = x - ix, fy = y - iy, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const uz = fz * fz * (3 - 2 * fz);
  const n000 = hash3(ix, iy, iz, seed);
  const n100 = hash3(ix + 1, iy, iz, seed);
  const n010 = hash3(ix, iy + 1, iz, seed);
  const n110 = hash3(ix + 1, iy + 1, iz, seed);
  const n001 = hash3(ix, iy, iz + 1, seed);
  const n101 = hash3(ix + 1, iy, iz + 1, seed);
  const n011 = hash3(ix, iy + 1, iz + 1, seed);
  const n111 = hash3(ix + 1, iy + 1, iz + 1, seed);
  const nx00 = n000 + (n100 - n000) * ux;
  const nx10 = n010 + (n110 - n010) * ux;
  const nx01 = n001 + (n101 - n001) * ux;
  const nx11 = n011 + (n111 - n011) * ux;
  const nxy0 = nx00 + (nx10 - nx00) * uy;
  const nxy1 = nx01 + (nx11 - nx01) * uy;
  return nxy0 + (nxy1 - nxy0) * uz;
}

function fbm3(x, y, z, seed, octaves = 4) {
  let sum = 0, amp = 0.5, freq = 1.0, norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += noise3(x * freq, y * freq, z * freq, seed + i * 37) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.04;
  }
  return sum / norm;
}

function writeMix(r0, g0, b0, r1, g1, b1, t) {
  const k = t < 0 ? 0 : t > 1 ? 1 : t;
  _surf[0] = (r0 + (r1 - r0) * k + 0.5) | 0;
  _surf[1] = (g0 + (g1 - g0) * k + 0.5) | 0;
  _surf[2] = (b0 + (b1 - b0) * k + 0.5) | 0;
}

function samplePlanetSurface(tierId, sx, sy, sz, u, v, seed, craters) {
  _surf[0] = 180; _surf[1] = 180; _surf[2] = 180; _surf[3] = 0.5; _surf[4] = 200;

  if (tierId === 'moon' || tierId === 'mercury') {
    let n = fbm3(sx * 3.2, sy * 3.2, sz * 3.2, seed, 4);
    for (let c = 0; c < craters.length; c++) {
      const cr = craters[c];
      const dx = sx - cr.x, dy = sy - cr.y, dz = sz - cr.z;
      const distSq = dx * dx + dy * dy + dz * dz;
      if (distSq < cr.maxDistSq) {
        const dist = Math.sqrt(distSq) * cr.invRad;
        n += dist < 0.82 ? -(0.82 - dist) * 0.34 : (1.15 - dist) * 0.28;
      }
    }
    n = n < 0 ? 0 : n > 1 ? 1 : n;
    _surf[3] = n;
    if (tierId === 'mercury') {
      if (n < 0.5) writeMix(76, 66, 58, 138, 124, 110, n * 2);
      else writeMix(138, 124, 110, 188, 175, 158, (n - 0.5) * 2);
    } else if (n < 0.5) writeMix(92, 95, 104, 162, 165, 174, n * 2);
    else writeMix(162, 165, 174, 216, 219, 228, (n - 0.5) * 2);
  } else if (tierId === 'mars') {
    const n = fbm3(sx * 3.0, sy * 3.0, sz * 3.0, seed, 4);
    _surf[3] = n;
    if (Math.abs(sy) + (n - 0.5) * 0.14 > 0.88) { _surf[0] = 242; _surf[1] = 245; _surf[2] = 250; }
    else if (n < 0.48) writeMix(112, 38, 18, 186, 74, 38, n / 0.48);
    else writeMix(186, 74, 38, 234, 128, 76, (n - 0.48) / 0.52);
  } else if (tierId === 'venus') {
    const warp = fbm3(sx * 2.5, sy * 2.5, sz * 2.5, seed, 3);
    const swirl = fbm3(sx * 2.2 + warp * 1.4, sy * 5.0, sz * 2.2 - warp * 1.4, seed + 55, 4);
    writeMix(184, 132, 58, 248, 224, 166, swirl);
  } else if (tierId === 'earth') {
    const cont = fbm3(sx * 2.3, sy * 2.3, sz * 2.3, seed, 5);
    if (Math.abs(sy) + (cont - 0.5) * 0.16 > 0.87) {
      _surf[0] = 240; _surf[1] = 248; _surf[2] = 255; _surf[3] = 0.72; _surf[4] = 190;
    } else if (cont < 0.50) {
      writeMix(12, 46, 120, 34, 134, 214, Math.pow(cont * 2, 2.2));
      _surf[3] = 0.25; _surf[4] = 65;
    } else {
      const elev = (cont - 0.50) * 2;
      _surf[3] = 0.55 + elev * 0.45; _surf[4] = 225;
      if (elev < 0.12) { _surf[0] = 210; _surf[1] = 195; _surf[2] = 140; }
      else if (elev < 0.62) writeMix(34, 128, 56, 84, 158, 66, fbm3(sx * 6.0, sy * 6.0, sz * 6.0, seed + 91, 3));
      else writeMix(126, 114, 98, 235, 240, 246, (elev - 0.62) / 0.38);
    }
  } else if (tierId === 'neptune' || tierId === 'uranus') {
    const wNoise = fbm3(sx * 2.4, sy * 5.5, sz * 2.4, seed, 4);
    const band = 0.5 + 0.5 * Math.sin(sy * 12 + wNoise * 3.5);
    if (tierId === 'neptune') writeMix(22, 56, 168, 98, 178, 250, band * 0.7 + wNoise * 0.3);
    else writeMix(84, 198, 224, 198, 246, 255, band * 0.55 + wNoise * 0.45);
  } else if (tierId === 'saturn') {
    const turb = fbm3(sx * 2.0, sy * 6.5, sz * 2.0, seed, 3);
    const band = 0.5 + 0.5 * Math.sin(sy * 18 + turb * 2.2);
    writeMix(194, 158, 96, 248, 232, 188, band * 0.75 + turb * 0.25);
  } else if (tierId === 'jupiter') {
    const warp = fbm3(sx * 2.6, sy * 4.0, sz * 2.6, seed, 4);
    const band = 0.5 + 0.5 * Math.sin(sy * 22 + warp * 4.2);
    if (band < 0.45) writeMix(150, 74, 40, 208, 138, 86, band / 0.45);
    else writeMix(208, 138, 86, 244, 228, 206, (band - 0.45) / 0.55);
    const dx = (u - 0.62) * 3.6, dy = (v - 0.63) * 6.4;
    const gDistSq = dx * dx + dy * dy;
    if (gDistSq < 0.1764) writeMix(_surf[0], _surf[1], _surf[2], 196, 56, 34, Math.pow(1 - Math.sqrt(gDistSq) / 0.42, 0.7));
  } else if (tierId === 'sun') {
    const gran = fbm3(sx * 5.2, sy * 5.2, sz * 5.2, seed, 4);
    if (gran < 0.45) writeMix(220, 62, 0, 255, 152, 16, gran / 0.45);
    else writeMix(255, 152, 16, 255, 246, 175, (gran - 0.45) / 0.55);
  } else if (tierId === 'supernova') {
    const neb = fbm3(sx * 4.2, sy * 4.2, sz * 4.2, seed, 4);
    if (neb < 0.5) writeMix(126, 34, 206, 56, 189, 248, neb * 2);
    else writeMix(56, 189, 248, 255, 255, 255, (neb - 0.5) * 2);
  }
}

function buildSphericalPlanetMaps(value) {
  const tier = getTier(value);
  const w = MAP_W, h = MAP_H;
  const seed = value * 131 + 17;

  const colCanvas = document.createElement('canvas');
  colCanvas.width = w; colCanvas.height = h;
  const colCtx = colCanvas.getContext('2d');
  const colImg = colCtx.createImageData(w, h);
  const colData = colImg.data;

  const bumpCanvas = tier.bumpScale ? document.createElement('canvas') : null;
  if (bumpCanvas) { bumpCanvas.width = w; bumpCanvas.height = h; }
  const bumpCtx = bumpCanvas ? bumpCanvas.getContext('2d') : null;
  const bumpImg = bumpCtx ? bumpCtx.createImageData(w, h) : null;
  const bumpData = bumpImg ? bumpImg.data : null;

  const roughCanvas = tier.id === 'earth' ? document.createElement('canvas') : null;
  if (roughCanvas) { roughCanvas.width = w; roughCanvas.height = h; }
  const roughCtx = roughCanvas ? roughCanvas.getContext('2d') : null;
  const roughImg = roughCtx ? roughCtx.createImageData(w, h) : null;
  const roughData = roughImg ? roughImg.data : null;

  const craters = [];
  if (tier.id === 'moon' || tier.id === 'mercury') {
    const count = tier.id === 'mercury' ? 28 : 20;
    for (let i = 0; i < count; i++) {
      const a = hash3(i, 1, 2, seed) * Math.PI * 2;
      const z = hash3(i, 3, 4, seed) * 2 - 1;
      const rxy = Math.sqrt(Math.max(0, 1 - z * z));
      const rad = 0.14 + hash3(i, 5, 6, seed) * 0.22;
      const maxD = 1.15 * rad;
      craters.push({ x: rxy * Math.cos(a), y: z, z: rxy * Math.sin(a), invRad: 1 / rad, maxDistSq: maxD * maxD });
    }
  }

  for (let py = 0; py < h; py++) {
    const v = (py + 0.5) / h;
    const theta = v * Math.PI;
    const sinT = Math.sin(theta), cosT = Math.cos(theta);
    const rowOff = py * w;
    for (let px = 0; px < w; px++) {
      samplePlanetSurface(tier.id, sinT * COS_PHI[px], cosT, sinT * SIN_PHI[px], (px + 0.5) / w, v, seed, craters);
      const idx = (rowOff + px) * 4;
      colData[idx] = _surf[0]; colData[idx + 1] = _surf[1]; colData[idx + 2] = _surf[2]; colData[idx + 3] = 255;
      if (bumpData) {
        const b = (_surf[3] * 255 + 0.5) | 0;
        bumpData[idx] = bumpData[idx + 1] = bumpData[idx + 2] = b; bumpData[idx + 3] = 255;
      }
      if (roughData) {
        roughData[idx] = roughData[idx + 1] = roughData[idx + 2] = _surf[4]; roughData[idx + 3] = 255;
      }
    }
  }

  colCtx.putImageData(colImg, 0, 0);
  if (bumpCtx && bumpImg) bumpCtx.putImageData(bumpImg, 0, 0);
  if (roughCtx && roughImg) roughCtx.putImageData(roughImg, 0, 0);
  return { colCanvas, bumpCanvas, roughCanvas };
}

function getEarthCloudMaterial() {
  return getSharedMat('pl_earth_clouds_mat', () => {
    const tex = getSharedTex('pl_earth_clouds_tex', () => {
      const w = MAP_W, h = MAP_H;
      const canvas = document.createElement('canvas');
      canvas.width = w; canvas.height = h;
      const ctx = canvas.getContext('2d');
      const img = ctx.createImageData(w, h);
      const data = img.data;
      for (let py = 0; py < h; py++) {
        const theta = ((py + 0.5) / h) * Math.PI;
        const sinT38 = Math.sin(theta) * 3.8, cosT38 = Math.cos(theta) * 3.8;
        const rowOff = py * w;
        for (let px = 0; px < w; px++) {
          const n = fbm3(sinT38 * COS_PHI[px], cosT38, sinT38 * SIN_PHI[px], 709, 4);
          const alpha = n > 0.54 ? Math.min(220, (((n - 0.54) / 0.30) * 235 + 0.5) | 0) : 0;
          const idx = (rowOff + px) * 4;
          data[idx] = data[idx + 1] = data[idx + 2] = 255; data[idx + 3] = alpha;
        }
      }
      ctx.putImageData(img, 0, 0);
      const t = new THREE.CanvasTexture(canvas);
      t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = THREE.RepeatWrapping;
      t.needsUpdate = true;
      return t;
    });
    return new THREE.MeshStandardMaterial({ map: tex, transparent: true, opacity: 0.85, roughness: 0.9, depthWrite: false });
  });
}

function getFresnelMaterial(hexColor, power = 3.2, intensity = 0.85) {
  const key = `pl_fresnel_${hexColor}_${power}_${intensity}`;
  return getSharedMat(key, () => new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(hexColor) },
      uPower: { value: power },
      uIntensity: { value: intensity }
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uPower;
      uniform float uIntensity;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        float rim = 1.0 - max(dot(vNormal, vViewDir), 0.0);
        gl_FragColor = vec4(uColor, pow(rim, uPower) * uIntensity);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  }));
}

function getPlanetMaterial(value) {
  const tier = getTier(value);
  return getSharedMat(`pl_mat_${tier.id}`, () => {
    if (tier.id === 'black_hole') return new THREE.MeshBasicMaterial({ color: 0x020204 });

    const { colCanvas, bumpCanvas, roughCanvas } = buildSphericalPlanetMaps(value);
    const map = getSharedTex(`pl_tex_${tier.id}`, () => {
      const tex = new THREE.CanvasTexture(colCanvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = THREE.RepeatWrapping;
      tex.needsUpdate = true;
      return tex;
    });

    const props = { map, roughness: roughCanvas ? 1.0 : tier.roughness, metalness: 0.06 };
    if (bumpCanvas) {
      props.bumpMap = getSharedTex(`pl_bump_${tier.id}`, () => {
        const bt = new THREE.CanvasTexture(bumpCanvas);
        bt.wrapS = THREE.RepeatWrapping;
        bt.needsUpdate = true;
        return bt;
      });
      props.bumpScale = tier.bumpScale;
    }
    if (roughCanvas) {
      props.roughnessMap = getSharedTex(`pl_rough_${tier.id}`, () => {
        const rt = new THREE.CanvasTexture(roughCanvas);
        rt.wrapS = THREE.RepeatWrapping;
        rt.needsUpdate = true;
        return rt;
      });
    }
    if (tier.emissiveIntensity) {
      props.emissive = new THREE.Color(0xFFFFFF);
      props.emissiveMap = map;
      props.emissiveIntensity = tier.emissiveIntensity;
    }
    return new THREE.MeshStandardMaterial(props);
  });
}

function getRadialRingGeometry(innerR, outerR, segs) {
  const key = `pl_ring_geo_${innerR.toFixed(3)}_${outerR.toFixed(3)}_${segs}`;
  return getSharedGeo(key, () => {
    const geo = new THREE.RingGeometry(innerR, outerR, segs, 1);
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    const v3 = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v3.fromBufferAttribute(pos, i);
      const u = THREE.MathUtils.clamp((v3.length() - innerR) / Math.max(0.0001, outerR - innerR), 0, 1);
      const angle = (Math.atan2(v3.y, v3.x) + Math.PI) / (Math.PI * 2);
      uv.setXY(i, u, angle);
    }
    uv.needsUpdate = true;
    return geo;
  });
}

function getRingMaterial(style, additive = false) {
  return getSharedMat(`pl_ring_mat_${style}`, () => {
    const tex = getSharedTex(`pl_ring_tex_${style}`, () => {
      const w = 256, h = style === 'accretion' ? 64 : 8;
      const canvas = document.createElement('canvas');
      canvas.width = w; canvas.height = h;
      const ctx = canvas.getContext('2d');
      const grad = ctx.createLinearGradient(0, 0, w, 0);

      if (style === 'saturn') {
        grad.addColorStop(0.00, 'rgba(230,201,138,0.0)');
        grad.addColorStop(0.08, 'rgba(196,164,110,0.45)');
        grad.addColorStop(0.22, 'rgba(232,206,154,0.82)');
        grad.addColorStop(0.45, 'rgba(248,234,196,0.92)');
        grad.addColorStop(0.57, 'rgba(205,172,110,0.85)');
        grad.addColorStop(0.62, 'rgba(20,16,12,0.06)');
        grad.addColorStop(0.68, 'rgba(236,214,164,0.82)');
        grad.addColorStop(0.84, 'rgba(210,180,124,0.58)');
        grad.addColorStop(0.95, 'rgba(190,158,104,0.28)');
        grad.addColorStop(1.00, 'rgba(190,158,104,0.0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
      } else if (style === 'accretion') {
        grad.addColorStop(0.00, 'rgba(255,255,255,0.0)');
        grad.addColorStop(0.09, 'rgba(255,252,235,1.0)');
        grad.addColorStop(0.24, 'rgba(255,204,64,0.96)');
        grad.addColorStop(0.54, 'rgba(255,102,0,0.80)');
        grad.addColorStop(0.84, 'rgba(176,24,0,0.35)');
        grad.addColorStop(1.00, 'rgba(100,0,0,0.0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 18; i++) {
          ctx.fillStyle = i % 2 === 0 ? 'rgba(255,245,200,0.28)' : 'rgba(120,20,0,0.24)';
          ctx.fillRect(20 + (i * 11) % 180, (i * 7) % h, 26 + (i % 4) * 14, 2);
        }
      } else {
        grad.addColorStop(0.00, 'rgba(186,230,253,0.0)');
        grad.addColorStop(0.32, 'rgba(186,230,253,0.55)');
        grad.addColorStop(0.68, 'rgba(224,242,254,0.48)');
        grad.addColorStop(1.00, 'rgba(186,230,253,0.0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
      }

      const t = new THREE.CanvasTexture(canvas);
      t.colorSpace = THREE.SRGBColorSpace;
      t.wrapT = THREE.RepeatWrapping;
      t.needsUpdate = true;
      return t;
    });

    return new THREE.MeshBasicMaterial({
      map: tex, transparent: true, side: THREE.DoubleSide, depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending
    });
  });
}

function drawRoundedRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function getLabelSpriteMaterial(labelText, accentHex, depthTest = false, isBomb = false) {
  const key = `${labelText}_${isBomb ? 'b' : (accentHex || 'w')}_${depthTest ? 'd' : 'n'}`;
  return getSharedMat(`pl_label_mat_${key}`, () => {
    const tex = getSharedTex(`pl_label_tex_${labelText}_${isBomb ? 'b' : (accentHex || 'w')}`, () => {
      const canvas = document.createElement('canvas');
      canvas.width = 160; canvas.height = 76;
      const ctx = canvas.getContext('2d');
      const text = String(labelText);

      drawRoundedRectPath(ctx, 14, 12, 132, 52, 22);
      ctx.fillStyle = isBomb ? 'rgba(127, 29, 29, 0.90)' : 'rgba(8, 12, 22, 0.82)';
      ctx.fill();
      ctx.strokeStyle = isBomb ? '#EF4444' : (accentHex || 'rgba(255, 255, 255, 0.55)');
      ctx.lineWidth = 3.5;
      ctx.stroke();

      const fontSize = text.length >= 4 ? 30 : text.length === 3 ? 36 : 40;
      ctx.font = `900 ${fontSize}px "Outfit", "Be Vietnam Pro", sans-serif`;
      ctx.fillStyle = text === '★' ? '#FDE047' : isBomb ? '#FECACA' : '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, 80, 39);

      const t = new THREE.CanvasTexture(canvas);
      t.colorSpace = THREE.SRGBColorSpace;
      t.needsUpdate = true;
      return t;
    });
    return new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest, depthWrite: false });
  });
}

function getSphereGeometry(radius, quality) {
  const segs = quality === 'low' ? 18 : 28;
  return getSharedGeo(`pl_sph_${radius.toFixed(3)}_${segs}`, () => new THREE.SphereGeometry(radius, segs, segs));
}

export function createPlanetaryTileMesh(value, { radius = 0.62, maxRingOuter = 0.86, quality = 'medium', showLabel = true, isWildcard = false, isBomb = false, bombCountdown = 0, depthTestLabel = false } = {}) {
  const group = new THREE.Group();
  const effVal = isWildcard ? 4096 : value;
  const tier = getTier(effVal);
  const bodyRadius = radius * (tier.bodyScale ?? 1.0);

  // Clone material per tile so Tile3D.disposeClonedMaterials & setSliceDim stay isolated per instance
  const planet = new THREE.Mesh(getSphereGeometry(bodyRadius, quality), getPlanetMaterial(effVal).clone());
  planet.name = 'planet_body';
  planet.castShadow = tier.id !== 'sun' && tier.id !== 'supernova' && tier.id !== 'black_hole';
  planet.receiveShadow = true;
  group.add(planet);

  let clouds = null;
  if (tier.clouds) {
    clouds = new THREE.Mesh(getSphereGeometry(bodyRadius * 1.028, quality), getEarthCloudMaterial().clone());
    clouds.name = 'planet_clouds';
    group.add(clouds);
  }

  if (tier.atmosphere) {
    const atmo = new THREE.Mesh(
      getSphereGeometry(bodyRadius * 1.06, quality),
      getFresnelMaterial(tier.atmosphere, 3.0, 0.78).clone()
    );
    group.add(atmo);
  }

  let ring = null;
  if (tier.ring) {
    const ringSegs = quality === 'low' ? 32 : 48;
    const outerR = Math.min(bodyRadius * tier.ring.outer, maxRingOuter);
    const innerR = Math.min(bodyRadius * tier.ring.inner, outerR * 0.72);
    ring = new THREE.Mesh(getRadialRingGeometry(innerR, outerR, ringSegs), getRingMaterial(tier.ring.style, Boolean(tier.ring.additive)).clone());
    ring.rotation.x = tier.ring.tiltX;
    ring.rotation.y = 0.22;
    ring.name = 'planet_ring';
    group.add(ring);
  }

  let halo = null;
  if (tier.fresnelGlow) {
    const glowScale = tier.photonRing ? 1.12 : 1.18;
    const glowPower = tier.photonRing ? 2.2 : 2.6;
    halo = new THREE.Mesh(
      getSphereGeometry(bodyRadius * glowScale, quality),
      getFresnelMaterial(tier.fresnelGlow, glowPower, tier.photonRing ? 1.35 : 1.05).clone()
    );
    halo.name = 'planet_halo';
    group.add(halo);
  }

  if (showLabel) {
    const labelText = isWildcard ? '★' : (isBomb ? `💣${bombCountdown}` : String(value));
    const sprite = new THREE.Sprite(getLabelSpriteMaterial(labelText, tier.accent, depthTestLabel, isBomb).clone());
    sprite.renderOrder = depthTestLabel ? 30 : 120;
    sprite.scale.set(radius * 1.28, radius * 0.62, 1);
    sprite.position.y = radius * 1.12;
    group.add(sprite);
  }

  group.userData.tileStyle = 'planetary_evolution';
  group.userData.tierId = tier.id;
  group.userData.spinSpeed = tier.spin;
  group.userData.animTime = 0;
  group.userData._body = planet;
  group.userData._clouds = clouds;
  group.userData._ring = ring;
  group.userData._halo = halo;
  return group;
}

export function updatePlanetaryTileMesh(group, dt) {
  if (!group) return;
  const ud = group.userData;
  ud.animTime = (ud.animTime || 0) + dt;
  if (ud._body) ud._body.rotation.y += dt * (ud.spinSpeed ?? 0.35);
  if (ud._clouds) ud._clouds.rotation.y += dt * 0.52;
  if (ud._ring && ud.tierId === 'black_hole') ud._ring.rotation.z += dt * 1.9;
  if (ud._halo) ud._halo.scale.setScalar(1 + 0.04 * Math.sin(ud.animTime * 4));
}

export function disposePlanetaryCache() {
  for (const mat of cache.materials.values()) mat.dispose();
  cache.materials.clear();
  for (const tex of cache.textures.values()) tex.dispose();
  cache.textures.clear();
  for (const geo of cache.geometries.values()) geo.dispose();
  cache.geometries.clear();
}
