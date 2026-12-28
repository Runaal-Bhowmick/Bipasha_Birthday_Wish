/* ==========================================================================
   headphones — pre-show audio guidance: phone volume at 50%
   ========================================================================== */
(function (BDAY) {
  'use strict';

  var U = function () { return BDAY.util; };
  var stage = null, kickerEl = null, titleEl = null, volLabelEl = null;
  var volCopyEl = null, fsReqEl = null, noteEl = null, fsBtn = null, waitEl = null, readyBtn = null;
  var unlocked = false;

  function isFullscreen() {
    return !!(document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement);
  }

  function revealReady() {
    if (!unlocked) return;
    if (waitEl) BDAY.ui.hide(waitEl, { instant: true });
    if (readyBtn && readyBtn.hasAttribute('hidden')) {
      BDAY.ui.show(readyBtn, { focus: true });
    }
  }

  function syncFsState() {
    var active = isFullscreen();
    if (active) unlocked = true;
    if (fsBtn) {
      BDAY.ui.label(fsBtn, active ? 'headphones.fullscreenOn' : 'headphones.fullscreen');
      fsBtn.setAttribute('aria-pressed', active ? 'true' : 'false');
      fsBtn.classList.toggle('is-active', active);
      if (active) fsBtn.setAttribute('aria-disabled', 'true');
      else fsBtn.removeAttribute('aria-disabled');
    }
    if (unlocked) {
      revealReady();
    } else {
      if (readyBtn) BDAY.ui.hide(readyBtn, { instant: true });
      if (waitEl && BDAY.ui.text(waitEl, 'headphones.fullscreenWait')) BDAY.ui.show(waitEl);
    }
  }

  function requestFull(ctx) {
    var d = document.documentElement;
    if (isFullscreen()) {
      unlocked = true;
      syncFsState();
      return;
    }
    var fallbackUnlock = function () {
      if (ctx && !ctx.isCurrent()) return;
      unlocked = true;
      syncFsState();
    };
    if (!d) { fallbackUnlock(); return; }
    try {
      if (d.requestFullscreen) {
        var p = d.requestFullscreen({ navigationUI: 'hide' });
        if (p && typeof p.then === 'function') {
          p.then(function () { unlocked = true; syncFsState(); }, function () {
            try {
              var p2 = d.requestFullscreen();
              if (p2 && typeof p2.then === 'function') p2.then(function () { unlocked = true; syncFsState(); }, fallbackUnlock);
              else fallbackUnlock();
            } catch (e2) { fallbackUnlock(); }
          });
        } else {
          setTimeout(function () { if (isFullscreen()) { unlocked = true; syncFsState(); } else fallbackUnlock(); }, 180);
        }
      } else if (d.webkitRequestFullscreen) {
        d.webkitRequestFullscreen();
        setTimeout(function () { unlocked = true; syncFsState(); }, 180);
      } else if (d.mozRequestFullScreen) {
        d.mozRequestFullScreen();
        setTimeout(function () { unlocked = true; syncFsState(); }, 180);
      } else if (d.msRequestFullscreen) {
        d.msRequestFullscreen();
        setTimeout(function () { unlocked = true; syncFsState(); }, 180);
      } else {
        fallbackUnlock();
      }
    } catch (e) {
      fallbackUnlock();
    }
  }

  var VOLUME_SVG =
    '<svg class="hp-svg" viewBox="0 0 160 160" aria-hidden="true" focusable="false">' +
      '<defs>' +
        '<linearGradient id="hp-phone" x1="0" y1="0" x2="1" y2="1">' +
          '<stop offset="0" stop-color="#353147"/>' +
          '<stop offset="1" stop-color="#191624"/>' +
        '</linearGradient>' +
        '<linearGradient id="hp-frame" x1="0" y1="0" x2="1" y2="1">' +
          '<stop offset="0" stop-color="#8A6239"/>' +
          '<stop offset=".5" stop-color="#D9B480"/>' +
          '<stop offset="1" stop-color="#8A6239"/>' +
        '</linearGradient>' +
        '<linearGradient id="hp-screen" x1="0" y1="0" x2="0" y2="1">' +
          '<stop offset="0" stop-color="#221E32"/>' +
          '<stop offset="1" stop-color="#12101D"/>' +
        '</linearGradient>' +
      '</defs>' +
      /* pulsing warm sound rings around the phone */
      '<circle class="hp-wave hp-wave--1" cx="80" cy="80" r="56" fill="none" stroke="#FFB25B" stroke-width="1.4" stroke-dasharray="6 8" opacity=".5"/>' +
      '<circle class="hp-wave hp-wave--2" cx="80" cy="80" r="68" fill="none" stroke="#FFF1D6" stroke-width="1.1" stroke-dasharray="4 10" opacity=".35"/>' +
      /* smartphone body */
      '<rect x="52" y="28" width="56" height="104" rx="13" fill="url(#hp-phone)" stroke="url(#hp-frame)" stroke-width="2.4"/>' +
      '<rect x="57" y="36" width="46" height="88" rx="8" fill="url(#hp-screen)"/>' +
      /* top speaker slot & bottom home bar */
      '<rect x="72" y="31.5" width="16" height="2.4" rx="1.2" fill="#D9B480" opacity=".75"/>' +
      '<rect x="71" y="119" width="18" height="2.2" rx="1.1" fill="#FFF1D6" opacity=".35"/>' +
      /* musical note + 50% volume waves on the screen */
      '<path d="M72 86 V64 L89 60 V82" fill="none" stroke="#FFF1D6" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<circle cx="67.5" cy="87" r="4.8" fill="#FFB25B"/>' +
      '<circle cx="84.5" cy="83" r="4.8" fill="#FFB25B"/>' +
      /* side sound waves outside the phone */
      '<path d="M115 68 C120 74 120 86 115 92" fill="none" stroke="#FFB25B" stroke-width="2.4" stroke-linecap="round"/>' +
      '<path d="M122 61 C130 71 130 89 122 99" fill="none" stroke="#FFF1D6" stroke-opacity=".65" stroke-width="2" stroke-linecap="round"/>' +
      '<path d="M45 68 C40 74 40 86 45 92" fill="none" stroke="#FFB25B" stroke-width="2.4" stroke-linecap="round"/>' +
    '</svg>';

  function still(el) {
    if (!el || typeof el.getAnimations !== 'function') return;
    try { el.getAnimations().forEach(function (a) { a.cancel(); }); } catch (e) { /* ignore */ }
  }

  function mount(root, ctx) {
    var el = U().el, ui = BDAY.ui;

    kickerEl = el('p', { class: 'hp-kicker' });
    var emblem = el('div', { class: 'hp-emblem' }, el('i', { class: 'hp-halo', 'aria-hidden': 'true' }));
    emblem.insertAdjacentHTML('beforeend', VOLUME_SVG);

    titleEl = el('h1', { class: 'hp-title' });

    volLabelEl = el('span', {});
    var volHead = el('div', { class: 'hp-vol__head' },
      volLabelEl,
      el('span', { class: 'hp-vol__pct', text: '50%' })
    );
    var volBar = el('div', { class: 'hp-vol__bar', 'aria-hidden': 'true' },
      el('div', { class: 'hp-vol__fill' }, el('span', { class: 'hp-vol__knob' }))
    );
    volCopyEl = el('p', { class: 'hp-vol__copy' });
    var volCard = el('div', { class: 'hp-vol' }, volHead, volBar, volCopyEl);

    fsReqEl = el('p', { class: 'hp-fs-req' });
    fsBtn = ui.tape('headphones.fullscreen', 'enter-fullscreen', { hidden: false });
    fsBtn.classList.add('hp-fs');
    var fsBox = el('div', { class: 'hp-fs-box' }, fsReqEl, fsBtn);

    noteEl = el('p', { class: 'hp-note' });

    waitEl = el('p', { class: 'direction hp-wait', hidden: true });
    readyBtn = ui.tape('headphones.ready', 'enter-room');
    readyBtn.classList.add('hp-ready');
    ui.hide(readyBtn, { instant: true });
    var readyBox = el('div', { class: 'hp-ready-box' }, waitEl, readyBtn);

    stage = el('div', { class: 'hp-stage' }, kickerEl, emblem, titleEl, volCard, fsBox, noteEl, readyBox);
    root.appendChild(stage);

    ctx.action('enter-fullscreen', function () {
      BDAY.sfx.play('click', { gain: 0.4 });
      requestFull(ctx);
    });
    ctx.action('enter-room', function () {
      if (!unlocked) return;
      ctx.phase('ready');
      BDAY.sfx.play('click', { gain: 0.45 });
      ctx.next({ trigger: 'enter-room' });
    });
  }

  function enter(ctx) {
    unlocked = isFullscreen();
    still(stage);
    still(ctx.dock);
    stage.style.opacity = '0';
    ctx.dock.style.opacity = '';

    BDAY.room.set({ moon: 0.78, warm: 0.08, festoon: 0, candle: 0, spill: 0, spot: 0.25 }, { ms: ctx.reduced ? 180 : 650 });
    BDAY.ui.chrome.mode('on');
    ctx.phase('waiting');

    BDAY.ui.text(kickerEl, 'headphones.kicker');
    BDAY.ui.text(titleEl, 'headphones.title', null, { say: true });
    BDAY.ui.text(volLabelEl, 'headphones.volumeLabel');
    BDAY.ui.text(volCopyEl, 'headphones.volumeLevel');
    BDAY.ui.text(fsReqEl, 'headphones.fullscreenReq');
    BDAY.ui.text(noteEl, 'headphones.note');

    if (waitEl) BDAY.ui.hide(waitEl, { instant: true });
    if (readyBtn) BDAY.ui.hide(readyBtn, { instant: true });
    ctx.on(document, 'fullscreenchange', function () {
      if (!isFullscreen()) unlocked = false;
      syncFsState();
    });
    ctx.on(document, 'webkitfullscreenchange', function () {
      if (!isFullscreen()) unlocked = false;
      syncFsState();
    });

    U().animate(stage, [
      { opacity: 0, transform: 'translateY(10px)' },
      { opacity: 1, transform: 'translateY(0)' }
    ], { ms: ctx.reduced ? 200 : 520, easing: U().EASE.out, fill: 'forwards', reduced: 'run' });

    ctx.at(ctx.reduced ? 120 : 420, function () {
      syncFsState();
      if (!unlocked && fsBtn) {
        try { fsBtn.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
      }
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
    unlocked = false;
    still(stage);
    still(ctx && ctx.dock);
    if (stage) {
      stage.style.opacity = '0';
      stage.style.transform = '';
    }
    if (ctx && ctx.dock) ctx.dock.style.opacity = '';
    if (waitEl) BDAY.ui.hide(waitEl, { instant: true });
    if (readyBtn) BDAY.ui.hide(readyBtn, { instant: true });
  }

  BDAY.scene('headphones', {
    phases: ['waiting', 'ready'],
    entry: { action: 'replay', label: 'curtain.replay', via: 'dip' },
    mount: mount,
    enter: enter,
    exit: exit,
    reset: reset
  });
})(window.BDAY = window.BDAY || {});
