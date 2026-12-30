/*
 * 治國：內政、外交、情報、忠誠與羈絆
 *   - 內政：我軍城池可以屯田（每月稅收）、築城（城門更硬、更難失守）、練兵（守城時多守城兵）
 *   - 外交：對其他諸侯送禮提高好感，好感夠了可以停戰、結盟；諸侯之間也會結盟、背盟
 *   - 情報：天下地圖上只看得到我軍城池與相鄰城池的守將與兵力，其他城要派細作打探（盟友的城情報共享）
 *   - 忠誠：武將有忠誠度，上場、駐守會慢慢提高，閒置會下降，太低會被挖角出走；可以賞賜金子
 *   - 羈絆：特定武將一起上場（含主角與軍師）有攻防加成
 */
(function (S) {
  'use strict';
  var G = S.G, C = S.Conq, O = S.Off;
  if (!C || !O) return;
  var St = S.State = {};

  function real() { var c = S.Siege && S.Siege.ctl && S.Siege.ctl(); return c ? c.real : G.hero; }
  function Q() { var q = C.ensure(real()); q.dev = q.dev || {}; q.intel = q.intel || {}; q.rel = q.rel || {}; q.aiPact = q.aiPact || {}; return q; }
  function alive(f) { var q = Q(); return Object.keys(q.own).some(function (k) { return q.own[k] === f; }); }
  function pay(n, what) {
    var h = real(); if ((h.gold || 0) < n) { G.msg('軍資不足：' + what + '需要 ' + n + ' 金', '#e0a080'); return false; }
    h.gold -= n; return true;
  }
  function save() { G.save && G.save(); }

  // ================= 內政 =================
  var DEV = {
    farm:  { name: '屯田', desc: '每月稅收 +40 金' },
    wall:  { name: '築城', desc: '守城時城門耐久 +30%；諸侯來攻時更難失守' },
    troop: { name: '練兵', desc: '守城時多 2 名守城兵助戰；諸侯來攻時更難失守' },
  };
  St.DEV = DEV; St.MAX = 5;
  St.dev = function (k) { var q = Q(); return q.dev[k] = q.dev[k] || { farm: 0, wall: 0, troop: 0 }; };
  St.cost = function (k, key) { return 250 * (St.dev(k)[key] + 1); };
  St.build = function (k, key) {
    var q = Q(), d = St.dev(k);
    if (q.own[k] !== q.fac || !DEV[key]) return false;
    if (d[key] >= St.MAX) { G.msg(DEV[key].name + '已經到頂了', '#c0b090'); return false; }
    if (!pay(St.cost(k, key), DEV[key].name)) return false;
    d[key]++;
    G.msg('★ ' + C.cityName(k) + ' ' + DEV[key].name + '提升到 ' + d[key] + ' 級（' + DEV[key].desc + '）', '#ffd890');
    S.sound && S.sound('levelup', G.me); save(); C.hud();
    return true;
  };
  // 同盟的諸侯在鄰城：守城時派援兵
  St.allyNear = function (k) { var q = Q(); return C.ADJ[k].some(function (n) { var f = q.own[n]; return f !== q.fac && f !== 'neutral' && St.status(f) === 'ally'; }); };
  St.militia = function (k) { return St.dev(k).troop * 2 + (St.allyNear(k) ? 2 : 0); };
  St.income = function () { var q = Q(); return C.mine(real()).reduce(function (s, k) { return s + 20 + St.dev(k).farm * 40; }, 0); };
  var defMul0 = C.defMul;
  C.defMul = function (id) { var m = defMul0 ? defMul0.apply(this, arguments) : 1, d = St.dev(id); return m * Math.max(0.4, 1 - d.wall * 0.08 - d.troop * 0.05); };

  // ================= 情報 =================
  St.known = function (k) {
    var q = Q(), o = q.own[k];
    if (o === q.fac || (G.L && G.L.city === k)) return true;
    if (C.ADJ[k].some(function (n) { return q.own[n] === q.fac; })) return true;
    if ((q.intel[k] || 0) >= q.month) return true;
    return o !== 'neutral' && St.status(o) === 'ally';
  };
  St.scoutCost = function (k) { return 50 + C.lvl(real(), k) * 3; };
  St.scout = function (k) {
    var q = Q(); if (St.known(k) && !(q.intel[k] >= q.month)) return false;
    if (!pay(St.scoutCost(k), '派細作')) return false;
    q.intel[k] = q.month + 4;
    G.msg('細作潛入 ' + C.cityName(k) + '，回報：守將 ' + C.general(q.own[k], k) + '・' + St.troops(k) + '（情報 4 個月內有效）', '#c8d8e8');
    save(); return true;
  };
  St.troops = function (k) {
    var h = real(), lv = C.lvl(h, k), dep = S.Garrison && S.Garrison.deputyCount ? S.Garrison.deputyCount(h, k) : 1;
    return '兵力約 ' + (lv * 120 + 800 + dep * 300) + '・副將 ' + dep + ' 人';
  };
  C.cityTip = function (k) {
    var q = Q(), c = C.CITIES[k], o = q.own[k], h = real();
    if (o === q.fac) { var d = St.dev(k); return c.name + '：我軍・屯田 ' + d.farm + '・築城 ' + d.wall + '・練兵 ' + d.troop + '（點擊管理）'; }
    if (!St.known(k)) return c.name + '：' + C.facName(o) + '・情報不明（點擊派細作打探）';
    return c.name + '：' + C.facName(o) + '・守將 ' + C.general(o, k) + '・' + St.troops(k) + '・等級 ' + C.lvl(h, k);
  };
  var badge0 = C.cityBadge;
  C.cityBadge = function (k) {
    if (!St.known(k)) return '<i class="rmb unk" title="情報不明">？</i>';
    var q = Q(), o = q.own[k], s = badge0 ? badge0(k) : '';
    if (o !== q.fac && o !== 'neutral') { var t = St.status(o); if (t !== 'war') s += '<i class="rmb dp" title="' + (t === 'ally' ? '同盟' : '停戰') + '">' + (t === 'ally' ? '盟' : '和') + '</i>'; }
    return s;
  };

  // ================= 外交 =================
  St.rel = function (f) { var q = Q(); return q.rel[f] = q.rel[f] || { fav: 30, pact: 0, ally: 0 }; };
  St.status = function (f) { var q = Q(), r = St.rel(f); return r.ally >= q.month ? 'ally' : r.pact >= q.month ? 'pact' : 'war'; };
  St.STATUS = { war: '交戰', pact: '停戰', ally: '同盟' };
  function pk(a, b) { return a < b ? a + '|' + b : b + '|' + a; }
  St.aiPacted = function (a, b) { var q = Q(); return (q.aiPact[pk(a, b)] || 0) >= q.month; };
  // 誰可以打誰（conquest.js 的 aiTurn 會問這裡）
  C.atkOk = function (f, def) {
    var q = Q();
    if (def === 'neutral' || f === 'neutral') return true;
    if (def === q.fac) return St.status(f) === 'war';
    return !St.aiPacted(f, def);
  };
  St.gift = function (f) {
    var r = St.rel(f); if (r.fav >= 100) return false;
    if (!pay(200, '送禮')) return false;
    var up = Math.max(3, Math.round(16 * (1 - r.fav / 130))); r.fav = Math.min(100, r.fav + up);
    G.msg('向 ' + C.facName(f) + ' 送上厚禮，好感 +' + up + '（' + r.fav + '）', '#d8c8a0'); save(); return true;
  };
  St.pact = function (f) {
    var q = Q(), r = St.rel(f); if (St.status(f) !== 'war') return false;
    if (r.fav < 50) { G.msg(C.facName(f) + ' 不肯停戰（好感要 50 以上）', '#e0a080'); return false; }
    if (!pay(300, '停戰')) return false;
    r.pact = q.month + 6; r.fav -= 5;
    G.msg('★ 與 ' + C.facName(f) + ' 締結停戰協定（6 個月內互不侵犯）', '#a0d0a0'); save(); return true;
  };
  St.ally = function (f) {
    var q = Q(), r = St.rel(f); if (St.status(f) === 'ally') return false;
    if (r.fav < 75) { G.msg(C.facName(f) + ' 不肯結盟（好感要 75 以上）', '#e0a080'); return false; }
    if (!pay(600, '結盟')) return false;
    r.ally = r.pact = q.month + 12;
    G.msg('★ 與 ' + C.facName(f) + ' 結為同盟（12 個月：互不侵犯、情報共享、守城時鄰近的盟軍派兵助戰）', '#a0e0a0'); save(); return true;
  };
  // 主角自己攻打停戰/同盟的諸侯：撕毀盟約
  function betray(f) {
    var q = Q(), r = St.rel(f); r.pact = r.ally = 0; r.fav = 0;
    Object.keys(C.FACTIONS).forEach(function (g) { if (g !== f && g !== q.fac) St.rel(g).fav = Math.max(0, St.rel(g).fav - 10); });
    G.msg('我軍撕毀與 ' + C.facName(f) + ' 的盟約！各路諸侯對我軍的好感下降', '#ff8060');
  }
  var go0 = C.go;
  C.go = function (id) {
    var q = Q(), o = q.own[id];
    if (o && o !== q.fac && o !== 'neutral' && St.status(o) !== 'war') {
      if (q.warnBreak !== id + ':' + q.month) { q.warnBreak = id + ':' + q.month; G.msg('⚠ ' + C.cityName(id) + ' 屬於' + St.STATUS[St.status(o)] + '中的 ' + C.facName(o) + '：再走一次就會撕毀盟約、攻打過去', '#ffb070'); return; }
      betray(o);
    }
    return go0.apply(this, arguments);
  };
  // 天下大勢的出兵（realm.js 的集結）也要看盟約
  var hook0 = C.siegeHook;
  C.siegeHook = function (f, tgt) {
    var q = Q();
    if (q.own[tgt] === q.fac && f !== 'neutral' && St.status(f) !== 'war') { G.msg(C.facName(f) + ' 礙於盟約，撤回了進攻 ' + C.cityName(tgt) + ' 的大軍', '#a0c8a0'); return true; }
    return hook0 ? hook0.apply(this, arguments) : false;
  };

  // ================= 忠誠 =================
  St.loy = function (n) { var o = O.ensure(real()); o.loy = o.loy || {}; return o.loy[n] != null ? o.loy[n] : (o.loy[n] = 75); };
  St.setLoy = function (n, v) { var o = O.ensure(real()); o.loy = o.loy || {}; o.loy[n] = Math.max(0, Math.min(100, Math.round(v))); };
  var recruit0 = O.recruit;
  O.recruit = function (name, how) {
    var r = recruit0.apply(this, arguments);
    if (r) St.setLoy(name, /投降|被擒/.test(how || '') ? 45 : 70);
    return r;
  };
  St.reward = function (n) {
    if (St.loy(n) >= 100) return false;
    if (!pay(100, '賞賜')) return false;
    St.setLoy(n, St.loy(n) + 12);
    G.msg('賞賜 ' + n + ' 百金，' + n + ' 感激涕零（忠誠 ' + St.loy(n) + '）', '#e0d0a0'); save(); return true;
  };
  function leave(n) {
    var h = real(), o = O.ensure(h), q = Q();
    o.have = o.have.filter(function (x) { return x !== n; }); o.field = o.field.filter(function (x) { return x !== n; });
    if (o.strat === n) o.strat = null; if (o.post) delete o.post[n]; if (o.loy) delete o.loy[n];
    var foes = Object.keys(C.FACTIONS).filter(function (f) { return f !== q.fac && alive(f); }), f = foes[Math.floor(Math.random() * foes.length)];
    if (G.L && G.hero === h) G.L.ents.forEach(function (e) { if (e.general === n) { e.dead = true; e.gone = 1; e.deathT = 0.2; } });
    G.msg('★ ' + n + ' 對主公心懷不滿，' + (f ? '被 ' + C.facName(f) + ' 挖角而去' : '掛印出走') + '！', '#ff7060');
    if (S.Garrison && G.L && G.hero === h) S.Garrison.guards(G.L, true);
  }

  // ================= 羈絆 =================
  var BONDS = [
    { name: '桃園結義', m: ['劉備', '關羽', '張飛'] },
    { name: '五虎上將', m: ['關羽', '張飛', '趙雲', '馬超', '黃忠'] },
    { name: '五子良將', m: ['張遼', '樂進', '于禁', '張郃', '徐晃'] },
    { name: '曹氏宗親', m: ['夏侯惇', '夏侯淵', '曹仁', '曹洪', '許褚'] },
    { name: '河北四庭柱', m: ['顏良', '文醜', '張郃', '高覽'] },
    { name: '西涼鐵騎', m: ['馬超', '馬岱', '龐德', '馬休', '韓遂'] },
    { name: '江東虎臣', m: ['程普', '黃蓋', '韓當', '周泰', '蔣欽', '太史慈'] },
    { name: '江東都督', m: ['周瑜', '魯肅', '呂蒙', '陸遜'] },
    { name: '臥龍鳳雛', m: ['諸葛亮', '龐統', '徐庶'] },
    { name: '曹營謀主', m: ['荀彧', '郭嘉', '賈詡', '程昱'] },
    { name: '河北謀臣', m: ['田豐', '沮授', '審配'] },
    { name: '南中蠻王', m: ['孟獲', '祝融', '孟優', '兀突骨', '朵思'] },
    { name: '黃巾三兄弟', m: ['張角', '張寶', '張梁'] },
    { name: '西涼舊部', m: ['呂布', '華雄', '李傕', '郭汜', '高順', '張遼'] },
    { name: '蜀中老將', m: ['嚴顏', '黃忠', '張任', '吳懿'] },
    { name: '關家父子', m: ['關羽', '關平', '周倉'] },
  ];
  St.BONDS = BONDS;
  St.party = function () { var h = G.hero, o = O.ensure(h); return [h.name].concat(o.field || [], o.strat ? [o.strat] : []); };
  St.bonds = function () {
    var p = St.party();
    return BONDS.map(function (b) { var on = b.m.filter(function (n) { return p.indexOf(n) >= 0; }); return { b: b, on: on }; }).filter(function (x) { return x.on.length >= 2; });
  };
  var bonus0 = O.bonus;
  O.bonus = function () {
    var st = bonus0.apply(this, arguments);
    St.bonds().forEach(function (x) {
      var n = x.on.length; st.dmgPct = (st.dmgPct || 0) + 4 * n; st.defPct = (st.defPct || 0) + 4 * n;
      if (n === x.b.m.length) st.lifePct = (st.lifePct || 0) + 10;
    });
    return st;
  };
  St.bondHtml = function () {
    var h = G.hero, have = [h.name].concat(O.ensure(h).have), act = St.bonds();
    var rows = BONDS.map(function (b) {
      var own = b.m.filter(function (n) { return have.indexOf(n) >= 0; }); if (own.length < 2) return '';
      var a = act.filter(function (x) { return x.b === b; })[0], n = a ? a.on.length : 0;
      return '<div class="bond' + (n ? ' on' : '') + '"><b>' + b.name + '</b><small>' + b.m.map(function (m) { return a && a.on.indexOf(m) >= 0 ? '<u>' + m + '</u>' : have.indexOf(m) >= 0 ? m : '<s>' + m + '</s>'; }).join('・') + '</small><i>' + (n ? '傷害、防禦 +' + 4 * n + '%' + (n === b.m.length ? '・生命 +10%' : '') : '一起上場才生效') + '</i></div>';
    }).join('');
    return '<h4>羈絆 <small>（兩人以上一起上場，含主角與軍師；同組越多人加成越高，全員到齊生命 +10%）</small></h4><div class="bonds">' + (rows || '<p class="hint">目前沒有可以組成的羈絆。招到更多名將就會出現（例如桃園結義、五虎上將、五子良將、江東虎臣）。</p>') + '</div>';
  };

  // ================= 每月 =================
  function monthly() {
    var q = Q(), h = real(), m = q.month;
    // 稅收
    var inc = St.income(); if (inc > 0) { h.gold += inc; G.msg('本月各城稅收 ' + inc + ' 金', '#d8c890'); }
    // 失守的城：建設減半
    Object.keys(q.dev).forEach(function (k) {
      var d = q.dev[k];
      if (q.own[k] !== q.fac && !d.lost) { d.lost = 1; ['farm', 'wall', 'troop'].forEach(function (x) { d[x] = Math.floor(d[x] / 2); }); }
      else if (q.own[k] === q.fac) d.lost = 0;
    });
    // 外交：好感回歸、勢大招忌、協定到期
    var share = C.mine(h).length / Object.keys(C.CITIES).length;
    Object.keys(C.FACTIONS).forEach(function (f) {
      if (f === q.fac || !alive(f)) return;
      var r = St.rel(f), s = St.status(f);
      r.fav += r.fav > 30 ? -2 : r.fav < 30 ? 2 : 0;
      if (share > 0.5 && s !== 'ally') r.fav = Math.max(0, r.fav - 4);
      if (r.pact && r.pact < m) { r.pact = r.ally = 0; G.msg('與 ' + C.facName(f) + ' 的' + (r.wasAlly ? '同盟' : '停戰協定') + '到期了', '#c0b090'); }
      r.wasAlly = s === 'ally';
    });
    // 諸侯之間結盟、背盟
    var facs = Object.keys(C.FACTIONS).filter(function (f) { return f !== q.fac && alive(f); });
    Object.keys(q.aiPact).forEach(function (k) { if (q.aiPact[k] < m) delete q.aiPact[k]; });
    var pacts = Object.keys(q.aiPact);
    if (pacts.length && Math.random() < 0.1) {
      var k = pacts[Math.floor(Math.random() * pacts.length)], ab = k.split('|'); delete q.aiPact[k];
      G.msg(C.facName(ab[0]) + ' 背棄盟約，偷襲 ' + C.facName(ab[1]) + '！', '#e0a070');
    } else if (facs.length >= 2 && Math.random() < 0.25) {
      var a = facs[Math.floor(Math.random() * facs.length)], b = facs.filter(function (x) { return x !== a; })[Math.floor(Math.random() * (facs.length - 1))];
      if (b && !St.aiPacted(a, b)) { q.aiPact[pk(a, b)] = m + 6; G.msg(C.facName(a) + ' 與 ' + C.facName(b) + ' 結盟，互不侵犯', '#c0b090'); }
    }
    // 忠誠
    var o = O.ensure(h), post = o.post || {}, bondN = {};
    var p = [h.name].concat(o.field || [], o.strat ? [o.strat] : []);
    BONDS.forEach(function (b) { var on = b.m.filter(function (n) { return p.indexOf(n) >= 0; }); if (on.length >= 2) on.forEach(function (n) { bondN[n] = 1; }); });
    o.have.slice().forEach(function (n) {
      var busy = (o.field || []).indexOf(n) >= 0 || o.strat === n || post[n];
      var v = St.loy(n) + (busy ? 2 : -2) + (bondN[n] ? 1 : 0);
      St.setLoy(n, v); v = St.loy(n);
      if (v < 35 && Math.random() < (35 - v) / 60) leave(n);
      else if (v < 40 && v + 2 >= 40) G.msg(n + ' 似乎心生不滿（忠誠 ' + v + '）：讓他上場、駐守或賞賜可以挽回', '#e0a080');
    });
  }
  St._monthly = monthly;
  var ai0 = C.aiTurn;
  C.aiTurn = function (h) { var r = ai0.apply(this, arguments); try { monthly(); } catch (err) { console.error(err); } return r; };

  // ================= 天下地圖：城池面板 =================
  function btn(a, label, sub, dis) { return '<button ' + a + (dis ? ' disabled' : '') + '><b>' + label + '</b><small>' + sub + '</small></button>'; }
  St.panelHtml = function (k) {
    var q = Q(), h = real(), o = q.own[k], c = C.CITIES[k], s = '<h4>' + c.name + '<button class="x" data-px="1">✕</button></h4>';
    if (o === q.fac) {
      var d = St.dev(k);
      s += '<p>我軍城池・本月稅收 ' + (20 + d.farm * 40) + ' 金' + (St.militia(k) ? '・守城兵 ' + St.militia(k) + ' 人' : '') + '</p>' + btn('data-go="' + k + '"', '前往此城', G.L && G.L.city === k ? '已經在這裡' : '直接移動過去', G.L && G.L.city === k);
      Object.keys(DEV).forEach(function (key) {
        var lv = d[key], max = lv >= St.MAX;
        s += btn('data-dev="' + key + '"', DEV[key].name + ' ' + lv + ' / ' + St.MAX, max ? '已經到頂' : DEV[key].desc + '・' + St.cost(k, key) + ' 金', max || h.gold < St.cost(k, key));
      });
      return s;
    }
    var kn = St.known(k);
    s += '<p>' + C.facName(o) + (kn ? '・守將 ' + C.general(o, k) + '・' + St.troops(k) + '・等級 ' + C.lvl(h, k) : '・情報不明') + '</p>';
    if (!kn) s += btn('data-scout="' + k + '"', '派細作打探', '查出守將與兵力（4 個月）・' + St.scoutCost(k) + ' 金', h.gold < St.scoutCost(k));
    else if ((q.intel[k] || 0) >= q.month) s += '<p class="hint">細作情報到第 ' + q.intel[k] + ' 月</p>';
    if (o !== 'neutral') {
      var r = St.rel(o), t = St.status(o);
      s += '<p class="dp">對 ' + C.facName(o) + '：<b>' + St.STATUS[t] + '</b>' + (t !== 'war' ? '（到第 ' + r.pact + ' 月）' : '') + '・好感 ' + r.fav + '</p>';
      s += btn('data-gift="' + o + '"', '送禮', '好感上升・200 金', h.gold < 200 || r.fav >= 100);
      if (t === 'war') s += btn('data-pact="' + o + '"', '停戰', '6 個月互不侵犯（好感 50 以上）・300 金', r.fav < 50 || h.gold < 300);
      if (t !== 'ally') s += btn('data-ally="' + o + '"', '結盟', '12 個月互不侵犯、情報共享、守城援兵（好感 75 以上）・600 金', r.fav < 75 || h.gold < 600);
      if (t !== 'war') s += '<p class="hint">攻打盟友的城池會撕毀盟約，各路諸侯對我軍的好感也會下降。</p>';
    }
    if (C.canEnter(h, k)) s += '<p class="hint">從相鄰的我軍城門走出去就能攻打這座城。</p>';
    return s;
  };
  function openPanel(map, k) {
    var el = map.querySelector('#citypanel');
    if (!el) { el = document.createElement('div'); el.id = 'citypanel'; map.appendChild(el); }
    el.innerHTML = St.panelHtml(k); el.dataset.city = k;
  }
  var tog0 = C.toggleMap;
  C.toggleMap = function () {
    var r = tog0.apply(this, arguments), map = document.getElementById('conqmap');
    if (map && !map._st) {
      map._st = 1;
      map.addEventListener('click', function (ev) {
        var pn = ev.target.closest('#citypanel');
        if (pn) {
          ev.stopPropagation();
          var b = ev.target.closest('button'); if (!b || b.disabled) return;
          var ds = b.dataset, k = pn.dataset.city;
          if (ds.px) { pn.remove(); return; }
          if (ds.go) { map.remove(); C.go(ds.go); return; }
          if (ds.dev) St.build(k, ds.dev);
          if (ds.scout) St.scout(ds.scout);
          if (ds.gift) St.gift(ds.gift);
          if (ds.pact) St.pact(ds.pact);
          if (ds.ally) St.ally(ds.ally);
          C.toggleMap(true); var m2 = document.getElementById('conqmap'); if (m2) openPanel(m2, k);
          return;
        }
        var g = ev.target.closest('[data-city]'); if (!g) return;
        ev.stopPropagation(); openPanel(map, g.dataset.city);
      }, true);
    }
    return r;
  };
  // 地圖上的外交一覽
  var html0 = C.mapHtml;
  C.mapHtml = function () {
    var s = html0.apply(this, arguments), q = Q();
    var li = Object.keys(C.FACTIONS).filter(function (f) { return f !== q.fac && alive(f); }).map(function (f) {
      var t = St.status(f), r = St.rel(f);
      return '<span class="dpf ' + t + '"><i style="background:' + C.facOf(f).color + '"></i>' + C.facName(f) + '・' + St.STATUS[t] + '・好感 ' + r.fav + '</span>';
    }).join('');
    var inc = St.income();
    return s.replace('<p class="hint">', '<div class="dplist"><b>外交</b>' + li + '</div><p class="sthint">每月稅收 ' + inc + ' 金。點城池打開面板：我軍的城可以前往與內政（屯田、築城、練兵），敵城可以派細作與外交。看不到情報的城標著「？」。</p><p class="hint">');
  };
})(window.Sango);
