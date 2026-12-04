// Every sound in the game, synthesized with Web Audio: no audio files.
// Uses Phaser's own AudioContext, so Phaser handles unlocking it on the first tap (iOS) and pausing it
// when the tab is hidden. If there's no Web Audio, every call quietly does nothing.
import Phaser from 'phaser';
import type { SoundMode } from '../systems/settings';

type Wave = OscillatorType;

/** A pentatonic minor scale on A, as semitone steps: the music and chimes stay in key. */
const SCALE = [0, 3, 5, 7, 10];
const A3 = 220;
const note = (step: number, base = A3) =>
  base * Math.pow(2, (SCALE[((step % 5) + 5) % 5] + 12 * Math.floor(step / 5)) / 12);

/** Chord roots for the background music, in scale steps; each lasts one bar. */
const PROGRESSION = [0, -2, 1, -1];
const BAR_SECONDS = 4.8;

class Sfx {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private fx!: GainNode;
  private music!: GainNode;
  private musicFilter!: BiquadFilterNode;
  private noiseBuffer!: AudioBuffer;
  private mode: SoundMode = 'all';

  private drill: { gain: GainNode; stop: () => void } | null = null;
  private drillTune: ((hardness: number) => void) | null = null;
  private drillStopTimer: number | undefined;
  private thrust: { gain: GainNode; stop: () => void } | null = null;
  private musicTimer: number | undefined;
  private nextBarAt = 0;
  private bar = 0;
  private lastAt: Record<string, number> = {};

  /** Hook up to a scene's sound manager (safe to call from every scene). */
  attach(sound: Phaser.Sound.BaseSoundManager) {
    if (this.ctx || !(sound instanceof Phaser.Sound.WebAudioSoundManager)) return;
    const ctx = sound.context;
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.connect(ctx.destination);
    // Effects go through a gentle top-end roll-off and a compressor: softer, and no sudden loud spikes.
    this.fx = ctx.createGain();
    this.fx.gain.value = 0.55;
    const soften = ctx.createBiquadFilter();
    soften.type = 'lowpass';
    soften.frequency.value = 4200;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -20;
    comp.ratio.value = 4;
    this.fx.connect(soften).connect(comp).connect(this.master);
    this.musicFilter = ctx.createBiquadFilter();
    this.musicFilter.type = 'lowpass';
    this.musicFilter.frequency.value = 2400;
    this.musicFilter.connect(this.master);
    this.music = ctx.createGain();
    this.music.gain.value = 0;
    this.music.connect(this.musicFilter);

    const len = ctx.sampleRate;
    this.noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    this.setMode(this.mode);
  }

  setMode(mode: SoundMode) {
    this.mode = mode;
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.fx.gain.setTargetAtTime(mode === 'off' ? 0 : 0.55, t, 0.05);
    this.music.gain.setTargetAtTime(mode === 'all' ? 0.16 : 0, t, 0.3);
    if (mode === 'off') {
      this.drill?.stop();
      this.drill = null;
      this.thrustStop();
    }
  }

  // ---------- building blocks ----------

  private get on() {
    return this.ctx !== null && this.mode !== 'off';
  }

  /** Skip a sound if the same one played less than `ms` ago (stops machine-gun repeats). */
  private throttle(key: string, ms: number) {
    const now = performance.now();
    if (now - (this.lastAt[key] ?? -Infinity) < ms) return true;
    this.lastAt[key] = now;
    return false;
  }

