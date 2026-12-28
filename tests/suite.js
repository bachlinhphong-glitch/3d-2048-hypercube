import { Game2048Logic } from '../src/gameLogic.js';
import { AIBot } from '../src/aiBot.js';
import {
  SHAPE_OPTIONS,
  SHAPE_NAMES,
  SHAPE_I18N_KEYS,
  MODE_CONFIRM_CONFIGS,
  GAME_OVER_MEMES,
  normalizeThemeKey,
  safeStorageGet,
  safeStorageSet,
  safeStorageRemove
} from '../src/uiConfig.js';
import { i18n, t, setLanguage, getCurrentLanguage } from '../src/i18n.js';
import viLocale from '../src/locales/vi.js';
import enLocale from '../src/locales/en.js';
import jaLocale from '../src/locales/ja.js';
import koLocale from '../src/locales/ko.js';
import { DailyStreakManager } from '../src/dailyStreak.js';
import { ShareManager } from '../src/shareManager.js';
import { QUEST_DEFS, TILEPEDIA_CATALOG } from '../src/questConfig.js';
import { BOSS_SHADERS } from '../src/bossShaders.js';
import { TILE_STYLES, TILE_STYLES_GENTLE_LIGHT, TILE_STYLES_GENTLE_DARK } from '../src/tilePalettes.js';
import { BGM_TRACKS } from '../src/soundBgm.js';
import { SpellController } from '../src/spellController.js';
import { GamePersistenceManager } from '../src/persistence.js';
import { TelemetryController } from '../src/telemetry.js';
import { PLANETARY_TIERS, createPlanetaryTileMesh, updatePlanetaryTileMesh, disposePlanetaryCache } from '../src/planetaryBlocks.js';
import { MINECRAFT_TIERS, createMinecraftTileMesh, updateMinecraftTileMesh, disposeMinecraftCache } from '../src/minecraftBlocks.js';
import { getSharedRoundedBox } from '../src/tileGeometries.js';
import { textureManager } from '../src/textureManager.js';
import { Board } from '../src/board.js';
import { createArenaStage, setArenaStageTheme, updateArenaStage, disposeArenaStage } from '../src/arenaStage.js';

function assert(cond, msg) {
  if (!cond) throw new Error(msg || 'Assertion failed');
}

