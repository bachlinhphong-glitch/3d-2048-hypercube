import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// ================= ZERO-ALLOCATION SHARED GEOMETRY POOL =================
const sharedGeos = {
  roundedBox: new Map(),
  octahedron: null,
  octahedronEdges: null,
  bombRing: null,
  hexCylinder: null,
  hexEdges: null,
  cone: null,
  coneEdges: null,
  dodecahedron: null,
  dodecahedronEdges: null,
  trianglePrism: null,
  triangleEdges: null,
  icosahedron: null,
  icosahedronEdges: null,
  capsule: null,
  sculptRing: null,
  sculptKnot: null,
  sculptSphere: null,
  portalRingOuter: null,
  portalRingInner: null,
  portalBead: null,
  asteroid: null,
  saturnRing: null,
  pulsarRing: null,
  blackHoleDisk: null,
  einsteinRing: null,
  unitBoxEdges: null,
  // Size-keyed Prestige & Contact Shadow Pools (prevents 4x4 vs 3x3x3 scale mismatch)
  prestigeRing1024: new Map(),
  prestigeRing2048_1: new Map(),
  prestigeRing2048_2: new Map(),
  prestigeBeadDiamond: new Map(),
  prestigeBeadRuby: new Map(),
  contactShadowPlane: new Map()
};

function getSizedGeo(pool, size, factory) {
  const key = size.toFixed(2);
  if (!pool.has(key)) pool.set(key, factory());
  return pool.get(key);
}

export function getSharedUnitBoxEdges() {
  if (!sharedGeos.unitBoxEdges) {
    const unitBox = new THREE.BoxGeometry(1, 1, 1);
    sharedGeos.unitBoxEdges = new THREE.EdgesGeometry(unitBox);
    unitBox.dispose();
  }
  return sharedGeos.unitBoxEdges;
}

export function getSharedContactShadowPlane(size) {
  return getSizedGeo(sharedGeos.contactShadowPlane, size, () => new THREE.PlaneGeometry(size * 1.08, size * 1.08));
}

export function getSharedPrestigeRing1024(size) {
  return getSizedGeo(sharedGeos.prestigeRing1024, size, () => new THREE.TorusGeometry(size * 0.58, size * 0.024, 12, 36));
}

export function getSharedPrestigeRing2048_1(size) {
  return getSizedGeo(sharedGeos.prestigeRing2048_1, size, () => new THREE.TorusGeometry(size * 0.59, size * 0.026, 12, 40));
}

export function getSharedPrestigeRing2048_2(size) {
  return getSizedGeo(sharedGeos.prestigeRing2048_2, size, () => new THREE.TorusGeometry(size * 0.63, size * 0.020, 12, 40));
}

export function getSharedPrestigeDiamondBead(size) {
  return getSizedGeo(sharedGeos.prestigeBeadDiamond, size, () => new THREE.OctahedronGeometry(size * 0.044, 0));
}

export function getSharedPrestigeRubyBead(size) {
  return getSizedGeo(sharedGeos.prestigeBeadRuby, size, () => new THREE.SphereGeometry(size * 0.040, 12, 12));
}

// Reorder non-indexed RoundedBoxGeometry face vertices into 2 material groups (5 sides+bottom, 1 top) -> 6 to 2 draw calls/cube
function mergeRoundedBoxGroups(geo) {
  const posAttr = geo.attributes.position;
  if (!posAttr || geo.index || posAttr.count % 6 !== 0) return geo;
  const faceVerts = posAttr.count / 6;
  const faceOrder = [0, 1, 3, 4, 5, 2]; // +X, -X, -Y, +Z, -Z, then +Y (top)
  const reorder = (attr) => {
    const stride = faceVerts * attr.itemSize;
    const src = attr.array;
    const dst = new Float32Array(src.length);
    for (let i = 0; i < 6; i++) {
      const off = faceOrder[i] * stride;
      dst.set(src.subarray(off, off + stride), i * stride);
    }
    return new THREE.BufferAttribute(dst, attr.itemSize);
  };
  geo.setAttribute('position', reorder(posAttr));
  if (geo.attributes.normal) geo.setAttribute('normal', reorder(geo.attributes.normal));
  if (geo.attributes.uv) geo.setAttribute('uv', reorder(geo.attributes.uv));
  geo.clearGroups();
  geo.addGroup(0, faceVerts * 5, 0);
  geo.addGroup(faceVerts * 5, faceVerts, 1);
  return geo;
}

