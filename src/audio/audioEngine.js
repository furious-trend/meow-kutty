// Spatial 3D Web Audio Engine + Dynamic Music Layers (pure procedural synthesis, zero external files).

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.unlocked = false;
    this.volume = 0.8;
    this.ambientTimer = 0;
    this.pianoTimer = 0;
    this.heartTimer = 0;
    this.onSubtitle = null;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;
      this.masterGain.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.35;
      this.musicGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.85;
      this.sfxGain.connect(this.masterGain);

      // Pre-build reusable 1.5s white noise buffer for organic footsteps, thunder & whispers
      const len = Math.floor(this.ctx.sampleRate * 1.5);
      this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.unlocked = true;
    return true;
  }

  setVolume(val) {
    this.volume = Math.max(0, Math.min(1, val));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.05);
    }
  }

  updateListener(x, y, z, yaw) {
    if (!this.ctx || !this.unlocked) return;
    const L = this.ctx.listener;
    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);
    if (L.positionX) {
      L.positionX.value = x;
      L.positionY.value = y;
      L.positionZ.value = z;
      L.forwardX.value = fx;
      L.forwardY.value = 0;
      L.forwardZ.value = fz;
      L.upX.value = 0;
      L.upY.value = 1;
      L.upZ.value = 0;
    } else if (L.setPosition) {
      L.setPosition(x, y, z);
      L.setOrientation(fx, 0, fz, 0, 1, 0);
    }
  }

  createSpatialNode(x, y, z, maxDist = 22) {
    const panner = this.ctx.createPanner();
    panner.panningModel = 'HRTF';
    panner.distanceModel = 'inverse';
    panner.refDistance = 1.5;
    panner.maxDistance = maxDist;
    panner.rolloffFactor = 1.4;
    if (panner.positionX) {
      panner.positionX.value = x;
      panner.positionY.value = y;
      panner.positionZ.value = z;
    } else if (panner.setPosition) {
      panner.setPosition(x, y, z);
    }
    panner.connect(this.sfxGain);
    return panner;
  }

  playToneAt({ freq, slideTo, duration = 0.15, type = 'triangle', gain = 0.15, pos = null, dest = null }) {
    if (!this.ctx || !this.unlocked) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    g.gain.setValueAtTime(gain, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(g);
    const target = dest || (pos ? this.createSpatialNode(pos.x, pos.y ?? 1.2, pos.z) : this.sfxGain);
    g.connect(target);
    osc.start(now);
    osc.stop(now + duration);
  }

  playNoiseAt({ filterFreq = 600, filterType = 'bandpass', duration = 0.12, gain = 0.1, pos = null }) {
    if (!this.ctx || !this.unlocked || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);
    src.connect(filter);
    filter.connect(g);
    g.connect(pos ? this.createSpatialNode(pos.x, pos.y ?? 1.2, pos.z) : this.sfxGain);
    src.start(now);
    src.stop(now + duration);
  }

  playFootstep(pos, { surface = 'wood', loud = false } = {}) {
    const baseFreq = surface === 'stone' ? 140 : 88;
    this.playToneAt({
      freq: baseFreq + Math.random() * 16,
      slideTo: 32,
      duration: 0.08,
      type: surface === 'stone' ? 'square' : 'triangle',
      gain: loud ? 0.14 : 0.06,
      pos,
    });
    this.playNoiseAt({
      filterFreq: surface === 'stone' ? 1200 : 480,
      duration: 0.07,
      gain: loud ? 0.12 : 0.05,
      pos,
    });
  }

  playDoorCreak(pos, opening = true) {
    this.playToneAt({
      freq: opening ? 160 : 220,
      slideTo: opening ? 290 : 120,
      duration: 0.42,
      type: 'sawtooth',
      gain: 0.08,
      pos,
    });
  }

  playWallBang(pos) {
    this.playToneAt({ freq: 72, slideTo: 24, duration: 0.28, type: 'triangle', gain: 0.24, pos });
    setTimeout(() => this.playToneAt({ freq: 65, slideTo: 22, duration: 0.22, type: 'triangle', gain: 0.18, pos }), 180);
  }

  playMusicBox(pos) {
    const notes = [523.25, 659.25, 783.99, 659.25, 587.33];
    notes.forEach((n, idx) => {
      setTimeout(() => this.playToneAt({ freq: n, duration: 0.45, type: 'sine', gain: 0.07, pos }), idx * 280);
    });
  }

  playThunder() {
    this.playToneAt({ freq: 58, slideTo: 22, duration: 1.6, type: 'sawtooth', gain: 0.18 });
  }

  playWhisper(pos, text = null) {
    this.playToneAt({ freq: 340, slideTo: 210, duration: 0.7, type: 'sine', gain: 0.04, pos });
    if (text && this.onSubtitle) this.onSubtitle(text);
  }

  playPingChime() {
    this.playToneAt({ freq: 587, slideTo: 880, duration: 0.18, type: 'sine', gain: 0.1 });
  }

  playHeartbeat() {
    this.playToneAt({ freq: 58, slideTo: 30, duration: 0.14, type: 'sine', gain: 0.22 });
    setTimeout(() => this.playToneAt({ freq: 50, slideTo: 28, duration: 0.15, type: 'sine', gain: 0.15 }), 150);
  }

  /**
   * Steps dynamic music layers & ambient mansion cues every frame.
   */
  stepDynamicAudio(dt, { me, partnerDist, ghostDist = 99, whispers = [] }) {
    if (!this.ctx || !this.unlocked || !me) return;

    // 1. Calm warm piano when close or holding hands
    if (me.holdingHands || partnerDist < 3.5) {
      this.pianoTimer -= dt;
      if (this.pianoTimer <= 0) {
        this.pianoTimer = 2.4;
        const chord = [261.63, 329.63, 392.0, 493.88]; // Cmaj7
        chord.forEach((f, i) => {
          setTimeout(() => {
            this.playToneAt({ freq: f, duration: 1.6, type: 'sine', gain: 0.055, dest: this.musicGain });
          }, i * 110);
        });
      }
    }

    // 2. Heartbeat when scared or ghost near
    const danger = Math.max(me.fear / 100, Math.max(0, 1 - ghostDist / 12));
    if (danger > 0.35) {
      this.heartTimer -= dt * (0.8 + danger * 1.4);
      if (this.heartTimer <= 0) {
        this.heartTimer = 1.0;
        this.playHeartbeat();
      }
    }

    // 3. Random eerie mansion ambience (thunder, distant wall bang, or whisper)
    this.ambientTimer -= dt;
    if (this.ambientTimer <= 0) {
      this.ambientTimer = 11 + Math.random() * 10;
      const roll = Math.random();
      const randPos = {
        x: me.x + (Math.random() - 0.5) * 14,
        y: 1.4,
        z: me.z + (Math.random() - 0.5) * 14,
      };
      if (roll < 0.3) {
        this.playThunder();
      } else if (roll < 0.6) {
        this.playWallBang(randPos);
      } else if (roll < 0.85 && whispers.length > 0) {
        const line = whispers[Math.floor(Math.random() * whispers.length)];
        this.playWhisper(randPos, line);
      } else {
        this.playMusicBox(randPos);
      }
    }
  }
}
