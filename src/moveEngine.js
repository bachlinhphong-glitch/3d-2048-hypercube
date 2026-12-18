import gsap from 'gsap';
import { getGridPosition } from './board.js';
import { Tile3D } from './tile.js';
import { soundManager } from './sound.js';
import { t } from './i18n.js';
import { safeStorageGet, safeStorageSet } from './uiConfig.js';

export function reconcileSceneTiles(newlySpawnedTile = null) {
  if (!this.gameLogic || !this.sceneManager?.scene) return;
  if (!this.tiles3D) this.tiles3D = this.createEmptyTileGrid();

  const validGroups = new Set();
  for (let l = 0; l < this.gameLogic.layers; l++) {
    for (let r = 0; r < this.gameLogic.rows; r++) {
      for (let c = 0; c < this.gameLogic.cols; c++) {
        const logicTile = this.gameLogic.grid[l]?.[r]?.[c] || null;
        let tile3D = this.tiles3D[l]?.[r]?.[c] || null;

        if (!logicTile) {
          if (tile3D) {
            tile3D.dispose(true);
            this.tiles3D[l][r][c] = null;
          }
          continue;
        }

        const needsRebuild = !tile3D || tile3D._disposed || !tile3D.group?.parent ||
          (!!tile3D.isWildcard !== !!logicTile.isWildcard);

        if (needsRebuild) {
          if (tile3D && !tile3D._disposed) tile3D.dispose(true);
          tile3D = new Tile3D(l, r, c, logicTile.value, this.sceneManager.scene, this.currentShape, logicTile.isBomb, logicTile.bombCountdown, logicTile.isWildcard);
          this.tiles3D[l][r][c] = tile3D;
        } else {
          if (tile3D.value !== logicTile.value) tile3D.upgradeTo(logicTile.value);
          tile3D.setBombState(logicTile.isBomb, logicTile.bombCountdown);
          if (tile3D !== newlySpawnedTile) {
            tile3D.layer = l;
            tile3D.row = r;
            tile3D.col = c;
            const targetPos = getGridPosition(l, r, c);
            tile3D.group.position.set(targetPos.x, targetPos.y, targetPos.z);
            tile3D.group.scale.set(1, 1, 1);
            tile3D.group.rotation.set(0, 0, 0);
          }
        }
        if (tile3D?.group) validGroups.add(tile3D.group);
      }
    }
  }

  for (const child of [...this.sceneManager.scene.children]) {
    if (!child?.userData?.isTile3D) continue;
    const inst = child.userData.tileInstance;
    if (!validGroups.has(child) || inst?._disposed) {
      if (inst?.dispose) {
        inst.dispose(true);
      } else {
        gsap.killTweensOf(child);
        gsap.killTweensOf(child.position);
        gsap.killTweensOf(child.scale);
        gsap.killTweensOf(child.rotation);
        child.visible = false;
        child.parent?.remove(child);
      }
    }
  }
}

export function settleInFlightAnimations() {
  if (this._activeSlideTweens?.length) {
    this._activeSlideTweens.forEach((tw) => { try { tw?.totalProgress?.(1); } catch {} });
    this._activeSlideTweens = [];
  }
  if (this._activeMoveContext && this._activeMoveContext.token !== this._moveToken) {
    const ctx = this._activeMoveContext;
    this._activeMoveContext = null;
    this._disposeUnmergedSources(ctx.mergesToProcess);
  }
  this._forEachTile3D(this.tiles3D, (tile, l, r, c) => {
    if (!tile.group) return;
    gsap.killTweensOf(tile.group.position);
    gsap.killTweensOf(tile.group.scale);
    gsap.killTweensOf(tile.group.rotation);
    const pos = getGridPosition(l, r, c);
    tile.group.position.set(pos.x, pos.y, pos.z);
    tile.group.scale.set(1, 1, 1);
    tile.group.rotation.set(0, 0, 0);
  });
}

export function _disposeUnmergedSources(merges) {
  if (!Array.isArray(merges)) return;
  merges.forEach((m) => {
    if (m?.sourceTile && !m.sourceTile._disposed) {
      const surviving = this.tiles3D?.[m.targetL]?.[m.targetR]?.[m.targetC];
      if (surviving !== m.sourceTile) m.sourceTile.dispose(true);
    }
  });
}

