'use strict';
// =====================================================================
//  테마: 화면 색 · 화면 무늬 · 프레임(배경지) · 사진 뒷배경
// =====================================================================
(function () {
const PB = window.PB = window.PB || {};
const TAU = Math.PI * 2;
const mod = (a, n) => ((a % n) + n) % n;

function newCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
  return c;
}
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hexToRgb(h) { h = h.replace('#', ''); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); }
function shade(hex, t) {
  const f = (v) => Math.round(t >= 0 ? v + (255 - v) * t : v * (1 + t));
  const [r, g, b] = hexToRgb(hex);
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}
function rgba(hex, a) { const [r, g, b] = hexToRgb(hex); return `rgba(${r},${g},${b},${a})`; }
function hash(c, r) {
  let h = Math.imul(c, 374761393) + Math.imul(r, 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}
const pick = (arr, v) => arr[Math.min(arr.length - 1, Math.floor(v * arr.length))];

// ---------------------------------------------------------------- 질감
let grainTile = null;
function grain(g, W, H, alpha) {
  if (!alpha) return;
  if (!grainTile) {
    grainTile = newCanvas(160, 160);
    const ng = grainTile.getContext('2d'), id = ng.createImageData(160, 160), R = rng(99);
    for (let i = 0; i < id.data.length; i += 4) {
      const v = R() < 0.5 ? 0 : 255;
      id.data[i] = id.data[i + 1] = id.data[i + 2] = v;
      id.data[i + 3] = R() * 46;
    }
    ng.putImageData(id, 0, 0);
  }
  g.save(); g.globalAlpha = alpha; g.fillStyle = g.createPattern(grainTile, 'repeat'); g.fillRect(0, 0, W, H); g.restore();
}
// 무작위로 흩뿌리기 (wrap이면 타일 경계가 이어지게)
function scatter(W, H, count, seed, wrap, margin, fn) {
  const R = rng(seed);
  const offs = wrap ? [[0, 0], [W, 0], [-W, 0], [0, H], [0, -H], [W, H], [-W, -H], [W, -H], [-W, H]] : [[0, 0]];
  for (let i = 0; i < count; i++) {
    const x = R() * W, y = R() * H, a = R(), b = R(), c = R(), d = R();
    for (const [dx, dy] of offs) {
      const X = x + dx, Y = y + dy;
      if (X < -margin || X > W + margin || Y < -margin || Y > H + margin) continue;
      fn(X, Y, a, b, c, d);
    }
  }
}

// ---------------------------------------------------------------- 모양
function heartPath(g, x, y, s) {
  g.beginPath();
  for (let i = 0; i <= 48; i++) {
    const t = (i / 48) * TAU;
    const hx = 16 * Math.pow(Math.sin(t), 3);
    const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
    const X = x + (hx * s) / 34, Y = y + (hy * s) / 34;
    if (i) g.lineTo(X, Y); else g.moveTo(X, Y);
  }
  g.closePath();
}
function starPath(g, x, y, r, rot = 0, inner = 0.45, pts = 5) {
  g.beginPath();
  for (let i = 0; i < pts * 2; i++) {
    const a = rot - Math.PI / 2 + (i * Math.PI) / pts, rr = i % 2 ? r * inner : r;
    g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  g.closePath();
}
function flower(g, x, y, r, color, center, rot) {
  g.save(); g.translate(x, y); g.rotate(rot); g.fillStyle = color;
  for (let k = 0; k < 5; k++) {
    g.rotate(TAU / 5);
    g.beginPath(); g.ellipse(0, -r * 0.52, r * 0.36, r * 0.52, 0, 0, TAU); g.fill();
  }
  g.fillStyle = center; g.beginPath(); g.arc(0, 0, r * 0.2, 0, TAU); g.fill();
  g.restore();
}
function petal(g, x, y, r, color, rot) {
  g.save(); g.translate(x, y); g.rotate(rot); g.fillStyle = color;
  g.beginPath(); g.moveTo(0, -r);
  g.bezierCurveTo(r * 0.85, -r * 0.55, r * 0.55, r * 0.85, 0, r);
  g.bezierCurveTo(-r * 0.55, r * 0.85, -r * 0.85, -r * 0.55, 0, -r);
  g.fill(); g.restore();
}
function bokeh(g, x, y, r, color, a) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, rgba(color, a)); gr.addColorStop(0.72, rgba(color, a * 0.7)); gr.addColorStop(1, rgba(color, 0));
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
}
function sparkle(g, x, y, r, color) {
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(x, y - r); g.quadraticCurveTo(x, y, x + r, y); g.quadraticCurveTo(x, y, x, y + r);
  g.quadraticCurveTo(x, y, x - r, y); g.quadraticCurveTo(x, y, x, y - r); g.fill();
}
function quadPt(p0, p1, p2, t) {
  const m = 1 - t;
  return [m * m * p0[0] + 2 * m * t * p1[0] + t * t * p2[0], m * m * p0[1] + 2 * m * t * p1[1] + t * t * p2[1]];
}
function vignette(g, W, H, a) {
  const v = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.hypot(W, H) * 0.6);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, `rgba(0,0,0,${a})`);
  g.fillStyle = v; g.fillRect(0, 0, W, H);
}

