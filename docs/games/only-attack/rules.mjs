// 核心状态机 v3.0：七类职场攻击玩法 + 连续Perfect青轴暴走 + 半夜@你红灯预警 + 波浪式呼吸难度 + 终审铁锁退回M

import {
  COMMON_BACKSTABS,
  COMMON_PAIRS,
  COMMON_TRIPLES,
  COMMON_URGENTS,
  DIRECTIONS,
  FACTIONS,
  FACTION_ORDER,
  OPPOSITE_DIR,
} from './factions.mjs';

export const HIT_START = 0.36;       // 外圈安全拍碎区起点
export const PERFECT_START = 0.77;   // 内圈高收益原路反抽起点
export const IMPACT_LIMIT = 1.06;    // 触碰底线背锅
export const BAIT_TRAP_START = 0.38;
export const BAIT_POP_AT = 0.79;
export const TRICK_FLIP_AT = 0.36;
export const TRICK_PAUSE_MS = 220;

export const MAX_POTS = 3;           // 3 个锅直接挂
export const WHIFF_LOCK_MS = 175;
export const CLASH_HOLD_MS = 860;
export const CRONY_STUN_MS = 2600;   // 贴脸反抽黑锅可砸晕嫡系封锁该侧轨道 2.6 秒！
export const ENDING_GUARD_MS = 600;
export const HITS_PER_TIER = 10;
export const URGENT_WARN_MS = 480;   // 半夜夺命 @你 提前 480ms 红灯闪烁预警

export const RAGE_MAX = 100;
export const ULT_DURATION_MS = 5200;
export const RAGE_OVERFLOW_AUTO = 4;

export const TRICK_KINDS = new Set(['bait', 'switch', 'backstab', 'pua', 'urgent']);

// 前 31 秒黄金上手期：6 种核心花样在干净空场上逐一慢速亮相，零突袭挫败感
const EARLY_DEBUT_PLAN = [
  { atMs: 4800, kind: 'pair', tip: '正反双标：按顺序迎击两边的矛盾话术！' },
  { atMs: 9200, kind: 'triple', tip: '灵魂三连问：同一方向连按 3 次快速拍碎！' },
  { atMs: 13800, kind: 'bait', tip: '金色虚线是画饼陷阱：别按键，等它自己破！' },
  { atMs: 18200, kind: 'switch', tip: '橙砖甩锅变道：看地面发光箭头跳去哪边再打！' },
  { atMs: 22600, kind: 'backstab', tip: '青砖笑里藏刀：半途绕去对面，按反方向！' },
  { atMs: 27000, kind: 'pua', tip: '紫砖高压 PUA：同方向连敲两下砸碎！' },
];

const PERP_DIRS = {
  left: ['up', 'down'],
  right: ['up', 'down'],
  up: ['left', 'right'],
  down: ['left', 'right'],
};

const DIR_ARROW = {
  up: '↑',
  down: '↓',
  left: '←',
  right: '→',
};

export function createGameState(options = {}) {
  const rng = options.rng || Math.random;
  return {
    phase: 'select',
    hitCeiling: false,
    rng,
    factionId: null,
    faction: null,
    timeMs: 0,
    elapsedMs: 0,

    level: 1,
    inWaveRest: false,
    stageTitle: '',
    pots: 0,
    maxPots: MAX_POTS,
    score: 0,
    bestScore: options.bestScore || 0,
    combo: 0,
    maxCombo: 0,
    perfectStreak: 0,
    hotStreak: false, // 连续 3 次贴脸反抽激活「青轴暴走」（1.4x 得分 + 怒气加速）

    rage: 0,
    rageOverflowHits: 0,
    ultRemainingMs: 0,
    ultShockwaveMs: 0,
    ultLaserDir: null,
    ultLaserMs: 0,

    tierIndex: 0,
    achievedTierIndex: 0,
    tierCharge: 0,
    endingElapsedMs: 0,
    endingClangPlayed: false,

    whiffLockMs: 0,
    hitstopMs: 0,
    shakeMs: 0,
    shakePower: 0,
    damageFlashMs: 0,

    lastSwingDir: 'up',
    swingAnimMs: 0,
    swingPerfect: false,

    cronyStunMs: { left: 0, right: 0 },
    tlStunMs: 0,

    // 半夜 @你 轨道顶端红灯寻呼预警 { dir, remainingMs, text }
    urgentAlert: null,
    alertTriggeredCount: 0,

    spawnTimerMs: 560,
    debutIndex: 0,
    normalsSinceTrick: 3,
    queuedSpawns: [],
    nextId: 1,
    nextPairId: 1,
    nextTripleId: 1,
    halfPairsCleared: new Set(),
    tripleHitsMap: new Map(),
    blocks: [],
    rebounds: [],
    shards: [],
    keycaps: [], // 挥舞机械键盘飞溅出的像素键帽粒子
    floats: [],

    stats: {
      smashed: 0,
      perfects: 0,
      doubleBinds: 0,
      triplesCleared: 0,
      potsReturned: 0,
      baitsDodged: 0,
      tricksBroken: 0,
      ultsUsed: 0,
    },
    endingGuardMs: 0,
  };
}

