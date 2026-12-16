// 2D 像素画布渲染器 v3.0：暖橡木深夜办公室 + #221e1d 描边大头角色 + 地面变道预警灯带 + 大厂工牌选关 + 终审落锁盖章

import { FACTIONS, FACTION_ORDER } from './factions.mjs';
import {
  HITS_PER_TIER,
  PERFECT_START,
  RAGE_MAX,
  TRICK_FLIP_AT,
  ULT_DURATION_MS,
} from './rules.mjs';
import { drawOakDesk, getOfficeRoomPlate, getSprites } from './sprites.mjs';

export const CANVAS_W = 640;
export const CANVAS_H = 480;
export const CENTER_X = 320;
export const CENTER_Y = 278;

const DIR_VEC = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

const KEY_LABEL = {
  up: '↑',
  left: '←',
  right: '→',
  down: '↓',
};

const PIXEL_FONT = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", ui-monospace, monospace';
const MONO_FONT = 'ui-monospace, "SFMono-Regular", Menlo, monospace';

function pxRect(ctx, x, y, w, h, fill) {
  ctx.fillStyle = fill;
  ctx.fillRect(
    Math.round(x / 2) * 2,
    Math.round(y / 2) * 2,
    Math.round(w / 2) * 2,
    Math.round(h / 2) * 2
  );
}

function drawPixelBox(ctx, x, y, w, h, bg, border = '#221e1d', shadow = '#221e1d44', borderW = 2) {
  const rx = Math.round(x);
  const ry = Math.round(y);
  const rw = Math.round(w);
  const rh = Math.round(h);
  if (shadow) {
    ctx.fillStyle = shadow;
    ctx.fillRect(rx + 3, ry + 3, rw, rh);
  }
  ctx.fillStyle = border;
  ctx.fillRect(rx, ry, rw, rh);
  ctx.fillStyle = bg;
  ctx.fillRect(rx + borderW, ry + borderW, rw - borderW * 2, rh - borderW * 2);
}

function laneFrontPoint(dir, progress) {
  const v = DIR_VEC[dir];
  const bodyPad = dir === 'up' ? 24 : dir === 'down' ? 22 : 20;
  const maxTravel = dir === 'left' || dir === 'right' ? 190 : 146;
  const dist = bodyPad + (1 - progress) * maxTravel;
  return {
    x: CENTER_X + v.x * dist,
    y: CENTER_Y + v.y * dist,
  };
}

// 绘制暖木地板背景 + 窗外加班楼宇微光动态闪烁
function drawOfficeBackdrop(ctx, state) {
  const plate = getOfficeRoomPlate(CANVAS_W, CANVAS_H);
  if (plate) {
    ctx.drawImage(plate, 0, 0);
  } else {
    ctx.fillStyle = '#b87e4b';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  }

  // 饮水机冒小气泡动画
  const bubbleStep = Math.floor(state.timeMs / 350) % 4;
  pxRect(ctx, 34, 88 - bubbleStep * 4, 4, 4, '#e0f2fe');

  // 挨打或开大招时的全局环境光染色
  if (state.damageFlashMs > 0) {
    ctx.fillStyle = 'rgba(220, 38, 38, 0.28)';
    ctx.fillRect(0, 66, CANVAS_W, CANVAS_H - 66);
  } else if (state.ultRemainingMs > 0) {
    ctx.fillStyle = 'rgba(250, 204, 21, 0.16)';
    ctx.fillRect(0, 66, CANVAS_W, CANVAS_H - 66);
  }
}

