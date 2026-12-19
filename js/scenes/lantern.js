/* js/scenes/lantern.js · scene 4 `lantern`: write a wish, and watch a glowing
   sky lantern carry it up into the night sky before cutting the cake. */
(function (BDAY) {
  'use strict';
  var C = null, rootEl = null, stage = null, sky = null, beacon = null, craft = null, wishEl = null;
  var noteEl = null, formEl = null, inputEl = null, releaseBtn = null, cakeBtn = null;
  var released = false, baselineH = 0, kbdPollers = [];

  function clearKbdPollers() {
    for (var i = 0; i < kbdPollers.length; i++) clearTimeout(kbdPollers[i]);
    kbdPollers = [];
  }

  function setKbd(liftPx, open) {
    var val = Math.max(0, Math.round(liftPx)) + 'px';
    if (rootEl) {
      rootEl.style.setProperty('--lantern-kbd', val);
      rootEl.classList.toggle('is-kbd', !!open);
    }
    if (C && C.ui) {
      C.ui.style.setProperty('--lantern-kbd', val);
      C.ui.classList.toggle('is-kbd', !!open);
    }
  }

  function updateKbd() {
    if (!C || !C.isCurrent() || released) {
      setKbd(0, false);
      return;
    }
    var focused = document.activeElement === inputEl;
    var winH = window.innerHeight || document.documentElement.clientHeight || 0;
    if (!focused && winH > baselineH) baselineH = winH;

    var vv = window.visualViewport;
    var lift = 0;
    var layoutResized = false;
    if (vv) {
      var layoutH = document.documentElement.clientHeight || winH;
      lift = Math.max(0, layoutH - (vv.offsetTop + vv.height));
      if (baselineH && vv.height < baselineH - 90 && lift < 40) {
        layoutResized = true;
      }
    } else if (focused && baselineH && winH < baselineH - 90) {
      layoutResized = true;
    }

    var isOpen = focused && (lift > 60 || layoutResized);
    var adjustedLift = isOpen && lift > 60 ? lift + 6 : 0;
    setKbd(adjustedLift, isOpen);
  }

  function scheduleKbdSync() {
    clearKbdPollers();
    updateKbd();
    [60, 180, 360].forEach(function (ms) {
      kbdPollers.push(setTimeout(updateKbd, ms));
    });
  }

  function closeKbd() {
    clearKbdPollers();
    if (inputEl && document.activeElement === inputEl) {
      try { inputEl.blur(); } catch (e) { /* ignore */ }
    }
    setKbd(0, false);
  }

  function U() { return BDAY.util; }
  function still(el) {
    if (!el || typeof el.getAnimations !== 'function') return;
    try { el.getAnimations().forEach(function (a) { a.cancel(); }); } catch (e) { /* ignore */ }
  }

  var LANTERN_SVG =
    '<svg class="lantern-svg" viewBox="0 0 180 230" aria-hidden="true" focusable="false">' +
      '<defs>' +
        '<radialGradient id="lantern-core" cx=".5" cy=".64" r=".62">' +
          '<stop offset="0" stop-color="#FFF9EC"/>' +
          '<stop offset=".38" stop-color="#FFE09C"/>' +
          '<stop offset=".76" stop-color="#FFB25B"/>' +
          '<stop offset="1" stop-color="#D94D72"/>' +
        '</radialGradient>' +
        '<linearGradient id="lantern-shade" x1="0" y1="0" x2="0" y2="1">' +
          '<stop offset="0" stop-color="#A8304F" stop-opacity=".42"/>' +
          '<stop offset=".45" stop-color="#FFF1D6" stop-opacity="0"/>' +
          '<stop offset="1" stop-color="#FFF1D6" stop-opacity=".22"/>' +
        '</linearGradient>' +
        '<radialGradient id="lantern-flame-g" cx=".5" cy=".7" r=".6">' +
          '<stop offset="0" stop-color="#FFFDF8"/>' +
          '<stop offset=".45" stop-color="#FFE39E"/>' +
          '<stop offset="1" stop-color="#FFB25B" stop-opacity="0"/>' +
        '</radialGradient>' +
      '</defs>' +
      /* glowing paper body */
      '<path d="M44 26 Q90 8 136 26 L154 78 Q156 124 130 184 L50 184 Q24 124 26 78 Z" fill="url(#lantern-core)" stroke="#B8395C" stroke-width="1.4" stroke-linejoin="round"/>' +
      '<path d="M44 26 Q90 8 136 26 L154 78 Q156 124 130 184 L50 184 Q24 124 26 78 Z" fill="url(#lantern-shade)"/>' +
      /* delicate lantern ribs */
      '<g fill="none" stroke="#9C2A49" stroke-opacity=".28" stroke-width="1.2">' +
        '<path d="M62 20 Q48 90 62 184"/>' +
        '<path d="M90 17 V184"/>' +
        '<path d="M118 20 Q132 90 118 184"/>' +
        '<path d="M26 78 Q90 88 154 78"/>' +
        '<path d="M34 132 Q90 142 146 132"/>' +
      '</g>' +
      /* bottom wire ring & flame */
      '<ellipse cx="90" cy="184" rx="40" ry="7" fill="#3A1A26" stroke="#24252F" stroke-width="2"/>' +
      '<path d="M56 184 L124 184 M90 177 L90 191" stroke="#24252F" stroke-width="1.3" opacity=".75"/>' +
      '<g class="lantern-flame">' +
        '<ellipse cx="90" cy="176" rx="14" ry="20" fill="url(#lantern-flame-g)"/>' +
        '<path d="M90 162 C94 170 96 177 90 184 C84 177 86 170 90 162 Z" fill="#FFFDF8"/>' +
      '</g>' +
    '</svg>';

  function buildStars(el) {
    var rnd = U().rng(77);
    for (var i = 0; i < 36; i++) {
      var sz = (1.2 + rnd() * 2.2).toFixed(1) + 'px';
      sky.appendChild(el('i', {
        class: 'lantern-star',
        style: {
          left: (rnd() * 96 + 2).toFixed(1) + '%',
          top: (rnd() * 68 + 3).toFixed(1) + '%',
          width: sz,
          height: sz,
          '--so': (0.28 + rnd() * 0.55).toFixed(2),
          '--sd': (2.6 + rnd() * 3.2).toFixed(2) + 's',
          '--sdel': (-rnd() * 3).toFixed(2) + 's'
        }
      }));
    }
  }

  function syncWish() {
    if (!wishEl || !inputEl) return;
    wishEl.textContent = inputEl.value.trim();
  }

  function nudgeInput() {
    if (!inputEl) return;
    inputEl.classList.remove('is-nudge');
    void inputEl.offsetWidth;
    inputEl.classList.add('is-nudge');
    try { inputEl.focus({ preventScroll: true }); } catch (e) { try { inputEl.focus(); } catch (e2) { /* ignore */ } }
  }

  function releaseLantern(ctx) {
    if (released || !ctx.isCurrent()) return;
    var text = inputEl ? inputEl.value.trim() : '';
    if (!text) {
      if (BDAY.ui.text(noteEl, 'lantern.needWish', null, { say: true })) BDAY.ui.show(noteEl);
      nudgeInput();
      return;
    }

    released = true;
    closeKbd();
    ctx.phase('rising');
    syncWish();
    BDAY.ui.hide(formEl);
    BDAY.ui.hide(releaseBtn);
    if (BDAY.ui.text(noteEl, 'lantern.rising', null, { say: true })) BDAY.ui.show(noteEl);

    BDAY.sfx.play('catch', { gain: 0.7 });
    U().vibrate([10, 25, 12]);

    if (!ctx.reduced && craft && craft.getClientRects().length) {
      var r = craft.getBoundingClientRect();
      BDAY.fx.sparks({ x: r.left + r.width / 2, y: r.bottom - r.height * 0.18, count: 20, power: 0.75 });
    }

    craft.classList.add('is-lit', 'is-rising');
    BDAY.room.set({ moon: 0.85, warm: 0.05, festoon: 0.15, spot: 0 }, { ms: ctx.reduced ? 200 : 2600 });

    var waitMs = ctx.reduced ? 450 : 3400;
    ctx.after(ctx.reduced ? 200 : 2400, function () {
      if (!ctx.isCurrent()) return;
      beacon.classList.add('is-on');
    });
    ctx.after(waitMs, function () {
      if (!ctx.isCurrent()) return;
      craft.classList.add('is-gone');
      ctx.phase('sky');
      if (BDAY.ui.text(noteEl, 'lantern.released', null, { say: true })) BDAY.ui.show(noteEl);
      BDAY.ui.show(cakeBtn, { focus: true });
    });
  }

  function mount(root, ctx) {
    var el = U().el, ui = BDAY.ui;
    C = ctx;
    rootEl = root;

    sky = el('div', { class: 'lantern-sky', 'aria-hidden': 'true' });
    buildStars(el);
    beacon = el('i', { class: 'lantern-beacon', 'aria-hidden': 'true' });
    sky.appendChild(beacon);

    wishEl = el('p', { class: 'lantern-wish' });
    var halo = el('i', { class: 'lantern-halo', 'aria-hidden': 'true' });
    craft = el('div', { class: 'lantern-craft' }, halo);
    craft.insertAdjacentHTML('beforeend', LANTERN_SVG);
    craft.appendChild(wishEl);

    stage = el('div', { class: 'lantern-stage' }, craft);
    root.appendChild(sky);
    root.appendChild(stage);

    noteEl = el('p', { class: 'direction', hidden: true });
    inputEl = el('input', {
      type: 'text',
      class: 'lantern-input',
      maxlength: '80',
      autocomplete: 'off',
      enterkeyhint: 'send',
      placeholder: BDAY.t('lantern.placeholder') || 'Type your wish here...',
      'aria-label': BDAY.t('lantern.inputAria') || 'Write your wish for the lantern'
    });
    formEl = el('div', { class: 'lantern-form' }, inputEl);
    releaseBtn = ui.tape('lantern.release', 'release-lantern');
    cakeBtn = ui.tape('lantern.bringCake', 'bring-cake');

    [noteEl, formEl, releaseBtn, cakeBtn].forEach(function (n) { ctx.dock.appendChild(n); });

    ctx.listen(formEl, 'pointerdown', function (e) {
      if (e.target === formEl && inputEl) {
        try { inputEl.focus(); } catch (err) { /* ignore */ }
      }
    });
    ctx.listen(inputEl, 'focus', scheduleKbdSync);
    ctx.listen(inputEl, 'blur', function () {
      clearKbdPollers();
      setKbd(0, false);
      try { window.scrollTo(0, 0); } catch (err) { /* ignore */ }
    });
    ctx.listen(inputEl, 'input', syncWish);
    ctx.listen(inputEl, 'keydown', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        releaseLantern(ctx);
      }
    });
    ctx.action('release-lantern', function () { releaseLantern(ctx); });
    ctx.action('open-seasons', function () { ctx.next(); });
    ctx.action('bring-cake', function () { ctx.next(); });
  }

  function enter(ctx) {
    var f = ctx.forward();
    if (f && cakeBtn) {
      cakeBtn.setAttribute('data-action', f.action);
      BDAY.ui.label(cakeBtn, f.label);
    }
    released = false;
    baselineH = window.innerHeight || document.documentElement.clientHeight || 0;
    clearKbdPollers();
    setKbd(0, false);
    if (window.visualViewport) {
      ctx.on(window.visualViewport, 'resize', updateKbd);
      ctx.on(window.visualViewport, 'scroll', updateKbd);
    }
    ctx.on(window, 'resize', updateKbd);
    still(stage);
    still(ctx.dock);
    stage.style.opacity = '';
    ctx.dock.style.opacity = '';

    craft.classList.remove('is-lit', 'is-rising', 'is-gone');
    beacon.classList.remove('is-on');
    inputEl.value = '';
    inputEl.classList.remove('is-nudge');
    syncWish();

    [noteEl, formEl, releaseBtn, cakeBtn].forEach(function (n) { n.setAttribute('hidden', ''); });
    BDAY.room.set({ moon: 0.72, warm: 0.12, festoon: 0.22, candle: 0, spill: 0, spot: 0 }, { ms: ctx.reduced ? 200 : 800 });
    BDAY.ui.chrome.mode('on');
    ctx.phase('typing');

    ctx.at(320, function () {
      if (BDAY.ui.text(noteEl, 'lantern.prompt', null, { say: true })) BDAY.ui.show(noteEl);
      BDAY.ui.show(formEl);
      BDAY.ui.show(releaseBtn);
      try { inputEl.focus({ preventScroll: true }); } catch (e) { try { inputEl.focus(); } catch (e2) { /* ignore */ } }
    });
  }

  function exit(ctx) {
    closeKbd();
    var o = { ms: ctx.reduced ? 200 : 300, easing: U().EASE.out, fill: 'forwards', reduced: 'run' };
    return Promise.all([
      U().animate(stage, [{ opacity: 1 }, { opacity: 0 }], o),
      U().animate(ctx.dock, [{ opacity: 1 }, { opacity: 0 }], o)
    ]);
  }

  function reset(ctx) {
    released = false;
    closeKbd();
    still(stage);
    still(ctx && ctx.dock);
    if (stage) stage.style.opacity = '';
    if (ctx && ctx.dock) ctx.dock.style.opacity = '';
    if (craft) craft.classList.remove('is-lit', 'is-rising', 'is-gone');
    if (beacon) beacon.classList.remove('is-on');
    if (inputEl) { inputEl.value = ''; inputEl.classList.remove('is-nudge'); }
    syncWish();
    [noteEl, formEl, releaseBtn, cakeBtn].forEach(function (n) { if (n) n.setAttribute('hidden', ''); });
  }

  BDAY.scene('lantern', {
    phases: ['typing', 'rising', 'sky'],
    entry: { action: 'open-lantern', label: 'ascii.toLantern', via: 'dip' },
    mount: mount,
    enter: enter,
    exit: exit,
    reset: reset
  });
})(window.BDAY = window.BDAY || {});
