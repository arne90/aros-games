import { Snapshot } from '@/lib/types';
import { themeOrDefault } from '@/lib/themes';
import { useEffect, useId, useRef, useState } from 'react';
import { Terminal, ScrollText, ChevronDown } from 'lucide-react';
import { narratorLine } from './TableFlair';

export function GameLog({ snapshot }: { snapshot: Snapshot }) {
  const t = themeOrDefault(snapshot.theme);
  const g = snapshot.game!;
  const [open, setOpen] = useState(false);
  const entriesId = useId();
  return (
    <div className={`${t.panel} border rounded-xl px-3 py-2`}>
      <button type="button" aria-expanded={open} aria-controls={open ? entriesId : undefined}
        onClick={() => setOpen((value) => !value)} className={`flex w-full items-center gap-2 py-1 text-left text-sm font-semibold ${t.text} hover:text-white`}>
        <Terminal className="size-4" aria-hidden="true" />
        {open ? 'Hide' : 'Show'} log ({g.log.length})
        <ChevronDown className={`ml-auto size-4 ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
      {open && <LogEntries snapshot={snapshot} id={entriesId} />}
    </div>
  );
}

function LogEntries({ snapshot, id }: { snapshot: Snapshot; id: string }) {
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
    <div ref={scrollRef} id={id} tabIndex={0} role="region" aria-label="Mainframe log entries" className="mt-1 max-h-[140px] space-y-0.5 break-words overflow-y-auto overscroll-contain font-mono text-xs leading-snug">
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
  );
}