export function _prepareMoveSlides(result, moveContext) {
  const slideDuration = this.graphicsQuality === 'high' ? 0.082 : 0.076;
  const slideMs = Math.round(slideDuration * 1000) + 120;
  const toAnimPromise = (tween) => {
    if (!tween || typeof tween.then !== 'function') return Promise.resolve();
    return new Promise((resolve) => {
      let done = false;
      let fallbackTimer = null;
      const finish = () => {
        if (done) return;
        done = true;
        if (fallbackTimer) { clearTimeout(fallbackTimer); fallbackTimer = null; }
        resolve();
      };
      try {
        tween.then(finish);
        if (typeof tween.eventCallback === 'function') {
          const prev = tween.eventCallback('onInterrupt');
          tween.eventCallback('onInterrupt', () => {
            if (typeof prev === 'function') try { prev(); } catch {}
            finish();
          });
        }
      } catch { finish(); }
      fallbackTimer = setTimeout(finish, slideMs);
    });
  };

  const animations = [];
  this._activeSlideTweens = [];
  const oldTiles3D = this.tiles3D.map((layer) => layer.map((row) => [...row]));
  this.tiles3D = this.createEmptyTileGrid();

  result.movements.forEach((m) => {
    const tile3D = oldTiles3D[m.from.l][m.from.r][m.from.c];
    if (!tile3D) return;
    const tween = tile3D.slideTo(m.to.l, m.to.r, m.to.c, slideDuration);
    animations.push(toAnimPromise(tween));
    if (tween) this._activeSlideTweens.push(tween);

    if (!m.mergedInto) {
      this.tiles3D[m.to.l][m.to.r][m.to.c] = tile3D;
    } else {
      moveContext.mergesToProcess.push({
        sourceTile: tile3D,
        targetL: m.to.l,
        targetR: m.to.r,
        targetC: m.to.c,
        newValue: m.newValue
      });
    }
  });

  for (let l = 0; l < this.gameLogic.layers; l++) {
    for (let r = 0; r < this.gameLogic.rows; r++) {
      for (let c = 0; c < this.gameLogic.cols; c++) {
        const logicTile = this.gameLogic.grid[l][r][c];
        if (!logicTile || this.tiles3D[l][r][c]) continue;
        const unchanged = oldTiles3D[l][r][c];
        if (unchanged && (unchanged.id === logicTile.id || unchanged.value === logicTile.value)) {
          logicTile.id = unchanged.id;
          this.tiles3D[l][r][c] = unchanged;
        } else {
          const fresh = new Tile3D(l, r, c, logicTile.value, this.sceneManager.scene, this.currentShape, logicTile.isBomb, logicTile.bombCountdown, logicTile.isWildcard);
          fresh.group.scale.set(1, 1, 1);
          this.tiles3D[l][r][c] = fresh;
          logicTile.id = fresh.id;
        }
        const placed = this.tiles3D[l][r][c];
        if (placed?.group) {
          const exp = getGridPosition(l, r, c);
          const cur = placed.group.position;
          if (Math.hypot(cur.x - exp.x, cur.y - exp.y, cur.z - exp.z) > 0.04) {
            placed.group.position.set(exp.x, exp.y, exp.z);
            placed.group.rotation.set(0, 0, 0);
            placed.group.scale.set(1, 1, 1);
          }
        }
      }
    }
  }

  const activeSet = new Set();
  this._forEachTile3D(this.tiles3D, (tile) => activeSet.add(tile));
  moveContext.mergesToProcess.forEach((m) => activeSet.add(m.sourceTile));
  this._forEachTile3D(oldTiles3D, (oldT) => { if (!activeSet.has(oldT)) oldT.dispose(true); });

  return animations;
}

