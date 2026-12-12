/* ==========================================================================
   ending — heartfelt finale & keepsake curtain-call after the gift opens
   ========================================================================== */
(function (BDAY) {
  'use strict';

  var U = function () { return BDAY.util; };
  var sky = null, stage = null, crest = null, kickerEl = null, titleEl = null;
  var copyEl = null, line1El = null, line2El = null, signEl = null, stampEl = null;
  var replayBtn = null, replyBtn = null, relightBtn = null;

  var CREST_SVG =
    '<svg class="end-crest__svg" viewBox="0 0 96 96" aria-hidden="true" focusable="false">' +
      '<defs>' +
        '<radialGradient id="end-wax" cx=".38" cy=".32" r=".72">' +
          '<stop offset="0" stop-color="#FF789B"/>' +
          '<stop offset=".55" stop-color="#E8577B"/>' +
          '<stop offset="1" stop-color="#7D203C"/>' +
        '</radialGradient>' +
      '</defs>' +
      '<circle cx="48" cy="48" r="38" fill="none" stroke="rgba(255,178,91,0.34)" stroke-width="1.2" stroke-dasharray="3 5"/>' +
      '<path d="M48 16 C64 16 76 28 78 44 C80 62 66 78 48 80 C30 78 16 62 18 44 C20 28 32 16 48 16 Z" fill="url(#end-wax)" stroke="#D9B480" stroke-width="1.4"/>' +
      '<path d="M48 63 C48 63 32 52 32 41 C32 35.5 36.5 32 41.5 32 C44.8 32 47 33.8 48 36 C49 33.8 51.2 32 54.5 32 C59.5 32 64 35.5 64 41 C64 52 48 63 48 63 Z" fill="#FFF1D6"/>' +
      '<path d="M48 4 L49.6 8.4 L54 10 L49.6 11.6 L48 16 L46.4 11.6 L42 10 L46.4 8.4 Z" fill="#FFB25B"/>' +
    '</svg>';

  function buildEmbers() {
    var rnd = U().rng(2812);
    for (var i = 0; i < 18; i++) {
      var sz = (2.2 + rnd() * 3.8).toFixed(1) + 'px';
      sky.appendChild(U().el('i', {
        class: 'end-ember',
        style: {
          left: (4 + rnd() * 92).toFixed(1) + '%',
          width: sz,
          height: sz,
          '--eo': (0.35 + rnd() * 0.48).toFixed(2),
          '--ed': (5.5 + rnd() * 5).toFixed(2) + 's',
          '--edel': (-rnd() * 6).toFixed(2) + 's',
          '--ex': ((rnd() - 0.5) * 34).toFixed(1) + 'px'
        }
      }));
    }
  }

  function wishDate() {
    var w = BDAY.show && BDAY.show.wishTime;
    return w instanceof Date && !isNaN(w.getTime()) ? w : U().now();
  }

  function clearClasses() {
    [crest, kickerEl, titleEl, copyEl, signEl, stampEl].forEach(function (n) {
      if (n) n.classList.remove('is-on');
    });
  }

  function mount(root, ctx) {
    var el = U().el, ui = BDAY.ui;

    sky = el('div', { class: 'end-sky', 'aria-hidden': 'true' });
    buildEmbers();
    root.appendChild(sky);

    crest = el('div', { class: 'end-crest' }, el('i', { class: 'end-crest__glow', 'aria-hidden': 'true' }));
    crest.insertAdjacentHTML('beforeend', CREST_SVG);

    kickerEl = el('p', { class: 'end-kicker' });
    titleEl = el('h1', { class: 'end-title' });
    line1El = el('p', { class: 'end-line' });
    line2El = el('p', { class: 'end-line' });
    copyEl = el('div', { class: 'end-copy' }, line1El, line2El, el('span', { class: 'end-divider', 'aria-hidden': 'true' }));
    signEl = el('p', { class: 'end-signoff' });
    stampEl = el('p', { class: 'end-stamp' });

    stage = el('div', { class: 'end-stage' }, crest, kickerEl, titleEl, copyEl, signEl, stampEl);
    root.appendChild(stage);

    replayBtn = ui.tape('curtain.replay', 'replay');
    replyBtn = BDAY.cfg.replyLink
      ? ui.linkTape(BDAY.cfg.from ? 'curtain.reply' : 'curtain.replyNoName', BDAY.cfg.replyLink, 'reply', { variant: 'gaffer' })
      : null;
    relightBtn = ui.ghost('curtain.relight', 'relight');

    var row = el('div', { class: 'dock__row' }, replayBtn);
    if (replyBtn) row.appendChild(replyBtn);
    var acts = el('div', { class: 'end-acts' }, row, relightBtn);
    ctx.dock.appendChild(acts);

    ctx.action('replay', function () { BDAY.director.replay(); });
    ctx.action('relight', function () { BDAY.director.relight(); });
  }

  function enter(ctx) {
    clearClasses();
    if (stage) {
      if (typeof stage.getAnimations === 'function') stage.getAnimations().forEach(function (a) { a.cancel(); });
      stage.style.opacity = '';
    }
    if (ctx.dock) {
      if (typeof ctx.dock.getAnimations === 'function') ctx.dock.getAnimations().forEach(function (a) { a.cancel(); });
      ctx.dock.style.opacity = '';
    }

    [replayBtn, replyBtn, relightBtn].forEach(function (b) { if (b) BDAY.ui.hide(b, { instant: true }); });

    BDAY.room.set({ moon: 0.55, warm: 0.34, festoon: 0.72, candle: 0.25, spill: 0, spot: 0.55 }, { ms: ctx.reduced ? 220 : 1200 });
    BDAY.ui.chrome.mode('dim');
    ctx.phase('glowing');

    if (BDAY.audio.state() === 'playing' || BDAY.audio.state() === 'hushed') {
      BDAY.audio.duck(0.45, 1600);
    }

    var w = wishDate();
    BDAY.ui.text(kickerEl, 'ending.kicker');
    BDAY.ui.text(titleEl, 'ending.title', null, { say: true });
    BDAY.ui.text(line1El, 'ending.line1');
    BDAY.ui.text(line2El, 'ending.line2');
    BDAY.ui.text(signEl, BDAY.cfg.from ? 'ending.signoff' : 'ending.signoffNoName');
    BDAY.ui.text(stampEl, 'ending.stamp', {
      date: U().fmtDate(w).replace(/\s/g, '\u00a0'),
      time: U().fmtTime(w).replace(/\s/g, '\u00a0')
    });

    var fast = ctx.reduced;
    ctx.at(fast ? 60 : 180, function () { crest.classList.add('is-on'); });
    ctx.at(fast ? 120 : 420, function () { kickerEl.classList.add('is-on'); titleEl.classList.add('is-on'); });
    ctx.at(fast ? 180 : 620, function () {
      if (!fast && crest && BDAY.fx && BDAY.fx.sparks) {
        var r = crest.getBoundingClientRect();
        BDAY.fx.sparks({ x: r.left + r.width / 2, y: r.top + r.height / 2, count: 16, power: 0.8 });
      }
    });
    ctx.at(fast ? 220 : 900, function () { copyEl.classList.add('is-on'); });
    ctx.at(fast ? 280 : 1380, function () { signEl.classList.add('is-on'); stampEl.classList.add('is-on'); });
    ctx.at(fast ? 340 : 1800, function () {
      ctx.phase('settled');
      BDAY.ui.show(replayBtn, { focus: true });
      if (replyBtn) BDAY.ui.show(replyBtn);
      BDAY.ui.show(relightBtn);
    });
  }

  function exit(ctx) {
    var o = { ms: ctx.reduced ? 180 : 300, easing: U().EASE.out, fill: 'forwards', reduced: 'run' };
    return Promise.all([
      U().animate(stage, [{ opacity: 1 }, { opacity: 0 }], o),
      U().animate(ctx.dock, [{ opacity: 1 }, { opacity: 0 }], o)
    ]);
  }

  function reset(ctx) {
    clearClasses();
    if (stage) {
      if (typeof stage.getAnimations === 'function') stage.getAnimations().forEach(function (a) { a.cancel(); });
      stage.style.opacity = '';
    }
    if (ctx && ctx.dock) {
      if (typeof ctx.dock.getAnimations === 'function') ctx.dock.getAnimations().forEach(function (a) { a.cancel(); });
      ctx.dock.style.opacity = '';
    }
    [replayBtn, replyBtn, relightBtn].forEach(function (b) { if (b) BDAY.ui.hide(b, { instant: true }); });
  }

  BDAY.scene('ending', {
    phases: ['glowing', 'settled'],
    entry: { action: 'finish-show', label: 'gift.toEnding', via: 'dip' },
    mount: mount,
    enter: enter,
    exit: exit,
    reset: reset
  });
})(window.BDAY = window.BDAY || {});
