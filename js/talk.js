/*
 * 武將對話與劇情：S.Talk
 *   - 有 WebLLM（上方「AI 暗金」開啟的同一個模型）時：把 lore.js 的人物、城池、恩怨資料放進提示詞，即時生成對白
 *   - 沒開、還在載入、模型忙或逾時：改用 lore.js 依性格挑的台詞範本，遊戲不會停下來等
 *   - 顯示：人物頭上的對話泡泡 + 畫面下方的劇情框（不暫停遊戲，點一下跳下一句）
 */
(function (S) {
  'use strict';
  var G = S.G, C = S.Conq, Lore = S.Lore, T = Lore.T;
  var Talk = S.Talk = { made: 0, last: '' };
  var KEY = 'sgcq3d-talk-ai';
  function load(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function store(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* 無痕 */ } }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function now() { return performance.now() / 1000; }

  // ---- 劇情用的範本（補在 lore.js 的情境之外）----
  T.intro = { _: ['{me}，天下大亂，群雄並起。{city}是我軍根本，你我就從這裡起兵，一統天下！', '漢室傾頹，奸雄竊命。{me}，吾欲伸大義於天下，望你助我一臂之力！', '今日起兵，先取鄰近諸城。{me}，三軍就交給你了。'] };
  T.council = { _: ['主公，{city}守將{gen}，{feud}依某之見，可先取之。', '{city}乃{citylore}之地，若能拿下，{lord}大業可成一半。', '探馬來報，{city}的{gen}防備鬆懈。此時不取，更待何時？', '兵法云：先為不可勝，以待敵之可勝。我軍宜先在城中操練，再攻{city}。'] };
  T.council2 = { _: ['好，依計而行！', '傳令三軍，整備糧草！', '先練兵，再取{city}。'] };
  T.mile = { _: ['我軍已據{n}城，天下震動！{me}，此皆你的功勞。', '已得{n}城，然諸侯虎視眈眈，切不可驕。', '{n}城在手，霸業將成。再接再厲！'] };
  T.lost = { _: ['報——！{city}失守了！', '主公，{city}被{flord}奪去，當速速奪回！', '{city}失陷……是我軍大意了。'] };

  // ---- 顯示：泡泡 + 劇情框 ----
  var box = null, queue = [], cur = null, curT = 0;
  function ensureBox() {
    if (box) return box;
    box = document.createElement('div'); box.id = 'talkbox';
    box.addEventListener('click', function () { curT = 0; });
    document.body.appendChild(box);
    return box;
  }
  function showNext() {
    cur = queue.shift();
    var b = ensureBox();
    if (!cur) { b.className = ''; return; }
    b.innerHTML = '<b>' + cur.who + '</b><span>' + cur.text + '</span>' + (cur.ai ? '<i title="WebLLM 即時生成">AI</i>' : '');
    b.className = 'on';
    curT = Math.max(2.6, Math.min(6, 1.2 + cur.text.length * 0.13));
    var e = entOf(cur.who); if (e) { e.say = cur.text; e.sayT = curT; }
    G.msg((cur.who === '旁白' ? '' : cur.who + '：') + '「' + cur.text + '」', cur.color || '#e8d8b0');
  }
  function entOf(name) {
    var L = G.L; if (!L || !name) return null;
    if (G.hero && name === G.hero.name) return G.me;
    return L.ents.filter(function (e) { return !e.dead && (e.name === name || e.general === name || e.tag === name || e.talkName === name); })[0] || null;
  }
  Talk.push = function (lines, ai) {
    lines.forEach(function (l) { if (l && l.text) queue.push({ who: l.who, text: l.text, ai: ai, color: l.color }); });
    if (!cur) showNext();
  };
  // 只冒泡泡、不進劇情框（戰場喊話）
  Talk.bubble = function (e, text) { if (e && !e.dead) { e.say = text; e.sayT = Math.max(2.2, Math.min(4.5, 1 + text.length * 0.12)); } };

  // ---- WebLLM ----
  Talk.aiWanted = function () { return load(KEY) !== '0'; };
  Talk.setAi = function (on) { store(KEY, on ? '1' : '0'); if (on && S.LLM && !S.LLM.wanted()) S.LLM.enable(true); };
  Talk.aiReady = function () { var L = S.LLM; return !!(L && L.engine && L.state === 'ready' && !L.busy && Talk.aiWanted()); };
  Talk.status = function () {
    var L = S.LLM;
    if (!Talk.aiWanted()) return '已關閉，使用內建台詞';
    if (!L || !L.hasGPU()) return '瀏覽器不支援 WebGPU，使用內建台詞';
    if (!L.wanted()) return 'WebLLM 尚未開啟，使用內建台詞';
    if (L.state === 'ready') return '模型就緒，即時生成中（已生成 ' + Talk.made + ' 段）';
    return L.text || '模型載入中…';
  };
  var SYS = '你是《三國演義》的說書人兼編劇，熟讀陳壽《三國志》與羅貫中《三國演義》。' +
    '用繁體中文、半文半白的演義口吻寫戰場與劇情對白，要符合每個人物的身分、性格和史實。' +
    '人物資料是事實依據，不可與之矛盾，不要提到資料以外的現代事物。' +
    '只輸出對白，每行一句，格式「人名：台詞」，每句不超過 30 字，不要加引號、編號或說明。';
  // need: 允許的說話者；fb: 失敗時的範本台詞 [{who,text}]
  Talk.gen = function (prompt, cards, need, fb, cb) {
    if (!Talk.aiReady()) { cb(fb, false); return; }
    var L = S.LLM, done = false;
    L.busy = true;
    var timer = setTimeout(function () { fin(null); }, 15000);
    function fin(lines) {
      if (done) return; done = true; clearTimeout(timer);
      L.busy = false; if (L.pump) L.pump();
      if (lines && lines.length) { Talk.made++; cb(lines, true); } else cb(fb, false);
    }
    L.engine.chat.completions.create({
      messages: [{ role: 'system', content: SYS + '\n\n人物資料：\n' + cards.join('\n') }, { role: 'user', content: prompt }],
      temperature: 0.85, max_tokens: 60 * need.length + 40
    }).then(function (r) {
      var raw = (r.choices[0].message.content || '').trim(); Talk.last = raw;
      fin(Talk.parse(raw, need));
    }, function () { fin(null); });
  };
  Talk.parse = function (raw, need) {
    var out = [];
    raw.split(/\n+/).forEach(function (s) {
      s = s.replace(/^[\s\-*\d.、]+/, '').trim();
      var m = s.match(/^([^：:]{1,10})[：:]\s*(.+)$/); if (!m) return;
      var who = m[1].replace(/[「」『』*【】()（）\s]/g, ''), text = m[2].replace(/[（(][^）)]{0,12}[）)]/g, '').replace(/^[「『"]+|[」』"]+$/g, '').trim();
      var hit = need.filter(function (n) { return who === n || who.indexOf(n) >= 0 || n.indexOf(who) >= 0 || (Lore.zi(n) && who.indexOf(Lore.zi(n)) >= 0); })[0];
      if (!hit || !text || /[a-zA-Z]{4,}/.test(text)) return;
      out.push({ who: hit, text: text.slice(0, 44) });
    });
    return out.slice(0, need.length + 1);
  };

  // ---- 情境資料 ----
  function hero() { return G.hero; }
  function heroName() { var h = hero(); return (h && h.name) || '主將'; }
  function myLord() { var h = hero(); return h && h.conq ? C.FACTIONS[h.conq.fac].lord : '主公'; }
  function cityName(id) { return C.cityName ? C.cityName(id) : (C.CITIES[id] || {}).name || id; }
  function cityLore(id) { return Lore.CITY[cityName(id)] || ''; }
  function heroCard() {
    var h = hero(), q = h.conq, F = C.FACTIONS[q.fac];
    return heroName() + '：玩家扮演的主將，' + (F.indep ? '自立門戶、自任主公' : '效忠' + F.lord) + '，' + h.lvl + ' 級。' + (Lore.P[F.hero] ? '風格近似' + F.hero + '（' + Lore.P[F.hero][4] + '）。' : '');
  }
  // 玩家沒有資料，借用陣營名將的性格挑範本
  function heroTags() { var h = hero(); return Lore.P[h.name] ? h.name : C.FACTIONS[h.conq.fac].hero; }
  function lineAs(kind, who, ctx, sub, as) { var s = Lore.line(kind, as || who, ctx, sub); return { who: who, text: as ? s.split(as).join(who) : s }; }
  function strategist() { var h = hero(); return h.offs && h.offs.strat; }
  function anyOfficer() { var h = hero(); return h.offs && h.offs.field && h.offs.field.length ? pick(h.offs.field) : null; }

  // ---- 情境：攻城叫陣 ----
  Talk.siege = function (id) {
    var h = hero(), q = h.conq, owner = q.own[id]; if (owner === q.fac) return;
    var gen = C.general(owner, id), flord = C.facOf(owner).lord, me = heroName(), lord = myLord();
    var ctx = { foe: me, city: cityName(id), lord: flord, flord: lord };
    var off = anyOfficer();
    var fb = [lineAs('taunt', gen, ctx), lineAs('reply', me, { foe: gen, city: cityName(id), lord: lord }, null, heroTags())];
    if (off && Math.random() < 0.5) fb.push(lineAs('officer', off, { foe: gen }));
    var need = [gen, me].concat(off ? [off] : []);
    var feud = Lore.feud(lord, flord);
    Talk.gen('情境：' + lord + '軍的' + me + '率兵攻打' + cityName(id) + (cityLore(id) ? '（' + cityLore(id) + '）' : '') + (gen === flord ? '，' + flord + '親自守城' : '，守將' + gen + '奉' + flord + '之命守城') + '，在城頭叫陣。' +
      (feud ? lord + '與' + flord + '的恩怨：' + feud + '。' : '') + (off ? me + '身邊有部將' + off + '。' : '') +
      '\n寫 ' + need.length + ' 行對白：' + gen + '先叫陣，' + me + '回應' + (off ? '，最後' + off + '插一句' : '') + '。',
      [Lore.card(gen), heroCard()].concat(off ? [Lore.card(off)] : []), need, fb, function (l, ai) { Talk.push(l, ai); });
  };

  // 守將重傷 / 敗亡 / 投降 / 拒降：先用範本立刻講，有 AI 就換成生成的
  function quick(kind, who, ctx, situation, sub, e) {
    var fb = [lineAs(kind, who, ctx, sub)];
    Talk.gen('情境：' + situation + '\n寫 1 行' + who + '的台詞。', [Lore.card(who), heroCard()], [who], fb, function (l, ai) { if (e) Talk.bubble(e, l[0].text); Talk.push(l, ai); });
  }
  Talk.hurt = function (e, gen, owner) { quick('hurt', gen, { lord: C.facOf(owner).lord, foe: heroName() }, gen + '守城，被' + heroName() + '殺得重傷，血流不止。', null, e); };
  Talk.die = function (gen, owner, city) { quick('die', gen, { lord: C.facOf(owner).lord, foe: heroName() }, gen + '在' + city + '被' + heroName() + '擊敗，臨終之言。'); };
  Talk.yield = function (gen, owner) { quick('surrender', gen, { foe: heroName(), flord: myLord() }, gen + '原為' + C.facOf(owner).lord + '部將，兵敗被擒，決定投降' + myLord() + '。'); };
  Talk.refuse = function (gen, owner) { quick('refuse', gen, { foe: heroName() }, gen + '兵敗被擒，忠於' + C.facOf(owner).lord + '，拒絕投降，奪路而逃。'); };

  // 攻下城池：旁白 + 主公嘉獎
  Talk.captured = function (id, prev) {
    var lord = myLord(), me = heroName(), city = cityName(id);
    var fb = [{ who: '旁白', text: Lore.line('capture', me, { city: city, lord: lord }) }];
    Talk.gen('情境：' + lord + '軍大將' + me + '攻下了' + city + (cityLore(id) ? '（' + cityLore(id) + '）' : '') + '，原屬' + C.facOf(prev).lord + '。\n寫 2 行：先一行「旁白：」描寫入城情景，再一行' + lord + '嘉獎' + me + '。',
      [Lore.card(lord), heroCard()], ['旁白', lord], fb, function (l, ai) { Talk.push(l, ai); });
  };

  // 招攬武將
  Talk.recruit = function (name, how) {
    var me = heroName(), lord = myLord(), why = /投降/.test(how) ? '兵敗投降' : /救命/.test(how) ? '被救後感恩' : /心服/.test(how) ? '比武落敗後心服' : '被三顧茅廬的誠意打動';
    if (/投降/.test(how)) return;   // 投降另有台詞
    quick('recruit', name, { foe: me, flord: lord }, name + why + '，決定加入' + lord + '軍，追隨' + me + '。', null, null);
  };

  // 劇情：開局、軍議、里程碑、失城
  Talk.intro = function () {
    var h = hero(), q = h.conq; q.story = q.story || {}; if (q.story.intro) return; q.story.intro = 1;
    var lord = myLord(), me = heroName(), cap = C.FACTIONS[q.fac].cap, city = cityName(cap);
    var fb = lord === me ? [{ who: '旁白', text: '亂世已至，' + me + '於' + city + '起兵，誓要一統天下。' }]
      : [{ who: lord, text: Lore.line('intro', me, { city: city }) }, { who: me, text: '末將願效犬馬之勞，助主公成就大業！' }];
    var need = lord === me ? ['旁白'] : [lord, me];
    Talk.gen('情境：遊戲開場。' + lord + '在' + city + '起兵爭霸天下' + (lord === me ? '。' : '，召見大將' + me + '。') + '\n寫 ' + (need.length + 1) + ' 行開場劇情對白（' + need.join('、') + '）。',
      [Lore.card(lord), heroCard()], need, fb, function (l, ai) { Talk.push(l, ai); });
  };
  var councilT = -999;
  Talk.council = function () {
    var h = hero(), q = h.conq, L = G.L; if (!L || !L.city || q.own[L.city] !== q.fac) return;
    if (now() - councilT < 240 || Math.random() > 0.5) return;
    var targets = C.ADJ[L.city].filter(function (n) { return q.own[n] !== q.fac; }); if (!targets.length) return;
    councilT = now();
    var t = pick(targets), owner = q.own[t], gen = C.general(owner, t), flord = C.facOf(owner).lord, lord = myLord(), me = heroName();
    var adv = strategist() || anyOfficer() || (lord !== me ? lord : null); if (!adv) return;
    var feud = Lore.feud(lord, flord), lv = C.lvl(h, t), gap = lv - S.DIFFS[h.diff || 0].mlvl - h.lvl;
    var ctx = { city: cityName(t), gen: gen, feud: feud ? feud + '。' : '', citylore: cityLore(t) || '兵家必爭', lord: lord };
    var fb = [{ who: adv, text: gap > 3 ? Lore.line('council', adv, ctx).replace(/依某之見，可先取之。|此時不取，更待何時？/, '然敵軍勢大，宜先操練兵馬。') : Lore.line('council', adv, ctx) },
              { who: me, text: Lore.line(gap > 3 ? 'council2' : 'council2', me, ctx) }];
    Talk.gen('情境：' + lord + '軍在' + cityName(L.city) + '召開軍議，商議下一步攻打' + cityName(t) + (cityLore(t) ? '（' + cityLore(t) + '）' : '') + '，守將' + gen + '屬' + flord + '。' +
      (feud ? '恩怨：' + feud + '。' : '') + (gap > 3 ? '敵城比我軍強 ' + gap + ' 級，' + adv + '應建議先在城中練兵。' : '我軍實力足以出擊。') +
      '\n寫 2 到 3 行軍議對白，' + adv + '先獻策，' + me + '回應。', [Lore.card(adv), Lore.card(gen), heroCard()], [adv, me], fb, function (l, ai) { Talk.push(l, ai); });
  };
  Talk.milestone = function (n) {
    var lord = myLord(), me = heroName(), who = lord === me ? (strategist() || anyOfficer() || '旁白') : lord;
    var fb = [{ who: who, text: Lore.line('mile', me, { n: n }).replace(/\{n\}/g, n) }];
    Talk.gen('情境：' + lord + '軍已佔據 ' + n + ' 座城池，' + who + '對' + me + '說話，論天下大勢。\n寫 1 到 2 行。', [Lore.card(who), heroCard()], [who, me], fb, function (l, ai) { Talk.push(l, ai); });
  };
  Talk.lost = function (id, by) {
    var who = strategist() || anyOfficer() || '探馬';
    var fb = [{ who: who, text: Lore.line('lost', who, { city: cityName(id), flord: C.facOf(by).lord }) }];
    Talk.gen('情境：我軍的' + cityName(id) + '被' + C.facOf(by).lord + '軍攻陷，' + who + '向' + heroName() + '急報。\n寫 1 行。', [Lore.card(who), heroCard()], [who], fb, function (l, ai) { Talk.push(l, ai); });
  };

  // ---- 掛鉤 ----
  var go0 = C.go, siegeT = {};
  C.go = function (id, from, fresh) {
    var r = go0.apply(this, arguments), h = hero(), q = h && h.conq;
    if (q) {
      queue = []; if (cur) { cur = null; ensureBox().className = ''; }
      setTimeout(function () {
        if (!G.L || G.L.city !== id) return;
        if (!q.story || !q.story.intro) Talk.intro();
        else if (q.own[id] !== q.fac) { if (now() - (siegeT[id] || -999) > 150) { siegeT[id] = now(); Talk.siege(id); } }
        else Talk.council();
      }, 1200);
    }
    return r;
  };
  var cap0 = C.capture;
  C.capture = function (id) {
    var q = C.ensure(hero()), prev = q.own[id], gname = prev !== q.fac ? C.general(prev, id) : null;
    var msg0 = G.msg, said = null;
    G.msg = function (t) { if (gname && t.indexOf(gname + ' 拒絕投降') === 0) said = 'refuse'; return msg0.apply(this, arguments); };
    try { cap0.apply(this, arguments); } finally { G.msg = msg0; }
    if (prev === q.fac) return;
    if (S.Off && gname && S.Off.has(gname) && gname !== C.facOf(prev).lord) Talk.yield(gname, prev);
    else if (said) Talk.refuse(gname, prev);
    Talk.captured(id, prev);
    var n = C.mine(hero()).length;
    if (n % 5 === 0) setTimeout(function () { Talk.milestone(n); }, 9000);
  };
  if (S.Off) {
    var rec0 = S.Off.recruit;
    S.Off.recruit = function (name, how) { var ok = rec0.apply(this, arguments); if (ok) Talk.recruit(name, how || ''); return ok; };
  }
  var ai0 = C.aiTurn;
  C.aiTurn = function (h) {
    var q = C.ensure(h), before = {}; Object.keys(q.own).forEach(function (k) { before[k] = q.own[k]; });
    var r = ai0.apply(this, arguments);
    var lost = Object.keys(q.own).filter(function (k) { return before[k] === q.fac && q.own[k] !== q.fac; })[0];
    if (lost) Talk.lost(lost, q.own[lost]);
    return r;
  };

  // 每幀：泡泡倒數、劇情框換句、守將血量、我方武將喊話
  var upd0 = G.update, shoutT = 20;
  G.update = function (dt) {
    upd0.apply(this, arguments);
    var L = G.L; if (!L) return;
    if (cur) { curT -= dt; if (curT <= 0) showNext(); }
    L.ents.forEach(function (e) { if (e.sayT > 0) { e.sayT -= dt; if (e.sayT <= 0) e.say = null; } });
    if (!L.city || !hero() || !hero().conq) return;
    var q = hero().conq, owner = q.own[L.city];
    L.ents.forEach(function (e) {
      if (!e.cityBoss) return;
      var gen = C.general(owner, L.city); e.talkName = gen;
      if (!e.dead && !e.saidHurt && e.hp < e.maxHp * 0.5) { e.saidHurt = 1; Talk.hurt(e, gen, owner); }
      if (e.dead && !e.saidDie && owner !== q.fac) { e.saidDie = 1; Talk.die(gen, owner, cityName(L.city)); }
    });
    // 我方武將戰場喊話（範本，不佔用模型）
    shoutT -= dt;
    if (shoutT <= 0) {
      shoutT = 25 + Math.random() * 25;
      var gens = L.ents.filter(function (e) { return e.general && !e.dead && !e.say; });
      var busy = L.ents.some(function (e) { return e.side === 1 && e.kind === 'mon' && !e.dead && G.me && Math.abs(e.x - G.me.x) + Math.abs(e.y - G.me.y) < 8; });
      if (gens.length && busy) { var g = pick(gens); Talk.bubble(g, Lore.line('officer', g.general || g.name, {})); }
    }
  };
  // 軍師用計：S.text 顯示「某某：計名！」時，換成有個性的一句
  var text0 = S.text;
  if (text0) S.text = function (e, txt) {
    var st = strategist();
    if (st && typeof txt === 'string' && txt.indexOf(st + '：') === 0 && /！$/.test(txt)) {
      var k = ({ '火計': 'fire', '落雷': 'thunder', '混亂': 'confuse', '治療': 'heal', '鼓舞': 'rally' })[txt.slice(st.length + 1, -1)] || null;
      Talk.bubble(G.me, st + '：' + Lore.line('tactic', st, {}, k));
    }
    return text0.apply(this, arguments);
  };

  // ---- 武將面板裡的 AI 對話設定 ----
  Talk.panelHtml = function () {
    var on = Talk.aiWanted();
    return '<h4>AI 武將對話 <small>（WebLLM，資料取自《三國志》《三國演義》）</small></h4><div class="otalk"><button data-talk="' + (on ? 'off' : 'on') + '">' + (on ? '關閉 AI 對話' : '開啟 AI 對話') + '</button>' +
      (on && S.LLM && !S.LLM.wanted() ? '<button data-talk="load">載入模型</button>' : '') + '<span>' + Talk.status() + '</span></div>';
  };
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest && ev.target.closest('[data-talk]'); if (!b) return;
    var v = b.dataset.talk;
    if (v === 'on') Talk.setAi(true); else if (v === 'off') Talk.setAi(false); else if (v === 'load' && S.LLM) S.LLM.enable(true);
    var el = document.getElementById('offpanel'); if (el && S.Off) el.innerHTML = S.Off.html();
  });
})(window.Sango);
