import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { t } from './i18n.js';
import { createStudioEnvMap, createSoftParticleTexture, createSparkleTexture, createGodRayTexture, createAccretionTexture, createMandalaTexture, createPlaqueTexture, create2048EmblemTexture } from './trophyTextures.js';

export function createChampionsTrophyMesh(isUnlocked = true) {
  const trophyGroup = new THREE.Group();
  trophyGroup.name = 'trophy_3d_c1_champions';

  const plaqueTex = createPlaqueTexture({
    title: isUnlocked
      ? (t('trophy_plaque_c1_title_unlocked') || '★ MASTER OF 2048 ★')
      : (t('trophy_plaque_c1_title_locked') || '🔒 CÚP BẬC THẦY 2048'),
    subtitle: isUnlocked
      ? (t('trophy_plaque_c1_sub_unlocked') || 'HOÀN THÀNH 7/7 THỬ THÁCH')
      : (t('trophy_plaque_c1_sub_locked') || 'HOÀN THÀNH 7 NHIỆM VỤ ĐỂ MỞ'),
    gradStops: isUnlocked ? ['#07122e', '#17316e', '#07122e'] : ['#0f172a', '#1e293b', '#0f172a'],
    borderColor: isUnlocked ? '#ffd700' : '#475569',
    innerBorderColor: isUnlocked ? '#e0f2fe' : '#334155',
    titleColor: isUnlocked ? '#ffffff' : '#94a3b8',
    titleGlow: isUnlocked ? '#38bdf8' : '#000000',
    subColor: isUnlocked ? '#fde047' : '#64748b'
  });

  const cubeTex = create2048EmblemTexture(true);

  const silverMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: isUnlocked ? 0.07 : 0.24,
    metalness: 0.94,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    reflectivity: 1.0,
    emissive: 0xdbeafe,
    emissiveIntensity: isUnlocked ? 0.22 : 0.08
  });

  const goldTrimMat = new THREE.MeshPhysicalMaterial({
    color: 0xffd700,
    roughness: isUnlocked ? 0.08 : 0.22,
    metalness: 0.96,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    reflectivity: 1.0,
    emissive: 0xb45309,
    emissiveIntensity: isUnlocked ? 0.34 : 0.12
  });

  const vermeilInnerMat = new THREE.MeshPhysicalMaterial({
    color: 0xfde047,
    roughness: 0.14,
    metalness: 0.92,
    clearcoat: 0.9,
    emissive: 0xd97706,
    emissiveIntensity: isUnlocked ? 0.45 : 0.16,
    side: THREE.BackSide
  });

  const obsidianMat = new THREE.MeshPhysicalMaterial({
    color: 0x070b16,
    roughness: 0.1,
    metalness: 0.55,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    emissive: 0x0f172a,
    emissiveIntensity: 0.18
  });

  const gemMat = new THREE.MeshPhysicalMaterial({
    color: 0x67e8f9,
    roughness: 0.02,
    metalness: 0.1,
    transmission: 0.78,
    thickness: 0.8,
    ior: 2.4,
    clearcoat: 1.0,
    emissive: 0x0284c7,
    emissiveIntensity: isUnlocked ? 1.15 : 0.35,
    transparent: true,
    opacity: 0.95
  });

  const sapphireMat = new THREE.MeshPhysicalMaterial({
    color: 0x2563eb,
    roughness: 0.04,
    metalness: 0.2,
    transmission: 0.65,
    ior: 1.77,
    clearcoat: 1.0,
    emissive: 0x1d4ed8,
    emissiveIntensity: isUnlocked ? 0.95 : 0.3,
    transparent: true
  });

  const plaqueMat = new THREE.MeshBasicMaterial({ map: plaqueTex, transparent: true });
  const crownCubeMat = new THREE.MeshPhysicalMaterial({
    map: cubeTex,
    roughness: 0.1,
    metalness: 0.62,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    emissive: 0xf59e0b,
    emissiveIntensity: isUnlocked ? 0.35 : 0.1
  });

  // --- Tiered Sculpted Obsidian Marble Plinth (LatheGeometry) ---
  const plinthPoints = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(2.02, 0.0),
    new THREE.Vector2(2.02, 0.18),
    new THREE.Vector2(1.86, 0.34),
    new THREE.Vector2(1.78, 0.44),
    new THREE.Vector2(1.66, 0.52),
    new THREE.Vector2(1.52, 0.96),
    new THREE.Vector2(1.36, 1.08),
    new THREE.Vector2(0.0, 1.08)
  ];
  const plinthGeo = new THREE.LatheGeometry(plinthPoints, 64);
  trophyGroup.add(new THREE.Mesh(plinthGeo, obsidianMat));

  // Bevelled 24K Gold Trim Moulding Rings
  const ringData = [
    [1.86, 0.045, 0.34],
    [1.66, 0.042, 0.52],
    [1.36, 0.055, 1.09]
  ];
  ringData.forEach(([r, tRadius, y]) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, tRadius, 16, 64), goldTrimMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = y;
    trophyGroup.add(ring);
  });

  // 4 Sculpted Golden Corner Anchor Brackets
  const footGeo = new RoundedBoxGeometry(0.28, 0.24, 0.36, 3, 0.06);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const foot = new THREE.Mesh(footGeo, goldTrimMat);
    foot.position.set(Math.cos(a) * 1.88, 0.13, Math.sin(a) * 1.88);
    foot.rotation.y = -a + Math.PI / 2;
    trophyGroup.add(foot);
  }

  // Front Curved Commemorative Plaque
  const plaqueGeo = new THREE.CylinderGeometry(1.56, 1.68, 0.44, 48, 1, true, -Math.PI * 0.3, Math.PI * 0.6);
  const plaqueMesh = new THREE.Mesh(plaqueGeo, plaqueMat);
  plaqueMesh.position.y = 0.76;
  plaqueMesh.rotation.y = Math.PI;
  trophyGroup.add(plaqueMesh);

  // Golden Celestial Floor Mandala
  const mandalaTex = createMandalaTexture('c1');
  const mandalaMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(5.1, 5.1),
    new THREE.MeshBasicMaterial({
      map: mandalaTex,
      transparent: true,
      opacity: isUnlocked ? 0.78 : 0.32,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  mandalaMesh.rotation.x = -Math.PI / 2;
  mandalaMesh.position.y = 0.02;
  mandalaMesh.name = 'trophy_mandala';
  trophyGroup.add(mandalaMesh);

  // --- Fluted Sanctuary Colonnade & Spinning Cyan Prism Gem ---
  const lowerCollarPts = [
    new THREE.Vector2(0.0, 1.08),
    new THREE.Vector2(1.06, 1.08),
    new THREE.Vector2(0.82, 1.28),
    new THREE.Vector2(0.62, 1.48),
    new THREE.Vector2(0.0, 1.48)
  ];
  trophyGroup.add(new THREE.Mesh(new THREE.LatheGeometry(lowerCollarPts, 48), silverMat));

  const gemMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.4, 0), gemMat);
  gemMesh.position.y = 1.98;
  gemMesh.name = 'trophy_gem';
  trophyGroup.add(gemMesh);

  const gemLight = new THREE.PointLight(0x38bdf8, isUnlocked ? 1.8 : 0.55, 3.8);
  gemLight.position.y = 1.98;
  trophyGroup.add(gemLight);

  const pillarGeo = new THREE.CylinderGeometry(0.045, 0.068, 0.94, 16);
  const nodeTopGeo = new THREE.SphereGeometry(0.072, 12, 12);
  const nodeBotGeo = new THREE.SphereGeometry(0.082, 12, 12);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const px = Math.cos(a) * 0.52;
    const pz = Math.sin(a) * 0.52;
    const pillar = new THREE.Mesh(pillarGeo, goldTrimMat);
    pillar.position.set(px, 1.95, pz);
    trophyGroup.add(pillar);

    const nodeTop = new THREE.Mesh(nodeTopGeo, goldTrimMat);
    nodeTop.position.set(px, 2.42, pz);
    trophyGroup.add(nodeTop);

    const nodeBot = new THREE.Mesh(nodeBotGeo, goldTrimMat);
    nodeBot.position.set(px, 1.50, pz);
    trophyGroup.add(nodeBot);
  }

  // --- Classical Sculpted S-Curve Chalice Bowl (LatheGeometry, Zero Seams!) ---
  const bowlOuterPts = [
    new THREE.Vector2(0.0, 2.42),
    new THREE.Vector2(0.66, 2.42),
    new THREE.Vector2(0.48, 2.66),
    new THREE.Vector2(0.56, 2.88),
    new THREE.Vector2(1.06, 3.18),
    new THREE.Vector2(1.30, 3.55),
    new THREE.Vector2(1.44, 4.02),
    new THREE.Vector2(1.56, 4.55),
    new THREE.Vector2(1.62, 4.66),
    new THREE.Vector2(1.54, 4.68)
  ];
  trophyGroup.add(new THREE.Mesh(new THREE.LatheGeometry(bowlOuterPts, 64), silverMat));

  // Inner 24K Vermeil Gold Lining
  const bowlInnerPts = [
    new THREE.Vector2(0.0, 3.22),
    new THREE.Vector2(0.88, 3.30),
    new THREE.Vector2(1.18, 3.62),
    new THREE.Vector2(1.36, 4.08),
    new THREE.Vector2(1.49, 4.65)
  ];
  trophyGroup.add(new THREE.Mesh(new THREE.LatheGeometry(bowlInnerPts, 64), vermeilInnerMat));

  // Gold Waist Ring & Beaded Crown Rim
  const waistRing = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.048, 16, 64), goldTrimMat);
  waistRing.rotation.x = Math.PI / 2;
  waistRing.position.y = 3.36;
  trophyGroup.add(waistRing);

  const bowlRim = new THREE.Mesh(new THREE.TorusGeometry(1.58, 0.095, 20, 64), goldTrimMat);
  bowlRim.rotation.x = Math.PI / 2;
  bowlRim.position.y = 4.66;
  trophyGroup.add(bowlRim);

  // Front Sculpted Golden Wreath & Medallion Badge on Chalice Belly
  const medallionGroup = new THREE.Group();
  medallionGroup.position.set(0, 3.92, 1.43);
  medallionGroup.rotation.x = -0.18;
  const medalRing = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.04, 14, 36), goldTrimMat);
  medallionGroup.add(medalRing);
  const medalDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.04, 32), new THREE.MeshPhysicalMaterial({
    map: cubeTex, roughness: 0.14, metalness: 0.4, clearcoat: 1.0
  }));
  medalDisc.rotation.x = Math.PI / 2;
  medallionGroup.add(medalDisc);
  trophyGroup.add(medallionGroup);

  // 8 Rim Jewel Studs (Sapphire + Diamond Pavé)
  const studGemGeo = new THREE.OctahedronGeometry(0.068, 0);
  const studBezelGeo = new THREE.CylinderGeometry(0.088, 0.072, 0.05, 16);
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const gem = new THREE.Mesh(studGemGeo, i % 2 === 0 ? gemMat : sapphireMat);
    gem.position.set(Math.cos(angle) * 1.58, 4.74, Math.sin(angle) * 1.58);
    trophyGroup.add(gem);

    const bezel = new THREE.Mesh(studBezelGeo, goldTrimMat);
    bezel.position.set(Math.cos(angle) * 1.58, 4.69, Math.sin(angle) * 1.58);
    trophyGroup.add(bezel);
  }

  // --- Graceful Sculpted "Tai Voi" Ribbon Handles with Scroll Finials ---
  const buildElegantHandle = (mirrorX) => {
    const s = mirrorX ? -1 : 1;
    const hGroup = new THREE.Group();
    const pts = [
      new THREE.Vector3(s * 1.18, 3.30, 0),
      new THREE.Vector3(s * 2.08, 3.46, 0),
      new THREE.Vector3(s * 2.52, 4.18, 0),
      new THREE.Vector3(s * 2.28, 4.88, 0),
      new THREE.Vector3(s * 1.62, 4.66, 0)
    ];
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 56, 0.092, 18, false), silverMat);
    hGroup.add(tube);

    // Lower golden attachment ferrule cuff
    const lowCollar = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.032, 12, 24), goldTrimMat);
    lowCollar.position.set(s * 1.24, 3.32, 0);
    lowCollar.rotation.y = Math.PI / 2;
    hGroup.add(lowCollar);

    // Sculpted Top Scroll Finial Curl + Diamond Crown Bead
    const scrollCurl = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.045, 14, 28, Math.PI * 1.35), goldTrimMat);
    scrollCurl.position.set(s * 2.18, 4.88, 0);
    if (mirrorX) scrollCurl.rotation.y = Math.PI;
    scrollCurl.rotation.z = 0.25;
    hGroup.add(scrollCurl);

    const finialGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), gemMat);
    finialGem.position.set(s * 2.28, 4.98, 0);
    hGroup.add(finialGem);

    return hGroup;
  };
  trophyGroup.add(buildElegantHandle(false));
  trophyGroup.add(buildElegantHandle(true));

  // --- Floating "2048" Hypercube Tesseract Crown ---
  const crownGroup = new THREE.Group();
  crownGroup.position.y = 5.22;
  crownGroup.name = 'trophy_crown_group';

  const crownCube = new THREE.Mesh(new RoundedBoxGeometry(0.76, 0.76, 0.76, 4, 0.08), crownCubeMat);
  crownCube.name = 'trophy_crown_cube';
  crownGroup.add(crownCube);

  // Nested 4D Tesseract Wireframe Cage + Golden Corner Nodes
  const cageSize = 0.96;
  const cageBoxGeo = new THREE.BoxGeometry(cageSize, cageSize, cageSize);
  const cageEdges = new THREE.EdgesGeometry(cageBoxGeo);
  cageBoxGeo.dispose();
  const cageLine = new THREE.LineSegments(cageEdges, new THREE.LineBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.9 }));
  crownGroup.add(cageLine);
  const half = cageSize / 2;
  const cornerGeo = new THREE.SphereGeometry(0.045, 10, 10);
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const corner = new THREE.Mesh(cornerGeo, goldTrimMat);
        corner.position.set(sx * half, sy * half, sz * half);
        crownGroup.add(corner);
      }
    }
  }

  // Radiant Crown Diadem Ring hovering above Cube
  const crownHalo = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.032, 12, 32), goldTrimMat);
  crownHalo.rotation.x = Math.PI / 2;
  crownHalo.position.y = 0.62;
  crownGroup.add(crownHalo);

  trophyGroup.add(crownGroup);

  const chaliceLight = new THREE.PointLight(0xffb703, isUnlocked ? 2.2 : 0.7, 5.0);
  chaliceLight.position.y = 4.25;
  trophyGroup.add(chaliceLight);

  // Subtle Wide Orbital Rings Framing Crown (Never clipping the bowl belly)
  const ring1 = new THREE.Mesh(
    new THREE.TorusGeometry(2.05, 0.018, 14, 80),
    new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: isUnlocked ? 0.78 : 0.3 })
  );
  ring1.rotation.x = Math.PI * 0.42;
  ring1.rotation.z = 0.25;
  ring1.position.y = 4.85;
  ring1.name = 'trophy_ring_1';
  trophyGroup.add(ring1);

  const ring2 = new THREE.Mesh(
    new THREE.TorusGeometry(2.22, 0.015, 14, 80),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: isUnlocked ? 0.68 : 0.25 })
  );
  ring2.rotation.x = -Math.PI * 0.42;
  ring2.rotation.z = -0.25;
  ring2.position.y = 4.85;
  ring2.name = 'trophy_ring_2';
  trophyGroup.add(ring2);

  // Soft Gradient Volumetric Beam (fades smoothly top & bottom)
  const godRayTex = createGodRayTexture();
  const godRay = new THREE.Mesh(
    new THREE.CylinderGeometry(1.1, 0.55, 3.4, 32, 1, true),
    new THREE.MeshBasicMaterial({
      map: godRayTex,
      color: 0xfde047,
      transparent: true,
      opacity: isUnlocked ? 0.22 : 0.08,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  godRay.position.y = 5.05;
  godRay.name = 'trophy_god_ray';
  trophyGroup.add(godRay);

  // Soft Circular Bokeh Stardust Motes
  const starCount = isUnlocked ? 90 : 30;
  const starGeo = new THREE.BufferGeometry();
  const starPositions = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const prog = i / starCount;
    const r = 1.45 + Math.random() * 1.45;
    const theta = prog * Math.PI * 9 + Math.random() * 0.5;
    starPositions[i * 3] = r * Math.cos(theta);
    starPositions[i * 3 + 1] = 1.4 + prog * 4.3 + (Math.random() - 0.5) * 0.35;
    starPositions[i * 3 + 2] = r * Math.sin(theta);
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));

  const softTex = createSoftParticleTexture();
  const stars = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({
      map: softTex,
      color: 0xfff3b0,
      size: 0.22,
      transparent: true,
      opacity: isUnlocked ? 0.85 : 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  stars.name = 'trophy_stars';
  trophyGroup.add(stars);

  const sparkleSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: createSparkleTexture(),
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  sparkleSprite.scale.set(0.85, 0.85, 1);
  sparkleSprite.name = 'trophy_sparkle_sprite';
  trophyGroup.add(sparkleSprite);

  trophyGroup.scale.set(0.57, 0.57, 0.57);
  trophyGroup.position.y = -1.42;

  return trophyGroup;
}


// =============================================================================
// 2. CORE CONQUEROR TROPHY (Titanium, Obsidian & Plasma Singularity Reliquary)
// =============================================================================
