import { t } from './i18n.js';
import { TrophyModalViewer } from './trophy.js';

import { QUEST_DEFS, TILEPEDIA_CATALOG } from './questConfig.js';
import { triggerConfetti, triggerSekiroEmbers } from './questEffects.js';
export { QUEST_DEFS, TILEPEDIA_CATALOG };

export class QuestManager {
  constructor(gameApp) {
    this.game = gameApp;
    this.storageKey = '3d2048_quests_v1';
    this.tilepediaKey = '3d2048_tilepedia_v1';
    this.trophyViewer = null;
    this.currentTab = 'c1'; // 'c1' | 'boss' | 'tilepedia'
    this.selectedTilepediaKey = '2';
    this._celebrateTimers = [];
    this._closeTimer = null;
    this._tilepediaSaveTimer = null;
    this._trophyNeedsRebuild = false;

    window.addEventListener('pagehide', () => this.flushTilepediaSave());

    // Internal state
    this.state = this.loadState();
    this.tilepedia = this.loadTilepediaState();

    // Elements
    this.modal = document.getElementById('trophy-modal');
    this.btnToggle = document.getElementById('btn-quests-toggle');
    this.badgeEl = document.getElementById('quest-badge');

    this.initUI();
    this.updateBadge();
    this.updateStatusPill();
  }

  loadState() {
    let saved = null;
    try {
      saved = JSON.parse(localStorage.getItem(this.storageKey));
    } catch {}

    const defaultState = {
      q_reach_128: { completed: false, current: 0 },
      q_all_modes: { completed: false, current: 0, modes: [] },
      q_rush_score: { completed: false, current: 0 },
      q_boss_hit: { completed: false, current: 0 },
      q_spells_master: { completed: false, current: 0, spells: [] },
      q_combo_3: { completed: false, current: 0 },
      q_reach_2048: { completed: false, current: 0 },
      trophy_unlocked: false
    };

    const state = (saved && typeof saved === 'object') ? { ...defaultState, ...saved } : defaultState;

    // Auto-migrate q_all_modes: 2 spatial modes exist (4x4 & 3x3x3). If player has explored >= 2, mark complete!
    if (state.q_all_modes && !state.q_all_modes.completed) {
      const explored = (state.q_all_modes.modes && state.q_all_modes.modes.length) || state.q_all_modes.current || 0;
      if (explored >= 2) {
        state.q_all_modes.completed = true;
        state.q_all_modes.current = 2;
      }
    }

    return state;
  }

