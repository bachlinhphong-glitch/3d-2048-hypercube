import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { textureManager } from './textureManager.js';
import { t } from './i18n.js';
import { createStudioEnvMap, createSoftParticleTexture, createSparkleTexture, createGodRayTexture, createAccretionTexture, createMandalaTexture, createPlaqueTexture, create2048EmblemTexture } from './trophyTextures.js';

function createMysteryTileTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 512, 512);
  g.addColorStop(0, '#1e293b');
  g.addColorStop(1, '#090d16');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
  ctx.lineWidth = 14;
  ctx.strokeRect(20, 20, 472, 472);

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.3)';
  ctx.setLineDash([16, 12]);
  ctx.lineWidth = 5;
  ctx.strokeRect(48, 48, 416, 416);
  ctx.setLineDash([]);

  ctx.fillStyle = '#94a3b8';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 185px "Be Vietnam Pro", "Segoe UI", Arial, sans-serif';
  ctx.shadowColor = 'rgba(56, 189, 248, 0.45)';
  ctx.shadowBlur = 24;
  ctx.fillText('?', 256, 266);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function createTileExhibitMesh(tileKey = '2', isUnlocked = true) {
  const exhibit = new THREE.Group();
  exhibit.name = 'trophy_3d_tile_exhibit';

  const isWildcard = tileKey === 'wildcard';
  const isBomb = tileKey === 'bomb';
  const numVal = (!isWildcard && !isBomb) ? (parseInt(tileKey, 10) || 2) : (isWildcard ? 0 : 8);

  // Choose accent color matching tier
  let accentHex = 0x38bdf8;
  if (!isUnlocked) accentHex = 0x64748b;
  else if (isBomb) accentHex = 0xef4444;
  else if (isWildcard) accentHex = 0xec4899;
  else if (numVal >= 2048) accentHex = 0xfbbf24;
  else if (numVal >= 256) accentHex = 0xa78bfa;
  else if (numVal >= 32) accentHex = 0xfb923c;

  // --- Illuminated Museum Pedestal ---
  const darkMetal = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    roughness: 0.16,
    metalness: 0.88,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05
  });
  const tierRingMat = new THREE.MeshPhysicalMaterial({
    color: accentHex,
    roughness: 0.1,
    metalness: 0.5,
    emissive: accentHex,
    emissiveIntensity: isUnlocked ? 0.95 : 0.25
  });

  const pedStep1 = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.82, 0.3, 48), darkMetal);
  pedStep1.position.y = 0.15;
  exhibit.add(pedStep1);

  const pedStep2 = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.46, 0.28, 48), darkMetal);
  pedStep2.position.y = 0.44;
  exhibit.add(pedStep2);

  const pedLedRing = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.038, 14, 64), tierRingMat);
  pedLedRing.rotation.x = Math.PI / 2;
  pedLedRing.position.y = 0.58;
  exhibit.add(pedLedRing);

  // Frosted Glass Emitter Pad
  const glassPad = new THREE.Mesh(
    new THREE.CylinderGeometry(1.12, 1.12, 0.06, 48),
    new THREE.MeshPhysicalMaterial({
      color: accentHex,
      roughness: 0.15,
      metalness: 0.1,
      transparent: true,
      opacity: isUnlocked ? 0.45 : 0.2,
      emissive: accentHex,
      emissiveIntensity: isUnlocked ? 0.45 : 0.1
    })
  );
  glassPad.position.y = 0.61;
  exhibit.add(glassPad);

  // Floor Hologram Ring
  const mandala = new THREE.Mesh(
    new THREE.PlaneGeometry(4.3, 4.3),
    new THREE.MeshBasicMaterial({
      map: createMandalaTexture('tilepedia'),
      color: accentHex,
      transparent: true,
      opacity: isUnlocked ? 0.68 : 0.28,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  mandala.rotation.x = -Math.PI / 2;
  mandala.position.y = 0.02;
  mandala.name = 'tile_exhibit_mandala';
  exhibit.add(mandala);

  // --- Floating 3D Tile Group ---
  const tileFloat = new THREE.Group();
  tileFloat.position.y = 2.05;
  tileFloat.name = 'tile_exhibit_cube_group';

  const cubeGeo = new RoundedBoxGeometry(1.62, 1.62, 1.62, 5, 0.14);
  let cubeMat;
  if (isUnlocked) {
    const faceTex = textureManager.createCanvasTexture(numVal, isBomb, 3, isWildcard);
    cubeMat = new THREE.MeshPhysicalMaterial({
      map: faceTex,
      roughness: 0.14,
      metalness: isWildcard ? 0.28 : (numVal >= 1024 ? 0.35 : 0.18),
      clearcoat: 0.9,
      clearcoatRoughness: 0.08,
      emissive: accentHex,
      emissiveIntensity: numVal >= 1024 || isWildcard || isBomb ? 0.18 : 0.06
    });
    // Mark shared texture so rebuildTrophyMesh NEVER disposes TextureManager's cache!
    cubeMat.userData = { sharedMap: true };
  } else {
    cubeMat = new THREE.MeshPhysicalMaterial({
      map: createMysteryTileTexture(),
      roughness: 0.32,
      metalness: 0.6,
      clearcoat: 0.6,
      emissive: 0x0f172a,
      emissiveIntensity: 0.25
    });
  }

  const cubeMesh = new THREE.Mesh(cubeGeo, cubeMat);
  cubeMesh.rotation.set(0.18, 0.55, 0.0);
  cubeMesh.name = 'tile_exhibit_cube';
  tileFloat.add(cubeMesh);

  // Prestige Orbital Rings for High-Tier / Special Exhibits
  if (isUnlocked && (numVal >= 512 || isWildcard || isBomb)) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.36, 0.024, 14, 64),
      new THREE.MeshBasicMaterial({
        color: accentHex,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending
      })
    );
    ring.rotation.x = Math.PI * 0.36;
    ring.name = 'tile_exhibit_ring';
    tileFloat.add(ring);

    if (numVal >= 2048 || isWildcard) {
      const ring2 = new THREE.Mesh(
        new THREE.TorusGeometry(1.52, 0.018, 12, 64),
        new THREE.MeshBasicMaterial({
          color: isWildcard ? 0x38bdf8 : 0xfef08a,
          transparent: true,
          opacity: 0.72,
          blending: THREE.AdditiveBlending
        })
      );
      ring2.rotation.x = -Math.PI * 0.34;
      ring2.rotation.z = 0.3;
      ring2.name = 'tile_exhibit_ring2';
      tileFloat.add(ring2);
    }
  }

  const tileLight = new THREE.PointLight(accentHex, isUnlocked ? 1.85 : 0.6, 5.0);
  tileLight.position.set(0, 0.4, 1.4);
  tileFloat.add(tileLight);

  exhibit.add(tileFloat);

  exhibit.scale.set(0.76, 0.76, 0.76);
  exhibit.position.y = -1.25;
  return exhibit;
}

export function disposeTrophyGroup(group, ownedEnvMaps = null) {
  if (!group) return;
  const geos = new Set();
  const mats = new Set();
  const texs = new Set();

  group.traverse((obj) => {
    if (obj.geometry && !geos.has(obj.geometry)) {
      geos.add(obj.geometry);
      obj.geometry.dispose();
    }
    if (obj.material) {
      const matList = Array.isArray(obj.material) ? obj.material : [obj.material];
      matList.forEach((m) => {
        if (!m || mats.has(m)) return;
        mats.add(m);
        if (m.map && !(m.userData && m.userData.sharedMap) && !texs.has(m.map)) {
          texs.add(m.map);
          m.map.dispose();
        }
        if (m.envMap && (!ownedEnvMaps || !ownedEnvMaps.has(m.envMap)) && !texs.has(m.envMap)) {
          texs.add(m.envMap);
          m.envMap.dispose();
        }
        m.dispose();
      });
    }
  });
}


// =============================================================================
// DEDICATED INTERACTIVE 3D TROPHY & TILEPEDIA STUDIO VIEWER
// =============================================================================