function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length) % arr.length];
}

export function selectFaction(state, factionId) {
  const faction = FACTIONS[factionId];
  if (!faction) return state;
  const next = createGameState({
    rng: state.rng,
    bestScore: Math.max(state.bestScore || 0, state.score || 0),
  });
  next.phase = 'playing';
  next.factionId = factionId;
  next.faction = faction;
  next.level = 1;
  next.stageTitle = levelBannerFor(1, false);
  next.spawnTimerMs = 540;
  return next;
}

function levelBannerFor(level, resting) {
  if (resting) return `Lv.${level} 换气间隙｜稳住节奏，下一波校准要提速了`;
  if (level <= 2) return '热身摸底｜熟悉挑刺、双标与各类套路';
  if (level <= 4) return '校准升温｜小心灵魂三连问与金色画饼';
  if (level <= 6) return '高压质询｜警惕半夜夺命 @你 与甩锅变道';
  return `Lv.${level} 终审修罗场｜贴红框反抽砸晕嫡系减压！`;
}

// 波浪式呼吸难度曲线：32s 适应期后，每 16 秒为一个波浪周期（13.5s 高压推进 + 2.5s 换气缓拍），整体逐浪爬升
export function difficultyFor(state) {
  const sec = state.elapsedMs / 1000;
  const level = 1 + Math.floor(sec / 16);

  if (sec < 32) {
    const t = sec / 32;
    return {
      level,
      resting: false,
      travelMs: Math.round(1420 - t * 130),
      spawnMinMs: Math.round(960 - t * 100),
      spawnMaxMs: Math.round(1120 - t * 100),
      pairGapMs: 500,
      tripleGapMs: 340,
      pairChance: sec >= 7 ? 0.18 : 0,
      tripleChance: sec >= 12 ? 0.12 : 0,
      baitChance: sec >= 17 ? 0.09 : 0,
      potChance: 0.24,
      puaChance: 0,
      switchChance: sec >= 22 ? 0.09 : 0,
      backstabChance: sec >= 27 ? 0.09 : 0,
      urgentChance: 0,
      followChance: 0,
    };
  }

  // 32s 后进入波浪周期：每 16s 的最后 2.4s 放缓发块间隔让手指喘口气
  const cyclePos = (sec - 32) % 16;
  const resting = cyclePos >= 13.6;
  const waveNum = (sec - 32) / 13;

  const travelMs = Math.max(580, Math.round(1260 * Math.pow(0.932, waveNum)));
  const baseMin = Math.max(320, Math.round(830 * Math.pow(0.918, waveNum)));
  const baseMax = Math.max(420, Math.round(970 * Math.pow(0.918, waveNum)));
  const restBonus = resting ? 320 : 0;

  return {
    level,
    resting,
    travelMs,
    spawnMinMs: baseMin + restBonus,
    spawnMaxMs: baseMax + restBonus,
    pairGapMs: Math.max(210, Math.round(450 * Math.pow(0.94, waveNum))),
    tripleGapMs: Math.max(200, Math.round(320 * Math.pow(0.95, waveNum))),
    pairChance: 0.22,
    tripleChance: resting ? 0 : 0.14,
    baitChance: resting ? 0.06 : 0.11,
    potChance: 0.18,
    puaChance: resting ? 0 : 0.11,
    switchChance: resting ? 0 : 0.13,
    backstabChance: resting ? 0 : 0.14,
    urgentChance: !resting && level >= 4 ? Math.min(0.14, 0.06 + (level - 4) * 0.02) : 0,
    followChance: !resting && level >= 4 ? Math.min(0.28, (level - 3) * 0.05) : 0,
  };
}

function laneHasEarlyBlock(state, dir, threshold = 0.34) {
  return state.blocks.some((b) => b.dir === dir && b.progress < threshold);
}

function laneHasBaitConflict(state, dir) {
  return state.blocks.some((b) => b.dir === dir && b.kind === 'bait');
}

function activeTrickOnBoard(state) {
  return (
    Boolean(state.urgentAlert) ||
    state.blocks.some((b) => TRICK_KINDS.has(b.kind)) ||
    state.queuedSpawns.length > 0
  );
}

function chooseDir(state, candidates) {
  const clean = candidates.filter(
    (d) =>
      !laneHasEarlyBlock(state, d) &&
      !laneHasBaitConflict(state, d) &&
      (!state.urgentAlert || state.urgentAlert.dir !== d) &&
      (d !== 'left' || state.cronyStunMs.left <= 0) &&
      (d !== 'right' || state.cronyStunMs.right <= 0)
  );
  if (clean.length > 0) return pick(state.rng, clean);
  return null;
}

