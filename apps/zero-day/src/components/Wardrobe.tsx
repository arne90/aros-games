import { useState, type ReactNode } from 'react';
import { X, Coins, Lock, Sparkles } from 'lucide-react';
import {
  CharacterAvatar, SKINS, HAIR_COLORS, OUTFIT_COLORS, BASES, AGES, LOOK_PRESETS,
  HAIR_STYLES, HEADGEAR, EYEWEAR, OUTFITS, HELD_ITEMS, FACE_OPTIONS, type FaceLayer,
} from '@/lib/characters';
import type { Equip } from '@/lib/types';
import { CATALOG, FREE_ITEMS, priceOf } from '@/lib/cosmetics';
import { isHeadgearHidden } from '@/lib/avatarSvg';

interface Props {
  equip: Equip;
  owned: string[];
  btc: number;
  onBuy: (itemId: string) => Promise<void>;
  onEquipChange: (equip: Equip) => void;
  onClose: () => void;
}

type ShopLayer = 'base' | 'hair' | 'head' | 'eyes' | 'outfit' | 'held';
type Tab = ShopLayer | 'body' | FaceLayer;

const TABS: { key: Tab; label: string }[] = [
  { key: 'base', label: 'Developer' },
  { key: 'body', label: 'Body' },
  { key: 'eyeShape', label: 'Face' },
  { key: 'hair', label: 'Hair' },
  { key: 'head', label: 'Headgear' },
  { key: 'eyes', label: 'Eyewear' },
  { key: 'outfit', label: 'Outfit' },
  { key: 'held', label: 'Holding' },
];

const FACE_TABS: { key: FaceLayer; label: string }[] = [
  { key: 'eyeShape', label: 'Eyes' },
  { key: 'brows', label: 'Brows' },
  { key: 'mouth', label: 'Mouth' },
  { key: 'beard', label: 'Beard' },
  { key: 'makeup', label: 'Makeup' },
  { key: 'earrings', label: 'Earrings' },
];

const SHOP_ITEMS: Record<ShopLayer, string[]> = {
  base: BASES.map((b) => b.id),
  hair: HAIR_STYLES,
  head: HEADGEAR,
  eyes: EYEWEAR,
  outfit: OUTFITS,
  held: HELD_ITEMS,
};

const isFaceLayer = (k: Tab): k is FaceLayer => k in FACE_OPTIONS;
const isShopLayer = (k: Tab): k is ShopLayer => k in SHOP_ITEMS;

const TILE_AVATAR = '!w-full !h-auto aspect-square max-w-[96px]';

