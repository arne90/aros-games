/*
# BTC wallets and character customization

1. New Tables
- `wallets`: one row per device. `id` is a client-generated UUID secret kept
  in the device's local storage (acts as the wallet key). Holds `btc` balance,
  `owned` (list of owned cosmetic item ids) and `equipped` (the worn outfit
  config). Cosmetics only — no gameplay power.

2. Modified Tables
- `players`: new columns `wallet_id` (uuid, nullable — links a room player to
  their wallet so the game can pay out) and `equipped` (jsonb — the look the
  player wore when joining, so others see it even before the wallet is read).

3. Security
- `wallets` has RLS enabled with NO policies: the browser may never read or
  write it directly; all wallet operations go through the `game` edge
  function as service_role. Grants below reflect that.
- Existing secret-table lockdown (rooms/players/games) is unchanged.
- service_role gets the privileges the edge function uses on both tables.
*/

CREATE TABLE IF NOT EXISTS wallets (
  id uuid PRIMARY KEY,
  btc integer NOT NULL DEFAULT 0 CHECK (btc >= 0),
  owned jsonb NOT NULL DEFAULT '[]',
  equipped jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE wallets ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE ON wallets TO service_role;

ALTER TABLE players ADD COLUMN IF NOT EXISTS wallet_id uuid;
ALTER TABLE players ADD COLUMN IF NOT EXISTS equipped jsonb NOT NULL DEFAULT '{}';

GRANT UPDATE (wallet_id, equipped) ON players TO service_role;
