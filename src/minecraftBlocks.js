import * as THREE from 'three';

/**
 * High-Craft Procedural 3D Minecraft Voxel Tiles for 3D 2048 & Hypercube.
 * - Hand-crafted 16x16 Jappa-style pixel art + true PBR bumpMap/roughnessMap/emissiveMap.
 * - Multi-part 2048 Beacon (Obsidian plinth + spinning Nether Star + pixel glass + dual beam) & 4096 End Core.
 * - Shared texture/geometry caches + per-tile cloned material wrappers for safe Tile3D disposal & 3x3x3 slice dimming.
 */

export const MINECRAFT_TIERS = Object.freeze({
  2:    { id: 'dirt',        name: 'Dirt',        roughness: 0.96, metalness: 0.00, bumpScale: 0.018 },
  4:    { id: 'grass',       name: 'Grass Block', roughness: 0.92, metalness: 0.00, bumpScale: 0.020 },
  8:    { id: 'oak_planks',  name: 'Oak Planks',  roughness: 0.80, metalness: 0.00, bumpScale: 0.016 },
  16:   { id: 'cobblestone', name: 'Cobblestone', roughness: 0.88, metalness: 0.05, bumpScale: 0.036 },
  32:   { id: 'iron',        name: 'Iron Block',  roughness: 0.30, metalness: 0.62, bumpScale: 0.012 },
  64:   { id: 'gold',        name: 'Gold Block',  roughness: 0.22, metalness: 0.82, bumpScale: 0.012 },
  128:  { id: 'redstone',    name: 'Redstone',    roughness: 0.42, metalness: 0.18, bumpScale: 0.024, emissiveIntensity: 1.15 },
  256:  { id: 'diamond',     name: 'Diamond',     roughness: 0.14, metalness: 0.25, clearcoat: 0.92, bumpScale: 0.014, emissiveIntensity: 0.35 },
  512:  { id: 'obsidian',    name: 'Obsidian',    roughness: 0.38, metalness: 0.28, bumpScale: 0.032, emissiveIntensity: 1.10 },
  1024: { id: 'netherite',   name: 'Netherite',   roughness: 0.36, metalness: 0.78, bumpScale: 0.028, emissiveIntensity: 1.25 },
  2048: { id: 'beacon',      name: 'Beacon',      roughness: 0.08, metalness: 0.10, emissiveIntensity: 1.50 },
  4096: { id: 'end_core',    name: 'End Core',    roughness: 0.28, metalness: 0.45, bumpScale: 0.026, emissiveIntensity: 1.40 }
});

const MAX_BOMB_TOP_CACHE = 24;

const cache = {
  textures: new Map(),
  materials: new Map(),
  geometries: new Map(),
  baseFaces: new Map(),
  bombTops: new Map()
};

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

function createCanvas(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  return { canvas, ctx };
}

function makePixelTexture(canvas, isColor = true) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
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

// Clone cached materials per tile while preserving shared references inside a single 6-face array
function cloneMaterialEntry(entry) {
  if (!Array.isArray(entry)) return entry.clone();
  const clonedMap = new Map();
  return entry.map((m) => {
    if (!clonedMap.has(m)) clonedMap.set(m, m.clone());
    return clonedMap.get(m);
  });
}

function px(ctx, x, y, color, w = 1, h = 1) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

function applyEdgeAO(ctx, alpha = 0.14) {
  ctx.fillStyle = `rgba(0, 0, 0, ${alpha})`;
  ctx.fillRect(0, 0, 16, 1);
  ctx.fillRect(0, 15, 16, 1);
  ctx.fillRect(0, 1, 1, 14);
  ctx.fillRect(15, 1, 1, 14);
}

function drawDirt(ctx, seed) {
  const rand = mulberry32(seed);
  const palette = ['#866043', '#79553A', '#6B4930', '#966C4A', '#593D28'];
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const cluster = ((x >> 1) + (y >> 1) * 7) % 3;
      const r = rand();
      const idx = r < 0.16 ? 4 : r < 0.36 ? 2 : r > 0.84 ? 3 : cluster === 0 ? 0 : 1;
      px(ctx, x, y, palette[idx]);
    }
  }
  for (const [x, y] of [[2, 5], [11, 3], [6, 11], [13, 12], [4, 14]]) {
    px(ctx, x, y, '#8E8E8E');
    px(ctx, x, y + 1 < 16 ? y + 1 : y, '#523724');
  }
}

