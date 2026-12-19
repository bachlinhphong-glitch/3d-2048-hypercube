import * as THREE from 'three';
import gsap from 'gsap';
import { getGridPosition } from './board.js';
import { soundManager } from './sound.js';
import { t, getCurrentLanguage } from './i18n.js';
import { createChampionsTrophyMesh, createBossTrophyMesh, disposeTrophyGroup } from './trophy.js';
import { GAME_OVER_MEMES } from './uiConfig.js';

export class HudEffectsManager {
  constructor(app) {
    this.app = app;
    this.firstSwipeGuideShown = false;
    this.firstSwipeGuideTimer = null;
    this._lastDangerEmpty = null;
    this._lastHeartbeatAt = 0;
    this._projVec = new THREE.Vector3();
    this._scorePool = [];
    this._scorePoolCursor = 0;
    this._viewW = window.innerWidth || 1280;
    this._viewH = window.innerHeight || 720;
    this._onResize = () => {
      this._viewW = window.innerWidth || 1280;
      this._viewH = window.innerHeight || 720;
    };
    window.addEventListener('resize', this._onResize, { passive: true });
  }

  detectInAppBrowser() {
    const ua = (navigator.userAgent || navigator.vendor || window.opera || '').toLowerCase();
    if (/zalo|telegram|fban|fbav|messenger|instagram|line|micromessenger|bytedance|tiktok|webview/i.test(ua)) {
      document.body.classList.add('in-app-browser');
    }
  }

  initFirstSwipeGuide() {
    if (this.firstSwipeGuideShown) return;
    this.firstSwipeGuideTimer = setTimeout(() => {
      if (this.app.moveCount === 0 && !this.firstSwipeGuideShown) {
        this.showFirstSwipeGuide();
      }
    }, 1400);
  }

  showFirstSwipeGuide() {
    const el = this.app.firstSwipeHandEl;
    if (this.firstSwipeGuideShown || this.app.moveCount > 0 || !el) return;
    this.firstSwipeGuideShown = true;
    el.classList.remove('hidden');
    el.removeAttribute('aria-hidden');
    gsap.killTweensOf(el);
    gsap.fromTo(el, { opacity: 0, scale: 0.8 }, { opacity: 1, scale: 1, duration: 0.45, ease: 'power2.out' });
  }

  dismissFirstSwipeGuide() {
    if (this.firstSwipeGuideTimer) {
      clearTimeout(this.firstSwipeGuideTimer);
      this.firstSwipeGuideTimer = null;
    }
    const el = this.app.firstSwipeHandEl;
    if (el && !el.classList.contains('hidden')) {
      gsap.killTweensOf(el);
      gsap.to(el, {
        opacity: 0,
        scale: 0.85,
        duration: 0.25,
        ease: 'power2.in',
        onComplete: () => {
          el.classList.add('hidden');
          el.setAttribute('aria-hidden', 'true');
        }
      });
    }
  }

  project3DToScreen(worldPosOrX, y, z) {
    if (!this.app.sceneManager?.camera) return null;
    const p = this._projVec;
    if (typeof worldPosOrX === 'number') p.set(worldPosOrX, y, z);
    else p.copy(worldPosOrX);
    p.project(this.app.sceneManager.camera);
    if (p.z > 1) return null;
    return {
      x: (p.x * 0.5 + 0.5) * this._viewW,
      y: (-(p.y * 0.5) + 0.5) * this._viewH
    };
  }

