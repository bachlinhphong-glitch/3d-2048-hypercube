import gsap from 'gsap';
import { soundManager } from './sound.js';
import { i18n, t, setLanguage, getCurrentLanguage } from './i18n.js';
import {
  SHAPE_OPTIONS,
  SHAPE_NAMES,
  SHAPE_I18N_KEYS,
  MODE_CONFIRM_CONFIGS,
  safeStorageGet,
  safeStorageSet
} from './uiConfig.js';

export function initUI() {
  this.scoreEl = document.getElementById('score-val');
  this.bestScoreEl = document.getElementById('best-val');
  this.scoreBadge = document.getElementById('score-badge');
  this.streakFeverPillEl = document.getElementById('streak-fever-pill');
  this.streakCountTextEl = document.getElementById('streak-count-text');
  this.feverModeTagEl = document.getElementById('fever-mode-tag');
  this.fpsEl = document.getElementById('fps-counter');

  this.modalOverlay = document.getElementById('modal-overlay');
  this.modalTitle = document.getElementById('modal-title');
  this.modalMessage = document.getElementById('modal-message');
  this.modalBtnPrimary = document.getElementById('modal-btn-primary');
  this.modalBtnSecondary = document.getElementById('modal-btn-secondary');
  this.modalMemeWrap = document.getElementById('modal-meme-wrap');
  this.modalMemeImg = document.getElementById('modal-meme-img');
  this.modalMemeBadge = document.getElementById('modal-meme-badge');
  this.modalMemeQuote = document.getElementById('modal-meme-quote');
  this._isLastModalVictory = false;

  this.modalMemeWrap?.addEventListener('click', () => this.hudEffects.rollMemeReaction(this._isLastModalVictory));
  if (this.modalOverlay) {
    this.modalOverlay.style.display = 'none';
    this.modalOverlay.style.pointerEvents = 'none';
  }

  this.rushPanel = document.getElementById('rush-panel');
  this.rushTimerEl = document.getElementById('rush-timer-val');
  this.rushProgressBar = document.getElementById('rush-progress-bar');
  this.rushToggleBtn = document.getElementById('btn-toggle-rush');
  this.rushFloatingContainer = document.getElementById('rush-floating-fx');

  i18n.applyToDOM();
  document.getElementById('btn-new-game')?.addEventListener('click', () => this.startNewGame(false));

  this.initZenMode();
  this.initCameraLock();
  this._initModalsAndLangUI();
  this._initAudioUI();
  this._initModesUI();
  this._initShapeDropdownUI();
  this._initThemeAndDpadUI();
  this._initSpellsAndLifecycleUI();
}

export function _initModalsAndLangUI() {
  const settingsModal = document.getElementById('settings-modal');
  const closeSettings = () => this._closeOverlayModal(settingsModal, 220);
  document.getElementById('btn-settings-toggle')?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (settingsModal) {
      settingsModal.style.display = 'flex';
      settingsModal.classList.add('active');
    }
  });
  document.getElementById('btn-close-settings')?.addEventListener('click', (e) => {
    e.stopPropagation();
    closeSettings();
  });
  settingsModal?.addEventListener('click', (e) => {
    if (e.target === settingsModal) closeSettings();
  });

  document.getElementById('btn-rescue-giveup')?.addEventListener('click', (e) => {
    e.stopPropagation();
    this.registerInteraction();
    this.spells.giveUpFromRescueMode();
  });

  const gameTitleLogo = document.querySelector('.game-title');
  if (gameTitleLogo) {
    let logoClicks = 0;
    let lastLogoClick = 0;
    gameTitleLogo.addEventListener('click', (e) => {
      e.stopPropagation();
      this.registerInteraction();
      const now = performance.now();
      if (now - lastLogoClick > 2500) logoClicks = 0;
      lastLogoClick = now;
      logoClicks++;
      soundManager.playClick();
      soundManager.triggerHaptic('click');
      gsap.killTweensOf(gameTitleLogo);
      gsap.fromTo(gameTitleLogo, { scale: 0.88, rotate: logoClicks % 2 === 0 ? 6 : -6 }, { scale: 1, rotate: 0, duration: 0.28, ease: 'back.out(2)' });
      if (logoClicks >= 5) {
        logoClicks = 0;
        soundManager.triggerHaptic('win');
      }
    });
  }

  const welcomeModal = document.getElementById('welcome-modal');
  const dontShowCheckbox = document.getElementById('welcome-dont-show-checkbox');
  const closeWelcome = () => {
    if (!welcomeModal) return;
    if (dontShowCheckbox?.checked) safeStorageSet('3d2048_welcome_seen', 'true');
    this._closeOverlayModal(welcomeModal, 250);
    soundManager.playClick();
  };
  document.getElementById('btn-help-toggle')?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!welcomeModal) return;
    welcomeModal.style.display = 'flex';
    requestAnimationFrame(() => welcomeModal.classList.add('active'));
    soundManager.playClick();
  });
  document.getElementById('welcome-modal-close')?.addEventListener('click', (e) => { e.stopPropagation(); closeWelcome(); });
  document.getElementById('welcome-modal-start-btn')?.addEventListener('click', (e) => { e.stopPropagation(); closeWelcome(); });
  welcomeModal?.addEventListener('click', (e) => { if (e.target === welcomeModal) closeWelcome(); });

  const updateWelcomeLangActive = (lang) => {
    document.querySelectorAll('.welcome-lang-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-lang') === lang);
    });
  };
  updateWelcomeLangActive(getCurrentLanguage());
  document.querySelectorAll('.welcome-lang-btn').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const lang = btn.getAttribute('data-lang');
      setLanguage(lang);
      updateWelcomeLangActive(lang);
      const langSelect = document.getElementById('select-lang');
      if (langSelect) langSelect.value = lang;
      soundManager.playClick();
    });
  });

  const langSelect = document.getElementById('select-lang');
  if (langSelect) {
    langSelect.value = getCurrentLanguage();
    langSelect.addEventListener('change', (e) => {
      setLanguage(e.target.value);
      this.updateDynamicLanguageTexts();
    });
  }
  window.addEventListener('languageChanged', (e) => {
    updateWelcomeLangActive(e.detail?.lang || getCurrentLanguage());
    this.updateDynamicLanguageTexts();
    this.updateStreakFeverUI();
    this.updateDailyStreakUI();
  });
}

