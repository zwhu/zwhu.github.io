// 入口主循环与输入绑定（↑↓←→ / WASD + 空格怒气掀桌大招 + 画布点击/滑屏 + 移动端十字键）

import { createAudio } from './audio.mjs';
import {
  createGameState,
  handleDirectionInput,
  RAGE_MAX,
  selectFaction,
  stepGame,
  triggerUltimate,
} from './rules.mjs';
import {
  CANVAS_H,
  CANVAS_W,
  CENTER_X,
  CENTER_Y,
  getGameoverRects,
  getRageBarRect,
  getSelectCardRects,
  renderGame,
} from './render.mjs';

const STORAGE_KEY = 'only_attack_best_v2';

function loadBestScore() {
  try {
    return Number(localStorage.getItem(STORAGE_KEY)) || 0;
  } catch {
    return 0;
  }
}

function saveBestScore(score) {
  try {
    localStorage.setItem(STORAGE_KEY, String(score));
  } catch {
    // ignore storage errors
  }
}

const KEY_TO_DIR = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
};

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const muteBtn = document.getElementById('mute-btn');
const resetBtn = document.getElementById('reset-btn');
const ultBtn = document.getElementById('ult-btn');
const dpadButtons = document.querySelectorAll('[data-dir]');

canvas.width = CANVAS_W;
canvas.height = CANVAS_H;

const audio = createAudio();
const state = createGameState({ bestScore: loadBestScore() });

function syncUltButton() {
  if (!ultBtn) return;
  const ready = state.phase === 'playing' && state.rage >= RAGE_MAX && state.ultRemainingMs <= 0;
  ultBtn.disabled = !ready;
  ultBtn.classList.toggle('ready', ready);
}

function dispatchUlt() {
  const res = triggerUltimate(state);
  if (res.type === 'ult_activated') {
    audio.ultBoom();
    saveBestScore(state.bestScore);
    syncUltButton();
  }
}

function dispatchDir(dir) {
  const prevTier = state.tierIndex;
  const prevPots = state.pots;
  const prevDouble = state.stats.doubleBinds;
  const prevTriples = state.stats.triplesCleared;
  const prevUlts = state.stats.ultsUsed;

  const res = handleDirectionInput(state, dir);

  if (state.stats.ultsUsed > prevUlts) {
    audio.ultBoom();
  } else if (res.type === 'selected' || res.type === 'restart' || res.type === 'back_to_select') {
    audio.select();
  } else if (res.type === 'ult_hit' || res.type === 'ult_laser_free') {
    audio.ultLaser();
  } else if (res.type === 'perfect') {
    if (state.stats.doubleBinds > prevDouble || state.stats.triplesCleared > prevTriples) audio.pairBonus();
    else audio.perfect();
  } else if (res.type === 'hit') {
    if (state.stats.doubleBinds > prevDouble || state.stats.triplesCleared > prevTriples) audio.pairBonus();
    else audio.hit();
  } else if (res.type === 'clash') {
    audio.clash();
  } else if (res.type === 'whiff') {
    audio.whiff();
  }

  if (state.phase === 'playing') {
    if (state.tierIndex > prevTier) audio.tierUp();
  }
  if (state.pots > prevPots) {
    audio.damage();
  }
  if (state.bestScore > 0) {
    saveBestScore(state.bestScore);
  }
  syncUltButton();
}

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space') {
    if (state.phase === 'playing') {
      e.preventDefault();
      if (!e.repeat) dispatchUlt();
    }
    return;
  }
  const dir = KEY_TO_DIR[e.code];
  if (!dir) return;
  e.preventDefault();
  if (e.repeat) return;
  dispatchDir(dir);
});

for (const btn of dpadButtons) {
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    dispatchDir(btn.dataset.dir);
  });
}

if (ultBtn) {
  ultBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    dispatchUlt();
  });
}

function canvasCoords(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((clientX - rect.left) / rect.width) * CANVAS_W,
    y: ((clientY - rect.top) / rect.height) * CANVAS_H,
  };
}

