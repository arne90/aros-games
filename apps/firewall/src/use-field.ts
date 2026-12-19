import { useEffect, useRef } from 'react';
import { ArcadeAudio } from './game/audio';
import { createGame, stepGame, WIDTH, type GameState } from './game/engine';
import { drawField, type RenderEffect } from './game/render';

export type Phase = 'title' | 'playing' | 'paused' | 'over';
export type Hud = Pick<GameState, 'score' | 'combo' | 'multiplier' | 'integrity' | 'wideLeft' | 'slowLeft'> & { elapsed: number };

function snapshot(game: GameState): Hud {
  const { score, combo, multiplier, integrity, wideLeft, slowLeft, elapsed } = game;
  return { score, combo, multiplier, integrity, wideLeft: Math.ceil(wideLeft), slowLeft: Math.ceil(slowLeft), elapsed: Math.floor(elapsed) };
}

const sameHud = (prev: Hud | undefined, next: Hud) => prev &&
  prev.score === next.score && prev.combo === next.combo && prev.multiplier === next.multiplier &&
  prev.integrity === next.integrity && prev.wideLeft === next.wideLeft && prev.slowLeft === next.slowLeft && prev.elapsed === next.elapsed;

export function useField(onHud: (hud: Hud) => void, onPhase: (phase: Phase) => void, onEnd: (hud: Hud) => void) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const audio = useRef(new ArcadeAudio());
  const play = useRef<() => void>(() => undefined);
  const pause = useRef<() => void>(() => undefined);
  const resume = useRef<() => void>(() => undefined);
  const callbacks = useRef({ onHud, onPhase, onEnd });
  useEffect(() => { callbacks.current = { onHud, onPhase, onEnd }; }, [onHud, onPhase, onEnd]);

  useEffect(() => {
    const node = canvas.current;
    const ctx = node?.getContext('2d');
    if (!node || !ctx) return;
    const speaker = audio.current;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const keys = new Set<string>();
    let pointer: number | null = null;
    let target: number | null = null;
    let game: GameState | null = null;
    let effects: RenderEffect[] = [];
    let phase: Phase = 'title';
    let frame = 0;
    let last: number | undefined;
    let hud: Hud | undefined;
    let dpr = 0;

    function setPhase(next: Phase) {
      phase = next;
      callbacks.current.onPhase(next);
    }

    function paint() { drawField(ctx!, game, effects, motion.matches); }

    function resize() {
      const rect = node!.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 3);
      node!.width = Math.max(1, Math.round(rect.width * dpr));
      node!.height = Math.max(1, Math.round(rect.height * dpr));
      paint();
    }

    function clearInput() {
      keys.clear();
      if (pointer !== null && node!.hasPointerCapture(pointer)) node!.releasePointerCapture(pointer);
      pointer = null;
      target = null;
    }

    function tick(now: number) {
      if (!game || phase !== 'playing') return;
      if (dpr !== Math.min(window.devicePixelRatio || 1, 3)) resize();
      const dt = last === undefined ? 0 : (now - last) / 1000;
      last = now;
      const left = keys.has('arrowleft') || keys.has('a');
      const right = keys.has('arrowright') || keys.has('d');
      const direction = right === left ? 0 : right ? 1 : -1;
      const events = stepGame(game, dt, { direction, targetX: target });
      effects = effects.filter(({ born }) => game!.elapsed - born < .75);
      for (const event of events) {
        effects.push({ ...event, born: game.elapsed });
        speaker.play(event.kind);
      }
      const next = snapshot(game);
      if (!sameHud(hud, next)) { hud = next; callbacks.current.onHud(next); }
      paint();
      if (game.ended) {
        clearInput();
        speaker.play('over');
        setPhase('over');
        callbacks.current.onEnd(next);
      } else {
        frame = requestAnimationFrame(tick);
      }
    }

    function startFrame() {
      last = undefined;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(tick);
    }

    play.current = () => {
      clearInput();
      speaker.unlock();
      speaker.play('start');
      game = createGame();
      effects = [];
      hud = snapshot(game);
      callbacks.current.onHud(hud);
      paint();
      setPhase('playing');
      startFrame();
    };
    pause.current = () => {
      if (phase !== 'playing') return;
      clearInput();
      cancelAnimationFrame(frame);
      setPhase('paused');
    };
    resume.current = () => {
      if (phase !== 'paused') return;
      speaker.unlock();
      setPhase('playing');
      startFrame();
    };

    const movement = ['arrowleft', 'arrowright', 'a', 'd'];
    function keyDown(event: KeyboardEvent) {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const key = event.key.toLowerCase();
      if (key === 'p' || key === 'escape') {
        if (phase !== 'playing' && phase !== 'paused') return;
        event.preventDefault();
        if (!event.repeat) (phase === 'playing' ? pause : resume).current();
      } else if (phase === 'playing' && movement.includes(key)) {
        event.preventDefault();
        target = null;
        keys.add(key);
      }
    }
    function keyUp(event: KeyboardEvent) { keys.delete(event.key.toLowerCase()); }
    function blur() { pause.current(); }
    function visibility() { if (document.hidden) blur(); }
    function aim(event: PointerEvent) {
      const rect = node!.getBoundingClientRect();
      target = ((event.clientX - rect.left) / rect.width) * WIDTH;
    }
    function pointerDown(event: PointerEvent) {
      if (phase !== 'playing' || pointer !== null || event.button !== 0) return;
      pointer = event.pointerId;
      node!.setPointerCapture(pointer);
      aim(event);
    }
    function pointerMove(event: PointerEvent) { if (event.pointerId === pointer) aim(event); }
    function pointerEnd(event: PointerEvent) { if (event.pointerId === pointer) pointer = null; }

    const observer = new ResizeObserver(resize);
    observer.observe(node);
    window.addEventListener('keydown', keyDown);
    window.addEventListener('keyup', keyUp);
    window.addEventListener('blur', blur);
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', visibility);
    motion.addEventListener('change', paint);
    node.addEventListener('pointerdown', pointerDown);
    node.addEventListener('pointermove', pointerMove);
    node.addEventListener('lostpointercapture', pointerEnd);
    resize();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('keydown', keyDown);
      window.removeEventListener('keyup', keyUp);
      window.removeEventListener('blur', blur);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', visibility);
      motion.removeEventListener('change', paint);
      node.removeEventListener('pointerdown', pointerDown);
      node.removeEventListener('pointermove', pointerMove);
      node.removeEventListener('lostpointercapture', pointerEnd);
      speaker.close();
    };
  }, []);

  return { canvas, audio, play, pause, resume };
}
