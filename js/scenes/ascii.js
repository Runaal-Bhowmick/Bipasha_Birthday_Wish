/* js/scenes/ascii.js · scene `ascii`: living animated ASCII portrait
   Turns BDAY.cfg.asciiPortrait.src into glowing ASCII characters on a <canvas>:
   camera pull-back scramble reveal, breathing, swaying hair & flyaways, cursor/touch
   gaze tracking, floating dust in a light beam, soft undertone clarity & tap ripples. */
(function (BDAY) {
  'use strict';
  var RAMP = ' .,:;i+*#%@';
  var BG_RAMP = ' .,:;';
  var SCRAMBLE = '!<>-_\\/[]{}=+*^?#%@$&01';
  var FONT = "'Courier New', ui-monospace, Menlo, monospace";
  var CHAR_ASPECT = 0.64;
  var REVEAL_SECONDS = 3.2;

  var C = null, rootEl = null, canvas = null, ctx2d = null;
  var softSprite = null, grainPat = null, offFrame = null;
  var noteEl = null, nextBtn = null, replayBtn = null, modeBtn = null;

  var image = null, loadingSrc = '';
  var theme = 'dark', debug = false, tSec = 0, revealedDone = false;
  var cells = [], grid = [], eyes = [];
  var cols = 0, rows = 0, cellW = 0, cellH = 0, offsetX = 0, offsetY = 0;
  var stage = { x: 0, y: 0, w: 390, h: 844 };
  var bg = { cols: 0, rows: 0, w: 12, h: 20, skip: null };
  var mouseRadius = 180;

  var mouse = { x: 0, y: 0, sx: 0, sy: 0, active: false, presence: 0 };
  var gaze = { x: 0, y: 0 };
  var ripples = [];
  var dust = [];

  function U() { return BDAY.util; }
  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function smooth(a, b, x) { var t = clamp((x - a) / ((b - a) || 1), 0, 1); return t * t * (3 - 2 * t); }
  function easeOut(x) { return 1 - Math.pow(1 - clamp(x, 0, 1), 3); }
  function hash(a, b, c) {
    var s = Math.sin(a * 127.1 + b * 311.7 + (c || 0) * 74.7) * 43758.5453;
    return s - Math.floor(s);
  }
  function pointInPoly(x, y, poly) {
    var inside = false;
    for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      var xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / ((yj - yi) || 1e-6) + xi) inside = !inside;
    }
    return inside;
  }
  function settings() {
    return (BDAY.cfg && BDAY.cfg.asciiPortrait) || {
      src: '',
      eyes: [],
      face: { x: 0.5, y: 0.38, w: 0.16, h: 0.25 },
      wind: { x: 1, y: -0.15 },
      body: [],
      hand: [],
      fingers: []
    };
  }

  function initDust() {
    dust = [];
    var rnd = U().rng(313);
    for (var i = 0; i < 72; i++) {
      dust.push({ x: rnd(), y: rnd(), s: 0.25 + rnd() * 0.75, p: rnd() * 6.28 });
    }
  }

  function syncThemeUI() {
    if (rootEl) rootEl.setAttribute('data-theme', theme);
    if (C && C.isCurrent()) {
      document.body.classList.toggle('ascii-paper', theme === 'paper');
    }
    if (modeBtn) {
      BDAY.ui.label(modeBtn, theme === 'dark' ? 'ascii.paperMode' : 'ascii.darkMode');
    }
  }

  function build() {
    if (!canvas || !ctx2d) return;
    var dpr = Math.min(window.devicePixelRatio || 1, BDAY.perf ? BDAY.perf.dprCap() : 2);
    var W = Math.max(1, window.innerWidth || 390);
    var H = Math.max(1, window.innerHeight || 844);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
    stage = { x: 0, y: 0, w: W, h: H };
    if (!image || !image.naturalWidth || !image.naturalHeight) {
      cells = [];
      grid = [];
      eyes = [];
      return;
    }

    var landscapePhone = W > H && H <= 500;
    var chromeH = parseFloat(U().token('--chrome-h')) || 48;
    var dockH = landscapePhone ? 0 : (parseFloat(U().token('--dock-h')) || 190);
    var availW = landscapePhone ? W * 0.58 : W;
    var availH = Math.max(220, H - chromeH - (landscapePhone ? 12 : dockH * 0.82));

    var cfg = settings();
    var face = cfg.face || { x: 0.5, y: 0.38, w: 0.16, h: 0.25 };
    var mask = cfg.mask || null;
    var imgAspect = image.naturalWidth / image.naturalHeight;
    /* Frame enlarged & close-up on phones so her face fills the screen clearly */
    var portraitH = landscapePhone
      ? Math.min(availH * 1.06, (availW * 0.98) / imgAspect)
      : W >= H
        ? Math.min(H * 0.96, (availW * 0.92) / imgAspect)
        : Math.max(availH * 1.14, (W * 1.24) / imgAspect);
    var charPx = W >= H ? clamp(portraitH / 160, 4.8, 6.6) : clamp(portraitH / 150, 4.2, 5.0);
    rows = clamp(Math.round(portraitH / charPx), W < 600 ? 136 : 142, W < 600 ? 166 : 188);
    cols = Math.max(60, Math.round((rows * imgAspect) / CHAR_ASPECT));
    cellH = portraitH / rows;
    cellW = cellH * CHAR_ASPECT;
    var frameW = landscapePhone ? availW : stage.w;
    offsetX = stage.x + frameW * 0.5 - face.x * cols * cellW;
    offsetY = landscapePhone
      ? chromeH + Math.max(2, (availH - rows * cellH) * 0.35)
      : W >= H
        ? chromeH + Math.max(4, (availH - rows * cellH) * 0.38)
        : chromeH + availH * 0.42 - face.y * rows * cellH;
    mouseRadius = Math.max(96, Math.min(W, H) * 0.24);

    var px = null;
    try {
      var off = document.createElement('canvas');
      off.width = cols;
      off.height = rows;
      var octx = off.getContext('2d', { willReadFrequently: true }) || off.getContext('2d');
      if (octx) {
        octx.imageSmoothingQuality = 'high';
        octx.drawImage(image, 0, 0, cols, rows);
        px = octx.getImageData(0, 0, cols, rows).data;
      }
    } catch (err) {
      px = null;
    }

    buildSoftSprite(face, false, mask);

    if (!px) {
      /* Safe fallback (e.g. tainted file:// image): keep clean backdrop + soft portrait undertone */
      cells = [];
      grid = [];
      eyes = [];
      bg.h = Math.max(18, cellH * 2.6);
      bg.w = bg.h * CHAR_ASPECT;
      bg.cols = Math.ceil(stage.w / bg.w);
      bg.rows = Math.ceil(stage.h / bg.h);
      bg.skip = new Uint8Array(bg.cols * bg.rows);
      return;
    }

    var lumAt = function (c, r) {
      var cc = clamp(c, 0, cols - 1), rr = clamp(r, 0, rows - 1);
      var j = (rr * cols + cc) * 4;
      return (0.299 * px[j] + 0.587 * px[j + 1] + 0.114 * px[j + 2]) / 255;
    };
    var localMean = function (c, r) {
      var sum = 0, n = 0;
      for (var y = r - 1; y <= r + 1; y++) {
        for (var x = c - 1; x <= c + 1; x++) {
          sum += lumAt(x, y);
          n++;
        }
      }
      return sum / (n || 1);
    };
    var isBackdrop = function (c, r) {
      var j = (r * cols + c) * 4;
      if (px[j + 3] < 200) return true;
      var sat = Math.max(px[j], px[j + 1], px[j + 2]) - Math.min(px[j], px[j + 1], px[j + 2]);
      return lumAt(c, r) > 0.8 && sat < 30;
    };

    var bgMask = new Uint8Array(cols * rows);
    var hasStudioBg = false;
    if (!mask) {
      var stack = [];
      for (var c0 = 0; c0 < cols; c0++) { stack.push(c0, 0, c0, rows - 1); }
      for (var r0 = 0; r0 < rows; r0++) { stack.push(0, r0, cols - 1, r0); }
      var bgCount = 0;
      while (stack.length) {
        var sr = stack.pop(), sc = stack.pop();
        if (sc < 0 || sr < 0 || sc >= cols || sr >= rows || bgMask[sr * cols + sc] || !isBackdrop(sc, sr)) continue;
        bgMask[sr * cols + sc] = 1;
        bgCount++;
        stack.push(sc + 1, sr, sc - 1, sr, sc, sr + 1, sc, sr - 1);
      }
      hasStudioBg = bgCount / (cols * rows) >= 0.12;
    }
    var bgAt = function (c, r) {
      if (mask || !hasStudioBg) return false;
      return c < 0 || r < 0 || c >= cols || r >= rows ? r < rows : bgMask[r * cols + c];
    };

    var fcx = face.x * cols, fcy = face.y * rows;
    var bodyPolys = cfg.body || [];
    var hand = cfg.hand && cfg.hand.length > 2 ? cfg.hand : null;
    var fingers = (cfg.fingers || []).map(function (line) {
      return line.map(function (pt) { return [pt[0] * cols, pt[1] * rows]; });
    });

    var distToLine = function (c, r, pts) {
      var best = 1e9, bestU = 0, total = 0, run = 0;
      for (var i = 1; i < pts.length; i++) total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      for (var j = 1; j < pts.length; j++) {
        var ax = pts[j - 1][0], ay = pts[j - 1][1], bx = pts[j][0], by = pts[j][1];
        var dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy, len = Math.sqrt(len2);
        var k = len2 > 0 ? clamp(((c - ax) * dx + (r - ay) * dy) / len2, 0, 1) : 0;
        var d = Math.hypot((ax + dx * k - c) * CHAR_ASPECT, ay + dy * k - r);
        if (d < best) { best = d; bestU = total > 0 ? (run + k * len) / total : 0; }
        run += len;
      }
      return [best, bestU];
    };

    cells = [];
    grid = [];
    for (var r = 0; r < rows; r++) {
      var rowArr = new Array(cols);
      for (var ci = 0; ci < cols; ci++) rowArr[ci] = null;
      grid.push(rowArr);

      for (var c = 0; c < cols; c++) {
        if (bgAt(c, r) || bgAt(c - 1, r) || bgAt(c + 1, r) || bgAt(c, r - 1) || bgAt(c, r + 1)) continue;
        var i = (r * cols + c) * 4;
        var R = px[i], G = px[i + 1], B = px[i + 2];
        var base = lumAt(c, r);
        var detail = base - localMean(c, r);
        var fd = Math.hypot((c - fcx) / ((face.w || 0.16) * cols), (r - fcy) / ((face.h || 0.25) * rows));
        var detailBoost = fd < 1.15 ? 0.9 : 0.35;
        var lum = clamp(base + detail * detailBoost, 0, 1);

        var cell = { c: c, r: r, R: R, G: G, B: B, lum: lum };
        var onBody = false;
        for (var bp = 0; bp < bodyPolys.length; bp++) {
          if (pointInPoly(c / cols, r / rows, bodyPolys[bp])) { onBody = true; break; }
        }
        cell.hair = fd > 1 && lum < 0.33 && !onBody
          ? clamp((fd - 1) * 1.4, 0, 1) * smooth(fcy - (face.h || 0.25) * rows, rows * 0.7, r)
          : 0;
        cell.body = r / rows;
        cell.delay = 0.35 + clamp(fd / 3.2, 0, 1) * (REVEAL_SECONDS - 1.2) + hash(c, r, 0) * 0.55;
        cell.seed = hash(r, c, 7);

        if (hand && fingers.length && pointInPoly(c / cols, r / rows, hand)) {
          var d1 = 1e9, d2 = 1e9, bestF = -1, along = 0;
          for (var fi = 0; fi < fingers.length; fi++) {
            var du = distToLine(c, r, fingers[fi]);
            if (du[0] < d1) { d2 = d1; d1 = du[0]; bestF = fi; along = du[1]; }
            else if (du[0] < d2) d2 = du[0];
          }
          if (d1 < 2.2) {
            cell.finger = bestF;
            cell.along = along;
            cell.crease = (d2 - d1) < 0.6;
            cell.core = d1 < 0.7;
          }
        }
        if (cell.hair) {
          var strand = Math.floor((c + Math.sin(r * 0.08) * 2.5) / 1.5);
          cell.sPhase = hash(strand, 1, 0) * 6.283;
          cell.sSpeed = 0.6 + hash(strand, 2, 0) * 0.8;
          cell.strand = strand;
          cell.windSide = smooth(face.x - 0.05, face.x + 0.3, c / cols);
        }
        cells.push(cell);
        grid[r][c] = cell;
      }
    }

    bg.h = Math.max(18, cellH * 2.6);
    bg.w = bg.h * CHAR_ASPECT;
    bg.cols = Math.ceil(stage.w / bg.w);
    bg.rows = Math.ceil(stage.h / bg.h);
    bg.skip = new Uint8Array(bg.cols * bg.rows);
    for (var br = 0; br < bg.rows; br++) {
      for (var bc = 0; bc < bg.cols; bc++) {
        var gc = Math.floor((stage.x + (bc + 0.5) * bg.w - offsetX) / cellW);
        var gr = Math.floor((stage.y + (br + 0.5) * bg.h - offsetY) / cellH);
        if (grid[gr] && grid[gr][gc]) bg.skip[br * bg.cols + bc] = 1;
      }
    }

    if (cells.length && hasStudioBg) {
      var sorted = cells.map(function (k) { return k.lum; }).sort(function (a, b) { return a - b; });
      var lo = sorted[Math.floor(sorted.length * 0.04)] || 0;
      var hi = sorted[Math.floor(sorted.length * 0.97)] || 1;
      var span = hi - lo || 1;
      for (var ci2 = 0; ci2 < cells.length; ci2++) {
        if (!cells[ci2].hand) cells[ci2].lum = clamp((cells[ci2].lum - lo) / span, 0, 1);
      }
    }

    var FEATHER = Math.max(5, Math.round(52 / cellH));
    var dist = new Float32Array(cols * rows);
    for (var di = 0; di < dist.length; di++) dist[di] = FEATHER;
    var queue = [];
    for (var fr = 0; fr < rows; fr++) {
      for (var fc = 0; fc < cols; fc++) {
        var idx = fr * cols + fc;
        if (hasStudioBg && bgMask[idx]) { dist[idx] = 0; queue.push(idx); }
        else {
          var edge = Math.min(fc + 1, cols - fc, fr + 1, rows - fr);
          if (edge < FEATHER) { dist[idx] = edge; queue.push(idx); }
        }
      }
    }
    for (var q = 0; q < queue.length; q++) {
      var cur = queue[q], qc = cur % cols, qr = (cur / cols) | 0, nextD = dist[cur] + 1;
      if (nextD >= FEATHER) continue;
      var nb = [qc > 0 ? cur - 1 : -1, qc < cols - 1 ? cur + 1 : -1, qr > 0 ? cur - cols : -1, qr < rows - 1 ? cur + cols : -1];
      for (var ni = 0; ni < 4; ni++) {
        var jj = nb[ni];
        if (jj >= 0 && dist[jj] > nextD) { dist[jj] = nextD; queue.push(jj); }
      }
    }
    var visibleCells = [];
    for (var ki = 0; ki < cells.length; ki++) {
      var ck = cells[ki];
      var f = smooth(0, FEATHER, dist[ck.r * cols + ck.c]);
      if (mask) {
        var uY = ck.r / rows, uX = ck.c / cols;
        var tTorso = smooth(face.y + 0.05, mask.torsoY || 0.60, uY);
        var halfW = (mask.headRx || 0.16) + ((mask.torsoRx || 0.28) - (mask.headRx || 0.16)) * tTorso;
        var cxMask = face.x + ((mask.torsoCx !== undefined ? mask.torsoCx : face.x) - face.x) * tTorso;
        var dxM = Math.abs(uX - cxMask) / halfW;
        f *= 1 - smooth(0.66, 1.0, dxM);
        f *= smooth(mask.top || 0.24, (mask.top || 0.24) + 0.08, uY);
        f *= 1 - smooth((mask.bottom || 0.94) - 0.09, mask.bottom || 0.94, uY);
      } else if (!hasStudioBg) {
        var nx = (ck.c / cols - face.x) / 0.42;
        var ny = (ck.r / rows - (face.y + 0.16)) / 0.44;
        var sd = Math.hypot(nx, ny);
        f *= 1 - smooth(0.66, 1.08, sd);
        if (ck.r / rows < 0.17) f *= smooth(0.08, 0.17, ck.r / rows);
      }
      if (f < 0.04) {
        if (grid[ck.r]) grid[ck.r][ck.c] = null;
        continue;
      }
      ck.fade = f;
      if (ck.hair) {
        var loose = f < 0.9;
        var active = hash(ck.strand, 4, 0) > 0.75 || (loose && hash(ck.strand, 5, 0) > 0.4);
        ck.sAmp = active ? (0.6 + hash(ck.strand, 3, 0) * 0.9) * (0.3 + 0.7 * ck.windSide) : 0.08;
      }
      visibleCells.push(ck);
    }
    cells = visibleCells;

    if (hasStudioBg) buildSoftSprite(face, true, mask);
    try { addFlyaways(cfg, face); } catch (errFly) { /* ignore */ }
    applyTheme();
    buildEyes(cfg);
  }

  function buildSoftSprite(face, hasStudioBg, mask) {
    var sw = Math.max(120, Math.round(cols * cellW)), sh = Math.max(120, Math.round(rows * cellH));
    var c = document.createElement('canvas');
    c.width = sw;
    c.height = sh;
    var g = c.getContext('2d');
    if (!g) { softSprite = null; return; }
    g.drawImage(image, 0, 0, sw, sh);
    if (!hasStudioBg) {
      g.globalCompositeOperation = 'destination-in';
      var cx = face.x * sw;
      var cy = mask ? (((mask.top || 0.24) + (mask.bottom || 0.94)) * 0.5) * sh : (face.y + 0.16) * sh;
      var rad = mask ? (mask.torsoRx || 0.31) * sw * 1.35 : Math.max(sw, sh) * 0.48;
      var gr = g.createRadialGradient(cx, cy, rad * 0.35, cx, cy, rad);
      gr.addColorStop(0, 'rgba(0,0,0,1)');
      gr.addColorStop(0.68, 'rgba(0,0,0,0.65)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, sw, sh);
    }
    softSprite = c;
  }

  function addFlyaways(cfg, face) {
    var SUB = 4, w = cols * SUB, h = rows * SUB;
    var hi = document.createElement('canvas');
    hi.width = w; hi.height = h;
    var hctx = hi.getContext('2d', { willReadFrequently: true }) || hi.getContext('2d');
    if (!hctx) return;
    hctx.drawImage(image, 0, 0, w, h);
    var d = hctx.getImageData(0, 0, w, h).data;
    var dark = new Uint8Array(w * h);
    for (var i = 0; i < w * h; i++) {
      var j = i * 4;
      if (d[j + 3] < 128) continue;
      if ((0.299 * d[j] + 0.587 * d[j + 1] + 0.114 * d[j + 2]) / 255 < 0.8) dark[i] = 1;
    }
    for (var r = 0; r < rows; r++) {
      for (var c = 0; c < cols; c++) {
        if (grid[r][c]) continue;
        var touching = false;
        for (var y = r - 1; y <= r + 1 && !touching; y++) {
          for (var x = c - 1; x <= c + 1; x++) {
            if (grid[y] && grid[y][x]) { touching = true; break; }
          }
        }
        if (touching) continue;
        var n = 0, R = 0, G = 0, B = 0;
        for (var sy = r * SUB; sy < (r + 1) * SUB; sy++) {
          for (var sx = c * SUB; sx < (c + 1) * SUB; sx++) {
            var k = sy * w + sx;
            if (dark[k]) { n++; R += d[k * 4]; G += d[k * 4 + 1]; B += d[k * 4 + 2]; }
          }
        }
        var cover = n / (SUB * SUB);
        if (cover < 0.06 || cover > 0.55) continue;
        var m = 0, sumX = 0, sumY = 0, sxx = 0, syy = 0, sxy = 0;
        for (var wy = (r - 1) * SUB; wy < (r + 2) * SUB; wy++) {
          for (var wx = (c - 1) * SUB; wx < (c + 2) * SUB; wx++) {
            if (wx < 0 || wy < 0 || wx >= w || wy >= h || !dark[wy * w + wx]) continue;
            var X = wx * CHAR_ASPECT, Y = wy;
            m++; sumX += X; sumY += Y; sxx += X * X; syy += Y * Y; sxy += X * Y;
          }
        }
        var mx = sumX / (m || 1), my = sumY / (m || 1);
        var cxx = sxx / (m || 1) - mx * mx, cyy = syy / (m || 1) - my * my, cxy = sxy / (m || 1) - mx * my;
        var angle = 0.5 * Math.atan2(2 * cxy, cxx - cyy);
        var diff = cxx - cyy;
        var spread = Math.sqrt(diff * diff + 4 * cxy * cxy) / (cxx + cyy + 1e-6);
        var ch = '~';
        if (spread > 0.35) {
          var a = ((angle % Math.PI) + Math.PI) % Math.PI;
          ch = a < Math.PI / 8 || a > (7 * Math.PI) / 8 ? '-' : a < (3 * Math.PI) / 8 ? '\\' : a < (5 * Math.PI) / 8 ? '|' : '/';
        }
        var strand = Math.floor((c + Math.sin(r * 0.08) * 2.5) / 1.5);
        cells.push({
          c: c, r: r, R: R / n, G: G / n, B: B / n, lum: 0.3, wisp: ch,
          fade: clamp(cover * 2.2, 0.25, 0.85),
          hair: 1, strand: strand, body: r / rows,
          sPhase: hash(strand, 1, 0) * 6.283, sSpeed: 0.6 + hash(strand, 2, 0) * 0.8,
          sAmp: (0.7 + hash(strand, 3, 0) * 0.8) * (0.4 + 0.6 * smooth(face.x - 0.05, face.x + 0.3, c / cols)),
          delay: 0.35 + (REVEAL_SECONDS - 1.2) + hash(c, r, 0) * 0.55, seed: hash(r, c, 7)
        });
      }
    }
  }

  function applyTheme() {
    syncThemeUI();
    for (var i = 0; i < cells.length; i++) {
      var cell = cells[i], lum = cell.lum, R = cell.R, G = cell.G, B = cell.B;
      var n = clamp(((theme === 'dark' ? lum : 1 - lum) - 0.03) / 0.94, 0, 1);
      var ink = Math.pow(n, 0.88) * (0.35 + 0.65 * cell.fade);
      cell.ink = ink;
      cell.ch = cell.wisp || RAMP[clamp(Math.round(ink * (RAMP.length - 1)), 0, RAMP.length - 1)];

      var grey = (R + G + B) / 3, sat = theme === 'dark' ? 1.15 : 1.08;
      var r = clamp(grey + (R - grey) * sat, 0, 255);
      var g = clamp(grey + (G - grey) * sat, 0, 255);
      var b = clamp(grey + (B - grey) * sat, 0, 255);
      var pxLum = Math.max(12, 0.299 * r + 0.587 * g + 0.114 * b);
      var target = theme === 'dark'
        ? 22 + Math.pow(ink, 0.82) * 233
        : Math.max(16, 118 - ink * 102);
      var scale = target / pxLum;
      r = clamp(r * scale, 0, 255) | 0;
      g = clamp(g * scale, 0, 255) | 0;
      b = clamp(b * scale, 0, 255) | 0;
      cell.color = 'rgb(' + r + ',' + g + ',' + b + ')';
    }
    if (!grainPat && ctx2d) {
      var gc = document.createElement('canvas');
      gc.width = gc.height = 160;
      var gg = gc.getContext('2d');
      if (gg) {
        var img = gg.createImageData(160, 160);
        for (var p = 0; p < img.data.length; p += 4) {
          var v = Math.random() * 255;
          img.data[p] = img.data[p + 1] = img.data[p + 2] = v;
          img.data[p + 3] = 255;
        }
        gg.putImageData(img, 0, 0);
        grainPat = ctx2d.createPattern(gc, 'repeat');
      }
    }
  }

  function buildEyes(cfg) {
    eyes = (cfg.eyes || []).map(function (e) {
      var cx = e.x * cols, cy = e.y * rows;
      var rx = Math.max(1.5, (e.w * cols) / 2), ry = Math.max(1.5, (e.h * rows) / 2);
      var list = [];
      for (var r = Math.floor(cy - ry); r <= Math.ceil(cy + ry); r++) {
        for (var c = Math.floor(cx - rx); c <= Math.ceil(cx + rx); c++) {
          var cell = grid[r] && grid[r][c];
          if (!cell) continue;
          var u = (c - cx) / rx, v = (r - cy) / ry;
          if (u * u + v * v <= 1) { cell.eye = { u: u, v: v }; list.push(cell); }
        }
      }
      return { cells: list, cx: cx, cy: cy, rx: rx, ry: ry };
    });
  }

  function drawBackdrop(t, motion, dark) {
    var S = stage, fade = smooth(0, 1.5, t), tm = t * motion;
    ctx2d.font = (bg.h * 0.95).toFixed(1) + 'px ' + FONT;
    ctx2d.textBaseline = 'top';
    ctx2d.fillStyle = dark ? 'rgb(200,200,200)' : 'rgb(90,90,90)';
    for (var r = 0; r < bg.rows; r++) {
      for (var c = 0; c < bg.cols; c++) {
        if (bg.skip && bg.skip[r * bg.cols + c]) continue;
        var n = Math.sin(c * 0.09 + tm * 0.35) + Math.sin(r * 0.15 - tm * 0.25 + c * 0.03) + Math.sin((c + r) * 0.05 + tm * 0.2);
        var v = (n + 3) / 6, u = c / (bg.cols || 1), w = r / (bg.rows || 1);
        var beam = Math.exp(-Math.pow((u - 0.15 - w * 0.55) * 4.2, 2)) * (1 - w * 0.5);
        var level = v * (0.35 + beam * 0.9);
        if (level < 0.34) continue;
        ctx2d.globalAlpha = fade * clamp((level - 0.34) * (dark ? 0.28 : 0.22), 0, 0.16);
        ctx2d.fillText(BG_RAMP[clamp(Math.floor(level * BG_RAMP.length), 1, BG_RAMP.length - 1)], S.x + c * bg.w, S.y + r * bg.h);
      }
    }
    ctx2d.globalAlpha = 1;
    ctx2d.fillStyle = dark ? 'rgba(255,241,214,0.34)' : 'rgba(27,23,32,0.22)';
    for (var di = 0; di < dust.length; di++) {
      var d = dust[di];
      var x = S.x + ((d.x + t * 0.004 * d.s) % 1) * S.w;
      var y = S.y + ((d.y - t * 0.006 * d.s + 1) % 1) * S.h + Math.sin(t * 0.5 + d.p) * 8;
      ctx2d.fillRect(x, y, d.s * 1.8, d.s * 1.8);
    }
  }

  function drawBloom() {
    /* Kept subtle/crisp so mobile ASCII characters never smear horizontally */
  }

  function drawLens(t, dark) {
    var S = stage, cx = S.x + S.w / 2, cy = S.y + S.h / 2;
    var vig = ctx2d.createRadialGradient(cx, cy, S.h * 0.42, cx, cy, Math.max(S.w, S.h) * 0.68);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, dark ? 'rgba(11,13,27,0.62)' : 'rgba(0,0,0,0.22)');
    ctx2d.fillStyle = vig;
    ctx2d.fillRect(S.x, S.y, S.w, S.h);

    if (grainPat && !BDAY.env.touch && (!BDAY.perf || BDAY.perf.tier !== 'low')) {
      ctx2d.save();
      ctx2d.globalAlpha = dark ? 0.045 : 0.055;
      ctx2d.globalCompositeOperation = 'overlay';
      ctx2d.translate(Math.random() * 160, Math.random() * 160);
      ctx2d.fillStyle = grainPat;
      ctx2d.fillRect(S.x - 160, S.y - 160, S.w + 160, S.h + 160);
      ctx2d.restore();
    }

    var fadeIn = 1 - smooth(0, 1.1, t);
    if (fadeIn > 0) {
      ctx2d.fillStyle = 'rgba(11,13,27,' + fadeIn.toFixed(3) + ')';
      ctx2d.fillRect(S.x, S.y, S.w, S.h);
    }
  }

  function showControls() {
    if (revealedDone || !C || !C.isCurrent()) return;
    revealedDone = true;
    C.phase('alive');
    if (BDAY.ui.text(noteEl, 'ascii.prompt', null, { say: true })) BDAY.ui.show(noteEl);
    BDAY.ui.show(replayBtn);
    BDAY.ui.show(modeBtn);
    BDAY.ui.show(nextBtn, { focus: true });
  }

  function renderFrame(dt) {
    if (!C || !C.isCurrent() || !ctx2d) return false;
    var rd = !!C.reduced;
    var W = Math.max(1, window.innerWidth || 390), H = Math.max(1, window.innerHeight || 844);
    var dark = theme === 'dark';

    ctx2d.fillStyle = dark ? '#0B0D1B' : '#f2f2f2';
    ctx2d.fillRect(0, 0, W, H);
    if (!image || !image.complete || !image.naturalWidth) {
      drawBackdrop(0.8, rd ? 0.12 : 1, dark);
      return true;
    }

    tSec += Math.min(dt || 16.7, 60) / 1000;
    var t = rd ? Math.max(tSec, REVEAL_SECONDS + 2) : tSec;
    var motion = rd ? 0.12 : 1;
    var S = stage;

    if (!cells.length) {
      if (softSprite) {
        ctx2d.save();
        ctx2d.globalAlpha = 0.85;
        ctx2d.drawImage(softSprite, offsetX, offsetY, cols * cellW, rows * cellH);
        ctx2d.restore();
      }
      drawBackdrop(t, motion, dark);
      drawLens(t, dark);
      if (!revealedDone && t >= REVEAL_SECONDS * 0.5) showControls();
      return true;
    }

    mouse.sx += (mouse.x - mouse.sx) * 0.14;
    mouse.sy += (mouse.y - mouse.sy) * 0.14;
    mouse.presence += ((mouse.active ? 1 : 0) - mouse.presence) * 0.06;

    drawBackdrop(t, motion, dark);

    var cfg = settings(), face = cfg.face || { x: 0.5, y: 0.38 };
    var eyeY = eyes.length ? eyes[0].cy / (rows || 1) : face.y;
    var intro = easeOut(t / (REVEAL_SECONDS + 1.6));
    var fx = offsetX + face.x * cols * cellW;
    var fy = offsetY + (eyeY + (face.y - eyeY) * intro) * rows * cellH;
    var zoom = (1 + (1 - intro) * 0.42 * motion) *
      (1 + motion * 0.035 * smooth(REVEAL_SECONDS, REVEAL_SECONDS + 5, t) * (0.5 - 0.5 * Math.cos(t * 0.14)));
    var driftX = Math.sin(t * 0.21) * 5 * motion, driftY = Math.cos(t * 0.17) * 3.5 * motion;
    var breathe = Math.sin(t * 1.25) * motion;

    ctx2d.save();
    ctx2d.translate(fx + driftX, fy + driftY);
    ctx2d.scale(zoom, zoom);
    ctx2d.translate(-fx, -fy);

    if (softSprite) {
      var underAlpha = smooth(REVEAL_SECONDS * 0.45, REVEAL_SECONDS + 0.5, t) * (dark ? 0.08 : 0.06);
      if (underAlpha > 0.005) {
        ctx2d.save();
        ctx2d.globalAlpha = underAlpha;
        ctx2d.drawImage(softSprite, offsetX, offsetY, cols * cellW, rows * cellH);
        ctx2d.restore();
      }
    }

    var toWorld = function (sx, sy) { return [(sx - fx - driftX) / zoom + fx, (sy - fy - driftY) / zoom + fy]; };
    var wm = toWorld(mouse.sx, mouse.sy), mx = wm[0], my = wm[1];
    var R = mouseRadius / zoom, pres = mouse.presence;

    if (pres > 0.01) {
      var spot = ctx2d.createRadialGradient(mx, my, 0, mx, my, R * 1.3);
      spot.addColorStop(0, dark ? 'rgba(255,241,214,' + (0.14 * pres).toFixed(3) + ')' : 'rgba(255,255,255,' + (0.48 * pres).toFixed(3) + ')');
      spot.addColorStop(1, 'rgba(0,0,0,0)');
      ctx2d.fillStyle = spot;
      ctx2d.fillRect(mx - R * 1.3, my - R * 1.3, R * 2.6, R * 2.6);
    }

    var eyeMidX = offsetX + (eyes.length ? eyes.reduce(function (s, e) { return s + e.cx; }, 0) / eyes.length : 0) * cellW;
    var eyeMidY = offsetY + (eyes.length ? eyes[0].cy : 0) * cellH;
    var wanderX = Math.sin(t * 0.4) * 0.4, wanderY = Math.sin(t * 0.3) * 0.2;
    var targetX = wanderX + (clamp((mx - eyeMidX) / 300, -1, 1) - wanderX) * pres;
    var targetY = wanderY + (clamp((my - eyeMidY) / 300, -1, 1) - wanderY) * pres;
    gaze.x += (targetX - gaze.x) * 0.08;
    gaze.y += (targetY - gaze.y) * 0.08;

    var wind = cfg.wind || { x: 1, y: 0 };
    var chestX = offsetX + cols * cellW * 0.5;

    for (var ri = ripples.length - 1; ri >= 0; ri--) if (t - ripples[ri].t > 2.5) ripples.splice(ri, 1);
    var rippleWorld = ripples.map(function (rp) {
      var wp = toWorld(rp.x, rp.y);
      return { x: wp[0], y: wp[1], age: t - rp.t };
    });

    var dprNow = Math.min(window.devicePixelRatio || 1, BDAY.perf ? BDAY.perf.dprCap() : 2);
    ctx2d.font = (dprNow >= 1.5 ? '500 ' : '400 ') + (cellH * 1.15).toFixed(2) + 'px ' + FONT;
    ctx2d.textBaseline = 'top';
    var lastStyle = '', glowing = [];
    var minX = -cellW * 3, maxX = W + cellW * 3, minY = -cellH * 3, maxY = H + cellH * 3;

    for (var ci = 0; ci < cells.length; ci++) {
      var cell = cells[ci];
      var p = (t - cell.delay) / 0.7;
      if (p <= 0) continue;
      var ch = cell.ch, color = cell.color, alpha = cell.fade;
      if (p < 1) {
        alpha *= p;
        ch = SCRAMBLE[(Math.floor(t * 30 + cell.seed * 100)) % SCRAMBLE.length];
      }

      var x = offsetX + cell.c * cellW;
      var y = offsetY + cell.r * cellH;
      if (x < minX || x > maxX || y < minY || y > maxY) continue;
      var glow = 0;

      var lower = smooth(0.45, 1, cell.body);
      y -= breathe * 2.8 * lower;
      x += (x - chestX) * 0.006 * breathe * lower + Math.sin(t * 0.55) * 1.4 * lower * motion;

      if (cell.hair) {
        var wv = cell.hair * motion * cell.sAmp;
        var sp = cell.sSpeed, ph = cell.sPhase;
        var gust = Math.pow(0.5 + 0.5 * Math.sin(t * sp + ph - cell.r * 0.09), 2);
        var flutter = Math.sin(t * sp * 3.1 + cell.r * 0.35 + ph * 2) * 0.25;
        x += (wind.x * gust * 2.2 + flutter) * wv * cellW;
        y += (wind.y * gust * 2.2) * wv * cellH * 0.6;
      }

      if (cell.finger !== undefined && p >= 1) {
        if (cell.crease) { ch = ':'; alpha *= 0.5; }
        else {
          if (cell.core) ch = '@';
          var wave = (t * 0.7 - cell.finger * 0.18) % 2.5;
          var glint = 1 - Math.abs(wave * 1.6 - cell.along) * 4;
          glow = Math.max(glow, cell.core ? 0.25 : 0.1, glint > 0 ? glint * 0.9 : 0);
        }
      }

      if (cell.eye && p >= 1) {
        var grRow = grid[cell.r - Math.round(gaze.y)];
        var src = grRow && grRow[cell.c - Math.round(gaze.x * 2)];
        if (src && src.eye && Math.abs(cell.eye.u) < 0.85) { ch = src.ch; color = src.color; }
      }

      if (pres > 0.01) {
        var dx = x - mx, dy = y - my, d2 = dx * dx + dy * dy;
        if (d2 < R * R) {
          var d = Math.sqrt(d2) || 1;
          var ff = Math.pow(1 - d2 / (R * R), 2) * pres;
          var wv2 = Math.sin(d * 0.09 - t * 6);
          var push = wv2 * ff * 4.2 * motion;
          x += (dx / d) * push;
          y += (dy / d) * push;
          glow = Math.max(glow, Math.max(0, wv2) * ff * 0.6);
        }
      }

      for (var rpI = 0; rpI < rippleWorld.length; rpI++) {
        var rp = rippleWorld[rpI], radius = rp.age * 400;
        var rdx = x - rp.x, rdy = y - rp.y, rdDist = Math.hypot(rdx, rdy);
        var band = 1 - Math.abs(rdDist - radius) / 48;
        if (band > 0) {
          var kk = band * band * (1 - rp.age / 2.5);
          x += (rdx / (rdDist || 1)) * kk * 9;
          y += (rdy / (rdDist || 1)) * kk * 9;
          glow = Math.max(glow, kk);
        }
      }

      if (p >= 1 && hash(cell.c, cell.r, Math.floor(t * 4)) > 0.996) glow = Math.max(glow, 0.6);

      if (ch === ' ') continue;
      var qAlpha = Math.round(alpha * 20) / 20;
      if (qAlpha <= 0) continue;
      var styleKey = color + qAlpha;
      if (styleKey !== lastStyle) {
        ctx2d.fillStyle = color;
        ctx2d.globalAlpha = qAlpha;
        lastStyle = styleKey;
      }
      ctx2d.fillText(ch, x, y);
      if (glow > 0.03) glowing.push(ch, x, y, glow * cell.fade);
    }

    ctx2d.fillStyle = dark ? '#ffffff' : '#000000';
    for (var gi = 0; gi < glowing.length; gi += 4) {
      ctx2d.globalAlpha = Math.min(1, glowing[gi + 3] * 0.8);
      ctx2d.fillText(glowing[gi], glowing[gi + 1], glowing[gi + 2]);
    }
    ctx2d.globalAlpha = 1;

    if (debug) {
      ctx2d.globalAlpha = 0.42;
      ctx2d.drawImage(image, offsetX, offsetY, cols * cellW, rows * cellH);
      ctx2d.globalAlpha = 1;
      ctx2d.strokeStyle = 'lime';
      ctx2d.lineWidth = 1.2;
      ctx2d.beginPath();
      ctx2d.ellipse(offsetX + face.x * cols * cellW, offsetY + face.y * rows * cellH,
        face.w * cols * cellW, face.h * rows * cellH, 0, 0, 6.29);
      for (var ei = 0; ei < eyes.length; ei++) {
        var ee = eyes[ei];
        ctx2d.moveTo(offsetX + (ee.cx + ee.rx) * cellW, offsetY + ee.cy * cellH);
        ctx2d.ellipse(offsetX + ee.cx * cellW, offsetY + ee.cy * cellH, ee.rx * cellW, ee.ry * cellH, 0, 0, 6.29);
      }
      ctx2d.stroke();
    }

    ctx2d.restore();

    if (dark) drawBloom(W, H);
    drawLens(t, dark);

    if (!revealedDone && t >= REVEAL_SECONDS) showControls();
    return true;
  }

  function loadPortrait(src) {
    if (!src) return;
    if (image && loadingSrc === src && image.complete && image.naturalWidth) {
      build();
      return;
    }
    loadingSrc = src;
    var img = new Image();
    img.onload = function () {
      if (loadingSrc !== src) return;
      image = img;
      if (!revealedDone) tSec = 0;
      try { build(); } catch (err) { U().fault('scene:ascii', err); showControls(); }
    };
    img.onerror = function () {
      showControls();
    };
    img.src = src;
  }

  function replayReveal() {
    tSec = 0;
    ripples = [];
    BDAY.sfx.play('flip', { gain: 0.35 });
  }

  function saveFrame() {
    if (!canvas) return;
    try {
      var a = document.createElement('a');
      a.download = 'bipasha-ascii-portrait.png';
      a.href = canvas.toDataURL('image/png');
      a.click();
    } catch (e) { /* ignore */ }
  }

  function setPointer(x, y) {
    if (!mouse.active && mouse.presence < 0.05) { mouse.sx = x; mouse.sy = y; }
    mouse.x = x;
    mouse.y = y;
    mouse.active = true;
  }

  function mount(root, ctx) {
    var el = U().el, ui = BDAY.ui;
    C = ctx;
    rootEl = root;
    initDust();

    canvas = el('canvas', {
      class: 'ascii-canvas',
      'aria-label': BDAY.t('ascii.canvasAria') || 'Animated ASCII portrait'
    });
    ctx2d = canvas.getContext('2d');
    root.appendChild(canvas);

    noteEl = el('p', { class: 'direction', hidden: true });
    nextBtn = ui.tape('ascii.toLantern', 'open-lantern');
    replayBtn = ui.ghost('ascii.replay', 'replay-ascii');
    modeBtn = ui.ghost('ascii.paperMode', 'toggle-ascii-theme');

    var acts = el('div', { class: 'ascii-acts' },
      nextBtn,
      el('div', { class: 'ascii-tools' }, replayBtn, modeBtn)
    );
    [noteEl, acts].forEach(function (n) { ctx.dock.appendChild(n); });

    ctx.action('open-lantern', function () { ctx.next(); });
    ctx.action('bring-cake', function () { ctx.next(); });
    ctx.action('replay-ascii', replayReveal);
    ctx.action('toggle-ascii-theme', function () {
      theme = theme === 'dark' ? 'paper' : 'dark';
      applyTheme();
      BDAY.sfx.play('click', { gain: 0.35 });
    });

    ctx.listen(canvas, 'pointermove', function (e) {
      if (!ctx.isCurrent()) return;
      setPointer(e.clientX, e.clientY);
    });
    ctx.listen(canvas, 'pointerdown', function (e) {
      if (!ctx.isCurrent()) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      setPointer(e.clientX, e.clientY);
      ripples.push({ x: e.clientX, y: e.clientY, t: tSec });
      BDAY.sfx.play('click', { gain: 0.22 });
    });
    ctx.listen(canvas, 'pointerup', function (e) {
      if (e.pointerType === 'touch') mouse.active = false;
    });
    ctx.listen(canvas, 'pointercancel', function () { mouse.active = false; });
    ctx.listen(document, 'pointerleave', function () { mouse.active = false; });
    ctx.listen(window, 'blur', function () { mouse.active = false; });
    ctx.listen(window, 'keydown', function (e) {
      if (!ctx.isCurrent() || e.altKey || e.ctrlKey || e.metaKey) return;
      var k = String(e.key || '').toLowerCase();
      if (k === 'r') replayReveal();
      else if (k === 't') { theme = theme === 'dark' ? 'paper' : 'dark'; applyTheme(); }
      else if (k === 'd') debug = !debug;
      else if (k === 's') saveFrame();
    });
  }

  function enter(ctx) {
    var f = ctx.forward();
    if (f && nextBtn) {
      nextBtn.setAttribute('data-action', f.action);
      BDAY.ui.label(nextBtn, f.label);
    }
    theme = 'dark';
    debug = false;
    tSec = 0;
    revealedDone = false;
    ripples = [];
    mouse.active = false;
    mouse.presence = 0;
    syncThemeUI();

    [noteEl, nextBtn, replayBtn, modeBtn].forEach(function (n) { if (n) n.setAttribute('hidden', ''); });
    BDAY.room.cue('black', { ms: ctx.reduced ? 180 : 600 });
    BDAY.ui.chrome.mode('on');
    ctx.phase('revealing');

    var cfg = settings();
    loadPortrait(cfg.src);

    if (offFrame) { offFrame(); offFrame = null; }
    offFrame = ctx.frame(renderFrame);
    ctx.at(4200, showControls);

    if (ctx.reduced) showControls();
  }

  function resize() {
    if (C && C.isCurrent()) build();
  }

  function exit() {
    if (offFrame) { offFrame(); offFrame = null; }
    mouse.active = false;
    document.body.classList.remove('ascii-paper');
  }

  function reset() {
    if (offFrame) { offFrame(); offFrame = null; }
    theme = 'dark';
    debug = false;
    tSec = 0;
    revealedDone = false;
    ripples = [];
    mouse.active = false;
    mouse.presence = 0;
    document.body.classList.remove('ascii-paper');
    [noteEl, nextBtn, replayBtn, modeBtn].forEach(function (n) { if (n) n.setAttribute('hidden', ''); });
  }

  BDAY.scene('ascii', {
    phases: ['revealing', 'alive'],
    entry: { action: 'open-ascii', label: 'projector.toAscii', via: 'dip' },
    available: function () { return !!(BDAY.cfg && BDAY.cfg.asciiPortrait && BDAY.cfg.asciiPortrait.src); },
    mount: mount,
    enter: enter,
    resize: resize,
    exit: exit,
    reset: reset
  });
})(window.BDAY = window.BDAY || {});
