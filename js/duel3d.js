// 《晨曦誓約》交戰畫面的 3D 積木場景。
// 用斜俯視的正交鏡頭：地面上的 (x, y) 剛好對到 2D 畫面的 (x*30, y*30)，所以 duel.js 原本的血條、數字、特效都能直接疊在上面。
(function () {
  'use strict';
  function LK(u) { return u.g && (u.g.look || (window.Sango && Sango.L3 && Sango.L3.lookOf(u.g))); }
  var O = window.Oath = window.Oath || {}, T = window.THREE;
  var D = O.D3 = {};
  var A = 40 * Math.PI / 180, SA = Math.sin(A), CA = Math.cos(A), FS = .68; // 鏡頭俯角、人偶大小
  var millMesh = [], R = null, cam, scene, key = '', figs = new Map(), cvs, failed = false, fireTick = null, smokeTick = null;
  D.on = function () { return !failed && O.view3d !== false && !!T && !!O.B3; };
  function W(x, y) { return new T.Vector3(x - 16, 0, (y - 9) / SA); }
  D.W = W;
  // 人偶在畫面上的高度（像素），給血條定位
  D.figH = function (u) { return (LK(u) && LK(u).mount ? 5.0 : 4.3) * FS * CA * 30; };
  function ensure(host, ref) {
    if (R) { if (cvs.parentNode !== host) host.insertBefore(cvs, ref); return true; }
    try {
      cvs = document.createElement('canvas'); cvs.id = 'duel-3d'; host.insertBefore(cvs, ref);
      R = new T.WebGLRenderer({ canvas: cvs, antialias: true });
      R.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); R.setSize(960, 540, false);
      R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.toneMapping = T.ACESFilmicToneMapping;
      cam = new T.OrthographicCamera(-16, 16, 9, -9, .1, 300);
      return true;
    } catch (e) { failed = true; if (cvs && cvs.parentNode) cvs.parentNode.removeChild(cvs); return false; }
  }
  // 自動鏡頭：跟著戰況推近、平移；有人放招時再往他靠一點
  var view = { z: 1, cx: 16, cy: 9 }, eff = { z: 1, cx: 16, cy: 9 }, U = { zoom: 1, px: 0, py: 0 };
  D.view = function () { return D.on() && R && cvs && cvs.style.display !== 'none' ? eff : null; };
  D.resetUser = function () { U.zoom = 1; U.px = 0; U.py = 0; };
  // 玩家自己縮放（滾輪／雙指）、拖曳平移、雙擊重設
  function bind(el) {
    if (el._d3bound) return; el._d3bound = true; el.style.touchAction = 'none';
    var drag = null, pts = {};
    el.addEventListener('pointerdown', function (e) { pts[e.pointerId] = [e.clientX, e.clientY]; drag = { x: e.clientX, y: e.clientY, px: U.px, py: U.py }; });
    window.addEventListener('pointermove', function (e) {
      if (!pts[e.pointerId]) return;
      var ids = Object.keys(pts);
      if (ids.length === 2) { var a = pts[ids[0]], b = pts[ids[1]], d0 = Math.hypot(a[0] - b[0], a[1] - b[1]); pts[e.pointerId] = [e.clientX, e.clientY]; a = pts[ids[0]]; b = pts[ids[1]]; var d1 = Math.hypot(a[0] - b[0], a[1] - b[1]); if (d0 > 0) U.zoom = Math.max(.6, Math.min(2.2, U.zoom * d1 / d0)); return; }
      pts[e.pointerId] = [e.clientX, e.clientY];
      if (!drag) return; var r = el.getBoundingClientRect(), k = 32 / r.width / eff.z;
      U.px = drag.px - (e.clientX - drag.x) * k; U.py = drag.py - (e.clientY - drag.y) * k;
    });
    function up(e) { delete pts[e.pointerId]; drag = null; }
    window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    el.addEventListener('wheel', function (e) { U.zoom = Math.max(.6, Math.min(2.2, U.zoom * (e.deltaY > 0 ? .9 : 1.1))); e.preventDefault(); }, { passive: false });
    el.addEventListener('dblclick', function () { D.resetUser(); });
  }
  function effView() {
    var z = Math.max(1, Math.min(2.6, view.z * U.zoom)), cx = view.cx + U.px, cy = view.cy + U.py;
    cx = Math.max(16 / z, Math.min(32 - 16 / z, cx)); cy = Math.max(9 / z, Math.min(18 - 9 / z, cy));
    eff.z = z; eff.cx = cx; eff.cy = cy;
  }
  function autoCam(Q, dt) {
    var al = Q.units.filter(function (u) { return u.hp > 0; });
    if (!al.length) return;
    var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    al.forEach(function (u) { x0 = Math.min(x0, u.x); x1 = Math.max(x1, u.x); y0 = Math.min(y0, u.y); y1 = Math.max(y1, u.y); });
    var cx = (x0 + x1) / 2, cy = (y0 + y1) / 2 - 1.2, z = Math.min(32 / (x1 - x0 + 10), 18 / (y1 - y0 + 7));
    var caster = al.filter(function (u) { return u.say && u.say.t < .9; })[0];
    if (caster) { cx = cx * .6 + caster.x * .4; cy = cy * .6 + (caster.y - 1.2) * .4; z *= 1.12; }
    if (Q.phase !== 'battle') z = Math.min(z, 1.15);
    z = Math.max(1, Math.min(1.7, z));
    cx = Math.max(16 / z, Math.min(32 - 16 / z, cx)); cy = Math.max(9 / z, Math.min(18 - 9 / z, cy));
    var k = 1 - Math.exp(-dt * 2.2);
    view.z += (z - view.z) * k; view.cx += (cx - view.cx) * k; view.cy += (cy - view.cy) * k;
    view.cx = Math.max(16 / view.z, Math.min(32 - 16 / view.z, view.cx)); view.cy = Math.max(9 / view.z, Math.min(18 - 9 / view.z, view.cy));
  }
  D.resetView = function () { view.z = 1; view.cx = 16; view.cy = 9; };
  D.hide = function () { if (cvs) cvs.style.display = 'none'; };
  // ─── 場地 ───
  function buildField(terr, night, TERR) {
    var B = O.B3; scene = new T.Scene(); figs.forEach(function (f) { f.obj = null; }); figs = new Map();
    var gc = (TERR[terr] && TERR[terr].ground) || ['#6a7a48', '#64743f', '#70804c'];
    scene.background = new T.Color(night ? '#141a24' : '#6a7a88');
    scene.add(new T.HemisphereLight(night ? '#7a8ab8' : '#fff4e0', night ? '#3a3a44' : '#4a4436', night ? 2.2 : 1.35));
    var fill = new T.DirectionalLight(night ? '#d8c8b8' : '#ffffff', night ? 1.1 : .4); fill.position.set(0, 30, 80); scene.add(fill);
    var sun = new T.DirectionalLight(night ? '#9aaad8' : '#fff0d8', night ? 1.2 : 2.3); sun.position.set(-14, 30, 18); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    var sc = sun.shadow.camera; sc.left = -26; sc.right = 26; sc.top = 22; sc.bottom = -22; sc.far = 90; sun.shadow.bias = -.0005; scene.add(sun);
    R.toneMappingExposure = night ? 1.3 : 1.2;
    var b = B.Builder(), seed = 9, r = function () { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    var fires = [], smokes = [];
    function at(x, y) { return W(x, y); }
    // 底板：凸點底板＋零散的平板磚
    var x0 = -19, x1 = 19, z0 = -15, z1 = 16;
    b.add('box', gc[0], 0, -.32, (z0 + z1) / 2, x1 - x0, .32, z1 - z0);
    var water = terr === 'river', city = terr === 'city';
    for (var X = x0 + .4; X < x1; X += .8) for (var Z = z0 + .4; Z < z1; Z += .8) {
      if (water && Math.abs(X) < 1.7) continue;
      var c = gc[(r() * gc.length) | 0];
      if (city) { if (((X * 1.25 + 100) | 0) % 2 === ((Z * 1.25 + 100) | 0) % 3 % 2) b.add('box', O.shade(c, (r() - .5) * .14), X, 0, Z, .76, .1, .76); else b.add('box', O.shade(c, -.1 + (r() - .5) * .1), X, 0, Z, .76, .08, .76); }
      else if (r() < .12) b.add('box', O.shade(c, .06), X, 0, Z, .76, .08, .76);
      else b.stud(c, X, 0, Z);
    }
    if (water) {
      b.add('box', '#2e4a5e', 0, -.3, (z0 + z1) / 2, 3.4, .25, z1 - z0);
      b.add('box', '#5a8aa8', 0, -.12, (z0 + z1) / 2, 3.4, .14, z1 - z0, 0, { op: .7 });
      for (var k = 0; k < 18; k++) b.add('box', '#c8dce4', (r() - .5) * 2.6, .04, z0 + r() * (z1 - z0), .5, .02, .08, 0, { op: .6 });
      for (var k2 = 0; k2 < 14; k2++) { var sx = (r() < .5 ? -1 : 1) * (1.8 + r() * .4); b.add('cyl', '#9a9484', sx, 0, z0 + r() * (z1 - z0), .5, .25, .5); }
    }
    function tree(p, s, pine, snow) {
      b.add('cyl', '#5a3e28', p.x, 0, p.z, .36 * s, 1.1 * s, .36 * s);
      if (pine) for (var i = 0; i < 3; i++) { b.add('cone', i % 2 ? '#3a5a32' : '#44663a', p.x, (.8 + i * .6) * s, p.z, (1.9 - i * .45) * s, 1.1 * s, (1.9 - i * .45) * s, r() * 6); if (snow) b.add('cone', '#e4e8ea', p.x, (1.35 + i * .6) * s, p.z, (1.1 - i * .3) * s, .55 * s, (1.1 - i * .3) * s); }
      else { b.add('sph', ['#3a5a32', '#44663a', '#4e7040'][(r() * 3) | 0], p.x, 1.7 * s, p.z, 1.9 * s, 1.6 * s, 1.9 * s); b.add('sph', '#4e7040', p.x + .4 * s, 2.2 * s, p.z - .2 * s, 1.1 * s, 1 * s, 1.1 * s); }
    }
    function rock(p, s, col) { col = col || '#7e7a70'; b.add('box', O.shade(col, -.1), p.x, 0, p.z, 1.0 * s, .5 * s, .8 * s, r()); b.add('box', col, p.x - .15 * s, .5 * s, p.z, .6 * s, .3 * s, .5 * s, r()); }
    function flower(p) { b.add('cyl', ['#c8a040', '#b85a4a', '#d8d0c0', '#9a7ab0'][(r() * 4) | 0], p.x, .17, p.z, .4, .12, .4); b.add('cyl', '#5e7a3e', p.x, 0, p.z, .12, .17, .12); }
    function edgeY() { return r() < .55 ? .2 + r() * 2.2 : 16.6 + r() * 1.3; }
    function band() { return at(r() * 32, edgeY()); }
    function sideP() { return at(r() < .5 ? r() * 2.2 : 29.8 + r() * 2.2, 3 + r() * 12); }
    // ─── 小道具 ───
    function tuft(p, col) { col = col || '#6e8a44'; for (var i = 0; i < 3; i++) b.add('cone', i ? O.shade(col, .1) : col, p.x + (i - 1) * .18, .1, p.z + (r() - .5) * .2, .18, .5 + r() * .3, .18); }
    function bush(p, col) { col = col || '#4a6a38'; b.add('sph', col, p.x, .35, p.z, 1.3, .9, 1.1); b.add('sph', O.shade(col, .12), p.x + .35, .55, p.z - .1, .8, .7, .8); b.add('sph', O.shade(col, -.08), p.x - .4, .4, p.z + .1, .7, .6, .7); }
    function barrel(p) { b.add('cyl', '#7a5434', p.x, 0, p.z, .7, .9, .7); b.add('cyl', '#5a5a5e', p.x, .15, p.z, .74, .08, .74); b.add('cyl', '#5a5a5e', p.x, .67, p.z, .74, .08, .74); b.add('cyl', '#6a4a2e', p.x, .9, p.z, .62, .04, .62); }
    function crate(p, s) { s = s || 1; var ry = r(); b.add('box', '#9a7a4e', p.x, 0, p.z, .8 * s, .8 * s, .8 * s, ry); b.add('box', '#7a5a36', p.x, .78 * s, p.z, .84 * s, .06, .84 * s, ry); }
    function crates(p) { crate(p); crate({ x: p.x + .85, z: p.z + .1 }); crate({ x: p.x + .4, z: p.z }, .8); b.add('box', '#9a7a4e', p.x + .4, .8, p.z, .64, .64, .64, .3); }
    function fence(x0, x1, y) { var p0 = at(x0, y), p1 = at(x1, y); for (var X = p0.x; X <= p1.x; X += 1.2) { b.add('box', '#7a5a3a', X, 0, p0.z, .16, .9, .16); } b.add('box', '#8a6a44', (p0.x + p1.x) / 2, .55, p0.z, p1.x - p0.x, .1, .08); b.add('box', '#8a6a44', (p0.x + p1.x) / 2, .25, p0.z, p1.x - p0.x, .1, .08); }
    function hay(p) { b.add('cyl', '#c8a860', p.x, 0, p.z, 1.1, .8, 1.1); b.add('cyl', '#b89a50', p.x, .8, p.z, .9, .15, .9); }
    function cart(p) {
      b.add('box', '#8a6a44', p.x, .45, p.z, 2.0, .2, 1.1); b.add('box', '#7a5a3a', p.x, .65, p.z - .5, 2.0, .35, .08); b.add('box', '#7a5a3a', p.x, .65, p.z + .5, 2.0, .35, .08);
      b.tilt(Math.PI / 2, 0, function () { [-1, 1].forEach(function (sZ) { b.add('cyl', '#5a3e28', p.x - .5, .45, p.z + sZ * .6 - (sZ > 0 ? 0 : .12), .8, .12, .8); }); });
      b.tilt(0, Math.PI / 2 - .25, function () { b.add('box', '#7a5a3a', p.x + 1.0, .5, p.z - .25, .08, 1.2, .08); b.add('box', '#7a5a3a', p.x + 1.0, .5, p.z + .25, .08, 1.2, .08); });
      hay({ x: p.x - .3, z: p.z }); 
    }
    function logH(p, len) { len = len || 2; b.tilt(0, Math.PI / 2, function () { b.add('cyl', '#6a4a2e', p.x + len / 2, .32, p.z, .55, len, .55); }); }
    function stump(p) { b.add('cyl', '#6a4a2e', p.x, 0, p.z, .7, .4, .7); b.add('cyl', '#b89a6a', p.x, .4, p.z, .6, .03, .6); }
    function mush(p) { b.add('cyl', '#e0d8c8', p.x, 0, p.z, .14, .25, .14); b.add('sph', r() < .5 ? '#b84a3a' : '#c8a050', p.x, .28, p.z, .4, .22, .4); }
    function banner(p, col) { b.add('cyl', '#4a3422', p.x, 0, p.z, .12, 2.6, .12); b.add('box', col, p.x + .35, 1.6, p.z, .66, .9, .04); b.add('box', '#c8a050', p.x + .35, 2.0, p.z + .02, .2, .14, .02); b.add('sph', '#c8a050', p.x, 2.62, p.z, .16, .16, .16); }
    function tent(p, col) { b.add('prism', col || '#a08a62', p.x, 0, p.z, 2.4, 1.8, 2.0); b.add('box', '#3a2a1c', p.x, 0, p.z + 1.0, .6, .9, .02); b.add('cyl', '#4a3422', p.x, 1.6, p.z, .06, .6, .06); }
    function campfire(p) { for (var i = 0; i < 5; i++) { var a = i / 5 * 6.283; b.add('box', '#7e7a70', p.x + Math.cos(a) * .45, 0, p.z + Math.sin(a) * .45, .3, .2, .3, a); } b.tilt(.0, .5, function () { b.add('cyl', '#5a3e28', p.x - .15, .05, p.z, .14, .6, .14); }); b.tilt(0, -.5, function () { b.add('cyl', '#5a3e28', p.x + .15, .05, p.z, .14, .6, .14); }); fires.push(new T.Vector3(p.x, .2, p.z)); }
    function well(p) { b.add('cyl', '#8a8680', p.x, 0, p.z, 1.3, .7, 1.3); b.add('cyl', '#2e4a5e', p.x, .55, p.z, 1.0, .16, 1.0); [-1, 1].forEach(function (sX) { b.add('box', '#6a4a2e', p.x + sX * .55, .7, p.z, .12, 1.1, .12); }); b.add('prism', '#8a4a36', p.x, 1.75, p.z, 1.6, .6, 1.0); }
    function sign(p) { b.add('box', '#6a4a2e', p.x, 0, p.z, .12, 1.2, .12); b.add('box', '#9a7a4e', p.x + .2, .85, p.z, .8, .3, .06, -.15); }
    function pillar(p, broken) { b.add('box', '#a8a49a', p.x, 0, p.z, .9, .25, .9); var h = broken ? .8 + r() * 1.2 : 2.6; b.add('cyl', '#b8b4aa', p.x, .25, p.z, .6, h, .6); if (!broken) b.add('box', '#a8a49a', p.x, .25 + h, p.z, .9, .25, .9); else b.add('box', '#a8a49a', p.x + .7, 0, p.z + .3, .5, .35, .5, r()); }
    function lamp(p) { b.add('box', '#3a3632', p.x, 0, p.z, .14, 2.0, .14); b.add('box', '#3a3632', p.x, 2.0, p.z, .36, .08, .36); b.add('box', '#f0c060', p.x, 2.08, p.z, .26, .3, .26, 0, night ? { glow: 1.4 } : { op: .7 }); if (night) lamps.push(new T.Vector3(p.x, 2.3, p.z)); }
    function rack(p) { b.add('box', '#6a4a2e', p.x, 0, p.z, 1.4, .1, .4); b.add('box', '#6a4a2e', p.x - .6, 0, p.z, .1, 1.2, .1); b.add('box', '#6a4a2e', p.x + .6, 0, p.z, .1, 1.2, .1); b.add('box', '#6a4a2e', p.x, 1.1, p.z, 1.4, .08, .1); for (var i = 0; i < 3; i++) b.add('box', '#9a9ea4', p.x - .35 + i * .35, .1, p.z + .05, .04, 1.3, .04, 0, { metal: 1 }); }
    function reeds(p) { for (var i = 0; i < 5; i++) { b.add('cyl', '#7a8a50', p.x + (r() - .5) * .6, 0, p.z + (r() - .5) * .4, .05, .8 + r() * .5, .05); } b.add('cyl', '#6a4a2e', p.x, .9, p.z, .1, .25, .1); }
    function snowman(p) { b.add('sph', '#eef0f2', p.x, .45, p.z, .95, .9, .95); b.add('sph', '#eef0f2', p.x, 1.15, p.z, .65, .62, .65); b.add('cone', '#d87a3a', p.x, 1.15, p.z + .32, .1, .25, .1); b.add('cyl', '#2a2a2e', p.x, 1.45, p.z, .45, .3, .45); }
    function boulder(p, s) { s = s || 1; b.add('sph', '#7e7a70', p.x, .35 * s, p.z, 1.6 * s, 1.1 * s, 1.3 * s); b.add('sph', '#8e8a80', p.x + .3 * s, .7 * s, p.z - .2 * s, .9 * s, .6 * s, .8 * s); }
    function deadTree(p) { b.add('cyl', '#5a4a3a', p.x, 0, p.z, .3, 2.2, .3); b.tilt(0, .7, function () { b.add('cyl', '#5a4a3a', p.x, 1.4, p.z, .14, .9, .14); }); b.tilt(0, -.8, function () { b.add('cyl', '#5a4a3a', p.x, 1.0, p.z, .12, .7, .12); }); }
    function stall(p, col) { b.add('box', '#8a6a44', p.x, 0, p.z, 2.0, .8, .9); [-1, 1].forEach(function (sX) { b.add('box', '#6a4a2e', p.x + sX * .95, 0, p.z - .4, .1, 1.9, .1); b.add('box', '#6a4a2e', p.x + sX * .95, 0, p.z + .4, .1, 1.9, .1); }); for (var i = 0; i < 4; i++) b.add('box', i % 2 ? '#e4dcc8' : col, p.x - .75 + i * .5, 1.9, p.z, .5, .12, 1.1); for (var j = 0; j < 4; j++) b.add('sph', ['#c8a040', '#b85a4a', '#7a9a4a'][j % 3], p.x - .6 + j * .4, .85, p.z + .15, .3, .25, .3); }
    function fountain(p) { b.add('cyl', '#a8a49a', p.x, 0, p.z, 2.6, .5, 2.6); b.add('cyl', '#5a8aa8', p.x, .42, p.z, 2.2, .1, 2.2, 0, { op: .7 }); b.add('cyl', '#b8b4aa', p.x, .5, p.z, .5, 1.1, .5); b.add('cyl', '#a8a49a', p.x, 1.6, p.z, 1.2, .2, 1.2); b.add('cyl', '#8ab0c8', p.x, 1.75, p.z, .9, .08, .9, 0, { op: .7 }); }
    function windmill(p) { b.add('cyl', '#c8b896', p.x, 0, p.z, 1.8, 3.2, 1.8); b.add('cone', '#8a4a36', p.x, 3.2, p.z, 2.2, 1.2, 2.2); b.add('box', '#5a3a24', p.x, 0, p.z + .9, .5, .9, .06); var hub = new T.Vector3(p.x, 2.7, p.z + 1.0); mills.push(hub); }
    var lamps = [], mills = [];
    // ─── 各地形 ───
    var grass = ['#6e8a44', '#7a9450', '#5e7a3e'];
    if (terr === 'plain') {
      for (var i = 0; i < 6; i++) tree(at(1 + r() * 30, .1 + r() * 1.4), 1.1, r() < .3);
      fence(2, 10, 2.4); fence(20, 29, 2.4); hay(at(12, 1.6)); hay(at(13.4, 2.0)); cart(at(23, 17.2)); windmill(at(27.5, 1.6));
      for (var i2 = 0; i2 < 4; i2++) bush(sideP()); for (var i3 = 0; i3 < 34; i3++) flower(at(r() * 32, r() * 18)); for (var i4 = 0; i4 < 30; i4++) tuft(at(r() * 32, r() * 18), grass[i4 % 3]);
      for (var i5 = 0; i5 < 4; i5++) rock(band(), .7 + r() * .4); sign(at(6, 16.8)); stump(at(15, 17.4)); barrel(at(9, 17.1));
    }
    if (terr === 'forest') {
      for (var j = 0; j < 22; j++) tree(at(r() * 32, -.2 + r() * 2), 1.1 + r() * .3, r() < .5);
      for (var j2 = 0; j2 < 8; j2++) tree(sideP(), 1, r() < .5);
      for (var j3 = 0; j3 < 7; j3++) { var tx = r() * 32; if (Math.abs(tx - 16) > 4) tree(at(tx, 16.8 + r() * 1.2), 1, r() < .5); }
      for (var j4 = 0; j4 < 6; j4++) bush(at(r() * 32, edgeY()), '#3e5e32'); for (var j5 = 0; j5 < 10; j5++) mush(at(r() * 32, r() * 18)); for (var j6 = 0; j6 < 4; j6++) stump(band());
      logH(at(8, 16.9), 2.4); logH(at(24, 2.2), 2.0); for (var j7 = 0; j7 < 24; j7++) tuft(at(r() * 32, r() * 18), '#4e6a38'); for (var j8 = 0; j8 < 4; j8++) rock(at(r() * 32, r() * 18), .5, '#6a6a5a');
      if (!night) campfire(at(4, 16.8)); else campfire(at(4, 16.8));
    }
    if (terr === 'hill') {
      for (var h = 0; h < 6; h++) { var hp = band(); for (var l = 0; l < 3; l++) b.add('box', ['#6e6650', '#7a7258', '#847c60'][l], hp.x - l * .3, l * .45, hp.z, 4.5 - l * 1.3, .45, 3 - l * .8); }
      for (var cx2 = -18; cx2 < 18; cx2 += 1.6) { var ch2 = 1.5 + r() * 2.2; for (var cl = 0; cl < ch2; cl += .7) b.add('box', ['#7e7a70', '#8a8478', '#726e64'][(r() * 3) | 0], cx2 + (r() - .5) * .3, cl, W(0, .7).z - r() * .5, 1.6, .7, 1.4); }
      for (var h2 = 0; h2 < 6; h2++) boulder(at(r() * 32, edgeY()), .7 + r() * .6); for (var h3 = 0; h3 < 8; h3++) rock(at(r() * 32, r() * 18), .5 + r() * .6);
      deadTree(at(5, 1.8)); deadTree(at(26, 17.2)); banner(at(29.5, 2.4), '#5a2e2e'); banner(at(2.5, 2.4), '#3e5470');
      for (var h4 = 0; h4 < 18; h4++) tuft(at(r() * 32, r() * 18), '#8a8460'); campfire(at(17, 17.3)); tent(at(22, 1.6), '#8a7452');
    }
    if (terr === 'river') {
      for (var rv = 0; rv < 6; rv++) tree(at(r() < .5 ? r() * 10 : 22 + r() * 10, .2 + r() * 1.3), 1, false);
      for (var rv2 = 0; rv2 < 10; rv2++) reeds(at(r() < .5 ? 13.6 + r() * .6 : 17.8 + r() * .6, r() * 18));
      for (var rv3 = 0; rv3 < 8; rv3++) b.add('cyl', '#5e7a3e', (r() - .5) * 2.4, -.02, W(0, r() * 18).z, .6, .04, .6);
      for (var rv4 = 0; rv4 < 20; rv4++) flower(at(r() * 32, r() * 18)); for (var rv5 = 0; rv5 < 22; rv5++) tuft(at(r() * 32, r() * 18));
      var dk = W(16, 16.6); for (var pl = 0; pl < 5; pl++) b.add('box', '#7e5a38', dk.x - 1.6 + pl * .8, .05, dk.z, .74, .14, 2.0); [-1, 1].forEach(function (sZ) { b.add('cyl', '#5a3e28', dk.x - 1.8, -.4, dk.z + sZ * .9, .2, .8, .2); b.add('cyl', '#5a3e28', dk.x + 1.8, -.4, dk.z + sZ * .9, .2, .8, .2); });
      b.add('box', '#7a5a3a', 0, -.05, W(0, 3).z, 1.2, .3, 2.6, .3); bush(at(4, 17.2)); bush(at(28, 1.4)); barrel(at(20, 17.2)); crates(at(10, 1.6));
    }
    if (terr === 'snow') {
      for (var s0 = 0; s0 < 10; s0++) tree(at(r() * 32, .1 + r() * 1.6), 1.1, true, true);
      for (var s1 = 0; s1 < 5; s1++) tree(sideP(), 1, true, true);
      for (var s2 = 0; s2 < 6; s2++) rock(at(r() * 32, r() * 18), .9, '#8a8e92'); for (var s3 = 0; s3 < 5; s3++) b.add('box', '#c8dce8', W(r() * 32, r() * 18).x, .02, W(r() * 32, r() * 18).z, 1.4 + r(), .04, 1 + r(), r(), { op: .6 });
      snowman(at(6, 16.9)); snowman(at(27, 2.0));
      var cb = at(14, 2.2); for (var cl2 = 0; cl2 < 5; cl2++) b.tilt(0, Math.PI / 2, function () { b.add('cyl', '#6a4a2e', cb.x + 1.6, cl2 * .42, cb.z, .42, 3.2, .42); }); b.add('prism', '#eef0f2', cb.x, 2.1, cb.z, 3.8, 1.3, 2.6); b.add('box', '#4a3422', cb.x, 0, cb.z + .4, .7, 1.2, .06); b.add('box', night ? '#f0c060' : '#8ab0c0', cb.x + 1.0, .9, cb.z + .4, .5, .4, .05, 0, night ? { glow: 1.2 } : { op: .7 });
      smokes.push(new T.Vector3(cb.x - 1.2, 3.2, cb.z)); b.add('box', '#7a5a4a', cb.x - 1.2, 2.2, cb.z, .4, 1.0, .4);
      campfire(at(22, 17.2)); logH(at(9, 17.3), 1.8); crates(at(18, 1.8));
    }
    if (city) {
      var HS = [['#c8b896', '#8a4a36'], ['#d4c8aa', '#4e5e6e'], ['#bfae8c', '#5a6e48'], ['#c0c4c0', '#3e5470']];
      for (var hx = -15; hx < 16; hx += 4.6) {
        var hs = HS[(r() * 4) | 0], zc = W(0, 2.7).z - 1.35, hh = 2.6 + r() * .8;
        for (var hl = 0; hl < 4; hl++) b.add('box', hl % 2 ? hs[0] : O.shade(hs[0], -.06), hx, hl * hh / 4, zc, 4.0, hh / 4 - .02, 2.6);
        b.add('prism', hs[1], hx, hh, zc, 4.6, 1.5, 2.9);
        b.add('box', '#5a3a24', hx - .8, 0, zc + 1.31, .8, 1.4, .08);
        b.add('box', night ? '#f0c060' : '#8ab0c0', hx + .9, 1.1, zc + 1.31, .8, .7, .06, 0, night ? { glow: 1.1 } : { op: .75 });
        b.add('box', hs[1], hx + .9, 1.82, zc + 1.4, 1.0, .1, .3);
        b.add('box', '#7a5a4a', hx - 1.2, hh + .5, zc - .5, .45, 1.2, .45); smokes.push(new T.Vector3(hx - 1.2, hh + 1.8, zc - .5));
        if (r() < .5) b.add('box', ['#3e5470', '#7a3434', '#5a6e48'][(r() * 3) | 0], hx + 1.6, 1.0, zc + 1.34, .5, 1.1, .04);
      }
      var zf = W(0, 18.3).z;
      for (var wx = -18; wx < 18; wx += 1.2) b.add('box', ['#8a8680', '#949088', '#7e7a74'][(r() * 3) | 0], wx + .6, 0, zf, 1.16, .7, 1.0);
      for (var tq = -14; tq <= 14; tq += 7) { var tp = W(tq + 16, 2.9); b.add('box', '#4a3626', tp.x, 0, tp.z + .4, .2, 1.6, .2); fires.push(new T.Vector3(tp.x, 1.6, tp.z + .4)); }
      stall(at(5, 3.6), '#7a3434'); stall(at(26, 3.6), '#3e5470'); fountain(at(16, 3.4)); well(at(1.4, 10));
      barrel(at(9, 3.3)); barrel(at(9.8, 3.5)); crates(at(21, 3.3)); lamp(at(30.6, 6)); lamp(at(30.6, 13)); lamp(at(1.2, 15)); rack(at(13, 17.0)); banner(at(30.8, 9.5), '#3e5470');
      for (var cp = 0; cp < 6; cp++) b.add('box', '#5e6e44', W(r() * 32, 4 + r() * 12).x, .06, W(r() * 32, 4 + r() * 12).z, .3, .05, .3);
    }
    if (night && !city) for (var nt = 0; nt < 3; nt++) { var np = at(4 + nt * 12, .9); b.add('box', '#4a3626', np.x, 0, np.z, .2, 1.6, .2); fires.push(new T.Vector3(np.x, 1.6, np.z)); }
    scene.add(b.build());
    lamps.forEach(function (p) { var L = new T.PointLight('#f0b860', 4, 7, 1.8); L.position.copy(p); scene.add(L); });
    millMesh = mills.map(function (h) { var g = new T.Group(); g.position.copy(h); for (var i = 0; i < 4; i++) { var bl = B.box(.36, 2.4, .06, B.mat('#e4dcc8'), 0, 1.25, 0); var arm = new T.Group(); arm.rotation.z = i * Math.PI / 2; arm.add(bl); arm.add(B.box(.08, 2.5, .08, B.mat('#6a4a2e'), 0, 1.25, .04)); g.add(arm); } scene.add(g); return g; });
    fireTick = O.B3.makeFires(scene, fires, 4); smokeTick = O.B3.makeSmoke(scene, smokes);
  }
  // ─── 每格畫面 ───
  // Q：duel.js 的狀態；opt：{ terr, night, TERR, shake, t, host, ref }
  D.render = function (Q, opt) {
    if (!ensure(opt.host, opt.ref)) return false;
    cvs.style.display = '';
    var k = opt.terr + '|' + !!opt.night;
    if (k !== key || !scene) { key = k; buildField(opt.terr, opt.night, opt.TERR); }
    if (!figs.size) D.resetView();
    autoCam(Q, Math.min(.05, opt.rdt || .016)); effView(); bind(opt.ref);
    var t = opt.t, seen = new Set();
    Q.units.forEach(function (u) {
      if (!u.g || !LK(u)) return;
      seen.add(u);
      var f = figs.get(u);
      if (!f) {
        var obj = (O.B3.cachedFigure || O.B3.figure)(LK(u), { yellow: O.yellowSkin !== false }); obj.scale.setScalar(FS); scene.add(obj);
        var ring = new T.Mesh(new T.CylinderGeometry(1.0, 1.0, .05, 24), O.B3.trans(u.side === 0 ? '#4a7ac0' : '#c0503a', .55)); scene.add(ring);
        f = { obj: obj, ring: ring, parts: null }; figs.set(u, f);
      }
      var p = W(u.x, u.y), lift = u.mvAnim > 0 ? Math.sin(u.mvAnim / .45 * Math.PI) * 5 / 30 / CA : 0;
      var mv = f.px != null ? Math.hypot(u.x - f.px, u.y - f.py) : 0; f.px = u.x; f.py = u.y;
      f.walk = Math.max(0, Math.min(1, (f.walk || 0) + (mv > .002 ? .2 : -.12)));
      f.obj.position.set(p.x, lift, p.z); f.ring.position.set(p.x, .19, p.z);
      var face = (u.face < 0 ? -1 : 1) * Math.PI / 2 * .72;
      f.face = f.face == null ? face : f.face + (face - f.face) * .25;
      f.obj.rotation.set(0, f.face, 0);
      if (u.hp > 0) {
        f.ring.visible = true;
        O.B3.animate(f.obj, t + f.obj.userData.t, f.walk);
        combatPose(f, u, Q);
      } else {
        f.ring.visible = false;
        deathSeq(f, u, Q);
      }
    });
    figs.forEach(function (f, u) { if (!seen.has(u)) { scene.remove(f.obj); scene.remove(f.ring); figs.delete(u); } });
    if (fireTick) fireTick(t); if (smokeTick) smokeTick(t); millMesh.forEach(function (g) { g.rotation.z = -t * .8; });
    var sh = opt.shake || 0, sx = sh > .2 ? (Math.random() - .5) * sh / 15 : 0, sy = sh > .2 ? (Math.random() - .5) * sh / 20 : 0;
    // 視窗：畫面座標 x 對到 field x，畫面往下對到 field y
    cam.left = eff.cx - 16 - 16 / eff.z + sx; cam.right = eff.cx - 16 + 16 / eff.z + sx; cam.top = -(eff.cy - 9) + 9 / eff.z + sy; cam.bottom = -(eff.cy - 9) - 9 / eff.z + sy; cam.updateProjectionMatrix();
    cam.position.set(0, 100 * SA, 100 * CA); cam.lookAt(0, 0, 0);
    R.render(scene, cam);
    return true;
  };
  // ─── 戰鬥動作 ───
  function ease(x) { return x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x); }
  function bump(x) { return x <= 0 || x >= 1 ? 0 : Math.sin(x * Math.PI); }
  function seg(x, a, b) { return ease((x - a) / (b - a)); }
  var ATKLEN = { greatsword: .5, axe: .46, lance: .4, spear: .36, sword: .34, rapier: .26, dagger: .26, claw: .3, bow: .5, staff: .45, tome: .45, stone: .45, branch: .45 };
  // 武器的揮擊：回傳右手、左手、武器、身體的角度與位移
  function swing(kind, x, big) {
    var o = { a0: null, a1: null, w: null, bx: 0, by: 0, bz: 0, lean: 0, twist: 0, step: 0, crouch: 0 }, k = big ? 1.25 : 1;
    if (kind === 'sword' || kind === 'greatsword') { // 舉到肩後 → 斜劈下去 → 收回
      var up = seg(x, 0, .38), dn = seg(x, .38, .55), back = seg(x, .7, 1);
      o.a0 = -.5 - 2.4 * up * k + (2.4 * k + 1.0) * dn - (-.5 + 1.0) * 0 + (.0 - .5) * 0; o.a0 = o.a0 * (1 - back) + -.5 * back;
      o.twist = (-.45 * up + .8 * dn) * (1 - back); o.lean = (-.12 * up + .32 * dn) * (1 - back) * k; o.step = (.25 * dn) * (1 - back) * k; o.crouch = .12 * dn * (1 - back);
      o.a1 = -.25 - .6 * up * (1 - dn);
    } else if (kind === 'rapier' || kind === 'dagger') { // 快速突刺（短劍刺兩下）
      var n = kind === 'dagger' ? 2 : 1, ph = (x * n) % 1, th = seg(ph, .3, .5) * (1 - seg(ph, .65, 1));
      o.a0 = -.6 - .9 * th; o.w = [Math.PI / 2 - .3 + 1.1 * th, 0, 0]; o.step = .35 * th * k; o.lean = .25 * th; o.a1 = -.25 + .5 * th;
    } else if (kind === 'lance' || kind === 'spear') { // 往後拉 → 往前刺
      var pull = seg(x, 0, .35), thr = seg(x, .35, .52), rec = seg(x, .65, 1), tw = (1 - rec);
      o.w = [.25 + (Math.PI / 2 - .25) * Math.min(1, pull * 2) * tw, 0, 0]; o.a0 = (-.6 - .4 * pull + -.8 * thr) * tw + -.6 * rec;
      o.step = (-.15 * pull + .55 * thr) * tw * k; o.lean = (-.1 * pull + .35 * thr) * tw; o.twist = (-.3 * pull + .35 * thr) * tw; o.crouch = .15 * thr * tw;
    } else if (kind === 'axe') { // 雙手高舉 → 重劈
      var up2 = seg(x, 0, .45), dn2 = seg(x, .45, .6), bk = seg(x, .72, 1);
      o.a0 = (-.5 - 2.7 * up2 + 3.3 * dn2) * (1 - bk) + -.5 * bk; o.a1 = (-.25 - 2.5 * up2 + 2.9 * dn2) * (1 - bk) + -.25 * bk;
      o.lean = (-.2 * up2 + .5 * dn2) * (1 - bk) * k; o.crouch = .25 * dn2 * (1 - bk); o.step = .2 * dn2 * (1 - bk);
    } else if (kind === 'bow') { // 舉弓 → 拉弦 → 放箭
      var raise = seg(x, 0, .25), draw = seg(x, .2, .6), rel = seg(x, .62, .7), down = seg(x, .8, 1);
      o.a1 = -1.3 - .3 * raise * (1 - down); o.a0 = (-.3 - 1.2 * draw + .9 * rel) * (1 - down) + -.5 * down; o.twist = -.25 * draw * (1 - rel); o.lean = -.08 * rel * (1 - down);
    } else if (kind === 'claw') { // 左右爪交替
      var s1 = bump(seg(x, 0, .5)), s2 = bump(seg(x, .45, .95));
      o.a0 = -.4 - 1.6 * s1; o.a1 = -.4 - 1.6 * s2; o.twist = .4 * (s1 - s2); o.step = .3 * (s1 + s2) * k; o.lean = .2 * (s1 + s2);
    } else { // 法杖、書、石：舉起來 → 往前推出法術
      var up3 = seg(x, 0, .45), push = seg(x, .45, .6), bk3 = seg(x, .75, 1);
      o.a0 = (-.9 - 1.6 * up3 + 1.2 * push) * (1 - bk3) + -.9 * bk3; o.a1 = (-.25 - 1.4 * up3 + .6 * push) * (1 - bk3) + -.25 * bk3;
      o.lean = (-.15 * up3 + .25 * push) * (1 - bk3); o.by = .12 * up3 * (1 - bk3);
    }
    return o;
  }
  function combatPose(f, u, Q) {
    var d = f.obj.userData, body = d.body, kind = d.weapon, t = Q.t;
    var a0 = d.arm0, a1 = body.parent ? d.arms[1].rotation.x : 0, wr = d.wpnR, lean = 0, twist = 0, step = 0, crouch = 0, side = 0, by = 0, head = 0;
    // 待戰：沒在走的時候武器舉在前面、身體微微起伏
    var idle = 1 - f.walk;
    a0 = a0 * (1 - idle * .4) + -.7 * idle * .4; crouch += .04 * idle * (1 + Math.sin(t * 5 + d.t));
    // 攻擊
    var at = u.atkT0 != null ? (t - u.atkT0) / (ATKLEN[kind] || .34) / (u.atkBig ? 1.15 : 1) : 9;
    var wset = null;
    if (at >= 0 && at < 1) { var o = swing(kind, at, u.atkBig); if (o.a0 != null) a0 = o.a0; if (o.a1 != null) a1 = o.a1; wset = o.w; lean += o.lean; twist += o.twist; step += o.step; crouch += o.crouch; by += o.by; }
    // 放招：舉起武器蓄力
    var ct = u.castT0 != null ? (t - u.castT0) / .55 : 9;
    if (ct >= 0 && ct < 1 && !(at >= 0 && at < 1)) { var c = bump(ct); a0 = a0 * (1 - c) + -2.6 * c; a1 = a1 * (1 - c) + -2.2 * c; lean -= .15 * c; by += .15 * c; }
    // 被打：往後仰、手甩開、退一步（大傷害退比較多、會小跳）
    var ht = u.hitT != null ? (t - u.hitT) / (u.hitBig ? .45 : .3) : 9;
    if (ht >= 0 && ht < 1) {
      var h = ht < .15 ? ht / .15 : Math.pow(1 - (ht - .15) / .85, 2), kb = u.hitBig ? 1 : .55;
      lean -= .5 * h * kb; head -= .4 * h * kb; a1 -= .9 * h * kb; a0 -= .5 * h * kb; step -= .35 * h * kb; crouch += .1 * h; by += u.hitBig ? .15 * bump(ht) : 0;
      side += (Math.random() - .5) * .04 * h;
    }
    // 閃避：側身閃開
    var dg = u.dodgeT != null ? (t - u.dodgeT) / .35 : 9;
    if (dg >= 0 && dg < 1) { var e = bump(dg); side += .7 * e; lean -= .15 * e; twist += .5 * e; }
    // 暈眩：搖晃
    if (u.st && u.st.stun > 0) { lean += Math.sin(t * 6) * .08; head += Math.sin(t * 9) * .2; }
    // 套用（人偶面向 +Z：往前 = +Z，往後仰 = rotation.x 負）
    var mounted = !!d.mount;
    d.arms[0].rotation.x = a0; d.arms[1].rotation.x = a1;
    if (d.wpn) { if (wset) d.wpn.rotation.set(wset[0], wset[1], wset[2]); else d.wpn.rotation.copy(wr); }
    var baseY = mounted ? d.mount.seatY - 1.15 : 0;
    body.rotation.x = lean * (mounted ? .6 : 1); body.rotation.y = twist; body.rotation.z = 0;
    body.position.z = (mounted ? d.mount.seatZ : 0) + step * (mounted ? .4 : 1);
    body.position.x = side;
    body.position.y = (mounted ? body.position.y : body.position.y) - crouch * .5 + by;
    d.head.rotation.x = head;
    if (mounted) { var rear = (at >= 0 && at < 1 ? bump(at) * .25 : 0) - (ht >= 0 && ht < 1 ? bump(ht) * .12 : 0); d.mount.group.rotation.x = -rear; d.mount.group.position.z = step * .6; }
    if (!mounted) d.legs.forEach(function (lg, i) { if (step > .05 || step < -.05) lg.rotation.x += (i ? -1 : 1) * step * .9; });
  }
  // ─── 倒下的連續動作 ───
  // 0～.3 秒：被打退、往後踉蹌；.3～.75：往後倒下（騎兵摔下馬、坐騎側倒）；.75～1.5：躺著、落地彈一下；
  // 1.5～2.3：零件鬆開、輕輕散開；2.3～3：零件縮小沉進地面
  function deathSeq(f, u, Q) {
    var d = f.obj.userData, body = d.body, tt = Math.max(0, (u.dead || 1) - 1), dir = u.dieDir || -(u.face || 1);
    var mounted = !!d.mount, sideSign = (dir > 0) === (f.face > 0) ? 1 : -1; // 被打的方向：從正面還是背面
    if (!f.dz) f.dz = { y0: body.position.y };
    // 整個人偶往被打的方向滑退
    var slide = (u.dieBig ? 1.3 : .9) * ease(Math.min(1, tt / .6));
    f.obj.position.x += dir * slide;
    if (tt < 1.5) {
      var stag = seg(tt, 0, .25), fall = seg(tt, .25, .75), land = tt > .75 ? Math.exp(-(tt - .75) * 9) * Math.sin((tt - .75) * 22) * .12 : 0;
      d.arms[0].rotation.x = d.arm0 - 1.6 * stag + .9 * fall; d.arms[1].rotation.x = -.25 - 1.9 * stag + 1.2 * fall;
      d.head.rotation.x = -.5 * stag + .2 * fall;
      var back = -sideSign * (Math.PI / 2 - .08);
      body.rotation.set(-.35 * stag * sideSign + (back + .35 * sideSign) * fall + land, 0, 0);
      body.position.y = f.dz.y0 * (1 - fall) + (mounted ? .3 : .25) * fall;
      body.position.z = (mounted ? d.mount.seatZ : 0) - sideSign * (.3 * stag + (mounted ? 1.6 : .6) * fall);
      if (!mounted) d.legs.forEach(function (lg, i) { lg.rotation.x = (i ? .4 : -.3) * stag * (1 - fall); });
      if (mounted) { d.mount.group.rotation.z = (Math.PI / 2 - .15) * seg(tt, .35, .9) * (u.face > 0 ? 1 : -1); d.mount.group.position.y = .4 * seg(tt, .35, .9); d.mount.legs.forEach(function (lg, i) { lg.rotation.x = Math.sin(tt * 12 + i) * .3 * (1 - seg(tt, .6, 1)); }); }
      return;
    }
    // 零件鬆開
    if (!f.parts) {
      f.parts = [];
      var root = f.obj;
      root.updateMatrixWorld(true);
      var list = body.children.slice(); if (mounted) list = list.concat(d.mount.group.children.slice());
      list.forEach(function (c) {
        root.attach(c);
        var a = Math.random() * 6.283, sp = .8 + Math.random() * 1.4;
        f.parts.push({ o: c, p0: c.position.clone(), r0: c.rotation.clone(), s0: c.scale.clone(), v: new T.Vector3(Math.cos(a) * sp, 1.5 + Math.random() * 2.5, Math.sin(a) * sp), w: new T.Vector3(Math.random() * 6 - 3, Math.random() * 6 - 3, Math.random() * 6 - 3) });
      });
    }
    var k = tt - 1.5, fl = Math.min(k, .8), shrink = 1 - seg(tt, 2.3, 3.0);
    f.parts.forEach(function (p) {
      var y = p.p0.y + p.v.y * fl - 7 * fl * fl, floor = .15;
      var landed = y <= floor;
      p.o.position.set(p.p0.x + p.v.x * fl, Math.max(floor, y) - (1 - shrink) * .6, p.p0.z + p.v.z * fl);
      if (!landed) p.o.rotation.set(p.r0.x + p.w.x * fl, p.r0.y + p.w.y * fl, p.r0.z + p.w.z * fl);
      p.o.scale.copy(p.s0).multiplyScalar(Math.max(.001, shrink));
    });
    f.obj.visible = tt < 3.0;
  }
})();
