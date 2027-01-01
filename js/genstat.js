/*
 * 武將與主角用同一套攻防公式（積木版）
 *   武將的能力：武力、智力、體力、統率（三國志傳統四項；體力依武將固定算出）
 *   每一級跟主角一樣有 5 點屬性，按武將的能力比例分配：
 *     武力 → 主屬性（力量或敏捷，看職業）　智力 → 精力　體力 → 體力
 *   統率 → 防禦 +0.8%／點、格擋 +（統率−40）÷5 %、所有抗性 +統率÷4
 *   再加上他身上的裝備（詞綴全部算：致命一擊、格擋、抗性、吸血……）與學到的被動技能，
 *   用主角的 heroStats 算出生命、傷害、防禦、致命、格擋、閃避、抗性、吸血
 *   打鬥時：打到武將，一樣會擲閃避與格擋；武將出手一樣會擲致命一擊（兩倍傷害）、吸血
 *   敵方武將沒有真的裝備：依名字固定抽一套（品質看他的裝備運）
 */
(function (S) {
  'use strict';
  var G = S.G, O = S.Off;
  if (!O || !O.profile) return;
  var GS = S.GenStat = { HPK: 1.45, DMK: 1.4, on: true };

  function hash(s) { var n = 2166136261; for (var i = 0; i < s.length; i++) n = Math.imul(n ^ s.charCodeAt(i), 16777619) >>> 0; return n; }
  // 體力：武將資料裡沒有，依武力、統率與名字固定算出（30～99）
  O.vit = function (n) { var d = O.data(n); if (d.v) return d.v; return (d.v = Math.max(30, Math.min(99, Math.round(35 + (d.w || 60) * 0.35 + (d.t || 60) * 0.15 + hash('v:' + n) % 21 - 5)))); };

  // 敵方（沒收服的）武將的固定裝備
  var foeEq = {};
  function fakeEq(name, cls, lv, P) {
    var k = name + '|' + lv; if (foeEq[k]) return foeEq[k];
    var r0 = Math.random, seed = (hash('eq:' + name) % 2147483646) + 1, eq = {};
    Math.random = function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    try {
      S.SLOT_KEYS.forEach(function (sl) {
        var q = P && P.eq && P.eq[sl] ? P.eq[sl].q : (Math.random() < 0.5 ? 'normal' : 'magic');
        try { var it = S.makeItem(lv, q, { slot: sl, cls: cls }); if (it && it.slot) eq[sl] = it; } catch (e) {}
      });
    } finally { Math.random = r0; }
    var ks = Object.keys(foeEq); if (ks.length > 400) delete foeEq[ks[0]];
    return (foeEq[k] = eq);
  }
  // 算一名武將的能力表
  GS.sheet = function (name, lvOverride) {
    if (!G.hero || !name) return null;
    var P = O.profile(name); if (!P) return null;
    var d = O.data(name), cls = P.cls, lv = Math.max(1, Math.min(99, lvOverride || P.lv || G.hero.lvl)), own = O.has(name);
    var key = [name, lv, own ? JSON.stringify(P.eq ? Object.keys(P.eq).map(function (s) { return P.eq[s] ? P.eq[s].id || P.eq[s].q : 0; }) : 0) + ptsOf(P.sk) : 'foe', G.hero.diff || 0].join('|');
    var c = GS._c[name]; if (c && c.key === key) return c.v;
    var h = S.newHero(cls, name); h.lvl = lv; h.diff = G.hero.diff || 0;
    var CL = S.CLASSES[cls], dexMain = CL.main === 'dex', w = d.w || 60, z = d.z || 60, v = O.vit(name), t = d.t || 60;
    var pool = (lv - 1) * 5, wt = [dexMain ? w * 0.3 : w, dexMain ? w : w * 0.3, v, z], sum = wt[0] + wt[1] + wt[2] + wt[3];
    h.attr = wt.map(function (x) { return Math.floor(pool * x / sum); });
    h.equip = own ? Object.assign({}, P.eq || {}) : fakeEq(name, cls, lv, P);
    Object.keys(h.equip).forEach(function (sl) { if (h.equip[sl] && !h.equip[sl].aff) h.equip[sl] = null; });
    h.skills = Object.assign({}, P.sk || {});
    var st = S.heroStats(h);
    // 統率
    st.def = Math.round(st.def * (1 + t * 0.008));
    st.block = Math.min(60, st.block + Math.max(0, (t - 40) / 5));
    ['Fire', 'Cold', 'Light', 'Poison'].forEach(function (e) { st['res' + e] = Math.min(75, st['res' + e] + t / 4); });
    var dps = (st.wmin + st.wmax) / 2 * st.aps;
    var out = { name: name, lv: lv, cls: cls, w: w, z: z, v: v, t: t, st: st,
                life: st.lifeMax, dps: dps, def: st.def, crit: st.crit, block: st.block, dodge: st.dodge, leech: st.leech,
                res: { fire: st.resFire, cold: st.resCold, light: st.resLight, poison: st.resPoison } };
    GS._c[name] = { key: key, v: out };
    return out;
  };
  GS._c = {};
  function ptsOf(sk) { var n = 0; for (var k in sk || {}) n += sk[k]; return n; }

  // 標準武將（能力都 70、白裝、沒技能，12 職業平均）：拿來換算「比同級標準武將強幾倍」
  var refC = {};
  GS.ref = function (lv) {
    if (refC[lv]) return refC[lv];
    var r0 = Math.random, life = 0, dps = 0, spell = 0, n = 0;
    try {
      S.CLASS_KEYS.forEach(function (cls, ci) {
        var seed = 31 + ci * 7919; Math.random = function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
        var h = S.newHero(cls, '標準'); h.lvl = lv; h.diff = 0; var pool = (lv - 1) * 5, dexMain = S.CLASSES[cls].main === 'dex';
        var wt = [dexMain ? 21 : 70, dexMain ? 70 : 21, 70, 70], sum = 231; h.attr = wt.map(function (x) { return Math.floor(pool * x / sum); });
        h.equip = {}; S.SLOT_KEYS.forEach(function (sl) { try { var it = S.makeItem(lv, 'normal', { slot: sl, cls: cls, plain: 1 }); if (it && it.slot) h.equip[sl] = it; } catch (e) {} });
        var st = S.heroStats(h); life += st.lifeMax; dps += (st.wmin + st.wmax) / 2 * st.aps; spell += 1 + (st.ene + st.spellPct + st.dmgPct) / 100; n++;
      });
    } finally { Math.random = r0; }
    return (refC[lv] = { life: life / n, dps: dps / n, spell: spell / n });
  };
  GS.CAP = { block: 35, dodge: 25 };
  GS.ratio = function (name, lv) {
    var sh = GS.sheet(name, lv); if (!sh) return null; var R = GS.ref(sh.lv), P = O.profile(name), caster = P && P.K && P.K.ai === 'caster';
    var dm = caster ? (1 + (sh.st.ene + sh.st.spellPct + sh.st.dmgPct) / 100) / R.spell : sh.dps / R.dps;   // 法術系看精力與法術傷害，其他看武器傷害×攻速
    // 超過標準的部分壓一下（神裝不會變成幾十倍）：傷害取 0.55 次方、生命取 0.8 次方
    var hp = sh.life / R.life; hp = hp > 1 ? Math.pow(hp, 0.8) : hp; dm = dm > 1 ? Math.pow(dm, 0.55) : dm;
    return { sh: sh, hp: hp, dmg: dm };
  };
  function gstOf(sh) { return { crit: sh.crit, block: Math.min(GS.CAP.block, sh.block), dodge: Math.min(GS.CAP.dodge, sh.dodge), leech: sh.leech }; }
  // 套到場上的實體：e 目前的生命／傷害是舊公式的「同級標準值」× 職業裝備倍率；換成 同級標準值 × 能力表倍率
  GS.apply = function (e, name) {
    if (!GS.on || !e) return;
    var X = GS.ratio(name); if (!X) return;
    var d = O.data(name), P = O.profile(name), caster = P && P.K && P.K.ai === 'caster';
    var hpP = (2 + d.t / 25) * (P ? P.hpMul : 1), dmP = (caster ? 0.6 + d.z / 60 : 0.7 + d.w / 45) * (P ? P.dmgMul : 1);
    var r = e.maxHp ? e.hp / e.maxHp : 1, baseHp = e.maxHp / hpP * 5, baseDm = e.dmg / dmP * 2.37;      // 換回「統率 75、武力 75 的標準武將」
    e.maxHp = baseHp * X.hp * GS.HPK; e.hp = Math.max(1, e.maxHp * Math.min(1, r || 1));
    e.dmg = baseDm * X.dmg * GS.DMK; e.def = X.sh.def; e.res = Object.assign({}, X.sh.res);
    e.gst = gstOf(X.sh); e.offLv = X.sh.lv; e._gsX = { hp: X.hp, dmg: X.dmg };
  };
  // 上場的武將
  var sg0 = O.spawnGen;
  O.spawnGen = function (name) { var e = sg0.apply(this, arguments); try { GS.apply(e, name); } catch (err) { console.error(err); } return e; };
  // 從名冊內部重新上場（歸隊、駐守）的武將：沒有能力表的補上
  var up0 = G.update, tq = 0;
  G.update = function (dt) {
    var r = up0.apply(this, arguments);
    try { tq -= dt || 0; if (tq <= 0 && G.L) { tq = 0.3; G.L.ents.forEach(function (e) { if (e.general && !e._gsX && !e.dead && e.kind === 'minion') GS.apply(e, e.general); }); } } catch (err) { console.error(err); }
    return r;
  };
  // 換裝、配點、升級之後重算
  ['equipGen', 'unequipGen', 'gearUp', 'learnGen', 'resetGen', 'autoGen'].forEach(function (fn) {
    var f0 = O[fn]; if (!f0) return;
    O[fn] = function (name) {
      var r = f0.apply(this, arguments);
      try { GS._c[name] = null; G.L && G.L.ents.forEach(function (e) { if (e.general === name && !e.dead && e._gsX) { var X = GS.ratio(name), fh = X.hp / e._gsX.hp, fd = X.dmg / e._gsX.dmg; e.maxHp *= fh; e.hp = Math.min(e.maxHp, e.hp * fh); e.dmg *= fd; e.def = X.sh.def; e.res = Object.assign({}, X.sh.res); e.gst = gstOf(X.sh); e._gsX = { hp: X.hp, dmg: X.dmg }; } }); } catch (err) { console.error(err); }
      return r;
    };
  });
  // 敵將：mirror 會把同名武將（已套能力表）的數值抄過來；在野武將另外換算到他自己的等級
  var E = S.Elites;
  if (E && E.mirror) {
    var mir0 = E.mirror;
    E.mirror = function (e) {
      var r = mir0.apply(this, arguments);
      try {
        if (e && e.tag && !e.ancient && GS.on) {
          var hl = G.hero.lvl, lv = e.wildLv || hl, X = GS.ratio(e.tag, lv), X0 = lv !== hl ? GS.ratio(e.tag, hl) : X;
          if (X) { var fh = X.hp / X0.hp, fd = X.dmg / X0.dmg; e.maxHp *= fh; e.hp = Math.min(e.maxHp, e.hp * fh); e.dmg *= fd; e.def = X.sh.def; e.res = Object.assign({}, X.sh.res); e.gst = gstOf(X.sh); }
        }
      } catch (err) { console.error(err); }
      return r;
    };
  }

  // ---- 打鬥：武將一樣擲閃避、格擋、致命一擊、吸血 ----
  var hit0 = S.hit;
  S.hit = function (src, t, pk, o) {
    o = o || {};
    if (t && t.gst && !t.dead && (o.melee || o.ranged)) {
      var g = t.gst;
      if (Math.random() * 100 < g.dodge) { S.text(t, '閃避', '#c0c0ff'); return 0; }
      if (Math.random() * 100 < g.block) { S.text(t, '格擋', '#c0c0c0'); t.blockT = 0.2; return 0; }
    }
    if (src && src.gst && src !== G.me) {
      var o2 = Object.assign({}, o);
      if (o2.crit == null) o2.crit = src.gst.crit;
      if (o.melee || o.ranged) o2.leech = (o2.leech || 0) + (src.gst.leech || 0);
      o = o2;
    }
    return hit0.call(this, src, t, pk, o);
  };
})(window.Sango);
