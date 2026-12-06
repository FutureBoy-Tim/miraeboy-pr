/* =========================================================================
   미래소년 AI 앰배서더 — 자기 PR 페이지 위젯 (외부 라이브러리 없음)
   미래소년 AI 마케팅 연구소 · 이형진

   답을 얻는 순서 (위에서부터, 되는 첫 길을 씁니다)
   1) 서버 AI  — POST {question} → {answer}
        · Vercel에 이 저장소를 올리고 api/ask.js + GEMINI_API_KEY 를 넣으면
          같은 오리진에서 /api/ask 가 자동으로 잡힙니다(아래 ASK_ENDPOINT 가 null일 때).
   2) 내 키(BYOK) — 방문자가 ⚙ 에 넣은 Gemini 키로 브라우저에서 직접 호출
        · 키는 이 브라우저의 localStorage 에만 저장되고 화면에 다시 표시되지 않습니다.
   3) 준비된 답변 — kb.js 지식베이스의 키워드 매칭 (서버·키 없이도 완전 동작)

   서버 주소를 직접 고정하려면 아래 한 줄만 바꾸세요.
   ---------------------------------------------------------------------
   var ASK_ENDPOINT = "https://내-서버주소/api/ask";
   ---------------------------------------------------------------------
   우선순위: script data-endpoint > window.CONFIG.askEndpoint > window.AMBASSADOR_ENDPOINT
             > 위 변수 > 같은 오리진 자동 감지(/api/ask)
   서버 응답 형식: {answer:"..."}  ({reply:"..."}·{text:"..."}도 허용)
   키가 없으면 서버는 503 {error:"no_key"} 를 주고, 위젯은 다음 길로 넘어갑니다.
   ========================================================================= */
