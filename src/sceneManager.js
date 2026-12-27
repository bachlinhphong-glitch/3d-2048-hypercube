import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import gsap from 'gsap';
import { createArenaStage, setArenaStageTheme, updateArenaStage, disposeArenaStage } from './arenaStage.js';

export class SceneManager {
  constructor(container, initialTheme = 'galaxy', initialQuality = null) {
    this.container = container;
    this.mode = '4x4';
    this.theme = initialTheme || 'galaxy';
    this._appliedTheme = null;
    this.backgroundCache = new Map();
    this._lights = [];
    this._envMapTarget = null;
    this.isBossCamera = false;
    this.isCameraLocked = false;
    this._cachedIsMobilePortrait = this.isMobilePortrait();

    // Balanced isometric perspective (~46-48 deg tilt) ensuring 100% crystal-clear top face readability
    this.defaultCamPos4x4 = new THREE.Vector3(0, 11.6, 10.4);
    this.defaultTarget4x4 = new THREE.Vector3(0, 0.4, 0.1);

    this.defaultCamPos3x3 = new THREE.Vector3(6.0, 11.2, 11.0);
    this.defaultTarget3x3 = new THREE.Vector3(0, 1.8, 0.2);

    // Pre-allocated mobile & boss targets + zero-allocation scratch vector for render loop
    // Vertically elevated mobile framing: centers the 3D board between the 2-row top HUD and bottom spell bar
    this.defaultTargetMobile4x4 = new THREE.Vector3(0, -0.3, -0.4);
    this.defaultCamPosMobile4x4 = new THREE.Vector3(0, 12.2, 11.2);

    this.defaultTargetMobile3x3 = new THREE.Vector3(0, 1.2, -0.2);
    this.defaultCamPosMobile3x3 = new THREE.Vector3(5.4, 11.6, 12.0);
    this._bossTargetDesktop = new THREE.Vector3(0, 1.85, -1.2);
    this._bossTargetMobile = new THREE.Vector3(0, 2.2, -1.2);
    this.camImpulseOffset = new THREE.Vector3();

    this.initScene();
    this.initCamera();
    this.initRenderer();
    this.initEnvironmentMap();
    this.initLights();
    this.initThemeDecorations();
    this.setTheme(this.theme);
    this.initControls();
    let savedGraphics = initialQuality || 'medium';
    if (!initialQuality) {
      try { savedGraphics = localStorage.getItem('3d2048_graphics_quality') || 'medium'; } catch {}
    }
    this.setGraphicsQuality(savedGraphics);

    this._onResize = () => {
      if (this._resizeTimer) clearTimeout(this._resizeTimer);
      this.handleResize();
      this._resizeTimer = setTimeout(() => this.handleResize(), 120);
    };
    window.addEventListener('resize', this._onResize);
  }

  isMobilePortrait() {
    const width = (this.container && this.container.clientWidth) || window.innerWidth || 800;
    const height = (this.container && this.container.clientHeight) || window.innerHeight || 600;
    return (width / Math.max(1, height)) < 0.78;
  }

  getDefaultTarget() {
    const is3D = this.mode === '3x3x3';
    if (this._cachedIsMobilePortrait) {
      // Elevate the board on mobile portrait by targeting slightly in front (+Z),
      // creating generous ~100px clear margin above the bottom hint text and spell buttons.
      return is3D ? this.defaultTargetMobile3x3 : this.defaultTargetMobile4x4;
    }
    return is3D ? this.defaultTarget3x3 : this.defaultTarget4x4;
  }

  getDefaultCamPos(preset = 1) {
    const is3D = this.mode === '3x3x3';
    const mobile = this._cachedIsMobilePortrait;

    if (preset === 2 || preset === 'top') {
      return is3D 
        ? new THREE.Vector3(0, mobile ? 15.2 : 14.5, 0.65)
        : new THREE.Vector3(0, mobile ? 14.8 : 14.2, 0.65);
    } else if (preset === 3 || preset === 'side') {
      return is3D
        ? new THREE.Vector3(0, 4.0, mobile ? 13.5 : 12.5)
        : new THREE.Vector3(0, 2.5, mobile ? 11.5 : 10.5);
    } else {
      // 1. Natural Ergonomic 3D Isometric View (~35 deg tilt, zero steep top-down fatigue)
      if (mobile) {
        return is3D ? this.defaultCamPosMobile3x3.clone() : this.defaultCamPosMobile4x4.clone();
      }
      return is3D ? this.defaultCamPos3x3.clone() : this.defaultCamPos4x4.clone();
    }
  }

