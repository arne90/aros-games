import { FirebaseApp, getApp, getApps, initializeApp } from 'firebase/app';
import { Auth, getAuth } from 'firebase/auth';
import { Firestore, getFirestore } from 'firebase/firestore';

export type ArosFirebaseConfig = {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
};

const APP_NAME = 'aros-games';

export function isFirebaseConfigured(config?: ArosFirebaseConfig | null): boolean {
  return Boolean(
    config?.apiKey &&
      config.authDomain &&
      config.projectId &&
      config.storageBucket &&
      config.messagingSenderId &&
      config.appId,
  );
}

export function getFirebaseApp(config: ArosFirebaseConfig): FirebaseApp {
  if (!isFirebaseConfigured(config)) {
    throw new Error(
      'Firebase is not configured. Set VITE_FIREBASE_* env vars for the aros-games project.',
    );
  }

  if (getApps().some((app) => app.name === APP_NAME)) {
    return getApp(APP_NAME);
  }

  return initializeApp(config, APP_NAME);
}

export function getFirebaseAuth(config: ArosFirebaseConfig): Auth {
  return getAuth(getFirebaseApp(config));
}

export function getFirebaseDb(config: ArosFirebaseConfig): Firestore {
  return getFirestore(getFirebaseApp(config));
}
