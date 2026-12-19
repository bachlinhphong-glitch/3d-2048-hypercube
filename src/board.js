import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { textureManager } from './textureManager.js';
import { getSharedContactShadowPlane } from './tileGeometries.js';

let currentMode = '4x4'; // '4x4' or '3x3x3'
let layerSpacingMultiplier = 1.0; // 1.0 = normal, 1.85 = exploded view

export function setBoardMode(mode) {
  currentMode = mode;
}

export function getBoardMode() {
  return currentMode;
}

export function setLayerSpacingMultiplier(mult) {
  layerSpacingMultiplier = mult;
}

export function getTileDimensions() {
  if (currentMode === '3x3x3') {
    return { size: 1.4, height: 1.4 };
  }
  return { size: 1.6, height: 0.8 };
}

export function getGridPosition(layer, row, col) {
  if (currentMode === '3x3x3') {
    const pitch = 2.05;
    const yPitch = 2.05 * layerSpacingMultiplier;
    const x = (col - 1) * pitch;
    const y = 0.35 + layer * yPitch;
    const z = (row - 1) * pitch;
    return { x, y, z };
  } else {
    const pitch = 1.8;
    const x = (col - 1.5) * pitch;
    const z = (row - 1.5) * pitch;
    const y = 0.8 / 2 + 0.05; // 0.45
    return { x, y, z };
  }
}

export class Board {
  constructor(mode = '4x4', theme = 'galaxy') {
    this.group = new THREE.Group();
    this.mode = mode;
    this.theme = theme;
    setBoardMode(mode);
    this.createBoard();
  }

  setTheme(themeName) {
    if (this.theme === themeName) return;
    this.theme = themeName;
    if (this.mode === '4x4') {
      this.setMode(this.mode);
    }
  }

  _clearBoardChildren() {
    const disposedGeos = new Set();
    const disposedMats = new Set();
    while (this.group.children.length > 0) {
      const child = this.group.children[0];
      this.group.remove(child);
      if (child === this.contactShadows) continue; // Uses shared pool geo & textureManager material
      if (child.geometry && !disposedGeos.has(child.geometry)) {
        disposedGeos.add(child.geometry);
        child.geometry.dispose();
      }
      if (child.material) {
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        mats.forEach(m => {
          if (m && !disposedMats.has(m)) {
            disposedMats.add(m);
            m.dispose?.();
          }
        });
      }
    }
    this.layerPlanes = [];
    this.layerCages = [];
    this.outerLines = null;
    this.contactShadows = null;
    this._lastShadowCount = -1;
  }

  setMode(mode) {
    this.mode = mode;
    setBoardMode(mode);
    this._clearBoardChildren();
    this.createBoard();
  }

  createBoard() {
    if (this.mode === '3x3x3') {
      this.createHypercubeBoard();
    } else {
      this.createClassic4x4Board();
    }
  }

  _getClassicBoardPalette(isLight, isDark) {
    if (isLight) {
      return {
        baseColor: 0xbbada0, baseRoughness: 0.65, baseMetalness: 0.02,
        rimColor: 0xa8998b, rimRoughness: 0.6, rimMetalness: 0.02,
        slotColor: 0xcdc1b4, slotRoughness: 0.8, slotMetalness: 0.0,
        slotBorderColor: 0xbaa99c, slotBorderMetalness: 0.02
      };
    }
    if (isDark) {
      return {
        baseColor: 0x272421, baseRoughness: 0.6, baseMetalness: 0.06,
        rimColor: 0x332f2b, rimRoughness: 0.5, rimMetalness: 0.08,
        slotColor: 0x1b1917, slotRoughness: 0.75, slotMetalness: 0.04,
        slotBorderColor: 0x24201d, slotBorderMetalness: 0.06
      };
    }
    return {
      baseColor: 0x1a212d, baseRoughness: 0.45, baseMetalness: 0.3,
      rimColor: 0x263143, rimRoughness: 0.35, rimMetalness: 0.45,
      slotColor: 0x0f131a, slotRoughness: 0.75, slotMetalness: 0.2,
      slotBorderColor: 0x242d3d, slotBorderMetalness: 0.35
    };
  }

  _addClassicBoardRims(baseWidth, baseDepth, pal) {
    const rimThickness = 0.22;
    const rimHeight = 0.25;
    const rimMat = new THREE.MeshStandardMaterial({
      color: pal.rimColor, roughness: pal.rimRoughness, metalness: pal.rimMetalness
    });
    const rimGeo = new RoundedBoxGeometry(baseWidth - 0.1, rimHeight, rimThickness, 1, 0.06);
    const rims = new THREE.InstancedMesh(rimGeo, rimMat, 4);
    const dummy = new THREE.Object3D();
    const halfW = baseWidth / 2 - rimThickness / 2;
    const halfD = baseDepth / 2 - rimThickness / 2;
    const transforms = [
      [0, -halfD, 0],
      [0, halfD, 0],
      [halfW, 0, Math.PI / 2],
      [-halfW, 0, Math.PI / 2]
    ];
    for (let i = 0; i < 4; i++) {
      dummy.position.set(transforms[i][0], rimHeight / 2, transforms[i][1]);
      dummy.rotation.set(0, transforms[i][2], 0);
      dummy.updateMatrix();
      rims.setMatrixAt(i, dummy.matrix);
    }
    rims.instanceMatrix.needsUpdate = true;
    this.group.add(rims);
  }

