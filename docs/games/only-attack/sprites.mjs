// 像素美术图集与深夜大厂办公室场景预渲染（对标 office-room-v2 暖橡木地板 + #221e1d 硬描边大头像素小人）

const PALETTE = {
  '.': null,
  O: '#221e1d', // 统一深墨黑 1-texel 描边
  H: '#2b2523', // 蓬松黑发主色
  h: '#433a37', // 黑发受光面
  S: '#fddbb4', // 肤色
  s: '#e4b087', // 肤色阴影/脖颈
  W: '#f7f2e7', // 领口/眼白/高光白
  R: '#b84332', // 主角朱砂红卫衣 / 红头带
  r: '#872c20', // 红卫衣暗部
  Y: '#facc15', // 金黄高光
  y: '#d97706', // 琥珀深金
  P: '#364150', // 深灰蓝长裤
  p: '#252d38', // 裤子暗部
  B: '#3b2e2a', // 靴子
  G: '#4b5563', // 键盘/深灰西装
  g: '#9ca3af', // 键帽浅灰/银框眼镜
  T: '#1e3a5f', // TL 藏青西装
  t: '#172554', // 西装暗部
  C: '#2563eb', // 嫡系亮蓝潮牌卫衣
  c: '#1d4ed8',
  M: '#0d9488', // 嫡系B青绿卫衣
  m: '#0f766e',
  K: '#1c1917', // 黑铁锅纯黑
  k: '#44403c', // 黑铁锅高光边
};

function compileMatrix(rows, scale = 2) {
  const h = rows.length;
  const w = rows[0].length;
  if (typeof document === 'undefined') return { w: w * scale, h: h * scale, canvas: null };
  const c = document.createElement('canvas');
  c.width = w * scale;
  c.height = h * scale;
  const ctx = c.getContext('2d');
  for (let y = 0; y < h; y += 1) {
    const row = rows[y];
    for (let x = 0; x < w; x += 1) {
      const color = PALETTE[row[x]];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x * scale, y * scale, scale, scale);
    }
  }
  return c;
}

// 主角待机/挥击基础像素矩阵（18×24 texels -> 36×48 px，蓬松黑发+红头带+朱砂红浅领卫衣+深蓝灰裤）
const HERO_IDLE = [
  '.....OOOOOOOO.....',
  '...OOOhHHHHhHOO...',
  '..OOHHHHHHHHHHOO..',
  '.OOHhHHHHHHHHhHOO.',
  '.OOHHHHHHHHHHHHOO.',
  '.OORRRRRRRRRRRROOO',
  '.OOHHSSHHHHSSHHROO',
  '..OOHSSSSSSSSHO.OO',
  '..OOSSOOSSOOSSOO..',
  '..OOSSOOSSOOSSOO..',
  '...OOSSSSSSSSOO...',
  '....OOOsSSsOOO....',
  '....OOOWWWWOOO....',
  '...OORROWWORROO...',
  '..OORRRRRRRRRROO..',
  '..OORrRRRRRRrROO..',
  '..OORrRRRRRRrROO..',
  '..OOSSRRRRRRSSOO..',
  '...OOOOPPPPOOOO...',
  '....OOPPppPPOO....',
  '....OOPP..PPOO....',
  '....OOPP..PPOO....',
  '...OOOBB..BBOOO...',
  '...OOOOO..OOOOO...',
];

// TL 像素矩阵（16×22 texels -> 32×44 px，发际线后移 + 银框眼镜 + 藏青西装红领带）
const TL_SPRITE = [
  '....OOOOOOOO....',
  '...OOHssssHOO...',
  '..OOHSSSSSSHOO..',
  '..OOHSSSSSSSSO..',
  '..OOGgOOOOgGOO..',
  '..OOGWOSsOWGOO..',
  '..OOSSSSSSSSOO..',
  '...OOSSOOSSOO...',
  '....OOssssOO....',
  '...OOTTWWTTOO...',
  '..OOTTTRRTTOOO..',
  '..OOTTTRRTTTTO..',
  '..OOTtTRRTtTTO..',
  '..OOSSOTTOSSOO..',
  '...OOOOPPPPOOO..',
  '....OOPP..PPOO..',
  '....OOPP..PPOO..',
  '...OOOBB..BBOOO.',
  '...OOOOO..OOOOO.',
];