// 绘制十字地毯跑道、目标变道地面预警灯带、半夜@你红灯警报与内圈反抽框
function drawCarpetAndWarnings(ctx, state) {
  // 十字编织地毯导轨（带深黑描边与米白内芯，让方块在木地板上依然超高对比度！）
  pxRect(ctx, CENTER_X - 22, 122, 44, 322, '#221e1d');
  pxRect(ctx, 88, CENTER_Y - 20, CANVAS_W - 176, 40, '#221e1d');
  pxRect(ctx, CENTER_X - 20, 124, 40, 318, '#efe8d8');
  pxRect(ctx, 90, CENTER_Y - 18, CANVAS_W - 180, 36, '#efe8d8');

  // 地毯内侧细装饰线
  pxRect(ctx, CENTER_X - 16, 126, 2, 314, '#d8cfbc');
  pxRect(ctx, CENTER_X + 14, 126, 2, 314, '#d8cfbc');
  pxRect(ctx, 92, CENTER_Y - 14, CANVAS_W - 184, 2, '#d8cfbc');
  pxRect(ctx, 92, CENTER_Y + 12, CANVAS_W - 184, 2, '#d8cfbc');

  // 被砸晕嫡系的那一侧轨道暗化显示“封路中”
  if (state.cronyStunMs.left > 0) {
    ctx.fillStyle = 'rgba(34, 30, 29, 0.18)';
    ctx.fillRect(90, CENTER_Y - 18, CENTER_X - 114, 36);
  }
  if (state.cronyStunMs.right > 0) {
    ctx.fillStyle = 'rgba(34, 30, 29, 0.18)';
    ctx.fillRect(CENTER_X + 24, CENTER_Y - 18, CENTER_X - 114, 36);
  }

  // 检查是否有即将跳入某条轨道的「变道锅」或「笑里藏刀」，在目标轨道地面点亮动态预警跑道！
  const incomingWarnings = new Map();
  for (const b of state.blocks) {
    if ((b.kind === 'switch' || b.kind === 'backstab') && !b.flipped && b.targetDir) {
      incomingWarnings.set(b.targetDir, b.kind === 'backstab' ? '#06b6d4' : '#f97316');
    }
  }
  if (state.urgentAlert) {
    incomingWarnings.set(state.urgentAlert.dir, '#ef4444');
  }

  const blinkOn = Math.floor(state.timeMs / 90) % 2 === 0;
  for (const [dir, col] of incomingWarnings.entries()) {
    ctx.save();
    ctx.fillStyle = blinkOn ? `${col}55` : `${col}26`;
    if (dir === 'up') ctx.fillRect(CENTER_X - 18, 124, 36, CENTER_Y - 148);
    else if (dir === 'down') ctx.fillRect(CENTER_X - 18, CENTER_Y + 24, 36, 442 - CENTER_Y - 24);
    else if (dir === 'left') ctx.fillRect(90, CENTER_Y - 16, CENTER_X - 114, 32);
    else if (dir === 'right') ctx.fillRect(CENTER_X + 24, CENTER_Y - 16, CENTER_X - 114, 32);

    // 轨道地面闪烁方向箭头
    const tipPos = laneFrontPoint(dir, 0.58);
    ctx.font = `bold 15px ${MONO_FONT}`;
    ctx.fillStyle = col;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`! ${KEY_LABEL[dir]} !`, tipPos.x, tipPos.y);
    ctx.restore();
  }

  // 半夜夺命 @你 顶端红灯寻呼横幅
  if (state.urgentAlert) {
    const a = state.urgentAlert;
    const edge = laneFrontPoint(a.dir, 0.08);
    drawPixelBox(ctx, edge.x - 58, edge.y - 13, 116, 26, blinkOn ? '#dc2626' : '#7f1d1d', '#facc15', null, 2);
    ctx.font = `bold 11px ${PIXEL_FONT}`;
    ctx.fillStyle = '#fef08a';
    ctx.textAlign = 'center';
    ctx.fillText(`🔔半夜@你 ${KEY_LABEL[a.dir]}`, edge.x, edge.y + 4);
  }

  // 外圈参考框（0.55）与内圈高收益贴脸反抽红框（PERFECT_START）
  const outerX = Math.round(20 + (1 - 0.55) * 190);
  const outerY = Math.round(23 + (1 - 0.55) * 146);
  const innerX = Math.round(20 + (1 - PERFECT_START) * 190);
  const innerY = Math.round(23 + (1 - PERFECT_START) * 146);

  const anyInPerfect = state.blocks.some((b) => b.kind !== 'bait' && b.progress >= PERFECT_START);

  ctx.save();
  ctx.strokeStyle = state.hotStreak ? '#eab308' : '#8c7f6a';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  ctx.strokeRect(CENTER_X - outerX, CENTER_Y - outerY, outerX * 2, outerY * 2);

  ctx.strokeStyle = anyInPerfect ? '#dc2626' : '#b84332aa';
  ctx.lineWidth = anyInPerfect ? 3 : 2;
  ctx.setLineDash([]);
  ctx.strokeRect(CENTER_X - innerX, CENTER_Y - innerY, innerX * 2, innerY * 2);
  ctx.restore();

  // 四个方向键位地标
  ctx.font = `bold 12px ${MONO_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const dir of ['up', 'down', 'left', 'right']) {
    const v = DIR_VEC[dir];
    const dist = (dir === 'left' || dir === 'right' ? innerX : innerY) + 14;
    const active = state.lastSwingDir === dir && state.swingAnimMs > 0;
    ctx.fillStyle = active ? '#dc2626' : '#78716c';
    ctx.fillText(KEY_LABEL[dir], CENTER_X + v.x * dist, CENTER_Y + v.y * dist);
  }
  ctx.textBaseline = 'alphabetic';
}

// 绘制四方办公桌与大头像素角色
function drawStationsAndActors(ctx, state) {
  const sprites = getSprites();
  const faction = state.faction;

  // 中心翻倒的人体工学转椅
  if (sprites.chair?.width) {
    ctx.drawImage(sprites.chair, CENTER_X - 58, CENTER_Y + 6);
  }

  // 1. 上方 TL 主管红木桌 + 眼镜西装 TL 小人
  const tlX = CENTER_X;
  const tlY = 108;
  if (sprites.tl?.width) {
    ctx.drawImage(sprites.tl, tlX - 16, tlY - 36);
  }
  drawOakDesk(ctx, tlX, tlY - 4, 88, 24);
  // 桌上笔记本背面、红色淘汰印章盒与咖啡杯
  pxRect(ctx, tlX - 26, tlY - 14, 20, 12, '#221e1d');
  pxRect(ctx, tlX - 24, tlY - 12, 16, 8, '#475569');
  pxRect(ctx, tlX + 12, tlY - 12, 12, 10, '#221e1d');
  pxRect(ctx, tlX + 14, tlY - 10, 8, 6, '#dc2626');
  if (state.tlStunMs > 0) {
    drawDizzyStars(ctx, tlX, tlY - 40, state.timeMs);
  }

  // 2. 左侧嫡系 A 工位（冒烟红屏 P0 显示器）
  drawSideWorkstation(ctx, sprites, 48, CENTER_Y, faction.cronyL, state.cronyStunMs.left > 0, true, state.timeMs);

  // 3. 右侧嫡系 B 工位（珍珠奶茶 + PPT 饼图屏）
  drawSideWorkstation(ctx, sprites, CANVAS_W - 48, CENTER_Y, faction.cronyR, state.cronyStunMs.right > 0, false, state.timeMs);

  // 4. 下方匿名 360 环评铭牌
  drawPixelBox(ctx, CENTER_X - 64, CANVAS_H - 25, 128, 20, '#f5f0e4', '#221e1d', null, 2);
  ctx.font = `bold 10px ${PIXEL_FONT}`;
  ctx.fillStyle = '#221e1d';
  ctx.textAlign = 'center';
  ctx.fillText('↓ 匿名 360 环评席', CENTER_X, CANVAS_H - 11);
}

function drawSideWorkstation(ctx, sprites, x, y, name, stunned, isLeft, timeMs) {
  const sprite = isLeft ? sprites.cronyA : sprites.cronyB;
  if (sprite?.width) {
    ctx.drawImage(sprite, x - 15, y - 34);
  }
  if (stunned && sprites.bonkPot?.width) {
    ctx.drawImage(sprites.bonkPot, x - 16, y - 36);
    drawDizzyStars(ctx, x, y - 42, timeMs);
  }

  drawOakDesk(ctx, x, y - 2, 76, 26);

  if (isLeft) {
    // 闪烁 P0 报警红屏显示器 + 滚滚黑烟
    pxRect(ctx, x + 6, y - 18, 22, 16, '#221e1d');
    pxRect(ctx, x + 8, y - 16, 18, 12, Math.floor(timeMs / 200) % 2 === 0 ? '#ef4444' : '#7f1d1d');
    const puff = Math.floor(timeMs / 180) % 4;
    pxRect(ctx, x + 14, y - 24 - puff * 3, 6, 4, '#44403c');
    pxRect(ctx, x + 18, y - 28 - puff * 3, 4, 4, '#78716c');
  } else {
    // 大杯珍珠奶茶 + PPT 显示器
    pxRect(ctx, x - 26, y - 16, 10, 14, '#221e1d');
    pxRect(ctx, x - 24, y - 14, 6, 10, '#fde68a');
    pxRect(ctx, x - 21, y - 20, 2, 6, '#dc2626');
    pxRect(ctx, x + 4, y - 18, 20, 16, '#221e1d');
    pxRect(ctx, x + 6, y - 16, 16, 12, '#38bdf8');
  }

  // 简洁白底黑框工位名牌（绝不提前剧透内定绩效）
  drawPixelBox(ctx, x - 32, y + 26, 64, 20, '#faf8f3', '#221e1d', null, 2);
  ctx.font = `bold 10px ${PIXEL_FONT}`;
  ctx.fillStyle = '#221e1d';
  ctx.textAlign = 'center';
  ctx.fillText(stunned ? `${name}(晕)` : name, x, y + 40);
}

function drawDizzyStars(ctx, x, y, timeMs) {
  const phase = timeMs / 115;
  for (let i = 0; i < 3; i += 1) {
    const ang = phase + (i * Math.PI * 2) / 3;
    const sx = x + Math.cos(ang) * 14;
    const sy = y + Math.sin(ang) * 4;
    pxRect(ctx, sx - 3, sy - 3, 6, 6, '#221e1d');
    pxRect(ctx, sx - 2, sy - 2, 4, 4, '#facc15');
  }
}

// 绘制中心觉醒老实人精灵 + 机械键盘挥砍刀光 + 青轴暴走电弧
function drawHeroActor(ctx, state) {
  const sprites = getSprites();
  const inUlt = state.ultRemainingMs > 0;
  const swinging = state.swingAnimMs > 0;
  const v = DIR_VEC[state.lastSwingDir] || DIR_VEC.up;
  const lunge = swinging ? 9 : 0;
  const bob = !swinging && Math.floor(state.timeMs / 320) % 2 === 0 ? -1 : 0;
  const hx = CENTER_X + v.x * lunge;
  const hy = CENTER_Y + v.y * lunge + bob;

  // 脚下椭圆形像素投影
  pxRect(ctx, hx - 14, hy + 18, 28, 6, '#221e1d33');

  // 暴走 / 大招气焰光环
  if (inUlt || state.hotStreak) {
    const col = inUlt ? '#dc262655' : '#eab30844';
    const p = (Math.floor(state.timeMs / 70) % 2) * 2;
    pxRect(ctx, hx - 20 - p, hy - 30 - p, 40 + p * 2, 52 + p * 2, col);
  }

  if (sprites.heroIdle?.width) {
    ctx.save();
    if (state.whiffLockMs > 0) ctx.globalAlpha = 0.65;
    ctx.drawImage(sprites.heroIdle, Math.round(hx - 18), Math.round(hy - 28));
    ctx.restore();
  }

  // 飘动的红头带尾梢动态补帧
  const tailY = hy - 17 + (Math.floor(state.timeMs / 110) % 2) * 2;
  pxRect(ctx, hx + 14, tailY, 8, 6, '#221e1d');
  pxRect(ctx, hx + 14, tailY + 2, 6, 2, inUlt ? '#facc15' : '#b84332');

  if (state.whiffLockMs > 0) {
    ctx.font = `bold 11px ${PIXEL_FONT}`;
    ctx.fillStyle = '#dc2626';
    ctx.textAlign = 'center';
    ctx.fillText('破绽!', hx, hy - 32);
  }

  // 手持机械键盘：待机时握在右手身侧（不遮挡主角蓬松头发与红头带），挥击时朝目标方向猛劈！
  const kbFill = inUlt ? '#dc2626' : state.hotStreak || state.rage >= RAGE_MAX ? '#f59e0b' : '#475569';
  const kbKeys = inUlt || state.hotStreak ? '#fef08a' : '#f1f5f9';
  if (!swinging) {
    const kx = hx + 18;
    const ky = hy - 2;
    drawPixelBox(ctx, kx - 5, ky - 13, 10, 24, kbFill, '#221e1d', null, 2);
    for (let k = -8; k <= 6; k += 4) pxRect(ctx, kx - 1, ky + k, 3, 2, kbKeys);
  } else {
    const kx = hx + v.x * 22;
    const ky = hy - 2 + v.y * 22;
    if (v.x !== 0) {
      drawPixelBox(ctx, kx - 6, ky - 14, 12, 28, kbFill, '#221e1d', null, 2);
      for (let k = -9; k <= 7; k += 4) pxRect(ctx, kx - 2, ky + k, 4, 2, kbKeys);
    } else {
      drawPixelBox(ctx, kx - 15, ky - 6, 30, 12, kbFill, '#221e1d', null, 2);
      for (let k = -10; k <= 8; k += 4) pxRect(ctx, kx + k, ky - 2, 2, 4, kbKeys);
    }
  }

  // 挥击多层次像素剑气弧光
  if (swinging) {
    const ax = CENTER_X + v.x * 34;
    const ay = CENTER_Y + v.y * 34;
    const outerCol = state.swingPerfect || inUlt ? '#dc2626' : state.hotStreak ? '#d97706' : '#221e1d';
    const innerCol = state.swingPerfect || inUlt ? '#fef08a' : '#ffffff';
    if (v.y !== 0) {
      pxRect(ctx, ax - 36, ay - 4, 72, 8, outerCol);
      pxRect(ctx, ax - 26, ay - 2, 52, 4, innerCol);
      pxRect(ctx, ax - 42, ay - v.y * 4, 8, 4, outerCol);
      pxRect(ctx, ax + 34, ay - v.y * 4, 8, 4, outerCol);
    } else {
      pxRect(ctx, ax - 4, ay - 36, 8, 72, outerCol);
      pxRect(ctx, ax - 2, ay - 26, 4, 52, innerCol);
      pxRect(ctx, ax - v.x * 4, ay - 42, 4, 8, outerCol);
      pxRect(ctx, ax - v.x * 4, ay + 34, 4, 8, outerCol);
    }
  }
}

function drawUltEffects(ctx, state) {
  if (state.ultShockwaveMs > 0) {
    const t = 1 - state.ultShockwaveMs / 440;
    const r = Math.round(24 + t * 340);
    ctx.save();
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 6;
    ctx.strokeRect(CENTER_X - r, CENTER_Y - r * 0.72, r * 2, r * 1.44);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3;
    ctx.strokeRect(CENTER_X - r + 6, CENTER_Y - r * 0.72 + 6, r * 2 - 12, r * 1.44 - 12);
    ctx.restore();
  }

  if (state.ultLaserMs > 0 && state.ultLaserDir) {
    const d = state.ultLaserDir;
    if (d === 'up') {
      pxRect(ctx, CENTER_X - 13, 66, 26, CENTER_Y - 88, '#dc2626dd');
      pxRect(ctx, CENTER_X - 6, 66, 12, CENTER_Y - 88, '#fef08a');
    } else if (d === 'down') {
      pxRect(ctx, CENTER_X - 13, CENTER_Y + 20, 26, CANVAS_H - CENTER_Y - 26, '#dc2626dd');
      pxRect(ctx, CENTER_X - 6, CENTER_Y + 20, 12, CANVAS_H - CENTER_Y - 26, '#fef08a');
    } else if (d === 'left') {
      pxRect(ctx, 48, CENTER_Y - 12, CENTER_X - 68, 24, '#dc2626dd');
      pxRect(ctx, 48, CENTER_Y - 5, CENTER_X - 68, 10, '#fef08a');
    } else if (d === 'right') {
      pxRect(ctx, CENTER_X + 20, CENTER_Y - 12, CANVAS_W - CENTER_X - 68, 24, '#dc2626dd');
      pxRect(ctx, CENTER_X + 20, CENTER_Y - 5, CANVAS_W - CENTER_X - 68, 10, '#fef08a');
    }
  }

  if (state.ultRemainingMs > 0) {
    ctx.save();
    ctx.strokeStyle = Math.floor(state.timeMs / 80) % 2 === 0 ? '#dc2626' : '#facc15';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 66, CANVAS_W - 4, CANVAS_H - 68);
    ctx.restore();
  }
}

function blockRect(ctx, dir, progress, text, kind) {
  ctx.font = `bold 13px ${PIXEL_FONT}`;
  const textW = Math.ceil(ctx.measureText(text).width);
  const padX = kind === 'pua' ? 16 : 12;
  const w = Math.max(92, textW + padX * 2);
  const h = kind === 'pua' ? 32 : 26;
  const front = laneFrontPoint(dir, progress);

  let x = Math.round(front.x - w / 2);
  let y = Math.round(front.y - h / 2);
  if (dir === 'left') x = Math.round(front.x - w);
  else if (dir === 'right') x = Math.round(front.x);
  else if (dir === 'up') y = Math.round(front.y - h);
  else if (dir === 'down') y = Math.round(front.y);
  return { x, y, w, h };
}

function drawTethersAndPreviews(ctx, state) {
  const byPair = new Map();
  for (const b of state.blocks) {
    if (b.pairId) {
      if (!byPair.has(b.pairId)) byPair.set(b.pairId, []);
      byPair.get(b.pairId).push(b);
    }

    if ((b.kind === 'switch' || b.kind === 'backstab') && !b.flipped && b.targetDir) {
      const from = laneFrontPoint(b.dir, b.progress);
      const dest = laneFrontPoint(b.targetDir, Math.max(TRICK_FLIP_AT, b.progress));
      ctx.save();
      ctx.strokeStyle = b.kind === 'backstab' ? '#06b6d4ee' : '#f97316ee';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([5, 3]);
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.quadraticCurveTo(CENTER_X, CENTER_Y, dest.x, dest.y);
      ctx.stroke();
      ctx.restore();
    }
  }

  for (const list of byPair.values()) {
    if (list.length !== 2) continue;
    const p1 = laneFrontPoint(list[0].dir, list[0].progress);
    const p2 = laneFrontPoint(list[1].dir, list[1].progress);
    ctx.save();
    ctx.strokeStyle = '#dc2626aa';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
    ctx.restore();
  }
}

// 绘制精修像素话术工单卡片/黑锅/画饼方块
function drawSpeechBlock(ctx, block) {
  const inOuter = block.progress >= 0.55;
  const inPerfect = block.progress >= PERFECT_START;
  const { x, y, w, h } = blockRect(ctx, block.dir, block.progress, block.text, block.kind);

  // 金色虚线画饼陷阱（半透明金饼框 + 红底禁按标）
  if (block.kind === 'bait') {
    ctx.save();
    ctx.fillStyle = 'rgba(254, 249, 195, 0.88)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 3]);
    ctx.strokeRect(x, y, w, h);
    ctx.restore();

    pxRect(ctx, x + 2, y - 11, 60, 11, '#b45309');
    ctx.font = `bold 9px ${PIXEL_FONT}`;
    ctx.fillStyle = '#fef9c3';
    ctx.textAlign = 'left';
    ctx.fillText('🚫画饼勿按', x + 5, y - 2);

    ctx.font = `bold 13px ${PIXEL_FONT}`;
    ctx.fillStyle = '#92400e';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(block.text, x + w / 2, y + h / 2 + 1);
    ctx.textBaseline = 'alphabetic';
    return;
  }

  let bg = '#fffdf8';
  let border = '#221e1d';
  let topStrip = '#e7e0d0';
  let textColor = '#1c1917';
  let tagText = '';
  let tagColor = '#221e1d';

  if (block.kind === 'pot') {
    bg = '#242120';
    border = inPerfect ? '#facc15' : inOuter ? '#f97316' : '#0c0a09';
    topStrip = '#44403c';
    textColor = '#fef3c7';
    tagText = '甩黑锅';
    tagColor = '#dc2626';
    // 铁锅双耳
    pxRect(ctx, x - 6, y + 7, 6, 10, '#1c1917');
    pxRect(ctx, x + w, y + 7, 6, 10, '#1c1917');
  } else if (block.kind === 'pua') {
    bg = '#4c1d95';
    border = inPerfect ? '#facc15' : '#c4b5fd';
    topStrip = '#6d28d9';
    textColor = '#ffffff';
  } else if (block.kind === 'switch') {
    bg = '#ffedd5';
    border = inPerfect ? '#dc2626' : '#ea580c';
    topStrip = '#fdba74';
    textColor = '#7c2d12';
    tagText = block.flipped ? '已甩锅!' : `↱变道${block.targetArrow}`;
    tagColor = '#ea580c';
  } else if (block.kind === 'backstab') {
    bg = '#083344';
    border = inPerfect ? '#facc15' : '#06b6d4';
    topStrip = '#155e75';
    textColor = '#ecfeff';
    tagText = block.flipped ? '背后刀!' : `⇄绕后${block.targetArrow}`;
    tagColor = '#0891b2';
  } else if (block.kind === 'urgent') {
    bg = '#ffe4e6';
    border = '#dc2626';
    topStrip = '#fda4af';
    textColor = '#881337';
    tagText = '🔔半夜@你';
    tagColor = '#dc2626';
  } else if (block.kind === 'triple') {
    bg = inPerfect ? '#eef2ff' : '#f8fafc';
    border = inPerfect ? '#dc2626' : '#4338ca';
    topStrip = '#c7d2fe';
    tagText = `追问${block.triplePart}/3`;
    tagColor = '#4338ca';
  } else if (block.kind === 'pair') {
    bg = inPerfect ? '#fef2f2' : '#fff7ed';
    border = inPerfect ? '#dc2626' : inOuter ? '#ea580c' : '#b84332';
    topStrip = '#fed7aa';
    tagText = `双标${block.pairPart}/2`;
    tagColor = '#b84332';
  } else {
    bg = inPerfect ? '#fef9c3' : '#fffdf8';
    border = inPerfect ? '#dc2626' : inOuter ? '#d97706' : '#221e1d';
    topStrip = inPerfect ? '#fde047' : '#ebe4d4';
  }

  drawPixelBox(ctx, x, y, w, h, bg, border, '#221e1d44', 2);
  // 卡片顶边高光条与图钉点，增强像素工单质感
  pxRect(ctx, x + 2, y + 2, w - 4, 3, topStrip);
  if (block.kind === 'nitpick') {
    pxRect(ctx, x + 5, y + 5, 3, 3, '#b84332');
  }

  if (block.kind === 'pua') {
    for (let i = 0; i < block.maxHp; i += 1) {
      pxRect(ctx, x + 6 + i * 12, y - 9, 10, 7, '#221e1d');
      pxRect(ctx, x + 7 + i * 12, y - 8, 8, 5, i < block.hp ? '#facc15' : '#57534e');
    }
    if (block.hp < block.maxHp) {
      // 被敲裂的像素裂纹
      pxRect(ctx, x + w / 2 - 2, y + 2, 2, 8, '#facc15');
      pxRect(ctx, x + w / 2, y + 8, 2, 8, '#facc15');
    }
  } else if (tagText) {
    ctx.font = `bold 9px ${PIXEL_FONT}`;
    const tw = Math.ceil(ctx.measureText(tagText).width) + 8;
    pxRect(ctx, x + 2, y - 11, tw, 11, tagColor);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.fillText(tagText, x + 5, y - 2);
  }

  ctx.font = `bold 13px ${PIXEL_FONT}`;
  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(block.text, x + w / 2, y + h / 2 + 1);
  ctx.textBaseline = 'alphabetic';
}

function drawRebounds(ctx, state) {
  for (const r of state.rebounds) {
    const pos = laneFrontPoint(r.dir, r.progress);
    ctx.font = `bold 12px ${PIXEL_FONT}`;
    const w = Math.max(82, Math.ceil(ctx.measureText(r.text).width) + 18);
    drawPixelBox(ctx, pos.x - w / 2, pos.y - 12, w, 24, '#dc2626', '#facc15', null, 2);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(r.text, pos.x, pos.y + 1);
    ctx.textBaseline = 'alphabetic';
  }
}

function drawParticlesAndFloats(ctx, state) {
  for (const s of state.shards) {
    const origin = laneFrontPoint(s.dir, s.progress);
    const t = s.ageMs / 1000;
    pxRect(ctx, origin.x + s.vx * t, origin.y + s.vy * t, s.size, s.size, s.color);
  }

  // 飞溅的机械键盘键帽粒子
  for (const k of state.keycaps) {
    const v = DIR_VEC[k.dir] || DIR_VEC.up;
    const t = k.ageMs / 1000;
    const kx = CENTER_X + v.x * 26 + k.vx * t;
    const ky = CENTER_Y + v.y * 26 + k.vy * t + 180 * t * t;
    pxRect(ctx, kx - 3, ky - 3, 6, 6, '#221e1d');
    pxRect(ctx, kx - 2, ky - 2, 4, 4, k.color);
  }

  let bannerSlot = 0;
  for (const f of state.floats) {
    const v = DIR_VEC[f.dir] || DIR_VEC.up;
    const lift = (f.ageMs / f.lifeMs) * 20;
    const isBannerTone = f.tone === 'tier' || f.tone === 'ceiling' || f.tone === 'ult';
    const fx = isBannerTone ? CENTER_X : CENTER_X + v.x * 60;
    const fy = (isBannerTone ? 132 + bannerSlot * 18 : CENTER_Y + v.y * 54) - lift;
    if (isBannerTone) bannerSlot += 1;

    ctx.font = isBannerTone ? `bold 13px ${PIXEL_FONT}` : `bold 12px ${PIXEL_FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#221e1d';
    ctx.fillText(f.text, fx + 1, fy + 1);
    ctx.fillStyle =
      f.tone === 'damage' || f.tone === 'whiff' || f.tone === 'ceiling'
        ? '#f87171'
        : f.tone === 'ult'
          ? '#facc15'
          : f.tone === 'tier' || f.tone === 'pair'
            ? '#fbbf24'
            : '#fffdf8';
    ctx.fillText(f.text, fx, fy);
  }
}

