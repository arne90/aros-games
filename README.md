# AROS Games

Monorepo for games on [aros.com.co/games](https://aros.com.co/games/).

## Apps

| Path | App |
| --- | --- |
| `/games/zero-day/` | Black Hat / Zero Day social deduction |

## Packages

- `@aros-games/firebase` — shared Firebase app init
- `@aros-games/auth` — shared Auth provider (Google + anonymous guest)

## Setup

1. Create a Firebase project named **aros-games**.
2. Enable **Authentication** providers: Google, Anonymous.
3. Add authorized domains: `aros.com.co`, `localhost`.
4. Copy `.env.example` to `apps/zero-day/.env.local` and fill in the web config + existing Supabase game API vars.
5. `npm install` then `npm run dev:zero-day`.

## Build for the website

```bash
npm run build:zero-day
# Output: apps/zero-day/dist  → published by the Astro site as /games/zero-day/
```

The Astro site (`aros-it-consulting-as`) builds and publishes this output under `/games/zero-day/` on Netlify.
