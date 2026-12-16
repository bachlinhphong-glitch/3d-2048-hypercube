export class TelemetryController {
  constructor(app) {
    this.app = app;
    this.panel = null;
    this.canvas = null;
    this.ctx = null;
    this.statEls = null;
    this.gpuInfo = null;
    this.fpsHistory = new Array(40).fill(60);
    this.msHistory = new Array(40).fill(16);
  }

  init() {
    this.panel = document.getElementById('telemetry-panel');
    this.canvas = document.getElementById('telemetry-canvas');
    if (this.canvas) this.ctx = this.canvas.getContext('2d');
    this.statEls = {
      fps: document.getElementById('stat-fps'),
      ms: document.getElementById('stat-ms'),
      calls: document.getElementById('stat-calls'),
      tris: document.getElementById('stat-tris'),
      gpu: document.getElementById('stat-gpu'),
      fpsTarget: document.getElementById('stat-fps-target'),
      apm: document.getElementById('stat-apm'),
      density: document.getElementById('stat-density')
    };
  }

  setVisible(visible) {
    if (this.panel) this.panel.style.display = visible ? 'block' : 'none';
  }

  updateStats() {
    const app = this.app;
    const now = performance.now();
    if (!app.gameLogic.gameOver) {
      app.elapsedSeconds = Math.max(0, Math.round((Date.now() - app.matchStartTime) / 1000));
    }
    const elapsed = now - app.lastFpsTimestamp;
    const fps = elapsed > 0 ? Math.round((app.frameCount * 1000) / elapsed) : 60;
    app.frameCount = 0;
    app.lastFpsTimestamp = now;
    const frameTime = app.lastFrameTime || 16.6;

    if (app.fpsEl) {
      app.fpsEl.textContent = `${fps} FPS`;
      app.fpsEl.style.color = fps >= 55 ? '#2ecc71' : fps >= 40 ? '#f1c40f' : '#e74c3c';
    }

    if (app.isRushMode && !app.gameLogic.gameOver) {
      const color = app.rushTime <= 5.0 ? '#ff3838' : app.rushTime <= 15.0 ? '#f1c40f' : '#2ecc71';
      if (app.rushTimerEl) {
        app.rushTimerEl.textContent = `${app.rushTime.toFixed(1)}s`;
        app.rushTimerEl.style.color = color;
        app.rushTimerEl.classList.toggle('urgent-pulse', app.rushTime <= 5.0);
      }
      if (app.rushProgressBar) {
        app.rushProgressBar.style.width = `${Math.max(0, Math.min(100, (app.rushTime / app.maxRushTime) * 100))}%`;
        app.rushProgressBar.style.background = color;
      }
    }

    this.drawTelemetry(fps, frameTime);
  }

  drawTelemetry(fps, frameTime) {
    const app = this.app;
    if (app.currentTheme !== 'telemetry' || !this.ctx || !this.canvas) return;
    this.fpsHistory.shift();
    this.fpsHistory.push(fps);
    this.msHistory.shift();
    this.msHistory.push(frameTime);

    const now = performance.now();
    app.recentMoves = app.recentMoves.filter((ts) => now - ts < 60000);
    const density = Math.round((app.gameLogic.getActiveTilesCount() / app.gameLogic.getTotalCells()) * 100);
    if (!this.gpuInfo && app.sceneManager?.getGPUInfo) this.gpuInfo = app.sceneManager.getGPUInfo();
    const stats = app.sceneManager.getRenderStats();

    const s = this.statEls;
    if (s) {
      if (s.fps) s.fps.textContent = `${fps}`;
      if (s.ms) s.ms.textContent = `${frameTime.toFixed(1)}ms`;
      if (s.calls) s.calls.textContent = `${stats.calls}`;
      if (s.tris) s.tris.textContent = `${stats.triangles}`;
      if (s.gpu && this.gpuInfo) s.gpu.textContent = this.gpuInfo.renderer;
      if (s.fpsTarget) s.fpsTarget.textContent = app.targetFps === 'max' ? 'MAX' : `${app.targetFps}`;
      if (s.apm) s.apm.textContent = `${app.recentMoves.length}`;
      if (s.density) s.density.textContent = `${density}%`;
    }

    const ctx = this.ctx;
    const { width: w, height: h } = this.canvas;
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(0, 255, 204, 0.15)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.stroke();

    ctx.strokeStyle = '#00f0ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    const step = w / (this.fpsHistory.length - 1);
    for (let i = 0; i < this.fpsHistory.length; i++) {
      const y = h - (Math.min(140, this.fpsHistory[i]) / 140) * h;
      if (i === 0) ctx.moveTo(0, y);
      else ctx.lineTo(i * step, y);
    }
    ctx.stroke();
  }
}
