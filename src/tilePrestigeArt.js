export function drawDiamondStar(ctx, cx, cy, rOuter, rInner, color1 = '#ffffff', color2 = '#38bdf8') {
  ctx.save();
  // 8-point faceted diamond star
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4 - Math.PI / 2;
    const r = (i % 2 === 0) ? rOuter : rInner;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();

  const starGrad = ctx.createRadialGradient(cx, cy, 2, cx, cy, rOuter);
  starGrad.addColorStop(0, color1);
  starGrad.addColorStop(0.55, color2);
  starGrad.addColorStop(1, '#0284c7');
  ctx.fillStyle = starGrad;
  ctx.shadowColor = 'rgba(56, 189, 248, 0.85)';
  ctx.shadowBlur = 14;
  ctx.fill();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Central brilliant diamond sparkle
  ctx.beginPath();
  ctx.arc(cx, cy, rInner * 0.45, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = '#ffffff';
  ctx.shadowBlur = 8;
  ctx.fill();

  // Horizontal satellite spark dots
  [-rOuter * 1.6, rOuter * 1.6].forEach(dx => {
    ctx.beginPath();
    ctx.arc(cx + dx, cy, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = '#e0f2fe';
    ctx.fill();
  });

  ctx.restore();
}

export function drawCornerDiamond(ctx, x, y, dSize) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.PI / 4);

  // Outer platinum bezel
  ctx.beginPath();
  ctx.rect(-dSize / 2 - 2, -dSize / 2 - 2, dSize + 4, dSize + 4);
  ctx.fillStyle = '#cbd5e1';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 4;
  ctx.fill();

  // Brilliant Cut Diamond Core
  ctx.beginPath();
  ctx.rect(-dSize / 2, -dSize / 2, dSize, dSize);
  const diaGrad = ctx.createRadialGradient(0, 0, 1, 0, 0, dSize * 0.7);
  diaGrad.addColorStop(0, '#ffffff');
  diaGrad.addColorStop(0.35, '#e0f2fe');
  diaGrad.addColorStop(0.8, '#38bdf8');
  diaGrad.addColorStop(1, '#0284c7');
  ctx.fillStyle = diaGrad;
  ctx.shadowColor = 'transparent';
  ctx.fill();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Specular lens sparkle
  ctx.beginPath();
  ctx.arc(-dSize * 0.22, -dSize * 0.22, dSize * 0.16, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();

  ctx.restore();
}

export function _drawGrandFaceOverlay(ctx, size, opts) {
  const cx = size / 2;
  const cornerOffset = 30;
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = opts.outerFrameWidth;
  ctx.strokeRect(10, 10, size - 20, size - 20);
  ctx.strokeStyle = opts.innerFrameColor;
  ctx.lineWidth = opts.innerFrameWidth;
  ctx.strokeRect(18, 18, size - 36, size - 36);
  ctx.restore();

  [[cornerOffset, cornerOffset], [size - cornerOffset, cornerOffset],
   [cornerOffset, size - cornerOffset], [size - cornerOffset, size - cornerOffset]]
    .forEach(([x, y]) => opts.drawCorner(x, y));

  opts.drawEmblem(cx);

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 ${opts.titleFontPx}px "Outfit", "Clear Sans", -apple-system, BlinkMacSystemFont, "SF Pro Display", "Montserrat", sans-serif`;
  ctx.shadowColor = opts.titleShadowColor;
  ctx.shadowBlur = opts.titleShadowBlur;
  ctx.shadowOffsetY = 7;
  ctx.strokeStyle = opts.titleStrokeColor;
  ctx.lineWidth = 11;
  ctx.lineJoin = 'round';
  ctx.strokeText(opts.title, cx, 292);
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = 'transparent';
  ctx.fillText(opts.title, cx, 292);
  ctx.restore();

  ctx.save();
  const bannerY = 412;
  const bannerW = 310;
  const bannerH = 38;
  ctx.beginPath();
  if (ctx.roundRect) {
    ctx.roundRect(cx - bannerW / 2, bannerY - bannerH / 2, bannerW, bannerH, 19);
  } else {
    ctx.rect(cx - bannerW / 2, bannerY - bannerH / 2, bannerW, bannerH);
  }
  ctx.fillStyle = opts.bannerFill;
  ctx.fill();
  ctx.strokeStyle = opts.bannerStroke;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 20px "Outfit", "Clear Sans", -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = opts.bannerShadow;
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 0;
  ctx.fillText(opts.bannerText, cx, bannerY + 1);
  ctx.restore();
}

export function _drawGrandSpriteDisc(ctx, size, opts) {
  const cx = size / 2;
  const cy = size / 2;
  ctx.clearRect(0, 0, size, size);

  const radGrad = ctx.createRadialGradient(cx, cy, 20, cx, cy, size * 0.46);
  opts.stops.forEach(([pos, color]) => radGrad.addColorStop(pos, color));
  ctx.fillStyle = radGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.46, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.43, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.40, 0, Math.PI * 2);
  ctx.strokeStyle = opts.innerRingColor;
  ctx.lineWidth = 2;
  ctx.stroke();

  opts.drawEmblem(cx);

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 ${opts.fontPx}px "Outfit", "Clear Sans", -apple-system, BlinkMacSystemFont, sans-serif`;
  ctx.shadowColor = opts.shadowColor;
  ctx.shadowBlur = opts.shadowBlur;
  ctx.shadowOffsetY = 5;
  ctx.strokeStyle = opts.strokeStyle;
  ctx.lineWidth = 7;
  ctx.strokeText(opts.label, cx, 300);
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = 'transparent';
  ctx.fillText(opts.label, cx, 300);
  ctx.restore();
}

export function drawGrand1024Face(ctx, size, isMinimalist = false, isLight = false) {
  const grad = ctx.createLinearGradient(0, 0, size, size);
  if (isLight) {
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.2, '#f1f5f9');
    grad.addColorStop(0.55, '#e2e8f0');
    grad.addColorStop(0.85, '#cbd5e1');
    grad.addColorStop(1, '#94a3b8');
  } else {
    grad.addColorStop(0, '#f8fafc');
    grad.addColorStop(0.18, '#e2e8f0');
    grad.addColorStop(0.52, '#cbd5e1');
    grad.addColorStop(0.82, '#94a3b8');
    grad.addColorStop(1, '#64748b');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  const prismGrad = ctx.createLinearGradient(0, size, size, 0);
  prismGrad.addColorStop(0, 'rgba(255, 255, 255, 0.45)');
  prismGrad.addColorStop(0.25, 'rgba(56, 189, 248, 0.16)');
  prismGrad.addColorStop(0.50, 'rgba(168, 85, 247, 0.12)');
  prismGrad.addColorStop(0.75, 'rgba(244, 114, 182, 0.08)');
  prismGrad.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = prismGrad;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.lineWidth = 1.2;
  for (let d = -size; d < size * 2; d += 36) {
    ctx.beginPath();
    ctx.moveTo(d, 0);
    ctx.lineTo(d + size, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(d, size);
    ctx.lineTo(d + size, 0);
    ctx.stroke();
  }
  ctx.restore();

  this._drawGrandFaceOverlay(ctx, size, {
    outerFrameWidth: 5,
    innerFrameColor: 'rgba(56, 189, 248, 0.45)',
    innerFrameWidth: 2,
    drawCorner: (x, y) => this.drawCornerDiamond(ctx, x, y, 16),
    drawEmblem: (cx) => this.drawDiamondStar(ctx, cx, 118, 48, 22, '#ffffff', '#38bdf8'),
    title: '1024',
    titleFontPx: 132,
    titleShadowColor: 'rgba(15, 23, 42, 0.95)',
    titleShadowBlur: 18,
    titleStrokeColor: '#0f172a',
    bannerFill: '#0f172a',
    bannerStroke: '#38bdf8',
    bannerShadow: '#38bdf8',
    bannerText: '◆ PLATINUM DIAMOND ◆'
  });
}

export function drawGrand1024Sprite(ctx, size) {
  this._drawGrandSpriteDisc(ctx, size, {
    stops: [[0, '#ffffff'], [0.35, '#e2e8f0'], [0.85, '#94a3b8'], [1, 'rgba(100, 116, 139, 0)']],
    innerRingColor: 'rgba(56, 189, 248, 0.55)',
    drawEmblem: (cx) => this.drawDiamondStar(ctx, cx, 140, 36, 16, '#ffffff', '#38bdf8'),
    label: '1024',
    fontPx: 120,
    shadowColor: 'rgba(15, 23, 42, 0.85)',
    shadowBlur: 14,
    strokeStyle: 'rgba(30, 41, 59, 0.95)'
  });
}

export function drawCornerJewel(ctx, x, y, radius, jewelColor = '#dc2626') {
  ctx.save();
  // Gold Bezel Setting
  ctx.beginPath();
  ctx.arc(x, y, radius + 3, 0, Math.PI * 2);
  const goldBezel = ctx.createLinearGradient(x - radius, y - radius, x + radius, y + radius);
  goldBezel.addColorStop(0, '#ffffff');
  goldBezel.addColorStop(0.35, '#fde047');
  goldBezel.addColorStop(1, '#854d0e');
  ctx.fillStyle = goldBezel;
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = 4;
  ctx.fill();

  // Brilliant Faceted Gemstone
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  const gemGrad = ctx.createRadialGradient(x - radius * 0.35, y - radius * 0.35, 1, x, y, radius);
  gemGrad.addColorStop(0, '#fca5a5');
  gemGrad.addColorStop(0.35, jewelColor);
  gemGrad.addColorStop(0.85, '#7f1d1d');
  gemGrad.addColorStop(1, '#450a0a');
  ctx.fillStyle = gemGrad;
  ctx.shadowColor = 'transparent';
  ctx.fill();

  // Specular highlight sparkle
  ctx.beginPath();
  ctx.arc(x - radius * 0.35, y - radius * 0.35, radius * 0.28, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.fill();
  ctx.restore();
}

export function drawRoyalCrown(ctx, cx, cy, width, height) {
  ctx.save();
  // Halo glow behind crown
  const halo = ctx.createRadialGradient(cx, cy, 10, cx, cy, width * 0.85);
  halo.addColorStop(0, 'rgba(254, 240, 138, 0.75)');
  halo.addColorStop(0.5, 'rgba(245, 158, 11, 0.40)');
  halo.addColorStop(1, 'rgba(245, 158, 11, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, width * 0.85, 0, Math.PI * 2);
  ctx.fill();

  // Base Crown Band
  const bandY = cy + height * 0.36;
  const bandH = height * 0.24;
  const bandW = width * 0.86;

  // Golden 5-Peak Crown Silhouette
  ctx.beginPath();
  ctx.moveTo(cx - bandW / 2, bandY + bandH);
  ctx.lineTo(cx + bandW / 2, bandY + bandH);
  ctx.lineTo(cx + bandW / 2 + 5, bandY);
  ctx.lineTo(cx + width * 0.44, cy - height * 0.18);
  ctx.lineTo(cx + width * 0.26, cy + height * 0.08);
  ctx.lineTo(cx + width * 0.20, cy - height * 0.42);
  ctx.lineTo(cx + width * 0.10, cy + height * 0.05);
  ctx.lineTo(cx, cy - height * 0.65); // Center majestic peak
  ctx.lineTo(cx - width * 0.10, cy + height * 0.05);
  ctx.lineTo(cx - width * 0.20, cy - height * 0.42);
  ctx.lineTo(cx - width * 0.26, cy + height * 0.08);
  ctx.lineTo(cx - width * 0.44, cy - height * 0.18);
  ctx.lineTo(cx - bandW / 2, bandY);
  ctx.closePath();

  const crownGrad = ctx.createLinearGradient(cx - bandW / 2, cy - height * 0.65, cx + bandW / 2, bandY + bandH);
  crownGrad.addColorStop(0, '#fffbeb');
  crownGrad.addColorStop(0.28, '#fde047');
  crownGrad.addColorStop(0.70, '#eab308');
  crownGrad.addColorStop(1, '#ca8a04');
  ctx.fillStyle = crownGrad;
  ctx.shadowColor = 'rgba(120, 53, 15, 0.75)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 4;
  ctx.fill();

  // Outline
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Crown Band Inset
  ctx.beginPath();
  ctx.rect(cx - bandW / 2 + 4, bandY + 4, bandW - 8, bandH - 6);
  ctx.fillStyle = '#b45309';
  ctx.shadowColor = 'transparent';
  ctx.fill();
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 2;
  ctx.stroke();

  // 5 Jewels on Crown Band
  const jewelCols = ['#10b981', '#ef4444', '#3b82f6', '#ef4444', '#10b981']; // Emerald, Ruby, Sapphire, Ruby, Emerald
  const step = (bandW - 24) / 4;
  for (let j = 0; j < 5; j++) {
    const jx = (cx - bandW / 2 + 12) + j * step;
    const jy = bandY + bandH / 2 + 1;
    // Gold bezel
    ctx.beginPath();
    ctx.arc(jx, jy, 6, 0, Math.PI * 2);
    ctx.fillStyle = '#fde047';
    ctx.fill();
    // Jewel
    ctx.beginPath();
    ctx.arc(jx, jy, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = jewelCols[j];
    ctx.fill();
    // Sparkle
    ctx.beginPath();
    ctx.arc(jx - 1.5, jy - 1.5, 1.2, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  }

  // Orb & Cross on Center Peak
  const orbY = cy - height * 0.65;
  ctx.beginPath();
  ctx.arc(cx, orbY - 4, 6, 0, Math.PI * 2);
  ctx.fillStyle = '#fef08a';
  ctx.fill();
  ctx.strokeStyle = '#ca8a04';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Ruby on mid-peaks
  [cx - width * 0.20, cx + width * 0.20].forEach(px => {
    ctx.beginPath();
    ctx.arc(px, cy - height * 0.42, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#ef4444';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  });

  // Pearls on outer peaks
  [cx - width * 0.44, cx + width * 0.44].forEach(px => {
    ctx.beginPath();
    ctx.arc(px, cy - height * 0.18, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = '#eab308';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  });

  ctx.restore();
}

export function drawWildcardFace(ctx, size) {
  const cx = size / 2;
  const cy = size / 2;

  // 1. Radiant 3-Color Rainbow Gradient (#ff4d94 -> #fbbf24 -> #22d3ee)
  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, '#ff4d94');   // Hot vibrant pink
  grad.addColorStop(0.5, '#fbbf24'); // Sunlit golden amber
  grad.addColorStop(1, '#22d3ee');   // Luminous bright cyan
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // 2. Brilliant White Border
  ctx.save();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 14;
  ctx.strokeRect(16, 16, size - 32, size - 32);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.lineWidth = 4;
  ctx.strokeRect(26, 26, size - 52, size - 52);
  ctx.restore();

  // 3. Bold White Star ★ with soft drop shadow
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 240px "Clear Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = '#ffffff';
  ctx.fillText('★', cx, cy + 6);
  ctx.restore();
}

export function drawWildcardSprite(ctx, size) {
  const cx = size / 2;
  const cy = size / 2;
  ctx.clearRect(0, 0, size, size);

  // 1. Circular Rainbow Gradient Disc
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, 220, 0, Math.PI * 2);
  ctx.closePath();
  const grad = ctx.createLinearGradient(cx - 200, cy - 200, cx + 200, cy + 200);
  grad.addColorStop(0, '#ff4d94');
  grad.addColorStop(0.5, '#fbbf24');
  grad.addColorStop(1, '#22d3ee');
  ctx.fillStyle = grad;
  ctx.fill();

  // 2. White Rim
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 12;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, 206, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.restore();

  // 3. Bold White Star ★
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 220px "Clear Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = '#ffffff';
  ctx.fillText('★', cx, cy + 4);
  ctx.restore();
}

export function drawGrand2048Face(ctx, size, isMinimalist = false, isLight = false) {
  const cx = size / 2;
  const cy = size / 2;

  const grad = ctx.createLinearGradient(0, 0, size, size);
  if (isLight) {
    grad.addColorStop(0, '#fffbeb');
    grad.addColorStop(0.22, '#fde047');
    grad.addColorStop(0.60, '#eab308');
    grad.addColorStop(1, '#ca8a04');
  } else {
    grad.addColorStop(0, '#fff6a3');
    grad.addColorStop(0.20, '#ffd700');
    grad.addColorStop(0.58, '#f59e0b');
    grad.addColorStop(0.85, '#d97706');
    grad.addColorStop(1, '#854d0e');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1.5;
  for (let a = 0; a < 36; a++) {
    const angle = (a * Math.PI * 2) / 36;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(angle) * size, cy + Math.sin(angle) * size);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(180, 83, 9, 0.18)';
  ctx.lineWidth = 1.2;
  for (let r = 50; r < size * 0.7; r += 28) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  this._drawGrandFaceOverlay(ctx, size, {
    outerFrameWidth: 6,
    innerFrameColor: 'rgba(254, 240, 138, 0.65)',
    innerFrameWidth: 2.5,
    drawCorner: (x, y) => this.drawCornerJewel(ctx, x, y, 9, '#ef4444'),
    drawEmblem: (cxPos) => this.drawRoyalCrown(ctx, cxPos, 118, 148, 88),
    title: '2048',
    titleFontPx: 138,
    titleShadowColor: 'rgba(69, 26, 3, 0.95)',
    titleShadowBlur: 20,
    titleStrokeColor: '#451a03',
    bannerFill: '#451a03',
    bannerStroke: '#fde047',
    bannerShadow: '#f59e0b',
    bannerText: '★ SOVEREIGN 2048 ★'
  });
}

export function drawGrand2048Sprite(ctx, size) {
  this._drawGrandSpriteDisc(ctx, size, {
    stops: [[0, '#fef08a'], [0.35, '#f59e0b'], [0.85, '#d97706'], [1, 'rgba(180, 83, 9, 0)']],
    innerRingColor: 'rgba(254, 240, 138, 0.65)',
    drawEmblem: (cx) => this.drawRoyalCrown(ctx, cx, 140, 110, 68),
    label: '2048',
    fontPx: 126,
    shadowColor: 'rgba(67, 20, 7, 0.85)',
    shadowBlur: 16,
    strokeStyle: 'rgba(120, 53, 15, 0.95)'
  });
}


// ================= CELESTIAL PLANETARY EVOLUTION TEXTURES & MATERIALS =================
