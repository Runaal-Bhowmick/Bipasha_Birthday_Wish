/* ==========================================================================
   headphones — pre-show audio guidance: headphones & 50% volume
   ========================================================================== */
(function (BDAY) {
  'use strict';

  var U = function () { return BDAY.util; };
  var stage = null, kickerEl = null, titleEl = null, volLabelEl = null;
  var volCopyEl = null, noteEl = null, fsBtn = null, readyBtn = null;

  function isFullscreen() {
    return !!(document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement);
  }

  function requestFull() {
    var d = document.documentElement;
    if (!d || isFullscreen()) return;
    try {
      if (d.requestFullscreen) {
        var p = d.requestFullscreen({ navigationUI: 'hide' });
        if (p && typeof p.catch === 'function') {
          p.catch(function () {
            try { d.requestFullscreen().catch(function () {}); } catch (e) { /* ignore */ }
          });
        }
      } else if (d.webkitRequestFullscreen) {
        d.webkitRequestFullscreen();
      } else if (d.mozRequestFullScreen) {
        d.mozRequestFullScreen();
      } else if (d.msRequestFullscreen) {
        d.msRequestFullscreen();
      }
    } catch (e) { /* ignore */ }
  }

  function syncFsBtn() {
    if (!fsBtn) return;
    var active = isFullscreen();
    BDAY.ui.label(fsBtn, active ? 'headphones.fullscreenOn' : 'headphones.fullscreen');
    fsBtn.setAttribute('aria-pressed', active ? 'true' : 'false');
    fsBtn.classList.toggle('is-active', active);
  }

  var HEADPHONES_SVG =
    '<svg class="hp-svg" viewBox="0 0 160 160" aria-hidden="true" focusable="false">' +
      '<defs>' +
        '<linearGradient id="hp-band" x1="0" y1="0" x2="1" y2="0">' +
          '<stop offset="0" stop-color="#8A6239"/>' +
          '<stop offset=".5" stop-color="#D9B480"/>' +
          '<stop offset="1" stop-color="#8A6239"/>' +
        '</linearGradient>' +
        '<linearGradient id="hp-cup" x1="0" y1="0" x2="0" y2="1">' +
          '<stop offset="0" stop-color="#FFB25B"/>' +
          '<stop offset=".55" stop-color="#E8577B"/>' +
          '<stop offset="1" stop-color="#7D203C"/>' +
        '</linearGradient>' +
      '</defs>' +
      /* pulsing warm sound rings around center */
      '<circle class="hp-wave hp-wave--1" cx="80" cy="88" r="56" fill="none" stroke="#FFB25B" stroke-width="1.4" stroke-dasharray="6 8" opacity=".5"/>' +
      '<circle class="hp-wave hp-wave--2" cx="80" cy="88" r="68" fill="none" stroke="#FFF1D6" stroke-width="1.1" stroke-dasharray="4 10" opacity=".35"/>' +
      /* headband arch */
      '<path d="M32 88 V76 C32 45 53 26 80 26 C107 26 128 45 128 76 V88" fill="none" stroke="url(#hp-band)" stroke-width="9" stroke-linecap="round"/>' +
      '<path d="M40 50 C52 35 66 30 80 30 C94 30 108 35 120 50" fill="none" stroke="#FFF1D6" stroke-opacity=".45" stroke-width="2" stroke-linecap="round"/>' +
      /* brass stems */
      '<rect x="28" y="76" width="8" height="20" rx="4" fill="#D9B480"/>' +
      '<rect x="124" y="76" width="8" height="20" rx="4" fill="#D9B480"/>' +
      /* left earcup + cushion */
      '<rect x="20" y="84" width="22" height="40" rx="10" fill="url(#hp-cup)" stroke="#1B1720" stroke-width="1.8"/>' +
      '<rect x="38" y="88" width="9" height="32" rx="4.5" fill="#2A2636" stroke="#D9B480" stroke-width="1.2"/>' +
      /* right earcup + cushion */
      '<rect x="118" y="84" width="22" height="40" rx="10" fill="url(#hp-cup)" stroke="#1B1720" stroke-width="1.8"/>' +
      '<rect x="113" y="88" width="9" height="32" rx="4.5" fill="#2A2636" stroke="#D9B480" stroke-width="1.2"/>' +
      /* inner musical / sound note accent */
      '<path d="M74 96 V72 L94 67 V91" fill="none" stroke="#FFF1D6" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<circle cx="69" cy="97" r="5.5" fill="#FFB25B"/>' +
      '<circle cx="89" cy="92" r="5.5" fill="#FFB25B"/>' +
    '</svg>';

  function still(el) {
    if (!el || typeof el.getAnimations !== 'function') return;
    try { el.getAnimations().forEach(function (a) { a.cancel(); }); } catch (e) { /* ignore */ }
  }

  function mount(root, ctx) {
    var el = U().el, ui = BDAY.ui;

    kickerEl = el('p', { class: 'hp-kicker' });
    var emblem = el('div', { class: 'hp-emblem' }, el('i', { class: 'hp-halo', 'aria-hidden': 'true' }));
    emblem.insertAdjacentHTML('beforeend', HEADPHONES_SVG);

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

    noteEl = el('p', { class: 'hp-note' });

    stage = el('div', { class: 'hp-stage' }, kickerEl, emblem, titleEl, volCard, noteEl);
    root.appendChild(stage);

    fsBtn = ui.tape('headphones.fullscreen', 'enter-fullscreen', { variant: 'gaffer' });
    fsBtn.classList.add('hp-fs');
    readyBtn = ui.tape('headphones.ready', 'enter-room');
    ui.hide(fsBtn, { instant: true });
    ui.hide(readyBtn, { instant: true });
    ctx.dock.appendChild(el('div', { class: 'dock__row' }, fsBtn, readyBtn));

    ctx.action('enter-fullscreen', function () {
      BDAY.sfx.play('click', { gain: 0.4 });
      requestFull();
    });
    ctx.action('enter-room', function () {
      ctx.phase('ready');
      BDAY.sfx.play('click', { gain: 0.45 });
      ctx.next({ trigger: 'enter-room' });
    });
  }

  function enter(ctx) {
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
    BDAY.ui.text(noteEl, 'headphones.note');
    syncFsBtn();
    ctx.on(document, 'fullscreenchange', syncFsBtn);
    ctx.on(document, 'webkitfullscreenchange', syncFsBtn);

    U().animate(stage, [
      { opacity: 0, transform: 'translateY(10px)' },
      { opacity: 1, transform: 'translateY(0)' }
    ], { ms: ctx.reduced ? 200 : 520, easing: U().EASE.out, fill: 'forwards', reduced: 'run' });

    BDAY.ui.hide(fsBtn, { instant: true });
    BDAY.ui.hide(readyBtn, { instant: true });
    ctx.at(ctx.reduced ? 120 : 420, function () {
      BDAY.ui.show(fsBtn, { focus: true });
      BDAY.ui.show(readyBtn);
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
    still(stage);
    still(ctx && ctx.dock);
    if (stage) {
      stage.style.opacity = '0';
      stage.style.transform = '';
    }
    if (ctx && ctx.dock) ctx.dock.style.opacity = '';
    if (fsBtn) BDAY.ui.hide(fsBtn, { instant: true });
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
