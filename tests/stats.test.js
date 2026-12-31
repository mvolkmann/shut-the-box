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

test('loadStats rejects type-corrupt fields but keeps valid ones', () => {
  const s = fakeStorage({ 'stb-stats': '{"games":"5","wins":2,"bestFlips":"3","streak":null}' });
  assert.deepEqual(loadStats(s), { games: 0, wins: 2, bestFlips: null, streak: 0 });
});

test('loadStats drops unknown keys from hand-edited JSON', () => {
  const s = fakeStorage({ 'stb-stats': '{"games":3,"evil":"x","extra":1}' });
  assert.deepEqual(loadStats(s), { games: 3, wins: 0, bestFlips: null, streak: 0 });
});

test('recordResult after type-corrupt stats produces numbers, not concatenation', () => {
  const s = fakeStorage({ 'stb-stats': '{"games":"5","wins":0,"bestFlips":null,"streak":0}' });
  const next = recordResult(s, { won: true, flips: 6 });
  assert.deepEqual(next, { games: 1, wins: 1, bestFlips: 6, streak: 1 });
  assert.equal(JSON.parse(s.store['stb-stats']).games, 1); // self-healed on disk
});
