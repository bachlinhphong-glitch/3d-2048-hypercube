export function _playAcousticTap(t, freq = 480, duration = 0.006, gainVal = 0.07) {
  if (!this.ctx) return;
  try {
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq * 0.4), t + duration);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq, t);
    filter.Q.setValueAtTime(2.5, t);

    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(gainVal, t + 0.0015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);

    osc.connect(filter);
    filter.connect(gain);
    this._routeSFX(gain, 0);

    osc.start(t);
    osc.stop(t + duration + 0.002);
  } catch {}
}

// === UNIVERSAL VELVET-SOFT SLIDE (Subtle, Muffled, Zero Ear Fatigue) ===
export function _synthVelvetSlide(t) {
  const osc = this.ctx.createOscillator();
  const filter = this.ctx.createBiquadFilter();
  const gain = this.ctx.createGain();

  const baseFreq = this.jitterFreq(145, 0.03);
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(baseFreq, t);
  osc.frequency.exponentialRampToValueAtTime(baseFreq * (65 / 145), t + 0.034);

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(220, t);
  filter.Q.setValueAtTime(0.8, t);

  gain.gain.setValueAtTime(0.001, t);
  gain.gain.linearRampToValueAtTime(0.048, t + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.036);

  osc.connect(filter);
  filter.connect(gain);
  this._routeSFX(gain, 0);

  osc.start(t);
  osc.stop(t + 0.038);
}

// === 1. WATER DROPLET & ZEN BELL (The #1 ASMR Mobile Sound) ===
export function _synthWaterMerge(t, value, combo) {
  const scale = [
    261.63, 293.66, 329.63, 392.00, 440.00,
    523.25, 587.33, 659.25, 783.99, 880.00, 1046.50
  ];
  const power = Math.max(0, Math.round(Math.log2(value)) - 2);
  const noteIdx = Math.min(scale.length - 1, power + Math.min(5, combo));
  const f0 = scale[noteIdx];

  // Voice 1: Crisp water droplet upward pop (340Hz -> 720Hz in 22ms)
  const popOsc = this.ctx.createOscillator();
  const popGain = this.ctx.createGain();
  popOsc.type = 'sine';
  popOsc.frequency.setValueAtTime(340, t);
  popOsc.frequency.exponentialRampToValueAtTime(720, t + 0.022);
  popGain.gain.setValueAtTime(0.001, t);
  popGain.gain.linearRampToValueAtTime(0.22, t + 0.003);
  popGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.038);
  popOsc.connect(popGain);
  this._routeSFX(popGain, 0);
  popOsc.start(t);
  popOsc.stop(t + 0.042);

  // Voice 2: Pure singing Zen bell fundamental (tuned to pentatonic scale)
  const bellOsc = this.ctx.createOscillator();
  const bellGain = this.ctx.createGain();
  bellOsc.type = 'sine';
  bellOsc.frequency.setValueAtTime(f0, t);
  bellGain.gain.setValueAtTime(0.001, t);
  bellGain.gain.linearRampToValueAtTime(0.24, t + 0.004);
  bellGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
  bellOsc.connect(bellGain);
  this._routeSFX(bellGain, 0.16);
  bellOsc.start(t);
  bellOsc.stop(t + 0.34);

  // Voice 3: Soft octave shimmer (2.0x f0)
  const octOsc = this.ctx.createOscillator();
  const octGain = this.ctx.createGain();
  octOsc.type = 'sine';
  octOsc.frequency.setValueAtTime(f0 * 2.0, t);
  octGain.gain.setValueAtTime(0.001, t);
  octGain.gain.linearRampToValueAtTime(0.065, t + 0.004);
  octGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
  octOsc.connect(octGain);
  this._routeSFX(octGain, 0.08);
  octOsc.start(t);
  octOsc.stop(t + 0.14);

  // Voice 4: High-tier celestial sparkle (for values >= 128)
  if (value >= 128) {
    const sparkOsc = this.ctx.createOscillator();
    const sparkGain = this.ctx.createGain();
    sparkOsc.type = 'sine';
    sparkOsc.frequency.setValueAtTime(f0 * 3.0, t + 0.02);
    sparkGain.gain.setValueAtTime(0.001, t + 0.02);
    sparkGain.gain.linearRampToValueAtTime(0.045, t + 0.035);
    sparkGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
    sparkOsc.connect(sparkGain);
    this._routeSFX(sparkGain, 0.22);
    sparkOsc.start(t + 0.02);
    sparkOsc.stop(t + 0.30);
  }
}