export function getRageBarRect() {
  return { x: 8, y: 47, w: 320, h: 16 };
}

function drawHud(ctx, state) {
  const faction = state.faction;
  pxRect(ctx, 0, 0, CANVAS_W, 65, '#1f1c1a');
  pxRect(ctx, 0, 45, CANVAS_W, 1, '#3b3632');
  pxRect(ctx, 0, 64, CANVAS_W, 2, state.ultRemainingMs > 0 ? '#facc15' : faction.theme);

  pxRect(ctx, 8, 7, 40, 22, faction.theme);
  ctx.font = `bold 12px ${PIXEL_FONT}`;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText(faction.name, 28, 22);

  let tx = 54;
  ctx.font = `bold 10px ${MONO_FONT}`;
  for (let i = 0; i < faction.tiers.length; i += 1) {
    const label = faction.tiers[i];
    const active = i === state.tierIndex;
    const passed = i < state.tierIndex;
    const bw = Math.max(28, Math.ceil(ctx.measureText(label).width) + 10);

    pxRect(ctx, tx, 8, bw, 20, active ? '#facc15' : passed ? '#44403c' : '#2c2825');
    ctx.fillStyle = active ? '#1c1917' : passed ? '#d6d3d1' : '#78716c';
    ctx.textAlign = 'center';
    ctx.fillText(label, tx + bw / 2, 22);
    tx += bw + 3;
  }

  const barW = Math.min(250, tx - 54);
  pxRect(ctx, 54, 32, barW, 5, '#3b3632');
  const isMaxTier = state.tierIndex >= faction.tiers.length - 1;
  const ratio = isMaxTier ? 1 : Math.min(1, state.tierCharge / HITS_PER_TIER);
  pxRect(ctx, 54, 32, Math.round(barW * ratio), 5, isMaxTier ? '#facc15' : faction.accent);

  ctx.textAlign = 'right';
  ctx.font = `bold 12px ${MONO_FONT}`;
  ctx.fillStyle = state.hotStreak ? '#facc15' : state.level >= 6 ? '#f87171' : '#e7e5e4';
  ctx.fillText(state.hotStreak ? `⚡Lv.${state.level}` : `Lv.${state.level}`, 426, 22);

  ctx.font = `bold 11px ${PIXEL_FONT}`;
  ctx.fillStyle = '#a8a29e';
  ctx.fillText('背锅:', 466, 22);
  for (let i = 0; i < state.maxPots; i += 1) {
    const px = 472 + i * 18;
    const filled = i < state.pots;
    pxRect(ctx, px, 10, 14, 14, filled ? '#dc2626' : '#3f3c37');
    pxRect(ctx, px + 2, 12, 10, 10, filled ? '#1c1917' : '#23211e');
  }

  ctx.font = `bold 14px ${MONO_FONT}`;
  ctx.fillStyle = '#faf8f3';
  ctx.fillText(`${state.score}`, CANVAS_W - 10, 20);
  ctx.font = `bold 10px ${MONO_FONT}`;
  ctx.fillStyle = state.hotStreak ? '#facc15' : state.combo >= 10 ? '#fde047' : '#a8a29e';
  const comboLabel = state.hotStreak
    ? `⚡暴走 ${state.combo}连`
    : state.combo > 1
      ? `${state.combo} COMBO`
      : 'READY';
  ctx.fillText(comboLabel, CANVAS_W - 10, 35);

  const rb = getRageBarRect();
  pxRect(ctx, rb.x, rb.y, rb.w, rb.h, '#141311');
  if (state.ultRemainingMs > 0) {
    const uRatio = state.ultRemainingMs / ULT_DURATION_MS;
    pxRect(ctx, rb.x + 2, rb.y + 2, Math.round((rb.w - 4) * uRatio), rb.h - 4, '#dc2626');
    ctx.font = `bold 10px ${PIXEL_FONT}`;
    ctx.fillStyle = '#fef08a';
    ctx.textAlign = 'left';
    ctx.fillText(`⚡ [@全体成员] 实锤激光狂暴 ${(state.ultRemainingMs / 1000).toFixed(1)}s`, rb.x + 8, rb.y + 12);
  } else {
    const rRatio = state.rage / RAGE_MAX;
    const full = state.rage >= RAGE_MAX;
    const barColor = full
      ? (Math.floor(state.timeMs / 120) % 2 === 0 ? '#facc15' : '#dc2626')
      : '#ea580c';
    pxRect(ctx, rb.x + 2, rb.y + 2, Math.round((rb.w - 4) * rRatio), rb.h - 4, barColor);
    ctx.font = `bold 10px ${PIXEL_FONT}`;
    ctx.fillStyle = full ? '#1c1917' : '#faf8f3';
    ctx.textAlign = 'left';
    ctx.fillText(
      full ? '🔥 怒气已满！按 [空格] 或点此掀桌开大' : `🔥 怒气 ${Math.floor(state.rage)}%`,
      rb.x + 8,
      rb.y + 12
    );
  }

  ctx.font = `10px ${PIXEL_FONT}`;
  ctx.fillStyle = state.inWaveRest ? '#86efac' : '#d6d3d1';
  ctx.textAlign = 'right';
  ctx.fillText(state.stageTitle, CANVAS_W - 10, 59);
}

