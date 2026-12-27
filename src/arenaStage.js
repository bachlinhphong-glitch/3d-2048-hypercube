import * as THREE from 'three';

/**
 * Architectural 3D Arena Stage for zoom-out & 360° spatial depth.
 * - Radial-fade procedural horizon floor shader (zero hard cutoff edge).
 * - Dual slow-orbiting architectural halo rings + 8 instanced compass pylons.
 * - Midground 3D parallax depth dust (140 soft motes outside board footprint).
 * Total draw cost: 4 draws (5 when dust active), zero per-frame allocations.
 */

const STAGE_THEMES = Object.freeze({
  galaxy:        { grid: 0x38bdf8, accent: 0x818cf8, glow: 0x1d4ed8, opacity: 0.72, ringOp: 0.42, dust: 0x93c5fd, dustOp: 0.58 },
  sunset:        { grid: 0xf43f5e, accent: 0xf59e0b, glow: 0x9d174d, opacity: 0.68, ringOp: 0.46, dust: 0xfde047, dustOp: 0.55 },
  aurora:        { grid: 0x10b981, accent: 0x38bdf8, glow: 0x065f46, opacity: 0.72, ringOp: 0.44, dust: 0x6ee7b7, dustOp: 0.56 },
  neon:          { grid: 0x00f0ff, accent: 0xff007f, glow: 0x7928ca, opacity: 0.75, ringOp: 0.52, dust: 0x00f0ff, dustOp: 0.62 },
  telemetry:     { grid: 0x00f0ff, accent: 0x38bdf8, glow: 0x0369a1, opacity: 0.66, ringOp: 0.42, dust: 0x38bdf8, dustOp: 0.46 },
  studio:        { grid: 0x64748b, accent: 0x94a3b8, glow: 0x334155, opacity: 0.52, ringOp: 0.30, dust: 0xcbd5e1, dustOp: 0.32 },
  classic:       { grid: 0x38bdf8, accent: 0x6366f1, glow: 0x1e3a8a, opacity: 0.58, ringOp: 0.36, dust: 0x93c5fd, dustOp: 0.44 },
  gentle_light:  { grid: 0x9c8c7e, accent: 0x8a7968, glow: 0xc9bcae, opacity: 0.36, ringOp: 0.24, dust: 0xb5a698, dustOp: 0.00 },
  gentle_dark:   { grid: 0x5c534a, accent: 0xc28e5c, glow: 0x383028, opacity: 0.48, ringOp: 0.28, dust: 0xd6bfa6, dustOp: 0.28 },
  cat_moon:      { grid: 0x60a5fa, accent: 0xa78bfa, glow: 0x1e3a8a, opacity: 0.60, ringOp: 0.38, dust: 0xbfdbfe, dustOp: 0.48 },
  elmo_fire:     { grid: 0xf97316, accent: 0xef4444, glow: 0x991b1b, opacity: 0.66, ringOp: 0.45, dust: 0xfdba74, dustOp: 0.55 },
  patrick_space: { grid: 0x38bdf8, accent: 0x818cf8, glow: 0x1e293b, opacity: 0.60, ringOp: 0.38, dust: 0xbae6fd, dustOp: 0.48 },
  custom:        { grid: 0x64748b, accent: 0x38bdf8, glow: 0x1e293b, opacity: 0.42, ringOp: 0.28, dust: 0xe2e8f0, dustOp: 0.30 }
});

function createSoftMoteTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(16, 16, 1, 16, 16, 15);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.45, 'rgba(255,255,255,0.55)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 32, 32);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildFloorShaderMaterial(cfg) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uGridColor: { value: new THREE.Color(cfg.grid) },
      uAccentColor: { value: new THREE.Color(cfg.accent) },
      uGlowColor: { value: new THREE.Color(cfg.glow) },
      uOpacity: { value: cfg.opacity }
    },
    vertexShader: `
      varying vec2 vPos;
      void main() {
        vPos = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uGridColor;
      uniform vec3 uAccentColor;
      uniform vec3 uGlowColor;
      uniform float uOpacity;
      varying vec2 vPos;

      float ringLine(float r, float radius, float width) {
        return 1.0 - smoothstep(0.0, width, abs(r - radius));
      }

      void main() {
        float r = length(vPos);
        float outerFade = smoothstep(35.0, 9.5, r);
        if (outerFade <= 0.001) discard;

        // Subtle anti-aliased Cartesian grid matched to 1.8 board pitch
        vec2 g = abs(fract(vPos / 1.8 - 0.5) - 0.5) * 1.8;
        float gw = 0.026 + r * 0.0024;
        float gridLine = (1.0 - smoothstep(0.0, gw, min(g.x, g.y))) * smoothstep(4.2, 6.8, r);

        // Concentric horizon distance rings & soft cardinal axis ticks
        float rings = ringLine(r, 7.6, 0.055) * 0.85
                    + ringLine(r, 11.8, 0.055) * 0.65
                    + ringLine(r, 17.5, 0.070) * 0.45
                    + ringLine(r, 24.5, 0.085) * 0.28;
        float axisMask = (1.0 - smoothstep(0.0, 0.05 + r * 0.002, min(abs(vPos.x), abs(vPos.y))))
                       * smoothstep(5.4, 7.2, r) * smoothstep(25.0, 12.0, r);

        // Soft radial pedestal glow under the board
        float glow = exp(-r * 0.145) * 0.42;

        vec3 col = uGlowColor * glow
                 + uGridColor * (gridLine * 0.24 + axisMask * 0.30)
                 + uAccentColor * (rings * 0.52);
        float alpha = clamp((glow + gridLine * 0.24 + axisMask * 0.26 + rings * 0.48) * outerFade * uOpacity, 0.0, 0.92);
        if (alpha <= 0.002) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false
  });
}

function buildMidgroundDust(cfg) {
  const count = 140;
  const pos = new Float32Array(count * 3);
  let seed = 1337;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < count; i++) {
    const angle = rand() * Math.PI * 2;
    const radius = 8.2 + rand() * 17.5;
    pos[i * 3] = Math.cos(angle) * radius;
    pos[i * 3 + 1] = -0.4 + rand() * 9.5;
    pos[i * 3 + 2] = Math.sin(angle) * radius;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const tex = createSoftMoteTexture();
  const mat = new THREE.PointsMaterial({
    color: cfg.dust,
    map: tex,
    size: 0.26,
    transparent: true,
    opacity: cfg.dustOp,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const points = new THREE.Points(geo, mat);
  points.visible = cfg.dustOp > 0.01;
  return { points, tex };
}

export function createArenaStage(theme = 'galaxy') {
  const cfg = STAGE_THEMES[theme] || STAGE_THEMES.galaxy;
  const group = new THREE.Group();
  group.name = 'arena_stage';

  // 1. Radial-fade infinite architectural horizon floor
  const floorMat = buildFloorShaderMaterial(cfg);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(76, 76), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.66;
  group.add(floor);

  // 2. Dual ultra-thin floating orbital halo rings framing the board at mid-distance
  const innerRingMat = new THREE.MeshBasicMaterial({
    color: cfg.grid, transparent: true, opacity: cfg.ringOp, depthWrite: false
  });
  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(6.95, 0.024, 8, 96), innerRingMat);
  innerRing.rotation.x = Math.PI / 2;
  innerRing.position.y = -0.58;

  const outerRingMat = new THREE.MeshBasicMaterial({
    color: cfg.accent, transparent: true, opacity: cfg.ringOp * 0.78, depthWrite: false
  });
  const outerRing = new THREE.Mesh(new THREE.TorusGeometry(10.8, 0.022, 8, 96), outerRingMat);
  outerRing.rotation.x = Math.PI / 2;
  outerRing.position.y = -0.62;
  group.add(innerRing, outerRing);

  // 3. 8 Instanced diamond compass beacons around the outer orbital ring (1 draw call)
  const beaconMat = new THREE.MeshBasicMaterial({
    color: cfg.accent, transparent: true, opacity: Math.min(0.85, cfg.ringOp * 1.45), depthWrite: false
  });
  const beacons = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.11, 0), beaconMat, 8);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const isCardinal = i % 2 === 0;
    dummy.position.set(Math.cos(a) * 10.8, 0, Math.sin(a) * 10.8);
    dummy.scale.setScalar(isCardinal ? 1.25 : 0.72);
    dummy.updateMatrix();
    beacons.setMatrixAt(i, dummy.matrix);
  }
  beacons.position.y = -0.54;
  beacons.instanceMatrix.needsUpdate = true;
  group.add(beacons);

  // 4. Midground 3D depth parallax dust
  const { points: dust, tex: dustTex } = buildMidgroundDust(cfg);
  group.add(dust);

  return { group, floor, floorMat, innerRing, innerRingMat, outerRing, outerRingMat, beacons, beaconMat, dust, dustTex };
}

export function setArenaStageTheme(stage, themeName, mode = '4x4') {
  if (!stage) return;
  const cfg = STAGE_THEMES[themeName] || STAGE_THEMES.classic;
  const isCustomBg = themeName === 'custom';
  stage.floorMat.uniforms.uGridColor.value.setHex(cfg.grid);
  stage.floorMat.uniforms.uAccentColor.value.setHex(cfg.accent);
  stage.floorMat.uniforms.uGlowColor.value.setHex(cfg.glow);
  stage.floorMat.uniforms.uOpacity.value = isCustomBg ? 0.25 : cfg.opacity;

  stage.innerRingMat.color.setHex(cfg.grid);
  stage.innerRingMat.opacity = cfg.ringOp;
  stage.outerRingMat.color.setHex(cfg.accent);
  stage.outerRingMat.opacity = cfg.ringOp * 0.78;
  stage.beaconMat.color.setHex(cfg.accent);
  stage.beaconMat.opacity = Math.min(0.85, cfg.ringOp * 1.45);

  stage.dust.material.color.setHex(cfg.dust);
  stage.dust.material.opacity = cfg.dustOp;
  stage.dust.visible = cfg.dustOp > 0.01;

  // Lower stage slightly in 3x3x3 mode so it sits cleanly beneath the taller pedestal
  const floorY = mode === '3x3x3' ? -1.04 : -0.66;
  stage.floor.position.y = floorY;
  stage.innerRing.position.y = floorY + 0.08;
  stage.outerRing.position.y = floorY + 0.04;
  stage.beacons.position.y = floorY + 0.12;
}

export function updateArenaStage(stage, elapsedTime) {
  if (!stage) return;
  stage.beacons.rotation.y = elapsedTime * 0.045;
  stage.outerRing.rotation.z = -elapsedTime * 0.025;
  if (stage.dust.visible) {
    stage.dust.rotation.y = elapsedTime * 0.018;
  }
}

export function disposeArenaStage(stage) {
  if (!stage) return;
  stage.floor.geometry.dispose();
  stage.floorMat.dispose();
  stage.innerRing.geometry.dispose();
  stage.innerRingMat.dispose();
  stage.outerRing.geometry.dispose();
  stage.outerRingMat.dispose();
  stage.beacons.geometry.dispose();
  stage.beaconMat.dispose();
  stage.dust.geometry.dispose();
  stage.dust.material.dispose();
  stage.dustTex.dispose();
}
