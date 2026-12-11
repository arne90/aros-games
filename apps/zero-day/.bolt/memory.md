# Project memory

## Product intent & audience

- Original hidden-role social deduction web game inspired by Secret Hitler's loop, re-themed to white-hat vs black-hat hackers (own IP, no copyrighted wording/art).
- Working title: "Black Hat". Multiplayer, 5–10 players, online rooms with 5-character join codes; single-player practice vs bots.
- Audience: friends playing remotely on phones/laptops; casual but production-quality. Mobile-first required; desktop should not waste screen space.
- Meta-progression: players earn BTC per game and spend on cosmetics; wallet persists on device. Bots-enabled games pay reduced BTC (currently 10 win / 5 play) to prevent farming.

## Brand personality & voice

- Hacker-culture flavor: playful, tense, slightly noir; themed terminology (White Hats, Black Hats, Root, Team Lead, Architect, Mainframe, Patch/Exploit tracks, "Run a Background Check", "Revoke Access", "Hand-pick the Next Lead").
- Developer-stereotype humor is core to identity (16 archetypes incl. free Basement Dweller comedy type).

## Visual design & UX direction

- Central Mainframe board with two policy tracks, player seat circle, Lead/Architect badges, vote-history timeline, enacted-policy drawer.
- Desktop layout: game screen two-column (board + actions left, players + log right); character creator two-column on desktop, full-screen on phones. Not yet verified in a browser.
- **Avatar system:** layered — shared bare head/body base + hair, hats, eyewear, outfits, held items, skin tone, rendered on shared canvas; square aspect. Body tab with quick Masculine/Feminine starting looks.
- **Hat–hairstyle interaction (final approach):** hats stay head-sized and snug — never scale/stretch hats to hairstyles. Hair above the brim is hidden with a soft curve; long hair hangs below; curls/afros puff out as a rounded wedge. Crowns/halos sit atop hair; bun pokes above caps.
- **Female body:** full shoulders/upper arms (no edge-trim), intact neck, finer brows, three short natural lashes at outer corners; bust = one soft faint curve per side plus a small neckline crease — no white highlights or heavy shading. Chest curves sit low on the bust (was too high earlier); verify per-outfit on light and dark skin. Never render as a downscaled male frame.
- Held items that clash with hair/hats go into the backdrop scene (e.g. pencil in corner), not beside the head.
- Face & body options: free lashes, blush, earrings, scoop/V-neck tops, ~30 hairstyles, beards (separate color), five-step age slider ("Fresh Grad" → "Greybeard"). Basics free; a few fancy hairstyles cost BTC.
- Archetype identity via backdrop scenes + one non-removable signature item; chest badge + title on name tag.
- Fit verification: render every character × item combo to image before shipping; verify at full size, then in the running app (done for faces, backdrops, gear, hairstyles, ages, hats×hair grid, female chest across all eight tops on both skin tones).
- Wardrobe try-before-buy: amber preview labels on locked items; nothing saved until purchased; prices red if unaffordable; buying auto-equips.
- Bot presentation: names show a small robot marker; turn banner reads "A bot is thinking"; bots act ~1–2 s per move for readability.
- Host-selectable table themes ("Dark Terminal", "Neon Grid", "Server Room", "Noir") proposed, not implemented.

## Decisions, constraints & rationale

- Secrets kept server-side (Supabase edge function + DB): role dealing, deck shuffle, discard, investigation results — clients only receive allowed info. Bot AI obeys this too: only its own role, allies, hand, and its own background checks.
- Live updates via database state; no manual refresh. No accounts: nickname + avatar join; wallet/cosmetics tied to device wallet id.
- Shop catalog server-side whitelisted; server accepts new free face/body fields. Wallet creation permissions in live Supabase repaired server-side.
- Powers scale with player count; veto unlocked late-game; 3 failed votes reveal top policy card.
- Win conditions: White Hats — 5 Patches or ousting Root once Exploits exist; Black Hats — 6 Exploits or Root as Architect after 3rd Exploit.
- **Bots:** "Practice vs bots" button starts a 4-bot table instantly; host can add/remove bots in lobby or fill to 5. Practice rooms close when the host leaves; bot turns only run while the host's game is open. Balance-tested in 12,000 bot-only games (all finish; White Hats win 48–64% by table size). Bot decisions are client-side moves through the same safe save/payout/snapshot path as humans.
- Gender representation added after feedback that only male characters were possible; free basics for identity features are a stated principle.
- Avatar art feedback pattern: natural, unexaggerated rendering wins (rejected: oversized hats, spider-leg lashes, goggle-like chest shading, trimmed arms, high bust curves); fix incrementally and re-verify per-outfit/per-skin-tone.
- Fixed along the way: Architect could re-request a rejected veto and stall the game (also affected humans).

## Open questions & assumptions

- Latest female body fixes (upper arms, lowered chest) and hat reshaping verified only in test renders — user to confirm in the running wardrobe per hat × long hair/curls/afro on both body types.
- Practice-mode BTC payout amounts (10/5) are provisional; user may adjust.
- Bots depend on the host's device being open — acceptable for now, may need server-side turns later.
- Desktop/phone layouts not yet visually verified. Earlier open items: wardrobe tile bug fix confirmation; lobby changes don't live-sync for earlier joiners; Supabase snapshot approach may need revisiting at scale; timers/disconnect rules/scaling values need tuning; table themes not implemented.