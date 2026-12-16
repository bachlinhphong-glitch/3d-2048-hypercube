import * as THREE from 'three';
import { soundManager } from './sound.js';
import { createStudioEnvMap } from './trophyTextures.js';
import { createChampionsTrophyMesh } from './trophyChampionsMesh.js';
import { createBossTrophyMesh } from './trophyBossMesh.js';
import { createTileExhibitMesh, disposeTrophyGroup } from './tilepediaExhibit.js';
export { createChampionsTrophyMesh, createBossTrophyMesh, createTileExhibitMesh, disposeTrophyGroup };

export class TrophyModalViewer {
  constructor(canvasContainer, options = {}) {
    this.container = canvasContainer;
    this.options = options;
    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.trophyGroup = null;
    this._animRefs = {};
    this.animId = null;
    this.isPaused = false;

    this.currentType = 'c1'; // 'c1' | 'boss' | 'tilepedia'
    this.c1Unlocked = false;
    this.bossUnlocked = false;
    this.tileKey = '2';
    this.tileUnlocked = true;

    this.envTargets = {};
    this.ambientLight = null;
    this.keyLight = null;
    this.rimLight = null;
    this.fillLight = null;
    this.bottomLight = null;
    this.movingAccentLight = null;

    this.isDragging = false;
    this.prevPointerX = 0;
    this.prevPointerY = 0;
    this.rotVelocityX = 0;
    this.rotVelocityY = 0;
    this.targetZoom = 6.35;
    this.currentZoom = 6.35;

    this.init();
  }

  _getEnvMap(type = 'c1') {
    if (!this.renderer) return null;
    if (!this.envTargets[type]) {
      this.envTargets[type] = createStudioEnvMap(this.renderer, type);
    }
    return this.envTargets[type]?.texture || null;
  }

  init() {
    const width = this.container.clientWidth || 340;
    const height = this.container.clientHeight || 300;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 100);
    this.camera.position.set(0, 0.75, this.currentZoom);
    this.camera.lookAt(0, 0.42, 0);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.22;
    this.container.appendChild(this.renderer.domElement);

    if (!this.options.skipInitialBuild) {
      this.scene.environment = this._getEnvMap('c1');
    }

    this.ambientLight = new THREE.AmbientLight(0xffffff, 0.88);
    this.scene.add(this.ambientLight);

