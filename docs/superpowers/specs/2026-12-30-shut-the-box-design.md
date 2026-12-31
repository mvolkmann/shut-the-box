# Shut the Box — Design

**Date:** 2026-12-30
**Status:** Approved by human partner in conversation (design sketch + "Okay, build it")

## Intent & why

A classic Shut the Box game that runs entirely in the browser, playable on desktop and
phone, shared via a GitHub Pages link. Single player, 12 tiles, two dice, chasing a low
flip count. The human partner wants something they can deploy and play themselves — no
accounts, no backend.

## Goals

- Playable classic rules with 12 tiles (1–12) and two dice.
- Satisfying tile-shut interaction (click to select, flip-down animation).
- Personal stats worth replaying for, stored locally.
- Works on desktop and phone.
- Zero-dependency static site: open the files, it plays.

## Non-goals / anti-goals

- No accounts, server, online multiplayer, or leaderboards.
- No AI opponent.
- No build tooling (no bundler, no framework, no compile step).
- No persistence of an in-progress game across refresh (a refresh starts a new game).
- A failure would be: needing a backend, needing a build step to play, or rules that
  contradict the classic game.

## Constraints

- GitHub Pages static hosting only → everything client-side.
- Approach A (plain HTML/CSS/JS, ES modules, no dependencies) chosen by the human
  partner. Alternatives rejected: Vite + framework (tooling buys nothing for one
  screen), canvas rendering (DOM tiles are simpler and accessible).
- Game logic must be pure and unit-testable in Node with the built-in test runner
  (`node --test`); Node LTS installed in the dev environment.
- UI verified in a real browser (screenshot + scripted interaction), since DOM code
  is not unit-tested.

## Rules (formalized)

Classic Shut the Box, single player:

- 12 tiles numbered 1–12, all open at start. Two six-sided dice per turn.
- A roll produces up to three **targets**: the total (`d1+d2`), `d1`, and `d2`.
  Each target may be used **once** per roll. (Formalization is a builder call: the
  approved sketch said "shut tiles summing to the total, or to each die individually";
  "each target once" is the clean rule that makes that precise, including doubles.)
- A **shut** selects open, unselected tiles whose sum equals exactly one available
  target; that target is consumed, the tiles close, and the flip count increases by 1.
- The player **must** shut whenever any target is makeable from the open tiles; the
  turn continues until the roll is exhausted or the game is won or lost. (Also a
  formalization: the standard "you're out if you can't shut" rule, made strict so the
  UI never has a dead end.)
- When a roll is **exhausted** (remaining targets unmakeable after the shuts made),
  the player rolls again.
- Rolling when **no** target is makeable from the open tiles is a **strike**. The
  1st and 2nd strikes burn the highest open tile (the box flips it) and the player
  rolls again; the **3rd strike** ends the game as a **loss**. Burning the last open
  tile wins. *(Decision, delegated by the human partner: simulations of the strict
  classic out-rule made 12-tile Shut the Box unwinnable — 0.0–0.1% over 8,000 games,
  because tile 12 shuts only via 6+6 and games last ~4.5 rolls. The burn/strike
  variant wins ~65% with decent play while keeping the classic loss score.)*
- All 12 tiles closed → **win**, scored by flips taken.
- Stuck → **loss**, scored by the sum of the values still open (lower is better).
- Stats (localStorage): games played, wins, best flips-to-shut-all, current win streak
  (consecutive wins, reset on a loss).

## File structure

```
index.html            page shell
style.css             felt-green theme, tile flip animation, responsive grid
js/game.js            pure game logic (state, roll, shut, subset-sum helpers)
js/stats.js           localStorage-backed stats (storage injectable for tests)
js/ui.js              DOM rendering + event wiring (no logic)
tests/game.test.js    node:test unit tests for game.js
tests/stats.test.js   node:test unit tests for stats.js
README.md             what it is, rules, local run, deploy notes
```

## Deployment

Git repo → GitHub → GitHub Pages from the `main` branch (repo root). The sandbox
injects git credentials for HTTPS pushes; the `gh` API token is currently invalid
(401), so repo creation / Pages enabling may need the human partner (create an empty
public repo named `shut-the-box`, or fix the token via `sbx secret set github`).

## Left to the builder

- Exact visual style and palette (proposal: clean felt-table green, wood-toned tiles).
- Tile flip animation details and responsive breakpoints.
- Error-message copy for invalid selections.
- Whether to surface remaining targets visually (proposal: yes — dice pips plus the
  three target values with used ones struck through).
