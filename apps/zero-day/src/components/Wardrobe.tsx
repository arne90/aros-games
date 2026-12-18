import { useRef, useState } from 'react';
import { ChevronDown, Coins, Lock, Shuffle, Sparkles, Trophy, X } from 'lucide-react';
import {
  AGES, BASES, DEFAULT_EQUIP, EYE_COLORS, FACE_OPTIONS, HAIR_COLORS, LOOK_PRESETS, OUTFIT_COLORS, SKINS,
} from '@/lib/characters';
import type { Equip, WalletData } from '@/lib/types';
import {
  ACHIEVEMENTS, canWear, CLOTHING_GRAPHICS, craftPriceOf, itemsByLayer, randomizeLook, RARITIES, RARITY_STYLE, type Item, type RandomizeScope,
} from '@/lib/cosmetics';
import { hasVisibleIris } from '@/lib/avatarSvg';
import { CharacterCard, CharacterTitle } from './CharacterCard';
import BlackMarket, { type CacheActions } from './BlackMarket';

interface Props extends CacheActions {
  equip: Equip;
  wallet: WalletData;
  onBuy: (itemId: string) => Promise<void>;
  onCraft: (itemId: string) => Promise<void>;
  onClose: () => void;
}

const TABS = [
  ['market', 'Black Market'], ['base', 'Developer'], ['body', 'Body'], ['face', 'Face'], ['hair', 'Hair'],
  ['head', 'Headgear'], ['eyes', 'Eyewear'], ['faceMark', 'Face Marks'],
  ['outfit', 'Outfit'], ['pattern', 'Patterns'], ['held', 'Holding'],
  ['flair', 'Flair'], ['achievements', 'Achievements'],
] as const;
const FACE_TABS = [
  ['eyeShape', 'Eyes'], ['brows', 'Brows'], ['mouth', 'Mouth'],
  ['beard', 'Beard'], ['makeup', 'Makeup'], ['earrings', 'Earrings'],
] as const;
const FLAIR_TABS = [
  ['frame', 'Frame'], ['title', 'Title'], ['glow', 'Glow'], ['backdrop', 'Backdrop'],
] as const;
const RANDOMIZE_CHOICES = [
  ['everything', 'Everything'], ['clothing', 'Clothing only'], ['face', 'Face only'],
] as const satisfies readonly (readonly [RandomizeScope, string])[];

type Tab = typeof TABS[number][0];
type TileItem = Omit<Item, 'layer'> & { layer: Item['layer'] | typeof FACE_TABS[number][0] };

