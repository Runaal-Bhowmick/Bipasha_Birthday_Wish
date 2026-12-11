/* js/scenes/river.js · scene 8 `river`: glowing paper-boat lanterns drifting
   across a moonlit river, each carrying a small blessing for the year. */
(function (BDAY) {
  'use strict';
  var DEFAULTS = [
    'Peace in every morning',
    'Laughter that stays',
    'Brave new adventures',
    'Gentle days ahead',
    'Dreams that bloom',
    'Always feeling loved',
    'Bright skies all year'
  ];
  var LANES = [
    { y: '10%', s: 0.76, dur: '23s', delay: '-4s', dir: 1, rest: '18%' },
    { y: '26%', s: 0.84, dur: '20s', delay: '-13s', dir: -1, rest: '72%' },
    { y: '42%', s: 0.92, dur: '17.5s', delay: '-2s', dir: 1, rest: '36%' },
    { y: '56%', s: 0.96, dur: '19s', delay: '-10s', dir: -1, rest: '82%' },
    { y: '70%', s: 1.02, dur: '16s', delay: '-7s', dir: 1, rest: '22%' },
    { y: '82%', s: 1.06, dur: '17s', delay: '-14s', dir: -1, rest: '58%' },
    { y: '92%', s: 1.08, dur: '15.5s', delay: '-3.5s', dir: 1, rest: '48%' }
  ];

  var C = null, stage = null, fleet = null, noteEl = null, offBtn = null, boats = [];

  function U() { return BDAY.util; }
  function still(el) {
    if (!el || typeof el.getAnimations !== 'function') return;
    try { el.getAnimations().forEach(function (a) { a.cancel(); }); } catch (e) { /* ignore */ }
  }

  function blessingsList() {
    var r = BDAY.cfg && BDAY.cfg.ui && BDAY.cfg.ui.river;
    if (r && Array.isArray(r.blessings) && r.blessings.length) {
      return r.blessings.map(function (s) { return String(s || '').trim(); }).filter(Boolean);
    }
    return DEFAULTS;
  }

  function boatSvg(idx, pink) {
    var gid = 'river-glow-' + idx;
    var topCol = pink ? '#FF9BB3' : '#FFE4A3';
    var midCol = pink ? '#E8577B' : '#FFB25B';
    var rimCol = pink ? '#A8304F' : '#C97B2E';
    return '<svg class="river-svg" viewBox="0 0 120 92" aria-hidden="true" focusable="false">' +
      '<defs>' +
        '<radialGradient id="' + gid + '" cx=".5" cy=".42" r=".55">' +
          '<stop offset="0" stop-color="#FFF9EC" stop-opacity=".8"/>' +
          '<stop offset=".45" stop-color="' + midCol + '" stop-opacity=".35"/>' +
          '<stop offset="1" stop-color="' + midCol + '" stop-opacity="0"/>' +
        '</radialGradient>' +
      '</defs>' +
      /* warm reflection on dark water */
      '<ellipse cx="60" cy="80" rx="46" ry="8" fill="url(#' + gid + ')"/>' +
      '<ellipse cx="60" cy="40" rx="42" ry="34" fill="url(#' + gid + ')"/>' +
      /* paper lantern sitting inside the boat */
      '<path d="M44 20 Q60 13 76 20 L80 48 Q60 54 40 48 Z" fill="' + topCol + '" stroke="' + rimCol + '" stroke-width="1.2" stroke-linejoin="round"/>' +
      '<path d="M44 20 Q60 13 76 20 L80 48 Q60 54 40 48 Z" fill="url(#' + gid + ')" opacity=".65"/>' +
      '<path d="M52 17 Q49 34 52 50 M60 16 V51 M68 17 Q71 34 68 50" fill="none" stroke="' + rimCol + '" stroke-opacity=".38" stroke-width="1"/>' +
      '<g class="river-flame">' +
        '<ellipse cx="60" cy="36" rx="6" ry="9" fill="#FFF9EC" opacity=".88"/>' +
        '<path d="M60 28 C63 33 63.5 38 60 42 C56.5 38 57 33 60 28 Z" fill="#FFFDF8"/>' +
      '</g>' +
      /* folded origami paper boat hull */
      '<path d="M12 58 L30 76 L90 76 L108 58 L82 62 L60 48 L38 62 Z" fill="#FFF1D6" stroke="#C9A372" stroke-width="1.2" stroke-linejoin="round"/>' +
      '<path d="M12 58 L38 62 L30 76 Z" fill="#EFE0C2"/>' +
      '<path d="M108 58 L82 62 L90 76 Z" fill="#E3CCA4"/>' +
      '<path d="M30 76 L60 66 L90 76 Z" fill="#D9BE92"/>' +
      '<path d="M18 77 Q60 82 102 77" fill="none" stroke="rgba(120,146,230,.35)" stroke-width="1.2" stroke-linecap="round"/>' +
    '</svg>';
  }

  function buildBackdrop(el) {
    var sky = el('div', { class: 'river-sky', 'aria-hidden': 'true' });
    var rnd = U().rng(91);
    for (var i = 0; i < 24; i++) {
      var sz = (1.2 + rnd() * 2).toFixed(1) + 'px';
      sky.appendChild(el('i', {
        class: 'river-star',
        style: {
          left: (rnd() * 96 + 2).toFixed(1) + '%',
          top: (rnd() * 82 + 6).toFixed(1) + '%',
          width: sz,
          height: sz,
          '--so': (0.28 + rnd() * 0.5).toFixed(2),
          '--sd': (2.8 + rnd() * 3.4).toFixed(2) + 's',
          '--sdel': (-rnd() * 3).toFixed(2) + 's'
        }
      }));
    }
    var water = el('div', { class: 'river-water', 'aria-hidden': 'true' });
    [14, 28, 44, 62, 80].forEach(function (ry, i) {
      water.appendChild(el('i', {
        class: 'river-ripple',
        style: {
          '--ry': ry + '%',
          '--rw': (36 + (i % 3) * 18) + 'vw',
          '--rs': (3.8 + i * 0.6) + 's',
          '--rdel': (-i * 1.1) + 's'
        }
      }));
    });
    stage.appendChild(sky);
    stage.appendChild(water);
  }

  function tapBoat(idx) {
    var b = boats[idx];
    if (!b) return;
    boats.forEach(function (x, i) { x.btn.classList.toggle('is-chosen', i === idx); });
    BDAY.sfx.play('tick', { gain: 0.65 });
    U().vibrate(10);
    if (!BDAY.env.reducedMotion && b.btn.getClientRects().length) {
      var r = b.btn.getBoundingClientRect();
      BDAY.fx.sparks({ x: r.left + r.width / 2, y: r.top + r.height * 0.55, count: 14, power: 0.65 });
    }
    if (noteEl) {
      noteEl.textContent = '“' + b.text + '”';
      BDAY.ui.show(noteEl);
      BDAY.ui.say(b.text);
    }
  }

  function mount(root, ctx) {
    var el = U().el, ui = BDAY.ui;
    C = ctx;

    stage = el('div', { class: 'river-stage' });
    buildBackdrop(el);
    fleet = el('div', { class: 'river-fleet' });

    var list = blessingsList();
    boats = LANES.map(function (ln, i) {
      var msg = list[i % list.length];
      var tag = el('span', { class: 'river-tag' }, msg);
      var art = el('span', { class: 'river-art' });
      art.innerHTML = boatSvg(i, i % 2 === 1);
      var bob = el('span', { class: 'river-bob', style: { '--bob-delay': (-i * 0.6) + 's' } }, tag, art);
      var btn = el('button', {
        type: 'button',
        class: 'river-boat',
        'data-action': 'tap-boat',
        'data-index': String(i),
        'aria-label': msg,
        style: {
          '--lane-s': String(ln.s),
          '--drift-anim': ln.dir > 0 ? 'river-drift-r' : 'river-drift-l',
          '--drift-dur': 'calc(' + ln.dur + ' * var(--t-scale))',
          '--drift-delay': 'calc(' + ln.delay + ' * var(--t-scale))',
          '--rest-x': ln.rest
        }
      }, bob);
      var lane = el('div', { class: 'river-lane', style: { '--lane-y': ln.y } }, btn);
      fleet.appendChild(lane);
      return { btn: btn, text: msg };
    });

    stage.appendChild(fleet);
    root.appendChild(stage);

    noteEl = el('p', { class: 'direction', hidden: true });
    offBtn = ui.tape('river.lightsOff', 'lights-off');
    [noteEl, offBtn].forEach(function (n) { ctx.dock.appendChild(n); });

    ctx.action('tap-boat', function (elBtn) {
      var idx = parseInt(elBtn && elBtn.getAttribute('data-index'), 10);
      if (isFinite(idx)) tapBoat(idx);
    });
    ctx.action('lights-off', function () { ctx.next(); });
  }

  function enter(ctx) {
    still(stage);
    still(ctx.dock);
    stage.style.opacity = '';
    ctx.dock.style.opacity = '';
    boats.forEach(function (b) { b.btn.classList.remove('is-chosen'); });

    [noteEl, offBtn].forEach(function (n) { n.setAttribute('hidden', ''); });
    BDAY.room.set({ moon: 0.72, warm: 0, festoon: 0.14, candle: 0, spill: 0, spot: 0 }, { ms: ctx.reduced ? 200 : 900 });
    if (BDAY.audio.state() === 'playing') BDAY.audio.duck(0.42, 900);
    BDAY.ui.chrome.mode('on');
    ctx.phase('floating');

    ctx.at(360, function () {
      if (BDAY.ui.text(noteEl, 'river.note', null, { say: true })) BDAY.ui.show(noteEl);
      BDAY.ui.show(offBtn, { focus: true });
    });
  }

  function exit(ctx) {
    var o = { ms: ctx.reduced ? 200 : 600, easing: U().EASE.out, fill: 'forwards', reduced: 'run' };
    return Promise.all([
      U().animate(stage, [{ opacity: 1 }, { opacity: 0 }], o),
      U().animate(ctx.dock, [{ opacity: 1 }, { opacity: 0 }], o)
    ]);
  }

  function reset(ctx) {
    still(stage);
    still(ctx.dock);
    if (stage) stage.style.opacity = '';
    if (ctx && ctx.dock) ctx.dock.style.opacity = '';
    boats.forEach(function (b) { b.btn.classList.remove('is-chosen'); });
    [noteEl, offBtn].forEach(function (n) { if (n) n.setAttribute('hidden', ''); });
  }

  BDAY.scene('river', {
    phases: ['floating'],
    entry: { action: 'open-river', label: 'card.toRiver', via: 'dip' },
    mount: mount,
    enter: enter,
    exit: exit,
    reset: reset
  });
})(window.BDAY = window.BDAY || {});
