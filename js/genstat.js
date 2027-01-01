/*
 * 武將與主角用同一套攻防公式（積木版）
 *   武將的能力：武力、智力、體力、統率（三國志傳統四項；體力依武將固定算出）
 *   能力就是天生屬性（像主角的職業屬性）：武力×2 → 主屬性、智力×2 → 精力、體力×4 → 體力；每級 5 點大家一樣分
 *   （舊說明）每一級跟主角一樣有 5 點屬性：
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
  var GS = S.GenStat = { DMK: 1.4, HITS: 12, FOE_HP: 4, on: true, TAL: { dmg: 0.015, hp: 0.01, lead: 0.005 } };

  function hash(s) { var n = 2166136261; for (var i = 0; i < s.length; i++) n = Math.imul(n ^ s.charCodeAt(i), 16777619) >>> 0; return n; }
  // 體力：武將資料裡沒有，依武力、統率與名字固定算出（30～99）
  O.vit = function (n) { var d = O.data(n); if (d.v) return d.v; return (d.v = Math.max(30, Math.min(99, Math.round(35 + (d.w || 60) * 0.35 + (d.t || 60) * 0.15 + hash('v:' + n) % 21 - 5)))); };

  // 敵方（沒收服的）武將的固定裝備
  var foeEq = {};
  // 同職業、同部位、同品質、同等級 → 同一件（武器種類固定），標準武將也用這套
  var kitC = {}, pieceC = {};
  function kit(cls, lv, qOf) {                // 每一件依（職業、部位、品質、等級）快取：同樣條件一定是同一件
    var eq = {};
    S.SLOT_KEYS.forEach(function (sl) { var q = qOf(sl), k = cls + ':' + sl + ':' + q + ':' + lv; if (!(k in pieceC)) pieceC[k] = piece(cls, lv, sl, q); if (pieceC[k]) eq[sl] = pieceC[k]; });
    return eq;
  }
  function piece(cls, lv, sl, q, salt) {
    var r0 = Math.random, seed = (hash('kit:' + cls + ':' + sl + ':' + q + (salt ? ':' + salt : '')) % 2147483646) + 1, it = null;
    Math.random = function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    try { it = S.makeItem(lv, q, { slot: sl, cls: cls }); if (!it || !it.slot) it = null; } catch (e) { it = null; } finally { Math.random = r0; }
    return it;
  }
  GS.kit = kit;
  // 好裝備：用名字當種子抽 5 件，留最好的（武器看實際輸出、其他看價值）
  function best(cls, lv, sl, q, name, eq) {
    var top = null, tv = -1;
    for (var j = 0; j < 5; j++) {
      var it = piece(cls, lv, sl, q, name + ':' + j); if (!it) continue;
      var v;
      if (sl === 'weapon') { var hh = S.newHero(cls, 'x'); hh.lvl = lv; hh.attr = GS.attrs(lv, S.CLASSES[cls].main === 'dex', 70, 70, 70); hh.equip = Object.assign({}, eq); hh.equip.weapon = it; var st = S.heroStats(hh); v = S.CLASSES[cls] && O.CK && O.CK[cls] && O.CK[cls].ai === 'caster' ? st.ene + st.spellPct + st.dmgPct + (st.wmin + st.wmax) / 20 : (st.wmin + st.wmax) / 2 * st.aps; }
      else v = S.itemValue ? S.itemValue(it) : j;
      if (v > tv) { tv = v; top = it; }
    }
    return top;
  }
  function fakeEq(name, cls, lv, P) {
    var k = name + '|' + lv + (GS.whiteFoes ? 'w' : ''); if (foeEq[k]) return foeEq[k];
    var eq = kit(cls, lv, function (sl) { return GS.whiteFoes ? 'normal' : P && P.eq && P.eq[sl] ? P.eq[sl].q : 'normal'; });
    // 黃裝、暗金每個人不一樣（用名字當種子），白裝、藍裝同職業同一件
    if (!GS.whiteFoes && P && P.eq) Object.keys(eq).forEach(function (sl) { var q = P.eq[sl] && P.eq[sl].q; if (q === 'rare' || q === 'unique') { var it = best(cls, lv, sl, q, name, eq); if (it) eq[sl] = it; } });
    var ks = Object.keys(foeEq); if (ks.length > 400) delete foeEq[ks[0]];
    return (foeEq[k] = eq);
  }
  // 屬性：能力當「天生屬性」（像主角的職業屬性）——武力×2 進主屬性（另一個 ×0.6）、體力×4 進體力、智力×2 進精力；
  //       每級 5 點大家一樣分：主屬性 40%、體力 40%、精力 20%。所以武力 100 的武將，天生就比武力 30 的多 140 點主屬性（傷害多 140%）
  GS.attrs = function (lv, dexMain, w, z, v) {
    var pool = (lv - 1) * 5, main = 2 * w + pool * 0.4, other = 0.6 * w, vit = 4 * v + pool * 0.4, ene = 2 * z + pool * 0.2;
    return [Math.round(dexMain ? other : main), Math.round(dexMain ? main : other), Math.round(vit), Math.round(ene)];
  };
  // 算一名武將的能力表
  GS.sheet = function (name, lvOverride) {
    if (!G.hero || !name) return null;
    var P = O.profile(name); if (!P) return null;
    var d = O.data(name), cls = P.cls, lv = Math.max(1, Math.min(99, lvOverride || P.lv || G.hero.lvl)), own = O.has(name);
    var key = [name, lv, GS.whiteFoes ? 'w' : '', (G.hero.para && G.hero.para.lvl) || 0, own ? JSON.stringify(P.eq ? Object.keys(P.eq).map(function (s) { return P.eq[s] ? P.eq[s].id || P.eq[s].q : 0; }) : 0) + ptsOf(P.sk) : 'foe', G.hero.diff || 0].join('|');
    var c = GS._c[name]; if (c && c.key === key) return c.v;
    var h = S.newHero(cls, name); h.lvl = lv; h.diff = G.hero.diff || 0;
    var CL = S.CLASSES[cls], dexMain = CL.main === 'dex', w = d.w || 60, z = d.z || 60, v = O.vit(name), t = d.t || 60;
    h.attr = GS.attrs(lv, dexMain, w, z, v);
    h.equip = own ? Object.assign({}, P.eq || {}) : fakeEq(name, cls, lv, P);
    Object.keys(h.equip).forEach(function (sl) { if (h.equip[sl] && !h.equip[sl].aff) h.equip[sl] = null; });
    h.skills = Object.assign({}, P.sk || {});
    var pl = lv >= 99 && G.hero.para ? G.hero.para.lvl || 0 : 0;             // 99 級的武將：巔峰等級跟主角一樣，平均分配
    if (pl) { var keys = ['dmg', 'life', 'armor', 'res', 'crit', 'ias', 'avoid', 'main'], al = {}; keys.forEach(function (k, i) { al[k] = Math.min(50, Math.floor(pl / keys.length) + (i < pl % keys.length ? 1 : 0)); }); h.para = { lvl: pl, xp: 0, pts: 0, alloc: al }; }
    var st = S.heroStats(h);
    // 統率
    st.def = Math.round(st.def * (1 + t * 0.008));
    st.block = Math.min(60, st.block + Math.max(0, (t - 40) / 5));
    ['Fire', 'Cold', 'Light', 'Poison'].forEach(function (e) { st['res' + e] = Math.min(75, st['res' + e] + t / 4); });
    var dps = (st.wmin + st.wmax) / 2 * st.aps;
    // 技能照算，但效果壓到 0.35 次方（不然隨機的技能樹會讓同級武將差到幾十倍，蓋過能力、等級、裝備）
    var h0 = Object.assign({}, h, { skills: {} }), s0 = S.heroStats(h0), dps0 = (s0.wmin + s0.wmax) / 2 * s0.aps;
    s0.def = Math.round(s0.def * (1 + t * 0.008));
    var skF = dps0 > 0 ? Math.pow(dps / dps0, 0.35) : 1, lifeF = s0.lifeMax > 0 ? Math.pow(st.lifeMax / s0.lifeMax, 0.35) : 1;
    var spellF = Math.pow((1 + (st.ene + st.spellPct + st.dmgPct) / 100) / (1 + (s0.ene + s0.spellPct + s0.dmgPct) / 100), 0.35);
    dps = dps0 * skF; st.lifeMax = Math.round(s0.lifeMax * lifeF); st._spell = (1 + (s0.ene + s0.spellPct + s0.dmgPct) / 100) * spellF;
    var out = { name: name, lv: lv, cls: cls, w: w, z: z, v: v, t: t, st: st, h: h, s0: s0, skF: skF, lifeF: lifeF, spellF: spellF, para: pl, own: own,
                life: st.lifeMax, dps: dps, def: st.def, crit: st.crit, block: st.block, dodge: st.dodge, leech: st.leech,
                res: { fire: st.resFire, cold: st.resCold, light: st.resLight, poison: st.resPoison } };
    GS._c[name] = { key: key, v: out };
    return out;
  };
  GS._c = {};
  function ptsOf(sk) { var n = 0; for (var k in sk || {}) n += sk[k]; return n; }

  // 標準武將（能力都 70、白裝、沒技能，12 職業平均）：拿來換算「比同級標準武將強幾倍」
  var refC = {};
  GS.ref = function (lv, only) {
    var rk = lv + ':' + (only || ''); if (refC[rk]) return refC[rk];
    var r0 = Math.random, life = 0, dps = 0, spell = 0, def = 0, n = 0;
    try {
      S.CLASS_KEYS.forEach(function (cls, ci) {
        if (only && cls !== only) return;
        var seed = 31 + ci * 7919; Math.random = function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
        var h = S.newHero(cls, '標準'); h.lvl = lv; h.diff = 0; var pool = (lv - 1) * 5, dexMain = S.CLASSES[cls].main === 'dex';
        h.attr = GS.attrs(lv, dexMain, 70, 70, 70);
        h.equip = kit(cls, lv, function () { return 'normal'; });
        var st = S.heroStats(h); st.def = Math.round(st.def * (1 + 70 * 0.008)); life += st.lifeMax; dps += (st.wmin + st.wmax) / 2 * st.aps; spell += 1 + (st.ene + st.spellPct + st.dmgPct) / 100; def += st.def; n++;
      });
    } finally { Math.random = r0; }
    return (refC[rk] = { life: life / n, dps: dps / n, spell: spell / n, def: def / n });
  };
  GS.CAP = { block: 60, dodge: 40 };                 // 跟主角一樣的上限
  GS.ratio = function (name, lv) {
    var sh = GS.sheet(name, lv); if (!sh) return null; var R = GS.ref(sh.lv, sh.cls),   // 跟同職業的標準武將比（職業只改變打法，不改變強弱）
      P = O.profile(name), caster = P && P.K && P.K.ai === 'caster';
    var dm = caster ? sh.st._spell / R.spell : sh.dps / R.dps;   // 法術系看精力與法術傷害，其他看武器傷害×攻速
    // 天賦：能力的差距直接乘上去（屬性加成是加法，差距會被稀釋）——武力（法術系看智力）每高於 70 一點傷害 +1.5%；體力每點生命 +1%、統率每點 +0.5%
    var key = caster ? sh.z : sh.w, tal = Math.max(0.35, 1 + (key - 70) * GS.TAL.dmg), talH = Math.max(0.5, (1 + (sh.v - 70) * GS.TAL.hp) * (1 + (sh.t - 70) * GS.TAL.lead));
    return { sh: sh, hp: sh.life / R.life * talH, dmg: dm * tal, R: R, tal: tal, talH: talH };
  };
  // 強在哪：把傷害／生命拆成 屬性、巔峰、裝備（每一件）、技能、天賦 幾個倍率（跟同職業、同等級、白裝的標準武將比）
  var xC = {};
  GS.explain = function (name, lv) {
    var X = GS.ratio(name, lv); if (!X) return null;
    var sh = X.sh, P = O.profile(name), caster = P && P.K && P.K.ai === 'caster', t = sh.t;
    var k = name + '|' + sh.lv + '|' + (GS._c[name] && GS._c[name].key); if (xC[k]) return xC[k];
    function met(st) { return { d: caster ? 1 + (st.ene + st.spellPct + st.dmgPct) / 100 : (st.wmin + st.wmax) / 2 * st.aps, h: st.lifeMax, f: st.def * (1 + t * 0.008) }; }
    function stats(eq, para) { var hh = Object.assign({}, sh.h, { skills: {}, equip: eq, para: para }); return met(S.heroStats(hh)); }
    var white = kit(sh.cls, sh.lv, function () { return 'normal'; }), R = X.R;
    var wNo = stats(white, null), wPa = sh.h.para ? stats(white, sh.h.para) : wNo, full = stats(sh.h.equip, sh.h.para);
    var Rm = { d: caster ? R.spell : R.dps, h: R.life, f: R.def };
    function f(a, b) { return { d: a.d / Math.max(1e-9, b.d), h: a.h / Math.max(1e-9, b.h), f: a.f / Math.max(1e-9, b.f) }; }
    var items = [];
    S.SLOT_KEYS.forEach(function (sl) {
      var it = sh.h.equip[sl]; if (!it) return;
      var eq = Object.assign({}, sh.h.equip); eq[sl] = white[sl] || null;
      var m = stats(eq, sh.h.para); items.push({ slot: sl, it: it, d: full.d / Math.max(1e-9, m.d), h: full.h / Math.max(1e-9, m.h), f: full.f / Math.max(1e-9, m.f) });
    });
    var out = { X: X, sh: sh, caster: caster,
      attr: f(wNo, Rm), para: f(wPa, wNo), gear: f(full, wPa), skill: { d: caster ? sh.spellF : sh.skF, h: sh.lifeF, f: 1 },
      tal: { d: X.tal, h: X.talH, f: 1 }, total: { d: X.dmg, h: X.hp, f: sh.def / Math.max(1, R.def) }, items: items };
    var ks = Object.keys(xC); if (ks.length > 200) delete xC[ks[0]];
    return (xC[k] = out);
  };
  function gstOf(sh) { return { crit: sh.crit, block: Math.min(GS.CAP.block, sh.block), dodge: Math.min(GS.CAP.dodge, sh.dodge), leech: sh.leech }; }
  // 所有武將（敵我）共用的戰場換算：
  //   每下傷害 = 等級曲線 Bd(等級) × 他的能力表比同級標準武將強幾倍
  //   生命 = 同級標準武將打他 12 下（扣掉標準防禦的減傷）× 他的生命比標準多幾倍 → 兩個一樣強的武將互打大約 12 下
  GS.Bd = function (lv) { var sl = Math.max(1, Math.round(lv / 4)); return (3 + 1.3 * lv) * Math.pow(1.025, lv) * 2.37 * (1 + 0.12 * (sl - 1)) * GS.DMK; };
  GS.calc = function (name, lv) {
    var X = GS.ratio(name, lv); if (!X) return null;
    var L = X.sh.lv, bd = GS.Bd(L), R = X.R, red = 1 - Math.min(0.75, R.def / (R.def + 40 + L * 12));
    return { X: X, hp: GS.HITS * bd * red * X.hp, dmg: bd * X.dmg, def: X.sh.def, res: Object.assign({}, X.sh.res), gst: gstOf(X.sh), lv: L };
  };
  // 敵方武將生命 ×4：主角加上 4 名武將一起打，同級武將才不會被秒殺（傷害不變）
  function put(e, c) {
    var r = e.maxHp ? e.hp / e.maxHp : 1;
    var foeK = e.side != null && e.side !== 0 && e !== G.me ? GS.FOE_HP : 1;
    c = Object.assign({}, c, { hp: c.hp * foeK });
    e.maxHp = c.hp; e.hp = Math.max(1, c.hp * Math.min(1, r || 1)); e.dmg = c.dmg; e.def = c.def; e.res = c.res; e.gst = c.gst; e._gsX = { hp: c.X.hp, dmg: c.X.dmg }; e.lvl = c.lv;
  }
  GS.apply = function (e, name, lv) {
    if (!GS.on || !e) return;
    var c = GS.calc(name, lv); if (!c) return;
    put(e, c); e.offLv = c.lv;
  };
  var rset = null;
  function inRoster(n) { if (!rset && S.Roster && S.Roster.all && S.Roster.all.length) { rset = {}; S.Roster.all.forEach(function (x) { rset[x] = 1; }); } return !!(rset && rset[n]); }
  // 上場的武將
  var sg0 = O.spawnGen;
  O.spawnGen = function (name) { var e = sg0.apply(this, arguments); try { GS.apply(e, name); } catch (err) { console.error(err); } return e; };
  // 從名冊內部重新上場（歸隊、駐守）的武將：沒有能力表的補上
  var up0 = G.update, tq = 0;
  G.update = function (dt) {
    var r = up0.apply(this, arguments);
    try { tq -= dt || 0; if (tq <= 0 && G.L) { tq = 0.3; G.L.ents.forEach(function (e) { if (e.general && !e.dead && e.kind === 'minion' && (!e._gsX || (O.has(e.general) && O.profRec(e.general).lv !== e.offLv))) GS.apply(e, e.general); else if (e.kind === 'mon' && e.tag && !e.dead && !e.ancient && !e._gsX && e.side !== 0 && inRoster(e.tag)) GS.apply(e, e.tag, e.lvl); }); } } catch (err) { console.error(err); }   // 沒套過、或升級了；山寨頭目等有名有姓的武將也一樣
    return r;
  };
  // 換裝、配點、升級之後重算
  ['equipGen', 'unequipGen', 'gearUp', 'learnGen', 'resetGen', 'autoGen'].forEach(function (fn) {
    var f0 = O[fn]; if (!f0) return;
    O[fn] = function (name) {
      var r = f0.apply(this, arguments);
      try { GS._c[name] = null; G.L && G.L.ents.forEach(function (e) { if (e.general === name && !e.dead) GS.apply(e, name); }); } catch (err) { console.error(err); }
      return r;
    };
  });
  // 敵將：mirror 會把同名武將（已套能力表）的數值抄過來；在野武將另外換算到他自己的等級
  var E = S.Elites;
  if (E && E.mirror) {
    var mir0 = E.mirror;
    E.mirror = function (e) {
      var r = mir0.apply(this, arguments);
      try { if (e && e.tag && !e.ancient && GS.on) { var c = GS.calc(e.tag, e.wildLv || null); if (c) { put(e, c); e._gsFix = 1; } } } catch (err) { console.error(err); }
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
