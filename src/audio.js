export class GameAudio {
  constructor() {
    this.context = null;
    this.muted = false;
  }

  // Create or resume audio only during a user gesture.
  unlock() {
    if (this.muted || !globalThis.AudioContext) return;
    try {
      if (!this.context || this.context.state === 'closed') {
        const context = new AudioContext();
        this.master = context.createGain();
        this.master.connect(context.destination);
        this.context = context;
      }
      if (this.context.state !== 'running') this.context.resume().catch(() => {});
    } catch {
      // The browser or device may have disabled audio.
      this.context = null;
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.context && this.context.state !== 'closed') {
      this.master.gain.setTargetAtTime(muted ? 0 : 1, this.context.currentTime, 0.005);
    }
  }

  #pluck(pitch, duration, volume, { end = pitch, delay = 0, wave = 'sine' } = {}) {
    const context = this.context;
    if (this.muted || context?.state !== 'running') return;
    const start = context.currentTime + delay;
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    oscillator.type = wave;
    oscillator.frequency.setValueAtTime(pitch, start);
    oscillator.frequency.exponentialRampToValueAtTime(end, start + duration * 0.65);
    envelope.gain.setValueAtTime(0, start);
    envelope.gain.linearRampToValueAtTime(volume, start + 0.005);
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(envelope).connect(this.master);
    oscillator.start(start);
    oscillator.stop(start + duration);
  }

  toss(charge = 0) {
    const power = Math.min(1, Math.max(0, charge));
    this.#pluck(180, 0.18 + power * 0.08, 0.12 + power * 0.05, {
      end: 530 + power * 460, wave: 'triangle'
    });
    this.#pluck(360, 0.12, 0.07, { end: 160, delay: 0.015 });
  }

  catchBall() {
    this.#pluck(480, 0.1, 0.13, { end: 220 });
    this.#pluck(784, 0.14, 0.07, { delay: 0.04 });
  }

  warning() {
    this.#pluck(880, 0.1, 0.08);
    this.#pluck(880, 0.1, 0.08, { delay: 0.15 });
  }

  bounce() {
    this.#pluck(240, 0.13, 0.14, { end: 76, wave: 'triangle' });
  }

  point(wonPoint, matchOver) {
    const notes = wonPoint ? [523, 659, 784] : [440, 330, 262];
    if (matchOver) notes.push(...(wonPoint ? [1047, 988, 1175, 1568] : [247, 196, 165]));
    notes.forEach((pitch, i) => {
      const final = i === notes.length - 1;
      this.#pluck(pitch, final ? 0.45 : 0.22, 0.1, { delay: i * 0.095, wave: 'triangle' });
      if (final && matchOver) this.#pluck(pitch / 2, 0.52, 0.08, { delay: i * 0.095 });
    });
  }

  ready() {
    this.#pluck(587, 0.13, 0.07);
    this.#pluck(880, 0.2, 0.07, { delay: 0.075 });
  }
}
