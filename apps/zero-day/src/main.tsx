import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { MotionConfig } from 'motion/react';
import { AuthProvider } from '@aros-games/auth';
import App from './App.tsx';
import { readFirebaseConfig } from './lib/firebaseConfig';
import './index.css';

const firebaseConfig = readFirebaseConfig();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthProvider config={firebaseConfig}>
      <MotionConfig reducedMotion="user">
        <App />
      </MotionConfig>
    </AuthProvider>
  </StrictMode>,
);
