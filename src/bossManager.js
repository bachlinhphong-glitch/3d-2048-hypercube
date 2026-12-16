import { t } from './i18n.js';
import * as THREE from 'three';
import gsap from 'gsap';
import { getGridPosition } from './board.js';
import { soundManager } from './sound.js';
import { Boss3DController } from './boss3D.js';
import { safeStorageGet, safeStorageSet } from './uiConfig.js';

/**
 * ⚡ BossManager — 4-Phase Boss Raid Lifecycle & Challenge Engine
 *
 * PHASE 1: PLANET TITAN (500 HP | 120s, +120s on clear + cleanses low [2], [4] tiles)
 * PHASE 2: SOLAR HELIOS (1,500 HP | +120s, +120s on clear)
 * PHASE 3: COSMIC SINGULARITY (2,048 HP | +120s, +120s on clear)
 * PHASE 4: OMNIVERSE GOD (2,048 HP | +120s — Merge [1024 + 1024] -> [2048] or deplete HP to obliterate)
 */
export class BossManager {
  constructor(gameApp) {
    this.gameApp = gameApp;
    this.scene = gameApp.sceneManager.scene;
    this.camera = gameApp.sceneManager.camera;

    this.isActive = false;
    this.loop = 1;
    this.usedAIBot = false;
    this.phase = 1;
    this.maxHp = 500;
    this.hp = 500;
    this.timer = 120.0;
    this.clearTime = 0.0;
    this.isDefeated = false;
    this.isObliterating = false;
    this._timers = new Set();
    this._countUpRafs = new Set();
    this._hudCache = {};

    // High-Fidelity 3D Boss System with 3 Phase Models & Shaders
    this.boss3D = new Boss3DController(this.scene, this.camera);
    this.group = this.boss3D.root; // Backward compatibility
    this.vfxGroup = this.boss3D.fxGroup;

    this.initDOM();
  }

  initDOM() {
    this.hudEl = document.getElementById('boss-hud');
    this.phaseBadgeEl = document.getElementById('boss-phase-badge');
    this.hpFillEl = document.getElementById('boss-hp-fill');
    this.hpTextEl = document.getElementById('boss-hp-text');
    this.timerEl = document.getElementById('boss-timer-val');
    this.cutinBannerEl = document.getElementById('boss-cutin-banner');
    this.cutinTitleEl = document.getElementById('boss-cutin-title');
    this.cutinSubtitleEl = document.getElementById('boss-cutin-subtitle');
    this.damageContainer = document.getElementById('boss-damage-container');
    this.flashEl = document.getElementById('cinematic-flash');

    this.victoryModal = document.getElementById('boss-victory-modal');
    this.victoryTimeEl = document.getElementById('boss-v-time');
    this.victoryDamageEl = document.getElementById('boss-v-damage');
    this.victoryScoreEl = document.getElementById('boss-v-score');
    this.victoryConfettiContainer = document.getElementById('boss-victory-confetti');
  }

  _trackTimeout(fn, ms) {
    const id = setTimeout(() => {
      this._timers.delete(id);
      fn();
    }, ms);
    this._timers.add(id);
    return id;
  }

  clearAllTweens() {
    if (this.group) {
      gsap.killTweensOf(this.group.scale);
      gsap.killTweensOf(this.group.position);
    }
    if (this.flashEl) gsap.killTweensOf(this.flashEl);
    if (this.cutinBannerEl) gsap.killTweensOf(this.cutinBannerEl);
    if (this.cutinBannerTimer) {
      clearTimeout(this.cutinBannerTimer);
      this.cutinBannerTimer = null;
    }
    this._timers.forEach((id) => clearTimeout(id));
    this._timers.clear();
    this._countUpRafs.forEach((id) => cancelAnimationFrame(id));
    this._countUpRafs.clear();
    if (this.damageContainer) {
      this.damageContainer.innerHTML = '';
    }
  }