export function spawnSingleBlock(state, opts = {}) {
  const faction = state.faction;
  const diff = difficultyFor(state);
  const inUlt = state.ultRemainingMs > 0;
  let kind = inUlt ? (state.rng() < 0.4 ? 'pot' : 'nitpick') : (opts.kind || 'nitpick');
  let dir = opts.dir || null;

  if (!dir) {
    if (kind === 'pot' || kind === 'switch') {
      dir = chooseDir(state, ['left', 'right']);
      if (!dir) {
        if (kind === 'switch') return null;
        kind = 'nitpick';
        dir = chooseDir(state, DIRECTIONS);
      }
    } else if (kind === 'pua') {
      dir = chooseDir(state, ['up', 'down']);
    } else if (kind === 'bait') {
      const emptyDirs = DIRECTIONS.filter(
        (d) => !state.blocks.some((b) => b.dir === d) && (!state.urgentAlert || state.urgentAlert.dir !== d)
      );
      dir = emptyDirs.length ? pick(state.rng, emptyDirs) : null;
    } else {
      dir = chooseDir(state, DIRECTIONS);
    }
  }

  if (!dir) return null;
  if (kind !== 'bait' && !opts.force && laneHasBaitConflict(state, dir)) {
    return null;
  }

  let text = opts.text || '';
  let hp = opts.hp || 1;
  let travelMs = opts.travelMs || diff.travelMs;
  let targetDir = opts.targetDir || null;

  if (inUlt) {
    travelMs = Math.round(travelMs * 0.78);
    text = text || pick(state.rng, [...faction.nitpicks, ...faction.pots]);
  } else if (kind === 'urgent') {
    text = text || pick(state.rng, COMMON_URGENTS);
    travelMs = Math.round(travelMs * 0.75); // 红灯提前 480ms 预警后高速射出！
  } else if (kind === 'pot') {
    text = text || pick(state.rng, faction.pots);
  } else if (kind === 'bait') {
    text = text || pick(state.rng, faction.baits);
    travelMs = Math.round(travelMs * 1.08);
  } else if (kind === 'pua') {
    const item = pick(state.rng, faction.puas);
    text = text || item.text;
    hp = opts.hp || (diff.level >= 7 ? item.hp : 2);
    travelMs = Math.round(travelMs * 1.15);
  } else if (kind === 'switch') {
    text = text || pick(state.rng, faction.pots);
    const freePerp = PERP_DIRS[dir].filter((d) => !laneHasBaitConflict(state, d));
    targetDir = targetDir || pick(state.rng, freePerp.length ? freePerp : PERP_DIRS[dir]);
    travelMs = Math.round(travelMs * 1.15);
  } else if (kind === 'backstab') {
    text = text || pick(state.rng, COMMON_BACKSTABS);
    targetDir = targetDir || OPPOSITE_DIR[dir];
    travelMs = Math.round(travelMs * 1.16);
  } else if (!text) {
    text = pick(state.rng, faction.nitpicks);
  }

  const block = {
    id: state.nextId++,
    kind,
    dir,
    originDir: dir,
    targetDir,
    targetArrow: targetDir ? DIR_ARROW[targetDir] : '',
    flipped: false,
    flipPauseMs: 0,
    text,
    hp,
    maxHp: hp,
    progress: 0,
    travelMs,
    clashHoldMs: 0,
    pairId: opts.pairId || null,
    pairPart: opts.pairPart || 0,
    tripleId: opts.tripleId || null,
    triplePart: opts.triplePart || 0,
  };
  state.blocks.push(block);
  return block;
}

function spawnPairPacket(state, travelMs, pairGapMs) {
  const firstDir = chooseDir(state, DIRECTIONS);
  if (!firstDir) return false;
  const secondDir = OPPOSITE_DIR[firstDir];
  const allPairs = [...state.faction.pairs, ...COMMON_PAIRS];
  const [t1, t2] = pick(state.rng, allPairs);
  const pairId = state.nextPairId++;
  spawnSingleBlock(state, {
    kind: 'pair',
    dir: firstDir,
    text: t1,
    travelMs,
    pairId,
    pairPart: 1,
  });
  state.queuedSpawns.push({
    delayMs: pairGapMs,
    opts: {
      kind: 'pair',
      dir: secondDir,
      text: t2,
      travelMs,
      pairId,
      pairPart: 2,
    },
  });
  return true;
}

// 1-on-1 灵魂三连追问：同一条轨道连续射出 3 块短句，打出音游三连击爽感
function spawnTriplePacket(state, travelMs, gapMs) {
  const dir = chooseDir(state, ['up', 'left', 'right']);
  if (!dir) return false;
  const pool = [...(state.faction.triples || []), ...COMMON_TRIPLES];
  const [t1, t2, t3] = pick(state.rng, pool);
  const tripleId = state.nextTripleId++;
  state.tripleHitsMap.set(tripleId, 0);

  spawnSingleBlock(state, {
    kind: 'triple',
    dir,
    text: t1,
    travelMs,
    tripleId,
    triplePart: 1,
    force: true,
  });
  state.queuedSpawns.push(
    {
      delayMs: gapMs,
      opts: { kind: 'triple', dir, text: t2, travelMs, tripleId, triplePart: 2, force: true },
    },
    {
      delayMs: gapMs * 2,
      opts: { kind: 'triple', dir, text: t3, travelMs, tripleId, triplePart: 3, force: true },
    }
  );
  return true;
}