  spawnFloatingScore(text, screenPos, value = 4) {
    const host = this.app.floatingScoreContainer;
    if (!host || !screenPos) return;
    let el = this._scorePool[this._scorePoolCursor];
    if (!el || el.parentNode !== host) {
      el = document.createElement('div');
      el.style.left = '0px';
      el.style.top = '0px';
      host.appendChild(el);
      this._scorePool[this._scorePoolCursor] = el;
    }
    this._scorePoolCursor = (this._scorePoolCursor + 1) % 10;

    el.className = value >= 1024
      ? 'floating-score-item tier-gold'
      : value >= 256
        ? 'floating-score-item tier-magenta'
        : value >= 64
          ? 'floating-score-item tier-cyan'
          : 'floating-score-item';
    el.textContent = text;
    el.style.visibility = 'visible';

    const startX = screenPos.x + (Math.random() - 0.5) * 20;
    const startY = screenPos.y + (Math.random() - 0.5) * 10;
    gsap.killTweensOf(el);
    gsap.fromTo(el, { xPercent: -50, yPercent: -50, x: startX, y: startY, scale: 0.55, opacity: 1 }, {
      x: startX,
      y: startY - 52,
      scale: value >= 256 ? 1.4 : 1.15,
      opacity: 0,
      duration: 0.88,
      ease: 'power2.out',
      onComplete: () => { el.style.visibility = 'hidden'; }
    });
  }

  showComboCallout(count, screenPos = null) {
    const el = this.app.comboCalloutEl;
    if (!el) return;
    const cls = count <= 4 ? `combo-x${count}` : 'combo-x5';
    const text = count <= 4
      ? (t(`combo_${count}`) || `Combo x${count}`)
      : (t('combo_5') || 'Combo x{n}').replace('{n}', count);

    el.className = `combo-callout ${cls}`;
    el.textContent = text;
    el.classList.remove('hidden');
    el.removeAttribute('aria-hidden');
    el.style.left = screenPos ? `${screenPos.x}px` : '50%';
    el.style.top = screenPos ? `${screenPos.y - 32}px` : '145px';
    el.style.transform = 'translate(-50%, -50%)';

    gsap.killTweensOf(el);
    gsap.fromTo(el, { scale: 0.6, opacity: 1, y: 0 }, {
      scale: 1.25,
      opacity: 0,
      y: -48,
      duration: 0.95,
      ease: 'power2.out',
      onComplete: () => {
        el.classList.add('hidden');
        el.setAttribute('aria-hidden', 'true');
      }
    });
  }

  showMilestoneCelebration(value) {
    const app = this.app;
    if (app.aiBot?.isRunning) return;
    soundManager.playMilestoneUnlock(value);

    if (app.particleSystem) {
      const burstCount = value >= 1024 ? 4 : (value >= 256 ? 3 : 2);
      for (let b = 0; b < burstCount; b++) {
        app.particleSystem.burst(0, 1.2 + 0.4 * b, 0, value);
      }
    }

    const banner = app.milestoneBannerEl;
    if (!banner) return;
    const title = t('milestone_title') || 'Mốc mới!';
    const desc = (t('milestone_desc') || 'Đạt khối {val}!').replace('{val}', value);

    banner.innerHTML = `
      <div class="milestone-icon">🌟</div>
      <div class="milestone-body">
        <div class="milestone-title">${title}</div>
        <div class="milestone-desc">${desc}</div>
      </div>
      <div class="milestone-val">${value}</div>
    `;
    banner.classList.remove('hidden');
    banner.removeAttribute('aria-hidden');

    gsap.killTweensOf(banner);
    gsap.fromTo(banner, { y: -70, opacity: 0, scale: 0.85 }, { y: 0, opacity: 1, scale: 1, duration: 0.42, ease: 'back.out(1.8)' });
    gsap.to(banner, {
      y: -65,
      opacity: 0,
      scale: 0.9,
      duration: 0.38,
      delay: 2.2,
      ease: 'power2.in',
      onComplete: () => {
        banner.classList.add('hidden');
        banner.setAttribute('aria-hidden', 'true');
      }
    });
  }

