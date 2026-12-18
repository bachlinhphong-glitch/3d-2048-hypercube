import * as THREE from 'three';

/**
 * Procedural 3D Planetary & Cosmic Tiles for 3D 2048 & Hypercube.
 * Cached equirectangular CanvasTextures + shared geometries + per-tile cloned materials for zero GPU leaks.
 */

export const PLANETARY_TIERS = {
  2: { id: 'moon', name: 'Moon', colors: ['#B8B8C0', '#8B8D96', '#676972'], roughness: 0.95, spin: 0.25 },
  4: { id: 'mercury', name: 'Mercury', colors: ['#9C8E7E', '#75685A', '#54493F'], roughness: 0.92, spin: 0.28 },
  8: { id: 'mars', name: 'Mars', colors: ['#D15B34', '#A84122', '#7A2813'], roughness: 0.88, spin: 0.35, polarCaps: true },
  16: { id: 'venus', name: 'Venus', colors: ['#E3BB76', '#CFA052', '#F4D8A4'], roughness: 0.65, spin: -0.22, emissive: '#6E4715', emissiveIntensity: 0.15 },
  32: { id: 'earth', name: 'Earth', colors: ['#1E64C8', '#3FA34D', '#FFFFFF'], roughness: 0.55, spin: 0.42, atmosphere: 0x60A5FA },
  64: { id: 'neptune', name: 'Neptune', colors: ['#2E5BD8', '#1D3FA3', '#7CC4FA'], roughness: 0.5, spin: 0.48, atmosphere: 0x3B82F6 },
  128: { id: 'uranus', name: 'Uranus', colors: ['#7DE3F4', '#56C5DB', '#BDF5FF'], roughness: 0.45, spin: 0.4, ring: { inner: 1.28, outer: 1.48, color: 0xBAE6FD, opacity: 0.45, tiltX: 1.35 } },
  256: { id: 'saturn', name: 'Saturn', colors: ['#E6C98A', '#C9A86A', '#F5E4BA'], roughness: 0.55, spin: 0.45, ring: { inner: 1.25, outer: 1.92, color: 0xE7CFA0, opacity: 0.78, tiltX: 1.15 } },
  512: { id: 'jupiter', name: 'Jupiter', colors: ['#C98A5B', '#EBD6BE', '#9E5632'], roughness: 0.6, spin: 0.55, redSpot: true },
  1024: { id: 'sun', name: 'Sun', colors: ['#FF9E1B', '#FFE66D', '#FF5400'], roughness: 0.2, spin: 0.3, emissive: '#FF7B00', emissiveIntensity: 1.35, glow: 0xFFAE00 },
  2048: { id: 'black_hole', name: 'Black Hole', colors: ['#050508', '#050508', '#111118'], roughness: 0.1, spin: 1.1, ring: { inner: 1.18, outer: 2.05, color: 0xFF7B00, opacity: 0.92, tiltX: 1.25, additive: true }, glow: 0xFF6D00 },
  4096: { id: 'supernova', name: 'Supernova', colors: ['#C77DFF', '#38BDF8', '#FFFFFF'], roughness: 0.15, spin: 0.8, emissive: '#A855F7', emissiveIntensity: 1.4, glow: 0x38BDF8 }
};

const planetTexCache = new Map();
const planetMatCache = new Map();
const labelTexCache = new Map();
const geoCache = new Map();

