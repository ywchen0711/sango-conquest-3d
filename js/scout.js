/* 斥候報告（J）：這張地圖上所有武將（敵、我、在野、上古）的等級、能力、戰力一覽
 *   斥候不受戰爭迷霧限制；每秒自動更新；可以依等級、能力、威脅排序、分類篩選 */
(function (S) {
  'use strict';
  var G = S.G, O = S.Off;
  var SC = S.Scout = { sort: 'lv', desc: true, tab: 'all' };

  function nameOf(e) {
    if (e.ancient) return e.ancientName || e.name;
    var n = e.general || e.tag || e.deputy || '';
    if (!n && e.name) n = String(e.name).split('・').pop().replace(/（.*$/, '');
    return n;
  }
  function isGen(e) {
    if (!e || e.dead) return false;
    if (e.general && e.kind === 'minion') return true;
    if (e.kind !== 'mon') return false;
    if (e.ancient) return true;
    if (e.fort || e.siegeObj || e.siege || e.tower) return false;            // 城門、箭樓、投石車、帥旗……不是武將
    var n = nameOf(e); return !!(n && isRosterName(n));
  }
  var rset = null;
  function isRosterName(n) { if (!rset && S.Roster && S.Roster.all) { rset = {}; S.Roster.all.forEach(function (x) { rset[x] = 1; }); } return !!(rset && rset[n]); }
  function roleOf(e) {
    if (e.general && e.side === 0) return { k: 'ally', t: e.post ? '我軍・駐守' : '我軍' };
    if (e.ancient) return { k: 'anc', t: '上古・' + (e.ancient >= 6 ? '最強' : e.ancient + ' 階') };
    if (e.wild || e.wanderer) return { k: 'wild', t: e.campOf || e.lair ? '在野・山寨' : '在野' };
    var C = S.Conq, f = e.depOwner || (G.L && G.L.city && G.hero.conq ? G.hero.conq.own[G.L.city] : null);
    var fn = f && C && C.facName ? C.facName(f) : '敵軍';
    if (e.cityBoss) return { k: 'foe', t: fn + '・太守' };
    if (e.siegeGen) return { k: 'foe', t: fn + '・守將' };
    if (e.deputy) return { k: 'foe', t: fn + '・遊擊' };
    return { k: 'foe', t: fn + '・將領' };
  }
  // ---- 實戰量測：你真正的單體輸出、敵人的攻擊真正打進你生命的比例（格擋、閃避、抗性、各種減傷都算進去） ----
  var MT = SC.meter = { raw: {}, lost: {}, n: {}, secs: [], cur: null, lastT: 0 };
  function gt() { return G.time || 0; }
  function decayIn() { var t = gt(), f = Math.exp(-Math.max(0, t - MT.lastT) / 600); MT.lastT = t; for (var k in MT.raw) { MT.raw[k] *= f; MT.lost[k] *= f; MT.n[k] *= f; } }
  function install() {
    if (SC._hitOn) return; SC._hitOn = 1;
    var h0 = S.hit;
    S.hit = function (src, t, pk, o) {
      var me = G.me, hb = t ? t.hp : 0, v = h0.apply(this, arguments);
      try {
        if (t && me && t === me && src && src.kind === 'mon' && pk) {
          var raw = 0, top = 'phys', tv = 0;
          for (var k in pk) { if (k === 'poison') continue; var x = +pk[k] || 0; raw += x; if (x > tv) { tv = x; top = k; } }
          if (raw > 0) { decayIn(); var lost = Math.max(0, hb - t.hp); MT.raw[top] = (MT.raw[top] || 0) + raw; MT.lost[top] = (MT.lost[top] || 0) + lost; MT.n[top] = (MT.n[top] || 0) + 1; }
        } else if (me && src === me && t && t.kind === 'mon' && t.side !== 0 && !t.fort) {
          var d = Math.max(0, hb - Math.max(-1e12, t.hp)) || Math.max(0, +v || 0), now = Math.floor(gt());
          if (!MT.cur || MT.cur.t !== now) { if (MT.cur) { MT.secs.push(MT.cur); if (MT.secs.length > 240) MT.secs.shift(); } MT.cur = { t: now, tg: [], d: [] }; }
          var ix = MT.cur.tg.indexOf(t); if (ix < 0) { MT.cur.tg.push(t); MT.cur.d.push(d); } else MT.cur.d[ix] += d;
        }
      } catch (err) { console.error(err); }
      return v;
    };
  }
  var up0 = G.update;
  G.update = function () { if (!SC._hitOn) install(); return up0.apply(this, arguments); };   // 等所有模組都包好 S.hit 之後再包在最外層
  // 你的單體輸出：最近 3 分鐘有打架的每一秒，取打同一個目標最多的傷害，平均
  SC.heroDps = function () {
    var t = gt(), list = MT.secs.concat(MT.cur && MT.cur.t < Math.floor(t) ? [MT.cur] : []).filter(function (b) { return t - b.t < 180; });
    if (list.length >= 3) { var sum = 0; list.forEach(function (b) { sum += Math.max.apply(null, b.d); }); return { dps: sum / list.length, real: list.length }; }
    // 還沒有實戰資料：用配裝顧問的技能輸出估算
    var c = SC._adv; if (!c || t - c.t > 5 || c.lv !== G.hero.lvl) {
      var st0 = G.st, v = 0; try { var ev = S.Advisor && S.Advisor.evaluate ? S.Advisor.evaluate(G.hero) : null; v = ev ? ev.off.single : 0; } catch (err) { v = 0; } finally { G.st = st0; }
      c = SC._adv = { t: t, lv: G.hero.lvl, v: v };
    }
    var st = G.st || {}, basic = ((st.wmin || 0) + (st.wmax || 0)) / 2 * (st.aps || 1);
    return { dps: Math.max(c.v || 0, basic), real: 0 };
  };
  // 敵人的攻擊真正打進你生命的比例（依元素）；資料不夠就用防禦／抗性／格擋／閃避算
  SC.taken = function (elem, lvl) {
    var st = G.st || {}, k = elem || 'phys';
    if ((MT.n[k] || 0) >= 5 && MT.raw[k] > 0) return { f: MT.lost[k] / MT.raw[k], real: Math.round(MT.n[k]) };
    var f = k === 'phys' ? 1 - Math.min(0.75, (st.def || 0) / ((st.def || 0) + 40 + (lvl || 1) * 12)) : 1 - Math.min(75, st['res' + k[0].toUpperCase() + k.slice(1)] || 0) / 100;
    return { f: f * (1 - Math.min(75, st.dodge || 0) / 100) * (1 - Math.min(75, st.block || 0) / 100), real: 0 };
  };
  // 你撐多久：生命 + 藥水（每瓶回 40% 生命，最快 1.2 秒喝一瓶，喝完就沒了）；一下就超過你生命上限的攻擊，藥水也救不了
  SC.POT_CD = 1.2; SC.POT_HEAL = 0.4;
  SC.surviveT = function (hit, rate) {
    var me = G.me, hp = me.maxHp || 1, n = (G.hero.pots && G.hero.pots.hp) || 0, dps = Math.max(1e-6, hit / rate);
    if (hit >= hp) return rate;                             // 一下就倒
    var T = hp / dps;
    for (var i = 0; i < 60; i++) { var k = Math.min(n, Math.floor(T / SC.POT_CD) + 1), T2 = hp * (1 + SC.POT_HEAL * k) / dps; if (Math.abs(T2 - T) < 0.01) break; T = T2; }
    return Math.max(rate, T);
  };
  // 主角跟他打：他幾秒打倒你 vs 你幾秒打倒他
  function threat(e) {
    var h = G.hero, me = G.me; if (!h || !me) return {};
    var tk = SC.taken(e.elem, e.lvl || h.lvl), hit = (e.dmg || 1) * tk.f;
    var rate = Math.max(0.4, e.atkRate || 1.2), hisT = SC.surviveT(hit, rate), hits = hisT / rate;
    var D = SC.heroDps(), eRed = 1 - Math.min(0.75, (e.def || 0) / ((e.def || 0) + 40 + h.lvl * 12)), avgRed = 0.6;   // 實戰資料已經扣過對手的平均防禦
    var secs = (e.hp || e.maxHp || 1) / Math.max(1, D.dps * (D.real ? eRed / avgRed : eRed));
    return { hits: hits, hisT: hisT, secs: secs, real: D.real, realIn: tk.real };
  }
  SC.list = function () {
    var L = G.L; if (!L) return [];
    var me = G.me, out = [];
    L.ents.forEach(function (e) {
      if (!isGen(e)) return;
      var n = nameOf(e), known = !e.ancient && isRosterName(n), d = known && O.data ? O.data(n) || {} : {}, P = n && !e.ancient && O.profile ? O.profile(n) : null;
      var cls = P && P.cls && S.CLASSES[P.cls] ? S.CLASSES[P.cls].name : (e.ancient ? '神獸／古將' : '');
      var r = roleOf(e), th = threat(e), g = e.gst || {};
      out.push({ e: e, n: n, role: r, lv: e.offLv || e.wildLv || e.lvl || 1, w: d.w, z: d.z, t: d.t, v: known && O.vit ? O.vit(n) : null, cls: cls,
        hp: e.hp, maxHp: e.maxHp, dmg: e.dmg, def: e.def || 0, crit: g.crit || 0, block: g.block || 0, dodge: g.dodge || 0,
        dist: me ? Math.hypot(e.x - me.x, e.y - me.y) : 0, hits: th.hits, secs: th.secs, hisT: th.hisT, awake: e.awake !== false });
    });
    return out;
  };
  var SORTS = { lv: ['等級', function (r) { return r.lv; }], w: ['武力', function (r) { return r.w || 0; }], z: ['智力', function (r) { return r.z || 0; }],
    t: ['統率', function (r) { return r.t || 0; }], v: ['體力', function (r) { return r.v || 0; }],
    pow: ['戰力', function (r) { return Math.sqrt((r.maxHp || 0) * (r.dmg || 0)); }], threat: ['威脅', function (r) { return -(r.hisT || 0) / Math.max(0.1, r.secs || 1); }],
    dist: ['距離', function (r) { return -r.dist; }] };
  var TABS = { all: '全部', foe: '敵軍', wild: '在野', anc: '上古', ally: '我軍' };
  function fmt(x) { x = Math.round(x || 0); return x >= 1e6 ? (x / 1e6).toFixed(1) + 'M' : x >= 1e4 ? (x / 1e3).toFixed(0) + 'k' : String(x); }
  function col(v) { return v == null ? '' : v >= 90 ? 'sc-hi' : v >= 75 ? 'sc-md' : v < 50 ? 'sc-lo' : ''; }
  function danger(r) {
    if (r.role.k === 'ally') return '';
    var q = (r.hisT || 0) / Math.max(0.1, r.secs || 1);     // 他打倒你的時間 ÷ 你打倒他的時間
    return q < 0.5 ? '<b class="sc-d3">極危險</b>' : q < 1 ? '<b class="sc-d2">危險</b>' : q < 2.5 ? '<span class="sc-d1">勢均力敵</span>' : '<span class="sc-d0">可以打</span>';
  }
  function basis() { var D = SC.heroDps(), n = 0; for (var k in MT.n) n += MT.n[k]; return '<small>（你的輸出 ' + fmt(D.dps) + '/秒，生命藥水 ' + ((G.hero.pots && G.hero.pots.hp) || 0) + ' 瓶算進去，' + (D.real ? '依實戰 ' + D.real + ' 秒' : '還沒有實戰資料、用技能估算') + '；挨打資料 ' + Math.round(n) + ' 下）</small>'; }
  function vsTxt(r) { return '他約 ' + secT(r.hisT) + '（' + (r.hits > 99 ? '99+' : Math.ceil(r.hits)) + ' 下，含藥水）打倒你、你約 ' + secT(r.secs) + ' 打倒他'; }
  function secT(x) { return x > 999 ? '999+ 秒' : x >= 10 ? Math.round(x) + ' 秒' : (Math.round(x * 10) / 10) + ' 秒'; }
  SC.html = function () {
    var all = SC.list(), cnt = {}; all.forEach(function (r) { cnt[r.role.k] = (cnt[r.role.k] || 0) + 1; });
    var rows = all.filter(function (r) { return SC.tab === 'all' || r.role.k === SC.tab; });
    var f = (SORTS[SC.sort] || SORTS.lv)[1]; rows.sort(function (a, b) { return (f(b) - f(a)) * (SC.desc ? 1 : -1); });
    var L = G.L, h = G.hero;
    var s = '<div class="scbox"><h3>斥候報告 <small>' + ((L && L.areaName) || '') + '　共 ' + all.length + ' 名武將　（主角 ' + h.lvl + ' 級；斥候不受戰爭迷霧限制）</small><button class="x" data-scx>✕</button></h3>';
    s += '<div class="sctabs">' + Object.keys(TABS).map(function (k) { return '<button data-sctab="' + k + '" class="' + (SC.tab === k ? 'on' : '') + '">' + TABS[k] + ' ' + (k === 'all' ? all.length : cnt[k] || 0) + '</button>'; }).join('') +
      '<span class="sp"></span>排序 ' + Object.keys(SORTS).map(function (k) { return '<button data-scsort="' + k + '" class="' + (SC.sort === k ? 'on' : '') + '">' + SORTS[k][0] + (SC.sort === k ? (SC.desc ? '▼' : '▲') : '') + '</button>'; }).join('') + '</div>';
    if (!rows.length) s += '<p class="scnone">斥候沒有發現' + (SC.tab === 'all' ? '' : TABS[SC.tab]) + '武將。</p>';
    else {
      s += '<table class="sctab"><thead><tr><th>武將</th><th>身分</th><th>職業</th><th>等級</th><th>武</th><th>智</th><th>體</th><th>統</th><th>生命</th><th>傷害</th><th>防禦</th><th>致命／格擋／閃避</th><th>強在哪</th><th>對你</th><th>距離</th></tr></thead><tbody>';
      rows.forEach(function (r) {
        var gap = r.lv - h.lvl, lvc = gap >= 10 ? 'sc-d3' : gap >= 4 ? 'sc-d2' : gap <= -8 ? 'sc-lo' : '';
        s += '<tr data-scn="' + esc(r.n) + '" title="點一下看裝備、技能樹與強在哪" class="sc-' + r.role.k + (r.awake ? '' : ' sc-sleep') + '"><td><b>' + r.n + '</b>' + gearBadge(r) + '</td><td>' + r.role.t + '</td><td>' + r.cls + '</td>' +
          '<td class="' + lvc + '">' + r.lv + (gap ? '<small>（' + (gap > 0 ? '+' : '') + gap + '）</small>' : '') + '</td>' +
          ['w', 'z', 'v', 't'].map(function (k) { return '<td class="' + col(r[k]) + '">' + (r[k] == null ? '—' : r[k]) + '</td>'; }).join('') +
          '<td>' + fmt(r.hp) + '/' + fmt(r.maxHp) + '</td><td>' + fmt(r.dmg) + '</td><td>' + fmt(r.def) + '</td>' +
          '<td>' + Math.round(r.crit) + '%／' + Math.round(r.block) + '%／' + Math.round(r.dodge) + '%</td>' +
          '<td class="sc-why">' + mainCause(r) + '</td>' +
          '<td>' + (r.role.k === 'ally' ? '—' : danger(r) + '<small> ' + vsTxt(r) + '</small>') + '</td>' +
          '<td>' + Math.round(r.dist) + '</td></tr>';
      });
      s += '</tbody></table>';
    }
    s += '<p class="scfoot">能力：90 以上金色、75 以上淡金、50 以下灰色。等級差 +4 以上橙色、+10 以上紅色。點一列可以看他的裝備、技能樹分布，以及強在哪。「對你」比的是「他幾秒打倒你」對「你幾秒打倒他」：你的輸出用最近 3 分鐘實戰的單體傷害（沒有實戰資料時用配裝顧問的技能輸出估算），他打進你生命的比例也用實戰量到的（格擋、閃避、抗性、各種減傷都算），不算藥水。' + basis() + '按 J 或 Esc 關閉。</p></div>';
    return s;
  };
  function esc(x) { return String(x == null ? '' : x).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var GSX = function (n, lv) { return S.GenStat && S.GenStat.explain && isRosterName(n) ? S.GenStat.explain(n, lv) : null; };
  var PARTS = [['attr', '屬性'], ['tal', '天賦'], ['gear', '裝備'], ['skill', '技能'], ['para', '巔峰']];
  function gearBadge(r) {
    if (r.role.k === 'ally' || r.e.ancient || !isRosterName(r.n)) return '';
    var P = O.profile(r.n), t = P && P.gearTag;
    return t === 'unique' ? ' <span class="sc-gu" title="全身暗金">全身暗金</span>' : t === 'full' ? ' <span class="sc-gf" title="全身黃裝以上">全身好裝</span>' : t === 'weapon' ? ' <span class="sc-gw" title="' + (P.eq.weapon.q === 'unique' ? '暗金武器' : '黃裝武器') + '">' + (P.eq.weapon.q === 'unique' ? '神兵' : '好武器') + '</span>' : '';
  }
  function mainCause(r) {
    if (r.e.ancient) return '<small>上古固定強度</small>';
    var x = null; try { x = GSX(r.n, r.lv); } catch (err) { console.error(err); } if (!x) return '';
    var best = null;
    PARTS.forEach(function (p) { ['d', 'h'].forEach(function (k) { var v = x[p[0]][k]; if (v > 1.05 && (!best || v > best.v)) best = { p: p[1], k: k, v: v }; }); });
    var tot = x.total.d * x.total.h;
    return (best ? best.p + (best.k === 'd' ? ' 傷' : ' 命') + '×' + best.v.toFixed(1) : '<small>沒有特別</small>') + ' <small>（總 ×' + Math.sqrt(tot).toFixed(1) + '）</small>';
  }
  function mul(v) { var c = v >= 1.5 ? 'sc-d3' : v >= 1.1 ? 'sc-d2' : v <= 0.9 ? 'sc-lo' : ''; return '<td class="' + c + '">×' + v.toFixed(2) + '</td>'; }
  function pct(v) { var p = Math.round((v - 1) * 100); return p ? (p > 0 ? '+' : '') + p + '%' : ''; }
  SC.inspectHtml = function (r) {
    var e = r.e, h = G.hero, st = G.st || {};
    var s = '<div class="scbox scin"><h3>' + esc(r.n) + ' <small>' + r.role.t + '・' + (r.cls || '') + '・' + r.lv + ' 級' + (r.lv !== h.lvl ? '（你 ' + h.lvl + ' 級）' : '') + '</small><button class="x" data-scix>✕</button></h3>';
    if (S.Persona) { var here = {}; (G.L ? G.L.ents : []).forEach(function (o) { if (!o.dead && (o.side === 0) === (e.side === 0) && S.Persona.gname(o)) here[S.Persona.gname(o)] = 1; }); s += S.Persona.infoHtml(r.n, here) + (e._bond ? '<p class="pact">目前發動的羈絆：' + e._bond.names.join('、') + '（傷害 +' + e._bond.dmg + '%、受傷 −' + e._bond.red + '%）</p>' : ''); }
    // 戰場數值 vs 你
    var g = e.gst || {}, res = e.res || {};
    s += '<table class="sctab scvs"><thead><tr><th></th><th>生命</th><th>每下傷害</th><th>防禦</th><th>致命一擊</th><th>格擋</th><th>閃避</th><th>抗性 火／冰／電／毒</th></tr></thead><tbody>' +
      '<tr><td><b>' + esc(r.n) + '</b></td><td>' + fmt(e.maxHp) + '</td><td>' + fmt(e.dmg) + '</td><td>' + fmt(e.def) + '</td><td>' + Math.round(g.crit || 0) + '%</td><td>' + Math.round(g.block || 0) + '%</td><td>' + Math.round(g.dodge || 0) + '%</td><td>' + [res.fire, res.cold, res.light, res.poison].map(function (v) { return Math.round(v || 0); }).join('／') + '</td></tr>' +
      '<tr class="sc-ally"><td><b>你</b></td><td>' + fmt(G.me ? G.me.maxHp : st.lifeMax) + '</td><td>' + fmt(((st.wmin || 0) + (st.wmax || 0)) / 2) + '<small>（武器）</small></td><td>' + fmt(st.def) + '</td><td>' + Math.round(st.crit || 0) + '%</td><td>' + Math.round(st.block || 0) + '%</td><td>' + Math.round(st.dodge || 0) + '%</td><td>' + [st.resFire, st.resCold, st.resLight, st.resPoison].map(function (v) { return Math.round(v || 0); }).join('／') + '</td></tr></tbody></table>';
    if (r.role.k !== 'ally') s += '<p class="scsum">' + danger(r) + '：' + vsTxt(r) + '。' + basis() + '</p>';
    if (e.ancient) {
      var T = S.Ancient && S.Ancient.TIER[e.ancient] || {}, QN = { normal: '白裝', magic: '藍裝', rare: '黃裝', unique: '暗金' };
      s += '<h4>上古強度</h4><p class="scsum">上古的神獸與古將不穿一般裝備、不點技能樹：強度固定對照「' + (T.lv || 99) + ' 級、一身' + (QN[T.q] || T.q || '') + '（物品等級 ' + (T.il || '') + '）' + (T.para && Object.keys(T.para).length ? '、巔峰 ' + Object.keys(T.para).map(function (k) { return k + ' ' + T.para[k]; }).join('、') : '') + '」的主角：生命 = 那樣的主角要打 45 秒，每下傷害 = 那樣的主角生命的 18%。第 6 階最強，要巔峰 200 加上超級裝備。</p></div>';
      return s;
    }
    var x = null; try { x = GSX(r.n, r.lv); } catch (err) { console.error(err); }
    if (!x) return s + '<p class="scnone">斥候打聽不到這名武將的細節。</p></div>';
    // 強在哪
    var Bd = S.GenStat.Bd, lvF = Bd(r.lv) / Bd(h.lvl);
    s += '<h4>強在哪 <small>跟同職業、同等級、一身白裝的標準武將比；相乘就是總倍率</small></h4>';
    s += '<table class="sctab scwhy"><thead><tr><th></th>' + PARTS.map(function (p) { return '<th>' + p[1] + '</th>'; }).join('') + '<th>合計</th></tr></thead><tbody>' +
      [['d', x.caster ? '法術傷害' : '傷害'], ['h', '生命'], ['f', '防禦']].map(function (k) {
        return '<tr><td>' + k[1] + '</td>' + PARTS.map(function (p) { return mul(x[p[0]][k[0]]); }).join('') + mul(x.total[k[0]]) + '</tr>';
      }).join('') + '</tbody></table>';
    var sh = x.sh, notes = [];
    notes.push('等級 ' + r.lv + (r.lv > h.lvl ? '，比你高 ' + (r.lv - h.lvl) + ' 級：基礎傷害與生命約是你這級的 ×' + lvF.toFixed(2) : r.lv < h.lvl ? '，比你低 ' + (h.lvl - r.lv) + ' 級（×' + lvF.toFixed(2) + '）' : ''));
    notes.push('屬性：武力 ' + sh.w + '（主屬性）、體力 ' + sh.v + '、智力 ' + sh.z + '（精力）、統率 ' + sh.t + '（防禦 +' + Math.round(sh.t * 0.8) + '%、格擋、抗性）');
    notes.push('天賦：' + (x.caster ? '智力 ' + sh.z : '武力 ' + sh.w) + ' → 傷害 ×' + x.tal.d.toFixed(2) + '；體力 ' + sh.v + '、統率 ' + sh.t + ' → 生命 ×' + x.tal.h.toFixed(2));
    if (sh.para) notes.push('巔峰等級 ' + sh.para + '（跟你一樣，平均分配）');
    s += '<ul class="scnotes">' + notes.map(function (n) { return '<li>' + n + '</li>'; }).join('') + '</ul>';
    // 裝備
    s += '<h4>裝備 <small>' + (sh.own ? '我軍武將穿的是真的裝備' : '斥候看到的裝備（同職業、同品質穿同一種）') + '；右邊是拿掉這件（換回白裝）會少多少；滑鼠移上去看詞綴</small></h4><div class="sceq">';
    var byS = {}; x.items.forEach(function (i) { byS[i.slot] = i; });
    S.SLOT_KEYS.forEach(function (sl) {
      var i = byS[sl], it = i && i.it;
      s += '<div class="sceqs"><b>' + (S.SLOTS[sl] || sl) + '</b>' + (it ? '<span data-scit="' + sl + '" style="color:' + S.itemColor(it) + '">' + esc(S.itemName(it)) + '</span><small>物品等級 ' + (it.ilvl || it.lvl || 1) + '　' +
        [['d', '傷'], ['h', '命'], ['f', '防']].map(function (k) { var v = pct(i[k[0]]); return v ? k[1] + ' ' + v : ''; }).filter(Boolean).join('　') + '</small>' : '<span class="sc-lo">（空）</span>') + '</div>';
    });
    s += '</div>';
    // 技能樹
    var P = O.profile(r.n), C = S.CLASSES[sh.cls], ids = S.CLASS_SKILLS[sh.cls] || [], sk = (P && P.sk) || {}, tot = 0;
    ids.forEach(function (id) { tot += sk[id] || 0; });
    s += '<h4>技能樹 <small>共 ' + tot + ' 點；技能效果照主角公式算，再壓到 0.35 次方（技能 傷×' + x.skill.d.toFixed(2) + '、命×' + x.skill.h.toFixed(2) + '）</small></h4><div class="sctrees">';
    var tsum = function (ti) { return ids.reduce(function (a, id) { return a + (S.SKILLS[id].tree === ti ? sk[id] || 0 : 0); }, 0); };
    (C.trees || []).map(function (tn, ti) { return ti; }).sort(function (a, b) { return tsum(b) - tsum(a) || a - b; }).forEach(function (ti) {
      var tn = C.trees[ti];
      var mine = ids.filter(function (id) { return S.SKILLS[id].tree === ti; }), sum = mine.reduce(function (a, id) { return a + (sk[id] || 0); }, 0);
      var got = mine.filter(function (id) { return sk[id]; }).sort(function (a, b) { return sk[b] - sk[a]; });
      s += '<div class="sctree' + (sum ? ' has' : '') + '"><b>' + tn + ' <small>' + sum + ' 點</small></b><div class="sctbar"><i style="width:' + (tot ? Math.round(sum / tot * 100) : 0) + '%"></i></div>' +
        (got.length ? got.map(function (id) { var K = S.SKILLS[id]; return '<span class="scsk" title="' + esc(K.name + '（' + ({ passive: '被動', buff: '增益', aura: '光環' }[K.type] || '主動') + '）') + '">' + K.name + ' <small>' + sk[id] + '</small></span>'; }).join('') : '<span class="sc-lo">沒有點</span>') + '</div>';
    });
    s += '</div></div>';
    return s;
  };
  var insp = null;
  SC.inspect = function (name) {
    var r = SC.list().filter(function (x) { return x.n === name; })[0]; if (!r) return;
    insp = r;
    var el = document.getElementById('scinsp');
    if (!el) { el = document.createElement('div'); el.id = 'scinsp'; document.body.appendChild(el); }
    el.innerHTML = SC.inspectHtml(r); el.hidden = false;
  };
  SC.closeInspect = function () { var el = document.getElementById('scinsp'); if (el) el.hidden = true; insp = null; hideT(); };
  function hideT() { var t = document.getElementById('tip'); if (t) t.hidden = true; }
  document.addEventListener('mouseover', function (ev) {
    var t = ev.target.closest && ev.target.closest('#scinsp [data-scit]'), tip = document.getElementById('tip');
    if (!t || !insp || !tip) { if (tip && ev.target.closest && ev.target.closest('#scinsp')) tip.hidden = true; return; }
    var x = GSX(insp.n, insp.lv), it = x && x.sh.h.equip[t.dataset.scit]; if (!it) return;
    tip.innerHTML = S.itemTooltip(it, G.hero); tip.hidden = false;
    var rc = tip.getBoundingClientRect(), px = ev.clientX + 16, py = ev.clientY + 12;
    if (px + rc.width > innerWidth - 8) px = ev.clientX - rc.width - 16; if (py + rc.height > innerHeight - 8) py = Math.max(8, innerHeight - rc.height - 8);
    tip.style.left = px + 'px'; tip.style.top = py + 'px'; tip.style.zIndex = 90;
  });
  var tk = null;
  SC.open = function () {
    var el = document.getElementById('scout');
    if (!el) { el = document.createElement('div'); el.id = 'scout'; document.body.appendChild(el); }
    el.innerHTML = SC.html(); el.hidden = false;
    clearInterval(tk); tk = setInterval(function () { var x = document.getElementById('scout'); if (!x || x.hidden) { clearInterval(tk); return; } var sc = x.querySelector('.scbox'), top = sc ? sc.scrollTop : 0; x.innerHTML = SC.html(); var nb = x.querySelector('.scbox'); if (nb) nb.scrollTop = top; }, 1000);
  };
  SC.close = function () { var el = document.getElementById('scout'); if (el) el.hidden = true; clearInterval(tk); SC.closeInspect(); };
  SC.toggle = function () { var el = document.getElementById('scout'); if (el && !el.hidden) SC.close(); else SC.open(); };
  SC.isOpen = function () { var el = document.getElementById('scout'); return !!(el && !el.hidden); };

  document.addEventListener('click', function (ev) {
    var t = ev.target.closest ? ev.target : null; if (!t) return;
    if (t.closest('#btn-scout')) { SC.toggle(); return; }
    var ib = t.closest('#scinsp'); if (ib) { if (t.id === 'scinsp' || t.closest('[data-scix]')) SC.closeInspect(); return; }
    var box = t.closest('#scout'); if (!box) return;
    var b = t.closest('button');
    if (!b) { var tr = t.closest('tr[data-scn]'); if (tr) { SC.inspect(tr.dataset.scn); return; } if (t.id === 'scout') SC.close(); return; }
    if (b.hasAttribute('data-scx')) { SC.close(); return; }
    if (b.dataset.sctab) SC.tab = b.dataset.sctab;
    if (b.dataset.scsort) { if (SC.sort === b.dataset.scsort) SC.desc = !SC.desc; else { SC.sort = b.dataset.scsort; SC.desc = true; } }
    SC.open();
  });
  window.addEventListener('keydown', function (ev) {
    if (!G.hero || /^(INPUT|TEXTAREA|SELECT)$/.test(ev.target.tagName)) return;
    var gm = document.getElementById('game'); if (gm && gm.hidden) return;
    if (ev.key === 'j' || ev.key === 'J') SC.toggle();
    else if (ev.key === 'Escape') { var ie = document.getElementById('scinsp'); if (ie && !ie.hidden) SC.closeInspect(); else if (SC.isOpen()) SC.close(); }
  });
  // 斥候回報的訊息後面提示可以按 J
  var msg0 = G.msg;
  if (msg0) G.msg = function (txt, c) { if (typeof txt === 'string' && txt.indexOf('斥候回報') === 0 && txt.indexOf('〔J〕') < 0) txt += '〔J 看斥候報告〕'; return msg0.call(this, txt, c); };
})(window.Sango);