  startRaid(loop = 1) {
    this.clearAllTweens();
    this.clearVFX();
    this.isActive = true;
    this.loop = Math.max(1, parseInt(loop, 10) || 1);
    this.usedAIBot = !!(this.gameApp && this.gameApp.aiBot && this.gameApp.aiBot.isRunning);
    this.phase = 1;
    this.clearTime = 0.0;
    this.isDefeated = false;
    this.isObliterating = false;

    // Apply loop buffs to player
    if (this.gameApp && this.gameApp.gameLogic) {
      this.gameApp.gameLogic.scoreMultiplier = 1.0 + (this.loop - 1) * 0.5;
    }

    // Scaling based on Loop (New Game+)
    const hpMult = Math.pow(1.35, this.loop - 1);
    this.maxHp = Math.round(500 * hpMult);
    this.hp = this.maxHp;
    this.timer = 120.0 + Math.min(60, (this.loop - 1) * 15);

    // Show 3D Boss & Camera Framing
    if (this.boss3D) {
      this.boss3D.setVisible(true);
      this.boss3D.setHpRatio(1.0);
    }
    if (this.gameApp && this.gameApp.sceneManager) {
      this.gameApp.sceneManager.setBossCamera(true);
    }

    this._hudCache = {};
    this.applyPhaseVisuals(1, false);
    if (this.hudEl) this.hudEl.style.display = 'flex';
    this.updateHUD();

    const loopTag = this.loop > 1 ? `[${t('boss_rec_loop').replace(':', '').trim().toUpperCase()} ${this.loop}] ` : '';
    const loopSub = this.loop > 1 ? ` • x${(1 + (this.loop - 1) * 0.5).toFixed(1)}` : '';
    const phase1Title = t('boss_phase1_banner_title') || 'CORE PRIME — PHASE 1 • LÕI HÀNH TINH';
    this.triggerBanner(`${loopTag}${phase1Title}`, `${this.maxHp.toLocaleString()} HP | ${Math.round(this.timer)}s${loopSub}`);
    soundManager.playPhaseTransition();
    soundManager.triggerHaptic('slide');
  }

  stopRaid() {
    this.clearAllTweens();
    this.clearVFX();
    this.isActive = false;
    this.isDefeated = false;
    this.isObliterating = false;

    if (this.gameApp && this.gameApp.gameLogic) {
      this.gameApp.gameLogic.scoreMultiplier = this.gameApp.isOverdriveMode ? 1.5 : 1.0;
    }

    if (this.boss3D) {
      this.boss3D.setVisible(false);
    }
    if (this.gameApp && this.gameApp.sceneManager) {
      this.gameApp.sceneManager.setBossCamera(false);
    }
    if (this.hudEl) this.hudEl.style.display = 'none';
    if (this.cutinBannerEl) this.cutinBannerEl.classList.remove('active');
  }

  applyPhaseVisuals(phase, animate = true) {
    this.phase = phase;
    this._hudCache = {};
    if (this.boss3D) {
      this.boss3D.setPhase(phase, animate);
    }
    const hpMult = Math.pow(1.35, (this.loop || 1) - 1);
    const loopPrefix = (this.loop > 1) ? `L${this.loop} • ` : '';

    if (phase === 1) {
      this.maxHp = Math.round(500 * hpMult);
      if (this.phaseBadgeEl) {
        this.phaseBadgeEl.textContent = `${loopPrefix}PHASE 1 • PLANET CORE`;
        this.phaseBadgeEl.className = 'boss-phase-badge p1';
      }
    } else if (phase === 2) {
      this.maxHp = Math.round(1500 * hpMult);
      if (this.phaseBadgeEl) {
        this.phaseBadgeEl.textContent = `${loopPrefix}PHASE 2 • SOLAR QUASAR`;
        this.phaseBadgeEl.className = 'boss-phase-badge p2';
      }
    } else if (phase === 3) {
      this.maxHp = Math.round(2048 * hpMult);
      if (this.phaseBadgeEl) {
        this.phaseBadgeEl.textContent = `${loopPrefix}PHASE 3 • SINGULARITY`;
        this.phaseBadgeEl.className = 'boss-phase-badge p3';
      }
    } else if (phase === 4) {
      this.maxHp = Math.round(2048 * hpMult);
      if (this.phaseBadgeEl) {
        this.phaseBadgeEl.textContent = `${loopPrefix}PHASE 4 • OMNIVERSE`;
        this.phaseBadgeEl.className = 'boss-phase-badge p4';
      }
    }
  }

  updateHUD() {
    if (!this.hudEl) return;
    const pct = Math.max(0, Math.min(100, (this.hp / this.maxHp) * 100));
    const pctRounded = Math.round(pct * 10) / 10;
    const hpCeil = Math.ceil(this.hp);
    const clampedTimer = Math.max(0, this.timer);
    const totalSecs = Math.floor(clampedTimer);
    const isDanger = this.timer <= 15;

    if (this.hpFillEl && this._hudCache.pct !== pctRounded) {
      this._hudCache.pct = pctRounded;
      this.hpFillEl.style.width = `${pctRounded}%`;
    }
    if (this.hpTextEl && (this._hudCache.hp !== hpCeil || this._hudCache.maxHp !== this.maxHp)) {
      this._hudCache.hp = hpCeil;
      this._hudCache.maxHp = this.maxHp;
      this.hpTextEl.textContent = `${hpCeil} / ${this.maxHp} HP`;
    }
    if (this.timerEl && (this._hudCache.secs !== totalSecs || this._hudCache.danger !== isDanger)) {
      this._hudCache.secs = totalSecs;
      this._hudCache.danger = isDanger;
      const mins = Math.floor(totalSecs / 60);
      const secs = totalSecs % 60;
      this.timerEl.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
      this.timerEl.classList.toggle('danger', isDanger);
    }
  }