export function _initAudioUI() {
  const muteBtn = document.getElementById('btn-sound-toggle');
  const bgmBtn = document.getElementById('btn-bgm-toggle');
  const bgmLabel = document.getElementById('label-bgm');

  if (muteBtn) {
    const sfxLabel = document.getElementById('label-sfx');
    const syncMuteUI = (isMuted) => {
      if (sfxLabel) sfxLabel.textContent = isMuted ? t('btn_sfx_off') : t('btn_sfx');
      muteBtn.classList.toggle('muted', isMuted);
    };
    syncMuteUI(soundManager.muted);
    muteBtn.addEventListener('click', () => {
      const isMuted = soundManager.toggleMute();
      syncMuteUI(isMuted);
      if (isMuted && bgmBtn) {
        if (bgmLabel) bgmLabel.textContent = t('btn_bgm_off');
        bgmBtn.classList.remove('active');
      }
    });
  }

  if (bgmBtn) {
    const bgmStorage = safeStorageGet('3d2048_bgm');
    const isBgmActive = !soundManager.muted && (bgmStorage === null || bgmStorage === 'true');
    if (bgmLabel) bgmLabel.textContent = isBgmActive ? t('btn_bgm_on') : t('btn_bgm_off');
    bgmBtn.classList.toggle('active', isBgmActive);

    bgmBtn.addEventListener('click', () => {
      if (soundManager.muted) {
        this.showSpellToast(t('btn_sfx_off') || '🔇 Tắt âm');
        return;
      }
      const isPlaying = soundManager.toggleBGM();
      if (bgmLabel) bgmLabel.textContent = isPlaying ? t('btn_bgm_on') : t('btn_bgm_off');
      bgmBtn.classList.toggle('active', isPlaying);
      safeStorageSet('3d2048_bgm', isPlaying ? 'true' : 'false');
      const track = soundManager.getBGMTrack();
      const trackName = t(`bgm_track_${track.id}`) || track.name;
      this.showSpellToast(isPlaying ? `🎵 ${t('btn_bgm')}: ON (${trackName})` : `🔇 ${t('btn_bgm')}: OFF`);
      this.registerInteraction();
    });
  }

  const sfxProfileSelect = document.getElementById('select-sfx-profile');
  if (sfxProfileSelect) {
    sfxProfileSelect.value = soundManager.sfxProfile || 'water';
    sfxProfileSelect.addEventListener('change', (e) => {
      soundManager.setSFXProfile(e.target.value);
      const label = sfxProfileSelect.options[sfxProfileSelect.selectedIndex].text;
      this.showSpellToast(`🔊 ${label}`);
      soundManager.playMerge(16, 1);
      this.registerInteraction();
    });
  }

  const bgmTrackSelect = document.getElementById('select-bgm-track');
  if (bgmTrackSelect) {
    bgmTrackSelect.value = String(soundManager.currentBgmTrack);
    bgmTrackSelect.addEventListener('change', (e) => {
      const track = soundManager.setBGMTrack(parseInt(e.target.value, 10));
      this.showSpellToast(`🎵 ${t(`bgm_track_${track.id}`) || track.name}`);
      this.registerInteraction();
    });
  }

  const bindSlider = (id, labelId, initial, onInput, onChange) => {
    const el = document.getElementById(id);
    const lbl = document.getElementById(labelId);
    if (!el) return;
    el.value = initial;
    if (lbl) lbl.textContent = `${initial}%`;
    el.addEventListener('input', (e) => {
      const val = parseInt(e.target.value, 10);
      onInput(val);
      if (lbl) lbl.textContent = `${val}%`;
    });
    if (onChange) el.addEventListener('change', onChange);
  };
  bindSlider('slider-sfx-volume', 'label-sfx-vol-val', Math.round((soundManager.sfxVolume ?? 0.8) * 100), (v) => soundManager.setSFXVolume(v), () => soundManager.playSlide());
  bindSlider('slider-bgm-volume', 'label-bgm-vol-val', Math.round((soundManager.bgmVolume ?? 0.5) * 100), (v) => soundManager.setBGMVolume(v));
}

