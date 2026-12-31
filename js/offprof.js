/*
 * 武將的職業、等級與裝備
 *   - 每位武將都有一個隨機職業（十二職業之一），決定外觀、攻擊方式（近戰／弓弩／法術）與生命、攻擊、防禦的傾向
 *   - 每位武將有自己的等級：上場或擔任軍師時，主角得到經驗，武將也一起得到經驗（最多比主角高 3 級）
 *   - 每位武將有三件裝備：武器（攻擊）、護甲（生命、防禦）、飾品（兩者都加一點）；品質越好、等級越高加成越多
 *     武將面板可以按「換裝」，把背包裡更好的裝備換給他，換下來的放回背包
 *   - 敵方武將也一樣有職業、等級、裝備（用名字算出固定的一組），算進他們的數值裡
 * 資料存在 h.offs.prof[名字] = { cls, lv, xp, gear: { weapon, armor, trinket } }
 */
(function (S) {
  'use strict';
  var G = S.G, O = S.Off;
  if (!O) return;

  // 職業 → 武將的戰鬥方式與數值傾向
  var CK = {
    berserker:    { ai: 'melee',  hp: 1.10, dmg: 1.25, def: 0.95 },
    guardian:     { ai: 'melee',  hp: 1.40, dmg: 0.90, def: 1.30 },
    ranger:       { ai: 'ranged', hp: 0.90, dmg: 1.10, def: 0.90 },
    elementalist: { ai: 'caster', hp: 0.85, dmg: 1.20, def: 0.85, elem: 'fire' },
    necro:        { ai: 'caster', hp: 0.90, dmg: 1.05, def: 0.90, elem: 'poison' },
    assassin:     { ai: 'melee',  hp: 0.90, dmg: 1.30, def: 0.90, fast: 1 },
    beastmaster:  { ai: 'melee',  hp: 1.20, dmg: 1.05, def: 1.05 },
    monk:         { ai: 'melee',  hp: 1.10, dmg: 1.10, def: 1.00, fast: 1 },
    lancer:       { ai: 'melee',  hp: 1.15, dmg: 1.15, def: 1.05, fast: 1 },
    engineer:     { ai: 'ranged', hp: 1.00, dmg: 1.05, def: 1.00 },
    qinshi:       { ai: 'caster', hp: 0.85, dmg: 1.10, def: 0.90, elem: 'light' },
    jianxian:     { ai: 'melee',  hp: 0.95, dmg: 1.25, def: 0.95, fast: 1 },
  };
  Object.keys(CK).forEach(function (k) { var c = S.CLASSES[k]; CK[k].key = k; CK[k].name = c.name; CK[k].sprite = c.sprite; CK[k].col = c.pal.a; });
  var KEYS = Object.keys(CK);
  var GSLOT = { weapon: '武器', armor: '護甲', trinket: '飾品' };
  function gslot(slot) { return slot === 'weapon' ? 'weapon' : /^(armor|helm|offhand|gloves|boots|belt)$/.test(slot) ? 'armor' : /^(amulet|ring1|ring2)$/.test(slot) ? 'trinket' : null; }
  var QT = { normal: 1, magic: 2, rare: 3, set: 3.5, unique: 4.5 };
  // 一件裝備給的加成
  function bonus(gs, q, ilvl) {
    var t = (QT[q] || 1) * (1 + (ilvl || 1) / 100), b = { hp: 0, dmg: 0, def: 0 };
    if (gs === 'weapon') b.dmg = 0.05 * t;
    else if (gs === 'armor') { b.hp = 0.05 * t; b.def = 0.03 * t; }
    else if (gs === 'trinket') { b.hp = 0.025 * t; b.dmg = 0.025 * t; }
    return b;
  }
  function score(gs, it) { if (!it) return 0; var b = bonus(gs, it.q, it.ilvl); return b.hp + b.dmg + b.def; }
  function hash(s) { var n = 2166136261; for (var i = 0; i < s.length; i++) n = Math.imul(n ^ s.charCodeAt(i), 16777619) >>> 0; return n; }
  function rollQ(r) { return r < 0.4 ? 'normal' : r < 0.8 ? 'magic' : r < 0.97 ? 'rare' : 'unique'; }
  function makeGear(gs, lv, cls) {
    var slot = gs === 'weapon' ? 'weapon' : gs === 'armor' ? 'armor' : 'amulet', q = rollQ(Math.random());
    try { return S.makeItem(lv, q, { slot: slot, cls: cls, plain: 1 }); } catch (e) { return { id: S.newId ? S.newId() : Math.random(), slot: slot, ilvl: lv, q: q, aff: [] }; }
  }
  function store() { var q = O.ensure(G.hero); q.prof = q.prof || {}; if (!q.pseed) q.pseed = (Math.random() * 1e9) | 0; return q; }
  function heroLv() { return (G.hero && G.hero.lvl) || 1; }
  // 開局時自帶的武將跟主角同級（same），之後招到的差一點
  O.profRec = function (name, same) {
    var q = store(), p = q.prof[name];
    if (!p) {
      var cls = KEYS[hash(name + '|' + q.pseed) % KEYS.length], lv = Math.max(1, heroLv() - (same ? 0 : Math.floor(Math.random() * 4)));
      p = q.prof[name] = { cls: cls, lv: lv, xp: 0, gear: {} };
      Object.keys(GSLOT).forEach(function (gs) { p.gear[gs] = makeGear(gs, lv, cls); });
    }
    return p;
  };
  function calc(cls, lv, gear) {
    var K = CK[cls], r = { cls: cls, lv: lv, K: K, gear: gear, hpMul: K.hp, dmgMul: K.dmg, defMul: K.def };
    var add = { hp: 0, dmg: 0, def: 0 };
    Object.keys(GSLOT).forEach(function (gs) { var it = gear[gs]; if (!it) return; var b = bonus(gs, it.q, it.ilvl); add.hp += b.hp; add.dmg += b.dmg; add.def += b.def; });
    r.hpMul *= 1 + add.hp; r.dmgMul *= 1 + add.dmg; r.defMul *= 1 + add.def; r.add = add;
    return r;
  }
  var foeCache = {};
  O.profile = function (name) {
    if (!G.hero || !name) return null;
    if (O.has(name)) { var p = O.profRec(name); return calc(p.cls, p.lv, p.gear); }
    // 敵方（或在野）武將：用名字算出固定的職業與裝備品質，等級跟主角一樣
    var q = store(), lv = heroLv(), k = name + '|' + lv, c = foeCache[k];
    if (!c) {
      var hsh = hash(name + '|' + q.pseed), gear = {};
      Object.keys(GSLOT).forEach(function (gs, i) { gear[gs] = { q: rollQ(((hsh >>> (i * 7)) % 100) / 100), ilvl: lv, slot: gs }; });
      c = foeCache[k] = calc(KEYS[hsh % KEYS.length], lv, gear);
    }
    return c;
  };
  O.profClass = function (name) { var p = O.profile(name); return p ? p.K.name : ''; };

  // ---- 經驗：主角得到經驗時，上場武將與軍師一起成長 ----
  var gain0 = S.gainXp;
  S.gainXp = function (x) {
    var r = gain0.apply(this, arguments);
    try {
      var q = O.ensure(G.hero), names = (q.field || []).concat(q.strat ? [q.strat] : []), cap = Math.min(99, heroLv() + 3);
      names.forEach(function (n) {
        var p = O.profRec(n), up = 0; p.xp += Math.round(x * 0.9);
        while (p.lv < cap && p.xp >= S.xpNeed(p.lv)) { p.xp -= S.xpNeed(p.lv); p.lv++; up++; }
        if (p.lv >= cap) p.xp = Math.min(p.xp, S.xpNeed(p.lv));
        if (up) {
          G.msg('★ ' + n + ' 升到 ' + p.lv + ' 級', '#c8e0a0');
          G.L && G.L.ents.forEach(function (e) { if (e.general === n && !e.dead && !e.post) { var f = Math.pow(1.03, up); e.maxHp *= f; e.hp = Math.min(e.maxHp, e.hp * f); e.dmg *= f; e.offLv = p.lv; } });
        }
      });
    } catch (err) { console.error(err); }
    return r;
  };

  // ---- 換裝：把背包裡更好的裝備換給武將 ----
  function bestInBag(gs, cur) {
    var h = G.hero, best = null, bs = score(gs, cur);
    (h.inv || []).forEach(function (it) { if (!it || it.potion || it.elixir || it.rune != null || !it.slot || gslot(it.slot) !== gs) return; var s = score(gs, it); if (s > bs + 1e-6) { bs = s; best = it; } });
    return best;
  }
  O.canGearUp = function (name) { if (!O.has(name)) return false; var p = O.profRec(name); return Object.keys(GSLOT).some(function (gs) { return !!bestInBag(gs, p.gear[gs]); }); };
  O.gearUp = function (name) {
    if (!O.has(name)) return 0;
    var h = G.hero, p = O.profRec(name), n = 0, got = [], P0 = calc(p.cls, p.lv, p.gear);
    Object.keys(GSLOT).forEach(function (gs) {
      var it = bestInBag(gs, p.gear[gs]); if (!it) return;
      var i = h.inv.indexOf(it); h.inv.splice(i, 1);
      if (p.gear[gs]) h.inv.push(p.gear[gs]);
      p.gear[gs] = it; n++; got.push(S.itemName(it));
    });
    if (n) {
      G.msg('★ ' + name + ' 換上了 ' + got.join('、'), '#d8c890');
      var P1 = calc(p.cls, p.lv, p.gear);                         // 場上的武將直接換算新數值
      G.L && G.L.ents.forEach(function (e) { if (e.general === name && !e.dead) { var fh = P1.hpMul / P0.hpMul; e.maxHp *= fh; e.hp = Math.min(e.maxHp, e.hp * fh); e.dmg *= P1.dmgMul / P0.dmgMul; e.def *= P1.defMul / P0.defMul; } });
      G.refresh && G.refresh(); G.save && G.save();
    } else G.msg(name + '：背包裡沒有比現在更好的裝備', '#c0b090');
    return n;
  };

  // ---- 武將面板的欄位 ----
  function gearHtml(gs, it) {
    if (!it) return '<i class="og none" title="' + GSLOT[gs] + '：（空）">—</i>';
    var nm = it.slot && S.itemName ? S.itemName(it) : (S.QUALITY[it.q] || S.QUALITY.normal).name + GSLOT[gs], b = bonus(gs, it.q, it.ilvl), col = S.itemColor ? S.itemColor(it) : '#ddd';
    var tip = GSLOT[gs] + '：' + nm + '（物品等級 ' + (it.ilvl || 1) + '）' + (b.dmg ? '　攻擊 +' + Math.round(b.dmg * 100) + '%' : '') + (b.hp ? '　生命 +' + Math.round(b.hp * 100) + '%' : '') + (b.def ? '　防禦 +' + Math.round(b.def * 100) + '%' : '');
    return '<i class="og" style="color:' + col + '" title="' + tip.replace(/"/g, '&quot;') + '">' + GSLOT[gs].charAt(0) + '</i>';
  }
  O.profCells = function (n) {
    var p = O.profRec(n), P = calc(p.cls, p.lv, p.gear), need = S.xpNeed ? S.xpNeed(p.lv) : 1;
    var stat = '攻擊 ×' + P.dmgMul.toFixed(2) + '　生命 ×' + P.hpMul.toFixed(2) + '　防禦 ×' + P.defMul.toFixed(2);
    return '<td title="' + CK[p.cls].name + '：' + (CK[p.cls].ai === 'melee' ? '近戰' : CK[p.cls].ai === 'ranged' ? '弓弩遠射' : '法術') + '　' + stat + '">' + CK[p.cls].name + '</td>' +
      '<td title="經驗 ' + p.xp + ' / ' + need + '">' + p.lv + '</td>' +
      '<td class="ogear">' + Object.keys(GSLOT).map(function (gs) { return gearHtml(gs, p.gear[gs]); }).join('') +
      (O.canGearUp(n) ? '<button data-gear="' + n + '" title="把背包裡更好的裝備換給他">換裝</button>' : '') + '</td>';
  };
  O.CK = CK; O.GSLOT = GSLOT; O._bonus = bonus;

  // 開局：自帶武將建立資料（跟主角同級）
  var ens0 = O.ensure;
  O.ensure = function (h) {
    var q = ens0.apply(this, arguments);
    if (q && h === G.hero && !q._profInit) { q._profInit = 1; q.prof = q.prof || {}; q.have.forEach(function (n) { if (!q.prof[n]) O.profRec(n, true); }); }
    return q;
  };
})(window.Sango);