  playBoardEntrance(isRestoring = false) {
    const app = this.app;
    if (!app.board?.group) return;

    if (app.hasInteracted) soundManager?.playGameStartEntrance?.();
    app.sceneManager?.playEntranceCameraSwoop?.(0.88);

    gsap.killTweensOf(app.board.group.position);
    gsap.killTweensOf(app.board.group.rotation);
    app.board.group.position.set(0, 0, 0);
    app.board.group.rotation.set(-0.08, 0.08, 0);
    gsap.to(app.board.group.rotation, { x: 0, y: 0, z: 0, duration: 0.85, ease: 'power3.out' });

    setTimeout(() => {
      app.sceneManager?.emitEntranceShockwave?.(app.mode === '3x3x3' ? 0xa855f7 : 0x00f0ff);
    }, 320);

    let delayStep = 0.16;
    app._forEachTile3D(app.tiles3D, (tile, l, r, c) => {
      if (!tile.group) return;
      const pos = getGridPosition(l, r, c);
      gsap.killTweensOf(tile.group.position);
      gsap.killTweensOf(tile.group.rotation);
      gsap.killTweensOf(tile.group.scale);
      tile.group.position.set(pos.x, pos.y, pos.z);
      tile.group.rotation.set(0, 0, 0);
      tile.group.scale.set(1, 1, 1);
      gsap.fromTo(tile.group.scale, { x: 0.65, y: 0.65, z: 0.65 }, {
        x: 1, y: 1, z: 1, duration: 0.24, delay: delayStep, ease: 'back.out(1.3)'
      });
      delayStep += isRestoring ? 0.05 : 0.14;
    });

    this.showEntranceToast(isRestoring);
  }

  showEntranceToast(isRestoring = false) {
    const app = this.app;
    if (isRestoring || app.isBossRaid || app.isRescueMode || !app.gameLogic?.hasValidMoves?.()) return;
    let flash = document.querySelector('.game-intro-flash');
    if (!flash) {
      flash = document.createElement('div');
      flash.className = 'game-intro-flash';
      document.body.appendChild(flash);
    }
    gsap.killTweensOf(flash);
    gsap.fromTo(flash, { opacity: 0.65 }, { opacity: 0, duration: 0.65, ease: 'power2.out' });

    document.querySelector('.game-entrance-toast')?.remove();
    const toast = document.createElement('div');
    toast.className = 'game-entrance-toast';

    let icon = '⚡';
    let title = isRestoring ? (t('welcome_back') || 'TRỞ LẠI') : (t('game_ready_callout') || 'SẴN SÀNG');
    let sub = app.mode === '3x3x3' ? (t('mode_3x3x3') || '3x3x3 3D') : (t('game_ready_sub') || 'Vuốt để gộp số');

    if (app.isBossRaid) {
      icon = '⚔️';
      title = 'BOSS RAID';
      sub = '4 Phase';
    } else if (app.isRushMode) {
      icon = '⚡';
      title = 'TIME RUSH';
      sub = '25s';
    }

    toast.innerHTML = `
      <span class="entrance-toast-icon">${icon}</span>
      <div class="entrance-toast-content">
        <div class="entrance-toast-title">${title}</div>
        <div class="entrance-toast-sub">${sub}</div>
      </div>
    `;
    document.body.appendChild(toast);

    gsap.fromTo(toast, { y: -60, opacity: 0, scale: 0.8 }, { y: 0, opacity: 1, scale: 1, duration: 0.55, ease: 'back.out(2.0)' });
    setTimeout(() => {
      gsap.to(toast, { y: -30, opacity: 0, scale: 0.9, duration: 0.4, ease: 'power2.in', onComplete: () => toast.remove() });
    }, 1500);
  }

  updateStreakFeverUI(justActivatedFever = false) {
    const app = this.app;
    const streak = app.gameLogic ? (app.gameLogic.mergeStreak || 0) : 0;
    const isFever = streak >= 5;
    document.body.classList.toggle('fever-active', isFever);

    if (app.streakFeverPillEl) {
      if (streak >= 2) {
        app.streakFeverPillEl.style.display = 'inline-flex';
        app.streakFeverPillEl.classList.toggle('is-fever', isFever);
        if (app.streakCountTextEl) app.streakCountTextEl.textContent = `${t('streak_label') || 'CHUỖI'} ×${streak}`;
        if (app.feverModeTagEl) {
          app.feverModeTagEl.style.display = isFever ? 'inline-flex' : 'none';
          app.feverModeTagEl.textContent = t('fever_badge_label') || 'FEVER x2';
        }
      } else {
        app.streakFeverPillEl.style.display = 'none';
        app.streakFeverPillEl.classList.remove('is-fever');
      }
    }

    if (justActivatedFever && !app.aiBot?.isRunning) {
      soundManager.playFeverActivate();
      app.showSpellToast(t('fever_activated_toast') || '🔥 FEVER x2 — Nhân đôi điểm!');
    }
  }

