# AROS Games

Monorepo for games on [games.aros.com.co](https://games.aros.com.co/), served by Firebase Hosting.

## Apps

| Path | App |
| --- | --- |
| `/` | Arcade hub (`apps/hub`) |
| `/zero-day/` | Zero Day social deduction (`apps/zero-day`) |
| `/firewall/` | Firewall (`apps/firewall`) |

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
3. Add authorized domains: `games.aros.com.co`, `localhost`. (`aros.com.co` can be removed once the old copy is gone.)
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

Open `http://127.0.0.1:4821/zero-day/`. With the local API URL, Vite's development server connects to the Auth emulator on port 9099 without production Firebase credentials. Run `npm run dev:firewall` for Firewall at `http://127.0.0.1:4822/firewall/`. Run `npm run dev:hub` separately to open the hub at `http://127.0.0.1:4820/`; use the assembled Hosting build to test navigation between the two apps on one origin.

## Shipping

Merging to `main` is the whole release:

1. Open a pull request. The **ci** check runs typecheck, lint, both builds and `functions/test/smoke.cjs`.
2. Merge it. `.github/workflows/deploy.yml` then:
   1. reruns the checks;
   2. runs a preflight that checks the secrets, and builds the hub and Zero Day with the production Firebase config into `hosting/`;
   3. deploys the Cloud Function and Firestore rules;
   4. deploys `hosting/` to Firebase Hosting (`firebase deploy --only hosting`).

   If anything fails before step 3, nothing is deployed.
3. It's live at https://games.aros.com.co/ (hub) and https://games.aros.com.co/zero-day/ a few minutes later. Follow progress under the repo's **Actions** tab.

The old copy at aros.com.co/games keeps working until the website PR (which redirects `/games/*` to the subdomain) is merged. After the cutover, delete the retired `SITE_DEPLOY_KEY` secret and the corresponding deploy key from the website repo.

**Rollback:** revert the pull request and merge the revert, or open an older successful **Deploy** run and choose **Re-run all jobs**, which redeploys that run's commit. Deploys only run from `main`. For the site alone, the fastest rollback is Firebase console → Hosting → release history → **Rollback**. Deploy runs from before the move to Firebase Hosting use the old workflow and fail at preflight once `SITE_DEPLOY_KEY` is deleted, so don't re-run those.

**If only the last step fails:** the server is already live. Use **Re-run failed jobs** to retry just the hosting deploy. Keep server changes backward-compatible with the previous client for one release.

A pending deploy that shows as **cancelled** is normal. When several merges land during a deploy, only the newest one runs, and it includes the earlier changes.

Locally, `npm run build` builds both apps and assembles `hosting/`. Preview the assembled site at `http://127.0.0.1:5005/` with `npx firebase emulators:start --only hosting --project demo-zeroday`. For guest sign-in and gameplay against local emulators, use the Vite setup above. Run the server checks with `npm --prefix functions run build && node functions/test/smoke.cjs`.

Note: guest (anonymous) players get a new identity on the new domain, so their wallet doesn't carry over. Google sign-in users just sign in again.

### One-time setup

1. **Add the custom domain.** Firebase console → Hosting → Get started, then **Add custom domain** `games.aros.com.co`. Add the DNS records it shows in Netlify DNS and wait until it says Connected.
2. **Authorized domain.** Authentication → Settings → Authorized domains: add `games.aros.com.co`.
3. **OAuth redirect URI.** Google Cloud → APIs & Services → Credentials → the Web OAuth client: add `https://games.aros.com.co/__/auth/handler` as an authorized redirect URI.
4. **Auth domain secret.** Set the `VITE_FIREBASE_AUTH_DOMAIN` repo secret to `games.aros.com.co`, so sign-in is served from the same domain (Hosting serves `/__/auth/*` itself).
5. **Enable the Google Cloud APIs.** In project `aros-games`, turn on:
   - Cloud Functions API
   - Cloud Run API
   - Cloud Build API
   - Artifact Registry API
   - Firebase Rules API
   - Firebase Hosting API
6. **Create a service account.** In IAM & Admin → Service accounts, create `github-deployer` and grant it:
   - Firebase Admin (already covers Hosting; use Firebase Hosting Admin only if you pick narrower roles instead)
   - Cloud Functions Admin
   - Cloud Run Admin (needed to make the function publicly callable)
   - Service Account User
   - Artifact Registry Administrator (lets the deploy set the image cleanup policy)

   Then create a JSON key for it.
7. **Add secrets to `arne90/aros-games`** (Settings → Secrets and variables → Actions → New repository secret):
   - `FIREBASE_SERVICE_ACCOUNT`: the whole JSON key file.
   - `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN` (`games.aros.com.co`), `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`: the values from `apps/zero-day/.env.local`.
8. **First run.** Go to **Actions → Deploy → Run workflow** on `main`. The preflight names any missing secret.
9. **Recommended.** Protect `main` (Settings → Branches) and require the **ci** check before merging.