export function _processMoveMerges(mergesToProcess, result, prevStreak) {
  let maxMergedVal = 0;
  let lastMergeScreenPos = null;
  const bossLoopMult = (this.isBossRaid && this.bossManager?.loop > 1) ? (1 + (this.bossManager.loop - 1) * 0.5) : 1.0;
  const totalPopupMult = (result.scoreMultiplier || 1.0) * bossLoopMult;
  const effectiveAudioStreak = Math.min(8, Math.floor((result.mergeStreak || 0) / 1.5));

  mergesToProcess.forEach((m) => {
    const surviving = this.tiles3D[m.targetL][m.targetR][m.targetC];
    maxMergedVal = Math.max(maxMergedVal, m.newValue);
    this.mergeCount++;
    this.maxTileValue = Math.max(this.maxTileValue, m.newValue);
    this.mergeTierCounts[m.newValue] = (this.mergeTierCounts[m.newValue] || 0) + 1;
    this.questManager?.recordTileDiscovery(m.newValue);

    if (surviving && surviving !== m.sourceTile) {
      m.sourceTile.dispose(true);
      surviving.upgradeTo(m.newValue);
    } else if (!surviving) {
      const logicCell = this.gameLogic.grid[m.targetL]?.[m.targetR]?.[m.targetC];
      if (logicCell && m.sourceTile && !m.sourceTile._disposed) {
        this.tiles3D[m.targetL][m.targetR][m.targetC] = m.sourceTile;
        m.sourceTile.upgradeTo(logicCell.value);
      } else {
        m.sourceTile?.dispose(true);
      }
    }

    this.comboCount++;
    const pos = getGridPosition(m.targetL, m.targetR, m.targetC);
    if (this.graphicsQuality === 'high') {
      this.sceneManager?.impulseCamera?.('merge', Math.min(2.0, m.newValue / 128));
      if (this.board?.group) {
        gsap.killTweensOf(this.board.group.position);
        gsap.to(this.board.group.position, { y: -0.015, duration: 0.04, yoyo: true, repeat: 1, ease: 'power2.out' });
      }
    }
    soundManager.playMerge(m.newValue, Math.max(this.comboCount, effectiveAudioStreak));
    if (m.newValue >= 128) this.particleSystem?.supernovaBurst?.(pos.x, pos.y + 0.25, pos.z, m.newValue, this.sceneManager.camera);
    if (this.isBossRaid && this.bossManager) this.bossManager.onTileMerge(m.newValue, { l: m.targetL, r: m.targetR, c: m.targetC });

    const screenPos = this.hudEffects.project3DToScreen(pos.x, pos.y + 0.6, pos.z);
    lastMergeScreenPos = screenPos;
    const popupText = totalPopupMult > 1.01
      ? `+${Math.round(m.newValue * totalPopupMult)} (x${Number(totalPopupMult.toFixed(1))})`
      : `+${m.newValue}`;
    this.hudEffects.spawnFloatingScore(popupText, screenPos, m.newValue);

    if (!this.aiBot?.isRunning) {
      if (this._cachedMaxTile === undefined) {
        this._cachedMaxTile = parseInt(safeStorageGet('3d2048_max_tile', '0'), 10) || 0;
      }
      if (m.newValue > this._cachedMaxTile) {
        this._cachedMaxTile = m.newValue;
        safeStorageSet('3d2048_max_tile', String(m.newValue));
      }
    }
    if (m.newValue >= 64 && !this.celebratedMilestones.has(m.newValue)) {
      this.celebratedMilestones.add(m.newValue);
      this.hudEffects.showMilestoneCelebration(m.newValue);
    }
  });

  this.updateStreakFeverUI(prevStreak < 5 && (result.mergeStreak || 0) >= 5);
  if (this.comboCount >= 2) this.hudEffects.showComboCallout(this.comboCount, lastMergeScreenPos);
  if (maxMergedVal >= 64 || (this.currentTheme === 'neon' && maxMergedVal >= 32)) {
    this.particleSystem.screenShake(this.sceneManager.camera, maxMergedVal >= 128 ? 0.35 : 0.2);
  }

  if (this.questManager) {
    let currentMaxTile = 0;
    this._forEachTile3D(this.tiles3D, (tile) => { if (tile.value > currentMaxTile) currentMaxTile = tile.value; });
    this.questManager.recordMoveMergesAndTiles(this.comboCount, Math.max(maxMergedVal, currentMaxTile));
    if (this.isRushMode) this.questManager.recordRushScore(this.gameLogic.score);
    this.updateTrophyMascot();
  }

  if (this.isRushMode) {
    if (maxMergedVal > 0) this.addRushTime(maxMergedVal <= 8 ? 0.25 : maxMergedVal <= 64 ? 0.75 : 1.5);
    if (result.defusedBombs > 0) {
      soundManager.playBombDefused();
      const bonus = 2.0 * result.defusedBombs;
      this.addRushTime(bonus);
      this.showSpellToast((t('rush_bomb_defused_toast') || '🛡️ +{time}s!').replace('{time}', bonus.toFixed(1)));
    }
    if (result.explodedBombs?.length > 0) {
      soundManager.playBombExplode();
      const penalty = 8.0 * result.explodedBombs.length;
      this.rushTime = Math.max(0, this.rushTime - penalty);
      this.particleSystem.screenShake(this.sceneManager.camera, 0.75);
      soundManager.triggerHaptic?.('bomb');
      this.showSpellToast((t('rush_bomb_detonated_toast') || '💥 -{time}s!').replace('{time}', penalty.toFixed(1)), true);
    }
    this._forEachTile3D(this.tiles3D, (tile, l, r, c) => {
      const logicTile = this.gameLogic.grid[l][r][c];
      if (logicTile) tile.setBombState(logicTile.isBomb, logicTile.bombCountdown);
    });
  }
}

