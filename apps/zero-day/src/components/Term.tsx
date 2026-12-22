import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { GLOSSARY, type GlossaryId } from '@/lib/glossary';

export function Term({ id, children }: { id: GlossaryId; children: ReactNode }) {
  const definitionId = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLSpanElement>(null);
  const [position, setPosition] = useState<{ left: number; top: number; above: boolean } | null>(null);
  const entry = GLOSSARY[id];

  useEffect(() => {
    if (!position) return;
    function outside(e: PointerEvent) {
      if (e.target instanceof Node && !trigger.current?.contains(e.target) && !panel.current?.contains(e.target)) setPosition(null);
    }
    function escape(e: KeyboardEvent) {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      setPosition(null);
      trigger.current?.focus();
    }
    function scroll(e: Event) {
      if (e.target instanceof Node && panel.current?.contains(e.target)) return;
      setPosition(null);
    }
    const close = () => setPosition(null);
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('keydown', escape, true);
    window.addEventListener('scroll', scroll, true);
    window.addEventListener('resize', close);
    return () => {
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('keydown', escape, true);
      window.removeEventListener('scroll', scroll, true);
      window.removeEventListener('resize', close);
    };
  }, [position]);

  function toggle() {
    if (position) {
      setPosition(null);
      return;
    }
    const rect = trigger.current?.getBoundingClientRect();
    if (!rect) return;
    const gap = 8;
    const viewportWidth = document.documentElement.clientWidth;
    const width = Math.min(256, viewportWidth - gap * 2);
    const left = Math.max(gap, Math.min(rect.left + (rect.width - width) / 2, viewportWidth - width - gap));
    const above = window.innerHeight - rect.bottom < 160 && rect.top > window.innerHeight - rect.bottom;
    setPosition({ left, top: above ? rect.top - gap : rect.bottom + gap, above });
  }

  return (
    <>
      <button ref={trigger} type="button" className="zd-term" onClick={toggle} aria-expanded={Boolean(position)}
        aria-controls={position ? definitionId : undefined} aria-describedby={position ? definitionId : undefined}>
        {children}
      </button>
      {position && createPortal(
        <span ref={panel} id={definitionId} role="status" className="zd-term-popover" style={{
          left: position.left, top: position.top, transform: position.above ? 'translateY(-100%)' : undefined,
        }}>
          <strong>{entry.term}</strong>
          <span>{entry.definition}</span>
        </span>, trigger.current?.closest('[role="dialog"]') ?? document.body,
      )}
    </>
  );
}
