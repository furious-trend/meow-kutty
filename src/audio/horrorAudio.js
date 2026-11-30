// Procedural Web Audio API horror sound synthesizer (no external audio assets required).

class HorrorAudio {
  constructor() {
    this.ctx = null;
  }

  ensure() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  playTone(freq, duration, type = 'sine', gainVal = 0.12, slideTo = null) {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  playFootstep(loud = false) {
    this.playTone(loud ? 95 : 70, 0.08, 'triangle', loud ? 0.14 : 0.06, 35);
  }

  playHeartbeat() {
    this.playTone(58, 0.14, 'sine', 0.22, 32);
    setTimeout(() => this.playTone(50, 0.16, 'sine', 0.15, 28), 140);
  }

  playPickup() {
    this.playTone(440, 0.1, 'triangle', 0.12, 660);
  }

  playUnlock() {
    this.playTone(220, 0.14, 'square', 0.12, 330);
    setTimeout(() => this.playTone(330, 0.18, 'triangle', 0.14, 520), 100);
  }

  playJumpscare() {
    this.playTone(180, 0.55, 'sawtooth', 0.28, 75);
    this.playTone(540, 0.5, 'square', 0.2, 210);
  }

  playEscape() {
    this.playTone(330, 0.2, 'triangle', 0.15, 440);
    setTimeout(() => this.playTone(440, 0.25, 'triangle', 0.15, 660), 160);
    setTimeout(() => this.playTone(660, 0.4, 'triangle', 0.18, 880), 340);
  }
}

export const horrorAudio = new HorrorAudio();
