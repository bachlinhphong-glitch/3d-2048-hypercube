import * as THREE from 'three';
import gsap from 'gsap';

import { BOSS_SHADERS } from './bossShaders.js';
import { fireEnergyBeam, _spawnShockwaveRing, _spawnDamagePopup, playBigBangExplosion } from './bossVfx.js';

export class Boss3DController {
  constructor(scene, camera = null) {
    this.scene = scene;
    this.camera = camera;
    this.currentPhase = 1;
    this.visible = false;
    this.speedMultiplier = 1.0;
    this.hpRatio = 1.0;

    // Root Group: Positioned above the board with generous headroom
    this.root = new THREE.Group();
    this.root.position.set(0, 4.35, -4.5);
    this.root.visible = false;
    this.scene.add(this.root);

    // Anim Group: Handles floating/bobbing independently from root hit recoil
    this.animGroup = new THREE.Group();
    this.root.add(this.animGroup);

    // Dynamic Point Light: Changes color & intensity per phase
    this.bossPointLight = new THREE.PointLight(0xff5500, 3.2, 14);
    this.bossPointLight.position.set(0, 0, 0.6);
    this.animGroup.add(this.bossPointLight);

    // Backdrop halo & 4 Phase groups (built lazily on demand when boss becomes visible)
    this.backdropHalo = null;
    this.phase1Group = new THREE.Group();
    this.phase2Group = new THREE.Group();
    this.phase3Group = new THREE.Group();
    this.phase4Group = new THREE.Group();
    this.fxGroup = new THREE.Group();

    this.animGroup.add(this.phase1Group);
    this.animGroup.add(this.phase2Group);
    this.animGroup.add(this.phase3Group);
    this.animGroup.add(this.phase4Group);
    this.animGroup.add(this.fxGroup);

    this._builtPhases = new Set();
    this._activeBeams = new Set();

    // Shared Shader Uniforms
    this.uniforms = {
      uTime: { value: 0 },
      uHitFlash: { value: 0 },
      uHpRatio: { value: 1.0 }
    };

    this._lastAspect = 0;
  }

  _ensurePhaseBuilt(phaseNum) {
    if (!this.backdropHalo) {
      this.backdropHalo = this._createBacklightHalo();
      this.animGroup.add(this.backdropHalo);
    }
    if (this._builtPhases.has(phaseNum)) return;
    this._builtPhases.add(phaseNum);
    if (phaseNum === 1) this._buildPhase1Planet();
    else if (phaseNum === 2) this._buildPhase2SolarSystem();
    else if (phaseNum === 3) this._buildPhase3Universe();
    else if (phaseNum === 4) this._buildPhase4Omniverse();
  }

