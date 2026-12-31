/*
 * 野戰更難＋遊擊敵將：
 *   - 城池地圖上的一般小兵加強（生命、攻擊），守城戰的敵軍另有自己的強度，不重複加
 *   - 敵城地圖上會隨機出現一到三名「遊擊將」：從該勢力名冊抽出、在城外巡邏的菁英武將，
 *     有名將招式，打倒有賞金與好裝備，還有機會招降；偶爾會遇到在野武將（打贏有機會收服）
 *   - 我軍城池偶爾也會有敵軍遊擊將來騷擾
 */
(function (S) {
  'use strict';
  var G = S.G, C = S.Conq, O = S.Off, Ro = S.Roster;
  if (!C || !O || !Ro) return;
  var E = S.Elites = {};
  // 難度（測試與調整用）
  E.HARD = { hp: 3, dmg: 2.5, genHp: 3.2, genDmg: 1.3 };   // 小兵血量、攻擊是原本的兩倍
  E.mirrorOn = true;                                        // 敵將數值 = 我方同名武將的數值
  // 敵將：照我方武將的公式算（跟主角等級、武將的武力統率連動），血量、攻擊、防禦都一樣
  E.mirror = function (e) {
    var O = S.Off, G = S.G; if (!O || !O.spawnGen || !e.tag || e._mir) return;
    e._mir = 1; e._pw = 1; e._hard = 1;
    var L = G.L, fx0 = S.fx; S.fx = function () {};
    try {
      var t = O.spawnGen(e.tag);
      var k = L.ents.indexOf(t); if (k >= 0) L.ents.splice(k, 1);
      var r = e.maxHp ? e.hp / e.maxHp : 1;
      e.maxHp = t.maxHp; e.hp = Math.max(1, e.maxHp * r); e.dmg = t.dmg; e.def = Math.max(e.def || 0, t.def);
      if (t.res) { e.res = e.res || {}; for (var q in t.res) e.res[q] = Math.max(e.res[q] || 0, t.res[q]); }
    } catch (err) { console.error(err); }
    S.fx = fx0;
  };
  function isFoeGen(e) { return !e.dead && e.kind === 'mon' && e.side !== 0 && (e.cityBoss || e.deputy || e.siegeGen || e.roamGen); }
  E.mirrorAll = function (L) { if (!E.mirrorOn || !L) return; L.ents.forEach(function (e) { if (!e._mir && isFoeGen(e)) E.mirror(e); }); };
  var rnd = function (a, b) { return a + Math.random() * (b - a); };
  var pick = function (a) { return a[Math.floor(Math.random() * a.length)]; };
  function hero() { var c = S.Siege && S.Siege.ctl && S.Siege.ctl(); return c ? c.real : G.hero; }
  // 走得到的格子：敵城城門關著時，從城中心算會把城外全算成走不到，所以從玩家的位置算
  function field(L) { if (!L._roamF || L._roamFT !== L.fortGates) { L._roamF = G.me ? L.dist(Math.floor(G.me.x), Math.floor(G.me.y)) : L.reach; L._roamFT = L.fortGates; } return L._roamF; }
  function free(L, x, y) { var i = Math.floor(y) * L.w + Math.floor(x), f = field(L); return x > 1 && y > 1 && x < L.w - 1 && y < L.h - 1 && L.walk(i) && !L.solid(x, y) && (!f || f[i] >= 0); }

  // ---- 一般小兵加強 ----
  E.on = true;
  // 國力加成：我軍每多佔一座城，敵軍（小兵、副將、遊擊將、守城來犯的敵軍）生命 +5%、攻擊 +3%（太守另有自己的加成）
  E.POW = { hp: 0.05, dmg: 0.03, hpMax: 3, dmgMax: 2 };
  E.power = function () { var h = hero(); return h && h.conq && C.power ? C.power(h) : 0; };
  E.powMul = function () { var p = E.power(); return { hp: Math.min(E.POW.hpMax, 1 + p * E.POW.hp), dmg: Math.min(E.POW.dmgMax, 1 + p * E.POW.dmg) }; };
  function empower(L) {
    var m = E.powMul(); if (m.hp <= 1 && m.dmg <= 1) return;
    L.ents.forEach(function (e) {
      if (e._pw || e.kind !== 'mon' || e.dead || e.side === 0) return;
      e._pw = 1;
      if (e.fort || e.siegeObj || e.npcOff || e.cityBoss || e.sideBoss) return;
      e.maxHp *= m.hp; e.hp *= m.hp; e.dmg *= m.dmg;
    });
  }
  E.lvF = function (L) { return 1 + Math.max(0, ((L && L.mlvl) || 1) - 35) * 0.02; };   // 35 級後每級 +2% 生命（攻擊開根號）
  function harden(L) {
    if (!E.on || S.Siege && S.Siege.active && S.Siege.active()) return;
    L.ents.forEach(function (e) {
      if (e._hard || e.kind !== 'mon' || e.dead || e.side === 0) return;
      e._hard = 1;
      if (e.fort || e.siegeObj || e.siege || e.roamGen || e.npcOff || e.deputy || e.sideBoss || e.cityBoss || e.boss || e.unique || e.titan || !e.speed) return;
      var lf = E.lvF(L);                                     // 高等級時裝備、技能成長比等級快：敵人也再硬一點
      e.maxHp *= E.HARD.hp * lf; e.hp *= E.HARD.hp * lf; e.dmg *= E.HARD.dmg * Math.sqrt(lf);
    });
  }

  // ---- 遊擊將 ----
  var KIND = { gen: 'halb', cav: 'hcav', bow: 'hbow', str: 'strat', man: 'rattan' };
  function soldierType(f, kind) { var ff = S.MONSTERS['s_' + f + '_spear'] ? f : 'neutral'; return S.MONSTERS['s_' + ff + '_' + kind] ? 's_' + ff + '_' + kind : S.MONSTERS['s_' + ff + '_halb'] ? 's_' + ff + '_halb' : 's_' + ff + '_spear'; }
  function spotFar(L, near) {
    var cx = L.w / 2, cy = L.h / 2, me = G.me;
    for (var k = 0; k < 400; k++) {
      var x = Math.floor(rnd(3, L.w - 3)) + 0.5, y = Math.floor(rnd(3, L.h - 3)) + 0.5;
      if (k < 200 ? !free(L, x, y) : !(L.walk(Math.floor(y) * L.w + Math.floor(x)) && !L.solid(x, y))) continue;   // 主角在城內（城門關著）時，後半段只看地面
      if (Math.max(Math.abs(x - cx), Math.abs(y - cy)) < 11) continue;            // 不在城內
      if (me && Math.hypot(x - me.x, y - me.y) < (near ? 10 : 18)) continue;      // 不要一進城就撞上
      return { x: x, y: y };
    }
    return null;
  }
  E.spawn = function (L, name, owner, wanderer) {
    var p = spotFar(L); if (!p) return null;
    var d = O.data(name), f = wanderer ? 'neutral' : owner;
    var e = S.spawnMonster(L, soldierType(f, KIND[d.type] || 'halb'), p.x, p.y, { mlvl: (L.mlvl || 1) + 2, elite: 'champion' });
    if (!e) return null;
    var pw = 1 + Math.max(0, (d.w || 70) - 70) / 60;
    e.maxHp *= E.HARD.genHp * (0.9 + (d.t || 70) / 150); e.hp = e.maxHp; e.dmg *= E.HARD.genDmg * pw; e.def = (e.def || 0) * 1.3 + 10;
    e.scale = 1.22; e.speed = Math.max(e.speed || 3, 3.3); e._hard = 1;
    e.roamGen = 1; e.tag = name; e.sgCd = 3; e.sgGuard = 0; e.sgMoves = S.Gens ? S.Gens.movesOf(name) : ['slam']; e.talkName = name; e.awake = false; e.roamTo = null;
    if (wanderer) { e.wanderer = 1; e.name = '在野武將・' + name; e.cityBoss = 0; e.deputy = null; e.roamLead = 1; }
    else { e.name = C.facName(owner) + '遊擊將・' + name; e.deputy = name; e.depOwner = owner; }
    // 親兵：兩三名小兵跟著遊擊將
    for (var i = 0; i < 2 + Math.floor(Math.random() * 2); i++) {
      var g = S.spawnMonster(L, soldierType(f, pick(['spear', 'halb', 'bow', 'shield'])), p.x + rnd(-1.2, 1.2), p.y + rnd(-1.2, 1.2), { mlvl: L.mlvl || 1 });
      if (g) { g.roamGuard = e; g.awake = false; }
    }
    return e;
  };
  E.populate = function (L) {
    if (!E.on || E.roam === false || !L || !L.city || L.roamDone || (S.Siege && S.Siege.active && S.Siege.active())) return;
    L.roamDone = 1; L._roamF = null;
    var h = hero(), q = C.ensure(h), owner = q.own[L.city], mine = owner === q.fac;
    var out = [];
    if (mine) {                                                   // 我軍城池：偶爾有鄰近敵軍來騷擾
      var foes = C.ADJ[L.city].map(function (n) { return q.own[n]; }).filter(function (f) { return f !== q.fac && f !== 'neutral' && (!C.atkOk || C.atkOk(f, q.fac)); });
      if (foes.length && Math.random() < (E.raidP != null ? E.raidP : 0.2)) { var ff = pick(foes); out.push([pick(roamPool(ff, L.city)) || null, ff]); }
    } else {
      var lv = C.lvl(h, L.city), n = Math.min(5, 1 + (lv >= 25 ? 1 : 0) + (Math.random() < 0.35 ? 1 : 0) + Math.floor(E.power() / 6));   // 國力越大，遊擊將越多
      var pool = roamPool(owner, L.city).sort(function () { return Math.random() - 0.5; });
      for (var i = 0; i < n && i < pool.length; i++) out.push([pool[i], owner]);
    }
    if (Math.random() < (E.wanderP != null ? E.wanderP : 0.3)) {   // 在野武將
      var w = (O.WANDER || []).filter(function (n) { return !O.has(n); });
      if (w.length) out.push([pick(w), 'neutral', 1]);
    }
    var made = [];
    out.forEach(function (o) { if (!o[0]) return; var e = E.spawn(L, o[0], o[1], o[2]); if (e) made.push(e); });
    if (made.length) G.msg('斥候回報：' + made.map(function (e) { return e.wanderer ? '在野武將 ' + e.tag : e.tag; }).join('、') + ' 在城外出沒' + (mine ? '（敵軍騷擾我軍城池！）' : ''), '#ffb070');
    return made;
  };
  // 名冊裡沒在守城的武將才會出來遊擊
  function roamPool(owner, id) {
    var g = Ro.garrison(owner, id, 9), main = C.general(owner, id);
    return Ro.available(owner).filter(function (n) { return n !== main && g.indexOf(n) < 0; });
  }
  // 巡邏：沒發現敵人時在附近遊走；親兵跟著
  function patrol(L, dt) {
    L.ents.forEach(function (e) {
      if (e.dead || e.kind !== 'mon') return;
      if (e.roamGuard) {
        var ld = e.roamGuard;
        if (ld.awake && !ld.dead) e.awake = true;
        if (!e.awake && !ld.dead && Math.hypot(ld.x - e.x, ld.y - e.y) > 2.2 && S.moveToward) S.moveToward(L, e, ld.x, ld.y, e.speed * 0.9, dt);
        return;
      }
      if (!e.roamGen || e.awake) return;
      if (e.has && e.has('stun')) return;
      if (!e.roamTo || Math.hypot(e.roamTo.x - e.x, e.roamTo.y - e.y) < 0.8 || (e.roamT = (e.roamT || 0) - dt) < -12) {
        e.roamT = 0;
        for (var k = 0; k < 12; k++) { var x = e.x + rnd(-7, 7), y = e.y + rnd(-7, 7); if (free(L, x, y)) { e.roamTo = { x: x, y: y }; break; } }
      }
      if (e.roamTo && S.moveToward) S.moveToward(L, e, e.roamTo.x, e.roamTo.y, e.speed * 0.55, dt);
    });
  }
  // 打倒遊擊將：賞金、好裝備；在野武將有機會收服（敵軍遊擊將的招降走副將那一套）
  function rewards(L) {
    L.ents.forEach(function (e) {
      if (!e.roamGen || !e.dead || e.roamDone) return; e.roamDone = 1;
      var h = G.hero, g = Math.round(80 * (1 + (L.mlvl || 1) / 10)); h.gold += g;
      if (G.me) S.dropItem(L, e.x, e.y, S.makeItem((L.mlvl || 1) + 2, S.rollQuality((G.st.mf || 0) + 120, 2.5), { cls: h.cls }));
      G.msg('★ 擊敗' + (e.wanderer ? '在野武將 ' : '遊擊將 ') + e.tag + '！賞金 ' + g + ' 金', '#ffd070');
      if (e.wanderer && !O.has(e.tag) && G.hero === hero()) {
        if (Math.random() < (E.recruitP != null ? E.recruitP : 0.4)) O.recruit(e.tag, ' 心服口服，願意追隨');
        else G.msg(e.tag + '：「今日技不如人，後會有期！」', '#c0a080');
      }
      L.ents.forEach(function (o) { if (o.roamGuard === e && !o.dead) { o.fearT = 4; o.roamGuard = null; } });
    });
  }

  // 天下地圖標題與進城訊息：顯示敵軍強化
  var html0 = C.mapHtml;
  C.mapHtml = function () {
    var s = html0.apply(this, arguments), m = E.powMul();
    if (m.hp <= 1) return s;
    return s.replace(/(國力加成：敵城 \+\d+ 級)/, '$1・敵軍生命 +' + Math.round((m.hp - 1) * 100) + '%、攻擊 +' + Math.round((m.dmg - 1) * 100) + '%');
  };
  var go0 = C.go;
  C.go = function () {
    var r = go0.apply(this, arguments);
    if (G.L && G.L.city) {
      try { E.populate(G.L); E.mirrorAll(G.L); harden(G.L); if (E.on) empower(G.L); } catch (err) { console.error(err); }   // 一進城就套用，不等下一次檢查
      var m = E.powMul(); if (m.hp > 1 && G.hero && G.hero.conq && G.hero.conq.own[G.L.city] !== G.hero.conq.fac) G.msg('我軍勢大，敵軍嚴陣以待：生命 +' + Math.round((m.hp - 1) * 100) + '%、攻擊 +' + Math.round((m.dmg - 1) * 100) + '%', '#e0a080');
    }
    return r;
  };
  var upd0 = G.update, t0 = 0;
  G.update = function (dt) {
    upd0.apply(this, arguments);
    var L = G.L; if (!L || !L.city || !G.me) return;
    t0 -= dt; if (t0 <= 0) { t0 = 0.25; E.mirrorAll(L); harden(L); if (E.on) empower(L); rewards(L); }
    patrol(L, dt);
  };
})(window.Sango);
