// 《晨曦誓約》3D 積木人偶產生器（three.js）。用角色的 look（同一份配色、髮型、裝備設定）組出 3D 人偶。
// 單位：1 = 10mm。人偶面向 +Z，腳底在 y=0。
(function () {
  'use strict';
  var O = window.Oath = window.Oath || {};
  var T = window.THREE;
  var B = O.B3 = {};
  function hex(c) { return [1, 3, 5].map(function (i) { return parseInt(c.substr(i, 2), 16); }); }
  function toHex(r, g, b) { return '#' + [r, g, b].map(function (v) { v = Math.max(0, Math.min(255, Math.round(v))); return (v < 16 ? '0' : '') + v.toString(16); }).join(''); }
  if (!O.shade) O.shade = function (c, k) { var a = hex(c); return k < 0 ? toHex(a[0] * (1 + k), a[1] * (1 + k), a[2] * (1 + k)) : toHex(a[0] + (255 - a[0]) * k, a[1] + (255 - a[1]) * k, a[2] + (255 - a[2]) * k); };
  var YELLOW = '#d8b438';
  var matCache = {};
  // 塑膠材質（亮面、帶一點反光）
  function mat(col, o) {
    o = o || {}; var k = col + JSON.stringify(o);
    if (!matCache[k]) matCache[k] = new T.MeshStandardMaterial(Object.assign({ color: new T.Color(col), roughness: .38, metalness: 0 }, o));
    return matCache[k];
  }
  function metal(col) { return mat(col, { roughness: .3, metalness: .55 }); }
  function trans(col, op) { return mat(col, { transparent: true, opacity: op || .6, roughness: .15 }); }
  B.mat = mat; B.metal = metal; B.trans = trans;
  function mesh(geo, m, x, y, z) { var me = new T.Mesh(geo, m); me.position.set(x || 0, y || 0, z || 0); me.castShadow = true; me.receiveShadow = true; return me; }
  function box(w, h, d, m, x, y, z) { return mesh(new T.BoxGeometry(w, h, d), m, x, y, z); }
  function cyl(rt, rb, h, m, x, y, z, seg) { return mesh(new T.CylinderGeometry(rt, rb, h, seg || 20), m, x, y, z); }
  function sph(r, m, x, y, z) { return mesh(new T.SphereGeometry(r, 18, 12), m, x, y, z); }
  function cone(r, h, m, x, y, z, seg) { return mesh(new T.ConeGeometry(r, h, seg || 16), m, x, y, z); }
  B.box = box; B.cyl = cyl; B.sph = sph; B.cone = cone; B.mesh = mesh;
  // 梯形的身體
  function torsoGeo() {
    var g = new T.BoxGeometry(1, 1, 1), p = g.attributes.position;
    for (var i = 0; i < p.count; i++) { var y = p.getY(i), top = y > 0; p.setX(i, p.getX(i) * (top ? 1.22 : 1.56)); p.setZ(i, p.getZ(i) * .8); p.setY(i, y * 1.3); }
    g.computeVertexNormals(); return g;
  }
  var TORSO = null;
  // 頭的圓柱（上下圓角）
  function headGeo() {
    var pts = [], r = .47, h = .86;
    pts.push(new T.Vector2(0, -h / 2));
    for (var i = 0; i <= 4; i++) { var a = -Math.PI / 2 + i / 4 * Math.PI / 2; pts.push(new T.Vector2(r - .07 + Math.cos(a) * .07, -h / 2 + .07 + Math.sin(a) * .07)); }
    for (var j = 0; j <= 4; j++) { var b = j / 4 * Math.PI / 2; pts.push(new T.Vector2(r - .07 + Math.cos(b) * .07, h / 2 - .07 + Math.sin(b) * .07)); }
    pts.push(new T.Vector2(0, h / 2));
    return new T.LatheGeometry(pts, 28);
  }
  var HEAD = null;
  // ─── 臉的印刷（canvas 貼圖） ───
  var faceCache = {};
  function faceTex(L) {
    var F = L.sex === 'F', ex = L.expr || (F ? 'smile' : 'grin'), key = [F, ex, L.beard || '', L.glasses ? 1 : 0, L.paint || '', L.mask || ''].join('|');
    if (faceCache[key]) return faceCache[key];
    var c = document.createElement('canvas'); c.width = 256; c.height = 128; var g = c.getContext('2d');
    var ink = '#1c1a1e', cx = 128;
    g.lineCap = 'round'; g.strokeStyle = ink; g.fillStyle = ink;
    // 眉毛
    g.lineWidth = F ? 3 : 5;
    [-1, 1].forEach(function (s) { g.beginPath(); if (ex === 'frown') { g.moveTo(cx + s * 34, 30); g.lineTo(cx + s * 12, 40); } else { g.moveTo(cx + s * 34, 38); g.quadraticCurveTo(cx + s * 23, 28, cx + s * 12, 36); } g.stroke(); });
    // 眼睛
    [-1, 1].forEach(function (s) { g.fillStyle = ink; g.beginPath(); g.ellipse(cx + s * 22, 56, 7.5, 9.5, 0, 0, 6.283); g.fill(); g.fillStyle = '#f6f2ea'; g.beginPath(); g.arc(cx + s * 22 - 2.5, 52, 2.6, 0, 6.283); g.fill();
      if (F) { g.strokeStyle = ink; g.lineWidth = 2.5; g.beginPath(); g.moveTo(cx + s * 28, 49); g.lineTo(cx + s * 34, 44); g.stroke(); } });
    if (L.glasses) { g.strokeStyle = '#3a3630'; g.lineWidth = 3; [-1, 1].forEach(function (s) { g.beginPath(); g.arc(cx + s * 22, 56, 14, 0, 6.283); g.stroke(); }); g.beginPath(); g.moveTo(cx - 8, 56); g.lineTo(cx + 8, 56); g.stroke(); }
    // 嘴
    var mc = F ? '#8a3a36' : ink; g.strokeStyle = mc; g.lineWidth = 4;
    g.beginPath();
    if (ex === 'smile') { g.moveTo(cx - 20, 82); g.quadraticCurveTo(cx, 100, cx + 20, 82); }
    else if (ex === 'grin') { g.fillStyle = '#f6f2ea'; g.moveTo(cx - 24, 80); g.quadraticCurveTo(cx, 108, cx + 24, 80); g.closePath(); g.fill(); g.stroke(); g.beginPath(); }
    else if (ex === 'smirk') { g.moveTo(cx - 16, 88); g.quadraticCurveTo(cx + 6, 92, cx + 22, 80); }
    else if (ex === 'frown') { g.moveTo(cx - 18, 94); g.quadraticCurveTo(cx, 80, cx + 18, 94); }
    else { g.moveTo(cx - 13, 88); g.lineTo(cx + 13, 88); }
    g.stroke();
    if (F) { g.fillStyle = 'rgba(200,100,100,.45)'; [-1, 1].forEach(function (s) { g.beginPath(); g.ellipse(cx + s * 38, 76, 7, 4, 0, 0, 6.283); g.fill(); }); }
    if (L.beard && !L.mask) { g.fillStyle = L.beard; g.beginPath(); g.moveTo(cx - 44, 66); g.quadraticCurveTo(cx - 40, 120, cx, 124); g.quadraticCurveTo(cx + 40, 120, cx + 44, 66); g.quadraticCurveTo(cx + 26, 96, cx, 96); g.quadraticCurveTo(cx - 26, 96, cx - 44, 66); g.fill();
      g.strokeStyle = ink; g.lineWidth = 4; g.beginPath(); if (ex === 'frown') { g.moveTo(cx - 14, 92); g.quadraticCurveTo(cx, 84, cx + 14, 92); } else { g.moveTo(cx - 14, 86); g.quadraticCurveTo(cx, 96, cx + 14, 86); } g.stroke(); }
    if (L.paint) { g.strokeStyle = L.paint; g.lineWidth = 4; [-1, 1].forEach(function (s) { g.beginPath(); g.moveTo(cx + s * 30, 66); g.lineTo(cx + s * 44, 72); g.moveTo(cx + s * 30, 74); g.lineTo(cx + s * 42, 80); g.stroke(); }); }
    if (L.mask) { g.fillStyle = L.mask; g.fillRect(cx - 60, 68, 120, 60); }
    var t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace || t.colorSpace; t.anisotropy = 4;
    return (faceCache[key] = t);
  }
  // ─── 部件 ───
  function hairPieces(head, L, sk) {
    var st = L.hairStyle, hc = L.hair || '#3a2a20', hm = mat(hc), mt = metal(L.metal || '#8a8e96');
    var grp = new T.Group(); head.add(grp);
    function cap(r, sy, col, y) { var m = mesh(new T.SphereGeometry(r, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), col || hm, 0, y || .3); m.scale.y = sy || 1; return m; }
    if (st === 'helm' || st === 'helmPlume' || st === 'crownHelm') {
      grp.add(cap(.55, .9, mt, .22));
      var shell = mesh(new T.CylinderGeometry(.55, .56, .55, 28, 1, true, Math.PI * .28, Math.PI * 1.44), mt, 0, .02); shell.material = mat(L.metal || '#8a8e96', { side: T.DoubleSide, roughness: .3, metalness: .55 }); grp.add(shell);
      grp.add(box(.9, .06, .1, mat('#2a2a2e'), 0, .13, .5));
      grp.add(box(.08, .5, .1, mt, 0, 0, .55));
      if (st === 'helmPlume') { var pl = box(.12, .35, .75, mat(L.plume || '#8a3a32'), 0, .72, -.05); pl.rotation.x = -.25; grp.add(pl); }
      if (st === 'crownHelm') { var gd = metal(L.gold || '#b8963a'); grp.add(cyl(.5, .5, .1, gd, 0, .55)); for (var c = 0; c < 6; c++) { var a = c / 6 * 6.283; grp.add(cone(.07, .2, gd, Math.sin(a) * .47, .7, Math.cos(a) * .47, 4)); } }
      return;
    }
    if (st === 'hood') {
      var hd = mat(L.hood || L.main);
      grp.add(cap(.58, 1.05, hd, .2));
      var hs = mesh(new T.CylinderGeometry(.58, .62, .75, 28, 1, true, Math.PI * .3, Math.PI * 1.4), mat(L.hood || L.main, { side: T.DoubleSide }), 0, -.1); grp.add(hs);
      var tip = cone(.25, .5, hd, 0, .55, -.35); tip.rotation.x = -1.1; grp.add(tip);
      return;
    }
    if (st === 'bald') { if (L.hair) { var ring = mesh(new T.TorusGeometry(.47, .08, 8, 24, Math.PI * 1.2), hm, 0, 0); ring.rotation.set(Math.PI / 2, 0, Math.PI * .9); grp.add(ring); } return; }
    // 一般頭髮：頭蓋＋瀏海＋兩側
    grp.add(cap(.53, .85, hm, .2));
    var back = mesh(new T.CylinderGeometry(.53, .53, .5, 28, 1, true, Math.PI * .62, Math.PI * .76), mat(hc, { side: T.DoubleSide }), 0, .02); grp.add(back);
    var fr = box(.78, .14, .16, hm, 0, .34, .4); fr.rotation.x = .3; grp.add(fr);
    [-1, 1].forEach(function (s) { grp.add(box(.16, .38, .5, hm, s * .44, .1, .05)); });
    if (st === 'spiky') for (var i = 0; i < 7; i++) { var a2 = i / 7 * 6.283, sp = cone(.12, .34, hm, Math.sin(a2) * .32, .55, Math.cos(a2) * .32 - .05, 6); sp.rotation.set(Math.cos(a2) * .6, 0, -Math.sin(a2) * .6); grp.add(sp); }
    if (st === 'messy') for (var j = 0; j < 4; j++) { var tf = box(.18, .18, .18, hm, -.3 + j * .2, .58, .1 - j * .1); tf.rotation.set(j, j * .7, j * .3); grp.add(tf); }
    if (st === 'long') { var lg = box(.9, 1.0, .25, hm, 0, -.45, -.38); grp.add(lg); }
    if (st === 'bob') { [-1, 1].forEach(function (s) { grp.add(box(.18, .7, .6, hm, s * .45, -.12, 0)); }); grp.add(box(.85, .6, .2, hm, 0, -.1, -.42)); }
    if (st === 'pony') { var pt = cyl(.12, .06, .8, hm, 0, -.1, -.62); pt.rotation.x = .5; grp.add(pt); grp.add(sph(.11, mat(L.sub || L.main), 0, .25, -.5)); }
    if (st === 'braid') { for (var k = 0; k < 4; k++) grp.add(sph(.13 - k * .015, hm, 0, -.05 - k * .22, -.52 - k * .03)); }
    if (L.band) grp.add(cyl(.545, .545, .08, mat(L.band), 0, .22));
    if (L.circlet) { grp.add(cyl(.55, .55, .05, metal(L.circlet), 0, .24)); grp.add(sph(.06, mat('#7aa0b0'), 0, .24, .55)); }
    if (L.crown) { var cw = metal(L.crown); grp.add(cyl(.42, .45, .14, cw, 0, .58)); for (var q = 0; q < 5; q++) { var a3 = q / 5 * 6.283; grp.add(cone(.06, .18, cw, Math.sin(a3) * .4, .73, Math.cos(a3) * .4, 4)); } }
  }
  function raceParts(head, L) {
    var sk = mat(L._skin), hc = L.hair || '#3a2a20';
    if (L.ears === 'elf') [-1, 1].forEach(function (s) { var e = cone(.09, .42, sk, s * .55, .05, -.02, 8); e.rotation.z = -s * 1.2; head.add(e); });
    if (L.ears === 'wolf' || L.ears === 'cat') { var fc = mat(L.fur || hc); [-1, 1].forEach(function (s) { var e = cone(.14, .32, fc, s * .3, .66, -.05, 4); e.rotation.z = -s * .25; head.add(e); head.add(cone(.07, .18, mat(L.fur ? O.shade(L.fur, .3) : '#c8a8a0'), s * .3, .64, .02, 4)); }); }
    if (L.horns) { var hm = mat(L.horns); [-1, 1].forEach(function (s) { var curve = new T.QuadraticBezierCurve3(new T.Vector3(s * .3, .4, 0), new T.Vector3(s * .75, .7, -.2), new T.Vector3(s * .6, 1.0, -.55)); head.add(mesh(new T.TubeGeometry(curve, 10, .07, 8), hm)); }); }
    if (L.feather) { var f = box(.06, .5, .14, mat(L.feather), -.4, .55, -.1); f.rotation.z = .5; head.add(f); }
  }
  // 武器（掛在右手）
  function weaponGroup(L) {
    var w = L.weapon, g = new T.Group(), st = metal(L.steel || '#b4b8bc'), wd = mat(L.wood || '#7a5432'), gd = metal(L.gold || '#b8963a');
    if (w === 'sword' || w === 'rapier' || w === 'greatsword' || w === 'dagger') {
      var len = w === 'greatsword' ? 1.9 : w === 'rapier' ? 1.5 : w === 'dagger' ? .55 : 1.25, bw = w === 'greatsword' ? .16 : w === 'rapier' ? .05 : .1;
      g.add(box(bw, len, .04, st, 0, len / 2 + .16, 0)); g.add(cone(bw * .7, .14, st, 0, len + .23, 0, 4));
      g.add(box(w === 'rapier' ? .3 : .38, .07, .1, gd, 0, .14, 0)); g.add(cyl(.05, .05, .3, mat('#4a3426'), 0, -.02, 0)); g.add(sph(.06, gd, 0, -.2, 0));
      if (w === 'rapier') { var gt = mesh(new T.TorusGeometry(.12, .02, 6, 12, Math.PI), gd, 0, .05, 0); g.add(gt); }
      if (L.runeBlade) for (var r = 0; r < 4; r++) g.add(box(bw * .5, .08, .05, mat(L.runeBlade, { emissive: new T.Color(L.runeBlade), emissiveIntensity: .6 }), 0, .45 + r * len / 4.5, 0));
    } else if (w === 'lance' || w === 'spear') {
      var h = w === 'lance' ? 3.0 : 2.5; g.add(cyl(.045, .045, h, wd, 0, h / 2 - .8, 0, 8)); g.add(cone(w === 'lance' ? .12 : .08, .45, st, 0, h - .58, 0, 8)); g.add(cyl(.08, .08, .08, gd, 0, h - .82, 0, 8));
      if (L.pennant) { var pn = box(.02, .3, .5, mat(L.pennant), 0, h - 1.05, .26); g.add(pn); }
    } else if (w === 'axe') {
      g.add(cyl(.05, .05, 1.6, wd, 0, .45, 0, 8));
      var sh = new T.Shape(); sh.moveTo(0, -.25); sh.quadraticCurveTo(.55, -.4, .5, 0); sh.quadraticCurveTo(.55, .4, 0, .25); sh.lineTo(0, -.25);
      var ax = mesh(new T.ExtrudeGeometry(sh, { depth: .05, bevelEnabled: false }), st, .03, 1.05, -.025); ax.rotation.y = Math.PI / 2; ax.rotation.x = 0; g.add(ax);
    } else if (w === 'bow') {
      var arc = mesh(new T.TorusGeometry(.75, .04, 6, 20, Math.PI * .8), wd, 0, .1, 0); arc.rotation.set(0, Math.PI / 2, Math.PI / 2 + Math.PI * .1); g.add(arc);
      g.add(box(.01, 1.42, .01, mat('#d8d0b8'), 0, .1, -.24));
    } else if (w === 'staff' || w === 'branch') {
      g.add(cyl(.05, .06, 2.4, wd, 0, .5, 0, 8));
      if (w === 'staff') { g.add(sph(.16, mat(L.gem || '#7aa0b0', { emissive: new T.Color(L.gem || '#7aa0b0'), emissiveIntensity: .35 }), 0, 1.85, 0)); g.add(mesh(new T.TorusGeometry(.18, .03, 6, 14), gd, 0, 1.85, 0)); }
      else { [[-.25, 1.9, .5], [.25, 2.0, -.5], [0, 2.15, 0]].forEach(function (p) { var b = cyl(.025, .03, .5, wd, p[0] * .6, p[1] - .15, 0, 6); b.rotation.z = p[2]; g.add(b); g.add(sph(.13, mat(L.leaf || '#6a8a4a'), p[0], p[1], 0)); }); }
    } else if (w === 'tome') {
      g.add(box(.45, .55, .14, mat(L.cover || '#5a3a4a'), 0, .1, .1)); g.add(box(.4, .5, .1, mat('#e0d8c0'), .03, .1, .1)); g.add(box(.08, .08, .02, gd, 0, .15, .18));
      if (L.orb) g.add(sph(.13, mat(L.orb, { emissive: new T.Color(L.orb), emissiveIntensity: .4 }), 0, .7, .1));
    } else if (w === 'mace') { // 錘：木柄＋帶刺的鐵錘頭
      g.add(cyl(.05, .05, 1.3, wd, 0, .35, 0, 8)); g.add(sph(.24, st, 0, 1.05, 0)); g.add(cyl(.27, .27, .08, gd, 0, 1.05, 0, 12));
      for (var mi = 0; mi < 6; mi++) { var ma = mi / 6 * 6.283, sp2 = cone(.05, .16, st, Math.cos(ma) * .26, 1.05, Math.sin(ma) * .26, 5); sp2.rotation.set(Math.sin(ma) * 1.57, 0, -Math.cos(ma) * 1.57); g.add(sp2); }
      g.add(cone(.05, .18, st, 0, 1.33, 0, 5));
    } else if (w === 'wand') { // 短杖：短柄、頂上寶石
      g.add(cyl(.035, .045, .9, wd, 0, .25, 0, 8)); g.add(mesh(new T.TorusGeometry(.1, .025, 6, 12), gd, 0, .72, 0));
      g.add(sph(.11, mat(L.gem || '#7aa0b0', { emissive: new T.Color(L.gem || '#7aa0b0'), emissiveIntensity: .45 }), 0, .8, 0));
    } else if (w === 'crossbow') { // 弩：前伸的弩身＋橫向弩臂＋弦
      g.add(box(.1, .12, 1.1, wd, 0, .05, .35)); g.add(box(1.0, .06, .08, wd, 0, .1, .75)); g.add(box(.9, .01, .01, mat('#d8d0b8'), 0, .1, .6));
      g.add(box(.06, .3, .08, wd, 0, -.1, .05)); g.add(box(.04, .04, .5, st, 0, .14, .55));
    } else if (w === 'claw') { for (var cI = -1; cI <= 1; cI++) { var cl = cone(.035, .25, mat('#e0d8c8'), cI * .07, .2, .1, 6); cl.rotation.x = .4; g.add(cl); } }
    else if (w === 'stone') { g.add(mesh(new T.DodecahedronGeometry(.2), mat(L.gem || '#8a6a4a', { emissive: new T.Color(L.gem || '#8a6a4a'), emissiveIntensity: .2 }), 0, .25, 0)); }
    return g;
  }
  function wings(body, L) {
    var wm = mat(L.wing, { side: T.DoubleSide }), wg = [];
    [-1, 1].forEach(function (s) {
      var w = new T.Group(); w.position.set(s * .25, 2.45, -.42);
      for (var i = 0; i < 5; i++) { var f = box(.04, 1.5 - i * .2, .26, wm, s * (.25 + i * .22), .35 - i * .06, -.05 - i * .03); f.rotation.z = s * (.6 + i * .18); w.add(f); }
      var arm = box(.06, .06, .3, mat(O.shade(L.wing, .2)), s * .4, .9, -.05); arm.rotation.z = -s * .9; w.add(arm);
      body.add(w); wg.push(w);
    });
    return wg;
  }
  // 坐騎：積木拼的馬／獅鷲；回傳 { group, seatY, legs: [前後腳], wings }
  function horse(L) {
    var g = new T.Group(), c = L.horse || '#7a5a3e', m = mat(c), dk = mat(O.shade(c, -.25)), mn = mat(L.mane || '#3a2a20'), hoof = mat('#241c18');
    g.add(box(.95, .85, 2.5, m, 0, 1.75, 0));
    g.add(box(.9, .2, .9, mat(L.saddle || '#4a3024'), 0, 2.25, -.1));
    if (L.barding) { var bd = box(1.0, .5, 1.5, mat(L.barding), 0, 1.75, -.1); g.add(bd); }
    var neck = box(.55, 1.1, .6, m, 0, 2.45, 1.05); neck.rotation.x = .55; g.add(neck);
    var head = box(.5, .5, 1.0, m, 0, 2.95, 1.62); head.rotation.x = .35; g.add(head);
    g.add(box(.42, .3, .3, dk, 0, 2.75, 2.05));
    [-1, 1].forEach(function (s) { g.add(cone(.07, .22, m, s * .15, 3.32, 1.38, 4)); g.add(box(.05, .08, .08, mat('#1a1410'), s * .26, 3.05, 1.72)); });
    for (var i = 0; i < 6; i++) { var mb = box(.14, .25, .2, mn, 0, 2.95 - i * .16, .82 + i * .14); mb.rotation.x = .55; g.add(mb); }
    if (L.blaze) g.add(box(.12, .05, .9, mat(L.blaze), 0, 3.21, 1.62));
    var tail = cyl(.12, .05, 1.0, mn, 0, 1.6, -1.45); tail.rotation.x = -.5; g.add(tail);
    var legs = [];
    [[-.3, .95], [.3, .95], [-.3, -.95], [.3, -.95]].forEach(function (p) { var lg = new T.Group(); lg.position.set(p[0], 1.35, p[1]); lg.add(box(.28, 1.25, .3, m, 0, -.62, 0)); lg.add(box(.3, .16, .34, L.socks ? mat(L.socks) : hoof, 0, -1.27, 0)); g.add(lg); legs.push(lg); });
    var rein = box(.9, .03, .03, mat('#3e2c22'), 0, 2.7, 1.95); g.add(rein);
    return { group: g, seatY: 2.32, seatZ: -.1, legs: legs };
  }
  function griffin(L) {
    var g = new T.Group(), c = L.horse || '#a8885a', m = mat(c), wh = mat(L.mane || '#d4ccb4'), bk = metal('#c8a040'), cl = mat('#c4ac6a');
    g.add(box(1.0, .85, 2.2, m, 0, 1.75, -.15));
    var chest = box(1.05, 1.0, .8, wh, 0, 2.0, .85); chest.rotation.x = -.3; g.add(chest);
    g.add(box(.9, .2, .8, mat(L.saddle || '#4a3024'), 0, 2.25, -.15));
    var head = box(.6, .6, .65, wh, 0, 2.85, 1.35); g.add(head);
    var beak = cone(.16, .5, bk, 0, 2.75, 1.85, 4); beak.rotation.x = Math.PI / 2 + .35; g.add(beak);
    [-1, 1].forEach(function (s) { g.add(box(.06, .1, .1, mat('#1a1410'), s * .31, 2.95, 1.5)); var cr = box(.1, .3, .25, wh, s * .15, 3.2, 1.15); cr.rotation.x = -.6; g.add(cr); });
    var tail = cyl(.06, .05, 1.1, m, 0, 1.75, -1.6); tail.rotation.x = -1.0; g.add(tail); g.add(sph(.15, mat(O.shade(c, -.35)), 0, 2.15, -2.05));
    var legs = [];
    [[-.3, .85, cl], [.3, .85, cl], [-.3, -.95, m], [.3, -.95, m]].forEach(function (p) { var lg = new T.Group(); lg.position.set(p[0], 1.35, p[1]); lg.add(box(.26, 1.2, .3, p[2], 0, -.6, 0)); lg.add(box(.32, .14, .4, mat('#30281e'), 0, -1.25, .05)); g.add(lg); legs.push(lg); });
    var wg = [];
    [-1, 1].forEach(function (s) {
      var w = new T.Group(); w.position.set(s * .45, 2.25, .35);
      for (var i = 0; i < 6; i++) { var f = box(.05, 2.2 - i * .25, .34, mat(i % 2 ? O.shade(L.mane || '#d4ccb4', -.08) : (L.mane || '#d4ccb4'), { side: T.DoubleSide }), s * (.35 + i * .2), .9 - i * .08, -.25 - i * .12); f.rotation.z = s * (.5 + i * .12); f.rotation.x = -.35; w.add(f); }
      g.add(w); wg.push(w);
    });
    return { group: g, seatY: 2.32, seatZ: -.15, legs: legs, wings: wg };
  }
  // ─── 組一個人偶 ───
  // opts: { yellow: true 用經典黃色皮膚 }
  B.figure = function (look, opts) {
    opts = opts || {};
    if (opts.yellow === undefined) opts.yellow = O.yellowSkin !== false;
    var L = Object.assign({}, look); L._skin = opts.yellow && !L.fur && !L.scales ? YELLOW : (L.skin || '#e0bc98');
    var root = new T.Group(), body = new T.Group(); root.add(body);
    var main = L.main || '#5a6a7a', sub = L.sub || O.shade(main, .2), pants = L.pants || O.shade(main, -.3), boots = L.boots || '#4a3628';
    var skin = mat(L._skin), mounted = L.mount === 'horse' || L.mount === 'griffin', mount = null;
    if (mounted) { mount = (L.mount === 'horse' ? horse : griffin)(L); root.add(mount.group); body.position.set(0, mount.seatY - 1.15, mount.seatZ); }
    // 腿
    var hips = box(1.5, .3, .78, mat(pants), 0, 1.3, 0); body.add(hips);
    var legs = [];
    [-1, 1].forEach(function (s) {
      var lg = new T.Group(); lg.position.set(s * .38, 1.15, 0);
      lg.add(box(.74, 1.0, .78, mat(pants), 0, -.5, 0)); lg.add(box(.74, .3, .92, mat(boots), 0, -1.0, .07));
      body.add(lg); legs.push(lg);
      if (mounted) { lg.rotation.x = -1.45; lg.position.x = s * .5; }
    });
    // 長袍／裙：斜坡積木
    if (L.armor === 'robe' || L.armor === 'dress') {
      var sk = mesh(new T.CylinderGeometry(.75, L.armor === 'robe' ? 1.0 : .95, L.armor === 'robe' ? 1.3 : 1.0, 4, 1), mat(main), 0, L.armor === 'robe' ? .78 : .95, 0); sk.rotation.y = Math.PI / 4; sk.scale.z = .72; body.add(sk);
      body.add(box(.2, L.armor === 'robe' ? 1.2 : .9, .02, mat(sub), 0, L.armor === 'robe' ? .8 : .95, .72 * .95));
      if (!mounted) legs.forEach(function (lg) { lg.visible = false; });
    }
    // 身體
    TORSO = TORSO || torsoGeo();
    var torsoCol = L.armor === 'plate' ? (L.metal || '#8a8e96') : L.armor === 'bare' ? L._skin : main;
    var torso = mesh(TORSO, L.armor === 'plate' ? metal(torsoCol) : mat(torsoCol), 0, 2.1, 0); body.add(torso);
    // 身體的印刷／裝飾
    if (L.armor === 'plate') { body.add(box(1.0, .7, .05, mat(main), 0, 2.05, .33)); body.add(box(.12, .5, .06, metal(O.shade(L.metal || '#8a8e96', .2)), 0, 2.05, .37)); [-1, 1].forEach(function (s) { var pa = sph(.32, metal(O.shade(L.metal || '#8a8e96', .1)), s * .66, 2.6, 0); pa.scale.y = .6; body.add(pa); }); }
    else if (L.armor === 'bare') { body.add(box(1.3, .25, .66, mat(main), 0, 2.6, 0)); body.add(box(.03, .5, .02, mat(O.shade(L._skin, -.2)), 0, 2.05, .33)); }
    else { body.add(box(1.25, .22, .66, mat(sub), 0, 2.62, 0)); body.add(box(.16, .9, .02, mat(O.shade(main, .12)), 0, 2.05, .33)); if (L.armor === 'leather') [-1, 1].forEach(function (s) { body.add(box(.4, .2, .7, mat(O.shade(main, -.1)), s * .55, 2.68, 0)); }); }
    body.add(box(1.5, .12, .8, mat(L.belt || '#5a4030'), 0, 1.5, 0)); body.add(box(.16, .1, .04, metal(L.buckle || '#b8a060'), 0, 1.5, .41));
    if (L.amulet) { var ch = mesh(new T.TorusGeometry(.3, .025, 4, 16, Math.PI), metal('#c8a848'), 0, 2.55, .36); ch.rotation.z = Math.PI; body.add(ch); body.add(mesh(new T.OctahedronGeometry(.1), mat(L.amulet, { emissive: new T.Color(L.amulet), emissiveIntensity: .6 }), 0, 2.22, .42)); }
    if (L.aura) { var au = mesh(new T.TorusGeometry(.95, .05, 6, 32), new T.MeshBasicMaterial({ color: L.aura, transparent: true, opacity: .7 }), 0, .05, 0); au.rotation.x = Math.PI / 2; root.add(au); }
    if (L.scarf) { body.add(box(1.0, .2, .72, mat(L.scarf), 0, 2.78, 0)); var sc = box(.25, .7, .05, mat(L.scarf), .25, 2.4, .38); sc.rotation.z = .2; body.add(sc); }
    if (L.cape) { var cp = box(1.4, 1.9, .05, mat(L.cape, { side: T.DoubleSide }), 0, 1.85, -.45); cp.rotation.x = .12; body.add(cp); }
    if (L.wing && !mounted) var bw = wings(body, L);
    if (L.tail) { var tc = mat(L.fur || L.hair); var tl = L.tail === 'wolf' ? cyl(.2, .1, 1.0, tc, 0, 1.1, -.75) : cyl(.06, .05, 1.2, tc, 0, 1.3, -.8); tl.rotation.x = L.tail === 'wolf' ? -1.0 : -.5; body.add(tl); }
    // 手臂（肩膀轉軸）
    var sleeve = L.sleeve || (L.armor === 'plate' ? (L.metal || '#8a8e96') : L.armor === 'bare' ? L._skin : O.shade(main, -.08)), hand = mat(L.glove || L._skin);
    var arms = [];
    [-1, 1].forEach(function (s) {
      var a = new T.Group(); a.position.set(s * .72, 2.6, 0);
      var up = box(.36, .9, .4, L.armor === 'plate' ? metal(sleeve) : mat(sleeve), s * .08, -.4, .05); up.rotation.z = s * .12; a.add(up);
      var hd = mesh(new T.TorusGeometry(.13, .07, 8, 14, Math.PI * 1.6), hand, s * .14, -.98, .18); hd.rotation.set(Math.PI / 2, 0, Math.PI * .7); a.add(hd);
      a.add(cyl(.09, .09, .1, hand, s * .14, -.88, .12, 10));
      body.add(a); arms.push(a);
    });
    arms.forEach(function (a) { a.rotation.x = -.25; });
    // 武器在右手（人偶的右手是 -X 那側）
    var wpn = weaponGroup(L); wpn.position.set(-.86, -.98, .2); arms[0].add(wpn);
    if (L.weapon === 'lance' || L.weapon === 'spear' || L.weapon === 'staff' || L.weapon === 'branch') { wpn.position.set(-.14, -.98, .2); wpn.rotation.x = .25; arms[0].rotation.x = -.6; wpn.position.x = -.14; }
    else if (L.weapon === 'bow') { arms[1].rotation.x = -1.3; wpn.position.set(.14, -.98, .2); arms[1].add(wpn); }
    else if (L.weapon === 'crossbow') { arms[0].rotation.x = -.9; wpn.position.set(-.14, -.98, .1); wpn.rotation.x = -.65; }
    else if (L.weapon === 'tome' || L.weapon === 'stone' || L.weapon === 'claw' || L.weapon === 'wand') { arms[0].rotation.x = -.9; wpn.position.set(-.14, -.98, .2); }
    else { wpn.position.set(-.14, -.98, .2); wpn.rotation.x = Math.PI / 2 - .3; arms[0].rotation.x = -.5; }
    if (L.shield) { var shd = new T.Group(); shd.position.set(.25, -.6, .3); var sb = box(.08, .9, .7, mat(L.shield), 0, 0, 0); shd.add(sb); shd.add(box(.1, .3, .3, metal(L.gold || '#b8963a'), .02, 0, 0)); shd.rotation.y = Math.PI / 2; shd.position.set(.32, -.55, .15); arms[1].add(shd); }
    // 頭
    HEAD = HEAD || headGeo();
    var head = new T.Group(); head.position.set(0, 3.3, 0); body.add(head);
    head.add(cyl(.22, .22, .12, skin, 0, -.48));
    var hm = mesh(HEAD, skin); head.add(hm);
    var face = mesh(new T.CylinderGeometry(.475, .475, .86, 28, 1, true, -Math.PI / 2, Math.PI), new T.MeshStandardMaterial({ map: faceTex(L), transparent: true, roughness: .4 }));
    head.add(face);
    if (L.beard && L.longBeard) head.add(box(.6, .5, .2, mat(L.beard), 0, -.55, .35));
    hairPieces(head, L, L._skin); raceParts(head, L);
    // 縮放：所有部位以腳底為原點
    root.userData = { body: body, legs: legs, arms: arms, head: head, mount: mount, wings: bw || (mount && mount.wings) || [], t: Math.random() * 10, arm0: arms[0].rotation.x, arm1: arms[1].rotation.x, wpn: wpn, wpnR: wpn.rotation.clone(), weapon: L.weapon || '' };
    return root;
  };
  // 動畫：walk = 0（站著）～1（走路）
  B.animate = function (fig, t, walk) {
    var u = fig.userData; if (!u) return;
    var sw = Math.sin(t * 7) * .55 * walk, mounted = !!u.mount;
    if (!mounted) { u.legs[0].rotation.x = sw; u.legs[1].rotation.x = -sw; u.body.position.y = Math.abs(Math.sin(t * 7)) * .06 * walk + Math.sin(t * 2) * .02 * (1 - walk); }
    else { u.mount.legs.forEach(function (lg, i) { lg.rotation.x = Math.sin(t * 7 + (i % 2 ? 0 : Math.PI) + (i > 1 ? Math.PI / 2 : 0)) * .45 * walk; }); u.body.position.y = u.mount.seatY - 1.15 + Math.abs(Math.sin(t * 7)) * .1 * walk; }
    u.arms[1].rotation.x = (u.arm1 != null ? u.arm1 : -.25) + (u.weapon === 'bow' ? 0 : -sw * .7);
    u.wings.forEach(function (w, i) { w.rotation.y = (i ? -1 : 1) * Math.sin(t * (mounted ? 4 : 3)) * (mounted ? .3 : .15); });
    u.head.rotation.y = Math.sin(t * .8) * .12 * (1 - walk);
  };

  // ─── 快照：把人偶渲染成一張圖（大頭貼、圖示、標題圖） ───
  // opts: { w, h, mode: 'head'|'body', yellow, bg, angle }
  var SR = null, SS = null, snapCache = {};
  function snapRig() {
    if (SR) return SR;
    try {
      var c = document.createElement('canvas');
      SR = new T.WebGLRenderer({ canvas: c, antialias: true, alpha: true, preserveDrawingBuffer: true }); SR.debug.checkShaderErrors = false;
      SR.toneMapping = T.ACESFilmicToneMapping; SR.toneMappingExposure = 1.3;
      SS = new T.Scene();
      SS.add(new T.HemisphereLight('#fff4e0', '#5a5440', 1.5));
      var k = new T.DirectionalLight('#fff0d8', 2.2); k.position.set(4, 8, 7); SS.add(k);
      var r = new T.DirectionalLight('#a8b8d8', .7); r.position.set(-6, 3, -4); SS.add(r);
    } catch (e) { SR = false; }
    return SR;
  }
  B.canSnap = function () { return !!snapRig(); };
  // 任意模型（動物、器械）的整身截圖：make() 回傳 Object3D，key 用來快取
  B.snapModel = function (key, make, opts) {
    opts = opts || {}; var w = opts.w || 96, h = opts.h || 96, k = 'model|' + key + '|' + w + 'x' + h + '|' + (opts.angle || 0);
    if (snapCache[k]) return snapCache[k];
    if (!snapRig()) return null;
    var fig = make(); SS.add(fig); fig.rotation.y = opts.angle != null ? opts.angle : .7; fig.updateMatrixWorld(true);
    var cam = new T.PerspectiveCamera(26, w / h, .1, 200), tgt = new T.Vector3(), box = new T.Box3().setFromObject(fig), sz = box.getSize(new T.Vector3()); box.getCenter(tgt);
    var dist = Math.max(sz.y, sz.x * h / w, sz.z * .8) / 2 / Math.tan(13 * Math.PI / 180) * 1.15; cam.position.set(tgt.x + dist * .12, tgt.y + dist * .3, tgt.z + dist); cam.lookAt(tgt);
    SR.setPixelRatio(1); SR.setSize(w, h, false); SR.setClearColor(opts.bg || '#000000', opts.bg ? 1 : 0); SR.render(SS, cam);
    var out = document.createElement('canvas'); out.width = w; out.height = h; out.getContext('2d').drawImage(SR.domElement, 0, 0);
    SS.remove(fig);
    return (snapCache[k] = out);
  };
  B.snap = function (look, opts) {
    opts = opts || {};
    if (opts.yellow === undefined) opts.yellow = O.yellowSkin !== false;
    var w = opts.w || 96, h = opts.h || 96, mode = opts.mode || 'head', key = JSON.stringify([look, w, h, mode, !!opts.yellow, opts.bg || '', opts.angle || 0]);
    if (snapCache[key]) return snapCache[key];
    if (!snapRig()) return null;
    var fig = B.figure(look, { yellow: opts.yellow }); SS.add(fig);
    fig.rotation.y = opts.angle != null ? opts.angle : .45;
    B.animate(fig, 0, 0); fig.userData.head.rotation.y = 0;
    fig.updateMatrixWorld(true);
    var cam = new T.PerspectiveCamera(mode === 'head' ? 24 : 26, w / h, .1, 100), tgt = new T.Vector3(), dist;
    if (mode === 'head') { fig.userData.head.getWorldPosition(tgt); tgt.y -= .15; dist = 4.6; cam.position.set(tgt.x + .6, tgt.y + .7, tgt.z + dist); }
    else {
      var box = new T.Box3().setFromObject(fig), sz = box.getSize(new T.Vector3()); box.getCenter(tgt);
      dist = Math.max(sz.y, sz.x * h / w, sz.z * .8) / 2 / Math.tan(13 * Math.PI / 180) * 1.12; cam.position.set(tgt.x + dist * .12, tgt.y + dist * .22, tgt.z + dist);
    }
    cam.lookAt(tgt);
    SR.setPixelRatio(1); SR.setSize(w, h, false);
    SR.setClearColor(opts.bg || '#000000', opts.bg ? 1 : 0);
    SR.render(SS, cam);
    var out = document.createElement('canvas'); out.width = w; out.height = h; out.getContext('2d').drawImage(SR.domElement, 0, 0);
    SS.remove(fig);
    return (snapCache[key] = out);
  };
  // ─── 物品的 3D 圖示：武器、盔甲、頭盔、盾、手套、靴子、腰帶、項鍊、戒指、藥水、金幣、符石 ───
  // spec：{ type, weapon, steel, wood, gold, gem, metal, main, sub, tier, glow, liquid, runeBlade }
  function itemModel(sp) {
    var g = new T.Group(), mt = metal(sp.metal || '#9aa0ac'), gd = metal(sp.gold || '#b8963a'), gem = mat(sp.gem || '#7aa0b0', { emissive: new T.Color(sp.gem || '#7aa0b0'), emissiveIntensity: .45 }), t = sp.tier || 0;
    var soft = mat(sp.main || '#8a5a30'), dark = mat(sp.sub || O.shade(sp.main || '#8a5a30', -.3));
    switch (sp.type) {
      case 'weapon': { var w = weaponGroup(sp); var bx = new T.Box3().setFromObject(w), c = bx.getCenter(new T.Vector3()); w.position.sub(c); var hold = new T.Group(); hold.add(w); hold.rotation.z = sp.weapon === 'bow' || sp.weapon === 'crossbow' || sp.weapon === 'tome' ? .3 : -.78; if (sp.weapon === 'crossbow') hold.rotation.y = 1.0; g.add(hold); break; }
      case 'armor': {
        var plate = sp.plate, tm = plate ? mt : soft;
        g.add(box(1.25, 1.15, .62, tm, 0, 0, 0)); g.add(box(1.3, .14, .66, mat(sp.sub || '#5a4030'), 0, -.5, 0)); g.add(box(.18, .12, .05, gd, 0, -.5, .34));
        [-1, 1].forEach(function (s2) { var sh = box(.55, .3, .7, plate ? metal(O.shade(sp.metal || '#9aa0ac', .12)) : dark, s2 * .72, .5, 0); sh.rotation.z = -s2 * .3; g.add(sh); });
        if (plate) { g.add(box(.9, .6, .05, metal(O.shade(sp.metal || '#9aa0ac', .18)), 0, .12, .33)); for (var r = 0; r < 3; r++) g.add(box(1.0, .05, .04, metal(O.shade(sp.metal || '#9aa0ac', -.25)), 0, -.35 + r * .1, .33)); if (t >= 2) g.add(box(.3, .3, .06, gd, 0, .18, .37)); }
        else { g.add(box(.12, 1.1, .05, dark, -.3, 0, .33)); g.add(box(.12, 1.1, .05, dark, .3, 0, .33)); }
        if (sp.cape) { var cp = box(1.3, 1.5, .05, mat(sp.cape, { side: T.DoubleSide }), 0, -.15, -.38); cp.rotation.x = .12; g.add(cp); }
        break;
      }
      case 'helm': {
        var shell = mesh(new T.SphereGeometry(.55, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), mt, 0, 0, 0); g.add(shell); g.add(cyl(.6, .6, .1, t >= 2 ? gd : mt, 0, 0, 0, 20));
        if (t === 0) { g.add(box(.9, .3, .1, soft, 0, -.15, -.45)); }
        if (t >= 1 && t <= 2) { var pl = box(.12, .55, .7, mat('#a8362a'), 0, .7, -.05); pl.rotation.x = -.3; g.add(pl); g.add(box(1.0, .06, .3, mt, 0, -.02, .5)); }
        if (t === 2) [-1, 1].forEach(function (s2) { var wg = box(.06, .55, .35, gd, s2 * .58, .3, 0); wg.rotation.z = -s2 * .5; g.add(wg); });
        if (t >= 3) { for (var c2 = 0; c2 < 6; c2++) { var a2 = c2 / 6 * 6.283; g.add(cone(.07, .25, gd, Math.sin(a2) * .5, .62, Math.cos(a2) * .5, 6)); } g.add(sph(.1, gem, 0, .45, .5)); [-1, 1].forEach(function (s2) { var fe = box(.05, .9, .1, mat('#d0b47c'), s2 * .25, .9, -.35); fe.rotation.x = -.5; fe.rotation.z = -s2 * .25; g.add(fe); }); }
        break;
      }
      case 'offhand': {
        var face = mat(sp.main || '#8a5a30'), rim = t === 0 ? mat('#5a3a1c') : metal(sp.sub || '#545a66');
        if (t === 0) { var rd = cyl(.75, .75, .12, face, 0, 0, 0, 24); rd.rotation.x = Math.PI / 2; g.add(rd); var rr = mesh(new T.TorusGeometry(.75, .06, 6, 24), rim, 0, 0, .02); g.add(rr); g.add(sph(.16, metal('#8a8a8a'), 0, 0, .1)); }
        else { var sh2 = new T.Shape(); var Wd = t === 2 ? .7 : .6, Hd = t === 2 ? 1.1 : .9; sh2.moveTo(-Wd, Hd * .6); sh2.lineTo(Wd, Hd * .6); sh2.lineTo(Wd, -Hd * .1); sh2.quadraticCurveTo(Wd * .6, -Hd * .8, 0, -Hd); sh2.quadraticCurveTo(-Wd * .6, -Hd * .8, -Wd, -Hd * .1); sh2.lineTo(-Wd, Hd * .6);
          var ex = mesh(new T.ExtrudeGeometry(sh2, { depth: .1, bevelEnabled: true, bevelSize: .05, bevelThickness: .04, bevelSegments: 1 }), face, 0, 0, -.05); g.add(ex);
          g.add(box(.12, Hd * 1.4, .06, rim, 0, -.1, .12)); g.add(box(Wd * 1.6, .12, .06, rim, 0, .2, .12));
          if (t >= 3) { g.add(sph(.22, gd, 0, .15, .16)); [-1, 1].forEach(function (s2) { g.add(sph(.07, gem, s2 * .12, .25, .3)); }); } else g.add(sph(.13, gd, 0, .2, .16)); }
        break;
      }
      case 'gloves': [-1, 1].forEach(function (s2) { var gg = new T.Group(); gg.position.x = s2 * .45; gg.rotation.z = s2 * .15; gg.add(box(.42, .5, .3, sp.plate ? mt : soft, 0, 0, 0)); gg.add(box(.48, .2, .36, sp.plate ? metal(O.shade(sp.metal || '#9aa0ac', -.2)) : dark, 0, -.32, 0)); for (var f = 0; f < 4; f++) gg.add(box(.08, .25, .1, sp.plate ? mt : soft, -.15 + f * .1, .35, .05)); gg.add(box(.1, .2, .1, sp.plate ? mt : soft, s2 * -.25, .1, .05)); g.add(gg); }); break;
      case 'boots': [-1, 1].forEach(function (s2) { var bg = new T.Group(); bg.position.x = s2 * .38; bg.add(box(.34, .7, .36, sp.plate ? mt : soft, 0, .2, 0)); bg.add(box(.36, .2, .62, sp.plate ? mt : dark, 0, -.2, .13)); bg.add(box(.4, .1, .4, sp.plate ? metal(O.shade(sp.metal || '#9aa0ac', -.25)) : dark, 0, .5, 0)); g.add(bg); }); break;
      case 'belt': { var bt = mesh(new T.TorusGeometry(.6, .1, 6, 28), soft, 0, 0, 0); bt.rotation.x = 1.25; g.add(bt); g.add(box(.3, .26, .1, gd, 0, -.2, .55)); g.add(box(.18, .26, .2, dark, -.45, -.15, .35)); g.add(box(.18, .26, .2, dark, .45, -.15, .35)); break; }
      case 'amulet': { for (var k = 0; k < 14; k++) { var a3 = Math.PI * .15 + k / 13 * Math.PI * .7; var ln = mesh(new T.TorusGeometry(.06, .02, 5, 8), gd, Math.cos(a3) * .55 - 0, Math.sin(a3) * .55 - .1, 0); ln.rotation.y = k % 2 ? 1.57 : 0; g.add(ln); } g.add(mesh(new T.OctahedronGeometry(.22), gem, 0, -.45, .05)); g.add(mesh(new T.TorusGeometry(.24, .04, 6, 16), gd, 0, -.45, 0)); break; }
      case 'ring': { var rg = mesh(new T.TorusGeometry(.38, .09, 8, 24), gd, 0, 0, 0); rg.rotation.x = 1.1; g.add(rg); g.add(mesh(new T.OctahedronGeometry(.17), gem, 0, .38, .1)); break; }
      case 'potion': { var liq = mat(sp.liquid || '#c02828', { emissive: new T.Color(sp.liquid || '#c02828'), emissiveIntensity: .25 }); g.add(sph(.42, liq, 0, -.1, 0)); g.add(mesh(new T.SphereGeometry(.47, 16, 12), mat('#e8f0f4', { transparent: true, opacity: .3, roughness: .1 }), 0, -.1, 0)); g.add(cyl(.12, .14, .35, mat('#e8f0f4', { transparent: true, opacity: .45 }), 0, .45, 0, 12)); g.add(cyl(.13, .11, .16, mat('#8a6a44'), 0, .66, 0, 10)); break; }
      case 'gold': for (var q = 0; q < 6; q++) g.add(cyl(.32, .32, .08, metal('#d8b040'), (q % 3 - 1) * .3 + (q > 2 ? .15 : 0), -.2 + (q > 2 ? .09 : 0) + (q === 5 ? .09 : 0), (q > 2 ? -.15 : .1), 20)); break;
      case 'rune': { g.add(box(.8, 1.0, .18, mat('#5e5646'), 0, 0, 0)); g.add(box(.84, .1, .2, mat('#8a8070'), 0, .5, 0)); var gl = mat('#e08a30', { emissive: new T.Color('#e08a30'), emissiveIntensity: .8 }); var sd = (sp.seed || 1) * 2654435761 >>> 0; for (var y = 0; y < 5; y++) for (var x = 0; x < 2; x++) { sd = (sd * 1103515245 + 12345) >>> 0; if ((sd >>> 16) & 1) { g.add(box(.1, .12, .04, gl, -.08 - x * .13, .3 - y * .15, .1)); g.add(box(.1, .12, .04, gl, .08 + x * .13, .3 - y * .15, .1)); } } break; }
    }
    return g;
  }
  B.itemModel = itemModel;
  B.snapItem = function (sp, size) {
    size = size || 64; var key = 'item' + JSON.stringify(sp) + size;
    if (snapCache[key]) return snapCache[key];
    if (!snapRig()) return null;
    var g = itemModel(sp), hold = new T.Group(); hold.add(g); hold.rotation.set(.35, -.5, 0); if (sp.type === 'weapon') hold.rotation.set(.15, -.35, 0);
    SS.add(hold); hold.updateMatrixWorld(true);
    var bx = new T.Box3().setFromObject(hold), sz = bx.getSize(new T.Vector3()), c = bx.getCenter(new T.Vector3());
    var cam = new T.PerspectiveCamera(24, 1, .1, 100), d = Math.max(sz.x, sz.y) / 2 / Math.tan(12 * Math.PI / 180) * 1.08 + sz.z / 2;
    cam.position.set(c.x, c.y, c.z + d); cam.lookAt(c);
    SR.setPixelRatio(1); SR.setSize(size, size, false); SR.setClearColor('#000000', 0); SR.render(SS, cam);
    var out = document.createElement('canvas'); out.width = out.height = size; out.getContext('2d').drawImage(SR.domElement, 0, 0);
    SS.remove(hold);
    return (snapCache[key] = out);
  };
  // ─── 效能：把每個關節群組裡不動的零件依材質合併（一個人偶從六十幾個 draw call 降到二十幾個） ───
  function mergeGeos(list) {
    var pos = [], nor = [], uv = [];
    list.forEach(function (it) {
      var g = it.g.index ? it.g.toNonIndexed() : it.g.clone(); g.applyMatrix4(it.m);
      var P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
      for (var i = 0; i < P.count; i++) { pos.push(P.getX(i), P.getY(i), P.getZ(i)); nor.push(N ? N.getX(i) : 0, N ? N.getY(i) : 1, N ? N.getZ(i) : 0); uv.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0); }
    });
    var out = new T.BufferGeometry();
    out.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); out.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    out.computeBoundingSphere(); return out;
  }
  B.compact = function (root) {
    function walk(grp) {
      var byMat = {}, keep = [];
      grp.children.slice().forEach(function (c) {
        if (c.isMesh && !c.children.length && !c.userData.keep) { c.updateMatrix(); var k = c.material.uuid; (byMat[k] = byMat[k] || { m: c.material, list: [] }).list.push({ g: c.geometry, m: c.matrix.clone() }); grp.remove(c); }
        else keep.push(c);
      });
      Object.keys(byMat).forEach(function (k) { var b = byMat[k]; var me = new T.Mesh(mergeGeos(b.list), b.m); me.castShadow = true; me.receiveShadow = true; grp.add(me); });
      keep.forEach(function (c) { if (c.children && c.children.length) walk(c); });
    }
    var u = root.userData;
    [u.wpn, u.head].forEach(function (o) { if (o) o.userData.keepGroup = 1; });
    walk(root);
    return root;
  };
  // 同一個外觀的人偶只組一次，之後用 clone（共用幾何與材質），再把 userData 的關節對回新的物件
  var figCache = {};
  function pathOf(root, obj) { var p = []; while (obj && obj !== root) { p.unshift(obj.parent.children.indexOf(obj)); obj = obj.parent; } return p; }
  function byPath(root, p) { var o = root; for (var i = 0; i < p.length; i++) o = o.children[p[i]]; return o; }
  B.cachedFigure = function (look, opts) {
    var key = JSON.stringify([look, opts || {}]), c = figCache[key];
    if (!c) {
      var f = B.compact(B.figure(look, opts)), u = f.userData, P = {};
      ['body', 'head', 'wpn'].forEach(function (k) { if (u[k]) P[k] = pathOf(f, u[k]); });
      P.legs = u.legs.map(function (l) { return pathOf(f, l); }); P.arms = u.arms.map(function (l) { return pathOf(f, l); });
      P.wings = (u.wings || []).map(function (l) { return pathOf(f, l); });
      if (u.mount) { P.mgroup = pathOf(f, u.mount.group); P.mlegs = u.mount.legs.map(function (l) { return pathOf(f, l); }); }
      c = figCache[key] = { f: f, P: P };
    }
    var u0 = c.f.userData; c.f.userData = {};            // three.js 的 clone 會把 userData 整個 JSON 化（裡面是關節物件 → 連貼圖都轉成圖片），先拿掉，關節下面再對回去
    var n; try { n = c.f.clone(true); } finally { c.f.userData = u0; }
    var P2 = c.P;
    n.userData = { body: byPath(n, P2.body), head: byPath(n, P2.head), wpn: P2.wpn ? byPath(n, P2.wpn) : null, legs: P2.legs.map(function (p) { return byPath(n, p); }), arms: P2.arms.map(function (p) { return byPath(n, p); }),
      wings: P2.wings.map(function (p) { return byPath(n, p); }), mount: u0.mount ? { group: byPath(n, P2.mgroup), legs: P2.mlegs.map(function (p) { return byPath(n, p); }), seatY: u0.mount.seatY, seatZ: u0.mount.seatZ } : null,
      t: Math.random() * 10, arm0: u0.arm0, arm1: u0.arm1, wpnR: u0.wpnR.clone(), weapon: u0.weapon };
    return n;
  };
  B.YELLOW = YELLOW;
})();
