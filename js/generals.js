/*
 * 名將招牌招式：攻城時的太守、副將會放自己的招式，出手前地上有紅色預警範圍（翻滾或走開就能躲）。
 * 收服的武將在我軍陣中也會放同一招（不用預警，直接打敵人）。
 * 預警資料放在 L.teles（world3d.js 畫出來），F.danger 也會讀它讓自動練功閃避。
 */
(function (S) {
  'use strict';
  var G = S.G, C = S.Conq, O = S.Off;
  var Gn = S.Gens = {};
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
  function hsh(s) { var n = 0; for (var i = 0; i < s.length; i++) n = (n * 131 + s.charCodeAt(i)) >>> 0; return n; }

  var MOVES = {
    charge:  { name: '單騎突擊', wind: 0.95, col: '#d05030' },
    roar:    { name: '當陽怒吼', wind: 1.05, col: '#c85a30' },
    slam:    { name: '裂地重擊', wind: 1.1,  col: '#b06030' },
    whirl:   { name: '迴旋斬',   wind: 0.75, col: '#c04040' },
    fire:    { name: '火計',     wind: 0.5,  col: '#e06020' },
    volley:  { name: '箭雨',     wind: 0.5,  col: '#c86040' },
    thunder: { name: '落雷',     wind: 0.4,  col: '#a05080' },
    guard:   { name: '親衛集結', wind: 0.8,  col: '#c06040' },
  };
  Gn.MOVES = MOVES;
  var BY_NAME = {
    '呂布': ['charge', 'whirl'], '馬超': ['charge', 'whirl'], '張飛': ['roar', 'charge'], '關羽': ['whirl', 'charge'], '趙雲': ['charge', 'whirl'],
    '許褚': ['slam', 'roar'], '典韋': ['slam', 'whirl'], '黃忠': ['volley'], '夏侯淵': ['volley', 'charge'], '太史慈': ['volley', 'whirl'],
    '甘寧': ['charge', 'volley'], '諸葛亮': ['fire', 'thunder'], '周瑜': ['fire'], '陸遜': ['fire'], '司馬懿': ['thunder', 'fire'], '龐統': ['fire'],
    '張角': ['thunder', 'guard'], '張梁': ['thunder'], '張寶': ['thunder'], '于吉': ['thunder'], '曹操': ['guard', 'fire'], '劉備': ['guard', 'whirl'],
    '孫權': ['guard', 'volley'], '孫策': ['charge', 'whirl'], '袁紹': ['guard', 'volley'], '董卓': ['slam', 'guard'], '孟獲': ['slam', 'roar'],
    '祝融': ['volley', 'charge'], '顏良': ['charge', 'slam'], '文醜': ['charge', 'whirl'], '華雄': ['slam', 'whirl'], '龐德': ['charge', 'slam'],
    '夏侯惇': ['roar', 'charge'], '張遼': ['charge', 'roar'], '徐晃': ['slam', 'whirl'], '張郃': ['whirl', 'charge'], '魏延': ['whirl', 'charge'],
    '姜維': ['whirl', 'fire'], '馬騰': ['charge'], '公孫瓚': ['charge', 'volley'], '劉表': ['guard', 'volley'], '劉璋': ['guard'], '張魯': ['thunder', 'guard'],
    '袁術': ['guard'], '黃蓋': ['fire', 'slam'], '周泰': ['whirl', 'roar'], '程普': ['volley', 'whirl'], '嚴顏': ['volley', 'roar'], '文聘': ['volley'],
  };
  // ---- 名將專屬招式：每位名將一招自己的（名字、範圍、效果都不一樣），敵我都會放 ----
  //   k：招式類型　mul：傷害倍率（乘他的每下傷害）　其他欄位看類型
  var SIG = {
    '關羽': { n: '青龍偃月斬', k: 'whirl', r: 3.9, mul: 2.6, col: '#3a8a5a', d: '大範圍橫掃，傷害極高' },
    '呂布': { n: '無雙亂舞', k: 'whirl', r: 3.6, mul: 1.7, times: 3, col: '#c03030', d: '連續三次迴旋斬' },
    '張飛': { n: '燕人咆哮', k: 'roar', r: 6.2, mul: 1.1, stun: 2.2, col: '#a04a2a', d: '超大範圍怒吼，暈眩 2 秒' },
    '趙雲': { n: '七進七出', k: 'charge', times: 3, mul: 2.2, col: '#d0d0e0', d: '連續三次突刺' },
    '馬超': { n: '西涼鐵騎', k: 'charge', times: 2, mul: 2.8, col: '#b0b8d0', d: '兩次高速突刺' },
    '黃忠': { n: '百步穿楊', k: 'snipe', times: 1, mul: 5, col: '#e0c060', d: '瞄準後一箭，傷害極高' },
    '太史慈': { n: '神亭神射', k: 'snipe', times: 3, mul: 2.2, col: '#d0b060', d: '連續三箭狙擊' },
    '夏侯淵': { n: '神速奔襲', k: 'charge', times: 2, mul: 2.0, col: '#8090c0', d: '兩次突襲' },
    '甘寧': { n: '百騎劫營', k: 'charge', times: 3, mul: 1.7, col: '#c09040', d: '來回劫營三次' },
    '文醜': { n: '河北勇將', k: 'charge', times: 2, mul: 2.4, col: '#a08050', d: '兩次衝鋒' },
    '文鴦': { n: '單騎退雄兵', k: 'charge', times: 3, mul: 1.9, col: '#a0a0c0', d: '單騎三進' },
    '鄧艾': { n: '偷渡陰平', k: 'charge', times: 1, mul: 3.6, col: '#7a8a5a', d: '長距離奇襲' },
    '高順': { n: '陷陣營', k: 'charge', times: 2, mul: 2.2, col: '#6a6a7a', d: '帶陣突擊' },
    '典韋': { n: '古之惡來', k: 'whirl', r: 3.3, mul: 2.3, guard: 60, col: '#8a4a3a', d: '迴旋斬，之後防禦大增' },
    '孫堅': { n: '江東猛虎', k: 'whirl', r: 3.4, mul: 2.1, times: 2, col: '#c05a3a', d: '兩次猛撲橫掃' },
    '顏良': { n: '河北猛將', k: 'whirl', r: 3.3, mul: 2.4, col: '#a06040', d: '重斬' },
    '華雄': { n: '驍騎重斬', k: 'whirl', r: 3.2, mul: 2.3, col: '#a04040', d: '重斬' },
    '凌統': { n: '旋風', k: 'whirl', r: 2.8, mul: 1.3, times: 4, col: '#b07050', d: '連續四次小旋風' },
    '丁奉': { n: '雪中奮短兵', k: 'whirl', r: 3.0, mul: 1.6, times: 2, col: '#c0d0e0', d: '兩次短兵急斬' },
    '關興': { n: '青龍刀法', k: 'whirl', r: 3.3, mul: 2.0, col: '#4a8a5a', d: '承父刀法的橫掃' },
    '張遼': { n: '威震逍遙津', k: 'roar', r: 5.5, mul: 1.2, stun: 1.4, weak: 30, col: '#5a6a9a', d: '怒吼暈眩，並讓敵人傷害 −30%' },
    '張苞': { n: '丈八蛇矛', k: 'roar', r: 4.8, mul: 1.4, stun: 1.2, col: '#8a4a2a', d: '怒吼暈眩' },
    '許褚': { n: '虎癡裸衣', k: 'frenzy', pow: 70, t: 7, col: '#c08040', d: '7 秒內傷害 +70%' },
    '董卓': { n: '暴虐', k: 'frenzy', pow: 50, t: 8, leech: 1, col: '#8a2a2a', d: '8 秒內傷害 +50%，並回復生命' },
    '孫策': { n: '小霸王', k: 'frenzy', pow: 60, t: 6, col: '#c06030', d: '6 秒內傷害 +60%' },
    '龐德': { n: '抬櫬決死', k: 'frenzy', pow: 80, t: 6, col: '#6a4a3a', d: '6 秒內傷害 +80%' },
    '夏侯惇': { n: '拔矢啖睛', k: 'frenzy', pow: 45, t: 8, heal: 30, col: '#6a4a6a', d: '回復 30% 生命，8 秒內傷害 +45%' },
    '魏延': { n: '子午奇謀', k: 'frenzy', pow: 55, t: 7, col: '#7a3a3a', d: '7 秒內傷害 +55%' },
    '周瑜': { n: '赤壁業火', k: 'fire', n2: 5, r: 2.6, mul: 1.9, burn: 4, col: '#e05020', d: '五團大火，燒地 4 秒' },
    '陸遜': { n: '火燒連營', k: 'fireline', n2: 8, mul: 1.6, burn: 4, col: '#e06a20', d: '一整排火牆' },
    '龐統': { n: '連環計', k: 'fire', n2: 6, r: 2.0, mul: 1.5, burn: 3, col: '#d06030', d: '六團火連環引爆' },
    '黃蓋': { n: '苦肉火船', k: 'fireline', n2: 6, mul: 1.8, burn: 3, col: '#d05a20', d: '火船衝成一排火牆' },
    '諸葛亮': { n: '八陣天雷', k: 'storm', n2: 8, mul: 1.4, col: '#8080e0', d: '八道天雷' },
    '張角': { n: '黃天當立', k: 'storm', n2: 7, mul: 1.5, col: '#d0c040', d: '七道黃天雷' },
    '張寶': { n: '地公妖術', k: 'storm', n2: 5, mul: 1.4, col: '#a0a040', d: '五道妖雷' },
    '張梁': { n: '人公雷法', k: 'storm', n2: 5, mul: 1.4, col: '#a09040', d: '五道雷' },
    '于吉': { n: '太平道術', k: 'storm', n2: 6, mul: 1.3, col: '#9090c0', d: '六道雷' },
    '司馬懿': { n: '鷹視狼顧', k: 'trick', r: 4.0, mul: 1.2, weak: 35, col: '#5a3a7a', d: '大範圍計略：傷害 −35%、緩速' },
    '郭嘉': { n: '十勝十敗', k: 'trick', r: 3.6, mul: 1.1, weak: 30, col: '#6a5a8a', d: '計略：傷害 −30%、緩速' },
    '賈詡': { n: '亂武', k: 'trick', r: 4.6, mul: 1.4, weak: 30, col: '#4a3a5a', d: '超大範圍計略' },
    '陳宮': { n: '下邳奇策', k: 'trick', r: 3.5, mul: 1.1, weak: 25, col: '#5a5a7a', d: '計略：傷害 −25%、緩速' },
    '徐庶': { n: '走馬薦策', k: 'trick', r: 3.5, mul: 1.1, weak: 25, col: '#5a6a5a', d: '計略：傷害 −25%、緩速' },
    '左慈': { n: '遁甲天書', k: 'trick', r: 4.0, mul: 1.3, weak: 30, col: '#6a8a8a', d: '仙術：傷害 −30%、緩速' },
    '呂蒙': { n: '白衣渡江', k: 'charge', times: 2, mul: 2.2, col: '#d0d0c0', d: '兩次奇襲' },
    '姜維': { n: '麒麟鬥志', k: 'whirl', r: 3.2, mul: 1.8, times: 2, col: '#5a7a9a', d: '兩次槍舞' },
    '曹操': { n: '亂世奸雄', k: 'rally', pow: 35, t: 8, col: '#4a5a8a', d: '身邊友軍 8 秒內傷害、防禦 +35%' },
    '孫權': { n: '坐斷東南', k: 'rally', pow: 30, t: 8, col: '#7a5a3a', d: '身邊友軍 8 秒內傷害、防禦 +30%' },
    '袁紹': { n: '四世三公', k: 'rally', pow: 30, t: 8, col: '#8a7a40', d: '身邊友軍 8 秒內傷害、防禦 +30%' },
    '荀彧': { n: '王佐之才', k: 'rally', pow: 25, t: 10, col: '#4a6a7a', d: '身邊友軍 10 秒內傷害、防禦 +25%' },
    '曹仁': { n: '八門金鎖', k: 'rally', pow: 20, def: 80, t: 8, col: '#4a5a6a', d: '身邊友軍防禦大增' },
    '周泰': { n: '奮身護主', k: 'rally', pow: 10, def: 100, t: 8, col: '#5a4a3a', d: '身邊友軍防禦 +100%' },
    '劉備': { n: '仁德', k: 'heal', pct: 30, col: '#5a8a4a', d: '身邊友軍回復 30% 生命' },
    '華佗': { n: '青囊妙手', k: 'heal', pct: 40, col: '#6a9a6a', d: '身邊友軍回復 40% 生命' },
    '蔡琰': { n: '胡笳十八拍', k: 'heal', pct: 25, col: '#8a7a9a', d: '身邊友軍回復 25% 生命' },
    '孟獲': { n: '七擒不服', k: 'frenzy', pow: 40, t: 8, heal: 25, col: '#6a5a3a', d: '回復 25% 生命，傷害 +40%' },
    '祝融': { n: '飛刀亂舞', k: 'snipe', times: 4, mul: 1.6, col: '#c06040', d: '連擲四把飛刀' },
    '兀突骨': { n: '藤甲不破', k: 'rally', pow: 0, def: 150, t: 8, col: '#6a5a2a', d: '自己與身邊友軍防禦 +150%' },
    '馬騰': { n: '西涼之主', k: 'charge', times: 2, mul: 2.0, col: '#a09070', d: '兩次衝鋒' },
    '公孫瓚': { n: '白馬義從', k: 'snipe', times: 4, mul: 1.5, col: '#e0e0e0', d: '騎射四箭' },
    '徐晃': { n: '長驅直入', k: 'charge', times: 1, mul: 3.2, col: '#6a6a8a', d: '一次重突' },
    '張郃': { n: '巧變', k: 'whirl', r: 3.0, mul: 1.5, times: 3, col: '#5a7a6a', d: '三段巧變斬' },
  };
  Gn.SIG = SIG;
  Gn.sigOf = function (name) { return SIG[name] || null; };
  Gn.movesOf = function (name, lord) {
    var m = BY_NAME[name];
    if (SIG[name] && m && m.indexOf('sig') < 0) m = ['sig'].concat(m);
    if (!m) {
      var d = O && O.data ? O.data(name) : { type: 'gen' }, n = hsh(name);
      m = d.type === 'cav' ? ['charge'] : d.type === 'bow' ? ['volley'] : d.type === 'str' ? [n % 2 ? 'fire' : 'thunder'] : [['slam', 'roar', 'whirl'][n % 3]];
    }
    if (SIG[name] && m.indexOf('sig') < 0) m = ['sig'].concat(m);
    if (lord && m.indexOf('guard') < 0) m = m.concat(['guard']);
    return m;
  };

  // ---- 預警 ----
  function tele(L, o) {
    L.teles = L.teles || [];
    o.t = 0;
    o.hits = function (p, pad) {
      pad = pad || 0;
      if (o.len) { var dx = p.x - o.x, dy = p.y - o.y, al = dx * Math.cos(o.ang) + dy * Math.sin(o.ang), pr = -dx * Math.sin(o.ang) + dy * Math.cos(o.ang); return al > -0.6 - pad && al < o.len + pad && Math.abs(pr) < o.w / 2 + pad; }
      return Math.hypot(p.x - o.x, p.y - o.y) < o.r + pad;
    };
    L.teles.push(o); return o;
  }
  Gn.tele = tele;
  function foes(L) { return L.ents.filter(function (e) { return !e.dead && (e === G.me || e.side === 0) && e.kind !== 'trap'; }); }
  function pk(e, mul, elem) { var d = (typeof e.dmg === 'number' ? e.dmg : 10) * mul * rnd(0.9, 1.1), p = {}; p[elem || 'phys'] = d; return p; }
  function hitZone(L, e, z, mul, elem, o) { foes(L).forEach(function (t) { if (z.hits(t, 0.2)) S.hit(e, t, pk(e, mul, elem), o || {}); }); }

  // ---- 專屬招式 ----
  function victimsOf(L, e) { return e.side !== 0 ? foes(L) : L.ents.filter(function (m) { return !m.dead && m.side !== 0 && m.kind !== 'trap' && m.kind !== 'npc' && m.awake !== false; }); }
  function alliesOf(L, e, r) {
    return L.ents.filter(function (o) { if (o.dead || dist(o, e) > r) return false; if (e.side === 0) return o === G.me || (o.side === 0 && o.kind === 'minion'); return o.side === e.side && o.kind === 'mon' && !o.fort && !o.siegeObj; });
  }
  function sigCast(L, e, name, tgt) {
    var K = SIG[name]; if (!K || !tgt) return false;
    var foe = e.side !== 0, w = foe ? (e.hp < e.maxHp * 0.35 ? 0.85 : 1.0) : 0.5, col = K.col || '#ffb070';
    var hold = function (t) { e.sgHold = Math.max(e.sgHold || 0, t); };
    // 預警：敵將放的招式有紅色範圍（自動練功會閃），我軍武將的只畫淡淡一圈
    var zone = function (o, dur) { o.dur = dur; o.col = col; if (foe) return tele(L, o); o.t = 0; o.hits = function (p, pad) { pad = pad || 0; if (o.len) { var dx = p.x - o.x, dy = p.y - o.y, al = dx * Math.cos(o.ang) + dy * Math.sin(o.ang), pr = -dx * Math.sin(o.ang) + dy * Math.cos(o.ang); return al > -0.6 - pad && al < o.len + pad && Math.abs(pr) < o.w / 2 + pad; } return Math.hypot(p.x - o.x, p.y - o.y) < o.r + pad; };
      if (!o.len) S.fx({ kind: 'ring', x: o.x, y: o.y, r: o.r, color: col, dur: dur, faint: 1 }); return o; };
    var strike = function (z, mul, elem, o, after) { if (e.dead || G.L !== L) return; victimsOf(L, e).forEach(function (t) { if (z.hits(t, 0.2)) { S.hit(e, t, pk(e, mul, elem), o || {}); if (after && !t.dead) after(t); } }); };
    var weak = function (t) { if (K.weak) S.addBuff(t, { kind: 'weak', id: 'sigweak', t: 5, deb: { dmg: -K.weak } }); };
    S.text(e, '「' + K.n + '」', col, true);
    if (foe && G.me && dist(e, G.me) < 16 && S.Persona) S.Persona.sawSig(name, K);
    e.facing = tgt.x > e.x ? 1 : -1;
    var n = K.times || 1, i;
    switch (K.k) {
      case 'whirl':
        hold(w + n * 0.6 + 0.2); e.atkKind = 'melee';
        for (i = 0; i < n; i++) (function (i) { G.later(i * 0.6, function () { if (e.dead) return; var z = zone({ x: e.x, y: e.y, r: K.r }, w);
          G.later(w, function () { strike(z, K.mul, 'phys', { knock: 1 }); if (e.dead) return; S.fx({ kind: 'ring', x: z.x, y: z.y, r: K.r, color: col, dur: 0.35 }); e.atkAnim = 0.4; e.atkBig = true; S.sound && S.sound('skillPhys', e); if (S.Feel) S.Feel.shake(0.18); }); }); })(i);
        if (K.guard) G.later(w + n * 0.6, function () { if (!e.dead) { S.addBuff(e, { kind: 'sigguard', id: 'sigguard', t: 6, deb: { def: K.guard } }); S.text(e, '防禦大增', '#d0c0a0'); } });
        break;
      case 'roar': {
        var zr = zone({ x: e.x, y: e.y, r: K.r }, w); hold(w + 0.3);
        G.later(w, function () { strike(zr, K.mul, 'phys', { stun: K.stun || 1 }, weak); if (e.dead) return; S.fx({ kind: 'ring', x: e.x, y: e.y, r: K.r, color: '#f0c070', dur: 0.5 }); if (S.Feel) S.Feel.shake(0.3); e.atkAnim = 0.45; e.atkKind = 'cast'; e.castColor = col; });
        break;
      }
      case 'charge':
        hold(n * (w + 0.5) + 0.2);
        for (i = 0; i < n; i++) (function (i) { G.later(i * (w + 0.5), function () { if (e.dead || tgt.dead) return; var ang = Math.atan2(tgt.y - e.y, tgt.x - e.x), len = Math.min(10, dist(e, tgt) + 3);
          zone({ x: e.x, y: e.y, ang: ang, len: len, w: 1.7 }, w);
          G.later(w, function () { if (e.dead) return; e.sgDash = { ang: ang, left: len, sp: len / 0.35, hit: [], mul: K.mul, vs: function () { return victimsOf(L, e); } }; e.atkAnim = 0.35; e.atkKind = 'melee'; e.atkBig = true; S.sound && S.sound('boom', e); }); }); })(i);
        break;
      case 'snipe':
        hold(w + n * 0.5 + 0.3); e.atkAnim = 0.5; e.atkKind = 'ranged';
        for (i = 0; i < n; i++) (function (i) { G.later(i * 0.5, function () { if (e.dead || tgt.dead) return; var z = zone({ x: tgt.x, y: tgt.y, r: 1.3 }, w * 1.1);
          G.later(w * 1.1, function () { strike(z, K.mul, 'phys', {}); S.fx({ kind: 'line', x: e.x, y: e.y, x2: z.x, y2: z.y, color: col, dur: 0.2 }); S.fx({ kind: 'ring', x: z.x, y: z.y, r: 1.3, color: col, dur: 0.3, fill: 1 }); S.sound && S.sound('arrow', e); }); }); })(i);
        break;
      case 'fire':
      case 'fireline': {
        hold(w + 0.6); e.atkAnim = 0.5; e.atkKind = 'cast'; e.castColor = col;
        var ang2 = Math.atan2(tgt.y - e.y, tgt.x - e.x), n2 = K.n2 || 4;
        for (i = 0; i < n2; i++) {
          var x, y, r, dl;
          if (K.k === 'fireline') { x = e.x + Math.cos(ang2) * (1.6 + i * 1.4); y = e.y + Math.sin(ang2) * (1.6 + i * 1.4); r = 1.5; dl = 1.0 + i * 0.09; }
          else { x = tgt.x + (i ? rnd(-3, 3) : 0); y = tgt.y + (i ? rnd(-3, 3) : 0); r = K.r || 2; dl = 1.3 + i * 0.12; }
          if (L.solid(x, y)) continue;
          (function (x, y, r, dl) { var z = zone({ x: x, y: y, r: r }, dl);
            G.later(dl, function () { strike(z, K.mul, 'fire'); if (e.dead || G.L !== L) return; S.fx({ kind: 'ring', x: x, y: y, r: r, color: '#ff8030', dur: 0.5, fill: 1 });
              if (S.areaAt && K.burn) S.areaAt(x, y, { r: r * 0.8, side: e.side, src: e, dur: K.burn, color: '#c05020', fire: 1, pkFn: function () { return pk(e, 0.22, 'fire'); } }); }); })(x, y, r, dl);
        }
        break;
      }
      case 'storm':
        hold(w + 0.5); e.atkAnim = 0.6; e.atkKind = 'cast'; e.castColor = col;
        for (i = 0; i < (K.n2 || 5); i++) (function (i) { G.later(i * 0.35, function () { if (e.dead || tgt.dead || G.L !== L) return; var x = tgt.x + (i % 2 ? rnd(-1.5, 1.5) : 0), y = tgt.y + (i % 2 ? rnd(-1.5, 1.5) : 0), z = zone({ x: x, y: y, r: 1.6 }, 0.95);
          G.later(0.95, function () { strike(z, K.mul, 'light'); if (G.L !== L) return; S.fx({ kind: 'line', x: x, y: y - 6, x2: x, y2: y, color: col, dur: 0.25, bolt: 1 }); S.fx({ kind: 'ring', x: x, y: y, r: 1.6, color: col, dur: 0.3, fill: 1 }); S.sound && S.sound('magic', e); }); }); })(i);
        break;
      case 'trick': {
        var zt = zone({ x: tgt.x, y: tgt.y, r: K.r }, w * 1.2); hold(w + 0.4); e.atkAnim = 0.5; e.atkKind = 'cast'; e.castColor = col;
        G.later(w * 1.2, function () { strike(zt, K.mul, 'cold', { slow: 45 }, weak); if (G.L === L) S.fx({ kind: 'ring', x: zt.x, y: zt.y, r: K.r, color: col, dur: 0.6, fill: 1 }); });
        break;
      }
      case 'rally':
        hold(0.6); e.atkAnim = 0.5; e.atkKind = 'cast'; e.castColor = col;
        G.later(0.5, function () { if (e.dead) return; alliesOf(L, e, 8).forEach(function (o) { S.addBuff(o, { kind: 'rally', id: 'sigrally', t: K.t || 8, deb: { dmg: K.pow || 0, def: K.def || K.pow || 0 } }); }); S.fx({ kind: 'ring', x: e.x, y: e.y, r: 8, color: col, dur: 0.7 }); S.text(e, '士氣大振', '#ffd070'); });
        break;
      case 'heal':
        hold(0.6); e.atkAnim = 0.5; e.atkKind = 'cast'; e.castColor = col;
        G.later(0.5, function () { if (e.dead) return; alliesOf(L, e, 8).forEach(function (o) { var v = o.maxHp * K.pct / 100; o.hp = Math.min(o.maxHp, o.hp + v); S.text(o, '+' + Math.round(v), '#80e080'); }); S.fx({ kind: 'ring', x: e.x, y: e.y, r: 8, color: '#80c080', dur: 0.7, fill: 1 }); });
        break;
      case 'frenzy':
        hold(0.5); e.atkAnim = 0.5; e.atkKind = 'cast'; e.castColor = col;
        G.later(0.4, function () { if (e.dead) return; S.addBuff(e, { kind: 'frenzy', id: 'sigfrenzy', t: K.t || 6, deb: { dmg: K.pow || 50 } }); if (K.heal || K.leech) { var v = e.maxHp * (K.heal || 15) / 100; e.hp = Math.min(e.maxHp, e.hp + v); S.text(e, '+' + Math.round(v), '#80e080'); } S.fx({ kind: 'ring', x: e.x, y: e.y, r: 2.5, color: col, dur: 0.6, fill: 1 }); if (S.Feel) S.Feel.shake(0.15); });
        break;
    }
    return true;
  }
  Gn.sigCast = sigCast;
  function cdMul(name) { return S.Persona && S.Persona.cdMul ? S.Persona.cdMul(name) : 1; }

  // 放招：先預警 wind 秒，再生效
  function cast(L, e, mk, me) {
    if (mk === 'sig') return sigCast(L, e, genName(e), me);
    var M = MOVES[mk], w = M.wind * (e.hp < e.maxHp * 0.35 ? 0.85 : 1);
    S.text(e, M.name, '#ffb070', true);
    e.facing = me.x > e.x ? 1 : -1;
    var ang = Math.atan2(me.y - e.y, me.x - e.x);
    var hold = function (t) { e.sgHold = Math.max(e.sgHold || 0, t); };
    switch (mk) {
      case 'charge': {
        var len = Math.min(10, dist(e, me) + 3), z = tele(L, { x: e.x, y: e.y, ang: ang, len: len, w: 1.7, dur: w, col: M.col });
        hold(w + 0.4);
        G.later(w, function () {
          if (e.dead) return;
          e.sgDash = { ang: ang, left: len, sp: len / 0.35, hit: [] };
          e.atkAnim = 0.35; e.atkKind = 'melee'; e.atkBig = true;
          S.sound && S.sound('boom', e);
        });
        break;
      }
      case 'roar': {
        var zr = tele(L, { x: e.x, y: e.y, r: 4.6, dur: w, col: M.col }); hold(w + 0.3);
        G.later(w, function () { if (e.dead) return; hitZone(L, e, zr, 0.9, 'phys', { stun: 1.2 }); S.fx({ kind: 'ring', x: e.x, y: e.y, r: 4.6, color: '#f0c070', dur: 0.5 }); if (S.Feel) S.Feel.shake(0.25); e.atkAnim = 0.4; e.atkKind = 'cast'; e.castColor = '#f0c070'; });
        break;
      }
      case 'slam': {
        var tx = me.x, ty = me.y, zs = tele(L, { x: tx, y: ty, r: 2.7, dur: w, col: M.col }); hold(w + 0.3);
        G.later(w * 0.55, function () { if (!e.dead) e.sgLeap = { x0: e.x, y0: e.y, x1: tx, y1: ty, t: 0, d: w * 0.45 }; });
        G.later(w, function () { if (e.dead) return; hitZone(L, e, zs, 2.0, 'phys', { knock: 1 }); S.fx({ kind: 'ring', x: tx, y: ty, r: 2.7, color: '#d0a070', dur: 0.45, fill: 1 }); if (S.Feel) { S.Feel.shake(0.35); S.Feel.chips({ x: tx, y: ty }, '#8a7a60', 10, 1.4); } S.sound && S.sound('boom', e); });
        break;
      }
      case 'whirl': {
        var zw = tele(L, { x: e.x, y: e.y, r: 3.1, dur: w, col: M.col }); hold(w + 0.5);
        G.later(w, function () { if (e.dead) return; hitZone(L, e, zw, 1.5, 'phys', { knock: 1 }); S.fx({ kind: 'ring', x: e.x, y: e.y, r: 3.1, color: '#f0e0c0', dur: 0.35 }); e.atkAnim = 0.4; e.atkKind = 'melee'; e.atkBig = true; S.sound && S.sound('skillPhys', e); });
        break;
      }
      case 'fire': {
        hold(w + 0.3); e.atkAnim = 0.5; e.atkKind = 'cast'; e.castColor = '#e06020';
        for (var i = 0; i < 3; i++) { var fx2 = me.x + (i ? rnd(-2.5, 2.5) : 0), fy2 = me.y + (i ? rnd(-2.5, 2.5) : 0); if (L.solid(fx2, fy2)) continue;
          (function (x, y) { var zf = tele(L, { x: x, y: y, r: 2.0, dur: 1.35, col: M.col });
            G.later(1.35, function () { if (e.dead) return; hitZone(L, e, zf, 1.5, 'fire'); S.fx({ kind: 'ring', x: x, y: y, r: 2, color: '#ff8030', dur: 0.5, fill: 1 });
              if (S.areaAt) S.areaAt(x, y, { r: 1.6, side: 1, src: e, dur: 3, color: '#c05020', fire: 1, pkFn: function () { return pk(e, 0.25, 'fire'); } }); }); })(fx2, fy2); }
        break;
      }
      case 'volley': {
        hold(w + 0.6); e.atkAnim = 0.4; e.atkKind = 'ranged';
        for (var k = 0; k < 6; k++) { var vx = me.x + Math.cos(ang) * (k - 2.5) * 1.5 + rnd(-.4, .4), vy = me.y + Math.sin(ang) * (k - 2.5) * 1.5 + rnd(-.4, .4); if (L.solid(vx, vy)) continue;
          (function (x, y, dl) { var zv = tele(L, { x: x, y: y, r: 1.5, dur: dl, col: M.col }); G.later(dl, function () { if (e.dead) return; hitZone(L, e, zv, 1.0, 'phys'); S.fx({ kind: 'ring', x: x, y: y, r: 1.5, color: '#e0d090', dur: 0.3 }); }); })(vx, vy, 0.95 + k * 0.12); }
        S.sound && S.sound('arrow', e);
        break;
      }
      case 'thunder': {
        hold(w + 1.2); e.atkAnim = 0.6; e.atkKind = 'cast'; e.castColor = '#9090e0';
        for (var j = 0; j < 4; j++) (function (j) { G.later(j * 0.45, function () { if (e.dead || !G.me) return; var x = G.me.x, y = G.me.y, zt = tele(L, { x: x, y: y, r: 1.6, dur: 1.0, col: M.col });
          G.later(1.0, function () { if (e.dead) return; hitZone(L, e, zt, 1.3, 'light'); S.fx({ kind: 'line', x: x, y: y - 6, x2: x, y2: y, color: '#c0c0ff', dur: 0.25, bolt: 1 }); S.fx({ kind: 'ring', x: x, y: y, r: 1.6, color: '#b0b0ff', dur: 0.3, fill: 1 }); S.sound && S.sound('magic', e); }); }); })(j);
        break;
      }
      case 'guard': {
        hold(w); e.atkAnim = 0.5; e.atkKind = 'cast'; e.castColor = '#d0b060';
        G.later(w, function () {
          if (e.dead) return;
          var own = e.depOwner || (C && G.hero && G.hero.conq ? G.hero.conq.own[L.city] : null), n = 3;
          for (var q = 0; q < n; q++) { var a = q / n * Math.PI * 2, x = e.x + Math.cos(a) * 1.6, y = e.y + Math.sin(a) * 1.6; if (L.solid(x, y)) continue;
            var ty2 = O && O.soldier && own ? O.soldier(own) : 'brigand'; if (!S.MONSTERS[ty2]) ty2 = 'brigand';
            var s = S.spawnMonster(L, ty2, x, y, { mlvl: L.mlvl }); if (s) { s.awake = true; s.guardOf = e; } }
          e.dmg *= 1.15; S.text(e, '士氣大振', '#ffd070'); S.fx({ kind: 'ring', x: e.x, y: e.y, r: 3, color: '#d0b060', dur: 0.6 });
        });
        break;
      }
    }
  }

  // ---- 每幀：敵將放招、衝刺、跳躍；預警計時 ----
  function isGen(e) { return !e.dead && e.kind === 'mon' && (e.cityBoss || e.deputy || e.siegeGen || e.roamGen) && e.side !== 0; }
  function genName(e) { if (e.tag && !/[（(]/.test(e.tag)) return e.tag; var n = (e.name || '').split('・'); return n[n.length - 1].replace(/[（(].*$/, ''); }
  function update(L, dt) {
    var me = G.me;
    if (L.teles && L.teles.length) L.teles = L.teles.filter(function (z) { z.t += dt; return z.t < z.dur; });
    L.ents.forEach(function (e) {
      if (e.sgHold > 0) {
        e.sgHold -= dt;
        if (e.sgSpd == null) { e.sgSpd = e.speed; e.speed = 0; }
        e.cd = Math.max(e.cd || 0, 0.3);
        if (e.sgHold <= 0 && e.sgSpd != null) { e.speed = e.sgSpd; e.sgSpd = null; }
      }
      if (e.sgDash) {
        var D = e.sgDash, st = Math.min(D.left, D.sp * dt), ox = e.x, oy = e.y;
        if (S.moveToward) S.moveToward(L, e, e.x + Math.cos(D.ang) * 2, e.y + Math.sin(D.ang) * 2, D.sp, dt);
        var moved = Math.hypot(e.x - ox, e.y - oy); D.left -= Math.max(moved, st * 0.5);
        (D.vs ? D.vs() : foes(L)).forEach(function (t) { if (D.hit.indexOf(t) < 0 && dist(t, e) < 1.3) { D.hit.push(t); S.hit(e, t, pk(e, D.mul || 2.2, 'phys'), { knock: 1, stun: 0.3 }); } });
        if (D.left > 0 && moved < st * 0.2) (D.vs ? D.vs() : foes(L)).forEach(function (t) { if (D.hit.indexOf(t) < 0 && dist(t, e) < 1.9) { D.hit.push(t); S.hit(e, t, pk(e, D.mul || 2.2, 'phys'), { knock: 1, stun: 0.3 }); } });   // 被擋住：撞上眼前的人
        if (D.left <= 0 || moved < st * 0.2) { e.sgDash = null; if (S.Feel) S.Feel.shake(0.15); }
      }
      if (e.sgLeap) {
        var P = e.sgLeap; P.t += dt; var k = Math.min(1, P.t / P.d);
        var nx = P.x0 + (P.x1 - P.x0) * k, ny = P.y0 + (P.y1 - P.y0) * k; if (!L.solid(nx, ny)) { e.x = nx; e.y = ny; }
        e.hopH = Math.sin(k * Math.PI) * 1.6; if (k >= 1) { e.sgLeap = null; e.hopH = 0; }
      }
    });
    if (!me || me.dead || !L.city) return;
    L.ents.forEach(function (e) {
      if (!isGen(e) || !e.awake || e.sgHold > 0 || e.sgDash || e.sgLeap || (e.has && e.has('stun'))) return;
      if (e.sgCd == null) { e.sgCd = e.cityBoss ? 3.5 : 6; var nm = genName(e), own = G.hero.conq ? G.hero.conq.own[L.city] : null; e.sgMoves = Gn.movesOf(nm, (e.cityBoss && own && C.facOf(own).lord === nm) || e.siegeGen === 'lord'); e.sgGuard = 0; }
      e.sgCd -= dt;
      var d = dist(e, me); if (e.sgCd > 0 || d > 11) return;
      var opts = e.sgMoves.filter(function (m) { return m !== 'guard' || (e.sgGuard < 2 && e.hp < e.maxHp * 0.75); });
      if (!opts.length) opts = e.sgMoves.filter(function (m) { return m !== 'guard'; });
      if (!opts.length) return;
      var sigOk = opts.indexOf('sig') >= 0, rest = opts.filter(function (m) { return m !== 'sig'; });
      e.sgN = (e.sgN || 0) + 1;
      var mk = sigOk && (e.sgN % 2 === 1 || !rest.length) ? 'sig' : rest[Math.floor(Math.random() * rest.length)];
      if (mk === 'guard') e.sgGuard++;
      cast(L, e, mk, me);
      e.sgCd = (e.cityBoss || e.siegeGen === 'main' || e.siegeGen === 'lord' ? rnd(5.5, 8) : e.siegeGen ? rnd(7, 9.5) : rnd(9, 12)) * (e.hp < e.maxHp * 0.5 ? 0.75 : 1) * cdMul(genName(e));
    });
    // 收服的武將：在我軍陣中放招
    L.ents.forEach(function (e) {
      if (e.dead || e.side !== 0 || !e.general || e.kind !== 'minion') return;
      e.sgCd = (e.sgCd == null ? rnd(4, 8) : e.sgCd) - dt; if (e.sgCd > 0) return;
      var tgt = null, bd = 7; L.ents.forEach(function (m) { if (!m.dead && m.kind === 'mon' && m.side !== 0 && m.awake !== false) { var dd = dist(m, e); if (dd < bd) { bd = dd; tgt = m; } } });
      if (!tgt) { e.sgCd = 1; return; }
      if (SIG[e.general] && ((e.sgN = (e.sgN || 0) + 1) % 2 === 1)) { sigCast(L, e, e.general, tgt); e.sgCd = rnd(11, 15) * cdMul(e.general); return; }
      var mv = Gn.movesOf(e.general).filter(function (m) { return m !== 'guard' && m !== 'sig'; }); if (!mv.length) mv = ['whirl'];
      var mk = mv[Math.floor(Math.random() * mv.length)], M = MOVES[mk], r = mk === 'volley' || mk === 'fire' ? 2.4 : 2.6, el = mk === 'fire' ? 'fire' : mk === 'thunder' ? 'light' : 'phys';
      S.text(e, M.name, '#a0e0a0', true);
      e.atkAnim = 0.4; e.atkKind = mk === 'fire' || mk === 'thunder' ? 'cast' : mk === 'volley' ? 'ranged' : 'melee'; e.atkBig = true; e.castColor = M.col;
      var cx = tgt.x, cy = tgt.y;
      S.fx({ kind: 'ring', x: cx, y: cy, r: r, color: '#a0d080', dur: 0.45, faint: 1 });
      G.later(0.45, function () {
        if (!G.L || G.L !== L) return;
        L.ents.forEach(function (m) { if (!m.dead && m.kind === 'mon' && m.side !== 0 && Math.hypot(m.x - cx, m.y - cy) < r) S.hit(e, m, pk(e, 3, el), { knock: mk !== 'fire', stun: mk === 'roar' ? 1 : 0 }); });
        S.fx({ kind: 'ring', x: cx, y: cy, r: r, color: M.col, dur: 0.4, fill: 1 });
      });
      e.sgCd = rnd(11, 15) * cdMul(e.general);
    });
  }
  Gn.update = update;

  var up0 = G.update;
  G.update = function (dt) { up0(dt); if (G.L) update(G.L, dt); };   // feel.js 在外層，已經把頓格的 dt 放慢
})(window.Sango);