  saveState() {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(this.state));
    } catch {}
  }

  isBossDefeated() {
    try {
      return localStorage.getItem('3d2048_boss_defeated') === 'true';
    } catch {
      return false;
    }
  }

  initUI() {
    if (this.btnToggle) {
      this.btnToggle.addEventListener('click', () => {
        this.openModal('c1');
      });
    }

    const closeBtn = document.getElementById('trophy-modal-close');
    if (closeBtn) {
      closeBtn.addEventListener('click', () => {
        this.closeModal();
      });
    }

    // Backdrop click to close
    if (this.modal) {
      this.modal.addEventListener('click', (e) => {
        if (e.target === this.modal) {
          this.closeModal();
        }
      });
    }

    // Tabs switching
    const tabC1Btn = document.getElementById('trophy-tab-c1');
    const tabBossBtn = document.getElementById('trophy-tab-boss');
    const tabTilepediaBtn = document.getElementById('trophy-tab-tilepedia');
    if (tabC1Btn) {
      tabC1Btn.addEventListener('click', () => this.switchTab('c1'));
    }
    if (tabBossBtn) {
      tabBossBtn.addEventListener('click', () => this.switchTab('boss'));
    }
    if (tabTilepediaBtn) {
      tabTilepediaBtn.addEventListener('click', () => this.switchTab('tilepedia'));
    }

    // Celebrate button (Spammable with bounce animation)
    const celebrateBtn = document.getElementById('trophy-celebrate-btn');
    if (celebrateBtn) {
      celebrateBtn.addEventListener('click', () => {
        celebrateBtn.classList.remove('spam-punch');
        void celebrateBtn.offsetWidth;
        celebrateBtn.classList.add('spam-punch');
        setTimeout(() => celebrateBtn.classList.remove('spam-punch'), 120);

        this.celebrateCurrentTab();
      });
    }

    // Boss play button in trophy modal
    const playBossBtn = document.getElementById('boss-trophy-play-btn');
    if (playBossBtn) {
      playBossBtn.addEventListener('click', () => {
        this.closeModal();
        this.game.toggleBossRaid(true);
      });
    }

    // Overdrive Secret Mode Launch button
    const overdriveBtn = document.getElementById('btn-play-overdrive');
    if (overdriveBtn) {
      overdriveBtn.addEventListener('click', () => {
        if (!this.isOverdriveUnlocked()) return;
        this.closeModal();
        if (this.game && this.game.startOverdriveMode) {
          this.game.startOverdriveMode();
        }
      });
    }

    // Dynamic Language Synchronization Listener
    window.addEventListener('languageChanged', () => {
      this.renderQuestList();
      this.renderTilepedia({ updateViewer: false });
      this.updateStatusPill();
      this.updateBossStatsTexts();
      this.updateOverdriveButton();
      const celebrateLabel = document.getElementById('trophy-celebrate-label');
      if (celebrateLabel) {
        celebrateLabel.textContent = this.currentTab === 'boss' ? (t('trophy_celebrate_boss_btn') || 'Khai hỏa Hỏa Lực Hư Không') : (t('trophy_celebrate_btn') || 'Bắn Pháo Hoa Ăn Mừng');
      }
      if (this.trophyViewer) {
        if (this.modal?.classList.contains('active')) {
          this.trophyViewer.rebuildTrophyMesh();
          this._trophyNeedsRebuild = false;
        } else {
          this._trophyNeedsRebuild = true;
        }
      }
    });
  }

  switchTab(tab = 'c1') {
    this.currentTab = tab;

    const tabC1Btn = document.getElementById('trophy-tab-c1');
    const tabBossBtn = document.getElementById('trophy-tab-boss');
    const tabTilepediaBtn = document.getElementById('trophy-tab-tilepedia');
    const c1Pane = document.getElementById('trophy-c1-pane');
    const bossPane = document.getElementById('trophy-boss-pane');
    const tilepediaPane = document.getElementById('trophy-tilepedia-pane');
    const bodyEl = this.modal ? this.modal.querySelector('.trophy-modal-body') : null;
    const celebrateLabel = document.getElementById('trophy-celebrate-label');

    [
      [tabC1Btn, 'c1'],
      [tabBossBtn, 'boss'],
      [tabTilepediaBtn, 'tilepedia']
    ].forEach(([btn, name]) => {
      if (!btn) return;
      const isAct = tab === name;
      btn.classList.toggle('active', isAct);
      btn.setAttribute('aria-selected', isAct ? 'true' : 'false');
    });

    if (bodyEl) {
      bodyEl.classList.toggle('tilepedia-full-view', tab === 'tilepedia');
    }

    if (c1Pane) c1Pane.style.display = tab === 'c1' ? 'flex' : 'none';
    if (bossPane) bossPane.style.display = tab === 'boss' ? 'block' : 'none';
    if (tilepediaPane) tilepediaPane.style.display = tab === 'tilepedia' ? 'flex' : 'none';

    const hintEl = document.getElementById('trophy-interaction-hint');
    if (hintEl) {
      hintEl.textContent = tab === 'tilepedia'
        ? (t('tilepedia_rotate_hint') || 'Giữ chuột hoặc vuốt để xoay khối 360°')
        : (t('trophy_drag_hint') || 'Giữ chuột hoặc vuốt để xoay cúp 360°');
    }

    if (tab === 'boss') {
      if (celebrateLabel) celebrateLabel.textContent = t('trophy_celebrate_boss_btn') || 'Bắn Pháo Sáng Lõi Boss';

      // Update boss status details
      this.updateBossStatsTexts();

      let bestTimeSecs = null;
      let maxLoop = '1';
      try {
        bestTimeSecs = localStorage.getItem('3d2048_boss_best_time');
        maxLoop = localStorage.getItem('3d2048_boss_max_loop') || '1';
      } catch {}

      const bestTimeEl = document.getElementById('boss-t-best-time');
      if (bestTimeEl) {
        if (bestTimeSecs) {
          const s = parseInt(bestTimeSecs, 10);
          const m = Math.floor(s / 60);
          const remS = s % 60;
          bestTimeEl.textContent = `${m > 0 ? m + 'm ' : ''}${remS}s`;
        } else {
          bestTimeEl.textContent = '--:--';
        }
      }

      const maxLoopEl = document.getElementById('boss-t-max-loop');
      if (maxLoopEl) {
        maxLoopEl.textContent = `Loop ${maxLoop}`;
      }
    } else if (tab === 'tilepedia') {
      this.renderTilepedia({ updateViewer: false });
    } else {
      if (celebrateLabel) celebrateLabel.textContent = t('trophy_celebrate_btn') || 'Bắn Pháo Hoa Ăn Mừng';
    }

    this.updateStatusPill();

    // Update 3D Viewer Mesh & Lighting when visible
    if (this.trophyViewer) {
      if (tab === 'tilepedia') {
        const activeEntry = TILEPEDIA_CATALOG.find(e => e.key === this.selectedTilepediaKey) || TILEPEDIA_CATALOG[0];
        const unlocked = (this.tilepedia.counts[activeEntry.key] || 0) > 0;
        this.trophyViewer.setTileExhibit(activeEntry.key, unlocked);
      } else {
        this.trophyViewer.setTrophyType(this.currentTab, {
          c1: this.isAllCompleted(),
          boss: this.isBossDefeated()
        });
      }
      setTimeout(() => {
        if (this.trophyViewer) this.trophyViewer.resize();
      }, 30);
    }
  }

  updateBossStatsTexts() {
    const bossStatusEl = document.getElementById('boss-t-status');
    if (bossStatusEl) {
      if (this.isBossDefeated()) {
        bossStatusEl.className = 'val unlocked';
        bossStatusEl.textContent = t('boss_t_status_unlocked') || '⚡ ĐÃ CHINH PHỤC';
      } else {
        bossStatusEl.className = 'val locked';
        bossStatusEl.textContent = t('boss_t_status_locked') || '🔒 Chưa chinh phục';
      }
    }
  }

  loadTilepediaState() {
    let counts = {};
    try {
      const saved = JSON.parse(localStorage.getItem(this.tilepediaKey));
      if (saved && saved.counts && typeof saved.counts === 'object') {
        counts = { ...saved.counts };
      }
    } catch {}

    // Backfill historical max tile for existing players
    try {
      const prevMax = parseInt(localStorage.getItem('3d2048_max_tile') || '0', 10);
      if (prevMax >= 2) {
        for (const entry of TILEPEDIA_CATALOG) {
          const numericVal = parseInt(entry.key, 10);
          if (!Number.isNaN(numericVal) && numericVal <= prevMax && !counts[entry.key]) {
            counts[entry.key] = 1;
          }
        }
      }
    } catch {}

    if (!counts['2']) counts['2'] = 1;
    return { counts };
  }

  flushTilepediaSave() {
    if (!this._tilepediaSaveTimer) return;
    clearTimeout(this._tilepediaSaveTimer);
    this._tilepediaSaveTimer = null;
    try {
      localStorage.setItem(this.tilepediaKey, JSON.stringify(this.tilepedia));
    } catch {}
  }

  saveTilepediaState(immediate = false) {
    if (immediate) {
      if (this._tilepediaSaveTimer) {
        clearTimeout(this._tilepediaSaveTimer);
        this._tilepediaSaveTimer = null;
      }
      try {
        localStorage.setItem(this.tilepediaKey, JSON.stringify(this.tilepedia));
      } catch {}
      return;
    }
    if (this._tilepediaSaveTimer) clearTimeout(this._tilepediaSaveTimer);
    this._tilepediaSaveTimer = setTimeout(() => {
      this._tilepediaSaveTimer = null;
      try {
        localStorage.setItem(this.tilepediaKey, JSON.stringify(this.tilepedia));
      } catch {}
    }, 600);
  }

  recordTileDiscovery(key) {
    if (this.isAIRunning() || key === null || key === undefined) return;
    const normKey = String(key);
    const exists = TILEPEDIA_CATALOG.some(e => e.key === normKey);
    if (!exists) return;

    this.tilepedia.counts[normKey] = (this.tilepedia.counts[normKey] || 0) + 1;
    this.saveTilepediaState();
    if (this.modal && this.modal.classList.contains('active') && this.currentTab === 'tilepedia') {
      this.renderTilepedia();
    }
  }

  getTilepediaProgress() {
    let discovered = 0;
    for (const entry of TILEPEDIA_CATALOG) {
      if ((this.tilepedia.counts[entry.key] || 0) > 0) {
        discovered++;
      }
    }
    return { discovered, total: TILEPEDIA_CATALOG.length };
  }

  renderTilepedia({ updateViewer = true } = {}) {
    const grid = document.getElementById('tilepedia-grid');
    const fill = document.getElementById('tilepedia-progress-fill');
    const text = document.getElementById('tilepedia-progress-text');
    if (!grid) return;

    const { discovered, total } = this.getTilepediaProgress();
    const pct = Math.round((discovered / total) * 100);
    if (fill) fill.style.width = `${pct}%`;
    if (text) text.textContent = `${discovered} / ${total} (${pct}%)`;

    grid.replaceChildren();
    TILEPEDIA_CATALOG.forEach(entry => {
      const count = this.tilepedia.counts[entry.key] || 0;
      const unlocked = count > 0;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `tilepedia-item ${unlocked ? 'unlocked' : 'locked'}${this.selectedTilepediaKey === entry.key ? ' selected' : ''}`;
      btn.dataset.key = entry.key;

      const badgeText = unlocked ? `×${count}` : '🔒';
      btn.innerHTML = `
        <div class="tilepedia-swatch" style="${unlocked ? `background: ${entry.bg}; color: ${entry.color};` : ''}">
          <span>${unlocked ? entry.label : '???'}</span>
        </div>
        <div class="tilepedia-item-meta">${badgeText}</div>
      `;

      btn.addEventListener('click', () => {
        if (this.selectedTilepediaKey === entry.key) return;
        this.selectedTilepediaKey = entry.key;
        this._syncSelectedTilepedia(grid);
      });
      grid.appendChild(btn);
    });

    this._renderTilepediaDetail({ updateViewer });
  }

  _syncSelectedTilepedia(grid) {
    if (grid) {
      grid.querySelectorAll('.tilepedia-item').forEach((btn) => {
        btn.classList.toggle('selected', btn.dataset.key === this.selectedTilepediaKey);
      });
    }
    this._renderTilepediaDetail({ updateViewer: true });
  }

  _renderTilepediaDetail({ updateViewer = true } = {}) {
    const detail = document.getElementById('tilepedia-detail-card');
    if (!detail) return;

    const activeEntry = TILEPEDIA_CATALOG.find(e => e.key === this.selectedTilepediaKey) || TILEPEDIA_CATALOG[0];
    const count = this.tilepedia.counts[activeEntry.key] || 0;
    const unlocked = count > 0;
    const tierText = t(activeEntry.tierKey) || '';
    const countText = unlocked
      ? (t('tilepedia_merges_count') || 'Số lần tạo / gộp: ×{count}').replace('{count}', count.toLocaleString())
      : '';
    const blockTitle = unlocked
      ? (t('tilepedia_block_name') || 'Khối {label}').replace('{label}', activeEntry.label)
      : (t('tilepedia_locked_title') || 'Khối Bí Ẩn');

    detail.dataset.tier = unlocked ? activeEntry.tierKey : 'locked';
    detail.innerHTML = `
      <div class="tilepedia-detail-swatch" style="${unlocked ? `background: ${activeEntry.bg}; color: ${activeEntry.color};` : ''}">
        ${unlocked ? activeEntry.label : '???'}
      </div>
      <div class="tilepedia-detail-info">
        <div class="tilepedia-detail-top">
          <span class="tilepedia-detail-name">${blockTitle}</span>
          <span class="tilepedia-detail-tier">${unlocked ? tierText : '🔒'}</span>
        </div>
        <p class="tilepedia-detail-desc">${unlocked ? (t(activeEntry.descKey) || '') : (t('tilepedia_locked_hint') || '')}</p>
        ${countText ? `<div class="tilepedia-detail-count">${countText}</div>` : ''}
      </div>
    `;

    if (this.currentTab === 'tilepedia') {
      this.updateStatusPill();
      if (updateViewer && this.trophyViewer) {
        this.trophyViewer.setTileExhibit(activeEntry.key, unlocked);
      }
    }
  }

  updateStatusPill() {
    const statusEl = document.getElementById('trophy-status-pill');
    if (!statusEl) return;

    if (this.currentTab === 'tilepedia') {
      const activeEntry = TILEPEDIA_CATALOG.find(e => e.key === this.selectedTilepediaKey) || TILEPEDIA_CATALOG[0];
      const unlocked = (this.tilepedia.counts[activeEntry.key] || 0) > 0;
      if (unlocked) {
        statusEl.className = 'trophy-status-pill unlocked';
        statusEl.textContent = (t('tilepedia_item_unlocked_pill') || '📘 ĐÃ KHAI PHÁ • KHỐI {label}')
          .replace('{label}', activeEntry.label);
      } else {
        statusEl.className = 'trophy-status-pill locked';
        statusEl.textContent = t('tilepedia_item_locked_pill') || '🔒 CHƯA KHAI PHÁ • KHỐI BÍ ẨN';
      }
    } else if (this.currentTab === 'boss') {
      const isDefeated = this.isBossDefeated();
      if (isDefeated) {
        statusEl.className = 'trophy-status-pill unlocked boss';
        statusEl.textContent = t('trophy_status_boss_unlocked') || '⚡ ĐÃ MỞ — CÚP CHINH PHỤC BOSS';
      } else {
        statusEl.className = 'trophy-status-pill locked';
        statusEl.textContent = t('trophy_status_boss_locked') || '🔒 KHÓA — HẠ BOSS ĐỂ MỞ';
      }
    } else {
      const completedCount = this.getCompletedCount();
      const totalCount = QUEST_DEFS.length;
      if (this.isAllCompleted()) {
        statusEl.className = 'trophy-status-pill unlocked';
        statusEl.textContent = t('trophy_status_c1_unlocked') || '🏆 ĐÃ MỞ — CÚP BẬC THẦY 2048';
      } else {
        statusEl.className = 'trophy-status-pill locked';
        const remaining = Math.max(0, totalCount - completedCount);
        const tmpl = t('trophy_locked_remaining') || t('trophy_status_c1_locked') || 'LOCKED — {n} QUESTS LEFT';
        statusEl.textContent = tmpl.replace('{n}', remaining);
      }
    }
    this.updateOverdriveButton();
  }

  isOverdriveUnlocked() {
    const c1Unlocked = this.isAllCompleted() || (this.state && !!this.state.trophy_unlocked);
    const bossUnlocked = this.isBossDefeated();
    return c1Unlocked || bossUnlocked;
  }

  updateOverdriveButton() {
    const btn = document.getElementById('btn-play-overdrive');
    const label = document.getElementById('overdrive-btn-label');
    if (!btn || !label) return;

    const unlocked = this.isOverdriveUnlocked();
    if (unlocked) {
      btn.disabled = false;
      btn.classList.remove('locked');
      btn.classList.add('unlocked');
      label.setAttribute('data-i18n', 'overdrive_play_btn');
      label.textContent = t('overdrive_play_btn') || '✨ CHƠI CHẾ ĐỘ ẨN OVERDRIVE (Khối 4-8, Cầu Vồng ★ & Điểm x1.5)';
    } else {
      btn.disabled = true;
      btn.classList.remove('unlocked');
      btn.classList.add('locked');
      label.setAttribute('data-i18n', 'overdrive_locked_btn');
      label.textContent = t('overdrive_locked_btn') || '🔒 Hoàn thành 7/7 Nhiệm vụ hoặc Diệt Boss để mở Chế Độ Ẩn';
    }
  }

  celebrateCurrentTab() {
    if (this.currentTab === 'boss') {
      if (this.game.soundManager) {
        if (this.game.soundManager.playFireworkBurst) {
          this.game.soundManager.playFireworkBurst();
        }
        if (this.game.soundManager.playBossExecutionFanfare && !this._bossFanfarePlaying) {
          this._bossFanfarePlaying = true;
          this.game.soundManager.playBossExecutionFanfare();
          setTimeout(() => { this._bossFanfarePlaying = false; }, 3200);
        }
      }
      this.triggerSekiroEmbers();
      if (this.game.particleSystem && this.trophyViewer && this.trophyViewer.camera) {
        this.game.particleSystem.screenShake(this.trophyViewer.camera, 0.24);
      }
      if (this.game.showSpellToast) {
        this.game.showSpellToast(t('toast_celebrate_boss'));
      }
    } else {
      if (this.game.soundManager) {
        if (this.game.soundManager.playFireworkBurst) {
          this.game.soundManager.playFireworkBurst();
        }
        if (this.game.soundManager.playChampionsLeagueFanfare && !this._fanfarePlaying) {
          this._fanfarePlaying = true;
          this.game.soundManager.playChampionsLeagueFanfare();
          setTimeout(() => { this._fanfarePlaying = false; }, 3000);
        }
      }
      this.triggerConfetti();
      if (this.game.particleSystem && this.trophyViewer && this.trophyViewer.camera) {
        this.game.particleSystem.screenShake(this.trophyViewer.camera, 0.14);
      }
      if (this.game.showSpellToast) {
        this.game.showSpellToast(t('toast_celebrate_c1'));
      }
    }
  }

  isAIRunning() {
    return !!(this.game && this.game.aiBot && this.game.aiBot.isRunning);
  }

  // --- Event Trackers ---

  recordMode(modeName) {
    if (this.isAIRunning() || !modeName) return;
    const q = this.state.q_all_modes;
    if (!q.modes) q.modes = [];
    if (!q.modes.includes(modeName)) {
      q.modes.push(modeName);
      q.current = q.modes.length;
      if (q.current >= 2 && !q.completed) {
        this.markCompleted('q_all_modes');
      } else {
        this.saveState();
      }
    }
  }

  recordMoveMergesAndTiles(mergesCount, maxTile) {
    if (this.isAIRunning()) return;
    let changed = false;

    if (mergesCount >= 3) {
      const qCombo = this.state.q_combo_3;
      if (mergesCount > qCombo.current) {
        qCombo.current = mergesCount;
        changed = true;
      }
      if (!qCombo.completed) {
        this.markCompleted('q_combo_3');
        changed = false; // markCompleted already calls saveState()
      }
    }

    if (maxTile >= 128) {
      const q128 = this.state.q_reach_128;
      if (maxTile > q128.current) {
        q128.current = maxTile;
        changed = true;
      }
      if (!q128.completed) {
        this.markCompleted('q_reach_128');
        changed = false;
      }
    }

    if (maxTile >= 2048) {
      const q2048 = this.state.q_reach_2048;
      if (maxTile > q2048.current) {
        q2048.current = maxTile;
        changed = true;
      }
      if (!q2048.completed) {
        this.markCompleted('q_reach_2048');
        changed = false;
      }
    }

    if (changed) this.saveState();
  }

  recordRushScore(score) {
    if (this.isAIRunning()) return;
    const q = this.state.q_rush_score;
    const prev = q.current;
    if (score > q.current) q.current = score;
    if (q.current >= 1000 && !q.completed) {
      this.markCompleted('q_rush_score');
    } else if (q.current !== prev) {
      this.saveState();
    }
  }

  recordBossDamage(damage) {
    if (this.isAIRunning() || !damage) return;
    const q = this.state.q_boss_hit;
    q.current = (q.current || 0) + damage;
    if (q.current >= 300 && !q.completed) {
      this.markCompleted('q_boss_hit');
    } else if (!q.completed) {
      this.saveState();
    }
  }

  recordBossDefeated() {
    if (this.isAIRunning()) return;
    try {
      localStorage.setItem('3d2048_boss_defeated', 'true');
    } catch {}

    // Ensure q_boss_hit is completed
    const q = this.state.q_boss_hit;
    if (q && !q.completed) {
      q.current = Math.max(q.current || 0, 300);
      this.markCompleted('q_boss_hit');
    }

    this.updateStatusPill();
    if (this.trophyViewer) {
      this.trophyViewer.bossUnlocked = true;
      if (this.currentTab === 'boss') {
        this.trophyViewer.setUnlocked(true);
      }
    }
  }

  recordSpell(spellType) {
    if (this.isAIRunning() || !spellType) return;
    const q = this.state.q_spells_master;
    if (!q.spells) q.spells = [];
    if (!q.spells.includes(spellType)) {
      q.spells.push(spellType);
      q.current = q.spells.length;
      if (q.current >= 3 && !q.completed) {
        this.markCompleted('q_spells_master');
      } else {
        this.saveState();
      }
    }
  }

  // --- Completion & Rewards ---

  markCompleted(questId) {
    if (this.isAIRunning()) return;
    const q = this.state[questId];
    if (!q || q.completed) return;

    q.completed = true;
    this.saveState();
    this.updateBadge();

    const def = QUEST_DEFS.find(d => d.id === questId);
    const title = def ? t(def.titleKey) : questId;

    if (this.game.showSpellToast) {
      const done = this.getCompletedCount();
      const total = QUEST_DEFS.length;
      const msg = (t('quest_completed_toast') || '🎉 HOÀN THÀNH: {title}! ({done}/{total})')
        .replace('{title}', title)
        .replace('{done}', done)
        .replace('{total}', total);
      this.game.showSpellToast(msg);
    }

    if (this.game.soundManager && this.game.soundManager.playSpellRecharge) {
      this.game.soundManager.playSpellRecharge();
    }

    // Check if ALL 7 are completed
    if (this.isAllCompleted() && !this.state.trophy_unlocked) {
      this.state.trophy_unlocked = true;
      this.saveState();
      setTimeout(() => {
        this.celebrateGrandTrophyUnlock();
      }, 600);
    }
  }

  getCompletedCount() {
    let count = 0;
    for (const def of QUEST_DEFS) {
      if (this.state[def.id] && this.state[def.id].completed) {
        count++;
      }
    }
    return count;
  }

  isAllCompleted() {
    return this.getCompletedCount() >= QUEST_DEFS.length;
  }

  updateBadge() {
    const completed = this.getCompletedCount();
    const total = QUEST_DEFS.length;
    if (this.badgeEl) {
      this.badgeEl.textContent = `${completed}/${total}`;
      if (completed >= total) {
        this.badgeEl.classList.add('all-done');
        this.badgeEl.textContent = '2048';
      } else {
        this.badgeEl.classList.remove('all-done');
      }
    }
  }

  celebrateGrandTrophyUnlock() {
    if (this.game.soundManager && this.game.soundManager.playChampionsLeagueFanfare) {
      this.game.soundManager.playChampionsLeagueFanfare();
    }

    this.triggerConfetti();

    if (this.game.showSpellToast) {
      this.game.showSpellToast(t('trophy_master_unlocked_toast') || '🏆 CHÚC MỪNG! Bạn đã mở khóa Cúp Bậc Thầy 2048!');
    }

    this.openModal('c1');
  }

  renderQuestList() {
    const listContainer = document.getElementById('trophy-quests-list');
    if (!listContainer) return;

    listContainer.replaceChildren();

    const completedCount = this.getCompletedCount();
    const totalCount = QUEST_DEFS.length;

    // Progress bar summary
    const summaryBar = document.getElementById('trophy-progress-fill');
    const summaryText = document.getElementById('trophy-progress-text');
    if (summaryBar) {
      const pct = Math.round((completedCount / totalCount) * 100);
      summaryBar.style.width = `${pct}%`;
    }
    if (summaryText) {
      summaryText.textContent = `${completedCount} / ${totalCount} (${Math.round((completedCount / totalCount) * 100)}%)`;
    }

    QUEST_DEFS.forEach((def) => {
      const q = this.state[def.id] || { completed: false, current: 0 };
      const isDone = q.completed;
      const progressVal = Math.min(q.current || 0, def.target);
      const pct = isDone ? 100 : Math.min(100, Math.round((progressVal / def.target) * 100));

      const card = document.createElement('div');
      card.className = `quest-item-card ${isDone ? 'completed' : ''}`;

      const unitStr = def.unit ? ` ${def.unit}` : '';

      card.innerHTML = `
        <div class="quest-item-icon">${def.icon}</div>
        <div class="quest-item-details">
          <div class="quest-item-header">
            <span class="quest-item-title">${t(def.titleKey)}</span>
            <span class="quest-item-status">${isDone ? '<span class="quest-done-badge"><svg class="ui-svg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="width:12px;height:12px;vertical-align:-1px;margin-right:3px;"><polyline points="20 6 9 17 4 12"/></svg>' + t('quest_completed') + '</span>' : progressVal + '/' + def.target + unitStr}</span>
          </div>
          <div class="quest-item-desc">${t(def.descKey)}</div>
          <div class="quest-item-progress-track">
            <div class="quest-item-progress-fill" style="width: ${pct}%"></div>
          </div>
        </div>
      `;
      listContainer.appendChild(card);
    });
  }

  openModal(tab = 'c1') {
    if (!this.modal) return;
    if (this._closeTimer) {
      clearTimeout(this._closeTimer);
      this._closeTimer = null;
    }

    this.modal.classList.add('active');
    this.modal.style.display = 'flex';

    const aiLockBanner = document.getElementById('trophy-ai-lock-banner');
    if (aiLockBanner) {
      aiLockBanner.style.display = this.isAIRunning() ? 'flex' : 'none';
    }
    if (this.isAIRunning() && this.game && this.game.showSpellToast) {
      this.game.showSpellToast(t('toast_ai_quest_lock') || '⚠️ AI Auto-Play đang bật: Thành tựu tạm khóa cho đến khi bạn tắt AI.');
    }

    this.renderQuestList();
    this.updateOverdriveButton();

    // Initialize or refresh 3D Trophy Viewer without redundant initial mesh build before switchTab
    const viewport = document.getElementById('trophy-3d-viewport');
    if (viewport) {
      if (!this.trophyViewer) {
        this.trophyViewer = new TrophyModalViewer(viewport, { skipInitialBuild: true });
      } else {
        this.trophyViewer.resume();
      }
      setTimeout(() => {
        if (this.trophyViewer) this.trophyViewer.resize();
      }, 50);
    }

    this._trophyNeedsRebuild = false;
    this.switchTab(tab);
  }

  closeModal() {
    this._celebrateTimers.forEach((id) => clearTimeout(id));
    this._celebrateTimers = [];
    if (this.trophyViewer) {
      this.trophyViewer.pause();
    }
    if (!this.modal) return;
    this.modal.classList.remove('active');
    if (this._closeTimer) clearTimeout(this._closeTimer);
    this._closeTimer = setTimeout(() => {
      this._closeTimer = null;
      if (this.modal && !this.modal.classList.contains('active')) {
        this.modal.style.display = 'none';
      }
    }, 240);
  }

  triggerConfetti() { return triggerConfetti.call(this); }
  triggerSekiroEmbers() { return triggerSekiroEmbers.call(this); }
}
