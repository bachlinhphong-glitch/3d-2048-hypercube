import * as THREE from 'three';
import gsap from 'gsap';
import { SceneManager } from './sceneManager.js';
import { Board, getGridPosition, setLayerSpacingMultiplier } from './board.js';
import { Tile3D, setTileGraphicsQuality } from './tile.js';
import { ParticleSystem } from './particles.js';
import { Game2048Logic } from './gameLogic.js';
import { InputManager } from './inputManager.js';
import { soundManager } from './sound.js';
import { textureManager } from './textureManager.js';
import { GhostPreview } from './ghostPreview.js';
import { AIBot } from './aiBot.js';
import { BossManager } from './bossManager.js';
import { i18n, t, setLanguage } from './i18n.js';
import { QuestManager } from './questManager.js';
import { SHAPE_NAMES, SHAPE_I18N_KEYS, GAME_OVER_MEMES, normalizeThemeKey, safeStorageGet, safeStorageSet } from './uiConfig.js';
import { disposePlanetaryCache } from './planetaryBlocks.js';
import { disposeMinecraftCache } from './minecraftBlocks.js';
import { DailyStreakManager } from './dailyStreak.js';
import { ShareManager } from './shareManager.js';
import { SpellController } from './spellController.js';
import { HudEffectsManager } from './hudEffects.js';
import { GamePersistenceManager } from './persistence.js';
import { TelemetryController } from './telemetry.js';
import { DpadController } from './dpadController.js';

import { initUI, _initModalsAndLangUI, _initAudioUI, _initModesUI, _initShapeDropdownUI, _initThemeAndDpadUI, _initSpellsAndLifecycleUI, initZenMode, initCameraLock, setupModeConfirmModal, openModeConfirmModal, updateDynamicLanguageTexts } from './uiBinder.js';
import { reconcileSceneTiles, settleInFlightAnimations, _disposeUnmergedSources, _prepareMoveSlides, _processMoveMerges, _handleNoMovesOutcome, _armMoveWatchdog, _showVictoryModal, handleMove } from './moveEngine.js';

export { SHAPE_NAMES, SHAPE_I18N_KEYS, GAME_OVER_MEMES };

const MODAL_IDS = [
  'settings-modal', 'welcome-modal', 'trophy-modal', 'daily-streak-modal',
  'mode-confirm-modal', 'share-modal', 'boss-victory-modal', 'modal-overlay'
];

class GameApp {
  constructor() {
    this.container = document.getElementById('canvas-container');
    this.mode = safeStorageGet('3d2048_last_mode', '4x4');
    const savedShape = safeStorageGet('3d2048_shape', 'auto_evolution');
    this.currentShape = savedShape === 'auto' ? 'auto_evolution' : savedShape;

    this.themePreference = safeStorageGet('3d2048_theme_pref', 'system');
    const isDark = Boolean(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    this.currentTheme = this.themePreference === 'system'
      ? (isDark ? 'gentle_dark' : 'gentle_light')
      : normalizeThemeKey(this.themePreference);

    window.gameApp = this;
    this.soundManager = soundManager;
    this._rafId = null;
    if (window.location.search.includes('debug')) {
      Object.assign(window, { THREE, textureManager, Tile3D, soundManager, setLanguage, i18n, t });
    }

    this.isBossRaid = false;
    this.isRescueMode = false;
    this.isSwapMode = false;
    this.isDestroyMode = false;
    this.trophyMascot = null;
    this.bossTrophyMascot = null;
    this.isAnimating = false;
    this.clock = (typeof THREE !== 'undefined' && THREE.Clock) ? new THREE.Clock() : null;
    this.tiles3D = this.createEmptyTileGrid();

    this.isRushMode = false;
    this.rushTime = 25.0;
    this.maxRushTime = 30.0;
    this.rushElapsed = 0.0;
    this.rushLevel = 1;
    this.isOverdriveMode = false;

    this.frameCount = 0;
    this.lastFpsTimestamp = performance.now();
    this.lastFrameTime = 16.6;
    this.recentMoves = [];

    this.toastTimeout = null;
    this.hasInteracted = false;
    this.sliceMode = 'all';
    this._sliceCycleOrder = ['all', 0, 1, 2, 'exploded'];
    this._sliceCycleIdx = 0;
    this.comboCount = 0;

    this.moveCount = 0;
    this.matchStartTime = Date.now();
    this.elapsedSeconds = 0;
    this.maxTileValue = 2;
    this.mergeCount = 0;
    this.mergeTierCounts = {};

    this.moveQueue = [];
    this.maxQueuedMoves = 2;
    this._moveToken = 0;
    this._activeMoveContext = null;
    this._elapsedTime = 0;
    this._isIOSDevice = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    this._isMobileDevice = this._isIOSDevice || /Android/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1);

    this.reduceMotion = safeStorageGet('3d2048_reduce_motion') === 'true';
    if (this.reduceMotion) document.body.classList.add('reduce-motion');

    const savedTargetFps = safeStorageGet('3d2048_target_fps');
    this.graphicsQuality = safeStorageGet('3d2048_graphics_quality') ||
      (savedTargetFps === '30' ? 'low' : savedTargetFps === '60' ? 'medium' : 'high');
    this.targetFps = this.graphicsQuality === 'low' ? '30' : this.graphicsQuality === 'medium' ? '60' : '120';
    setTileGraphicsQuality(this.graphicsQuality);
    this.lastRenderTimestamp = performance.now();
    this.lastUserInteraction = performance.now();

    this.celebratedMilestones = new Set();
    this.floatingScoreContainer = document.getElementById('floating-score-container');
    this.comboCalloutEl = document.getElementById('combo-callout');
    this.milestoneBannerEl = document.getElementById('milestone-banner');
    this.firstSwipeHandEl = document.getElementById('first-swipe-hand');

    // Composed managers
    this.dailyStreak = new DailyStreakManager(this);
    this.shareManager = new ShareManager(this);
    this.spells = new SpellController(this);
    this.hudEffects = new HudEffectsManager(this);
    this.persistence = new GamePersistenceManager(this);
    this.telemetry = new TelemetryController(this);
    this.dpad = new DpadController(this);
    this.hudEffects.detectInAppBrowser();

    this.gameLogic = new Game2048Logic(this.mode);
    this.questManager = new QuestManager(this);
    this.questManager.recordMode(this.mode);
    this.aiBot = new AIBot(this);

    this.initUI();
    this.telemetry.init();
    this.init3D();
  }

