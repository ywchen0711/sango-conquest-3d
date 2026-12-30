/*
 * 守城：
 *   - 死後在最近的我軍城池重整（不回營地）
 *   - 敵城：除了主將，還有從五百武將名冊抽出的副將守城（城越遠、我軍越強，副將越多）；
 *     打倒副將有機會俘虜招降，本月戰死的不會再出現
 *   - 我軍城池：在武將面板按「駐守此城」，武將就留在城內外的崗位看守，會打靠近的敵人；
 *     駐守的武將越強，其他諸侯來攻時越不容易失守
 */
(function (S) {
  'use strict';
  var G = S.G, C = S.Conq, O = S.Off, Ro = S.Roster;
  var Ga = S.Garrison = {};
  var HW = 8;
  // 走得到的格子（L.solid 只認牆壁 1，城牆和護城河是 2，要用 walk + 城中心可達）
  function free(L, x, y) { var i = Math.floor(y) * L.w + Math.floor(x); return L.walk(i) && (!L.reach || L.reach[i] >= 0); }

  // ---- 重生：最近的我軍城池 ----
  C.respawn = function (home) {
    var h = G.hero, q = C.ensure(h), start = (G.L && G.L.city) || q.last;
    if (start && C.ADJ[start]) {
      var seen = {}, qq = [start]; seen[start] = 1;
      while (qq.length) {
        var c = qq.shift();
        if (q.own[c] === q.fac) { G.msg(home ? '回到 ' + C.cityName(c) : '在 ' + C.cityName(c) + ' 重整兵馬', '#e0c890'); return C.go(c, null, true); }
        C.ADJ[c].forEach(function (n) { if (!seen[n]) { seen[n] = 1; qq.push(n); } });
      }
    }
    return C.resume(h);
  };

  // ---- 副將 ----
  var KIND = { gen: 'halb', cav: 'cav', bow: 'bow', str: 'strat', man: 'rattan' };
  Ga.deputyCount = function (h, id) {
    var q = C.ensure(h), owner = q.own[id], F = C.FACTIONS[owner];
    return Math.min(6, 1 + Math.floor(C.hops(h, id) / 2) + Math.floor(C.power(h) / 5) + (F && F.cap === id ? 1 : 0));
  };
  Ga.deputies = function (L) {
    var h = G.hero, q = C.ensure(h), id = L.city, owner = q.own[id];
    if (L.depSpawned || owner === q.fac) return; L.depSpawned = 1;
    var names = Ro.deputies(owner, id, Ga.deputyCount(h, id)), cx = Math.floor(L.w / 2), cy = Math.floor(L.h / 2);
    var f = S.MONSTERS['s_' + owner + '_spear'] ? owner : 'neutral';
    names.forEach(function (n, i) {
      var d = O.data(n), a = i / names.length * Math.PI * 2 + 0.4, r = 3.5 + (i % 2) * 2;
      var x = cx + 0.5 + Math.cos(a) * r, y = cy + 0.5 + Math.sin(a) * r;
      if (!free(L, x, y)) { x = L.center.x + 0.5; y = L.center.y + 0.5; }
      var type = 's_' + f + '_' + (KIND[d.type] || 'halb');
      var e = S.spawnMonster(L, S.MONSTERS[type] ? type : 's_' + f + '_spear', x, y, { mlvl: L.mlvl, elite: 'champion' });
      e.maxHp *= 0.9 + d.t / 150; e.hp = e.maxHp; e.dmg *= 0.8 + d.w / 160;
      e.name = C.facName(owner) + '副將・' + n; e.tag = n; e.deputy = n; e.depOwner = owner; e.talkName = n;
    });
  };
  function deputyDown(e) {
    var q = C.ensure(G.hero), m = q.month;
    (Ro.fallen[m] = Ro.fallen[m] || {})[e.deputy] = 1;
    if (!O.has(e.deputy) && Math.random() < 0.25) {
      O.recruit(e.deputy, ' 兵敗被擒，投降了');
      if (S.Talk && S.Talk.yield) S.Talk.yield(e.deputy, e.depOwner);
    } else G.msg(e.deputy + (Math.random() < 0.5 ? ' 戰死' : ' 突圍而去'), '#c0a080');
  }

  // ---- 我軍駐守 ----
  Ga.posted = function (id) { var q = O.ensure(G.hero), p = q.post || {}; return Object.keys(p).filter(function (n) { return p[n] === id && O.has(n); }); };
  Ga.spots = function (L) {
    var cx = Math.floor(L.w / 2) + 0.5, cy = Math.floor(L.h / 2) + 0.5, o = HW + 1.6;
    return [[cx, cy + o], [cx + 3, cy + 3], [cx, cy - o], [cx - 3, cy - 3], [cx - o, cy], [cx + 3, cy - 3], [cx + o, cy], [cx - 3, cy + 3],
            [cx - 2, cy + o], [cx + 2, cy - o], [cx - o, cy + 2], [cx + o, cy - 2]].map(function (p) { return { x: p[0], y: p[1] }; })
      .filter(function (p) { return free(L, p.x, p.y); });
  };
  Ga.guards = function (L, reset) {
    if (!L || !L.city) return;
    var q = C.ensure(G.hero);
    if (reset) L.ents.forEach(function (e) { if (e.post) { e.dead = true; e.gone = 1; e.deathT = 0.01; } });
    if (q.own[L.city] !== q.fac) return;
    var oq = O.ensure(G.hero), mine = Ga.posted(L.city);
    oq.field = oq.field.filter(function (n) { return mine.indexOf(n) < 0; }); if (mine.indexOf(oq.strat) >= 0) oq.strat = null;   // 駐守的不能同時上場
    var have = {}; L.ents.forEach(function (e) { if (e.post && !e.dead) have[e.general] = 1; });
    var spots = Ga.spots(L);
    Ga.posted(L.city).forEach(function (n, i) {
      if (have[n] || !spots.length) return;
      var p = spots[i % spots.length], e = O.spawnGen(n);
      e.x = p.x; e.y = p.y; e.post = p; e.tag = n + '・駐守';
    });
  };
  // 其他諸侯來攻：駐守武將越強越難攻下
  C.defMul = function (id) {
    var m = 1; Ga.posted(id).forEach(function (n) { var d = O.data(n); m *= Math.max(0.35, 1 - (d.t + d.w) / 2 / 160); });
    return Math.max(0.15, m);
  };
  C.defBy = function (id) { var p = Ga.posted(id); return p.length ? '駐守的' + p.join('、') : '我軍'; };

  // ---- 掛鉤 ----
  var go0 = C.go;
  C.go = function (id, from, fresh) {
    var r = go0.apply(this, arguments), L = G.L;
    if (L && L.city === id) { Ga.deputies(L); Ga.guards(L); }
    return r;
  };
  var upd0 = G.update;
  G.update = function (dt) {
    upd0.apply(this, arguments);
    var L = G.L; if (!L || !L.city) return;
    L.ents.forEach(function (e) { if (e.deputy && e.dead && !e.depDone) { e.depDone = 1; deputyDown(e); } });
  };
})(window.Sango);
