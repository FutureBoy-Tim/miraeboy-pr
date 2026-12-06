/* =========================================================================
   미래소년 AI 앰배서더 — 자기 PR 샘플 페이지 위젯 (외부 라이브러리 없음)
   미래소년 AI 마케팅 연구소 · 2026-12-07 EDUCOS 수업 시연용

   어떻게 동작하나
   1) 아래 ASK_ENDPOINT 에 서버 함수 주소가 있으면
        POST {question:"..."}  →  {answer:"..."}
      를 받아 그 답을 화면에 띄우고 배지를 「AI 응답」으로 바꿉니다.
   2) 주소가 없거나 호출이 실패하면, kb.js(사실 지식베이스)의 키워드 매칭으로
      답하고 배지는 「시연 모드」로 유지됩니다. (서버 없이도 완전 동작)

   진짜 AI로 바꾸는 방법 — 아래 한 줄만 고치면 됩니다.
   ---------------------------------------------------------------------
   var ASK_ENDPOINT = "https://내-서버주소/api/ask";   ← 주소를 넣으면 끝
   ---------------------------------------------------------------------
   주소는 window.CONFIG.askEndpoint 또는 window.AMBASSADOR_ENDPOINT 로도
   넣을 수 있습니다(우선순위: script data-endpoint > window.CONFIG > 전역 > 위 변수).
   서버 응답 형식은 {answer:"..."} 이면 되고, {reply:"..."}·{text:"..."}도 받습니다.
   ========================================================================= */
