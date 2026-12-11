/*
# Black Hat — core game schema

1. New Tables
- `rooms`: one row per game room. Holds the join code, the room lifecycle
  status (lobby / playing / finished) and the host-selected visual theme.
- `players`: one row per person in a room. Holds display name, avatar, color,
  seat position, host flag, alive flag and a SHA-256 hash of the player's
  secret device token (the raw token never leaves the player's device).
- `games`: one row per started game. Holds the FULL game state as JSON,
  including all secrets: the shuffled policy deck, each player's secret role,
  the president's hand, peek results and background-check results.
- `events`: an append-only feed per room (lobby changes, votes, enacted
  policies, chat, emotes). Only ever contains sanitized, public data.

2. Security
- Row Level Security is enabled on all four tables.
- `rooms`, `players` and `games` have NO policies at all: the browser is never
  allowed to read them directly, because they contain secrets (role assignments,
  deck order, tokens). All reads and writes go through the `game` edge function
  running as service_role, which hands each player only the information they
  are allowed to see.
- `events` is intentionally readable by everyone in the browser (it only holds
  public, sanitized information) so clients can subscribe to live updates.
  SELECT is granted to anon + authenticated with a USING (true) policy —
  documented as intentionally public.
- service_role is granted the privileges the edge function uses.
*/

CREATE TABLE IF NOT EXISTS rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text UNIQUE NOT NULL,
  status text NOT NULL DEFAULT 'lobby',
  theme text NOT NULL DEFAULT 'terminal',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS players (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  token_hash text NOT NULL,
  name text NOT NULL,
  avatar text NOT NULL DEFAULT 'terminal',
  color text NOT NULL DEFAULT 'emerald',
  seat int NOT NULL,
  is_host boolean NOT NULL DEFAULT false,
  alive boolean NOT NULL DEFAULT true,
  last_seen timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (room_id, seat)
);

CREATE INDEX IF NOT EXISTS players_room_idx ON players (room_id);

CREATE TABLE IF NOT EXISTS games (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL UNIQUE REFERENCES rooms(id) ON DELETE CASCADE,
  state jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  room_id uuid NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  kind text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS events_room_idx ON events (room_id, id);

ALTER TABLE rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE players ENABLE ROW LEVEL SECURITY;
ALTER TABLE games ENABLE ROW LEVEL SECURITY;
ALTER TABLE events ENABLE ROW LEVEL SECURITY;

-- Intentionally public: events only ever contain sanitized public data.
GRANT SELECT ON events TO anon, authenticated;
DROP POLICY IF EXISTS "room events are public" ON events;
CREATE POLICY "room events are public"
ON events FOR SELECT
TO anon, authenticated
USING (true);

-- The edge function runs as service_role (bypasses RLS, not grants).
GRANT SELECT, INSERT, UPDATE, DELETE ON rooms, players, games TO service_role;
GRANT INSERT ON events TO service_role;
GRANT USAGE ON SEQUENCE events_id_seq TO service_role;
