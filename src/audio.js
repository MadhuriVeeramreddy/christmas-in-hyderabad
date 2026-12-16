/** Tiny synthesised sound effects, so there are no audio files to license. */
export class Sfx {
  constructor() {
    this.ctx = null;
    this.muted = false;
    const wake = () => { if (!this.ctx) this.ctx = new AudioContext(); else this.ctx.resume(); };
    addEventListener('pointerdown', wake);
    addEventListener('keydown', wake);
  }

  tone(freq, dur, type = 'sine', vol = 0.15, slide = 1) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.ctx.destination);
    o.start(t);
    o.stop(t + dur);
  }

  place() { this.tone(520, 0.12, 'triangle', 0.18, 1.6); setTimeout(() => this.tone(1040, 0.18, 'sine', 0.08, 1.2), 60); }
  remove() { this.tone(300, 0.18, 'square', 0.06, 0.5); }
  road() { this.tone(180 + Math.random() * 40, 0.05, 'triangle', 0.05, 0.8); }
  click() { this.tone(880, 0.05, 'sine', 0.06); }
  error() { this.tone(140, 0.2, 'sawtooth', 0.05, 0.8); }
  chime() { [784, 988, 1175, 1568].forEach((f, k) => setTimeout(() => this.tone(f, 0.5, 'sine', 0.07), k * 90)); }
}
