// Stats persistence for Shut the Box. Storage is injectable ({ getItem, setItem })
// so tests can use a fake; the browser passes localStorage. No DOM access here.

export const DEFAULT_STATS = { games: 0, wins: 0, bestFlips: null, streak: 0 };

const KEY = 'stb-stats';

/** A stats counter must be a non-negative integer; anything else is corrupt. */
const isCount = v => Number.isInteger(v) && v >= 0;

/**
 * Load stats from storage; missing, corrupt, or type-invalid data falls back
 * to defaults, field by field (hand-edited JSON may parse yet carry garbage).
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
    return {
      games: isCount(parsed.games) ? parsed.games : DEFAULT_STATS.games,
      wins: isCount(parsed.wins) ? parsed.wins : DEFAULT_STATS.wins,
      bestFlips: parsed.bestFlips === null || isCount(parsed.bestFlips)
        ? parsed.bestFlips
        : DEFAULT_STATS.bestFlips,
      streak: isCount(parsed.streak) ? parsed.streak : DEFAULT_STATS.streak,
    };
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
