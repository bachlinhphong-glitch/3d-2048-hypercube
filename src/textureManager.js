import * as THREE from 'three';
import { TILE_STYLES, TILE_STYLES_GENTLE_LIGHT, TILE_STYLES_GENTLE_DARK } from './tilePalettes.js';
import { drawDiamondStar, drawCornerDiamond, _drawGrandFaceOverlay, _drawGrandSpriteDisc, drawGrand1024Face, drawGrand1024Sprite, drawCornerJewel, drawRoyalCrown, drawWildcardFace, drawWildcardSprite, drawGrand2048Face, drawGrand2048Sprite } from './tilePrestigeArt.js';
import { getAsteroidTexture, getMagmaTexture, getGasGiantTexture, getSaturnRingTexture, getPulsarCoronaTexture, getBlackHoleDiskTexture, getCelestialMaterial } from './celestialTextures.js';
export { TILE_STYLES, TILE_STYLES_GENTLE_LIGHT, TILE_STYLES_GENTLE_DARK };

export class TextureManager {
  constructor() {
    this.textureCache = new Map();
    this.materialCache = new Map();
    this.spriteTextureCache = new Map();
    this._bombTexQueue = [];
    this._bombMatQueue = [];
    this.isHyperNeon = false;
    this.currentTheme = 'galaxy';
  }

  setTheme(theme) {
    const normalized = theme === 'zen_clay' ? 'gentle_light' : theme === 'modern_slate' ? 'gentle_dark' : theme;
    if (this.currentTheme === normalized) return;
    this.currentTheme = normalized;
    this.disposeAll();
  }

  _isLight() {
    return this.currentTheme === 'gentle_light';
  }

  _isDark() {
    return this.currentTheme === 'gentle_dark';
  }

  setHyperNeon(enabled) {
    if (this.isHyperNeon === enabled) return;
    this.isHyperNeon = enabled;
    this.disposeAll();
  }

  disposeAll() {
    this.materialCache.forEach(mat => {
      if (Array.isArray(mat)) {
        mat.forEach(m => m && m.dispose && m.dispose());
      } else if (mat && mat.dispose) {
        mat.dispose();
      }
    });
    this.materialCache.clear();

    this.textureCache.forEach(tex => {
      if (tex && tex.dispose) tex.dispose();
    });
    this.textureCache.clear();

    this.spriteTextureCache.forEach(tex => {
      if (tex && tex.dispose) tex.dispose();
    });
    this.spriteTextureCache.clear();
    this._bombTexQueue.length = 0;
    this._bombMatQueue.length = 0;
  }

  _evictBoundedBomb(queue, cacheMap, key, isMaterial = false) {
    queue.push({ cacheMap, key });
    while (queue.length > 24) {
      const oldest = queue.shift();
      const val = oldest.cacheMap.get(oldest.key);
      if (!val) continue;
      oldest.cacheMap.delete(oldest.key);
      if (isMaterial && Array.isArray(val)) {
        new Set(val).forEach((m) => m?.dispose?.());
      } else {
        val?.dispose?.();
      }
    }
  }

  getStyle(value) {
    if (this._isLight()) {
      return TILE_STYLES_GENTLE_LIGHT[value] || { bg: '#e2dad0', text: '#776e65', emissive: '#000000', intensity: 0, rim: '#ffffff' };
    }
    if (this._isDark()) {
      return TILE_STYLES_GENTLE_DARK[value] || { bg: '#1c1917', text: '#fef3e2', emissive: '#000000', intensity: 0, rim: '#38322c' };
    }
    if (TILE_STYLES[value]) {
      return TILE_STYLES[value];
    }
    return {
      bg: '#1e293b',
      text: '#38bdf8',
      emissive: '#0ea5e9',
      intensity: 0.95,
      rim: '#7dd3fc'
    };
  }

  _finalizeCanvasTexture(canvas, cacheKey, targetCache = this.textureCache, isBomb = false) {
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.generateMipmaps = true;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.anisotropy = 4;
    texture.needsUpdate = true;
    targetCache.set(cacheKey, texture);
    if (isBomb) this._evictBoundedBomb(this._bombTexQueue, targetCache, cacheKey, false);
    return texture;
  }

