import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { t } from './i18n.js';
import { createStudioEnvMap, createSoftParticleTexture, createSparkleTexture, createGodRayTexture, createAccretionTexture, createMandalaTexture, createPlaqueTexture, create2048EmblemTexture } from './trophyTextures.js';

export function createBossTrophyMesh(isUnlocked = true) {
  const trophyGroup = new THREE.Group();
  trophyGroup.name = 'trophy_3d_boss_slayer';

  const plaqueTex = createPlaqueTexture({
    title: isUnlocked
      ? (t('trophy_plaque_boss_title_unlocked') || '⚡ CORE CONQUEROR ⚡')
      : (t('trophy_plaque_boss_title_locked') || '🔒 CÚP CHINH PHỤC BOSS'),
    subtitle: isUnlocked
      ? (t('trophy_plaque_boss_sub_unlocked') || 'ĐÃ VƯỢT TOÀN BỘ 4 PHASE')
      : (t('trophy_plaque_boss_sub_locked') || 'HẠ GỤC BOSS LÕI ĐỂ MỞ'),
    gradStops: isUnlocked ? ['#1b0510', '#4c0519', '#1b0510'] : ['#09090b', '#18181b', '#09090b'],
    borderColor: isUnlocked ? '#f43f5e' : '#52525b',
    innerBorderColor: isUnlocked ? '#fda4af' : '#27272a',
    titleColor: isUnlocked ? '#fff1f2' : '#9ca3af',
    titleGlow: isUnlocked ? '#e11d48' : '#000000',
    subColor: isUnlocked ? '#fbbf24' : '#71717a'
  });

  // High-Contrast Luxury Materials: Brushed Dark Titanium, Obsidian, Rose-Gold & Crimson Ruby
  const obsidianMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b0b12,
    roughness: 0.14,
    metalness: 0.78,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    emissive: 0x1e0914,
    emissiveIntensity: isUnlocked ? 0.3 : 0.1
  });

  const titaniumMat = new THREE.MeshPhysicalMaterial({
    color: isUnlocked ? 0x3f3f52 : 0x27272a,
    roughness: 0.18,
    metalness: 0.95,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    reflectivity: 1.0,
    emissive: isUnlocked ? 0x3b0764 : 0x09090b,
    emissiveIntensity: isUnlocked ? 0.22 : 0.08
  });

  const champagneGoldMat = new THREE.MeshPhysicalMaterial({
    color: 0xfbbf24,
    roughness: 0.1,
    metalness: 0.94,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    emissive: 0xb45309,
    emissiveIntensity: isUnlocked ? 0.35 : 0.12
  });

  const plasmaCrimsonMat = new THREE.MeshPhysicalMaterial({
    color: 0xf43f5e,
    roughness: 0.08,
    metalness: 0.65,
    clearcoat: 1.0,
    emissive: 0xe11d48,
    emissiveIntensity: isUnlocked ? 0.9 : 0.25
  });

  const rubyGemMat = new THREE.MeshPhysicalMaterial({
    color: 0xfb7185,
    roughness: 0.03,
    metalness: 0.15,
    transmission: 0.72,
    ior: 1.77,
    clearcoat: 1.0,
    emissive: 0xe11d48,
    emissiveIntensity: isUnlocked ? 1.15 : 0.35,
    transparent: true
  });

  const plaqueMat = new THREE.MeshBasicMaterial({ map: plaqueTex, transparent: true });
  const boss2048Tex = create2048EmblemTexture(false);

  // --- Architectural Octagonal Titanium & Onyx Pedestal ---
  const baseStep1 = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 2.06, 0.36, 8), obsidianMat);
  baseStep1.position.y = 0.18;
  trophyGroup.add(baseStep1);

  const baseInlay1 = new THREE.Mesh(new THREE.TorusGeometry(1.78, 0.04, 14, 48), plasmaCrimsonMat);
  baseInlay1.rotation.x = Math.PI / 2;
  baseInlay1.position.y = 0.36;
  trophyGroup.add(baseInlay1);

  const baseStep2 = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.7, 0.62, 8), obsidianMat);
  baseStep2.position.y = 0.67;
  trophyGroup.add(baseStep2);

  const baseCollar = new THREE.Mesh(new THREE.CylinderGeometry(1.16, 1.42, 0.14, 8), titaniumMat);
  baseCollar.position.y = 1.04;
  trophyGroup.add(baseCollar);

  const topCollarTrim = new THREE.Mesh(new THREE.TorusGeometry(1.16, 0.038, 12, 48), champagneGoldMat);
  topCollarTrim.rotation.x = Math.PI / 2;
  topCollarTrim.position.y = 1.11;
  trophyGroup.add(topCollarTrim);

  // 4 Sculpted Obsidian-Gold Corner Anchor Claws
  const talonGeo = new RoundedBoxGeometry(0.24, 0.36, 0.38, 3, 0.05);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const talon = new THREE.Mesh(talonGeo, titaniumMat);
    talon.position.set(Math.cos(a) * 1.82, 0.2, Math.sin(a) * 1.82);
    talon.rotation.y = -a + Math.PI / 2;
    talon.rotation.x = -0.22;
    trophyGroup.add(talon);
  }

  // Front Curved High-Res Commemorative Plaque
  const plaqueGeo = new THREE.CylinderGeometry(1.48, 1.66, 0.44, 48, 1, true, -Math.PI * 0.3, Math.PI * 0.6);
  const plaqueMesh = new THREE.Mesh(plaqueGeo, plaqueMat);
  plaqueMesh.position.y = 0.69;
  plaqueMesh.rotation.y = Math.PI;
  trophyGroup.add(plaqueMesh);

  // Arcane Floor Mandala
  const mandalaMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(5.1, 5.1),
    new THREE.MeshBasicMaterial({
      map: createMandalaTexture('boss'),
      transparent: true,
      opacity: isUnlocked ? 0.82 : 0.35,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  mandalaMesh.rotation.x = -Math.PI / 2;
  mandalaMesh.position.y = 0.02;
  mandalaMesh.name = 'boss_mandala';
  trophyGroup.add(mandalaMesh);

  // --- Sculpted Hourglass Titanium Reactor Stem ---
  const stemPts = [
    new THREE.Vector2(0.0, 1.11),
    new THREE.Vector2(0.95, 1.11),
    new THREE.Vector2(0.62, 1.45),
    new THREE.Vector2(0.42, 1.95),
    new THREE.Vector2(0.68, 2.45),
    new THREE.Vector2(0.92, 2.66),
    new THREE.Vector2(0.0, 2.66)
  ];
  trophyGroup.add(new THREE.Mesh(new THREE.LatheGeometry(stemPts, 48), titaniumMat));

  const midCollar = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.045, 12, 32), champagneGoldMat);
  midCollar.rotation.x = Math.PI / 2;
  midCollar.position.y = 1.95;
  trophyGroup.add(midCollar);

  const upperStemRim = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.05, 14, 48), champagneGoldMat);
  upperStemRim.rotation.x = Math.PI / 2;
  upperStemRim.position.y = 2.66;
  trophyGroup.add(upperStemRim);

  // --- Integrated Dorsal Damascus Monolith Fin Wings (Balanced Twin Silhouette Behind Chamber) ---
  const buildRelicWing = (mirrorX) => {
    const s = mirrorX ? -1 : 1;
    const wg = new THREE.Group();
    const wingPts = [
      new THREE.Vector3(s * 0.42, 1.85, -0.35),
      new THREE.Vector3(s * 1.35, 2.75, -0.45),
      new THREE.Vector3(s * 1.92, 4.15, -0.32),
      new THREE.Vector3(s * 1.55, 5.18, -0.15)
    ];
    const wingCurve = new THREE.CatmullRomCurve3(wingPts);
    const spine = new THREE.Mesh(new THREE.TubeGeometry(wingCurve, 40, 0.075, 8, false), titaniumMat);
    wg.add(spine);

    const plasmaEdge = new THREE.Mesh(new THREE.TubeGeometry(wingCurve, 40, 0.026, 8, false), plasmaCrimsonMat);
    plasmaEdge.position.set(s * 0.04, 0.02, 0.06);
    wg.add(plasmaEdge);

    // Wing crest spear tip
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.48, 4), champagneGoldMat);
    tip.position.set(s * 1.5, 5.36, -0.13);
    tip.rotation.z = s * 0.22;
    wg.add(tip);
    return wg;
  };
  trophyGroup.add(buildRelicWing(false));
  trophyGroup.add(buildRelicWing(true));

  // --- Open 4-Pylon Singularity Containment Crown (Replaces Muddy Closed Red Cup) ---
  const rubyNodeGeo = new THREE.OctahedronGeometry(0.11, 0);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    const clawPts = [
      new THREE.Vector3(cos * 0.88, 2.64, sin * 0.88),
      new THREE.Vector3(cos * 1.62, 3.25, sin * 1.62),
      new THREE.Vector3(cos * 1.72, 4.05, sin * 1.72),
      new THREE.Vector3(cos * 1.48, 4.62, sin * 1.48)
    ];
    const clawCurve = new THREE.CatmullRomCurve3(clawPts);
    const pylon = new THREE.Mesh(new THREE.TubeGeometry(clawCurve, 36, 0.095, 10, false), obsidianMat);
    trophyGroup.add(pylon);

    const goldRib = new THREE.Mesh(new THREE.TubeGeometry(clawCurve, 36, 0.036, 8, false), champagneGoldMat);
    goldRib.scale.set(1.03, 1.0, 1.03);
    trophyGroup.add(goldRib);

    // Ruby Crown Node atop each containment pylon
    const rubyNode = new THREE.Mesh(rubyNodeGeo, rubyGemMat);
    rubyNode.position.set(cos * 1.48, 4.68, sin * 1.48);
    trophyGroup.add(rubyNode);
  }

  // Open Floating Crown Halo Collar uniting the 4 Pylons
  const crownCollar = new THREE.Mesh(new THREE.TorusGeometry(1.48, 0.065, 16, 48), titaniumMat);
  crownCollar.rotation.x = Math.PI / 2;
  crownCollar.position.y = 4.62;
  trophyGroup.add(crownCollar);

  // Subtle Lower Reactor Chamber Disc (reflects plasma upward without blocking silhouette)
  const emitterDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.45, 0.16, 32), obsidianMat);
  emitterDisc.position.y = 2.74;
  trophyGroup.add(emitterDisc);

  const emitterGlow = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.03, 12, 36), plasmaCrimsonMat);
  emitterGlow.rotation.x = Math.PI / 2;
  emitterGlow.position.y = 2.83;
  trophyGroup.add(emitterGlow);

  // Front Boss Emblem Badge ("2048")
  const bossBadge = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.46, 0.06),
    new THREE.MeshPhysicalMaterial({ map: boss2048Tex, roughness: 0.15, metalness: 0.65, clearcoat: 1.0 })
  );
  bossBadge.position.set(0, 1.95, 0.48);
  trophyGroup.add(bossBadge);

  // --- Hovering Dark Singularity Core + Swirling Plasma Accretion Disk ---
  const voidGroup = new THREE.Group();
  voidGroup.position.y = 4.35;
  voidGroup.name = 'boss_void_group';

  const voidCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.58, 48, 48),
    new THREE.MeshPhysicalMaterial({
      color: 0x020205,
      roughness: 0.03,
      metalness: 0.98,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      emissive: 0x4c0519,
      emissiveIntensity: isUnlocked ? 0.85 : 0.25
    })
  );
  voidCore.name = 'boss_void_core';
  voidGroup.add(voidCore);

  // Einstein Lensing Photon Rim Halo
  const einsteinRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.61, 0.022, 14, 64),
    new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: isUnlocked ? 0.9 : 0.35,
      blending: THREE.AdditiveBlending
    })
  );
  voidGroup.add(einsteinRim);

  // Textured Spiral Plasma Accretion Ring
  const accretionTex = createAccretionTexture();
  const accretionDisk = new THREE.Mesh(
    new THREE.PlaneGeometry(2.65, 2.65),
    new THREE.MeshBasicMaterial({
      map: accretionTex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: isUnlocked ? 0.95 : 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  accretionDisk.rotation.x = Math.PI / 2.8;
  accretionDisk.name = 'boss_accretion_disk';
  voidGroup.add(accretionDisk);

  // Tilted Golden Finisher Hypercube Tesseract Cage around Singularity
  const voidBoxGeo = new THREE.BoxGeometry(1.38, 1.38, 1.38);
  const voidCageEdges = new THREE.EdgesGeometry(voidBoxGeo);
  voidBoxGeo.dispose();
  const voidCage = new THREE.LineSegments(
    voidCageEdges,
    new THREE.LineBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: isUnlocked ? 0.72 : 0.28 })
  );
  voidCage.rotation.set(0.45, 0.65, 0.2);
  voidCage.name = 'boss_void_cage';
  voidGroup.add(voidCage);

  // Orbiting Violet Gyro Ring
  const voidRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.56, 0.022, 14, 72),
    new THREE.MeshBasicMaterial({
      color: 0xa855f7,
      transparent: true,
      opacity: isUnlocked ? 0.85 : 0.32,
      blending: THREE.AdditiveBlending
    })
  );
  voidRing.rotation.x = -Math.PI / 3.4;
  voidRing.name = 'boss_void_ring';
  voidGroup.add(voidRing);

  const voidLight = new THREE.PointLight(0xff2d55, isUnlocked ? 2.6 : 0.85, 5.5);
  voidGroup.add(voidLight);

  trophyGroup.add(voidGroup);

  // Soft Circular Glowing Crimson Embers
  const emberCount = isUnlocked ? 80 : 28;
  const emberGeo = new THREE.BufferGeometry();
  const emberPositions = new Float32Array(emberCount * 3);
  for (let i = 0; i < emberCount; i++) {
    const r = 1.05 + Math.random() * 1.45;
    const theta = Math.random() * Math.PI * 2;
    const phi = (Math.random() - 0.5) * Math.PI;
    emberPositions[i * 3] = r * Math.cos(theta);
    emberPositions[i * 3 + 1] = 4.2 + r * Math.sin(phi);
    emberPositions[i * 3 + 2] = r * Math.sin(theta);
  }
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPositions, 3));

  const embers = new THREE.Points(
    emberGeo,
    new THREE.PointsMaterial({
      map: createSoftParticleTexture(),
      color: 0xff453a,
      size: 0.22,
      transparent: true,
      opacity: isUnlocked ? 0.9 : 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  embers.name = 'boss_embers';
  trophyGroup.add(embers);

  const sparkleSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: createSparkleTexture(),
      color: 0xffb3c1,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  sparkleSprite.scale.set(0.85, 0.85, 1);
  sparkleSprite.name = 'boss_sparkle_sprite';
  trophyGroup.add(sparkleSprite);

  trophyGroup.scale.set(0.57, 0.57, 0.57);
  trophyGroup.position.y = -1.42;

  return trophyGroup;
}


// =============================================================================
// 3. TILEPEDIA 3D EXHIBIT MESH (Interactive Museum Pedestal + Live 3D Block)
// =============================================================================