  updateDangerState() {
    const app = this.app;
    if (!app.gameLogic) return;
    const empty = app.gameLogic.getEmptyCellsCount();
    const isDanger = !app.gameLogic.gameOver && empty > 0 && empty <= 2 && !app.aiBot?.isRunning;

    document.body.classList.toggle('board-danger-pulse', isDanger);
    document.body.classList.toggle('danger-critical', isDanger && empty === 1);

    if (isDanger) {
      const now = performance.now();
      const entered = (this._lastDangerEmpty === null || this._lastDangerEmpty > 2) || (this._lastDangerEmpty === 2 && empty === 1);
      if (entered && (now - (this._lastHeartbeatAt || 0) > 1400)) {
        this._lastHeartbeatAt = now;
        soundManager.playHeartbeatPulse(empty === 1);
      }
    }
    this._lastDangerEmpty = empty;
  }

  rollMemeReaction(isVictory = false) {
    const app = this.app;
    if (!app.modalMemeWrap) return;

    let pool = GAME_OVER_MEMES.tier2;
    if (isVictory || app.maxTileValue >= 2048) pool = GAME_OVER_MEMES.victory;
    else if (app.maxTileValue < 128) pool = GAME_OVER_MEMES.tier1;
    else if (app.maxTileValue >= 512) pool = GAME_OVER_MEMES.tier3;

    const item = pool[Math.floor(Math.random() * pool.length)];
    if (!item) return;

    const lang = getCurrentLanguage();
    const fallbackTitle = isVictory ? t('modal_victory_title') : t('modal_gameover_title');
    if (app.modalMemeImg) app.modalMemeImg.src = item.img;
    if (app.modalMemeBadge) app.modalMemeBadge.textContent = lang === 'vi' ? item.badge : (isVictory ? '👑 GGWP' : '💀 GAME OVER');
    if (app.modalMemeQuote) {
      app.modalMemeQuote.style.display = lang === 'vi' ? 'block' : 'none';
      app.modalMemeQuote.textContent = `"${item.roast}"`;
    }
    if (app.modalTitle) app.modalTitle.textContent = lang === 'vi' ? item.title : fallbackTitle;

    const frame = document.getElementById('modal-meme-frame');
    if (frame) gsap.fromTo(frame, { scale: 0.82, rotate: -6 }, { scale: 1, rotate: 0, duration: 0.35, ease: 'back.out(2)' });
  }

  updateTrophyMascot() {
    const app = this.app;
    if (!app.questManager || !app.sceneManager?.scene) return;

    const syncMascot = (unlocked, propName, createFn, posX) => {
      if (unlocked && !app[propName]) {
        const mesh = createFn(true);
        mesh.scale.set(0.24, 0.24, 0.24);
        mesh.position.set(posX, 0.0, -2.4);
        app.sceneManager.scene.add(mesh);
        app[propName] = mesh;
      } else if (!unlocked && app[propName]) {
        app.sceneManager.scene.remove(app[propName]);
        disposeTrophyGroup(app[propName]);
        app[propName] = null;
      }
    };

    syncMascot(app.questManager.isAllCompleted(), 'trophyMascot', createChampionsTrophyMesh, 4.85);
    syncMascot(app.questManager.isBossDefeated(), 'bossTrophyMascot', createBossTrophyMesh, -4.85);
  }

  dispose() {
    if (this._onResize) window.removeEventListener('resize', this._onResize);
    if (this.firstSwipeGuideTimer) {
      clearTimeout(this.firstSwipeGuideTimer);
      this.firstSwipeGuideTimer = null;
    }
    this._scorePool.length = 0;
  }
}
