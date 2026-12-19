import type { GameEvent } from './engine';

const riffs: Record<GameEvent['kind'] | 'start' | 'over', number[]> = {
  start: [261, 392, 523], over: [349, 261, 155], block: [392, 659], pass: [680],
  'false-positive': [294, 233], breach: [150, 100], wide: [440, 554, 740],
  slow: [659, 523, 392], patch: [392, 523, 784],
};

export class ArcadeAudio {
  enabled = false;
  private context: AudioContext | undefined;
  private output: GainNode | undefined;

  unlock() {
    if (!this.enabled) return;
    try {
      if (!this.context) {
        this.context = new AudioContext();
        this.output = this.context.createGain();
        this.output.connect(this.context.destination);
      }
      if (this.output) this.output.gain.value = 1;
      if (this.context.state === 'suspended') void this.context.resume().catch(() => undefined);
    } catch { /* Audio is optional. */ }
  }

  mute() {
    if (this.output) this.output.gain.value = 0;
  }

  play(kind: keyof typeof riffs) {
    const ctx = this.context;
    if (!this.enabled || !ctx || !this.output) return;
    const output = this.output;
    const baseTime = ctx.currentTime;
    riffs[kind].forEach((frequency, index) => {
      const at = baseTime + index * .064;
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = kind === 'breach' ? 'triangle' : 'square';
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(kind === 'pass' ? .016 : .037, at);
      gain.gain.exponentialRampToValueAtTime(.001, at + .095);
      oscillator.connect(gain).connect(output);
      oscillator.start(at);
      oscillator.stop(at + .1);
    });
  }

  close() {
    if (this.context) void this.context.close().catch(() => undefined);
    this.context = undefined;
    this.output = undefined;
  }
}
