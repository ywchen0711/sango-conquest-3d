/*
 * 天下大勢：每過一個月（攻下一城或在城裡待滿六分鐘），天下會發生事件。
 * 饑荒、瘟疫（敵城好打但賞賜少）、黃巾再起（城池被亂軍奪走）、增兵築城（難打但賞賜多）、
 * 名將來投、豐收、流寇襲擾我軍城池、敵軍集結（預告兩個月後攻打我軍某城）。
 * 事件存在 h.conq.events；天下地圖的城名上會掛小標籤，地圖下方列出目前的天下大勢。
 */
(function (S) {
  'use strict';
  var G = S.G, C = S.Conq, O = S.Off, A = S.Assault;
  if (!C) return;
  var Rm = S.Realm = {};
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }

  var EV = {
    famine:  { name: '饑荒', tag: '饑', col: '#c09050', months: 3, enemy: 1, desc: '守軍斷糧：士氣只有 60，太守體力下降，但賞金減半' },
    plague:  { name: '瘟疫', tag: '疫', col: '#80a060', months: 3, enemy: 1, desc: '城中疫病：太守生命 −25%，士氣 80' },
    rebels:  { name: '黃巾再起', tag: '亂', col: '#c8b040', months: 4, desc: '亂軍佔城：等級 +3，賞金 ×1.6' },
    fortify: { name: '增兵築城', tag: '固', col: '#9090a8', months: 4, enemy: 1, desc: '守軍增援：等級 +2，多一面帥旗，賞金 ×1.5' },
    bandits: { name: '流寇襲擾', tag: '寇', col: '#b06050', months: 3, mine: 1, desc: '流寇在我軍城中作亂：回去剿滅可得賞金與寶物' },
    muster:  { name: '敵軍集結', tag: '急', col: '#d05040', months: 2, mine: 1, desc: '敵軍正在集結，兩個月後來攻' },
  };
  Rm.EV = EV;
  function q() { return G.hero && C.ensure(G.hero); }
  function list() { var Q = q(); if (!Q) return []; Q.events = (Q.events || []).filter(function (e) { return e.until >= Q.month; }); return Q.events; }
  Rm.at = function (city, k) { return list().filter(function (e) { return e.city === city && (!k || e.k === k); })[0] || null; };
  Rm.list = list;
  function news(txt, col) { G.msg('【天下大勢】' + txt, col || '#e8d0a0'); }
  function banner(a, b) {
    var el = document.getElementById('siegebanner');
    if (!el) { el = document.createElement('div'); el.id = 'siegebanner'; document.body.appendChild(el); }
    el.innerHTML = '<b>' + a + '</b><small>' + b + '</small>'; el.style.display = 'block';
    clearTimeout(el._t); el._t = setTimeout(function () { el.style.display = 'none'; }, 3200);
  }
  function add(k, city, extra) {
    var Q = q(); if (Rm.at(city)) return null;
    var e = Object.assign({ k: k, city: city, until: Q.month + EV[k].months }, extra || {});
    Q.events.push(e); return e;
  }
  function caps() { var c = {}; Object.keys(C.FACTIONS).forEach(function (f) { c[C.FACTIONS[f].cap] = 1; }); return c; }

  // 每個月擲一次事件
  Rm.roll = function (force) {
    var Q = q(); if (!Q) return; list();
    var here = G.L && G.L.city, cp = caps();
    var mine = C.mine(G.hero), enemy = Object.keys(Q.own).filter(function (k) { return Q.own[k] !== Q.fac && k !== here; });
    var front = enemy.filter(function (k) { return C.ADJ[k].some(function (n) { return Q.own[n] === Q.fac; }); });
    var n = force ? 1 : (Math.random() < 0.65 ? 1 : 0) + (Math.random() < 0.2 ? 1 : 0);
    for (var i = 0; i < n; i++) {
      var r = force && typeof force === 'string' ? force : pick(['famine', 'plague', 'rebels', 'fortify', 'bandits', 'muster', 'defect', 'harvest', 'famine', 'fortify']);
      var c, f;
      if (r === 'famine' || r === 'plague' || r === 'fortify') {
        c = pick(front.length && Math.random() < 0.7 ? front : enemy); if (!c) continue;
        if (add(r, c)) news(C.cityName(c) + '（' + C.facName(Q.own[c]) + '）' + EV[r].name + '：' + EV[r].desc, EV[r].col);
      } else if (r === 'rebels') {
        var pool = enemy.filter(function (k) { return !cp[k] && Q.own[k] !== 'neutral'; }); c = pick(pool); if (!c) continue;
        var prev = Q.own[c]; Q.own[c] = 'neutral';
        if (add('rebels', c, { prev: prev })) news('黃巾再起！亂軍奪下了 ' + C.facName(prev) + ' 的 ' + C.cityName(c) + '（' + EV.rebels.desc + '）', EV.rebels.col);
      } else if (r === 'bandits') {
        c = pick(mine.filter(function (k) { return k !== here; })); if (!c) continue;
        if (add('bandits', c)) news('流寇在我軍的 ' + C.cityName(c) + ' 作亂！回城剿滅可得賞金', EV.bandits.col);
      } else if (r === 'muster') {
        if (mine.length < 2) continue;
        var tg = mine.filter(function (k) { return k !== here && C.ADJ[k].some(function (n) { return Q.own[n] !== Q.fac && Q.own[n] !== 'neutral'; }); });
        c = pick(tg); if (!c) continue;
        var atk = C.ADJ[c].map(function (n) { return Q.own[n]; }).filter(function (o) { return o !== Q.fac && o !== 'neutral'; });
        f = pick(atk);
        if (add('muster', c, { fac: f, due: Q.month + 2 })) { news(C.facName(f) + ' 在 ' + C.cityName(c) + ' 附近集結大軍，預計兩個月後來攻！', EV.muster.col); banner('敵軍集結：' + C.cityName(c), C.facName(f) + '・兩個月後來攻'); }
      } else if (r === 'defect') {
        var facs = Object.keys(C.FACTIONS).filter(function (k) { return k !== Q.fac && Object.keys(Q.own).some(function (c2) { return Q.own[c2] === k; }); });
        f = pick(facs); if (!f || !O) continue;
        var who = C.facOf(f).gens.filter(function (g) { return !O.has(g); });
        var fled = (Q.fled || []).filter(function (g) { return !O.has(g); });
        var nm = fled.length && Math.random() < 0.5 ? pick(fled) : pick(who); if (!nm) continue;
        if (O.recruit(nm, fled.indexOf(nm) >= 0 ? ' 回心轉意，前來投效' : ' 不滿' + C.facOf(f).lord + '，率部投奔我軍')) news(nm + ' 投奔我軍！', '#ffd890');
      } else if (r === 'harvest') {
        if (!mine.length) continue;
        var g = 120 + mine.length * 40 + (G.hero.lvl || 1) * 8; G.hero.gold += g;
        news('我軍各城豐收，徵得軍資 ' + g + ' 金', '#e0c060');
      }
    }
    // 到期：敵軍集結 → 來攻
    Q.events.forEach(function (e) {
      if (e.k === 'muster' && !e.fired && Q.month >= e.due && Q.own[e.city] === Q.fac) {
        e.fired = 1; e.until = Q.month;
        if (C.siegeHook && C.siegeHook(e.fac, e.city)) return;
        news(C.facName(e.fac) + ' 進攻 ' + C.cityName(e.city) + '，被' + (C.defBy ? C.defBy(e.city) : '我軍') + '擊退', '#a0c8a0');
      }
    });
    list();
  };
  var ai0 = C.aiTurn;
  C.aiTurn = function (h) { var r = ai0.apply(this, arguments); try { Rm.roll(); } catch (e) { console.warn(e); } return r; };

  // 等級
  var lvl0 = C.lvl;
  C.lvl = function (h, id) { var v = lvl0.apply(this, arguments); var e = h && h.conq && (h.conq.events || []).filter(function (x) { return x.city === id && x.until >= h.conq.month; })[0]; return v + (e ? e.k === 'rebels' ? 3 : e.k === 'fortify' ? 2 : 0 : 0); };

  // 攻城：士氣、帥旗、太守體力、賞金
  if (A) {
    var spawn0 = A.spawn;
    A.spawn = function (L) {
      var first = L.assault && !L.assault.spawned;
      var r = spawn0.apply(this, arguments);
      var as = L.assault, e = first && as && as.enemy ? Rm.at(L.city) : null;
      if (e) {
        if (e.k === 'famine') { as.morale = 60; as.goldMul = 0.5; }
        if (e.k === 'plague') { as.morale = 80; as.bossMul = 0.75; }
        if (e.k === 'famine') as.bossMul = 0.85;
        if (e.k === 'rebels') as.goldMul = 1.6;
        if (e.k === 'fortify') { as.goldMul = 1.5; var cx = Math.floor(L.w / 2), cy = Math.floor(L.h / 2); if (A.spawnObj) { var b = A.spawnObj(L, 'banner', cx + 0.5, cy + 6.5); if (b) as.objs.push(b); } }
        G.msg('【' + EV[e.k].name + '】' + EV[e.k].desc, EV[e.k].col);
        A.hud && A.hud();
      }
      return r;
    };
  }
  // 金幣倍率：攻下時領的軍資與戰功賞金
  var cap0 = C.capture;
  C.capture = function (id) {
    var h = G.hero, g0 = h ? h.gold : 0, L = G.L, as = L && L.city === id ? L.assault : null, ev = Rm.at(id);
    var r = cap0.apply(this, arguments);
    var mul = as && as.goldMul ? as.goldMul : ev && ev.k === 'rebels' ? 1.6 : 1;
    if (h && mul !== 1 && h.gold > g0) { var d = Math.round((h.gold - g0) * (mul - 1)); h.gold += d; G.msg((d > 0 ? '【' + EV[ev ? ev.k : 'rebels'].name + '】額外賞金 +' : '【饑荒】城中無糧，賞金減少 ') + Math.abs(d) + ' 金', '#e0c060'); }
    if (ev && ev.k !== 'muster' && ev.k !== 'bandits') ev.until = -1;
    // 拒絕投降的武將記下來，之後可能回心轉意
    return r;
  };
  var msg0 = G.msg;
  G.msg = function (t) { var m = /^(.+) 拒絕投降，逃走了$/.exec(t || ''); if (m && G.hero && G.hero.conq) { var Q = G.hero.conq; Q.fled = (Q.fled || []).concat([m[1]]).slice(-12); } return msg0.apply(this, arguments); };

  // 每幀：太守體力、流寇
  var up0 = G.update;
  G.update = function (dt) {
    up0(dt);
    var L = G.L; if (!L || !L.city || !G.hero || !G.hero.conq) return;
    var as = L.assault;
    if (as && as.bossMul) L.ents.forEach(function (e) { if (e.cityBoss && e.cityNamed && !e.rmApplied && !e.dead) { e.rmApplied = 1; e.maxHp *= as.bossMul; e.hp = Math.min(e.hp, e.maxHp); } });
    var Q = G.hero.conq;
    if (Q.own[L.city] === Q.fac && !L.rmBandits) {
      var ev = Rm.at(L.city, 'bandits'); L.rmBandits = 1;
      if (ev) {
        var cx = Math.floor(L.w / 2), cy = Math.floor(L.h / 2), n = 0, lv = C.lvl(G.hero, L.city) + 2;
        [[-6, 4], [6, 4], [0, 8]].forEach(function (p, i) {
          var x = cx + p[0] + 0.5, y = cy + p[1] + 0.5; if (L.solid(x, y)) return;
          for (var k = 0; k < 4; k++) { var m = S.spawnMonster(L, 'brigand', x + (k % 2) - 0.5, y + (k >> 1) - 0.5, { mlvl: lv, elite: k === 0 ? 'champion' : null }); if (m) { m.rmBandit = 1; m.awake = true; n++; } }
        });
        L.rmBand = n; G.msg('【流寇襲擾】城中有 ' + n + ' 名流寇作亂，剿滅他們！', EV.bandits.col);
      }
    }
    if (L.rmBand > 0 && !L.ents.some(function (e) { return e.rmBandit && !e.dead; })) {
      L.rmBand = 0; var ev2 = Rm.at(L.city, 'bandits'); if (ev2) ev2.until = -1;
      var g = 150 + C.lvl(G.hero, L.city) * 30; G.hero.gold += g;
      S.dropItem(L, G.me.x, G.me.y + 0.8, S.makeItem(L.mlvl + 2, S.rollQuality(G.st.mf + 100, 2.5), { cls: G.hero.cls }));
      G.msg('★ 流寇剿滅！百姓獻上 ' + g + ' 金與一件寶物', '#ffd890'); G.save && G.save();
    }
  };
  // 換城時重新判斷流寇
  var go0 = C.go;
  C.go = function () { var r = go0.apply(this, arguments); if (G.L) G.L.rmBandits = 0; return r; };

  // 天下地圖：城名標籤與大勢列表
  C.cityBadge = function (k) { var e = Rm.at(k); return e ? '<i class="rmb" style="background:' + EV[e.k].col + '" title="' + EV[e.k].name + '：' + EV[e.k].desc + '">' + EV[e.k].tag + '</i>' : ''; };
  var html0 = C.mapHtml;
  C.mapHtml = function () {
    var s = html0.apply(this, arguments), L = list().filter(function (e) { return !S.State || S.State.known(e.city); }), Q = q();
    if (!L.length) return s;
    var li = L.map(function (e) { var left = e.k === 'muster' ? '（' + Math.max(0, e.due - Q.month) + ' 個月後來攻）' : '（剩 ' + (e.until - Q.month + 1) + ' 個月）'; return '<li><i class="rmb" style="background:' + EV[e.k].col + '">' + EV[e.k].tag + '</i>' + C.cityName(e.city) + '・' + EV[e.k].name + '：' + EV[e.k].desc + left + '</li>'; }).join('');
    return s.replace('<p class="hint">', '<ul class="rmlist"><b>天下大勢</b>' + li + '</ul><p class="hint">');
  };
})(window.Sango);
