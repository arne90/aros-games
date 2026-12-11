import { Snapshot } from '@/lib/types';
import { themeOrDefault } from '@/lib/themes';
import { Terminal } from 'lucide-react';

export function GameLog({ snapshot }: { snapshot: Snapshot }) {
  const t = themeOrDefault(snapshot.theme);
  const g = snapshot.game!;
  return (
    <div className={`${t.panel} border rounded-2xl p-4`}>
      <div className={`flex items-center gap-2 text-xs uppercase tracking-widest ${t.textDim} mb-2`}>
        <Terminal className="w-3.5 h-3.5" />
        Mainframe log
      </div>
      <div className={`space-y-1 text-xs font-mono leading-relaxed max-h-48 overflow-y-auto`}>
        {g.log.map((line, i) => (
          <div key={i} className={t.textDim}>
            <span className={t.accent}>&gt;</span> {line}
          </div>
        ))}
      </div>
    </div>
  );
}
