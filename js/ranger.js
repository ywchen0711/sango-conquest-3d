/*
 * 遊俠模式（積木版）
 *   建立角色時選「遊俠」：不屬於任何勢力，只有一座隱居處（不會被攻打），天下任一座城都能直接傳送過去
 *   看誰不順眼就打誰：打倒一座城的太守，由你決定這座城交給誰——相鄰的哪一個勢力，或是交給義軍（中立）
 *     被你打敗的勢力元氣大傷：接下來兩次諸侯攻伐都沒辦法出兵
 *   資料：h.ranger = 1（用自立門戶的架構，起家之城就是隱居處），h.conq.stun[勢力] = 還要停幾次
 */
(function (S) {
  'use strict';
  var G = S.G, C = S.Conq;
  if (!C) return;
  var R = S.Ranger = {};
  function on() { return !!(G.hero && G.hero.ranger); }
  R.on = on;

  // 任何城都能進；從相鄰城的城門進去（不會直接出現在城中心）
  var can0 = C.canEnter;
  C.canEnter = function (h, id) { return h && h.ranger ? true : can0.apply(this, arguments); };
  R.go = function (id) {
    var q = C.ensure(G.hero);
    if (q.own[id] === q.fac) return C.go(id);
    var from = (C.ADJ[id] || []).filter(function (n) { return q.own[n] !== q.own[id]; })[0] || C.ADJ[id][0];
    return C.go(id, from);
  };

  // 打倒太守：城交給誰由你決定
  var cap0 = C.capture;
  C.capture = function (id) {
    if (!on()) return cap0.apply(this, arguments);
    var h = G.hero, q = C.ensure(h), prev = q.own[id];
    if (prev === q.fac || q.own[id] === '_pending') return;
    var gold = 200 + C.lvl(h, id) * 40; h.gold += gold;
    G.msg('★ 打倒了 ' + C.facName(prev) + ' 在 ' + C.cityName(id) + ' 的太守！獲得賞金 ' + gold + ' 金', '#ffd070');
    S.sound && S.sound('levelup', G.me);
    if (prev !== 'neutral') { q.stun = q.stun || {}; q.stun[prev] = 2; G.msg(C.facName(prev) + ' 元氣大傷，接下來兩次攻伐無法出兵', '#e0b080'); }
    R.choose(id, prev);
    return true;
  };
  R.options = function (id, prev) {
    var q = C.ensure(G.hero), seen = {}, out = [];
    (C.ADJ[id] || []).forEach(function (n) { var f = q.own[n]; if (f && f !== prev && f !== q.fac && f !== 'neutral' && !seen[f]) { seen[f] = 1; out.push(f); } });
    out.push('neutral');
    return out;
  };
  R.give = function (id, f) {
    var q = C.ensure(G.hero), prev = q.own[id];
    q.own[id] = f;
    var el = document.getElementById('rgchoose'); if (el) el.remove();
    G.msg('〔遊俠〕' + C.cityName(id) + ' 交給了 ' + (f === 'neutral' ? '義軍（中立）' : C.facName(f)), '#e0d0a0');
    if (G.L && G.L.city === id) G.L.areaName = C.cityName(id) + '（' + (f === 'neutral' ? '義軍' : C.facName(f)) + '）';
    if (prev && prev !== 'neutral' && !Object.keys(q.own).some(function (k) { return q.own[k] === prev; })) G.msg(C.facName(prev) + ' 滅亡了！', '#ff9060');
    C.aiTurn(G.hero); C.hud(); G.save && G.save();
  };
  R.choose = function (id, prev) {
    var opts = R.options(id, prev), old = document.getElementById('rgchoose'); if (old) old.remove();
    var q = C.ensure(G.hero), size = function (f) { return Object.keys(q.own).filter(function (k) { return q.own[k] === f; }).length; };
    var el = document.createElement('div'); el.id = 'rgchoose';
    el.innerHTML = '<div class="rgbox"><h3>' + C.cityName(id) + ' 要交給誰？</h3><p class="hint">你是遊俠，不佔城池。把城交給誰，誰就壯大；交給義軍就誰都拿不到（之後各方會來搶）。</p>' +
      opts.map(function (f) { return '<button data-give="' + f + '"><b>' + (f === 'neutral' ? '義軍（中立）' : C.facName(f)) + '</b><small>' + (f === 'neutral' ? '不讓任何諸侯得利' : '目前 ' + size(f) + ' 城') + '</small></button>'; }).join('') + '</div>';
    document.body.appendChild(el);
    el.addEventListener('click', function (ev) { var b = ev.target.closest('[data-give]'); if (b) R.give(id, b.dataset.give); });
    q.own[id] = 'neutral';                                            // 還沒選之前先當作義軍
    R._pending = { id: id, prev: prev };
    // 自動練功中不會停下來等：10 秒沒選就交給義軍
    clearTimeout(R._t); R._t = setTimeout(function () { if (document.getElementById('rgchoose')) R.give(id, S.Auto && S.Auto.on ? 'neutral' : 'neutral'); }, 10000);
  };

  // 被打敗的勢力：接下來兩次攻伐不出兵
  var ai0 = C.aiTurn;
  C.aiTurn = function (h) {
    var q = h && h.conq, st = q && q.stun, hidden = {};
    if (st) Object.keys(st).forEach(function (f) {
      if (st[f] > 0) { st[f]--; Object.keys(q.own).forEach(function (k) { if (q.own[k] === f) { hidden[k] = f; q.own[k] = '_rest_' + f; } }); }
    });
    var FA = C.FACTIONS, tmp = {};
    Object.keys(hidden).forEach(function (k) { var f = hidden[k]; if (!FA['_rest_' + f]) { FA['_rest_' + f] = Object.assign({}, FA[f], { rest: 1 }); tmp['_rest_' + f] = 1; } });
    var atk0 = C.atkOk; C.atkOk = function (a, b) { if (/^_rest_/.test(a)) return false; return atk0 ? atk0.apply(this, arguments) : true; };
    try { return ai0.apply(this, arguments); }
    finally {
      C.atkOk = atk0;
      Object.keys(hidden).forEach(function (k) { if (q.own[k] === '_rest_' + hidden[k]) q.own[k] = hidden[k]; });
      Object.keys(tmp).forEach(function (k) { delete FA[k]; });
    }
  };

  // HUD：遊俠不算城數
  var hud0 = C.hud;
  C.hud = function () {
    var r = hud0.apply(this, arguments);
    if (on()) { var el = document.getElementById('conqhud'); if (el) el.textContent = '遊俠 ' + G.hero.name + '　隱居處：' + C.cityName(C.FACTIONS[G.hero.conq.fac].cap) + '　（G 天下地圖，任一城都能傳送）'; }
    return r;
  };
  // 天下地圖城池面板：每座城都有「傳送到此城」
  if (S.State && S.State.panelHtml) {
    var ph0 = S.State.panelHtml;
    S.State.panelHtml = function (k) {
      var s = ph0.apply(this, arguments);
      if (!on() || /data-go=/.test(s)) return s;
      var here = G.L && G.L.city === k;
      return s + '<button data-rgo="' + k + '"' + (here ? ' disabled' : '') + '><b>傳送到此城</b><small>' + (here ? '已經在這裡' : '遊俠可以去任何地方') + '</small></button>';
    };
    document.addEventListener('click', function (ev) {
      var b = ev.target.closest && ev.target.closest('[data-rgo]'); if (!b || b.disabled) return;
      ev.stopPropagation(); var m = document.getElementById('conqmap'); if (m) m.remove(); R.go(b.dataset.rgo);
    }, true);
  }
  // 自立門戶的「統一天下」不適用
  var win0 = C.checkWin;
  C.checkWin = function (h) { if (h && h.ranger) return; return win0.apply(this, arguments); };
})(window.Sango);
