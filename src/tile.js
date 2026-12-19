import * as THREE from 'three';
import gsap from 'gsap';
import { getGridPosition, getTileDimensions, getBoardMode } from './board.js';
import { textureManager } from './textureManager.js';
import { soundManager } from './sound.js';
import {
  tileGraphicsQuality,
  setTileGraphicsQuality,
  getSharedUnitBoxEdges,
  getSharedContactShadowPlane,
  getSharedPrestigeRing1024,
  getSharedPrestigeRing2048_1,
  getSharedPrestigeRing2048_2,
  getSharedPrestigeDiamondBead,
  getSharedPrestigeRubyBead,
  getSharedRoundedBox,
  getSharedOctahedron,
  getSharedBombRing,
  getSharedHexCylinder,
  getSharedCone,
  getSharedDodecahedron,
  getSharedTrianglePrism,
  getSharedIcosahedron,
  getSharedCapsule,
  getSharedSculptedRing,
  getSharedSculptedKnot,
  getSharedSculptedSphere,
  getSharedPortalNexus,
  getSharedAsteroid,
  getSharedSaturnRing,
  getSharedPulsarRing,
  getSharedBlackHoleDisk,
} from './tileGeometries.js';
import { buildPrestige1024Aura, buildPrestige2048Aura } from './tilePrestige.js';
import { createPlanetaryTileMesh, updatePlanetaryTileMesh } from './planetaryBlocks.js';
import { createMinecraftTileMesh, updateMinecraftTileMesh } from './minecraftBlocks.js';
export { setTileGraphicsQuality };

let nextTileId = 1;

export class Tile3D {
  constructor(layer, row, col, value, scene, shape = 'auto_evolution', isBomb = false, bombCountdown = 5, isWildcard = false) {
    this.id = nextTileId++;
    this.layer = layer;
    this.row = row;
    this.col = col;
    this.value = value;
    this.scene = scene;
    this.shapeType = shape || 'auto_evolution';
    this.isBomb = isBomb;
    this.bombCountdown = bombCountdown;
    this.isWildcard = !!isWildcard || (value === 0);

    this.group = new THREE.Group();
    this.group.userData = { isTile3D: true, tileInstance: this };
    this.innerMesh = null;
    this.decorGroup = new THREE.Group();
    this.labelSprite = null;
    this.bombRing = null;
    this.selectionOutline = null;
    this.hoverOutline = null;
    this.heldOutline = null;
    this.isSelected = false;
    this.isHovered = false;
    this.isHeld = false;

    this.group.add(this.decorGroup);

    this.buildGeometry();

    const pos = getGridPosition(this.layer, this.row, this.col);
    this._baseY = pos.y;
    this.group.position.set(pos.x, pos.y, pos.z);

    this.group.scale.set(0, 0, 0);
    this.scene.add(this.group);
  }

  getEffectiveShape() {
    if (this.shapeType === 'cosmic_evolution') {
      if (this.value <= 4) return 'asteroid';         // 2 & 4: Tiểu hành tinh đá thô ráp (Low-poly Asteroid)
      if (this.value <= 16) return 'magma_planet';    // 8 & 16: Hành tinh Dung Nham (Molten Magma Fissures)
      if (this.value <= 64) return 'gas_giant';       // 32 & 64: Hành tinh Khí Khổng Lồ (Turbulent Gas Giant)
      if (this.value <= 256) return 'saturn_rings';   // 128 & 256: Hành tinh Vành Đai Sao Thổ (Saturn Dust Rings)
      if (this.value <= 1024) return 'pulsar_star';   // 512 & 1024: Sao Xung Plasma Rực Rỡ (Solar Corona Pulsar)
      if (this.value <= 2048) return 'black_hole';    // 2048: Hố Đen Vũ Trụ (Gargantua Singularity & Relativistic Disk)
      return 'portal_nexus';                          // 4096+: Cổng Thứ Nguyên Vũ Trụ
    }
    if (this.shapeType === 'auto_evolution') {
      if (this.value <= 2) return 'rounded_cube';         // 2: Bo Góc Tinh Giản
      if (this.value <= 4) return 'prism_triangle';       // 4: Lăng Kính Tam Giác
      if (this.value <= 8) return 'hex_prism';            // 8: Lăng Trụ Lục Giác
      if (this.value <= 16) return 'cyber_pyramid';       // 16: Kim Tự Tháp Cyber
      if (this.value <= 32) return 'crystal_octahedron';  // 32: Bát Diện Pha Lê
      if (this.value <= 64) return 'star_dodecahedron';   // 64: Thập Nhị Diện Tinh Tú
      if (this.value <= 128) return 'stellar_icosahedron';// 128: Nhị Thập Diện Cầu 20 Mặt
      if (this.value <= 256) return 'chrono_capsule';     // 256: Viên Nang Lượng Tử
      if (this.value <= 512) return 'plasma_torus';       // 512: Vòng Xoáy Plasma
      if (this.value <= 1024) return 'quantum_knot';      // 1024: Nút Thắt Lượng Tử
      if (this.value <= 2048) return 'core_sphere';       // 2048: Lõi Cầu Thiên Hà Hoàng Gia
      return 'portal_nexus';                              // 4096+: Cổng Thứ Nguyên Tối Thượng
    }
    return this.shapeType;
  }

  disposeClonedMaterials() {
    const disposed = new Set();
    const disposeUnique = (mat) => {
      if (!mat || disposed.has(mat)) return;
      disposed.add(mat);
      gsap.killTweensOf(mat);
      if (mat.uniforms?.uIntensity) gsap.killTweensOf(mat.uniforms.uIntensity);
      if (mat.dispose) mat.dispose();
    };
    const disposeBranch = (root) => {
      if (!root) return;
      root.traverse((child) => {
        if (child === this.bombRing || child === this.contactShadowMesh) return;
        if (!child.material) return;
        if (Array.isArray(child.material)) child.material.forEach(disposeUnique);
        else disposeUnique(child.material);
      });
    };

    disposeBranch(this.innerMesh);
    disposeBranch(this.decorGroup);
    if (this.labelSprite?.material) disposeUnique(this.labelSprite.material);
  }

