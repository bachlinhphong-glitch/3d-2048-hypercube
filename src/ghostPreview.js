import * as THREE from 'three';
import { getGridPosition, getTileDimensions, getBoardMode } from './board.js';

const DIR_CODE_MAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  KeyE: 'layerUp', KeyQ: 'layerDown',
};

/**
 * GhostPreview — renders transparent dashed-edge "ghost" tiles
 * at predicted destination positions after a simulated move.
 */
export class GhostPreview {
  constructor(scene, gameLogic, gameApp = null) {
    this.scene = scene;
    this.gameLogic = gameLogic;
    this.gameApp = gameApp;
    this.ghostMeshes = [];
    this._shiftHeld = false;
    this._edgesCache = new Map();
    this._slideMat = new THREE.LineDashedMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.35,
      dashSize: 0.18,
      gapSize: 0.10,
      linewidth: 1,
    });
    this._mergeMat = new THREE.LineDashedMaterial({
      color: 0xffd700,
      transparent: true,
      opacity: 0.65,
      dashSize: 0.18,
      gapSize: 0.10,
      linewidth: 1,
    });

    // Track shift key for Shift+direction ghost preview
    this._onKeyDown = (e) => {
      if (e.repeat) return;
      const app = this.gameApp || (typeof window !== 'undefined' ? window.gameApp : null);
      if (app?.isAnyModalOpen?.() || app?.gameLogic?.gameOver || this.gameLogic?.gameOver) return;
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        this._shiftHeld = true;
      }
      const dir = this._dirFromCode(e.code);
      if (this._shiftHeld && dir) {
        this.showGhost(dir);
      }
    };
    this._onKeyUp = (e) => {
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        this._shiftHeld = false;
        this.hideGhost();
      }
    };
    this._onBlur = () => {
      this._shiftHeld = false;
      this.hideGhost();
    };
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
  }

  _dirFromCode(code) {
    return DIR_CODE_MAP[code] || null;
  }

  _getEdgesGeo() {
    const mode = getBoardMode();
    if (this._edgesCache.has(mode)) return this._edgesCache.get(mode);
    const { size, height } = getTileDimensions();
    const boxGeo = new THREE.BoxGeometry(size * 0.98, height * 0.98, size * 0.98);
    const edgesGeo = new THREE.EdgesGeometry(boxGeo);
    boxGeo.dispose();
    const probe = new THREE.LineSegments(edgesGeo, this._slideMat);
    probe.computeLineDistances();
    this._edgesCache.set(mode, edgesGeo);
    return edgesGeo;
  }

  showGhost(direction) {
    this.hideGhost();

    const sim = this.gameLogic.simulateMove(direction);
    if (!sim || !sim.moved) return;

    const { movements } = sim;
    if (!movements || movements.length === 0) return;

    const mergeDestSet = new Set();
    if (sim.merges) {
      for (let i = 0; i < sim.merges.length; i++) {
        const m = sim.merges[i];
        if (m.to) mergeDestSet.add(`${m.to.l},${m.to.r},${m.to.c}`);
      }
    }

    const edgesGeo = this._getEdgesGeo();
    const shownDestSet = new Set();

    for (let i = 0; i < movements.length; i++) {
      const m = movements[i];
      const key = `${m.to.l},${m.to.r},${m.to.c}`;
      if (shownDestSet.has(key)) continue;
      shownDestSet.add(key);

      const isMerge = mergeDestSet.has(key);
      const lines = new THREE.LineSegments(edgesGeo, isMerge ? this._mergeMat : this._slideMat);
      const pos = getGridPosition(m.to.l, m.to.r, m.to.c);
      lines.position.set(pos.x, pos.y, pos.z);
      lines.userData.isGhost = true;

      this.scene.add(lines);
      this.ghostMeshes.push(lines);
    }
  }

  hideGhost() {
    for (let i = 0; i < this.ghostMeshes.length; i++) {
      this.scene.remove(this.ghostMeshes[i]);
    }
    this.ghostMeshes.length = 0;
  }

  dispose() {
    this.hideGhost();
    this._edgesCache.forEach(geo => geo.dispose());
    this._edgesCache.clear();
    this._slideMat.dispose();
    this._mergeMat.dispose();
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onBlur);
  }
}
