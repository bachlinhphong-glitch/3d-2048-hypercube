import * as THREE from 'three';
import { getGridPosition } from './board.js';
import { Tile3D } from './tile.js';
import { soundManager } from './sound.js';
import { t } from './i18n.js';

const SPELL_TYPES = ['undo', 'hint', 'swap', 'destroy'];
const SPELL_KEY_MAP = { hint: 'Hint', undo: 'Undo', swap: 'Swap', destroy: 'Destroy' };
const PICK_OFFSETS = [
  [0, -14], [0, 14], [-14, 0], [14, 0],
  [-12, -12], [12, -12], [-12, 12], [12, 12],
  [0, -22], [0, 22], [-22, 0], [22, 0]
];

export class SpellController {
  constructor(app) {
    this.app = app;
    this.hoveredTile = null;
    this.swapSelectedTileA = null;
    this.swapSelectedTileB = null;
    this.destroyTargetTile = null;
    this.hintGhostTimeout = null;
    this._raycaster = (typeof THREE !== 'undefined' && THREE.Raycaster) ? new THREE.Raycaster() : null;
    this._ndcVec = (typeof THREE !== 'undefined' && THREE.Vector2) ? new THREE.Vector2() : null;
    this._projVec = (typeof THREE !== 'undefined' && THREE.Vector3) ? new THREE.Vector3() : null;
    this._tileGroupCache = [];
  }

  getTileLabel(tile) {
    if (!tile) return '';
    return (tile.isWildcard || tile.value === 0) ? '★' : String(tile.value);
  }

  isTileSwapSelected(tile) {
    return Boolean(tile && (tile === this.swapSelectedTileA || tile === this.swapSelectedTileB || tile === this.destroyTargetTile));
  }

  _checkSpellUsable(type) {
    const status = this.app.gameLogic.getSpellStatus(type);
    if (status === 'depleted') {
      this.app.showSpellToast(t(`spell_err_${type}_depleted`) || 'Hết lượt dùng!');
      return false;
    }
    if (status === 'cooldown') {
      this.app.showSpellToast((t('spell_err_cooldown') || 'Đạt khối [{milestone}] để mở lại.').replace('{milestone}', this.app.gameLogic.nextRechargeMilestone));
      return false;
    }
    return true;
  }

  findTileFromPoint(clientX, clientY) {
    const app = this.app;
    if (!app.container || !app.sceneManager || !app.sceneManager.camera) return null;
    const rect = app.container.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    const isSliceFiltered = app.mode === '3x3x3' && typeof app.sliceMode === 'number';
    const tileGroups = this._tileGroupCache;
    tileGroups.length = 0;
    app._forEachTile3D(app.tiles3D, (tile, l) => {
      if (isSliceFiltered && l !== app.sliceMode) return;
      if (tile.group && !tile.isDimmed) tileGroups.push(tile.group);
    });
    if (tileGroups.length === 0) return null;

    const raycaster = this._raycaster || (this._raycaster = new THREE.Raycaster());
    const ndc = this._ndcVec || (this._ndcVec = new THREE.Vector2());

    const probe = (px, py) => {
      const x = ((px - rect.left) / rect.width) * 2 - 1;
      const y = -((py - rect.top) / rect.height) * 2 + 1;
      ndc.set(x, y);
      raycaster.setFromCamera(ndc, app.sceneManager.camera);
      const intersects = raycaster.intersectObjects(tileGroups, true);
      for (let i = 0; i < intersects.length; i++) {
        let obj = intersects[i].object;
        while (obj) {
          if (obj.userData && obj.userData.tileInstance) return obj.userData.tileInstance;
          obj = obj.parent;
        }
      }
      return null;
    };

    let hit = probe(clientX, clientY);
    if (hit) return hit;

    for (let i = 0; i < PICK_OFFSETS.length; i++) {
      hit = probe(clientX + PICK_OFFSETS[i][0], clientY + PICK_OFFSETS[i][1]);
      if (hit) return hit;
    }

    let closestTile = null;
    let minDistance = 140;
    const worldPos = this._projVec || (this._projVec = new THREE.Vector3());

    app._forEachTile3D(app.tiles3D, (tile, l) => {
      if ((isSliceFiltered && l !== app.sliceMode) || !tile.group || tile.isDimmed) return;
      tile.group.getWorldPosition(worldPos);
      worldPos.y += 0.25;
      worldPos.project(app.sceneManager.camera);
      if (worldPos.z >= 1) return;

      const screenX = rect.left + (worldPos.x * 0.5 + 0.5) * rect.width;
      const screenY = rect.top + (-(worldPos.y * 0.5) + 0.5) * rect.height;
      const dist = Math.hypot(clientX - screenX, clientY - screenY);
      if (dist < minDistance) {
        minDistance = dist;
        closestTile = tile;
      }
    });
    return closestTile;
  }

