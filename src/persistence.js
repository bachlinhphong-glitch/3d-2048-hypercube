import { Tile3D } from './tile.js';
import { t } from './i18n.js';
import { safeStorageGet, safeStorageSet, safeStorageRemove } from './uiConfig.js';

export class GamePersistenceManager {
  constructor(app) {
    this.app = app;
    this._saveTimer = null;
  }

  saveGameState(immediate = false) {
    if (this._saveTimer) {
      clearTimeout(this._saveTimer);
      this._saveTimer = null;
    }
    if (immediate) {
      this._flushSaveGameState();
    } else {
      this._saveTimer = setTimeout(() => {
        this._saveTimer = null;
        this._flushSaveGameState();
      }, 250);
    }
  }

  _flushSaveGameState() {
    const app = this.app;
    try {
      if (app.gameLogic.gameOver) {
        this.clearSavedGameState();
        return;
      }
      const state = app.gameLogic.serializeState();
      state.rushTime = app.rushTime;
      state.rushElapsed = app.rushElapsed || 0;
      state.rushLevel = app.rushLevel || 1;
      state.moveCount = app.moveCount;
      state.elapsedSeconds = Math.round((Date.now() - app.matchStartTime) / 1000);
      state.maxTileValue = app.maxTileValue;
      state.mergeCount = app.mergeCount;
      state.mergeTierCounts = app.mergeTierCounts;
      if (app.isBossRaid && app.bossManager) {
        state.isBossRaid = true;
        state.bossState = {
          loop: app.bossManager.loop || 1,
          phase: app.bossManager.phase,
          hp: app.bossManager.hp,
          maxHp: app.bossManager.maxHp,
          timer: app.bossManager.timer,
          clearTime: app.bossManager.clearTime
        };
      }
      safeStorageSet(`3d2048_saved_${app.mode}`, JSON.stringify(state));
    } catch {}
  }

  clearSavedGameState() {
    if (this._saveTimer) {
      clearTimeout(this._saveTimer);
      this._saveTimer = null;
    }
    safeStorageRemove(`3d2048_saved_${this.app.mode}`);
  }

  _restoreBossState(data) {
    const app = this.app;
    const bossBtn = document.getElementById('btn-toggle-boss');
    if (data.isBossRaid && app.bossManager) {
      app.isBossRaid = true;
      app.bossManager.isActive = true;
      const savedPhase = data.bossState?.phase || 1;
      const savedLoop = data.bossState?.loop || 1;
      app.bossManager.loop = savedLoop;
      app.bossManager.applyPhaseVisuals(savedPhase, false);
      if (data.bossState) {
        app.bossManager.maxHp = data.bossState.maxHp || app.bossManager.maxHp;
        app.bossManager.hp = data.bossState.hp !== undefined ? data.bossState.hp : app.bossManager.maxHp;
        app.bossManager.timer = data.bossState.timer !== undefined ? data.bossState.timer : 120.0;
        app.bossManager.clearTime = data.bossState.clearTime || 0;
      }
      app.gameLogic.scoreMultiplier = 1.0 + (savedLoop - 1) * 0.5;
      document.body.classList.add('in-boss-mode');
      if (bossBtn) {
        bossBtn.classList.add('active');
        const textEl = bossBtn.querySelector('.btn-text');
        if (textEl) textEl.textContent = t('btn_boss_active');
      }
      if (app.bossManager.hudEl) app.bossManager.hudEl.style.display = 'flex';
      if (app.bossManager.boss3D) {
        app.bossManager.boss3D.setVisible(true);
        app.bossManager.boss3D.setPhase(app.bossManager.phase, false);
        app.bossManager.boss3D.setHpRatio(app.bossManager.hp / app.bossManager.maxHp);
      }
      app.sceneManager?.setBossCamera(true);
      app.bossManager.updateHUD?.();
    } else if (app.isBossRaid || app.bossManager?.isActive) {
      app.toggleBossRaid(false);
    } else {
      app.isBossRaid = false;
      if (bossBtn) {
        bossBtn.classList.remove('active');
        const textEl = bossBtn.querySelector('.btn-text');
        if (textEl) textEl.textContent = t('btn_boss');
      }
    }
    app.syncModeTriggerUI?.();
  }

