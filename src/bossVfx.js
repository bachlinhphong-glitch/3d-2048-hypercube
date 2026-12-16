import * as THREE from 'three';
import gsap from 'gsap';

export function fireEnergyBeam(fromWorldPos, damageValue = 256) {
  if (!this.visible) return;

  const startVec = fromWorldPos
    ? new THREE.Vector3(fromWorldPos.x, fromWorldPos.y + 0.35, fromWorldPos.z)
    : new THREE.Vector3(0, 0.5, 0);
  const endVec = this.root.position.clone();

  // 3D Laser Energy Beam connecting merged tile to Boss core
  const distance = startVec.distanceTo(endVec);
  const beamGeo = new THREE.CylinderGeometry(0.06, 0.22, distance, 12, 1, true);
  const beamColor = damageValue >= 1024 ? 0xffd700 : (damageValue >= 512 ? 0xf43f5e : (damageValue >= 128 ? 0x00f0ff : 0xa855f7));
  const beamMat = new THREE.MeshBasicMaterial({
    color: beamColor,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });

  const beamMesh = new THREE.Mesh(beamGeo, beamMat);
  const midPoint = startVec.clone().add(endVec).multiplyScalar(0.5);
  beamMesh.position.copy(midPoint);
  beamMesh.lookAt(endVec);
  beamMesh.rotateX(Math.PI / 2);
  this.scene.add(beamMesh);
  this._activeBeams.add(beamMesh);

  gsap.to(beamMesh.scale, { x: 2.2, z: 2.2, duration: 0.16 });
  gsap.to(beamMat, {
    opacity: 0,
    duration: 0.32,
    onComplete: () => {
      this._activeBeams.delete(beamMesh);
      this.scene.remove(beamMesh);
      beamGeo.dispose();
      beamMat.dispose();
    }
  });

  // Boss Hit Recoil on root position (independent from animGroup hover!)
  gsap.killTweensOf(this.root.position);
  gsap.fromTo(
    this.root.position,
    { z: -4.5 },
    { z: -5.0, duration: 0.12, yoyo: true, repeat: 1, ease: 'power2.out', onComplete: () => { this.root.position.z = -4.5; } }
  );

  // Hit Flash & 4x Orbital Acceleration Burst
  gsap.fromTo(this.uniforms.uHitFlash, { value: 0.95 }, { value: 0, duration: 0.35 });
  gsap.fromTo(this, { speedMultiplier: 4.2 }, { speedMultiplier: 1.0, duration: 0.55, ease: 'power2.out' });

  this._spawnShockwaveRing(beamColor, 0.55);
  this._spawnDamagePopup(damageValue);
}

export function _spawnShockwaveRing(colorHex = 0x00f0ff, duration = 0.75) {
  const ringGeo = new THREE.RingGeometry(0.35, 0.65, 48);
  const ringMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  this.fxGroup.add(ring);

  gsap.to(ring.scale, { x: 8.5, y: 8.5, z: 8.5, duration, ease: 'expo.out' });
  gsap.to(ringMat, {
    opacity: 0,
    duration,
    onComplete: () => {
      this.fxGroup.remove(ring);
      ringGeo.dispose();
      ringMat.dispose();
    }
  });
}

export function _spawnDamagePopup(damageValue) {
  const popup = document.createElement('div');
  popup.className = 'boss-dmg-popup';
  popup.textContent = `-${damageValue.toLocaleString()}`;
  if (damageValue >= 1024) popup.classList.add('crit');
  const host = document.getElementById('boss-damage-container') || document.body;
  host.appendChild(popup);
  setTimeout(() => popup.remove(), 950);
}

export function playBigBangExplosion(onComplete = null) {
  const count = 3500;
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  const vel = [];
  const cols = new Float32Array(count * 3);
  const palette = [
    new THREE.Color(0xffd700),
    new THREE.Color(0x00f0ff),
    new THREE.Color(0xff2a6d),
    new THREE.Color(0xa855f7),
    new THREE.Color(0xffffff)
  ];

  for (let i = 0; i < count; i++) {
    pos[i * 3] = 0;
    pos[i * 3 + 1] = 0;
    pos[i * 3 + 2] = 0;

    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const speed = 2.0 + Math.random() * 13.0;
    vel.push({
      vx: Math.sin(phi) * Math.cos(theta) * speed,
      vy: Math.sin(phi) * Math.sin(theta) * speed,
      vz: Math.cos(phi) * speed
    });

    const c = palette[i % palette.length];
    cols[i * 3] = c.r;
    cols[i * 3 + 1] = c.g;
    cols[i * 3 + 2] = c.b;
  }

  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));

  const mat = new THREE.PointsMaterial({
    size: 0.15,
    vertexColors: true,
    transparent: true,
    opacity: 1,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });

  const supernova = new THREE.Points(geo, mat);
  this.fxGroup.add(supernova);

  // Expanding Supernova Shockwave Ring (Gold & Radiant Magenta)
  try {
    const ringGeo = new THREE.RingGeometry(0.3, 1.4, 64);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffd700,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const shockwave = new THREE.Mesh(ringGeo, ringMat);
    shockwave.rotation.x = -Math.PI / 2;
    this.fxGroup.add(shockwave);

    gsap.fromTo(shockwave.scale,
      { x: 1, y: 1, z: 1 },
      { x: 32, y: 32, z: 32, duration: 1.35, ease: 'power2.out' }
    );
    gsap.to(ringMat, {
      opacity: 0,
      duration: 1.35,
      ease: 'power2.out',
      onComplete: () => {
        this.fxGroup.remove(shockwave);
        ringGeo.dispose();
        ringMat.dispose();
      }
    });
  } catch (e) {}

  const state = { progress: 0 };
  gsap.killTweensOf(this.phase3Group.scale);
  gsap.killTweensOf(this.phase4Group.scale);
  gsap.to(this.phase3Group.scale, { x: 0.001, y: 0.001, z: 0.001, duration: 0.28, ease: 'power3.in' });
  gsap.to(this.phase4Group.scale, { x: 0.001, y: 0.001, z: 0.001, duration: 0.28, ease: 'power3.in' });

  gsap.to(state, {
    progress: 1,
    duration: 1.85,
    ease: 'expo.out',
    onUpdate: () => {
      const arr = geo.attributes.position.array;
      for (let i = 0; i < count; i++) {
        arr[i * 3]     = vel[i].vx * state.progress;
        arr[i * 3 + 1] = vel[i].vy * state.progress;
        arr[i * 3 + 2] = vel[i].vz * state.progress;
      }
      geo.attributes.position.needsUpdate = true;
      mat.opacity = 1 - state.progress * 0.85;
    },
    onComplete: () => {
      this.fxGroup.remove(supernova);
      geo.dispose();
      mat.dispose();
      // Reset scale of Phases 3 & 4 for future iterations
      this.phase3Group.scale.set(1, 1, 1);
      this.phase4Group.scale.set(1, 1, 1);
      if (onComplete) onComplete();
    }
  });
}

// ==========================================================================
// 6. REALTIME 3D ANIMATION LOOP
// ==========================================================================