export function _initModesUI() {
  const aiSpeedSelect = document.getElementById('select-ai-speed');
  if (aiSpeedSelect) {
    aiSpeedSelect.value = String(this.aiBot?.intervalMs || 220);
    aiSpeedSelect.addEventListener('change', (e) => {
      this.aiBot?.setSpeed(parseInt(e.target.value, 10));
      this.showSpellToast(`🤖 ${aiSpeedSelect.options[aiSpeedSelect.selectedIndex].text}`);
    });
  }

  document.getElementById('btn-share-score')?.addEventListener('click', () => this.shareScore());
  document.getElementById('modal-btn-share')?.addEventListener('click', () => this.shareScore());
  document.getElementById('modal-btn-copy-emoji')?.addEventListener('click', () => this.shareManager.copyEmojiGridSummary());

  this.dailyStreak.initUI();

  const modeWrapper = document.getElementById('mode-dropdown-wrapper');
  const modeTrigger = document.getElementById('btn-mode-trigger');
  const modeMenu = document.getElementById('mode-glass-menu');
  const modeLabel = document.getElementById('mode-trigger-label');
  const closeModeMenu = () => {
    modeWrapper?.classList.remove('open');
    modeMenu?.classList.remove('open');
    modeMenu?.style.setProperty('display', 'none', 'important');
    modeTrigger?.setAttribute('aria-expanded', 'false');
  };
  this._closeModeMenu = closeModeMenu;
  this.syncModeTriggerUI = () => {
    if (!modeTrigger || !modeLabel) return;
    modeTrigger.classList.toggle('active-rush', !!this.isRushMode);
    modeTrigger.classList.toggle('active-boss', !!this.isBossRaid);
    if (this.isBossRaid) modeLabel.textContent = t('btn_boss_active') || 'BOSS';
    else if (this.isRushMode) modeLabel.textContent = t('btn_rush') || 'RUSH';
    else modeLabel.textContent = t('mode_menu_label') || 'Chế độ';
  };

  modeTrigger?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (modeWrapper?.classList.contains('open')) {
      closeModeMenu();
    } else {
      this._closeShapeMenu?.();
      modeMenu?.classList.toggle('light-theme', this.currentTheme === 'gentle_light');
      modeWrapper?.classList.add('open');
      modeMenu?.classList.add('open');
      modeMenu?.style.setProperty('display', 'flex', 'important');
      modeTrigger.setAttribute('aria-expanded', 'true');
    }
    soundManager.playClick();
  });

  document.addEventListener('click', (e) => {
    if (modeWrapper?.classList.contains('open') && !modeWrapper.contains(e.target)) closeModeMenu();
  });

  document.getElementById('btn-toggle-boss')?.addEventListener('click', () => {
    closeModeMenu();
    this.handleBossToggleClick();
  });
  this.rushToggleBtn?.addEventListener('click', () => {
    closeModeMenu();
    this.handleRushToggleClick();
  });
  this.syncModeTriggerUI();

  if (window.location.search.includes('debug')) {
    window.addEventListener('keydown', (e) => {
      if (!e.altKey || !(e.code === 'KeyB' || e.key === 'b' || e.key === 'B')) return;
      e.preventDefault();
      if (!this.isBossRaid) {
        this.activateBossModeWithCleanReset();
        return;
      }
      const nextP = this.bossManager.cyclePhaseForTest();
      if (nextP === 4) {
        this.cleanAllSceneTiles();
        this.tiles3D = this.createEmptyTileGrid();
        this.gameLogic.reset();
        this.spawnSpecificTile(0, 0, 0, 1024);
        this.spawnSpecificTile(0, 0, 1, 1024);
      }
      this.showSpellToast(`Boss Phase ${nextP}`);
    });
  }

  this.setupModeConfirmModal();

  const aiBtn = document.getElementById('btn-ai-toggle');
  if (aiBtn) {
    aiBtn.addEventListener('click', () => {
      const isRunning = this.aiBot.toggle();
      this.showSpellToast(isRunning ? t('toast_ai_start') : t('toast_ai_stop'));
      this.registerInteraction();
    });
    if (this.aiBot) {
      this.aiBot.onStatusChange = (running) => {
        aiBtn.classList.toggle('active', running);
        const textEl = aiBtn.querySelector('.btn-text');
        if (textEl) textEl.textContent = running ? t('btn_ai_active') : t('btn_ai');
        if (running && this.bossManager && this.isBossRaid) this.bossManager.usedAIBot = true;
      };
    }
  }

  const modeSelect = document.getElementById('select-mode');
  if (modeSelect) {
    modeSelect.value = this.mode;
    modeSelect.addEventListener('change', (e) => this.switchDimensionMode(e.target.value));
  }

  this.updateDpadLayerDock();
  const sliceControls = document.getElementById('slice-controls');
  if (sliceControls) sliceControls.style.display = this.mode === '3x3x3' ? 'flex' : 'none';
}

