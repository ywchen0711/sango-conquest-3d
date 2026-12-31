/*
 * 山寨變多、會補人；在野武將完全隨機（積木版）
 *   - 每張城池地圖最多三座山寨（第一座 90%、第二座 60%、第三座 35%），位置跟著地圖種子固定
 *   - 山寨持續恢復人員：主角離山寨夠遠（看不到）時，每 20 秒補回一名倒下的賊人，寨主／頭目倒下 2 分鐘後回來
 *       補回人之後山寨又算「沒剿平」，再剿平一次又有賞金與寶物（已經開過的寶箱不會再鎖）
 *   - 在野武將：從全部武將名冊隨機挑（不分陣營），等級也隨機——大多跟主角差不多（±8），
 *       12% 是強者（高 10～30 級）、3% 是絕世高手（高 30～50 級）。進城時出現 1～3 名，之後每 2.5 分鐘場上少於 2 名就再來一名
 *       打倒有 1/100 的機會收服（帶著他的等級加入），越強掉的寶物越好
 */
(function (S) {
  'use strict';
  var G = S.G, C = S.Conq, O = S.Off, E = S.Elites, Lr = S.Lairs;
  if (!C) return;
  var W = S.Wilds = {};
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }

  // ================= 山寨：更多座 =================
  W.CAMP_P = [0.9, 0.6, 0.35];
  if (Lr && Lr.add) {
    var add0 = Lr.add;
    Lr.add = function (L, seed) {
      var list = add0.apply(this, arguments);                    // 原本的：一座山寨（機率）＋山洞（機率）
      if (!list || !L || !L.city || Lr.force) return list;
      var camps = list.filter(function (a) { return a.kind === 'camp'; }).length;
      var q = G.hero && C.ensure(G.hero), hs = 2166136261, key = (q && q.mapSeed || 7) + ':' + L.city + ':' + (L.diff || 0);   // 跟著地圖種子固定
      for (var j = 0; j < key.length; j++) hs = Math.imul(hs ^ key.charCodeAt(j), 16777619) >>> 0;
      for (var i = Math.max(1, camps); i < W.CAMP_P.length; i++) {
        hs = Math.imul(hs ^ (i * 2654435761), 16777619) >>> 0;
        if ((hs % 10000) / 10000 >= W.CAMP_P[i]) break;
        var P0 = Lr.P.camp, C0 = Lr.P.cave, L0 = L.lairs;
        Lr.P.camp = 1; Lr.P.cave = 0; delete L.lairs;
        try { var more = add0.call(this, L, (hs ^ (i * 104729)) >>> 0 || 1) || []; } finally { Lr.P.camp = P0; Lr.P.cave = C0; }
        // add0 會避開「這次」放的東西；把新的據點併回原本的清單，太靠近舊據點的就不要
        L.lairs = L0;
        more.forEach(function (a) { if (!L0.some(function (b) { return Math.hypot(a.x - b.x, a.y - b.y) < (a.r || 8) + (b.r || 8) + 6; })) L0.push(a); });
      }
      return L.lairs;
    };
  }
  // 原本的 Lr.add 一次只放一座山寨；它記錄的半徑欄位名稱不一定叫 r，所以用 R0 當後備
  function lairR(a) { return a.r || a.R || (a.size && Lr.SIZES[a.size] ? Lr.SIZES[a.size].R : 8); }

  // ================= 不留走不到的平地 =================
  // 地形產生時被峭壁或水圍住的平地會被「封起來」（看起來是平地卻走不進去）。
  // 這裡把每一塊接回去：往最近走得到的地方開一條山路（遇水搭橋），高度一路慢慢接上；
  // 太遠接不回去的小塊就種成樹林，讓它看起來本來就進不去
  W.CARVE_MAX = 40;
  W.unseal = function (L) {
    var Wd = L.w, H = L.h, N = Wd * H, sl = L.sealed; if (!sl || !L.center) return { pockets: 0 };
    var M = S.Relief && S.Relief.M, Z = L.z, MT = L.mat;
    var fg = []; (L.fortGates || []).forEach(function (g) { (g.tiles || []).forEach(function (ti) { fg.push([ti, L.tiles[ti]]); L.tiles[ti] = 0; }); });
    var reach = L.dist(Math.floor(L.center.x), Math.floor(L.center.y) + 2);
    var comp = new Int32Array(N).fill(-1), stats = { pockets: 0, carved: 0, forest: 0, tiles: 0 };
    function edge(i) { var x = i % Wd, y = (i / Wd) | 0; return x < 1 || y < 1 || x >= Wd - 1 || y >= H - 1; }
    function blockedHard(i) { return edge(i) || (M && (MT[i] === M.brick)) || (L.tiles[i] === 3); }   // 城牆、建築不打穿
    for (var s0 = 0; s0 < N; s0++) {
      if (!sl[s0] || L.tiles[s0] !== 2 || comp[s0] >= 0 || reach[s0] >= 0) continue;
      // 這一塊封起來的平地
      var cells = [s0], ci = stats.pockets++; comp[s0] = ci;
      for (var h0 = 0; h0 < cells.length; h0++) {
        var i = cells[h0], x = i % Wd;
        [x > 0 ? i - 1 : -1, x < Wd - 1 ? i + 1 : -1, i - Wd, i + Wd].forEach(function (j) { if (j >= 0 && j < N && sl[j] && L.tiles[j] === 2 && comp[j] < 0 && reach[j] < 0 && Math.abs(Z[j] - Z[i]) <= 1) { comp[j] = ci; cells.push(j); } });
      }
      stats.tiles += cells.length;
      // 從這一塊往外找最近走得到的格子
      var prev = new Int32Array(N).fill(-2), dep = {}, q = cells.slice(), hit = -1;
      cells.forEach(function (c) { prev[c] = -1; dep[c] = 0; });
      for (var h1 = 0; h1 < q.length && hit < 0; h1++) {
        var a = q[h1], ax = a % Wd; if (dep[a] >= W.CARVE_MAX) continue;
        var nb = [ax > 0 ? a - 1 : -1, ax < Wd - 1 ? a + 1 : -1, a - Wd, a + Wd];
        for (var k = 0; k < 4; k++) {
          var j = nb[k]; if (j < 0 || j >= N || prev[j] !== -2) continue;
          if (reach[j] >= 0 && L.walk(j)) { prev[j] = a; hit = j; break; }
          if (blockedHard(j)) continue;
          prev[j] = a; dep[j] = dep[a] + 1; q.push(j);
        }
      }
      if (hit >= 0) {
        var path = []; for (var p = prev[hit]; p >= 0 && comp[p] !== ci; p = prev[p]) path.unshift(p);
        var start = path.length ? prev[path[0]] : prev[hit], za = Z[start], zb = Z[hit], n = path.length + 1;
        path.forEach(function (t, k2) {
          var wet = M && (MT[t] === M.water || MT[t] === M.spring || MT[t] === M.falls || MT[t] === M.lava);
          Z[t] = Math.round(za + (zb - za) * (k2 + 1) / n);
          if (wet) { MT[t] = M.slab; Z[t] = Math.max(Z[t], 1); }        // 搭橋
          L.tiles[t] = 0; sl[t] = 0; (L._carved = L._carved || []).push(t);
        });
        cells.forEach(function (c) { L.tiles[c] = 0; sl[c] = 0; });
        stats.carved++;
        reach = L.dist(Math.floor(L.center.x), Math.floor(L.center.y) + 2);   // 接上之後重算（後面的小塊可能已經連到了）
      } else {
        var kinds = ['pine', 'oak'];
        cells.forEach(function (c, k3) { L.tiles[c] = 3; sl[c] = 2; L.props.push({ kind: kinds[k3 % 2], x: c % Wd, y: (c / Wd) | 0, v: k3 % 4 }); });
        stats.forest++;
      }
    }
    fg.forEach(function (a) { L.tiles[a[0]] = a[1]; });
    if (stats.carved) L.reach = L.dist(Math.floor(L.center.x), Math.floor(L.center.y) + 2);
    L._unseal = stats;
    return stats;
  };
  // 走不到的平地（測試用）：封起來的格子、周圍是平的、主角走不到
  W.lostFlat = function (L) {
    var Wd = L.w, N = Wd * L.h, sl = L.sealed, n = 0; if (!sl) return 0;
    var fg = []; (L.fortGates || []).forEach(function (g) { (g.tiles || []).forEach(function (ti) { fg.push([ti, L.tiles[ti]]); L.tiles[ti] = 0; }); });
    var reach = L.dist(Math.floor(L.center.x), Math.floor(L.center.y) + 2);
    fg.forEach(function (a) { L.tiles[a[0]] = a[1]; });
    for (var i = 0; i < N; i++) if (sl[i] === 1 && L.tiles[i] === 2 && reach[i] < 0) n++;
    return n;
  };
  var mk0 = C.make;
  C.make = function () {
    var L = mk0.apply(this, arguments);
    try { if (L && L.city) W.unseal(L); } catch (e) { console.error(e); }
    return L;
  };

  // ================= 山寨：持續補人 =================
  W.REFILL_T = 20; W.BOSS_T = 120;
  function cloneFrom(L, d, lair) {
    var p = null;
    for (var t = 0; t < 20; t++) { var x = lair.x + rnd(-lairR(lair) * 0.6, lairR(lair) * 0.6), y = lair.y + rnd(-lairR(lair) * 0.6, lairR(lair) * 0.6); if (!L.solid(x, y)) { p = { x: x, y: y }; break; } }
    if (!p) p = { x: d.home ? d.home.x : d.x, y: d.home ? d.home.y : d.y };
    var e = S.spawnMonster(L, d.type, p.x, p.y, { mlvl: d.lvl || L.mlvl, elite: d.elite || null });
    if (!e) return null;
    ['maxHp', 'dmg', 'def', 'scale', 'name', 'tag', 'lairBoss', 'xp', 'res'].forEach(function (k) { if (d[k] != null) e[k] = d[k]; });
    e.hp = e.maxHp; e.lair = lair; e.awake = false; e._hard = 1; e._mir = d._mir;
    return e;
  }
  function refill(L, dt) {
    var me = G.me; if (!L.lairs || !me) return;
    L.lairs.forEach(function (lair) {
      if (!lair.ents || !lair.ents.length) return;
      if (lair.n0 == null) lair.n0 = lair.ents.length;
      var far = Math.hypot(me.x - lair.x, me.y - lair.y) > lairR(lair) + 14;
      lair.refT = (lair.refT || 0) + dt;
      var dead = lair.ents.filter(function (e) { return e.dead; });
      if (!dead.length || !far) return;
      // 寨主、頭目：倒下 2 分鐘後回來
      dead.forEach(function (d) { if ((d.lairBoss || d.wild) && !d._back) { d._deadT = (d._deadT || 0) + dt; } });
      var gd = dead.filter(function (d) { return d.wild && !d._back && d._deadT > W.BOSS_T; })[0];
      if (gd) {                                                     // 坐鎮的在野武將：換一名新的（也是隨機）
        gd._back = 1; var ng = campGen(L, lair); if (ng) { lair.ents.splice(lair.ents.indexOf(ng), 1); lair.ents[lair.ents.indexOf(gd)] = ng; if (lair.done) { lair.done = 0; lair.refilled = (lair.refilled || 0) + 1; } }
        return;
      }
      var boss = dead.filter(function (d) { return d.lairBoss && !d._back && d._deadT > W.BOSS_T; })[0];
      var who = boss || (lair.refT >= W.REFILL_T ? dead.filter(function (d) { return !d.lairBoss && !d.wild && !d._back; })[0] : null);
      if (!who) return;
      if (!boss) lair.refT = 0;
      var e = cloneFrom(L, who, lair); if (!e) return;
      who._back = 1; lair.ents[lair.ents.indexOf(who)] = e;
      if (lair.done) { lair.done = 0; lair.refilled = (lair.refilled || 0) + 1; }
    });
  }

  // ================= 在野武將 =================
  W.ROLL = function (hl) {                         // 隨機等級：大多 ±8，12% 強者、3% 絕世
    var r = Math.random(), off = r < 0.03 ? rnd(30, 50) : r < 0.15 ? rnd(10, 30) : rnd(-8, 8);
    return Math.max(1, Math.min(99, Math.round(hl + off)));
  };
  W.RECRUIT_P = 0.01;
  function pool() {
    var Ro = S.Roster || {}, all = [].concat(Ro.all || [], Ro.wanderers || [], (O && O.WANDER) || []), seen = {}, out = [];
    var alive = {}; (G.L ? G.L.ents : []).forEach(function (e) { if (e.wild && !e.dead) alive[e.tag] = 1; });
    all.forEach(function (n) { if (!n || seen[n]) return; seen[n] = 1; if (O && O.has(n)) return; if (alive[n]) return; out.push(n); });
    return out;
  }
  W.spawnOne = function (L, lv, name, at) {
    if (!E || !E.spawn || !L || !L.city) return null;
    var hl = (G.hero && G.hero.lvl) || 1; lv = lv || W.ROLL(hl); name = name || pick(pool()); if (!name) return null;
    var e = E.spawn(L, name, 'neutral', true); if (!e) return null;
    e.wild = 1; e.wildLv = lv;
    if (at) {                                                       // 指定位置（成群、山寨）：連親兵一起搬過去
      var ox = e.x, oy = e.y, nx = at.x, ny = at.y;
      if (L.solid(nx, ny)) { nx = at.x0 != null ? at.x0 : nx; ny = at.y0 != null ? at.y0 : ny; }
      L.ents.forEach(function (g) { if (g === e || g.roamGuard === e) { g.x += nx - ox; g.y += ny - oy; if (L.solid(g.x, g.y)) { g.x = nx; g.y = ny; } } });
    }
    if (E.mirror) { e._mir = 0; E.mirror(e); }                     // 先算成跟主角同級的武將數值，再依等級差換算
    var hpF = S.monHp(lv) / S.monHp(hl), dmF = S.monDmg(lv) / S.monDmg(hl);
    e.maxHp *= hpF; e.hp = e.maxHp; e.dmg *= dmF; e.def = (e.def || 0) * Math.sqrt(hpF); e.xp = (e.xp || 1) * hpF; e.lvl = lv;
    var tier = lv >= hl + 30 ? '絕世・' : lv >= hl + 10 ? '強者・' : '';
    e.name = '在野武將・' + tier + name + '（' + lv + ' 級）'; e.scale = (e.scale || 1.22) * (tier ? 1.12 : 1);
    if (O && O.profile) { var P = O.profile(name); if (P) e.offCls = P.cls; }
    L.ents.forEach(function (g) { if (g.roamGuard === e) { var f = Math.sqrt(hpF); g.maxHp *= f; g.hp = g.maxHp; g.dmg *= Math.sqrt(dmF); } });
    return e;
  };
  W.GROUP = [0.35, 0.25, 0.17, 0.11, 0.07, 0.05];                  // 一群 1～6 名的機率
  function groupSize() { var r = Math.random(), a = 0; for (var i = 0; i < W.GROUP.length; i++) { a += W.GROUP[i]; if (r < a) return i + 1; } return 1; }
  function spawnWilds(L, groups, why) {
    var made = [];
    for (var gi = 0; gi < groups; gi++) {
      var n = groupSize(), lead = W.spawnOne(L); if (!lead) continue; made.push(lead);
      for (var i = 1; i < n; i++) {
        var a = i / n * 6.283, e = W.spawnOne(L, null, null, { x: lead.x + Math.cos(a) * 2.2, y: lead.y + Math.sin(a) * 2.2, x0: lead.x, y0: lead.y });
        if (e) { e.wildLead = lead; made.push(e); }
      }
    }
    if (made.length) G.msg('斥候回報：' + (made.length > 1 ? made.length + ' 名在野武將結伴出沒：' : '') + made.map(function (e) { return (e.wildLv >= G.hero.lvl + 30 ? '絕世高手 ' : e.wildLv >= G.hero.lvl + 10 ? '強者 ' : '在野武將 ') + e.tag + '（' + e.wildLv + ' 級）'; }).join('、') + (why || ' 在城外出沒'), '#f0c080');
    return made;
  }
  // 打倒：越強掉越好；收服機率 1/100，收服的帶著自己的等級加入
  function wildDefeat(L) {
    L.ents.forEach(function (e) {
      if (!e.wild || !e.dead || e._wr) return; e._wr = 1;
      var h = G.hero, over = Math.max(0, e.wildLv - h.lvl), n = 1 + (over >= 10 ? 1 : 0) + (over >= 30 ? 2 : 0);
      for (var i = 0; i < n; i++) S.dropItem(L, e.x + (i - n / 2) * 0.6, e.y + 0.6, S.makeItem(e.wildLv + 2, S.rollQuality((G.st.mf || 0) + 150 + over * 12, 2.5 + over / 15), { cls: h.cls }));
      var g = Math.round(S.monXp(e.wildLv) * 0.4); h.gold += g;
      if (O && !O.has(e.tag) && Math.random() < W.RECRUIT_P) {        // 收服（1/100）：帶著自己的等級加入
        O.recruit(e.tag, '（' + e.wildLv + ' 級）被你的武藝折服，加入了我軍');
        var p = O.has(e.tag) && O.profRec(e.tag); if (p) { p.lv = Math.max(p.lv, e.wildLv); p.xp = 0; if (p.auto && O._autoAlloc) O._autoAlloc(p, e.tag); }
      }
    });
  }

  // 成群：跟著帶頭的走，一個被驚動整群都會動手
  function band(L, dt) {
    L.ents.forEach(function (e) {
      if (!e.wild || e.dead) return;
      var ld = e.wildLead;
      if (ld && !ld.dead) {
        if (e.awake && !ld.awake) ld.awake = true;
        if (ld.awake && !e.awake) e.awake = true;
        if (!e.awake && Math.hypot(ld.x - e.x, ld.y - e.y) > 3 && S.moveToward) { e.roamTo = null; e.roamT = 0; S.moveToward(L, e, ld.x, ld.y, (e.speed || 3) * 0.95, dt); }
      }
      if (e.campOf && !e.awake) {                                   // 山寨裡的武將守在寨裡
        var c = e.campOf; if (Math.hypot(e.x - c.x, e.y - c.y) > lairR(c) * 0.7 && S.moveToward) { e.roamTo = null; S.moveToward(L, e, c.x, c.y, (e.speed || 3) * 0.8, dt); }
      }
      if (e.campOf && e.awake) e.campOf.ents.forEach(function (o) { if (o.wild && !o.dead) o.awake = true; });
    });
  }
  // 山寨裡也有成群的在野武將：小寨 1～2、中寨 1～4、大寨 2～6
  W.CAMP_GENS = { small: [1, 2], mid: [1, 4], big: [2, 6] };
  function campGen(L, lair) {
    var R0 = lairR(lair), p = null;
    for (var t = 0; t < 30; t++) { var x = lair.x + rnd(-R0 * 0.5, R0 * 0.5), y = lair.y + rnd(-R0 * 0.5, R0 * 0.5); if (!L.solid(x, y)) { p = { x: x, y: y }; break; } }
    var e = W.spawnOne(L, null, null, p || { x: lair.x, y: lair.y }); if (!e) return null;
    e.lair = lair; e.campOf = lair; e.awake = false; lair.ents = lair.ents || []; lair.ents.push(e);
    return e;
  }
  function campGens(L) {
    var made = [];
    (L.lairs || []).forEach(function (lair) {
      if (lair.kind !== 'camp' || lair._gens) return; lair._gens = 1;
      var rg = W.CAMP_GENS[lair.size || 'small'] || [1, 2], n = rg[0] + Math.floor(Math.random() * (rg[1] - rg[0] + 1));
      for (var i = 0; i < n; i++) { var e = campGen(L, lair); if (e) made.push(e); }
    });
    if (made.length) G.msg('斥候回報：山寨裡還有 ' + made.length + ' 名在野武將坐鎮（' + made.map(function (e) { return e.tag + ' ' + e.wildLv + ' 級'; }).join('、') + '）', '#f0c080');
  }
  W._campGen = campGen;

  var go0 = C.go;
  C.go = function (id) {
    var r = go0.apply(this, arguments);
    try { var L = G.L; if (L && L.city === id && !L._wildDone) { L._wildDone = 1; L._wildT = 0; campGens(L); spawnWilds(L, 1 + (Math.random() < 0.4 ? 1 : 0)); } } catch (e) { console.error(e); }
    return r;
  };
  var up0 = G.update;
  G.update = function (dt) {
    try { if (G.L && G.L.city) wildDefeat(G.L); } catch (e) { console.error(e); }   // 倒下的實體可能在這一格就被清掉：先看一次
    var r = up0.apply(this, arguments);
    try {
      var L = G.L; if (!L || !L.city || G.dead || !dt) return r;
      refill(L, dt);
      band(L, dt);
      wildDefeat(L);
      L._wildT = (L._wildT || 0) + dt;
      if (L._wildT > 150) { L._wildT = 0; if (L.ents.filter(function (e) { return e.wild && !e.dead; }).length < 2) spawnWilds(L, 1, ' 來到城外'); }
    } catch (e) { console.error(e); }
    return r;
  };
  // 舊的在野武將機制關掉（改由這裡產生），收服機率 1/100
  if (E) { E.wanderP = 0; E.recruitP = 0; }                       // 收服改由這裡判定（W.RECRUIT_P），elites.js 不再另外擲一次
  W._refill = refill; W._pool = pool; W.spawnWilds = spawnWilds; W._campGens = campGens;
})(window.Sango);
