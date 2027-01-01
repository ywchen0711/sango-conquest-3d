/*
 * 積木版的 3D 世界：把天下行／城池的高低差地圖（L.z、L.mat、L.props、L.objs、L.ents）用 three.js 拼成積木。
 * 斜俯視的正交鏡頭（北方在上），所以原本 2D 的座標換算 sx(x)、sy(y) − 高度 仍然成立：
 * 名字、血條、浮動數字、職業特效、小地圖都還是畫在上面那張透明的 2D 畫布，跟 3D 場景對得剛好。
 */
(function (S) {
  'use strict';
  var T = window.THREE, O = window.Oath, B = O.B3, G = S.G, Rd = S.Render, L3 = S.L3;
  var W3 = S.W3 = {};
  var KEY = 'sgcq3d-view';
  W3.on = function () { return !!T && localStorage.getItem(KEY) !== '2d' && W3.ok !== false; };
  W3.set = function (v) { localStorage.setItem(KEY, v ? '3d' : '2d'); if (cvs) cvs.style.display = v ? '' : 'none'; };
  var PITCH = 52 * Math.PI / 180, SN = Math.sin(PITCH), CS = Math.cos(PITCH);
  W3.SN = SN; W3.CS = CS;
  // 視角旋轉：360 度自由轉。TA 是目標角度，ANG 是畫面上平滑轉過去的角度；rotate(d) 轉 d 個 90 度
  var TA = 0, ANG = 0, Q = Math.PI / 2;
  W3.rotate = function (d) { TA = Math.round(TA / Q + d) * Q; return W3.rot(); };
  W3.turnBy = function (a) { TA += a; };
  W3.setAng = function (a, now) { TA = a; if (now) ANG = a; };
  W3.rot = function () { return ((Math.round(TA / Q) % 4) + 4) % 4; };
  W3.ang = function () { return ANG; };
  W3.target = function () { return TA; };
  W3.snapAng = function () { ANG = TA; };
  var R = null, scene, cam, sun, hemi, cvs = null, cur = null, figs = new Map(), objM = new Map(), itemM = new Map(), projM = [], fxM = [], areaM = [], teleM = [], chipsA = [], chipGeo = null, chipMat = {};
  var E = 0.5, XR = null, XM = null, XME = null;

  function init() {
    if (R !== null) return R;
    try {
      cvs = document.createElement('canvas'); cvs.id = 'view3d';
      var v = document.getElementById('view'); v.parentNode.insertBefore(cvs, v);
      R = new T.WebGLRenderer({ canvas: cvs, antialias: true }); R.debug.checkShaderErrors = false;   // 不要每個新著色器都同步檢查（會卡住畫面）
      R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
      R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.15;
      R.outputColorSpace = T.SRGBColorSpace || R.outputColorSpace;
      scene = new T.Scene(); scene.background = new T.Color('#1a1c22');
      cam = new T.OrthographicCamera(-10, 10, 10, -10, -200, 400);
      hemi = new T.HemisphereLight('#f4ecdc', '#4a4636', 1.35); scene.add(hemi);
      sun = new T.DirectionalLight('#fff0d8', 2.1); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
      var sc = sun.shadow.camera; sc.left = -34; sc.right = 34; sc.top = 34; sc.bottom = -34; sc.near = 1; sc.far = 160; sun.shadow.bias = -.0008; sun.shadow.normalBias = .03;
      scene.add(sun); scene.add(sun.target);
      var fill = new T.DirectionalLight('#a8b8d8', .55); fill.position.set(-30, 20, -20); scene.add(fill);
    } catch (e) { R = false; W3.ok = false; if (cvs) cvs.remove(); cvs = null; }
    return R;
  }

  // ─── 地形 ───
  var MATC = null;
  function matColors() {
    if (MATC) return MATC;
    // 跟 relief.js 的 MAT 同順序：[頂面, 側面]（壓低彩度）
    var raw = [['#5a8a40', '#6a4a2c'], ['#8a7048', '#6a4a2c'], ['#d8b878', '#b08848'], ['#7a7068', '#5a524a'], ['#8a8478', '#7a7266'], ['#d4b47a', '#c09858'], ['#2a5a8a', '#1a3a5a'],
      ['#e4ecf4', '#7a8898'], ['#d84a10', '#4a1a10'], ['#8a8a84', '#6a6a64'], ['#4a3430', '#2a1a16'], ['#9a9080', '#7a7060'], ['#a8d0e8', '#6890b0'], ['#4e6a3c', '#4a3a2a'], ['#e0b840', '#a07818'],
      ['#c4703e', '#b05a32'], ['#d8d2c0', '#b8b0a0'], ['#d8b03a', '#a88028'], ['#c8642a', '#9a4a1c'], ['#2a8ab8', '#1a5a7a'], ['#d4d0c6', '#b4aea2'], ['#4a7a3a', '#8a8c80'], ['#cdb48a', '#b09060'],
      ['#c0a47c', '#a88a62'], ['#8a6a44', '#5a4028'], ['#3a6a2a', '#2e5420'], ['#5e8a3e', '#7a766c'], ['#c8b898', '#b4a282'], ['#a85a40', '#8a4632'], ['#b0a058', '#8a6a44'], ['#4a7a9a', '#7a98ac']];
    MATC = raw.map(function (p) { return [L3.mute(p[0], .3), L3.mute(p[1], .3)]; });
    return MATC;
  }
  function wet(m) { var M = S.Relief.M; return m === M.water || m === M.lava || m === M.spring || m === M.falls; }
  var CH = 16;   // 地形分塊（讓鏡頭外的塊被剔除）
  function buildTerrain(L) {
    var grp = new T.Group(), W = L.w, H = L.h, Z = L.z, MT = L.mat, MC = matColors(), M = S.Relief.M;
    var boxG = new T.BoxGeometry(1, 1, 1); boxG.translate(0, .5, 0);
    var studG = new T.CylinderGeometry(.25, .25, .14, 10); studG.translate(0, .07, 0);
    var colMat = new T.MeshStandardMaterial({ roughness: .55 }), capMat = new T.MeshStandardMaterial({ roughness: .42 }), studMat = capMat;
    var waterMat = new T.MeshStandardMaterial({ color: '#4a7a9a', transparent: true, opacity: .78, roughness: .12 }), lavaMat = new T.MeshStandardMaterial({ color: '#c85a20', emissive: new T.Color('#c84a10'), emissiveIntensity: .9, roughness: .5 });
    var m4 = new T.Matrix4(), col = new T.Color(), v = new T.Vector3(), s = new T.Vector3(), q = new T.Quaternion();
    function h2(x, y) { var h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
    for (var cy = 0; cy < H; cy += CH) for (var cx = 0; cx < W; cx += CH) {
      var cols = [], caps = [], studs = [], wat = [], lav = [];
      for (var y = cy; y < Math.min(H, cy + CH); y++) for (var x = cx; x < Math.min(W, cx + CH); x++) {
        var i = y * W + x, z = Z[i], top = z * E, m = MT[i], mn = z;
        if (x > 0) mn = Math.min(mn, Z[i - 1]); if (x < W - 1) mn = Math.min(mn, Z[i + 1]); if (y > 0) mn = Math.min(mn, Z[i - W]); if (y < H - 1) mn = Math.min(mn, Z[i + W]);
        var base = Math.min(mn * E, top) - .6, r = h2(x, y);
        if (wet(m)) { cols.push([x, y, base, top - .18 - base, MC[m === M.lava ? 10 : 3][1], r]); (m === M.lava ? lav : wat).push([x, y, top - .2, .14]); continue; }
        cols.push([x, y, base, top - .16 - base, MC[m][1], r]);
        caps.push([x, y, top - .16, .16, MC[m][0], r]);
        if (L.tiles[i] !== 3 && m !== M.board && m !== M.slab && m !== M.marble) studs.push([x, y, top, MC[m][0], r]);
      }
      [[cols, colMat, .96, .05], [caps, capMat, .94, .06]].forEach(function (d) {
        if (!d[0].length) return;
        var im = new T.InstancedMesh(boxG, d[1], d[0].length);
        d[0].forEach(function (a, k) { m4.compose(v.set(a[0] + .5, a[2], a[1] + .5), q, s.set(d[2] + (d[1] === colMat ? .04 : 0), Math.max(.01, a[3]), d[2] + (d[1] === colMat ? .04 : 0))); im.setMatrixAt(k, m4); col.set(a[4]); col.offsetHSL(0, 0, (a[5] - .5) * d[3]); im.setColorAt(k, col); });
        im.castShadow = true; im.receiveShadow = true; im.computeBoundingSphere(); grp.add(im);
      });
      if (studs.length) {
        var is = new T.InstancedMesh(studG, studMat, studs.length);
        studs.forEach(function (a, k) { m4.compose(v.set(a[0] + .5, a[2], a[1] + .5), q, s.set(1, 1, 1)); is.setMatrixAt(k, m4); col.set(a[3]); col.offsetHSL(0, 0, (a[4] - .5) * .06 + .02); is.setColorAt(k, col); });
        is.receiveShadow = true; is.computeBoundingSphere(); grp.add(is);
      }
      [[wat, waterMat], [lav, lavaMat]].forEach(function (d) {
        if (!d[0].length) return;
        var iw = new T.InstancedMesh(boxG, d[1], d[0].length);
        d[0].forEach(function (a, k) { m4.compose(v.set(a[0] + .5, a[2], a[1] + .5), q, s.set(1, a[3], 1)); iw.setMatrixAt(k, m4); });
        iw.receiveShadow = true; iw.computeBoundingSphere(); grp.add(iw);
      });
    }
    return grp;
  }

  // ─── 地上的高物件：樹、石頭、城垛、地標 ───
  function zTop(L, x, y) { return S.Relief.zAt(L, x, y) * E; }
  var LEAF = ['#3a5a32', '#44663a', '#4e7040'];
  function tree(b, x, y, z, kind, r) {
    var trunk = '#5e4430';
    if (kind === 'pine' || kind === 'snowpine' || kind === 'cypress') {
      var hh = kind === 'cypress' ? 1.5 : 1;
      b.add('cyl', trunk, x, z, y, .22, .5, .22);
      for (var l = 0; l < 3; l++) b.add('cone', kind === 'snowpine' && l === 2 ? '#e4e8ec' : LEAF[l], x, z + .4 + l * .5 * hh, y, (kind === 'cypress' ? .9 : 1.5) - l * .35, .9 * hh, (kind === 'cypress' ? .9 : 1.5) - l * .35);
      if (kind === 'snowpine') b.add('cone', '#e4e8ec', x, z + 1.55, y, .5, .35, .5);
    } else if (kind === 'palm' || kind === 'joshua') {
      b.add('cyl', kind === 'joshua' ? '#6a6a4a' : '#8a6a44', x, z, y, .2, 1.8, .2);
      for (var p = 0; p < 5; p++) { var a = p / 5 * 6.283; b.add('box', kind === 'joshua' ? '#6a7a4a' : '#4e7a3a', x + Math.cos(a) * .4, z + 1.75, y + Math.sin(a) * .4, .9, .1, .3, a); }
    } else if (kind === 'bamboo') {
      for (var k = 0; k < 4; k++) { var bx = x + (r() - .5) * .6, by = y + (r() - .5) * .6, bh = 1.6 + r() * .8; b.add('cyl', '#6a8a4a', bx, z, by, .1, bh, .1); b.add('sph', '#4e7a3a', bx, z + bh - .1, by, .45, .3, .45); }
    } else if (kind === 'cactus') {
      b.add('box', '#5a7a44', x, z, y, .4, 1.4, .4); b.add('box', '#5a7a44', x + .35, z + .5, y, .3, .14, .3); b.add('box', '#5a7a44', x + .45, z + .5, y, .14, .6, .14);
    } else if (kind === 'boulder' || kind === 'icespike' || kind === 'spike') {
      var c = kind === 'icespike' ? '#b8d0e0' : '#7e7a70';
      if (kind === 'boulder') { b.add('sph', c, x, z + .1, y, 1.2, .8, 1.0); b.add('sph', '#8e8a80', x + .2, z + .4, y - .1, .6, .45, .55); }
      else { b.add('cone', c, x, z, y, .6, 1.4, .6); b.add('cone', c, x + .3, z, y + .2, .35, .8, .35); }
    } else if (kind === 'tomb' || kind === 'bonepile' || kind === 'ruincol') {
      b.add('box', '#8a8680', x, z, y, .7, kind === 'ruincol' ? 1.6 : .9, .3);
    } else {   // oak, willow, sakura, acacia, baobab…
      var lc = kind === 'sakura' ? ['#c8a0a8', '#d4b0b4', '#b89098'] : kind === 'willow' ? ['#6a8a4a', '#5e7e44', '#74944e'] : LEAF;
      var th = kind === 'baobab' ? .55 : .28, tH = kind === 'acacia' ? 1.3 : 1.0;
      b.add('cyl', trunk, x, z, y, th, tH, th);
      if (kind === 'acacia') { b.add('cyl', lc[0], x, z + tH, y, 1.9, .3, 1.9); }
      else { b.add('sph', lc[0], x, z + tH + .45, y, 1.5, 1.2, 1.5); b.add('sph', lc[1], x + .3, z + tH + .8, y - .15, 1.0, .8, 1.0); b.add('sph', lc[2], x - .35, z + tH + .55, y + .2, .8, .7, .8); }
    }
  }
  function landmark(b, L, p) {
    var cx = p.x + .5, cy = p.y + .5, z = zTop(L, p.x, p.y), w = p.w || 2, ih = p.ih || 3, k = p.kind;
    if (p.house) {   // 城內民宅（2×2 格）：夯土牆、木樑、瓦頂
      var hx = p.x + 1, hy = p.y, wc = ['#a89878', '#9a8a6c', '#b0a084'][p.v % 3], rc = ['#4a4e54', '#5a4038', '#3e4a52'][(p.v >> 2) % 3];
      b.add('box', wc, hx, z, hy, 1.8, 1.3, 1.7); b.add('box', '#5a4030', hx, z + 1.3, hy, 1.9, .12, 1.8);
      b.add('box', '#3a2a1e', hx, z, hy + .86, .45, .8, .04); b.add('box', '#2a2420', hx - .55, z + .55, hy + .86, .3, .3, .04); b.add('box', '#2a2420', hx + .55, z + .55, hy + .86, .3, .3, .04);
      b.add('prism', rc, hx, z + 1.42, hy, 2.2, .75, 2.1);
      return;
    }
    if (k === 'pagoda') {   // 太守府：五層塔樓
      b.add('box', '#9a9488', cx, z, cy - .5, w + .6, .5, 2.2);
      for (var f = 0; f < 4; f++) {
        var fw = w - f * .45, fy = z + .5 + f * 1.05;
        b.add('box', f % 2 ? '#a8443a' : '#9a3a32', cx, fy, cy - .5, fw * .7, .75, 1.5 - f * .15);
        b.add('box', '#3a2a1e', cx, fy + .1, cy - .5 + (1.5 - f * .15) / 2, .3, .55, .04);
        b.add('prism', '#3e4a52', cx, fy + .72, cy - .5, fw + .4, .45, 2.0 - f * .2);
      }
      b.add('cyl', '#b8963a', cx, z + 4.9, cy - .5, .08, .8, .08); b.add('sph', '#b8963a', cx, z + 5.6, cy - .5, .25, .25, .25);
      return;
    }
    if (k === 'tower' || k === 'watchtower') {
      for (var t = 0; t < 4; t++) b.add('box', ['#8a8680', '#949088'][t % 2], cx, z + t * .6, cy, w * .7, .6, 1.6);
      b.add('box', '#a8443a', cx, z + 2.4, cy, w * .5, .8, 1.2); b.add('prism', '#3e4a52', cx, z + 3.2, cy, w * .75, .6, 1.7);
      return;
    }
    if (k === 'pavilion' || k === 'summit' || k === 'torii') {
      [-1, 1].forEach(function (sx) { [-1, 1].forEach(function (sz) { b.add('cyl', '#9a3a32', cx + sx * w * .3, z, cy + sz * .5, .14, 1.8, .14); }); });
      b.add('cone', '#3e4a52', cx, z + 1.8, cy, w * .9, 1.0, 1.8); b.add('box', '#9a9488', cx, z, cy, w * .8, .2, 1.4);
      return;
    }
    // 其他地標：一座疊起來的石頭小山（照寬高）
    for (var l = 0; l < Math.ceil(ih); l++) b.add('box', ['#8a8478', '#7e786c', '#968e80'][l % 3], cx + (Math.sin(l * 2.1) * .2), z + l, cy, Math.max(.8, w - l * .35), 1, Math.max(.8, 1.6 - l * .15));
  }
  function buildProps(L) {
    var b = B.Builder(), seed = 1;
    function r() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    (L.props || []).forEach(function (p) {
      if (p.lm) return landmark(b, L, p);
      tree(b, p.x + .5, p.y + .5, zTop(L, p.x, p.y), p.kind, r);
    });
    // 城牆的城垛：磚牆頂、旁邊比較低的那一側
    var W = L.w, Z = L.z, MT = L.mat, M = S.Relief.M;
    for (var y = 0; y < L.h; y++) for (var x = 0; x < W; x++) {
      var i = y * W + x; if (MT[i] !== M.brick || Z[i] < 6) continue;
      var z = Z[i] * E;
      [[0, -1], [0, 1], [-1, 0], [1, 0]].forEach(function (d) {
        var nx = x + d[0], ny = y + d[1]; if (nx < 0 || ny < 0 || nx >= W || ny >= L.h) return;
        if (Z[ny * W + nx] < Z[i] - 1) b.add('box', '#8a8478', x + .5 + d[0] * .36, z, y + .5 + d[1] * .36, d[0] ? .22 : .5, .45, d[1] ? .22 : .5);
      });
    }
    var g = b.build();
    g.traverse(function (o) { if (o.isInstancedMesh) { o.castShadow = true; o.receiveShadow = true; } });
    return g;
  }

  // ─── 地圖物件 ───
  function objMesh(L, o) {
    if (o.kind === 'npc' && !o.chest) {
      var f = B.cachedFigure(L3.look(o.sprite || 'strategist', o.pal, o.name, { side: 0 }));
      f.scale.setScalar(.3); f.userData.isFig = 1; return f;
    }
    return L3.objModel(o);
  }
  function objKey(o) { return o.kind + '|' + (o.open ? 1 : 0) + (o.used ? 1 : 0) + (o.kind === 'cauldron' && o.cdUntil > performance.now() ? 'h' : ''); }

  // ─── 單位 ───
  function entFig(e) {
    var me = G.me;
    if (e === me) return { f: B.cachedFigure(L3.dollLook ? L3.dollLook(G.hero) : L3.heroLook(G.hero)), h: 1, sig: S.dollSig ? S.dollSig(G.hero) : '' };
    if (e.kind === 'trap') { var tb = B.Builder(); tb.add('box', '#303038', 0, 0, 0, .5, .3, .5); tb.add('box', S.ELEM_COLOR[e.sk && e.sk.shot ? e.sk.shot.elem : 'fire'] || '#a04030', 0, .3, 0, .3, .1, .3, 0, { glow: .8 }); return { f: tb.build(), st: 1 }; }
    if (e.siegeObj) return { f: L3.fort(e.siegeObj, { lit: e.lit, flag: '#8a3030' }), st: 1, fortScale: 1, sig: e.siegeObj + (e.lit ? 1 : 0) };
    if (e.fort) { var D = S.Fort && S.Fort.SPEC ? null : null; var ft = e.fort === 'gate' ? 'gate' : e.sprite === 'fcata' ? 'cata' : 'tower'; var fd = (S.FORT_TYPES || {})[e.ftype] || {}; return { f: L3.fort(ft, { mine: e.mine, roof: fd.roof, ball: fd.ball }), st: 1, fortScale: 1 }; }
    var sp = e.sprite || 'spear';
    if (L3.ANIMALS[sp]) return { f: L3.animal(sp, e.pal), animal: 1 };
    var pal = e.side === 0 && e.kind === 'minion' && !e.pal ? S.SIDE_PALETTES[0] : e.pal;
    var look = L3.look(sp, pal, (e.name || '') + (e.tag || '') + sp, { side: e.side, general: !!(e.general || e.boss || e.unique || /^g_/.test(e.type || '')) });
    return { f: B.cachedFigure(look), h: 1 };
  }
  var FS = .36;   // 人偶縮放：約一格高

  // 攻擊、受擊、倒下的姿勢（疊在走路動畫上）
  function pose(rec, e, now) {
    var f = rec.f, u = f.userData; if (!u || !u.arms) return;
    // 揮擊進度自己計時（不靠 2D 繪圖設的 atkMax），而且放慢到看得清楚：每次出手重新開始
    var a = e.atkAnim || 0;
    if (a > (rec.la || 0) + 1e-4) { rec.as = now; rec.ad = Math.max(.36, a * 1.5); }
    rec.la = a;
    var swP = rec.as != null ? (now - rec.as) / rec.ad : 1, swOn = swP < 1;
    if (rec.animal) {
      var k0 = swOn ? swP : 0;
      u.body.rotation.x = swOn ? -Math.sin(k0 * Math.PI) * .35 : 0;
      u.body.position.z = swOn ? Math.sin(k0 * Math.PI) * .35 : 0;
      return;
    }
    if (!u.arms.length) return;
    var a0 = u.arm0, a1 = u.arm1, body = u.body;
    body.rotation.set(0, 0, 0); body.position.z = 0; u.head.rotation.x = 0;
    u.arms[0].rotation.x = a0; if (u.weapon === 'bow') u.arms[1].rotation.x = a1;
    if (u.wpn) u.wpn.rotation.copy(u.wpnR);
    if (e.rollT > 0) { var rk = 1 - e.rollT / .32; body.rotation.x = rk * Math.PI * 2; body.position.y -= .4 * Math.sin(rk * Math.PI); u.arms[0].rotation.x = u.arms[1].rotation.x = -1.3; return; }   // 翻滾
    if (!swOn) e.atkBig = false;
    if (swOn) {
      var p = swP, kind = e.atkKind || 'melee', w = u.weapon;
      var D3 = window.Oath && Oath.D3;
      if ((kind === 'melee' || kind === 'ranged') && D3 && D3.swing) { // 和名將對決同一套兵器揮擊動作
        var sk = { mace: 'axe', wand: 'staff', crossbow: 'bow' }[w] || w || 'sword', o = D3.swing(sk, Math.min(.999, p), !!e.atkBig), mt = u.mount ? .6 : 1;
        if (o.a0 != null) u.arms[0].rotation.x = o.a0; if (o.a1 != null) u.arms[1].rotation.x = o.a1;
        if (u.wpn && o.w) u.wpn.rotation.set(o.w[0], o.w[1], o.w[2]);
        body.rotation.x = o.lean * mt; body.rotation.y = o.twist; body.position.z = (o.step || 0) * mt * .8; body.position.y += (o.by || 0) - (o.crouch || 0) * .5; u.head.rotation.x = o.head || 0;
        if (u.legs[0] && !u.mount && o.step) { u.legs[0].rotation.x = -.8 * o.step; u.legs[1].rotation.x = .5 * o.step; }
      } else if (kind === 'melee') {
        var wind = p < .35 ? p / .35 : 1, hit = p < .35 ? 0 : Math.min(1, (p - .35) / .3);
        if (w === 'spear' || w === 'lance' || w === 'dagger') { u.arms[0].rotation.x = a0 - .5 * wind + 1.4 * hit; body.position.z = -.3 * wind + .7 * hit; if (u.wpn) u.wpn.rotation.x = u.wpnR.x + 1.0 * hit; }
        else { u.arms[0].rotation.x = a0 - 2.6 * wind + 3.0 * hit; u.arms[0].rotation.z = -.3 * hit; body.rotation.y = .5 * wind - .9 * hit; body.rotation.x = .25 * hit; body.position.z = .5 * hit; }
        if (u.legs[0] && !u.mount) { u.legs[0].rotation.x = -.5 * hit; u.legs[1].rotation.x = .3 * hit; }
      } else if (kind === 'ranged') {
        var dr = p < .55 ? p / .55 : 1 - (p - .55) / .45;
        u.arms[1].rotation.x = -1.55; u.arms[0].rotation.x = -1.4 + .1 * dr; u.arms[0].position.z = -.5 * dr; body.rotation.y = .3 * dr;
      } else {
        var up = Math.sin(p * Math.PI);
        u.arms[0].rotation.x = a0 - 2.2 * up; u.arms[1].rotation.x = a1 - 2.0 * up; body.rotation.x = -.15 * up;
      }
    } else { u.arms[0].rotation.z = 0; u.arms[0].position.z = 0; }
    if (e.flash > 0 && !e.dead) { var hk = Math.min(1, e.flash / .15); body.rotation.x -= .45 * hk; u.head.rotation.x = -.4 * hk; body.position.z -= .5 * hk; u.arms[1].rotation.x = a1 - 1.2 * hk; }
    if (e.has && e.has('stun')) { body.rotation.z = Math.sin(now * 9) * .1; u.head.rotation.z = Math.sin(now * 9 + 1) * .2; }
  }
  // 倒下：踉蹌 → 往後倒 → 彈一下 → 零件鬆開 → 縮小沉下去
  function death(rec, dt) {
    var f = rec.f, u = f.userData; rec.dt = (rec.dt || 0) + dt; var t = rec.dt;
    var back = rec.dir || 1;
    if (rec.animal || !u || !u.body) {
      f.rotation.z = Math.min(1.5, t * 4) * back; f.position.y = rec.y0 + Math.sin(Math.min(1, t * 3) * Math.PI) * .15;
      if (t > 1.0) { var k = Math.max(0, 1 - (t - 1.0) / .7); f.scale.setScalar(rec.s0 * k); }
      return t > 1.7;
    }
    var fall = t < .22 ? 0 : Math.min(1, (t - .22) / .4), ease = fall * fall * (3 - 2 * fall);
    u.body.rotation.x = -.25 * Math.min(1, t / .22) - 1.35 * ease;
    u.body.position.y = (u.mount ? u.mount.seatY - 1.15 : 0) - .3 * ease + (t > .62 && t < .85 ? Math.sin((t - .62) / .23 * Math.PI) * .25 : 0);
    u.body.position.z = -.6 * ease;
    u.arms[0].rotation.x = -2.4 * Math.min(1, t / .3); u.arms[1].rotation.x = -2.0 * Math.min(1, t / .3);
    u.head.rotation.x = -.5 * ease;
    if (u.mount) { u.mount.group.rotation.z = 1.45 * ease * back; u.mount.group.position.y = -.3 * ease; }
    var slide = Math.min(1, t / .6); f.position.x = rec.x0 + rec.kx * .35 * slide; f.position.z = rec.z0 + rec.kz * .35 * slide;
    if (t > 1.6) { var k2 = Math.max(0, 1 - (t - 1.6) / .7); f.scale.setScalar(rec.s0 * (.4 + .6 * k2)); f.position.y = rec.y0 - (1 - k2) * .3; if (k2 <= 0) return true; }
    return false;
  }

  // ─── 每一格畫面 ───
  W3.render = function (L, me, W, H, k, camX, camY, camH, shake) {
    if (!init()) return false;
    var cw = Math.round(W / Rd.dpr), ch = Math.round(H / Rd.dpr);
    qTick();
    var qpr = QL.lv === 0 ? Rd.dpr : QL.lv === 1 ? Math.min(Rd.dpr, 1.25) : QL.lv === 2 ? Math.min(Rd.dpr, 1) : Math.min(Rd.dpr, 0.8);
    if (R.getPixelRatio() !== qpr) R.setPixelRatio(qpr);
    var sz = R.getSize(new T.Vector2()); if (sz.x !== cw || sz.y !== ch) R.setSize(cw, ch, false);
    if (cur !== L) setLevel(L);
    var now = G.time || performance.now() / 1000, dt = Math.min(.1, Math.max(0, now - (W3.lastT || now))); W3.lastT = now;
    // 鏡頭
    var hw = W / 2 / k, hh = H / 2 / k;
    cam.left = -hw; cam.right = hw; cam.top = hh; cam.bottom = -hh; cam.updateProjectionMatrix();
    var goal = TA, dA = goal - ANG;
    var rnow = performance.now() / 1000, rdt = Math.min(.1, Math.max(0, rnow - (W3.rT || rnow))); W3.rT = rnow;   // 轉視角用真實時間（暫停時也轉得動）
    ANG = Math.abs(dA) < 1e-3 ? goal : ANG + dA * Math.min(1, rdt * 14);
    var sa = Math.sin(ANG), ca = Math.cos(ANG);
    var tgt = new T.Vector3(camX, camH, camY);
    // 螢幕右 = 世界 (cos, 0, −sin)；螢幕往下（地面）= 朝向鏡頭 (sin, cos)；把 2D 的晃動換算進去
    if (shake) { var s0 = shake[0] / k, s1 = shake[1] / k; tgt.x += ca * s0 + sa * SN * s1; tgt.z += -sa * s0 + ca * SN * s1; tgt.y -= CS * s1; }
    cam.position.set(tgt.x + sa * 120 * CS, tgt.y + 120 * SN, tgt.z + ca * 120 * CS); cam.up.set(0, 1, 0); cam.lookAt(tgt);
    sun.position.set(tgt.x + 30, tgt.y + 60, tgt.z + 18); sun.target.position.copy(tgt);
    // 物件
    var seenO = new Set();
    L.objs.forEach(function (o) {
      if (o.kind === 'mark' || o.kind === 'mazegate') return;
      seenO.add(o);
      var rec = objM.get(o), key = objKey(o);
      if (!rec || rec.key !== key) { if (rec && rec.m) scene.remove(rec.m); var m = objMesh(L, o); rec = { m: m, key: key }; objM.set(o, rec); if (m) scene.add(m); }
      if (rec.m) { rec.m.position.set(o.x, zTop(L, o.x, o.y), o.y); if (rec.m.userData.isFig) B.animate(rec.m, now, 0); }
    });
    objM.forEach(function (rec, o) { if (!seenO.has(o)) { if (rec.m) scene.remove(rec.m); objM.delete(o); } });
    // 地上的物品
    var seenI = new Set();
    L.items.forEach(function (it) {
      seenI.add(it);
      var m = itemM.get(it);
      if (!m) {
        var b = B.Builder();
        if (it.gold) { for (var c = 0; c < 3; c++) b.add('cyl', '#c8a040', (c - 1) * .12, c * .06, 0, .22, .06, .22, 0, { metal: 1 }); }
        var sp3 = !it.gold && it.it && L3.itemSpec ? L3.itemSpec(it.it) : null;
        if (sp3 && B.itemModel) { // 掉在地上的裝備就是它本身的 3D 模型，底下一圈品質色的光
          m = new T.Group(); var im = B.itemModel(sp3); im.scale.setScalar(.42); im.position.y = .45; m.add(im);
          var qc = S.itemColor ? S.itemColor(it.it) : '#c8c0a8'; var dk = new T.Mesh(new T.CylinderGeometry(.32, .32, .03, 20), new T.MeshBasicMaterial({ color: qc && qc[0] === '#' ? qc : '#c8c0a8', transparent: true, opacity: .55 })); m.add(dk);
          m.traverse(function (o) { if (o.isMesh) o.castShadow = true; });
          var qq = it.it.q; if (qq === 'unique' || qq === 'set' || qq === 'rare') { var ph = qq === 'rare' ? 2.2 : 6, pc = new T.Mesh(new T.CylinderGeometry(qq === 'rare' ? .05 : .09, qq === 'rare' ? .14 : .26, ph, 12, 1, true), new T.MeshBasicMaterial({ color: qc && qc[0] === '#' ? qc : '#c8c0a8', transparent: true, opacity: qq === 'rare' ? .22 : .38, depthWrite: false, side: T.DoubleSide })); pc.position.y = ph / 2; pc.userData.pillar = 1; m.add(pc); }
          itemM.set(it, m); scene.add(m);
        } else {
        if (!it.gold) { var ic = S.itemColor ? S.itemColor(it.it) : '#c8c0a8'; b.add('box', '#6a5a44', 0, 0, 0, .34, .26, .26); b.add('box', ic && ic[0] === '#' ? ic : '#c8c0a8', 0, .26, 0, .22, .08, .2, 0, { glow: .35 }); }
        m = b.build(); itemM.set(it, m); scene.add(m);
        }
      }
      m.position.set(it.x, zTop(L, it.x, it.y), it.y); m.rotation.y = now * .8;
    });
    itemM.forEach(function (m, it) { if (!seenI.has(it)) { scene.remove(m); itemM.delete(it); } });
    // 單位
    var seenE = new Set(), R2 = Math.pow(Math.max(hw, hh / SN) + 6, 2);
    L.ents.forEach(function (e) {
      var dx = e.x - camX, dy = e.y - camY; if (dx * dx + dy * dy > R2 && e !== me) return;
      if (e.mAlpha === 0) return;
      seenE.add(e);
      var rec = figs.get(e);
      // 紙娃娃：主角換了裝備就重新拼一個積木小人
      if (rec && e.siegeObj && !e.dead && rec.sig !== e.siegeObj + (e.lit ? 1 : 0)) { scene.remove(rec.f); figs.delete(e); rec = null; }
      if (rec && e === G.me && !rec.dying && S.dollSig && rec.sig !== S.dollSig(G.hero)) { scene.remove(rec.f); figs.delete(e); rec = null; }
      if (!rec) {
        var F = entFig(e); rec = { f: F.f, animal: F.animal, st: F.st, sig: F.sig, ang: e.facing < 0 ? -Math.PI / 2 : Math.PI / 2, lx: e.x, ly: e.y };
        var sc = (e.scale || 1) * (F.st ? .55 : FS) * (e.fort === 'gate' ? 1.6 : e.siegeObj ? 1.45 : 1); rec.s0 = sc; rec.f.scale.setScalar(sc);
        scene.add(rec.f); figs.set(e, rec);
      }
      var tz = S.Relief.zAt(L, e.x, e.y); e._rz3 = e._rz3 == null || Math.abs(e._rz3 - tz) > 3 ? tz : e._rz3 + (tz - e._rz3) * .25;
      var f = rec.f, y0 = e._rz3 * E + (e.hopH || 0);
      if (e.dead) {
        if (!rec.dying) { burst(rec, e.x, e.y); rec.dying = 1; rec.x0 = e.x; rec.z0 = e.y; rec.y0 = y0; var ka = rec.ang; rec.kx = -Math.sin(ka); rec.kz = -Math.cos(ka); rec.dir = (e.id || 1) % 2 ? 1 : -1; }
        return;
      }
      if (rec.st) { f.position.set(e.x, y0, e.y); return; }
      var mvx = e.x - rec.lx, mvy = e.y - rec.ly, mv = Math.hypot(mvx, mvy); rec.lx = e.x; rec.ly = e.y;
      rec.walk = Math.max(0, Math.min(1, (rec.walk || 0) * .8 + (mv > .002 ? .35 : -.1)));
      var want = mv > .004 ? Math.atan2(mvx, mvy) : rec.ang;
      if (e.atkAnim > 0 && mv <= .004) { var tg = e.target || e.tgt; if (tg && tg.x != null) want = Math.atan2(tg.x - e.x, tg.y - e.y); else if (e === me && G.mouseWorld) want = Math.atan2(G.mouseWorld.x - e.x, G.mouseWorld.y - e.y); else want = e.facing < 0 ? -Math.PI / 2 : Math.PI / 2; }
      var da = ((want - rec.ang + Math.PI * 3) % (Math.PI * 2)) - Math.PI; rec.ang += da * Math.min(1, dt * 14);
      f.rotation.y = rec.ang; f.position.set(e.x, y0, e.y);
      if (rec.animal) L3.animateAnimal(f, now + (e.id || 0), rec.walk); else B.animate(f, now + (e.id || 0) * .37, rec.walk);
      pose(rec, e, now);
      var tint = e.flash > 0 ? 1 : 0;
      if (tint !== rec.tint) { rec.tint = tint; f.traverse(function (o) { if (o.isMesh && o.material && o.material.emissive) { if (tint) { o.userData.m0 = o.userData.m0 || o.material; if (!o.userData.mH) { o.userData.mH = o.userData.m0.clone(); o.userData.mH.emissive = new T.Color('#fff4e8'); o.userData.mH.emissiveIntensity = .85; } o.material = o.userData.mH; } else if (o.userData.m0) { o.material = o.userData.m0; } } }); }
      var pop = e.flash > 0 && !e.dead ? 1 + .1 * Math.min(1, e.flash / .15) : 1; if (pop !== rec.pop) { rec.s0 = rec.s0 || f.scale.x; rec.pop = pop; f.scale.setScalar(rec.s0 * pop); }
      f.visible = !(e.mAlpha != null && e.mAlpha < .3) && !W3.hidden(e);
    });
    figs.forEach(function (rec, e) {
      if (seenE.has(e) && !rec.dying) return;
      if (!rec.dying) { if (rec.st) { scene.remove(rec.f); figs.delete(e); return; } rec.dying = 1; rec.x0 = rec.f.position.x; rec.z0 = rec.f.position.z; rec.y0 = rec.f.position.y; rec.kx = -Math.sin(rec.ang); rec.kz = -Math.cos(rec.ang); rec.dir = 1; }
      if (rec.st) { rec.dt = (rec.dt || 0) + dt; rec.f.position.y = rec.y0 - rec.dt * 2; if (rec.dt > 1.2) { scene.remove(rec.f); figs.delete(e); } return; }
      if (death(rec, dt)) { scene.remove(rec.f); figs.delete(e); }
    });
    // 投射物
    var pi = 0;
    L.projs.forEach(function (p) {
      if (p._2d) return;
      var m = projM[pi++];
      if (!m) { m = { arrow: B.box(.05, .05, .7, B.mat('#c8b890'), 0, 0, 0), ball: new T.Mesh(new T.SphereGeometry(.16, 10, 8), new T.MeshBasicMaterial({ color: '#ffffff' })) }; scene.add(m.arrow); scene.add(m.ball); projM[pi - 1] = m; }
      var y = zTop(L, p.x, p.y) + .55, a = Math.atan2(p.vx || 0, p.vy || 1);
      m.arrow.visible = p.kind === 'arrow'; m.ball.visible = p.kind !== 'arrow';
      if (p.kind === 'arrow') { m.arrow.position.set(p.x, y, p.y); m.arrow.rotation.set(0, a, 0); }
      else { m.ball.position.set(p.x, y, p.y); m.ball.material.color.set(p.color || '#ffffff'); m.ball.scale.setScalar(p.kind === 'spark' ? .7 : 1); }
    });
    for (var j = pi; j < projM.length; j++) { projM[j].arrow.visible = false; projM[j].ball.visible = false; }
    // 特效：圓環、連線
    var fi = 0;
    L.fx.forEach(function (fx) {
      if (fx._2d || (fx.kind !== 'ring' && fx.kind !== 'line')) return;
      var m = fxM[fi++];
      if (!m) { m = { ring: new T.Mesh(new T.RingGeometry(.86, 1, 40), new T.MeshBasicMaterial({ transparent: true, side: T.DoubleSide, depthWrite: false })), disc: new T.Mesh(new T.CircleGeometry(1, 40), new T.MeshBasicMaterial({ transparent: true, depthWrite: false })), line: new T.Mesh(new T.BoxGeometry(1, .08, .08), new T.MeshBasicMaterial({ transparent: true })) };
        m.ring.rotation.x = m.disc.rotation.x = -Math.PI / 2; scene.add(m.ring); scene.add(m.disc); scene.add(m.line); fxM[fi - 1] = m; }
      if (!m.arw) { m.arw = new T.Group(); m.arw.add(B.box(.045, .045, .75, B.mat('#8a6a44'), 0, 0, 0)); var hd = B.box(.1, .1, .14, B.mat('#9a9aa0'), 0, 0, 0); hd.position.z = .4; m.arw.add(hd); var fl = B.box(.14, .02, .12, B.mat('#d8d0c0'), 0, 0, 0); fl.position.z = -.33; m.arw.add(fl); m.arw.visible = false; scene.add(m.arw); }
      var kk = fx.t / fx.dur;
      m.ring.visible = m.disc.visible = m.line.visible = m.arw.visible = false;
      if (fx.arrow) {                                              // 箭：一支箭沿拋物線飛過去，不畫線
        var ya = zTop(L, fx.x, fx.y) + (fx.h0 || .9), yb = zTop(L, fx.x2, fx.y2) + .5, dxa = fx.x2 - fx.x, dza = fx.y2 - fx.y, la = Math.hypot(dxa, dza), ka = Math.min(1, kk), arc = Math.min(2.5, la * .12);
        var px = fx.x + dxa * ka, pz = fx.y + dza * ka, py = ya + (yb - ya) * ka + arc * 4 * ka * (1 - ka), slope = (yb - ya) + arc * 4 * (1 - 2 * ka);
        m.arw.visible = ka < 1; m.arw.position.set(px, py, pz); m.arw.rotation.set(0, 0, 0); m.arw.rotation.order = 'YXZ'; m.arw.rotation.y = Math.atan2(dxa, dza); m.arw.rotation.x = -Math.atan2(slope, la || 1);
        return;
      }
      if (fx.kind === 'ring') {
        var rr = Math.max(.05, fx.r * (fx.fill ? 1 : .4 + .6 * kk)), z0 = zTop(L, fx.x, fx.y) + .06;
        m.ring.visible = true; m.ring.position.set(fx.x, z0, fx.y); m.ring.scale.setScalar(rr); m.ring.material.color.set(fx.color); m.ring.material.opacity = (fx.faint ? .35 : .8) * (1 - kk);
        if (fx.fill) { m.disc.visible = true; m.disc.position.set(fx.x, z0 + .01, fx.y); m.disc.scale.setScalar(rr); m.disc.material.color.set(fx.color); m.disc.material.opacity = .3 * (1 - kk); }
      } else {
        var y1 = zTop(L, fx.x, fx.y) + .6, y2 = zTop(L, fx.x2, fx.y2) + .6, ax = fx.x, az = fx.y, bx = fx.x2, bz = fx.y2;
        var len = Math.hypot(bx - ax, y2 - y1, bz - az);
        m.line.visible = true; m.line.position.set((ax + bx) / 2, (y1 + y2) / 2, (az + bz) / 2); m.line.scale.set(len, fx.bolt ? 1.6 : 1, fx.bolt ? 1.6 : 1);
        m.line.lookAt(bx, y2, bz); m.line.rotateY(Math.PI / 2); m.line.material.color.set(fx.color); m.line.material.opacity = 1 - kk;
      }
    });
    for (var j2 = fi; j2 < fxM.length; j2++) { fxM[j2].ring.visible = fxM[j2].disc.visible = fxM[j2].line.visible = false; if (fxM[j2].arw) fxM[j2].arw.visible = false; }
    // 範圍法術：地上的圓
    var ai = 0;
    L.areas.forEach(function (a) {
      var m = areaM[ai++];
      if (!m) { m = new T.Mesh(new T.CircleGeometry(1, 40), new T.MeshBasicMaterial({ transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; scene.add(m); areaM[ai - 1] = m; }
      m.visible = true; m.position.set(a.x, zTop(L, a.x, a.y) + .08, a.y); m.scale.setScalar(a.r * (a.t < a.delay && a.warn ? Math.min(1, a.t / a.delay) : 1)); m.material.color.set(a.color); m.material.opacity = a.t < a.delay ? .22 : .3;
    });
    for (var j3 = ai; j3 < areaM.length; j3++) areaM[j3].visible = false;
    // 名將招式的預警：紅色範圍慢慢填滿，填滿就出手
    var ti = 0;
    (L.teles || []).forEach(function (z) {
      var m = teleM[ti++];
      if (!m) { var mk = function (g) { var o = new T.Mesh(g, new T.MeshBasicMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide })); o.rotation.x = -Math.PI / 2; o.renderOrder = 3; scene.add(o); return o; };
        m = { c0: mk(new T.CircleGeometry(1, 40)), c1: mk(new T.CircleGeometry(1, 40)), ring: mk(new T.RingGeometry(.9, 1, 40)), r0: mk(new T.PlaneGeometry(1, 1)), r1: mk(new T.PlaneGeometry(1, 1)) }; teleM[ti - 1] = m; }
      m.c0.visible = m.c1.visible = m.ring.visible = m.r0.visible = m.r1.visible = false;
      var kq = Math.min(1, z.t / z.dur), col = z.col || '#d05030';
      if (z.len) {
        var ca = Math.cos(z.ang), sa = Math.sin(z.ang), mx = z.x + ca * z.len / 2, mz = z.y + sa * z.len / 2, yy = Math.max(zTop(L, z.x, z.y), zTop(L, mx, mz)) + .12;
        m.r0.visible = m.r1.visible = true;
        m.r0.position.set(mx, yy, mz); m.r0.rotation.set(-Math.PI / 2, 0, -z.ang); m.r0.scale.set(z.len, z.w, 1); m.r0.material.color.set(col); m.r0.material.opacity = .2;
        var fl = Math.max(.01, z.len * kq); m.r1.position.set(z.x + ca * fl / 2, yy + .01, z.y + sa * fl / 2); m.r1.rotation.set(-Math.PI / 2, 0, -z.ang); m.r1.scale.set(fl, z.w, 1); m.r1.material.color.set(col); m.r1.material.opacity = .38;
      } else {
        var y1 = zTop(L, z.x, z.y) + .12; m.c0.visible = m.c1.visible = m.ring.visible = true;
        m.c0.position.set(z.x, y1, z.y); m.c0.scale.setScalar(z.r); m.c0.material.color.set(col); m.c0.material.opacity = .18;
        m.c1.position.set(z.x, y1 + .01, z.y); m.c1.scale.setScalar(Math.max(.01, z.r * kq)); m.c1.material.color.set(col); m.c1.material.opacity = .36;
        m.ring.position.set(z.x, y1 + .02, z.y); m.ring.scale.setScalar(z.r); m.ring.material.color.set(col); m.ring.material.opacity = .75;
      }
    });
    for (var j4 = ti; j4 < teleM.length; j4++) { var tm = teleM[j4]; tm.c0.visible = tm.c1.visible = tm.ring.visible = tm.r0.visible = tm.r1.visible = false; }
    // 碎積木：彈起、落地、縮小消失
    chipsA = chipsA.filter(function (c) {
      var p = c.m.position; c.t += dt; c.vy -= 16 * dt; p.x += c.vx * dt; p.z += c.vz * dt; p.y += c.vy * dt;
      var gy = zTop(L, p.x, p.z) + .05; if (p.y < gy) { p.y = gy; c.vy = Math.abs(c.vy) > 1 ? -c.vy * .35 : 0; c.vx *= .55; c.vz *= .55; c.rx *= .5; c.ry *= .5; }
      c.m.rotation.x += c.rx * dt; c.m.rotation.y += c.ry * dt;
      if (c.t > 1.1) c.m.scale.setScalar(Math.max(.01, 1 - (c.t - 1.1) / .5));
      if (c.t > 1.6) { scene.remove(c.m); return false; } return true;
    });
    fogUpdate(L, me, dt);
    FOG.pt -= dt; if (FOG.pt <= 0) { FOG.pt = 0.5; fogPatchAll(scene); }
    R.render(scene, cam);
    // 被城牆、城門、山擋住的單位：被擋住的部分畫成半透明剪影（主角與我軍淡黃、敵軍紅色）
    //   只畫真的被地形擋住的（每 0.25 秒檢查一次），不然會連自己的背面一起畫出來，整個人發白
    var bs = Math.sin(ANG), bc = Math.cos(ANG);
    function blockedAt(x, y, z) {
      for (var d = .6; d < 14; d += .4) { var hy = z + .9 + SN * d; for (var ox = -.3; ox <= .3; ox += .3) if (zTop(cur, x + bs * CS * d + bc * ox, y + bc * CS * d - bs * ox) > hy) return true; }
      return false;
    }
    var xA = [], xE = [];
    if (cur) figs.forEach(function (rec, e) {
      if (rec.dying || rec.st || !rec.f.visible || e.dead || !rec.f.parent) return;
      if (Math.abs(e.x - camX) > hw + 2 || Math.abs(e.y - camY) > hh / SN + 2) return;
      rec.blkT = (rec.blkT || 0) - dt;
      if (rec.blkT <= 0 || rec.bAng !== ANG) { rec.blkT = .25 + Math.random() * .1; rec.bAng = ANG; rec.blk = blockedAt(e.x, e.y, (e._rz3 || 0) * E); }
      if (rec.blk) (e === me || e.side === 0 ? xA : xE).push(rec.f);
    });
    if (xA.length || xE.length) {
      if (!XR) { XR = new T.Scene(); XM = new T.MeshBasicMaterial({ color: '#d8c8a0', transparent: true, opacity: .45, depthWrite: false, depthFunc: T.GreaterDepth }); XME = XM.clone(); XME.color.set('#d86a50'); XME.opacity = .5; }
      R.autoClear = false;
      [[xA, XM], [xE, XME]].forEach(function (P) {
        if (!P[0].length) return;
        var pars = P[0].map(function (f) { return f.parent; });
        P[0].forEach(function (f) { XR.add(f); }); XR.overrideMaterial = P[1]; R.render(XR, cam);
        P[0].forEach(function (f, i) { pars[i].add(f); });
      });
      R.autoClear = true;
    }
    return true;
  };
  // ---- 戰爭迷霧：地形與建築依「看得到／探索過／沒去過」變亮、變灰、變暗；看不到的敵軍藏起來 ----
  // 視野：主角（有視線遮擋）、我軍武將與召喚物、我軍箭樓與城門；自己的城池城內永遠看得到。
  var FOG = { tex: { value: null }, size: { value: null }, on: { value: 1 }, L: null, t: 0, pt: 0 };
  function fogPatch(m) {
    if (!m || m.userData.fogP || !(m.isMeshLambertMaterial || m.isMeshStandardMaterial || m.isMeshPhongMaterial)) return;
    m.userData.fogP = 1;
    m.onBeforeCompile = function (sh) {
      sh.uniforms.uFogTex = FOG.tex; sh.uniforms.uFogSize = FOG.size; sh.uniforms.uFogOn = FOG.on;
      sh.vertexShader = 'varying vec3 vFogW;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n  vec4 fogWP = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\n  fogWP = instanceMatrix * fogWP;\n#endif\n  fogWP = modelMatrix * fogWP; vFogW = fogWP.xyz;');
      sh.fragmentShader = 'uniform sampler2D uFogTex; uniform vec2 uFogSize; uniform float uFogOn; varying vec3 vFogW;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n  { float fk = mix(1.0, texture2D(uFogTex, vFogW.xz / uFogSize).r, uFogOn); vec3 fg = vec3(dot(gl_FragColor.rgb, vec3(.3, .59, .11))); gl_FragColor.rgb = mix(fg * .6, gl_FragColor.rgb, smoothstep(.45, .95, fk)) * (.1 + .9 * fk); }');
    };
    m.customProgramCacheKey = function () { return 'fog1'; };
    m.needsUpdate = true;
  }
  function fogPatchAll(root) { root.traverse(function (o) { if (o.material) { if (Array.isArray(o.material)) o.material.forEach(fogPatch); else fogPatch(o.material); } }); }
  function fogLevel(L) {
    var W = L.w, H = L.h, data = new Uint8Array(W * H * 4);
    if (FOG.tex.value) FOG.tex.value.dispose();
    var tex = new T.DataTexture(data, W, H, T.RGBAFormat); tex.magFilter = tex.minFilter = T.LinearFilter; tex.needsUpdate = true;
    FOG.tex.value = tex; FOG.size.value = new T.Vector2(W, H); FOG.data = data; FOG.vis = new Float32Array(W * H); FOG.L = L; FOG.t = 0;
  }
  function fogOff(L) { return !L || L.town || (S.W3.fogOff && S.W3.fogOff()); }
  function fogUpdate(L, me, dt) {
    if (FOG.L !== L) fogLevel(L);
    FOG.on.value = fogOff(L) ? 0 : 1;
    FOG.t -= dt; if (FOG.t > 0) return; FOG.t = 0.1;
    var W = L.w, H = L.h, vis = FOG.vis, d = FOG.data, seen = L.seen; vis.fill(0);
    function src(x, y, r, los) {
      var cx = Math.floor(x), cy = Math.floor(y), R = Math.ceil(r);
      for (var dy = -R; dy <= R; dy++) for (var dx = -R; dx <= R; dx++) {
        var tx = cx + dx, ty = cy + dy; if (tx < 0 || ty < 0 || tx >= W || ty >= H) continue;
        var dd = Math.hypot(dx, dy); if (dd > r) continue;
        var i = ty * W + tx, v = Math.min(1, (r - dd) / 2.5); if (v <= vis[i]) continue;
        if (los && dd > 1.5 && !L.los(x, y, tx + .5, ty + .5) && L.tiles[i] !== 2) continue;
        vis[i] = v; seen[i] = 1;
      }
    }
    var C = S.Conq, q = C && G.hero && G.hero.conq;
    if (q && L.city && q.own[L.city] === q.fac) {                       // 自己的城：城內都看得到
      var cx0 = Math.floor(W / 2), cy0 = Math.floor(H / 2);
      for (var y = cy0 - 8; y <= cy0 + 8; y++) for (var x = cx0 - 8; x <= cx0 + 8; x++) { var j = y * W + x; vis[j] = 1; seen[j] = 1; }
    }
    src(me.x, me.y, L.outdoor ? 12 : 10, true);
    L.ents.forEach(function (e) {
      if (e.dead || e === me) return;
      if (e.side === 0 && e.kind === 'minion') src(e.x, e.y, 6);
      else if (e.fort && e.mine) src(e.x, e.y, e.fort === 'gate' ? 6 : 9);
    });
    for (var k = 0; k < W * H; k++) { var v = seen[k] ? .42 + .58 * vis[k] : .07; d[k * 4] = Math.round(v * 255); }
    FOG.tex.value.needsUpdate = true;
  }
  // 迷霧裡的格子（給 2D 疊圖、滑鼠選怪用）：1 = 看得到
  W3.visAt = function (x, y) {
    var L = G.L; if (!FOG.vis || FOG.L !== L || fogOff(L)) return 1;
    var i = Math.floor(y) * L.w + Math.floor(x); return FOG.vis[i] || 0;
  };
  // 迷霧只藏遠方的敵人：主角身邊 15 格內、攻守城的敵軍與敵將一律看得到（不會被城牆擋住就消失）
  W3.hidden = function (e) {
    if (e === G.me || e.side === 0 || e.fort || e.siegeObj || e.siege || e.siegeGen || e.cityBoss || e.awake) return false;
    var me = G.me; if (me && Math.abs(e.x - me.x) < 15 && Math.abs(e.y - me.y) < 15) return false;
    return W3.visAt(e.x, e.y) < .3;
  };
  W3._R = function () { return R; };
  // ---- 自動畫質：持續太慢就降解析度與陰影，順了再調回來 ----
  var QL = { lv: 0, ema: 16, last: 0, evalT: 0, good: 0, lock: null };
  function qApply() {
    var ms = QL.lv >= 2 ? 1024 : 2048;
    if (sun) sun.castShadow = QL.lv < 3;               // 極低：不畫影子（少掉整個影子繪製）
    if (sun && sun.shadow.mapSize.x !== ms) { sun.shadow.mapSize.set(ms, ms); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
  }
  function qTick() {
    var t = performance.now();
    if (QL.last) { var fdt = t - QL.last; if (fdt < 250) QL.ema = QL.ema * 0.95 + fdt * 0.05; }
    QL.last = t;
    if (QL.lock != null) { if (QL.lv !== QL.lock) { QL.lv = QL.lock; qApply(); } return; }
    if (t < QL.evalT) return; QL.evalT = t + 2000;
    if (QL.ema > 26 && QL.lv < 3) { QL.lv++; QL.good = 0; qApply(); }
    else if (QL.ema < 17 && QL.lv > 0) { if (++QL.good >= 4) { QL.lv--; QL.good = 0; qApply(); } }
    else QL.good = 0;
  }
  try { var qs = localStorage.getItem('sgcq3d_quality'); if (qs != null && qs !== '' && qs !== 'auto') QL.lock = +qs; } catch (e) {}
  W3.QNAMES = ['高', '中', '低', '極低'];
  W3.setQuality = function (v) { QL.lock = v == null ? null : v; if (v == null) QL.good = 0; try { localStorage.setItem('sgcq3d_quality', v == null ? 'auto' : String(v)); } catch (e) {} W3.qLabel(); };
  W3.qLabel = function () { var b = document.getElementById('btn-q'); if (b) b.textContent = '畫質：' + (QL.lock == null ? '自動（' + W3.QNAMES[QL.lv] + '）' : W3.QNAMES[QL.lock]); };
  document.addEventListener('click', function (ev) { if (!ev.target.closest || !ev.target.closest('#btn-q')) return; var seq = [null, 0, 1, 2, 3], i = seq.indexOf(QL.lock); W3.setQuality(seq[(i + 1) % seq.length]); G.msg && G.msg('畫質：' + (QL.lock == null ? '自動（畫面變慢會自動降低）' : W3.QNAMES[QL.lock] + (QL.lock === 3 ? '（不畫影子、解析度降低）' : '')), '#c8c0a8'); });
  setInterval(function () { W3.qLabel(); }, 2000);
  W3.quality = function (lv) { if (lv === undefined) return { lv: QL.lv, ms: +QL.ema.toFixed(1), lock: QL.lock }; QL.lock = lv; };
  W3.info = function () { return R && R.info ? { calls: R.info.render.calls, tris: R.info.render.triangles, geo: R.info.memory.geometries, tex: R.info.memory.textures, figs: figs.size } : null; };
  W3.chips = function (x, y, color, n, pow) {
    if (!scene || !cur) return;
    chipGeo = chipGeo || new T.BoxGeometry(.16, .1, .16);
    var cols = Array.isArray(color) ? color : [color], z0 = zTop(cur, x, y) + .5; pow = pow || 1;
    for (var i = 0; i < n; i++) {
      var c = cols[i % cols.length] || '#c8b890', m = new T.Mesh(chipGeo, chipMat[c] || (chipMat[c] = B.mat(c))), a = Math.random() * Math.PI * 2, sp = (1.2 + Math.random() * 2.4) * pow;
      m.position.set(x + Math.cos(a) * .2, z0 + Math.random() * .4, y + Math.sin(a) * .2); m.castShadow = true; scene.add(m);
      chipsA.push({ m: m, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, vy: 2.5 + Math.random() * 3 * pow, t: 0, rx: rnd3(), ry: rnd3() });
    }
    if (chipsA.length > 180) chipsA.splice(0, chipsA.length - 180).forEach(function (c) { scene.remove(c.m); });
  };
  function rnd3() { return (Math.random() - .5) * 20; }
  // 倒下時：從人偶身上取幾個顏色，噴出碎積木
  function burst(rec, x, y) {
    if (rec.st) return;
    var cols = []; rec.f.traverse(function (o) { if (o.isMesh && o.material && o.material.color && cols.length < 4) { var hx = '#' + o.material.color.getHexString(); if (cols.indexOf(hx) < 0) cols.push(hx); } });
    W3.chips(x, y, cols.length ? cols : ['#a09080'], rec.animal ? 8 : 10, (rec.s0 || .36) / .36 > 1.3 ? 1.4 : 1);
  }
  function setLevel(L) {
    chipsA.forEach(function (c) { scene.remove(c.m); }); chipsA = [];
    if (cur && cur._w3) scene.remove(cur._w3);
    figs.forEach(function (r) { scene.remove(r.f); }); figs.clear();
    objM.forEach(function (r) { if (r.m) scene.remove(r.m); }); objM.clear();
    itemM.forEach(function (m) { scene.remove(m); }); itemM.clear();
    cur = L;
    if (!L._w3) { var g = new T.Group(); g.add(buildTerrain(L)); g.add(buildProps(L)); L._w3 = g; }
    scene.add(L._w3);
    // 背景顏色：雪地亮一點、火山暗紅
    var th = L.themeIdx || 0; scene.background = new T.Color(['#2a3a2e', '#26302a', '#2e2c26', '#3a3226', '#c8d0d8', '#2a1a16'][th] || '#22262a');
  }
  // 螢幕 → 地面格子（正交鏡頭：沿視線從高往低找第一個踩得到的格子）
  W3.pick = function (L, sx, sy, W, H, k, camX, camY, camH) {
    var u = (sx - W / 2) / k, dyv = (sy - H / 2) / k, top = (L.zmax || 0) * E + 1, s = Math.sin(ANG), c = Math.cos(ANG);
    // 畫面座標 (u, v) 轉回世界：dx = c·u + s·v，dy = −s·u + c·v
    var at = function (v) { return { x: camX + c * u + s * v, y: camY - s * u + c * v }; };
    for (var h = top; h >= -0.01; h -= .25) {
      var p = at((dyv + (h - camH) * CS) / SN);
      if (zTop(L, p.x, p.y) >= h - .01) return p;
    }
    return at((dyv - camH * CS) / SN);
  };
  W3.canvas = function () { return cvs; };
  W3.hide = function () { if (cvs) cvs.style.visibility = 'hidden'; };
  W3.show = function () { if (cvs) cvs.style.visibility = ''; };
})(window.Sango);
