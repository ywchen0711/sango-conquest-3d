/*
 * 攻城戰略（積木版新增）：讓攻城不再是「打破一扇門、衝進去砍太守」
 *   - 守軍士氣 0–100：士氣越高，太守越難打（受到的傷害 ×0.15 起），太守的攻擊也越痛
 *       拆箭樓、破城門、砍倒帥旗、燒糧倉、打倒副將、殺守軍都會讓士氣下降
 *   - 帥旗：城內兩三面大旗，旗下的守軍傷害 +30%；砍倒一面士氣 −14
 *   - 糧倉：怕火（火焰傷害 ×2），燒掉士氣 −18
 *   - 烽火台：靠近時守軍會點火求援（3 秒），點起來就有援軍殺到；先拆掉就不會
 *   - 太守：血量剩 66%、33% 時召親衛隊；士氣高時每隔一陣子城內派出援軍
 *   - 密道：部分城外有一口古井，走進去直接通到城內（繞過城門，但城門口的器械照打）
 *   - 城池地形：江城有大河切過（只有原本的道路變成橋）、山城有山脊峽谷與落石、
 *     帝都有甕城、濮陽鄴城有火油田、南中有瘴氣林、北方邊城有烽火台、西涼有沙塵旋風
 */
(function (S) {
  'use strict';
  var G = S.G, C = S.Conq, R = S.Relief, M = R.M, Fo = S.Fort;
  var A = S.Assault = {};
  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
  function hsh(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { var s = seed >>> 0 || 1; return function () { s = (Math.imul(s, 1103515245) + 12345) >>> 0; return (s >>> 8) / 16777216; }; }

  // ---- 每座城的地形特色 ----
  A.TERRAIN = {
    river:   { name: '大江橫流', desc: '大河把城外切開，只有道路架著橋', cities: ['shouchun', 'jianye', 'wu', 'jiangling', 'jiangxia', 'chaisang', 'xiapi'] },
    barbican:{ name: '甕城', desc: '城門外再築一圈甕城，入口開在側面，困在裡面會被箭樓夾擊', cities: ['luoyang', 'changan', 'xuchang', 'ye', 'xiangyang', 'chengdu', 'jianye'] },
    pass:    { name: '山脊峽谷', desc: '山脊夾出狹窄的峽谷，山上不時有落石', cities: ['hanzhong', 'zitong', 'jiangzhou', 'tianshui', 'jinyang'] },
    oil:     { name: '火油田', desc: '地上潑滿火油，守軍不時點火，地面冒煙就快跑', cities: ['puyang', 'ye', 'jiangxia', 'shouchun', 'linzi'] },
    miasma:  { name: '瘴氣林', desc: '有毒的瘴氣在林間飄移，待在裡面會中毒', cities: ['jianning', 'kuaiji', 'changsha', 'jiangzhou'] },
    beacon:  { name: '烽火台', desc: '城外有烽火台，靠近時守軍會點火召來援軍，先拆掉它', cities: ['beiping', 'pingyuan', 'xiaopei', 'wan', 'xinye', 'runan', 'wuwei', 'jinyang', 'linzi', 'xiapi'] },
    sand:    { name: '沙塵旋風', desc: '沙塵旋風在城外遊走，捲到會被吹開、受傷', cities: ['wuwei', 'tianshui', 'beiping'] }
  };
  A.features = function (id) { return Object.keys(A.TERRAIN).filter(function (k) { return A.TERRAIN[k].cities.indexOf(id) >= 0; }); };
  A.hasTunnel = function (id) { return hsh(id + 'tunnel') % 10 < 4; };

  // 從城門到城中心的路（沿著距離場往下走），切地形時保留這些格子
  // 敵城城門是關著的（擋路），算距離時暫時當作打開
  function distOpen(L) {
    var saved = [];
    (L.fortGates || []).forEach(function (g) { g.tiles.forEach(function (ti) { saved.push([ti, L.tiles[ti]]); L.tiles[ti] = 0; }); });
    var d = L.dist(L.center.x, L.center.y);
    saved.forEach(function (p) { L.tiles[p[0]] = p[1]; });
    return d;
  }
  A.distOpen = distOpen;
  function keepPaths(L) {
    var W = L.w, keep = new Uint8Array(W * L.h), d = distOpen(L);
    var pts = Object.keys(L.gates).map(function (k) { return L.gates[k]; });
    L.objs.forEach(function (o) { if (o.kind === 'road') pts.push({ x: Math.floor(o.x), y: Math.floor(o.y) }); });
    pts.forEach(function (g) {
      var x = g.x, y = g.y, n = 0;
      if (d[y * W + x] < 0) return;
      while (n++ < 4000) {
        for (var oy = -1; oy <= 1; oy++) for (var ox = -1; ox <= 1; ox++) { var qx = x + ox, qy = y + oy; if (qx >= 0 && qy >= 0 && qx < W && qy < L.h) keep[qy * W + qx] = 1; }
        var cur = d[y * W + x]; if (cur <= 0) break;
        var bx = -1, by = -1, bd = cur;
        for (var k = 0; k < 8; k++) { var dx = [1, -1, 0, 0, 1, 1, -1, -1][k], dy = [0, 0, 1, -1, 1, -1, 1, -1][k], v = d[(y + dy) * W + x + dx]; if (v >= 0 && v < bd) { bd = v; bx = x + dx; by = y + dy; } }
        if (bx < 0) break; x = bx; y = by;
      }
    });
    return keep;
  }
  function nearCity(L, x, y, pad) { var cx = Math.floor(L.w / 2), cy = Math.floor(L.h / 2); return Math.max(Math.abs(x - cx), Math.abs(y - cy)) <= 8 + (pad || 3); }
  function killProp(L, i) { L.props = L.props.filter(function (p) { return p.lm || p.y * L.w + p.x !== i; }); }

  function carveRiver(L, rnd, keep) {
    var W = L.w, H = L.h, cx = Math.floor(W / 2), cy = Math.floor(H / 2), vert = rnd() < 0.5, side = rnd() < 0.5 ? -1 : 1;
    var bb = A.features(L.city || '').indexOf('barbican') >= 0 || A.features(L.cityId || '').indexOf('barbican') >= 0 ? 6 : 0, off = 14 + bb + Math.floor(rnd() * 3), base = (vert ? cx : cy) + side * off, wz = 0, bridges = [];
    var span = vert ? H : W;
    for (var t = 1; t < span - 1; t++) {
      var c = Math.round(base + Math.sin(t * 0.13 + rnd() * 0.02) * 2.5), half = 2;
      for (var k = -half; k <= half; k++) {
        var x = vert ? c + k : t, y = vert ? t : c + k; if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1) continue;
        if (nearCity(L, x, y, 2 + bb)) continue;
        var i = y * W + x;
        if (keep[i]) { L.mat[i] = M.board; if (L.tiles[i] === 3) { L.tiles[i] = 0; killProp(L, i); } bridges.push(i); continue; }   // 橋
        killProp(L, i); L.tiles[i] = 2; L.mat[i] = M.water; L.z[i] = Math.max(0, L.z[i] - 1); wz++;
      }
    }
    return wz > 20;
  }
  function carveBarbican(L) {
    var W = L.w, cx = Math.floor(W / 2), cy = Math.floor(L.h / 2), sp = L.fortSpec || { h: 6 }, cz = L.fortCz || L.z[(cy + 3) * W + cx], made = 0;
    var mat = Fo.WALL[sp.wall] ? Fo.WALL[sp.wall].m : M.brick, r0 = 8 + (sp.moat ? 3 : 2), r1 = r0 + 3;
    [['n', 0, -1], ['s', 0, 1], ['w', -1, 0], ['e', 1, 0]].forEach(function (g, gi) {
      var open = gi % 2 ? 1 : -1;   // 入口開在左或右側
      for (var a = r0; a <= r1; a++) for (var b = -3; b <= 3; b++) {
        var front = a === r1, sideW = Math.abs(b) === 3;
        if (!front && !sideW) continue;
        if (sideW && b === 3 * open && a < r1) continue;       // 側邊入口
        var x = g[1] ? cx + g[1] * a : cx + b, y = g[2] ? cy + g[2] * a : cy + b;
        if (x < 2 || y < 2 || x >= W - 2 || y >= L.h - 2) continue;
        var i = y * W + x; killProp(L, i); L.tiles[i] = 2; L.mat[i] = mat; L.z[i] = cz + Math.max(3, sp.h - 2) + ((x + y) % 2 && front ? 1 : 0); made++;
      }
      // 甕城內的地面壓平
      for (var a2 = r0; a2 < r1; a2++) for (var b2 = -2; b2 <= 2; b2++) { var x2 = g[1] ? cx + g[1] * a2 : cx + b2, y2 = g[2] ? cy + g[2] * a2 : cy + b2, j = y2 * W + x2; if (L.tiles[j] === 3) { L.tiles[j] = 0; killProp(L, j); } if (L.tiles[j] === 0) { L.z[j] = cz; L.mat[j] = M.slab; } }
      // 甕城外一格補平，入口要走得到
      for (var a3 = r0 - 1; a3 <= r1 + 1; a3++) { var b3 = 4 * open, x3 = g[1] ? cx + g[1] * a3 : cx + b3, y3 = g[2] ? cy + g[2] * a3 : cy + b3, k3 = y3 * W + x3; if (x3 > 1 && y3 > 1 && x3 < W - 1 && y3 < L.h - 1 && L.mat[k3] !== M.water) { L.tiles[k3] = 0; L.z[k3] = cz; killProp(L, k3); if (L.mat[k3] === M.rock) L.mat[k3] = M.dirt; } }
    });
    return made > 0;
  }
  function carveRidges(L, rnd, keep) {
    var W = L.w, H = L.h, n = 0;
    for (var r = 0; r < 6; r++) {
      var x = 3 + rnd() * (W - 6), y = 3 + rnd() * (H - 6), a = rnd() * 6.283, len = 10 + rnd() * 14;
      for (var s = 0; s < len; s++) {
        x += Math.cos(a); y += Math.sin(a); a += (rnd() - 0.5) * 0.5;
        for (var w = -1; w <= 1; w++) {
          var px = Math.round(x + Math.cos(a + 1.57) * w), py = Math.round(y + Math.sin(a + 1.57) * w);
          if (px < 2 || py < 2 || px >= W - 2 || py >= H - 2 || nearCity(L, px, py, 4)) continue;
          var i = py * W + px; if (keep[i] || L.mat[i] === M.water) continue;
          killProp(L, i); L.tiles[i] = 2; L.mat[i] = M.rock; L.z[i] = L.z[i] + 4 + (w === 0 ? 2 : 0); n++;
        }
      }
    }
    return n > 20;
  }
  function paintPatches(L, rnd, keep, matK, count, rad) {
    var W = L.w, H = L.h, out = [];
    for (var t = 0, tries = 0; t < count && tries < 200; tries++) {
      var x = 4 + Math.floor(rnd() * (W - 8)), y = 4 + Math.floor(rnd() * (H - 8));
      if (nearCity(L, x, y, 3) || L.tiles[y * W + x] !== 0) continue;
      if (out.some(function (o) { return Math.hypot(o.x - x, o.y - y) < rad * 2.5; })) continue;
      out.push({ x: x + 0.5, y: y + 0.5, r: rad }); t++;
      if (matK) for (var oy = -rad; oy <= rad; oy++) for (var ox = -rad; ox <= rad; ox++) { if (ox * ox + oy * oy > rad * rad) continue; var qx = x + ox, qy = y + oy; if (qx < 1 || qy < 1 || qx >= W - 1 || qy >= H - 1) continue; var i = qy * W + qx; if (L.tiles[i] === 0 && L.mat[i] !== M.water) L.mat[i] = matK; }
    }
    return out;
  }

  // ---- 掛上 C.make：城池生成後再改地形 ----
  var make0 = C.make;
  C.make = function (id, diff) {
    var L = make0.apply(this, arguments);
    try { decorate(L, id); } catch (e) { console.warn('assault decorate', e); }
    return L;
  };
  function decorate(L, id) {
    var q = C.ensure(G.hero), enemy = q.own[id] !== q.fac, rnd = rng(hsh(id) ^ (Date.now() & 0xffff));
    L.cityId = id;
    var feats = A.features(id), keep = keepPaths(L), done = [];
    L.assault = { feats: [], hz: [], beacons: [], tunnel: null, enemy: enemy };
    feats.forEach(function (f) {
      var ok = false;
      if (f === 'river') ok = carveRiver(L, rnd, keep);
      else if (f === 'barbican') ok = carveBarbican(L);
      else if (f === 'pass') ok = carveRidges(L, rnd, keep);
      else if (f === 'oil') { L.assault.oil = paintPatches(L, rnd, keep, M.ash, 7, 2); ok = L.assault.oil.length > 0; }
      else if (f === 'miasma') { L.assault.fog = paintPatches(L, rnd, keep, null, 5, 3).map(function (p) { p.vx = (rnd() - 0.5) * 0.6; p.vy = (rnd() - 0.5) * 0.6; p.hx = p.x; p.hy = p.y; return p; }); ok = L.assault.fog.length > 0; }
      else if (f === 'beacon') { L.assault.beaconAt = paintPatches(L, rnd, keep, null, 2, 1); ok = L.assault.beaconAt.length > 0; }
      else if (f === 'sand') { L.assault.wind = paintPatches(L, rnd, keep, null, 3, 1).map(function (p) { p.a = rnd() * 6.283; return p; }); ok = L.assault.wind.length > 0; }
      if (ok) done.push(f);
    });
    L.assault.feats = done;
    // 新手保護：三級以下時，自己的城裡不出精英怪群（第一場仗不會被勇猛的騎兵秒掉）
    if (!enemy && G.hero && G.hero.lvl <= 3) L.spawns.forEach(function (sp) { if (sp.elite === 'champion') sp.elite = null; });
    // 密道：城外一口古井 → 城內
    if (enemy && A.hasTunnel(id)) {
      var cx = Math.floor(L.w / 2), cy = Math.floor(L.h / 2), d = null;
      for (var t = 0; t < 60 && !d; t++) {
        var a = rnd() * 6.283, rr = 12 + rnd() * 6, x = Math.floor(cx + Math.cos(a) * rr), y = Math.floor(cy + Math.sin(a) * rr);
        if (x > 2 && y > 2 && x < L.w - 3 && y < L.h - 3 && L.tiles[y * L.w + x] === 0) d = { x: x, y: y };
      }
      if (d) { var o = { kind: 'tunnel', name: '古井（密道）', x: d.x + 0.5, y: d.y + 0.5, to: { x: cx + 3.5, y: cy + 4.5 } }; L.objs.push(o); L.assault.tunnel = o; }
    }
    // 敵城城內的街巷：四角各一座民宅，巷戰有轉角可以躲箭
    if (enemy) {
      var hcx = Math.floor(L.w / 2), hcy = Math.floor(L.h / 2);
      [[-4, -2], [3, -2], [-4, 3], [3, 3]].forEach(function (o, n) {
        var x0 = hcx + o[0], y0 = hcy + o[1], cells = [[x0, y0], [x0 + 1, y0], [x0, y0 - 1], [x0 + 1, y0 - 1]];
        if (!cells.every(function (c) { return L.tiles[c[1] * L.w + c[0]] === 0; })) return;
        cells.forEach(function (c) { L.tiles[c[1] * L.w + c[0]] = 3; });
        L.props.push({ kind: 'pavilion', lm: 1, house: 1, x: x0, y: y0, w: 2, ih: 2, v: (hsh(id) >> n) & 15 });
      });
    }
    // 重算可走範圍：新地形之後每個城門都要走得到城中心，走不到的格子封起來
    var dd = distOpen(L);
    var okAll = Object.keys(L.gates).every(function (k) { var g = L.gates[k]; return dd[g.y * L.w + g.x] >= 0; });
    if (!okAll) {     // 保險：把保留路線整條打通
      for (var i = 0; i < keep.length; i++) if (keep[i] && L.tiles[i] === 2 && (L.mat[i] === M.water || L.mat[i] === M.rock)) { L.tiles[i] = 0; L.mat[i] = M.board; }
    }
    L.reach = L.dist(L.center.x, L.center.y);
  }

  // ---- 進城：生出帥旗、糧倉、烽火台，設定士氣 ----
  var SIEGE_OBJ = { banner: { name: '帥旗', hp: 3 }, granary: { name: '糧倉', hp: 5 }, beacon: { name: '烽火台', hp: 2.5 } };
  // ---- 亂世輪迴（統一天下後重來）：敵城更強、每座城有亂世詞綴、賞賜更好 ----
  A.cycle = function () { var h = G.hero; return h ? (h.cycle || 0) : 0; };
  var MUTS = {
    elite:  { name: '精兵', desc: '守軍生命 +40%', apply: function (L) { L.mutElite = 1; } },
    iron:   { name: '鐵壁', desc: '城門與器械更硬', apply: function (L) { L.ents.forEach(function (e) { if (e.fort && !e.mine) { e.maxHp *= 1.6; e.hp = e.maxHp; } }); } },
    proud:  { name: '士氣高昂', desc: '士氣下降減少 30%', apply: function (L, as) { as.moraleMul = 0.7; } },
    twin:   { name: '雙將', desc: '太守身邊多一員猛將', apply: function (L) { var c = L.sideBossAt || L.center; var e = S.spawnMonster(L, 'ironRider', c.x + 2.5, c.y + 1, { mlvl: L.mlvl, elite: 'unique' }); if (e) { e.name = '猛將・' + (['顏良', '文醜', '華雄', '紀靈', '高順', '張郃', '龐德', '甘寧'][Math.floor(Math.random() * 8)]); e.maxHp *= 1.8; e.hp = e.maxHp; } } },
    ambush: { name: '伏兵', desc: '進城 25 秒後兩路伏兵殺出', apply: function (L, as) { as.ambushT = 25; } },
    oilall: { name: '火攻', desc: '城外到處是火油', apply: function (L, as) { var rnd = rng(Date.now()); var extra = paintPatches(L, rnd, new Uint8Array(L.w * L.h), M.ash, 6, 2); as.oil = (as.oil || []).concat(extra); } }
  };
  A.MUTS = MUTS;
  var lvl0 = C.lvl;
  C.lvl = function (h, id) { return lvl0.apply(this, arguments) + (h && h.cycle ? h.cycle * 6 : 0); };
  var win0 = C.checkWin;
  C.checkWin = function (h) {
    var q = h.conq, all = C.mine(h).length >= Object.keys(C.CITIES).length;
    if (all && !q.cycled) { q.cycled = 1; h.cycle = (h.cycle || 0) + 1; G.msg('亂世未了⋯⋯若重新爭霸，將進入亂世第 ' + (h.cycle + 1) + ' 輪：敵城 +' + h.cycle * 6 + ' 級、每城帶亂世詞綴、賞賜更豐厚', '#ffb080'); }
    return win0.apply(this, arguments);
  };
  // 軍令：每次攻城抽 2–3 條，完成越多，攻下時賞賜越好
  var ORDERS = {
    fast:     { name: '四分鐘內攻下', test: function (L, as) { return as.tk <= 240; }, live: function (L, as) { return as.tk <= 240 ? Math.floor((240 - as.tk) / 60) + ':' + ('0' + Math.floor((240 - as.tk) % 60)).slice(-2) : '逾時'; }, end: 1 },
    granary:  { name: '燒掉糧倉', test: function (L, as) { return as.objs.some(function (e) { return e.siegeObj === 'granary' && e.dead; }); } },
    banners:  { name: '砍倒所有帥旗', test: function (L, as) { return as.objs.filter(function (e) { return e.siegeObj === 'banner'; }).every(function (e) { return e.dead; }); } },
    towers:   { name: '拆光守城器械', test: function (L) { return !L.ents.some(function (e) { return e.fort === 'tower' && !e.dead && !e.mine; }); } },
    deputies: { name: '擊敗所有副將', test: function (L) { var d = L.ents.filter(function (e) { return e.deputy; }); return d.length > 0 && d.every(function (e) { return e.dead; }); }, need: function (L) { return L.ents.some(function (e) { return e.deputy; }); } },
    allgates: { name: '攻破兩座以上城門', test: function (L) { return (L.fortGates || []).filter(function (g) { return g.broken; }).length >= 2; } },
    rout:     { name: '士氣打到 0 再斬太守', test: function (L, as) { return as.morale <= 0; } },
    tunnel:   { name: '從密道潛入', test: function (L, as) { return !!as.tunUsed; }, need: function (L, as) { return !!as.tunnel; } },
    beacon:   { name: '烽火一座都沒點起', test: function (L, as) { return !as.beacons.some(function (b) { return b.lit; }); }, need: function (L, as) { return as.beacons.length > 0; }, end: 1 }
  };
  A.ORDERS = ORDERS;
  function pickOrders(L, as) {
    var keys = Object.keys(ORDERS).filter(function (k) { return !ORDERS[k].need || ORDERS[k].need(L, as); });
    keys.sort(function () { return Math.random() - 0.5; });
    return keys.slice(0, L.mlvl >= 30 ? 3 : 2).map(function (k) { return { k: k, done: 0 }; });
  }
  function reward(L, as) {
    var h = G.hero, n = 0, lines = [];
    (as.orders || []).forEach(function (o) { var O = ORDERS[o.k]; if (o.done || O.test(L, as)) { o.done = 1; n++; } lines.push((o.done ? '✔ ' : '✘ ') + O.name); });
    var cyc = A.cycle(), gold = Math.round(n * (120 + L.mlvl * 25) * (1 + cyc * 0.5)); if (gold) { h.gold += gold; }
    var me = G.me;
    for (var i = 0; i < n; i++) S.dropItem(L, me.x + (i - 1) * 0.8, me.y + 0.8, S.makeItem(L.mlvl, S.rollQuality(G.st.mf + cyc * 60, 1.5 + i * 1.2 + cyc * 0.4), { cls: h.cls }));
    if (n === (as.orders || []).length && n) { S.dropItem(L, me.x, me.y - 0.8, S.makeItem(L.mlvl + 2, S.rollQuality(G.st.mf + 200, 4), { cls: h.cls })); if (S.makeRune && S.rollRune) S.dropItem(L, me.x + 0.8, me.y - 0.8, S.makeRune(S.rollRune(L.mlvl))); }
    var grade = !as.orders || !as.orders.length ? '' : n === as.orders.length ? '甲上' : n >= 2 ? '甲' : n === 1 ? '乙' : '丙';
    G.msg('【戰功評定 ' + grade + '】' + lines.join('　') + (gold ? '　賞金 ' + gold : '') + (n === (as.orders || []).length && n ? '　軍令全數達成，另賜寶物！' : ''), '#ffd890');
    h.conqStats = h.conqStats || { sieges: 0, perfect: 0 }; h.conqStats.sieges++; if (grade === '甲上') h.conqStats.perfect++;
  }
  function spawnObj(L, kind, x, y) {
    if (L.solid(x, y)) return null;
    var def = Object.assign({}, S.MONSTERS.fort_tower, { name: SIEGE_OBJ[kind].name, sprite: 'ftower' });
    var e = S.spawnMonster(L, 'fort_tower', x, y, { mlvl: L.mlvl, def: def });
    var D = S.DIFFS[L.diff || 0];
    e.maxHp = e.hp = S.monHp(L.mlvl) * D.hp * SIEGE_OBJ[kind].hp; e.dmg = 0; e.siegeObj = kind; e.home = { x: x, y: y }; e.tag = SIEGE_OBJ[kind].name; e.name = SIEGE_OBJ[kind].name;
    e.res = kind === 'granary' ? { fire: -100, cold: 50, light: 20, poison: 100, magic: 0, phys: 0 } : { fire: 0, cold: 40, light: 30, poison: 100, magic: 10, phys: 0 };
    e.speed = 0; e.cd = 99; e.facing = 1;
    return e;
  }
  A.spawn = function (L) {
    var as = L.assault; if (!as || as.spawned) return; as.spawned = 1;
    if (!as.enemy) return;
    var cx = Math.floor(L.w / 2), cy = Math.floor(L.h / 2);
    as.morale = 100; as.max = 100; as.waveT = 50; as.phase = 0; as.objs = [];
    var spots = [[-5, -5], [5, -5], [-5, 5], [5, 5], [-6, 0], [6, 0]], rn = rng(hsh(L.city || 'x'));
    var nb = 2 + (L.fortSpec && L.fortSpec.def.length >= 3 ? 1 : 0);
    spots.sort(function () { return rn() - 0.5; });
    for (var i = 0; i < nb; i++) { var e = spawnObj(L, 'banner', cx + spots[i][0] + 0.5, cy + spots[i][1] + 0.5); if (e) as.objs.push(e); }
    var gx = spots[nb] || [0, 5], g = spawnObj(L, 'granary', cx + gx[0] + 0.5, cy + gx[1] + 0.5); if (g) as.objs.push(g);
    (as.beaconAt || []).forEach(function (p) { var b = spawnObj(L, 'beacon', p.x, p.y); if (b) { b.lit = 0; b.light = 0; as.objs.push(b); as.beacons.push(b); } });
    as.orders = pickOrders(L, as); as.tk = 0;
    var cyc = A.cycle(); as.muts = [];
    if (cyc > 0) {
      var mk = Object.keys(MUTS).sort(function () { return Math.random() - 0.5; }).slice(0, Math.min(3, cyc));
      mk.forEach(function (k) { as.muts.push(k); try { MUTS[k].apply(L, as); } catch (e) { console.warn(e); } });
      G.msg('【亂世第 ' + (cyc + 1) + ' 輪】此城詞綴：' + mk.map(function (k) { return MUTS[k].name + '（' + MUTS[k].desc + '）'; }).join('、'), '#ff9a70');
    }
    var f = as.feats.map(function (k) { return A.TERRAIN[k].name; });
    G.msg('【攻城】守軍士氣 100：士氣越高太守越難打。拆器械、破城門、砍帥旗、燒糧倉、斬副將都能打擊士氣' + (f.length ? '。地形：' + f.join('、') : '') + (as.tunnel ? '。傳聞城外有一口通往城內的古井' : ''), '#e8c890');
    G.msg('【軍令】' + as.orders.map(function (o) { return ORDERS[o.k].name; }).join('、') + '：達成越多，攻下時賞賜越豐厚', '#f0d890');
    A.hud();
  };

  // ---- 士氣 ----
  function drop(L, n, why) {
    var as = L.assault; if (!as || as.morale == null || n <= 0) return;
    n *= as.moraleMul || 1;
    var before = as.morale; as.morale = Math.max(0, as.morale - n);
    if (why) G.msg('守軍士氣 −' + Math.round(n) + '（' + why + '）　剩 ' + Math.round(as.morale), '#e0b070');
    [[60, '守軍開始動搖了！'], [30, '守軍士氣大挫，太守身邊的親兵四散！'], [0, '守軍潰不成軍！太守已無心戀戰']].forEach(function (t) { if (before > t[0] && as.morale <= t[0]) G.msg('★ ' + t[1], '#ffd070'); });
    A.hud();
  }
  A.drop = drop; A.spawnObj = function (L, k, x, y) { return spawnObj(L, k, x, y); };
  A.mul = function (L) { var as = L && L.assault; if (!as || as.morale == null) return 1; return 0.15 + 0.85 * Math.pow(1 - as.morale / 100, 1.5); };
  try { A.mini = localStorage.getItem('sgcq3d_shmini') === '1'; } catch (e) {}
  document.addEventListener('click', function (ev) {
    if (!ev.target.closest || !ev.target.closest('#siegehud [data-shx]')) return;
    A.mini = !A.mini; try { localStorage.setItem('sgcq3d_shmini', A.mini ? '1' : '0'); } catch (e) {}
    A.hud();
  });
  A.hud = function () {
    var L = G.L, as = L && L.assault, el = document.getElementById('siegehud');
    var show = as && as.morale != null && !as.taken && L.city && C.ensure(G.hero).own[L.city] !== C.ensure(G.hero).fac;
    if (!show) { if (el) el.hidden = true; return; }
    if (!el) { el = document.createElement('div'); el.id = 'siegehud'; document.body.appendChild(el); }
    el.hidden = false;
    var m = Math.round(as.morale);
    var bar = '<span class="mbar"><i style="width:' + m + '%;background:' + (m > 60 ? '#b05040' : m > 30 ? '#c09040' : '#6a9a5a') + '"></i></span><em>' + m + '</em>';
    el.classList.toggle('mini', !!A.mini);
    if (A.mini) { el.innerHTML = '<b>士氣</b>' + bar + '<button class="shx" data-shx title="展開攻城資訊">▾</button>'; return; }
    var alive = function (k) { return as.objs.filter(function (e) { return e.siegeObj === k && !e.dead; }).length; };
    var tw = L.ents.filter(function (e) { return e.fort === 'tower' && !e.dead && !e.mine; }).length;
    el.innerHTML = '<button class="shx" data-shx title="收起攻城資訊（只留士氣條）">▴</button><b>守軍士氣</b>' + bar +
      '<small>太守受傷 ×' + A.mul(L).toFixed(2) + '　帥旗 ' + alive('banner') + '　糧倉 ' + alive('granary') + '　器械 ' + tw + (as.beacons.length ? '　烽火台 ' + alive('beacon') : '') + '</small>' +
      (as.muts && as.muts.length ? '<small class="mut">亂世詞綴：' + as.muts.map(function (k) { return MUTS[k].name; }).join('・') + '</small>' : '') +
      (as.orders && as.orders.length ? '<small class="ord">軍令：' + as.orders.map(function (o) { var O = ORDERS[o.k], d = o.done || (!O.end && O.test(L, as)); if (d) o.done = 1; return '<span class="' + (d ? 'ok' : '') + '">' + (d ? '✔' : '□') + O.name + (O.live ? ' ' + O.live(L, as) : '') + '</span>'; }).join('　') + '</small>' : '');
  };

  // 傷害：太守依士氣減傷、加傷；帥旗附近守軍 +25%
  var hit0 = S.hit;
  S.hit = function (src, t, pk, o) {
    var L = G.L, as = L && L.assault;
    if (as && as.morale != null && pk && t && src && src !== t) {
      var f = 1;
      if (t.cityBoss) f = A.mul(L);
      else if (src.cityBoss) f = 1 + as.morale / 100 * 0.3;
      if (src.kind === 'mon' && !src.fort && !src.siegeObj && t.side !== 1 && as.objs.some(function (b) { return b.siegeObj === 'banner' && !b.dead && dist(b, src) < 9; })) f *= 1.3;
      if (f !== 1) { var q2 = {}; for (var k in pk) q2[k] = typeof pk[k] === 'number' ? pk[k] * f : pk[k]; arguments[2] = q2; }
    }
    return hit0.apply(this, arguments);
  };

  // ---- 地形危害 ----
  var HZ = { kind: 'hazard', side: -1, x: 0, y: 0, hp: 1, maxHp: 1, buffSum: function () { return 0; }, name: '地形' };
  function targets(L) { return [G.me].concat(L.ents.filter(function (o) { return !o.dead && (o.kind === 'minion' || (o.kind === 'mon' && !o.fort && !o.siegeObj && !o.cityBoss)); })).filter(function (o) { return o && !o.dead && !(o === G.me && G.dead); }); }
  function zap(L, x, y, r, pk, col, name) {
    HZ.x = x; HZ.y = y; HZ.lvl = L.mlvl; HZ.name = name;
    S.fx({ kind: 'ring', x: x, y: y, r: r, color: col, dur: 0.3, fill: 1 });
    targets(L).forEach(function (o) { if (Math.hypot(o.x - x, o.y - y) < r) S.hit(HZ, o, pk, {}); });
  }
  var pend = [];
  function warn(L, x, y, r, wait, pk, col, name) { S.fx({ kind: 'ring', x: x, y: y, r: r, color: col, dur: wait }); pend.push({ L: L, t: wait, x: x, y: y, r: r, pk: pk, col: col, name: name }); }

  A.update = function (dt) {
    var L = G.L; if (!L || !L.assault || !L.city) return;
    var as = L.assault, me = G.me, D = S.DIFFS[L.diff || 0], dm = S.monDmg(L.mlvl) * D.dmg;
    for (var i = pend.length - 1; i >= 0; i--) { var p = pend[i]; p.t -= dt; if (p.t > 0) continue; pend.splice(i, 1); if (p.L === L) zap(L, p.x, p.y, p.r, p.pk, p.col, p.name); }
    if (!me || G.dead) return;
    as.tk = (as.tk || 0) + dt;
    // 火油田：只在敵城會被點燃
    if (as.oil && as.enemy && !as.taken) as.oil.forEach(function (o) {
      o.cd = (o.cd == null ? 3 + Math.random() * 6 : o.cd) - dt;
      if (o.cd <= 0) { o.cd = 7 + Math.random() * 6; if (dist(o, me) < 12) warn(L, o.x, o.y, o.r + 0.6, 1.2, { fire: dm * 1.1 }, '#c8602a', '火油'); }
    });
    // 瘴氣：飄移，每 0.5 秒毒一次（我軍城池裡只剩霧，不傷人）
    if (as.fog) as.fog.forEach(function (f) {
      f.x += f.vx * dt; f.y += f.vy * dt;
      if (Math.hypot(f.x - f.hx, f.y - f.hy) > 6 || L.solid(f.x, f.y)) { f.vx = -f.vx + (Math.random() - 0.5) * 0.2; f.vy = -f.vy + (Math.random() - 0.5) * 0.2; f.x += f.vx * dt * 2; f.y += f.vy * dt * 2; }
      f.t = (f.t || 0) + dt;
      if (f.t > 0.5) { f.t = 0; if (dist(f, me) < 16) { S.fx({ kind: 'ring', x: f.x, y: f.y, r: f.r, color: '#6a8a4a', dur: 0.55, fill: 1 }); if (as.enemy && !as.taken) targets(L).forEach(function (o) { if (dist(o, f) < f.r) { HZ.x = f.x; HZ.y = f.y; HZ.lvl = L.mlvl; S.hit(HZ, o, { poison: dm * 0.16 }, {}); } }); } }
    });
    // 沙塵旋風：遊走、吹開
    if (as.wind) as.wind.forEach(function (w) {
      w.a += (Math.random() - 0.5) * dt * 2; var nx = w.x + Math.cos(w.a) * dt * 2.2, ny = w.y + Math.sin(w.a) * dt * 2.2;
      if (L.solid(nx, ny) || nearCity(L, nx, ny, 1)) w.a += Math.PI * (0.6 + Math.random() * 0.8); else { w.x = nx; w.y = ny; }
      w.t = (w.t || 0) + dt;
      if (w.t > 0.35) { w.t = 0; if (dist(w, me) < 18) S.fx({ kind: 'ring', x: w.x, y: w.y, r: 1.3, color: '#b09a6a', dur: 0.4 }); if (as.enemy && !as.taken) targets(L).forEach(function (o) { if (dist(o, w) < 1.3) { HZ.x = w.x; HZ.y = w.y; HZ.lvl = L.mlvl; S.hit(HZ, o, { phys: dm * 0.35 }, { knock: 1 }); } }); }
    });
    // 山脊落石
    if (as.feats.indexOf('pass') >= 0 && as.enemy && !as.taken) {
      as.rockT = (as.rockT == null ? 6 : as.rockT) - dt;
      if (as.rockT <= 0) { as.rockT = 5 + Math.random() * 4; var ax = me.x + (Math.random() - 0.5) * 6, ay = me.y + (Math.random() - 0.5) * 6; if (!nearCity(L, ax, ay, 0)) warn(L, ax, ay, 1.6, 1.3, { phys: dm * 1.4 }, '#8a7a60', '落石'); }
    }
    if (!as.enemy || as.taken || as.morale == null) return;
    // 攻下了就停
    if (C.ensure(G.hero).own[L.city] === C.ensure(G.hero).fac) { as.taken = 1; A.hud(); return; }
    // 物件固定在原地、不攻擊；死掉的扣士氣
    as.objs.forEach(function (e) {
      if (!e.dead) { e.x = e.home.x; e.y = e.home.y; e.cd = 99; e.facing = 1; }
      if (e.dead && !e.asDone) {
        e.asDone = 1;
        if (e.siegeObj === 'banner') drop(L, 14, '砍倒了帥旗');
        else if (e.siegeObj === 'granary') { drop(L, 18, '糧倉燒毀'); S.fx({ kind: 'ring', x: e.x, y: e.y, r: 3, color: '#d06a2a', dur: 0.8, fill: 1 }); }
        else if (e.siegeObj === 'beacon') drop(L, 6, '拆了烽火台');
      }
    });
    // 烽火台：主角靠近就點火（3 秒），點起來召援軍
    as.beacons.forEach(function (b) {
      if (b.dead || b.lit) return;
      if (dist(b, me) < 9) { b.light += dt; if (b.light === dt) G.msg('烽火台的守軍正在點火求援！快拆掉它', '#ff9060'); if (Math.floor(b.light * 2) !== Math.floor((b.light - dt) * 2)) S.text(b, '點火 ' + Math.max(0, 3 - b.light).toFixed(0), '#ff8040'); }
      else b.light = Math.max(0, b.light - dt * 0.5);
      if (b.light >= 3) { b.lit = 1; S.fx({ kind: 'ring', x: b.x, y: b.y, r: 2.5, color: '#e0702a', dur: 1, fill: 1 }); G.msg('烽火點起來了！援軍殺到！', '#ff7050'); wave(L, 2, 'champion'); as.morale = Math.min(100, as.morale + 8); A.hud(); }
    });
    // 其他死亡：器械、城門、副將、守軍
    L.ents.forEach(function (e) {
      if (!e.dead || e.asDone || e.side === 0 || e.mine) return;
      e.asDone = 1;
      if (e.siegeObj) return;
      if (e.fort === 'tower') drop(L, 6, '拆了' + (e.tag || '器械'));
      else if (e.fort === 'gate') drop(L, 9, '攻破' + (e.tag || '城門'));
      else if (e.deputy) drop(L, 10, '副將 ' + e.deputy + ' 敗走');
      else if (e.kind === 'mon' && !e.cityBoss) drop(L, e.elite === 'champion' || e.elite === 'unique' ? 1.5 : 0.35);
    });
    // 太守：66%、33% 召親衛
    var boss = L.ents.filter(function (e) { return e.cityBoss && !e.dead; })[0];
    if (boss && !boss.asHp && boss.cityNamed) { boss.asHp = 1; boss.maxHp *= 1.6; boss.hp = boss.maxHp; }
    if (boss && boss.maxHp) {
      var fr = boss.hp / boss.maxHp;
      if ((as.phase === 0 && fr < 0.66) || (as.phase === 1 && fr < 0.33)) {
        as.phase++;
        var n = as.morale > 30 ? 2 : 1;
        G.msg(boss.name + '：「親衛隊，給我上！」', '#ff9070'); S.text(boss, '親衛隊！', '#ff8060', 1);
        for (var k = 0; k < n; k++) pack(L, boss.x + (k ? 2 : -2), boss.y + 1.5, 3, k === 0 ? 'champion' : null);
        if (as.phase === 2 && as.morale > 30) { boss.buffs = boss.buffs || []; S.addBuff && S.addBuff(boss, { id: 'lastStand', name: '背水一戰', stats: { def: 40 }, t: 10, max: 10 }); G.msg(boss.name + ' 背水一戰，防禦大增 10 秒', '#ff9070'); }
      }
    }
    // 士氣高時，城內每隔一陣子派兵出城反擊
    if (L.mutElite) L.ents.forEach(function (e) { if (!e.mutDone && e.kind === 'mon' && !e.dead && !e.fort && !e.siegeObj) { e.mutDone = 1; e.maxHp *= 1.4; e.hp = e.maxHp; } });
    if (as.ambushT != null) { as.ambushT -= dt; if (as.ambushT <= 0) { as.ambushT = null; G.msg('伏兵四起！', '#ff7050'); wave(L, 2, 'champion'); } }
    as.waveT -= dt;
    if (as.waveT <= 0) { as.waveT = 55 + Math.random() * 20; if (as.morale >= 45) { G.msg('城中守軍出城反擊！', '#e09060'); wave(L, 1, as.morale > 75 ? 'champion' : null); } }
    if (Math.floor(as.tk) !== Math.floor(as.tk - dt)) A.hud();
  };
  function solType(L) { var own = C.ensure(G.hero).own[L.city], t = 's_' + own + '_spear'; return S.MONSTERS[t] ? t : ['brigand', 'xbowman', 'ironRider'][Math.floor(Math.random() * 3)]; }
  function pack(L, x, y, n, elite) {
    for (var k = 0; k < 8 && L.solid(x, y); k++) { x += (Math.random() - 0.5) * 3; y += (Math.random() - 0.5) * 3; }
    if (L.solid(x, y)) return;
    for (var i = 0; i < n; i++) {
      var px = x + (Math.random() - 0.5) * 1.5, py = y + (Math.random() - 0.5) * 1.5; if (L.solid(px, py)) { px = x; py = y; }
      var e = S.spawnMonster(L, solType(L), px, py, { mlvl: L.mlvl, elite: i === 0 ? elite : null });
      if (e) { e.aggro = 1; e.target = G.me; e.reinf = 1; }
    }
  }
  // 援軍：在主角附近 8–11 格的空地出現
  function wave(L, packs, elite) {
    var me = G.me, dm = L.dist(Math.floor(me.x), Math.floor(me.y));
    for (var p = 0; p < packs; p++) {
      for (var t = 0; t < 30; t++) {
        var a = Math.random() * 6.283, r = 8 + Math.random() * 3, x = me.x + Math.cos(a) * r, y = me.y + Math.sin(a) * r;
        var i = Math.floor(y) * L.w + Math.floor(x);
        if (x > 1 && y > 1 && x < L.w - 1 && y < L.h - 1 && !L.solid(x, y) && dm[i] >= 0 && dm[i] < 24) { pack(L, x, y, 3 + Math.floor(L.mlvl / 30), elite); break; }
      }
    }
  }
  A.wave = wave;
  // 自動練功用：士氣 > 25 時，回傳最近的帥旗／糧倉／烽火台／器械（走得到的）
  A.objective = function (L, me) {
    var as = L.assault; if (!as || as.morale == null || as.morale <= 25 || as.taken) return null;
    var now = performance.now();
    if (as._obj && !as._obj.dead && now - as._objT < 1000) return as._obj;
    as._objT = now; as._obj = null;
    var best = null, bd = 1e9, d = L.dist(Math.floor(me.x), Math.floor(me.y));
    L.ents.forEach(function (e) {
      if (e.dead || !(e.siegeObj || (e.fort === 'tower' && !e.mine))) return;
      var dd = dist(me, e), reach = false;
      for (var oy = -1; oy <= 1 && !reach; oy++) for (var ox = -1; ox <= 1 && !reach; ox++) { var i = (Math.floor(e.y) + oy) * L.w + Math.floor(e.x) + ox; if (d[i] >= 0) reach = true; }
      if (!reach || (e.autoNoReach && e.autoNoReach > (S.Auto.clock || 0))) return;
      if (e.siegeObj) dd *= 0.6;
      if (dd < bd) { bd = dd; best = e; }
    });
    return (as._obj = best);
  };

  // ---- 守城戰追加：衝車、熱油鍋 ----
  var defOn = false;
  function defStart(L) {
    var info = S.Siege.info(); L.defense = { ramT: 15, rams: 0, pots: [] };
    var cx = Math.floor(L.w / 2), cy = Math.floor(L.h / 2);
    (L.fortGates || []).forEach(function (g) {
      if (!g.mine) return;
      var dx = Math.sign(g.x - cx - 0.5), dy = Math.sign(g.y - cy - 0.5), px = cx + 0.5 + dx * 5.5 + (dx ? 0 : 2), py = cy + 0.5 + dy * 5.5 + (dy ? 0 : 2);
      if (L.solid(px, py)) return;
      var o = { kind: 'cauldron', name: '熱油鍋（' + ({ n: '北', s: '南', w: '西', e: '東' })[g.side] + '門）', x: px, y: py, gate: g, cdUntil: 0 };
      L.objs.push(o); L.defense.pots.push(o);
    });
    G.msg('城頭備有熱油鍋：點一下就往城門外潑熱油（30 秒一次）。敵軍會推衝車撞門，優先打掉衝車！', '#f0c080');
  }
  function defEnd(L) {
    if (!L || !L.defense) return;
    L.objs = L.objs.filter(function (o) { return o.kind !== 'cauldron'; });
    L.ents.forEach(function (e) { if (e.siegeObj === 'ram' && !e.dead) { e.dead = true; e.deathT = 0.3; e.noLoot = 1; e.xp = 0; } });
    L.defense = null;
  }
  function spawnRam(L) {
    var info = S.Siege.info(); if (!info || info.mode !== 'hold') return;   // 出城迎戰沒有衝車；還沒選之前也不推
    var g0 = L.gates[info.src] || L.gates[Object.keys(L.gates)[0]]; if (!g0) return;
    var def = Object.assign({}, S.MONSTERS.fort_tower, { name: '衝車', sprite: 'fcata', ai: 'melee' });
    var e = S.spawnMonster(L, 'fort_tower', g0.x + 0.5, g0.y + 0.5, { mlvl: L.mlvl, def: def }); if (!e) return;
    var D = S.DIFFS[L.diff || 0];
    e.maxHp = e.hp = S.monHp(L.mlvl) * D.hp * 7; e.dmg = S.monDmg(L.mlvl) * D.dmg * 5; e.siegeObj = 'ram'; e.ramer = 1; e.speed = 0; e.ramSpeed = 1.3; e.cd = 99; e.tag = '衝車'; e.name = C.facName(info.fac) + '衝車';
    e.res = { fire: -50, cold: 40, light: 30, poison: 100, magic: 10, phys: 20 };
    var best = null, bd = 1e9; (L.fortGates || []).forEach(function (g) { if (g.mine && !g.broken && g.df) { var v = g.df[Math.floor(e.y) * L.w + Math.floor(e.x)]; if (v >= 0 && v < bd) { bd = v; best = g; } } });
    e.ramGate = best; L.defense.rams++;
    G.msg('敵軍推來了衝車！快去打掉它，不然城門撐不久', '#ff8060'); S.text(e, '衝車！', '#ff8040', 1);
  }
  function ramStep(L, e, dt) {
    var g = e.ramGate; if (!g || g.broken || !g.ent || g.ent.dead) { e.cd = 99; return; }
    e.cd = 99; var d = Math.hypot(g.x - e.x, g.y - e.y);
    if (d < 1.7) {
      e.gcd = (e.gcd || 1) - dt; if (e.gcd > 0) return; e.gcd = 2.4;
      var ge = g.ent, dmg = e.dmg * (0.85 + Math.random() * 0.3); ge.hp -= dmg; ge.flash = 0.15; S.text(ge, '轟 ' + Math.round(dmg), '#e0a060');
      S.fx({ kind: 'ring', x: g.x, y: g.y, r: 1.2, color: '#a08060', dur: 0.3 });
      if (ge.hp <= 0) { S.Fort.breakGate(L, g); G.msg('衝車撞破了' + (ge.tag || '城門') + '！', '#ff6040'); }
      return;
    }
    var f = g.df, w = L.w, x = Math.floor(e.x), y = Math.floor(e.y), cur = f[y * w + x], bx = -1, by = -1;
    [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (o) { var v = f[(y + o[1]) * w + x + o[0]]; if (v >= 0 && (cur < 0 || v < cur)) { cur = v; bx = x + o[0]; by = y + o[1]; } });
    var tx = bx < 0 ? g.x : bx + 0.5, ty = by < 0 ? g.y : by + 0.5, dx = tx - e.x, dy = ty - e.y, dd = Math.hypot(dx, dy) || 1, sp = e.ramSpeed * dt;
    var nx = e.x + dx / dd * Math.min(sp, dd), ny = e.y + dy / dd * Math.min(sp, dd); if (!L.solid(nx, ny)) { e.x = nx; e.y = ny; e.facing = dx > 0 ? 1 : -1; }
  }
  A.defUpdate = function (dt) {
    var L = G.L, on = !!(S.Siege && S.Siege.active() && S.Siege.info() && S.Siege.info().L === L);
    if (on && !defOn) defStart(L); if (!on && defOn) defEnd(S._defL); defOn = on; S._defL = on ? L : S._defL;
    if (!on || !L.defense) return;
    var df = L.defense;
    df.ramT -= dt; if (df.ramT <= 0 && df.rams < 3) { df.ramT = 40; spawnRam(L); }
    L.ents.forEach(function (e) { if (e.ramer && !e.dead) ramStep(L, e, dt); });
  };
  function pourOil(L, o) {
    var now = performance.now();
    if (o.cdUntil > now) { G.msg(o.name + ' 還在加熱（' + Math.ceil((o.cdUntil - now) / 1000) + ' 秒）', '#c0a080'); return; }
    o.cdUntil = now + 30000;
    var g = o.gate, cx = Math.floor(L.w / 2) + 0.5, cy = Math.floor(L.h / 2) + 0.5, dx = Math.sign(g.x - cx), dy = Math.sign(g.y - cy), x = g.x + dx * 1.2, y = g.y + dy * 1.2;
    var D = S.DIFFS[L.diff || 0], dm = S.monDmg(L.mlvl) * D.dmg * 7;
    S.fx({ kind: 'ring', x: x, y: y, r: 3, color: '#d8902a', dur: 0.6, fill: 1 });
    HZ.x = x; HZ.y = y; HZ.lvl = L.mlvl;
    L.ents.forEach(function (e) { if (e.kind === 'mon' && !e.dead && e.side !== 0 && !e.mine && Math.hypot(e.x - x, e.y - y) < 3) S.hit(HZ, e, { fire: dm }, {}); });
    G.msg('熱油傾瀉而下！', '#ffb050');
  }
  A.pourOil = pourOil;

  // ---- 密道 ----
  var interact0 = G.interact;
  G.interact = function (o) {
    if (o && o.kind === 'cauldron') { pourOil(G.L, o); return; }
    if (o && o.kind === 'tunnel') {
      var L = G.L; G.me.x = o.to.x; G.me.y = o.to.y; G.me.path = null;
      S.fx({ kind: 'ring', x: o.to.x, y: o.to.y, r: 1.5, color: '#a09070', dur: 0.6, fill: 1 });
      G.msg('鑽過古井密道，直接摸進了城內！', '#d8c890');
      if (L.assault && !L.assault.tunUsed) { L.assault.tunUsed = 1; drop(L, 5, '守軍發現有人從城內殺出'); }
      return;
    }
    return interact0.apply(this, arguments);
  };

  // ---- 掛鉤 ----
  var go0 = C.go;
  C.go = function (id) {
    var r = go0.apply(this, arguments), L = G.L;
    if (L && L.city === id && L.assault) { pend = []; A.spawn(L); }
    A.hud();
    return r;
  };
  var cap0 = C.capture;
  C.capture = function (id) {
    var L = G.L;
    if (L && L.city === id && L.assault && L.assault.morale != null && !L.assault.taken && L.assault.enemy) { try { reward(L, L.assault); } catch (e) { console.warn(e); } }
    if (L && L.city === id && L.assault) { L.assault.taken = 1; L.assault.objs && L.assault.objs.forEach(function (e) { if (!e.dead) { e.dead = true; e.deathT = 0.3; e.xp = 0; e.noLoot = 1; e.asDone = 1; } }); }
    var res = cap0.apply(this, arguments); A.hud(); return res;
  };
  var upd0 = G.update;
  G.update = function (dt) { upd0.apply(this, arguments); A.update(dt); try { A.defUpdate(dt); } catch (e) { console.warn(e); } };
})(window.Sango);
