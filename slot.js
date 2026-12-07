/* =========================================================================
   미래소년 PR — 럭키 슬롯 인트로 (카지노 스테이지)
   · 3개 릴이 돌다가 하나씩 멈추고, 마지막 칸까지 대표 얼굴로 맞으면 잭팟
   · 잭팟 → "어, 대표님! 오늘 꼭 복권 사세요!" + 컨페티 + 미(美)의 여정 안내
   · "미의 여정 시작하기"를 눌러야 무대가 걷히고 소개서가 열림
   · 외부 라이브러리 없음. 모션 최소화 설정을 존중합니다.
   ========================================================================= */
(function () {
  'use strict';

  var stage = document.querySelector('.stage');
  var slot = document.getElementById('slot');
  if (!stage || !slot) return;

  var ICONS = {
    sparkle: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 3l1.9 6.3L20 11l-6.1 1.7L12 19l-1.9-6.3L4 11l6.1-1.7L12 3Z" stroke="currentColor" stroke-width="1.1" stroke-linejoin="round"/></svg>',
    diamond: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 3.5l5.6 5.7L12 20.5 6.4 9.2 12 3.5Z" stroke="currentColor" stroke-width="1.1" stroke-linejoin="round"/><path d="M6.4 9.2h11.2M12 3.5v17" stroke="currentColor" stroke-width=".8" opacity=".6"/></svg>',
    lip: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M9.5 21V9.6h5V21h-5Z" stroke="currentColor" stroke-width="1.1" stroke-linejoin="round"/><path d="M9.5 9.6V5.2c0-.6.4-1.1 1-1.2l2.4-.8c.7-.2 1.6.2 1.6 1v5.4" stroke="currentColor" stroke-width="1.1" stroke-linejoin="round"/></svg>',
    heart: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 20.5s-7-4.5-7-9a3.9 3.9 0 0 1 7-2.3 3.9 3.9 0 0 1 7 2.3c0 4.5-7 9-7 9Z" stroke="currentColor" stroke-width="1.1" stroke-linejoin="round"/></svg>',
    star: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 3.6l2.5 5.6 6 .6-4.5 4 1.3 5.9L12 16.6 6.7 19.7l1.3-5.9-4.5-4 6-.6L12 3.6Z" stroke="currentColor" stroke-width="1.05" stroke-linejoin="round"/></svg>',
    clover: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="9" cy="10" r="3.1" stroke="currentColor" stroke-width="1.1"/><circle cx="15" cy="10" r="3.1" stroke="currentColor" stroke-width="1.1"/><circle cx="9" cy="16" r="3.1" stroke="currentColor" stroke-width="1.1"/><circle cx="15" cy="16" r="3.1" stroke="currentColor" stroke-width="1.1"/></svg>'
  };
  var ORDER = ['sparkle', 'lip', 'diamond', 'heart', 'star', 'clover'];
  var ICON_COUNT = 9;
  var FACE = '<div class="sym sym-face" aria-hidden="true"><span class="face-ring">' +
    '<img src="assets/ceo-face.jpg" alt="" width="120" height="120" decoding="async"></span></div>';

  var reels = Array.prototype.slice.call(slot.querySelectorAll('.reel'));
  var strips = reels.map(function (r) { return r.querySelector('.reel-strip'); });
  var btn = document.getElementById('slot-btn');
  var lever = document.getElementById('slot-lever');
  var live = document.getElementById('slot-live');
  var controls = document.getElementById('stage-controls');
  var result = document.getElementById('stage-result');
  var jackpot = document.getElementById('jackpot');
  var go = document.getElementById('intro-go');
  var retry = document.getElementById('stage-retry');
  var skip = document.getElementById('stage-skip');
  var replay = document.getElementById('replay');
  var confettiBox = document.getElementById('confetti');

  var reduce = false;
  try {
    reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch (e) {}

  var spinning = false;
  var entering = false;

  var pre = new Image();
  pre.src = 'assets/ceo-face.jpg';

  function stripHTML(seed) {
    var html = '';
    for (var i = 0; i < ICON_COUNT; i++) {
      html += '<div class="sym" aria-hidden="true">' + ICONS[ORDER[(seed + i) % ORDER.length]] + '</div>';
    }
    return html + FACE;
  }

  function durations() {
    return reduce ? [220, 340, 460] : [1750, 2320, 2880];
  }

  function resetReels() {
    reels.forEach(function (reel, i) {
      var strip = strips[i];
      strip.innerHTML = stripHTML(Math.floor(Math.random() * ORDER.length) + i * 2);
      strip.style.transition = 'none';
      strip.style.transform = 'translateY(0)';
      reel.classList.remove('is-spinning', 'is-locked');
    });
    void slot.offsetWidth;
  }

  function setTheme(color) {
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute('content', color);
  }

  function spin() {
    if (spinning) return;
    spinning = true;

    stage.classList.remove('is-win');
    if (result) result.hidden = true;
    if (controls) controls.hidden = false;

    btn.disabled = true;
    if (lever) lever.disabled = true;

    resetReels();

    var d = durations();

    reels.forEach(function (reel, i) {
      var strip = strips[i];
      var symH = strip.firstElementChild.getBoundingClientRect().height || 100;
      reel.classList.add('is-spinning');
      strip.style.transition = 'transform ' + d[i] + 'ms cubic-bezier(.13,.72,.24,1)';
      strip.style.transform = 'translateY(' + (-symH * ICON_COUNT) + 'px)';

      window.setTimeout(function () {
        reel.classList.remove('is-spinning');
        reel.classList.add('is-locked');
        strip.style.transition = 'none';
      }, d[i] + 40);
    });

    window.setTimeout(win, d[2] + 300);
  }

  function win() {
    spinning = false;
    stage.classList.add('is-win');
    btn.disabled = false;
    if (lever) lever.disabled = false;

    if (controls) controls.hidden = true;
    if (result) result.hidden = false;

    if (live) {
      live.textContent = '잭팟입니다. 세 칸이 모두 이형진 대표의 얼굴로 맞았습니다. 어, 대표님, 오늘 꼭 복권 사세요.';
    }
    if (!reduce) confetti();
  }

  function confetti() {
    if (!confettiBox) return;
    var colors = ['#F6D694', '#EFD3A4', '#E7C48B', '#C99A55', '#FFF6E4', '#B87A68', '#F7EBDC'];
    var frag = document.createDocumentFragment();
    var count = window.innerWidth < 700 ? 40 : 66;
    for (var i = 0; i < count; i++) {
      var p = document.createElement('i');
      var round = i % 4 === 0;
      var size = 5 + Math.random() * 7;
      p.className = 'cf' + (round ? ' is-round' : '');
      p.style.left = (Math.random() * 100).toFixed(2) + '%';
      p.style.width = size.toFixed(1) + 'px';
      p.style.height = (round ? size : size * 1.8).toFixed(1) + 'px';
      p.style.background = colors[i % colors.length];
      p.style.setProperty('--dx', (Math.random() * 180 - 90).toFixed(0) + 'px');
      p.style.setProperty('--rot', (Math.random() * 760 - 180).toFixed(0) + 'deg');
      p.style.animationDuration = (2.2 + Math.random() * 1.7).toFixed(2) + 's';
      p.style.animationDelay = (Math.random() * 0.55).toFixed(2) + 's';
      frag.appendChild(p);
    }
    confettiBox.appendChild(frag);
    window.setTimeout(function () { confettiBox.innerHTML = ''; }, 4800);
  }

  function pullLever() {
    if (!lever || reduce) { spin(); return; }
    lever.classList.add('is-pulling');
    window.setTimeout(function () { lever.classList.remove('is-pulling'); }, 300);
    spin();
  }

  /* ── 무대 걷기 / 다시 세우기 ─────────────────────────────── */

  function enter(ev) {
    if (ev) ev.preventDefault();
    if (entering) return;
    entering = true;
    stage.classList.add('is-lifting');

    window.setTimeout(function () {
      document.documentElement.classList.remove('stage-locked');
      document.body.classList.remove('stage-locked');
      document.body.classList.add('pf-entered');
      stage.setAttribute('aria-hidden', 'true');
      setTheme('#FAF7F2');
      window.scrollTo(0, 0);

      if (window.MiraeboyJourney && window.MiraeboyJourney.focusFirst) {
        window.MiraeboyJourney.focusFirst();
      }
      entering = false;
    }, reduce ? 30 : 470);
  }

  function lock(ev) {
    if (ev) ev.preventDefault();
    document.documentElement.classList.add('stage-locked');
    document.body.classList.add('stage-locked');
    document.body.classList.remove('pf-entered');
    stage.classList.remove('is-lifting', 'is-win');
    stage.removeAttribute('aria-hidden');
    setTheme('#140F0E');
    window.scrollTo(0, 0);

    spinning = false;
    btn.disabled = false;
    if (lever) lever.disabled = false;
    if (result) result.hidden = true;
    if (controls) controls.hidden = false;
    resetReels();
    window.setTimeout(function () { btn.focus({ preventScroll: true }); }, 60);
  }

  /* ── 연결 ─────────────────────────────────────────────── */

  if (btn) btn.addEventListener('click', function () {
    if (lever && !reduce) {
      lever.classList.add('is-pulling');
      window.setTimeout(function () { lever.classList.remove('is-pulling'); }, 300);
    }
    spin();
  });
  if (lever) lever.addEventListener('click', pullLever);
  if (retry) retry.addEventListener('click', spin);
  if (go) go.addEventListener('click', enter);
  if (skip) skip.addEventListener('click', enter);
  if (replay) replay.addEventListener('click', lock);

  /* 해시로 들어온 경우(공유 링크·뒤로가기)에는 무대를 건너뜁니다 */
  function reveal() {
    document.documentElement.classList.remove('stage-locked');
    document.body.classList.remove('stage-locked');
    document.body.classList.add('pf-entered');
    stage.classList.remove('is-lifting');
    stage.setAttribute('aria-hidden', 'true');
    setTheme('#FAF7F2');
  }

  var hash = (location.hash || '').replace('#', '');
  if (hash && /^(journey|prologue|chapter-0[1-4])$/.test(hash)) reveal();

  resetReels();

  // 검수·시연용 훅 (페이지 동작에는 영향 없음)
  window.MiraeboySlot = { spin: spin, finish: win, enter: enter, lock: lock, reveal: reveal };
})();
