// 《晨曦誓約》3D 積木地圖：用章節的字元地圖（同 slg.js）拼出積木場景。
// 一格 = 3×3 凸點（2.4 單位）。用 InstancedMesh 合併同色零件，效能才撐得住。
(function () {
  'use strict';
  var O = window.Oath = window.Oath || {}, T = window.THREE, B = O.B3;
  var S = 2.4, P = .32, SD = .8; // 格寬、底板厚、凸點間距
  B.TILE = S; B.PLATE = P; B.Builder = function () { return new Builder(); };
  // ─── 零件累積器 ───
  var GEO = null;
  function geos() {
    if (GEO) return GEO;
    var pr = new T.Shape(); pr.moveTo(-.5, 0); pr.lineTo(.5, 0); pr.lineTo(0, 1); pr.lineTo(-.5, 0);
    var prism = new T.ExtrudeGeometry(pr, { depth: 1, bevelEnabled: false }); prism.translate(0, 0, -.5);
    GEO = { box: new T.BoxGeometry(1, 1, 1), cyl: new T.CylinderGeometry(.5, .5, 1, 14), cone: new T.ConeGeometry(.5, 1, 12), prism: prism, sph: new T.SphereGeometry(.5, 12, 8), stud: new T.CylinderGeometry(.24, .24, .17, 12) };
    GEO.box.translate(0, .5, 0); GEO.cyl.translate(0, .5, 0); GEO.cone.translate(0, .5, 0); GEO.stud.translate(0, .085, 0);
    return GEO;
  }
  function Builder() { this.parts = {}; }
  Builder.prototype.add = function (kind, col, x, y, z, sx, sy, sz, ry, o) {
    var k = kind + '|' + col + '|' + (o ? JSON.stringify(o) : '');
    (this.parts[k] = this.parts[k] || { kind: kind, col: col, o: o, list: [] }).list.push([x, y, z, sx, sy, sz, ry || 0, this.rx || 0, this.rz || 0]);
  };
  // 斜放、橫放的零件：rx、rz 是繞 X、Z 軸的角度
  Builder.prototype.tilt = function (rx, rz, fn) { this.rx = rx; this.rz = rz; fn(); this.rx = 0; this.rz = 0; };
  Builder.prototype.stud = function (col, x, y, z) { this.add('stud', col, x, y, z, 1, 1, 1); };
  Builder.prototype.build = function () {
    var g = new T.Group(), G = geos(), m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3(), s = new T.Vector3();
    for (var k in this.parts) {
      var p = this.parts[k], o = p.o || {}, mat;
      if (o.op) mat = B.trans(p.col, o.op); else if (o.glow) mat = new T.MeshStandardMaterial({ color: p.col, emissive: new T.Color(p.col), emissiveIntensity: o.glow, roughness: .4 }); else if (o.metal) mat = B.metal(p.col); else mat = B.mat(p.col);
      var im = new T.InstancedMesh(G[p.kind], mat, p.list.length);
      p.list.forEach(function (a, i) { e.set(a[7], a[6], a[8]); q.setFromEuler(e); m4.compose(v.set(a[0], a[1], a[2]), q, s.set(a[3], a[4], a[5])); im.setMatrixAt(i, m4); });
      im.castShadow = !o.op && p.kind !== 'stud'; im.receiveShadow = true;
      g.add(im);
    }
    return g;
  };
  // ─── 顏色 ───
  var GRASS = ['#5e7040', '#62743f', '#58693b'], ROADC = ['#7a7a74', '#86857e', '#6e6e6a', '#8e8a80'], DIRT = ['#a08a64', '#947e5a', '#aa9470'];
  var BRICK = ['#8a8680', '#949088', '#7e7a74'], LEAF = ['#3a5a32', '#44663a', '#4e7040'];
  function rnd(seed) { var s = seed >>> 0 || 1; return function () { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
  var HSTYLE = { home: { wall: '#c8b896', roof: '#8a4a36', trim: '#6a4a32' }, inn: { wall: '#d4c8aa', roof: '#4e5e6e', trim: '#5a4430', sign: '#b8963a' }, shop: { wall: '#bfae8c', roof: '#5a6e48', trim: '#5a4430', sign: '#8a6a9a' }, blue: { wall: '#c0c4c0', roof: '#3e5470', trim: '#4a4a52' } };
  // opts: { night, burn, visits:[{x,y,style}], seed }
  // 回傳 { group, fires:[Vector3], smokes:[Vector3], lamps:[Vector3], toWorld(x,y), height(x,y) }
  B.buildMap = function (rows, opts) {
    opts = opts || {};
    var MH = rows.length, MW = rows[0].length, r = rnd(opts.seed || 7), b = new Builder();
    var fires = [], smokes = [], lamps = [], H = {};
    function at(x, y) { return x < 0 || y < 0 || x >= MW || y >= MH ? '#' : rows[y][x]; }
    function W(x, y) { return [(x - MW / 2 + .5) * S, (y - MH / 2 + .5) * S]; }
    var styleAt = {}; (opts.visits || []).forEach(function (v) { styleAt[v.x + ',' + v.y] = v.style; });
    function plate(cx, cz, col, studs, y0) {
      y0 = y0 || 0; b.add('box', col, cx, y0, cz, S, P, S);
      if (studs) for (var i = -1; i <= 1; i++) for (var j = -1; j <= 1; j++) b.stud(col, cx + i * SD, y0 + P, cz + j * SD);
    }
    function tiles(cx, cz, cols, y0) { for (var i = -1; i <= 1; i++) for (var j = -1; j <= 1; j++) b.add('box', cols[(r() * cols.length) | 0], cx + i * SD, (y0 || 0) + P, cz + j * SD, SD - .06, .1, SD - .06); }
    function tree(x, z, s, kind) {
      b.add('cyl', '#5a3e28', x, P, z, .3 * s, 1.0 * s, .3 * s);
      if (kind) { for (var k = 0; k < 3; k++) b.add('cone', LEAF[k % 3], x, P + (.75 + k * .55) * s, z, (1.6 - k * .38) * s, (1.0) * s, (1.6 - k * .38) * s, r() * 6); }
      else { b.add('sph', LEAF[(r() * 3) | 0], x, P + 1.5 * s, z, 1.6 * s, 1.4 * s, 1.6 * s); b.add('sph', LEAF[(r() * 3) | 0], x + .35 * s, P + 1.9 * s, z - .2 * s, 1.0 * s, .9 * s, 1.0 * s); }
    }
    function house(cx, cz, st, key) {
      var c = HSTYLE[st] || HSTYLE.home, w = 2.1, d = 1.8, h = 1.9, y = P + .1;
      // 磚牆一層一層疊（交錯的兩種色）
      for (var l = 0; l < 4; l++) b.add('box', l % 2 ? c.wall : O.shade(c.wall, -.06), cx, y + l * h / 4, cz, w, h / 4 - .02, d);
      b.add('box', c.trim, cx, y, cz, w + .08, .12, d + .08);
      [-1, 1].forEach(function (sX) { b.add('box', c.trim, cx + sX * w / 2, y, cz + d / 2, .14, h, .14); });
      b.add('box', '#5a3a24', cx - .45, y, cz + d / 2 + .01, .55, 1.05, .08);
      b.add('box', '#c8a050', cx - .3, y + .5, cz + d / 2 + .06, .06, .06, .04, 0, { metal: 1 });
      var glow = opts.night ? { glow: 1.1 } : null;
      b.add('box', opts.night ? '#f0c060' : '#8ab0c0', cx + .45, y + .75, cz + d / 2 + .01, .55, .55, .06, 0, glow || { op: .75 });
      b.add('box', c.trim, cx + .45, y + .99, cz + d / 2 + .04, .62, .06, .06); b.add('box', c.trim, cx + .45, y + .72, cz + d / 2 + .04, .06, .6, .06);
      b.add('box', c.trim, cx + .45, y + .68, cz + d / 2 + .04, .7, .08, .14);
      // 屋頂（三角柱＋屋脊）
      b.add('prism', c.roof, cx, y + h, cz, w + .5, 1.2, d + .3, Math.PI / 2 * 0);
      b.add('box', O.shade(c.roof, -.25), cx, y + h + 1.12, cz, .16, .14, d + .36);
      // 煙囪
      b.add('box', '#7a5a4a', cx - .6, y + h + .35, cz - .35, .36, 1.05, .36); b.add('box', '#5a4238', cx - .6, y + h + 1.38, cz - .35, .44, .12, .44);
      smokes.push(new T.Vector3(cx - .6, y + h + 1.6, cz - .35));
      if (c.sign) { b.add('box', '#4a3422', cx + 1.12, y + 1.4, cz + .55, .06, .06, .5); b.add('box', c.sign, cx + 1.12, y + 1.0, cz + .75, .06, .4, .32); }
      if (opts.night) lamps.push(new T.Vector3(cx + .45, y + 1.0, cz + d / 2 + .4));
    }
    for (var y = 0; y < MH; y++) for (var x = 0; x < MW; x++) {
      var ch = at(x, y), p = W(x, y), cx = p[0], cz = p[1], g = GRASS[(r() * 3) | 0];
      H[x + ',' + y] = P + .17;
      if (ch === '_' || ch === 'V' || ch === 'F' || ch === 'C') { plate(cx, cz, '#5e5e5a', false); tiles(cx, cz, ROADC); H[x + ',' + y] = P + .1; }
      else if (ch === 'r') { plate(cx, cz, '#7e6e52', false); tiles(cx, cz, DIRT); H[x + ',' + y] = P + .1; }
      else if (ch === '~' || ch === 's' || ch === '=') {
        b.add('box', '#2e4a5e', cx, -.2, cz, S, .3, S);
        b.add('box', ch === 's' ? '#6a9ab0' : '#4a7a9a', cx, .1, cz, S, .14, S, 0, { op: ch === 's' ? .6 : .72 });
        if (ch === 's') for (var k = 0; k < 3; k++) b.add('cyl', '#8a8a82', cx + (r() - .5) * 1.6, .05, cz + (r() - .5) * 1.6, .7, .3, .7);
        else for (var k2 = 0; k2 < 2; k2++) b.add('box', '#c8dce4', cx + (r() - .5) * 1.6, .25, cz + (r() - .5) * 1.6, .5, .02, .08, 0, { op: .6 });
        if (ch === '=') { for (var pl = 0; pl < 4; pl++) b.add('box', pl % 2 ? '#7e5a38' : '#8a6440', cx - .9 + pl * .6, .35, cz, .56, .16, S * .9); [-1, 1].forEach(function (sZ) { b.add('box', '#5a3e28', cx, .51, cz + sZ * S * .43, S, .5, .1); b.add('cyl', '#5a3e28', cx - S / 2 + .1, -.2, cz + sZ * S * .43, .22, 1.2, .22); }); H[x + ',' + y] = .51; }
        else H[x + ',' + y] = ch === 's' ? .3 : .24;
      }
      else if (ch === 'o') { b.add('box', '#7e94a6', cx, -1.6, cz, S, .2, S); for (var cq = 0; cq < 3; cq++) { var qs = .9 + r() * .8; b.add('sph', cq ? '#dfe5e9' : '#c8d2d8', cx + (r() - .5) * 1.4, -.35 + r() * .3, cz + (r() - .5) * 1.4, qs * 1.6, qs * .7, qs * 1.3); } H[x + ',' + y] = -.2; }
      else if (ch === '*') { plate(cx, cz, '#d8dcde', true); }
      else if (ch === '#') { plate(cx, cz, '#5e5e5a', false); H[x + ',' + y] = 2.1; }
      else if (ch === 'M') { plate(cx, cz, '#6a665e', true); for (var lv = 0; lv < 4; lv++) { var ww = S - lv * .5; b.add('box', lv === 3 ? '#e4e6e4' : BRICK[lv % 3], cx + (r() - .5) * .2, P + lv * .9, cz, ww, .9, ww); } H[x + ',' + y] = P + 3.6; }
      else { plate(cx, cz, g, true); if (ch === '.' && r() < .12) b.add('cyl', ['#c8a040', '#b85a4a', '#d8d0c0'][(r() * 3) | 0], cx + (r() - .5) * 1.6, P + .17, cz + (r() - .5) * 1.6, .45, .12, .45); }
      if (ch === 'f') { var n = 1 + (r() < .5 ? 1 : 0); for (var t = 0; t < n; t++) tree(cx + (n > 1 ? (t ? .6 : -.55) : (r() - .5) * .4), cz + (n > 1 ? (t ? .5 : -.45) : (r() - .5) * .4), n > 1 ? .78 : 1, r() < .5); if (opts.burn && x < 11 && r() < .55) fires.push(new T.Vector3(cx + (r() - .5) * 1.4, P + .2, cz + (r() - .5) * 1.4)); }
      if (ch === 'h') { var cs = ['#5e7040', '#6a7e48', '#7a8e54']; for (var hl = 0; hl < 3; hl++) b.add('box', cs[hl], cx - hl * .2, P, cz - hl * .1, S - .2 - hl * .6, (hl + 1) * .34, S - .3 - hl * .6); b.add('box', '#7e7a70', cx + .7, P, cz + .6, .5, .4, .5); b.stud('#7a8e54', cx - .4, P + 1.02, cz - .2); H[x + ',' + y] = P + 1.02; }
      if (ch === 'V') house(cx, cz, styleAt[x + ',' + y] || 'home', x + ',' + y);
      if (ch === 'F') {
        b.add('prism', '#a08a62', cx, P + .1, cz - .2, 2.0, 1.6, 1.8); b.add('box', '#3a2a1c', cx, P + .1, cz + .72, .5, .7, .02);
        b.add('cyl', '#4a3422', cx + .9, P, cz + .8, .08, 2.3, .08); b.add('box', '#3a4e6a', cx + 1.2, P + 1.9, cz + .8, .6, .38, .04);
      }
      if (ch === '#') {
        var cols = 2; // 層數
        for (var L2 = 0; L2 < cols; L2++) { var off = L2 % 2 ? .6 : 0; for (var bi = -1; bi < 2; bi++) { var bx = cx - S / 2 + off + bi * 1.2 + .6; var x0 = Math.max(cx - S / 2, bx - .6), x1 = Math.min(cx + S / 2, bx + .6); if (x1 - x0 < .05) continue; b.add('box', BRICK[(r() * 3) | 0], (x0 + x1) / 2, P + L2 * .72, cz, x1 - x0 - .04, .68, S - .04); } }
        // 垛口（外側邊緣）
        var top = P + cols * .72;
        b.add('box', '#7a7670', cx, top, cz, S, .12, S);
        for (var si = -1; si <= 1; si++) for (var sj = -1; sj <= 1; sj++) if (!((sj === 1 && at(x, y + 1) !== '#') || (sj === -1 && at(x, y - 1) !== '#')) || si === 0) b.stud('#8a867e', cx + si * SD, top + .12, cz + sj * SD);
        if (at(x, y + 1) !== '#') { b.add('box', BRICK[1], cx - .7, top + .12, cz + .95, .7, .5, .5); b.add('box', BRICK[0], cx + .7, top + .12, cz + .95, .7, .5, .5); }
        if (at(x, y - 1) !== '#') { b.add('box', BRICK[2], cx - .7, top + .12, cz - .95, .7, .5, .5); b.add('box', BRICK[1], cx + .7, top + .12, cz - .95, .7, .5, .5); }
        if (opts.night && at(x, y + 1) === '_' && r() < .3) { b.add('box', '#3a2a1c', cx, P + .9, cz + 1.22, .12, .5, .16); fires.push(new T.Vector3(cx, P + 1.4, cz + 1.3)); }
      }
      if (ch === 'C') {
        [-1, 1].forEach(function (sX) { for (var l3 = 0; l3 < 4; l3++) b.add('box', BRICK[(l3 + (sX > 0 ? 1 : 0)) % 3], cx + sX * (S / 2 - .3), P + l3 * .72, cz, .6, .68, S); });
        b.add('box', '#6e6a64', cx, P + 2.88, cz, S, .9, S); b.add('box', '#5a3a24', cx, P + 2.4, cz - .2, S - 1.2, .48, .3);
        [-1, 1].forEach(function (sX) { b.add('box', '#6a3a26', cx + sX * .85, P + .1, cz + .4, .1, 2.3, .62, sX * .9); });
        b.add('cyl', '#4a3422', cx, P + 3.78, cz, .08, 1.6, .08); b.add('box', '#3e5470', cx + .35, P + 4.85, cz, .62, .42, .04); b.add('box', '#c8a050', cx + .35, P + 5.0, cz + .03, .2, .12, .02);
        if (opts.night) fires.push(new T.Vector3(cx - .9, P + 3.95, cz + .9), new T.Vector3(cx + .9, P + 3.95, cz + .9));
      }
    }
    var group = b.build();
    // 底座的側面（整張地圖像放在桌上的一大塊底板）
    var base = B.box(MW * S + .6, .9, MH * S + .6, B.mat('#3e4a32'), 0, -.9, 0); group.add(base);
    return { group: group, fires: fires, smokes: smokes, lamps: lamps, MW: MW, MH: MH,
      toWorld: function (x, y) { var p = W(x, y); return new T.Vector3(p[0], H[x + ',' + y] || P + .17, p[1]); } };
  };
  // ─── 火焰：透明的橘、黃積木錐，跳動 ───
  B.makeFires = function (scene, list, maxLights) {
    var g = new T.Group(), parts = [];
    list.forEach(function (p, i) {
      var f = new T.Group(); f.position.copy(p);
      var a = B.cone(.32, .8, B.trans('#e0702a', .85), 0, .4, 0, 6), b2 = B.cone(.2, .55, B.trans('#f4c040', .9), .05, .32, .04, 6), c = B.box(.24, .24, .24, B.trans('#c0402a', .8), -.12, .12, .08);
      [a, b2, c].forEach(function (m) { m.castShadow = false; f.add(m); });
      g.add(f); parts.push({ f: f, a: a, b: b2, ph: i * 1.7 });
    });
    var lights = [];
    for (var i = 0; i < Math.min(maxLights || 6, list.length); i++) { var idx = Math.floor(i * list.length / Math.min(maxLights || 6, list.length)), L = new T.PointLight('#ff9a4a', 6, 9, 1.6); L.position.copy(list[idx]).add(new T.Vector3(0, .8, 0)); g.add(L); lights.push(L); }
    scene.add(g);
    return function (t) {
      parts.forEach(function (p) { var k = 1 + Math.sin(t * 9 + p.ph) * .18 + Math.sin(t * 23 + p.ph * 2) * .08; p.a.scale.set(1, k, 1); p.b.scale.set(1, 2 - k, 1); p.f.rotation.y = t * .6 + p.ph; });
      lights.forEach(function (L, i) { L.intensity = 5 + Math.sin(t * 11 + i) * 1.2; });
    };
  };
  // ─── 煙：灰色圓形積木慢慢往上飄 ───
  B.makeSmoke = function (scene, list) {
    var ps = [], m = B.trans('#9a9a96', .5);
    list.forEach(function (p, i) { for (var k = 0; k < 4; k++) { var s = B.cyl(.18, .18, .12, m.clone(), 0, 0, 0, 10); s.castShadow = false; scene.add(s); ps.push({ s: s, o: p, ph: k / 4 + i * .13 }); } });
    return function (t) { ps.forEach(function (q) { var u = (t * .25 + q.ph) % 1; q.s.position.set(q.o.x + Math.sin(u * 6 + q.ph * 9) * .2 + u * .4, q.o.y + u * 2.2, q.o.z); var sc = .6 + u * 1.6; q.s.scale.set(sc, 1, sc); q.s.material.opacity = .5 * (1 - u); }); };
  };
})();
