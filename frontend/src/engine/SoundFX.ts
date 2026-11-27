class SoundFX {
  private ctx: AudioContext | null = null;
  public muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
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

  private playTone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainVal = 0.08,
    delay = 0
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public jump(): void {
    this.playTone(260, 560, 0.11, 'sine', 0.06);
  }

  public skill(slot: 'Z' | 'X' | 'C' | 'V'): void {
    if (slot === 'Z') {
      this.playTone(420, 180, 0.09, 'sawtooth', 0.05);
    } else if (slot === 'X') {
      this.playTone(580, 160, 0.18, 'sawtooth', 0.07);
      this.playTone(760, 320, 0.14, 'triangle', 0.05, 0.04);
    } else if (slot === 'C') {
      this.playTone(240, 720, 0.28, 'sawtooth', 0.09);
      this.playTone(680, 120, 0.42, 'square', 0.07, 0.12);
      this.playTone(880, 440, 0.32, 'triangle', 0.06, 0.22);
    } else {
      // Buff V
      this.playTone(392, 523, 0.16, 'triangle', 0.08, 0);
      this.playTone(523, 659, 0.16, 'triangle', 0.08, 0.08);
      this.playTone(659, 784, 0.24, 'sine', 0.09, 0.16);
    }
  }

  public hit(isCrit: boolean): void {
    if (isCrit) {
      this.playTone(720, 220, 0.11, 'square', 0.055);
    } else {
      this.playTone(320, 120, 0.07, 'triangle', 0.045);
    }
  }

  public loot(): void {
    this.playTone(660, 990, 0.1, 'sine', 0.065);
    this.playTone(990, 1320, 0.12, 'sine', 0.055, 0.06);
  }

  public levelUp(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 1.02, 0.22, 'triangle', 0.09, idx * 0.09);
    });
  }

  public cubeRoll(): void {
    this.playTone(440, 880, 0.14, 'sine', 0.07, 0);
    this.playTone(554, 1108, 0.16, 'triangle', 0.06, 0.07);
  }

  public cubeJackpot(): void {
    const notes = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.5];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 1.01, 0.28, 'triangle', 0.1, idx * 0.075);
    });
  }
}

export const soundFX = new SoundFX();
