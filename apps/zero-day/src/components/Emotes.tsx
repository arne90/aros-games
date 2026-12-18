import { useEffect, useRef, useState } from 'react';
import { Smile } from 'lucide-react';

const EMOTES: { id: string; label: string; glyph: string }[] = [
  { id: 'skull', label: 'Dead', glyph: '💀' },
  { id: 'party', label: 'Nice', glyph: '🎉' },
  { id: 'thumbsup', label: 'Agreed', glyph: '👍' },
  { id: 'fire', label: 'Fire', glyph: '🔥' },
  { id: 'eyes', label: 'Suspicious', glyph: '👀' },
  { id: 'warning', label: 'Careful', glyph: '⚠️' },
  { id: 'laugh', label: 'LOL', glyph: '😂' },
  { id: 'shield', label: 'Trust me', glyph: '🛡️' },
];

interface Float {
  key: number;
  glyph: string;
  from: string;
}

export function EmoteBar({ onEmote, disabled = false }: { onEmote: (id: string) => void; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open]);
  useEffect(() => { if (disabled) setOpen(false); }, [disabled]);
  return (
    <div className="relative" ref={rootRef}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        disabled={disabled}
        className="p-2.5 rounded-xl border border-white/10 bg-black/30 text-slate-300 hover:bg-white/10 transition-colors disabled:cursor-not-allowed disabled:opacity-40"
        aria-label={disabled ? 'Reactions are off while you are locked out' : 'Send a reaction'}
        title={disabled ? 'Reactions are off while you are locked out' : undefined}
      >
        <Smile className="w-5 h-5" />
      </button>
      {open && !disabled && (
        <div className="absolute top-full right-0 mt-2 z-30 grid w-max grid-cols-[repeat(4,2.75rem)] gap-1 bg-slate-900 border border-slate-700 rounded-xl p-2 shadow-2xl">
          {EMOTES.map((e) => (
            <button
              key={e.id}
              type="button"
              onClick={() => { onEmote(e.id); setOpen(false); }}
              aria-label={e.label}
              className="flex size-11 items-center justify-center text-2xl leading-none rounded-lg hover:bg-white/10 transition-colors"
              title={e.label}
            >
              {e.glyph}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function EmoteFloats({ floats }: { floats: Float[] }) {
  return (
    // Top-right under the header, so on phones the floats never sit over the sticky action dock.
    <div className="pointer-events-none fixed top-16 right-4 z-40 flex flex-col gap-2 items-end sm:right-6">
      {floats.map((f) => (
        <div key={f.key} className="emote-float bg-slate-900/90 border border-white/20 rounded-full px-3 py-1.5 text-lg shadow-xl">
          {f.glyph} <span className="text-xs text-slate-300 ml-1">{f.from}</span>
        </div>
      ))}
    </div>
  );
}

export function useEmoteFloats(latest: { from: string; emoji: string } | null): Float[] {
  const [floats, setFloats] = useState<Float[]>([]);
  const counter = useRef(0);
  useEffect(() => {
    if (!latest) return;
    const em = EMOTES.find((e) => e.id === latest.emoji);
    if (!em) return;
    const key = counter.current++;
    setFloats((f) => [...f, { key, glyph: em.glyph, from: latest.from }]);
    const timer = setTimeout(() => {
      setFloats((f) => f.filter((x) => x.key !== key));
    }, 3200);
    return () => clearTimeout(timer);
  }, [latest]);
  return floats;
}
