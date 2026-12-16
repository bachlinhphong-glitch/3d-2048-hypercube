export function playChampionsLeagueFanfare() {
  this.triggerHaptic('win');
  if (this.muted) return;
  this.ensureContext();
  if (!this.ctx) return;

  const t = this.ctx.currentTime;

  // Ascending Royal Trumpet Anthem Motif: Bb3 -> F4 -> Bb4 -> D5 -> F5 -> Bb5
  const anthemNotes = [
    { f: 233.08, time: 0.00, dur: 0.22 },
    { f: 349.23, time: 0.20, dur: 0.22 },
    { f: 466.16, time: 0.40, dur: 0.35 },
    { f: 587.33, time: 0.72, dur: 0.24 },
    { f: 698.46, time: 0.94, dur: 0.24 },
    { f: 932.33, time: 1.18, dur: 1.80 }
  ];

  anthemNotes.forEach((note) => {
    const noteT = t + note.time;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(note.f, noteT);

    gain.gain.setValueAtTime(0.24, noteT);
    gain.gain.exponentialRampToValueAtTime(0.001, noteT + note.dur);

    osc.connect(gain);
    gain.connect(this.getSfxDestination());
    osc.start(noteT);
    osc.stop(noteT + note.dur + 0.05);
  });

  // Shimmering Orchestral Choir & Trumpet Harmonics at Climax (Bb Major)
  const climaxT = t + 1.18;
  const majorChord = [466.16, 587.33, 698.46, 932.33, 1174.66];
  majorChord.forEach((freq) => {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, climaxT);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1200, climaxT);
    filter.frequency.exponentialRampToValueAtTime(3800, climaxT + 0.4);
    filter.frequency.exponentialRampToValueAtTime(800, climaxT + 2.5);

    gain.gain.setValueAtTime(0.14, climaxT);
    gain.gain.exponentialRampToValueAtTime(0.0001, climaxT + 2.8);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.getSfxDestination());
    osc.start(climaxT);
    osc.stop(climaxT + 2.85);
  });

  // Celebratory Stadium Fireworks Bursts
  [0.1, 0.6, 1.25].forEach((fwOffset) => {
    const fwT = t + fwOffset;
    const fwNoise = this.ctx.createBufferSource();
    const fwBuf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * 0.4), this.ctx.sampleRate);
    const fwData = fwBuf.getChannelData(0);
    for (let i = 0; i < fwData.length; i++) fwData[i] = (Math.random() * 2 - 1) * Math.exp(-i / (this.ctx.sampleRate * 0.1));
    fwNoise.buffer = fwBuf;

    const fwFilter = this.ctx.createBiquadFilter();
    fwFilter.type = 'highpass';
    fwFilter.frequency.setValueAtTime(3500, fwT);

    const fwGain = this.ctx.createGain();
    fwGain.gain.setValueAtTime(0.15, fwT);
    fwGain.gain.exponentialRampToValueAtTime(0.001, fwT + 0.4);

    fwNoise.connect(fwFilter);
    fwFilter.connect(fwGain);
    fwGain.connect(this.getSfxDestination());
    fwNoise.start(fwT);
  });
}

// =========================================================================
// Spammable Celebratory Fireworks Launch & Crackle Burst
// =========================================================================
export function playFireworkBurst() {
  this.triggerHaptic('combo');
  if (this.muted) return;
  this.ensureContext();
  if (!this.ctx) return;

  try {
    const t = this.ctx.currentTime;

    // 1. Launch Whistle / Pop thump
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    const baseFreq = 240 + Math.random() * 260;
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(baseFreq * 2.4, t);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.45, t + 0.1);
    oscGain.gain.setValueAtTime(0.18, t);
    oscGain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    osc.connect(oscGain);
    oscGain.connect(this.getSfxDestination());
    osc.start(t);
    osc.stop(t + 0.13);

    // 2. Crackle explosion burst
    const noise = this.ctx.createBufferSource();
    const bufLen = Math.floor(this.ctx.sampleRate * 0.26);
    const buf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (this.ctx.sampleRate * 0.05));
    }
    noise.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2800 + Math.random() * 1800, t + 0.03);
    filter.Q.setValueAtTime(2.6, t + 0.03);

    const noiseGain = this.ctx.createGain();
    noiseGain.gain.setValueAtTime(0.2, t + 0.03);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, t + 0.26);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(this.getSfxDestination());
    noise.start(t + 0.03);
  } catch {}
}

