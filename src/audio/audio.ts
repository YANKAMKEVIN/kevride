/**
 * Son entièrement synthétisé (Web Audio) : roulement, pop, réceptions, grind, chutes,
 * jingles, et une boucle lo-fi hip-hop générée par spot (tempo propre).
 */
type Ctx = AudioContext;

const CHORDS = [
  [57, 60, 64, 67],
  [53, 57, 60, 64],
  [55, 59, 62, 65],
  [52, 55, 59, 62],
];

const midi = (n: number): number => 440 * Math.pow(2, (n - 69) / 12);

export class Audio {
  private ctx: Ctx | null = null;
  private master!: GainNode;
  private musicBus!: GainNode;
  private sfxBus!: GainNode;
  private noise!: AudioBuffer;
  private roll: { src: AudioBufferSourceNode; gain: GainNode; filter: BiquadFilterNode } | null = null;
  private grind: { src: AudioBufferSourceNode; gain: GainNode } | null = null;
  private tempo = 90;
  private nextBeat = 0;
  private beat = 0;
  private playing = false;
  private timer: number | null = null;
  music = 0.55;
  sfx = 0.8;

  /** À appeler sur un geste utilisateur (contrainte des navigateurs mobiles). */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const AC = (window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext) as typeof AudioContext | undefined;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.connect(ctx.destination);
    this.musicBus = ctx.createGain();
    this.sfxBus = ctx.createGain();
    this.musicBus.connect(this.master);
    this.sfxBus.connect(this.master);
    this.setVolumes(this.music, this.sfx);
    const len = ctx.sampleRate;
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }

  setVolumes(music: number, sfx: number): void {
    this.music = music;
    this.sfx = sfx;
    if (!this.ctx) return;
    this.musicBus.gain.value = music * 0.5;
    this.sfxBus.gain.value = sfx;
  }

  suspend(on: boolean): void {
    if (!this.ctx) return;
    if (on) void this.ctx.suspend();
    else void this.ctx.resume();
  }

  // ------------------------------------------------------------ effets
  private env(g: GainNode, t: number, a: number, peak: number, d: number): void {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }

  private tone(freq: number, type: OscillatorType, dur: number, vol: number, when = 0, bus?: GainNode, slide?: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime + when;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    this.env(g, t, 0.005, vol, dur);
    o.connect(g).connect(bus ?? this.sfxBus);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private burst(dur: number, vol: number, freq: number, q = 1, when = 0, bus?: GainNode, type: BiquadFilterType = 'bandpass'): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime + when;
    const s = ctx.createBufferSource();
    s.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    this.env(g, t, 0.003, vol, dur);
    s.connect(f).connect(g).connect(bus ?? this.sfxBus);
    s.start(t, Math.random() * 0.5);
    s.stop(t + dur + 0.05);
  }

  pop(power: number): void {
    this.burst(0.05, 0.6, 2500, 2);
    this.tone(180 + power * 60, 'triangle', 0.08, 0.35, 0, undefined, 90);
  }

  land(impact: number): void {
    const v = Math.min(1, 0.3 + impact / 10);
    this.burst(0.12, 0.7 * v, 400, 0.8);
    this.tone(90, 'sine', 0.15, 0.6 * v, 0, undefined, 50);
  }

  bail(): void {
    this.burst(0.35, 0.8, 300, 0.6);
    this.burst(0.2, 0.5, 1200, 1, 0.08);
    this.tone(120, 'sawtooth', 0.4, 0.25, 0, undefined, 40);
  }

  trick(): void {
    this.burst(0.04, 0.25, 4200, 3);
  }

  bank(points: number): void {
    const n = points > 10000 ? 5 : points > 3000 ? 4 : 3;
    const base = [72, 76, 79, 84, 88];
    for (let i = 0; i < n; i++) this.tone(midi(base[i]!), 'triangle', 0.18, 0.18, i * 0.06);
  }

  tag(): void {
    this.tone(midi(84), 'sine', 0.12, 0.25);
    this.tone(midi(91), 'sine', 0.2, 0.2, 0.07);
  }

  objective(): void {
    [72, 76, 79, 84].forEach((n, i) => this.tone(midi(n), 'square', 0.16, 0.12, i * 0.09));
    this.tone(midi(96), 'triangle', 0.5, 0.15, 0.36);
  }

  special(): void {
    this.tone(220, 'sawtooth', 0.5, 0.18, 0, undefined, 880);
    this.burst(0.5, 0.25, 6000, 0.5, 0, undefined, 'highpass');
  }

  click(): void {
    this.tone(660, 'triangle', 0.05, 0.15);
  }

  /** Roulement (vitesse 0..16, au sol ou non) et grind continus. */
  setContinuous(speed: number, grounded: boolean, grinding: boolean): void {
    const ctx = this.ctx;
    if (!ctx) return;
    if (!this.roll) {
      const src = ctx.createBufferSource();
      src.buffer = this.noise;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 400;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      src.connect(filter).connect(gain).connect(this.sfxBus);
      src.start();
      this.roll = { src, gain, filter };
    }
    if (!this.grind) {
      const src = ctx.createBufferSource();
      src.buffer = this.noise;
      src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 3200;
      f.Q.value = 4;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      src.connect(f).connect(gain).connect(this.sfxBus);
      src.start();
      this.grind = { src, gain };
    }
    const t = ctx.currentTime;
    const rollVol = grounded ? Math.min(0.22, speed * 0.018) : 0;
    this.roll.gain.gain.setTargetAtTime(rollVol, t, 0.05);
    this.roll.filter.frequency.setTargetAtTime(250 + speed * 45, t, 0.1);
    this.grind.gain.gain.setTargetAtTime(grinding ? 0.16 : 0, t, 0.03);
  }

  // ------------------------------------------------------------ musique
  startMusic(tempo: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    this.tempo = tempo;
    if (this.playing) return;
    this.playing = true;
    this.nextBeat = ctx.currentTime + 0.1;
    this.beat = 0;
    const tick = (): void => {
      if (!this.playing || !this.ctx) return;
      while (this.nextBeat < this.ctx.currentTime + 0.25) {
        this.scheduleStep(this.beat, this.nextBeat - this.ctx.currentTime);
        this.nextBeat += 60 / this.tempo / 2;
        this.beat++;
      }
      this.timer = window.setTimeout(tick, 60);
    };
    tick();
  }

  stopMusic(): void {
    this.playing = false;
    if (this.timer !== null) window.clearTimeout(this.timer);
    this.timer = null;
    this.setContinuous(0, false, false);
  }

  /** Une croche de la boucle : batterie swing, basse et accords feutrés. */
  private scheduleStep(i: number, when: number): void {
    const bus = this.musicBus;
    const step = i % 16;
    const bar = Math.floor(i / 16) % 4;
    const swing = step % 2 === 1 ? 0.035 : 0;
    const w = when + swing;
    if (step === 0 || step === 7 || step === 10) this.tone(55, 'sine', 0.25, 0.9, w, bus, 35);
    if (step === 4 || step === 12) this.burst(0.16, 0.45, 1800, 0.7, w, bus);
    if (step % 2 === 0 || step === 15) this.burst(0.03, step % 4 === 2 ? 0.18 : 0.1, 8000, 1, w, bus, 'highpass');
    const chord = CHORDS[bar]!;
    if (step === 0 || step === 6) for (const n of chord) this.tone(midi(n), 'triangle', 0.9, 0.05, w, bus);
    if (step === 0 || step === 3 || step === 8 || step === 11) this.tone(midi(chord[0]! - 24), 'sine', 0.3, 0.35, w, bus);
    if (step === 14 && bar % 2 === 1) this.tone(midi(chord[3]! + 12), 'sine', 0.25, 0.06, w, bus);
  }
}