function assertEqual(actual, expected, msg) {
  if (actual !== expected) {
    throw new Error(`${msg || 'Mismatch'}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

function make4x4(rows) {
  const gl = new Game2048Logic('4x4');
  gl.reset();
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const cell = rows[r][c];
      if (!cell) continue;
      if (typeof cell === 'number') {
        gl.setTile(0, r, c, { value: cell, id: `t_${r}_${c}`, isBomb: false, bombCountdown: 0, isWildcard: false });
      } else {
        gl.setTile(0, r, c, {
          value: cell.value ?? 0,
          id: cell.id || `t_${r}_${c}`,
          isBomb: !!cell.isBomb,
          bombCountdown: cell.bombCountdown || 0,
          isWildcard: !!cell.isWildcard
        });
      }
    }
  }
  return gl;
}

function gridValues4x4(gl) {
  return gl.grid[0].map((row) => row.map((c) => (c ? (c.isWildcard ? -1 : c.value) : 0)));
}

function flatValues4x4(gl) {
  const out = new Int32Array(16);
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const cell = gl.grid[0][r][c];
      out[r * 4 + c] = cell ? (cell.isWildcard ? -1 : cell.value) : 0;
    }
  }
  return out;
}

const SUITES = [
  {
    name: '1. 4x4 Core Slide, Merge & Terminal States (gameLogic.js)',
    tests: [
      ['Slide left compacts tiles and merges adjacent equals', () => {
        const gl = make4x4([
          [0, 2, 0, 2],
          [4, 0, 4, 8],
          [0, 0, 0, 0],
          [2, 4, 8, 16]
        ]);
        const res = gl.move('left');
        assert(res.moved, 'should move');
        assertEqual(res.scoreAdded, 12, 'score 4 + 8');
        assertEqual(JSON.stringify(gridValues4x4(gl)), JSON.stringify([
          [4, 0, 0, 0],
          [8, 8, 0, 0],
          [0, 0, 0, 0],
          [2, 4, 8, 16]
        ]), 'post-move grid');
      }],
      ['Prevents double-merge chain in single move ([2,2,2,2] -> [4,4,0,0])', () => {
        const gl = make4x4([
          [2, 2, 2, 2],
          [2, 2, 4, 0],
          [0, 0, 0, 0],
          [0, 0, 0, 0]
        ]);
        const res = gl.move('left');
        assert(res.moved);
        assertEqual(JSON.stringify(gridValues4x4(gl)[0]), '[4,4,0,0]');
        assertEqual(JSON.stringify(gridValues4x4(gl)[1]), '[4,4,0,0]');
        assertEqual(res.scoreAdded, 12);
      }],
      ['Slide right, up, down preserve exact compaction order', () => {
        const gl = make4x4([
          [2, 2, 4, 0],
          [0, 0, 4, 0],
          [0, 0, 0, 0],
          [0, 0, 0, 0]
        ]);
        assert(gl.move('right').moved);
        assertEqual(JSON.stringify(gridValues4x4(gl)[0]), '[0,0,4,4]');
        assertEqual(JSON.stringify(gridValues4x4(gl)[1]), '[0,0,0,4]');
        assert(gl.move('down').moved);
        assertEqual(gridValues4x4(gl)[3][3], 8, 'col 3 merges down');
        assertEqual(gridValues4x4(gl)[3][2], 4, 'col 2 slides down');
        assert(gl.move('up').moved);
        assertEqual(gridValues4x4(gl)[0][3], 8, 'col 3 slides up');
      }],
      ['No-op move returns moved:false and preserves history & moveCount', () => {
        const gl = make4x4([[2, 4, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]);
        assertEqual(gl.move('left').moved, false);
        assertEqual(gl.moveCount, 0);
        assertEqual(gl.history.length, 0);
      }],
      ['Reaching 2048 triggers won:true once, keepPlaying continues past 2048', () => {
        const gl = make4x4([[1024, 1024, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]);
        assert(gl.move('left').won);
        assertEqual(gridValues4x4(gl)[0][0], 2048);
        gl.keepPlaying = true;
        gl.setTile(0, 0, 1, { value: 2048, id: 'extra', isBomb: false, bombCountdown: 0, isWildcard: false });
        const r2 = gl.move('left');
        assertEqual(r2.won, false);
        assertEqual(gridValues4x4(gl)[0][0], 4096);
      }],
      ['hasValidMoves() accurately distinguishes deadlocked vs mergeable full boards', () => {
        const dead = make4x4([[2, 4, 2, 4], [4, 2, 4, 2], [2, 4, 2, 4], [4, 2, 4, 2]]);
        assertEqual(dead.hasValidMoves(), false);
        const ok = make4x4([[2, 4, 2, 4], [4, 2, 4, 2], [2, 4, 2, 4], [4, 2, 4, 4]]);
        assertEqual(ok.hasValidMoves(), true);
      }]
    ]
  },
  {
    name: '2. 3x3x3 Hypercube Multi-Layer Mechanics',
    tests: [
      ['3x3x3 grid has 27 cells across 3 layers', () => {
        const gl = new Game2048Logic('3x3x3');
        assertEqual(gl.layers, 3);
        assertEqual(gl.rows, 3);
        assertEqual(gl.cols, 3);
        assertEqual(gl.getTotalCells(), 27);
      }],
      ['layerUp and layerDown merge vertically across layers 0..2', () => {
        const gl = new Game2048Logic('3x3x3');
        gl.reset();
        gl.setTile(0, 1, 1, { value: 16, id: 'a', isBomb: false, bombCountdown: 0, isWildcard: false });
        gl.setTile(2, 1, 1, { value: 16, id: 'b', isBomb: false, bombCountdown: 0, isWildcard: false });
        assert(gl.move('layerUp').moved);
        assertEqual(gl.grid[2][1][1]?.value, 32);
        assertEqual(gl.grid[0][1][1], null);
        assert(gl.move('layerDown').moved);
        assertEqual(gl.grid[0][1][1]?.value, 32);
      }],
      ['hasValidMoves() detects vertical inter-layer merges on full 3x3x3 board', () => {
        const gl = new Game2048Logic('3x3x3');
        gl.reset();
        const vals = [2, 4, 8, 16, 32, 64, 128, 256, 512];
        for (let l = 0; l < 3; l++) {
          for (let r = 0; r < 3; r++) {
            for (let c = 0; c < 3; c++) {
              gl.setTile(l, r, c, { value: vals[(r * 3 + c + l) % vals.length], id: `c_${l}_${r}_${c}`, isBomb: false, bombCountdown: 0, isWildcard: false });
            }
          }
        }
        assertEqual(gl.hasValidMoves(), false);
        gl.grid[1][0][0].value = gl.grid[0][0][0].value;
        assertEqual(gl.hasValidMoves(), true);
      }]
    ]
  },
  {
    name: '3. Wildcard, Fever x2, Overdrive x1.5 & Rush Bombs',
    tests: [
      ['Wildcard merges with any tile (★ + 32 -> 64) and ★ + ★ -> 16', () => {
        const gl = make4x4([
          [{ value: 0, isWildcard: true }, 32, 0, 0],
          [{ value: 0, isWildcard: true }, { value: 0, isWildcard: true }, 0, 0],
          [0, 0, 0, 0],
          [0, 0, 0, 0]
        ]);
        assert(gl.move('left').moved);
        assertEqual(gl.grid[0][0][0].value, 64);
        assertEqual(gl.grid[0][0][0].isWildcard, false);
        assertEqual(gl.grid[0][1][0].value, 16);
      }],
      ['5 consecutive merges activate Fever x2; non-merge resets streak to 0', () => {
        const gl = new Game2048Logic('4x4');
        gl.reset();
        let lastRes = null;
        for (let i = 1; i <= 5; i++) {
          gl.grid = gl.createEmptyGrid();
          gl.setTile(0, 0, 0, { value: 2, id: `a${i}`, isBomb: false, bombCountdown: 0, isWildcard: false });
          gl.setTile(0, 0, 1, { value: 2, id: `b${i}`, isBomb: false, bombCountdown: 0, isWildcard: false });
          lastRes = gl.move('left');
        }
        assertEqual(lastRes.mergeStreak, 5);
        assertEqual(lastRes.isFeverActive, true);
        assertEqual(lastRes.scoreAdded, 8);
        const slideRes = gl.move('right');
        assert(slideRes.moved);
        assertEqual(gl.mergeStreak, 0);
        assertEqual(slideRes.isFeverActive, false);
      }],
      ['Overdrive x1.5 multiplies merge score accurately', () => {
        const gl = make4x4([[8, 8, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]);
        gl.setOverdriveMode(true);
        const res = gl.move('left');
        assertEqual(res.baseScoreAdded, 16);
        assertEqual(res.scoreAdded, 24);
      }],
      ['Rush mode bombs decrement, explode at 0, and defuse when merged', () => {
        const gl = make4x4([
          [{ value: 4, isBomb: true, bombCountdown: 3 }, 4, 0, 0],
          [{ value: 2, isBomb: true, bombCountdown: 1 }, 0, 0, 0],
          [0, 0, 0, 0],
          [0, 0, 0, 0]
        ]);
        gl.setRushMode(true);
        const res = gl.move('left');
        assertEqual(res.defusedBombs, 1);
        assertEqual(res.explodedBombs.length, 1);
        assertEqual(gl.grid[0][0][0].isBomb, false);
        assertEqual(gl.grid[0][1][0].isBomb, false);
      }]
    ]
  },
  {
    name: '4. Spells, Undo, Swap, Destroy & SpellController',
    tests: [
      ['Undo restores grid/score and puts undo into cooldown', () => {
        const gl = make4x4([[4, 4, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]);
        gl.move('left');
        assertEqual(gl.score, 8);
        assert(gl.undo().success);
        assertEqual(gl.score, 0);
        assertEqual(gridValues4x4(gl)[0][0], 4);
        assertEqual(gl.getSpellStatus('undo'), 'cooldown');
      }],
      ['Merging 256 recharges cooldown spells and advances milestone to 512', () => {
        const gl = make4x4([[128, 128, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]);
        gl.spells.undo.used = 1;
        gl.spells.undo.ready = false;
        const res = gl.move('left');
        assertEqual(res.spellRecharged, true);
        assertEqual(res.milestoneAchieved, 256);
        assertEqual(gl.nextRechargeMilestone, 512);
        assertEqual(gl.getSpellStatus('undo'), 'ready');
      }],
      ['swapTiles swaps two tiles and returns {success:false} on invalid swaps', () => {
        const gl = make4x4([[2, 64, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]);
        assertEqual(gl.swapTiles({ l: 0, r: 0, c: 0 }, { l: 0, r: 0, c: 0 }).success, false);
        assertEqual(gl.swapTiles({ l: 0, r: 0, c: 0 }, { l: 0, r: 0, c: 3 }).success, false);
        assert(gl.swapTiles({ l: 0, r: 0, c: 0 }, { l: 0, r: 0, c: 1 }).success);
        assertEqual(gl.grid[0][0][0].value, 64);
        assertEqual(gl.grid[0][0][1].value, 2);
      }],
      ['destroyTile clears target tile and unlocks deadlocked board', () => {
        const gl = make4x4([[2, 4, 2, 4], [4, 2, 4, 2], [2, 4, 2, 4], [4, 2, 4, 2]]);
        gl.gameOver = true;
        assertEqual(gl.destroyTile({ l: 0, r: 9, c: 9 }).success, false);
        assert(gl.destroyTile({ l: 0, r: 1, c: 1 }).success);
        assertEqual(gl.grid[0][1][1], null);
        assertEqual(gl.gameOver, false);
      }],
      ['SpellController enforces cooldown/depleted guards and labels wildcards as ★', () => {
        const gl = new Game2048Logic('4x4');
        const toasts = [];
        const sc = new SpellController({ gameLogic: gl, showSpellToast: (m) => toasts.push(m) });
        assertEqual(sc.getTileLabel({ value: 0, isWildcard: true }), '★');
        assertEqual(sc.getTileLabel({ value: 256, isWildcard: false }), '256');
        assertEqual(sc._checkSpellUsable('swap'), true);
        gl.spells.swap.used = 1;
        gl.spells.swap.ready = false;
        assertEqual(sc._checkSpellUsable('swap'), false);
        assert(toasts.length === 1 && toasts[0].includes('256'));
        gl.spells.swap.used = 2;
        assertEqual(sc._checkSpellUsable('swap'), false);
        assertEqual(toasts.length, 2);
      }]
    ]
  },
  {
    name: '5. AI Bot Simulation Parity & Persistence Safety (aiBot.js, persistence.js)',
    tests: [
      ['serializeState -> JSON -> deserializeState preserves full board, streak, spells, overdrive', () => {
        const gl = make4x4([
          [16, { value: 8, isBomb: true, bombCountdown: 4 }, 0, 0],
          [{ value: 0, isWildcard: true }, 0, 0, 0],
          [0, 0, 0, 0],
          [0, 0, 0, 0]
        ]);
        gl.setOverdriveMode(true);
        gl.score = 1234;
        gl.mergeStreak = 3;
        gl.spells.hint.used = 1;
        gl.spells.hint.ready = false;

        const gl2 = new Game2048Logic('4x4');
        gl2.deserializeState(JSON.parse(JSON.stringify(gl.serializeState())));
        assertEqual(gl2.score, 1234);
        assertEqual(gl2.mergeStreak, 3);
        assertEqual(gl2.isOverdriveMode, true);
        assertEqual(gl2.grid[0][0][1].isBomb, true);
        assertEqual(gl2.grid[0][1][0].isWildcard, true);
        assertEqual(gl2.spells.hint.used, 1);
      }],
      ['AIBot.fastSimulate2D matches Game2048Logic.move across all 4 directions & wildcards', () => {
        const boards = [
          [[2, 2, 2, 2], [4, 0, 4, 8], [0, 8, 8, 16], [2, 4, 8, 16]],
          [[0, 0, 2, 2], [2, 0, 2, 4], [4, 4, 8, 8], [16, 16, 16, 0]],
          [[{ value: 0, isWildcard: true }, 16, 16, 0], [0, 4, { value: 0, isWildcard: true }, 4], [2, 0, 0, 2], [0, 0, 0, 0]]
        ];
        const bot = new AIBot({ gameLogic: new Game2048Logic('4x4'), isAnimating: false, handleMove: () => {} });
        for (const board of boards) {
          for (const dir of ['left', 'right', 'up', 'down']) {
            const gl = make4x4(board);
            const sim = bot.fastSimulate2D(flatValues4x4(gl), dir, 0);
            const real = gl.move(dir);
            assertEqual(sim.moved, real.moved, `moved on ${dir}`);
            if (real.moved) {
              assertEqual(sim.scoreAdded, real.baseScoreAdded, `score on ${dir}`);
              const realFlat = flatValues4x4(gl);
              for (let i = 0; i < 16; i++) assertEqual(sim.grid[i], realFlat[i], `cell ${i} on ${dir}`);
            }
          }
        }
      }],
      ['AIBot.findBestMove() & Game2048Logic.getBestMove() return legal moves and null on deadlock', () => {
        const gl = make4x4([[2, 2, 0, 0], [0, 4, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]);
        const bot = new AIBot({ gameLogic: gl, isAnimating: false, handleMove: () => {} });
        assert(['left', 'right', 'up', 'down'].includes(bot.findBestMove()));
        assert(['left', 'right', 'up', 'down'].includes(gl.getBestMove()?.direction));

        const dead = make4x4([[2, 4, 2, 4], [4, 2, 4, 2], [2, 4, 2, 4], [4, 2, 4, 2]]);
        assertEqual(new AIBot({ gameLogic: dead, isAnimating: false, handleMove: () => {} }).findBestMove(), null);
      }],
      ['GamePersistenceManager gracefully rejects corrupt localStorage JSON without throwing', () => {
        const key = '3d2048_saved_test_corrupt';
        safeStorageSet(key, '{bad json!!!');
        const pm = new GamePersistenceManager({ mode: 'test_corrupt' });
        assertEqual(pm.restoreSavedGame(), false, 'corrupt JSON safely ignored');
        safeStorageRemove(key);
      }]
    ]
  },
  {
    name: '6. Daily Streak, Share Emoji Grid & Telemetry (dailyStreak, shareManager, telemetry)',
    tests: [
      ['DailyStreakManager ignites flame at 5 moves, persists bestStreak, and rolls over cleanly', () => {
        const backup = safeStorageGet('3d2048_daily_streak_v1');
        try {
          safeStorageRemove('3d2048_daily_streak_v1');
          const toasts = [];
          const dm = new DailyStreakManager({ showSpellToast: (m) => toasts.push(m) });
          assertEqual(dm.state.currentStreak, 0);
          for (let i = 0; i < 4; i++) dm.recordMove();
          assertEqual(dm.state.currentStreak, 0, 'not yet lit at 4 moves');
          dm.recordMove();
          assertEqual(dm.state.currentStreak, 1, 'ignited at 5 moves');
          assertEqual(dm.state.bestStreak, 1);
          assert(toasts.length >= 1, 'toast emitted on ignition');
          // Subsequent moves today should NOT hammer localStorage synchronously
          let saves = 0;
          const origSave = dm.saveState.bind(dm);
          dm.saveState = () => { saves++; origSave(); };
          for (let i = 0; i < 20; i++) dm.recordMove();
          assertEqual(saves, 0, 'zero redundant localStorage writes after today completed');
        } finally {
          if (backup !== null) safeStorageSet('3d2048_daily_streak_v1', backup);
          else safeStorageRemove('3d2048_daily_streak_v1');
        }
      }],
      ['ShareManager.buildEmojiBoardSummary formats 4x4 & 3x3x3 grids with score and max tile', () => {
        const gl = make4x4([[2, 16, 128, 2048], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]);
        gl.score = 9876;
        const sm = new ShareManager({ mode: '4x4', gameLogic: gl, maxTileValue: 2048 });
        const summary = sm.buildEmojiBoardSummary();
        assert(summary.includes('9,876') || summary.includes('9.876') || summary.includes('9876'), 'includes score');
        assert(summary.includes('2048'), 'includes max tile');
        assert(summary.includes('👑'), 'includes 2048 crown emoji');
      }],
      ['TelemetryController handles missing DOM cleanly and maintains 40-sample history', () => {
        const tc = new TelemetryController({ currentTheme: 'galaxy', gameLogic: { gameOver: false }, recentMoves: [] });
        assertEqual(tc.fpsHistory.length, 40);
        assertEqual(tc.msHistory.length, 40);
        tc.drawTelemetry(60, 16.6); // should no-op safely when theme !== telemetry
      }]
    ]
  },
  {
    name: '7. Config, Palettes, Shaders, Audio, Quests & Lazy 4-Lang i18n',
    tests: [
      ['normalizeThemeKey handles empty/null & legacy zen_clay/modern_slate', () => {
        assertEqual(normalizeThemeKey('zen_clay'), 'gentle_light');
        assertEqual(normalizeThemeKey('modern_slate'), 'gentle_dark');
        assertEqual(normalizeThemeKey('galaxy'), 'galaxy');
        assertEqual(normalizeThemeKey(''), 'galaxy');
        assertEqual(normalizeThemeKey(null), 'galaxy');
      }],
      ['SHAPE_OPTIONS, SHAPE_NAMES, SHAPE_I18N_KEYS, MODE_CONFIRM_CONFIGS & QUEST_DEFS are consistent', () => {
        assertEqual(SHAPE_OPTIONS.length, 21);
        assertEqual(new Set(SHAPE_OPTIONS.map((o) => o.value)).size, 21);
        for (const opt of SHAPE_OPTIONS) {
          assert(opt.i18nKey in viLocale, `missing i18n key ${opt.i18nKey}`);
        }
        assertEqual(JSON.stringify(Object.keys(SHAPE_NAMES).sort()), JSON.stringify(Object.keys(SHAPE_I18N_KEYS).sort()));
        assertEqual(QUEST_DEFS.length, 7);
        assertEqual(TILEPEDIA_CATALOG.length, 16);
        assert(MODE_CONFIRM_CONFIGS.boss.rules.length >= 3);
        assert(MODE_CONFIRM_CONFIGS.rush.rules.length >= 3);
        assert(GAME_OVER_MEMES.victory.length >= 1);
      }],
      ['Planetary & Minecraft tile packs build all 12 tiers with isolated per-tile materials', () => {
        const expectedTiers = [2, 4, 8, 16, 32, 64, 128, 256, 512, 1024, 2048, 4096];
        for (const v of expectedTiers) {
          assert(PLANETARY_TIERS[v], `missing planetary tier ${v}`);
          assert(MINECRAFT_TIERS[v], `missing minecraft tier ${v}`);
        }
        const e1 = createPlanetaryTileMesh(32, { radius: 0.62, maxRingOuter: 0.86, quality: 'medium' });
        const e2 = createPlanetaryTileMesh(32, { radius: 0.62, maxRingOuter: 0.86, quality: 'medium' });
        assertEqual(e1.userData.tierId, 'earth');
        assert(e1.getObjectByName('planet_clouds'), 'earth has spinning cloud shell');
        assert(e1.getObjectByName('planet_body').material !== e2.getObjectByName('planet_body').material, 'cloned per-tile planet material');
        const p1 = createPlanetaryTileMesh(256, { radius: 0.62, maxRingOuter: 0.86, quality: 'medium' });
        assertEqual(p1.userData.tierId, 'saturn');
        assert(p1.getObjectByName('planet_ring'), 'saturn has banded ring');
        const bh = createPlanetaryTileMesh(2048, { radius: 0.62, maxRingOuter: 0.86, isBomb: true, bombCountdown: 3 });
        bh.getObjectByName('planet_ring').geometry.computeBoundingSphere();
        assert(bh.getObjectByName('planet_ring').geometry.boundingSphere.radius <= 0.87, 'black hole ring stays inside cell pitch');
        const lensArch = bh.getObjectByName('planet_lens_arch');
        assert(lensArch, 'black hole has gravitational lensing arch');
        lensArch.geometry.computeBoundingSphere();
        assert(lensArch.geometry.boundingSphere.radius <= 0.87, 'black hole lensing arch stays inside cell pitch');
        assert(bh.getObjectByName('planet_halo'), 'black hole has Fresnel outer halo');
        updatePlanetaryTileMesh(e1, 0.016);
        updatePlanetaryTileMesh(bh, 0.016);

        const g1 = createMinecraftTileMesh(64, { size: 1.4, showLabel: true });
        const g2 = createMinecraftTileMesh(64, { size: 1.4, showLabel: true, isBomb: true, bombCountdown: 2 });
        assertEqual(g1.userData.tierId, 'gold');
        assertEqual(g1.getObjectByName('mc_cube').geometry.groups.length, 2);
        assert(g1.getObjectByName('mc_cube').material[1] !== g2.getObjectByName('mc_cube').material[1], 'cloned per-tile minecraft cube material');
        const m1 = createMinecraftTileMesh(2048, { size: 1.4, showLabel: true });
        const m2 = createMinecraftTileMesh(2048, { size: 1.4, showLabel: true, isBomb: true, bombCountdown: 2 });
        assertEqual(m1.userData.tierId, 'beacon');
        assert(m1.getObjectByName('mc_beacon_core') && m1.getObjectByName('mc_beacon_beam'), 'beacon has nether star core & sky beam');
        assert(m1.getObjectByName('mc_beacon_shell').material[1] !== m2.getObjectByName('mc_beacon_shell').material[1], 'cloned per-tile beacon glass material');
        updateMinecraftTileMesh(m1, 0.016);
        for (let cd = 1; cd <= 26; cd++) {
          const bTile = createMinecraftTileMesh(cd % 2 === 0 ? 16 : 32, { size: 1.4, showLabel: true, isBomb: true, bombCountdown: cd });
          assert(bTile.getObjectByName('mc_cube'), 'bomb cube built');
        }

        disposePlanetaryCache();
        disposeMinecraftCache();
      }],
      ['RoundedBox merges 6 faces into 2 draw groups and TextureManager bounds Rush bomb VRAM cache', () => {
        const rGeo = getSharedRoundedBox(1.6, 0.8);
        assertEqual(rGeo.groups.length, 2, 'rounded box emits 2 draw groups instead of 6');
        assertEqual(rGeo.groups[0].materialIndex, 0);
        assertEqual(rGeo.groups[1].materialIndex, 1);

        textureManager.disposeAll();
        for (let cd = 1; cd <= 30; cd++) {
          textureManager.getTileMaterials(cd % 2 === 0 ? 4 : 8, true, cd, false);
        }
        assert(textureManager.textureCache.size <= 24, `expected bounded bomb textures <= 24, got ${textureManager.textureCache.size}`);
        assert(textureManager.materialCache.size <= 24, `expected bounded bomb materials <= 24, got ${textureManager.materialCache.size}`);
        textureManager.disposeAll();
      }],
      ['Board 4x4 instances rims and 16 tile contact shadows with dirty-checked sync', () => {
        const board = new Board('4x4', 'galaxy');
        assert(board.contactShadows && board.contactShadows.isInstancedMesh, '4x4 board creates single instanced contact shadow mesh');
        assertEqual(board.contactShadows.visible, false);
        const instancedMeshes = board.group.children.filter((c) => c.isInstancedMesh);
        assertEqual(instancedMeshes.length, 4, 'rims + borders + slots + contactShadows are all instanced');
        const mockGrid = [[[{ _disposed: false, group: { visible: true, position: { x: -2.7, y: 0.45, z: -2.7 }, scale: { x: 1, y: 1, z: 1 } } }]]];
        board.syncContactShadows(mockGrid);
        assertEqual(board.contactShadows.visible, true);
        assertEqual(board.contactShadows.count, 1);
        board.dispose();
      }],
      ['ArenaStage builds radial-fade floor, orbital beacons & depth dust across themes and modes', () => {
        const stage = createArenaStage('galaxy');
        assert(stage.floor.material.isShaderMaterial, 'horizon floor uses radial-fade GLSL shader');
        assertEqual(stage.beacons.count, 8, '8 instanced compass beacons');
        assertEqual(stage.dust.visible, true, 'depth dust visible on dark galaxy theme');
        setArenaStageTheme(stage, 'gentle_light', '3x3x3');
        assertEqual(stage.dust.visible, false, 'depth dust hidden on clean paper light theme');
        assertEqual(stage.floor.position.y, -1.04, 'stage lowers cleanly for 3x3x3 pedestal');
        updateArenaStage(stage, 1.5);
        disposeArenaStage(stage);
      }],
      ['TILE_STYLES, BOSS_SHADERS & BGM_TRACKS define all required tiers/shaders/tracks', () => {
        const tiers = [2, 4, 8, 16, 32, 64, 128, 256, 512, 1024, 2048, 4096, 8192, 16384];
        for (const v of tiers) {
          assert(TILE_STYLES[v] && TILE_STYLES_GENTLE_LIGHT[v] && TILE_STYLES_GENTLE_DARK[v], `missing tier ${v}`);
        }
        for (const k of ['sunVert', 'sunFrag', 'photonVert', 'photonFrag', 'diskVert', 'diskFrag', 'jetVert', 'jetFrag', 'omniVert', 'omniFrag']) {
          assert(typeof BOSS_SHADERS[k] === 'string' && BOSS_SHADERS[k].includes('void main()'), `invalid shader ${k}`);
        }
        assertEqual(BGM_TRACKS.length, 3);
        assert(BGM_TRACKS.every((tr) => Array.isArray(tr.chords) && tr.chords.length >= 4));
      }],
      ['All 4 locale packs (vi/en/ja/ko) share 100% identical keys and {placeholder} sets', () => {
        const locales = { vi: viLocale, en: enLocale, ja: jaLocale, ko: koLocale };
        const baseKeys = Object.keys(viLocale).sort();
        assert(baseKeys.length >= 440, `expected >= 440 keys, got ${baseKeys.length}`);
        const extractPh = (str) => [...new Set(String(str).match(/\{[a-zA-Z0-9_]+\}/g) || [])].sort().join(',');
        for (const lang of ['en', 'ja', 'ko']) {
          const keys = Object.keys(locales[lang]).sort();
          assertEqual(keys.length, baseKeys.length, `${lang} key count`);
          for (const k of baseKeys) {
            assert(k in locales[lang], `missing ${lang}.${k}`);
            assertEqual(extractPh(locales[lang][k]), extractPh(viLocale[k]), `placeholder mismatch ${lang}.${k}`);
          }
        }
      }],
      ['i18n lazy-loads en/ja/ko on demand and restores vi cleanly', async () => {
        const prev = getCurrentLanguage();
        try {
          await setLanguage('en');
          assertEqual(getCurrentLanguage(), 'en');
          assertEqual(t('score'), enLocale.score);
          await setLanguage('ja');
          assertEqual(t('score'), jaLocale.score);
          await setLanguage('ko');
          assertEqual(t('score'), koLocale.score);
        } finally {
          await setLanguage(prev || 'vi');
        }
      }]
    ]
  }
];

export async function runAllTests() {
  const results = [];
  let passed = 0;
  let failed = 0;
  const start = performance.now();

  for (const suite of SUITES) {
    const suiteRes = { name: suite.name, tests: [] };
    for (const [label, fn] of suite.tests) {
      const t0 = performance.now();
      try {
        await fn();
        passed++;
        suiteRes.tests.push({ label, ok: true, ms: (performance.now() - t0).toFixed(2) });
      } catch (err) {
        failed++;
        suiteRes.tests.push({ label, ok: false, error: err?.message || String(err), ms: (performance.now() - t0).toFixed(2) });
      }
    }
    results.push(suiteRes);
  }

  return {
    passed,
    failed,
    total: passed + failed,
    elapsedMs: (performance.now() - start).toFixed(1),
    results
  };
}