  _drawMinimalistTileFace(ctx, size, value, style, isLight, isBomb, bombCountdown) {
    const grad = ctx.createLinearGradient(0, 0, size, size);
    if (isBomb) {
      grad.addColorStop(0, '#e05347');
      grad.addColorStop(1, '#991b1b');
    } else if (isLight) {
      grad.addColorStop(0, this.adjustBrightness(style.bg, 4));
      grad.addColorStop(0.5, style.bg);
      grad.addColorStop(1, this.adjustBrightness(style.bg, -5));
    } else {
      grad.addColorStop(0, this.adjustBrightness(style.bg, 6));
      grad.addColorStop(0.5, style.bg);
      grad.addColorStop(1, this.adjustBrightness(style.bg, -8));
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = isLight ? 'rgba(255, 255, 255, 0.65)' : 'rgba(255, 255, 255, 0.10)';
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, size - 20, size - 20);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const str = String(value);
    const fontSize = this._getDigitFontSize(str);
    ctx.font = `800 ${fontSize}px "Clear Sans", -apple-system, BlinkMacSystemFont, "SF Pro Display", "Plus Jakarta Sans", "Inter", sans-serif`;

    if (isLight) {
      if (value <= 4) {
        ctx.shadowColor = 'rgba(255, 255, 255, 0.45)';
        ctx.shadowBlur = 0;
        ctx.shadowOffsetY = 1;
      } else if (value >= 128) {
        ctx.save();
        ctx.strokeStyle = 'rgba(90, 50, 0, 0.3)';
        ctx.lineWidth = str.length >= 4 ? 6 : 8;
        ctx.lineJoin = 'round';
        ctx.strokeText(str, size / 2, size / 2 + (isBomb ? -26 : 6));
        ctx.restore();
        ctx.shadowColor = 'rgba(75, 45, 5, 0.45)';
        ctx.shadowBlur = 5;
        ctx.shadowOffsetY = 2;
      } else {
        ctx.shadowColor = 'rgba(0, 0, 0, 0.22)';
        ctx.shadowBlur = 4;
        ctx.shadowOffsetY = 2;
      }
    } else {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
      ctx.shadowBlur = 8;
      ctx.shadowOffsetY = 3;
    }

    ctx.fillStyle = isBomb ? '#ffffff' : style.text;
    ctx.fillText(str, size / 2, size / 2 + (isBomb ? -26 : 6));
    if (isBomb) {
      ctx.fillStyle = '#fef08a';
      ctx.font = '800 72px sans-serif';
      ctx.fillText(`💣 ${bombCountdown}s`, size / 2, size / 2 + 130);
    }
  }

