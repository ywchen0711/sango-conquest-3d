/*
 * 城防：每座城有自己的城牆（材質、高度、厚度、護城河）、守城器械與厚重城門
 *   - 敵城：四面城門緊閉，要先打破城門才進得去；城外有箭樓、投石車、火砲台、床弩、符咒台、毒箭樓
 *   - 器械的攻擊都有預警（地上的圈），看得到就躲得掉；可以先拆掉器械再攻門
 *   - 木門怕火（火焰傷害加成），鐵門、銅門比較硬
 *   - 我軍城池：城門開著，沒有器械，由駐守的武將看守
 */
(function (S) {
  'use strict';
  var G = S.G, C = S.Conq, R = S.Relief, M = R.M;
  var Fo = S.Fort = {};
  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

  // ---- 城牆材質 ----
  var WALL = {
    brick:     { m: M.brick,     a: '#7a6e62', b: '#5a5048', name: '青磚城牆' },
    granite:   { m: M.granite,   a: '#8a8a86', b: '#62625e', name: '花崗石城' },
    marble:    { m: M.marble,    a: '#b0aa9c', b: '#868074', name: '白石帝城' },
    rammed:    { m: M.sandstone, a: '#a8885c', b: '#7e6644', name: '夯土城牆' },
    redstone:  { m: M.redstone,  a: '#9a5a44', b: '#6e3e30', name: '赤岩城牆' },
    wood:      { m: M.board,     a: '#8a6a44', b: '#62482c', name: '木柵城' },
    bamboo:    { m: M.hedge,     a: '#6e7a44', b: '#4e5a30', name: '竹藤寨' },
    rock:      { m: M.rock,      a: '#7a7266', b: '#57504a', name: '山岩關城' }
  };
  // 城門：木門怕火；hp 倍率
  var GATE = { wood: { name: '木門', hp: 1, fire: -40 }, iron: { name: '包鐵城門', hp: 1.5, fire: 10 }, bronze: { name: '銅釘巨門', hp: 2, fire: 25 }, bamboo: { name: '藤竹寨門', hp: 0.7, fire: -60 } };
  // 器械
  var ENG = {
    arrow:   { name: '箭樓',   sprite: 'ftower', roof: '#5a3a2a', cd: 1.7 },
    poison:  { name: '毒箭樓', sprite: 'ftower', roof: '#3e5a2e', cd: 2.0 },
    bolt:    { name: '床弩',   sprite: 'ftower', roof: '#4a4a56', cd: 2.8 },
    thunder: { name: '符咒台', sprite: 'ftower', roof: '#7a6a34', cd: 3.0 },
    fire:    { name: '火砲台', sprite: 'fcata', ball: '#b85a2c', cd: 3.6 },
    rock:    { name: '投石車', sprite: 'fcata', ball: '#7a7268', cd: 5.0 }
  };
  S.FORT_TYPES = ENG;
  // 每座城的特色（h=城牆高、thick=厚度、moat=護城河）
  Fo.SPEC = {
    beiping:   { wall: 'granite', h: 7, thick: 2, gate: 'iron', def: ['arrow', 'bolt'], desc: '易京樓：壕塹十重、高樓林立' },
    jinyang:   { wall: 'rammed', h: 6, thick: 2, gate: 'iron', def: ['arrow', 'rock'], desc: '并州重鎮，夯土高牆' },
    ye:        { wall: 'brick', h: 8, thick: 2, moat: 1, gate: 'bronze', def: ['arrow', 'bolt', 'rock', 'fire'], desc: '袁氏根本，漳水為池，三台高聳' },
    pingyuan:  { wall: 'brick', h: 5, thick: 1, gate: 'wood', def: ['arrow'], desc: '小郡城，城牆低矮' },
    linzi:     { wall: 'rammed', h: 6, thick: 1, gate: 'wood', def: ['arrow', 'thunder'], desc: '齊國故都，黃巾道士登城作法' },
    puyang:    { wall: 'brick', h: 6, thick: 1, gate: 'iron', def: ['arrow', 'fire'], desc: '曹呂大戰之地，城中備有火油' },
    luoyang:   { wall: 'marble', h: 8, thick: 2, moat: 1, gate: 'bronze', def: ['arrow', 'bolt', 'fire', 'rock'], desc: '東漢帝都，十二城門，洛水環繞' },
    changan:   { wall: 'marble', h: 8, thick: 2, moat: 1, gate: 'bronze', def: ['arrow', 'bolt', 'fire'], desc: '西京長安，城高池深' },
    tianshui:  { wall: 'redstone', h: 6, thick: 1, gate: 'iron', def: ['arrow', 'bolt'], desc: '隴右要衝，赤岩為牆' },
    wuwei:     { wall: 'rammed', h: 5, thick: 2, gate: 'wood', def: ['arrow'], desc: '涼州邊城，風沙夯土' },
    xuchang:   { wall: 'brick', h: 8, thick: 2, moat: 1, gate: 'bronze', def: ['arrow', 'bolt', 'rock', 'fire'], desc: '天子所都，曹操親自經營' },
    xiaopei:   { wall: 'wood', h: 4, thick: 1, gate: 'wood', def: ['arrow'], desc: '小城木柵，易攻難守' },
    xiapi:     { wall: 'brick', h: 7, thick: 1, moat: 1, gate: 'iron', def: ['arrow', 'bolt'], desc: '泗水、沂水環城，呂布白門樓' },
    runan:     { wall: 'rammed', h: 5, thick: 1, gate: 'wood', def: ['arrow', 'thunder'], desc: '黃巾餘黨出沒的郡城' },
    shouchun:  { wall: 'brick', h: 7, thick: 1, moat: 1, gate: 'iron', def: ['arrow', 'fire', 'rock'], desc: '袁術僭號之都，淮水為池' },
    jianye:    { wall: 'granite', h: 8, thick: 2, moat: 1, gate: 'bronze', def: ['arrow', 'bolt', 'fire'], desc: '石頭城：依山為城，因江為池' },
    wu:        { wall: 'brick', h: 7, thick: 1, moat: 1, gate: 'iron', def: ['arrow', 'fire', 'bolt'], desc: '江東水城，水門連通' },
    kuaiji:    { wall: 'brick', h: 6, thick: 1, gate: 'wood', def: ['arrow', 'poison'], desc: '山越之地，毒箭防守' },
    wan:       { wall: 'brick', h: 6, thick: 1, gate: 'iron', def: ['arrow', 'rock'], desc: '南陽郡治，張繡曾在此大破曹軍' },
    xinye:     { wall: 'wood', h: 4, thick: 1, gate: 'wood', def: ['arrow'], desc: '小縣木城，怕火' },
    xiangyang: { wall: 'granite', h: 8, thick: 2, moat: 1, gate: 'bronze', def: ['arrow', 'bolt', 'rock', 'fire'], desc: '城高池深，漢水為池，天下堅城' },
    jiangling: { wall: 'brick', h: 7, thick: 2, moat: 1, gate: 'iron', def: ['arrow', 'rock', 'fire'], desc: '荊州重鎮，曹仁死守之城' },
    jiangxia:  { wall: 'brick', h: 6, thick: 1, moat: 1, gate: 'iron', def: ['arrow', 'fire'], desc: '長江咽喉，水寨相連' },
    chaisang:  { wall: 'brick', h: 6, thick: 1, moat: 1, gate: 'iron', def: ['arrow', 'fire'], desc: '周郎練水軍之地' },
    changsha:  { wall: 'redstone', h: 6, thick: 1, gate: 'iron', def: ['arrow', 'arrow'], desc: '老將黃忠的弓手遍布城頭' },
    hanzhong:  { wall: 'rock', h: 7, thick: 2, gate: 'iron', def: ['arrow', 'thunder', 'rock'], desc: '陽平關險，五斗米道符咒護城' },
    zitong:    { wall: 'rock', h: 7, thick: 2, gate: 'iron', def: ['arrow', 'rock'], desc: '劍閣在側，一夫當關' },
    chengdu:   { wall: 'brick', h: 8, thick: 2, moat: 1, gate: 'bronze', def: ['arrow', 'bolt', 'fire'], desc: '天府之國，錦官城' },
    jiangzhou: { wall: 'rock', h: 6, thick: 1, gate: 'iron', def: ['arrow', 'rock'], desc: '巴郡山城，嚴顏鎮守' },
    jianning:  { wall: 'bamboo', h: 4, thick: 1, gate: 'bamboo', def: ['poison', 'poison'], desc: '南中藤竹寨，毒箭密布' }
  };
  Fo.spec = function (id) { return Fo.SPEC[id] || { wall: 'brick', h: 6, thick: 1, gate: 'wood', def: ['arrow'], desc: '' }; };
  Fo.WALL = WALL; Fo.GATE = GATE; Fo.ENG = ENG;

  // ---- 點陣圖：城門、箭樓、投石車 ----
  S.SPRITE_DATA.fgate = [[
    'oooo.oooooo.oooo', 'oaaooaaaaaaooaao', 'oaaaaaaaaaaaaaao', 'oabbbbbbbbbbbbao', 'oaboooooooooobao', 'oabokRkRkRkRobao',
    'oabokRwRkRwRobao', 'oabokRkRkRkRobao', 'oabowwwwwwwwobao', 'oabokRkRkRkRobao', 'oabokRwRkRwRobao', 'oabokRkRkRkRobao',
    'oabowwwwwwwwobao', 'oabokRkRkRkRobao', 'oabokRkRkRkRobao', 'oooooooooooooooo']];
  S.SPRITE_DATA.ftower = [[
    '.....oooooo.....', '....oRRRRRRo....', '...oRRRRRRRRo...', '..oRRRRRRRRRRo..', '....okkkkkko....', '....oaaaaaao....',
    '....oaoaaoao....', '....oaaaaaao....', '....obbbbbbo....', '....oaaaaaao....', '....oaoaaoao....', '....oaaaaaao....',
    '....obbbbbbo....', '...oaaaaaaaao...', '...oaaaaaaaao...', '...oooooooooo...']];
  S.SPRITE_DATA.fcata = [[
    '...........ooo..', '..........oyyyo.', '..........oyyyo.', '.........o.ooo..', '........ok......', '.......ok.......',
    '......ok........', '.....ok.........', '....okko........', '...okRRko.......', '..okRooRko......', '.okRo..oRko.....',
    'okkkkkkkkkkko...', 'oRRRRRRRRRRRo...', '.ooo.....ooo....', '.ooo.....ooo....']];
  var BASE_PAL = { o: '#2a1e14', k: '#7a5430', R: '#5a3c22', w: '#5e626c', y: '#7a7268' };
  S.MONSTERS.fort_gate = { name: '城門', sprite: 'fgate', hp: 1, dmg: 0, ai: 'ranged', speed: 0, scale: 2.7, xp: 6, gen: 1 };
  S.MONSTERS.fort_tower = { name: '箭樓', sprite: 'ftower', hp: 1, dmg: 0, ai: 'ranged', speed: 0, scale: 2.0, xp: 3, gen: 1 };

  // ---- 改建城牆：材質、高度、厚度、垛口、角樓、護城河；敵城封住城門口 ----
  Fo.build = function (L, id) {
    var sp = Fo.spec(id), Wl = WALL[sp.wall], W = L.w, H = L.h, Z = L.z, MT = L.mat;
    var cx = Math.floor(W / 2), cy = Math.floor(H / 2), HW = 8;
    var cz = Math.min(Z[(cy + 3) * W + cx - 4], Z[(cy + 3) * W + cx + 4], Z[(cy - 6) * W + cx - 5], Z[(cy + 5) * W + cx + 5]);   // 城內廣場的地面高度（中央有太守府，不能拿中心格）
    var I = function (x, y) { return y * W + x; };
    var q = C.ensure(G.hero), enemy = q.own[id] !== q.fac;
    var open = function (x, y) { return Math.abs(x - cx) <= 1 || Math.abs(y - cy) <= 1; };
    var killProps = function (i) { L.props = L.props.filter(function (p) { return p.lm || p.y * W + p.x !== i; }); };
    for (var ring = 0; ring < sp.thick; ring++) {
      var r = HW - ring;
      for (var y = cy - r; y <= cy + r; y++) for (var x = cx - r; x <= cx + r; x++) {
        if (Math.abs(x - cx) !== r && Math.abs(y - cy) !== r) continue;
        var i = I(x, y);
        if (open(x, y)) { if (L.tiles[i] === 2) { L.tiles[i] = 0; Z[i] = cz; MT[i] = M.slab; } continue; }
        var corner = Math.abs(x - cx) >= r - 1 && Math.abs(y - cy) >= r - 1;
        Z[i] = cz + sp.h + (ring === 0 && (x + y) % 2 === 0 ? 1 : 0) + (corner ? 2 : 0);   // 外圈垛口、四角角樓
        MT[i] = Wl.m; L.tiles[i] = 2; killProps(i);
      }
    }
    // 護城河：外圈兩格外一圈水，城門口留橋
    if (sp.moat) {
      var mr = HW + 2;
      for (var y2 = cy - mr; y2 <= cy + mr; y2++) for (var x2 = cx - mr; x2 <= cx + mr; x2++) {
        if (Math.abs(x2 - cx) !== mr && Math.abs(y2 - cy) !== mr) continue;
        var j = I(x2, y2); killProps(j);
        if (open(x2, y2)) { Z[j] = cz; MT[j] = M.board; L.tiles[j] = 0; continue; }
        Z[j] = Math.max(0, cz - 1); MT[j] = M.water; L.tiles[j] = 2;
      }
    }
    // 城門：四面門口都有門。敵城的門關著（擋路，要打破）；我軍的門平時開著，守城戰時才關上
    L.fortGates = []; L.fortTowers = [];
    var def = sp.def.indexOf('arrow') < 0 ? ['arrow'].concat(sp.def) : sp.def;   // 每座城都有箭樓
    {
      [['n', 0, -1], ['s', 0, 1], ['w', -1, 0], ['e', 1, 0]].forEach(function (g) {
        var tiles = [];
        for (var ring = 0; ring < sp.thick; ring++) for (var k = -1; k <= 1; k++) {
          var r = HW - ring, tx = g[1] ? cx + g[1] * r : cx + k, ty = g[2] ? cy + g[2] * r : cy + k, ti = I(tx, ty);
          L.tiles[ti] = enemy ? 2 : 0; MT[ti] = M.board; Z[ti] = cz; tiles.push(ti);
        }
        var gx = g[1] ? cx + g[1] * (HW + 1) : cx, gy = g[2] ? cy + g[2] * (HW + 1) : cy;
        L.fortGates.push({ side: g[0], mine: !enemy, tiles: tiles, x: gx + 0.5, y: gy + 0.5 + (g[0] === 'n' ? 0.3 : 0) });
      });
      // 器械：四角 + 門旁（城越大越多）
      var spots = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(function (c) { return [cx + c[0] * (HW + 1), cy + c[1] * (HW + 1)]; });
      spots = spots.concat([[cx - 3, cy - HW - 1], [cx + 3, cy + HW + 1], [cx - HW - 1, cy + 3], [cx + HW + 1, cy - 3]]);   // 門旁箭樓：每座城都有
      if (def.length >= 3) spots = spots.concat([[cx + 3, cy - HW - 1], [cx - 3, cy + HW + 1], [cx - HW - 1, cy - 3], [cx + HW + 1, cy + 3]]);
      spots.forEach(function (p, n) {
        var ti = I(p[0], p[1]); if (L.tiles[ti] !== 0) { L.tiles[ti] = 0; Z[ti] = cz; MT[ti] = M.slab; killProps(ti); }
        L.fortTowers.push({ x: p[0] + 0.5, y: p[1] + 0.5, type: n >= 4 && n < 8 ? (def.indexOf('poison') >= 0 && n % 2 ? 'poison' : 'arrow') : def[n % def.length] });
      });
    }
    L.fortSpec = sp; L.fortCz = cz; L.fortDef = def;
    L.reach = L.dist(L.center.x, L.center.y);
    return L;
  };

  // ---- 進城時把城門與器械生出來 ----
  var DF = function (L) { return S.DIFFS[L.diff || 0]; };
  Fo.spawn = function (L) {
    if (L.fortSpawned || !L.fortGates) return; L.fortSpawned = 1;
    var sp = L.fortSpec, Wl = WALL[sp.wall], Gt = GATE[sp.gate], lv = L.mlvl, D = DF(L);
    var pal = Object.assign({}, BASE_PAL, { a: Wl.a, b: Wl.b });
    L.fortGates.forEach(function (g) {
      if (g.mine) return;
      var e = S.spawnMonster(L, 'fort_gate', g.x, g.y, { mlvl: lv, def: Object.assign({}, S.MONSTERS.fort_gate, { name: Gt.name, pal: pal }) });
      var hp = S.monHp(lv) * D.hp * (16 + sp.h) * Gt.hp;
      e.maxHp = e.hp = hp; e.dmg = 0; e.def *= 2; e.fort = 'gate'; e.fgate = g; e.facing = 1; e.home = { x: g.x, y: g.y };
      e.res = { fire: Gt.fire, cold: 60, light: 40, poison: 100, magic: 20, phys: 0 };
      e.tag = ({ n: '北', s: '南', w: '西', e: '東' })[g.side] + '門'; e.name = e.tag + '・' + Gt.name;
      g.ent = e;
    });
    Fo.towers(L);
  };
  Fo.gateHp = function (L) { var sp = L.fortSpec, D = DF(L); return S.monDmg(L.mlvl) * D.dmg * (60 + sp.h * 6) * GATE[sp.gate].hp; };
  // 器械；我軍城池的器械是友軍（不會被打，專射來犯的敵人）
  Fo.towers = function (L) {
    var sp = L.fortSpec, Wl = WALL[sp.wall], lv = L.mlvl, D = DF(L), q = C.ensure(G.hero), mine = q.own[L.city] === q.fac;
    var pal = Object.assign({}, BASE_PAL, { a: Wl.a, b: Wl.b });
    L.fortTowers.forEach(function (t) {
      var E = ENG[t.type], tp = Object.assign({}, pal, E.roof ? { R: E.roof } : {}, E.ball ? { y: E.ball } : {});
      var e = S.spawnMonster(L, 'fort_tower', t.x, t.y, { mlvl: lv, def: Object.assign({}, S.MONSTERS.fort_tower, { name: E.name, sprite: E.sprite, pal: tp }) });
      e.maxHp = e.hp = S.monHp(lv) * D.hp * 4; e.dmg = S.monDmg(lv) * D.dmg; e.fort = 'tower'; e.ftype = t.type; e.facing = 1;
      e.fcd = 1 + Math.random() * 2; e.home = { x: t.x, y: t.y }; e.tag = E.name; e.def *= 1.5;
      e.res = { fire: 20, cold: 40, light: 30, poison: 100, magic: 10, phys: 0 };
      if (mine) { e.kind = 'ally'; e.side = 0; e.mine = 1; e.dmg *= 1.4; e.name = '我軍' + E.name; }
    });
  };

  // ---- 器械攻擊（預警圈 → 落下）----
  var pend = [];
  function sideZero(L) { return [G.me].concat(L.ents.filter(function (o) { return o.kind === 'minion' && !o.dead; })).filter(function (o) { return o && !o.dead && !(o === G.me && G.dead); }); }
  function hostiles(L) { return L.ents.filter(function (o) { return o.kind === 'mon' && !o.dead && !o.fort && o.side !== 0; }); }
  function victims(L, e) { return e.mine ? hostiles(L) : sideZero(L); }
  function fire(L, e, tgt) {
    var d = e.dmg, k = e.ftype, x = tgt.x, y = tgt.y;
    e.atkAnim = 0.3; e.atkKind = 'ranged';
    if (k === 'arrow' || k === 'poison' || k === 'bolt') {
      S.fx({ kind: 'line', arrow: 1, h0: 2.2, x: e.x, y: e.y, x2: x, y2: y, color: k === 'poison' ? '#6a8a3a' : k === 'bolt' ? '#8a8a90' : '#a08a64', dur: Math.max(0.15, Math.hypot(x - e.x, y - e.y) / 24) });
      var pk = k === 'poison' ? { phys: d * 0.35, poison: d * 0.5 } : k === 'bolt' ? { phys: d * 1.1 } : { phys: d * 0.5 };
      if (k === 'bolt') {      // 床弩：貫穿一直線
        victims(L, e).forEach(function (o) {
          var vx = x - e.x, vy = y - e.y, len = Math.hypot(vx, vy) || 1, t = ((o.x - e.x) * vx + (o.y - e.y) * vy) / len;
          if (t > 0 && t < len + 2 && Math.abs((o.x - e.x) * vy - (o.y - e.y) * vx) / len < 0.6) S.hit(e, o, pk, { ranged: 1 });
        });
      } else S.hit(e, tgt, pk, { ranged: 1 });
      return;
    }
    var r = k === 'rock' ? 2.2 : k === 'fire' ? 1.7 : 1.2, wait = k === 'rock' ? 1.3 : k === 'fire' ? 0.95 : 0.7;
    var col = k === 'rock' ? '#8a7a60' : k === 'fire' ? '#b8602c' : '#a89a50';
    S.fx({ kind: 'ring', x: x, y: y, r: r, color: col, dur: wait });
    pend.push({ t: wait, x: x, y: y, r: r, src: e, mine: e.mine, pk: k === 'rock' ? { phys: d * 1.8 } : k === 'fire' ? { fire: d * 1.3 } : { light: d * 1.2 }, col: col });
  }
  Fo.update = function (dt) {
    var L = G.L; if (!L || !L.fortSpawned) return;
    for (var i = pend.length - 1; i >= 0; i--) {
      var p = pend[i]; p.t -= dt; if (p.t > 0) continue; pend.splice(i, 1);
      if (G.L !== L) continue;
      S.fx({ kind: 'ring', x: p.x, y: p.y, r: p.r, color: p.col, dur: 0.25, fill: 1 });
      (p.mine ? hostiles(L) : sideZero(L)).forEach(function (o) { if (Math.hypot(o.x - p.x, o.y - p.y) < p.r) S.hit(p.src, o, p.pk, {}); });
    }
    L.ents.forEach(function (e) {
      if (!e.fort) return;
      e.cd = 99; e.facing = 1;
      if (e.home && !e.dead) { e.x = e.home.x; e.y = e.home.y; }
      if (e.fort === 'gate' && e.mine) return;
      if (e.fort === 'gate') {
        if (e.dead && !e.fgate.broken) {
          e.fgate.broken = 1;
          e.fgate.tiles.forEach(function (ti) { L.tiles[ti] = 0; L.mat[ti] = M.slab; });
          L.reach = L.dist(L.center.x, L.center.y);
          G.msg('★ 攻破了' + e.tag + '！殺進城去！', '#ffd070'); S.sound && S.sound('generalDeath', e);
        }
        return;
      }
      if (e.dead || G.dead) return;
      e.fcd -= dt; if (e.fcd > 0) return;
      var tgt = null, best = 11.5;
      victims(L, e).forEach(function (o) { var dd = dist(e, o) - (o === G.me ? 1.5 : 0); if (dd < best) { best = dd; tgt = o; } });
      if (!tgt) { e.fcd = 0.5; return; }
      e.fcd = ENG[e.ftype].cd * (0.85 + Math.random() * 0.3);
      fire(L, e, tgt);
    });
  };
  // 主角在城牆外、城門還沒破：回傳最近的城門（自動練功用）
  Fo.blocking = function (L, me) {
    if (!L.fortGates || !L.fortGates.some(function (g) { return !g.mine; })) return null;
    var cx = Math.floor(L.w / 2), cy = Math.floor(L.h / 2);
    var inside = Math.abs(me.x - cx - 0.5) < 8 && Math.abs(me.y - cy - 0.5) < 8;
    if (inside || L.fortGates.some(function (g) { return g.broken; })) return null;
    var best = null; L.fortGates.forEach(function (g) { if (g.ent && !g.ent.dead && (!best || dist(me, g.ent) < dist(me, best))) best = g.ent; });
    return best;
  };
  // 攻下城池：城門全開、器械撤除
  Fo.open = function (L) {
    (L.fortGates || []).forEach(function (g) { g.broken = 0; g.mine = true; g.ent = null; g.tiles.forEach(function (ti) { L.tiles[ti] = 0; L.mat[ti] = M.board; }); });
    L.ents.forEach(function (e) { if (e.fort && !e.dead) { e.dead = true; e.deathT = 0.3; e.xp = 0; e.noLoot = 1; } });
    pend = [];
    L.reach = L.dist(L.center.x, L.center.y);
    if (L.fortSpawned) Fo.towers(L);                 // 換上我軍的箭樓
  };
  // 守城戰：關上我軍的城門（門變成有耐久的友軍物件，敵軍要打破才進得來）
  Fo.closeGates = function (L) {
    var sp = L.fortSpec, Wl = WALL[sp.wall], Gt = GATE[sp.gate], hp = Fo.gateHp(L);
    (L.fortGates || []).forEach(function (g) {
      if (!g.mine) return;
      g.broken = 0; g.tiles.forEach(function (ti) { L.tiles[ti] = 2; L.mat[ti] = M.board; });
      var e = S.spawnMonster(L, 'fort_gate', g.x, g.y, { mlvl: L.mlvl, def: Object.assign({}, S.MONSTERS.fort_gate, { name: Gt.name, pal: Object.assign({}, BASE_PAL, { a: Wl.a, b: Wl.b }) }) });
      e.kind = 'ally'; e.side = 0; e.mine = 1; e.fort = 'gate'; e.fgate = g; e.home = { x: g.x, y: g.y }; e.dmg = 0;
      e.maxHp = e.hp = hp; e.tag = ({ n: '北', s: '南', w: '西', e: '東' })[g.side] + '門'; e.name = '我軍' + e.tag; g.ent = e;
    });
    L.reach = L.dist(L.center.x, L.center.y);
  };
  Fo.breakGate = function (L, g) {
    if (g.broken) return; g.broken = 1;
    g.tiles.forEach(function (ti) { L.tiles[ti] = 0; L.mat[ti] = M.slab; });
    if (g.ent && !g.ent.dead) { g.ent.dead = true; g.ent.deathT = 0.3; }
    L.reach = L.dist(L.center.x, L.center.y);
  };
  Fo.openGates = function (L) {
    (L.fortGates || []).forEach(function (g) {
      if (!g.mine) return; g.broken = 0;
      g.tiles.forEach(function (ti) { L.tiles[ti] = 0; L.mat[ti] = M.board; });
      if (g.ent && !g.ent.dead) { g.ent.dead = true; g.ent.deathT = 0.01; g.ent.gone = 1; } g.ent = null;
    });
    L.reach = L.dist(L.center.x, L.center.y);
  };

  // ---- 掛鉤 ----
  var make0 = C.make;
  C.make = function (id, diff) { return Fo.build(make0(id, diff), id); };
  var go0 = C.go;
  C.go = function (id, from, fresh) {
    var r = go0.apply(this, arguments), L = G.L;
    if (L && L.city === id) {
      Fo.spawn(L);
      var sp = Fo.spec(id), q = C.ensure(G.hero);
      if (q.own[id] !== q.fac) G.msg('【' + C.cityName(id) + '】' + WALL[sp.wall].name + '・' + GATE[sp.gate].name + '：' + sp.desc + '。守城器械：' + sp.def.map(function (k) { return ENG[k].name; }).filter(function (v, i, a) { return a.indexOf(v) === i; }).join('、') + (GATE[sp.gate].fire < 0 ? '（城門怕火）' : ''), '#d8c8a0');
    }
    return r;
  };
  var cap0 = C.capture;
  C.capture = function (id) { var r = cap0.apply(this, arguments); if (G.L && G.L.city === id) Fo.open(G.L); return r; };
  var upd0 = G.update;
  G.update = function (dt) { upd0.apply(this, arguments); Fo.update(dt); };
})(window.Sango);
