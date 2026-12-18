/* js/scenes/lily.js · scene 8 `lily`: 1:1 port of errorythm_lily_neon_purple.py
   3D parametric Oriental lily bouquet (3 stems, 5 pedicels, 15 leaves, 3 blooms,
   2 buds, papillae, wireframes, bokeh particles, bloom, neon-purple grade & HUD). */
(function (BDAY) {
  'use strict';

  var BASE_W = 1080;
  var BASE_H = 1920;
  var DURATION = 13.0;
  var FOV_SCALE = 1660.0;

  var C = null, stageEl = null, glCanvas = null, hudCanvas = null, gl = null, hudCtx = null;
  var nextBtn = null, replayBtn = null, offFrame = null;
  var tSec = 0, settled = false, built = false;

  /* GL resources */
  var meshProg = null, wireProg = null, papProg = null, ptProg = null;
  var bgProg = null, blurProg = null, compProg = null;
  var quadVbo = null, ptVbo = null;
  var fbScene = null, texScene = null, depthRb = null;
  var fbBlur1 = null, texBlur1 = null, fbBlur2 = null, texBlur2 = null;
  var fbW = 0, fbH = 0, blurW = 0, blurH = 0;

  var elements = [];
  var ambientPts = null;
  var viewInfo = { w: 412, h: 860, scale: 0.38148, ox: 0, oy: 0, dpr: 1 };

  function U() { return BDAY.util; }
  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function smoothstep(e0, e1, x) {
    var t = clamp((x - e0) / Math.max(1e-8, e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  }
  function smootherstep(e0, e1, x) {
    var t = clamp((x - e0) / Math.max(1e-8, e1 - e0), 0, 1);
    return t * t * t * (t * (t * 6 - 15) + 10);
  }

  /* Deterministic PRNG matching seeded sequence cleanly */
  function makeRng(seed) {
    var s = (seed >>> 0) || 1;
    return function () {
      s = (s + 0x6D2B79F5) | 0;
      var t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* 3D vector & matrix helpers (row-major 3x3 matches numpy arrays) */
  function v3norm(x, y, z) {
    var l = Math.hypot(x, y, z);
    return l > 1e-8 ? [x / l, y / l, z / l] : [0, 0, 0];
  }
  function v3cross(a, b) {
    return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  }
  function v3dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }

  function mulMat3(A, B) {
    var M = new Float32Array(9);
    for (var r = 0; r < 3; r++) {
      for (var c = 0; c < 3; c++) {
        M[r * 3 + c] = A[r * 3] * B[c] + A[r * 3 + 1] * B[3 + c] + A[r * 3 + 2] * B[6 + c];
      }
    }
    return M;
  }
  function rotX(a) {
    var c = Math.cos(a), s = Math.sin(a);
    return new Float32Array([1, 0, 0, 0, c, -s, 0, s, c]);
  }
  function rotY(a) {
    var c = Math.cos(a), s = Math.sin(a);
    return new Float32Array([c, 0, s, 0, 1, 0, -s, 0, c]);
  }
  function buildBasisFromDir(dir) {
    var y = v3norm(dir[0], dir[1], dir[2]);
    var up = Math.abs(y[1]) > 0.95 ? [0, 0, 1] : [0, 1, 0];
    var x = v3cross(up, y);
    x = v3norm(x[0], x[1], x[2]);
    var z = v3cross(x, y);
    z = v3norm(z[0], z[1], z[2]);
    /* Columns [x, y, z] so P_world = center + P_flower @ basis.T */
    return new Float32Array([x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]]);
  }
  function applyBasis(p, basis, center) {
    /* P_flower @ basis.T where basis columns are local axes */
    return [
      center[0] + p[0] * basis[0] + p[1] * basis[1] + p[2] * basis[2],
      center[1] + p[0] * basis[3] + p[1] * basis[4] + p[2] * basis[5],
      center[2] + p[0] * basis[6] + p[1] * basis[7] + p[2] * basis[8]
    ];
  }
  function applyRotY(p, ang, origin) {
    var c = Math.cos(ang), s = Math.sin(ang);
    return [
      origin[0] + p[0] * c + p[2] * s,
      origin[1] + p[1],
      origin[2] - p[0] * s + p[2] * c
    ];
  }

  function evalCubicBezier(p0, p1, p2, p3, u) {
    var om = 1 - u, om2 = om * om, u2 = u * u;
    var pos = [
      om2 * om * p0[0] + 3 * om2 * u * p1[0] + 3 * om * u2 * p2[0] + u2 * u * p3[0],
      om2 * om * p0[1] + 3 * om2 * u * p1[1] + 3 * om * u2 * p2[1] + u2 * u * p3[1],
      om2 * om * p0[2] + 3 * om2 * u * p1[2] + 3 * om * u2 * p2[2] + u2 * u * p3[2]
    ];
    var tan = [
      3 * om2 * (p1[0] - p0[0]) + 6 * om * u * (p2[0] - p1[0]) + 3 * u2 * (p3[0] - p2[0]),
      3 * om2 * (p1[1] - p0[1]) + 6 * om * u * (p2[1] - p1[1]) + 3 * u2 * (p3[1] - p2[1]),
      3 * om2 * (p1[2] - p0[2]) + 6 * om * u * (p2[2] - p1[2]) + 3 * u2 * (p3[2] - p2[2])
    ];
    return { pos: pos, tan: tan };
  }

  function computeBishopFrame(T) {
    var Nu = T.length, N1 = new Array(Nu), N2 = new Array(Nu);
    var t0 = T[0];
    var ref = Math.abs(t0[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1];
    var n1 = v3cross(t0, ref); n1 = v3norm(n1[0], n1[1], n1[2]);
    var n2 = v3cross(t0, n1);
    N1[0] = n1; N2[0] = n2;
    for (var i = 1; i < Nu; i++) {
      var ti = T[i], d = v3dot(n1, ti);
      var px = n1[0] - d * ti[0], py = n1[1] - d * ti[1], pz = n1[2] - d * ti[2];
      var len = Math.hypot(px, py, pz);
      if (len < 1e-6) {
        var cr = v3cross(ti, n2);
        n1 = v3norm(cr[0], cr[1], cr[2]);
      } else {
        n1 = [px / len, py / len, pz / len];
      }
      n2 = v3cross(ti, n1);
      N1[i] = n1; N2[i] = n2;
    }
    return { N1: N1, N2: N2 };
  }

  /* Smooth vertex normals across parametric grid P(Nu, Nv, 3) */
  function computeGridNormals(P, Nu, Nv) {
    var N = new Float32Array(Nu * Nv * 3);
    for (var i = 0; i < Nu; i++) {
      var i0 = Math.max(0, i - 1), i1 = Math.min(Nu - 1, i + 1);
      for (var j = 0; j < Nv; j++) {
        var j0 = Math.max(0, j - 1), j1 = Math.min(Nv - 1, j + 1);
        var idxU0 = (i0 * Nv + j) * 3, idxU1 = (i1 * Nv + j) * 3;
        var idxV0 = (i * Nv + j0) * 3, idxV1 = (i * Nv + j1) * 3;
        var du = [P[idxU1] - P[idxU0], P[idxU1 + 1] - P[idxU0 + 1], P[idxU1 + 2] - P[idxU0 + 2]];
        var dv = [P[idxV1] - P[idxV0], P[idxV1 + 1] - P[idxV0 + 1], P[idxV1 + 2] - P[idxV0 + 2]];
        var n = v3cross(dv, du);
        n = v3norm(n[0], n[1], n[2]);
        var k = (i * Nv + j) * 3;
        N[k] = n[0]; N[k + 1] = n[1]; N[k + 2] = n[2];
      }
    }
    return N;
  }

  function makeElementData(opts) {
    var Nu = opts.Nu, Nv = opts.Nv, P = opts.P, PClosed = opts.PClosed || P;
    var C = opts.C, uArr = opts.uArr, vArr = opts.vArr;
    var NFull = computeGridNormals(P, Nu, Nv);
    var NClosed = opts.PClosed ? computeGridNormals(PClosed, Nu, Nv) : NFull;

    /* Vertex stride = 16 floats: posF(3), posC(3), normF(3), normC(3), col(3), effU(1) */
    var verts = new Float32Array(Nu * Nv * 16);
    for (var i = 0; i < Nu; i++) {
      for (var j = 0; j < Nv; j++) {
        var idx3 = (i * Nv + j) * 3;
        var dst = (i * Nv + j) * 16;
        verts[dst]     = P[idx3];      verts[dst + 1]  = P[idx3 + 1];      verts[dst + 2]  = P[idx3 + 2];
        verts[dst + 3] = PClosed[idx3]; verts[dst + 4] = PClosed[idx3 + 1]; verts[dst + 5]  = PClosed[idx3 + 2];
        verts[dst + 6] = NFull[idx3];  verts[dst + 7]  = NFull[idx3 + 1];  verts[dst + 8]  = NFull[idx3 + 2];
        verts[dst + 9] = NClosed[idx3]; verts[dst + 10] = NClosed[idx3 + 1]; verts[dst + 11] = NClosed[idx3 + 2];
        verts[dst + 12] = clamp(C[idx3], 0, 1);
        verts[dst + 13] = clamp(C[idx3 + 1], 0, 1);
        verts[dst + 14] = clamp(C[idx3 + 2], 0, 1);
        verts[dst + 15] = 0.85 * uArr[i] + 0.15 * Math.abs(vArr[j]);
      }
    }

    var triCount = (Nu - 1) * (Nv - 1) * 2;
    var indices = new Uint16Array(triCount * 3);
    var p = 0;
    for (var ri = 0; ri < Nu - 1; ri++) {
      for (var ci = 0; ci < Nv - 1; ci++) {
        var a = ri * Nv + ci;
        var b = (ri + 1) * Nv + ci;
        var c = (ri + 1) * Nv + (ci + 1);
        var d = ri * Nv + (ci + 1);
        indices[p++] = a; indices[p++] = b; indices[p++] = c;
        indices[p++] = a; indices[p++] = c; indices[p++] = d;
      }
    }

    /* Wireframe isolines: v lines + u lines; vertex stride = 7 floats: posF(3), posC(3), u(1) */
    var vList = [];
    for (var vj = 0; vj < Nv; vj += opts.wireStrideV) vList.push(vj);
    if (vList[vList.length - 1] !== Nv - 1) vList.push(Nv - 1);
    var uList = [];
    for (var ui = 0; ui < Nu; ui += opts.wireStrideU) uList.push(ui);

    var segCount = vList.length * (Nu - 1) + uList.length * (Nv - 1);
    var wireVerts = new Float32Array(segCount * 2 * 7);
    var wptr = 0;
    function pushWirePt(ii, jj) {
      var k = (ii * Nv + jj) * 3;
      wireVerts[wptr++] = P[k];       wireVerts[wptr++] = P[k + 1];       wireVerts[wptr++] = P[k + 2];
      wireVerts[wptr++] = PClosed[k]; wireVerts[wptr++] = PClosed[k + 1]; wireVerts[wptr++] = PClosed[k + 2];
      wireVerts[wptr++] = uArr[ii];
    }
    for (var vi = 0; vi < vList.length; vi++) {
      var jcol = vList[vi];
      for (var ii = 0; ii < Nu - 1; ii++) { pushWirePt(ii, jcol); pushWirePt(ii + 1, jcol); }
    }
    for (var uii = 0; uii < uList.length; uii++) {
      var irow = uList[uii];
      for (var jj = 0; jj < Nv - 1; jj++) { pushWirePt(irow, jj); pushWirePt(irow, jj + 1); }
    }

    /* Sparse sample points for wavefront particles during construction */
    var wfSamples = [];
    var stepS = Math.max(1, Math.floor((Nu * Nv) / 64));
    for (var sIdx = 0; sIdx < Nu * Nv; sIdx += stepS) {
      var si = (sIdx / Nv) | 0, sj = sIdx % Nv;
      wfSamples.push({
        idx3: sIdx * 3,
        effU: 0.85 * uArr[si] + 0.15 * Math.abs(vArr[sj]),
        u: uArr[si]
      });
    }

    return {
      kind: opts.kind,
      Nu: Nu, Nv: Nv,
      P: P, PClosed: PClosed, NFull: NFull, NClosed: NClosed,
      verts: verts, indices: indices, wireVerts: wireVerts,
      wfSamples: wfSamples,
      papVerts: opts.papVerts || null,
      papCount: opts.papCount || 0,
      wireT0: opts.wireT0, wireT1: opts.wireT1,
      surfT0: opts.surfT0, surfT1: opts.surfT1,
      sss: opts.sss, spec: opts.spec, shiny: opts.shiny,
      wireColor: opts.wireColor,
      isPetal: !!opts.isPetal,
      vbo: null, ibo: null, wbo: null, pbo: null
    };
  }

  function generateStemTube(p0, p1, p2, p3, rBase, rTip, Nu, Nv, colBase, colTip, wt0, wt1, st0, st1) {
    var uArr = new Float32Array(Nu), vArr = new Float32Array(Nv);
    for (var i = 0; i < Nu; i++) uArr[i] = i / (Nu - 1);
    for (var j = 0; j < Nv; j++) vArr[j] = -1 + (2 * j) / (Nv - 1);

    var pos = new Array(Nu), T = new Array(Nu);
    for (i = 0; i < Nu; i++) {
      var ev = evalCubicBezier(p0, p1, p2, p3, uArr[i]);
      pos[i] = ev.pos;
      T[i] = v3norm(ev.tan[0], ev.tan[1], ev.tan[2]);
    }
    var fr = computeBishopFrame(T);
    var P = new Float32Array(Nu * Nv * 3);
    var C = new Float32Array(Nu * Nv * 3);
    for (i = 0; i < Nu; i++) {
      var u = uArr[i], n1 = fr.N1[i], n2 = fr.N2[i];
      var r = rBase * (1 - u) + rTip * u;
      if (u > 0.90) r *= 1 + 0.25 * smoothstep(0.90, 1.0, u);
      var br = (1 - u) * colBase[0] + u * colTip[0];
      var bg = (1 - u) * colBase[1] + u * colTip[1];
      var bb = (1 - u) * colBase[2] + u * colTip[2];
      for (j = 0; j < Nv; j++) {
        var th = (vArr[j] + 1) * Math.PI;
        var rad = r * (1 + 0.025 * Math.cos(6 * th));
        var ct = Math.cos(th), st = Math.sin(th);
        var k = (i * Nv + j) * 3;
        P[k]     = pos[i][0] + rad * (ct * n1[0] + st * n2[0]);
        P[k + 1] = pos[i][1] + rad * (ct * n1[1] + st * n2[1]);
        P[k + 2] = pos[i][2] + rad * (ct * n1[2] + st * n2[2]);
        var str = 0.95 + 0.05 * Math.cos(6 * th);
        C[k] = br * str; C[k + 1] = bg * str; C[k + 2] = bb * str;
      }
    }
    var el = makeElementData({
      kind: 'stem', Nu: Nu, Nv: Nv, P: P, C: C, uArr: uArr, vArr: vArr,
      wireT0: wt0, wireT1: wt1, surfT0: st0, surfT1: st1,
      sss: 0.22, spec: 0.25, shiny: 18.0,
      wireColor: [0.38, 0.88, 0.50], wireStrideU: 6, wireStrideV: 4
    });
    return { el: el, pos: pos, tan: T };
  }

  function generateLanceolateLeaf(origin, azimuth, length, width, archDrop, twist, wt0, wt1, st0, st1) {
    var Nu = 36, Nv = 17;
    var uArr = new Float32Array(Nu), vArr = new Float32Array(Nv);
    for (var i = 0; i < Nu; i++) uArr[i] = i / (Nu - 1);
    for (var j = 0; j < Nv; j++) vArr[j] = -1 + (2 * j) / (Nv - 1);

    var P = new Float32Array(Nu * Nv * 3), C = new Float32Array(Nu * Nv * 3);
    var cDark = [0.08, 0.27, 0.12], cMid = [0.16, 0.45, 0.19], cVein = [0.36, 0.65, 0.30], cTip = [0.24, 0.50, 0.18];

    for (i = 0; i < Nu; i++) {
      var u = uArr[i];
      var wProf = width * Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(u, 0.66))), 0.92) * (1 - 0.12 * u) +
        0.10 * width * Math.pow(1 - u, 3);
      var reach = length * (0.90 * u + 0.10 * Math.sin(0.5 * Math.PI * u));
      var elev = length * (0.46 * u - archDrop * Math.pow(u, 2.1));
      var twAng = twist * Math.pow(u, 1.35), ct = Math.cos(twAng), st = Math.sin(twAng);
      var tipMix = 0.32 * u * u;
      for (j = 0; j < Nv; j++) {
        var v = vArr[j], av = Math.abs(v);
        var fold = 0.055 * width * Math.pow(av, 1.35) * (1 - 0.45 * u) - 0.025 * width * Math.pow(v, 4);
        var xLoc = wProf * v * ct - fold * st;
        var zLoc = elev + wProf * v * st + fold * ct;
        var pw = applyRotY([xLoc, zLoc, reach], azimuth, origin);
        var k = (i * Nv + j) * 3;
        P[k] = pw[0]; P[k + 1] = pw[1]; P[k + 2] = pw[2];

        var edgeGrad = Math.pow(av, 1.4);
        var midrib = Math.exp(-Math.pow(v / 0.10, 2));
        var pVein = Math.pow(0.5 + 0.5 * Math.cos(v * 8 * Math.PI), 4);
        for (var ch = 0; ch < 3; ch++) {
          var c = (1 - edgeGrad) * cMid[ch] + edgeGrad * cDark[ch];
          c = c * (1 - tipMix) + cTip[ch] * tipMix;
          c = c * (1 - 0.48 * midrib) + cVein[ch] * (0.48 * midrib);
          C[k + ch] = c + 0.06 * pVein * cVein[ch];
        }
      }
    }
    return makeElementData({
      kind: 'leaf', Nu: Nu, Nv: Nv, P: P, C: C, uArr: uArr, vArr: vArr,
      wireT0: wt0, wireT1: wt1, surfT0: st0, surfT1: st1,
      sss: 0.30, spec: 0.35, shiny: 24.0,
      wireColor: [0.45, 0.92, 0.54], wireStrideU: 7, wireStrideV: 4
    });
  }

  function generateLilyTepal(center, basis, azimuth, isInner, scale, openness, variant, wt0, wt1, st0, st1, seed) {
    var rng = makeRng(seed);
    var Nu = 84, Nv = 41;
    var uArr = new Float32Array(Nu), vArr = new Float32Array(Nv);
    for (var i = 0; i < Nu; i++) uArr[i] = i / (Nu - 1);
    for (var j = 0; j < Nv; j++) vArr[j] = -1 + (2 * j) / (Nv - 1);

    var wMax = (isInner ? 0.46 : 0.39) * scale;
    var length = (isInner ? 1.26 : 1.24) * scale;
    var wProfile = new Float32Array(Nu);
    for (i = 0; i < Nu; i++) {
      var u = uArr[i];
      var env = Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(u, 0.58))), 0.72);
      var tipRound = 1 - 0.12 * u * u * u;
      wProfile[i] = wMax * env * tipRound + 0.055 * scale * Math.pow(1 - u, 2.6);
    }

    function buildSurface(openFactor) {
      var thetaBase = isInner ? 0.18 : 0.30;
      var thetaFlare = (isInner ? 0.74 : 0.88) * openFactor + 0.14;
      var thetaRec = (isInner ? 1.55 : 1.72) * Math.pow(openFactor, 1.18);
      var angles = new Float32Array(Nu);
      for (var ii = 0; ii < Nu; ii++) {
        var u = uArr[ii];
        angles[ii] = thetaBase +
          thetaFlare * smoothstep(0.04, 0.58, u) +
          (thetaRec - thetaFlare) * Math.pow(smoothstep(0.42, 1.0, u), 1.25);
      }
      var ds = length / (Nu - 1);
      var rMid = new Float32Array(Nu), yMid = new Float32Array(Nu);
      rMid[0] = (isInner ? 0.036 : 0.078) * scale;
      yMid[0] = (isInner ? 0.035 : 0.0) * scale;
      for (ii = 1; ii < Nu; ii++) {
        var ang = 0.5 * (angles[ii - 1] + angles[ii]);
        rMid[ii] = rMid[ii - 1] + ds * Math.sin(ang);
        yMid[ii] = yMid[ii - 1] + ds * Math.cos(ang);
      }

      var ca = Math.cos(azimuth), sa = Math.sin(azimuth);
      var ruffleAmp = (isInner ? 0.044 : 0.028) * scale * openFactor;
      var phase = isInner ? 0.85 : -0.75;
      var P = new Float32Array(Nu * Nv * 3);

      for (ii = 0; ii < Nu; ii++) {
        var u = uArr[ii];
        var angI = angles[ii], outR = Math.cos(angI), outY = -Math.sin(angI);
        var wrapR = rMid[ii] + 0.16 * scale;
        var cylBlend = 1 - 0.55 * smoothstep(0.35, 0.85, u);
        var ruffBase = Math.max(0, Math.sin(Math.PI * u)) * smoothstep(0.15, 0.88, u);
        var uRuffAngle = 6 * Math.PI * u;
        var uFurrow = 0.028 * scale * (1 - 0.60 * u);
        var uReflex = 0.045 * scale * smoothstep(0.35, 0.90, u);
        for (var jj = 0; jj < Nv; jj++) {
          var v = vArr[jj], av = Math.abs(v), sgn = v > 0 ? 1 : (v < 0 ? -1 : 0);
          var furrow = uFurrow * Math.exp(-Math.pow(v / 0.16, 2));
          var reflex = uReflex * v * v;
          var ruffle = ruffleAmp * ruffBase * Math.pow(av, 2.3) * Math.sin(uRuffAngle + phase * sgn);
          var dispOut = furrow + reflex + ruffle;

          var wv = wProfile[ii] * v;
          var phiEff = (wv / wrapR) * cylBlend;
          var xPlanar = wv * (1 - cylBlend);
          var rSurf = wrapR * Math.cos(phiEff) - 0.16 * scale + dispOut * outR;
          var xSurf = wrapR * Math.sin(phiEff) + xPlanar;
          var yLocal = yMid[ii] + dispOut * outY;

          var px = xSurf * ca + rSurf * sa;
          var pz = -xSurf * sa + rSurf * ca;
          var pw = applyBasis([px, yLocal, pz], basis, center);
          var k = (ii * Nv + jj) * 3;
          P[k] = pw[0]; P[k + 1] = pw[1]; P[k + 2] = pw[2];
        }
      }
      return P;
    }

    var PFull = buildSurface(openness);
    var PSemi = buildSurface(Math.max(0.28, openness * 0.45));

    /* Pigmentation matching lines 323-376 verbatim */
    var cNectar = [0.38, 0.68, 0.18], cIvory = [0.99, 0.97, 0.96];
    var cDeep, cBlush, papCoreRgb, papRimRgb;
    if (variant === 'stargazer') {
      cDeep = [0.74, 0.08, 0.31]; cBlush = [0.93, 0.38, 0.58];
      papCoreRgb = [92 / 255, 8 / 255, 30 / 255]; papRimRgb = [155 / 255, 22 / 255, 72 / 255];
    } else if (variant === 'soft_rose') {
      cDeep = [0.82, 0.18, 0.42]; cBlush = [0.95, 0.54, 0.69];
      papCoreRgb = [112 / 255, 14 / 255, 42 / 255]; papRimRgb = [178 / 255, 38 / 255, 95 / 255];
    } else {
      cDeep = [0.85, 0.28, 0.48]; cBlush = [0.96, 0.66, 0.77];
      papCoreRgb = [125 / 255, 20 / 255, 52 / 255]; papRimRgb = [190 / 255, 52 / 255, 110 / 255];
    }
    var cMidrib = [
      0.78 * cDeep[0] + 0.22 * cIvory[0],
      0.78 * cDeep[1] + 0.22 * cIvory[1],
      0.78 * cDeep[2] + 0.22 * cIvory[2]
    ];

    var C = new Float32Array(Nu * Nv * 3);
    for (i = 0; i < Nu; i++) {
      var u = uArr[i];
      var uFlush = smoothstep(0.05, 0.20, u) * (1 - smoothstep(0.48, 0.86, u));
      var uCore = smoothstep(0.07, 0.18, u) * (1 - smoothstep(0.38, 0.74, u));
      var uNect = 1 - smoothstep(0.04, 0.24, u);
      var uMid = smoothstep(0.14, 0.28, u) * (1 - smoothstep(0.58, 0.92, u));
      var uVein = smoothstep(0.08, 0.88, u);
      for (j = 0; j < Nv; j++) {
        var v = vArr[j];
        var vMargin = 1 - smoothstep(0.32, 0.78, Math.abs(v));
        var flushM = uFlush * vMargin;
        var coreM = uCore * Math.exp(-Math.pow(v / 0.40, 2));
        var nectM = uNect * Math.exp(-Math.pow(v / (0.36 - 0.18 * u), 2));
        var midM = uMid * Math.exp(-Math.pow(v / 0.058, 2));
        var veinR = 0.5 + 0.5 * Math.cos(v * 18 * Math.PI);
        var veinS = 0.045 * (1 - nectM) * uVein * (1 - veinR);

        var k = (i * Nv + j) * 3;
        for (var ch = 0; ch < 3; ch++) {
          var c = cIvory[ch] * (1 - flushM) + cBlush[ch] * flushM;
          c = c * (1 - 0.85 * coreM) + cDeep[ch] * (0.85 * coreM);
          c = c * (1 - 0.90 * nectM) + cNectar[ch] * (0.90 * nectM);
          c = c * (1 - 0.70 * midM) + cMidrib[ch] * (0.70 * midM);
          c -= veinS * (ch === 0 ? 0.05 : ch === 1 ? 0.11 : 0.07);
          C[k + ch] = c;
        }
      }
    }

    /* Raised 3D papillae quads: 6 vertices per spot */
    var nPap = isInner ? 68 : 46;
    var papVerts = new Float32Array(nPap * 6 * 15);
    /* Vertex stride 15: posF(3), posC(3), uv(2), coreRgb(3), rimRgb(3), effU(1) */
    var NFull = computeGridNormals(PFull, Nu, Nv);
    var NClosed = computeGridNormals(PSemi, Nu, Nv);
    var pvPtr = 0;
    var quadCorner = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];

    for (var pi = 0; pi < nPap; pi++) {
      var pu = 0.15 + rng() * 0.47;
      var pvSide = rng() < 0.5 ? -1 : 1;
      var pv = pvSide * (0.07 + rng() * 0.55);
      var uIdx = clamp(Math.round(pu * (Nu - 1)), 1, Nu - 2);
      var vIdx = clamp(Math.round(((pv + 1) * 0.5) * (Nv - 1)), 1, Nv - 2);
      var radPx = (1.6 + rng() * 1.3) * scale;
      var effU = 0.85 * pu + 0.15 * Math.abs(pv);
      /* World radius matching rad_px / FOV_SCALE * cam_dist (~0.003 * radPx) */
      var rMaj = (radPx * 1.15) * (4.9 / FOV_SCALE);
      var rMin = (radPx * 0.75) * (4.9 / FOV_SCALE);

      var c0 = (uIdx * Nv + vIdx) * 3;
      var cuM = (Math.max(0, uIdx - 1) * Nv + vIdx) * 3;
      var cuP = (Math.min(Nu - 1, uIdx + 1) * Nv + vIdx) * 3;
      var cvM = (uIdx * Nv + Math.max(0, vIdx - 1)) * 3;
      var cvP = (uIdx * Nv + Math.min(Nv - 1, vIdx + 1)) * 3;

      var duF = v3norm(PFull[cuP] - PFull[cuM], PFull[cuP + 1] - PFull[cuM + 1], PFull[cuP + 2] - PFull[cuM + 2]);
      var dvF0 = v3norm(PFull[cvP] - PFull[cvM], PFull[cvP + 1] - PFull[cvM + 1], PFull[cvP + 2] - PFull[cvM + 2]);
      var nF = [NFull[c0], NFull[c0 + 1], NFull[c0 + 2]];

      var duC = v3norm(PSemi[cuP] - PSemi[cuM], PSemi[cuP + 1] - PSemi[cuM + 1], PSemi[cuP + 2] - PSemi[cuM + 2]);
      var dvC0 = v3norm(PSemi[cvP] - PSemi[cvM], PSemi[cvP + 1] - PSemi[cvM + 1], PSemi[cvP + 2] - PSemi[cvM + 2]);
      var nC = [NClosed[c0], NClosed[c0 + 1], NClosed[c0 + 2]];

      var dvF = v3norm(v3cross(nF, duF)[0], v3cross(nF, duF)[1], v3cross(nF, duF)[2]);
      if (v3dot(dvF, dvF0) < 0) { dvF = [-dvF[0], -dvF[1], -dvF[2]]; }
      var dvC = v3norm(v3cross(nC, duC)[0], v3cross(nC, duC)[1], v3cross(nC, duC)[2]);
      if (v3dot(dvC, dvC0) < 0) { dvC = [-dvC[0], -dvC[1], -dvC[2]]; }

      for (var qi = 0; qi < 6; qi++) {
        var qx = quadCorner[qi][0], qy = quadCorner[qi][1];
        /* Nudge slightly off inner face along normal (+0.0055 * sign) -> shader keeps front facing */
        papVerts[pvPtr++] = PFull[c0]     + qx * rMaj * duF[0] + qy * rMin * dvF[0];
        papVerts[pvPtr++] = PFull[c0 + 1] + qx * rMaj * duF[1] + qy * rMin * dvF[1];
        papVerts[pvPtr++] = PFull[c0 + 2] + qx * rMaj * duF[2] + qy * rMin * dvF[2];
        papVerts[pvPtr++] = PSemi[c0]     + qx * rMaj * duC[0] + qy * rMin * dvC[0];
        papVerts[pvPtr++] = PSemi[c0 + 1] + qx * rMaj * duC[1] + qy * rMin * dvC[1];
        papVerts[pvPtr++] = PSemi[c0 + 2] + qx * rMaj * duC[2] + qy * rMin * dvC[2];
        papVerts[pvPtr++] = qx; papVerts[pvPtr++] = qy;
        papVerts[pvPtr++] = papCoreRgb[0]; papVerts[pvPtr++] = papCoreRgb[1]; papVerts[pvPtr++] = papCoreRgb[2];
        papVerts[pvPtr++] = papRimRgb[0];  papVerts[pvPtr++] = papRimRgb[1];  papVerts[pvPtr++] = papRimRgb[2];
        papVerts[pvPtr++] = effU;
      }
    }

    return makeElementData({
      kind: 'petal', Nu: Nu, Nv: Nv, P: PFull, PClosed: PSemi, C: C, uArr: uArr, vArr: vArr,
      wireT0: wt0, wireT1: wt1, surfT0: st0, surfT1: st1,
      sss: 0.46, spec: 0.26, shiny: 22.0,
      wireColor: [1.0, 0.72, 0.84], wireStrideU: 10, wireStrideV: 5,
      isPetal: true, papVerts: papVerts, papCount: nPap * 6
    });
  }

  function generateStamensAndPistil(center, basis, scale, wt0, wt1, st0, st1) {
    var out = [];
    /* 1. Central Pistil */
    var NuS = 28, NvS = 13;
    var uS = new Float32Array(NuS), vS = new Float32Array(NvS);
    for (var i = 0; i < NuS; i++) uS[i] = i / (NuS - 1);
    for (var j = 0; j < NvS; j++) vS[j] = -1 + (2 * j) / (NvS - 1);
    var p0 = [0, 0, 0], p1 = [0.02 * scale, 0.36 * scale, 0.03 * scale],
        p2 = [0.04 * scale, 0.72 * scale, 0.07 * scale], p3 = [0.02 * scale, 1.02 * scale, 0.14 * scale];
    var pos = new Array(NuS), T = new Array(NuS);
    for (i = 0; i < NuS; i++) {
      var ev = evalCubicBezier(p0, p1, p2, p3, uS[i]);
      pos[i] = ev.pos; T[i] = v3norm(ev.tan[0], ev.tan[1], ev.tan[2]);
    }
    var fr = computeBishopFrame(T);
    var PS = new Float32Array(NuS * NvS * 3), CS = new Float32Array(NuS * NvS * 3);
    var cGreen = [0.52, 0.76, 0.30], cStigma = [0.62, 0.18, 0.35];
    for (i = 0; i < NuS; i++) {
      var u = uS[i], n1 = fr.N1[i], n2 = fr.N2[i];
      var tipClose = u > 0.92 ? Math.pow(Math.sin(Math.PI * u), 0.22) : 1.0;
      var baseR = scale * 0.020 * (1 - 0.20 * u);
      var stgMix = smoothstep(0.82, 0.92, u);
      for (j = 0; j < NvS; j++) {
        var th = (vS[j] + 1) * Math.PI, rad = baseR;
        if (u > 0.84) {
          var sw = Math.sin(Math.PI * (u - 0.84) / 0.16);
          rad = (baseR + scale * 0.022 * sw * (1 + 0.45 * Math.cos(3 * th))) * tipClose;
        }
        var ct = Math.cos(th), st = Math.sin(th);
        var pl = [
          pos[i][0] + rad * (ct * n1[0] + st * n2[0]),
          pos[i][1] + rad * (ct * n1[1] + st * n2[1]),
          pos[i][2] + rad * (ct * n1[2] + st * n2[2])
        ];
        var pw = applyBasis(pl, basis, center);
        var k = (i * NvS + j) * 3;
        PS[k] = pw[0]; PS[k + 1] = pw[1]; PS[k + 2] = pw[2];
        for (var ch = 0; ch < 3; ch++) CS[k + ch] = (1 - stgMix) * cGreen[ch] + stgMix * cStigma[ch];
      }
    }
    out.push(makeElementData({
      kind: 'pistil', Nu: NuS, Nv: NvS, P: PS, C: CS, uArr: uS, vArr: vS,
      wireT0: wt0, wireT1: wt1, surfT0: st0, surfT1: st1,
      sss: 0.30, spec: 0.38, shiny: 28.0,
      wireColor: [0.75, 0.95, 0.55], wireStrideU: 6, wireStrideV: 4
    }));

    /* 2. Six Curved Filaments + Anthers */
    for (var kIdx = 0; kIdx < 6; kIdx++) {
      var az = kIdx * (Math.PI / 3) + 0.26;
      var ca = Math.cos(az), sa = Math.sin(az);
      var flare = (0.27 + 0.03 * (kIdx % 2)) * scale;
      var hTip = (0.88 + 0.04 * (kIdx % 3)) * scale;
      var fp0 = [0.028 * scale * ca, 0.02 * scale, 0.028 * scale * sa];
      var fp1 = [0.075 * scale * ca, 0.34 * scale, 0.075 * scale * sa];
      var fp2 = [0.195 * scale * ca, 0.68 * scale, 0.195 * scale * sa];
      var fp3 = [flare * ca, hTip, flare * sa];

      var NuF = 22, NvF = 8;
      var uF = new Float32Array(NuF), vF = new Float32Array(NvF);
      for (i = 0; i < NuF; i++) uF[i] = i / (NuF - 1);
      for (j = 0; j < NvF; j++) vF[j] = -1 + (2 * j) / (NvF - 1);
      var fpos = new Array(NuF), Tf = new Array(NuF);
      for (i = 0; i < NuF; i++) {
        var fev = evalCubicBezier(fp0, fp1, fp2, fp3, uF[i]);
        fpos[i] = fev.pos; Tf[i] = v3norm(fev.tan[0], fev.tan[1], fev.tan[2]);
      }
      var ffr = computeBishopFrame(Tf);
      var PF = new Float32Array(NuF * NvF * 3), CF = new Float32Array(NuF * NvF * 3);
      var cFilBase = [0.56, 0.80, 0.36], cFilTip = [0.98, 0.95, 0.96];
      for (i = 0; i < NuF; i++) {
        var rf = scale * (0.012 * (1 - 0.45 * uF[i]));
        var mixF = smoothstep(0.15, 0.75, uF[i]);
        for (j = 0; j < NvF; j++) {
          var thf = (vF[j] + 1) * Math.PI;
          var plf = [
            fpos[i][0] + rf * (Math.cos(thf) * ffr.N1[i][0] + Math.sin(thf) * ffr.N2[i][0]),
            fpos[i][1] + rf * (Math.cos(thf) * ffr.N1[i][1] + Math.sin(thf) * ffr.N2[i][1]),
            fpos[i][2] + rf * (Math.cos(thf) * ffr.N1[i][2] + Math.sin(thf) * ffr.N2[i][2])
          ];
          var pwf = applyBasis(plf, basis, center);
          var kk = (i * NvF + j) * 3;
          PF[kk] = pwf[0]; PF[kk + 1] = pwf[1]; PF[kk + 2] = pwf[2];
          for (var ch2 = 0; ch2 < 3; ch2++) CF[kk + ch2] = (1 - mixF) * cFilBase[ch2] + mixF * cFilTip[ch2];
        }
      }
      var stDly = 0.06 * kIdx;
      out.push(makeElementData({
        kind: 'filament', Nu: NuF, Nv: NvF, P: PF, C: CF, uArr: uF, vArr: vF,
        wireT0: wt0 + stDly, wireT1: wt1 + stDly * 0.5,
        surfT0: st0 + stDly, surfT1: st1 + stDly * 0.5,
        sss: 0.35, spec: 0.25, shiny: 20.0,
        wireColor: [0.95, 0.90, 0.65], wireStrideU: 5, wireStrideV: 3
      }));

      /* Versatile Anther */
      var NuA = 14, NvA = 10;
      var uA = new Float32Array(NuA), vA = new Float32Array(NvA);
      for (i = 0; i < NuA; i++) uA[i] = i / (NuA - 1);
      for (j = 0; j < NvA; j++) vA[j] = -1 + (2 * j) / (NvA - 1);
      var antherLen = 0.145 * scale;
      var radDir = [ca, 0, sa], tanDir = [-sa, 0, ca];
      var aAx = v3norm(
        0.75 * tanDir[0] + 0.25 * radDir[0],
        0.35,
        0.75 * tanDir[2] + 0.25 * radDir[2]
      );
      var aN1 = v3cross(aAx, radDir); aN1 = v3norm(aN1[0], aN1[1], aN1[2]);
      var aN2 = v3cross(aAx, aN1); aN2 = v3norm(aN2[0], aN2[1], aN2[2]);
      var PA = new Float32Array(NuA * NvA * 3), CA = new Float32Array(NuA * NvA * 3);
      var cP1 = [0.76, 0.30, 0.07], cP2 = [0.94, 0.58, 0.14];
      for (i = 0; i < NuA; i++) {
        var sAlong = (uA[i] - 0.5) * antherLen;
        var env = Math.pow(Math.max(0, Math.sin(Math.PI * uA[i])), 0.60);
        for (j = 0; j < NvA; j++) {
          var tha = (vA[j] + 1) * Math.PI;
          var ra = 0.023 * scale * env * (1 + 0.28 * Math.cos(2 * tha));
          var pla = [
            fp3[0] + sAlong * aAx[0] + ra * (Math.cos(tha) * aN1[0] + Math.sin(tha) * aN2[0]),
            fp3[1] + sAlong * aAx[1] + ra * (Math.cos(tha) * aN1[1] + Math.sin(tha) * aN2[1]),
            fp3[2] + sAlong * aAx[2] + ra * (Math.cos(tha) * aN1[2] + Math.sin(tha) * aN2[2])
          ];
          var pwa = applyBasis(pla, basis, center);
          var ka = (i * NvA + j) * 3;
          PA[ka] = pwa[0]; PA[ka + 1] = pwa[1]; PA[ka + 2] = pwa[2];
          var gr = 0.5 + 0.5 * Math.sin(19 * uA[i] + 7 * tha);
          for (var ch3 = 0; ch3 < 3; ch3++) CA[ka + ch3] = (1 - 0.45 * gr) * cP1[ch3] + 0.45 * gr * cP2[ch3];
        }
      }
      out.push(makeElementData({
        kind: 'anther', Nu: NuA, Nv: NvA, P: PA, C: CA, uArr: uA, vArr: vA,
        wireT0: wt0 + 0.25 + stDly, wireT1: wt1 + 0.20 + stDly * 0.5,
        surfT0: st0 + 0.25 + stDly, surfT1: st1 + stDly * 0.5,
        sss: 0.22, spec: 0.15, shiny: 10.0,
        wireColor: [1.0, 0.75, 0.25], wireStrideU: 4, wireStrideV: 3
      }));
    }
    return out;
  }

  function generateLilyBud(center, basis, scale, isCracking, wt0, wt1, st0, st1) {
    var Nu = 34, Nv = 21;
    var uArr = new Float32Array(Nu), vArr = new Float32Array(Nv);
    for (var i = 0; i < Nu; i++) uArr[i] = i / (Nu - 1);
    for (var j = 0; j < Nv; j++) vArr[j] = -1 + (2 * j) / (Nv - 1);
    var length = 0.90 * scale;
    var P = new Float32Array(Nu * Nv * 3), C = new Float32Array(Nu * Nv * 3);
    var cGreen = [0.34, 0.62, 0.22], cRose = [0.86, 0.34, 0.54], cIvory = [0.96, 0.92, 0.90];
    for (i = 0; i < Nu; i++) {
      var u = uArr[i];
      var rProf = 0.21 * scale * Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(u, 0.66))), 1.12) * (1 - 0.12 * u) +
        0.028 * scale * Math.pow(1 - u, 2);
      var sinU = Math.max(0, Math.sin(Math.PI * u));
      var rSmooth = smoothstep(0.24, 0.68, u);
      var tipM = smoothstep(0.78, 0.98, u);
      for (j = 0; j < Nv; j++) {
        var th = (vArr[j] + 1) * Math.PI;
        var rad = rProf * (1 + 0.08 * Math.cos(3 * th) * sinU);
        var pw = applyBasis([rad * Math.cos(th), length * u, rad * Math.sin(th)], basis, center);
        var k = (i * Nv + j) * 3;
        P[k] = pw[0]; P[k + 1] = pw[1]; P[k + 2] = pw[2];

        var rMix = rSmooth * (1 - 0.45 * (0.5 + 0.5 * Math.cos(3 * th)));
        if (!isCracking) rMix *= 0.45;
        for (var ch = 0; ch < 3; ch++) {
          var c = (1 - rMix) * cGreen[ch] + rMix * cRose[ch];
          C[k + ch] = (1 - tipM) * c + tipM * cIvory[ch];
        }
      }
    }
    return makeElementData({
      kind: 'bud', Nu: Nu, Nv: Nv, P: P, C: C, uArr: uArr, vArr: vArr,
      wireT0: wt0, wireT1: wt1, surfT0: st0, surfT1: st1,
      sss: 0.34, spec: 0.30, shiny: 22.0,
      wireColor: [0.68, 0.92, 0.58], wireStrideU: 6, wireStrideV: 4
    });
  }

  function buildBouquet() {
    elements = [];
    var cBase = [0.13, 0.35, 0.15], cTip = [0.32, 0.58, 0.24];

    var stemsSpec = [
      [[0.03, -2.55, 0.02], [0.09, -1.35, 0.06], [0.14, -0.35, 0.04], [0.10, 0.34, 0.10], 0.048, 0.034, 0.0, 1.3, 0.3, 2.0],
      [[-0.06, -2.55, -0.04], [-0.14, -1.25, -0.05], [-0.18, -0.10, -0.02], [-0.14, 0.82, -0.04], 0.046, 0.032, 0.15, 1.5, 0.45, 2.2],
      [[0.00, -2.55, -0.08], [-0.04, -1.40, -0.10], [0.02, -0.20, -0.09], [0.03, 1.28, -0.10], 0.042, 0.027, 0.25, 1.7, 0.6, 2.4]
    ];
    var stemCurves = [];
    stemsSpec.forEach(function (s) {
      var st = generateStemTube(s[0], s[1], s[2], s[3], s[4], s[5], 38, 13, cBase, cTip, s[6], s[7], s[8], s[9]);
      elements.push(st.el);
      stemCurves.push(st.pos);
    });

    var pedicelsSpec = [
      [[0.12, 0.08, 0.07], [0.19, 0.20, 0.15], [0.24, 0.29, 0.23], [0.27, 0.36, 0.30], 0.030, 0.025, 0.85, 1.9, 1.2, 2.4],
      [[-0.15, 0.52, -0.03], [-0.23, 0.68, 0.04], [-0.29, 0.80, 0.10], [-0.34, 0.90, 0.15], 0.028, 0.024, 1.0, 2.1, 1.35, 2.55],
      [[-0.14, -0.45, -0.04], [-0.25, -0.34, 0.05], [-0.33, -0.25, 0.12], [-0.38, -0.18, 0.18], 0.027, 0.023, 1.1, 2.2, 1.45, 2.65],
      [[0.02, 1.12, -0.09], [0.05, 1.30, -0.06], [0.07, 1.46, -0.04], [0.08, 1.60, -0.02], 0.025, 0.021, 1.25, 2.3, 1.6, 2.75],
      [[0.10, 0.34, 0.10], [0.28, 0.66, 0.02], [0.42, 0.94, -0.04], [0.50, 1.16, -0.08], 0.025, 0.021, 1.3, 2.35, 1.65, 2.8]
    ];
    pedicelsSpec.forEach(function (s) {
      elements.push(generateStemTube(s[0], s[1], s[2], s[3], s[4], s[5], 22, 11, cBase, cTip, s[6], s[7], s[8], s[9]).el);
    });

    var leavesSpec = [
      [0, 5, 0.45, 0.92, 0.17, 0.35, 0.20, 0.00], [0, 9, 2.35, 1.00, 0.18, 0.36, -0.16, 0.12],
      [0, 14, -1.15, 1.04, 0.19, 0.33, 0.22, 0.24], [0, 19, 0.85, 0.94, 0.17, 0.30, -0.18, 0.36],
      [0, 24, -0.55, 0.84, 0.16, 0.27, 0.14, 0.48], [0, 30, 1.65, 0.74, 0.14, 0.24, -0.14, 0.60],
      [1, 7, -2.25, 0.94, 0.17, 0.35, -0.20, 0.10], [1, 12, 3.05, 1.02, 0.18, 0.34, 0.16, 0.22],
      [1, 17, -1.65, 0.98, 0.18, 0.32, -0.22, 0.34], [1, 23, 2.25, 0.88, 0.16, 0.29, 0.18, 0.46],
      [1, 29, -2.55, 0.78, 0.15, 0.25, -0.15, 0.58], [2, 10, -0.25, 0.88, 0.16, 0.34, 0.15, 0.20],
      [2, 16, 1.25, 0.92, 0.17, 0.31, -0.18, 0.35], [2, 22, -2.85, 0.82, 0.15, 0.28, 0.16, 0.50],
      [2, 28, 0.55, 0.72, 0.13, 0.24, -0.12, 0.65]
    ];
    leavesSpec.forEach(function (lf) {
      elements.push(generateLanceolateLeaf(
        stemCurves[lf[0]][lf[1]], lf[2], lf[3], lf[4], lf[5], lf[6],
        0.75 + lf[7], 2.10 + lf[7], 1.35 + lf[7], 3.15 + lf[7]
      ));
    });

    var flowersSpec = [
      { c: [0.27, 0.36, 0.30], d: [0.22, 0.50, 0.84], s: 0.90, o: 1.00, v: 'stargazer', r: 0.22,
        wt0: 2.0, wt1: 4.8, st0: 4.2, st1: 7.8, am0: 7.0, am1: 9.4, seed: 100 },
      { c: [-0.34, 0.90, 0.15], d: [-0.24, 0.58, 0.78], s: 0.84, o: 0.95, v: 'soft_rose', r: 0.75,
        wt0: 2.4, wt1: 5.2, st0: 4.6, st1: 8.2, am0: 7.3, am1: 9.7, seed: 200 },
      { c: [-0.38, -0.18, 0.18], d: [-0.30, 0.46, 0.83], s: 0.76, o: 0.82, v: 'blush_ivory', r: -0.32,
        wt0: 2.8, wt1: 5.5, st0: 5.0, st1: 8.5, am0: 7.6, am1: 9.9, seed: 300 }
    ];
    flowersSpec.forEach(function (f) {
      var basis = buildBasisFromDir(f.d);
      for (var k = 0; k < 3; k++) {
        var dly = 0.12 * k;
        elements.push(generateLilyTepal(
          f.c, basis, f.r + k * (2 * Math.PI / 3), false, f.s, f.o, f.v,
          f.wt0 + dly, f.wt1 + dly, f.st0 + dly, f.st1 + dly, f.seed + k
        ));
      }
      for (k = 0; k < 3; k++) {
        var dlyIn = 0.18 + 0.12 * k;
        elements.push(generateLilyTepal(
          f.c, basis, f.r + (k + 0.5) * (2 * Math.PI / 3), true, f.s, f.o, f.v,
          f.wt0 + dlyIn, f.wt1 + dlyIn, f.st0 + dlyIn, f.st1 + dlyIn, f.seed + 10 + k
        ));
      }
      var stElems = generateStamensAndPistil(f.c, basis, f.s, f.am0, f.am0 + 1.3, f.am0 + 0.4, f.am1);
      for (var si = 0; si < stElems.length; si++) elements.push(stElems[si]);
    });

    elements.push(generateLilyBud([0.08, 1.60, -0.02], buildBasisFromDir([0.06, 0.95, 0.16]), 0.80, true, 2.5, 4.8, 4.5, 7.5));
    elements.push(generateLilyBud([0.50, 1.16, -0.08], buildBasisFromDir([0.36, 0.90, 0.12]), 0.74, false, 2.7, 5.0, 4.7, 7.7));

    /* Ambient floating pollen particles (n_ambient = 65, seed = 42) */
    var rngP = makeRng(42);
    ambientPts = [];
    for (var i = 0; i < 65; i++) {
      ambientPts.push({
        x: -1.0 + rngP() * 2.0,
        y: -1.6 + rngP() * 3.4,
        z: -0.8 + rngP() * 1.6,
        phase: rngP() * 2 * Math.PI,
        mod3: i % 3
      });
    }
    built = true;
  }

  /* ---- WebGL shaders & pipeline ---- */
  function compileShader(type, src) {
    var sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      console.error('[lily:shader]', gl.getShaderInfoLog(sh));
    }
    return sh;
  }
  function createProgram(vsSrc, fsSrc) {
    var p = gl.createProgram();
    gl.attachShader(p, compileShader(gl.VERTEX_SHADER, vsSrc));
    gl.attachShader(p, compileShader(gl.FRAGMENT_SHADER, fsSrc));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      console.error('[lily:link]', gl.getProgramInfoLog(p));
    }
    return p;
  }

  var PREC = '#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n';

  function initGL() {
    if (!glCanvas) return false;
    gl = glCanvas.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'high-performance' }) ||
         glCanvas.getContext('experimental-webgl', { alpha: false, antialias: false });
    if (!gl) return false;

    /* Common camera projection macro: maps cam-space -> NDC respecting 1080x1920 virtual stage */
    var camHeader = [
      'uniform mat3 uCamRot;',
      'uniform vec3 uCamTarget;',
      'uniform float uCamDist;',
      'uniform vec2 uFovNDC;',    /* 2.0 * fovScale / stageSize */
      'uniform vec2 uCenterNDC;', /* (0.0, -0.06) matching sy = 0.53*H */
      'vec4 projectCam(vec3 pw, out vec3 nc, vec3 nWorld) {',
      '  vec3 d = pw - uCamTarget;',
      '  vec3 rel = d * uCamRot;', /* row-major JS mat uploaded column-major => d * M == camRot * d */
      '  nc = normalize(nWorld * uCamRot);',
      '  float zDepth = uCamDist - rel.z;',
      '  float zSafe = max(zDepth, 0.2);',
      '  vec2 ndc = uCenterNDC + vec2(rel.x, rel.y) / zSafe * uFovNDC;',
      '  float zn = clamp((zDepth - 1.0) / 10.0 * 2.0 - 1.0, -0.999, 0.999);',
      '  return vec4(ndc, zn, 1.0);',
      '}'
    ].join('\n');

    /* 1. Botanical Mesh Shader */
    meshProg = createProgram([
      'attribute vec3 aPosFull, aPosClosed, aNormFull, aNormClosed, aColor;',
      'attribute float aEffU;',
      'uniform float uBloomT;',
      camHeader,
      'varying vec3 vNormCam, vColor;',
      'varying float vEffU;',
      'void main() {',
      '  vec3 pw = mix(aPosClosed, aPosFull, uBloomT);',
      '  vec3 nw = mix(aNormClosed, aNormFull, uBloomT);',
      '  vec3 nc;',
      '  gl_Position = projectCam(pw, nc, nw);',
      '  vNormCam = nc;',
      '  vColor = aColor;',
      '  vEffU = aEffU;',
      '}'
    ].join('\n'), [
      PREC,
      'uniform float uSProg, uSss, uSpec, uShiny;',
      'varying vec3 vNormCam, vColor;',
      'varying float vEffU;',
      'void main() {',
      '  if (vEffU > uSProg * 1.03) discard;',
      '  vec3 N = normalize(vNormCam);',
      '  if (N.z < 0.0) N = -N;',
      '  vec3 L_key = normalize(vec3(-0.42, 0.62, 0.66));',
      '  vec3 L_fill = normalize(vec3(0.65, -0.20, 0.73));',
      '  vec3 V = vec3(0.0, 0.0, 1.0);',
      '  float ndlKey = dot(N, L_key);',
      '  float dKey = clamp((ndlKey + 0.25) / 1.25, 0.0, 1.0);',
      '  float dFill = clamp((dot(N, L_fill) + 0.40) / 1.40, 0.0, 1.0);',
      '  float ndv = clamp(N.z, 0.0, 1.0);',
      '  float fres = pow(1.0 - ndv, 2.2);',
      '  float bTrans = clamp(-ndlKey * 0.6 + 0.45, 0.0, 1.0);',
      '  float sss = uSss * (0.55 * fres + 0.45 * bTrans);',
      '  vec3 H = normalize(L_key + V);',
      '  float spec = uSpec * pow(clamp(dot(N, H), 0.0, 1.0), uShiny);',
      '  vec3 lit = vColor * (0.24 + 0.72 * dKey * vec3(1.04, 1.01, 0.98) + 0.22 * dFill * vec3(0.78, 0.86, 0.95))',
      '           + vColor * sss * vec3(1.05, 0.82, 0.88)',
      '           + spec * vec3(1.0, 0.98, 0.95);',
      '  lit = clamp(lit, 0.0, 1.35);',
      '  lit = clamp(lit / (1.0 + 0.18 * lit) * 1.14, 0.0, 1.0);',
      '  if (uSProg < 0.995) {',
      '    float de = (uSProg * 1.03) - vEffU;',
      '    if (de >= 0.0) {',
      '      float rim = exp(-pow(de / 0.055, 2.0));',
      '      lit = clamp(lit + 0.55 * rim * vec3(1.0, 0.86, 0.55), 0.0, 1.0);',
      '    }',
      '  }',
      '  gl_FragColor = vec4(lit, 1.0);',
      '}'
    ].join('\n'));

    /* 2. Botanical Papillae Spots Shader */
    papProg = createProgram([
      'attribute vec3 aPosFull, aPosClosed, aCore, aRim;',
      'attribute vec2 aLocalUV;',
      'attribute float aEffU;',
      'uniform float uBloomT;',
      camHeader,
      'varying vec2 vUV;',
      'varying vec3 vCore, vRim;',
      'varying float vEffU;',
      'void main() {',
      '  vec3 pw = mix(aPosClosed, aPosFull, uBloomT);',
      '  vec3 nc;',
      '  vec4 pos = projectCam(pw, nc, vec3(0.0, 1.0, 0.0));',
      '  pos.z -= 0.0028;',
      '  gl_Position = pos;',
      '  vUV = aLocalUV;',
      '  vCore = aCore; vRim = aRim; vEffU = aEffU;',
      '}'
    ].join('\n'), [
      PREC,
      'uniform float uSProg;',
      'varying vec2 vUV;',
      'varying vec3 vCore, vRim;',
      'varying float vEffU;',
      'void main() {',
      '  if (vEffU > uSProg * 0.98) discard;',
      '  float d = length(vUV);',
      '  if (d > 1.0) discard;',
      '  vec3 c = d < 0.72 ? vCore : vRim;',
      '  float a = smoothstep(1.0, 0.82, d);',
      '  gl_FragColor = vec4(c, a);',
      '}'
    ].join('\n'));

    /* 3. Parametric Wireframe Isoline Shader */
    wireProg = createProgram([
      'attribute vec3 aPosFull, aPosClosed;',
      'attribute float aU;',
      'uniform float uBloomT;',
      camHeader,
      'varying float vU;',
      'void main() {',
      '  vec3 pw = mix(aPosClosed, aPosFull, uBloomT);',
      '  vec3 nc;',
      '  vec4 pos = projectCam(pw, nc, vec3(0.0, 1.0, 0.0));',
      '  pos.z -= 0.0032;',
      '  gl_Position = pos;',
      '  vU = aU;',
      '}'
    ].join('\n'), [
      PREC,
      'uniform float uWProg, uWireVis;',
      'uniform vec3 uWireColor;',
      'varying float vU;',
      'void main() {',
      '  if (vU > uWProg) discard;',
      '  gl_FragColor = vec4(uWireColor * (0.35 + 0.65 * uWireVis), 0.58 * uWireVis);',
      '}'
    ].join('\n'));

    /* 4. Glowing Pollen & Wavefront Particles Shader */
    ptProg = createProgram([
      'attribute vec3 aPos, aCol;',
      'attribute float aSize;',
      'varying vec3 vCol;',
      'void main() {',
      '  gl_Position = vec4(aPos.xy, aPos.z, 1.0);',
      '  gl_PointSize = aSize;',
      '  vCol = aCol;',
      '}'
    ].join('\n'), [
      PREC,
      'varying vec3 vCol;',
      'void main() {',
      '  float d = length(gl_PointCoord - 0.5) * 2.0;',
      '  if (d > 1.0) discard;',
      '  float core = smoothstep(0.9, 0.15, d);',
      '  float halo = exp(-d * d * 3.0) * 0.65;',
      '  gl_FragColor = vec4(vCol * (core + halo), clamp(core + halo, 0.0, 1.0));',
      '}'
    ].join('\n'));

    var quadVS = [
      'attribute vec2 aXY;',
      'varying vec2 vUV;',
      'void main() { vUV = aXY * 0.5 + 0.5; gl_Position = vec4(aXY, 0.0, 1.0); }'
    ].join('\n');

    /* 5. Studio Backdrop Shader matching create_studio_backdrop() lines 757-770 */
    bgProg = createProgram(quadVS, [
      PREC,
      'uniform vec2 uAspectXY;',
      'varying vec2 vUV;',
      'void main() {',
      '  vec2 p = (vUV * 2.0 - 1.0) * uAspectXY;',
      '  float py = -p.y;',
      '  float r2 = pow(p.x * 0.95, 2.0) + pow((py + 0.08) * 0.75, 2.0);',
      '  float glow = exp(-1.55 * r2);',
      '  float warm = exp(-2.2 * (pow(p.x - 0.15, 2.0) + pow(py + 0.32, 2.0)));',
      '  float r = (16.0 + 26.0 * glow + 22.0 * warm) / 255.0;',
      '  float g = (12.0 + 22.0 * glow + 10.0 * warm) / 255.0;',
      '  float b = (14.0 + 24.0 * glow + 12.0 * warm) / 255.0;',
      '  gl_FragColor = vec4(r, g, b, 1.0);',
      '}'
    ].join('\n'));

    /* 6. Dual Bright-Bloom + Aura Separable Blur Shader */
    blurProg = createProgram(quadVS, [
      PREC,
      'uniform sampler2D uTex;',
      'uniform vec2 uStep;',
      'uniform int uExtract;',
      'varying vec2 vUV;',
      'vec4 sampleSrc(vec2 uv) {',
      '  vec4 c = texture2D(uTex, clamp(uv, 0.001, 0.999));',
      '  if (uExtract == 0) return c;',
      '  vec3 br = max(c.rgb - 185.0 / 255.0, 0.0);',
      '  float gr = dot(c.rgb, vec3(0.299, 0.587, 0.114));',
      '  float aura = clamp((gr - 0.48) / 0.42, 0.0, 1.0);',
      '  return vec4(br, aura);',
      '}',
      'void main() {',
      '  vec4 sum = sampleSrc(vUV) * 0.227027;',
      '  sum += (sampleSrc(vUV + uStep * 1.3846) + sampleSrc(vUV - uStep * 1.3846)) * 0.316216;',
      '  sum += (sampleSrc(vUV + uStep * 3.2308) + sampleSrc(vUV - uStep * 3.2308)) * 0.070270;',
      '  gl_FragColor = sum;',
      '}'
    ].join('\n'));

    /* 7. Exact Neon Purple LUT + Glow Grade Composite Shader (lines 776-806 & 1111-1114) */
    compProg = createProgram(quadVS, [
      PREC,
      'uniform sampler2D uScene, uBlur;',
      'varying vec2 vUV;',
      'vec3 purpleLut(float g) {',
      '  vec3 c0 = vec3(18.0,   3.0,  12.0) / 255.0;',  /* BGR [12, 3, 18] */
      '  vec3 c1 = vec3(34.0,   0.0,  72.0) / 255.0;',  /* BGR [72, 0, 34] */
      '  vec3 c2 = vec3(101.0,  0.0, 255.0) / 255.0;',  /* BGR [255, 0, 101] */
      '  vec3 c3 = vec3(168.0, 85.0, 247.0) / 255.0;',  /* BGR [247, 85, 168] */
      '  vec3 c4 = vec3(216.0,180.0, 255.0) / 255.0;',  /* BGR [255, 180, 216] */
      '  vec3 c5 = vec3(243.0,232.0, 255.0) / 255.0;',  /* BGR [255, 232, 243] */
      '  if (g < 0.18) return mix(c0, c1, g / 0.18);',
      '  if (g < 0.42) return mix(c1, c2, (g - 0.18) / 0.24);',
      '  if (g < 0.68) return mix(c2, c3, (g - 0.42) / 0.26);',
      '  if (g < 0.88) return mix(c3, c4, (g - 0.68) / 0.20);',
      '  return mix(c4, c5, clamp((g - 0.88) / 0.12, 0.0, 1.0));',
      '}',
      'void main() {',
      '  vec3 base = texture2D(uScene, vUV).rgb;',
      '  vec4 bl = texture2D(uBlur, vUV);',
      '  vec3 pre = clamp(base + bl.rgb * 0.50, 0.0, 1.0);',
      '  float gray = clamp(dot(pre, vec3(0.299, 0.587, 0.114)), 0.0, 1.0);',
      '  vec3 graded = purpleLut(gray);',
      '  graded += vec3(145.0, 28.0, 255.0) / 255.0 * bl.a * 0.22;', /* BGR (255, 28, 145) */
      '  gl_FragColor = vec4(clamp(graded, 0.0, 1.0), 1.0);',
      '}'
    ].join('\n'));

    quadVbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quadVbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);

    ptVbo = gl.createBuffer();

    /* Upload static geometry buffers per element */
    for (var i = 0; i < elements.length; i++) {
      var el = elements[i];
      el.vbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, el.vbo);
      gl.bufferData(gl.ARRAY_BUFFER, el.verts, gl.STATIC_DRAW);

      el.ibo = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, el.ibo);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, el.indices, gl.STATIC_DRAW);

      el.wbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, el.wbo);
      gl.bufferData(gl.ARRAY_BUFFER, el.wireVerts, gl.STATIC_DRAW);

      if (el.papVerts) {
        el.pbo = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, el.pbo);
        gl.bufferData(gl.ARRAY_BUFFER, el.papVerts, gl.STATIC_DRAW);
      }
    }
    return true;
  }

  function makeTex(w, h) {
    var t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  function ensureFBOs(w, h) {
    if (!gl || (fbW === w && fbH === h && fbScene)) return;
    if (fbScene) {
      gl.deleteFramebuffer(fbScene); gl.deleteTexture(texScene); gl.deleteRenderbuffer(depthRb);
      gl.deleteFramebuffer(fbBlur1); gl.deleteTexture(texBlur1);
      gl.deleteFramebuffer(fbBlur2); gl.deleteTexture(texBlur2);
    }
    fbW = Math.max(2, w); fbH = Math.max(2, h);
    blurW = Math.max(2, Math.round(fbW * 0.35)); blurH = Math.max(2, Math.round(fbH * 0.35));

    texScene = makeTex(fbW, fbH);
    depthRb = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, depthRb);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, fbW, fbH);
    fbScene = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbScene);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texScene, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depthRb);

    texBlur1 = makeTex(blurW, blurH);
    fbBlur1 = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbBlur1);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texBlur1, 0);

    texBlur2 = makeTex(blurW, blurH);
    fbBlur2 = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbBlur2);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texBlur2, 0);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  function layout() {
    if (!glCanvas || !hudCanvas) return;
    var W = Math.max(1, window.innerWidth || 412);
    var H = Math.max(1, window.innerHeight || 860);
    var dpr = Math.min(window.devicePixelRatio || 1, BDAY.perf ? BDAY.perf.dprCap() : 2);

    /* Fit 9:16 composition cleanly: fills mobile screen completely, centers 9:16 on desktop */
    var targetW = W <= H ? W : Math.min(W, Math.round(H * (BASE_W / BASE_H)));
    var targetH = W <= H ? H : H;
    var glW = Math.max(2, Math.round(targetW * dpr));
    var glH = Math.max(2, Math.round(targetH * dpr));

    glCanvas.width = glW; glCanvas.height = glH;
    glCanvas.style.width = targetW + 'px'; glCanvas.style.height = targetH + 'px';
    glCanvas.style.left = Math.round((W - targetW) * 0.5) + 'px';
    glCanvas.style.top = '0px';

    hudCanvas.width = Math.round(targetW * dpr); hudCanvas.height = Math.round(targetH * dpr);
    hudCanvas.style.width = targetW + 'px'; hudCanvas.style.height = targetH + 'px';
    hudCanvas.style.left = glCanvas.style.left;
    hudCanvas.style.top = '0px';
    if (hudCtx) hudCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    viewInfo = { w: targetW, h: targetH, fullW: W, fullH: H, dpr: dpr };
    if (gl) ensureFBOs(glW, glH);
  }

  function bindCamUniforms(prog, camRot, camTarget, camDist, uFovX, uFovY) {
    gl.uniformMatrix3fv(gl.getUniformLocation(prog, 'uCamRot'), false, camRot);
    gl.uniform3fv(gl.getUniformLocation(prog, 'uCamTarget'), camTarget);
    gl.uniform1f(gl.getUniformLocation(prog, 'uCamDist'), camDist);
    gl.uniform2f(gl.getUniformLocation(prog, 'uFovNDC'), uFovX, uFovY);
    gl.uniform2f(gl.getUniformLocation(prog, 'uCenterNDC'), 0.0, -0.06);
  }

  function drawHud(t) {
    if (!hudCtx) return;
    var W = viewInfo.w, H = viewInfo.h;
    hudCtx.clearRect(0, 0, W, H);
    var hudAlpha = smootherstep(0.2, 0.9, t) * (1 - 0.35 * smootherstep(10.8, 12.2, t));
    if (hudAlpha <= 0.02) return;

    var chromeH = parseFloat(U().token('--chrome-h')) || 48;
    var s = W / BASE_W;
    var padX = Math.max(18, Math.round(68 * s));
    var topY = Math.max(chromeH + 16, Math.round(118 * H / BASE_H));

    hudCtx.save();
    hudCtx.globalAlpha = hudAlpha * 0.85;
    hudCtx.textBaseline = 'alphabetic';

    /* Top header matching cv2 coordinates & RGB (BGR -> RGB exact!) */
    hudCtx.fillStyle = 'rgb(255,225,245)';
    hudCtx.font = '600 ' + clamp(21 * s, 14, 24).toFixed(1) + 'px system-ui, -apple-system, "Segoe UI", sans-serif';
    hudCtx.fillText('LILIUM ORIENTALIS', padX, topY);

    hudCtx.fillStyle = 'rgb(215,125,175)';
    hudCtx.font = clamp(12.2 * s, 8.8, 13.5).toFixed(1) + 'px system-ui, -apple-system, "Segoe UI", sans-serif';
    hudCtx.fillText('3D PARAMETRIC BOTANICAL RECONSTRUCTION  //  SPECIMEN NO. 04', padX, topY + Math.max(14, Math.round(34 * s)));

    hudCtx.strokeStyle = 'rgb(190,55,145)';
    hudCtx.lineWidth = 1;
    hudCtx.beginPath();
    var lineY = topY + Math.max(22, Math.round(54 * s));
    hudCtx.moveTo(padX, lineY);
    hudCtx.lineTo(Math.min(W - padX, padX + Math.round(312 * s)), lineY);
    hudCtx.stroke();

    var stageStr, eqStr;
    if (t < 2.3) {
      stageStr = 'STAGE 01 // VASCULAR STEMS & LANCEOLATE FOLIAGE';
      eqStr = 'S(u,v) : Bezier Spline Transport + Parallel Venation';
    } else if (t < 4.6) {
      stageStr = 'STAGE 02 // 3D TEPAL ISOLINE BLUEPRINT';
      eqStr = 'W(u) = w_max * sin(pi * u^0.58) + Ruffle(u,v)';
    } else if (t < 7.8) {
      stageStr = 'STAGE 03 // SUBSURFACE PIGMENTATION & PAPILLAE';
      eqStr = 'SSS Shader + Nectar Guide + Recurved Tepal Unfurling';
    } else if (t < 10.2) {
      stageStr = 'STAGE 04 // ANDROECIUM ANTHERS & TRILOBED STIGMA';
      eqStr = '6 Versatile Filaments + Central Gynoecium Formation';
    } else {
      stageStr = 'STAGE 05 // COMPLETE BOTANICAL SPECIMEN REVEAL';
      eqStr = 'Full 3D Bouquet Turntable Showcase';
    }

    var botLift = settled ? 108 : 66;
    var yBot = Math.min(H - botLift, Math.round(H * (1785 / BASE_H)));
    hudCtx.fillStyle = 'rgb(175,75,255)';
    hudCtx.font = clamp(14 * s, 9.6, 15.5).toFixed(1) + 'px system-ui, -apple-system, "Segoe UI", sans-serif';
    hudCtx.fillText(stageStr, padX, yBot);

    hudCtx.fillStyle = 'rgb(215,125,175)';
    hudCtx.font = clamp(11.6 * s, 8.5, 13).toFixed(1) + 'px system-ui, -apple-system, "Segoe UI", sans-serif';
    hudCtx.fillText(eqStr, padX, yBot + Math.max(13, Math.round(28 * s)));

    var prog = Math.min(1, t / DURATION);
    var barY = yBot + Math.max(21, Math.round(46 * s));
    var barH = Math.max(2, Math.round(4 * s));
    var barW = W - padX * 2;
    hudCtx.fillStyle = 'rgb(65,20,48)';
    hudCtx.fillRect(padX, barY, barW, barH);
    hudCtx.fillStyle = 'rgb(240,195,165)';
    hudCtx.fillRect(padX, barY, barW * prog, barH);

    hudCtx.restore();
  }

  function revealControls() {
    if (settled || !C || !C.isCurrent()) return;
    settled = true;
    C.phase('bloomed');
    BDAY.ui.show(replayBtn);
    BDAY.ui.show(nextBtn, { focus: true });
  }

  function renderFrame(dt) {
    if (!C || !C.isCurrent() || !gl || !built) return false;
    var rd = !!C.reduced;
    if (rd) tSec = DURATION;
    else tSec = Math.min(DURATION, tSec + Math.min(dt || 16.7, 50) / 1000);

    var t = tSec;
    var pAll = clamp(t / DURATION, 0, 1);

    /* 1. Exact Camera Trajectory (lines 887-898) */
    var azimuth = -0.32 + 0.56 * smootherstep(0.0, 0.78, pAll) + 0.22 * Math.sin(
      Math.max(0.0, (pAll - 0.72) / 0.28) * Math.PI
    );
    var elevation = 0.06 + 0.10 * smootherstep(0.10, 0.65, pAll) - 0.03 * smootherstep(0.75, 1.0, pAll);
    var camRot = mulMat3(rotX(elevation), rotY(azimuth));
    /* OpenCV did camRot.T on row vector; WebGL uses camRot * vec (note rotY row vs column transpose is already applied in projectCam!) */
    var yTarget = -0.50 * (1.0 - smootherstep(0.0, 0.32, pAll)) + 0.24 * smootherstep(0.15, 0.55, pAll);
    var camTarget = new Float32Array([-0.02, yTarget, 0.08]);
    var camDist = 5.05 - 0.20 * smootherstep(0.25, 0.85, pAll);

    var W = viewInfo.w, H = viewInfo.h;
    var baseScale = Math.min(W / BASE_W, H / BASE_H);
    var fovPx = FOV_SCALE * baseScale;
    var uFovX = (2.0 * fovPx) / W;
    var uFovY = (2.0 * fovPx) / H;

    /* Pass 1: Render 3D scene into fbScene */
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbScene);
    gl.viewport(0, 0, fbW, fbH);
    gl.clearDepth(1.0);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    /* Studio Background Quad (no depth write) */
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.useProgram(bgProg);
    var locBgXY = gl.getAttribLocation(bgProg, 'aXY');
    gl.bindBuffer(gl.ARRAY_BUFFER, quadVbo);
    gl.enableVertexAttribArray(locBgXY);
    gl.vertexAttribPointer(locBgXY, 2, gl.FLOAT, false, 0, 0);
    gl.uniform2f(gl.getUniformLocation(bgProg, 'uAspectXY'), W / (H * 9 / 16), 1.0);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.disableVertexAttribArray(locBgXY);

    /* Draw 3D Botanical Elements (depth tested) */
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.useProgram(meshProg);
    bindCamUniforms(meshProg, camRot, camTarget, camDist, uFovX, uFovY);

    var locPF = gl.getAttribLocation(meshProg, 'aPosFull');
    var locPC = gl.getAttribLocation(meshProg, 'aPosClosed');
    var locNF = gl.getAttribLocation(meshProg, 'aNormFull');
    var locNC = gl.getAttribLocation(meshProg, 'aNormClosed');
    var locCol = gl.getAttribLocation(meshProg, 'aColor');
    var locEff = gl.getAttribLocation(meshProg, 'aEffU');
    var uBloom = gl.getUniformLocation(meshProg, 'uBloomT');
    var uSProg = gl.getUniformLocation(meshProg, 'uSProg');
    var uSss = gl.getUniformLocation(meshProg, 'uSss');
    var uSpec = gl.getUniformLocation(meshProg, 'uSpec');
    var uShiny = gl.getUniformLocation(meshProg, 'uShiny');

    gl.enableVertexAttribArray(locPF);
    gl.enableVertexAttribArray(locPC);
    gl.enableVertexAttribArray(locNF);
    gl.enableVertexAttribArray(locNC);
    gl.enableVertexAttribArray(locCol);
    gl.enableVertexAttribArray(locEff);

    var globalWireAlpha = 1.0 - smootherstep(9.6, 11.4, t);
    var wfParticles = [];

    for (var ei = 0; ei < elements.length; ei++) {
      var el = elements[ei];
      if (t < el.wireT0) continue;
      var sProg = smootherstep(el.surfT0, el.surfT1, t);
      if (sProg <= 0.001) continue;
      var bloomT = el.isPetal ? 0.28 + 0.72 * smootherstep(el.surfT0, Math.min(DURATION, el.surfT1 + 1.6), t) : 1.0;

      gl.bindBuffer(gl.ARRAY_BUFFER, el.vbo);
      gl.vertexAttribPointer(locPF, 3, gl.FLOAT, false, 64, 0);
      gl.vertexAttribPointer(locPC, 3, gl.FLOAT, false, 64, 12);
      gl.vertexAttribPointer(locNF, 3, gl.FLOAT, false, 64, 24);
      gl.vertexAttribPointer(locNC, 3, gl.FLOAT, false, 64, 36);
      gl.vertexAttribPointer(locCol, 3, gl.FLOAT, false, 64, 48);
      gl.vertexAttribPointer(locEff, 1, gl.FLOAT, false, 64, 60);

      gl.uniform1f(uBloom, bloomT);
      gl.uniform1f(uSProg, sProg);
      gl.uniform1f(uSss, el.sss);
      gl.uniform1f(uSpec, el.spec);
      gl.uniform1f(uShiny, el.shiny);

      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, el.ibo);
      gl.drawElements(gl.TRIANGLES, el.indices.length, gl.UNSIGNED_SHORT, 0);

      if (sProg > 0.03 && sProg < 0.98) {
        for (var wi = 0; wi < el.wfSamples.length; wi++) {
          var sm = el.wfSamples[wi];
          var de = sProg * 1.03 - sm.effU;
          if (de > 0 && de < 0.04) {
            var Puse = bloomT < 0.999 ? null : el.P;
            var px = Puse ? el.P[sm.idx3] : (el.PClosed[sm.idx3] * (1 - bloomT) + el.P[sm.idx3] * bloomT);
            var py = Puse ? el.P[sm.idx3 + 1] : (el.PClosed[sm.idx3 + 1] * (1 - bloomT) + el.P[sm.idx3 + 1] * bloomT);
            var pz = Puse ? el.P[sm.idx3 + 2] : (el.PClosed[sm.idx3 + 2] * (1 - bloomT) + el.P[sm.idx3 + 2] * bloomT);
            wfParticles.push([px, py, pz, 1.0, 225 / 255, 165 / 255, 2.4]);
          }
        }
      }
    }
    gl.disableVertexAttribArray(locPF);
    gl.disableVertexAttribArray(locPC);
    gl.disableVertexAttribArray(locNF);
    gl.disableVertexAttribArray(locNC);
    gl.disableVertexAttribArray(locCol);
    gl.disableVertexAttribArray(locEff);

    /* Draw Papillae Spots (blended + depth tested) */
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(papProg);
    bindCamUniforms(papProg, camRot, camTarget, camDist, uFovX, uFovY);
    var pPF = gl.getAttribLocation(papProg, 'aPosFull');
    var pPC = gl.getAttribLocation(papProg, 'aPosClosed');
    var pUV = gl.getAttribLocation(papProg, 'aLocalUV');
    var pCo = gl.getAttribLocation(papProg, 'aCore');
    var pRi = gl.getAttribLocation(papProg, 'aRim');
    var pEf = gl.getAttribLocation(papProg, 'aEffU');
    gl.enableVertexAttribArray(pPF); gl.enableVertexAttribArray(pPC); gl.enableVertexAttribArray(pUV);
    gl.enableVertexAttribArray(pCo); gl.enableVertexAttribArray(pRi); gl.enableVertexAttribArray(pEf);
    var uPapBl = gl.getUniformLocation(papProg, 'uBloomT');
    var uPapSp = gl.getUniformLocation(papProg, 'uSProg');

    for (ei = 0; ei < elements.length; ei++) {
      el = elements[ei];
      if (!el.pbo || t < el.surfT0) continue;
      sProg = smootherstep(el.surfT0, el.surfT1, t);
      if (sProg <= 0.001) continue;
      bloomT = 0.28 + 0.72 * smootherstep(el.surfT0, Math.min(DURATION, el.surfT1 + 1.6), t);
      gl.bindBuffer(gl.ARRAY_BUFFER, el.pbo);
      gl.vertexAttribPointer(pPF, 3, gl.FLOAT, false, 60, 0);
      gl.vertexAttribPointer(pPC, 3, gl.FLOAT, false, 60, 12);
      gl.vertexAttribPointer(pUV, 2, gl.FLOAT, false, 60, 24);
      gl.vertexAttribPointer(pCo, 3, gl.FLOAT, false, 60, 32);
      gl.vertexAttribPointer(pRi, 3, gl.FLOAT, false, 60, 44);
      gl.vertexAttribPointer(pEf, 1, gl.FLOAT, false, 60, 56);
      gl.uniform1f(uPapBl, bloomT);
      gl.uniform1f(uPapSp, sProg);
      gl.drawArrays(gl.TRIANGLES, 0, el.papCount);
    }
    gl.disableVertexAttribArray(pPF); gl.disableVertexAttribArray(pPC); gl.disableVertexAttribArray(pUV);
    gl.disableVertexAttribArray(pCo); gl.disableVertexAttribArray(pRi); gl.disableVertexAttribArray(pEf);

    /* Draw Wireframe Isolines (additive + depth tested) */
    if (globalWireAlpha > 0.04) {
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      gl.useProgram(wireProg);
      bindCamUniforms(wireProg, camRot, camTarget, camDist, uFovX, uFovY);
      var wPF = gl.getAttribLocation(wireProg, 'aPosFull');
      var wPC = gl.getAttribLocation(wireProg, 'aPosClosed');
      var wAU = gl.getAttribLocation(wireProg, 'aU');
      gl.enableVertexAttribArray(wPF); gl.enableVertexAttribArray(wPC); gl.enableVertexAttribArray(wAU);
      var uWBl = gl.getUniformLocation(wireProg, 'uBloomT');
      var uWWP = gl.getUniformLocation(wireProg, 'uWProg');
      var uWWV = gl.getUniformLocation(wireProg, 'uWireVis');
      var uWWC = gl.getUniformLocation(wireProg, 'uWireColor');

      for (ei = 0; ei < elements.length; ei++) {
        el = elements[ei];
        if (t < el.wireT0) continue;
        var wProg = smootherstep(el.wireT0, el.wireT1, t);
        sProg = smootherstep(el.surfT0, el.surfT1, t);
        var wireVis = globalWireAlpha * (1.0 - 0.82 * smootherstep(0.60, 1.0, sProg));
        if (wProg <= 0.01 || wireVis <= 0.04) continue;
        bloomT = el.isPetal ? 0.28 + 0.72 * smootherstep(el.surfT0, Math.min(DURATION, el.surfT1 + 1.6), t) : 1.0;

        gl.bindBuffer(gl.ARRAY_BUFFER, el.wbo);
        gl.vertexAttribPointer(wPF, 3, gl.FLOAT, false, 28, 0);
        gl.vertexAttribPointer(wPC, 3, gl.FLOAT, false, 28, 12);
        gl.vertexAttribPointer(wAU, 1, gl.FLOAT, false, 28, 24);
        gl.uniform1f(uWBl, bloomT);
        gl.uniform1f(uWWP, wProg);
        gl.uniform1f(uWWV, wireVis);
        gl.uniform3fv(uWWC, el.wireColor);
        gl.drawArrays(gl.LINES, 0, el.wireVerts.length / 7);
      }
      gl.disableVertexAttribArray(wPF); gl.disableVertexAttribArray(wPC); gl.disableVertexAttribArray(wAU);
    }

    /* Draw Floating Ambient Pollen & Wavefront Particles */
    gl.disable(gl.DEPTH_TEST);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    var pData = [];
    function pushProjParticle(wx, wy, wz, cr, cg, cb, radPx) {
      var dx = wx - camTarget[0], dy = wy - camTarget[1], dz = wz - camTarget[2];
      var rx = camRot[0] * dx + camRot[1] * dy + camRot[2] * dz;
      var ry = camRot[3] * dx + camRot[4] * dy + camRot[5] * dz;
      var rz = camRot[6] * dx + camRot[7] * dy + camRot[8] * dz;
      var zDepth = Math.max(0.2, camDist - rz);
      var nx = (rx / zDepth) * uFovX;
      var ny = -0.06 + (ry / zDepth) * uFovY;
      pData.push(nx, ny, 0.0, cr, cg, cb, Math.max(2.0, radPx * 2.2 * baseScale * viewInfo.dpr * (4.5 / Math.max(2.5, zDepth))));
    }
    for (var ai = 0; ai < ambientPts.length; ai++) {
      var ap = ambientPts[ai];
      var ay = ap.y + 0.18 * t + 0.08 * Math.sin(t * 1.5 + ap.phase);
      ay = (((ay + 1.6) % 3.4 + 3.4) % 3.4) - 1.6;
      var ax = ap.x + 0.08 * Math.cos(t * 1.1 + ap.phase);
      var tw = clamp(0.4 + 0.6 * Math.sin(t * 2.8 + ap.phase), 0.05, 1.0);
      var radA = 1.5 + 2.5 * ap.mod3;
      /* BGR (95, 175, 235) -> RGB (235, 175, 95) */
      pushProjParticle(ax, ay, ap.z, (235 / 255) * tw, (175 / 255) * tw, (95 / 255) * tw, radA);
    }
    var wfLim = Math.min(200, wfParticles.length);
    for (var wfi = 0; wfi < wfLim; wfi++) {
      var wp = wfParticles[wfi];
      pushProjParticle(wp[0], wp[1], wp[2], wp[3], wp[4], wp[5], wp[6]);
    }
    if (pData.length) {
      gl.useProgram(ptProg);
      var lPP = gl.getAttribLocation(ptProg, 'aPos');
      var lPC = gl.getAttribLocation(ptProg, 'aCol');
      var lPS = gl.getAttribLocation(ptProg, 'aSize');
      gl.bindBuffer(gl.ARRAY_BUFFER, ptVbo);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pData), gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(lPP); gl.enableVertexAttribArray(lPC); gl.enableVertexAttribArray(lPS);
      gl.vertexAttribPointer(lPP, 3, gl.FLOAT, false, 28, 0);
      gl.vertexAttribPointer(lPC, 3, gl.FLOAT, false, 28, 12);
      gl.vertexAttribPointer(lPS, 1, gl.FLOAT, false, 28, 24);
      gl.drawArrays(gl.POINTS, 0, pData.length / 7);
      gl.disableVertexAttribArray(lPP); gl.disableVertexAttribArray(lPC); gl.disableVertexAttribArray(lPS);
    }

    /* Pass 2: Extract & Horizontal Gaussian Blur -> fbBlur1 */
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbBlur1);
    gl.viewport(0, 0, blurW, blurH);
    gl.useProgram(blurProg);
    var lBXY = gl.getAttribLocation(blurProg, 'aXY');
    gl.bindBuffer(gl.ARRAY_BUFFER, quadVbo);
    gl.enableVertexAttribArray(lBXY);
    gl.vertexAttribPointer(lBXY, 2, gl.FLOAT, false, 0, 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texScene);
    gl.uniform1i(gl.getUniformLocation(blurProg, 'uTex'), 0);
    gl.uniform1i(gl.getUniformLocation(blurProg, 'uExtract'), 1);
    gl.uniform2f(gl.getUniformLocation(blurProg, 'uStep'), 2.4 / fbW, 0.0);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    /* Pass 3: Vertical Gaussian Blur -> fbBlur2 */
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbBlur2);
    gl.bindTexture(gl.TEXTURE_2D, texBlur1);
    gl.uniform1i(gl.getUniformLocation(blurProg, 'uExtract'), 0);
    gl.uniform2f(gl.getUniformLocation(blurProg, 'uStep'), 0.0, 2.4 / fbH);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.disableVertexAttribArray(lBXY);

    /* Pass 4: Neon Purple Grade + Bloom -> Screen */
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, fbW, fbH);
    gl.useProgram(compProg);
    var lCXY = gl.getAttribLocation(compProg, 'aXY');
    gl.bindBuffer(gl.ARRAY_BUFFER, quadVbo);
    gl.enableVertexAttribArray(lCXY);
    gl.vertexAttribPointer(lCXY, 2, gl.FLOAT, false, 0, 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texScene);
    gl.uniform1i(gl.getUniformLocation(compProg, 'uScene'), 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, texBlur2);
    gl.uniform1i(gl.getUniformLocation(compProg, 'uBlur'), 1);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.disableVertexAttribArray(lCXY);

    /* Overlay exact Botanical HUD */
    drawHud(t);

    if (!settled && t >= DURATION - 0.15) revealControls();
    return true;
  }

  function replayBloom() {
    tSec = 0;
    settled = false;
    if (C && C.isCurrent()) C.phase('growing');
    [replayBtn, nextBtn].forEach(function (n) { if (n) n.setAttribute('hidden', ''); });
    BDAY.sfx.play('flip', { gain: 0.35 });
  }

  function mount(root, ctx) {
    var el = U().el, ui = BDAY.ui;
    C = ctx;
    if (!built) buildBouquet();

    glCanvas = el('canvas', {
      class: 'lily-gl',
      'aria-label': BDAY.t('lily.canvasAria') || '3D animated neon purple Oriental lily bouquet'
    });
    hudCanvas = el('canvas', { class: 'lily-hud', 'aria-hidden': 'true' });
    hudCtx = hudCanvas.getContext('2d');

    stageEl = el('div', { class: 'lily-stage' }, glCanvas, hudCanvas);
    root.appendChild(stageEl);

    initGL();

    nextBtn = ui.tape('lily.bringCake', 'bring-cake');
    replayBtn = ui.ghost('lily.replay', 'replay-lily');
    var acts = el('div', { class: 'lily-acts' }, nextBtn, replayBtn);
    ctx.dock.appendChild(acts);

    ctx.action('bring-cake', function () { ctx.next(); });
    ctx.action('replay-lily', replayBloom);
  }

  function enter(ctx) {
    var f = ctx.forward();
    if (f && nextBtn) {
      nextBtn.setAttribute('data-action', f.action);
      BDAY.ui.label(nextBtn, f.label);
    }
    tSec = ctx.reduced ? DURATION : 0;
    settled = false;
    [replayBtn, nextBtn].forEach(function (n) { if (n) n.setAttribute('hidden', ''); });

    BDAY.room.cue('black', { ms: ctx.reduced ? 180 : 600 });
    BDAY.ui.chrome.mode('on');
    ctx.phase('growing');
    layout();

    if (offFrame) { offFrame(); offFrame = null; }
    offFrame = ctx.frame(renderFrame);
    if (ctx.reduced) revealControls();
  }

  function resize() {
    if (C && C.isCurrent()) layout();
  }

  function exit() {
    if (offFrame) { offFrame(); offFrame = null; }
  }

  function reset() {
    if (offFrame) { offFrame(); offFrame = null; }
    tSec = 0;
    settled = false;
    [replayBtn, nextBtn].forEach(function (n) { if (n) n.setAttribute('hidden', ''); });
  }

  BDAY.scene('lily', {
    phases: ['growing', 'bloomed'],
    entry: { action: 'open-lily', label: 'lantern.toLily', via: 'dip' },
    mount: mount,
    enter: enter,
    resize: resize,
    exit: exit,
    reset: reset
  });
})(window.BDAY = window.BDAY || {});
