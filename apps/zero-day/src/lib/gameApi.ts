/** Zero Day game HTTPS Cloud Function (Firebase). */
const DEFAULT_GAME_API_URL =
  'https://europe-west1-aros-games.cloudfunctions.net/game';

export const GAME_API_URL = String(
  import.meta.env.VITE_GAME_API_URL || DEFAULT_GAME_API_URL,
).replace(/\/$/, '');

/** Always true when a URL is set — production bakes the Cloud Function URL. */
export const isGameApiConfigured = Boolean(GAME_API_URL);
