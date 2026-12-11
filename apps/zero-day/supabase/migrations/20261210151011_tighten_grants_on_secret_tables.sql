/*
# Tighten grants on secret-holding tables

1. Changes
- Revoke every privilege that anon and authenticated hold on `rooms`,
  `players` and `games`. These tables hold game secrets (roles, deck order,
  hands). RLS already blocks all row access (no policies exist), but the
  broad default grants are unnecessary attack surface.
- Revoke write privileges on `events` from anon and authenticated: the
  browser only ever needs SELECT there (the feed is intentionally public,
  writes come from the edge function as service_role).

2. Security
- Defense-in-depth: even if a permissive policy were added to the secret
  tables later, the browser role would still have no table privileges.
- No application behavior change: the edge function runs as service_role.
*/

REVOKE ALL ON rooms, players, games FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON events FROM anon, authenticated;
