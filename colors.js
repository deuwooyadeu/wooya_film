'use strict';
// =====================================================================
//  색감: 필름 색감표(3D LUT)로 입히기
//  색감표 출처: RawTherapee Film Simulation Collection (2015-09-20)
//    Pat David, Pavlov Dmitry, Michael Ezra — CC BY-SA 4.0
//    https://github.com/cedeber/hald-clut 에 모아 둔 파일을 씀
//  적용 방식: 밝기·화이트밸런스·LUT·채도를 프리셋마다 48³ 큐브 하나로 미리 합쳐 두고,
//            사진마다 삼선형 보간 한 번 (+ 빛번짐·또렷함)
// =====================================================================
(function () {
const PB = window.PB;
// 필름 색감표 사본 (RawTherapee Film Simulation, CC BY-SA 4.0 — 원본: github.com/cedeber/hald-clut)
const LUT_BASE = 'assets/lut/';

PB.TONES = [
  { id: 'base', name: '테마 기본', sub: '' },   // 테마마다 다름 (아래 THEME_TONES)
  { id: 'airy',  name: '뽀얀 청량', sub: '밝고 시원하게',
    src: 'fuji-400h-2.png', amount: 0.9, ev: 0.25, wb: [0.96, 1, 1.05], glow: 0.2 },
  { id: 'clean', name: '맑은 컬러', sub: '깨끗하고 자연스럽게',
    src: 'kodak-portra-160nc-2.png', amount: 0.9, ev: 0.12, sat: 1.08 },
  { id: 'peach', name: '화사 웜', sub: '따뜻하고 화사하게',
    src: 'kodak-portra-400-2.png', amount: 0.8, ev: 0.2, wb: [1.05, 0.99, 0.92], glow: 0.15 },
  { id: 'crisp', name: '또렷 선명', sub: '또렷하고 깔끔하게',
    src: 'fuji-provia-100f.png', amount: 0.8, ev: 0.05, wb: [0.98, 1, 1.03], sat: 0.95, sharpen: 0.5, clarity: 0.22 },
  { id: 'bw',    name: '클래식 흑백', sub: '밝은 흑백 부스',
    src: 'ilford-hp5-plus-400.png', ev: 0.25, wb: [1.08, 1, 0.92], glow: 0.1 },
];

// 테마마다 처음부터 입혀지는 기본 색감
PB.THEME_TONES = {
  christmas: { sub: '따뜻하고 포근하게', src: 'kodak-portra-400-2.png', amount: 0.6, ev: 0.1, wb: [1.04, 1, 0.94], sat: 0.98, glow: 0.08 },
  birthday:  { sub: '화사하고 밝게', src: 'kodak-portra-400-2.png', amount: 0.5, ev: 0.22, wb: [1.02, 0.99, 0.97], glow: 0.15 },
  spring:    { sub: '뽀얀 핑크빛', src: 'fuji-400h-2.png', amount: 0.7, ev: 0.2, wb: [1.02, 0.97, 1.02], glow: 0.15 },
  summer:    { sub: '맑고 시원하게', src: 'kodak-portra-160nc-2.png', amount: 0.7, ev: 0.15, wb: [0.95, 1, 1.06], sat: 1.06 },
  vintage:   { sub: '살짝 바랜 옛날 필름', src: 'kodak-portra-160nc-2.png', amount: 0.85, ev: 0.05, wb: [1.05, 1, 0.9], sat: 0.8, lift: 0.06 },
  newyear:   { sub: '선명하고 따뜻한 금빛', src: 'fuji-provia-100f.png', amount: 0.6, ev: 0.05, wb: [1.05, 1, 0.93], sat: 1.05, clarity: 0.12 },
  graduation: { sub: '맑고 또렷하게', src: 'kodak-portra-160nc-2.png', amount: 0.75, ev: 0.12, wb: [1.0, 1, 1.0], sat: 1.04, glow: 0.06 },
  love:      { sub: '부드러운 로즈빛', src: 'fuji-400h-2.png', amount: 0.6, ev: 0.18, wb: [1.03, 0.97, 1], glow: 0.15 },
};
let curTheme = 'christmas';
PB.setToneTheme = (id) => { curTheme = id; const b = PB.TONES[0]; b.sub = PB.THEME_TONES[id].sub; };
PB.toneKey = (id) => (id === 'base' ? 'base:' + curTheme : id);
const preset = (id) => (id === 'base' ? PB.THEME_TONES[curTheme] : PB.TONES.find((x) => x.id === id));

const toLin = (v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
const toSrgb = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055);
const shoulder = (x, k = 0.8) => (x <= k ? x : k + (1 - k) * (1 - Math.exp(-(x - k) / (1 - k))));

function lutFromHald({ width: w, height: h, data }) {
  const L = Math.round(Math.cbrt(w));
  if (L * L * L !== w || w !== h) throw new Error('Not a HaldCLUT');
  return { N: L * L, data, stride: 4, k: 1 / 255 };   // 8비트 RGBA 그대로 (메모리 절약)
}
function sample(L, r, g, b, out) {
  const N = L.N, d = L.data, s = N - 1, N2 = N * N, st = L.stride || 3, k = L.k || 1;
  r = Math.min(Math.max(r, 0), 1) * s; g = Math.min(Math.max(g, 0), 1) * s; b = Math.min(Math.max(b, 0), 1) * s;
  const r0 = Math.min(r | 0, N - 2), g0 = Math.min(g | 0, N - 2), b0 = Math.min(b | 0, N - 2), fr = r - r0, fg = g - g0, fb = b - b0;
  const i000 = (r0 + g0 * N + b0 * N2) * st, i010 = i000 + N * st, i001 = i000 + N2 * st, i011 = i001 + N * st;
  for (let c = 0; c < 3; c++) {
    const c00 = d[i000 + c] + (d[i000 + st + c] - d[i000 + c]) * fr, c10 = d[i010 + c] + (d[i010 + st + c] - d[i010 + c]) * fr;
    const c01 = d[i001 + c] + (d[i001 + st + c] - d[i001 + c]) * fr, c11 = d[i011 + c] + (d[i011 + st + c] - d[i011 + c]) * fr;
    const c0 = c00 + (c10 - c00) * fg;
    out[c] = (c0 + (c01 + (c11 - c01) * fg - c0) * fb) * k;
  }
  return out;
}
// 밝기·화이트밸런스 → LUT → 채도 를 M³ 큐브 하나로
function bake(p, lut, M = 48) {
  const amount = p.amount == null ? 1 : p.amount, ev = p.ev || 0, wb = p.wb || [1, 1, 1], sat = p.sat || 1, lift = p.lift || 0;
  const gain = Math.pow(2, ev), roll = gain * Math.max(...wb) > 1.001;
  const out = new Float32Array(M * M * M * 3), t = [0, 0, 0];
  for (let b = 0, o = 0; b < M; b++) for (let g = 0; g < M; g++) for (let r = 0; r < M; r++, o += 3) {
    let y = [r, g, b].map((v, c) => { const l = toLin(v / (M - 1)) * gain * wb[c]; return toSrgb(roll ? shoulder(l) : Math.min(l, 1)); });
    if (lut) { sample(lut, y[0], y[1], y[2], t); y = y.map((v, c) => v + (t[c] - v) * amount); }
    if (sat !== 1) { const l = 0.299 * y[0] + 0.587 * y[1] + 0.114 * y[2]; y = y.map((v) => l + (v - l) * sat); }
    for (let c = 0; c < 3; c++) out[o + c] = Math.min(Math.max(lift + y[c] * (1 - lift), 0), 1);
  }
  return { N: M, data: out };
}
function applyLUT(img, L) {
  const px = img.data, N = L.N, d = L.data, s = (N - 1) / 255, N2 = N * N, M2 = N - 2;
  for (let i = 0; i < px.length; i += 4) {
    const r = px[i] * s, g = px[i + 1] * s, b = px[i + 2] * s;
    let r0 = r | 0, g0 = g | 0, b0 = b | 0;
    if (r0 > M2) r0 = M2; if (g0 > M2) g0 = M2; if (b0 > M2) b0 = M2;
    const fr = r - r0, fg = g - g0, fb = b - b0;
    const i000 = (r0 + g0 * N + b0 * N2) * 3, i010 = i000 + N * 3, i001 = i000 + N2 * 3, i011 = i001 + N * 3;
    for (let c = 0; c < 3; c++) {
      const c00 = d[i000 + c] + (d[i000 + 3 + c] - d[i000 + c]) * fr, c10 = d[i010 + c] + (d[i010 + 3 + c] - d[i010 + c]) * fr;
      const c01 = d[i001 + c] + (d[i001 + 3 + c] - d[i001 + c]) * fr, c11 = d[i011 + c] + (d[i011 + 3 + c] - d[i011 + c]) * fr;
      const c0 = c00 + (c10 - c00) * fg;
      px[i + c] = (c0 + (c01 + (c11 - c01) * fg - c0) * fb) * 255 + 0.5;
    }
  }
  return img;
}
function sharpen(img, amount) {
  const { width: w, height: h, data: d } = img, Y = new Float32Array(w * h);
  for (let i = 0, j = 0; j < Y.length; i += 4, j++) Y[j] = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
  for (let y = 1; y < h - 1; y++) for (let x = 1, j = y * w + 1; x < w - 1; x++, j++) {
    const k = amount * (Y[j] - 0.25 * (Y[j - 1] + Y[j + 1] + Y[j - w] + Y[j + w])), i = j * 4;
    d[i] += k; d[i + 1] += k; d[i + 2] += k;
  }
  return img;
}
function scaled(src, w, h) {
  const c = PB.newCanvas(w, h), g = c.getContext('2d');
  g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, c.width, c.height);
  return c;
}
PB.TONE_OPTS = { neutralGlow: true, glowScale: 0.6 };   // 뽀샤시(빛 번짐)는 예전의 60%만 — 덜 뿌옇게
function glow(canvas, amount) {
  const w = canvas.width, h = canvas.height;
  const small = scaled(scaled(canvas, w / 4, h / 4), w / 16, h / 16);
  if (PB.TONE_OPTS.neutralGlow) {
    const sg = small.getContext('2d', { willReadFrequently: true }), im = sg.getImageData(0, 0, small.width, small.height), d = im.data;
    for (let i = 0; i < d.length; i += 4) { const y = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; d[i] = d[i + 1] = d[i + 2] = y; }
    sg.putImageData(im, 0, 0);
  }
  const g = canvas.getContext('2d');
  g.save(); g.globalCompositeOperation = 'screen'; g.globalAlpha = amount;
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(small, 0, 0, w, h); g.restore();
}
function clarity(canvas, amount) {
  const w = canvas.width, h = canvas.height, g = canvas.getContext('2d', { willReadFrequently: true });
  const b = scaled(scaled(canvas, w / 24, h / 24), w, h);
  const B = b.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data;
  const I = g.getImageData(0, 0, w, h), d = I.data;
  for (let i = 0; i < d.length; i += 4) {
    const y = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2], yb = 0.299 * B[i] + 0.587 * B[i + 1] + 0.114 * B[i + 2];
    const k = (y - yb) * amount * ((y * (255 - y)) / 16256.25);
    d[i] += k; d[i + 1] += k; d[i + 2] += k;
  }
  g.putImageData(I, 0, 0);
}