  init3D() {
    try {
      this.sceneManager = new SceneManager(this.container, this.currentTheme, this.graphicsQuality);
      this.particleSystem = new ParticleSystem(this.sceneManager.scene);
      textureManager.setTheme(this.currentTheme);
      this.board = new Board(this.mode, this.currentTheme);
      this.sceneManager.scene.add(this.board.group);
      document.body.classList.toggle('graphics-low', this.graphicsQuality === 'low');
      document.body.classList.toggle('mode-3x3x3', this.mode === '3x3x3');

      this.bossManager = new BossManager(this);
      this.boss3D = this.bossManager.boss3D;
      if (window.location.search.includes('debug')) window.boss3D = this.boss3D;

      this.initInput();
      this.ghostPreview = new GhostPreview(this.sceneManager.scene, this.gameLogic, this);
      this.hudEffects.initFirstSwipeGuide();
      this.switchTheme(this.currentTheme);
      this.sceneManager.setCameraLocked?.(!!this.isCameraLocked);
      this.updateTrophyMascot();
      this.startNewGame(true);

      this.sceneManager.render?.(0);
      this.telemetryInterval = setInterval(() => { if (!document.hidden) this.updateTelemetryAndStats(); }, 200);
      this.animate();
    } catch (err) {
      console.error('❌ CRITICAL: 3D WebGL Initialization Error:', err);
      if (this.telemetryInterval) {
        clearInterval(this.telemetryInterval);
        this.telemetryInterval = null;
      }
      this.sceneManager?.dispose?.();
      this.sceneManager = null;
      window.__lastInit3DError = { message: err.message, stack: err.stack };
      this.showWebGLErrorFallback(err);
    }
  }

  showWebGLErrorFallback(err) {
    if (!this.container) return;
    const msg = err?.message ? String(err.message) : 'WebGL error';
    this.container.textContent = '';

    const card = document.createElement('div');
    card.style.cssText = 'position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);text-align:center;background:rgba(13,17,23,0.94);backdrop-filter:blur(18px);border:1px solid rgba(239,68,68,0.45);border-radius:18px;padding:24px 28px;color:#f87171;max-width:90vw;width:420px;box-shadow:0 16px 48px rgba(0,0,0,0.7);font-family:inherit;z-index:15;';

    const icon = document.createElement('div');
    icon.style.cssText = 'font-size:36px;margin-bottom:10px;';
    icon.textContent = '⚠️';

    const title = document.createElement('h4');
    title.style.cssText = 'font-size:17px;font-weight:800;color:#ffffff;margin:0 0 8px 0;';
    title.textContent = t('webgl_error_title') || 'WebGL chưa sẵn sàng';

    const desc = document.createElement('p');
    desc.style.cssText = 'font-size:13px;color:#94a3b8;line-height:1.5;margin:0 0 14px 0;';
    desc.textContent = t('webgl_error_desc') || 'Hãy bật Tăng tốc phần cứng (Hardware Acceleration).';
    desc.appendChild(document.createElement('br'));
    const errSmall = document.createElement('small');
    errSmall.style.cssText = 'color:#ef4444;opacity:0.85;';
    errSmall.textContent = `(${msg})`;
    desc.appendChild(errSmall);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.style.cssText = 'background:linear-gradient(135deg,#38bdf8 0%,#0284c7 100%);color:#030712;font-weight:700;border:none;padding:8px 20px;border-radius:10px;cursor:pointer;';
    btn.textContent = t('webgl_reload_btn') || 'Tải lại';
    btn.addEventListener('click', () => window.location.reload());

    card.append(icon, title, desc, btn);
    this.container.appendChild(card);
  }

  createEmptyTileGrid() {
    const layers = this.mode === '3x3x3' ? 3 : 1;
    const size = this.mode === '3x3x3' ? 3 : 4;
    return Array.from({ length: layers }, () =>
      Array.from({ length: size }, () => Array(size).fill(null))
    );
  }

  // ================= UI INITIALIZATION (MODULAR) =================
  initUI(...args) { return initUI.call(this, ...args); }
  _initModalsAndLangUI(...args) { return _initModalsAndLangUI.call(this, ...args); }
  _initAudioUI(...args) { return _initAudioUI.call(this, ...args); }
  _initModesUI(...args) { return _initModesUI.call(this, ...args); }
  _initShapeDropdownUI(...args) { return _initShapeDropdownUI.call(this, ...args); }
  _initThemeAndDpadUI(...args) { return _initThemeAndDpadUI.call(this, ...args); }
  _initSpellsAndLifecycleUI(...args) { return _initSpellsAndLifecycleUI.call(this, ...args); }
  initZenMode(...args) { return initZenMode.call(this, ...args); }
  initCameraLock(...args) { return initCameraLock.call(this, ...args); }
  setupModeConfirmModal(...args) { return setupModeConfirmModal.call(this, ...args); }
  openModeConfirmModal(...args) { return openModeConfirmModal.call(this, ...args); }
  updateDynamicLanguageTexts(...args) { return updateDynamicLanguageTexts.call(this, ...args); }

