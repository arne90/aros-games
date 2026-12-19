import { useCallback, useEffect, useRef } from 'react';

const themes = {
  move: [[312, 0, .055]],
  coin: [[660, 0, .075], [990, .065, .13]],
  start: [[392, 0, .06], [588, .055, .065], [784, .115, .085]],
  secret: [[392, 0, .12], [523, .12, .12], [659, .24, .12], [1047, .36, .27]],
} satisfies Record<string, [number, number, number][]>;

export function useArcadeAudio(initialEnabled: boolean) {
  const enabled = useRef(initialEnabled);
  const audio = useRef<{ context: AudioContext; master: GainNode } | null>(null);

  const play = useCallback((sound: keyof typeof themes) => {
    if (!enabled.current) return;

    try {
      if (!audio.current) {
        const Audio = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Audio) return;
        const context = new Audio();
        const master = context.createGain();
        master.gain.value = .65;
        master.connect(context.destination);
        audio.current = { context, master };
      }

      const { context, master } = audio.current;
      const synthesize = () => {
        if (!enabled.current || context.state !== 'running') return;
        for (const [frequency, offset, duration] of themes[sound]) {
          const time = context.currentTime + offset;
          const oscillator = context.createOscillator();
          const envelope = context.createGain();
          oscillator.type = 'triangle';
          oscillator.frequency.value = frequency;
          envelope.gain.setValueAtTime(.001, time);
          envelope.gain.exponentialRampToValueAtTime(.19, time + .009);
          envelope.gain.exponentialRampToValueAtTime(.001, time + duration);
          oscillator.connect(envelope).connect(master);
          oscillator.start(time);
          oscillator.stop(time + duration);
        }
      };
      if (context.state === 'running') synthesize();
      else void context.resume().then(synthesize).catch(() => { /* audio is optional */ });
    } catch {
      // A missing or restricted Web Audio implementation never affects play.
    }
  }, []);

  const setAudioEnabled = useCallback((active: boolean) => {
    enabled.current = active;
    if (audio.current) audio.current.master.gain.value = active ? .65 : 0;
  }, []);

  useEffect(() => () => {
    if (audio.current) void audio.current.context.close().catch(() => { /* already closed */ });
    audio.current = null;
  }, []);

  return { play, setAudioEnabled };
}