(function () {
  'use strict';

  /* ── 1. 서버 연결 (한 줄 교체 지점) ───────────────────────────────── */
  var ASK_ENDPOINT = null;   // 예: "https://miraeboy-ambassador.vercel.app/api/ask"

  /* ── 2. 설정 ──────────────────────────────────────────────────────── */
  var script = document.currentScript;
  if (!script) {
    var all = document.getElementsByTagName('script');
    for (var i = all.length - 1; i >= 0; i--) {
      if (all[i].src && all[i].src.indexOf('widget.js') >= 0) { script = all[i]; break; }
    }
  }
  var BASE = script && script.src ? script.src.replace(/[^/]*$/, '') : '';

  function resolveEndpoint() {
    if (script && script.getAttribute('data-endpoint')) return script.getAttribute('data-endpoint');
    if (window.CONFIG && window.CONFIG.askEndpoint) return window.CONFIG.askEndpoint;
    if (window.AMBASSADOR_ENDPOINT) return window.AMBASSADOR_ENDPOINT;
    return ASK_ENDPOINT || null;
  }

  var CHIPS = ['무엇을 하시나요?', '경력이 어떻게 되나요?', '어떤 도구를 만드셨나요?', '수업·강의 문의'];
  var GREETING = '안녕하세요. 미래소년 AI 마케팅 연구소 이형진 대표의 AI 앰배서더입니다.\n' +
                 '대표님이 공개한 내용만으로 답합니다. 궁금한 것을 눌러 주세요.';
  var UNKNOWN = {
    answer: '그건 제가 지어내지 않습니다. 아래 연락처로 문의해 주세요.',
    link: '문의: mktcheatkey.com',
    url: 'https://mktcheatkey.com'
  };

  /* kb.js 가 없어도 위젯이 살아 있도록 두는 최소 지식 */
  var MINI_KB = {
    qa: [
      { id: 'who', keywords: ['누구', '소개', '어떤사람'],
        answer: '미래소년 AI 마케팅 연구소를 운영하는 이형진입니다. 광고·프로모션 기획 28년차이고, 지금은 화장품·병원·가게 사장님을 위한 AI 도구를 만듭니다.' },
      { id: 'career', keywords: ['경력', '몇년', '28년'],
        answer: '광고·프로모션 기획 28년차입니다. 대행사에서 신제품 론칭과 캠페인을 기획하고 운영했습니다.' },
      { id: 'tools', keywords: ['도구', '서비스', '제품'],
        answer: '마케팅 치트키, 코스메틱 치트키, 가게필름 세 가지를 대표로 운영합니다. 페이지의 작업물 카드에서 바로 열 수 있습니다.' },
      { id: 'lecture', keywords: ['수업', '강의', '문의'],
        answer: '수업·강의는 EDUCOS 같은 기관과 기업에서 진행합니다. 일정은 사이트로 문의해 주세요.' }
    ]
  };

  var KB = (window.MIRAEBOY_KB && window.MIRAEBOY_KB.qa && window.MIRAEBOY_KB.qa.length) ? window.MIRAEBOY_KB : MINI_KB;
  if (KB.unknown_answer) UNKNOWN.answer = KB.unknown_answer;

  /* ── 3. 스타일 · 아이콘 ───────────────────────────────────────────── */
  if (!document.getElementById('amb-widget-css')) {
    var link = document.createElement('link');
    link.id = 'amb-widget-css';
    link.rel = 'stylesheet';
    link.href = BASE + 'widget.css';
    document.head.appendChild(link);
  }

  var ICON_CHAT = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true">' +
    '<path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 9.7 9.7 0 0 1-3.2-.5L4 21l1.4-4.1A8.2 8.2 0 0 1 3 11.5 8.4 8.4 0 0 1 12 3a8.4 8.4 0 0 1 9 8.5Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>';

  /* ── 4. DOM ──────────────────────────────────────────────────────── */
  var root = document.createElement('div');
  root.className = 'amb';
  root.innerHTML =
    '<button type="button" class="amb-launcher" id="amb-launcher" aria-expanded="false" aria-controls="amb-panel" aria-label="AI 앰배서더 열기">' +
      '<span class="amb-launcher-icon">' + ICON_CHAT + '</span>' +
      '<span class="amb-launcher-text">AI 앰배서더<span class="amb-launcher-sub">이형진에게 묻기</span></span>' +
    '</button>' +
    '<section class="amb-panel" id="amb-panel" role="dialog" aria-labelledby="amb-title" aria-modal="false" tabindex="-1" hidden>' +
      '<header class="amb-head">' +
        '<span class="amb-avatar" aria-hidden="true">미</span>' +
        '<div class="amb-head-text">' +
          '<p class="amb-title" id="amb-title">미래소년 AI 앰배서더</p>' +
          '<p class="amb-sub">이형진 · 미래소년 AI 마케팅 연구소</p>' +
        '</div>' +
        '<span class="amb-badge" id="amb-badge" data-mode="demo">시연 모드</span>' +
        '<button type="button" class="amb-close" id="amb-close" aria-label="앰배서더 닫기">&times;</button>' +
      '</header>' +
      '<p class="amb-notice">시연용 AI 앰배서더 · 실제 상담이 접수되지 않습니다</p>' +
      '<div class="amb-body" id="amb-body" role="log" aria-live="polite" aria-relevant="additions text"></div>' +
      '<div class="amb-chips" id="amb-chips" aria-label="자주 묻는 질문"></div>' +
      '<form class="amb-form" id="amb-form" autocomplete="off">' +
        '<label class="amb-sr" for="amb-input">질문 입력</label>' +
        '<input id="amb-input" class="amb-input" type="text" placeholder="궁금한 것을 적어 주세요" maxlength="200" enterkeyhint="send">' +
        '<button type="submit" class="amb-send" aria-label="보내기">' +
          '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true"><path d="M4 12 20 4l-3.2 16-4.6-5.6L4 12Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>' +
        '</button>' +
      '</form>' +
    '</section>';
  document.body.appendChild(root);

  var launcher = document.getElementById('amb-launcher');
  var panel = document.getElementById('amb-panel');
  var closeBtn = document.getElementById('amb-close');
  var body = document.getElementById('amb-body');
  var chipsBox = document.getElementById('amb-chips');
  var form = document.getElementById('amb-form');
  var input = document.getElementById('amb-input');
  var badge = document.getElementById('amb-badge');

  var isOpen = false;
  var busy = false;
  var serverAnswered = false;

  /* ── 5. 렌더 ─────────────────────────────────────────────────────── */
  function addMsg(who, text, opts) {
    opts = opts || {};
    var row = document.createElement('div');
    row.className = 'amb-msg amb-msg-' + who;

    var bubble = document.createElement('div');
    bubble.className = 'amb-bubble';
    String(text).split('\n').forEach(function (line, idx) {
      if (idx) bubble.appendChild(document.createElement('br'));
      bubble.appendChild(document.createTextNode(line));
    });
    row.appendChild(bubble);

    if (opts.link) {
      var a = document.createElement('a');
      a.className = 'amb-link';
      a.href = opts.link.url;
      a.target = '_blank';
      a.rel = 'noopener';
      a.textContent = opts.link.label;
      row.appendChild(a);
    }
    body.appendChild(row);
    body.scrollTop = body.scrollHeight;
    return row;
  }

  function showTyping() {
    var row = document.createElement('div');
    row.className = 'amb-msg amb-msg-bot amb-typing';
    row.setAttribute('aria-label', '답변 작성 중');
    row.innerHTML = '<div class="amb-bubble"><span class="amb-dot"></span><span class="amb-dot"></span><span class="amb-dot"></span></div>';
    body.appendChild(row);
    body.scrollTop = body.scrollHeight;
    return row;
  }

  function setMode(mode) {
    if (mode === 'server') {
      serverAnswered = true;
      badge.textContent = 'AI 응답';
      badge.setAttribute('data-mode', 'server');
    } else {
      badge.textContent = '시연 모드';
      badge.setAttribute('data-mode', 'demo');
    }
  }

  function renderChips() {
    CHIPS.forEach(function (q) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'amb-chip';
      b.textContent = q;
      b.addEventListener('click', function () { ask(q); });
      chipsBox.appendChild(b);
    });
  }

  /* ── 6. 답 찾기 (규칙 기반) ──────────────────────────────────────── */
  function normalize(s) {
    return String(s).toLowerCase()
      .replace(/[\s.,?!·…~'"“”‘’()\[\]{}<>\/\\|:;+\-—–_*=@#$%^&]/g, '');
  }

  function localAnswer(question) {
    var q = normalize(question);
    var best = null;
    var bestScore = 0;
    var list = KB.qa || [];

    list.forEach(function (item) {
      var score = 0;
      (item.keywords || []).forEach(function (kw) {
        var k = normalize(kw);
        if (k && q.indexOf(k) !== -1) score += k.length;
      });
      if (score > bestScore) { bestScore = score; best = item; }
    });

    if (best && bestScore >= 2) return { text: best.answer, hit: best.id };
    return { text: UNKNOWN.answer, link: { label: UNKNOWN.link, url: UNKNOWN.url }, hit: null };
  }

  /* ── 7. 서버 호출 (설정돼 있을 때만) ─────────────────────────────── */
  function askServer(question, endpoint) {
    var ctrl = ('AbortController' in window) ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 12000) : null;

    return fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: question }),
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (res) {
      if (timer) clearTimeout(timer);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    }).then(function (data) {
      var answer = data && (data.answer || data.reply || data.text);
      if (!answer || typeof answer !== 'string') throw new Error('응답 형식 오류');
      return answer.trim();
    }).catch(function (err) {
      if (timer) clearTimeout(timer);
      throw err;
    });
  }

  /* ── 8. 질문 흐름 ────────────────────────────────────────────────── */
  function ask(question) {
    var q = String(question || '').trim();
    if (!q || busy) return;
    if (!isOpen) open();

    busy = true;
    input.value = '';
    addMsg('user', q);
    var typing = showTyping();
    var endpoint = resolveEndpoint();

    function finish(text, opts) {
      typing.remove();
      addMsg('bot', text, opts);
      busy = false;
    }

    if (endpoint) {
      askServer(q, endpoint).then(function (answer) {
        setMode('server');
        finish(answer);
      }).catch(function (err) {
        setMode('demo');
        if (window.console && console.warn) {
          console.warn('[앰배서더] 서버 응답 실패 — 내장 답변으로 폴백:', err && err.message);
        }
        var r = localAnswer(q);
        finish(r.text, r.link ? { link: r.link } : null);
      });
    } else {
      setTimeout(function () {
        var r = localAnswer(q);
        finish(r.text, r.link ? { link: r.link } : null);
      }, 420);
    }
  }

  /* ── 9. 열고 닫기 ────────────────────────────────────────────────── */
  function open() {
    if (isOpen) return;
    isOpen = true;
    panel.hidden = false;
    launcher.setAttribute('aria-expanded', 'true');
    launcher.classList.add('is-open');
    document.documentElement.classList.add('amb-open');
    panel.focus({ preventScroll: true });
  }

  function close() {
    if (!isOpen) return;
    isOpen = false;
    panel.hidden = true;
    launcher.setAttribute('aria-expanded', 'false');
    launcher.classList.remove('is-open');
    document.documentElement.classList.remove('amb-open');
    launcher.focus({ preventScroll: true });
  }

  launcher.addEventListener('click', function () { isOpen ? close() : open(); });
  closeBtn.addEventListener('click', close);

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && isOpen) close();
  });

  document.addEventListener('click', function (e) {
    var trigger = e.target.closest ? e.target.closest('[data-amb-open]') : null;
    if (trigger) {
      e.preventDefault();
      open();
      if (trigger.getAttribute('data-amb-ask')) ask(trigger.getAttribute('data-amb-ask'));
    }
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    ask(input.value);
  });

  /* ── 10. 시작 ────────────────────────────────────────────────────── */
  renderChips();
  addMsg('bot', GREETING);
  setMode('demo');

  if (document.documentElement.getBoundingClientRect().width < 520) {
    launcher.classList.add('amb-launcher-compact');
  }
  if (resolveEndpoint() && window.console && console.info) {
    console.info('[앰배서더] 서버 엔드포인트 연결:', resolveEndpoint());
  }

  window.MiraeboyAmbassador = {
    open: open,
    close: close,
    ask: ask,
    mode: function () { return serverAnswered ? 'server' : 'demo'; },
    endpoint: resolveEndpoint,
    kbSize: function () { return (KB.qa || []).length; }
  };
})();
