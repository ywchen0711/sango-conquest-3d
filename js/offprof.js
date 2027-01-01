/*
 * 武將的職業、等級、裝備與技能
 *   - 每位武將都有一個隨機職業（十二職業之一），決定外觀、攻擊方式（近戰／弓弩／法術）與生命、攻擊、防禦的傾向
 *   - 每位武將有自己的等級：上場或擔任軍師時，主角得到經驗，武將也一起得到經驗（最多比主角高 3 級）
 *   - 裝備：跟主角一樣的十個部位。每件依品質與物品等級加攻擊／生命／防禦（各部位加的東西不同）
 *   - 技能：每升一級 2 點，學自己職業的技能樹（跟主角同一套：20 棵樹、每棵 5 招、需要等級 1/6/12/18/26、要先學前一招）
 *       被動技能照技能本身的數值換算（傷害%、生命%、防禦%……），主動技能每點加攻擊（輔助類加生命與防禦）
 *       預設升級時自動配點；在武將詳細頁可以自己點、重置、或一鍵自動配點
 *   - 武將面板（F）按「詳細」打開：看裝備與技能、從背包換裝、卸下、配技能點
 *   - 敵方武將也一樣有職業、等級、裝備與技能（用名字算出固定的一組），算進他們的數值裡
 * 資料存在 h.offs.prof[名字] = { cls, lv, xp, eq: { 部位: 物品 }, sk: { 技能id: 等級 }, auto }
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

  // ---- 裝備：十個部位，每件的加成 = 部位基本值 × 品質 × (1 + 物品等級/100) ----
  var SLOTS = S.SLOT_KEYS.slice();
  var SB = {
    weapon: { dmg: .05 }, offhand: { hp: .02, def: .02 }, helm: { hp: .02, def: .015 }, armor: { hp: .04, def: .03 },
    gloves: { dmg: .015, hp: .01 }, boots: { hp: .015, def: .01 }, belt: { hp: .02 }, amulet: { dmg: .02, hp: .015 },
    ring1: { dmg: .02 }, ring2: { dmg: .02 },
  };
  var QT = { normal: 1, magic: 2, rare: 3, set: 3.5, unique: 4.5 };
  function bonus(slot, q, ilvl) {
    var t = (QT[q] || 1) * (1 + (ilvl || 1) / 100), B = SB[slot] || {};
    return { hp: (B.hp || 0) * t, dmg: (B.dmg || 0) * t, def: (B.def || 0) * t };
  }
  function score(slot, it) { if (!it) return 0; var b = bonus(slot, it.q, it.ilvl); return b.hp + b.dmg + b.def; }
  function fits(slot, it) { return it && it.slot && !it.potion && !it.elixir && it.rune == null && (it.slot === slot || slot === 'ring2' && it.slot === 'ring1'); }

  // ---- 技能 ----
  var OFFENSE = { melee: 1, spin: 1, dash: 1, nova: 1, bolt: 1, shot: 1, area: 1, curse: 1, trap: 1 };
  function skCalc(sk) {                       // 學到的技能 → 攻擊、生命、防禦加成
    var r = { dmg: 0, hp: 0, def: 0 };
    Object.keys(sk || {}).forEach(function (id) {
      var n = sk[id], K = S.SKILLS[id]; if (!n || !K) return;
      if (K.type === 'passive' && K.stats) {
        var s = K.stats;
        for (var k in s) {
          var v = s[k] * n;
          if (k === 'dmgPct' || k === 'wdmgPct' || k === 'spellPct') r.dmg += v * 0.003;
          else if (/^(fire|cold|light|poison)Pct$/.test(k)) r.dmg += v * 0.0015;
          else if (k === 'crit' || k === 'ias') r.dmg += v * 0.004;
          else if (k === 'str' || k === 'dex' || k === 'ene') r.dmg += v * 0.002;
          else if (k === 'lifePct') r.hp += v * 0.003;
          else if (k === 'vit') r.hp += v * 0.002;
          else if (k === 'life') r.hp += v * 0.0005;
          else if (k === 'defPct') r.def += v * 0.003;
          else if (k === 'def') r.def += v * 0.0003;
          else if (k === 'resAll' || k === 'block' || k === 'dodge') r.def += v * 0.003;
          else if (/^res/.test(k)) r.def += v * 0.0008;
        }
      } else if (OFFENSE[K.type]) r.dmg += n * 0.008;
      else { r.hp += n * 0.006; r.def += n * 0.006; }
    });
    return r;
  }
  function ptsTotal(lv) { return (lv - 1) * (S.SKILL_PER_LVL || 2) + 1; }
  function ptsUsed(sk) { var n = 0; for (var k in sk || {}) n += sk[k] || 0; return n; }
  function canLearn(p, id) {
    var K = S.SKILLS[id]; if (!K || K.cls !== p.cls || p.lv < K.req) return false;
    if ((p.sk[id] || 0) >= S.SKILL_MAX) return false;
    if (K.pre && !p.sk[K.pre]) return false;
    return ptsUsed(p.sk) < ptsTotal(p.lv);
  }
  function hash(s) { var n = 2166136261; for (var i = 0; i < s.length; i++) n = Math.imul(n ^ s.charCodeAt(i), 16777619) >>> 0; return n; }
  // 自動配點：每位武將偏好三棵樹（依名字固定），往深處學；偏好的樹學不了就學別的
  function autoAlloc(p, name) {
    var ids = S.CLASS_SKILLS[p.cls] || [], nt = S.CLASSES[p.cls].trees.length, h = hash(name || 'x'), fav = [h % nt, (h >>> 8) % nt, (h >>> 16) % nt];
    var guard = 0;
    while (ptsUsed(p.sk) < ptsTotal(p.lv) && guard++ < 400) {
      var c = ids.filter(function (id) { return canLearn(p, id); }); if (!c.length) break;
      var pick = function (list) { return list.sort(function (a, b) { var A = S.SKILLS[a], B = S.SKILLS[b]; return (B.tier - A.tier) || ((p.sk[a] || 0) - (p.sk[b] || 0)); })[0]; };
      var f = c.filter(function (id) { return fav.indexOf(S.SKILLS[id].tree) >= 0; });
      var id = pick(f.length ? f : c);
      p.sk[id] = (p.sk[id] || 0) + 1;
    }
  }

  function makeGear(slot, lv, cls) {
    var q = Math.random() < 0.4 ? 'normal' : Math.random() < 0.67 ? 'magic' : Math.random() < 0.9 ? 'rare' : 'unique';
    try { return S.makeItem(lv, q, { slot: slot, cls: cls, plain: 1 }); } catch (e) { return { id: S.newId ? S.newId() : Math.random(), slot: slot, ilvl: lv, q: q, aff: [] }; }
  }
  function store() { var q = O.ensure(G.hero); q.prof = q.prof || {}; if (!q.pseed) q.pseed = (Math.random() * 1e9) | 0; return q; }
  function heroLv() { return (G.hero && G.hero.lvl) || 1; }
  function migrate(p, name) {                     // 舊存檔：三件裝備 → 十個部位；沒有技能就自動配
    if (!p.eq) { p.eq = {}; var g = p.gear || {}; if (g.weapon) p.eq.weapon = g.weapon; if (g.armor) p.eq.armor = g.armor; if (g.trinket) p.eq.amulet = g.trinket; delete p.gear; }
    if (!p.sk) { p.sk = {}; p.auto = true; }
    if (p.auto == null) p.auto = true;
    if (p.auto) autoAlloc(p, name);
    return p;
  }
  // 職業：隨機，但看能力挑合適的——智力明顯比武力高的走法術系，其他走近戰／弓弩
  var CASTERS = KEYS.filter(function (k) { return CK[k].ai === 'caster'; }), FIGHTERS = KEYS.filter(function (k) { return CK[k].ai !== 'caster'; });
  function pickCls(name, hs) { var d = O.data(name), list = (d.z || 0) > (d.w || 0) + 10 ? CASTERS : FIGHTERS; return list[hs % list.length]; }
  // same：開局自帶的武將跟主角同級；之後招到的差一點
  O.profRec = function (name, same) {
    var q = store(), p = q.prof[name];
    if (!p) {
      var cls = pickCls(name, hash(name + '|' + q.pseed)), lv = Math.max(1, heroLv() - (same ? 0 : Math.floor(Math.random() * 4)));
      p = q.prof[name] = { cls: cls, lv: lv, xp: 0, eq: {}, sk: {}, auto: true };
      ['weapon', 'armor', 'amulet'].forEach(function (s) { p.eq[s] = makeGear(s, lv, cls); });
    }
    return migrate(p, name);
  };
  function calc(cls, lv, eq, sk) {
    var K = CK[cls], add = { hp: 0, dmg: 0, def: 0 };
    SLOTS.forEach(function (s) { var it = eq[s]; if (!it) return; var b = bonus(s, it.q, it.ilvl); add.hp += b.hp; add.dmg += b.dmg; add.def += b.def; });
    var ks = skCalc(sk);
    return { cls: cls, lv: lv, K: K, eq: eq, sk: sk, add: add, ks: ks,
             hpMul: K.hp * (1 + add.hp) * (1 + ks.hp), dmgMul: K.dmg * (1 + add.dmg) * (1 + ks.dmg), defMul: K.def * (1 + add.def) * (1 + ks.def) };
  }
  var foeCache = {};
  O.FOE_SLOTS = ['weapon', 'offhand', 'helm', 'armor', 'gloves', 'belt', 'boots', 'amulet', 'ring1', 'ring2'];
  O.profile = function (name) {
    if (!G.hero || !name) return null;
    if (O.has(name)) { var p = O.profRec(name); return calc(p.cls, p.lv, p.eq, p.sk); }
    // 敵方（或在野）武將：用名字算出固定的職業、裝備品質與技能，等級跟主角一樣
    var q = store(), lv = heroLv(), k = name + '|' + lv, c = foeCache[k];
    if (!c) {
      var hs = hash(name + '|' + q.pseed), cls = pickCls(name, hs), eq = {};
      ['weapon', 'armor', 'amulet', 'helm', 'gloves'].forEach(function (s, i) { var r = ((hs >>> (i * 5)) % 100) / 100; eq[s] = { q: r < 0.4 ? 'normal' : r < 0.8 ? 'magic' : r < 0.97 ? 'rare' : 'unique', ilvl: lv, slot: s }; });
      // 好裝備：隨機的好武器（黃裝 18%、暗金 7%）；少數人全身好裝（6% 全身黃裝以上、2% 全身暗金）
      var g = hash('gear:' + name + '|' + q.pseed), r1 = (g % 1000) / 1000, r2 = ((g >>> 10) % 1000) / 1000, tagG = null;
      if (r1 < 0.02) { tagG = 'unique'; O.FOE_SLOTS.forEach(function (s) { eq[s] = { q: 'unique', ilvl: lv, slot: s }; }); }
      else if (r1 < 0.08) { tagG = 'full'; O.FOE_SLOTS.forEach(function (s, i) { eq[s] = { q: ((g >>> (i + 3)) % 10) < 3 ? 'unique' : 'rare', ilvl: lv, slot: s }; }); }
      else { eq.weapon = { q: r2 < 0.40 ? 'normal' : r2 < 0.75 ? 'magic' : r2 < 0.93 ? 'rare' : 'unique', ilvl: lv, slot: 'weapon' }; if (eq.weapon.q === 'unique' || eq.weapon.q === 'rare') tagG = 'weapon'; }
      var fp = { cls: cls, lv: lv, sk: {} }; autoAlloc(fp, name);
      c = foeCache[k] = calc(cls, lv, eq, fp.sk); c.gearTag = tagG;
    }
    return c;
  };
  O.profClass = function (name) { var p = O.profile(name); return p ? p.K.name : ''; };

  // 場上的武將：數值變了直接換算（不用重新上場）
  function liveUpdate(name, P0, P1) {
    G.L && G.L.ents.forEach(function (e) {
      if (e.general !== name || e.dead) return;
      var fh = P1.hpMul / P0.hpMul; e.maxHp *= fh; e.hp = Math.min(e.maxHp, e.hp * fh);
      e.dmg *= P1.dmgMul / P0.dmgMul; e.def *= P1.defMul / P0.defMul; e.offLv = P1.lv;
    });
  }
  function change(name, fn) {
    var p = O.profRec(name), P0 = calc(p.cls, p.lv, Object.assign({}, p.eq), Object.assign({}, p.sk));
    var r = fn(p);
    liveUpdate(name, P0, calc(p.cls, p.lv, p.eq, p.sk));
    G.refresh && G.refresh(); G.save && G.save();
    return r;
  }

  // ---- 經驗：主角得到經驗時，上場武將與軍師一起成長 ----
  var gain0 = S.gainXp;
  S.gainXp = function (x) {
    var r = gain0.apply(this, arguments);
    try {
      var q = O.ensure(G.hero), names = (q.field || []).concat(q.strat ? [q.strat] : []), cap = Math.min(99, heroLv() + 3);
      names.forEach(function (n) {
        var p = O.profRec(n); p.xp += Math.round(x * 0.9);
        if (p.lv >= cap || p.xp < S.xpNeed(p.lv)) { if (p.lv >= cap) p.xp = Math.min(p.xp, S.xpNeed(p.lv)); return; }
        change(n, function (p) {
          var up = 0; while (p.lv < cap && p.xp >= S.xpNeed(p.lv)) { p.xp -= S.xpNeed(p.lv); p.lv++; up++; }
          if (p.auto) autoAlloc(p, n);
          G.msg('★ ' + n + ' 升到 ' + p.lv + ' 級' + (p.auto ? '' : '（有 ' + (ptsTotal(p.lv) - ptsUsed(p.sk)) + ' 點技能點可以配）'), '#c8e0a0');
          G.L && G.L.ents.forEach(function (e) { if (e.general === n && !e.dead) { var f = Math.pow(1.03, up); e.maxHp *= f; e.hp = Math.min(e.maxHp, e.hp * f); e.dmg *= f; } });
        });
      });
    } catch (err) { console.error(err); }
    return r;
  };

  // ---- 換裝 ----
  function bestInBag(slot, cur) {
    var best = null, bs = score(slot, cur);
    (G.hero.inv || []).forEach(function (it) { if (!fits(slot, it)) return; var s = score(slot, it); if (s > bs + 1e-6) { bs = s; best = it; } });
    return best;
  }
  O.canGearUp = function (name) { if (!O.has(name)) return false; var p = O.profRec(name); return SLOTS.some(function (s) { return !!bestInBag(s, p.eq[s]); }); };
  O.equipGen = function (name, slot, it) {                      // 把背包裡的 it 穿到 slot（舊的回背包）
    if (!O.has(name) || !fits(slot, it)) return false;
    var h = G.hero, i = h.inv.indexOf(it); if (i < 0) return false;
    return change(name, function (p) { h.inv.splice(i, 1); if (p.eq[slot]) h.inv.push(p.eq[slot]); p.eq[slot] = it; return true; });
  };
  O.unequipGen = function (name, slot) {
    if (!O.has(name)) return false; var h = G.hero, p = O.profRec(name);
    if (!p.eq[slot]) return false;
    if (h.inv.length >= (G.api && G.api.INV_MAX || 999)) { G.msg('背包滿了，卸不下來', '#e0a080'); return false; }
    return change(name, function (p) { h.inv.push(p.eq[slot]); p.eq[slot] = null; return true; });
  };
  O.gearUp = function (name) {
    if (!O.has(name)) return 0;
    var got = [];
    change(name, function (p) {
      SLOTS.forEach(function (s) { var it = bestInBag(s, p.eq[s]); if (!it) return; var h = G.hero; h.inv.splice(h.inv.indexOf(it), 1); if (p.eq[s]) h.inv.push(p.eq[s]); p.eq[s] = it; got.push(S.itemName(it)); });
    });
    if (got.length) G.msg('★ ' + name + ' 換上了 ' + got.join('、'), '#d8c890'); else G.msg(name + '：背包裡沒有比現在更好的裝備', '#c0b090');
    return got.length;
  };
  // ---- 技能點 ----
  O.learnGen = function (name, id) { if (!O.has(name)) return false; var p = O.profRec(name); if (!canLearn(p, id)) return false; return change(name, function (p) { p.sk[id] = (p.sk[id] || 0) + 1; return true; }); };
  O.resetGen = function (name) { if (!O.has(name)) return false; return change(name, function (p) { p.sk = {}; p.auto = false; return true; }); };
  O.autoGen = function (name, on) { if (!O.has(name)) return false; return change(name, function (p) { if (on != null) p.auto = !!on; autoAlloc(p, name); return true; }); };
  O.genPts = function (name) { var p = O.profRec(name); return { total: ptsTotal(p.lv), used: ptsUsed(p.sk), left: ptsTotal(p.lv) - ptsUsed(p.sk) }; };

  // ---- 武將面板的欄位 ----
  function tipOf(slot, it) {
    var b = bonus(slot, it.q, it.ilvl);
    return S.SLOTS[slot] + '：' + S.itemName(it) + '（物品等級 ' + (it.ilvl || 1) + '）' + (b.dmg ? '　攻擊 +' + (b.dmg * 100).toFixed(1) + '%' : '') + (b.hp ? '　生命 +' + (b.hp * 100).toFixed(1) + '%' : '') + (b.def ? '　防禦 +' + (b.def * 100).toFixed(1) + '%' : '');
  }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;'); }
  O.profCells = function (n) {
    var p = O.profRec(n), P = calc(p.cls, p.lv, p.eq, p.sk), pts = O.genPts(n), worn = SLOTS.filter(function (s) { return p.eq[s]; });
    var stat = '攻擊 ×' + P.dmgMul.toFixed(2) + '　生命 ×' + P.hpMul.toFixed(2) + '　防禦 ×' + P.defMul.toFixed(2);
    return '<td title="' + CK[p.cls].name + '：' + (CK[p.cls].ai === 'melee' ? '近戰' : CK[p.cls].ai === 'ranged' ? '弓弩遠射' : '法術') + '　' + stat + '">' + CK[p.cls].name + '</td>' +
      '<td title="經驗 ' + p.xp + ' / ' + S.xpNeed(p.lv) + '">' + p.lv + (pts.left > 0 ? '<small class="opts" title="還有 ' + pts.left + ' 點技能點">+' + pts.left + '</small>' : '') + '</td>' +
      '<td class="ogear">' + worn.map(function (s) { return '<i class="og" style="color:' + S.itemColor(p.eq[s]) + '" title="' + esc(tipOf(s, p.eq[s])) + '">' + S.SLOTS[s].charAt(0) + '</i>'; }).join('') +
      '<button data-odet="' + n + '" title="看裝備與技能、換裝、配點">詳細</button>' + (O.canGearUp(n) ? '<button data-gear="' + n + '" title="把背包裡更好的裝備換給他">換裝</button>' : '') + '</td>';
  };

  // ================= 武將詳細頁 =================
  var DET = { name: null, pick: null, tree: null };
  function detHtml() {
    var n = DET.name, p = O.profRec(n), P = calc(p.cls, p.lv, p.eq, p.sk), pts = O.genPts(n), C = S.CLASSES[p.cls], d = O.data(n);
    var s = '<div class="odbox"><h3>' + n + ' <small>' + CK[p.cls].name + '・' + p.lv + ' 級・經驗 ' + p.xp + ' / ' + S.xpNeed(p.lv) + '</small><button class="x" data-dx="1">✕</button></h3>';
    if (!(S.GenStat && S.GenStat.on)) s += '<p class="odsum">武 ' + d.w + '　統 ' + d.t + '　智 ' + d.z + '　｜　攻擊 ×' + P.dmgMul.toFixed(2) + '（裝備 +' + Math.round(P.add.dmg * 100) + '%、技能 +' + Math.round(P.ks.dmg * 100) + '%）　生命 ×' + P.hpMul.toFixed(2) + '（裝備 +' + Math.round(P.add.hp * 100) + '%、技能 +' + Math.round(P.ks.hp * 100) + '%）　防禦 ×' + P.defMul.toFixed(2) + '</p>';
    if (S.GenStat && S.GenStat.sheet) { var sh = S.GenStat.sheet(n); if (sh) { var X = S.GenStat.ratio(n), cap = S.GenStat.CAP; s += '<p class="odsum">能力（跟主角同一套公式）：武力 ' + sh.w + '　智力 ' + sh.z + '　體力 ' + sh.v + '　統率 ' + sh.t + '　→　生命 ' + sh.life + '　傷害 ' + sh.st.wmin + '–' + sh.st.wmax + '　攻速 ' + sh.st.aps.toFixed(2) + '　防禦 ' + sh.def + '　致命一擊 ' + Math.round(sh.crit) + '%　格擋 ' + Math.round(Math.min(cap.block, sh.block)) + '%　閃避 ' + Math.round(Math.min(cap.dodge, sh.dodge)) + '%　抗性 火 ' + Math.round(sh.res.fire) + '／冰 ' + Math.round(sh.res.cold) + '／雷 ' + Math.round(sh.res.light) + '／毒 ' + Math.round(sh.res.poison) + (sh.leech ? '　吸血 ' + Math.round(sh.leech) + '%' : '') + '　｜　比同級標準武將：生命 ×' + X.hp.toFixed(2) + '、傷害 ×' + X.dmg.toFixed(2) + '</p>'; } }
    if (S.Persona) { var q0 = O.ensure(G.hero), here = {}; (q0.field || []).forEach(function (x) { if (x) here[x] = 1; }); s += S.Persona.infoHtml(n, here); }
    // 裝備
    s += '<h4>裝備 <small>點部位可以從背包換裝</small></h4><div class="odeq">';
    SLOTS.forEach(function (sl) {
      var it = p.eq[sl];
      s += '<div class="odslot' + (DET.pick === sl ? ' on' : '') + '" data-slot="' + sl + '"><b>' + S.SLOTS[sl] + '</b>' + (it ? '<span style="color:' + S.itemColor(it) + '" title="' + esc(tipOf(sl, it)) + '">' + esc(S.itemName(it)) + '</span><small>' + esc(tipOf(sl, it).split('）')[1] || '') + '</small>' : '<span class="none">（空）</span>') + '</div>';
    });
    s += '</div>';
    if (DET.pick) {
      var sl = DET.pick, cur = p.eq[sl], cs = score(sl, cur), list = (G.hero.inv || []).filter(function (it) { return fits(sl, it); }).sort(function (a, b) { return score(sl, b) - score(sl, a); });
      s += '<div class="odpick"><b>背包裡可以穿在「' + S.SLOTS[sl] + '」的裝備</b>' + (cur ? '<button data-uneq="' + sl + '">卸下目前的</button>' : '') +
        (list.length ? list.map(function (it) { var sc = score(sl, it), i = G.hero.inv.indexOf(it); return '<button class="odit" data-eqi="' + i + '"><span style="color:' + S.itemColor(it) + '">' + esc(S.itemName(it)) + '</span><small>' + esc(tipOf(sl, it).split('）')[1] || '') + (sc > cs ? '　▲' : sc < cs ? '　▼' : '') + '</small></button>'; }).join('') : '<p class="hint">背包裡沒有這個部位的裝備。</p>') + '</div>';
    }
    // 技能
    s += '<h4>技能 <small>技能點 ' + pts.left + ' / ' + pts.total + '</small>' +
      '<label class="odauto"><input type="checkbox" data-auto="1"' + (p.auto ? ' checked' : '') + '>升級時自動配點</label>' +
      '<button data-skauto="1"' + (pts.left ? '' : ' disabled') + '>自動配點</button><button data-skreset="1">重置技能點</button></h4>';
    s += '<p class="hint">被動技能照技能本身的數值換算（傷害、生命、防禦……）；主動技能每點攻擊 +0.8%，輔助類（光環、治療、增益）每點生命與防禦 +0.6%。要先學同一棵樹的前一招，並達到需要的等級。</p>';
    var trees = C.trees, ids = S.CLASS_SKILLS[p.cls];
    s += '<div class="odtrees">';
    trees.forEach(function (tn, ti) {
      var mine = ids.filter(function (id) { return S.SKILLS[id].tree === ti; }), sum = mine.reduce(function (a, id) { return a + (p.sk[id] || 0); }, 0);
      s += '<div class="odtree' + (sum ? ' has' : '') + '"><b>' + tn + (sum ? ' <small>' + sum + '</small>' : '') + '</b>' + mine.map(function (id) {
        var K = S.SKILLS[id], n2 = p.sk[id] || 0, ok = canLearn(p, id), lock = p.lv < K.req ? '需要 ' + K.req + ' 級' : K.pre && !p.sk[K.pre] ? '要先學「' + S.SKILLS[K.pre].name + '」' : '';
        var eff = K.type === 'passive' && K.stats ? Object.keys(K.stats).map(function (k) { return (S.STAT_NAMES && S.STAT_NAMES[k] || k) + ' ' + K.stats[k]; }).join('、') + '（每級）' : OFFENSE[K.type] ? '主動：每級攻擊 +0.8%' : '輔助：每級生命、防禦 +0.6%';
        return '<button class="odsk' + (n2 ? ' got' : '') + '" data-sk="' + id + '"' + (ok ? '' : ' disabled') + ' title="' + esc(K.name + '：' + eff + (lock ? '　（' + lock + '）' : '')) + '">' + K.name + '<small>' + n2 + '</small></button>';
      }).join('') + '</div>';
    });
    s += '</div></div>';
    return s;
  }
  function render() {
    var el = document.getElementById('offdetail'); if (!el || !DET.name) return;
    var sc = el.querySelector('.odbox') ? el.querySelector('.odbox').scrollTop : 0;
    el.innerHTML = detHtml(); var bx = el.querySelector('.odbox'); if (bx) bx.scrollTop = sc;
  }
  O.openDetail = function (name) {
    if (!O.has(name)) return;
    DET.name = name; DET.pick = null;
    var el = document.getElementById('offdetail');
    if (!el) {
      el = document.createElement('div'); el.id = 'offdetail'; document.body.appendChild(el);
      el.addEventListener('click', function (ev) {
        if (ev.target === el) { O.closeDetail(); return; }
        var sl = ev.target.closest('[data-slot]'); if (sl) { DET.pick = DET.pick === sl.dataset.slot ? null : sl.dataset.slot; render(); return; }
        var b = ev.target.closest('button, input'); if (!b || b.disabled) return;
        var ds = b.dataset, n = DET.name;
        if (ds.dx) { O.closeDetail(); return; }
        if (ds.eqi != null) { O.equipGen(n, DET.pick, G.hero.inv[+ds.eqi]); DET.pick = null; }
        else if (ds.uneq) { O.unequipGen(n, ds.uneq); DET.pick = null; }
        else if (ds.sk) O.learnGen(n, ds.sk);
        else if (ds.skauto) O.autoGen(n);
        else if (ds.skreset) { if (!confirm('重置 ' + n + ' 的所有技能點？（會關掉自動配點，可以自己重新點）')) return; O.resetGen(n); }
        else if (ds.auto) { O.autoGen(n, b.checked); }
        render();
      });
    }
    el.style.display = 'flex'; render();
  };
  O.closeDetail = function () {
    var el = document.getElementById('offdetail'); if (el) el.style.display = 'none'; DET.name = null;
    if (document.getElementById('offpanel') && O.toggle) O.toggle(true);       // 名冊重新整理（等級、裝備格）
  };
  O.CK = CK; O.SB = SB; O._bonus = bonus; O._skCalc = skCalc; O._autoAlloc = autoAlloc;

  // 開局：自帶武將建立資料（跟主角同級）
  var ens0 = O.ensure;
  O.ensure = function (h) {
    var q = ens0.apply(this, arguments);
    if (q && h === G.hero && !q._profInit) { q._profInit = 1; q.prof = q.prof || {}; q.have.forEach(function (n) { if (!q.prof[n]) O.profRec(n, true); }); }
    return q;
  };
})(window.Sango);