// ---------------------------------------------------------------- 니트
const spriteCache = new Map();
function stitchSprite(color, s) {
  const key = color + '|' + s;
  let sp = spriteCache.get(key);
  if (sp) return sp;
  const h = Math.round(s * 1.15), pad = Math.ceil(s * 0.45);
  const cv = newCanvas(s + pad * 2, h + pad * 2), g = cv.getContext('2d');
  const light = shade(color, 0.2), dark = shade(color, -0.38);
  for (const side of [-1, 1]) {
    g.save();
    g.translate(pad + s / 2 + side * s * 0.235, pad + h * 0.5);
    g.rotate(side * 0.5);
    const rx = s * 0.255, ry = h * 0.6;
    const grd = g.createRadialGradient(-rx * 0.25, -ry * 0.3, rx * 0.1, 0, 0, ry * 1.02);
    grd.addColorStop(0, light); grd.addColorStop(0.5, color); grd.addColorStop(1, dark);
    g.fillStyle = grd; g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.09)'; g.lineWidth = Math.max(0.6, s * 0.03);
    for (let i = -1; i <= 1; i++) {
      g.beginPath(); g.moveTo(i * rx * 0.45, -ry * 0.78);
      g.quadraticCurveTo(i * rx * 0.45 + rx * 0.18, 0, i * rx * 0.45, ry * 0.78); g.stroke();
    }
    g.restore();
  }
  sp = { cv, pad };
  spriteCache.set(key, sp);
  return sp;
}
function drawKnit(g, W, H, s, colorAt, gapColor, wrap) {
  const h = Math.round(s * 1.15), cols = Math.ceil(W / s), rows = Math.ceil(H / h);
  g.fillStyle = gapColor; g.fillRect(0, 0, W, H);
  for (let r = -1; r <= rows; r++) {
    for (let c = -1; c <= cols; c++) {
      const sp = stitchSprite(colorAt(wrap ? mod(c, cols) : c, wrap ? mod(r, rows) : r), s);
      g.drawImage(sp.cv, c * s - sp.pad, r * h - sp.pad);
    }
  }
}
const KN = { red: ['#a3262a', '#9c2327', '#a92a2e'], oat: ['#ddd0ba', '#d6c8b0', '#e2d6c2'], cream: '#f1e7d4', green: '#2f5a43' };
const SNOW = ['....#....', '.#..#..#.', '..#.#.#..', '...###...', '#########', '...###...', '..#.#.#..', '.#..#..#.', '....#....'];
const DIAM = ['...#....', '..#.#...', '.#...#..', '#.....#.', '.#...#..', '..#.#...', '...#....'];
const redAt = (c, r) => KN.red[hash(c, r) % 3];
const oatAt = (c, r) => KN.oat[hash(c, r) % 3];
function nordicAt(c, r) {
  const R = mod(r, 36), band = Math.floor(r / 36);
  if (R === 0 || R === 12 || R === 24) return KN.cream;
  if (R === 1 || R === 11 || R === 25) return KN.green;
  if (R >= 3 && R <= 9) return DIAM[R - 3][mod(c, 8)] === '#' ? KN.cream : redAt(c, r);
  if (R >= 14 && R <= 22) { const cc = mod(c + band * 7, 14); return cc < 9 && SNOW[R - 14][cc] === '#' ? KN.cream : redAt(c, r); }
  if (R >= 28 && R <= 34 && (R - 28) % 3 === 0) return mod(c + ((R - 28) / 3) % 2 * 3, 6) === 0 ? KN.cream : redAt(c, r);
  return redAt(c, r);
}

