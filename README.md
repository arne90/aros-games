# AROS Games

Monorepo for games on [aros.com.co/games](https://aros.com.co/games/).

## Apps

| Path | App |
| --- | --- |
| `/games/zero-day/` | Zero Day social deduction |

## Packages

- `@aros-games/firebase` — shared Firebase app init
- `@aros-games/auth` — shared Auth provider (Google + anonymous guest)

## Zero Day game API (Cloud Function)

Gameplay is served by the HTTPS Cloud Function `game` in `functions/` (Node 22):

- Region: `europe-west1`
- URL: `https://europe-west1-aros-games.cloudfunctions.net/game`
- Data: Firestore collections `zd_rooms`, `zd_players`, `zd_games`, `zd_events`, `zd_wallets` (client rules deny all reads/writes; Admin SDK only)

The Vite client reads `VITE_GAME_API_URL` or falls back to the URL above. It polls `snapshot` about every 1.2s while in a room.

## Setup

1. Create a Firebase project named **aros-games**.
2. Enable **Authentication** providers: Google, Anonymous.
3. Add authorized domains: `aros.com.co`, `localhost`.
4. Copy `.env.example` to `apps/zero-day/.env.local` and fill in the Firebase web config (game API URL is optional).
5. `npm install` then `npm run dev:zero-day`.

### Local emulator development

Use JDK 21 and start the emulators from the repository root:

```sh
npm --prefix functions run build
npx firebase emulators:start --only auth,firestore,functions --project demo-zeroday
```

In another terminal, run:

```sh
VITE_GAME_API_URL=http://127.0.0.1:5001/demo-zeroday/europe-west1/game npm run dev:zero-day
```

Open `http://127.0.0.1:4821/games/zero-day/`. With the local API URL, Vite's development server connects to the Auth emulator on port 9099 without production Firebase credentials.

## Shipping

Merging to `main` is the whole release:

1. Open a pull request. The **ci** check runs typecheck, lint, both builds and `functions/test/smoke.cjs`.
2. Merge it. `.github/workflows/deploy.yml` then:
   1. reruns the checks;
   2. runs a preflight that checks the secrets and the website deploy key, and builds the client with the production Firebase config;
   3. deploys the Cloud Function and Firestore rules;
   4. commits the client into `public/games/zero-day/` in `arne90/aros-it-consulting-as` (`master`), which Netlify publishes.

   If anything fails before step 3, nothing is deployed.
3. It's live at https://aros.com.co/games/zero-day/ a few minutes later. Follow progress under the repo's **Actions** tab.

**Rollback:** revert the pull request and merge the revert, or open an older successful **Deploy** run and choose **Re-run all jobs**, which redeploys that run's commit. Deploys only run from `main`.

**If only the last step fails:** the server is already live with the old client. Use **Re-run failed jobs** to retry just the publish. For that reason, keep server changes backward-compatible with the previous client for one release.

A pending deploy that shows as **cancelled** is normal. When several merges land during a deploy, only the newest one runs, and it includes the earlier changes.

Locally, `npm run build:zero-day` writes the client to `apps/zero-day/dist`, and `npm --prefix functions run build && node functions/test/smoke.cjs` runs the server checks.

### One-time CI setup

1. **Enable the Google Cloud APIs.** In the Google Cloud console, project `aros-games`, turn on:
   - Cloud Functions API
   - Cloud Run API
   - Cloud Build API
   - Artifact Registry API
   - Firebase Rules API
2. **Create a service account.** In IAM & Admin → Service accounts, create `github-deployer` and grant it:
   - Firebase Admin
   - Cloud Functions Admin
   - Cloud Run Admin (needed to make the function publicly callable)
   - Service Account User
   - Artifact Registry Administrator (lets the deploy set the image cleanup policy)

   Then create a JSON key for it.
3. **Add secrets to `arne90/aros-games`** (Settings → Secrets and variables → Actions → New repository secret):
   - `FIREBASE_SERVICE_ACCOUNT`: the whole JSON key file.
   - `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`: the values from `apps/zero-day/.env.local`.
   - `SITE_DEPLOY_KEY`: the private key created by `ssh-keygen -t ed25519 -f zd-deploy -N "" -C zero-day-deploy`.
4. **Add the deploy key to `arne90/aros-it-consulting-as`.** In Settings → Deploy keys, add `zd-deploy.pub` and tick **Allow write access**. Then delete both key files and the JSON key from your machine.
5. **First run.** Go to **Actions → Deploy → Run workflow** on `main`. The preflight names any missing secret.
6. **Recommended.** Protect `main` (Settings → Branches) and require the **ci** check before merging.
