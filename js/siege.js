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
  var OCC_MAX = 20, WAVES = [0];          // 一波：敵軍全部一起殺到，不用等
  // 守城難度：每波人數、士兵與敵將強度、守將等級起點
  Sg.HARD = { base: 14, cap: 32, hp: 2.5, dmg: 2.4, genHp: 1.3, genDmg: 1.15, lv: -2 };

  // ---- 城中設施 ----
  function spot(L, x, y, any) {
    for (var r = 0; r < 4; r++) for (var dy = -r; dy <= r; dy++) for (var dx = -r; dx <= r; dx++) {
      var i = Math.floor(y + dy) * L.w + Math.floor(x + dx);
      if (L.walk(i) && (any || !L.reach || L.reach[i] >= 0) && !L.objs.some(function (o) { return Math.abs(o.x - (x + dx + 0.5)) < 1 && Math.abs(o.y - (y + dy + 0.5)) < 1; })) return { x: Math.floor(x + dx) + 0.5, y: Math.floor(y + dy) + 0.5 };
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
  Sg.info = function () { return cur ? { src: cur.src, fac: cur.fac, L: cur.L, ents: cur.ents, mode: cur.mode } : null; };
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
    var left = alive().length, waves = cur.waves.length - cur.wave;
    el.style.display = 'block';
    var gl = cur.gens.filter(function (g) { return !g.dead; }).map(function (g) { return g.tag + ' ' + Math.max(1, Math.round(g.hp / g.maxHp * 100)) + '%'; }).join('、');
    var du = cur.duel ? '<div class="sgduelbar">⚔ 單挑中：擊敗 ' + cur.duel.e.tag + '（' + Math.max(1, Math.round(cur.duel.e.hp / cur.duel.e.maxHp * 100)) + '%）　剩 ' + Math.max(0, Math.ceil(Sg.DUEL_T - cur.duel.t)) + ' 秒，兩軍停手觀戰</div>' : '';
    var ex = Sg.barExtra ? Sg.barExtra(cur) : '';
    el.innerHTML = du + (ex ? '<div class="sghint">' + ex + '</div>' : '') + (cur.mode === 'sortie' ? '出城迎戰・' : cur.mode ? '守城戰・' : '備戰中・') + C.cityName(cur.city) + '　來犯：' + C.facName(cur.fac) + '　敵軍 ' + left + ' 人' + (waves > 0 ? '（還有 ' + waves + ' 波）' : '') +
      (S.Fort ? '　城門 ' + gateTxt() : '') + (gl ? '<br>敵將：' + gl : '') + '<div class="occ"><i style="width:' + Math.min(100, cur.occ / OCC_MAX * 100) + '%"></i><span>城心被佔 ' + cur.occ.toFixed(0) + ' / ' + OCC_MAX + ' 秒</span></div>';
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
    var cands = candidates(p.city);
    takeCommand(p.city);                                        // 改由該城的守將上陣，主角留在原地
    if (!G.L || G.L.city !== p.city) C.go(p.city);
    var L = G.L; if (!L || L.city !== p.city) return;
    var srcs = C.ADJ[p.city].filter(function (n) { return q.own[n] === p.fac && L.gates[n]; });
    var src = srcs[0] || Object.keys(L.gates)[0];
    var c = L.center;
    if (S.Fort) { S.Fort.closeGates(L); (L.fortGates || []).forEach(function (g) { g.df = L.dist(Math.floor(g.x), Math.floor(g.y)); }); }
    cur = { city: p.city, fac: p.fac, src: src, L: L, t: 0, wave: 0, occ: 0, ents: [], dc: L.dist(Math.floor(c.x), Math.floor(c.y)) };
    cur.mode = null; cur.choiceT = 9; cur.waves = WAVES; cur.gens = []; cur.used = {}; cur.cands = cands;
    var wl = S.State ? S.State.dev(p.city).wall : 0;            // 內政「築城」：城門更堅固
    if (wl) (L.fortGates || []).forEach(function (g) { if (g.mine && g.ent) { g.ent.maxHp *= 1 + wl * 0.3; g.ent.hp = g.ent.maxHp; } });
    G.msg('★ ' + C.facName(p.fac) + ' 從 ' + C.cityName(src) + ' 方向殺來！要死守城池，還是出城迎戰？', '#ffb060');
    if (S.Garrison) S.Garrison.guards(L);
    dropSelf(L);
    sallyPorts(L);
    if (ctl) G.msg('★ 由' + C.cityName(p.city) + '守將 ' + ctl.name + '（' + S.CLASSES[ctl.gh.cls].name + '・' + ctl.gh.lvl + ' 級）指揮守城' + (ctlAides.length ? '，副將 ' + ctlAides.join('、') + ' 隨行' : '') + '！主角留在原地待命', '#f0d890');
    choiceUI(true);
  }
  // ---- 守將上陣：守城時玩家操作該城的守將，主角留在原地，打完再換回來 ----
  var ctl = null, ctlAides = [];
  Sg.ctl = function () { return ctl; };
  // 可以上陣的守將：駐守的武將（強的在前）＋本城原本的守將
  function candidates(city) {
    var q = C.ensure(G.hero), posted = S.Garrison ? S.Garrison.posted(city).slice() : [];
    var D = S.Off && S.Off.data ? S.Off.data : function () { return { w: 70, t: 70 }; };
    posted.sort(function (a, b) { return (D(b).w + D(b).t) - (D(a).w + D(a).t); });
    var g = C.general(q.fac, city), out = posted.slice(), me = realHero().name;
    if (g && g !== '無名校尉' && g !== me && out.indexOf(g) < 0) out.push(g);
    out = out.filter(function (n) { return n !== me; }).slice(0, 4);
    if (!out.length) return [me, '守城校尉'];                      // 沒有守將：主角親自上陣
    return out.concat([me]);                                      // 也可以選主角親自上陣
  }
  function realHero() { return ctl ? ctl.real : G.hero; }
  Sg.realHero = realHero;
  function defender(city) { return candidates(city)[0]; }
  // 守城老將：每守住一次城，下次上陣高一級（最多 +5）
  function offsOf(h) { return S.Off && S.Off.ensure ? S.Off.ensure(h) : {}; }
  Sg.vet = function (name, h) { var o = offsOf(h || (ctl ? ctl.real : G.hero)); return Math.min(5, ((o.vet || {})[name]) || 0); };
  function lvFor(real, city, name) {
    var d = S.Off && S.Off.data ? S.Off.data(name) : { w: 70, t: 70 };
    var cityLv = C.lvl(real, city) - ((S.DIFFS[real.diff || 0] || {}).mlvl || 0);
    return Math.max(1, cityLv + Sg.HARD.lv + Math.max(0, Math.min(4, Math.round(((d.w || 70) + (d.t || 70) - 130) / 15))) + Sg.vet(name, real));   // 至少跟城池同級，武力統率高的再往上
  }
  function clsFor(d) {
    var t = d.type;
    return t === 'cav' ? 'lancer' : t === 'bow' ? 'ranger' : t === 'str' ? (d.tac === 'heal' ? 'necro' : 'elementalist') : t === 'man' ? 'beastmaster' : (d.t > d.w ? 'guardian' : 'berserker');
  }
  function takeCommand(city, pick, keep) {
    if (ctl) return;
    var real = G.hero, me = G.me, name = pick || defender(city);
    if (name === real.name) return;                               // 主角親自上陣：不用換人
    var d = S.Off && S.Off.data ? S.Off.data(name) : { type: 'gen', w: 70, t: 70, z: 50 }, cls = clsFor(d);
    if (!S.CLASSES[cls]) cls = real.cls;
    var lv = lvFor(real, city, name);
    var gh = S.newHero(cls, name);
    gh.lvl = lv; gh.skillPts = 2 + (lv - 1) * (S.SKILL_PER_LVL || 1); gh.statPts = (lv - 1) * 5; gh.pots = { hp: 12, mp: 12 }; gh.gold = 0; gh.inv = [];
    gh.conq = real.conq; gh.cycle = real.cycle; gh.diff = real.diff; gh.wp = real.wp; gh.wps = real.wps;
    var ro = S.Off ? S.Off.ensure(real) : null;
    // 本城的副將跟著守將作戰（主角平常也有隨行武將）
    var posted = S.Garrison ? S.Garrison.posted(city) : [];
    var aides = ((S.Roster && S.Roster.garrison ? S.Roster.garrison(real.conq.fac, city, 5) : []) || []).filter(function (n) { return n && n !== name && posted.indexOf(n) < 0 && !(S.Off && S.Off.has(n)); }).slice(0, 2);
    gh.offs = { have: aides.concat(posted), field: aides.slice(), strat: null, form: 'fangyuan', visits: {}, post: ro ? ro.post : {}, loy: ro ? ro.loy : {}, vet: ro ? ro.vet : {} };   // 駐守的武將照樣站崗
    ctlAides = aides;
    var good = (d.w || 70) >= 85;
    ['weapon', 'armor', 'helm', 'gloves', 'boots', 'belt', 'amulet', 'ring1', 'offhand'].forEach(function (slot) {
      if (slot === 'offhand' && gh.equip.weapon && S.WEAPONS[gh.equip.weapon.kind] && S.WEAPONS[gh.equip.weapon.kind].twoHand) return;
      var it = S.makeItem(lv, slot === 'weapon' || slot === 'armor' || (good && slot === 'helm') ? 'rare' : 'magic', { cls: cls, slot: slot, kind: slot === 'weapon' ? S.CLASSES[cls].weapon : undefined });
      if (it) gh.equip[slot] = it;
    });
    // 主角的召喚物先收起來，換回主角時放回身邊；隨行武將換回後會自己歸隊
    var pets = keep ? keep.pets : (G.L ? G.L.ents.filter(function (e) { return e.kind === 'minion' && !e.dead && !e.general && !e.militia; }) : []);
    if (G.L) G.L.ents = G.L.ents.filter(function (e) { return pets.indexOf(e) < 0; });
    ctl = { real: real, gh: gh, name: name, pets: pets, origin: keep ? keep.origin : { L: G.L, x: me.x, y: me.y, hp: me.hp, mp: me.mp } };
    if (G.L) G.L.ents.forEach(function (e) { if (e.kind === 'minion') { e.dead = true; e.gone = 1; e.deathT = 0.01; } });
    G.hero = gh;
    if (S.Auto && S.Auto.spendPoints) S.Auto.spendPoints();
    me.buffs = []; me.cds = {}; me.busy = 0; G.refresh(); me.hp = me.maxHp; me.mp = me.maxMp;
  }
  function dropSelf(L) { if (ctl) L.ents.forEach(function (e) { if (e.kind === 'minion' && (e.general === ctl.name) && !e.dead) { e.dead = true; e.gone = 1; e.deathT = 0.01; } }); }
  function giveBack() {
    if (!ctl) return;
    var c = ctl, gh = c.gh, real = c.real, me = G.me; ctl = null;
    var loot = (gh.inv || []).filter(Boolean);
    real.gold += Math.max(0, gh.gold || 0);
    loot.forEach(function (it) { if (S.putItem) S.putItem(real.stash = real.stash || [], it, 1e9); });
    if (G.L) G.L.ents.forEach(function (e) { if (e.kind === 'minion') { e.dead = true; e.gone = 1; e.deathT = 0.01; } });
    G.hero = real; G.dead = 0; me.dead = false; me.buffs = []; me.cds = {}; me.busy = 0;
    var o = c.origin;
    if (o.L) G.enter(o.L, Math.floor(o.x), Math.floor(o.y));
    G.refresh(); me.hp = Math.max(1, Math.min(me.maxHp, o.hp)); me.mp = Math.min(me.maxMp, o.mp);
    (c.pets || []).forEach(function (m) {
      m.x = me.x + (Math.random() - 0.5) * 2; m.y = me.y + (Math.random() - 0.5) * 2; if (G.L.solid(m.x, m.y)) { m.x = me.x; m.y = me.y; }
      m.path = null; m.dead = false; G.L.ents.push(m);
    });
    G.msg('守城結束，回到主角身邊' + (gh.gold > 0 ? '。守城所得 ' + gh.gold + ' 金已入帳' : '') + (loot.length ? '，戰利品 ' + loot.length + ' 件送進倉庫' : ''), '#e0d0a0');
    C.hud(); G.save();
  }
  Sg._giveBack = giveBack;
  // 存檔一律存主角
  var save0 = G.save;
  G.save = function () { if (!ctl) return save0.apply(this, arguments); var g = G.hero; G.hero = ctl.real; try { return save0.apply(this, arguments); } finally { G.hero = g; } };
  // 守將陣亡不扣主角的錢、不送主角回城
  var death0 = G.onHeroDeath;
  G.onHeroDeath = function () { if (ctl) { G.msg('守將 ' + ctl.name + ' 陣亡！', '#ff6050'); G.dead = 0; return; } return death0.apply(this, arguments); };

  // ---- 死守或出城 ----
  function choiceUI(on) {
    var el = document.getElementById('sgchoice');
    if (!on) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = 'sgchoice'; document.body.appendChild(el); }
    var gn = attackers(3).join('、');
    var real = ctl ? ctl.real : G.hero, cn = cur.cands || [];
    var now = ctl ? ctl.name : real.name;
    var pick = cn.length > 1 ? '<div class="sgdef"><i>上陣守將</i>' + cn.map(function (n) {
      if (n === real.name) return '<button data-d="' + n + '"' + (n === now ? ' class="on"' : '') + ' title="主角親自上陣"><b>' + n + '（主角）</b><small>' + S.CLASSES[real.cls].name + '・' + real.lvl + ' 級</small></button>';
      var d = S.Off && S.Off.data ? S.Off.data(n) : { w: 70, t: 70 }, v = Sg.vet(n, real);
      return '<button data-d="' + n + '"' + (n === now ? ' class="on"' : '') + ' title="武 ' + d.w + '・統 ' + d.t + (v ? '・守城老將 +' + v + ' 級' : '') + '"><b>' + n + '</b><small>' + S.CLASSES[clsFor(d)].name + '・' + lvFor(real, cur.city, n) + ' 級' + (v ? '★' + v : '') + '</small></button>';
    }).join('') + '</div>' : '';
    var dv = S.State ? S.State.dev(cur.city) : null, dtx = dv && (dv.wall || dv.troop) ? '<p class="dv">城防：' + (dv.wall ? '城牆 ' + dv.wall + ' 級（城門更堅固）' : '') + (dv.wall && dv.troop ? '・' : '') + (dv.troop ? '守城兵 ' + S.State.militia(cur.city) + ' 人' : '') + '</p>' : '';
    el.innerHTML = '<h3>守城戰・' + C.cityName(cur.city) + '</h3><p>' + C.facName(cur.fac) + ' 大軍來犯，領兵武將：<b>' + gn + '</b></p>' + (ctl ? '<p>由守將 <b class="me">' + ctl.name + '</b> 指揮守城（你操作他）</p>' : '<p>由 <b class="me">' + real.name + '</b> 親自守城</p>') + pick + dtx +
      '<button data-m="hold"><b>死守城池</b><small>關上城門，靠箭樓、熱油鍋固守。敵軍會推衝車撞門、架雲梯，全軍一起殺到。</small></button>' +
      '<button data-m="sortie"><b>出城迎戰</b><small>在城外列陣迎擊，沒有城防支援，敵軍一口氣殺到。斬殺敵軍主將，全軍潰逃，賞賜加倍。</small></button>' +
      '<p class="t">9 秒內沒選就死守</p>';
    el.onclick = function (ev) { var d = ev.target.closest('[data-d]'); if (d) return Sg.pickDef(d.dataset.d); var b = ev.target.closest('[data-m]'); if (b) Sg.choose(b.dataset.m); };
  }
  // 換一位守將上陣（選死守或出城之前）
  Sg.pickDef = function (name) {
    if (!cur || cur.mode || (cur.cands || []).indexOf(name) < 0) return;
    var real = realHero(), L = cur.L, me = G.me;
    if (ctl ? ctl.name === name : name === real.name) return;
    if (name === real.name) {                                     // 換回主角親自上陣：留在原地
      var c = ctl; ctl = null;
      L.ents.forEach(function (e) { if (e.kind === 'minion') { e.dead = true; e.gone = 1; e.deathT = 0.01; } });
      G.hero = real; G.dead = 0; me.dead = false; me.buffs = []; me.cds = {}; me.busy = 0;
      G.refresh(); me.hp = Math.max(1, Math.min(me.maxHp, c.origin.hp || me.maxHp)); me.mp = Math.min(me.maxMp, c.origin.mp || me.maxMp);
      (c.pets || []).forEach(function (m) { m.x = me.x + (Math.random() - 0.5) * 2; m.y = me.y + (Math.random() - 0.5) * 2; if (L.solid(m.x, m.y)) { m.x = me.x; m.y = me.y; } m.path = null; m.dead = false; m.gone = 0; L.ents.push(m); });
      if (S.Garrison) S.Garrison.guards(L, true);
      G.msg('★ ' + real.name + ' 親自上陣守城', '#f0d890');
      C.hud && C.hud(); choiceUI(true); return;
    }
    var keep = ctl ? { origin: ctl.origin, pets: ctl.pets } : null;
    if (ctl) { G.hero = ctl.real; ctl = null; }
    L.ents.forEach(function (e) { if (e.kind === 'minion' && (keep || e.general)) { e.dead = true; e.gone = 1; e.deathT = 0.01; } });
    takeCommand(cur.city, name, keep);
    if (!ctl) return;
    if (S.Garrison) S.Garrison.guards(L, true);
    dropSelf(L);
    G.msg('★ 改由 ' + ctl.name + '（' + S.CLASSES[ctl.gh.cls].name + '・' + ctl.gh.lvl + ' 級）上陣守城', '#f0d890');
    choiceUI(true);
  };
  // 守城兵（內政「練兵」）與盟軍援兵
  function militia() {
    var n = S.State ? S.State.militia(cur.city) : 0; if (!n) return;
    var L = cur.L, me = G.me, f = C.ensure(G.hero).fac, M0 = S.MONSTERS[soldierType(f, 'spear')] || {};
    S.MINIONS.city_mil = { name: '守城兵', sprite: M0.sprite || 'spearman', pal: M0.pal, ai: 'melee', hp: 0.9, dmg: 0.45, scale: 0.95 };
    S.MINIONS.city_bow = { name: '守城弓兵', sprite: (S.MONSTERS[soldierType(f, 'bow')] || M0).sprite || 'archer', pal: M0.pal, ai: 'ranged', hp: 0.6, dmg: 0.4, scale: 0.95 };
    for (var i = 0; i < n; i++) {
      var a = i / n * Math.PI * 2, e = S.summon({ id: 'mil', minion: i % 3 === 2 ? 'city_bow' : 'city_mil', hp: 1, dmg: 1, dur: 0 }, 1, me.x + Math.cos(a) * 1.5, me.y + Math.sin(a) * 1.5);
      e.militia = 1; e.tag = '守城兵';
    }
    G.msg('守城兵 ' + n + ' 人列陣助戰', '#a0c8a0');
  }
  function attackers(n) {
    var names = (Ro.deputies(cur.fac, cur.src, n + 2) || []).filter(function (x) { return x && !(S.Off && S.Off.has(x)); });
    if (S.Off && S.Off.data) names.sort(function (a, b) { return S.Off.data(b).w - S.Off.data(a).w; });
    return names.slice(0, n).concat(names.length ? [] : ['敵將']);
  }
  Sg.choose = function (m) {
    if (!cur || cur.mode) return;
    cur.mode = m === 'sortie' ? 'sortie' : 'hold'; choiceUI(false);
    var L = cur.L;
    if (cur.mode === 'sortie') {
      cur.waves = [0];
      var p = outside(L, cur.src);
      if (p) { G.me.x = p.x; G.me.y = p.y; G.me.path = null; G.pending = null; S.fx({ kind: 'ring', x: p.x, y: p.y, r: 2, color: '#e0c070', dur: 0.6 }); }
      G.msg('★ 出城迎戰！在城外迎擊 ' + C.facName(cur.fac) + '。斬殺敵軍主將，敵軍就會全軍潰逃！（城門旁的戰鼓可以回城）', '#ffd070');
      banner('出城迎戰', '斬殺敵軍主將，敵軍全軍潰逃');
    } else {
      G.msg('★ 死守城池！擊退三波敵軍，別讓敵軍佔領城心。城門內的戰鼓可以隨時出城突擊', '#ffb060');
      banner('守城戰', '城門已關！擊退三波敵軍，別讓敵軍佔領城心');
    }
    militia();
    S.sound && S.sound('bossAlert');
  };
  // 我軍城門內外各放一面戰鼓：出城、回城
  function gatePts(L, g) {
    var cx = Math.floor(L.w / 2) + 0.5, cy = Math.floor(L.h / 2) + 0.5, dx = Math.sign(Math.round(g.x - cx)), dy = Math.sign(Math.round(g.y - cy));
    if (Math.abs(g.x - cx) > Math.abs(g.y - cy)) dy = 0; else dx = 0;
    var a = spot(L, g.x - dx * 2.6 + (dy ? 1.5 : 0), g.y - dy * 2.6 + (dx ? 1.5 : 0)), b = spot(L, g.x + dx * 3 + (dy ? 1.5 : 0), g.y + dy * 3 + (dx ? 1.5 : 0), 1);   // 城門關著時城外算「走不到」，只看地面
    return a && b ? { inn: a, out: b } : null;
  }
  function sallyPorts(L) {
    L.objs = L.objs.filter(function (o) { return o.kind !== 'sally'; });
    (L.fortGates || []).forEach(function (g) {
      if (!g.mine) return; var P = gatePts(L, g); if (!P) return;
      var nm = ({ n: '北', s: '南', w: '西', e: '東' })[g.side] + '門';
      L.objs.push({ kind: 'sally', name: '出城（' + nm + '）', x: P.inn.x, y: P.inn.y, to: P.out });
      L.objs.push({ kind: 'sally', out: 1, name: '回城（' + nm + '）', x: P.out.x, y: P.out.y, to: P.inn });
    });
  }
  function outside(L, src) {
    var g0 = (L.gateNear && L.gateNear[src]) || L.gates[src], best = null, bd = 1e9;
    (L.fortGates || []).forEach(function (g) { if (!g.mine) return; var d = g0 ? Math.hypot(g.x - g0.x, g.y - g0.y) : 0; if (d < bd) { bd = d; best = g; } });
    if (!best) return null;
    var P = gatePts(L, best); if (!P) return null;
    var dx = P.out.x - P.inn.x, dy = P.out.y - P.inn.y, d = Math.hypot(dx, dy) || 1;
    return spot(L, P.out.x + dx / d * 3, P.out.y + dy / d * 3, 1) || P.out;
  }
  var interact0 = G.interact;
  G.interact = function (o) {
    if (o && o.kind === 'sally') {
      G.me.x = o.to.x; G.me.y = o.to.y; G.me.path = null; G.pending = null;
      S.fx({ kind: 'ring', x: o.to.x, y: o.to.y, r: 1.4, color: '#e0c070', dur: 0.5 });
      G.msg(o.out ? '退回城內' : '開側門出城突擊！', '#e0d0a0'); S.sound && S.sound('rally', G.me);
      return;
    }
    return interact0.apply(this, arguments);
  };
  // ---- 敵將 ----
  var GEN_TYPE = { cav: 'hcav', bow: 'hbow', str: 'strat', gen: 'halb', man: 'rattan' };
  function spawnGeneral(role, name) {
    var L = cur.L, g0 = (L.gateNear && L.gateNear[cur.src]) || L.gates[cur.src]; if (!g0) return null;
    var d = S.Off && S.Off.data ? S.Off.data(name) : { type: 'gen', w: 75 };
    var lv = L.mlvl + (role === 'main' ? 3 : role === 'lord' ? 4 : 2);
    var e = S.spawnMonster(L, soldierType(cur.fac, GEN_TYPE[d.type] || 'halb'), g0.x + 0.5, g0.y + 0.5, { mlvl: lv, elite: 'champion' });
    if (!e) return null;
    var pw = 1 + Math.max(0, (d.w || 70) - 70) / 60, cyc = S.Assault && S.Assault.cycle ? S.Assault.cycle() : 0;
    var hpM = (role === 'main' ? 7 + L.mlvl / 10 : role === 'lord' ? 9 + L.mlvl / 8 : 4 + L.mlvl / 15) * pw * (1 + cyc * 0.3);
    e.maxHp *= hpM * Sg.HARD.genHp; e.hp = e.maxHp; e.dmg *= (role === 'vanguard' ? 1.35 : 1.6) * pw * Sg.HARD.genDmg; e.def = (e.def || 0) * 1.5 + 20;
    e.scale = role === 'vanguard' ? 1.2 : 1.32; e.speed = Math.max(e.speed || 3, 3.2);
    e.name = C.facName(cur.fac) + (role === 'main' ? '主將' : role === 'lord' ? '主公' : '先鋒') + '・' + name; e.tag = name;
    e.siege = 1; e.awake = false; e.sg = nearGate(L, e.x, e.y); e.siegeGen = role;
    e.deputy = name; e.depOwner = cur.fac; e.talkName = name;
    cur.ents.push(e); cur.gens.push(e); cur.used[name] = 1;
    G.msg('敵軍' + (role === 'main' ? '主將' : role === 'lord' ? '主公' : '先鋒') + ' ' + name + ' 殺到！（武力 ' + (d.w || '?') + '）', '#ff9060');
    if (S.Siege && role !== 'vanguard') banner(name + ' 親自攻城', C.facName(cur.fac) + (role === 'lord' ? '主公' : '主將'));
    if (role !== 'vanguard' && !cur.duelAsked && Math.random() < (Sg.duelP != null ? Sg.duelP : 0.6)) { cur.duelAsked = 1; var c0 = cur; G.later(3, function () { if (cur === c0) duelAsk(e); }); }
    return e;
  }
  // ---- 單挑：敵軍主將陣前叫陣，雙方軍隊停手觀戰 ----
  var TAUNT = ['陣前可有敢與我一戰之人？', '鼠輩只會躲在城裡嗎？出來受死！', '久聞大名，今日一決高下！', '可敢與我單打獨鬥？'];
  function duelUI(e) {
    var el = document.getElementById('sgduel');
    if (!e) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = 'sgduel'; document.body.appendChild(el); }
    var d = S.Off && S.Off.data ? S.Off.data(e.tag) : { w: '?' };
    el.innerHTML = '<h3>敵將叫陣</h3><p><b>' + e.tag + '</b>（武力 ' + d.w + '）：「' + TAUNT[Math.floor(Math.random() * TAUNT.length)] + '」</p>' +
      '<button data-u="1"><b>接受單挑</b><small>兩軍停手觀戰，一對一決勝。贏了敵軍士氣崩潰；輸了（生命低於兩成）退回城心，敵軍士氣大振。</small></button>' +
      '<button data-u="0"><b>不予理會</b><small>敵將嘲笑我軍怯戰，攻擊更猛。</small></button><p class="t">10 秒內沒回應就當作不理會</p>';
    el.onclick = function (ev) { var b = ev.target.closest('[data-u]'); if (b) duelAnswer(b.dataset.u === '1'); };
  }
  function duelAsk(e) {
    if (!cur || cur.duel || cur.duelQ || e.dead || !cur.mode) return;
    cur.duelQ = { e: e, t: 10 };
    G.msg('敵將 ' + e.tag + ' 陣前叫陣，要求單挑！', '#ffb070'); banner(e.tag + ' 陣前叫陣', '接受單挑？');
    duelUI(e);
  }
  function duelAnswer(yes) {
    if (!cur || !cur.duelQ) return;
    var e = cur.duelQ.e, L = cur.L, me = G.me; cur.duelQ = null; duelUI(null);
    if (e.dead) return;
    if (!yes) { e.dmg *= 1.15; G.msg(e.tag + '：「哈哈哈，果然是無膽鼠輩！」敵將攻勢更猛', '#ff9070'); return; }
    var a = Math.random() * Math.PI * 2, p = null;
    for (var k = 0; k < 8 && !p; k++) { var aa = a + k * 0.8, q2 = spot(L, me.x + Math.cos(aa) * 3, me.y + Math.sin(aa) * 3); if (q2 && S.walkLine && S.walkLine(L, me.x, me.y, q2.x, q2.y)) p = q2; }
    p = p || { x: me.x + 1, y: me.y };
    e.x = p.x; e.y = p.y; e.path = null; e.awake = true; e.sgHold = 0;
    cur.duel = { e: e, t: 0 }; me.path = null; G.pending = { target: e, keep: true };
    S.fx({ kind: 'ring', x: (me.x + e.x) / 2, y: (me.y + e.y) / 2, r: 4, color: '#f0d070', dur: 0.8 });
    G.msg('★ ' + (ctl ? ctl.name : '我軍') + ' 接受單挑！兩軍停手觀戰', '#ffd070'); banner('單挑', (ctl ? ctl.name : G.hero.name) + ' 對 ' + e.tag);
  }
  Sg.duelAnswer = duelAnswer;
  Sg.DUEL_T = 30;                                           // 單挑限時（秒）
  function duelTick(dt) {
    var D = cur.duel, L = cur.L, me = G.me, e = D.e; D.t += dt;
    alive().forEach(function (o) { if (o !== e) S.addBuff(o, { kind: 'stun', t: 0.3 }); });
    L.ents.forEach(function (o) { if (o.kind === 'minion' && !o.dead) S.addBuff(o, { kind: 'stun', t: 0.3 }); });
    e.awake = true;
    if (!G.pending && !(S.Auto && S.Auto.on)) G.pending = { target: e, keep: true };   // 主角自動上前打單挑的敵將
    var r = e.dead ? 'win' : me.hp < me.maxHp * 0.2 ? 'lose' : D.t > Sg.DUEL_T ? 'draw' : null;
    if (!r) return;
    cur.duel = null;
    if (r === 'win') {
      var g = Math.round(120 * (1 + L.mlvl / 10)); G.hero.gold += g; cur.duelWon = 1;
      alive().forEach(function (o) { o.fearT = 5; if (!o.shaken) { o.shaken = 1; o.dmg *= 0.7; } });
      G.msg('★★ 單挑獲勝！' + e.tag + ' 授首，敵軍膽寒（賞金 ' + g + ' 金）', '#ffe080'); banner('單挑獲勝', '敵軍士氣崩潰');
    } else if (r === 'lose') {
      var c = L.center, p = spot(L, c.x, c.y + 1) || c; me.x = p.x; me.y = p.y; me.path = null;
      alive().forEach(function (o) { o.dmg *= 1.15; });
      e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.25);
      G.msg('單挑落敗！' + (ctl ? ctl.name : '主將') + ' 負傷退回城心，敵軍士氣大振', '#ff7050'); banner('單挑落敗', '敵軍士氣大振');
    } else G.msg('雙方大戰三十回合，不分勝負，各自回陣', '#e0d0a0');
  }
  function genDown(e) {
    var L = cur.L, main = e.siegeGen === 'main' || e.siegeGen === 'lord';
    G.msg('★ 敵將 ' + e.tag + ' 被擊敗！' + (main ? '敵軍軍心大亂！' : '附近的敵兵軍心動搖'), '#ffd070');
    var gold = Math.round((main ? 90 : 50) * (1 + L.mlvl / 10)); G.hero.gold += gold; cur.genGold = (cur.genGold || 0) + gold;
    alive().forEach(function (o) { if (o.siegeGen) return; if (main || Math.hypot(o.x - e.x, o.y - e.y) < 10) { o.fearT = main ? 6 : 4; if (!o.shaken) { o.shaken = 1; o.dmg *= 0.7; } } });
    if (main && !cur.rout && cur.mode === 'sortie' && cur.wave >= cur.waves.length && !cur.gens.some(function (g) { return !g.dead && (g.siegeGen === 'main' || g.siegeGen === 'lord'); })) {
      alive().forEach(function (o) { o.dead = true; o.gone = 1; o.deathT = 0.3; o.noLoot = 1; o.xp = 0; });
      cur.rout = 1;
      G.msg('★★ 主將授首，' + C.facName(cur.fac) + ' 全軍潰逃！', '#ffe080');
    }
  }
  // 敵將附近的士兵：攻擊 +25%
  var hitA = S.hit;
  S.hit = function (src, t, pk) {
    if (cur && src && src.siege && !src.siegeGen && pk && cur.gens.some(function (g) { return !g.dead && Math.hypot(g.x - src.x, g.y - src.y) < 7; })) { var q2 = {}; for (var k in pk) q2[k] = typeof pk[k] === 'number' ? pk[k] * 1.25 : pk[k]; arguments[2] = q2; }
    return hitA.apply(this, arguments);
  };
  function soldierType(f, kind) { var ff = S.MONSTERS['s_' + f + '_spear'] ? f : 'neutral'; return S.MONSTERS['s_' + ff + '_' + kind] ? 's_' + ff + '_' + kind : 's_' + ff + '_spear'; }
  function spawnWave() {
    var L = cur.L, h = G.hero, last = cur.wave === cur.waves.length - 1;
    var pw = S.Elites && S.Elites.power ? S.Elites.power() : 0;   // 國力越大，來犯的敵軍越多
    var n = 0;                                                    // 以前三波的兵力一次全來
    for (var w = 0; w < 3; w++) n += Math.min(Sg.HARD.cap + Math.floor(pw / 3), Sg.HARD.base + Math.floor(L.mlvl / 8) + w * 3 + Math.floor(pw / 3)) + (cur.mode === 'sortie' ? 2 : 0);
    var gates = Object.keys(L.gates), kinds = ['spear', 'halb', 'shield', 'bow', 'xbow', 'cav', 'spear', 'bow'];
    for (var i = 0; i < n; i++) {
      var gk = i < n * 0.6 || gates.length < 2 ? cur.src : gates[Math.floor(Math.random() * gates.length)], g = (L.gateNear && L.gateNear[gk]) || L.gates[gk];
      var x = g.x + 0.5 + (Math.random() - 0.5) * 3, y = g.y + 0.5 + (Math.random() - 0.5) * 3;
      if (L.solid(x, y) || !L.walk(Math.floor(y) * L.w + Math.floor(x))) { x = g.x + 0.5; y = g.y + 0.5; }
      var e = S.spawnMonster(L, soldierType(cur.fac, kinds[Math.floor(Math.random() * kinds.length)]), x, y, { mlvl: L.mlvl, elite: Math.random() < 0.15 ? 'champion' : null });
      e.maxHp *= Sg.HARD.hp; e.hp = e.maxHp; e.dmg *= Sg.HARD.dmg;
      e.siege = 1; e.awake = false; e.sg = nearGate(L, x, y); cur.ents.push(e);
    }
    // 敵將：第二波先鋒，最後一波主將（主城附近或亂世後期，主公也會親征）
    var names = attackers(3).filter(function (x) { return !cur.used[x]; });
    if ((cur.wave === 1 || cur.waves.length === 1) && names[1]) spawnGeneral('vanguard', names[1]);
    if (last) {
      spawnGeneral('main', names[0] || '敵將');
      var F = C.FACTIONS[cur.fac];
      if (F && !(S.Off && S.Off.has(F.lord)) && (C.ADJ[cur.city].indexOf(F.cap) >= 0 || L.mlvl >= 45 || Math.random() < 0.2)) spawnGeneral('lord', F.lord);
    }
    G.msg(cur.waves.length === 1 ? '敵軍全軍壓境！（' + n + ' 人）' : '第 ' + (cur.wave + 1) + ' 波敵軍來襲（' + n + ' 人）', '#ffb070');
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
    var c = cur, h = G.hero, q = C.ensure(h); cur = null; bar(); choiceUI(false); duelUI(null);
    if (G.L) G.L.ents.forEach(function (e) { if (e.militia) { e.dead = true; e.gone = 1; e.deathT = 0.3; } });
    if (win && ctl) {                                              // 守城老將：下次上陣高一級，忠誠上升
      var ro = offsOf(ctl.real); ro.vet = ro.vet || {}; ro.vet[ctl.name] = (ro.vet[ctl.name] || 0) + 1 + (c.duelWon ? 1 : 0);
      if (S.Off && S.Off.has && ctl.real.offs.have.indexOf(ctl.name) >= 0) { ro.loy = ro.loy || {}; ro.loy[ctl.name] = Math.min(100, (ro.loy[ctl.name] != null ? ro.loy[ctl.name] : 70) + 8); }
      G.msg(ctl.name + ' 守城有功（守城老將 ' + Math.min(5, ro.vet[ctl.name]) + ' 級，下次上陣更強）', '#f0d890');
    }
    c.L.objs = c.L.objs.filter(function (o) { return o.kind !== 'sally'; });
    if (win && S.Fort) S.Fort.openGates(c.L);
    if (win) {
      var gold = (150 + c.L.mlvl * 30) * (c.mode === 'sortie' ? 2 : 1); h.gold += gold;
      G.msg('★ 守住了 ' + C.cityName(c.city) + '！' + C.facName(c.fac) + ' 敗退。獲得賞金 ' + gold + ' 金' + (c.mode === 'sortie' ? '（出城迎戰，賞賜加倍）' : ''), '#ffd070');
      if (c.mode === 'sortie' && G.me) S.dropItem(c.L, G.me.x, G.me.y + 0.8, S.makeItem(c.L.mlvl + 2, S.rollQuality(G.st.mf + 150, 3), { cls: h.cls }));
      banner('守城成功', C.cityName(c.city) + ' 安然無恙');
      S.sound && S.sound('levelup', G.me);
    } else {
      q.own[c.city] = c.fac;
      var op = S.Off && S.Off.ensure(h).post; if (op) Object.keys(op).forEach(function (n) { if (op[n] === c.city) delete op[n]; });
      G.msg(C.cityName(c.city) + ' 失守了！（' + why + '）', '#ff6050');
      banner('失守', C.cityName(c.city) + ' 落入 ' + C.facName(c.fac) + ' 之手');
      if (!ctl && !G.me.dead && !G.dead) setTimeout(function () { if (G.L === c.L) G.goHome(); }, 1800);
    }
    if (ctl) { if (win) G.later(2.5, giveBack); else giveBack(); }
    C.hud(); G.save();
  }

  var upd0 = G.update;
  G.update = function (dt) {
    upd0.apply(this, arguments);
    if (pending && !cur && G.time >= pending.at && !G.dead && G.me && !G.me.dead) start();
    if (!cur) return;
    var L = G.L, me = G.me;
    if (me.dead || G.dead) return end(false, ctl ? '守將 ' + ctl.name + ' 陣亡' : '主將戰敗');
    if (ctl) dropSelf(L);
    if (L !== cur.L) return end(false, '棄城而去');
    if (!cur.mode) {
      cur.choiceT -= dt;
      if (cur.choiceT <= 0 || (S.Auto && S.Auto.on && cur.choiceT < 7)) Sg.choose(Sg.autoMode || 'hold');
      cur.barT = (cur.barT || 0) - dt; if (cur.barT <= 0) { cur.barT = 0.25; bar(); }
      return;
    }
    cur.t += dt;
    while (cur.wave < cur.waves.length && cur.t >= cur.waves[cur.wave]) spawnWave();
    cur.gens.forEach(function (g) { if (g.dead && !g.genDone) { g.genDone = 1; genDown(g); } });
    if (cur.rout) return end(true);
    if (cur.duelQ) { cur.duelQ.t -= dt; if (cur.duelQ.t <= 0 || cur.duelQ.e.dead) duelAnswer(false); else if (S.Auto && S.Auto.on && cur.duelQ.t < 9) duelAnswer(Sg.autoDuel != null ? Sg.autoDuel : true); }
    if (cur.duel) { duelTick(dt); cur.barT = (cur.barT || 0) - dt; if (cur.barT <= 0) { cur.barT = 0.25; bar(); } if (cur && cur.wave >= cur.waves.length && !alive().length) return end(true); return; }
    var occ = false;
    alive().forEach(function (e) {
      var dh = Math.hypot(e.x - me.x, e.y - me.y);
      var guard = L.ents.some(function (o) { return o.kind === 'minion' && !o.dead && Math.hypot(o.x - e.x, o.y - e.y) < 6; });
      var g = e.sg;
      if ((cur.mode === 'sortie' ? !inside(L, me) && dh < 25 : !inside(L, me) && dh < 8) && !inside(L, e)) { e.awake = true; }   // 主角在城外：附近的敵軍轉頭迎戰
      else if (g && !g.broken && !anyBroken(L) && !inside(L, e)) {      // 城門還關著：先去撞門（附近有駐守武將就先打武將）
        if (!guard) { e.awake = false; if (Math.hypot(e.x - g.x, e.y - g.y) > 1.7) march(e, dt, g.df); else ram(e, g, dt); }
      } else if (dh > 11 && !guard) { e.awake = false; march(e, dt); }
      if (Math.hypot(e.x - L.center.x - 0.5, e.y - L.center.y - 0.5) < 2.8) occ = true;
    });
    if (occ) cur.occ += dt;
    cur.barT = (cur.barT || 0) - dt; if (cur.barT <= 0) { cur.barT = 0.25; bar(); }
    if (cur.occ >= OCC_MAX) return end(false, '城心被敵軍佔領');
    if (cur.wave >= cur.waves.length && !alive().length) return end(true);
  };
  // ---- 只剩城池：魔域的地城、天下行地區、死亡迷宮都不再進得去，任何走到那裡的路都改回城池 ----
  var back = function () { G.msg('天下爭霸只在中國地圖的城池裡作戰', '#c0b090'); return C.resume(G.hero); };
  if (G.goFloor) G.goFloor = back;
  if (S.Relief) S.Relief.go = back;
  if (S.Maze) S.Maze.go = back;
  // 測試用
  Sg._skip = function (sec) { if (cur) cur.t += sec; };
  Sg._cur = function () { return cur; };
  Sg.inside = function (L, e) { return inside(L, e); };
  Sg.alive = function () { return cur ? alive() : []; };
  Sg._reset = function () { choiceUI(false); duelUI(null); if (ctl) giveBack(); if (cur) { cur.ents.forEach(function (e) { e.dead = true; e.gone = 1; e.deathT = 0.01; }); if (S.Fort) S.Fort.openGates(cur.L); } cur = null; pending = null; bar(); };
  Sg._force = function (f, tgt) { pending = { city: tgt, fac: f, at: G.time }; };
})(window.Sango);