// ---------------------------------------------------------------- 무늬 (배경지) 만들기
// 모든 무늬: (g, W, H, u, wrap) — u는 크기 배율(프레임 가로 1200px 기준 1)
const fill = (g, W, H, c) => { g.fillStyle = c; g.fillRect(0, 0, W, H); };
const area = (W, H, u) => (W * H) / (u * u * 1e4);
const P = {
  knit: (kind) => (g, W, H, u, wrap) => {
    const s = Math.max(4, Math.round(30 * u));
    if (kind === 'nordic') drawKnit(g, W, H, s, nordicAt, '#4f0f12', wrap);
    else if (kind === 'red') drawKnit(g, W, H, s, redAt, '#4f0f12', wrap);
    else drawKnit(g, W, H, s, oatAt, '#9a876b', wrap);
  },
  solid: (bg, gr = 0.5) => (g, W, H) => { fill(g, W, H, bg); grain(g, W, H, gr); },
  felt: (bg) => (g, W, H) => {
    fill(g, W, H, bg);
    const v = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.2, W / 2, H / 2, Math.max(W, H) * 0.75);
    v.addColorStop(0, 'rgba(255,255,255,0.06)'); v.addColorStop(1, 'rgba(0,0,0,0.25)');
    g.fillStyle = v; g.fillRect(0, 0, W, H); grain(g, W, H, 0.9);
  },
  dots: (bg, c, step, r, gr = 0.4) => (g, W, H, u) => {
    fill(g, W, H, bg); grain(g, W, H, gr);
    const s = step * u; g.fillStyle = c;
    for (let y = s / 2, row = 0; y < H + s; y += s, row++) {
      for (let x = (row % 2 ? s : s / 2) - s; x < W + s; x += s) { g.beginPath(); g.arc(x, y, r * u, 0, TAU); g.fill(); }
    }
  },
  gingham: (bg, c, step) => (g, W, H, u) => {
    fill(g, W, H, bg);
    const s = step * u; g.fillStyle = rgba(c, 0.45);
    for (let x = 0; x < W; x += s * 2) g.fillRect(x, 0, s, H);
    for (let y = 0; y < H; y += s * 2) g.fillRect(0, y, W, s);
    grain(g, W, H, 0.3);
  },
  stripes: (bands, angle = 0, gr = 0.3) => (g, W, H, u) => {
    g.save(); g.translate(W / 2, H / 2); g.rotate(angle);
    const D = Math.hypot(W, H);
    let x = -D;
    while (x < D) for (const [c, w] of bands) { g.fillStyle = c; g.fillRect(x, -D, w * u + 0.6, 2 * D); x += w * u; }
    g.restore(); grain(g, W, H, gr);
  },
  checker: (a, b, step) => (g, W, H, u) => {
    fill(g, W, H, a); g.fillStyle = b;
    const s = step * u;
    for (let y = 0, r = 0; y < H; y += s, r++) for (let x = (r % 2) * s; x < W; x += s * 2) g.fillRect(x, y, s, s);
    grain(g, W, H, 0.3);
  },
  confetti: (bg, colors, dens = 5) => (g, W, H, u, wrap) => {
    fill(g, W, H, bg); grain(g, W, H, 0.3);
    scatter(W, H, Math.round(dens * area(W, H, u)), 11, wrap, 30 * u, (x, y, a, b, c, d) => {
      g.save(); g.translate(x, y); g.rotate(a * TAU); g.fillStyle = pick(colors, b);
      if (c < 0.45) { g.beginPath(); g.arc(0, 0, (5 + d * 5) * u, 0, TAU); g.fill(); }
      else g.fillRect(-(7 + d * 4) * u, -3 * u, (14 + d * 8) * u, 6 * u);
      g.restore();
    });
  },
  sprinkles: (bg, colors, dens = 9) => (g, W, H, u, wrap) => {
    fill(g, W, H, bg); grain(g, W, H, 0.3);
    g.lineCap = 'round';
    scatter(W, H, Math.round(dens * area(W, H, u)), 21, wrap, 20 * u, (x, y, a, b) => {
      const l = 8 * u, ang = a * TAU;
      g.strokeStyle = pick(colors, b); g.lineWidth = 5 * u;
      g.beginPath(); g.moveTo(x - Math.cos(ang) * l, y - Math.sin(ang) * l); g.lineTo(x + Math.cos(ang) * l, y + Math.sin(ang) * l); g.stroke();
    });
  },
  petals: (bg, colors, dens = 2.4) => (g, W, H, u, wrap) => {
    fill(g, W, H, bg); grain(g, W, H, 0.25);
    scatter(W, H, Math.round(dens * area(W, H, u)), 31, wrap, 40 * u, (x, y, a, b, c, d) => {
      if (d < 0.22) flower(g, x, y, (14 + c * 8) * u, pick(colors, b), '#f4b6c6', a * TAU);
      else petal(g, x, y, (8 + c * 7) * u, pick(colors, b), a * TAU);
    });
  },
  flowers: (bg, colors, center, dens = 2.2) => (g, W, H, u, wrap) => {
    fill(g, W, H, bg); grain(g, W, H, 0.25);
    scatter(W, H, Math.round(dens * area(W, H, u)), 41, wrap, 30 * u, (x, y, a, b, c, d) => {
      if (d < 0.25) { g.fillStyle = '#9cc79a'; g.beginPath(); g.ellipse(x, y, 7 * u, 3.2 * u, a * TAU, 0, TAU); g.fill(); }
      else flower(g, x, y, (10 + c * 6) * u, pick(colors, b), center, a * TAU);
    });
  },
  hearts: (bg, c, step, size) => (g, W, H, u) => {
    fill(g, W, H, bg); grain(g, W, H, 0.25);
    const s = step * u; g.fillStyle = c;
    for (let y = s / 2, row = 0; y < H + s; y += s, row++) {
      for (let x = (row % 2 ? s : s / 2) - s; x < W + s; x += s) { heartPath(g, x, y, size * u); g.fill(); }
    }
  },
  heartScatter: (bg, colors, dens = 1.6) => (g, W, H, u, wrap) => {
    fill(g, W, H, bg); grain(g, W, H, 0.25);
    scatter(W, H, Math.round(dens * area(W, H, u)), 51, wrap, 40 * u, (x, y, a, b, c) => {
      g.save(); g.translate(x, y); g.rotate((a - 0.5) * 0.7); g.fillStyle = pick(colors, b);
      heartPath(g, 0, 0, (16 + c * 16) * u); g.fill(); g.restore();
    });
  },
  stars: (bg, colors, dens = 2) => (g, W, H, u, wrap) => {
    fill(g, W, H, bg); grain(g, W, H, 0.35);
    scatter(W, H, Math.round(dens * area(W, H, u)), 61, wrap, 30 * u, (x, y, a, b, c, d) => {
      g.fillStyle = pick(colors, b);
      if (d < 0.55) { starPath(g, x, y, (7 + c * 8) * u, a); g.fill(); }
      else { g.beginPath(); g.arc(x, y, (1.5 + c * 2) * u, 0, TAU); g.fill(); }
    });
  },
  glitter: (bg, colors, dens = 40) => (g, W, H, u, wrap) => {
    fill(g, W, H, bg);
    scatter(W, H, Math.round(dens * area(W, H, u)), 71, wrap, 10 * u, (x, y, a, b, c) => {
      g.globalAlpha = 0.25 + a * 0.75; g.fillStyle = pick(colors, b);
      g.beginPath(); g.arc(x, y, (0.8 + c * 2.4) * u, 0, TAU); g.fill();
    });
    g.globalAlpha = 1;
    scatter(W, H, Math.round(0.35 * area(W, H, u)), 72, wrap, 20 * u, (x, y, a, b) => sparkle(g, x, y, (6 + a * 8) * u, pick(colors, b)));
    grain(g, W, H, 0.4);
  },
  waves: (bg, c, step = 46, period = 130, amp = 8, lw = 4) => (g, W, H, u) => {
    fill(g, W, H, bg);
    const per = W / Math.max(1, Math.round(W / (period * u))), st = H / Math.max(1, Math.round(H / (step * u)));
    g.strokeStyle = c; g.lineWidth = lw * u; g.lineCap = 'round';
    for (let y = st / 2; y < H + st; y += st) {
      g.beginPath();
      for (let x = 0; x <= W + 2; x += 3) {
        const Y = y + Math.sin((x / per) * TAU) * amp * u;
        if (x) g.lineTo(x, Y); else g.moveTo(x, Y);
      }
      g.stroke();
    }
    grain(g, W, H, 0.25);
  },
  grid: (bg, line, step, lw = 3) => (g, W, H, u) => {
    fill(g, W, H, bg); g.strokeStyle = line; g.lineWidth = lw * u;
    const s = step * u;
    for (let x = 0; x <= W; x += s) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
    for (let y = 0; y <= H; y += s) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    grain(g, W, H, 0.3);
  },
  lined: (bg, line, margin, step = 46) => (g, W, H, u) => {
    fill(g, W, H, bg); grain(g, W, H, 0.3);
    g.strokeStyle = line; g.lineWidth = 2.2 * u;
    for (let y = step * u * 1.5; y < H; y += step * u) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    g.strokeStyle = margin; g.lineWidth = 2.6 * u;
    g.beginPath(); g.moveTo(26 * u, 0); g.lineTo(26 * u, H); g.stroke();
  },
  kraft: (bg) => (g, W, H, u, wrap) => {
    fill(g, W, H, bg);
    g.lineWidth = 1.2 * u;
    scatter(W, H, Math.round(6 * area(W, H, u)), 81, wrap, 20 * u, (x, y, a, b) => {
      g.strokeStyle = b < 0.5 ? 'rgba(90,60,30,0.18)' : 'rgba(255,240,210,0.16)';
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a * TAU) * 12 * u, y + Math.sin(a * TAU) * 12 * u); g.stroke();
    });
    grain(g, W, H, 0.8);
  },
  film: () => (g, W, H, u) => {
    fill(g, W, H, '#111010'); grain(g, W, H, 0.6);
    g.fillStyle = '#e9e2d2';
    const hw = 16 * u, hh = 22 * u, st = 44 * u;
    for (let y = 14 * u; y < H; y += st) {
      roundRect(g, 10 * u, y, hw, hh, 3 * u); g.fill();
      roundRect(g, W - 10 * u - hw, y, hw, hh, 3 * u); g.fill();
    }
  },
  bordered: (bg, line) => (g, W, H, u) => {
    fill(g, W, H, bg); grain(g, W, H, 0.5);
    g.strokeStyle = line;
    g.lineWidth = 3 * u; g.strokeRect(18 * u, 18 * u, W - 36 * u, H - 36 * u);
    g.lineWidth = 1.4 * u; g.strokeRect(28 * u, 28 * u, W - 56 * u, H - 56 * u);
  },
};
function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
  g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
  g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath();
}

