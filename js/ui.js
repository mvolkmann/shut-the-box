// DOM rendering and event wiring. All game rules live in game.js; this file
// only renders state and translates clicks into roll()/shut() calls.

import { createGame, roll, shut, openTileSum, MAX_STRIKES } from './game.js';
import { loadStats, recordResult } from './stats.js';

const MESSAGES = {
  'empty': 'Select some tiles first.',
  'unknown-tile': "That isn't a tile on the board.",
  'duplicate': 'Each tile can only be selected once.',
  'already-closed': 'That tile is already shut.',
  'no-match': "Those tiles don't add up to any open target.",
  'not-your-turn': 'Roll the dice first.',
};

let state = createGame();
let selection = [];          // selected tile values
let lastRollTargets = null;  // the original [total, d1, d2] of the current roll, for display
let statsRecorded = false;   // a finished game records stats exactly once
let stats = loadStats(localStorage);

const els = {
  board: document.getElementById('board'),
  dice: document.getElementById('dice'),
  targets: document.getElementById('targets'),
  flips: document.getElementById('flips'),
  sum: document.getElementById('sum'),
  roll: document.getElementById('roll'),
  shut: document.getElementById('shut'),
  newGame: document.getElementById('new-game'),
  message: document.getElementById('message'),
  stats: document.getElementById('stats'),
};

const tileButtons = new Map();

function buildBoard() {
  for (let value = 1; value <= 12; value++) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tile';
    btn.textContent = String(value);
    btn.dataset.value = String(value);
    btn.setAttribute('aria-label', `Tile ${value}`);
    btn.addEventListener('click', () => toggleSelect(value));
    els.board.appendChild(btn);
    tileButtons.set(value, btn);
  }
}

function toggleSelect(value) {
  if (state.status !== 'turn') return;
  if (!state.tiles[value - 1].open) return;
  const i = selection.indexOf(value);
  if (i === -1) selection.push(value);
  else selection.splice(i, 1);
  render();
}

function setMessage(text, cls) {
  els.message.className = cls || '';
  els.message.textContent = text;
}

function handleGameEnd() {
  if (!statsRecorded) {
    stats = recordResult(localStorage, { won: state.status === 'won', flips: state.flips });
    statsRecorded = true;
  }
}

function render() {
  for (const [value, btn] of tileButtons) {
    const open = state.tiles[value - 1].open;
    const selected = open && selection.includes(value);
    btn.classList.toggle('closed', !open);
    btn.classList.toggle('selected', selected);
    btn.disabled = !open || state.status !== 'turn';
    btn.setAttribute('aria-pressed', String(selected));
  }

  els.dice.textContent = state.dice
    ? `🎲 ${state.dice[0]} + ${state.dice[1]} = ${state.dice[0] + state.dice[1]}`
    : 'Roll to play';

  // Show the roll's three targets; consumed ones stay visible, struck through.
  // Doubles ([6,3,3]) are matched by count so the right copies get struck.
  // Only during an active turn — an exhausted or burned roll leaves no live targets.
  els.targets.textContent = '';
  if (lastRollTargets && state.status === 'turn') {
    const remaining = [...state.targets];
    for (const target of lastRollTargets) {
      const span = document.createElement('span');
      span.className = 'target';
      span.textContent = String(target);
      const idx = remaining.indexOf(target);
      if (idx !== -1) remaining.splice(idx, 1);
      else span.classList.add('used');
      els.targets.appendChild(span);
    }
  }

  els.flips.textContent = `Flips: ${state.flips}`;
  els.sum.textContent = selection.length
    ? `Selected: ${selection.reduce((a, b) => a + b, 0)}`
    : '';
  els.roll.disabled = state.status !== 'ready';
  els.roll.title = state.status === 'turn'
    ? 'Locked until this roll’s targets are all shut or impossible'
    : '';
  els.shut.disabled = state.status !== 'turn';

  if (state.status === 'ready') {
    if (state.burned != null) {
      setMessage(
        `No tiles can cover this roll — the box flips your ${state.burned}! ` +
        `Strike ${state.strikes} of ${MAX_STRIKES}. Roll again.`,
        'burn');
    } else {
      setMessage('Roll the dice to start your turn.');
    }
  } else if (state.status === 'turn') {
    setMessage(selection.length
      ? ''
      : 'Pick tiles that match a target, then Shut — Roll unlocks only when this roll is exhausted.');
  } else if (state.status === 'won') {
    setMessage(`You shut the box in ${state.flips} flip${state.flips === 1 ? '' : 's'}!`, 'won');
  } else if (state.status === 'lost') {
    const left = openTileSum(state);
    setMessage(`Stuck — ${left} point${left === 1 ? '' : 's'} left open.`, 'lost');
  }

  renderStats();
}

function renderStats() {
  const best = stats.bestFlips == null ? '—' : `${stats.bestFlips} flips`;
  els.stats.textContent =
    `Games: ${stats.games} · Wins: ${stats.wins} · Best: ${best} · Streak: ${stats.streak}`;
}

els.roll.addEventListener('click', () => {
  if (state.status !== 'ready') return;
  state = roll(state);
  // A burned roll has no makeable targets — don't show them.
  lastRollTargets = state.status === 'turn' ? [...state.targets] : null;
  selection = [];
  statsRecorded = false;
  if (state.status === 'lost' || state.status === 'won') handleGameEnd();
  render();
});

els.shut.addEventListener('click', () => {
  if (state.status !== 'turn') return;
  const result = shut(state, selection);
  if (!result.ok) {
    setMessage(MESSAGES[result.reason] || 'That shut isn’t allowed.', 'error');
    return; // state and selection unchanged
  }
  state = result.state;
  selection = [];
  if (state.status === 'won' || state.status === 'lost') handleGameEnd();
  render();
});

els.newGame.addEventListener('click', () => {
  state = createGame();
  selection = [];
  lastRollTargets = null;
  statsRecorded = false;
  render();
});

buildBoard();
render();