  // ==========================================================================
  // 0. BACKLIGHT CONTRAST HALO (Vibrant on both Light & Dark themes)
  // ==========================================================================
  _createBacklightHalo() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(256, 256, 16, 256, 256, 256);
    grad.addColorStop(0.0, 'rgba(5, 7, 16, 0.96)');
    grad.addColorStop(0.38, 'rgba(8, 12, 28, 0.82)');
    grad.addColorStop(0.68, 'rgba(12, 18, 42, 0.38)');
    grad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(15.5, 15.5), mat);
    mesh.position.set(0, 0, -2.2);
    return mesh;
  }

  // ==========================================================================
  // 1. PHASE 1: PLANET TITAN (Lava Planet, Crust Armor, 3D Asteroids, 2 Moons)
  // ==========================================================================
  _buildPhase1Planet() {
    this._buildPhase1CoreAndCrust();
    this._buildPhase1Belt();
    this._buildPhase1Moons();
  }

  _buildPhase1CoreAndCrust() {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#0c0e14';
    ctx.fillRect(0, 0, 1024, 512);

    for (let i = 0; i < 3500; i++) {
      const shade = Math.floor(14 + Math.random() * 22);
      ctx.fillStyle = `rgb(${shade}, ${shade + 2}, ${shade + 6})`;
      ctx.fillRect(Math.random() * 1024, Math.random() * 512, 2 + Math.random() * 4, 2 + Math.random() * 4);
    }
    for (let i = 0; i < 110; i++) {
      ctx.strokeStyle = i % 4 === 0 ? '#ffb703' : (i % 2 === 0 ? '#fb5607' : '#ff0054');
      ctx.lineWidth = 2 + Math.random() * 5.5;
      ctx.shadowColor = '#ff5400';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      let x = Math.random() * 1024;
      let y = Math.random() * 512;
      ctx.moveTo(x, y);
      for (let s = 0; s < 7; s++) {
        x += (Math.random() - 0.5) * 120;
        y += (Math.random() - 0.5) * 80;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    const planetTex = new THREE.CanvasTexture(canvas);
    planetTex.colorSpace = THREE.SRGBColorSpace;
    this.p1Core = new THREE.Mesh(
      new THREE.SphereGeometry(1.35, 64, 64),
      new THREE.MeshStandardMaterial({
        map: planetTex, emissiveMap: planetTex, emissive: new THREE.Color(0xff3b00),
        emissiveIntensity: 1.35, roughness: 0.48, metalness: 0.38
      })
    );
    this.phase1Group.add(this.p1Core);

    const crustGeo = new THREE.IcosahedronGeometry(1.54, 1);
    this.p1CrustLines = new THREE.LineSegments(
      new THREE.EdgesGeometry(crustGeo),
      new THREE.LineBasicMaterial({ color: 0xff7b00, transparent: true, opacity: 0.85 })
    );
    this.p1CrustFaces = new THREE.Mesh(
      crustGeo,
      new THREE.MeshStandardMaterial({
        color: 0x141722, emissive: 0x3d0b04, roughness: 0.8, metalness: 0.2,
        transparent: true, opacity: 0.45, side: THREE.DoubleSide
      })
    );
    this.p1Crust = new THREE.Group();
    this.p1Crust.add(this.p1CrustLines, this.p1CrustFaces);
    this.phase1Group.add(this.p1Crust);
  }

  _buildPhase1Belt() {
    const asteroidCount = 150;
    this.p1AsteroidBelt = new THREE.InstancedMesh(
      new THREE.DodecahedronGeometry(0.08, 0),
      new THREE.MeshStandardMaterial({ color: 0x64748b, emissive: 0x2e0c06, roughness: 0.82, metalness: 0.25 }),
      asteroidCount
    );
    this.p1AsteroidBelt.frustumCulled = false;
    this.p1AsteroidData = [];
    this._dummyObj = new THREE.Object3D();

    for (let i = 0; i < asteroidCount; i++) {
      const angle = (i / asteroidCount) * Math.PI * 2 + Math.random() * 0.15;
      const radius = 2.05 + (Math.random() - 0.5) * 0.75;
      const yOffset = (Math.random() - 0.5) * 0.26;
      const scale = 0.45 + Math.random() * 1.35;
      const speed = 0.35 + Math.random() * 0.45;
      const spinX = (Math.random() - 0.5) * 2.0;
      const spinY = (Math.random() - 0.5) * 2.0;

      this.p1AsteroidData.push({ angle, radius, yOffset, scale, speed, spinX, spinY, curSpinX: 0, curSpinY: 0 });
      this._dummyObj.position.set(Math.cos(angle) * radius, yOffset, Math.sin(angle) * radius);
      this._dummyObj.scale.setScalar(scale);
      this._dummyObj.updateMatrix();
      this.p1AsteroidBelt.setMatrixAt(i, this._dummyObj.matrix);
    }
    this.p1AsteroidBelt.instanceMatrix.needsUpdate = true;

    this.p1BeltPivot = new THREE.Group();
    this.p1BeltPivot.rotation.set(0.38, 0, -0.28);
    this.p1BeltPivot.add(this.p1AsteroidBelt);
    this.phase1Group.add(this.p1BeltPivot);
  }

  _buildPhase1Moons() {
    this.p1Moons = [];
    const moonConfigs = [
      { a: 2.95, b: 2.35, r: 0.22, color: 0xf97316, tiltX: 0.52, tiltZ: 0.32, speed: 1.45 },
      { a: 3.55, b: 2.85, r: 0.17, color: 0x38bdf8, tiltX: -0.42, tiltZ: -0.48, speed: -1.05 }
    ];
    moonConfigs.forEach((cfg) => {
      const orbitGroup = new THREE.Group();
      orbitGroup.rotation.set(cfg.tiltX, 0, cfg.tiltZ);

      const pts = [];
      for (let i = 0; i <= 64; i++) {
        const theta = (i / 64) * Math.PI * 2;
        pts.push(new THREE.Vector3(Math.cos(theta) * cfg.a, 0, Math.sin(theta) * cfg.b));
      }
      orbitGroup.add(new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints(pts),
        new THREE.LineBasicMaterial({ color: cfg.color, transparent: true, opacity: 0.32 })
      ));

      const moonMesh = new THREE.Mesh(
        new THREE.SphereGeometry(cfg.r, 24, 24),
        new THREE.MeshStandardMaterial({ color: cfg.color, emissive: cfg.color, emissiveIntensity: 0.85, roughness: 0.35 })
      );
      orbitGroup.add(moonMesh);

      const trailPointsCount = 16;
      const trailPositions = new Float32Array(trailPointsCount * 3);
      const trailColors = new Float32Array(trailPointsCount * 3);
      const baseColor = new THREE.Color(cfg.color);
      for (let t = 0; t < trailPointsCount; t++) {
        const alpha = 1.0 - t / trailPointsCount;
        trailColors[t * 3] = baseColor.r * alpha;
        trailColors[t * 3 + 1] = baseColor.g * alpha;
        trailColors[t * 3 + 2] = baseColor.b * alpha;
      }
      const trailGeo = new THREE.BufferGeometry();
      trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
      trailGeo.setAttribute('color', new THREE.BufferAttribute(trailColors, 3));
      const trailLine = new THREE.Line(trailGeo, new THREE.LineBasicMaterial({
        vertexColors: true, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false
      }));
      orbitGroup.add(trailLine);

      this.phase1Group.add(orbitGroup);
      this.p1Moons.push({ mesh: moonMesh, trailLine, trailPositions, a: cfg.a, b: cfg.b, speed: cfg.speed });
    });
  }

  // ==========================================================================
  // 2. PHASE 2: SOLAR HELIOS (Thermonuclear Sun, Dyson Rings, 6 Kepler Planets)
  // ==========================================================================
  _buildPhase2SolarSystem() {
    this.p2Sun = new THREE.Mesh(
      new THREE.SphereGeometry(1.22, 64, 64),
      new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: BOSS_SHADERS.sunVert, fragmentShader: BOSS_SHADERS.sunFrag })
    );
    this.phase2Group.add(this.p2Sun);

    const dysonMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24, emissive: 0xf59e0b, emissiveIntensity: 0.85, metalness: 0.92, roughness: 0.18
    });
    this.p2Dyson1 = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.038, 16, 64), dysonMat);
    this.p2Dyson2 = new THREE.Mesh(new THREE.TorusGeometry(1.58, 0.032, 16, 64), dysonMat);
    this.p2Dyson1.rotation.x = Math.PI / 3;
    this.p2Dyson2.rotation.y = Math.PI / 4;
    this.phase2Group.add(this.p2Dyson1, this.p2Dyson2);

    this._buildPhase2Planets();
  }

  _buildPhase2Planets() {
    this.p2SystemTilt = new THREE.Group();
    this.p2SystemTilt.rotation.set(0.42, 0, -0.16);
    this.phase2Group.add(this.p2SystemTilt);

    const planetsDef = [
      { name: 'Mercury', a: 1.85, b: 1.70, r: 0.09, color: 0x94a3b8, speed: 2.35, phase: 0.2 },
      { name: 'Venus',   a: 2.25, b: 2.10, r: 0.13, color: 0xfde047, speed: 1.75, phase: 1.4 },
      { name: 'Earth',   a: 2.75, b: 2.55, r: 0.15, color: 0x0ea5e9, speed: 1.35, phase: 2.8, hasMoon: true },
      { name: 'Mars',    a: 3.20, b: 2.95, r: 0.12, color: 0xf97316, speed: 1.05, phase: 4.1 },
      { name: 'Jupiter', a: 3.78, b: 3.45, r: 0.28, color: 0xfb923c, speed: 0.72, phase: 0.9 },
      { name: 'Saturn',  a: 4.45, b: 4.05, r: 0.23, color: 0xfacc15, speed: 0.52, phase: 3.5, hasRing: true }
    ];

    this.p2Planets = [];
    planetsDef.forEach((p) => {
      const pts = [];
      for (let i = 0; i <= 72; i++) {
        const theta = (i / 72) * Math.PI * 2;
        pts.push(new THREE.Vector3(Math.cos(theta) * p.a, 0, Math.sin(theta) * p.b));
      }
      this.p2SystemTilt.add(new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints(pts),
        new THREE.LineBasicMaterial({ color: p.color, transparent: true, opacity: 0.32 })
      ));

      const pGroup = new THREE.Group();
      pGroup.add(new THREE.Mesh(
        new THREE.SphereGeometry(p.r, 28, 28),
        new THREE.MeshStandardMaterial({ color: p.color, emissive: p.color, emissiveIntensity: 0.52, roughness: 0.35, metalness: 0.25 })
      ));

      let subMoon = null;
      if (p.hasMoon) {
        subMoon = new THREE.Mesh(new THREE.SphereGeometry(0.045, 14, 14), new THREE.MeshBasicMaterial({ color: 0xf8fafc }));
        pGroup.add(subMoon);
      }
      if (p.hasRing) {
        const satRing = new THREE.Mesh(
          new THREE.RingGeometry(p.r * 1.35, p.r * 2.35, 36),
          new THREE.MeshBasicMaterial({ color: 0xfef08a, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
        );
        satRing.rotation.x = Math.PI * 0.38;
        pGroup.add(satRing);
      }

      this.p2SystemTilt.add(pGroup);
      this.p2Planets.push({ ...p, group: pGroup, subMoon });
    });
  }

  // ==========================================================================
  // 3. PHASE 3: COSMIC SINGULARITY (Gargantua Black Hole, Spiral Galaxy, Quasars)
  // ==========================================================================
  _buildPhase3Universe() {
    this.p3BlackHole = new THREE.Mesh(new THREE.SphereGeometry(0.98, 64, 64), new THREE.MeshBasicMaterial({ color: 0x000000 }));
    this.phase3Group.add(this.p3BlackHole);

    const photonMat = new THREE.ShaderMaterial({
      uniforms: this.uniforms, vertexShader: BOSS_SHADERS.photonVert, fragmentShader: BOSS_SHADERS.photonFrag,
      transparent: true, blending: THREE.AdditiveBlending, side: THREE.BackSide, depthWrite: false
    });
    this.phase3Group.add(new THREE.Mesh(new THREE.SphereGeometry(1.06, 64, 64), photonMat));

    const diskShaderMat = new THREE.ShaderMaterial({
      uniforms: this.uniforms, vertexShader: BOSS_SHADERS.diskVert, fragmentShader: BOSS_SHADERS.diskFrag,
      transparent: true, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false
    });
    const diskGeo = new THREE.RingGeometry(1.15, 3.25, 128, 16);
    this.p3DiskMain = new THREE.Mesh(diskGeo, diskShaderMat);
    this.p3DiskMain.rotation.x = Math.PI * 0.42;

    this.p3DiskLensed = new THREE.Mesh(diskGeo, diskShaderMat);
    this.p3DiskLensed.rotation.x = -Math.PI * 0.12;
    this.p3DiskLensed.position.set(0, 0.08, -0.15);
    this.p3DiskLensed.scale.set(0.88, 0.88, 0.88);
    this.phase3Group.add(this.p3DiskMain, this.p3DiskLensed);

    this._buildPhase3GalaxyAndJets();
  }

  _buildPhase3GalaxyAndJets() {
    const starCount = 3000;
    const galGeo = new THREE.BufferGeometry();
    const positions = new Float32Array(starCount * 3);
    const colors = new Float32Array(starCount * 3);
    const colorInside = new THREE.Color(0xffffff);
    const colorMid = new THREE.Color(0x38bdf8);
    const colorOutside = new THREE.Color(0xd946ef);

    for (let i = 0; i < starCount; i++) {
      const i3 = i * 3;
      const radius = 1.25 + Math.pow(Math.random(), 1.6) * 3.75;
      const spinAngle = radius * 2.5;
      const branchAngle = ((i % 3) / 3) * Math.PI * 2;
      const randX = Math.pow(Math.random(), 3) * (Math.random() < 0.5 ? 1 : -1) * 0.32;
      const randY = Math.pow(Math.random(), 3) * (Math.random() < 0.5 ? 1 : -1) * 0.24;
      const randZ = Math.pow(Math.random(), 3) * (Math.random() < 0.5 ? 1 : -1) * 0.32;
      positions[i3] = Math.cos(branchAngle + spinAngle) * radius + randX;
      positions[i3 + 1] = randY;
      positions[i3 + 2] = Math.sin(branchAngle + spinAngle) * radius + randZ;

      const t = (radius - 1.25) / 3.75;
      const mixedColor = colorInside.clone().lerp(colorMid, Math.min(1.0, t * 1.5));
      if (t > 0.45) mixedColor.lerp(colorOutside, (t - 0.45) * 1.8);
      colors[i3] = mixedColor.r; colors[i3 + 1] = mixedColor.g; colors[i3 + 2] = mixedColor.b;
    }

    galGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    galGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.p3Galaxy = new THREE.Points(galGeo, new THREE.PointsMaterial({
      size: 0.075, vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.95, depthWrite: false
    }));
    this.p3Galaxy.rotation.set(0.38, 0, -0.18);
    this.phase3Group.add(this.p3Galaxy);

    const jetShaderMat = new THREE.ShaderMaterial({
      vertexShader: BOSS_SHADERS.jetVert, fragmentShader: BOSS_SHADERS.jetFrag,
      transparent: true, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false
    });
    const jetGeo = new THREE.CylinderGeometry(0.08, 0.42, 3.8, 24, 8, true);
    this.p3JetNorth = new THREE.Mesh(jetGeo, jetShaderMat);
    this.p3JetNorth.position.y = 2.05;
    this.p3JetSouth = new THREE.Mesh(jetGeo, jetShaderMat);
    this.p3JetSouth.rotation.x = Math.PI;
    this.p3JetSouth.position.y = -2.05;

    this.p3JetsGroup = new THREE.Group();
    this.p3JetsGroup.rotation.z = -0.18;
    this.p3JetsGroup.add(this.p3JetNorth, this.p3JetSouth);
    this.phase3Group.add(this.p3JetsGroup);
  }

  // ==========================================================================
  // 3.5. PHASE 4: OMNIVERSE GOD (Quantum Tesseract, Merkaba Rings, God-Rays)
  // ==========================================================================
  _buildPhase4Omniverse() {
    this.p4InnerCore = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.85, 0),
      new THREE.ShaderMaterial({
        vertexShader: BOSS_SHADERS.omniVert, fragmentShader: BOSS_SHADERS.omniFrag,
        uniforms: this.uniforms, transparent: true, blending: THREE.AdditiveBlending
      })
    );
    this.phase4Group.add(this.p4InnerCore);

    const cageGeo = new THREE.IcosahedronGeometry(1.48, 1);
    this.p4CageWire = new THREE.LineSegments(
      new THREE.EdgesGeometry(cageGeo),
      new THREE.LineBasicMaterial({ color: 0xffd700, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending })
    );
    this.p4CageFaces = new THREE.Mesh(
      cageGeo,
      new THREE.MeshBasicMaterial({ color: 0x00f0ff, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false })
    );
    this.phase4Group.add(this.p4CageWire, this.p4CageFaces);

    this._buildPhase4RingsAndSatellites();
    this._buildPhase4BeamsAndCloud();
  }

  _buildPhase4RingsAndSatellites() {
    this.p4RingsGroup = new THREE.Group();
    const ringDefs = [
      { prop: 'p4Ring1', r: 1.88, color: 0xffd700, rot: [0, 0, 0] },
      { prop: 'p4Ring2', r: 2.22, color: 0x00f0ff, rot: [Math.PI / 2, 0, 0] },
      { prop: 'p4Ring3', r: 2.56, color: 0xff007f, rot: [0, Math.PI / 2, 0] }
    ];
    ringDefs.forEach((def) => {
      const mesh = new THREE.Mesh(
        new THREE.TorusGeometry(def.r, 0.038, 16, 64),
        new THREE.MeshBasicMaterial({ color: def.color, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending })
      );
      mesh.rotation.set(...def.rot);
      this[def.prop] = mesh;
      this.p4RingsGroup.add(mesh);
    });

    this.p4Satellites = [];
    const satGeo = new THREE.OctahedronGeometry(0.1, 0);
    const satMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending });
    for (let r = 0; r < 3; r++) {
      const radius = ringDefs[r].r;
      for (let s = 0; s < 4; s++) {
        const satMesh = new THREE.Mesh(satGeo, satMat);
        this.p4RingsGroup.add(satMesh);
        this.p4Satellites.push({
          mesh: satMesh, ringIdx: r, radius, angleOffset: (s * Math.PI) / 2,
          speed: (r === 0 ? 1.4 : (r === 1 ? -1.1 : 1.7)) * (0.8 + s * 0.05)
        });
      }
    }
    this.phase4Group.add(this.p4RingsGroup);
  }

  _buildPhase4BeamsAndCloud() {
    this.p4BeamsGroup = new THREE.Group();
    const beamGeo = new THREE.ConeGeometry(0.24, 3.8, 16, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false
    });
    const dirs = [
      { rot: [0, 0, -Math.PI / 2], pos: [2.0, 0, 0] },
      { rot: [0, 0, Math.PI / 2], pos: [-2.0, 0, 0] },
      { rot: [0, 0, 0], pos: [0, 2.0, 0] },
      { rot: [Math.PI, 0, 0], pos: [0, -2.0, 0] },
      { rot: [Math.PI / 2, 0, 0], pos: [0, 0, 2.0] },
      { rot: [-Math.PI / 2, 0, 0], pos: [0, 0, -2.0] }
    ];
    dirs.forEach((d) => {
      const b = new THREE.Mesh(beamGeo, beamMat);
      b.rotation.set(...d.rot);
      b.position.set(...d.pos);
      this.p4BeamsGroup.add(b);
    });
    this.phase4Group.add(this.p4BeamsGroup);

    const pCount = 2500;
    const pGeo = new THREE.BufferGeometry();
    const pPos = new Float32Array(pCount * 3);
    const pCols = new Float32Array(pCount * 3);
    const pColPalette = [0xffd700, 0x00f0ff, 0xff2a6d, 0xa855f7, 0xffffff].map((hex) => new THREE.Color(hex));
    for (let i = 0; i < pCount; i++) {
      const u = Math.random() * Math.PI * 2;
      const v = Math.random() * Math.PI * 2;
      const R = 2.0 + Math.random() * 0.8;
      const r = 0.5 + Math.random() * 0.6;
      pPos[i * 3] = (R + r * Math.cos(v)) * Math.cos(u);
      pPos[i * 3 + 1] = r * Math.sin(v);
      pPos[i * 3 + 2] = (R + r * Math.cos(v)) * Math.sin(u);
      const c = pColPalette[i % pColPalette.length];
      pCols[i * 3] = c.r; pCols[i * 3 + 1] = c.g; pCols[i * 3 + 2] = c.b;
    }
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    pGeo.setAttribute('color', new THREE.BufferAttribute(pCols, 3));
    this.p4ParticleCloud = new THREE.Points(pGeo, new THREE.PointsMaterial({
      size: 0.08, vertexColors: true, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false
    }));
    this.phase4Group.add(this.p4ParticleCloud);
  }

  // ==========================================================================
  // 4. PHASE MORPHING & TRANSITION ANIMATIONS
  // ==========================================================================
  setVisible(vis) {
    this.visible = vis;
    if (vis) {
      this._ensurePhaseBuilt(this.currentPhase || 1);
    }
    this.root.visible = vis;
    document.body.classList.toggle('in-boss-mode', vis);
  }

  setHpRatio(ratio) {
    this.hpRatio = Math.max(0, Math.min(1.0, ratio));
    this.uniforms.uHpRatio.value = this.hpRatio;

    // Phase 1: Tectonic crust physically expands and cracks wider as HP drops!
    if (this.currentPhase === 1 && this.p1Crust) {
      const expansion = 1.0 + (1.0 - this.hpRatio) * 0.32;
      gsap.killTweensOf(this.p1Crust.scale);
      gsap.to(this.p1Crust.scale, {
        x: expansion,
        y: expansion,
        z: expansion,
        duration: 0.35,
        ease: 'power2.out'
      });
    }
  }

  setPhase(phaseNum, animateTransition = true) {
    this.currentPhase = phaseNum;
    if (this.visible) {
      this._ensurePhaseBuilt(phaseNum);
    }

    // Update dynamic point light color per phase
    const lightColors = { 1: 0xff5500, 2: 0xffaa22, 3: 0x00f0ff, 4: 0xff00ff };
    if (this.bossPointLight) {
      this.bossPointLight.color.setHex(lightColors[phaseNum] || 0xff5500);
      this.bossPointLight.intensity = phaseNum === 4 ? 4.5 : 3.2;
    }

    const groups = [null, this.phase1Group, this.phase2Group, this.phase3Group, this.phase4Group];
    const targetGroup = groups[phaseNum];
    if (!targetGroup) return;

    // Safety: Kill previous tweens on all groups & Phase 2 planets to avoid overlap bugs
    gsap.killTweensOf(this.phase1Group.scale);
    gsap.killTweensOf(this.phase2Group.scale);
    gsap.killTweensOf(this.phase3Group.scale);
    gsap.killTweensOf(this.phase4Group.scale);
    if (this.p2Planets) {
      this.p2Planets.forEach((p) => {
        gsap.killTweensOf(p.group.scale);
        gsap.killTweensOf(p.group.position);
      });
    }

    if (!animateTransition) {
      this.phase1Group.visible = phaseNum === 1;
      this.phase2Group.visible = phaseNum === 2;
      this.phase3Group.visible = phaseNum === 3;
      this.phase4Group.visible = phaseNum === 4;
      this.phase1Group.scale.set(1, 1, 1);
      this.phase2Group.scale.set(1, 1, 1);
      this.phase3Group.scale.set(1, 1, 1);
      this.phase4Group.scale.set(1, 1, 1);
      if (this.p2Planets) {
        this.p2Planets.forEach((p) => p.group.scale.set(1, 1, 1));
      }
      return;
    }

    // Shockwave Ring on morphing
    const ringColor = phaseNum === 2 ? 0xfbbf24 : (phaseNum === 3 ? 0xa855f7 : (phaseNum === 4 ? 0x00f0ff : 0xff5500));
    this._spawnShockwaveRing(ringColor, 0.9);

    // Phase 2 Transition: If moving to Phase 3, planets spiral into the center first!
    if (phaseNum === 3 && this.phase2Group.visible && this.p2Planets) {
      this.p2Planets.forEach(p => {
        gsap.to(p.group.scale, { x: 0.01, y: 0.01, z: 0.01, duration: 0.32, ease: 'power3.in' });
        gsap.to(p.group.position, { x: 0, y: 0, z: 0, duration: 0.32, ease: 'power3.in' });
      });
    }

    // Shrink out old groups
    [this.phase1Group, this.phase2Group, this.phase3Group, this.phase4Group].forEach((g, idx) => {
      if (idx + 1 !== phaseNum && g.visible) {
        gsap.to(g.scale, {
          x: 0.01, y: 0.01, z: 0.01,
          duration: 0.35,
          ease: 'back.in(2)',
          onComplete: () => {
            g.visible = false;
            if (idx + 1 === 2 && this.p2Planets) {
              this.p2Planets.forEach(p => {
                gsap.killTweensOf(p.group.scale);
                gsap.killTweensOf(p.group.position);
                p.group.scale.set(1, 1, 1);
              });
            }
          }
        });
      }
    });

    // Expand in target group
    targetGroup.visible = true;
    targetGroup.scale.set(0.01, 0.01, 0.01);
    gsap.to(targetGroup.scale, {
      x: 1, y: 1, z: 1,
      duration: 0.75,
      delay: 0.22,
      ease: 'elastic.out(1, 0.55)'
    });
  }

  cyclePhaseForTest() {
    this.setVisible(true);
    if (this.currentPhase === 1) {
      this.setPhase(2, true);
    } else if (this.currentPhase === 2) {
      this.setPhase(3, true);
    } else if (this.currentPhase === 3) {
      this.setPhase(4, true);
    } else if (this.currentPhase === 4) {
      this.playBigBangExplosion(() => {
        this.setPhase(1, true);
      });
      return 5;
    } else {
      this.setPhase(1, true);
    }
    return this.currentPhase;
  }

  // ==========================================================================
  // 5. HIT REACTIONS, ENERGY BEAMS & BIG BANG SUPERNOVA
  // ==========================================================================
  fireEnergyBeam(fromWorldPos, damageValue = 256) { return fireEnergyBeam.call(this, fromWorldPos, damageValue); }
  _spawnShockwaveRing(colorHex = 0x00f0ff, duration = 0.75) { return _spawnShockwaveRing.call(this, colorHex, duration); }
  _spawnDamagePopup(damageValue) { return _spawnDamagePopup.call(this, damageValue); }
  playBigBangExplosion(onComplete = null) { return playBigBangExplosion.call(this, onComplete); }

  _updatePhase1(effDt, t) {
    if (this.p1Core) this.p1Core.rotation.y += effDt * 0.45;
    if (this.p1Crust) {
      this.p1Crust.rotation.y -= effDt * 0.65;
      this.p1Crust.rotation.x += effDt * 0.25;
    }
    if (this.p1BeltPivot) this.p1BeltPivot.rotation.y += effDt * 0.28;

    if (this.p1AsteroidBelt && this.p1AsteroidData) {
      for (let i = 0; i < this.p1AsteroidData.length; i++) {
        const d = this.p1AsteroidData[i];
        d.angle += d.speed * effDt;
        d.curSpinX += d.spinX * effDt;
        d.curSpinY += d.spinY * effDt;
        this._dummyObj.position.set(
          Math.cos(d.angle) * d.radius,
          d.yOffset + Math.sin(d.angle * 2.5) * 0.05,
          Math.sin(d.angle) * d.radius
        );
        this._dummyObj.rotation.set(d.curSpinX, d.curSpinY, 0);
        this._dummyObj.scale.setScalar(d.scale);
        this._dummyObj.updateMatrix();
        this.p1AsteroidBelt.setMatrixAt(i, this._dummyObj.matrix);
      }
      this.p1AsteroidBelt.instanceMatrix.needsUpdate = true;
    }

    if (this.p1Moons) {
      this.p1Moons.forEach((m) => {
        const angle = t * m.speed;
        const mx = Math.cos(angle) * m.a;
        const mz = Math.sin(angle) * m.b;
        m.mesh.position.set(mx, 0, mz);
        m.trailPositions.copyWithin(3, 0, 45);
        m.trailPositions[0] = mx;
        m.trailPositions[1] = 0;
        m.trailPositions[2] = mz;
        m.trailLine.geometry.attributes.position.needsUpdate = true;
      });
    }
  }

  _updatePhase2(effDt, t) {
    if (this.p2Dyson1) {
      this.p2Dyson1.rotation.z += effDt * 0.85;
      this.p2Dyson1.rotation.y += effDt * 0.52;
    }
    if (this.p2Dyson2) {
      this.p2Dyson2.rotation.x -= effDt * 0.72;
      this.p2Dyson2.rotation.z += effDt * 0.45;
    }
    this.p2Planets?.forEach((p) => {
      const angle = t * p.speed + p.phase;
      p.group.position.set(Math.cos(angle) * p.a, 0, Math.sin(angle) * p.b);
      p.group.rotation.y += effDt * 1.6;
      if (p.subMoon) {
        const ma = t * 4.5;
        p.subMoon.position.set(Math.cos(ma) * 0.28, 0.04, Math.sin(ma) * 0.28);
      }
    });
  }

  _updatePhase4(effDt, t) {
    if (this.p4InnerCore) {
      this.p4InnerCore.rotation.x += effDt * 1.6;
      this.p4InnerCore.rotation.y += effDt * 2.4;
    }
    if (this.p4CageWire) {
      this.p4CageWire.rotation.x -= effDt * 0.85;
      this.p4CageWire.rotation.z += effDt * 0.65;
    }
    if (this.p4CageFaces && this.p4CageWire) {
      this.p4CageFaces.rotation.x = this.p4CageWire.rotation.x;
      this.p4CageFaces.rotation.z = this.p4CageWire.rotation.z;
    }
    if (this.p4Ring1) this.p4Ring1.rotation.z += effDt * 1.35;
    if (this.p4Ring2) this.p4Ring2.rotation.y -= effDt * 1.15;
    if (this.p4Ring3) this.p4Ring3.rotation.x += effDt * 0.95;

    this.p4Satellites?.forEach((s) => {
      const a = t * s.speed + s.angleOffset;
      if (s.ringIdx === 0) s.mesh.position.set(Math.cos(a) * s.radius, Math.sin(a) * s.radius, 0);
      else if (s.ringIdx === 1) s.mesh.position.set(Math.cos(a) * s.radius, 0, Math.sin(a) * s.radius);
      else s.mesh.position.set(0, Math.cos(a) * s.radius, Math.sin(a) * s.radius);
      s.mesh.rotation.x += effDt * 2.5;
      s.mesh.rotation.y += effDt * 2.5;
    });

    if (this.p4BeamsGroup) {
      this.p4BeamsGroup.rotation.y += effDt * 0.45;
      this.p4BeamsGroup.rotation.x = Math.sin(t * 1.2) * 0.15;
    }
    if (this.p4ParticleCloud) {
      this.p4ParticleCloud.rotation.y += effDt * 0.35;
      this.p4ParticleCloud.rotation.z = Math.sin(t * 0.8) * 0.2;
    }
  }

  update(dt) {
    const effDt = dt * this.speedMultiplier;
    this.uniforms.uTime.value += effDt;
    const t = this.uniforms.uTime.value;

    if (this.camera && this.camera.aspect && this._lastAspect !== this.camera.aspect) {
      this._lastAspect = this.camera.aspect;
      this.root.scale.setScalar(Math.min(1.0, this.camera.aspect / 1.15));
    }
    if (this.camera && this.backdropHalo) this.backdropHalo.quaternion.copy(this.camera.quaternion);
    this.animGroup.position.y = Math.sin(t * 1.8) * 0.12;

    if (this.currentPhase === 1) {
      this._updatePhase1(effDt, t);
    } else if (this.currentPhase === 2) {
      this._updatePhase2(effDt, t);
    } else if (this.currentPhase === 3) {
      if (this.p3Galaxy) this.p3Galaxy.rotation.y += effDt * 0.55;
      if (this.p3DiskMain) this.p3DiskMain.rotation.z -= effDt * 1.25;
      if (this.p3DiskLensed) this.p3DiskLensed.rotation.z += effDt * 0.95;
    } else if (this.currentPhase === 4) {
      this._updatePhase4(effDt, t);
    }
  }

  dispose() {
    gsap.killTweensOf(this);
    gsap.killTweensOf(this.uniforms?.uHitFlash);
    gsap.killTweensOf(this.root?.position);
    gsap.killTweensOf(this.phase1Group?.scale);
    gsap.killTweensOf(this.phase2Group?.scale);
    gsap.killTweensOf(this.phase3Group?.scale);
    gsap.killTweensOf(this.phase4Group?.scale);
    if (this.p1Crust) gsap.killTweensOf(this.p1Crust.scale);
    if (this.p2Planets) {
      this.p2Planets.forEach((p) => {
        gsap.killTweensOf(p.group.scale);
        gsap.killTweensOf(p.group.position);
      });
    }
    this._activeBeams.forEach((beam) => {
      gsap.killTweensOf(beam.scale);
      gsap.killTweensOf(beam.material);
      this.scene.remove(beam);
      beam.geometry?.dispose?.();
      beam.material?.dispose?.();
    });
    this._activeBeams.clear();

    const disposedTex = new Set();
    const disposeMat = (m) => {
      if (!m) return;
      gsap.killTweensOf(m);
      if (m.map && !disposedTex.has(m.map)) {
        disposedTex.add(m.map);
        m.map.dispose();
      }
      if (m.emissiveMap && !disposedTex.has(m.emissiveMap)) {
        disposedTex.add(m.emissiveMap);
        m.emissiveMap.dispose();
      }
      m.dispose?.();
    };

    this.root.traverse((obj) => {
      gsap.killTweensOf(obj.scale);
      gsap.killTweensOf(obj.position);
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach(disposeMat);
        else disposeMat(obj.material);
      }
    });
    this.scene.remove(this.root);
  }
}