export default function Wardrobe({ equip, wallet, onBuy, onCraft, onBuyCache, onOpenCache, onEquipChange, onClose }: Props) {
  const { owned, btc, bytes, stats, achievements } = wallet;
  const [tab, setTab] = useState<Tab>('base');
  const listRef = useRef<HTMLDivElement>(null);
  const [face, setFace] = useState<typeof FACE_TABS[number][0]>('eyeShape');
  const [flair, setFlair] = useState<typeof FLAIR_TABS[number][0]>('frame');
  const [pending, setPending] = useState<Equip | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<TileItem | null>(null);
  const [ownedOnly, setOwnedOnly] = useState(false);

  const currentLayer = tab === 'body' || tab === 'achievements' || tab === 'market' ? null : tab;
  const layer = currentLayer === 'face' ? face : currentLayer === 'flair' ? flair : currentLayer;
  const items = currentLayer === 'face'
    ? FACE_OPTIONS[face].map((option) => ({ ...option, layer: face, price: 0, rarity: 'common' as const }))
    : currentLayer === 'flair' ? itemsByLayer(flair)
      : currentLayer ? itemsByLayer(currentLayer) : [];
  const ownership = new Set(owned);
  const owns = (item: TileItem) => canWear(item, ownership);
  const wearableCount = items.filter(owns).length;
  const visibleItems = items.filter((item) => !ownedOnly || owns(item)).sort((a, b) => (
    Number(owns(b)) - Number(owns(a)) || RARITIES.indexOf(a.rarity) - RARITIES.indexOf(b.rarity) || a.price - b.price
  ));
  const shown = pending ?? (preview ? { ...equip, [preview.layer]: preview.id } : equip);
  const type = BASES.find((base) => base.id === shown.base) ?? BASES[0];
  const unlockLabel = (item: TileItem) => ACHIEVEMENTS.find((achievement) => achievement.id === item.unlock)?.label;

  function navigate<T>(set: (value: T) => void, value: T) {
    setPreview(null);
    setError(null);
    set(value);
    listRef.current?.scrollTo({ top: 0 });
  }

  async function save(next: Equip, acquire?: () => Promise<void>) {
    if (pending) return;
    setPending(next);
    setError(null);
    try {
      await acquire?.();
      await onEquipChange(next);
      setPreview(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save your look.');
    } finally {
      setPending(null);
    }
  }

  function randomize(scope: RandomizeScope) {
    void save(randomizeLook(equip, ownership, scope));
  }

  function select(item: TileItem) {
    if (pending) return;
    if (owns(item)) void save({ ...equip, [item.layer]: item.id });
    else {
      setPreview(item);
      setError(null);
    }
  }

  const swatches = (colorLayer: keyof Equip, label: string, colors: Record<string, string>) => (
    <ColorRow label={label} colors={colors} value={shown[colorLayer] ?? DEFAULT_EQUIP[colorLayer] ?? 'default'}
      onPick={(id) => void save({ ...equip, [colorLayer]: id })} />
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm sm:p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="wardrobe-heading"
        className="flex h-[100dvh] w-full flex-col overflow-hidden border-slate-700 bg-slate-900 shadow-2xl sm:h-[92vh] sm:max-w-6xl sm:rounded-3xl sm:border"
        onClick={(event) => event.stopPropagation()}>
        <header className="flex shrink-0 items-center justify-between border-b border-slate-800 px-4 py-3 sm:px-6">
          <h2 id="wardrobe-heading" className="text-lg font-bold text-white sm:text-xl">Your Hacker</h2>
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1.5 font-mono font-bold text-amber-400"><Coins className="h-4 w-4" />{btc} BTC</span>
            <button onClick={onClose} className="rounded-lg p-2 text-slate-400 hover:bg-white/10" aria-label="Close wardrobe"><X className="h-5 w-5" /></button>
          </div>
        </header>

        <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
          <aside className="flex shrink-0 items-center gap-4 border-b border-slate-800 bg-gradient-to-b from-slate-900 to-slate-950 p-3 sm:p-6 lg:w-[360px] lg:flex-col lg:border-b-0 lg:border-r xl:w-[420px]">
            <div className={`relative rounded-[26px] border-2 p-1.5 ${preview ? 'border-amber-500/70' : 'border-transparent'}`}>
              <CharacterCard equip={shown} size={320} animate live className="!h-28 !w-28 sm:!h-40 sm:!w-40 lg:!h-72 lg:!w-72 xl:!h-80 xl:!w-80" />
              {preview && <span className="absolute right-2 top-2 rounded border border-amber-500/40 bg-slate-950/90 px-1.5 py-0.5 text-[10px] uppercase tracking-widest text-amber-300">Preview</span>}
            </div>
            <div className="w-full min-w-0 flex-1 lg:flex-none lg:text-center">
              <div className="truncate text-base font-bold text-white sm:text-lg lg:text-2xl">{type.name}</div>
              <CharacterTitle title={shown.title} animate />
              <div className="truncate text-xs text-slate-400 sm:text-sm">{type.blurb}</div>
              {preview ? (
                <div className="mt-3 flex flex-wrap items-center gap-2 lg:justify-center">
                  <span className={`w-full text-[11px] font-semibold uppercase tracking-wide ${RARITY_STYLE[preview.rarity].text}`}>{RARITY_STYLE[preview.rarity].label}</span>
                  {owns(preview) ? (
                    <button disabled={pending !== null} onClick={() => void save({ ...equip, [preview.layer]: preview.id })}
                      className="cache-button cache-button-primary">Equip</button>
                  ) : preview.unlock ? (
                    <span className="flex items-center gap-1 rounded-lg border border-amber-500/30 px-2 py-1 text-xs text-amber-300"><Lock className="h-3 w-3" /> Unlock: {unlockLabel(preview)}</span>
                  ) : (
                    <>
                      <button disabled={pending !== null} onClick={() => navigate(setTab, 'market')} className="cache-button cache-button-primary">Find in caches</button>
                      <button disabled={pending !== null || bytes < craftPriceOf(preview.rarity)} onClick={() => void save({ ...equip, [preview.layer]: preview.id }, () => onCraft(preview.id))}
                        className="cache-button">Craft for {craftPriceOf(preview.rarity)} Bytes</button>
                      <button disabled={pending !== null || btc < preview.price} onClick={() => void save({ ...equip, [preview.layer]: preview.id }, () => onBuy(preview.id))}
                        className="cache-button" title="Premium direct purchase">Buy for {preview.price} BTC <span className="text-[10px] text-amber-200">(premium)</span></button>
                    </>
                  )}
                  <button disabled={pending !== null} onClick={() => setPreview(null)} className="rounded-xl border border-slate-700 px-3 py-2 text-xs text-slate-300 hover:text-white">Take it off</button>
                </div>
              ) : (
                <details className="relative z-10 mt-3 inline-block text-left"
                  onBlur={(event) => {
                    if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'Escape' && event.currentTarget.open) {
                      event.stopPropagation();
                      event.currentTarget.open = false;
                      event.currentTarget.querySelector('summary')?.focus();
                    }
                  }}>
                  <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 rounded-xl border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 [&::-webkit-details-marker]:hidden">
                    <Shuffle className="h-3.5 w-3.5" /> Randomize <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                  </summary>
                  <div className="absolute left-0 top-full mt-1 grid min-w-36 gap-0.5 rounded-xl border border-slate-700 bg-slate-900 p-1 shadow-xl">
                    {RANDOMIZE_CHOICES.map(([scope, label]) => (
                      <button key={scope} disabled={pending !== null} onClick={(event) => {
                        const menu = event.currentTarget.closest('details');
                        menu?.querySelector('summary')?.focus();
                        if (menu) menu.open = false;
                        randomize(scope);
                      }} className="rounded-lg px-3 py-2 text-left text-xs font-semibold text-slate-200 hover:bg-slate-800 disabled:opacity-40">
                        {label}
                      </button>
                    ))}
                  </div>
                </details>
              )}
              {error && <p role="alert" className="mt-2 rounded-lg border border-red-500/30 bg-red-500/10 px-2 py-1 text-xs text-red-400">{error}</p>}
            </div>
          </aside>

          <section className="flex min-h-0 min-w-0 flex-1 flex-col">
            <nav aria-label="Wardrobe categories" className="no-scrollbar flex shrink-0 gap-1.5 overflow-x-auto px-3 pb-2 pt-3 sm:px-6 lg:flex-wrap">
              {TABS.map(([key, label]) => <TabButton key={key} active={tab === key} onClick={() => navigate(setTab, key)}>{label}</TabButton>)}
            </nav>
            {tab === 'face' && <nav aria-label="Face layers" className="no-scrollbar mx-3 mb-2 flex shrink-0 gap-1 overflow-x-auto rounded-xl bg-slate-800/60 p-1 sm:mx-6">
              {FACE_TABS.map(([key, label]) => <TabButton key={key} active={face === key} onClick={() => navigate(setFace, key)}>{label}</TabButton>)}
            </nav>}
            {tab === 'flair' && <nav aria-label="Flair layers" className="mx-3 mb-2 flex shrink-0 gap-1 overflow-x-auto rounded-xl bg-slate-800/60 p-1 sm:mx-6">
              {FLAIR_TABS.map(([key, label]) => <TabButton key={key} active={flair === key} onClick={() => navigate(setFlair, key)}>{label}</TabButton>)}
            </nav>}

            <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto px-3 pb-4 sm:px-6">
              {layer === 'hair' && swatches('hairTint', 'Hair color', HAIR_COLORS)}
              {layer === 'hair' && shown.head !== 'none' && (
                <p className="mb-3 text-[11px] text-slate-400">Headwear may cover your hair on the preview. Thumbnails below show each hairstyle without it.</p>
              )}
              {layer === 'beard' && swatches('beardTint', 'Beard color', HAIR_COLORS)}
              {layer === 'outfit' && swatches('outfitTint', 'Outfit color', OUTFIT_COLORS)}
              {layer === 'outfit' && equip.outfit === 'graphictee' && !preview && (
                <div className="mb-3 flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 text-xs text-slate-400">Shirt graphic</span>
                  {CLOTHING_GRAPHICS.map((id) => (
                    <button key={id} aria-pressed={(shown.clothingGraphic ?? 'skull') === id} onClick={() => void save({ ...equip, clothingGraphic: id })}
                      className="rounded-lg border border-slate-600 bg-slate-800 px-2 py-1 text-xs capitalize text-slate-300 aria-pressed:bg-emerald-500 aria-pressed:text-slate-950">
                      {formatOption(id)}
                    </button>
                  ))}
                </div>
              )}
              {tab === 'market' ? <BlackMarket wallet={wallet} equip={equip} onBuyCache={onBuyCache} onOpenCache={onOpenCache} onEquipChange={onEquipChange} />
                : tab === 'achievements' ? <AchievementsPanel stats={stats} achievements={achievements} /> : tab === 'body' ? (
                <div className="space-y-4">
                  <div>
                    <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-slate-200"><Sparkles className="h-4 w-4 text-emerald-400" /> Body type</h3>
                    <div className="grid max-w-md grid-cols-2 gap-2">
                      {LOOK_PRESETS.map((preset) => (
                        <button key={preset.id} onClick={() => void save({ ...equip, ...preset.equip })} aria-pressed={equip.body === preset.id}
                          className={`flex items-center gap-3 rounded-2xl border p-2 text-left ${equip.body === preset.id ? 'border-emerald-500 bg-emerald-500/10' : 'border-slate-700 hover:border-emerald-500/60'}`}>
                          <CharacterCard equip={{ ...equip, ...preset.equip }} size={56} /> <span className="text-sm font-semibold text-slate-200">{preset.name}</span>
                        </button>
                      ))}
                    </div>
                    <p className="mt-1.5 text-[11px] text-slate-500">Sets a matching free starting look. Every hairstyle, beard and outfit still works with both.</p>
                  </div>
                  {swatches('skin', 'Skin tone', SKINS)}
                  <div className="max-w-md">
                    <div className="mb-2 flex items-baseline justify-between">
                      <h3 className="text-sm font-semibold text-slate-200">Age</h3>
                      <span className="font-mono text-sm text-emerald-300">{AGES[Number(shown.age ?? '0')]?.name}</span>
                    </div>
                    <div className="flex flex-wrap gap-1" role="group" aria-label="Age">
                      {AGES.map((age) => <TabButton key={age.id} active={shown.age === age.id} onClick={() => void save({ ...equip, age: age.id })}>{age.name}</TabButton>)}
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <span className="text-xs text-slate-400">{wearableCount} of {items.length} wearable</span>
                    <button onClick={() => { setPreview(null); setOwnedOnly((value) => !value); listRef.current?.scrollTo({ top: 0 }); }} aria-pressed={ownedOnly}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${ownedOnly ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-300'}`}>
                      Owned only
                    </button>
                  </div>
                  {visibleItems.length === 0 && <p className="my-5 text-sm text-slate-400">No wearable items in this category yet.</p>}
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 sm:gap-3 xl:grid-cols-5">
                    {visibleItems.map((item) => (
                      <Tile key={item.id} item={item} equip={item.layer === 'hair' ? { ...shown, head: 'none' } : shown} owned={owns(item)} active={shown[item.layer] === item.id}
                        disabled={pending !== null} unlockLabel={unlockLabel(item)} onClick={() => select(item)} />
                    ))}
                  </div>
                  {layer === 'eyeShape' && (
                    <div className="mt-3">
                      {swatches('eyeColor', 'Eye color', { default: '#262626', ...EYE_COLORS,
                        heterochromia: `linear-gradient(90deg, ${EYE_COLORS[shown.eyeColorLeft ?? ''] ?? EYE_COLORS.cyan} 50%, ${EYE_COLORS[shown.eyeColorRight ?? ''] ?? EYE_COLORS.amber} 50%)`,
                      })}
                      {shown.eyeColor === 'heterochromia' && <>
                        {swatches('eyeColorLeft', 'Left eye (on screen)', EYE_COLORS)}
                        {swatches('eyeColorRight', 'Right eye (on screen)', EYE_COLORS)}
                      </>}
                      {!hasVisibleIris(shown.eyeShape ?? 'default') && (
                        <p className="text-[11px] text-slate-400">This eye shape has no visible iris, so eye color won’t show.</p>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>

            <footer className="shrink-0 border-t border-slate-800 px-4 py-2.5 text-center text-[11px] text-slate-400 sm:text-xs">
              Try locked items before buying. Complete games to earn BTC and unlock new looks.
            </footer>
          </section>
        </div>
      </div>
    </div>
  );
}

function TabButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: string }) {
  return <button onClick={onClick} aria-pressed={active} className={`shrink-0 rounded-xl px-3 py-1.5 text-sm font-semibold ${active ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}`}>{children}</button>;
}

function Tile({ item, equip, active, owned, disabled, unlockLabel, onClick }: {
  item: TileItem; equip: Equip; active: boolean; owned: boolean; disabled: boolean; unlockLabel?: string; onClick: () => void;
}) {
  const rarity = RARITY_STYLE[item.rarity];
  return (
    <button disabled={disabled} onClick={onClick} aria-pressed={active}
      className={`relative flex min-w-0 flex-col items-center rounded-2xl border p-2 text-center ${rarity.tile} ${active ? 'bg-white/10 ring-1 ring-white/60' : 'bg-slate-950/40 hover:bg-white/5'}`}>
      {!owned && <Lock className="absolute right-2 top-2 z-10 h-3.5 w-3.5 text-amber-400" aria-hidden="true" />}
      <CharacterCard equip={{ ...equip, [item.layer]: item.id }} size={96} className="mb-1.5 aspect-square !h-auto !w-full max-w-[96px]" />
      <span className="w-full break-words text-xs font-semibold text-slate-200 sm:text-sm">{item.name}</span>
      <span className={`text-[10px] uppercase tracking-wide ${rarity.text}`}>{rarity.label}</span>
      <span className="mt-0.5 text-[11px] text-slate-400">
        {owned ? (item.price === 0 && !item.unlock ? 'Free' : 'Owned') : item.unlock ? `Unlock: ${unlockLabel}` : `${item.price} BTC`}
      </span>
    </button>
  );
}

function formatOption(id: string) {
  return id === 'default' ? 'Natural' : id.replace(/([a-z])([A-Z0-9])/g, '$1 $2');
}

function ColorRow({ label, colors, value, onPick }: {
  label: string; colors: Record<string, string>; value: string; onPick: (id: string) => void;
}) {
  return (
    <div className="mb-3 rounded-2xl border border-slate-700/70 bg-slate-800/50 px-3 py-2.5" role="group" aria-label={label}>
      <p className="mb-2 text-[11px] uppercase tracking-widest text-slate-400">{label}</p>
      <div className="flex flex-wrap gap-2">
        {Object.entries(colors).map(([id, color]) => (
          <button key={id} onClick={() => onPick(id)} title={formatOption(id)} aria-label={`${label}: ${formatOption(id)}`}
            aria-pressed={value === id}
            className="h-8 w-8 rounded-full border-2 border-slate-600 hover:scale-110 aria-pressed:ring-2 aria-pressed:ring-white"
            style={{ background: color }} />
        ))}
      </div>
    </div>
  );
}

function AchievementsPanel({ stats, achievements }: Pick<WalletData, 'stats' | 'achievements'>) {
  return (
    <div className="space-y-2">
      <h3 className="flex items-center gap-2 text-sm font-bold text-amber-200"><Trophy className="h-4 w-4" /> Career achievements</h3>
      {ACHIEVEMENTS.map((achievement) => {
        const complete = achievements?.includes(achievement.id) ?? false;
        const count = Math.min(stats?.[achievement.stat] ?? 0, achievement.target);
        return (
          <div key={achievement.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-700 bg-slate-950/40 p-3">
            <div>
              <p className="text-sm font-semibold text-slate-200">{achievement.label}</p>
              <p className="text-xs text-slate-400">{achievement.description}</p>
            </div>
            <span className={`shrink-0 font-mono text-xs ${complete ? 'text-emerald-300' : 'text-slate-400'}`}>{complete ? 'Unlocked' : `${count}/${achievement.target}`}</span>
          </div>
        );
      })}
    </div>
  );
}
