/*
 * 上古秘境：巨大神獸與上古武將（積木版）
 *   天下約四成的城，城外有一座「上古秘境」山洞，洞底住著一隻上古神獸或一位上古武將（哪座城是誰，跟著地圖種子固定）
 *   他們的強度是固定的，不看你的等級，分六階：
 *     ★1 約 30 級白裝　★2 約 50 級藍裝　★3 約 70 級黃裝　★4 99 級前後黃裝＋巔峰 50
 *     ★5 99 級傳奇裝＋巔峰 100　★6 99 級頂級傳奇裝（物品等級 110）＋巔峰 200——不然打不贏
 *   算法：拿「那個等級、那身裝備、那些巔峰點」的主角當基準：要打 45 秒，每下打掉他生命的 18%
 *   打倒有大量寶物（階越高越多、越好），第一次打倒另有賞金；秘境每次進出都會重置，可以重複挑戰
 */
(function (S) {
  'use strict';
  var G = S.G, C = S.Conq, Lr = S.Lairs, O = S.Off;
  if (!C || !Lr || !Lr.add) return;
  var A = S.Ancient = {};

  // [名字, 類型（beast 神獸／gen 武將）, 外觀, 階]
  A.LIST = [
    ['獬豸', 'beast', 'boar', 1], ['白澤', 'beast', 'snowWolf', 1], ['畢方', 'beast', 'scorpion', 1], ['李廣', 'gen', 'bow', 1],
    ['夔牛', 'beast', 'warElephant', 2], ['巴蛇', 'beast', 'snake', 2], ['孫武', 'gen', 'halb', 2], ['衛青', 'gen', 'cav', 2],
    ['檮杌', 'beast', 'boar', 3], ['九嬰', 'beast', 'snake', 3], ['霍去病', 'gen', 'cav', 3], ['王翦', 'gen', 'shield', 3],
    ['窮奇', 'beast', 'snowWolf', 4], ['相柳', 'beast', 'snake', 4], ['韓信', 'gen', 'halb', 4], ['后羿', 'gen', 'bow', 4],
    ['饕餮', 'beast', 'bear', 5], ['應龍', 'beast', 'snake', 5], ['白起', 'gen', 'halb', 5], ['項羽', 'gen', 'cav', 5],
    ['混沌', 'beast', 'iceBear', 6], ['刑天', 'gen', 'shield', 6], ['共工', 'gen', 'halb', 6], ['蚩尤', 'gen', 'halb', 6],
  ];
  A.TIER = {                                 // 基準主角：等級、裝備品質、物品等級、巔峰配點
    1: { lv: 30, q: 'normal', il: 30, para: {} },
    2: { lv: 50, q: 'magic', il: 50, para: {} },
    3: { lv: 70, q: 'rare', il: 70, para: {} },
    4: { lv: 99, q: 'rare', il: 90, para: { dmg: 25, life: 25 } },
    5: { lv: 99, q: 'unique', il: 99, para: { dmg: 50, life: 50 } },
    6: { lv: 99, q: 'unique', il: 110, para: { dmg: 50, life: 50, armor: 50, res: 50 } },
  };
  A.TTK = 45; A.HIT = 0.18; A.P = 0.4;

  function hash(s) { var n = 2166136261; for (var i = 0; i < s.length; i++) n = Math.imul(n ^ s.charCodeAt(i), 16777619) >>> 0; return n; }
  // 哪座城有秘境、住著誰：跟著地圖種子固定，每一位只出現在一座城
  A.assign = function () {
    var q = G.hero && C.ensure(G.hero); if (!q) return {};
    if (q.ancient && q.ancient.map) return q.ancient.map;
    var ids = Object.keys(C.CITIES).sort(function (a, b) { return hash(a + ':' + (q.mapSeed || 1)) - hash(b + ':' + (q.mapSeed || 1)); });
    var n = Math.min(A.LIST.length, Math.round(ids.length * A.P)), map = {};
    var order = A.LIST.map(function (x, i) { return i; }).sort(function (a, b) { return hash('a' + a + ':' + (q.mapSeed || 1)) - hash('a' + b + ':' + (q.mapSeed || 1)); });
    for (var i = 0; i < n; i++) map[ids[i]] = order[i];
    q.ancient = { map: map, kills: {} };
    return map;
  };
  A.of = function (city) { var m = A.assign(), i = m[city]; return i == null ? null : { i: i, name: A.LIST[i][0], kind: A.LIST[i][1], look: A.LIST[i][2], tier: A.LIST[i][3] }; };

  // 基準主角的數值（每一階算一次，固定種子）
  var refC = {};
  A.ref = function (tier, cls) {
    cls = cls || (G.hero && G.hero.cls) || 'guardian';
    var k = tier + ':' + cls; if (refC[k]) return refC[k];
    var T = A.TIER[tier], r0 = Math.random, dps = 0, life = 0, def = 0, n = 4;
    try {
      for (var t = 0; t < n; t++) {
        var seed = 11 + t * 104729; Math.random = function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
        var h = S.newHero(cls, '基準'); h.lvl = T.lv; h.attr = [0, 0, 0, 0];
        var pts = (T.lv - 1) * 5, CL = S.CLASSES[cls], mi = CL.main === 'dex' ? 1 : 0; h.attr[mi] = Math.round(pts * 0.5); h.attr[2] = pts - h.attr[mi];   // 主屬性一半、體力一半
        h.para = { lvl: 0, xp: 0, pts: 0, alloc: Object.assign({}, T.para) };
        h.equip = {};
        S.SLOT_KEYS.forEach(function (sl) { try { var it = S.makeItem(T.il, T.q, { slot: sl, cls: cls }); if (it && it.slot) h.equip[sl] = it; } catch (e) {} });
        var st = S.heroStats(h);
        dps += (st.wmin + st.wmax) / 2 * st.aps; life += st.lifeMax; def += st.def;
      }
    } finally { Math.random = r0; }
    dps = dps / n * 2 * 1.5; life /= n; def /= n;
    var red = 1 - Math.min(0.75, def / (def + 40 + T.lv * 12));
    return (refC[k] = { dps: dps, life: life / red, def: def, lv: T.lv });
  };

  // ---- 地圖：有秘境的城，保證有一座山洞 ----
  var add0 = Lr.add;
  Lr.add = function (L, seed) {
    var list = add0.apply(this, arguments);
    try {
      if (!list || !L || !L.city || Lr.force) return list;
      var who = A.of(L.city); if (!who) return list;
      var cave = list.filter(function (a) { return a.kind === 'cave'; })[0];
      if (!cave) {
        var P0 = Lr.P.camp, C0 = Lr.P.cave, W = S.Wilds, cp = W && W.CAMP_P, L0 = L.lairs;
        Lr.P.camp = 0; Lr.P.cave = 1; if (W) W.CAMP_P = []; delete L.lairs;
        try { var more = add0.call(this, L, (hash('anc:' + L.city) ^ (seed || 1)) >>> 0 || 7) || []; } finally { Lr.P.camp = P0; Lr.P.cave = C0; if (W) W.CAMP_P = cp; }
        L.lairs = L0; cave = more.filter(function (a) { return a.kind === 'cave'; })[0];
        if (cave && !L0.some(function (b) { return Math.hypot(cave.x - b.x, cave.y - b.y) < (cave.r || 8) + (b.r || 8) + 4; })) L0.push(cave); else cave = null;
      }
      if (!cave) {                                                   // 蓋不下山洞：在城外找一片空地當秘境（上古遺跡）
        var best = null, cx = L.w / 2, cy = L.h / 2;
        for (var t = 0; t < 400 && !best; t++) {
          var x = 8 + (hash('ax' + t + L.city) % (L.w - 16)), y = 8 + (hash('ay' + t + L.city) % (L.h - 16));
          if (Math.max(Math.abs(x - cx), Math.abs(y - cy)) < 30) continue;
          var okp = true; for (var dy = -3; dy <= 3 && okp; dy++) for (var dx = -3; dx <= 3; dx++) { var ii = (y + dy) * L.w + x + dx; if (!L.walk(ii) || (L.reach && L.reach[ii] < 0)) { okp = false; break; } }
          if (okp && !L.lairs.some(function (b) { return Math.hypot(x - b.x, y - b.y) < (b.r || 8) + 10; })) best = { x: x + 0.5, y: y + 0.5 };
        }
        if (best) { cave = { kind: 'cave', ruin: 1, x: best.x, y: best.y, r: 6, lv: 12, ents: [] }; L.lairs.push(cave); }
      }
      if (cave) {
        cave.ancient = who.i; cave.name = cave.ruin ? '上古遺跡・' + who.name + '之地' : '上古秘境・' + who.name + '之窟';
        // 入口：上古之主不在這張地圖上（不然遠程可以隔著岩壁打），走進入口才進到另一張隔離的地圖
        L.objs.push({ kind: 'cavein', anc: 'in', name: '進入' + cave.name, x: Math.floor(cave.x) + 0.5, y: Math.floor(cave.y) + 0.5, lair: cave });
      }
    } catch (e) { console.error(e); }
    return L.lairs;
  };

  // ---- 洞底的上古之主 ----
  function stars(t) { return new Array(t + 1).join('★'); }
  function monType(who) {
    if (who.kind === 'beast') return S.MONSTERS[who.look] ? who.look : (O && O.ANIMALS && O.ANIMALS[0]) || 'wolf';
    var k = 's_neutral_' + who.look; return S.MONSTERS[k] ? k : Object.keys(S.MONSTERS).filter(function (m) { return /^s_neutral_/.test(m); })[0];
  }
  A.spawnBoss = function (L, lair, who0) {
    var who = who0 || A.of(L.city); if (!who || lair.ancient !== who.i) return null;
    var R = A.ref(who.tier), p = null;
    for (var t = 0; t < 40; t++) { var x = lair.x + (Math.random() - 0.5) * (lair.r || 6), y = lair.y + (Math.random() - 0.5) * (lair.r || 6) * 0.6; if (!L.solid(x, y)) { p = { x: x, y: y }; break; } }
    if (!p) p = { x: lair.x, y: lair.y };
    var e = S.spawnMonster(L, monType(who), p.x, p.y, { mlvl: R.lv, elite: 'unique' }); if (!e) return null;
    e.ancient = who.tier; e.ancientName = who.name; e.lair = lair; e.awake = false;
    e._hard = 1; e._mir = 1; e._grow = 'ancient'; e._pw = 1; e.noLoot = 1;
    e.name = (who.kind === 'beast' ? '上古神獸・' : '上古武將・') + who.name + '（' + stars(who.tier) + '）';
    e.tag = null; e.scale = (e.scale || 1) * (who.kind === 'beast' ? 2.6 + who.tier * 0.15 : 1.7 + who.tier * 0.06);
    e.fix = { hp: R.dps * A.TTK, dmg: R.life * A.HIT, def: R.def * 1.5 };
    e.maxHp = e.hp = e.fix.hp; e.dmg = e.fix.dmg; e.def = e.fix.def; e.lvl = R.lv;
    e.res = { fire: 30 + who.tier * 5, cold: 30 + who.tier * 5, light: 30 + who.tier * 5, poison: 30 + who.tier * 5 };
    e.xp = S.monXp(R.lv) * (10 + who.tier * 10);
    (lair.ents = lair.ents || []).push(e);
    return e;
  };
  var sp0 = Lr.spawn;
  Lr.spawn = function (L) {
    var had = L && L.lairSpawned, r = sp0.apply(this, arguments);
    try {
      if (!had && L && L.lairs) L.lairs.forEach(function (lair) {
        if (lair.ancient == null) return;
        (lair.ents || []).forEach(function (m) { if (m.lairBoss && m.name) m.name = '秘境守衛・' + (m.tag || '頭目'); });   // 原本的洞窟頭目：別跟上古之主搞混
        var who = A.of(L.city); if (!who) return;
        G.msg('傳說：' + C.cityName(L.city) + '城外的「' + lair.name + '」深處，住著' + (who.kind === 'beast' ? '上古神獸' : '上古武將') + ' ' + who.name + '（' + stars(who.tier) + '）' + (who.tier >= 6 ? '——據說要巔峰 200、一身頂級傳奇裝備才打得贏' : ''), '#f0c0f0');
      });
    } catch (e) { console.error(e); }
    return r;
  };

  // 數值固定（別的系統會加成，這裡每幀拉回來）；倒下發獎
  function loot(L, e) {
    var h = G.hero, t = e.ancient, q = C.ensure(h), who = e.ancientName, first = !(q.ancient.kills[who]);
    q.ancient.kills[who] = (q.ancient.kills[who] || 0) + 1;
    var n = 2 + t * 2, il = A.TIER[t].il + 5;
    for (var i = 0; i < n; i++) {
      var qq = i < Math.max(1, t - 2) ? 'unique' : S.rollQuality((G.st.mf || 0) + 300 + t * 100, 3 + t);
      S.dropItem(L, e.x + (i % 4 - 1.5) * 0.8, e.y + 0.8 + Math.floor(i / 4) * 0.8, S.makeItem(il, qq, { cls: h.cls }));
    }
    var g = Math.round((first ? 5000 : 1000) * t * t); h.gold += g;
    G.msg('★★★ 擊敗了' + e.name + '！' + (first ? '（首次擊敗）' : '') + '賞金 ' + g + ' 金', '#ffe0a0');
    S.sound && S.sound('levelup', G.me);
    G.save && G.save();
  }
  var up0 = G.update;
  G.update = function (dt) {
    try {
      var L = G.L;
      if (L && L.city && L.lairs && !L._ancGate) {       // 保險：有上古山洞卻沒有入口（例如讀回來的舊地圖）就補上
        L._ancGate = 1;
        L.lairs.forEach(function (c) { if (c.ancient != null && !L.objs.some(function (o) { return o.kind === 'cavein' && o.anc === 'in'; })) L.objs.push({ kind: 'cavein', anc: 'in', name: '進入' + c.name, x: Math.floor(c.x) + 0.5, y: Math.floor(c.y) + 0.5, lair: c }); });
        L.ents.forEach(function (e) { if (e.ancient && !e.dead && !e.homeRoom) { e.dead = true; e.gone = 1; e.noLoot = 1; e._aLoot = 1; } });   // 舊版留在城外地圖上的上古之主收掉
      }
      if (L && (L.city || L.ancRoom)) L.ents.forEach(function (e) {
        if (!e.ancient) return;
        if (e.dead) { if (!e._aLoot) { e._aLoot = 1; loot(L, e); if (L.ancRoom) { L.objs.push({ kind: 'cavein', anc: 'out', name: '離開' + L.areaName, x: Math.floor(e.x) + 0.5, y: Math.floor(e.y) + 2.5 }); G.msg('大殿中央出現了出口，撿完寶物走過去就能離開', '#d8c090'); } } return; }
        var f = e.fix; if (e.maxHp !== f.hp) { var r = e.hp / e.maxHp; e.maxHp = f.hp; e.hp = Math.max(1, f.hp * Math.min(1, r)); } if (e.dmg !== f.dmg) e.dmg = f.dmg; if (e.def !== f.def) e.def = f.def;
      });
    } catch (err) { console.error(err); }
    return up0.apply(this, arguments);
  };
  A.stars = stars;

  // ---- 上古秘境：另一張隔離的地圖（真正的牆擋視線與投射物）——入口 → 窄窄彎曲的甬道 → 圓形大殿 ----
  A.ROOM = { W: 47, H: 41 };
  A.makeRoom = function (cityL, lair) {
    var who = A.of(cityL.city); if (!who) return null;
    var W = A.ROOM.W, H = A.ROOM.H, L = new S.Level(W, H), cx = Math.floor(W / 2), cy = 13, R = 10;
    L.props = [];
    function open(x, y) { L.set(x, y, 0); }
    // 大殿
    for (var y = 1; y < H - 1; y++) for (var x = 1; x < W - 1; x++) { var dx = (x - cx) / R, dy = (y - cy) / (R * 0.85); if (dx * dx + dy * dy <= 1) open(x, y); }
    // 甬道：從最下面往上，寬 2 格，左右彎兩次
    var path = [[cx, H - 3], [cx, H - 8], [cx - 10, H - 8], [cx - 10, H - 14], [cx + 8, H - 14], [cx + 8, cy + 8], [cx, cy + 8], [cx, cy + 5]];
    for (var i = 0; i + 1 < path.length; i++) {
      var a = path[i], b = path[i + 1], sx = Math.sign(b[0] - a[0]), sy = Math.sign(b[1] - a[1]), px = a[0], py = a[1];
      for (var g = 0; g < 80; g++) { open(px, py); open(px + 1, py); open(px, py + 1); open(px + 1, py + 1); if (px === b[0] && py === b[1]) break; px += sx; py += sy; }
    }
    // 大殿裡的石柱（擋視線，可以拿來躲）
    [[-5, -3], [5, -3], [-6, 3], [6, 3]].forEach(function (o) { L.set(cx + o[0], cy + o[1], 1); L.set(cx + o[0] + 1, cy + o[1], 1); });
    L.ancRoom = { city: cityL.city, who: who.i }; L.mlvl = A.TIER[who.tier].lv; L.diff = G.hero.diff || 0; L.floor = cityL.floor;
    L.theme = Object.assign({}, cityL.theme || {}, { name: '上古秘境', kind: 'rooms', floor: '#3a3630', floor2: '#34302a', wall: '#0e0c0a', wallTop: '#2a2620', deco: '#6a6050', mobs: (cityL.theme && cityL.theme.mobs) || [] });
    L.areaName = (who.kind === 'beast' ? '上古秘境・' : '上古遺跡・') + who.name + '之' + (who.kind === 'beast' ? '窟' : '殿');
    L.bakeSeed = (cityL.mapSeed || 1) * 7 + who.i; L.themeIdx = cityL.themeIdx || 0;
    L.start = { x: cx, y: H - 4 };
    L.objs.push({ kind: 'cavein', anc: 'out', name: '離開' + L.areaName, x: cx + 0.5, y: H - 2.5 });
    L.objs.push({ kind: 'mark', name: '★ ' + who.name + '（' + stars(who.tier) + '）', x: cx + 0.5, y: cy - R + 0.5 });
    L.dmap = L.dist(L.start.x, L.start.y);
    for (var k = 0; k < W * H; k++) L.seen[k] = 1;
    var fake = { ancient: who.i, x: cx + 0.5, y: cy - 1, r: 4, ents: [] };
    var e = A.spawnBoss(L, fake, who); if (e) { e.lair = null; e.x = cx + 0.5; e.y = cy - 1; e.awake = false; e.homeRoom = 1; }
    return L;
  };
  A.enter = function (gate) {
    var L0 = G.L, lair = gate.lair, who = A.of(L0.city); if (!who) return;
    var L = A.makeRoom(L0, lair); if (!L) return;
    // 回來時直接放在山洞外面（洞窟裡面四周是岩壁，只能靠洞口的傳送點出去，容易困住；自動練功也不會走那個傳送點）
    var co = L0.objs.filter(function (o) { return o.kind === 'caveout' && o.to && Math.hypot(o.x - gate.x, o.y - gate.y) < ((lair && lair.r) || 8) + 4; })[0];
    var bx = co ? co.to.x : gate.x, by = co ? co.to.y : gate.y + 1.2;
    if (L0.dist) { var dd = L0.dist(Math.floor(bx), Math.floor(by)), reach = 0; for (var k = 0; k < dd.length && reach < 2000; k++) if (dd[k] > 0) reach++; if (reach < 2000 && L0.start) { bx = L0.start.x; by = L0.start.y; } }
    L.back = { L: L0, x: bx, y: by };
    G.enter(L, L.start.x, L.start.y);
    var shd = document.getElementById('siegehud'); if (shd) shd.hidden = true;
    var wh = document.getElementById('where'); if (wh) wh.textContent = L.areaName;
    G.msg('走進了' + L.areaName + '……四周的岩壁擋住了外面的一切（遠程攻擊也打不進來）', '#d8c090');
    G.msg('大殿深處：' + (who.kind === 'beast' ? '上古神獸 ' : '上古武將 ') + who.name + '（' + stars(who.tier) + '）。走近牠才會醒來。', '#e8c8a0');
  };
  A.leave = function () {
    var L = G.L, b = L && L.back; if (!b) return;
    G.enter(b.L, Math.floor(b.x), Math.floor(b.y));
    G.msg('離開了' + L.areaName, '#c8b898');
    if (S.Conq && S.Conq.hud) S.Conq.hud();
  };
  var int0 = G.interact;
  G.interact = function (o) {
    if (o && o.kind === 'cavein' && o.anc) { if (o.anc === 'in') A.enter(o); else A.leave(); return; }
    return int0.apply(this, arguments);
  };
  // 死在秘境裡：照常回城；在秘境裡不准用「回城」以外的方式離開（地圖上沒有別的出口）
})(window.Sango);