  _buildFacetedCrystal(size, geoPair, sx, sy, sz, coreRatio, rotY = 0) {
    const { geo, edges } = geoPair;
    const mat = textureManager.getOctahedronMaterial(this.value, this.isBomb);
    this.innerMesh = new THREE.Mesh(geo, mat.clone());
    if (rotY) this.innerMesh.rotation.y = rotY;
    this.innerMesh.scale.set(sx, sy, sz);
    this.group.add(this.innerMesh);

    const coreMat = textureManager.getOctahedronCoreMaterial(this.value, this.isBomb);
    const coreMesh = new THREE.Mesh(geo, coreMat.clone());
    if (rotY) coreMesh.rotation.y = rotY;
    coreMesh.scale.set(sx * coreRatio, sy * coreRatio, sz * coreRatio);
    this.decorGroup.add(coreMesh);

    const lineMat = textureManager.getOctahedronLineMaterial(this.value, this.isBomb);
    const lines = new THREE.LineSegments(edges, lineMat.clone());
    if (rotY) lines.rotation.y = rotY;
    lines.scale.set(sx * 1.002, sy * 1.002, sz * 1.002);
    this.decorGroup.add(lines);

    this.addBillboardLabel(size);
  }

  _resetMeshRefs() {
    this.disposeClonedMaterials();
    if (this.innerMesh) {
      this.group.remove(this.innerMesh);
      this.innerMesh = null;
    }
    while (this.decorGroup.children.length > 0) {
      this.decorGroup.remove(this.decorGroup.children[0]);
    }
    const nullFields = [
      'contactShadowMesh', 'bombRing', 'ring1', 'ring2', 'ring3',
      'torusOuterRing', 'torusInnerGroup', 'capsuleRing1', 'capsuleRing2',
      'knotHalo', 'knotInnerHalo', 'hexHalo', 'hexCore', 'prismHalo', 'prismCore',
      'portalOuter', 'portalInner', 'portalBeadGroup', 'saturnRing',
      'pulsarRing1', 'pulsarRing2', 'blackHoleDisk', 'einsteinRing'
    ];
    for (const k of nullFields) this[k] = null;
    this._ringPhase = 0;
    if (this.labelSprite) {
      this.group.remove(this.labelSprite);
      this.labelSprite = null;
    }
  }

  _buildCoreSphere(size) {
    const radius = size * 0.49;
    const g = getSharedSculptedSphere();
    const bodyMat = textureManager.getSculptedBodyMaterial(this.value, this.isBomb, this.isWildcard);
    const accentMat = textureManager.getSculptedAccentMaterial(this.value, this.isBomb, this.isWildcard);
    const nodeMat = textureManager.getSculptedNodeMaterial(this.value, this.isBomb, this.isWildcard);

    this.innerMesh = new THREE.Mesh(g.orb, bodyMat.clone());
    this.innerMesh.scale.set(radius, radius, radius);
    this.group.add(this.innerMesh);

    const belt = new THREE.Mesh(g.belt, accentMat.clone());
    belt.rotation.x = Math.PI / 2;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const stud = new THREE.Mesh(g.stud, nodeMat.clone());
      stud.position.set(Math.cos(a) * 0.65, Math.sin(a) * 0.65, 0);
      belt.add(stud);
    }
    this.innerMesh.add(belt);

    const ring1 = new THREE.Mesh(g.ring1, accentMat.clone());
    ring1.scale.set(radius, radius, radius);
    ring1.rotation.set(Math.PI / 3.4, Math.PI / 6, 0);
    for (const s of [-1, 1]) {
      const gem = new THREE.Mesh(g.diamondNode, nodeMat.clone());
      gem.position.set(s * 0.79, 0, 0);
      ring1.add(gem);
    }
    this.decorGroup.add(ring1);
    this.ring1 = ring1;