export function _handleNoMovesOutcome() {
  if (!(this.isRushMode && this.rushTime <= 0) && this.spells.hasRescueSpell()) {
    this.gameLogic.gameOver = false;
    this.spells.enterRescueMode();
    this.saveGameState();
  } else {
    this.triggerGameOverModal();
  }
}

export function _armMoveWatchdog(moveToken, moveContext) {
  if (this._animWatchdog) clearTimeout(this._animWatchdog);
  this._animWatchdog = setTimeout(() => {
    if (!this.isAnimating || this._moveToken !== moveToken) return;
    console.warn('⚠️ Animation watchdog settling stalled move!');
    this._moveToken++;
    this.settleInFlightAnimations();
    if (!moveContext.spawned && !this.gameLogic.gameOver) {
      moveContext.spawned = true;
      this.reconcileSceneTiles(this.spawnTile());
    } else {
      this.reconcileSceneTiles();
    }
    this._activeMoveContext = null;
    this.isAnimating = false;
    if (!this.gameLogic.hasValidMoves()) {
      this.gameLogic.gameOver = true;
      this.moveQueue.length = 0;
      this._handleNoMovesOutcome();
      return;
    }
    if (!this.isAnyModalOpen() && this.moveQueue.length > 0 && !this.gameLogic.gameOver) {
      const next = this.moveQueue.shift();
      queueMicrotask(() => this.handleMove(next));
    } else if (this.isAnyModalOpen()) {
      this.moveQueue.length = 0;
    }
  }, 450);
}

export function _snapTilesAfterMove(newlySpawnedTile) {
  this._forEachTile3D(this.tiles3D, (tile, l, r, c) => {
    if (!tile.group) return;
    tile.setHeld(false);
    tile.isSelected = false;
    tile.isHovered = false;
    const pos = getGridPosition(l, r, c);
    if (Math.hypot(tile.group.position.x - pos.x, tile.group.position.y - pos.y, tile.group.position.z - pos.z) > 0.04) {
      tile.group.position.set(pos.x, pos.y, pos.z);
    }
    tile.group.rotation.set(0, 0, 0);
    if (tile !== newlySpawnedTile && (tile.group.scale.x < 0.8 || tile.group.scale.y < 0.8 || tile.group.scale.z < 0.8)) {
      tile.group.scale.set(1, 1, 1);
    }
  });
}

export function _showVictoryModal(isGameOver) {
  soundManager.playWin();
  this.saveGameState();
  this.showModal({
    title: t('modal_victory_title') || '👑 CHINH PHỤC 2048!',
    message: t('modal_victory_msg'),
    primaryText: t('modal_btn_continue'),
    secondaryText: t('modal_btn_new_game'),
    isVictory: true,
    onPrimary: () => {
      this.gameLogic.keepPlaying = true;
      this.hideModal();
      this.isAnimating = false;
      if (isGameOver) this._handleNoMovesOutcome();
      else if (this.isRescueMode) this.spells.exitRescueMode(true);
    },
    onSecondary: () => this.startNewGame()
  });
}

