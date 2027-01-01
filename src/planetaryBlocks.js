import * as THREE from 'three';

/**
 * Cinema-Grade Procedural 3D Planetary & Cosmic Tiles for 3D 2048 & Hypercube.
 * - Contrast-stretched 3D spherical fBM + ridged multifractal noise at 512x256
 *   (256x128 on low quality; zero longitude seam, zero polar pinching).
 * - Dual-layer GLSL Fresnel atmosphere (FrontSide Rayleigh rim + BackSide outer halo).
 * - Earth with glossy ocean / matte land roughnessMap + independent 3D cloud shell.
 * - Saturn multi-band Cassini ring, Uranus ice ring, and Interstellar Gargantua
 *   Black Hole with spinning plasma accretion disk + gravitational lensing arch.
 * - Zero-alloc surface sampler, trig LUTs, shared GPU caches, and per-tile cloned
 *   materials for safe Tile3D disposal & 3x3x3 slice dimming.
 */

export const PLANETARY_TIERS = Object.freeze({
  2:    { id: 'moon',       name: 'Moon',       accent: '#CBD5E1', roughness: 0.94, bumpScale: 0.022, spin: 0.22 },
  4:    { id: 'mercury',    name: 'Mercury',    accent: '#C4B09B', roughness: 0.92, bumpScale: 0.024, spin: 0.25 },
  8:    { id: 'mars',       name: 'Mars',       accent: '#EA7347', roughness: 0.86, bumpScale: 0.020, spin: 0.30, atmosphere: '#FF7846', atmoIntensity: 0.45 },
  16:   { id: 'venus',      name: 'Venus',      accent: '#F5CE82', roughness: 0.58, spin: -0.20, atmosphere: '#FFC456', atmoIntensity: 0.65 },
  32:   { id: 'earth',      name: 'Earth',      accent: '#38BDF8', roughness: 0.52, bumpScale: 0.014, spin: 0.36, tiltZ: 0.38, clouds: true, atmosphere: '#38BDF8', atmoIntensity: 0.82 },
  64:   { id: 'neptune',    name: 'Neptune',    accent: '#60A5FA', roughness: 0.44, spin: 0.44, atmosphere: '#3B82F6', atmoIntensity: 0.80 },
  128:  { id: 'uranus',     name: 'Uranus',     accent: '#7DD3FC', roughness: 0.40, spin: 0.34, bodyScale: 0.80, tiltZ: 1.25, atmosphere: '#67E8F9', atmoIntensity: 0.72, ring: { inner: 1.22, outer: 1.42, style: 'ice', tiltX: 1.44 } },
  256:  { id: 'saturn',     name: 'Saturn',     accent: '#F5D89C', roughness: 0.50, spin: 0.42, bodyScale: 0.68, tiltZ: 0.36, atmosphere: '#FDE68A', atmoIntensity: 0.35, ring: { inner: 1.22, outer: 1.72, style: 'saturn', tiltX: 1.16 } },
  512:  { id: 'jupiter',    name: 'Jupiter',    accent: '#E8A56E', roughness: 0.52, spin: 0.52, atmosphere: '#FDBA74', atmoIntensity: 0.32 },
  1024: { id: 'sun',        name: 'Sun',        accent: '#FBBF24', roughness: 0.16, spin: 0.24, emissiveIntensity: 1.45, fresnelGlow: '#FF9E1B' },
  2048: { id: 'black_hole', name: 'Black Hole', accent: '#FF8A1A', roughness: 0.04, spin: 0.90, bodyScale: 0.64, ring: { inner: 1.15, outer: 1.82, style: 'accretion', tiltX: 1.22, additive: true }, fresnelGlow: '#FFB703', photonRing: true },
  4096: { id: 'supernova',  name: 'Supernova',  accent: '#D8B4FE', roughness: 0.14, spin: 0.70, emissiveIntensity: 1.55, fresnelGlow: '#B56BFF' }
});

const cache = {
  textures: new Map(),
  materials: new Map(),
  geometries: new Map()
};

const trigLutCache = new Map();
// Reusable 5-slot pixel output [r, g, b, heightVal, roughVal] — zero per-pixel heap allocations
const _surf = [0, 0, 0, 0.5, 200];