  registerInteraction() {
    this.hasInteracted = true;
    this.lastUserInteraction = performance.now();
  }

  // ================= MODES, THEME, SHAPE & CAMERA =================
  switchDimensionMode(newMode) {
    if (this.mode === newMode) return;
    this.mode = newMode;
    document.body.classList.toggle('mode-3x3x3', newMode === '3x3x3');
    safeStorageSet('3d2048_last_mode', newMode);
    this.board.setMode(newMode);
    this.sceneManager?.setMode?.(newMode);
    this.gameLogic.setMode(newMode);
    this.questManager?.recordMode(newMode);

    if (newMode === '3x3x3' && this.currentShape === 'auto_evolution') {
      this.switchTileShape('rounded_cube');
      this._autoSwitchedToCube = true;
    } else if (newMode === '4x4' && this._autoSwitchedToCube) {
      this.switchTileShape('auto_evolution');
      this._autoSwitchedToCube = false;
    }

    const sliceControls = document.getElementById('slice-controls');
    if (sliceControls) sliceControls.style.display = newMode === '3x3x3' ? 'flex' : 'none';
    this.updateDpadLayerDock();
    this._sliceCycleIdx = 0;
    this.setSliceMode('all');

    this._moveToken++;
    if (this._animWatchdog) {
      clearTimeout(this._animWatchdog);
      this._animWatchdog = null;
    }
    this.startNewGame(true);
  }

  switchTileShape(newShape) {
    this.currentShape = newShape;
    safeStorageSet('3d2048_shape', newShape);

    const shapeSelect = document.getElementById('select-shape');
    if (shapeSelect && shapeSelect.value !== newShape) shapeSelect.value = newShape;

    const label = document.getElementById('shape-trigger-label');
    if (label) {
      const key = SHAPE_I18N_KEYS[newShape] || 'shape_auto';
      label.setAttribute('data-i18n', key);
      label.textContent = t(key) || SHAPE_NAMES[newShape] || 'Tiến Hóa';
    }
    document.querySelectorAll('#shape-glass-menu .apple-glass-menu-item').forEach((item) => {
      const isSelected = item.dataset.value === newShape;
      item.classList.toggle('active', isSelected);
      item.setAttribute('aria-selected', isSelected ? 'true' : 'false');
    });
    this._forEachTile3D(this.tiles3D, (tile) => tile.setShape(newShape));
  }

  switchTheme(newTheme) {
    const normalized = normalizeThemeKey(newTheme);
    this.currentTheme = normalized;
    Array.from(document.body.classList).forEach((cls) => {
      if (cls.startsWith('theme-')) document.body.classList.remove(cls);
    });
    document.body.classList.add(`theme-${normalized}`);
    document.getElementById('shape-glass-menu')?.classList.toggle('light-theme', normalized === 'gentle_light');
    document.getElementById('mode-glass-menu')?.classList.toggle('light-theme', normalized === 'gentle_light');
    if (this.isBossRaid) document.body.classList.add('in-boss-mode');

    this.sceneManager?.setTheme?.(normalized);
    textureManager.setTheme(normalized);
    this.board?.setTheme?.(normalized);

    const isNeon = normalized === 'neon';
    this.particleSystem?.setHyperNeon?.(isNeon);
    textureManager.setHyperNeon?.(isNeon);
    this.telemetry.setVisible(normalized === 'telemetry');
    if (this.currentShape !== 'planetary_evolution' && this.currentShape !== 'minecraft_evolution') {
      this._forEachTile3D(this.tiles3D, (tile) => tile.buildGeometry());
    }
  }

  setThemePreference(pref) {
    this.themePreference = pref;
    safeStorageSet('3d2048_theme_pref', pref);
    safeStorageSet('3d2048_theme', pref);

    let targetTheme = normalizeThemeKey(pref);
    if (pref === 'system') {
      const isDark = Boolean(window.matchMedia?.('(prefers-color-scheme: dark)').matches);
      targetTheme = isDark ? 'gentle_dark' : 'gentle_light';
      this.showSpellToast((t('theme_toast_sys') || 'Thiết bị: {mode}').replace('{mode}', t(isDark ? 'theme_gentle_dark' : 'theme_gentle_light')));
    } else if (targetTheme === 'gentle_light') {
      this.showSpellToast(t('theme_toast_light') || 'Giao diện sáng');
    } else if (targetTheme === 'gentle_dark') {
      this.showSpellToast(t('theme_toast_dark') || 'Giao diện tối');
    } else {
      const sel = document.getElementById('select-theme');
      const label = sel?.selectedOptions?.[0]?.text || pref;
      this.showSpellToast((t('theme_toast_bg') || 'Nền: {label}').replace('{label}', label));
    }

    this.switchTheme(targetTheme);
    const themeSelect = document.getElementById('select-theme');
    if (themeSelect) themeSelect.value = pref;
    this.registerInteraction();
  }

  setupSystemThemeListener() {
    if (!window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e) => {
      if (this.themePreference === 'system') this.switchTheme(e.matches ? 'gentle_dark' : 'gentle_light');
    };
    try { mq.addEventListener('change', onChange); } catch { mq.addListener(onChange); }
  }

