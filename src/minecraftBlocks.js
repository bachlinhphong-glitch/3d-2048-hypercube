import * as THREE from 'three';

/**
 * Procedural 3D Minecraft-style Voxel Tiles for 3D 2048 & Hypercube.
 * Zero external image assets — crisp 16x16 pixel-art CanvasTextures with NearestFilter + shared geometries.
 */

export const MINECRAFT_TIERS = {
  2: { id: 'dirt', name: 'Dirt', base: '#79553A', alt: '#5C3E28', accent: '#966C4A', roughness: 0.95, metalness: 0.0 },
  4: { id: 'grass', name: 'Grass Block', base: '#5D9E31', alt: '#498223', dirt: '#79553A', dirtAlt: '#5C3E28', roughness: 0.92, metalness: 0.0 },
  8: { id: 'oak_planks', name: 'Oak Planks', base: '#A07443', alt: '#855E33', accent: '#B88954', roughness: 0.82, metalness: 0.0 },
  16: { id: 'cobblestone', name: 'Cobblestone', base: '#7A7A7A', alt: '#5A5A5A', accent: '#9B9B9B', roughness: 0.9, metalness: 0.05 },
  32: { id: 'iron', name: 'Iron Block', base: '#D8D8D8', alt: '#B4B4B4', accent: '#F2F2F2', roughness: 0.35, metalness: 0.45 },
  64: { id: 'gold', name: 'Gold Block', base: '#FCEE4B', alt: '#D9A300', accent: '#FFF799', roughness: 0.25, metalness: 0.72 },
  128: { id: 'redstone', name: 'Redstone Block', base: '#D91E18', alt: '#8A0B08', accent: '#FF4D4D', roughness: 0.45, metalness: 0.15, emissive: '#990000', emissiveIntensity: 0.45 },
  256: { id: 'diamond', name: 'Diamond Block', base: '#4AEDD9', alt: '#22B5A5', accent: '#A6FFF5', roughness: 0.16, metalness: 0.25, clearcoat: 0.8 },
  512: { id: 'obsidian', name: 'Obsidian', base: '#1B1226', alt: '#0D0814', accent: '#5B32A3', roughness: 0.5, metalness: 0.2, emissive: '#2E1065', emissiveIntensity: 0.35 },
  1024: { id: 'netherite', name: 'Netherite Block', base: '#3B3438', alt: '#252023', accent: '#FF9F1C', roughness: 0.42, metalness: 0.65, emissive: '#7C2D12', emissiveIntensity: 0.3 },
  2048: { id: 'beacon', name: 'Beacon', base: '#7CF7FF', alt: '#2AD4E8', accent: '#FFFFFF', roughness: 0.12, metalness: 0.1, emissive: '#38BDF8', emissiveIntensity: 1.35 },
  4096: { id: 'end_core', name: 'End Core', base: '#0B0614', alt: '#1E1133', accent: '#C77DFF', roughness: 0.3, metalness: 0.4, emissive: '#7E22CE', emissiveIntensity: 0.9 }
};

const materialCache = new Map();
const textureCache = new Map();
const geometryCache = new Map();

function getTier(value) {
  if (MINECRAFT_TIERS[value]) return MINECRAFT_TIERS[value];
  return value > 4096 ? MINECRAFT_TIERS[4096] : MINECRAFT_TIERS[2];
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

function makePixelCanvas(size = 16) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  return { canvas, ctx };
}

function toNearestTexture(canvas) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function drawNoisePixels(ctx, colors, seed) {
  const rand = mulberry32(seed);
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const r = rand();
      ctx.fillStyle = r < 0.22 ? colors[1] : r > 0.82 ? colors[2] : colors[0];
      ctx.fillRect(x, y, 1, 1);
    }
  }
}

