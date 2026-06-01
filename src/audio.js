/**
 * Tiny WebAudio synth so the game ships with no audio assets. All sounds are
 * generated on the fly. The context is created lazily on first user gesture to
 * satisfy mobile autoplay rules.
 */
export class Sfx {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
  }

  resume() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") this.ctx.resume();
  }

  _env(node, gain, dur, attack = 0.005) {
    const t = this.ctx.currentTime;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    node.connect(g);
    g.connect(this.master);
    return g;
  }

  slice(combo = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    // noisy "shhk" swipe
    const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.18, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 2);
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 1800 + combo * 120;
    bp.Q.value = 0.8;
    noise.connect(bp);
    this._env(bp, 0.5, 0.18);
    noise.start(t);

    // bright pluck whose pitch rises with the combo
    const osc = this.ctx.createOscillator();
    osc.type = "triangle";
    const base = 440 * Math.pow(2, Math.min(combo, 12) / 12);
    osc.frequency.setValueAtTime(base, t);
    osc.frequency.exponentialRampToValueAtTime(base * 1.6, t + 0.12);
    this._env(osc, 0.22, 0.16, 0.002);
    osc.start(t);
    osc.stop(t + 0.2);
  }

  bomb() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.6, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 1.3);
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;
    const lp = this.ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(900, t);
    lp.frequency.exponentialRampToValueAtTime(70, t + 0.5);
    noise.connect(lp);
    this._env(lp, 0.9, 0.6);
    noise.start(t);

    const osc = this.ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(120, t);
    osc.frequency.exponentialRampToValueAtTime(30, t + 0.5);
    this._env(osc, 0.5, 0.55);
    osc.start(t);
    osc.stop(t + 0.6);
  }

  whoosh() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(180, t);
    osc.frequency.exponentialRampToValueAtTime(520, t + 0.25);
    this._env(osc, 0.12, 0.3, 0.05);
    osc.start(t);
    osc.stop(t + 0.32);
  }

  combo(n) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    [0, 4, 7, 12].forEach((semi, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = "triangle";
      osc.frequency.value = 523.25 * Math.pow(2, semi / 12) * (1 + n * 0.02);
      const g = this._env(osc, 0.18, 0.4, 0.01);
      osc.start(t + i * 0.05);
      osc.stop(t + i * 0.05 + 0.4);
    });
  }
}
