import * as THREE from 'three';

/**
 * Authentic 16x16 Pixel-Art Minecraft Voxel Tiles (v3) for 3D 2048 & Hypercube.
 * - Hand-crafted 16x16 Jappa-style pixel-art sprite matrices for all 12 tiers.
 * - Calibrated low-metalness PBR (0.00–0.18) so Iron/Gold/Diamond stay vivid.
 * - Crisp 5x7 Minecraft bitmap pixel digits (NearestFilter) + Wildcard ★ & Rush bomb borders.
 * - Engine optimizations preserved: 2/3-group merged BoxGeometry (6->2/3 draws/cube),
 *   tier-shared base faces, bounded Rush bomb LRU (24), cached anim refs, per-tile clones.
 */

export const MINECRAFT_TIERS = Object.freeze({
  2:    { id: 'dirt',        name: 'Dirt',        roughness: 0.94, metalness: 0.00, bumpScale: 0.006 },
  4:    { id: 'grass',       name: 'Grass Block', roughness: 0.90, metalness: 0.00, bumpScale: 0.006 },
  8:    { id: 'oak_planks',  name: 'Oak Planks',  roughness: 0.84, metalness: 0.00, bumpScale: 0.010 },
  16:   { id: 'cobblestone', name: 'Cobblestone', roughness: 0.88, metalness: 0.00, bumpScale: 0.014 },
  32:   { id: 'iron',        name: 'Iron Block',  roughness: 0.42, metalness: 0.14, bumpScale: 0.005 },
  64:   { id: 'gold',        name: 'Gold Block',  roughness: 0.36, metalness: 0.16, bumpScale: 0.005 },
  128:  { id: 'redstone',    name: 'Redstone',    roughness: 0.48, metalness: 0.08, bumpScale: 0.008, emissiveIntensity: 0.85 },
  256:  { id: 'diamond',     name: 'Diamond',     roughness: 0.28, metalness: 0.12, bumpScale: 0.005, emissiveIntensity: 0.35 },
  512:  { id: 'obsidian',    name: 'Obsidian',    roughness: 0.55, metalness: 0.10, bumpScale: 0.010, emissiveIntensity: 1.35 },
  1024: { id: 'netherite',   name: 'Netherite',   roughness: 0.48, metalness: 0.18, bumpScale: 0.012, emissiveIntensity: 1.15 },
  2048: { id: 'beacon',      name: 'Beacon',      roughness: 0.14, metalness: 0.05, emissiveIntensity: 1.50 },
  4096: { id: 'end_core',    name: 'End Core',    roughness: 0.42, metalness: 0.12, bumpScale: 0.010, emissiveIntensity: 1.30 }
});