  handleCanvasPointerMove(clientX, clientY) {
    const app = this.app;
    if ((!app.isSwapMode && !app.isDestroyMode) || app.isAnimating || app.gameLogic.gameOver) return;
    const hitTile = this.findTileFromPoint(clientX, clientY);
    if (hitTile !== this.hoveredTile) {
      if (this.hoveredTile && !this.isTileSwapSelected(this.hoveredTile)) {
        this.hoveredTile.setHovered(false);
      }
      this.hoveredTile = hitTile;
      if (hitTile && !this.isTileSwapSelected(hitTile)) {
        hitTile.setHovered(true);
      }
    }
  }

  // ---- Rescue Mode ----
  hasRescueSpell() {
    return Boolean(this.app.gameLogic && this.app.gameLogic.hasRescueSpell());
  }

  enterRescueMode() {
    const app = this.app;
    if (app.isRescueMode || app.gameLogic.gameOver) return;
    app.isRescueMode = true;
    app.gameLogic.gameOver = false;
    this.showRescueBanner();
    this.updateRescueSpellPulses();
    soundManager?.playWarningChime?.();
    soundManager?.triggerHaptic?.('bomb');
  }

  exitRescueMode(success = true) {
    const app = this.app;
    if (!app.isRescueMode) return;
    app.isRescueMode = false;
    this.hideRescueBanner();
    this.clearRescueSpellPulses();
    if (success) {
      app.showSpellToast(t('rescue_success_toast') || '✨ Đã cứu bàn cờ!', true);
      soundManager?.playSpellRecharge?.();
      soundManager?.triggerHaptic?.('win');
    }
  }

  evaluateRescueState() {
    const app = this.app;
    if (!app.isRescueMode) return;
    if (app.gameLogic.hasValidMoves()) {
      this.exitRescueMode(true);
    } else if (this.hasRescueSpell()) {
      this.updateRescueSpellPulses();
      app.showSpellToast(t('rescue_still_stuck_toast') || 'Vẫn kẹt — dùng thêm phép!', true);
    } else {
      this.exitRescueMode(false);
      app.triggerGameOverModal();
    }
  }

  showRescueBanner() {
    const banner = document.getElementById('rescue-mode-banner');
    if (!banner) return;
    banner.style.display = 'block';
    void banner.offsetWidth;
    banner.classList.add('active');
  }

  hideRescueBanner() {
    const banner = document.getElementById('rescue-mode-banner');
    if (!banner) return;
    banner.classList.remove('active');
    setTimeout(() => {
      if (!this.app.isRescueMode) banner.style.display = 'none';
    }, 280);
  }

  updateRescueSpellPulses() {
    if (!this.app.isRescueMode) {
      this.clearRescueSpellPulses();
      return;
    }
    const gl = this.app.gameLogic;
    document.getElementById('btn-spell-undo')?.classList.toggle('spell-rescue-pulse', gl.canUndo());
    document.getElementById('btn-spell-swap')?.classList.toggle('spell-rescue-pulse', gl.canSwap());
    document.getElementById('btn-spell-destroy')?.classList.toggle('spell-rescue-pulse', gl.canDestroy());
  }

  clearRescueSpellPulses() {
    ['btn-spell-undo', 'btn-spell-swap', 'btn-spell-destroy'].forEach((id) => {
      document.getElementById(id)?.classList.remove('spell-rescue-pulse');
    });
  }