export function _synthWaterPop(t) {
  const osc = this.ctx.createOscillator();
  const gain = this.ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(360, t);
  osc.frequency.exponentialRampToValueAtTime(760, t + 0.025);
  gain.gain.setValueAtTime(0.001, t);
  gain.gain.linearRampToValueAtTime(0.18, t + 0.003);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
  osc.connect(gain);
  this._routeSFX(gain, 0.06);
  osc.start(t);
  osc.stop(t + 0.05);
}

export function _synthWaterDrop(t) {
  const osc = this.ctx.createOscillator();
  const filter = this.ctx.createBiquadFilter();
  const gain = this.ctx.createGain();
  const baseFreq = this.jitterFreq(240, 0.03);
  osc.type = 'sine';
  osc.frequency.setValueAtTime(baseFreq, t);
  osc.frequency.exponentialRampToValueAtTime(baseFreq * (110 / 240), t + 0.05);
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(380, t);
  gain.gain.setValueAtTime(0.001, t);
  gain.gain.linearRampToValueAtTime(0.20, t + 0.003);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
  osc.connect(filter);
  filter.connect(gain);
  this._routeSFX(gain, 0.08);
  osc.start(t);
  osc.stop(t + 0.065);
}

// === 2. ACOUSTIC ROSEWOOD MARIMBA & KALIMBA (Warm Organic Wood) ===
export function _synthWoodMerge(t, value, combo) {
  this._playAcousticTap(t, 460, 0.006, 0.07);

  const scale = [
    261.63, 293.66, 329.63, 392.00, 440.00,
    523.25, 587.33, 659.25, 783.99, 880.00, 1046.50
  ];
  const power = Math.max(0, Math.round(Math.log2(value)) - 2);
  const noteIdx = Math.min(scale.length - 1, power + Math.min(5, combo));
  const f0 = scale[noteIdx];

  // Voice 1: Round marimba bar fundamental
  const osc1 = this.ctx.createOscillator();
  const gain1 = this.ctx.createGain();
  osc1.type = 'sine';
  osc1.frequency.setValueAtTime(f0, t);
  gain1.gain.setValueAtTime(0.001, t);
  gain1.gain.linearRampToValueAtTime(0.25, t + 0.003);
  gain1.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
  osc1.connect(gain1);
  this._routeSFX(gain1, 0.12);
  osc1.start(t);
  osc1.stop(t + 0.30);

  // Voice 2: Rosewood 4th harmonic overtone (3.984x f0 - acoustic physical model)
  const osc2 = this.ctx.createOscillator();
  const gain2 = this.ctx.createGain();
  osc2.type = 'sine';
  osc2.frequency.setValueAtTime(f0 * 3.984, t);
  gain2.gain.setValueAtTime(0.001, t);
  gain2.gain.linearRampToValueAtTime(0.075, t + 0.002);
  gain2.gain.exponentialRampToValueAtTime(0.0001, t + 0.042);
  osc2.connect(gain2);
  this._routeSFX(gain2, 0.04);
  osc2.start(t);
  osc2.stop(t + 0.046);

  // Voice 3: Cavity resonance bloom (1.5x f0)
  const osc3 = this.ctx.createOscillator();
  const gain3 = this.ctx.createGain();
  osc3.type = 'sine';
  osc3.frequency.setValueAtTime(f0 * 1.5, t + 0.015);
  gain3.gain.setValueAtTime(0.001, t + 0.015);
  gain3.gain.linearRampToValueAtTime(0.06, t + 0.025);
  gain3.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
  osc3.connect(gain3);
  this._routeSFX(gain3, 0.10);
  osc3.start(t + 0.015);
  osc3.stop(t + 0.18);
}

