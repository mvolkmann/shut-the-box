// Stats persistence for Shut the Box. Storage is injectable ({ getItem, setItem })
// so tests can use a fake; the browser passes localStorage. No DOM access here.

export const DEFAULT_STATS = { games: 0, wins: 0, bestFlips: null, streak: 0 };

const KEY = 'stb-stats';

/**
 * Load stats from storage; missing or corrupt data falls back to defaults.
 * @param {{ getItem(key: string): string | null }} storage
 * @returns {{ games: number, wins: number, bestFlips: number | null, streak: number }}
 */
export function loadStats(storage) {
  let raw = null;
  try {
    raw = storage.getItem(KEY);
  } catch {
    raw = null;
  }
  if (raw == null) return { ...DEFAULT_STATS };
  try {
    const parsed = JSON.parse(raw);
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ...DEFAULT_STATS };
    }
    return { ...DEFAULT_STATS, ...parsed };
  } catch {
    return { ...DEFAULT_STATS };
  }
}

/**
 * Record one finished game and persist the updated stats.
 * @param {{ getItem(key: string): string | null, setItem(key: string, value: string): void }} storage
 * @param {{ won: boolean, flips: number }} result
 * @returns {{ games: number, wins: number, bestFlips: number | null, streak: number }} the new stats
 */
export function recordResult(storage, result) {
  const stats = loadStats(storage);
  const next = {
    games: stats.games + 1,
    wins: stats.wins + (result.won ? 1 : 0),
    bestFlips: result.won ? Math.min(stats.bestFlips ?? result.flips, result.flips) : stats.bestFlips,
    streak: result.won ? stats.streak + 1 : 0,
  };
  try {
    storage.setItem(KEY, JSON.stringify(next));
  } catch {
    // storage unavailable (private mode, quota): keep the in-memory stats
  }
  return next;
}
