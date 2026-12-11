import type { ArosFirebaseConfig } from '@aros-games/firebase';
import { isFirebaseConfigured } from '@aros-games/firebase';

export function readFirebaseConfig(): ArosFirebaseConfig | null {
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