function drawGrassTop(ctx, seed) {
  const rand = mulberry32(seed);
  const greens = ['#5E9D34', '#6AB03B', '#4F8A2A', '#78C246', '#437822'];
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const r = rand();
      const idx = r < 0.15 ? 4 : r < 0.38 ? 2 : r > 0.85 ? 3 : r > 0.55 ? 1 : 0;
      px(ctx, x, y, greens[idx]);
    }
  }
  for (const [x, y] of [[3, 4], [10, 2], [7, 9], [12, 11], [2, 12]]) {
    px(ctx, x, y, '#86D450');
    px(ctx, x + 1, y, '#437822');
  }
  applyEdgeAO(ctx, 0.10);
}

function drawGrassSide(ctx, seed) {
  drawDirt(ctx, seed + 17);
  const drops = [4, 5, 4, 3, 5, 6, 4, 3, 4, 5, 6, 4, 3, 5, 4, 4];
  for (let x = 0; x < 16; x++) {
    const d = drops[x];
    for (let y = 0; y < d; y++) {
      const c = y === 0 ? '#74BF43' : y === d - 1 ? '#457A23' : (x + y) % 3 === 0 ? '#65AC38' : '#58992F';
      px(ctx, x, y, c);
    }
    if (d < 16) px(ctx, x, d, '#462F1F');
  }
  applyEdgeAO(ctx, 0.10);
}

function drawOakPlanks(ctx, seed) {
  const rand = mulberry32(seed);
  const tones = ['#B58B55', '#A57B47', '#966D3C', '#C49A62'];
  for (let plank = 0; plank < 4; plank++) {
    const y0 = plank * 4;
    for (let x = 0; x < 16; x++) {
      px(ctx, x, y0, rand() > 0.4 ? '#C9A16B' : '#BA905A');
      px(ctx, x, y0 + 1, tones[Math.floor(rand() * 3)]);
      px(ctx, x, y0 + 2, tones[1 + Math.floor(rand() * 2)]);
      px(ctx, x, y0 + 3, '#6F4E29');
    }
  }
  for (const [jx, jy] of [[5, 0], [12, 4], [3, 8], [10, 12]]) {
    px(ctx, jx, jy, '#5E4121', 1, 4);
    if (jx + 1 < 16) px(ctx, jx + 1, jy + 1, '#C9A16B', 1, 2);
  }
  applyEdgeAO(ctx, 0.12);
}

function drawCobblestone(ctx) {
  px(ctx, 0, 0, '#444444', 16, 16);
  const stones = [
    [0, 0, 6, 4, '#8A8A8A'], [7, 0, 5, 5, '#7C7C7C'], [13, 0, 3, 4, '#929292'],
    [0, 5, 4, 5, '#787878'], [5, 5, 6, 4, '#909090'], [12, 5, 4, 5, '#828282'],
    [0, 11, 5, 5, '#8C8C8C'], [6, 10, 5, 6, '#7E7E7E'], [12, 11, 4, 5, '#888888']
  ];
  for (const [x, y, w, h, base] of stones) {
    px(ctx, x, y, base, w, h);
    px(ctx, x, y, '#B0B0B0', Math.max(1, w - 1), 1);
    px(ctx, x, y, '#A4A4A4', 1, Math.max(1, h - 1));
    px(ctx, x, y + h - 1, '#5C5C5C', w, 1);
    px(ctx, x + w - 1, y, '#626262', 1, h);
  }
  applyEdgeAO(ctx, 0.14);
}

