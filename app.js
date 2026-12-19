'use strict';
// =====================================================================
//  네컷 포토부스 — 화면 흐름 · 촬영 · 색감 · 프레임 · 저장
// =====================================================================
(() => {
const PB = window.PB, AI = PB.AI, newCanvas = PB.newCanvas;
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const DEMO = new URLSearchParams(location.search).get('demo');   // 카메라 없는 곳에서 시험: ?demo / ?demo=photo
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));

// ---------------------------------------------------------------- 배치 (실제 포토부스 규격)
// 4×6인치 = 1200×1800, 2×6인치 띠 = 1200×3600 (가로 1200px 기준). A = 칸의 가로÷세로
const LAYOUTS = {
  one:   { n: 1, A: 3 / 4, W: 1200, H: 1800, side: 70,  top: 70, gap: 0,  cols: 1 },
  two:   { n: 2, A: 4 / 3, W: 1200, H: 1800, side: 100, top: 70, gap: 30, cols: 1 },
  strip: { n: 4, A: 4 / 3, W: 1200, H: 3600, side: 60,  top: 60, gap: 36, cols: 1 },
  grid:  { n: 4, A: 3 / 4, W: 1200, H: 1800, side: 50,  top: 50, gap: 24, cols: 2 },
};

const TONES = PB.TONES;   // colors.js

const state = {
  themeIdx: 0, layout: 'strip', timer: 3, facing: 'user',
  photos: [], idx: 0, tone: 'base', beauty: 'natural', bg: 'theme', lastBg: 'theme',
  frame: 0, title: '', titleEdited: false, date: todayStr(), seed: 1, props: true,
  busy: false, finalBlob: null, finalUrl: null,
};
const theme = () => PB.THEMES[state.themeIdx];
const layout = () => LAYOUTS[state.layout];
// 사람 뒤 배경색: 흰색 / 테마색(프레임마다 어울리는 색이 있으면 그 색) / 없음
function bgColor(fr) {
  if (state.bg === 'white') return PB.WHITE;
  if (state.bg !== 'theme') return null;
  const f = fr || (PB.FRAMES[theme().id] || [])[state.frame];
  return (f && f.photoBg) || theme().bgColor;
}

function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
}
const SAFE = (window.WF && WF.safe) || 0;
const step = (s, once) => window.WF && WF.step(s, once);
function show(id) { step(id.replace('screen-', '화면:')); $$('.screen').forEach((s) => s.classList.toggle('active', s.id === id)); }
function setBusy(on, text) { $('#busy').hidden = !on; if (text) $('#busy-text').innerText = text; }

// ---------------------------------------------------------------- 테마
function applyTheme(i) {
  state.themeIdx = i;
  const t = theme(), ui = t.ui, root = document.documentElement.style;
  const vars = {
    '--primary': ui.primary, '--primary-deep': ui.deep, '--primary-shadow': ui.shadow, '--on-primary': ui.onPrimary,
    '--accent': ui.accent, '--ink': ui.ink, '--cream': ui.cream, '--on-bg': ui.onBg, '--page': ui.page,
  };
  Object.entries(vars).forEach(([k, v]) => root.setProperty(k, v));
  if (!t._tile) t._tile = PB.makeTile(t);
  root.setProperty('--tile', `url(${t._tile.url})`);
  root.setProperty('--tile-size', `${t._tile.w}px ${t._tile.h}px`);
  $('meta[name=theme-color]').content = ui.deep;
  state.title = t.title;
  state.titleEdited = false;
  state.frame = 0;
  PB.frameEmoji(t.id);
  state.tone = 'base';
  PB.setToneTheme(t.id);
  PB.loadTone('base');
  $$('.theme-opt').forEach((b, k) => b.classList.toggle('selected', k === i));
}
function buildThemeList() {
  const list = $('#theme-list');
  PB.THEMES.forEach((t, i) => {
    if (!t._tile) t._tile = PB.makeTile(t);
    const b = document.createElement('button');
    b.className = 'theme-opt';
    b.innerHTML = `<span class="swatch" style="background-image:url(${t._tile.url})">${t.emoji}</span><span>${t.name}</span>`;
    b.addEventListener('click', () => applyTheme(i));
    list.appendChild(b);
  });
}

// ---------------------------------------------------------------- 카메라
const video = $('#video'), viewport = $('#viewport'), liveCv = $('#live');
const cam = { stream: null, token: 0, demo: null, demoRaf: 0 };