  giveUpFromRescueMode() {
    if (!this.app.isRescueMode) return;
    this.exitRescueMode(false);
    this.app.triggerGameOverModal();
  }

  // ---- Spell UI & Recharge ----
  updateSpellUI() {
    const app = this.app;
    const maxUses = app.gameLogic.maxSpellUses;
    const milestone = app.gameLogic.nextRechargeMilestone;

    SPELL_TYPES.forEach((type) => {
      const status = app.gameLogic.getSpellStatus(type);
      const spell = app.gameLogic.spells[type];
      const remaining = Math.max(0, maxUses - (spell ? spell.used : 0));
      const key = SPELL_KEY_MAP[type];
      const btn = app[`btnSpell${key}`];
      const badge = app[`badgeSpell${key}`];

      if (btn) {
        btn.classList.toggle('depleted', status === 'depleted');
        btn.classList.toggle('in-cooldown', status === 'cooldown');
        btn.classList.toggle('ready', status === 'ready');

        if (status === 'depleted') {
          btn.title = (t('spell_tooltip_depleted') || 'Hết lượt ({max}/{max})').replaceAll('{max}', maxUses);
        } else if (status === 'cooldown') {
          btn.title = (t('spell_tooltip_cooldown') || 'Đạt khối [{milestone}] để mở lại').replace('{milestone}', milestone);
        } else {
          btn.title = (t('spell_tooltip_ready') || 'Còn {rem}/{max} lượt').replace('{rem}', remaining).replace('{max}', maxUses);
        }

        if (type === 'swap' || type === 'destroy') {
          const isActive = type === 'swap' ? app.isSwapMode : app.isDestroyMode;
          btn.classList.toggle(`active-${type}`, isActive);
          const nameSpan = btn.querySelector('.spell-name');
          if (nameSpan) {
            nameSpan.textContent = isActive
              ? (t('spell_cancel_mode') || 'Hủy')
              : (t(`spell_${type}`) || (type === 'swap' ? 'Đổi chỗ' : 'Phá khối'));
          }
          if (isActive) {
            btn.title = t(`spell_tooltip_cancel_${type}`) || 'Hủy chọn';
          }
        }
      }

      if (badge) {
        if (status === 'depleted') {
          badge.textContent = '0';
          badge.title = (t('spell_badge_depleted') || 'Hết {max} lượt').replace('{max}', maxUses);
        } else if (status === 'cooldown') {
          badge.textContent = `${milestone}`;
          badge.title = (t('spell_badge_cooldown') || 'Đạt [{milestone}] để hồi').replace('{milestone}', milestone);
        } else {
          badge.textContent = `${remaining}`;
          badge.title = (t('spell_badge_ready') || 'Còn {rem}/{max}').replace('{rem}', remaining).replace('{max}', maxUses);
        }
      }
    });

    if (app.isRescueMode) this.updateRescueSpellPulses();
  }

  triggerSpellRecharge(milestone) {
    const app = this.app;
    soundManager.playSpellRecharge();
    [app.btnSpellHint, app.btnSpellUndo, app.btnSpellSwap, app.btnSpellDestroy].forEach((btn) => {
      if (btn) {
        btn.classList.remove('spell-recharge-anim');
        void btn.offsetWidth;
        btn.classList.add('spell-recharge-anim');
      }
    });
    app.showSpellToast((t('spell_recharged_toast') || '✨ Mốc [{milestone}] — Hồi lượt phép!').replace('{milestone}', milestone), true);
    this.updateSpellUI();
  }