function drawMetalOrGemBlock(ctx, emCtx, palette, isGem = false) {
  const { frameDark, frameMid, innerLight, base, highlight, sparkle } = palette;
  px(ctx, 0, 0, base, 16, 16);
  px(ctx, 0, 0, frameDark, 16, 1);
  px(ctx, 0, 15, frameDark, 16, 1);
  px(ctx, 0, 0, frameDark, 1, 16);
  px(ctx, 15, 0, frameDark, 1, 16);
  px(ctx, 1, 1, innerLight, 14, 1);
  px(ctx, 1, 1, innerLight, 1, 14);
  px(ctx, 1, 14, frameMid, 14, 1);
  px(ctx, 14, 1, frameMid, 1, 14);
  px(ctx, 2, 2, highlight, 12, 1);
  px(ctx, 2, 2, highlight, 1, 12);
  for (const [x, y, w, h] of [[3, 3, 4, 2], [5, 5, 3, 2], [8, 8, 3, 2], [10, 10, 3, 2]]) {
    px(ctx, x, y, highlight, w, h);
  }
  px(ctx, 4, 4, sparkle, 2, 1);
  px(ctx, 11, 11, sparkle, 2, 1);
  if (isGem && emCtx) {
    px(emCtx, 4, 4, sparkle, 2, 2);
    px(emCtx, 10, 10, sparkle, 2, 2);
    px(emCtx, 2, 2, innerLight, 12, 1);
  }
}

function drawRedstone(ctx, emCtx) {
  px(ctx, 0, 0, '#590606', 16, 16);
  for (const [x, y, w, h] of [[1, 1, 6, 6], [8, 1, 7, 5], [1, 8, 5, 7], [7, 7, 8, 8]]) {
    px(ctx, x, y, '#B91410', w, h);
    px(ctx, x + 1, y + 1, '#E62720', w - 2, h - 2);
    px(ctx, x + 1, y + 1, '#FF6B57', Math.max(1, w - 3), 1);
    px(emCtx, x + 1, y + 1, '#FF2A1A', w - 2, h - 2);
    px(emCtx, x + 2, y + 2, '#FF8066', Math.max(1, w - 4), Math.max(1, h - 4));
  }
  applyEdgeAO(ctx, 0.16);
}

function drawObsidian(ctx, emCtx, seed) {
  const rand = mulberry32(seed);
  const tones = ['#140C1F', '#1D122E', '#0B0612', '#2C1B47'];
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const diag = (x + y * 2) % 5;
      const idx = diag === 0 ? 3 : diag === 2 ? 2 : rand() > 0.5 ? 1 : 0;
      px(ctx, x, y, tones[idx]);
    }
  }
  for (const [x, y] of [[3, 4], [4, 5], [11, 2], [12, 3], [6, 11], [7, 12], [13, 10]]) {
    px(ctx, x, y, '#A855F7');
    px(emCtx, x, y, '#C084FC');
  }
  applyEdgeAO(ctx, 0.18);
}

function drawNetherite(ctx, emCtx) {
  px(ctx, 0, 0, '#2B2629', 16, 16);
  px(ctx, 0, 0, '#171416', 16, 1);
  px(ctx, 0, 15, '#171416', 16, 1);
  px(ctx, 0, 0, '#171416', 1, 16);
  px(ctx, 15, 0, '#171416', 1, 16);
  px(ctx, 1, 1, '#4A4247', 14, 1);
  px(ctx, 1, 1, '#4A4247', 1, 14);
  px(ctx, 1, 14, '#211D20', 14, 1);
  px(ctx, 14, 1, '#211D20', 1, 14);
  px(ctx, 3, 3, '#1A1618', 10, 10);
  px(ctx, 4, 4, '#3D363A', 8, 8);
  px(ctx, 4, 4, '#595055', 8, 1);
  px(ctx, 4, 4, '#595055', 1, 8);
  px(ctx, 6, 6, '#241F22', 4, 4);
  px(ctx, 7, 7, '#4F464B', 2, 2);
  for (const [x, y] of [[3, 3], [12, 3], [3, 12], [12, 12], [6, 6], [9, 9]]) {
    px(ctx, x, y, '#FF9F1C');
    px(emCtx, x, y, '#FFAE2B');
  }
}