function drawBlockFace(tier, faceType, seed) {
  const { canvas, ctx } = makePixelCanvas(16);

  if (tier.id === 'grass') {
    if (faceType === 'top') {
      drawNoisePixels(ctx, [tier.base, tier.alt, '#73B83F'], seed + 1);
    } else if (faceType === 'bottom') {
      drawNoisePixels(ctx, [tier.dirt, tier.dirtAlt, '#966C4A'], seed + 2);
    } else {
      drawNoisePixels(ctx, [tier.dirt, tier.dirtAlt, '#966C4A'], seed + 3);
      const rand = mulberry32(seed + 99);
      for (let x = 0; x < 16; x++) {
        const overhang = 3 + Math.floor(rand() * 3);
        for (let y = 0; y < overhang; y++) {
          ctx.fillStyle = y === overhang - 1 ? tier.alt : tier.base;
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
    return canvas;
  }

  if (tier.id === 'oak_planks') {
    drawNoisePixels(ctx, [tier.base, tier.alt, tier.accent], seed);
    ctx.fillStyle = '#6B4926';
    for (const row of [0, 4, 8, 12]) ctx.fillRect(0, row, 16, 1);
    ctx.fillRect(5, 0, 1, 4);
    ctx.fillRect(11, 4, 1, 4);
    ctx.fillRect(3, 8, 1, 4);
    ctx.fillRect(12, 12, 1, 4);
    return canvas;
  }

  if (tier.id === 'cobblestone') {
    drawNoisePixels(ctx, [tier.base, tier.alt, tier.accent], seed);
    ctx.fillStyle = '#404040';
    for (const y of [0, 5, 10, 15]) ctx.fillRect(0, y, 16, 1);
    for (const [x, y, h] of [[4, 0, 5], [11, 0, 5], [7, 5, 5], [14, 5, 5], [3, 10, 5], [10, 10, 5]]) {
      ctx.fillRect(x, y, 1, h);
    }
    return canvas;
  }

  if (tier.id === 'iron' || tier.id === 'gold' || tier.id === 'diamond') {
    ctx.fillStyle = tier.base;
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = tier.alt;
    ctx.fillRect(0, 0, 16, 1);
    ctx.fillRect(0, 15, 16, 1);
    ctx.fillRect(0, 0, 1, 16);
    ctx.fillRect(15, 0, 1, 16);
    ctx.fillStyle = tier.accent;
    ctx.fillRect(2, 2, 12, 1);
    ctx.fillRect(2, 2, 1, 12);
    ctx.fillRect(4, 4, 3, 2);
    ctx.fillRect(9, 10, 3, 2);
    return canvas;
  }

  if (tier.id === 'netherite') {
    drawNoisePixels(ctx, [tier.base, tier.alt, '#4D4449'], seed);
    ctx.fillStyle = '#191618';
    ctx.fillRect(0, 0, 16, 1);
    ctx.fillRect(0, 15, 16, 1);
    ctx.fillRect(0, 0, 1, 16);
    ctx.fillRect(15, 0, 1, 16);
    ctx.fillStyle = tier.accent;
    for (const [x, y] of [[3, 4], [4, 5], [5, 5], [10, 11], [11, 10], [12, 10]]) {
      ctx.fillRect(x, y, 1, 1);
    }
    return canvas;
  }

  if (tier.id === 'beacon') {
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#E0F2FE';
    ctx.fillRect(1, 1, 14, 14);
    ctx.fillStyle = tier.alt;
    ctx.fillRect(3, 3, 10, 10);
    ctx.fillStyle = tier.base;
    ctx.fillRect(5, 5, 6, 6);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(6, 6, 4, 4);
    return canvas;
  }

  drawNoisePixels(ctx, [tier.base, tier.alt, tier.accent], seed);
  return canvas;
}

function drawTopWithLabel(baseCanvas, labelText, isBomb = false) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(baseCanvas, 0, 0, 128, 128);

  if (isBomb) {
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 118, 118);
  }

  const label = String(labelText);
  const fontSize = label.length >= 4 ? 40 : label.length === 3 ? 50 : 62;
  ctx.font = `900 ${fontSize}px "Outfit", "Be Vietnam Pro", monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 10;
  ctx.strokeStyle = isBomb ? 'rgba(127, 29, 29, 0.92)' : 'rgba(0, 0, 0, 0.85)';
  ctx.strokeText(label, 64, 66);
  ctx.fillStyle = label === '★' ? '#FDE047' : isBomb ? '#FECACA' : '#FFFFFF';
  ctx.fillText(label, 64, 66);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function getBaseMinecraftMaterials(value, showLabel, isWildcard, isBomb = false, bombCountdown = 0) {
  const labelKey = isWildcard ? 'star' : (isBomb ? `b${value}_${bombCountdown}` : String(value));
  const key = `${labelKey}_${showLabel ? 'lbl' : 'raw'}`;
  if (materialCache.has(key)) return materialCache.get(key);

  const tier = getTier(isWildcard ? 4096 : value);
  const seed = (isWildcard ? 4096 : value) * 31 + 7;

  const sideCanvas = drawBlockFace(tier, 'side', seed);
  const topBaseCanvas = tier.id === 'grass' ? drawBlockFace(tier, 'top', seed) : sideCanvas;
  const bottomCanvas = tier.id === 'grass' ? drawBlockFace(tier, 'bottom', seed) : sideCanvas;

  const sideTex = toNearestTexture(sideCanvas);
  const topLabel = isWildcard ? '★' : (isBomb ? `💣${bombCountdown}` : String(value));
  const topTex = showLabel ? drawTopWithLabel(topBaseCanvas, topLabel, isBomb) : toNearestTexture(topBaseCanvas);
  const bottomTex = tier.id === 'grass' ? toNearestTexture(bottomCanvas) : sideTex;

  textureCache.set(`${key}_side`, sideTex);
  textureCache.set(`${key}_top`, topTex);
  if (bottomTex !== sideTex) textureCache.set(`${key}_bot`, bottomTex);

  const makeMat = (map) => {
    const props = {
      map,
      roughness: tier.roughness,
      metalness: tier.metalness
    };
    if (tier.emissive) {
      props.emissive = new THREE.Color(tier.emissive);
      props.emissiveIntensity = tier.emissiveIntensity ?? 0.4;
    }
    if (tier.clearcoat) {
      return new THREE.MeshPhysicalMaterial({ ...props, clearcoat: tier.clearcoat, clearcoatRoughness: 0.15 });
    }
    return new THREE.MeshStandardMaterial(props);
  };

  const sideMat = makeMat(sideTex);
  const topMat = makeMat(topTex);
  const bottomMat = tier.id === 'grass' ? makeMat(bottomTex) : sideMat;

  const mats = [sideMat, sideMat, topMat, bottomMat, sideMat, sideMat];
  materialCache.set(key, mats);
  return mats;
}

function getCachedGeo(key, factory) {
  if (!geometryCache.has(key)) geometryCache.set(key, factory());
  return geometryCache.get(key);
}

export function createMinecraftTileMesh(value, { size = 1.4, showLabel = true, isWildcard = false, isBomb = false, bombCountdown = 0 } = {}) {
  const group = new THREE.Group();
  const tier = getTier(isWildcard ? 4096 : value);
  const baseMats = getBaseMinecraftMaterials(value, showLabel, isWildcard, isBomb, bombCountdown);

  // Clone material wrappers per tile so Tile3D.disposeClonedMaterials & setSliceDim stay isolated
  const sideClone = baseMats[0].clone();
  const topClone = baseMats[2].clone();
  const bottomClone = baseMats[3] === baseMats[0] ? sideClone : baseMats[3].clone();
  const mats = [sideClone, sideClone, topClone, bottomClone, sideClone, sideClone];

  const boxGeo = getCachedGeo(`box_${size.toFixed(3)}`, () => new THREE.BoxGeometry(size, size, size));
  const cube = new THREE.Mesh(boxGeo, mats);
  cube.castShadow = true;
  cube.receiveShadow = true;
  group.add(cube);

  if (tier.id === 'beacon') {
    const beamGeo = getCachedGeo(`beam_${size.toFixed(3)}`, () => new THREE.CylinderGeometry(size * 0.14, size * 0.18, size * 1.9, 8, 1, true));
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0x7CF7FF,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.y = size * 1.1;
    beam.name = 'mc_beacon_beam';
    group.add(beam);
  }

  if (tier.id === 'end_core') {
    const motes = new THREE.Group();
    motes.name = 'mc_end_motes';
    const moteGeo = getCachedGeo(`mote_${size.toFixed(3)}`, () => new THREE.BoxGeometry(size * 0.1, size * 0.1, size * 0.1));
    const moteMat = new THREE.MeshBasicMaterial({ color: 0xD8B4FE });
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(moteGeo, moteMat);
      const angle = (i / 6) * Math.PI * 2;
      m.position.set(Math.cos(angle) * size * 0.72, ((i % 3) - 1) * size * 0.25, Math.sin(angle) * size * 0.72);
      motes.add(m);
    }
    group.add(motes);
  }

  group.userData.tileStyle = 'minecraft_evolution';
  group.userData.tierId = tier.id;
  group.userData._beam = group.getObjectByName('mc_beacon_beam') || null;
  group.userData._motes = group.getObjectByName('mc_end_motes') || null;
  return group;
}

export function updateMinecraftTileMesh(group, dt, now = performance.now()) {
  if (!group) return;
  const ud = group.userData;
  if (ud._beam) {
    ud._beam.rotation.y += dt * 1.6;
    ud._beam.material.opacity = 0.35 + 0.15 * Math.sin(now * 0.004);
  }
  if (ud._motes) {
    ud._motes.rotation.y += dt * 1.4;
    ud._motes.rotation.x += dt * 0.4;
  }
}

export function disposeMinecraftCache() {
  for (const mats of materialCache.values()) {
    const unique = new Set(Array.isArray(mats) ? mats : [mats]);
    unique.forEach((m) => m.dispose());
  }
  materialCache.clear();
  for (const tex of textureCache.values()) tex.dispose();
  textureCache.clear();
  for (const geo of geometryCache.values()) geo.dispose();
  geometryCache.clear();
}
