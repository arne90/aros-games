import { useState } from 'react';
import { Loader2, Shirt } from 'lucide-react';
import { AVATARS, COLORS, avatarIcon, colorChip } from '@/lib/avatars';
import { CharacterAvatar } from '@/lib/characters';
import type { Equip } from '@/lib/types';

interface Props {
  initialName: string;
  initialAvatar: string;
  initialColor: string;
  initialEquip?: Equip;
  mode: 'create' | 'join';
  joinCode: string;
  onJoinCodeChange: (v: string) => void;
  onSubmit: (profile: { name: string; avatar: string; color: string; equip: Equip }) => void;
  onOpenWardrobe: () => void;
  busy: boolean;
  error: string | null;
}

export function ProfileForm({
  initialName, initialAvatar, initialColor, initialEquip, mode, joinCode, onJoinCodeChange, onSubmit, onOpenWardrobe, busy, error,
}: Props) {
  const [name, setName] = useState(initialName);
  const [avatar, setAvatar] = useState(initialAvatar);
  const [color, setColor] = useState(initialColor);
  const equip = initialEquip;

  const canSubmit = mode === 'create' || joinCode.trim().length === 5;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!busy && canSubmit) onSubmit({ name: name.trim() || 'Player', avatar, color, equip: equip! });
      }}
      className="w-full max-w-md space-y-5"
    >
      {mode === 'join' && (
        <div>
          <label className="block text-sm font-medium text-slate-300 mb-1.5">Room code</label>
          <input
            value={joinCode}
            onChange={(e) => onJoinCodeChange(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5))}
            placeholder="XXXXX"
            className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-white text-center text-2xl font-mono tracking-[0.3em] uppercase focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
          />
        </div>
      )}

      <div className="flex gap-4 items-center bg-slate-900/60 border border-slate-700 rounded-xl p-3">
        <button onClick={onOpenWardrobe} className="shrink-0 hover:opacity-90 transition-opacity" title="Customize your character">
          {equip ? (
            <CharacterAvatar equip={equip} size={64} />
          ) : (
            <div className="w-16 h-16 rounded-xl bg-slate-800 flex items-center justify-center">
              <Shirt className="w-6 h-6 text-slate-500" />
            </div>
          )}
        </button>
        <div className="text-sm">
          <div className="text-slate-200 font-semibold">Your character</div>
          <button onClick={onOpenWardrobe} className="text-emerald-400 hover:text-emerald-300 text-xs">
            Open the wardrobe — buy looks with BTC
          </button>
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-slate-300 mb-1.5">Your handle</label>
        <input
          value={name}
          onChange={(e) => setName(e.target.value.slice(0, 20))}
          placeholder="zerocool"
          className="w-full bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-white placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-slate-300 mb-2">Avatar</label>
        <div className="grid grid-cols-4 gap-2">
          {AVATARS.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => setAvatar(a.id)}
              className={`flex flex-col items-center gap-1 py-3 rounded-xl border transition-all ${
                avatar === a.id
                  ? 'border-emerald-500 bg-emerald-500/10 ring-1 ring-emerald-500'
                  : 'border-slate-700 bg-slate-900 hover:border-slate-500'
              }`}
            >
              <a.icon className={`w-6 h-6 ${avatar === a.id ? 'text-emerald-400' : 'text-slate-400'}`} />
              <span className={`text-xs ${avatar === a.id ? 'text-emerald-300' : 'text-slate-500'}`}>{a.name}</span>
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-slate-300 mb-2">Signature color</label>
        <div className="flex gap-2 flex-wrap">
          {Object.entries(COLORS).map(([id, c]) => (
            <button
              key={id}
              type="button"
              aria-label={c.label}
              onClick={() => setColor(id)}
              className={`w-8 h-8 rounded-full ${c.chip} transition-transform ${
                color === id ? 'ring-2 ring-offset-2 ring-offset-slate-950 ring-white scale-110' : 'opacity-70 hover:opacity-100'
              }`}
            />
          ))}
        </div>
      </div>

      {error && (
        <div className="text-sm text-red-400 bg-red-500/10 border border-red-500/30 rounded-lg px-3 py-2">
          {error}
        </div>
      )}

      <button
        type="submit"
        disabled={busy || !canSubmit}
        className="w-full flex items-center justify-center gap-2 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 disabled:cursor-not-allowed text-slate-950 font-semibold rounded-xl px-4 py-3 transition-colors"
      >
        {busy && <Loader2 className="w-4 h-4 animate-spin" />}
        {mode === 'create' ? 'Create the room' : 'Join the room'}
      </button>
    </form>
  );
}

export function AvatarBadge({ avatar, color, size = 'md' }: { avatar: string; color: string; size?: 'sm' | 'md' | 'lg' }) {
  const Icon = avatarIcon(avatar);
  const sz = size === 'lg' ? 'w-12 h-12' : size === 'sm' ? 'w-7 h-7' : 'w-9 h-9';
  return (
    <div className={`${sz} rounded-full bg-slate-800 flex items-center justify-center ring-2 ${colorChip(color).replace('bg-', 'ring-')} shrink-0`}>
      <Icon className={`${size === 'lg' ? 'w-6 h-6' : size === 'sm' ? 'w-4 h-4' : 'w-5 h-5'} ${colorChip(color).replace('bg-', 'text-')}`} />
    </div>
  );
}