function drawEndCore(ctx, emCtx) {
  px(ctx, 0, 0, '#090412', 16, 16);
  px(ctx, 0, 0, '#2E1065', 16, 1);
  px(ctx, 0, 15, '#2E1065', 16, 1);
  px(ctx, 0, 0, '#2E1065', 1, 16);
  px(ctx, 15, 0, '#2E1065', 1, 16);
  px(ctx, 3, 3, '#9333EA', 10, 1);
  px(ctx, 3, 12, '#9333EA', 10, 1);
  px(ctx, 3, 3, '#9333EA', 1, 10);
  px(ctx, 12, 3, '#9333EA', 1, 10);
  px(emCtx, 3, 3, '#C084FC', 10, 1);
  px(emCtx, 3, 12, '#C084FC', 10, 1);
  px(emCtx, 3, 3, '#C084FC', 1, 10);
  px(emCtx, 12, 3, '#C084FC', 1, 10);
  px(ctx, 6, 6, '#F0ABFC', 4, 4);
  px(ctx, 7, 7, '#FFFFFF', 2, 2);
  px(emCtx, 6, 6, '#E879F9', 4, 4);
  px(emCtx, 7, 7, '#FFFFFF', 2, 2);
}

function buildFaceMaps16(tier, faceType, seed) {
  const { canvas: albedo, ctx } = createCanvas(16, 16);
  const needsEmissive = Boolean(tier.emissiveIntensity);
  const { canvas: emissive, ctx: emCtx } = needsEmissive ? createCanvas(16, 16) : { canvas: null, ctx: null };
  if (emCtx) px(emCtx, 0, 0, '#000000', 16, 16);

  switch (tier.id) {
    case 'dirt':
      drawDirt(ctx, seed);
      applyEdgeAO(ctx, 0.12);
      break;
    case 'grass':
      if (faceType === 'top') drawGrassTop(ctx, seed + 1);
      else if (faceType === 'bottom') { drawDirt(ctx, seed + 2); applyEdgeAO(ctx, 0.12); }
      else drawGrassSide(ctx, seed + 3);
      break;
    case 'oak_planks': drawOakPlanks(ctx, seed); break;
    case 'cobblestone': drawCobblestone(ctx); break;
    case 'iron':
      drawMetalOrGemBlock(ctx, null, {
        frameDark: '#8E8E8E', frameMid: '#B5B5B5', innerLight: '#F4F4F4',
        base: '#D6D6D6', highlight: '#ECECEC', sparkle: '#FFFFFF'
      });
      break;
    case 'gold':
      drawMetalOrGemBlock(ctx, null, {
        frameDark: '#A87000', frameMid: '#D49B00', innerLight: '#FFF699',
        base: '#F7D22C', highlight: '#FFE866', sparkle: '#FFFDE0'
      });
      break;
    case 'diamond':
      drawMetalOrGemBlock(ctx, emCtx, {
        frameDark: '#16877E', frameMid: '#26B5AA', innerLight: '#B8FFF7',
        base: '#45E6D5', highlight: '#7DF7EA', sparkle: '#E8FFFC'
      }, true);
      break;
    case 'redstone': drawRedstone(ctx, emCtx); break;
    case 'obsidian': drawObsidian(ctx, emCtx, seed); break;
    case 'netherite': drawNetherite(ctx, emCtx); break;
    case 'end_core': drawEndCore(ctx, emCtx); break;
    default: drawDirt(ctx, seed);
  }
  return { albedo, emissive };
}

function buildBumpAndRoughness16(albedoCanvas, baseRoughness) {
  const { canvas: bump, ctx: bCtx } = createCanvas(16, 16);
  const { canvas: rough, ctx: rCtx } = createCanvas(16, 16);
  bCtx.drawImage(albedoCanvas, 0, 0);
  const src = bCtx.getImageData(0, 0, 16, 16);
  const bImg = bCtx.createImageData(16, 16);
  const rImg = rCtx.createImageData(16, 16);

  for (let i = 0; i < src.data.length; i += 4) {
    const lum = Math.round(0.299 * src.data[i] + 0.587 * src.data[i + 1] + 0.114 * src.data[i + 2]);
    bImg.data[i] = bImg.data[i + 1] = bImg.data[i + 2] = lum;
    bImg.data[i + 3] = 255;
    const roughVal = Math.round(THREE.MathUtils.clamp((baseRoughness + (0.5 - lum / 255) * 0.25) * 255, 25, 250));
    rImg.data[i] = rImg.data[i + 1] = rImg.data[i + 2] = roughVal;
    rImg.data[i + 3] = 255;
  }
  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  return { bump, rough };
}

