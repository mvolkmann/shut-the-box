import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_STATS, loadStats, recordResult } from '../js/stats.js';

const fakeStorage = (initial = {}) => {
  const store = { ...initial };
  return {
    store,
    getItem: k => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
  };
};

test('loadStats returns defaults when nothing stored', () => {
  assert.deepEqual(loadStats(fakeStorage()), DEFAULT_STATS);
});

test('loadStats returns defaults on corrupt JSON', () => {
  const s = fakeStorage({ 'stb-stats': '{not json' });
  assert.deepEqual(loadStats(s), DEFAULT_STATS);
});

test('recordResult win updates games, wins, streak, bestFlips', () => {
  const s = fakeStorage();
  assert.deepEqual(recordResult(s, { won: true, flips: 6 }), { games: 1, wins: 1, bestFlips: 6, streak: 1 });
  assert.deepEqual(recordResult(s, { won: true, flips: 4 }), { games: 2, wins: 2, bestFlips: 4, streak: 2 });
  assert.deepEqual(recordResult(s, { won: true, flips: 7 }), { games: 3, wins: 3, bestFlips: 4, streak: 3 });
  assert.equal(JSON.parse(s.store['stb-stats']).games, 3); // persisted
});

test('recordResult loss bumps games and resets streak', () => {
  const s = fakeStorage({ 'stb-stats': JSON.stringify({ games: 5, wins: 3, bestFlips: 4, streak: 2 }) });
  assert.deepEqual(recordResult(s, { won: false, flips: 3 }), { games: 6, wins: 3, bestFlips: 4, streak: 0 });
});
