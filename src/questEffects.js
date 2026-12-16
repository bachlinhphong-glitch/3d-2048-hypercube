export function triggerConfetti() {
  const container = document.getElementById('trophy-confetti-container');
  if (!container) return;

  const colors = [
    '#ffd700', '#f59e0b', '#fbbf24', // Luxury Gold
    '#00f0ff', '#38bdf8', '#0ea5e9', // Cyber Cyan
    '#ff4d6d', '#f43f5e', '#ec4899', // Vivid Rose & Pink
    '#10b981', '#34d399',             // Emerald
    '#a855f7', '#c084fc',             // Electric Purple
    '#ffffff', '#f8fafc'              // Pure White & Silver
  ];

  const shapes = ['rect', 'star', 'circle', 'ribbon'];
  const swayactions = ['confetti-sway-1', 'confetti-sway-2', 'confetti-sway-3'];

  const spawnWave = (count, options = {}) => {
    // Soft cap on total pieces in DOM to guarantee >60 FPS during heavy spam
    while (container.childElementCount > 650) {
      container.firstElementChild.remove();
    }

    const fragment = document.createDocumentFragment();
    for (let i = 0; i < count; i++) {
      const piece = document.createElement('div');
      const shape = options.shape || shapes[Math.floor(Math.random() * shapes.length)];
      const sway = swayactions[Math.floor(Math.random() * swayactions.length)];

      let cls = 'confetti-piece';
      if (options.cannon === 'left') {
        cls += ' cannon-left';
        const angle = 0.55 + (Math.random() - 0.5) * 0.45; // ~20 to 50 degrees
        const power = 340 + Math.random() * 320;
        const tx = Math.cos(angle) * power;
        const ty = -Math.sin(angle) * power * 1.35;
        piece.style.setProperty('--tx', `${Math.round(tx)}px`);
        piece.style.setProperty('--ty', `${Math.round(ty)}px`);
        piece.style.setProperty('--drift', `${Math.round(40 + Math.random() * 90)}px`);
        piece.style.setProperty('--rot', `${Math.round(Math.random() * 720 - 360)}deg`);
      } else if (options.cannon === 'right') {
        cls += ' cannon-right';
        const angle = 0.55 + (Math.random() - 0.5) * 0.45;
        const power = 340 + Math.random() * 320;
        const tx = -Math.cos(angle) * power;
        const ty = -Math.sin(angle) * power * 1.35;
        piece.style.setProperty('--tx', `${Math.round(tx)}px`);
        piece.style.setProperty('--ty', `${Math.round(ty)}px`);
        piece.style.setProperty('--drift', `${Math.round(-(40 + Math.random() * 90))}px`);
        piece.style.setProperty('--rot', `${Math.round(Math.random() * 720 - 360)}deg`);
      } else {
        cls += ` ${sway}`;
        if (shape === 'star') cls += ' confetti-star';
        else if (shape === 'circle') cls += ' confetti-circle';
        else if (shape === 'ribbon') cls += ' confetti-ribbon';
        piece.style.left = `${Math.random() * 100}%`;
        piece.style.top = `${-20 - Math.random() * 75}px`;
      }

      piece.className = cls;
      const color = colors[Math.floor(Math.random() * colors.length)];
      piece.style.backgroundColor = color;
      piece.style.color = color;

      const dur = (options.cannon ? (1.6 + Math.random() * 1.2) : (2.2 + Math.random() * 1.8));
      piece.style.animationDuration = `${dur}s`;
      piece.style.animationDelay = `${Math.random() * 0.15}s`;

      if (!options.cannon && shape === 'rect') {
        const w = 8 + Math.random() * 6;
        const h = 12 + Math.random() * 8;
        piece.style.width = `${w}px`;
        piece.style.height = `${h}px`;
      }

      // Each piece safely removes itself when done without touching active particles
      piece.addEventListener('animationend', () => piece.remove(), { once: true });
      fragment.appendChild(piece);
    }
    container.appendChild(fragment);
  };

  // Continuous Multi-Wave Cascade (Spawn 6 waves per click)
  // Wave 0: Instant double cannon explosive blast + center shower
  spawnWave(30, { cannon: 'left' });
  spawnWave(30, { cannon: 'right' });
  spawnWave(50);

  // Wave 1..5 tracked so closing modal cancels queued bursts
  this._celebrateTimers.push(
    setTimeout(() => spawnWave(45), 180),
    setTimeout(() => {
      spawnWave(25, { cannon: 'left' });
      spawnWave(25, { cannon: 'right' });
      spawnWave(40, { shape: 'star' });
    }, 360),
    setTimeout(() => spawnWave(45, { shape: 'circle' }), 560),
    setTimeout(() => spawnWave(40, { shape: 'ribbon' }), 780),
    setTimeout(() => spawnWave(50), 1020)
  );
}

export function triggerSekiroEmbers() {
  const container = document.getElementById('trophy-confetti-container');
  if (!container) return;

  const emberColors = ['#ff3b30', '#ef4444', '#dc2626', '#f97316', '#fbbf24', '#7f1d1d', '#ffe4e6'];

  const spawnEmberWave = (count) => {
    while (container.childElementCount > 650) {
      container.firstElementChild.remove();
    }

    const fragment = document.createDocumentFragment();
    for (let i = 0; i < count; i++) {
      const ember = document.createElement('div');
      ember.className = 'sekiro-ember-piece';
      ember.style.left = `${Math.random() * 100}%`;
      const color = emberColors[Math.floor(Math.random() * emberColors.length)];
      ember.style.backgroundColor = color;
      ember.style.color = color;
      const size = 5 + Math.random() * 9;
      ember.style.width = `${size}px`;
      ember.style.height = `${size}px`;
      ember.style.animationDuration = `${1.8 + Math.random() * 2.0}s`;
      ember.style.animationDelay = `${Math.random() * 0.2}s`;
      ember.addEventListener('animationend', () => ember.remove(), { once: true });
      fragment.appendChild(ember);
    }
    container.appendChild(fragment);
  };

  spawnEmberWave(60);
  this._celebrateTimers.push(
    setTimeout(() => spawnEmberWave(50), 200),
    setTimeout(() => spawnEmberWave(55), 450),
    setTimeout(() => spawnEmberWave(65), 750),
    setTimeout(() => spawnEmberWave(50), 1050)
  );
}
