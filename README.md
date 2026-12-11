# AROS Games

Monorepo for games on [aros.com.co/games](https://aros.com.co/games/).

## Apps

| Path | App |
| --- | --- |
| `/games/zero-day/` | Black Hat / Zero Day social deduction |

## Packages

- `@aros-games/firebase` — shared Firebase app init
- `@aros-games/auth` — shared Auth provider (Google + anonymous guest)

## Zero Day game API (Cloud Function)

Gameplay is served by the HTTPS Cloud Function `game` in `functions/` (Node 22):

- Region: `europe-west1`
- URL: `https://europe-west1-aros-games.cloudfunctions.net/game`
- Data: Firestore collections `zd_rooms`, `zd_players`, `zd_games`, `zd_events`, `zd_wallets` (client rules deny all reads/writes; Admin SDK only)

Deploy:

```bash
npm --prefix functions install
npx firebase-tools deploy --only functions,firestore:rules --project aros-games
```

The Vite client reads `VITE_GAME_API_URL` or falls back to the URL above. It polls `snapshot` about every 1.2s while in a room.

## Setup

1. Create a Firebase project named **aros-games**.
2. Enable **Authentication** providers: Google, Anonymous.
3. Add authorized domains: `aros.com.co`, `localhost`.
4. Copy `.env.example` to `apps/zero-day/.env.local` and fill in the Firebase web config (game API URL is optional).
5. `npm install` then `npm run dev:zero-day`.

## Build for the website

```bash
npm run build:zero-day
# Output: apps/zero-day/dist  → published by the Astro site as /games/zero-day/
```

The Astro site (`aros-it-consulting-as`) builds and publishes this output under `/games/zero-day/` on Netlify.
