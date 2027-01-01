// 《晨曦誓約》戰棋地圖的 3D 積木畫面。slg.js 的 2D 畫布疊在上面，只畫血條、浮字、橫幅；
// 移動範圍、路徑、游標畫在一張貼在地面上的透明貼圖（overlay）。
(function () {
  'use strict';
  function LK(u) { return u.g && (u.g.look || (window.Sango && Sango.L3 && Sango.L3.lookOf(u.g))); }
  var O = window.Oath = window.Oath || {}, T = window.THREE;
  var S3 = O.S3 = {};
  var R = null, cvs, cam, scene, key = '', map = null, failed = false, ticks = [], figs = new Map(), ovTex = null, ovCv = null, plane = null, MW = 24, MH = 13;
  var FS = .7;
  S3.on = function () { return !failed && O.view3d !== false && !!T && !!O.B3; };
  S3.overlay = function () {
    if (!ovCv) { ovCv = document.createElement('canvas'); ovCv.width = 960; ovCv.height = 520; }
    return ovCv;
  };
  function ensure(host, ref) {
    if (R) { if (cvs.parentNode !== host) host.insertBefore(cvs, ref); return true; }
    try {
      cvs = document.createElement('canvas'); cvs.id = 'slg-3d'; host.insertBefore(cvs, ref);
      R = new T.WebGLRenderer({ canvas: cvs, antialias: true }); R.debug.checkShaderErrors = false;   // 不要每個新著色器都同步檢查（會卡住畫面）
      R.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); R.setSize(960, 520, false);
      R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.toneMapping = T.ACESFilmicToneMapping;
      cam = new T.PerspectiveCamera(30, 960 / 520, 1, 400);
      return true;
    } catch (e) { failed = true; if (cvs && cvs.parentNode) cvs.parentNode.removeChild(cvs); return false; }
  }
  S3.hide = function () { if (cvs) cvs.style.display = 'none'; };
  function build(C, rows, visited) {
    var B = O.B3, night = !!C.night;
    scene = new T.Scene(); ticks = []; figs = new Map();
    MH = rows.length; MW = rows[0].length;
    scene.background = new T.Color(night ? '#1e2636' : '#7a8a96');
    R.toneMappingExposure = night ? 1.35 : 1.25;
    scene.add(new T.HemisphereLight(night ? '#6a7aa8' : '#fff4e0', night ? '#2a2a34' : '#4a4436', night ? 1.9 : 1.3));
    var sun = new T.DirectionalLight(night ? '#8a9ad0' : '#fff0d8', night ? 1.5 : 2.3); sun.position.set(-20, 40, 26); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    var fill = new T.DirectionalLight(night ? '#c8b8a8' : '#ffffff', night ? .9 : .35); fill.position.set(0, 20, 60); scene.add(fill);
    var sc = sun.shadow.camera; sc.left = -36; sc.right = 36; sc.top = 24; sc.bottom = -24; sc.far = 120; sun.shadow.bias = -.0004; scene.add(sun);
    map = B.buildMap(rows, { night: night, burn: !!C.burn, visits: C.visit, seed: 11 + (C.name || '').length });
    map.group.traverse(function (m) { m.renderOrder = 0; });
    scene.add(map.group);
    ticks.push(B.makeFires(scene, map.fires, night ? 8 : 6));
    ticks.push(B.makeSmoke(scene, map.smokes));
    map.lamps.forEach(function (p) { var L = new T.PointLight('#f0b860', 4, 6, 1.8); L.position.copy(p); scene.add(L); });
    // 地面上的標示貼圖
    ovTex = new T.CanvasTexture(S3.overlay()); ovTex.colorSpace = T.SRGBColorSpace || ovTex.colorSpace;
    var S = B.TILE, mat = new T.MeshBasicMaterial({ map: ovTex, transparent: false, blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, depthTest: false, depthWrite: false, toneMapped: false });
    plane = new T.Mesh(new T.PlaneGeometry(MW * S, MH * S), mat); plane.rotation.x = -Math.PI / 2; plane.position.y = B.PLATE + .2; plane.renderOrder = 1; scene.add(plane);
    fit();
  }
  // 鏡頭：從南方斜俯視，自動拉到剛好放得下整張地圖
  function fit() {
    var S = O.B3.TILE, hw = MW * S / 2, hd = MH * S / 2, pitch = 1.0, dist = 60, tz = 0;
    for (var it = 0; it < 30; it++) {
      cam.position.set(0, Math.sin(pitch) * dist, tz + Math.cos(pitch) * dist); cam.lookAt(0, 0, tz); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
      var xs = [], ys = [];
      [[-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd]].forEach(function (c) { var v = new T.Vector3(c[0], c[1] === -hd ? 1.5 : 0, c[1]).project(cam); xs.push(v.x); ys.push(v.y); });
      var mx = Math.max(Math.max.apply(null, xs.map(Math.abs)), (Math.max.apply(null, ys) - Math.min.apply(null, ys)) / 2);
      var cy = (Math.max.apply(null, ys) + Math.min.apply(null, ys)) / 2;
      dist *= Math.pow(mx / .97, .7); tz -= cy * hd * .5;
    }
    home = { x: 0, z: tz, d: dist, p: pitch }; pose = { x: 0, z: tz, d: dist, p: pitch };
  }
  var home = null, pose = null, hold = null;
  // 玩家自己調的視角：旋轉（yaw）、俯角、遠近、平移，疊在自動鏡頭上
  var U = S3.user = { yaw: 0, dp: 0, zoom: 1, px: 0, pz: 0 };
  S3.resetView = function () { U.yaw = 0; U.dp = 0; U.zoom = 1; U.px = 0; U.pz = 0; };
  function applyPose() {
    var p = Math.max(.35, Math.min(1.45, pose.p + U.dp)), d = pose.d * U.zoom, tx = pose.x + U.px, tz = pose.z + U.pz;
    cam.position.set(tx + Math.sin(U.yaw) * Math.cos(p) * d, Math.sin(p) * d, tz + Math.cos(U.yaw) * Math.cos(p) * d); cam.lookAt(tx, 0, tz); cam.updateMatrixWorld();
  }
  // 滑鼠／觸控：左鍵拖曳平移，右鍵拖曳旋轉，滾輪或雙指縮放
  var drag = null, dragged = 0, touches = {};
  S3.consumeClick = function () { if (Date.now() - dragged < 250) return true; return false; };
  function bind(el) {
    if (el._s3bound) return; el._s3bound = true;
    el.addEventListener('pointerdown', function (e) {
      touches[e.pointerId] = [e.clientX, e.clientY];
      // 左鍵（或單指）拖曳＝平移場景；右鍵、中鍵或 Ctrl＋左鍵拖曳＝旋轉視角
      drag = { x: e.clientX, y: e.clientY, pan: !(e.button === 2 || e.button === 1 || e.ctrlKey), moved: false, yaw: U.yaw, dp: U.dp, px: U.px, pz: U.pz };
      if (e.button === 1) e.preventDefault();
    });
    window.addEventListener('pointermove', function (e) {
      var ids = Object.keys(touches);
      if (touches[e.pointerId] && ids.length === 2) { // 雙指縮放
        var a = touches[ids[0]], b = touches[ids[1]], d0 = Math.hypot(a[0] - b[0], a[1] - b[1]); touches[e.pointerId] = [e.clientX, e.clientY];
        a = touches[ids[0]]; b = touches[ids[1]]; var d1 = Math.hypot(a[0] - b[0], a[1] - b[1]); if (d0 > 0) U.zoom = Math.max(.35, Math.min(1.5, U.zoom * d0 / d1)); if (drag) drag.moved = true; return;
      }
      if (touches[e.pointerId]) touches[e.pointerId] = [e.clientX, e.clientY];
      if (!drag) return;
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.abs(dx) + Math.abs(dy) < 7) return;
      drag.moved = true;
      if (drag.pan) { var k = pose.d * U.zoom * .0016, c = Math.cos(U.yaw), sn = Math.sin(U.yaw); U.px = drag.px - (dx * c + dy * sn) * k; U.pz = drag.pz - (-dx * sn + dy * c) * k; }
      else { U.yaw = drag.yaw - dx * .006; U.dp = Math.max(-.6, Math.min(.45, drag.dp + dy * .004)); }
    });
    function up(e) { delete touches[e.pointerId]; if (drag && drag.moved) dragged = Date.now(); drag = null; }
    window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    el.addEventListener('wheel', function (e) { if (!S3.on()) return; U.zoom = Math.max(.35, Math.min(1.5, U.zoom * (e.deltaY > 0 ? 1.1 : .9))); e.preventDefault(); }, { passive: false });
    el.addEventListener('auxclick', function (e) { if (e.button === 1) e.preventDefault(); });
  }
  // 自動鏡頭：選到角色就靠近，走路時跟著，敵方行動跟著敵人，閒著就回到全景
  function autoCam(M, dt) {
    var S = O.B3.TILE, goal = { x: home.x, z: home.z, d: home.d, p: home.p }, f = null, zoom = 1;
    if (O.camAuto !== false) {
      var w = M.units.filter(function (u) { return u.walking && u.hp > 0; })[0];
      if (w) { f = [w.px, w.py]; zoom = .55; hold = { f: f, t: 1.0, zoom: .6 }; }
      else if (hold && hold.t > 0) { hold.t -= dt; f = hold.f; zoom = hold.zoom; }
      else if (M.sel && M.sel.hp > 0 && M.phase === 0) { f = [M.sel.px, M.sel.py]; zoom = .7; }
      else if (M.cursorFocus) { f = M.cursorFocus; zoom = .8; }
    }
    if (f) {
      var wp = world(f[0], f[1], 0), mix = zoom < .65 ? 1 : .75;
      goal.x = home.x + (wp.x - home.x) * mix; goal.z = home.z + (wp.z - home.z) * mix; goal.d = home.d * zoom; goal.p = home.p + .08;
      var lim = MW * S / 2 * (1 - zoom * .9), limz = MH * S / 2 * (1 - zoom * .85);
      goal.x = Math.max(-lim, Math.min(lim, goal.x)); goal.z = Math.max(home.z - limz, Math.min(home.z + limz, goal.z));
    }
    var k = 1 - Math.exp(-dt * (f ? 3 : 1.8));
    pose.x += (goal.x - pose.x) * k; pose.z += (goal.z - pose.z) * k; pose.d += (goal.d - pose.d) * k; pose.p += (goal.p - pose.p) * k;
    applyPose();
  }
  // 地圖格座標（可帶小數）→ 世界座標
  function world(x, y, h) { var S = O.B3.TILE; return new T.Vector3((x - MW / 2 + .5) * S, h, (y - MH / 2 + .5) * S); }
  function tileH(x, y) { var a = map.toWorld(Math.round(x), Math.round(y)); return a.y; }
  // 投影到 2D 畫布的邏輯座標（960×520）
  S3.project = function (x, y, h) { if (!cam) return [0, 0]; var v = world(x, y, h == null ? tileH(x, y) : h).project(cam); return [(v.x + 1) / 2 * 960, (1 - v.y) / 2 * 520]; };
  S3.unitTop = function (u) { return S3.project(u.px, u.py, tileH(u.px, u.py) + (LK(u) && LK(u).mount ? 3.4 : 2.9)); };
  // 滑鼠 → 格子
  S3.pick = function (cx, cy, rc) {
    if (!cam || !map) return null;
    var p = new T.Vector2((cx - rc.left) / rc.width * 2 - 1, -((cy - rc.top) / rc.height) * 2 + 1), rc2 = new T.Raycaster(); rc2.setFromCamera(p, cam);
    var hit = new T.Vector3(); if (!rc2.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), -(O.B3.PLATE + .2)), hit)) return null;
    var S = O.B3.TILE; return [Math.floor(hit.x / S + MW / 2), Math.floor(hit.z / S + MH / 2)];
  };
  // M：slg.js 的地圖狀態；C：章節設定
  S3.render = function (M, C, t, host, ref) {
    if (!ensure(host, ref)) return false;
    cvs.style.display = ''; bind(ref); ref.style.touchAction = 'none';
    var k = M.ch + '|' + M.map.join('');
    if (k !== key || !scene) { key = k; build(C, M.map, M.visited); }
    ovTex.needsUpdate = true;
    var seen = new Set();
    M.units.forEach(function (u) {
      if (u.hp <= 0) return;
      seen.add(u);
      var f = figs.get(u);
      if (!f) {
        var obj = (O.B3.cachedFigure || O.B3.figure)(LK(u), { yellow: O.yellowSkin !== false }); obj.scale.setScalar(FS); obj.traverse(function (m) { m.renderOrder = 2; }); scene.add(obj);
        var ring = new T.Mesh(new T.CylinderGeometry(.85, .85, .05, 24), new T.MeshStandardMaterial({ color: u.side === 0 ? '#4a7ac0' : '#c0503a', transparent: true, opacity: .75 })); ring.renderOrder = 2; scene.add(ring);
        f = { obj: obj, ring: ring, lx: u.px, ly: u.py, rot: u.side === 0 ? Math.PI / 2 : -Math.PI / 2 }; figs.set(u, f);
      }
      var h = Math.max(tileH(Math.floor(u.px), Math.floor(u.py)), tileH(Math.ceil(u.px), Math.ceil(u.py)));
      var fr = Math.abs(u.px - Math.round(u.px)) + Math.abs(u.py - Math.round(u.py)), hop = u.walking ? Math.sin(fr * Math.PI) * .9 : 0;
      var p = world(u.px, u.py, h + hop);
      var dx = u.px - f.lx, dy = u.py - f.ly; if (Math.abs(dx) + Math.abs(dy) > .001) f.rot = Math.atan2(dx, dy); f.lx = u.px; f.ly = u.py;
      f.obj.position.copy(p); var dr = ((f.rot - f.obj.rotation.y) % 6.2832 + 9.4248) % 6.2832 - 3.1416; f.obj.rotation.y += dr * .35;
      f.ring.position.set(p.x, h + .02, p.z);
      var done = u.moved && u.side === M.phase;
      f.ring.material.color.set(done ? '#6a6a66' : u.side === 0 ? '#4a7ac0' : '#c0503a');
      O.B3.animate(f.obj, done ? 0 : t + f.obj.userData.t, u.walking ? 1 : 0);
      if (done) f.obj.userData.head.rotation.y = 0;
    });
    figs.forEach(function (f, u) { if (!seen.has(u)) { scene.remove(f.obj); scene.remove(f.ring); figs.delete(u); } });
    ticks.forEach(function (fn) { fn(t); });
    var dt = Math.min(.05, Math.max(0, t - (S3.lt || t))); S3.lt = t; autoCam(M, dt || .016);
    R.render(scene, cam);
    return true;
  };
})();