function camMsg(text, retry) {
  $('#cam-msg').hidden = !text;
  if (text) $('#cam-msg-text').innerText = text;
  $('#btn-cam-retry').hidden = !retry;
}
function stopCamera() {
  cam.token++;
  if (cam.stream) { cam.stream.getTracks().forEach((t) => t.stop()); cam.stream = null; }
  video.srcObject = null;
  if (cam.demoRaf) { cancelAnimationFrame(cam.demoRaf); cam.demoRaf = 0; }
  stopLive();
}
async function startCamera() {
  stopCamera();
  const token = cam.token;
  viewport.classList.toggle('mirror', state.facing === 'user');
  if (DEMO !== null) { await startDemo(); camMsg(''); startLive(); return; }
  if (!window.isSecureContext || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    camMsg('이 화면에서는 카메라를 쓸 수 없어요.\n사파리에서 https 주소로 열어 주세요.');
    return;
  }
  camMsg('카메라를 켜는 중이에요…');
  step('카메라요청');
  try {
    const big = SAFE < 2;
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: false, video: { facingMode: state.facing, width: { ideal: big ? 1440 : 1280 }, height: { ideal: big ? 1080 : 960 } },
    });
    step('카메라켜짐');
    if (token !== cam.token) { stream.getTracks().forEach((t) => t.stop()); return; }
    cam.stream = stream;
    video.srcObject = stream;
    await video.play().catch(() => {});
    camMsg('');
    startLive();
  } catch (e) {
    if (token !== cam.token) return;
    const msg = e && e.name === 'NotAllowedError'
      ? '카메라 사용이 막혀 있어요.\n아이폰 설정 › Safari › 카메라 › ‘허용’으로 바꾼 뒤\n다시 시도해 주세요.'
      : e && e.name === 'NotFoundError' ? '카메라를 찾을 수 없어요.' : '카메라를 켜지 못했어요.\n(' + ((e && (e.name + ': ' + e.message)) || e) + ')';
    camMsg(msg, true);
  }
}
function source() {
  if (DEMO !== null) return { el: cam.demo, w: cam.demo.width, h: cam.demo.height };
  return { el: video, w: video.videoWidth, h: video.videoHeight };
}
// 시험용 가짜 카메라
async function startDemo() {
  if (!cam.demo) {
    cam.demo = newCanvas(1280, 960);
    cam.demo.className = 'demo';
    viewport.insertBefore(cam.demo, video.nextSibling);
  }
  const c = cam.demo, g = c.getContext('2d');
  if (DEMO === 'photo') {
    const img = await new Promise((res) => {
      const i = new Image(); i.crossOrigin = 'anonymous';
      i.onload = () => res(i); i.onerror = () => res(null);
      i.src = 'https://storage.googleapis.com/mediapipe-assets/portrait.jpg';
    });
    c.width = 1280; c.height = 960;
    g.fillStyle = '#8a8178'; g.fillRect(0, 0, 1280, 960);
    if (img) { const h = 960, w = (img.naturalWidth / img.naturalHeight) * h; g.drawImage(img, (1280 - w) / 2, 0, w, h); }
    return;
  }
  const draw = (t) => {
    const wob = Math.sin(t / 700) * 18;
    const bg = g.createLinearGradient(0, 0, 1280, 960);
    bg.addColorStop(0, '#cdb9a3'); bg.addColorStop(1, '#8c7a6a');
    g.fillStyle = bg; g.fillRect(0, 0, 1280, 960);
    g.fillStyle = '#e9e2d6'; g.fillRect(900, 80, 260, 520);
    g.fillStyle = '#7d1f24'; g.beginPath(); g.ellipse(640 + wob, 1020, 420, 300, 0, 0, 7); g.fill();
    g.fillStyle = '#2b1d17'; g.beginPath(); g.ellipse(640 + wob, 430, 230, 280, 0, 0, 7); g.fill();
    g.fillStyle = '#e8b9a0'; g.beginPath(); g.ellipse(640 + wob, 480, 170, 210, 0, 0, 7); g.fill();
    g.fillStyle = '#3a2a22'; g.beginPath(); g.arc(580 + wob, 470, 13, 0, 7); g.arc(700 + wob, 470, 13, 0, 7); g.fill();
    g.strokeStyle = '#a5414a'; g.lineWidth = 8; g.beginPath(); g.arc(640 + wob, 560, 45, 0.5, 2.6); g.stroke();
    cam.demoRaf = requestAnimationFrame(draw);
  };
  cam.demoRaf = requestAnimationFrame(draw);
}
function cropRect(vw, vh, A) {
  let sw, sh;
  if (vw / vh > A) { sh = vh; sw = vh * A; } else { sw = vw; sh = vw / A; }
  return { sx: (vw - sw) / 2, sy: (vh - sh) / 2, sw, sh };
}

