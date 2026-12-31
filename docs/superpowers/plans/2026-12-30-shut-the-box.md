# Shut the Box Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a single-player web version of Shut the Box (12 tiles, two dice) as a zero-dependency static site deployable to GitHub Pages.

**Architecture:** Pure game logic in `js/game.js` (state machine over plain data, unit-tested in Node), localStorage stats in `js/stats.js` (injectable storage), and thin DOM rendering in `js/ui.js`. No framework, no build step.

**Tech Stack:** Vanilla HTML/CSS/JS (ES modules), Node built-in test runner (`node --test`), GitHub Pages.

**Spec:** `docs/superpowers/specs/2026-12-30-shut-the-box-design.md`

## Global Constraints

- No dependencies, no build step — plain ES modules served statically.
- Game logic must stay pure (no DOM access in `game.js` / `stats.js`); UI code lives only in `ui.js`.
- Rules exactly as formalized in the spec's "Rules" section: targets `[total, d1, d2]`, each consumed once per roll; must shut when any target is makeable; unmakeable roll → immediate loss; win = all 12 closed (score: flips); loss score = sum of open tile values. *(The "immediate loss" clause was superseded during Task 4 by the three-strike burn rule — see the spec's "Rules (formalized)" and the ledger.)*
- Tests run with `node --test` (Node LTS ≥ 20 installed via nvm; use `bash -l -c "..."` so nvm loads).
- Stats key in localStorage: `stb-stats`.

## Review Focus

Failure modes the spec implies but that no single task's happy-path tests would catch — each is pinned to a task below:

1. **Invalid selections** (closed tile, duplicate tile, sum matching no target) must leave game state unchanged and surface a clear message — Task 2 tests + Task 4 browser check.
2. **Doubles** (`d1 === d2`) must allow two separate die-value shuts from one roll (e.g. 3+3: shut {3} then {1,2}) — Task 2 tests.
3. **Unmakeable roll** must end the game immediately as a loss, not leave a dead 'turn' state — Task 1 tests. *(Superseded: see the spec's "Rules (formalized)" — an unmakeable roll is a strike; strikes 1–2 burn the highest open tile, strike 3 ends the game.)*
4. **Missing or corrupt localStorage stats** (first visit, hand-edited JSON) must fall back to defaults without crashing — Task 3 tests.
5. **A finished game must record stats exactly once**, even if the player clicks around after the banner appears — Task 4 browser check.

---

### Task 1: Scaffolding + game state and roll

**Files:**
- Create: `package.json`
- Create: `js/game.js`
- Create: `tests/game.test.js`
- Repo is already `git init`-ed on `main` with a placeholder identity (Mark <mark@local>).

**Interfaces:**
- Produces (used by Tasks 2 and 4):
  - `GameState` shape: `{ tiles: [{value: number, open: boolean}] (12 entries, index = value-1), dice: null | [number, number], targets: number[], flips: number, status: 'ready' | 'turn' | 'won' | 'lost' }`
  - `createGame(): GameState`
  - `roll(state: GameState, rng?: () => number): GameState` — returns a NEW state; never mutates
  - `canMakeTarget(target: number, openValues: number[]): boolean`
  - `anyTargetMakeable(state: GameState): boolean`
  - `openTileSum(state: GameState): number`

- [ ] **Step 1: Write the failing tests** — `tests/game.test.js` (node:test + node:assert/strict):

```js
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
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `bash -l -c "node --test tests/game.test.js"`
Expected: FAIL — cannot find module `../js/game.js`

- [ ] **Step 3: Create `package.json` and implement `js/game.js`**

`package.json`: `{ "name": "shut-the-box", "private": true, "type": "module", "scripts": { "test": "node --test tests/" } }`

`js/game.js` implements the interfaces above. `canMakeTarget` uses subset-sum DP over a `Set` of reachable sums (values ≤ 12, target ≤ 12 — trivial sizes). `roll` computes `d = 1 + Math.floor(rng() * 6)`, builds `targets = [d1+d2, d1, d2]`, and sets `status` to `'lost'` when `!anyTargetMakeable`, else `'turn'`. `openTileSum` sums `value` of open tiles.

- [ ] **Step 4: Run tests to verify they pass**

Run: `bash -l -c "node --test tests/game.test.js"`
Expected: PASS (7 tests)

- [ ] **Step 5: Commit**

```bash
git add package.json js/game.js tests/game.test.js docs/superpowers/specs
git commit -m "add game state, roll, and subset-sum helpers with tests"
```

---

### Task 2: `shut()` — validation, target consumption, win/loss

**Files:**
- Modify: `js/game.js`
- Modify: `tests/game.test.js`

**Interfaces:**
- Consumes: everything from Task 1.
- Produces (used by Task 4):
  - `shut(state: GameState, tileIds: number[]): { ok: true, state: GameState } | { ok: false, reason: string }` — returns a NEW state on success; input never mutated.
  - `reason` values: `'not-your-turn'` (status !== 'turn'), `'empty'`, `'unknown-tile'` (id not 1–12), `'duplicate'`, `'already-closed'`, `'no-match'` (sum equals no remaining target).

- [ ] **Step 1: Write the failing tests** — append to `tests/game.test.js`. Dice mapping: `d = 1 + floor(rng() * 6)`, so `rng() = 0.5 → 4`, `0.4 → 3`, `0.99 → 6`, `0 → 1`. All sequences below are hand-verified; keep them exact:

```js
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

test('shut that leaves no makeable target loses the game', () => {
  let st = createGame();
  st.tiles.forEach(t => { if (![5, 12].includes(t.value)) t.open = false; });
  st = { ...st, status: 'turn', dice: [2, 3], targets: [5, 2, 3], flips: 0 };
  const r = shut(st, [5]);                       // consumes total 5; tile 12 open, [2,3] unmakeable
  assert.equal(r.ok, true);
  assert.equal(r.state.status, 'lost');
  assert.equal(openTileSum(r.state), 12);        // loss score for the UI
});

test('shut returns a new state and never mutates the input', () => {
  const st = roll(createGame(), () => 0.5);
  const before = JSON.parse(JSON.stringify(st));
  shut(st, [8]);
  assert.deepEqual(st, before);
});
```

- [ ] **Step 2: Run tests to verify the new ones fail**

Run: `bash -l -c "node --test tests/game.test.js"`
Expected: FAIL — `shut is not defined` / not exported

- [ ] **Step 3: Implement `shut(state, tileIds)` in `js/game.js`**

Validation order: `status !== 'turn'` → `'not-your-turn'`; empty ids → `'empty'`; any id outside 1–12 → `'unknown-tile'`; duplicates → `'duplicate'`; any selected tile closed → `'already-closed'`; sum not equal to any entry of `state.targets` → `'no-match'`. On success: copy state, remove tiles (set `open: false`), remove the FIRST target equal to the sum, `flips + 1`, then: no open tiles → `'won'`; else `!anyTargetMakeable` → `'lost'`; else `'turn'`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `bash -l -c "node --test tests/game.test.js"`
Expected: PASS (all tests)

- [ ] **Step 5: Commit**

```bash
git add js/game.js tests/game.test.js
git commit -m "add shut() with validation, target consumption, and win/loss transitions"
```

---

### Task 3: Stats (localStorage-backed)

**Files:**
- Create: `js/stats.js`
- Create: `tests/stats.test.js`

**Interfaces:**
- Produces (used by Task 4):
  - `DEFAULT_STATS = { games: 0, wins: 0, bestFlips: null, streak: 0 }`
  - `loadStats(storage): stats` — `storage` is `{ getItem(key), setItem(key, value) }`; key `'stb-stats'`; missing/corrupt JSON → `{ ...DEFAULT_STATS }`
  - `recordResult(storage, result): stats` — `result = { won: boolean, flips: number }`; loads, updates (`games+1`; if won: `wins+1`, `streak+1`, `bestFlips = min(bestFlips ?? flips, flips)`; if lost: `streak = 0`), persists, returns the new stats.

- [ ] **Step 1: Write the failing tests** — `tests/stats.test.js`:

```js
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
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `bash -l -c "node --test tests/stats.test.js"`
Expected: FAIL — cannot find module

- [ ] **Step 3: Implement `js/stats.js`** per the interfaces above. `loadStats` try/catches `JSON.parse`; any throw or non-object result → defaults.

- [ ] **Step 4: Run tests to verify they pass**

Run: `bash -l -c "node --test tests/stats.test.js"`
Expected: PASS (4 tests)

- [ ] **Step 5: Commit**

```bash
git add js/stats.js tests/stats.test.js
git commit -m "add localStorage-backed stats with injectable storage"
```

---

### Task 4: UI — index.html, style.css, js/ui.js + browser verification

**Files:**
- Create: `index.html`
- Create: `style.css`
- Create: `js/ui.js`

**Interfaces:**
- Consumes: `createGame`, `roll`, `shut`, `openTileSum` (Task 1–2); `loadStats`, `recordResult`, `DEFAULT_STATS` (Task 3).
- Produces: the playable page. No exports from `ui.js` (it wires itself up on `DOMContentLoaded`).

DOM contract `ui.js` must honor (verified in Step 4):
- Tile buttons: `data-value="1".."12"`, class `tile`, class `closed` when shut, class `selected` when selected; `disabled` when not selectable.
- Dice display `#dice` shows both values (text is fine, e.g. "🎲 4 + 3"); targets list `#targets` shows remaining target values with consumed ones struck through (class `used`).
- `#flips` counter; `#roll` and `#shut` buttons; `#message` for errors/win/loss text; `#new-game` button; `#stats` bar showing games, wins, best flips, streak.
- Roll disabled unless `status === 'ready'`; Shut enabled only while `status === 'turn'`; clicking a tile toggles selection; selection sum shown live in `#message` area or a `#sum` element.
- On transition to `won`/`lost`, call `recordResult` EXACTLY ONCE (guard with a flag reset on new game), show banner: win → "You shut the box in N flips!"; loss → "Stuck — N points left open." Then stats bar refreshes.
- New game resets state and selection (stats persist).
- Invalid shut → `#message` shows a human sentence per `reason` (e.g. `'no-match'` → "Those tiles don't add up to any open target."), state unchanged.
- Tiles animate shut via a CSS class transition (flip/rotate), not instant repaint.

- [ ] **Step 1: Create `index.html`** — semantic shell: header (title + `#stats`), main board (`#board` tile grid), controls (`#dice`, `#targets`, `#flips`, `#roll`, `#shut`, `#new-game`), `#message`, footer with one-line how-to-play. `<meta name="viewport" content="width=device-width, initial-scale=1">`, `<script type="module" src="js/ui.js">`, link `style.css`.

- [ ] **Step 2: Create `style.css`** — felt-green table background, tile grid (6 columns desktop, 4 or 3 on narrow screens via media query), wood-toned tile buttons with `.closed` flip animation (`transform: rotateX()` + transition, or keyframes), `.selected` highlight, button/message styling. Keep it clean and readable; this is the builder's-call area from the spec.

- [ ] **Step 3: Implement `js/ui.js`** — render function over `GameState` + selection array; event wiring per the DOM contract; `rng` defaults to `Math.random`.

- [ ] **Step 4: Serve and verify in a real browser** (this task's test cycle — DOM code is not unit-tested):

Run: `bash -l -c "npx --yes serve -l 3000 ."` in background, then open `http://localhost:3000` with the chrome-devtools tools and check, via snapshot + screenshot + scripted clicks:
1. Initial render: 12 open tiles, stats bar shows zeros, Roll enabled, Shut disabled.
2. Roll → dice and three targets appear; select tiles matching a target → Shut closes them, flips increments, consumed target struck through.
3. Select a bad combination → Shut shows the error message and nothing changes (Review Focus #1).
4. Play to a loss or win (use `evaluate_script` to drive `game.js` functions directly if clicking is slow) → banner appears, stats update; reload → stats persist, game resets (Review Focus #4/#5 context).
5. After the banner, clicking Roll/Shut/tiles does nothing further and stats don't double-record (Review Focus #5).
6. Screenshot the final state for the human partner.

- [ ] **Step 5: Commit**

```bash
git add index.html style.css js/ui.js
git commit -m "add playable UI with tile selection, dice targets, and stats"
```

---

### Task 5: README + GitHub Pages deployment

**Files:**
- Create: `README.md`

**Interfaces:**
- Consumes: the finished site from Tasks 1–4.

- [ ] **Step 1: Write `README.md`** — one-paragraph what-it-is, the rules (from the spec), local run (`npx serve .` or any static server; ES modules need http, not file://), and deploy notes.

- [ ] **Step 2: Create the GitHub repo and push**

```bash
gh repo create shut-the-box --public --source . --remote origin --push
```

If `gh` fails with 401 (the sandbox's `GH_TOKEN` is currently invalid for the API), stop and ask the human partner to either create an empty public repo named `shut-the-box` on GitHub, or fix the token with `sbx secret set github --sandbox <sandbox-name> -t "$(gh auth token)"` on their host. Then:

```bash
git remote add origin https://github.com/<owner>/shut-the-box.git
git push -u origin main
```

(Git pushes work via the sandbox proxy even when `gh auth status` complains.)

- [ ] **Step 3: Enable GitHub Pages from `main`**

```bash
gh api -X POST repos/<owner>/shut-the-box/pages -f "source[branch]=main" -f "source[path]=/"
```

If the API call 401s, ask the human partner to enable it: repo → Settings → Pages → Source: Deploy from a branch → `main` / `/ (root)` → Save.

- [ ] **Step 4: Verify the live site** — open `https://<owner>.github.io/shut-the-box/` with chrome-devtools, confirm it renders and plays (same checks as Task 4 Step 4, items 1–2), screenshot for the human partner, and report the URL.

- [ ] **Step 5: Commit**

```bash
git add README.md
git commit -m "add README"
git push origin main
```
