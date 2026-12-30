/*
 * 打擊手感：打中頓一下（hit-stop）、重擊與擊殺大將時鏡頭震動、普攻三段連擊（第三下是重擊）、
 * 空白鍵翻滾（翻滾中無敵，可以閃過名將的大招）。自動練功時看到地上的預警範圍也會翻滾躲開。
 */
(function (S) {
  'use strict';
  var G = S.G, F = S.Feel = {};
  var ROLL_T = 0.32, ROLL_CD = 1.1;

  F.stop = function (t) { G.hitStop = Math.max(G.hitStop || 0, t); };
  F.shake = function (t) { if (S.Wild) S.Wild.shakeT = Math.max(S.Wild.shakeT || 0, t); };
  function chips(t, color, n, pow) { if (S.W3 && S.W3.chips && S.W3.on && S.W3.on()) S.W3.chips(t.x, t.y, color, n, pow); }
  F.chips = chips;
  function scale(pk, m) { var q = {}; for (var k in pk) q[k] = typeof pk[k] === 'number' ? pk[k] * m : pk[k]; return q; }

  // ---- 打中的反饋 ----
  var hit0 = S.hit;
  S.hit = function (src, t, pk, o) {
    var me = G.me;
    if (me && t === me && me.rollT > 0 && src !== me) { if (!me._rollTxt) { me._rollTxt = 1; S.text(me, '閃避', '#c8e0ff'); } return 0; }
    var heavy = false;
    if (me && src === me && me._heavy && G.time < me._heavy.t && me._heavy.n > 0 && pk && o && (o.melee || o.ranged)) {
      heavy = true; me._heavy.n--;
      arguments[2] = scale(pk, 1.6); arguments[3] = Object.assign({}, o, { knock: 1 });
    }
    var alive = t && !t.dead, h0 = t ? t.hp : 0;
    var r = hit0.apply(this, arguments);
    if (!t || !me) return r;
    if (src === me && t.kind === 'mon' && h0 > t.hp) {
      var killed = alive && t.dead, big = !!(t.cityBoss || t.boss || t.deputy || t.elite === 'unique');
      F.stop(killed && big ? 0.18 : heavy ? 0.09 : killed ? 0.06 : o && o.melee ? 0.035 : 0);
      if (killed && big) F.shake(0.45); else if (heavy) F.shake(0.16);
      if (heavy) { chips(t, '#e8d8b0', 5, 1); S.text(t, '重擊', '#ffd070'); }
    }
    if (t === me && h0 - t.hp > me.maxHp * 0.12) F.shake(0.22);
    return r;
  };

  // ---- 普攻三段連擊 ----
  var atk0 = S.attack;
  S.attack = function (target, tx, ty) {
    var me = G.me;
    if (!me || me.dead || me.busy > 0) return atk0.apply(this, arguments);
    var n = G.time - (me.comboT == null ? -9 : me.comboT) < 1.15 ? (me.comboN || 0) % 3 + 1 : 1, heavy = n === 3;
    me._heavy = heavy ? { t: G.time + 0.9, n: 3 } : null;
    var r = atk0.apply(this, arguments);
    if (r === false) { me._heavy = null; return r; }
    me.comboN = n; me.comboT = G.time; me.atkBig = heavy;
    if (heavy) { me.atkAnim = Math.max(me.atkAnim || 0, 0.34); S.sound && S.sound('skillPhys', me); }
    return r;
  };

  // ---- 翻滾 ----
  var mouse = { x: 0, y: 0, has: 0 };
  window.addEventListener('mousemove', function (ev) { mouse.x = ev.clientX; mouse.y = ev.clientY; mouse.has = 1; });
  F.roll = function (ang) {
    var me = G.me, L = G.L;
    if (!me || !L || me.dead || L.town || (me.rollCd || 0) > 0 || (me.has && me.has('stun'))) return false;
    if (ang == null) {
      var c = document.getElementById('view');
      if (c && mouse.has && S.Render && S.Render.toWorld) { var r = c.getBoundingClientRect(), w = S.Render.toWorld(mouse.x - r.left, mouse.y - r.top); ang = Math.atan2(w.y - me.y, w.x - me.x); }
      else ang = me.facing < 0 ? Math.PI : 0;
    }
    me.rollT = ROLL_T; me.rollA = ang; me.rollCd = ROLL_CD; me._rollTxt = 0;
    me.path = null; G.pending = null; me.busy = Math.max(me.busy || 0, ROLL_T * 0.8);
    if (Math.abs(Math.cos(ang)) > 0.05) me.facing = Math.cos(ang) > 0 ? 1 : -1;
    S.sound && S.sound('summon', me);
    return true;
  };
  F.rollReady = function () { var me = G.me; return !!me && !me.dead && !((me.rollCd || 0) > 0); };
  window.addEventListener('keydown', function (ev) {
    if (ev.key !== ' ' || !G.hero || /^(INPUT|TEXTAREA|SELECT)$/.test(ev.target.tagName)) return;
    var gm = document.getElementById('game'), pn = document.getElementById('panel');
    if ((gm && gm.hidden) || (pn && !pn.hidden)) return;
    ev.preventDefault(); F.roll();
  });

  // ---- 危險範圍（名將招式的預警、地上的延遲爆炸） ----
  F.danger = function (me) {
    var L = G.L; if (!L || !me) return null;
    for (var i = 0; i < (L.teles || []).length; i++) { var d = L.teles[i]; if (d.hits && d.hits(me, 0.7)) return d; }
    for (var j = 0; j < L.areas.length; j++) { var a = L.areas[j]; if (a.side !== 0 && a.t < a.delay && Math.hypot(me.x - a.x, me.y - a.y) < a.r + 0.6) return a; }
    return null;
  };
  F.escape = function (me, d) {
    if (d.ang != null && d.len) { var px = -Math.sin(d.ang), py = Math.cos(d.ang), s = (me.x - d.x) * px + (me.y - d.y) * py; return Math.atan2(py * (s >= 0 ? 1 : -1), px * (s >= 0 ? 1 : -1)); }
    var cx = d.x, cy = d.y; if (Math.hypot(me.x - cx, me.y - cy) < 0.2) return Math.random() * Math.PI * 2;
    return Math.atan2(me.y - cy, me.x - cx);
  };

  // ---- 每幀：頓格、翻滾移動 ----
  var up0 = G.update;
  G.update = function (dt) {
    var me = G.me, L = G.L;
    if (G.hitStop > 0) { G.hitStop -= dt; dt *= 0.1; }
    if (me && L) {
      me.rollCd = Math.max(0, (me.rollCd || 0) - dt);
      if (me.rollT > 0) {
        var step = Math.min(dt, me.rollT); me.rollT -= dt;
        if (S.moveToward) S.moveToward(L, me, me.x + Math.cos(me.rollA) * 2, me.y + Math.sin(me.rollA) * 2, 10.5, step);
        me.path = null;
      }
    }
    return up0.call(this, dt);
  };

  // 自動練功：站在預警範圍裡就翻滾出去
  if (S.Auto && S.Auto.tick) {
    var tick0 = S.Auto.tick;
    S.Auto.tick = function (dt) {
      var me = G.me;
      if (S.Auto.on && me && !me.dead && F.rollReady()) { var d = F.danger(me); if (d) { F.roll(F.escape(me, d)); return; } }
      return tick0.apply(this, arguments);
    };
  }
})(window.Sango);