    const ring2 = new THREE.Mesh(g.ring2, accentMat.clone());
    ring2.scale.set(radius, radius, radius);
    ring2.rotation.set(-Math.PI / 3.2, 0, Math.PI / 4);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const pearl = new THREE.Mesh(g.pearlNode, nodeMat.clone());
      pearl.position.set(Math.cos(a) * 0.93, Math.sin(a) * 0.93, 0);
      ring2.add(pearl);
    }
    this.decorGroup.add(ring2);
    this.ring2 = ring2;

    if ((this.value >= 2048 || this.isWildcard) && !this.isBomb) {
      const ring3 = new THREE.Mesh(g.ring3, nodeMat.clone());
      ring3.scale.set(radius, radius, radius);
      ring3.rotation.x = Math.PI / 2;
      this.decorGroup.add(ring3);
      this.ring3 = ring3;
    }

    this.addBillboardLabel(size, { sculpted: true, scaleFactor: 0.64 });
  }

  _buildChronoCapsule(size) {
    const g = getSharedCapsule();
    if (this.shapeType === 'auto_evolution') {
      const radius = size * 0.45;
      const crystalMat = textureManager.getOctahedronMaterial(this.value, this.isBomb);
      const coreMat = textureManager.getOctahedronCoreMaterial(this.value, this.isBomb);
      const isLight = textureManager._isLight();
      const ringMat = isLight
        ? textureManager.getSculptedCrystalCoreMaterial(this.value, this.isBomb, this.isWildcard, true)
        : textureManager.getTorusMaterial(this.value, this.isBomb);

      this.innerMesh = new THREE.Mesh(g.evoGeo, crystalMat.clone());
      this.innerMesh.scale.set(radius, radius, radius);
      this.group.add(this.innerMesh);
      this.innerMesh.add(new THREE.Mesh(g.evoCoreGeo, coreMat.clone()));

      const ring1 = new THREE.Mesh(g.evoRingGeo, ringMat.clone());
      ring1.scale.set(radius, radius, radius);
      ring1.rotation.set(Math.PI / 3.2, Math.PI / 6, 0);
      this.decorGroup.add(ring1);
      this.capsuleRing1 = ring1;

      const ring2 = new THREE.Mesh(g.evoRingGeo, ringMat.clone());
      ring2.scale.set(radius * 0.94, radius * 0.94, radius * 0.94);
      ring2.rotation.set(-Math.PI / 3.2, -Math.PI / 6, 0);
      this.decorGroup.add(ring2);
      this.capsuleRing2 = ring2;

      this.addBillboardLabel(size, { scaleFactor: 0.80 });
    } else {
      const radius = size * 0.50;
      const shellMat = textureManager.getSculptedCrystalMaterial(this.value, this.isBomb, this.isWildcard, true);
      const coreMat = textureManager.getSculptedNodeMaterial(this.value, this.isBomb, this.isWildcard);
      const beltMat = textureManager.getSculptedAccentMaterial(this.value, this.isBomb, this.isWildcard);

      this.innerMesh = new THREE.Mesh(g.body, shellMat.clone());
      this.innerMesh.scale.set(radius, radius, radius);
      this.innerMesh.rotation.y = Math.PI / 5;
      this.innerMesh.renderOrder = 2;
      this.group.add(this.innerMesh);

      const corePill = new THREE.Mesh(g.core, coreMat.clone());
      corePill.renderOrder = 1;
      this.innerMesh.add(corePill);
      this.innerMesh.add(new THREE.Mesh(g.seamBelt, beltMat.clone()));
      this.addBillboardLabel(size, { sculpted: true, scaleFactor: 0.56 });
    }
  }

  _buildQuantumKnot(size) {
    const radius = size * 0.48;
    const g = getSharedSculptedKnot();
    const bodyMat = textureManager.getSculptedBodyMaterial(this.value, this.isBomb, this.isWildcard);
    const accentMat = textureManager.getSculptedAccentMaterial(this.value, this.isBomb, this.isWildcard);
    const nodeMat = textureManager.getSculptedNodeMaterial(this.value, this.isBomb, this.isWildcard);

    this.innerMesh = new THREE.Mesh(g.body, bodyMat.clone());
    this.innerMesh.scale.set(radius, radius, radius);
    this.group.add(this.innerMesh);
    this.innerMesh.add(new THREE.Mesh(g.coreGem, nodeMat.clone()));

    const halo = new THREE.Mesh(g.haloOuter, accentMat.clone());
    halo.scale.set(radius, radius, radius);
    halo.rotation.x = Math.PI / 3;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const bead = new THREE.Mesh(g.node, nodeMat.clone());
      bead.position.set(Math.cos(a) * 0.92, Math.sin(a) * 0.92, 0);
      halo.add(bead);
    }
    this.decorGroup.add(halo);
    this.knotHalo = halo;

    const innerHalo = new THREE.Mesh(g.haloInner, nodeMat.clone());
    innerHalo.scale.set(radius, radius, radius);
    innerHalo.rotation.set(-Math.PI / 3.5, Math.PI / 4, 0);
    this.decorGroup.add(innerHalo);
    this.knotInnerHalo = innerHalo;

    this.addBillboardLabel(size, { sculpted: true, scaleFactor: 0.62 });
  }

  _buildPortalNexus(size) {
    const radius = size * 0.49;
    const { outerRing, innerRing, bead } = getSharedPortalNexus();
    const accentMat = textureManager.getSculptedAccentMaterial(this.value, this.isBomb, this.isWildcard);
    const bodyMat = textureManager.getSculptedBodyMaterial(this.value, this.isBomb, this.isWildcard);
    const nodeMat = textureManager.getSculptedNodeMaterial(this.value, this.isBomb, this.isWildcard);

    const rOuter = new THREE.Mesh(outerRing, accentMat.clone());
    rOuter.scale.set(radius, radius, radius);
    rOuter.rotation.x = Math.PI / 2;
    this.decorGroup.add(rOuter);
    this.portalOuter = rOuter;

    const rInner = new THREE.Mesh(innerRing, nodeMat.clone());
    rInner.scale.set(radius, radius, radius);
    rInner.rotation.x = Math.PI / 2.6;
    this.decorGroup.add(rInner);
    this.portalInner = rInner;

    this.innerMesh = new THREE.Mesh(getSharedSculptedSphere().orb, bodyMat.clone());
    this.innerMesh.scale.set(radius * 0.65, radius * 0.65, radius * 0.65);
    this.group.add(this.innerMesh);

    this.portalBeadGroup = new THREE.Group();
    this.decorGroup.add(this.portalBeadGroup);
    for (let b = 0; b < 4; b++) {
      const beadMesh = new THREE.Mesh(bead, nodeMat.clone());
      beadMesh.scale.set(radius, radius, radius);
      const angle = (b * Math.PI) / 2;
      beadMesh.position.set(Math.cos(angle) * radius * 0.94, 0, Math.sin(angle) * radius * 0.94);
      this.portalBeadGroup.add(beadMesh);
    }

    this.addBillboardLabel(size, { sculpted: true, scaleFactor: 0.58 });
  }

  _buildCelestialShape(effShape, size) {
    if (effShape === 'asteroid') {
      const r = size * 0.36;
      this.innerMesh = new THREE.Mesh(getSharedAsteroid(), textureManager.getCelestialMaterial('asteroid', this.value).clone());
      this.innerMesh.scale.set(r, r, r);
      this.group.add(this.innerMesh);
      this.addBillboardLabel(size, { sculpted: true, scaleFactor: 0.60 });
    } else if (effShape === 'magma_planet' || effShape === 'gas_giant') {
      const isGas = effShape === 'gas_giant';
      const r = size * (isGas ? 0.50 : 0.48);
      this.innerMesh = new THREE.Mesh(
        getSharedSculptedSphere().orb,
        textureManager.getCelestialMaterial(isGas ? 'gas_giant' : 'magma', this.value).clone()
      );
      this.innerMesh.scale.set(r, r, r);
      if (isGas) this.innerMesh.rotation.z = (15 * Math.PI) / 180;
      this.group.add(this.innerMesh);
      this.addBillboardLabel(size, { sculpted: true, scaleFactor: 0.58 });
    } else if (effShape === 'saturn_rings') {
      const tileR = size * 0.49;
      const pScale = tileR * 0.86;
      this.innerMesh = new THREE.Mesh(getSharedSculptedSphere().orb, textureManager.getCelestialMaterial('saturn', this.value).clone());
      this.innerMesh.scale.set(pScale, pScale, pScale);
      this.innerMesh.rotation.z = (22 * Math.PI) / 180;
      this.group.add(this.innerMesh);

      const ringMesh = new THREE.Mesh(getSharedSaturnRing(), textureManager.getCelestialMaterial('saturn_ring', this.value).clone());
      ringMesh.scale.set(tileR, tileR, tileR);
      ringMesh.rotation.x = Math.PI / 2.25;
      ringMesh.rotation.y = (22 * Math.PI) / 180;
      this.decorGroup.add(ringMesh);
      this.saturnRing = ringMesh;
      this.addBillboardLabel(size, { sculpted: true, scaleFactor: 0.54 });
    } else if (effShape === 'pulsar_star') {
      const tileR = size * 0.48;
      const orbScale = tileR * 0.90;
      this.innerMesh = new THREE.Mesh(getSharedSculptedSphere().orb, textureManager.getCelestialMaterial('pulsar', this.value).clone());
      this.innerMesh.scale.set(orbScale, orbScale, orbScale);
      this.group.add(this.innerMesh);

      const ringGeo = getSharedPulsarRing();
      const accentMat = textureManager.getSculptedAccentMaterial(this.value, this.isBomb, this.isWildcard);
      const ring1 = new THREE.Mesh(ringGeo, accentMat.clone());
      ring1.scale.set(tileR * 0.96, tileR * 0.96, tileR * 0.96);
      ring1.rotation.x = Math.PI / 3;
      const ring2 = new THREE.Mesh(ringGeo, accentMat.clone());
      ring2.scale.set(tileR * 0.98, tileR * 0.98, tileR * 0.98);
      ring2.rotation.x = -Math.PI / 3.4;
      this.decorGroup.add(ring1, ring2);
      this.pulsarRing1 = ring1;
      this.pulsarRing2 = ring2;
      this.addBillboardLabel(size, { sculpted: true, scaleFactor: 0.58 });
    } else if (effShape === 'black_hole') {
      const tileR = size * 0.49;
      const orbScale = tileR * 0.80;
      this.innerMesh = new THREE.Mesh(getSharedSculptedSphere().orb, textureManager.getCelestialMaterial('black_hole_core', this.value).clone());
      this.innerMesh.scale.set(orbScale, orbScale, orbScale);
      this.group.add(this.innerMesh);

      const { disk, einstein } = getSharedBlackHoleDisk();
      const diskMesh = new THREE.Mesh(disk, textureManager.getCelestialMaterial('black_hole_disk', this.value).clone());
      diskMesh.scale.set(tileR, tileR, tileR);
      diskMesh.rotation.x = Math.PI / 2.65;
      const einsteinMesh = new THREE.Mesh(einstein, textureManager.getCelestialMaterial('einstein_ring', this.value).clone());
      einsteinMesh.scale.set(tileR * 0.92, tileR * 0.92, tileR * 0.92);
      einsteinMesh.rotation.x = Math.PI / 7;
      this.decorGroup.add(diskMesh, einsteinMesh);
      this.blackHoleDisk = diskMesh;
      this.einsteinRing = einsteinMesh;
      this.addBillboardLabel(size, { sculpted: true, scaleFactor: 0.54 });
    }
  }

  buildGeometry() {
    this._resetMeshRefs();
    const { size, height } = getTileDimensions();
    const effShape = this.getEffectiveShape();

    if (effShape === 'rounded_cube') {
      const geo = getSharedRoundedBox(size, height);
      const mats = textureManager.getTileMaterials(this.value, this.isBomb, this.bombCountdown, this.isWildcard);
      const sideClone = mats[0].clone();
      const faceClone = mats[2].clone();
      this.innerMesh = new THREE.Mesh(geo, [sideClone, faceClone]);
      this.group.add(this.innerMesh);
      if (this.value === 1024 && !this.isBomb) this.buildPrestige1024Aura(size);
      else if (this.value >= 2048 && !this.isBomb) this.buildPrestige2048Aura(size);
    } else if (effShape === 'crystal_octahedron') {
      const r = size * 0.48;
      this._buildFacetedCrystal(size, getSharedOctahedron(), r, r, r, 0.48);
    } else if (effShape === 'core_sphere') {
      this._buildCoreSphere(size);
    } else if (effShape === 'hex_prism') {
      this._buildFacetedCrystal(size, getSharedHexCylinder(), size * 0.46, height * 0.90, size * 0.46, 0.5);
    } else if (effShape === 'cyber_pyramid') {
      this._buildFacetedCrystal(size, getSharedCone(), size * 0.47, height * 1.15, size * 0.47, 0.45, Math.PI / 4);
    } else if (effShape === 'star_dodecahedron') {
      const r = size * 0.46;
      this._buildFacetedCrystal(size, getSharedDodecahedron(), r, r, r, 0.45);
    } else if (effShape === 'plasma_torus') {
      const radius = size * 0.50;
      const g = getSharedSculptedRing();
      this.innerMesh = new THREE.Mesh(g.body, textureManager.getSculptedBodyMaterial(this.value, this.isBomb, this.isWildcard).clone());
      this.innerMesh.scale.set(radius, radius, radius);
      this.innerMesh.rotation.set(Math.PI / 2 + 0.14, 0.12, 0);
      this.innerMesh.add(new THREE.Mesh(g.innerRim, textureManager.getSculptedNodeMaterial(this.value, this.isBomb, this.isWildcard).clone()));
      this.group.add(this.innerMesh);
      this.addBillboardLabel(size, { sculpted: true, scaleFactor: 0.56 });
    } else if (effShape === 'prism_triangle') {
      this._buildFacetedCrystal(size, getSharedTrianglePrism(), size * 0.45, height * 0.88, size * 0.45, 0.48);
    } else if (effShape === 'stellar_icosahedron') {
      const r = size * 0.46;
      this._buildFacetedCrystal(size, getSharedIcosahedron(), r, r, r, 0.46);
    } else if (effShape === 'chrono_capsule') {
      this._buildChronoCapsule(size);
    } else if (effShape === 'quantum_knot') {
      this._buildQuantumKnot(size);
    } else if (effShape === 'portal_nexus') {
      this._buildPortalNexus(size);
    } else if (effShape === 'planetary_evolution') {
      const is3D = getBoardMode() === '3x3x3';
      const radius = size * 0.39;
      this.innerMesh = createPlanetaryTileMesh(this.value, {
        radius,
        maxRingOuter: size * 0.54,
        quality: tileGraphicsQuality || 'medium',
        showLabel: true,
        isWildcard: this.isWildcard,
        isBomb: this.isBomb,
        bombCountdown: this.bombCountdown,
        depthTestLabel: is3D
      });
      if (!is3D) this.innerMesh.position.y = Math.max(0, radius - height / 2 + 0.08);
      this.group.add(this.innerMesh);
    } else if (effShape === 'minecraft_evolution') {
      const is3D = getBoardMode() === '3x3x3';
      const cubeSize = is3D ? size * 0.94 : size * 0.88;
      this.innerMesh = createMinecraftTileMesh(this.value, {
        size: cubeSize,
        showLabel: !is3D,
        isWildcard: this.isWildcard,
        isBomb: this.isBomb,
        bombCountdown: this.bombCountdown
      });
      if (!is3D) this.innerMesh.position.y = (cubeSize - height) / 2;
      this.group.add(this.innerMesh);
      if (is3D) this.addBillboardLabel(size, { scaleFactor: 0.58 });
    } else {
      this._buildCelestialShape(effShape, size);
    }

    if (this.isBomb) {
      this.bombRing = new THREE.Mesh(getSharedBombRing(), textureManager.getBombRingMaterial());
      this.bombRing.scale.set(size * 0.54, size * 0.54, size * 0.54);
      this.bombRing.rotation.x = Math.PI / 2;
      this.decorGroup.add(this.bombRing);
    }

    if (getBoardMode() === '4x4') {
      this.contactShadowMesh = new THREE.Mesh(getSharedContactShadowPlane(size), textureManager.getContactShadowMaterial());
      this.contactShadowMesh.rotation.x = -Math.PI / 2;
      this.contactShadowMesh.position.set(0, -height / 2 + 0.005, 0);
      this.contactShadowMesh.renderOrder = 1;
      this.decorGroup.add(this.contactShadowMesh);
    }

    if (this.innerMesh) {
      Object.assign(this.innerMesh.userData, { isTile3D: true, tileInstance: this });
    }
  }

  buildPrestige1024Aura(size) { return buildPrestige1024Aura.call(this, size); }
  buildPrestige2048Aura(size) { return buildPrestige2048Aura.call(this, size); }

  addBillboardLabel(size, options = {}) {
    const is3D = getBoardMode() === '3x3x3';
    const isSculpted = !!options.sculpted;
    const scaleFactor = options.scaleFactor || (is3D ? 0.85 : 0.9);
    const spriteMat = isSculpted
      ? textureManager.getSculptedBillboardMaterial(this.value, this.isBomb, this.bombCountdown, this.isWildcard)
      : textureManager.getBillboardMaterial(this.value, this.isBomb, this.bombCountdown, this.isWildcard);
    const clonedMat = spriteMat.clone();

    if (is3D) {
      // In 3x3x3 mode: Enable depth testing so foreground tiles occlude background tiles.
      clonedMat.depthTest = true;
      clonedMat.depthWrite = false;
      this.labelSprite = new THREE.Sprite(clonedMat);
      this.labelSprite.scale.set(size * scaleFactor, size * scaleFactor, 1);
      this.labelSprite.position.set(0, 0, 0);
      this.labelSprite.renderOrder = 30 + (this.layer || 0) * 10;

      // Ensure the tile innerMesh does not clip its own billboard label
      if (this.innerMesh && this.innerMesh.material) {
        const offsetMat = (m) => {
          m.polygonOffset = true;
          m.polygonOffsetFactor = 2;
          m.polygonOffsetUnits = 2;
        };
        if (Array.isArray(this.innerMesh.material)) {
          this.innerMesh.material.forEach(offsetMat);
        } else {
          offsetMat(this.innerMesh.material);
        }
      }
    } else {
      this.labelSprite = new THREE.Sprite(clonedMat);
      this.labelSprite.scale.set(size * scaleFactor, size * scaleFactor, 1);
      this.labelSprite.position.set(0, 0, 0);
      this.labelSprite.renderOrder = 999;
    }

    this.labelSprite.userData = { isTile3D: true, tileInstance: this };
    this.group.add(this.labelSprite);
  }

  setShape(newShape) {
    if (this.shapeType === newShape && newShape !== 'auto_evolution') return;
    this.shapeType = newShape;
    this.buildGeometry();
  }

  setBombState(isBomb, countdown) {
    if (this._disposed) return;
    const nextBomb = !!isBomb;
    const nextCd = nextBomb ? (countdown || 0) : 0;
    if (this.isBomb === nextBomb && (!nextBomb || this.bombCountdown === nextCd)) {
      return;
    }
    this.isBomb = nextBomb;
    this.bombCountdown = nextCd;
    this.buildGeometry();
  }

  _disposeOutline(key) {
    const outline = this[key];
    if (!outline) return;
    this.group?.remove(outline);
    outline.material?.dispose?.();
    this[key] = null;
  }

  _clearAllOutlines() {
    this._disposeOutline('selectionOutline');
    this._disposeOutline('hoverOutline');
    this._disposeOutline('heldOutline');
  }

  _createOutlineMesh(scaleFactor, color, opacity, linewidth = 1) {
    const { size, height } = getTileDimensions();
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity, linewidth });
    const outline = new THREE.LineSegments(getSharedUnitBoxEdges(), mat);
    outline.scale.set(size * scaleFactor, height * scaleFactor, size * scaleFactor);
    return outline;
  }

  setSelected(isSelected, mode = 'swap') {
    this.isSelected = isSelected;
    this._disposeOutline('hoverOutline');
    this._disposeOutline('selectionOutline');

    const basePos = getGridPosition(this.layer, this.row, this.col);

    if (isSelected) {
      const lineColor = (mode === 'destroy') ? 0xff2a55 : 0x00f0ff;
      this.selectionOutline = this._createOutlineMesh(1.03, lineColor, 0.98, 2);
      this.group.add(this.selectionOutline);

      gsap.to(this.group.position, {
        y: basePos.y + 0.32,
        duration: 0.22,
        ease: 'back.out(1.8)'
      });
    } else {
      gsap.to(this.group.position, {
        y: basePos.y,
        duration: 0.2,
        ease: 'power2.inOut'
      });
    }
  }

  setHeld(isHeld) {
    if (this.isHeld === isHeld) return;
    this.isHeld = isHeld;

    this._disposeOutline('heldOutline');
    this._disposeOutline('hoverOutline');

    if (isHeld) {
      const color = this.value >= 2048 ? 0xffaa00 : 0x00f0ff;
      this.heldOutline = this._createOutlineMesh(1.035, color, 0.95);
      this.group.add(this.heldOutline);
    }
  }

  setHovered(isHovered) {
    if (this.isHovered === isHovered) return;
    this.isHovered = isHovered;
    if (this.isSelected || this.isHeld) return; // Do not override lift or outline if selected or held

    const basePos = getGridPosition(this.layer, this.row, this.col);

    if (isHovered) {
      if (!this.hoverOutline) {
        this.hoverOutline = this._createOutlineMesh(1.015, 0x38bdf8, 0.8);
        this.group.add(this.hoverOutline);
      }

      gsap.to(this.group.position, {
        y: basePos.y + 0.1,
        duration: 0.16,
        ease: 'power2.out'
      });
    } else {
      this._disposeOutline('hoverOutline');

      gsap.to(this.group.position, {
        y: basePos.y,
        duration: 0.16,
        ease: 'power2.inOut'
      });
    }
  }

  setSliceDim(dimmed, targetOpacity = 0.12, targetScale = 0.82) {
    this.isDimmed = dimmed;
    const finalOpacity = dimmed ? targetOpacity : 1.0;
    const finalScale = dimmed ? targetScale : 1.0;

    gsap.to(this.group.scale, {
      x: finalScale,
      y: finalScale,
      z: finalScale,
      duration: 0.28,
      ease: 'power2.out'
    });

    const dimMat = (mat) => {
      if (mat.isShaderMaterial && mat.uniforms?.uIntensity) {
        if (mat.userData.baseIntensity === undefined) mat.userData.baseIntensity = mat.uniforms.uIntensity.value;
        gsap.to(mat.uniforms.uIntensity, { value: mat.userData.baseIntensity * finalOpacity, duration: 0.25 });
        return;
      }
      if (mat.userData.baseOpacity === undefined) mat.userData.baseOpacity = mat.opacity;
      mat.transparent = true;
      gsap.to(mat, { opacity: mat.userData.baseOpacity * finalOpacity, duration: 0.25 });
    };

    this.group.traverse((child) => {
      if (child.isMesh) {
        if (Array.isArray(child.material)) child.material.forEach(dimMat);
        else if (child.material) dimMat(child.material);
      }
      if (child.isSprite && child.material) dimMat(child.material);
    });
  }

  updateExplodedPosition(duration = 0.32) {
    const targetPos = getGridPosition(this.layer, this.row, this.col);
    this._baseY = targetPos.y;
    return gsap.to(this.group.position, {
      y: targetPos.y,
      duration: duration,
      ease: 'power2.out'
    });
  }

  spawnAnimation(delay = 0) {
    if (this._disposed || !this.group) return null;
    const basePos = getGridPosition(this.layer, this.row, this.col);
    gsap.killTweensOf(this.group.position);
    gsap.killTweensOf(this.group.scale);
    gsap.killTweensOf(this.group.rotation);

    // Clean, crisp spring pop-in (dứt khoát, không rơi giật từ trên trời)
    this.group.position.set(basePos.x, basePos.y, basePos.z);
    this.group.rotation.set(0, 0, 0);
    this.group.scale.set(0.1, 0.1, 0.1);

    return gsap.to(this.group.scale, {
      x: 1.0,
      y: 1.0,
      z: 1.0,
      duration: 0.08,
      delay: delay,
      ease: 'back.out(1.5)',
      onComplete: () => {
        this.group.scale.set(1, 1, 1);
      }
    });
  }

  slideTo(targetLayer, targetRow, targetCol, duration = null) {
    if (this._disposed || !this.group) return null;
    const isHigh = (tileGraphicsQuality === 'high' || window.gameApp?.graphicsQuality === 'high');
    const actualDuration = duration !== null ? duration : (isHigh ? 0.082 : 0.076);

    const dl = targetLayer - this.layer;
    const dr = targetRow - this.row;
    const dc = targetCol - this.col;

    this.layer = targetLayer;
    this.row = targetRow;
    this.col = targetCol;
    const targetPos = getGridPosition(targetLayer, targetRow, targetCol);
    this._baseY = targetPos.y;

    this._clearAllOutlines();
    this.isSelected = false;
    this.isHovered = false;
    this.isHeld = false;

    gsap.killTweensOf(this.group.position);
    gsap.killTweensOf(this.group.rotation);
    gsap.killTweensOf(this.group.scale);

    this.group.scale.set(1, 1, 1);
    this.group.rotation.set(0, 0, 0);

    // Subtle aerodynamic squash & stretch along movement axis (NO rotation)
    if (Math.abs(dc) > 0) {
      gsap.to(this.group.scale, { x: 1.05, y: 0.97, z: 0.97, duration: actualDuration * 0.5, yoyo: true, repeat: 1, ease: 'sine.inOut' });
    } else if (Math.abs(dr) > 0) {
      gsap.to(this.group.scale, { x: 0.97, y: 0.97, z: 1.05, duration: actualDuration * 0.5, yoyo: true, repeat: 1, ease: 'sine.inOut' });
    } else if (Math.abs(dl) > 0) {
      gsap.to(this.group.scale, { x: 0.96, y: 1.06, z: 0.96, duration: actualDuration * 0.5, yoyo: true, repeat: 1, ease: 'sine.inOut' });
    }

    return gsap.to(this.group.position, {
      x: targetPos.x,
      y: targetPos.y,
      z: targetPos.z,
      duration: actualDuration,
      ease: 'power2.out',
      onComplete: () => {
        this.group.scale.set(1, 1, 1);
        this.group.rotation.set(0, 0, 0);
      }
    });
  }

  upgradeTo(newValue) {
    if (this._disposed) return;
    this.value = newValue;
    this.isWildcard = false;
    this.buildGeometry();

    const basePos = getGridPosition(this.layer, this.row, this.col);

    // Sound: Bubbly crystal pop
    if (soundManager && soundManager.playPop) {
      soundManager.playPop();
    }

    // Lock rotation firmly to 0 - absolute zero rotation/spinning on merge
    gsap.killTweensOf(this.group.rotation);
    this.group.rotation.set(0, 0, 0);

    // Tactile, crisp vertical spring pop (hoàn toàn không xoay, nảy đanh dứt khoát)
    const tl = gsap.timeline();
    tl.to(this.group.position, {
      y: basePos.y + 0.10,
      duration: 0.05,
      ease: 'power2.out'
    }, 0);
    tl.to(this.group.scale, {
      x: 1.15,
      y: 1.15,
      z: 1.15,
      duration: 0.05,
      ease: 'power2.out'
    }, 0);

    tl.to(this.group.position, {
      y: basePos.y,
      duration: 0.06,
      ease: 'power2.in'
    });
    tl.to(this.group.scale, {
      x: 1.0,
      y: 1.0,
      z: 1.0,
      duration: 0.06,
      ease: 'back.out(1.8)'
    }, '<');

    return tl;
  }

  update(delta, now = performance.now(), reducedMotion = null) {
    const isReduced = reducedMotion !== null
      ? reducedMotion
      : (document.body.classList.contains('reduce-motion') || Boolean(window.gameApp?.reduceMotion));
    if (isReduced) delta *= 0.15;
    const effShape = this.getEffectiveShape();
    if (effShape === 'rounded_cube') {
      if (this.value === 1024 && this.ring1) {
        this.ring1.rotation.z += delta * 1.2;
      } else if (this.value >= 2048) {
        if (this.ring1) this.ring1.rotation.z += delta * 1.5;
        if (this.ring2) this.ring2.rotation.z -= delta * 1.2;
      }
    } else if (effShape === 'crystal_octahedron' && this.innerMesh) {
      this.innerMesh.rotation.y += delta * 0.7;
      this.decorGroup.rotation.y += delta * 0.7;
    } else if (effShape === 'core_sphere') {
      if (this.innerMesh) this.innerMesh.rotation.y += delta * 0.5;
      if (this.ring1) this.ring1.rotation.z += delta * 1.6;
      if (this.ring2) this.ring2.rotation.y -= delta * 1.3;
      if (this.ring3) this.ring3.rotation.z += delta * 2.2;
    }

    if (effShape === 'hex_prism' && this.innerMesh) {
      this.innerMesh.rotation.y += delta * 0.6;
      this.decorGroup.rotation.y += delta * 0.6;
    } else if (effShape === 'cyber_pyramid' && this.innerMesh) {
      this.innerMesh.rotation.y += delta * 0.8;
      this.decorGroup.rotation.y += delta * 0.8;
    } else if (effShape === 'star_dodecahedron' && this.innerMesh) {
      this.innerMesh.rotation.y += delta * 0.65;
      this.innerMesh.rotation.x += delta * 0.35;
      this.decorGroup.rotation.y += delta * 0.65;
      this.decorGroup.rotation.x += delta * 0.35;
    } else if (effShape === 'plasma_torus') {
      if (this.innerMesh) {
        this._ringPhase = (this._ringPhase || 0) + delta * 1.4;
        this.innerMesh.rotation.x = Math.PI / 2 + Math.sin(this._ringPhase) * 0.16;
        this.innerMesh.rotation.y = Math.cos(this._ringPhase) * 0.16;
      }
    } else if (effShape === 'prism_triangle' && this.innerMesh) {
      this.innerMesh.rotation.y += delta * 0.65;
      this.decorGroup.rotation.y += delta * 0.65;
    } else if (effShape === 'stellar_icosahedron' && this.innerMesh) {
      this.innerMesh.rotation.y += delta * 0.7;
      this.innerMesh.rotation.x += delta * 0.4;
      this.decorGroup.rotation.y += delta * 0.7;
      this.decorGroup.rotation.x += delta * 0.4;
    } else if (effShape === 'chrono_capsule') {
      if (this.capsuleRing1 || this.capsuleRing2) {
        if (this.innerMesh) this.innerMesh.rotation.y += delta * 0.5;
        if (this.capsuleRing1) this.capsuleRing1.rotation.z += delta * 1.8;
        if (this.capsuleRing2) this.capsuleRing2.rotation.z -= delta * 1.5;
      } else if (this.innerMesh) {
        this.innerMesh.rotation.y += delta * 0.65;
      }
    } else if (effShape === 'quantum_knot') {
      if (this.innerMesh) {
        this.innerMesh.rotation.y += delta * 1.1;
        this.innerMesh.rotation.x += delta * 0.55;
      }
      if (this.knotHalo) this.knotHalo.rotation.z -= delta * 1.4;
      if (this.knotInnerHalo) this.knotInnerHalo.rotation.y += delta * 1.8;
    } else if (effShape === 'portal_nexus') {
      if (this.portalOuter) this.portalOuter.rotation.z += delta * 1.2;
      if (this.portalInner) this.portalInner.rotation.z -= delta * 1.6;
      if (this.portalBeadGroup) this.portalBeadGroup.rotation.y += delta * 2.2;
      if (this.innerMesh) this.innerMesh.rotation.y += delta * 0.8;
    } else if (effShape === 'asteroid' && this.innerMesh) {
      this.innerMesh.rotation.x += delta * 0.45;
      this.innerMesh.rotation.y += delta * 0.65;
    } else if (effShape === 'magma_planet' && this.innerMesh) {
      this.innerMesh.rotation.y += delta * 0.4;
    } else if (effShape === 'gas_giant' && this.innerMesh) {
      this.innerMesh.rotation.y += delta * 0.55;
    } else if (effShape === 'saturn_rings') {
      if (this.innerMesh) this.innerMesh.rotation.y += delta * 0.45;
      if (this.saturnRing) this.saturnRing.rotation.z += delta * 0.85;
    } else if (effShape === 'pulsar_star') {
      if (this.innerMesh) this.innerMesh.rotation.y += delta * 1.4;
      if (this.pulsarRing1) this.pulsarRing1.rotation.z += delta * 2.4;
      if (this.pulsarRing2) this.pulsarRing2.rotation.y -= delta * 1.8;
    } else if (effShape === 'black_hole') {
      if (this.blackHoleDisk) this.blackHoleDisk.rotation.z += delta * 3.6;
      if (this.einsteinRing) this.einsteinRing.rotation.y += delta * 0.9;
    } else if (effShape === 'planetary_evolution') {
      updatePlanetaryTileMesh(this.innerMesh, delta);
    } else if (effShape === 'minecraft_evolution') {
      updateMinecraftTileMesh(this.innerMesh, delta);
    }

    if (this.bombRing) {
      this.bombRing.rotation.z += delta * 3.0;
    }

    // High Quality Kinematics: Subtle Living Micro-Breathing for Grand Tiles (>= 1024)
    const isHigh = (tileGraphicsQuality === 'high' || window.gameApp?.graphicsQuality === 'high');
    if (isHigh && this.value >= 1024 && !this.isHeld && !this.isSelected) {
      const baseY = this._baseY ?? getGridPosition(this.layer, this.row, this.col).y;
      if (Math.abs(this.group.position.y - baseY) < 0.1) {
        this.group.position.y = baseY + Math.sin(now * 0.002 + this.id) * 0.012;
      }
    }
  }

  dispose(immediate = false) {
    this._disposed = true;
    if (this._disposeTimer) {
      clearTimeout(this._disposeTimer);
      this._disposeTimer = null;
    }
    if (this.group) {
      gsap.killTweensOf(this.group);
      gsap.killTweensOf(this.group.position);
      gsap.killTweensOf(this.group.scale);
      gsap.killTweensOf(this.group.rotation);
    }

    this._clearAllOutlines();
    this.isSelected = false;
    this.isHovered = false;
    this.isHeld = false;

    const cleanup = () => {
      if (this._disposeTimer) {
        clearTimeout(this._disposeTimer);
        this._disposeTimer = null;
      }
      if (this.group) {
        this.group.visible = false;
        if (this.group.parent) {
          this.group.parent.remove(this.group);
        }
      }
      if (!this._materialsDisposed) {
        this._materialsDisposed = true;
        this.disposeClonedMaterials();
      }
    };

    if (immediate || !this.group) {
      cleanup();
      return;
    }

    gsap.to(this.group.scale, {
      x: 0.001,
      y: 0.001,
      z: 0.001,
      duration: 0.12,
      ease: 'power2.in',
      onComplete: cleanup,
      onInterrupt: cleanup
    });
    this._disposeTimer = setTimeout(cleanup, 160);
  }
}