export function _initShapeDropdownUI() {
  const shapeSelect = document.getElementById('select-shape');
  if (shapeSelect) {
    const selectFrag = document.createDocumentFragment();
    for (const opt of SHAPE_OPTIONS) {
      const el = document.createElement('option');
      el.value = opt.value;
      el.setAttribute('data-i18n', opt.i18nKey);
      el.textContent = t(opt.i18nKey) || opt.label;
      selectFrag.appendChild(el);
    }
    shapeSelect.replaceChildren(selectFrag);
    shapeSelect.value = this.currentShape;
    shapeSelect.addEventListener('change', (e) => this.switchTileShape(e.target.value));
  }

  const shapeTriggerBtn = document.getElementById('btn-shape-trigger');
  const shapeGlassMenu = document.getElementById('shape-glass-menu');
  const shapeDropdownWrapper = document.getElementById('shape-dropdown-wrapper');
  const shapeTriggerLabel = document.getElementById('shape-trigger-label');

  if (shapeTriggerLabel) {
    const shapeKey = SHAPE_I18N_KEYS[this.currentShape] || 'shape_auto';
    shapeTriggerLabel.setAttribute('data-i18n', shapeKey);
    shapeTriggerLabel.textContent = t(shapeKey) || SHAPE_NAMES[this.currentShape] || 'Tiến Hóa';
  }

  if (shapeTriggerBtn && shapeGlassMenu) {
    const menuFrag = document.createDocumentFragment();
    for (const opt of SHAPE_OPTIONS) {
      const item = document.createElement('div');
      const isSelected = opt.value === this.currentShape;
      item.className = isSelected ? 'apple-glass-menu-item active' : 'apple-glass-menu-item';
      item.setAttribute('role', 'option');
      item.setAttribute('aria-selected', isSelected ? 'true' : 'false');
      item.dataset.value = opt.value;
      item.setAttribute('data-i18n', opt.i18nKey);
      item.textContent = t(opt.i18nKey) || opt.label;
      menuFrag.appendChild(item);
    }
    shapeGlassMenu.replaceChildren(menuFrag);

    const closeShapeMenu = () => {
      shapeDropdownWrapper?.classList.remove('open');
      shapeGlassMenu.classList.remove('open');
      shapeGlassMenu.style.setProperty('display', 'none', 'important');
      shapeTriggerBtn.setAttribute('aria-expanded', 'false');
    };
    this._closeShapeMenu = closeShapeMenu;

    shapeTriggerBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (shapeDropdownWrapper?.classList.contains('open') || shapeGlassMenu.classList.contains('open')) {
        closeShapeMenu();
      } else {
        this._closeModeMenu?.();
        shapeGlassMenu.classList.toggle('light-theme', this.currentTheme === 'gentle_light');
        shapeDropdownWrapper?.classList.add('open');
        shapeGlassMenu.classList.add('open');
        shapeGlassMenu.style.setProperty('display', 'flex', 'important');
        shapeTriggerBtn.setAttribute('aria-expanded', 'true');
      }
      soundManager.playClick();
    });

    shapeGlassMenu.querySelectorAll('.apple-glass-menu-item').forEach((item) => {
      item.addEventListener('click', (e) => {
        e.stopPropagation();
        this.switchTileShape(item.dataset.value);
        closeShapeMenu();
        soundManager.playClick();
      });
    });

    document.addEventListener('click', (e) => {
      if (shapeDropdownWrapper?.classList.contains('open') && !shapeDropdownWrapper.contains(e.target)) {
        closeShapeMenu();
      }
    });
  }
}