const SPRITES = Object.freeze({
  dirt: {
    pal: { a: '#866043', b: '#79553A', c: '#6B4A31', d: '#966C4A', e: '#5B3E2A', g: '#8F8F8F' },
    rows: [
      'abdbacbaabdcbaab', 'bcabbdcbabacbdba', 'aabcbabdgcbabacb', 'dbacbcaebacbdcba',
      'bacdbabccbabacbd', 'abacbdbaabdbacba', 'cbabacbdbcaabcbd', 'abdbgcbaabdbacba',
      'bcaebacbdbabacbd', 'aabccbdbaabcbaba', 'dbabacbacbdbaacb', 'bacbdbaabacbdgca',
      'abacbdbcaabcaebb', 'cbabacbdbaabccba', 'abdbacbacbdbacba', 'bcabdbabacbabdcb'
    ]
  },
  grass_top: {
    pal: { a: '#69A93C', b: '#5C9B31', c: '#4E8927', d: '#7ABA48', e: '#8ACA55', f: '#437820' },
    rows: [
      'abdbacbaabdcbaab', 'beabbdcbabacbdba', 'aabcbabdfcbabacb', 'dbacbcaeaacbdcba',
      'bacdbabccbabacbd', 'abacbdbaabdbacba', 'cbabacbdbcaabcbd', 'abdbecbaabdbacba',
      'bcafbacbdbabacbd', 'aabccbdbaabcbaba', 'dbabacbacbdbaacb', 'bacbdbaabacbdeca',
      'abacbdbcaabcafab', 'cbabacbdbaabccba', 'abdbacbacbdbacba', 'bcabdbabacbabdcb'
    ]
  },
  grass_side: {
    pal: {
      '1': '#7DC149', '2': '#69A93C', '3': '#57962D', '4': '#457C20', s: '#4A3120',
      a: '#866043', b: '#79553A', c: '#6B4A31', d: '#966C4A', e: '#5B3E2A', g: '#8F8F8F'
    },
    rows: [
      '1211212112121121', '2322322322322322', '3432343234323433', 's4s34s43s443s43s',
      'asbs4ssbs4ssbs4s', 'abacssbaabsbacss', 'cbabacbdbcaabcbd', 'abdbgcbaabdbacba',
      'bcaebacbdbabacbd', 'aabccbdbaabcbaba', 'dbabacbacbdbaacb', 'bacbdbaabacbdgca',
      'abacbdbcaabcaebb', 'cbabacbdbaabccba', 'abdbacbacbdbacba', 'bcabdbabacbabdcb'
    ]
  },
  oak_planks: {
    pal: { h: '#C49E63', a: '#B48F55', b: '#A2824E', c: '#927342', d: '#7F6235', s: '#644B25' },
    rows: [
      'hhhhhshhhhhhhhhh', 'aabacshaabacbaab', 'bcabdsbcabdcbabc', 'ssssssssssssssss',
      'hhhhhhhhhhhhshhh', 'bacbaabacbaasbaa', 'cabdcbabdcbashbc', 'ssssssssssssssss',
      'hhhshhhhhhhhhhhh', 'abashaabacbaabac', 'bdcsbcabdcbabcab', 'ssssssssssssssss',
      'hhhhhhhhhhshhhhh', 'acbaabacbashaaba', 'bdcbabcabdsbcabd', 'ssssssssssssssss'
    ]
  },
  cobblestone: {
    pal: { l: '#B5B5B5', a: '#9B9B9B', b: '#828282', c: '#6B6B6B', d: '#555555', m: '#3D3D3D' },
    rows: [
      'mlllllmlllamlllm', 'laaabamlabbmlabm', 'labbccmbbcdmbbcm', 'mbccddmmlllamcdm',
      'mmlllamlaabammmm', 'llaaabmlabbcmllm', 'labbbcmbbccdmabm', 'bbccddmmccddmbbm',
      'mmccmmllllamccdm', 'llllamlaaabammmm', 'laaabmlabbbcmllm', 'abbccmbbccddmabm',
      'mbcdmmlllamccddm', 'mmllmlaaabammllm', 'laabmlabbbcmabam', 'mbcdmmccddmmccdm'
    ]
  },
  iron: {
    pal: { w: '#FFFFFF', h: '#EFEFEF', a: '#DCDCDC', b: '#C8C8C8', c: '#B0B0B0', d: '#949494' },
    rows: [
      'wwwwwwwwwwwwwwwc', 'whhhhhhhhhhhhhhc', 'whhwwwwwwwwwwbhc', 'whwbbbaaaahhwahc',
      'whwbbaaaahhhaahc', 'whwbaaaahhhaaahc', 'whwaaaahhhaaaahc', 'whwaaahhhaaaabhc',
      'whwaahhhaaaabbhc', 'whwahhhaaaabbbhc', 'whwhhhaaaabbbbhc', 'whwhhaaaabbbbbhc',
      'whwhbbbbbbbbbbhc', 'whccccccccccccbc', 'wccccccccccccccd', 'cddddddddddddddd'
    ]
  },
  gold: {
    pal: { w: '#FFFCE0', h: '#FFF275', a: '#FAD64A', b: '#EAB31A', c: '#CA8A0C', d: '#9E6506' },
    rows: [
      'wwwwwwwwwwwwwwwc', 'whhhhhhhhhhhhhhc', 'whhwwwwwwwwwwbhc', 'whwbbbaaaahhwahc',
      'whwbbaaaahhhaahc', 'whwbaaaahhhaaahc', 'whwaaaahhhaaaahc', 'whwaaahhhaaaabhc',
      'whwaahhhaaaabbhc', 'whwahhhaaaabbbhc', 'whwhhhaaaabbbbhc', 'whwhhaaaabbbbbhc',
      'whwhbbbbbbbbbbhc', 'whccccccccccccbc', 'wccccccccccccccd', 'cddddddddddddddd'
    ]
  },
  redstone: {
    pal: { w: '#FF9E88', h: '#FF4733', a: '#E01F14', b: '#B5110A', c: '#850A06', d: '#5C0503' },
    emissiveChars: { w: '#FF8A70', h: '#FF2E1A' },
    rows: [
      'hhhhhhhhhhhhhhhc', 'hwwhhhaaaahhhhhc', 'hwahbbbbbbbbaahc', 'hhbbaaahhhbaabbc',
      'hhbaahwwhhbaabbc', 'hhaahwhaaabaaabc', 'hhaahaaabbbbaabc', 'hhabaaabccbbabbc',
      'hhabbabccbbbabbc', 'hhabbbccbaahabbc', 'hhabbbbaahwhabbc', 'hhbbbaahwwhaabbc',
      'hhbbbaaaahbaabbc', 'hccbbbbbbbbbbccc', 'hccccccccccccccd', 'cddddddddddddddd'
    ]
  },
  diamond: {
    pal: { w: '#ECFFFF', h: '#90FCF2', a: '#4AEDD9', b: '#2CBAA8', c: '#1D8F82', d: '#12635B' },
    emissiveChars: { w: '#A6FFF8' },
    rows: [
      'wwwwwwwwwwwwwwwc', 'whhhhhhhhhhhhhhc', 'whhwwwwwwwwwwbhc', 'whwbbbaaaahhwahc',
      'whwbbaaaahhhaahc', 'whwbaaaahhhaaahc', 'whwaaaahhhaaaahc', 'whwaaahhhaaaabhc',
      'whwaahhhaaaabbhc', 'whwahhhaaaabbbhc', 'whwhhhaaaabbbbhc', 'whwhhaaaabbbbbhc',
      'whwhbbbbbbbbbbhc', 'whccccccccccccbc', 'wccccccccccccccd', 'cddddddddddddddd'
    ]
  },
  obsidian: {
    pal: { a: '#100B1C', b: '#1C1330', c: '#2D1E4A', d: '#432D6B', p: '#A64DFF', w: '#E7C2FF' },
    emissiveChars: { p: '#A64DFF', w: '#F0D4FF' },
    rows: [
      'abcbbaabcbbaabcb', 'bcdbabbcdbaabcda', 'cbaaabccbabbcbaa', 'baabpwcbaaabcbab',
      'abcpwpbabcdbabcb', 'bcbapbabcaaabcda', 'cdbaabcbbaabcbba', 'baabcbdabcdbaabc',
      'abcbdaaabcbaabpw', 'bcdbaabcbbaabpwp', 'cbaabpwcbbaabapb', 'baabpwpbcdbaabcb',
      'abcbapbcbaaabcda', 'bcdbaabcbabbcbaa', 'cbaabcdbabcbbaab', 'baabcbaabcdbaabc'
    ]
  },
  netherite: {
    pal: { h: '#6B5E60', a: '#4E4547', b: '#3B3436', c: '#292325', d: '#1C1719', g: '#E59830' },
    emissiveChars: { g: '#FFA834' },
    rows: [
      'hhhhhhhhhhhhhhhc', 'haaaaaaaaaaaaaac', 'habbbbbbbbbbbbbc', 'hbgccccccccccgbc',
      'hbcchhhhhhhhccbc', 'hbchaaaaaaaahcbc', 'hbchabddddbahcbc', 'hbchabdhhdbahcbc',
      'hbchabdaadbahcbc', 'hbchabddddbahcbc', 'hbchabbbbbbahcbc', 'hbchbbbbbbbbhcbc',
      'hbgccccccccccgbc', 'hbbbbbbbbbbbbbbc', 'hccccccccccccccd', 'cddddddddddddddd'
    ]
  },
  end_core: {
    pal: { d: '#0C0A18', a: '#1B3B38', b: '#2F665E', h: '#5EA89B', e: '#E3DDA8', p: '#34D399', w: '#D1FAE5' },
    emissiveChars: { p: '#34D399', w: '#D1FAE5' },
    rows: [
      'hhhhhhhhhhhhhhha', 'heeeeeeeeeeeeeea', 'hebbbbbbbbbbbbea', 'hebaaaaaaaaaabea',
      'hebadppppppdabea', 'hebappwwwwppabea', 'hebapwwddwwpabea', 'hebapwddddwpabea',
      'hebapwddddwpabea', 'hebapwwddwwpabea', 'hebappwwwwppabea', 'hebadppppppdabea',
      'hebaaaaaaaaaabea', 'hebbbbbbbbbbbbea', 'heeeeeeeeeeeeeea', 'aaaaaaaaaaaaaaaa'
    ]
  }
});