const FRESNEL_VERT = `
  varying vec3 vNormal;
  varying vec3 vViewDir;
  void main() {
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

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

// Precomputed equirectangular longitude trig LUT per width (eliminates 262k sin/cos calls per 512x256 map)
function getTrigLut(w) {
  let lut = trigLutCache.get(w);
  if (!lut) {
    const cosPhi = new Float32Array(w);
    const sinPhi = new Float32Array(w);
    for (let i = 0; i < w; i++) {
      const phi = ((i + 0.5) / w) * Math.PI * 2;
      cosPhi[i] = Math.cos(phi);
      sinPhi[i] = Math.sin(phi);
    }
    lut = { cosPhi, sinPhi };
    trigLutCache.set(w, lut);
  }
  return lut;
}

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
  const c000 = hash3(ix, iy, iz, seed);
  const c100 = hash3(ix + 1, iy, iz, seed);
  const c010 = hash3(ix, iy + 1, iz, seed);
  const c110 = hash3(ix + 1, iy + 1, iz, seed);
  const c001 = hash3(ix, iy, iz + 1, seed);
  const c101 = hash3(ix + 1, iy, iz + 1, seed);
  const c011 = hash3(ix, iy + 1, iz + 1, seed);
  const c111 = hash3(ix + 1, iy + 1, iz + 1, seed);
  const x00 = c000 + (c100 - c000) * ux;
  const x10 = c010 + (c110 - c010) * ux;
  const x01 = c001 + (c101 - c001) * ux;
  const x11 = c011 + (c111 - c011) * ux;
  const xy0 = x00 + (x10 - x00) * uy;
  const xy1 = x01 + (x11 - x01) * uy;
  return xy0 + (xy1 - xy0) * uz;
}

// Contrast-stretched 3D fBM so multi-octave averages retain full [0, 1] dynamic range
function fbm3(x, y, z, seed, octaves = 5) {
  let sum = 0, amp = 0.5, freq = 1.0, norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += noise3(x * freq, y * freq, z * freq, seed + i * 37) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.07;
  }
  const stretched = (sum / norm - 0.27) / 0.46;
  return stretched < 0 ? 0 : stretched > 1 ? 1 : stretched;
}

function writeMix(r0, g0, b0, r1, g1, b1, t) {
  const k = t < 0 ? 0 : t > 1 ? 1 : t;
  _surf[0] = (r0 + (r1 - r0) * k + 0.5) | 0;
  _surf[1] = (g0 + (g1 - g0) * k + 0.5) | 0;
  _surf[2] = (b0 + (b1 - b0) * k + 0.5) | 0;
}

function sampleTerrestrialSurface(tierId, sx, sy, sz, seed, craters) {
  if (tierId === 'moon' || tierId === 'mercury') {
    const maria = fbm3(sx * 1.9, sy * 1.9, sz * 1.9, seed, 4);
    const detail = fbm3(sx * 5.4, sy * 5.4, sz * 5.4, seed + 41, 4);
    let n = maria * 0.65 + detail * 0.35;
    for (let c = 0; c < craters.length; c++) {
      const cr = craters[c];
      const dx = sx - cr.x, dy = sy - cr.y, dz = sz - cr.z;
      const distSq = dx * dx + dy * dy + dz * dz;
      if (distSq < cr.maxDistSq) {
        const dist = Math.sqrt(distSq) * cr.invRad;
        n += dist < 0.82 ? -(0.82 - dist) * 0.52 : (1.12 - dist) * 0.44;
      }
    }
    n = n < 0 ? 0 : n > 1 ? 1 : n;
    _surf[3] = n;
    if (tierId === 'mercury') {
      if (n < 0.46) writeMix(72, 58, 48, 148, 128, 110, n / 0.46);
      else writeMix(148, 128, 110, 214, 196, 176, (n - 0.46) / 0.54);
    } else if (n < 0.46) writeMix(78, 82, 92, 156, 160, 170, n / 0.46);
    else writeMix(156, 160, 170, 232, 234, 240, (n - 0.46) / 0.54);
    return;
  }

  if (tierId === 'mars') {
    const base = fbm3(sx * 2.6, sy * 2.6, sz * 2.6, seed, 5);
    if (Math.abs(sy) + (base - 0.5) * 0.16 > 0.87) {
      _surf[0] = 245; _surf[1] = 248; _surf[2] = 252; _surf[3] = base;
      return;
    }
    const ridge = 1.0 - Math.abs(fbm3(sx * 4.5, sy * 4.5, sz * 4.5, seed + 23, 3) * 2.0 - 1.0);
    const n = Math.max(0, Math.min(1, base * 0.75 + ridge * 0.25));
    _surf[3] = n;
    if (n < 0.42) writeMix(96, 30, 16, 192, 74, 36, n / 0.42);
    else writeMix(192, 74, 36, 244, 146, 86, (n - 0.42) / 0.58);
    return;
  }

  if (tierId === 'venus') {
    const w1 = fbm3(sx * 2.2, sy * 2.2, sz * 2.2, seed, 4);
    const swirl = fbm3(sx * 2.4 + w1 * 1.8, sy * 4.8, sz * 2.4 - w1 * 1.8, seed + 55, 5);
    if (swirl < 0.48) writeMix(168, 102, 34, 234, 184, 96, swirl / 0.48);
    else writeMix(234, 184, 96, 255, 238, 192, (swirl - 0.48) / 0.52);
    return;
  }

  // Earth: polar ice, glossy ocean, matte continents with lazy forest detail
  const cont = fbm3(sx * 2.2, sy * 2.2, sz * 2.2, seed, 5);
  if (Math.abs(sy) + (cont - 0.5) * 0.16 > 0.87) {
    _surf[0] = 242; _surf[1] = 248; _surf[2] = 255; _surf[3] = 0.72; _surf[4] = 185;
  } else if (cont < 0.50) {
    writeMix(8, 38, 118, 26, 136, 224, Math.pow(cont * 2.0, 1.8));
    _surf[3] = 0.22; _surf[4] = 52;
  } else {
    const elev = (cont - 0.50) * 2.0;
    _surf[3] = 0.52 + elev * 0.48; _surf[4] = 228;
    if (elev < 0.14) writeMix(220, 202, 146, 52, 144, 62, elev / 0.14);
    else if (elev < 0.62) writeMix(32, 122, 52, 116, 152, 68, fbm3(sx * 6.5, sy * 6.5, sz * 6.5, seed + 91, 4));
    else writeMix(136, 118, 96, 244, 248, 252, (elev - 0.62) / 0.38);
  }
}

function sampleGiantOrStarSurface(tierId, sx, sy, sz, u, v, seed) {
  if (tierId === 'neptune') {
    const wn = fbm3(sx * 2.5, sy * 5.2, sz * 2.5, seed, 4);
    const band = 0.5 + 0.5 * Math.sin(sy * 13.0 + wn * 3.4);
    writeMix(14, 42, 168, 86, 174, 255, band * 0.65 + wn * 0.35);
    const ddx = (u - 0.34) * 4.2, ddy = (v - 0.58) * 7.2;
    const dDistSq = ddx * ddx + ddy * ddy;
    if (dDistSq < 0.2025) writeMix(_surf[0], _surf[1], _surf[2], 10, 22, 92, 1.0 - Math.sqrt(dDistSq) / 0.45);
    return;
  }

  if (tierId === 'uranus') {
    const wn = fbm3(sx * 2.2, sy * 4.5, sz * 2.2, seed, 3);
    const band = 0.5 + 0.5 * Math.sin(sy * 9.0 + wn * 2.0);
    writeMix(62, 188, 218, 196, 248, 255, band * 0.55 + wn * 0.45);
    return;
  }

  if (tierId === 'saturn') {
    const wn = fbm3(sx * 2.0, sy * 7.0, sz * 2.0, seed, 4);
    const b1 = 0.5 + 0.5 * Math.sin(sy * 20.0 + wn * 2.2);
    const b2 = 0.5 + 0.5 * Math.cos(sy * 11.0 - wn * 1.6);
    writeMix(178, 138, 78, 250, 232, 182, b1 * 0.6 + b2 * 0.4);
    return;
  }

  if (tierId === 'jupiter') {
    const warp = fbm3(sx * 2.6, sy * 3.8, sz * 2.6, seed, 5);
    const band = 0.5 + 0.5 * Math.sin(sy * 24.0 + warp * 4.8);
    const band2 = 0.5 + 0.5 * Math.sin(sy * 10.0 - warp * 2.4);
    if (band < 0.42) writeMix(136, 56, 28, 214, 132, 74, band / 0.42);
    else writeMix(214, 132, 74, 248, 234, 210, (band - 0.42) / 0.58);
    writeMix(_surf[0], _surf[1], _surf[2], 186, 108, 62, band2 * 0.25);
    // Great Red Spot with warm collar (early-out outside r = 0.9 where exp < 1e-7)
    const gdx = (u - 0.62) * 3.6, gdy = (v - 0.62) * 6.4;
    const gDistSq = gdx * gdx + gdy * gdy;
    if (gDistSq < 0.81) {
      const gDist = Math.sqrt(gDistSq);
      if (gDist < 0.45) writeMix(_surf[0], _surf[1], _surf[2], 196, 48, 24, Math.pow(1 - gDist / 0.45, 0.75));
      const dCollar = gDist - 0.26;
      const collar = Math.exp(-(dCollar * dCollar) / 0.025);
      writeMix(_surf[0], _surf[1], _surf[2], 252, 168, 104, collar * 0.42);
    }
    return;
  }

  if (tierId === 'sun') {
    const g1 = fbm3(sx * 5.5, sy * 5.5, sz * 5.5, seed, 5);
    const g2 = 1.0 - Math.abs(fbm3(sx * 8.0, sy * 8.0, sz * 8.0, seed + 19, 3) * 2.0 - 1.0);
    const n = Math.max(0, Math.min(1, g1 * 0.7 + g2 * 0.3));
    if (n < 0.42) writeMix(210, 44, 0, 255, 144, 10, n / 0.42);
    else writeMix(255, 144, 10, 255, 250, 190, (n - 0.42) / 0.58);
    return;
  }

  if (tierId === 'supernova') {
    const neb = fbm3(sx * 4.2, sy * 4.2, sz * 4.2, seed, 5);
    if (neb < 0.45) writeMix(98, 24, 196, 42, 186, 255, neb / 0.45);
    else writeMix(42, 186, 255, 255, 255, 255, (neb - 0.45) / 0.55);
  }
}

function buildSphericalPlanetMaps(canonicalVal, quality) {
  const tier = getTier(canonicalVal);
  const w = quality === 'low' ? 256 : 512;
  const h = quality === 'low' ? 128 : 256;
  const seed = canonicalVal * 131 + 17;
  const { cosPhi, sinPhi } = getTrigLut(w);
  const isTerrestrial = tier.id === 'moon' || tier.id === 'mercury' || tier.id === 'mars' || tier.id === 'venus' || tier.id === 'earth';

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
    const count = tier.id === 'mercury' ? 32 : 24;
    for (let i = 0; i < count; i++) {
      const a = hash3(i, 1, 2, seed) * Math.PI * 2;
      const z = hash3(i, 3, 4, seed) * 2 - 1;
      const rxy = Math.sqrt(Math.max(0, 1 - z * z));
      const rad = 0.09 + hash3(i, 5, 6, seed) * 0.22;
      const maxD = 1.12 * rad;
      craters.push({ x: rxy * Math.cos(a), y: z, z: rxy * Math.sin(a), invRad: 1 / rad, maxDistSq: maxD * maxD });
    }
  }

  for (let py = 0; py < h; py++) {
    const v = (py + 0.5) / h;
    const theta = v * Math.PI;
    const sinT = Math.sin(theta), cosT = Math.cos(theta);
    const rowOff = py * w;
    for (let px = 0; px < w; px++) {
      _surf[0] = 180; _surf[1] = 180; _surf[2] = 180; _surf[3] = 0.5; _surf[4] = 200;
      const sx = sinT * cosPhi[px], sz = sinT * sinPhi[px];
      if (isTerrestrial) sampleTerrestrialSurface(tier.id, sx, cosT, sz, seed, craters);
      else sampleGiantOrStarSurface(tier.id, sx, cosT, sz, (px + 0.5) / w, v, seed);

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

function getEarthCloudMaterial(quality) {
  const qTag = quality === 'low' ? 'low' : 'hi';
  return getSharedMat(`pl_earth_clouds_mat_${qTag}`, () => {
    const tex = getSharedTex(`pl_earth_clouds_tex_${qTag}`, () => {
      const w = quality === 'low' ? 256 : 512;
      const h = quality === 'low' ? 128 : 256;
      const { cosPhi, sinPhi } = getTrigLut(w);
      const canvas = document.createElement('canvas');
      canvas.width = w; canvas.height = h;
      const ctx = canvas.getContext('2d');
      const img = ctx.createImageData(w, h);
      const data = img.data;
      for (let py = 0; py < h; py++) {
        const theta = ((py + 0.5) / h) * Math.PI;
        const sinT36 = Math.sin(theta) * 3.6, cosT42 = Math.cos(theta) * 4.2;
        const rowOff = py * w;
        for (let px = 0; px < w; px++) {
          const n = fbm3(sinT36 * cosPhi[px], cosT42, sinT36 * sinPhi[px], 709, 4);
          const alpha = n > 0.52 ? Math.min(230, (((n - 0.52) / 0.34) * 235 + 0.5) | 0) : 0;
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
    return new THREE.MeshStandardMaterial({ map: tex, transparent: true, opacity: 0.90, roughness: 0.92, depthWrite: false });
  });
}

// FrontSide Rayleigh rim scattering (sits right on the planet limb)
function getFresnelRimMaterial(hexColor, power = 3.2, intensity = 0.75) {
  const key = `pl_fresnel_front_${hexColor}_${power}_${intensity}`;
  return getSharedMat(key, () => new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(hexColor) },
      uPower: { value: power },
      uIntensity: { value: intensity }
    },
    vertexShader: FRESNEL_VERT,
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

// BackSide outer atmospheric halo (radiates softly outward around the planet silhouette)
function getOuterHaloMaterial(hexColor, power = 4.2, intensity = 0.85) {
  const key = `pl_fresnel_back_${hexColor}_${power}_${intensity}`;
  return getSharedMat(key, () => new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(hexColor) },
      uPower: { value: power },
      uIntensity: { value: intensity }
    },
    vertexShader: FRESNEL_VERT,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uPower;
      uniform float uIntensity;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        float rim = max(dot(-vNormal, vViewDir), 0.0);
        gl_FragColor = vec4(uColor, pow(rim, uPower) * uIntensity);
      }
    `,
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  }));
}