export function _synthWoodPop(t) {
  this._playAcousticTap(t, 520, 0.005, 0.08);
  const osc = this.ctx.createOscillator();
  const gain = this.ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(380, t);
  osc.frequency.exponentialRampToValueAtTime(740, t + 0.03);
  gain.gain.setValueAtTime(0.001, t);
  gain.gain.linearRampToValueAtTime(0.18, t + 0.003);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
  osc.connect(gain);
  this._routeSFX(gain, 0.05);
  osc.start(t);
  osc.stop(t + 0.055);
}

export function _synthWoodDrop(t) {
  this._playAcousticTap(t, 260, 0.008, 0.12);
  const osc = this.ctx.createOscillator();
  const gain = this.ctx.createGain();
  const baseFreq = this.jitterFreq(140, 0.03);
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(baseFreq, t);
  osc.frequency.exponentialRampToValueAtTime(baseFreq * (45 / 140), t + 0.055);
  gain.gain.setValueAtTime(0.001, t);
  gain.gain.linearRampToValueAtTime(0.22, t + 0.003);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.065);
  osc.connect(gain);
  this._routeSFX(gain, 0.08);
  osc.start(t);
  osc.stop(t + 0.07);
}

// === 3. CREAM LUBED MECHANICAL SWITCHES (Satisfying Thock - No Screech) ===
export function _synthMechMerge(t, value, combo) {
  const scale = [
    196.00, 220.00, 261.63, 293.66, 329.63,
    392.00, 440.00, 523.25, 587.33, 659.25
  ];
  const power = Math.max(0, Math.round(Math.log2(value)) - 2);
  const f0 = scale[Math.min(scale.length - 1, power + Math.min(4, combo))];

  // Voice 1: Solid POM housing bottom-out thock
  const thockOsc = this.ctx.createOscillator();
  const thockGain = this.ctx.createGain();
  thockOsc.type = 'sine';
  thockOsc.frequency.setValueAtTime(280, t);
  thockOsc.frequency.exponentialRampToValueAtTime(95, t + 0.028);
  thockGain.gain.setValueAtTime(0.001, t);
  thockGain.gain.linearRampToValueAtTime(0.24, t + 0.002);
  thockGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
  thockOsc.connect(thockGain);
  this._routeSFX(thockGain, 0.04);
  thockOsc.start(t);
  thockOsc.stop(t + 0.05);

  // Voice 2: Deep sub-bass PCB plate punch
  const subOsc = this.ctx.createOscillator();
  const subGain = this.ctx.createGain();
  subOsc.type = 'sine';
  subOsc.frequency.setValueAtTime(85, t + 0.002);
  subGain.gain.setValueAtTime(0.001, t + 0.002);
  subGain.gain.linearRampToValueAtTime(0.16, t + 0.005);
  subGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);
  subOsc.connect(subGain);
  this._routeSFX(subGain, 0.02);
  subOsc.start(t + 0.002);
  subOsc.stop(t + 0.06);

  // Voice 3: Tactile leaf contact snap (soft warm click at 1.8kHz)
  this._playAcousticTap(t, 1800, 0.004, 0.08);

  // Voice 4: Gentle musical pitch tone for harmonic progression
  const toneOsc = this.ctx.createOscillator();
  const toneGain = this.ctx.createGain();
  toneOsc.type = 'triangle';
  toneOsc.frequency.setValueAtTime(f0, t);
  toneGain.gain.setValueAtTime(0.001, t);
  toneGain.gain.linearRampToValueAtTime(0.10, t + 0.004);
  toneGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
  toneOsc.connect(toneGain);
  this._routeSFX(toneGain, 0.08);
  toneOsc.start(t);
  toneOsc.stop(t + 0.14);
}