export function _initThemeAndDpadUI() {
  const themeSelect = document.getElementById('select-theme');
  const bgUploadInput = document.getElementById('bg-upload-input');
  if (themeSelect) {
    themeSelect.value = this.themePreference;
    themeSelect.addEventListener('change', (e) => {
      if (e.target.value === 'custom') {
        bgUploadInput?.click();
        return;
      }
      this.setThemePreference(e.target.value);
    });
  }
  if (bgUploadInput) {
    bgUploadInput.addEventListener('change', (e) => {
      const file = e.target.files[0];
      bgUploadInput.value = '';
      if (!file) {
        if (themeSelect) themeSelect.value = this.themePreference;
        return;
      }
      if (!file.type?.startsWith('image/')) {
        this.showSpellToast(t('bg_type_error') || 'Tệp ảnh không hợp lệ.');
        if (themeSelect) themeSelect.value = this.themePreference;
        return;
      }
      if (file.size > 10 * 1024 * 1024) {
        this.showSpellToast(t('bg_size_error') || 'Ảnh quá 10MB.');
        if (themeSelect) themeSelect.value = this.themePreference;
        return;
      }
      const reader = new FileReader();
      reader.onload = (ev) => {
        const img = new Image();
        img.onload = () => {
          const scale = Math.min(1, 1920 / Math.max(img.width, img.height));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
          let compressed = canvas.toDataURL('image/webp', 0.85);
          if (!compressed.startsWith('data:image/webp')) compressed = canvas.toDataURL('image/jpeg', 0.85);
          if (safeStorageSet('3d2048_custom_bg', compressed)) {
            this.setThemePreference('custom');
            this.showSpellToast(t('bg_applied_toast') || '🖼️ Đã đổi hình nền!');
          } else {
            this.showSpellToast(t('bg_size_error') || 'Bộ nhớ đầy.');
            if (themeSelect) themeSelect.value = this.themePreference;
          }
        };
        img.onerror = () => { if (themeSelect) themeSelect.value = this.themePreference; };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });
  }

  this.graphicsSelect = document.getElementById('select-graphics');
  if (this.graphicsSelect) {
    this.graphicsSelect.value = this.graphicsQuality;
    this.graphicsSelect.addEventListener('change', (e) => this.setGraphicsQuality(e.target.value));
  }

  const dpadSelect = document.getElementById('select-dpad');
  const dirPad = document.getElementById('dir-pad');
  const savedDpadMode = safeStorageGet('3d2048_dpad_mode', 'auto');
  const isTouchDevice = () =>
    /Android|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) ||
    Boolean(window.matchMedia?.('(pointer: coarse)').matches) ||
    (window.innerWidth || 800) <= 768;

  const applyDpadMode = (mode) => {
    if (!dirPad) return;
    dirPad.classList.remove('hide-dpad', 'force-show', 'device-touch-adapted', 'auto-hide-desktop');
    if (mode === 'visible') {
      dirPad.classList.add('force-show');
      if (isTouchDevice()) dirPad.classList.add('device-touch-adapted');
    } else {
      dirPad.classList.add('hide-dpad');
    }
  };

  if (dpadSelect) {
    dpadSelect.value = savedDpadMode;
    applyDpadMode(savedDpadMode);
    dpadSelect.addEventListener('change', (e) => {
      const mode = e.target.value;
      safeStorageSet('3d2048_dpad_mode', mode);
      applyDpadMode(mode);
      this.showSpellToast(`🎮 ${e.target.options[e.target.selectedIndex].text}`);
      this.registerInteraction();
    });
  } else {
    applyDpadMode(savedDpadMode);
  }

  let resizeDpadTimer = null;
  window.addEventListener('resize', () => {
    if (resizeDpadTimer) clearTimeout(resizeDpadTimer);
    resizeDpadTimer = setTimeout(() => {
      resizeDpadTimer = null;
      applyDpadMode(safeStorageGet('3d2048_dpad_mode', 'auto'));
    }, 150);
  });

  this.shareManager.setupModal();
}

