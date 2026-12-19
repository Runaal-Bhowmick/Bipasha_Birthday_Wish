/* js/scenes/seasons.js · scene 8 `seasons`: One tree · four seasons
   Faithful port of Argupta99/creative-code-reels/one-tree-four-seasons (Three.js r170):
   Code Sakura root growth wave, Winter -> Spring -> Summer -> Autumn -> Winter cycle,
   26k foliage blossoms/leaves, 22k bark sparks, stone & paper lanterns, stars, moon & bloom. */
(function (BDAY) {
  'use strict';

  var GROW = 6.2;
  var SEASONS_AT = [8.0, 13.6, 19.2, 24.8]; /* synced side-by-side to 28.05s seasons audio */
  var END_AT = 28.0;
  var PAL = {
    winter: ['#050a1e', '#24345e', '#3a4a70', '#9fb4e8'],
    spring: ['#0d0718', '#4a2448', '#4a3650', '#d9b8e0'],
    summer: ['#03100f', '#0e3a30', '#283c30', '#9ed8b8'],
    autumn: ['#110705', '#55220c', '#4a3022', '#ffc890']
  };
  var DEFAULT_NAMES = ['WINTER', 'SPRING', 'SUMMER', 'AUTUMN'];

  var C = null, canvasEl = null, finalEl = null, seasonEl = null, replayBtn = null, cakeBtn = null;
  var mods = null, modsPromise = null, modsFailed = false;
  var eng = null; /* Three.js runtime state created once per mount */
  var rafId = 0, running = false, finalShown = false, cakeShown = false, userOrbited = false;
  var S = SEASONS_AT.slice(), t0 = 0, pausedAt = 0;
  var sAudio = null, sAudioBlob = '', sAudioWanted = false, resumeMainOnExit = false;

  function sm(a, b, x) {
    var t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  }
  function seasonNames() {
    var cfg = BDAY.cfg && BDAY.cfg.ui && BDAY.cfg.ui.seasons;
    return cfg && Array.isArray(cfg.names) && cfg.names.length >= 4 ? cfg.names : DEFAULT_NAMES;
  }

  function loadThreeModules() {
    if (mods) return Promise.resolve(mods);
    if (modsPromise) return modsPromise;
    modsPromise = Promise.all([
      import('three'),
      import('three/addons/utils/BufferGeometryUtils.js'),
      import('three/addons/controls/OrbitControls.js'),
      import('three/addons/postprocessing/EffectComposer.js'),
      import('three/addons/postprocessing/RenderPass.js'),
      import('three/addons/postprocessing/UnrealBloomPass.js'),
      import('three/addons/postprocessing/ShaderPass.js'),
      import('three/addons/postprocessing/OutputPass.js')
    ]).then(function (arr) {
      mods = {
        THREE: arr[0],
        mergeGeometries: arr[1].mergeGeometries,
        OrbitControls: arr[2].OrbitControls,
        EffectComposer: arr[3].EffectComposer,
        RenderPass: arr[4].RenderPass,
        UnrealBloomPass: arr[5].UnrealBloomPass,
        ShaderPass: arr[6].ShaderPass,
        OutputPass: arr[7].OutputPass
      };
      return mods;
    }).catch(function (err) {
      modsFailed = true;
      BDAY.util.fault('scene:seasons', err);
      return null;
    });
    return modsPromise;
  }

  function buildEngine(M) {
    if (eng || !M || !canvasEl) return;
    var THREE = M.THREE, V3 = THREE.Vector3;
    var W = Math.max(1, window.innerWidth || 412);
    var H = Math.max(1, window.innerHeight || 860);

    var seed = 2026;
    function R() {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    }

    var renderer = new THREE.WebGLRenderer({ canvas: canvasEl, antialias: true });
    var dprCap = BDAY.perf ? BDAY.perf.dprCap() : 2;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
    renderer.setSize(W, H, false);
    var PX = renderer.getPixelRatio();

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(portraitFov(W, H), W / H, 0.1, 200);

    /* Shared lighting & season wavefront uniforms */
    var L = {
      uT: { value: 0 }, uSnow: { value: 1 }, uAmb: { value: new THREE.Color() }, uMoonCol: { value: new THREE.Color() },
      uMoonDir: { value: new V3(0.45, 0.75, -0.5).normalize() },
      uS: { value: new THREE.Vector4(1e6, 1e6, 1e6, 1e6) },
      uMaxD: { value: 1 }, uFront: { value: 0 }, uNeon: { value: 1 },
      uLan: { value: [new V3(), new V3(), new V3()] }, uLanI: { value: 1 },
      uFog: { value: new THREE.Color() }
    };

    var LIGHT = [
      'uniform vec3 uAmb, uMoonCol, uMoonDir, uLan[3], uFog;',
      'uniform float uLanI, uSnow, uT, uMaxD, uFront, uNeon; uniform vec4 uS;',
      'float front(float S){ return (uT - S) / 1.1 * uMaxD * 1.05; }',
      'float passedD(float S, float d){ return clamp((front(S) - d) * 1.5, 0.0, 1.0); }',
      'vec3 pulse(float d){',
      '  vec3 PC[4]; PC[0]=vec3(1.0,0.45,0.7); PC[1]=vec3(0.45,1.0,0.4); PC[2]=vec3(1.0,0.55,0.15); PC[3]=vec3(0.55,0.8,1.0);',
      '  vec3 g = vec3(0.0);',
      '  for (int i = 0; i < 4; i++) { float S = uS[i]; float on = step(S, uT) * (1.0 - smoothstep(S + 1.1, S + 1.5, uT)); g += PC[i] * exp(-abs(d - front(S)) * 2.2) * on; }',
      '  return g;',
      '}',
      'float snowB(float d){ return clamp(smoothstep(6.2, 7.2, uT) * (1.0 - passedD(uS.x, d)) + passedD(uS.w, d), 0.0, 1.0); }',
      'float snowG(){ return clamp(1.0 - smoothstep(uS.x + 0.3, uS.x + 1.8, uT) + smoothstep(uS.w + 0.6, uS.w + 2.6, uT), 0.0, 1.0); }',
      'vec3 shade(vec3 n, vec3 wp, vec3 base){',
      '  vec3 c = base * (uAmb + uMoonCol * max(dot(n, uMoonDir), 0.0));',
      '  for (int i = 0; i < 3; i++) { vec3 l = uLan[i] - wp; float d = length(l); c += base * vec3(1.0, 0.62, 0.3) * (0.35 + 0.65 * max(dot(n, l / d), 0.0)) * uLanI * 1.1 / (1.0 + d * d * 2.2); }',
      '  return c;',
      '}',
      'vec3 fogit(vec3 c, vec3 wp){ return mix(c, uFog, smoothstep(14.0, 40.0, length(wp - cameraPosition))); }'
    ].join('\n');

    /* Recursive tree geometry */
    var MAX = 6, segs = [], twigs = [], forks = [];
    function rotateAround(d, axis, ang) { return d.clone().applyAxisAngle(axis, ang).normalize(); }
    function perp(d, az) {
      var a = Math.abs(d.y) < 0.9 ? new V3(0, 1, 0) : new V3(1, 0, 0);
      var p1 = new V3().crossVectors(d, a).normalize(), p2 = new V3().crossVectors(d, p1).normalize();
      return p1.multiplyScalar(Math.cos(az)).addScaledVector(p2, Math.sin(az)).normalize();
    }
    function branch(p, dir, len, rad, depth, az0, d0) {
      if (d0 === undefined) d0 = 0;
      var n = depth === 0 ? 7 : depth < 3 ? 5 : 3;
      var cur = p.clone(), d = dir.clone(), r = rad;
      for (var i = 0; i < n; i++) {
        d.add(new V3((R() - 0.5) * 0.3, (R() - 0.5) * 0.12, (R() - 0.5) * 0.3)).normalize();
        if (depth >= 3) { d.y -= 0.05; d.normalize(); }
        var nx = cur.clone().addScaledVector(d, len / n);
        var r2 = r * (depth === 0 && i === 0 ? 0.72 : 0.95);
        var da = d0 + (i / n) * len, db = d0 + ((i + 1) / n) * len;
        segs.push({ a: cur.clone(), b: nx.clone(), ra: r, rb: r2, depth: depth, da: da, db: db });
        if (depth >= 2 && depth < MAX && i === Math.floor(n / 2) && R() < 0.75) {
          branch(nx, rotateAround(d, perp(d, R() * 6.28), 0.7 + R() * 0.3), len * 0.5, r2 * 0.6, depth + 2, 0, db);
        }
        if (depth >= MAX - 1 && i >= n - 2) twigs.push({ p: nx.clone(), d: d.clone(), depth: depth, dist: db });
        cur = nx; r = r2;
      }
      if (depth >= MAX) { twigs.push({ p: cur.clone(), d: d.clone(), depth: depth, dist: d0 + len }); return; }
      forks.push({ p: cur.clone(), depth: depth, dist: d0 + len });
      var k = depth === 0 ? 3 : R() < 0.35 ? 3 : 2;
      for (var j = 0; j < k; j++) {
        var az = az0 + (j / k) * 6.283 + (R() - 0.5) * 0.7;
        var ang = depth === 0 ? 0.62 + R() * 0.15 : 0.38 + R() * 0.32;
        var cd = rotateAround(d, perp(d, az), ang);
        cd.y *= depth < 2 ? 1.0 : 0.82; cd.normalize();
        branch(cur, cd, len * (depth === 0 ? 0.95 : 0.74 + R() * 0.12), r * (k === 3 ? 0.66 : 0.76), depth + 1, az + 1.3, d0 + len);
      }
    }
    branch(new V3(0, 0, 0), new V3(0.04, 1, 0.02).normalize(), 1.75, 0.27, 0, 0.4, 0);

    /* Fit tree proportion */
    (function () {
      var box = new THREE.Box3(), k0 = new THREE.Box3();
      segs.forEach(function (g) {
        if (g.depth >= 3) { box.expandByPoint(g.a); box.expandByPoint(g.b); }
        k0.expandByPoint(g.a); k0.expandByPoint(g.b);
      });
      var size = k0.getSize(new V3()), k = 4.1 / size.y;
      var c = box.getCenter(new V3()).multiplyScalar(k);
      var fit = function (v) { return v.multiplyScalar(k).sub(new V3(c.x * 0.35, 0, c.z * 0.35)); };
      segs.forEach(function (g) {
        g.da *= k; g.db *= k; fit(g.a); fit(g.b);
        g.ra = Math.max(g.ra * k * 1.35, 0.008); g.rb = Math.max(g.rb * k * 1.35, 0.006);
      });
      twigs.forEach(function (g) { fit(g.p); g.dist *= k; });
      forks.forEach(function (g) { fit(g.p); g.dist *= k; });
    })();

    var bark = [];
    function withDist(g, f) {
      var ys = g.userData.y0, n = g.attributes.position.count, a = new Float32Array(n);
      for (var i = 0; i < n; i++) a[i] = f(ys ? ys[i] : 0);
      g.setAttribute('aDist', new THREE.BufferAttribute(a, 1));
      return g.toNonIndexed();
    }
    var up = new V3(0, 1, 0);
    segs.forEach(function (s) {
      var dir = new V3().subVectors(s.b, s.a), l = dir.length();
      dir.normalize();
      var radial = s.depth < 2 ? 10 : s.depth < 4 ? 7 : 5;
      var c = new THREE.CylinderGeometry(s.rb, s.ra, l, radial, 1, true);
      c.userData.y0 = c.attributes.position.array.filter(function (_, i) { return i % 3 === 1; });
      c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, dir));
      c.translate((s.a.x + s.b.x) / 2, (s.a.y + s.b.y) / 2, (s.a.z + s.b.z) / 2);
      bark.push(withDist(c, function (y) { return s.da + (y / l + 0.5) * (s.db - s.da); }));
      if (s.depth < 5) {
        var j = new THREE.SphereGeometry(s.ra, radial, 5);
        j.translate(s.a.x, s.a.y, s.a.z);
        bark.push(withDist(j, function () { return s.da; }));
      }
    });
    for (var ri = 0; ri < 6; ri++) {
      var ra = (ri / 6) * 6.283 + R() * 0.5, rd = new V3(Math.cos(ra), -0.45, Math.sin(ra)).normalize();
      var rc = new THREE.CylinderGeometry(0.015, 0.085, 0.5, 7, 1, true);
      rc.userData.y0 = rc.attributes.position.array.filter(function (_, i) { return i % 3 === 1; });
      rc.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, rd));
      rc.translate(segs[0].a.x + rd.x * 0.2, 0.1 + rd.y * 0.2, segs[0].a.z + rd.z * 0.2);
      bark.push(withDist(rc, function (y) { return (y / 0.5 + 0.5) * 0.35; }));
    }
    var barkGeo = M.mergeGeometries(bark.map(function (g) { g.deleteAttribute('uv'); return g; }));
    var MAXD = segs.reduce(function (m, g) { return g.db > m ? g.db : m; }, 1);
    L.uMaxD.value = MAXD;

    var barkMat = new THREE.ShaderMaterial({
      uniforms: L,
      vertexShader: 'attribute float aDist; varying float vDist; varying vec3 vN, vW; void main(){ vDist = aDist; vN = normalize(normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: LIGHT + '\nvarying vec3 vN, vW; varying float vDist;\n' +
        'float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }\n' +
        'void main(){ if (vDist > uFront) discard;\n' +
        '  vec3 n = normalize(vN);\n' +
        '  float grain = 0.75 + 0.25 * sin(vW.y * 40.0 + sin(vW.x * 30.0) * 2.0 + h(floor(vW * 60.0)) * 1.5);\n' +
        '  vec3 base = vec3(0.2, 0.135, 0.11) * grain;\n' +
        '  float snow = snowB(vDist) * smoothstep(0.25, 0.7, n.y);\n' +
        '  base = mix(base, vec3(0.86, 0.9, 1.0), snow);\n' +
        '  vec3 c = shade(n, vW, base);\n' +
        '  float fres = pow(1.0 - abs(dot(n, normalize(cameraPosition - vW))), 2.0);\n' +
        '  vec3 neon = vec3(0.1, 0.85, 0.36) * (0.12 + 1.1 * fres);\n' +
        '  c = mix(c, neon, uNeon * 0.88);\n' +
        '  c += vec3(0.6, 1.0, 0.7) * exp(-(uFront - vDist) * 6.0) * 1.6 * uNeon;\n' +
        '  c += pulse(vDist) * (0.4 + 0.9 * fres) * 0.9;\n' +
        '  gl_FragColor = vec4(fogit(c, vW), 1.0); }'
    });
    scene.add(new THREE.Mesh(barkGeo, barkMat));

    /* Foliage: 26k blossoms -> leaves -> autumn red/orange -> falling winter */
    var FN = 26000, fpos = new Float32Array(FN * 3), frnd = new Float32Array(FN * 4), fdist = new Float32Array(FN);
    for (var fi = 0; fi < FN; fi++) {
      var tw = twigs[Math.floor(R() * twigs.length)];
      var fo = new V3(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(0.34);
      fo.y = Math.abs(fo.y) * 0.55 + fo.y * 0.25;
      fpos.set([tw.p.x + fo.x, tw.p.y + fo.y, tw.p.z + fo.z], fi * 3);
      frnd.set([R(), R(), R(), R()], fi * 4);
      fdist[fi] = tw.dist + 0.05;
    }
    var fg = new THREE.InstancedBufferGeometry();
    fg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3));
    fg.setIndex([0, 1, 2, 0, 2, 3]);
    fg.setAttribute('aPos', new THREE.InstancedBufferAttribute(fpos, 3));
    fg.setAttribute('aR', new THREE.InstancedBufferAttribute(frnd, 4));
    fg.setAttribute('aDist', new THREE.InstancedBufferAttribute(fdist, 1));
    fg.instanceCount = FN;

    var folUniforms = Object.assign({}, L, { uGrow: { value: 0 }, uLeaf: { value: 0 }, uAut: { value: 0 } });
    var fmat = new THREE.ShaderMaterial({
      uniforms: folUniforms, transparent: false, side: THREE.DoubleSide,
      vertexShader: LIGHT + '\nuniform float uGrow, uLeaf, uAut; attribute vec3 aPos; attribute vec4 aR; attribute float aDist;\n' +
        'varying vec2 vQ; varying float vLf, vAu, vRnd, vAlpha; varying vec3 vW, vPulse;\n' +
        'void main(){\n' +
        '  float yk = 1.1 * aDist / (uMaxD * 1.05);\n' +
        '  float grow = smoothstep(0.0, 1.0, (uT - uS.x - yk - aR.x * 0.3) / 0.4);\n' +
        '  vLf = smoothstep(0.0, 1.0, (uT - uS.y - yk - aR.y * 0.25) / 0.35);\n' +
        '  vAu = smoothstep(0.0, 1.0, (uT - uS.z - yk - aR.z * 0.25) / 0.35);\n' +
        '  vPulse = pulse(aDist); float vScan = length(vPulse) * 0.6;\n' +
        '  vRnd = aR.w;\n' +
        '  vec3 p = aPos;\n' +
        '  p.x += sin(uT * 1.3 + aPos.y * 2.0 + aR.x * 6.0) * 0.015; p.z += cos(uT * 1.1 + aPos.x * 2.0) * 0.015;\n' +
        '  float tf = aR.y < 0.12 ? uS.z + 1.3 + aR.x * 3.0 : uS.w + yk + aR.y * 0.5;\n' +
        '  float ft = max(0.0, uT - tf);\n' +
        '  float drop = 0.8 * ft * ft + 0.4 * ft;\n' +
        '  float land = min(drop, p.y - 0.03);\n' +
        '  p.y -= land; p.x += sin(ft * 2.2 + aR.z * 6.0) * 0.35 * min(ft, 1.5); p.z += cos(ft * 1.7 + aR.w * 6.0) * 0.25 * min(ft, 1.5);\n' +
        '  float onGround = step(p.y - 0.031, 0.0) * step(0.001, ft);\n' +
        '  vAlpha = 1.0 - smoothstep(24.7, 26.2, uT) * onGround;\n' +
        '  float size = mix(0.072, 0.085, vLf) * (0.75 + 0.5 * aR.w) * grow;\n' +
        '  float rot = aR.z * 6.283 + ft * 3.0 * (1.0 - onGround);\n' +
        '  vec2 q = position.xy; q = mat2(cos(rot), -sin(rot), sin(rot), cos(rot)) * q;\n' +
        '  p += normalize(p - vec3(0.0, 2.2, 0.0) + 1e-3) * vScan * 0.09;\n' +
        '  vQ = position.xy * 2.0;\n' +
        '  if (onGround > 0.5) p += vec3(q.x, 0.0, q.y) * size * 1.2;\n' +
        '  vec4 mv = viewMatrix * vec4(p, 1.0);\n' +
        '  if (onGround < 0.5) mv.xy += q * size;\n' +
        '  vW = p; gl_Position = projectionMatrix * mv;\n' +
        '  if (grow < 0.01 || vAlpha < 0.02) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);\n' +
        '}',
      fragmentShader: LIGHT + '\nvarying vec2 vQ; varying float vLf, vAu, vRnd, vAlpha; varying vec3 vW, vPulse;\n' +
        'void main(){\n' +
        '  float r = length(vQ), th = atan(vQ.y, vQ.x);\n' +
        '  float pet = 0.6 + 0.4 * pow(abs(cos(2.5 * th)), 0.7);\n' +
        '  float mB = smoothstep(pet, pet - 0.1, r) * step(0.08, abs(sin(2.5 * th + 1.5708)) + r);\n' +
        '  float w = 0.62 * sqrt(max(1.0 - vQ.y * vQ.y, 0.0)) * (1.0 - 0.25 * vQ.y);\n' +
        '  float mL = smoothstep(0.0, 0.07, w - abs(vQ.x));\n' +
        '  float m = mix(mB, mL, vLf); if (m < 0.5) discard;\n' +
        '  vec3 pink = mix(vec3(1.0, 0.62, 0.76), vec3(1.0, 0.86, 0.92), vRnd);\n' +
        '  pink = mix(vec3(0.95, 0.4, 0.55), pink, smoothstep(0.08, 0.35, r));\n' +
        '  vec3 green = mix(vec3(0.12, 0.34, 0.1), vec3(0.3, 0.55, 0.16), vRnd) * (0.85 + 0.3 * step(0.06, abs(vQ.x)));\n' +
        '  vec3 aut = vRnd < 0.33 ? vec3(0.95, 0.3, 0.06) : vRnd < 0.66 ? vec3(0.8, 0.1, 0.05) : vec3(1.0, 0.62, 0.1);\n' +
        '  vec3 base = mix(mix(pink, green, vLf), aut, vAu);\n' +
        '  vec3 c = shade(normalize(vec3(0.2, 0.9, 0.3)), vW, base) + base * 0.18 * (1.0 - vLf * 0.6);\n' +
        '  c += base * 0.2 * (1.0 - vLf) * (1.0 - vAu);\n' +
        '  c += vPulse * 0.3 + base * length(vPulse) * 0.25;\n' +
        '  gl_FragColor = vec4(fogit(c, vW), 1.0);\n' +
        '}'
    });
    var foliage = new THREE.Mesh(fg, fmat); foliage.frustumCulled = false; scene.add(foliage);

    /* Ground, stones & stone lantern */
    var groundUniforms = Object.assign({}, L, { uPet: { value: 0 }, uLit: { value: 0 } });
    var ground = new THREE.Mesh(new THREE.CircleGeometry(60, 96).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      uniforms: groundUniforms,
      vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: LIGHT + '\nuniform float uPet, uLit; varying vec3 vW;\n' +
        'float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }\n' +
        'float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }\n' +
        'void main(){\n' +
        '  float d = length(vW.xz);\n' +
        '  vec3 grass = vec3(0.07, 0.12, 0.06) * (0.7 + 0.6 * n2(vW.xz * 3.0)) + vec3(0.02, 0.03, 0.0) * n2(vW.xz * 0.4);\n' +
        '  float near = smoothstep(4.5, 1.0, d);\n' +
        '  float spk = step(0.82, h(floor(vW.xz * 22.0)));\n' +
        '  vec3 c = mix(grass, vec3(1.0, 0.7, 0.8), spk * uPet * near * 0.9);\n' +
        '  float lit = step(0.55, n2(vW.xz * 9.0) + near * 0.25) * near;\n' +
        '  c = mix(c, mix(vec3(0.75, 0.22, 0.05), vec3(0.9, 0.5, 0.08), h(floor(vW.xz * 18.0))), lit * uLit);\n' +
        '  float sn = snowG() * (0.9 + 0.1 * n2(vW.xz * 2.0));\n' +
        '  c = mix(c, vec3(0.78, 0.83, 0.95) * (0.92 + 0.08 * n2(vW.xz * 6.0)), sn);\n' +
        '  c = shade(vec3(0, 1, 0), vW, c) * (1.0 - 0.45 * smoothstep(1.6, 0.0, length(vW.xz - vec2(0.15, 0.2))) * (1.0 - snowG() * 0.5));\n' +
        '  gl_FragColor = vec4(fogit(c, vW), 1.0);\n' +
        '}'
    }));
    scene.add(ground);

    var stoneMat = new THREE.ShaderMaterial({
      uniforms: L,
      vertexShader: 'varying vec3 vN, vW; void main(){ vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: LIGHT + '\nvarying vec3 vN, vW; void main(){ vec3 n = normalize(vN); vec3 b = mix(vec3(0.26, 0.26, 0.27), vec3(0.86, 0.9, 1.0), snowG() * smoothstep(0.45, 0.8, n.y)); gl_FragColor = vec4(fogit(shade(n, vW, b), vW), 1.0); }'
    });
    var glowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.6, 0.26).multiplyScalar(2.4), toneMapped: false });
    var toro = new THREE.Group(); scene.add(toro); toro.position.set(-1.75, 0, 1.5);
    function part(g, y, m) { var o = new THREE.Mesh(g, m || stoneMat); o.position.y = y; toro.add(o); return o; }
    part(new THREE.CylinderGeometry(0.26, 0.3, 0.12, 8), 0.06);
    part(new THREE.CylinderGeometry(0.075, 0.09, 0.5, 8), 0.37);
    part(new THREE.BoxGeometry(0.42, 0.07, 0.42), 0.655);
    part(new THREE.BoxGeometry(0.3, 0.24, 0.3), 0.81);
    part(new THREE.BoxGeometry(0.16, 0.14, 0.32), 0.81, glowMat);
    part(new THREE.BoxGeometry(0.32, 0.14, 0.16), 0.81, glowMat);
    var roof = part(new THREE.ConeGeometry(0.38, 0.22, 4), 1.04); roof.rotation.y = Math.PI / 4;
    part(new THREE.SphereGeometry(0.05, 8, 6), 1.18);

    [[0.9, 1.25, 0.32], [1.35, 0.6, 0.22], [-0.8, 2.0, 0.2], [0.35, 1.9, 0.15], [-2.4, 0.6, 0.26]].forEach(function (stSpec) {
      var st = new THREE.Mesh(new THREE.DodecahedronGeometry(stSpec[2], 0), stoneMat);
      st.scale.y = 0.55; st.position.set(stSpec[0], stSpec[2] * 0.25, stSpec[1]); st.rotation.y = stSpec[0] * 3;
      scene.add(st);
    });

    /* Hanging paper lanterns */
    var hangs = forks.filter(function (f) { return f.depth >= 2 && f.depth <= 3 && f.p.y > 1.35 && f.p.y < 2.1; }).sort(function (a, b) { return a.p.x - b.p.x; });
    var picks = [hangs[0], hangs[hangs.length - 1]].filter(Boolean), hangObjs = [];
    var lanPos = [toro.position.clone().setY(0.81)];
    picks.forEach(function (f) {
      var top = f.p.clone(), bot = top.clone().setY(top.y - 0.42);
      var line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([top, bot]), new THREE.LineBasicMaterial({ color: 0x1a1210 }));
      scene.add(line);
      var lan = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.2, 14), glowMat);
      lan.position.copy(bot).setY(bot.y - 0.1); scene.add(lan);
      var cap = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.03, 10), new THREE.MeshBasicMaterial({ color: 0x140d0a }));
      cap.position.copy(bot); scene.add(cap);
      hangObjs.push({ objs: [line, lan, cap], dist: f.dist, i: lanPos.length });
      lanPos.push(lan.position.clone());
    });
    while (lanPos.length < 3) lanPos.push(new V3(0, -50, 0));
    lanPos.forEach(function (p, i) { L.uLan.value[i].copy(p); });
    var FAR = new V3(0, -50, 0);

    /* Sky with stars & moon */
    var SKY = { uZen: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uMoon: { value: new V3(0.36, 0.42, -0.83).normalize() } };
    var sky = new THREE.Mesh(new THREE.SphereGeometry(80, 48, 24), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, uniforms: Object.assign({}, SKY, { uT: L.uT }),
      vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = (projectionMatrix * modelViewMatrix * vec4(position, 1.0)).xyww; }',
      fragmentShader: 'uniform vec3 uZen, uHor, uMoon; uniform float uT; varying vec3 vD;\n' +
        'float h(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }\n' +
        'void main(){ vec3 d = normalize(vD); float y = max(d.y, 0.0);\n' +
        '  vec3 c = mix(uHor, uZen, pow(smoothstep(-0.05, 0.75, y), 0.7));\n' +
        '  vec3 g = d * 260.0, cell = floor(g); float r = h(cell);\n' +
        '  c += step(0.994, r) * smoothstep(0.5, 0.0, length(fract(g) - 0.5)) * (0.6 + 2.0 * h(cell + 3.0)) * (0.6 + 0.4 * sin(uT * 3.0 + r * 50.0)) * smoothstep(0.02, 0.25, y);\n' +
        '  float md = dot(d, uMoon);\n' +
        '  c += vec3(1.0, 0.96, 0.88) * smoothstep(0.99955, 0.99963, md) * 1.5 + vec3(0.6, 0.7, 1.0) * (pow(max(md, 0.0), 900.0) * 0.35 + pow(max(md, 0.0), 20.0) * 0.08);\n' +
        '  gl_FragColor = vec4(c, 1.0); }'
    }));
    scene.add(sky);

    /* Seasonal particles: snow, petals, fireflies, falling leaves */
    var PN = 4000, pp = new Float32Array(PN * 3), pr = new Float32Array(PN * 4);
    for (var pi = 0; pi < PN; pi++) {
      pp.set([(R() - 0.5) * 12, R() * 7, (R() - 0.5) * 9], pi * 3);
      pr.set([R(), R(), R(), Math.floor(R() * 4)], pi * 4);
    }
    var pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
    pg.setAttribute('aR', new THREE.BufferAttribute(pr, 4));
    var PW = { uW: { value: new THREE.Vector4() }, uPx: { value: PX } };
    var parts = new THREE.Points(pg, new THREE.ShaderMaterial({
      uniforms: Object.assign({}, PW, { uT: L.uT }), transparent: true, depthWrite: false,
      vertexShader: 'uniform float uT, uPx; uniform vec4 uW; attribute vec4 aR; varying vec3 vC; varying float vA, vGlow;\n' +
        'void main(){\n' +
        '  int k = int(aR.w + 0.5); vec3 p = position; float w; float sz;\n' +
        '  if (k == 0) { p.y = mod(p.y - uT * (0.45 + aR.x * 0.35), 7.0); p.x += sin(uT * 0.8 + aR.y * 20.0) * 0.4; w = uW.x; vC = vec3(0.92, 0.95, 1.0); sz = 2.2 + aR.y * 2.0; vGlow = 0.0; }\n' +
        '  else if (k == 1) { p = vec3(p.x * 0.4, 1.8 + p.y * 0.4, p.z * 0.35); p.y = mod(p.y - uT * (0.3 + aR.x * 0.2), 4.6); p.x += sin(uT * 1.3 + aR.y * 20.0) * 0.6 + uT * 0.05; w = uW.y; vC = vec3(1.0, 0.7, 0.82); sz = 2.6 + aR.y * 1.6; vGlow = 0.0; }\n' +
        '  else if (k == 2) { p = vec3(p.x * 0.6, 0.3 + p.y * 0.4, p.z * 0.6); p += vec3(sin(uT * 0.5 + aR.x * 30.0), sin(uT * 0.7 + aR.y * 30.0) * 0.4, cos(uT * 0.6 + aR.z * 30.0)) * 0.5;\n' +
        '    w = uW.z * pow(max(0.0, sin(uT * (1.0 + aR.x * 1.5) + aR.y * 40.0)), 2.0); vC = vec3(0.85, 1.0, 0.45) * 4.0; sz = 3.0 + aR.y * 2.0; vGlow = 1.0; }\n' +
        '  else { p = vec3(p.x * 0.45, 1.6 + p.y * 0.45, p.z * 0.4); p.y = mod(p.y - uT * (0.4 + aR.x * 0.3), 4.8); p.x += sin(uT * 1.6 + aR.y * 20.0) * 0.7; w = uW.w;\n' +
        '    vC = aR.x < 0.5 ? vec3(0.9, 0.3, 0.06) : vec3(1.0, 0.6, 0.1); sz = 3.2 + aR.y * 2.0; vGlow = 0.0; }\n' +
        '  vA = w; vec4 mv = viewMatrix * vec4(p, 1.0); gl_PointSize = sz * uPx * 6.0 / -mv.z; gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'varying vec3 vC; varying float vA, vGlow; void main(){ float d = length(gl_PointCoord - 0.5); float m = vGlow > 0.5 ? pow(smoothstep(0.5, 0.0, d), 2.0) : smoothstep(0.5, 0.3, d); if (vA * m < 0.01) discard; gl_FragColor = vec4(vC, vA * m); }'
    }));
    parts.frustumCulled = false; scene.add(parts);

    /* Branch sparks (22k) */
    var GN = 22000, gpos = new Float32Array(GN * 3), gd = new Float32Array(GN * 2);
    for (var gi = 0; gi < GN; gi++) {
      var sg = segs[Math.floor(Math.pow(R(), 0.8) * segs.length)], gu = R();
      var gp = sg.a.clone().lerp(sg.b, gu).add(new V3(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(sg.ra * 2.2 + 0.03));
      gpos.set([gp.x, gp.y, gp.z], gi * 3);
      gd.set([sg.da + (sg.db - sg.da) * gu, R()], gi * 2);
    }
    var gg = new THREE.BufferGeometry();
    gg.setAttribute('position', new THREE.BufferAttribute(gpos, 3));
    gg.setAttribute('aD', new THREE.BufferAttribute(gd, 2));
    var sparks = new THREE.Points(gg, new THREE.ShaderMaterial({
      uniforms: Object.assign({}, L, { uPx: { value: PX } }),
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: LIGHT + '\nuniform float uPx; attribute vec2 aD; varying vec3 vC;\n' +
        'void main(){\n' +
        '  float age = uFront - aD.x;\n' +
        '  float g = step(0.0, age) * (exp(-age * 1.6) * 1.4 + 0.22) * uNeon;\n' +
        '  vec3 p = position + vec3(0.0, max(age, 0.0) * 0.04, 0.0);\n' +
        '  vC = vec3(0.3, 1.0, 0.55) * g * (0.6 + 0.4 * sin(uT * 9.0 + aD.y * 60.0)) + pulse(aD.x) * 0.8;\n' +
        '  vec4 mv = viewMatrix * vec4(p, 1.0);\n' +
        '  gl_PointSize = (1.6 + aD.y * 2.4) * uPx * 6.0 / -mv.z; gl_Position = projectionMatrix * mv;\n' +
        '  if (dot(vC, vC) < 0.0004) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);\n' +
        '}',
      fragmentShader: 'varying vec3 vC; void main(){ float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vC * pow(smoothstep(0.5, 0.0, d), 1.5), 1.0); }'
    }));
    sparks.frustumCulled = false; scene.add(sparks);

    /* Postprocessing: UnrealBloom + vignette/grain + OutputPass */
    var composer = new M.EffectComposer(renderer);
    composer.setPixelRatio(PX);
    composer.setSize(W, H);
    composer.addPass(new M.RenderPass(scene, camera));
    var bloom = new M.UnrealBloomPass(new THREE.Vector2(W, H), 0.55, 0.5, 0.8);
    composer.addPass(bloom);
    var lens = new M.ShaderPass({
      uniforms: { tDiffuse: { value: null }, uT: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform sampler2D tDiffuse; uniform float uT; varying vec2 vUv; float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + uT) * 43758.5453); }\n' +
        'void main(){ vec4 c = texture2D(tDiffuse, vUv); vec2 q = vUv - 0.5; c.rgb *= 1.0 - dot(q, q) * 0.8; c.rgb += (h(vUv * 900.0) - 0.5) * 0.01; gl_FragColor = c; }'
    });
    composer.addPass(lens);
    composer.addPass(new M.OutputPass());

    /* OrbitControls (yields smoothly if user drags; otherwise runs cinematic choreography) */
    var controls = new M.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.autoRotate = false;
    controls.minDistance = 3;
    controls.maxDistance = 24;
    controls.maxPolarAngle = Math.PI * 0.53;
    controls.addEventListener('start', function () { userOrbited = true; });

    var palCols = {};
    Object.keys(PAL).forEach(function (k) {
      palCols[k] = PAL[k].map(function (hex) { return new THREE.Color(hex); });
    });

    eng = {
      THREE: THREE, renderer: renderer, scene: scene, camera: camera, controls: controls,
      composer: composer, bloom: bloom, lens: lens, L: L, PW: PW, SKY: SKY,
      ground: ground, hangObjs: hangObjs, lanPos: lanPos, FAR: FAR, MAXD: MAXD,
      palCols: palCols
    };
    resetCamera();
    resizeEngine();
  }

  function portraitFov(W, H) {
    var aspect = W / Math.max(1, H);
    return aspect < 0.72 ? Math.min(49, 38 * Math.pow(0.72 / Math.max(0.42, aspect), 0.34)) : 38;
  }

  /* Choreographed cinematic camera shots (close-up roots -> crane up -> spring blossom close-up
     -> sakura pullback -> summer fireflies close-up -> autumn leaves close-up -> winter finale) */
  var CAM_SHOTS = [
    { t: 0.0,  az: -0.25, el:  0.08, dist: 3.9,  tx:  0.00, ty: 0.35, tz: 0.00 }, /* 1. Roots emergence close-up */
    { t: 2.2,  az: -0.28, el:  0.04, dist: 5.2,  tx:  0.00, ty: 1.05, tz: 0.00 }, /* Rising along trunk */
    { t: 6.4,  az: -0.32, el: -0.03, dist: 11.8, tx:  0.00, ty: 2.15, tz: 0.00 }, /* 2. Wide Winter + lantern + moon */
    { t: 8.2,  az: -0.22, el: -0.04, dist: 10.6, tx:  0.05, ty: 2.25, tz: 0.00 }, /* Spring wave starts rising */
    { t: 10.4, az:  0.18, el: -0.10, dist: 4.5,  tx:  0.10, ty: 2.85, tz: 0.20 }, /* 3. Intimate sakura blossom close-up */
    { t: 13.4, az:  0.40, el: -0.02, dist: 11.2, tx:  0.00, ty: 2.25, tz: 0.00 }, /* 4. Full sakura canopy panorama */
    { t: 16.4, az: -0.14, el: -0.06, dist: 5.2,  tx: -0.25, ty: 2.45, tz: 0.25 }, /* 5. Summer leaves + fireflies close-up */
    { t: 18.8, az: -0.44, el: -0.05, dist: 6.2,  tx: -0.10, ty: 2.35, tz: 0.15 }, /* Sweep across lanterns */
    { t: 21.0, az: -0.58, el: -0.04, dist: 4.7,  tx:  0.15, ty: 2.65, tz: 0.10 }, /* 6. Autumn crimson & amber close-up */
    { t: 24.4, az: -0.36, el: -0.02, dist: 11.8, tx: -0.05, ty: 2.15, tz: 0.00 }, /* 7. Pull-back showing leaf carpet */
    { t: 28.0, az: -0.30, el: -0.02, dist: 12.2, tx: -0.05, ty: 2.25, tz: 0.00 }  /* Hero snowy Winter + December title */
  ];

  function evalCinematicCam(t) {
    var n = CAM_SHOTS.length;
    if (t <= CAM_SHOTS[0].t) return CAM_SHOTS[0];
    if (t >= CAM_SHOTS[n - 1].t) {
      var last = CAM_SHOTS[n - 1];
      return { az: last.az + (t - last.t) * 0.04, el: last.el, dist: last.dist, tx: last.tx, ty: last.ty, tz: last.tz };
    }
    for (var i = 0; i < n - 1; i++) {
      var a = CAM_SHOTS[i], b = CAM_SHOTS[i + 1];
      if (t >= a.t && t <= b.t) {
        var u = sm(a.t, b.t, t);
        return {
          az: a.az + (b.az - a.az) * u,
          el: a.el + (b.el - a.el) * u,
          dist: a.dist + (b.dist - a.dist) * u,
          tx: a.tx + (b.tx - a.tx) * u,
          ty: a.ty + (b.ty - a.ty) * u,
          tz: a.tz + (b.tz - a.tz) * u
        };
      }
    }
    return CAM_SHOTS[n - 1];
  }

  function applyCamPose(p) {
    if (!eng) return;
    var cosEl = Math.cos(p.el);
    eng.controls.target.set(p.tx, p.ty, p.tz);
    eng.camera.position.set(
      p.tx + p.dist * cosEl * Math.sin(p.az),
      p.ty + p.dist * Math.sin(p.el),
      p.tz + p.dist * cosEl * Math.cos(p.az)
    );
  }

  function resetCamera() {
    if (!eng) return;
    userOrbited = false;
    eng.controls.autoRotate = false;
    applyCamPose(evalCinematicCam(0));
    eng.controls.update();
  }

  function resizeEngine() {
    if (!eng) return;
    var W = Math.max(1, window.innerWidth || 412), H = Math.max(1, window.innerHeight || 860);
    eng.camera.fov = portraitFov(W, H);
    eng.camera.aspect = W / H;
    eng.camera.updateProjectionMatrix();
    eng.renderer.setSize(W, H, false);
    eng.composer.setSize(W, H);
    eng.bloom.resolution.set(W, H);
  }

  function nowSec() { return (performance.now() - t0) / 1000; }

  function seasonSrc() {
    var m = BDAY.cfg && BDAY.cfg.music;
    return (m && m.seasonsSrc) || '';
  }

  function seasonVol() {
    var m = BDAY.cfg && BDAY.cfg.music;
    return m && typeof m.volume === 'number' ? m.volume : 0.9;
  }

  function initSeasonAudio() {
    if (sAudio) return;
    var src = seasonSrc();
    if (!src) return;
    try {
      sAudio = new Audio();
      sAudio.preload = 'auto';
      sAudio.loop = false;
      sAudio.setAttribute('playsinline', '');
      sAudio.setAttribute('hidden', '');
      sAudio.setAttribute('aria-hidden', 'true');
      sAudio.src = src;
      sAudio.addEventListener('error', function () {
        if (sAudioBlob && sAudio.src === sAudioBlob) {
          sAudioBlob = '';
          sAudio.src = src;
          sAudio.load();
        }
      });
      sAudio.addEventListener('ended', function () {
        sAudioWanted = false;
      });
      document.body.appendChild(sAudio);
      var unlockSA = function () {
        if (!sAudio || sAudioWanted || !sAudio.paused) return;
        try {
          sAudio.muted = true;
          var pr = sAudio.play();
          sAudio.pause();
          sAudio.muted = false;
          if (pr && typeof pr.catch === 'function') pr.catch(function () { if (sAudio) sAudio.muted = false; });
        } catch (e) { if (sAudio) sAudio.muted = false; }
      };
      document.addEventListener('pointerdown', unlockSA, { once: true, capture: true });
      document.addEventListener('keydown', unlockSA, { once: true, capture: true });
      if (!BDAY.env.file && typeof window.fetch === 'function' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
        fetch(src).then(function (r) { return r && r.ok ? r.blob() : null; }).then(function (blob) {
          if (!blob || !blob.size || !sAudio) return;
          sAudioBlob = URL.createObjectURL(blob);
          if (sAudio.paused && !sAudioWanted) {
            sAudio.src = sAudioBlob;
            sAudio.load();
          }
        }).catch(function () {});
      }
    } catch (e) {
      sAudio = null;
    }
  }

  function startSeasonAudio(atSec) {
    if (!sAudio || !seasonSrc()) return;
    if (BDAY.audio && BDAY.audio.userPaused) return;
    if (BDAY.params && BDAY.params.audio === '0') return;
    sAudioWanted = true;
    try {
      if (!BDAY.env.volumeLocked) sAudio.volume = seasonVol();
      var sec = Math.max(0, +atSec || 0);
      if (Math.abs((sAudio.currentTime || 0) - sec) > 0.12) sAudio.currentTime = sec;
      var p = sAudio.play();
      if (p && typeof p.catch === 'function') p.catch(function () {});
    } catch (e) { /* ignore */ }
  }

  function pauseSeasonAudio(rewind) {
    sAudioWanted = false;
    if (!sAudio) return;
    try {
      sAudio.pause();
      if (rewind) sAudio.currentTime = 0;
    } catch (e) { /* ignore */ }
  }

  function regrow(withAudio) {
    t0 = performance.now();
    pausedAt = 0;
    userOrbited = false;
    if (eng) eng.controls.autoRotate = false;
    S = SEASONS_AT.slice();
    if (eng) eng.L.uS.value.set(S[0], S[1], S[2], S[3]);
    if (withAudio) startSeasonAudio(0);
  }

  function showFinalLine() {
    if (finalShown || !C || !C.isCurrent() || !finalEl) return;
    finalShown = true;
    var txt = BDAY.t('seasons.finalLine');
    if (txt) finalEl.textContent = txt;
    finalEl.removeAttribute('hidden');
    void finalEl.offsetWidth;
    finalEl.classList.add('is-on');
  }

  function hideFinalLine() {
    finalShown = false;
    if (finalEl) {
      finalEl.classList.remove('is-on');
      finalEl.setAttribute('hidden', '');
    }
  }

  function showCakeControl() {
    if (cakeShown || !C || !C.isCurrent()) return;
    cakeShown = true;
    C.phase('grown');
    BDAY.ui.show(replayBtn);
    BDAY.ui.show(cakeBtn, { focus: false });
  }

  function loop() {
    if (!running || !C || !C.isCurrent()) { rafId = 0; return; }
    rafId = requestAnimationFrame(loop);
    if (!eng) return;

    var t = nowSec();
    var a = sm(S[0], S[0] + 1.6, t), b = sm(S[1], S[1] + 1.6, t), c = sm(S[2], S[2] + 1.6, t), d = sm(S[3], S[3] + 1.6, t);
    var w = { winter: 1 - a + d, spring: a - b, summer: b - c, autumn: c - d };
    var mixc = function (idx) {
      var o = new eng.THREE.Color(0, 0, 0);
      Object.keys(w).forEach(function (k) { o.add(eng.palCols[k][idx].clone().multiplyScalar(w[k])); });
      return o;
    };

    eng.SKY.uZen.value.copy(mixc(0));
    eng.SKY.uHor.value.copy(mixc(1));
    eng.L.uAmb.value.copy(mixc(2)).multiplyScalar(0.55);
    eng.L.uMoonCol.value.copy(mixc(3)).multiplyScalar(0.6);
    eng.L.uFog.value.copy(eng.SKY.uHor.value);
    eng.L.uT.value = t;
    eng.lens.uniforms.uT.value = t;

    var g = Math.min(1, t / GROW);
    eng.L.uFront.value = eng.MAXD * 1.02 * Math.pow(g, 1.45) + 0.07 + (t >= GROW ? 10 : 0);
    eng.L.uNeon.value = 1 - sm(GROW - 0.3, GROW + 1.3, t);

    eng.hangObjs.forEach(function (h) {
      var on = eng.L.uFront.value > h.dist;
      h.objs.forEach(function (o) { o.visible = on; });
      eng.L.uLan.value[h.i].copy(on ? eng.lanPos[h.i] : eng.FAR);
    });

    eng.ground.material.uniforms.uPet.value = sm(S[0] + 1.5, S[0] + 3.5, t) * (1 - sm(S[1] + 0.5, S[1] + 2.5, t));
    eng.ground.material.uniforms.uLit.value = sm(S[2] + 1.2, S[2] + 4.2, t);
    eng.PW.uW.value.set(
      sm(0.5, 2.5, t) * (1 - sm(S[0], S[0] + 1.5, t)) + sm(S[3] + 0.4, S[3] + 1.8, t),
      sm(S[0] + 1, S[0] + 2, t) * (1 - sm(S[1], S[1] + 1.5, t)),
      sm(S[1] + 0.5, S[1] + 2, t) * (1 - sm(S[2], S[2] + 1.5, t)),
      sm(S[2] + 0.5, S[2] + 2, t) * (1 - sm(S[3] + 2.5, S[3] + 4.5, t))
    );
    eng.L.uLanI.value = 1.0 + 0.08 * Math.sin(t * 9.0) * Math.sin(t * 5.3);
    eng.bloom.strength = 0.5 + 0.15 * eng.L.uNeon.value + 0.1 * w.spring;

    var fVec = new eng.THREE.Vector3().subVectors(eng.controls.target, eng.camera.position).setY(0).normalize();
    var ma = 0.2, me = 0.3;
    eng.SKY.uMoon.value.set(
      (fVec.x * Math.cos(ma) - fVec.z * Math.sin(ma)) * Math.cos(me),
      Math.sin(me),
      (fVec.x * Math.sin(ma) + fVec.z * Math.cos(ma)) * Math.cos(me)
    ).normalize();

    if (seasonEl) {
      var names = seasonNames();
      seasonEl.textContent = t < GROW ? (BDAY.t('seasons.growing') || 'GROWING') :
        t < S[0] ? names[0] :
        t < S[1] ? names[1] :
        t < S[2] ? names[2] :
        t < S[3] ? names[3] : names[0];
    }

    if (!finalShown && (t >= SEASONS_AT[3] + 0.3 || C.reduced)) showFinalLine();
    if (!cakeShown && (t >= END_AT || C.reduced)) {
      pauseSeasonAudio(false);
      showCakeControl();
    }

    if (!userOrbited) {
      applyCamPose(evalCinematicCam(t));
      eng.controls.update();
    } else {
      eng.controls.autoRotate = true;
      eng.controls.update();
    }
    eng.composer.render();
  }

  function mount(root, ctx) {
    var el = BDAY.util.el, ui = BDAY.ui;
    C = ctx;

    canvasEl = el('canvas', {
      class: 'seasons-gl',
      'aria-label': BDAY.t('seasons.canvasAria') || 'Interactive 3D tree cycling through winter, spring, summer and autumn'
    });
    root.appendChild(canvasEl);

    finalEl = el('p', {
      class: 'seasons-final',
      hidden: true,
      text: BDAY.t('seasons.finalLine') || "Finally It's December and Finally It's Your Birthday"
    });
    root.appendChild(finalEl);

    seasonEl = el('span', { class: 'seasons-label', text: BDAY.t('seasons.growing') || 'GROWING' });
    cakeBtn = ui.tape('seasons.bringCake', 'bring-cake');
    replayBtn = ui.ghost('seasons.replay', 'replay-seasons');
    var acts = el('div', { class: 'seasons-acts' }, cakeBtn, replayBtn);

    ctx.dock.appendChild(seasonEl);
    ctx.dock.appendChild(acts);

    ctx.action('bring-cake', function () { ctx.next(); });
    ctx.action('replay-seasons', function () {
      cakeShown = false;
      hideFinalLine();
      [cakeBtn, replayBtn].forEach(function (n) { if (n) n.setAttribute('hidden', ''); });
      ctx.phase('growing');
      regrow(true);
      BDAY.sfx.play('flip', { gain: 0.35 });
    });

    initSeasonAudio();
    /* Start preloading Three.js in background */
    loadThreeModules();
  }

  function enter(ctx) {
    var f = ctx.forward();
    if (f && cakeBtn) {
      cakeBtn.setAttribute('data-action', f.action);
      BDAY.ui.label(cakeBtn, f.label);
    }

    running = true;
    cakeShown = false;
    hideFinalLine();
    pauseSeasonAudio(true);

    /* Silence main birthday tune during seasons; remember so next scene resumes cleanly */
    var mainState = BDAY.audio && BDAY.audio.state ? BDAY.audio.state() : 'idle';
    resumeMainOnExit = /^(playing|hushed)$/.test(mainState);
    if (BDAY.audio && mainState === 'playing') {
      BDAY.audio.hush(350, { cut: 'start' });
    }

    regrow(false);
    if (ctx.reduced) { t0 = performance.now() - END_AT * 1000; }

    [cakeBtn, replayBtn].forEach(function (n) { if (n) n.setAttribute('hidden', ''); });
    BDAY.room.cue('black', { ms: ctx.reduced ? 180 : 600 });
    BDAY.ui.chrome.mode('on');
    ctx.phase('growing');

    ctx.on(BDAY, 'audio', function (d) {
      if (!ctx.isCurrent() || !running) return;
      if (d && d.userPaused) {
        pauseSeasonAudio(false);
      } else if (d && !d.userPaused && nowSec() < END_AT && !ctx.reduced) {
        if (d.state === 'playing' && BDAY.audio) BDAY.audio.hush(0);
        startSeasonAudio(nowSec());
      }
    });

    ctx.on(BDAY, 'visibility', function (d) {
      if (!ctx.isCurrent()) return;
      if (d && d.hidden) {
        pausedAt = performance.now();
        pauseSeasonAudio(false);
      } else if (pausedAt) {
        t0 += performance.now() - pausedAt;
        pausedAt = 0;
        if (running && nowSec() < END_AT && !ctx.reduced) startSeasonAudio(nowSec());
      }
    });

    /* Failsafe: ensure controls reveal even if Three.js CDN is slow/offline */
    ctx.at(25500, showFinalLine);
    ctx.at(28600, function () { pauseSeasonAudio(false); showCakeControl(); });

    loadThreeModules().then(function (M) {
      if (!ctx.isCurrent()) return;
      if (!M || modsFailed) { showCakeControl(); return; }
      try {
        buildEngine(M);
        if (eng) {
          eng.controls.enabled = true;
          resetCamera();
          resizeEngine();
        }
        regrow(!ctx.reduced);
        if (ctx.reduced) t0 = performance.now() - END_AT * 1000;
        if (!rafId) rafId = requestAnimationFrame(loop);
      } catch (err) {
        BDAY.util.fault('scene:seasons', err);
        showCakeControl();
      }
    });
  }

  function resize() {
    if (C && C.isCurrent()) resizeEngine();
  }

  function exit() {
    running = false;
    pauseSeasonAudio(true);
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
    if (eng && eng.controls) eng.controls.enabled = false;
    if (resumeMainOnExit && BDAY.audio && !BDAY.audio.userPaused && BDAY.audio.state() === 'hushed') {
      BDAY.audio.resume();
    }
    resumeMainOnExit = false;
  }

  function reset() {
    running = false;
    pauseSeasonAudio(true);
    resumeMainOnExit = false;
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
    cakeShown = false;
    hideFinalLine();
    pausedAt = 0;
    regrow(false);
    if (eng && eng.controls) eng.controls.enabled = false;
    [cakeBtn, replayBtn].forEach(function (n) { if (n) n.setAttribute('hidden', ''); });
  }

  BDAY.scene('seasons', {
    phases: ['growing', 'grown'],
    entry: { action: 'open-seasons', label: 'lantern.toSeasons', via: 'dip' },
    mount: mount,
    enter: enter,
    resize: resize,
    exit: exit,
    reset: reset
  });
})(window.BDAY = window.BDAY || {});
