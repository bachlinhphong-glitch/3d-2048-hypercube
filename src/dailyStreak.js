import { t, getCurrentLanguage } from './i18n.js';
import { soundManager } from './sound.js';
import { safeStorageGet, safeStorageSet } from './uiConfig.js';

const STORAGE_KEY = '3d2048_daily_streak_v1';
const DAILY_MOVE_GOAL = 5;

export class DailyStreakManager {
  constructor(app) {
    this.app = app;
    this.badgeEl = null;
    this.numEl = null;
    this.state = this.loadState();
  }

  getLocalDateKey(date = new Date()) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  getOffsetLocalDateKey(offsetDays = 0, baseDate = new Date()) {
    return this.getLocalDateKey(
      new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate() + offsetDays)
    );
  }

  loadState() {
    const today = this.getLocalDateKey();
    const yesterday = this.getOffsetLocalDateKey(-1);
    const defaults = {
      currentStreak: 0,
      bestStreak: 0,
      lastCompletedDate: null,
      lastMoveDate: today,
      todayMoves: 0,
      todayCompleted: false,
      historyDates: []
    };

    let state = defaults;
    try {
      const raw = safeStorageGet(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          state = { ...defaults, ...parsed };
        }
      }
    } catch {}

    if (!Array.isArray(state.historyDates)) state.historyDates = [];

    if (state.lastMoveDate !== today) {
      state.lastMoveDate = today;
      state.todayMoves = 0;
      state.todayCompleted = state.lastCompletedDate === today;
    }

    if (state.lastCompletedDate !== today && state.lastCompletedDate !== yesterday) {
      state.currentStreak = 0;
    }

    return state;
  }

  saveState() {
    safeStorageSet(STORAGE_KEY, JSON.stringify(this.state));
  }

  initUI() {
    this.badgeEl = document.getElementById('daily-streak-badge');
    this.numEl = document.getElementById('daily-streak-num');
    if (this.badgeEl) {
      this.badgeEl.addEventListener('click', (e) => {
        e.stopPropagation();
        this.openModal();
      });
    }

    const modal = document.getElementById('daily-streak-modal');
    const closeBtn = document.getElementById('daily-streak-modal-close');
    const playBtn = document.getElementById('daily-streak-play-btn');
    if (closeBtn) closeBtn.addEventListener('click', () => this.closeModal());
    if (playBtn) playBtn.addEventListener('click', () => this.closeModal());
    if (modal) {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) this.closeModal();
      });
    }

    this.updateUI(false);
  }

  recordMove() {
    if (this.app.aiBot && this.app.aiBot.isRunning) return;
    const today = this.getLocalDateKey();
    const yesterday = this.getOffsetLocalDateKey(-1);
    const st = this.state || (this.state = this.loadState());

    if (st.lastMoveDate === today && st.todayCompleted) {
      st.todayMoves = (st.todayMoves || DAILY_MOVE_GOAL) + 1;
      return;
    }

    if (st.lastMoveDate !== today) {
      st.lastMoveDate = today;
      st.todayMoves = 0;
      st.todayCompleted = st.lastCompletedDate === today;
      if (st.lastCompletedDate !== today && st.lastCompletedDate !== yesterday) {
        st.currentStreak = 0;
      }
    }

    st.todayMoves = (st.todayMoves || 0) + 1;
    let justIgnited = false;

    if (!st.todayCompleted && st.todayMoves >= DAILY_MOVE_GOAL) {
      if (st.lastCompletedDate === yesterday) {
        st.currentStreak = (st.currentStreak || 0) + 1;
      } else if (st.lastCompletedDate !== today) {
        st.currentStreak = 1;
      }
      st.todayCompleted = true;
      st.lastCompletedDate = today;
      st.bestStreak = Math.max(st.bestStreak || 0, st.currentStreak);
      if (!st.historyDates.includes(today)) {
        st.historyDates.push(today);
        if (st.historyDates.length > 35) {
          st.historyDates = st.historyDates.slice(-35);
        }
      }
      justIgnited = true;
    }

    this.saveState();
    this.updateUI(justIgnited, {
      updateModal: !!document.getElementById('daily-streak-modal')?.classList.contains('active')
    });
  }

  updateUI(justIgnited = false, { updateModal = false } = {}) {
    const st = this.state || (this.state = this.loadState());
    const today = this.getLocalDateKey();
    const yesterday = this.getOffsetLocalDateKey(-1);
    const isLit = st.todayCompleted && st.lastCompletedDate === today;
    const isPending = !isLit && st.lastCompletedDate === yesterday && (st.currentStreak || 0) > 0;
    const displayCount = isLit ? (st.currentStreak || 1) : (isPending ? st.currentStreak : 0);

    if (this.numEl) this.numEl.textContent = String(displayCount);
    if (this.badgeEl) {
      this.badgeEl.classList.toggle('is-lit', isLit);
      this.badgeEl.classList.toggle('is-pending', isPending);
      this.badgeEl.classList.toggle('is-unlit', !isLit && !isPending);
    }

    const modalActive = !!document.getElementById('daily-streak-modal')?.classList.contains('active');
    if (updateModal || modalActive) {
      this._renderModalBody(st, isLit, isPending, displayCount);
    }

    if (justIgnited) {
      soundManager.playFeverActivate();
      if (this.badgeEl) {
        this.badgeEl.classList.remove('streak-ignite-pop');
        void this.badgeEl.offsetWidth;
        this.badgeEl.classList.add('streak-ignite-pop');
      }
      const msg = (t('daily_streak_toast_lit') || '🔥 Chuỗi {n} ngày!').replace('{n}', st.currentStreak);
      this.app.showSpellToast(msg);
    }
  }

  _renderModalBody(st, isLit, isPending, displayCount) {
    const heroFlame = document.getElementById('daily-streak-hero-flame');
    const heroCount = document.getElementById('daily-streak-hero-count');
    const heroStatus = document.getElementById('daily-streak-hero-status');
    const goalCount = document.getElementById('daily-streak-goal-count');
    const goalFill = document.getElementById('daily-streak-goal-fill');
    const weekGrid = document.getElementById('daily-streak-week-grid');
    const bestRow = document.getElementById('daily-streak-best-row');

    if (heroFlame) heroFlame.classList.toggle('lit', isLit);
    if (heroCount) heroCount.textContent = (t('daily_streak_days_unit') || '{n} NGÀY').replace('{n}', displayCount);
    if (heroStatus) {
      const rem = Math.max(0, DAILY_MOVE_GOAL - (st.todayMoves || 0));
      if (isLit) {
        heroStatus.textContent = t('daily_streak_status_lit') || '✅ Đã giữ lửa hôm nay!';
      } else if (isPending) {
        heroStatus.textContent = (t('daily_streak_status_pending') || '🔥 Còn {n} nước nữa').replace('{n}', rem);
      } else {
        heroStatus.textContent = (t('daily_streak_status_zero') || '⚡ Đi {n} nước để thắp lửa').replace('{n}', rem);
      }
    }
    if (goalCount) goalCount.textContent = `${Math.min(DAILY_MOVE_GOAL, st.todayMoves || 0)} / ${DAILY_MOVE_GOAL}`;
    if (goalFill) goalFill.style.width = `${Math.min(100, Math.round(((st.todayMoves || 0) / DAILY_MOVE_GOAL) * 100))}%`;
    if (bestRow) bestRow.textContent = (t('daily_streak_best_label') || '🏆 Kỷ lục: {n} ngày').replace('{n}', st.bestStreak || 0);

    if (weekGrid) {
      const lang = getCurrentLanguage() || 'vi';
      const locale = { vi: 'vi-VN', en: 'en-US', ja: 'ja-JP', ko: 'ko-KR' }[lang] || 'vi-VN';
      weekGrid.replaceChildren();
      for (let offset = -6; offset <= 0; offset++) {
        const dt = new Date();
        dt.setDate(dt.getDate() + offset);
        const key = this.getLocalDateKey(dt);
        const isToday = offset === 0;
        const doneDay = st.historyDates.includes(key) || (isToday && isLit);
        let dayLabel = '';
        try {
          dayLabel = new Intl.DateTimeFormat(locale, { weekday: 'narrow' }).format(dt);
        } catch {
          dayLabel = String(dt.getDate());
        }
        const cell = document.createElement('div');
        cell.className = `daily-week-cell${doneDay ? ' lit' : ''}${isToday ? ' today' : ''}`;
        cell.innerHTML = `
          <div class="daily-week-circle">${doneDay ? '🔥' : (isToday ? '•' : '')}</div>
          <div class="daily-week-day">${dayLabel}</div>
        `;
        weekGrid.appendChild(cell);
      }
    }
  }

  openModal() {
    this.updateUI(false, { updateModal: true });
    const modal = document.getElementById('daily-streak-modal');
    if (!modal) return;
    modal.style.display = 'flex';
    requestAnimationFrame(() => modal.classList.add('active'));
    soundManager.playClick();
  }

  closeModal() {
    const modal = document.getElementById('daily-streak-modal');
    if (!modal) return;
    this.app._closeOverlayModal(modal, 200);
    soundManager.playClick();
  }
}
