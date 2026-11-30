// Harman Stüdyo Kurgu Ses Motoru (Web Audio API + Opsiyonel Özel 3-2-1 Sesi)

class StudioSoundEngine {
  private ctx: AudioContext | null = null;
  public enabled = true;
  private customCountdownUrl: string | null = null;
  private voiceClips: Partial<Record<string, string>> = {};
  private activeVoice: HTMLAudioElement | null = null;

  public setVoiceClips(clips: {
    ermanCelebrate?: string;
    ermanShocked?: string;
    htalksCelebrate?: string;
    htalksShocked?: string;
  }) {
    this.voiceClips = {
      'erman:celebrate': clips.ermanCelebrate,
      'erman:shocked': clips.ermanShocked,
      'htalks:celebrate': clips.htalksCelebrate,
      'htalks:shocked': clips.htalksShocked,
    };
  }

  public playVoiceReaction(side: 'erman' | 'htalks', mood: 'celebrate' | 'shocked'): boolean {
    if (!this.enabled) return false;
    const url = this.voiceClips[`${side}:${mood}`];
    if (!url) return false;
    try {
      if (this.activeVoice) {
        this.activeVoice.pause();
        this.activeVoice.currentTime = 0;
      }
      const audio = new Audio(url);
      audio.volume = 0.95;
      this.activeVoice = audio;
      audio.play().catch(() => {});
      return true;
    } catch {
      return false;
    }
  }

  private getContext(): AudioContext | null {
    if (!this.enabled) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setCustomCountdownAudio(url?: string) {
    this.customCountdownUrl = url || null;
  }

  public playCustomCountdownIfAvailable(): boolean {
    if (!this.enabled || !this.customCountdownUrl) return false;
    try {
      const audio = new Audio(this.customCountdownUrl);
      audio.volume = 0.9;
      audio.play().catch(() => {});
      return true;
    } catch {
      return false;
    }
  }

  public playBeat(step: 3 | 2 | 1) {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Punchy broadcast low-end kick + sharp synth tick
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const baseFreq = step === 3 ? 130 : step === 2 ? 155 : 195;
    osc.frequency.setValueAtTime(baseFreq * 1.6, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.16);

    gain.gain.setValueAtTime(0.45, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);

    // High rim tick
    const tick = ctx.createOscillator();
    const tickGain = ctx.createGain();
    tick.type = 'square';
    tick.frequency.setValueAtTime(step === 1 ? 1100 : 780, now);
    tickGain.gain.setValueAtTime(0.12, now);
    tickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    tick.connect(tickGain);
    tickGain.connect(ctx.destination);
    tick.start(now);
    tick.stop(now + 0.07);
  }

  public playSlamReveal() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Cinematic brassy drop + boom
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sawtooth';
    sub.frequency.setValueAtTime(160, now);
    sub.frequency.exponentialRampToValueAtTime(38, now + 0.45);
    subGain.gain.setValueAtTime(0.35, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(120, now + 0.45);

    sub.connect(filter);
    filter.connect(subGain);
    subGain.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 0.52);

    // Chord hit
    [523.25, 659.25, 783.99].forEach((freq) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(0.11, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      o.connect(g);
      g.connect(ctx.destination);
      o.start(now);
      o.stop(now + 0.37);
    });
  }

  public playBuzzer(side: 'erman' | 'htalks') {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(side === 'erman' ? 440 : 554.37, now);
    osc.frequency.setValueAtTime(side === 'erman' ? 587.33 : 739.99, now + 0.06);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  public playCorrect() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.065;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.2, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  public playWrong() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [220, 165].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      const t = now + idx * 0.12;
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.linearRampToValueAtTime(freq * 0.88, t + 0.16);
      gain.gain.setValueAtTime(0.18, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.22);
    });
  }

  public playLock() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.setValueAtTime(880, now + 0.05);
    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }
}

export const soundEngine = new StudioSoundEngine();
