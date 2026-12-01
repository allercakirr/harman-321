// Harman Stüdyo Kurgu Ses & Anında Türkçe Konuşma Motoru

export type SpeakerRole = 'referee' | 'erman' | 'htalks';

class StudioSoundEngine {
  private ctx: AudioContext | null = null;
  public enabled = true;
  private customCountdownUrl: string | null = null;
  private voiceClips: Partial<Record<string, string>> = {};
  private activeVoice: HTMLAudioElement | null = null;
  private cachedVoices: SpeechSynthesisVoice[] = [];
  private speakListener: ((role: SpeakerRole | null) => void) | null = null;

  constructor() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const load = () => {
        this.cachedVoices = window.speechSynthesis.getVoices();
      };
      load();
      window.speechSynthesis.onvoiceschanged = load;
    }
  }

  public onSpeakerChange(cb: (role: SpeakerRole | null) => void) {
    this.speakListener = cb;
  }

  private getContext(): AudioContext | null {
    if (!this.enabled) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private pickTurkishVoice(role: SpeakerRole): SpeechSynthesisVoice | null {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
    const voices = this.cachedVoices.length
      ? this.cachedVoices
      : window.speechSynthesis.getVoices();
    const trVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('tr'));
    if (!trVoices.length) return null;
    if (trVoices.length === 1) return trVoices[0];

    // Prefer distinct voices for Erman / HTalks / Referee when multiple TR voices exist
    const maleHint = trVoices.find((v) => /cem|tolga|emre|male|erkek|ahmet/i.test(v.name));
    if (role === 'erman' && maleHint) return maleHint;
    if (role === 'htalks') return trVoices[1] || trVoices[0];
    return trVoices[0];
  }

  public stopSpeech() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    this.speakListener?.(null);
  }

  public speakQuick(
    role: SpeakerRole,
    text: string,
    opts?: { interrupt?: boolean; rate?: number }
  ): Promise<void> {
    if (!this.enabled || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return Promise.resolve();
    }

    return new Promise((resolve) => {
      try {
        if (opts?.interrupt !== false) {
          window.speechSynthesis.cancel();
        }
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = 'tr-TR';
        const voice = this.pickTurkishVoice(role);
        if (voice) utter.voice = voice;

        // Distinct character vocal energy & cadence
        if (role === 'erman') {
          utter.pitch = 0.86;
          utter.rate = opts?.rate ?? 1.18;
        } else if (role === 'htalks') {
          utter.pitch = 1.06;
          utter.rate = opts?.rate ?? 1.24;
        } else {
          utter.pitch = 0.96;
          utter.rate = opts?.rate ?? 1.12;
        }
        utter.volume = 1;

        let finished = false;
        const done = () => {
          if (finished) return;
          finished = true;
          this.speakListener?.(null);
          resolve();
        };

        utter.onstart = () => this.speakListener?.(role);
        utter.onend = done;
        utter.onerror = done;

        // Safety fallback so UI never hangs if browser blocks TTS
        window.setTimeout(done, 2200);
        window.speechSynthesis.speak(utter);
      } catch {
        this.speakListener?.(null);
        resolve();
      }
    });
  }

  public speakClubReveal(ermanClubName: string, htalksClubName: string) {
    if (!this.enabled) return;
    this.speakQuick('erman', ermanClubName, { interrupt: true, rate: 1.2 }).then(() => {
      window.setTimeout(() => {
        this.speakQuick('htalks', htalksClubName, { interrupt: false, rate: 1.25 });
      }, 120);
    });
  }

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

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const baseFreq = step === 3 ? 130 : step === 2 ? 155 : 195;
    osc.frequency.setValueAtTime(baseFreq * 1.6, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.16);

    gain.gain.setValueAtTime(0.42, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);

    const tick = ctx.createOscillator();
    const tickGain = ctx.createGain();
    tick.type = 'square';
    tick.frequency.setValueAtTime(step === 1 ? 1100 : 780, now);
    tickGain.gain.setValueAtTime(0.11, now);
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

    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sawtooth';
    sub.frequency.setValueAtTime(160, now);
    sub.frequency.exponentialRampToValueAtTime(38, now + 0.42);
    subGain.gain.setValueAtTime(0.32, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(120, now + 0.42);

    sub.connect(filter);
    filter.connect(subGain);
    subGain.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 0.5);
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
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.22);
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
      const t = now + idx * 0.06;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.18, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.28);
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
      const t = now + idx * 0.11;
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.linearRampToValueAtTime(freq * 0.88, t + 0.15);
      gain.gain.setValueAtTime(0.16, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.2);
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
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.14);
  }
}

export const soundEngine = new StudioSoundEngine();