export function getSelectCardRects() {
  return {
    byte: { dir: 'up', x: 194, y: 118, w: 252, h: 80 },
    ali: { dir: 'left', x: 14, y: 214, w: 256, h: 84 },
    laotie: { dir: 'right', x: 370, y: 214, w: 256, h: 84 },
    tencent: { dir: 'down', x: 174, y: 314, w: 292, h: 84 },
  };
}

// 绘制开局画面：深夜加班办公室背景 + 大厂像素胸牌（Work Badge）选择
function drawSelectScreen(ctx, state) {
  drawOfficeBackdrop(ctx, state);
  ctx.fillStyle = 'rgba(24, 20, 17, 0.42)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // 顶部黑底朱砂双线铭牌
  drawPixelBox(ctx, 68, 14, 504, 86, '#1f1c1a', '#b84332', '#00000066', 4);
  pxRect(ctx, 74, 20, 492, 2, '#facc1566');
  ctx.font = `bold 28px ${PIXEL_FONT}`;
  ctx.fillStyle = '#faf8f3';
  ctx.textAlign = 'center';
  ctx.fillText('“这一世，我将只攻不防”', CENTER_X, 55);

  ctx.font = `bold 12px ${PIXEL_FONT}`;
  ctx.fillStyle = '#fca5a5';
  ctx.fillText('按 ↑ ← → ↓ 戴上工牌开砸 · 满怒按空格掀桌清屏 · 背满 3 口黑锅直接挂', CENTER_X, 83);

  // 中央翻倒转椅与觉醒主角
  const sprites = getSprites();
  if (sprites.chair?.width) ctx.drawImage(sprites.chair, CENTER_X - 50, 260);
  drawHeroActor(ctx, {
    ...state,
    swingAnimMs: 0,
    lastSwingDir: 'up',
    whiffLockMs: 0,
    ultRemainingMs: 0,
    hotStreak: false,
    rage: 0,
  });

  // 四张带挂绳卡扣的像素大厂胸牌
  const rects = getSelectCardRects();
  for (const item of FACTION_ORDER) {
    const f = FACTIONS[item.id];
    const r = rects[item.id];
    drawPixelBox(ctx, r.x, r.y, r.w, r.h, '#faf8f3', '#221e1d', '#00000055', 2);
    // 工牌彩色眉条与顶部金属挂绳孔
    pxRect(ctx, r.x + 2, r.y + 2, r.w - 4, 14, f.theme);
    pxRect(ctx, r.x + r.w / 2 - 12, r.y - 4, 24, 6, '#221e1d');
    pxRect(ctx, r.x + r.w / 2 - 8, r.y - 2, 16, 2, '#d6d3d1');

    ctx.font = `bold 9px ${MONO_FONT}`;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.fillText(f.badgeCode, r.x + 8, r.y + 12);

    // 方向键帽
    drawPixelBox(ctx, r.x + 12, r.y + 22, 28, 26, '#221e1d', '#221e1d', null, 2);
    ctx.font = `bold 15px ${MONO_FONT}`;
    ctx.fillStyle = '#facc15';
    ctx.textAlign = 'center';
    ctx.fillText(KEY_LABEL[item.dir], r.x + 26, r.y + 40);

    // 厂名与文化副标
    ctx.textAlign = 'left';
    ctx.font = `bold 17px ${PIXEL_FONT}`;
    ctx.fillStyle = '#1c1917';
    ctx.fillText(f.name, r.x + 48, r.y + 39);

    ctx.font = `11px ${PIXEL_FONT}`;
    ctx.fillStyle = '#57534e';
    ctx.fillText(f.sub, r.x + 90, r.y + 38, r.w - 98);

    // 绩效阶梯
    pxRect(ctx, r.x + 12, r.y + 54, r.w - 24, 1, '#e6e2da');
    ctx.font = `bold 11px ${MONO_FONT}`;
    ctx.fillStyle = f.theme;
    ctx.fillText(`绩效: ${f.tiers.join(' › ')}`, r.x + 12, r.y + 72, r.w - 22);
  }

  // 底部清晰图例条
  drawPixelBox(ctx, 56, 420, 528, 48, '#1f1c1aee', '#221e1d', null, 2);
  ctx.textAlign = 'center';
  ctx.font = `12px ${PIXEL_FONT}`;
  ctx.fillStyle = '#e7e5e4';
  ctx.fillText('贴红框反抽可扣晕嫡系封路 · 连续 3 次反抽进⚡青轴暴走 · 金色虚线画饼别按', CENTER_X, 440);
  ctx.font = `bold 11px ${MONO_FONT}`;
  ctx.fillStyle = '#facc15';
  ctx.fillText(
    state.bestScore > 0 ? `历史最高分: ${state.bestScore}  ·  支持键盘方向键 / WASD / 手机触屏` : '支持键盘方向键 / WASD / 手机触屏十字键与快划',
    CENTER_X,
    458
  );
}