function getTier(value) {
  if (PLANETARY_TIERS[value]) return PLANETARY_TIERS[value];
  return value > 4096 ? PLANETARY_TIERS[4096] : PLANETARY_TIERS[2];
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createPlanetTexture(value) {
  const tier = getTier(value);
  if (planetTexCache.has(tier.id)) return planetTexCache.get(tier.id);

  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const rand = mulberry32(value * 97 + 13);

  ctx.fillStyle = tier.colors[0];
  ctx.fillRect(0, 0, w, h);

  if (tier.id === 'moon' || tier.id === 'mercury') {
    const count = tier.id === 'mercury' ? 55 : 38;
    for (let i = 0; i < count; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const r = 3 + rand() * 12;
      ctx.fillStyle = tier.colors[1];
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = tier.colors[2];
      ctx.beginPath();
      ctx.arc(x + r * 0.15, y + r * 0.15, r * 0.72, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (tier.id === 'mars') {
    for (let i = 0; i < 36; i++) {
      ctx.fillStyle = i % 2 === 0 ? tier.colors[1] : tier.colors[2];
      ctx.globalAlpha = 0.45;
      ctx.beginPath();
      ctx.ellipse(rand() * w, rand() * h, 10 + rand() * 24, 5 + rand() * 12, rand(), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(0, 0, w, 8);
    ctx.fillRect(0, h - 8, w, 8);
    ctx.globalAlpha = 1;
  } else if (tier.id === 'earth') {
    ctx.fillStyle = tier.colors[1];
    for (let i = 0; i < 18; i++) {
      ctx.beginPath();
      ctx.ellipse(rand() * w, 20 + rand() * (h - 40), 12 + rand() * 24, 8 + rand() * 14, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, 7);
    ctx.fillRect(0, h - 7, w, 7);
    ctx.globalAlpha = 0.55;
    for (let i = 0; i < 16; i++) {
      ctx.fillRect(rand() * w, 12 + rand() * (h - 24), 20 + rand() * 44, 3 + rand() * 4);
    }
    ctx.globalAlpha = 1;
  } else if (tier.id === 'jupiter' || tier.id === 'saturn' || tier.id === 'venus' || tier.id === 'neptune' || tier.id === 'uranus') {
    const bands = tier.id === 'jupiter' ? 16 : 10;
    const bandH = h / bands;
    for (let i = 0; i < bands; i++) {
      ctx.fillStyle = tier.colors[i % tier.colors.length];
      ctx.globalAlpha = 0.72;
      ctx.fillRect(0, i * bandH, w, bandH + 1);
    }
    ctx.globalAlpha = 1;
    if (tier.redSpot) {
      ctx.fillStyle = '#B93822';
      ctx.beginPath();
      ctx.ellipse(w * 0.62, h * 0.63, 18, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#F3C6A5';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  } else if (tier.id === 'sun' || tier.id === 'supernova') {
    for (let i = 0; i < 65; i++) {
      ctx.fillStyle = tier.colors[Math.floor(rand() * tier.colors.length)];
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.arc(rand() * w, rand() * h, 4 + rand() * 14, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  planetTexCache.set(tier.id, tex);
  return tex;
}

function getPlanetMaterial(value) {
  const tier = getTier(value);
  if (planetMatCache.has(tier.id)) return planetMatCache.get(tier.id);
  const map = createPlanetTexture(value);

  const props = {
    map,
    roughness: tier.roughness,
    metalness: tier.id === 'black_hole' ? 0.0 : 0.08
  };
  if (tier.emissive) {
    props.emissive = new THREE.Color(tier.emissive);
    props.emissiveIntensity = tier.emissiveIntensity ?? 0.5;
  }
  const mat = tier.id === 'black_hole'
    ? new THREE.MeshBasicMaterial({ color: 0x050508 })
    : new THREE.MeshStandardMaterial(props);

  planetMatCache.set(tier.id, mat);
  return mat;
}

function getLabelSprite(labelText, depthTest = false, isBomb = false) {
  const key = `${labelText}${isBomb ? '_b' : ''}`;
  let tex = labelTexCache.get(key);
  if (!tex) {
    const canvas = document.createElement('canvas');
    canvas.width = 160;
    canvas.height = 80;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = isBomb ? 'rgba(127, 29, 29, 0.90)' : 'rgba(10, 14, 24, 0.80)';
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(14, 12, 132, 56, 20);
    else ctx.rect(14, 12, 132, 56);
    ctx.fill();
    ctx.strokeStyle = isBomb ? '#EF4444' : 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 3;
    ctx.stroke();

    const text = String(labelText);
    const fontSize = text.length >= 4 ? 30 : text.length === 3 ? 36 : 42;
    ctx.font = `900 ${fontSize}px "Outfit", "Be Vietnam Pro", sans-serif`;
    ctx.fillStyle = text === '★' ? '#FDE047' : isBomb ? '#FECACA' : '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 80, 42);

    tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    labelTexCache.set(key, tex);
  }

  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest, depthWrite: false });
  const sprite = new THREE.Sprite(mat);
  sprite.renderOrder = depthTest ? 30 : 120;
  return sprite;
}

function getSphereGeometry(radius, quality) {
  const segs = quality === 'low' ? 16 : 24;
  const key = `sph_${radius.toFixed(3)}_${segs}`;
  if (!geoCache.has(key)) {
    geoCache.set(key, new THREE.SphereGeometry(radius, segs, segs));
  }
  return geoCache.get(key);
}

function getRingGeometry(innerR, outerR, quality) {
  const segs = quality === 'low' ? 24 : 40;
  const key = `ring_${innerR.toFixed(3)}_${outerR.toFixed(3)}_${segs}`;
  if (!geoCache.has(key)) {
    geoCache.set(key, new THREE.RingGeometry(innerR, outerR, segs));
  }
  return geoCache.get(key);
}

export function createPlanetaryTileMesh(value, { radius = 0.62, maxRingOuter = 0.86, quality = 'medium', showLabel = true, isWildcard = false, isBomb = false, bombCountdown = 0, depthTestLabel = false } = {}) {
  const group = new THREE.Group();
  const tier = getTier(isWildcard ? 4096 : value);

  // Clone material per tile so Tile3D.disposeClonedMaterials & setSliceDim stay isolated per instance
  const planet = new THREE.Mesh(getSphereGeometry(radius, quality), getPlanetMaterial(isWildcard ? 4096 : value).clone());
  planet.name = 'planet_body';
  planet.castShadow = tier.id !== 'sun' && tier.id !== 'supernova';
  planet.receiveShadow = true;
  group.add(planet);

  if (tier.atmosphere) {
    const atmoGeo = getSphereGeometry(radius * 1.07, quality);
    const atmoMat = new THREE.MeshBasicMaterial({
      color: tier.atmosphere,
      transparent: true,
      opacity: 0.18,
      side: THREE.BackSide,
      depthWrite: false
    });
    group.add(new THREE.Mesh(atmoGeo, atmoMat));
  }

  if (tier.ring) {
    // Keep rings inside tile half-pitch so adjacent Saturn / Black Hole tiles never clip each other
    const outerR = Math.min(radius * tier.ring.outer, maxRingOuter);
    const innerR = Math.min(radius * tier.ring.inner, outerR * 0.72);
    const ringGeo = getRingGeometry(innerR, outerR, quality);
    const ringMat = new THREE.MeshBasicMaterial({
      color: tier.ring.color,
      transparent: true,
      opacity: tier.ring.opacity,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: tier.ring.additive ? THREE.AdditiveBlending : THREE.NormalBlending
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = tier.ring.tiltX;
    ring.rotation.y = 0.25;
    ring.name = 'planet_ring';
    group.add(ring);
  }

  if (tier.glow) {
    const haloGeo = getSphereGeometry(radius * 1.22, 'low');
    const haloMat = new THREE.MeshBasicMaterial({
      color: tier.glow,
      transparent: true,
      opacity: 0.24,
      side: THREE.BackSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    const halo = new THREE.Mesh(haloGeo, haloMat);
    halo.name = 'planet_halo';
    group.add(halo);
  }

  if (showLabel) {
    const labelText = isWildcard ? '★' : (isBomb ? `💣${bombCountdown}` : String(value));
    const sprite = getLabelSprite(labelText, depthTestLabel, isBomb);
    sprite.scale.set(radius * 1.35, radius * 0.68, 1);
    sprite.position.y = radius * 1.15;
    group.add(sprite);
  }

  group.userData.tileStyle = 'planetary_evolution';
  group.userData.tierId = tier.id;
  group.userData.spinSpeed = tier.spin;
  group.userData._body = planet;
  group.userData._ring = group.getObjectByName('planet_ring') || null;
  group.userData._halo = group.getObjectByName('planet_halo') || null;
  return group;
}

export function updatePlanetaryTileMesh(group, dt, now = performance.now()) {
  if (!group) return;
  const ud = group.userData;
  const body = ud._body || (ud._body = group.getObjectByName('planet_body'));
  if (body) {
    body.rotation.y += dt * (ud.spinSpeed ?? 0.35);
  }
  const ring = ud._ring;
  if (ring && ud.tierId === 'black_hole') {
    ring.rotation.z += dt * 1.8;
  }
  const halo = ud._halo;
  if (halo) {
    halo.scale.setScalar(1 + 0.06 * Math.sin(now * 0.004));
  }
}

export function disposePlanetaryCache() {
  for (const mat of planetMatCache.values()) mat.dispose();
  planetMatCache.clear();
  for (const tex of planetTexCache.values()) tex.dispose();
  planetTexCache.clear();
  for (const tex of labelTexCache.values()) tex.dispose();
  labelTexCache.clear();
  for (const geo of geoCache.values()) geo.dispose();
  geoCache.clear();
}
