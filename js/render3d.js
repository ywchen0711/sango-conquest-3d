/*
 * 積木版的畫面：3D 場景（world3d.js）在下面，原本的 #view 變成透明的 2D 疊圖，
 * 只畫名字、血條、對話泡泡、浮動數字、職業特效、滑鼠指著的怪物資訊與小地圖。
 */
(function (S) {
  'use strict';
  var G = S.G, Rd = S.Render, W3 = S.W3;
  var draw2d = Rd.draw, toWorld2d = Rd.toWorld;
  var CAM = null;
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
    CAM = { W: W, H: H, k: k, x: me.x, y: me.y, h: camH };
    W3.show();
    var ok = W3.render(L, me, W, H, k, me.x, me.y, camH, shake);
    if (!ok) { CAM = null; return draw2d(canvas); }
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, W, H);
    g.imageSmoothingEnabled = false;
    // 跟 3D 鏡頭一樣的換算：x 往右 k；y 往下 k·sin；高度往上 k·cos
    var ox = W / 2 - me.x * k + (shake ? shake[0] : 0), oy = H / 2 - me.y * k * SN + camH * k * CS + (shake ? shake[1] : 0);
    function sx(x) { return x * k + ox; }
    function sy(y) { return y * k * SN + oy; }
    function LZ(x, y) { return S.Relief.zAt(L, x, y) * E * k * CS; }
    Rd.camX = me.x; Rd.camY = me.y;
    Rd.toScreen = function (x, y) { return [sx(x), sy(y) - LZ(x, y)]; };
    var px = Math.max(1, Math.round(T / 16));
    var view = 13;
    function inView(o) { var dx = o.x - me.x, dy = o.y - me.y; return dx * dx + dy * dy <= view * view + 4; }
    var FH = 1.25 * k * CS;      // 人偶高度（螢幕上）

    if (S.Events) S.Events.draw(g, L, sx, function (y) { return sy(y); }, T, px);
    // 地圖物件的名稱（圖示交給 3D）
    L.objs.forEach(function (o) {
      var X = sx(o.x), Y = sy(o.y) - LZ(o.x, o.y);
      if (X < -200 || X > W + 200 || Y < -100 || Y > H + 200) return;
      var lift = o.kind === 'npc' && !o.chest ? FH * 0.3 : 0;
      S.drawObj(NOCTX, o, X, Y - lift, T, px, label);
    });
    // 地上的物品標籤
    Rd.labels = [];
    L.items.forEach(function (it) {
      var X = sx(it.x), Y = sy(it.y) - LZ(it.x, it.y);
      if (X < -100 || X > W + 100 || Y < -50 || Y > H + 100) return;
      if (it.gold) Rd.labels.push(label(g, it.gold + ' 金', X, Y - T * 0.35, '#f8d838', it));
      else Rd.labels.push(label(g, S.itemName(it.it), X, Y - T * 0.4, S.itemColor(it.it), it));
    });
    // 單位：血條、名字、泡泡、狀態
    L.ents.forEach(function (e) {
      if (e.dead || e.kind === 'trap' || !inView(e) || (W3.hidden && W3.hidden(e))) return;
      var X = sx(e.x), Y = sy(e.y) - (e._rz3 != null ? e._rz3 : S.Relief.zAt(L, e.x, e.y)) * E * k * CS, sc = e.scale || 1;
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
      var X = sx(p.x), Y = sy(p.y) - LZ(p.x, p.y) - k * CS * 0.55;
      p._2d = !!(S.CS && S.CS.drawProj(g, p, X, Y, T, px));
    });
    L.fx.forEach(function (f) {
      var kk = f.t / f.dur, X = sx(f.x), Y = sy(f.y) - LZ(f.x, f.y);
      f._2d = false;
      if (S.CS && S.CS.drawFx(g, f, X, Y - k * CS * 0.4, T, px, function (x, y) { return [sx(x), sy(y) - LZ(x, y) - k * CS * 0.4]; })) { f._2d = true; return; }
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
    if (S.Wild) S.Wild.draw(g, L, sx, sy, T, px, W, H);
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