  setSliceMode(mode) {
    this.sliceMode = mode;
    const mult = mode === 'exploded' ? 1.85 : 1.0;
    setLayerSpacingMultiplier(mult);
    this.board?.updateExplodedPlanes?.(mult);

    this._forEachTile3D(this.tiles3D, (tile, l) => {
      tile.setSliceDim(mode !== 'all' && mode !== 'exploded' && l !== mode);
      tile.updateExplodedPosition(0.32);
    });

    document.querySelectorAll('#slice-controls .slice-btn').forEach((btn) => {
      const val = btn.dataset.slice;
      const parsed = (val === 'all' || val === 'exploded') ? val : parseInt(val, 10);
      btn.classList.toggle('active', parsed === mode);
    });
  }

  cycleSliceMode() {
    if (this.mode !== '3x3x3') return;
    this._sliceCycleIdx = (this._sliceCycleIdx + 1) % this._sliceCycleOrder.length;
    this.setSliceMode(this._sliceCycleOrder[this._sliceCycleIdx]);
  }

  toggleRushMode(forceState = null) {
    this.isRushMode = forceState !== null ? forceState : !this.isRushMode;
    this.gameLogic.setRushMode(this.isRushMode);
    if (this.rushToggleBtn) {
      const textEl = this.rushToggleBtn.querySelector('.btn-text');
      if (textEl) textEl.textContent = t('btn_rush') || 'RUSH';
      this.rushToggleBtn.classList.toggle('active', this.isRushMode);
    }
    if (this.rushPanel) this.rushPanel.style.display = this.isRushMode ? 'flex' : 'none';

    this.rushTime = 25.0;
    this.rushElapsed = 0.0;
    this.rushLevel = 1;
    if (this.isRushMode && this.isOverdriveMode) {
      this.isOverdriveMode = false;
      this.gameLogic?.setOverdriveMode(false);
      this.updateOverdriveHUD();
    }
    if (this.gameLogic) this.gameLogic.rushLevel = 1;
    this.updateRushHeatBadge();
    this.updateStreakFeverUI();
    this.syncModeTriggerUI?.();
  }

  toggleBossRaid(forceState = null) {
    this.isBossRaid = forceState !== null ? forceState : !this.isBossRaid;
    if (this.isBossRaid && this.isOverdriveMode) {
      this.isOverdriveMode = false;
      this.gameLogic?.setOverdriveMode(false);
      this.updateOverdriveHUD();
    }
    const bossBtn = document.getElementById('btn-toggle-boss');
    if (bossBtn) {
      bossBtn.classList.toggle('active', this.isBossRaid);
      const textEl = bossBtn.querySelector('.btn-text');
      if (textEl) textEl.textContent = this.isBossRaid ? t('btn_boss_active') : t('btn_boss');
    }
    if (this.isBossRaid) this.bossManager.startRaid();
    else this.bossManager.stopRaid();
    this.syncModeTriggerUI?.();
    this.registerInteraction();
  }

  startOverdriveMode() {
    if (this.isRushMode) this.toggleRushMode(false);
    if (this.isBossRaid) this.toggleBossRaid(false);
    this.isOverdriveMode = true;
    this.gameLogic?.setOverdriveMode(true);
    this.startNewGame(false);
    this.showSpellToast(t('overdrive_activated_toast') || '✨ OVERDRIVE x1.5!');
    this.updateOverdriveHUD();
  }

  updateOverdriveHUD() {
    const badge = document.getElementById('badge-overdrive-mode');
    if (badge) badge.style.display = this.isOverdriveMode ? 'inline-flex' : 'none';
  }

  handleBossToggleClick() {
    if (this.isBossRaid) {
      this.toggleBossRaid(false);
      this.showSpellToast(t('boss_exited_toast') || 'Đã thoát Boss.');
      return;
    }
    if (safeStorageGet('3d2048_boss_confirm_skip') === 'true') this.activateBossModeWithCleanReset();
    else this.openModeConfirmModal('boss');
  }

  handleRushToggleClick() {
    if (this.isRushMode) {
      this.toggleRushMode(false);
      this.showSpellToast(t('rush_exited_toast') || 'Đã thoát Rush.');
      return;
    }
    if (safeStorageGet('3d2048_rush_confirm_skip') === 'true') this.activateRushModeWithCleanReset();
    else this.openModeConfirmModal('rush');
  }

  activateBossModeWithCleanReset() {
    if (this.isRushMode) this.toggleRushMode(false);
    this.isBossRaid = true;
    this.clearSavedGameState();
    this.startNewGame(false);
    this.toggleBossRaid(true);
    this.showSpellToast(t('boss_activated_toast') || '⚔️ Bắt đầu Boss Raid!');
  }

  activateRushModeWithCleanReset() {
    if (this.isBossRaid) this.toggleBossRaid(false);
    this.clearSavedGameState();
    this.startNewGame(false);
    if (!this.isRushMode) this.toggleRushMode(true);
    this.showSpellToast(t('rush_activated_toast') || '⚡ Bắt đầu Rush!');
  }

