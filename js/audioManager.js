(function (global) {
  'use strict';

  const WR = (global.WR = global.WR || {});

  class AudioManager {
    constructor(saveManager) {
      this.saveManager = saveManager || null;
      const settings = this.saveManager ? this.saveManager.getSettings() : {};
      this.volume = typeof settings.masterVolume === 'number' ? settings.masterVolume : 0.7;
      this.muted = Boolean(settings.muted);
      this.ctx = null;
      this.masterGain = null;
      this.ambienceGain = null;
      this.ambienceRunning = false;
      this.ambienceTimer = null;
      this.currentBiome = 'forest';
      this.footstepCooldown = 0;
    }

    ensureContext() {
      if (typeof window === 'undefined') return null;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!this.ctx) {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : this.volume;
        this.masterGain.connect(this.ctx.destination);

        this.ambienceGain = this.ctx.createGain();
        this.ambienceGain.gain.value = 0.14;
        this.ambienceGain.connect(this.masterGain);
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    setVolume(val) {
      this.volume = WR.utils.clamp(val, 0, 1);
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.04);
      }
      if (this.saveManager) {
        this.saveManager.updateSettings({ masterVolume: this.volume });
      }
    }

    setMuted(muted) {
      this.muted = Boolean(muted);
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.04);
      }
      if (this.saveManager) {
        this.saveManager.updateSettings({ muted: this.muted });
      }
    }

    toggleMute() {
      this.setMuted(!this.muted);
      return this.muted;
    }

    startAmbience(biome = 'forest') {
      this.currentBiome = biome;
      const ctx = this.ensureContext();
      if (!ctx || this.ambienceRunning) return;
      this.ambienceRunning = true;

      // Gentle filtered wind / water bed
      const bufferSize = ctx.sampleRate * 2;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + 0.03 * white) / 1.03;
        lastOut = data[i];
      }

      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = biome === 'river' ? 520 : biome === 'mountain' ? 360 : 420;
      filter.Q.value = 0.9;

      const windGain = ctx.createGain();
      windGain.gain.value = 0.22;

      noise.connect(filter);
      filter.connect(windGain);
      windGain.connect(this.ambienceGain);
      noise.start();
      this._ambienceSource = noise;
      this._ambienceFilter = filter;

      // Periodic bird chirps & ambient calls
      const scheduleBird = () => {
        if (!this.ambienceRunning) return;
        if (!this.muted && this.ctx && this.ctx.state === 'running') {
          this.playBirdChirp(this.currentBiome);
        }
        this.ambienceTimer = setTimeout(scheduleBird, 2600 + Math.random() * 3800);
      };
      this.ambienceTimer = setTimeout(scheduleBird, 1400);
    }

    setBiome(biome) {
      this.currentBiome = biome;
      if (this._ambienceFilter && this.ctx) {
        const freq = biome === 'river' ? 560 : biome === 'mountain' ? 340 : biome === 'marsh' ? 460 : 420;
        this._ambienceFilter.frequency.setTargetAtTime(freq, this.ctx.currentTime, 0.3);
      }
    }

    stopAmbience() {
      this.ambienceRunning = false;
      if (this.ambienceTimer) {
        clearTimeout(this.ambienceTimer);
        this.ambienceTimer = null;
      }
      if (this._ambienceSource) {
        try {
          this._ambienceSource.stop();
        } catch (_e) {}
        this._ambienceSource = null;
      }
    }

    playTone({ freq = 440, endFreq = null, type = 'sine', duration = 0.15, gain = 0.2, delay = 0 } = {}) {
      const ctx = this.ensureContext();
      if (!ctx || this.muted) return;
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
      }
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(gain, now + Math.min(0.02, duration * 0.25));
      g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    playNoiseBurst({ duration = 0.08, freq = 900, gain = 0.12, q = 1.4 } = {}) {
      const ctx = this.ensureContext();
      if (!ctx || this.muted) return;
      const len = Math.max(1, Math.floor(ctx.sampleRate * duration));
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      }
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = freq;
      filter.Q.value = q;
      const g = ctx.createGain();
      g.gain.value = gain;
      src.connect(filter);
      filter.connect(g);
      g.connect(this.masterGain);
      src.start();
    }

    playBirdChirp(biome) {
      const base = biome === 'marsh' ? 1450 : biome === 'mountain' ? 1200 : 1750;
      const f1 = base + Math.random() * 450;
      this.playTone({ freq: f1, endFreq: f1 * 1.28, type: 'sine', duration: 0.08, gain: 0.045 });
      this.playTone({ freq: f1 * 1.15, endFreq: f1 * 0.92, type: 'sine', duration: 0.09, gain: 0.04, delay: 0.11 });
    }

    playClick() {
      this.playTone({ freq: 520, endFreq: 740, type: 'triangle', duration: 0.06, gain: 0.11 });
    }

    playFootstep(terrainType, dt) {
      this.footstepCooldown -= dt;
      if (this.footstepCooldown > 0) return;
      if (terrainType === WR.TERRAIN.MUD) {
        this.footstepCooldown = 0.38;
        this.playNoiseBurst({ duration: 0.09, freq: 340, gain: 0.12, q: 2.2 });
        this.playTone({ freq: 140, endFreq: 90, type: 'sine', duration: 0.07, gain: 0.07 });
      } else if (terrainType === WR.TERRAIN.SHALLOW_WATER) {
        this.footstepCooldown = 0.3;
        this.playNoiseBurst({ duration: 0.11, freq: 1400, gain: 0.12, q: 0.9 });
      } else if (terrainType === WR.TERRAIN.SAFE_BRIDGE) {
        this.footstepCooldown = 0.25;
        this.playTone({ freq: 155, endFreq: 95, type: 'triangle', duration: 0.06, gain: 0.1 });
      } else if (terrainType === WR.TERRAIN.ROCKY_GROUND || terrainType === WR.TERRAIN.CLIMB_ZONE) {
        this.footstepCooldown = 0.31;
        this.playNoiseBurst({ duration: 0.05, freq: 1850, gain: 0.09, q: 1.8 });
      } else {
        this.footstepCooldown = 0.26;
        this.playNoiseBurst({ duration: 0.045, freq: 820, gain: 0.06, q: 1.5 });
      }
    }

    playJump() {
      this.playTone({ freq: 240, endFreq: 540, type: 'sine', duration: 0.16, gain: 0.14 });
    }

    playSwitch() {
      this.playTone({ freq: 310, endFreq: 480, type: 'triangle', duration: 0.09, gain: 0.18 });
      this.playTone({ freq: 480, endFreq: 660, type: 'sine', duration: 0.14, gain: 0.15, delay: 0.07 });
    }

    playBridgeMove() {
      this.playNoiseBurst({ duration: 0.22, freq: 260, gain: 0.12, q: 2.5 });
      this.playTone({ freq: 140, endFreq: 190, type: 'sawtooth', duration: 0.2, gain: 0.06 });
    }

    playRescueStart() {
      this.playTone({ freq: 392, endFreq: 523.25, type: 'sine', duration: 0.18, gain: 0.15 });
    }

    playRescueSuccess() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, idx) => {
        this.playTone({ freq: n, type: 'triangle', duration: 0.22, gain: 0.15, delay: idx * 0.08 });
      });
    }

    playWarning() {
      this.playTone({ freq: 280, endFreq: 190, type: 'sawtooth', duration: 0.16, gain: 0.12 });
    }

    playHurt() {
      this.playTone({ freq: 185, endFreq: 75, type: 'sawtooth', duration: 0.24, gain: 0.2 });
      this.playNoiseBurst({ duration: 0.14, freq: 420, gain: 0.16, q: 1.0 });
    }

    playLevelComplete() {
      const notes = [392.0, 493.88, 587.33, 783.99, 987.77];
      notes.forEach((n, idx) => {
        this.playTone({ freq: n, type: 'triangle', duration: 0.28, gain: 0.16, delay: idx * 0.1 });
      });
    }

    playVictory() {
      const chord = [261.63, 329.63, 392.0, 523.25, 659.25, 783.99];
      chord.forEach((n, idx) => {
        this.playTone({ freq: n, type: 'sine', duration: 0.7, gain: 0.13, delay: idx * 0.11 });
      });
    }
  }

  WR.AudioManager = AudioManager;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = AudioManager;
  }
})(typeof window !== 'undefined' ? window : globalThis);
