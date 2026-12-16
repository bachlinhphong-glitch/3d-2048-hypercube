export const BOSS_SHADERS = {
  sunVert: `
    varying vec3 vNormal;
    varying vec3 vWorldPos;
    varying vec3 vViewPos;
    void main() {
      vNormal = normalize(normalMatrix * normal);
      vWorldPos = position;
      vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
      vViewPos = -mvPos.xyz;
      gl_Position = projectionMatrix * mvPos;
    }
  `,
  sunFrag: `
    uniform float uTime;
    uniform float uHitFlash;
    varying vec3 vNormal;
    varying vec3 vWorldPos;
    varying vec3 vViewPos;
    vec4 permute(vec4 x){return mod(((x*34.0)+1.0)*x, 289.0);}
    vec4 taylorInvSqrt(vec4 r){return 1.79284291400159 - 0.85373472095314 * r;}
    float snoise(vec3 v){
      const vec2 C = vec2(1.0/6.0, 1.0/3.0);
      const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
      vec3 i  = floor(v + dot(v, C.yyy));
      vec3 x0 = v - i + dot(i, C.xxx);
      vec3 g = step(x0.yzx, x0.xyz);
      vec3 l = 1.0 - g;
      vec3 i1 = min(g.xyz, l.zxy);
      vec3 i2 = max(g.xyz, l.zxy);
      vec3 x1 = x0 - i1 + 1.0 * C.xxx;
      vec3 x2 = x0 - i2 + 2.0 * C.xxx;
      vec3 x3 = x0 - 1.0 + 3.0 * C.xxx;
      i = mod(i, 289.0);
      vec4 p = permute(permute(permute(
                i.z + vec4(0.0, i1.z, i2.z, 1.0))
              + i.y + vec4(0.0, i1.y, i2.y, 1.0))
              + i.x + vec4(0.0, i1.x, i2.x, 1.0));
      float n_ = 0.142857142857;
      vec3 ns = n_ * D.wyz - D.xzx;
      vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
      vec4 x_ = floor(j * ns.z);
      vec4 y_ = floor(j - 7.0 * x_);
      vec4 x = x_ *ns.x + ns.yyyy;
      vec4 y = y_ *ns.x + ns.yyyy;
      vec4 h = 1.0 - abs(x) - abs(y);
      vec4 b0 = vec4(x.xy, y.xy);
      vec4 b1 = vec4(x.zw, y.zw);
      vec4 s0 = floor(b0)*2.0 + 1.0;
      vec4 s1 = floor(b1)*2.0 + 1.0;
      vec4 sh = -step(h, vec4(0.0));
      vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy;
      vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww;
      vec3 p0 = vec3(a0.xy, h.x);
      vec3 p1 = vec3(a0.zw, h.y);
      vec3 p2 = vec3(a1.xy, h.z);
      vec3 p3 = vec3(a1.zw, h.w);
      vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2, p2), dot(p3,p3)));
      p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
      vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
      m = m * m;
      return 42.0 * dot(m*m, vec4(dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3)));
    }
    void main() {
      vec3 p = vWorldPos * 2.3;
      float n1 = snoise(p + vec3(0.0, uTime * 0.45, uTime * 0.25));
      float n2 = snoise(p * 2.1 - vec3(uTime * 0.65, 0.0, uTime * 0.35));
      float n = (n1 * 0.65 + n2 * 0.35) * 0.5 + 0.5;
      vec3 col = mix(vec3(0.85, 0.12, 0.02), vec3(1.0, 0.76, 0.12), smoothstep(0.22, 0.65, n));
      col = mix(col, vec3(1.0, 0.98, 0.88), smoothstep(0.65, 0.94, n));
      float fresnel = pow(1.0 - abs(dot(vNormal, normalize(vViewPos))), 2.4);
      col += vec3(1.0, 0.62, 0.15) * fresnel * 1.8;
      col = mix(col, vec3(1.0), uHitFlash);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
  photonVert: `
    varying vec3 vNormal;
    varying vec3 vViewPos;
    void main() {
      vNormal = normalize(normalMatrix * normal);
      vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
      vViewPos = -mvPos.xyz;
      gl_Position = projectionMatrix * mvPos;
    }
  `,
  photonFrag: `
    uniform float uHitFlash;
    varying vec3 vNormal;
    varying vec3 vViewPos;
    void main() {
      float fresnel = pow(1.0 - abs(dot(vNormal, normalize(vViewPos))), 4.2);
      vec3 col = mix(vec3(0.18, 0.85, 1.0), vec3(0.95, 0.9, 1.0), fresnel);
      col = mix(col, vec3(1.0), uHitFlash);
      gl_FragColor = vec4(col, fresnel * 1.85);
    }
  `,
  diskVert: `
    varying vec2 vUv;
    varying vec3 vPos;
    void main() {
      vUv = uv;
      vPos = position;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  diskFrag: `
    uniform float uTime;
    uniform float uHitFlash;
    varying vec2 vUv;
    varying vec3 vPos;
    void main() {
      float r = length(vPos.xy);
      float normR = clamp((r - 1.15) / (3.25 - 1.15), 0.0, 1.0);
      float angle = atan(vPos.y, vPos.x);
      float doppler = 0.5 + 0.5 * cos(angle + 0.3);
      float spiral = sin(angle * 6.0 - normR * 20.0 + uTime * 4.5) * 0.5 + 0.5;
      float bands = sin(normR * 42.0 - uTime * 6.8) * 0.5 + 0.5;
      float intensity = mix(spiral, bands, 0.52);
      vec3 col = mix(vec3(1.0, 0.98, 0.86), vec3(1.0, 0.42, 0.08), smoothstep(0.0, 0.42, normR));
      col = mix(col, vec3(0.62, 0.14, 0.92), smoothstep(0.42, 1.0, normR));
      col *= (0.65 + 0.85 * intensity) * (0.8 + 0.6 * doppler);
      col = mix(col, vec3(1.0), uHitFlash);
      float alpha = sin(normR * 3.14159) * (0.65 + 0.45 * intensity);
      gl_FragColor = vec4(col, alpha);
    }
  `,
  jetVert: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  jetFrag: `
    varying vec2 vUv;
    void main() {
      float edgeFade = sin(vUv.y * 3.14159);
      vec3 jetColor = mix(vec3(0.22, 0.75, 1.0), vec3(0.9, 0.95, 1.0), vUv.y);
      gl_FragColor = vec4(jetColor, edgeFade * 0.48);
    }
  `,
  omniVert: `
    varying vec3 vNormal;
    varying vec3 vViewPosition;
    void main() {
      vNormal = normalize(normalMatrix * normal);
      vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
      vViewPosition = -mvPosition.xyz;
      gl_Position = projectionMatrix * mvPosition;
    }
  `,
  omniFrag: `
    uniform float uTime;
    uniform float uHitFlash;
    varying vec3 vNormal;
    varying vec3 vViewPosition;
    void main() {
      vec3 normal = normalize(vNormal);
      vec3 viewDir = normalize(vViewPosition);
      float fresnel = pow(1.0 - abs(dot(normal, viewDir)), 2.2);
      float t = uTime * 1.8;
      vec3 col = mix(vec3(1.0, 0.84, 0.0), vec3(0.0, 0.94, 1.0), sin(t + normal.x * 3.5) * 0.5 + 0.5);
      col = mix(col, vec3(1.0, 0.15, 0.55), cos(t * 1.2 + normal.y * 3.5) * 0.5 + 0.5);
      col = mix(col, vec3(0.68, 0.32, 0.98), sin(t * 1.5 + normal.z * 3.5) * 0.5 + 0.5);
      col += fresnel * vec3(1.0, 1.0, 1.0) * 1.35 + vec3(uHitFlash * 1.5);
      gl_FragColor = vec4(col, 0.95);
    }
  `
};

/**
 * 🌌 Boss3DController — 3-Phase High-Fidelity 3D Boss System
 *
 * PHASE 1: PLANET TITAN (500 HP) — Molten lava planet, floating tectonic crust armor,
 *           150-rock 3D asteroid belt, 2 elliptical orbiting moons with light trails.
 * PHASE 2: SOLAR HELIOS (1,500 HP) — Thermonuclear Sun with 3D-noise GLSL plasma shader,
 *           dual Dyson Sphere gimbal rings, 6 Keplerian orbiting planets (Earth+Moon, Saturn+Ring).
 * PHASE 3: COSMIC SINGULARITY (2,048 HP) — Gargantua Black Hole with absolute event horizon,
 *           sharp photon ring, warped gravitational lensing accretion disks, 3,000-star spiral
 *           galaxy particle cloud, and dual relativistic polar quasar jets.
 */
