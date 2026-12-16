const DISC_TILTS = {
  up: 'perspective(360px) rotateX(7deg) translateY(-2px)',
  down: 'perspective(360px) rotateX(-7deg) translateY(2px)',
  left: 'perspective(360px) rotateY(-7deg) translateX(-2px)',
  right: 'perspective(360px) rotateY(7deg) translateX(2px)'
};

export class DpadController {
  constructor(app) {
    this.app = app;
  }

  setup() {
    this._setupDisc();
    this._setupLayerButtons();
    this.updateLayerDock();
    this.setupSliceControls();
  }

  _setupDisc() {
    const app = this.app;
    const disc = document.getElementById('dpad-disc');
    if (!document.getElementById('dir-pad') || !disc) return;

    let activePointerId = null;
    let lastDir = null;
    let lastTime = 0;
    const petals = {
      up: disc.querySelector('.dpad-petal-up'),
      right: disc.querySelector('.dpad-petal-right'),
      down: disc.querySelector('.dpad-petal-down'),
      left: disc.querySelector('.dpad-petal-left')
    };

    const clearPetals = () => {
      Object.values(petals).forEach((p) => p?.classList.remove('active'));
      disc.style.transform = '';
      app.ghostPreview?.hideGhost();
      lastDir = null;
    };

    const triggerDir = (dir) => {
      if (!dir) return;
      const now = performance.now();
      if (dir === lastDir && now - lastTime < 160) return;
      lastDir = dir;
      lastTime = now;
      Object.entries(petals).forEach(([d, p]) => p?.classList.toggle('active', d === dir));
      disc.style.transform = DISC_TILTS[dir] || '';
      app.ghostPreview?.showGhost(dir);
      try {
        if (!navigator.userActivation || navigator.userActivation.hasBeenActive) navigator.vibrate?.(10);
      } catch {}
      if (app.inputManager && !app.inputManager.enabled) return;
      app.handleMove(dir);
    };

    const getDir = (cx, cy) => {
      const rect = disc.getBoundingClientRect();
      const dx = cx - (rect.left + rect.width / 2);
      const dy = cy - (rect.top + rect.height / 2);
      if (Math.hypot(dx, dy) < 14) return null;
      const deg = Math.atan2(dy, dx) * (180 / Math.PI);
      if (deg >= -135 && deg < -45) return 'up';
      if (deg >= -45 && deg < 45) return 'right';
      if (deg >= 45 && deg < 135) return 'down';
      return 'left';
    };

    disc.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      activePointerId = e.pointerId;
      try { disc.setPointerCapture(e.pointerId); } catch {}
      triggerDir(getDir(e.clientX, e.clientY));
    });
    disc.addEventListener('pointermove', (e) => {
      if (activePointerId !== e.pointerId) return;
      e.preventDefault();
      e.stopPropagation();
      const dir = getDir(e.clientX, e.clientY);
      if (dir && dir !== lastDir) triggerDir(dir);
    });
    const onRelease = (e) => {
      if (activePointerId === e.pointerId) {
        activePointerId = null;
        try { disc.releasePointerCapture(e.pointerId); } catch {}
      }
      setTimeout(clearPetals, 90);
    };
    disc.addEventListener('pointerup', onRelease);
    disc.addEventListener('pointercancel', onRelease);

    disc.querySelectorAll('.dpad-petal[data-dir]').forEach((petal) => {
      petal.addEventListener('click', (e) => {
        if (e.detail !== 0) return;
        e.preventDefault();
        e.stopPropagation();
        triggerDir(petal.dataset.dir);
        setTimeout(clearPetals, 100);
      });
    });
  }

  _setupLayerButtons() {
    const app = this.app;
    ['btn-layer-up', 'btn-layer-down'].forEach((id) => {
      const btn = document.getElementById(id);
      if (!btn) return;
      let lastTap = 0;
      const onTrigger = (e) => {
        const now = performance.now();
        if (now - lastTap < 160) return;
        lastTap = now;
        e.preventDefault();
        e.stopPropagation();
        btn.classList.add('active');
        try {
          if (!navigator.userActivation || navigator.userActivation.hasBeenActive) navigator.vibrate?.(10);
        } catch {}
        if (!app.inputManager || app.inputManager.enabled) app.handleMove(btn.dataset.dir);
        setTimeout(() => btn.classList.remove('active'), 120);
      };
      btn.addEventListener('pointerdown', onTrigger);
      btn.addEventListener('click', (e) => { if (e.detail === 0) onTrigger(e); });
    });
  }

  updateLayerDock() {
    const dock = document.getElementById('dpad-layer-dock');
    if (dock) dock.style.display = this.app.mode === '3x3x3' ? 'flex' : 'none';
  }

  setupSliceControls() {
    document.querySelectorAll('#slice-controls .slice-btn[data-slice]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const val = btn.dataset.slice;
        this.app.setSliceMode((val === 'all' || val === 'exploded') ? val : parseInt(val, 10));
        this.app.registerInteraction();
      });
    });
  }
}