  _addClassicBoardSlots(pal) {
    const slotGeo = new RoundedBoxGeometry(1.65, 0.08, 1.65, 1, 0.12);
    const slotMat = new THREE.MeshStandardMaterial({
      color: pal.slotColor, roughness: pal.slotRoughness, metalness: pal.slotMetalness
    });
    const slotBorderGeo = new THREE.BoxGeometry(1.68, 0.02, 1.68);
    const slotBorderMat = new THREE.MeshStandardMaterial({
      color: pal.slotBorderColor, roughness: 0.5, metalness: pal.slotBorderMetalness
    });

    const borderInstanced = new THREE.InstancedMesh(slotBorderGeo, slotBorderMat, 16);
    const slotInstanced = new THREE.InstancedMesh(slotGeo, slotMat, 16);
    const dummy = new THREE.Object3D();
    let idx = 0;
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const { x, z } = getGridPosition(0, r, c);
        dummy.position.set(x, 0.01, z);
        dummy.updateMatrix();
        borderInstanced.setMatrixAt(idx, dummy.matrix);
        dummy.position.set(x, 0.03, z);
        dummy.updateMatrix();
        slotInstanced.setMatrixAt(idx, dummy.matrix);
        idx++;
      }
    }
    borderInstanced.instanceMatrix.needsUpdate = true;
    slotInstanced.instanceMatrix.needsUpdate = true;
    this.group.add(borderInstanced, slotInstanced);
  }

  createClassic4x4Board() {
    const isLight = this.theme === 'gentle_light';
    const isDark = this.theme === 'gentle_dark';
    const pal = this._getClassicBoardPalette(isLight, isDark);

    const baseWidth = 8.0, baseDepth = 8.0, baseHeight = 0.5;
    const baseGeo = new RoundedBoxGeometry(baseWidth, baseHeight, baseDepth, 1, 0.25);
    const baseMat = new THREE.MeshStandardMaterial({
      color: pal.baseColor, roughness: pal.baseRoughness, metalness: pal.baseMetalness
    });
    const baseMesh = new THREE.Mesh(baseGeo, baseMat);
    baseMesh.position.y = -baseHeight / 2;
    this.group.add(baseMesh);

    if (!isLight && !isDark) {
      const fieldMesh = new THREE.Mesh(
        new THREE.RingGeometry(0.1, 7.6, 48),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.18, side: THREE.DoubleSide })
      );
      fieldMesh.rotation.x = Math.PI / 2;
      fieldMesh.position.y = -baseHeight - 0.06;
      const outerContainment = new THREE.Mesh(
        new THREE.TorusGeometry(7.8, 0.04, 8, 48),
        new THREE.MeshBasicMaterial({ color: 0x818cf8, transparent: true, opacity: 0.45 })
      );
      outerContainment.rotation.x = Math.PI / 2;
      outerContainment.position.y = -baseHeight - 0.05;
      this.group.add(fieldMesh, outerContainment);
    }

    this._addClassicBoardRims(baseWidth, baseDepth, pal);
    this._addClassicBoardSlots(pal);

    // Single InstancedMesh for all 16 4x4 tile contact shadows (16 transparent draws -> 1)
    const shadows = new THREE.InstancedMesh(getSharedContactShadowPlane(1.6), textureManager.getContactShadowMaterial(), 16);
    shadows.rotation.x = -Math.PI / 2;
    shadows.position.y = 0.055;
    shadows.renderOrder = 1;
    shadows.frustumCulled = false;
    shadows.visible = false;
    shadows.count = 0;
    shadows.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.contactShadows = shadows;
    this._lastShadowCount = 0;
    this.group.add(shadows);
  }

  syncContactShadows(tiles3D) {
    const mesh = this.contactShadows;
    if (!mesh || this.mode !== '4x4' || !tiles3D?.[0]) return;
    const mat = textureManager.getContactShadowMaterial();
    if (mesh.material !== mat) mesh.material = mat;
    const arr = mesh.instanceMatrix.array;
    const layer = tiles3D[0];
    let idx = 0;
    let dirty = false;
    for (let r = 0; r < layer.length; r++) {
      const row = layer[r];
      for (let c = 0; c < row.length; c++) {
        const tile = row[c];
        if (!tile || tile._disposed || !tile.group?.visible) continue;
        const p = tile.group.position;
        const s = tile.group.scale;
        const sx = s.x, sz = s.z, tx = p.x, ty = -p.z;
        const o = idx * 16;
        if (arr[o] !== sx || arr[o + 5] !== sz || arr[o + 12] !== tx || arr[o + 13] !== ty || arr[o + 15] !== 1) {
          arr[o] = sx; arr[o + 1] = 0; arr[o + 2] = 0; arr[o + 3] = 0;
          arr[o + 4] = 0; arr[o + 5] = sz; arr[o + 6] = 0; arr[o + 7] = 0;
          arr[o + 8] = 0; arr[o + 9] = 0; arr[o + 10] = 1; arr[o + 11] = 0;
          arr[o + 12] = tx; arr[o + 13] = ty; arr[o + 14] = 0; arr[o + 15] = 1;
          dirty = true;
        }
        idx++;
        if (idx >= 16) break;
      }
      if (idx >= 16) break;
    }
    if (idx !== this._lastShadowCount) {
      this._lastShadowCount = idx;
      mesh.count = idx;
      mesh.visible = idx > 0;
      dirty = true;
    }
    if (dirty && idx > 0) mesh.instanceMatrix.needsUpdate = true;
  }

  createHypercubeBoard() {
    const pitch = 2.05;
    const cubeSpan = pitch * 3; // ~6.15

    // 1. High-tech Pedestal Base (Dày dặn, bo góc rõ nét)
    const baseGeo = new RoundedBoxGeometry(8.6, 1.0, 8.6, 1, 0.45);
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x161c28,
      roughness: 0.4,
      metalness: 0.4
    });
    const baseMesh = new THREE.Mesh(baseGeo, baseMat);
    baseMesh.position.y = -0.5;
    this.group.add(baseMesh);

    // 2. Outer Hypercube Wireframe Casing
    const outerBoxGeo = new THREE.BoxGeometry(cubeSpan, cubeSpan, cubeSpan);
    const outerEdges = new THREE.EdgesGeometry(outerBoxGeo);
    outerBoxGeo.dispose();
    const outerLineMat = new THREE.LineBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.45,
      linewidth: 2
    });
    this.outerLines = new THREE.LineSegments(outerEdges, outerLineMat);
    this.outerLines.position.set(0, 2.4, 0);
    this.group.add(this.outerLines);

    // 3. Layer Cages (3 synchronized groups, 1 per layer, so wireframes follow exploded view)
    const h = 0.8;
    this.layerCages = [];
    this.layerPlanes = [];
    const cellLineMat = new THREE.LineBasicMaterial({
      color: 0x4f709c,
      transparent: true,
      opacity: 0.22
    });

    const sharedPlaneGeo = new THREE.PlaneGeometry(cubeSpan - 0.2, cubeSpan - 0.2);

    for (let l = 0; l < 3; l++) {
      const vertices = new Float32Array(9 * 72);
      let vOffset = 0;

      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
          const cx = (c - 1) * pitch;
          const cz = (r - 1) * pitch;
          const x0 = cx - h, x1 = cx + h;
          const y0 = -h, y1 = h;
          const z0 = cz - h, z1 = cz + h;

          const segs = [
            // 4 parallel to X
            x0, y0, z0,  x1, y0, z0,
            x0, y1, z0,  x1, y1, z0,
            x0, y0, z1,  x1, y0, z1,
            x0, y1, z1,  x1, y1, z1,
            // 4 parallel to Y
            x0, y0, z0,  x0, y1, z0,
            x1, y0, z0,  x1, y1, z0,
            x0, y0, z1,  x0, y1, z1,
            x1, y0, z1,  x1, y1, z1,
            // 4 parallel to Z
            x0, y0, z0,  x0, y0, z1,
            x1, y0, z0,  x1, y0, z1,
            x0, y1, z0,  x0, y1, z1,
            x1, y1, z0,  x1, y1, z1
          ];

          vertices.set(segs, vOffset);
          vOffset += 72;
        }
      }

      const layerCageGeo = new THREE.BufferGeometry();
      layerCageGeo.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
      const layerCage = new THREE.LineSegments(layerCageGeo, cellLineMat);
      const layerY = 0.35 + l * (pitch * layerSpacingMultiplier);
      layerCage.position.set(0, layerY, 0);
      this.layerCages.push(layerCage);
      this.group.add(layerCage);

      // 4. Layer Separation Guides (Faint glowing planes)
      const planeMat = new THREE.MeshBasicMaterial({
        color: l === 1 ? 0x00f0ff : 0x7928ca,
        transparent: true,
        opacity: 0.04,
        side: THREE.DoubleSide
      });
      const plane = new THREE.Mesh(sharedPlaneGeo, planeMat);
      plane.rotation.x = -Math.PI / 2;
      plane.position.set(0, layerY - 0.8, 0);
      this.layerPlanes.push(plane);
      this.group.add(plane);
    }
  }

  updateExplodedPlanes(mult) {
    const pitch = 2.05;
    for (let l = 0; l < 3; l++) {
      const layerY = 0.35 + l * (pitch * mult);
      if (this.layerCages && this.layerCages[l]) {
        this.layerCages[l].position.y = layerY;
      }
      if (this.layerPlanes && this.layerPlanes[l]) {
        this.layerPlanes[l].position.y = layerY - 0.8;
      }
    }
    if (this.outerLines) {
      this.outerLines.visible = (mult <= 1.1);
    }
  }

  dispose() {
    this._clearBoardChildren();
  }
}
