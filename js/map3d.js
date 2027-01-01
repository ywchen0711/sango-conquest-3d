/*
 * 天下地圖（G）積木版：一塊積木地形板
 *   - 山（西邊、秦嶺）、黃河、長江、東海、西北沙漠、南中密林
 *   - 地面依最近的城池染上勢力色（看得出誰的地盤）
 *   - 每座城是一座小城堡，勢力色的旗子；主城多一座樓；我軍城有金框，所在的城有光柱
 *   - 城名是 HTML 標籤（data-city），沿用原本的點擊處理
 */
(function (S) {
  'use strict';
  var C = S.Conq, G = S.G, T = window.THREE, O = window.Oath;
  if (!C || !T || !O || !O.B3) return;
  var B = O.B3, M3 = S.Map3 = {};
  var R = null, scene = null, cam = null, cvs = null, board = null, dyn = null, W = 880, H = 620;

  function hsh(x, y) { var h = Math.imul(x * 374761393 + y * 668265263, 1274126177); h ^= h >>> 13; return ((h >>> 0) % 1000) / 1000; }
  function noise(x, y) {
    var xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    var a = hsh(xi, yi), b = hsh(xi + 1, yi), c = hsh(xi, yi + 1), d = hsh(xi + 1, yi + 1), u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  var YANGTZE = [[16, 66], [26, 61], [34, 63], [44, 65], [52, 63], [60, 60], [66, 59], [72, 64], [80, 64], [86, 59], [92, 57], [104, 57]];
  var YELLOW = [[10, 26], [22, 20], [34, 14], [46, 11], [52, 14], [52, 26], [58, 31], [66, 29], [76, 28], [86, 22], [104, 20]];
  function segDist(px, py, line) {
    var best = 1e9;
    for (var i = 0; i < line.length - 1; i++) {
      var ax = line[i][0], ay = line[i][1], bx = line[i + 1][0], by = line[i + 1][1], vx = bx - ax, vy = by - ay, t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / (vx * vx + vy * vy)));
      best = Math.min(best, Math.hypot(px - ax - vx * t, py - ay - vy * t));
    }
    return best;
  }
  function nearCity(x, y) { var best = null, bd = 1e9; Object.keys(C.CITIES).forEach(function (k) { var c = C.CITIES[k], d = Math.hypot(c.x - x, c.y - y); if (d < bd) { bd = d; best = k; } }); return [best, bd]; }
  function mix(a, b, t) { var A = new T.Color(a), Bc = new T.Color(b); return '#' + A.lerp(Bc, t).getHexString(); }

  // 地形：回傳 { h, col, water }
  function terrain(x, y) {
    var nc = nearCity(x, y), cd = nc[1];
    var coast = 98 + Math.sin(y * 0.21) * 2.5 + (y < 24 ? -6 + y * 0.12 : 0);
    if (x > coast && cd > 3) return { h: 0.2, col: '#4a6a86', water: 1 };
    if (segDist(x, y, YANGTZE) < 1.7 && cd > 2.2) return { h: 0.25, col: '#4e7090', water: 1 };
    if (segDist(x, y, YELLOW) < 1.5 && cd > 2.2) return { h: 0.25, col: '#9a8a5c', water: 1 };
    var n = noise(x * 0.18, y * 0.18), hgt = 1 + n * 0.8, col = '#7a8a5a';
    var west = Math.min(1, Math.max(0, (36 - x) / 20)), qinling = Math.max(0, 1 - Math.abs(y - 42) / 4) * (x > 28 && x < 56 ? 1 : 0), shu = x < 34 && y > 50 && y < 72 ? Math.max(0, 1 - Math.abs(Math.hypot(x - 26, y - 62) - 9) / 4) : 0;
    var mtn = Math.max(west * (0.6 + n), qinling * 1.2, shu * 1.1);
    if (cd < 3.2) mtn *= cd / 3.2;
    hgt += mtn * 2.4;
    if (mtn > 0.55) col = hgt > 4.1 && mtn > 1.05 ? '#c8c6be' : mtn > 0.8 ? '#7e7668' : '#8a8a64';
    else if (x < 26 && y < 34) col = '#b0a070';                 // 西涼沙漠
    else if (y > 76) col = '#5e7448';                           // 南中密林
    else if (n > 0.66) col = '#6e7e50';
    var own = C.ensure(G.hero).own[nc[0]], f = C.facOf(own);
    if (cd < 11) col = mix(col, f.color || '#888888', 0.28 * (1 - cd / 14));
    return { h: hgt, col: col };
  }

  function setup() {
    if (R) return true;
    try {
      cvs = document.createElement('canvas');
      R = new T.WebGLRenderer({ canvas: cvs, antialias: true, alpha: true }); R.debug.checkShaderErrors = false;   // 不要每個新著色器都同步檢查（會卡住畫面）
      R.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); R.setSize(W, H, false);
      R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.15; R.shadowMap.enabled = true;
      scene = new T.Scene();
      scene.add(new T.HemisphereLight('#fff4e0', '#4a4436', 1.3));
      var sun = new T.DirectionalLight('#fff0d8', 2.0); sun.position.set(30, 70, 50); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
      var sc = sun.shadow.camera; sc.left = -70; sc.right = 70; sc.top = 70; sc.bottom = -70; sc.near = 1; sc.far = 220; sun.target.position.set(52, 0, 46); scene.add(sun); scene.add(sun.target);
      cam = new T.PerspectiveCamera(30, W / H, 1, 600);
      cam.position.set(52, 118, 128); cam.lookAt(52, 0, 50);
      return true;
    } catch (e) { R = null; return false; }
  }
  // 地形板：勢力變了才重建
  var boardSig = '';
  function buildBoard() {
    var q = C.ensure(G.hero), sig = JSON.stringify(q.own);
    if (board && sig === boardSig) return; boardSig = sig;
    if (board) { scene.remove(board); board.traverse(function (o) { if (o.geometry) o.geometry.dispose(); }); }
    var b = B.Builder(), S2 = 2;
    for (var y = -4; y < 96; y += S2) for (var x = -4; x < 108; x += S2) {
      var t = terrain(x + 1, y + 1), hh = t.water ? 0.4 : t.h;
      b.add('box', t.col, x + 1, 0, y + 1, S2, hh, S2);
    }
    // 道路
    C.ROADS.forEach(function (r) {
      var a = C.CITIES[r[0]], c = C.CITIES[r[1]], n = Math.ceil(Math.hypot(c.x - a.x, c.y - a.y) / 0.9);
      for (var i = 1; i < n; i++) { var px = a.x + (c.x - a.x) * i / n, py = a.y + (c.y - a.y) * i / n, t2 = terrain(px, py); b.add('box', t2.water ? '#8a6a44' : '#a8926a', px, t2.water ? 0.4 : t2.h, py, 0.75, 0.12, 0.75, Math.atan2(c.y - a.y, c.x - a.x)); }
    });
    // 城池
    Object.keys(C.CITIES).forEach(function (k) {
      var c = C.CITIES[k], own = q.own[k], f = C.facOf(own), cap = Object.keys(C.FACTIONS).some(function (fk) { return C.FACTIONS[fk].cap === k; });
      var base = terrain(c.x, c.y).h, stone = '#8a8478', fc = f.color || '#888888';
      b.add('box', '#6e6a62', c.x, base, c.y, 3.4, 0.4, 3.4);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (p) { b.add('box', stone, c.x + p[0] * 1.3, base + 0.4, c.y + p[1] * 1.3, 0.8, 1.4, 0.8); b.add('box', fc, c.x + p[0] * 1.3, base + 1.8, c.y + p[1] * 1.3, 0.9, 0.25, 0.9); });
      b.add('box', stone, c.x, base + 0.4, c.y - 1.3, 2.0, 0.9, 0.4); b.add('box', stone, c.x, base + 0.4, c.y + 1.3, 2.0, 0.9, 0.4); b.add('box', stone, c.x - 1.3, base + 0.4, c.y, 0.4, 0.9, 2.0); b.add('box', stone, c.x + 1.3, base + 0.4, c.y, 0.4, 0.9, 2.0);
      b.add('box', '#3a2a1e', c.x, base + 0.4, c.y + 1.52, 0.7, 0.6, 0.06);
      b.add('box', '#7a5a3a', c.x, base + 0.4, c.y, 1.4, cap ? 1.6 : 1.0, 1.4); b.add('prism', mix(fc, '#3a2a20', 0.35), c.x, base + (cap ? 2.0 : 1.4), c.y, 1.9, 0.9, 1.9);
      if (cap) { b.add('box', '#7a5a3a', c.x, base + 2.9, c.y, 0.9, 0.8, 0.9); b.add('prism', mix(fc, '#3a2a20', 0.35), c.x, base + 3.7, c.y, 1.3, 0.7, 1.3); }
      b.add('cyl', '#4a3422', c.x + 1.3, base + 2.0, c.y - 1.3, 0.1, 2.2, 0.1); b.add('box', fc, c.x + 1.75, base + 3.6, c.y - 1.3, 0.9, 0.6, 0.05);
    });
    board = b.build(); board.traverse(function (o) { if (o.isInstancedMesh || o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    scene.add(board);
  }
  // 我軍金框、所在城光柱、可進攻的城紅圈
  function buildDyn() {
    if (dyn) scene.remove(dyn);
    dyn = new T.Group(); var q = C.ensure(G.hero);
    Object.keys(C.CITIES).forEach(function (k) {
      var c = C.CITIES[k], base = terrain(c.x, c.y).h, mine = q.own[k] === q.fac, here = G.L && G.L.city === k, can = !mine && C.canEnter(G.hero, k);
      if (mine || can) { var rg = new T.Mesh(new T.TorusGeometry(2.4, 0.16, 6, 28), new T.MeshBasicMaterial({ color: mine ? '#e0c060' : '#d05a40' })); rg.rotation.x = Math.PI / 2; rg.position.set(c.x, base + 0.45, c.y); dyn.add(rg); }
      if (here) { var pl = new T.Mesh(new T.CylinderGeometry(0.5, 0.5, 14, 12, 1, true), new T.MeshBasicMaterial({ color: '#ffe080', transparent: true, opacity: 0.35, side: T.DoubleSide, depthWrite: false })); pl.position.set(c.x, base + 7, c.y); dyn.add(pl); }
    });
    scene.add(dyn);
  }
  function project(x, y, z) { var v = new T.Vector3(x, y, z).project(cam); return { x: (v.x + 1) / 2 * 100, y: (1 - v.y) / 2 * 100 }; }

  M3.on = function () { return S.W3 ? S.W3.on() : true; };
  M3.render = function (holder) {
    if (!setup()) return false;
    buildBoard(); buildDyn();
    R.render(scene, cam);
    var q = C.ensure(G.hero), lbl = '';
    Object.keys(C.CITIES).forEach(function (k) {
      var c = C.CITIES[k], base = terrain(c.x, c.y).h, p = project(c.x, base + 4.4, c.y), o = q.own[k], f = C.facOf(o), mine = o === q.fac, can = C.canEnter(G.hero, k);
      lbl += '<button class="c3 city' + (mine ? ' mine' : '') + (can && !mine ? ' can' : '') + (G.L && G.L.city === k ? ' here' : '') + (S.State && !S.State.known(k) ? ' unk' : '') + '" data-city="' + k + '" style="left:' + p.x.toFixed(2) + '%;top:' + p.y.toFixed(2) + '%;border-color:' + f.color + '" title="' + (C.cityTip ? C.cityTip(k) : c.name + '：' + C.facName(o) + (o !== q.fac ? '・守將 ' + C.general(o, k) : '') + '・等級 ' + C.lvl(G.hero, k)) + '">' + c.name + (C.cityBadge ? C.cityBadge(k) : '') + '</button>';
    });
    holder.innerHTML = '<div class="cmap3"></div>';
    var box = holder.firstChild; box.appendChild(cvs); box.insertAdjacentHTML('beforeend', '<div class="c3lbl">' + lbl + '</div>');
    return true;
  };
  // 掛到 G 地圖：把 SVG 換成 3D 板
  var tog0 = C.toggleMap;
  C.toggleMap = function (force) {
    var r = tog0.apply(this, arguments), el = document.getElementById('conqmap');
    if (el && M3.on()) {
      var svg = el.querySelector('svg.conqsvg');
      if (svg) { var hold = document.createElement('div'); hold.className = 'cmap3hold'; svg.parentNode.replaceChild(hold, svg); if (!M3.render(hold)) hold.parentNode.replaceChild(svg, hold); }
    }
    return r;
  };
})(window.Sango);