// 嫡系小人（15×20 texels -> 30×40 px）
const CRONY_A_SPRITE = [
  '....OOOOOOO....',
  '..OOHHHHHHHOO..',
  '.OOHhHHHHHhHOO.',
  '.OOHSSSSSSSSOO.',
  '..OOSSOOSSOO...',
  '..OOSSSSSSSSO..',
  '...OOsssssOO...',
  '..OOCCWWWCCOO..',
  '.OOCCCCCCCCCOO.',
  '.OOCcCCCCCcCOO.',
  '.OOSSCCCCCSSOO.',
  '..OOOOPPPPOOO..',
  '...OOPP..PPOO..',
  '..OOOBB..BBOOO.',
  '..OOOOO..OOOOO.',
];

const CRONY_B_SPRITE = [
  '....OOOOOOO....',
  '..OOHhHHHHHOO..',
  '.OOHHHHHHHHHOO.',
  '.OOHSSSSSSSSOO.',
  '..OOSSOOSSOO...',
  '..OOSSSOOSSSO..',
  '...OOsssssOO...',
  '..OOMMWWWMMOO..',
  '.OOMMMMMMMMMOO.',
  '.OOMmMMMMMmMOO.',
  '.OOSSMMMMMSSOO.',
  '..OOOOPPPPOOO..',
  '...OOPP..PPOO..',
  '..OOOBB..BBOOO.',
  '..OOOOO..OOOOO.',
];

// 倒扣在头上的大黑铁锅（16×10 texels -> 32×20 px）
const BONK_POT = [
  '....OOOOOOOO....',
  '..OOKkKKKKKKOO..',
  '.OOKkKKKKKKKKOO.',
  'OOOOkkkkkkkkOOOO',
  'OKKOOOOOOOOOOKKO',
  'OOOOkkkkkkkkOOOO',
  '.OOKKKKKKKKKKOO.',
  '.OOOOOOOOOOOOOO.',
];

// 翻倒在地的五轮人体工学办公椅（20×13 texels -> 40×26 px）
const OVERTURNED_CHAIR = [
  '............OOOO....',
  '...........OOGgOO...',
  '....OOOOOOOOOGGOO...',
  '..OOGggggggGOGGOOO..',
  '.OOGGGGGGGGGOGGgpOO.',
  '.OOGpppppppGOGGGGGO.',
  '..OOOOOOOOOOOGGOOO..',
  '.....OOOO..OOGGOO...',
  '....OORROO..OOOO....',
  '.....OOOO..OORROO...',
  '............OOOO....',
];

let cachedSprites = null;
let cachedRoomCanvas = null;

export function getSprites() {
  if (cachedSprites) return cachedSprites;
  cachedSprites = {
    heroIdle: compileMatrix(HERO_IDLE, 2),
    tl: compileMatrix(TL_SPRITE, 2),
    cronyA: compileMatrix(CRONY_A_SPRITE, 2),
    cronyB: compileMatrix(CRONY_B_SPRITE, 2),
    bonkPot: compileMatrix(BONK_POT, 2),
    chair: compileMatrix(OVERTURNED_CHAIR, 2),
  };
  return cachedSprites;
}

function px(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x / 2) * 2, Math.round(y / 2) * 2, Math.round(w / 2) * 2, Math.round(h / 2) * 2);
}