// ---------------------------------------------------------------- 테마 목록 (조사 결과로 정한 8개)
// 프레임 디자인은 frames.js, 테마 기본 색감은 colors.js
const T = (o) => o;
PB.THEMES = [
  T({ id: 'christmas', bgColor: '#a8343a', name: '크리스마스', emoji: '🎄', title: 'Merry Christmas',
    ui: { primary: '#a3262a', deep: '#7a1a1e', shadow: '#5b1013', onPrimary: '#f6efe2', accent: '#c8a15a', ink: '#5e1519', cream: '#f6efe2', onBg: '#f6efe2', page: '#a3262a', tile: P.knit('red'), tileKnit: true } }),
  T({ id: 'birthday', bgColor: '#f8c8d4', name: '생일', emoji: '🎂', title: 'Happy Birthday',
    ui: { primary: '#ef6f95', deep: '#d3507a', shadow: '#a8385d', onPrimary: '#ffffff', accent: '#ffc94d', ink: '#5a3247', cream: '#fff8f2', onBg: '#5a3247', page: '#fde4ea', tile: P.confetti('#fde4ea', ['#ff8fb1', '#ffd36e', '#8fd3ff', '#b9a4ff', '#7fe0bf'], 2.2) } }),
  T({ id: 'spring', bgColor: '#f6d9e1', name: '벚꽃 봄', emoji: '🌸', title: 'Spring Days',
    ui: { primary: '#e98aa6', deep: '#cf6b8a', shadow: '#a8506b', onPrimary: '#ffffff', accent: '#8cc5e6', ink: '#5b3343', cream: '#fffafa', onBg: '#5b3343', page: '#fbe7ec', tile: P.petals('#fbe7ec', ['#ffc6d4', '#ffffff', '#ffb3c7'], 1.3) } }),
  T({ id: 'summer', bgColor: '#bfe5f6', name: '여름', emoji: '🍉', title: 'Summer Vibes',
    ui: { primary: '#2d8fd0', deep: '#1e6fa8', shadow: '#154f7a', onPrimary: '#ffffff', accent: '#ffcf3f', ink: '#123a55', cream: '#f7fcff', onBg: '#123a55', page: '#cdeefe', tile: P.waves('#cdeefe', 'rgba(255,255,255,0.75)', 40, 120, 7, 4) } }),
  T({ id: 'vintage', bgColor: '#cdc7be', name: '빈티지 필름', emoji: '🎞️', title: 'PHOTOBOOTH',
    ui: { primary: '#3a3632', deep: '#23201d', shadow: '#0d0c0b', onPrimary: '#f2ecdf', accent: '#b89b6a', ink: '#2a2622', cream: '#f2ecdf', onBg: '#efe6d4', page: '#2b2825', tile: P.solid('#2b2825', 1) } }),
  T({ id: 'love', bgColor: '#f3b9c5', name: '러브', emoji: '💌', title: 'Love, Us',
    ui: { primary: '#d9475f', deep: '#b52f47', shadow: '#82202f', onPrimary: '#ffffff', accent: '#f5b8c4', ink: '#5c1f2d', cream: '#fff6f7', onBg: '#5c1f2d', page: '#fbe0e5', tile: P.heartScatter('#fbe0e5', ['#f7b3c2', '#ffffff', '#f28aa0'], 1.1) } }),
  T({ id: 'newyear', bgColor: '#c9343a', name: '새해', emoji: '🧧', title: 'Happy New Year',
    ui: { primary: '#c62f35', deep: '#981f25', shadow: '#651317', onPrimary: '#fff6e3', accent: '#e6b450', ink: '#4a1416', cream: '#fff6e8', onBg: '#fff3dc', page: '#b52a30', tile: P.dots('#b52a30', 'rgba(240,200,110,0.45)', 36, 2.4, 0.5) } }),
  T({ id: 'graduation', bgColor: '#1f2b4a', name: '졸업', emoji: '🎓', title: 'Congratulations',
    ui: { primary: '#22305a', deep: '#141d3a', shadow: '#0a1022', onPrimary: '#f4e7c2', accent: '#d9b866', ink: '#1a2340', cream: '#fbf7ec', onBg: '#f4e7c2', page: '#1f2b4a', tile: P.stars('#1f2b4a', ['#d9b866', '#f4e7c2'], 1.2) } }),
];

