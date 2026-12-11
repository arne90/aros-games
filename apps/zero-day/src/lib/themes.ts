export interface ThemeDef {
  id: string;
  name: string;
  bg: string;
  panel: string;
  panelBorder: string;
  text: string;
  textDim: string;
  accent: string;
  patchColor: string;
  patchText: string;
  exploitColor: string;
  exploitText: string;
}

export const THEMES: Record<string, ThemeDef> = {
  terminal: {
    id: 'terminal',
    name: 'Dark Terminal',
    bg: 'bg-[#05140c]',
    panel: 'bg-[#0a1f14]/80 border-emerald-900/60',
    panelBorder: 'border-emerald-900/60',
    text: 'text-emerald-100',
    textDim: 'text-emerald-500/80',
    accent: 'text-emerald-400',
    patchColor: 'bg-emerald-600',
    patchText: 'text-emerald-100',
    exploitColor: 'bg-red-700',
    exploitText: 'text-red-100',
  },
  grid: {
    id: 'grid',
    name: 'Neon Grid',
    bg: 'bg-[#0a0618]',
    panel: 'bg-[#160b2e]/80 border-fuchsia-500/30',
    panelBorder: 'border-fuchsia-500/30',
    text: 'text-fuchsia-50',
    textDim: 'text-fuchsia-300/70',
    accent: 'text-fuchsia-400',
    patchColor: 'bg-cyan-500',
    patchText: 'text-cyan-50',
    exploitColor: 'bg-rose-600',
    exploitText: 'text-rose-50',
  },
  server: {
    id: 'server',
    name: 'Server Room',
    bg: 'bg-[#0b1220]',
    panel: 'bg-[#101a2e]/80 border-slate-600/40',
    panelBorder: 'border-slate-600/40',
    text: 'text-slate-100',
    textDim: 'text-slate-400',
    accent: 'text-sky-400',
    patchColor: 'bg-sky-500',
    patchText: 'text-sky-50',
    exploitColor: 'bg-orange-600',
    exploitText: 'text-orange-50',
  },
  noir: {
    id: 'noir',
    name: 'Noir',
    bg: 'bg-[#111111]',
    panel: 'bg-[#1c1c1c]/85 border-zinc-700/60',
    panelBorder: 'border-zinc-700/60',
    text: 'text-zinc-100',
    textDim: 'text-zinc-500',
    accent: 'text-amber-400',
    patchColor: 'bg-zinc-200',
    patchText: 'text-zinc-900',
    exploitColor: 'bg-red-800',
    exploitText: 'text-red-50',
  },
};

export function themeOrDefault(id: string): ThemeDef {
  return THEMES[id] ?? THEMES.terminal;
}