// 찍기 전 화면 — 준비가 다 되면 저장 사진과 똑같은 과정(RVM 오려내기 → 피부 → 배경 합성 → 색감)으로 보여줌
const live = { running: false, gen: 0, person: newCanvas(2, 2), frame: newCanvas(2, 2) };
function startLive() { stopLive(); step('카메라화면', true); }   // 후보정 방식: 찍을 때는 카메라 화면만 보여줌
function stopLive() {
  live.running = false;
  viewport.classList.remove('live-on');
  try { if (AI.resetLive && window.tf) AI.resetLive(); } catch (e) { /* 무시 */ }
}
async function runLive(gen) {
  while (live.running && live.gen === gen) {
    await new Promise((r) => requestAnimationFrame(r));
    if (!live.running || live.gen !== gen) break;
    if (viewport.classList.contains('show-captured')) continue;
    const s = source();
    if (!s.w || !s.h) continue;
    const full = SAFE < 1 && AI.state === 'ready' && (state.bg === 'off' || AI.matte === 'ready') && PB.toneReady(state.tone);
    try {
      if (full) { step('미리보기:고화질', true); await drawFull(s, gen); } else { step('미리보기:가벼움', true); drawQuick(s); }
    } catch (e) { console.warn('live frame failed', e); drawQuick(s); }
  }
}
async function drawFull(s, gen) {
  const A = layout().A, r = cropRect(s.w, s.h, A), [W, H] = PB.LIVE_SIZE(A);
  const f = live.frame;
  if (f.width !== W || f.height !== H) { f.width = W; f.height = H; }
  const g = f.getContext('2d', { willReadFrequently: true });
  g.save();
  if (state.facing === 'user') { g.translate(W, 0); g.scale(-1, 1); }
  g.drawImage(s.el, r.sx, r.sy, r.sw, r.sh, 0, 0, W, H);
  g.restore();
  const fr = await AI.liveFrame(f, state.bg !== 'off');
  const out = PB.applyTone(withProps(PB.compose(fr, bgColor(), state.beauty), fr.faces, performance.now(), state.idx, true), state.tone, W);
  if (live.gen !== gen || viewport.classList.contains('show-captured')) return;
  if (liveCv.width !== W || liveCv.height !== H) { liveCv.width = W; liveCv.height = H; }
  liveCv.getContext('2d').drawImage(out, 0, 0);
  viewport.classList.add('live-on');
}
// 아직 준비 중일 때 쓰는 가벼운 미리보기 (MediaPipe + 색감표만)
function drawQuick(s) {
  const swap = SAFE < 3 && state.bg !== 'off' && AI.state === 'ready';
  const toned = PB.toneReady(state.tone);
  const on = swap || toned;
  viewport.classList.toggle('live-on', on);
  if (!on) return;
  const A = layout().A, r = cropRect(s.w, s.h, A);
  const dw = Math.round(Math.min(r.sw, 640)), dh = Math.round(dw / A);
  if (liveCv.width !== dw || liveCv.height !== dh) { liveCv.width = dw; liveCv.height = dh; }
  const g = liveCv.getContext('2d', { willReadFrequently: true });
  const mirror = state.facing === 'user';
  const mask = swap ? AI.liveMask(s.el, s.w, s.h) : null;
  if (mask) {
    g.drawImage(PB.backdrop(bgColor(), dw, dh), 0, 0);
    const p = live.person;
    if (p.width !== dw || p.height !== dh) { p.width = dw; p.height = dh; }
    const pg = p.getContext('2d');
    pg.save();
    pg.globalCompositeOperation = 'copy';
    if (mirror) { pg.translate(dw, 0); pg.scale(-1, 1); }
    pg.drawImage(s.el, r.sx, r.sy, r.sw, r.sh, 0, 0, dw, dh);
    pg.globalCompositeOperation = 'destination-in';
    const kx = mask.width / s.w, ky = mask.height / s.h;
    pg.drawImage(mask, r.sx * kx, r.sy * ky, r.sw * kx, r.sh * ky, 0, 0, dw, dh);
    pg.restore();
    g.drawImage(p, 0, 0);
  } else {
    g.save(); if (mirror) { g.translate(dw, 0); g.scale(-1, 1); }
    g.drawImage(s.el, r.sx, r.sy, r.sw, r.sh, 0, 0, dw, dh); g.restore();
  }
  if (toned) {
    const img = g.getImageData(0, 0, dw, dh);
    if (PB.liveTone(img, state.tone)) g.putImageData(img, 0, 0);
  }
}