  update(delta, time) {
    if (!this.isActive) return;
    if (this.gameApp && this.gameApp.isRescueMode) return; // Pause Boss timer in Rescue Mode!
    if (this.gameApp && this.gameApp.isAnyModalOpen && this.gameApp.isAnyModalOpen()) {
      return; // Auto-pause boss countdown while any dialog/modal is open
    }

    if (!this.isDefeated) {
      this.clearTime += delta;
      this.timer -= delta;
      this.updateHUD();

      if (this.timer <= 0) {
        // Emergency Spell-to-Time Bonus
        const remainingSpells = this.gameApp.gameLogic.getRemainingSpellCount();
        if (remainingSpells > 0 && this.hp > 0) {
          const bonusSeconds = remainingSpells * 15;
          this.timer += bonusSeconds;
          this.gameApp.gameLogic.consumeAllSpellsForBonus();
          this.gameApp.updateSpellUI();

          soundManager.playSpellRecharge();
          this.emitExpandingRingWave(0x38bdf8);
          const emTitle = t('boss_emergency_banner_title') || '⚡ GIAO THỨC CỨU NGUY!';
          const emSub = (t('boss_emergency_banner_sub') || '+{secs}s THỜI GIAN (Quy đổi {count} lượt phép)')
            .replace('{secs}', bonusSeconds)
            .replace('{count}', remainingSpells);
          const emToast = (t('boss_emergency_toast') || '⚡ CỨU NGUY BOSS: Quy đổi {count} lượt phép thành +{secs}s chiến đấu!')
            .replace('{count}', remainingSpells)
            .replace('{secs}', bonusSeconds);
          this.triggerBanner(emTitle, emSub);
          this.gameApp.showSpellToast(emToast, true);
          this.updateHUD();
        } else {
          this.onTimeout();
          return;
        }
      }
    }

    if (this.boss3D) {
      this.boss3D.update(delta);
    }
  }

  onTileMerge(value, tileGridPos) {
    if (!this.isActive || this.isDefeated || this.isObliterating) return;

    let damageMult = 1.0;
    if (this.gameApp && this.gameApp.aiBot && this.gameApp.aiBot.isRunning) {
      this.usedAIBot = true;
    }
    if (this.loop > 1) {
      damageMult += (this.loop - 1) * 0.25;
    }
    let damage = Math.round(value * damageMult);
    let is2048Finale = (this.phase === 4 && value >= 2048);

    // Deduct HP directly
    this.hp = Math.max(0, this.hp - damage);
    this.updateHUD();

    if (this.boss3D) {
      this.boss3D.setHpRatio(this.hp / this.maxHp);
    }
    if (this.gameApp && this.gameApp.questManager) {
      this.gameApp.questManager.recordBossDamage(damage);
    }

    const origin = getGridPosition(tileGridPos.l, tileGridPos.r, tileGridPos.c);

    // Fire 3D Energy Beam straight to Boss Core
    if (this.boss3D) {
      this.boss3D.fireEnergyBeam(origin, damage);
    }

    // Sound & Damage number
    soundManager.playBossHit(value);
    soundManager.triggerHaptic(value >= 512 ? 'merge_big' : 'merge_small');

    // Check Phase completion or Finale
    if (is2048Finale) {
      this.executeGrandFinale();
    } else if (this.hp <= 0) {
      this.onPhaseCleared();
    }
  }