// =========================================================================
// 2. Sekiro / Isshin Ashina / Dark Souls Epic Boss Execution Fanfare
// =========================================================================
export function playBossExecutionFanfare() {
  this.triggerHaptic('win');
  if (this.muted) return;
  this.ensureContext();
  if (!this.ctx) return;

  const t = this.ctx.currentTime;

  // 1. Razor-sharp Katana Slash & Metal Clash ("SCHWING - KLING!")
  const slashNoise = this.ctx.createBufferSource();
  const slashBuf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * 0.35), this.ctx.sampleRate);
  const data = slashBuf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (this.ctx.sampleRate * 0.08));
  slashNoise.buffer = slashBuf;
  const slashFilter = this.ctx.createBiquadFilter();
  slashFilter.type = 'bandpass';
  slashFilter.frequency.setValueAtTime(3200, t);
  slashFilter.frequency.exponentialRampToValueAtTime(1200, t + 0.3);
  slashFilter.Q.setValueAtTime(3.5, t);
  const slashGain = this.ctx.createGain();
  slashGain.gain.setValueAtTime(0.28, t);
  slashGain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
  slashNoise.connect(slashFilter);
  slashFilter.connect(slashGain);
  slashGain.connect(this.getSfxDestination());
  slashNoise.start(t);

  // High metal ring ("KLING")
  const klingOsc = this.ctx.createOscillator();
  const klingGain = this.ctx.createGain();
  klingOsc.type = 'sine';
  klingOsc.frequency.setValueAtTime(3850, t + 0.04);
  klingOsc.frequency.exponentialRampToValueAtTime(2900, t + 0.4);
  klingGain.gain.setValueAtTime(0.22, t + 0.04);
  klingGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.85);
  klingOsc.connect(klingGain);
  klingGain.connect(this.getSfxDestination());
  klingOsc.start(t + 0.04);
  klingOsc.stop(t + 0.9);

  // 2. Heavy Taiko War Drum Impacts (Booming Sub-bass punch)
  [0.12, 0.45, 0.95].forEach((drumOffset, dIdx) => {
    const drumT = t + drumOffset;
    const drumOsc = this.ctx.createOscillator();
    const drumGain = this.ctx.createGain();
    drumOsc.type = 'sine';
    drumOsc.frequency.setValueAtTime(115, drumT);
    drumOsc.frequency.exponentialRampToValueAtTime(34, drumT + 0.45);
    drumGain.gain.setValueAtTime(dIdx === 2 ? 0.35 : 0.24, drumT);
    drumGain.gain.exponentialRampToValueAtTime(0.001, drumT + 0.7);
    drumOsc.connect(drumGain);
    drumGain.connect(this.getSfxDestination());
    drumOsc.start(drumT);
    drumOsc.stop(drumT + 0.75);
  });

  // 3. Ancient Buddhist Temple Death Bell / Deep Inharmonic Gong (Isshin / Sekiro style)
  const gongTime = t + 0.55;
  const gongPartials = [98, 142, 218, 310];
  gongPartials.forEach((freq, idx) => {
    const gOsc = this.ctx.createOscillator();
    const gGain = this.ctx.createGain();
    gOsc.type = idx % 2 === 0 ? 'sine' : 'triangle';
    gOsc.frequency.setValueAtTime(freq, gongTime);
    gGain.gain.setValueAtTime(0.14 / (idx + 1), gongTime);
    gGain.gain.exponentialRampToValueAtTime(0.0001, gongTime + 3.2);
    gOsc.connect(gGain);
    gGain.connect(this.getSfxDestination());
    gOsc.start(gongTime);
    gOsc.stop(gongTime + 3.25);
  });

  // 4. Dark Heroic Minor Brass Climax (D Minor Epic Chords)
  const brassTime = t + 1.15;
  const darkBrassNotes = [73.42, 146.83, 174.61, 220.00, 293.66, 440.00];
  darkBrassNotes.forEach((freq) => {
    const bOsc = this.ctx.createOscillator();
    const bGain = this.ctx.createGain();
    bOsc.type = 'sawtooth';
    bOsc.frequency.setValueAtTime(freq, brassTime);

    const bFilter = this.ctx.createBiquadFilter();
    bFilter.type = 'lowpass';
    bFilter.frequency.setValueAtTime(450, brassTime);
    bFilter.frequency.exponentialRampToValueAtTime(1600, brassTime + 0.6);
    bFilter.frequency.exponentialRampToValueAtTime(300, brassTime + 2.8);

    bGain.gain.setValueAtTime(0.09, brassTime);
    bGain.gain.exponentialRampToValueAtTime(0.0001, brassTime + 3.0);

    bOsc.connect(bFilter);
    bFilter.connect(bGain);
    bGain.connect(this.getSfxDestination());
    bOsc.start(brassTime);
    bOsc.stop(brassTime + 3.1);
  });
}