function captureRaw() {
  const s = source();
  if (!s.w || !s.h) return null;
  const A = layout().A, r = cropRect(s.w, s.h, A);
  const [outW, outH] = PB.RAW_SIZE(A);
  const cv = newCanvas(outW, outH), g = cv.getContext('2d');
  g.imageSmoothingQuality = 'high';
  if (state.facing === 'user') { g.translate(outW, 0); g.scale(-1, 1); }
  g.drawImage(s.el, r.sx, r.sy, r.sw, r.sh, 0, 0, outW, outH);
  return cv;
}

// ---------------------------------------------------------------- 소리
let actx = null;
function audio() {
  try {
    if (!actx) { const AC = window.AudioContext || window.webkitAudioContext; if (AC) actx = new AC(); }
    if (actx && actx.state === 'suspended') actx.resume();
  } catch (e) { actx = null; }
  return actx;
}
function beep(freq, len = 0.14) {
  const a = audio(); if (!a) return;
  const o = a.createOscillator(), gn = a.createGain(), t = a.currentTime;
  o.type = 'sine'; o.frequency.value = freq;
  gn.gain.setValueAtTime(0.0001, t);
  gn.gain.exponentialRampToValueAtTime(0.18, t + 0.01);
  gn.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(gn); gn.connect(a.destination); o.start(t); o.stop(t + len + 0.02);
}
function shutterSound() {
  const a = audio(); if (!a) return;
  const len = 0.12, buf = a.createBuffer(1, Math.round(a.sampleRate * len), a.sampleRate), ch = buf.getChannelData(0);
  for (let i = 0; i < ch.length; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / ch.length, 3);
  const src = a.createBufferSource(), gn = a.createGain();
  gn.gain.value = 0.35; src.buffer = buf; src.connect(gn); gn.connect(a.destination); src.start();
}

// ---------------------------------------------------------------- 색감 입히기 (colors.js)
// 한 컷 = AI 보정·배경 → 색감. 만든 건 기억해 두고 다시 씀
function withProps(base, faces, t, cellIndex, live, fr) {
  // 그 프레임에 정해진 얼굴 소품 + 눈/꽃잎 (색감보다 먼저 그려서 같은 색으로 어우러지게)
  const fx = PB.frameFx(theme().id, fr || frame(), cellIndex, state.seed, layout().n, live);
  if (!fx.props.length && !fx.particles) return base;
  const out = newCanvas(base.width, base.height), g = out.getContext('2d');
  g.drawImage(base, 0, 0);
  PB.drawProps(g, faces || [], fx.props);
  PB.drawParticles(g, out.width, out.height, fx.particles, t || 0);
  return out;
}
function shot(photo, color, fr) {
  const base = PB.compose(photo, color === undefined ? bgColor(fr) : color, state.beauty);
  const f = fr || frame(), key = theme().id + '|' + f.id + '|' + state.seed;
  base._p = base._p || new Map();
  if (!base._p.has(key)) base._p.set(key, withProps(base, photo.faces, photo.t, state.photos.indexOf(photo), false, f));
  return base._p.get(key);
}
function graded(photo, toneId, maxW, color, fr) {
  const src = shot(photo, color, fr);
  const w = Math.min(src.width, Math.ceil(maxW / 50) * 50);
  src._g = src._g || new Map();
  const key = PB.toneKey(toneId) + '|' + w;
  if (src._g.has(key)) return src._g.get(key);
  const out = PB.applyTone(src, toneId, w);
  if (PB.toneReady(toneId)) src._g.set(key, out);   // 색감표가 아직이면 기억하지 않음
  return out;
}

