/*
 * 沒有營地之後：
 *   - 我軍城池就是整補的地方：特色商店之外，還有鐵匠、賭坊、倉庫、共用寶箱
 *   - 守城戰：其他諸侯進攻我軍城池時發出急報，畫面跳到那座城，城門關上，敵軍分三波來攻：
 *     先要打破城門才進得來，城頭的我軍箭樓會射擊來犯的敵人。
 *     全部擊退就守住；主角戰死、棄城離開、或敵軍在城心（太守府前）佔領 20 秒，城就失守。
 */
(function (S) {
  'use strict';
  var G = S.G, C = S.Conq, Ro = S.Roster;
  var Sg = S.Siege = {};
  var cur = null, pending = null;
  var OCC_MAX = 20, WAVES = [0, 25, 50];

  // ---- 城中設施 ----
  function spot(L, x, y) {
    for (var r = 0; r < 4; r++) for (var dy = -r; dy <= r; dy++) for (var dx = -r; dx <= r; dx++) {
      var i = Math.floor(y + dy) * L.w + Math.floor(x + dx);
      if (L.walk(i) && (!L.reach || L.reach[i] >= 0) && !L.objs.some(function (o) { return Math.abs(o.x - (x + dx + 0.5)) < 1 && Math.abs(o.y - (y + dy + 0.5)) < 1; })) return { x: Math.floor(x + dx) + 0.5, y: Math.floor(y + dy) + 0.5 };
    }
    return null;
  }
  var addShop0 = C.addShop;
  C.addShop = function (L, id) {
    addShop0.apply(this, arguments);
    if (L.objs.some(function (o) { return o.npc === 'stash'; })) return;
    var c = L.center;
    [{ npc: 'smith', name: '鐵匠', dx: 4, dy: 1, sprite: 'halberd', pal: { a: '#505050', b: '#a0a0a0' } },
     { npc: 'gamble', name: '賭坊', dx: 4, dy: 3, sprite: 'assassin', pal: { a: '#5a3060', b: '#c0a0c8' } },
     { npc: 'stash', name: '倉庫', dx: -4, dy: 3, chest: 1 },
     { npc: 'shared', name: '共用寶箱', dx: -2, dy: 3, chest: 1, shared: 1 }].forEach(function (n) {
      var p = spot(L, c.x + n.dx, c.y + n.dy); if (!p) return;
      var o = { kind: 'npc', npc: n.npc, name: n.name, x: p.x, y: p.y };
      if (n.chest) { o.chest = 1; if (n.shared) o.shared = 1; } else { o.sprite = n.sprite; o.pal = n.pal; }
      L.objs.push(o);
    });
  };

  // ---- 守城戰 ----
  Sg.active = function () { return !!cur; };
  Sg.info = function () { return cur ? { src: cur.src, fac: cur.fac, L: cur.L, ents: cur.ents } : null; };
  Sg.pending = function () { return pending; };
  C.siegeHook = function (f, tgt) {
    var h = G.hero, q = C.ensure(h);
    if (cur || pending || !G.L || !G.L.city) return false;
    if (C.mine(h).length < 2) return false;                     // 只剩一城：敵軍不敢來（免得一次就全滅）
    pending = { city: tgt, fac: f, at: G.time + 4 };
    G.msg('急報！' + C.facName(f) + ' 大軍進攻我軍的 ' + C.cityName(tgt) + '！即刻前往守城！', '#ff7050');
    banner('急報：' + C.facName(f) + '進攻' + C.cityName(tgt), '即刻前往守城');
    S.sound && S.sound('bossAlert');
    return true;
  };
  function banner(a, b) {
    var el = document.getElementById('siegebanner');
    if (!el) { el = document.createElement('div'); el.id = 'siegebanner'; document.body.appendChild(el); }
    el.innerHTML = '<b>' + a + '</b><small>' + b + '</small>'; el.style.display = 'block';
    clearTimeout(el._t); el._t = setTimeout(function () { el.style.display = 'none'; }, 3500);
  }
  function bar() {
    var el = document.getElementById('siegebar');
    if (!cur) { if (el) el.style.display = 'none'; return; }
    if (!el) { el = document.createElement('div'); el.id = 'siegebar'; document.body.appendChild(el); }
    var left = alive().length, waves = WAVES.length - cur.wave;
    el.style.display = 'block';
    el.innerHTML = '守城戰・' + C.cityName(cur.city) + '　來犯：' + C.facName(cur.fac) + '　敵軍 ' + left + ' 人' + (waves > 0 ? '（還有 ' + waves + ' 波）' : '') +
      (S.Fort ? '　城門 ' + gateTxt() : '') + '<div class="occ"><i style="width:' + Math.min(100, cur.occ / OCC_MAX * 100) + '%"></i><span>城心被佔 ' + cur.occ.toFixed(0) + ' / ' + OCC_MAX + ' 秒</span></div>';
  }
  function gateTxt() {
    var gs = (cur.L.fortGates || []).filter(function (g) { return g.mine; });
    if (gs.some(function (g) { return g.broken; })) return '<b style="color:#ff8060">已被攻破</b>';
    var m = 1; gs.forEach(function (g) { if (g.ent) m = Math.min(m, g.ent.hp / g.ent.maxHp); });
    return Math.max(0, Math.round(m * 100)) + '%';
  }
  function alive() { return cur ? cur.ents.filter(function (e) { return !e.dead; }) : []; }
  Sg.target = function (me) {
    var ram = cur && cur.L.ents.filter(function (e) { return e.ramer && !e.dead && Math.hypot(e.x - me.x, e.y - me.y) < 30; })[0]; if (ram) return ram;   // 衝車優先
    var best = null, bd = 1e9, L = G.L;
    alive().forEach(function (e) { var i = Math.floor(e.y) * L.w + Math.floor(e.x); if (L.reach && L.reach[i] < 0 && !inside(L, e)) return; var d = Math.hypot(e.x - me.x, e.y - me.y); if (d < bd) { bd = d; best = e; } });
    return best;
  };

  function start() {
    var p = pending; pending = null;
    var h = G.hero, q = C.ensure(h);
    if (q.own[p.city] !== q.fac) return;
    if (!G.L || G.L.city !== p.city) C.go(p.city);
    var L = G.L; if (!L || L.city !== p.city) return;
    var srcs = C.ADJ[p.city].filter(function (n) { return q.own[n] === p.fac && L.gates[n]; });
    var src = srcs[0] || Object.keys(L.gates)[0];
    var c = L.center;
    if (S.Fort) { S.Fort.closeGates(L); (L.fortGates || []).forEach(function (g) { g.df = L.dist(Math.floor(g.x), Math.floor(g.y)); }); }
    cur = { city: p.city, fac: p.fac, src: src, L: L, t: 0, wave: 0, occ: 0, ents: [], dc: L.dist(Math.floor(c.x), Math.floor(c.y)) };
    G.msg('★ 守城戰開始！' + C.facName(p.fac) + ' 從 ' + C.cityName(src) + ' 方向殺來，守住城心！', '#ffb060');
    banner('守城戰', '城門已關！擊退三波敵軍，別讓敵軍佔領城心');
    if (S.Garrison) S.Garrison.guards(L);
  }
  function soldierType(f, kind) { var ff = S.MONSTERS['s_' + f + '_spear'] ? f : 'neutral'; return S.MONSTERS['s_' + ff + '_' + kind] ? 's_' + ff + '_' + kind : 's_' + ff + '_spear'; }
  function spawnWave() {
    var L = cur.L, h = G.hero, last = cur.wave === WAVES.length - 1;
    var n = Math.min(12, 5 + Math.floor(L.mlvl / 12) + cur.wave);
    var gates = Object.keys(L.gates), kinds = ['spear', 'halb', 'shield', 'bow', 'xbow', 'cav', 'spear', 'bow'];
    for (var i = 0; i < n; i++) {
      var gk = i < n * 0.6 || gates.length < 2 ? cur.src : gates[Math.floor(Math.random() * gates.length)], g = L.gates[gk];
      var x = g.x + 0.5 + (Math.random() - 0.5) * 3, y = g.y + 0.5 + (Math.random() - 0.5) * 3;
      if (L.solid(x, y) || !L.walk(Math.floor(y) * L.w + Math.floor(x))) { x = g.x + 0.5; y = g.y + 0.5; }
      var e = S.spawnMonster(L, soldierType(cur.fac, kinds[Math.floor(Math.random() * kinds.length)]), x, y, { mlvl: L.mlvl, elite: Math.random() < 0.15 ? 'champion' : null });
      e.siege = 1; e.awake = false; e.sg = nearGate(L, x, y); cur.ents.push(e);
    }
    if (last) {                                                  // 最後一波：敵將親自攻城
      var g0 = L.gates[cur.src], name = (Ro.deputies(cur.fac, cur.src, 1) || [])[0] || '敵將';
      var b = S.spawnMonster(L, soldierType(cur.fac, 'hcav'), g0.x + 0.5, g0.y + 0.5, { mlvl: L.mlvl + 2, elite: 'champion' });
      b.maxHp *= 2.5; b.hp = b.maxHp; b.dmg *= 1.3;
      b.name = C.facName(cur.fac) + '・' + name; b.tag = name; b.siege = 1; b.awake = false; b.sg = nearGate(L, b.x, b.y);
      b.deputy = name; b.depOwner = cur.fac; b.talkName = name;       // 打倒有機會招降（garrison.js）
      cur.ents.push(b);
      G.msg(C.facName(cur.fac) + ' 大將 ' + name + ' 親自攻城！', '#ff9060');
    }
    G.msg('第 ' + (cur.wave + 1) + ' 波敵軍來襲（' + n + (last ? ' 人＋大將' : ' 人') + '）', '#ffb070');
    cur.wave++;
  }
  function nearGate(L, x, y) {
    var best = null, bd = 1e9;
    (L.fortGates || []).forEach(function (g) { if (!g.mine) return; var d = Math.hypot(g.x - x, g.y - y); if (d < bd) { bd = d; best = g; } });
    return best;
  }
  function inside(L, e) { var cx = Math.floor(L.w / 2) + 0.5, cy = Math.floor(L.h / 2) + 0.5; return Math.abs(e.x - cx) < 8 && Math.abs(e.y - cy) < 8; }
  function anyBroken(L) { return (L.fortGates || []).some(function (g) { return g.mine && g.broken; }); }
  // 攻城兵撞城門
  function ram(e, g, dt) {
    var L = cur.L;
    e.gcd = (e.gcd || 0.5) - dt; e.facing = g.x > e.x ? 1 : -1;
    if (e.gcd > 0) return;
    e.gcd = (e.atkRate || 1.2) * (0.85 + Math.random() * 0.3); e.atkAnim = 0.25; e.atkKind = 'melee';
    var ge = g.ent; if (!ge || ge.dead) return S.Fort.breakGate(L, g);
    var d = e.dmg * (0.8 + Math.random() * 0.4) * (e.ai === 'ranged' ? 0.5 : 1);
    ge.hp -= d; ge.flash = 0.12; S.text && S.text(ge, Math.round(d), '#c0a080');
    if (ge.hp <= 0) {
      S.Fort.breakGate(L, g); cur.dc = L.dist(Math.floor(L.center.x), Math.floor(L.center.y));
      G.msg('我軍' + ge.tag + '被攻破了！敵軍殺進城來！', '#ff6040'); S.sound && S.sound('generalDeath', ge);
    }
  }
  // 離主角遠的攻城兵：沿著距離場往城心（或城門）推進
  function march(e, dt, field) {
    var L = cur.L, dc = field || cur.dc, w = L.w, x = Math.floor(e.x), y = Math.floor(e.y), i = y * w + x;
    if (dc[i] <= 1) return;
    var best = -1, bv = dc[i] >= 0 ? dc[i] : 1e9;
    [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) { var j = (y + d[1]) * w + x + d[0]; if (dc[j] >= 0 && dc[j] < bv) { bv = dc[j]; best = j; } });
    var tx, ty;
    if (best < 0) { tx = L.center.x + 0.5; ty = L.center.y + 0.5; } else { tx = best % w + 0.5; ty = Math.floor(best / w) + 0.5; }
    var dx = tx - e.x, dy = ty - e.y, d = Math.hypot(dx, dy) || 1, sp = e.speed * (e.slowMul ? e.slowMul() : 1) * dt;
    var nx = e.x + dx / d * Math.min(sp, d), ny = e.y + dy / d * Math.min(sp, d);
    if (!L.solid(nx, ny)) { e.x = nx; e.y = ny; e.facing = dx > 0 ? 1 : -1; e.moving = 1; }
  }
  function end(win, why) {
    var c = cur, h = G.hero, q = C.ensure(h); cur = null; bar();
    if (win && S.Fort) S.Fort.openGates(c.L);
    if (win) {
      var gold = 150 + c.L.mlvl * 30; h.gold += gold;
      G.msg('★ 守住了 ' + C.cityName(c.city) + '！' + C.facName(c.fac) + ' 敗退。獲得賞金 ' + gold + ' 金', '#ffd070');
      banner('守城成功', C.cityName(c.city) + ' 安然無恙');
      S.sound && S.sound('levelup', G.me);
    } else {
      q.own[c.city] = c.fac;
      var op = S.Off && S.Off.ensure(h).post; if (op) Object.keys(op).forEach(function (n) { if (op[n] === c.city) delete op[n]; });
      G.msg(C.cityName(c.city) + ' 失守了！（' + why + '）', '#ff6050');
      banner('失守', C.cityName(c.city) + ' 落入 ' + C.facName(c.fac) + ' 之手');
      if (!G.me.dead && !G.dead) setTimeout(function () { if (G.L === c.L) G.goHome(); }, 1800);
    }
    C.hud(); G.save();
  }

  var upd0 = G.update;
  G.update = function (dt) {
    upd0.apply(this, arguments);
    if (pending && !cur && G.time >= pending.at && !G.dead && G.me && !G.me.dead) start();
    if (!cur) return;
    var L = G.L, me = G.me;
    if (me.dead || G.dead) return end(false, '主將戰敗');
    if (L !== cur.L) return end(false, '棄城而去');
    cur.t += dt;
    while (cur.wave < WAVES.length && cur.t >= WAVES[cur.wave]) spawnWave();
    var occ = false;
    alive().forEach(function (e) {
      var dh = Math.hypot(e.x - me.x, e.y - me.y);
      var guard = L.ents.some(function (o) { return o.kind === 'minion' && !o.dead && Math.hypot(o.x - e.x, o.y - e.y) < 6; });
      var g = e.sg;
      if (g && !g.broken && !anyBroken(L) && !inside(L, e)) {      // 城門還關著：先去撞門（附近有駐守武將就先打武將）
        if (!guard) { e.awake = false; if (Math.hypot(e.x - g.x, e.y - g.y) > 1.7) march(e, dt, g.df); else ram(e, g, dt); }
      } else if (dh > 11 && !guard) { e.awake = false; march(e, dt); }
      if (Math.hypot(e.x - L.center.x - 0.5, e.y - L.center.y - 0.5) < 2.8) occ = true;
    });
    if (occ) cur.occ += dt;
    cur.barT = (cur.barT || 0) - dt; if (cur.barT <= 0) { cur.barT = 0.25; bar(); }
    if (cur.occ >= OCC_MAX) return end(false, '城心被敵軍佔領');
    if (cur.wave >= WAVES.length && !alive().length) return end(true);
  };
  // ---- 只剩城池：魔域的地城、天下行地區、死亡迷宮都不再進得去，任何走到那裡的路都改回城池 ----
  var back = function () { G.msg('天下爭霸只在中國地圖的城池裡作戰', '#c0b090'); return C.resume(G.hero); };
  if (G.goFloor) G.goFloor = back;
  if (S.Relief) S.Relief.go = back;
  if (S.Maze) S.Maze.go = back;
  // 測試用
  Sg._skip = function (sec) { if (cur) cur.t += sec; };
  Sg._cur = function () { return cur; };
  Sg._reset = function () { if (cur) { cur.ents.forEach(function (e) { e.dead = true; e.gone = 1; e.deathT = 0.01; }); if (S.Fort) S.Fort.openGates(cur.L); } cur = null; pending = null; bar(); };
  Sg._force = function (f, tgt) { pending = { city: tgt, fac: f, at: G.time }; };
})(window.Sango);