export function playWarningChime() {
  if (this.muted) return;
  this.ensureContext();
  if (!this.ctx) return;

  const t = this.ctx.currentTime;
  [440, 587.33].forEach((f, idx) => {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(f, t + idx * 0.12);
    gain.gain.setValueAtTime(0.18, t + idx * 0.12);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + idx * 0.12 + 0.45);
    osc.connect(gain);
    gain.connect(this.getSfxDestination());
    osc.start(t + idx * 0.12);
    osc.stop(t + idx * 0.12 + 0.5);
  });
}

// Grand Majestic Victory Fanfare (Web Audio API Sub-bass, Brass Ascending Chords & Crystal Bells)
export function playBossDefeatedFanfare() {
  this.triggerHaptic('win');
  if (this.muted) return;
  this.ensureContext();
  if (!this.ctx) return;

  const t = this.ctx.currentTime;
  const sfxDest = this.getSfxDestination();

  // 1. Sub-bass boom & impact punch (65Hz -> 28Hz sweep)
  const boomOsc = this.ctx.createOscillator();
  const boomGain = this.ctx.createGain();
  boomOsc.type = 'sine';
  boomOsc.frequency.setValueAtTime(68, t);
  boomOsc.frequency.exponentialRampToValueAtTime(28, t + 0.85);
  boomGain.gain.setValueAtTime(0.42, t);
  boomGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
  boomOsc.connect(boomGain);
  boomGain.connect(sfxDest);
  boomOsc.start(t);
  boomOsc.stop(t + 0.95);

  // Punch transient noise burst
  const noiseLen = Math.floor(this.ctx.sampleRate * 0.12);
  const noiseBuf = this.ctx.createBuffer(1, noiseLen, this.ctx.sampleRate);
  const nData = noiseBuf.getChannelData(0);
  for (let i = 0; i < noiseLen; i++) nData[i] = (Math.random() * 2 - 1) * Math.exp(-i / (this.ctx.sampleRate * 0.03));
  const noiseNode = this.ctx.createBufferSource();
  noiseNode.buffer = noiseBuf;
  const noiseFilter = this.ctx.createBiquadFilter();
  noiseFilter.type = 'lowpass';
  noiseFilter.frequency.setValueAtTime(1400, t);
  const noiseGain = this.ctx.createGain();
  noiseGain.gain.setValueAtTime(0.28, t);
  noiseGain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
  noiseNode.connect(noiseFilter);
  noiseFilter.connect(noiseGain);
  noiseGain.connect(sfxDest);
  noiseNode.start(t);

  // 2. Triumphant Ascending Brass / Synth Chords: C4 -> E4 -> G4 -> C5
  const brassNotes = [
    { f: 261.63, start: 0.08, dur: 2.2 }, // C4
    { f: 329.63, start: 0.22, dur: 2.2 }, // E4
    { f: 392.00, start: 0.36, dur: 2.4 }, // G4
    { f: 523.25, start: 0.50, dur: 2.8 }  // C5 (ringing sustain)
  ];

  brassNotes.forEach(note => {
    const nt = t + note.start;
    const bOsc = this.ctx.createOscillator();
    const bGain = this.ctx.createGain();
    const bFilter = this.ctx.createBiquadFilter();

    bOsc.type = 'sawtooth';
    bOsc.frequency.setValueAtTime(note.f, nt);

    bFilter.type = 'lowpass';
    bFilter.frequency.setValueAtTime(450, nt);
    bFilter.frequency.exponentialRampToValueAtTime(2600, nt + 0.45);
    bFilter.frequency.exponentialRampToValueAtTime(800, nt + note.dur);
    bFilter.Q.setValueAtTime(2.2, nt);

    bGain.gain.setValueAtTime(0.001, nt);
    bGain.gain.linearRampToValueAtTime(0.18, nt + 0.06);
    bGain.gain.exponentialRampToValueAtTime(0.0001, nt + note.dur);

    bOsc.connect(bFilter);
    bFilter.connect(bGain);
    bGain.connect(sfxDest);

    bOsc.start(nt);
    bOsc.stop(nt + note.dur + 0.05);
  });

  // 3. Shimmering Crystal Stardust Bells Arpeggio (C6, E6, G6, C7)
  const bellNotes = [
    { f: 1046.50, start: 0.55 },
    { f: 1318.51, start: 0.70 },
    { f: 1567.98, start: 0.85 },
    { f: 2093.00, start: 1.00 }
  ];

  bellNotes.forEach(bell => {
    const bt = t + bell.start;
    const bellOsc = this.ctx.createOscillator();
    const bellGain = this.ctx.createGain();

    bellOsc.type = 'sine';
    bellOsc.frequency.setValueAtTime(bell.f, bt);

    bellGain.gain.setValueAtTime(0.15, bt);
    bellGain.gain.exponentialRampToValueAtTime(0.0001, bt + 0.75);

    bellOsc.connect(bellGain);
    bellGain.connect(sfxDest);

    bellOsc.start(bt);
    bellOsc.stop(bt + 0.8);
  });
}