export function Wardrobe({ equip, owned, btc, onBuy, onEquipChange, onClose }: Props) {
  const [tab, setTab] = useState<Tab>('base');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Locked items are previewed on the character but never saved.
  const [preview, setPreview] = useState<{ layer: ShopLayer; id: string } | null>(null);
  const [ownedOnly, setOwnedOnly] = useState(false);

  const shown: Equip = preview ? { ...equip, [preview.layer]: preview.id } : equip;
  const owns = (id: string) => owned.includes(id) || FREE_ITEMS.has(id);
  const type = BASES.find((b) => b.id === shown.base) ?? BASES[0];
  const close = () => { setPreview(null); onClose(); };
  const update = (patch: Partial<Equip>) => { setPreview(null); onEquipChange({ ...equip, ...patch }); };

  const switchTab = (k: Tab) => { setPreview(null); setTab(k); };

  const select = (layer: ShopLayer, id: string) => {
    if (owns(id)) update({ [layer]: id });
    else setPreview({ layer, id });
  };

  const buy = async () => {
    if (!preview) return;
    setBusy(preview.id);
    setError(null);
    try {
      await onBuy(preview.id);
      update({ [preview.layer]: preview.id });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Purchase failed.');
    } finally {
      setBusy(null);
    }
  };

  const previewPrice = preview ? priceOf(preview.id) : 0;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center sm:p-4" onClick={close}>
      <div
        className="bg-slate-900 sm:border border-slate-700 w-full h-[100dvh] sm:h-[92vh] sm:max-w-6xl sm:rounded-3xl flex flex-col overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-center justify-between px-4 sm:px-6 py-3 border-b border-slate-800 shrink-0">
          <h2 className="text-lg sm:text-xl font-bold text-white">Your Hacker</h2>
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1.5 text-amber-400 font-mono font-bold">
              <Coins className="w-4 h-4" />
              {btc} BTC
            </span>
            <button onClick={close} className="p-2 rounded-lg hover:bg-white/10 text-slate-400 transition-colors" aria-label="Close">
              <X className="w-5 h-5" />
            </button>
          </div>
        </header>

        <div className="flex-1 min-h-0 flex flex-col lg:flex-row">
          {/* Preview */}
          <aside className="shrink-0 lg:w-[380px] xl:w-[440px] border-b lg:border-b-0 lg:border-r border-slate-800 bg-gradient-to-b from-slate-900 to-slate-950 p-3 sm:p-6 flex lg:flex-col items-center gap-4 lg:gap-5">
            <div className={`relative rounded-[28px] p-1.5 border-2 transition-colors ${preview ? 'border-amber-500/70' : 'border-transparent'}`}>
              <CharacterAvatar equip={shown} size={320} className="!w-28 !h-28 sm:!w-40 sm:!h-40 lg:!w-72 lg:!h-72 xl:!w-80 xl:!h-80 transition-all" />
              {preview && (
                <span className="absolute top-2 right-2 text-[10px] uppercase tracking-widest text-amber-300 bg-slate-950/90 rounded px-1.5 py-0.5 border border-amber-500/40">
                  preview
                </span>
              )}
            </div>
            <div className="flex-1 lg:flex-none min-w-0 lg:text-center w-full">
              <div className="text-white font-bold text-base sm:text-lg lg:text-2xl truncate">{type.name}</div>
              <div className="text-slate-400 text-xs sm:text-sm truncate">{type.blurb}</div>
              <div className="text-slate-500 text-xs mt-1">{AGES.find((a) => a.id === (shown.age ?? '0'))?.name}</div>
              {isHeadgearHidden(shown.hair, shown.head) && (
                <div className="text-[11px] text-slate-400 mt-1">Your headwear is hidden under this hairstyle's head covering.</div>
              )}
              {preview && (
                <div className="flex gap-2 mt-3 lg:justify-center">
                  <button
                    onClick={buy}
                    disabled={busy !== null || btc < previewPrice}
                    className="flex items-center justify-center gap-1.5 bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 text-xs sm:text-sm font-bold rounded-xl px-3 sm:px-4 py-2 transition-colors"
                  >
                    <Coins className="w-4 h-4" />
                    Buy for {previewPrice} BTC
                  </button>
                  <button
                    onClick={() => setPreview(null)}
                    className="text-xs sm:text-sm text-slate-300 hover:text-white border border-slate-700 hover:border-slate-500 rounded-xl px-3 py-2 transition-colors"
                  >
                    Take it off
                  </button>
                </div>
              )}
              {error && (
                <div className="mt-2 text-xs text-red-400 bg-red-500/10 border border-red-500/30 rounded-lg px-2.5 py-1.5">{error}</div>
              )}
            </div>
          </aside>

          {/* Options */}
          <section className="flex-1 min-h-0 flex flex-col">
            <nav className="shrink-0 flex gap-1.5 overflow-x-auto px-3 sm:px-6 pt-3 pb-2 no-scrollbar">
              {TABS.map((l) => {
                const active = tab === l.key || (l.key === 'eyeShape' && isFaceLayer(tab));
                return (
                  <button
                    key={l.key}
                    onClick={() => switchTab(l.key)}
                    className={`shrink-0 px-3.5 py-2 rounded-xl text-sm font-semibold transition-colors ${
                      active ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {l.label}
                  </button>
                );
              })}
            </nav>

            {isFaceLayer(tab) && (
              <div className="shrink-0 mx-3 sm:mx-6 mb-2 flex gap-1 overflow-x-auto p-1 bg-slate-800/60 rounded-xl no-scrollbar">
                {FACE_TABS.map((f) => (
                  <button
                    key={f.key}
                    onClick={() => setTab(f.key)}
                    className={`flex-1 shrink-0 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      tab === f.key ? 'bg-slate-950 text-emerald-300' : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            )}

            <div className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-6 pb-4">
              {(tab === 'hair' || tab === 'beard' || tab === 'outfit') && !preview && (
                <ColorRow
                  label={tab === 'hair' ? 'Hair color' : tab === 'beard' ? 'Beard color' : 'Outfit color'}
                  colors={tab === 'outfit' ? OUTFIT_COLORS : HAIR_COLORS}
                  value={(tab === 'hair' ? equip.hairTint : tab === 'beard' ? equip.beardTint : equip.outfitTint) ?? ''}
                  onPick={(id) => update(tab === 'hair' ? { hairTint: id } : tab === 'beard' ? { beardTint: id } : { outfitTint: id })}
                />
              )}

              {isShopLayer(tab) && (
                <div className="flex items-center justify-between gap-3 mb-3">
                  <span className="text-xs text-slate-500">
                    {SHOP_ITEMS[tab].filter(owns).length} of {SHOP_ITEMS[tab].length} owned
                  </span>
                  <div className="flex p-1 bg-slate-800/70 rounded-xl text-xs font-semibold" role="group" aria-label="Filter items">
                    {([['All items', false], ['Owned only', true]] as const).map(([label, value]) => (
                      <button
                        key={label}
                        onClick={() => { setPreview(null); setOwnedOnly(value); }}
                        aria-pressed={ownedOnly === value}
                        className={`px-3 py-1.5 rounded-lg transition-colors ${ownedOnly === value ? 'bg-slate-950 text-emerald-300' : 'text-slate-400 hover:text-slate-200'}`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {tab === 'body' ? (
                <BodyPanel equip={equip} onChange={update} />
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-4 xl:grid-cols-5 gap-2 sm:gap-3">
                  {isFaceLayer(tab)
                    ? FACE_OPTIONS[tab].map((opt) => {
                      const isWorn = (equip[tab] ?? FACE_OPTIONS[tab][0].id) === opt.id;
                      return (
                        <Tile key={opt.id} state={isWorn ? 'worn' : 'owned'} onClick={() => update({ [tab]: opt.id })}
                          equip={{ ...equip, [tab]: opt.id }} name={opt.name} footer={<span className="text-slate-500">free</span>} />
                      );
                    })
                    : isShopLayer(tab) && SHOP_ITEMS[tab].filter((id) => !ownedOnly || owns(id)).map((id) => {
                      const it = CATALOG.find((c) => c.id === id && c.layer === tab);
                      if (!it) return null;
                      const isOwned = owns(it.id);
                      const isPreviewing = preview?.id === it.id;
                      const isWorn = !preview && equip[tab] === it.id;
                      const def = tab === 'base' ? BASES.find((b) => b.id === it.id) : undefined;
                      return (
                        <Tile
                          key={it.id}
                          state={isWorn ? 'worn' : isPreviewing ? 'preview' : isOwned ? 'owned' : 'locked'}
                          disabled={busy === it.id}
                          onClick={() => select(tab, it.id)}
                          equip={{ ...equip, [tab]: it.id }}
                          name={it.name}
                          sub={def?.blurb}
                          footer={isOwned ? (
                            <span className="text-slate-500">owned</span>
                          ) : (
                            <span className={`flex items-center gap-0.5 font-mono ${btc >= it.price ? 'text-amber-400' : 'text-red-400'}`}>
                              <Coins className="w-3 h-3" />{it.price} BTC
                            </span>
                          )}
                        />
                      );
                    })}
                </div>
              )}
            </div>

            <footer className="shrink-0 border-t border-slate-800 px-4 sm:px-6 py-2.5 text-[11px] sm:text-xs text-slate-500 text-center">
              Tap a locked item to try it on. Win a game for 100 BTC, or earn 25 BTC just for playing.
            </footer>
          </section>
        </div>
      </div>
    </div>
  );
}

function Tile({ state, onClick, equip, name, sub, footer, disabled }: {
  state: 'worn' | 'preview' | 'owned' | 'locked';
  onClick: () => void;
  equip: Equip;
  name: string;
  sub?: string;
  footer: ReactNode;
  disabled?: boolean;
}) {
  const ring = {
    worn: 'border-emerald-500 bg-emerald-500/10',
    preview: 'border-amber-500 bg-amber-500/10',
    owned: 'border-slate-700 hover:border-slate-500 hover:-translate-y-0.5',
    locked: 'border-slate-800 bg-slate-900/60 hover:border-slate-600 hover:-translate-y-0.5',
  }[state];
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`relative flex flex-col items-center p-2 rounded-2xl border text-center transition-all ${ring}`}
    >
      {state === 'locked' && <Lock className="absolute top-2 right-2 w-3.5 h-3.5 text-amber-500 z-10" />}
      <div className="w-full flex items-center justify-center bg-slate-950/50 rounded-xl mb-1.5 overflow-hidden">
        <CharacterAvatar equip={equip} size={96} className={TILE_AVATAR} />
      </div>
      <div className={`text-xs sm:text-sm font-semibold w-full truncate ${state === 'worn' ? 'text-emerald-300' : state === 'preview' ? 'text-amber-300' : 'text-slate-200'}`}>
        {name}
      </div>
      {sub && <div className="text-[10px] sm:text-[11px] text-slate-500 w-full truncate">{sub}</div>}
      <div className="text-[11px] mt-0.5">{footer}</div>
    </button>
  );
}

function ColorRow({ label, colors, value, onPick }: {
  label: string;
  colors: Record<string, string>;
  value: string;
  onPick: (id: string) => void;
}) {
  return (
    <div className="flex items-center gap-3 flex-wrap mb-3 bg-slate-800/50 border border-slate-700/70 rounded-2xl px-3 py-2.5">
      <span className="text-[11px] uppercase tracking-widest text-slate-400">{label}</span>
      <div className="flex gap-2 flex-wrap">
        {Object.entries(colors).map(([id, hex]) => (
          <button
            key={id}
            onClick={() => onPick(id)}
            className={`w-7 h-7 rounded-full border-2 transition-transform hover:scale-110 ${value === id ? 'border-white scale-110' : 'border-slate-600'}`}
            style={{ backgroundColor: hex }}
            aria-label={`${label} ${id}`}
          />
        ))}
      </div>
      <span className="text-[10px] text-slate-500 ml-auto">always free</span>
    </div>
  );
}

function BodyPanel({ equip, onChange }: { equip: Equip; onChange: (patch: Partial<Equip>) => void }) {
  const age = Number(equip.age ?? 0);
  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-sm font-semibold text-slate-200 mb-2 flex items-center gap-1.5">
          <Sparkles className="w-4 h-4 text-emerald-400" /> Body type
        </h3>
        <div className="grid grid-cols-2 gap-2 sm:gap-3 max-w-md">
          {LOOK_PRESETS.map((p) => (
            <button
              key={p.id}
              onClick={() => onChange(p.equip)}
              aria-pressed={(equip.body ?? 'm') === p.id}
              className={`flex items-center gap-3 p-2 rounded-2xl border transition-colors text-left ${(equip.body ?? 'm') === p.id ? 'border-emerald-500 bg-emerald-500/10' : 'border-slate-700 hover:border-emerald-500/60 hover:bg-emerald-500/5'}`}
            >
              <CharacterAvatar equip={{ ...equip, ...p.equip }} size={64} className="!w-14 !h-14 sm:!w-16 sm:!h-16" />
              <span className="text-sm font-semibold text-slate-200">{p.name}</span>
            </button>
          ))}
        </div>
        <p className="text-[11px] text-slate-500 mt-1.5">Changes body shape, lashes and brows, and sets a matching free starting look. Every hairstyle, beard and outfit still works with both.</p>
      </div>

      <div>
        <h3 className="text-sm font-semibold text-slate-200 mb-2">Skin tone</h3>
        <div className="flex gap-2.5 flex-wrap">
          {Object.entries(SKINS).map(([id, hex]) => (
            <button
              key={id}
              onClick={() => onChange({ skin: id })}
              className={`w-10 h-10 sm:w-11 sm:h-11 rounded-full border-2 transition-transform hover:scale-110 ${equip.skin === id ? 'border-white scale-110 ring-2 ring-emerald-500/60' : 'border-slate-600'}`}
              style={{ backgroundColor: hex }}
              aria-label={`Skin ${id.replace('tone', 'tone ')}`}
            />
          ))}
        </div>
      </div>

      <div className="max-w-md">
        <div className="flex items-baseline justify-between mb-2">
          <h3 className="text-sm font-semibold text-slate-200">Age</h3>
          <span className="text-sm font-mono text-emerald-300">{AGES[age]?.name}</span>
        </div>
        <input
          type="range"
          min={0}
          max={AGES.length - 1}
          step={1}
          value={age}
          onChange={(e) => onChange({ age: e.target.value })}
          className="w-full accent-emerald-500 cursor-pointer"
          aria-label="Age"
        />
        <div className="flex justify-between text-[10px] text-slate-500 mt-1">
          <span>younger</span><span>more wrinkles</span>
        </div>
      </div>
    </div>
  );
}
