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
  Gn.movesOf = function (name, lord) {
    var m = BY_NAME[name];
    if (!m) {
      var d = O && O.data ? O.data(name) : { type: 'gen' }, n = hsh(name);
      m = d.type === 'cav' ? ['charge'] : d.type === 'bow' ? ['volley'] : d.type === 'str' ? [n % 2 ? 'fire' : 'thunder'] : [['slam', 'roar', 'whirl'][n % 3]];
    }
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

  // 放招：先預警 wind 秒，再生效
  function cast(L, e, mk, me) {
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
  function genName(e) { var n = (e.name || '').split('・'); return n[n.length - 1]; }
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
        foes(L).forEach(function (t) { if (D.hit.indexOf(t) < 0 && dist(t, e) < 1.3) { D.hit.push(t); S.hit(e, t, pk(e, 2.2, 'phys'), { knock: 1, stun: 0.3 }); } });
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
      var mk = opts[Math.floor(Math.random() * opts.length)];
      if (mk === 'guard') e.sgGuard++;
      cast(L, e, mk, me);
      e.sgCd = (e.cityBoss || e.siegeGen === 'main' || e.siegeGen === 'lord' ? rnd(5.5, 8) : e.siegeGen ? rnd(7, 9.5) : rnd(9, 12)) * (e.hp < e.maxHp * 0.5 ? 0.75 : 1);
    });
    // 收服的武將：在我軍陣中放招
    L.ents.forEach(function (e) {
      if (e.dead || e.side !== 0 || !e.general || e.kind !== 'minion') return;
      e.sgCd = (e.sgCd == null ? rnd(4, 8) : e.sgCd) - dt; if (e.sgCd > 0) return;
      var tgt = null, bd = 7; L.ents.forEach(function (m) { if (!m.dead && m.kind === 'mon' && m.side !== 0 && m.awake !== false) { var dd = dist(m, e); if (dd < bd) { bd = dd; tgt = m; } } });
      if (!tgt) { e.sgCd = 1; return; }
      var mv = Gn.movesOf(e.general).filter(function (m) { return m !== 'guard'; }); if (!mv.length) mv = ['whirl'];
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
      e.sgCd = rnd(11, 15);
    });
  }
  Gn.update = update;

  var up0 = G.update;
  G.update = function (dt) { up0(dt); if (G.L) update(G.L, dt); };   // feel.js 在外層，已經把頓格的 dt 放慢
})(window.Sango);
