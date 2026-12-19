'use strict';
// =====================================================================
//  프레임 디자인 (테마별) · 얼굴 따라다니는 소품 · 눈/꽃잎 효과
//  조사 결과(조사결과_프레임테마.md)를 바탕으로 새로 디자인한 것들이에요.
//  3D 그림: Microsoft Fluent Emoji (MIT) — https://github.com/microsoft/fluentui-emoji
// =====================================================================
(function () {
const PB = window.PB, P = PB.P, TAU = Math.PI * 2;
const newCanvas = PB.newCanvas, rr = PB.roundRect;

// ---------------------------------------------------------------- 3D 그림
const EMOJI_BASE = 'https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets/';
const E = {
  santa: 'Santa claus/Default/3D/santa_claus_3d_default.png', tree: 'Christmas tree/3D/christmas_tree_3d.png',
  snowman: 'Snowman/3D/snowman_3d.png', gift: 'Wrapped gift/3D/wrapped_gift_3d.png', deer: 'Deer/3D/deer_3d.png',
  snowflake: 'Snowflake/3D/snowflake_3d.png', cake: 'Birthday cake/3D/birthday_cake_3d.png', balloon: 'Balloon/3D/balloon_3d.png',
  popper: 'Party popper/3D/party_popper_3d.png', ribbon: 'Ribbon/3D/ribbon_3d.png', crown: 'Crown/3D/crown_3d.png',
  sparkles: 'Sparkles/3D/sparkles_3d.png', cherry: 'Cherry blossom/3D/cherry_blossom_3d.png', blossom: 'Blossom/3D/blossom_3d.png',
  tulip: 'Tulip/3D/tulip_3d.png', watermelon: 'Watermelon/3D/watermelon_3d.png', lemon: 'Lemon/3D/lemon_3d.png',
  sunglasses: 'Sunglasses/3D/sunglasses_3d.png', shell: 'Spiral shell/3D/spiral_shell_3d.png', sun: 'Sun/3D/sun_3d.png',
  heartRibbon: 'Heart with ribbon/3D/heart_with_ribbon_3d.png', twoHearts: 'Two hearts/3D/two_hearts_3d.png',
  loveLetter: 'Love letter/3D/love_letter_3d.png', sparklingHeart: 'Sparkling heart/3D/sparkling_heart_3d.png',
  rose: 'Rose/3D/rose_3d.png', teddy: 'Teddy bear/3D/teddy_bear_3d.png', ewe: 'Ewe/3D/ewe_3d.png',
  envelope: 'Red envelope/3D/red_envelope_3d.png', fireworks: 'Fireworks/3D/fireworks_3d.png', lantern: 'Red paper lantern/3D/red_paper_lantern_3d.png',
  gradCap: 'Graduation cap/3D/graduation_cap_3d.png', bouquet: 'Bouquet/3D/bouquet_3d.png', confetti: 'Confetti ball/3D/confetti_ball_3d.png',
  star: 'Glowing star/3D/glowing_star_3d.png', scroll: 'Scroll/3D/scroll_3d.png', medal: '1st place medal/3D/1st_place_medal_3d.png',
  camera: 'Camera with flash/3D/camera_with_flash_3d.png', clover: 'Four leaf clover/3D/four_leaf_clover_3d.png',
  drink: 'Tropical drink/3D/tropical_drink_3d.png', candle: 'Candle/3D/candle_3d.png', shortcake: 'Shortcake/3D/shortcake_3d.png',
  redHeart: 'Red heart/3D/red_heart_3d.png', chocolate: 'Chocolate bar/3D/chocolate_bar_3d.png', cloud: 'Cloud/3D/cloud_3d.png',
  sunrise: 'Sunrise/3D/sunrise_3d.png', moneyBag: 'Money bag/3D/money_bag_3d.png',
};
const imgs = {};
function loadEmoji(k) {
  if (!imgs[k]) {
    imgs[k] = {};
    imgs[k].p = new Promise((res) => {
      const i = new Image();
      i.crossOrigin = 'anonymous';
      i.onload = () => { imgs[k].img = i; res(i); };
      i.onerror = () => res(null);
      i.src = EMOJI_BASE + E[k].split('/').map(encodeURIComponent).join('/');
    });
  }
  return imgs[k].p;
}
const em = (k) => imgs[k] && imgs[k].img;
function emoji(g, k, cx, cy, size, rot = 0, alpha = 1, shadow = 0) {
  const i = em(k);
  if (!i) return;
  g.save();
  g.translate(cx, cy);
  if (rot) g.rotate(rot);
  g.globalAlpha *= alpha;
  if (shadow) { g.shadowColor = 'rgba(0,0,0,0.25)'; g.shadowBlur = shadow; g.shadowOffsetY = shadow * 0.35; }
  g.drawImage(i, -size / 2, -size / 2, size, size);
  g.restore();
}

// ---------------------------------------------------------------- 글씨
const F = {
  script: '"Pinyon Script", "Gowun Batang", serif',
  pacifico: '"Pacifico", "Jua", cursive',
  serif: '"Playfair Display", "Gowun Batang", serif',
  corm: '"Cormorant Garamond", "Gowun Batang", serif',
  jua: '"Jua", "Gowun Dodum", sans-serif',
  gaegu: '"Gaegu", "Jua", cursive',
  pen: '"Nanum Pen Script", "Gaegu", cursive',
  brush: '"Nanum Brush Script", "Gowun Batang", serif',
  mono: '"Courier Prime", "Courier New", monospace',
  caveat: '"Caveat", "Gaegu", cursive',
  batang: '"Gowun Batang", serif',
};
PB.FONT_LOADS = ['96px "Pinyon Script"', '60px "Pacifico"', '600 60px "Playfair Display"', 'italic 600 60px "Playfair Display"',
  'italic 600 60px "Cormorant Garamond"', '600 40px "Cormorant Garamond"', '40px "Gowun Batang"', '700 40px "Gowun Batang"', '40px "Gowun Dodum"',
  '40px "Jua"', '700 40px "Gaegu"', '40px "Nanum Pen Script"', '40px "Nanum Brush Script"', '700 40px "Courier Prime"', '700 40px "Caveat"'];

// 글씨 쓰기: 폭에 맞춰 줄이기, 자간, 테두리(halo), 그림자
function text(g, str, x, y, size, font, color, o = {}) {
  if (!str) return 0;
  const weight = o.weight || '', track = o.track || 0, maxW = o.maxW || Infinity;
  let fs = size;
  for (let i = 0; i < 14; i++) {
    g.font = `${weight}${fs}px ${font}`;
    if (g.measureText(str).width + str.length * fs * track <= maxW) break;
    fs *= 0.92;
  }
  g.font = `${weight}${fs}px ${font}`;
  g.textBaseline = 'middle';
  const chars = [...str];
  const widths = chars.map((ch) => g.measureText(ch).width + fs * track);
  const total = widths.reduce((a, b) => a + b, 0) - fs * track;
  const align = o.align || 'center';
  let sx = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
  g.save();
  if (o.rot) { g.translate(x, y); g.rotate(o.rot); g.translate(-x, -y); }
  g.textAlign = 'left';
  const draw = (fn) => { let px = sx; chars.forEach((ch, i) => { fn(ch, px); px += widths[i]; }); };
  if (o.shadow) { g.shadowColor = o.shadow; g.shadowBlur = fs * 0.25; g.shadowOffsetY = fs * 0.06; }
  if (o.halo) {
    g.lineJoin = 'round'; g.strokeStyle = o.halo; g.lineWidth = fs * (o.haloW || 0.16);
    draw((ch, px) => g.strokeText(ch, px, y));
    g.shadowColor = 'transparent';
  }
  g.fillStyle = color;
  draw((ch, px) => g.fillText(ch, px, y));
  g.restore();
  return fs;
}
function gradFill(g, x0, y0, x1, y1, stops) {
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  stops.forEach(([o, c]) => gr.addColorStop(o, c));
  return gr;
}
function vgrad(g, W, H, stops) { g.fillStyle = gradFill(g, 0, 0, 0, H, stops); g.fillRect(0, 0, W, H); }
const GOLD = (g, y0, y1) => gradFill(g, 0, y0, 0, y1, [[0, '#fff1c1'], [0.45, '#e2b84e'], [0.55, '#c99a2e'], [1, '#f6de94']]);
const SILVER = (g, y0, y1) => gradFill(g, 0, y0, 0, y1, [[0, '#ffffff'], [0.45, '#c9cdd6'], [0.55, '#8d939f'], [1, '#eef0f4']]);

// 기본 글씨 영역: 문구 + 날짜
function titleDate(c, o) {
  const { g, area, u } = c;
  const title = o.title !== undefined ? o.title : c.title, date = c.date;
  const ts = Math.min(area.h * (o.tScale || 0.4), (o.tMax || 118) * u) * (o.fontScale || 1);
  const ds = Math.max(32 * u, Math.min(area.h * 0.17, 52 * u));
  const gap = title && date ? ts * 0.28 : 0;
  const blockH = (title ? ts * 1.1 : 0) + gap + (date ? ds : 0);
  let y = area.y + (area.h - blockH) / 2 + (o.dy || 0) * u;
  if (title) {
    text(g, title, area.x + area.w / 2, y + ts * 0.55, ts, o.font || F.script, o.color, { weight: o.weight, track: o.track, halo: o.halo, maxW: area.w - 120 * u, shadow: o.shadow });
    y += ts * 1.1 + gap;
  }
  if (date) text(g, date, area.x + area.w / 2, y + ds / 2, ds, o.dateFont || F.serif, o.dateColor || o.color, { weight: '600 ', track: 0.1, halo: o.halo, maxW: area.w - 160 * u });
}

// ---------------------------------------------------------------- 배경 도우미
function noiseDots(g, W, H, u, color, n, seed, rMin = 2, rMax = 5) {
  const R = PB.rng(seed);
  g.fillStyle = color;
  for (let i = 0; i < n; i++) { g.beginPath(); g.arc(R() * W, R() * H, (rMin + R() * (rMax - rMin)) * u, 0, TAU); g.fill(); }
}
function plaid(g, W, H, u, base, bands) {
  g.fillStyle = base; g.fillRect(0, 0, W, H);
  for (const [color, w, period, off] of bands) {
    g.fillStyle = color;
    for (let x = off * u; x < W; x += period * u) g.fillRect(x, 0, w * u, H);
    for (let y = off * u; y < H; y += period * u) g.fillRect(0, y, W, w * u);
  }
  PB.grain(g, W, H, 0.5);
}
function wobblyRect(g, x, y, w, h, u, color, lw, seed) {
  const R = PB.rng(seed), j = () => (R() - 0.5) * 6 * u;
  g.strokeStyle = color; g.lineWidth = lw * u; g.lineJoin = 'round'; g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x + j(), y + j());
  g.quadraticCurveTo(x + w / 2 + j(), y + j(), x + w + j(), y + j());
  g.quadraticCurveTo(x + w + j(), y + h / 2 + j(), x + w + j(), y + h + j());
  g.quadraticCurveTo(x + w / 2 + j(), y + h + j(), x + j(), y + h + j());
  g.closePath(); g.stroke();
}
function tape(g, cx, cy, w, h, rot, color) {
  g.save(); g.translate(cx, cy); g.rotate(rot);
  g.fillStyle = color;
  g.beginPath();
  const zig = h / 5;
  g.moveTo(-w / 2, -h / 2);
  g.lineTo(w / 2, -h / 2);
  for (let k = 0; k <= 5; k++) g.lineTo(w / 2 + (k % 2 ? zig * 0.6 : 0), -h / 2 + k * zig);
  g.lineTo(-w / 2, h / 2);
  for (let k = 5; k >= 0; k--) g.lineTo(-w / 2 - (k % 2 ? zig * 0.6 : 0), -h / 2 + k * zig);
  g.closePath(); g.fill();
  g.restore();
}
function bubble(g, x, y, w, h, u, fill, stroke, tail) {
  g.save();
  g.shadowColor = 'rgba(0,0,0,0.18)'; g.shadowBlur = 10 * u; g.shadowOffsetY = 3 * u;
  g.fillStyle = fill; rr(g, x, y, w, h, Math.min(h / 2, 26 * u)); g.fill();
  g.shadowColor = 'transparent';
  if (tail) {
    g.beginPath(); g.moveTo(tail[0], tail[1]); g.lineTo(tail[2], tail[3]); g.lineTo(tail[4], tail[5]); g.closePath(); g.fill();
  }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = 3 * u; rr(g, x, y, w, h, Math.min(h / 2, 26 * u)); g.stroke(); }
  g.restore();
}
function waxSeal(g, cx, cy, r, color) {
  g.save();
  const gr = g.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r);
  gr.addColorStop(0, PB.shade(color, 0.25)); gr.addColorStop(1, PB.shade(color, -0.25));
  g.fillStyle = gr;
  g.beginPath();
  for (let k = 0; k <= 24; k++) { const a = (k / 24) * TAU, rr2 = r * (1 + (k % 2 ? 0.06 : -0.02)); g.lineTo(cx + Math.cos(a) * rr2, cy + Math.sin(a) * rr2); }
  g.fill();
  g.fillStyle = PB.shade(color, -0.35);
  PB.heartPath(g, cx, cy + r * 0.05, r * 0.95); g.fill();
  g.restore();
}
function sevenSegDate(g, str, x, y, size) {
  g.save();
  g.font = `700 ${size}px ${F.mono}`;
  g.textAlign = 'right'; g.textBaseline = 'alphabetic';
  g.shadowColor = 'rgba(255,120,20,0.9)'; g.shadowBlur = size * 0.45;
  g.fillStyle = '#ffae3a';
  g.fillText(str, x, y);
  g.shadowBlur = size * 0.12; g.fillStyle = '#ffd27a';
  g.fillText(str, x, y);
  g.restore();
}
function shortDate(d) { // 2026.12.19 → '26 12 19
  const m = (d || '').match(/(\d{2,4})\D+(\d{1,2})\D+(\d{1,2})/);
  if (!m) return d || '';
  return `'${m[1].slice(-2)} ${m[2].padStart(2, '0')} ${m[3].padStart(2, '0')}`;
}
function parseYM(d) {
  const m = (d || '').match(/(\d{4})\D+(\d{1,2})(?:\D+(\d{1,2}))?/);
  const now = new Date();
  return m ? { y: +m[1], m: +m[2], d: m[3] ? +m[3] : 0 } : { y: now.getFullYear(), m: now.getMonth() + 1, d: now.getDate() };
}
const yearOf = (d) => parseYM(d).y;
const nextYear = (d) => { const p = parseYM(d); return p.m >= 11 ? p.y + 1 : p.y; };