export function getGameoverRects() {
  return {
    retry: { dir: 'up', x: 140, y: 384, w: 176, h: 38 },
    switchFaction: { dir: 'down', x: 326, y: 384, w: 176, h: 38 },
  };
}

function wrapLines(ctx, text, maxW) {
  const out = [];
  let line = '';
  for (const ch of text) {
    if (ctx.measureText(line + ch).width > maxW) {
      out.push(line);
      line = ch;
    } else {
      line += ch;
    }
  }
  if (line) out.push(line);
  return out;
}

function selectCeilingSubCopy(faction, achievedIdx) {
  const maxIdx = faction.tiers.length - 1;
  if (achievedIdx >= maxIdx) return faction.ceilingSubPeak;
  if (achievedIdx > faction.ceilingIndex) return faction.ceilingSubHigh;
  return faction.ceilingSubMid;
}

function drawGameoverOverlay(ctx, state) {
  ctx.fillStyle = 'rgba(18, 15, 13, 0.80)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  const f = state.faction;
  const finalTier = f.tiers[state.tierIndex];
  const achievedTier = f.tiers[state.achievedTierIndex ?? state.tierIndex];

  drawPixelBox(ctx, 88, 40, 464, 400, '#faf8f3', '#221e1d', '#00000088', 4);
  pxRect(ctx, 92, 44, 456, 36, '#1f1c1a');
  pxRect(ctx, 92, 80, 456, 3, '#b84332');

  ctx.font = `bold 15px ${PIXEL_FONT}`;
  ctx.fillStyle = '#faf8f3';
  ctx.textAlign = 'center';
  ctx.fillText(`【${f.name} · 年终绩效校准终审通知单】`, CENTER_X, 68);

  const boxBg = state.hitCeiling ? '#fffbeb' : '#fef2f2';
  const boxBorder = state.hitCeiling ? '#b45309' : '#dc2626';
  drawPixelBox(ctx, 112, 94, 416, 136, boxBg, boxBorder, null, 3);

  // 结算瞬间直接揭晓高绩效锁死与最终稳定档位（无延迟闪烁跳变）
  ctx.font = `bold 11px ${MONO_FONT}`;
  const strip = f.tiers
    .map((t, idx) => {
      if (idx === state.tierIndex) return `【${t}】`;
      if (idx > f.ceilingIndex) return `🔒${t}(嫡系)`;
      return t;
    })
    .join(' › ');
  ctx.fillStyle = '#b91c1c';
  ctx.fillText(strip, CENTER_X, 116, 396);

  ctx.font = `bold 20px ${PIXEL_FONT}`;
  ctx.fillStyle = boxBorder;
  const headline = state.hitCeiling
    ? f.ceilingHeadline
    : `最终绩效：${finalTier}（未撑到及格线）`;
  ctx.fillText(headline, CENTER_X, 145, 396);

  ctx.font = `12px ${PIXEL_FONT}`;
  ctx.fillStyle = '#44403c';
  const subCopy = state.hitCeiling
    ? selectCeilingSubCopy(f, state.achievedTierIndex)
    : state.tierIndex === 0
      ? f.failLowText
      : f.failMidText;
  const lines = wrapLines(ctx, subCopy, 386);
  lines.slice(0, 2).forEach((ln, idx) => {
    ctx.fillText(ln, CENTER_X, 169 + idx * 17);
  });

  ctx.font = `bold 11px ${PIXEL_FONT}`;
  ctx.fillStyle = '#92400e';
  const compareText =
    state.hitCeiling && state.achievedTierIndex > f.ceilingIndex
      ? `场上冲到 ${achievedTier} 已被校准封顶在 ${finalTier} ｜ ${f.cronyL} → ${f.cronyLockedTier} ｜ ${f.cronyR} → ${f.cronySecondTier}`
      : `校准公示：${f.cronyL}(3次P0) → ${f.cronyLockedTier} ｜ ${f.cronyR}(PPT挂名) → ${f.cronySecondTier}`;
  ctx.fillText(compareText, CENTER_X, 216, 396);

  const rows = [
    ['本局得分 / 坚持等级', `${state.score} (最高 ${state.bestScore}) / Lv.${state.level}`],
    ['拍碎黑话 / 原路反抽 / 掀桌大招', `${state.stats.smashed} 块 / ${state.stats.perfects} 次 / ${state.stats.ultsUsed} 次`],
    ['破双标 / 破三连问 / 识破阴招', `${state.stats.doubleBinds} 组 / ${state.stats.triplesCleared} 组 / ${state.stats.tricksBroken + state.stats.baitsDodged} 次`],
    ['场上打到档位 → 终审实发档位', `${achievedTier}  ➔  ${finalTier}`],
  ];
  let ry = 252;
  for (const [k, val] of rows) {
    ctx.textAlign = 'left';
    ctx.font = `12px ${PIXEL_FONT}`;
    ctx.fillStyle = '#57534e';
    ctx.fillText(k, 118, ry);
    ctx.textAlign = 'right';
    ctx.font = `bold 12px ${MONO_FONT}`;
    ctx.fillStyle = '#1c1917';
    ctx.fillText(val, 522, ry);
    pxRect(ctx, 118, ry + 7, 404, 1, '#e6e2da');
    ry += 29;
  }

  const btns = getGameoverRects();
  ctx.font = `bold 12px ${PIXEL_FONT}`;
  ctx.textAlign = 'center';
  drawPixelBox(ctx, btns.retry.x, btns.retry.y, btns.retry.w, btns.retry.h, '#221e1d', '#221e1d', null, 2);
  ctx.fillStyle = '#facc15';
  ctx.fillText('↑ / ← / → 再战本厂', btns.retry.x + btns.retry.w / 2, btns.retry.y + 24);

  drawPixelBox(
    ctx,
    btns.switchFaction.x,
    btns.switchFaction.y,
    btns.switchFaction.w,
    btns.switchFaction.h,
    '#fffdf8',
    '#221e1d',
    null,
    2
  );
  ctx.fillStyle = '#221e1d';
  ctx.fillText('↓ 换家大厂', btns.switchFaction.x + btns.switchFaction.w / 2, btns.switchFaction.y + 24);
}

export function renderGame(ctx, state) {
  ctx.imageSmoothingEnabled = false;

  if (state.phase === 'select') {
    drawSelectScreen(ctx, state);
    return;
  }

  drawOfficeBackdrop(ctx, state);

  ctx.save();
  if (state.shakeMs > 0) {
    const dx = Math.round((Math.random() - 0.5) * state.shakePower * 2);
    const dy = Math.round((Math.random() - 0.5) * state.shakePower * 2);
    ctx.translate(dx, dy);
  }

  drawCarpetAndWarnings(ctx, state);
  drawStationsAndActors(ctx, state);
  drawTethersAndPreviews(ctx, state);
  drawUltEffects(ctx, state);

  const sortedBlocks = [...state.blocks].sort((a, b) => a.progress - b.progress);
  for (const b of sortedBlocks) {
    drawSpeechBlock(ctx, b);
  }

  drawRebounds(ctx, state);
  drawHeroActor(ctx, state);
  drawParticlesAndFloats(ctx, state);

  ctx.restore();

  drawHud(ctx, state);

  if (state.phase === 'gameover') {
    drawGameoverOverlay(ctx, state);
  }
}
