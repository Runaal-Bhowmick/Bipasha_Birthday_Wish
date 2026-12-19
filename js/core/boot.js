/* js/core/boot.js · the start sequence (SPEC 6.5.12). Loaded last; every step is isolated. */
(function (BDAY) {
  'use strict';
  var CORE = ['util', 'cfg', 't', 'notes', 'photos', 'clock', 'perf', 'audio', 'sfx', 'mic', 'fx', 'room', 'ui',
    'countdown', 'lock', 'director', 'scene', 'fonts', 'params', 'env'];

  function report(err) {
    if (BDAY.util && BDAY.util.fault) BDAY.util.fault('boot', err); else console.error('[boot]', err);
  }
  function step(fn) { try { return fn(); } catch (err) { report(err); return undefined; } }
  function realWait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function windowLoaded() {
    if (document.readyState === 'complete') return Promise.resolve();
    return new Promise(function (resolve) {
      window.addEventListener('load', resolve, { once: true });
    });
  }
  function dismissLoader(instant) {
    var el = document.getElementById('site-loader');
    if (!el) return Promise.resolve();
    if (instant) {
      if (el.parentNode) el.parentNode.removeChild(el);
      return Promise.resolve();
    }
    el.classList.add('is-leaving');
    return realWait(520).then(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    });
  }
  function broken(reason) {
    dismissLoader(true);
    var p = document.querySelector('.panel-note--broken');
    if (p) {
      if (reason && p.firstElementChild) p.firstElementChild.textContent = reason;
      p.removeAttribute('hidden');
    }
    console.error('[boot] startup halted:', reason || 'config.js did not run');
  }
  function hud() {
    var el = BDAY.util.el('pre', { class: 'debug-hud', 'aria-hidden': 'true' });
    document.body.appendChild(el);
    var paint = function () {
      var s = BDAY.state, song = s.song || {};
      el.textContent = ['scene   ' + s.scene + ' · ' + s.phase + (s.busy ? ' (busy)' : ''),
        'step    ' + s.step + ' · ' + (s.lastAction || '-'),
        'frame   ' + BDAY.perf.frameMs + ' ms · ' + BDAY.perf.tier + '/' + BDAY.perf.level,
        'audio   ' + s.audio + ' · ' + (song.state || '-') + ' · ' + (BDAY.audio.el ? BDAY.audio.el.currentTime.toFixed(2) : '-') + ' s',
        'peak    ' + (s.peak && s.peak.timeline ? s.peak.timeline : '-'),
        'fx      ' + BDAY.fx.count() + (s.errors.length ? '\nerrors  ' + s.errors.length : '')].join('\n');
    };
    paint();
    BDAY.clock.every(250, paint);
  }
  function fontList() {
    var c = BDAY.cfg, t = BDAY.t;
    var words = function (keys) {
      return keys.map(function (k) { return t.has(k) ? t(k) || '' : ''; }).join(' ');
    };
    var calCaps = c.ui && c.ui.calendar && Array.isArray(c.ui.calendar.captions) ? c.ui.calendar.captions.join(' ') : '';
    var blessings = c.ui && c.ui.river && Array.isArray(c.ui.river.blessings) ? c.ui.river.blessings.join(' ') : '';
    var hand = c.lines.join(' ') + ' ' + calCaps + ' ' + blessings + ' ' + c.photos.map(function (p) { return p.caption; }).join(' ') + ' ' +
      words(['lock.unlockBtn', 'lock.unlockReadyBtn',
        'headphones.title', 'headphones.volumeLevel', 'headphones.fullscreenReq', 'headphones.fullscreen', 'headphones.fullscreenOn', 'headphones.ready',
        'dark.cordLabel', 'dark.playRecord', 'record.toCalendar', 'record.projectorOn', 'calendar.celebrate',
        'calendar.mondayJoke', 'calendar.birthday',
        'projector.next', 'projector.toAscii', 'projector.toLantern',
        'projector.bringCake', 'ascii.replay', 'ascii.paperMode', 'ascii.darkMode', 'ascii.toLantern',
        'lantern.release', 'lantern.toSeasons', 'lantern.bringCake', 'seasons.bringCake', 'cake.buildLine', 'cake.addLayer', 'cake.layerCounter', 'cake.buildHint', 'cake.strike',
        'cake.light', 'cake.hold', 'peak.openCard', 'card.next', 'card.swipeHint', 'card.toRiver', 'card.lightsOff', 'card.readAll',
        'river.lightsOff', 'curtain.toGift', 'curtain.replay', 'curtain.reply', 'curtain.replyNoName',
        'sleigh.label', 'mascot.say', 'mascot.blush', 'mascot.dance', 'mascot.cheer',
        'gift.open', 'gift.play', 'gift.toEnding', 'ending.line1', 'ending.line2', 'letter.save', 'letter.heading']);
    var script = [c.name, c.nickname, c.from].join(' ');
    return [
      { spec: '400 100px "Bungee Hairline"', text: (c.lights || '') + 'H', family: 'Bungee Hairline' },
      { spec: '400 1em "Courier Prime"', text: script, family: 'Courier Prime' },
      { spec: '700 1em "Courier Prime"', text: script, family: 'Courier Prime' },
      { spec: 'italic 400 1em "Courier Prime"', text: script, family: 'Courier Prime' },
      { spec: '700 1em "Shantell Sans"', text: hand, family: 'Shantell Sans' },
      { spec: '400 1em "Shrikhand"', text: words(['lock.title', 'seasons.finalLine', 'peak.title', 'curtain.title', 'ending.title']), family: 'Shrikhand' }
    ];
  }
  async function panels() {
    var p = BDAY.params, t = BDAY.t;
    if (p.preview) {
      await Promise.race([BDAY.photos.ready, realWait(2500)]);
      var notes = BDAY.notes.list();
      if (notes.length) {
        await BDAY.ui.panel({ action: 'dismiss-notes', heading: t('rehearsal.heading'),
          lines: notes.map(function (n) { return n.text; }), footer: t('rehearsal.start') });
      }
    }
    if (p.scene) await BDAY.ui.panel({ action: 'roll', lines: [t('rehearsal.roll', { scene: p.scene })] });
  }

  async function boot() {
    var startedAt = Date.now();
    /* 1. config and core present? */
    if (!window.BDAY_CONFIG || typeof window.BDAY_CONFIG !== 'object' || Array.isArray(window.BDAY_CONFIG)) {
      broken();
      return;
    }
    var missingCore = CORE.filter(function (m) { return !BDAY[m]; });
    if (missingCore.length) {
      console.error('[boot] missing core modules:', missingCore.join(', '));
      broken('A page script failed to load (' + missingCore.join(', ') + '). Disable any script blocker or reload the page.');
      return;
    }
    window.addEventListener('error', function (e) { BDAY.util.fault('uncaught', e.error || e.message); });
    window.addEventListener('unhandledrejection', function (e) { BDAY.util.fault('uncaught', e.reason); });
    var root = document.documentElement, p = BDAY.params;
    /* 2. <html> attributes */
    step(function () {
      BDAY.util.initEnv();
      if (p.fast) root.setAttribute('data-fast', '');
      if (p.debug) root.setAttribute('data-debug', '');
      BDAY.state.version = BDAY.version;
      BDAY.state.fast = !!p.fast;
    });
    /* 3. config */
    var ok = step(function () {
      BDAY.cfg.init(window.BDAY_CONFIG, p);
      root.setAttribute('lang', BDAY.cfg.locale);
      var title = BDAY.t('meta.title');
      if (title !== null) document.title = title;
      return true;
    });
    if (!ok) { broken(); return; }
    /* 4. clock + perf, room, fx, audio, ui */
    step(function () { BDAY.clock.init(); });
    step(function () { BDAY.room.init(); });
    step(function () { BDAY.fx.init(document.querySelector('canvas.fx')); });
    step(function () { BDAY.audio.init(); });
    step(function () { BDAY.ui.init(); });
    /* 5. photos, 6. fonts */
    step(function () { BDAY.photos.preload(); });
    step(function () { BDAY.fonts.init(fontList(), 3000); });
    /* 7. scenes, the boot event, the HUD (analytics moved to 10) */
    step(function () { BDAY.director.init(); });
    step(function () { BDAY.emit('boot'); });
    if (p.debug) step(hud);
    /* 7b. place the closed-curtain lock screen under the startup loader when active */
    var lockOn = BDAY.lock && BDAY.lock.shouldShow();
    if (lockOn) step(function () { BDAY.lock.show(); });
    /* 8. keep the startup loader running until document, fonts and photos finish loading */
    await Promise.all([windowLoaded(), BDAY.fonts.ready, BDAY.photos.ready]);
    var minHold = p.fast ? 0 : Math.max(0, 650 - (Date.now() - startedAt));
    if (minHold > 0) await realWait(minHold);
    await dismissLoader(!!p.fast);
    /* 8b. wait at the closed-curtain gate until unlocked (12:00 AM tap or 12:02 AM auto-reveal) */
    if (lockOn) await BDAY.lock.wait();
    /* 9. rehearsal panels, then the show */
    try { await panels(); } catch (err) { report(err); }
    step(function () { BDAY.director.start(); });
    /* 10. analytics last, once the cord is up and the main thread is idle: gtag.js is ~180 KB and
       runs a ~70 ms task that must not land on the opener's first second (8.3). The page view
       is still recorded. */
    await realWait(1200);
    step(function () {
      var go = function () {
        step(function () {
          if (BDAY.analytics && typeof BDAY.analytics.init === 'function') BDAY.analytics.init();
        });
      };
      if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(go, { timeout: 3000 });
      else go();
    });
  }
  boot().catch(function (err) { report(err); dismissLoader(true); });
})(window.BDAY = window.BDAY || {});