// ---------------------------------------------------------------- 사진 칸 안 사람 위치
// c.faceBoxes[i] = 그 칸 사진 속 얼굴들 [{cx, cy, w, top}] (칸 안 픽셀)
function topFace(c, i) {
  const fs = c.faceBoxes[i] || [];
  return fs.slice().sort((a, b) => b.w - a.w)[0] || null;
}

// =====================================================================
//  테마별 프레임
//  bg(c) 배경 · under(c,s) 칸 받침 · over(c,s) 사진 위 · text(c) 글씨 · fg(c) 맨 위 장식
//  geom: side/top/gap/bottom(아래 영역 비율)/pad/padB(칸 테두리) — 단위는 가로 1200 기준
// =====================================================================
const FR = {};

// ---------------------------------------------------------------- 🎄 크리스마스
// 인스타에서 반응 좋았던 구성을 기준으로 다시 만듦:
//  하트 키링(포토이즘) · 니트/체크 폴라로이드(포토시그니처) · 12월 달력 · Merry Winter 미니멀
//  · 산타 모자/루돌프(라이브 필터) · 오늘의 산타(랜덤)
// 원칙: 사람 뒤는 밝은 색, 장식은 테두리에만, 글씨는 작고 세련되게, 소품은 그 프레임에만
const XM = { red: '#a3202b', deep: '#6b141c', green: '#1f4a35', cream: '#f6f0e6', gold: '#c9a45a', ink: '#3a2a24' };
function satinBow(g, cx, cy, s, color = '#b3141f') {
  const lite = PB.shade(color, 0.35), dark = PB.shade(color, -0.35);
  const loop = (dir) => {
    const gr = g.createLinearGradient(cx, cy - s * 0.3, cx + dir * s * 0.6, cy + s * 0.3);
    gr.addColorStop(0, dark); gr.addColorStop(0.45, lite); gr.addColorStop(1, color);
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(cx, cy);
    g.bezierCurveTo(cx + dir * s * 0.25, cy - s * 0.55, cx + dir * s * 0.75, cy - s * 0.45, cx + dir * s * 0.62, cy - s * 0.02);
    g.bezierCurveTo(cx + dir * s * 0.55, cy + s * 0.28, cx + dir * s * 0.2, cy + s * 0.18, cx, cy);
    g.fill();
    g.strokeStyle = 'rgba(60,0,5,0.25)'; g.lineWidth = s * 0.015;
    g.beginPath(); g.moveTo(cx + dir * s * 0.08, cy - s * 0.04); g.quadraticCurveTo(cx + dir * s * 0.4, cy - s * 0.3, cx + dir * s * 0.55, cy - s * 0.08); g.stroke();
  };
  const tail = (dir) => {
    const gr = g.createLinearGradient(cx, cy, cx + dir * s * 0.4, cy + s * 0.8);
    gr.addColorStop(0, dark); gr.addColorStop(0.5, color); gr.addColorStop(1, lite);
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(cx - dir * s * 0.04, cy + s * 0.05);
    g.quadraticCurveTo(cx + dir * s * 0.2, cy + s * 0.45, cx + dir * s * 0.32, cy + s * 0.85);
    g.lineTo(cx + dir * s * 0.44, cy + s * 0.72);
    g.lineTo(cx + dir * s * 0.5, cy + s * 0.88);
    g.quadraticCurveTo(cx + dir * s * 0.3, cy + s * 0.4, cx + dir * s * 0.1, cy + s * 0.02);
    g.closePath(); g.fill();
  };
  g.save();
  g.shadowColor = 'rgba(40,0,5,0.35)'; g.shadowBlur = s * 0.12; g.shadowOffsetY = s * 0.05;
  tail(-1); tail(1); loop(-1); loop(1);
  const kg = g.createRadialGradient(cx - s * 0.03, cy - s * 0.03, s * 0.01, cx, cy, s * 0.14);
  kg.addColorStop(0, lite); kg.addColorStop(1, dark);
  g.fillStyle = kg; g.beginPath(); g.ellipse(cx, cy, s * 0.12, s * 0.13, 0, 0, TAU); g.fill();
  g.restore();
}
function lineSnowflake(g, cx, cy, r, color, lw) {
  g.save(); g.translate(cx, cy); g.strokeStyle = color; g.lineWidth = lw; g.lineCap = 'round';
  for (let k = 0; k < 6; k++) {
    g.rotate(Math.PI / 3);
    g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -r);
    g.moveTo(0, -r * 0.5); g.lineTo(-r * 0.22, -r * 0.72); g.moveTo(0, -r * 0.5); g.lineTo(r * 0.22, -r * 0.72);
    g.moveTo(0, -r * 0.25); g.lineTo(-r * 0.14, -r * 0.38); g.moveTo(0, -r * 0.25); g.lineTo(r * 0.14, -r * 0.38);
    g.stroke();
  }
  g.restore();
}
function holly(g, cx, cy, s, rot = 0) {
  g.save(); g.translate(cx, cy); g.rotate(rot);
  const leaf = (a) => {
    g.save(); g.rotate(a);
    const gr = g.createLinearGradient(0, 0, s, 0); gr.addColorStop(0, '#1d4d33'); gr.addColorStop(1, '#2f7148');
    g.fillStyle = gr; g.beginPath(); g.moveTo(0, 0);
    const pts = 4;
    for (let k = 1; k <= pts; k++) { const x = (k / pts) * s; g.quadraticCurveTo(x - s / pts / 2, -s * 0.12, x, -s * (k === pts ? 0 : 0.2)); }
    for (let k = pts - 1; k >= 0; k--) { const x = (k / pts) * s; g.quadraticCurveTo(x + s / pts / 2, s * 0.12, x, k === 0 ? 0 : s * 0.2); }
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.25)'; g.lineWidth = s * 0.025; g.beginPath(); g.moveTo(s * 0.05, 0); g.lineTo(s * 0.9, 0); g.stroke();
    g.restore();
  };
  leaf(-0.5); leaf(-2.6);
  for (const [x, y] of [[0, -s * 0.08], [s * 0.12, s * 0.05], [-s * 0.12, s * 0.06]]) {
    const bg = g.createRadialGradient(x - s * 0.03, y - s * 0.03, s * 0.01, x, y, s * 0.1);
    bg.addColorStop(0, '#ff6b6b'); bg.addColorStop(1, '#a3121a');
    g.fillStyle = bg; g.beginPath(); g.arc(x, y, s * 0.09, 0, TAU); g.fill();
  }
  g.restore();
}
function velvet(g, W, H, top, bottom) {
  vgrad(g, W, H, [[0, top], [1, bottom]]);
  const v = g.createRadialGradient(W / 2, H * 0.4, Math.min(W, H) * 0.1, W / 2, H / 2, Math.max(W, H) * 0.75);
  v.addColorStop(0, 'rgba(255,255,255,0.07)'); v.addColorStop(1, 'rgba(0,0,0,0.3)');
  g.fillStyle = v; g.fillRect(0, 0, W, H);
  PB.grain(g, W, H, 0.9);
}
// 하트 키링: 칸 안에 하트 모양 펜던트 + 체인
function heartBox(s) {
  const top = s.h * 0.16, hw = s.w, hh = s.h - top;
  const S = Math.min(hw / 0.94, hh / 0.86) * 0.94;
  return { cx: s.x + s.w / 2, cy: s.y + top + hh / 2 - S * 0.08, S };
}
const SILVER_GRAD = (g, x0, y0, x1, y1) => gradFill(g, x0, y0, x1, y1, [[0, '#f4f6fa'], [0.25, '#b9bec8'], [0.5, '#ffffff'], [0.75, '#8f96a3'], [1, '#e9ecf2']]);
function chain(g, x, y0, y1, u) {
  const link = 13 * u;
  for (let y = y0, k = 0; y > y1; y -= link * 0.82, k++) {
    g.save(); g.translate(x, y);
    g.strokeStyle = SILVER_GRAD(g, -link, -link, link, link); g.lineWidth = 3.2 * u;
    g.beginPath();
    if (k % 2) g.ellipse(0, 0, 2.2 * u, link * 0.55, 0, 0, TAU); else g.ellipse(0, 0, link * 0.32, link * 0.55, 0, 0, TAU);
    g.stroke(); g.restore();
  }
}
FR.christmas = [
  {
    id: 'locket', name: '하트 키링', photoBg: '#f3efe9',
    geom: { bottom: 0.15, gap: 30 },
    bg(c) {
      const { g, W, H, u } = c;
      velvet(g, W, H, '#244f3c', '#122e22');
      noiseDots(g, W, H, u, 'rgba(230,200,130,0.5)', 60, 5, 0.8, 2);
    },
    clip(c, s) { const h = heartBox(s); PB.heartPath(c.g, h.cx, h.cy, h.S); },
    // 하트 안에서 얼굴이 가운데 오도록 사진을 키우고 옮김
    place(c, s, img) {
      const { g } = c, h = heartBox(s), f = topFace(c, s.i);
      g.fillStyle = c.photoBg || '#f3efe9'; g.fillRect(s.x, s.y, s.w, s.h);
      if (!f) { const k = (h.S * 1.0) / s.w; g.drawImage(img, h.cx - (s.w * k) / 2, h.cy - (s.h * k) / 2, s.w * k, s.h * k); return; }
      const k = Math.max((h.S * 0.94) / s.w, (h.S * 0.4) / f.w);
      const x0 = h.cx - f.cx * k, y0 = h.cy + h.S * 0.02 - (f.top + f.w * 0.55) * k;
      g.drawImage(img, x0, y0, s.w * k, s.h * k);
    },
    under(c, s) {
      const { g, u } = c, h = heartBox(s);
      chain(g, h.cx, h.cy - h.S * 0.16 - 16 * u, s.y - 6 * u, u);
      g.save();
      g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 22 * u; g.shadowOffsetY = 10 * u;
      PB.heartPath(g, h.cx, h.cy, h.S * 1.1); g.fillStyle = SILVER_GRAD(g, h.cx - h.S / 2, h.cy - h.S / 2, h.cx + h.S / 2, h.cy + h.S / 2); g.fill();
      g.restore();
      // 고리
      g.strokeStyle = SILVER_GRAD(g, h.cx - 20 * u, 0, h.cx + 20 * u, 0); g.lineWidth = 5 * u;
      g.beginPath(); g.arc(h.cx, h.cy - h.S * 0.16 - 8 * u, 10 * u, 0, TAU); g.stroke();
    },
    over(c, s) {
      const { g, u } = c, h = heartBox(s);
      g.save(); PB.heartPath(g, h.cx, h.cy, h.S); g.clip();
      const gl = g.createLinearGradient(h.cx - h.S * 0.5, h.cy - h.S * 0.4, h.cx + h.S * 0.1, h.cy + h.S * 0.2);
      gl.addColorStop(0, 'rgba(255,255,255,0.45)'); gl.addColorStop(0.35, 'rgba(255,255,255,0.08)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gl; g.fillRect(h.cx - h.S, h.cy - h.S, h.S * 2, h.S * 2);
      g.restore();
      g.strokeStyle = 'rgba(60,66,80,0.55)'; g.lineWidth = 2 * u; PB.heartPath(g, h.cx, h.cy, h.S); g.stroke();
    },
    text(c) { titleDate(c, { font: F.script, color: '#f3e7cf', fontScale: 1.05, dateColor: '#d9c08a' }); },
  },
  {
    id: 'knitpola', name: '니트 폴라로이드', photoBg: '#f5f1ec',
    geom: { pad: 16, padB: 64, gap: 38, side: 80, bottom: 0.13 },
    tilt: [-0.022, 0.018, 0.015, -0.02],
    bg(c) { P.knit('nordic')(c.g, c.W, c.H, c.u, false); },
    under(c, s) { const { g, u } = c; g.save(); g.shadowColor = 'rgba(30,5,5,0.5)'; g.shadowBlur = 20 * u; g.shadowOffsetY = 8 * u; g.fillStyle = '#fbf8f2'; g.fillRect(s.cx, s.cy, s.cw, s.ch); g.restore(); },
    over(c, s) {
      const { g, u } = c;
      tape(g, s.cx + s.cw / 2, s.cy + 2 * u, 120 * u, 34 * u, s.i % 2 ? 0.05 : -0.06, s.i % 2 ? 'rgba(47,113,72,0.75)' : 'rgba(196,40,50,0.75)');
      const caps = ['Merry Christmas', c.date, 'with love', 'cozy winter'];
      const bh = s.cy + s.ch - (s.y + s.h);
      text(g, caps[s.i % caps.length], s.cx + s.cw / 2, s.y + s.h + bh / 2, Math.min(38 * u, bh * 0.6), F.caveat, '#3a2f2a', { weight: '700 ', maxW: s.cw - 40 * u });
    },
    text(c) {
      const { g, area, u } = c, h = Math.min(area.h * 0.7, 190 * u), w = area.w - 260 * u, x = area.x + (area.w - w) / 2, y = area.y + (area.h - h) / 2;
      g.save(); g.shadowColor = 'rgba(30,5,5,0.4)'; g.shadowBlur = 14 * u; g.fillStyle = '#f8f2e6'; rr(g, x, y, w, h, 14 * u); g.fill(); g.restore();
      titleDate({ ...c, area: { x, y, w, h } }, { font: F.script, color: XM.red, tScale: 0.48, dateColor: XM.green });
    },
  },
  {
    id: 'tartan', name: '빈티지 체크', photoBg: '#f4ede2',
    geom: { top: 150, bottom: 0.14, gap: 30 },
    bg(c) { plaid(c.g, c.W, c.H, c.u, '#a51e2a', [['rgba(15,55,38,0.6)', 52, 160, 0], ['rgba(12,30,60,0.45)', 14, 160, 70], ['rgba(255,214,120,0.45)', 3, 160, 104], ['rgba(255,255,255,0.35)', 2, 80, 40], ['rgba(0,0,0,0.18)', 24, 80, 52]]); },
    under(c, s) { const { g, u } = c; g.save(); g.shadowColor = 'rgba(0,0,0,0.4)'; g.shadowBlur = 16 * u; g.shadowOffsetY = 6 * u; g.fillStyle = '#f7f0e4'; g.fillRect(s.x - 12 * u, s.y - 12 * u, s.w + 24 * u, s.h + 24 * u); g.restore(); },
    fg(c) { satinBow(c.g, c.W / 2, 86 * c.u, 150 * c.u, '#b3141f'); },
    text(c) {
      const { g, area, u } = c, h = Math.min(area.h * 0.72, 200 * u), w = area.w - 300 * u, x = area.x + (area.w - w) / 2, y = area.y + (area.h - h) / 2;
      g.save(); g.shadowColor = 'rgba(0,0,0,0.35)'; g.shadowBlur = 12 * u; g.fillStyle = '#f7f0e4'; g.fillRect(x, y, w, h); g.restore();
      g.strokeStyle = XM.gold; g.lineWidth = 2 * u; g.strokeRect(x + 10 * u, y + 10 * u, w - 20 * u, h - 20 * u);
      titleDate({ ...c, area: { x, y, w, h } }, { font: F.script, color: XM.red, tScale: 0.5, dateColor: XM.green });
    },
  },
  {
    id: 'calendar', name: '12월 달력', photoBg: '#f6f1e8',
    geom: { bottom: 0.32, side: 100, top: 100, gap: 22 },
    bg(c) {
      const { g, W, H, u } = c;
      velvet(g, W, H, '#7a1a24', '#4d0f16');
      g.save(); g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 30 * u; g.shadowOffsetY = 12 * u;
      g.fillStyle = '#f8f3ea'; g.fillRect(60 * u, 60 * u, W - 120 * u, H - 120 * u); g.restore();
      PB.grain(g, W, H, 0.25);
      for (let x = 100 * u; x < W - 90 * u; x += 52 * u) { g.fillStyle = '#4d0f16'; g.beginPath(); g.arc(x, 60 * u, 7 * u, 0, TAU); g.fill(); }
    },
    text(c) {
      const { g, area, u } = c, p = parseYM(c.date), ym = { y: p.y, m: p.m || 12 };
      const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
      const x0 = 120 * u, w = c.W - 240 * u, top = area.y + 10 * u, hs = Math.min(area.h * 0.17, 110 * u);
      text(g, months[ym.m - 1], x0, top + hs * 0.7, hs, F.script, XM.red, { align: 'left' });
      text(g, String(ym.y), x0 + w, top + hs * 0.55, hs * 0.38, F.serif, XM.green, { weight: '600 ', align: 'right', track: 0.25 });
      if (c.title) text(g, c.title, x0 + w, top + hs * 1.0, hs * 0.26, F.corm, '#7a5a4a', { weight: 'italic 600 ', align: 'right', maxW: w * 0.5 });
      const gy = top + hs * 1.35, gh = area.h - (gy - area.y) - 80 * u;
      const days = new Date(ym.y, ym.m, 0).getDate(), first = new Date(ym.y, ym.m - 1, 1).getDay();
      const rows = Math.ceil((first + days) / 7) + 1, cw = w / 7, ch = gh / rows, fs = Math.min(ch * 0.5, cw * 0.32);
      ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'].forEach((d, k) => text(g, d, x0 + cw * (k + 0.5), gy + ch * 0.5, fs * 0.62, F.serif, k === 0 ? XM.red : '#7a6a5a', { weight: '600 ', track: 0.12 }));
      g.strokeStyle = 'rgba(120,80,60,0.3)'; g.lineWidth = 1.5 * u; g.beginPath(); g.moveTo(x0, gy + ch); g.lineTo(x0 + w, gy + ch); g.stroke();
      const mark = p.d || 25;
      for (let d = 1; d <= days; d++) {
        const k = first + d - 1, col = k % 7, row = Math.floor(k / 7) + 1, cx = x0 + cw * (col + 0.5), cy = gy + ch * (row + 0.5);
        if (d === mark) { g.fillStyle = XM.red; g.beginPath(); g.arc(cx, cy, fs * 0.82, 0, TAU); g.fill(); }
        text(g, String(d), cx, cy, fs, F.serif, d === mark ? '#fff' : col === 0 ? XM.red : XM.ink, { weight: '600 ' });
      }
      holly(g, x0 + w - 40 * u, area.y + area.h - 70 * u, 70 * u, 0.2);
    },
  },
  {
    id: 'winter', name: 'Merry Winter', photoBg: '#f0f0ee', particles: 'snow', titleDefault: 'Merry Winter',
    geom: { bottom: 0.14 },
    bg(c) {
      const { g, W, H, u } = c;
      vgrad(g, W, H, [[0, '#e7e8ea'], [1, '#d9dbdf']]); PB.grain(g, W, H, 0.3);
      const R = PB.rng(77);
      for (let k = 0; k < 16; k++) lineSnowflake(g, R() * W, R() * H, (14 + R() * 26) * u, 'rgba(255,255,255,0.9)', 2.2 * u);
    },
    radius: 4,
    text(c) {
      const { g, area, u } = c;
      text(g, c.title, area.x + area.w / 2, area.y + area.h * 0.42, Math.min(area.h * 0.3, 78 * u), F.corm, '#3c4048', { weight: 'italic 600 ', maxW: area.w - 200 * u });
      text(g, c.date, area.x + area.w / 2, area.y + area.h * 0.72, Math.min(area.h * 0.12, 30 * u), F.serif, '#7a7f88', { weight: '600 ', track: 0.3 });
      lineSnowflake(g, area.x + area.w / 2 - 260 * u, area.y + area.h * 0.42, 22 * u, '#9aa1ad', 2 * u);
      lineSnowflake(g, area.x + area.w / 2 + 260 * u, area.y + area.h * 0.42, 22 * u, '#9aa1ad', 2 * u);
    },
  },
];

// =====================================================================
//  공통 그림 (이모지 대신 직접 그림)
// =====================================================================
function cherryPair(g, x, y, s, rot = 0) {
  g.save(); g.translate(x, y); g.rotate(rot);
  g.strokeStyle = '#3f6b2e'; g.lineWidth = s * 0.06; g.lineCap = 'round';
  g.beginPath(); g.moveTo(-s * 0.28, s * 0.35); g.quadraticCurveTo(-s * 0.1, -s * 0.2, s * 0.1, -s * 0.55); g.stroke();
  g.beginPath(); g.moveTo(s * 0.3, s * 0.3); g.quadraticCurveTo(s * 0.25, -s * 0.15, s * 0.1, -s * 0.55); g.stroke();
  g.fillStyle = '#4f8a3a'; g.beginPath(); g.ellipse(s * 0.26, -s * 0.55, s * 0.2, s * 0.08, -0.4, 0, TAU); g.fill();
  for (const [cx, cy] of [[-s * 0.3, s * 0.48], [s * 0.32, s * 0.44]]) {
    const gr = g.createRadialGradient(cx - s * 0.08, cy - s * 0.08, s * 0.02, cx, cy, s * 0.24);
    gr.addColorStop(0, '#ff6f6f'); gr.addColorStop(0.6, '#d0121e'); gr.addColorStop(1, '#7d050c');
    g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, s * 0.22, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.7)'; g.beginPath(); g.ellipse(cx - s * 0.08, cy - s * 0.09, s * 0.05, s * 0.03, -0.6, 0, TAU); g.fill();
  }
  g.restore();
}
function daisy(g, x, y, r, rot = 0, center = '#f6c31c') {
  g.save(); g.translate(x, y); g.rotate(rot);
  g.shadowColor = 'rgba(0,0,0,0.12)'; g.shadowBlur = r * 0.2; g.shadowOffsetY = r * 0.06;
  for (let k = 0; k < 14; k++) {
    g.rotate(TAU / 14);
    const gr = g.createLinearGradient(0, 0, 0, -r); gr.addColorStop(0, '#eef0ea'); gr.addColorStop(1, '#ffffff');
    g.fillStyle = gr; g.beginPath(); g.ellipse(0, -r * 0.55, r * 0.14, r * 0.45, 0, 0, TAU); g.fill();
  }
  g.shadowColor = 'transparent';
  const cg = g.createRadialGradient(-r * 0.06, -r * 0.06, r * 0.02, 0, 0, r * 0.28);
  cg.addColorStop(0, '#ffe47a'); cg.addColorStop(1, center === '#f6c31c' ? '#e0a300' : center);
  g.fillStyle = cg; g.beginPath(); g.arc(0, 0, r * 0.26, 0, TAU); g.fill();
  g.restore();
}
function blossom(g, x, y, r, rot = 0, col = '#f7b6c8') {
  g.save(); g.translate(x, y); g.rotate(rot);
  for (let k = 0; k < 5; k++) {
    g.rotate(TAU / 5);
    const gr = g.createRadialGradient(0, -r * 0.2, r * 0.05, 0, -r * 0.5, r * 0.6);
    gr.addColorStop(0, '#fff3f6'); gr.addColorStop(1, col);
    g.fillStyle = gr;
    g.beginPath(); g.moveTo(0, 0);
    g.bezierCurveTo(-r * 0.45, -r * 0.3, -r * 0.35, -r * 0.95, -r * 0.08, -r * 0.88);
    g.lineTo(0, -r * 0.78); g.lineTo(r * 0.08, -r * 0.88);
    g.bezierCurveTo(r * 0.35, -r * 0.95, r * 0.45, -r * 0.3, 0, 0);
    g.fill();
  }
  g.fillStyle = '#e46a8c'; for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU; g.beginPath(); g.arc(Math.cos(a) * r * 0.18, Math.sin(a) * r * 0.18, r * 0.05, 0, TAU); g.fill(); }
  g.restore();
}
function branch(g, pts, w, R, flowerR, u) {
  g.strokeStyle = '#6a4a3f'; g.lineCap = 'round'; g.lineWidth = w;
  g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); g.quadraticCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1]); g.stroke();
  for (let k = 0; k < 7; k++) {
    const t = 0.3 + k * 0.1, m = 1 - t;
    const x = m * m * pts[0][0] + 2 * m * t * pts[1][0] + t * t * pts[2][0], y = m * m * pts[0][1] + 2 * m * t * pts[1][1] + t * t * pts[2][1];
    blossom(g, x + (R() - 0.5) * flowerR, y + (R() - 0.5) * flowerR, flowerR * (0.7 + R() * 0.5), R() * TAU, ['#f7b6c8', '#f9c8d6', '#f4a3bb'][k % 3]);
  }
}
function softCloud(g, x, y, w, alpha = 0.95) {
  g.save(); g.fillStyle = `rgba(255,255,255,${alpha})`;
  g.shadowColor = 'rgba(80,140,190,0.25)'; g.shadowBlur = w * 0.08; g.shadowOffsetY = w * 0.03;
  g.beginPath();
  g.arc(x, y, w * 0.22, 0, TAU); g.arc(x + w * 0.22, y - w * 0.1, w * 0.26, 0, TAU); g.arc(x + w * 0.48, y, w * 0.2, 0, TAU);
  g.rect(x - w * 0.02, y, w * 0.5, w * 0.2);
  g.fill(); g.restore();
}
function lemonSlice(g, x, y, r, rot = 0) {
  g.save(); g.translate(x, y); g.rotate(rot);
  g.fillStyle = '#f6c829'; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill();
  g.fillStyle = '#fff6c9'; g.beginPath(); g.arc(0, 0, r * 0.88, 0, TAU); g.fill();
  for (let k = 0; k < 9; k++) {
    const a0 = (k / 9) * TAU + 0.06, a1 = ((k + 1) / 9) * TAU - 0.06;
    g.fillStyle = '#ffe254'; g.beginPath(); g.moveTo(Math.cos((a0 + a1) / 2) * r * 0.12, Math.sin((a0 + a1) / 2) * r * 0.12); g.arc(0, 0, r * 0.8, a0, a1); g.closePath(); g.fill();
  }
  g.restore();
}
function melonSlice(g, x, y, r, rot = 0) {
  g.save(); g.translate(x, y); g.rotate(rot);
  g.fillStyle = '#2f7d43'; g.beginPath(); g.arc(0, 0, r, 0, Math.PI); g.fill();
  g.fillStyle = '#d8f2c4'; g.beginPath(); g.arc(0, 0, r * 0.9, 0, Math.PI); g.fill();
  g.fillStyle = '#ff5e6c'; g.beginPath(); g.arc(0, 0, r * 0.82, 0, Math.PI); g.fill();
  g.fillStyle = '#2b1d1d';
  for (const [a, d] of [[0.6, 0.45], [1.2, 0.55], [1.9, 0.45], [2.5, 0.55], [1.55, 0.3]]) { g.save(); g.translate(Math.cos(a) * r * d, Math.sin(a) * r * d); g.rotate(a); g.beginPath(); g.ellipse(0, 0, r * 0.05, r * 0.09, 0, 0, TAU); g.fill(); g.restore(); }
  g.restore();
}
function glossyHeart(g, x, y, s, color, rot = 0) {
  g.save(); g.translate(x, y); g.rotate(rot);
  g.shadowColor = 'rgba(120,0,30,0.3)'; g.shadowBlur = s * 0.15; g.shadowOffsetY = s * 0.06;
  const gr = g.createRadialGradient(-s * 0.15, -s * 0.15, s * 0.05, 0, 0, s * 0.6);
  gr.addColorStop(0, PB.shade(color, 0.45)); gr.addColorStop(0.6, color); gr.addColorStop(1, PB.shade(color, -0.3));
  g.fillStyle = gr; PB.heartPath(g, 0, 0, s); g.fill();
  g.shadowColor = 'transparent';
  g.fillStyle = 'rgba(255,255,255,0.6)'; g.beginPath(); g.ellipse(-s * 0.2, -s * 0.12, s * 0.09, s * 0.05, -0.7, 0, TAU); g.fill();
  g.restore();
}
function sheep(g, x, y, s) {
  g.save(); g.translate(x, y);
  g.fillStyle = '#ffffff'; g.shadowColor = 'rgba(0,0,0,0.15)'; g.shadowBlur = s * 0.08;
  const R = PB.rng(3);
  for (let k = 0; k < 11; k++) { const a = (k / 11) * TAU; g.beginPath(); g.arc(Math.cos(a) * s * 0.32, Math.sin(a) * s * 0.22, s * (0.16 + R() * 0.04), 0, TAU); g.fill(); }
  g.beginPath(); g.ellipse(0, 0, s * 0.36, s * 0.26, 0, 0, TAU); g.fill();
  g.shadowColor = 'transparent';
  g.fillStyle = '#3b2f2a';
  g.fillRect(-s * 0.2, s * 0.2, s * 0.06, s * 0.2); g.fillRect(s * 0.14, s * 0.2, s * 0.06, s * 0.2);
  g.beginPath(); g.ellipse(-s * 0.4, -s * 0.05, s * 0.13, s * 0.16, -0.3, 0, TAU); g.fill();
  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(-s * 0.44, -s * 0.08, s * 0.025, 0, TAU); g.fill();
  g.fillStyle = '#c9343a'; g.beginPath(); g.arc(-s * 0.36, -s * 0.21, s * 0.05, 0, TAU); g.fill();
  g.restore();
}
function mortarboard(g, x, y, s, color = '#1d2440', tassel = '#d9b866') {
  g.save(); g.translate(x, y);
  g.fillStyle = color;
  g.beginPath(); g.moveTo(0, -s * 0.3); g.lineTo(s * 0.55, -s * 0.08); g.lineTo(0, s * 0.14); g.lineTo(-s * 0.55, -s * 0.08); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(-s * 0.3, s * 0.02); g.lineTo(-s * 0.3, s * 0.26); g.quadraticCurveTo(0, s * 0.38, s * 0.3, s * 0.26); g.lineTo(s * 0.3, s * 0.02); g.lineTo(0, s * 0.14); g.closePath(); g.fill();
  g.strokeStyle = tassel; g.lineWidth = s * 0.03; g.beginPath(); g.moveTo(0, -s * 0.08); g.quadraticCurveTo(s * 0.35, -s * 0.02, s * 0.42, s * 0.25); g.stroke();
  g.fillStyle = tassel; g.fillRect(s * 0.39, s * 0.22, s * 0.07, s * 0.16);
  g.restore();
}
function lineDoodles(g, W, H, u, color, seed) {
  // 손그림 선: 꽃·하트·별·리본
  const R = PB.rng(seed);
  g.strokeStyle = color; g.lineWidth = 2.6 * u; g.lineCap = 'round'; g.lineJoin = 'round';
  const spots = [[0.08, 0.06], [0.92, 0.08], [0.06, 0.94], [0.94, 0.92]];
  spots.forEach(([fx, fy], k) => {
    const x = fx * W, y = fy * H, s = 46 * u;
    if (k % 2 === 0) { // 꽃
      for (let p = 0; p < 5; p++) { const a = (p / 5) * TAU; g.beginPath(); g.ellipse(x + Math.cos(a) * s * 0.35, y + Math.sin(a) * s * 0.35, s * 0.22, s * 0.32, a + Math.PI / 2, 0, TAU); g.stroke(); }
      g.beginPath(); g.arc(x, y, s * 0.12, 0, TAU); g.stroke();
      g.beginPath(); g.moveTo(x, y + s * 0.6); g.quadraticCurveTo(x + s * 0.2, y + s * 1.2, x - s * 0.1, y + s * 1.6); g.stroke();
    } else { PB.heartPath(g, x, y, s * 1.1); g.stroke(); }
  });
  for (let k = 0; k < 6; k++) { const x = R() * W, y = R() * H; if (x > 0.15 * W && x < 0.85 * W && y > 0.1 * H) continue; PB.starPath(g, x, y, 12 * u, 0, 0.45, 4); g.stroke(); }
}
function scallopBorder(g, W, H, u, inset, r, color) {
  g.fillStyle = color;
  for (let x = inset; x <= W - inset; x += r * 1.8) { g.beginPath(); g.arc(x, inset, r, 0, TAU); g.arc(x, H - inset, r, 0, TAU); g.fill(); }
  for (let y = inset; y <= H - inset; y += r * 1.8) { g.beginPath(); g.arc(inset, y, r, 0, TAU); g.arc(W - inset, y, r, 0, TAU); g.fill(); }
  g.fillRect(inset, inset, W - inset * 2, H - inset * 2);
}
const matUnder = (color, pad = 12, radius = 0, shadow = 0.3) => (c, s) => {
  const { g, u } = c;
  g.save();
  if (shadow) { g.shadowColor = `rgba(0,0,0,${shadow})`; g.shadowBlur = 16 * u; g.shadowOffsetY = 6 * u; }
  g.fillStyle = color;
  if (radius) { rr(g, s.x - pad * u, s.y - pad * u, s.w + pad * 2 * u, s.h + pad * 2 * u, radius * u); g.fill(); }
  else g.fillRect(s.x - pad * u, s.y - pad * u, s.w + pad * 2 * u, s.h + pad * 2 * u);
  g.restore();
};
function label(c, area, fill, border, o) {
  const { g, u } = c, h = Math.min(area.h * 0.72, 200 * u), w = area.w - 280 * u, x = area.x + (area.w - w) / 2, y = area.y + (area.h - h) / 2;
  g.save(); g.shadowColor = 'rgba(0,0,0,0.3)'; g.shadowBlur = 12 * u; g.fillStyle = fill; rr(g, x, y, w, h, (o.radius || 10) * u); g.fill(); g.restore();
  if (border) { g.strokeStyle = border; g.lineWidth = 2 * u; rr(g, x + 10 * u, y + 10 * u, w - 20 * u, h - 20 * u, Math.max(2, (o.radius || 10) - 6) * u); g.stroke(); }
  titleDate({ ...c, area: { x, y, w, h } }, { tScale: 0.5, ...o });
}