  initInput() {
    this.inputManager = new InputManager(
      this.container,
      (direction) => this.handleMove(direction),
      {
        hint: () => this.spells.handleSpellHint(),
        undo: () => this.spells.handleSpellUndo(),
        swap: () => this.spells.handleSpellSwap(),
        destroy: () => this.spells.handleSpellDestroy(),
        cancel: () => {
          if (this.isSwapMode) this.spells.cancelSwapMode();
          if (this.isDestroyMode) this.spells.cancelDestroyMode();
        }
      },
      (x, y, ax, ay) => this.spells.handleCanvasClick(x, y, ax, ay),
      (preset) => {
        if (preset === 'orbit') {
          const isRotating = this.sceneManager.toggleAutoRotate();
          document.getElementById('btn-toggle-orbit')?.classList.toggle('active', isRotating);
        } else {
          this.sceneManager.snapCamera(preset);
          document.getElementById('btn-toggle-orbit')?.classList.remove('active');
        }
      },
      () => this.cycleSliceMode()
    );

    this.container.addEventListener('pointermove', (e) => {
      if ((this.isSwapMode || this.isDestroyMode) && !this.isAnimating) this.spells.handleCanvasPointerMove(e.clientX, e.clientY);
    });
    this.container.addEventListener('pointerleave', () => {
      if (this.spells.hoveredTile) {
        if (!this.spells.isTileSwapSelected(this.spells.hoveredTile)) this.spells.hoveredTile.setHovered(false);
        this.spells.hoveredTile = null;
      }
    });

    this.dpad.setup();
    this.setupSystemThemeListener();
  }

  updateDpadLayerDock() {
    this.dpad.updateLayerDock();
  }

  // ================= SHARED HELPERS & DELEGATIONS =================
  updateScoreUI(addedScore = 0) {
    this.scoreEl.textContent = this.gameLogic.score;
    this.bestScoreEl.textContent = this.gameLogic.bestScore;
    if (addedScore > 0) {
      this.scoreBadge.classList.remove('score-bump');
      void this.scoreBadge.offsetWidth;
      this.scoreBadge.classList.add('score-bump');
    }
  }

  updateDailyStreakUI(justIgnited = false, opts = {}) { this.dailyStreak.updateUI(justIgnited, opts); }
  updateStreakFeverUI(justActivated = false) { this.hudEffects.updateStreakFeverUI(justActivated); }
  updateDangerState() { this.hudEffects.updateDangerState(); }
  updateTrophyMascot() { this.hudEffects.updateTrophyMascot(); }
  updateSpellUI() { this.spells.updateSpellUI(); }
  shareScore() { this.shareManager.openModal(); }

  showSpellToast(text, isRecharge = false) {
    if (!this.spellToastEl) return;
    this.spellToastEl.textContent = text;
    this.spellToastEl.classList.toggle('recharge', isRecharge);
    this.spellToastEl.classList.add('active');
    if (this.toastTimeout) clearTimeout(this.toastTimeout);
    this.toastTimeout = setTimeout(() => this.spellToastEl?.classList.remove('active'), 2800);
  }

  _closeOverlayModal(modalOrId, delay = 220) {
    const modal = typeof modalOrId === 'string' ? document.getElementById(modalOrId) : modalOrId;
    if (!modal) return;
    modal.classList.remove('active');
    setTimeout(() => {
      if (!modal.classList.contains('active')) modal.style.display = 'none';
    }, delay);
  }

  _forEachTile3D(grid, fn) {
    if (!grid) return;
    for (let l = 0; l < grid.length; l++) {
      for (let r = 0; r < grid[l].length; r++) {
        for (let c = 0; c < grid[l][r].length; c++) {
          const tile = grid[l][r][c];
          if (tile) fn(tile, l, r, c);
        }
      }
    }
  }

  cleanAllSceneTiles() {
    this._forEachTile3D(this.tiles3D, (tile, l, r, c) => {
      tile.dispose(true);
      this.tiles3D[l][r][c] = null;
    });

    if (!this.sceneManager?.scene?.children) return;
    this.sceneManager.scene.children
      .filter((ch) => ch.userData?.isTile3D)
      .forEach((grp) => {
        gsap.killTweensOf(grp);
        gsap.killTweensOf(grp.position);
        gsap.killTweensOf(grp.scale);
        gsap.killTweensOf(grp.rotation);
        grp.userData.tileInstance?.dispose(true);
        grp.parent?.remove(grp);
      });
  }

  isAnyModalOpen() {
    return MODAL_IDS.some((id) => document.getElementById(id)?.classList.contains('active'));
  }

  closeTopActiveModal() {
    const isOpen = (id) => Boolean(document.getElementById(id)?.classList.contains('active'));
    const clickOrHide = (modalId, btnId) => {
      const btn = document.getElementById(btnId);
      if (btn) btn.click();
      else document.getElementById(modalId)?.classList.remove('active');
      return true;
    };

    if (isOpen('settings-modal')) return clickOrHide('settings-modal', 'btn-close-settings');
    if (isOpen('share-modal')) { this.shareManager.closeModal(); return true; }
    if (isOpen('trophy-modal')) return clickOrHide('trophy-modal', 'trophy-modal-close');
    if (isOpen('daily-streak-modal')) { this.dailyStreak.closeModal(); return true; }
    if (isOpen('mode-confirm-modal')) return clickOrHide('mode-confirm-modal', 'mode-confirm-close');
    if (isOpen('welcome-modal')) return clickOrHide('welcome-modal', 'welcome-modal-close');
    if (isOpen('boss-victory-modal')) return true;
    if (isOpen('modal-overlay')) return clickOrHide('modal-overlay', 'modal-btn-secondary');

    const wrapper = document.getElementById('shape-dropdown-wrapper');
    if (wrapper?.classList.contains('open')) {
      wrapper.classList.remove('open');
      const menu = document.getElementById('shape-glass-menu');
      if (menu) {
        menu.classList.remove('open');
        menu.style.setProperty('display', 'none', 'important');
      }
      return true;
    }

    if (this.isSwapMode) { this.spells.cancelSwapMode(); return true; }
    if (this.isDestroyMode) { this.spells.cancelDestroyMode(); return true; }
    return false;
  }

  // ================= SAVE / RESTORE / CONTEXT RECOVERY =================
  saveGameState(immediate = false) { this.persistence.saveGameState(immediate); }
  clearSavedGameState() { this.persistence.clearSavedGameState(); }
  restoreSavedGame() { return this.persistence.restoreSavedGame(); }

