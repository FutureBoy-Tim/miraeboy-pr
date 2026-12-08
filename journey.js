/* =========================================================================
   미래소년 PR — 미(美)의 여정 : 단계 선택형 소개서
   · 4단계 중 고른 단계의 내용만 열립니다
   · 상단 목차·단계 카드·이전/다음 버튼·#hash 로 이동
   ========================================================================= */
(function () {
  'use strict';

  var STEPS = {
    1: '01 · 출발점',
    2: '02 · 전환점',
    3: '03 · 증명',
    4: '04 · 초대'
  };
  var HASH_TO_STEP = {
    'journey': 1,
    'prologue': 1,
    'chapter-01': 1,
    'chapter-02': 2,
    'chapter-03': 3,
    'chapter-04': 4
  };

  var cards = Array.prototype.slice.call(document.querySelectorAll('.jnav-card'));
  var links = Array.prototype.slice.call(document.querySelectorAll('.top-nav a[data-goto-step]'));
  var panels = Array.prototype.slice.call(document.querySelectorAll('.jpanel'));
  var prevBtn = document.querySelector('[data-step-move="prev"]');
  var nextBtn = document.querySelector('[data-step-move="next"]');
  var nowEl = document.getElementById('jstep-now');
  var labelEl = document.getElementById('jstep-label');
  var jstage = document.getElementById('jstage');
  var journey = document.getElementById('journey');
  var jnav = document.querySelector('.jnav');

  if (!panels.length) return;

  var current = 0;

  function pad(n) { return n < 10 ? '0' + n : String(n); }

  function setStep(n, opts) {
    opts = opts || {};
    n = Math.min(4, Math.max(1, n));
    if (n === current && !opts.force) return;
    current = n;

    panels.forEach(function (p) {
      var on = Number(p.getAttribute('data-step')) === n;
      p.hidden = !on;
      if (on && !opts.silent) {
        p.classList.remove('is-opening');
        void p.offsetWidth;
        p.classList.add('is-opening');
      }
    });

    cards.forEach(function (c) {
      var on = Number(c.getAttribute('data-goto-step')) === n;
      c.classList.toggle('is-current', on);
      if (on) c.setAttribute('aria-current', 'step');
      else c.removeAttribute('aria-current');
    });

    links.forEach(function (a) {
      a.classList.toggle('is-current', Number(a.getAttribute('data-goto-step')) === n);
    });

    if (jnav) jnav.setAttribute('data-step', String(n));
    if (nowEl) nowEl.textContent = pad(n);
    if (labelEl) labelEl.textContent = STEPS[n];

    if (prevBtn) prevBtn.disabled = n === 1;
    if (nextBtn) nextBtn.disabled = n === 4;
  }

  function stepFromHash() {
    var h = (location.hash || '').replace('#', '');
    return HASH_TO_STEP[h] || 0;
  }

  function go(n, opts) {
    opts = opts || {};
    setStep(n, opts);
    if (opts.scroll === false) return;
    var target = opts.scrollTarget || document.querySelector('.jnav-wrap') || jstage;
    if (!target) return;
    var reduce = false;
    try { reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
    target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  }

  cards.forEach(function (c) {
    c.addEventListener('click', function () {
      go(Number(c.getAttribute('data-goto-step')));
    });
  });

  links.forEach(function (a) {
    a.addEventListener('click', function (ev) {
      ev.preventDefault();
      var n = Number(a.getAttribute('data-goto-step'));
      if (document.body.classList.contains('stage-locked')) {
        // 무대가 서 있는 동안에는 소개서로 바로 들어갑니다
        if (window.MiraeboySlot && window.MiraeboySlot.enter) window.MiraeboySlot.enter(ev);
        setStep(n, { silent: true });
        return;
      }
      var reduce = false;
      try { reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
      setStep(n, { silent: true });
      if (journey) journey.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    });
  });

  if (prevBtn) prevBtn.addEventListener('click', function () { go(current - 1); });
  if (nextBtn) nextBtn.addEventListener('click', function () { go(current + 1); });

  document.addEventListener('keydown', function (ev) {
    if (ev.altKey || ev.ctrlKey || ev.metaKey) return;
    var tag = (ev.target && ev.target.tagName) || '';
    if (/INPUT|TEXTAREA|SELECT/.test(tag)) return;
    if (document.body.classList.contains('stage-locked')) return;
    if (!jstage) return;
    var rect = jstage.getBoundingClientRect();
    if (rect.bottom < 80 || rect.top > window.innerHeight - 80) return;
    if (ev.key === 'ArrowRight' && current < 4) { go(current + 1); }
    if (ev.key === 'ArrowLeft' && current > 1) { go(current - 1); }
  });

  /* 숨은 단계 안의 앵커(#contact 등)는 그 단계를 먼저 연 뒤 이동 */
  document.addEventListener('click', function (ev) {
    var a = ev.target && ev.target.closest ? ev.target.closest('a[href^="#"]') : null;
    if (!a) return;
    var id = (a.getAttribute('href') || '').slice(1);
    if (!id) return;
    var target = document.getElementById(id);
    if (!target) return;
    var panel = target.closest ? target.closest('.jpanel') : null;
    if (panel && panel.hidden) {
      ev.preventDefault();
      setStep(Number(panel.getAttribute('data-step')), { silent: true });
      var reduce = false;
      try { reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
      target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    }
  });

  window.addEventListener('hashchange', function () {
    var n = stepFromHash();
    if (!n) return;
    if (document.body.classList.contains('stage-locked') &&
        window.MiraeboySlot && window.MiraeboySlot.reveal) {
      window.MiraeboySlot.reveal();
    }
    setStep(n, { force: true });
  });

  setStep(stepFromHash() || 1, { silent: true, force: true });

  window.MiraeboyJourney = {
    go: go,
    current: function () { return current; },
    focusFirst: function () {
      var n = stepFromHash() || 1;
      setStep(n, { silent: true, force: true });
      var card = cards[n - 1];
      if (card) card.focus({ preventScroll: true });
    }
  };
})();