  initScene() {
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x0a0518, 0.015);
  }

  initCamera() {
    const width = (this.container && this.container.clientWidth) ? this.container.clientWidth : (window.innerWidth || 800);
    const height = (this.container && this.container.clientHeight) ? this.container.clientHeight : (window.innerHeight || 600);
    const aspect = width / Math.max(1, height);
    this.camera = new THREE.PerspectiveCamera(44, aspect, 0.1, 100);
    this.camera.position.copy(this.getDefaultCamPos(1));
    this.camera.lookAt(this.getDefaultTarget());
  }

  initRenderer() {
    let renderer = null;
    const highPerfOptions = {
      antialias: true, // Hardware MSAA for razor-sharp edges
      powerPreference: 'high-performance',
      stencil: false,
      depth: true,
      alpha: true,
      preserveDrawingBuffer: false,
      failIfMajorPerformanceCaveat: false,
      precision: 'highp'
    };

    try {
      renderer = new THREE.WebGLRenderer(highPerfOptions);
    } catch (e1) {
      console.warn('⚠️ WebGL high-performance context failed, attempting compatible fallback...', e1);
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: false,
          powerPreference: 'default',
          stencil: false,
          depth: true,
          alpha: true
        });
      } catch (e2) {
        console.error('❌ WebGL context completely unavailable:', e2);
        throw new Error('WebGL is not supported or hardware acceleration is disabled in this browser.');
      }
    }

    this.renderer = renderer;
    const width = (this.container && this.container.clientWidth) ? this.container.clientWidth : (window.innerWidth || 800);
    const height = (this.container && this.container.clientHeight) ? this.container.clientHeight : (window.innerHeight || 600);
    this.renderer.setSize(width, height);
    
    // Crisp Retina Display: Clamp DPR to 2.25 on high-DPI screens
    const maxDPR = 2.25;
    const dpr = Math.min(window.devicePixelRatio || 1, maxDPR);
    this.renderer.setPixelRatio(dpr);

    // Disable dynamic shadow maps for ultra-smooth 60+ FPS
    this.renderer.shadowMap.enabled = false;

    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;

    this.isContextLost = false;

    // WebGL Context Restoration for mobile OOM recovery & dual-GPU switching
    this._onContextLost = (e) => {
      e.preventDefault();
      console.warn('⚠️ WebGL Context Lost! Pausing rendering and preparing recovery...');
      this.isContextLost = true;
    };
    this._onContextRestored = () => {
      console.log('✅ WebGL Context Restored! Rebuilding 3D pipeline & textures...');
      this.isContextLost = false;
      this.backgroundCache.forEach(tex => tex?.dispose?.());
      this.backgroundCache.clear();
      this.initEnvironmentMap();
      this.initLights();
      this._appliedTheme = null;
      this.setTheme(this.theme);
      if (window.gameApp && typeof window.gameApp.handleContextRestored === 'function') {
        window.gameApp.handleContextRestored();
      }
    };
    this.renderer.domElement.addEventListener('webglcontextlost', this._onContextLost, false);
    this.renderer.domElement.addEventListener('webglcontextrestored', this._onContextRestored, false);

    if (this.container) {
      this.container.appendChild(this.renderer.domElement);
    }
  }

  getGPUInfo() {
    try {
      const gl = this.renderer.getContext();
      const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
      if (debugInfo) {
        const unmaskedRenderer = gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || '';
        let cleanName = unmaskedRenderer;
        if (/RTX\s*\d+/i.test(unmaskedRenderer)) {
          const match = unmaskedRenderer.match(/RTX\s*[0-9]+[A-Za-z\s]*/i);
          if (match) cleanName = 'NVIDIA ' + match[0].trim();
        } else if (/Iris/i.test(unmaskedRenderer)) {
          cleanName = 'Intel Iris Xe';
        } else if (/GeForce/i.test(unmaskedRenderer)) {
          const match = unmaskedRenderer.match(/GeForce\s*[^,\(\)]+/i);
          if (match) cleanName = match[0].trim();
        } else if (/Radeon/i.test(unmaskedRenderer)) {
          const match = unmaskedRenderer.match(/Radeon\s*[^,\(\)]+/i);
          if (match) cleanName = match[0].trim();
        } else {
          const match = unmaskedRenderer.match(/(?:NVIDIA|Intel|AMD|Apple)\s*[^,\(\)]+/i);
          if (match) cleanName = match[0].trim();
        }
        return {
          renderer: cleanName,
          full: unmaskedRenderer,
          vendor: gl.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL) || ''
        };
      }
    } catch (e) {
      console.warn('Could not query GPU info:', e);
    }
    return { renderer: 'Hardware WebGL', full: 'Generic WebGL', vendor: 'Generic' };
  }

  initEnvironmentMap() {
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    pmremGenerator.compileEquirectangularShader();

    // Create a 512x256 studio HDRI equirectangular canvas
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    // Smooth gradient background: deep navy ceiling down to dark reflective floor
    const skyGrad = ctx.createLinearGradient(0, 0, 0, 256);
    skyGrad.addColorStop(0, '#111827');
    skyGrad.addColorStop(0.35, '#1e293b');
    skyGrad.addColorStop(0.5, '#334155');
    skyGrad.addColorStop(0.65, '#0f172a');
    skyGrad.addColorStop(1, '#050811');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, 512, 256);

    // Main overhead studio softbox
    const softbox = ctx.createRadialGradient(256, 35, 5, 256, 35, 170);
    softbox.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
    softbox.addColorStop(0.25, 'rgba(235, 245, 255, 0.65)');
    softbox.addColorStop(0.65, 'rgba(180, 210, 255, 0.18)');
    softbox.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = softbox;
    ctx.fillRect(0, 0, 512, 170);

    // Warm specular key bounce (right side)
    const keyLight = ctx.createRadialGradient(420, 95, 10, 420, 95, 130);
    keyLight.addColorStop(0, 'rgba(255, 215, 160, 0.7)');
    keyLight.addColorStop(0.5, 'rgba(255, 190, 120, 0.2)');
    keyLight.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = keyLight;
    ctx.fillRect(260, 20, 250, 160);

    // Cyan rim bounce (left side)
    const rimLight = ctx.createRadialGradient(90, 95, 10, 90, 95, 130);
    rimLight.addColorStop(0, 'rgba(56, 189, 248, 0.7)');
    rimLight.addColorStop(0.5, 'rgba(14, 165, 233, 0.2)');
    rimLight.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = rimLight;
    ctx.fillRect(0, 20, 240, 160);

    if (this._envMapTarget) {
      this._envMapTarget.dispose();
      this._envMapTarget = null;
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    this._envMapTarget = pmremGenerator.fromEquirectangular(texture);
    const envMap = this._envMapTarget.texture;
    pmremGenerator.dispose();
    texture.dispose();

    this.scene.environment = envMap;
  }

  initLights() {
    for (let i = 0; i < this._lights.length; i++) {
      this.scene.remove(this._lights[i]);
      this._lights[i].dispose?.();
    }
    this._lights = [];

    // Ambient light with natural indigo sky tint
    this.ambientLight = new THREE.AmbientLight(0xdbeafe, 0.85);
    // Directional light without shadow overhead
    this.sunLight = new THREE.DirectionalLight(0xfff7ed, 1.6);
    this.sunLight.position.set(8.5, 18, 8.5);
    // Crisp rim backlight for dramatic edge bevel highlights
    this.rimLight = new THREE.DirectionalLight(0x38bdf8, 1.0);
    this.rimLight.position.set(-10, 14, -10);
    // Subtle warm ground fill
    this.fillLight = new THREE.DirectionalLight(0xfef08a, 0.4);
    this.fillLight.position.set(6, -4, -6);
    // Dynamic Colored PointLights for Hyper Neon / Sunset / Elmo themes (hidden when inactive so PBR shaders skip point-light math)
    this.pointLight1 = new THREE.PointLight(0xff007f, 0, 18);
    this.pointLight1.position.set(4, 6, 4);
    this.pointLight1.visible = false;
    this.pointLight2 = new THREE.PointLight(0x00f0ff, 0, 18);
    this.pointLight2.position.set(-4, 6, -4);
    this.pointLight2.visible = false;

    this._lights.push(this.ambientLight, this.sunLight, this.rimLight, this.fillLight, this.pointLight1, this.pointLight2);
    this._lights.forEach(light => this.scene.add(light));
  }

  initThemeDecorations() {
    // 1. Synthwave Neon Grid Floor
    this.neonGrid = new THREE.GridHelper(32, 32, 0xff007f, 0x7928ca);
    this.neonGrid.position.y = -0.52;
    this.neonGrid.visible = false;
    this.scene.add(this.neonGrid);

    // 2. 3D Celestial Starfield (450 multi-colored stars on a spherical shell)
    const starCount = 450;
    const starGeo = new THREE.BufferGeometry();
    const starPos = new Float32Array(starCount * 3);
    const starColors = new Float32Array(starCount * 3);
    const cWhite = new THREE.Color(0xffffff);
    const cBlue = new THREE.Color(0x93c5fd);
    const cPurple = new THREE.Color(0xd8b4fe);
    const cGold = new THREE.Color(0xfef08a);

    for (let i = 0; i < starCount; i++) {
      const u = Math.random();
      const v = Math.random();
      const theta = u * 2.0 * Math.PI;
      const phi = Math.acos(2.0 * v - 1.0);
      const r = 30 + Math.random() * 22;

      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      starPos[i * 3 + 2] = r * Math.cos(phi);

      const pick = Math.random();
      const col = pick < 0.45 ? cWhite : pick < 0.7 ? cBlue : pick < 0.88 ? cPurple : cGold;
      starColors[i * 3] = col.r;
      starColors[i * 3 + 1] = col.g;
      starColors[i * 3 + 2] = col.b;
    }
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));

    const starMat = new THREE.PointsMaterial({
      size: 0.22,
      vertexColors: true,
      transparent: true,
      opacity: 0.85
    });
    this.starfield = new THREE.Points(starGeo, starMat);
    this.starfield.visible = true;
    this.scene.add(this.starfield);

    // 3. Architectural Radial-Fade Horizon Stage + Midground Depth Dust
    this.arenaStage = createArenaStage(this.theme);
    this.scene.add(this.arenaStage.group);
  }

  getBackgroundTexture(themeName) {
    if (this.backgroundCache.has(themeName)) {
      return this.backgroundCache.get(themeName);
    }

    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    if (themeName === 'galaxy') {
      // Cosmic Deep Space with Purple & Cyan Nebula Clouds
      const grad = ctx.createRadialGradient(256, 256, 30, 256, 256, 360);
      grad.addColorStop(0, '#1b1035');
      grad.addColorStop(0.35, '#110b26');
      grad.addColorStop(0.68, '#08081a');
      grad.addColorStop(1, '#020108');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 512, 512);

      // Smooth radial nebula clouds (Zero harsh circular cuts)
      const neb1 = ctx.createRadialGradient(170, 190, 10, 170, 190, 180);
      neb1.addColorStop(0, 'rgba(139, 92, 246, 0.18)');
      neb1.addColorStop(0.5, 'rgba(139, 92, 246, 0.08)');
      neb1.addColorStop(1, 'rgba(139, 92, 246, 0)');
      ctx.fillStyle = neb1;
      ctx.fillRect(0, 0, 512, 512);

      const neb2 = ctx.createRadialGradient(350, 310, 10, 350, 310, 190);
      neb2.addColorStop(0, 'rgba(14, 165, 233, 0.15)');
      neb2.addColorStop(0.5, 'rgba(14, 165, 233, 0.06)');
      neb2.addColorStop(1, 'rgba(14, 165, 233, 0)');
      ctx.fillStyle = neb2;
      ctx.fillRect(0, 0, 512, 512);
    } else if (themeName === 'sunset') {
      // Synthwave Retro Sunset Horizon
      const grad = ctx.createLinearGradient(0, 0, 0, 512);
      grad.addColorStop(0, '#160424');
      grad.addColorStop(0.35, '#3b0a40');
      grad.addColorStop(0.65, '#7a1452');
      grad.addColorStop(0.84, '#cf430b');
      grad.addColorStop(1, '#f59f00');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 512, 512);

      // Distant Sunset Horizon Glow
      const hGlow = ctx.createRadialGradient(256, 440, 30, 256, 440, 280);
      hGlow.addColorStop(0, 'rgba(255, 235, 120, 0.5)');
      hGlow.addColorStop(0.35, 'rgba(255, 90, 95, 0.28)');
      hGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = hGlow;
      ctx.fillRect(0, 180, 512, 332);
    } else if (themeName === 'aurora') {
      // Polar Arctic Night with Emerald Aurora Borealis
      const grad = ctx.createLinearGradient(0, 0, 0, 512);
      grad.addColorStop(0, '#020a14');
      grad.addColorStop(0.38, '#031b24');
      grad.addColorStop(0.7, '#04382e');
      grad.addColorStop(1, '#021c15');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 512, 512);

      // Luminous Aurora Glow
      const aGrad = ctx.createRadialGradient(256, 190, 40, 256, 190, 300);
      aGrad.addColorStop(0, 'rgba(52, 211, 153, 0.38)');
      aGrad.addColorStop(0.4, 'rgba(6, 182, 212, 0.22)');
      aGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = aGrad;
      ctx.fillRect(0, 0, 512, 390);
    } else if (themeName === 'gentle_light' || themeName === 'zen_clay') {
      // Warm Scandinavian Minimalist Studio (Soft Cream / Oatmeal to Sand Vignette)
      const grad = ctx.createRadialGradient(256, 220, 30, 256, 220, 360);
      grad.addColorStop(0, '#faf8ef');
      grad.addColorStop(0.55, '#f4f0e6');
      grad.addColorStop(1, '#e8e2d5');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 512, 512);
    } else if (themeName === 'gentle_dark' || themeName === 'modern_slate') {
      // Warm Espresso & Roasted Charcoal Studio (Zero Cold Blue, Zero Eye Fatigue)
      const grad = ctx.createRadialGradient(256, 200, 30, 256, 200, 360);
      grad.addColorStop(0, '#1c1a17');
      grad.addColorStop(0.55, '#141311');
      grad.addColorStop(1, '#0c0b0a');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 512, 512);
    } else if (themeName === 'studio') {
      // Architectural Slate & Charcoal Studio Vignette
      const grad = ctx.createRadialGradient(256, 210, 30, 256, 210, 360);
      grad.addColorStop(0, '#263142');
      grad.addColorStop(0.55, '#171e28');
      grad.addColorStop(1, '#0e1218');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 512, 512);
    } else if (themeName === 'neon') {
      const grad = ctx.createRadialGradient(256, 256, 50, 256, 256, 360);
      grad.addColorStop(0, '#150624');
      grad.addColorStop(0.7, '#0a0312');
      grad.addColorStop(1, '#05010a');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 512, 512);
    } else if (themeName === 'telemetry') {
      ctx.fillStyle = '#050c12';
      ctx.fillRect(0, 0, 512, 512);
    } else {
      // Classic Dark Glass
      const grad = ctx.createRadialGradient(256, 256, 50, 256, 256, 360);
      grad.addColorStop(0, '#131b26');
      grad.addColorStop(0.7, '#0d1117');
      grad.addColorStop(1, '#070a0e');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 512, 512);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.backgroundCache.set(themeName, tex);
    return tex;
  }

  setTheme(themeName) {
    const normalized = themeName === 'zen_clay' ? 'gentle_light' : themeName === 'modern_slate' ? 'gentle_dark' : themeName;
    if (this._appliedTheme === normalized && normalized !== 'custom') return;
    this._appliedTheme = normalized;
    this.theme = normalized;

    const imageThemes = new Set(['cat_moon', 'elmo_fire', 'patrick_space']);
    let customBg = null;
    try {
      const rawCustom = localStorage.getItem('3d2048_custom_bg');
      if (rawCustom && /^data:image\/(?:png|jpe?g|webp|gif|avif|bmp);base64,[A-Za-z0-9+/=]+$/i.test(rawCustom.trim())) {
        customBg = rawCustom.trim();
      }
    } catch {}

    if (normalized === 'custom' && customBg) {
      this.scene.background = null;
      this.renderer.setClearColor(0x000000, 0);
      this.container.style.backgroundImage = `url("${customBg}")`;
      this.container.style.backgroundSize = 'cover';
      this.container.style.backgroundPosition = 'center';
      this.container.style.backgroundRepeat = 'no-repeat';
    } else if (imageThemes.has(normalized)) {
      this.scene.background = this.getBackgroundTexture('galaxy');
      this.renderer.setClearColor(0x060814, 1);
      this.container.style.backgroundColor = '#060814';
      this.container.style.backgroundImage = '';
    } else {
      this.container.style.backgroundImage = 'none';
      const clearMap = { gentle_light: ['#f4f0e6', 0xf4f0e6], gentle_dark: ['#141311', 0x141311] };
      const [cssBg, hexBg] = clearMap[normalized] || ['#060814', 0x060814];
      this.container.style.backgroundColor = cssBg;
      this.renderer.setClearColor(hexBg, 1);
      this.scene.background = this.getBackgroundTexture(normalized);
    }

    const THEME_LIGHTING = {
      custom:        { fog: 0x070914, amb: [0xffffff, 0.90], sun: [0xfff7ed, 1.60], rim: [0x38bdf8, 1.20], exp: 1.15 },
      cat_moon:      { fog: 0x060814, amb: [0x93c5fd, 0.90], sun: [0xfef08a, 1.70], rim: [0xa78bfa, 1.20], exp: 1.18 },
      elmo_fire:     { fog: 0x1f0604, amb: [0xff7675, 0.80], sun: [0xfb923c, 1.90], rim: [0xff3838, 1.50], p1: [0xff5722, 2.0], p2: [0xff9800, 1.6], exp: 1.25 },
      patrick_space: { fog: 0x050a14, amb: [0x94a3b8, 0.85], sun: [0xf8fafc, 1.65], rim: [0x38bdf8, 1.35], exp: 1.16 },
      galaxy:        { fog: 0x09081a, stars: true, amb: [0xc4b5fd, 0.95], sun: [0xfff7ed, 1.60], rim: [0x38bdf8, 1.20], exp: 1.18 },
      sunset:        { fog: 0x3b0a40, stars: true, grid: true, amb: [0xfde047, 0.75], sun: [0xfb923c, 1.80], rim: [0xf43f5e, 1.40], p1: [0xff5722, 1.6], p2: [0xff007f, 1.6], exp: 1.25 },
      aurora:        { fog: 0x031b24, stars: true, amb: [0x99f6e4, 0.85], sun: [0x67e8f9, 1.55], rim: [0x10b981, 1.35], exp: 1.15 },
      neon:          { fog: 0x0a0518, grid: true, amb: [0xdbeafe, 0.70], sun: [null, 1.20], rim: [0x00f0ff, null], p1: [0xff007f, 2.4], p2: [0x00f0ff, 2.4], exp: 1.25 },
      gentle_light:  { fog: 0xe8e2d5, amb: [0xfff8ed, 1.05], sun: [0xffffff, 1.15], rim: [0xf3e8dc, 0.35], exp: 1.00 },
      gentle_dark:   { fog: 0x0c0b0a, amb: [0xf3ece3, 0.95], sun: [0xfff4e6, 1.40], rim: [0x423c35, 0.60], exp: 1.15 },
      studio:        { fog: 0x171e28, amb: [0xffffff, 0.95], sun: [0xffffff, 1.50], rim: [0x94a3b8, 0.80], exp: 1.12 },
      telemetry:     { fog: 0x050c12, amb: [0x00f0ff, 0.65], sun: [null, 1.40], rim: [0x00f0ff, null], exp: 1.05 },
      classic:       { fog: 0x0d1117, amb: [0xdbeafe, 0.85], sun: [0xfff7ed, 1.60], rim: [0x38bdf8, 1.00], exp: 1.10 }
    };

    const p = THEME_LIGHTING[normalized] || THEME_LIGHTING.classic;
    this.scene.fog.color.set(p.fog);
    this.starfield.visible = Boolean(p.stars);
    this.neonGrid.visible = Boolean(p.grid);
    this.ambientLight.color.set(p.amb[0]);
    this.ambientLight.intensity = p.amb[1];
    if (p.sun[0] !== null) this.sunLight.color.set(p.sun[0]);
    this.sunLight.intensity = p.sun[1];
    if (p.rim[0] !== null) this.rimLight.color.set(p.rim[0]);
    if (p.rim[1] !== null) this.rimLight.intensity = p.rim[1];
    this.pointLight1.intensity = p.p1 ? p.p1[1] : 0;
    this.pointLight1.visible = this.pointLight1.intensity > 0;
    if (p.p1) this.pointLight1.color.set(p.p1[0]);
    this.pointLight2.intensity = p.p2 ? p.p2[1] : 0;
    this.pointLight2.visible = this.pointLight2.intensity > 0;
    if (p.p2) this.pointLight2.color.set(p.p2[0]);
    this.renderer.toneMappingExposure = p.exp;
    setArenaStageTheme(this.arenaStage, normalized, this.mode);
  }

  setMode(mode) {
    this.mode = mode;
    setArenaStageTheme(this.arenaStage, this.theme, mode);
    this.calibrateZoomBounds();
    this.updateTouchControls();
    this.resetCamera();
  }

  calibrateZoomBounds() {
    if (!this.controls) return;
    const is3D = this.mode === '3x3x3';
    this.controls.minDistance = is3D ? 10.5 : 10.2;
    this.controls.maxDistance = is3D ? 24.0 : 23.0;
  }

  _isControlsBlocked() {
    const app = window.gameApp;
    return this.isCameraLocked || Boolean(app && (app.isSwapMode || app.isDestroyMode));
  }

  setCameraLocked(locked) {
    this.isCameraLocked = Boolean(locked);
    if (this.controls) {
      this.controls.enabled = !this._isControlsBlocked();
      if (this.controls.enabled) {
        this.updateTouchControls();
      }
    }
  }

  updateTouchControls() {
    if (!this.controls) return;
    if (this._isControlsBlocked()) {
      this.controls.enabled = false;
      return;
    }
    // Both 4x4 and 3x3x3 modes: 2 fingers rotate view 360° around the board & pinch to zoom
    this.controls.touches = {
      ONE: null,
      TWO: THREE.TOUCH.DOLLY_ROTATE
    };
  }

  initControls() {
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.enablePan = false; // Keep camera strictly centered on board, zero drift into empty space
    this.controls.zoomSpeed = 0.55;

    const defTarget = this.getDefaultTarget();
    this.controls.target.copy(defTarget);
    this.controls.cursor.copy(defTarget);

    this.controls.minPolarAngle = Math.PI / 16;
    this.controls.maxPolarAngle = Math.PI / 2.05;
    this.calibrateZoomBounds();

    this.controls.mouseButtons = {
      LEFT: null,
      MIDDLE: THREE.MOUSE.DOLLY,
      RIGHT: THREE.MOUSE.ROTATE
    };

    this.updateTouchControls();
    this.controls.addEventListener('change', () => window.gameApp?.registerInteraction?.());

    // Smart Double-Tap to Reset View (ignores right-click, swap/destroy mode, and locked camera)
    let lastTapTime = 0;
    let lastTapX = 0;
    let lastTapY = 0;
    this._onCanvasDoubleTap = (e) => {
      if (this._isControlsBlocked() || e.button === 2) return;
      const now = performance.now();
      const dx = Math.abs(e.clientX - lastTapX);
      const dy = Math.abs(e.clientY - lastTapY);
      if (now - lastTapTime < 320 && dx < 20 && dy < 20) {
        this.snapCamera(this.isBossCamera ? 1 : 1);
        lastTapTime = 0;
      } else {
        lastTapTime = now;
        lastTapX = e.clientX;
        lastTapY = e.clientY;
      }
    };
    this.renderer.domElement.addEventListener('pointerup', this._onCanvasDoubleTap, { passive: true });

    // Prevent iOS Safari page-level pinch gestures so 3D zoom is seamless
    this._onGesturePrevent = (e) => {
      if (e.target && (e.target.closest('#canvas-container') || e.target.tagName === 'CANVAS')) {
        e.preventDefault();
      }
    };
    document.addEventListener('gesturestart', this._onGesturePrevent, { passive: false });
    document.addEventListener('gesturechange', this._onGesturePrevent, { passive: false });
  }

  resetCamera() {
    this.snapCamera(1);
  }

  toggleAutoRotate() {
    if (!this.controls || this._isControlsBlocked()) return false;
    this.controls.autoRotate = !this.controls.autoRotate;
    this.controls.autoRotateSpeed = 2.4;
    return this.controls.autoRotate;
  }

  _animateCameraTo(targetPos, targetLook, duration = 0.55, ease = 'power2.out') {
    gsap.killTweensOf(this.camera.position);
    gsap.killTweensOf(this.controls.target);

    if (this.controls) this.controls.enabled = false;

    gsap.to(this.camera.position, {
      x: targetPos.x,
      y: targetPos.y,
      z: targetPos.z,
      duration,
      ease,
      onUpdate: () => {
        this.camera.lookAt(targetLook);
      },
      onComplete: () => {
        if (this.controls) {
          this.controls.target.copy(targetLook);
          if (this.controls.cursor) this.controls.cursor.copy(targetLook);
          this.controls.enabled = !this._isControlsBlocked();
          this.controls.update();
        }
      }
    });

    gsap.to(this.controls.target, {
      x: targetLook.x,
      y: targetLook.y,
      z: targetLook.z,
      duration,
      ease
    });
  }

  snapCamera(preset = 1) {
    if (this.controls && this.controls.autoRotate) {
      this.controls.autoRotate = false;
    }
    const targetPos = this.getDefaultCamPos(preset);
    const targetLook = this.getDefaultTarget();
    this._animateCameraTo(targetPos, targetLook, 0.55, 'power2.out');
  }

  _getBossTarget() {
    return this._cachedIsMobilePortrait ? this._bossTargetMobile : this._bossTargetDesktop;
  }

  setBossCamera(active) {
    this.isBossCamera = active;
    const mobile = this._cachedIsMobilePortrait;
    const targetPos = active
      ? new THREE.Vector3(0, mobile ? 9.8 : 8.8, mobile ? 13.5 : 11.2)
      : this.getDefaultCamPos(1);

    const targetLook = active ? this._getBossTarget() : this.getDefaultTarget();
    this._animateCameraTo(targetPos, targetLook, 0.75, 'power2.inOut');
  }

  playEntranceCameraSwoop(duration = 0.88) {
    const targetPos = this.getDefaultCamPos(1);
    const targetLook = this.getDefaultTarget();

    // Start slightly higher and tilted (gentle descent - never throw into the void)
    this.camera.position.set(
      targetPos.x,
      targetPos.y + 1.2,
      targetPos.z + 1.5
    );
    this.camera.lookAt(targetLook);
    this.controls.target.copy(targetLook);
    if (this.controls.cursor) this.controls.cursor.copy(targetLook);

    this._animateCameraTo(targetPos, targetLook, duration, 'power2.out');
  }

  emitEntranceShockwave(colorHex = 0x00f0ff) {
    const ringGeo = new THREE.RingGeometry(0.54, 0.66, 48);
    const ringMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    const waveMesh = new THREE.Mesh(ringGeo, ringMat);
    waveMesh.rotation.x = -Math.PI / 2;
    waveMesh.position.set(0, 0.08, 0);
    this.scene.add(waveMesh);

    gsap.to(waveMesh.scale, {
      x: 18,
      y: 18,
      z: 18,
      duration: 0.92,
      ease: 'power2.out'
    });
    gsap.to(ringMat, {
      opacity: 0,
      duration: 0.92,
      ease: 'power2.in',
      onComplete: () => {
        ringGeo.dispose();
        ringMat.dispose();
        this.scene.remove(waveMesh);
      }
    });
  }

  _applyViewportAndDPR(levelOverride = null) {
    const width = Math.max(1, (this.container && this.container.clientWidth) || window.innerWidth || 1);
    const height = Math.max(1, (this.container && this.container.clientHeight) || window.innerHeight || 1);
    const aspect = width / height;
    this._cachedIsMobilePortrait = aspect < 0.78;
    this.camera.aspect = aspect;

    if (aspect < 0.65) {
      const baseFovRad = 42 * (Math.PI / 180);
      const targetVFOVDeg = 2 * Math.atan(Math.tan(baseFovRad / 2) / (aspect * 1.05)) * (180 / Math.PI);
      this.camera.fov = Math.min(68, Math.max(46, targetVFOVDeg));
    } else if (aspect < 1.0) {
      const baseFovRad = 42 * (Math.PI / 180);
      const targetVFOVDeg = 2 * Math.atan(Math.tan(baseFovRad / 2) / (aspect * 1.08)) * (180 / Math.PI);
      this.camera.fov = Math.min(58, Math.max(44, targetVFOVDeg));
    } else if (aspect < 1.35) {
      this.camera.fov = 48;
    } else {
      this.camera.fov = 42;
    }
    this.camera.updateProjectionMatrix();

    let level = levelOverride || this.graphicsQuality;
    if (!level) {
      try { level = localStorage.getItem('3d2048_graphics_quality') || 'medium'; } catch { level = 'medium'; }
    }
    const isMobileDevice = this._cachedIsMobilePortrait || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1);
    const maxDPR = window.devicePixelRatio || 1;
    let targetDPR = 1.35;
    if (level === 'low') targetDPR = 1.0;
    else if (level === 'high') targetDPR = isMobileDevice ? Math.min(maxDPR, 1.75) : Math.min(maxDPR, 2.0);
    else targetDPR = isMobileDevice ? Math.min(maxDPR, 1.35) : Math.min(maxDPR, 1.6);

    this.renderer.setPixelRatio(targetDPR);
    this.renderer.setSize(width, height);
  }

  handleResize() {
    this._applyViewportAndDPR();
  }

  setGraphicsQuality(level = 'medium') {
    this.graphicsQuality = level;
    try {
      localStorage.setItem('3d2048_graphics_quality', level);
    } catch {}

    this.renderer.toneMappingExposure = level === 'low' ? 1.05 : (level === 'high' ? 1.2 : 1.15);
    this._applyViewportAndDPR(level);
  }

  getRenderStats() {
    return {
      calls: this.renderer.info.render.calls,
      triangles: this.renderer.info.render.triangles,
      geometries: this.renderer.info.memory.geometries
    };
  }

  render(time = 0) {
    if (this.isContextLost) return;
    if (this.theme === 'neon' || this.theme === 'sunset') {
      const t = time * 0.8;
      this.pointLight1.position.x = Math.cos(t) * 7;
      this.pointLight1.position.z = Math.sin(t) * 7;
      this.pointLight2.position.x = Math.cos(t + Math.PI) * 7;
      this.pointLight2.position.z = Math.sin(t + Math.PI) * 7;
    }

    if (this.starfield && this.starfield.visible) {
      this.starfield.rotation.y = time * 0.012;
      this.starfield.rotation.x = Math.sin(time * 0.008) * 0.03;
    }
    updateArenaStage(this.arenaStage, time);

    // Safeguard: Ensure camera target stays anchored cleanly near active board/boss target
    if (this.controls && this.controls.enabled) {
      const expectedTarget = this.isBossCamera ? this._getBossTarget() : this.getDefaultTarget();
      if (this.controls.cursor) {
        this.controls.cursor.copy(expectedTarget);
      }
      const dist = this.controls.target.distanceTo(expectedTarget);
      if (dist > 2.0 || isNaN(dist)) {
        this.controls.target.copy(expectedTarget);
      }
      this.controls.update();
    }

    // Safety: Ensure camera position never flies into NaN or extreme void
    if (isNaN(this.camera.position.x) || this.camera.position.length() > 35) {
      this.camera.position.copy(this.getDefaultCamPos(1));
      this.camera.lookAt(this.getDefaultTarget());
    }

    // High Performance Kinematics: 3D Camera Impulse & Screen Recoil
    if (this.camImpulseOffset && this.camImpulseOffset.lengthSq() > 0.00001) {
      this.camera.position.add(this.camImpulseOffset);
      this.renderer.render(this.scene, this.camera);
      this.camera.position.sub(this.camImpulseOffset);
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  impulseCamera(direction, strength = 1.0) {
    if (this.graphicsQuality !== 'high') return;
    if (!this.camImpulseOffset) this.camImpulseOffset = new THREE.Vector3();
    gsap.killTweensOf(this.camImpulseOffset);

    // Tasteful, subtle micro-haptic camera nudge (nhẹ nhàng, đầm chắc, 0% say xe)
    const s = Math.min(1.2, strength) * 0.022;
    if (direction === 'left') {
      this.camImpulseOffset.set(-s, 0, 0);
    } else if (direction === 'right') {
      this.camImpulseOffset.set(s, 0, 0);
    } else if (direction === 'up') {
      this.camImpulseOffset.set(0, 0, -s);
    } else if (direction === 'down') {
      this.camImpulseOffset.set(0, 0, s);
    } else if (direction === 'layerUp') {
      this.camImpulseOffset.set(0, s * 1.2, 0);
    } else if (direction === 'layerDown') {
      this.camImpulseOffset.set(0, -s * 1.2, 0);
    } else if (direction === 'merge') {
      this.camImpulseOffset.set(0, -s * 1.3, 0);
    }

    gsap.to(this.camImpulseOffset, {
      x: 0,
      y: 0,
      z: 0,
      duration: 0.12,
      ease: 'power2.out'
    });
  }

  async captureSnapshotBlob() {
    if (this.isContextLost) return null;
    this.renderer.render(this.scene, this.camera);
    return new Promise(resolve => {
      try {
        this.renderer.domElement.toBlob(blob => resolve(blob), 'image/png');
      } catch {
        resolve(null);
      }
    });
  }

  dispose() {
    if (this._resizeTimer) clearTimeout(this._resizeTimer);
    window.removeEventListener('resize', this._onResize);
    if (this._onGesturePrevent) {
      document.removeEventListener('gesturestart', this._onGesturePrevent);
      document.removeEventListener('gesturechange', this._onGesturePrevent);
    }
    if (this.renderer?.domElement) {
      if (this._onCanvasDoubleTap) this.renderer.domElement.removeEventListener('pointerup', this._onCanvasDoubleTap);
      if (this._onContextLost) this.renderer.domElement.removeEventListener('webglcontextlost', this._onContextLost);
      if (this._onContextRestored) this.renderer.domElement.removeEventListener('webglcontextrestored', this._onContextRestored);
    }
    if (this.starfield) {
      this.scene.remove(this.starfield);
      this.starfield.geometry?.dispose?.();
      this.starfield.material?.dispose?.();
      this.starfield = null;
    }
    if (this.neonGrid) {
      this.scene.remove(this.neonGrid);
      this.neonGrid.geometry?.dispose?.();
      this.neonGrid.material?.dispose?.();
      this.neonGrid = null;
    }
    if (this.arenaStage) {
      this.scene.remove(this.arenaStage.group);
      disposeArenaStage(this.arenaStage);
      this.arenaStage = null;
    }
    this._lights?.forEach((l) => { this.scene.remove(l); l.dispose?.(); });
    this._lights = [];
    this.backgroundCache.forEach(tex => tex?.dispose?.());
    this.backgroundCache.clear();
    if (this._envMapTarget) {
      this._envMapTarget.dispose();
      this._envMapTarget = null;
    }
    this.controls?.dispose();
    this.renderer?.dispose();
  }
}
