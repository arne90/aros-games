/*
# Add bot players

1. Modified Tables
- `players`: new column `is_bot` (boolean, default false). True for computer-controlled
  seats added by the room host for practice games. Bots have no wallet and no usable token.

2. Security
- No change to access: `players` stays locked to the server (service_role) only.
  service_role already holds SELECT/INSERT/UPDATE/DELETE on the table.
*/

ALTER TABLE players ADD COLUMN IF NOT EXISTS is_bot boolean NOT NULL DEFAULT false;