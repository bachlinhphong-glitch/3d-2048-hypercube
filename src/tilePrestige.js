import * as THREE from 'three';
import { getSharedPrestigeRing1024, getSharedPrestigeRing2048_1, getSharedPrestigeRing2048_2, getSharedPrestigeDiamondBead, getSharedPrestigeRubyBead } from './tileGeometries.js';

export function buildPrestige1024Aura(size) {
  const ringGeo = getSharedPrestigeRing1024(size);
  const ringMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    metalness: 0.94,
    roughness: 0.12,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.45
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = Math.PI / 3;
  ring.rotation.y = Math.PI / 6;
  this.decorGroup.add(ring);
  this.ring1 = ring;

  const beadGeo = getSharedPrestigeDiamondBead(size);
  const beadMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0x00f0ff,
    emissiveIntensity: 0.85,
    metalness: 0.96,
    roughness: 0.06
  });

  for (let i = 0; i < 4; i++) {
    const theta = (i * Math.PI) / 2;
    const bx = Math.cos(theta) * size * 0.58;
    const by = Math.sin(theta) * size * 0.58;
    const bead = new THREE.Mesh(beadGeo, beadMat);
    bead.position.set(bx, by, 0);
    ring.add(bead);
  }
}

export function buildPrestige2048Aura(size) {
  // Ring 1 (Inner Imperial Gold Ring with Rubies)
  const ring1Geo = getSharedPrestigeRing2048_1(size);
  const goldMat1 = new THREE.MeshStandardMaterial({
    color: 0xffd700,
    metalness: 0.96,
    roughness: 0.10,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.55
  });
  const r1 = new THREE.Mesh(ring1Geo, goldMat1);
  r1.rotation.x = Math.PI / 3.2;
  r1.rotation.y = Math.PI / 5;
  this.decorGroup.add(r1);
  this.ring1 = r1;

  // 4 Imperial Ruby Beads on Ring 1
  const rubyGeo = getSharedPrestigeRubyBead(size);
  const rubyMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 0.90,
    roughness: 0.15,
    metalness: 0.35
  });
  for (let i = 0; i < 4; i++) {
    const theta = (i * Math.PI) / 2;
    const rx = Math.cos(theta) * size * 0.59;
    const ry = Math.sin(theta) * size * 0.59;
    const ruby = new THREE.Mesh(rubyGeo, rubyMat);
    ruby.position.set(rx, ry, 0);
    r1.add(ruby);
  }

  // Ring 2 (Outer Radiant Gold Gimbal Ring)
  const ring2Geo = getSharedPrestigeRing2048_2(size);
  const goldMat2 = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    metalness: 0.92,
    roughness: 0.12,
    emissive: 0xd97706,
    emissiveIntensity: 0.45
  });
  const r2 = new THREE.Mesh(ring2Geo, goldMat2);
  r2.rotation.x = -Math.PI / 3.5;
  r2.rotation.z = Math.PI / 4;
  this.decorGroup.add(r2);
  this.ring2 = r2;
}