// ---- 색감표 내려받기 + 굽기 (하나씩 차례로 → 메모리 아끼기)
const baked = new Map();
let chain = Promise.resolve();
function loadHald(url) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const c = PB.newCanvas(img.naturalWidth, img.naturalHeight), g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(img, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height);
      c.width = c.height = 0;
      res(d);
    };
    img.onerror = rej;
    img.src = url;
  });
}
PB.toneReady = (id) => { const t = preset(id); return !t || !t.src || baked.has(PB.toneKey(id)); };
PB.loadTone = function (id) {
  const t = preset(id), key = PB.toneKey(id);
  if (!t || !t.src) return Promise.resolve();
  t._p = t._p || {};
  if (t._p[key]) return t._p[key];
  t._p[key] = chain = chain.then(async () => {
    try {
      const lut = lutFromHald(await loadHald(LUT_BASE + t.src));
      baked.set(key, bake(t, lut));
    } catch (e) {
      console.warn('LUT load failed', key, e);
      baked.set(key, bake(t, null));     // 색감표를 못 받으면 밝기·화이트밸런스만
    }
  });
  return t._p[key];
};
PB.loadAllTones = () => Promise.all(PB.TONES.map((t) => PB.loadTone(t.id)));
// 카메라 미리보기용: 색감표만 빠르게 (빛번짐·또렷함은 생략)
PB.liveTone = function (img, id) { const L = baked.get(PB.toneKey(id)); if (L) applyLUT(img, L); return !!L; };

// ---- 사진 한 장에 색감 입히기 (아직 준비 안 됐으면 원본 그대로)
PB.applyTone = function (src, id, w) {
  w = Math.max(1, Math.round(w));
  const h = Math.max(1, Math.round((w * src.height) / src.width));
  const cv = PB.newCanvas(w, h), g = cv.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingQuality = 'high';
  g.drawImage(src, 0, 0, w, h);
  const t = preset(id);
  const L = baked.get(PB.toneKey(id));
  if (!t || !t.src || !L) return cv;
  const img = g.getImageData(0, 0, w, h);
  applyLUT(img, L);
  if (t.sharpen) sharpen(img, t.sharpen * Math.min(1, w / 1000));
  g.putImageData(img, 0, 0);
  if (t.clarity) clarity(cv, t.clarity);
  if (t.glow) glow(cv, t.glow * (PB.TONE_OPTS.glowScale ?? 1));
  return cv;
};
})();
