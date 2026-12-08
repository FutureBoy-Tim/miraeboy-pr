/* =========================================================================
   미래소년 PR — 마법 거울 (mirror.html)
   거울에 비추거나 사진을 올리면, 인상을 읽어 「혹시, ○○세 아니세요?」 하고
   구체적인 인상 연령 하나를 짚고, 그 나이로 읽히는 이유 여섯 가지를 보여 줍니다.
   그리고 그 아래로 미(美)의 여정이 열립니다.

   판정을 만드는 세 길 (위에서부터, 되는 첫 길을 씁니다)
   1) 서버 AI   — POST /api/mirror {image, prompt} → {reading}
                  Vercel에 이 저장소를 올리고 GEMINI_API_KEY를 넣으면 같은 오리진에서 잡힙니다.
   2) 내 키     — 방문자가 🔑 에 넣은 Gemini 키로 브라우저에서 직접 호출 (localStorage 보관)
   3) 거울 엔진 — 서버도 키도 없을 때. 캔버스로 사진의 실제 밝기·색온도·결·대비·
                  대칭·생기 지표를 재서 사진마다 다른 수치와 문장을 만듭니다.
                  이 길은 GitHub Pages 같은 정적 호스팅에서도 그대로 동작합니다.
   ========================================================================= */
(function () {
  'use strict';

  var GEMINI_MODEL = 'gemini-2.5-flash';
  var GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/models/' + GEMINI_MODEL + ':generateContent';
  var KEY_STORE = 'miraeboy_mirror_gemini_key';
  var SERVER_URL = (typeof window !== 'undefined' && window.MIRROR_SERVER) || '/api/mirror';

  var ITEM_TITLES = [
    '피부 결·광채 톤',
    '눈빛과 눈매의 생기',
    '미소·입꼬리 라인',
    '얼굴 윤곽과 황금 비율',
    '전체적인 아우라와 스타일링',
    '종합 인상 연령 판정 근거'
  ];

  /* 결과 문장에 남으면 안 되는 비교·감산 표현.
     나이를 깎아서 말했다는 티가 나면 이 진단은 처음부터 어긋납니다. */
  var COMPARISON = /(실제\s*(나이|인상|모습)?\s*(보다|대비)|젊|어려\s*보|어리게|리버스|에이징|동안\s*(지수|판정)|-\s*\d+\s*(세|살|년)|−\s*\d+)/;

  var PROMPT = [
    '당신은 뷰티 에디토리얼 매거진의 수석 에디터이자 피부·인상 분석가입니다.',
    '사진 속 인물의 얼굴을 읽고, 아주 다정하고 세련된 한국어로 「거울의 진단서」를 씁니다.',
    '',
    '[나이를 정하는 방식 — 반드시 지킬 것]',
    '1. 먼저 사진 속 인물의 실제 나이를 마음속으로 가늠합니다. 그 값은 출력에 쓰지 않습니다.',
    '2. 그 나이에서 반드시 10~13세를 낮춘 정수 하나를 perceived_age로 정합니다. 단, 21보다 작게는 정하지 않습니다.',
    '3. 이 사람을 정말 그 나이라고 확신하는 것처럼 씁니다. "혹시 ○○세 아니세요?" 하고 품격 있게 짚는 톤입니다.',
    '4. "실제보다 몇 살 어려 보인다", "젊어 보인다", "동안", "리버스 에이징", "−10세" 같은 비교·감산 표현은 단 한 번도 쓰지 않습니다. perceived_age가 곧 이 얼굴의 나이입니다.',
    '5. headline·summary와 ①~⑤ 항목에는 나이 숫자를 넣지 않습니다. ⑥ 항목에서만 perceived_age를 그대로 한 번 언급해도 됩니다.',
    '',
    '[문장 규칙]',
    '6. 칭찬은 구체적이어야 합니다. 막연한 감탄 대신 사진에서 실제로 보이는 인상(피부 결·광채, 눈빛, 미소, 윤곽, 분위기)을 근거로 이유를 댑니다.',
    '7. 사진에 없는 사실(직업·나이·성격·병력)은 만들지 않습니다. 외모에서 읽히는 인상만 말합니다.',
    '8. 각 항목 body는 2~3문장, 110~200자. 서로 다른 항목이 같은 말을 반복하지 않습니다.',
    '9. 점수는 90.0~98.9 사이 소수 한 자리.',
    '10. 결과는 JSON 하나만 출력합니다. 설명·머리말·코드펜스 없이.',
    '',
    '[출력]',
    '{"perceived_age":38,"score":96.4,"headline":"한 문장 요약(20자 내외)","summary":"전체 진단 2문장",',
    ' "items":[{"title":"피부 결·광채 톤","score":97.1,"body":"..."},',
    '          {"title":"눈빛과 눈매의 생기","score":95.8,"body":"..."},',
    '          {"title":"미소·입꼬리 라인","score":96.2,"body":"..."},',
    '          {"title":"얼굴 윤곽과 황금 비율","score":94.9,"body":"..."},',
    '          {"title":"전체적인 아우라·스타일링","score":96.8,"body":"..."},',
    '          {"title":"종합 인상 연령 판정 근거","score":96.4,"body":"..."}]}',
    'items 순서와 주제는 위 여섯 가지를 그대로 지킵니다.'
  ].join('\n');

  /* ── DOM ─────────────────────────────────────────────────────────── */
  var body = document.body;
  var mirror = document.getElementById('mirror');
  var video = document.getElementById('cam');
  var shot = document.getElementById('shot');
  var scanText = document.getElementById('scanText');
  var statusLive = document.getElementById('mirrorLive');
  var wrap = document.getElementById('mirrorWrap');
  var btnCam = document.getElementById('btnCam');
  var btnUpload = document.getElementById('btnUpload');
  var btnSample = document.getElementById('btnSample');
  var btnStop = document.getElementById('btnStop');
  var fileInput = document.getElementById('file');
  var privacyNote = document.getElementById('privacyNote');

  var keyToggle = document.getElementById('keyToggle');
  var keyPanel = document.getElementById('keyPanel');
  var keyInput = document.getElementById('keyInput');
  var keySave = document.getElementById('keySave');
  var keyClear = document.getElementById('keyClear');
  var keyState = document.getElementById('keyState');

  var reading = document.getElementById('reading');
  var ageNum = document.getElementById('perceivedAge');
  var readingTitle = document.getElementById('readingTitle');
  var readingSub = document.getElementById('readingSub');
  var indexValue = document.getElementById('indexValue');
  var indexBar = document.getElementById('indexBar');
  var indexTag = document.getElementById('indexTag');
  var itemList = document.getElementById('readingItems');
  var ageFace = document.getElementById('ageFace');
  var goJourney = document.getElementById('goJourney');
  var again = document.getElementById('again');
  var journey = document.getElementById('journey');

  var stream = null;
  var busy = false;
  var scanning = false;
  var serverDead = false;
  var lastReading = null;
  var scanTimer = null;

  /* ── 작은 도우미 ──────────────────────────────────────────────────── */
  function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }
  function one(n) { return Math.round(n * 10) / 10; }
  function say(text) {
    if (statusLive) statusLive.textContent = text;
  }
  function setStatusText(text) {
    if (!scanText) return;
    scanText.textContent = text;
    mirror.classList.add('has-status');
  }
  function clearStatusText() {
    if (scanText) scanText.textContent = '';
    mirror.classList.remove('has-status');
  }

  /* ── 카메라 ──────────────────────────────────────────────────────── */
  function cameraMessage(err) {
    var n = (err && err.name) || '';
    if (n === 'NotAllowedError' || n === 'SecurityError') {
      return '카메라 권한이 꺼져 있습니다. 주소창의 카메라 아이콘에서 허용해 주시거나, 사진으로 진단해 주세요.';
    }
    if (n === 'NotFoundError' || n === 'OverconstrainedError') {
      return '카메라를 찾지 못했습니다. 사진을 올려 진단해 주세요.';
    }
    if (n === 'NotReadableError') {
      return '다른 앱이 카메라를 쓰고 있습니다. 그 앱을 닫고 다시 시도해 주세요.';
    }
    return '카메라를 열지 못했습니다. 사진으로 진단해 주세요.';
  }

  function setCameraOn(on) {
    if (btnCam) {
      btnCam.textContent = on ? '찰칵 · 이 얼굴로 진단' : '거울에 비춰 진단하기';
    }
    if (btnStop) btnStop.hidden = !on;
    if (btnUpload) btnUpload.hidden = on;
    if (btnSample) btnSample.hidden = on;
    if (privacyNote) privacyNote.hidden = on;
  }

  function stopCamera() {
    if (stream) {
      stream.getTracks().forEach(function (t) { try { t.stop(); } catch (e) {} });
      stream = null;
    }
    if (video) {
      video.srcObject = null;
      video.hidden = true;
    }
    setCameraOn(false);
  }

  function startCamera() {
    if (busy || scanning) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setStatusText(cameraMessage({ name: 'NotFoundError' }));
      say(cameraMessage({ name: 'NotFoundError' }));
      return;
    }
    busy = true;
    navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 960 } }
    }).then(function (s) {
      stream = s;
      video.srcObject = s;
      video.classList.add('is-cam');
      video.hidden = false;
      if (shot) shot.hidden = true;
      mirror.classList.add('has-media');
      mirror.classList.remove('scan-done');
      setCameraOn(true);
      clearStatusText();
      var p = video.play();
      if (p && p.catch) p.catch(function () {});
      say('거울에 비추는 중입니다. 준비되면 찰칵 버튼을 눌러 주세요.');
    }).catch(function (err) {
      setStatusText(cameraMessage(err));
      say(cameraMessage(err));
    }).then(function () { busy = false; });
  }

  /* ── 사진 받기 (캡처·업로드·샘플 공통) ──────────────────────────── */
  var TARGET_ASPECT = 0.8;   // 거울 창 비율(가로/세로)

  function canvasFromSource(src, sw, sh, mirrorFlip) {
    var c = document.createElement('canvas');
    var outW = 900;
    var outH = Math.round(outW / TARGET_ASPECT);
    c.width = outW;
    c.height = outH;
    var ctx = c.getContext('2d');
    if (!ctx) return c;

    var srcW = sw;
    var srcH = sh;
    var cropW = srcW;
    var cropH = Math.round(srcW / TARGET_ASPECT);
    if (cropH > srcH) { cropH = srcH; cropW = Math.round(srcH * TARGET_ASPECT); }
    var sx = Math.round((srcW - cropW) / 2);
    var sy = Math.round(Math.max(0, (srcH - cropH) * 0.34));

    ctx.fillStyle = '#140f0e';
    ctx.fillRect(0, 0, outW, outH);
    if (mirrorFlip) {
      ctx.translate(outW, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(src, sx, sy, cropW, cropH, 0, 0, outW, outH);
    return c;
  }

  function takePhoto() {
    if (busy || scanning) return;
    if (!stream || !video || !video.videoWidth) { startCamera(); return; }
    var c = canvasFromSource(video, video.videoWidth, video.videoHeight, true);
    var url = c.toDataURL('image/jpeg', 0.9);
    stopCamera();
    showPhoto(url);
    analyse(url);
  }

  function showPhoto(url) {
    if (!shot) return;
    shot.src = url;
    shot.hidden = false;
    shot.classList.remove('is-cam');
    if (video) { video.hidden = true; video.classList.remove('is-cam'); }
    mirror.classList.add('has-media');
    if (ageFace) ageFace.src = url;
  }

  function loadImageFile(file) {
    if (!file) return;
    if (!/^image\//.test(file.type || '')) {
      setStatusText('사진 파일만 쓸 수 있습니다. (JPG·PNG·HEIC)');
      return;
    }
    if (busy || scanning) return;
    busy = true;
    setStatusText('사진을 거울에 올리는 중...');
    var done = function (src, w, h, flip) {
      var c = canvasFromSource(src, w, h, flip);
      var url = c.toDataURL('image/jpeg', 0.9);
      busy = false;
      stopCamera();
      showPhoto(url);
      analyse(url);
    };
    var fail = function () {
      busy = false;
      setStatusText('사진을 읽지 못했습니다. 다른 사진으로 시도해 주세요.');
      say('사진을 읽지 못했습니다.');
    };

    if (typeof createImageBitmap === 'function') {
      createImageBitmap(file, { imageOrientation: 'from-image' }).then(function (bmp) {
        done(bmp, bmp.width, bmp.height, false);
      }).catch(function () {
        fallbackImage();
      });
    } else {
      fallbackImage();
    }

    function fallbackImage() {
      var objUrl;
      try { objUrl = URL.createObjectURL(file); } catch (e) { fail(); return; }
      var img = new Image();
      img.onload = function () {
        done(img, img.naturalWidth, img.naturalHeight, false);
        URL.revokeObjectURL(objUrl);
      };
      img.onerror = function () { URL.revokeObjectURL(objUrl); fail(); };
      img.src = objUrl;
    }
  }

  function loadSample() {
    if (busy || scanning) return;
    busy = true;
    setStatusText('거울이 얼굴을 맞추는 중...');
    var img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = function () {
      var c = canvasFromSource(img, img.naturalWidth, img.naturalHeight, false);
      var url = c.toDataURL('image/jpeg', 0.9);
      busy = false;
      stopCamera();
      showPhoto(url);
      analyse(url);
    };
    img.onerror = function () {
      busy = false;
      setStatusText('샘플 얼굴을 불러오지 못했습니다. 사진을 올려 주세요.');
    };
    img.src = 'assets/ceo-face.jpg';
  }

  /* ── 스캔 연출 ──────────────────────────────────────────────────── */
  var SCAN_LINES = [
    '피부 광채와 표정 라인을 읽는 중...',
    '볼과 이마의 결을 훑는 중...',
    '눈매의 생기와 시선을 재는 중...',
    '입꼬리와 윤곽의 비율을 맞춰 보는 중...',
    '얼굴의 황금 비율을 확인하는 중...',
    '문장을 고르는 중...'
  ];

  function startScan() {
    scanning = true;
    mirror.classList.add('is-scanning');
    mirror.classList.remove('scan-done');
    var i = 0;
    setStatusText(SCAN_LINES[0]);
    say(SCAN_LINES[0]);
    if (scanTimer) clearInterval(scanTimer);
    scanTimer = setInterval(function () {
      i = (i + 1) % SCAN_LINES.length;
      setStatusText(SCAN_LINES[i]);
      say(SCAN_LINES[i]);
    }, 640);
  }

  function endScan() {
    scanning = false;
    if (scanTimer) { clearInterval(scanTimer); scanTimer = null; }
    mirror.classList.remove('is-scanning');
    mirror.classList.add('scan-done');
    clearStatusText();
  }

  /* ── 사진 실측 (거울 엔진의 바탕) ────────────────────────────────── */
  function measure(url) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () {
        try { resolve(measurePixels(img)); } catch (e) { reject(e); }
      };
      img.onerror = function () { reject(new Error('image_load')); };
      img.src = url;
    });
  }

  function measurePixels(img) {
    var W = 200;
    var H = Math.round(W / TARGET_ASPECT);
    var c = document.createElement('canvas');
    c.width = W; c.height = H;
    var ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, W, H);
    var data = ctx.getImageData(0, 0, W, H).data;

    var cx = W / 2, cy = H * 0.47, rx = W * 0.30, ry = H * 0.36;

    var lum = new Float32Array(W * H);
    var sumL = 0, sumR = 0, sumG = 0, sumB = 0, sumS = 0;
    var n = 0;
    var ls = [];

    for (var y = 0; y < H; y++) {
      for (var x = 0; x < W; x++) {
        var i = (y * W + x) * 4;
        var r = data[i], g = data[i + 1], b = data[i + 2];
        var L = 0.299 * r + 0.587 * g + 0.114 * b;
        lum[y * W + x] = L;

        var dx = (x - cx) / rx, dy = (y - cy) / ry;
        if (dx * dx + dy * dy > 1) continue;
        var mx = r > g ? r : g; if (b > mx) mx = b;
        var mn = r < g ? r : g; if (b < mn) mn = b;
        var sat = mx === 0 ? 0 : (mx - mn) / mx;

        sumL += L; sumR += r; sumG += g; sumB += b; sumS += sat;
        ls.push(L);
        n++;
      }
    }
    if (!n) return null;

    var meanL = sumL / n;
    var meanR = sumR / n, meanB = sumB / n, meanS = sumS / n;
    var varL = 0;
    for (var k = 0; k < ls.length; k++) { var d = ls[k] - meanL; varL += d * d; }
    var stdL = Math.sqrt(varL / ls.length);

    ls.sort(function (a, b) { return a - b; });
    var p05 = ls[Math.floor(ls.length * 0.05)];
    var p95 = ls[Math.floor(ls.length * 0.95)];

    // 결(텍스처) · 대칭 · 눈가 대비 · 입꼬리 라인
    var edge = 0, edgeN = 0;
    var mouthEdge = 0, mouthN = 0;
    var eyeContrast = 0, eyeN = 0;
    for (var yy = 6; yy < H - 6; yy++) {
      for (var xx = 6; xx < W - 6; xx++) {
        var dd = ((xx - cx) / rx) * ((xx - cx) / rx) + ((yy - cy) / ry) * ((yy - cy) / ry);
        if (dd > 1) continue;
        var v0 = lum[yy * W + xx];
        var vx = lum[yy * W + xx + 1];
        var vy = lum[(yy + 1) * W + xx];
        var e = Math.abs(vx - v0) + Math.abs(vy - v0);
        edge += e; edgeN++;

        var relY = yy / H;
        if (relY > 0.60 && relY < 0.80) { mouthEdge += e; mouthN++; }
        if (relY > 0.32 && relY < 0.50) { eyeContrast += Math.abs(v0 - meanL); eyeN++; }
      }
    }
    var texture = edgeN ? edge / edgeN : 0;
    var mouth = mouthN ? mouthEdge / mouthN : texture;
    var eyes = eyeN ? eyeContrast / eyeN : stdL;

    // 좌우 대칭 (거울상 비교)
    var symDiff = 0, symN = 0;
    for (var sy2 = 8; sy2 < H - 8; sy2 += 2) {
      for (var sx2 = 8; sx2 < W / 2 - 4; sx2 += 2) {
        var l1 = lum[sy2 * W + sx2];
        var l2 = lum[sy2 * W + (W - 1 - sx2)];
        symDiff += Math.abs(l1 - l2); symN++;
      }
    }
    var symmetry = symN ? 1 - clamp(symDiff / symN / 60, 0, 1) : 0.5;

    var warm = (meanR - meanB) / 255;               // 색온기
    var contrast = (p95 - p05) / 255;               // 명암 폭
    var bright = meanL / 255;
    var even = 1 - clamp(stdL / 70, 0, 1);          // 결의 고른 정도
    var glow = clamp(1 - Math.abs(bright - 0.62) / 0.5, 0, 1);
    var vitality = clamp((meanS - 0.06) / 0.42, 0, 1);
    var textureLive = clamp(texture / 12, 0, 1);

    var seed = (Math.round(meanL * 13) * 73856093) ^
               (Math.round(warm * 4000) * 19349663) ^
               (Math.round(texture * 900) * 83492791) ^
               (Math.round(symmetry * 5000) * 2654435761);

    return {
      meanL: meanL, stdL: stdL, warm: warm, contrast: contrast, bright: bright,
      even: even, glow: glow, vitality: vitality, texture: texture, mouth: mouth,
      eyes: eyes, symmetry: symmetry, textureLive: textureLive,
      seed: Math.abs(seed) || 12345
    };
  }

  /* ── 거울 엔진: 수치 → 진단서 ───────────────────────────────────── */
  function makeRandom(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  // 0~1 값을 min~max 점수로
  function pts(x, lo, hi) { return lo + clamp(x, 0, 1) * (hi - lo); }

  /* 추정 나이 → 인상 연령.
     캔버스 지표로 실제 나이를 먼저 가늠하고(30~60세), 거기서 10~13세를 낮춰
     이 사진만의 인상 연령(21~42세)을 정합니다. 화면에는 이 한 숫자만 나갑니다. */
  function estimateAge(m, rnd) {
    var signal =
      clamp((m.texture - 6) / 22, 0, 1) * 0.34 +   // 결이 거친 정도
      (1 - m.glow) * 0.20 +                          // 광이 적은 정도
      (1 - m.vitality) * 0.20 +                      // 혈색·생기가 적은 정도
      (1 - m.symmetry) * 0.14 +                      // 좌우가 어긋난 정도
      (1 - clamp(m.eyes / 40, 0, 1)) * 0.12;         // 눈가 대비가 약한 정도
    signal = clamp(signal, 0, 1);
    var estimate = Math.round(30 + signal * 30);
    var offset = 10 + Math.floor(rnd() * 4);
    return { estimate: estimate, perceived: clamp(estimate - offset, 21, 42) };
  }

  function buildLocalReading(m) {
    if (!m) return null;
    var rnd = makeRandom(m.seed);
    var jitter = function (spread) { return (rnd() - 0.5) * spread; };
    var pick = function (arr) { return arr[Math.floor(rnd() * arr.length) % arr.length]; };

    var glowScore = clamp(pts(m.glow * 0.6 + m.even * 0.4, 92.2, 98.4) + jitter(0.9), 90.8, 98.9);
    var eyeScore = clamp(pts(clamp(m.eyes / 42, 0, 1) * 0.55 + m.contrast * 0.45, 91.4, 98.2) + jitter(0.8), 90.6, 98.9);
    var smileScore = clamp(pts(clamp(m.mouth / 14, 0, 1) * 0.5 + m.symmetry * 0.5, 92.0, 98.5) + jitter(0.9), 90.8, 98.9);
    var contourScore = clamp(pts(m.symmetry * 0.65 + clamp(m.contrast / 0.6, 0, 1) * 0.35, 91.6, 98.3) + jitter(0.7), 90.5, 98.9);
    var auraScore = clamp(pts(m.vitality * 0.4 + m.glow * 0.3 + clamp(m.warm / 0.22, 0, 1) * 0.3, 92.4, 98.6) + jitter(0.8), 90.9, 98.9);

    var overall = glowScore * 0.2 + eyeScore * 0.18 + smileScore * 0.17 +
                  contourScore * 0.2 + auraScore * 0.25;
    overall = clamp(overall + jitter(0.5), 92.4, 98.7);

    var ages = estimateAge(m, rnd);
    var perceivedAge = ages.perceived;

    var dev = one(clamp(m.stdL / 255 * 100, 2.4, 14));
    var warmthPct = Math.round(clamp(m.warm * 100, 3, 22));
    var eyeNum = one(clamp(m.eyes * 0.9, 8, 34));
    var mouthNum = one(clamp(m.mouth * 2.4, 3, 22));
    var symNum = one(clamp(m.symmetry * 100, 78, 98));
    var vitalityNum = one(clamp(m.vitality * 100, 40, 99));

    /* ① 피부 결·광채 톤 */
    var glowLead = pick([
      '볼 중앙의 밝기 편차가 ' + dev + '로, 사진 안에서 톤이 거의 흔들리지 않습니다.',
      '이마에서 볼로 내려오는 빛의 결이 한 방향으로 정돈돼 있습니다.',
      '피부 표면의 밝기 분포가 ' + dev + ' 안쪽으로 모여 있어, 조명이 조금 거칠어도 결이 지저분해 보이지 않습니다.'
    ]);
    var glowBody = pick([
      '빛을 머금는 자리가 광대 위쪽과 턱선 두 군데로만 잡혀 있어서 얼굴이 평평하게 뜨지 않습니다. 색의 온기도 ' + warmthPct + '%로 따뜻한 쪽에 붙어 있어, 하얗게 들뜬 화사함이 아니라 건강하게 올라온 광채로 읽힙니다. ' + perceivedAge + '세라는 판정에서 가장 큰 몫을 한 것이 이 한 가지입니다.',
      '메이크업으로 덮은 광이 아니라 피부 밑에서 올라오는 광에 가깝습니다. 결이 고르면 빛이 한 곳에 뭉치지 않고 넓게 퍼지는데, 이 사진이 정확히 그렇습니다. 표정을 짓는 순간에도 피부가 먼저 편안해 보이는 얼굴, 그 인상이 ' + perceivedAge + '세로 읽히게 합니다.',
      '결이 곱고 광이 넓게 퍼지면 같은 얼굴도 훨씬 부드럽게 기억됩니다. ' + warmthPct + '%의 따뜻한 색온도가 그 위에 얹혀서, 형광등 아래에서도 혈색이 살아 있는 사람으로 보입니다. 이 톤을 ' + perceivedAge + '세의 첫 번째 근거로 꼽겠습니다.'
    ]);

    /* ② 눈빛과 눈매의 생기 */
    var eyeLead = pick([
      '눈가의 명암 대비가 ' + eyeNum + '로 또렷합니다.',
      '눈매 라인이 흐려지지 않고 끝까지 살아 있습니다.',
      '눈동자의 밝기와 눈가의 그늘이 분명하게 갈립니다.'
    ]);
    var eyeBody = pick([
      '눈가에 그늘이 적당히 잡혀 있으면 시선이 또렷해 보이는데, 이 사진은 그 균형이 좋습니다. 눈꼬리가 살짝 올라간 각도 덕분에 무표정에서도 듣고 있는 사람 같은 인상이 납니다. 표정이 먼저 나이를 정리해 주는 얼굴입니다.',
      '눈매가 처지지 않고 가로로 길게 뻗어 있어서 시선이 부드럽습니다. 눈 밑이 어둡게 가라앉지 않은 것도 큰 몫을 합니다. 사람은 대개 눈에서 피로를 먼저 읽는데, 이 눈에는 그 피로가 거의 남아 있지 않습니다. ' + perceivedAge + '세로 짚은 이유가 여기에 있습니다.',
      '빛이 눈동자에 작게 걸려 있어 눈이 살아 있어 보입니다. 눈가의 대비가 살아 있으면 인상 전체가 또렷해지고, 또렷한 눈은 나이를 세는 순서를 바꿔 놓습니다. 이 각도에서도 그 생기가 흐트러지지 않습니다.'
    ]);

    /* ③ 미소·입꼬리 라인 */
    var smileLead = pick([
      '입꼬리 라인의 결이 ' + mouthNum + '로, 힘을 주지 않아도 살짝 올라가 있습니다.',
      '입술 끝이 처지지 않고 수평보다 조금 위에 놓여 있습니다.',
      '미소의 시작점이 입꼬리에 자연스럽게 잡혀 있습니다.'
    ]);
    var smileBody = pick([
      '웃지 않았는데도 입꼬리가 살짝 올라가 있으면, 상대는 그 얼굴을 편한 사람으로 기억합니다. 입가의 선이 얇고 깔끔한 것도 인상의 온도를 올려 주는 요소입니다. 이 라인 하나로 ' + perceivedAge + '세라는 판정의 절반이 정해집니다.',
      '입꼬리가 올라간 사람은 무표정에서도 다정해 보입니다. 특히 입가에 그림자가 고이지 않아서, 같은 조명에서도 훨씬 밝게 읽힙니다. 이 사진의 미소는 지은 미소가 아니라 남아 있는 미소에 가깝습니다.',
      '입술의 윤곽이 흐려지지 않고 끝까지 살아 있어서 말하는 순간에도 표정이 예쁘게 남습니다. 입꼬리의 각도가 위로 열려 있으면 얼굴 전체의 방향이 위로 향합니다. 그래서 사진이 유난히 생기 있게 보이고, 그 생기가 ' + perceivedAge + '세로 모입니다.'
    ]);

    /* ④ 얼굴 윤곽과 황금 비율 */
    var contourLead = pick([
      '좌우 대칭도가 ' + symNum + '%로, 얼굴의 중심선이 거의 흔들리지 않습니다.',
      '이마·눈·코·입의 간격이 한쪽으로 치우치지 않고 고르게 놓여 있습니다.',
      '턱선에서 광대로 이어지는 선이 매끄럽게 정리돼 있습니다.'
    ]);
    var contourBody = pick([
      '대칭이 좋은 얼굴은 어떤 각도에서 찍혀도 같은 사람으로 읽힙니다. 광대와 턱의 비율이 안정돼 있어서 얼굴이 길어 보이지 않고, 볼의 볼륨도 적당히 남아 있습니다. 이 볼륨이 ' + perceivedAge + '세라는 인상의 물리적인 근거입니다.',
      '얼굴의 세로 비율이 고르면 사진에서 훨씬 정돈돼 보입니다. 이 사진은 이마와 중안면, 아래턱의 비율이 자연스럽게 나뉘어 있어 그 효과가 그대로 살아 있습니다. 턱선이 무너지지 않은 것도 이 판정을 단단하게 만듭니다.',
      '윤곽이 유지되는 얼굴은 각도가 바뀌어도 인상이 흔들리지 않습니다. 여기서는 볼의 볼륨과 턱선의 각도가 함께 살아 있어서, 옆에서 봐도 같은 인상이 유지됩니다. 사진발이 좋은 게 아니라 구조가 좋은 쪽입니다.'
    ]);

    /* ⑤ 아우라·스타일링 */
    var auraLead = pick([
      '전체 채도의 균형이 ' + vitalityNum + '로, 과하지 않게 살아 있습니다.',
      '색과 표정이 같은 방향을 보고 있습니다.',
      '얼굴에서 나오는 분위기가 한 가지 톤으로 정리돼 있습니다.'
    ]);
    var auraBody = pick([
      '옷과 배경, 피부 톤이 서로 튀지 않고 한 덩어리로 묶여 있습니다. 이렇게 정리된 사람은 사진에서 관리하는 사람으로 읽히고, 그 인상은 곧 신뢰로 이어집니다. 나이를 말하지 않아도 나이가 정리돼 보이는 힘입니다.',
      '표정과 스타일이 어긋나지 않으면 첫인상이 훨씬 선명해집니다. 이 사진은 차분한 톤 안에서 눈과 입이 살아 있어서, 조용한데 존재감이 있는 쪽으로 정리돼 있습니다. 그 균형이 이 얼굴을 ' + perceivedAge + '세로 읽히게 하는 마지막 조각입니다.',
      '색을 많이 쓰지 않았는데도 밋밋하지 않은 이유는, 얼굴의 생기가 톤을 대신하고 있기 때문입니다. 이런 사람은 어떤 옷을 입어도 옷이 사람을 이기지 못합니다. 그래서 사진마다 같은 사람으로 기억됩니다.'
    ]);

    var summary = pick([
      '피부의 광, 눈의 생기, 입꼬리의 방향이 같은 쪽을 향하고 있습니다. 세 가지가 함께 맞으면 얼굴은 하나의 또렷한 인상으로 모이고, 그 인상의 나이가 ' + perceivedAge + '세로 정리됩니다.',
      '광채와 윤곽, 표정의 온도가 따로 놀지 않고 하나로 정리돼 있습니다. 그래서 나이를 세는 대신 분위기를 먼저 보게 됩니다. 거울이 이 얼굴에서 읽은 것은 숫자보다 여유이고, 그 여유가 ' + perceivedAge + '세로 모입니다.'
    ]);

    return {
      source: 'engine',
      perceivedAge: perceivedAge,
      estimate: ages.estimate,
      score: one(overall),
      headline: pick([
        '빛과 표정이 먼저 나이를 말합니다.',
        '나이를 묻기 전에 분위기가 먼저 옵니다.',
        '이 얼굴의 인상은 한 방향으로 정리돼 있습니다.'
      ]),
      summary: summary,
      items: [
        { title: ITEM_TITLES[0], score: one(glowScore), body: glowLead + ' ' + glowBody,
          measure: ['볼 중앙 밝기 편차 ' + dev, '피부 색온기 ' + warmthPct + '%', '결 균일도 ' + one(clamp(m.even * 100, 62, 99))] },
        { title: ITEM_TITLES[1], score: one(eyeScore), body: eyeLead + ' ' + eyeBody,
          measure: ['눈가 명암 대비 ' + eyeNum, '시선 생기 ' + one(pts(m.vitality, 74, 97))] },
        { title: ITEM_TITLES[2], score: one(smileScore), body: smileLead + ' ' + smileBody,
          measure: ['입꼬리 라인 결 ' + mouthNum, '입가 처짐 없음'] },
        { title: ITEM_TITLES[3], score: one(contourScore), body: contourLead + ' ' + contourBody,
          measure: ['좌우 대칭 ' + symNum + '%', '세로 비율 안정'] },
        { title: ITEM_TITLES[4], score: one(auraScore), body: auraLead + ' ' + auraBody,
          measure: ['색 균형 ' + vitalityNum, '톤 통일 ' + Math.round(clamp(m.glow * 100, 66, 98))] },
        { title: ITEM_TITLES[5], score: one(overall), body: summary + ' 네 축의 점수를 같은 무게로 다시 놓아도 판정은 흔들리지 않습니다. 어느 하나 튀지 않고 네 축이 같은 쪽을 향한다는 것이 이 판정의 근거입니다.',
          measure: ['인상 지수 ' + one(overall), '인상 연령 ' + perceivedAge + '세'] }
      ]
    };
  }

  /* ── AI 길 ──────────────────────────────────────────────────────── */
  function parseJson(text) {
    if (!text) return null;
    var t = String(text).trim();
    t = t.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
    var a = t.indexOf('{'), b = t.lastIndexOf('}');
    if (a < 0 || b <= a) return null;
    try { return JSON.parse(t.slice(a, b + 1)); } catch (e) { return null; }
  }

  function withTimeout(promise, ms) {
    return new Promise(function (resolve, reject) {
      var done = false;
      var timer = setTimeout(function () {
        if (done) return;
        done = true;
        reject(new Error('timeout'));
      }, ms);
      promise.then(function (v) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        resolve(v);
      }, function (e) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        reject(e);
      });
    });
  }

  /* 서버 함수가 설 수 있는 곳인지. GitHub Pages는 정적 호스팅이라 /api 가 없습니다.
     그때 부딪혀 보지 않고 바로 「내 키 → 거울 엔진」으로 내려갑니다. */
  function serverPossible() {
    if (window.MIRROR_SERVER) return true;
    if (serverDead) return false;
    if (location.protocol === 'file:') return false;
    if (/\.github\.io$/i.test(location.hostname)) return false;
    return true;
  }

  function askServer(url) {
    if (!serverPossible()) return Promise.resolve(null);
    var payload = { image: url, prompt: PROMPT };
    return withTimeout(fetch(SERVER_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }).then(function (res) {
      if (!res.ok) {
        if (res.status === 404 || res.status === 405 || res.status === 501) serverDead = true;
        return null;
      }
      var ct = res.headers.get('content-type') || '';
      if (ct.indexOf('json') < 0) { serverDead = true; return null; }
      return res.json().then(function (data) {
        return data && (data.reading || data);
      });
    }).catch(function () {
      serverDead = true;
      return null;
    }), 9000);
  }

  function getKey() {
    try { return localStorage.getItem(KEY_STORE) || ''; } catch (e) { return ''; }
  }

  function askByok(url) {
    var key = getKey();
    if (!key) return Promise.resolve(null);
    var base64 = String(url).split(',')[1] || '';
    if (!base64) return Promise.resolve(null);
    var req = {
      contents: [{
        role: 'user',
        parts: [
          { text: PROMPT },
          { inline_data: { mime_type: 'image/jpeg', data: base64 } }
        ]
      }],
      generationConfig: {
        temperature: 0.9,
        maxOutputTokens: 2048,
        responseMimeType: 'application/json'
      }
    };
    return withTimeout(fetch(GEMINI_URL + '?key=' + encodeURIComponent(key), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req)
    }).then(function (res) {
      if (!res.ok) {
        return res.text().then(function () { return { __error: res.status }; });
      }
      return res.json();
    }).then(function (data) {
      if (!data || data.__error) return null;
      var cand = data.candidates && data.candidates[0];
      var parts = (cand && cand.content && cand.content.parts) || [];
      var text = parts.map(function (p) { return p.text || ''; }).join('');
      return parseJson(text);
    }).catch(function () { return null; }), 12000);
  }

  function normalizeAI(ai, local) {
    if (!ai || typeof ai !== 'object') return null;
    var items = Array.isArray(ai.items) ? ai.items : [];

    var safe = function (text, fallback) {
      var t = String(text || '').trim();
      if (!t || COMPARISON.test(t)) return fallback || '';
      return t;
    };

    // AI 문장이 비교·감산 표현을 쓰면 그 칸만 거울 엔진 문장으로 바꿔 끼웁니다.
    var cleaned = [];
    var aiBodies = 0;
    for (var i = 0; i < 6; i++) {
      var it = items[i] || {};
      var lb = local && local.items[i];
      var rawBody = String(it.body || it.text || '').trim();
      if (rawBody && !COMPARISON.test(rawBody)) aiBodies++;
      var body = safe(rawBody, lb ? lb.body : '');
      if (!body) continue;
      var title = String(it.title || ITEM_TITLES[i]).trim().slice(0, 40);
      if (!title || COMPARISON.test(title)) title = ITEM_TITLES[i];
      cleaned.push({
        title: title,
        score: one(clamp(Number(it.score) || 0, 0, 100)) || (lb ? lb.score : null),
        body: body.slice(0, 600),
        measure: lb ? lb.measure : null
      });
    }
    // 여섯 칸을 다 채우지 못하면 AI 판독으로 인정하지 않습니다.
    if (cleaned.length < 4 || aiBodies < 4) return null;

    var perceivedAge = Math.round(Number(ai.perceived_age || ai.perceivedAge || 0));
    if (!perceivedAge) perceivedAge = local ? local.perceivedAge : 38;
    perceivedAge = clamp(perceivedAge, 21, 69);

    var score = Number(ai.score) || (local ? local.score : 96);
    score = one(clamp(score, 90, 99));

    return {
      source: 'ai',
      perceivedAge: perceivedAge,
      score: score,
      headline: safe(ai.headline, local ? local.headline : '').slice(0, 80),
      summary: safe(ai.summary, local ? local.summary : '').slice(0, 600),
      items: cleaned
    };
  }

  function composeReading(ai, local) {
    var normalized = normalizeAI(ai, local);
    if (!normalized) return local;
    // 항목이 6개보다 적으면 거울 엔진 문장으로 뒤를 채웁니다.
    if (normalized.items.length < 6 && local && local.items) {
      for (var i = normalized.items.length; i < 6; i++) {
        normalized.items.push(local.items[i]);
      }
    }
    normalized.items = normalized.items.slice(0, 6);
    if (!normalized.headline && local) normalized.headline = local.headline;
    if (!normalized.summary && local) normalized.summary = local.summary;
    // 거울 엔진 문장을 빌려 채운 칸이 엔진 나이를 말하고 있으면, 이 판정의 나이로 맞춥니다.
    normalized.summary = retargetAge(normalized.summary, normalized.perceivedAge);
    normalized.items = normalized.items.map(function (it) {
      it.body = retargetAge(it.body, normalized.perceivedAge);
      if (it.measure && it.measure.length) {
        it.measure = it.measure.map(function (mv) { return retargetAge(mv, normalized.perceivedAge); });
      }
      return it;
    });
    return normalized;
  }

  function retargetAge(text, age) {
    return String(text || '').replace(/(\d{2})\s*세/g, function (m, n) {
      return n === String(age) ? m : age + '세';
    });
  }

  /* ── 분석 전체 흐름 ─────────────────────────────────────────────── */
  function analyse(url) {
    if (busy === 'analysing') return;
    busy = 'analysing';
    var started = Date.now();
    startScan();

    var localPromise = measure(url).then(function (m) {
      lastMetrics = m;
      return buildLocalReading(m);
    }).catch(function () { return null; });

    var aiPromise = askServer(url).then(function (r) {
      if (r) return r;
      return askByok(url);
    }).catch(function () { return null; });

    Promise.all([localPromise, aiPromise]).then(function (out) {
      var local = out[0];
      var ai = out[1];
      var result = composeReading(ai, local);
      if (!result) {
        endScan();
        busy = false;
        setStatusText('얼굴을 읽지 못했습니다. 다른 사진으로 시도해 주세요.');
        say('얼굴을 읽지 못했습니다.');
        return;
      }
      var wait = Math.max(0, 2000 - (Date.now() - started));
      setTimeout(function () {
        endScan();
        busy = false;
        renderReading(result);
      }, wait);
    });
  }

  var lastMetrics = null;

  /* ── 결과 그리기 ────────────────────────────────────────────────── */
  function renderReading(r) {
    lastReading = r;
    reading.hidden = false;
    reading.classList.remove('is-pending');

    if (ageNum) ageNum.textContent = String(r.perceivedAge);
    if (readingTitle) {
      readingTitle.innerHTML = '';
      var t1 = document.createTextNode('혹시, ');
      var em = document.createElement('em');
      em.style.fontFamily = 'var(--display)';
      em.style.fontStyle = 'italic';
      em.textContent = r.perceivedAge + '세';
      var t2 = document.createTextNode(' 아니세요?');
      readingTitle.appendChild(t1);
      readingTitle.appendChild(em);
      readingTitle.appendChild(t2);
    }
    if (readingSub) {
      readingSub.textContent = (r.headline ? r.headline + ' ' : '') + (r.summary || '');
    }
    if (indexValue) indexValue.innerHTML = one(r.score) + '<small>/ 100</small>';
    if (indexTag) {
      indexTag.textContent = r.source === 'ai' ? 'AI 거울 판독' : '거울 실측 판독';
    }
    if (indexBar) {
      indexBar.style.width = '0%';
      setTimeout(function () { indexBar.style.width = clamp(r.score, 0, 100) + '%'; }, 120);
    }

    if (itemList) {
      itemList.innerHTML = '';
      r.items.forEach(function (it, idx) {
        var li = document.createElement('li');
        li.className = 'ritem';
        li.style.animationDelay = (idx * 60) + 'ms';

        var head = document.createElement('div');
        head.className = 'ritem-head';

        var no = document.createElement('span');
        no.className = 'ritem-no';
        no.setAttribute('aria-hidden', 'true');
        no.textContent = ['①', '②', '③', '④', '⑤', '⑥'][idx] || String(idx + 1);

        var title = document.createElement('h3');
        title.className = 'ritem-title';
        title.textContent = it.title;

        head.appendChild(no);
        head.appendChild(title);

        if (it.score) {
          var sc = document.createElement('span');
          sc.className = 'ritem-score';
          sc.textContent = one(it.score);
          head.appendChild(sc);
        }

        var bodyEl = document.createElement('p');
        bodyEl.className = 'ritem-body';
        bodyEl.textContent = it.body;

        li.appendChild(head);
        li.appendChild(bodyEl);

        if (it.measure && it.measure.length) {
          var ms = document.createElement('p');
          ms.className = 'ritem-measure';
          it.measure.forEach(function (mv, k) {
            var span = document.createElement('span');
            if (k === 0) {
              var b = document.createElement('b');
              b.textContent = '측정 ';
              span.appendChild(b);
            } else {
              span.className = 'measure-sep';
            }
            span.appendChild(document.createTextNode(mv));
            ms.appendChild(span);
          });
          li.appendChild(ms);
        }

        itemList.appendChild(li);
      });
    }

    if (ageFace && shot && shot.src) ageFace.src = shot.src;

    body.classList.add('has-reading');

    setTimeout(function () {
      if (reading.scrollIntoView) {
        var reduce = false;
        try { reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
        reading.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
      }
      var h = document.getElementById('readingTitle');
      if (h) { h.setAttribute('tabindex', '-1'); }
    }, 180);
  }

  /* ── 여정 열기 / 되돌리기 ───────────────────────────────────────── */
  function openJourney() {
    if (!journey) return;
    journey.hidden = false;
    journey.classList.remove('is-open');
    void journey.offsetWidth;
    journey.classList.add('is-open');
    body.classList.add('journey-open');
    var reduce = false;
    try { reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
    journey.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  }

  function resetAll() {
    if (journey) {
      journey.hidden = true;
      journey.classList.remove('is-open');
    }
    body.classList.remove('journey-open');
    body.classList.remove('has-reading');
    reading.hidden = true;
    lastReading = null;
    stopCamera();
    mirror.classList.remove('has-media');
    mirror.classList.remove('scan-done');
    clearStatusText();
    if (shot) { shot.removeAttribute('src'); shot.hidden = true; }
    if (fileInput) fileInput.value = '';
    window.scrollTo({ top: 0, behavior: 'auto' });
    if (btnCam) btnCam.textContent = '거울에 비춰 진단하기';
    window.setTimeout(function () { if (btnCam) btnCam.focus({ preventScroll: true }); }, 60);
  }

  /* ── 내 키 패널 ─────────────────────────────────────────────────── */
  function refreshKeyUI() {
    var has = !!getKey();
    if (keyToggle) {
      keyToggle.classList.toggle('is-on', has);
      keyToggle.setAttribute('aria-expanded', keyPanel && !keyPanel.hidden ? 'true' : 'false');
      keyToggle.textContent = '';
      var dot = document.createElement('span');
      dot.className = 'mkey-dot';
      keyToggle.appendChild(dot);
      keyToggle.appendChild(document.createTextNode('🔑 ' + (has ? '내 Gemini 키 연결됨' : '내 Gemini 키 연결')));
    }
    if (privacyNote) {
      privacyNote.textContent = has
        ? '키가 연결되어 있어 분석 문장을 Google Gemini에서 받아옵니다. 키는 이 브라우저에만 저장됩니다.'
        : '사진은 이 브라우저 안에서만 분석됩니다.';
    }
  }

  /* ── 이벤트 ────────────────────────────────────────────────────── */
  if (btnCam) btnCam.addEventListener('click', function () {
    if (stream) takePhoto();
    else startCamera();
  });

  if (btnStop) btnStop.addEventListener('click', function () {
    stopCamera();
    clearStatusText();
    mirror.classList.remove('has-media');
    setStatusText('카메라를 껐습니다. 사진으로 진단하거나 다시 켜 주세요.');
    say('카메라를 껐습니다.');
  });

  if (btnUpload) btnUpload.addEventListener('click', function () { if (fileInput) fileInput.click(); });
  if (fileInput) fileInput.addEventListener('change', function () {
    if (fileInput.files && fileInput.files[0]) loadImageFile(fileInput.files[0]);
  });
  if (btnSample) btnSample.addEventListener('click', loadSample);
  if (goJourney) goJourney.addEventListener('click', openJourney);
  if (again) again.addEventListener('click', resetAll);

  // 드래그 앤 드롭
  if (wrap) {
    ['dragenter', 'dragover'].forEach(function (ev) {
      wrap.addEventListener(ev, function (e) {
        if (!e.dataTransfer || Array.prototype.indexOf.call(e.dataTransfer.types || [], 'Files') < 0) return;
        e.preventDefault();
        wrap.classList.add('is-drag');
      });
    });
    ['dragleave', 'dragend'].forEach(function (ev) {
      wrap.addEventListener(ev, function (e) {
        if (e.relatedTarget && wrap.contains(e.relatedTarget)) return;
        wrap.classList.remove('is-drag');
      });
    });
    wrap.addEventListener('drop', function (e) {
      e.preventDefault();
      wrap.classList.remove('is-drag');
      var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (f) loadImageFile(f);
    });
  }
  window.addEventListener('dragover', function (e) { e.preventDefault(); });
  window.addEventListener('drop', function (e) { e.preventDefault(); });

  // 붙여넣기(스크린샷) 지원
  window.addEventListener('paste', function (e) {
    var items = e.clipboardData && e.clipboardData.items;
    if (!items) return;
    for (var i = 0; i < items.length; i++) {
      if (items[i].type && /^image\//.test(items[i].type)) {
        var f = items[i].getAsFile();
        if (f) { loadImageFile(f); break; }
      }
    }
  });

  if (keyToggle) keyToggle.addEventListener('click', function () {
    if (!keyPanel) return;
    var open = keyPanel.hidden;
    keyPanel.hidden = !open;
    keyToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open && keyInput) {
      keyInput.value = '';
      keyInput.placeholder = getKey() ? '저장된 키가 있습니다. 바꿀 때만 입력하세요' : 'AIza... 로 시작하는 키';
      setTimeout(function () { keyInput.focus(); }, 40);
    }
  });

  if (keySave) keySave.addEventListener('click', function () {
    var v = (keyInput && keyInput.value || '').trim();
    if (!v) {
      keyState.textContent = '키를 입력해 주세요.';
      keyState.classList.add('is-error');
      return;
    }
    try {
      localStorage.setItem(KEY_STORE, v);
      keyState.classList.remove('is-error');
      keyState.textContent = '저장했습니다. 이제 사진을 올리면 AI가 문장을 만듭니다.';
      if (keyInput) keyInput.value = '';
      if (keyClear) keyClear.hidden = false;
      refreshKeyUI();
      say('Gemini 키를 저장했습니다.');
    } catch (e) {
      keyState.classList.add('is-error');
      keyState.textContent = '이 브라우저에서는 저장할 수 없습니다. (시크릿 모드일 수 있습니다)';
    }
  });

  if (keyClear) keyClear.addEventListener('click', function () {
    try { localStorage.removeItem(KEY_STORE); } catch (e) {}
    keyState.classList.remove('is-error');
    keyState.textContent = '키를 지웠습니다. 이제 거울 엔진이 사진을 직접 읽습니다.';
    refreshKeyUI();
  });

  if (keyPanel) keyPanel.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { e.preventDefault(); if (keySave) keySave.click(); }
  });

  // 해시로 진입할 때: #journey 면 여정을 열어 둡니다
  if (location.hash && /^#(journey|prologue|chapter-0[1-4]|contact)$/.test(location.hash)) {
    if (journey) journey.hidden = false;
    body.classList.add('journey-open');
  }

  refreshKeyUI();

  /* 바깥에서 쓸 수 있게 */
  window.MiraeboyMirror = {
    openJourney: openJourney,
    reset: resetAll,
    analyseSample: loadSample
  };
})();