function outlinedBox(ctx, x, y, w, h, fill, hi = null, sh = null) {
  px(ctx, x, y, w, h, '#221e1d');
  px(ctx, x + 2, y + 2, w - 4, h - 4, fill);
  if (hi) px(ctx, x + 2, y + 2, w - 4, 2, hi);
  if (sh) px(ctx, x + 2, y + h - 4, w - 4, 2, sh);
}

// 绘制一盆 office-room-v2 同款绿植（#221e1d 像素描边花盆 + 分层阔叶）
function drawPottedPlant(ctx, x, y) {
  // 陶瓷花盆
  outlinedBox(ctx, x - 12, y, 24, 18, '#efe7d6', '#fffdf8', '#cfc4ae');
  px(ctx, x - 10, y + 2, 20, 4, '#5c4033');
  // 像素阔叶簇
  const leaves = [
    [-16, -12, 12, 10, '#3a7532'],
    [4, -12, 12, 10, '#3a7532'],
    [-10, -20, 20, 12, '#4d923f'],
    [-14, -8, 10, 8, '#5da84c'],
    [4, -8, 10, 8, '#5da84c'],
    [-6, -18, 12, 8, '#7bc265'],
  ];
  for (const [lx, ly, lw, lh, col] of leaves) {
    px(ctx, x + lx - 2, y + ly - 2, lw + 4, lh + 4, '#221e1d');
  }
  for (const [lx, ly, lw, lh, col] of leaves) {
    px(ctx, x + lx, y + ly, lw, lh, col);
  }
}

// 绘制左上角办公室饮水机
function drawWaterCooler(ctx, x, y) {
  // 水桶
  outlinedBox(ctx, x - 12, y - 28, 24, 24, '#7dd3fc', '#bae6fd', '#38bdf8');
  px(ctx, x - 8, y - 20, 16, 2, '#0284c7');
  px(ctx, x - 8, y - 12, 16, 2, '#0284c7');
  // 机身
  outlinedBox(ctx, x - 14, y - 6, 28, 38, '#f5f0e6', '#ffffff', '#d6cfc2');
  outlinedBox(ctx, x - 10, y + 2, 20, 14, '#334155');
  px(ctx, x - 6, y + 6, 4, 6, '#ef4444'); // 热水嘴
  px(ctx, x + 2, y + 6, 4, 6, '#3b82f6'); // 冷水嘴
}

// 绘制右上角办公室档案书架
function drawBookshelf(ctx, x, y) {
  outlinedBox(ctx, x, y, 52, 72, '#8c5832', '#a86d40', '#5e381d');
  const shelfY = [y + 8, y + 28, y + 48];
  const bookColors = ['#c2410c', '#2563eb', '#15803d', '#d97706', '#7c3aed', '#e2e8f0'];
  shelfY.forEach((sy, idx) => {
    px(ctx, x + 4, sy, 44, 16, '#4a2c16');
    for (let b = 0; b < 6; b += 1) {
      const col = bookColors[(b + idx * 2) % bookColors.length];
      px(ctx, x + 6 + b * 7, sy + 2, 5, 14, col);
    }
  });
}

// 绘制一张暖橡木工位桌（含阴影、抽屉与显示器背面/侧面）
export function drawOakDesk(ctx, x, y, w = 74, h = 28) {
  px(ctx, x - w / 2 + 2, y + h, w, 6, '#7a502d66'); // 落地投影
  // 左右桌腿柜
  outlinedBox(ctx, x - w / 2 + 2, y + 12, 18, h - 8, '#8d5b34', null, '#633d1f');
  outlinedBox(ctx, x + w / 2 - 20, y + 12, 18, h - 8, '#8d5b34', null, '#633d1f');
  // 桌面
  outlinedBox(ctx, x - w / 2, y, w, 16, '#c58952', '#dba26c', '#9c6638');
}