function scheduleUrgentAlert(state, travelMs) {
  const dir = chooseDir(state, DIRECTIONS);
  if (!dir) return false;
  const text = pick(state.rng, COMMON_URGENTS);
  state.urgentAlert = {
    dir,
    text,
    remainingMs: URGENT_WARN_MS,
    travelMs,
  };
  state.alertTriggeredCount += 1;
  return true;
}

function spawnPacket(state) {
  const diff = difficultyFor(state);

  if (state.ultRemainingMs > 0) {
    spawnSingleBlock(state, { kind: state.rng() < 0.45 ? 'pot' : 'nitpick' });
    return 225;
  }

  // 前期按时间表单独在干净场面上演示全部 6 种花样
  if (state.debutIndex < EARLY_DEBUT_PLAN.length) {
    const plan = EARLY_DEBUT_PLAN[state.debutIndex];
    if (state.elapsedMs >= plan.atMs) {
      if (state.blocks.length > 0 || state.queuedSpawns.length > 0 || state.urgentAlert) {
        return 130;
      }
      state.debutIndex += 1;
      if (plan.kind === 'pair') {
        if (spawnPairPacket(state, 1460, 520)) {
          addFloat(state, plan.tip, 'up', 'tier');
          return 1720;
        }
      } else if (plan.kind === 'triple') {
        if (spawnTriplePacket(state, 1480, 360)) {
          addFloat(state, plan.tip, 'up', 'tier');
          return 1920;
        }
      } else {
        const demo = spawnSingleBlock(state, { kind: plan.kind, travelMs: 1500 });
        if (demo) {
          state.normalsSinceTrick = 0;
          addFloat(state, plan.tip, 'up', 'tier');
          return 1620;
        }
      }
    }
  }

  const allowTrick = !activeTrickOnBoard(state) && state.normalsSinceTrick >= 2;

  const table = [
    ['pair', !activeTrickOnBoard(state) ? diff.pairChance : 0],
    ['triple', !activeTrickOnBoard(state) ? diff.tripleChance : 0],
    ['urgent', allowTrick ? diff.urgentChance : 0],
    ['backstab', allowTrick ? diff.backstabChance : 0],
    ['switch', allowTrick ? diff.switchChance : 0],
    ['pua', allowTrick ? diff.puaChance : 0],
    ['bait', allowTrick ? diff.baitChance : 0],
    ['pot', diff.potChance],
    ['nitpick', 0.34],
  ].filter(([, w]) => w > 0);

  const totalW = table.reduce((s, [, w]) => s + w, 0);
  let r = state.rng() * totalW;
  let chosen = 'nitpick';
  for (const [k, w] of table) {
    r -= w;
    if (r <= 0) {
      chosen = k;
      break;
    }
  }

  const baseWait = diff.spawnMinMs + state.rng() * (diff.spawnMaxMs - diff.spawnMinMs);

  if (chosen === 'pair') {
    if (spawnPairPacket(state, diff.travelMs, diff.pairGapMs)) {
      state.normalsSinceTrick += 1;
      return baseWait + diff.pairGapMs + 240;
    }
  }

  if (chosen === 'triple') {
    if (spawnTriplePacket(state, diff.travelMs, diff.tripleGapMs)) {
      state.normalsSinceTrick += 1;
      return baseWait + diff.tripleGapMs * 2 + 280;
    }
  }

  if (chosen === 'urgent') {
    if (scheduleUrgentAlert(state, diff.travelMs)) {
      state.normalsSinceTrick = 0;
      return baseWait + URGENT_WARN_MS + 200;
    }
  }

  const spawned = spawnSingleBlock(state, { kind: chosen });
  if (spawned && TRICK_KINDS.has(spawned.kind)) {
    state.normalsSinceTrick = 0;
    return baseWait + 280;
  }

  state.normalsSinceTrick += 1;

  if (spawned && diff.followChance > 0 && state.rng() < diff.followChance) {
    const otherDirs = DIRECTIONS.filter((d) => d !== spawned.dir);
    const sideDir = chooseDir(state, otherDirs);
    if (sideDir) {
      state.queuedSpawns.push({
        delayMs: 210,
        opts: { kind: state.rng() < 0.38 ? 'pot' : 'nitpick', dir: sideDir },
      });
    }
  }

  return baseWait;
}

