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
  // 場地大小（格）：由 duel.js 傳進來；HX、HY 是中心，TSd 是 2D 畫面每格的像素
  var FWd = 32, FHd = 18, HX = 16, HY = 9, TSd = 30, SXd = 1, SYd = 1;
  function setDims(fw, fh) { FWd = fw || 32; FHd = fh || 18; HX = FWd / 2; HY = FHd / 2; TSd = 960 / FWd; SXd = FWd / 32; SYd = FHd / 18; }
  function W(x, y) { return new T.Vector3(x - HX, 0, (y - HY) / SA); }
  D.W = W;
  var aff = [1, 0, 0, 1, 0, 0];
  D.affine = function () { return aff; };
  // 地面 (x, y) 加上高度 h（世界單位）→ 960×540 畫面像素
  D.project = function (x, y, h) { var v = W(x, y); v.y = h || 0; v.project(cam); return [(v.x + 1) / 2 * 960, (1 - v.y) / 2 * 540]; };
  D.topH = function (u) { return (LK(u) && LK(u).mount ? 5.0 : 4.3) * FS; };
  D.CA = CA;
  // 人偶在畫面上的高度（像素），給血條定位
  D.figH = function (u) { return (LK(u) && LK(u).mount ? 5.0 : 4.3) * FS * CA * TSd; };
  function ensure(host, ref) {
    if (R) { if (cvs.parentNode !== host) host.insertBefore(cvs, ref); return true; }
    try {
      cvs = document.createElement('canvas'); cvs.id = 'duel-3d'; host.insertBefore(cvs, ref);
      R = new T.WebGLRenderer({ canvas: cvs, antialias: true }); R.debug.checkShaderErrors = false;   // 不要每個新著色器都同步檢查（會卡住畫面）
      R.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); R.setSize(960, 540, false);
      R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.toneMapping = T.ACESFilmicToneMapping;
      cam = new T.OrthographicCamera(-16, 16, 9, -9, .1, 300);
      return true;
    } catch (e) { failed = true; if (cvs && cvs.parentNode) cvs.parentNode.removeChild(cvs); return false; }
  }
  // 自動鏡頭：跟著戰況推近、平移；有人放招時再往他靠一點
  var view = { z: 1, cx: 16, cy: 9 }, eff = { z: 1, cx: 16, cy: 9 }, U = { zoom: 1, px: 0, py: 0, yaw: 0, dp: 0 };
  D.view = function () { return D.on() && R && cvs && cvs.style.display !== 'none' ? eff : null; };
  D.resetUser = function () { U.zoom = 1; U.px = 0; U.py = 0; U.yaw = 0; U.dp = 0; };
  D.user = U;
  D.rotated = function () { return Math.abs(U.yaw) > .004 || Math.abs(U.dp) > .004; };
  // 玩家自己調視角：左鍵拖曳平移、右鍵（或 Ctrl＋左鍵）拖曳旋轉、滾輪／雙指縮放、雙擊重設
  function bind(el) {
    if (el._d3bound) return; el._d3bound = true; el.style.touchAction = 'none';
    var drag = null, pts = {};
    el.addEventListener('pointerdown', function (e) { pts[e.pointerId] = [e.clientX, e.clientY]; drag = { x: e.clientX, y: e.clientY, px: U.px, py: U.py, yaw: U.yaw, dp: U.dp, rot: e.button === 2 || e.button === 1 || e.ctrlKey }; if (e.button === 1) e.preventDefault(); });
    el.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    window.addEventListener('pointermove', function (e) {
      if (!pts[e.pointerId]) return;
      var ids = Object.keys(pts);
      if (ids.length === 2) { var a = pts[ids[0]], b = pts[ids[1]], d0 = Math.hypot(a[0] - b[0], a[1] - b[1]); pts[e.pointerId] = [e.clientX, e.clientY]; a = pts[ids[0]]; b = pts[ids[1]]; var d1 = Math.hypot(a[0] - b[0], a[1] - b[1]); if (d0 > 0) U.zoom = Math.max(.6, Math.min(2.2, U.zoom * d1 / d0)); return; }
      pts[e.pointerId] = [e.clientX, e.clientY];
      if (!drag) return; var r = el.getBoundingClientRect(), k = FWd / r.width / eff.z;
      if (drag.rot) { U.yaw = drag.yaw - (e.clientX - drag.x) * .006; U.dp = Math.max(-.4, Math.min(.65, drag.dp + (e.clientY - drag.y) * .004)); }
      else { var c = Math.cos(U.yaw), sn = Math.sin(U.yaw), sp = Math.sin(A + U.dp), dx = (e.clientX - drag.x) * k, dy = (e.clientY - drag.y) * k; U.px = drag.px - (dx * c + dy * sn / sp); U.py = drag.py - (-dx * sn + dy * c / sp) * SA; }
    });
    function up(e) { delete pts[e.pointerId]; drag = null; }
    window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    el.addEventListener('wheel', function (e) { U.zoom = Math.max(.6, Math.min(2.2, U.zoom * (e.deltaY > 0 ? .9 : 1.1))); e.preventDefault(); }, { passive: false });
    el.addEventListener('dblclick', function () { D.resetUser(); });
  }
  function effView() {
    var z = Math.max(1, Math.min(2.6 * SXd, view.z * U.zoom)), cx = view.cx + U.px, cy = view.cy + U.py;
    cx = Math.max(HX / z, Math.min(FWd - HX / z, cx)); cy = Math.max(HY / z, Math.min(FHd - HY / z, cy));
    eff.z = z; eff.cx = cx; eff.cy = cy;
  }
  function autoCam(Q, dt) {
    var al = Q.units.filter(function (u) { return u.hp > 0; });
    if (!al.length) return;
    var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    al.forEach(function (u) { x0 = Math.min(x0, u.x); x1 = Math.max(x1, u.x); y0 = Math.min(y0, u.y); y1 = Math.max(y1, u.y); });
    var cx = (x0 + x1) / 2, cy = (y0 + y1) / 2 - 1.2, z = Math.min(FWd / (x1 - x0 + 10), FHd / (y1 - y0 + 7));
    var caster = al.filter(function (u) { return u.say && u.say.t < .9; })[0];
    if (caster) { cx = cx * .6 + caster.x * .4; cy = cy * .6 + (caster.y - 1.2) * .4; z *= 1.12; }
    var zmax = caster ? 1.6 : 1.4;   // 不要推太近，讓人看得出場地的大小
    if (Q.phase !== 'battle' || Q.t < 1.5) z = Math.min(z, 1.1);
    z = Math.max(1, Math.min(zmax, z));
    cx = Math.max(HX / z, Math.min(FWd - HX / z, cx)); cy = Math.max(HY / z, Math.min(FHd - HY / z, cy));
    var k = 1 - Math.exp(-dt * 2.2);
    view.z += (z - view.z) * k; view.cx += (cx - view.cx) * k; view.cy += (cy - view.cy) * k;
    view.cx = Math.max(HX / view.z, Math.min(FWd - HX / view.z, view.cx)); view.cy = Math.max(HY / view.z, Math.min(FHd - HY / view.z, view.cy));
  }
  D.resetView = function () { view.z = 1; view.cx = HX; view.cy = HY; };
  D.hide = function () { if (cvs) cvs.style.display = 'none'; };
  // ─── 場地 ───
  function lighten(c, k) { var t = [232, 228, 214]; return '#' + [1, 3, 5].map(function (i, j) { var v = parseInt(c.substr(i, 2), 16); v = Math.round(v + (t[j] - v) * k); return (v < 16 ? '0' : '') + v.toString(16); }).join(''); }
  function buildField(terr, night, TERR) {
    var B = O.B3; scene = new T.Scene(); figs.forEach(function (f) { f.obj = null; }); figs = new Map();
    // 地面調淡一點，積木小人才看得清楚
    var gc = ((TERR[terr] && TERR[terr].ground) || ['#6a7a48', '#64743f', '#70804c']).map(function (c) { return lighten(c, terr === 'snow' ? .25 : .38); });
    scene.background = new T.Color(night ? '#141a24' : '#6a7a88');
    scene.add(new T.HemisphereLight(night ? '#7a8ab8' : '#fff4e0', night ? '#3a3a44' : '#4a4436', night ? 2.2 : 1.35));
    var fill = new T.DirectionalLight(night ? '#d8c8b8' : '#ffffff', night ? 1.1 : .4); fill.position.set(0, 30, 80); scene.add(fill);
    var sun = new T.DirectionalLight(night ? '#9aaad8' : '#fff0d8', night ? 1.2 : 2.3); sun.position.set(-14, 30, 18); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    var sc = sun.shadow.camera; sc.left = -26 * SXd; sc.right = 26 * SXd; sc.top = 22 * SYd; sc.bottom = -22 * SYd; sun.shadow.mapSize.set(3072, 3072); sc.far = 90; sun.shadow.bias = -.0005; scene.add(sun);
    R.toneMappingExposure = night ? 1.3 : 1.2;
    var b = B.Builder(), seed = 9, r = function () { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    var fires = [], smokes = [];
    // 場景道具照原本 32×18 的位置擺，換算到放大後的場地（道具本身大小不變）
    function at(x, y) { return W(x * SXd, y * SYd); }
    // 底板：凸點底板＋零散的平板磚
    var x0 = -19 * SXd, x1 = 19 * SXd, z0 = -15 * SYd, z1 = 16 * SYd;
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
      for (var cx2 = -18 * SXd; cx2 < 18 * SXd; cx2 += 1.6) { var ch2 = 1.5 + r() * 2.2; for (var cl = 0; cl < ch2; cl += .7) b.add('box', ['#7e7a70', '#8a8478', '#726e64'][(r() * 3) | 0], cx2 + (r() - .5) * .3, cl, at(0, .7).z - r() * .5, 1.6, .7, 1.4); }
      for (var h2 = 0; h2 < 6; h2++) boulder(at(r() * 32, edgeY()), .7 + r() * .6); for (var h3 = 0; h3 < 8; h3++) rock(at(r() * 32, r() * 18), .5 + r() * .6);
      deadTree(at(5, 1.8)); deadTree(at(26, 17.2)); banner(at(29.5, 2.4), '#5a2e2e'); banner(at(2.5, 2.4), '#3e5470');
      for (var h4 = 0; h4 < 18; h4++) tuft(at(r() * 32, r() * 18), '#8a8460'); campfire(at(17, 17.3)); tent(at(22, 1.6), '#8a7452');
    }
    if (terr === 'river') {
      for (var rv = 0; rv < 6; rv++) tree(at(r() < .5 ? r() * 10 : 22 + r() * 10, .2 + r() * 1.3), 1, false);
      for (var rv2 = 0; rv2 < 10; rv2++) reeds(W(HX + (r() < .5 ? -1 : 1) * (2.0 + r() * .6), r() * FHd));
      for (var rv3 = 0; rv3 < 8; rv3++) b.add('cyl', '#5e7a3e', (r() - .5) * 2.4, -.02, at(0, r() * 18).z, .6, .04, .6);
      for (var rv4 = 0; rv4 < 20; rv4++) flower(at(r() * 32, r() * 18)); for (var rv5 = 0; rv5 < 22; rv5++) tuft(at(r() * 32, r() * 18));
      var dk = W(HX, 16.6 * SYd); for (var pl = 0; pl < 5; pl++) b.add('box', '#7e5a38', dk.x - 1.6 + pl * .8, .05, dk.z, .74, .14, 2.0); [-1, 1].forEach(function (sZ) { b.add('cyl', '#5a3e28', dk.x - 1.8, -.4, dk.z + sZ * .9, .2, .8, .2); b.add('cyl', '#5a3e28', dk.x + 1.8, -.4, dk.z + sZ * .9, .2, .8, .2); });
      b.add('box', '#7a5a3a', 0, -.05, at(0, 3).z, 1.2, .3, 2.6, .3); bush(at(4, 17.2)); bush(at(28, 1.4)); barrel(at(20, 17.2)); crates(at(10, 1.6));
    }
    if (terr === 'snow') {
      for (var s0 = 0; s0 < 10; s0++) tree(at(r() * 32, .1 + r() * 1.6), 1.1, true, true);
      for (var s1 = 0; s1 < 5; s1++) tree(sideP(), 1, true, true);
      for (var s2 = 0; s2 < 6; s2++) rock(at(r() * 32, r() * 18), .9, '#8a8e92'); for (var s3 = 0; s3 < 5; s3++) b.add('box', '#c8dce8', at(r() * 32, r() * 18).x, .02, at(r() * 32, r() * 18).z, 1.4 + r(), .04, 1 + r(), r(), { op: .6 });
      snowman(at(6, 16.9)); snowman(at(27, 2.0));
      var cb = at(14, 2.2); for (var cl2 = 0; cl2 < 5; cl2++) b.tilt(0, Math.PI / 2, function () { b.add('cyl', '#6a4a2e', cb.x + 1.6, cl2 * .42, cb.z, .42, 3.2, .42); }); b.add('prism', '#eef0f2', cb.x, 2.1, cb.z, 3.8, 1.3, 2.6); b.add('box', '#4a3422', cb.x, 0, cb.z + .4, .7, 1.2, .06); b.add('box', night ? '#f0c060' : '#8ab0c0', cb.x + 1.0, .9, cb.z + .4, .5, .4, .05, 0, night ? { glow: 1.2 } : { op: .7 });
      smokes.push(new T.Vector3(cb.x - 1.2, 3.2, cb.z)); b.add('box', '#7a5a4a', cb.x - 1.2, 2.2, cb.z, .4, 1.0, .4);
      campfire(at(22, 17.2)); logH(at(9, 17.3), 1.8); crates(at(18, 1.8));
    }
    if (city) {
      var HS = [['#c8b896', '#8a4a36'], ['#d4c8aa', '#4e5e6e'], ['#bfae8c', '#5a6e48'], ['#c0c4c0', '#3e5470']];
      for (var hx = -15 * SXd; hx < 16 * SXd; hx += 4.6) {
        var hs = HS[(r() * 4) | 0], zc = at(0, 2.7).z - 1.35, hh = 2.6 + r() * .8;
        for (var hl = 0; hl < 4; hl++) b.add('box', hl % 2 ? hs[0] : O.shade(hs[0], -.06), hx, hl * hh / 4, zc, 4.0, hh / 4 - .02, 2.6);
        b.add('prism', hs[1], hx, hh, zc, 4.6, 1.5, 2.9);
        b.add('box', '#5a3a24', hx - .8, 0, zc + 1.31, .8, 1.4, .08);
        b.add('box', night ? '#f0c060' : '#8ab0c0', hx + .9, 1.1, zc + 1.31, .8, .7, .06, 0, night ? { glow: 1.1 } : { op: .75 });
        b.add('box', hs[1], hx + .9, 1.82, zc + 1.4, 1.0, .1, .3);
        b.add('box', '#7a5a4a', hx - 1.2, hh + .5, zc - .5, .45, 1.2, .45); smokes.push(new T.Vector3(hx - 1.2, hh + 1.8, zc - .5));
        if (r() < .5) b.add('box', ['#3e5470', '#7a3434', '#5a6e48'][(r() * 3) | 0], hx + 1.6, 1.0, zc + 1.34, .5, 1.1, .04);
      }
      var zf = at(0, 18.3).z;
      for (var wx = -18 * SXd; wx < 18 * SXd; wx += 1.2) b.add('box', ['#8a8680', '#949088', '#7e7a74'][(r() * 3) | 0], wx + .6, 0, zf, 1.16, .7, 1.0);
      for (var tq = -14 * SXd; tq <= 14 * SXd; tq += 7) { var tp = W(tq + HX, 2.9 * SYd); b.add('box', '#4a3626', tp.x, 0, tp.z + .4, .2, 1.6, .2); fires.push(new T.Vector3(tp.x, 1.6, tp.z + .4)); }
      stall(at(5, 3.6), '#7a3434'); stall(at(26, 3.6), '#3e5470'); fountain(at(16, 3.4)); well(at(1.4, 10));
      barrel(at(9, 3.3)); barrel(at(9.8, 3.5)); crates(at(21, 3.3)); lamp(at(30.6, 6)); lamp(at(30.6, 13)); lamp(at(1.2, 15)); rack(at(13, 17.0)); banner(at(30.8, 9.5), '#3e5470');
      for (var cp = 0; cp < 6; cp++) b.add('box', '#5e6e44', at(r() * 32, 4 + r() * 12).x, .06, at(r() * 32, 4 + r() * 12).z, .3, .05, .3);
    }
    // 場地變大：多撒一些草叢、花、石頭，空地才不會太空
    if (!city) { var tc = { plain: grass[0], forest: '#4e6a38', hill: '#8a8460', river: grass[1], snow: '#a8b0a8' }[terr] || grass[0], extra = Math.round(30 * (SXd * SYd - 1)); for (var ex = 0; ex < extra; ex++) { var ep = at(r() * 32, r() * 18); if (water && Math.abs(ep.x) < 2.4) continue; if (terr === 'snow') rock(ep, .5 + r() * .4, '#8a8e92'); else if (r() < .7) tuft(ep, tc); else if (terr === 'hill') rock(ep, .5 + r() * .5); else flower(ep); } for (var ex2 = 0; ex2 < Math.round(6 * (SXd - 1) * 2); ex2++) { var tp2 = band(); if (!(water && Math.abs(tp2.x) < 3)) tree(tp2, 1 + r() * .2, terr === 'snow' || r() < .4, terr === 'snow'); } }
    if (night && !city) for (var nt = 0; nt < 3; nt++) { var np = at(4 + nt * 12, .9); b.add('box', '#4a3626', np.x, 0, np.z, .2, 1.6, .2); fires.push(new T.Vector3(np.x, 1.6, np.z)); }
    scene.add(b.build());
    lamps.forEach(function (p) { var L = new T.PointLight('#f0b860', 4, 7, 1.8); L.position.copy(p); scene.add(L); });
    millMesh = mills.map(function (h) { var g = new T.Group(); g.position.copy(h); for (var i = 0; i < 4; i++) { var bl = B.box(.36, 2.4, .06, B.mat('#e4dcc8'), 0, 1.25, 0); var arm = new T.Group(); arm.rotation.z = i * Math.PI / 2; arm.add(bl); arm.add(B.box(.08, 2.5, .08, B.mat('#6a4a2e'), 0, 1.25, .04)); g.add(arm); } scene.add(g); return g; });
    fireTick = O.B3.makeFires(scene, fires, 4); smokeTick = O.B3.makeSmoke(scene, smokes);
  }
  // ─── 戰場設施（箭樓、投石車、糧倉、戰鼓、帥旗、祭壇、拒馬、火藥桶、水井、陷坑）───
  var facMeshes = new Map(), OWNC = { 0: '#4a7ac0', 1: '#c0503a' };
  function facModel(f) {
    var B = O.B3, b = B.Builder(), g = new T.Group(), flag = null, arm = null, W1 = '#6a4a30', W2 = '#8a6a44', W3 = '#4a3422', ST = '#8a8478', ST2 = '#6e6a62';
    function flagOn(x, y, z, w, h) { var m = new T.Mesh(new T.BoxGeometry(w, h, .05), new T.MeshStandardMaterial({ color: '#8a826e', roughness: .8 })); m.geometry.translate(w / 2, 0, 0); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; }
    switch (f.k) {
      case 'tower': // 四根柱子、兩層平台、欄杆、屋頂
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (c) { b.add('box', W3, c[0] * .85, 0, c[1] * .85, .22, 3.4, .22); });
        b.tilt(0, .55, function () { b.add('box', W1, 0, .5, .85, .12, 2.0, .1); }); b.tilt(0, -.55, function () { b.add('box', W1, 0, .5, -.85, .12, 2.0, .1); });
        b.add('box', W2, 0, 1.6, 0, 2.0, .14, 2.0); b.add('box', W2, 0, 3.0, 0, 2.3, .18, 2.3);
        [[0, 1.12, 2.3, .08], [0, -1.12, 2.3, .08]].forEach(function (r) { b.add('box', W1, r[0], 3.18, r[1], r[2], .5, r[3]); }); [[1.12, 0], [-1.12, 0]].forEach(function (r) { b.add('box', W1, r[0], 3.18, r[1], .08, .5, 2.3); });
        for (var i = -1; i <= 1; i++) b.add('box', W1, i * .7, 3.18, 1.14, .14, .7, .14);
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (c) { b.add('box', W3, c[0] * 1.0, 3.18, c[1] * 1.0, .14, 1.1, .14); });
        b.add('prism', '#5a3a2a', 0, 4.25, 0, 2.8, .9, 2.8); b.add('box', '#4a2e22', 0, 4.2, 0, 2.9, .08, 2.9);
        b.add('box', '#9a9ea4', .3, 3.4, .5, .5, .06, .06); // 架在欄杆上的弩
        flag = flagOn(0, 5.4, 0, .8, .5); b.add('cyl', W3, 0, 4.9, 0, .06, 1.0, .06);
        break;
      case 'catapult': // 底座、四輪、支架、投臂
        b.add('box', W1, 0, .45, 0, 2.6, .22, 1.3); [-.55, .55].forEach(function (z) { b.add('box', W2, 0, .3, z, 2.8, .16, .16); });
        b.tilt(Math.PI / 2, 0, function () { [[-.9, -.72], [.9, -.72], [-.9, .6], [.9, .6]].forEach(function (c) { b.add('cyl', '#3a2a1c', c[0], .45, c[1], .9, .14, .9); }); });
        [-.45, .45].forEach(function (z) { b.tilt(0, .35, function () { b.add('box', W3, -.15, .55, z, .16, 1.5, .16); }); b.tilt(0, -.35, function () { b.add('box', W3, .15, .55, z, .16, 1.5, .16); }); });
        b.add('box', W1, 0, 1.85, 0, .18, .18, 1.1); b.add('box', '#5a5a5e', -.9, .67, 0, .7, .6, .7);
        arm = new T.Group(); arm.position.set(0, 1.9, 0);
        var beam = B.box(.16, 2.6, .16, B.mat(W2), 0, 1.0, 0); arm.add(beam); var cup = B.box(.5, .2, .5, B.mat(W3), 0, 2.25, 0); arm.add(cup); arm.add(B.sph(.2, B.mat('#7a7268'), 0, 2.45, 0));
        arm.rotation.z = -1.0; g.add(arm); flag = flagOn(1.25, 1.2, 0, .5, .35); b.add('cyl', W3, 1.25, .55, 0, .05, .9, .05);
        break;
      case 'granary': // 圓糧倉、尖頂、門、米袋
        b.add('cyl', '#9a8458', 0, 0, 0, 2.2, 1.8, 2.2); b.add('cyl', '#7a6644', 0, .6, 0, 2.26, .1, 2.26); b.add('cyl', '#7a6644', 0, 1.3, 0, 2.26, .1, 2.26);
        b.add('cone', '#b8a060', 0, 1.8, 0, 2.8, 1.2, 2.8); b.add('box', '#3a2a1c', 0, 0, 1.08, .6, 1.0, .06);
        [[1.3, .6], [1.6, .2], [1.45, .4]].forEach(function (c, i) { b.add('sph', '#c8b88a', c[0], .2 + (i === 2 ? .35 : 0), c[1], .55, .5, .5); });
        flag = flagOn(0, 3.3, 0, .6, .4); b.add('cyl', W3, 0, 2.9, 0, .05, .8, .05);
        break;
      case 'drum': // 鼓架上的大鼓、兩支鼓槌
        [-.7, .7].forEach(function (x) { b.add('box', W3, x, 0, 0, .14, 1.5, .14); b.tilt(.4, 0, function () { b.add('box', W3, x, 0, .2, .12, 1.2, .12); }); });
        b.add('box', W1, 0, 1.2, 0, 1.6, .12, .14);
        b.tilt(Math.PI / 2, 0, function () { b.add('cyl', '#7a3a2a', 0, 1.6, -.5, 1.3, 1.0, 1.3); b.add('cyl', '#c8b890', 0, 1.6, -.53, 1.36, .06, 1.36); b.add('cyl', '#c8b890', 0, 1.6, .47, 1.36, .06, 1.36); });
        b.tilt(0, .6, function () { b.add('cyl', W2, .6, 1.4, .7, .07, .8, .07); }); b.tilt(0, -.6, function () { b.add('cyl', W2, -.6, 1.4, .7, .07, .8, .07); });
        flag = flagOn(.85, 2.2, 0, .45, .3); b.add('cyl', W3, .85, 1.3, 0, .04, 1.1, .04);
        break;
      case 'banner': // 高旗桿、大旗
        b.add('cyl', '#7a746a', 0, 0, 0, .9, .3, .9); b.add('cyl', W3, 0, .3, 0, .14, 5.2, .14); b.add('sph', '#c8a050', 0, 5.5, 0, .26, .26, .26); b.add('box', W3, .8, 5.15, 0, 1.6, .08, .08);
        flag = flagOn(.08, 4.3, 0, 1.5, 1.6);
        break;
      case 'altar': // 三層石台、香爐、燭火
        b.add('box', ST2, 0, 0, 0, 2.4, .3, 1.8); b.add('box', ST, 0, .3, 0, 1.9, .3, 1.4); b.add('box', '#9a948a', 0, .6, 0, 1.3, .5, .9);
        b.add('cyl', '#8a5a3a', 0, 1.1, 0, .6, .4, .6); b.add('cyl', '#6a4a2e', 0, 1.5, 0, .7, .06, .7);
        [-.5, .5].forEach(function (x) { b.add('cyl', '#e0d8c0', x, 1.1, .25, .1, .35, .1); b.add('sph', '#f0c060', x, 1.5, .25, .1, .16, .1, 0, { glow: 1.2 }); });
        for (var k = 0; k < 3; k++) b.add('cyl', '#8a8478', 0, 1.6 + k * .18, 0, .03, .14, .03);
        flag = flagOn(-1.0, 1.9, -.6, .45, .3); b.add('cyl', W3, -1.0, .6, -.6, .04, 1.5, .04);
        break;
      case 'barricade': // 三組交叉的尖木樁
        for (var bx = -1; bx <= 1; bx++) {
          b.tilt(0, .7, function () { b.add('box', W1, bx * 1.0, 0, 0, .16, 1.6, .16); b.add('cone', '#c8b890', bx * 1.0, 1.6, 0, .16, .3, .16); });
          b.tilt(0, -.7, function () { b.add('box', W1, bx * 1.0, 0, 0, .16, 1.6, .16); b.add('cone', '#c8b890', bx * 1.0, 1.6, 0, .16, .3, .16); });
        }
        b.add('box', W2, 0, .55, 0, 3.0, .12, .12);
        break;
      case 'powder': // 三個火藥桶（炸過只剩焦痕）
        if (f.used) { b.add('cyl', '#2a2420', 0, 0, 0, 2.2, .04, 2.2); b.add('box', '#3a2a1c', .4, 0, .2, .5, .12, .2, .6); b.add('box', '#3a2a1c', -.5, 0, -.1, .4, .1, .2, -.4); break; }
        [[-.5, .2], [.45, .25], [0, -.4]].forEach(function (c) { b.add('cyl', '#6a4a2a', c[0], 0, c[1], .75, .9, .75); b.add('cyl', '#9a3a2a', c[0], .2, c[1], .78, .1, .78); b.add('cyl', '#9a3a2a', c[0], .62, c[1], .78, .1, .78); b.add('cyl', '#3a2a1c', c[0], .9, c[1], .1, .2, .1); });
        b.add('box', '#c8b890', -.5, .4, .58, .3, .2, .02);
        break;
      case 'well':
        b.add('cyl', '#8a8680', 0, 0, 0, 1.5, .8, 1.5); b.add('cyl', '#2e4a5e', 0, .62, 0, 1.2, .16, 1.2); [-1, 1].forEach(function (sX) { b.add('box', W1, sX * .65, .8, 0, .14, 1.3, .14); });
        b.add('prism', '#8a4a36', 0, 2.05, 0, 1.8, .7, 1.2); b.tilt(0, Math.PI / 2, function () { b.add('cyl', W2, -.6, 1.75, 0, .14, 1.2, .14); }); b.add('cyl', '#7a5434', .1, 1.0, 0, .3, .3, .3);
        break;
      case 'trap': // 偽裝的陷坑；踩到後露出坑與尖樁
        if (f.sprung) { b.add('cyl', '#1e1a14', 0, 0, 0, 2.0, .04, 2.0); for (var sp = 0; sp < 7; sp++) { var a = sp / 7 * 6.283; b.add('cone', '#8a6a44', Math.cos(a) * .55, 0, Math.sin(a) * .55, .14, .55, .14); } b.add('box', '#7a6a44', .8, 0, .5, .8, .06, .2, .7); }
        else b.add('cyl', '#5a5038', 0, 0, 0, 1.8, .03, 1.8, 0, { op: .35 });
        break;
    }
    g.add(b.build()); g.traverse(function (m) { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    return { g: g, flag: flag, arm: arm };
  }
  function syncFacs(Q, t) {
    var seen = new Set();
    (Q.facs || []).forEach(function (f) {
      var key = f.k + '|' + !!f.used + '|' + !!f.sprung, m = facMeshes.get(f);
      if (m && m.key !== key) { scene.remove(m.g); m = null; }
      if (!m) { m = facModel(f); m.key = key; scene.add(m.g); facMeshes.set(f, m); }
      seen.add(f);
      var p = W(f.x, f.y); m.g.position.set(p.x, 0, p.z);
      if (m.flag) { m.flag.material.color.set(OWNC[f.owner] || '#8a826e'); m.flag.rotation.y = Math.sin(t * 3 + f.x) * .25; }
      if (m.arm) { // 投石：佔領的一方在冷卻快好時把投臂拉下，射出時甩上去
        var fire = f.fireT != null ? (Q.t - f.fireT) : 9, sw = fire < .25 ? fire / .25 : 1;
        m.arm.rotation.z = fire < .6 ? -1.0 + 1.9 * Math.sin(Math.min(1, sw) * Math.PI / 2) * (1 - Math.max(0, fire - .25) / .35) : -1.0;
      }
    });
    facMeshes.forEach(function (m, f) { if (!seen.has(f)) { scene.remove(m.g); facMeshes.delete(f); } });
  }
  // ─── 每格畫面 ───
  // Q：duel.js 的狀態；opt：{ terr, night, TERR, shake, t, host, ref }
  D.render = function (Q, opt) {
    if (!ensure(opt.host, opt.ref)) return false;
    cvs.style.display = '';
    if ((opt.FW || 32) !== FWd || (opt.FH || 18) !== FHd) { setDims(opt.FW, opt.FH); key = ''; }
    var k = opt.terr + '|' + !!opt.night;
    if (k !== key || !scene) { key = k; buildField(opt.terr, opt.night, opt.TERR); facMeshes = new Map(); shotMeshes = new Map(); }
    syncFacs(Q, opt.t || 0);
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
    syncShots(Q);
    if (fireTick) fireTick(t); if (smokeTick) smokeTick(t); millMesh.forEach(function (g) { g.rotation.z = -t * .8; });
    var sh = opt.shake || 0, sx = sh > .2 ? (Math.random() - .5) * sh / 15 : 0, sy = sh > .2 ? (Math.random() - .5) * sh / 20 : 0;
    // 視窗：畫面座標 x 對到 field x，畫面往下對到 field y
    cam.left = -HX / eff.z + sx; cam.right = HX / eff.z + sx; cam.top = HY / eff.z + sy; cam.bottom = -HY / eff.z + sy; cam.updateProjectionMatrix();
    var pa = A + U.dp, tg = W(eff.cx, eff.cy); cam.position.set(tg.x + 100 * Math.cos(pa) * Math.sin(U.yaw), 100 * Math.sin(pa), tg.z + 100 * Math.cos(pa) * Math.cos(U.yaw)); cam.lookAt(tg); cam.updateMatrixWorld();
    // 2D 疊圖用：地面 (x, y) → 畫面像素的仿射變換（沒轉視角時就是原本的縮放＋平移）
    var p0 = D.project(0, 0, 0), p1 = D.project(1, 0, 0), p2 = D.project(0, 1, 0);
    aff = [(p1[0] - p0[0]) / TSd, (p1[1] - p0[1]) / TSd, (p2[0] - p0[0]) / TSd, (p2[1] - p0[1]) / TSd, p0[0], p0[1]];
    R.render(scene, cam);
    return true;
  };
  // ─── 戰鬥動作 ───
  function ease(x) { return x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x); }
  function bump(x) { return x <= 0 || x >= 1 ? 0 : Math.sin(x * Math.PI); }
  function seg(x, a, b) { return ease((x - a) / (b - a)); }
  var XH = { greatsword: .5, sword: .5, axe: .58, lance: .45, spear: .45, rapier: .45, dagger: .45, claw: .3, bow: .64, staff: .55, tome: .55, stone: .55, branch: .55 };
  var ATKLEN = { greatsword: .5, axe: .46, lance: .4, spear: .36, sword: .34, rapier: .26, dagger: .26, claw: .3, bow: .5, staff: .45, tome: .45, stone: .45, branch: .45 };
  // 武器的揮擊：回傳右手、左手、武器、身體的角度與位移
  function swing(kind, x, big) {
    var o = { a0: null, a1: null, w: null, bx: 0, by: 0, bz: 0, lean: 0, twist: 0, step: 0, crouch: 0, head: 0 }, k = big ? 1.25 : 1;
    if (kind === 'sword' || kind === 'greatsword') { // 舉到肩後 → 斜劈下去 → 收回
      var up = seg(x, 0, .4), dn = seg(x, .4, .52), back = seg(x, .72, 1);
      o.a0 = -.5 - 2.4 * up * k + (2.4 * k + 1.0) * dn - (-.5 + 1.0) * 0 + (.0 - .5) * 0; o.a0 = o.a0 * (1 - back) + -.5 * back;
      o.twist = (-.45 * up + .8 * dn) * (1 - back); o.lean = (-.12 * up + .32 * dn) * (1 - back) * k; o.step = (.25 * dn) * (1 - back) * k; o.crouch = .12 * dn * (1 - back);
      o.a1 = -.25 - .6 * up * (1 - dn);
    } else if (kind === 'rapier' || kind === 'dagger') { // 快速突刺（短劍刺兩下）
      var n = kind === 'dagger' ? 2 : 1, ph = (x * n) % 1, th = seg(ph, .3, .5) * (1 - seg(ph, .65, 1));
      o.a0 = -.6 - .9 * th; o.w = [Math.PI / 2 - .3 + 1.1 * th, 0, 0]; o.step = .35 * th * k; o.lean = .25 * th; o.a1 = -.25 + .5 * th;
    } else if (kind === 'lance' || kind === 'spear') { // 往後拉 → 往前刺
      var pull = seg(x, 0, .36), thr = seg(x, .36, .47), rec = seg(x, .65, 1), tw = (1 - rec);
      o.w = [.25 + (Math.PI / 2 - .25) * Math.min(1, pull * 2) * tw, 0, 0]; o.a0 = (-.6 - .4 * pull + -.8 * thr) * tw + -.6 * rec;
      o.step = (-.15 * pull + .55 * thr) * tw * k; o.lean = (-.1 * pull + .35 * thr) * tw; o.twist = (-.3 * pull + .35 * thr) * tw; o.crouch = .15 * thr * tw;
    } else if (kind === 'axe') { // 雙手高舉 → 重劈
      var up2 = seg(x, 0, .46), dn2 = seg(x, .46, .6), bk = seg(x, .74, 1);
      o.a0 = (-.5 - 2.7 * up2 + 3.3 * dn2) * (1 - bk) + -.5 * bk; o.a1 = (-.25 - 2.5 * up2 + 2.9 * dn2) * (1 - bk) + -.25 * bk;
      o.lean = (-.2 * up2 + .5 * dn2) * (1 - bk) * k; o.crouch = .25 * dn2 * (1 - bk); o.step = .2 * dn2 * (1 - bk);
    } else if (kind === 'bow') { // 舉弓 → 拉弦 → 放箭
      var raise = seg(x, 0, .22), draw = seg(x, .18, .6), rel = seg(x, .63, .69), down = seg(x, .82, 1);
      o.a1 = (-.3 - 1.35 * raise) * (1 - down) + -.3 * down; o.a0 = (-.3 - 1.4 * raise + .35 * draw + .55 * rel) * (1 - down) + -.5 * down; o.twist = (-.45 * draw + .3 * rel) * (1 - down); o.lean = (-.06 * draw - .12 * rel) * (1 - down); o.step = -.15 * rel * (1 - down); o.head = -.12 * draw * (1 - down);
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
  // ─── 招式動作：每一類招式一套全身動作（x：0～1 的進度；kind：手上的兵器）───
  var CASTLEN = { strike: .75, sweep: .85, charge: .7, pierce: .7, berserk: .95, roar: .85, taunt: .9, rally: .95, guard: .7, slowall: .9, confuse: .9, fire: .8, thunder: .9, volley: .9, snipe: 1.0, heal: 1.0, selfheal: .9, wind: 1.0 };
  function castPose(ck, x, kind, mounted) {
    var o = { a0: null, a1: null, w: null, lean: 0, twist: 0, step: 0, crouch: 0, by: 0, head: 0, rear: 0 }, bow = kind === 'bow', pole = kind === 'spear' || kind === 'lance' || kind === 'staff';
    var end = 1 - seg(x, .82, 1);   // 最後收招回待戰
    switch (ck) {
      case 'strike': { // 蹲低 → 躍起把兵器舉過頭 → 落地重劈
        var sq = seg(x, 0, .12) * (1 - seg(x, .12, .2)), up = seg(x, .1, .28), sl = seg(x, .28, .4), land = bump(seg(x, .36, .6));
        o.crouch = .3 * sq + .35 * land; o.by = mounted ? 0 : .95 * bump(seg(x, .1, .42)); o.rear = mounted ? .45 * bump(seg(x, .05, .45)) : 0;
        o.a0 = (-.6 - 2.5 * up + 3.1 * sl) * end + -.6 * (1 - end); o.a1 = (-.3 - 2.3 * up + 2.4 * sl) * end + -.3 * (1 - end);
        o.lean = (-.25 * up + .65 * sl) * end; o.step = .45 * sl * end; o.head = -.3 * up + .2 * sl; if (pole) o.w = [.3 + 1.2 * sl * end, 0, 0];
        break;
      }
      case 'sweep': { // 往後扭身蓄力 → 兵器平舉轉一整圈橫掃
        var wind = seg(x, 0, .22), spin = seg(x, .22, .72);
        o.a0 = -1.55 * Math.max(wind, spin > 0 ? 1 : 0) * end + -.6 * (1 - end); o.a1 = -.9 * wind * end;
        o.twist = mounted ? (-1.1 * wind + 2.2 * spin) * end : (-.9 * wind + (6.283 + .9) * spin) * end;
        o.crouch = .22 * bump(spin) + .1 * wind; o.lean = .15 * bump(spin); if (pole || kind === 'axe' || kind === 'greatsword') o.w = [1.45 * end, 0, 0];
        break;
      }
      case 'charge': { // 壓低身子、兵器前指，往前衝
        var go = seg(x, 0, .2), hit = bump(seg(x, .35, .6));
        o.crouch = .3 * go * end; o.lean = (.55 * go + .2 * hit) * end; o.step = (.5 * go + .5 * hit) * end; o.rear = mounted ? -.12 * go * end + .3 * hit : 0;
        o.a0 = (-.7 - .85 * go - .3 * hit) * end + -.6 * (1 - end); o.a1 = (-.4 - .5 * go) * end; o.w = [.25 + 1.3 * go * end, 0, 0]; o.twist = .25 * hit;
        break;
      }
      case 'pierce': { // 往後拉滿 → 爆發突刺、整個人往前送 → 停住
        var pull = seg(x, 0, .3), thr = seg(x, .3, .42);
        o.a0 = (-.6 - .3 * pull - 1.0 * thr) * end + -.6 * (1 - end); o.a1 = (-.3 - .9 * pull + .6 * thr) * end;
        o.w = [.25 + (1.57 - .25) * Math.min(1, pull * 1.5) * end, 0, 0]; o.twist = (-.55 * pull + .7 * thr) * end;
        o.step = (-.3 * pull + 1.0 * thr) * end; o.lean = (-.15 * pull + .5 * thr) * end; o.crouch = .25 * thr * end; o.rear = mounted ? .2 * thr * end : 0;
        break;
      }
      case 'berserk': { // 蹲下握拳 → 挺身仰天怒吼、雙手張開、全身發抖
        var cr = seg(x, 0, .25) * (1 - seg(x, .25, .4)), rise = seg(x, .3, .45), shake = rise * end * Math.sin(x * 70) * .05;
        o.crouch = .4 * cr; o.a0 = (-.4 + .4 * cr - 2.6 * rise) * end + -.6 * (1 - end); o.a1 = (-.3 + .3 * cr - 2.6 * rise) * end;
        o.head = (.3 * cr - .55 * rise) * end; o.lean = (.3 * cr - .3 * rise) * end + shake; o.by = .12 * rise * end + Math.abs(shake); o.rear = mounted ? .4 * rise * end : 0;
        break;
      }
      case 'roar': { // 吸氣往後仰 → 往前一吼，雙手往後甩
        var inh = seg(x, 0, .3), out = seg(x, .3, .42);
        o.lean = (-.35 * inh + .7 * out) * end; o.head = (-.5 * inh + .4 * out) * end; o.a0 = (-.6 - .6 * inh + 1.3 * out) * end + -.6 * (1 - end); o.a1 = (-.3 - .6 * inh + 1.2 * out) * end;
        o.step = .35 * out * end; o.crouch = .15 * out * end; o.by = out * end * Math.sin(x * 60) * .03; o.rear = mounted ? .35 * bump(seg(x, .25, .7)) : 0;
        break;
      }
      case 'taunt': { // 兵器指向敵人，另一手拍胸兩下
        var pt = seg(x, 0, .18), beat = Math.abs(Math.sin(seg(x, .25, .8) * Math.PI * 2));
        o.a0 = -1.55 * pt * end + -.6 * (1 - end); o.w = pole ? [1.4 * pt * end, 0, 0] : null; o.a1 = (-.3 - 1.3 * beat * pt) * end; o.lean = (-.15 * pt + .08 * beat) * end; o.head = -.25 * pt * end; o.twist = .3 * pt * end;
        break;
      }
      case 'rally': { // 兵器高舉向天、左右揮動號令全軍
        var lift = seg(x, 0, .22);
        o.a0 = (-.6 - 2.5 * lift) * end + -.6 * (1 - end); o.a1 = (-.3 + .2 * lift) * end; o.twist = Math.sin(seg(x, .2, .85) * Math.PI * 3) * .35 * lift * end;
        o.head = -.35 * lift * end; o.lean = -.12 * lift * end; o.by = .08 * lift * end; o.rear = mounted ? .3 * bump(seg(x, .1, .6)) : 0; if (pole) o.w = [0, 0, 0];
        break;
      }
      case 'guard': { // 沉腰、擋在身前，往前頂一下
        var br = seg(x, 0, .25), push = bump(seg(x, .3, .6));
        o.crouch = .3 * br * end; o.a0 = (-.6 - .8 * br) * end + -.6 * (1 - end); o.a1 = (-.3 - 1.3 * br) * end; o.step = (-.15 * br + .25 * push) * end; o.lean = (.1 * br + .1 * push) * end; o.twist = -.25 * br * end;
        break;
      }
      case 'slowall': case 'confuse': { // 雙手往前推出、在身前畫圈
        var ext = seg(x, 0, .25), sw = seg(x, .2, .85) * Math.PI * 4;
        o.a0 = (-.6 - 1.0 * ext + Math.sin(sw) * .35 * ext) * end + -.6 * (1 - end); o.a1 = (-.3 - 1.3 * ext + Math.cos(sw) * .35 * ext) * end;
        o.twist = Math.sin(sw / 2) * .3 * ext * end; o.lean = .15 * ext * end; o.head = .1 * ext * end; o.by = .06 * ext * end;
        break;
      }
      case 'fire': { // 扭身蓄力，兵器往前一推放出火計
        var ch = seg(x, 0, .35), fl = seg(x, .35, .48);
        o.a0 = (-.6 - 1.9 * ch + 1.0 * fl) * end + -.6 * (1 - end); o.a1 = (-.3 - 1.2 * fl) * end; o.twist = (-.6 * ch + .8 * fl) * end;
        o.lean = (-.15 * ch + .35 * fl) * end; o.step = .35 * fl * end; o.w = pole ? [1.4 * fl * end, 0, 0] : null;
        break;
      }
      case 'thunder': { // 雙手舉向天召雷 → 往下一指
        var rs = seg(x, 0, .35), dn = seg(x, .55, .66);
        o.a0 = (-.6 - 2.5 * rs + 1.5 * dn) * end + -.6 * (1 - end); o.a1 = (-.3 - 2.6 * rs + 1.6 * dn) * end; o.head = (-.45 * rs + .45 * dn) * end;
        o.by = (.18 * rs - .1 * dn) * end; o.lean = (-.2 * rs + .35 * dn) * end; o.crouch = .2 * dn * end;
        break;
      }
      case 'volley': { // 弓舉向天空、拉滿、放出一陣箭雨
        var ra = seg(x, 0, .25), dr = seg(x, .2, .6), rl = seg(x, .62, .7);
        if (bow) { o.a1 = (-.3 - 2.3 * ra) * end; o.a0 = (-.3 - 2.0 * ra - .5 * dr + .7 * rl) * end + -.5 * (1 - end); }
        else { o.a0 = (-.6 - 2.4 * ra + 1.2 * rl) * end + -.6 * (1 - end); o.a1 = -.3; }
        o.lean = (-.3 * ra - .1 * rl) * end; o.head = -.4 * ra * end; o.twist = -.3 * dr * (1 - rl) * end;
        break;
      }
      case 'snipe': { // 單膝跪下、長拉弓瞄準 → 放箭後身子一震
        var kn = seg(x, 0, .2), dr2 = seg(x, .2, .7), rl2 = seg(x, .72, .78);
        o.crouch = .45 * kn * end; o.lean = (.1 * kn - .12 * rl2) * end;
        if (bow) { o.a1 = (-.3 - 1.25 * kn) * end; o.a0 = (-.3 - 1.0 * kn - .5 * dr2 + .9 * rl2) * end + -.5 * (1 - end); o.twist = (-.4 * dr2 + .3 * rl2) * end; }
        else { o.a0 = (-.6 - 1.0 * kn + .5 * rl2) * end + -.6 * (1 - end); o.w = [1.5 * kn * end, 0, 0]; o.step = .4 * rl2 * end; }
        break;
      }
      case 'heal': { // 雙手慢慢張開往上、整個人微微浮起
        var op = seg(x, 0, .5);
        o.a0 = (-.6 - 1.6 * op) * end + -.6 * (1 - end); o.a1 = (-.3 - 1.8 * op) * end; o.head = -.3 * op * end; o.by = (.12 * op + Math.sin(x * 12) * .03 * op) * end; o.lean = -.1 * op * end;
        break;
      }
      case 'selfheal': { // 收手按胸、低頭運氣 → 挺身
        var hd = seg(x, 0, .3) * (1 - seg(x, .6, .8)), st = seg(x, .6, .8);
        o.a0 = (-.6 - .5 * hd - 1.6 * st) * end + -.6 * (1 - end); o.a1 = (-.3 - .9 * hd) * end; o.head = (.35 * hd - .3 * st) * end; o.crouch = .25 * hd; o.by = .1 * st * end;
        break;
      }
      case 'wind': { // 兵器舉過頭頂轉圈，呼風
        var lf = seg(x, 0, .2), rot = seg(x, .15, .85);
        o.a0 = (-.6 - 2.4 * lf) * end + -.6 * (1 - end); o.a1 = (-.3 - 1.2 * lf) * end; o.twist = Math.sin(rot * Math.PI * 4) * .5 * lf * end; o.head = -.3 * lf * end; o.by = .1 * lf * end;
        o.w = pole ? [Math.PI / 2 * lf * end, rot * 12, 0] : null;
        break;
      }
      default: { var c = bump(x); o.a0 = -.6 - 2.0 * c; o.a1 = -.3 - 1.9 * c; o.lean = -.15 * c; o.by = .15 * c; }
    }
    return o;
  }
  // ─── 刀光：揮下去的那一下留一道弧形光；長槍突刺留一道直線光；橫掃留一圈 ───
  var trailMat = null;
  function phi(a) { return Math.atan2(-Math.cos(a), -Math.sin(a)); }
  function trail(f, d, kind, a0, since, u, ck) {
    if (!trailMat) trailMat = new T.MeshBasicMaterial({ color: '#f4ecd0', transparent: true, opacity: .6, side: T.DoubleSide, depthWrite: false });
    var now = performance.now() / 1000;
    f.hist = (f.hist || []).filter(function (h) { return now - h[1] < .45; }); f.hist.push([a0, now]);
    var arc = kind === 'sword' || kind === 'greatsword' || kind === 'axe' || kind === 'dagger' || kind === 'rapier' || kind === 'claw', pole = kind === 'lance' || kind === 'spear';
    var sweep = ck === 'sweep' && u.castT0 != null && (Q0.t - u.castT0) > .15 && (Q0.t - u.castT0) < .65;
    var show = since >= 0 && since < .28, op = show ? .65 * (1 - since / .28) : 0;
    if (ck === 'strike' && u.castT0 != null) { var cs = Q0.t - u.castT0; if (cs > .2 && cs < .45) { show = true; op = .7 * (1 - (cs - .2) / .25); } }
    // 弧形刀光
    if (arc && show) {
      var top = Math.min.apply(null, f.hist.map(function (h) { return h[0]; })), p0 = phi(a0), p1 = phi(top), lo = Math.min(p0, p1), span = Math.abs(p1 - p0);
      if (span > .5) {
        var r1 = kind === 'greatsword' || kind === 'axe' ? 2.7 : kind === 'dagger' ? 1.6 : 2.3;
        if (!f.arc) { f.arc = new T.Mesh(new T.BufferGeometry(), trailMat.clone()); f.arc.rotation.y = -Math.PI / 2; f.arc.renderOrder = 3; d.body.add(f.arc); }
        if (f.arcKey !== lo.toFixed(2) + span.toFixed(2)) { f.arc.geometry.dispose(); f.arc.geometry = new T.RingGeometry(r1 * .45, r1, 16, 1, lo, span); f.arcKey = lo.toFixed(2) + span.toFixed(2); }
        f.arc.position.set(-.72, 2.6, 0); f.arc.material.opacity = op; f.arc.visible = true;
      } else if (f.arc) f.arc.visible = false;
    } else if (f.arc) f.arc.visible = false;
    // 突刺直線光
    if (pole && show) {
      if (!f.thr) { f.thr = new T.Mesh(new T.BoxGeometry(.12, .12, 3.4), trailMat.clone()); f.thr.renderOrder = 3; d.body.add(f.thr); }
      f.thr.position.set(-.72, 2.15, 2.4 + (1 - op / .65) * .8); f.thr.material.opacity = op; f.thr.visible = true;
    } else if (f.thr) f.thr.visible = false;
    // 橫掃：身邊一圈
    if (sweep) {
      if (!f.ring2) { f.ring2 = new T.Mesh(new T.RingGeometry(1.6, 3.0, 32), trailMat.clone()); f.ring2.rotation.x = -Math.PI / 2; f.ring2.renderOrder = 3; f.obj.add(f.ring2); }
      var sp = (Q0.t - u.castT0 - .15) / .5; f.ring2.position.y = 2.0; f.ring2.material.opacity = .55 * Math.sin(sp * Math.PI); f.ring2.visible = true;
    } else if (f.ring2) f.ring2.visible = false;
  }
  D.swing = swing; D.XH = XH;
  var Q0 = null;
  // ─── 箭矢、法術光球：從弓手手上沿弧線飛到目標 ───
  var shotMeshes = new Map();
  function arrowMesh(orb) {
    var g = new T.Group(), B = O.B3;
    if (orb) { var m = new T.Mesh(new T.SphereGeometry(.28, 12, 8), new T.MeshBasicMaterial({ color: '#c8c0f0' })); g.add(m); var h = new T.Mesh(new T.SphereGeometry(.5, 12, 8), new T.MeshBasicMaterial({ color: '#a898e0', transparent: true, opacity: .35, depthWrite: false })); g.add(h); return g; }
    var sh = B.cyl(.035, .035, 1.3, B.mat('#8a6a44'), 0, 0, 0, 6); sh.rotation.x = Math.PI / 2; g.add(sh);
    var hd = B.cone ? null : null; var tip = new T.Mesh(new T.ConeGeometry(.09, .25, 6), B.mat('#9a9ea4')); tip.rotation.x = Math.PI / 2; tip.position.z = .75; g.add(tip);
    [-1, 1].forEach(function (s2) { var fl = B.box(.02, .14, .26, B.mat('#e4dcc8'), s2 * .05, 0, -.55); g.add(fl); });
    return g;
  }
  function syncShots(Q) {
    var seen = new Set();
    (Q.fx || []).forEach(function (f) {
      if (f.k !== 'shot' && f.k !== 'orb') return;
      seen.add(f);
      var m = shotMeshes.get(f); if (!m) { m = arrowMesh(f.k === 'orb'); scene.add(m); shotMeshes.set(f, m); }
      var k = Math.min(1, f.t / f.life), a = W(f.x, f.y), b = W(f.x2, f.y2), h0 = 2.4 * FS, h1 = 2.0 * FS, arcH = f.k === 'orb' ? .3 : Math.min(1.6, a.distanceTo(b) * .12);
      var y = h0 + (h1 - h0) * k + Math.sin(Math.PI * k) * arcH, x = a.x + (b.x - a.x) * k, z = a.z + (b.z - a.z) * k;
      var k2 = Math.min(1, k + .05), y2 = h0 + (h1 - h0) * k2 + Math.sin(Math.PI * k2) * arcH;
      m.position.set(x, y, z); m.lookAt(a.x + (b.x - a.x) * k2, y2, a.z + (b.z - a.z) * k2);
      if (f.k === 'orb') m.scale.setScalar(1 + .2 * Math.sin(k * 20));
    });
    shotMeshes.forEach(function (m, f) { if (!seen.has(f)) { scene.remove(m); shotMeshes.delete(f); } });
  }
  function combatPose(f, u, Q) {
    Q0 = Q;
    var d = f.obj.userData, body = d.body, kind = d.weapon, t = Q.t;
    var a0 = d.arm0, a1 = body.parent ? d.arms[1].rotation.x : 0, wr = d.wpnR, lean = 0, twist = 0, step = 0, crouch = 0, side = 0, by = 0, head = 0;
    // 待戰：沒在走的時候武器舉在前面、身體微微起伏
    var idle = 1 - f.walk;
    a0 = a0 * (1 - idle * .4) + -.7 * idle * .4; crouch += .04 * idle * (1 + Math.sin(t * 5 + d.t));
    // 攻擊
    // 一般攻擊分兩段：出手前用 atkT（離下一擊還有幾秒）蓄力，atkT0（命中那一刻）之後是揮下去與收招；
    // 所以劍砍到、箭放出去的瞬間剛好就是傷害數字跳出來的時候
    var len = (ATKLEN[kind] || .34) * 1.45 * (u.atkBig ? 1.15 : 1), xh = XH[kind] || .5, since = u.atkT0 != null ? t - u.atkT0 : 9, at = 9;
    if (since >= 0 && since < len * (1 - xh)) at = xh + since / len;
    else if (u.atkT != null && u.atkT < len * xh && u.atkT >= 0 && f.walk < .45 && Q.phase === 'battle') at = xh * (1 - u.atkT / (len * xh));
    var wset = null;
    if (at >= 0 && at < 1) { var o = swing(kind, at, u.atkBig); if (o.a0 != null) a0 = o.a0; if (o.a1 != null) a1 = o.a1; wset = o.w; lean += o.lean; twist += o.twist; step += o.step; crouch += o.crouch; by += o.by; head += o.head || 0; }
    // 放招：舉起武器蓄力
    var mounted0 = !!d.mount, ck = u.castKind, ct = u.castT0 != null ? (t - u.castT0) / (CASTLEN[ck] || .6) : 9, crear = 0;
    if (ct >= 0 && ct < 1) { // 招式動作蓋過普通揮擊
      var cp = castPose(ck, ct, kind, mounted0);
      a0 = cp.a0 != null ? cp.a0 : a0; a1 = cp.a1 != null ? cp.a1 : a1; wset = cp.w || (at >= 0 && at < 1 ? wset : null);
      lean = cp.lean; twist = cp.twist; step = cp.step; crouch = cp.crouch + .02; by = cp.by; head = cp.head; crear = cp.rear; at = 9;
    }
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
    trail(f, d, kind, a0, since, u, ck);
    if (d.wpn) { if (wset) d.wpn.rotation.set(wset[0], wset[1], wset[2]); else d.wpn.rotation.copy(wr); }
    var baseY = mounted ? d.mount.seatY - 1.15 : 0;
    body.rotation.x = lean * (mounted ? .6 : 1); body.rotation.y = twist; body.rotation.z = 0;
    body.position.z = (mounted ? d.mount.seatZ : 0) + step * (mounted ? .4 : 1);
    body.position.x = side;
    body.position.y = (mounted ? body.position.y : body.position.y) - crouch * .5 + by;
    d.head.rotation.x = head;
    if (mounted) { var rear = crear + (at >= 0 && at < 1 ? bump(at) * .25 : 0) - (ht >= 0 && ht < 1 ? bump(ht) * .12 : 0); d.mount.group.rotation.x = -rear; d.mount.group.position.z = step * .6; }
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
