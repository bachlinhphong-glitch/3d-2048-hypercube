// Pre-computed traversal arrays: 100% zero-allocation during directional slides
const INDICES_CACHE = {
  1: { forward: [0], reverse: [0] },
  3: { forward: [0, 1, 2], reverse: [2, 1, 0] },
  4: { forward: [0, 1, 2, 3], reverse: [3, 2, 1, 0] }
};

const DIRECTION_VECTORS = {
  up:        { l: 0,  r: -1, c: 0 },
  down:      { l: 0,  r: 1,  c: 0 },
  left:      { l: 0,  r: 0,  c: -1 },
  right:     { l: 0,  r: 0,  c: 1 },
  layerUp:   { l: 1,  r: 0,  c: 0 },
  layerDown: { l: -1, r: 0,  c: 0 }
};

function createDefaultSpells() {
  return {
    hint: { used: 0, ready: true },
    undo: { used: 0, ready: true },
    swap: { used: 0, ready: true },
    destroy: { used: 0, ready: true }
  };
}

function cloneSpells(spells) {
  return {
    hint: spells?.hint ? { used: Number(spells.hint.used) || 0, ready: !!spells.hint.ready } : { used: 0, ready: true },
    undo: spells?.undo ? { used: Number(spells.undo.used) || 0, ready: !!spells.undo.ready } : { used: 0, ready: true },
    swap: spells?.swap ? { used: Number(spells.swap.used) || 0, ready: !!spells.swap.ready } : { used: 0, ready: true },
    destroy: spells?.destroy ? { used: Number(spells.destroy.used) || 0, ready: !!spells.destroy.ready } : { used: 0, ready: true }
  };
}

function safeCellLogVal(cell) {
  if (!cell) return 0;
  if (cell.isWildcard || cell.value <= 0) return 4;
  return Math.log2(cell.value);
}

// Static Corner snake gradient matrices for 4x4 evaluation
const STATIC_SNAKE_4X4 = [
  // Top-Left snake
  [
    [2048, 1024, 512, 256],
    [16,   32,   64,  128],
    [8,    4,    2,   1  ],
    [0.5,  0.25, 0.1, 0  ]
  ],
  // Top-Right snake
  [
    [256, 512, 1024, 2048],
    [128,  64,   32,   16],
    [1,    2,    4,    8 ],
    [0,   0.1, 0.25, 0.5 ]
  ],
  // Bottom-Left snake
  [
    [0.5,  0.25, 0.1, 0  ],
    [8,    4,    2,   1  ],
    [16,   32,   64,  128],
    [2048, 1024, 512, 256]
  ],
  // Bottom-Right snake
  [
    [0,   0.1, 0.25, 0.5 ],
    [1,    2,    4,    8 ],
    [128,  64,   32,   16],
    [256, 512, 1024, 2048]
  ]
];

export class Game2048Logic {
  constructor(mode = '4x4') {
    this.mode = mode; // '4x4' or '3x3x3'
    this.initDimensions();

    this.grid = this.createEmptyGrid();
    this.score = 0;
    this.bestScore = this.loadBestScore();
    this.won = false;
    this.keepPlaying = false;
    this.gameOver = false;
    this.scoreMultiplier = 1.0;

    // Rush & Overdrive & Streak State
    this.isRushMode = false;
    this.rushLevel = 1;
    this.isOverdriveMode = false;
    this.moveCount = 0;
    this.mergeStreak = 0;
    this.maxMergeStreak = 0;

    // Summoner Spells / Phép bổ trợ (Gợi ý, Đi lại, Đổi vị trí)
    // Tối đa 2 lần trong 1 game. Dùng 1 lần thì rơi vào hồi chiêu.
    // Hồi chiêu khi đạt mốc 256, sau đó gấp đôi (512, 1024, 2048...).
    this.maxSpellUses = 2;
    this.nextRechargeMilestone = 256;
    this.spells = createDefaultSpells();
    this.history = [];
  }

  initDimensions() {
    if (this.mode === '3x3x3') {
      this.layers = 3;
      this.rows = 3;
      this.cols = 3;
    } else {
      this.layers = 1;
      this.rows = 4;
      this.cols = 4;
    }
  }

