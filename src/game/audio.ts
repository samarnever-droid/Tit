/**
 * 100% Procedural Web Audio synthesizer for ODM Gear sound effects.
 * Zero external audio assets; all sounds are synthesized via oscillators and filtered noise.
 */
export class OdmAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private gasGain: GainNode | null = null;
  private gasFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private initialized = false;

  public unlock(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.45;
      this.masterGain.connect(this.ctx.destination);

      // Shared white-noise buffer (2s)
      const sr = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, sr * 2, sr);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;

      // Continuous pressurized gas hiss loop (modulated in real time)
      const gasSrc = this.ctx.createBufferSource();
      gasSrc.buffer = buf;
      gasSrc.loop = true;
      this.gasFilter = this.ctx.createBiquadFilter();
      this.gasFilter.type = 'bandpass';
      this.gasFilter.frequency.value = 2400;
      this.gasFilter.Q.value = 1.4;
      this.gasGain = this.ctx.createGain();
      this.gasGain.gain.value = 0;
      gasSrc.connect(this.gasFilter);
      this.gasFilter.connect(this.gasGain);
      this.gasGain.connect(this.masterGain);
      gasSrc.start();

      // Continuous high-speed wind rush loop
      const windSrc = this.ctx.createBufferSource();
      windSrc.buffer = buf;
      windSrc.loop = true;
      this.windFilter = this.ctx.createBiquadFilter();
      this.windFilter.type = 'lowpass';
      this.windFilter.frequency.value = 450;
      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = 0;
      windSrc.connect(this.windFilter);
      this.windFilter.connect(this.windGain);
      this.windGain.connect(this.masterGain);
      windSrc.start();

      this.initialized = true;
    } catch {
      // Ignore Web Audio failures in headless environments
    }
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.45, this.ctx.currentTime, 0.03);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public silenceLoops(): void {
    if (!this.ctx || !this.gasGain || !this.windGain) return;
    const t = this.ctx.currentTime;
    this.gasGain.gain.setTargetAtTime(0, t, 0.04);
    this.windGain.gain.setTargetAtTime(0, t, 0.04);
  }

  public updateContinuous(gasIntensity: number, speedMs: number): void {
    if (!this.ctx || !this.gasGain || !this.gasFilter || !this.windGain || !this.windFilter) return;
    const t = this.ctx.currentTime;
    const clampedGas = Math.max(0, Math.min(1, gasIntensity));
    this.gasGain.gain.setTargetAtTime(clampedGas * 0.24, t, 0.04);
    this.gasFilter.frequency.setTargetAtTime(1900 + clampedGas * 1800, t, 0.05);

    const speedRatio = Math.max(0, Math.min(1, (speedMs - 14) / 52));
    this.windGain.gain.setTargetAtTime(speedRatio * 0.14, t, 0.08);
    this.windFilter.frequency.setTargetAtTime(320 + speedRatio * 1100, t, 0.08);
  }

  public playHookFire(): void {
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const pitchVar = 0.94 + Math.random() * 0.12;

    // Metallic anchor launch zip
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(1650 * pitchVar, t);
    osc.frequency.exponentialRampToValueAtTime(420 * pitchVar, t + 0.085);
    g.gain.setValueAtTime(0.16, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.095);

    // Metallic latch clack
    const clack = this.ctx.createOscillator();
    const cg = this.ctx.createGain();
    clack.type = 'triangle';
    clack.frequency.setValueAtTime(2600 * pitchVar, t + 0.045);
    clack.frequency.exponentialRampToValueAtTime(880, t + 0.11);
    cg.gain.setValueAtTime(0.14, t + 0.045);
    cg.gain.exponentialRampToValueAtTime(0.001, t + 0.115);
    clack.connect(cg);
    cg.connect(this.masterGain);
    clack.start(t + 0.045);
    clack.stop(t + 0.12);
  }

  public playSlash(isSpin: boolean): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const pitchVar = 0.92 + Math.random() * 0.16;

    // Blade steel air whoosh
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime((isSpin ? 3200 : 2100) * pitchVar, t);
    filter.frequency.exponentialRampToValueAtTime(620, t + (isSpin ? 0.24 : 0.15));
    filter.Q.value = isSpin ? 2.2 : 1.4;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(isSpin ? 0.34 : 0.22, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + (isSpin ? 0.26 : 0.16));
    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start(t);
    src.stop(t + 0.28);

    // Metallic blade ring
    const ring = this.ctx.createOscillator();
    const rg = this.ctx.createGain();
    ring.type = 'sine';
    ring.frequency.setValueAtTime((isSpin ? 1980 : 1480) * pitchVar, t);
    ring.frequency.exponentialRampToValueAtTime(isSpin ? 940 : 720, t + 0.16);
    rg.gain.setValueAtTime(0.11, t);
    rg.gain.exponentialRampToValueAtTime(0.001, t + 0.17);
    ring.connect(rg);
    rg.connect(this.masterGain);
    ring.start(t);
    ring.stop(t + 0.18);
  }

  public playNapeSever(devastating: boolean): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;

    // Deep kinetic impact punch
    const punch = this.ctx.createOscillator();
    const pg = this.ctx.createGain();
    punch.type = 'triangle';
    punch.frequency.setValueAtTime(devastating ? 220 : 170, t);
    punch.frequency.exponentialRampToValueAtTime(38, t + 0.24);
    pg.gain.setValueAtTime(devastating ? 0.55 : 0.38, t);
    pg.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
    punch.connect(pg);
    pg.connect(this.masterGain);
    punch.start(t);
    punch.stop(t + 0.27);

    // Steel sever gleam chime
    const notes = devastating ? [880, 1320, 1760] : [740, 1110];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const o = this.ctx.createOscillator();
      const og = this.ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(freq, t + idx * 0.035);
      og.gain.setValueAtTime(0.12, t + idx * 0.035);
      og.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.035 + 0.28);
      o.connect(og);
      og.connect(this.masterGain);
      o.start(t + idx * 0.035);
      o.stop(t + idx * 0.035 + 0.3);
    });

    // Titan evaporation steam burst
    const steam = this.ctx.createBufferSource();
    steam.buffer = this.noiseBuffer;
    const sf = this.ctx.createBiquadFilter();
    sf.type = 'highpass';
    sf.frequency.value = 1600;
    const sg = this.ctx.createGain();
    sg.gain.setValueAtTime(0.24, t + 0.04);
    sg.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
    steam.connect(sf);
    sf.connect(sg);
    sg.connect(this.masterGain);
    steam.start(t + 0.04);
    steam.stop(t + 0.58);
  }

  public playReload(): void {
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    // Metallic snap + slide shing!
    const freqs = [1120, 1840, 2480];
    freqs.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t + idx * 0.06);
      osc.frequency.exponentialRampToValueAtTime(f * 1.18, t + idx * 0.06 + 0.09);
      g.gain.setValueAtTime(0.14, t + idx * 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.06 + 0.11);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t + idx * 0.06);
      osc.stop(t + idx * 0.06 + 0.12);
    });
  }

  public playResupply(): void {
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      if (!this.ctx || !this.masterGain) return;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(f, t + i * 0.055);
      g.gain.setValueAtTime(0.13, t + i * 0.055);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.055 + 0.22);
      o.connect(g);
      g.connect(this.masterGain);
      o.start(t + i * 0.055);
      o.stop(t + i * 0.055 + 0.24);
    });
  }

  public playTitanRoar(isBoss: boolean): void {
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const base = isBoss ? 68 : 96;
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc2.type = 'square';
    osc.frequency.setValueAtTime(base * 1.35, t);
    osc.frequency.exponentialRampToValueAtTime(base * 0.72, t + 0.65);
    osc2.frequency.setValueAtTime(base * 1.01, t);
    osc2.frequency.exponentialRampToValueAtTime(base * 0.52, t + 0.65);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(620, t);
    filter.frequency.exponentialRampToValueAtTime(180, t + 0.65);

    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(isBoss ? 0.3 : 0.2, t + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.7);

    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc2.start(t);
    osc.stop(t + 0.72);
    osc2.stop(t + 0.72);
  }

  public playPlayerHurt(): void {
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.28);
    g.gain.setValueAtTime(0.36, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.32);
  }

  public playVictoryFanfare(): void {
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const chord = [293.66, 369.99, 440, 587.33, 739.99];
    chord.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(f, t + idx * 0.08);
      g.gain.setValueAtTime(0.16, t + idx * 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.08 + 0.85);
      o.connect(g);
      g.connect(this.masterGain);
      o.start(t + idx * 0.08);
      o.stop(t + idx * 0.08 + 0.9);
    });
  }

  public playDefeatSting(): void {
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const notes = [261.63, 233.08, 196.0, 146.83];
    notes.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sawtooth';
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.value = 520;
      o.frequency.setValueAtTime(f, t + idx * 0.16);
      g.gain.setValueAtTime(0.16, t + idx * 0.16);
      g.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.16 + 0.55);
      o.connect(filt);
      filt.connect(g);
      g.connect(this.masterGain);
      o.start(t + idx * 0.16);
      o.stop(t + idx * 0.16 + 0.6);
    });
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.initialized = false;
  }
}
