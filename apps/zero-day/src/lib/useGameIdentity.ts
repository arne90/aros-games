import { useEffect, useState } from 'react';
import { useAuth } from '@aros-games/auth';
import { getFirebaseAuth } from '@aros-games/firebase';
import { onIdTokenChanged } from 'firebase/auth';
import { readFirebaseConfig } from './firebaseConfig';

// Linking Google to an anonymous user keeps the same UID. Listen to token
// changes too; the shared AuthProvider's auth-state callback is UID-based.
export function useGameIdentity() {
  const shared = useAuth();
  const [identity, setIdentity] = useState<{ uid: string; displayName: string | null; isAnonymous: boolean } | null>(null);

  useEffect(() => {
    const config = readFirebaseConfig();
    if (!config) return;
    return onIdTokenChanged(getFirebaseAuth(config), (user) => {
      setIdentity(user ? { uid: user.uid, displayName: user.displayName, isAnonymous: user.isAnonymous } : null);
    });
  }, []);

  const user = shared.user && identity?.uid === shared.user.uid ? { ...shared.user, ...identity } : shared.user;
  return { ...shared, user };
}
