import type { ArosFirebaseConfig } from '@aros-games/firebase';
import { getFirebaseAuth, isFirebaseConfigured } from '@aros-games/firebase';
import { connectAuthEmulator } from 'firebase/auth';
import { useAuthEmulator } from './gameApi';

export function readFirebaseConfig(): ArosFirebaseConfig | null {
  if (useAuthEmulator) {
    const config: ArosFirebaseConfig = {
      apiKey: 'demo-zeroday', authDomain: 'demo-zeroday.firebaseapp.com', projectId: 'demo-zeroday',
      storageBucket: 'demo-zeroday.appspot.com', messagingSenderId: '000000000000', appId: '1:000000000000:web:demo',
    };
    const auth = getFirebaseAuth(config);
    if (!auth.emulatorConfig) connectAuthEmulator(auth, 'http://127.0.0.1:9099');
    return config;
  }
  const config: ArosFirebaseConfig = {
    apiKey: String(import.meta.env.VITE_FIREBASE_API_KEY || ''),
    authDomain: String(import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || ''),
    projectId: String(import.meta.env.VITE_FIREBASE_PROJECT_ID || ''),
    storageBucket: String(import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || ''),
    messagingSenderId: String(import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || ''),
    appId: String(import.meta.env.VITE_FIREBASE_APP_ID || ''),
  };

  return isFirebaseConfigured(config) ? config : null;
}