function hitRect(pt, r) {
  return r && pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h;
}

let pointerStart = null;

canvas.addEventListener('pointerdown', (e) => {
  const pt = canvasCoords(e.clientX, e.clientY);
  pointerStart = { x: e.clientX, y: e.clientY, pt };

  if (state.phase === 'select') {
    const cards = getSelectCardRects();
    for (const [id, r] of Object.entries(cards)) {
      if (hitRect(pt, r)) {
        const next = selectFaction(state, id, 'campaign');
        Object.assign(state, next);
        audio.select();
        pointerStart = null;
        return;
      }
    }
    return;
  }

  if (state.phase === 'playing' && hitRect(pt, getRageBarRect()) && state.rage >= RAGE_MAX) {
    dispatchUlt();
    pointerStart = null;
    return;
  }

  if (state.phase === 'gameover') {
    const btns = getGameoverRects();
    if (hitRect(pt, btns.retry)) {
      dispatchDir('up');
      pointerStart = null;
    } else if (hitRect(pt, btns.switchFaction)) {
      dispatchDir('down');
      pointerStart = null;
    }
  }
});

canvas.addEventListener('pointerup', (e) => {
  if (!pointerStart) return;
  const dxSwipe = e.clientX - pointerStart.x;
  const dySwipe = e.clientY - pointerStart.y;
  const pt = pointerStart.pt;
  pointerStart = null;

  if (state.phase !== 'playing') return;

  if (Math.hypot(dxSwipe, dySwipe) >= 22) {
    if (Math.abs(dxSwipe) > Math.abs(dySwipe)) {
      dispatchDir(dxSwipe > 0 ? 'right' : 'left');
    } else {
      dispatchDir(dySwipe > 0 ? 'down' : 'up');
    }
    return;
  }

  const qx = pt.x - CENTER_X;
  const qy = pt.y - CENTER_Y;
  if (Math.hypot(qx, qy) < 16) return;
  if (Math.abs(qx) > Math.abs(qy)) {
    dispatchDir(qx > 0 ? 'right' : 'left');
  } else {
    dispatchDir(qy > 0 ? 'down' : 'up');
  }
});

muteBtn.addEventListener('click', () => {
  const muted = audio.toggleMute();
  muteBtn.textContent = muted ? '音效: 关' : '音效: 开';
  canvas.focus();
});

resetBtn.addEventListener('click', () => {
  const reset = createGameState({ bestScore: state.bestScore });
  Object.assign(state, reset);
  audio.select();
  syncUltButton();
  canvas.focus();
});

window.__onlyAttack = {
  state,
  dispatchDir,
  dispatchUlt,
  step: (ms) => {
    const prevPots = state.pots;
    const prevUlts = state.stats.ultsUsed;
    const prevAlerts = state.alertTriggeredCount;
    stepGame(state, ms);
    if (state.alertTriggeredCount > prevAlerts) audio.pagerBeep();
    if (state.stats.ultsUsed > prevUlts) audio.ultBoom();
    else if (state.pots > prevPots) audio.damage();
    syncUltButton();
    renderGame(ctx, state);
  },
};

let lastTs = performance.now();
function frame(now) {
  const rawDt = Math.min(50, Math.max(0, now - lastTs));
  lastTs = now;
  const prevPots = state.pots;
  const prevUlts = state.stats.ultsUsed;
  const prevAlerts = state.alertTriggeredCount;
  stepGame(state, rawDt);
  if (state.alertTriggeredCount > prevAlerts) {
    audio.pagerBeep();
  }
  if (state.stats.ultsUsed > prevUlts) {
    audio.ultBoom();
  } else if (state.pots > prevPots) {
    if (state.phase === 'gameover' && state.hitCeiling) {
      audio.ceilingClang();
    } else {
      audio.damage();
    }
    saveBestScore(state.bestScore);
  }
  syncUltButton();
  renderGame(ctx, state);
  requestAnimationFrame(frame);
}

renderGame(ctx, state);
requestAnimationFrame(frame);
