const MODAL_TARGET_SELECTOR = '.modal, .modal-card, .modal-content, [role="dialog"], [role="listbox"], [role="option"], .modal-overlay, .mode-confirm-card, .mode-confirm-modal-overlay, .settings-modal-card, .settings-modal-overlay, .welcome-modal-card, .welcome-modal-overlay, .trophy-modal-card, .trophy-modal-overlay, .daily-streak-modal-card, .daily-streak-modal-overlay, .share-modal-card, .share-modal-overlay, .boss-victory-card, .boss-victory-modal-overlay, .apple-glass-dropdown, .apple-glass-menu-item, .shape-quick-wrapper';
const INTERACTIVE_UI_SELECTOR = 'button, select, input, label, .spell-btn, .spell-bar, .swap-action-hud, .swap-hud-card, .swap-hud-btn, #swap-action-hud, .destroy-action-hud, .destroy-hud-card, .destroy-hud-btn, #destroy-action-hud, .modal-card, .settings-modal-card, .settings-modal-overlay, .header-bar, .rush-panel, .dir-pad-container, .dpad-disc, .dpad-petal, .dpad-layer-btn, .slice-btn, .trophy-tab-btn';
const DPAD_ENTRIES = [[12, 'up'], [13, 'down'], [14, 'left'], [15, 'right']];
const SHOULDER_ENTRIES = [[5, 'layerUp'], [4, 'layerDown']];

export class InputManager {
  constructor(domElement, onMoveCallback, onSpellCallback = null, onCanvasClickCallback = null, onCameraSnapCallback = null, onSliceCycleCallback = null) {
    this.domElement = domElement;
    this.onMove = onMoveCallback;
    this.onSpell = onSpellCallback;
    this.onCanvasClick = onCanvasClickCallback;
    this.onCameraSnap = onCameraSnapCallback;
    this.onSliceCycle = onSliceCycleCallback;

    this.pointerStartX = 0;
    this.pointerStartY = 0;
    this.isPointerDown = false;

    this.enabled = true;
    this.lastButtonStates = {};
    this.stickReset = true;
    this._cleanups = [];

    this.bindEvents();
    this.initGamepad();
  }

  isBlockedByUI() {
    const activeEl = document.activeElement;
    if (activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'SELECT' || activeEl.tagName === 'TEXTAREA')) {
      return true;
    }

    if (window.gameApp && typeof window.gameApp.isAnyModalOpen === 'function') {
      return window.gameApp.isAnyModalOpen();
    }

