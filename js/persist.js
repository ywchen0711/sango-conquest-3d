/*
 * 地圖固定、進度保留（積木版）
 *   - 每個存檔開局時決定一個地圖種子：每座城的地形、樹木、山寨山洞的位置都由它算出來，之後怎麼進出都一樣
 *   - 每座城記住：走過的戰爭迷霧、清掉的敵軍（小隊）、敵城裡拆掉的器械／打破的城門／砍倒的帥旗／燒掉的糧倉與守軍士氣
 *   - 城換了主人（攻下或失守），城防與守軍重新來過（迷霧照樣保留）
 *   - 只有山寨、山洞裡的敵人每次進出都重新出現
 * 資料存在 h.conq.mapSeed 與 h.conq.mst[城] = { fog, clr, own, dead, gates, mor }
 */
(function (S) {
  'use strict';
  var G = S.G, C = S.Conq;
  if (!C) return;
  var P = S.Persist = {};

  function Q() { return C.ensure(G.hero); }
  function seed() { var q = Q(); if (!q.mapSeed) q.mapSeed = ((Math.random() * 1e9) | 0) + 1; return q.mapSeed; }
  function hash(s) { var n = 2166136261; for (var i = 0; i < s.length; i++) n = Math.imul(n ^ s.charCodeAt(i), 16777619) >>> 0; return n; }
  function RNG(s) { s = s >>> 0 || 1; return function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
  P.seed = seed;

  // ---- 1. 地形固定：產生城池地圖時，把 Math.random 換成這座城自己的亂數 ----
  var make0 = C.make;
  C.make = function (id, diff) {
    var h0 = hash(seed() + ':' + id + ':' + (diff || 0)), r0 = Math.random, d0 = Date.now, p0 = performance.now, fixed = 1.6e12 + (h0 & 0xffffff);
    Math.random = RNG(h0); Date.now = function () { return fixed; }; performance.now = function () { return h0 & 0xffff; };   // 有些步驟拿時間當亂數種子：一起固定
    try { return make0.apply(this, arguments); } finally { Math.random = r0; Date.now = d0; performance.now = p0; }
  };

  // ---- 迷霧壓縮：0/1 的連續段長度，用 36 進位串起來 ----
  function packFog(a) { var out = [], cur = 0, n = 0; for (var i = 0; i < a.length; i++) { var v = a[i] ? 1 : 0; if (v === cur) n++; else { out.push(n.toString(36)); cur = v; n = 1; } } out.push(n.toString(36)); return a.length.toString(36) + ':' + out.join(','); }
  function unpackFog(s, a) {
    if (!s) return; var p = s.split(':'); if (parseInt(p[0], 36) !== a.length) return;
    var runs = p[1].split(','), i = 0, v = 0;
    for (var r = 0; r < runs.length; r++) { var n = parseInt(runs[r], 36); if (v) for (var k = 0; k < n && i + k < a.length; k++) a[i + k] = 1; i += n; v ^= 1; }
  }
  function spKey(s) { return s.type + '@' + s.x + ',' + s.y; }
  function entKey(e) { return (e.fort || e.siegeObj) + '@' + Math.round((e.home || e).x * 2) + ',' + Math.round((e.home || e).y * 2); }
  function hostileNear(L, x, y, r) { return L.ents.some(function (e) { return !e.dead && e.kind === 'mon' && !e.fort && !e.siegeObj && e.side !== 0 && Math.abs(e.x - x) < r && Math.abs(e.y - y) < r; }); }

  // ---- 2. 記下目前這座城的狀態 ----
  P.snap = function (L) {
    L = L || G.L; if (!L || !L.city || !G.hero || L._noSnap || entering) return;
    var q = Q(); q.mst = q.mst || {};
    var st = q.mst[L.city] || (q.mst[L.city] = {}), own = q.own[L.city];
    if (st.own !== own) { st.clr = []; st.dead = []; st.gates = []; st.mor = null; }
    st.own = own;
    if (L.seen) st.fog = packFog(L.seen);
    // 清掉的小隊：原本的出怪點已經出過怪（不在 L.spawns 裡），附近也沒有活著的敵人
    var left = {}; (L.spawns || []).forEach(function (s) { left[spKey(s)] = 1; });
    var clr = {}; (st.clr || []).forEach(function (k) { clr[k] = 1; });
    (L._spAll || []).forEach(function (s) { var k = spKey(s); if (!left[k] && !hostileNear(L, s.x + 0.5, s.y + 0.5, 9)) clr[k] = 1; });
    st.clr = Object.keys(clr);
    // 敵城：拆掉的器械、打破的城門、砍倒的帥旗、燒掉的糧倉、守軍士氣
    if (own !== q.fac) {
      var dead = {}; (st.dead || []).forEach(function (k) { dead[k] = 1; });
      L.ents.forEach(function (e) { if ((e.fort && !e.mine || e.siegeObj && e.siegeObj !== 'ram') && e.dead) dead[entKey(e)] = 1; });
      st.dead = Object.keys(dead);
      st.gates = (L.fortGates || []).filter(function (g) { return g.broken && !g.mine; }).map(function (g) { return g.side; });
      if (L.assault && L.assault.morale != null) st.mor = Math.round(L.assault.morale);
    }
  };

  // ---- 3. 進城後套用（器械、帥旗是進城後才陸續生成的，所以前幾秒持續檢查） ----
  var pend = null;
  function restoreNow(L) {
    var q = Q(), st = (q.mst || {})[L.city];
    L._spAll = (L.spawns || []).filter(function (s) { return !s.sideBoss && !s.cityBoss && !s.boss; }).map(function (s) { return { type: s.type, x: s.x, y: s.y }; });
    if (!st) return null;
    if (st.fog && L.seen) unpackFog(st.fog, L.seen);
    if (st.own !== q.own[L.city]) return null;                  // 換了主人：城防重來
    var clr = {}; (st.clr || []).forEach(function (k) { clr[k] = 1; });
    L.spawns = (L.spawns || []).filter(function (s) { return s.sideBoss || s.cityBoss || s.boss || !clr[spKey(s)]; });
    if (q.own[L.city] === q.fac) return null;
    return { L: L, dead: (st.dead || []).reduce(function (o, k) { o[k] = 1; return o; }, {}), gates: st.gates || [], mor: st.mor, t: 0, morDone: false };
  }
  function applyPend(dt) {
    if (!pend) return; var L = pend.L; if (G.L !== L) { pend = null; return; }
    pend.t += dt;
    (L.fortGates || []).forEach(function (g) { if (!g.mine && !g.broken && pend.gates.indexOf(g.side) >= 0 && S.Fort && S.Fort.breakGate) S.Fort.breakGate(L, g); });
    L.ents.forEach(function (e) {
      if (e.dead || e._pchk || !(e.fort && !e.mine || e.siegeObj && e.siegeObj !== 'ram')) return;
      e._pchk = 1;
      if (pend.dead[entKey(e)]) { e.dead = true; e.gone = 1; e.deathT = 0.01; e.xp = 0; e.noLoot = 1; e.quiet = 1; if (e.fgate && S.Fort && S.Fort.breakGate) S.Fort.breakGate(L, e.fgate); }
    });
    if (!pend.morDone && pend.mor != null && L.assault && L.assault.morale != null) { L.assault.morale = Math.min(L.assault.morale, pend.mor); pend.morDone = true; }
    if (pend.t > 6) pend = null;
  }

  var go0 = C.go, entering = false;
  C.go = function (id) {
    try { if (G.L && G.L.city) P.snap(G.L); } catch (e) { console.error(e); }
    seed();
    entering = true;                                   // 進城途中會存檔：那時地圖還是剛產生的樣子，不能拿來蓋掉記錄
    var r; try { r = go0.apply(this, arguments); } finally { entering = false; }
    try { if (G.L && G.L.city === id) pend = restoreNow(G.L); } catch (e) { console.error(e); }
    return r;
  };
  // 存檔前也記一次（重新整理網頁也不會丟）
  var save0 = G.save;
  G.save = function () { try { if (G.L && G.L.city && G.hero && G.hero.conq) P.snap(G.L); } catch (e) { console.error(e); } return save0.apply(this, arguments); };
  var up0 = G.update;
  G.update = function (dt) { var r = up0.apply(this, arguments); try { applyPend(dt || 0); } catch (e) { console.error(e); pend = null; } return r; };
  P._pend = function () { return pend; };
  P.packFog = packFog; P.unpackFog = unpackFog;
})(window.Sango);
