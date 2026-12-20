'use strict';
// =====================================================================
//  AI: 사람 오려내기(배경 바꾸기) · 얼굴 찾기 · 피부/얼굴형 보정
//  모델은 처음 한 번 인터넷에서 받고, 계산은 전부 기기 안에서 해요.
//
//  참고한 오픈소스
//  - 사람 오려내기: Robust Video Matting (PeterL1n/RobustVideoMatting, GPL-3.0)
//    + 합성: 빛 번짐(light wrap)·바닥 그림자·공통 질감 (합성 실무 기법)
//  - 피부: gpupixel BeautyFace(Apache-2.0)·MagicCamera·GPUImageBeautify 방식의
//    국소 평균/분산(Lee) 필터 + 모공 되살리기 + 로그 곡선 밝히기
//  - 얼굴형: gpupixel FaceReshape(Apache-2.0)의 턱선·눈 변형을 부드러운 커널로
// =====================================================================
(function () {
const PB = window.PB;
const newCanvas = PB.newCanvas;
const VER = '1.5.0';
const BASE = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VER}`;
const SEG_MODEL = 'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite';
const FACE_MODEL = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/latest/face_landmarker.task';
const TF_URL = 'https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js';
const TF_GPU_URL = 'https://cdn.jsdelivr.net/npm/@tensorflow/tfjs-backend-webgpu@4.22.0/dist/tf-backend-webgpu.min.js';
// 오려내기 모델 사본 (Robust Video Matting, GPL-3.0 — 원본: peterl1n.github.io/RobustVideoMatting)
const RVM_URL = new URL('assets/rvm/model.json', location.href).href;

// 찍은 사진 크기 (RVM이 32의 배수를 좋아함)
PB.RAW_SIZE = (A) => (A >= 1 ? [1408, 1056] : [1056, 1408]);

const AI = PB.AI = { state: 'idle', matte: 'idle', live: null, still: null, face: null, rvm: null, listeners: [] };
function notify() { AI.listeners.forEach((f) => f(AI.state)); }
AI.on = (f) => AI.listeners.push(f);

const SAFE = (window.WF && WF.safe) || 0;
const step = (s) => window.WF && WF.step(s, true);
async function create(Cls, fs, opts) {
  if (SAFE >= 2) return await Cls.createFromOptions(fs, { ...opts, baseOptions: { ...opts.baseOptions, delegate: 'CPU' } });
  try {
    return await Cls.createFromOptions(fs, { ...opts, baseOptions: { ...opts.baseOptions, delegate: 'GPU' } });
  } catch (e) {
    return await Cls.createFromOptions(fs, { ...opts, baseOptions: { ...opts.baseOptions, delegate: 'CPU' } });
  }
}
function loadScript(src) {
  return new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = src; s.async = true; s.onload = res; s.onerror = rej;
    document.head.appendChild(s);
  });
}
AI.load = function () {
  if (AI.promise) return AI.promise;
  AI.state = 'loading'; notify();
  AI.promise = (async () => {
    step('AI받는중');
    const m = AI.mp = await import(`${BASE}/vision_bundle.mjs`);
    const fs = AI.fs = await m.FilesetResolver.forVisionTasks(`${BASE}/wasm`);
    AI.face = await create(m.FaceLandmarker, fs, { baseOptions: { modelAssetPath: FACE_MODEL }, runningMode: 'IMAGE', numFaces: 6 });
    AI.faceLive = await create(m.FaceLandmarker, fs, { baseOptions: { modelAssetPath: FACE_MODEL }, runningMode: 'VIDEO', numFaces: 6 });
    const warm = newCanvas(96, 96);
    warm.getContext('2d').fillRect(0, 0, 96, 96);
    try { AI.face.detect(warm); } catch (e) { /* 무시 */ }
    AI.state = 'ready'; notify();
    step('AI준비끝');
    loadMatte().then(() => { if (AI.matte !== 'ready' && !PB.usesBig()) AI.need('still'); });   // 큰 AI만 쓰는 아이폰은 메모리 아끼려고 안 받음
  })().catch((e) => { console.warn('AI load failed', e); AI.state = 'error'; notify(); });
  return AI.promise;
};

// ---------------------------------------------------------------- RVM (머리카락까지 오려내는 모델)
// WebGPU가 있는 기기(iOS 26 이상 사파리 등)에서만 씀. 없으면 MediaPipe로 대신해요.
// 사람 영역 모델(MediaPipe) — 필요할 때만 만들어요
const SEG_OPTS = { baseOptions: { modelAssetPath: SEG_MODEL }, outputConfidenceMasks: true, outputCategoryMask: false };
AI.need = function (which) {
  const key = which + 'P';
  if (AI[key]) return AI[key];
  return (AI[key] = (async () => {
    if (AI.state !== 'ready') await AI.load();
    AI[which] = await create(AI.mp.ImageSegmenter, AI.fs, { ...SEG_OPTS, runningMode: which === 'live' ? 'VIDEO' : 'IMAGE' });
    step(which === 'live' ? '가벼운분리준비' : '사진분리준비');
  })().catch((e) => { console.warn('segmenter failed', e); }));
};
function loadMatte() {
  if (AI.mattePromise) return AI.mattePromise;
  const eng = PB.MATTE_OPTS && PB.MATTE_OPTS.engine;
  if (!('gpu' in navigator) || !(eng === 'rvm' || eng === 'vote')) { AI.matte = 'unsupported'; return (AI.mattePromise = Promise.resolve()); }
  AI.matte = 'loading';
  step('정밀분리받는중');
  AI.mattePromise = (async () => {
    if (!window.tf) await loadScript(TF_URL);
    await loadScript(TF_GPU_URL);
    const ok = await tf.setBackend('webgpu');
    if (!ok) throw new Error('webgpu backend unavailable');
    await tf.ready();
    AI.rvm = await tf.loadGraphModel(RVM_URL);
    step('정밀분리준비운동');
    await runRVM(newCanvas(...PB.LIVE_SIZE(4 / 3)), 1);   // 준비 운동은 작은 크기 하나만 (메모리 절약)
    AI.matte = 'ready';
    step('정밀분리준비끝');
  })().catch((e) => { console.warn('RVM failed, using MediaPipe', e); AI.matte = 'error'; });
  return AI.mattePromise;
}
async function runRVM(cv, iters = 2, ds = 0.5) {
  const px = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height);
  const src = tf.tidy(() => tf.browser.fromPixels(px).toFloat().div(255).expandDims(0));
  const dsr = tf.scalar(ds);
  let rec = [tf.scalar(0), tf.scalar(0), tf.scalar(0), tf.scalar(0)], fgr = null, pha = null;
  for (let i = 0; i < iters; i++) {
    const out = await AI.rvm.executeAsync(
      { src, r1i: rec[0], r2i: rec[1], r3i: rec[2], r4i: rec[3], downsample_ratio: dsr },
      ['fgr', 'pha', 'r1o', 'r2o', 'r3o', 'r4o']);
    tf.dispose([fgr, pha, ...rec].filter(Boolean));
    [fgr, pha, ...rec] = out;
  }
  const alpha = await pha.data(), fg = await fgr.data();
  tf.dispose([src, dsr, fgr, pha, ...rec]);
  return { alpha, fg };
}

// ---------------------------------------------------------------- 도우미
function writeAlpha(cv, arr, w, h, lo = 0.38, span = 0.42) {
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; cv._id = null; }
  const g = cv.getContext('2d');
  const id = cv._id || (cv._id = g.createImageData(w, h));
  const d = id.data;
  for (let i = 0, j = 3; i < arr.length; i++, j += 4) {
    let v = (arr[i] - lo) / span;
    v = v < 0 ? 0 : v > 1 ? 1 : v;
    d[j] = v * v * (3 - 2 * v) * 255;
  }
  g.putImageData(id, 0, 0);
}
function blurCanvas(src, radius) {
  const f = Math.max(1, radius);
  const w = Math.max(1, Math.round(src.width / f)), h = Math.max(1, Math.round(src.height / f));
  const small = newCanvas(w, h), sg = small.getContext('2d');
  sg.imageSmoothingQuality = 'high';
  sg.drawImage(src, 0, 0, w, h);
  const out = newCanvas(src.width, src.height), og = out.getContext('2d');
  og.imageSmoothingQuality = 'high';
  og.drawImage(small, 0, 0, src.width, src.height);
  return out;
}
PB.blurCanvas = blurCanvas;

// 빠른 상자 흐림(반지름과 무관하게 O(N)). 3번 돌리면 가우시안에 가까움 (σ ≈ r)
function boxPass(src, dst, w, h, r, horiz) {
  const n = horiz ? w : h, m = horiz ? h : w, step = horiz ? 1 : w, lstep = horiz ? w : 1;
  const inv = 1 / (2 * r + 1);
  for (let j = 0; j < m; j++) {
    const base = j * lstep;
    let acc = 0;
    for (let k = -r; k <= r; k++) acc += src[base + Math.min(n - 1, Math.max(0, k)) * step];
    for (let i = 0; i < n; i++) {
      dst[base + i * step] = acc * inv;
      const add = Math.min(n - 1, i + r + 1), sub = Math.max(0, i - r);
      acc += src[base + add * step] - src[base + sub * step];
    }
  }
}
function blurF(arr, w, h, r, passes = 3) {
  r = Math.max(1, Math.round(r));
  const a = Float32Array.from(arr), tmp = new Float32Array(arr.length);
  for (let p = 0; p < passes; p++) { boxPass(a, tmp, w, h, r, true); boxPass(tmp, a, w, h, r, false); }
  return a;
}
const smooth01 = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };

// ---------------------------------------------------------------- 실시간 미리보기용 (MediaPipe)
const live = { small: newCanvas(384, 288), mask: newCanvas(384, 288), last: 0 };
AI.liveMask = function (src, vw, vh) {
  if (!AI.live) { AI.need('live'); return null; }
  if (AI.state !== 'ready' || !vw || !vh) return null;
  const sw = 384, sh = Math.round((384 * vh) / vw);
  if (live.small.width !== sw || live.small.height !== sh) { live.small.width = sw; live.small.height = sh; }
  live.small.getContext('2d').drawImage(src, 0, 0, sw, sh);
  let ts = performance.now();
  if (ts <= live.last) ts = live.last + 1;
  live.last = ts;
  let ok = false;
  try {
    AI.live.segmentForVideo(live.small, ts, (r) => {
      const m = r.confidenceMasks && r.confidenceMasks[0];
      if (!m) return;
      // 미리보기는 테두리를 부드럽게 + 앞 화면과 섞어서 깜빡임 줄이기
      const a = m.getAsFloat32Array();
      if (!live.prev || live.prev.length !== a.length) live.prev = Float32Array.from(a);
      const pv = live.prev;
      for (let i = 0; i < a.length; i++) pv[i] = pv[i] * 0.45 + a[i] * 0.55;
      writeAlpha(live.mask, pv, m.width, m.height, 0.3, 0.45);
      ok = true;
    });
  } catch (e) { console.warn(e); }
  return ok ? live.mask : null;
};

// ---------------------------------------------------------------- 찍기 전 화면도 저장 사진과 같은 과정으로
// RVM은 원래 동영상용이라 앞 화면의 기억(rec)을 이어 쓰면 더 안정적이에요.
PB.LIVE_SIZE = (A) => (A >= 1 ? [640, 480] : [480, 640]);
PB.LIVE_DS = 0.8;   // 미리보기 안쪽 해상도를 저장 사진과 비슷하게 (맥 시험: 초당 약 7장)
let liveRec = null, liveTs = 0;
AI.resetLive = function () { if (liveRec) { tf.dispose(liveRec); liveRec = null; } };
AI.liveFrame = async function (cv, wantMatte) {
  const W = cv.width, H = cv.height, frame = { raw: cv, alpha: null, fg: null, faces: [], analyzed: true };
  let ts = performance.now(); if (ts <= liveTs) ts = liveTs + 1; liveTs = ts;
  if (AI.state === 'ready') {
    try {
      const res = AI.faceLive.detectForVideo(cv, ts);
      frame.faces = (res.faceLandmarks || []).map((l) => l.map((p) => ({ x: p.x * W, y: p.y * H })));
    } catch (e) { /* 얼굴 못 찾으면 보정 없이 */ }
  }
  if (wantMatte && AI.matte === 'ready') {
    const px = cv.getContext('2d').getImageData(0, 0, W, H);
    const src = tf.tidy(() => tf.browser.fromPixels(px).toFloat().div(255).expandDims(0));
    const dsr = tf.scalar(PB.LIVE_DS || 0.5);
    if (!liveRec || liveRec._w !== W) { AI.resetLive(); liveRec = [tf.scalar(0), tf.scalar(0), tf.scalar(0), tf.scalar(0)]; liveRec._w = W; }
    const out = await AI.rvm.executeAsync(
      { src, r1i: liveRec[0], r2i: liveRec[1], r3i: liveRec[2], r4i: liveRec[3], downsample_ratio: dsr },
      ['fgr', 'pha', 'r1o', 'r2o', 'r3o', 'r4o']);
    tf.dispose([src, dsr, ...liveRec]);
    const [fgr, pha, ...rec] = out;
    liveRec = rec; liveRec._w = W;
    const alpha = await pha.data(), fg = await fgr.data();
    tf.dispose([fgr, pha]);
    for (let i = 0; i < alpha.length; i++) { const v = (alpha[i] - 0.02) / 0.96; alpha[i] = v < 0 ? 0 : v > 1 ? 1 : v; }
    frame.alpha = alpha; frame.fg = fg;
  }
  return frame;
};

// ---------------------------------------------------------------- 찍은 사진 분석
AI.analyze = async function (photo) {
  if (photo.analyzed) return;
  if (AI.state !== 'ready') await AI.load();
  if (AI.state !== 'ready') return;
  const raw = photo.raw, W = raw.width, H = raw.height;
  if (AI.matte === 'loading') await Promise.race([AI.mattePromise, new Promise((r) => setTimeout(r, 15000))]);
  photo.alpha = null; photo.fg = null;
  const engine = (PB.MATTE_OPTS && PB.MATTE_OPTS.engine) || 'rvm';
  if (engine === 'vote' || PB.BIG_MODELS[engine]) {
    try {
      const big = await AI.runBig(engine === 'vote' ? 'ormbg' : engine, raw);
      photo.alpha = big; photo.engine = engine;
      if (engine === 'vote') await voteMatte(photo, big);
    } catch (e) {
      console.warn('big model failed, using RVM', e); photo.alpha = null;
      step('큰AI실패');
      // 이 사진만 예전 AI로 대신 (다음 사진은 다시 큰 AI를 시도)
      if (AI.matte === 'unsupported' && 'gpu' in navigator) { const keep = PB.MATTE_OPTS.engine; PB.MATTE_OPTS.engine = 'rvm'; AI.mattePromise = null; await loadMatte(); PB.MATTE_OPTS.engine = keep; }
      if (AI.loadBig && AI.big) for (const k in AI.big) AI.big[k].catch(() => { delete AI.big[k]; });
    }
  }
  if (!photo.alpha && AI.matte === 'ready') {
    try {
      const MO = PB.MATTE_OPTS || {};
      const { alpha, fg } = await runRVM(raw, MO.iters || 2, MO.ds || 0.5);
      if (alpha.length === W * H) {
        for (let i = 0; i < alpha.length; i++) { const v = (alpha[i] - 0.02) / 0.96; alpha[i] = v < 0 ? 0 : v > 1 ? 1 : v; }
        photo.alpha = alpha; photo.fg = fg;
      }
    } catch (e) { console.warn('RVM run failed', e); }
  }
  if (!photo.alpha) {
    await AI.need('still');
    try {
      AI.still.segment(raw, (r) => {
        const m = r.confidenceMasks && r.confidenceMasks[0];
        if (!m) return;
        const src = m.getAsFloat32Array();
        let a = new Float32Array(W * H);
        for (let i = 0; i < a.length; i++) a[i] = smooth01(0.38, 0.8, src[i]);
        photo.alpha = blurF(a, W, H, W / 900, 2);
      });
    } catch (e) { console.warn(e); }
  }
  if (photo.alpha && PB.BOTTOM_PRIOR) { try { PB.bottomPrior(photo); } catch (e) { console.warn('bottom prior failed', e); } }
  if (photo.alpha && PB.MATTE_OPTS && PB.MATTE_OPTS.decisive) { try { await PB.decisiveMatte(photo); } catch (e) { console.warn('decisive failed', e); } }
  if (photo.alpha && PB.MATTE_OPTS && PB.MATTE_OPTS.gaps) { try { await PB.fixGaps(photo); } catch (e) { console.warn('gap fix failed', e); } }
  if (photo.alpha && PB.REFINE.on) { try { PB.refineMatte(photo); } catch (e) { console.warn('refine failed', e); } }
  try {
    const res = AI.face.detect(raw);
    photo.faces = (res.faceLandmarks || []).map((l) => l.map((p) => ({ x: p.x * W, y: p.y * H })));
  } catch (e) { console.warn(e); photo.faces = []; }
  photo.analyzed = true;
};

// ---------------------------------------------------------------- 테두리 정밀 처리 (찍은 뒤 한 번)
// ① 경계 다듬기: 원본 사진의 밝기 경계를 참고해 반투명한 테두리만 다시 맞춤 (guided filter, He et al.)
// ② 머리카락 사이 원래 방 색 걷어내기: Fast Multi-Level Foreground Estimation (Germer et al., pymatting 방식)
PB.REFINE = { on: true };
// 아래쪽 번짐 정리: 포토부스 사진은 몸이 항상 사진 아래 끝까지 이어짐.
// 사진 아래쪽에서 또렷한 몸에 붙어 있는 '반투명하게 번진 덩어리'(흰 옷 + 밝은 벽처럼 AI가 헷갈린 곳)는 사람으로 채움
PB.BOTTOM_PRIOR = true;
PB.bottomPrior = function (photo) {
  const raw = photo.raw, W = raw.width, H = raw.height, n = W * H, A = photo.alpha;
  const mid = new Float32Array(n);
  for (let i = 0; i < n; i++) { const a = A[i]; mid[i] = a > 0.06 && a < 0.94 ? 1 : 0; }
  const wide = blurF(mid, W, H, W * 0.02, 2);
  // 또렷한 몸(0.9 이상)에서 시작해서, 반투명(0.15 이상)한 곳을 따라 이어진 영역 찾기 (1/4 크기 격자에서)
  const S4 = 4, w4 = Math.ceil(W / S4), h4 = Math.ceil(H / S4), g = new Float32Array(w4 * h4), cnt = new Float32Array(w4 * h4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = ((y / S4) | 0) * w4 + ((x / S4) | 0); g[k] += A[y * W + x]; cnt[k]++; }
  for (let k = 0; k < g.length; k++) g[k] /= cnt[k] || 1;
  const conn = new Uint8Array(w4 * h4), q = [];
  for (let k = 0; k < g.length; k++) if (g[k] > 0.9) { conn[k] = 1; q.push(k); }
  const y0 = Math.floor((h4 * 0.45));
  while (q.length) {
    const k = q.pop(), x = k % w4, y = (k / w4) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < y0 || nx >= w4 || ny >= h4) continue;
      const j = ny * w4 + nx;
      if (!conn[j] && g[j] > 0.15) { conn[j] = 1; q.push(j); }
    }
  }
  const near = new Float32Array(n);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) near[y * W + x] = conn[((y / S4) | 0) * w4 + ((x / S4) | 0)];
  let changed = 0;
  for (let y = Math.floor(H * 0.45); y < H; y++) {
    const yb = smooth01(0.45, 0.8, y / H);
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const sw = yb * smooth01(0.25, 0.55, wide[i]) * near[i];
      if (sw <= 0) continue;
      const t = smooth01(0.15, 0.4, A[i]), na = A[i] + (t - A[i]) * sw;
      if (Math.abs(na - A[i]) > 0.2) changed++;
      A[i] = na;
    }
  }
  photo.bottomPx = changed;
};
// ---------------------------------------------------------------- 틈 찾기 (팔과 몸 사이, 손가락 사이 등)
// RVM이 사람으로 잘못 채운 틈을, ① 두 번째 AI(MediaPipe)도 '배경'이라 하고 ② 색이 주변 원래 배경과 같을 때만 배경으로 바꿈
PB.MATTE_OPTS = { ds: 0.5, iters: 2, gaps: false, decisive: false, engine: 'rvm' };
PB.IS_IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
(function () {
  const q = new URLSearchParams(location.search).get('engine');
  // 사용자 요청: 큰 AI는 무조건 씀 (튕긴 기록이 있어도 예전 AI로 내려가지 않음)
  // 아이폰·아이패드: 큰 AI 하나 / 갤럭시·컴퓨터: 큰 AI+RVM+MediaPipe 투표 (튕긴 적 있으면 큰 AI 하나)
  PB.MATTE_OPTS.engine = q || (PB.IS_IOS ? 'ormbg' : SAFE >= 1 ? 'ormbg' : 'vote');
})();
PB.usesBig = () => PB.MATTE_OPTS.engine === 'vote' || !!PB.BIG_MODELS[PB.MATTE_OPTS.engine];
// ---------------------------------------------------------------- 세 AI 투표 (큰 AI · RVM · MediaPipe)
// 큰 AI 결과를 기본으로 두고, ① 나머지 둘이 모두 '확실히 배경'이라는 곳은 배경으로(틈에 남은 배경 제거)
// ② 큰 AI가 애매한데 나머지 둘이 모두 '확실히 사람'이라는 곳은 사람으로(반투명해진 머리 등 복구)
async function voteMatte(photo, big) {
  const raw = photo.raw, W = raw.width, H = raw.height, n = W * H;
  let r = null, fg = null;
  if (AI.matte === 'loading') await Promise.race([AI.mattePromise, new Promise((res) => setTimeout(res, 15000))]);
  if (AI.matte === 'ready') { try { const o = await runRVM(raw, 2, 0.5); if (o.alpha.length === n) { r = o.alpha; fg = o.fg; } } catch (e) { r = null; } }
  let mp = null;
  try {
    await AI.need('still');
    if (AI.still) AI.still.segment(raw, (res) => { const m = res.confidenceMasks && res.confidenceMasks[0]; if (m) mp = maskToFull(m, W, H); });
  } catch (e) { mp = null; }
  if (!r || !mp) return;
  mp = blurF(mp, W, H, W / 250, 2);
  const out = new Float32Array(n);
  let cut = 0, add = 0;
  for (let i = 0; i < n; i++) {
    let a = big[i];
    const rr = (r[i] - 0.02) / 0.96, rv = rr < 0 ? 0 : rr > 1 ? 1 : rr;
    const bgVote = (1 - smooth01(0.04, 0.15, rv)) * (1 - smooth01(0.2, 0.45, mp[i]));
    if (bgVote > 0 && a > rv) { const na = a + (rv - a) * bgVote; if (a - na > 0.3) cut++; a = na; }
    const unsure = smooth01(0.03, 0.15, big[i]) * (1 - smooth01(0.85, 0.97, big[i]));
    const fgVote = smooth01(0.85, 0.97, rv) * smooth01(0.55, 0.8, mp[i]) * unsure;
    if (fgVote > 0 && rv > a) { const na = a + (rv - a) * fgVote; if (na - a > 0.3) add++; a = na; }
    out[i] = a;
  }
  photo.alpha = out;
  photo.voteCut = cut; photo.voteAdd = add;
}

// ---------------------------------------------------------------- 큰 오려내기 AI (갤럭시·컴퓨터용)
// ONNX Runtime Web + WebGPU. 처음 한 번 받아서 기기에 저장해 둠
const ORT_URL = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/ort.webgpu.min.js';
// ormbg: 사람 오려내기용으로 학습된 ISNet (Apache-2.0, schirrmacher/ormbg). BiRefNet·BEN2는 WebGPU 한도에 걸려서 뺌
PB.BIG_MODELS = {
  ormbg: { url: 'https://huggingface.co/onnx-community/ormbg-ONNX/resolve/main/onnx/model_fp16.onnx', mb: 88, norm: false },
};
AI.big = {};
AI.bigProg = 0;
AI.prefetchBig = function () {
  if (AI.prefetchP || !PB.usesBig()) return AI.prefetchP;
  const name = PB.MATTE_OPTS.engine === 'vote' ? 'ormbg' : PB.MATTE_OPTS.engine;
  AI.prefetchP = fetchCached(PB.BIG_MODELS[name].url, (p) => { AI.bigProg = p; }, true).catch((e) => { console.warn('prefetch failed', e); });
  return AI.prefetchP;
};
async function fetchCached(url, onProgress, storeOnly) {
  let cache = null;
  try { cache = await caches.open('wf-models-v1'); const hit = await cache.match(url); if (hit) { if (onProgress) onProgress(1); return storeOnly ? null : new Uint8Array(await hit.arrayBuffer()); } } catch (e) { cache = null; }
  const res = await fetch(url);
  if (!res.ok) throw new Error('model download ' + res.status);
  const total = +res.headers.get('content-length') || 0, reader = res.body.getReader(), parts = [];
  let got = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); got += value.length; if (onProgress && total) onProgress(got / total); }
  const buf = new Uint8Array(got); let o = 0; for (const p of parts) { buf.set(p, o); o += p.length; }
  if (cache) { try { await cache.put(url, new Response(buf, { headers: { 'content-type': 'application/octet-stream' } })); } catch (e) { /* 저장 공간 부족 등 — 다음에 다시 받음 */ } }
  if (storeOnly) { if (!PB.IS_IOS || !cache) AI.prefetchBuf = buf; return null; }
  return buf;
}
AI.loadBig = function (name, onProgress) {
  if (AI.big[name]) return AI.big[name];
  return (AI.big[name] = (async () => {
    if (!window.ort) await loadScript(ORT_URL);
    ort.env.wasm.wasmPaths = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/';
    step('큰AI받는중');
    if (AI.prefetchP) await AI.prefetchP;
    let buf = AI.prefetchBuf || null;
    AI.prefetchBuf = null;
    if (!buf) buf = await fetchCached(PB.BIG_MODELS[name].url, (p) => { AI.bigProg = p; if (onProgress) onProgress(p); });
    const sess = await ort.InferenceSession.create(buf, { executionProviders: ['webgpu'], graphOptimizationLevel: 'all' });
    step('큰AI준비:' + name);
    return sess;
  })());
};
AI.runBig = async function (name, raw) {
  const sess = await AI.loadBig(name);
  const S = 1024, W = raw.width, H = raw.height;
  const c = newCanvas(S, S), g = c.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingQuality = 'high'; g.drawImage(raw, 0, 0, S, S);
  const d = g.getImageData(0, 0, S, S).data, n = S * S, x = new Float32Array(3 * n);
  const norm = PB.BIG_MODELS[name].norm !== false, M = [0.485, 0.456, 0.406], SD = [0.229, 0.224, 0.225];
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) x[k * n + i] = norm ? (d[i * 4 + k] / 255 - M[k]) / SD[k] : d[i * 4 + k] / 255;
  const inName = sess.inputNames[0];
  const meta = sess.inputMetadata && sess.inputMetadata[0];
  let tensor;
  if (meta && meta.type === 'float16') {
    const h = new Uint16Array(3 * n);
    for (let i = 0; i < h.length; i++) h[i] = toHalf(x[i]);
    tensor = new ort.Tensor('float16', h, [1, 3, S, S]);
  } else tensor = new ort.Tensor('float32', x, [1, 3, S, S]);
  const out = await sess.run({ [inName]: tensor });
  const t = out[sess.outputNames[sess.outputNames.length - 1]];
  let v = t.data;
  if (t.type === 'float16') { const f = new Float32Array(v.length); for (let i = 0; i < v.length; i++) f[i] = fromHalf(v[i]); v = f; }
  // 로짓이면 시그모이드
  let mn = Infinity, mx = -Infinity; for (let i = 0; i < v.length; i += 97) { if (v[i] < mn) mn = v[i]; if (v[i] > mx) mx = v[i]; }
  const logits = mn < -0.5 || mx > 1.5;
  const m = new Float32Array(n);
  for (let i = 0; i < n; i++) m[i] = logits ? 1 / (1 + Math.exp(-v[i])) : Math.min(1, Math.max(0, v[i]));
  for (const k in out) { try { out[k].dispose && out[k].dispose(); } catch (e) { /* 무시 */ } }
  // 1024×1024 → 원래 크기 (부드럽게 늘리기)
  const A = new Float32Array(W * H);
  for (let y = 0; y < H; y++) {
    const fy = ((y + 0.5) * S) / H - 0.5, y0 = Math.max(0, Math.floor(fy)), y1 = Math.min(S - 1, y0 + 1), ty = Math.min(1, Math.max(0, fy - y0));
    for (let xx = 0; xx < W; xx++) {
      const fx = ((xx + 0.5) * S) / W - 0.5, x0 = Math.max(0, Math.floor(fx)), x1 = Math.min(S - 1, x0 + 1), tx = Math.min(1, Math.max(0, fx - x0));
      const a = m[y0 * S + x0] + (m[y0 * S + x1] - m[y0 * S + x0]) * tx, b = m[y1 * S + x0] + (m[y1 * S + x1] - m[y1 * S + x0]) * tx;
      A[y * W + xx] = a + (b - a) * ty;
    }
  }
  return A;
};
const _f32 = new Float32Array(1), _u32 = new Uint32Array(_f32.buffer);
function toHalf(v) {
  _f32[0] = v; const x = _u32[0], s = (x >>> 16) & 0x8000; let e = ((x >>> 23) & 0xff) - 127 + 15, m = x & 0x7fffff;
  if (e <= 0) return s; if (e >= 31) return s | 0x7c00;
  return s | (e << 10) | (m >>> 13);
}
function fromHalf(h) {
  const s = h & 0x8000 ? -1 : 1, e = (h >>> 10) & 0x1f, m = h & 0x3ff;
  if (e === 0) return s * Math.pow(2, -14) * (m / 1024);
  if (e === 31) return m ? NaN : s * Infinity;
  return s * Math.pow(2, e - 15) * (1 + m / 1024);
}

// 애매하게 반투명한 '번진 덩어리'(넓은 영역)만 사람/배경 중 하나로 또렷하게. 머리카락처럼 얇은 반투명 테두리는 그대로 둠
PB.decisiveMatte = async function (photo) {
  const raw = photo.raw, W = raw.width, H = raw.height, n = W * H, A = photo.alpha;
  // 두 번째 AI(MediaPipe) 의견: 애매한 곳에서 사람인지 배경인지 판정을 도와줌
  let mp = null;
  try {
    await AI.need('still');
    if (AI.still) AI.still.segment(raw, (r) => { const m = r.confidenceMasks && r.confidenceMasks[0]; if (m) mp = maskToFull(m, W, H); });
  } catch (e) { mp = null; }
  if (mp) mp = blurF(mp, W, H, W / 250, 2);
  const mid = new Float32Array(n);
  for (let i = 0; i < n; i++) mid[i] = A[i] > 0.08 && A[i] < 0.92 ? 1 : 0;
  const wide = blurF(mid, W, H, W * 0.025, 2);
  const out = new Float32Array(n);
  let changed = 0;
  for (let i = 0; i < n; i++) {
    const s = smooth01(0.45, 0.75, wide[i]);
    if (s <= 0) { out[i] = A[i]; continue; }
    const t = smooth01(0.4, 0.6, mp ? 0.4 * A[i] + 0.6 * mp[i] : A[i]);
    out[i] = A[i] + (t - A[i]) * s;
    if (s > 0.5 && Math.abs(out[i] - A[i]) > 0.2) changed++;
  }
  photo.alpha = out;
  photo.decisivePx = changed;
};
function maskToFull(m, W, H) {
  const mw = m.width, mh = m.height, src = m.getAsFloat32Array(), out = new Float32Array(W * H);
  for (let y = 0; y < H; y++) {
    const fy = ((y + 0.5) * mh) / H - 0.5, y0 = Math.max(0, Math.floor(fy)), y1 = Math.min(mh - 1, y0 + 1), ty = Math.min(1, Math.max(0, fy - y0));
    for (let x = 0; x < W; x++) {
      const fx = ((x + 0.5) * mw) / W - 0.5, x0 = Math.max(0, Math.floor(fx)), x1 = Math.min(mw - 1, x0 + 1), tx = Math.min(1, Math.max(0, fx - x0));
      const a = src[y0 * mw + x0] + (src[y0 * mw + x1] - src[y0 * mw + x0]) * tx;
      const b = src[y1 * mw + x0] + (src[y1 * mw + x1] - src[y1 * mw + x0]) * tx;
      out[y * W + x] = a + (b - a) * ty;
    }
  }
  return out;
}
PB.fixGaps = async function (photo) {
  if (!photo.alpha) return;
  await AI.need('still');
  if (!AI.still) return;
  const raw = photo.raw, W = raw.width, H = raw.height, n = W * H, A = photo.alpha;
  let mp = null;
  AI.still.segment(raw, (r) => { const m = r.confidenceMasks && r.confidenceMasks[0]; if (m) mp = maskToFull(m, W, H); });
  if (!mp) return;
  mp = blurF(mp, W, H, W / 300, 2);
  const px = raw.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data;
  // 주변 원래 배경색 추정: 확실한 배경(RVM·MediaPipe 둘 다 배경)만 모아서 넓게 번지게
  const R = W * 0.045, wb = new Float32Array(n), br = new Float32Array(n), bg = new Float32Array(n), bb = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const w = A[i] < 0.04 && mp[i] < 0.2 ? 1 : 0;
    wb[i] = w; br[i] = w * px[i * 4]; bg[i] = w * px[i * 4 + 1]; bb[i] = w * px[i * 4 + 2];
  }
  const Wb = blurF(wb, W, H, R), Br = blurF(br, W, H, R), Bg = blurF(bg, W, H, R), Bb = blurF(bb, W, H, R);
  const hole = new Float32Array(n);
  let changed = 0;
  for (let i = 0; i < n; i++) {
    if (A[i] < 0.3 || Wb[i] < 0.02) continue;
    const k = 1 / Wb[i], dr = px[i * 4] - Br[i] * k, dg = px[i * 4 + 1] - Bg[i] * k, db = px[i * 4 + 2] - Bb[i] * k;
    const d = Math.sqrt(dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11) + Math.abs(dr - dg) * 0.25 + Math.abs(db - dg) * 0.25;
    const colorSame = 1 - smooth01(14, 34, d);
    const mpBg = 1 - smooth01(0.18, 0.45, mp[i]);
    hole[i] = colorSame * mpBg;
  }
  const h = blurF(hole, W, H, W / 700, 2);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) { const v = Math.min(1, h[i] * 1.3); out[i] = A[i] * (1 - v); if (v > 0.5) changed++; }
  photo.alpha = out;
  photo.gapPx = changed;
};

function boxMean(x, W, H, r) { return blurF(x, W, H, r, 1); }
function guidedAlpha(px, A, W, H) {
  const n = W * H, I = new Float32Array(n);
  for (let i = 0; i < n; i++) I[i] = (0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2]) / 255;
  const r = Math.max(2, Math.round(W / 420)), eps = 1.5e-3;
  const IP = new Float32Array(n), II = new Float32Array(n);
  for (let i = 0; i < n; i++) { IP[i] = I[i] * A[i]; II[i] = I[i] * I[i]; }
  const mI = boxMean(I, W, H, r), mP = boxMean(A, W, H, r), mIP = boxMean(IP, W, H, r), mII = boxMean(II, W, H, r);
  const ca = IP, cb = II;   // 메모리 재사용
  for (let i = 0; i < n; i++) {
    const a = (mIP[i] - mI[i] * mP[i]) / (mII[i] - mI[i] * mI[i] + eps);
    ca[i] = a; cb[i] = mP[i] - a * mI[i];
  }
  const ma = boxMean(ca, W, H, r), mb = boxMean(cb, W, H, r);
  // 반투명한 테두리 근처에서만 바꿈 (꽉 찬 몸·배경은 그대로)
  const unc = new Float32Array(n);
  for (let i = 0; i < n; i++) unc[i] = A[i] > 0.03 && A[i] < 0.97 ? 1 : 0;
  const band = blurF(unc, W, H, r * 2, 2);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let q = ma[i] * I[i] + mb[i]; q = q < 0 ? 0 : q > 1 ? 1 : q;
    const w = Math.min(1, band[i] * 3) * 0.75;
    out[i] = A[i] + (q - A[i]) * w;
  }
  return out;
}
function resizeNN(src, sw, sh, ch, dw, dh) {
  const out = new Float32Array(dw * dh * ch);
  for (let y = 0; y < dh; y++) {
    const sy = Math.min(sh - 1, Math.floor((y * sh) / dh));
    for (let x = 0; x < dw; x++) {
      const sx = Math.min(sw - 1, Math.floor((x * sw) / dw)), si = (sy * sw + sx) * ch, di = (y * dw + x) * ch;
      for (let c = 0; c < ch; c++) out[di + c] = src[si + c];
    }
  }
  return out;
}
function estimateFG(px, A0, W0, H0) {
  const n0 = W0 * H0, img0 = new Float32Array(n0 * 3);
  for (let i = 0; i < n0; i++) { img0[i * 3] = px[i * 4] / 255; img0[i * 3 + 1] = px[i * 4 + 1] / 255; img0[i * 3 + 2] = px[i * 4 + 2] / 255; }
  const levels = Math.ceil(Math.log2(Math.max(W0, H0))), reg = 1e-5, gw = 1;
  let F = new Float32Array(3), B = new Float32Array(3), pw = 1, ph = 1;
  for (let lv = 0; lv <= levels; lv++) {
    const w = Math.max(1, Math.round(Math.pow(W0, lv / levels))), h = Math.max(1, Math.round(Math.pow(H0, lv / levels)));
    const img = lv === levels ? img0 : resizeNN(img0, W0, H0, 3, w, h);
    const al = lv === levels ? A0 : resizeNN(A0, W0, H0, 1, w, h);
    F = resizeNN(F, pw, ph, 3, w, h); B = resizeNN(B, pw, ph, 3, w, h); pw = w; ph = h;
    const iters = w <= 32 && h <= 32 ? 10 : 2;
    for (let it = 0; it < iters; it++) {
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = y * w + x, a0 = al[i], a1 = 1 - a0;
        let a00 = a0 * a0, a01 = a0 * a1, a11 = a1 * a1;
        const I0 = img[i * 3], I1 = img[i * 3 + 1], I2 = img[i * 3 + 2];
        let f0 = a0 * I0, f1 = a0 * I1, f2 = a0 * I2, b0 = a1 * I0, b1 = a1 * I1, b2 = a1 * I2;
        for (let d = 0; d < 4; d++) {
          const x2 = d === 0 ? (x > 0 ? x - 1 : 0) : d === 1 ? (x < w - 1 ? x + 1 : x) : x;
          const y2 = d === 2 ? (y > 0 ? y - 1 : 0) : d === 3 ? (y < h - 1 ? y + 1 : y) : y;
          const j = y2 * w + x2, da = reg + gw * Math.abs(a0 - al[j]);
          a00 += da; a11 += da;
          f0 += da * F[j * 3]; f1 += da * F[j * 3 + 1]; f2 += da * F[j * 3 + 2];
          b0 += da * B[j * 3]; b1 += da * B[j * 3 + 1]; b2 += da * B[j * 3 + 2];
        }
        const inv = 1 / (a00 * a11 - a01 * a01), k = i * 3;
        let v;
        v = inv * (a11 * f0 - a01 * b0); F[k] = v < 0 ? 0 : v > 1 ? 1 : v;
        v = inv * (a11 * f1 - a01 * b1); F[k + 1] = v < 0 ? 0 : v > 1 ? 1 : v;
        v = inv * (a11 * f2 - a01 * b2); F[k + 2] = v < 0 ? 0 : v > 1 ? 1 : v;
        v = inv * (a00 * b0 - a01 * f0); B[k] = v < 0 ? 0 : v > 1 ? 1 : v;
        v = inv * (a00 * b1 - a01 * f1); B[k + 1] = v < 0 ? 0 : v > 1 ? 1 : v;
        v = inv * (a00 * b2 - a01 * f2); B[k + 2] = v < 0 ? 0 : v > 1 ? 1 : v;
      }
    }
  }
  return F;
}
PB.refineMatte = function (photo) {
  if (!photo.alpha) return;
  const raw = photo.raw, W = raw.width, H = raw.height;
  const px = raw.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data;
  photo.alpha = guidedAlpha(px, photo.alpha, W, H);
  photo.fg = estimateFG(px, photo.alpha, W, H);
};


// ---------------------------------------------------------------- 얼굴 기준점 (MediaPipe 478)
const FACE_OVAL = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109];
const EYE_R = [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246];
const EYE_L = [263, 249, 390, 373, 374, 380, 381, 382, 362, 398, 384, 385, 386, 387, 388, 466];
const BROW_R = [46, 53, 52, 65, 55, 70, 63, 105, 66, 107];
const BROW_L = [276, 283, 282, 295, 285, 300, 293, 334, 296, 336];
const LIPS = [61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291, 375, 321, 405, 314, 17, 84, 181, 91, 146];
// 턱선 (귀 → 턱 끝) 과 당기는 세기 (gpupixel 방식을 자연스럽게 다듬은 값)
const JAW = [[132, 361, 0.02], [58, 288, 0.035], [172, 397, 0.05], [136, 365, 0.055], [150, 379, 0.05], [149, 378, 0.04], [176, 400, 0.03], [148, 377, 0.02]];
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const LEVEL = {
  natural: { skin: 0.55, eps: 0.003, bright: 0.5, slim: 1.0, eye: 0.065, chin: 0.008 },
  more:    { skin: 0.7,  eps: 0.0045, bright: 0.65, slim: 1.6, eye: 0.09, chin: 0.012 },
};
function bbox(f, idx, pad, W, H) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const i of idx) { const p = f[i]; x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
  x0 = Math.max(0, Math.floor(x0 - pad)); y0 = Math.max(0, Math.floor(y0 - pad));
  x1 = Math.min(W, Math.ceil(x1 + pad)); y1 = Math.min(H, Math.ceil(y1 + pad));
  return { x: x0, y: y0, w: Math.max(1, x1 - x0), h: Math.max(1, y1 - y0) };
}
function hull(pts) {
  const p = pts.slice().sort((a, b) => a.x - b.x || a.y - b.y);
  const cr = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lo = [], up = [];
  for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (let k = p.length - 1; k >= 0; k--) { const q = p[k]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
function path(g, pts, close) {
  g.beginPath();
  pts.forEach((p, k) => (k ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
  if (close) g.closePath();
}

// ---- 잡티·여드름 지우기 (포토샵 '스팟 힐링'과 같은 생각)
// 1) 작은 크기에서만 주변보다 어둡거나 붉게 튀는 점을 찾고 (큰 그늘·눈썹은 제외)
// 2) 아주 진하고 붉지 않은 점(점·모반)은 남기고
// 3) 점 자리를 주변 피부로 메움 (점 자리를 뺀 채로 흐린 '정규화 흐림')
PB.HEAL = { dark: 0.045, red: 0.018, strength: 1 };
const GRAIN = new Float32Array(4096).map(() => (Math.random() - 0.5) * 0.03);
const grainAt = (i) => GRAIN[(i * 2654435761 >>> 0) & 4095];
function healSpots(R, G, B, M, w, h, fw) {
  const n = w * h, H = PB.HEAL;
  const Y = new Float32Array(n), C = new Float32Array(n);
  for (let i = 0; i < n; i++) { Y[i] = 0.299 * R[i] + 0.587 * G[i] + 0.114 * B[i]; C[i] = R[i] - G[i]; }
  const rL = Math.max(3, fw * 0.032), rM = Math.max(2, fw * 0.012), rS = Math.max(1, fw * 0.0045);
  const Yl = blurF(Y, w, h, rL), Cl = blurF(C, w, h, rL);
  const Ym = blurF(Y, w, h, rM, 2), Cm = blurF(C, w, h, rM, 2);
  const Ys = blurF(Y, w, h, rS, 2), Cs = blurF(C, w, h, rS, 2);
  const spot = new Float32Array(n), hard = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const base = Math.max(0.06, Yl[i]);
    const ds = (Yl[i] - Ys[i]) / base, dm = (Yl[i] - Ym[i]) / base;
    const rs = Cs[i] - Cl[i], rm = Cm[i] - Cl[i];
    // 안경테·속눈썹·입꼬리 그늘처럼 진하고 붉지 않은 것은 보호
    if (rs < 0.03 && (Y[i] < 0.16 || ds > 0.3)) { hard[i] = 1; continue; }
    if (M[i] < 0.5) continue;
    // 동그란 점만: 중간 크기로 흐리면 거의 사라져야 함 (주름·수염 줄은 길어서 덜 사라짐)
    const darkBlob = dm < ds * 0.55 ? (ds - H.dark) / 0.06 : 0;
    const redBlob = rm < rs * 0.6 ? (rs - H.red) / 0.035 : 0;
    const sc = Math.max(darkBlob, redBlob);
    spot[i] = sc > 0 ? Math.min(1, sc) : 0;
  }
  const prot = blurF(hard, w, h, Math.max(1, fw * 0.014), 2);
  for (let i = 0; i < n; i++) if (prot[i] > 0.04) spot[i] = 0;
  // 주근깨처럼 점이 빽빽한 곳은 결이라서 약하게
  const dens = blurF(spot, w, h, fw * 0.05);
  const S = blurF(spot, w, h, Math.max(1, fw * 0.007), 2);
  for (let i = 0; i < n; i++) {
    const k = dens[i] > 0.45 ? Math.max(0, 1 - (dens[i] - 0.45) * 3) : 1;
    S[i] = prot[i] > 0.04 ? 0 : Math.min(1, S[i] * 2.4) * k * H.strength * (M[i] > 0.3 ? 1 : M[i] / 0.3);
  }
  const keep = new Float32Array(n);
  for (let i = 0; i < n; i++) keep[i] = (1 - Math.min(1, S[i] * 1.5)) * (M[i] > 0.35 && prot[i] < 0.04 ? 1 : 0);
  const rF = Math.max(2, fw * 0.022);
  const den = blurF(keep, w, h, rF);
  const fills = [R, G, B].map((X) => {
    const t = new Float32Array(n);
    for (let i = 0; i < n; i++) t[i] = X[i] * keep[i];
    return blurF(t, w, h, rF);
  });
  for (let i = 0; i < n; i++) {
    if (S[i] < 0.01 || den[i] < 0.02) continue;         // 주변에 메울 피부가 충분하지 않으면 손대지 않음
    const fr = fills[0][i] / den[i], fg = fills[1][i] / den[i], fb = fills[2][i] / den[i];
    if (0.299 * fr + 0.587 * fg + 0.114 * fb < Y[i] - 0.01) continue;   // 잡티 지우기는 밝게만 (어둡게 만들지 않음)
    const sw = S[i] * Math.min(1, den[i] / 0.25), gn = grainAt(i) * sw;
    R[i] += (fr - R[i]) * sw + gn; G[i] += (fg - G[i]) * sw + gn; B[i] += (fb - B[i]) * sw + gn;
  }
  return S;
}


// ---- 잡티·여드름 지우기 v2: 주파수 분리 (색·밝기 층 / 결 층)
// 1) 색·밝기 층에서 주변보다 어둡거나 붉은 곳을 여러 크기로 찾음 (붉은 여드름은 모양 상관없이, 어두운 점은 동그란 것만)
// 2) 아주 진하고 붉지 않은 점(점·모반)·안경테는 보호
// 3) 색·밝기 층은 주변 피부로 메우고, 결 층은 옆 피부의 모공 결을 빌려 와서 → 플라스틱처럼 안 보임
PB.SKIN_V = 3;
PB.SKIN3 = { even: 0.3, skin: 0.35, bright: 0.35, passes: 2 };   // even: 굴곡 펴기 (0.6은 얼굴이 밋밋해져서 절반으로)
PB.HEAL2 = { dark: 0.035, red: 0.012, strength: 1, gain: 2.2 };
function healSpots2(R, G, B, M, w, h, fw, Z) {
  const n = w * h, P = PB.HEAL2;
  const Y = new Float32Array(n), C = new Float32Array(n);
  for (let i = 0; i < n; i++) { Y[i] = 0.299 * R[i] + 0.587 * G[i] + 0.114 * B[i]; C[i] = R[i] - 0.5 * (G[i] + B[i]); }
  const rT = Math.max(1, fw * 0.0045);                 // 결(모공) 크기
  const rS = Math.max(1, fw * 0.007), rM = Math.max(2, fw * 0.016), rL = Math.max(3, fw * 0.045);
  const Ys = blurF(Y, w, h, rS, 2), Cs = blurF(C, w, h, rS, 2);
  const Ym = blurF(Y, w, h, rM, 2), Cm = blurF(C, w, h, rM, 2);
  const Yl = blurF(Y, w, h, rL), Cl = blurF(C, w, h, rL);
  const Cb2 = blurF(C, w, h, Math.max(3, fw * 0.026), 2);
  const spot = new Float32Array(n), hard = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const base = Math.max(0.06, Yl[i]);
    const ds = (Yl[i] - Ys[i]) / base, dm = (Yl[i] - Ym[i]) / base;
    const rs = Cs[i] - Cl[i], rm = Cm[i] - Cl[i], rb = Cb2[i] - Cl[i];
    // 점·안경테·속눈썹 그늘: 진하고 붉지 않음 → 보호
    if (rs < 0.02 && (Y[i] < 0.16 || ds > 0.28)) { hard[i] = 1; continue; }
    if (M[i] < 0.4) continue;
    // 붉은 여드름·자국: 작은·중간·큰 크기 어디서든 붉게 튀면 (모양 상관없이)
    // Z: 코 옆·얼굴 가장자리처럼 원래 그늘진 곳은 큰 크기 검사에서 뺌 (입체감 유지)
    const z = Z ? Z[i] : 1;
    const red = Math.max((rs - P.red) / 0.03, (rm - P.red * 0.8) / 0.03 * (0.4 + 0.6 * z), (rb - P.red * 0.7) / 0.03 * z);
    // 어두운 잡티: 동그란 것만 (주름·팔자 같은 긴 줄은 중간 크기에서도 남아서 제외)
    const dark = dm < ds * 0.6 ? (ds - P.dark) / 0.05 : 0;
    const darkRed = rs > 0.004 && dm < ds * 0.8 ? Math.max(0, (Math.max(ds, dm) - P.dark) / 0.05) * 0.8 * z : 0;   // 살짝 붉은 갈색 자국 (동그란 것만)
    const sc = Math.max(red, dark, darkRed) * (Z ? 0.35 + 0.65 * z : 1);
    spot[i] = sc > 0 ? Math.min(1, sc) : 0;
  }
  const prot = blurF(hard, w, h, Math.max(1, fw * 0.012), 2);
  const S = blurF(spot, w, h, Math.max(1, fw * 0.006), 2);
  for (let i = 0; i < n; i++) {
    S[i] = prot[i] > 0.05 ? 0 : Math.min(1, S[i] * P.gain) * P.strength * (M[i] > 0.3 ? 1 : M[i] / 0.3);
  }
  // 색·밝기 층(Low)과 결 층(High)으로 나눔
  const chans = [R, G, B];
  const lows = chans.map((X) => blurF(X, w, h, rT, 2));
  // 메울 색: 잡티가 아닌 피부만으로 넓게 흐림 (정규화 흐림)
  const keep = new Float32Array(n);
  for (let i = 0; i < n; i++) keep[i] = (1 - Math.min(1, S[i] * 1.6)) * (M[i] > 0.3 && prot[i] < 0.05 ? 1 : 0);
  const rF = Math.max(2, fw * 0.025);
  const den = blurF(keep, w, h, rF);
  const fills = lows.map((L) => { const t = new Float32Array(n); for (let i = 0; i < n; i++) t[i] = L[i] * keep[i]; return blurF(t, w, h, rF); });
  // 빌려 올 결: 옆(가로·세로 fw*4%) 중 잡티 아닌 피부의 결
  const off = Math.max(3, Math.round(fw * 0.04));
  const cand = [off, -off, off * w, -off * w];
  for (let i = 0; i < n; i++) {
    const s = S[i];
    if (s < 0.01 || den[i] < 0.02) continue;
    let src = -1;
    for (const o of cand) { const j = i + o; if (j >= 0 && j < n && keep[j] > 0.8) { src = j; break; } }
    const sw = s * Math.min(1, den[i] / 0.25);
    for (let c = 0; c < 3; c++) {
      const X = chans[c], L = lows[c];
      const fillLow = fills[c][i] / den[i];
      const hi = X[i] - L[i];
      const hiNew = src >= 0 ? chans[c][src] - lows[c][src] : hi * 0.4;
      const nl = L[i] + (fillLow - L[i]) * sw;
      const nh = hi + (hiNew - hi) * sw;
      X[i] = nl + nh;
    }
  }
  return S;
}

// ---- 피부: 국소 평균/분산 필터(Lee) + 모공 되살리기 + 톤 고르기 + 로그 곡선 밝히기
function smoothSkin(src, faces, lv) {
  const W = src.width, H = src.height;
  const out = newCanvas(W, H), og = out.getContext('2d', { willReadFrequently: true });
  og.drawImage(src, 0, 0);
  for (const f of faces) {
    const fw = dist(f[234], f[454]);
    if (fw < 70) continue;
    const b0 = bbox(f, FACE_OVAL, fw * 0.06, W, H);
    const lift0 = PB.SKIN_V >= 3 ? Math.ceil(dist(f[10], f[9]) * 1.2) : 0;
    const b = { x: b0.x, y: Math.max(0, b0.y - lift0), w: b0.w, h: b0.h + (b0.y - Math.max(0, b0.y - lift0)) }, n = b.w * b.h;
    const eyeW = (dist(f[33], f[133]) + dist(f[263], f[362])) / 2;
    // 1) 피부 마스크 (얼굴 윤곽을 살짝 안으로, 눈·눈썹·입술·콧구멍 빼고)
    const m = newCanvas(b.w, b.h), mg = m.getContext('2d');
    mg.translate(-b.x, -b.y);
    let cx = 0, cy = 0;
    FACE_OVAL.forEach((i) => { cx += f[i].x; cy += f[i].y; });
    cx /= FACE_OVAL.length; cy /= FACE_OVAL.length;
    mg.fillStyle = '#fff';
    // 옆얼굴이면 윤곽 점 순서가 꼬여서 구멍이 생김 → 볼록 껍질로 채움
    const ovalPts = FACE_OVAL.map((i) => ({ x: f[i].x + (cx - f[i].x) * 0.04, y: f[i].y + (cy - f[i].y) * 0.04 }));
    path(mg, hull(ovalPts), true); mg.fill();
    // v3: AI 얼굴 윤곽은 이마 중간에서 끝나서 → 윗부분 점들을 위로 밀어 이마 전체까지 (머리카락은 아래에서 피부색 검사로 뺌)
    let extra = null;
    if (PB.SKIN_V >= 3) {
      let ux = f[10].x - f[152].x, uy = f[10].y - f[152].y; const ul = Math.hypot(ux, uy) || 1; ux /= ul; uy /= ul;
      const lift = dist(f[10], f[9]) * 1.1, top = (f[10].x - cx) * ux + (f[10].y - cy) * uy;
      const ext = ovalPts.map((p) => { const t = ((p.x - cx) * ux + (p.y - cy) * uy) / (top || 1); const k = Math.max(0, t - 0.3) / 0.7; return { x: p.x + ux * lift * k, y: p.y + uy * lift * k }; });
      extra = newCanvas(b.w, b.h);
      const eg = extra.getContext('2d'); eg.translate(-b.x, -b.y); eg.fillStyle = '#fff'; path(eg, hull(ext), true); eg.fill();
    }
    mg.globalCompositeOperation = 'destination-out';
    mg.lineJoin = 'round'; mg.lineCap = 'round';
    for (const idx of [EYE_R, EYE_L]) { path(mg, idx.map((i) => f[i]), true); mg.fill(); mg.lineWidth = eyeW * 0.35; mg.stroke(); }
    for (const idx of [BROW_R, BROW_L]) { path(mg, idx.map((i) => f[i]), true); mg.fill(); mg.lineWidth = eyeW * 0.15; mg.stroke(); }
    path(mg, LIPS.map((i) => f[i]), true); mg.fill(); mg.lineWidth = fw * 0.03; mg.stroke();
    for (const i of [98, 327]) { mg.beginPath(); mg.arc(f[i].x, f[i].y, fw * 0.075, 0, 7); mg.fill(); }
    path(mg, [98, 97, 2, 326, 327].map((i) => f[i]), false); mg.lineWidth = fw * 0.07; mg.stroke();
    const md = mg.getImageData(0, 0, b.w, b.h).data;
    let M = new Float32Array(n);
    for (let i = 0; i < n; i++) M[i] = md[i * 4 + 3] / 255;
    if (extra) {
      // 넓힌 이마 부분: 눈썹 위 + 피부색인 곳만 (머리카락·배경 제외)
      const xd = extra.getContext('2d').getImageData(0, 0, b.w, b.h).data, pd = og.getImageData(b.x, b.y, b.w, b.h).data;
      const browY = Math.min(f[105].y, f[334].y, f[66].y, f[296].y);
      for (let i = 0; i < n; i++) {
        if (M[i] > 0.5 || xd[i * 4 + 3] < 128) continue;
        if (b.y + Math.floor(i / b.w) > browY) continue;
        const r = pd[i * 4] / 255, g = pd[i * 4 + 1] / 255, bb = pd[i * 4 + 2] / 255;
        const cr = 0.5 + 0.5 * r - 0.4187 * g - 0.0813 * bb, cb = 0.5 - 0.1687 * r - 0.3313 * g + 0.5 * bb;
        const skin = smooth01(0.51, 0.55, cr) * (1 - smooth01(0.67, 0.71, cr)) * smooth01(0.31, 0.35, cb) * (1 - smooth01(0.51, 0.55, cb)) * Math.min(1, Math.max(0, (r - 0.25) * 5));
        M[i] = Math.max(M[i], skin);
      }
    }
    M = blurF(M, b.w, b.h, fw * 0.015);

    // 2) 색 채널을 따로 꺼냄 (0~1)
    const id = og.getImageData(b.x, b.y, b.w, b.h), d = id.data;
    const R = new Float32Array(n), G = new Float32Array(n), B = new Float32Array(n);
    for (let i = 0; i < n; i++) { R[i] = d[i * 4] / 255; G[i] = d[i * 4 + 1] / 255; B[i] = d[i * 4 + 2] / 255; }
    const v2 = PB.SKIN_V >= 2;
    let Z = null;
    if (PB.SKIN_V >= 3) {
      // 그늘 구역: 얼굴 가장자리 띠 + 코 양옆·콧방울·눈 안쪽 → 큰 크기 여드름 검사 약하게
      const zc = newCanvas(b.w, b.h), zg = zc.getContext('2d');
      zg.fillStyle = '#fff'; zg.fillRect(0, 0, b.w, b.h); zg.translate(-b.x, -b.y);
      zg.globalCompositeOperation = 'destination-out';
      for (const [i, r] of [[129, 0.1], [358, 0.1], [193, 0.08], [417, 0.08], [6, 0.06], [64, 0.08], [294, 0.08]]) { zg.beginPath(); zg.arc(f[i].x, f[i].y, fw * r, 0, 7); zg.fill(); }
      const zd = zg.getImageData(0, 0, b.w, b.h).data;
      const Mi = blurF(M, b.w, b.h, fw * 0.05, 2);
      Z = new Float32Array(n);
      for (let i = 0; i < n; i++) Z[i] = (zd[i * 4 + 3] / 255) * smooth01(0.75, 0.95, Mi[i]);
      Z = blurF(Z, b.w, b.h, fw * 0.02, 2);
    }
    let Sd = v2 ? healSpots2(R, G, B, M, b.w, b.h, fw, Z) : healSpots(R, G, B, M, b.w, b.h, fw);
    if (PB.SKIN_V >= 3) {
      // 한 번 더 훑어서 남은 여드름 잡기
      const S2 = healSpots2(R, G, B, M, b.w, b.h, fw, Z);
      for (let i = 0; i < n; i++) Sd[i] = Math.max(Sd[i], S2[i]);
      // 울퉁불퉁함 고르기: 중간 크기 굴곡(이마 요철 등)만 줄이고, 모공 결(작은 크기)과 얼굴 입체(큰 크기)는 그대로
      const r1 = Math.max(1, fw * 0.005), r2 = Math.max(3, fw * 0.03);
      const Yc = new Float32Array(n);
      for (let i = 0; i < n; i++) Yc[i] = 0.299 * R[i] + 0.587 * G[i] + 0.114 * B[i];
      const Y1 = blurF(Yc, b.w, b.h, r1, 2), Y2 = blurF(Yc, b.w, b.h, r2, 2);
      const wv = new Float32Array(n);
      for (let i = 0; i < n; i++) { const amp = Math.abs(Y1[i] - Y2[i]); wv[i] = M[i] * PB.SKIN3.even * (1 - smooth01(0.035, 0.09, amp)); }
      for (const X of [R, G, B]) {
        const L1 = blurF(X, b.w, b.h, r1, 2), L2 = blurF(X, b.w, b.h, r2, 2);
        for (let i = 0; i < n; i++) { if (wv[i] <= 0) continue; const mid = L1[i] - L2[i]; X[i] -= mid * wv[i]; }
      }
    }
    // v2: 덜 뽀샤시하게 — 문지르기·밝히기를 줄이고 결을 남김
    const v3 = PB.SKIN_V >= 3;
    const kSkin = v3 ? PB.SKIN3.skin : v2 ? 0.28 : 1, kBright = v3 ? PB.SKIN3.bright : v2 ? 0.3 : 1, kTone = v2 ? 0.75 : 1, kRed = v2 ? 1.5 : 1;
    if (PB.HEAL.debug) (PB.HEAL.lasts = PB.HEAL.lasts || []).push({ S: Sd, M: M.slice(), b, v: PB.SKIN_V });
    const rs = fw * 0.02, rd = Math.max(1, fw * 0.004), rc = fw * 0.04;
    const res = [R, G, B].map((I) => {
      const mean = blurF(I, b.w, b.h, rs);
      const dev = new Float32Array(n);
      for (let i = 0; i < n; i++) { const t = I[i] - mean[i]; dev[i] = t * t; }
      const v = blurF(dev, b.w, b.h, rs);
      const fine = blurF(I, b.w, b.h, rd, 2);
      const S = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const a = v[i] / (v[i] + lv.eps);
        S[i] = mean[i] + a * (I[i] - mean[i]) + 0.5 * (I[i] - fine[i]);
      }
      return S;
    });
    // 3) 섞기: 피부색 범위 + 어두운 곳 보호 + 마스크
    const Y = new Float32Array(n), Cb = new Float32Array(n), Cr = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const r = R[i], g = G[i], bb = B[i];
      const cr = 0.5 + 0.5 * r - 0.4187 * g - 0.0813 * bb, cb = 0.5 - 0.1687 * r - 0.3313 * g + 0.5 * bb;
      const gate = smooth01(0.51, 0.55, cr) * (1 - smooth01(0.67, 0.71, cr)) * smooth01(0.31, 0.35, cb) * (1 - smooth01(0.51, 0.55, cb));
      const dark = Math.min(1, Math.max(0, (r - 0.2) * 4));
      M[i] *= (0.35 + 0.65 * gate) * dark;
      const k = M[i] * lv.skin * kSkin;
      const nr = r + (res[0][i] - r) * k, ng = g + (res[1][i] - g) * k, nb = bb + (res[2][i] - bb) * k;
      Y[i] = 0.299 * nr + 0.587 * ng + 0.114 * nb;
      Cb[i] = 0.5 - 0.1687 * nr - 0.3313 * ng + 0.5 * nb;
      Cr[i] = 0.5 + 0.5 * nr - 0.4187 * ng - 0.0813 * nb;
    }
    // 4) 톤 고르기: 색(Cb·Cr)만 더 넓게 고르게 → 얼룩·붉은기는 줄고 결은 남음
    const Cb2 = blurF(Cb, b.w, b.h, rc), Cr2 = blurF(Cr, b.w, b.h, rc);
    let crSum = 0, wSum = 0;
    for (let i = 0; i < n; i++) { crSum += Cr2[i] * M[i]; wSum += M[i]; }
    const crMean = wSum ? crSum / wSum : 0.58;
    const beta = 2.2, lb = Math.log(beta);
    for (let i = 0; i < n; i++) {
      const mk = M[i];
      if (mk < 0.003) continue;
      let cb = Cb[i] + (Cb2[i] - Cb[i]) * 0.4 * kTone * mk;
      let cr = Cr[i] + (Cr2[i] - Cr[i]) * 0.4 * kTone * mk;
      cr -= 0.3 * kRed * mk * Math.max(0, cr - crMean);
      let y = Y[i];
      y += (Math.log(1 + (beta - 1) * y) / lb - y) * lv.bright * kBright * mk;
      const o = i * 4;
      d[o] = (y + 1.402 * (cr - 0.5)) * 255;
      d[o + 1] = (y - 0.344136 * (cb - 0.5) - 0.714136 * (cr - 0.5)) * 255;
      d[o + 2] = (y + 1.772 * (cb - 0.5)) * 255;
    }
    og.putImageData(id, b.x, b.y);
  }
  return out;
}

// ---- 얼굴형: 턱선을 중심선 쪽으로 부드럽게 당기고(가장자리 C1 연속 커널), 눈은 아주 조금 키움
function warpFaces(cv, faces, lv) {
  const W = cv.width, H = cv.height, g = cv.getContext('2d', { willReadFrequently: true });
  for (const f of faces) {
    const fw = dist(f[234], f[454]);
    if (fw < 70) continue;
    const A = f[168], Bp = f[152];
    let ux = Bp.x - A.x, uy = Bp.y - A.y;
    const ul = Math.hypot(ux, uy) || 1; ux /= ul; uy /= ul;
    const axisDist = (p) => { const t = (p.x - A.x) * ux + (p.y - A.y) * uy; return Math.hypot(A.x + ux * t - p.x, A.y + uy * t - p.y); };
    const hR = axisDist(f[132]), hL = axisDist(f[361]), hMax = Math.max(hR, hL) || 1;
    const yaw = [Math.pow(hR / hMax, 2), Math.pow(hL / hMax, 2)];
    const ctrl = [];
    for (const [ir, il, s] of JAW) {
      [ir, il].forEach((idx, side) => {
        const P = f[idx];
        const t = (P.x - A.x) * ux + (P.y - A.y) * uy;
        const sc = s * lv.slim * yaw[side];
        const dx = (A.x + ux * t - P.x) * sc, dy = (A.y + uy * t - P.y) * sc;
        const mouth = side ? f[291] : f[61];
        const R = Math.min(0.22 * fw, 0.9 * dist(P, mouth));
        ctrl.push({ x: P.x, y: P.y, dx, dy, R2: R * R });
      });
    }
    ctrl.push({ x: Bp.x, y: Bp.y, dx: (A.x - Bp.x) * lv.chin, dy: (A.y - Bp.y) * lv.chin, R2: Math.pow(0.2 * fw, 2) });
    const eyes = [EYE_R, EYE_L].map((idx, k) => {
      let x = 0, y = 0;
      idx.forEach((i) => { x += f[i].x; y += f[i].y; });
      const ew = k ? dist(f[263], f[362]) : dist(f[33], f[133]);
      return { x: x / idx.length, y: y / idx.length, R2: ew * ew };
    });
    const b = bbox(f, FACE_OVAL, fw * 0.3, W, H);
    const src = g.getImageData(b.x, b.y, b.w, b.h), sd = src.data;
    const dst = g.createImageData(b.w, b.h), dd = dst.data;
    for (let y = 0; y < b.h; y++) {
      for (let x = 0; x < b.w; x++) {
        let qx = b.x + x, qy = b.y + y;
        for (const e of eyes) {
          const vx = qx - e.x, vy = qy - e.y, r2 = (vx * vx + vy * vy) / e.R2;
          if (r2 < 1) { const t = 1 - r2, k = 1 - lv.eye * t * t; qx = e.x + vx * k; qy = e.y + vy * k; }
        }
        let ox = 0, oy = 0, ws = 0;
        for (const c of ctrl) {
          const vx = qx - c.x, vy = qy - c.y, r2 = (vx * vx + vy * vy) / c.R2;
          if (r2 < 1) { const t = 1 - r2, w = t * t; ox += c.dx * w; oy += c.dy * w; ws += w; }
        }
        const nm = ws > 1 ? ws : 1;
        qx -= ox / nm; qy -= oy / nm;
        let fx = qx - b.x, fy = qy - b.y;
        fx = fx < 0 ? 0 : fx > b.w - 1.001 ? b.w - 1.001 : fx;
        fy = fy < 0 ? 0 : fy > b.h - 1.001 ? b.h - 1.001 : fy;
        const x0 = fx | 0, y0 = fy | 0, tx = fx - x0, ty = fy - y0;
        const i00 = (y0 * b.w + x0) * 4, i10 = i00 + 4, i01 = i00 + b.w * 4, i11 = i01 + 4, o = (y * b.w + x) * 4;
        for (let ch = 0; ch < 3; ch++) {
          const top = sd[i00 + ch] + (sd[i10 + ch] - sd[i00 + ch]) * tx;
          const bot = sd[i01 + ch] + (sd[i11 + ch] - sd[i01 + ch]) * tx;
          dd[o + ch] = top + (bot - top) * ty;
        }
        dd[o + 3] = 255;
      }
    }
    g.putImageData(dst, b.x, b.y);
  }
}

// ---- 합성: 스튜디오 조명 배경 + 사람 색 맞추기 + 가장자리 다듬기 + 빛 번짐 + 그림자 + 공통 질감
// (opts는 비교 시험용. 평소엔 전부 켜짐)
PB.COMPOSE_OPTS = { studio: true, harmonize: true, edge: true, tint: false, wrap: 'hair', paper: true };
function compositeSolid(base, photo, color) {
  const O = PB.COMPOSE_OPTS;
  const W = base.width, H = base.height, n = W * H;
  const [cr, cg, cb] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  const bd = base.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data;
  const fg = photo.fg;

  // 3) 가장자리: 살짝 안쪽으로(남은 배경 테두리 제거) + 렌즈처럼 아주 약간 부드럽게
  let A = photo.alpha;
  if (O.edge) {
    const t = new Float32Array(n);
    for (let i = 0; i < n; i++) { const a = A[i]; t[i] = a >= 1 ? 1 : a <= 0 ? 0 : Math.pow(a, 1.25); }
    const s = blurF(t, W, H, 1, 1);
    for (let i = 0; i < n; i++) t[i] = (t[i] + s[i]) * 0.5;
    A = t;
  }

  // 2) 사람 색 맞추기: 찍은 방의 조명 색(전체 평균의 치우침)을 절반쯤 걷어내고,
  //    배경색 쪽으로 아주 살짝, 플래시처럼 그늘을 조금 밝게
  let gR = 1, gG = 1, gB = 1, tR = 0, tG = 0, tB = 0;
  if (O.harmonize) {
    let sr = 0, sg = 0, sb = 0, c = 0;
    for (let i = 0; i < n; i += 7) { sr += bd[i * 4]; sg += bd[i * 4 + 1]; sb += bd[i * 4 + 2]; c++; }
    sr /= c; sg /= c; sb /= c;
    const gray = (sr + sg + sb) / 3, k = 0.5, clamp = (v) => Math.min(1.12, Math.max(0.9, v));
    gR = clamp(1 + (gray / sr - 1) * k); gG = clamp(1 + (gray / sg - 1) * k); gB = clamp(1 + (gray / sb - 1) * k);
    const lum = 0.299 * cr + 0.587 * cg + 0.114 * cb;
    if (O.tint !== false) { tR = (cr - lum) * 0.05; tG = (cg - lum) * 0.05; tB = (cb - lum) * 0.05; }
  }
  const lift = O.harmonize ? 0.25 : 0;

  // 빛 번짐 · 그림자용
  const inv = new Float32Array(n);
  for (let i = 0; i < n; i++) inv[i] = 1 - A[i];
  const thin = O.wrap === 'thin', hairOnly = O.wrap === 'hair';
  const wrap = blurF(inv, W, H, W * (thin ? 0.0035 : 0.012));
  const sh = new Float32Array(n), shift = Math.round(H * 0.012);
  for (let y = shift; y < H; y++) sh.set(A.subarray((y - shift) * W, (y - shift + 1) * W), y * W);
  const shadow = blurF(sh, W, H, W * 0.035);
  let wide = null, tex = null;
  if (O.paper) {
    // 정면 플래시가 사람 뒤 배경지에 만드는 넓고 부드러운 그림자
    const sh2 = new Float32Array(n), dy2 = Math.round(H * 0.025), dx2 = Math.round(W * 0.008);
    for (let y = dy2; y < H; y++) for (let x = dx2; x < W; x++) sh2[y * W + x] = A[(y - dy2) * W + (x - dx2)];
    wide = blurF(sh2, W, H, W * 0.06);
    // 종이·천 결: 아주 옅은 얼룩(큰 결 + 잔 결)
    const tw = Math.ceil(W / 6), th = Math.ceil(H / 6), t1 = new Float32Array(tw * th), t2 = new Float32Array(tw * th);
    for (let i = 0; i < t1.length; i++) { t1[i] = Math.random(); t2[i] = Math.random(); }
    const big = blurF(t1, tw, th, tw / 14, 3), small = blurF(t2, tw, th, 1, 2);
    tex = new Float32Array(n);
    for (let y = 0; y < H; y++) {
      const ty = Math.min(th - 1, (y / 6) | 0);
      for (let x = 0; x < W; x++) { const k = ty * tw + Math.min(tw - 1, (x / 6) | 0); tex[y * W + x] = (big[k] - 0.5) * 3.2 + (small[k] - 0.5) * 1.2; }
    }
  }

  const out = newCanvas(W, H), og = out.getContext('2d');
  const id = og.createImageData(W, H), d = id.data;
  const cx = W * 0.5, cy = H * 0.4, rx = 1 / (W * 0.75), ry = 1 / (H * 0.75);
  for (let y = 0, i = 0; y < H; y++) {
    const dy = (y - cy) * ry;
    for (let x = 0; x < W; x++, i++) {
      const a = A[i], o = i * 4;
      // 1) 배경: 같은 색이지만 가운데는 살짝 밝고 가장자리는 살짝 어둡게 (스튜디오 배경지 느낌)
      let f = 1;
      if (O.studio) { const dx = (x - cx) * rx, r2 = dx * dx + dy * dy; f = 1.05 - 0.17 * r2; f = f < 0.8 ? 0.8 : f; }
      if (O.paper) f *= (1.03 - 0.08 * (y / H)) * (1 + 0.016 * tex[i]);
      const shd = 1 - (0.1 * shadow[i] + (O.paper ? 0.17 * wide[i] : 0)) * (1 - a);
      const br = cr * f * shd, bgc = cg * f * shd, bb = cb * f * shd;
      if (a <= 0.001) {
        const nz = (Math.random() - 0.5) * 4;
        d[o] = br + nz; d[o + 1] = bgc + nz; d[o + 2] = bb + nz; d[o + 3] = 255;
        continue;
      }
      let r = bd[o], g = bd[o + 1], b = bd[o + 2];
      if (fg && a < 0.995) {
        const k = O.edge ? smooth01(0.8, 0.995, a) : smooth01(0.7, 0.98, a);
        r = fg[i * 3] * 255 + (r - fg[i * 3] * 255) * k;
        g = fg[i * 3 + 1] * 255 + (g - fg[i * 3 + 1] * 255) * k;
        b = fg[i * 3 + 2] * 255 + (b - fg[i * 3 + 2] * 255) * k;
      }
      if (O.harmonize) {
        r = r * gR + tR; g = g * gG + tG; b = b * gB + tB;
        r += lift * r * (255 - r) / 255 * (1 - r / 255);
        g += lift * g * (255 - g) / 255 * (1 - g / 255);
        b += lift * b * (255 - b) / 255 * (1 - b / 255);
      }
      // hair: 반투명한 곳(머리카락 끝)에만 배경빛을 섞고, 꽉 찬 피부는 그대로
      const lw = hairOnly ? a * wrap[i] * 0.55 * (1 - smooth01(0.55, 0.97, a)) : a * wrap[i] * (thin ? 0.22 : O.edge ? 0.5 : 0.42);
      r += (br - r) * lw; g += (bgc - g) * lw; b += (bb - b) * lw;
      const nz = (Math.random() - 0.5) * 4;
      d[o] = r * a + br * (1 - a) + nz;
      d[o + 1] = g * a + bgc * (1 - a) + nz;
      d[o + 2] = b * a + bb * (1 - a) + nz;
      d[o + 3] = 255;
    }
  }
  og.putImageData(id, 0, 0);
  return out;
}

// ---------------------------------------------------------------- 한 컷 완성 (피부 → 배경 → 얼굴형)
PB.compose = function (photo, bgColor, beauty) {
  const useBg = !!(bgColor && photo.alpha);
  const faces = photo.faces || [];
  const lv = LEVEL[beauty];
  const key = `${useBg ? bgColor : 'none'}|${lv && faces.length ? beauty : 'off'}`;
  photo._comp = photo._comp || new Map();
  if (photo._comp.has(key)) return photo._comp.get(key);
  const raw = photo.raw;
  const base = lv && faces.length ? smoothSkin(raw, faces, lv) : raw;
  let out;
  if (useBg) out = compositeSolid(base, photo, bgColor);
  else { out = newCanvas(raw.width, raw.height); out.getContext('2d').drawImage(base, 0, 0); }
  // 얼굴형은 건드리지 않음 (사용자 요청) — 피부톤만 보정
  photo._comp.set(key, out);
  return out;
};
})();
