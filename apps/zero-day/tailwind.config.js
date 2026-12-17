/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      animation: {
        'zd-stamp': 'zd-stamp 460ms ease-out both',
        'zd-flash': 'zd-flash 460ms ease-out both',
        'zd-fail-pulse': 'zd-fail-pulse 420ms ease-out both',
        'zd-danger': 'zd-danger 530ms ease-out both',
        'zd-vote-tag': 'zd-vote-tag 260ms ease-out both',
        'zd-vote-banner': 'zd-vote-banner 1.25s ease-out var(--zd-vote-delay, 0ms) both',
        'zd-revoke-glitch': 'zd-revoke-glitch 350ms steps(2) both',
        'zd-revoke-stamp': 'zd-revoke-stamp 280ms ease-out 320ms both',
        'zd-sweep': 'zd-sweep 850ms ease-out both',
        'zd-result-row': 'zd-result-row 300ms ease-out both',
        'zd-confetti': 'zd-confetti 1050ms cubic-bezier(0.17, 0.6, 0.45, 1) both',
        'zd-type': 'zd-type 1ms steps(1) both',
        'zd-avatar-bob': 'zd-avatar-bob 3.8s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
