// Ember Cup — every sound is synthesized with WebAudio. No audio files ship
// with the game; the whistle, the kick thump and the crowd are built from
// oscillators and filtered noise at run time.

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.crowdGain = null;
    this.crowdLevel = 0;
  }

  /** Call from a user gesture; browsers block audio before one. */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.startCrowdBed();
    } catch {
      this.ctx = null;
    }
  }

  /** A low, constant murmur of the crowd that swells on goals. */
  startCrowdBed() {
    const ctx = this.ctx;
    if (!ctx) return;
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * 0.5;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 480;
    filter.Q.value = 0.6;
    this.crowdGain = ctx.createGain();
    this.crowdGain.gain.value = 0.018;
    source.connect(filter).connect(this.crowdGain).connect(ctx.destination);
    source.start();
  }

  /** Lift the crowd bed for a moment, then let it fall back. */
  cheer(strength = 1) {
    if (!this.ctx || !this.crowdGain) return;
    const now = this.ctx.currentTime;
    this.crowdGain.gain.cancelScheduledValues(now);
    this.crowdGain.gain.setValueAtTime(this.crowdGain.gain.value, now);
    this.crowdGain.gain.linearRampToValueAtTime(0.02 + 0.11 * strength, now + 0.15);
    this.crowdGain.gain.exponentialRampToValueAtTime(0.02, now + 3.2);
  }

  /** Short low thump when a foot meets the ball. */
  kick(power = 1) {
    this.tone({
      type: 'sine',
      from: 150,
      to: 55,
      duration: 0.12,
      volume: 0.22 * power + 0.08,
    });
  }

  /** A referee's whistle: two tones, the second longer. */
  whistle(blasts = 1) {
    if (!this.ctx) return;
    for (let i = 0; i < blasts; i++) {
      const start = i * 0.45;
      this.tone({
        type: 'square',
        from: 2350,
        to: 2150,
        duration: 0.32,
        volume: 0.055,
        delay: start,
        wobble: 28,
      });
    }
  }

  /** A soft click for menu movement. */
  click() {
    this.tone({ type: 'triangle', from: 660, to: 520, duration: 0.06, volume: 0.08 });
  }

  tone({ type, from, to, duration, volume, delay = 0, wobble = 0 }) {
    if (!this.ctx || !this.enabled) return;
    const ctx = this.ctx;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from, start);
    if (to !== from) osc.frequency.exponentialRampToValueAtTime(Math.max(to, 1), start + duration);
    if (wobble > 0) {
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 32;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = wobble;
      lfo.connect(lfoGain).connect(osc.frequency);
      lfo.start(start);
      lfo.stop(start + duration);
    }
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.05);
  }
}