// ---------------------------------------------------------------- 🎂 생일
// 참고: 체리 케이크(포토이즘) · 레터링 케이크 · 크레용 손글씨(백업) · 실버 스타리 나이트(인생네컷) · 웜핑크(포토이즘 10월)
FR.birthday = [
  {
    id: 'cherry', name: '체리 케이크', photoBg: '#fbf6f2',
    geom: { bottom: 0.16, top: 130 },
    bg(c) { const { g, W, H } = c; g.fillStyle = '#fffdfb'; g.fillRect(0, 0, W, H); PB.grain(g, W, H, 0.25); },
    under: matUnder('#ffffff', 0, 0, 0.12),
    fg(c) {
      const { g, W, H, u } = c;
      cherryPair(g, 70 * u, 70 * u, 110 * u, -0.3); cherryPair(g, W - 80 * u, 60 * u, 90 * u, 0.4);
      cherryPair(g, W - 90 * u, H - 90 * u, 120 * u, 0.2);
    },
    text(c) { titleDate(c, { title: c.title, font: F.script, color: '#c8121e', fontScale: 1.05, dateColor: '#8a6a5a' }); },
    titleDefault: 'Happy Birthday to you',
  },
  {
    id: 'frosting', name: '레터링 케이크', photoBg: '#fff4f6',
    geom: { bottom: 0.17, side: 80, top: 80 },
    bg(c) {
      const { g, W, H, u } = c;
      g.fillStyle = '#f7c6d1'; g.fillRect(0, 0, W, H);
      scallopBorder(g, W, H, u, 46 * u, 22 * u, '#fff5f2');
      g.strokeStyle = '#f2a9ba'; g.lineWidth = 3 * u; g.setLineDash([2 * u, 12 * u]); g.lineCap = 'round';
      g.strokeRect(62 * u, 62 * u, W - 124 * u, H - 124 * u); g.setLineDash([]);
    },
    radius: 14,
    text(c) {
      titleDate(c, { font: F.pacifico, color: '#e06d8c', fontScale: 0.8, halo: '#ffffff', haloW: 0.18, shadow: 'rgba(200,80,120,0.25)', dateColor: '#c97a8e' });
      cherryPair(c.g, c.area.x + c.area.w - 150 * c.u, c.area.y + c.area.h * 0.45, 80 * c.u, 0.3);
    },
  },
  {
    id: 'crayon', name: '크레용 손글씨', photoBg: '#fffaf2',
    geom: { top: 190, bottom: 0.1 },
    bg(c) { const { g, W, H } = c; g.fillStyle = '#fffdf8'; g.fillRect(0, 0, W, H); PB.grain(g, W, H, 0.5); },
    under(c, s) { wobblyRect(c.g, s.x - 10 * c.u, s.y - 10 * c.u, s.w + 20 * c.u, s.h + 20 * c.u, c.u, ['#ff6b8b', '#4fb3ff', '#ffc93c', '#6fd08c'][s.i % 4], 6, 40 + s.i); },
    fg(c) {
      const { g, W, H, u } = c, word = 'HAPPY BIRTHDAY', cols = ['#ff5a7e', '#ff9f1c', '#f5c400', '#3ec46d', '#2ea3ff', '#8a5cf6'];
      const fs = Math.min(110 * u, (W - 200 * u) / (word.length * 0.62)), R = PB.rng(5);
      g.font = `700 ${fs}px ${F.gaegu}`;
      const tw = [...word].reduce((a, ch) => a + g.measureText(ch).width + fs * 0.04, 0);
      let x = (W - tw) / 2;
      [...word].forEach((ch, k) => { const w = g.measureText(ch).width; text(g, ch, x + w / 2, 100 * u + (R() - 0.5) * 16 * u, fs, F.gaegu, cols[k % cols.length], { weight: '700 ', rot: (R() - 0.5) * 0.25 }); x += w + fs * 0.04; });
      g.lineWidth = 3 * u; g.lineCap = 'round';
      [[60, 60, '#ff5a7e'], [W / u - 60, 70, '#2ea3ff'], [70, H / u - 60, '#3ec46d'], [W / u - 70, H / u - 60, '#f5c400']].forEach(([x0, y0, col]) => { g.strokeStyle = col; PB.starPath(g, x0 * u, y0 * u, 22 * u, 0.2, 0.45, 5); g.stroke(); });
    },
    text(c) { titleDate(c, { title: c.title === 'Happy Birthday' ? '' : c.title, font: F.gaegu, weight: '700 ', color: '#ff5a7e', tScale: 0.45, dateColor: '#2ea3ff', dateFont: F.gaegu }); },
  },
  {
    id: 'starry', name: '실버 스타리 나이트', photoBg: '#eef0f6',
    geom: { bottom: 0.15 },
    bg(c) { const { g, W, H, u } = c; vgrad(g, W, H, [[0, '#0e1530'], [1, '#1d2547']]); P.stars('rgba(0,0,0,0)', ['#ffffff', '#c9cdd6'], 1.6)(g, W, H, u, false); },
    under(c, s) { c.g.strokeStyle = SILVER(c.g, s.y, s.y + s.h); c.g.lineWidth = 6 * c.u; c.g.strokeRect(s.x - 8 * c.u, s.y - 8 * c.u, s.w + 16 * c.u, s.h + 16 * c.u); },
    text(c) { titleDate(c, { font: F.script, color: SILVER(c.g, c.area.y + c.area.h * 0.2, c.area.y + c.area.h * 0.6), fontScale: 1.05, dateColor: '#c9cdd6', shadow: 'rgba(255,255,255,0.35)' }); },
  },
  {
    id: 'warmpink', name: '웜핑크 리본', photoBg: '#fff5f7',
    geom: { bottom: 0.15, gap: 34, top: 150 },
    bg(c) { const { g, W, H, u } = c; vgrad(g, W, H, [[0, '#f3aebd'], [1, '#f8cdd6']]); PB.grain(g, W, H, 0.3); noiseDots(g, W, H, u, 'rgba(255,255,255,0.75)', 60, 12, 1.5, 3); },
    under: matUnder('#fffafb', 12, 16, 0.18),
    radius: 8,
    fg(c) { satinBow(c.g, c.W / 2, 74 * c.u, 150 * c.u, '#e8577e'); },
    text(c) { titleDate(c, { font: F.corm, weight: 'italic 600 ', color: '#ffffff', halo: '#e07c97', haloW: 0.1, dateColor: '#ffffff' }); },
  },
];

