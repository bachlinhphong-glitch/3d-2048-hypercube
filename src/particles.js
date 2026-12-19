import * as THREE from 'three';
import { textureManager } from './textureManager.js';
import gsap from 'gsap';

const MAX_PARTICLES = 128;
const NEON_PALETTE = [0xff007f, 0x00f0ff, 0xffd700, 0x7928ca, 0x00ff88];

export class ParticleSystem {
  constructor(scene) {
    this.scene = scene;
    this.isHyperNeon = false;
    this._shakeTimeline = null;
    this._shakeOrigPos = new THREE.Vector3();
    this._baseColor = new THREE.Color();
    this.dummy = new THREE.Object3D();
    this.tempColor = new THREE.Color();

    // Shared geometry for particles
    this.sharedGeo = new THREE.BoxGeometry(0.12, 0.12, 0.12);
    this.sharedMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0.95
    });

    // Zero-allocation InstancedMesh for ALL particles
    this.instancedMesh = new THREE.InstancedMesh(this.sharedGeo, this.sharedMat, MAX_PARTICLES);
    this.instancedMesh.frustumCulled = false; // Prevent vanishing when camera frustum leaves (0,0,0)
    this.instancedMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.tempColor.setHex(0xffffff);
    this.instancedMesh.setColorAt(0, this.tempColor); // initialize color buffer
    this.instancedMesh.instanceColor.setUsage(THREE.DynamicDrawUsage);

    // Initial state: all particles hidden at scale 0
    this.dummy.scale.set(0, 0, 0);
    this.dummy.updateMatrix();
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.instancedMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.instancedMesh.instanceMatrix.needsUpdate = true;
    this.instancedMesh.visible = false;
    this.instancedMesh.count = 0;
    this.scene.add(this.instancedMesh);

    // Flat pre-allocated TypedArrays for pool state
    this.active = new Uint8Array(MAX_PARTICLES);
    this.posX = new Float32Array(MAX_PARTICLES);
    this.posY = new Float32Array(MAX_PARTICLES);
    this.posZ = new Float32Array(MAX_PARTICLES);

    this.velX = new Float32Array(MAX_PARTICLES);
    this.velY = new Float32Array(MAX_PARTICLES);
    this.velZ = new Float32Array(MAX_PARTICLES);

    this.rotX = new Float32Array(MAX_PARTICLES);
    this.rotY = new Float32Array(MAX_PARTICLES);

    this.rotSpeedX = new Float32Array(MAX_PARTICLES);
    this.rotSpeedY = new Float32Array(MAX_PARTICLES);

    this.age = new Float32Array(MAX_PARTICLES);
    this.maxAge = new Float32Array(MAX_PARTICLES);

    this.activeCount = 0;
  }

  setHyperNeon(enabled) {
    this.isHyperNeon = enabled;
  }

  burst(x, y, z, valueOrHex = 4) {
    // Tile values are exact powers of 2 (2..131072) or 0; hex colors like 0x00f0ff (61695) are not powers of 2
    const isTileValue = typeof valueOrHex === 'number' &&
      valueOrHex >= 0 &&
      valueOrHex <= 131072 &&
      (valueOrHex === 0 || (Number.isInteger(valueOrHex) && (valueOrHex & (valueOrHex - 1)) === 0));

    if (!isTileValue && typeof valueOrHex === 'number') {
      this._baseColor.setHex(valueOrHex);
    } else {
      const style = textureManager ? textureManager.getStyle(valueOrHex) : null;
      const colorVal = style ? (style.emissive && style.emissive !== '#000000' ? style.emissive : (style.bg || style.color || 0xffffff)) : 0xffffff;
      this._baseColor.set(colorVal);
    }
    const count = this.isHyperNeon ? 36 : 20;

    let spawned = 0;
    for (let i = 0; i < MAX_PARTICLES && spawned < count; i++) {
      if (this.active[i] === 0) {
        this.active[i] = 1;
        this.age[i] = 0;
        this.maxAge[i] = 0.45 + Math.random() * 0.25;

        this.posX[i] = x + (Math.random() - 0.5) * 0.4;
        this.posY[i] = y + 0.2 + (Math.random() - 0.5) * 0.2;
        this.posZ[i] = z + (Math.random() - 0.5) * 0.4;

        this.rotX[i] = Math.random() * Math.PI;
        this.rotY[i] = Math.random() * Math.PI;
        this.rotSpeedX[i] = (Math.random() - 0.5) * 12;
        this.rotSpeedY[i] = (Math.random() - 0.5) * 12;

        const angle = Math.random() * Math.PI * 2;
        const speedMultiplier = this.isHyperNeon ? 1.5 : 1.0;
        const speed = (2.0 + Math.random() * 3.5) * speedMultiplier;
        const upward = (2.5 + Math.random() * 3.0) * speedMultiplier;

        this.velX[i] = Math.cos(angle) * speed;
        this.velY[i] = upward;
        this.velZ[i] = Math.sin(angle) * speed;

        if (this.isHyperNeon) {
          this.tempColor.setHex(NEON_PALETTE[Math.floor(Math.random() * NEON_PALETTE.length)]);
        } else {
          this.tempColor.copy(this._baseColor);
        }
        this.instancedMesh.setColorAt(i, this.tempColor);

        // Initial transform
        this.dummy.position.set(this.posX[i], this.posY[i], this.posZ[i]);
        this.dummy.rotation.set(this.rotX[i], this.rotY[i], 0);
        this.dummy.scale.set(1, 1, 1);
        this.dummy.updateMatrix();
        this.instancedMesh.setMatrixAt(i, this.dummy.matrix);

        spawned++;
      }
    }

    if (spawned > 0) {
      this.activeCount += spawned;
      let maxIdx = 0;
      for (let i = MAX_PARTICLES - 1; i >= 0; i--) {
        if (this.active[i] === 1) { maxIdx = i + 1; break; }
      }
      this.instancedMesh.count = maxIdx;
      this.instancedMesh.visible = true;
      this.instancedMesh.instanceColor.needsUpdate = true;
      this.instancedMesh.instanceMatrix.needsUpdate = true;
    }
  }

  // Supernova celestial burst with shockwave particles and camera shake
  supernovaBurst(x, y, z, value = 256, camera = null) {
    this.burst(x, y, z, value);
    if (camera) {
      let intensity = 0.22;
      if (value >= 2048) intensity = 0.58;
      else if (value >= 1024) intensity = 0.44;
      else if (value >= 512) intensity = 0.34;
      else if (value >= 256) intensity = 0.26;
      this.screenShake(camera, intensity);
    }
  }

  // Camera screen shake for impactful big merges with zero camera drift
  screenShake(camera, intensity = 0.22) {
    if (!camera) return;
    if (document.body.classList.contains('reduce-motion') || (window.gameApp && window.gameApp.reduceMotion)) return;
    if (this._shakeTimeline) {
      const prevTimeline = this._shakeTimeline;
      this._shakeTimeline = null;
      prevTimeline.progress(1);
      prevTimeline.kill();
    }
    this._shakeOrigPos.copy(camera.position);
    const ox = this._shakeOrigPos.x;
    const oy = this._shakeOrigPos.y;
    const oz = this._shakeOrigPos.z;
    const timeline = gsap.timeline({
      onComplete: () => {
        camera.position.set(ox, oy, oz);
        if (this._shakeTimeline === timeline) {
          this._shakeTimeline = null;
        }
      }
    });
    this._shakeTimeline = timeline;

    for (let i = 0; i < 4; i++) {
      const offsetX = (Math.random() - 0.5) * intensity;
      const offsetY = (Math.random() - 0.5) * intensity;
      const offsetZ = (Math.random() - 0.5) * intensity;
      timeline.to(camera.position, {
        x: ox + offsetX,
        y: oy + offsetY,
        z: oz + offsetZ,
        duration: 0.04,
        ease: 'power1.inOut'
      });
    }

    timeline.to(camera.position, {
      x: ox,
      y: oy,
      z: oz,
      duration: 0.08,
      ease: 'power2.out'
    });
  }

  update(delta) {
    if (this.activeCount === 0) return;

    let matrixNeedsUpdate = false;
    let maxActiveIdx = 0;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      if (this.active[i] === 1) {
        this.age[i] += delta;
        if (this.age[i] >= this.maxAge[i]) {
          this.active[i] = 0;
          this.activeCount--;
          this.dummy.scale.set(0, 0, 0);
          this.dummy.updateMatrix();
          this.instancedMesh.setMatrixAt(i, this.dummy.matrix);
          matrixNeedsUpdate = true;
          continue;
        }
        maxActiveIdx = i + 1;

        // Gravity
        this.velY[i] -= 9.8 * delta * 0.7;

        this.posX[i] += this.velX[i] * delta;
        this.posY[i] += this.velY[i] * delta;
        this.posZ[i] += this.velZ[i] * delta;

        this.rotX[i] += this.rotSpeedX[i] * delta;
        this.rotY[i] += this.rotSpeedY[i] * delta;

        const progress = this.age[i] / this.maxAge[i];
        const scale = Math.max(0.001, 1 - progress);

        this.dummy.position.set(this.posX[i], this.posY[i], this.posZ[i]);
        this.dummy.rotation.set(this.rotX[i], this.rotY[i], 0);
        this.dummy.scale.set(scale, scale, scale);
        this.dummy.updateMatrix();
        this.instancedMesh.setMatrixAt(i, this.dummy.matrix);
        matrixNeedsUpdate = true;
      }
    }

    this.instancedMesh.count = maxActiveIdx;
    if (this.activeCount === 0) {
      this.instancedMesh.visible = false;
    }
    if (matrixNeedsUpdate) {
      this.instancedMesh.instanceMatrix.needsUpdate = true;
    }
  }

  clear() {
    this.dummy.scale.set(0, 0, 0);
    this.dummy.updateMatrix();
    for (let i = 0; i < MAX_PARTICLES; i++) {
      if (this.active[i] === 1) {
        this.active[i] = 0;
        this.instancedMesh.setMatrixAt(i, this.dummy.matrix);
      }
    }
    this.activeCount = 0;
    this.instancedMesh.count = 0;
    this.instancedMesh.visible = false;
    this.instancedMesh.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    if (this._shakeTimeline) {
      this._shakeTimeline.kill();
      this._shakeTimeline = null;
    }
    this.clear();
    if (this.instancedMesh && this.instancedMesh.parent) {
      this.instancedMesh.parent.remove(this.instancedMesh);
    }
    if (this.sharedGeo) this.sharedGeo.dispose();
    if (this.sharedMat) this.sharedMat.dispose();
    if (this.instancedMesh && this.instancedMesh.dispose) {
      this.instancedMesh.dispose();
    }
  }
}
