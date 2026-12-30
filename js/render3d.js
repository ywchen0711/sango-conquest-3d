/*
 * 積木版的畫面：3D 場景（world3d.js）在下面，原本的 #view 變成透明的 2D 疊圖，
 * 只畫名字、血條、對話泡泡、浮動數字、職業特效、滑鼠指著的怪物資訊與小地圖。
 */
(function (S) {
  'use strict';
  var G = S.G, Rd = S.Render, W3 = S.W3;
  var draw2d = Rd.draw, toWorld2d = Rd.toWorld;
  var CAM = null, PAN = { x: 0, y: 0, L: null, back: 0 };
  window.Oath.view3d = W3.on();
  function nop() { }
  var NOCTX = new Proxy({}, { get: function (t, k) { return k === 'measureText' ? function () { return { width: 0 } } : nop; }, set: function () { return true; } });

  Rd.toWorld = function (sx, sy) {
    var L = G.L;
    if (!CAM || !L || !L.relief || !W3.on()) return toWorld2d(sx, sy);
    return W3.pick(L, sx * Rd.dpr, sy * Rd.dpr, CAM.W, CAM.H, CAM.k, CAM.x, CAM.y, CAM.h);
  };

  Rd.draw = function (canvas) {
    var L = G.L, me = G.me;
    if (!L || !me) return;
    if (!L.relief || !W3.on()) { if (W3.hide) W3.hide(); CAM = null; return draw2d(canvas); }
    var g = canvas.getContext('2d');
    var W = canvas.width, H = canvas.height, T = 16 * Rd.zoom * 0.8 * Rd.dpr;
    Rd.cw = W; Rd.ch = H; Rd.T = T;
    var E = S.Relief.E, SN = W3.SN, CS = W3.CS, k = T;
    var rz = me._rz3 == null ? S.Relief.zAt(L, me.x, me.y) : me._rz3, camH = rz * E;
    var shake = null;
    if (S.Wild && S.Wild.shakeT > 0) { var sh = T * 0.12 * S.Wild.shakeT / 0.4; shake = [(Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh]; }
    // 自由拖曳：鏡頭中心 = 主角 + 拖曳的偏移（最多 16 格）
    if (PAN.L !== L) { PAN.x = PAN.y = 0; PAN.L = L; }
    var pd = Math.hypot(PAN.x, PAN.y); if (pd > 16) { PAN.x *= 16 / pd; PAN.y *= 16 / pd; }
    if (PAN.back) { PAN.x *= 0.82; PAN.y *= 0.82; if (Math.hypot(PAN.x, PAN.y) < 0.05) { PAN.x = PAN.y = 0; PAN.back = 0; } }
    var cx = me.x + PAN.x, cy = me.y + PAN.y;
    CAM = { W: W, H: H, k: k, x: cx, y: cy, h: camH };
    W3.show();
    var ok = W3.render(L, me, W, H, k, cx, cy, camH, shake);
    if (!ok) { CAM = null; return draw2d(canvas); }
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, W, H);
    g.imageSmoothingEnabled = false;
    // 跟 3D 鏡頭一樣的換算（含視角旋轉）：地面先轉 ANG，再 x 往右 k；y 往下 k·sin；高度往上 k·cos
    var an = W3.ang ? W3.ang() : 0, ca = Math.cos(an), sa = Math.sin(an);
    var A = k * ca, Cx = -k * sa, B = k * SN * sa, D = k * SN * ca;
    var ox = W / 2 + (shake ? shake[0] : 0) - (A * cx + Cx * cy), oy = H / 2 + camH * k * CS + (shake ? shake[1] : 0) - (B * cx + D * cy);
    function P(x, y) { return [A * x + Cx * y + ox, B * x + D * y + oy]; }
    function LZ(x, y) { return S.Relief.zAt(L, x, y) * E * k * CS; }
    function PZ(x, y) { var p = P(x, y); p[1] -= LZ(x, y); return p; }
    // 舊的模組（裂縫、野外特效）只會用 sx(x)、sy(y) 分開算：轉了視角時改用畫布的仿射變換畫地面圖樣
    var rotated = Math.abs(sa) > 1e-3 || ca < 0;
    function sx(x) { return x * k + ox; }
    function sy(y) { return y * k * SN + oy; }
    function legacy(fn) {
      if (!rotated) return fn(sx, sy, T, px);
      g.save(); g.setTransform(A, B, Cx, D, ox, oy);
      try { fn(function (x) { return x; }, function (y) { return y; }, T / k, px / k); } finally { g.restore(); }
    }
    Rd.camX = cx; Rd.camY = cy;
    Rd.toScreen = function (x, y) { return PZ(x, y); };
    var px = Math.max(1, Math.round(T / 16));
    var view = 13;
    function inView(o) { var dx = o.x - cx, dy = o.y - cy; return dx * dx + dy * dy <= view * view + 4; }
    var FH = 1.25 * k * CS;      // 人偶高度（螢幕上）

    if (S.Events) legacy(function (fx, fy, t, p) { S.Events.draw(g, L, fx, function (y) { return fy(y); }, t, p); });
    // 地圖物件的名稱（圖示交給 3D）
    L.objs.forEach(function (o) {
      var Q = PZ(o.x, o.y), X = Q[0], Y = Q[1];
      if (X < -200 || X > W + 200 || Y < -100 || Y > H + 200) return;
      var lift = o.kind === 'npc' && !o.chest ? FH * 0.3 : 0;
      S.drawObj(NOCTX, o, X, Y - lift, T, px, label);
    });
    // 地上的物品標籤
    Rd.labels = [];
    L.items.forEach(function (it) {
      var Q = PZ(it.x, it.y), X = Q[0], Y = Q[1];
      if (X < -100 || X > W + 100 || Y < -50 || Y > H + 100) return;
      if (it.gold) Rd.labels.push(label(g, it.gold + ' 金', X, Y - T * 0.35, '#f8d838', it));
      else Rd.labels.push(label(g, S.itemName(it.it), X, Y - T * 0.4, S.itemColor(it.it), it));
    });
    // 單位：血條、名字、泡泡、狀態
    L.ents.forEach(function (e) {
      if (e.dead || e.kind === 'trap' || !inView(e) || (W3.hidden && W3.hidden(e))) return;
      var Q = P(e.x, e.y), X = Q[0], Y = Q[1] - (e._rz3 != null ? e._rz3 : S.Relief.zAt(L, e.x, e.y)) * E * k * CS, sc = e.scale || 1;
      var top = Y - FH * sc * (e.fort === 'gate' ? 2.4 : e.fort ? 1.9 : e.sprite === 'cavalry' || e.sprite === 'heavycav' || e.sprite === 'horsearcher' || e.sprite === 'elephant' ? 1.25 : 1);
      if (e.kind === 'mon' && S.Events) S.Events.drawAura(g, e, X, Y, T, px, sc, G.time || 0);
      if (e.kind === 'mon' && S.MonAI) S.MonAI.drawOver(g, e, X, Y, T, px, sc, T * sc);
      if (e.has('poison')) { g.fillStyle = '#80c040'; g.fillRect(X + T * 0.3, top + T * 0.2, px * 2, px * 2); }
      if (e.has('stun')) { g.fillStyle = '#e8d060'; g.fillRect(X - px * 3, top - px * 2, px * 2, px * 2); g.fillRect(X + px, top - px * 3, px * 2, px * 2); }
      if (e.has('chill')) { g.fillStyle = 'rgba(120,180,230,0.25)'; g.fillRect(X - T * 0.3, top, T * 0.6, Y - top); }
      if ((e.kind === 'minion' || e.champion || e.unique || e.boss || e.inferno || e.fort) && e.hp < e.maxHp) {
        var bw = T * 0.8 * Math.min(1.6, sc);
        g.fillStyle = '#000'; g.fillRect(X - bw / 2, top - px * 3, bw, px * 2);
        g.fillStyle = e.side === 0 ? '#40b060' : '#c03030'; g.fillRect(X - bw / 2, top - px * 3, bw * Math.max(0, e.hp / e.maxHp), px * 2);
      }
      if (e.tag) label(g, e.tag, X, top - px * 4, e.side === 0 ? '#d8e4c0' : '#f0c090');
      if (e.say) label(g, e.say.length > 22 ? e.say.slice(0, 21) + '…' : e.say, X, top - px * 4 - (e.tag ? 17 * Rd.dpr * Math.max(1, Rd.zoom / 3) : 0), '#ece0c0');
    });
    // 職業的特殊投射物、特效：還是用 2D 畫（3D 那邊就跳過）
    L.projs.forEach(function (p) {
      var Q = PZ(p.x, p.y), X = Q[0], Y = Q[1] - k * CS * 0.55;
      p._2d = !!(S.CS && S.CS.drawProj(g, p, X, Y, T, px));
    });
    L.fx.forEach(function (f) {
      var kk = f.t / f.dur, Q = PZ(f.x, f.y), X = Q[0], Y = Q[1];
      f._2d = false;
      if (S.CS && S.CS.drawFx(g, f, X, Y - k * CS * 0.4, T, px, function (x, y) { var q = PZ(x, y); q[1] -= k * CS * 0.4; return q; })) { f._2d = true; return; }
      if (f.kind === 'text') {
        if (!inView(f)) return;
        g.globalAlpha = 1 - kk * kk;
        var popk = 1 + (f.big ? .7 : .3) * Math.max(0, 1 - kk * 5);       // 跳出來時先放大再縮回
        g.font = 'bold ' + Math.round((f.big ? 19 : 12) * popk * Rd.dpr * Rd.zoom / 3) + 'px "Microsoft JhengHei", sans-serif';
        g.textAlign = 'center';
        var ty = Y - FH - kk * T * 0.8;
        if (f.big) { g.lineWidth = 3 * Rd.dpr; g.strokeStyle = '#3a1000'; g.strokeText(f.txt, X, ty); }
        g.fillStyle = '#000'; g.fillText(f.txt, X + px, ty + px);
        g.fillStyle = f.color; g.fillText(f.txt, X, ty);
        g.globalAlpha = 1;
      }
    });
    if (S.Wild) legacy(function (fx, fy, t, p) { S.Wild.draw(g, L, fx, fy, t, p, W, H); });
    if (S.Events && S.Events.hud) S.Events.hud(g, L, W, H, Rd.dpr);
    // 滑鼠指著的怪物
    var hv2 = G.hover;
    if (hv2 && !hv2.dead && hv2.kind === 'mon') {
      var bw2 = Math.min(W * 0.4, 360 * Rd.dpr), bx = W / 2 - bw2 / 2, by = 10 * Rd.dpr + 30 * Rd.dpr;
      g.fillStyle = '#000'; g.fillRect(bx - 2, by - 2, bw2 + 4, 22 * Rd.dpr);
      g.fillStyle = '#801010'; g.fillRect(bx, by, bw2 * Math.max(0, hv2.hp / hv2.maxHp), 18 * Rd.dpr);
      g.font = 'bold ' + Math.round(13 * Rd.dpr) + 'px "Microsoft JhengHei", sans-serif'; g.textAlign = 'center';
      g.fillStyle = hv2.inferno ? '#ff6a30' : hv2.boss || hv2.unique ? '#d8a040' : hv2.champion ? '#8090ff' : '#ffffff';
      g.fillText(hv2.name + '（' + hv2.lvl + ' 級）', W / 2, by + 14 * Rd.dpr);
      if (hv2.affixes && (hv2.unique || hv2.boss)) {
        g.font = Math.round(11 * Rd.dpr) + 'px "Microsoft JhengHei", sans-serif'; g.fillStyle = '#c0c0ff';
        g.fillText((hv2.inferno ? ['煉獄之火'] : []).concat(hv2.affixes.map(function (a) { return S.ELITE_AFFIXES[a].name; })).join('、'), W / 2, by + 32 * Rd.dpr);
      }
    }
    if (G.showMap) minimap(g, L, W, H);
  };

  // ---- 視角：360 度自由轉、自由拖曳 ----
  //   中鍵拖曳：拖曳畫面；Shift＋中鍵左右拖曳：自由轉；按住 Z／X：持續轉（點一下轉一小段）；只點中鍵：畫面回到主角
  var FACE = ['北', '西', '南', '東'];
  Rd.turn = function (d) { if (W3.on() && W3.rotate) W3.rotate(d); };
  Rd.pan = function () { return { x: PAN.x, y: PAN.y }; };
  Rd.recenter = function () { PAN.back = 1; };
  Rd.panBy = function (dxp, dyp) {                     // 螢幕上拖了 (dxp, dyp) 像素：反算成世界的位移
    if (!CAM) return;
    var a = W3.ang ? W3.ang() : 0, c = Math.cos(a), s = Math.sin(a), u = -dxp * Rd.dpr / CAM.k, v = -dyp * Rd.dpr / (CAM.k * W3.SN);
    PAN.x += c * u + s * v; PAN.y += -s * u + c * v; PAN.back = 0;
  };
  var spin = 0, spinT = 0;
  function faceMsg() { if (G.msg) G.msg('視角：面向' + FACE[W3.rot()] + '（中鍵拖曳移動畫面，Shift＋中鍵或按住 Z／X 轉視角，點中鍵回到主角）', '#c8c0a8'); }
  window.addEventListener('keydown', function (ev) {
    if (!G.hero || /^(INPUT|TEXTAREA|SELECT)$/.test(ev.target.tagName)) return;
    var gm = document.getElementById('game'); if (gm && gm.hidden) return;
    var k = ev.key.toLowerCase();
    if ((k === 'z' || k === 'x') && W3.on() && W3.turnBy) { if (!ev.repeat) { spin = k === 'z' ? -1 : 1; W3.turnBy(spin * 0.26); spinT = performance.now(); } }
  });
  window.addEventListener('keyup', function (ev) { var k = ev.key.toLowerCase(); if ((k === 'z' || k === 'x') && spin) { spin = 0; faceMsg(); } });
  (function tick() {                                   // 按住 Z／X：每秒轉 120 度
    var now = performance.now();
    if (spin && W3.turnBy && now - spinT > 180) W3.turnBy(spin * 2.1 * Math.min(0.05, (now - (tick.t || now)) / 1000));
    tick.t = now; requestAnimationFrame(tick);
  })();
  var mid = null;
  document.addEventListener('mousedown', function (ev) {
    if (ev.button !== 1 || !ev.target.closest || !ev.target.closest('#view, #view3d')) return;
    ev.preventDefault(); mid = { x: ev.clientX, y: ev.clientY, x0: ev.clientX, y0: ev.clientY, rot: ev.shiftKey, moved: 0 };
  });
  document.addEventListener('mousemove', function (ev) {
    if (!mid) return;
    var dx = ev.clientX - mid.x, dy = ev.clientY - mid.y; mid.x = ev.clientX; mid.y = ev.clientY;
    if (Math.hypot(ev.clientX - mid.x0, ev.clientY - mid.y0) > 4) mid.moved = 1;
    if (mid.rot || ev.shiftKey) { if (W3.turnBy) { W3.turnBy(dx * 0.008); W3.snapAng(); } }
    else Rd.panBy(dx, dy);
  });
  document.addEventListener('mouseup', function (ev) {
    if (ev.button !== 1 || !mid) return;
    if (!mid.moved) Rd.recenter(); else if (mid.rot) faceMsg();
    mid = null;
  });
  document.addEventListener('auxclick', function (ev) { if (ev.button === 1 && ev.target.closest && ev.target.closest('#view, #view3d')) ev.preventDefault(); });

  document.addEventListener('click', function (ev) {
    var b = ev.target.closest && ev.target.closest('#btn-3d'); if (!b) return;
    W3.set(!W3.on()); window.Oath.view3d = W3.on(); b.textContent = '畫面：' + (W3.on() ? '3D' : '2D'); b.blur();
  });
  setTimeout(function () { var b = document.getElementById('btn-3d'); if (b) b.textContent = '畫面：' + (W3.on() ? '3D' : '2D'); }, 0);
  function label(g, txt, X, Y, color, ref) {
    var fs = Math.round(11 * Rd.dpr * Math.max(1, Rd.zoom / 3));
    g.font = fs + 'px "Microsoft JhengHei", sans-serif';
    var w = g.measureText(txt).width + 6 * Rd.dpr, h = fs + 4 * Rd.dpr;
    if (ref) for (var tries = 0; tries < 12; tries++) {
      var hit = Rd.labels.some(function (o) { return X - w / 2 < o.x + o.w && X + w / 2 > o.x && Y - h < o.y + o.h && Y > o.y; });
      if (!hit) break; Y -= h + 1;
    }
    g.fillStyle = 'rgba(0,0,0,0.62)'; g.fillRect(X - w / 2, Y - h, w, h);
    g.fillStyle = color; g.textAlign = 'center'; g.fillText(txt, X, Y - 3 * Rd.dpr);
    return { x: X - w / 2, y: Y - h, w: w, h: h, ref: ref };
  }
  function minimap(g, L, W, H) {
    var s = Math.max(2, Math.floor(Math.min(W * 0.45 / L.w, H * 0.55 / L.h))), mw = L.w * s, mh = L.h * s;
    var X0 = W - mw - 12 * Rd.dpr, Y0 = 40 * Rd.dpr;
    g.globalAlpha = 0.75; g.fillStyle = '#000'; g.fillRect(X0 - 4, Y0 - 4, mw + 8, mh + 8);
    for (var y = 0; y < L.h; y++) for (var x = 0; x < L.w; x++) { var i = y * L.w + x; if (!L.seen[i]) continue; g.fillStyle = S.Relief.miniColor(L, i); g.fillRect(X0 + x * s, Y0 + y * s, s, s); }
    L.objs.forEach(function (o) { if (!L.seen[Math.floor(o.y) * L.w + Math.floor(o.x)]) return; g.fillStyle = o.kind === 'road' ? '#f0d080' : o.kind === 'shrine' ? '#60ff90' : '#c08040'; g.fillRect(X0 + o.x * s - s, Y0 + o.y * s - s, s * 2, s * 2); });
    L.ents.forEach(function (e) {
      if (e.dead || e.kind === 'trap' || !L.seen[Math.floor(e.y) * L.w + Math.floor(e.x)] || (W3.hidden && W3.hidden(e))) return;
      if (e.kind === 'mon' && S.dist(e, G.me) > 10 && !e.fort) return;
      g.fillStyle = e === G.me ? '#ffffff' : e.side === 0 ? '#40d060' : e.boss || e.unique ? '#d8a040' : '#e03030';
      g.fillRect(X0 + e.x * s - s / 2, Y0 + e.y * s - s / 2, Math.max(2, s), Math.max(2, s));
    });
    g.globalAlpha = 1;
  }
})(window.Sango);