(function () {
  'use strict';

  /* ── 1. 서버 주소 (직접 고정할 때만) ─────────────────────────────── */
  var ASK_ENDPOINT = null;   // 예: "https://miraeboy-pr.vercel.app/api/ask"

  var GEMINI_MODEL = 'gemini-2.5-flash';
  var GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/models/' + GEMINI_MODEL + ':generateContent';
  var KEY_STORE = 'miraeboy_amb_gemini_key';
  var CHIPS = ['무엇을 하시나요?', '경력이 어떻게 되나요?', '어떤 도구를 만드셨나요?', '수업·강의 문의'];
  var GREETING = '안녕하세요. 미래소년 AI 마케팅 연구소 이형진 대표의 AI 앰배서더입니다.\n' +
                 '이 페이지에 정리된 내용만으로 답합니다. 궁금한 것을 눌러 보세요.';
  var UNKNOWN = {
    answer: '그건 제가 확인하지 못했습니다. mktcheatkey.com으로 문의해 주세요.',
    link: '문의: mktcheatkey.com',
    url: 'https://mktcheatkey.com'
  };

  /* ── 2. 설정 확인 ────────────────────────────────────────────────── */
  var script = document.currentScript;
  if (!script) {
    var all = document.getElementsByTagName('script');
    for (var i = all.length - 1; i >= 0; i--) {
      if (all[i].src && all[i].src.indexOf('widget.js') >= 0) { script = all[i]; break; }
    }
  }
  var BASE = script && script.src ? script.src.replace(/[^/]*$/, '') : '';

  function autoEndpoint() {
    if (!/^https?:$/.test(location.protocol)) return null;
    var h = location.hostname;
    if (!h) return null;
    if (/(^|\.)github\.io$/.test(h)) return null;          // 정적 호스팅: 서버 함수 없음
    if (h === 'localhost' || h === '127.0.0.1' || h === '::1') return null;
    return location.origin + '/api/ask';
  }

  function resolveEndpoint() {
    if (script && script.getAttribute('data-endpoint')) return script.getAttribute('data-endpoint');
    if (window.CONFIG && window.CONFIG.askEndpoint) return window.CONFIG.askEndpoint;
    if (window.AMBASSADOR_ENDPOINT) return window.AMBASSADOR_ENDPOINT;
    if (ASK_ENDPOINT) return ASK_ENDPOINT;
    return autoEndpoint();
  }

  var KB = (window.MIRAEBOY_KB && window.MIRAEBOY_KB.qa && window.MIRAEBOY_KB.qa.length) ? window.MIRAEBOY_KB : null;
  if (KB && KB.rules && KB.rules.unknown_answer) UNKNOWN.answer = KB.rules.unknown_answer;

  /* 서버 AI·내 키가 같은 근거를 쓰도록 프롬프트를 한 곳에서 만듭니다. */
  function buildSystemPrompt() {
    if (!KB) {
      return '당신은 이형진(미래소년 AI 마케팅 연구소)의 AI 앰배서더입니다. ' +
             '확인되지 않은 내용은 지어내지 말고 "' + UNKNOWN.answer + '"라고 답하세요.';
    }
    var head = '당신은 ' + KB.subject.brand + ' ' + KB.subject.role + ' ' + KB.subject.name + '의 AI 앰배서더입니다.\n' +
               '아래 근거에 있는 내용만으로 답하세요. 근거에 없는 질문에는 반드시 "' + KB.rules.unknown_answer + '"라고 답하세요.';
    var rules = '규칙: ' + (KB.rules.guardrails || []).join(' / ');
    var facts = '[사실]\n' + KB.facts.map(function (f, i) { return (i + 1) + '. ' + f; }).join('\n');
    var qa = '[자주 묻는 질문]\n' + KB.qa.map(function (q) {
      return 'Q: ' + q.question + '\nA: ' + q.answer;
    }).join('\n\n');
    return [head, rules, facts, qa].join('\n\n');
  }

  /* ── 3. 스타일 ──────────────────────────────────────────────────── */
  if (!document.getElementById('amb-widget-css')) {
    var link = document.createElement('link');
    link.id = 'amb-widget-css';
    link.rel = 'stylesheet';
    link.href = BASE + 'widget.css';
    document.head.appendChild(link);
  }

  var ICON_CHAT = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true">' +
    '<path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 9.7 9.7 0 0 1-3.2-.5L4 21l1.4-4.1A8.2 8.2 0 0 1 3 11.5 8.4 8.4 0 0 1 12 3a8.4 8.4 0 0 1 9 8.5Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>';
  var ICON_GEAR = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true">' +
    '<circle cx="12" cy="12" r="3.2" stroke="currentColor" stroke-width="1.7"/>' +
    '<path d="M19.4 13.5a7.8 7.8 0 0 0 0-3l1.7-1.2-1.9-3.3-2 .8a7.9 7.9 0 0 0-2.6-1.5L14.3 3h-3.8l-.3 2.3a7.9 7.9 0 0 0-2.6 1.5l-2-.8L3.7 9.3l1.7 1.2a7.8 7.8 0 0 0 0 3l-1.7 1.2 1.9 3.3 2-.8a7.9 7.9 0 0 0 2.6 1.5l.3 2.3h3.8l.3-2.3a7.9 7.9 0 0 0 2.6-1.5l2 .8 1.9-3.3-1.7-1.2Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>';

  /* ── 4. DOM ─────────────────────────────────────────────────────── */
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
        '<span class="amb-badge" id="amb-badge" data-mode="prepared">준비된 답변</span>' +
        '<button type="button" class="amb-gear" id="amb-gear" aria-label="앰배서더 설정" aria-expanded="false" aria-controls="amb-settings">' + ICON_GEAR + '</button>' +
        '<button type="button" class="amb-close" id="amb-close" aria-label="앰배서더 닫기">&times;</button>' +
      '</header>' +
      '<p class="amb-notice">이 페이지의 지식베이스(kb)에 있는 내용만 답합니다</p>' +
      '<div class="amb-settings" id="amb-settings" hidden>' +
        '<p class="amb-set-lead">서버에 Gemini 키가 연결되면 실제 AI가 답합니다. 아직 연결 전이라면 내 키로 체험할 수 있습니다.</p>' +
        '<label class="amb-set-label" for="amb-key">내 키로 체험(이 브라우저에만)</label>' +
        '<div class="amb-set-row">' +
          '<input id="amb-key" class="amb-key" type="password" inputmode="text" autocomplete="off" spellcheck="false" placeholder="Gemini API 키">' +
          '<button type="button" class="amb-key-save" id="amb-key-save">저장</button>' +
        '</div>' +
        '<p class="amb-set-state" id="amb-key-state">키 없음 — 지금은 준비된 답변으로 답합니다.</p>' +
        '<p class="amb-set-hint">키는 이 브라우저(localStorage)에만 저장되고, 화면에 다시 표시되지 않으며, 이 페이지 서버로 전송되지 않습니다. 답변은 Google Gemini API로만 직접 호출합니다. 공용 기기에서는 저장하지 마세요.</p>' +
        '<button type="button" class="amb-set-clear" id="amb-key-clear" hidden>저장한 키 삭제</button>' +
      '</div>' +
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
  var gearBtn = document.getElementById('amb-gear');
  var settings = document.getElementById('amb-settings');
  var keyInput = document.getElementById('amb-key');
  var keySave = document.getElementById('amb-key-save');
  var keyClear = document.getElementById('amb-key-clear');
  var keyState = document.getElementById('amb-key-state');
  var body = document.getElementById('amb-body');
  var chipsBox = document.getElementById('amb-chips');
  var form = document.getElementById('amb-form');
  var input = document.getElementById('amb-input');
  var badge = document.getElementById('amb-badge');

  var isOpen = false;
  var settingsOpen = false;
  var busy = false;
  var serverState = 'unknown';   // unknown | ok | nokey | error
  var keyBroken = false;

  /* ── 5. 키 보관 (localStorage, 화면에 다시 표시 안 함) ───────────── */
  function getKey() {
    try { return localStorage.getItem(KEY_STORE) || ''; } catch (e) { return ''; }
  }
  function saveKey(v) {
    try { localStorage.setItem(KEY_STORE, v); return true; } catch (e) { return false; }
  }
  function dropKey() {
    try { localStorage.removeItem(KEY_STORE); } catch (e) {}
  }

  function refreshKeyState() {
    var has = !!getKey();
    if (has) {
      keyState.textContent = '키 저장됨 — 이 브라우저에만 저장되어 있고, 입력값은 다시 표시하지 않습니다.';
      keyClear.hidden = false;
    } else {
      keyState.textContent = '키 없음 — 지금은 준비된 답변으로 답합니다.';
      keyClear.hidden = true;
    }
    if (!busy) setMode(defaultMode());
  }

  function defaultMode() {
    if (serverState === 'ok') return 'ai';
    if (getKey() && !keyBroken) return 'ai';
    return 'prepared';
  }

  /* ── 6. 렌더 ─────────────────────────────────────────────────────── */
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

  function addNote(text) {
    var p = document.createElement('p');
    p.className = 'amb-note';
    p.textContent = text;
    body.appendChild(p);
    body.scrollTop = body.scrollHeight;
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
    if (mode === 'ai') {
      badge.textContent = 'AI 응답';
      badge.setAttribute('data-mode', 'ai');
    } else {
      badge.textContent = '준비된 답변';
      badge.setAttribute('data-mode', 'prepared');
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

  /* ── 7. 준비된 답변 (규칙 기반) ─────────────────────────────────── */
  function normalize(s) {
    return String(s).toLowerCase()
      .replace(/[\s.,?!·…~'"“”‘’()\[\]{}<>\/\\|:;+\-—–_*=@#$%^&]/g, '');
  }

  function localAnswer(question) {
    var q = normalize(question);
    var best = null, bestScore = 0;
    ((KB && KB.qa) || []).forEach(function (item) {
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

  /* ── 8. 서버 AI ─────────────────────────────────────────────────── */
  function withTimeout(ms) {
    var ctrl = ('AbortController' in window) ? new AbortController() : null;
    return {
      signal: ctrl ? ctrl.signal : undefined,
      cancel: function () { if (ctrl) ctrl.abort(); },
      timer: ctrl ? setTimeout(function () { ctrl.abort(); }, ms) : null
    };
  }

  function askServer(question, endpoint) {
    var t = withTimeout(15000);
    return fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: question }),
      signal: t.signal
    }).then(function (res) {
      if (t.timer) clearTimeout(t.timer);
      if (res.status === 503) {
        serverState = 'nokey';
        throw new Error('no_key');
      }
      if (!res.ok) throw new Error('HTTP ' + res.status);
      serverState = 'ok';
      return res.json();
    }).then(function (data) {
      var a = data && (data.answer || data.reply || data.text);
      if (!a || typeof a !== 'string') throw new Error('응답 형식 오류');
      return a.trim();
    }).catch(function (err) {
      if (t.timer) clearTimeout(t.timer);
      if (serverState !== 'nokey') serverState = 'error';
      throw err;
    });
  }

  /* ── 9. 내 키(BYOK) — 브라우저에서 Gemini 직접 호출 ─────────────── */
  function askGemini(question, key) {
    var t = withTimeout(25000);
    return fetch(GEMINI_URL + '?key=' + encodeURIComponent(key), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: t.signal,
      body: JSON.stringify({
        system_instruction: { parts: [{ text: buildSystemPrompt() }] },
        contents: [{ role: 'user', parts: [{ text: question }] }],
        generationConfig: { temperature: 0.3, maxOutputTokens: 512 }
      })
    }).then(function (res) {
      if (t.timer) clearTimeout(t.timer);
      if (res.status === 400 || res.status === 401 || res.status === 403) {
        keyBroken = true;
        throw new Error('bad_key');
      }
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    }).then(function (data) {
      var cand = data && data.candidates && data.candidates[0];
      var parts = cand && cand.content && cand.content.parts;
      var text = (parts || []).map(function (p) { return p.text || ''; }).join('').trim();
      if (!text) throw new Error('빈 응답');
      return text;
    }).catch(function (err) {
      if (t.timer) clearTimeout(t.timer);
      throw err;
    });
  }

  /* ── 10. 질문 흐름 ──────────────────────────────────────────────── */
  function finish(typing, text, opts, mode) {
    typing.remove();
    setMode(mode || 'prepared');
    addMsg('bot', text, opts || null);
    busy = false;
  }

  function ask(question) {
    var q = String(question || '').trim();
    if (!q || busy) return;
    if (!isOpen) open();

    busy = true;
    input.value = '';
    addMsg('user', q);
    var typing = showTyping();
    var endpoint = resolveEndpoint();

    var steps = [];

    if (endpoint && serverState !== 'nokey') {
      steps.push(function () {
        return askServer(q, endpoint).then(function (answer) {
          finish(typing, answer, null, 'ai');
          return true;
        }).catch(function (err) {
          if (err && err.message === 'no_key' && window.console) {
            console.info('[앰배서더] 서버에 GEMINI_API_KEY가 없습니다 — 다음 길로 넘어갑니다.');
          }
          return false;
        });
      });
    }

    if (getKey() && !keyBroken) {
      steps.push(function () {
        return askGemini(q, getKey()).then(function (answer) {
          finish(typing, answer, null, 'ai');
          return true;
        }).catch(function (err) {
          if (err && err.message === 'bad_key') {
            addNote('입력한 키로는 답을 받지 못했습니다. ⚙에서 키를 다시 확인해 주세요.');
            keyBroken = true;
          }
          return false;
        });
      });
    }

    steps.push(function () {
      return new Promise(function (resolve) {
        setTimeout(function () {
          var r = localAnswer(q);
          finish(typing, r.text, r.link ? { link: r.link } : null, 'prepared');
          resolve(true);
        }, 380);
      });
    });

    (function next(i) {
      if (i >= steps.length) { busy = false; return; }
      steps[i]().then(function (done) { if (!done) next(i + 1); });
    })(0);
  }

  /* ── 11. 열고 닫기 · 설정 ───────────────────────────────────────── */
  function open() {
    if (isOpen) return;
    isOpen = true;
    panel.hidden = false;
    launcher.setAttribute('aria-expanded', 'true');
    launcher.classList.add('is-open');
    panel.focus({ preventScroll: true });
  }

  function close() {
    if (!isOpen) return;
    if (settingsOpen) toggleSettings(false);
    isOpen = false;
    panel.hidden = true;
    launcher.setAttribute('aria-expanded', 'false');
    launcher.classList.remove('is-open');
    launcher.focus({ preventScroll: true });
  }

  function toggleSettings(force) {
    settingsOpen = (typeof force === 'boolean') ? force : !settingsOpen;
    settings.hidden = !settingsOpen;
    gearBtn.setAttribute('aria-expanded', settingsOpen ? 'true' : 'false');
    gearBtn.classList.toggle('is-active', settingsOpen);
    if (settingsOpen) {
      refreshKeyState();
      keyInput.focus({ preventScroll: true });
    }
  }

  launcher.addEventListener('click', function () { isOpen ? close() : open(); });
  closeBtn.addEventListener('click', close);
  gearBtn.addEventListener('click', function () { toggleSettings(); });

  keySave.addEventListener('click', function () {
    var v = keyInput.value.trim();
    if (!v) {
      keyState.textContent = '키를 입력해 주세요.';
      return;
    }
    if (!saveKey(v)) {
      keyState.textContent = '이 브라우저에서는 저장이 막혀 있습니다. 시크릿 모드를 끄고 다시 시도해 주세요.';
      return;
    }
    keyInput.value = '';
    keyBroken = false;
    refreshKeyState();
    addNote('내 키가 이 브라우저에 저장되었습니다. 이제 질문하면 Gemini가 이 페이지의 kb를 근거로 답합니다.');
  });

  keyClear.addEventListener('click', function () {
    dropKey();
    keyBroken = false;
    keyInput.value = '';
    refreshKeyState();
    addNote('저장한 키를 지웠습니다. 이제 준비된 답변으로 답합니다.');
  });

  keyInput.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { e.preventDefault(); keySave.click(); }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (settingsOpen) { toggleSettings(false); return; }
    if (isOpen) close();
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

  /* ── 12. 시작 ───────────────────────────────────────────────────── */
  renderChips();
  addMsg('bot', GREETING);
  refreshKeyState();
  setMode(defaultMode());

  if (document.documentElement.getBoundingClientRect().width < 520) {
    launcher.classList.add('amb-launcher-compact');
  }

  window.MiraeboyAmbassador = {
    open: open,
    close: close,
    ask: ask,
    settings: function () { toggleSettings(true); },
    endpoint: resolveEndpoint,
    mode: function () { return badge.getAttribute('data-mode'); },
    serverState: function () { return serverState; },
    hasKey: function () { return !!getKey(); },
    kbSize: function () { return (KB && KB.qa ? KB.qa.length : 0); },
    prompt: buildSystemPrompt
  };
})();
