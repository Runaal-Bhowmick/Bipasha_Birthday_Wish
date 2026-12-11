/* js/scenes/mascot.js · little birthday kitty sitting on the cake table.
   Blinks, tracks her pointer/finger with its eyes, displays "Happy birthday, Bipasha Di!"
   in a speech bubble, and plays cute reactions (blush, happy dance, cheer) when tapped. */
(function (BDAY) {
  'use strict';
  var UW = 200, STAND_RX = 48, FOOT_Y = 235;
  var REACTIONS = ['blush', 'dance', 'cheer'];
  var wrap = null, btn = null, bubble = null, slot = null;
  var reactIdx = 0, reactTimer = 0, idleTimer = 0, raf = 0;
  var pendingPt = null, faceRect = null;

  function U() { return BDAY.util; }
  function tok(name, d) { var v = U().token(name); return v || d; }

  /* ---- kitty SVG art (100 x 112), matching the cake's midnight/wick/surprise/tungsten palette ---- */
  var KITTY_SHAPE =
    '<g class="mascot-body">' +
      /* tail */
      '<path class="mascot-tail" d="M71 92 C88 90 93 74 84 66 C80 62 75 66 78 72 C82 77 77 84 69 85 Z"/>' +
      /* sitting body */
      '<ellipse cx="50" cy="83" rx="23" ry="20"/>' +
      /* head + pointed ears */
      '<path d="M27 36 L22 13 L41 26 Z"/>' +
      '<path d="M73 36 L78 13 L59 26 Z"/>' +
      '<ellipse cx="50" cy="48" rx="27" ry="23"/>' +
      /* tiny party hat */
      '<path d="M40 27 L50 5 L60 27 Z"/>' +
      '<circle cx="50" cy="4" r="3.4"/>' +
    '</g>';

  var KITTY_LIT =
    '<defs>' +
      '<linearGradient id="mascot-fur" x1="0" y1="0" x2="0" y2="1">' +
        '<stop offset="0" stop-color="#FFF7E8"/>' +
        '<stop offset=".65" stop-color="#FFF1D6"/>' +
        '<stop offset="1" stop-color="#E7CCA2"/>' +
      '</linearGradient>' +
      '<linearGradient id="mascot-belly" x1="0" y1="0" x2="0" y2="1">' +
        '<stop offset="0" stop-color="#FFFDF8"/>' +
        '<stop offset="1" stop-color="#F6DDB8"/>' +
      '</linearGradient>' +
    '</defs>' +
    '<ellipse cx="50" cy="105" rx="27" ry="4.5" fill="#000" opacity=".42"/>' +
    '<g class="mascot-body">' +
      /* tail */
      '<path class="mascot-tail" d="M71 92 C88 90 93 74 84 66 C80 62 75 66 78 72 C82 77 77 84 69 85 Z" fill="#F0D4A8" stroke="#C9A372" stroke-width="1"/>' +
      /* body + warm belly patch */
      '<ellipse cx="50" cy="83" rx="23" ry="20" fill="url(#mascot-fur)" stroke="#C9A372" stroke-width="1"/>' +
      '<ellipse cx="50" cy="85" rx="13" ry="13" fill="url(#mascot-belly)"/>' +
      /* cute front paws */
      '<ellipse cx="40" cy="99" rx="6.5" ry="4.5" fill="#FFF7E8" stroke="#C9A372" stroke-width=".9"/>' +
      '<ellipse cx="60" cy="99" rx="6.5" ry="4.5" fill="#FFF7E8" stroke="#C9A372" stroke-width=".9"/>' +
      /* pink bow tie */
      '<path d="M50 68 L41 64 L41 72 Z M50 68 L59 64 L59 72 Z" fill="#E8577B"/>' +
      '<circle cx="50" cy="68" r="2.6" fill="#FFB25B"/>' +

      /* ears */
      '<path d="M27 36 L22 13 L41 26 Z" fill="url(#mascot-fur)" stroke="#C9A372" stroke-width="1" stroke-linejoin="round"/>' +
      '<path d="M73 36 L78 13 L59 26 Z" fill="url(#mascot-fur)" stroke="#C9A372" stroke-width="1" stroke-linejoin="round"/>' +
      '<path d="M28 32 L25 18 L37 26 Z" fill="#FF93AC"/>' +
      '<path d="M72 32 L75 18 L63 26 Z" fill="#FF93AC"/>' +

      /* head */
      '<ellipse cx="50" cy="48" rx="27" ry="23" fill="url(#mascot-fur)" stroke="#C9A372" stroke-width="1"/>' +

      /* party hat */
      '<path d="M40 27 L50 5 L60 27 Z" fill="#E8577B" stroke="#A8304F" stroke-width=".9" stroke-linejoin="round"/>' +
      '<circle cx="48" cy="17" r="1.4" fill="#FFB25B"/>' +
      '<circle cx="53" cy="21" r="1.5" fill="#FFF1D6"/>' +
      '<circle cx="50" cy="4" r="3.4" fill="#FFB25B"/>' +

      /* rosy blush cheeks */
      '<g class="mascot-blush" fill="#FF7C9C">' +
        '<ellipse cx="32" cy="54" rx="5.5" ry="3.2"/>' +
        '<ellipse cx="68" cy="54" rx="5.5" ry="3.2"/>' +
      '</g>' +

      /* eyes (open + tracking pupils) */
      '<g class="mascot-eyes-open">' +
        '<ellipse cx="39" cy="47" rx="4.8" ry="5.4" fill="#FFFDF8"/>' +
        '<ellipse cx="61" cy="47" rx="4.8" ry="5.4" fill="#FFFDF8"/>' +
        '<g class="mascot-pupil">' +
          '<circle cx="39" cy="47.2" r="3.3" fill="#1B1720"/>' +
          '<circle cx="61" cy="47.2" r="3.3" fill="#1B1720"/>' +
          '<circle cx="40.1" cy="45.8" r="1.15" fill="#FFF"/>' +
          '<circle cx="62.1" cy="45.8" r="1.15" fill="#FFF"/>' +
        '</g>' +
      '</g>' +

      /* happy squinting eyes (^ ^) */
      '<g class="mascot-eyes-happy" fill="none" stroke="#1B1720" stroke-width="2.1" stroke-linecap="round">' +
        '<path d="M34.5 48.5 Q39 42.5 43.5 48.5"/>' +
        '<path d="M56.5 48.5 Q61 42.5 65.5 48.5"/>' +
      '</g>' +

      /* nose & kitty mouth */
      '<polygon points="48,52 52,52 50,54.5" fill="#E8577B"/>' +
      '<path class="mascot-mouth-calm" d="M45 56 Q47.5 59 50 56 Q52.5 59 55 56" fill="none" stroke="#1B1720" stroke-width="1.5" stroke-linecap="round"/>' +
      '<path class="mascot-mouth-happy" d="M45 55.5 Q50 62 55 55.5 Z" fill="#E8577B" stroke="#1B1720" stroke-width="1.3" stroke-linejoin="round"/>' +

      /* whiskers */
      '<g stroke="#B89062" stroke-width="1.1" stroke-linecap="round" opacity=".7">' +
        '<path d="M27 49 L17 47 M27 53 L17 55"/>' +
        '<path d="M73 49 L83 47 M73 53 L83 55"/>' +
      '</g>' +
    '</g>' +

    /* floating reaction icons */
    '<g class="mascot-float mascot-float--heart" fill="#E8577B">' +
      '<path d="M77 20 C77 16.5 72 16.5 72 20 C72 23 77 26.5 77 26.5 C77 26.5 82 23 82 20 C82 16.5 77 16.5 77 20 Z"/>' +
    '</g>' +
    '<g class="mascot-float mascot-float--spark" fill="#FFB25B">' +
      '<path d="M22 18 L23.8 22.2 L28 24 L23.8 25.8 L22 30 L20.2 25.8 L16 24 L20.2 22.2 Z"/>' +
    '</g>';

  function setText(key) {
    if (!bubble) return;
    var s = BDAY.t(key) || BDAY.t('mascot.say') || 'Happy birthday, Bipasha!';
    bubble.textContent = s;
    bubble.classList.remove('is-pop');
    void bubble.offsetWidth;
    bubble.classList.add('is-pop');
    positionBubble();
  }

  function positionBubble() {
    if (!bubble || !wrap) return;
    bubble.style.setProperty('--bubble-shift', '0px');
    var r = bubble.getBoundingClientRect();
    if (!r.width) return;
    var vw = window.innerWidth || 390, pad = 10, shift = 0;
    if (r.left < pad) shift = pad - r.left;
    else if (r.right > vw - pad) shift = (vw - pad) - r.right;
    if (Math.abs(shift) > 0.5) bubble.style.setProperty('--bubble-shift', Math.round(shift) + 'px');
  }

  function layout() {
    if (!slot || !wrap) return;
    var w = slot.clientWidth, h = slot.clientHeight;
    if (!w || !h) return;
    var u = w / UW, box = slot.getBoundingClientRect(), s = box.width / w || 1;
    var gutter = parseFloat(tok('--gutter', '16')) || 16;
    var leftLimit = -(box.left / s) + gutter;
    var standL = w / 2 - STAND_RX * u;
    var mkW = U().clamp(68 * u, 50, 92), mkH = mkW * 1.12;
    var avail = Math.max(0, standL - leftLimit - 4);
    var gap = Math.min(avail, Math.max(mkW + 4, 76 * u));
    var mkL = Math.max(leftLimit, standL - gap);
    var mkT = FOOT_Y * u - mkH;

    wrap.style.left = Math.round(mkL * 10) / 10 + 'px';
    wrap.style.top = Math.round(mkT * 10) / 10 + 'px';
    wrap.style.width = Math.round(mkW * 10) / 10 + 'px';
    wrap.style.height = Math.round(mkH * 10) / 10 + 'px';
    faceRect = null;
    positionBubble();
  }

  function updateEyes() {
    raf = 0;
    if (!pendingPt || !wrap || !btn) return;
    var r = faceRect || (faceRect = btn.getBoundingClientRect());
    if (!r.width || !r.height) return;
    var fx = r.left + r.width * 0.5, fy = r.top + r.height * 0.42;
    var dx = pendingPt.x - fx, dy = pendingPt.y - fy;
    var dist = Math.hypot(dx, dy) || 1;
    var mag = Math.min(2.4, dist / 28);
    wrap.style.setProperty('--eye-x', (dx / dist * mag).toFixed(2) + 'px');
    wrap.style.setProperty('--eye-y', (dy / dist * mag).toFixed(2) + 'px');
  }

  function trackPointer(e) {
    if (!wrap || !slot || BDAY.env.reducedMotion) return;
    var shot = slot.closest('.shot--table');
    if (!shot || shot.hidden || shot.classList.contains('is-receded') || shot.classList.contains('is-gone')) return;
    pendingPt = { x: e.clientX, y: e.clientY };
    if (!raf) raf = requestAnimationFrame(updateEyes);
    if (idleTimer) clearTimeout(idleTimer);
    idleTimer = setTimeout(function () {
      idleTimer = 0;
      if (wrap) {
        wrap.style.setProperty('--eye-x', '0px');
        wrap.style.setProperty('--eye-y', '0px');
      }
    }, 2600);
  }

  function react() {
    if (!wrap) return;
    var kind = REACTIONS[reactIdx % REACTIONS.length];
    reactIdx++;
    if (reactTimer) clearTimeout(reactTimer);
    wrap.removeAttribute('data-react');
    void wrap.offsetWidth;
    wrap.setAttribute('data-react', kind);
    setText('mascot.' + kind);

    if (kind === 'dance' || kind === 'cheer') {
      BDAY.sfx.play('pop', { gain: 0.45 });
      if (!BDAY.env.reducedMotion && btn && btn.getClientRects().length) {
        var r = btn.getBoundingClientRect();
        BDAY.fx.sparks({ x: r.left + r.width / 2, y: r.top + r.height * 0.25, count: 14, power: 0.65 });
      }
    } else {
      BDAY.sfx.play('click', { gain: 0.7 });
    }
    U().vibrate(14);
    BDAY.ui.say(bubble.textContent);

    reactTimer = setTimeout(function () {
      reactTimer = 0;
      if (wrap) wrap.removeAttribute('data-react');
    }, 1450);
  }

  function resetMascot() {
    if (reactTimer) { clearTimeout(reactTimer); reactTimer = 0; }
    reactIdx = 0;
    if (wrap) {
      wrap.removeAttribute('data-react');
      wrap.style.setProperty('--eye-x', '0px');
      wrap.style.setProperty('--eye-y', '0px');
    }
    setText('mascot.say');
  }

  /* ---- cute mini cats, dogs & butterflies running and flying around the cake ---- */
  function catSvg(bodyCol, shadeCol, earCol, collarCol) {
    return '<svg class="critter-svg" viewBox="0 0 44 36" aria-hidden="true" focusable="false">' +
      '<ellipse cx="22" cy="33" rx="12" ry="2.2" fill="#000" opacity=".32"/>' +
      '<path class="critter-tail" d="M9 22 C3 19 2 12 6 10 C8 9 10 12 8 15 C7 17 9 19 12 20 Z" fill="' + shadeCol + '"/>' +
      '<ellipse cx="21" cy="24" rx="11" ry="7.5" fill="' + bodyCol + '"/>' +
      '<ellipse cx="14" cy="30" rx="2.6" ry="3.2" fill="' + shadeCol + '"/>' +
      '<ellipse cx="27" cy="30" rx="2.6" ry="3.2" fill="' + bodyCol + '"/>' +
      '<path d="M25 14 L23 5 L30 11 Z M34 14 L38 5 L39 14 Z" fill="' + bodyCol + '"/>' +
      '<path d="M25.5 12 L24.5 7 L29 11 Z M35 12 L37.3 7.3 L38 12.5 Z" fill="' + earCol + '"/>' +
      '<circle cx="31" cy="17" r="7.5" fill="' + bodyCol + '"/>' +
      '<path d="M24 22 Q31 24.5 36 22" fill="none" stroke="' + collarCol + '" stroke-width="2" stroke-linecap="round"/>' +
      '<circle cx="30" cy="16.2" r="1.2" fill="#1B1720"/>' +
      '<circle cx="35.2" cy="16.2" r="1.2" fill="#1B1720"/>' +
      '<polygon points="32.2,18 34,18 33.1,19.4" fill="#E8577B"/>' +
    '</svg>';
  }

  function dogSvg(bodyCol, spotCol, earCol, collarCol) {
    return '<svg class="critter-svg" viewBox="0 0 48 36" aria-hidden="true" focusable="false">' +
      '<ellipse cx="23" cy="33" rx="13" ry="2.2" fill="#000" opacity=".32"/>' +
      '<path class="critter-tail" d="M10 21 C5 17 5 12 8 11 C10 11 10 15 13 19 Z" fill="' + bodyCol + '"/>' +
      '<ellipse cx="22" cy="23.5" rx="12" ry="7.8" fill="' + bodyCol + '"/>' +
      '<circle cx="19" cy="22" r="3.4" fill="' + spotCol + '" opacity=".75"/>' +
      '<rect x="13" y="27" width="4" height="5.5" rx="2" fill="' + bodyCol + '"/>' +
      '<rect x="27" y="27" width="4" height="5.5" rx="2" fill="' + bodyCol + '"/>' +
      '<circle cx="33" cy="16.5" r="7.6" fill="' + bodyCol + '"/>' +
      '<ellipse cx="39" cy="18.2" rx="4.2" ry="3.2" fill="' + spotCol + '"/>' +
      '<ellipse cx="28" cy="17.5" rx="3.1" ry="5.6" transform="rotate(14 28 17.5)" fill="' + earCol + '"/>' +
      '<path d="M25 22 Q32 24.5 38 21.5" fill="none" stroke="' + collarCol + '" stroke-width="2.2" stroke-linecap="round"/>' +
      '<circle cx="33.2" cy="15" r="1.25" fill="#1B1720"/>' +
      '<circle cx="37.8" cy="15" r="1.25" fill="#1B1720"/>' +
      '<ellipse cx="41.4" cy="17.5" rx="1.6" ry="1.2" fill="#1B1720"/>' +
    '</svg>';
  }

  function butterflySvg(wingCol, dotCol) {
    return '<svg class="critter-svg" viewBox="0 0 34 28" aria-hidden="true" focusable="false">' +
      '<g class="critter-wing">' +
        '<path d="M16 14 C10 4 2 5 3 12 C4 16 10 17 16 15 Z" fill="' + wingCol + '"/>' +
        '<path d="M16 15 C10 17 5 22 9 25 C12 27 15 21 16 16 Z" fill="' + wingCol + '" opacity=".88"/>' +
        '<circle cx="8.5" cy="11" r="1.6" fill="' + dotCol + '"/>' +
      '</g>' +
      '<g class="critter-wing critter-wing--r">' +
        '<path d="M18 14 C24 4 32 5 31 12 C30 16 24 17 18 15 Z" fill="' + wingCol + '"/>' +
        '<path d="M18 15 C24 17 29 22 25 25 C22 27 19 21 18 16 Z" fill="' + wingCol + '" opacity=".88"/>' +
        '<circle cx="25.5" cy="11" r="1.6" fill="' + dotCol + '"/>' +
      '</g>' +
      '<rect x="16" y="10" width="2" height="10" rx="1" fill="#1B1720"/>' +
      '<path d="M16.5 10 Q14 6 12.5 7 M17.5 10 Q20 6 21.5 7" fill="none" stroke="#FFF1D6" stroke-width=".9" stroke-linecap="round"/>' +
    '</svg>';
  }

  function addCritters(el) {
    var specs = [
      { cls: 'critter--run', cw: '14%', cy: '95%', dur: '6.8s', delay: '0s', cwDir: true, svg: catSvg('#FFF1D6', '#F0D4A8', '#FF93AC', '#E8577B') },
      { cls: 'critter--run', cw: '12.5%', cy: '93%', dur: '8.2s', delay: '-3.6s', cwDir: false, svg: catSvg('#9DA1BC', '#7A7F9B', '#FF93AC', '#FFB25B') },
      { cls: 'critter--run', cw: '15.5%', cy: '96%', dur: '7.4s', delay: '-1.5s', cwDir: false, svg: dogSvg('#E0A26E', '#FFF1D6', '#A66A3E', '#E8577B') },
      { cls: 'critter--run', cw: '14%', cy: '94%', dur: '8.6s', delay: '-4.9s', cwDir: true, svg: dogSvg('#FFF1D6', '#C98A5B', '#B87A4E', '#64AEEA') },
      { cls: 'critter--fly', cw: '9.5%', cy: '38%', dur: '7.6s', delay: '-0.8s', cwDir: true, svg: butterflySvg('#64AEEA', '#FFF1D6') },
      { cls: 'critter--fly', cw: '9%', cy: '52%', dur: '6.9s', delay: '-3.1s', cwDir: false, svg: butterflySvg('#E8577B', '#FFB25B') },
      { cls: 'critter--fly', cw: '8.5%', cy: '28%', dur: '8.8s', delay: '-5.4s', cwDir: true, svg: butterflySvg('#FFB25B', '#FFF1D6') }
    ];
    var box = el('div', { class: 'cake-critters', 'aria-hidden': 'true' });
    specs.forEach(function (sp) {
      var isFly = sp.cls === 'critter--fly';
      var orbit = isFly ? (sp.cwDir ? 'critter-fly-cw' : 'critter-fly-ccw') : (sp.cwDir ? 'critter-orbit-cw' : 'critter-orbit-ccw');
      var flip = sp.cwDir ? 'critter-flip-cw' : 'critter-flip-ccw';
      var bob = el('div', { class: 'critter-bob' });
      bob.innerHTML = sp.svg;
      var rail = el('div', {
        class: 'critter-rail ' + sp.cls,
        style: { '--orbit-anim': orbit, '--flip-anim': flip, '--orbit-dur': 'calc(' + sp.dur + ' * var(--t-scale))', '--orbit-delay': 'calc(' + sp.delay + ' * var(--t-scale))' }
      }, el('div', { class: 'critter-sprite', style: { '--cw': sp.cw, '--cy': sp.cy } }, el('div', { class: 'critter-flip' }, bob)));
      box.appendChild(rail);
    });
    slot.appendChild(box);
  }

  function init() {
    slot = document.querySelector('.shot-table__cake');
    if (!slot || wrap) return;

    var el = U().el, S = U().svg;
    addCritters(el);
    var darkSvg = S('svg', { class: 'mascot-svg mascot-dark', viewBox: '0 0 100 112', 'aria-hidden': 'true', focusable: 'false' });
    darkSvg.innerHTML = '<g fill="#120C11">' + KITTY_SHAPE + '</g>';
    var litSvg = S('svg', { class: 'mascot-svg mascot-lit', viewBox: '0 0 100 112', 'aria-hidden': 'true', focusable: 'false' });
    litSvg.innerHTML = KITTY_LIT;

    btn = el('button', {
      type: 'button',
      class: 'mascot-btn',
      'data-action': 'mascot-tap',
      'aria-label': BDAY.t('mascot.aria') || 'Birthday kitty on the table. Tap for a reaction.'
    }, darkSvg, litSvg);

    bubble = el('p', { class: 'mascot-bubble' }, BDAY.t('mascot.say') || 'Happy birthday, Bipasha!');
    wrap = el('div', { class: 'cake-mascot' }, bubble, btn);
    slot.appendChild(wrap);

    /* stop pointerdown from being treated as carrying the match while tapping the kitty */
    btn.addEventListener('pointerdown', function (e) { trackPointer(e); e.stopPropagation(); });
    BDAY.ui.onAction('mascot-tap', react);

    document.addEventListener('pointermove', trackPointer, { passive: true });
    document.addEventListener('pointerdown', trackPointer, { passive: true });

    BDAY.on('scene:enter', function (d) {
      if (d && d.id === 'cake') {
        resetMascot();
        requestAnimationFrame(layout);
      } else if (d && d.id === 'peak') {
        setText('mascot.say');
        requestAnimationFrame(layout);
      }
    });
    BDAY.on('reset', resetMascot);
    BDAY.on('resize', layout);

    if (window.ResizeObserver) {
      var ro = new ResizeObserver(function () { layout(); });
      ro.observe(slot);
    }
    layout();
  }

  BDAY.on('boot', init);
})(window.BDAY = window.BDAY || {});
