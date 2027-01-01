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
  // 主角跟他打：他打你幾下會倒、你大約要打幾秒
  function threat(e) {
    var h = G.hero, st = G.st || {}, me = G.me; if (!h || !me) return {};
    var red = 1 - Math.min(0.75, (st.def || 0) / ((st.def || 0) + 40 + (e.lvl || h.lvl) * 12));
    var hit = (e.dmg || 1) * red, hits = (me.maxHp || st.lifeMax || 1) / Math.max(1, hit);
    var dps = ((st.wmin || 0) + (st.wmax || 0)) / 2 * (st.aps || 1) * (1 + (st.dmgPct || 0) / 100);
    var eRed = 1 - Math.min(0.75, (e.def || 0) / ((e.def || 0) + 40 + h.lvl * 12));
    var secs = (e.maxHp || 1) / Math.max(1, dps * eRed);
    return { hits: hits, secs: secs };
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
        dist: me ? Math.hypot(e.x - me.x, e.y - me.y) : 0, hits: th.hits, secs: th.secs, awake: e.awake !== false });
    });
    return out;
  };
  var SORTS = { lv: ['等級', function (r) { return r.lv; }], w: ['武力', function (r) { return r.w || 0; }], z: ['智力', function (r) { return r.z || 0; }],
    t: ['統率', function (r) { return r.t || 0; }], v: ['體力', function (r) { return r.v || 0; }],
    pow: ['戰力', function (r) { return Math.sqrt((r.maxHp || 0) * (r.dmg || 0)); }], threat: ['威脅', function (r) { return -(r.hits || 0); }],
    dist: ['距離', function (r) { return -r.dist; }] };
  var TABS = { all: '全部', foe: '敵軍', wild: '在野', anc: '上古', ally: '我軍' };
  function fmt(x) { x = Math.round(x || 0); return x >= 1e6 ? (x / 1e6).toFixed(1) + 'M' : x >= 1e4 ? (x / 1e3).toFixed(0) + 'k' : String(x); }
  function col(v) { return v == null ? '' : v >= 90 ? 'sc-hi' : v >= 75 ? 'sc-md' : v < 50 ? 'sc-lo' : ''; }
  function danger(r) {
    if (r.role.k === 'ally') return '';
    var h = r.hits || 99;
    return h < 3 ? '<b class="sc-d3">極危險</b>' : h < 8 ? '<b class="sc-d2">危險</b>' : h < 20 ? '<span class="sc-d1">勢均力敵</span>' : '<span class="sc-d0">可以打</span>';
  }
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
      s += '<table class="sctab"><thead><tr><th>武將</th><th>身分</th><th>職業</th><th>等級</th><th>武</th><th>智</th><th>體</th><th>統</th><th>生命</th><th>傷害</th><th>防禦</th><th>致命／格擋／閃避</th><th>對你</th><th>距離</th></tr></thead><tbody>';
      rows.forEach(function (r) {
        var gap = r.lv - h.lvl, lvc = gap >= 10 ? 'sc-d3' : gap >= 4 ? 'sc-d2' : gap <= -8 ? 'sc-lo' : '';
        s += '<tr class="sc-' + r.role.k + (r.awake ? '' : ' sc-sleep') + '"><td><b>' + r.n + '</b></td><td>' + r.role.t + '</td><td>' + r.cls + '</td>' +
          '<td class="' + lvc + '">' + r.lv + (gap ? '<small>（' + (gap > 0 ? '+' : '') + gap + '）</small>' : '') + '</td>' +
          ['w', 'z', 'v', 't'].map(function (k) { return '<td class="' + col(r[k]) + '">' + (r[k] == null ? '—' : r[k]) + '</td>'; }).join('') +
          '<td>' + fmt(r.hp) + '/' + fmt(r.maxHp) + '</td><td>' + fmt(r.dmg) + '</td><td>' + fmt(r.def) + '</td>' +
          '<td>' + Math.round(r.crit) + '%／' + Math.round(r.block) + '%／' + Math.round(r.dodge) + '%</td>' +
          '<td>' + (r.role.k === 'ally' ? '—' : danger(r) + '<small> 他 ' + (r.hits > 99 ? '99+' : Math.ceil(r.hits)) + ' 下打倒你、你約 ' + (r.secs > 999 ? '999+' : Math.ceil(r.secs)) + ' 秒打倒他</small>') + '</td>' +
          '<td>' + Math.round(r.dist) + '</td></tr>';
      });
      s += '</tbody></table>';
    }
    s += '<p class="scfoot">能力：90 以上金色、75 以上淡金、50 以下灰色。等級差 +4 以上橙色、+10 以上紅色。「對你」是用你現在的生命、防禦、武器傷害估算（不算技能與藥水）。按 J 或 Esc 關閉。</p></div>';
    return s;
  };
  var tk = null;
  SC.open = function () {
    var el = document.getElementById('scout');
    if (!el) { el = document.createElement('div'); el.id = 'scout'; document.body.appendChild(el); }
    el.innerHTML = SC.html(); el.hidden = false;
    clearInterval(tk); tk = setInterval(function () { var x = document.getElementById('scout'); if (!x || x.hidden) { clearInterval(tk); return; } var sc = x.querySelector('.scbox'), top = sc ? sc.scrollTop : 0; x.innerHTML = SC.html(); var nb = x.querySelector('.scbox'); if (nb) nb.scrollTop = top; }, 1000);
  };
  SC.close = function () { var el = document.getElementById('scout'); if (el) el.hidden = true; clearInterval(tk); };
  SC.toggle = function () { var el = document.getElementById('scout'); if (el && !el.hidden) SC.close(); else SC.open(); };
  SC.isOpen = function () { var el = document.getElementById('scout'); return !!(el && !el.hidden); };

  document.addEventListener('click', function (ev) {
    var t = ev.target.closest ? ev.target : null; if (!t) return;
    if (t.closest('#btn-scout')) { SC.toggle(); return; }
    var box = t.closest('#scout'); if (!box) return;
    var b = t.closest('button');
    if (!b) { if (t.id === 'scout') SC.close(); return; }
    if (b.hasAttribute('data-scx')) { SC.close(); return; }
    if (b.dataset.sctab) SC.tab = b.dataset.sctab;
    if (b.dataset.scsort) { if (SC.sort === b.dataset.scsort) SC.desc = !SC.desc; else { SC.sort = b.dataset.scsort; SC.desc = true; } }
    SC.open();
  });
  window.addEventListener('keydown', function (ev) {
    if (!G.hero || /^(INPUT|TEXTAREA|SELECT)$/.test(ev.target.tagName)) return;
    var gm = document.getElementById('game'); if (gm && gm.hidden) return;
    if (ev.key === 'j' || ev.key === 'J') SC.toggle();
    else if (ev.key === 'Escape' && SC.isOpen()) SC.close();
  });
  // 斥候回報的訊息後面提示可以按 J
  var msg0 = G.msg;
  if (msg0) G.msg = function (txt, c) { if (typeof txt === 'string' && txt.indexOf('斥候回報') === 0 && txt.indexOf('〔J〕') < 0) txt += '〔J 看斥候報告〕'; return msg0.call(this, txt, c); };
})(window.Sango);
