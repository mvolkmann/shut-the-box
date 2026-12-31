import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, roll, shut, canMakeTarget, anyTargetMakeable, openTileSum } from '../js/game.js';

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

test('unmakeable roll burns the highest open tile as strike 1', () => {
  const s = createGame();
  s.tiles.forEach(t => { if (![5, 12].includes(t.value)) t.open = false; }); // open: 5, 12
  const r = roll(s, () => 0); // 1 + 1 → targets [2,1,1], none makeable from {5,12}
  assert.equal(r.status, 'ready');            // roll again after the burn
  assert.equal(r.strikes, 1);
  assert.equal(r.burned, 12);                 // highest open tile flipped
  assert.equal(r.tiles[11].open, false);
  assert.equal(r.tiles[4].open, true);
  assert.deepEqual(r.dice, [1, 1]);
});

test('second unmakeable roll burns again at strike 2', () => {
  const s = createGame();
  s.tiles.forEach(t => { if (![3, 5, 12].includes(t.value)) t.open = false; });
  const first = roll(s, () => 0);            // burn 12, strike 1
  const second = roll(first, () => 0);       // nothing makeable from {3,5} → burn 5
  assert.equal(second.status, 'ready');
  assert.equal(second.strikes, 2);
  assert.equal(second.burned, 5);
  assert.equal(second.tiles[4].open, false);
});

test('third unmakeable roll ends the game as a loss', () => {
  const s = createGame();
  s.tiles.forEach(t => { if (![3, 5, 12].includes(t.value)) t.open = false; });
  const r1 = roll(s, () => 0);               // burn 12, strike 1
  const r2 = roll(r1, () => 0);              // burn 5, strike 2
  const r3 = roll(r2, () => 0);              // nothing makeable from {3} → strike 3
  assert.equal(r3.status, 'lost');
  assert.equal(r3.strikes, 3);
  assert.equal(openTileSum(r3), 3);          // the surviving tile is the loss score
});

test('burning the last open tile wins the game', () => {
  const s = createGame();
  s.tiles.forEach(t => { if (t.value !== 12) t.open = false; });
  const r = roll(s, () => 0);                // 1+1 unmakeable from {12}; burn 12 → nothing left
  assert.equal(r.status, 'won');
  assert.equal(r.burned, 12);
});

test('createGame starts with no strikes and no burn', () => {
  const s = createGame();
  assert.equal(s.strikes, 0);
  assert.equal(s.burned, null);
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

test('shut by total consumes the total target', () => {
  const st = roll(createGame(), () => 0.5);      // [4,4], targets [8,4,4]
  const r = shut(st, [8]);                        // sum 8 = total
  assert.equal(r.ok, true);
  assert.deepEqual(r.state.targets, [4, 4]);      // total consumed, dice targets remain
  assert.equal(r.state.tiles[7].open, false);     // tile 8 closed
  assert.equal(r.state.flips, 1);
  assert.equal(r.state.status, 'turn');           // [4,4] still makeable from open tiles
});

test('shut by a single die consumes that die target only', () => {
  const seq = [0.4, 0.99]; let i = 0;
  const st = roll(createGame(), () => seq[i++]); // [3,6], targets [9,3,6]
  const r = shut(st, [3]);                       // sum 3 = the d1 target, not the total
  assert.equal(r.ok, true);
  assert.deepEqual(r.state.targets, [9, 6]);
  assert.equal(r.state.tiles[2].open, false);
});

test('doubles allow two separate die shuts from one roll', () => {
  const st = roll(createGame(), () => 0.4);      // [3,3], targets [6,3,3]
  const first = shut(st, [3]);                   // one die target
  assert.deepEqual(first.state.targets, [6, 3]);
  const second = shut(first.state, [1, 2]);      // the other die target
  assert.equal(second.ok, true);
  assert.deepEqual(second.state.targets, [6]);
  assert.equal(second.state.flips, 2);
});

test('shut rejects invalid selections without mutating state', () => {
  const st = roll(createGame(), () => 0.5);      // [4,4], targets [8,4,4]
  assert.equal(shut(st, []).reason, 'empty');
  assert.equal(shut(st, [13]).reason, 'unknown-tile');
  assert.equal(shut(st, [0]).reason, 'unknown-tile');
  st.tiles[0].open = false;                      // close tile 1
  assert.equal(shut(st, [1]).reason, 'already-closed');
  assert.equal(shut(st, [4, 4, 4]).reason, 'duplicate');
  assert.equal(shut(st, [12]).reason, 'no-match'); // sum 12 matches no target
  assert.equal(shut({ ...st, status: 'ready' }, [4]).reason, 'not-your-turn');
  assert.equal(st.flips, 0);                     // nothing consumed
});

test('closing all open tiles wins', () => {
  let st = createGame();
  st.tiles.forEach(t => { if (![2, 3, 4].includes(t.value)) t.open = false; });
  st = { ...st, status: 'turn', dice: [4, 5], targets: [9], flips: 2 };
  const r = shut(st, [2, 3, 4]);                 // sum 9 = total, nothing left open
  assert.equal(r.ok, true);
  assert.equal(r.state.status, 'won');
  assert.equal(r.state.flips, 3);
});

test('shut that exhausts the roll returns to ready for a new roll', () => {
  let st = createGame();
  st.tiles.forEach(t => { if (![5, 12].includes(t.value)) t.open = false; });
  st = { ...st, status: 'turn', dice: [2, 3], targets: [5, 2, 3], flips: 0 };
  const r = shut(st, [5]);                       // consumes total 5; tile 12 open, [2,3] unmakeable
  assert.equal(r.ok, true);
  assert.equal(r.state.status, 'ready');         // roll exhausted → roll again, NOT game over
  assert.equal(openTileSum(r.state), 12);        // loss score if a future roll is unmakeable
});

test('shut returns a new state and never mutates the input', () => {
  const st = roll(createGame(), () => 0.5);
  const before = JSON.parse(JSON.stringify(st));
  shut(st, [8]);
  assert.deepEqual(st, before);
});

test('roll on a board with no open tiles is a safe no-op', () => {
  const s = createGame();
  s.tiles.forEach(t => { t.open = false; });
  s.status = 'won';
  const r = roll(s, () => 0);
  assert.equal(r.status, 'won');
  assert.equal(r.dice, null); // untouched
});