  private tone(freq: number, dur: number, opts: { wave?: Wave; vol?: number; slideTo?: number; delay?: number; out?: AudioNode; attack?: number } = {}) {
    const ctx = this.ctx!;
    const t = ctx.currentTime + (opts.delay ?? 0);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = opts.wave ?? 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (opts.slideTo) osc.frequency.exponentialRampToValueAtTime(opts.slideTo, t + dur);
    const vol = opts.vol ?? 0.3;
    const attack = opts.attack ?? 0.005;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(opts.out ?? this.fx);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  private noise(dur: number, opts: { vol?: number; freq?: number; slideTo?: number; q?: number; type?: BiquadFilterType; delay?: number } = {}) {
    const ctx = this.ctx!;
    const t = ctx.currentTime + (opts.delay ?? 0);
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = opts.type ?? 'lowpass';
    f.Q.value = opts.q ?? 1;
    f.frequency.setValueAtTime(opts.freq ?? 1200, t);
    if (opts.slideTo) f.frequency.exponentialRampToValueAtTime(opts.slideTo, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(opts.vol ?? 0.3, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.fx);
    src.start(t, Math.random());
    src.stop(t + dur + 0.05);
  }

  /** A sound that runs until stopped (the drill, the thruster). Fades in and out to avoid clicks. */
  private loop(build: (out: GainNode) => AudioScheduledSourceNode[], vol: number) {
    const ctx = this.ctx!;
    const gain = ctx.createGain();
    gain.gain.value = 0.0001;
    gain.gain.setTargetAtTime(vol, ctx.currentTime, 0.03);
    gain.connect(this.fx);
    const sources = build(gain);
    sources.forEach((s) => s.start());
    const stop = () => {
      const t = ctx.currentTime;
      gain.gain.setTargetAtTime(0.0001, t, 0.04);
      sources.forEach((s) => s.stop(t + 0.25));
      setTimeout(() => gain.disconnect(), 400);
    };
    return { gain, stop };
  }

  // ---------- the dig ----------

  /**
   * A soft, low rumble while drilling, with a gentle chunky pulse; harder rock rumbles lower and
   * slower. It carries on across back-to-back tiles (drillStop waits a moment) instead of stuttering.
   */
  drillStart(hardness: number) {
    if (!this.on) return;
    if (this.drill) {
      window.clearTimeout(this.drillStopTimer);
      this.drillTune?.(hardness);
      return;
    }
    const ctx = this.ctx!;
    let tune: (h: number) => void = () => {};
    this.drill = this.loop((out) => {
      const rumble = ctx.createBufferSource();
      rumble.buffer = this.noiseBuffer;
      rumble.loop = true;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.Q.value = 0.7;
      const pulse = ctx.createGain(); // the chunk-chunk of the bit biting rock
      pulse.gain.value = 0.75;
      const lfo = ctx.createOscillator();
      const lfoDepth = ctx.createGain();
      lfoDepth.gain.value = 0.25;
      lfo.connect(lfoDepth).connect(pulse.gain);
      rumble.connect(lp).connect(pulse).connect(out);

      const hum = ctx.createOscillator();
      hum.type = 'sine';
      const humGain = ctx.createGain();
      humGain.gain.value = 0.35;
      hum.connect(humGain).connect(out);
      tune = (h) => {
        const t = ctx.currentTime;
        lp.frequency.setTargetAtTime(420 / Math.sqrt(h), t, 0.05);
        lfo.frequency.setTargetAtTime(7 / Math.sqrt(h), t, 0.05);
        hum.frequency.setTargetAtTime(48 + 14 / h, t, 0.05);
      };
      tune(hardness);
      return [rumble, lfo, hum];
    }, 0.22);
    this.drillTune = tune;
  }

  drillStop() {
    if (!this.drill) return;
    window.clearTimeout(this.drillStopTimer);
    this.drillStopTimer = window.setTimeout(() => {
      this.drill?.stop();
      this.drill = null;
    }, 180);
  }

  /** The thruster's roar while flying up. */
  thrustStart() {
    if (!this.on || this.thrust) return;
    const ctx = this.ctx!;
    this.thrust = this.loop((out) => {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 520;
      src.connect(lp).connect(out);
      const hum = ctx.createOscillator();
      hum.type = 'triangle';
      hum.frequency.value = 55;
      const humGain = ctx.createGain();
      humGain.gain.value = 0.5;
      hum.connect(humGain).connect(out);
      return [src, hum];
    }, 0.28);
  }

  thrustStop() {
    this.thrust?.stop();
    this.thrust = null;
  }

  /** A bright two-note chime; rarer Gems ring higher. `tier` is 0 (Rust Quartz) to 5 (Core Diamond). */
  gem(tier: number) {
    if (!this.on) return;
    const base = note(5 + tier);
    this.tone(base, 0.25, { wave: 'triangle', vol: 0.3 });
    this.tone(note(7 + tier), 0.4, { wave: 'sine', vol: 0.25, delay: 0.07 });
    if (tier >= 4) this.tone(note(10 + tier), 0.6, { wave: 'sine', vol: 0.18, delay: 0.14 });
  }

  cargoFull() {
    if (!this.on || this.throttle('full', 600)) return;
    this.tone(140, 0.18, { wave: 'triangle', vol: 0.12 });
    this.tone(110, 0.25, { wave: 'triangle', vol: 0.12, delay: 0.16 });
  }

  /** A Water Pocket bursts: a crack, then a rushing gush. */
  floodBurst(size: number) {
    if (!this.on) return;
    const k = Math.min(1, 0.6 + size / 20);
    this.noise(0.1, { vol: 0.4, freq: 3000, type: 'highpass' }); // crack
    this.tone(520, 0.18, { wave: 'triangle', vol: 0.2, slideTo: 300 });
    this.noise(1.1 * k + 0.4, { vol: 0.5 * k, freq: 2400, slideTo: 500, q: 0.9, type: 'bandpass', delay: 0.05 }); // gush
    this.noise(0.9, { vol: 0.25 * k, freq: 900, slideTo: 300, delay: 0.15 }); // rumble of water
    for (let i = 0; i < 5; i++) this.tone(700 + Math.random() * 900, 0.08, { vol: 0.08, slideTo: 1400 + Math.random() * 600, delay: 0.25 + i * 0.13 }); // gloops
  }

  /** Into or out of a Flood. */
  splash(into: boolean) {
    if (!this.on || this.throttle('splash', 300)) return;
    this.noise(0.3, { vol: 0.35, freq: into ? 2600 : 3400, slideTo: into ? 700 : 1500, q: 0.8, type: 'bandpass' });
    this.tone(into ? 900 : 600, 0.12, { vol: 0.1, slideTo: into ? 400 : 1200, delay: 0.04 });
  }

  /** The pumps at the Depot. */
  pump() {
    if (!this.on) return;
    for (let i = 0; i < 3; i++) this.tone(180, 0.16, { wave: 'triangle', vol: 0.12, slideTo: 120, delay: i * 0.18 });
    this.noise(0.7, { vol: 0.25, freq: 600, slideTo: 2000, type: 'bandpass', delay: 0.05 });
  }

  /** A cave-in starting: a short, low rumble and pebbles trickling down. */
  caveIn() {
    if (!this.on) return;
    this.noise(1.4, { vol: 0.45, freq: 220, slideTo: 90, type: 'lowpass' });
    for (let i = 0; i < 6; i++) this.noise(0.06, { vol: 0.15, freq: 1600 + Math.random() * 1200, type: 'bandpass', q: 2, delay: 0.15 + i * 0.2 + Math.random() * 0.1 });
  }

  /** An Earthquake: a deep, long rumble with rocks clattering down. */
  quake() {
    if (!this.on) return;
    this.noise(2.2, { vol: 0.6, freq: 160, slideTo: 60, type: 'lowpass' });
    this.tone(55, 1.8, { wave: 'triangle', vol: 0.18, slideTo: 38 });
    this.noise(1.6, { vol: 0.3, freq: 700, slideTo: 250, q: 0.7, type: 'bandpass', delay: 0.2 });
    for (let i = 0; i < 7; i++) this.noise(0.07, { vol: 0.2, freq: 1800 + Math.random() * 1500, type: 'highpass', delay: 0.3 + i * 0.22 + Math.random() * 0.1 });
  }

  /** Steel Supports going in. */
  brace() {
    if (!this.on) return;
    for (let i = 0; i < 2; i++) this.tone(820, 0.1, { wave: 'triangle', vol: 0.12, slideTo: 760, delay: i * 0.16 });
    this.noise(0.12, { vol: 0.2, freq: 2800, type: 'highpass', delay: 0.02 });
  }

  boulder() {
    if (!this.on || this.throttle('boulder', 260)) return;
    this.tone(320, 0.12, { wave: 'triangle', vol: 0.12, slideTo: 180 });
    this.noise(0.12, { vol: 0.25, freq: 3500, type: 'highpass' });
  }

  /**
   * Hitting the ground too hard: a metal crunch and clang, then a two-beep damage alarm.
   * Kept in the 300 Hz+ range so phone speakers can play it (they can't reproduce a deep thud).
   * `damage` is the Hull lost.
   */
  hardLanding(damage: number) {
    if (!this.on) return;
    const k = Math.min(1, 0.45 + damage / 40); // bigger hits are louder
    this.noise(0.28, { vol: 0.55 * k, freq: 1800, q: 0.8, type: 'bandpass' }); // crunch
    this.noise(0.12, { vol: 0.35 * k, freq: 4000, type: 'highpass' }); // scrape
    this.tone(430, 0.4, { wave: 'triangle', vol: 0.16 * k, slideTo: 260 }); // clang
    this.tone(610, 0.3, { wave: 'triangle', vol: 0.2 * k, slideTo: 380 });
    this.tone(240, 0.3, { wave: 'sine', vol: 0.4 * k, slideTo: 90 }); // body of the thud
    this.tone(880, 0.1, { wave: 'triangle', vol: 0.11, delay: 0.22 }); // damage alarm
    this.tone(660, 0.14, { wave: 'triangle', vol: 0.11, delay: 0.36 });
  }

  lowFuel() {
    if (!this.on) return;
    for (let i = 0; i < 3; i++) this.tone(880, 0.09, { wave: 'triangle', vol: 0.1, delay: i * 0.16 });
  }

  recall() {
    if (!this.on) return;
    for (let i = 0; i < 4; i++) this.tone(i % 2 ? 520 : 700, 0.18, { wave: 'triangle', vol: 0.12, delay: i * 0.2 });
  }

  boreArm() {
    if (!this.on) return;
    this.tone(600, 0.12, { wave: 'triangle', vol: 0.1, slideTo: 900 });
  }

  /** The Escape Bore: a rising charge, then a big blast. */
  boreFire() {
    if (!this.on) return;
    this.tone(80, 0.35, { wave: 'triangle', vol: 0.25, slideTo: 600 });
    this.noise(1.4, { vol: 0.5, freq: 200, slideTo: 6000, delay: 0.3 });
    this.tone(60, 0.8, { wave: 'sine', vol: 0.5, slideTo: 30, delay: 0.3 });
  }

  /** The Boss's rocket taking off or landing: a long rumbling whoosh. */
  rocket(landing: boolean) {
    if (!this.on) return;
    this.noise(landing ? 1.0 : 1.5, { vol: 0.3, freq: landing ? 2200 : 300, slideTo: landing ? 250 : 2500 });
  }

  // ---------- the Depot ----------

  click() {
    if (!this.on) return;
    this.tone(1200, 0.04, { wave: 'triangle', vol: 0.06 });
  }

  sell() {
    if (!this.on) return;
    [0, 2, 4, 7].forEach((s, i) => this.tone(note(10 + s), 0.18, { wave: 'triangle', vol: 0.08, delay: i * 0.07 }));
    this.tone(note(17), 0.5, { wave: 'triangle', vol: 0.15, delay: 0.3 });
  }

  upgrade() {
    if (!this.on) return;
    [0, 1, 2, 3, 4, 5].forEach((s, i) => this.tone(note(5 + s), 0.22, { wave: 'triangle', vol: 0.2, delay: i * 0.06 }));
  }

  /** The Boss "talking": a burst of quick, random blips. */
  bossTalk() {
    if (!this.on || this.throttle('talk', 300)) return;
    const n = 5 + Math.floor(Math.random() * 4);
    for (let i = 0; i < n; i++) {
      this.tone(note(8 + Math.floor(Math.random() * 5)), 0.06, { wave: 'triangle', vol: 0.06, delay: i * 0.075 });
    }
  }

  // ---------- music ----------

  /** Start the background music (a slow, spacey loop in the same key as the chimes). */
  startMusic() {
    if (!this.ctx || this.musicTimer !== undefined) return;
    this.nextBarAt = this.ctx.currentTime + 0.2;
    // Schedule a little ahead on the audio clock; a timer just keeps the queue topped up.
    this.musicTimer = window.setInterval(() => this.scheduleMusic(), 400);
    this.scheduleMusic();
  }

  /** Deeper means darker: the music gets muffled as the dig gets deeper. */
  setDepth(depth: number) {
    if (!this.ctx) return;
    const cutoff = 2400 * Math.pow(0.5, Math.min(depth, 240) / 80); // 2400 Hz at the Surface, 300 Hz deep down
    this.musicFilter.frequency.setTargetAtTime(cutoff, this.ctx.currentTime, 0.8);
  }

  private scheduleMusic() {
    const ctx = this.ctx!;
    if (ctx.state !== 'running') return;
    if (this.nextBarAt < ctx.currentTime) this.nextBarAt = ctx.currentTime + 0.1; // after a pause, don't play the missed bars
    while (this.nextBarAt < ctx.currentTime + 1.5) {
      const t0 = this.nextBarAt - ctx.currentTime;
      const root = PROGRESSION[this.bar % PROGRESSION.length];
      // a soft pad: root, third and fifth, slightly detuned
      for (const [step, detune] of [[root - 5, 0], [root - 3, 3], [root - 1, -3]] as const) {
        const f = note(step) * Math.pow(2, detune / 1200);
        this.tone(f, BAR_SECONDS + 0.6, { wave: 'triangle', vol: 0.12, delay: Math.max(0, t0), attack: 1.2, out: this.music });
      }
      this.tone(note(root - 10), BAR_SECONDS, { wave: 'sine', vol: 0.22, delay: Math.max(0, t0), attack: 0.4, out: this.music });
      // a few sparse plucks on top
      for (let i = 0; i < 8; i++) {
        if (Math.random() < 0.38) {
          const step = root + 5 + Math.floor(Math.random() * 6);
          this.tone(note(step), 0.9, { wave: 'sine', vol: 0.09, delay: Math.max(0, t0 + (i * BAR_SECONDS) / 8), out: this.music });
        }
      }
      this.nextBarAt += BAR_SECONDS;
      this.bar++;
    }
  }
}

/** The one shared sound player. */
export const sfx = new Sfx();
