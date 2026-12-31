// 天下爭霸：每個職業 = 一個陣營的名將，從自己的城池出發，只能攻打相鄰的城，統一天下。
// 每座城是一張天下行式的立體地圖，城門通往相鄰的城；城中心有城牆與太守（守將），打倒就攻下。
(function (S) {
  var G = S.G, R = S.Relief, M = R.M;
  var C = S.Conq = {};

  // ---- 陣營：職業 → 名將、君主、起始城 ----
  C.FACTIONS = {
    berserker:    { lord: '董卓', hero: '呂布', cap: 'changan', color: '#a04a3a', gens: ['華雄', '李傕', '郭汜', '徐榮', '張濟', '牛輔'] },
    guardian:     { lord: '曹操', hero: '許褚', cap: 'xuchang', color: '#4a5a8a', gens: ['夏侯惇', '夏侯淵', '曹仁', '典韋', '于禁', '樂進', '李典'] },
    ranger:       { lord: '劉表', hero: '黃忠', cap: 'xiangyang', color: '#6a7a4a', gens: ['文聘', '蔡瑁', '黃祖', '劉磐', '張允', '王威'] },
    elementalist: { lord: '張角', hero: '張寶', cap: 'linzi', color: '#a8903c', gens: ['張梁', '管亥', '裴元紹', '周倉', '廖化', '程遠志'] },
    necro:        { lord: '張魯', hero: '張魯', cap: 'hanzhong', color: '#5a4a6a', gens: ['楊昂', '楊任', '楊松', '閻圃', '張衛'] },
    assassin:     { lord: '劉璋', hero: '張任', cap: 'chengdu', color: '#3a6a6a', gens: ['嚴顏', '冷苞', '鄧賢', '吳懿', '劉璝', '雷銅'] },
    beastmaster:  { lord: '孟獲', hero: '孟獲', cap: 'jianning', color: '#8a5a2a', gens: ['祝融', '孟優', '兀突骨', '帶來', '木鹿', '朵思'] },
    monk:         { lord: '公孫瓚', hero: '趙雲', cap: 'beiping', color: '#8a8a7a', gens: ['嚴綱', '田楷', '單經', '公孫越', '公孫範'] },
    lancer:       { lord: '馬騰', hero: '馬超', cap: 'wuwei', color: '#7a6a5a', gens: ['龐德', '馬岱', '韓遂', '馬休', '閻行', '成宜'] },
    engineer:     { lord: '袁紹', hero: '麴義', cap: 'ye', color: '#9a7a3a', gens: ['顏良', '文醜', '張郃', '高覽', '淳于瓊', '審配'] },
    qinshi:       { lord: '孫策', hero: '周瑜', cap: 'wu', color: '#8a3a3a', gens: ['程普', '黃蓋', '韓當', '太史慈', '蔣欽', '周泰'] },
    jianxian:     { lord: '劉備', hero: '劉備', cap: 'xiaopei', color: '#4a7a4a', gens: ['關羽', '張飛', '簡雍', '孫乾', '陳到', '糜芳'] },
  };
  C.NEUTRAL = { lord: '群雄', color: '#6a6458', gens: ['張繡', '紀靈', '陶謙', '劉繇', '張燕', '嚴白虎', '士燮', '韓玄'] };

  // ---- 城池：x 往東、y 往南（0–100），tpl = 天下行地形範本 ----
  // 範本：0 長城古道、4 天柱雪峰、5 焚天火山、6 大峽谷、9 圓明園、10 張家界、11 桂林山水
  C.CITIES = {
    beiping:  { name: '北平', x: 80, y: 8,  tpl: 0 },  jinyang:  { name: '晉陽', x: 58, y: 20, tpl: 0 },
    ye:       { name: '鄴',   x: 70, y: 24, tpl: 9 },  pingyuan: { name: '平原', x: 81, y: 24, tpl: 0 },
    linzi:    { name: '臨淄', x: 92, y: 27, tpl: 9 },  puyang:   { name: '濮陽', x: 74, y: 33, tpl: 9 },
    luoyang:  { name: '洛陽', x: 58, y: 35, tpl: 9 },  changan:  { name: '長安', x: 42, y: 35, tpl: 9 },
    tianshui: { name: '天水', x: 28, y: 33, tpl: 6 },  wuwei:    { name: '武威', x: 14, y: 20, tpl: 6 },
    xuchang:  { name: '許昌', x: 68, y: 42, tpl: 9 },  xiaopei:  { name: '小沛', x: 83, y: 37, tpl: 0 },
    xiapi:    { name: '下邳', x: 91, y: 42, tpl: 0 },  runan:    { name: '汝南', x: 72, y: 50, tpl: 10 },
    shouchun: { name: '壽春', x: 82, y: 51, tpl: 11 }, jianye:   { name: '建業', x: 90, y: 56, tpl: 11 },
    wu:       { name: '吳',   x: 94, y: 64, tpl: 11 }, kuaiji:   { name: '會稽', x: 96, y: 74, tpl: 10 },
    wan:      { name: '宛',   x: 58, y: 45, tpl: 0 },  xinye:    { name: '新野', x: 58, y: 52, tpl: 0 },
    xiangyang:{ name: '襄陽', x: 56, y: 58, tpl: 11 }, jiangling:{ name: '江陵', x: 52, y: 66, tpl: 11 },
    jiangxia: { name: '江夏', x: 67, y: 62, tpl: 11 }, chaisang: { name: '柴桑', x: 78, y: 67, tpl: 11 },
    changsha: { name: '長沙', x: 62, y: 76, tpl: 10 }, hanzhong: { name: '漢中', x: 38, y: 46, tpl: 10 },
    zitong:   { name: '梓潼', x: 30, y: 54, tpl: 4 },  chengdu:  { name: '成都', x: 25, y: 63, tpl: 10 },
    jiangzhou:{ name: '江州', x: 38, y: 66, tpl: 10 }, jianning: { name: '建寧', x: 28, y: 84, tpl: 5 },
  };
  C.ROADS = [
    ['beiping', 'pingyuan'], ['beiping', 'jinyang'], ['beiping', 'ye'], ['jinyang', 'ye'], ['jinyang', 'luoyang'], ['jinyang', 'changan'],
    ['ye', 'pingyuan'], ['ye', 'puyang'], ['pingyuan', 'linzi'], ['pingyuan', 'puyang'], ['linzi', 'xiapi'], ['linzi', 'xiaopei'],
    ['puyang', 'xiaopei'], ['puyang', 'xuchang'], ['puyang', 'luoyang'], ['luoyang', 'changan'], ['luoyang', 'xuchang'], ['luoyang', 'wan'],
    ['changan', 'tianshui'], ['changan', 'hanzhong'], ['changan', 'wan'], ['tianshui', 'wuwei'], ['tianshui', 'hanzhong'],
    ['xuchang', 'xiaopei'], ['xuchang', 'runan'], ['xuchang', 'wan'], ['xiaopei', 'xiapi'], ['xiapi', 'shouchun'], ['xiapi', 'jianye'],
    ['runan', 'shouchun'], ['runan', 'xinye'], ['runan', 'jiangxia'], ['shouchun', 'jianye'], ['shouchun', 'chaisang'], ['jianye', 'wu'],
    ['wu', 'kuaiji'], ['wu', 'chaisang'], ['kuaiji', 'chaisang'], ['wan', 'xinye'], ['xinye', 'xiangyang'], ['xiangyang', 'jiangling'],
    ['xiangyang', 'jiangxia'], ['xiangyang', 'hanzhong'], ['jiangling', 'jiangxia'], ['jiangling', 'changsha'], ['jiangling', 'jiangzhou'],
    ['jiangxia', 'chaisang'], ['chaisang', 'changsha'], ['hanzhong', 'zitong'], ['zitong', 'chengdu'], ['chengdu', 'jiangzhou'],
    ['jiangzhou', 'jianning'], ['chengdu', 'jianning'], ['changsha', 'jianning'],
  ];
  C.ADJ = {};
  Object.keys(C.CITIES).forEach(function (k) { C.ADJ[k] = []; });
  C.ROADS.forEach(function (r) { C.ADJ[r[0]].push(r[1]); C.ADJ[r[1]].push(r[0]); });
  // 開局領地（大致照公元 194 年前後）
  var START = {
    changan: 'berserker', luoyang: 'berserker', xuchang: 'guardian', puyang: 'guardian', xiangyang: 'ranger', jiangling: 'ranger', jiangxia: 'ranger', changsha: 'ranger',
    linzi: 'elementalist', hanzhong: 'necro', chengdu: 'assassin', zitong: 'assassin', jiangzhou: 'assassin', jianning: 'beastmaster', beiping: 'monk',
    wuwei: 'lancer', tianshui: 'lancer', ye: 'engineer', jinyang: 'engineer', pingyuan: 'engineer', wu: 'qinshi', kuaiji: 'qinshi', xiaopei: 'jianxian',
  };

  C.cityName = function (id) { return (C.CITIES[id] || {}).name || id; };
  C.facOf = function (k) { return k === 'neutral' || !C.FACTIONS[k] ? C.NEUTRAL : C.FACTIONS[k]; };
  C.facName = function (k) { return C.facOf(k).lord + (k === 'neutral' ? '' : '軍'); };

  // 自訂主角：可以投靠任一勢力（h.fac），或自立門戶（h.fac = 'indep'，從一座群雄的城起家）
  C.START = START;
  C.facKey = function (h) { return h.fac || h.cls; };
  C.freeCities = function () { return Object.keys(C.CITIES).filter(function (k) { return !START[k]; }); };
  C.makeIndep = function (h) {
    var cap = h.indepCap && !START[h.indepCap] ? h.indepCap : C.freeCities()[0];
    C.FACTIONS.indep = { lord: h.name, hero: h.name, cap: cap, color: '#6a5a86', gens: [], indep: 1 };
    if (S.Roster && S.Roster.fac) S.Roster.fac.indep = [];          // 自立門戶沒有現成的武將，要自己招攬
    if (S.MONSTERS && S.MONSTERS.s_neutral_spear && !S.MONSTERS.s_indep_spear) Object.keys(S.MONSTERS).forEach(function (k) { var m = /^s_neutral_(.+)$/.exec(k); if (m) S.MONSTERS['s_indep_' + m[1]] = Object.assign({}, S.MONSTERS[k], { pal: { a: '#6a5a86', b: '#b8b0c8' } }); });
  };
  C.ensure = function (h) {
    if (!h) return null;
    var fk = h.conq && h.conq.fac ? h.conq.fac : C.facKey(h);
    if (fk === 'indep') { if (!C.FACTIONS.indep || (h.fac === 'indep' && C.FACTIONS.indep.lord !== h.name)) C.makeIndep(h); }
    else if (C.FACTIONS.indep && h.fac !== undefined) delete C.FACTIONS.indep;
    if (!h.conq || !h.conq.own) {
      var own = {};
      Object.keys(C.CITIES).forEach(function (k) { own[k] = START[k] || 'neutral'; });
      if (fk === 'indep') own[C.FACTIONS.indep.cap] = 'indep';
      h.conq = { fac: fk, own: own, month: 1, unified: 0, last: null };
    }
    var cap = C.FACTIONS[h.conq.fac].cap, q0 = h.conq;
    if (!Object.keys(q0.own).some(function (k) { return q0.own[k] === q0.fac; })) q0.own[cap] = q0.fac;
    return h.conq;
  };
  // 自訂主角的隨機名字（避開名冊上的武將）
  var SUR = '王李張劉陳楊趙黃周吳徐孫胡朱高林何郭馬羅梁宋鄭謝韓唐馮于董蕭程曹袁鄧許傅沈曾彭呂蘇盧蔣蔡賈丁魏薛葉閻余潘杜戴夏鍾汪田任姜范方石姚譚廖鄒熊金陸郝孔白崔康毛邱秦江史顧侯邵孟龍萬段雷錢湯尹黎易常武喬賀賴龔文'.split('');
  var GIV = '子元伯仲叔季文武德義仁禮智信忠孝雲風山川玄青白赤安平定遠明昭景興承宗嗣嘉彥休英豪傑雄威烈勇毅剛直正方圓長孝廉恭儉讓謙慎敬通達'.split('');
  C.randomName = function () {
    var R = S.Roster, taken = R && R.owner ? R.owner : {};
    for (var k = 0; k < 50; k++) { var n = SUR[Math.floor(Math.random() * SUR.length)] + GIV[Math.floor(Math.random() * GIV.length)] + (Math.random() < 0.5 ? GIV[Math.floor(Math.random() * GIV.length)] : ''); if (!taken[n] && !(S.Off && S.Off.WANDER && S.Off.WANDER.indexOf(n) >= 0)) return n; }
    return '無名';
  };
  C.mine = function (h) { var q = h.conq || C.ensure(h); return Object.keys(q.own).filter(function (k) { return q.own[k] === q.fac; }); };
  C.canEnter = function (h, id) {
    var q = C.ensure(h); if (q.own[id] === q.fac) return true;
    return C.ADJ[id].some(function (n) { return q.own[n] === q.fac; });
  };
  // 距離自己起始城幾步 → 怪物等級
  C.hops = function (h, id) {
    var cap = C.FACTIONS[h.conq.fac].cap, d = {}, qq = [cap]; d[cap] = 0;
    while (qq.length) { var c = qq.shift(); C.ADJ[c].forEach(function (n) { if (d[n] == null) { d[n] = d[c] + 1; qq.push(n); } }); }
    return d[id] || 0;
  };
  // 國力：比開局多打下幾座城。敵城每多一座 +2 級、守軍與守將也跟著變強
  C.power = function (h) { var q = C.ensure(h); return Math.max(0, C.mine(h).length - (q.fac === 'indep' ? 1 : Object.keys(START).filter(function (k) { return START[k] === q.fac; }).length)); };
  C.powerLv = function (h) { return C.power(h) * 3; };
  // 城池等級跟著主角走（積木版平衡）：敵城比主角高 1～5 級（越深入越高、國力越大越高），我軍城池比主角低 1 級
  //   以前是只看離開局主城的距離，開局等級 1 就碰到 9～13 級的敵人，到了 30 級之後敵人又追不上
  C.lvl = function (h, id) {
    var q = C.ensure(h), enemy = q.own[id] !== q.fac, hl = (h && h.lvl) || 1;
    var eLv = function (k) { return Math.min(99, hl + 1 + Math.min(3, Math.max(0, C.hops(h, k) - 1)) + Math.min(2, Math.floor(C.power(h) / 4))); };
    if (enemy) return eLv(id) + S.DIFFS[h.diff || 0].mlvl;
    return Math.max(1, hl - 1) + S.DIFFS[h.diff || 0].mlvl;
  };
  C.gap = function (L) {
    var h = G.hero; if (!L || !L.city || !h || !h.conq || h.conq.own[L.city] === h.conq.fac) return 0;
    return Math.max(0, L.mlvl - S.DIFFS[h.diff || 0].mlvl - h.lvl);
  };
  C.gapMul = function (g) { return { foe: Math.min(3, 1 + g * 0.1), mine: Math.max(0.2, 1 - g * 0.07) }; };
  var hitC = S.hit;
  S.hit = function (src, t, pk) {
    var g = C.gap(G.L);
    if (g && pk && src && t && src !== t) {
      var m = C.gapMul(g), f = 0;
      if (src.kind === 'mon' && t.side !== 1) f = m.foe;
      else if (t.kind === 'mon' && src.side !== 1) f = m.mine;
      if (f) { var q = {}; for (var k in pk) q[k] = typeof pk[k] === 'number' ? pk[k] * f : pk[k]; arguments[2] = q; }
    }
    return hitC.apply(this, arguments);
  };
  // 守將名字：每座城固定
  C.general = function (owner, id) {
    var f = C.facOf(owner), n = 0; for (var i = 0; i < id.length; i++) n = (n * 31 + id.charCodeAt(i)) >>> 0;
    return id === (C.FACTIONS[owner] || {}).cap ? f.lord : f.gens[n % f.gens.length];
  };

  // ---- 生成城池地圖：天下行地形 + 相鄰城的城門 + 中央城牆 ----
  var dirTo = function (a, b) { var A = C.CITIES[a], B = C.CITIES[b]; return Math.atan2(B.y - A.y, B.x - A.x); };
  var make1 = function (id, diff, salt) {
    var h = G.hero, q = C.ensure(h), city = C.CITIES[id];
    var L = R.make(city.tpl, diff, (id.length * 7919 + id.charCodeAt(0) * 104729 + diff * 31 + (salt || 0) * 15485863 + (q.mapSeed || (Date.now() & 0xfff))) >>> 0);   // 存檔的地圖種子：同一座城每次都一樣
    var W = L.w, H = L.h, Z = L.z, MT = L.mat;
    var I = function (x, y) { return y * W + x; }, inb = function (x, y) { return x > 0 && y > 0 && x < W - 1 && y < H - 1; };
    L.objs = L.objs.filter(function (o) { return o.kind !== 'road' && o.kind !== 'waypoint'; });
    var cx = Math.floor(W / 2), cy = Math.floor(H / 2), HW = 8;
    // 中央壓平
    var cz = Math.max(1, Math.min(6, Z[I(cx, cy)]));
    var clearAt = function (x, y) { var i = I(x, y); if (L.tiles[i] === 3) L.props = L.props.filter(function (p) { return p.lm || p.y * W + p.x !== i; }); L.tiles[i] = 0; };
    for (var y = cy - HW - 4; y <= cy + HW + 4; y++) for (var x = cx - HW - 4; x <= cx + HW + 4; x++) {
      if (!inb(x, y)) continue; var i = I(x, y), dd = Math.max(Math.abs(x - cx), Math.abs(y - cy));
      if (dd <= HW + 1) { Z[i] = cz; MT[i] = M.slab; clearAt(x, y); }
      else { var t = (dd - HW - 1) / 3; Z[i] = Math.round(cz + (Z[i] - cz) * t); if (MT[i] === M.water || MT[i] === M.lava) MT[i] = M.dirt; clearAt(x, y); }
    }
    // 帶狀小路
    var carve = function (ax, ay, bx, by) {
      var n = Math.ceil(Math.hypot(bx - ax, by - ay) * 2), prev = null, last = null;
      for (var j = 0; j <= n; j++) {
        var rx = Math.round(ax + (bx - ax) * j / n), ry = Math.round(ay + (by - ay) * j / n);
        if (last && last[0] === rx && last[1] === ry) continue; last = [rx, ry];
        var zz = Z[I(Math.max(0, Math.min(W - 1, rx)), Math.max(0, Math.min(H - 1, ry)))];
        if (prev != null) zz = Math.max(prev - 1, Math.min(prev + 1, zz)); prev = zz;
        for (var oy = -1; oy <= 1; oy++) for (var ox = -1; ox <= 1; ox++) {
          var qx = rx + ox, qy = ry + oy; if (qx < 0 || qy < 0 || qx >= W || qy >= H) continue;
          var qi = I(qx, qy); Z[qi] = zz; clearAt(qx, qy);
          if (MT[qi] !== M.slab) MT[qi] = MT[qi] === M.water || MT[qi] === M.lava || MT[qi] === M.rock ? M.dirt : (MT[qi] === M.snow ? M.snow : M.dirt);
        }
      }
    };
    // 每個相鄰城一座城門：放在邊緣，方向跟地圖上一致
    L.gates = {};
    var used = [];
    C.ADJ[id].forEach(function (nb) {
      var a = dirTo(id, nb), dx = Math.cos(a), dy = Math.sin(a);
      var s = Math.min((W / 2 - 3) / Math.max(.001, Math.abs(dx)), (H / 2 - 3) / Math.max(.001, Math.abs(dy)));
      var gx = Math.round(cx + dx * s), gy = Math.round(cy + dy * s);
      gx = Math.max(2, Math.min(W - 3, gx)); gy = Math.max(2, Math.min(H - 3, gy));
      while (used.some(function (u) { return Math.hypot(u[0] - gx, u[1] - gy) < 10; })) { if (Math.abs(dx) > Math.abs(dy)) gy = Math.max(3, Math.min(H - 4, gy + 10)); else gx = Math.max(3, Math.min(W - 4, gx + 10)); }
      used.push([gx, gy]);
      // 從城門 → 城牆開口外 → 城中心
      var side = Math.abs(gx - cx) / (W / 2) > Math.abs(gy - cy) / (H / 2) ? (gx > cx ? 'e' : 'w') : (gy > cy ? 's' : 'n');
      var ox = side === 'e' ? cx + HW + 4 : side === 'w' ? cx - HW - 4 : cx, oy = side === 's' ? cy + HW + 4 : side === 'n' ? cy - HW - 4 : cy;
      carve(gx, gy, ox, oy); carve(ox, oy, cx, cy);
      var gl = Math.max(1, Math.hypot(ox - gx, oy - gy)), inx = Math.round(gx + (ox - gx) / gl * 3), iny = Math.round(gy + (oy - gy) / gl * 3);   // 沿著路往內 3 格
      L.gates[nb] = { x: inx, y: iny };
      var gl2 = Math.max(1, Math.hypot(gx - ox, gy - oy)), gs = Math.min(gl2 - 3, 30);   // 攻城兵出發點：城外約 30 格的路上
      (L.gateNear = L.gateNear || {})[nb] = { x: Math.round(ox + (gx - ox) / gl2 * gs), y: Math.round(oy + (gy - oy) / gl2 * gs) };
      L.objs.push({ kind: 'road', x: gx + 0.5, y: gy + 0.5, to: nb, city: 1, side: id });
    });
    // 城牆：四面各留一個三格寬的城門口
    var wallZ = cz + 6;
    for (y = cy - HW; y <= cy + HW; y++) for (x = cx - HW; x <= cx + HW; x++) {
      var edge = Math.abs(x - cx) === HW || Math.abs(y - cy) === HW; if (!edge) continue;
      if (Math.abs(x - cx) <= 1 || Math.abs(y - cy) <= 1) continue;
      var wi = I(x, y); Z[wi] = wallZ; MT[wi] = M.brick; L.tiles[wi] = 2;
    }
    // 太守府
    L.props = L.props.filter(function (p) { return Math.abs(p.x - cx) > 3 || Math.abs(p.y - (cy - 3)) > 3; });
    var PD = R.LM && R.LM.pagoda;
    if (PD) {
      L.props.push({ kind: 'pagoda', lm: 1, x: cx, y: cy - 4, w: PD.w, ih: PD.ih, v: 0 });
      for (var fy = 0; fy < PD.foot; fy++) for (var fx = 0; fx < Math.max(1, Math.round(PD.w) - (PD.w > 2 ? 1 : 0)); fx++) { var tx = Math.round(cx + 0.5 - PD.w / 2) + fx, ty = cy - 4 - fy; L.tiles[I(tx, ty)] = 3; }
    }
    L.objs.push({ kind: 'mark', name: city.name + '城', x: cx + 0.5, y: cy - 6.5 });
    // 可走範圍重算，封住走不到的格子
    var d = L.dist(cx, cy + 2);
    L.sealed = L.sealed || new Uint8Array(W * H);
    for (var k = 0; k < W * H; k++) if (L.tiles[k] === 0 && d[k] < 0) { L.tiles[k] = 2; L.sealed[k] = 1; }
    L.reach = d;
    // 怪物等級、城中守軍、太守
    var lv = C.lvl(h, id), owner = q.own[id], mineCity = owner === q.fac;
    L.mlvl = lv;
    L.spawns.forEach(function (s) { s.mlvl = lv; if (s.sideBoss) { s.sideBoss = 0; s.elite = 'champion'; } });
    L.lordAt = null;
    if (!mineCity) {
      var SOL = ['brigand', 'xbowman', 'ironRider', 'desertRaider'];
      var pw = C.power(h), packs = Math.min(12, 6 + Math.floor(pw / 3)), champs = Math.min(packs, 2 + Math.floor(pw / 4)), pn = 4 + Math.floor(pw / 8);
      for (var g = 0; g < packs; g++) {
        var px = g < 6 ? cx + [-5, 5, -5, 5, 0, 0][g] : cx + Math.round((Math.random() - 0.5) * 12), py = g < 6 ? cy + [-5, -5, 5, 5, 5, -5][g] * .8 | 0 : cy + Math.round((Math.random() - 0.5) * 12);
        if (L.solid(px + 0.5, py + 0.5)) { px = cx + (g % 2 ? 3 : -3); py = cy + 3; }
        L.spawns.push({ x: px, y: py, type: SOL[g % 4], n: pn, elite: g < champs ? 'champion' : null, mlvl: lv });
      }
      L.spawns.push({ x: cx, y: cy - 1, type: 'ironRider', n: 5, elite: 'unique', sideBoss: 1, cityBoss: 1, mlvl: lv, gname: C.general(owner, id) });
      L.sideBossAt = { x: cx, y: cy - 1 };
    }
    L._sp0 = L.spawns.filter(function (s) { return !s.sideBoss && !s.cityBoss && !s.boss; }).map(function (s) { var c = {}; for (var k in s) c[k] = s[k]; return c; });   // 自動練功補怪用
    L.city = id; L.region = null;
    L.areaName = city.name + '（' + (mineCity ? '我軍' : C.facName(owner)) + '）';
    L.center = { x: cx, y: cy + 2 };
    L.westIn = L.wpAt = L.start = L.center;
    if (q.own[id] === q.fac) C.addShop(L, id);
    return L;
  };

  // 產生後檢查：每座城門都要走得到城中心，不通就換種子重做
  C.make = function (id, diff) {
    var L = null;
    for (var t = 0; t < 8; t++) {
      L = make1(id, diff, t);
      var d = L.dist(L.center.x, L.center.y);
      if (Object.keys(L.gates).every(function (k) { var g = L.gates[k]; return d[g.y * L.w + g.x] >= 0; })) return L;
    }
    return L;
  };

  // ---- 進城 ----
  C.go = function (id, from, fresh) {
    var h = G.hero, q = C.ensure(h), diff = h.diff || 0;
    var key = diff + ':C:' + id;
    Object.keys(G.world).forEach(function (k) { var p = k.split(':'); if (p[1] === 'C' && k !== key) delete G.world[k]; if (p[1] === 'W') delete G.world[k]; });
    if (fresh || !G.world[key]) G.world[key] = C.make(id, diff);
    var L = G.world[key];
    G.dungeon = L; G.portal = null;
    var p = from && L.gates[from] ? L.gates[from] : L.center;
    G.enter(L, p.x, p.y);
    G.roadArm = false;
    q.last = id;
    G.refresh();
    var owner = q.own[id];
    G.msg('進入 ' + L.areaName + '　怪物等級 ' + L.mlvl + (owner !== q.fac ? '　守將：' + C.general(owner, id) + (C.powerLv(h) ? '（國力加成 +' + C.powerLv(h) + ' 級）' : '') : ''), '#f0e0a0');
    var gp = C.gap(L);
    if (gp) { var gm = C.gapMul(gp); G.msg('等級不足 ' + gp + ' 級！敵軍傷害 ×' + gm.foe.toFixed(1) + '，我軍傷害 ×' + gm.mine.toFixed(2) + '　先回自己的城練功吧', '#e08060'); }
    C.hud();
    G.save();
  };

  // ---- 每座城的特色商店（只有我軍的城開店） ----
  // slots：主打的裝備部位；rare：黃色裝備機率；pot：藥水價格倍率；runes / elixir：另外賣幾顆符石、幾瓶靈藥
  C.SHOPS = {
    beiping:  { g: '幽州良馬', slots: ['boots', 'gloves'] },            jinyang:  { g: '并州鐵器', slots: ['weapon'] },
    ye:       { g: '河北強弩', slots: ['weapon'], rare: 0.3 },            pingyuan: { g: '青州布帛', slots: ['belt', 'armor'] },
    linzi:    { g: '齊地海鹽', slots: ['belt'], pot: 0.5 },               puyang:   { g: '兗州甲冑', slots: ['armor', 'helm'] },
    luoyang:  { g: '帝都珍寶', slots: ['amulet', 'ring1'], rare: 0.5 },   changan:  { g: '西京寶庫', slots: [], rare: 0.4, runes: 2 },
    tianshui: { g: '隴西弓馬', slots: ['boots', 'weapon'] },              wuwei:    { g: '西涼駿馬', slots: ['boots', 'gloves'], rare: 0.25 },
    xuchang:  { g: '屯田軍糧', slots: ['belt'], pot: 0.7 },               xiaopei:  { g: '徐州義勇', slots: ['weapon', 'offhand'] },
    xiapi:    { g: '下邳城防', slots: ['offhand', 'helm'] },              runan:    { g: '汝南名士', slots: ['amulet'], elixir: 2 },
    shouchun: { g: '淮南珠玉', slots: ['ring1', 'amulet'], rare: 0.3 },   jianye:   { g: '秣陵書畫', slots: ['amulet', 'helm'] },
    wu:       { g: '吳郡刀劍', slots: ['weapon'], rare: 0.25 },           kuaiji:   { g: '越地青瓷', slots: ['ring1', 'belt'] },
    wan:      { g: '南陽鐵冶', slots: ['weapon', 'gloves'] },             xinye:    { g: '新野農產', slots: ['boots'], pot: 0.8 },
    xiangyang:{ g: '荊襄書院', slots: ['helm', 'amulet'], runes: 2, elixir: 1 }, jiangling: { g: '江陵糧倉', slots: ['belt'], pot: 0.6 },
    jiangxia: { g: '江夏水軍', slots: ['offhand', 'armor'] },             chaisang: { g: '柴桑戰船', slots: ['gloves', 'belt'] },
    changsha: { g: '長沙藥材', slots: [], pot: 0.5, elixir: 1 },          hanzhong: { g: '五斗米道', slots: ['amulet'], runes: 3 },
    zitong:   { g: '劍閣鐵甲', slots: ['armor', 'helm'], rare: 0.25 },    chengdu:  { g: '蜀錦', slots: ['armor', 'belt'], rare: 0.35 },
    jiangzhou:{ g: '巴郡獵戶', slots: ['gloves', 'boots'] },              jianning: { g: '南中藤甲', slots: ['armor', 'offhand'] },
  };
  C.shopNote = function (id) {
    var P = C.SHOPS[id] || { g: '雜貨', slots: [] }, t = [];
    if (P.slots.length) t.push('主打' + P.slots.map(function (s) { return S.SLOTS[s]; }).join('、'));
    if (P.rare) t.push('黃色裝備較多');
    if (P.pot) t.push('藥水 ' + Math.round(P.pot * 10) + ' 折');
    if (P.runes) t.push('賣符石');
    if (P.elixir) t.push('賣靈藥');
    return '特產「' + P.g + '」：' + (t.join('、') || '各式貨品') + '。每升一級重新進貨。';
  };
  C.addShop = function (L, id) {
    if (L.objs.some(function (o) { return o.cityShop; })) return;
    var c = L.center, P = C.SHOPS[id] || { g: '雜貨' }, x = c.x - 4, y = c.y + 1;
    if (L.solid(x + 0.5, y + 0.5)) { x = c.x - 2; y = c.y; }
    L.objs.push({ kind: 'npc', npc: 'shop', cityShop: id, name: C.cityName(id) + '・' + P.g, x: x + 0.5, y: y + 0.5, sprite: 'strategist', pal: { a: '#8a6a3a', b: '#d8c090' } });
  };
  var cityStock = {};
  C.stock = function (id) {
    var h = G.hero, P = C.SHOPS[id] || { slots: [] }, lv = Math.max(C.lvl(h, id), h.lvl), cur = cityStock[id];
    if (cur && cur.lvl === h.lvl && cur.diff === h.diff) return cur.items;
    var items = [];
    for (var i = 0; i < 12; i++) {
      var slot = P.slots.length && Math.random() < 0.7 ? P.slots[Math.floor(Math.random() * P.slots.length)] : undefined;
      var qq = Math.random() < (P.rare || 0.1) ? 'rare' : Math.random() < 0.7 ? 'magic' : 'normal';
      items.push(S.makeItem(lv, qq, { cls: h.cls, slot: slot }));
    }
    if (S.makeRune) for (i = 0; i < (P.runes || 0); i++) items.push(S.makeRune(S.rollRune(lv)));
    for (i = 0; i < (P.elixir || 0); i++) items.push(S.makeElixir(Math.random() < 0.5 ? 'skill' : 'stat'));
    cityStock[id] = { lvl: h.lvl, diff: h.diff, items: items };
    return items;
  };
  var interact0 = G.interact;
  G.interact = function (o) {
    if (o && o.kind === 'npc' && o.npc === 'shop') {
      if (o.cityShop) { G.stock = C.stock(o.cityShop); G.stockLvl = G.hero.lvl; G.shopTitle = o.name; G.shopNote = C.shopNote(o.cityShop); G.potMul = (C.SHOPS[o.cityShop] || {}).pot || 1; G.stockCity = 1; }
      else { if (G.stockCity) G.stock = null; G.stockCity = 0; G.shopTitle = null; G.shopNote = null; G.potMul = 1; }
    }
    return interact0.apply(this, arguments);
  };

  // 自動練功回到戰場：上次的城是我軍的就直接去；是相鄰的敵城就從我軍那側的城門進去；不然回主城
  C.resume = function (h) {
    var q = C.ensure(h), last = q.last;
    if (last && q.own[last] === q.fac) return C.go(last);
    if (last && C.canEnter(h, last)) { var from = C.ADJ[last].filter(function (n) { return q.own[n] === q.fac; })[0]; return C.go(last, from); }
    var cap = C.FACTIONS[q.fac].cap; return C.go(q.own[cap] === q.fac ? cap : C.mine(h)[0]);
  };

  // 攻下城池
  C.capture = function (id) {
    var h = G.hero, q = C.ensure(h), prev = q.own[id];
    if (prev === q.fac) return;
    q.own[id] = q.fac;
    G.msg('★ 攻下了 ' + C.cityName(id) + '！（原屬 ' + C.facName(prev) + '）', '#ffd070');
    S.sound && S.sound('levelup', G.me);
    if (G.L && G.L.city === id) { G.L.areaName = C.cityName(id) + '（我軍）'; C.addShop(G.L, id); G.msg('城裡的「' + (C.SHOPS[id] || { g: '雜貨' }).g + '」商店開張了', '#e0d0a0'); }
    var gold = 200 + C.lvl(h, id) * 40; h.gold += gold; G.msg('獲得軍資 ' + gold + ' 金', '#e0c060');
    if (prev !== 'neutral' && !Object.keys(q.own).some(function (k) { return q.own[k] === prev; })) G.msg(C.facName(prev) + ' 滅亡了！', '#ff9060');
    C.aiTurn(h);
    C.checkWin(h);
    C.hud(); G.save();
  };

  // 其他陣營互相攻伐（每攻下一城，或每六分鐘一次）
  C.aiTurn = function (h) {
    var q = h.conq; q.month++;
    var facs = Object.keys(C.FACTIONS).filter(function (f) { return f !== q.fac && Object.keys(q.own).some(function (k) { return q.own[k] === f; }); });
    var size = function (f) { return Object.keys(q.own).filter(function (k) { return q.own[k] === f; }).length; };
    var share = size(q.fac) / Object.keys(C.CITIES).length, big = share > 0.5;   // 我軍過半：其他陣營聯手針對我軍
    var lose = big ? 0.3 + (share - 0.5) * 0.5 : 0.3;
    if (big && !q.warned) { q.warned = 1; G.msg('各路諸侯見我軍勢大，結盟共抗我軍！', '#ff9070'); }
    facs.forEach(function (f) {
      if (Math.random() > (big ? 0.75 : 0.55)) return;
      var front = [];
      Object.keys(q.own).forEach(function (k) { if (q.own[k] === f) C.ADJ[k].forEach(function (n) { if (q.own[n] !== f) front.push(n); }); });
      if (C.atkOk) front = front.filter(function (n) { return C.atkOk(f, q.own[n]); });   // 停戰、同盟的不打
      if (!front.length) return;
      var mineFront = front.filter(function (n) { return q.own[n] === q.fac; });
      var tgt = big && mineFront.length && Math.random() < 0.6 ? mineFront[Math.floor(Math.random() * mineFront.length)] : front[Math.floor(Math.random() * front.length)], def = q.own[tgt];
      if (def === q.fac) {                                    // 打我軍：主城與玩家所在的城不會丟
        if (C.siegeHook && C.siegeHook(f, tgt)) return;        // 守城戰：畫面跳過去，由玩家親自守城
        if (tgt === C.FACTIONS[q.fac].cap || (G.L && G.L.city === tgt) || Math.random() > lose * (C.defMul ? C.defMul(tgt) : 1)) { G.msg(C.facName(f) + ' 進攻 ' + C.cityName(tgt) + '，被' + (C.defBy ? C.defBy(tgt) : '我軍') + '擊退', '#a0c8a0'); return; }
      }
      var p = def === 'neutral' ? 0.55 : 0.4 + 0.06 * (size(f) - size(def));
      if (Math.random() < Math.max(0.15, Math.min(0.8, p))) {
        q.own[tgt] = f;
        G.msg(C.facName(f) + ' 攻下了 ' + C.cityName(tgt) + (def === q.fac ? '（我軍失守！）' : ''), def === q.fac ? '#ff7060' : '#c0b090');
        if (def !== 'neutral' && def !== q.fac && !size(def)) G.msg(C.facName(def) + ' 滅亡了', '#c09070');
      }
    });
  };
  C.checkWin = function (h) {
    var q = h.conq;
    if (C.mine(h).length < Object.keys(C.CITIES).length) return;
    q.unified++;
    G.msg('★★★ ' + C.facName(q.fac) + ' 統一天下！ ★★★', '#ffe080');
    setTimeout(function () {
      if (confirm(C.FACTIONS[q.fac].hero + ' 統一了天下！\n要重新開始爭霸嗎？（各陣營回到開局，你的角色與裝備保留）')) { delete h.conq; C.ensure(h); C.go(C.FACTIONS[C.facKey(h)].cap); }
    }, 1500);
  };

  // ---- HUD 小字與天下地圖 ----
  C.hud = function () {
    var h = G.hero; if (!h || !h.conq) return;
    var el = document.getElementById('conqhud');
    if (!el) { el = document.createElement('div'); el.id = 'conqhud'; el.title = '按 G 開啟天下地圖'; el.addEventListener('click', function () { C.toggleMap(); }); document.body.appendChild(el); }
    el.textContent = C.facName(h.conq.fac) + '　' + C.mine(h).length + '/' + Object.keys(C.CITIES).length + ' 城　（G 天下地圖）';
  };
  C.mapHtml = function () {
    var h = G.hero, q = C.ensure(h), svg = '<svg viewBox="-4 -4 108 96" class="conqsvg">';
    C.ROADS.forEach(function (r) { var a = C.CITIES[r[0]], b = C.CITIES[r[1]]; svg += '<line x1="' + a.x + '" y1="' + a.y + '" x2="' + b.x + '" y2="' + b.y + '"/>'; });
    Object.keys(C.CITIES).forEach(function (k) {
      var c = C.CITIES[k], o = q.own[k], f = C.facOf(o), mine = o === q.fac, can = C.canEnter(h, k), here = G.L && G.L.city === k;
      svg += '<g class="city' + (mine ? ' mine' : '') + (can ? ' can' : '') + '" data-city="' + k + '"><circle cx="' + c.x + '" cy="' + c.y + '" r="' + (mine ? 2.6 : 2.2) + '" fill="' + f.color + '"' + (here ? ' stroke="#ffe080" stroke-width="0.9"' : '') + '/>' +
        '<text x="' + c.x + '" y="' + (c.y - 3.2) + '">' + c.name + '</text><title>' + c.name + '：' + C.facName(o) + (o !== q.fac ? '・守將 ' + C.general(o, k) : '') + '・等級 ' + C.lvl(h, k) + '</title></g>';
    });
    svg += '</svg>';
    var facs = Object.keys(C.FACTIONS).concat(['neutral']).map(function (f) {
      var n = Object.keys(q.own).filter(function (k) { return q.own[k] === f; }).length; if (!n) return '';
      return '<span class="cf' + (f === q.fac ? ' me' : '') + '"><i style="background:' + C.facOf(f).color + '"></i>' + C.facName(f) + ' ' + n + '</span>';
    }).join('');
    return '<div class="conqbox"><h3>天下爭霸・第 ' + q.month + ' 月' + (C.powerLv(h) ? '<small class="cpow">國力加成：敵城 +' + C.powerLv(h) + ' 級' + (C.mine(h).length * 2 > Object.keys(C.CITIES).length ? '・諸侯結盟針對我軍' : '') + '</small>' : '') + '<button class="x" data-cx="1">✕</button></h3>' + svg +
      '<div class="cfacs">' + facs + '</div><p class="hint">點我軍的城（亮框）→「傳送到此城」，任一座我軍城池都能直接傳送；相鄰的敵城要從我軍城池的城門走過去攻打。打倒城中的守將就能攻下。' + (G.L && !G.L.town ? '' : '') + '</p></div>';
  };
  C.toggleMap = function (force) {
    var el = document.getElementById('conqmap');
    if (el && !force) { el.remove(); return; }
    if (el) el.remove();
    el = document.createElement('div'); el.id = 'conqmap'; el.innerHTML = C.mapHtml(); document.body.appendChild(el);
    el.addEventListener('click', function (ev) {
      if (ev.target.closest('[data-cx]')) { el.remove(); return; }
      var g = ev.target.closest('[data-city]'); if (!g) return;
      var id = g.dataset.city, q = G.hero.conq;
      if (q.own[id] !== q.fac) { G.msg(C.cityName(id) + ' 不是我軍的城池：要從相鄰的我軍城門攻過去', '#e0a080'); return; }
      el.remove(); C.go(id);
    });
  };
  window.addEventListener('keydown', function (ev) {
    if (!G.hero || /^(INPUT|TEXTAREA|SELECT)$/.test(ev.target.tagName)) return;
    var gm = document.getElementById('game'); if (gm && gm.hidden) return;
    if (ev.key === 'g' || ev.key === 'G') C.toggleMap();
    else if (ev.key === 'Escape') { var el = document.getElementById('conqmap'); if (el) el.remove(); }
  });

  // ---- 掛到遊戲流程 ----
  var travel0 = R.travel;
  R.travel = function (o) {
    var h = G.hero;
    if (o.conq || o.town) { C.ensure(h); var t = h.conq.last && h.conq.own[h.conq.last] === h.conq.fac ? h.conq.last : C.FACTIONS[h.conq.fac].cap; if (h.conq.own[t] !== h.conq.fac) t = C.mine(h)[0]; return C.go(t); }
    if (o.city) {
      var q = C.ensure(h), cur = G.L && G.L.city;
      if (cur && q.own[cur] !== q.fac && q.own[o.to] !== q.fac) { G.msg('先攻下 ' + C.cityName(cur) + '，才能繼續往 ' + C.cityName(o.to) + ' 進軍', '#e0a080'); G.roadArm = false; return; }
      return C.go(o.to, cur);
    }
    return travel0(o);
  };
  // 營地東門改通往自己的城池
  var enter0 = G.enter;
  G.enter = function (L, x, y) {
    if (L && L.town && L.objs) L.objs.forEach(function (o) { if (o.kind === 'road' && o.town) { o.conq = 1; o.to = 'conq'; } });
    var r = enter0.apply(this, arguments);
    if (G.hero) { C.ensure(G.hero); C.hud(); }
    return r;
  };
  var upd0 = G.update;
  var aiT = 0;
  G.update = function (dt) {
    upd0(dt);
    var L = G.L; if (!L || !G.hero) return;
    if (!G.hero.conq) { C.ensure(G.hero); C.hud(); }
    if (L.city) {
      L.ents.forEach(function (e) {
        if (e.sideBoss && !e.cityNamed && !e.dead) {
          e.cityNamed = 1; e.cityBoss = 1;
          var pw = C.power(G.hero); e.maxHp *= 1.5 * (1 + pw * 0.06); e.hp = e.maxHp; e.dmg *= 1.2 * (1 + pw * 0.03);
          e.name = C.facName(G.hero.conq.own[L.city]) + '・' + C.general(G.hero.conq.own[L.city], L.city);
        }
      });
      aiT += dt;
      if (aiT > 360) { aiT = 0; C.aiTurn(G.hero); C.hud(); }
    }
  };
  var side0 = G.onSideClear;
  G.onSideClear = function (L) {
    if (L && L.city) { C.capture(L.city); return; }
    if (side0) side0(L);
  };

  // 職業選單顯示陣營與名將
  Object.keys(C.FACTIONS).forEach(function (k) {
    var c = S.CLASSES[k], f = C.FACTIONS[k]; if (!c) return;
    c.homeFac = k;                              // 職業只決定戰鬥方式；勢力在選角時另外挑
  });
})(window.Sango);