  setMode(mode) {
    this.mode = mode;
    this.initDimensions();
    this.reset();
  }

  setRushMode(enabled) {
    this.isRushMode = enabled;
    this.rushLevel = 1;
    this.moveCount = 0;
    this.mergeStreak = 0;
  }

  setOverdriveMode(enabled) {
    this.isOverdriveMode = !!enabled;
    this.scoreMultiplier = this.isOverdriveMode ? 1.5 : 1.0;
    this.moveCount = 0;
    this.mergeStreak = 0;
  }

  createEmptyGrid() {
    const lCount = this.layers;
    const rCount = this.rows;
    const cCount = this.cols;
    const grid = new Array(lCount);
    for (let l = 0; l < lCount; l++) {
      const layer = new Array(rCount);
      for (let r = 0; r < rCount; r++) {
        const row = new Array(cCount);
        for (let c = 0; c < cCount; c++) {
          row[c] = null;
        }
        layer[r] = row;
      }
      grid[l] = layer;
    }
    return grid;
  }

  loadBestScore() {
    try {
      const key = `3d2048_best_${this.mode}`;
      return parseInt(localStorage.getItem(key) || '0', 10);
    } catch {
      return 0;
    }
  }

  saveBestScore() {
    try {
      const key = `3d2048_best_${this.mode}`;
      localStorage.setItem(key, String(this.bestScore));
    } catch {}
  }

  reset() {
    this.grid = this.createEmptyGrid();
    this.score = 0;
    this.bestScore = this.loadBestScore();
    this.won = false;
    this.keepPlaying = false;
    this.gameOver = false;
    this.scoreMultiplier = this.isOverdriveMode ? 1.5 : 1.0;
    this.moveCount = 0;
    this.mergeStreak = 0;
    this.maxMergeStreak = 0;

    // Reset summoner spells (mỗi bổ trợ tối đa 2 lần/game, dùng 1 lần thì chờ hồi chiêu mốc 256)
    this.rushLevel = 1;
    this.maxSpellUses = 2;
    this.nextRechargeMilestone = 256;
    this.spells = createDefaultSpells();
    this.history = [];
  }

  serializeState() {
    return {
      grid: this.grid.map(layer =>
        layer.map(row =>
          row.map(cell => cell ? { value: cell.value, isBomb: !!cell.isBomb, bombCountdown: cell.bombCountdown || 0, isWildcard: !!cell.isWildcard } : null)
        )
      ),
      score: this.score,
      scoreMultiplier: this.scoreMultiplier || 1.0,
      won: this.won,
      keepPlaying: this.keepPlaying,
      gameOver: this.gameOver,
      isRushMode: this.isRushMode,
      isOverdriveMode: !!this.isOverdriveMode,
      moveCount: this.moveCount || 0,
      mergeStreak: this.mergeStreak || 0,
      maxMergeStreak: this.maxMergeStreak || 0,
      nextRechargeMilestone: this.nextRechargeMilestone,
      spells: cloneSpells(this.spells),
      history: this.history.slice(-5)
    };
  }

  _normalizeGrid(rawGrid) {
    if (!Array.isArray(rawGrid) || rawGrid.length !== this.layers) return null;
    const grid = new Array(this.layers);
    for (let l = 0; l < this.layers; l++) {
      const rawLayer = rawGrid[l];
      if (!Array.isArray(rawLayer) || rawLayer.length !== this.rows) return null;
      const layer = new Array(this.rows);
      for (let r = 0; r < this.rows; r++) {
        const rawRow = rawLayer[r];
        if (!Array.isArray(rawRow) || rawRow.length !== this.cols) return null;
        const row = new Array(this.cols);
        for (let c = 0; c < this.cols; c++) {
          const cell = rawRow[c];
          if (cell && typeof cell === 'object') {
            row[c] = {
              value: Number(cell.value) || 0,
              id: cell.id,
              isBomb: !!cell.isBomb,
              bombCountdown: Number(cell.bombCountdown) || 0,
              isWildcard: !!cell.isWildcard
            };
          } else {
            row[c] = null;
          }
        }
        layer[r] = row;
      }
      grid[l] = layer;
    }
    return grid;
  }