export function _synthMechPop(t) {
  this._playAcousticTap(t, 1600, 0.004, 0.09);
  const osc = this.ctx.createOscillator();
  const gain = this.ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(260, t);
  osc.frequency.exponentialRampToValueAtTime(110, t + 0.022);
  gain.gain.setValueAtTime(0.001, t);
  gain.gain.linearRampToValueAtTime(0.18, t + 0.002);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.035);
  osc.connect(gain);
  this._routeSFX(gain, 0.02);
  osc.start(t);
  osc.stop(t + 0.04);
}

// === 4. MUSIC BOX & CELESTA (Ethereal Singing Glass Bells) ===
export function _synthCrystalMerge(t, value, combo) {
  const scale = [
    523.25, 587.33, 659.25, 783.99, 880.00,
    1046.50, 1174.66, 1318.51, 1567.98, 1760.00
  ];
  const power = Math.max(0, Math.round(Math.log2(value)) - 2);
  const noteIdx = Math.min(scale.length - 1, power + Math.min(4, combo));
  const f0 = scale[noteIdx];

  // Voice 1: Main Music Box Tine
  const osc1 = this.ctx.createOscillator();
  const gain1 = this.ctx.createGain();
  osc1.type = 'sine';
  osc1.frequency.setValueAtTime(f0, t);
  gain1.gain.setValueAtTime(0.001, t);
  gain1.gain.linearRampToValueAtTime(0.18, t + 0.003);
  gain1.gain.exponentialRampToValueAtTime(0.0001, t + 0.40);
  osc1.connect(gain1);
  this._routeSFX(gain1, 0.24);
  osc1.start(t);
  osc1.stop(t + 0.42);

  // Voice 2: Acoustic Beating Detuned Tine (f0 + 0.9Hz creates slow singing chorus shimmer!)
  const osc2 = this.ctx.createOscillator();
  const gain2 = this.ctx.createGain();
  osc2.type = 'sine';
  osc2.frequency.setValueAtTime(f0 + 0.9, t);
  gain2.gain.setValueAtTime(0.001, t);
  gain2.gain.linearRampToValueAtTime(0.17, t + 0.003);
  gain2.gain.exponentialRampToValueAtTime(0.0001, t + 0.40);
  osc2.connect(gain2);
  this._routeSFX(gain2, 0.24);
  osc2.start(t);
  osc2.stop(t + 0.42);

  // Voice 3: Octave Bell Harmonic (2.0x f0)
  const octOsc = this.ctx.createOscillator();
  const octGain = this.ctx.createGain();
  octOsc.type = 'sine';
  octOsc.frequency.setValueAtTime(f0 * 2.0, t);
  octGain.gain.setValueAtTime(0.001, t);
  octGain.gain.linearRampToValueAtTime(0.075, t + 0.003);
  octGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
  octOsc.connect(octGain);
  this._routeSFX(octGain, 0.15);
  octOsc.start(t);
  octOsc.stop(t + 0.24);

  // Voice 4: Inharmonic Glass Chime (2.756x f0)
  const inharmOsc = this.ctx.createOscillator();
  const inharmGain = this.ctx.createGain();
  inharmOsc.type = 'sine';
  inharmOsc.frequency.setValueAtTime(f0 * 2.756, t);
  inharmGain.gain.setValueAtTime(0.001, t);
  inharmGain.gain.linearRampToValueAtTime(0.045, t + 0.002);
  inharmGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
  inharmOsc.connect(inharmGain);
  this._routeSFX(inharmGain, 0.20);
  inharmOsc.start(t);
  inharmOsc.stop(t + 0.18);
}

export function _synthCrystalPop(t) {
  const osc = this.ctx.createOscillator();
  const gain = this.ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(880, t);
  osc.frequency.exponentialRampToValueAtTime(1400, t + 0.03);
  gain.gain.setValueAtTime(0.001, t);
  gain.gain.linearRampToValueAtTime(0.14, t + 0.003);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
  osc.connect(gain);
  this._routeSFX(gain, 0.15);
  osc.start(t);
  osc.stop(t + 0.09);
}

// === PUBLIC DISPATCH METHODS ===