function addFloat(state, text, dir, tone = 'normal') {
  state.floats.push({
    id: state.nextId++,
    text,
    dir,
    tone,
    ageMs: 0,
    lifeMs: tone === 'ceiling' || tone === 'tier' || tone === 'ult' ? 1500 : 760,
  });
  if (state.floats.length > 14) state.floats.shift();
}

function addShards(state, dir, progress, color, count = 8) {
  for (let i = 0; i < count; i += 1) {
    const angle = (Math.PI * 2 * i) / count + (state.rng() - 0.5) * 0.5;
    const speed = 85 + state.rng() * 145;
    state.shards.push({
      dir,
      progress,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: 3 + Math.floor(state.rng() * 4),
      color,
      ageMs: 0,
      lifeMs: 340 + state.rng() * 160,
    });
  }
}

function addKeycaps(state, dir, isHot) {
  const count = isHot ? 4 : 2;
  for (let i = 0; i < count; i += 1) {
    const angle = (state.rng() - 0.5) * Math.PI * 1.4;
    const speed = 70 + state.rng() * 110;
    state.keycaps.push({
      dir,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 50,
      color: isHot ? '#facc15' : '#e5e7eb',
      ageMs: 0,
      lifeMs: 320 + state.rng() * 140,
    });
  }
}

function gainRage(state, amount) {
  if (state.ultRemainingMs > 0) return false;
  if (state.rage >= RAGE_MAX) {
    state.rageOverflowHits += 1;
    if (state.rageOverflowHits >= RAGE_OVERFLOW_AUTO) {
      triggerUltimate(state, '🔥怒火满溢·掀桌清场!');
      return true;
    }
    return false;
  }
  state.rage = Math.min(RAGE_MAX, state.rage + amount);
  if (state.rage >= RAGE_MAX) {
    state.rageOverflowHits = 0;
    addFloat(state, '🔥怒气已满! 按空格掀桌开大!', 'up', 'ult');
  }
  return false;
}

export function triggerUltimate(state, bannerMsg = '🔥 [@全体成员] 实锤掀桌清场!') {
  if (state.phase !== 'playing' || state.rage < RAGE_MAX || state.ultRemainingMs > 0) {
    return { type: 'ult_unavailable' };
  }
  state.rage = 0;
  state.rageOverflowHits = 0;
  state.ultRemainingMs = ULT_DURATION_MS;
  state.ultShockwaveMs = 440;
  state.whiffLockMs = 0;
  state.shakeMs = 280;
  state.shakePower = 8;
  state.stats.ultsUsed += 1;
  state.tlStunMs = 1800;
  state.cronyStunMs.left = 2200;
  state.cronyStunMs.right = 2200;
  state.queuedSpawns = [];
  state.urgentAlert = null;

  let cleared = 0;
  for (const b of state.blocks) {
    cleared += 1;
    addShards(state, b.dir, b.progress, '#facc15', 8);
    if (b.kind !== 'bait') {
      state.stats.smashed += 1;
      state.stats.perfects += 1;
      state.combo += 1;
      state.maxCombo = Math.max(state.maxCombo, state.combo);
      state.rebounds.push({
        id: state.nextId++,
        dir: b.originDir || b.dir,
        text: b.text,
        kind: b.kind,
        progress: Math.max(0.35, b.progress),
      });
    }
  }
  state.blocks = [];
  state.score += 400 + cleared * 220;
  state.bestScore = Math.max(state.bestScore, state.score);
  advanceTierProgress(state, 2.5);
  addFloat(state, bannerMsg, 'up', 'ult');
  return { type: 'ult_activated', cleared };
}

