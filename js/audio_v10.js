(function (global) {
  'use strict';

  const SectOA = global.SectOA = global.SectOA || {};

  // Guofeng Pentatonic WebAudio Synthesizer (zero external audio files, offline safe)
  const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.00, 1046.50]; // C5 D5 E5 G5 A5 C6

  const AudioV10 = {
    enabled: false,
    ctx: null,

    ensureCtx() {
      if (!this.enabled) return null;
      const AC = global.AudioContext || global.webkitAudioContext;
      if (!AC) return null;
      if (!this.ctx) {
        try {
          this.ctx = new AC();
        } catch (e) {
          return null;
        }
      }
      if (this.ctx && this.ctx.state === 'suspended' && typeof this.ctx.resume === 'function') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    },

    setEnabled(on) {
      this.enabled = !!on;
      if (this.enabled) this.ensureCtx();
    },

    playTone(freq, dur, type, vol, delaySec) {
      const ctx = this.ensureCtx();
      if (!ctx) return;
      try {
        const now = ctx.currentTime + (delaySec || 0);
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type || 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(Math.max(0.005, vol || 0.045), now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + (dur || 0.25));
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + (dur || 0.25) + 0.02);
      } catch (e) {}
    },

    playPluck(noteIdx) {
      const f = PENTATONIC[Math.abs(noteIdx || 0) % PENTATONIC.length];
      this.playTone(f, 0.22, 'triangle', 0.04, 0);
      this.playTone(f * 2, 0.14, 'sine', 0.015, 0.01);
    },

    playSword() {
      const ctx = this.ensureCtx();
      if (!ctx) return;
      try {
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(1480, now);
        osc.frequency.exponentialRampToValueAtTime(420, now + 0.26);
        gain.gain.setValueAtTime(0.05, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.30);
      } catch (e) {}
    },

    playThunder() {
      this.playTone(135, 0.42, 'sawtooth', 0.06, 0);
      this.playTone(88, 0.55, 'triangle', 0.07, 0.06);
      this.playTone(980, 0.12, 'square', 0.03, 0.02);
    },

    playAlchemy() {
      this.playTone(587.33, 0.25, 'sine', 0.04, 0);
      this.playTone(783.99, 0.28, 'sine', 0.04, 0.09);
      this.playTone(1046.5, 0.42, 'triangle', 0.05, 0.18);
    },

    playGong() {
      this.playTone(220, 0.75, 'triangle', 0.065, 0);
      this.playTone(330, 0.55, 'sine', 0.035, 0.02);
    },

    playAchieve() {
      [0, 2, 4, 5].forEach((n, i) => this.playTone(PENTATONIC[n], 0.34, 'triangle', 0.045, i * 0.08));
    },

    playUlt(ultKey) {
      if (ultKey === 'wanjian') this.playSword();
      else if (ultKey === 'leiyu' || ultKey === 'huanggu') this.playThunder();
      else if (ultKey === 'qinglian') this.playAlchemy();
      else this.playGong();
    }
  };

  SectOA.AudioV10 = AudioV10;
})(typeof window !== 'undefined' ? window : globalThis);