  deserializeState(data) {
    if (!data || !data.grid) return false;
    const validGrid = this._normalizeGrid(data.grid);
    if (!validGrid) return false;
    this.grid = validGrid;
    this.score = Number(data.score) || 0;
    this.scoreMultiplier = Number(data.scoreMultiplier) || 1.0;
    this.won = !!data.won;
    this.keepPlaying = !!data.keepPlaying;
    this.gameOver = !!data.gameOver;
    this.isRushMode = !!data.isRushMode;
    this.isOverdriveMode = !!data.isOverdriveMode;
    this.moveCount = Number(data.moveCount) || 0;
    this.mergeStreak = Number(data.mergeStreak) || 0;
    this.maxMergeStreak = Number(data.maxMergeStreak) || this.mergeStreak || 0;
    this.nextRechargeMilestone = Number(data.nextRechargeMilestone) || 256;
    this.spells = data.spells ? cloneSpells(data.spells) : createDefaultSpells();
    this.history = Array.isArray(data.history)
      ? data.history.filter(h => h && Array.isArray(h.grid) && h.grid.length === this.layers)
      : [];
    return true;
  }

  getEmptyCells() {
    const cells = [];
    for (let l = 0; l < this.layers; l++) {
      for (let r = 0; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) {
          if (!this.grid[l][r][c]) {
            cells.push({ l, r, c });
          }
        }
      }
    }
    return cells;
  }

  hasEmptyCells() {
    for (let l = 0; l < this.layers; l++) {
      for (let r = 0; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) {
          if (!this.grid[l][r][c]) return true;
        }
      }
    }
    return false;
  }

  getEmptyCellsCount() {
    let count = 0;
    for (let l = 0; l < this.layers; l++) {
      for (let r = 0; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) {
          if (!this.grid[l][r][c]) count++;
        }
      }
    }
    return count;
  }

  getTotalCells() {
    return this.layers * this.rows * this.cols;
  }

  getActiveTilesCount() {
    return this.getTotalCells() - this.getEmptyCellsCount();
  }

  // Get spawn info. If in Rush Mode and moveCount is a multiple of bombInterval, spawn a Bomb Tile
  getRandomSpawnInfo() {
    const emptyCells = this.getEmptyCells();
    if (emptyCells.length === 0) return null;
    const cell = emptyCells[Math.floor(Math.random() * emptyCells.length)];
    let value = Math.random() < 0.9 ? 2 : 4;
    let isWildcard = false;

    if (this.isOverdriveMode) {
      const hasWildcard = this.grid.some(layer =>
        layer.some(row => row.some(t => t && t.isWildcard))
      );
      if (!hasWildcard && this.moveCount > 0 && this.moveCount % 12 === 0) {
        isWildcard = true;
        value = 0; // Giá trị đặc biệt cho khối Cầu Vồng ★
      } else {
        value = Math.random() < 0.75 ? 4 : 8;
      }
    }

    let isBomb = false;
    const bombInterval = (this.rushLevel && this.rushLevel >= 3) ? 4 : 5;
    if (this.isRushMode && this.moveCount > 0 && this.moveCount % bombInterval === 0) {
      isBomb = true;
    }

    return {
      l: cell.l,
      r: cell.r,
      c: cell.c,
      value,
      isBomb,
      bombCountdown: isBomb ? ((this.rushLevel && this.rushLevel >= 4) ? 4 : 5) : 0,
      isWildcard
    };
  }

  setTile(l, r, c, tile) {
    this.grid[l][r][c] = tile;
  }

  hasValidMoves() {
    // 1. Any empty cells? Short-circuit instantly with zero object allocation
    if (this.hasEmptyCells()) return true;

    const canPair = (a, b) => a && b && (a.value === b.value || a.isWildcard || b.isWildcard);

    // 2. Any adjacent matching tiles in 3D?
    for (let l = 0; l < this.layers; l++) {
      for (let r = 0; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) {
          const tile = this.grid[l][r][c];
          // Check Right (X)
          if (c < this.cols - 1 && canPair(tile, this.grid[l][r][c + 1])) return true;
          // Check Down (Z)
          if (r < this.rows - 1 && canPair(tile, this.grid[l][r + 1][c])) return true;
          // Check Up Layer (Y)
          if (l < this.layers - 1 && canPair(tile, this.grid[l + 1][r][c])) return true;
        }
      }
    }
    return false;
  }

  _resolveMergedValue(tileA, tileB) {
    if (tileA.isWildcard && tileB.isWildcard) return 16;
    if (tileA.isWildcard) return (tileB.value || 2) * 2;
    if (tileB.isWildcard) return (tileA.value || 2) * 2;
    return tileB.value * 2;
  }

  _getAxesForDirection(direction) {
    const vector = DIRECTION_VECTORS[direction];
    if (!vector) return null;
    if (this.mode === '4x4' && vector.l !== 0) return null;
    return {
      vector,
      layerIndices: vector.l === 1 ? (INDICES_CACHE[this.layers]?.reverse || [0]) : (INDICES_CACHE[this.layers]?.forward || [0]),
      rowIndices: vector.r === 1 ? (INDICES_CACHE[this.rows]?.reverse || [0]) : (INDICES_CACHE[this.rows]?.forward || [0]),
      colIndices: vector.c === 1 ? (INDICES_CACHE[this.cols]?.reverse || [0]) : (INDICES_CACHE[this.cols]?.forward || [0])
    };
  }

  _slideGridAlongAxes(axes) {
    const { vector, layerIndices, rowIndices, colIndices } = axes;
    let moved = false;
    let scoreAdded = 0;
    let defusedBombs = 0;
    const movements = [];
    const mergedGrid = this.createEmptyGrid();
    const newGrid = this.createEmptyGrid();

    for (const l of layerIndices) {
      for (const r of rowIndices) {
        for (const c of colIndices) {
          const tile = this.grid[l][r][c];
          if (!tile) continue;

          let currL = l, currR = r, currC = c;
          let nextL = currL + vector.l, nextR = currR + vector.r, nextC = currC + vector.c;

          while (
            nextL >= 0 && nextL < this.layers &&
            nextR >= 0 && nextR < this.rows &&
            nextC >= 0 && nextC < this.cols &&
            !newGrid[nextL][nextR][nextC]
          ) {
            currL = nextL; currR = nextR; currC = nextC;
            nextL = currL + vector.l; nextR = currR + vector.r; nextC = currC + vector.c;
          }

          const inBounds = nextL >= 0 && nextL < this.layers && nextR >= 0 && nextR < this.rows && nextC >= 0 && nextC < this.cols;
          const targetTile = inBounds ? newGrid[nextL][nextR][nextC] : null;
          const canMerge = targetTile && !mergedGrid[nextL][nextR][nextC] &&
            (targetTile.value === tile.value || targetTile.isWildcard || tile.isWildcard);

          if (canMerge) {
            const newValue = this._resolveMergedValue(tile, targetTile);
            scoreAdded += newValue;
            if (tile.isBomb) defusedBombs++;
            if (targetTile.isBomb) defusedBombs++;

            newGrid[nextL][nextR][nextC] = {
              ...targetTile,
              value: newValue,
              isWildcard: false,
              isBomb: false,
              bombCountdown: 0
            };
            movements.push({ tile, from: { l, r, c }, to: { l: nextL, r: nextR, c: nextC }, mergedInto: targetTile, newValue });
            mergedGrid[nextL][nextR][nextC] = true;
            moved = true;
          } else {
            newGrid[currL][currR][currC] = { ...tile };
            if (currL !== l || currR !== r || currC !== c) {
              moved = true;
              movements.push({ tile, from: { l, r, c }, to: { l: currL, r: currR, c: currC }, mergedInto: null, newValue: null });
            }
          }
        }
      }
    }
    return { moved, newGrid, scoreAdded, movements, defusedBombs };
  }

  _tickRushBombs() {
    const explodedBombs = [];
    const updatedBombs = [];
    if (!this.isRushMode) return { explodedBombs, updatedBombs };
    for (let l = 0; l < this.layers; l++) {
      for (let r = 0; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) {
          const tile = this.grid[l][r][c];
          if (tile && tile.isBomb) {
            tile.bombCountdown--;
            if (tile.bombCountdown <= 0) {
              explodedBombs.push(tile);
              tile.isBomb = false;
            } else {
              updatedBombs.push(tile);
            }
          }
        }
      }
    }
    return { explodedBombs, updatedBombs };
  }

  _checkWinCondition() {
    if (this.won || this.keepPlaying) return false;
    for (let l = 0; l < this.layers; l++) {
      for (let r = 0; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) {
          if (this.grid[l][r][c] && this.grid[l][r][c].value >= 2048) {
            this.won = true;
            return true;
          }
        }
      }
    }
    return false;
  }

  _checkSpellMilestoneRecharge(movements) {
    let maxTileMerged = 0;
    for (const m of movements) {
      if (m.mergedInto && m.newValue) maxTileMerged = Math.max(maxTileMerged, m.newValue);
    }
    let spellRecharged = false;
    let milestoneAchieved = 0;
    if (maxTileMerged >= this.nextRechargeMilestone) {
      milestoneAchieved = this.nextRechargeMilestone;
      let rechargedCount = 0;
      for (const k in this.spells) {
        if (!this.spells[k].ready && this.spells[k].used < this.maxSpellUses) {
          this.spells[k].ready = true;
          rechargedCount++;
        }
      }
      if (rechargedCount > 0) spellRecharged = true;
      while (this.nextRechargeMilestone <= maxTileMerged) {
        this.nextRechargeMilestone *= 2;
      }
    }
    return { spellRecharged, milestoneAchieved };
  }

  // Move in 6 directions: 'up', 'down', 'left', 'right', 'layerUp', 'layerDown'
  move(direction) {
    const axes = this._getAxesForDirection(direction);
    if (!axes) return { moved: false };

    const { moved, newGrid, scoreAdded, movements, defusedBombs } = this._slideGridAlongAxes(axes);
    if (!moved) return { moved: false };

    // Save snapshot ONLY once a real move occurred (prevents history shift loss on failed moves)
    this.saveSnapshot();
    this.grid = newGrid;
    const hadMerge = movements.some((m) => !!m.mergedInto);
    if (hadMerge) {
      this.mergeStreak = (this.mergeStreak || 0) + 1;
      this.maxMergeStreak = Math.max(this.maxMergeStreak || 0, this.mergeStreak);
    } else {
      this.mergeStreak = 0;
    }

    const isFeverActive = this.mergeStreak >= 5;
    const feverMultiplier = isFeverActive ? 2.0 : 1.0;
    const totalMultiplier = (this.scoreMultiplier || 1.0) * feverMultiplier;
    const finalScoreAdded = Math.round(scoreAdded * totalMultiplier);
    this.score += finalScoreAdded;
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      this.saveBestScore();
    }
    this.moveCount++;

    const { explodedBombs, updatedBombs } = this._tickRushBombs();
    const wonThisTurn = this._checkWinCondition();
    const isOver = !this.hasValidMoves();
    this.gameOver = isOver;
    const { spellRecharged, milestoneAchieved } = this._checkSpellMilestoneRecharge(movements);

    return {
      moved: true,
      scoreAdded: finalScoreAdded,
      baseScoreAdded: scoreAdded,
      scoreMultiplier: totalMultiplier,
      feverMultiplier,
      isFeverActive,
      mergeStreak: this.mergeStreak,
      movements,
      defusedBombs,
      explodedBombs,
      updatedBombs,
      won: wonThisTurn,
      gameOver: isOver,
      spellRecharged,
      milestoneAchieved,
      nextRechargeMilestone: this.nextRechargeMilestone,
      spells: this.getSpellsState()
    };
  }

  saveSnapshot() {
    const gridCopy = this.grid.map(layer =>
      layer.map(row =>
        row.map(cell => cell ? { ...cell } : null)
      )
    );
    this.history.push({
      grid: gridCopy,
      score: this.score,
      won: this.won,
      moveCount: this.moveCount,
      mergeStreak: this.mergeStreak || 0,
      maxMergeStreak: this.maxMergeStreak || 0,
      nextRechargeMilestone: this.nextRechargeMilestone,
      spells: cloneSpells(this.spells)
    });
    if (this.history.length > 25) {
      this.history.shift();
    }
  }

  canUseSpell(type) {
    const spell = this.spells[type];
    if (!spell) return false;
    return spell.ready && spell.used < this.maxSpellUses;
  }

  getRemainingSpellCount() {
    if (!this.spells) return 0;
    const hintLeft = Math.max(0, this.maxSpellUses - (this.spells.hint ? this.spells.hint.used : 0));
    const undoLeft = Math.max(0, this.maxSpellUses - (this.spells.undo ? this.spells.undo.used : 0));
    const swapLeft = Math.max(0, this.maxSpellUses - (this.spells.swap ? this.spells.swap.used : 0));
    const destroyLeft = Math.max(0, this.maxSpellUses - (this.spells.destroy ? this.spells.destroy.used : 0));
    return hintLeft + undoLeft + swapLeft + destroyLeft;
  }

  consumeAllSpellsForBonus() {
    if (!this.spells) return 0;
    const count = this.getRemainingSpellCount();
    ['hint', 'undo', 'swap', 'destroy'].forEach(k => {
      if (this.spells[k]) {
        this.spells[k].used = this.maxSpellUses;
        this.spells[k].ready = false;
      }
    });
    return count;
  }

  getSpellStatus(type) {
    const spell = this.spells[type];
    if (!spell) return 'depleted';
    if (spell.used >= this.maxSpellUses) return 'depleted';
    if (!spell.ready) return 'cooldown';
    return 'ready';
  }

  getSpellsState() {
    return {
      spells: cloneSpells(this.spells),
      nextMilestone: this.nextRechargeMilestone,
      maxUses: this.maxSpellUses
    };
  }

  canHint() {
    return this.canUseSpell('hint');
  }

  useHint() {
    if (!this.canHint()) return false;
    this.spells.hint.used++;
    this.spells.hint.ready = false;
    return true;
  }

  hasRescueSpell() {
    const canUndo = this.canUndo();
    const canSwap = this.canSwap();
    const canDestroy = this.canDestroy();
    return canUndo || canSwap || canDestroy;
  }

  canUndo() {
    return this.canUseSpell('undo') && this.history.length > 0;
  }

  undo() {
    if (!this.canUndo()) return null;
    const previous = this.history.pop();
    this.spells.undo.used++;
    this.spells.undo.ready = false;
    this.grid = previous.grid;
    this.score = previous.score;
    this.won = !!previous.won;
    this.moveCount = previous.moveCount;
    this.mergeStreak = previous.mergeStreak || 0;
    this.maxMergeStreak = previous.maxMergeStreak || this.maxMergeStreak || 0;
    if (previous.nextRechargeMilestone) {
      this.nextRechargeMilestone = previous.nextRechargeMilestone;
    }
    if (previous.spells) {
      if (previous.spells.hint) this.spells.hint = { ...previous.spells.hint };
      if (previous.spells.swap) this.spells.swap = { ...previous.spells.swap };
      if (previous.spells.destroy) this.spells.destroy = { ...previous.spells.destroy };
    }
    this.gameOver = false;
    return {
      success: true,
      grid: this.grid,
      score: this.score,
      spells: this.getSpellsState()
    };
  }

  canSwap() {
    return this.canUseSpell('swap');
  }

  swapTiles(posA, posB) {
    if (!this.canSwap()) return { success: false };
    if (posA.l === posB.l && posA.r === posB.r && posA.c === posB.c) return { success: false };

    const tileA = this.grid[posA.l]?.[posA.r]?.[posA.c];
    const tileB = this.grid[posB.l]?.[posB.r]?.[posB.c];
    if (!tileA || !tileB) return { success: false };

    this.saveSnapshot();

    this.grid[posA.l][posA.r][posA.c] = tileB;
    this.grid[posB.l][posB.r][posB.c] = tileA;

    this.spells.swap.used++;
    this.spells.swap.ready = false;
    this.gameOver = !this.hasValidMoves();
    return {
      success: true,
      spells: this.getSpellsState()
    };
  }

  canDestroy() {
    return this.canUseSpell('destroy');
  }

  destroyTile(pos) {
    if (!this.canDestroy()) return { success: false };
    const tile = this.grid[pos.l]?.[pos.r]?.[pos.c];
    if (!tile) return { success: false };

    this.saveSnapshot();

    this.grid[pos.l][pos.r][pos.c] = null;

    if (!this.spells.destroy) this.spells.destroy = { used: 0, ready: true };
    this.spells.destroy.used++;
    this.spells.destroy.ready = false;
    this.gameOver = !this.hasValidMoves();
    return {
      success: true,
      destroyedValue: tile.value,
      spells: this.getSpellsState()
    };
  }

  simulateMove(direction, sourceGrid = null, trackMovements = true) {
    const axes = this._getAxesForDirection(direction);
    if (!axes) return { moved: false };
    const { vector, layerIndices, rowIndices, colIndices } = axes;

    let moved = false;
    let scoreAdded = 0;
    const movements = trackMovements ? [] : null;
    const merges = trackMovements ? [] : null;
    const mergedGrid = this.createEmptyGrid();
    const newGrid = this.createEmptyGrid();
    const activeGrid = sourceGrid || this.grid;

    for (const l of layerIndices) {
      for (const r of rowIndices) {
        for (const c of colIndices) {
          const tile = activeGrid[l][r][c];
          if (!tile) continue;

          let currL = l, currR = r, currC = c;
          let nextL = currL + vector.l;
          let nextR = currR + vector.r;
          let nextC = currC + vector.c;

          while (
            nextL >= 0 && nextL < this.layers &&
            nextR >= 0 && nextR < this.rows &&
            nextC >= 0 && nextC < this.cols &&
            !newGrid[nextL][nextR][nextC]
          ) {
            currL = nextL; currR = nextR; currC = nextC;
            nextL = currL + vector.l;
            nextR = currR + vector.r;
            nextC = currC + vector.c;
          }

          const targetTileSim = (nextL >= 0 && nextL < this.layers && nextR >= 0 && nextR < this.rows && nextC >= 0 && nextC < this.cols) ? newGrid[nextL][nextR][nextC] : null;
          const canMerge = targetTileSim && !mergedGrid[nextL][nextR][nextC] &&
            (targetTileSim.value === tile.value || targetTileSim.isWildcard || tile.isWildcard);

          if (canMerge) {
            const prevOrigPos = targetTileSim._origPos || { l: nextL, r: nextR, c: nextC };
            const newValue = this._resolveMergedValue(tile, targetTileSim);
            scoreAdded += newValue;
            mergedGrid[nextL][nextR][nextC] = true;
            newGrid[nextL][nextR][nextC] = { ...tile, value: newValue, isWildcard: false, _origPos: prevOrigPos };
            moved = true;

            if (trackMovements) {
              movements.push({
                from: { l, r, c },
                to: { l: nextL, r: nextR, c: nextC },
                value: tile.value,
                isMerge: true
              });

              merges.push({
                from1: prevOrigPos,
                from2: { l, r, c },
                to: { l: nextL, r: nextR, c: nextC },
                value: newValue
              });
            }
          } else {
            newGrid[currL][currR][currC] = { ...tile, _origPos: { l, r, c } };
            if (currL !== l || currR !== r || currC !== c) {
              moved = true;
              if (trackMovements) {
                movements.push({
                  from: { l, r, c },
                  to: { l: currL, r: currR, c: currC },
                  value: tile.value,
                  isMerge: false
                });
              }
            }
          }
        }
      }
    }

    return { moved, grid: newGrid, scoreAdded, movements, merges };
  }

  evaluateBoard(grid, scoreAdded = 0) {
    let emptyCount = 0;
    let maxTile = 0;
    let maxTileL = -1, maxTileR = -1, maxTileC = -1;
    let smoothness = 0;

    let snake0 = 0, snake1 = 0, snake2 = 0, snake3 = 0;

    for (let l = 0; l < this.layers; l++) {
      for (let r = 0; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) {
          const cell = grid[l][r][c];
          if (!cell) {
            emptyCount++;
          } else {
            const val = cell.isWildcard || cell.value <= 0 ? 16 : cell.value;
            const logVal = safeCellLogVal(cell);
            if (val > maxTile) {
              maxTile = val;
              maxTileL = l;
              maxTileR = r;
              maxTileC = c;
            }

            if (this.mode === '4x4') {
              snake0 += STATIC_SNAKE_4X4[0][r][c] * logVal;
              snake1 += STATIC_SNAKE_4X4[1][r][c] * logVal;
              snake2 += STATIC_SNAKE_4X4[2][r][c] * logVal;
              snake3 += STATIC_SNAKE_4X4[3][r][c] * logVal;
            }

            if (c < this.cols - 1 && grid[l][r][c + 1]) {
              smoothness -= Math.abs(logVal - safeCellLogVal(grid[l][r][c + 1]));
            }
            if (r < this.rows - 1 && grid[l][r + 1][c]) {
              smoothness -= Math.abs(logVal - safeCellLogVal(grid[l][r + 1][c]));
            }
            if (this.mode === '3x3x3' && l < this.layers - 1 && grid[l + 1][r][c]) {
              smoothness -= Math.abs(logVal - safeCellLogVal(grid[l + 1][r][c]));
            }
          }
        }
      }
    }

    // Monotonicity evaluation
    let monoPenalty = 0;
    for (let l = 0; l < this.layers; l++) {
      for (let r = 0; r < this.rows; r++) {
        let diffInc = 0, diffDec = 0;
        for (let c = 0; c < this.cols - 1; c++) {
          const v1 = safeCellLogVal(grid[l][r][c]);
          const v2 = safeCellLogVal(grid[l][r][c + 1]);
          if (v1 > v2) diffDec += (v1 - v2);
          else diffInc += (v2 - v1);
        }
        monoPenalty -= Math.min(diffInc, diffDec);
      }
      for (let c = 0; c < this.cols; c++) {
        let diffInc = 0, diffDec = 0;
        for (let r = 0; r < this.rows - 1; r++) {
          const v1 = safeCellLogVal(grid[l][r][c]);
          const v2 = safeCellLogVal(grid[l][r + 1][c]);
          if (v1 > v2) diffDec += (v1 - v2);
          else diffInc += (v2 - v1);
        }
        monoPenalty -= Math.min(diffInc, diffDec);
      }
    }

    let cornerBonus = 0;
    if (maxTileL !== -1) {
      const isCorner2D = (maxTileR === 0 || maxTileR === this.rows - 1) &&
                         (maxTileC === 0 || maxTileC === this.cols - 1);
      const isCorner3D = this.mode !== '3x3x3' || (maxTileL === 0 || maxTileL === this.layers - 1);
      if (isCorner2D && isCorner3D) {
        cornerBonus = Math.log2(maxTile) * 120;
      }
    }

    let maxSnake = 0;
    if (this.mode === '4x4') {
      maxSnake = Math.max(snake0, snake1, snake2, snake3);
    }

    return (emptyCount * 250) +
           (maxSnake * 1.5) +
           (smoothness * 22) +
           (monoPenalty * 40) +
           cornerBonus +
           (scoreAdded * 2.5);
  }

  getBestMove() {
    if (!this.canHint()) return null;

    const directions = this.mode === '3x3x3'
      ? ['up', 'down', 'left', 'right', 'layerUp', 'layerDown']
      : ['up', 'down', 'left', 'right'];

    let bestDir = null;
    let bestScore = -Infinity;

    for (const dir of directions) {
      const sim = this.simulateMove(dir, null, false);
      if (!sim.moved) continue;
      const score = this.evaluateBoard(sim.grid, sim.scoreAdded);
      if (score > bestScore) {
        bestScore = score;
        bestDir = dir;
      }
    }

    if (bestDir) {
      this.useHint();
    }
    return {
      direction: bestDir,
      spells: this.getSpellsState()
    };
  }
}