export function handleDirectionInput(state, dir) {
  if (!DIRECTIONS.includes(dir)) return { type: 'invalid' };

  if (state.phase === 'select') {
    const picked = FACTION_ORDER.find((f) => f.dir === dir);
    if (!picked) return { type: 'noop' };
    const next = selectFaction(state, picked.id);
    Object.assign(state, next);
    return { type: 'selected', factionId: picked.id };
  }

  if (state.phase === 'gameover') {
    if (state.endingGuardMs > 0) return { type: 'guarded' };
    if (dir === 'down') {
      const reset = createGameState({ rng: state.rng, bestScore: state.bestScore });
      Object.assign(state, reset);
      return { type: 'back_to_select' };
    }
    const rerun = selectFaction(state, state.factionId);
    Object.assign(state, rerun);
    return { type: 'restart', factionId: state.factionId };
  }

  if (state.whiffLockMs > 0) {
    return { type: 'locked' };
  }

  const inUlt = state.ultRemainingMs > 0;
  state.lastSwingDir = dir;
  state.swingAnimMs = 140;
  state.swingPerfect = inUlt;

  if (inUlt) {
    state.ultLaserDir = dir;
    state.ultLaserMs = 150;
  }

  const hitFloor = inUlt ? 0.08 : HIT_START;
  const targets = state.blocks
    .filter(
      (b) =>
        b.dir === dir &&
        b.kind !== 'bait' &&
        ((b.kind !== 'switch' && b.kind !== 'backstab') || b.flipped || inUlt) &&
        b.progress >= hitFloor &&
        b.progress <= IMPACT_LIMIT
    )
    .sort((a, b) => b.progress - a.progress);

  if (targets.length > 0) {
    return resolveHit(state, targets[0], dir, inUlt);
  }

  if (!inUlt) {
    const preFlip = state.blocks.find(
      (b) => b.dir === dir && (b.kind === 'switch' || b.kind === 'backstab') && !b.flipped
    );
    if (preFlip) {
      addFloat(state, `看地面箭头！等它转去 ${preFlip.targetArrow}`, dir, 'clash');
      return { type: 'preflip_hint', block: preFlip };
    }

    const baits = state.blocks
      .filter((b) => b.dir === dir && b.kind === 'bait' && b.progress >= BAIT_TRAP_START && b.progress <= BAIT_POP_AT + 0.04)
      .sort((a, b) => b.progress - a.progress);

    if (baits.length > 0) {
      const bait = baits[0];
      state.blocks = state.blocks.filter((b) => b.id !== bait.id);
      addShards(state, dir, bait.progress, '#eab308', 9);
      applyPotHit(state, bait, '中计! 误接画饼+1锅');
      return { type: 'bait_bitten', block: bait };
    }

    state.whiffLockMs = WHIFF_LOCK_MS;
    state.combo = 0;
    state.perfectStreak = 0;
    state.hotStreak = false;
    addFloat(state, '空挥!', dir, 'whiff');
    return { type: 'whiff', dir };
  }

  return { type: 'ult_laser_free', dir };
}

function resolveHit(state, block, dir, inUlt) {
  if (block.hp > 1 && !inUlt) {
    block.hp -= 1;
    block.progress = Math.min(block.progress, 0.78);
    block.clashHoldMs = CLASH_HOLD_MS;
    state.combo += 1;
    state.maxCombo = Math.max(state.maxCombo, state.combo);
    state.hitstopMs = 24;
    state.shakeMs = 100;
    state.shakePower = 3.5;
    gainRage(state, 8);
    addShards(state, dir, block.progress, '#7c3aed', 5);
    addKeycaps(state, dir, state.hotStreak);
    addFloat(state, `再按 ${DIR_ARROW[dir]} 砸碎!`, dir, 'clash');
    return { type: 'clash', block };
  }

  state.blocks = state.blocks.filter((b) => b.id !== block.id);
  state.combo += 1;
  state.maxCombo = Math.max(state.maxCombo, state.combo);
  state.stats.smashed += 1;

  const isPerfect = inUlt || block.progress >= PERFECT_START || block.maxHp > 1;
  state.swingPerfect = isPerfect;
  if (isPerfect) {
    state.stats.perfects += 1;
    state.perfectStreak += 1;
    if (state.perfectStreak >= 3) state.hotStreak = true;
  } else {
    state.perfectStreak = 0;
    state.hotStreak = false;
  }

  const hotMult = state.hotStreak ? 1.35 : 1;
  const mult = (1 + Math.floor(state.combo / 10) * 0.25) * hotMult * (inUlt ? 2 : 1);
  let pts = isPerfect ? 230 : 105;
  let chargeGain = isPerfect ? 1.6 : 0.95;
  let rageGain = isPerfect ? (state.hotStreak ? 19 : 16) : 8;
  let label = inUlt ? '实锤秒杀!' : isPerfect ? (state.hotStreak ? '⚡暴走反抽!' : '反抽!') : '拍碎!';
  let tone = inUlt ? 'ult' : isPerfect ? 'perfect' : 'normal';

  if (block.kind === 'urgent') {
    pts += 250;
    rageGain += 12;
    chargeGain += 0.8;
    label = '反杀半夜@你! +380';
    tone = 'perfect';
  } else if (block.kind === 'switch' || block.kind === 'backstab') {
    state.stats.tricksBroken += 1;
    pts += 180;
    rageGain += 8;
    label = block.kind === 'backstab' ? '识破背刺!' : '截杀甩锅!';
    tone = 'perfect';
  }

  if (block.pairId) {
    if (state.halfPairsCleared.has(block.pairId)) {
      state.halfPairsCleared.delete(block.pairId);
      state.stats.doubleBinds += 1;
      pts += 280;
      chargeGain += 1.0;
      rageGain += 9;
      label = '啪！双标打脸 +350';
      tone = 'pair';
    } else {
      state.halfPairsCleared.add(block.pairId);
    }
  }

  if (block.tripleId) {
    const hits = (state.tripleHitsMap.get(block.tripleId) || 0) + 1;
    if (hits >= 3) {
      state.tripleHitsMap.delete(block.tripleId);
      state.stats.triplesCleared += 1;
      pts += 340;
      chargeGain += 1.2;
      rageGain += 12;
      label = '三连追问全破! +450';
      tone = 'pair';
    } else {
      state.tripleHitsMap.set(block.tripleId, hits);
    }
  }

  if ((block.kind === 'pot' || block.kind === 'switch') && isPerfect) {
    state.stats.potsReturned += 1;
    pts += 240;
    const originSide = block.originDir === 'left' || block.originDir === 'right' ? block.originDir : null;
    if (originSide) {
      state.cronyStunMs[originSide] = CRONY_STUN_MS;
    }
    label = inUlt ? '实锤爆头!' : '黑锅扣晕嫡系(封路)!';
    tone = inUlt ? 'ult' : 'perfect';
  } else if (block.kind === 'pua') {
    pts += 240;
    chargeGain += 1.2;
    rageGain += 10;
    state.tlStunMs = 1100;
    label = '粉碎PUA!';
    tone = 'perfect';
  }

  state.score += Math.round(pts * mult);
  state.bestScore = Math.max(state.bestScore, state.score);

  const shardColor = inUlt
    ? '#facc15'
    : block.kind === 'pot'
      ? '#292825'
      : block.kind === 'pua'
        ? '#6d28d9'
        : block.kind === 'backstab'
          ? '#0891b2'
          : block.kind === 'switch'
            ? '#ea580c'
            : '#a64335';
  addShards(state, dir, block.progress, shardColor, isPerfect ? 11 : 7);
  addKeycaps(state, dir, state.hotStreak || isPerfect);

  if (isPerfect) {
    state.hitstopMs = inUlt ? 18 : 38;
    state.shakeMs = 145;
    state.shakePower = inUlt ? 6 : 5;
    state.rebounds.push({
      id: state.nextId++,
      dir: block.originDir || dir,
      text: block.text,
      kind: block.kind,
      progress: Math.max(0.35, block.progress),
    });
    if (dir === 'up') state.tlStunMs = Math.max(state.tlStunMs, 800);
  } else {
    state.hitstopMs = 16;
    state.shakeMs = 70;
    state.shakePower = 2;
  }

  addFloat(state, label, dir, tone);
  advanceTierProgress(state, chargeGain);
  gainRage(state, rageGain);

  return { type: inUlt ? 'ult_hit' : isPerfect ? 'perfect' : 'hit', block, dir };
}