function buildTopLabeledTexture(albedo16, labelText, isBomb = false) {
  const { canvas, ctx } = createCanvas(256, 256);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(albedo16, 0, 0, 256, 256);

  if (isBomb) {
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 18;
    ctx.strokeRect(9, 9, 238, 238);
  }

  ctx.imageSmoothingEnabled = true;
  const label = String(labelText);
  const fontSize = label.length >= 4 ? 72 : label.length === 3 ? 92 : 114;
  ctx.font = `900 ${fontSize}px "Outfit", "Be Vietnam Pro", monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = 'rgba(0, 0, 0, 0.78)';
  ctx.fillText(label, 134, 138);
  ctx.lineJoin = 'round';
  ctx.lineWidth = 12;
  ctx.strokeStyle = isBomb ? 'rgba(127, 29, 29, 0.92)' : 'rgba(0, 0, 0, 0.85)';
  ctx.strokeText(label, 128, 130);
  ctx.fillStyle = label === '★' ? '#FDE047' : isBomb ? '#FECACA' : '#FFFFFF';
  ctx.fillText(label, 128, 130);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function makeFaceMat(tier, map, bump, rough, emMap) {
  const props = { map, roughness: 1.0, roughnessMap: rough, metalness: tier.metalness };
  if (bump) { props.bumpMap = bump; props.bumpScale = tier.bumpScale; }
  if (emMap) {
    props.emissive = new THREE.Color(0xFFFFFF);
    props.emissiveMap = emMap;
    props.emissiveIntensity = tier.emissiveIntensity ?? 1.0;
  }
  if (tier.clearcoat) {
    return new THREE.MeshPhysicalMaterial({ ...props, clearcoat: tier.clearcoat, clearcoatRoughness: 0.12 });
  }
  return new THREE.MeshStandardMaterial(props);
}

// Built ONCE per tier (12 total) so Rush bomb countdown ticks never re-run getImageData or duplicate side/bottom materials
function getBaseFaceSet(tier, effVal) {
  if (cache.baseFaces.has(tier.id)) return cache.baseFaces.get(tier.id);
  const seed = effVal * 31 + 7;
  const sideMaps = buildFaceMaps16(tier, 'side', seed);
  const topMaps = tier.id === 'grass' ? buildFaceMaps16(tier, 'top', seed) : sideMaps;
  const botMaps = tier.id === 'grass' ? buildFaceMaps16(tier, 'bottom', seed) : sideMaps;

  const sideTex = getSharedTex(`mc_${tier.id}_side`, () => makePixelTexture(sideMaps.albedo, true));
  const botTex = tier.id === 'grass' ? getSharedTex('mc_grass_bot', () => makePixelTexture(botMaps.albedo, true)) : sideTex;
  const sideEm = sideMaps.emissive ? getSharedTex(`mc_${tier.id}_em`, () => makePixelTexture(sideMaps.emissive, true)) : null;
  const { bump: sideBumpCanvas, rough: sideRoughCanvas } = buildBumpAndRoughness16(sideMaps.albedo, tier.roughness);
  const sideBump = tier.bumpScale ? getSharedTex(`mc_${tier.id}_bump`, () => makePixelTexture(sideBumpCanvas, false)) : null;
  const sideRough = getSharedTex(`mc_${tier.id}_rough`, () => makePixelTexture(sideRoughCanvas, false));

  const sideMat = getSharedMat(`mc_${tier.id}_side_mat`, () => makeFaceMat(tier, sideTex, sideBump, sideRough, sideEm));
  const botMat = tier.id === 'grass'
    ? getSharedMat('mc_grass_bot_mat', () => makeFaceMat(tier, botTex, sideBump, sideRough, null))
    : sideMat;

  const set = { sideMat, botMat, sideBump, sideRough, sideEm, topAlbedo16: topMaps.albedo };
  cache.baseFaces.set(tier.id, set);
  return set;
}

function getBoundedBombTopMat(key, buildEntry) {
  const existing = cache.bombTops.get(key);
  if (existing) {
    cache.bombTops.delete(key);
    cache.bombTops.set(key, existing);
    return existing.mat;
  }
  const entry = buildEntry();
  cache.bombTops.set(key, entry);
  if (cache.bombTops.size > MAX_BOMB_TOP_CACHE) {
    const oldestKey = cache.bombTops.keys().next().value;
    const oldest = cache.bombTops.get(oldestKey);
    cache.bombTops.delete(oldestKey);
    oldest.mat.dispose();
    oldest.tex.dispose();
  }
  return entry.mat;
}

// Reorder BoxGeometry index groups so Three.js emits 2 draw calls per cube (3 for Grass) instead of 6
function getMergedBoxGeometry(size, separateBottom = false) {
  const key = `mc_mbox_${size.toFixed(3)}_${separateBottom ? 3 : 2}`;
  return getSharedGeo(key, () => {
    const geo = new THREE.BoxGeometry(size, size, size);
    const src = geo.index.array;
    const out = new Uint16Array(36);
    out.set(src.subarray(0, 12), 0);   // +X, -X
    out.set(src.subarray(24, 36), 12); // +Z, -Z
    geo.clearGroups();
    if (separateBottom) {
      out.set(src.subarray(12, 18), 24); // +Y top
      out.set(src.subarray(18, 24), 30); // -Y bottom
      geo.addGroup(0, 24, 0);
      geo.addGroup(24, 6, 1);
      geo.addGroup(30, 6, 2);
    } else {
      out.set(src.subarray(18, 24), 24); // -Y bottom merged into sides
      out.set(src.subarray(12, 18), 30); // +Y top
      geo.addGroup(0, 30, 0);
      geo.addGroup(30, 6, 1);
    }
    geo.setIndex(new THREE.BufferAttribute(out, 1));
    return geo;
  });
}

function getCubeMaterials(value, showLabel, isWildcard, isBomb, bombCountdown) {
  const effVal = isWildcard ? 4096 : value;
  const tier = getTier(effVal);
  const base = getBaseFaceSet(tier, effVal);
  const isGrass = tier.id === 'grass';

  if (!showLabel) {
    if (!isGrass) return base.sideMat;
    const topMat = getSharedMat('mc_grass_top_raw', () => makeFaceMat(tier, getSharedTex('mc_grass_top_raw_tex', () => makePixelTexture(base.topAlbedo16, true)), base.sideBump, base.sideRough, base.sideEm));
    return [base.sideMat, topMat, base.botMat];
  }

  const topEm = tier.id === 'end_core' ? null : base.sideEm;
  const topLabel = isWildcard ? '★' : (isBomb ? `💣${bombCountdown}` : String(value));
  const topMat = isBomb
    ? getBoundedBombTopMat(`b_${tier.id}_${bombCountdown}`, () => {
        const tex = buildTopLabeledTexture(base.topAlbedo16, topLabel, true);
        return { tex, mat: makeFaceMat(tier, tex, base.sideBump, base.sideRough, topEm) };
      })
    : getSharedMat(`mc_top_${isWildcard ? 'star' : value}`, () => {
        const tex = getSharedTex(`mc_top_tex_${isWildcard ? 'star' : value}`, () => buildTopLabeledTexture(base.topAlbedo16, topLabel, false));
        return makeFaceMat(tier, tex, base.sideBump, base.sideRough, topEm);
      });

  return isGrass ? [base.sideMat, topMat, base.botMat] : [base.sideMat, topMat];
}

function buildGlassFrameTexture(labelText, showLabel, isBomb = false) {
  const { canvas, ctx } = createCanvas(16, 16);
  ctx.clearRect(0, 0, 16, 16);
  px(ctx, 0, 0, 'rgba(186, 230, 253, 0.92)', 16, 1);
  px(ctx, 0, 15, 'rgba(186, 230, 253, 0.92)', 16, 1);
  px(ctx, 0, 0, 'rgba(186, 230, 253, 0.92)', 1, 16);
  px(ctx, 15, 0, 'rgba(186, 230, 253, 0.92)', 1, 16);
  px(ctx, 1, 1, 'rgba(224, 242, 254, 0.25)', 14, 14);
  px(ctx, 3, 2, 'rgba(255, 255, 255, 0.78)', 2, 1);
  px(ctx, 2, 3, 'rgba(255, 255, 255, 0.78)', 1, 2);
  px(ctx, 12, 13, 'rgba(255, 255, 255, 0.65)', 2, 1);
  return showLabel ? buildTopLabeledTexture(canvas, labelText, isBomb) : makePixelTexture(canvas, true);
}

function buildBeaconGroup(size, value, showLabel, isBomb, bombCountdown) {
  const group = new THREE.Group();
  const szKey = size.toFixed(3);

  const plinthMat = getSharedMat('mc_beacon_plinth_mat', () => new THREE.MeshStandardMaterial({
    color: 0x170E24, roughness: 0.45, metalness: 0.3
  })).clone();
  const base1 = new THREE.Mesh(
    getSharedGeo(`mc_beacon_b1_${szKey}`, () => new THREE.BoxGeometry(size * 0.86, size * 0.16, size * 0.86)),
    plinthMat
  );
  base1.position.y = -size * 0.40;
  const base2 = new THREE.Mesh(
    getSharedGeo(`mc_beacon_b2_${szKey}`, () => new THREE.BoxGeometry(size * 0.66, size * 0.12, size * 0.66)),
    plinthMat
  );
  base2.position.y = -size * 0.26;
  group.add(base1, base2);

  const core = new THREE.Mesh(
    getSharedGeo(`mc_beacon_star_${szKey}`, () => new THREE.OctahedronGeometry(size * 0.28, 0)),
    getSharedMat('mc_beacon_star_mat', () => new THREE.MeshStandardMaterial({
      color: 0xFFFFFF, emissive: new THREE.Color(0x7CF7FF), emissiveIntensity: 1.8, roughness: 0.1, metalness: 0.2
    })).clone()
  );
  core.position.y = size * 0.06;
  core.name = 'mc_beacon_core';
  group.add(core);

  const labelText = isBomb ? `💣${bombCountdown}` : String(value);
  const sideGlass = getSharedMat('mc_beacon_glass_side', () => new THREE.MeshPhysicalMaterial({
    map: getSharedTex('mc_beacon_glass_side_tex', () => buildGlassFrameTexture('', false)),
    transparent: true, roughness: 0.08, metalness: 0.05, clearcoat: 1.0, depthWrite: false
  })).clone();
  const topGlass = !showLabel
    ? sideGlass
    : isBomb
      ? getBoundedBombTopMat(`beacon_b_${bombCountdown}`, () => {
          const tex = buildGlassFrameTexture(labelText, true, true);
          return { tex, mat: new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.12, depthWrite: false }) };
        }).clone()
      : getSharedMat(`mc_beacon_glass_top_${labelText}`, () => new THREE.MeshStandardMaterial({
          map: getSharedTex(`mc_beacon_glass_top_tex_${labelText}`, () => buildGlassFrameTexture(labelText, true, false)),
          transparent: true, roughness: 0.12, depthWrite: false
        })).clone();

  const shell = new THREE.Mesh(
    getMergedBoxGeometry(size, false),
    showLabel ? [sideGlass, topGlass] : sideGlass
  );
  shell.name = 'mc_beacon_shell';
  shell.renderOrder = 4;
  group.add(shell);

  const beamGroup = new THREE.Group();
  beamGroup.name = 'mc_beacon_beam';
  beamGroup.position.y = size * 0.88;
  const innerBeam = new THREE.Mesh(
    getSharedGeo(`mc_beam_in_${szKey}`, () => new THREE.CylinderGeometry(size * 0.07, size * 0.08, size * 1.35, 8, 1, true)),
    getSharedMat('mc_beam_in_mat', () => new THREE.MeshBasicMaterial({
      color: 0xFFFFFF, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending
    })).clone()
  );
  const outerBeam = new THREE.Mesh(
    getSharedGeo(`mc_beam_out_${szKey}`, () => new THREE.CylinderGeometry(size * 0.15, size * 0.18, size * 1.35, 8, 1, true)),
    getSharedMat('mc_beam_out_mat', () => new THREE.MeshBasicMaterial({
      color: 0x38BDF8, transparent: true, opacity: 0.30, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending
    })).clone()
  );
  beamGroup.add(innerBeam, outerBeam);
  group.add(beamGroup);

  group.userData._core = core;
  group.userData._beam = beamGroup;
  return group;
}

export function createMinecraftTileMesh(value, { size = 1.4, showLabel = true, isWildcard = false, isBomb = false, bombCountdown = 0 } = {}) {
  const tier = getTier(isWildcard ? 4096 : value);
  const szKey = size.toFixed(3);
  let group;

  if (tier.id === 'beacon' && !isWildcard) {
    group = buildBeaconGroup(size, value, showLabel, isBomb, bombCountdown);
  } else {
    group = new THREE.Group();
    const boxGeo = getMergedBoxGeometry(size, tier.id === 'grass');
    const cube = new THREE.Mesh(boxGeo, cloneMaterialEntry(getCubeMaterials(value, showLabel, isWildcard, isBomb, bombCountdown)));
    cube.name = 'mc_cube';
    cube.castShadow = true;
    cube.receiveShadow = true;
    group.add(cube);

    if (tier.id === 'end_core') {
      const motes = new THREE.Group();
      motes.name = 'mc_end_motes';
      const moteGeo = getSharedGeo(`mc_mote_${szKey}`, () => new THREE.BoxGeometry(size * 0.08, size * 0.08, size * 0.08));
      const moteMat = getSharedMat('mc_mote_mat', () => new THREE.MeshBasicMaterial({ color: 0xE879F9 })).clone();
      for (let i = 0; i < 6; i++) {
        const m = new THREE.Mesh(moteGeo, moteMat);
        const angle = (i / 6) * Math.PI * 2;
        m.position.set(Math.cos(angle) * size * 0.60, ((i % 3) - 1) * size * 0.22, Math.sin(angle) * size * 0.60);
        motes.add(m);
      }
      group.add(motes);
      group.userData._motes = motes;
    }
  }

  group.userData.tileStyle = 'minecraft_evolution';
  group.userData.tierId = tier.id;
  group.userData.animTime = 0;
  return group;
}

export function updateMinecraftTileMesh(group, dt) {
  if (!group) return;
  const ud = group.userData;
  ud.animTime = (ud.animTime || 0) + dt;
  const t = ud.animTime;

  if (ud._core) {
    ud._core.rotation.y += dt * 1.4;
    ud._core.rotation.x = Math.sin(t * 1.8) * 0.35;
    ud._core.scale.setScalar(1 + 0.06 * Math.sin(t * 4));
  }
  if (ud._beam) {
    ud._beam.rotation.y += dt * 1.6;
  }
  if (ud._motes) {
    ud._motes.rotation.y += dt * 1.3;
    ud._motes.rotation.x += dt * 0.35;
  }
}

export function disposeMinecraftCache() {
  const disposedMats = new Set();
  for (const entry of cache.materials.values()) {
    const list = Array.isArray(entry) ? entry : [entry];
    for (const m of list) {
      if (!disposedMats.has(m)) {
        m.dispose();
        disposedMats.add(m);
      }
    }
  }
  cache.materials.clear();
  for (const entry of cache.bombTops.values()) {
    entry.mat.dispose();
    entry.tex.dispose();
  }
  cache.bombTops.clear();
  cache.baseFaces.clear();
  for (const tex of cache.textures.values()) tex.dispose();
  cache.textures.clear();
  for (const geo of cache.geometries.values()) geo.dispose();
  cache.geometries.clear();
}