// ---------------------------------------------------------------- 🌸 벚꽃 봄
// 참고: 포토이즘 What's your Cherry Blossom · Happy April 데이지 · 인생네컷 봄의 색감 · 엽서
FR.spring = [
  {
    id: 'branch', name: '벚꽃 가지', photoBg: '#fff6f8',
    geom: { bottom: 0.14, top: 110 },
    bg(c) {
      const { g, W, H, u } = c;
      vgrad(g, W, H, [[0, '#fde6ec'], [1, '#fffaf4']]);
      const R = PB.rng(5);
      for (let k = 0; k < 40; k++) { const x = R() * W, y = R() * H; if (x > 0.08 * W && x < 0.92 * W && y > 0.05 * H && y < c.area.y) continue; PB.petal(g, x, y, (7 + R() * 7) * u, 'rgba(244,163,187,0.8)', R() * TAU); }
    },
    radius: 6,
    under: matUnder('#ffffff', 8, 8, 0.1),
    fg(c) {
      const { g, W, H, u } = c, R = PB.rng(9);
      branch(g, [[-10 * u, 70 * u], [W * 0.25, 10 * u], [W * 0.5, 50 * u]], 10 * u, R, 34 * u, u);
      branch(g, [[W + 10 * u, 40 * u], [W * 0.8, 120 * u], [W * 0.62, 70 * u]], 8 * u, R, 30 * u, u);
      branch(g, [[W + 10 * u, H - 40 * u], [W * 0.82, H - 100 * u], [W * 0.66, H - 60 * u]], 8 * u, R, 30 * u, u);
    },
    text(c) { titleDate(c, { font: F.corm, weight: 'italic 600 ', color: '#c4547a', dateColor: '#c4547a' }); },
  },
  {
    id: 'season', name: '봄의 색감', photoBg: '#fff8f6',
    geom: { bottom: 0.12 },
    bg(c) { const { g, W, H } = c; vgrad(g, W, H, [[0, '#f8c9d4'], [0.55, '#fbe4e1'], [1, '#d7ecc8']]); PB.grain(g, W, H, 0.35); },
    radius: 6,
    text(c) { const { g, area, u } = c; text(g, `${(c.title || 'spring').toLowerCase()}, ${c.date}`, area.x + area.w / 2, area.y + area.h / 2, Math.min(area.h * 0.28, 64 * u), F.corm, '#5f7a4e', { weight: 'italic 600 ', track: 0.04, maxW: area.w - 160 * u }); },
  },
  {
    id: 'daisy', name: '데이지', photoBg: '#fffdf2', titleDefault: 'Happy Spring',
    geom: { bottom: 0.15, top: 140, side: 70 },
    bg(c) { const { g, W, H } = c; vgrad(g, W, H, [[0, '#fff3b8'], [1, '#d4f0de']]); },
    under: matUnder('#ffffff', 10, 22, 0.08),
    radius: 14,
    fg(c) {
      const { g, W, H, u } = c;
      [[50, 60, 70, 0.2], [125, 35, 44, 1], [W / u - 60, 120, 60, 0.6], [60, H / u - 80, 56, 0.4], [W / u - 70, H / u - 70, 78, 1.1], [W / u - 150, H / u - 40, 42, 0.3]].forEach(([x, y, r, rot]) => daisy(g, x * u, y * u, r * u, rot));
    },
    text(c) { titleDate(c, { title: (c.title || '').toUpperCase(), font: F.serif, weight: '600 ', track: 0.08, color: '#3f8a5a', fontScale: 0.75, dateColor: '#c99400' }); },
  },
  {
    id: 'postcard', name: '봄 엽서', photoBg: '#fbf3ee',
    geom: { bottom: 0.16, side: 80 },
    bg(c) {
      const { g, W, H, u } = c;
      g.fillStyle = '#fbf6ec'; g.fillRect(0, 0, W, H); PB.grain(g, W, H, 0.5);
      g.fillStyle = '#f3d6dd'; const r = 9 * u;
      for (let x = r; x < W; x += r * 2.6) { g.beginPath(); g.arc(x, 0, r, 0, TAU); g.arc(x, H, r, 0, TAU); g.fill(); }
      for (let y = r; y < H; y += r * 2.6) { g.beginPath(); g.arc(0, y, r, 0, TAU); g.arc(W, y, r, 0, TAU); g.fill(); }
      g.strokeStyle = '#e7a8b8'; g.lineWidth = 2 * u; g.setLineDash([10 * u, 8 * u]); g.strokeRect(34 * u, 34 * u, W - 68 * u, H - 68 * u); g.setLineDash([]);
    },
    text(c) {
      const { g, area, u } = c;
      text(g, c.title, area.x + 110 * u, area.y + area.h * 0.42, Math.min(area.h * 0.36, 96 * u), F.pen, '#b04a68', { align: 'left', maxW: area.w * 0.6 });
      text(g, c.date, area.x + 110 * u, area.y + area.h * 0.72, Math.min(area.h * 0.18, 44 * u), F.pen, '#7a6a5a', { align: 'left' });
      const sx = area.x + area.w - 170 * u, sy = area.y + area.h * 0.5, sr = Math.min(area.h * 0.36, 90 * u);
      g.strokeStyle = 'rgba(176,74,104,0.55)'; g.lineWidth = 3 * u;
      g.beginPath(); g.arc(sx, sy, sr, 0, TAU); g.stroke(); g.beginPath(); g.arc(sx, sy, sr * 0.78, 0, TAU); g.stroke();
      text(g, 'SPRING', sx, sy - sr * 0.25, sr * 0.28, F.serif, 'rgba(176,74,104,0.75)', { weight: '600 ', track: 0.1 });
      text(g, shortDate(c.date).replace(/'/, ''), sx, sy + sr * 0.2, sr * 0.24, F.mono, 'rgba(176,74,104,0.75)', { weight: '700 ' });
      blossom(g, sx + sr * 0.9, sy - sr * 0.85, sr * 0.45, 0.3);
    },
  },
];

// ---------------------------------------------------------------- 🍉 여름
// 참고: 인생네컷 하늘·밤바다 그라데이션 · 포토이즘 수박 · 레몬데이즈 · 모래 + 블루 도트
FR.summer = [
  {
    id: 'sky', name: '하늘 그라데이션', photoBg: '#f4fbff',
    geom: { bottom: 0.14, top: 150 },
    bg(c) {
      const { g, W, H, u } = c;
      vgrad(g, W, H, [[0, '#8fd0f2'], [0.7, '#d9f0fb'], [1, '#ffffff']]);
      softCloud(g, 40 * u, 70 * u, 220 * u); softCloud(g, W - 230 * u, 120 * u, 170 * u, 0.85); softCloud(g, W * 0.5, H - 60 * u, 200 * u, 0.7);
    },
    radius: 10,
    text(c) { titleDate(c, { font: F.pacifico, color: '#ffffff', fontScale: 0.8, halo: '#5ab4e6', haloW: 0.12, dateColor: '#2d8fd0' }); },
  },
  {
    id: 'night', name: '밤바다', photoBg: '#eef3f8',
    geom: { bottom: 0.14 },
    bg(c) {
      const { g, W, H, u } = c;
      vgrad(g, W, H, [[0, '#0f1d3d'], [1, '#14585e']]);
      noiseDots(g, W, H * 0.6, u, 'rgba(255,255,255,0.8)', 90, 41, 1, 3);
      g.strokeStyle = 'rgba(160,230,230,0.35)'; g.lineWidth = 3 * u;
      for (let k = 0; k < 4; k++) { g.beginPath(); for (let x = 0; x <= W; x += 8) { const y = H - (40 + k * 26) * u + Math.sin(x / (60 * u) + k) * 8 * u; if (x) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke(); }
    },
    radius: 6,
    text(c) { titleDate(c, { font: F.corm, weight: 'italic 600 ', color: '#f2ead6', dateColor: '#9fd8d8' }); },
  },
  {
    id: 'watermelon', name: '수박', photoBg: '#fff3f4', titleDefault: '널 사랑할 수박에 없어',
    geom: { bottom: 0.17 },
    bg(c) {
      const { g, W, H, u } = c;
      g.fillStyle = '#ff6f7f'; g.fillRect(0, 0, W, H);
      const R = PB.rng(8); g.fillStyle = '#2b1d1d';
      for (let k = 0; k < 70; k++) { const x = R() * W, y = R() * (H - 120 * u); g.save(); g.translate(x, y); g.rotate(R() * 0.8 - 0.4); g.beginPath(); g.ellipse(0, 0, 5 * u, 9 * u, 0, 0, TAU); g.fill(); g.restore(); }
      g.fillStyle = '#fff4dc'; g.fillRect(0, H - 110 * u, W, 26 * u);
      g.fillStyle = '#58b368'; g.fillRect(0, H - 84 * u, W, 84 * u);
      g.fillStyle = '#2f7d43'; for (let x = 0; x < W; x += 60 * u) g.fillRect(x, H - 84 * u, 22 * u, 84 * u);
    },
    under: matUnder('#ffffff', 10, 16, 0.15),
    radius: 8,
    text(c) {
      const a = { ...c.area, h: c.area.h - 110 * c.u };
      titleDate({ ...c, area: a }, { font: F.jua, color: '#ffffff', halo: '#2f7d43', haloW: 0.14, tScale: 0.38, dateColor: '#ffffff' });
    },
  },
  {
    id: 'lemon', name: '레몬 소다', photoBg: '#fffbea', titleDefault: 'Lemon Soda',
    geom: { bottom: 0.14, top: 140 },
    bg(c) {
      const { g, W, H, u } = c;
      vgrad(g, W, H, [[0, '#fff2a0'], [1, '#fffdf0']]);
      [[50, 60, 60, 0.3], [W / u - 60, 90, 48, 1], [W / u - 70, H / u * 0.5, 40, 2], [60, H / u * 0.62, 44, 0.6], [W / u - 120, H / u - 70, 56, 1.3]].forEach(([x, y, r, rot]) => lemonSlice(g, x * u, y * u, r * u, rot));
    },
    under: matUnder('#ffffff', 10, 22, 0.08),
    radius: 14,
    text(c) { titleDate(c, { font: F.pacifico, color: '#e8a100', fontScale: 0.8, halo: '#ffffff', dateColor: '#7fb239' }); },
  },
  {
    id: 'beach', name: '모래 & 블루 도트', photoBg: '#f6fbff',
    geom: { bottom: 0.15, side: 90, top: 90 },
    bg(c) {
      const { g, W, H, u } = c;
      P.solid('#ecd8b4', 1)(g, W, H, u);
      const R = PB.rng(17); g.fillStyle = 'rgba(160,120,70,0.25)'; for (let k = 0; k < 400; k++) { g.beginPath(); g.arc(R() * W, R() * H, (0.8 + R() * 1.6) * u, 0, TAU); g.fill(); }
      g.save(); g.shadowColor = 'rgba(0,0,0,0.25)'; g.shadowBlur = 18 * u; g.shadowOffsetY = 6 * u;
      g.fillStyle = '#1f6fd1'; g.fillRect(50 * u, 50 * u, W - 100 * u, c.area.y - 30 * u); g.restore();
      g.save(); g.beginPath(); g.rect(50 * u, 50 * u, W - 100 * u, c.area.y - 30 * u); g.clip();
      P.dots('rgba(0,0,0,0)', 'rgba(255,255,255,0.95)', 44, 6, 0)(g, W, H, u); g.restore();
    },
    radius: 4,
    text(c) { titleDate(c, { font: F.pacifico, color: '#1f6fd1', fontScale: 0.75, halo: '#fff7e8', dateColor: '#7a5a30' }); },
  },
];

// ---------------------------------------------------------------- 🎞️ 빈티지 필름
FR.vintage = [
  {
    id: 'film35', name: '35mm 필름', photoBg: '#5a5753',
    geom: { side: 110, gap: 40, bottom: 0.1 },
    bg(c) {
      const { g, W, H, u } = c;
      g.fillStyle = '#121110'; g.fillRect(0, 0, W, H); PB.grain(g, W, H, 0.7);
      g.fillStyle = '#ece5d3';
      for (let y = 24 * u; y < H - 30 * u; y += 56 * u) { rr(g, 28 * u, y, 30 * u, 36 * u, 5 * u); g.fill(); rr(g, W - 58 * u, y, 30 * u, 36 * u, 5 * u); g.fill(); }
    },
    over(c, s) {
      const { g, u } = c;
      text(g, `${12 + s.i * 2}`, s.x + 8 * u, s.y - 20 * u, 22 * u, F.mono, '#ff9a2e', { weight: '700 ', align: 'left' });
      text(g, `${12 + s.i * 2}A`, s.x + s.w / 2, s.y - 20 * u, 22 * u, F.mono, '#ff9a2e', { weight: '700 ' });
      text(g, '▶', s.x + s.w - 20 * u, s.y - 20 * u, 18 * u, F.mono, '#ff9a2e');
    },
    text(c) {
      const { g, area, u } = c;
      text(g, `PB 400 · ${c.title || ''}`, area.x + area.w / 2, area.y + area.h * 0.38, Math.min(area.h * 0.22, 40 * u), F.mono, '#ff9a2e', { weight: '700 ', track: 0.12, maxW: area.w - 240 * u });
      text(g, c.date, area.x + area.w / 2, area.y + area.h * 0.7, Math.min(area.h * 0.16, 30 * u), F.mono, '#e9e2d2', { weight: '700 ', track: 0.2 });
    },
  },
  {
    id: 'mono', name: '모노 매거진', photoBg: '#e8e3da',
    geom: { top: 200, bottom: 0.08, side: 80 },
    bg(c) { const { g, W, H } = c; g.fillStyle = '#ece6da'; g.fillRect(0, 0, W, H); PB.grain(g, W, H, 0.5); },
    fg(c) {
      const { g, W, u } = c;
      text(g, (c.title || 'PHOTOBOOTH').toUpperCase(), W / 2, 92 * u, 96 * u, F.serif, '#1d1b19', { weight: '600 ', track: 0.06, maxW: W - 160 * u });
      g.fillStyle = '#1d1b19'; g.fillRect(80 * u, 150 * u, W - 160 * u, 2.5 * u); g.fillRect(80 * u, 158 * u, W - 160 * u, 1 * u);
      text(g, 'VOL. ' + String(yearOf(c.date)).slice(-2), 80 * u, 178 * u, 20 * u, F.mono, '#3a3632', { weight: '700 ', align: 'left', track: 0.1 });
      text(g, c.date, W - 80 * u, 178 * u, 20 * u, F.mono, '#3a3632', { weight: '700 ', align: 'right', track: 0.1 });
    },
    text(c) { text(c.g, '— moments worth keeping —', c.area.x + c.area.w / 2, c.area.y + c.area.h / 2, Math.min(c.area.h * 0.3, 40 * c.u), F.corm, '#3a3632', { weight: 'italic 600 ' }); },
  },
  {
    id: 'disposable', name: '일회용 카메라', photoBg: '#e9e6df',
    geom: { bottom: 0.12 },
    bg(c) { const { g, W, H } = c; g.fillStyle = '#f6f4ef'; g.fillRect(0, 0, W, H); PB.grain(g, W, H, 0.5); },
    text(c) {
      const { g, area, u } = c;
      text(g, (c.title || '').toUpperCase(), area.x + 90 * u, area.y + area.h * 0.5, Math.min(area.h * 0.24, 46 * u), F.mono, '#2a2622', { weight: '700 ', track: 0.18, align: 'left', maxW: area.w * 0.55 });
      sevenSegDate(g, shortDate(c.date), area.x + area.w - 90 * u, area.y + area.h * 0.62, Math.min(area.h * 0.3, 56 * u));
    },
  },
  {
    id: 'polaroid', name: '폴라로이드', photoBg: '#d9d2c6',
    geom: { pad: 18, padB: 74, gap: 40, side: 90, bottom: 0.1 },
    bg(c) { P.kraft('#c6a479')(c.g, c.W, c.H, c.u, false); },
    tilt: [-0.025, 0.02, -0.015, 0.025],
    under(c, s) { const { g, u } = c; g.save(); g.shadowColor = 'rgba(40,25,10,0.4)'; g.shadowBlur = 18 * u; g.shadowOffsetY = 6 * u; g.fillStyle = '#fbfaf6'; g.fillRect(s.cx, s.cy, s.cw, s.ch); g.restore(); },
    over(c, s) {
      const caps = [c.title, c.date, 'with ♥', 'best day'];
      const bh = s.cy + s.ch - s.y - s.h;
      text(c.g, caps[s.i % caps.length] || '', s.cx + s.cw / 2, s.y + s.h + bh / 2, Math.min(40 * c.u, bh * 0.6), F.pen, '#3b3a52', { maxW: s.cw - 40 * c.u });
    },
    text(c) { titleDate(c, { title: '', font: F.pen, color: '#3b2a1a', dateColor: '#3b2a1a', dateFont: F.pen }); },
  },
];

// ---------------------------------------------------------------- 💌 러브
// 참고: 인생네컷 핑크빛 크리스탈 러브 · 포토이즘 발렌타인 패키지 · 포토코마 Be my valentine(물결 테두리) · 러브레터
FR.love = [
  {
    id: 'crystal', name: '크리스탈 러브', photoBg: '#fff4f6',
    geom: { bottom: 0.14, top: 140 },
    bg(c) { const { g, W, H, u } = c; vgrad(g, W, H, [[0, '#ffc9d6'], [1, '#ffeef2']]); noiseDots(g, W, H, u, 'rgba(255,255,255,0.75)', 60, 15, 1.5, 3); },
    radius: 12,
    fg(c) {
      const { g, W, H, u } = c;
      glossyHeart(g, 70 * u, 70 * u, 110 * u, '#ff4f7a', -0.25); glossyHeart(g, 150 * u, 40 * u, 56 * u, '#ff9ab3', 0.2);
      glossyHeart(g, W - 70 * u, H * 0.5, 80 * u, '#ff6f8f', 0.3); glossyHeart(g, W - 90 * u, H - 80 * u, 100 * u, '#ff4f7a', 0.15);
    },
    text(c) { titleDate(c, { font: F.script, color: '#c9375a', fontScale: 1.08, dateColor: '#d9667f' }); },
  },
  {
    id: 'valentine', name: 'Be my Valentine', photoBg: '#fbf3ee', titleDefault: 'Be my Valentine',
    geom: { bottom: 0.15, side: 110, top: 120, gap: 18 },
    bg(c) {
      const { g, W, H, u } = c;
      g.fillStyle = '#f3ebe0'; g.fillRect(0, 0, W, H); PB.grain(g, W, H, 0.4);
      noiseDots(g, W, H, u, 'rgba(200,30,50,0.6)', 70, 21, 2, 3.5);
      g.save(); g.shadowColor = 'rgba(0,0,0,0.2)'; g.shadowBlur = 16 * u;
      scallopBorder(g, W, H, u, 70 * u, 18 * u, '#ffffff'); g.restore();
      g.fillStyle = '#8e1a2b'; g.fillRect(90 * u, 90 * u, W - 180 * u, c.area.y - 70 * u);
    },
    text(c) {
      titleDate(c, { font: F.pacifico, color: '#c8263c', fontScale: 0.8, dateColor: '#8e1a2b' });
      satinBow(c.g, c.W / 2, 92 * c.u, 120 * c.u, '#d01f3c');
    },
  },
  {
    id: 'choco', name: '초콜릿 박스', photoBg: '#f2ddd3', titleDefault: 'With Love',
    geom: { top: 130, bottom: 0.14, gap: 30 },
    bg(c) {
      const { g, W, H, u } = c;
      vgrad(g, W, H, [[0, '#5a2f26'], [1, '#3d1f19']]);
      g.strokeStyle = 'rgba(255,255,255,0.05)'; g.lineWidth = 2 * u;
      for (let x = -H; x < W; x += 26 * u) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + H, H); g.stroke(); }
    },
    radius: 10,
    under(c, s) { const { g, u } = c; g.strokeStyle = GOLD(g, s.y, s.y + s.h); g.lineWidth = 5 * u; rr(g, s.x - 9 * u, s.y - 9 * u, s.w + 18 * u, s.h + 18 * u, 16 * u); g.stroke(); },
    fg(c) { satinBow(c.g, c.W / 2, 74 * c.u, 150 * c.u, '#c4122e'); },
    text(c) { titleDate(c, { font: F.script, color: GOLD(c.g, c.area.y + c.area.h * 0.2, c.area.y + c.area.h * 0.6), fontScale: 1.05, dateColor: '#e2c27a' }); },
  },
  {
    id: 'letter', name: '러브레터', photoBg: '#f8e8df',
    geom: { bottom: 0.2 },
    bg(c) {
      const { g, W, H, u } = c;
      g.fillStyle = '#fbf3e8'; g.fillRect(0, 0, W, H); PB.grain(g, W, H, 0.5);
      const y0 = c.area.y;
      g.fillStyle = '#f4e2d4';
      g.beginPath(); g.moveTo(0, y0); g.lineTo(W / 2, y0 + c.area.h * 0.55); g.lineTo(W, y0); g.lineTo(W, H); g.lineTo(0, H); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(150,90,70,0.35)'; g.lineWidth = 2 * u;
      g.beginPath(); g.moveTo(0, y0); g.lineTo(W / 2, y0 + c.area.h * 0.55); g.lineTo(W, y0); g.stroke();
    },
    text(c) {
      const { g, area, u, W } = c;
      waxSeal(g, W / 2, area.y + area.h * 0.55, Math.min(area.h * 0.2, 60 * u), '#c8263c');
      text(g, c.title, area.x + 70 * u, area.y + area.h * 0.8, Math.min(area.h * 0.22, 64 * u), F.pen, '#9a2d42', { align: 'left', maxW: area.w * 0.42 });
      text(g, c.date, area.x + area.w - 70 * u, area.y + area.h * 0.8, Math.min(area.h * 0.16, 44 * u), F.pen, '#7a5a4a', { align: 'right' });
    },
  },
  {
    id: 'dday', name: '디데이', photoBg: '#fff6f8', titleDefault: 'D+100',
    geom: { bottom: 0.17 },
    bg(c) { P.grid('#fff7f8', 'rgba(240,160,180,0.35)', 40, 2)(c.g, c.W, c.H, c.u); },
    radius: 4,
    under: matUnder('#ffffff', 8, 0, 0.1),
    text(c) {
      const { g, area, u } = c, fs = Math.min(area.h * 0.55, 170 * u);
      text(g, c.title, area.x + area.w / 2, area.y + area.h * 0.42, fs, F.serif, '#d9475f', { weight: '600 ', maxW: area.w - 300 * u });
      text(g, `with you · ${c.date}`, area.x + area.w / 2, area.y + area.h * 0.82, Math.min(area.h * 0.13, 34 * u), F.corm, '#9a5566', { weight: 'italic 600 ' });
      glossyHeart(g, area.x + area.w - 140 * u, area.y + area.h * 0.38, Math.min(area.h * 0.35, 80 * u), '#ff5c7f', 0.2);
    },
  },
];

// ---------------------------------------------------------------- 🧧 새해
// 참고: 포토그레이 운세 · 포토시그니처 부적 · 인생네컷 12간지 · 일출(포토이즘) · 익명이 전통 구름
const FORTUNES = ['올해는 티켓팅 성공!', '통장에 돈이 쌓여요', '연애운 대박', '좋은 소식이 와요', '건강운 최고', '하는 일마다 술술', '맛있는 거 많이 먹는 해', '여행운 가득', '귀인을 만나요', '웃을 일만 가득'];
const CHARMS = ['만사형통', '재물대박', '합격기원', '건강제일', '연애성공', '무병장수'];
function cloudMotif(g, cx, cy, s, color) {
  g.save(); g.strokeStyle = color; g.lineWidth = s * 0.08; g.lineCap = 'round';
  g.beginPath(); g.arc(cx, cy, s * 0.35, Math.PI * 0.9, Math.PI * 2.2); g.stroke();
  g.beginPath(); g.arc(cx + s * 0.45, cy + s * 0.05, s * 0.28, Math.PI * 1.0, Math.PI * 2.3); g.stroke();
  g.beginPath(); g.arc(cx + s * 0.18, cy - s * 0.02, s * 0.12, 0, TAU); g.stroke();
  g.beginPath(); g.moveTo(cx - s * 0.5, cy + s * 0.32); g.lineTo(cx + s * 0.85, cy + s * 0.32); g.stroke();
  g.restore();
}
FR.newyear = [
  {
    id: 'fortune', name: '새해 운세 뽑기', photoBg: '#fff6ea', random: true,
    geom: { bottom: 0.2 },
    bg(c) {
      const { g, W, H, u } = c;
      vgrad(g, W, H, [[0, '#cf3a3f'], [1, '#a9242a']]);
      const R = PB.rng(4); for (let k = 0; k < 10; k++) cloudMotif(g, R() * W, R() * H, (60 + R() * 50) * u, 'rgba(240,200,110,0.3)');
    },
    under: matUnder('#fff6e3', 10, 0, 0.2),
    text(c) {
      const { g, area, u } = c, f = c.pickFrom(FORTUNES, 0);
      const bw = area.w - 220 * u, bh = Math.min(area.h * 0.42, 120 * u), bx = area.x + 110 * u, by = area.y + area.h * 0.12;
      g.save(); g.shadowColor = 'rgba(0,0,0,0.25)'; g.shadowBlur = 12 * u; g.fillStyle = '#fff6e3'; rr(g, bx, by, bw, bh, bh / 2); g.fill(); g.restore();
      text(g, f, bx + bw / 2, by + bh / 2, Math.min(bh * 0.42, 50 * u), F.jua, '#c62f35', { maxW: bw - 60 * u });
      text(g, `${nextYear(c.date)} ${c.title}`, area.x + area.w / 2, area.y + area.h * 0.72, Math.min(area.h * 0.17, 56 * u), F.serif, '#f6de94', { weight: '600 ', maxW: area.w - 200 * u });
      text(g, c.date, area.x + area.w / 2, area.y + area.h * 0.9, Math.min(area.h * 0.08, 26 * u), F.serif, '#ffe3a8', { weight: '600 ', track: 0.25 });
    },
  },
  {
    id: 'sheep', name: '붉은 양의 해', photoBg: '#fbf0e2', titleDefault: '새해 복 많이 받으세요',
    geom: { bottom: 0.18 },
    bg(c) { const { g, W, H, u } = c; g.fillStyle = '#fff3e2'; g.fillRect(0, 0, W, H); PB.grain(g, W, H, 0.5); const R = PB.rng(14); for (let k = 0; k < 8; k++) cloudMotif(g, R() * W, R() * H, (50 + R() * 40) * u, 'rgba(201,52,58,0.16)'); },
    under(c, s) { c.g.strokeStyle = '#c9343a'; c.g.lineWidth = 6 * c.u; c.g.strokeRect(s.x - 8 * c.u, s.y - 8 * c.u, s.w + 16 * c.u, s.h + 16 * c.u); },
    text(c) {
      const { g, area, u } = c, s = Math.min(area.h * 0.7, 210 * u);
      sheep(g, area.x + 150 * u, area.y + area.h * 0.5, s);
      text(g, `${nextYear(c.date)} 정미년`, area.x + area.w / 2 + 60 * u, area.y + area.h * 0.3, Math.min(area.h * 0.18, 50 * u), F.batang, '#c9343a', { weight: '700 ', track: 0.1 });
      text(g, c.title, area.x + area.w / 2 + 60 * u, area.y + area.h * 0.62, Math.min(area.h * 0.28, 84 * u), F.brush, '#2a1a14', { maxW: area.w - s - 150 * u });
      const sx = area.x + area.w - 90 * u, sy = area.y + area.h * 0.55, ss = Math.min(area.h * 0.32, 90 * u);
      g.fillStyle = '#c9343a'; rr(g, sx - ss / 2, sy - ss / 2, ss, ss, 8 * u); g.fill();
      text(g, '福', sx, sy, ss * 0.7, F.batang, '#fff3e2', { weight: '700 ' });
    },
  },
  {
    id: 'charm', name: '부적 뽑기', photoBg: '#fbf1d2', random: true,
    geom: { bottom: 0.17 },
    bg(c) {
      const { g, W, H, u } = c;
      g.fillStyle = '#f3d46a'; g.fillRect(0, 0, W, H); PB.grain(g, W, H, 0.8);
      g.strokeStyle = '#c4262c'; g.lineWidth = 8 * u; g.strokeRect(22 * u, 22 * u, W - 44 * u, H - 44 * u);
      g.lineWidth = 2.5 * u; g.strokeRect(36 * u, 36 * u, W - 72 * u, H - 72 * u);
    },
    under(c, s) { c.g.strokeStyle = '#c4262c'; c.g.lineWidth = 4 * c.u; c.g.strokeRect(s.x - 7 * c.u, s.y - 7 * c.u, s.w + 14 * c.u, s.h + 14 * c.u); },
    text(c) {
      const { g, area, u } = c, word = c.pickFrom(CHARMS, 0);
      text(g, word, area.x + area.w / 2, area.y + area.h * 0.45, Math.min(area.h * 0.5, 160 * u), F.brush, '#c4262c', { maxW: area.w - 300 * u });
      text(g, `${nextYear(c.date)} · ${c.date}`, area.x + area.w / 2, area.y + area.h * 0.84, Math.min(area.h * 0.12, 30 * u), F.batang, '#8a1a1e', { weight: '700 ', track: 0.1 });
      g.strokeStyle = '#c4262c'; g.lineWidth = 4 * u; g.lineCap = 'round';
      for (const sx of [area.x + 110 * u, area.x + area.w - 110 * u]) {
        g.beginPath(); g.moveTo(sx, area.y + area.h * 0.15); g.lineTo(sx, area.y + area.h * 0.85);
        for (let k = 0; k < 3; k++) { const yy = area.y + area.h * (0.3 + k * 0.2); g.moveTo(sx - 26 * u, yy); g.lineTo(sx + 26 * u, yy); }
        g.stroke();
      }
    },
  },
  {
    id: 'sunrise', name: '새해 일출', photoBg: '#fff4ea',
    geom: { bottom: 0.16 },
    bg(c) {
      const { g, W, H, u } = c;
      vgrad(g, W, H, [[0, '#1d2a5a'], [0.55, '#e7716a'], [0.8, '#f6a85b'], [1, '#ffd58a']]);
      const sx = W / 2, sy = H - 40 * u, r = 150 * u;
      const sg = g.createRadialGradient(sx, sy, r * 0.2, sx, sy, r * 2.4); sg.addColorStop(0, 'rgba(255,240,200,0.9)'); sg.addColorStop(1, 'rgba(255,200,120,0)');
      g.fillStyle = sg; g.fillRect(0, 0, W, H);
      g.fillStyle = '#fff1cf'; g.beginPath(); g.arc(sx, sy, r, Math.PI, 0); g.fill();
    },
    radius: 8,
    text(c) { titleDate({ ...c, area: { ...c.area, h: c.area.h - 90 * c.u } }, { title: `${c.title} ${nextYear(c.date)}`, font: F.serif, weight: 'italic 600 ', color: '#ffffff', fontScale: 0.78, shadow: 'rgba(120,40,0,0.35)', dateColor: '#fff3d6' }); },
  },
  {
    id: 'minhwa', name: '전통 구름', photoBg: '#f6f0e4', titleDefault: '새해 복 많이 받으세요',
    geom: { bottom: 0.18, top: 90 },
    bg(c) {
      const { g, W, H, u } = c;
      g.fillStyle = '#1e2c55'; g.fillRect(0, 0, W, H); PB.grain(g, W, H, 0.5);
      const R = PB.rng(33); for (let k = 0; k < 9; k++) cloudMotif(g, R() * W, R() * H * 0.8, (70 + R() * 60) * u, 'rgba(230,190,110,0.45)');
      // 산
      const base = H, mh = c.area.h * 0.75;
      [['#2f6e5a', 0.0, 0.55, 0.6], ['#3f8b6f', 0.35, 0.95, 0.75], ['#24584a', 0.65, 1.2, 0.5]].forEach(([col, a, b, hh]) => {
        g.fillStyle = col; g.beginPath(); g.moveTo(a * W - 100 * u, base); g.quadraticCurveTo((a + b) / 2 * W, base - mh * hh * 1.6, b * W + 100 * u, base); g.closePath(); g.fill();
      });
      g.fillStyle = '#d23b3b'; g.beginPath(); g.arc(W * 0.78, c.area.y + c.area.h * 0.25, 46 * u, 0, TAU); g.fill();
    },
    under(c, s) { c.g.fillStyle = '#f6efe0'; c.g.fillRect(s.x - 10 * c.u, s.y - 10 * c.u, s.w + 20 * c.u, s.h + 20 * c.u); },
    text(c) { text(c.g, c.title, c.area.x + c.area.w * 0.42, c.area.y + c.area.h * 0.36, Math.min(c.area.h * 0.26, 80 * c.u), F.brush, '#fff3dc', { maxW: c.area.w * 0.6, shadow: 'rgba(0,0,0,0.4)' }); },
  },
];

// ---------------------------------------------------------------- 🎓 졸업
// 참고: 포토이즘 Class of 2025(손그림 라인) · 인생네컷 Yearbook(잡지 오린 글자) · 졸업 다꾸 · 금색 Class of · 졸업장
FR.graduation = [
  {
    id: 'classof', name: 'Class of', photoBg: '#eef1f7', titleDefault: 'Class of',
    geom: { bottom: 0.15 },
    bg(c) { const { g, W, H, u } = c; vgrad(g, W, H, [[0, '#22305a'], [1, '#141d3a']]); P.stars('rgba(0,0,0,0)', ['#d9b866', '#f4e7c2'], 0.8)(g, W, H, u, false); },
    under(c, s) { c.g.strokeStyle = GOLD(c.g, s.y, s.y + s.h); c.g.lineWidth = 5 * c.u; c.g.strokeRect(s.x - 8 * c.u, s.y - 8 * c.u, s.w + 16 * c.u, s.h + 16 * c.u); },
    text(c) {
      titleDate(c, { title: `${c.title} ${yearOf(c.date)}`.trim(), font: F.serif, weight: 'italic 600 ', color: GOLD(c.g, c.area.y + c.area.h * 0.2, c.area.y + c.area.h * 0.6), fontScale: 0.85, dateColor: '#f4e7c2' });
      mortarboard(c.g, c.area.x + 110 * c.u, c.area.y + c.area.h * 0.45, Math.min(c.area.h * 0.6, 130 * c.u), '#0c1226', '#d9b866');
    },
  },
  {
    id: 'doodle', name: '라인 드로잉', photoBg: '#f7f6f2', titleDefault: 'Happy Graduation',
    geom: { bottom: 0.15 },
    bg(c) { const { g, W, H, u } = c; g.fillStyle = '#fbfaf7'; g.fillRect(0, 0, W, H); PB.grain(g, W, H, 0.3); lineDoodles(g, W, H, u, '#2a2a2a', 4); },
    radius: 4,
    text(c) {
      titleDate(c, { font: F.script, color: '#1e1e1e', fontScale: 1.05, dateColor: '#555', dateFont: F.serif });
      c.g.strokeStyle = '#2a2a2a'; c.g.lineWidth = 2.5 * c.u; PB.heartPath(c.g, c.area.x + c.area.w - 130 * c.u, c.area.y + c.area.h * 0.4, 60 * c.u); c.g.stroke();
    },
  },
  {
    id: 'yearbook', name: 'Yearbook', photoBg: '#f2f4f7',
    geom: { top: 200, bottom: 0.1 },
    bg(c) { P.grid('#f7f5ef', 'rgba(60,90,140,0.15)', 40, 1.5)(c.g, c.W, c.H, c.u); },
    under: matUnder('#ffffff', 10, 0, 0.18),
    fg(c) {
      const { g, W, u } = c, word = 'YEARBOOK', R = PB.rng(12);
      const cols = [['#1f3a8a', '#fff'], ['#fff', '#111'], ['#e83f6f', '#fff'], ['#ffd23f', '#111'], ['#111', '#fff'], ['#2bb673', '#fff'], ['#fff', '#d62828'], ['#7b2cbf', '#fff']];
      const fonts = [F.serif, F.mono, F.jua, F.pacifico, F.batang];
      const bw = Math.min(118 * u, (W - 180 * u) / word.length), x0 = (W - bw * word.length) / 2;
      [...word].forEach((ch, k) => {
        const [bgc, fc] = cols[k % cols.length], x = x0 + k * bw + bw / 2, y = 100 * u + (R() - 0.5) * 20 * u, rot = (R() - 0.5) * 0.2;
        g.save(); g.translate(x, y); g.rotate(rot);
        g.shadowColor = 'rgba(0,0,0,0.25)'; g.shadowBlur = 6 * u; g.shadowOffsetY = 3 * u;
        g.fillStyle = bgc; g.fillRect(-bw * 0.46, -bw * 0.55, bw * 0.92, bw * 1.1); g.restore();
        text(g, ch, x, y + 3 * u, bw * 0.78, fonts[k % fonts.length], fc, { weight: k % 2 ? '700 ' : '', rot });
      });
    },
    text(c) { titleDate(c, { title: c.title === 'Congratulations' ? `Class of ${yearOf(c.date)}` : c.title, font: F.serif, weight: 'italic 600 ', color: '#1f3a8a', fontScale: 0.7, dateColor: '#555' }); },
  },
  {
    id: 'scrapbook', name: '졸업 다꾸', photoBg: '#eef3fb', titleDefault: '졸업 축하해!',
    geom: { bottom: 0.15, gap: 40 },
    bg(c) { P.grid('#fbfaf5', 'rgba(120,160,210,0.3)', 36, 1.6)(c.g, c.W, c.H, c.u); },
    under: matUnder('#ffffff', 8, 0, 0.15),
    over(c, s) {
      const { g, u } = c, cols = ['rgba(255,200,120,0.8)', 'rgba(150,210,240,0.8)', 'rgba(255,170,190,0.8)', 'rgba(170,220,170,0.8)'];
      tape(g, s.x - 4 * u, s.y - 6 * u, 110 * u, 34 * u, -0.6, cols[s.i % 4]);
      tape(g, s.x + s.w + 4 * u, s.y + s.h + 6 * u, 110 * u, 34 * u, -0.6, cols[(s.i + 1) % 4]);
    },
    text(c) {
      titleDate({ ...c, area: { ...c.area, x: c.area.x + 160 * c.u, w: c.area.w - 220 * c.u } }, { font: F.pen, color: '#2d4f8a', tScale: 0.5, dateColor: '#7a8aa8', dateFont: F.pen });
      mortarboard(c.g, c.area.x + 110 * c.u, c.area.y + c.area.h * 0.45, Math.min(c.area.h * 0.6, 130 * c.u), '#2d4f8a', '#f2b33d');
    },
  },
  {
    id: 'diploma', name: '졸업장', photoBg: '#f4eedc', titleDefault: '졸업장',
    geom: { bottom: 0.2, side: 110, top: 110 },
    bg(c) {
      const { g, W, H, u } = c;
      g.fillStyle = '#fbf6e6'; g.fillRect(0, 0, W, H); PB.grain(g, W, H, 0.5);
      g.strokeStyle = '#b8954a'; g.lineWidth = 10 * u; g.strokeRect(30 * u, 30 * u, W - 60 * u, H - 60 * u);
      g.lineWidth = 2.5 * u; g.strokeRect(48 * u, 48 * u, W - 96 * u, H - 96 * u);
      for (const [x, y] of [[48, 48], [W / u - 48, 48], [48, H / u - 48], [W / u - 48, H / u - 48]]) { g.fillStyle = '#b8954a'; g.beginPath(); g.arc(x * u, y * u, 12 * u, 0, TAU); g.fill(); }
    },
    text(c) {
      const { g, area, u } = c;
      text(g, c.title, area.x + area.w / 2, area.y + area.h * 0.26, Math.min(area.h * 0.26, 90 * u), F.batang, '#2a2216', { weight: '700 ', track: 0.3 });
      text(g, '위 사람은 모든 과정을 훌륭히 마쳤기에 이 졸업을 축하합니다', area.x + area.w / 2, area.y + area.h * 0.54, Math.min(area.h * 0.075, 26 * u), F.batang, '#4a3d2a', { maxW: area.w - 300 * u });
      text(g, c.date, area.x + area.w / 2, area.y + area.h * 0.75, Math.min(area.h * 0.09, 30 * u), F.batang, '#4a3d2a', { weight: '700 ', track: 0.2 });
      const sx = area.x + area.w - 200 * u, sy = area.y + area.h * 0.72, ss = Math.min(area.h * 0.24, 80 * u);
      g.strokeStyle = '#c4262c'; g.lineWidth = 5 * u; rr(g, sx - ss / 2, sy - ss / 2, ss, ss, 6 * u); g.stroke();
      text(g, '축하', sx, sy, ss * 0.42, F.batang, '#c4262c', { weight: '700 ' });
    },
  },
];

PB.FRAMES = FR;

// =====================================================================
//  프레임 그리기
// =====================================================================
function geometry(L, f, u) {
  const g = Object.assign({ side: L.side, top: L.top, gap: L.gap, bottom: 0, pad: 0, padB: 0 }, f.geom || {});
  if (L.n === 1) g.gap = 0;
  const cols = L.cols, rows = L.n / cols, A = L.A;
  let slotW = (L.W - 2 * g.side - (cols - 1) * g.gap) / cols;
  let pw = slotW - 2 * g.pad, ph = pw / A;
  const slotH = () => ph + g.pad + g.padB;
  const minBottom = Math.max(g.bottom * L.H, 90);
  const avail = L.H - g.top - minBottom;
  const need = rows * slotH() + (rows - 1) * g.gap;
  if (need > avail) { const k = (avail - (rows - 1) * g.gap - rows * (g.pad + g.padB)) / (rows * ph); pw *= k; ph *= k; }
  const sw = pw + 2 * g.pad, sh = slotH();
  const gridW = cols * sw + (cols - 1) * g.gap, x0 = (L.W - gridW) / 2;
  const cells = [];
  for (let i = 0; i < L.n; i++) {
    const col = i % cols, row = Math.floor(i / cols);
    const cx = x0 + col * (sw + g.gap), cy = g.top + row * (sh + g.gap);
    cells.push({ i, cx: cx * u, cy: cy * u, cw: sw * u, ch: sh * u, x: (cx + g.pad) * u, y: (cy + g.pad) * u, w: pw * u, h: ph * u });
  }
  const areaTop = g.top + rows * sh + (rows - 1) * g.gap;
  return { cells, area: { x: 0, y: areaTop * u, w: L.W * u, h: (L.H - areaTop) * u } };
}

// 실제 부스처럼 프레임 맨 아래에 작은 이름 (바탕이 어두우면 밝은 글씨)
PB.BRAND = '@wooya_film';
function brandMark(g, W, H, u, f) {
  const y = H - (f.brandY || 24) * u;
  let light = false;
  try { const px = g.getImageData(Math.round(W / 2), Math.round(y), 1, 1).data; light = 0.299 * px[0] + 0.587 * px[1] + 0.114 * px[2] < 120; } catch (e) { /* 무시 */ }
  text(g, PB.BRAND, W / 2, y, 17 * u, F.mono, light ? 'rgba(255,255,255,0.75)' : 'rgba(40,30,30,0.6)', { weight: '700 ', track: 0.18 });
}
PB.frameEmoji = (themeId) => {
  const keys = new Set();
  (FR[themeId] || []).forEach((f) => {
    (f.emoji || []).forEach((k) => keys.add(k));
    [...(f.props || []), ...(f.propsPick || [])].forEach((k) => AR_EMOJI[k] && AR_EMOJI[k].forEach((e) => keys.add(e)));
  });
  (AR[themeId] || []).forEach((k) => AR_EMOJI[k] && AR_EMOJI[k].forEach((e) => keys.add(e)));
  return Promise.all([...keys].map(loadEmoji));
};

// o: { L, frame, scale, images[], faceBoxes[][] (정규화 0~1), title, date, seed }
PB.drawFrame = function (o) {
  const f = o.frame, L = o.L, u = o.scale;
  const W = Math.round(L.W * u), H = Math.round(L.H * u);
  const cv = newCanvas(W, H), g = cv.getContext('2d');
  g.imageSmoothingQuality = 'high';
  const geo = geometry(L, f, u);
  const R = PB.rng(o.seed || 1);
  const randoms = Array.from({ length: 16 }, () => R());
  const c = {
    g, W, H, u, L, cells: geo.cells, area: geo.area,
    title: (o.title || '').trim(), date: (o.date || '').trim(), photoBg: f.photoBg,
    faceBoxes: geo.cells.map((s, i) => (o.faceBoxes[i] || []).map((b) => ({ cx: b.cx * s.w, cy: b.cy * s.h, w: b.w * s.w, top: b.top * s.h }))),
    pickIndex: (n) => Math.floor(randoms[0] * n),
    pickFrom: (arr, i) => arr[Math.floor(randoms[(i + 1) % randoms.length] * arr.length)],
  };
  f.bg(c);
  geo.cells.forEach((s) => {
    const tilt = f.tilt ? f.tilt[s.i % f.tilt.length] : 0;
    g.save();
    if (tilt) { const mx = s.cx + s.cw / 2, my = s.cy + s.ch / 2; g.translate(mx, my); g.rotate(tilt); g.translate(-mx, -my); }
    if (f.under) f.under(c, s);
    const img = o.images[s.i];
    g.save();
    if (f.clip) { f.clip(c, s); g.clip(); }
    else if (f.radius) { g.beginPath(); rr(g, s.x, s.y, s.w, s.h, f.radius * u); g.clip(); }
    if (img && f.place) f.place(c, s, img);
    else if (img) g.drawImage(img, s.x, s.y, s.w, s.h); else { g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(s.x, s.y, s.w, s.h); }
    g.restore();
    if (f.over) f.over(c, s);
    g.restore();
  });
  if (f.text) f.text(c); else titleDate(c, { color: '#333' });
  if (f.fg) f.fg(c);
  brandMark(g, W, H, u, f);
  return cv;
};

// =====================================================================
//  얼굴 따라다니는 소품 (찍기 전 화면 + 찍은 사진 모두)
// =====================================================================
const AR = {
  christmas: ['santaHat', 'antlers'], birthday: ['partyHat'], spring: ['blossomCrown'], summer: ['sunglasses'],
  vintage: [], love: ['hearts'], newyear: [], graduation: ['gradCap'],
};
const AR_EMOJI = { blossomCrown: ['cherry'], sunglasses: ['sunglasses'], hearts: ['twoHearts', 'redHeart'], gradCap: ['gradCap'] };
const PARTICLES = { christmas: 'snow', spring: 'petals', love: 'hearts', birthday: 'confetti', graduation: 'gold' };
// 프레임마다 정해진 소품·효과. 아직 다시 디자인하지 않은 테마는 예전처럼 테마 단위로.
PB.pickIndex = (seed, n) => Math.floor(PB.rng(seed || 1)() * n);
PB.frameFx = function (themeId, f, cellIndex, seed, nCells, live) {
  return { props: [], particles: null };   // 사진 안 효과는 쓰지 않기로 함 (사용자 결정 2026-12-19)
  if (!f) return { props: [], particles: null };
  const own = f.props !== undefined || f.particles !== undefined || f.propsPick !== undefined || themeId === 'christmas';
  if (!own) return { props: AR[themeId] || [], particles: PARTICLES[themeId] || null };
  let props = f.props || [];
  if (f.propsPick && !live && cellIndex === PB.pickIndex(seed, nCells)) props = props.concat(f.propsPick);
  return { props, particles: f.particles || null };
};

function headPose(f) {
  const L = f[33], Rr = f[263], top = f[10], chin = f[152];
  const roll = Math.atan2(Rr.y - L.y, Rr.x - L.x);
  const w = Math.hypot(f[454].x - f[234].x, f[454].y - f[234].y);
  let ux = top.x - chin.x, uy = top.y - chin.y; const ul = Math.hypot(ux, uy) || 1; ux /= ul; uy /= ul;
  return { roll, w, h: ul, ux, uy, top, nose: f[4], eyes: { x: (L.x + Rr.x) / 2, y: (L.y + Rr.y) / 2 } };
}
function fluffyBand(g, w, h, y) {
  // 털 띠: 가장자리가 몽글몽글한 흰 띠 + 아래쪽 그림자
  const bw = w / 2, R = PB.rng(3);
  g.beginPath();
  g.moveTo(-bw, y);
  for (let k = 0; k <= 16; k++) { const x = -bw + (k / 16) * w; g.quadraticCurveTo(x - w / 32, y - h * (0.08 + R() * 0.08), x, y); }
  for (let k = 0; k <= 4; k++) { const a = -Math.PI / 2 + (k / 4) * Math.PI; g.lineTo(bw + Math.cos(a) * h * 0.08, y + h / 2 + Math.sin(a) * h / 2); }
  for (let k = 16; k >= 0; k--) { const x = -bw + (k / 16) * w; g.quadraticCurveTo(x + w / 32, y + h * (1.08 + R() * 0.08), x, y + h); }
  for (let k = 0; k <= 4; k++) { const a = Math.PI / 2 + (k / 4) * Math.PI; g.lineTo(-bw + Math.cos(a) * h * 0.08, y + h / 2 + Math.sin(a) * h / 2); }
  g.closePath();
  const gr = g.createLinearGradient(0, y, 0, y + h);
  gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.6, '#f3f4f8'); gr.addColorStop(1, '#d6dae3');
  g.save(); g.shadowColor = 'rgba(0,0,0,0.3)'; g.shadowBlur = h * 0.35; g.shadowOffsetY = h * 0.15;
  g.fillStyle = gr; g.fill(); g.restore();
}
function santaHat(g, w) {
  // 원점 = 털 띠 아래 가운데(이마 위쪽), 위쪽이 -y
  const bh = w * 0.2, top = -bh * 0.7, h = w * 0.78;
  const gr = g.createLinearGradient(-w / 2, top, w / 2, top - h);
  gr.addColorStop(0, '#a3121a'); gr.addColorStop(0.45, '#e3262f'); gr.addColorStop(1, '#b8151e');
  g.save();
  g.shadowColor = 'rgba(0,0,0,0.25)'; g.shadowBlur = w * 0.04;
  g.fillStyle = gr;
  g.beginPath();
  g.moveTo(-w * 0.47, top);
  g.bezierCurveTo(-w * 0.45, top - h * 0.8, w * 0.05, top - h * 1.08, w * 0.42, top - h * 0.78);
  g.quadraticCurveTo(w * 0.62, top - h * 0.6, w * 0.6, top - h * 0.35);
  g.quadraticCurveTo(w * 0.42, top - h * 0.5, w * 0.3, top - h * 0.42);
  g.bezierCurveTo(w * 0.38, top - h * 0.25, w * 0.46, top - h * 0.1, w * 0.47, top);
  g.closePath(); g.fill();
  g.restore();
  // 주름 음영
  g.strokeStyle = 'rgba(90,0,10,0.25)'; g.lineWidth = w * 0.02; g.lineCap = 'round';
  g.beginPath(); g.moveTo(-w * 0.1, top - h * 0.1); g.quadraticCurveTo(0, top - h * 0.55, w * 0.25, top - h * 0.75); g.stroke();
  fluffyBand(g, w * 1.06, bh, -bh);
  // 방울
  const px = w * 0.6, py = top - h * 0.36, pr = w * 0.12;
  const pg = g.createRadialGradient(px - pr * 0.3, py - pr * 0.3, pr * 0.1, px, py, pr);
  pg.addColorStop(0, '#ffffff'); pg.addColorStop(1, '#d4d8e2');
  g.save(); g.shadowColor = 'rgba(0,0,0,0.3)'; g.shadowBlur = pr * 0.4; g.fillStyle = pg;
  g.beginPath(); g.arc(px, py, pr, 0, TAU); g.fill(); g.restore();
}
function antlers(g, w) {
  g.strokeStyle = '#7a4a26'; g.lineCap = 'round'; g.lineJoin = 'round';
  for (const sd of [-1, 1]) {
    g.lineWidth = w * 0.065;
    g.beginPath(); g.moveTo(sd * w * 0.22, 0); g.bezierCurveTo(sd * w * 0.3, -w * 0.3, sd * w * 0.5, -w * 0.45, sd * w * 0.48, -w * 0.72); g.stroke();
    g.lineWidth = w * 0.05;
    g.beginPath(); g.moveTo(sd * w * 0.36, -w * 0.36); g.quadraticCurveTo(sd * w * 0.58, -w * 0.4, sd * w * 0.66, -w * 0.55); g.stroke();
    g.beginPath(); g.moveTo(sd * w * 0.3, -w * 0.18); g.quadraticCurveTo(sd * w * 0.12, -w * 0.38, sd * w * 0.18, -w * 0.5); g.stroke();
  }
}
function redNose(g, x, y, r) {
  const gr = g.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
  gr.addColorStop(0, '#ff8a8a'); gr.addColorStop(0.45, '#e11d24'); gr.addColorStop(1, '#8e0b10');
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.7)'; g.beginPath(); g.ellipse(x - r * 0.35, y - r * 0.4, r * 0.25, r * 0.15, -0.5, 0, TAU); g.fill();
}
function partyHat(g, w, k) {
  const h = w * 0.95, cols = [['#ff4f86', '#ffd23f'], ['#2ea3ff', '#ffffff'], ['#8a5cf6', '#ffd1e8']][k % 3];
  g.save();
  g.shadowColor = 'rgba(0,0,0,0.3)'; g.shadowBlur = w * 0.05;
  g.beginPath(); g.moveTo(-w * 0.34, 0); g.lineTo(0, -h); g.lineTo(w * 0.34, 0); g.quadraticCurveTo(0, w * 0.08, -w * 0.34, 0); g.closePath();
  g.fillStyle = cols[0]; g.fill(); g.shadowColor = 'transparent'; g.clip();
  g.fillStyle = cols[1];
  for (let y = -h; y < 0; y += w * 0.16) { g.save(); g.translate(0, y); g.rotate(-0.35); g.fillRect(-w, 0, w * 2, w * 0.06); g.restore(); }
  g.restore();
  const pg = g.createRadialGradient(-w * 0.03, -h - w * 0.03, w * 0.01, 0, -h, w * 0.1); pg.addColorStop(0, '#fff6c2'); pg.addColorStop(1, '#ffc21a');
  g.fillStyle = pg; g.beginPath(); g.arc(0, -h, w * 0.1, 0, TAU); g.fill();
  g.strokeStyle = 'rgba(0,0,0,0.12)'; g.lineWidth = w * 0.01; g.beginPath(); g.moveTo(-w * 0.32, 0); g.lineTo(0, -h); g.lineTo(w * 0.32, 0); g.stroke();
}
// faces: 이 캔버스 좌표의 랜드마크 목록
PB.drawProps = function (g, faces, list) {
  list = list || [];
  if (!list.length) return;
  faces.forEach((f, k) => {
    const p = headPose(f);
    if (p.w < 40) return;
    const kind = list[k % list.length];
    // 이마 맨 위(10번)에서 살짝 아래 → 모자가 머리에 얹힌 위치
    const hx = p.top.x - p.ux * p.h * 0.05, hy = p.top.y - p.uy * p.h * 0.05;
    g.save();
    if (kind === 'santaHat') { g.translate(hx, hy); g.rotate(p.roll); santaHat(g, p.w * 1.15); }
    else if (kind === 'antlers') { g.save(); g.translate(hx, hy); g.rotate(p.roll); antlers(g, p.w * 1.1); g.restore(); redNose(g, p.nose.x, p.nose.y, p.w * 0.09); }
    else if (kind === 'partyHat') { g.translate(p.top.x + p.ux * p.h * 0.1, p.top.y + p.uy * p.h * 0.1); g.rotate(p.roll + 0.22); partyHat(g, p.w * 0.95, k); }
    else if (kind === 'blossomCrown') {
      const arc = [54, 103, 67, 109, 10, 338, 297, 332, 284];
      arc.forEach((i, n) => emoji(g, 'cherry', f[i].x + p.ux * p.h * 0.13, f[i].y + p.uy * p.h * 0.13, p.w * (n % 2 ? 0.24 : 0.32), p.roll + n * 0.7));
    }
    else if (kind === 'sunglasses') emoji(g, 'sunglasses', p.eyes.x, p.eyes.y + p.h * 0.02, p.w * 1.0, p.roll);
    else if (kind === 'hearts') { const ax = p.top.x + p.ux * p.h * 0.3, ay = p.top.y + p.uy * p.h * 0.3; emoji(g, 'twoHearts', ax + p.w * 0.42, ay, p.w * 0.5, p.roll + 0.2); emoji(g, 'redHeart', ax - p.w * 0.38, ay + p.h * 0.06, p.w * 0.3, p.roll - 0.3); }
    else if (kind === 'gradCap') emoji(g, 'gradCap', p.top.x + p.ux * p.h * 0.3, p.top.y + p.uy * p.h * 0.3, p.w * 1.35, p.roll);
    g.restore();
  });
};

