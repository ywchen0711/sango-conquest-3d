/*
 * 攻城聲勢：讓攻城、守城有千軍萬馬的感覺
 *   攻打敵城：
 *     - 我軍大軍隨行（依國力 10–26 人），列隊推進到最近的敵方城門，破門後殺向城心
 *     - 兵力折損過半時，每 45 秒從進城的路上補來一批援軍
 *     - 我軍投石車轟擊敵方箭樓；敵方城頭也會投石砸我軍
 *   守城：
 *     - 敵軍在城外紮下大營（營帳、軍旗、營火）
 *     - 守軍每座城門多一隊兵駐守
 *     - 敵軍投石車持續轟擊城門與城內（地上先出現預警圈）
 *   兩邊都有：箭雨飛過城頭、戰鼓與吶喊的戰報
 */
(function (S) {
  'use strict';
  var G = S.G, C = S.Conq, Sg = S.Siege, Gn = S.Gens;
  if (!C || !Sg) return;
  var WF = S.WarFx = { on: true };
  WF.ARMY = { base: 10, max: 26, hp: 1.3, dmg: 0.55, reinfT: 45 };
  WF.LADDER = { every: [5, 8], n: 3 };
  WF.ROCK = { every: [4.5, 7], n: [3, 5], r: 1.7, wait: 1.5, dmg: 3.2 };
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
  function facColor(f) { var F = C.FACTIONS && C.FACTIONS[f]; return (F && F.color) || '#7a3a30'; }

  // ---- 兵種（用自己勢力的士兵外觀）----
  function soldierKey(f, k) { var t = 's_' + f + '_' + k; return S.MONSTERS[t] ? t : 's_neutral_' + k; }
  function troopKeys() {
    var f = C.ensure(G.hero).fac, out = [];
    [['spear', '槍兵', 'melee', 1, 1], ['shield', '盾兵', 'melee', 1.5, 0.8], ['bow', '弓兵', 'ranged', 0.7, 1], ['halb', '戟兵', 'melee', 1.1, 1.2]].forEach(function (d) {
      var M0 = S.MONSTERS[soldierKey(f, d[0])] || S.MONSTERS.s_neutral_spear || {}, key = 'army_' + d[0];
      S.MINIONS[key] = { name: '我軍' + d[1], sprite: M0.sprite || 'spearman', pal: M0.pal, ai: d[2], hp: WF.ARMY.hp * d[3], dmg: WF.ARMY.dmg * d[4], scale: 0.95 };
      out.push(key);
    });
    return out;
  }
  function troop(key, x, y, tag) {
    var lv = Math.max(1, Math.round((G.hero.lvl || 1) / 4)), fx0 = S.fx; S.fx = function () {};
    var e; try { e = S.summon({ id: 'army', minion: key, hp: 1, dmg: 1, dur: 0 }, lv, x, y); } finally { S.fx = fx0; }
    e.army = 1; e.tag = tag || null; return e;
  }

  // ================= 攻打敵城：大軍隨行 =================
  var war = null;      // { L, ents, from, n0, t, rein, obj, path, post }
  function enemyCity(L) { var q = C.ensure(G.hero); return L && L.city && q.own[L.city] !== q.fac && !(Sg.active && Sg.active()); }
  function startArmy(L, from) {
    var pw = S.Elites && S.Elites.power ? S.Elites.power() : 0, n = Math.min(WF.ARMY.max, WF.ARMY.base + pw), keys = troopKeys(), me = G.me;
    war = { L: L, ents: [], from: from, n0: n, t: 0, rein: 0, rockT: 6, ourRockT: 8, drumT: 12 };
    for (var i = 0; i < n; i++) {
      var a = i / n * Math.PI * 2, x = me.x + Math.cos(a) * (1.5 + (i % 3)), y = me.y + Math.sin(a) * (1.5 + (i % 3));
      if (L.solid(x, y)) { x = me.x; y = me.y; }
      war.ents.push(troop(keys[i % keys.length], x, y));
    }
    G.msg('★ 我軍 ' + n + ' 人隨你出征，列陣攻城！', '#a0d0a0');
    banner('大軍壓境', C.cityName(L.city) + '　我軍 ' + n + ' 人攻城');
  }
  function aliveArmy() { return war ? war.ents.filter(function (e) { return !e.dead; }) : []; }
  // 目標：最近一座還沒破的敵方城門（站在門外）；都破了就去城心
  function objective(L, c) {
    var best = null, bd = 1e9;
    (L.fortGates || []).forEach(function (g) {
      if (g.mine || g.broken || !g.ent || g.ent.dead) return;
      var d = Math.hypot(g.x - c.x, g.y - c.y); if (d < bd) { bd = d; best = g; }
    });
    if (best) {
      var cx = L.center.x, cy = L.center.y, dx = best.x - cx, dy = best.y - cy, l = Math.hypot(dx, dy) || 1;
      return { x: best.x + dx / l * 2, y: best.y + dy / l * 2, gate: best };
    }
    return { x: L.center.x + 0.5, y: L.center.y + 1.5 };
  }
  function centroid(list) { var x = 0, y = 0; list.forEach(function (e) { x += e.x; y += e.y; }); return { x: x / list.length, y: y / list.length }; }
  function armyTick(dt) {
    var L = G.L, A = aliveArmy();
    war.t += dt; war.re = (war.re || 0) - dt;
    if (war.re <= 0 && A.length) {
      war.re = 1;
      var c = centroid(A), ob = objective(L, c), d = Math.hypot(ob.x - c.x, ob.y - c.y);
      if (!war.path || war.obj && (Math.abs(war.obj.x - ob.x) > 1 || Math.abs(war.obj.y - ob.y) > 1) || (war.pathT = (war.pathT || 0) - 1) <= 0) {
        war.obj = ob; war.pathT = 6; war.path = d > 8 ? S.findPath(L, c.x, c.y, ob.x, ob.y, 9000) : null;
      }
      var tgt = ob;
      if (war.path && war.path.length && d > 8) {        // 沿著路往前推 7 格
        var k = 0; while (k < war.path.length - 1 && Math.hypot(war.path[k].x - c.x, war.path[k].y - c.y) < 7) k++;
        tgt = war.path[k];
      }
      A.forEach(function (e, i) {
        var row = Math.floor(i / 5), col = i % 5 - 2, ox = col * 1.1, oy = row * 1.1 - 1;
        var p = { x: tgt.x + ox, y: tgt.y + oy };
        if (L.solid(p.x, p.y)) p = { x: tgt.x, y: tgt.y };
        e.post = p;
      });
    }
    // 援軍
    war.rein -= dt;
    if (war.rein <= 0 && A.length < war.n0 * 0.5) {
      war.rein = WF.ARMY.reinfT;
      var g = (war.from && L.gates && L.gates[war.from]) || G.me, keys = troopKeys(), n = 6;
      for (var i = 0; i < n; i++) war.ents.push(troop(keys[i % keys.length], g.x + 0.5 + rnd(-1.5, 1.5), g.y + 0.5 + rnd(-1.5, 1.5)));
      G.msg('★ 我軍援軍 ' + n + ' 人趕到！', '#a0d0a0');
    }
    // 敵方城頭投石砸我軍；我軍投石砸敵方箭樓
    war.rockT -= dt;
    if (war.rockT <= 0) {
      war.rockT = rnd(6, 9);
      var near = A.concat([G.me]).filter(function (e) { return Math.hypot(e.x - L.center.x, e.y - L.center.y) < 22; });
      if (near.length) for (var j = 0; j < 2; j++) { var t = near[Math.floor(Math.random() * near.length)]; rock(L, t.x + rnd(-2, 2), t.y + rnd(-2, 2), 'foe'); }
    }
    war.ourRockT -= dt;
    if (war.ourRockT <= 0) {
      war.ourRockT = rnd(7, 10);
      var tw = L.ents.filter(function (e) { return !e.dead && e.fort && !e.mine && e.side !== 0 && e.fort !== 'gate'; });
      if (tw.length) { var o = tw[Math.floor(Math.random() * tw.length)]; rock(L, o.x, o.y, 'ours', o); }
    }
    drums(dt, ['我軍戰鼓擂響，將士齊聲吶喊！', '城頭箭如雨下，我軍舉盾推進！', '衝車撞門聲震天響！', '我軍投石車壓制城頭！']);
    volley(L, dt);
  }

  // ================= 守城：敵軍大營、守門兵、投石轟擊 =================
  var def = null;      // { cur, objs, rockT, drumT }
  function startDefense(cur) {
    var L = cur.L, g0 = (L.gateNear && L.gateNear[cur.src]) || L.gates[cur.src];
    def = { cur: cur, L: L, objs: [], guards: [], rockT: 5, drumT: 10, first: 1 };
    if (g0) {                                            // 敵軍大營
      var cx = L.center.x, cy = L.center.y, dx = g0.x - cx, dy = g0.y - cy, l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l;
      var bx = g0.x + ux * 4, by = g0.y + uy * 4, col = facColor(cur.fac);
      var put = function (o) { if (!L.solid(o.x, o.y)) { L.objs.push(o); def.objs.push(o); } };
      for (var i = 0; i < 6; i++) { var a = (i - 2.5) * 0.55, r = 4 + (i % 2) * 2.5; put({ kind: 'tent', x: bx + (ux * Math.cos(a) - uy * Math.sin(a)) * r, y: by + (uy * Math.cos(a) + ux * Math.sin(a)) * r, color: col, deco: 1 }); }
      for (var j = 0; j < 5; j++) put({ kind: 'wflag', x: bx - uy * (j - 2) * 2.6 - ux * 1.5, y: by + ux * (j - 2) * 2.6 - uy * 1.5, color: col, deco: 1 });
      put({ kind: 'fire', x: bx + ux, y: by + uy, deco: 1 }); put({ kind: 'fire', x: bx - uy * 3, y: by + ux * 3, deco: 1 });
      put({ kind: 'mark', name: C.facName(cur.fac) + '大營', x: bx + ux * 3, y: by + uy * 3 - 2 });
    }
    // 每座城門一隊守門兵（守城結束就撤）
    var keys = troopKeys(), n = 0;
    (L.fortGates || []).forEach(function (g) {
      if (!g.mine) return;
      var cx = L.center.x + 0.5, cy = L.center.y + 0.5, dx = cx - g.x, dy = cy - g.y, l = Math.hypot(dx, dy) || 1;
      var p = { x: g.x + dx / l * 2, y: g.y + dy / l * 2 };
      for (var k = 0; k < 3; k++) { var e = troop(keys[k === 2 ? 2 : k], p.x + rnd(-1, 1), p.y + rnd(-1, 1), '守門兵'); e.militia = 1; e.post = { x: p.x + (k - 1) * 0.9, y: p.y }; def.guards.push(e); n++; }
    });
    if (n) G.msg('各城門守軍 ' + n + ' 人就位', '#a0c8a0');
    banner('敵軍壓境', C.facName(cur.fac) + ' 大軍兵臨城下');
  }
  function endDefense() {
    if (!def) return;
    var L = def.L; L.objs = L.objs.filter(function (o) { return def.objs.indexOf(o) < 0; });
    def.guards.forEach(function (e) { if (!e.dead) { e.dead = true; e.gone = 1; e.deathT = 0.01; } });
    def = null;
  }
  function defenseTick(dt) {
    var L = def.L, cur = def.cur;
    if (cur.duel) return;                                // 單挑時兩軍停手
    def.rockT -= dt;
    if (def.rockT <= 0) {
      def.rockT = rnd(WF.ROCK.every[0], WF.ROCK.every[1]);
      if (def.first) { def.first = 0; G.msg('敵軍投石車開始轟擊！注意地上的紅圈', '#ff9070'); }
      var ours = [G.me].concat(L.ents.filter(function (e) { return !e.dead && (e.kind === 'minion' || e.fort && e.mine); }));
      var n = Math.round(rnd(WF.ROCK.n[0], WF.ROCK.n[1] + 0.99));
      for (var i = 0; i < n; i++) {
        var t = ours[Math.floor(Math.random() * ours.length)] || L.center;
        rock(L, t.x + rnd(-2.5, 2.5), t.y + rnd(-2.5, 2.5), 'foe');
      }
    }
    // 雲梯登城：撞門時不讓城內乾等，城牆邊的敵兵會陸續爬上來
    def.ladT = (def.ladT == null ? 6 : def.ladT) - dt;
    if (def.ladT <= 0) {
      def.ladT = rnd(WF.LADDER.every[0], WF.LADDER.every[1]);
      var cx = Math.floor(L.w / 2) + 0.5, cy = Math.floor(L.h / 2) + 0.5;
      var wall = Sg.alive().filter(function (e) { var c = Math.max(Math.abs(e.x - cx), Math.abs(e.y - cy)); return !e.siegeGen && !e.ramer && !e.siegeObj && c >= 8 && c < 14; });
      var up = 0;
      for (var w = 0; w < wall.length && up < WF.LADDER.n; w++) {
        var e = wall[Math.floor(Math.random() * wall.length)]; if (e._lad) continue;
        var dx = e.x - cx, dy = e.y - cy, m = Math.max(Math.abs(dx), Math.abs(dy)) || 1, k = 5.5 / m, nx = cx + dx * k, ny = cy + dy * k;
        if (L.solid(nx, ny)) continue;
        S.fx({ kind: 'line', x: e.x, y: e.y, x2: nx, y2: ny, color: '#8a6a40', dur: 0.6 });
        e.x = nx; e.y = ny; e.path = null; e.awake = true; e._lad = 1; e.sg = null; up++;
        S.fx({ kind: 'ring', x: nx, y: ny, r: 0.9, color: '#e08050', dur: 0.5 });
      }
      if (up) { def.ladN = (def.ladN || 0) + up; if (def.ladN === up || Math.random() < 0.3) G.msg('敵兵架雲梯登城！' + up + ' 人爬上城頭殺進來', '#ff9070'); }
    }
    // 一波打完就不讓你乾等：下一波 5 秒後就到
    if (cur.wave < cur.waves.length && !Sg.alive().length && cur.waves[cur.wave] - cur.t > 6) { Sg._skip(cur.waves[cur.wave] - cur.t - 5); G.msg('敵軍下一波 5 秒後殺到！', '#ffb070'); }
    drums(dt, ['敵軍戰鼓雷鳴，又一波衝鋒！', '城外喊殺聲震天！', '敵軍架起雲梯，守軍死戰！', '箭矢如蝗，城頭一片火光！', '敵將在陣前叫罵！']);
    volley(L, dt);
  }

  // ---- 投石：先出現預警圈，落下時砸傷範圍內的人、震動畫面、碎積木四濺 ----
  var rocks = [];
  function rock(L, x, y, side, tgt) {
    if (L.solid(x, y) && !tgt) { x = Math.round(x) + 0.5; y = Math.round(y) + 0.5; }
    var o = { x: x, y: y, r: WF.ROCK.r, dur: WF.ROCK.wait, col: side === 'ours' ? '#d0a040' : '#c84a2a' };
    if (Gn && Gn.tele) Gn.tele(L, o); else { L.teles = L.teles || []; o.t = 0; L.teles.push(o); }
    rocks.push({ L: L, x: x, y: y, side: side, t: WF.ROCK.wait, tgt: tgt });
  }
  function rocksTick(dt) {
    rocks = rocks.filter(function (k) {
      k.t -= dt; if (k.t > 0) return true;
      var L = k.L; if (L !== G.L) return false;
      var base = S.monDmg(L.mlvl || 1) * WF.ROCK.dmg, r = WF.ROCK.r;
      var victims = k.side === 'ours' ? L.ents.filter(function (e) { return !e.dead && e.kind === 'mon' && e.side !== 0; })
                                      : [G.me].concat(L.ents.filter(function (e) { return !e.dead && (e.kind === 'minion' || e.fort && e.mine); }));
      var src = k.side === 'ours' ? G.me : L.ents.filter(function (e) { return !e.dead && e.kind === 'mon' && e.side !== 0; })[0];
      if (src) victims.forEach(function (e) {
        if (Math.hypot(e.x - k.x, e.y - k.y) > r + (e.scale || 1) * 0.3) return;
        var pk = { phys: k.side === 'ours' ? base * (e.fort ? 8 : 2.5) : base * (e.fort ? 3 : 1) };
        S.hit(src, e, pk, { rock: 1 });
      });
      S.fx({ kind: 'ring', x: k.x, y: k.y, r: r * 1.2, color: '#a09080', dur: 0.5, fill: 1 });
      if (S.W3 && S.W3.chips && S.W3.on && S.W3.on()) S.W3.chips(k.x, k.y, ['#8a8478', '#6e685e', '#a89c88'], 12, 1.4);
      if (S.Feel && S.Feel.shake && Math.hypot(G.me.x - k.x, G.me.y - k.y) < 14) S.Feel.shake(0.22);
      S.sound && S.sound('hit', G.me);
      return false;
    });
  }
  // ---- 箭雨：一陣一陣的箭從攻方飛向城頭（只是聲勢）----
  var volT = 0;
  function volley(L, dt) {
    volT -= dt; if (volT > 0) return; volT = rnd(1.6, 2.8);
    var foes = L.ents.filter(function (e) { return !e.dead && e.kind === 'mon' && e.side !== 0 && !e.fort && Math.hypot(e.x - G.me.x, e.y - G.me.y) < 18; });
    var ours = L.ents.filter(function (e) { return !e.dead && (e.kind === 'minion' || e.fort && e.mine) && Math.hypot(e.x - G.me.x, e.y - G.me.y) < 18; });
    var src = foes.length ? foes : [], dst = ours.length ? ours : [G.me];
    if (!src.length) return;
    var s = src[Math.floor(Math.random() * src.length)], d = dst[Math.floor(Math.random() * dst.length)];
    for (var i = 0; i < 6; i++) {
      var ox = rnd(-1.6, 1.6), oy = rnd(-1.6, 1.6);
      var tx = d.x + ox * 1.5 + rnd(-1, 1), ty = d.y + oy * 1.5 + rnd(-1, 1), dl = Math.hypot(tx - s.x - ox, ty - s.y - oy);
      S.fx({ kind: 'line', arrow: 1, x: s.x + ox, y: s.y + oy, x2: tx, y2: ty, color: '#d8c8a0', dur: Math.max(0.3, dl / 20) + i * 0.05 });
    }
  }
  var drumT = 14;
  function drums(dt, lines) { drumT -= dt; if (drumT > 0) return; drumT = rnd(16, 26); G.msg('〔戰報〕' + lines[Math.floor(Math.random() * lines.length)], '#e0b080'); }
  var banT = 0;
  function banner(t, sub) {
    var el = document.getElementById('siegebanner');
    if (!el) { el = document.createElement('div'); el.id = 'siegebanner'; document.body.appendChild(el); }
    el.innerHTML = '<b>' + t + '</b><small>' + sub + '</small>'; el.style.display = 'block';
    clearTimeout(banT); banT = setTimeout(function () { el.style.display = 'none'; }, 3200);
  }

  // ---- 掛鉤 ----
  var go0 = C.go;
  C.go = function (id, from) {
    if (war) { war.ents.forEach(function (e) { if (!e.dead) { e.dead = true; e.gone = 1; e.deathT = 0.01; } }); war = null; }
    endDefense();
    var r = go0.apply(this, arguments);
    // 攻城只由主角與上場武將去打：不再有隨行大軍與「大軍壓境」橫幅（WF.armyOn = true 可以打開）
    try { if (WF.on && WF.armyOn && G.L && enemyCity(G.L)) startArmy(G.L, from); } catch (err) { console.error(err); }
    return r;
  };
  var upd0 = G.update;
  G.update = function (dt) {
    upd0.apply(this, arguments);
    if (!WF.on || !G.L || !G.me) return;
    try {
      var cur = Sg._cur && Sg._cur();
      if (cur && cur.mode && cur.L === G.L) { if (!def || def.cur !== cur) { endDefense(); startDefense(cur); } defenseTick(dt); }
      else if (def) endDefense();
      if (war) {
        var q = C.ensure(G.hero);
        if (war.L !== G.L) war = null;
        else if (q.own[war.L.city] === q.fac) {                 // 城破了：大軍進城駐紮，跟著你
          war.ents.forEach(function (e) { e.post = null; e.army = 0; e.dead = true; e.gone = 1; e.deathT = 0.3; });
          G.msg('我軍入城安民，大軍各自歸營', '#a0d0a0'); war = null;
        } else armyTick(dt);
      }
      rocksTick(dt);
    } catch (err) { console.error(err); }
  };
  // 守城狀態列上的一行提示：現在在等什麼、敵人在做什麼、你可以做什麼
  var SIDE = { n: '北', s: '南', w: '西', e: '東' };
  Sg.barExtra = function (cur) {
    var L = cur.L;
    if (!cur.mode) return '請選擇：死守城池／出城迎戰（' + Math.max(0, Math.ceil(cur.choiceT)) + ' 秒後自動死守）';
    if (cur.duel) return '';
    var A = Sg.alive(), tx = [];
    var inn = A.filter(function (e) { return Sg.inside(L, e); });
    if (inn.length) tx.push('敵軍 ' + inn.length + ' 人已殺進城內，快去迎擊！');
    var ram = (L.fortGates || []).filter(function (g) { return g.mine && !g.broken && A.some(function (e) { return Math.hypot(e.x - g.x, e.y - g.y) < 2.8; }); });
    if (ram.length) tx.push('敵軍正在撞' + ram.map(function (g) { return SIDE[g.side] + '門'; }).join('、') + '！點門邊的熱油鍋潑油');
    else if (A.length && !inn.length) tx.push('敵軍正向城門推進，城樓箭雨迎擊中');
    if (cur.wave < cur.waves.length) tx.push('第 ' + (cur.wave + 1) + ' 波 ' + Math.max(0, Math.ceil(cur.waves[cur.wave] - cur.t)) + ' 秒後到');
    else if (A.length) tx.push('擊退全部 ' + A.length + ' 名敵軍就守住了！');
    return tx.join('　');
  };
  WF._war = function () { return war; };
  WF._def = function () { return def; };
})(window.Sango);
