/* js/core/lock.js · Opening Curtain Lock Screen
   Stays in front of closed theater curtains until 28th December 2026 12:00 AM.
   Tapping "Unlock Gift" early cycles playful hurry messages without opening.
   At 12:00 AM unlocking becomes enabled; at 12:02 AM the curtains part
   automatically and reveal the full birthday website. */
(function (BDAY) {
  'use strict';

  var DEFAULT_HURRY = [
    'Why such a hurry? Good magic needs a little midnight suspense!',
    'Whoa, slow down! It isn’t 28th December 12:00 AM yet.',
    'No peeking behind these curtains before midnight!',
    'Still {countdown} to go — patience makes the surprise sweeter.',
    'The brass lock only answers to the clock!'
  ];

  var rootEl = null, emblemEl = null, btnEl = null, msgEl = null, subtitleEl = null, targetEl = null;
  var dEl = null, hEl = null, mEl = null, sEl = null;
  var tickId = 0, offVis = null, lastIdx = -1, resolveWait = null, unlocked = false, revealing = false, armed = false;

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function lockCfg() { return (BDAY.cfg && BDAY.cfg.lockScreen) || null; }

  function shouldShow() {
    var p = BDAY.params || {};
    if (p.preview || p.scene) return false;
    var lc = lockCfg();
    return !!(lc && lc.enabled && lc.unlockAt);
  }

  var LOCK_SVG =
    '<svg class="lock-svg" viewBox="0 0 64 72" aria-hidden="true" focusable="false">' +
      '<defs>' +
        '<linearGradient id="lock-gold" x1="0" y1="0" x2="1" y2="1">' +
          '<stop offset="0" stop-color="#FFF3DC"/>' +
          '<stop offset=".45" stop-color="#E6BA78"/>' +
          '<stop offset="1" stop-color="#8A6239"/>' +
        '</linearGradient>' +
      '</defs>' +
      '<path class="lock-shackle" d="M19 31V22c0-7.4 5.8-13 13-13s13 5.6 13 13v9" ' +
        'fill="none" stroke="url(#lock-gold)" stroke-width="5.2" stroke-linecap="round"/>' +
      '<rect x="12" y="30" width="40" height="33" rx="7" fill="url(#lock-gold)" stroke="#4B331F" stroke-width="1.4"/>' +
      '<rect x="15" y="33" width="34" height="27" rx="4.5" fill="none" stroke="#FFF3DC" stroke-opacity=".35" stroke-width="1"/>' +
      '<circle cx="32" cy="44" r="4" fill="#1B0A18"/>' +
      '<path d="M30.2 46h3.6l1.1 7.2h-5.8z" fill="#1B0A18"/>' +
    '</svg>';

  function buildDom() {
    if (rootEl) return;
    var el = BDAY.util.el;

    var leftCurtain = el('div', { class: 'lock-curtain lock-curtain--left' });
    var rightCurtain = el('div', { class: 'lock-curtain lock-curtain--right' });
    var valance = el('div', { class: 'lock-valance' });
    var curtains = el('div', { class: 'lock-curtains', 'aria-hidden': 'true' }, leftCurtain, rightCurtain, valance);

    var halo = el('i', { class: 'lock-halo', 'aria-hidden': 'true' });
    emblemEl = el('div', { class: 'lock-emblem', 'aria-hidden': 'true' }, halo);
    emblemEl.insertAdjacentHTML('beforeend', LOCK_SVG);

    var kicker = el('p', { class: 'lock-kicker', text: BDAY.t('lock.kicker') || 'OPENING NIGHT · DECEMBER 28, 2026' });
    var title = el('h1', { class: 'lock-title', text: BDAY.t('lock.title') || 'A surprise awaits.' });
    subtitleEl = el('p', { class: 'lock-subtitle', text: BDAY.t('lock.subtitle') || 'This gift unlocks at 28th December, 12:00 AM.' });

    function tile(lblKey, fallback) {
      var val = el('span', { class: 'lock-val', text: '00' });
      var lbl = el('span', { class: 'lock-lbl', text: BDAY.t(lblKey) || fallback });
      return { box: el('div', { class: 'lock-unit' }, val, lbl), val: val };
    }
    var td = tile('lock.daysLabel', 'Days');
    var th = tile('lock.hoursLabel', 'Hours');
    var tm = tile('lock.minsLabel', 'Mins');
    var ts = tile('lock.secsLabel', 'Secs');
    dEl = td.val; hEl = th.val; mEl = tm.val; sEl = ts.val;

    var clock = el('div', { class: 'lock-clock', role: 'timer', 'aria-live': 'off' }, td.box, th.box, tm.box, ts.box);
    targetEl = el('p', { class: 'lock-target', text: BDAY.t('lock.targetNote') || 'Unlocks at 12:00 AM · Reveals all at 12:02 AM' });

    btnEl = BDAY.ui.tape('lock.unlockBtn', 'unlock-gift');
    btnEl.classList.add('lock-btn');
    btnEl.removeAttribute('hidden');
    btnEl.addEventListener('click', onUnlockClick);

    msgEl = el('p', { class: 'lock-msg', hidden: true, 'aria-live': 'polite' });

    var card = el('div', { class: 'lock-card' },
      emblemEl, kicker, title, subtitleEl, clock, targetEl, btnEl, msgEl
    );

    var lc = lockCfg();
    var devWrap = null;
    if (lc && lc.devBypass) {
      var devBtn = el('button', {
        type: 'button',
        class: 'lock-dev-btn',
        'data-action': 'dev-bypass-lock',
        text: BDAY.t('lock.devBypass') || 'Dev Preview · Bypass Lock'
      });
      var devInput = el('input', {
        type: 'password',
        class: 'lock-dev-input',
        autocomplete: 'off',
        placeholder: BDAY.t('lock.devPlaceholder') || 'Developer password',
        'aria-label': BDAY.t('lock.devPlaceholder') || 'Developer password'
      });
      var devGo = el('button', {
        type: 'submit',
        class: 'lock-dev-go',
        text: BDAY.t('lock.devSubmit') || 'Go'
      });
      var devForm = el('form', { class: 'lock-dev-form', hidden: true }, devInput, devGo);
      var devErr = el('p', { class: 'lock-dev-err', hidden: true, 'aria-live': 'polite' });

      devBtn.addEventListener('click', function () {
        BDAY.sfx.play('click', { gain: 0.3 });
        if (!lc.devPassword) {
          startReveal(false);
          return;
        }
        devBtn.hidden = true;
        devForm.hidden = false;
        devErr.hidden = true;
        devInput.value = '';
        try { devInput.focus(); } catch (e) { /* ignore */ }
      });

      devForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var entered = String(devInput.value || '').trim();
        if (entered === lc.devPassword) {
          BDAY.sfx.play('click', { gain: 0.4 });
          devErr.hidden = true;
          startReveal(false);
          return;
        }
        BDAY.sfx.play('click', { gain: 0.3 });
        BDAY.util.vibrate([18, 30, 14]);
        devErr.textContent = BDAY.t('lock.devWrong') || 'Wrong password.';
        devErr.hidden = false;
        devForm.classList.remove('is-nope');
        void devForm.offsetWidth;
        devForm.classList.add('is-nope');
        devInput.select();
      });

      devWrap = el('div', { class: 'lock-dev-wrap' }, devBtn, devForm, devErr);
    }

    var kids = [curtains, card];
    if (devWrap) kids.push(devWrap);

    rootEl = el('div', {
      class: 'lock-screen',
      id: 'lock-screen',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-label': BDAY.t('lock.title') || 'Locked Birthday Gift'
    }, kids);

    document.body.appendChild(rootEl);
  }

  function leftParts(ms) {
    var s = Math.max(0, Math.ceil(ms / 1000));
    return {
      d: Math.floor(s / 86400),
      h: Math.floor(s / 3600) % 24,
      m: Math.floor(s / 60) % 60,
      s: s % 60
    };
  }

  function fmtShort(ms) {
    var p = leftParts(ms);
    if (p.d > 0) return p.d + 'd ' + pad(p.h) + 'h ' + pad(p.m) + 'm ' + pad(p.s) + 's';
    if (p.h > 0) return p.h + 'h ' + pad(p.m) + 'm ' + pad(p.s) + 's';
    return pad(p.m) + ':' + pad(p.s);
  }

  function hurryMessage() {
    var list = (BDAY.cfg && BDAY.cfg.ui && BDAY.cfg.ui.lock && Array.isArray(BDAY.cfg.ui.lock.hurryMessages) &&
      BDAY.cfg.ui.lock.hurryMessages.length) ? BDAY.cfg.ui.lock.hurryMessages : DEFAULT_HURRY;
    var idx = 0;
    if (list.length > 1) {
      idx = Math.floor(Math.random() * list.length);
      if (idx === lastIdx) idx = (idx + 1) % list.length;
    }
    lastIdx = idx;

    var lc = lockCfg();
    var left = lc ? Math.max(0, lc.unlockAt.getTime() - BDAY.util.now().getTime()) : 0;
    var name = (BDAY.cfg && (BDAY.cfg.nickname || BDAY.cfg.name)) || 'you';
    return String(list[idx])
      .replace(/\{name\}/g, name)
      .replace(/\{countdown\}/g, fmtShort(left));
  }

  function shakeNope() {
    [emblemEl, btnEl].forEach(function (node) {
      if (!node) return;
      node.classList.remove('is-nope');
      void node.offsetWidth;
      node.classList.add('is-nope');
    });
  }

  function onUnlockClick() {
    if (revealing) return;
    var lc = lockCfg();
    var nowMs = BDAY.util.now().getTime();
    if (!lc || nowMs >= lc.unlockAt.getTime() || unlocked) {
      startReveal();
      return;
    }
    BDAY.sfx.play('click', { gain: 0.45 });
    BDAY.util.vibrate([18, 35, 14]);
    shakeNope();
    if (msgEl) {
      msgEl.textContent = hurryMessage();
      msgEl.hidden = false;
      msgEl.classList.remove('is-pop');
      void msgEl.offsetWidth;
      msgEl.classList.add('is-pop');
    }
  }

  function startReveal(instantStart) {
    if (revealing) return;
    revealing = true;
    unlocked = true;
    stopTick();
    if (BDAY.countdown) BDAY.countdown.release();

    if (subtitleEl) subtitleEl.textContent = BDAY.t('lock.subtitleRevealing') || 'It’s 12:02 AM — curtains up!';
    if (rootEl) rootEl.classList.add('is-unlocked');
    if (typeof resolveWait === 'function') {
      var fn = resolveWait;
      resolveWait = null;
      fn();
    }

    var partDelay = instantStart ? 180 : 80;
    setTimeout(function () {
      if (!rootEl) return;
      BDAY.sfx.play('catch', { gain: 0.45 });
      rootEl.classList.add('is-opening');
      var hold = BDAY.env.reducedMotion ? 220 : 1220;
      setTimeout(function () {
        if (rootEl && rootEl.parentNode) rootEl.parentNode.removeChild(rootEl);
        rootEl = null;
      }, hold);
    }, partDelay);
  }

  function stopTick() {
    if (tickId) { clearTimeout(tickId); tickId = 0; }
    if (offVis) { offVis(); offVis = null; }
  }

  function updateClock() {
    if (revealing || !rootEl) return;
    var lc = lockCfg();
    if (!lc) { startReveal(true); return; }

    var nowMs = BDAY.util.now().getTime();
    var unlockMs = lc.unlockAt.getTime();
    var revealMs = lc.revealAt.getTime();

    if (nowMs >= revealMs) {
      if (dEl) dEl.textContent = '00';
      if (hEl) hEl.textContent = '00';
      if (mEl) mEl.textContent = '00';
      if (sEl) sEl.textContent = '00';
      if (armed) startReveal(false);
      else tickId = setTimeout(updateClock, 120);
      return;
    }

    if (nowMs >= unlockMs) {
      if (!unlocked) {
        unlocked = true;
        rootEl.classList.add('is-unlocked');
        if (msgEl) msgEl.hidden = true;
        if (subtitleEl) subtitleEl.textContent = BDAY.t('lock.subtitleUnlocked') || 'It’s 12:00 AM! Tap Unlock Gift — or wait till 12:02 AM.';
        if (btnEl) {
          var readyLbl = BDAY.t('lock.unlockReadyBtn');
          if (readyLbl) BDAY.ui.label(btnEl, 'lock.unlockReadyBtn');
        }
        BDAY.sfx.play('match', { gain: 0.45 });
      }
      var revLeft = revealMs - nowMs;
      var rp = leftParts(revLeft);
      if (dEl) dEl.textContent = pad(rp.d);
      if (hEl) hEl.textContent = pad(rp.h);
      if (mEl) mEl.textContent = pad(rp.m);
      if (sEl) sEl.textContent = pad(rp.s);
      if (targetEl) {
        var rTxt = BDAY.t('lock.revealCountdown', { countdown: fmtShort(revLeft) });
        if (rTxt) targetEl.textContent = rTxt;
      }
      tickId = setTimeout(updateClock, Math.min(350, ((revLeft - 1) % 1000) + 1));
      return;
    }

    var left = unlockMs - nowMs;
    var p = leftParts(left);
    if (dEl) dEl.textContent = pad(p.d);
    if (hEl) hEl.textContent = pad(p.h);
    if (mEl) mEl.textContent = pad(p.m);
    if (sEl) sEl.textContent = pad(p.s);
    tickId = setTimeout(updateClock, Math.min(500, ((left - 1) % 1000) + 1));
  }

  function show() {
    if (!shouldShow()) return;
    armed = false;
    buildDom();
    rootEl.hidden = false;
    stopTick();
    offVis = BDAY.on('visibility', function (d) {
      if (d && !d.hidden && !revealing) {
        if (tickId) clearTimeout(tickId);
        updateClock();
      }
    });
    updateClock();
  }

  function waitForUnlock() {
    armed = true;
    if (!shouldShow() || revealing) return Promise.resolve();
    var lc = lockCfg();
    var nowMs = BDAY.util.now().getTime();
    if (!lc || nowMs >= lc.revealAt.getTime()) {
      startReveal(true);
      return Promise.resolve();
    }
    return new Promise(function (resolve) { resolveWait = resolve; });
  }

  BDAY.lock = {
    shouldShow: shouldShow,
    show: show,
    wait: waitForUnlock
  };
})(window.BDAY = window.BDAY || {});