  handleContextRestored() {
    textureManager.disposeAll();
    disposePlanetaryCache();
    disposeMinecraftCache();
    this.board?.setMode?.(this.mode);
    this._forEachTile3D(this.tiles3D, (tile) => tile.buildGeometry());
    this.sceneManager?.resetCamera();
    this.isAnimating = false;
    this.showSpellToast(t('webgl_recovered_toast') || '⚡ Đã khôi phục WebGL!');
  }

  setGraphicsQuality(quality) {
    this.graphicsQuality = quality;
    setTileGraphicsQuality(quality);
    document.body.classList.toggle('graphics-low', quality === 'low');
    this.targetFps = quality === 'low' ? '30' : quality === 'medium' ? '60' : '120';
    safeStorageSet('3d2048_graphics_quality', quality);
    safeStorageSet('3d2048_target_fps', this.targetFps);
    if (this.graphicsSelect && this.graphicsSelect.value !== quality) this.graphicsSelect.value = quality;
    this.sceneManager?.setGraphicsQuality?.(quality);
    const labelKey = quality === 'high' ? 'graphics_high' : quality === 'medium' ? 'graphics_medium' : 'graphics_low';
    this.showSpellToast(`🎮 ${t(labelKey) || quality.toUpperCase()}`);
    this.registerInteraction();
  }

  reactBoardToMove(direction) {
    if (this.graphicsQuality !== 'high' || !this.board?.group) return;
    gsap.killTweensOf(this.board.group.rotation);
    const tiltX = direction === 'up' ? -0.007 : direction === 'down' ? 0.007 : 0;
    const tiltZ = direction === 'left' ? -0.007 : direction === 'right' ? 0.007 : 0;
    if (!tiltX && !tiltZ) return;
    gsap.to(this.board.group.rotation, {
      x: tiltX,
      z: tiltZ,
      duration: 0.05,
      ease: 'power2.out',
      onComplete: () => gsap.to(this.board.group.rotation, { x: 0, y: 0, z: 0, duration: 0.12, ease: 'power2.out' })
    });
  }

  // ================= CORE GAMEPLAY LOOP & MOVE PIPELINE =================
  startNewGame(checkSaved = false) {
    if (!this.gameLogic || !this.sceneManager || !this.board) return;
    this._moveToken++;
    if (this._animWatchdog) {
      clearTimeout(this._animWatchdog);
      this._animWatchdog = null;
    }
    this._activeMoveContext = null;
    this.moveQueue.length = 0;
    this.aiBot?.stop();
    this.hideModal();
    this.spells.exitRescueMode(false);
    this.spells.cancelSwapMode(null);
    this.spells.cancelDestroyMode(null);
    this.isAnimating = false;
    this.recentMoves = [];

    if (checkSaved && this.restoreSavedGame()) {
      this.hudEffects.playBoardEntrance(true);
      this.isAnimating = false;
      return;
    }

    this.clearSavedGameState();
    this.moveCount = 0;
    this.matchStartTime = Date.now();
    this.elapsedSeconds = 0;
    this.maxTileValue = 2;
    this.mergeCount = 0;
    this.mergeTierCounts = {};
    this.celebratedMilestones.clear();

    this.cleanAllSceneTiles();
    this.tiles3D = this.createEmptyTileGrid();
    this.particleSystem.clear();
    this.gameLogic.reset();
    this.gameLogic.gameOver = false;
    this.rushTime = 25.0;
    this.rushElapsed = 0.0;
    this.rushLevel = 1;
    this.gameLogic.setOverdriveMode(this.isOverdriveMode);
    this.updateOverdriveHUD();
    this.gameLogic.rushLevel = 1;
    this.updateRushHeatBadge();
    this.updateScoreUI();
    this.updateSpellUI();
    this.hudEffects._lastDangerEmpty = null;

    this.spawnTile(0);
    this.spawnTile(0.09);
    this.updateDailyStreakUI();
    this.updateStreakFeverUI();
    this.updateDangerState();
    this.hudEffects.playBoardEntrance(false);

    if (this.isBossRaid && this.bossManager) this.bossManager.startRaid();
    this.saveGameState();
    this.isAnimating = false;
  }

  spawnSpecificTile(l, r, c, value, delay = 0, isWildcard = false) {
    const tile3D = new Tile3D(l, r, c, value, this.sceneManager.scene, this.currentShape, false, 0, isWildcard);
    this.tiles3D[l][r][c] = tile3D;
    this.gameLogic.setTile(l, r, c, { value, id: tile3D.id, isBomb: false, bombCountdown: 0, isWildcard });
    tile3D.spawnAnimation(delay);
    return tile3D;
  }

  spawnTile(delay = 0) {
    const spawnInfo = this.gameLogic.getRandomSpawnInfo();
    if (!spawnInfo) return null;
    const { l, r, c, value, isBomb, bombCountdown, isWildcard } = spawnInfo;
    const tile3D = new Tile3D(l, r, c, value, this.sceneManager.scene, this.currentShape, isBomb, bombCountdown, isWildcard);
    this.tiles3D[l][r][c] = tile3D;
    this.gameLogic.setTile(l, r, c, { value, id: tile3D.id, isBomb, bombCountdown, isWildcard });
    tile3D.spawnAnimation(delay);
    if (this.mode === '3x3x3' && typeof this.sliceMode === 'number') tile3D.setSliceDim(l !== this.sliceMode);
    if (isBomb) soundManager.playBombTick();
    this.questManager?.recordTileDiscovery(isWildcard ? 'wildcard' : (isBomb ? 'bomb' : value));
    return tile3D;
  }