export function getSharedRoundedBox(size, height) {
  const radius = Math.min(size, height) * 0.18;
  const key = `${size.toFixed(2)}_${height.toFixed(2)}_${radius.toFixed(2)}`;
  if (!sharedGeos.roundedBox.has(key)) {
    sharedGeos.roundedBox.set(key, mergeRoundedBoxGroups(new RoundedBoxGeometry(size, height, size, 1, radius)));
  }
  return sharedGeos.roundedBox.get(key);
}

export function getSharedOctahedron() {
  if (!sharedGeos.octahedron) {
    sharedGeos.octahedron = new THREE.OctahedronGeometry(1.0, 0);
    sharedGeos.octahedronEdges = new THREE.EdgesGeometry(sharedGeos.octahedron);
  }
  return { geo: sharedGeos.octahedron, edges: sharedGeos.octahedronEdges };
}

export function getSharedBombRing() {
  if (!sharedGeos.bombRing) {
    sharedGeos.bombRing = new THREE.TorusGeometry(1.0, 0.055, 14, 64);
  }
  return sharedGeos.bombRing;
}

export function getSharedHexCylinder() {
  if (!sharedGeos.hexCylinder) {
    sharedGeos.hexCylinder = new THREE.CylinderGeometry(1.0, 1.0, 1.0, 6);
    sharedGeos.hexEdges = new THREE.EdgesGeometry(sharedGeos.hexCylinder);
  }
  return { geo: sharedGeos.hexCylinder, edges: sharedGeos.hexEdges };
}

export function getSharedCone() {
  if (!sharedGeos.cone) {
    sharedGeos.cone = new THREE.ConeGeometry(1.0, 1.3, 4);
    sharedGeos.coneEdges = new THREE.EdgesGeometry(sharedGeos.cone);
  }
  return { geo: sharedGeos.cone, edges: sharedGeos.coneEdges };
}

export function getSharedDodecahedron() {
  if (!sharedGeos.dodecahedron) {
    sharedGeos.dodecahedron = new THREE.DodecahedronGeometry(1.0, 0);
    sharedGeos.dodecahedronEdges = new THREE.EdgesGeometry(sharedGeos.dodecahedron);
  }
  return { geo: sharedGeos.dodecahedron, edges: sharedGeos.dodecahedronEdges };
}

export function getSharedTrianglePrism() {
  if (!sharedGeos.trianglePrism) {
    sharedGeos.trianglePrism = new THREE.CylinderGeometry(1.0, 1.0, 1.0, 3);
    sharedGeos.triangleEdges = new THREE.EdgesGeometry(sharedGeos.trianglePrism);
  }
  return { geo: sharedGeos.trianglePrism, edges: sharedGeos.triangleEdges };
}

export function getSharedIcosahedron() {
  if (!sharedGeos.icosahedron) {
    sharedGeos.icosahedron = new THREE.IcosahedronGeometry(1.0, 0);
    sharedGeos.icosahedronEdges = new THREE.EdgesGeometry(sharedGeos.icosahedron);
  }
  return { geo: sharedGeos.icosahedron, edges: sharedGeos.icosahedronEdges };
}

export function getSharedCapsule() {
  if (!sharedGeos.capsule) {
    const body = new THREE.CapsuleGeometry(0.41, 0.60, 24, 56);
    body.rotateZ(Math.PI / 2);
    const core = new THREE.CapsuleGeometry(0.22, 0.42, 16, 40);
    core.rotateZ(Math.PI / 2);
    const seamBelt = new THREE.TorusGeometry(0.425, 0.024, 16, 64);
    seamBelt.rotateY(Math.PI / 2);
    const evoGeo = new THREE.CapsuleGeometry(0.84, 0.36, 24, 48);
    const evoCoreGeo = new THREE.CapsuleGeometry(0.46, 0.22, 16, 32);
    const evoRingGeo = new THREE.TorusGeometry(1.16, 0.040, 18, 64);
    sharedGeos.capsule = { body, core, seamBelt, evoGeo, evoCoreGeo, evoRingGeo };
  }
  return sharedGeos.capsule;
}