export function _initSpellsAndLifecycleUI() {
  const recordActivity = () => {
    this.registerInteraction();
    this.hudEffects.dismissFirstSwipeGuide();
  };
  ['pointerdown', 'keydown', 'touchstart'].forEach((ev) => {
    window.addEventListener(ev, recordActivity, { passive: true });
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      this.saveGameState(true);
      this.questManager?.flushTilepediaSave?.();
      this.hiddenTimestamp = Date.now();
      soundManager.suspend();
    } else {
      if (this.hiddenTimestamp) {
        this.matchStartTime += Date.now() - this.hiddenTimestamp;
        this.hiddenTimestamp = null;
      }
      soundManager.resume();
      this.clock?.getDelta();
    }
  });
  window.addEventListener('beforeunload', () => {
    this.saveGameState(true);
    this.questManager?.flushTilepediaSave?.();
  });

  this.btnSpellHint = document.getElementById('btn-spell-hint');
  this.btnSpellUndo = document.getElementById('btn-spell-undo');
  this.btnSpellSwap = document.getElementById('btn-spell-swap');
  this.btnSpellDestroy = document.getElementById('btn-spell-destroy');
  this.badgeSpellHint = document.getElementById('badge-spell-hint');
  this.badgeSpellUndo = document.getElementById('badge-spell-undo');
  this.badgeSpellSwap = document.getElementById('badge-spell-swap');
  this.badgeSpellDestroy = document.getElementById('badge-spell-destroy');
  this.spellToastEl = document.getElementById('spell-toast');
  this.swapActionHud = document.getElementById('swap-action-hud');
  this.swapHudText = document.getElementById('swap-hud-text');
  this.swapHudPreview = document.getElementById('swap-hud-preview');
  this.swapTileATag = document.getElementById('swap-tile-a-tag');
  this.swapTileBTag = document.getElementById('swap-tile-b-tag');
  this.swapHudActionsConfirm = document.getElementById('swap-hud-actions-confirm');
  this.btnSwapHudConfirm = document.getElementById('btn-swap-hud-confirm');
  this.btnSwapHudCancel = document.getElementById('btn-swap-hud-cancel');
  this.destroyActionHud = document.getElementById('destroy-action-hud');
  this.destroyHudText = document.getElementById('destroy-hud-text');
  this.destroyHudActionsConfirm = document.getElementById('destroy-hud-actions-confirm');
  this.btnDestroyHudCancel = document.getElementById('btn-destroy-hud-cancel');

  const bindSpellTap = (btn, handler) => {
    if (!btn) return;
    let lastTrigger = 0;
    let startX = 0;
    let startY = 0;
    let startTime = 0;
    let touchHandled = false;
    const trigger = (e) => {
      const now = performance.now();
      if (now - lastTrigger < 450) return;
      lastTrigger = now;
      if (e) {
        if (e.cancelable) e.preventDefault();
        e.stopPropagation();
      }
      handler();
    };
    btn.addEventListener('touchstart', (e) => {
      touchHandled = false;
      if (e.touches?.[0]) {
        startX = e.touches[0].clientX;
        startY = e.touches[0].clientY;
        startTime = performance.now();
      }
    }, { passive: true });
    btn.addEventListener('touchend', (e) => {
      const pt = e.changedTouches?.[0];
      if (pt && Math.abs(pt.clientX - startX) < 18 && Math.abs(pt.clientY - startY) < 18 && performance.now() - startTime < 600) {
        touchHandled = true;
        trigger(e);
      }
    }, { passive: false });
    btn.addEventListener('pointerup', (e) => {
      if (e.pointerType === 'mouse' && e.button === 0) trigger(e);
    });
    btn.addEventListener('click', (e) => {
      if (touchHandled) {
        touchHandled = false;
        if (e.cancelable) e.preventDefault();
        e.stopPropagation();
        return;
      }
      trigger(e);
    });
  };

  bindSpellTap(this.btnSwapHudConfirm, () => this.spells.confirmExecuteSwap());
  bindSpellTap(this.btnSwapHudCancel, () => this.spells.cancelSwapMode());
  bindSpellTap(this.btnDestroyHudCancel, () => this.spells.cancelDestroyMode());
  bindSpellTap(this.btnSpellHint, () => this.spells.handleSpellHint());
  bindSpellTap(this.btnSpellUndo, () => this.spells.handleSpellUndo());
  bindSpellTap(this.btnSpellSwap, () => this.spells.handleSpellSwap());
  bindSpellTap(this.btnSpellDestroy, () => this.spells.handleSpellDestroy());

  this.updateScoreUI();
  this.updateSpellUI();

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && this.closeTopActiveModal()) {
      e.preventDefault();
      e.stopPropagation();
    }
  });
  window.addEventListener('popstate', () => {
    if (this.isAnyModalOpen()) this.closeTopActiveModal();
  });
}