    this.keyLight = new THREE.DirectionalLight(0xfffae0, 2.3);
    this.keyLight.position.set(4, 6, 5);
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0x38bdf8, 2.0);
    this.rimLight.position.set(-4, 3, -4);
    this.scene.add(this.rimLight);

    this.fillLight = new THREE.DirectionalLight(0xf472b6, 0.85);
    this.fillLight.position.set(3, -2, -3);
    this.scene.add(this.fillLight);

    this.bottomLight = new THREE.PointLight(0xffaa00, 1.4, 8);
    this.bottomLight.position.set(0, -1.5, 2);
    this.scene.add(this.bottomLight);

    this.movingAccentLight = new THREE.PointLight(0xffffff, 2.2, 9);
    this.movingAccentLight.position.set(3, 4, 3);
    this.scene.add(this.movingAccentLight);

    if (!this.options.skipInitialBuild) {
      this.rebuildTrophyMesh();
    }
    this.setupInteractions();

    this.animate = this.animate.bind(this);
    this.animate();
  }

  setupInteractions() {
    const dom = this.renderer.domElement;

    const onPointerDown = (e) => {
      this.isDragging = true;
      this.prevPointerX = e.clientX;
      this.prevPointerY = e.clientY;
      this.rotVelocityX = 0;
      this.rotVelocityY = 0;
      dom.style.cursor = 'grabbing';
    };

    const onPointerMove = (e) => {
      if (!this.isDragging) return;
      const deltaX = e.clientX - this.prevPointerX;
      const deltaY = e.clientY - this.prevPointerY;
      this.prevPointerX = e.clientX;
      this.prevPointerY = e.clientY;

      this.rotVelocityY = deltaX * 0.007;
      this.rotVelocityX = deltaY * 0.005;

      if (this.trophyGroup) {
        this.trophyGroup.rotation.y += this.rotVelocityY;
        this.trophyGroup.rotation.x = Math.max(-0.35, Math.min(0.35, this.trophyGroup.rotation.x + this.rotVelocityX));
      }
    };

    const onPointerUp = () => {
      this.isDragging = false;
      dom.style.cursor = 'grab';
    };

    const onWheel = (e) => {
      e.preventDefault();
      const zoomDelta = e.deltaY * 0.003;
      this.targetZoom = Math.max(3.8, Math.min(8.4, this.targetZoom + zoomDelta));
    };

    dom.style.cursor = 'grab';
    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('wheel', onWheel, { passive: false });

    this._cleanupEvents = () => {
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('wheel', onWheel);
    };
  }

  setTrophyType(type = 'c1', unlockedStates = {}) {
    this.currentType = type;
    if (unlockedStates.c1 !== undefined) this.c1Unlocked = unlockedStates.c1;
    if (unlockedStates.boss !== undefined) this.bossUnlocked = unlockedStates.boss;

    this.targetZoom = 6.35;
    this.rebuildTrophyMesh();
    this.updateLightingForType();
  }

  setTileExhibit(tileKey = '2', isUnlocked = true) {
    this.currentType = 'tilepedia';
    this.tileKey = String(tileKey);
    this.tileUnlocked = !!isUnlocked;
    this.targetZoom = 5.6;
    this.rebuildTrophyMesh();
    this.updateLightingForType();
  }

  setUnlocked(unlocked) {
    if (this.currentType === 'c1') {
      this.c1Unlocked = unlocked;
    } else if (this.currentType === 'boss') {
      this.bossUnlocked = unlocked;
    } else {
      this.tileUnlocked = unlocked;
    }
    this.rebuildTrophyMesh();
  }

  updateLightingForType() {
    if (this.currentType === 'boss') {
      this.scene.environment = this._getEnvMap('boss');

      this.ambientLight.color.setHex(0xffecee);
      this.ambientLight.intensity = 0.85;

      this.keyLight.color.setHex(0xffc2c9);
      this.keyLight.intensity = 2.45;

      this.rimLight.color.setHex(0xa855f7);
      this.rimLight.intensity = 2.25;

      this.fillLight.color.setHex(0xf43f5e);
      this.fillLight.intensity = 1.25;

      this.bottomLight.color.setHex(0xe11d48);
      this.bottomLight.intensity = 1.65;

      this.movingAccentLight.color.setHex(0xffe4e6);
    } else if (this.currentType === 'tilepedia') {
      this.scene.environment = this._getEnvMap('tilepedia');

      this.ambientLight.color.setHex(0xffffff);
      this.ambientLight.intensity = 1.05;

      this.keyLight.color.setHex(0xffffff);
      this.keyLight.intensity = 2.15;

      this.rimLight.color.setHex(0x38bdf8);
      this.rimLight.intensity = 1.65;

      this.fillLight.color.setHex(0xfde047);
      this.fillLight.intensity = 0.65;

      this.bottomLight.color.setHex(0x38bdf8);
      this.bottomLight.intensity = 1.1;

      this.movingAccentLight.color.setHex(0xffffff);
    } else {
      this.scene.environment = this._getEnvMap('c1');

      this.ambientLight.color.setHex(0xffffff);
      this.ambientLight.intensity = 0.92;

      this.keyLight.color.setHex(0xfffae0);
      this.keyLight.intensity = 2.35;

      this.rimLight.color.setHex(0x38bdf8);
      this.rimLight.intensity = 2.0;

      this.fillLight.color.setHex(0xe879f9);
      this.fillLight.intensity = 0.8;

      this.bottomLight.color.setHex(0xffaa00);
      this.bottomLight.intensity = 1.45;

      this.movingAccentLight.color.setHex(0xfffae0);
    }
  }

  disposeTrophyGroup(group) {
    const ownedEnvMaps = new Set(Object.values(this.envTargets).map((rt) => rt?.texture).filter(Boolean));
    disposeTrophyGroup(group, ownedEnvMaps);
  }

  rebuildTrophyMesh() {
    if (this.trophyGroup) {
      this.scene.remove(this.trophyGroup);
      this.disposeTrophyGroup(this.trophyGroup);
      this.trophyGroup = null;
    }
    this._animRefs = {};

    if (this.currentType === 'boss') {
      this.trophyGroup = createBossTrophyMesh(this.bossUnlocked);
      this._animRefs = {
        voidGroup: this.trophyGroup.getObjectByName('boss_void_group'),
        voidCore: this.trophyGroup.getObjectByName('boss_void_core'),
        accretionDisk: this.trophyGroup.getObjectByName('boss_accretion_disk'),
        voidCage: this.trophyGroup.getObjectByName('boss_void_cage'),
        voidRing: this.trophyGroup.getObjectByName('boss_void_ring'),
        embers: this.trophyGroup.getObjectByName('boss_embers'),
        mandala: this.trophyGroup.getObjectByName('boss_mandala'),
        sparkle: this.trophyGroup.getObjectByName('boss_sparkle_sprite')
      };
    } else if (this.currentType === 'tilepedia') {
      this.trophyGroup = createTileExhibitMesh(this.tileKey, this.tileUnlocked);
      const cubeGroup = this.trophyGroup.getObjectByName('tile_exhibit_cube_group');
      this._animRefs = {
        cubeGroup,
        cube: cubeGroup?.getObjectByName('tile_exhibit_cube'),
        ring: cubeGroup?.getObjectByName('tile_exhibit_ring'),
        ring2: cubeGroup?.getObjectByName('tile_exhibit_ring2'),
        mandala: this.trophyGroup.getObjectByName('tile_exhibit_mandala')
      };
    } else {
      this.trophyGroup = createChampionsTrophyMesh(this.c1Unlocked);
      this._animRefs = {
        crownGroup: this.trophyGroup.getObjectByName('trophy_crown_group'),
        gem: this.trophyGroup.getObjectByName('trophy_gem'),
        ring1: this.trophyGroup.getObjectByName('trophy_ring_1'),
        ring2: this.trophyGroup.getObjectByName('trophy_ring_2'),
        godRay: this.trophyGroup.getObjectByName('trophy_god_ray'),
        stars: this.trophyGroup.getObjectByName('trophy_stars'),
        mandala: this.trophyGroup.getObjectByName('trophy_mandala'),
        sparkle: this.trophyGroup.getObjectByName('trophy_sparkle_sprite')
      };
    }
    this.scene.add(this.trophyGroup);
  }

  animate() {
    if (this.isPaused) {
      this.animId = null;
      return;
    }
    this.animId = requestAnimationFrame(this.animate);
    const time = performance.now() * 0.001;

    this.currentZoom += (this.targetZoom - this.currentZoom) * 0.1;
    this.camera.position.z = this.currentZoom;

    if (this.movingAccentLight) {
      this.movingAccentLight.position.x = Math.sin(time * 0.8) * 4.2;
      this.movingAccentLight.position.z = Math.cos(time * 0.8) * 4.2;
      this.movingAccentLight.position.y = 3.5 + Math.sin(time * 1.2) * 1.1;
    }

    if (this.trophyGroup) {
      if (!this.isDragging) {
        this.rotVelocityY *= 0.92;
        this.rotVelocityX *= 0.92;
        const autoSpeed = this.currentType === 'tilepedia' ? 0.015 : 0.011;
        this.trophyGroup.rotation.y += autoSpeed + this.rotVelocityY;
        this.trophyGroup.rotation.x += this.rotVelocityX;
        this.trophyGroup.rotation.x *= 0.95;
      }

      const refs = this._animRefs;
      if (this.currentType === 'c1') {
        if (refs.crownGroup) {
          refs.crownGroup.rotation.y += 0.022;
          refs.crownGroup.position.y = 5.22 + Math.sin(time * 2.5) * 0.09;
        }
        if (refs.gem) {
          refs.gem.rotation.y += 0.036;
          refs.gem.rotation.x += 0.015;
        }
        if (refs.ring1) refs.ring1.rotation.y += 0.02;
        if (refs.ring2) refs.ring2.rotation.y -= 0.016;
        if (refs.godRay) {
          refs.godRay.material.opacity = (this.c1Unlocked ? 0.18 : 0.06) + Math.sin(time * 2.2) * 0.05;
          refs.godRay.rotation.y -= 0.008;
        }
        if (refs.stars) refs.stars.rotation.y += 0.006;
        if (refs.mandala) refs.mandala.rotation.z += 0.004;
        if (refs.sparkle) {
          const sparkleCycle = (time * 1.4) % 6;
          if (sparkleCycle < 1.2) {
            const s = Math.sin((sparkleCycle / 1.2) * Math.PI);
            refs.sparkle.position.set(1.56, 4.74, 0.25);
            refs.sparkle.scale.set(s, s, 1);
            refs.sparkle.material.opacity = s * 0.9;
          } else if (sparkleCycle > 3.0 && sparkleCycle < 4.2) {
            const s = Math.sin(((sparkleCycle - 3.0) / 1.2) * Math.PI);
            refs.sparkle.position.set(-2.28, 4.98, 0.15);
            refs.sparkle.scale.set(s * 1.05, s * 1.05, 1);
            refs.sparkle.material.opacity = s * 0.9;
          } else {
            refs.sparkle.material.opacity = 0;
          }
        }
      } else if (this.currentType === 'boss') {
        if (refs.voidGroup) refs.voidGroup.position.y = 4.35 + Math.sin(time * 2.4) * 0.08;
        if (refs.voidCore) refs.voidCore.rotation.y -= 0.03;
        if (refs.accretionDisk) refs.accretionDisk.rotation.z += 0.04;
        if (refs.voidCage) {
          refs.voidCage.rotation.y += 0.018;
          refs.voidCage.rotation.x += 0.008;
        }
        if (refs.voidRing) refs.voidRing.rotation.z -= 0.025;
        if (refs.embers) {
          refs.embers.rotation.y += 0.012;
          refs.embers.position.y = Math.sin(time * 1.8) * 0.06;
        }
        if (refs.mandala) refs.mandala.rotation.z -= 0.005;
        if (refs.sparkle) {
          const sparkleCycle = (time * 1.3) % 5;
          if (sparkleCycle < 1.2) {
            const s = Math.sin((sparkleCycle / 1.2) * Math.PI);
            refs.sparkle.position.set(1.48, 4.68, 0.25);
            refs.sparkle.scale.set(s * 0.95, s * 0.95, 1);
            refs.sparkle.material.opacity = s * 0.85;
          } else {
            refs.sparkle.material.opacity = 0;
          }
        }
      } else {
        if (refs.cubeGroup) {
          refs.cubeGroup.position.y = 2.05 + Math.sin(time * 2.2) * 0.1;
          if (refs.cube) refs.cube.rotation.x = 0.2 + Math.sin(time * 1.3) * 0.08;
          if (refs.ring) refs.ring.rotation.z += 0.022;
          if (refs.ring2) refs.ring2.rotation.y -= 0.018;
        }
        if (refs.mandala) refs.mandala.rotation.z += 0.006;
      }
    }

    this.renderer.render(this.scene, this.camera);
  }

  resize() {
    if (!this.container || !this.renderer) return;
    const width = this.container.clientWidth || 340;
    const height = this.container.clientHeight || 300;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  pause() {
    this.isPaused = true;
    if (this.animId) {
      cancelAnimationFrame(this.animId);
      this.animId = null;
    }
  }

  resume() {
    if (!this.isPaused && this.animId) return;
    this.isPaused = false;
    if (!this.animId) {
      this.animate();
    }
  }

  destroy() {
    if (this.animId) cancelAnimationFrame(this.animId);
    if (this._cleanupEvents) this._cleanupEvents();
    if (this.trophyGroup) {
      this.scene.remove(this.trophyGroup);
      this.disposeTrophyGroup(this.trophyGroup);
      this.trophyGroup = null;
    }
    this._animRefs = {};
    if (this.scene) this.scene.environment = null;
    Object.values(this.envTargets).forEach((rt) => {
      if (rt) {
        rt.texture?.dispose?.();
        rt.dispose?.();
      }
    });
    this.envTargets = {};
    if (this.renderer && this.renderer.domElement && this.renderer.domElement.parentNode) {
      this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
    }
    if (this.renderer) this.renderer.dispose();
  }
}
