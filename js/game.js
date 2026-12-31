// Pure game logic for Shut the Box. No DOM access here — rendering lives in ui.js.

/**
 * @typedef {Object} Tile
 * @property {number} value 1..12
 * @property {boolean} open
 *
 * @typedef {Object} GameState
 * @property {Tile[]} tiles        12 entries, index = value - 1
 * @property {null | [number, number]} dice
 * @property {number[]} targets    remaining targets for this roll: [total, d1, d2], consumed ones removed
 * @property {number} flips
 * @property {'ready' | 'turn' | 'won' | 'lost'} status
 */

/** @returns {GameState} a fresh game: all 12 tiles open, ready to roll. */
export function createGame() {
  return {
    tiles: Array.from({ length: 12 }, (_, i) => ({ value: i + 1, open: true })),
    dice: null,
    targets: [],
    flips: 0,
    status: 'ready',
  };
}

/**
 * Subset-sum: can any subset of openValues add up to target?
 * All tile values are positive, so sums above the target can be pruned.
 * @param {number} target
 * @param {number[]} openValues
 * @returns {boolean}
 */
export function canMakeTarget(target, openValues) {
  let reachable = new Set([0]);
  for (const value of openValues) {
    const next = new Set(reachable);
    for (const sum of reachable) {
      if (sum + value <= target) next.add(sum + value);
    }
    if (next.has(target)) return true;
    reachable = next;
  }
  return reachable.has(target);
}

/** @param {GameState} state @returns {boolean} true if any remaining target can be shut. */
export function anyTargetMakeable(state) {
  const open = state.tiles.filter(t => t.open).map(t => t.value);
  return state.targets.some(target => canMakeTarget(target, open));
}

/**
 * Roll both dice. Produces targets [total, d1, d2]; if no target is makeable
 * from the open tiles, the game ends immediately as a loss.
 * @param {GameState} state
 * @param {() => number} [rng] injectable for tests; defaults to Math.random
 * @returns {GameState} a new state; the input is never mutated
 */
export function roll(state, rng = Math.random) {
  const d1 = 1 + Math.floor(rng() * 6);
  const d2 = 1 + Math.floor(rng() * 6);
  const next = {
    ...state,
    dice: [d1, d2],
    targets: [d1 + d2, d1, d2],
    status: 'turn',
  };
  next.status = anyTargetMakeable(next) ? 'turn' : 'lost';
  return next;
}

/** @param {GameState} state @returns {number} sum of the values still open (the loss score). */
export function openTileSum(state) {
  return state.tiles.reduce((sum, t) => (t.open ? sum + t.value : sum), 0);
}

/**
 * Attempt to shut the selected tiles. The selection's sum must equal exactly
 * one remaining target, which is then consumed. On success returns a new
 * state with win/loss transitions applied; the input is never mutated.
 * @param {GameState} state
 * @param {number[]} tileIds values of the selected tiles (1..12)
 * @returns {{ ok: true, state: GameState } | { ok: false, reason: string }}
 *   reason: 'not-your-turn' | 'empty' | 'unknown-tile' | 'duplicate' | 'already-closed' | 'no-match'
 */
export function shut(state, tileIds) {
  if (state.status !== 'turn') return { ok: false, reason: 'not-your-turn' };
  if (tileIds.length === 0) return { ok: false, reason: 'empty' };
  if (tileIds.some(id => !Number.isInteger(id) || id < 1 || id > 12)) {
    return { ok: false, reason: 'unknown-tile' };
  }
  if (new Set(tileIds).size !== tileIds.length) return { ok: false, reason: 'duplicate' };
  if (tileIds.some(id => !state.tiles[id - 1].open)) return { ok: false, reason: 'already-closed' };

  const sum = tileIds.reduce((total, id) => total + id, 0);
  const targetIndex = state.targets.indexOf(sum);
  if (targetIndex === -1) return { ok: false, reason: 'no-match' };

  const targets = state.targets.slice();
  targets.splice(targetIndex, 1);
  const tiles = state.tiles.map(t => (tileIds.includes(t.value) ? { ...t, open: false } : t));
  const next = { ...state, tiles, targets, flips: state.flips + 1 };

  if (!tiles.some(t => t.open)) next.status = 'won';
  else if (anyTargetMakeable(next)) next.status = 'turn';
  else next.status = 'ready'; // this roll is exhausted — roll again
  return { ok: true, state: next };
}