  _rebuildTilesFromGrid(grid) {
    const app = this.app;
    for (let l = 0; l < grid.length; l++) {
      for (let r = 0; r < grid[l].length; r++) {
        for (let c = 0; c < grid[l][r].length; c++) {
          const cell = grid[l][r][c];
          if (!cell) continue;
          const tile3D = new Tile3D(
            l, r, c, cell.value, app.sceneManager.scene, app.currentShape,
            cell.isBomb, cell.bombCountdown, cell.isWildcard
          );
          app.tiles3D[l][r][c] = tile3D;
          app.gameLogic.setTile(l, r, c, {
            value: cell.value,
            id: tile3D.id,
            isBomb: cell.isBomb,
            bombCountdown: cell.bombCountdown,
            isWildcard: cell.isWildcard
          });
          tile3D.spawnAnimation();
          app.maxTileValue = Math.max(app.maxTileValue, cell.value);
        }
      }
    }
  }

  restoreSavedGame() {
    const app = this.app;
    try {
      const raw = safeStorageGet(`3d2048_saved_${app.mode}`);
      if (!raw) return false;
      const data = JSON.parse(raw);
      if (!data?.grid || data.gameOver) return false;

      let tileCount = 0;
      data.grid.forEach((layer) => layer.forEach((row) => row.forEach((c) => { if (c) tileCount++; })));
      if (tileCount === 0) return false;

      app.cleanAllSceneTiles();
      app.tiles3D = app.createEmptyTileGrid();
      app.particleSystem.clear();

      app.gameLogic.deserializeState(data);
      app.isRushMode = !!app.gameLogic.isRushMode;
      if (app.rushToggleBtn) {
        const textEl = app.rushToggleBtn.querySelector('.btn-text');
        if (textEl) textEl.textContent = t('btn_rush') || 'RUSH';
        app.rushToggleBtn.classList.toggle('active', app.isRushMode);
      }
      if (app.rushPanel) app.rushPanel.style.display = app.isRushMode ? 'flex' : 'none';
      app.isOverdriveMode = !!app.gameLogic.isOverdriveMode;
      app.updateOverdriveHUD();
      app.rushTime = typeof data.rushTime === 'number' ? data.rushTime : 25.0;
      app.rushElapsed = data.rushElapsed || 0;
      app.rushLevel = data.rushLevel || 1;
      app.gameLogic.rushLevel = app.rushLevel;
      app.updateRushHeatBadge();
      app.syncModeTriggerUI?.();

      app.moveCount = data.moveCount || 0;
      app.elapsedSeconds = data.elapsedSeconds || 0;
      app.matchStartTime = Date.now() - (app.elapsedSeconds * 1000);
      app.maxTileValue = data.maxTileValue || 2;
      app.mergeCount = data.mergeCount || 0;
      app.mergeTierCounts = data.mergeTierCounts || {};

      this._rebuildTilesFromGrid(data.grid);
      this._restoreBossState(data);

      app.updateScoreUI();
      app.updateSpellUI();
      app.updateDailyStreakUI();
      app.updateStreakFeverUI();
      app.updateDangerState();
      app.showSpellToast(t('toast_restore_saved'));

      if (!app.gameLogic.hasValidMoves()) {
        setTimeout(() => {
          if (app.spells.hasRescueSpell()) app.spells.enterRescueMode();
          else app.triggerGameOverModal();
        }, 300);
      }
      return true;
    } catch (e) {
      console.warn('Could not restore saved game:', e);
      return false;
    }
  }
}