// 눈·꽃잎·하트·종이꽃 흩날림 (t = ms)
PB.drawParticles = function (g, W, H, kind, t, seed = 7) {
  if (!kind) return;
  const R = PB.rng(seed), n = kind === 'snow' ? 70 : kind === 'petals' ? 26 : kind === 'hearts' ? 14 : 30;
  const s = Math.max(W, H) / 1000;
  for (let i = 0; i < n; i++) {
    const x0 = R() * W, y0 = R() * H, sp = 0.025 + R() * 0.05, sz = 0.5 + R(), ph = R() * TAU;
    const y = (y0 + t * sp * s) % (H + 40 * s) - 20 * s;
    const x = x0 + Math.sin(t / 900 + ph) * 18 * s;
    g.save();
    if (kind === 'snow') { g.globalAlpha = 0.85; g.fillStyle = '#ffffff'; g.shadowColor = 'rgba(255,255,255,0.8)'; g.shadowBlur = 4 * s; g.beginPath(); g.arc(x, y, (2 + sz * 4) * s, 0, TAU); g.fill(); }
    else if (kind === 'petals') { PB.petal(g, x, y, (7 + sz * 7) * s, 'rgba(255,190,205,0.9)', t / 1200 + ph); }
    else if (kind === 'hearts') { g.globalAlpha = 0.75; g.fillStyle = ['#ff6f8f', '#ffb3c4', '#ffffff'][i % 3]; PB.heartPath(g, x, y, (14 + sz * 14) * s); g.fill(); }
    else { g.translate(x, y); g.rotate(t / 700 + ph); g.fillStyle = kind === 'gold' ? ['#f6de94', '#e2b84e', '#ffffff'][i % 3] : ['#ff8fb1', '#ffd36e', '#8fd3ff', '#b9a4ff'][i % 4]; g.fillRect(-6 * s, -2.5 * s, 12 * s, 5 * s); }
    g.restore();
  }
};
})();