function advanceTierProgress(state, chargeGain) {
  const maxIdx = state.faction.tiers.length - 1;
  state.tierCharge += chargeGain;
  if (state.tierCharge < HITS_PER_TIER) return;

  state.tierCharge = 0;
  if (state.tierIndex < maxIdx) {
    state.tierIndex += 1;
    state.achievedTierIndex = Math.max(state.achievedTierIndex, state.tierIndex);
    const tName = state.faction.tiers[state.tierIndex];
    addFloat(
      state,
      state.tierIndex === maxIdx ? `冲上顶格 ${tName}! 继续保持!` : `绩效升至 ${tName}!`,
      'up',
      'tier'
    );
  } else {
    state.score += 320;
    state.bestScore = Math.max(state.bestScore, state.score);
    addFloat(state, `稳居 ${state.faction.tiers[maxIdx]} +320!`, 'up', 'tier');
  }
}

function applyPotHit(state, block, floatMsg = '背锅 +1!') {
  state.pots += 1;
  state.combo = 0;
  state.perfectStreak = 0;
  state.hotStreak = false;
  state.damageFlashMs = 260;
  state.shakeMs = 220;
  state.shakePower = 7;
  if (block.pairId) state.halfPairsCleared.delete(block.pairId);
  if (block.tripleId) state.tripleHitsMap.delete(block.tripleId);
  gainRage(state, 35);
  addFloat(state, floatMsg, block.dir, 'damage');

  if (state.pots >= state.maxPots) {
    state.achievedTierIndex = Math.max(state.achievedTierIndex, state.tierIndex);
    const ceiling = state.faction.ceilingIndex;
    if (state.achievedTierIndex >= ceiling) {
      // 达到或超过 M / 3.5 时，出结果直接稳定落档在 M / 3.5（绝不闪烁跳变，也绝不掉成 M-！）
      state.hitCeiling = true;
      state.tierIndex = ceiling;
    } else {
      // 连 M / 3.5 都没打到就挂了，保持当前实际低档位（I 或 M-）
      state.hitCeiling = false;
      state.tierIndex = state.achievedTierIndex;
    }
    state.endingGuardMs = ENDING_GUARD_MS;
    state.phase = 'gameover';
    state.blocks = [];
    state.queuedSpawns = [];
    state.urgentAlert = null;
    state.ultRemainingMs = 0;
    state.bestScore = Math.max(state.bestScore, state.score);
  }
}