// ---------------------------------------------------------------- ① 시작
$$('.layout-opt').forEach((b) => b.addEventListener('click', () => {
  $$('.layout-opt').forEach((x) => x.classList.toggle('selected', x === b));
  state.layout = b.dataset.layout;
}));
$$('#timer-chips .chip').forEach((b) => b.addEventListener('click', () => {
  $$('#timer-chips .chip').forEach((x) => x.classList.toggle('selected', x === b));
  state.timer = +b.dataset.timer;
}));
$('#btn-start').addEventListener('click', async () => {
  audio();
  state.seed = Math.floor(Math.random() * 1e9);
  state.titleEdited = false;
  state.photos = [];
  if (AI.prefetchBig) AI.prefetchBig();
  await goPick();
});
// 찍기 전에 프레임 고르기 (실제 포토부스처럼) — 사람 자리는 회색 실루엣으로
function placeholder(A, color) {
  const w = 480, h = Math.round(w / A), cv = newCanvas(w, h), g = cv.getContext('2d');
  g.fillStyle = color || '#f2efea'; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(120,112,104,0.28)';
  const cx = w / 2, hr = Math.min(w, h) * 0.17, cy = h * 0.42;
  g.beginPath(); g.ellipse(cx, cy, hr * 0.82, hr, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(cx, h * 1.02, hr * 2.3, hr * 1.9, 0, Math.PI, Math.PI * 2); g.fill();
  return cv;
}
function renderPick(f, scale) {
  const L = layout(), ph = placeholder(L.A, bgColor(f) || '#f2efea');
  return PB.drawFrame({
    L, frame: f, scale, images: Array(L.n).fill(ph),
    faceBoxes: Array(L.n).fill([{ cx: 0.5, cy: 0.45, w: 0.28, top: 0.25 }]),
    title: f.titleDefault || theme().title, date: state.date, seed: state.seed,
  });
}
async function goPick() {
  show('screen-pick');
  setBusy(true, '프레임을 준비하는 중…');
  await Promise.all([ensureFonts(), PB.frameEmoji(theme().id)]);
  await nextFrame();
  const grid = $('#pick-grid'), L = layout();
  grid.innerHTML = '';
  frames().forEach((f, i) => {
    const b = document.createElement('button');
    b.className = 'frame-opt' + (i === state.frame ? ' selected' : '');
    b.appendChild(renderPick(f, (L.H > 2000 ? 150 : 220) / L.W));
    const fx = f.props || f.propsPick ? ' · 소품' : f.particles ? ' · 효과' : '';
    b.insertAdjacentHTML('beforeend', '<span>' + f.name + (f.random ? ' 🎲' : '') + '<small>' + fx + '</small></span>');
    b.addEventListener('click', () => {
      state.frame = i;
      grid.querySelectorAll('.frame-opt').forEach((x) => x.classList.toggle('selected', x === b));
    });
    grid.appendChild(b);
  });
  setBusy(false);
}
$('#btn-pick-back').addEventListener('click', () => show('screen-start'));
$('#btn-pick-go').addEventListener('click', () => {
  const L = layout();
  state.photos = new Array(L.n).fill(null);
  state.idx = 0;
  document.documentElement.style.setProperty('--aspect', L.A);
  $('#shot-total').textContent = L.n;
  buildThumbs();
  show('screen-shoot');
  renderShot();
  updateBgBtn();
  startCamera();
});

// ---------------------------------------------------------------- ② 촬영
function buildThumbs() {
  const wrap = $('#thumbs');
  wrap.innerHTML = '';
  state.photos.forEach((_, i) => {
    const t = document.createElement('button');
    t.className = 'thumb';
    t.setAttribute('aria-label', `${i + 1}번째 사진`);
    t.addEventListener('click', () => { if (!state.busy) { state.idx = i; renderShot(); } });
    wrap.appendChild(t);
  });
}
function renderShot() {
  const i = state.idx;
  $('#shot-num').textContent = i + 1;
  [...$('#thumbs').children].forEach((t, k) => {
    const p = state.photos[k];
    t.classList.toggle('filled', !!p);
    t.classList.toggle('current', k === i);
    t.innerHTML = p && p.url ? `<img src="${p.url}" alt="">` : '';
  });
  const photo = state.photos[i];
  viewport.classList.toggle('show-captured', !!photo);
  if (photo && photo.url) $('#captured').src = photo.url;
  $('#btn-shutter').hidden = !!photo;
  $('#after-shot').hidden = !photo;
  $('#btn-next').textContent = state.photos.every(Boolean) ? '보정 고르기 →' : '다음 →';
}
function nextEmpty(from) {
  const n = state.photos.length;
  for (let k = 1; k < n; k++) { const j = (from + k) % n; if (!state.photos[j]) return j; }
  return -1;
}
function previewUrl(photo) {
  return graded(photo, state.tone, 900).toDataURL('image/jpeg', 0.85);
}
async function shoot() {
  if (state.busy) return;
  audio();
  state.busy = true;
  $('#btn-shutter').disabled = true;
  const cd = $('#countdown');
  for (let n = state.timer; n > 0; n--) {
    cd.textContent = n;
    cd.classList.remove('tick'); void cd.offsetWidth; cd.classList.add('tick');
    beep(n === 1 ? 1046 : 784);
    await sleep(1000);
  }
  cd.textContent = '';
  const raw = captureRaw();
  shutterSound();
  const fl = $('#flash'); fl.classList.remove('go'); void fl.offsetWidth; fl.classList.add('go');
  if (!raw) {
    state.busy = false; $('#btn-shutter').disabled = false;
    camMsg('사진을 찍지 못했어요. 카메라가 켜졌는지 확인해 주세요.', true);
    return;
  }
  const photo = { raw, t: performance.now() };
  state.photos[state.idx] = photo;
  photo.url = raw.toDataURL('image/jpeg', 0.8);
  step('찰칵' + (state.idx + 1));
  state.busy = false;
  $('#btn-shutter').disabled = false;
  renderShot();
}
$('#btn-shutter').addEventListener('click', shoot);
$('#btn-retake').addEventListener('click', () => { if (!state.busy) { state.photos[state.idx] = null; renderShot(); } });
$('#btn-next').addEventListener('click', () => {
  if (state.busy) return;
  const j = nextEmpty(state.idx);
  if (j === -1 && state.photos.every(Boolean)) { goTone(); return; }
  state.idx = j === -1 ? state.photos.findIndex((p) => !p) : j;
  renderShot();
});
$('#btn-flip').addEventListener('click', () => {
  if (state.busy) return;
  state.facing = state.facing === 'user' ? 'environment' : 'user';
  startCamera();
});
$('#btn-cam-retry').addEventListener('click', startCamera);
$('#btn-home').addEventListener('click', () => {
  if (state.busy) return;
  if (state.photos.some(Boolean) && !confirm('처음으로 돌아갈까요? 찍은 사진은 지워져요.')) return;
  stopCamera();
  show('screen-start');
});
function updateBgBtn() {
  const b = $('#btn-bg'), l = $('#bg-label');
  const on = state.bg !== 'off';
  b.classList.toggle('on', on && AI.state === 'ready');
  b.classList.toggle('wait', AI.state === 'loading' || AI.state === 'idle');
  l.textContent = AI.state === 'error' ? '배경 바꾸기를 쓸 수 없어요'
    : AI.state !== 'ready' ? (on ? '배경 바꾸기 준비 중…' : '배경 바꾸기 꺼짐')
    : on ? '배경 바꾸기 켜짐' : '배경 바꾸기 꺼짐';
}
$('#btn-bg').addEventListener('click', () => {
  if (AI.state === 'error') return;
  if (state.bg === 'off') state.bg = state.lastBg; else { state.lastBg = state.bg; state.bg = 'off'; }
  updateBgBtn();
  syncSegs();
});
AI.on(updateBgBtn);

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && $('#screen-shoot').classList.contains('active')) startCamera();
});