function getPlanetMaterial(value, quality) {
  const canonicalVal = PLANETARY_TIERS[value] ? value : (value > 4096 ? 4096 : 2);
  const tier = PLANETARY_TIERS[canonicalVal];
  const qTag = quality === 'low' ? 'low' : 'hi';
  return getSharedMat(`pl_mat_${tier.id}_${qTag}`, () => {
    if (tier.id === 'black_hole') return new THREE.MeshBasicMaterial({ color: 0x020205 });

    const { colCanvas, bumpCanvas, roughCanvas } = buildSphericalPlanetMaps(canonicalVal, quality);
    const map = getSharedTex(`pl_tex_${tier.id}_${qTag}`, () => {
      const tex = new THREE.CanvasTexture(colCanvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = THREE.RepeatWrapping;
      tex.anisotropy = 4;
      tex.needsUpdate = true;
      return tex;
    });

    const props = { map, roughness: roughCanvas ? 1.0 : tier.roughness, metalness: 0.04 };
    if (bumpCanvas) {
      props.bumpMap = getSharedTex(`pl_bump_${tier.id}_${qTag}`, () => {
        const bt = new THREE.CanvasTexture(bumpCanvas);
        bt.wrapS = THREE.RepeatWrapping;
        bt.needsUpdate = true;
        return bt;
      });
      props.bumpScale = tier.bumpScale;
    }
    if (roughCanvas) {
      props.roughnessMap = getSharedTex(`pl_rough_${tier.id}_${qTag}`, () => {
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
  return getSharedMat(`pl_ring_mat_${style}_${additive ? 1 : 0}`, () => {
    const tex = getSharedTex(`pl_ring_tex_${style}`, () => {
      const w = 256, h = style === 'accretion' ? 64 : 8;
      const canvas = document.createElement('canvas');
      canvas.width = w; canvas.height = h;
      const ctx = canvas.getContext('2d');
      const grad = ctx.createLinearGradient(0, 0, w, 0);

      if (style === 'saturn') {
        grad.addColorStop(0.00, 'rgba(230,201,138,0.0)');
        grad.addColorStop(0.08, 'rgba(196,164,110,0.48)');
        grad.addColorStop(0.22, 'rgba(236,210,158,0.86)');
        grad.addColorStop(0.45, 'rgba(252,238,200,0.95)');
        grad.addColorStop(0.57, 'rgba(208,176,114,0.88)');
        grad.addColorStop(0.62, 'rgba(18,14,10,0.05)'); // Crisp Cassini division
        grad.addColorStop(0.68, 'rgba(238,216,166,0.85)');
        grad.addColorStop(0.84, 'rgba(212,182,126,0.60)');
        grad.addColorStop(0.95, 'rgba(190,158,104,0.28)');
        grad.addColorStop(1.00, 'rgba(190,158,104,0.0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
      } else if (style === 'accretion') {
        grad.addColorStop(0.00, 'rgba(255,255,255,0.0)');
        grad.addColorStop(0.08, 'rgba(255,254,240,1.0)');
        grad.addColorStop(0.22, 'rgba(255,210,72,0.98)');
        grad.addColorStop(0.52, 'rgba(255,108,10,0.84)');
        grad.addColorStop(0.82, 'rgba(180,28,0,0.38)');
        grad.addColorStop(1.00, 'rgba(100,0,0,0.0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 22; i++) {
          ctx.fillStyle = i % 2 === 0 ? 'rgba(255,248,210,0.34)' : 'rgba(120,20,0,0.26)';
          ctx.fillRect(16 + (i * 11) % 186, (i * 7) % h, 24 + (i % 4) * 14, 2);
        }
      } else {
        grad.addColorStop(0.00, 'rgba(186,230,253,0.0)');
        grad.addColorStop(0.30, 'rgba(186,230,253,0.62)');
        grad.addColorStop(0.68, 'rgba(224,242,254,0.52)');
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
      canvas.width = 144; canvas.height = 64;
      const ctx = canvas.getContext('2d');
      const text = String(labelText);

      drawRoundedRectPath(ctx, 14, 10, 116, 44, 18);
      ctx.fillStyle = isBomb ? 'rgba(127, 29, 29, 0.90)' : 'rgba(6, 10, 20, 0.78)';
      ctx.fill();
      ctx.strokeStyle = isBomb ? '#EF4444' : (accentHex || 'rgba(255, 255, 255, 0.55)');
      ctx.lineWidth = 3;
      ctx.stroke();

      const fontSize = text.length >= 4 ? 26 : text.length === 3 ? 32 : 36;
      ctx.font = `900 ${fontSize}px "Outfit", "Be Vietnam Pro", sans-serif`;
      ctx.fillStyle = text === '★' ? '#FDE047' : isBomb ? '#FECACA' : '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, 72, 33);

      const t = new THREE.CanvasTexture(canvas);
      t.colorSpace = THREE.SRGBColorSpace;
      t.needsUpdate = true;
      return t;
    });
    return new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest, depthWrite: false });
  });
}

function getSphereGeometry(radius, quality) {
  const wSegs = quality === 'low' ? 24 : 44;
  const hSegs = quality === 'low' ? 18 : 32;
  return getSharedGeo(`pl_sph_${radius.toFixed(3)}_${wSegs}_${hSegs}`, () => new THREE.SphereGeometry(radius, wSegs, hSegs));
}

export function createPlanetaryTileMesh(value, { radius = 0.62, maxRingOuter = 0.86, quality = 'medium', showLabel = true, isWildcard = false, isBomb = false, bombCountdown = 0, depthTestLabel = false } = {}) {
  const group = new THREE.Group();
  const effVal = isWildcard ? 4096 : value;
  const tier = getTier(effVal);
  const bodyRadius = radius * (tier.bodyScale ?? 1.0);

  // Tilt pivot for authentic planetary axial tilt (Earth, Uranus, Saturn)
  const axialGroup = new THREE.Group();
  if (tier.tiltZ) axialGroup.rotation.z = tier.tiltZ;
  group.add(axialGroup);

  // Clone material per tile so Tile3D.disposeClonedMaterials & setSliceDim stay isolated per instance
  const planet = new THREE.Mesh(getSphereGeometry(bodyRadius, quality), getPlanetMaterial(effVal, quality).clone());
  planet.name = 'planet_body';
  planet.castShadow = tier.id !== 'sun' && tier.id !== 'supernova' && tier.id !== 'black_hole';
  planet.receiveShadow = true;
  axialGroup.add(planet);

  let clouds = null;
  if (tier.clouds) {
    clouds = new THREE.Mesh(getSphereGeometry(bodyRadius * 1.022, quality), getEarthCloudMaterial(quality).clone());
    clouds.name = 'planet_clouds';
    axialGroup.add(clouds);
  }

  // Dual-layer atmosphere: FrontSide Rayleigh limb rim + BackSide soft outer halo
  if (tier.atmosphere) {
    const intensity = tier.atmoIntensity ?? 0.65;
    const rimMesh = new THREE.Mesh(
      getSphereGeometry(bodyRadius * 1.015, quality),
      getFresnelRimMaterial(tier.atmosphere, 3.4, intensity * 0.75).clone()
    );
    const haloMesh = new THREE.Mesh(
      getSphereGeometry(bodyRadius * 1.13, quality),
      getOuterHaloMaterial(tier.atmosphere, 4.4, intensity * 0.90).clone()
    );
    group.add(rimMesh, haloMesh);
  }

  let ring = null;
  let lensArch = null;
  if (tier.ring) {
    const ringSegs = quality === 'low' ? 36 : 64;
    const outerR = Math.min(bodyRadius * tier.ring.outer, maxRingOuter);
    const innerR = Math.min(bodyRadius * tier.ring.inner, outerR * 0.72);
    ring = new THREE.Mesh(getRadialRingGeometry(innerR, outerR, ringSegs), getRingMaterial(tier.ring.style, Boolean(tier.ring.additive)).clone());
    ring.rotation.x = tier.ring.tiltX;
    ring.rotation.y = 0.22;
    ring.name = 'planet_ring';
    group.add(ring);

    // Interstellar Gargantua gravitational lensing light arch behind the event horizon
    if (tier.photonRing) {
      const lensOuter = Math.min(bodyRadius * 1.44, maxRingOuter);
      const lensInner = Math.min(bodyRadius * 1.04, lensOuter * 0.78);
      lensArch = new THREE.Mesh(getRadialRingGeometry(lensInner, lensOuter, ringSegs), getRingMaterial('accretion', true).clone());
      lensArch.rotation.x = 0.26;
      lensArch.name = 'planet_lens_arch';
      group.add(lensArch);
    }
  }

  // Solar corona / Black Hole photon ring / Supernova halo
  let halo = null;
  if (tier.fresnelGlow) {
    const rimGlow = new THREE.Mesh(
      getSphereGeometry(bodyRadius * (tier.photonRing ? 1.03 : 1.04), quality),
      getFresnelRimMaterial(tier.fresnelGlow, tier.photonRing ? 4.8 : 2.6, tier.photonRing ? 1.8 : 0.95).clone()
    );
    halo = new THREE.Mesh(
      getSphereGeometry(bodyRadius * (tier.photonRing ? 1.24 : 1.22), quality),
      getOuterHaloMaterial(tier.fresnelGlow, tier.photonRing ? 4.0 : 3.6, tier.photonRing ? 1.25 : 1.15).clone()
    );
    halo.name = 'planet_halo';
    group.add(rimGlow, halo);
  }

  if (showLabel) {
    const labelText = isWildcard ? '★' : (isBomb ? `💣${bombCountdown}` : String(value));
    const sprite = new THREE.Sprite(getLabelSpriteMaterial(labelText, tier.accent, depthTestLabel, isBomb).clone());
    sprite.renderOrder = depthTestLabel ? 30 : 120;
    sprite.scale.set(radius * 1.14, radius * 0.50, 1);
    sprite.position.y = depthTestLabel ? radius * 1.18 : radius * 0.96;
    group.add(sprite);
  }

  group.userData.tileStyle = 'planetary_evolution';
  group.userData.tierId = tier.id;
  group.userData.spinSpeed = tier.spin;
  group.userData.animTime = 0;
  group.userData._body = planet;
  group.userData._clouds = clouds;
  group.userData._ring = ring;
  group.userData._lensArch = lensArch;
  group.userData._halo = halo;
  return group;
}

export function updatePlanetaryTileMesh(group, dt, reduceMotion = false) {
  if (!group || reduceMotion) return;
  const ud = group.userData;
  ud.animTime = (ud.animTime || 0) + dt;
  if (ud._body) ud._body.rotation.y += dt * (ud.spinSpeed ?? 0.35);
  if (ud._clouds) ud._clouds.rotation.y += dt * 0.50;
  if (ud._ring && ud.tierId === 'black_hole') ud._ring.rotation.z += dt * 1.9;
  if (ud._lensArch) ud._lensArch.rotation.z -= dt * 1.1;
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
