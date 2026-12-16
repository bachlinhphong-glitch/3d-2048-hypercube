import { t } from './i18n.js';
import { soundManager } from './sound.js';

const SHARE_FALLBACK_URL = 'https://3d-2048-hypercube-goll.vercel.app/';

export class ShareManager {
  constructor(app) {
    this.app = app;
  }

  _getCurrentMaxTile() {
    let maxTileVal = this.app.maxTileValue || 2;
    this.app._forEachTile3D(this.app.tiles3D, (tile) => {
      if (tile.value > maxTileVal) maxTileVal = tile.value;
    });
    return maxTileVal;
  }

  _getShareUrl() {
    return window.location.href.split('?')[0].split('#')[0] || SHARE_FALLBACK_URL;
  }

  setupModal() {
    const modal = document.getElementById('share-modal');
    if (!modal) return;

    const closeBtn = document.getElementById('btn-close-share');
    if (closeBtn) {
      closeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.closeModal();
      });
    }

    modal.addEventListener('click', (e) => {
      if (e.target === modal) this.closeModal();
    });

    modal.querySelectorAll('.share-app-btn[data-app]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.executeShare(btn.dataset.app);
      });
    });

    const copyChallengeBtn = document.getElementById('btn-copy-challenge');
    if (copyChallengeBtn) {
      copyChallengeBtn.addEventListener('click', async (e) => {
        e.stopPropagation();
        this.app.registerInteraction();
        soundManager.playClick();
        soundManager.triggerHaptic('click');

        const score = this.app.gameLogic ? this.app.gameLogic.score : 0;
        const maxTileVal = this._getCurrentMaxTile();
        const modeName = this.app.mode === '3x3x3' ? t('mode_3x3x3') : t('mode_4x4');
        const shareUrl = this._getShareUrl();

        const challengeText = (t('challenge_msg_template') || '⚡ 3D 2048 • {score} điểm ({mode}) • Khối {tile}\n{url}')
          .replace('{score}', Number(score).toLocaleString())
          .replace('{mode}', modeName)
          .replace('{tile}', maxTileVal)
          .replace('{url}', shareUrl);

        try {
          await navigator.clipboard.writeText(challengeText);
          this.app.showSpellToast(t('challenge_copied') || '⚡ Đã chép lời thách đấu!');
        } catch {
          this.app.showSpellToast(`🎮 ${shareUrl}`);
        }
        this.closeModal();
      });
    }
  }

  openModal() {
    this.app.registerInteraction();
    const modal = document.getElementById('share-modal');
    if (!modal) return;

    const settingsModal = document.getElementById('settings-modal');
    if (settingsModal && (settingsModal.classList.contains('active') || settingsModal.style.display !== 'none')) {
      settingsModal.classList.remove('active');
      settingsModal.style.display = 'none';
    }

    const score = this.app.gameLogic ? this.app.gameLogic.score : 0;
    const modeName = this.app.mode === '3x3x3' ? t('mode_3x3x3') : t('mode_4x4');
    const maxTileVal = this._getCurrentMaxTile();

    const scoreEl = document.getElementById('share-preview-score');
    const modeEl = document.getElementById('share-preview-mode');
    if (scoreEl) scoreEl.textContent = Number(score).toLocaleString();
    if (modeEl) modeEl.textContent = `${t('share_mode_prefix') || 'Chế độ'}: ${modeName}`;

    const challengeScoreEl = document.getElementById('challenge-score-val');
    const challengeTileEl = document.getElementById('challenge-tile-val');
    if (challengeScoreEl) challengeScoreEl.textContent = Number(score).toLocaleString();
    if (challengeTileEl) challengeTileEl.textContent = maxTileVal;

    modal.style.display = 'flex';
    requestAnimationFrame(() => modal.classList.add('active'));
    soundManager.playClick();
  }

  closeModal() {
    const modal = document.getElementById('share-modal');
    if (modal) {
      this.app._closeOverlayModal(modal, 150);
      soundManager.playClick();
    }
  }

  buildEmojiBoardSummary() {
    const score = this.app.gameLogic ? this.app.gameLogic.score : 0;
    const maxTile = this.app.maxTileValue || 2;
    const bestStreak = this.app.gameLogic ? (this.app.gameLogic.maxMergeStreak || 0) : 0;
    const modeParts = [this.app.mode === '3x3x3' ? '3x3x3' : '4x4'];
    if (this.app.isRushMode) modeParts.push('Rush');
    if (this.app.isBossRaid) modeParts.push('Boss');
    if (this.app.isOverdriveMode) modeParts.push('Overdrive');

    const toEmoji = (cell) => {
      if (!cell) return '⬛';
      if (cell.isWildcard || cell.value === 0) return '🌈';
      if (cell.isBomb) return '💣';
      const v = cell.value;
      if (v >= 2048) return '👑';
      if (v >= 1024) return '🔮';
      if (v >= 256) return '🟪';
      if (v >= 64) return '🟥';
      if (v >= 16) return '🟧';
      if (v >= 8) return '🟩';
      return '🟦';
    };

    const lines = [
      `🧊 3D 2048 (${modeParts.join(' • ')})`,
      `🏆 ${Number(score).toLocaleString()} | Max: ${maxTile}${bestStreak >= 2 ? ` | 🔥 ×${bestStreak}` : ''}`
    ];
    if (this.app.gameLogic && this.app.gameLogic.grid) {
      for (let l = 0; l < this.app.gameLogic.layers; l++) {
        if (this.app.gameLogic.layers > 1) lines.push(`L${l + 1}:`);
        for (let r = 0; r < this.app.gameLogic.rows; r++) {
          lines.push(this.app.gameLogic.grid[l][r].map(toEmoji).join(''));
        }
      }
    }
    return lines.join('\n');
  }

  async copyEmojiGridSummary() {
    const text = this.buildEmojiBoardSummary();
    let copied = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        copied = true;
      }
    } catch {}
    if (!copied) {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        copied = document.execCommand('copy');
        ta.remove();
      } catch {}
    }
    this.app.showSpellToast(t('emoji_grid_copied') || '📋 Đã chép lưới Emoji!');
    return text;
  }

  async createShareCardBlob(score, maxTileVal, modeName) {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 1080;
      canvas.height = 1080;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;

      const bgGrad = ctx.createLinearGradient(0, 0, 1080, 1080);
      bgGrad.addColorStop(0, '#090d16');
      bgGrad.addColorStop(0.5, '#111827');
      bgGrad.addColorStop(1, '#05070e');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, 1080, 1080);

      const radialGlow = ctx.createRadialGradient(540, 540, 50, 540, 540, 600);
      radialGlow.addColorStop(0, 'rgba(59, 130, 246, 0.18)');
      radialGlow.addColorStop(0.6, 'rgba(139, 92, 246, 0.08)');
      radialGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = radialGlow;
      ctx.fillRect(0, 0, 1080, 1080);

      const traceRoundRect = (x, y, w, h, r) => {
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
        else ctx.rect(x, y, w, h);
      };

      const sm = this.app.sceneManager;
      if (sm && sm.renderer) {
        const webglCanvas = sm.renderer.domElement;
        if (webglCanvas && webglCanvas.width > 0 && webglCanvas.height > 0) {
          sm.renderer.render(sm.scene, sm.camera);
          const boardW = 740;
          const boardH = 740;
          const boardX = (1080 - boardW) / 2;
          const boardY = 160;

          ctx.save();
          traceRoundRect(boardX, boardY, boardW, boardH, 24);
          ctx.clip();
          ctx.drawImage(webglCanvas, 0, 0, webglCanvas.width, webglCanvas.height, boardX, boardY, boardW, boardH);
          ctx.restore();

          ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
          ctx.lineWidth = 3;
          traceRoundRect(boardX, boardY, boardW, boardH, 24);
          ctx.stroke();
        }
      }

      ctx.textAlign = 'center';
      ctx.fillStyle = '#60a5fa';
      ctx.font = 'bold 32px system-ui, -apple-system, sans-serif';
      ctx.fillText('3D 2048 & HYPERCUBE', 540, 80);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 20px system-ui, -apple-system, sans-serif';
      const modeLabel = (t('share_card_mode') || 'CHẾ ĐỘ').toUpperCase();
      ctx.fillText(`${modeLabel}: ${modeName.toUpperCase()}`, 540, 120);

      const cardY = 935;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.90)';
      traceRoundRect(140, cardY, 800, 105, 22);
      ctx.fill();
      ctx.strokeStyle = 'rgba(59, 130, 246, 0.45)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.textAlign = 'left';
      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 20px system-ui, -apple-system, sans-serif';
      ctx.fillText(t('share_card_score') || '🏆 ĐIỂM', 180, cardY + 42);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 40px system-ui, -apple-system, sans-serif';
      ctx.fillText(Number(score).toLocaleString(), 180, cardY + 84);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 20px system-ui, -apple-system, sans-serif';
      ctx.fillText(t('share_card_max_tile') || '⭐ KHỐI CAO NHẤT', 900, cardY + 42);
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 40px system-ui, -apple-system, sans-serif';
      ctx.fillText(String(maxTileVal || 2), 900, cardY + 84);

      return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), 'image/png'));
    } catch (err) {
      console.warn('Share card generation failed:', err);
      return null;
    }
  }

  async executeShare(target) {
    this.app.registerInteraction();
    const score = this.app.gameLogic ? this.app.gameLogic.score : 0;
    const modeName = this.app.mode === '3x3x3' ? t('mode_3x3x3') : t('mode_4x4');
    const shareText = (t('share_msg_template') || '🎮 {score} điểm ({mode}) — 3D 2048!')
      .replace('{score}', Number(score).toLocaleString())
      .replace('{mode}', modeName);
    const shareUrl = this._getShareUrl();
    const encUrl = encodeURIComponent(shareUrl);
    const encText = encodeURIComponent(shareText);

    const popupUrls = {
      facebook: `https://www.facebook.com/sharer/sharer.php?u=${encUrl}&quote=${encText}`,
      zalo: `https://sp.zalo.me/plugins/share?url=${encUrl}`,
      telegram: `https://t.me/share/url?url=${encUrl}&text=${encText}`,
      whatsapp: `https://api.whatsapp.com/send?text=${encodeURIComponent(shareText + ' ' + shareUrl)}`,
      x: `https://twitter.com/intent/tweet?text=${encText}&url=${encUrl}`,
      reddit: `https://reddit.com/submit?url=${encUrl}&title=${encText}`
    };

    if (popupUrls[target]) {
      const dims = target === 'reddit' ? 'width=700,height=600' : 'width=620,height=520';
      window.open(popupUrls[target], '_blank', `${dims},menubar=no,toolbar=no`);
      return;
    }

    if (target === 'messenger') {
      const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
      if (isMobile) {
        window.location.href = `fb-messenger://share/?link=${encUrl}`;
      } else {
        window.open(`https://www.facebook.com/dialog/send?link=${encUrl}&app_id=291494419107518&redirect_uri=${encUrl}`, '_blank', 'width=620,height=520,menubar=no,toolbar=no');
      }
      return;
    }

    if (target === 'system' && navigator.share) {
      try {
        let snapshotFile = null;
        try {
          const cardBlob = await this.createShareCardBlob(score, this.app.maxTileValue, modeName);
          if (cardBlob) {
            snapshotFile = new File([cardBlob], `2048-share-${score}.png`, { type: 'image/png' });
          } else if (this.app.sceneManager?.captureSnapshotBlob) {
            const rawBlob = await this.app.sceneManager.captureSnapshotBlob();
            if (rawBlob) snapshotFile = new File([rawBlob], `2048-score-${score}.png`, { type: 'image/png' });
          }
        } catch (e) {
          console.warn('Canvas snapshot error:', e);
        }
        const shareData = { title: '3D 2048 & Hypercube WebGL', text: shareText, url: shareUrl };
        if (snapshotFile && navigator.canShare && navigator.canShare({ files: [snapshotFile] })) {
          shareData.files = [snapshotFile];
        }
        await navigator.share(shareData);
        this.app.showSpellToast(t('share_success') || '🎉 Đã chia sẻ!');
        this.closeModal();
        return;
      } catch (err) {
        if (err.name === 'AbortError') return;
        console.warn('System share error:', err);
      }
    }

    await this.copyShareLink(shareText, shareUrl);
  }

  async copyShareLink(shareText, shareUrl) {
    try {
      await navigator.clipboard.writeText(`${shareText}\n${shareUrl}`);
      this.app.showSpellToast(t('toast_link_copied') || '📋 Đã chép link!');
    } catch {
      this.app.showSpellToast(`🎮 ${shareUrl}`);
    }
    this.closeModal();
  }
}
