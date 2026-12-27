// Robust, clearly audible synthesized Web Audio effects for Kar Bahçesi.
// Uses a master gain + dynamics compressor and unlocks reliably on the first user gesture.

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.enabled = true;
    this.unlocked = false;
  }

  setEnabled(flag) {
    this.enabled = Boolean(flag);
    if (this.master && this.ctx) {
      this.master.gain.setValueAtTime(this.enabled ? 0.85 : 0, this.ctx.currentTime);
    }
  }

  ensureContext() {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      // Master compressor -> gain -> destination so sounds stay crisp, full, and non-clipping
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.setValueAtTime(-16, this.ctx.currentTime);
      comp.knee.setValueAtTime(18, this.ctx.currentTime);
      comp.ratio.setValueAtTime(6, this.ctx.currentTime);
      comp.attack.setValueAtTime(0.005, this.ctx.currentTime);
      comp.release.setValueAtTime(0.12, this.ctx.currentTime);

      this.master = this.ctx.createGain();
      this.master.gain.setValueAtTime(this.enabled ? 0.85 : 0, this.ctx.currentTime);
      comp.connect(this.master);
      this.master.connect(this.ctx.destination);
      this.output = comp;
    }

    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }

    // One-time silent buffer unlock for iOS Safari / Chrome autoplay policy
    if (!this.unlocked && this.ctx.state === "running") {
      try {
        const buf = this.ctx.createBuffer(1, 1, this.ctx.sampleRate);
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        src.connect(this.ctx.destination);
        src.start(0);
        this.unlocked = true;
      } catch {
        // ignore
      }
    }
    return this.ctx;
  }

  // Safely runs sound synthesis even if the browser is resuming AudioContext right now
  run(fn) {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === "suspended") {
      ctx
        .resume()
        .then(() => {
          if (this.enabled) fn(ctx);
        })
        .catch(() => {});
      return;
    }
    fn(ctx);
  }

  playNoiseBurst(duration = 0.12, freq = 1000, q = 1.2, volume = 0.22, type = "bandpass") {
    this.run((ctx) => {
      const now = ctx.currentTime;
      const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 1.15);
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = type;
      filter.frequency.setValueAtTime(freq, now);
      filter.Q.setValueAtTime(q, now);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.output || ctx.destination);
      noise.start(now);
    });
  }

  playTone(freq, endFreq, duration = 0.16, volume = 0.16, type = "sine", delay = 0) {
    this.run((ctx) => {
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== freq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
      }
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(this.output || ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.03);
    });
  }

  shovel() {
    this.playNoiseBurst(0.13, 1250 + Math.random() * 320, 1.1, 0.28, "bandpass");
    this.playTone(230, 130, 0.09, 0.12, "triangle");
  }

  throwBall() {
    this.playNoiseBurst(0.14, 680, 1.0, 0.22, "bandpass");
    this.playTone(300, 580, 0.12, 0.12, "sine");
  }

  hitTree() {
    this.playNoiseBurst(0.24, 520, 0.9, 0.34, "lowpass");
    this.playTone(170, 75, 0.16, 0.18, "triangle");
  }

  hitSnowman() {
    this.playNoiseBurst(0.18, 760, 1.1, 0.3, "bandpass");
    this.playTone(210, 90, 0.15, 0.16, "sine");
  }

  buildSnowman() {
    this.playTone(330, 440, 0.15, 0.18, "triangle", 0);
    this.playTone(440, 587, 0.2, 0.2, "triangle", 0.09);
  }

  collapseSnowman() {
    this.playNoiseBurst(0.36, 440, 0.75, 0.36, "lowpass");
    this.playTone(250, 78, 0.3, 0.2, "sine");
  }

  hitBird() {
    this.playTone(820, 310, 0.2, 0.2, "sine");
    this.playNoiseBurst(0.11, 1650, 1.6, 0.18, "bandpass");
  }

  eatBird() {
    this.playTone(440, 660, 0.12, 0.18, "triangle", 0);
    this.playTone(660, 880, 0.14, 0.18, "triangle", 0.08);
    this.playTone(880, 1175, 0.18, 0.2, "sine", 0.16);
  }

  hitDeer() {
    this.playTone(220, 460, 0.12, 0.2, "triangle", 0);
    this.playTone(520, 780, 0.16, 0.22, "triangle", 0.09);
    this.playTone(780, 1046, 0.24, 0.22, "sine", 0.18);
    this.playNoiseBurst(0.14, 900, 1.2, 0.24, "bandpass");
  }

  flick() {
    this.playNoiseBurst(0.12, 1150, 1.3, 0.2, "bandpass");
    this.playTone(280, 620, 0.12, 0.12, "sine");
  }

  warn() {
    this.playTone(260, 175, 0.16, 0.18, "triangle", 0);
  }

  levelUp() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this.playTone(n, n, 0.3, 0.2, "triangle", i * 0.085);
    });
  }

  toggleSeason(toSummer) {
    if (toSummer) {
      this.playTone(392, 587, 0.22, 0.16, "sine", 0);
      this.playTone(587, 784, 0.26, 0.16, "sine", 0.09);
    } else {
      this.playTone(659, 440, 0.22, 0.16, "sine", 0);
      this.playTone(494, 330, 0.26, 0.16, "sine", 0.09);
    }
  }

  decorate() {
    this.playTone(620, 920, 0.13, 0.16, "sine");
  }

  sweep() {
    this.playNoiseBurst(0.09, 1650, 1.4, 0.12, "bandpass");
  }

  pickaxe() {
    this.playTone(1480 + Math.random() * 260, 760, 0.09, 0.22, "triangle");
    this.playNoiseBurst(0.08, 2200 + Math.random() * 400, 1.9, 0.2, "bandpass");
  }

  throwStone() {
    this.playNoiseBurst(0.12, 540, 1.0, 0.22, "bandpass");
    this.playTone(250, 175, 0.1, 0.14, "sine");
  }

  stoneHit() {
    this.playNoiseBurst(0.11, 900, 1.4, 0.26, "bandpass");
    this.playTone(190, 92, 0.11, 0.18, "triangle");
  }

  testChime() {
    this.playTone(587.33, 880, 0.16, 0.18, "triangle");
  }
}

export const sound = new SoundEngine();