// ---------------------------------------------------------------- ③ 보정 고르기
function syncSegs() {
  $$('#seg-beauty button').forEach((b) => b.classList.toggle('selected', b.dataset.beauty === state.beauty));
  $$('#seg-bg button').forEach((b) => b.classList.toggle('selected', b.dataset.bg === state.bg));
}
async function goTone() {
  stopCamera();
  const need = state.photos.filter((p) => !p.analyzed);
  if (need.length && AI.state !== 'error') {
    const first = AI.state !== 'ready';
    setBusy(true, first ? 'AI를 준비하는 중이에요…\n(처음 한 번은 1분쯤 걸려요)' : 'AI를 준비하는 중이에요…');
    await sleep(300);   // 카메라가 쓰던 메모리가 비워질 시간
    await AI.load();
    if (AI.matte === 'loading') await Promise.race([AI.mattePromise, sleep(90000)]);
    if (PB.usesBig && PB.usesBig()) {
      // 고화질 AI: 처음 한 번은 약 88MB를 받아요 (받는 중이면 진행률 표시)
      const name = PB.MATTE_OPTS.engine === 'vote' ? 'ormbg' : PB.MATTE_OPTS.engine;
      let done = false;
      const p = AI.loadBig(name).then(() => { done = true; }, () => { done = true; });
      while (!done) {
        const pct = Math.round((AI.bigProg || 0) * 100);
        setBusy(true, pct > 0 && pct < 100 ? `고화질 AI를 받는 중이에요… ${pct}%\n(처음 한 번만, 약 ${PB.BIG_MODELS[name].mb}MB)` : '고화질 AI를 준비하는 중이에요…');
        await sleep(250);
      }
      await p;
    }
    step('보정시작');
    for (let k = 0; k < need.length; k++) {
      setBusy(true, need.length > 1 ? `사진 ${k + 1} / ${need.length}\n보정하는 중이에요…` : '사진을 보정하는 중이에요…');
      await nextFrame();
      await AI.analyze(need[k]);
      step('보정' + (k + 1));
      await sleep(60);
    }
  }
  if (!TONES.every((t) => PB.toneReady(t.id))) {
    setBusy(true, '색감을 준비하는 중이에요…');
    await PB.loadAllTones();
  }
  setBusy(false);
  show('screen-tone');
  syncSegs();
  await refreshTone();
}
async function refreshTone() {
  setBusy(true, '보정하는 중…');
  await nextFrame();
  buildToneGrid();
  drawPreview('#tone-preview');
  setBusy(false);
}
function buildToneGrid() {
  const grid = $('#tone-grid');
  grid.innerHTML = '';
  const first = state.photos[0];
  TONES.forEach((t) => {
    const b = document.createElement('button');
    b.className = 'tone-opt' + (t.id === state.tone ? ' selected' : '');
    const cv = newCanvas(200, 200), g = cv.getContext('2d');
    const src = graded(first, t.id, 340), side = Math.min(src.width, src.height);
    g.drawImage(src, (src.width - side) / 2, (src.height - side) / 2, side, side, 0, 0, 200, 200);
    b.appendChild(cv);
    b.insertAdjacentHTML('beforeend', `<b>${t.name}</b><small>${t.sub}</small>`);
    b.addEventListener('click', async () => {
      state.tone = t.id;
      grid.querySelectorAll('.tone-opt').forEach((x) => x.classList.toggle('selected', x === b));
      await nextFrame();
      drawPreview('#tone-preview');
    });
    grid.appendChild(b);
  });
}
$$('#seg-beauty button').forEach((b) => b.addEventListener('click', () => { state.beauty = b.dataset.beauty; syncSegs(); refreshTone(); }));
$$('#seg-bg button').forEach((b) => b.addEventListener('click', () => {
  if (b.dataset.bg !== 'off' && AI.state === 'error') return;
  state.bg = b.dataset.bg;
  if (state.bg !== 'off') state.lastBg = state.bg;
  syncSegs(); updateBgBtn(); refreshTone();
}));
$('#btn-tone-back').addEventListener('click', () => { show('screen-shoot'); renderShot(); startCamera(); });
$('#btn-to-frame').addEventListener('click', goFrame);

