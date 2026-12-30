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
  var CAMP_NAMES = ['黑風寨', '臥牛寨', '青龍寨', '虎頭寨', '飛雲寨', '斷崖寨', '赤松寨', '野狼寨', '鐵壁寨', '白石寨'];
  var CAVE_NAMES = ['幽冥洞', '黑熊洞', '白骨洞', '盤蛇洞', '寒鐵洞', '水簾洞', '蝙蝠洞', '猛虎洞', '烈焰洞', '迷魂洞'];
  var CHIEFS = ['張橫', '周倉', '裴元紹', '郭石', '管亥', '杜遠', '鄧茂', '李大目', '于毒', '白繞', '眭固', '孫輕', '王當', '張牛角'];
  function RNG(seed) { var s = seed >>> 0 || 1; return function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return (s >>> 0) / 4294967296; }; }
  function pick(r, a) { return a[Math.floor(r() * a.length)]; }

  // ---- 找一塊空地：離城、城門、邊緣、其他據點都夠遠，而且大致平坦、沒有水 ----
  function site(L, r, R0, avoid) {
    var W = L.w, H = L.h, cx = W / 2, cy = H / 2, Z = L.z, MT = L.mat;
    for (var t = 0; t < 300; t++) {
      var x = Math.floor(R0 + 4 + r() * (W - 2 * R0 - 8)), y = Math.floor(R0 + 4 + r() * (H - 2 * R0 - 8));
      if (Math.max(Math.abs(x - cx), Math.abs(y - cy)) < 15 + R0) continue;
      if (Object.keys(L.gates || {}).some(function (k) { var g = L.gates[k]; return Math.hypot(g.x - x, g.y - y) < 10 + R0; })) continue;
      if (L.objs.some(function (o) { return o.kind === 'road' && Math.hypot(o.x - x, o.y - y) < 8 + R0; })) continue;
      if (avoid.some(function (a) { return Math.hypot(a.x - x, a.y - y) < a.r + R0 + 8; })) continue;
      var ok = true, zs = [];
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

  // ---- 山寨 ----
  function buildCamp(L, r, p) {
    var W = L.w, cx = W / 2, cy = L.h / 2, RR = 6, x0 = p.x - RR, y0 = p.y - RR, x1 = p.x + RR, y1 = p.y + RR;
    var snap = snapshot(L, x0 - 1, y0 - 1, x1 + 1, y1 + 1);
    clearProps(L, x0 - 1, y0 - 1, x1 + 1, y1 + 1);
    // 寨門朝向城池
    var ddx = cx - p.x, ddy = cy - p.y, side = Math.abs(ddx) > Math.abs(ddy) ? (ddx > 0 ? 'e' : 'w') : (ddy > 0 ? 's' : 'n');
    for (var y = y0 - 1; y <= y1 + 1; y++) for (var x = x0 - 1; x <= x1 + 1; x++) {
      var i = y * W + x, dd = Math.max(Math.abs(x - p.x), Math.abs(y - p.y));
      if (dd <= RR) { L.z[i] = p.z; L.mat[i] = dd === RR ? M.board : M.dirt; L.tiles[i] = 0; }
      else { L.z[i] = Math.max(p.z - 1, Math.min(p.z + 1, L.z[i])); if (L.tiles[i] === 3) L.tiles[i] = 0; }
      if (dd !== RR) continue;
      var gate = (side === 'e' && x === x1 || side === 'w' && x === x0) && Math.abs(y - p.y) <= 1 || (side === 's' && y === y1 || side === 'n' && y === y0) && Math.abs(x - p.x) <= 1;
      if (gate) continue;
      L.z[i] = p.z + 3; L.mat[i] = M.board; L.tiles[i] = 2;            // 木柵
    }
    if (!stillOk(L)) { restore(L, snap); return null; }
    var name = pick(r, CAMP_NAMES), lair = { kind: 'camp', name: name, x: p.x, y: p.y, r: RR, lv: Lr.LV.camp };
    L.objs.push({ kind: 'mark', name: '⚑ ' + name, x: p.x + 0.5, y: p.y - RR - 1.2 });
    var bx = p.x - (side === 'w' ? -RR + 2 : side === 'e' ? RR - 2 : 0), by = p.y - (side === 'n' ? -RR + 2 : side === 's' ? RR - 2 : 0);
    if (side === 'e' || side === 'w') bx = p.x + (side === 'e' ? -RR + 2 : RR - 2); else by = p.y + (side === 's' ? -RR + 2 : RR - 2);
    lair.chest = { kind: 'chest', x: bx + 0.5, y: by + 0.5, rare: true, big: 1, lair: lair };
    L.objs.push(lair.chest);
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
    L.objs.push(lair.chest);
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
    var lv = (L.mlvl || 1) + lair.lv, n = lair.kind === 'camp' ? 8 + Math.floor(r() * 3) : 7 + Math.floor(r() * 3), ents = [];
    for (var k = 0; k < n; k++) {
      var p = freeIn(L, lair, r), type = lair.kind === 'camp' ? soldier(BANDIT[k % BANDIT.length]) : beast(r);
      var e = S.spawnMonster(L, type, p.x, p.y, { mlvl: lv, elite: r() < 0.6 ? 'champion' : null });
      if (!e) continue;
      e.lair = lair; e.awake = false; e.name = (lair.kind === 'camp' ? '山賊・' : '洞窟・') + (e.name || ''); ents.push(e);
    }
    var bp = freeIn(L, lair, r), boss = S.spawnMonster(L, lair.kind === 'camp' ? soldier('halb') : beast(r), bp.x, bp.y, { mlvl: lv + 2, elite: 'unique' });
    if (boss) {
      boss.lair = lair; boss.awake = false; boss.lairBoss = 1; boss.maxHp *= 2.5; boss.hp = boss.maxHp; boss.dmg *= 1.3; boss.scale = (boss.scale || 1) * 1.25;
      var cn = pick(r, CHIEFS);
      if (lair.kind === 'camp') { boss.name = lair.name + '頭目・' + cn; boss.tag = cn; } else { boss.name = lair.name + '之主'; boss.tag = lair.name + '之主'; }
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
    L.baseO = L.gates[gk[0]]; L.base = L.dist(L.baseO.x, L.baseO.y);
    function tryBuild(R0, build) { for (var t = 0; t < 6; t++) { var p = site(L, r, R0, avoid); if (!p) return; var a = build(L, r, p); if (a) { list.push(a); avoid.push(a); return; } avoid.push({ x: p.x, y: p.y, r: 1 }); } }
    if (r() < Lr.P.camp) tryBuild(7, buildCamp);
    if (r() < Lr.P.cave) tryBuild(10, buildCave);
    if (list.length && L.reach) L.reach = L.dist(Math.floor(L.w / 2), Math.floor(L.h / 2) + 2);
    delete L.base; delete L.baseO;
    return list;
  };
  // 進到城池地圖時才放敵人（等級跟著當時的城池等級）
  Lr.spawn = function (L) {
    if (!L || !L.lairs || L.lairSpawned) return; L.lairSpawned = 1;
    var r = RNG((L.w * 31 + (L.city || '').length * 977 + (Date.now() & 0xffff)) >>> 0);
    L.lairs.forEach(function (lair) { populate(L, lair, r); });
    if (L.lairs.length) G.msg('斥候回報：城外有 ' + L.lairs.map(function (a) { return (a.kind === 'camp' ? '山寨「' : '山洞「') + a.name + '」'; }).join('、') + '，裡面盤踞著強敵（等級 +' + L.lairs.map(function (a) { return a.lv; }).join('／+') + '），剿平有重賞', '#f0b070');
  };
  // 剿平：賞金、寶物，寶箱解鎖
  function check(L) {
    (L.lairs || []).forEach(function (lair) {
      if (lair.done || !lair.ents) return;
      if (lair.ents.some(function (e) { return !e.dead; })) return;
      lair.done = 1;
      var h = G.hero, g = Math.round((250 + (L.mlvl || 1) * 25) * (lair.kind === 'cave' ? 1.4 : 1)); h.gold += g;
      var at = lair.chest || lair;
      for (var i = 0; i < (lair.kind === 'cave' ? 3 : 2); i++) S.dropItem(L, at.x + (i - 1) * 0.7, at.y + 0.9, S.makeItem((L.mlvl || 1) + lair.lv, S.rollQuality((G.st.mf || 0) + 200, 3), { cls: h.cls }));
      G.msg('★★ ' + (lair.kind === 'camp' ? '山寨「' : '山洞「') + lair.name + '」已' + (lair.kind === 'camp' ? '剿平' : '肅清') + '！賞金 ' + g + ' 金，寶箱可以打開了', '#ffe080');
      S.sound && S.sound('levelup', G.me);
      if (lair.chest) lair.chest.autoSkip = false;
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
