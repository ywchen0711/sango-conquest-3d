/*
 * 武將個性（積木版）
 *   特性：每位武將兩個特性（名將是手選的，其他人依能力與名字固定算出）
 *   羈絆：史上有關係的武將同時在場（同一邊）就發動；宿敵：打到自己的宿敵傷害 +25%
 *   多週目：統一天下後可以進入下一週目，敵人更強、掉寶更好
 *   掉寶演出：暗金、套裝掉落有光柱、頓格、橫幅；亮黃也有小光柱
 *   收藏冊（L）：收集過的暗金、套裝部件、擊敗過的名將；每 5 項永久 +1% 傷害、+3% 尋寶
 */
(function (S) {
  'use strict';
  var G = S.G, O = S.Off, GS = S.GenStat;
  var P = S.Persona = {};
  function hash(s) { var n = 2166136261; for (var i = 0; i < s.length; i++) n = Math.imul(n ^ s.charCodeAt(i), 16777619) >>> 0; return n; }
  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); }

  // ================= 特性 =================
  var TR = P.TRAITS = {
    yong: { n: '勇猛', d: '傷害 +15%' },
    gang: { n: '剛毅', d: '生命 +20%' },
    bei:  { n: '背水', d: '生命低於 30% 時傷害 +40%' },
    qu:   { n: '不屈', d: '每場戰鬥一次：受到致命傷時留下 30% 生命' },
    hui:  { n: '會心', d: '致命一擊 +10%' },
    kan:  { n: '看破', d: '閃避 +8%' },
    dun:  { n: '鐵盾', d: '格擋 +10%' },
    xue:  { n: '嗜血', d: '吸血 +5%' },
    suan: { n: '神算', d: '招式冷卻 −35%' },
    wei:  { n: '威壓', d: '身邊 5 格的敵人傷害 −12%' },
    gu:   { n: '鼓舞', d: '身邊 6 格的友軍傷害 +12%' },
    huo:  { n: '火計', d: '攻擊附帶火焰傷害（25%）' },
    lian: { n: '連擊', d: '20% 機率追加一擊（50% 傷害）' },
    ke:   { n: '剋將', d: '對武將與主角傷害 +20%' },
    zai:  { n: '再起', d: '每秒回復 1% 生命' },
    shou: { n: '守城', d: '在城池裡受到的傷害 −20%' },
    su:   { n: '奮迅', d: '移動速度 +20%' },
    ren:  { n: '仁德', d: '身邊 6 格的友軍每秒回復 0.6% 生命' },
  };
  var FIX = {
    '關羽': 'yong ke', '張飛': 'yong wei', '趙雲': 'qu kan', '呂布': 'yong lian', '馬超': 'su yong', '黃忠': 'hui bei', '魏延': 'bei yong',
    '許褚': 'gang yong', '典韋': 'qu gang', '夏侯惇': 'qu zai', '夏侯淵': 'su hui', '張遼': 'wei ke', '徐晃': 'dun yong', '張郃': 'kan suan',
    '曹操': 'gu suan', '曹仁': 'shou dun', '司馬懿': 'suan zai', '郭嘉': 'suan huo', '賈詡': 'suan kan', '荀彧': 'ren suan', '諸葛亮': 'suan gu',
    '龐統': 'huo suan', '周瑜': 'huo gu', '陸遜': 'huo suan', '呂蒙': 'kan ke', '甘寧': 'su lian', '太史慈': 'hui lian', '孫策': 'yong su',
    '孫權': 'gu ren', '孫堅': 'yong gu', '周泰': 'qu gang', '黃蓋': 'huo gang', '劉備': 'ren gu', '姜維': 'suan bei', '張角': 'suan ren',
    '顏良': 'yong ke', '文醜': 'yong lian', '袁紹': 'gu gang', '董卓': 'wei xue', '華雄': 'yong gang', '孟獲': 'qu zai', '祝融': 'hui su',
    '兀突骨': 'dun gang', '龐德': 'bei qu', '馬騰': 'su gang', '公孫瓚': 'su hui', '高順': 'dun gu', '陳宮': 'suan shou', '華佗': 'ren zai',
    '鄧艾': 'su suan', '凌統': 'lian su', '丁奉': 'bei lian', '關興': 'yong hui', '張苞': 'yong bei', '文鴦': 'yong su', '郝昭': 'shou dun',
    '于禁': 'dun shou', '樂進': 'yong bei', '李典': 'shou gu', '程普': 'gu dun', '韓當': 'dun su', '嚴顏': 'shou qu', '魯肅': 'ren suan',
    '徐庶': 'suan kan', '法正': 'suan huo', '王平': 'shou dun', '馬岱': 'su kan', '關平': 'qu yong', '蔡琰': 'ren zai', '左慈': 'kan suan', '于吉': 'zai suan',
  };
  var POOL = Object.keys(TR);
  var BY = { w: ['yong', 'lian', 'bei', 'ke', 'hui'], t: ['dun', 'gu', 'shou', 'gang', 'wei'], z: ['suan', 'huo', 'wei', 'kan', 'ren'], v: ['gang', 'zai', 'qu', 'xue'] };
  var trC = {};
  P.traitsOf = function (name) {
    if (!name) return [];
    if (trC[name]) return trC[name];
    var t;
    if (FIX[name]) t = FIX[name].split(' ');
    else {
      var d = O && O.data ? O.data(name) : { w: 60, t: 60, z: 60 }, v = O && O.vit ? O.vit(name) : 60, h = hash('trait:' + name);
      var st = [['w', d.w || 60], ['t', d.t || 60], ['z', d.z || 60], ['v', v]].sort(function (a, b) { return b[1] - a[1]; });
      var a = st[0][1] >= 78 ? BY[st[0][0]][h % BY[st[0][0]].length] : POOL[h % POOL.length];
      var b = POOL[(h >>> 8) % POOL.length]; if (b === a) b = POOL[((h >>> 8) + 7) % POOL.length];
      t = [a, b];
    }
    return (trC[name] = t);
  };
  function has(name, k) { return P.traitsOf(name).indexOf(k) >= 0; }
  P.has = has;

  // ================= 羈絆與宿敵 =================
  var BONDS = P.BONDS = [
    { n: '桃園結義', m: ['劉備', '關羽', '張飛'], need: 2, dmg: 20, red: 15 },
    { n: '五虎上將', m: ['關羽', '張飛', '趙雲', '馬超', '黃忠'], need: 2, dmg: 15, red: 5 },
    { n: '臥龍鳳雛', m: ['諸葛亮', '龐統'], need: 2, dmg: 20, red: 0 },
    { n: '北伐傳承', m: ['諸葛亮', '姜維'], need: 2, dmg: 15, red: 10 },
    { n: '關家父子', m: ['關羽', '關平', '關興', '關索'], need: 2, dmg: 15, red: 5 },
    { n: '張家父子', m: ['張飛', '張苞'], need: 2, dmg: 15, red: 5 },
    { n: '白馬義從', m: ['公孫瓚', '趙雲', '嚴綱'], need: 2, dmg: 15, red: 5 },
    { n: '虎癡惡來', m: ['許褚', '典韋'], need: 2, dmg: 5, red: 20 },
    { n: '夏侯兄弟', m: ['夏侯惇', '夏侯淵'], need: 2, dmg: 15, red: 5 },
    { n: '五子良將', m: ['張遼', '樂進', '于禁', '張郃', '徐晃'], need: 2, dmg: 12, red: 10 },
    { n: '曹氏宗親', m: ['曹操', '曹仁', '曹洪', '曹純', '曹休', '曹真'], need: 2, dmg: 5, red: 15 },
    { n: '魏之謀臣', m: ['荀彧', '荀攸', '郭嘉', '程昱', '賈詡', '司馬懿'], need: 2, dmg: 15, red: 5 },
    { n: '斷金之交', m: ['孫策', '周瑜'], need: 2, dmg: 20, red: 5 },
    { n: '孫家父子', m: ['孫堅', '孫策', '孫權'], need: 2, dmg: 15, red: 10 },
    { n: '東吳都督', m: ['周瑜', '魯肅', '呂蒙', '陸遜'], need: 2, dmg: 15, red: 5 },
    { n: '江東虎臣', m: ['程普', '黃蓋', '韓當', '蔣欽', '周泰', '陳武', '董襲', '甘寧', '凌統', '徐盛', '潘璋', '丁奉'], need: 3, dmg: 12, red: 8 },
    { n: '河北庭柱', m: ['顏良', '文醜', '張郃', '高覽'], need: 2, dmg: 15, red: 5 },
    { n: '下邳死守', m: ['呂布', '陳宮', '高順', '張遼'], need: 2, dmg: 10, red: 15 },
    { n: '西涼馬家', m: ['馬騰', '馬超', '馬岱', '馬休', '馬鐵', '龐德'], need: 2, dmg: 15, red: 5 },
    { n: '黃巾三公', m: ['張角', '張寶', '張梁'], need: 2, dmg: 20, red: 5 },
    { n: '南中蠻王', m: ['孟獲', '祝融', '孟優', '兀突骨', '帶來'], need: 2, dmg: 5, red: 15 },
    { n: '董卓親衛', m: ['董卓', '呂布', '華雄', '李傕', '郭汜', '李儒'], need: 2, dmg: 15, red: 5 },
  ];
  var RIV = P.RIVALS = {};
  [['關羽', '呂蒙'], ['關羽', '龐德'], ['張遼', '孫權'], ['張遼', '甘寧'], ['諸葛亮', '司馬懿'], ['姜維', '鄧艾'], ['周瑜', '諸葛亮'], ['馬超', '曹操'],
   ['呂布', '劉備'], ['甘寧', '凌統'], ['黃忠', '夏侯淵'], ['孫堅', '華雄'], ['袁紹', '曹操'], ['孫策', '太史慈'], ['張飛', '馬超'], ['典韋', '張繡']].forEach(function (p) {
    (RIV[p[0]] = RIV[p[0]] || []).push(p[1]); (RIV[p[1]] = RIV[p[1]] || []).push(p[0]);
  });
  P.bondsOf = function (name) { return BONDS.filter(function (b) { return b.m.indexOf(name) >= 0; }); };

  // 場上的武將名字（主角沒有特性）
  var gset = null;
  function isGen(n) {
    if (!gset && S.Roster && S.Roster.all) { gset = {}; S.Roster.all.forEach(function (x) { gset[x] = 1; }); (S.Roster.wanderers || []).forEach(function (x) { gset[x] = 1; }); }
    return !!(gset && gset[n]);
  }
  function gname(e) {
    if (!e || e === G.me) return null;
    if (e._pn !== undefined) return e._pn;
    var n = e.general || (e.kind === 'mon' && e.tag && !e.fort && !e.siegeObj && isGen(e.tag) ? e.tag : null);
    if (e.kind === 'mon' && !n && e.tag && isGen(e.tag.replace(/[（(].*$/, ''))) n = e.tag.replace(/[（(].*$/, '');
    e._pn = n || null; return e._pn;
  }
  P.gname = gname;
  P.cdMul = function (name) { return has(name, 'suan') ? 0.65 : 1; };

  // ================= 多週目 =================
  P.ng = function () { return (G.hero && G.hero.ng) || 0; };
  P.ngName = function (n) { n = n == null ? P.ng() : n; return n <= 0 ? '一週目' : n === 1 ? '二週目・亂世' : n === 2 ? '三週目・地獄' : '第 ' + (n + 1) + ' 週目・修羅'; };
  P.ngMul = function (n) { n = n == null ? P.ng() : n; return { hp: 1 + 0.7 * n, dmg: 1 + 0.35 * n, rare: Math.min(0.5, 0.12 * n), uniq: Math.min(0.25, 0.05 * n) }; };
  var C = S.Conq;
  if (C && C.checkWin) {
    C.checkWin = function (h) {
      var q = h.conq;
      if (C.mine(h).length < Object.keys(C.CITIES).length) return;
      q.unified++;
      G.msg('★★★ ' + C.facName(q.fac) + ' 統一天下！ ★★★', '#ffe080');
      var nx = (h.ng || 0) + 1, M = P.ngMul(nx);
      setTimeout(function () {
        if (confirm(C.FACTIONS[q.fac].hero + ' 統一了天下！（' + P.ngName(h.ng || 0) + '）\n\n要進入「' + P.ngName(nx) + '」嗎？\n各陣營回到開局，你的角色、裝備、收藏冊都保留。\n敵人生命 ×' + M.hp.toFixed(1) + '、傷害 ×' + M.dmg.toFixed(2) + '；掉寶：藍裝 ' + Math.round(M.rare * 100) + '% 升成黃裝、黃裝 ' + Math.round(M.uniq * 100) + '% 升成暗金。\n\n（按「取消」留在目前週目）')) {
          h.ng = nx; delete h.conq; C.ensure(h); G.msg('進入 ' + P.ngName(nx) + '：敵人更強，寶物更好', '#ff9060'); C.go(C.FACTIONS[C.facKey(h)].cap);
        }
      }, 1500);
    };
  }
  if (C && C.hud) {
    var hud0 = C.hud;
    C.hud = function () { var r = hud0.apply(this, arguments); var h = G.hero, el = document.getElementById('conqhud'); if (el && h && h.ng) el.textContent = P.ngName() + '　' + el.textContent.replace(/^.*?週目[^　]*　/, ''); return r; };
  }

  // ================= 靜態特性：直接算進能力表（斥候、詳細頁都看得到） =================
  if (GS && GS.calc) {
    var calc0 = GS.calc;
    GS.calc = function (name, lv) {
      var c = calc0.apply(this, arguments); if (!c) return c;
      var t = P.traitsOf(name);
      if (t.indexOf('yong') >= 0) c.dmg *= 1.15;
      if (t.indexOf('gang') >= 0) c.hp *= 1.2;
      if (c.gst) {
        if (t.indexOf('hui') >= 0) c.gst.crit += 10;
        if (t.indexOf('kan') >= 0) c.gst.dodge = Math.min(GS.CAP.dodge, c.gst.dodge + 8);
        if (t.indexOf('dun') >= 0) c.gst.block = Math.min(GS.CAP.block, c.gst.block + 10);
        if (t.indexOf('xue') >= 0) c.gst.leech = (c.gst.leech || 0) + 5;
      }
      return c;
    };
  }

  // ================= 動態：特性、羈絆、宿敵、週目 =================
  var hit0 = S.hit;
  S.hit = function (src, t, pk, o) {
    if (!t || t.dead || !pk) return hit0.apply(this, arguments);
    o = o || {};
    var f = 1, L = G.L, sn = gname(src), tn = gname(t), ng = P.ng();
    if (sn) {
      var st = P.traitsOf(sn);
      if (st.indexOf('bei') >= 0 && src.maxHp && src.hp < src.maxHp * 0.3) f *= 1.4;
      if (st.indexOf('ke') >= 0 && (t === G.me || tn)) f *= 1.2;
      if (src._bond) f *= 1 + src._bond.dmg / 100;
      if (tn && RIV[sn] && RIV[sn].indexOf(tn) >= 0) { f *= 1.25; if (!src._rivT || G.time - src._rivT > 8) { src._rivT = G.time; S.text(src, '宿敵！', '#ff8050'); } }
    }
    if (src && src._cheer) f *= 1.12;
    if (src && src._awed) f *= 0.88;
    if (tn) {
      if (L && L.city && has(tn, 'shou')) f *= 0.8;
      if (t._bond && t._bond.red) f *= 1 - t._bond.red / 100;
    }
    if (ng && src && src !== G.me && src.side !== 0 && (t === G.me || t.side === 0)) f *= P.ngMul(ng).dmg;
    if (ng && t.side !== 0 && t.kind === 'mon' && src && (src === G.me || src.side === 0)) f /= P.ngMul(ng).hp;
    var p2 = pk;
    if (f !== 1 || (sn && has(sn, 'huo'))) {
      p2 = {}; for (var k in pk) p2[k] = typeof pk[k] === 'number' ? pk[k] * f : pk[k];
      if (sn && has(sn, 'huo') && (o.melee || o.ranged)) { var sum = 0; for (var k2 in pk) if (typeof pk[k2] === 'number') sum += pk[k2]; p2.fire = (p2.fire || 0) + sum * f * 0.25; }
    }
    var r;
    // 不屈：先墊一層生命，打完再看是不是致命傷
    if (tn && !t._quUsed && has(tn, 'qu') && t.maxHp) {
      var pad = t.maxHp * 100, before = t.hp; t.hp += pad;
      r = hit0.call(this, src, t, p2, o);
      t.hp -= pad;
      if (t.hp <= 0 && !t.dead) { t._quUsed = 1; t.hp = t.maxHp * 0.3; S.text(t, '不屈！', '#ffd060', true); if (S.Feel) S.Feel.shake(0.15); }
      else if (t.hp <= 0) t.hp = 0;
      void before;
    } else r = hit0.call(this, src, t, p2, o);
    // 連擊
    if (sn && r > 0 && (o.melee || o.ranged) && !o.lian && has(sn, 'lian') && Math.random() < 0.2 && G.later) {
      G.later(0.15, function () { if (!t.dead && !src.dead) { var h2 = {}; for (var k3 in pk) h2[k3] = typeof pk[k3] === 'number' ? pk[k3] * 0.5 : pk[k3]; S.hit(src, t, h2, Object.assign({}, o, { lian: 1 })); } });
    }
    return r;
  };

  // 每 0.5 秒：羈絆、鼓舞、威壓、再起、仁德、奮迅
  var tick = 0, seenBond = {};
  function side(e) { return e === G.me || e.side === 0 ? 0 : 1; }
  function refreshField(L, dt) {
    var gens = [];
    L.ents.forEach(function (e) { e._cheer = 0; e._awed = 0; if (!e.dead && gname(e)) gens.push(e); });
    // 羈絆
    var bySide = [{}, {}];
    gens.forEach(function (e) { bySide[side(e)][gname(e)] = e; e._bond = null; });
    [0, 1].forEach(function (sd) {
      var here = bySide[sd];
      BONDS.forEach(function (b) {
        var mem = b.m.filter(function (n) { return here[n]; });
        if (mem.length < b.need) return;
        mem.forEach(function (n) { var e = here[n], cur = e._bond || { dmg: 0, red: 0, names: [] }; cur.dmg += b.dmg; cur.red = Math.min(40, cur.red + b.red); cur.names.push(b.n); e._bond = cur; });
        var key = L.floor + ':' + (L.city || '') + ':' + sd + ':' + b.n;
        if (!seenBond[key]) { seenBond[key] = 1; G.msg((sd ? '敵軍' : '我軍') + '羈絆「' + b.n + '」發動：' + mem.join('、') + '（傷害 +' + b.dmg + '%' + (b.red ? '、受傷 −' + b.red + '%' : '') + '）', sd ? '#ff9a70' : '#a0e0a0'); }
      });
    });
    // 光環類
    gens.forEach(function (e) {
      var n = gname(e), sd = side(e);
      if (has(n, 'gu')) L.ents.forEach(function (o) { if (!o.dead && side(o) === sd && o !== e && dist(o, e) < 6) o._cheer = 1; });
      if (has(n, 'wei')) L.ents.forEach(function (o) { if (!o.dead && side(o) !== sd && dist(o, e) < 5) o._awed = 1; });
      if (has(n, 'zai') && e.hp < e.maxHp) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.01 * dt);
      if (has(n, 'ren')) L.ents.forEach(function (o) { if (!o.dead && side(o) === sd && dist(o, e) < 6 && o.hp < o.maxHp) o.hp = Math.min(o.maxHp, o.hp + o.maxHp * 0.006 * dt); });
      if (has(n, 'su') && !e._suDone && e.speed) { e._suDone = 1; e.speed *= 1.2; }
    });
  }
  // 名將錄：敵方名將被打倒
  function noteDeaths(L) {
    var h = G.hero; if (!h) return;
    L.ents.forEach(function (e) { if (e.dead && !e._pDead && e.side !== 0) { e._pDead = 1; var n = gname(e); if (n && S.Gens && S.Gens.sigOf(n)) P.note('g', n, 2); } });
  }
  var up0 = G.update;
  G.update = function (dt) {
    var r = up0.apply(this, arguments);
    try { tick -= dt || 0; if (tick <= 0 && G.L) { var d = 0.5 - tick; tick = 0.5; refreshField(G.L, d); noteDeaths(G.L); } } catch (err) { console.error(err); }
    return r;
  };

  // ================= 收藏冊 =================
  function cx() { var h = G.hero; if (!h) return null; h.codex = h.codex || { u: {}, s: {}, g: {}, leg: 0 }; return h.codex; }
  P.codex = cx;
  P.score = function () { var c = cx(); if (!c) return 0; var n = Object.keys(c.u).length + Object.keys(c.s).length; for (var k in c.g) if (c.g[k] >= 2) n++; return n; };
  P.bonus = function () { var b = Math.floor(P.score() / 5); return { dmg: b, mf: b * 3 }; };
  P.note = function (kind, key, v) {
    var c = cx(); if (!c) return false;
    v = v || 1; var old = c[kind][key] || 0; if (old >= v) return false;
    var b0 = P.bonus().dmg; c[kind][key] = v;
    var label = kind === 'u' ? '暗金' : kind === 's' ? '套裝' : '名將錄';
    if (kind !== 'g' || v >= 2) G.msg('收藏冊新增〔' + label + '〕' + (kind === 's' ? setName(key) : kind === 'u' ? uName(key) : key + (v >= 2 ? '（擊敗）' : '')) + '　（L 打開收藏冊）', '#e8c870');
    if (P.bonus().dmg > b0) { G.msg('收藏冊滿 ' + P.score() + ' 項：永久傷害 +' + P.bonus().dmg + '%、尋寶 +' + P.bonus().mf + '%', '#ffd860'); if (G.refresh) G.refresh(); }
    if (cdOpen()) renderCodex();
    return true;
  };
  P.sawSig = function (name) { P.note('g', name, 1); };
  function uName(id) { var u = (S.FIXED_UNIQUES || []).filter(function (x) { return x.id === id; })[0]; return u ? u.name : id; }
  function setName(key) { var a = key.split(':'), D = S.SETS && S.SETS[a[0]]; return D && D.pieces[+a[1]] ? D.pieces[+a[1]].name : key; }
  function record(it) {
    if (!it || !it.q) return;
    if (it.q === 'unique' && it.fixed) P.note('u', it.fixed);
    else if (it.q === 'unique' && it.uname && !it.pending) { var c = cx(); if (c) { c.legs = c.legs || {}; if (!c.legs[it.uname]) { c.legs[it.uname] = 1; c.leg = Object.keys(c.legs).length; } } }
    else if (it.q === 'set' && it.set != null && it.piece != null) P.note('s', it.set + ':' + it.piece);
  }
  P.record = record;
  var pick0 = G.pickup;
  if (pick0) G.pickup = function (g) {
    var it = g && g.it, L = G.L, r = pick0.apply(this, arguments);
    try { if (it && L && L.items.indexOf(g) < 0) record(it); } catch (err) { console.error(err); }
    return r;
  };
  // 開檔時把身上、背包、倉庫的東西也登記
  P.scanOwned = function () {
    var h = G.hero; if (!h) return;
    var all = [].concat(Object.keys(h.equip || {}).map(function (k) { return h.equip[k]; }), h.inv || [], h.stash || []);
    var quiet = G.msg; G.msg = function () {};
    try { all.forEach(function (it) { record(it); }); } finally { G.msg = quiet; }
  };
  // 收藏冊加成：尋寶直接加；傷害補在武器傷害（heroStats 裡 dmgPct 已經用過）與法術倍率
  var hs0 = S.heroStats;
  S.heroStats = function (h) {
    var st = hs0.apply(this, arguments);
    if (h && h === G.hero && h.codex && st) { var b = P.bonus(); if (b.dmg) { st.mf = (st.mf || 0) + b.mf; st.spellPct = (st.spellPct || 0) + b.dmg; if (st.wmin != null) { st.wmin *= 1 + b.dmg / 100; st.wmax *= 1 + b.dmg / 100; } } }
    return st;
  };

  // ================= 掉寶：週目升級 + 演出 =================
  var banQ = [], banT = 0, keepAcc = {};
  P.DROP_KEEP = 1 / 3;          // 掉落數量只留 1/3（暗金、套裝、藥水照舊）；每種品質輪流留，不會忽多忽少
  S.onDrop = function (L, it) {
    var h = G.hero; if (!h || !it || it.potion) return it;
    if (it.q !== 'unique' && it.q !== 'set' && P.DROP_KEEP < 1) {
      var qk = it.q || (it.rune != null ? 'rune' : 'misc'); keepAcc[qk] = (keepAcc[qk] == null ? Math.random() : keepAcc[qk]) + P.DROP_KEEP;
      if (keepAcc[qk] < 1) return false; keepAcc[qk] -= 1;
    }
    var ng = P.ng();
    if (ng && it.slot && (it.q === 'magic' || it.q === 'rare') && L === G.L) {
      var M = P.ngMul(ng), up = it.q === 'magic' ? (Math.random() < M.rare ? 'rare' : null) : (Math.random() < M.uniq ? 'unique' : null);
      if (up) { try { var n2 = S.makeItem(it.ilvl || L.mlvl || h.lvl, up, { slot: it.slot, cls: h.cls }); if (n2 && n2.slot) { n2._ngUp = 1; it = n2; } } catch (err) { console.error(err); } }
    }
    if (L === G.L && (it.q === 'unique' || it.q === 'set')) fanfare(it);
    return it;
  };
  function fanfare(it) {
    banQ.push(it); if (banQ.length > 4) banQ.shift();
    if (S.Feel && S.Feel.stop) S.Feel.stop(0.28);
    var fl = document.getElementById('lootflash');
    if (!fl) { fl = document.createElement('div'); fl.id = 'lootflash'; document.body.appendChild(fl); }
    fl.style.background = it.q === 'unique' ? 'radial-gradient(circle, rgba(200,160,80,.0) 30%, rgba(200,150,60,.35))' : 'radial-gradient(circle, rgba(80,170,80,.0) 30%, rgba(80,160,80,.3))';
    fl.classList.remove('on'); void fl.offsetWidth; fl.classList.add('on');
    if (S.sound) { try { S.sound('loot_' + it.q, G.me); } catch (e) {} }
  }
  function banner(dt) {
    banT -= dt; if (banT > 0 || !banQ.length) return;
    var it = banQ.shift(), el = document.getElementById('lootban');
    if (!el) { el = document.createElement('div'); el.id = 'lootban'; document.body.appendChild(el); }
    var nm = S.itemName ? S.itemName(it) : it.base, col = S.itemColor ? S.itemColor(it) : '#e0c080';
    el.innerHTML = '<small>' + (it.q === 'unique' ? '暗金掉落' : '套裝掉落') + (it._ngUp ? '・週目加成' : '') + '</small><b style="color:' + col + '">' + esc(nm) + '</b>';
    el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); banT = 2.2;
  }
  var up1 = G.update;
  G.update = function (dt) { var r = up1.apply(this, arguments); try { banner(dt || 0); } catch (e) { console.error(e); } return r; };

  // ================= 介面 =================
  function trHtml(name) {
    return P.traitsOf(name).map(function (k) { return '<span class="ptr" title="' + esc(TR[k].d) + '">' + TR[k].n + '<small>' + TR[k].d + '</small></span>'; }).join('');
  }
  function sigHtml(name) {
    var K = S.Gens && S.Gens.sigOf(name); return K ? '<span class="psig" title="專屬招式">「' + K.n + '」<small>' + esc(K.d) + '</small></span>' : '';
  }
  function bondHtml(name, present) {
    var bs = P.bondsOf(name), rv = RIV[name] || [];
    var s = bs.map(function (b) { var on = present && b.m.filter(function (n) { return present[n]; }).length >= b.need; return '<span class="pbond' + (on ? ' on' : '') + '" title="' + esc(b.m.join('、') + '：' + b.need + ' 人同場發動') + '">' + b.n + '<small>傷害 +' + b.dmg + '%' + (b.red ? '、受傷 −' + b.red + '%' : '') + '</small></span>'; }).join('');
    if (rv.length) s += '<span class="priv" title="打到宿敵傷害 +25%">宿敵：' + rv.join('、') + '</span>';
    return s;
  }
  P.infoHtml = function (name, present) {
    return '<div class="pinfo"><div><b>特性</b>' + trHtml(name) + '</div>' + (sigHtml(name) ? '<div><b>專屬招式</b>' + sigHtml(name) + '</div>' : '') +
      (P.bondsOf(name).length || RIV[name] ? '<div><b>羈絆</b>' + bondHtml(name, present) + '</div>' : '') + '</div>';
  };
  // 我方陣容的羈絆（上場 4 人）
  P.partyHtml = function () {
    var h = G.hero, q = h && O.ensure ? O.ensure(h) : null; if (!q || !q.field) return '';
    var here = {}; q.field.forEach(function (n) { if (n) here[n] = 1; });
    var own = {}; (q.have || []).forEach(function (n) { own[n] = 1; }); Object.keys(here).forEach(function (n) { own[n] = 1; });
    var act = [], near = [];
    BONDS.forEach(function (b) {
      var inF = b.m.filter(function (n) { return here[n]; }), got = b.m.filter(function (n) { return own[n] || O.has && O.has(n); });
      if (inF.length >= b.need) act.push('<span class="pbond on">' + b.n + '<small>' + inF.join('、') + '　傷害 +' + b.dmg + '%' + (b.red ? '、受傷 −' + b.red + '%' : '') + '</small></span>');
      else if (got.length >= b.need) near.push('<span class="pbond">' + b.n + '<small>已收服 ' + got.join('、') + '：一起上場就發動</small></span>');
    });
    return '<div class="pparty"><b>羈絆</b>' + (act.length ? act.join('') : '<span class="none">上場武將目前沒有羈絆</span>') + (near.length ? '<div class="pnear">' + near.join('') + '</div>' : '') + '</div>';
  };
  if (O && O.html) { var oh0 = O.html; O.html = function () { var s = oh0.apply(this, arguments); try { var add = P.partyHtml(); if (add) s = s.replace('<div class="oparty">', add + '<div class="oparty">'); } catch (e) { console.error(e); } return s; }; }

  // 收藏冊面板
  function cdOpen() { var el = document.getElementById('codex'); return el && !el.hidden; }
  function renderCodex() {
    var el = document.getElementById('codex'); if (!el) return;
    var c = cx() || { u: {}, s: {}, g: {} }, b = P.bonus(), sc = P.score(), nxt = (Math.floor(sc / 5) + 1) * 5;
    var U = S.FIXED_UNIQUES || [], SETS = S.SETS || {}, SIG = (S.Gens && S.Gens.SIG) || {};
    var nU = U.filter(function (u) { return c.u[u.id]; }).length, nS = 0, tS = 0; Object.keys(SETS).forEach(function (k) { SETS[k].pieces.forEach(function (p, i) { tS++; if (c.s[k + ':' + i]) nS++; }); });
    var gs = Object.keys(SIG), nG = gs.filter(function (n) { return c.g[n] >= 2; }).length;
    var s = '<div class="cdbox"><h3>收藏冊 <small>' + sc + ' 項　永久加成：傷害 +' + b.dmg + '%、尋寶 +' + b.mf + '%　（再 ' + (nxt - sc) + ' 項升級）　' + P.ngName() + '</small><button class="x" data-cdx>✕</button></h3>';
    s += '<h4>暗金傳奇 <small>' + nU + ' / ' + U.length + (c.leg ? '　另有隨機傳奇 ' + c.leg + ' 種' : '') + '</small></h4><div class="cdgrid">' +
      U.map(function (u) { var got = c.u[u.id]; return '<div class="cdc' + (got ? ' got u' : '') + '" title="' + esc(got ? (u.lore || '') : '還沒收集到（' + (S.SLOTS[u.slot] || u.slot) + '，物品等級 ' + u.min + ' 以上會掉）') + '"><b>' + (got ? esc(u.name) : '？？？') + '</b><small>' + (S.SLOTS[u.slot] || u.slot) + '</small></div>'; }).join('') + '</div>';
    s += '<h4>套裝 <small>' + nS + ' / ' + tS + '</small></h4><div class="cdsets">' + Object.keys(SETS).map(function (k) {
      var D = SETS[k], n = D.pieces.filter(function (p, i) { return c.s[k + ':' + i]; }).length;
      return '<div class="cdset' + (n === D.pieces.length ? ' full' : '') + '"><b>' + esc(D.name) + ' <small>' + n + '/' + D.pieces.length + '</small></b>' + D.pieces.map(function (p, i) { var got = c.s[k + ':' + i]; return '<span class="' + (got ? 'got' : '') + '">' + (got ? esc(p.name.split('・').pop()) : (S.SLOTS[p.slot] || p.slot)) + '</span>'; }).join('') + '</div>';
    }).join('') + '</div>';
    s += '<h4>名將錄 <small>擊敗 ' + nG + ' / ' + gs.length + '（見過專屬招式的會留下名字）</small></h4><div class="cdgrid g">' + gs.map(function (n) {
      var v = c.g[n] || 0; return '<div class="cdc' + (v >= 2 ? ' got g' : v ? ' seen' : '') + '" title="' + esc(v ? '「' + SIG[n].n + '」' + SIG[n].d + (v >= 2 ? '（已擊敗）' : '（見過，還沒擊敗）') : '還沒遇過') + '"><b>' + (v ? n : '？？') + '</b><small>' + (v ? SIG[n].n : '') + '</small></div>';
    }).join('') + '</div>';
    s += '<p class="cdfoot">暗金、套裝部件撿起來就登記；名將要打倒（他放過專屬招式之後會先登記名字）。每 5 項永久傷害 +1%、尋寶 +3%，換角色不共用。</p></div>';
    el.innerHTML = s;
  }
  P.openCodex = function () {
    var el = document.getElementById('codex');
    if (!el) { el = document.createElement('div'); el.id = 'codex'; el.hidden = true; document.body.appendChild(el); el.addEventListener('click', function (ev) { if (ev.target === el || ev.target.closest('[data-cdx]')) P.closeCodex(); }); }
    el.hidden = false; renderCodex();
  };
  P.closeCodex = function () { var el = document.getElementById('codex'); if (el) el.hidden = true; };
  P.toggleCodex = function () { if (cdOpen()) P.closeCodex(); else P.openCodex(); };
  P.renderCodex = renderCodex;
  document.addEventListener('keydown', function (ev) {
    if (ev.target && (ev.target.tagName === 'INPUT' || ev.target.tagName === 'TEXTAREA' || ev.target.tagName === 'SELECT')) return;
    if (ev.key === 'l' || ev.key === 'L') { if (!G.hero) return; P.toggleCodex(); ev.preventDefault(); }
    else if (ev.key === 'Escape' && cdOpen()) P.closeCodex();
  });
  document.addEventListener('click', function (ev) { var b = ev.target.closest && ev.target.closest('#btn-codex'); if (b && G.hero) P.toggleCodex(); });
  // 開檔後登記一次
  var scanned = null;
  var up2 = G.update;
  G.update = function (dt) { var r = up2.apply(this, arguments); if (G.hero && scanned !== G.hero) { scanned = G.hero; try { P.scanOwned(); } catch (e) { console.error(e); } } return r; };
})(window.Sango);
