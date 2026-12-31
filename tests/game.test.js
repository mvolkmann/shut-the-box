import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, roll, canMakeTarget, anyTargetMakeable, openTileSum } from '../js/game.js';

test('createGame starts 12 open tiles, ready', () => {
  const s = createGame();
  assert.equal(s.tiles.length, 12);
  assert.ok(s.tiles.every((t, i) => t.value === i + 1 && t.open));
  assert.equal(s.status, 'ready');
  assert.equal(s.flips, 0);
  assert.equal(s.dice, null);
});

test('roll sets dice in 1..6, targets [total, d1, d2], status turn', () => {
  const s = roll(createGame(), () => 0.5); // → 4 + 4
  assert.deepEqual(s.dice, [4, 4]);
  assert.deepEqual(s.targets, [8, 4, 4]);
  assert.equal(s.status, 'turn');
});

test('roll when nothing is makeable ends the game as a loss', () => {
  const s = createGame();
  s.tiles.forEach(t => { if (t.value !== 12) t.open = false; }); // only 12 open
  const r = roll(s, () => 0); // 1 + 1 → targets [2,1,1], none makeable from {12}
  assert.equal(r.status, 'lost');
  assert.deepEqual(r.dice, [1, 1]);
});

test('roll does not mutate the input state', () => {
  const s = createGame();
  roll(s);
  assert.equal(s.status, 'ready');
  assert.equal(s.dice, null);
});

test('canMakeTarget subset-sum basics', () => {
  assert.equal(canMakeTarget(7, [4, 3, 12]), true);   // 4+3
  assert.equal(canMakeTarget(7, [4, 12]), false);
  assert.equal(canMakeTarget(2, [1, 1]), true);
  assert.equal(canMakeTarget(1, []), false);
  assert.equal(canMakeTarget(5, [5]), true);
});

test('anyTargetMakeable / openTileSum', () => {
  const s = createGame();
  assert.equal(anyTargetMakeable({ ...s, targets: [7] }), true);
  assert.equal(openTileSum(s), 78); // 1+...+12
});
