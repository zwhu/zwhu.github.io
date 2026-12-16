import assert from 'node:assert/strict';
import test from 'node:test';

import {
  createGameState,
  handleDirectionInput,
  RAGE_MAX,
  spawnSingleBlock,
  stepGame,
  TRICK_KINDS,
  triggerUltimate,
  URGENT_WARN_MS,
} from '../rules.mjs';

function seededRng(seed = 42) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

test('gameplay climbs freely without spoiler locks, and reaching M / M+ / E lands stably on M (never M-)', () => {
  const state = createGameState({ rng: seededRng(7) });
  handleDirectionInput(state, 'up'); // 字节: I, M-, M, M+, E (ceilingIndex = 2 -> 'M')
  state.spawnTimerMs = 999999;

  for (let i = 0; i < 40; i += 1) {
    state.blocks = [];
    const b = spawnSingleBlock(state, { kind: 'nitpick', dir: 'left', text: 'ROI太低了' });
    b.progress = 0.88;
    handleDirectionInput(state, 'left');
    state.ultRemainingMs = 0;
  }

  assert.equal(state.hotStreak, true, '3+ consecutive Perfects activates hotStreak');
  assert.equal(state.faction.tiers[state.tierIndex], 'E');

  for (let p = 0; p < 3; p += 1) {
    const miss = spawnSingleBlock(state, { kind: 'nitpick', dir: 'down', text: '代码写得烂还不如AI' });
    miss.progress = 1.07;
    state.hitstopMs = 0;
    stepGame(state, 30);
  }
  assert.equal(state.pots, 3);
  assert.equal(state.phase, 'gameover');
  assert.equal(state.hitCeiling, true);
  assert.equal(state.faction.tiers[state.achievedTierIndex], 'E');
  assert.equal(state.faction.tiers[state.tierIndex], 'M');
});

test('triple interrogation burst awards bonus and urgent alert fires fast block after warning', () => {
  const state = createGameState({ rng: seededRng(17) });
  handleDirectionInput(state, 'up'); // 字节
  state.blocks = [];
  state.spawnTimerMs = 999999;

  state.tripleHitsMap.set(77, 0);
  for (let part = 1; part <= 3; part += 1) {
    const tb = spawnSingleBlock(state, {
      kind: 'triple',
      dir: 'up',
      text: `追问${part}`,
      tripleId: 77,
      triplePart: part,
    });
    tb.progress = 0.82;
    handleDirectionInput(state, 'up');
  }
  assert.equal(state.stats.triplesCleared, 1);

  state.urgentAlert = { dir: 'right', text: '周日23:50改一版', remainingMs: URGENT_WARN_MS, travelMs: 1000 };
  state.hitstopMs = 0;
  stepGame(state, URGENT_WARN_MS + 20);
  assert.equal(state.urgentAlert, null);
  assert.equal(state.blocks.length, 1);
  assert.equal(state.blocks[0].kind, 'urgent');
});

test('early 33s warmup introduces all 6 special mechanics solo and endless wave runs past 110s', () => {
  const state = createGameState({ rng: seededRng(101) });
  handleDirectionInput(state, 'up');

  let maxSimultaneousTricks = 0;
  const seenEarly = new Set();

  while (state.elapsedMs < 110000 && state.phase === 'playing') {
    stepGame(state, 50);
    const activeTricks = state.blocks.filter((b) => TRICK_KINDS.has(b.kind));
    maxSimultaneousTricks = Math.max(maxSimultaneousTricks, activeTricks.length);

    if (state.elapsedMs <= 37500) {
      for (const b of state.blocks) {
        if (TRICK_KINDS.has(b.kind) || b.kind === 'pair' || b.kind === 'triple') {
          seenEarly.add(b.kind);
        }
      }
    }

    for (const b of [...state.blocks]) {
      if (b.kind !== 'bait' && ((b.kind !== 'switch' && b.kind !== 'backstab') || b.flipped) && b.progress >= 0.45) {
        state.whiffLockMs = 0;
        handleDirectionInput(state, b.dir);
      }
    }
  }

  assert.equal(state.phase, 'playing');
  assert.equal(
    ['pair', 'triple', 'bait', 'switch', 'backstab', 'pua'].every((k) => seenEarly.has(k)),
    true,
    `expected all 6 debut types in early warmup, got: ${[...seenEarly].join(',')}`
  );
  assert.ok(maxSimultaneousTricks <= 1, `at most 1 trick block on screen at once, got ${maxSimultaneousTricks}`);
});

test('rage ultimate clears board and urgent alerts', () => {
  const state = createGameState({ rng: seededRng(29) });
  handleDirectionInput(state, 'up');
  state.blocks = [];
  state.spawnTimerMs = 999999;

  spawnSingleBlock(state, { kind: 'pua', dir: 'up', text: '能力不行先给个 I', hp: 2 });
  state.urgentAlert = { dir: 'left', text: '凌晨两点对齐下', remainingMs: 300, travelMs: 1000 };
  state.rage = RAGE_MAX;

  const ultRes = triggerUltimate(state);
  assert.equal(ultRes.type, 'ult_activated');
  assert.equal(state.urgentAlert, null);
  assert.equal(state.blocks.length, 0);
});
