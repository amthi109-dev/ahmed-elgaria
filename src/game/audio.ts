/**
 * Procedural Web Audio synthesizer with authentic 3-beat gallop hoofbeats,
 * expressive jump effort vocalization + air whoosh + double landing hooves,
 * horse breathing/snorting, wind gusts, thunder-rumble, and towering storm roar.
 */
export class DesertAudio {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private stormSubGain: GainNode | null = null;
  private muted = false;
  private unlocked = false;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(m: boolean): void {
    this.muted = m;
    if (this.ctx) {
      if (this.windGain) this.windGain.gain.setTargetAtTime(m ? 0 : 0.03, this.ctx.currentTime, 0.1);
      if (this.stormSubGain) this.stormSubGain.gain.setTargetAtTime(m ? 0 : 0.02, this.ctx.currentTime, 0.1);
    }
  }

  public unlock(): void {
    if (this.unlocked) {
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
      this.unlocked = true;

      const sr = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, Math.floor(sr * 2.5), sr);
      const data = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < data.length; i++) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.06 * white) / 1.06;
        data[i] = white * 0.55 + last * 1.45;
      }
      this.noiseBuffer = buf;

      // Whipping desert wind layer
      const wSrc = this.ctx.createBufferSource();
      wSrc.buffer = buf;
      wSrc.loop = true;

      const wFilter = this.ctx.createBiquadFilter();
      wFilter.type = 'bandpass';
      wFilter.frequency.value = 340;
      wFilter.Q.value = 1.25;

      const wGain = this.ctx.createGain();
      wGain.gain.value = this.muted ? 0 : 0.035;

      wSrc.connect(wFilter);
      wFilter.connect(wGain);
      wGain.connect(this.ctx.destination);
      wSrc.start();

      // Deep chasing sandstorm roar layer
      const sSrc = this.ctx.createBufferSource();
      sSrc.buffer = buf;
      sSrc.loop = true;

      const sFilter = this.ctx.createBiquadFilter();
      sFilter.type = 'lowpass';
      sFilter.frequency.value = 155;

      const sGain = this.ctx.createGain();
      sGain.gain.value = this.muted ? 0 : 0.025;

      sSrc.connect(sFilter);
      sFilter.connect(sGain);
      sGain.connect(this.ctx.destination);
      sSrc.start();

      this.windFilter = wFilter;
      this.windGain = wGain;
      this.stormSubGain = sGain;
    } catch {
      // Ignore Web Audio failures in restricted environments
    }
  }

  public updateAmbience(stormDanger: number, speedRatio: number): void {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    if (this.windGain && this.windFilter) {
      const targetGain = 0.025 + speedRatio * 0.08 + stormDanger * 0.2;
      const targetFreq = 260 + speedRatio * 360 + stormDanger * 620;
      this.windGain.gain.setTargetAtTime(targetGain, t, 0.18);
      this.windFilter.frequency.setTargetAtTime(targetFreq, t, 0.18);
    }
    if (this.stormSubGain) {
      const subTarget = 0.035 + stormDanger * 0.3 + speedRatio * 0.03;
      this.stormSubGain.gain.setTargetAtTime(subTarget, t, 0.2);
    }
  }

  public playHoof(intensity: number, beatIndex: number, inWater = false): void {
    if (!this.ctx || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;
    const accent = beatIndex === 2 ? 1.25 : beatIndex === 0 ? 0.92 : 1.05;
    const vol = Math.min(0.32, (0.095 + intensity * 0.175) * accent);

    if (inWater) {
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1150 + Math.random() * 450, t);
      bp.frequency.exponentialRampToValueAtTime(520, t + 0.16);
      bp.Q.value = 0.9;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(vol * 0.9, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      n.connect(bp);
      bp.connect(g);
      g.connect(this.ctx.destination);
      n.start(t, Math.random() * 1.4, 0.2);
      return;
    }

    const thud = this.ctx.createOscillator();
    thud.type = 'triangle';
    const baseFreq = (beatIndex === 2 ? 84 : 102) + Math.random() * 18;
    thud.frequency.setValueAtTime(baseFreq, t);
    thud.frequency.exponentialRampToValueAtTime(34, t + 0.085);
    const tg = this.ctx.createGain();
    tg.gain.setValueAtTime(vol * 0.95, t);
    tg.gain.exponentialRampToValueAtTime(0.001, t + 0.095);
    thud.connect(tg);
    tg.connect(this.ctx.destination);
    thud.start(t);
    thud.stop(t + 0.1);

    const knock = this.ctx.createOscillator();
    knock.type = 'sine';
    knock.frequency.setValueAtTime(195 + Math.random() * 55 + beatIndex * 18, t);
    knock.frequency.exponentialRampToValueAtTime(68, t + 0.042);
    const kg = this.ctx.createGain();
    kg.gain.setValueAtTime(vol * 0.55, t);
    kg.gain.exponentialRampToValueAtTime(0.001, t + 0.048);
    knock.connect(kg);
    kg.connect(this.ctx.destination);
    knock.start(t);
    knock.stop(t + 0.055);

    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(880 + Math.random() * 380, t);
    f.Q.value = 0.85;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(vol * 0.42, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
    n.connect(f);
    f.connect(ng);
    ng.connect(this.ctx.destination);
    n.start(t, Math.random() * 1.6, 0.085);
  }

  public playHorseSnort(strength = 0.65): void {
    if (!this.ctx || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;

    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(520, t);
    f.frequency.exponentialRampToValueAtTime(190, t + 0.24);
    f.Q.value = 2.6;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.095 * strength, t + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);

    n.connect(f);
    f.connect(g);
    g.connect(this.ctx.destination);
    n.start(t, Math.random() * 1.4, 0.3);
  }

  /**
   * Expressive layered horse jump sound:
   *  - Rear-hoof sand launch push
   *  - Rising horse effort grunt/whinny burst
   *  - Air leap whoosh
   *  - Rider breathy shout/effort ("هيا!")
   */
  public playJump(): void {
    if (!this.ctx || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;

    // 1. Rear hoof push-off kick on sand
    this.playHoof(0.95, 2, false);

    // 2. Expressive rising horse effort vocalization
    const horse = this.ctx.createOscillator();
    horse.type = 'sawtooth';
    horse.frequency.setValueAtTime(240, t);
    horse.frequency.exponentialRampToValueAtTime(490, t + 0.14);
    horse.frequency.exponentialRampToValueAtTime(290, t + 0.32);

    const hBp = this.ctx.createBiquadFilter();
    hBp.type = 'bandpass';
    hBp.frequency.setValueAtTime(680, t);
    hBp.frequency.exponentialRampToValueAtTime(1120, t + 0.14);
    hBp.Q.value = 3.0;

    const hg = this.ctx.createGain();
    hg.gain.setValueAtTime(0.001, t);
    hg.gain.linearRampToValueAtTime(0.11, t + 0.035);
    hg.gain.exponentialRampToValueAtTime(0.001, t + 0.34);

    horse.connect(hBp);
    hBp.connect(hg);
    hg.connect(this.ctx.destination);
    horse.start(t);
    horse.stop(t + 0.36);

    // 3. Upward rushing air whoosh
    const air = this.ctx.createBufferSource();
    air.buffer = this.noiseBuffer;
    const af = this.ctx.createBiquadFilter();
    af.type = 'bandpass';
    af.frequency.setValueAtTime(320, t);
    af.frequency.exponentialRampToValueAtTime(1250, t + 0.22);
    af.Q.value = 1.6;
    const ag = this.ctx.createGain();
    ag.gain.setValueAtTime(0.001, t);
    ag.gain.linearRampToValueAtTime(0.12, t + 0.06);
    ag.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
    air.connect(af);
    af.connect(ag);
    ag.connect(this.ctx.destination);
    air.start(t, Math.random() * 1.1, 0.28);

    // 4. Subtle snort tail
    window.setTimeout(() => this.playHorseSnort(0.65), 60);
  }

  /**
   * Heavy double-beat sand landing impact scaled by fall velocity.
   */
  public playLand(strength = 1.0, inWater = false): void {
    if (!this.ctx || this.muted) return;
    const s = Math.min(1.2, Math.max(0.4, strength));
    this.playHoof(s, 0, inWater);
    window.setTimeout(() => this.playHoof(s * 0.95, 2, inWater), 58);
  }

  public playThunder(): void {
    if (!this.ctx || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(180, t);
    lp.frequency.exponentialRampToValueAtTime(62, t + 1.4);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.24, t + 0.06);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.6);
    n.connect(lp);
    lp.connect(g);
    g.connect(this.ctx.destination);
    n.start(t, 0, 1.7);
  }

  public playWhinny(happy = true): void {
    if (!this.ctx || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    const f0 = happy ? 580 : 460;
    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.exponentialRampToValueAtTime(f0 * 1.52, t + 0.14);
    osc.frequency.exponentialRampToValueAtTime(f0 * 0.72, t + 0.56);

    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 21;
    const lfoG = this.ctx.createGain();
    lfoG.gain.value = 28;
    lfo.connect(lfoG);
    lfoG.connect(osc.frequency);

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1100;
    bp.Q.value = 3.2;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.085, t + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.62);

    osc.connect(bp);
    bp.connect(g);
    g.connect(this.ctx.destination);
    osc.start(t);
    lfo.start(t);
    osc.stop(t + 0.64);
    lfo.stop(t + 0.64);
  }

  public playBump(): void {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(135, t);
    osc.frequency.exponentialRampToValueAtTime(38, t + 0.2);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.19, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.24);
  }

  public playBoost(): void {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    [392, 523.25, 659.25].forEach((fr, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      const s = t + i * 0.045;
      osc.frequency.setValueAtTime(fr, s);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, s);
      g.gain.linearRampToValueAtTime(0.11, s + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, s + 0.3);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(s);
      osc.stop(s + 0.32);
    });
  }

  public playCheckpoint(): void {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    [440, 554.37, 659.25].forEach((fr, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      const s = t + i * 0.06;
      osc.frequency.value = fr;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, s);
      g.gain.linearRampToValueAtTime(0.09, s + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, s + 0.42);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(s);
      osc.stop(s + 0.45);
    });
  }

  public playChime(victory: boolean): void {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const seq = victory
      ? [293.66, 369.99, 392.0, 440.0, 554.37, 587.33]
      : [293.66, 261.63, 220.0, 174.61];
    seq.forEach((fr, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      const s = t + i * 0.11;
      osc.frequency.setValueAtTime(fr, s);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, s);
      g.gain.linearRampToValueAtTime(0.11, s + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, s + 0.7);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(s);
      osc.stop(s + 0.72);
    });
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