// ---------------------------------------------------------------- ④ 프레임
let fontsReady = null;
function ensureFonts() {
  if (!fontsReady) fontsReady = Promise.race([Promise.all(PB.FONT_LOADS.map((f) => document.fonts.load(f).catch(() => {}))), sleep(3000)]);
  return fontsReady;
}
const frames = () => PB.FRAMES[theme().id] || [];
const frame = () => frames()[state.frame] || frames()[0];
// 사진 속 얼굴 위치 (0~1 비율) — 왕관·이름표 같은 장식을 얼굴 근처에 놓을 때 씀
function faceBoxes(photo) {
  if (!photo || !photo.faces) return [];
  const W = photo.raw.width, H = photo.raw.height;
  return photo.faces.map((f) => {
    const w = Math.hypot(f[454].x - f[234].x, f[454].y - f[234].y);
    return { cx: (f[234].x + f[454].x) / 2 / W, cy: f[4].y / H, w: w / W, top: f[10].y / H };
  });
}
function renderFrame(scale, fr) {
  const L = layout(), f = fr || frame();
  const cw = ((L.W - 2 * L.side) / L.cols) * scale * 1.1;
  return PB.drawFrame({
    L, frame: f, scale,
    images: state.photos.map((p) => (p ? graded(p, state.tone, cw, bgColor(f), f) : null)),
    faceBoxes: state.photos.map(faceBoxes),
    title: state.titleEdited ? state.title : (f.titleDefault || theme().title),
    date: state.date, seed: state.seed,
  });
}
let framesFor = null;
function buildFrameGrid() {
  const key = theme().id + '|' + state.layout + '|' + state.tone + '|' + state.bg + '|' + state.photos.filter(Boolean).length;
  const grid = $('#frame-grid');
  if (framesFor !== key) {
    framesFor = key;
    grid.innerHTML = '';
    const L = layout(), sc = 150 / L.W;
    frames().forEach((f, i) => {
      const b = document.createElement('button');
      b.className = 'frame-opt';
      b.appendChild(renderFrame(sc, f));
      b.insertAdjacentHTML('beforeend', '<span>' + f.name + '</span>');
      b.addEventListener('click', () => {
        state.frame = i;
        markFrame();
        if (!state.titleEdited) $('#in-title').value = f.titleDefault || theme().title;
        schedulePreview();
      });
      grid.appendChild(b);
    });
  }
  markFrame();
}
function markFrame() {
  $$('#frame-grid .frame-opt').forEach((x, i) => x.classList.toggle('selected', i === state.frame));
  $('#btn-reroll').hidden = !frame().random;
}
async function goFrame() {
  show('screen-frame');
  setBusy(true, '프레임을 준비하는 중…');
  await Promise.all([ensureFonts(), PB.frameEmoji(theme().id)]);
  await nextFrame();
  $('#btn-reroll').hidden = !frame().random;
  $('#in-title').value = state.titleEdited ? state.title : (frame().titleDefault || theme().title);
  $('#in-date').value = state.date;
  setBusy(false);
  schedulePreview();
}
let queued = false;
function schedulePreview() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => { queued = false; drawPreview('#frame-preview'); });
}
function drawPreview(sel) {
  const L = layout();
  const out = renderFrame(L.H > 2000 ? 0.32 : 0.5);
  const cv = $(sel);
  cv.width = out.width; cv.height = out.height;
  cv.getContext('2d').drawImage(out, 0, 0);
}
$('#in-title').addEventListener('input', (e) => { state.title = e.target.value; state.titleEdited = true; schedulePreview(); });
$('#in-date').addEventListener('input', (e) => { state.date = e.target.value; schedulePreview(); });
$('#btn-reroll').addEventListener('click', () => { state.seed = Math.floor(Math.random() * 1e9); schedulePreview(); });
$('#btn-frame-back').addEventListener('click', () => { show('screen-tone'); syncSegs(); refreshTone(); });

