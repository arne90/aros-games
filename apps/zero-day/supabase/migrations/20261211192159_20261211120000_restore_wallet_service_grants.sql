/*
# Restore wallet permissions for the game server

1. Purpose
- Restores the database permissions required by the `game` Edge Function to create, read, and update device wallets.
- The browser still cannot access wallet rows directly because row-level security remains enabled without public policies.

2. Existing Tables Used
- `wallets`
- `id`: device wallet UUID used by the server to find the wallet.
- `btc`: server-controlled BTC balance.
- `owned`: server-controlled cosmetic ownership list.
- `equipped`: server-controlled equipped character configuration.
- `updated_at`: server-maintained modification timestamp.

3. Security Changes
- Grants `service_role` only the SELECT, INSERT, and UPDATE privileges used by the server-side wallet flow.
- Does not add browser-facing policies or grants.
- Does not change row-level security and does not expose wallet data to anonymous users.

4. Important Notes
- This is intentionally idempotent so it is safe to apply if an earlier deployment partially applied the wallet migration.
- Wallet balances and cosmetic ownership remain server-controlled.
*/

GRANT SELECT, INSERT, UPDATE ON wallets TO service_role;