import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useGameIdentity } from '@/lib/useGameIdentity';
import { isGameApiConfigured } from '@/lib/gameApi';
import { loadSession, saveSession, clearSession, loadWalletId, loadHandle, saveHandle, readInvite, clearInvite, replaceGuestWallet } from '@/lib/session';
import { callGame, callGameNoSession, callWallet, fetchSnapshot, GameApiError } from '@/lib/api';
import { mergeSnapshot, pollDelay } from '@/lib/snapshotSync';
import { Session, Snapshot, WalletData, Equip, SettingsChange } from '@/lib/types';
import { SoundToggle } from '@/components/SoundToggle';
import { useAudioUnlock, useGameSfx } from '@/lib/sfx';
import { AccountBar } from '@/components/AccountBar';
import { ProfileForm } from '@/components/ProfileForm';
import { HowToPlay } from '@/components/HowToPlay';
import { GameTable } from '@/components/GameTable';
import { Lobby, LobbyHeading } from '@/components/Lobby';
import { Footer } from '@/components/Footer';
import { Terminal, BookOpen, Coins, Shirt, Bot, LockKeyhole } from 'lucide-react';
import { CACHE_TIERS, type CacheTier } from '@/lib/cosmetics';
import { mergeEquip } from '@/lib/characters';

import { ChunkErrorBoundary } from '@/components/ChunkErrorBoundary';
const Wardrobe = lazy(() => import('@/components/Wardrobe'));
const BlackMarket = lazy(() => import('@/components/BlackMarket'));
type MarketEntry = 'browse' | 'encrypted';

type Screen = 'home' | 'create' | 'join' | 'room';

interface EmoteEvent {
  from: string;
  emoji: string;
  at?: number;
}

function isRoomUnavailable(error: unknown) {
  return error instanceof GameApiError && (error.status === 403 || error.status === 404);
}