export function stepGame(state, dtMs) {
  if (state.phase === 'select') {
    state.timeMs += dtMs;
    return state;
  }

  if (state.phase === 'gameover') {
    state.timeMs += dtMs;
    state.endingElapsedMs += dtMs;
    state.endingGuardMs = Math.max(0, state.endingGuardMs - dtMs);
    return state;
  }

  if (state.hitstopMs > 0) {
    const slice = Math.min(dtMs, state.hitstopMs);
    state.hitstopMs -= slice;
    state.shakeMs = Math.max(0, state.shakeMs - slice);
    dtMs -= slice;
    if (dtMs <= 0) return state;
  }

  state.timeMs += dtMs;
  state.elapsedMs += dtMs;
  state.whiffLockMs = Math.max(0, state.whiffLockMs - dtMs);
  state.shakeMs = Math.max(0, state.shakeMs - dtMs);
  state.damageFlashMs = Math.max(0, state.damageFlashMs - dtMs);
  state.swingAnimMs = Math.max(0, state.swingAnimMs - dtMs);
  state.tlStunMs = Math.max(0, state.tlStunMs - dtMs);
  state.cronyStunMs.left = Math.max(0, state.cronyStunMs.left - dtMs);
  state.cronyStunMs.right = Math.max(0, state.cronyStunMs.right - dtMs);

  state.ultRemainingMs = Math.max(0, state.ultRemainingMs - dtMs);
  state.ultShockwaveMs = Math.max(0, state.ultShockwaveMs - dtMs);
  state.ultLaserMs = Math.max(0, state.ultLaserMs - dtMs);

  const diff = difficultyFor(state);
  if (diff.level !== state.level || diff.resting !== state.inWaveRest) {
    state.level = diff.level;
    state.inWaveRest = diff.resting;
    state.stageTitle = levelBannerFor(state.level, diff.resting);
  }

  // 推进半夜 @你 红灯预警倒计时，结束时发射高速加急单！
  if (state.urgentAlert) {
    state.urgentAlert.remainingMs -= dtMs;
    if (state.urgentAlert.remainingMs <= 0) {
      const a = state.urgentAlert;
      state.urgentAlert = null;
      spawnSingleBlock(state, {
        kind: 'urgent',
        dir: a.dir,
        text: a.text,
        travelMs: a.travelMs,
        force: true,
      });
    }
  }

  const restQueue = [];
  for (const item of state.queuedSpawns) {
    item.delayMs -= dtMs;
    if (item.delayMs <= 0) {
      spawnSingleBlock(state, item.opts);
    } else {
      restQueue.push(item);
    }
  }
  state.queuedSpawns = restQueue;

  state.spawnTimerMs -= dtMs;
  if (state.spawnTimerMs <= 0) {
    state.spawnTimerMs = spawnPacket(state);
  }

  const alive = [];
  for (const b of state.blocks) {
    if (b.clashHoldMs > 0) {
      b.clashHoldMs -= dtMs;
      if (b.clashHoldMs <= 0) {
        applyPotHit(state, b, '被PUA压垮+1锅!');
        if (state.phase === 'gameover') return state;
        continue;
      }
      alive.push(b);
      continue;
    }

    if (b.flipPauseMs > 0) {
      b.flipPauseMs = Math.max(0, b.flipPauseMs - dtMs);
      alive.push(b);
      continue;
    }

    b.progress += dtMs / b.travelMs;

    if ((b.kind === 'switch' || b.kind === 'backstab') && !b.flipped && b.progress >= TRICK_FLIP_AT) {
      b.flipped = true;
      b.dir = b.targetDir;
      b.flipPauseMs = TRICK_PAUSE_MS;
      addFloat(state, b.kind === 'backstab' ? `⇄绕后! 按 ${b.targetArrow}` : `↱甩锅! 按 ${b.targetArrow}`, b.dir, 'clash');
      alive.push(b);
      continue;
    }

    if (b.kind === 'bait' && b.progress >= BAIT_POP_AT) {
      state.stats.baitsDodged += 1;
      state.combo += 1;
      state.maxCombo = Math.max(state.maxCombo, state.combo);
      state.score += 180;
      state.bestScore = Math.max(state.bestScore, state.score);
      gainRage(state, 12);
      addShards(state, b.dir, b.progress, '#facc15', 5);
      addFloat(state, '看破画饼 +180', b.dir, 'normal');
      continue;
    }

    if (b.progress > IMPACT_LIMIT) {
      applyPotHit(state, b, '背黑锅 +1!');
      if (state.phase === 'gameover') return state;
      continue;
    }
    alive.push(b);
  }
  state.blocks = alive;

  state.rebounds = state.rebounds.filter((r) => {
    r.progress -= dtMs / 250;
    return r.progress > 0;
  });

  state.shards = state.shards.filter((s) => {
    s.ageMs += dtMs;
    return s.ageMs < s.lifeMs;
  });

  state.keycaps = state.keycaps.filter((k) => {
    k.ageMs += dtMs;
    return k.ageMs < k.lifeMs;
  });

  state.floats = state.floats.filter((f) => {
    f.ageMs += dtMs;
    return f.ageMs < f.lifeMs;
  });

  return state;
}
