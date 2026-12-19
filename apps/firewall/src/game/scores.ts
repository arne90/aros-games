export const SCORE_KEY = 'aros-arcade:scores:firewall';
// Shared with the arcade hub, so one sound switch covers every cabinet.
const SOUND_KEY = 'aros-arcade:sound';
export const LIMIT = 10;
export type Score = { initials: string; score: number; at: string };

export function parseScores(raw: string | null): Score[] {
  try {
    const value: unknown = JSON.parse(raw ?? '[]');
    if (!Array.isArray(value)) return [];
    return value.flatMap((entry): Score[] => {
      if (!entry || typeof entry !== 'object') return [];
      const { initials, score, at } = entry;
      if (typeof initials !== 'string' || !/^[A-Z]{3}$/.test(initials) ||
          !Number.isSafeInteger(score) || score < 0 || typeof at !== 'string') return [];
      const date = new Date(at);
      if (!Number.isFinite(date.getTime())) return [];
      return [{ initials, score, at: date.toISOString() }];
    }).sort((a, b) => b.score - a.score).slice(0, LIMIT);
  } catch {
    return [];
  }
}

export function placeScore(board: Score[], entry: Score): Score[] {
  return [...board, entry].sort((a, b) => b.score - a.score).slice(0, LIMIT);
}

export function readScores(): Score[] {
  try { return parseScores(localStorage.getItem(SCORE_KEY)); } catch { return []; }
}

export function writeScores(board: Score[]) {
  try { localStorage.setItem(SCORE_KEY, JSON.stringify(board)); } catch { /* Storage is optional. */ }
}

export function readSound(): boolean {
  try { return localStorage.getItem(SOUND_KEY) === 'on'; } catch { return false; }
}

export function writeSound(enabled: boolean) {
  try { localStorage.setItem(SOUND_KEY, enabled ? 'on' : 'off'); } catch { /* Storage is optional. */ }
}