  onPhaseCleared() {
    const hpMult = Math.pow(1.35, (this.loop || 1) - 1);
    const loopLabel = t('boss_rec_loop') ? t('boss_rec_loop').replace(':', '').trim().toUpperCase() : 'VÒNG';
    const loopTag = this.loop > 1 ? `[${loopLabel} ${this.loop}] ` : '';

    const getPhaseDestText = (p) => {
      const template = typeof t === 'function' ? (t('boss_phase_destroyed') || 'PHASE {phase} ĐÃ BỊ PHÁ HỦY!') : 'PHASE {phase} ĐÃ BỊ PHÁ HỦY!';
      return template.replace('{phase}', p);
    };

    if (this.phase === 1) {
      // Phase 1 -> Phase 2 (Solar Helios)
      this.emitExpandingRingWave(0xfbbf24);
      soundManager.playPhaseTransition();
      this.cleanseLowTiles();

      this.timer += 120.0;
      this.applyPhaseVisuals(2);
      this.hp = Math.round(1500 * hpMult);
      if (this.boss3D) this.boss3D.setHpRatio(1.0);
      this.updateHUD();

      this.triggerBanner(`${loopTag}${getPhaseDestText(1)}`, t('boss_phase2_banner_sub') || 'SOLAR QUASAR • +120s • Đã dọn khối [2], [4]');
    } else if (this.phase === 2) {
      // Phase 2 -> Phase 3 (Cosmic Singularity)
      this.emitExpandingRingWave(0xa855f7);
      soundManager.playPhaseTransition();

      this.timer += 120.0;
      this.applyPhaseVisuals(3);
      this.hp = Math.round(2048 * hpMult);
      if (this.boss3D) this.boss3D.setHpRatio(1.0);
      this.updateHUD();

      this.triggerBanner(`${loopTag}${getPhaseDestText(2)}`, t('boss_phase3_banner_sub') || 'SINGULARITY CORE • +120s • Không gian đa chiều mở rộng!');
    } else if (this.phase === 3) {
      // Phase 3 -> Phase 4 (Ultimate Hypercore)
      this.emitExpandingRingWave(0x00f0ff);
      soundManager.playPhaseTransition();
      this.cleanseLowTiles();

      this.timer += 120.0;
      this.applyPhaseVisuals(4);
      this.hp = Math.round(2048 * hpMult);
      if (this.boss3D) this.boss3D.setHpRatio(1.0);
      this.updateHUD();

      this.triggerBanner(`${loopTag}${getPhaseDestText(3)}`, t('boss_phase4_banner_sub') || 'ULTIMATE HYPERCORE • +120s • Lõi Tối Thượng thức tỉnh!');
    } else if (this.phase === 4) {
      // Phase 4 Defeated!
      this.executeGrandFinale();
    }
  }

