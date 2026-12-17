import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

// https://vitejs.dev/config/
export default defineConfig({
  base: '/games/zero-day/',
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      '@catalog': fileURLToPath(new URL('../../functions/src/catalog.ts', import.meta.url)),
      '@aros-games/firebase': fileURLToPath(
        new URL('../../packages/firebase/src/index.ts', import.meta.url),
      ),
      '@aros-games/auth': fileURLToPath(
        new URL('../../packages/auth/src/index.ts', import.meta.url),
      ),
    },
  },
  server: {
    host: '127.0.0.1',
    port: 4821,
    strictPort: true,
  },
  preview: {
    host: '127.0.0.1',
    port: 4821,
    strictPort: true,
  },
  optimizeDeps: {
    exclude: ['lucide-react'],
  },
});