export function initZenMode() {
  const zenBtn = document.getElementById('btn-zen-mode');
  const zenToggleSwitch = document.getElementById('toggle-zen-ui');
  const applyZenUI = (active) => {
    if (zenBtn) {
      zenBtn.classList.toggle('active', active);
      zenBtn.setAttribute('aria-pressed', active ? 'true' : 'false');
    }
    if (zenToggleSwitch) zenToggleSwitch.checked = active;
  };

  if (safeStorageGet('3d2048_zen_mode') === 'true') {
    document.body.classList.add('zen-ui-mode');
    applyZenUI(true);
  }

  const toggleZen = () => {
    const active = document.body.classList.toggle('zen-ui-mode');
    safeStorageSet('3d2048_zen_mode', active ? 'true' : 'false');
    applyZenUI(active);
    this.showSpellToast(active ? t('zen_mode_on') : t('zen_mode_off'));
    soundManager?.playClick?.();
  };

  zenBtn?.addEventListener('click', (e) => { e.stopPropagation(); toggleZen(); });
  zenToggleSwitch?.addEventListener('change', toggleZen);

  const reduceMotionSwitch = document.getElementById('toggle-reduce-motion');
  if (reduceMotionSwitch) {
    reduceMotionSwitch.checked = this.reduceMotion;
    reduceMotionSwitch.addEventListener('change', (e) => {
      this.reduceMotion = e.target.checked;
      safeStorageSet('3d2048_reduce_motion', this.reduceMotion ? 'true' : 'false');
      document.body.classList.toggle('reduce-motion', this.reduceMotion);
      this.showSpellToast(`${t('setting_reduce_motion')}: ${this.reduceMotion ? 'ON' : 'OFF'}`);
      soundManager?.playClick?.();
    });
  }

  window.addEventListener('keydown', (e) => {
    if (e.key === 'F2') {
      e.preventDefault();
      toggleZen();
    }
  });
}

export function initCameraLock() {
  this.isCameraLocked = safeStorageGet('3d2048_camera_locked') === 'true';
  const lockBtn = document.getElementById('btn-camera-lock');
  const lockSwitch = document.getElementById('toggle-camera-lock');
  const mobileHintRotate = document.getElementById('hint-mobile-rotate-container');
  const mobileRotateText = document.getElementById('hint-mobile-rotate-text');

  const updateUI = (locked) => {
    if (lockBtn) {
      lockBtn.classList.toggle('locked', locked);
      lockBtn.setAttribute('aria-pressed', locked ? 'true' : 'false');
    }
    if (lockSwitch) lockSwitch.checked = locked;
    if (mobileHintRotate) {
      const unlockedIcon = mobileHintRotate.querySelector('.hint-icon-unlocked');
      const lockedIcon = mobileHintRotate.querySelector('.hint-icon-locked');
      if (unlockedIcon) unlockedIcon.style.display = locked ? 'none' : 'inline-block';
      if (lockedIcon) lockedIcon.style.display = locked ? 'inline-block' : 'none';
      if (mobileRotateText) {
        mobileRotateText.textContent = locked ? (t('hint_mobile_cam_locked') || 'Đã khóa góc') : (t('hint_mobile_rotate') || '2 ngón xoay');
      }
    }
    this.sceneManager?.setCameraLocked?.(locked);
  };

  updateUI(this.isCameraLocked);
  const toggleLock = () => {
    this.isCameraLocked = !this.isCameraLocked;
    safeStorageSet('3d2048_camera_locked', this.isCameraLocked ? 'true' : 'false');
    updateUI(this.isCameraLocked);
    this.showSpellToast(this.isCameraLocked ? t('camera_locked_toast') : t('camera_unlocked_toast'));
    soundManager?.playClick?.();
  };

  lockBtn?.addEventListener('click', (e) => { e.stopPropagation(); toggleLock(); });
  lockSwitch?.addEventListener('change', toggleLock);
  mobileHintRotate?.addEventListener('click', (e) => { e.stopPropagation(); toggleLock(); });
}


export function setupModeConfirmModal() {
  const modal = document.getElementById('mode-confirm-modal');
  if (!modal) return;
  const dontShowCheckbox = document.getElementById('mode-confirm-dont-show');
  const closeModal = () => this._closeOverlayModal(modal, 220);

  const closeBtn = document.getElementById('mode-confirm-close');
  const cancelBtn = document.getElementById('btn-mode-confirm-cancel');
  const startBtn = document.getElementById('btn-mode-confirm-start');
  if (closeBtn) closeBtn.onclick = closeModal;
  if (cancelBtn) cancelBtn.onclick = closeModal;
  modal.onclick = (e) => { if (e.target === modal) closeModal(); };
  if (startBtn) {
    startBtn.onclick = () => {
      const mode = modal.dataset.pendingMode;
      if (dontShowCheckbox?.checked) safeStorageSet(`3d2048_${mode}_confirm_skip`, 'true');
      safeStorageSet(`3d2048_${mode}_tutorial_seen`, 'true');
      closeModal();
      if (mode === 'boss') this.activateBossModeWithCleanReset();
      else if (mode === 'rush') this.activateRushModeWithCleanReset();
    };
  }
}