// Crisp 5x7 Minecraft-style bitmap pixel glyphs (0-9, Wildcard ★, Rush alert !)
const PIXEL_GLYPHS = Object.freeze({
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['01110', '10000', '11110', '10001', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
  '★': ['00100', '00100', '11111', '01110', '01110', '10101', '10001'],
  '!': ['00100', '00100', '00100', '00100', '00100', '00000', '00100']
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

// Clone cached materials per tile while keeping shared slots within a single cube
function cloneMaterialEntry(entry) {
  if (!Array.isArray(entry)) return entry.clone();
  const clonedMap = new Map();
  return entry.map((m) => {
    if (!clonedMap.has(m)) clonedMap.set(m, m.clone());
    return clonedMap.get(m);
  });
}

function renderSprite16(spriteKey) {
  const sp = SPRITES[spriteKey] || SPRITES.dirt;
  const { canvas: albedo, ctx } = createCanvas(16, 16);
  const hasEm = Boolean(sp.emissiveChars);
  const { canvas: emissive, ctx: emCtx } = hasEm ? createCanvas(16, 16) : { canvas: null, ctx: null };
  if (emCtx) {
    emCtx.fillStyle = '#000000';
    emCtx.fillRect(0, 0, 16, 16);
  }
  for (let y = 0; y < 16; y++) {
    const row = sp.rows[y];
    for (let x = 0; x < 16; x++) {
      const ch = row[x];
      ctx.fillStyle = sp.pal[ch] || '#FF00FF';
      ctx.fillRect(x, y, 1, 1);
      if (emCtx && sp.emissiveChars[ch]) {
        emCtx.fillStyle = sp.emissiveChars[ch];
        emCtx.fillRect(x, y, 1, 1);
      }
    }
  }
  return { albedo, emissive };
}

function buildBump16(albedoCanvas) {
  const { canvas, ctx } = createCanvas(16, 16);
  ctx.drawImage(albedoCanvas, 0, 0);
  const img = ctx.getImageData(0, 0, 16, 16);
  for (let i = 0; i < img.data.length; i += 4) {
    const lum = Math.round(0.299 * img.data[i] + 0.587 * img.data[i + 1] + 0.114 * img.data[i + 2]);
    img.data[i] = img.data[i + 1] = img.data[i + 2] = lum;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

// 64x64 pixel-aligned top face (4x upscale of 16x16 sprite) + 5x7 Minecraft bitmap digits with 8-way outline
function buildTopLabeledTexture(albedo16, labelText, isBomb = false) {
  const { canvas, ctx } = createCanvas(64, 64);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(albedo16, 0, 0, 64, 64);

  if (isBomb) {
    ctx.fillStyle = '#EF4444';
    ctx.fillRect(0, 0, 64, 4);
    ctx.fillRect(0, 60, 64, 4);
    ctx.fillRect(0, 4, 4, 56);
    ctx.fillRect(60, 4, 4, 56);
  }

  const str = String(labelText);
  const len = str.length;
  const p = len >= 4 ? 2 : len === 3 ? 3 : 4;
  const digitW = 5 * p;
  const digitH = 7 * p;
  const gap = p;
  const totalW = len * digitW + (len - 1) * gap;
  const startX = Math.floor((64 - totalW) / 2);
  const startY = Math.floor((64 - digitH) / 2);

  const stamp = (ox, oy, color) => {
    ctx.fillStyle = color;
    for (let i = 0; i < len; i++) {
      const glyph = PIXEL_GLYPHS[str[i]];
      if (!glyph) continue;
      const gx = startX + i * (digitW + gap);
      for (let r = 0; r < 7; r++) {
        for (let c = 0; c < 5; c++) {
          if (glyph[r][c] === '1') ctx.fillRect(gx + c * p + ox, startY + r * p + oy, p, p);
        }
      }
    }
  };

  const o = Math.max(1, Math.floor(p * 0.5));
  const outlineCol = isBomb ? '#7F1D1D' : '#121212';
  const fillCol = str === '★' ? '#FDE047' : isBomb ? '#FECACA' : '#FFFFFF';
  stamp(o * 2, o * 2, 'rgba(0, 0, 0, 0.72)');
  for (const [dx, dy] of [[-o, 0], [o, 0], [0, -o], [0, o], [-o, -o], [o, -o], [-o, o], [o, o]]) {
    stamp(dx, dy, outlineCol);
  }
  stamp(0, 0, fillCol);
  return makePixelTexture(canvas, true);
}

function makeFaceMat(tier, map, bump, emMap) {
  const props = { map, roughness: tier.roughness, metalness: tier.metalness };
  if (bump) { props.bumpMap = bump; props.bumpScale = tier.bumpScale; }
  if (emMap) {
    props.emissive = new THREE.Color(0xFFFFFF);
    props.emissiveMap = emMap;
    props.emissiveIntensity = tier.emissiveIntensity ?? 1.0;
  }
  return new THREE.MeshStandardMaterial(props);
}

// Built ONCE per tier (12 total) so Rush bomb countdown ticks never re-run getImageData or duplicate side/bottom materials
function getBaseFaceSet(tier) {
  if (cache.baseFaces.has(tier.id)) return cache.baseFaces.get(tier.id);
  const sideKey = tier.id === 'grass' ? 'grass_side' : tier.id;
  const topKey = tier.id === 'grass' ? 'grass_top' : tier.id;
  const botKey = tier.id === 'grass' ? 'dirt' : tier.id;

  const sideMaps = renderSprite16(sideKey);
  const topMaps = topKey === sideKey ? sideMaps : renderSprite16(topKey);
  const botMaps = botKey === sideKey ? sideMaps : renderSprite16(botKey);

  const sideTex = getSharedTex(`mc_${tier.id}_side`, () => makePixelTexture(sideMaps.albedo, true));
  const botTex = botKey === sideKey ? sideTex : getSharedTex('mc_grass_bot', () => makePixelTexture(botMaps.albedo, true));
  const sideEm = sideMaps.emissive ? getSharedTex(`mc_${tier.id}_em`, () => makePixelTexture(sideMaps.emissive, true)) : null;
  const sideBump = tier.bumpScale ? getSharedTex(`mc_${tier.id}_bump`, () => makePixelTexture(buildBump16(sideMaps.albedo), false)) : null;

  const sideMat = getSharedMat(`mc_${tier.id}_side_mat`, () => makeFaceMat(tier, sideTex, sideBump, sideEm));
  const botMat = botKey === sideKey ? sideMat : getSharedMat('mc_grass_bot_mat', () => makeFaceMat(tier, botTex, null, null));

  const set = { sideMat, botMat, sideBump, sideEm, topAlbedo16: topMaps.albedo };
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
  const base = getBaseFaceSet(tier);
  const isGrass = tier.id === 'grass';

  if (!showLabel) {
    if (!isGrass) return base.sideMat;
    const topMat = getSharedMat('mc_grass_top_raw', () => makeFaceMat(
      tier, getSharedTex('mc_grass_top_raw_tex', () => makePixelTexture(base.topAlbedo16, true)), base.sideBump, base.sideEm
    ));
    return [base.sideMat, topMat, base.botMat];
  }

  // Keep End Core's bright center eye from washing out the 4096 pixel label on top while sides stay emissive
  const topEm = tier.id === 'end_core' ? null : base.sideEm;
  const topLabel = isWildcard ? '★' : (isBomb ? `!${bombCountdown}` : String(value));
  const topMat = isBomb
    ? getBoundedBombTopMat(`b_${tier.id}_${bombCountdown}`, () => {
        const tex = buildTopLabeledTexture(base.topAlbedo16, topLabel, true);
        return { tex, mat: makeFaceMat(tier, tex, base.sideBump, topEm) };
      })
    : getSharedMat(`mc_top_${isWildcard ? 'star' : value}`, () => {
        const tex = getSharedTex(`mc_top_tex_${isWildcard ? 'star' : value}`, () => buildTopLabeledTexture(base.topAlbedo16, topLabel, false));
        return makeFaceMat(tier, tex, base.sideBump, topEm);
      });

  return isGrass ? [base.sideMat, topMat, base.botMat] : [base.sideMat, topMat];
}

function buildGlassFrameTexture(labelText, showLabel, isBomb = false) {
  const { canvas, ctx } = createCanvas(16, 16);
  ctx.clearRect(0, 0, 16, 16);
  ctx.fillStyle = 'rgba(186, 234, 255, 0.94)';
  ctx.fillRect(0, 0, 16, 1);
  ctx.fillRect(0, 15, 16, 1);
  ctx.fillRect(0, 0, 1, 16);
  ctx.fillRect(15, 0, 1, 16);
  ctx.fillStyle = 'rgba(218, 245, 255, 0.22)';
  ctx.fillRect(1, 1, 14, 14);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.fillRect(2, 2, 3, 1);
  ctx.fillRect(2, 3, 1, 2);
  ctx.fillRect(12, 13, 2, 1);
  return showLabel ? buildTopLabeledTexture(canvas, labelText, isBomb) : makePixelTexture(canvas, true);
}

function buildBeaconGroup(size, value, showLabel, isBomb, bombCountdown) {
  const group = new THREE.Group();
  const szKey = size.toFixed(3);

  const plinthMat = getSharedMat('mc_beacon_plinth_mat', () => new THREE.MeshStandardMaterial({
    color: 0x1A1128, roughness: 0.65, metalness: 0.10
  })).clone();
  const base1 = new THREE.Mesh(getSharedGeo(`mc_beacon_b1_${szKey}`, () => new THREE.BoxGeometry(size * 0.86, size * 0.16, size * 0.86)), plinthMat);
  base1.position.y = -size * 0.40;
  const base2 = new THREE.Mesh(getSharedGeo(`mc_beacon_b2_${szKey}`, () => new THREE.BoxGeometry(size * 0.66, size * 0.12, size * 0.66)), plinthMat);
  base2.position.y = -size * 0.26;
  group.add(base1, base2);

  // Authentic Minecraft voxel-cube glowing Nether Star core
  const core = new THREE.Mesh(
    getSharedGeo(`mc_beacon_star_${szKey}`, () => new THREE.BoxGeometry(size * 0.44, size * 0.44, size * 0.44)),
    getSharedMat('mc_beacon_star_mat', () => new THREE.MeshStandardMaterial({
      color: 0xD8FFFF, emissive: new THREE.Color(0x5EEAD4), emissiveIntensity: 1.65, roughness: 0.20, metalness: 0.05
    })).clone()
  );
  core.position.y = size * 0.06;
  core.name = 'mc_beacon_core';
  group.add(core);

  const labelText = isBomb ? `!${bombCountdown}` : String(value);
  const sideGlass = getSharedMat('mc_beacon_glass_side', () => new THREE.MeshStandardMaterial({
    map: getSharedTex('mc_beacon_glass_side_tex', () => buildGlassFrameTexture('', false)),
    transparent: true, roughness: 0.15, metalness: 0.05, depthWrite: false
  })).clone();
  const topGlass = !showLabel
    ? sideGlass
    : isBomb
      ? getBoundedBombTopMat(`beacon_b_${bombCountdown}`, () => {
          const tex = buildGlassFrameTexture(labelText, true, true);
          return { tex, mat: new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.15, depthWrite: false }) };
        }).clone()
      : getSharedMat(`mc_beacon_glass_top_${labelText}`, () => new THREE.MeshStandardMaterial({
          map: getSharedTex(`mc_beacon_glass_top_tex_${labelText}`, () => buildGlassFrameTexture(labelText, true, false)),
          transparent: true, roughness: 0.15, depthWrite: false
        })).clone();

  const shell = new THREE.Mesh(getMergedBoxGeometry(size, false), showLabel ? [sideGlass, topGlass] : sideGlass);
  shell.name = 'mc_beacon_shell';
  shell.renderOrder = 4;
  group.add(shell);

  // Dual-layer voxel-authentic square cross-section sky beam
  const beamGroup = new THREE.Group();
  beamGroup.name = 'mc_beacon_beam';
  beamGroup.position.y = size * 0.86;
  const innerBeam = new THREE.Mesh(
    getSharedGeo(`mc_beam_in_${szKey}`, () => new THREE.BoxGeometry(size * 0.14, size * 1.28, size * 0.14)),
    getSharedMat('mc_beam_in_mat', () => new THREE.MeshBasicMaterial({
      color: 0xFFFFFF, transparent: true, opacity: 0.76, depthWrite: false, blending: THREE.AdditiveBlending
    })).clone()
  );
  const outerBeam = new THREE.Mesh(
    getSharedGeo(`mc_beam_out_${szKey}`, () => new THREE.BoxGeometry(size * 0.28, size * 1.28, size * 0.28)),
    getSharedMat('mc_beam_out_mat', () => new THREE.MeshBasicMaterial({
      color: 0x38BDF8, transparent: true, opacity: 0.28, depthWrite: false, blending: THREE.AdditiveBlending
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
    group.add(cube);

    if (tier.id === 'end_core') {
      const motes = new THREE.Group();
      motes.name = 'mc_end_motes';
      const moteGeo = getSharedGeo(`mc_mote_${szKey}`, () => new THREE.BoxGeometry(size * 0.08, size * 0.08, size * 0.08));
      const moteMat = getSharedMat('mc_mote_mat', () => new THREE.MeshBasicMaterial({ color: 0x34D399 })).clone();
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
    ud._core.scale.setScalar(1 + 0.05 * Math.sin(t * 4));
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
