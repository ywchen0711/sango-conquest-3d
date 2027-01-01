/*
 * 自動練功：自動打怪、放技能、撿寶、開寶箱、探索地圖、下樓或原地刷
 * 背包滿 / 沒藥水時自動開傳送門回營地賣東西、補藥水，再傳送回來
 */
(function (S) {
  'use strict';
  var G = S.G, A = S.Auto = { on: false, state: '', t: 0 };

  var DEF = {
    mode: 'push',      // push: 清完往下一層；farm: 在同一層反覆刷
    maxFloor: 30,      // 推進到這層就停下來原地刷
    pick: 'magic',     // 撿取：all / magic / rare / unique
    sell: 'magic',     // 回城時賣掉：normal / magic / rare (含以下品質)
    keep: '0.25',      // 賣東西時保留有特殊數值的藍/黃裝 (S.KEEP_LEVELS；自動練功和背包的批次賣都用這個)
    hpPct: 45,         // 生命低於這個比例喝藥
    potHp: 10, potMp: 5,
    points: true,      // 自動配技能點、能力點
    equip: true,       // 自動換上更好的裝備
    gmode: 'bal',      // 自動換裝的評估目標 (S.Advisor.MODES：bal / off / def / mf)
    clear: true,       // 清完整層才離開 (false：看到出口就走)
    plan: ''           // 照筆記本裡哪一則配裝建議走 (筆記 id；空的 = 內建判斷)
  };
  var QRANK = { normal: 0, magic: 1, rare: 2, set: 3, unique: 3, runeword: 3 };
  // 天下爭霸：下一座要去的城（相鄰的敵城；沒有就沿著我軍城池往最近的敵城走）
  function nextCity(cq, from) {
    var C = S.Conq, prev = {}, Q = [from]; prev[from] = from;
    while (Q.length) {
      var c = Q.shift();
      if (c !== from && cq.own[c] !== cq.fac) { while (prev[c] !== from) c = prev[c]; return c; }
      (C.ADJ[c] || []).forEach(function (n) { if (prev[n] == null) { prev[n] = c; Q.push(n); } });
    }
    return null;
  }
  // 附近練功：場上的敵人少於 8 個就從 18 格外補幾批（用這張地圖原本的出怪點）
  function refill(L, me) {
    if (!L._sp0 || !L._sp0.length) return;
    if ((L._refT || 0) > A.clock) return; L._refT = A.clock + 8;
    var foes = L.ents.filter(function (e) { return e.kind === 'mon' && !e.dead && !e.fort && e.side !== 0; }).length;
    if (foes >= 8 || L.spawns.length >= 3) return;
    var far = L._sp0.filter(function (s) { return dist(me, s) > 18 && dist(me, s) < 60 && !L.solid(s.x + 0.5, s.y + 0.5); });
    for (var i = 0; i < 3 && far.length; i++) { var s0 = far.splice(Math.floor(Math.random() * far.length), 1)[0], c = {}; for (var kk in s0) c[kk] = s0[kk]; c.mlvl = L.mlvl; L.spawns.push(c); }
  }
  // 太強的在野武將（高主角 8 級以上）沒被驚動就別去惹
  function tooStrong(e, h) { return !e.awake && (e.ancient || (e.wild && e.wildLv > (h.lvl || 1) + 8)); }   // 上古之主：沒被驚動就不去惹
  // ---- 在我方城池練功：開地圖 → 剿山寨／打在野武將 → 換到別座我方城池（進出會讓山寨、山洞重新長人） ----
  // 不在原地繞：20 秒內沒走開 6 格、也沒得到經驗，就放棄目前的目標；在同一城連續卡住 3 次就換城
  function watch(L, me, h, dt) {
    var w = A.wd;
    if (!w || w.L !== L) w = A.wd = { L: L, x: me.x, y: me.y, xp: h.xp, lv: h.lvl, t: 0, n: 0 };
    w.t += dt;
    if (Math.hypot(me.x - w.x, me.y - w.y) > 6 || h.xp !== w.xp || h.lvl !== w.lv) { w.x = me.x; w.y = me.y; w.xp = h.xp; w.lv = h.lvl; w.t = 0; return false; }
    if (w.t < 20) return false;
    w.t = 0; w.n++;
    if (A.farmT) { var t = A.farmT; if (t.e) t.e.autoNoReach = A.clock + 60; if (t.fog != null) for (var dy = -6; dy <= 6; dy++) for (var dx = -6; dx <= 6; dx++) { var j = t.fog + dy * L.w + dx; if (j >= 0 && j < L.w * L.h) L.seen[j] = 1; } }
    A.farmT = null; A.ft = null; me.path = null;
    G.msg('自動練功：這裡卡住了，換個目標', '#c0b090');
    return true;
  }
  function lairTarget(L, me, h, maxD) {
    var best = null, bd = maxD;
    L.ents.forEach(function (e) {
      if (e.dead || e.kind !== 'mon' || e.side === 0 || !(e.lair || e.wild) || tooStrong(e, h) || e.autoNoReach > A.clock) return;
      var d = dist(me, e); if (d < bd) { bd = d; best = e; }
    });
    return best;
  }
  function farmCity(cq, from) {                         // 下一座要去的我方城池（直接傳送）：還沒開完地圖的優先，其次最久沒去的
    var C = S.Conq, rg = G.hero && G.hero.ranger, order = Object.keys(cq.own).filter(function (k) { return (rg || cq.own[k] === cq.fac) && k !== from; });   // 遊俠：天下每座城都去
    if (!order.length) return null;
    var fd = cq.fogDone || {}, vis = cq.farmVisit || {};
    order.sort(function (a, b) { return ((fd[a] ? 1 : 0) - (fd[b] ? 1 : 0)) || ((vis[a] || 0) - (vis[b] || 0)); });
    return order[0];
  }
  function farm(L, me, h, cq, dt) {
    if (L.ancRoom) {                                 // 上古秘境：自己走進來的，就去挑戰上古之主；打完（或沒有）就出去
      var ab = L.ents.filter(function (e) { return e.ancient && !e.dead; })[0];
      if (ab) { A.state = '挑戰上古之主 ' + (ab.ancientName || ''); A.farmT = { e: ab }; if (Math.hypot(ab.x - me.x, ab.y - me.y) < 9) ab.awake = true; go(ab.x, ab.y); return true; }
      var ex = L.objs.filter(function (o) { return o.kind === 'cavein' && o.anc === 'out'; })[0];
      A.state = '離開秘境'; if (!L.items.length || A.cityT > 20) { if (S.Ancient && S.Ancient.leave) S.Ancient.leave(); } else if (ex) go(ex.x, ex.y);
      A.cityT = (A.cityT || 0) + dt; return true;
    }
    cq.farmVisit = cq.farmVisit || {}; if (!A.farmIn || A.farmIn !== L) { A.farmIn = L; cq.farmVisit[L.city] = Date.now(); A.cityT = 0; A.postFog = 0; }
    A.cityT = (A.cityT || 0) + dt;
    var near = lairTarget(L, me, h, 25);
    if (near) { A.state = '剿山寨／在野武將'; A.farmT = { e: near }; if (!go(near.x, near.y)) near.autoNoReach = A.clock + 30; return true; }
    var ft = nextFrontier(L, me);
    if (ft) { A.state = '開地圖（戰爭迷霧）'; A.farmT = { fog: Math.floor(ft.y) * L.w + Math.floor(ft.x) }; if (!go(ft.x, ft.y)) L.seen[A.farmT.fog] = 1; return true; }
    (cq.fogDone = cq.fogDone || {})[L.city] = 1;
    A.postFog = (A.postFog || 0) + dt;
    var campsLeft = (L.lairs || []).some(function (a) { return !a.done; });
    var leave = A.postFog > 150 || (A.wd && A.wd.n >= 3) || (!campsLeft && A.postFog > 20);
    var far = leave ? null : lairTarget(L, me, h, 1e9);
    if (far) { A.state = '剿山寨／在野武將'; A.farmT = { e: far }; if (!go(far.x, far.y)) far.autoNoReach = A.clock + 30; return true; }
    // 這座城沒事做了：換到別座我方城池（回來時山寨、山洞會重新長人）
    var nx = farmCity(cq, L.city);
    if (nx && (leave || !far)) {
      A.state = '換城練功：傳送到' + S.Conq.cityName(nx); A.farmT = null; A.floorT = 0; A.wd = null; A.postFog = 0; A.ft = null;
      G.msg('自動練功：' + S.Conq.cityName(L.city) + ' 練得差不多了，傳送到 ' + S.Conq.cityName(nx), '#c8e0a0');
      if (S.Ranger && G.hero.ranger) S.Ranger.go(nx); else S.Conq.go(nx);
      return true;
    }
    return false;                                        // 只有一座城：照舊在附近找怪、巡邏
  }
  function patrolPt(L, me) {
    for (var t = 0; t < 12; t++) { var x = me.x + (Math.random() - 0.5) * 40, y = me.y + (Math.random() - 0.5) * 40; if (x > 1 && y > 1 && x < L.w - 1 && y < L.h - 1 && !L.solid(x, y) && (!L.reach || L.reach[Math.floor(y) * L.w + Math.floor(x)] >= 0)) return { x: x, y: y }; }
    return null;
  }
  A.cfg = function () {
    var h = G.hero; h.auto = h.auto || {};
    for (var k in DEF) if (h.auto[k] == null) h.auto[k] = DEF[k];
    return h.auto;
  };

  A.toggle = function (v) {
    A.on = v == null ? !A.on : !!v;
    A.state = A.on ? '開始' : '';
    A.floorT = 0; A.deaths = []; A.trip = null; A.stuck = 0;
    if (G.me) { G.me.path = null; G.pending = null; }
    G.msg(A.on ? '自動練功：開啟（按 A 關閉）' : '自動練功：關閉', A.on ? '#80ff80' : '#c0c0c0');
    if (A.on && G.hero) A.cfg();
  };

  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
  function seen(L, o) { return L.town || L.seen[Math.floor(o.y) * L.w + Math.floor(o.x)]; }
  // 走過去要多久：遠的目標 (支線入口、出口) 不能用固定 6 秒就放棄
  function walkLim(p) { A.pickLim = 4 + p.length / Math.max(2, G.st.speed || 4) * 1.6; }
  function go(x, y) { var me = G.me, dd = Math.hypot(x - me.x, y - me.y); me.path = S.findPath(G.L, me.x, me.y, x, y, Math.min(90000, Math.max(8000, Math.round(dd * dd * 1.2)))); if (me.path) walkLim(me.path); return !!me.path; }   // 地圖變大：遠的目標要多搜一點
  // 有路、而且不用繞一大圈 (峭壁、牆後面的東西繞太遠就不去，免得走過去又放棄、來回走)
  function goNear(x, y, ratio) {
    var me = G.me, p = S.findPath(G.L, me.x, me.y, x, y, 8000);
    if (!p || p.length > Math.hypot(x - me.x, y - me.y) * (ratio || 2.5) + 10) return 0;
    me.path = p; walkLim(p);
    return p.length || 1;
  }

  // ---- 自動配點 ----
  A.spendPoints = function () {
    var h = G.hero, C = S.CLASSES[h.cls], any = false;
    var barTrees = {};
    h.bar.forEach(function (id) { if (id) barTrees[S.SKILLS[id].tree] = 1; });
    // 快捷列上攻擊技能的連動來源 (投點會讓主力技能變強)
    var feeds = {};
    h.bar.forEach(function (id) { if (id && S.SKILLS[id].syn) S.SKILLS[id].syn.forEach(function (s) { if (S.SKILLS[s.id].tree !== S.SKILLS[id].tree) feeds[s.id] = (feeds[s.id] || 0) + s.pct; }); });
    var PN = S.Advisor && S.Advisor.planNote(h), P = PN && PN.plan;
    // 照筆記本的計畫：依序把每個技能點到計畫的等級
    var planPick = function () {
      for (var k = 0; k < P.order.length; k++) { var o = P.order[k]; if ((h.skills[o[0]] || 0) < o[1] && S.canLearn(h, o[0])) return o[0]; }
      return null;
    };
    var TB = { bolt: 5, nova: 3, melee: 5, shot: 5, summon: 5, spin: 3, area: 3, aura: 2, curse: 1, trap: 3, buff: 1, passive: 2, dash: 0, heal: 1 };
    while (h.skillPts > 0) {
      var id = null;
      if (P) {
        id = planPick();
        if (!id && h.lvl > P.until) { P = S.Advisor.renewPlan(h, PN); id = planPick(); }
      }
      if (!id) {
        var ids = S.CLASS_SKILLS[h.cls].filter(function (id) { return S.canLearn(h, id); });
        if (!ids.length) break;
        ids.sort(function (a, b) { return score(b) - score(a); });
        id = ids[0];
      }
      var sk = S.SKILLS[id], first = !h.skills[id];
      h.skills[id] = (h.skills[id] || 0) + 1; h.skillPts--; any = true;
      if (first && sk.type !== 'passive' && h.bar.indexOf(id) < 0) { var e = h.bar.indexOf(null); if (e >= 0) h.bar[e] = id; }
      if (first && sk.type !== 'passive') G.msg('自動學會：' + sk.name, '#a0e0ff');
    }
    function score(id) {
      var sk = S.SKILLS[id], has = h.skills[id] || 0, onBar = h.bar.indexOf(id) >= 0, nTrees = Object.keys(barTrees).length;
      // 復活技能：30 級起把那棵樹點通，學會後點到 10 級
      var rv = S.REVIVE_SKILLS && S.REVIVE_SKILLS[h.cls];
      if (rv && h.lvl >= 30) {
        if (id === rv && has < 10) return 900 - has;
        if (!has) for (var q = S.SKILLS[rv].pre; q; q = S.SKILLS[q].pre) if (q === id && !h.skills[rv]) return 850 - sk.tier;
      }
      // 1) 主力樹裡剛解鎖的新招先學 1 點  2) 升級快捷列上需求等級最高的攻擊技能  3) 最多開 3 棵樹
      if (!has && barTrees[sk.tree]) return 1000 + sk.req;
      if (!has && nTrees < 3 && (TB[sk.type] || 0) >= 3) return 500 + (TB[sk.type] || 0) * 10 - sk.req;
      if (!has && feeds[id] && nTrees < 4 && h.lvl >= 12) return 450 + feeds[id];
      if (!has) return -1000;
      var atk = ['melee', 'shot', 'bolt', 'nova', 'area', 'spin', 'trap', 'summon'].indexOf(sk.type) >= 0;
      return (onBar && atk ? 300 : 0) + (feeds[id] ? 180 + feeds[id] * 4 : 0) + (sk.type === 'passive' ? 150 : 0) + (sk.type === 'aura' ? 120 : 0) + sk.req * 5 - has * 4;
    }
    if (P && P.stat) {           // 屬性點照計畫的比例
      P.spent = P.spent || [0, 0, 0, 0];
      while (h.statPts >= 1) {
        var all = P.spent.reduce(function (a, b) { return a + b; }, 0) + 1, bi = 0, bd = -1e9;
        for (var q = 0; q < 4; q++) { var dd = P.stat[q] * all - P.spent[q]; if (dd > bd) { bd = dd; bi = q; } }
        h.attr[bi]++; P.spent[bi]++; h.statPts--; any = true;
      }
      return any;
    }
    var mi = { str: 0, dex: 1, vit: 2, ene: 3 }[C.main] || 0;
    while (h.statPts >= 5) { h.attr[mi] += 2; h.attr[2] += 2; h.attr[mi === 3 ? 0 : 3] += 1; h.statPts -= 5; any = true; }
    if (h.statPts > 0) { h.attr[2] += h.statPts; h.statPts = 0; any = true; }
    return any;
  };

  // ---- 自動換裝 ----
  // 一律交給配裝模型 (S.Advisor.bestGear)：把每件候選裝備真的穿到模擬角色身上，
  // 用遊戲本身的公式算技能每秒傷害、等效生命、抗性、套裝 / 符文之語 / 流派加成，選分數最高的整套。
  // 武器只在職業本來的類型 (近戰 / 遠程 / 法杖) 裡挑，不會讓弓手拿劍、法師拿斧。
  A.equipBetter = function (force) {
    var h = G.hero, Adv = S.Advisor; if (!Adv) return false;
    var PN = Adv.planNote(h), mode = PN ? PN.plan.mode : (Adv.MODES[A.cfg().gmode] ? A.cfg().gmode : 'bal');
    var sig = h.inv.length + ':' + (h.inv[h.inv.length - 1] || {}).id + ':' + h.lvl + ':' + !!G.L.town + ':' + mode + ':' +
      S.SLOT_KEYS.map(function (s) { return (h.equip[s] || {}).id || ''; }).join(',');
    if (!force && sig === A.gearSig) return false;
    A.gearSig = sig;
    // 換完一輪後候選會變 (套裝湊齊、抗性補滿)，再算到沒有進步為止
    var n = 0, names = [], b = null, f = null, gain = 1;
    for (var round = 0; round < 3; round++) {
      var plan = Adv.bestGear(h, mode, { noStash: !S.market(), keepKind: true });
      if (!plan.changes.length || plan.gain < 0.01) break;
      var m = Adv.applyGear(plan); if (!m) break;
      n += m; gain *= 1 + plan.gain; b = b || plan.before; f = plan.after;
      plan.changes.forEach(function (c) { var t = c.to ? S.itemName(c.to) : '卸下' + S.SLOTS[c.slot]; if (names.indexOf(t) < 0) names.push(t); });
    }
    if (n) {
      G.msg('自動換裝（' + (PN ? '照筆記・' : '模型評估・') + Adv.MODES[mode].name + '）：' + names.join('、') +
        '　評分 +' + ((gain - 1) * 100).toFixed(1) + '%（輸出 ' + pct(f.dmg / b.dmg) + '、生存 ' + pct(f.def.ehp / b.def.ehp) + '）', '#80e080');
      A.gearSig = null;
    }
    return n > 0;
  };
  function pct(r) { r = (r - 1) * 100; return (r >= 0 ? '+' : '') + r.toFixed(0) + '%'; }

  // ---- 營地：賣東西、補藥水、存倉庫 ----
  A.townService = function () {
    var h = G.hero, c = A.cfg(), gain = 0, n = 0;
    h.inv = h.inv.filter(function (it) {
      if (!it.potion && !it.elixir && it.rune == null && !it.sockets && QRANK[it.q] <= QRANK[c.sell] && it.q !== 'unique' && it.q !== 'set' && it.q !== 'runeword' && !S.keepSpecial(it, c.keep)) { gain += S.itemValue(it); n++; return false; }
      return true;
    });
    h.gold += gain;
    var price = G.api.potPrice(), bought = 0;
    while (h.pots.hp < c.potHp && h.gold >= price) { h.gold -= price; h.pots.hp++; bought++; }
    while (h.pots.mp < c.potMp && h.gold >= price) { h.gold -= price; h.pots.mp++; bought++; }
    // 背包太滿：好東西放倉庫
    while (h.inv.length > G.api.INV_MAX - 8 && G.api.putItem(h.stash, h.inv[0], G.api.STASH_MAX)) h.inv.shift();
    G.msg((S.Conq ? '城中整補：' : '營地：') + '賣掉 ' + n + ' 件得 ' + gain + ' 金，買了 ' + bought + ' 瓶藥水', '#f8d838');
    if (n || bought) S.sound('coin');
    G.save();
  };

  // ---- 探索：最近的未探索地面 ----
  function frontier(L, me) {
    var W = L.w, H = L.h, start = Math.floor(me.y) * W + Math.floor(me.x), zone = L.zoneId ? L.zoneId[start] : 0;
    var vis = new Uint8Array(W * H), q = [start], head = 0; vis[start] = 1;
    while (head < q.length) {
      var i = q[head++];
      if (!L.seen[i] && (!zone || L.zoneId[i] === zone)) return { x: i % W + 0.5, y: Math.floor(i / W) + 0.5 };
      var x = i % W, y = (i - x) / W;
      var nb = [i - 1, i + 1, i - W, i + W];
      for (var k = 0; k < 4; k++) {
        var j = nb[k];
        if (j < 0 || j >= W * H || vis[j] || !L.walk(j)) continue;
        if ((k === 0 && x === 0) || (k === 1 && x === W - 1)) continue;
        vis[j] = 1; q.push(j);
      }
    }
    return null;
  }

  // 選定一個探索目標就走到看見它為止，不要每 1.5 秒換一個方向 (會來回走)
  function nextFrontier(L, me) {
    var t = A.ft;
    if (t && t.L === L && !L.seen[t.i]) return t;
    t = frontier(L, me);
    A.ft = t ? { L: L, i: Math.floor(t.y) * L.w + Math.floor(t.x), x: t.x, y: t.y } : null;
    return A.ft;
  }

  // 珍貴的東西 (符石、靈藥、有孔、傳奇/套裝/符文之語)：找更遠、繞路也去，放棄只是暫時的
  function precious(g) { var it = g.it; return !!it && (it.rune != null || it.elixir || it.sockets || it.q === 'unique' || it.q === 'set' || it.q === 'runeword'); }
  function giveUp(g) { if (precious(g) && (g.tries = (g.tries || 0) + 1) < 4) g.skipT = (G.time || 0) + 12; else g.skip = 1; }
  function wantItem(g) {
    if (g.skip || g.skipT > (G.time || 0)) return false;
    if (g.gold) return true;
    if (g.it.potion) return G.hero.pots[g.it.potion] < 30;
    if (g.it.elixir || g.it.rune != null || g.it.sockets) return G.api.canPut(G.hero.inv, g.it, G.api.INV_MAX);
    return QRANK[g.it.q] >= QRANK[A.cfg().pick] && G.hero.inv.length < G.api.INV_MAX;
  }

  // ---- 戰鬥 ----
  function fight(L, me, h, foe) {
    var ids = h.bar.filter(Boolean), d = dist(me, foe);
    if (d > 6.8) { if (!me.path || !me.path.length) go(foe.x, foe.y); return; }
    var atk = ids.filter(function (id) { var sk = S.SKILLS[id]; return ['melee', 'shot', 'bolt', 'nova', 'area', 'spin', 'trap', 'curse', 'dash'].indexOf(sk.type) >= 0 && !sk.blink; })
                 .sort(function (a, b) { return S.SKILLS[b].req - S.SKILLS[a].req || S.slvl(h, b) - S.slvl(h, a); });
    for (var i = 0; i < atk.length; i++) {
      var id = atk[i], sk = S.SKILLS[id], mp = (sk.mp || 0) + Math.floor(S.slvl(h, id) / 4);
      if (me.mp < mp || (sk.cd && me.cds[id] > 0)) continue;
      if ((sk.type === 'nova' || sk.type === 'spin') && d > (sk.radius || 2)) continue;
      if (sk.type === 'curse' && foe.buffs.some(function (b) { return b.id === 'curse'; })) continue;
      if (sk.type === 'trap' && L.ents.filter(function (e) { return e.kind === 'trap' && e.skill === id; }).length >= sk.max) continue;
      if (sk.type === 'dash' && d < 2.5) continue;
      if (sk.type === 'melee' && d > 1.6) { G.pending = { id: id, target: foe }; return; }
      if (S.cast(id, foe.x, foe.y, foe)) { me.path = null; return; }
    }
    G.pending = { target: foe, keep: true, melee: !G.st.ranged };
  }
  function upkeep(L, me, h) {
    var ids = h.bar.filter(Boolean);
    for (var i = 0; i < ids.length; i++) {
      var id = ids[i], sk = S.SKILLS[id];
      var PA = S.Advisor && S.Advisor.planNote(h), pa = PA && PA.plan.aura;
      if (sk.type === 'aura' && pa && h.skills[pa] && h.bar.indexOf(pa) >= 0) { if (id === pa && h.aura !== id && S.cast(id, me.x, me.y)) return true; continue; }
      if (sk.type === 'aura' && h.aura !== id && (!h.aura || S.slvl(h, id) > S.slvl(h, h.aura) || h.bar.indexOf(h.aura) < 0)) { if (S.cast(id, me.x, me.y)) return true; }
      if (sk.type === 'buff' && !me.buffs.some(function (b) { return b.id === id; }) && me.mp > me.maxMp * 0.4) { if (S.cast(id, me.x, me.y)) return true; }
      if (sk.type === 'heal' && me.hp < me.maxHp * 0.6 && me.mp > sk.mp) { if (S.cast(id, me.x, me.y)) return true; }
      if (sk.type === 'summon') {
        var lv = S.slvl(h, id), cap = Math.min(sk.max || 1, (sk.count || 1) + (sk.per ? Math.floor((lv - 1) / sk.per) : 0));
        var have = L.ents.filter(function (e) { return e.kind === 'minion' && e.skill === id && !e.dead; }).length;
        if (have < cap && me.mp > (sk.mp || 0) + 5) { if (S.cast(id, me.x + 1, me.y)) return true; }
      }
    }
    return false;
  }

  function goTown(reason) {
    var L = G.L;
    if (S.Conq) {                                   // 天下爭霸：沒有營地，回最近的我軍城池整補，再回原本的城
      if (S.Siege && S.Siege.active()) return;
      var cq = G.hero.conq; A.backTo = S.market() ? null : cq.last;
      A.trip = { back: true, wait: 1.2, conq: 1 }; A.state = reason;
      if (!S.market()) G.goHome();
      return;
    }
    G.api.townPortal();
    var p = L.objs.filter(function (o) { return o.kind === 'portal' && o.town; })[0];
    if (!p) return;
    A.trip = { back: true, wait: 1.2 };
    A.state = reason;
    G.interact(p);
  }

  // ---- 躲地上的法術圈 (預警圈、隕石、持續燃燒的地面…) ----
  function hot(L, x, y, pad) {
    for (var i = 0; i < L.areas.length; i++) { var a = L.areas[i];
      if (a.side === G.me.side || a.t >= a.delay + a.dur + 0.05) continue;
      if (Math.hypot(x - a.x, y - a.y) <= a.r + pad) return a; }
    return null;
  }
  A.hot = hot;
  // 逃跑路線不要穿過別的圈 (自己現在站的圈不算)
  function crosses(L, me, x, y) {
    var l = Math.hypot(x - me.x, y - me.y), n = Math.ceil(l / 0.4);
    for (var i = 0; i < L.areas.length; i++) { var a = L.areas[i];
      if (a.side === me.side || a.t >= a.delay + a.dur + 0.05 || Math.hypot(me.x - a.x, me.y - a.y) <= a.r + 0.35) continue;
      for (var k = 1; k < n; k++) { var px = me.x + (x - me.x) * k / n, py = me.y + (y - me.y) * k / n; if (Math.hypot(px - a.x, py - a.y) <= a.r + 0.3) return true; }
    }
    return false;
  }
  function dodge(L, me, foe, dt) {
    if (!L.areas.length) { A.dodgeTo = null; return false; }
    if (!hot(L, me.x, me.y, 0.35)) {
      A.dodgeTo = null;
      return false;
    }
    var D = A.dodgeTo;
    if (D) {                                     // 卡在牆角走不過去：換一個點
      var dd = Math.hypot(D.x - me.x, D.y - me.y);
      if (D.best == null || dd < D.best - 0.05) { D.best = dd; D.t = 0; } else D.t += dt;
      if (D.t > 0.2) { (A.badSpots = A.badSpots || []).push({ x: D.x, y: D.y }); if (A.badSpots.length > 12) A.badSpots.shift(); D = null; }
    }
    if (!D || hot(L, D.x, D.y, 0.45) || Math.hypot(D.x - me.x, D.y - me.y) < 0.15) {
      D = null;
      var best = 1e9, R = G.st.ranged ? 5 : 1.2;
      [0.9, 1.5, 2.2, 3, 4, 5.2].some(function (r) {
        for (var k = 0; k < 16; k++) {
          var ang = k / 16 * Math.PI * 2, x = me.x + Math.cos(ang) * r, y = me.y + Math.sin(ang) * r;
          if (L.solid(x, y) || L.solid(x + 0.3, y) || L.solid(x - 0.3, y) || L.solid(x, y + 0.3) || L.solid(x, y - 0.3) || hot(L, x, y, 0.45) || (S.walkLine && !S.walkLine(L, me.x, me.y, x, y)) || crosses(L, me, x, y) || (A.badSpots || []).some(function (q) { return Math.hypot(q.x - x, q.y - y) < 0.6; })) continue;
          // 越近越好；有目標時盡量留在打得到的距離，別一路退到怪堆裡
          var sc = r + (foe ? Math.abs(Math.hypot(foe.x - x, foe.y - y) - R) * 0.3 : 0);
          L.ents.forEach(function (e) { if (!e.dead && e.side !== me.side && e.kind !== 'trap' && Math.hypot(e.x - x, e.y - y) < 1.2) sc += 1.5; });
          if (sc < best) { best = sc; D = { x: x, y: y }; }
        }
        return !!D;
      });
      A.dodgeTo = D;
    }
    if (!D) return false;
    me.path = [{ x: D.x, y: D.y }]; G.pending = null; A.state = '閃避法術圈';
    A.dodges = (A.dodges || 0) + 1;
    return true;
  }

  A.tick = function (dt) {
    tick0(dt);
    var L = G.L, me = G.me;       // 其他動作排好路線之後再檢查一次：下一步會踩進法術圈就停下
    if (A.on && L && me && !L.town && !me.dead && !A.dodgeTo && me.path && me.path.length && L.areas.length && !hot(L, me.x, me.y, 0.35)) {
      var n = me.path[0]; if (hot(L, n.x, n.y, 0.3)) { me.path = null; if (G.pending && !G.pending.item && !G.pending.obj) G.pending = null; A.state = '等法術圈消失'; }
    }
  };
  function tick0(dt) {
    if (!A.on || !G.hero || !G.L) return;
    var L = G.L, me = G.me, h = G.hero, c = A.cfg();
    if (G.dead || me.dead) { A.state = '倒下了'; return; }
    if (G.autoHold > 0) { G.autoHold -= dt; A.state = '手動操作中'; return; }
    if (S.Conq && !L.city && !L.town && !L.ancRoom) { A.state = '回到天下爭霸的城池'; A.floorT = 0; S.Conq.resume(h); return; }   // 天下爭霸：不在魔域的關卡練功
    if (c.points && (h.skillPts || h.statPts >= 1) && A.spendPoints()) G.refresh();
    if (c.points && S.Para && h.para && h.para.pts > 0) {                 // 巔峰點：照配裝評分 (有指定筆記就用筆記的模式)
      var pn = S.Advisor && S.Advisor.planNote(h);
      if (S.Para.autoSpend(h, pn ? pn.plan.mode : (S.Advisor ? S.Advisor.mode : 'bal'))) { G.refresh(); G.save(); }
    }
    A.equipT = (A.equipT || 0) - dt;
    if (c.equip && A.equipT <= 0) { A.equipT = 2; if (A.equipBetter()) G.refresh(); }

    // ---- 在營地 ----
    if (L.town || (S.Conq && A.trip && A.trip.conq && S.market())) {
      A.trip = A.trip || { back: false, wait: 1.2 };
      A.trip.wait -= dt;
      A.state = S.Conq ? '在城中整補' : '在營地整補';
      if (A.trip.wait > 0) return;
      if (!A.trip.done) { A.trip.done = true; A.townService(); A.trip.wait = 0.8; return; }
      if (h.inv.length >= G.api.INV_MAX - 2 && h.stash.length >= G.api.STASH_MAX) { A.toggle(false); G.msg('背包和倉庫都滿了，自動練功停止', '#ff8080'); return; }
      var portal = L.objs.filter(function (o) { return o.kind === 'portal'; })[0];
      A.trip = null;
      if (portal && G.portal) G.interact(portal);
      else if (S.Conq) { var bk = A.backTo; A.backTo = null; if (bk && bk !== L.city) { h.conq.last = bk; S.Conq.resume(h); } }              // 天下爭霸：回到上次的城池，不去魔域的關卡
      else if (A.lastMaze && S.Maze) S.Maze.go(A.lastMaze);
      else if (A.lastRegion != null && S.Relief) S.Relief.go(A.lastRegion, null, 'wp');
      else G.goFloor(Math.max(1, Math.min(c.maxFloor, A.lastFloor || h.wp[h.diff] || 1)));
      A.floorT = 0;
      return;
    }

    // ---- 地城 ----
    if (A.lastFloor !== L.floor) A.floorT = 0;
    A.lastFloor = L.floor; A.lastRegion = L.relief ? L.region : null;
    A.lastMaze = L.maze && S.Maze ? S.Maze.resumeAt(h, L.maze) : null;      // 死亡迷宮：回城後從檢查點再進去
    A.floorT = (A.floorT || 0) + dt;
    A.potT = (A.potT || 0) - dt; A.mpT = (A.mpT || 0) - dt;
    if (me.hp < me.maxHp * c.hpPct / 100 && h.pots.hp && A.potT <= 0) { G.api.drink('hp'); A.potT = 1.2; }
    if (me.mp < me.maxMp * 0.15 && h.pots.mp && A.mpT <= 0) { G.api.drink('mp'); A.mpT = 1.5; }
    if (me.busy > 0) return;
    if (dodge(L, me, A.foe && !A.foe.dead ? A.foe : null, dt)) return;

    A.clock = (A.clock || 0) + dt;
    if (c.mode === 'farm' && L.city && S.Conq && watch(L, me, h, dt)) { if (A.foe) A.foe.autoNoReach = A.clock + 30; A.foe = null; return; }   // 不在原地繞
    var foe = null, fd = 9;
    L.ents.forEach(function (e) { if (e.dead || e.side === 0 || e.kind === 'trap' || e.autoNoReach > A.clock || tooStrong(e, h)) return; var dd = dist(me, e); if (dd < fd) { fd = dd; foe = e; } });
    if (foe && !L.los(me.x, me.y, foe.x, foe.y)) foe = null;
    if (foe && S.Terrain && S.Terrain.heroBlocked(me, foe)) { foe.autoNoReach = A.clock + 3; foe = null; }   // 直射打不上高台：先換別隻
    // 打不到又走不過去 (峭壁上下) 的怪：先忽略幾秒
    if (foe && dist(me, foe) > (G.st.ranged ? 6.5 : 1.4)) {
      var pth = S.findPath(L, me.x, me.y, foe.x, foe.y, 4000);
      if (!pth || pth.length > dist(me, foe) * 3 + 8) { foe.autoNoReach = A.clock + 4; foe = null; }
    }
    // 需要回城：背包快滿、沒生命藥水 (而且有錢買)
    if (!foe) {
      var full = h.inv.length >= G.api.INV_MAX - 1;
      var noPots = h.pots.hp === 0 && h.gold >= G.api.potPrice() * 3;
      if (full || noPots) { goTown(full ? '背包滿了，回城' : '藥水用完，回城'); return; }
    }
    if (upkeep(L, me, h)) return;
    A.foe = foe;
    if (foe) { A.state = '戰鬥中'; fight(L, me, h, foe); A.stuck = 0; return; }
    if (G.pending && G.pending.target && !G.pending.target.dead && dist(me, G.pending.target) < 12) return;
    if (G.pending && (G.pending.item || G.pending.obj)) {
      A.pickT = (A.pickT || 0) + dt;
      if (A.pickT > (A.pickLim || 6)) { var P = G.pending; if (P.item) giveUp(P.item); if (P.obj) P.obj.autoSkip = 1; G.pending = null; me.path = null; A.pickT = 0; }
      else { stuckCheck(dt, me); return; }
    }
    A.pickT = 0;
    G.pending = null;

    // 撿寶
    var best = null, bd = 1e9;
    L.items.forEach(function (g) { if (seen(L, g) && wantItem(g)) { var dd = dist(me, g); if (dd < (precious(g) ? 45 : 14) && dd < bd) { bd = dd; best = g; } } });
    if (best) { A.state = '撿東西'; G.pending = { item: best }; if (!goNear(best.x, best.y, precious(best) ? 4 : 3)) { G.pending = null; giveUp(best); L.items = L.items.filter(function (x) { return x !== best; }).concat([best]); } return; }
    // 寶箱、神殿
    var obj = null; bd = 16;
    L.objs.forEach(function (o) { if (((o.kind === 'chest' && !o.open) || (o.kind === 'shrine' && !o.used)) && !o.autoSkip && seen(L, o)) { var dd = dist(me, o); if (dd < bd) { bd = dd; obj = o; } } });
    if (obj) { A.state = obj.kind === 'chest' ? '開寶箱' : '拜神殿'; G.pending = { obj: obj }; if (!goNear(obj.x, obj.y + 0.6) && !goNear(obj.x, obj.y)) { obj.autoSkip = 1; G.pending = null; } return; }
    // 醒著的怪 (附近但看不到)
    var awake = null; bd = 14;
    L.ents.forEach(function (e) { if (e.kind === 'mon' && !e.dead && (e.awake || e.boss) && !(e.autoNoReach > A.clock) && seen(L, e)) { var dd = dist(me, e); if (dd < bd) { bd = dd; awake = e; } } });

    A.pathT = (A.pathT || 0) - dt;
    if (me.path && me.path.length && A.pathT > 0) { stuckCheck(dt, me); return; }
    A.pathT = 1.5;
    if (awake) { if (goNear(awake.x, awake.y)) { A.state = '追擊'; return; } awake.autoNoReach = A.clock + 10; }
    // 離開這層之前：看過、還沒撿的符石 / 靈藥 / 傳奇等，不管多遠都回去撿
    var lost = null; bd = 1e9;
    L.items.forEach(function (g) { if (precious(g) && seen(L, g) && wantItem(g)) { var dd = dist(me, g); if (dd < bd) { bd = dd; lost = g; } } });
    if (lost) { A.state = '回頭撿' + (lost.it.rune != null ? '符石' : '寶物'); G.pending = { item: lost }; if (!go(lost.x, lost.y)) { G.pending = null; lost.skip = 1; } return; }

    // 支線區域：清到區域之主倒下 (或探索完)，就走回野外
    if (L.side) {
      var bossUp = L.ents.some(function (e) { return e.sideBoss && !e.dead; }) || L.spawns.some(function (s) { return s.sideBoss; }) || (L.titan && !L.titan.dead);
      var ft = !L.sideClear && A.floorT < 240 ? nextFrontier(L, me) : null;
      if (ft) { A.state = '探索支線'; if (!go(ft.x, ft.y)) L.seen[Math.floor(ft.y) * L.w + Math.floor(ft.x)] = 1; return; }
      if (bossUp && L.sideBossAt && A.floorT < 300) { A.state = '討伐區域之主'; go(L.sideBossAt.x + 0.5, L.sideBossAt.y + 0.5); return; }
      var up = L.objs.filter(function (o) { return o.kind === 'up'; })[0];
      A.state = '離開支線'; G.pending = { obj: up }; go(up.x, up.y);
      if (dist(me, up) < 1.3 || A.floorT > 360) { G.pending = null; A.floorT = 0; G.interact(up); }
      return;
    }
    if (L.ancRoom && S.Conq && farm(L, me, h, S.Conq.ensure(h), dt)) return;   // 上古秘境：不管哪種模式都去挑戰上古之主
    if (L.relief) {                                    // 天下行：探索完就往東走到下一區
      if (S.Siege && S.Siege.active()) {             // 守城戰：殺進城的敵軍，沒有就守在城心
        var sf = S.Siege.target(me);
        if (sf) { A.state = '守城戰'; fight(L, me, h, sf); return; }
        A.state = '守城戰：守住城心'; if (dist(me, L.center) > 2) go(L.center.x, L.center.y); return;
      }
      // 天下爭霸：兩種方式都不會「重刷本城」（那會把地圖整個重置，拆掉的器械、打破的城門都會回來）
      var rft = A.floorT < 300 ? nextFrontier(L, me) : null;
      if (L.city && S.Conq) {
        var cq = S.Conq.ensure(h), enemyHere = cq.own[L.city] !== cq.fac;
        if (c.mode === 'push') {                       // 直接攻打敵城
          if (enemyHere) {
            var fgate = S.Fort ? S.Fort.blocking(L, me) : null;
            if (fgate) { A.state = '攻破' + fgate.tag; fight(L, me, h, fgate); return; }   // 城門未破：先攻門
            var aso = S.Assault ? S.Assault.objective(L, me) : null;   // 士氣還高：先砍帥旗、燒糧倉、拆器械
            if (aso) { A.state = '打擊士氣：' + (aso.tag || aso.name); fight(L, me, h, aso); return; }
            if (L.sideBossAt) { A.state = '攻打守將'; go(L.sideBossAt.x + 0.5, L.sideBossAt.y + 1.5); return; }
          }
          var nx = nextCity(cq, L.city), croad = nx && L.objs.filter(function (o) { return o.kind === 'road' && o.city && o.to === nx; })[0];
          if (croad) { A.state = (cq.own[nx] === cq.fac ? '行軍經過' : '進軍') + S.Conq.cityName(nx); go(croad.x, croad.y); if (dist(me, croad) < 1.5) { A.floorT = 0; S.Relief.travel(croad); } return; }
        }
        if (c.mode === 'farm' && farm(L, me, h, cq, dt)) return;
        // 在附近練功：探索完就在本城四周找敵人打；敵人少了就從遠處補一批（不換地圖、不重置）
        if (rft) { A.state = '探索'; if (!go(rft.x, rft.y)) L.seen[Math.floor(rft.y) * L.w + Math.floor(rft.x)] = 1; return; }
        refill(L, me);
        var sp = L.spawns.filter(function (q) { return !q.sideBoss && !q.cityBoss; }).sort(function (a, b) { return dist(me, a) - dist(me, b); })[0];
        if (sp) { A.state = '附近練功'; if (!go(sp.x + 0.5, sp.y + 0.5)) { var k = L.spawns.indexOf(sp); if (k >= 0) L.spawns.splice(k, 1); } return; }
        A.state = '附近練功：巡邏'; var pt = patrolPt(L, me); if (pt) go(pt.x, pt.y); return;
      }
      if (rft) { A.state = '探索'; if (!go(rft.x, rft.y)) L.seen[Math.floor(rft.y) * L.w + Math.floor(rft.x)] = 1; return; }
      var road = L.objs.filter(function (o) { return o.kind === 'road' && o.to === L.region + 1; })[0];
      if (c.mode === 'push' && road) {
        A.state = '前往' + S.Relief.WORLD[road.to].name; go(road.x - 0.5, road.y);
        if (dist(me, road) < 1.5) { A.floorT = 0; S.Relief.travel(road); }
        return;
      }
      A.state = '重刷本區'; A.floorT = 0; S.Relief.go(L.region, null, 'wp', true); return;
    }
    if (L.maze) {                                      // 死亡迷宮：找階梯往下；首領層先打首領
      var mex = L.objs.filter(function (o) { return o.kind === 'exit' && o.maze; })[0];
      var mtp = L.objs.filter(function (o) { return o.kind === 'portal' && o.town; })[0];
      var mboss = L.bossFloor && (L.ents.some(function (e) { return e.boss && !e.dead; }) || L.spawns.some(function (s) { return s.boss; }));
      var mft = (c.clear || (!mex && !L.bossAt)) && A.floorT < 300 ? nextFrontier(L, me) : null;
      if (mft) { A.state = '探索迷宮'; if (!go(mft.x, mft.y)) L.seen[Math.floor(mft.y) * L.w + Math.floor(mft.x)] = 1; return; }
      if (mboss && L.bossAt) { A.state = '討伐迷宮首領'; go(L.bossAt.x + 0.5, L.bossAt.y + 0.5); return; }
      var mgo = mex || mtp;
      if (mgo) {
        A.state = mex ? '前往' + S.areaName(mex.to) : '通關，回營地'; G.pending = { obj: mgo }; go(mgo.x, mgo.y);
        if (dist(me, mgo) < 1.3) { G.pending = null; A.floorT = 0; if (!mex) A.lastMaze = null; G.interact(mgo); }
        return;
      }
      A.state = '找不到出口，重走這層'; A.floorT = 0; S.Maze.go(L.maze, true); return;
    }
    var exit = L.objs.filter(function (o) { return o.kind === 'exit'; })[0];
    var AR = S.AREAS[L.floor], gate = L.outdoor && AR.k < 3 ? L.gates[L.floor] : null;
    var bossAlive = L.bossFloor && L.ents.some(function (e) { return e.boss && !e.dead; });
    var target = c.clear || !(exit || gate) ? nextFrontier(L, me) : null;
    if (target && A.floorT < 300) { A.state = '探索'; if (!go(target.x, target.y)) L.seen[Math.floor(target.y) * L.w + Math.floor(target.x)] = 1; return; }
    if ((bossAlive || (L.bossFloor && !exit)) && L.bossAt) { A.state = '前往首領'; go(L.bossAt.x + 0.5, L.bossAt.y + 0.5); return; }
    // 這層清完了：先去這一區還沒探索的支線
    var sdoor = L.outdoor && L.objs.filter(function (o) { return o.kind === 'sidedoor' && !o.done && !o.autoSkip && S.AREAS[o.to].from === L.floor; })[0];
    if (sdoor && c.side !== false) {
      A.state = '前往支線：' + S.AREAS[sdoor.to].name; G.pending = { obj: sdoor };
      if (!go(sdoor.x, sdoor.y + 0.6) && !go(sdoor.x, sdoor.y)) { sdoor.autoSkip = 1; G.pending = null; return; }
      if (dist(me, sdoor) < 1.4) { G.pending = null; A.floorT = 0; G.interact(sdoor); }
      return;
    }
    if (c.mode === 'push' && L.floor < c.maxFloor && gate) {      // 野外：走到下一個區域
      A.state = '前往' + S.AREAS[L.floor + 1].name;
      if (!go(gate.x, gate.y)) { var gx = gate.x + (Math.random() - 0.5) * 4, gy = gate.y + (Math.random() - 0.5) * 4; go(gx, gy); }
      return;
    }
    if (c.mode === 'push' && L.floor < c.maxFloor && exit) {
      A.state = '前往' + S.areaName(exit.to || L.floor + 1); G.pending = { obj: exit }; go(exit.x, exit.y);
      if (dist(me, exit) < 1.3) { G.pending = null; A.floorT = 0; G.interact(exit); }
      return;
    }
    A.state = '重刷本區'; A.floorT = 0;
    G.goFloor(L.floor, null, { fresh: true, at: 'entry' });
  };
  function stuckCheck(dt, me) {
    var moved = Math.hypot(me.x - (A.sx || 0), me.y - (A.sy || 0));
    A.sx = me.x; A.sy = me.y;
    A.stuck = moved < 0.002 ? (A.stuck || 0) + dt : 0;
    if (A.stuck > 3) { A.stuck = 0; me.path = null; if (G.pending && G.pending.item) giveUp(G.pending.item); if (G.pending && G.pending.obj) G.pending.obj.autoSkip = 1; G.pending = null; }
  }

  // 倒下：記錄，太常死就停
  A.onDeath = function () {
    if (!A.on) return;
    var now = G.time || 0;
    A.deaths = (A.deaths || []).filter(function (t) { return now - t < 300; }).concat([now]);
    A.trip = { back: false, wait: 3 };
    if (A.deaths.length >= 3) { A.toggle(false); G.msg('五分鐘內倒下三次，自動練功先停下來（可以把「最多到第幾層」調低）', '#ff8080'); }
  };

  // ---- 設定面板 ----
  A.panel = function () {
    var c = A.cfg(), h = G.hero, maxWp = h.wp[h.diff] || 1;
    function sel(k, opts) {
      return '<select data-aset="' + k + '">' + opts.map(function (o) { return '<option value="' + o[0] + '"' + (String(c[k]) === String(o[0]) ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>';
    }
    function chk(k, label) { return '<label class="chk"><input type="checkbox" data-aset="' + k + '"' + (c[k] ? ' checked' : '') + '> ' + label + '</label>'; }
    var floors = []; for (var f = 1; f <= S.MAX_FLOOR; f++) floors.push([f, '第 ' + f + ' 層' + (f > maxWp ? '（還沒到過）' : '')]);
    return '<h2>自動練功　<small>' + (A.on ? '<span class="on">進行中：' + A.state + '</span>' : '關閉') + '</small></h2>' +
      '<p class="hint">開啟後角色會自己打怪、用快捷列上的技能、開光環與召喚、撿寶、開寶箱、探索整層。會自己在城池間推進：等級夠就攻打相鄰的敵城，不夠就回自己的城練功。背包滿或藥水用完會回最近的我軍城池賣東西、補藥水，再回去。點地圖手動操作時會暫停 2 秒。</p>' +
      '<div class="auto-grid">' +
      '<span>練功方式</span>' + sel('mode', [['push', '直接前往敵城攻打（攻下就往下一座）'], ['farm', '在我方城池練功（開地圖、剿山寨，輪流到各城）']]) +
      '<span>撿取</span>' + sel('pick', [['normal', '全部'], ['magic', '藍色以上'], ['rare', '黃色以上'], ['unique', '只撿傳奇/套裝']]) +
      '<span>回城賣掉</span>' + sel('sell', [['normal', '白色'], ['magic', '白色＋藍色'], ['rare', '白色＋藍色＋黃色']]) +
      '<span>特殊數值不賣</span>' + sel('keep', S.KEEP_LEVELS) +
      '<span>喝生命藥水</span>' + sel('hpPct', [[30, '生命低於 30%'], [45, '生命低於 45%'], [60, '生命低於 60%']]) +
      '<span>補藥水到</span>' + sel('potHp', [[5, '生命 5 瓶'], [10, '生命 10 瓶'], [20, '生命 20 瓶']]) +
      '</div>' +
      '<div class="auto-grid"><span>配裝依據</span>' + sel('plan', [['', '內建（自動判斷）']].concat((h.notes || []).filter(function (n) { return n.plan; }).map(function (n) { return [n.id, '筆記：' + n.title]; }))) + '</div>' +
      (S.Advisor && S.Advisor.planNote(h) ? '<p class="hint">自動練功會照這則筆記：依計畫順序點技能、照比例點屬性、用「' + S.Advisor.MODES[S.Advisor.planNote(h).plan.mode].name + '」模式的公式換裝、開計畫裡的光環。計畫用完會自動重算。</p>' : '<p class="hint">在配裝顧問按「存到筆記本」，就能在這裡指定自動練功照那則筆記的配裝走。</p>') +
      (S.Advisor && !S.Advisor.planNote(h) ? '<div class="auto-grid"><span>換裝目標</span>' + sel('gmode', Object.keys(S.Advisor.MODES).map(function (k) { return [k, S.Advisor.MODES[k].name]; })) + '</div>' +
        '<p class="hint">自動換裝由配裝模型決定：把背包裡每件裝備實際穿到角色身上，用遊戲公式算技能輸出、等效生命、抗性和套裝 / 符文之語加成，挑整套分數最高的；武器只在職業本來的類型裡挑。</p>' : '') +
      chk('clear', '清完整層才離開（不勾：看到出口就走）') + chk('points', '自動配技能點和能力點') + chk('equip', '自動換上更好的裝備') +
      '<div class="sellrow"><button data-autogo>' + (A.on ? '停止自動練功（A）' : '開始自動練功（A）') + '</button></div>';
  };
})(window.Sango);