  // ---- Hint ----
  handleSpellHint() {
    const app = this.app;
    if (app.isAnimating || app.gameLogic.gameOver || app.isAnyModalOpen()) return;
    if (app.isSwapMode) this.cancelSwapMode(null);
    if (app.isDestroyMode) this.cancelDestroyMode(null);
    if (!this._checkSpellUsable('hint')) return;

    let bestDir = app.aiBot?.findBestMove?.() || null;
    if (!bestDir) {
      const res = app.gameLogic.getBestMove();
      bestDir = res ? res.direction : null;
    } else {
      app.gameLogic.useHint();
    }
    if (!bestDir) {
      app.showSpellToast(t('spell_err_no_hint') || 'Không có nước đi!');
      return;
    }

    soundManager.playSpellHint();
    app.questManager?.recordSpell('hint');

    if (app.ghostPreview) {
      app.ghostPreview.showGhost(bestDir);
      if (this.hintGhostTimeout) clearTimeout(this.hintGhostTimeout);
      this.hintGhostTimeout = setTimeout(() => app.ghostPreview?.hideGhost(), 3500);
    }

    const isTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0) || window.innerWidth <= 768;
    const dirText = t(`${isTouch ? 'dir_touch_' : 'dir_desktop_'}${bestDir}`) || bestDir;
    app.showSpellToast(`${t('toast_hint_prefix') || 'GỢI Ý:'} ${dirText}`);
    this.updateSpellUI();
    app.saveGameState();
  }

  // ---- Undo ----
  handleSpellUndo() {
    const app = this.app;
    if (app.isAnimating || app.gameLogic.gameOver || app.isAnyModalOpen()) return;
    if (app.isSwapMode) this.cancelSwapMode(null);
    if (app.isDestroyMode) this.cancelDestroyMode(null);
    if (!this._checkSpellUsable('undo')) return;

    if (app.gameLogic.history.length === 0) {
      app.showSpellToast(t('spell_err_no_undo') || 'Chưa có nước đi để lùi!');
      return;
    }

    const res = app.gameLogic.undo();
    if (!res || !res.success) return;

    app._moveToken++;
    if (app._animWatchdog) {
      clearTimeout(app._animWatchdog);
      app._animWatchdog = null;
    }
    app._activeMoveContext = null;
    app.moveCount = Math.max(0, app.moveCount - 1);
    soundManager.playSpellUndo();
    app.questManager?.recordSpell('undo');

    app.cleanAllSceneTiles();
    let restoredMax = 2;
    app.tiles3D = app.createEmptyTileGrid();
    for (let l = 0; l < app.gameLogic.layers; l++) {
      for (let r = 0; r < app.gameLogic.rows; r++) {
        for (let c = 0; c < app.gameLogic.cols; c++) {
          const cell = app.gameLogic.grid[l][r][c];
          if (cell) {
            const tile3D = new Tile3D(l, r, c, cell.value, app.sceneManager.scene, app.currentShape, cell.isBomb, cell.bombCountdown, cell.isWildcard);
            tile3D.group.scale.set(1, 1, 1);
            app.tiles3D[l][r][c] = tile3D;
            cell.id = tile3D.id;
            if (cell.value > restoredMax) restoredMax = cell.value;
          }
        }
      }
    }
    app.maxTileValue = restoredMax;

    if (app.mode === '3x3x3') app.setSliceMode(app.sliceMode);
    app.updateScoreUI();
    this.updateSpellUI();
    app.updateDailyStreakUI();
    app.updateStreakFeverUI();
    app.updateDangerState();
    app.showSpellToast(t('spell_undo_done_toast') || '↩️ Đã lùi lại!');
    app.saveGameState();
    if (app.isRescueMode) this.evaluateRescueState();
  }

  // ---- Swap ----
  handleSpellSwap() {
    const app = this.app;
    if (app.isAnimating || app.gameLogic.gameOver || app.isAnyModalOpen()) return;
    if (app.isDestroyMode) this.cancelDestroyMode(null);
    if (app.isSwapMode) {
      this.cancelSwapMode();
      return;
    }
    if (!this._checkSpellUsable('swap')) return;

    app.isSwapMode = true;
    this.swapSelectedTileA = null;
    this.swapSelectedTileB = null;
    app.container.style.cursor = 'pointer';
    document.body.classList.add('in-swap-mode');
    if (app.sceneManager?.controls) app.sceneManager.controls.enabled = false;
    this.updateSpellUI();
    this.showSwapHud(t('swap_hud_step1') || 'Chọn khối 1...');
    app.showSpellToast(t('spell_swap_start_toast') || '⇄ Chọn 2 khối để đổi chỗ');
  }

  cancelSwapMode(toastMsg = undefined) {
    const app = this.app;
    if (!app.isSwapMode) return;
    app.isSwapMode = false;
    document.body.classList.remove('in-swap-mode');
    app.sceneManager?.setCameraLocked?.(!!app.isCameraLocked);
    if (this.hoveredTile) {
      if (!this.isTileSwapSelected(this.hoveredTile)) this.hoveredTile.setHovered(false);
      this.hoveredTile = null;
    }
    if (this.swapSelectedTileA) {
      this.swapSelectedTileA.setSelected(false);
      this.swapSelectedTileA = null;
    }
    if (this.swapSelectedTileB) {
      this.swapSelectedTileB.setSelected(false);
      this.swapSelectedTileB = null;
    }
    this.hideSwapHud();
    app.container.style.cursor = 'default';
    this.updateSpellUI();
    const finalMsg = toastMsg === undefined ? (t('spell_swap_cancelled_toast') || 'Đã hủy Đổi chỗ') : toastMsg;
    if (finalMsg) app.showSpellToast(finalMsg);
  }

  showSwapHud(stepText, tileAValue = null, tileBValue = null) {
    const app = this.app;
    if (!app.swapActionHud) return;
    app.swapActionHud.style.display = 'flex';
    if (app.swapHudText) app.swapHudText.textContent = stepText;

    if (app.swapHudPreview && app.swapTileATag && app.swapTileBTag) {
      if (tileAValue !== null) {
        app.swapHudPreview.style.display = 'flex';
        app.swapTileATag.textContent = tileAValue;
        app.swapTileATag.classList.add('selected');
        if (tileBValue !== null) {
          app.swapTileBTag.textContent = tileBValue;
          app.swapTileBTag.classList.add('selected');
        } else {
          app.swapTileBTag.textContent = '?';
          app.swapTileBTag.classList.remove('selected');
        }
      } else {
        app.swapHudPreview.style.display = 'none';
        app.swapTileATag.textContent = '--';
        app.swapTileBTag.textContent = '--';
      }
    }
    if (app.swapHudActionsConfirm) {
      app.swapHudActionsConfirm.style.display = (tileAValue !== null && tileBValue !== null) ? 'block' : 'none';
    }
  }

  hideSwapHud() {
    const app = this.app;
    if (!app.swapActionHud) return;
    app.swapActionHud.style.display = 'none';
    if (app.swapHudActionsConfirm) app.swapHudActionsConfirm.style.display = 'none';
    if (app.swapHudPreview) app.swapHudPreview.style.display = 'none';
  }

  handleCanvasClick(clientX, clientY, altX = null, altY = null) {
    const app = this.app;
    app.registerInteraction();
    if ((!app.isSwapMode && !app.isDestroyMode) || app.isAnimating || app.gameLogic.gameOver) return;

    let clickedTile = this.findTileFromPoint(clientX, clientY);
    if (!clickedTile && altX !== null && altY !== null) {
      clickedTile = this.findTileFromPoint(altX, altY);
    }

    if (app.isDestroyMode) {
      if (!clickedTile) {
        app.showSpellToast(t('spell_destroy_miss_toast') || 'Chạm vào 1 khối để phá!');
        return;
      }
      this.confirmExecuteDestroy(clickedTile);
      return;
    }

    if (!clickedTile) {
      if (!this.swapSelectedTileA) {
        this.showSwapHud(t('spell_swap_miss_hint') || 'Chạm trực tiếp vào 1 khối...');
      } else if (!this.swapSelectedTileB) {
        const labelA = this.getTileLabel(this.swapSelectedTileA);
        this.showSwapHud((t('spell_swap_selected_step1') || 'Đã chọn [{val}] — chọn khối 2').replace('{val}', labelA), labelA);
      }
      return;
    }

    const clickedLabel = this.getTileLabel(clickedTile);
    if (!this.swapSelectedTileA) {
      this.swapSelectedTileA = clickedTile;
      if (clickedTile.isHovered) clickedTile.setHovered(false);
      clickedTile.setSelected(true);
      soundManager.playSlide();
      const stepMsg = (t('spell_swap_selected_step1') || 'Đã chọn [{val}] — chọn khối 2').replace('{val}', clickedLabel);
      this.showSwapHud(stepMsg, clickedLabel);
      app.showSpellToast(stepMsg);
    } else if (this.swapSelectedTileA === clickedTile) {
      clickedTile.setSelected(false);
      this.swapSelectedTileA = null;
      if (this.swapSelectedTileB) {
        this.swapSelectedTileB.setSelected(false);
        this.swapSelectedTileB = null;
      }
      soundManager.playSlide();
      this.showSwapHud(t('swap_hud_step1') || 'Chọn khối 1...');
      app.showSpellToast(t('spell_swap_deselected') || 'Đã bỏ chọn');
    } else if (this.swapSelectedTileB === clickedTile) {
      this.confirmExecuteSwap();
    } else {
      const labelA = this.getTileLabel(this.swapSelectedTileA);
      if (clickedTile.value === this.swapSelectedTileA.value && !clickedTile.isWildcard && !this.swapSelectedTileA.isWildcard) {
        soundManager.playTileDrop();
        app.showSpellToast((t('spell_swap_same_val') || 'Cùng số [{val}], chọn khối khác!').replace('{val}', clickedLabel));
        return;
      }
      if (this.swapSelectedTileB) this.swapSelectedTileB.setSelected(false);
      this.swapSelectedTileB = clickedTile;
      clickedTile.setSelected(true);
      soundManager.playSlide();
      const confirmPrompt = (t('spell_swap_confirm_prompt') || 'Đổi [{a}] ⇄ [{b}]?')
        .replace('{a}', labelA)
        .replaceAll('{b}', clickedLabel);
      this.showSwapHud(confirmPrompt, labelA, clickedLabel);
      app.showSpellToast((t('spell_swap_confirm_toast') || 'Chạm lại [{b}] hoặc Xác nhận').replace('{b}', clickedLabel));
    }
  }

  async confirmExecuteSwap() {
    const app = this.app;
    if (!app.isSwapMode || !this.swapSelectedTileA || !this.swapSelectedTileB || app.isAnimating || app.gameLogic.gameOver) return;

    const tileA = this.swapSelectedTileA;
    const tileB = this.swapSelectedTileB;
    const labelA = this.getTileLabel(tileA);
    const labelB = this.getTileLabel(tileB);

    document.body.classList.remove('in-swap-mode');
    app.sceneManager?.setCameraLocked?.(!!app.isCameraLocked);
    if (this.hoveredTile) {
      this.hoveredTile.setHovered(false);
      this.hoveredTile = null;
    }
    tileA.setSelected(false);
    tileB.setSelected(false);
    this.swapSelectedTileA = null;
    this.swapSelectedTileB = null;
    app.isSwapMode = false;
    this.hideSwapHud();
    app.container.style.cursor = 'default';
    app.isAnimating = true;

    try {
      const posA = { l: tileA.layer, r: tileA.row, c: tileA.col };
      const posB = { l: tileB.layer, r: tileB.row, c: tileB.col };
      const swapResult = app.gameLogic.swapTiles(posA, posB);
      if (!swapResult || !swapResult.success) {
        app.showSpellToast(t('spell_swap_fail_toast') || 'Không thể đổi 2 ô này!');
        return;
      }

      app.tiles3D[posA.l][posA.r][posA.c] = tileB;
      app.tiles3D[posB.l][posB.r][posB.c] = tileA;
      soundManager.playSpellSwap();
      app.questManager?.recordSpell('swap');

      const pA = getGridPosition(posA.l, posA.r, posA.c);
      const pB = getGridPosition(posB.l, posB.r, posB.c);
      app.particleSystem.burst(pA.x, pA.y, pA.z, tileB.value);
      app.particleSystem.burst(pB.x, pB.y, pB.z, tileA.value);

      await Promise.race([
        Promise.all([tileA.slideTo(posB.l, posB.r, posB.c, 0.24), tileB.slideTo(posA.l, posA.r, posA.c, 0.24)]),
        new Promise((resolve) => setTimeout(resolve, 420))
      ]);

      app.reconcileSceneTiles();
      app.updateDangerState();
      app.showSpellToast((t('spell_swap_done_toast') || '⇄ Đã đổi [{a}] ⇄ [{b}]').replace('{a}', labelA).replace('{b}', labelB));
      app.saveGameState();
      if (app.isRescueMode) this.evaluateRescueState();
    } finally {
      app.isAnimating = false;
      this.updateSpellUI();
    }
  }

  // ---- Destroy ----
  handleSpellDestroy() {
    const app = this.app;
    if (app.isAnimating || app.gameLogic.gameOver || app.isAnyModalOpen()) return;
    if (app.isSwapMode) this.cancelSwapMode(null);
    if (app.isDestroyMode) {
      this.cancelDestroyMode();
      return;
    }
    if (!this._checkSpellUsable('destroy')) return;

    app.isDestroyMode = true;
    app.container.style.cursor = 'crosshair';
    document.body.classList.add('in-destroy-mode');
    if (app.sceneManager?.controls) app.sceneManager.controls.enabled = false;
    this.updateSpellUI();
    this.showDestroyHud();
  }

  cancelDestroyMode(toastMsg = undefined) {
    const app = this.app;
    if (!app.isDestroyMode) return;
    app.isDestroyMode = false;
    document.body.classList.remove('in-destroy-mode');
    app.sceneManager?.setCameraLocked?.(!!app.isCameraLocked);
    if (this.destroyTargetTile) {
      this.destroyTargetTile.setSelected(false);
      this.destroyTargetTile = null;
    }
    if (this.hoveredTile) {
      this.hoveredTile.setHovered(false);
      this.hoveredTile = null;
    }
    this.hideDestroyHud();
    app.container.style.cursor = 'default';
    this.updateSpellUI();
    const finalMsg = toastMsg === undefined ? (t('destroy_cancelled') || 'Đã hủy Phá khối') : toastMsg;
    if (finalMsg) app.showSpellToast(finalMsg);
  }

  showDestroyHud(stepText = null) {
    const app = this.app;
    if (!app.destroyActionHud) return;
    app.destroyActionHud.style.display = 'flex';
    if (app.destroyHudText) {
      app.destroyHudText.textContent = stepText || t('destroy_hud_step') || 'Chạm 1 khối để phá hủy!';
    }
  }

  hideDestroyHud() {
    if (this.app.destroyActionHud) this.app.destroyActionHud.style.display = 'none';
  }

  async confirmExecuteDestroy(tile) {
    const app = this.app;
    if (!tile || app.isAnimating || app.gameLogic.gameOver) return;
    app.isAnimating = true;

    try {
      let targetL = tile.layer;
      let targetR = tile.row;
      let targetC = tile.col;
      const val = tile.value;
      const tileLabel = this.getTileLabel(tile);

      if (!app.gameLogic.grid[targetL]?.[targetR]?.[targetC] || app.gameLogic.grid[targetL][targetR][targetC].value !== val) {
        app._forEachTile3D(app.tiles3D, (t3d, l, r, c) => {
          if (t3d === tile) {
            targetL = l; targetR = r; targetC = c;
          }
        });
      }

      if (this.destroyTargetTile) {
        this.destroyTargetTile.setSelected(false);
        this.destroyTargetTile = null;
      }
      this.cancelDestroyMode(null);

      const result = app.gameLogic.destroyTile({ l: targetL, r: targetR, c: targetC });
      if (!result || !result.success) {
        app.showSpellToast(t('spell_destroy_fail_toast') || 'Không thể phá khối này!');
        return;
      }

      soundManager.playBombExplode();
      app.questManager?.recordSpell('destroy');

      const pos = getGridPosition(targetL, targetR, targetC);
      app.particleSystem?.burst?.(pos.x, pos.y + 0.2, pos.z, 0xff2a55);
      app.sceneManager?.impulseCamera?.('merge', 0.8);

      if (app.tiles3D[targetL]?.[targetR]) app.tiles3D[targetL][targetR][targetC] = null;
      tile.dispose();

      app.showSpellToast((t('spell_destroy_done_toast') || '💣 Đã phá [{val}]!').replace('{val}', tileLabel));
      app.updateDangerState();
      app.saveGameState();
      if (app.isRescueMode) this.evaluateRescueState();
    } catch (err) {
      console.error('Destroy error:', err);
    } finally {
      app.isAnimating = false;
      this.updateSpellUI();
    }
  }
}
