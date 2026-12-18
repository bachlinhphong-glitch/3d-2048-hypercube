// Procedural Web Audio API sound generator for 3D 2048 & Hypercube
if (typeof navigator !== 'undefined' && 'audioSession' in navigator) {
  try { navigator.audioSession.type = 'playback'; } catch (e) {}
}
import { BGM_TRACKS, createVinylNoiseBuffer, startVinylNoise, stopVinylNoise, getBGMTrack, setBGMTrack, startBGM, playNextChillChord, _flushBgmNodeCleanup, stopBGM, toggleBGM } from './soundBgm.js';
import { _playAcousticTap, _synthVelvetSlide, _synthWaterMerge, _synthWaterPop, _synthWaterDrop, _synthWoodMerge, _synthWoodPop, _synthWoodDrop, _synthMechMerge, _synthMechPop, _synthCrystalMerge, _synthCrystalPop } from './soundProfiles.js';
import { playChampionsLeagueFanfare, playFireworkBurst, playBossExecutionFanfare, playWarningChime, playBossDefeatedFanfare } from './soundFanfares.js';
export { BGM_TRACKS };

class SoundManager {
  constructor() {
    this.ctx = null;
    this.initialized = false;
    this.bgmPlaying = false;
    this.bgmTimer = null;
    this.bgmMelodyTimer = null;
    this.bgmMasterGain = null;
    this.bgmFilter = null;
    this.bgmBassGain = null;
    this.bgmBassFilter = null;
    this.bgmLfo = null;
    this.bgmLfoGain = null;
    this.bgmNoiseNode = null;
    this.bgmNoiseGain = null;
    this._bgmCleanupTimer = null;
    this._audioUnlocked = false;
    this._initialBgmAutoTried = false;
    this.sfxGain = null;
    this.compressor = null;
    this.masterLimiter = null;
    this.chordIdx = 0;
    this.currentBgmTrack = 0;
    this.sfxProfile = 'water';
    try {
      const saved = localStorage.getItem('3d2048_sfx_profile');
      this.sfxProfile = ['water', 'wood', 'mech', 'crystal'].includes(saved) ? saved : 'water';
    } catch {
      this.sfxProfile = 'water';
    }
    try {
      this.currentBgmTrack = parseInt(localStorage.getItem('3d2048_bgm_track') || '0', 10);
      if (isNaN(this.currentBgmTrack) || this.currentBgmTrack < 0 || this.currentBgmTrack > 2) {
        this.currentBgmTrack = 0;
      }
    } catch {
      this.currentBgmTrack = 0;
    }
    this.muted = false;
    this.sfxVolume = 0.85;
    this.bgmVolume = 0.6;
    try {
      this.muted = localStorage.getItem('3d2048_sfx_muted') === 'true';
      const savedSfx = parseFloat(localStorage.getItem('3d2048_sfx_vol') || localStorage.getItem('3d2048_sfx_volume'));
      const savedBgm = parseFloat(localStorage.getItem('3d2048_bgm_vol') || localStorage.getItem('3d2048_bgm_volume'));
      if (!Number.isNaN(savedSfx)) this.sfxVolume = Math.max(0, Math.min(1, savedSfx));
      if (!Number.isNaN(savedBgm)) this.bgmVolume = Math.max(0, Math.min(1, savedBgm));
    } catch {}
  }

