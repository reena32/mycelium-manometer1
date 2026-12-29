window.MM = window.MM || {};

(function () {
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.ambienceGain = null;
      this.ambienceStarted = false;
    }

    unlock() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        try {
          this.ctx = new AudioCtx();
        } catch (e) {
          this.ctx = null;
          return;
        }
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(function () {});
      }
      if (!this.ambienceStarted) {
        this._startCaveAmbience();
      }
    }

    _startCaveAmbience() {
      if (!this.ctx || this.ambienceStarted) return;
      this.ambienceStarted = true;
      try {
        const osc1 = this.ctx.createOscillator();
        const osc2 = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();

        osc1.type = 'sine';
        osc1.frequency.value = 55; // Deep subterranean hum
        osc2.type = 'triangle';
        osc2.frequency.value = 82.5; // Fifth harmonic

        filter.type = 'lowpass';
        filter.frequency.value = 180;

        gain.gain.value = this.muted ? 0 : 0.028;

        osc1.connect(filter);
        osc2.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);

        osc1.start();
        osc2.start();
        this.ambienceGain = gain;
      } catch (e) {
        this.ambienceStarted = false;
      }
    }

    toggleMute() {
      this.muted = !this.muted;
      if (this.ambienceGain && this.ctx) {
        this.ambienceGain.gain.setTargetAtTime(this.muted ? 0 : 0.028, this.ctx.currentTime, 0.08);
      }
      return this.muted;
    }

    _tone(freq, endFreq, duration, type, volume) {
      if (this.muted || !this.ctx) return;
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(function () {});
      }
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq && endFreq !== freq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume || 0.08, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    play(eventName) {
      switch (eventName) {
        case 'click':
          this._tone(440, 560, 0.06, 'sine', 0.045);
          break;
        case 'grow':
          this._tone(220, 390, 0.14, 'triangle', 0.07);
          break;
        case 'tap':
          this._tone(360, 620, 0.22, 'sine', 0.09);
          break;
        case 'success':
        case 'spore':
          this._tone(480, 780, 0.25, 'sine', 0.09);
          setTimeout(() => this._tone(720, 1020, 0.26, 'triangle', 0.07), 90);
          break;
        case 'pump':
          this._tone(160, 260, 0.2, 'sawtooth', 0.05);
          break;
        case 'valve':
        case 'vent':
          this._tone(520, 180, 0.24, 'triangle', 0.06);
          break;
        case 'warning':
          this._tone(320, 240, 0.18, 'square', 0.045);
          break;
        case 'rupture':
          this._tone(130, 52, 0.34, 'sawtooth', 0.11);
          break;
        case 'deny':
          this._tone(170, 140, 0.09, 'square', 0.035);
          break;
        case 'gameover':
          this._tone(220, 70, 0.65, 'sawtooth', 0.09);
          break;
      }
    }
  }

  MM.SoundEngine = SoundEngine;
})();
