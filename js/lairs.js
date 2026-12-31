/*
 * 山寨與山洞：城池地圖上隨機出現的高難度據點
 *   - 山寨：木柵圍起來的營寨，寨門朝著城池；寨裡是一群菁英山賊和山寨頭目（金色菁英），
 *     剿平之後寨裡的寶箱才打得開，另有賞金與寶物
 *   - 山洞：一座岩山，山腳有洞口；走進去是岩壁圍住的洞窟，裡面是兇猛的野獸和洞窟之主
 *   - 敵人等級比城池高（山寨 +8、山洞 +12），而且大多是菁英；國力加成照樣套用
 */
(function (S) {
  'use strict';
  var G = S.G, C = S.Conq, R = S.Relief, O = S.Off;
  if (!C || !R || !R.M) return;
  var M = R.M, Lr = S.Lairs = {};
  Lr.P = { camp: 0.7, cave: 0.55 };                       // 每張城池地圖出現的機率（測試可調）
  Lr.LV = { camp: 8, cave: 12 };
  // 山寨大小：大寨面積約小寨 16 倍（邊長 51 對 13），中寨約 4 倍；越大敵人越多、越強，賞賜越多
  Lr.SIZES = {
    small: { R: 6, lv: 8, n: 9, lt: 0, champ: 0.6, hp: 2.5, gold: 1, items: 2, gates: 1, label: '小寨' },
    mid:   { R: 12, lv: 13, n: 20, lt: 2, champ: 0.75, hp: 4, gold: 2.5, items: 4, gates: 2, label: '中寨' },
    big:   { R: 25, lv: 18, n: 40, lt: 4, champ: 0.85, hp: 6, gold: 6, items: 7, gates: 4, label: '大寨' }
  };
  Lr.W = { small: 0.5, mid: 0.32, big: 0.18 };
  Lr.force = null;                                          // 測試用：'small' / 'mid' / 'big'
  var CAMP_NAMES = ['黑風寨', '臥牛寨', '青龍寨', '虎頭寨', '飛雲寨', '斷崖寨', '赤松寨', '野狼寨', '鐵壁寨', '白石寨'];
  var CAVE_NAMES = ['幽冥洞', '黑熊洞', '白骨洞', '盤蛇洞', '寒鐵洞', '水簾洞', '蝙蝠洞', '猛虎洞', '烈焰洞', '迷魂洞'];
  var CHIEFS = ['張橫', '周倉', '裴元紹', '郭石', '管亥', '杜遠', '鄧茂', '李大目', '于毒', '白繞', '眭固', '孫輕', '王當', '張牛角'];
  function RNG(seed) { var s = seed >>> 0 || 1; return function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return (s >>> 0) / 4294967296; }; }
  function pick(r, a) { return a[Math.floor(r() * a.length)]; }

  // ---- 找一塊空地：離城、城門、邊緣、其他據點都夠遠，而且大致平坦、沒有水 ----
  function site(L, r, R0, avoid, terra) {
    var W = L.w, H = L.h, cx = W / 2, cy = H / 2, Z = L.z, MT = L.mat;
    for (var t = 0; t < 300; t++) {
      var x = Math.floor(R0 + 4 + r() * (W - 2 * R0 - 8)), y = Math.floor(R0 + 4 + r() * (H - 2 * R0 - 8));
      if (Math.max(Math.abs(x - cx), Math.abs(y - cy)) < (terra ? 13 : 15) + R0) continue;
      if (Object.keys(L.gates || {}).some(function (k) { var g = L.gates[k]; return Math.max(Math.abs(g.x - x), Math.abs(g.y - y)) < (terra ? 3 : 10) + R0; })) continue;
      if (L.objs.some(function (o) { return o.kind === 'road' && Math.max(Math.abs(o.x - x), Math.abs(o.y - y)) < (terra ? 4 : 8) + R0; })) continue;
      if (avoid.some(function (a) { return Math.hypot(a.x - x, a.y - y) < a.r + R0 + 8; })) continue;
      var ok = true, zs = [];
      if (terra) {                                         // 大中寨：會整地，只要大部分走得到就好
        var bad = 0, tot = 0;
        for (var ty = -R0; ty <= R0; ty += 2) for (var tx = -R0; tx <= R0; tx += 2) { var ti = (y + ty) * W + x + tx; tot++; if (L.base[ti] < 0 || L.tiles[ti] === 1) bad++; zs.push(Z[ti]); }
        if (bad > tot * 0.35) continue;
        zs.sort(function (a, b) { return a - b; });
        return { x: x, y: y, z: Math.max(1, Math.min(6, zs[zs.length >> 1])) };
      }
      for (var dy = -R0 - 1; dy <= R0 + 1 && ok; dy++) for (var dx = -R0 - 1; dx <= R0 + 1; dx++) {
        var i = (y + dy) * W + x + dx, m = MT[i];
        if (m === M.water || m === M.lava || m === M.falls || m === M.spring || (L.tiles[i] !== 0 && L.tiles[i] !== 3) || (L.base && L.base[i] < 0)) { ok = false; break; }
        zs.push(Z[i]);
      }
      if (!ok) continue;
      zs.sort(function (a, b) { return a - b; });
      if (zs[zs.length - 1] - zs[0] > 4) continue;
      return { x: x, y: y, z: Math.max(1, zs[zs.length >> 1]) };
    }
    return null;
  }
  function clearProps(L, x0, y0, x1, y1) { L.props = L.props.filter(function (p) { return p.lm || p.x < x0 || p.x > x1 || p.y < y0 || p.y > y1; }); }
  // 據點會不會擋住城門到城中心的路：擋住就放棄
  function stillOk(L) {
    var o = L.baseO, d = L.dist(o.x, o.y), c = Math.floor(L.h / 2 + 2) * L.w + Math.floor(L.w / 2);
    if (L.base[c] >= 0 && d[c] < 0) return false;
    return Object.keys(L.gates || {}).every(function (k) { var g = L.gates[k], i = g.y * L.w + g.x; return d[i] >= 0 || L.base[i] < 0; });
  }
  function snapshot(L, x0, y0, x1, y1) {
    var s = []; for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) { var i = y * L.w + x; s.push([i, L.z[i], L.mat[i], L.tiles[i]]); }
    return { s: s, props: L.props.slice(), objs: L.objs.slice() };
  }
  function restore(L, snap) { snap.s.forEach(function (a) { L.z[a[0]] = a[1]; L.mat[a[0]] = a[2]; L.tiles[a[0]] = a[3]; }); L.props = snap.props; L.objs = snap.objs; }

  // ---- 山寨：小寨一個寨門；中寨兩個；大寨四面都有寨門，裡面有木屋、箭樓、聚義廳 ----
  function buildCamp(L, r, p, size) {
    var Z = Lr.SIZES[size], W = L.w, cx = W / 2, cy = L.h / 2, RR = Z.R, BL = size === 'small' ? 1 : 4;
    var x0 = p.x - RR, y0 = p.y - RR, x1 = p.x + RR, y1 = p.y + RR;
    var snap = snapshot(L, x0 - BL, y0 - BL, x1 + BL, y1 + BL);
    clearProps(L, x0 - BL, y0 - BL, x1 + BL, y1 + BL);
    var ddx = cx - p.x, ddy = cy - p.y, side = Math.abs(ddx) > Math.abs(ddy) ? (ddx > 0 ? 'e' : 'w') : (ddy > 0 ? 's' : 'n');
    var OPP = { e: 'w', w: 'e', n: 's', s: 'n' }, sides = Z.gates === 4 ? ['e', 'w', 'n', 's'] : Z.gates === 2 ? [side, OPP[side]] : [side];
    var GW = size === 'big' ? 2 : 1;                        // 寨門半寬
    function isGate(x, y) {
      return sides.some(function (sd) { return (sd === 'e' && x === x1 || sd === 'w' && x === x0) && Math.abs(y - p.y) <= GW || (sd === 's' && y === y1 || sd === 'n' && y === y0) && Math.abs(x - p.x) <= GW; });
    }
    for (var y = y0 - BL; y <= y1 + BL; y++) for (var x = x0 - BL; x <= x1 + BL; x++) {
      if (x < 1 || y < 1 || x >= W - 1 || y >= L.h - 1) continue;
      var i = y * W + x, dd = Math.max(Math.abs(x - p.x), Math.abs(y - p.y)), wm = L.mat[i];
      if (dd <= RR) { L.z[i] = p.z; L.mat[i] = dd === RR || (Math.abs(x - p.x) <= GW || Math.abs(y - p.y) <= GW) && size !== 'small' ? M.board : M.dirt; L.tiles[i] = 0; }
      else {
        var t = (dd - RR) / (BL + 1); L.z[i] = Math.round(p.z + (L.z[i] - p.z) * t);
        if (BL > 1 && (wm === M.water || wm === M.lava || wm === M.falls || wm === M.spring)) L.mat[i] = M.dirt;
        if (L.tiles[i] === 3 || BL > 1 && L.tiles[i] === 1) L.tiles[i] = 0;
      }
      if (dd !== RR || isGate(x, y)) continue;
      L.z[i] = p.z + 3; L.mat[i] = M.board; L.tiles[i] = 2;            // 木柵
    }
    function block(bx, by, w, h, hz, mat) { for (var yy = by; yy < by + h; yy++) for (var xx = bx; xx < bx + w; xx++) { var j = yy * W + xx; L.z[j] = p.z + hz; L.mat[j] = mat; L.tiles[j] = 2; } }
    var hall = null;
    if (size !== 'small') {
      // 四角箭樓
      [[x0, y0], [x1 - 1, y0], [x0, y1 - 1], [x1 - 1, y1 - 1]].forEach(function (c) { block(c[0], c[1], 2, 2, 7, M.board); });
      // 木屋：沿著寨內格子排，留出十字大路
      var step = 6, hut = 0;
      for (var hy = y0 + 3; hy + 3 <= y1 - 2; hy += step) for (var hx = x0 + 3; hx + 3 <= x1 - 2; hx += step) {
        if (Math.abs(hx + 1 - p.x) <= GW + 2 || Math.abs(hy + 1 - p.y) <= GW + 2) continue;
        if (r() < (size === 'big' ? 0.55 : 0.45)) { block(hx, hy, 3, 3, 3 + (hut++ % 2), hut % 3 ? M.board : M.brick); }
      }
      if (size === 'big') {                                // 聚義廳：寨中心偏後
        var hx0 = p.x - 3, hy0 = p.y - 9; block(hx0, hy0, 7, 4, 6, M.brick);
        for (var k = 0; k < 7; k++) { var ri = (hy0 - 1) * W + hx0 + k; L.z[ri] = p.z + 7; L.mat[ri] = M.board; L.tiles[ri] = 2; }
        hall = { x: p.x, y: hy0 + 5 };
        L.objs.push({ kind: 'mark', name: '聚義廳', x: p.x + 0.5, y: hy0 - 1.5 });
      }
    }
    if (!stillOk(L)) { restore(L, snap); return null; }
    var name = pick(r, CAMP_NAMES), lair = { kind: 'camp', size: size, name: name, x: p.x, y: p.y, r: RR, lv: Z.lv, hall: hall };
    L.objs.push({ kind: 'mark', name: '⚑ ' + name + '（' + Z.label + '）', x: p.x + 0.5, y: p.y - RR - 1.2 });
    // 寶箱：放在寨門對面那一側（大寨放在聚義廳前）
    var back = OPP[side], bx = p.x, by = p.y, d2 = RR - 2;
    if (back === 'e') bx = p.x + d2; else if (back === 'w') bx = p.x - d2; else if (back === 's') by = p.y + d2; else by = p.y - d2;
    if (hall) { bx = hall.x; by = hall.y; }
    var nC = size === 'big' ? 3 : size === 'mid' ? 2 : 1;
    lair.chests = [];
    for (var c = 0; c < nC; c++) {
      var ox = (c - (nC - 1) / 2) * 2, cxp = back === 'e' || back === 'w' ? bx : bx + ox, cyp = back === 'e' || back === 'w' ? by + ox : by;
      if (hall) { cxp = bx + ox; cyp = by; }
      if (L.tiles[Math.floor(cyp) * W + Math.floor(cxp)] !== 0) continue;
      var ch = { kind: 'chest', x: cxp + 0.5, y: cyp + 0.5, rare: true, big: 1, lair: lair }; lair.chests.push(ch); L.objs.push(ch);
    }
    lair.chest = lair.chests[0];
    return lair;
  }
  // ---- 山洞：一座岩山（外圈岩壁），裡面挖空成洞窟；洞口在朝城池那一面的山腳 ----
  function buildCave(L, r, p) {
    var W = L.w, cx = W / 2, cy = L.h / 2, RX = 8, RY = 6, x0 = p.x - RX - 2, y0 = p.y - RY - 2, x1 = p.x + RX + 2, y1 = p.y + RY + 2;
    var snap = snapshot(L, x0, y0, x1, y1);
    clearProps(L, x0, y0, x1, y1);
    for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) {
      var i = y * W + x, ex = Math.abs(x - p.x) / RX, ey = Math.abs(y - p.y) / RY, e = Math.max(ex, ey);
      if (e <= 1 - 1.5 / RY) { L.z[i] = Math.max(0, p.z - 1); L.mat[i] = (x + y) % 5 ? M.rock : M.granite; L.tiles[i] = 0; }      // 洞窟地面
      else if (e <= 1) { L.z[i] = p.z + 7 + ((x * 7 + y * 3) % 3); L.mat[i] = M.rock; L.tiles[i] = 2; }                              // 岩壁
      else { L.z[i] = Math.max(p.z, Math.min(p.z + 2, L.z[i])); if (L.tiles[i] === 3) L.tiles[i] = 0; L.mat[i] = L.mat[i] === M.water ? M.rock : L.mat[i]; }
    }
    // 洞口：朝城池那一面
    var ddx = cx - p.x, ddy = cy - p.y, hz = Math.abs(ddx) / RX > Math.abs(ddy) / RY;
    var ox = hz ? p.x + Math.sign(ddx) * (RX + 1) : p.x, oy = hz ? p.y : p.y + Math.sign(ddy) * (RY + 1);
    var ix = hz ? p.x + Math.sign(ddx) * (RX - 3) : p.x, iy = hz ? p.y : p.y + Math.sign(ddy) * (RY - 3);
    if (L.solid(ox + 0.5, oy + 0.5) || L.tiles[oy * W + ox] !== 0) { L.tiles[oy * W + ox] = 0; L.z[oy * W + ox] = p.z; }
    if (!stillOk(L)) { restore(L, snap); return null; }
    var name = pick(r, CAVE_NAMES), lair = { kind: 'cave', name: name, x: p.x, y: p.y, r: Math.max(RX, RY), lv: Lr.LV.cave };
    var outP = { x: ox + 0.5, y: oy + 0.5 }, inP = { x: ix + 0.5, y: iy + 0.5 };
    L.objs.push({ kind: 'cavein', name: '進入' + name, x: outP.x, y: outP.y, to: inP, lair: lair });
    L.objs.push({ kind: 'caveout', name: '離開' + name, x: inP.x, y: inP.y, to: { x: outP.x + Math.sign(outP.x - inP.x) * 1.2 * (hz ? 1 : 0), y: outP.y + Math.sign(outP.y - inP.y) * 1.2 * (hz ? 0 : 1) }, lair: lair });
    L.objs.push({ kind: 'mark', name: '⛰ ' + name, x: p.x + 0.5, y: p.y - RY - 2.2 });
    var bx = p.x - Math.sign(ddx || 1) * (hz ? RX - 3 : 0), by = p.y - Math.sign(ddy || 1) * (hz ? 0 : RY - 3);
    lair.chest = { kind: 'chest', x: bx + 0.5, y: by + 0.5, rare: true, big: 1, lair: lair };
    L.objs.push(lair.chest); lair.chests = [lair.chest];
    lair.inP = inP;
    return lair;
  }

  // ---- 敵人 ----
  var BANDIT = ['spear', 'halb', 'bow', 'xbow', 'shield', 'cav'];
  function soldier(k) { return S.MONSTERS['s_neutral_' + k] ? 's_neutral_' + k : 's_neutral_spear'; }
  function beast(r) { var A = (O && O.ANIMALS) || []; return A.length ? A[Math.floor(r() * Math.min(A.length, 8))] : soldier('spear'); }
  function freeIn(L, lair, r) {
    for (var t = 0; t < 60; t++) {
      var x = lair.x + (r() - 0.5) * (lair.r * 1.4), y = lair.y + (r() - 0.5) * (lair.kind === 'cave' ? lair.r * 0.9 : lair.r * 1.4);
      var i = Math.floor(y) * L.w + Math.floor(x); if (L.tiles[i] === 0 && !L.solid(x, y)) return { x: Math.floor(x) + 0.5, y: Math.floor(y) + 0.5 };
    }
    return { x: lair.x + 0.5, y: lair.y + 0.5 };
  }
  function populate(L, lair, r) {
    var Z = lair.kind === 'camp' ? Lr.SIZES[lair.size || 'small'] : { n: 8, lt: 0, champ: 0.6, hp: 2.5 };
    var lv = (L.mlvl || 1) + lair.lv, n = Z.n + Math.floor(r() * 3) - 1, ents = [];
    for (var k = 0; k < n; k++) {
      var p = freeIn(L, lair, r), type = lair.kind === 'camp' ? soldier(BANDIT[k % BANDIT.length]) : beast(r);
      var e = S.spawnMonster(L, type, p.x, p.y, { mlvl: lv, elite: r() < Z.champ ? 'champion' : null });
      if (!e) continue;
      e.lair = lair; e.awake = false; e.name = (lair.kind === 'camp' ? '山賊・' : '洞窟・') + (e.name || ''); ents.push(e);
    }
    var used = [];
    function chief() { var c; for (var t = 0; t < 20; t++) { c = pick(r, CHIEFS); if (used.indexOf(c) < 0) break; } used.push(c); return c; }
    for (var j = 0; j < Z.lt; j++) {                     // 副頭目：金色菁英
      var lp = freeIn(L, lair, r), lt = S.spawnMonster(L, soldier(['cav', 'shield', 'halb', 'xbow'][j % 4]), lp.x, lp.y, { mlvl: lv + 1, elite: 'unique' });
      if (!lt) continue;
      var ln = chief(); lt.lair = lair; lt.awake = false; lt.maxHp *= 1.8; lt.hp = lt.maxHp; lt.dmg *= 1.15; lt.scale = (lt.scale || 1) * 1.1; lt.name = lair.name + '副頭目・' + ln; lt.tag = ln; ents.push(lt);
    }
    var bp = lair.hall ? { x: lair.hall.x + 0.5, y: lair.hall.y + 1.5 } : freeIn(L, lair, r);
    var boss = S.spawnMonster(L, lair.kind === 'camp' ? soldier('halb') : beast(r), bp.x, bp.y, { mlvl: lv + 2, elite: 'unique' });
    if (boss) {
      boss.lair = lair; boss.awake = false; boss.lairBoss = 1; boss.maxHp *= Z.hp; boss.hp = boss.maxHp; boss.dmg *= 1.3 + (Z.hp - 2.5) * 0.06; boss.scale = (boss.scale || 1) * (lair.size === 'big' ? 1.45 : 1.25);
      var cn = chief();
      if (lair.kind === 'camp') { boss.name = lair.name + (lair.size === 'big' ? '寨主・' : '頭目・') + cn; boss.tag = cn; } else { boss.name = lair.name + '之主'; boss.tag = lair.name + '之主'; }
      ents.push(boss);
    }
    lair.ents = ents; lair.total = ents.length;
  }

  Lr.add = function (L, seed) {
    if (!L || !L.city || L.lairs) return;
    var r = RNG(seed || (Date.now() & 0xffffff)), list = [];
    L.lairs = list;
    var avoid = []; L.reach0 = L.reach ? L.reach.slice() : null;
    var gk = Object.keys(L.gates || {}); if (!gk.length) return list;
    var fgT = []; (L.fortGates || []).forEach(function (g) { (g.tiles || []).forEach(function (ti) { fgT.push([ti, L.tiles[ti]]); L.tiles[ti] = 0; }); });   // 量路時城門當作開著
    L.baseO = L.gates[gk[0]]; L.base = L.dist(L.baseO.x, L.baseO.y);
    function tryBuild(R0, build, terra) { for (var t = 0; t < 6; t++) { var p = site(L, r, R0, avoid, terra); if (!p) return; var a = build(L, r, p); if (a) { list.push(a); avoid.push(a); return; } avoid.push({ x: p.x, y: p.y, r: 1 }); } }
    if (Lr.force || r() < Lr.P.camp) {
      var roll = r(), size = Lr.force || (roll < Lr.W.big ? 'big' : roll < Lr.W.big + Lr.W.mid ? 'mid' : 'small');
      var order = size === 'big' ? ['big', 'mid', 'small'] : size === 'mid' ? ['mid', 'small'] : ['small'];
      for (var oi = 0; oi < order.length && !list.length; oi++) (function (sz) { var Rz = Lr.SIZES[sz].R; tryBuild(Rz + 1, function (L2, r2, p) { return buildCamp(L2, r2, p, sz); }, sz !== 'small'); })(order[oi]);
    }
    if (r() < Lr.P.cave) tryBuild(10, buildCave);
    fgT.forEach(function (a) { L.tiles[a[0]] = a[1]; });
    if (list.length && L.reach) L.reach = L.dist(Math.floor(L.w / 2), Math.floor(L.h / 2) + 2);
    delete L.base; delete L.baseO;
    return list;
  };
  // 進到城池地圖時才放敵人（等級跟著當時的城池等級）
  Lr.spawn = function (L) {
    if (!L || !L.lairs || L.lairSpawned) return; L.lairSpawned = 1;
    var r = RNG((L.w * 31 + (L.city || '').length * 977 + (Date.now() & 0xffff)) >>> 0);
    L.lairs.forEach(function (lair) { populate(L, lair, r); });
    if (L.lairs.length) G.msg('斥候回報：城外有 ' + L.lairs.map(function (a) { return (a.kind === 'camp' ? Lr.SIZES[a.size].label + '「' : '山洞「') + a.name + '」'; }).join('、') + '，裡面盤踞著強敵（等級 +' + L.lairs.map(function (a) { return a.lv; }).join('／+') + '），剿平有重賞', '#f0b070');
  };
  // 剿平：賞金、寶物，寶箱解鎖
  function check(L) {
    (L.lairs || []).forEach(function (lair) {
      if (lair.done || !lair.ents) return;
      if (lair.ents.some(function (e) { return !e.dead; })) return;
      lair.done = 1;
      var SZ = lair.kind === 'camp' ? Lr.SIZES[lair.size || 'small'] : { gold: 1.4, items: 3 }, h = G.hero, g = Math.round((250 + (L.mlvl || 1) * 25) * SZ.gold); h.gold += g;
      var at = lair.chest || lair;
      for (var i = 0; i < SZ.items; i++) S.dropItem(L, at.x + (i % 4 - 1.5) * 0.7, at.y + 0.9 + Math.floor(i / 4) * 0.7, S.makeItem((L.mlvl || 1) + lair.lv, S.rollQuality((G.st.mf || 0) + 200, 3), { cls: h.cls }));
      G.msg('★★ ' + (lair.kind === 'camp' ? '山寨「' : '山洞「') + lair.name + '」已' + (lair.kind === 'camp' ? '剿平' : '肅清') + '！賞金 ' + g + ' 金，寶箱可以打開了', '#ffe080');
      S.sound && S.sound('levelup', G.me);
      (lair.chests || [lair.chest]).forEach(function (c) { if (c) c.autoSkip = false; });
      G.save && G.save();
    });
  }
  Lr.check = check;
  // 寶箱：據點沒剿平前打不開；洞口進出
  var interact0 = G.interact;
  G.interact = function (o) {
    if (o && o.kind === 'chest' && o.lair && !o.lair.done) { G.msg('「' + o.lair.name + '」的' + (o.lair.kind === 'camp' ? '賊人' : '野獸') + '還沒清乾淨，寶箱打不開', '#e0a080'); o.autoSkip = true; return; }
    if (o && (o.kind === 'cavein' || o.kind === 'caveout')) {
      var me = G.me; me.x = o.to.x; me.y = o.to.y; me.path = null; G.pending = null;
      G.L.ents.forEach(function (e) { if (e.kind === 'minion' && !e.post) { e.x = o.to.x + (Math.random() - 0.5); e.y = o.to.y + (Math.random() - 0.5); e.path = null; } });
      S.fx && S.fx({ kind: 'ring', x: o.to.x, y: o.to.y, r: 1.4, color: '#a08a6a', dur: 0.5 });
      G.msg(o.kind === 'cavein' ? '走進了' + o.lair.name + '……洞裡一片漆黑' : '離開了' + o.lair.name, '#c8b898');
      return;
    }
    return interact0.apply(this, arguments);
  };

  var make0 = C.make;
  C.make = function (id, diff) {
    var L = make0.apply(this, arguments);
    try { Lr.add(L); } catch (err) { console.error(err); }
    return L;
  };
  var go0 = C.go;
  C.go = function () {
    var r = go0.apply(this, arguments);
    if (G.L && G.L.city && !(S.Siege && S.Siege.active && S.Siege.active())) { try { Lr.spawn(G.L); } catch (err) { console.error(err); } }
    return r;
  };
  var upd0 = G.update, ct = 0;
  G.update = function (dt) {
    upd0.apply(this, arguments);
    var L = G.L; if (!L || !L.lairs) return;
    ct -= dt; if (ct <= 0) { ct = 0.5; check(L); }
  };
})(window.Sango);
