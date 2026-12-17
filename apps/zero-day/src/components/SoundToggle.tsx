import { useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { isMuted, setMuted } from '@/lib/sfx';

export function SoundToggle({ className = '', showLabel = false }: { className?: string; showLabel?: boolean }) {
  const [muted, updateMuted] = useState(isMuted);
  return (
    <button
      type="button"
      aria-label="Mute sound"
      aria-pressed={muted}
      title={muted ? 'Unmute sound' : 'Mute sound'}
      onClick={() => { setMuted(!muted); updateMuted(!muted); }}
      className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border p-2.5 hover:bg-white/5 ${className}`}
    >
      {muted ? <VolumeX className="w-5 h-5" aria-hidden="true" /> : <Volume2 className="w-5 h-5" aria-hidden="true" />}
      {showLabel && <span className="text-sm">Sound {muted ? 'off' : 'on'}</span>}
    </button>
  );
}
