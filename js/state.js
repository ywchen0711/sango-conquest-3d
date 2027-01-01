/*
 * 武將：忠誠與羈絆（內政、外交、情報、守城戰都拿掉了，遊戲只專心在「主角帶隊去攻城」）
 *   - 忠誠：武將有忠誠度，上場、駐守會慢慢提高，閒置會下降，太低會被挖角出走；可以賞賜金子
 *   - 羈絆：特定武將一起上場（含主角與軍師）有攻防加成
 *   - 其他諸侯進攻我軍城池：不再跳畫面守城，由電腦依雙方戰力直接算出勝敗，只發一則戰報
 *   - 每月各城自動繳稅（每城 20 金）
 */
(function (S) {
  'use strict';
  var G = S.G, C = S.Conq, O = S.Off;
  if (!C || !O) return;
  var St = S.State = {};

  function real() { return G.hero; }
  function Q() { return C.ensure(real()); }
  function pay(n, what) {
    var h = real(); if ((h.gold || 0) < n) { G.msg('軍資不足：' + what + '需要 ' + n + ' 金', '#e0a080'); return false; }
    h.gold -= n; return true;
  }
  function save() { G.save && G.save(); }
  function alive(f) { var q = Q(); return Object.keys(q.own).some(function (k) { return q.own[k] === f; }); }
  function size(f) { var q = Q(); return Object.keys(q.own).filter(function (k) { return q.own[k] === f; }).length; }

  // 舊系統留下的介面：一律回中性值（其他檔案還會問）
  St.dev = function () { return { farm: 0, wall: 0, troop: 0 }; };
  St.militia = function () { return 0; };
  St.known = function () { return true; };
  St.status = function () { return 'war'; };
  St.income = function () { return C.mine(real()).length * 20; };
  C.atkOk = function () { return true; };
  St.troops = function (k) {
    var h = real(), lv = C.lvl(h, k), dep = S.Garrison && S.Garrison.deputyCount ? S.Garrison.deputyCount(h, k) : 1;
    return '兵力約 ' + (lv * 120 + 800 + dep * 300) + '・副將 ' + dep + ' 人';
  };
  C.cityTip = function (k) {
    var q = Q(), c = C.CITIES[k], o = q.own[k], h = real();
    if (o === q.fac) { var p = S.Garrison ? S.Garrison.posted(k) : []; return c.name + '：我軍・守城戰力 ' + St.defPow(k) + (p.length ? '・駐守 ' + p.join('、') : '') + '（點擊前往）'; }
    return c.name + '：' + C.facName(o) + '・守將 ' + C.general(o, k) + '・' + St.troops(k) + '・等級 ' + C.lvl(h, k);
  };

  // ================= 敵軍來攻：電腦依戰力模擬 =================
  // 守方：城池底子 + 駐守武將（統率、武力）+ 我軍國力；主城、主角所在的城、最後一座城不會丟
  St.defPow = function (k) {
    var q = Q(), h = real(), p = 60 + C.mine(h).length * 2 + Math.round((h.lvl || 1) / 2);
    if (k === C.FACTIONS[q.fac].cap) p += 30;
    (S.Garrison ? S.Garrison.posted(k) : []).forEach(function (n) { p += St.genPow(n); });
    return p;
  };
  // 一名駐守武將的守城戰力：武力、統率為底，再乘上他的職業、裝備、技能（攻擊×生命），以及他的等級
  St.genPow = function (n) {
    var d = O.data(n), base = ((d.t || 60) + (d.w || 60)) / 5, P = O.profile ? O.profile(n) : null, lvH = (real().lvl || 1);
    var m = P ? Math.sqrt(P.hpMul * P.dmgMul) : 1, lf = P ? 0.6 + 0.4 * Math.min(1.5, P.lv / lvH) : 1;
    return Math.round(base * m * lf);
  };
  St.atkPow = function (f, k) { return 25 + size(f) * 3 + Math.round(C.lvl(real(), k) / 3); };
  St.simDefense = function (f, tgt, roll) {
    var q = Q(), h = real(), D = St.defPow(tgt), A = St.atkPow(f, tgt);
    var hold = D / (D + A); hold = Math.max(0.15, Math.min(0.92, hold));
    var safe = tgt === C.FACTIONS[q.fac].cap || (G.L && G.L.city === tgt) || C.mine(h).length < 2;
    var won = safe || (roll != null ? roll : Math.random()) < hold;
    var tag = '（守 ' + D + ' 對 攻 ' + A + '）', defs = S.Garrison ? S.Garrison.posted(tgt) : [];
    if (won) G.msg('〔戰報〕' + C.facName(f) + ' 進攻 ' + C.cityName(tgt) + '，被' + (C.defBy ? C.defBy(tgt) : '我軍') + '擊退' + tag, '#a0c8a0');
    else {
      q.own[tgt] = f;
      G.msg('〔戰報〕' + C.facName(f) + ' 攻下了我軍的 ' + C.cityName(tgt) + tag + '：派武將駐守可以提高守城戰力', '#ff7060');
      C.hud && C.hud();
    }
    q.simLog = (q.simLog || []).concat([{ m: q.month, f: f, city: tgt, D: D, A: A, won: won, defs: defs }]).slice(-12);
    save();
    return won;
  };
  C.siegeHook = function (f, tgt) {
    var q = Q(); if (q.own[tgt] !== q.fac) return false;
    St.simDefense(f, tgt); return true;
  };
  if (S.Siege) S.Siege._force = function (f, tgt) { return St.simDefense(f, tgt); };

  // ================= 忠誠 =================
  St.loy = function (n) { var o = O.ensure(real()); o.loy = o.loy || {}; return o.loy[n] != null ? o.loy[n] : (o.loy[n] = 75); };
  St.setLoy = function (n, v) { var o = O.ensure(real()); o.loy = o.loy || {}; o.loy[n] = Math.max(0, Math.min(100, Math.round(v))); };
  var recruit0 = O.recruit;
  O.recruit = function (name, how) {
    var r = recruit0.apply(this, arguments);
    if (r) St.setLoy(name, /投降|被擒/.test(how || '') ? 45 : 70);
    return r;
  };
  // 賞賜：價錢跟著主角等級漲（10 級 250、30 級 1450、60 級 5500、90 級 12250 金）
  St.giftCost = function () { var l = real().lvl || 1; return Math.round(100 + l * l * 1.5); };
  St.reward = function (n) {
    if (St.loy(n) >= 100) return false;
    var c = St.giftCost(); if (!pay(c, '賞賜')) return false;
    St.setLoy(n, St.loy(n) + 12);
    G.msg('賞賜 ' + n + ' ' + c + ' 金，' + n + ' 感激涕零（忠誠 ' + St.loy(n) + '）', '#e0d0a0'); save(); return true;
  };
  // 全體賞賜：忠誠沒滿的每人一份；錢不夠就從忠誠最低的開始賞，能賞幾個算幾個
  St.rewardAll = function () {
    var o = O.ensure(real()), c = St.giftCost(), list = o.have.filter(function (n) { return St.loy(n) < 100; }).sort(function (a, b) { return St.loy(a) - St.loy(b); });
    if (!list.length) { G.msg('大家的忠誠都滿了', '#c0b090'); return 0; }
    var h = real(), n = Math.min(list.length, Math.floor(h.gold / c));
    if (!n) { G.msg('金幣不夠：全體賞賜每人要 ' + c + ' 金', '#ff8080'); return 0; }
    h.gold -= n * c; list.slice(0, n).forEach(function (m) { St.setLoy(m, St.loy(m) + 12); });
    G.msg('全體賞賜：' + n + ' 名武將各得 ' + c + ' 金（共 ' + n * c + ' 金），忠誠 +12' + (n < list.length ? '；錢不夠，還有 ' + (list.length - n) + ' 人沒賞到' : ''), '#e0d0a0');
    G.refresh && G.refresh(); save(); return n;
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
    var q = Q(), h = real();
    var inc = St.income(); if (inc > 0) h.gold += inc;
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

  // ================= 天下地圖：城池面板（只剩前往與情報） =================
  function btn(a, label, sub, dis) { return '<button ' + a + (dis ? ' disabled' : '') + '><b>' + label + '</b><small>' + sub + '</small></button>'; }
  St.panelHtml = function (k) {
    var q = Q(), h = real(), o = q.own[k], c = C.CITIES[k], s = '<h4>' + c.name + '<button class="x" data-px="1">✕</button></h4>';
    if (o === q.fac) {
      var p = S.Garrison ? S.Garrison.posted(k) : [];
      s += '<p>我軍城池・守城戰力 ' + St.defPow(k) + (p.length ? '・駐守 ' + p.map(function (n) { return n + '（+' + St.genPow(n) + '）'; }).join('、') : '・沒有武將駐守') + '</p>';
      s += btn('data-go="' + k + '"', '傳送到此城', G.L && G.L.city === k ? '已經在這裡' : '我軍城池之間可以直接傳送', G.L && G.L.city === k);
      s += '<p class="hint">其他諸侯來攻時，電腦會比較雙方戰力決定勝敗。在武將面板把武將「駐守此城」可以提高守城戰力。</p>';
      return s;
    }
    s += '<p>' + C.facName(o) + '・守將 ' + C.general(o, k) + '・' + St.troops(k) + '・等級 ' + C.lvl(h, k) + '</p>';
    if (C.canEnter(h, k)) s += '<p class="hint">從相鄰的我軍城門走出去，就能帶隊攻打這座城。</p>';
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
          if (b.dataset.px) { pn.remove(); return; }
          if (b.dataset.go) { map.remove(); C.go(b.dataset.go); }
          return;
        }
        var g = ev.target.closest('[data-city]'); if (!g) return;
        ev.stopPropagation(); openPanel(map, g.dataset.city);
      }, true);
    }
    return r;
  };
  var html0 = C.mapHtml;
  C.mapHtml = function () {
    var s = html0.apply(this, arguments), q = Q(), lg = (q.simLog || []).slice(-3).reverse().map(function (e) {
      return '<span class="dpf ' + (e.won ? 'pact' : 'war') + '">第 ' + e.m + ' 月・' + C.facName(e.f) + '攻' + C.cityName(e.city) + '・' + (e.won ? '守住' : '失守') + (e.defs && e.defs.length ? '（' + e.defs.join('、') + ' 一同守城）' : '') + '</span>';
    }).join('');
    return s.replace('<p class="hint">', (lg ? '<div class="dplist"><b>戰報</b>' + lg + '</div>' : '') + '<p class="sthint">每月稅收 ' + St.income() + ' 金。點我軍的城可以前往；從相鄰的我軍城門走出去就能攻打敵城。</p><p class="hint">');
  };
})(window.Sango);