  _drawNeonTileFace(ctx, size, value, style, isBomb, bombCountdown) {
    const grad = ctx.createLinearGradient(0, 0, size, size);
    if (isBomb) {
      grad.addColorStop(0, '#ff4757');
      grad.addColorStop(0.5, '#b31217');
      grad.addColorStop(1, '#3b0609');
    } else if (this.isHyperNeon) {
      grad.addColorStop(0, this.adjustBrightness(style.bg, 40));
      grad.addColorStop(0.48, style.bg);
      grad.addColorStop(1, this.adjustBrightness(style.bg, -35));
    } else {
      grad.addColorStop(0, this.adjustBrightness(style.bg, 32));
      grad.addColorStop(0.45, style.bg);
      grad.addColorStop(1, this.adjustBrightness(style.bg, -30));
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    const centerRadial = ctx.createRadialGradient(size / 2, size / 2 - 15, 20, size / 2, size / 2, size * 0.48);
    centerRadial.addColorStop(0, 'rgba(255, 255, 255, 0.24)');
    centerRadial.addColorStop(0.65, 'rgba(255, 255, 255, 0.05)');
    centerRadial.addColorStop(1, 'rgba(0, 0, 0, 0.28)');
    ctx.fillStyle = centerRadial;
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.lineWidth = 1;
    for (let i = 48; i < size; i += 48) {
      ctx.beginPath(); ctx.moveTo(i, 24); ctx.lineTo(i, size - 24); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(24, i); ctx.lineTo(size - 24, i); ctx.stroke();
    }

    ctx.save();
    ctx.beginPath();
    ctx.ellipse(size / 2, 70, size * 0.42, 65, 0, 0, Math.PI * 2);
    const sheenGrad = ctx.createLinearGradient(0, 0, 0, 140);
    sheenGrad.addColorStop(0, 'rgba(255, 255, 255, 0.46)');
    sheenGrad.addColorStop(0.7, 'rgba(255, 255, 255, 0.12)');
    sheenGrad.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = sheenGrad;
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = isBomb ? 'rgba(255, 71, 87, 0.9)' : (style.rim || '#ffffff');
    ctx.lineWidth = 8;
    ctx.shadowColor = isBomb ? '#ff3838' : (style.emissive || style.bg);
    ctx.shadowBlur = 12;
    ctx.strokeRect(18, 18, size - 36, size - 36);
    ctx.restore();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const str = String(value);
    const fontSize = this._getDigitFontSize(str);
    ctx.font = `900 ${fontSize}px "Outfit", "Montserrat", "Inter", -apple-system, sans-serif`;

    ctx.shadowColor = 'rgba(0, 0, 0, 0.95)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 8;
    ctx.fillText(str, size / 2, size / 2 + (isBomb ? -26 : 6));

    ctx.shadowColor = isBomb ? '#ff3838' : (style.emissive || style.bg);
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 0;
    ctx.fillText(str, size / 2, size / 2 + (isBomb ? -26 : 6));

    ctx.shadowColor = 'transparent';
    ctx.fillStyle = isBomb ? '#ffffff' : style.text;
    ctx.fillText(str, size / 2, size / 2 + (isBomb ? -26 : 6));

    if (isBomb) {
      ctx.fillStyle = '#fffa65';
      ctx.font = '900 78px "Montserrat", sans-serif';
      ctx.fillText(`💣 ${bombCountdown}s`, size / 2, size / 2 + 130);
    }
  }

  // Create high-res 512x512 CanvasTexture for cubes
  createCanvasTexture(value, isBomb = false, bombCountdown = 0, isWildcard = false) {
    const isWild = !!isWildcard || value === 0;
    const isLight = this._isLight();
    const isMinimalist = isLight || this._isDark();

    const cacheKey = isWild
      ? 'wildcard_face'
      : `${this.currentTheme}_${value}_${isBomb}_${bombCountdown}_${this.isHyperNeon}`;
    if (this.textureCache.has(cacheKey)) return this.textureCache.get(cacheKey);

    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    if (isWild) {
      this.drawWildcardFace(ctx, size);
      return this._finalizeCanvasTexture(canvas, cacheKey, this.textureCache, isBomb);
    }

    const style = this.getStyle(value);
    if (value === 2048 && !isBomb) {
      this.drawGrand2048Face(ctx, size, isMinimalist, isLight);
    } else if (value === 1024 && !isBomb) {
      this.drawGrand1024Face(ctx, size, isMinimalist, isLight);
    } else if (isMinimalist) {
      this._drawMinimalistTileFace(ctx, size, value, style, isLight, isBomb, bombCountdown);
    } else {
      this._drawNeonTileFace(ctx, size, value, style, isBomb, bombCountdown);
    }
    return this._finalizeCanvasTexture(canvas, cacheKey, this.textureCache, isBomb);
  }

  _drawSpriteBackdropAndRings(ctx, size, value, style, isLight, isBomb) {
    ctx.clearRect(0, 0, size, size);
    const radGrad = ctx.createRadialGradient(size / 2, size / 2, 20, size / 2, size / 2, 230);
    const baseColor = new THREE.Color(style.bg);
    const r = Math.round(baseColor.r * 255);
    const g = Math.round(baseColor.g * 255);
    const b = Math.round(baseColor.b * 255);

    if (isBomb) {
      radGrad.addColorStop(0, 'rgba(220, 38, 38, 0.95)');
      radGrad.addColorStop(0.75, 'rgba(185, 28, 28, 0.55)');
      radGrad.addColorStop(1, 'rgba(185, 28, 28, 0.0)');
    } else if (isLight) {
      radGrad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0.96)`);
      radGrad.addColorStop(0.75, `rgba(${r}, ${g}, ${b}, 0.82)`);
      radGrad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0.0)`);
    } else {
      radGrad.addColorStop(0, 'rgba(15, 23, 42, 0.72)');
      radGrad.addColorStop(0.75, 'rgba(15, 23, 42, 0.38)');
      radGrad.addColorStop(1, 'rgba(15, 23, 42, 0.0)');
    }
    ctx.fillStyle = radGrad;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, 230, 0, Math.PI * 2);
    ctx.fill();

    const ringColor = isBomb
      ? '#ff3838'
      : (isLight ? (value <= 4 ? '#d8cebf' : this.adjustBrightness(style.bg, -15)) : (style.emissive && style.emissive !== '#000000' ? style.emissive : style.bg));
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, 218, 0, Math.PI * 2);
    ctx.strokeStyle = ringColor;
    ctx.lineWidth = isLight ? 6 : 12;
    ctx.shadowColor = isLight ? 'transparent' : ringColor;
    ctx.shadowBlur = isLight ? 0 : 20;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(size / 2, size / 2, 198, 0, Math.PI * 2);
    ctx.strokeStyle = isBomb ? '#fffa65' : (isLight ? 'rgba(255, 255, 255, 0.45)' : 'rgba(255, 255, 255, 0.35)');
    ctx.lineWidth = 2.5;
    ctx.shadowColor = 'transparent';
    ctx.stroke();

    ctx.fillStyle = isBomb ? '#fffa65' : (isLight ? ringColor : (style.rim || '#ffffff'));
    [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2].forEach((angle) => {
      ctx.beginPath();
      ctx.arc(size / 2 + Math.cos(angle) * 208, size / 2 + Math.sin(angle) * 208, isLight ? 3 : 4, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  _drawSpriteValueLabel(ctx, size, value, style, isLight, isBomb, bombCountdown) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const str = String(value);
    const fontSize = this._getDigitFontSize(str, [185, 145, 110, 85]);
    ctx.font = `900 ${fontSize}px "Outfit", "Montserrat", "Inter", -apple-system, sans-serif`;

    if (isLight) {
      ctx.shadowColor = value <= 4 ? 'rgba(255, 255, 255, 0.8)' : 'rgba(0, 0, 0, 0.45)';
      ctx.shadowBlur = value <= 4 ? 4 : 10;
      ctx.shadowOffsetY = value <= 4 ? 1 : 4;
    } else {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.88)';
      ctx.shadowBlur = 16;
      ctx.shadowOffsetY = 6;
    }
    ctx.fillText(str, size / 2, size / 2 + (isBomb ? -26 : 5));

    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.fillStyle = isBomb ? '#ffffff' : (isLight ? (value <= 4 ? '#776e65' : '#ffffff') : (style.text || '#ffffff'));
    ctx.fillText(str, size / 2, size / 2 + (isBomb ? -26 : 5));

    if (isBomb) {
      ctx.fillStyle = '#fffa65';
      ctx.font = '900 68px "Montserrat", sans-serif';
      ctx.fillText(`💣 ${bombCountdown}`, size / 2, size / 2 + 110);
    }
  }

  // Create circular billboard sprite texture for Spheres, Octahedrons & Complex 3D Models
  createSpriteTexture(value, isBomb = false, bombCountdown = 0, isWildcard = false) {
    const isWild = !!isWildcard || value === 0;
    const isLight = this._isLight();
    const cacheKey = isWild
      ? 'wildcard_sprite'
      : `sprite_${this.currentTheme}_${value}_${isBomb}_${bombCountdown}`;
    if (this.spriteTextureCache.has(cacheKey)) return this.spriteTextureCache.get(cacheKey);

    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    if (isWild) {
      this.drawWildcardSprite(ctx, size);
      return this._finalizeCanvasTexture(canvas, cacheKey, this.spriteTextureCache, isBomb);
    }
    if (value === 2048 && !isBomb) {
      this.drawGrand2048Sprite(ctx, size, isLight);
      return this._finalizeCanvasTexture(canvas, cacheKey, this.spriteTextureCache, isBomb);
    }
    if (value === 1024 && !isBomb) {
      this.drawGrand1024Sprite(ctx, size, isLight);
      return this._finalizeCanvasTexture(canvas, cacheKey, this.spriteTextureCache, isBomb);
    }

    const style = this.getStyle(value);
    ctx.save();
    this._drawSpriteBackdropAndRings(ctx, size, value, style, isLight, isBomb);
    this._drawSpriteValueLabel(ctx, size, value, style, isLight, isBomb, bombCountdown);
    ctx.restore();
    return this._finalizeCanvasTexture(canvas, cacheKey, this.spriteTextureCache, isBomb);
  }

  _getDigitFontSize(str, sizes = [210, 160, 120, 90]) {
    if (str.length >= 5) return sizes[3];
    if (str.length === 4) return sizes[2];
    if (str.length === 3) return sizes[1];
    return sizes[0];
  }

  adjustBrightness(hex, percent) {
    const num = parseInt(hex.replace('#', ''), 16);
    const amt = Math.round(2.55 * percent);
    const R = Math.max(0, Math.min(255, (num >> 16) + amt));
    const G = Math.max(0, Math.min(255, ((num >> 8) & 0x00ff) + amt));
    const B = Math.max(0, Math.min(255, (num & 0x0000ff) + amt));
    return '#' + (0x1000000 + R * 0x10000 + G * 0x100 + B).toString(16).slice(1);
  }

  getTileMaterials(value, isBomb = false, bombCountdown = 0, isWildcard = false) {
    const isWild = !!isWildcard || value === 0;
    const matKey = `mat_${this.currentTheme}_${value}_${isBomb}_${bombCountdown}_${isWild}_${this.isHyperNeon}`;
    if (this.materialCache.has(matKey)) {
      return this.materialCache.get(matKey);
    }

    const isLight = this._isLight();
    const isDark = this._isDark();
    const isMinimalist = isLight || isDark;

    const style = this.getStyle(value);
    const texture = this.createCanvasTexture(value, isBomb, bombCountdown, isWild);

    const emissiveColor = isWild ? new THREE.Color(0xfbbf24) : new THREE.Color(isBomb ? 0xff2222 : (isMinimalist ? 0x000000 : style.emissive));
    const multiplier = this.isHyperNeon ? 1.5 : 1.0;
    const emissiveIntensity = isWild ? 0.35 : (isMinimalist ? 0 : ((isBomb ? 0.7 : style.intensity) * multiplier));

    const isGrand2048 = value >= 2048 && !isBomb && !isWild;
    const isGrand1024 = value === 1024 && !isBomb && !isWild;

    let roughness = isLight ? 0.55 : (isDark ? 0.48 : 0.18);
    let metalness = isLight ? 0.02 : (isDark ? 0.08 : 0.22);
    let finalEmissiveColor = emissiveColor;
    let finalEmissiveIntensity = emissiveIntensity;

    if (isWild) {
      roughness = 0.15;
      metalness = 0.35;
      finalEmissiveColor = new THREE.Color(0xfbbf24);
      finalEmissiveIntensity = 0.40;
    } else if (isGrand2048) {
      // Sovereign 24K Imperial Mirror Gold
      roughness = 0.10;
      metalness = 0.95;
      finalEmissiveColor = new THREE.Color(0xf59e0b);
      finalEmissiveIntensity = 0.42;
    } else if (isGrand1024) {
      // Platinum Diamond Sovereign
      roughness = 0.14;
      metalness = 0.88;
      finalEmissiveColor = new THREE.Color(0x38bdf8);
      finalEmissiveIntensity = 0.35;
    }

    const sideColor = isWild
      ? 0xff4d94
      : (isBomb 
        ? 0xcc1111 
        : (isGrand2048 ? 0xb45309 : (isGrand1024 ? 0x1e293b : style.bg)));

    // High-performance tactile standard material
    const faceMatWithText = new THREE.MeshStandardMaterial({
      map: texture,
      roughness: roughness,
      metalness: metalness,
      emissive: finalEmissiveColor,
      emissiveIntensity: finalEmissiveIntensity
    });

    const solidSideMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(sideColor),
      roughness: roughness,
      metalness: metalness,
      emissive: finalEmissiveColor,
      emissiveIntensity: finalEmissiveIntensity * 0.45
    });

    // ONLY the top face (+Y, index 2) displays the number and emblem!
    // All side faces (+X, -X, +Z, -Z) and bottom (-Y) use sleek solid materials
    // to keep the 3D isometric look clean, crisp, and prevent duplicate numbers.
    const materials = [
      solidSideMat,    // +X (Right vertical face)
      solidSideMat,    // -X (Left vertical face)
      faceMatWithText, // +Y (Top face - ONLY primary face has number!)
      solidSideMat,    // -Y (Bottom face)
      solidSideMat,    // +Z (Front vertical face - sleek solid accent)
      solidSideMat     // -Z (Back vertical face)
    ];

    this.materialCache.set(matKey, materials);
    if (isBomb && !isWild) this._evictBoundedBomb(this._bombMatQueue, this.materialCache, matKey, true);
    return materials;
  }

  getOctahedronMaterial(value, isBomb = false) {
    const key = `octa_${this.currentTheme}_${value}_${isBomb}_${this.isHyperNeon}`;
    if (this.materialCache.has(key)) return this.materialCache.get(key);

    const isLight = this._isLight();
    const style = this.getStyle(value);
    const color = new THREE.Color(isBomb ? 0xff3838 : style.bg);
    const emissiveColor = isBomb 
      ? new THREE.Color(0xff1111) 
      : (style.emissive && style.emissive !== '#000000' ? new THREE.Color(style.emissive) : new THREE.Color(style.bg));
    
    // High-performance crystal standard material (fast 60+ FPS on all GPUs)
    const mat = new THREE.MeshStandardMaterial({
      color: color,
      roughness: isLight ? 0.52 : 0.12,
      metalness: isLight ? 0.04 : 0.25,
      transparent: !isLight,
      opacity: isLight ? 1.0 : 0.92,
      emissive: emissiveColor,
      emissiveIntensity: isBomb ? 0.75 : (isLight ? 0 : (this.isHyperNeon ? 1.1 : (style.intensity ? Math.max(0.68, style.intensity * 1.15) : 0.68)))
    });
    this.materialCache.set(key, mat);
    return mat;
  }

  getOctahedronCoreMaterial(value, isBomb = false) {
    const key = `octa_core_${this.currentTheme}_${value}_${isBomb}_${this.isHyperNeon}`;
    if (this.materialCache.has(key)) return this.materialCache.get(key);

    const isLight = this._isLight();
    const style = this.getStyle(value);
    const emissive = isBomb 
      ? new THREE.Color(0xff2222) 
      : (style.emissive && style.emissive !== '#000000' ? new THREE.Color(style.emissive) : new THREE.Color(style.bg));
    const mat = new THREE.MeshStandardMaterial({
      color: emissive,
      emissive: emissive,
      emissiveIntensity: isBomb ? 0.8 : (isLight ? 0 : (style.intensity ? Math.max(1.3, style.intensity * 1.8) : 1.4)),
      roughness: isLight ? 0.55 : 0.1,
      metalness: isLight ? 0.05 : 0.8
    });
    this.materialCache.set(key, mat);
    return mat;
  }

  getOctahedronLineMaterial(valOrBomb = 2, isBomb = false) {
    const value = typeof valOrBomb === 'number' ? valOrBomb : 2;
    const bomb = typeof valOrBomb === 'boolean' ? valOrBomb : !!isBomb;
    const isLight = this._isLight();
    const key = `octa_lines_${this.currentTheme}_${value}_${bomb}_${this.isHyperNeon}`;
    if (this.materialCache.has(key)) return this.materialCache.get(key);

    const style = this.getStyle(value);
    const lineColor = bomb 
      ? 0xffff00 
      : (isLight ? (style.rim || style.bg) : 0xffffff);

    const lineMat = new THREE.LineBasicMaterial({
      color: new THREE.Color(lineColor),
      linewidth: 1.5,
      transparent: true,
      opacity: isLight ? 0.25 : 0.85
    });
    this.materialCache.set(key, lineMat);
    return lineMat;
  }

  getTorusMaterial(value, isBomb = false) {
    const key = `torus_${this.currentTheme}_${value}_${isBomb}_${this.isHyperNeon}`;
    if (this.materialCache.has(key)) return this.materialCache.get(key);

    const isLight = this._isLight();
    const style = this.getStyle(value);
    const emissive = isBomb 
      ? new THREE.Color(0xff1111) 
      : (style.emissive && style.emissive !== '#000000' ? new THREE.Color(style.emissive) : new THREE.Color(style.bg));
    const torusMat = new THREE.MeshStandardMaterial({
      color: isBomb ? 0xfffa65 : new THREE.Color(style.rim || style.bg),
      emissive: emissive,
      emissiveIntensity: isBomb ? 0.8 : (isLight ? 0 : 0.85),
      roughness: isLight ? 0.5 : 0.1,
      metalness: isLight ? 0.05 : 0.88
    });
    this.materialCache.set(key, torusMat);
    return torusMat;
  }

  getBillboardMaterial(value, isBomb = false, bombCountdown = 0, isWildcard = false) {
    const isWild = !!isWildcard || value === 0;
    const key = isWild
      ? 'billboard_wildcard'
      : `billboard_${this.currentTheme}_${value}_${isBomb}_${bombCountdown}`;
    if (this.materialCache.has(key)) return this.materialCache.get(key);

    const spriteTex = this.createSpriteTexture(value, isBomb, bombCountdown, isWild);
    const spriteMat = new THREE.SpriteMaterial({
      map: spriteTex,
      transparent: true,
      depthTest: false,
      depthWrite: false
    });
    this.materialCache.set(key, spriteMat);
    if (isBomb && !isWild) this._evictBoundedBomb(this._bombMatQueue, this.materialCache, key, true);
    return spriteMat;
  }

  /**
   * Compact, high-contrast floating numeral texture for sculpted 3D shapes
   * (Ring, Knot, Sphere) so the 3D geometry stays visible around the digits.
   */
  createSculptedSpriteTexture(value, isBomb = false, bombCountdown = 0, isWildcard = false) {
    const isWild = !!isWildcard || value === 0;
    const isLight = this._isLight();
    const cacheKey = isWild
      ? `sculpt_sprite_wildcard_${isLight}`
      : `sculpt_sprite_${this.currentTheme}_${value}_${isBomb}_${bombCountdown}`;
    if (this.spriteTextureCache.has(cacheKey)) {
      return this.spriteTextureCache.get(cacheKey);
    }

    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, size, size);

    const style = this.getStyle(value);
    const labelStr = isWild ? '★' : String(value);

    // Subtle soft aura scrim strictly behind digits (no opaque circle covering 3D body)
    const rad = ctx.createRadialGradient(256, 256, 18, 256, 256, 175);
    if (isBomb) {
      rad.addColorStop(0, 'rgba(127, 29, 29, 0.72)');
      rad.addColorStop(0.55, 'rgba(127, 29, 29, 0.28)');
      rad.addColorStop(1, 'rgba(127, 29, 29, 0)');
    } else if (isLight) {
      rad.addColorStop(0, 'rgba(255, 255, 255, 0.62)');
      rad.addColorStop(0.58, 'rgba(255, 255, 255, 0.24)');
      rad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    } else {
      rad.addColorStop(0, 'rgba(8, 12, 24, 0.56)');
      rad.addColorStop(0.55, 'rgba(8, 12, 24, 0.22)');
      rad.addColorStop(1, 'rgba(8, 12, 24, 0)');
    }
    ctx.fillStyle = rad;
    ctx.beginPath();
    ctx.arc(256, 256, 175, 0, Math.PI * 2);
    ctx.fill();

    // Small sovereign crest above 1024 / 2048
    if (!isBomb && !isWild && value >= 2048) {
      ctx.save();
      ctx.fillStyle = '#fde047';
      ctx.shadowColor = 'rgba(251, 191, 36, 0.9)';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.moveTo(212, 134);
      ctx.lineTo(222, 92);
      ctx.lineTo(240, 114);
      ctx.lineTo(256, 82);
      ctx.lineTo(272, 114);
      ctx.lineTo(290, 92);
      ctx.lineTo(300, 134);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else if (!isBomb && !isWild && value === 1024) {
      this.drawDiamondStar(ctx, 256, 108, 26, 11, '#ffffff', '#38bdf8');
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    let fontSize = 210;
    if (isWild) fontSize = 230;
    else if (labelStr.length === 2) fontSize = 195;
    else if (labelStr.length === 3) fontSize = 160;
    else if (labelStr.length === 4) fontSize = 126;
    else if (labelStr.length >= 5) fontSize = 98;

    const textY = isBomb ? 228 : (value >= 1024 && !isWild ? 274 : 258);
    ctx.font = `900 ${fontSize}px "Outfit", "Be Vietnam Pro", "Segoe UI", Arial, sans-serif`;

    // Crisp outline halo + shadow so digits never blend with glossy highlights
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;
    ctx.lineWidth = isLight ? 16 : 22;
    ctx.strokeStyle = isLight ? 'rgba(255, 255, 255, 0.92)' : 'rgba(6, 10, 20, 0.92)';
    ctx.shadowColor = isLight ? 'rgba(15, 23, 42, 0.25)' : 'rgba(0, 0, 0, 0.9)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 4;
    ctx.strokeText(labelStr, 256, textY);

    ctx.shadowColor = (!isLight && value >= 1024) ? (style.emissive || '#fde047') : 'transparent';
    ctx.shadowBlur = (!isLight && value >= 1024) ? 14 : 0;
    ctx.shadowOffsetY = 0;

    if (isWild) {
      const wg = ctx.createLinearGradient(170, 170, 342, 342);
      wg.addColorStop(0, '#f472b6');
      wg.addColorStop(0.5, '#fde047');
      wg.addColorStop(1, '#38bdf8');
      ctx.fillStyle = wg;
    } else if (isBomb) {
      ctx.fillStyle = '#ffffff';
    } else if (isLight) {
      ctx.fillStyle = value <= 4 ? '#44403c' : '#0f172a';
    } else {
      ctx.fillStyle = value >= 2048 ? '#fffbeb' : '#ffffff';
    }
    ctx.fillText(labelStr, 256, textY);

    if (isBomb) {
      ctx.font = '900 72px "Outfit", "Segoe UI", sans-serif';
      ctx.lineWidth = 14;
      ctx.strokeStyle = 'rgba(0,0,0,0.88)';
      ctx.strokeText(`💣 ${bombCountdown}`, 256, 366);
      ctx.fillStyle = '#fef08a';
      ctx.fillText(`💣 ${bombCountdown}`, 256, 366);
    }

    return this._finalizeCanvasTexture(canvas, cacheKey, this.spriteTextureCache, isBomb);
  }

  getSculptedBillboardMaterial(value, isBomb = false, bombCountdown = 0, isWildcard = false) {
    const isWild = !!isWildcard || value === 0;
    const isLight = this._isLight();
    const key = isWild
      ? `sculpt_billboard_wildcard_${isLight}`
      : `sculpt_billboard_${this.currentTheme}_${value}_${isBomb}_${bombCountdown}`;
    if (this.materialCache.has(key)) return this.materialCache.get(key);

    const spriteTex = this.createSculptedSpriteTexture(value, isBomb, bombCountdown, isWild);
    const spriteMat = new THREE.SpriteMaterial({
      map: spriteTex,
      transparent: true,
      depthTest: false,
      depthWrite: false
    });
    this.materialCache.set(key, spriteMat);
    if (isBomb && !isWild) this._evictBoundedBomb(this._bombMatQueue, this.materialCache, key, true);
    return spriteMat;
  }

  getSculptedBodyMaterial(value, isBomb = false, isWildcard = false) {
    const isWild = !!isWildcard || value === 0;
    const isLight = this._isLight();
    const key = `sculpt_body_${this.currentTheme}_${value}_${isBomb}_${isWild}_${this.isHyperNeon}`;
    if (this.materialCache.has(key)) return this.materialCache.get(key);

    const style = isWild
      ? { bg: '#ec4899', emissive: '#38bdf8', intensity: 0.9, rim: '#fde047' }
      : this.getStyle(value);
    const baseCol = new THREE.Color(isBomb ? 0xdc2626 : style.bg);
    const emissiveCol = isBomb
      ? new THREE.Color(0xef4444)
      : (style.emissive && style.emissive !== '#000000' ? new THREE.Color(style.emissive) : baseCol);
    const isHighMetallic = !isLight && !isBomb && (value >= 1024 || isWild);

    const mat = new THREE.MeshPhysicalMaterial({
      color: baseCol,
      roughness: isLight ? 0.24 : (isHighMetallic ? 0.08 : 0.12),
      metalness: isLight ? 0.14 : (isHighMetallic ? 0.72 : 0.36),
      clearcoat: 1.0,
      clearcoatRoughness: isLight ? 0.12 : 0.05,
      reflectivity: 1.0,
      emissive: emissiveCol,
      emissiveIntensity: isBomb ? 0.78 : (isLight ? 0.04 : (this.isHyperNeon ? 0.72 : 0.38))
    });
    this.materialCache.set(key, mat);
    return mat;
  }

  getSculptedAccentMaterial(value, isBomb = false, isWildcard = false) {
    const isWild = !!isWildcard || value === 0;
    const isLight = this._isLight();
    const key = `sculpt_accent_${this.currentTheme}_${value}_${isBomb}_${isWild}_${this.isHyperNeon}`;
    if (this.materialCache.has(key)) return this.materialCache.get(key);

    let accentHex = 0xe2e8f0;
    let emissiveHex = 0x94a3b8;
    if (isBomb) {
      accentHex = 0xfef08a;
      emissiveHex = 0xf59e0b;
    } else if (isWild) {
      accentHex = 0xfef08a;
      emissiveHex = 0xec4899;
    } else if (value >= 2048) {
      accentHex = 0xffd700;
      emissiveHex = 0xd97706;
    } else if (value === 1024) {
      accentHex = 0xe0f2fe;
      emissiveHex = 0x38bdf8;
    } else if (isLight) {
      accentHex = 0xfffbeb;
      emissiveHex = 0xd6d3d1;
    } else {
      const style = this.getStyle(value);
      accentHex = new THREE.Color(style.rim || '#f8fafc').getHex();
      emissiveHex = new THREE.Color(style.emissive && style.emissive !== '#000000' ? style.emissive : style.bg).getHex();
    }

    const mat = new THREE.MeshPhysicalMaterial({
      color: accentHex,
      roughness: isLight ? 0.18 : 0.07,
      metalness: isLight ? 0.45 : 0.94,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      reflectivity: 1.0,
      emissive: emissiveHex,
      emissiveIntensity: isBomb ? 0.75 : (isLight ? 0.08 : 0.42)
    });
    this.materialCache.set(key, mat);
    return mat;
  }

  getSculptedNodeMaterial(value, isBomb = false, isWildcard = false) {
    const isWild = !!isWildcard || value === 0;
    const isLight = this._isLight();
    const key = `sculpt_node_${this.currentTheme}_${value}_${isBomb}_${isWild}_${this.isHyperNeon}`;
    if (this.materialCache.has(key)) return this.materialCache.get(key);

    const style = isWild
      ? { bg: '#38bdf8', emissive: '#fde047', rim: '#ffffff' }
      : this.getStyle(value);
    const nodeColor = isBomb
      ? new THREE.Color(0xfef08a)
      : new THREE.Color(value >= 2048 ? 0xfffbeb : (style.rim || '#ffffff'));
    const emissiveColor = isBomb
      ? new THREE.Color(0xff453a)
      : new THREE.Color(style.emissive && style.emissive !== '#000000' ? style.emissive : style.bg);

    const mat = new THREE.MeshPhysicalMaterial({
      color: nodeColor,
      roughness: 0.05,
      metalness: 0.25,
      clearcoat: 1.0,
      emissive: emissiveColor,
      emissiveIntensity: isBomb ? 1.2 : (isLight ? 0.22 : 1.05)
    });
    this.materialCache.set(key, mat);
    return mat;
  }

  getSculptedCrystalMaterial(value, isBomb = false, isWildcard = false, smooth = false) {
    const isWild = !!isWildcard || value === 0;
    const isLight = this._isLight();
    const key = `sculpt_crystal_v2_${this.currentTheme}_${value}_${isBomb}_${isWild}_${this.isHyperNeon}_${smooth}`;
    if (this.materialCache.has(key)) return this.materialCache.get(key);

    const style = isWild
      ? { bg: '#ec4899', emissive: '#38bdf8', intensity: 0.85, rim: '#fde047' }
      : this.getStyle(value);
    const baseCol = new THREE.Color(isBomb ? 0xdc2626 : style.bg);
    const emissiveCol = isBomb
      ? new THREE.Color(0xef4444)
      : (style.emissive && style.emissive !== '#000000' ? new THREE.Color(style.emissive) : baseCol);

    const mat = new THREE.MeshPhysicalMaterial({
      color: baseCol,
      flatShading: !smooth,
      roughness: isLight ? 0.14 : 0.04,
      metalness: isLight ? 0.04 : 0.10,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      reflectivity: 1.0,
      ior: 1.56,
      iridescence: isBomb ? 0.25 : (isLight ? 0.45 : 0.90),
      iridescenceIOR: 1.38,
      iridescenceThicknessRange: [180, 560],
      transparent: true,
      opacity: isBomb ? 0.80 : (isLight ? 0.70 : 0.45),
      depthWrite: isLight,
      emissive: emissiveCol,
      emissiveIntensity: isBomb ? 0.55 : (isLight ? 0.05 : (this.isHyperNeon ? 0.62 : 0.30))
    });
    this.materialCache.set(key, mat);
    return mat;
  }

  getSculptedCrystalCoreMaterial(value, isBomb = false, isWildcard = false, smooth = false) {
    const isWild = !!isWildcard || value === 0;
    const isLight = this._isLight();
    const key = `sculpt_crystal_core_${this.currentTheme}_${value}_${isBomb}_${isWild}_${this.isHyperNeon}_${smooth}`;
    if (this.materialCache.has(key)) return this.materialCache.get(key);

    const style = isWild
      ? { bg: '#ec4899', emissive: '#38bdf8', rim: '#fde047' }
      : this.getStyle(value);
    const coreColor = isBomb
      ? new THREE.Color(0xfef08a)
      : (isLight
        ? new THREE.Color(this.adjustBrightness(style.bg, value <= 4 ? -24 : -16))
        : new THREE.Color(style.emissive && style.emissive !== '#000000' ? style.emissive : style.bg));
    const emissiveColor = isBomb
      ? new THREE.Color(0xff3838)
      : (isLight ? coreColor : new THREE.Color(style.emissive && style.emissive !== '#000000' ? style.emissive : style.bg));

    const mat = new THREE.MeshPhysicalMaterial({
      color: coreColor,
      flatShading: !smooth,
      roughness: isLight ? 0.18 : 0.05,
      metalness: isLight ? 0.12 : 0.35,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      emissive: emissiveColor,
      emissiveIntensity: isBomb ? 1.25 : (isLight ? 0.16 : (this.isHyperNeon ? 1.55 : 1.15))
    });
    this.materialCache.set(key, mat);
    return mat;
  }

  getBombRingMaterial() {
    const key = 'bomb_ring_mat';
    if (this.materialCache.has(key)) return this.materialCache.get(key);

    const bombMat = new THREE.MeshBasicMaterial({
      color: 0xff3838,
      transparent: true,
      opacity: 0.9
    });
    this.materialCache.set(key, bombMat);
    return bombMat;
  }

  getContactShadowMaterial() {
    const key = 'tile_contact_shadow_mat';
    if (this.materialCache.has(key)) return this.materialCache.get(key);

    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 64);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.42)');
    grad.addColorStop(0.45, 'rgba(0, 0, 0, 0.20)');
    grad.addColorStop(0.8, 'rgba(0, 0, 0, 0.05)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);

    const tex = new THREE.CanvasTexture(canvas);
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    this.textureCache.set('tile_contact_shadow_tex', tex);
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1
    });
    this.materialCache.set(key, mat);
    return mat;
  }
  // ================= THE ICONIC 1024 & 2048 SOVEREIGN MASTERPIECE DRAWING METHODS =================
  drawDiamondStar(...args) { return drawDiamondStar.call(this, ...args); }
  drawCornerDiamond(...args) { return drawCornerDiamond.call(this, ...args); }
  _drawGrandFaceOverlay(...args) { return _drawGrandFaceOverlay.call(this, ...args); }
  _drawGrandSpriteDisc(...args) { return _drawGrandSpriteDisc.call(this, ...args); }
  drawGrand1024Face(...args) { return drawGrand1024Face.call(this, ...args); }
  drawGrand1024Sprite(...args) { return drawGrand1024Sprite.call(this, ...args); }
  drawCornerJewel(...args) { return drawCornerJewel.call(this, ...args); }
  drawRoyalCrown(...args) { return drawRoyalCrown.call(this, ...args); }
  drawWildcardFace(...args) { return drawWildcardFace.call(this, ...args); }
  drawWildcardSprite(...args) { return drawWildcardSprite.call(this, ...args); }
  drawGrand2048Face(...args) { return drawGrand2048Face.call(this, ...args); }
  drawGrand2048Sprite(...args) { return drawGrand2048Sprite.call(this, ...args); }

  getAsteroidTexture(...args) { return getAsteroidTexture.call(this, ...args); }
  getMagmaTexture(...args) { return getMagmaTexture.call(this, ...args); }
  getGasGiantTexture(...args) { return getGasGiantTexture.call(this, ...args); }
  getSaturnRingTexture(...args) { return getSaturnRingTexture.call(this, ...args); }
  getPulsarCoronaTexture(...args) { return getPulsarCoronaTexture.call(this, ...args); }
  getBlackHoleDiskTexture(...args) { return getBlackHoleDiskTexture.call(this, ...args); }
  getCelestialMaterial(...args) { return getCelestialMaterial.call(this, ...args); }

}

export const textureManager = new TextureManager();
