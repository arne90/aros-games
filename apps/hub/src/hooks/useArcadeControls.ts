import { useCallback, useEffect, useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import { games } from '../games';

const idleTime = 20_000;
const secretCode = 'neon';
const directions: Record<string, number | undefined> = {
  arrowleft: -1, arrowup: -1, a: -1, w: -1,
  arrowright: 1, arrowdown: 1, d: 1, s: 1,
};

export function useArcadeControls({ reducedMotion, insertCoin, revealSecret, moveSound }: {
  reducedMotion: boolean;
  insertCoin: () => void;
  revealSecret: () => void;
  moveSound: () => void;
}) {
  const [selected, setSelected] = useState(0);
  const [demoSlot, setDemoSlot] = useState<number | null>(null);
  const demo = useRef<number | null>(null);
  const current = useRef(0);
  const targets = useRef<(HTMLElement | null)[]>([]);
  const keys = useRef({ text: '', last: 0 });
  const taps = useRef({ count: 0, last: 0 });
  const touch = useRef<{ id: number; x: number; y: number } | null>(null);
  const suppressClick = useRef(0);

  const focusSlot = useCallback((index: number) => {
    current.current = index;
    setSelected(index);
  }, []);

  const move = useCallback((step: number, focus: boolean) => {
    const next = (current.current + step + games.length) % games.length;
    focusSlot(next);
    if (focus) targets.current[next]?.focus();
    moveSound();
  }, [focusSlot, moveSound]);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])')) return;
      const key = event.key.toLowerCase();

      if (!event.repeat && key.length === 1) {
        const now = performance.now();
        const text = (now - keys.current.last > 1600 ? key : keys.current.text + key).slice(-secretCode.length);
        keys.current = { text, last: now };
        if (text === secretCode) {
          keys.current.text = '';
          revealSecret();
          return;
        }
      }

      const inGrid = Boolean(target?.closest('[data-game-slot]'));
      const outsideControl = !inGrid && Boolean(target?.closest('a, button, summary, [tabindex]'));
      const preview = !inGrid ? demo.current : null;
      if (directions[key] !== undefined) {
        if (outsideControl && (key === 'arrowup' || key === 'arrowdown')) return;
        event.preventDefault();
        if (!event.repeat) {
          if (preview !== null) focusSlot(preview);
          move(directions[key], true);
        }
      } else if (key === 'c') {
        event.preventDefault();
        if (!event.repeat) insertCoin();
      } else if (key === 'enter' || key === ' ') {
        // Let Tab-reachable controls outside the game grid keep their native activation.
        if (outsideControl) return;
        event.preventDefault();
        if (!event.repeat) {
          if (preview !== null) focusSlot(preview);
          if (games[current.current].status === 'live') targets.current[current.current]?.click();
        }
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [focusSlot, insertCoin, move, revealSecret]);

  useEffect(() => {
    if (reducedMotion) return;
    let idle: number | undefined;
    let cycle: number | undefined;
    const show = (slot: number | null) => {
      demo.current = slot;
      setDemoSlot(slot);
    };
    const activity = () => {
      if (cycle !== undefined) {
        clearInterval(cycle);
        cycle = undefined;
        show(null);
      }
      clearTimeout(idle);
      if (!document.hidden) {
        idle = window.setTimeout(() => {
          const advance = () => show(((demo.current ?? current.current) + 1) % games.length);
          advance();
          cycle = window.setInterval(advance, 2400);
        }, idleTime);
      }
    };
    const events = ['keydown', 'pointerdown', 'pointermove', 'click', 'wheel', 'focusin', 'focus', 'blur'] as const;
    events.forEach((event) => window.addEventListener(event, activity, { passive: true }));
    document.addEventListener('visibilitychange', activity);
    activity();
    return () => {
      events.forEach((event) => window.removeEventListener(event, activity));
      document.removeEventListener('visibilitychange', activity);
      clearTimeout(idle);
      clearInterval(cycle);
      show(null);
    };
  }, [reducedMotion]);

  function tapLogo() {
    const now = performance.now();
    taps.current = { count: now - taps.current.last > 800 ? 1 : taps.current.count + 1, last: now };
    if (taps.current.count === 5) {
      taps.current.count = 0;
      revealSecret();
    }
  }

  function beginSwipe(event: PointerEvent) {
    suppressClick.current = 0;
    if (event.pointerType === 'touch' && event.isPrimary) {
      touch.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
    }
  }

  function endSwipe(event: PointerEvent) {
    const start = touch.current;
    if (!start || start.id !== event.pointerId) return;
    touch.current = null;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) >= 42 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      suppressClick.current = performance.now() + 450;
      move(dx < 0 ? 1 : -1, true);
    }
  }

  return {
    selected: reducedMotion ? selected : demoSlot ?? selected,
    attracting: !reducedMotion && demoSlot !== null,
    targets,
    focusSlot,
    tapLogo,
    swipe: {
      onPointerDown: beginSwipe,
      onPointerUp: endSwipe,
      onPointerCancel: () => { touch.current = null; },
    },
    suppressClick,
  };
}