  init() {
    if (this.initialized) return;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (AudioContext) {
        this.ctx = new AudioContext();

        // Master Limiter / Compressor chống rè vỡ tiếng khi combo lớn + Boss + Pháo hoa
        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.setValueAtTime(-14, this.ctx.currentTime);
        this.compressor.knee.setValueAtTime(18, this.ctx.currentTime);
        this.compressor.ratio.setValueAtTime(8, this.ctx.currentTime);
        this.compressor.attack.setValueAtTime(0.003, this.ctx.currentTime);
        this.compressor.release.setValueAtTime(0.18, this.ctx.currentTime);
        this.compressor.connect(this.ctx.destination);
        this.masterLimiter = this.compressor;

        // Dedicated SFX bus with warm analog roll-off
        this.sfxFilter = this.ctx.createBiquadFilter();
        this.sfxFilter.type = 'lowpass';
        this.sfxFilter.frequency.setValueAtTime(7500, this.ctx.currentTime);
        this.sfxFilter.Q.setValueAtTime(0.7, this.ctx.currentTime);

        this.sfxGain = this.ctx.createGain();
        this.sfxGain.gain.setValueAtTime(this.muted ? 0 : this.sfxVolume, this.ctx.currentTime);

        this.sfxGain.connect(this.sfxFilter);
        this.sfxFilter.connect(this.compressor);

        // 3. Stereo Ambient Reverb Network (Dual-tap acoustic feedback delay for lush singing tails)
        this.reverbDelayL = this.ctx.createDelay();
        this.reverbDelayL.delayTime.setValueAtTime(0.048, this.ctx.currentTime);
        this.reverbDelayR = this.ctx.createDelay();
        this.reverbDelayR.delayTime.setValueAtTime(0.072, this.ctx.currentTime);

        this.reverbFilter = this.ctx.createBiquadFilter();
        this.reverbFilter.type = 'lowpass';
        this.reverbFilter.frequency.setValueAtTime(2400, this.ctx.currentTime);

        this.reverbGain = this.ctx.createGain();
        this.reverbGain.gain.setValueAtTime(0.18, this.ctx.currentTime);

        this.reverbFeedback = this.ctx.createGain();
        this.reverbFeedback.gain.setValueAtTime(0.24, this.ctx.currentTime);

        this.reverbDelayL.connect(this.reverbFilter);
        this.reverbDelayR.connect(this.reverbFilter);
        this.reverbFilter.connect(this.reverbFeedback);
        this.reverbFeedback.connect(this.reverbDelayL);
        this.reverbFilter.connect(this.reverbGain);
        this.reverbGain.connect(this.sfxGain);

        [
          this.compressor, this.sfxFilter, this.sfxGain,
          this.reverbDelayL, this.reverbDelayR, this.reverbFilter,
          this.reverbGain, this.reverbFeedback
        ].forEach((n) => { if (n) n._isBus = true; });

        // Zero-leak WebAudio graph GC: ref-counted downstream disconnect when any voice ends
        const releaseSubgraph = (root) => {
          const stack = [root];
          while (stack.length > 0) {
            const cur = stack.pop();
            if (!cur || cur._isBus) continue;
            try { cur.disconnect(); } catch {}
            const outs = cur._downstream;
            cur._downstream = null;
            if (!outs) continue;
            for (let i = 0; i < outs.length; i++) {
              const next = outs[i];
              if (!next || next._isBus) continue;
              next._refCount = (next._refCount || 1) - 1;
              if (next._refCount <= 0) stack.push(next);
            }
          }
        };
        const wrapNodeConnect = (node) => {
          const origConnect = node.connect.bind(node);
          node.connect = (dest, ...rest) => {
            if (dest && typeof dest.disconnect === 'function' && !dest._isBus && dest !== this.ctx.destination) {
              if (!node._downstream) node._downstream = [];
              if (!node._downstream.includes(dest)) {
                node._downstream.push(dest);
                dest._refCount = (dest._refCount || 0) + 1;
              }
            }
            return origConnect(dest, ...rest);
          };
          return node;
        };
        ['createGain', 'createBiquadFilter'].forEach((fn) => {
          const orig = this.ctx[fn].bind(this.ctx);
          this.ctx[fn] = (...args) => wrapNodeConnect(orig(...args));
        });
        ['createOscillator', 'createBufferSource'].forEach((fn) => {
          const orig = this.ctx[fn].bind(this.ctx);
          this.ctx[fn] = (...args) => {
            const node = wrapNodeConnect(orig(...args));
            node.addEventListener('ended', () => releaseSubgraph(node), { once: true });
            return node;
          };
        });
        this.initialized = true;
      }
    } catch (e) {
      console.warn("Web Audio API not supported", e);
    }
  }
  unlockAudio(evt = null) {
    if (typeof navigator !== 'undefined' && 'audioSession' in navigator) {
      try { navigator.audioSession.type = 'playback'; } catch {}
    }
    if (!this.ctx) {
      this.init();
    }
    if (this.ctx) {
      if (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted') {
        this.ctx.resume().then(() => {
          if (this.ctx?.state === 'running') this._audioUnlocked = true;
        }).catch(() => {});
      } else if (this.ctx.state === 'running') {
        this._audioUnlocked = true;
      }
      if (!this._audioUnlocked) {
        try {
          const buffer = this.ctx.createBuffer(1, 1, 22050);
          const source = this.ctx.createBufferSource();
          source.buffer = buffer;
          source.connect(this.ctx.destination);
          source.start(0);
          this._audioUnlocked = this.ctx.state === 'running';
        } catch {}
      }
    }
    const isBgmToggleClick = !!evt?.target?.closest?.('#btn-bgm-toggle');
    if (!this._initialBgmAutoTried && !isBgmToggleClick && !this.muted && this.bgmVolume > 0 && !this.bgmPlaying) {
      this._initialBgmAutoTried = true;
      let bgmSaved = null;
      try { bgmSaved = localStorage.getItem('3d2048_bgm'); } catch {}
      if (bgmSaved === 'true' || bgmSaved === null) {
        this.startBGM();
      }
    }
  }

  ensureContext() {
    this.init();
    if (this.ctx && (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted')) {
      this.ctx.resume().catch(() => {});
    }
  }

  suspend() {
    if (this.bgmTimer) { clearTimeout(this.bgmTimer); this.bgmTimer = null; }
    if (this.bgmMelodyTimer) { clearTimeout(this.bgmMelodyTimer); this.bgmMelodyTimer = null; }
    if (this.ctx && this.ctx.state === 'running') {
      try { this.ctx.suspend(); } catch (e) {}
    }
  }

  resume() {
    if (this.ctx && (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted')) {
      try {
        this.ctx.resume().then(() => {
          if (this.bgmPlaying && !this.bgmTimer && !(typeof document !== 'undefined' && document.hidden)) {
            this.playNextChillChord();
          }
        }).catch(() => {});
      } catch (e) {}
    } else if (this.bgmPlaying && !this.bgmTimer && this.ctx?.state === 'running' && !(typeof document !== 'undefined' && document.hidden)) {
      this.playNextChillChord();
    }
  }

  getSfxDestination() {
    return this.sfxGain || this.compressor || (this.ctx ? this.ctx.destination : null);
  }

  setSfxVolume(vol) {
    let norm = typeof vol === 'number' ? vol : 0.85;
    if (norm > 1) norm = norm / 100;
    this.sfxVolume = Math.max(0, Math.min(1, Number(norm) || 0));
    try {
      localStorage.setItem('3d2048_sfx_vol', String(this.sfxVolume));
      localStorage.setItem('3d2048_sfx_volume', String(this.sfxVolume));
    } catch {}
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(this.muted ? 0 : this.sfxVolume, this.ctx.currentTime, 0.02);
    }
  }

  setSFXVolume(vol) {
    this.setSfxVolume(vol);
  }

  setBgmVolume(vol) {
    let norm = typeof vol === 'number' ? vol : 0.6;
    if (norm > 1) norm = norm / 100;
    this.bgmVolume = Math.max(0, Math.min(1, Number(norm) || 0));
    try {
      localStorage.setItem('3d2048_bgm_vol', String(this.bgmVolume));
      localStorage.setItem('3d2048_bgm_volume', String(this.bgmVolume));
    } catch {}
    if (this.bgmMasterGain && this.ctx && this.bgmPlaying) {
      this.bgmMasterGain.gain.setTargetAtTime(0.045 * this.bgmVolume, this.ctx.currentTime, 0.05);
    }
    if (this.bgmBassGain && this.ctx && this.bgmPlaying) {
      this.bgmBassGain.gain.setTargetAtTime(0.08 * this.bgmVolume, this.ctx.currentTime, 0.05);
    }
    if (this.bgmNoiseGain && this.ctx && this.bgmPlaying) {
      this.bgmNoiseGain.gain.setTargetAtTime(0.006 * this.bgmVolume, this.ctx.currentTime, 0.05);
    }
  }

  setBGMVolume(vol) {
    this.setBgmVolume(vol);
  }

  toggleMute() {
    this.muted = !this.muted;
    try {
      localStorage.setItem('3d2048_sfx_muted', this.muted ? 'true' : 'false');
    } catch {}
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(this.muted ? 0 : this.sfxVolume, this.ctx.currentTime, 0.02);
    }
    if (this.muted && this.bgmPlaying) {
      this.stopBGM();
    }
    return this.muted;
  }

  // Helper tạo độ biến thiên cao độ tự nhiên (±3%)
  jitterFreq(baseFreq, spread = 0.03) {
    return baseFreq * (1 + (Math.random() * 2 - 1) * spread);
  }

  triggerHaptic(type = 'slide') {
    // 1. Mobile Phone / Tablet vibration (only after user activation to avoid Chrome Intervention error)
    if ('vibrate' in navigator && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) {
      try {
        if (type === 'click') {
          navigator.vibrate(6);
        } else if (type === 'combo') {
          navigator.vibrate([18, 20, 25]);
        } else if (type === 'slide') {
          navigator.vibrate(12);
        } else if (type === 'drop') {
          navigator.vibrate(10);
        } else if (type === 'merge_small') {
          navigator.vibrate([16, 14, 18]);
        } else if (type === 'merge_big') {
          navigator.vibrate([35, 25, 45, 25, 60]);
        } else if (type === 'win') {
          navigator.vibrate([50, 40, 80, 40, 140]);
        } else if (type === 'bomb') {
          navigator.vibrate([22, 18, 30]);
        }
      } catch {}
    }

    // 2. Gamepad DualSense / Xbox Controller vibration
    if ('getGamepads' in navigator) {
      try {
        const gamepads = navigator.getGamepads();
        for (const gp of gamepads) {
          if (gp && gp.vibrationActuator && gp.vibrationActuator.playEffect) {
            let duration = 120, weak = 0.25, strong = 0.15;
            if (type === 'click') {
              duration = 35; weak = 0.1; strong = 0.05;
            } else if (type === 'combo') {
              duration = 180; weak = 0.45; strong = 0.35;
            } else if (type === 'merge_small') {
              duration = 160; weak = 0.5; strong = 0.3;
            } else if (type === 'merge_big') {
              duration = 300; weak = 0.8; strong = 0.9;
            } else if (type === 'bomb') {
              duration = 450; weak = 1.0; strong = 1.0;
            } else if (type === 'win') {
              duration = 600; weak = 0.7; strong = 0.5;
            }
            gp.vibrationActuator.playEffect('dual-rumble', {
              startDelay: 0,
              duration,
              weakMagnitude: weak,
              strongMagnitude: strong
            }).catch(() => {});
          }
        }
      } catch {}
    }
  }

  // Procedural Chill / Lo-Fi Generative Soundscape Engine (Zero byte asset overhead)
  createVinylNoiseBuffer(...args) { return createVinylNoiseBuffer.call(this, ...args); }
  startVinylNoise(...args) { return startVinylNoise.call(this, ...args); }
  stopVinylNoise(...args) { return stopVinylNoise.call(this, ...args); }
  getBGMTrack(...args) { return getBGMTrack.call(this, ...args); }
  setBGMTrack(...args) { return setBGMTrack.call(this, ...args); }
  startBGM(...args) { return startBGM.call(this, ...args); }
  playNextChillChord(...args) { return playNextChillChord.call(this, ...args); }
  _flushBgmNodeCleanup(...args) { return _flushBgmNodeCleanup.call(this, ...args); }
  stopBGM(...args) { return stopBGM.call(this, ...args); }
  toggleBGM(...args) { return toggleBGM.call(this, ...args); }

  playGameStartEntrance() {
    this.triggerHaptic('slide');
    if (this.muted) return;
    this.ensureContext();
    if (!this.ctx) return;

    const t = this.ctx.currentTime;

    // 1. Sub-bass cinematic riser & impact
    const subOsc = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(65, t);
    subOsc.frequency.exponentialRampToValueAtTime(140, t + 0.32);
    subOsc.frequency.exponentialRampToValueAtTime(48, t + 0.75);

    subGain.gain.setValueAtTime(0.001, t);
    subGain.gain.linearRampToValueAtTime(0.25, t + 0.28);
    subGain.gain.exponentialRampToValueAtTime(0.001, t + 0.8);

    subOsc.connect(subGain);
    subGain.connect(this.getSfxDestination());
    subOsc.start(t);
    subOsc.stop(t + 0.85);

    // 2. Cyber Crystal Chime Chord (C Major 9 arpeggio: C5, E5, G5, B5, D6)
    const freqs = [523.25, 659.25, 783.99, 987.77, 1174.66];
    freqs.forEach((freq, idx) => {
      const startTime = t + 0.08 + (idx * 0.065);
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, startTime);

      gain.gain.setValueAtTime(0.001, startTime);
      gain.gain.linearRampToValueAtTime(0.12, startTime + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.65);

      osc.connect(gain);
      gain.connect(this.getSfxDestination());
      osc.start(startTime);
      osc.stop(startTime + 0.7);
    });
  }

  playClick() {
    if (this.muted) return;
    this.ensureContext();
    if (!this.ctx) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    const baseFreq = this.jitterFreq(600, 0.03);
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq, t);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.5, t + 0.04);

    gain.gain.setValueAtTime(0.08, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.045);

    osc.connect(gain);
    gain.connect(this.getSfxDestination());

    osc.start(t);
    osc.stop(t + 0.05);
  }

  setSFXProfile(profile) {
    const valid = ['water', 'wood', 'mech', 'crystal'];
    this.sfxProfile = valid.includes(profile) ? profile : 'water';
    try {
      localStorage.setItem('3d2048_sfx_profile', this.sfxProfile);
    } catch {}
    return this.sfxProfile;
  }

  // Master SFX Routing Helper with optional ambient spatial reverb
  _routeSFX(node, reverbSend = 0) {
    if (!this.ctx || !node) return;
    const dest = this.getSfxDestination();
    try {
      if (dest) node.connect(dest);
      if (reverbSend > 0 && this.reverbDelayL) {
        const sendGain = this.ctx.createGain();
        sendGain.gain.setValueAtTime(reverbSend, this.ctx.currentTime);
        node.connect(sendGain);
        sendGain.connect(this.reverbDelayL);
        sendGain.connect(this.reverbDelayR);
      }
    } catch {}
  }

  // Soft Organic Acoustic Mallet Tap: warm bandpassed micro-impulse (zero static hiss)
  _playAcousticTap(...args) { return _playAcousticTap.call(this, ...args); }
  _synthVelvetSlide(...args) { return _synthVelvetSlide.call(this, ...args); }
  _synthWaterMerge(...args) { return _synthWaterMerge.call(this, ...args); }
  _synthWaterPop(...args) { return _synthWaterPop.call(this, ...args); }
  _synthWaterDrop(...args) { return _synthWaterDrop.call(this, ...args); }
  _synthWoodMerge(...args) { return _synthWoodMerge.call(this, ...args); }
  _synthWoodPop(...args) { return _synthWoodPop.call(this, ...args); }
  _synthWoodDrop(...args) { return _synthWoodDrop.call(this, ...args); }
  _synthMechMerge(...args) { return _synthMechMerge.call(this, ...args); }
  _synthMechPop(...args) { return _synthMechPop.call(this, ...args); }
  _synthCrystalMerge(...args) { return _synthCrystalMerge.call(this, ...args); }
  _synthCrystalPop(...args) { return _synthCrystalPop.call(this, ...args); }

  playSlide() {
    this.triggerHaptic('slide');
    if (this.muted) return;
    this.ensureContext();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this._synthVelvetSlide(t);
  }

  playLayerMove(direction = 'up') {
    this.triggerHaptic('slide');
    if (this.muted) return;
    this.ensureContext();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this._synthVelvetSlide(t);

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    if (direction === 'up') {
      osc.frequency.setValueAtTime(260, t);
      osc.frequency.exponentialRampToValueAtTime(440, t + 0.09);
    } else {
      osc.frequency.setValueAtTime(440, t);
      osc.frequency.exponentialRampToValueAtTime(260, t + 0.09);
    }
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.08, t + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.10);
    osc.connect(gain);
    this._routeSFX(gain, 0.06);
    osc.start(t);
    osc.stop(t + 0.11);
  }

  _playProfileSfx(hapticKey, dispatchMap, ...args) {
    this.triggerHaptic(hapticKey);
    if (this.muted) return;
    this.ensureContext();
    if (!this.ctx) return;
    const fn = dispatchMap[this.sfxProfile] || dispatchMap.water;
    fn.call(this, this.ctx.currentTime, ...args);
  }

  playPop() {
    this._playProfileSfx('merge_small', {
      wood: this._synthWoodPop,
      mech: this._synthMechPop,
      crystal: this._synthCrystalPop,
      water: this._synthWaterPop
    });
  }

  playTileDrop() {
    this._playProfileSfx('drop', {
      wood: this._synthWoodDrop,
      mech: this._synthMechPop,
      crystal: this._synthCrystalPop,
      water: this._synthWaterDrop
    });
  }

  playMerge(value = 4, combo = 0) {
    this._playProfileSfx(value >= 512 ? 'merge_big' : 'merge_small', {
      wood: this._synthWoodMerge,
      mech: this._synthMechMerge,
      crystal: this._synthCrystalMerge,
      water: this._synthWaterMerge
    }, value, combo);
  }
  _readySfx() {
    if (this.muted) return null;
    this.ensureContext();
    return this.ctx ? this.ctx.currentTime : null;
  }

  _tone(startTime, { type = 'sine', freq, freqEnd, freqDur, gain = 0.12, attack = 0, dur = 0.2, stopPad = 0, endGain = 0.001 }) {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    if (freqEnd !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(freqEnd, startTime + (freqDur ?? dur));
    }
    if (attack > 0) {
      g.gain.setValueAtTime(0.001, startTime);
      g.gain.linearRampToValueAtTime(gain, startTime + attack);
    } else {
      g.gain.setValueAtTime(gain, startTime);
    }
    g.gain.exponentialRampToValueAtTime(endGain, startTime + dur);
    osc.connect(g);
    g.connect(this.getSfxDestination());
    osc.start(startTime);
    osc.stop(startTime + dur + stopPad);
  }

  playBombTick() {
    const t = this._readySfx();
    if (t === null) return;
    this._tone(t, { type: 'square', freq: 800, freqEnd: 400, freqDur: 0.05, gain: 0.08, dur: 0.06 });
  }

  playBombDefused() {
    const t = this._readySfx();
    if (t === null) return;
    [587.33, 880.00, 1174.66].forEach((freq, i) => {
      this._tone(t + i * 0.06, { type: 'sine', freq, gain: 0.12, dur: 0.25 });
    });
  }

  playBombExplode() {
    this.triggerHaptic('bomb');
    const t = this._readySfx();
    if (t === null) return;
    this._tone(t, { type: 'sine', freq: 115, freqEnd: 32, freqDur: 0.14, gain: 0.32, dur: 0.16 });
  }

  playTimeBonus() {
    const t = this._readySfx();
    if (t === null) return;
    this._tone(t, { type: 'sine', freq: 440, freqEnd: 880, freqDur: 0.12, gain: 0.1, dur: 0.15 });
  }

  playWin() {
    this.triggerHaptic('win');
    const t = this._readySfx();
    if (t === null) return;
    [523.25, 659.25, 783.99, 1046.50].forEach((freq, i) => {
      this._tone(t + i * 0.1, { type: 'triangle', freq, gain: 0.15, dur: 0.4 });
    });
  }

  playGameOver() {
    const t = this._readySfx();
    if (t === null) return;
    [392.00, 349.23, 311.13, 261.63].forEach((freq, i) => {
      this._tone(t + i * 0.12, { type: 'sawtooth', freq, gain: 0.08, dur: 0.35 });
    });
  }

  playSpellHint() {
    const t = this._readySfx();
    if (t === null) return;
    [587.33, 880.00, 1174.66].forEach((freq, i) => {
      this._tone(t + i * 0.06, { type: 'sine', freq, gain: 0.09, dur: 0.22, stopPad: 0.03 });
    });
  }

  playSpellUndo() {
    const t = this._readySfx();
    if (t === null) return;
    this._tone(t, { type: 'triangle', freq: 580, freqEnd: 220, freqDur: 0.16, gain: 0.12, dur: 0.18 });
  }

  playSpellSwap() {
    const t = this._readySfx();
    if (t === null) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.exponentialRampToValueAtTime(880, t + 0.08);
    osc.frequency.exponentialRampToValueAtTime(440, t + 0.2);
    gain.gain.setValueAtTime(0.14, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    osc.connect(gain);
    gain.connect(this.getSfxDestination());
    osc.start(t);
    osc.stop(t + 0.22);
  }

  playSpellRecharge() {
    const t = this._readySfx();
    if (t === null) return;
    [523.25, 659.25, 783.99, 1046.50].forEach((freq, i) => {
      this._tone(t + i * 0.05, { type: 'triangle', freq, gain: 0.1, dur: 0.35, stopPad: 0.03 });
    });
  }

  playMilestoneUnlock(value = 64) {
    this.triggerHaptic(value >= 256 ? 'win' : 'merge_big');
    const t = this._readySfx();
    if (t === null) return;
    const baseFreq = value >= 1024 ? 659.25 : (value >= 256 ? 523.25 : 392.00);
    [1.0, 1.25, 1.5, 1.875, 2.0].forEach((ratio, i) => {
      const nt = t + i * 0.07;
      const f = baseFreq * ratio;
      this._tone(nt, { type: 'triangle', freq: f, gain: 0.14, dur: 0.45, stopPad: 0.03 });
      this._tone(nt, { type: 'sine', freq: f * 2, gain: 0.14, dur: 0.45, stopPad: 0.03 });
    });
  }

  playBossHit() {
    const t = this._readySfx();
    if (t === null) return;
    this._tone(t, { type: 'sine', freq: 523.25, gain: 0.18, dur: 0.28 });
    this._tone(t, { type: 'triangle', freq: 130.81, gain: 0.18, dur: 0.28 });
  }

  playPhaseTransition() {
    const t = this._readySfx();
    if (t === null) return;
    [349.23, 440.00, 523.25, 659.25, 783.99].forEach((freq, i) => {
      this._tone(t + i * 0.05, { type: 'sine', freq, gain: 0.08, attack: 0.12, dur: 1.2, stopPad: 0.05, endGain: 0.0001 });
    });
  }

  // =========================================================================
  // 1. UEFA Champions League C1 Style Fanfare (7/7 Quests Master Glory)
  // =========================================================================
  playChampionsLeagueFanfare(...args) { return playChampionsLeagueFanfare.call(this, ...args); }
  playFireworkBurst(...args) { return playFireworkBurst.call(this, ...args); }
  playBossExecutionFanfare(...args) { return playBossExecutionFanfare.call(this, ...args); }
  playWarningChime(...args) { return playWarningChime.call(this, ...args); }
  playBossDefeatedFanfare(...args) { return playBossDefeatedFanfare.call(this, ...args); }

  playFeverActivate() {
    this.triggerHaptic('combo');
    const t = this._readySfx();
    if (t === null) return;
    const notes = [523.25, 659.25, 783.99, 1046.50];
    notes.forEach((freq, i) => {
      this._tone(t + i * 0.045, { type: i === notes.length - 1 ? 'triangle' : 'sine', freq, gain: 0.09, attack: 0.01, dur: 0.24, stopPad: 0.02, endGain: 0.0001 });
    });
  }

  playHeartbeatPulse(critical = false) {
    const t = this._readySfx();
    if (t === null) return;
    const peak = critical ? 0.13 : 0.085;
    [0, 0.16].forEach((offset, idx) => {
      this._tone(t + offset, { type: 'sine', freq: idx === 0 ? 58 : 50, freqEnd: 32, freqDur: 0.11, gain: idx === 0 ? peak : peak * 0.78, attack: 0.014, dur: 0.13, stopPad: 0.01, endGain: 0.0001 });
    });
  }
}

export const soundManager = new SoundManager();

// Standard iOS Safari Audio Unlock & Tab-Restore Handlers
if (typeof window !== 'undefined') {
  const unlockEvents = ['touchend', 'pointerup', 'click', 'keydown'];
  const onUserGesture = (evt) => {
    soundManager.unlockAudio(evt);
    if (soundManager._audioUnlocked && soundManager._initialBgmAutoTried) {
      unlockEvents.forEach((e) => window.removeEventListener(e, onUserGesture));
    }
  };
  unlockEvents.forEach((evt) => {
    window.addEventListener(evt, onUserGesture, { passive: true });
  });

  // Re-arm when tab is resumed
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      if (soundManager.ctx && (soundManager.ctx.state === 'suspended' || soundManager.ctx.state === 'interrupted')) {
        soundManager.ctx.resume().catch(() => {});
      }
    }
  });
  window.addEventListener('pageshow', () => {
    if (soundManager.ctx && (soundManager.ctx.state === 'suspended' || soundManager.ctx.state === 'interrupted')) {
      soundManager.ctx.resume().catch(() => {});
    }
  });
}
