/* js/scenes/sleigh.js · scene 11 `sleigh`: cartoon sleigh crosses the night sky
   carrying "Bipasha's birthday: priority delivery", then drops it into `gift`. */
(function (BDAY) {
  'use strict';
  var C = null, stage = null, rig = null, drop = null, noteEl = null, skipBtn = null;
  var advanced = false;

  function U() { return BDAY.util; }
  function still(el) {
    if (!el || typeof el.getAnimations !== 'function') return;
    try { el.getAnimations().forEach(function (a) { a.cancel(); }); } catch (e) { /* ignore */ }
  }

  var SLEIGH_SVG =
    '<svg class="sleigh-svg" viewBox="0 0 260 110" aria-hidden="true" focusable="false">' +
      /* glowing stardust trail */
      '<path d="M4 76 Q38 72 62 78 M12 86 Q44 82 70 86" fill="none" stroke="#FFB25B" stroke-opacity=".45" stroke-width="2" stroke-linecap="round" stroke-dasharray="4 5"/>' +
      /* golden reins */
      '<path d="M126 56 Q155 62 184 52" fill="none" stroke="#D9B480" stroke-width="1.6" stroke-linecap="round"/>' +
      /* cartoon reindeer */
      '<g transform="translate(178, 28)">' +
        '<ellipse cx="32" cy="34" rx="18" ry="10" fill="#D49562"/>' +
        '<path d="M16 32 C10 28 8 23 12 22 C14 22 15 26 17 29 Z" fill="#F0D4A8"/>' +
        '<path d="M22 40 L14 55 M29 42 L25 56 M42 40 L48 54 M46 39 L56 50" stroke="#A66A3E" stroke-width="4" stroke-linecap="round"/>' +
        '<circle cx="48" cy="22" r="9.5" fill="#E0A26E"/>' +
        '<ellipse cx="55" cy="24" rx="5" ry="4" fill="#F6DDB8"/>' +
        '<circle cx="59.5" cy="22.5" r="3.2" fill="#E8577B"/>' +
        '<circle cx="59.5" cy="22.5" r="6" fill="#FFB25B" opacity=".32"/>' +
        '<circle cx="49" cy="19.5" r="1.5" fill="#1B1720"/>' +
        '<path d="M43 13 L39 2 M41 7 L35 6 M46 12 L50 1 M48 7 L54 5" fill="none" stroke="#C9A372" stroke-width="2" stroke-linecap="round"/>' +
        '<path d="M36 27 Q45 31 52 27" fill="none" stroke="#E8577B" stroke-width="2.4" stroke-linecap="round"/>' +
        '<circle cx="44" cy="31.5" r="2.4" fill="#FFB25B"/>' +
      '</g>' +
      /* sleigh runners & body */
      '<path d="M24 88 L128 88 C142 88 148 79 143 72" fill="none" stroke="#D9B480" stroke-width="3.4" stroke-linecap="round"/>' +
      '<path d="M46 74 L42 88 M104 74 L108 88" stroke="#D9B480" stroke-width="3"/>' +
      '<path d="M26 42 C24 62 34 76 54 76 L120 76 C132 76 138 66 135 52 L114 52 C106 60 88 60 76 54 L54 42 Z" fill="#E8577B" stroke="#A8304F" stroke-width="1.5" stroke-linejoin="round"/>' +
      '<path d="M26 42 L54 42 L76 54 C88 60 106 60 114 52 L135 52" fill="none" stroke="#FFF1D6" stroke-width="3" stroke-linecap="round"/>' +
      /* glowing front lantern */
      '<circle cx="137" cy="46" r="10" fill="#FFB25B" opacity=".35"/>' +
      '<circle cx="137" cy="46" r="3.6" fill="#FFF9EC"/>' +
      /* priority delivery package on sleigh */
      '<g class="sleigh-cargo" transform="translate(56, 22)">' +
        '<rect x="0" y="6" width="38" height="28" rx="4" fill="#D24268" stroke="#8C2645" stroke-width="1.2"/>' +
        '<rect x="-2" y="2" width="42" height="9" rx="3" fill="#FF789B"/>' +
        '<rect x="15" y="2" width="8" height="32" fill="#ECE1C4"/>' +
        '<path d="M19 2 C12 -6 4 -4 8 2 M19 2 C26 -6 34 -4 30 2" fill="none" stroke="#FFF1D6" stroke-width="2" stroke-linecap="round"/>' +
      '</g>' +
    '</svg>';

  var DROP_SVG =
    '<svg class="sleigh-drop-svg" viewBox="0 0 110 120" aria-hidden="true" focusable="false">' +
      '<g class="sleigh-chute">' +
        '<path d="M18 42 C22 10 88 10 92 42 Q74 36 55 42 Q36 36 18 42 Z" fill="#FFF1D6" stroke="#D9B480" stroke-width="1.4"/>' +
        '<path d="M36 40 C40 16 70 16 74 40" fill="#FF93AC" opacity=".55"/>' +
        '<path d="M20 42 L44 74 M55 42 L55 74 M90 42 L66 74" stroke="#9DA1BC" stroke-width="1.1" opacity=".8"/>' +
      '</g>' +
      '<g transform="translate(27, 70)">' +
        '<rect x="0" y="6" width="56" height="40" rx="5" fill="#D24268" stroke="#8C2645" stroke-width="1.4"/>' +
        '<rect x="-3" y="0" width="62" height="12" rx="4" fill="#FF789B"/>' +
        '<rect x="23" y="0" width="10" height="46" fill="#ECE1C4"/>' +
        '<path d="M28 0 C19 -9 9 -6 14 0 M28 0 C37 -9 47 -6 42 0" fill="none" stroke="#FFF1D6" stroke-width="2.4" stroke-linecap="round"/>' +
      '</g>' +
    '</svg>';

  function buildStars(el, sky) {
    var rnd = U().rng(109);
    for (var i = 0; i < 34; i++) {
      var sz = (1.2 + rnd() * 2.2).toFixed(1) + 'px';
      sky.appendChild(el('i', {
        class: 'sleigh-star',
        style: {
          left: (rnd() * 96 + 2).toFixed(1) + '%',
          top: (rnd() * 76 + 3).toFixed(1) + '%',
          width: sz,
          height: sz,
          '--so': (0.28 + rnd() * 0.55).toFixed(2),
          '--sd': (2.4 + rnd() * 3).toFixed(2) + 's',
          '--sdel': (-rnd() * 3).toFixed(2) + 's'
        }
      }));
    }
  }

  function finish(ctx) {
    if (advanced || !ctx.isCurrent()) return;
    advanced = true;
    ctx.next();
  }

  function mount(root, ctx) {
    var el = U().el, ui = BDAY.ui;
    C = ctx;

    var sky = el('div', { class: 'sleigh-sky', 'aria-hidden': 'true' });
    buildStars(el, sky);

    var labelText = BDAY.t('sleigh.label') || "Bipasha's birthday: priority delivery";
    var bob = el('div', { class: 'sleigh-bob' });
    bob.insertAdjacentHTML('beforeend', SLEIGH_SVG);
    bob.appendChild(el('span', { class: 'sleigh-label sleigh-cargo-tag' }, labelText));
    rig = el('div', { class: 'sleigh-rig', 'aria-hidden': 'true' }, bob);

    drop = el('div', { class: 'sleigh-drop', 'aria-hidden': 'true' });
    drop.insertAdjacentHTML('beforeend', DROP_SVG);
    drop.appendChild(el('span', { class: 'sleigh-label' }, labelText));

    stage = el('div', { class: 'sleigh-stage' }, rig, drop);
    root.appendChild(sky);
    root.appendChild(stage);

    noteEl = el('p', { class: 'direction', hidden: true });
    skipBtn = ui.tape('sleigh.toGift', 'to-gift');
    [noteEl, skipBtn].forEach(function (n) { ctx.dock.appendChild(n); });

    ctx.action('to-gift', function () { finish(ctx); });
  }

  function enter(ctx) {
    advanced = false;
    still(stage);
    still(ctx.dock);
    stage.style.opacity = '';
    ctx.dock.style.opacity = '';

    rig.classList.remove('is-flying', 'is-dropped');
    drop.classList.remove('is-dropping', 'is-landed');
    void rig.offsetWidth;

    [noteEl, skipBtn].forEach(function (n) { n.setAttribute('hidden', ''); });
    BDAY.room.set({ moon: 0.85, warm: 0.08, festoon: 0.16, candle: 0, spill: 0, spot: 0 }, { ms: ctx.reduced ? 200 : 800 });
    BDAY.ui.chrome.mode('on');
    ctx.phase('crossing');

    if (BDAY.ui.text(noteEl, 'sleigh.note', null, { say: true })) BDAY.ui.show(noteEl);

    if (ctx.reduced) {
      rig.classList.add('is-dropped');
      drop.classList.add('is-landed');
      ctx.phase('landed');
      if (BDAY.ui.text(noteEl, 'sleigh.landed', null, { say: true })) BDAY.ui.show(noteEl);
      BDAY.ui.show(skipBtn, { focus: true });
      return;
    }

    ctx.at(200, function () {
      rig.classList.add('is-flying');
      BDAY.sfx.play('flip', { gain: 0.45 });
    });

    ctx.at(2100, function () {
      ctx.phase('dropping');
      rig.classList.add('is-dropped');
      drop.classList.add('is-dropping');
      BDAY.sfx.play('pop', { gain: 0.45 });
      BDAY.fx.sparks({ x: (window.innerWidth || 390) * 0.5, y: (window.innerHeight || 844) * 0.24, count: 18, power: 0.75 });
    });

    ctx.at(3950, function () {
      ctx.phase('landed');
      drop.classList.add('is-landed');
      BDAY.sfx.play('catch', { gain: 0.55 });
      U().vibrate(14);
      BDAY.fx.sparks({ x: (window.innerWidth || 390) * 0.5, y: (window.innerHeight || 844) * 0.5, count: 20, power: 0.8 });
      if (BDAY.ui.text(noteEl, 'sleigh.landed', null, { say: true })) BDAY.ui.show(noteEl);
    });

    ctx.at(4550, function () {
      finish(ctx);
    });
  }

  function exit(ctx) {
    var o = { ms: ctx.reduced ? 200 : 300, easing: U().EASE.out, fill: 'forwards', reduced: 'run' };
    return Promise.all([
      U().animate(stage, [{ opacity: 1 }, { opacity: 0 }], o),
      U().animate(ctx.dock, [{ opacity: 1 }, { opacity: 0 }], o)
    ]);
  }

  function reset(ctx) {
    advanced = false;
    still(stage);
    still(ctx.dock);
    if (stage) stage.style.opacity = '';
    if (ctx && ctx.dock) ctx.dock.style.opacity = '';
    if (rig) rig.classList.remove('is-flying', 'is-dropped');
    if (drop) drop.classList.remove('is-dropping', 'is-landed');
    [noteEl, skipBtn].forEach(function (n) { if (n) n.setAttribute('hidden', ''); });
  }

  BDAY.scene('sleigh', {
    phases: ['crossing', 'dropping', 'landed'],
    entry: { action: 'open-sleigh', label: 'curtain.toGift', via: 'dip' },
    mount: mount,
    enter: enter,
    exit: exit,
    reset: reset
  });
})(window.BDAY = window.BDAY || {});
