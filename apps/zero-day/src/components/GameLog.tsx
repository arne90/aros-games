import { Snapshot } from '@/lib/types';
import { themeOrDefault } from '@/lib/themes';
import { useEffect, useRef } from 'react';
import { Terminal, ScrollText } from 'lucide-react';
import { narratorLine } from './TableFlair';

export function GameLog({ snapshot }: { snapshot: Snapshot }) {
  const t = themeOrDefault(snapshot.theme);
  const g = snapshot.game!;
  const scrollRef = useRef<HTMLDivElement>(null);
  // The server caps the log, so a new entry can arrive without changing its length.
  const logKey = JSON.stringify(g.log);
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [logKey]);
  return (
    <div className={`${t.panel} border rounded-xl px-3 py-2`}>
      <div className={`flex items-center gap-2 text-xs uppercase tracking-widest ${t.textDim} mb-1`}>
        <Terminal className="w-3.5 h-3.5" />
        Mainframe log
      </div>
      <div ref={scrollRef} tabIndex={0} role="region" aria-label="Mainframe log entries" className={`h-[140px] space-y-0.5 text-xs font-mono leading-snug overflow-y-auto overscroll-contain`}>
        {g.log.map((line, i) => {
          const story = narratorLine(line, g.narration);
          return story !== null ? (
            <div key={i} className="flex items-start gap-1.5 text-violet-200/90">
              <ScrollText className="mt-0.5 h-3 w-3 shrink-0 text-violet-300" aria-hidden="true" />
              <span><span className="font-bold uppercase tracking-wide text-violet-300">Narrator:</span> <em>{story}</em></span>
            </div>
          ) : (
            <div key={i} className={t.textDim}>
              <span className={t.accent}>&gt;</span> {line}
            </div>
          );
        })}
      </div>
    </div>
  );
}
