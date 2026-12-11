import {
  ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  User,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInAnonymously,
  signInWithPopup,
  signOut as firebaseSignOut,
  linkWithPopup,
  updateProfile,
} from 'firebase/auth';
import {
  ArosFirebaseConfig,
  getFirebaseAuth,
  isFirebaseConfigured,
} from '@aros-games/firebase';

export type ArosUser = {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
  isAnonymous: boolean;
};

export type AuthContextValue = {
  user: ArosUser | null;
  loading: boolean;
  configured: boolean;
  error: string | null;
  signInWithGoogle: () => Promise<void>;
  signInAsGuest: () => Promise<void>;
  linkGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  setDisplayName: (name: string) => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

function toArosUser(user: User): ArosUser {
  return {
    uid: user.uid,
    displayName: user.displayName,
    email: user.email,
    photoURL: user.photoURL,
    isAnonymous: user.isAnonymous,
  };
}

type AuthProviderProps = {
  config: ArosFirebaseConfig | null;
  children: ReactNode;
};

export function AuthProvider({ config, children }: AuthProviderProps) {
  const configured = isFirebaseConfigured(config);
  const [user, setUser] = useState<ArosUser | null>(null);
  const [loading, setLoading] = useState(configured);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!configured || !config) {
      setLoading(false);
      setUser(null);
      return;
    }

    const auth = getFirebaseAuth(config);
    const unsub = onAuthStateChanged(
      auth,
      (next) => {
        setUser(next ? toArosUser(next) : null);
        setLoading(false);
      },
      (err) => {
        setError(err.message);
        setLoading(false);
      },
    );
    return unsub;
  }, [configured, config]);

  const signInWithGoogle = useCallback(async () => {
    if (!config) throw new Error('Firebase is not configured.');
    setError(null);
    const auth = getFirebaseAuth(config);
    await signInWithPopup(auth, new GoogleAuthProvider());
  }, [config]);

  const signInAsGuest = useCallback(async () => {
    if (!config) throw new Error('Firebase is not configured.');
    setError(null);
    const auth = getFirebaseAuth(config);
    await signInAnonymously(auth);
  }, [config]);

  const linkGoogle = useCallback(async () => {
    if (!config) throw new Error('Firebase is not configured.');
    const auth = getFirebaseAuth(config);
    if (!auth.currentUser) throw new Error('Not signed in.');
    setError(null);
    await linkWithPopup(auth.currentUser, new GoogleAuthProvider());
  }, [config]);

  const signOut = useCallback(async () => {
    if (!config) return;
    setError(null);
    await firebaseSignOut(getFirebaseAuth(config));
  }, [config]);

  const setDisplayName = useCallback(
    async (name: string) => {
      if (!config) throw new Error('Firebase is not configured.');
      const auth = getFirebaseAuth(config);
      if (!auth.currentUser) throw new Error('Not signed in.');
      await updateProfile(auth.currentUser, { displayName: name.trim() || null });
      setUser(toArosUser(auth.currentUser));
    },
    [config],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      configured,
      error,
      signInWithGoogle,
      signInAsGuest,
      linkGoogle,
      signOut,
      setDisplayName,
    }),
    [
      user,
      loading,
      configured,
      error,
      signInWithGoogle,
      signInAsGuest,
      linkGoogle,
      signOut,
      setDisplayName,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
