/* ==========================================================================
   calendar — 2026 flip calendar: Jan -> Dec 28, circle + doodles + button
   ========================================================================== */
(function () {
  'use strict';

  var NS = 'http://www.w3.org/2000/svg';
  var MONTHS = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  var WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  var DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  // Accelerates Jan -> midsummer, then slows smoothly into December
  var FLIP_DELAYS = [600, 460, 340, 250, 210, 195, 195, 220, 280, 420, 720];

  var U = BDAY.util;

  var rootEl, stage, introEl, pagesWrap, pageEl, monthEl, yearEl;
  var gridEl, noteEl, frostEl, mondayEl, birthdayEl, nextBtn;
  var markSvg = null;
  var doodlesEl = null;
  var targetCell = null;
  var activeAnims = [];

  function svgEl(tag, attrs) {
    var n = document.createElementNS(NS, tag);
    if (attrs) {
      for (var k in attrs) {
        if (Object.prototype.hasOwnProperty.call(attrs, k)) {
          n.setAttribute(k, attrs[k]);
        }
      }
    }
    return n;
  }

  function buildMarkSvg() {
    var svg = svgEl('svg', { viewBox: '0 0 64 56', class: 'cal-mark-svg', 'aria-hidden': 'true' });
    svg.appendChild(svgEl('path', {
      class: 'cal-mark-path',
      d: 'M32,6 C49,5 59,15 58,28 C57,41 45,50 29,50 C14,50 5,40 6,27 C7,14 19,8 35,8'
    }));
    return svg;
  }

  function buildDoodleIcon(kind) {
    var svg = svgEl('svg', { viewBox: '0 0 32 32', class: 'cal-doodle cal-doodle--' + kind, 'aria-hidden': 'true' });
    if (kind === 'hat') {
      svg.appendChild(svgEl('polygon', {
        points: '16,3 6,25 26,25',
        fill: '#E8577B',
        stroke: '#1B1720',
        'stroke-width': '1.8',
        'stroke-linejoin': 'round'
      }));
      svg.appendChild(svgEl('path', {
        d: 'M10,16 L22,16 M8,21 L24,21',
        stroke: '#FFF1D6',
        'stroke-width': '1.8',
        'stroke-linecap': 'round'
      }));
      svg.appendChild(svgEl('circle', {
        cx: '16', cy: '3', r: '3',
        fill: '#FFB25B',
        stroke: '#1B1720',
        'stroke-width': '1.4'
      }));
    } else if (kind === 'cake') {
      svg.appendChild(svgEl('rect', {
        x: '6', y: '14', width: '20', height: '13', rx: '3',
        fill: '#FFB25B',
        stroke: '#1B1720',
        'stroke-width': '1.8'
      }));
      svg.appendChild(svgEl('path', {
        d: 'M6,17 C9,21 12,15 16,19 C20,15 23,21 26,17 L26,14 L6,14 Z',
        fill: '#FFF1D6'
      }));
      svg.appendChild(svgEl('line', {
        x1: '16', y1: '8', x2: '16', y2: '14',
        stroke: '#E8577B',
        'stroke-width': '2.2',
        'stroke-linecap': 'round'
      }));
      svg.appendChild(svgEl('path', {
        d: 'M16,3 C18,5 18,8 16,8 C14,8 14,5 16,3 Z',
        fill: '#FFB25B',
        stroke: '#D92D4B',
        'stroke-width': '1'
      }));
    } else {
      svg.appendChild(svgEl('polygon', {
        points: '16,2 19.6,11.2 29.5,11.6 21.8,17.8 24.4,27.5 16,22 7.6,27.5 10.2,17.8 2.5,11.6 12.4,11.2',
        fill: '#FFB25B',
        stroke: '#1B1720',
        'stroke-width': '1.5',
        'stroke-linejoin': 'round'
      }));
    }
    return svg;
  }

  function buildDoodles() {
    var wrap = U.el('div', { class: 'cal-doodles', 'aria-hidden': 'true' });
    wrap.appendChild(buildDoodleIcon('hat'));
    wrap.appendChild(buildDoodleIcon('cake'));
    wrap.appendChild(buildDoodleIcon('star1'));
    wrap.appendChild(buildDoodleIcon('star2'));
    return wrap;
  }

  function captionFor(monthIdx) {
    var list = BDAY.cfg.ui && BDAY.cfg.ui.calendar && BDAY.cfg.ui.calendar.captions;
    if (list && list[monthIdx]) return list[monthIdx];
    return '';
  }

  function renderMonth(monthIdx) {
    var firstDay = new Date(2026, monthIdx, 1).getDay();
    var days = DAYS_IN_MONTH[monthIdx];

    monthEl.textContent = MONTHS[monthIdx];
    yearEl.textContent = '2026';
    noteEl.textContent = captionFor(monthIdx);
    gridEl.textContent = '';
    targetCell = null;
    markSvg = null;
    doodlesEl = null;

    for (var b = 0; b < firstDay; b++) {
      gridEl.appendChild(U.el('div', { class: 'cal-day cal-day--blank', 'aria-hidden': 'true' }));
    }

    for (var d = 1; d <= days; d++) {
      var col = (firstDay + d - 1) % 7;
      var cls = 'cal-day' + (col === 0 ? ' cal-day--sun' : '');
      var isTarget = monthIdx === 11 && d === 28;
      if (isTarget) cls += ' cal-day--target';

      var cell = U.el('div', { class: cls });
      var num = U.el('span', { class: 'cal-day-num', text: String(d) });
      cell.appendChild(num);

      if (isTarget) {
        markSvg = buildMarkSvg();
        doodlesEl = buildDoodles();
        cell.appendChild(markSvg);
        cell.appendChild(doodlesEl);
        targetCell = cell;
      }
      gridEl.appendChild(cell);
    }
  }

  function clearPeels() {
    if (!pagesWrap) return;
    var old = pagesWrap.querySelectorAll('.cal-page--peel');
    for (var i = 0; i < old.length; i++) {
      if (old[i].parentNode) old[i].parentNode.removeChild(old[i]);
    }
  }

  function still() {
    for (var i = 0; i < activeAnims.length; i++) {
      try { activeAnims[i].cancel(); } catch (e) {}
    }
    activeAnims = [];
  }

  function playPeel(ctx, ms) {
    if (!pagesWrap || !pageEl || ctx.reduced) return;
    var peel = pageEl.cloneNode(true);
    peel.classList.add('cal-page--peel');
    peel.setAttribute('aria-hidden', 'true');
    var dur = Math.max(170, Math.min(480, Math.round(ms * 0.85)));
    peel.style.setProperty('--peel-ms', dur + 'ms');
    pagesWrap.appendChild(peel);
    ctx.after(dur + 40, function () {
      if (peel.parentNode) peel.parentNode.removeChild(peel);
    });
  }

  function landDecember(ctx) {
    if (!ctx.isCurrent()) return;
    ctx.phase('december');
    rootEl.setAttribute('data-december', '1');
    rootEl.setAttribute('data-frost', '1');
    frostEl.classList.add('is-on');

    var circleWait = ctx.reduced ? 120 : 520;
    ctx.after(circleWait, function () {
      if (!ctx.isCurrent()) return;
      if (targetCell) targetCell.classList.add('is-circled');
      if (markSvg) markSvg.classList.add('is-drawn');
      if (!ctx.fast) BDAY.sfx.play('strike', { gain: 0.38 });

      ctx.after(ctx.reduced ? 120 : 620, function () {
        if (!ctx.isCurrent()) return;
        if (doodlesEl) doodlesEl.classList.add('is-on');
        mondayEl.classList.add('is-on');
        if (!ctx.fast) BDAY.sfx.play('pop', { gain: 0.28 });

        ctx.after(ctx.reduced ? 140 : 760, function () {
          if (!ctx.isCurrent()) return;
          ctx.phase('birthday');
          if (markSvg) markSvg.classList.add('is-pulsing');
          birthdayEl.classList.add('is-on');
          if (!ctx.fast) BDAY.sfx.play('pop', { gain: 0.45 });

          if (targetCell && BDAY.fx && BDAY.fx.sparks && !ctx.reduced) {
            var r = targetCell.getBoundingClientRect();
            BDAY.fx.sparks({
              x: r.left + r.width / 2,
              y: r.top + r.height / 2,
              count: 14,
              power: 0.85
            });
          }

          ctx.after(ctx.reduced ? 100 : 520, function () {
            if (!ctx.isCurrent()) return;
            BDAY.ui.show(nextBtn);
          });
        });
      });
    });
  }

  BDAY.scene('calendar', {
    phases: ['opening', 'flipping', 'december', 'birthday'],
    entry: { action: 'open-calendar', label: 'record.toCalendar', via: 'dip' },

    mount: function (root, ctx) {
      rootEl = root;

      stage = U.el('div', { class: 'cal-stage' });
      introEl = U.el('p', { class: 'cal-intro' });

      var board = U.el('div', { class: 'cal-board' });
      var rings = U.el('div', { class: 'cal-rings', 'aria-hidden': 'true' });
      for (var r = 0; r < 7; r++) rings.appendChild(U.el('span', { class: 'cal-ring' }));

      var stack = U.el('div', { class: 'cal-stack' });
      stack.appendChild(U.el('div', { class: 'cal-header-bar', 'aria-hidden': 'true' }));

      pagesWrap = U.el('div', { class: 'cal-pages' });
      pageEl = U.el('div', { class: 'cal-page' });

      var topRow = U.el('div', { class: 'cal-top' });
      monthEl = U.el('h2', { class: 'cal-month' });
      yearEl = U.el('span', { class: 'cal-year', text: '2026' });
      topRow.appendChild(monthEl);
      topRow.appendChild(yearEl);

      var wk = U.el('div', { class: 'cal-weekdays', 'aria-hidden': 'true' });
      for (var w = 0; w < 7; w++) {
        wk.appendChild(U.el('span', { 'data-day': String(w), text: WEEKDAYS[w] }));
      }

      gridEl = U.el('div', { class: 'cal-grid' });
      noteEl = U.el('div', { class: 'cal-month-note' });

      pageEl.appendChild(topRow);
      pageEl.appendChild(wk);
      pageEl.appendChild(gridEl);
      pageEl.appendChild(noteEl);

      frostEl = U.el('div', { class: 'cal-frost', 'aria-hidden': 'true' }, [
        U.el('span', { class: 'cal-flake cal-flake--1', text: '❄' }),
        U.el('span', { class: 'cal-flake cal-flake--2', text: '❅' }),
        U.el('span', { class: 'cal-flake cal-flake--3', text: '❅' }),
        U.el('span', { class: 'cal-flake cal-flake--4', text: '❄' })
      ]);

      pagesWrap.appendChild(pageEl);
      pagesWrap.appendChild(frostEl);
      stack.appendChild(pagesWrap);
      board.appendChild(rings);
      board.appendChild(stack);

      var msgs = U.el('div', { class: 'cal-messages' });
      mondayEl = U.el('p', { class: 'cal-monday' });
      birthdayEl = U.el('p', { class: 'cal-birthday' });
      msgs.appendChild(mondayEl);
      msgs.appendChild(birthdayEl);

      nextBtn = BDAY.ui.tape('calendar.celebrate', 'projector-on');
      BDAY.ui.hide(nextBtn, { instant: true });
      var cta = U.el('div', { class: 'cal-cta' }, nextBtn);

      stage.appendChild(introEl);
      stage.appendChild(board);
      stage.appendChild(msgs);
      stage.appendChild(cta);
      root.appendChild(stage);

      renderMonth(0);
    },

    enter: function (ctx) {
      still();
      clearPeels();

      var f = ctx.forward();
      if (f && nextBtn) nextBtn.setAttribute('data-action', f.action);

      BDAY.ui.chrome.mode('on');
      BDAY.room.set({ moonlight: 0.72, vinylGlow: 0.25, candle: 0, warmGlow: 0.2 }, { ms: 700 });

      rootEl.removeAttribute('data-frost');
      rootEl.removeAttribute('data-december');
      frostEl.classList.remove('is-on');
      introEl.classList.remove('is-on');
      mondayEl.classList.remove('is-on');
      birthdayEl.classList.remove('is-on');
      BDAY.ui.hide(nextBtn, { instant: true });

      BDAY.ui.text(introEl, 'calendar.intro', null, { instant: true });
      BDAY.ui.text(mondayEl, 'calendar.mondayJoke', null, { instant: true });
      BDAY.ui.text(birthdayEl, 'calendar.birthday', null, { instant: true });

      var go = function () { ctx.next(); };
      ctx.action('projector-on', go);
      ctx.action('open-lantern', go);
      ctx.action('bring-cake', go);

      renderMonth(ctx.reduced ? 11 : 0);

      activeAnims.push(U.animate(stage, [
        { opacity: 0, transform: 'translateY(10px) scale(0.985)' },
        { opacity: 1, transform: 'translateY(0) scale(1)' }
      ], { ms: ctx.reduced ? 220 : 620, ease: U.EASE.out }));

      ctx.phase('opening');
      ctx.at(120, function () {
        introEl.classList.add('is-on');
      });

      if (ctx.reduced) {
        landDecember(ctx);
        return;
      }

      var elapsed = 1350;
      ctx.at(elapsed, function () {
        if (ctx.isCurrent()) ctx.phase('flipping');
      });

      for (var i = 0; i < FLIP_DELAYS.length; i++) {
        (function (nextMonth, delayMs, atTime) {
          ctx.at(atTime, function () {
            if (!ctx.isCurrent()) return;
            playPeel(ctx, delayMs);
            renderMonth(nextMonth);
            if (!ctx.fast) {
              BDAY.sfx.play('flip', { gain: nextMonth === 11 ? 0.44 : 0.34 });
            }
            if (nextMonth >= 10) {
              rootEl.setAttribute('data-frost', '1');
            }
            if (nextMonth === 11) {
              landDecember(ctx);
            }
          });
        })(i + 1, FLIP_DELAYS[i], elapsed);
        elapsed += FLIP_DELAYS[i];
      }
    },

    exit: function (ctx) {
      still();
      if (stage) {
        U.animate(stage, [
          { opacity: 1, transform: 'translateY(0) scale(1)' },
          { opacity: 0, transform: 'translateY(-8px) scale(0.985)' }
        ], { ms: ctx.reduced ? 180 : 320, ease: U.EASE.in });
      }
      BDAY.ui.hide(nextBtn, { ms: ctx.reduced ? 160 : 280 });
    },

    reset: function () {
      still();
      clearPeels();
      if (rootEl) {
        rootEl.removeAttribute('data-frost');
        rootEl.removeAttribute('data-december');
      }
      if (frostEl) frostEl.classList.remove('is-on');
      if (introEl) introEl.classList.remove('is-on');
      if (mondayEl) mondayEl.classList.remove('is-on');
      if (birthdayEl) birthdayEl.classList.remove('is-on');
      if (nextBtn) BDAY.ui.hide(nextBtn, { instant: true });
      if (stage) {
        stage.style.opacity = '0';
        stage.style.transform = '';
      }
      renderMonth(0);
    }
  });
})();
