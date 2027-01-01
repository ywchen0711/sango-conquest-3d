/*
 * 隨你成長的武將（積木版）
 *   敵方的名將（武力或統率 85 以上）與各城太守，數值跟著主角成長：
 *   拿「跟主角同等級、同樣配點、全身都穿白色普通裝備」的主角當基準，
 *     生命 = 基準主角打他要花的時間（太守 30 秒、名將 18 秒）
 *     攻擊 = 每下打掉基準主角生命的 11%（太守）／ 9%（名將）——實際受到的傷害還會被你的防禦、抗性、格擋減掉
 *   所以升級、配點不會讓你把他們甩開；只有比白裝更好的裝備（攻擊、生命、防禦、抗性）才會讓你越打越輕鬆
 *   只會往上調（比原本弱時才套用）；15 級開始慢慢套用、35 級完全套用，前期的平衡不變
 */
(function (S) {
  'use strict';
  var G = S.G, E = S.Elites, O = S.Off;
  if (!E || !E.mirror) return;
  var GR = S.Growth = { on: !(S.GenStat && S.GenStat.on),   // 武將共用同一套公式後就不用另外成長（強度只看等級、巔峰、裝備）
     T: { lord: 30, star: 18 }, HIT: { lord: 0.11, star: 0.09 }, SKILL: 2, PARTY: 1.5 };

  // 基準主角：同等級、同配點、同技能，全身白裝（每升一級或配點改變才重算）
  var cache = { k: null, v: null };
  GR.ref = function (h) {
    h = h || G.hero; if (!h) return null;
    var k = [h.cls, h.lvl, (h.attr || []).join(','), JSON.stringify(h.skills || {}).length, h.diff || 0].join('|');
    if (cache.k === k) return cache.v;
    var r0 = Math.random, n = 6, dps = 0, life = 0, def = 0;
    try {
      for (var t = 0; t < n; t++) {                                 // 白裝取 6 套的平均（武器種類差很多），固定種子，每次算出來一樣
        var seed = 7 + t * 7919; Math.random = function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
        var fake = Object.assign({}, h, { equip: {} });
        S.SLOT_KEYS.forEach(function (sl) { try { var it = S.makeItem(h.lvl, 'normal', { slot: sl, cls: h.cls, plain: 1 }); if (it && it.slot) fake.equip[sl] = it; } catch (e) {} });
        var st = S.heroStats(fake);
        dps += (st.wmin + st.wmax) / 2 * st.aps; life += st.lifeMax; def += st.def;
      }
    } finally { Math.random = r0; }
    dps = dps / n * GR.SKILL * GR.PARTY; life /= n; def /= n;
    // 太守一下打掉基準主角（白裝防禦減傷後）的 HIT%：先把白裝的減傷算回去
    var red = 1 - Math.min(0.75, def / (def + 40 + h.lvl * 12));
    cache = { k: k, v: { dps: dps, life: life / red, def: def } };
    return cache.v;
  };
  // 哪些武將會成長：太守；名將（武或統 85 以上）
  GR.kind = function (e) {
    if (e.cityBoss) return 'lord';
    var n = e.tag || e.general; if (!n || !O || !O.data) return null;
    var d = O.data(n); return d && ((d.w || 0) >= 85 || (d.t || 0) >= 85) ? 'star' : null;
  };
  GR.apply = function (e) {
    if (!GR.on || !e || e._grow || e.side === 0 || e.dead) return;
    var kd = GR.kind(e), R = GR.ref(); if (!kd || !R) return;
    e._grow = kd;
    var lvF = e.wildLv && G.hero ? S.monHp(e.wildLv) / S.monHp(G.hero.lvl) : 1;          // 在野武將：另外依他自己的隨機等級換算
    var dmF = e.wildLv && G.hero ? S.monDmg(e.wildLv) / S.monDmg(G.hero.lvl) : 1;
    var hp = R.dps * GR.T[kd] * (e.wildLv ? 1 : 1), dmg = R.life * GR.HIT[kd];
    if (e.wildLv) { hp *= lvF; dmg *= dmF; }
    var g = Math.max(0, Math.min(1, ((G.hero.lvl || 1) - 15) / 20));       // 15 級以後才慢慢開始（35 級全套用），前期平衡不變
    if (!g) { e._grow = 0; return; }
    hp = e.maxHp + Math.max(0, hp - e.maxHp) * g; dmg = e.dmg + Math.max(0, dmg - e.dmg) * g;
    var r = e.maxHp ? e.hp / e.maxHp : 1;
    if (hp > e.maxHp) { e.maxHp = hp; e.hp = Math.max(1, hp * r); }
    if (dmg > e.dmg) e.dmg = dmg;
    if (e.def < R.def * 1.2 * g) e.def = R.def * 1.2 * g;
    if (e.name && e.name.indexOf('【成長】') < 0) e.name = '【成長】' + e.name;
  };
  // 敵將套完「同名武將數值」之後再看要不要成長
  var mir0 = E.mirror;
  E.mirror = function (e) { var r = mir0.apply(this, arguments); try { GR.apply(e); } catch (err) { console.error(err); } return r; };
  // 太守不一定走 mirror：定時掃一次
  var up0 = G.update, t0 = 0;
  G.update = function (dt) {
    var r = up0.apply(this, arguments);
    try { t0 -= dt || 0; if (t0 <= 0 && G.L && G.L.city) { t0 = 0.5; G.L.ents.forEach(function (e) { if (e.kind === 'mon' && !e._grow && (e.cityBoss || e.roamGen || e.deputy || e.siegeGen) && !e.dead) GR.apply(e); }); } } catch (err) { console.error(err); }
    return r;
  };
})(window.Sango);
