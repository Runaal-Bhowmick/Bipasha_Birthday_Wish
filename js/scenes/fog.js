/* js/scenes/fog.js · scene 3 `fog`: snowy, steamy window at night.
   Drag across the glass to wipe the fog away and uncover a picture;
   stop wiping and the clear trail slowly mists back over. */
(function (BDAY) {
  'use strict';
  var C = null, stage = null, winEl = null, imgEl = null, cv = null, cx = null, tex = null;
  var noteEl = null, nextBtn = null;
  var wCss = 0, hCss = 0, dpr = 1, wiping = false, activeId = null, lastPt = null;
  var cleared = false, hinted = false, canProceed = false, wipeDist = 0, wipeTaps = 0, lastWipeAt = 0, refogAcc = 0, refogSteps = 0;

  function unlockNext() {
    if (canProceed) return;
    canProceed = true;
    if (nextBtn && nextBtn.hidden) BDAY.ui.show(nextBtn);
  }

  function U() { return BDAY.util; }
  function still(el) {
    if (!el || typeof el.getAnimations !== 'function') return;
    try { el.getAnimations().forEach(function (a) { a.cancel(); }); } catch (e) { /* ignore */ }
  }

  function photoSrc() {
    var c = BDAY.cfg || {};
    if (c.fogPhoto) return c.fogPhoto;
    if (c.photos && c.photos.length && c.photos[0].src) return c.photos[0].src;
    return c.portrait || '';
  }

  function buildSnow(el, snow) {
    var rnd = U().rng(43);
    for (var i = 0; i < 24; i++) {
      var sz = (2 + rnd() * 3.2).toFixed(1) + 'px';
      snow.appendChild(el('i', {
        class: 'fog-flake',
        style: {
          left: (rnd() * 98).toFixed(1) + '%',
          width: sz,
          height: sz,
          '--fo': (0.24 + rnd() * 0.48).toFixed(2),
          '--fd': (6.5 + rnd() * 5.5).toFixed(2) + 's',
          '--fdel': (-rnd() * 9).toFixed(2) + 's',
          '--fx': ((rnd() - 0.5) * 32).toFixed(1) + 'px'
        }
      }));
    }
  }

  /* ---- pre-render realistic steamy condensation texture once per size ---- */
  function buildFogTexture(w, h) {
    var c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    var g = c.getContext('2d');
    if (!g) return c;

    /* base cool-blue/cream condensation mist */
    var bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, 'rgba(204, 216, 240, 0.93)');
    bg.addColorStop(0.5, 'rgba(222, 226, 238, 0.90)');
    bg.addColorStop(1, 'rgba(196, 210, 236, 0.94)');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);

    /* frosty corner & edge condensation */
    var frost = g.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.2, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
    frost.addColorStop(0, 'rgba(255, 246, 230, 0.04)');
    frost.addColorStop(1, 'rgba(160, 182, 224, 0.34)');
    g.fillStyle = frost;
    g.fillRect(0, 0, w, h);

    /* soft cloudy steam patches + tiny condensation droplets */
    var rnd = U().rng(209);
    for (var i = 0; i < 28; i++) {
      var x = rnd() * w, y = rnd() * h, r = (0.12 + rnd() * 0.22) * Math.min(w, h);
      var gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(245, 248, 255, 0.22)');
      gr.addColorStop(1, 'rgba(245, 248, 255, 0)');
      g.fillStyle = gr;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = 'rgba(255, 255, 255, 0.26)';
    for (var j = 0; j < 110; j++) {
      g.beginPath();
      g.arc(rnd() * w, rnd() * h, 0.6 + rnd() * 1.6, 0, Math.PI * 2);
      g.fill();
    }
    return c;
  }

  function resetFog() {
    if (!cx || !tex) return;
    cx.globalCompositeOperation = 'source-over';
    cx.globalAlpha = 1;
    cx.clearRect(0, 0, cv.width, cv.height);
    cx.drawImage(tex, 0, 0, cv.width, cv.height);
    cleared = false;
    refogAcc = 0;
    refogSteps = 0;
    if (winEl) winEl.classList.remove('is-peek');
  }

  function resizeCanvas() {
    if (!winEl || !cv) return;
    var r = winEl.getBoundingClientRect();
    if (!r.width || !r.height) return;
    var cap = Math.min(window.devicePixelRatio || 1, BDAY.perf ? BDAY.perf.dprCap() : 2);
    if (Math.abs(r.width - wCss) < 1 && Math.abs(r.height - hCss) < 1 && Math.abs(cap - dpr) < 0.05) return;
    wCss = r.width;
    hCss = r.height;
    dpr = cap;
    cv.width = Math.max(1, Math.round(wCss * dpr));
    cv.height = Math.max(1, Math.round(hCss * dpr));
    cx = cv.getContext('2d');
    tex = buildFogTexture(cv.width, cv.height);
    resetFog();
  }

  function wipeCircle(x, y) {
    if (!cx) return;
    var rad = Math.max(22, Math.min(wCss, hCss) * 0.115) * dpr;
    var px = x * dpr, py = y * dpr;
    var gr = cx.createRadialGradient(px, py, rad * 0.28, px, py, rad);
    gr.addColorStop(0, 'rgba(0,0,0,1)');
    gr.addColorStop(0.65, 'rgba(0,0,0,0.82)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    cx.globalCompositeOperation = 'destination-out';
    cx.globalAlpha = 1;
    cx.fillStyle = gr;
    cx.beginPath();
    cx.arc(px, py, rad, 0, Math.PI * 2);
    cx.fill();
  }

  function wipeTo(clientX, clientY) {
    if (!cv || !cx) return;
    var r = cv.getBoundingClientRect();
    if (!r.width || !r.height) return;
    var x = clientX - r.left, y = clientY - r.top;
    if (lastPt) {
      var dx = x - lastPt.x, dy = y - lastPt.y, dist = Math.hypot(dx, dy);
      wipeDist += dist;
      var step = Math.max(6, Math.min(wCss, hCss) * 0.025);
      if (dist > step) {
        var n = Math.ceil(dist / step);
        for (var i = 1; i <= n; i++) wipeCircle(lastPt.x + dx * (i / n), lastPt.y + dy * (i / n));
      } else wipeCircle(x, y);
    } else {
      wipeCircle(x, y);
    }
    lastPt = { x: x, y: y };
    lastWipeAt = BDAY.clock.now();
    refogAcc = 0;
    refogSteps = 0;
    if (!cleared) {
      cleared = true;
      if (C && C.isCurrent()) C.phase('clearing');
      if (!hinted) {
        hinted = true;
        if (BDAY.ui.text(noteEl, 'fog.hint', null, { say: true })) BDAY.ui.show(noteEl);
      }
    }
    if (!canProceed && (wipeDist >= 48 || wipeTaps >= 3)) unlockNext();
  }

  /* ---- slow refogging loop while stopped (20 Hz steps prevent 8-bit alpha stall) ---- */
  function stepRefog(dt) {
    if (!C || !C.isCurrent()) return false;
    if (!cleared || wiping || BDAY.env.reducedMotion || !cx || !tex) return true;
    if (BDAY.clock.now() - lastWipeAt < 750) return true;
    refogAcc += dt;
    if (refogAcc < 55) return true;
    var ticks = Math.min(4, Math.floor(refogAcc / 55));
    refogAcc -= ticks * 55;
    cx.globalCompositeOperation = 'source-over';
    cx.globalAlpha = 0.028;
    for (var i = 0; i < ticks; i++) {
      cx.drawImage(tex, 0, 0, cv.width, cv.height);
      refogSteps++;
    }
    if (refogSteps >= 140) {
      resetFog();
      C.phase('fogged');
    }
    return true;
  }

  function mount(root, ctx) {
    var el = U().el, ui = BDAY.ui;
    C = ctx;

    var snow = el('div', { class: 'fog-snow', 'aria-hidden': 'true' });
    buildSnow(el, snow);

    imgEl = el('img', { class: 'fog-photo', alt: '', decoding: 'async' });
    var src = photoSrc();
    if (src) {
      imgEl.addEventListener('load', function () {
        if (winEl) requestAnimationFrame(resizeCanvas);
      });
      imgEl.src = src;
    }

    cv = el('canvas', { class: 'fog-canvas', 'aria-hidden': 'true' });
    var panes = el('div', { class: 'fog-panes', 'aria-hidden': 'true' });
    winEl = el('div', {
      class: 'fog-window',
      role: 'button',
      tabindex: '0',
      'aria-label': BDAY.t('fog.windowAria') || 'Snowy, steamy window. Drag to wipe away the fog.'
    }, imgEl, cv, panes);

    noteEl = el('p', { class: 'direction', hidden: true });
    nextBtn = ui.tape('fog.toGift', 'to-gift');
    var controls = el('div', { class: 'fog-below' }, noteEl, nextBtn);

    stage = el('div', { class: 'fog-stage' }, winEl, controls);
    root.appendChild(snow);
    root.appendChild(stage);

    var go = function () {
      if (!canProceed) return;
      ctx.next();
    };
    ctx.action('open-sleigh', go);
    ctx.action('to-gift', go);
    ctx.action('projector-on', go);
    ctx.action('open-lantern', go);
    ctx.action('bring-cake', go);

    ctx.listen(winEl, 'pointerdown', function (e) {
      if (!ctx.isCurrent()) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (ctx.reduced) {
        winEl.classList.toggle('is-peek');
        unlockNext();
        return;
      }
      wiping = true;
      activeId = e.pointerId;
      lastPt = null;
      wipeTaps += 1;
      try { winEl.setPointerCapture(activeId); } catch (x) { /* ignore */ }
      wipeTo(e.clientX, e.clientY);
    });
    ctx.listen(winEl, 'pointermove', function (e) {
      if (!wiping || e.pointerId !== activeId || !ctx.isCurrent()) return;
      wipeTo(e.clientX, e.clientY);
    });
    var endWipe = function (e) {
      if (!wiping || e.pointerId !== activeId) return;
      wiping = false;
      activeId = null;
      lastPt = null;
      lastWipeAt = BDAY.clock.now();
      try { winEl.releasePointerCapture(e.pointerId); } catch (x) { /* ignore */ }
    };
    ctx.listen(winEl, 'pointerup', endWipe);
    ctx.listen(winEl, 'pointercancel', endWipe);
    ctx.listen(winEl, 'keydown', function (e) {
      if (!ctx.isCurrent()) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (ctx.reduced) {
          winEl.classList.toggle('is-peek');
          unlockNext();
          return;
        }
        if (cx) {
          wipeCircle(wCss * 0.5, hCss * 0.5);
          wipeCircle(wCss * 0.35, hCss * 0.42);
          wipeCircle(wCss * 0.65, hCss * 0.56);
          lastWipeAt = BDAY.clock.now();
          cleared = true;
          ctx.phase('clearing');
          unlockNext();
        }
      }
    });

    if (window.ResizeObserver) {
      new ResizeObserver(function () { if (ctx.isCurrent()) resizeCanvas(); }).observe(winEl);
    }
  }

  function enter(ctx) {
    var f = ctx.forward();
    if (f) {
      nextBtn.setAttribute('data-action', f.action);
      BDAY.ui.label(nextBtn, f.label);
      nextBtn.classList.toggle('fog-gift', f.to === 'gift' || f.to === 'sleigh');
    }
    wiping = false;
    activeId = null;
    lastPt = null;
    hinted = false;
    canProceed = false;
    wipeDist = 0;
    wipeTaps = 0;
    still(stage);
    still(ctx.dock);
    stage.style.opacity = '';
    ctx.dock.style.opacity = '';

    [noteEl, nextBtn].forEach(function (n) { n.setAttribute('hidden', ''); });
    BDAY.room.set({ moon: 0.85, warm: 0.14, festoon: 0.24, candle: 0, spill: 0, spot: 0 }, { ms: ctx.reduced ? 200 : 800 });
    BDAY.ui.chrome.mode('on');
    ctx.phase('fogged');

    requestAnimationFrame(function () {
      resizeCanvas();
      resetFog();
    });

    ctx.frame(stepRefog);
    ctx.at(320, function () {
      if (BDAY.ui.text(noteEl, 'fog.prompt', null, { say: true })) BDAY.ui.show(noteEl);
    });
  }

  function exit(ctx) {
    wiping = false;
    activeId = null;
    var o = { ms: ctx.reduced ? 200 : 300, easing: U().EASE.out, fill: 'forwards', reduced: 'run' };
    return U().animate(stage, [{ opacity: 1 }, { opacity: 0 }], o);
  }

  function reset(ctx) {
    wiping = false;
    activeId = null;
    lastPt = null;
    hinted = false;
    canProceed = false;
    wipeDist = 0;
    wipeTaps = 0;
    still(stage);
    still(ctx.dock);
    if (stage) stage.style.opacity = '';
    if (ctx && ctx.dock) ctx.dock.style.opacity = '';
    resetFog();
    [noteEl, nextBtn].forEach(function (n) { if (n) n.setAttribute('hidden', ''); });
  }

  BDAY.scene('fog', {
    phases: ['fogged', 'clearing'],
    entry: { action: 'open-fog', label: 'curtain.toFog', via: 'dip' },
    mount: mount,
    enter: enter,
    exit: exit,
    reset: reset,
    resize: resizeCanvas
  });
})(window.BDAY = window.BDAY || {});
