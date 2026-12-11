import { useState } from 'react';
import { useAuth } from '@aros-games/auth';
import { LogIn, LogOut, UserRound } from 'lucide-react';

export function AccountBar() {
  const {
    user,
    loading,
    configured,
    error,
    signInWithGoogle,
    signInAsGuest,
    linkGoogle,
    signOut,
  } = useAuth();
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setLocalError(null);
    try {
      await action();
    } catch (e) {
      setLocalError(e instanceof Error ? e.message : 'Sign-in failed.');
    } finally {
      setBusy(false);
    }
  }

  if (!configured) {
    return (
      <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-left text-xs text-amber-100/90">
        Shared login is almost ready. Create the <span className="font-semibold">aros-games</span>{' '}
        Firebase project and set <code className="text-amber-50">VITE_FIREBASE_*</code> to enable
        Google / guest sign-in across all games.
      </div>
    );
  }

  if (loading) {
    return (
      <div className="rounded-xl border border-emerald-900/80 bg-emerald-950/40 px-3 py-2 text-xs text-emerald-500">
        Checking account…
      </div>
    );
  }

  if (!user) {
    return (
      <div className="space-y-2 rounded-xl border border-emerald-900 bg-emerald-950/50 p-3 text-left">
        <p className="text-xs text-emerald-400/90">
          Sign in once for every game on aros.com.co/games.
        </p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            disabled={busy}
            onClick={() => run(signInWithGoogle)}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-emerald-500 px-3 py-2 text-sm font-semibold text-slate-950 transition-colors hover:bg-emerald-400 disabled:opacity-60"
          >
            <LogIn className="h-4 w-4" />
            Google
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => run(signInAsGuest)}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-emerald-800 px-3 py-2 text-sm font-semibold text-emerald-100 transition-colors hover:bg-emerald-950 disabled:opacity-60"
          >
            <UserRound className="h-4 w-4" />
            Continue as guest
          </button>
        </div>
        {(localError || error) && (
          <p className="text-xs text-red-400">{localError || error}</p>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-2 rounded-xl border border-emerald-900 bg-emerald-950/50 p-3 text-left">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-emerald-100">
            {user.displayName || (user.isAnonymous ? 'Guest player' : 'Signed in')}
          </p>
          <p className="truncate text-xs text-emerald-500/80">
            {user.isAnonymous ? 'Guest · link Google to keep progress' : user.email || user.uid}
          </p>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() => run(signOut)}
          className="inline-flex items-center gap-1 rounded-lg border border-emerald-900 px-2.5 py-1.5 text-xs text-emerald-300 transition-colors hover:bg-emerald-950 disabled:opacity-60"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign out
        </button>
      </div>
      {user.isAnonymous && (
        <button
          type="button"
          disabled={busy}
          onClick={() => run(linkGoogle)}
          className="w-full rounded-lg border border-emerald-800 px-3 py-2 text-xs font-medium text-emerald-200 transition-colors hover:bg-emerald-950 disabled:opacity-60"
        >
          Link Google account
        </button>
      )}
      {(localError || error) && (
        <p className="text-xs text-red-400">{localError || error}</p>
      )}
    </div>
  );
}