// 사람 뒤 배경: 단색 한 가지 (흰색 또는 테마색)
PB.WHITE = '#fbfaf7';
const backdropCache = new Map();
PB.backdrop = function (color, W, H) {
  const key = color + '|' + W + 'x' + H;
  let cv = backdropCache.get(key);
  if (!cv) {
    cv = newCanvas(W, H);
    const g = cv.getContext('2d');
    g.fillStyle = color; g.fillRect(0, 0, cv.width, cv.height);
    if (backdropCache.size > 12) backdropCache.clear();
    backdropCache.set(key, cv);
  }
  return cv;
};

// 화면 배경 타일
PB.makeTile = function (theme) {
  if (theme.ui.tileKnit) {
    const s = 40, h = Math.round(s * 1.15), cv = newCanvas(s * 12, h * 10);
    theme.ui.tile(cv.getContext('2d'), cv.width, cv.height, s / 30, true);
    return { url: cv.toDataURL('image/png'), w: cv.width / 2, h: cv.height / 2 };
  }
  const cv = newCanvas(480, 480);
  theme.ui.tile(cv.getContext('2d'), 480, 480, 0.8, true);
  return { url: cv.toDataURL('image/png'), w: 240, h: 240 };
};

PB.newCanvas = newCanvas;
PB.roundRect = roundRect;
PB.rgba = rgba;
PB.P = P;
PB.rng = rng;
PB.shade = shade;
PB.grain = grain;
PB.heartPath = heartPath;
PB.starPath = starPath;
PB.flower = flower;
PB.petal = petal;
PB.sparkle = sparkle;
PB.bokeh = bokeh;
PB.scatter = scatter;
})();