  addRushTime(seconds) {
    this.rushTime = Math.min(this.maxRushTime, this.rushTime + seconds);
    soundManager.playTimeBonus();
    if (this.rushFloatingContainer) {
      const el = document.createElement('div');
      el.className = 'floating-time-bonus';
      el.textContent = `+${seconds.toFixed(1)}s`;
      this.rushFloatingContainer.appendChild(el);
      setTimeout(() => el.remove(), 900);
    }
  }

  updateRushHeatBadge() {
    const badge = document.getElementById('rush-heat-badge');
    if (!badge) return;
    const rate = 1.0 + ((this.rushLevel || 1) - 1) * 0.25;
    badge.textContent = `x${rate.toFixed(2)}`;
    badge.className = `rush-heat-badge heat-lvl-${this.rushLevel || 1}`;
  }

  reconcileSceneTiles(...args) { return reconcileSceneTiles.call(this, ...args); }
  settleInFlightAnimations(...args) { return settleInFlightAnimations.call(this, ...args); }
  _disposeUnmergedSources(...args) { return _disposeUnmergedSources.call(this, ...args); }
  _prepareMoveSlides(...args) { return _prepareMoveSlides.call(this, ...args); }
  _processMoveMerges(...args) { return _processMoveMerges.call(this, ...args); }
  _handleNoMovesOutcome(...args) { return _handleNoMovesOutcome.call(this, ...args); }
  _armMoveWatchdog(...args) { return _armMoveWatchdog.call(this, ...args); }
  _showVictoryModal(...args) { return _showVictoryModal.call(this, ...args); }
  async handleMove(...args) { return handleMove.call(this, ...args); }

  triggerGameOverModal(customMessage) {
    if (this.isRescueMode) this.spells.exitRescueMode(false);
    this.gameLogic.gameOver = true;
    this.updateDangerState();
    this.updateStreakFeverUI();
    this.isAnimating = false;
    this.aiBot?.stop();
    if (this.isBossRaid && this.bossManager) this.bossManager.isDefeated = true;
    soundManager.playGameOver();
    this.clearSavedGameState();

    this._isLastModalVictory = false;
    const msg = customMessage || `${t('modal_gameover_msg')}\n${t('score')}: ${this.gameLogic.score.toLocaleString()}`;
    this.showModal({
      title: t('modal_gameover_title') || 'HẾT NƯỚC ĐI!',
      message: msg,
      primaryText: t('modal_btn_retry') || '🔥 Chơi Lại',
      secondaryText: t('modal_btn_new_game') || 'Ván Mới',
      isVictory: false,
      onPrimary: () => {
        this.hideModal();
        this.isAnimating = false;
        this.startNewGame(false);
      },
      onSecondary: () => {
        this.hideModal();
        this.isAnimating = false;
        if (this.isBossRaid) this.toggleBossRaid();
        this.startNewGame(false);
      }
    });
  }

  showModal({ title, message, primaryText, secondaryText, isVictory = false, onPrimary, onSecondary }) {
    this._isLastModalVictory = isVictory;
    this.hudEffects.rollMemeReaction(isVictory);
    if (title) this.modalTitle.textContent = title;
    this.modalMessage.textContent = message;

    const totalSecs = Math.max(1, Math.round((Date.now() - this.matchStartTime) / 1000));
    const mins = String(Math.floor(totalSecs / 60)).padStart(2, '0');
    const secs = String(totalSecs % 60).padStart(2, '0');
    const setStat = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    setStat('modal-stat-time', `${mins}:${secs}`);
    setStat('modal-stat-moves', `${this.moveCount}`);
    setStat('modal-stat-apm', ((this.moveCount / totalSecs) * 60).toFixed(1));
    setStat('modal-stat-max-tile', `${this.maxTileValue}`);

    const setBtnLabel = (btn, text) => {
      const sp = btn.querySelector('span');
      if (sp) sp.textContent = text;
      else btn.textContent = text;
    };
    setBtnLabel(this.modalBtnPrimary, primaryText || t('modal_btn_continue'));
    this.modalBtnPrimary.onclick = (e) => {
      e?.stopPropagation();
      this.hideModal();
      this.isAnimating = false;
      onPrimary?.();
    };

    if (secondaryText) {
      setBtnLabel(this.modalBtnSecondary, secondaryText);
      this.modalBtnSecondary.style.display = 'inline-flex';
      this.modalBtnSecondary.onclick = (e) => {
        e?.stopPropagation();
        this.hideModal();
        this.isAnimating = false;
        onSecondary?.();
      };
    } else {
      this.modalBtnSecondary.style.display = 'none';
    }

    this.modalOverlay.style.setProperty('display', 'flex', 'important');
    this.modalOverlay.style.setProperty('pointer-events', 'auto', 'important');
    this.modalOverlay.classList.add('active');
  }

  hideModal() {
    this.modalOverlay.classList.remove('active');
    this.modalOverlay.style.setProperty('pointer-events', 'none', 'important');
    setTimeout(() => {
      if (!this.modalOverlay.classList.contains('active')) {
        this.modalOverlay.style.setProperty('display', 'none', 'important');
      }
    }, 240);
    this.isAnimating = false;
  }

  updateTelemetryAndStats() {
    this.telemetry.updateStats();
  }