export default function App() {
  const { user, loading: authLoading } = useGameIdentity();
  const [session, setSession] = useState<Session | null>(() => loadSession());
  const [screen, setScreen] = useState<Screen>(session ? 'room' : 'home');
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [joinCode, setJoinCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [showRules, setShowRules] = useState(false);
  const closeRules = useCallback(() => setShowRules(false), []);
  const [latestEmote, setLatestEmote] = useState<EmoteEvent | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [profile, setProfile] = useState(() => ({ name: loadHandle() }));
  const [walletState, setWalletState] = useState<{ key: string; data: WalletData } | null>(null);
  const [noticeError, setNoticeError] = useState<string | null>(null);
  const [walletError, setWalletError] = useState(false);
  const [showWardrobe, setShowWardrobe] = useState(false);
  const [market, setMarket] = useState<MarketEntry | null>(null);
  const [walletRetry, setWalletRetry] = useState(0);
  const [practice, setPractice] = useState(false);
  const [botRetry, setBotRetry] = useState(0);
  const currentSession = useRef(session);
  const requestSequence = useRef(0);
  const appliedSequence = useRef(0);
  const lastEmoteAt = useRef<number | null>(null);
  // Last applied server revision, plus how many polls in a row came back unchanged.
  const lastRev = useRef<string | undefined>(undefined);
  const quietPolls = useRef(0);
  const latestSnapshot = useRef<Snapshot | null>(null);

  useAudioUnlock();
  useGameSfx(snapshot);

  const walletId = loadWalletId(user?.uid);
  const accountUid = user && !user.isAnonymous ? user.uid : null;
  const walletKey = accountUid ? `account:${accountUid}` : walletId;
  const wallet = walletState?.key === walletKey ? walletState.data : null;
  const setWallet = (data: WalletData | null) => setWalletState(data ? { key: walletKey, data } : null);
  const defaultName = wallet?.displayName || user?.displayName?.trim().split(/\s+/)[0] || profile.name;
  const roomError = connectionError ?? error;

  // Redeem only after auth is settled and before a room can be created with this wallet.
  const inRoom = screen === 'room';
  useEffect(() => {
    if (inRoom || authLoading) return;
    if (!isGameApiConfigured) {
      setWalletState({ key: walletKey, data: { btc: 0, owned: [], equipped: mergeEquip(null),
        caches: { leaked: 0, encrypted: 0, blackbox: 0, zeroday: 0 }, bytes: 0, pity: 0, history: [], cacheTiers: CACHE_TIERS } });
      return;
    }
    let cancelled = false;
    setWalletError(false);
    async function load() {
      const ref = accountUid ? readInvite() : null;
      try {
        const data = ref
          ? await callWallet(walletId, 'redeem_invite', { ref }, accountUid)
          : await callWallet(walletId, 'wallet', {}, accountUid);
        if (ref) clearInvite(ref);
        if (!cancelled) setWalletState({ key: walletKey, data });
      } catch (e) {
        if (cancelled) return;
        if (!accountUid && e instanceof GameApiError && e.status === 409) {
          replaceGuestWallet(user?.uid, walletId);
          setWalletRetry((n) => n + 1);
        } else {
          setWalletError(true);
        }
      }
    }
    void load();
    return () => { cancelled = true; };
  }, [walletId, walletKey, accountUid, user?.uid, inRoom, authLoading, walletRetry]);

  const applySnapshot = useCallback((s: Session, snap: Snapshot & Record<string, unknown>, sequence: number) => {
    if (currentSession.current !== s || sequence < appliedSequence.current) return;
    appliedSequence.current = sequence;
    const emote = snap.latestEmote as EmoteEvent | undefined;
    const at = emote?.from && typeof emote.at === 'number' ? emote.at : 0;
    if (lastEmoteAt.current !== null && emote && at > lastEmoteAt.current) {
      setLatestEmote(emote);
    }
    lastEmoteAt.current = Math.max(lastEmoteAt.current ?? 0, at);
    lastRev.current = typeof snap.rev === 'string' ? snap.rev : undefined;
    // Any full update (poll or own move) means the table is active again.
    quietPolls.current = 0;
    // Merge outside the state updater so the poll scheduler sees the new snapshot immediately.
    const merged = mergeSnapshot(latestSnapshot.current as (Snapshot & Record<string, unknown>) | null, snap);
    latestSnapshot.current = merged;
    setSnapshot(merged);
    setConnectionError(null);
  }, []);

  const refreshOnce = useCallback(async (s: Session) => {
    const sequence = ++requestSequence.current;
    try {
      const res = await fetchSnapshot(s, lastRev.current);
      if ('unchanged' in res) {
        if (currentSession.current !== s || sequence < appliedSequence.current) return;
        appliedSequence.current = sequence;
        quietPolls.current += 1;
        setConnectionError(null);
        return;
      }
      applySnapshot(s, res, sequence);
    } catch (e) {
      if (currentSession.current !== s || sequence < appliedSequence.current) return;
      appliedSequence.current = sequence;
      // A kicked player or deleted room can no longer accept a leave action.
      // Show the connection fallback so the player can discard the invalid session.
      if (isRoomUnavailable(e)) { setSnapshot(null); latestSnapshot.current = null; lastRev.current = undefined; }
      setConnectionError(e instanceof Error ? e.message : 'Lost connection to the room.');
    }
  }, [applySnapshot]);

  // One snapshot request at a time: a refresh asked for while one is loading waits for it,
  // then fetches once more so callers (e.g. after a lobby action) still see the newest state.
  const inFlightRefresh = useRef<Promise<void> | null>(null);
  const refreshAgain = useRef(false);
  const refresh = useCallback(async (s: Session): Promise<void> => {
    if (inFlightRefresh.current) {
      refreshAgain.current = true;
      return inFlightRefresh.current;
    }
    const run = (async () => {
      do {
        refreshAgain.current = false;
        await refreshOnce(s);
      } while (refreshAgain.current && currentSession.current === s);
    })();
    inFlightRefresh.current = run;
    try { await run; } finally { inFlightRefresh.current = null; }
  }, [refreshOnce]);

  // Poll while in a room and the tab is visible: one request at a time, faster when it's your move.
  useEffect(() => {
    if (!session || !isGameApiConfigured) return;
    let timer: number | undefined;
    let inFlight = false;
    let stopped = false;
    const schedule = () => {
      window.clearTimeout(timer);
      if (!stopped) timer = window.setTimeout(tick, pollDelay(latestSnapshot.current, quietPolls.current));
    };
    async function tick() {
      if (stopped) return;
      if (document.hidden || inFlight) { schedule(); return; }
      inFlight = true;
      try { await refresh(session!); } finally { inFlight = false; schedule(); }
    }
    const wake = () => { quietPolls.current = 0; void tick(); };
    lastRev.current = undefined;
    quietPolls.current = 0;
    void tick();
    window.addEventListener('focus', wake);
    document.addEventListener('visibilitychange', wake);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      window.removeEventListener('focus', wake);
      document.removeEventListener('visibilitychange', wake);
    };
  }, [session, refresh]);

  function enterRoom(s: Session, name: string) {
    saveSession(s);
    currentSession.current = s;
    lastEmoteAt.current = null;
    saveHandle(name);
    setProfile({ name });
    setSession(s);
    setScreen('room');
  }

  function exitRoom() {
    clearSession();
    currentSession.current = null;
    setSession(null);
    setSnapshot(null);
    latestSnapshot.current = null;
    lastRev.current = undefined;
    setLatestEmote(null);
    setError(null);
    setConnectionError(null);
    setScreen('home');
  }

  async function handleCreate(p: { name: string; equip: Equip }) {
    setBusy(true);
    setError(null);
    try {
      const res = await callGameNoSession('create', { ...p, walletId }, accountUid);
      const s: Session = { token: res.token, playerId: res.playerId, code: res.code };
      if (practice) {
        try {
          await callGame(s, 'add_bots', { count: 4 });
        } catch (e) {
          setError(e instanceof Error ? e.message : 'Could not add practice bots.');
        }
      }
      enterRoom(s, p.name);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }

  async function handleAddBots(count: number) {
    if (!session) return;
    setBusy(true);
    setError(null);
    try {
      await callGame(session, 'add_bots', { count });
      await refresh(session);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not add bots.');
    } finally {
      setBusy(false);
    }
  }

  async function handleJoin(p: { name: string; equip: Equip }) {
    setBusy(true);
    setError(null);
    try {
      const res = await callGameNoSession('join', { ...p, code: joinCode.trim().toUpperCase(), walletId }, accountUid);
      const s: Session = { token: res.token, playerId: res.playerId, code: res.code };
      enterRoom(s, p.name);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }

  async function handleMove(move: string, extra: Record<string, unknown> = {}) {
    if (!session || busy) return;
    setBusy(true);
    setPending(typeof extra.playerId === 'string' ? extra.playerId : null);
    setError(null);
    try {
      const snap = await callGame(session, 'act', { move, ...extra });
      // A poll started while this move was in flight may have read the previous phase.
      applySnapshot(session, snap, ++requestSequence.current);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The move failed.');
    } finally {
      setBusy(false);
      setPending(null);
    }
  }

  async function handleEmote(id: string) {
    if (!session) return;
    try {
      await callGame(session, 'emote', { emoji: id });
      // Show the sender's own emote promptly instead of waiting for a slow idle poll.
      quietPolls.current = 0;
      void refresh(session);
    } catch {
      // emotes are cosmetic; ignore failures
    }
  }

  async function handleSettings(change: SettingsChange) {
    if (!session || busy) return;
    setBusy(true);
    setError(null);
    try {
      applySnapshot(session, await callGame(session, 'settings', { ...change }), ++requestSequence.current);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not change the room settings.');
      await refresh(session);
    } finally {
      setBusy(false);
    }
  }

  async function handleNudge(playerId: string): Promise<boolean> {
    if (!session) return false;
    try {
      await callGame(session, 'nudge', { playerId });
      void refresh(session);
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not nudge that player.');
      void refresh(session);
      return false;
    }
  }

  async function handleStart() {
    if (!session) return;
    setBusy(true);
    setError(null);
    try {
      await callGame(session, 'start');
      await refresh(session);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not start.');
    } finally {
      setBusy(false);
    }
  }

  async function handlePlayAgain() {
    if (!session) return;
    setBusy(true);
    setError(null);
    try {
      await callGame(session, 'abort');
      await refresh(session);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not reset the room.');
    } finally {
      setBusy(false);
    }
  }

  async function handleLeave(decrypt = false) {
    if (!session || busy) return;
    setBusy(true);
    setError(null);
    try {
      await callGame(session, 'leave');
      if (decrypt) {
        setWallet(null);
        setWalletError(false);
        setMarket('encrypted');
      }
      exitRoom();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not leave the room.');
    } finally {
      setBusy(false);
    }
  }

  async function handleThemeChange(theme: string) {
    if (!session) return;
    try {
      await callGame(session, 'lobby', { theme });
      await refresh(session);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not change the theme.');
    }
  }

  async function handleKick(playerId: string) {
    if (!session || busy) return;
    setBusy(true);
    setError(null);
    try {
      await callGame(session, 'kick', { playerId });
      await refresh(session);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not update that seat.');
    } finally {
      setBusy(false);
    }
  }

  async function handleBack() {
    if (!session || busy) return;
    setBusy(true);
    setError(null);
    try {
      applySnapshot(session, await callGame(session, 'back'), ++requestSequence.current);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not take back your seat.');
    } finally {
      setBusy(false);
    }
  }

  async function handleProfile(displayName: string) {
    setWallet(await callWallet(walletId, 'profile', { displayName }, accountUid));
  }

  async function handleGrant() {
    setWallet(await callWallet(walletId, 'grant', { amount: 10_000 }, accountUid));
  }

  async function handleGift(toUid: string, amount: number) {
    setWallet(await callWallet(walletId, 'gift', { toUid, amount }, accountUid));
  }

  async function dismissNotice(id: string) {
    setNoticeError(null);
    try {
      setWallet(await callWallet(walletId, 'ack_notices', { ids: [id] }, accountUid));
    } catch (e) {
      setNoticeError(e instanceof Error ? e.message : 'Could not dismiss this notice.');
    }
  }

  async function handleBuy(itemId: string): Promise<void> {
    const w = await callWallet(walletId, 'buy', { itemId }, accountUid);
    setWallet(w);
  }

  async function handleCraft(itemId: string): Promise<void> {
    setWallet(await callWallet(walletId, 'craft', { itemId }, accountUid));
  }

  async function handleBuyCache(tier: CacheTier): Promise<void> {
    setWallet(await callWallet(walletId, 'buy_cache', { tier }, accountUid));
  }

  async function handleOpenCache(tier: CacheTier) {
    const result = await callWallet(walletId, 'open_cache', { tier }, accountUid);
    setWallet(result.wallet);
    return result.drop;
  }

  async function handleEquipChange(equip: Equip): Promise<void> {
    const w = await callWallet(walletId, 'equip', { equip }, accountUid);
    setWallet(w);
  }

  // The host (or another seated player if the host disconnects) paces bot turns.
  const g = snapshot?.game;
  const botKey = g ? `${g.phase}|${g.votedCount}|${g.presidentId}|${g.chancellorId}|${g.log[g.log.length - 1]}|${g.patchCount}|${g.exploitCount}` : '';
  const drivesBots = !!session && snapshot?.status === 'playing' && Boolean(g?.canDriveBots ?? snapshot.you.isHost) && !!g?.botTurn;
  useEffect(() => {
    if (!drivesBots || !session) return;
    const delay = g?.phase === 'vote' ? 1100 : 1700;
    const timer = setTimeout(async () => {
      try {
        const snap = await callGame(session, 'bots');
        applySnapshot(session, snap, ++requestSequence.current);
      } catch {
        if (currentSession.current === session) setBotRetry((n) => n + 1);
      }
    }, delay);
    return () => clearTimeout(timer);
  }, [applySnapshot, drivesBots, session, g?.phase, botKey, botRetry]);

  if (screen === 'home' || screen === 'create' || screen === 'join') {
    return (
      <div className="min-h-screen bg-[#05140c] flex flex-col items-center justify-center p-4 gap-6">
        {screen === 'home' ? (
          <div className="w-full max-w-md text-center space-y-6">
            <LobbyHeading />
            <AccountBar wallet={wallet} onSaveName={handleProfile} />
            {walletError && <p role="status" className="text-sm text-red-300">Could not refresh your wallet. <button className="underline" onClick={() => setWalletRetry((n) => n + 1)}>Retry</button></p>}
            {wallet?.pendingNotices?.length ? (
              <aside className="space-y-2 rounded-xl border border-amber-400/40 bg-amber-500/10 p-3 text-left text-sm text-amber-100" aria-label="Invite rewards">
                {wallet.pendingNotices.map((notice) => (
                  <div key={notice.id} className="flex items-center justify-between gap-2">
                    <p role="status">{notice.name} finished their first game. You earned <strong>+{notice.amount} BTC</strong>!</p>
                    <button className="shrink-0 underline" onClick={() => void dismissNotice(notice.id)}>Dismiss</button>
                  </div>
                ))}
                {noticeError && <p role="alert" className="text-red-300">{noticeError}</p>}
              </aside>
            ) : null}
            <div className="space-y-3">
              <button
                onClick={() => { setPractice(false); setScreen('create'); }}
                disabled={!isGameApiConfigured || authLoading}
                className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-xl px-4 py-4 text-lg transition-colors disabled:cursor-not-allowed disabled:opacity-50"
              >
                Create a room
              </button>
              <button
                onClick={() => setScreen('join')}
                disabled={!isGameApiConfigured || authLoading}
                className="w-full border border-emerald-800 text-emerald-100 hover:bg-emerald-950 font-semibold rounded-xl px-4 py-4 text-lg transition-colors disabled:cursor-not-allowed disabled:opacity-50"
              >
                Join a room
              </button>
              <button
                onClick={() => { setPractice(true); setScreen('create'); }}
                disabled={!isGameApiConfigured || authLoading}
                className="group w-full flex items-center justify-center gap-2 border border-sky-500/30 bg-sky-500/5 text-sky-100 hover:bg-sky-500/15 font-semibold rounded-xl px-4 py-3 transition-colors disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Bot className="w-4 h-4 text-sky-300 group-hover:scale-110 transition-transform" />
                Practice vs bots
              </button>
              <button
                onClick={() => setShowWardrobe(true)}
                disabled={!isGameApiConfigured || authLoading}
                className="w-full flex items-center justify-center gap-2 border border-slate-700 text-slate-200 hover:bg-slate-900 font-semibold rounded-xl px-4 py-3 transition-colors disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Shirt className="w-4 h-4" />
                Customize character
              </button>
              <button
                onClick={() => setMarket('browse')}
                disabled={!isGameApiConfigured || authLoading}
                className="w-full flex items-center justify-center gap-2 border border-violet-500/40 bg-violet-500/10 text-violet-100 hover:bg-violet-500/20 font-semibold rounded-xl px-4 py-3 transition-colors disabled:cursor-not-allowed disabled:opacity-50"
              >
                <LockKeyhole className="w-4 h-4 text-violet-300" />
                Black Market
              </button>
              <button
                onClick={() => setShowRules(true)}
                className="w-full flex items-center justify-center gap-2 text-emerald-500/80 hover:text-emerald-300 text-sm transition-colors"
              >
                <BookOpen className="w-4 h-4" />
                How to play
              </button>
            </div>
            {wallet && (
              <div className="flex items-center justify-center gap-2 text-amber-400 font-mono text-sm">
                <Coins className="w-4 h-4" />
                {wallet.btc} BTC
              </div>
            )}
            <SoundToggle showLabel className="border-emerald-900/60 text-emerald-300" />
            <p className="text-emerald-800 text-xs">5–10 players · one phone each · about 20 minutes</p>
          </div>
        ) : (
          <div className="w-full max-w-md space-y-4">
            <h2 className="text-2xl font-bold text-emerald-100 text-center">
              {screen === 'create' ? (practice ? 'Practice vs bots' : 'New room') : 'Join room'}
            </h2>
            {practice && screen === 'create' && (
              <p className="text-center text-sm text-sky-200/70 -mt-2">
                You will start at a table with 4 bots. Add more in the lobby, or share the code so friends can join too.
              </p>
            )}
            <ProfileForm
              key={`${walletKey}:${wallet?.displayName ?? ''}`}
              initialName={defaultName}
              initialEquip={wallet?.equipped ?? (walletError ? mergeEquip(null) : undefined)}
              mode={screen === 'create' ? 'create' : 'join'}
              joinCode={joinCode}
              onJoinCodeChange={setJoinCode}
              onSubmit={screen === 'create' ? handleCreate : handleJoin}
              onOpenWardrobe={() => setShowWardrobe(true)}
              busy={busy || authLoading}
              error={error}
            />
            <button
              onClick={() => { setScreen('home'); setError(null); }}
              className="w-full text-emerald-500/80 hover:text-emerald-300 text-sm transition-colors"
            >
              Back
            </button>
          </div>
        )}

        {screen === 'home' && <Footer />}

        {showRules && (
          <HowToPlay theme="terminal" onThemeChange={() => {}} canChangeTheme={false} onClose={closeRules} />
        )}

        {market && (wallet ? (
          <ChunkErrorBoundary onClose={() => setMarket(null)}>
            <Suspense fallback={<div role="status" className="fixed inset-0 z-50 grid place-items-center bg-black/80 text-emerald-300">Connecting to Black Market…</div>}>
              <BlackMarket wallet={wallet} equip={mergeEquip(wallet.equipped)} initialTier={market === 'encrypted' ? market : undefined}
                onBuyCache={handleBuyCache} onOpenCache={handleOpenCache} onEquipChange={handleEquipChange} onGrant={handleGrant} onGift={handleGift} onClose={() => setMarket(null)} />
            </Suspense>
          </ChunkErrorBoundary>
        ) : (
          <div className="fixed inset-0 z-50 grid place-items-center bg-black/80 p-4" role="dialog" aria-modal="true" aria-label="Black Market">
            <div className="max-w-sm space-y-3 rounded-2xl border border-slate-700 bg-slate-900 p-6 text-center text-sm text-slate-200">
              <p role="status">{walletError ? 'Could not load your wallet.' : 'Loading your wallet…'}</p>
              {walletError && <button className="mr-4 text-emerald-300 underline" onClick={() => { setWalletError(false); setWalletRetry((n) => n + 1); }}>Retry</button>}
              <button className="text-slate-300 underline" onClick={() => setMarket(null)}>Close</button>
            </div>
          </div>
        ))}
        {showWardrobe && !wallet && walletError && (
          <div className="fixed inset-0 z-50 grid place-items-center bg-black/80 p-4" onClick={() => setShowWardrobe(false)}>
            <div className="max-w-sm rounded-2xl border border-slate-700 bg-slate-900 p-6 text-center text-sm text-slate-200">
              Could not load your wardrobe. Check your connection and try again.
            </div>
          </div>
        )}

        {showWardrobe && wallet && (
          <ChunkErrorBoundary onClose={() => setShowWardrobe(false)}>
          <Suspense fallback={<div role="status" className="fixed inset-0 z-50 grid place-items-center bg-black/80 text-emerald-300">Loading wardrobe…</div>}>
            <Wardrobe
              equip={mergeEquip(wallet.equipped)}
              wallet={wallet}
              onBuy={handleBuy}
              onCraft={handleCraft}
              onBuyCache={handleBuyCache}
              onOpenCache={handleOpenCache}
              onEquipChange={handleEquipChange}
              onClose={() => setShowWardrobe(false)}
            />
          </Suspense>
          </ChunkErrorBoundary>
        )}
      </div>
    );
  }

  if (!snapshot || (snapshot.status !== 'lobby' && !snapshot.game)) {
    return (
      <div className="min-h-screen bg-[#05140c] flex items-center justify-center">
        <div className="text-center space-y-3">
          <Terminal className="w-8 h-8 text-emerald-400 mx-auto animate-pulse" />
          <p className="text-emerald-300 text-sm">Connecting to the room…</p>
          {(roomError || snapshot) && (
            <div className="max-w-sm space-y-3">
              {roomError && <p className="text-red-400 text-sm">{roomError}</p>}
              <button
                onClick={exitRoom}
                className="text-emerald-400 underline text-sm"
              >
                Leave and go home
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (snapshot.status === 'lobby') {
    return (
      <Lobby
        snapshot={snapshot}
        code={session?.code ?? snapshot.code}
        onStart={handleStart}
        onLeave={() => void handleLeave()}
        onThemeChange={handleThemeChange}
        onKick={handleKick}
        onAddBots={handleAddBots}
        onSettings={handleSettings}
        busy={busy}
        error={roomError}
      />
    );
  }

  return (
    <GameTable
      snapshot={snapshot}
      onMove={handleMove}
      onEmote={handleEmote}
      onNudge={handleNudge}
      onMarkAfk={handleKick}
      onBack={handleBack}
      onPlayAgain={handlePlayAgain}
      onLeave={handleLeave}
      busy={busy}
      pending={pending}
      error={roomError}
      latestEmote={latestEmote}
    />
  );
}
