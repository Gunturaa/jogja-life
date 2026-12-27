class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private engineGain: GainNode | null = null;
  private engineOscMain: OscillatorNode | null = null;
  private engineOscSub: OscillatorNode | null = null;
  private initialized = false;

  unlock(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = 0.35;
      master.connect(ctx.destination);
      this.masterGain = master;

      // Pink-ish noise buffer for tropical rain ambience.
      const bufferSize = ctx.sampleRate * 2;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.950 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2 + white * 0.08) * 0.7;
      }

      const rainSource = ctx.createBufferSource();
      rainSource.buffer = noiseBuffer;
      rainSource.loop = true;

      const rainFilter = ctx.createBiquadFilter();
      rainFilter.type = 'bandpass';
      rainFilter.frequency.value = 1150;
      rainFilter.Q.value = 0.55;

      const rainGain = ctx.createGain();
      rainGain.gain.value = 0;
      rainSource.connect(rainFilter);
      rainFilter.connect(rainGain);
      rainGain.connect(master);
      rainSource.start();
      this.rainGain = rainGain;

      // Crisp 2-stroke RX-King exhaust synth (brighter harmonic buzz).
      const engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'bandpass';
      engineFilter.frequency.value = 340;
      engineFilter.Q.value = 1.4;

      const engineGain = ctx.createGain();
      engineGain.gain.value = 0;

      const oscMain = ctx.createOscillator();
      oscMain.type = 'sawtooth';
      oscMain.frequency.value = 68;

      const oscSub = ctx.createOscillator();
      oscSub.type = 'square';
      oscSub.frequency.value = 136;

      oscMain.connect(engineFilter);
      oscSub.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(master);

      oscMain.start();
      oscSub.start();

      this.engineOscMain = oscMain;
      this.engineOscSub = oscSub;
      this.engineGain = engineGain;
      this.initialized = true;
    } catch {
      // Browser blocked AudioContext creation; remain silent without crashing.
    }
  }

  update(options: {
    enabled: boolean;
    raining: boolean;
    riding: boolean;
    speedRatio: number;
  }): void {
    if (!this.initialized || !this.ctx || !this.masterGain || !this.rainGain || !this.engineGain) {
      return;
    }

    const now = this.ctx.currentTime;
    const masterTarget = options.enabled ? 0.36 : 0;
    this.masterGain.gain.setTargetAtTime(masterTarget, now, 0.08);

    const rainTarget = options.raining ? 0.34 : 0;
    this.rainGain.gain.setTargetAtTime(rainTarget, now, 0.25);

    const engineTarget = options.riding ? 0.14 + options.speedRatio * 0.12 : 0;
    this.engineGain.gain.setTargetAtTime(engineTarget, now, 0.08);

    if (this.engineOscMain && this.engineOscSub && options.riding) {
      const baseFreq = 64 + options.speedRatio * 155;
      this.engineOscMain.frequency.setTargetAtTime(baseFreq, now, 0.045);
      this.engineOscSub.frequency.setTargetAtTime(baseFreq * 2.02, now, 0.045);
    }
  }

  // Crisp Indonesian motorcycle horn ("tiin!") for RX-King (Key K).
  playHorn(enabled: boolean): void {
    if (!enabled) return;
    this.unlock();
    if (!this.ctx || !this.masterGain) return;

    const now = this.ctx.currentTime;
    const dur = 0.24;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.45, now + 0.015);
    gain.gain.setValueAtTime(0.42, now + dur - 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1100;
    filter.Q.value = 1.6;

    const osc1 = this.ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.value = 440;

    const osc2 = this.ctx.createOscillator();
    osc2.type = 'sawtooth';
    osc2.frequency.value = 554;

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + dur + 0.02);
    osc2.stop(now + dur + 0.02);
  }

  // Subtle turn-signal relay click.
  playBlinkTick(enabled: boolean, on: boolean): void {
    if (!enabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = on ? 920 : 680;
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.025);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.03);
  }

  // Pleasant two-note chime when earning cash or buying an item.
  playCashChime(enabled: boolean): void {
    if (!enabled) return;
    this.unlock();
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const notes = [880, 1318.5];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const start = now + idx * 0.075;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.22, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.22);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.24);
    });
  }

  // Warm gamelan-inspired pelog chord arpeggio for chapter & landmark discovery milestones.
  playSuccessChime(enabled: boolean): void {
    if (!enabled) return;
    this.unlock();
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const pelogNotes = [523.25, 587.33, 783.99, 1046.5];
    pelogNotes.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const start = now + idx * 0.085;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.24, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.36);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.38);
    });
  }
}

export const soundEngine = new SoundEngine();
