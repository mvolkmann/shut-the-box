# Shut the Box

A single-player web version of the classic dice game **Shut the Box**. Twelve
numbered tiles, two dice, no dependencies, no build step — plain HTML, CSS, and
JavaScript ES modules. Your score when you win is the number of flips it took
to shut the box; when you're stuck, your score is the sum of the tiles still
open (lower is better). Stats are kept in your browser via `localStorage`.

## Rules

- 12 tiles numbered 1–12, all open at the start. Roll two six-sided dice.
- A roll produces up to three **targets**: the total (`d1 + d2`), `d1`, and `d2`.
  Each target may be used **once** per roll.
- A **shut** selects open, unselected tiles whose sum equals exactly one
  available target; that target is consumed, the tiles close, and the flip count
  increases by 1.
- You **must** shut whenever any target is makeable from the open tiles. When a
  roll is exhausted (remaining targets unmakeable), roll again.
- If a roll has **no** makeable target, that's a **strike**:
  - Strikes 1 and 2: the box flips your **highest open tile**, and you roll again.
  - Strike 3: the game ends as a **loss**, scored by the sum of the tiles still
    open.
  - Burning the last open tile wins the game.
- Shut all 12 tiles to **win**, scored by flips taken.

## Run locally

ES modules require HTTP, so open the site through any static server — not via
`file://`:

```bash
npx serve .
# or: python3 -m http.server
```

Then visit the URL it prints (e.g. `http://localhost:3000`).

## Tests

The pure game logic and stats modules are tested with Node's built-in test
runner (no dependencies):

```bash
npm test
```

## Deploy

The site is fully static. Deploy the repository root to any static host; this
project is set up for **GitHub Pages** (Settings → Pages → Source: Deploy from
a branch → `main` / `/ (root)`).