  // Expanding light ring sweeping gracefully across the board
  emitExpandingRingWave(colorHex) {
    const ringGeo = new THREE.RingGeometry(0.2, 0.6, 48);
    const ringMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide
    });
    const waveMesh = new THREE.Mesh(ringGeo, ringMat);
    waveMesh.rotation.x = -Math.PI / 2;
    waveMesh.position.set(0, 0.25, 0);
    this.vfxGroup.add(waveMesh);

    gsap.to(waveMesh.scale, {
      x: 22,
      y: 22,
      z: 22,
      duration: 1.1,
      ease: 'power2.out'
    });
    gsap.to(ringMat, {
      opacity: 0,
      duration: 1.1,
      ease: 'power2.in',
      onComplete: () => {
        ringGeo.dispose();
        ringMat.dispose();
        this.vfxGroup.remove(waveMesh);
      }
    });

    this.gameApp.particleSystem.screenShake(this.camera, 0.2);
  }

  cleanseLowTiles() {
    let count = 0;
    const logic = this.gameApp.gameLogic;
    const tiles3D = this.gameApp.tiles3D;

    for (let l = 0; l < logic.layers; l++) {
      for (let r = 0; r < logic.rows; r++) {
        for (let c = 0; c < logic.cols; c++) {
          const cell = logic.grid[l][r][c];
          if (cell && (cell.value === 2 || cell.value === 4)) {
            const tile3D = tiles3D[l][r][c];
            if (tile3D) {
              const pos = getGridPosition(l, r, c);
              this.gameApp.particleSystem.burst(pos.x, pos.y + 0.3, pos.z, 256);
              tile3D.dispose(true);
              tiles3D[l][r][c] = null;
            }
            logic.grid[l][r][c] = null;
            count++;
          }
        }
      }
    }

    // Ensure board always has at least 2 active tiles so the player cannot be soft-locked
    let remainingTiles = 0;
    for (let l = 0; l < logic.layers; l++) {
      for (let r = 0; r < logic.rows; r++) {
        for (let c = 0; c < logic.cols; c++) {
          if (logic.grid[l][r][c]) remainingTiles++;
        }
      }
    }
    while (remainingTiles < 2) {
      this.gameApp.spawnTile();
      remainingTiles++;
    }

    if (count > 0) {
      this.gameApp.showSpellToast((t('boss_cleanse_toast') || '✨ Đã thanh lọc {count} khối nhỏ [2] & [4]!').replace('{count}', count));
      this.gameApp.saveGameState();
    }
  }

  executeGrandFinale() {
    this.isObliterating = true;
    this.isDefeated = true;
    this.hp = 0;
    this.updateHUD();

    // 1. Golden-White Screen Energy Flash (fading over 350ms)
    const flashEl = document.getElementById('cinematic-flash') || this.flashEl;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches || (this.gameApp && this.gameApp.reduceMotion);
    if (flashEl && !reduceMotion) {
      flashEl.style.transition = 'none';
      flashEl.style.background = 'radial-gradient(circle at 50% 50%, rgba(255, 255, 255, 0.98) 0%, rgba(251, 191, 36, 0.92) 45%, rgba(168, 85, 247, 0.5) 80%, transparent 100%)';
      flashEl.style.opacity = '0.92';
      requestAnimationFrame(() => {
        flashEl.style.transition = 'opacity 0.35s cubic-bezier(0.16, 1, 0.3, 1)';
        flashEl.style.opacity = '0';
      });
    }

    // 2. Victory Fanfare Sound + Sub-bass Boom + Shimmering Crystal Bells
    soundManager.playBossDefeatedFanfare();

    if (!reduceMotion && this.gameApp && this.gameApp.particleSystem) {
      this.gameApp.particleSystem.screenShake(this.camera, 0.4);
    }

    const totalSecs = Math.round(this.clearTime);
    const m = Math.floor(totalSecs / 60);
    const s = totalSecs % 60;
    const timeStr = `${m > 0 ? m + 'm ' : ''}${s}s`;

    // Core Victory Banner
    this.triggerBanner(
      t('boss_finale_banner_title') || '🏆 CHINH PHỤC TUYỆT ĐỐI — CORE CLEARED',
      t('boss_finale_banner_sub') || 'Ma trận 3D Hypercube đã được tái lập hoàn hảo!'
    );

    // Achievement Pop-up Toast
    this.showAchievementUnlockToast();

    // Cascading Fireworks Burst Series
    this.spamCelebrationFireworks();

    if (this.boss3D) {
      this.boss3D.playBigBangExplosion(() => {
        this.showBossVictoryModal(timeStr);
      });
    } else {
      this.showBossVictoryModal(timeStr);
    }
  }

  showAchievementUnlockToast() {
    const isAI = (this.usedAIBot || (this.gameApp && this.gameApp.aiBot && this.gameApp.aiBot.isRunning));
    if (isAI) return;

    const toast = document.createElement('div');
    toast.className = 'boss-achievement-toast';
    toast.innerHTML = `
      <div class="boss-ach-toast-icon">🏆</div>
      <div class="boss-ach-toast-body">
        <div class="boss-ach-toast-tag">${t('boss_ach_toast_tag') || 'DANH HIỆU ĐẶC BIỆT ĐÃ MỞ!'}</div>
        <div class="boss-ach-toast-title">${t('boss_ach_toast_title') || 'Chủ Nhân Lõi Kỳ Dị (Core Conqueror)'}</div>
        <div class="boss-ach-toast-desc">${t('boss_ach_toast_desc') || 'Đã vượt qua toàn bộ 4 Phase của Boss Lõi 2048!'}</div>
      </div>
    `;
    document.body.appendChild(toast);

    gsap.fromTo(toast,
      { y: -80, opacity: 0, scale: 0.8 },
      { y: 0, opacity: 1, scale: 1, duration: 0.6, ease: 'back.out(2.2)' }
    );

    this._trackTimeout(() => {
      gsap.to(toast, {
        y: -40,
        opacity: 0,
        scale: 0.9,
        duration: 0.45,
        ease: 'power2.in',
        onComplete: () => toast.remove()
      });
    }, 4500);
  }

  spamCelebrationFireworks() {
    const totalBursts = 8;
    const colors = [0xffd700, 0x00f0ff, 0xff2a6d, 0xa855f7, 0x10b981];
    for (let i = 0; i < totalBursts; i++) {
      this._trackTimeout(() => {
        if (!this.isActive && (!this.victoryModal || !this.victoryModal.classList.contains('active'))) return;
        if (soundManager.playFireworkBurst) soundManager.playFireworkBurst();
        const col = colors[i % colors.length];
        const rx = (Math.random() - 0.5) * 5;
        const ry = 2.5 + Math.random() * 3.5;
        const rz = (Math.random() - 0.5) * 4;
        if (this.gameApp.particleSystem) {
          this.gameApp.particleSystem.burst(rx, ry, rz, col);
        }
        this.emitExpandingRingWave(col);
      }, i * 280);
    }
  }

  _recordBossVictoryStats(isAI, currentSecs) {
    let isNewBestTime = false;
    const storedTime = safeStorageGet('3d2048_boss_best_time');
    let bestTimeSecs = storedTime ? parseInt(storedTime, 10) : null;
    const storedLoop = safeStorageGet('3d2048_boss_max_loop');
    let maxLoop = storedLoop ? parseInt(storedLoop, 10) : 1;

    if (!isAI) {
      if (!bestTimeSecs || currentSecs < bestTimeSecs) {
        bestTimeSecs = currentSecs;
        safeStorageSet('3d2048_boss_best_time', String(currentSecs));
        isNewBestTime = true;
      }
      maxLoop = Math.max(maxLoop, this.loop);
      safeStorageSet('3d2048_boss_max_loop', String(maxLoop));
      safeStorageSet('3d2048_boss_defeated', 'true');

      const currentScore = this.gameApp.gameLogic.score;
      const storedBossScore = parseInt(safeStorageGet('3d2048_boss_best_score', '0'), 10);
      if (currentScore > storedBossScore) {
        safeStorageSet('3d2048_boss_best_score', String(currentScore));
      }
      this.gameApp?.questManager?.recordBossDefeated();
    }
    return { isNewBestTime, bestTimeSecs, maxLoop };
  }

  _animateCountUp(el, target, suffix = '', duration = 1.1) {
    if (!el) return;
    const startTime = performance.now();
    let rafId = null;
    const tick = (now) => {
      this._countUpRafs.delete(rafId);
      const progress = Math.min(1, (now - startTime) / (duration * 1000));
      const ease = 1 - Math.pow(1 - progress, 3);
      el.textContent = `${Math.round(target * ease).toLocaleString()}${suffix}`;
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
        this._countUpRafs.add(rafId);
      }
    };
    rafId = requestAnimationFrame(tick);
    this._countUpRafs.add(rafId);
  }

  _bindBossVictoryActions(closeVictory) {
    const bind = (id, fn) => {
      const btn = document.getElementById(id);
      if (btn) btn.onclick = (e) => { e.stopPropagation(); fn(); };
    };
    bind('boss-victory-btn-loop', () => { closeVictory(); this.nextLoop(); });
    bind('boss-victory-btn-endless', () => { closeVictory(); this.enterEndlessMode(); });
    bind('boss-victory-btn-restart', () => { closeVictory(); this.restartFreshGame(); });
    bind('boss-victory-btn-view-trophy', () => { closeVictory(); this.gameApp.questManager?.openModal('boss'); });
    bind('boss-victory-btn-share', () => { this.gameApp?.shareScore?.(); });
  }

  showBossVictoryModal(clearTimeStr) {
    if (!this.victoryModal) {
      this.showStageClearModal(clearTimeStr);
      return;
    }

    const isAI = Boolean(this.usedAIBot || this.gameApp?.aiBot?.isRunning);
    const currentSecs = Math.round(this.clearTime);
    const { isNewBestTime, bestTimeSecs, maxLoop } = this._recordBossVictoryStats(isAI, currentSecs);

    this.spawnBossEmbers();

    const bSecs = bestTimeSecs || currentSecs;
    const bestTimeStr = `${Math.floor(bSecs / 60) > 0 ? `${Math.floor(bSecs / 60)}m ` : ''}${bSecs % 60}s`;
    const totalLoopDamage = Math.round(6096 * Math.pow(1.35, (this.loop || 1) - 1));

    this._countUpRafs.forEach((id) => cancelAnimationFrame(id));
    this._countUpRafs.clear();
    if (this.victoryTimeEl) this.victoryTimeEl.textContent = clearTimeStr;
    this._animateCountUp(this.victoryDamageEl, totalLoopDamage, ' HP');
    this._animateCountUp(this.victoryScoreEl, this.gameApp.gameLogic.score, '');

    const bestTimeEl = document.getElementById('boss-v-best-time');
    if (bestTimeEl) bestTimeEl.textContent = isAI ? (bestTimeSecs ? `${bestTimeStr} (AI)` : '--:--') : bestTimeStr;

    const newRecordBadge = document.getElementById('boss-v-new-record-badge');
    if (newRecordBadge) newRecordBadge.style.display = (!isAI && isNewBestTime) ? 'inline-flex' : 'none';

    const loopWord = (t('boss_rec_loop') || 'Vòng:').replace(':', '').trim();
    const loopLevelEl = document.getElementById('boss-v-loop-level');
    if (loopLevelEl) {
      loopLevelEl.textContent = isAI ? `${loopWord} ${this.loop} (AI)` : `${loopWord} ${this.loop} (Max: ${maxLoop})`;
    }

    const nextLoop = (this.loop || 1) + 1;
    const loopBtnText = document.getElementById('boss-v-btn-loop-text');
    if (loopBtnText) {
      loopBtnText.textContent = (t('boss_loop_btn_tmpl') || '⚔️ Vòng {next} (NG+ • +{bonus}% điểm)')
        .replace('{next}', nextLoop)
        .replace('{bonus}', (nextLoop - 1) * 50);
    }

    const headingEl = document.getElementById('boss-victory-heading');
    const aiPill = document.getElementById('boss-victory-ai-pill');
    const achContainer = this.victoryModal.querySelector('.boss-achievement-container');
    if (aiPill) aiPill.style.display = isAI ? 'inline-flex' : 'none';
    if (achContainer) achContainer.style.display = isAI ? 'none' : 'block';

    if (headingEl) {
      headingEl.textContent = isAI
        ? (t('boss_victory_ai_title') || 'HOÀN TẤT CHIẾN DỊCH')
        : this.loop > 1
          ? (t('boss_victory_loop_heading') || 'XONG VÒNG {loop}!').replace('{loop}', this.loop)
          : (t('boss_victory_heading') || 'CHINH PHỤC BOSS 2048!');
    }
    if (!isAI) {
      const setAch = (sel, key) => { const el = this.victoryModal.querySelector(sel); if (el) el.textContent = t(key); };
      setAch('.boss-achievement-tier', 'boss_achieve_tier');
      setAch('.boss-achievement-name', 'boss_achieve_name');
      setAch('.boss-achievement-desc', 'boss_achieve_desc');
    }

    this.victoryModal.style.display = 'flex';
    this.victoryModal.classList.remove('active');
    void this.victoryModal.offsetWidth;
    this.victoryModal.classList.add('active');

    const closeVictory = () => {
      this._countUpRafs.forEach((id) => cancelAnimationFrame(id));
      this._countUpRafs.clear();
      this.victoryModal.classList.remove('active');
      this._trackTimeout(() => {
        if (!this.victoryModal.classList.contains('active')) this.victoryModal.style.display = 'none';
      }, 350);
    };
    this._bindBossVictoryActions(closeVictory);
  }

  nextLoop() {
    this.loop = (this.loop || 1) + 1;
    // Keep board completely intact!
    this.startRaid(this.loop);
    const bonusPct = (this.loop - 1) * 50;
    const loopToast = (t('boss_loop_toast') || '🌌 VÒNG LẶP {loop}: Thực Thể tái sinh ở cấp độ mới! (+{bonus}% Điểm Thưởng)')
      .replace('{loop}', this.loop)
      .replace('{bonus}', bonusPct);
    this.gameApp.showSpellToast(loopToast, true);
  }

  enterEndlessMode() {
    this.stopRaid();
    if (this.gameApp) {
      this.gameApp.isBossRaid = false;
      const bossBtn = document.getElementById('btn-toggle-boss');
      if (bossBtn) {
        bossBtn.classList.remove('active');
        const textEl = bossBtn.querySelector('.btn-text');
        if (textEl) textEl.textContent = t('btn_boss') || 'BOSS';
      }
      if (this.gameApp.gameLogic) {
        this.gameApp.gameLogic.keepPlaying = true;
        this.gameApp.gameLogic.scoreMultiplier = 1.0;
      }
      this.gameApp.saveGameState();
      this.gameApp.showSpellToast(t('boss_endless_toast') || '🏆 CHẾ ĐỘ VÔ HẠN: Bàn cờ được bảo toàn — Tự do chinh phục mốc 4096+!', true);
    }
  }

  restartFreshGame() {
    this.loop = 1;
    this.stopRaid();
    if (this.gameApp) {
      this.gameApp.isBossRaid = false;
      const bossBtn = document.getElementById('btn-toggle-boss');
      if (bossBtn) {
        bossBtn.classList.remove('active');
        const textEl = bossBtn.querySelector('.btn-text');
        if (textEl) textEl.textContent = t('btn_boss') || 'BOSS';
      }
      this.gameApp.clearSavedGameState();
      this.gameApp.startNewGame(false);
    }
  }

  spawnBossEmbers() {
    if (!this.victoryConfettiContainer) return;
    this.victoryConfettiContainer.innerHTML = '';
    const colors = ['#ff3b30', '#ef4444', '#dc2626', '#f97316', '#b91c1c', '#27272a'];
    for (let i = 0; i < 64; i++) {
      const ember = document.createElement('div');
      ember.className = 'sekiro-ember-piece';
      ember.style.left = `${Math.random() * 100}%`;
      ember.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
      const size = 4 + Math.random() * 7;
      ember.style.width = `${size}px`;
      ember.style.height = `${size}px`;
      ember.style.animationDelay = `${Math.random() * 0.6}s`;
      ember.style.animationDuration = `${1.4 + Math.random() * 1.8}s`;
      this.victoryConfettiContainer.appendChild(ember);
    }
  }

  showStageClearModal(clearTimeStr) {
    const clearMsg = (t('boss_clear_msg') || 'Tuyệt phẩm! Bạn đã hợp nhất khối [2048] và hạ gục hoàn toàn Dark Singularity Core!\n\nThời gian: {time}\nĐiểm số: {score}')
      .replace('{time}', clearTimeStr)
      .replace('{score}', this.gameApp.gameLogic.score.toLocaleString());
    this.gameApp.showModal({
      title: t('stage_clear_final') || 'VICTORY — 2048 COMPLETE',
      message: clearMsg,
      primaryText: t('modal_btn_retry') || '🔥 Chơi Lại Ngay',
      secondaryText: t('modal_btn_share') || 'Khoe Điểm',
      forceTitle: true,
      onPrimary: () => {
        this.gameApp.hideModal();
        this.gameApp.isAnimating = false;
        this.gameApp.startNewGame(false);
      },
      onSecondary: () => {
        this.gameApp.shareScore();
      }
    });
  }

  onTimeout() {
    this.isDefeated = true;
    soundManager.playGameOver();

    const bossTimeoutMsg = (t('boss_gameover_msg') || 'Hết giờ trong chế độ Đấu Trùm!\nSát thương đã gây lên Boss: {dealt} / {max} HP')
      .replace('{dealt}', (this.maxHp - this.hp).toLocaleString())
      .replace('{max}', this.maxHp.toLocaleString());
    this.gameApp.showModal({
      title: t('modal_gameover_title') || 'HẾT NƯỚC ĐI!',
      message: bossTimeoutMsg,
      primaryText: t('modal_btn_retry') || '🔥 Chơi Lại Ngay',
      secondaryText: t('modal_btn_new_game') || 'Ván Mới',
      forceTitle: true,
      onPrimary: () => {
        this.gameApp.hideModal();
        this.gameApp.isAnimating = false;
        this.gameApp.startNewGame(false);
      },
      onSecondary: () => {
        this.gameApp.hideModal();
        this.gameApp.isAnimating = false;
        if (this.gameApp.isBossRaid) {
          this.gameApp.toggleBossRaid();
        }
        this.gameApp.startNewGame(false);
      }
    });
  }

  triggerBanner(title, subtitle) {
    if (!this.cutinBannerEl) return;
    if (this.cutinTitleEl) this.cutinTitleEl.textContent = title;
    if (this.cutinSubtitleEl) this.cutinSubtitleEl.textContent = subtitle;

    this.cutinBannerEl.classList.remove('active');
    void this.cutinBannerEl.offsetWidth;
    this.cutinBannerEl.classList.add('active');

    if (this.cutinBannerTimer) clearTimeout(this.cutinBannerTimer);
    this.cutinBannerTimer = setTimeout(() => {
      this.cutinBannerEl.classList.remove('active');
    }, 1600);
  }

  // Developer & Quick Test shortcut (?debug Alt+B)
  cyclePhaseForTest() {
    if (!this.isActive) {
      this.startRaid();
      return 1;
    }
    const nextP = this.boss3D.cyclePhaseForTest();
    if (nextP <= 4) {
      this.applyPhaseVisuals(nextP, false);
      this.hp = this.maxHp;
      this.timer = 120.0;
      this.boss3D.setHpRatio(1.0);
      this.updateHUD();
    }
    return nextP;
  }

  clearVFX() {
    if (!this.vfxGroup) return;
    this.vfxGroup.traverse((obj) => {
      if (obj === this.vfxGroup) return;
      gsap.killTweensOf(obj.scale);
      gsap.killTweensOf(obj.position);
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => {
          if (!m) return;
          gsap.killTweensOf(m);
          m.dispose?.();
        });
      }
    });
    while (this.vfxGroup.children.length > 0) {
      this.vfxGroup.remove(this.vfxGroup.children[0]);
    }
  }
}