$('#btn-make').addEventListener('click', async () => {
  setBusy(true, '사진을 만드는 중…');
  await ensureFonts();
  await nextFrame();
  const cv = renderFrame(1);
  const blob = await new Promise((r) => cv.toBlob(r, 'image/jpeg', 0.93));
  if (state.finalUrl) URL.revokeObjectURL(state.finalUrl);
  state.finalBlob = blob;
  state.finalUrl = URL.createObjectURL(blob);
  $('#done-img').src = state.finalUrl;
  setBusy(false);
  show('screen-done');
});

// ---------------------------------------------------------------- ⑤ 완성 · 저장
function fileName() {
  const d = new Date(), p = (v) => String(v).padStart(2, '0');
  return `wooya_film-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}.jpg`;
}
function downloadFallback() {
  const a = document.createElement('a');
  a.href = state.finalUrl; a.download = fileName();
  document.body.appendChild(a); a.click(); a.remove();
}
$('#btn-save').addEventListener('click', async () => {
  if (!state.finalBlob) return;
  const file = new File([state.finalBlob], fileName(), { type: 'image/jpeg' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file] }); }
    catch (e) { if (e && e.name !== 'AbortError') downloadFallback(); }
  } else downloadFallback();
});
$('#btn-edit-again').addEventListener('click', goFrame);
$('#btn-restart').addEventListener('click', () => { state.photos = []; show('screen-start'); });

// ---------------------------------------------------------------- 시작
buildThemeList();
applyTheme(0);
ensureFonts();
// AI와 색감표는 다 찍은 뒤(보정 단계)에 켜요 — 찍는 동안 폰 메모리를 비워 두려고
})();