export function openModeConfirmModal(mode) {
  const modal = document.getElementById('mode-confirm-modal');
  const cfg = MODE_CONFIRM_CONFIGS[mode];
  if (!modal || !cfg) return;

  modal.dataset.pendingMode = mode;
  const setText = (id, text) => { const el = document.getElementById(id); if (el) el.textContent = text; };
  const dontShow = document.getElementById('mode-confirm-dont-show');
  if (dontShow) dontShow.checked = false;

  const warnTitle = modal.querySelector('.mode-warning-text strong');
  const warnDesc = modal.querySelector('.mode-warning-text span');
  const dontAskSpan = modal.querySelector('.mode-dont-ask span');
  const cancelSpan = document.querySelector('#btn-mode-confirm-cancel span');
  if (warnTitle) warnTitle.textContent = t('mode_warning_title');
  if (warnDesc) warnDesc.textContent = t('mode_warning_desc');
  if (dontAskSpan) dontAskSpan.textContent = t('mode_dont_ask');
  if (cancelSpan) cancelSpan.textContent = t('mode_btn_cancel');
  setText('mode-confirm-start-text', t('mode_btn_start'));

  setText('mode-confirm-title', t(cfg.titleKey));
  setText('mode-confirm-subtitle', t(cfg.subtitleKey));
  const iconBox = document.getElementById('mode-confirm-icon-box');
  if (iconBox) {
    iconBox.classList.toggle('rush', cfg.isRush);
    iconBox.innerHTML = cfg.iconSvg;
  }

  const isFirstTime = !safeStorageGet(`3d2048_${mode}_tutorial_seen`);
  document.getElementById('mode-tutorial-badge')?.classList.toggle('first-time', isFirstTime);
  setText('mode-tutorial-badge-text', isFirstTime ? t('mode_tutorial_badge_first') : t('mode_tutorial_badge'));

  const contentEl = document.getElementById('mode-tutorial-content');
  if (contentEl) {
    contentEl.innerHTML = cfg.rules.map(([bullet, titleKey, descKey, highlight]) => `
      <div class="mode-rule-item${highlight ? ' highlight' : ''}">
        <span class="mode-rule-bullet">${bullet}</span>
        <div><strong>${t(titleKey)}</strong> ${t(descKey)}</div>
      </div>`).join('');
  }

  const bodyEl = modal.querySelector('.mode-confirm-body');
  if (bodyEl) bodyEl.scrollTop = 0;

  soundManager.playClick();
  modal.style.display = 'flex';
  modal.classList.add('active');
}

export function updateDynamicLanguageTexts() {
  const confirmModal = document.getElementById('mode-confirm-modal');
  if (confirmModal?.classList.contains('active') && confirmModal.dataset.pendingMode) {
    this.openModeConfirmModal(confirmModal.dataset.pendingMode);
  }
  const bossText = document.querySelector('#btn-toggle-boss .btn-text');
  if (bossText) bossText.textContent = this.isBossRaid ? t('btn_boss_active') : t('btn_boss');
  const aiText = document.querySelector('#btn-ai-toggle .btn-text');
  if (aiText) aiText.textContent = this.aiBot?.isRunning ? t('btn_ai_active') : t('btn_ai');
  const sfxLabel = document.getElementById('label-sfx');
  if (sfxLabel) sfxLabel.textContent = soundManager.muted ? t('btn_sfx_off') : t('btn_sfx');
  const bgmLabel = document.getElementById('label-bgm');
  if (bgmLabel) bgmLabel.textContent = soundManager.bgmPlaying ? t('btn_bgm_on') : t('btn_bgm_off');
  const rushText = this.rushToggleBtn?.querySelector('.btn-text');
  if (rushText) rushText.textContent = t('btn_rush') || 'RUSH';
  this.syncModeTriggerUI?.();
  const mobileRotate = document.getElementById('hint-mobile-rotate-text');
  if (mobileRotate) mobileRotate.textContent = this.isCameraLocked ? (t('hint_mobile_cam_locked') || 'Đã khóa góc') : (t('hint_mobile_rotate') || '2 ngón xoay');
}

// ================= INPUT & D-PAD =================
