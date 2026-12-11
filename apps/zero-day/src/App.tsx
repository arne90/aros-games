import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '@aros-games/auth';
import { getSupabase, isSupabaseConfigured } from '@/lib/supabase';
import { loadSession, saveSession, clearSession, loadWalletId } from '@/lib/session';
import { callGame, callGameNoSession, callWallet } from '@/lib/api';
import { Session, Snapshot, WalletData, Equip } from '@/lib/types';
import { AccountBar } from '@/components/AccountBar';
import { ProfileForm } from '@/components/ProfileForm';
import { HowToPlay } from '@/components/HowToPlay';
import { GameTable } from '@/components/GameTable';
import { Lobby } from '@/components/Lobby';
import { Wardrobe } from '@/components/Wardrobe';
import { Terminal, BookOpen, Coins, Shirt, Bot } from 'lucide-react';
import { mergeEquip } from '@/lib/characters';

type Screen = 'home' | 'create' | 'join' | 'room';

interface EmoteEvent {
  from: string;
  emoji: string;
}

export default function App() {
  const { user } = useAuth();
  const [screen, setScreen] = useState<Screen>('home');
  const [session, setSession] = useState<Session | null>(() => loadSession());
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [joinCode, setJoinCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showRules, setShowRules] = useState(false);
  const [latestEmote, setLatestEmote] = useState<EmoteEvent | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [profile, setProfile] = useState({ name: '', avatar: 'terminal', color: 'emerald' });
  const [wallet, setWallet] = useState<WalletData | null>(null);
  const [showWardrobe, setShowWardrobe] = useState(false);
  const [payoutNote, setPayoutNote] = useState<string | null>(null);
  const [practice, setPractice] = useState(false);
  const [botRetry, setBotRetry] = useState(0);
  const emoteRef = useRef(0);

  const walletId = loadWalletId(user?.uid);

  // Prefill the profile name from the shared AROS Games account.
  useEffect(() => {
    if (!user?.displayName) return;
    setProfile((prev) => (prev.name ? prev : { ...prev, name: user.displayName || '' }));
  }, [user?.displayName]);

  // Load wallet for the signed-in account (or device guest).
  useEffect(() => {
    callWallet(walletId, 'wallet')
      .then(setWallet)
      .catch(() => {
        // wallet is optional on the home screen; show zeroed state
        setWallet({ btc: 0, owned: [], equipped: mergeEquip(null) });
      });
  }, [walletId]);

  // Realtime: refresh the snapshot whenever anything happens in the room.
  useEffect(() => {
    if (!session || !isSupabaseConfigured) return;
    let active = true;
    const supabase = getSupabase();
    const channel = supabase
      .channel(`room-${session.code}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'events' },
        (payload) => {
          if (!active) return;
          const kind = payload.new?.kind;
          if (kind === 'emote') {
            const p = payload.new?.payload as EmoteEvent | undefined;
            if (p && p.from) {
              emoteRef.current += 1;
              setLatestEmote({ ...p, key: emoteRef.current } as EmoteEvent & { key: number });
            }
            return;
          }
          refresh();
        },
      )
      .subscribe();
    refresh();
    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.code]);

  const refresh = useCallback(async () => {
    const s = loadSession();
    if (!s) return;
    try {
      const snap = await callGame(s, 'snapshot');
      setSnapshot(snap as unknown as Snapshot);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Lost connection to the room.');
    }
  }, []);

  async function handleCreate(p: { name: string; avatar: string; color: string; equip: Equip }) {
    setBusy(true);
    setError(null);
    try {
      const res = await callGameNoSession('create', { ...p, walletId });
      const s: Session = { token: res.token, playerId: res.playerId, code: res.code };
      saveSession(s);
      if (practice) {
        await callGame(s, 'add_bots', { count: 4 }).catch(() => {});
      }
      setSession(s);
      setScreen('room');
      await refresh();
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
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not add bots.');
    } finally {
      setBusy(false);
    }
  }

  async function handleJoin(p: { name: string; avatar: string; color: string; equip: Equip }) {
    setBusy(true);
    setError(null);
    try {
      const res = await callGameNoSession('join', { ...p, code: joinCode.trim().toUpperCase(), walletId });
      const s: Session = { token: res.token, playerId: res.playerId, code: res.code };
      saveSession(s);
      setSession(s);
      setScreen('room');
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }

  async function handleMove(move: string, extra: Record<string, unknown> = {}) {
    if (!session) return;
    setBusy(true);
    setError(null);
    try {
      const snap = await callGame(session, 'act', { move, ...extra });
      setSnapshot(snap as unknown as Snapshot);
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
    } catch {
      // emotes are cosmetic; ignore failures
    }
  }

  async function handleNudge(playerId: string) {
    if (!session) return;
    try {
      await callGame(session, 'nudge', { playerId });
    } catch {
      // ignore
    }
  }

  async function handleStart() {
    if (!session) return;
    setBusy(true);
    setError(null);
    try {
      await callGame(session, 'start');
      await refresh();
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
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not reset the room.');
    } finally {
      setBusy(false);
    }
  }

  async function handleLeave() {
    if (!session) return;
    setBusy(true);
    try {
      await callGame(session, 'leave');
    } catch {
      // leaving anyway
    }
    clearSession();
    setSession(null);
    setSnapshot(null);
    setScreen('home');
    setBusy(false);
  }

  async function handleThemeChange(theme: string) {
    if (!session) return;
    try {
      await callGame(session, 'lobby', { theme });
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not change the theme.');
    }
  }

  async function handleKick(playerId: string) {
    if (!session) return;
    try {
      await callGame(session, 'kick', { playerId });
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not remove that player.');
    }
  }

  async function handleBuy(itemId: string): Promise<void> {
    const w = await callWallet(walletId, 'buy', { itemId });
    setWallet(w);
  }

  async function handleEquipChange(equip: Equip): Promise<void> {
    const w = await callWallet(walletId, 'equip', { equip });
    setWallet(w);
  }

  // The host's device paces bot turns so humans can follow what each bot did.
  const g = snapshot?.game;
  const botKey = g ? `${g.phase}|${g.votedCount}|${g.presidentId}|${g.chancellorId}|${g.log[g.log.length - 1]}|${g.patchCount}|${g.exploitCount}` : '';
  const drivesBots = !!session && !!snapshot?.you.isHost && snapshot.status === 'playing' && !!g?.botTurn;
  useEffect(() => {
    if (!drivesBots || !session) return;
    const delay = g?.phase === 'vote' ? 1100 : 1700;
    const timer = setTimeout(async () => {
      try {
        const snap = await callGame(session, 'bots');
        setSnapshot(snap as unknown as Snapshot);
      } catch {
        setBotRetry((n) => n + 1);
      }
    }, delay);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drivesBots, botKey, botRetry]);

  // Auto-restore: if we have a session, jump back into the room.
  useEffect(() => {
    if (session && screen === 'home') {
      setScreen('room');
      refresh();
    }
  }, [session, screen, refresh]);

  if (screen === 'home' || screen === 'create' || screen === 'join') {
    return (
      <div className="min-h-screen bg-[#05140c] flex flex-col items-center justify-center p-4 gap-6">
        {screen === 'home' ? (
          <div className="w-full max-w-md text-center space-y-6">
            <div>
              <div className="inline-flex items-center gap-3 mb-3">
                <Terminal className="w-10 h-10 text-emerald-400" />
                <h1 className="text-5xl font-black text-emerald-100 tracking-tight">BLACK HAT</h1>
              </div>
              <p className="text-emerald-500/80 text-sm">
                A hidden-identity game of patches, exploits, and betrayal.
              </p>
            </div>
            <AccountBar />
            {!isSupabaseConfigured && (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-left text-xs text-amber-100/90">
                Shared login works. Multiplayer rooms need the Phase A game API env
                (<code className="text-amber-50">VITE_SUPABASE_*</code>) until the Firebase
                game backend ships.
              </div>
            )}
            <div className="space-y-3">
              <button
                onClick={() => { setPractice(false); setScreen('create'); }}
                disabled={!isSupabaseConfigured}
                className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-xl px-4 py-4 text-lg transition-colors disabled:cursor-not-allowed disabled:opacity-50"
              >
                Create a room
              </button>
              <button
                onClick={() => setScreen('join')}
                disabled={!isSupabaseConfigured}
                className="w-full border border-emerald-800 text-emerald-100 hover:bg-emerald-950 font-semibold rounded-xl px-4 py-4 text-lg transition-colors disabled:cursor-not-allowed disabled:opacity-50"
              >
                Join a room
              </button>
              <button
                onClick={() => { setPractice(true); setScreen('create'); }}
                disabled={!isSupabaseConfigured}
                className="group w-full flex items-center justify-center gap-2 border border-sky-500/30 bg-sky-500/5 text-sky-100 hover:bg-sky-500/15 font-semibold rounded-xl px-4 py-3 transition-colors disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Bot className="w-4 h-4 text-sky-300 group-hover:scale-110 transition-transform" />
                Practice vs bots
              </button>
              <button
                onClick={() => setShowWardrobe(true)}
                disabled={!isSupabaseConfigured}
                className="w-full flex items-center justify-center gap-2 border border-slate-700 text-slate-200 hover:bg-slate-900 font-semibold rounded-xl px-4 py-3 transition-colors disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Shirt className="w-4 h-4" />
                Customize character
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
              initialName={profile.name}
              initialAvatar={profile.avatar}
              initialColor={profile.color}
              initialEquip={wallet?.equipped}
              mode={screen === 'create' ? 'create' : 'join'}
              joinCode={joinCode}
              onJoinCodeChange={setJoinCode}
              onSubmit={screen === 'create' ? handleCreate : handleJoin}
              onOpenWardrobe={() => setShowWardrobe(true)}
              busy={busy}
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

        {showRules && (
          <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50" onClick={() => setShowRules(false)}>
            <div onClick={(e) => e.stopPropagation()}>
              <HowToPlay theme="terminal" onThemeChange={() => {}} canChangeTheme={false} />
            </div>
          </div>
        )}

        {showWardrobe && wallet && (
          <Wardrobe
            equip={mergeEquip(wallet.equipped)}
            owned={wallet.owned}
            btc={wallet.btc}
            onBuy={handleBuy}
            onEquipChange={handleEquipChange}
            onClose={() => setShowWardrobe(false)}
          />
        )}
      </div>
    );
  }

  if (!snapshot) {
    return (
      <div className="min-h-screen bg-[#05140c] flex items-center justify-center">
        <div className="text-center space-y-3">
          <Terminal className="w-8 h-8 text-emerald-400 mx-auto animate-pulse" />
          <p className="text-emerald-300 text-sm">Connecting to the room…</p>
          {error && (
            <div className="max-w-sm space-y-3">
              <p className="text-red-400 text-sm">{error}</p>
              <button
                onClick={() => { clearSession(); setSession(null); setScreen('home'); }}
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
        onLeave={handleLeave}
        onThemeChange={handleThemeChange}
        onKick={handleKick}
        onAddBots={handleAddBots}
        busy={busy}
        error={error}
      />
    );
  }

  return (
    <GameTable
      snapshot={snapshot}
      onMove={handleMove}
      onEmote={handleEmote}
      onNudge={handleNudge}
      onPlayAgain={handlePlayAgain}
      onLeave={handleLeave}
      busy={busy}
      pending={pending}
      error={error}
      latestEmote={latestEmote}
    />
  );
}