export function getSharedSculptedRing() {
  if (!sharedGeos.sculptRing) {
    sharedGeos.sculptRing = {
      body: new THREE.TorusGeometry(0.66, 0.175, 40, 88),
      innerRim: new THREE.TorusGeometry(0.495, 0.022, 16, 80)
    };
  }
  return sharedGeos.sculptRing;
}

export function getSharedSculptedKnot() {
  if (!sharedGeos.sculptKnot) {
    sharedGeos.sculptKnot = {
      body: new THREE.TorusKnotGeometry(0.54, 0.155, 144, 28, 2, 3),
      coreGem: new THREE.IcosahedronGeometry(0.24, 0),
      haloOuter: new THREE.TorusGeometry(0.92, 0.032, 16, 72),
      haloInner: new THREE.TorusGeometry(0.84, 0.022, 14, 64),
      node: new THREE.OctahedronGeometry(0.08, 0)
    };
  }
  return sharedGeos.sculptKnot;
}

export function getSharedSculptedSphere() {
  if (!sharedGeos.sculptSphere) {
    sharedGeos.sculptSphere = {
      orb: new THREE.SphereGeometry(0.62, 48, 48),
      belt: new THREE.TorusGeometry(0.635, 0.036, 16, 64),
      stud: new THREE.SphereGeometry(0.055, 12, 12),
      ring1: new THREE.TorusGeometry(0.79, 0.030, 16, 64),
      ring2: new THREE.TorusGeometry(0.93, 0.032, 16, 72),
      ring3: new THREE.TorusGeometry(1.01, 0.024, 16, 72),
      diamondNode: new THREE.OctahedronGeometry(0.072, 0),
      pearlNode: new THREE.SphereGeometry(0.064, 14, 14)
    };
  }
  return sharedGeos.sculptSphere;
}

export function getSharedPortalNexus() {
  if (!sharedGeos.portalRingOuter) {
    sharedGeos.portalRingOuter = new THREE.TorusGeometry(0.94, 0.044, 16, 64);
    sharedGeos.portalRingInner = new THREE.TorusGeometry(0.70, 0.032, 14, 64);
    sharedGeos.portalBead = new THREE.OctahedronGeometry(0.088, 0);
  }
  return {
    outerRing: sharedGeos.portalRingOuter,
    innerRing: sharedGeos.portalRingInner,
    bead: sharedGeos.portalBead
  };
}

export function getSharedAsteroid() {
  if (!sharedGeos.asteroid) {
    sharedGeos.asteroid = new THREE.DodecahedronGeometry(1.0, 1);
  }
  return sharedGeos.asteroid;
}

export function getSharedSaturnRing() {
  if (!sharedGeos.saturnRing) {
    sharedGeos.saturnRing = new THREE.PlaneGeometry(2.0, 2.0);
  }
  return sharedGeos.saturnRing;
}

export function getSharedPulsarRing() {
  if (!sharedGeos.pulsarRing) {
    sharedGeos.pulsarRing = new THREE.TorusGeometry(0.96, 0.026, 14, 64);
  }
  return sharedGeos.pulsarRing;
}

export function getSharedBlackHoleDisk() {
  if (!sharedGeos.blackHoleDisk) {
    sharedGeos.blackHoleDisk = new THREE.PlaneGeometry(2.0, 2.0);
    sharedGeos.einsteinRing = new THREE.TorusGeometry(0.76, 0.024, 16, 64);
  }
  return { disk: sharedGeos.blackHoleDisk, einstein: sharedGeos.einsteinRing };
}

export let tileGraphicsQuality = 'medium';
export function setTileGraphicsQuality(quality) {
  tileGraphicsQuality = quality;
}