export async function handleMove(direction) {
  this.registerInteraction();
  this.hudEffects.dismissFirstSwipeGuide();
  this.ghostPreview?.hideGhost();

  if (this.isAnimating) {
    if (this.moveQueue.length < this.maxQueuedMoves) this.moveQueue.push(direction);
    return;
  }
  if (this.isSwapMode) this.spells.cancelSwapMode();
  if (this.isDestroyMode) this.spells.cancelDestroyMode();

  if (this.gameLogic.gameOver || !this.gameLogic.hasValidMoves()) {
    this._handleNoMovesOutcome();
    return;
  }

  const prevStreak = this.gameLogic.mergeStreak || 0;
  const result = this.gameLogic.move(direction);
  if (!result.moved) {
    if (!this.gameLogic.hasValidMoves()) this._handleNoMovesOutcome();
    return;
  }

  this.isAnimating = true;
  this._forEachTile3D(this.tiles3D, (tile) => {
    if (!tile.group) return;
    gsap.killTweensOf(tile.group.scale);
    gsap.killTweensOf(tile.group.rotation);
    tile.group.scale.set(1, 1, 1);
    tile.group.rotation.set(0, 0, 0);
  });

  const moveToken = ++this._moveToken;
  const moveContext = { token: moveToken, mergesToProcess: [], spawned: false };
  this._activeMoveContext = moveContext;
  this._armMoveWatchdog(moveToken, moveContext);

  try {
    this.moveCount++;
    this.comboCount = 0;
    this.recentMoves.push(performance.now());
    if (this.recentMoves.length > 240) this.recentMoves.splice(0, this.recentMoves.length - 180);

    if (direction === 'layerUp' || direction === 'layerDown') {
      soundManager.playLayerMove(direction === 'layerUp' ? 'up' : 'down');
    } else {
      soundManager.playSlide();
    }
    if (this.graphicsQuality === 'high') {
      this.reactBoardToMove(direction);
      this.sceneManager?.impulseCamera?.(direction, 1.0);
    }

    await Promise.all(this._prepareMoveSlides(result, moveContext));
    this.settleInFlightAnimations();
    if (moveToken !== this._moveToken) {
      this._disposeUnmergedSources(moveContext.mergesToProcess);
      return;
    }

    this._processMoveMerges(moveContext.mergesToProcess, result, prevStreak);
    this.updateScoreUI(result.scoreAdded);
    if (result.spellRecharged) this.spells.triggerSpellRecharge(result.milestoneAchieved);

    const newlySpawnedTile = this.spawnTile();
    moveContext.spawned = true;
    this.reconcileSceneTiles(newlySpawnedTile);
    if (this._activeMoveContext === moveContext) this._activeMoveContext = null;

    const isGameOver = !this.gameLogic.hasValidMoves();
    this.gameLogic.gameOver = isGameOver;
    this.dailyStreak.recordMove();
    this.updateDangerState();
    this._snapTilesAfterMove(newlySpawnedTile);

    if (result.won && !this.isBossRaid) {
      this._showVictoryModal(isGameOver);
      return;
    }
    if (isGameOver) {
      this._handleNoMovesOutcome();
      return;
    }
    if (this.isRescueMode) this.spells.exitRescueMode(true);
    this.saveGameState();
  } catch (err) {
    console.error('Error during move processing:', err);
  } finally {
    if (moveToken === this._moveToken) {
      if (this._animWatchdog) {
        clearTimeout(this._animWatchdog);
        this._animWatchdog = null;
      }
      if (this._activeMoveContext === moveContext) this._activeMoveContext = null;
      this.isAnimating = false;

      if (this.moveQueue.length > 0 && !this.gameLogic.gameOver) {
        if (!this.isAnyModalOpen()) {
          const nextMove = this.moveQueue.shift();
          queueMicrotask(() => this.handleMove(nextMove));
        } else {
          this.moveQueue.length = 0;
        }
      }
    }
  }
}

// ================= MODALS & TELEMETRY =================