// 预渲染 640×480 深夜大厂办公室静态底板
export function getOfficeRoomPlate(w = 640, h = 480) {
  if (cachedRoomCanvas) return cachedRoomCanvas;
  if (typeof document === 'undefined') return null;

  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  // 1. 顶部完整墙面与深夜加班落地窗（从 y = 0 铺满至 124，选厂页无 HUD 时也自然完整）
  px(ctx, 0, 0, w, 124, '#ede6d6');
  px(ctx, 0, 0, w, 8, '#cfc5b2');
  px(ctx, 0, 8, w, 2, '#221e1d');
  px(ctx, 0, 120, w, 4, '#221e1d'); // 墙脚踢脚线
  px(ctx, 0, 116, w, 4, '#c7bca8');

  // 四联宽幅深夜落地窗（窗外是灯火通明的大厂加班写字楼群）
  const winX = 114;
  const winW = 412;
  outlinedBox(ctx, winX, 68, winW, 46, '#152238');
  // 远处加班摩天楼剪影与亮灯格子窗
  const towers = [
    [130, 82, 36, 30],
    [176, 76, 44, 36],
    [238, 86, 32, 26],
    [292, 74, 52, 38],
    [362, 80, 42, 32],
    [420, 76, 48, 36],
    [478, 84, 34, 28],
  ];
  for (const [tx, ty, tw, th] of towers) {
    px(ctx, tx, ty, tw, th, '#223554');
    for (let wy = ty + 4; wy < ty + th - 4; wy += 6) {
      for (let wx = tx + 4; wx < tx + tw - 4; wx += 8) {
        if ((wx * 7 + wy * 13) % 5 !== 0) {
          px(ctx, wx, wy, 4, 2, (wx + wy) % 3 === 0 ? '#fde047' : '#93c5fd');
        }
      }
    }
  }
  // 窗框竖梁
  for (let i = 1; i <= 3; i += 1) {
    px(ctx, winX + (winW / 4) * i - 2, 68, 4, 46, '#221e1d');
  }

  // 2. 暖橡木地板拼接（y = 124 .. 480，对标 office-room-v2 木地板色调）
  px(ctx, 0, 124, w, h - 124, '#b87e4b');
  const plankH = 16;
  const tones = ['#b87e4b', '#c28854', '#ae7543', '#bc824f'];
  for (let row = 0, py = 124; py < h; row += 1, py += plankH) {
    px(ctx, 0, py, w, 2, '#966135'); // 横向木板缝
    const offset = (row % 3) * 44;
    let colIdx = 0;
    for (let pxX = -offset; pxX < w; pxX += 96, colIdx += 1) {
      const tone = tones[(row + colIdx) % tones.length];
      px(ctx, Math.max(0, pxX), py + 2, Math.min(94, w - pxX), plankH - 2, tone);
      if (pxX > 0) px(ctx, pxX, py + 2, 2, plankH - 2, '#8c582e'); // 纵向错缝
      // 细微木纹高光条
      px(ctx, Math.max(0, pxX + 12), py + 6, 28, 2, '#ca925e66');
    }
  }

  // 3. 室内角落装饰陈设：饮水机、档案书架、四季绿植盆栽
  drawWaterCooler(ctx, 36, 98);
  drawPottedPlant(ctx, 78, 108);
  drawPottedPlant(ctx, 552, 108);
  drawBookshelf(ctx, 578, 68);
  drawPottedPlant(ctx, 28, 444);
  drawPottedPlant(ctx, 612, 444);

  // 4. 下方匿名 360 环评磨砂矮隔断工位
  outlinedBox(ctx, 224, 446, 192, 30, '#64748b', '#94a3b8', '#475569');
  // 隔断后偷瞄敲黑料的三个匿名剪影小脑袋
  for (const sx of [258, 320, 382]) {
    px(ctx, sx - 8, 436, 16, 10, '#221e1d');
    px(ctx, sx - 6, 438, 12, 8, '#334155');
    px(ctx, sx - 4, 441, 2, 2, '#facc15');
    px(ctx, sx + 2, 441, 2, 2, '#facc15');
  }

  cachedRoomCanvas = c;
  return c;
}