    const activeModal = document.querySelector(
      '.settings-modal-overlay.active, .welcome-modal-overlay.active, .trophy-modal-overlay.active, .daily-streak-modal-overlay.active, .mode-confirm-modal-overlay.active, .share-modal-overlay.active, .boss-victory-modal-overlay.active, .modal-overlay.active'
    );
    return Boolean(activeModal);
  }

  _listen(target, type, handler, options) {
    target.addEventListener(type, handler, options);
    this._cleanups.push(() => target.removeEventListener(type, handler, options));
  }

  _resolveSwipeDirection(dx, dy) {
    if (Math.abs(dx) > Math.abs(dy) * 1.3) return dx > 0 ? 'right' : 'left';
    if (Math.abs(dy) > Math.abs(dx) * 1.3) return dy > 0 ? 'down' : 'up';
    return null;
  }

  _isTargetingSpellActive() {
    return Boolean(window.gameApp && (window.gameApp.isSwapMode || window.gameApp.isDestroyMode));
  }

  bindEvents() {
    this._touchActive = false;
    this._touchGestureTriggered = false;
    this._pointerGestureTriggered = false;

    this._bindKeyboard();
    this._bindTouch();
    this._bindPointer();

    this._listen(window, 'blur', () => {
      this._touchActive = false;
      this.isPointerDown = false;
    });
    this._listen(document, 'visibilitychange', () => {
      if (document.hidden) {
        this._touchActive = false;
        this.isPointerDown = false;
      }
    });
  }

  _bindKeyboard() {
    const MOVE_KEYS = {
      ArrowUp: 'up', KeyW: 'up',
      ArrowDown: 'down', KeyS: 'down',
      ArrowLeft: 'left', KeyA: 'left',
      ArrowRight: 'right', KeyD: 'right',
      KeyE: 'layerUp', Space: 'layerUp',
      KeyQ: 'layerDown'
    };

    this._listen(window, 'keydown', (e) => {
      if (!this.enabled || this.isBlockedByUI()) return;
      const hasModifier = e.ctrlKey || e.altKey || e.metaKey;

      if (!e.repeat && !hasModifier) {
        if (e.code === 'KeyH') { this.onSpell?.hint?.(); return; }
        if (e.code === 'KeyZ' || e.code === 'KeyU') { this.onSpell?.undo?.(); return; }
        if (e.code === 'KeyX') { this.onSpell?.swap?.(); return; }
        if (e.code === 'KeyC') { this.onSpell?.destroy?.(); return; }
        if (e.code === 'Escape') { this.onSpell?.cancel?.(); return; }
        if (e.code === 'Digit1') { this.onCameraSnap?.(1); return; }
        if (e.code === 'Digit2') { this.onCameraSnap?.(2); return; }
        if (e.code === 'Digit3') { this.onCameraSnap?.(3); return; }
        if (e.code === 'KeyR') { this.onCameraSnap?.('orbit'); return; }
        if (e.code === 'KeyV') { this.onSliceCycle?.(); return; }
        if (e.code === 'Tab') { e.preventDefault(); this.onSliceCycle?.(); return; }
      }

      if (e.shiftKey || hasModifier) return;
      const direction = MOVE_KEYS[e.code];
      if (direction) {
        e.preventDefault();
        this.onMove(direction);
      }
    });
  }

  _bindTouch() {
    let touchStartX = 0;
    let touchStartY = 0;
    const isModalTarget = (target) => Boolean(target?.closest?.(MODAL_TARGET_SELECTOR));
    const isInteractiveUI = (target) => Boolean(target?.closest?.(INTERACTIVE_UI_SELECTOR));

    this._listen(this.domElement, 'touchstart', (e) => {
      if (e.touches.length !== 1) {
        this._touchActive = false;
        this._touchGestureTriggered = false;
        return;
      }
      if (this.isBlockedByUI() || isModalTarget(e.target) || isInteractiveUI(e.target)) {
        this._touchActive = false;
        return;
      }
      const touch = e.touches[0];
      touchStartX = touch.clientX;
      touchStartY = touch.clientY;
      this._touchActive = true;
      this._touchGestureTriggered = false;
    }, { passive: true });

    this._listen(this.domElement, 'touchmove', (e) => {
      if (e.touches.length !== 1 || this.isBlockedByUI() || isModalTarget(e.target)) {
        this._touchActive = false;
        return;
      }
      if (!this._touchActive) return;
      if (e.cancelable) e.preventDefault();
      if (!this.enabled || this._isTargetingSpellActive() || this._touchGestureTriggered) return;

      const touch = e.touches[0];
      if (!touch) return;
      const dx = touch.clientX - touchStartX;
      const dy = touch.clientY - touchStartY;
      if (Math.hypot(dx, dy) >= 24) {
        const direction = this._resolveSwipeDirection(dx, dy);
        if (direction) {
          this._touchGestureTriggered = true;
          this.onMove(direction);
        }
      }
    }, { passive: false });

    this._listen(this.domElement, 'touchend', (e) => {
      if (!this._touchActive) return;
      const wasTriggered = this._touchGestureTriggered;
      this._touchActive = false;
      this._touchGestureTriggered = false;

      if (this._isTargetingSpellActive() && !this.isBlockedByUI()) {
        const touch = e.changedTouches?.[0];
        this.onCanvasClick?.(touch ? touch.clientX : touchStartX, touch ? touch.clientY : touchStartY, touchStartX, touchStartY);
        return;
      }

      if (!wasTriggered && this.enabled && !this.isBlockedByUI()) {
        const touch = e.changedTouches?.[0];
        if (!touch) return;
        const dx = touch.clientX - touchStartX;
        const dy = touch.clientY - touchStartY;
        const distance = Math.hypot(dx, dy);
        if (distance >= 20) {
          const direction = this._resolveSwipeDirection(dx, dy);
          if (direction) { this.onMove(direction); return; }
        }
        if (distance < 12) this.onCanvasClick?.(touch.clientX, touch.clientY);
      }
    }, { passive: true });

    this._listen(this.domElement, 'touchcancel', () => {
      this._touchActive = false;
      this._touchGestureTriggered = false;
      this.isPointerDown = false;
    }, { passive: true });
  }

  _bindPointer() {
    const isModalTarget = (target) => Boolean(target?.closest?.(MODAL_TARGET_SELECTOR));
    const isInteractiveUI = (target) => Boolean(target?.closest?.(INTERACTIVE_UI_SELECTOR));

    this._listen(this.domElement, 'pointerdown', (e) => {
      if (e.pointerType === 'touch') return;
      if (!e.isPrimary) { this.isPointerDown = false; return; }
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      if (!this.enabled || this.isBlockedByUI() || isModalTarget(e.target) || isInteractiveUI(e.target)) return;

      this.isPointerDown = true;
      this.pointerStartX = e.clientX;
      this.pointerStartY = e.clientY;
      this._pointerGestureTriggered = false;
    });

    this._listen(window, 'pointermove', (e) => {
      if (e.pointerType === 'touch' || !this.isPointerDown || !this.enabled || this.isBlockedByUI()) return;
      if (this._isTargetingSpellActive() || this._pointerGestureTriggered) return;

      const dx = e.clientX - this.pointerStartX;
      const dy = e.clientY - this.pointerStartY;
      if (Math.hypot(dx, dy) >= 26) {
        const direction = this._resolveSwipeDirection(dx, dy);
        if (direction) {
          this._pointerGestureTriggered = true;
          this.onMove(direction);
        }
      }
    });

    this._listen(window, 'pointerup', (e) => {
      if (e.pointerType === 'touch' || !this.isPointerDown) return;
      this.isPointerDown = false;
      const wasTriggered = this._pointerGestureTriggered;
      this._pointerGestureTriggered = false;

      if (!this.enabled || this.isBlockedByUI() || isModalTarget(e.target) || isInteractiveUI(e.target)) return;
      if (this._isTargetingSpellActive()) {
        this.onCanvasClick?.(e.clientX, e.clientY, this.pointerStartX, this.pointerStartY);
        return;
      }

      if (!wasTriggered) {
        const dx = e.clientX - this.pointerStartX;
        const dy = e.clientY - this.pointerStartY;
        if (Math.hypot(dx, dy) < 14) {
          this.onCanvasClick?.(e.clientX, e.clientY);
        } else {
          const direction = this._resolveSwipeDirection(dx, dy);
          if (direction) this.onMove(direction);
        }
      }
    });

    this._listen(this.domElement, 'pointercancel', () => {
      this.isPointerDown = false;
      this._pointerGestureTriggered = false;
    });
  }

  initGamepad() {
    this.gamepadRafId = null;
    this.hasActiveGamepad = false;

    const checkGamepads = () => {
      if (!('getGamepads' in navigator)) return false;
      const gamepads = navigator.getGamepads();
      for (let i = 0; i < gamepads.length; i++) {
        const gp = gamepads[i];
        if (gp && gp.connected) return true;
      }
      return false;
    };

    const poll = () => {
      if (!this.hasActiveGamepad) {
        this.gamepadRafId = null;
        return;
      }
      if (this.enabled && !this.isBlockedByUI() && 'getGamepads' in navigator) {
        const gamepads = navigator.getGamepads();
        let anyConnected = false;
        for (let i = 0; i < gamepads.length; i++) {
          const gp = gamepads[i];
          if (gp && gp.connected) {
            anyConnected = true;
            this.handleGamepad(gp);
            break;
          }
        }
        if (!anyConnected) {
          this.hasActiveGamepad = false;
          this.gamepadRafId = null;
          return;
        }
      }
      this.gamepadRafId = requestAnimationFrame(poll);
    };

    const startPolling = () => {
      this.hasActiveGamepad = true;
      if (!this.gamepadRafId) {
        this.gamepadRafId = requestAnimationFrame(poll);
      }
    };

    const stopPolling = () => {
      this.hasActiveGamepad = false;
      if (this.gamepadRafId) {
        cancelAnimationFrame(this.gamepadRafId);
        this.gamepadRafId = null;
      }
    };
    this._stopGamepadPolling = stopPolling;

    this._listen(window, 'gamepadconnected', (e) => {
      console.log('🎮 Gamepad connected:', e.gamepad.id);
      startPolling();
    });

    this._listen(window, 'gamepaddisconnected', (e) => {
      console.log('🎮 Gamepad disconnected:', e.gamepad.id);
      if (!checkGamepads()) {
        stopPolling();
      }
    });

    // Check if gamepad was connected prior to script execution
    if (checkGamepads()) {
      startPolling();
    }
  }

  handleGamepad(gp) {
    if (!gp || !gp.buttons) return;

    // 1. D-Pad buttons (12: Up, 13: Down, 14: Left, 15: Right)
    for (let i = 0; i < DPAD_ENTRIES.length; i++) {
      const [idx, dir] = DPAD_ENTRIES[i];
      const isPressed = Boolean(gp.buttons[idx]?.pressed);
      if (isPressed && !this.lastButtonStates[idx]) {
        this.onMove(dir);
      }
      this.lastButtonStates[idx] = isPressed;
    }

    // 2. Shoulder buttons (R1 / RB: layerUp, L1 / LB: layerDown)
    for (let i = 0; i < SHOULDER_ENTRIES.length; i++) {
      const [idx, dir] = SHOULDER_ENTRIES[i];
      const isPressed = Boolean(gp.buttons[idx]?.pressed);
      if (isPressed && !this.lastButtonStates[idx]) {
        this.onMove(dir);
      }
      this.lastButtonStates[idx] = isPressed;
    }

    // 3. Triangle / Y Button (Button 3): Cycle Slice Mode
    const yPressed = Boolean(gp.buttons[3]?.pressed);
    if (yPressed && !this.lastButtonStates[3]) {
      if (this.onSliceCycle) this.onSliceCycle();
    }
    this.lastButtonStates[3] = yPressed;

    // 4. Analog Stick (Left Stick axes 0 & 1)
    if (gp.axes && gp.axes.length >= 2) {
      const ax = gp.axes[0];
      const ay = gp.axes[1];
      const mag = Math.hypot(ax, ay);

      if (mag < 0.28) {
        this.stickReset = true;
      } else if (this.stickReset && mag >= 0.58) {
        this.stickReset = false;
        const direction = Math.abs(ax) > Math.abs(ay)
          ? (ax > 0 ? 'right' : 'left')
          : (ay > 0 ? 'down' : 'up');
        if (direction) {
          this.onMove(direction);
        }
      }
    }
  }

  dispose() {
    this._stopGamepadPolling?.();
    this._cleanups.forEach(fn => fn());
    this._cleanups = [];
  }
}