  _tickRushTimer(delta) {
    if (!this.isRushMode || this.gameLogic.gameOver || this.isRescueMode || this.isAnyModalOpen()) return;
    this.rushElapsed = (this.rushElapsed || 0) + delta;
    const level = Math.min(6, Math.floor(this.rushElapsed / 25.0) + 1);
    if (level !== this.rushLevel) {
      this.rushLevel = level;
      this.gameLogic.rushLevel = level;
      const rate = (1.0 + (level - 1) * 0.25).toFixed(2);
      soundManager.playMilestoneUnlock(level * 128);
      this.showSpellToast((t('rush_heat_up_toast') || '🔥 Cấp {lvl}: x{rate}').replace('{lvl}', level).replace('{rate}', rate), true);
      this.updateRushHeatBadge();
    }

    this.rushTime -= delta * (1.0 + (this.rushLevel - 1) * 0.25);
    if (this.rushTime > 0) return;

    this.rushTime = 0;
    if (this.rushTimerEl) {
      this.rushTimerEl.textContent = '0.0s';
      this.rushTimerEl.style.color = '#ff3838';
      this.rushTimerEl.classList.remove('urgent-pulse');
    }
    if (this.rushProgressBar) {
      this.rushProgressBar.style.width = '0%';
      this.rushProgressBar.style.background = '#ff3838';
    }
    this.spells.cancelSwapMode(null);
    this.spells.cancelDestroyMode(null);
    this.gameLogic.gameOver = true;
    this.aiBot?.stop();
    this.clearSavedGameState();
    this.isAnimating = false;
    soundManager.playGameOver();

    const msg = (t('rush_gameover_msg') || 'Hết giờ!\nĐiểm: {score}').replace('{score}', this.gameLogic.score.toLocaleString());
    this.showModal({
      title: t('rush_gameover_title') || '⏱️ HẾT GIỜ!',
      message: msg,
      primaryText: t('rush_btn_retry') || '⚡ Đua Lại',
      secondaryText: t('rush_btn_exit') || 'Thoát Rush',
      onPrimary: () => this.startNewGame(false),
      onSecondary: () => {
        if (this.isRushMode) this.toggleRushMode(false);
        this.startNewGame(false);
      }
    });
  }

  animate(timestamp = performance.now()) {
    this._rafId = requestAnimationFrame(this._boundAnimate || (this._boundAnimate = (ts) => this.animate(ts)));
    if (document.hidden) return;
    if (this.questManager?.modal?.classList.contains('active')) return;

    const modalOpen = this.isAnyModalOpen();
    const isIdle = !modalOpen && !this.isAnimating && !this.isRushMode && !this.isBossRaid &&
      !this.aiBot?.isRunning && !this.particleSystem?.activeCount && !this.sceneManager?.isAutoRotating &&
      (timestamp - this.lastUserInteraction > 4000);
    const isStaticIdle = isIdle && !this.sceneManager?.starfield?.visible &&
      (this.currentShape === 'rounded_cube' || (this.currentShape === 'minecraft_evolution' && this.maxTileValue < 2048));
    const desiredFps = modalOpen ? 10 : isStaticIdle ? 15 : isIdle ? 30 : (this.targetFps === '30' ? 30 : this.targetFps === '60' ? 60 : 120);
    const interval = 1000 / desiredFps;
    const elapsed = timestamp - this.lastRenderTimestamp;
    if (elapsed < interval - 1.5) return;
    this.lastRenderTimestamp = timestamp - (elapsed % interval);

    const delta = Math.min(this.clock.getDelta(), 0.05);
    this._elapsedTime += delta;
    this._tickRushTimer(delta);

    const grid = this.tiles3D;
    const reduced = this.reduceMotion || document.body.classList.contains('reduce-motion');
    for (let l = 0; l < grid.length; l++) {
      for (let r = 0; r < grid[l].length; r++) {
        for (let c = 0; c < grid[l][r].length; c++) {
          const tile = grid[l][r][c];
          if (tile && !tile._disposed) tile.update(delta, timestamp, reduced);
        }
      }
    }
    this.frameCount++;
    this.lastFrameTime = delta * 1000;
    this.bossManager?.update(delta, this._elapsedTime);
    if (this.trophyMascot) this.trophyMascot.rotation.y += delta * 0.9;
    if (this.bossTrophyMascot) this.bossTrophyMascot.rotation.y -= delta * 0.72;
    this.particleSystem.update(delta);
    this.board?.syncContactShadows?.(grid);
    this.sceneManager.render(this._elapsedTime);
  }

  dispose() {
    if (this._rafId) { cancelAnimationFrame(this._rafId); this._rafId = null; }
    if (this.telemetryInterval) { clearInterval(this.telemetryInterval); this.telemetryInterval = null; }
    if (this._animWatchdog) { clearTimeout(this._animWatchdog); this._animWatchdog = null; }
    this.aiBot?.stop?.();
    this.inputManager?.dispose?.();
    this.hudEffects?.dispose?.();
    this.questManager?.flushTilepediaSave?.();
    this.bossManager?.dispose?.();
    this.boss3D?.dispose?.();
    this.ghostPreview?.dispose?.();
    this.cleanAllSceneTiles();
    this.board?._clearBoardChildren?.();
    this.particleSystem?.dispose?.();
    this.sceneManager?.dispose?.();
    textureManager.disposeAll();
    disposePlanetaryCache();
    disposeMinecraftCache();
  }
}

function initGame() {
  if (window.gameApp) return;
  try {
    window.gameApp = new GameApp();
    console.log('✅ 3D 2048 GameApp Initialized Successfully');
  } catch (err) {
    console.error('CRITICAL GameApp Init Error:', err);
    window.__initError = { message: err.message, stack: err.stack, name: err.name };
  }
}

if (document.getElementById('canvas-container')) {
  initGame();
} else {
  window.addEventListener('DOMContentLoaded', initGame);
  window.addEventListener('load', initGame);
}
