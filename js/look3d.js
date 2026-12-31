/*
 * 積木版外觀對照：把原本 16×16 點陣圖的「sprite + 調色盤」換成 3D 積木人偶的 look，
 * 動物（狼、野豬、熊、虎、鹿、蛇、蠍、戰象）用積木拼成四腳模型，城門／箭樓／投石車拼成建築。
 */
(function (S) {
  'use strict';
  var T = window.THREE, O = window.Oath, B = O.B3;
  var L3 = S.L3 = {};
  function hsh(s) { s = String(s); var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  var HAIR = ['#2a2420', '#3a2a20', '#1e1a18', '#4a3426', '#5a4a3a', '#6a6460'];
  // 把太鮮豔的顏色壓暗一點（點陣圖的配色很亮，積木版統一用低彩度）
  function mute(c, k) {
    if (!c || c[0] !== '#' || c.length < 7) return c;
    var r = parseInt(c.substr(1, 2), 16), g = parseInt(c.substr(3, 2), 16), b = parseInt(c.substr(5, 2), 16), m = (r + g + b) / 3; k = k == null ? .35 : k;
    r = r + (m - r) * k; g = g + (m - g) * k; b = b + (m - b) * k; var d = .86;
    return '#' + [r * d, g * d, b * d].map(function (v) { v = Math.max(0, Math.min(255, Math.round(v))); return (v < 16 ? '0' : '') + v.toString(16); }).join('');
  }
  L3.mute = mute;
  function mix(c1, c2, k) { var a = [1, 3, 5].map(function (i) { return parseInt(c1.substr(i, 2), 16); }), b = [1, 3, 5].map(function (i) { return parseInt((c2.length >= 7 ? c2 : '#888888').substr(i, 2), 16); }); return '#' + a.map(function (v, i) { var x = Math.round(v + (b[i] - v) * k); return (x < 16 ? '0' : '') + x.toString(16); }).join(''); }
  L3.mix = mix;
  var BASE = {
    spear: { hairStyle: 'helm', armor: 'leather', weapon: 'spear' },
    halberd: { hairStyle: 'helm', armor: 'plate', weapon: 'axe' },
    shield: { hairStyle: 'helm', armor: 'plate', weapon: 'sword', shield: 1 },
    archer: { hairStyle: 'short', band: 1, armor: 'leather', weapon: 'bow' },
    crossbow: { hairStyle: 'helm', armor: 'leather', weapon: 'bow' },
    cavalry: { hairStyle: 'helm', armor: 'plate', weapon: 'lance', mount: 'horse' },
    heavycav: { hairStyle: 'helmPlume', armor: 'plate', weapon: 'lance', mount: 'horse', barding: 1 },
    horsearcher: { hairStyle: 'short', band: 1, armor: 'leather', weapon: 'bow', mount: 'horse' },
    assassin: { hairStyle: 'hood', armor: 'leather', weapon: 'dagger', scarf: 1 },
    rattan: { hairStyle: 'messy', armor: 'bare', weapon: 'axe', paint: '#7a3a2e' },
    sorcerer: { hairStyle: 'hood', armor: 'robe', weapon: 'staff' },
    strategist: { hairStyle: 'short', band: 1, armor: 'robe', weapon: 'tome', beard: 1 },
    general: { hairStyle: 'helmPlume', armor: 'plate', weapon: 'greatsword', cape: 1, beard: 1 }
  };
  L3.ANIMALS = { wolf: 1, boar: 1, bear: 1, deer: 1, tiger: 1, snake: 1, elephant: 1 };
  // e: 實體（或 {sprite, pal, id, side, general, name}）；hero：主角用職業
  L3.BASE = BASE;
  L3.look = function (sprite, pal, seed, opts) {
    opts = opts || {};
    var b = BASE[sprite] || BASE.spear, h = hsh(seed || sprite);
    var side = S.SIDE_PALETTES[opts.side === 0 ? 0 : 1];
    var P = Object.assign({}, side, pal || {});
    var main = mute(P.a || '#8a8a8a'), sub = mute(P.b || '#c8a858', .25);
    var L = { sex: opts.female ? 'F' : 'M', expr: opts.side === 0 ? (h % 3 ? 'grin' : 'smile') : (h % 2 ? 'frown' : 'neutral'), hairStyle: b.hairStyle, hair: HAIR[h % HAIR.length],
      main: main, sub: sub, armor: b.armor, weapon: b.weapon, pants: mute(O.shade(P.a || '#8a8a8a', -.45)), metal: b.armor === 'plate' ? mix('#9a9ea4', P.a || '#8a8a8a', .28) : undefined };
    if (b.band) L.band = sub;
    if (b.shield) L.shield = main;
    if (b.cape) L.cape = mute(O.shade(P.a || '#8a3a32', -.2));
    if (b.scarf) L.scarf = sub;
    if (b.paint) L.paint = b.paint;
    if (b.beard && (h >> 3) % 3) L.beard = HAIR[(h >> 5) % 4];
    if (b.hairStyle === 'hood') L.hood = main;
    if (b.hairStyle === 'helmPlume') L.plume = sub;
    if (b.mount) { L.mount = 'horse'; L.horse = ['#6a4a32', '#4a3a30', '#8a7a68', '#3a3230', '#a89a88'][(h >> 7) % 5]; L.mane = '#2a2220'; if (b.barding) L.barding = main; }
    if (b.weapon === 'staff') L.gem = mute(P.b || '#7aa0b0', .1);
    if (b.weapon === 'tome') L.cover = main;
    if (sprite === 'rattan') { L.main = '#8a7a4a'; L.sub = '#6a5a34'; L.belt = '#5a4a2a'; L.band = '#7a6a3a'; }
    if (opts.general) { L.hairStyle = (h >> 9) % 3 ? 'helmPlume' : 'crownHelm'; L.cape = L.cape || mute(O.shade(main, -.2)); if (!L.beard && h % 2) L.beard = HAIR[h % 4]; L.longBeard = !!(h % 5 === 0); }
    if (opts.skin) L.skin = opts.skin;
    return L;
  };
  // 主角：職業的 sprite + 我軍白甲 + 職業配色
  L3.heroLook = function (h) {
    var C = S.CLASSES[h.cls], pal = S.mergePal(S.SIDE_PALETTES[0], C.pal || {});
    var L = L3.look(C.sprite, pal, 'hero' + h.cls + (h.name || ''), { side: 0 });
    L.expr = 'grin';
    var cls = h.cls;
    if (cls === 'berserker') { L.weapon = 'axe'; L.hairStyle = 'spiky'; L.armor = 'bare'; L.main = '#8a3a2a'; }
    if (cls === 'guardian') { L.weapon = 'sword'; L.shield = '#b8a060'; L.hairStyle = 'helmPlume'; }
    if (cls === 'monk') { L.weapon = 'staff'; L.hairStyle = 'bald'; L.hair = null; L.armor = 'robe'; L.gem = '#b8963a'; }
    if (cls === 'lancer') { L.hairStyle = 'helmPlume'; L.cape = '#3a4a6a'; }
    if (cls === 'jianxian') { L.weapon = 'sword'; L.hairStyle = 'long'; L.armor = 'robe'; L.main = '#4a6a8a'; L.sub = '#c8d0d8'; }
    if (cls === 'qinshi') { L.sex = 'F'; L.hairStyle = 'long'; L.armor = 'dress'; L.main = '#d8d0c0'; L.sub = '#8a3a44'; L.weapon = 'tome'; L.cover = '#6a4a32'; }
    if (cls === 'necro') { L.hairStyle = 'hood'; L.hood = '#3a3444'; L.main = '#3a3444'; L.weapon = 'staff'; L.gem = '#7aa08a'; }
    if (cls === 'engineer') { L.glasses = true; L.weapon = 'bow'; }
    if (cls === 'beastmaster') { L.weapon = 'axe'; L.cape = '#6a5a3a'; L.hairStyle = 'messy'; }
    return L;
  };
  // ─── 紙娃娃：主角的積木外觀跟著身上的裝備變（和 2D 紙娃娃 doll.js 同一套規則）───
  // 武器：種類決定模型，階級決定金屬／木頭／金飾顏色；盔甲：皮甲→鐵甲→精鋼→金甲（穿甲就有披風）；
  // 頭盔：皮盔→鐵盔紅纓→鳳翅盔→紫金冠，沒戴頭盔綁頭巾；手套、靴子換顏色；副手有盾就拿盾
  var D_METAL = ['#a0a4ac', '#c0c6d0', '#a8c0dc', '#c8bc98'], D_WOOD = ['#a86a32', '#9a5e2c', '#8a6a48', '#a8502e'], D_GEM = ['#6a7a8a', '#5a8ad8', '#8a5ad0', '#d05a4a'];
  var D_ARMOR = [['#8a5a30', '#5a3a1c'], ['#9aa0ac', '#5e6470'], ['#a8b0bc', '#6a7080'], ['#c8a040', '#7a5c20']];
  var D_HELM = ['#7a5a38', '#8a909c', '#9aa2ae', '#c09a48'], D_GLOVE = ['#c8a878', '#7a5430', '#7a808c', '#b08a38'], D_BOOT = ['#8a6a44', '#4a2e18', '#5e6470', '#8a6a2a'];
  var D_SHIELD = [['#8a5a30', '#5a3a1c'], ['#8a909c', '#545a66'], ['#c87830', '#6a3a14'], ['#3a5a4a', '#d8b040']];
  var D_WKIND = { sword: 'sword', axe: 'axe', mace: 'mace', spear: 'spear', staff: 'staff', wand: 'wand', claw: 'claw', bow: 'bow', crossbow: 'crossbow' };
  function dTier(it) { return it ? Math.min(3, S.itemTier ? S.itemTier(it) : (it.tier || 0)) : -1; }
  function dLook(it) { return it && it.lg && it.lg.look || null; }
  L3.dollLook = function (h) {
    var L = L3.heroLook(h), e = h.equip || {}, robe = L.armor === 'robe' || L.armor === 'dress';
    var w = e.weapon;
    if (w && D_WKIND[w.kind]) {
      var wt = dTier(w), lk = dLook(w);
      L.weapon = D_WKIND[w.kind];
      if (w.kind === 'sword' && wt >= 3) L.weapon = 'greatsword';
      if (w.kind === 'spear' && wt >= 2) L.weapon = 'lance';
      L.steel = (lk && lk.metal) || D_METAL[wt]; L.wood = (lk && lk.wood) || D_WOOD[wt]; L.gold = wt >= 2 ? '#d8b040' : '#8a8478';
      L.gem = (lk && lk.gem) || D_GEM[wt];
      if (w.kind === 'spear') L.pennant = w.q === 'unique' ? '#d8a040' : '#a83030';
      if (w.q === 'unique' || w.q === 'set' || w.q === 'runeword') L.runeBlade = w.q === 'unique' ? '#d8a040' : w.q === 'set' ? '#6ab07a' : '#c8a870';
      if (w.q === 'rare' && !(lk && lk.gem)) L.gem = '#d8b830';
      if (w.q === 'magic' && !(lk && lk.gem)) L.gem = '#5a78d8';
    } else if (h.equip) { L.weapon = L.weapon === 'tome' ? 'tome' : null; }
    var at = dTier(e.armor), alk = dLook(e.armor);
    if (at >= 0) {
      var AC = alk && alk.metal ? [alk.metal, O.shade(alk.metal, -.35)] : D_ARMOR[at];
      if (robe) { L.sub = AC[0]; L.belt = AC[1]; if (at >= 2) L.gold = '#d8b040'; }
      else { L.armor = at === 0 && !alk ? 'leather' : 'plate'; if (L.armor === 'plate') L.metal = AC[0]; else { L.main = AC[0]; L.sub = AC[1]; } }
      L.cape = at >= 3 ? '#8a3a2e' : '#7a2e26';
    }
    var ht = dTier(e.helm), hlk = dLook(e.helm);
    if (ht >= 0) {
      L.hairStyle = ['helm', 'helmPlume', 'helmPlume', 'crownHelm'][ht]; L.metal = L.armor === 'plate' ? L.metal : ((hlk && hlk.metal) || D_HELM[ht]);
      if (L.armor !== 'plate') L.metal = (hlk && hlk.metal) || D_HELM[ht];
      L.plume = ht === 2 ? '#c8a040' : '#a8362a'; if (ht === 3) { L.gold = '#c09a48'; L.feather = '#d0b47c'; }
      L.hood = null; L.band = null;
    } else if (h.equip && L.hairStyle !== 'hood' && L.hairStyle !== 'bald') { if (/helm/i.test(L.hairStyle || '')) L.hairStyle = 'short'; L.band = O.shade(L.main || '#7a2e26', -.15); }
    var gt = dTier(e.gloves); if (gt >= 0) L.glove = D_GLOVE[gt];
    var bt = dTier(e.boots); if (bt >= 0) L.boots = D_BOOT[bt];
    var st = dTier(e.offhand); if (st >= 0 && !L.mount) L.shield = D_SHIELD[st][0]; else if (h.equip) L.shield = null;
    var blt = dTier(e.belt); if (blt >= 0 && !robe) { L.belt = ['#7a5434', '#5a3a1c', '#4a4a52', '#6a5020'][blt]; L.buckle = blt >= 2 ? '#d8b040' : '#a8a8a8'; }
    if (e.amulet) L.amulet = { normal: '#40a070', magic: '#6080ff', rare: '#f0d030', unique: '#f08a28', set: '#4cb84c', runeword: '#c8a870' }[e.amulet.q] || '#40a070';
    // 穿了三件以上的傳奇／套裝／符文之語：腳下一圈光（套裝多就綠、不然金）
    var fancy = ['weapon', 'armor', 'helm', 'offhand', 'gloves', 'boots', 'belt', 'amulet', 'ring1', 'ring2'].filter(function (k) { return e[k] && /unique|set|runeword/.test(e[k].q); });
    if (fancy.length >= 3) L.aura = fancy.filter(function (k) { return e[k].q === 'set'; }).length * 2 > fancy.length ? '#6ab07a' : '#d8a848';
    return L;
  };
  // 物品 → 3D 圖示的規格（和紙娃娃同一套顏色，所以背包裡看到的就是穿上去的樣子）
  var Q_GEM = { normal: '#7a8a9a', magic: '#6080ff', rare: '#f0d030', unique: '#f08a28', set: '#4cb84c', runeword: '#c8a870' };
  L3.itemSpec = function (it) {
    if (it.rune != null) return { type: 'rune', seed: it.rune + 1 };
    if (it.gold) return { type: 'gold' };
    if (it.potion) return { type: 'potion', liquid: it.potion === 'hp' ? '#c02828' : '#2840c0' };
    if (it.elixir) return { type: 'potion', liquid: it.elixir === 'skill' ? '#8a40c0' : '#d08a20' };
    var t = dTier(it), lk = dLook(it);
    if (it.kind) {
      var w = D_WKIND[it.kind] || 'sword';
      if (it.kind === 'sword' && t >= 3) w = 'greatsword'; if (it.kind === 'spear' && t >= 2) w = 'lance';
      return { type: 'weapon', weapon: w, steel: (lk && lk.metal) || D_METAL[t], wood: (lk && lk.wood) || D_WOOD[t], gold: t >= 2 ? '#d8b040' : '#8a8478', gem: (lk && lk.gem) || D_GEM[t],
        runeBlade: it.q === 'unique' ? '#d8a040' : it.q === 'set' ? '#6ab07a' : it.q === 'runeword' ? '#c8a870' : undefined, pennant: it.kind === 'spear' ? (it.q === 'unique' ? '#d8a040' : '#a83030') : undefined, cover: '#6a3a3a' };
    }
    var slot = it.slot, mtl = (lk && lk.metal) || null;
    if (slot === 'armor') return { type: 'armor', tier: t, plate: t >= 1 || !!mtl, metal: mtl || D_ARMOR[Math.max(0, t)][0], main: D_ARMOR[0][0], sub: D_ARMOR[0][1], gold: '#c8a040', cape: t >= 2 ? '#7a2e26' : undefined };
    if (slot === 'helm') return { type: 'helm', tier: t, metal: mtl || D_HELM[Math.max(0, t)], main: '#8a5a30', gold: '#c09a48', gem: '#8a5ad0' };
    if (slot === 'offhand') return { type: 'offhand', tier: t, main: D_SHIELD[Math.max(0, t)][0], sub: D_SHIELD[Math.max(0, t)][1], gold: '#d8b040', gem: Q_GEM[it.q] || '#d05a4a' };
    if (slot === 'gloves') return { type: 'gloves', tier: t, plate: t >= 2, metal: D_GLOVE[Math.max(0, t)], main: D_GLOVE[Math.max(0, t)] };
    if (slot === 'boots') return { type: 'boots', tier: t, plate: t >= 2, metal: D_BOOT[Math.max(0, t)], main: D_BOOT[Math.max(0, t)] };
    if (slot === 'belt') return { type: 'belt', tier: t, main: ['#7a5434', '#5a3a1c', '#4a4a52', '#7a5c20'][Math.max(0, t)], gold: t >= 2 ? '#d8b040' : '#9a9a9a' };
    if (slot === 'amulet') return { type: 'amulet', gold: '#c8a040', gem: Q_GEM[it.q] || '#40a070' };
    if (slot === 'ring1' || slot === 'ring2' || slot === 'ring') return { type: 'ring', gold: it.q === 'normal' ? '#b0b4ba' : '#c8a040', gem: Q_GEM[it.q] || '#40a070' };
    return null;
  };
  // 名將對決／群雄戰記的武將：兵種決定裝備，勢力色當主色；女將換髮型與服裝
  var FEMALE = { sunshangxiang: 1, diaochan: 1, zhurong: 1, zhenji: 1, xinxianying: 1, guanyinping: 1, zhangxingcai: 1, daqiao: 1, xiaoqiao: 1, bulianshi: 1, caiyan: 1, huangyueying: 1, wangyi: 1, wuguotai: 1, zoushi: 1 };
  L3.FEMALE = FEMALE;
  var LC = {};
  L3.lookOf = function (g) { var D = S.Duel, sp = g.sp || (D && D.TYPE && D.TYPE[g.type] ? D.TYPE[g.type].sprite : 'general'); var k = (g.id || g.name) + '|' + sp + '|' + g.col; return LC[k] || (LC[k] = L3.duelLook(g, sp)); };
  L3.duelLook = function (g, sprite) {
    var fem = !!FEMALE[g.id], h = hsh(g.id || g.name);
    var L = L3.look(sprite || 'general', { a: g.col || '#7a5a3a', b: '#c8a858' }, g.id || g.name, { side: 0, general: true, female: fem });
    L.expr = ['grin', 'smile', 'smirk', 'frown', 'neutral'][h % 5];
    if (fem) { L.hairStyle = ['long', 'pony', 'braid', 'bob'][h % 4]; L.beard = null; L.longBeard = false; L.hair = ['#2a2420', '#1e1a18', '#3a2a20'][h % 3]; L.expr = h % 2 ? 'smile' : 'smirk'; if (g.type === 'str') L.armor = 'dress'; }
    if (g.type === 'str' && !fem) { L.hairStyle = h % 3 ? 'short' : 'long'; L.band = L.sub; L.longBeard = !!(h % 2); L.beard = L.beard || HAIR[h % 3]; }
    // 幾位有名的特徵
    var id = g.id;
    if (id === 'guanyu') { L.weapon = 'lance'; L.longBeard = true; L.beard = '#1e1a18'; L.skin = '#a8443a'; L.main = '#4a6a44'; }
    if (id === 'zhangfei') { L.weapon = 'spear'; L.beard = '#1e1a18'; L.expr = 'frown'; }
    if (id === 'lvbu') { L.weapon = 'axe'; L.plume = '#8a3a32'; L.hairStyle = 'helmPlume'; L.mount = 'horse'; L.horse = '#8a3a2a'; L.mane = '#3a1a14'; }
    if (id === 'zhugeliang') { L.weapon = 'tome'; L.armor = 'robe'; L.main = '#d8d0c0'; L.sub = '#4a5a6a'; L.hairStyle = 'short'; L.band = '#3a3a44'; }
    if (id === 'caocao') { L.hairStyle = 'crownHelm'; L.cape = '#3a3a5a'; }
    if (id === 'liubei') { L.weapon = 'sword'; L.cape = '#4a6a44'; }
    if (id === 'zhaoyun') { L.weapon = 'spear'; L.main = '#c8c8c0'; L.plume = '#d8d0c0'; }
    return L;
  };
  // ─── 動物 ───
  function q(m, w, h, d, x, y, z) { return B.box(w, h, d, m, x, y, z); }
  L3.animal = function (sprite, pal) {
    if (BEAST_PLAN[sprite]) return L3.beast(sprite, pal);
    var A = Object.assign({}, S.ANIMAL_PALETTES[sprite] || {}, pal || {});
    var g = new T.Group(), legs = [], mat = B.mat;
    var body = new T.Group(); g.add(body);
    function legSet(m, xs, zs, len, w) { xs.forEach(function (x) { zs.forEach(function (z) { var lg = new T.Group(); lg.position.set(x, len, z); lg.add(q(m, w, len, w, 0, -len / 2, 0)); lg.add(q(mat('#2a221c'), w * 1.05, .14, w * 1.15, 0, -len + .07, .02)); body.add(lg); legs.push(lg); }); }); }
    var head = new T.Group(); body.add(head);
    if (sprite === 'wolf' || sprite === 'tiger' || sprite === 'deer') {
      var c = mute(A.f || '#909098', .2), m = mat(c), dk = mat(mute(A.d || O.shade(c, -.3), .2));
      var len = sprite === 'deer' ? 1.5 : 1.0, bw = sprite === 'tiger' ? 1.0 : .85;
      body.add(q(m, bw, .85, 2.2, 0, len + .42, 0));
      if (sprite === 'tiger') for (var s2 = 0; s2 < 4; s2++) body.add(q(dk, bw + .02, .7, .14, 0, len + .45, -.7 + s2 * .45));
      if (sprite === 'deer' && A.w) body.add(q(mat('#e8e0d0'), .5, .4, .2, 0, len + .5, -1.12));
      head.position.set(0, len + .75, 1.2);
      head.add(q(m, .7, .62, .7, 0, .1, .15)); head.add(q(sprite === 'tiger' ? mat('#e8dcc8') : dk, .42, .36, .5, 0, -.02, .65));
      head.add(q(mat('#1a1410'), .12, .1, .08, 0, .08, .92));
      [-1, 1].forEach(function (s) { head.add(q(mat(mute(A.e || '#f8d838', .4)), .1, .1, .06, s * .2, .22, .5)); if (sprite !== 'deer') head.add(B.cone(.12, .28, dk, s * .22, .55, .05, 4)); });
      if (sprite === 'deer') [-1, 1].forEach(function (s) { var an = new T.Group(); an.position.set(s * .2, .45, 0); an.add(B.cyl(.04, .05, .7, mat('#d8c8a0'), 0, .35, 0, 6)); var br = B.cyl(.03, .04, .35, mat('#d8c8a0'), s * .15, .5, .05, 6); br.rotation.z = -s * .8; an.add(br); head.add(an); });
      var tl = B.cyl(sprite === 'wolf' ? .16 : .08, .05, sprite === 'deer' ? .3 : 1.0, sprite === 'wolf' ? m : dk, 0, len + .55, -1.4); tl.rotation.x = -1.0; body.add(tl);
      legSet(m, [-.3, .3], [.75, -.75], len, .26);
    } else if (sprite === 'boar' || sprite === 'bear') {
      var cb = mute(A.d || '#6a4020', .2), mb = mat(cb), big = sprite === 'bear';
      var ll = big ? .8 : .6;
      body.add(q(mb, big ? 1.5 : 1.1, big ? 1.3 : 1.0, big ? 2.3 : 1.9, 0, ll + (big ? .62 : .5), 0));
      if (sprite === 'boar') for (var r2 = 0; r2 < 5; r2++) body.add(q(mat(O.shade(cb, -.3)), .14, .3, .2, 0, ll + 1.05, .6 - r2 * .3));
      head.position.set(0, ll + (big ? .85 : .55), big ? 1.25 : 1.05);
      head.add(q(mb, big ? .95 : .8, big ? .85 : .7, .7, 0, 0, .2));
      head.add(q(mat(mute(A.n || O.shade(cb, .25), .2)), big ? .5 : .5, .36, .4, 0, -.1, .65));
      [-1, 1].forEach(function (s) { head.add(q(mat('#1a1410'), .1, .1, .05, s * .24, .14, .56)); head.add(B.sph(big ? .16 : .1, mb, s * (big ? .38 : .3), big ? .48 : .38, 0));
        if (sprite === 'boar') { var tk = B.cone(.05, .3, mat('#e8e0c8'), s * .2, -.1, .82, 6); tk.rotation.x = -.6; head.add(tk); } });
      legSet(mb, [big ? -.45 : -.32, big ? .45 : .32], [big ? .7 : .6, big ? -.7 : -.6], ll, big ? .4 : .3);
    } else if (sprite === 'elephant') {
      var ce = mute(A.d || '#7a7a7e', .2), me = mat(ce);
      body.add(q(me, 2.0, 1.8, 3.0, 0, 2.4, 0));
      body.add(q(mat('#6a3434'), 1.6, .3, 1.6, 0, 3.4, -.1)); body.add(q(mat('#8a6a3a'), 1.3, .7, 1.3, 0, 3.7, -.1));
      head.position.set(0, 2.9, 1.7); head.add(q(me, 1.4, 1.4, 1.0, 0, 0, 0));
      [-1, 1].forEach(function (s) { head.add(q(me, .12, 1.1, .9, s * .76, -.05, -.2)); var tk = B.cone(.08, .7, mat('#e8e0c8'), s * .35, -.55, .6, 6); tk.rotation.x = -1.2; head.add(tk); head.add(q(mat('#1a1410'), .1, .1, .05, s * .4, .25, .52)); });
      for (var t2 = 0; t2 < 4; t2++) head.add(q(me, .4 - t2 * .05, .45, .4 - t2 * .05, 0, -.6 - t2 * .38, .55 + t2 * .05));
      legSet(me, [-.6, .6], [1.0, -1.0], 1.5, .6);
    } else {   // 蛇、蠍：一節一節的
      var cs = mute(A.g || '#68b040', .3), ms = mat(cs), md = mat(mute(A.G || O.shade(cs, -.3), .3)), scor = /c09040|806020/.test(A.g || '');
      if (scor) {
        body.add(q(ms, 1.0, .45, 1.5, 0, .4, 0)); head.position.set(0, .45, .9); head.add(q(md, .7, .4, .5, 0, 0, 0));
        [-1, 1].forEach(function (s) { var cl = q(ms, .25, .25, .8, s * .55, 0, .5); cl.rotation.y = s * .4; head.add(cl); head.add(q(md, .4, .2, .3, s * .75, 0, .95)); });
        var tail = new T.Group(); tail.position.set(0, .5, -.8); body.add(tail);
        for (var k = 0; k < 4; k++) tail.add(q(k % 2 ? md : ms, .4 - k * .04, .3, .4, 0, .2 + k * .35, -k * .2));
        tail.add(B.cone(.1, .35, mat('#3a2a1a'), 0, 1.65, .1, 6));
        legSet(md, [-.5, .5], [.4, -.1, -.5].slice(0, 2), .35, .1);
      } else {
        for (var j = 0; j < 7; j++) { var sg = q(j % 2 ? md : ms, .45, .4, .5, Math.sin(j * .9) * .35, .2, .9 - j * .45); body.add(sg); }
        head.position.set(Math.sin(-.9) * .35, .4, 1.35); head.add(q(ms, .55, .4, .6, 0, 0, 0));
        [-1, 1].forEach(function (s) { head.add(q(mat(mute(A.e || '#f84030', .4)), .1, .1, .05, s * .2, .12, .3)); });
        head.add(q(mat(mute(A.t || '#c04050', .3)), .06, .04, .35, 0, -.08, .45));
      }
    }
    g.userData = { body: body, legs: legs, head: head, arms: [], wings: [], animal: sprite, t: Math.random() * 10 };
    B.compact(g); g.userData.body = g.children[0];
    return g;
  };
  // ─── 異獸（b_*）：五種體型 ───
  var BEAST_PLAN = { b_golem: 'hulk', b_ogre: 'hulk', b_ape: 'hulk', b_treant: 'hulk', b_mammoth: 'quad', b_beetle: 'bug', b_spider: 'bug', b_scorpion: 'bug', b_centipede: 'worm', b_mantis: 'bug', b_hornbug: 'bug',
    b_bat: 'fly', b_wraith: 'fly', b_slime: 'blob', b_jelly: 'blob', b_mushroom: 'blob', b_urchin: 'blob', b_crystal: 'blob', b_flame: 'blob', b_toad: 'quad', b_raptor: 'quad', b_hydra: 'quad' };
  Object.keys(BEAST_PLAN).forEach(function (k) { L3.ANIMALS[k] = 1; });
  L3.beast = function (sprite, pal) {
    var P = pal || {}, mat = B.mat, kind = sprite.slice(2), plan = BEAST_PLAN[sprite] || 'quad';
    var cA = mute(P.a || '#7a8a6a', .15), cB = mute(P.b || O.shade(cA, -.3), .15), cC = mute(P.c || O.shade(cA, .25), .15), eye = mute(P.e || '#f8e060', .2);
    var mA = mat(cA), mB = mat(cB), mC = mat(cC), mE = mat(eye, { emissive: new T.Color(eye), emissiveIntensity: .7 }), dark = mat('#2a221c');
    var g = new T.Group(), body = new T.Group(), head = new T.Group(), legs = []; g.add(body); body.add(head);
    function leg(x, z, len, w, m, tilt) { var lg = new T.Group(); lg.position.set(x, len, z); var seg = q(m || mB, w, len, w, 0, -len / 2, 0); lg.add(seg); if (tilt) lg.rotation.z = tilt; body.add(lg); legs.push(lg); return lg; }
    function eyes(y, z, sp, n) { (n || [-1, 1]).forEach(function (s) { head.add(q(mE, .12, .12, .06, s * sp, y, z)); }); }
    if (plan === 'hulk') {          // 雙足巨物：魔像、食人魔、巨猿、樹精
      var wid = kind === 'golem' ? 1.5 : 1.3, rock = kind === 'golem', tree = kind === 'treant';
      body.add(q(mA, wid, 1.5, 1.0, 0, 2.2, 0)); body.add(q(mC, wid * .7, .8, .1, 0, 2.3, .52));
      if (rock) for (var r = 0; r < 5; r++) body.add(q(mB, .35, .3, .3, (r % 3 - 1) * .45, 1.7 + (r % 2) * .9, .5));
      if (tree) for (var br = 0; br < 4; br++) { var b2 = q(mat('#5a7a3a'), .5, .5, .5, (br - 1.5) * .5, 3.2 + (br % 2) * .3, -.1); body.add(b2); }
      head.position.set(0, 3.15, .15); head.add(q(kind === 'ape' ? mB : mA, .8, .7, .7, 0, 0, 0)); if (kind === 'ape') head.add(q(mC, .6, .4, .2, 0, -.1, .38)); eyes(.08, .36, .2);
      if (kind === 'ogre') [-1, 1].forEach(function (s) { var tk = B.cone(.06, .25, mat('#e8e0c8'), s * .2, -.25, .38, 5); head.add(tk); });
      [-1, 1].forEach(function (s) { var arm = new T.Group(); arm.position.set(s * (wid / 2 + .3), 2.8, 0); arm.add(q(mA, .5, 1.6, .5, 0, -.8, 0)); arm.add(q(mB, .6, .5, .6, 0, -1.7, .05)); arm.rotation.z = s * .12; body.add(arm); });
      leg(-.35, 0, 1.45, .55, mB); leg(.35, 0, 1.45, .55, mB);
    } else if (plan === 'bug') {    // 甲蟲、蜘蛛、蠍子、螳螂、角甲蟲
      var spider = kind === 'spider', scor = kind === 'scorpion', mant = kind === 'mantis';
      var bh = spider ? .9 : .7;
      body.add(q(mA, spider ? 1.1 : 1.2, .7, spider ? 1.2 : 1.6, 0, bh, -.2)); body.add(q(mC, spider ? .9 : 1.0, .12, spider ? 1.0 : 1.3, 0, bh + .4, -.2));
      if (kind === 'beetle' || kind === 'hornbug') body.add(q(mB, .06, .14, 1.5, 0, bh + .48, -.2));
      head.position.set(0, bh + .05, .8); head.add(q(mB, .7, .5, .55, 0, 0, 0)); eyes(.12, .28, .18, spider ? [-1.6, -.6, .6, 1.6] : null);
      if (kind === 'hornbug') { var hn = B.cone(.12, .8, mC, 0, .35, .35, 6); hn.rotation.x = .9; head.add(hn); }
      if (scor || mant) [-1, 1].forEach(function (s) { var cl = new T.Group(); cl.position.set(s * .45, 0, .3); cl.add(q(mB, .2, .2, .7, 0, 0, .35)); cl.add(q(mA, .35, .3, .4, 0, mant ? .3 : 0, .8)); if (mant) cl.rotation.x = -.8; head.add(cl); });
      if (scor) { var tl = new T.Group(); tl.position.set(0, bh + .2, -1.0); for (var ts = 0; ts < 5; ts++) tl.add(q(ts % 2 ? mA : mB, .3, .3, .35, 0, ts * .32, -ts * .12)); tl.add(B.cone(.1, .35, mE, 0, 1.75, -.35, 5)); body.add(tl); }
      var n = spider ? 4 : 3;
      for (var li = 0; li < n; li++) [-1, 1].forEach(function (s) { var z = .45 - li * (spider ? .4 : .5); var lg = leg(s * .6, z, bh, .12, mB, s * (spider ? 1.0 : .7)); lg.add(q(mB, .1, .6, .1, s * .25, -bh - .1, 0)); });
    } else if (plan === 'worm') {   // 蜈蚣
      for (var sg = 0; sg < 8; sg++) { body.add(q(sg % 2 ? mA : mB, .7, .45, .5, Math.sin(sg * .8) * .25, .35, 1.4 - sg * .45)); [-1, 1].forEach(function (s) { body.add(q(mC, .5, .08, .08, s * .45 + Math.sin(sg * .8) * .25, .2, 1.4 - sg * .45)); }); }
      head.position.set(Math.sin(-.8) * .25, .45, 1.9); head.add(q(mB, .6, .45, .5, 0, 0, 0)); eyes(.1, .26, .16);
      [-1, 1].forEach(function (s) { var mn = B.cone(.06, .35, mC, s * .2, -.1, .35, 5); mn.rotation.x = 1.4; head.add(mn); });
      leg(-.2, .8, .3, .12, mB); leg(.2, .8, .3, .12, mB); leg(-.2, -.8, .3, .12, mB); leg(.2, -.8, .3, .12, mB);
    } else if (plan === 'fly') {    // 蝙蝠、怨靈
      var wraith = kind === 'wraith';
      if (wraith) { body.add(B.cone(.8, 2.2, mat(cA, { transparent: true, opacity: .8 }), 0, 1.6, 0, 8)); body.children[body.children.length - 1].rotation.x = Math.PI; head.position.set(0, 2.9, 0); head.add(q(mat('#1a1418'), .7, .7, .6, 0, 0, 0)); head.add(q(mB, .85, .85, .5, 0, .1, -.12)); eyes(0, .31, .16); }
      else { body.add(q(mA, .7, .8, .6, 0, 2.0, 0)); head.position.set(0, 2.6, .1); head.add(q(mA, .55, .5, .5, 0, 0, 0)); [-1, 1].forEach(function (s) { head.add(B.cone(.1, .35, mB, s * .18, .38, 0, 4)); }); eyes(.05, .26, .14); }
      [-1, 1].forEach(function (s) { var wg = new T.Group(); wg.position.set(s * .35, wraith ? 2.2 : 2.1, 0); for (var f = 0; f < 3; f++) { var p = q(wraith ? mat(cB, { transparent: true, opacity: .6 }) : mB, .9, .06, .5, s * (.45 + f * .7), -f * .15, -f * .05); wg.add(p); } wg.rotation.z = s * .25; body.add(wg); legs.push(wg); });
    } else if (plan === 'blob') {   // 史萊姆、水母、蘑菇、海膽、水晶、火靈
      if (kind === 'slime' || kind === 'jelly') { var tr = mat(cA, { transparent: true, opacity: kind === 'jelly' ? .75 : .9, roughness: .15 }); body.add(B.sph(.9, tr, 0, .8, 0)); body.add(B.sph(.5, mC, 0, .7, 0)); if (kind === 'jelly') { body.children[0].position.y = 1.6; for (var tt = 0; tt < 6; tt++) { var aa = tt / 6 * 6.283; body.add(q(mB, .08, 1.0, .08, Math.cos(aa) * .5, .8, Math.sin(aa) * .5)); } } head.position.set(0, kind === 'jelly' ? 1.7 : 1.0, .7); eyes(0, 0, .25); }
      else if (kind === 'mushroom') { body.add(B.cyl(.35, .45, 1.0, mat('#e8dcc4'), 0, .5, 0, 10)); var cap = new T.Mesh(new T.SphereGeometry(1.0, 16, 10, 0, 6.283, 0, Math.PI / 2), mA); cap.position.y = .95; body.add(cap); for (var sp2 = 0; sp2 < 5; sp2++) body.add(B.sph(.13, mat('#f0e8d8'), Math.cos(sp2 * 1.3) * .6, 1.5 + (sp2 % 2) * .15, Math.sin(sp2 * 1.3) * .6)); head.position.set(0, .7, .4); eyes(0, 0, .14); }
      else if (kind === 'urchin') { body.add(B.sph(.8, mA, 0, .8, 0)); for (var u2 = 0; u2 < 14; u2++) { var th = u2 * 2.4, ph = Math.acos(1 - 2 * (u2 + .5) / 14), sx = Math.sin(ph) * Math.cos(th), sy = Math.cos(ph), sz = Math.sin(ph) * Math.sin(th); var sp3 = B.cone(.08, .6, mB, sx * 1.0, .8 + sy * 1.0, sz * 1.0, 5); sp3.lookAt(sx * 5, .8 + sy * 5, sz * 5); sp3.rotateX(Math.PI / 2); body.add(sp3); } head.position.set(0, .9, .72); eyes(0, 0, .2); }
      else if (kind === 'crystal') { for (var c2 = 0; c2 < 5; c2++) { var cr = new T.Mesh(new T.OctahedronGeometry(.45 + (c2 === 0 ? .3 : 0)), mat(c2 % 2 ? cC : cA, { roughness: .1, metalness: .2, emissive: new T.Color(cA), emissiveIntensity: .25 })); cr.scale.y = 1.8; cr.position.set(c2 ? Math.cos(c2 * 1.6) * .55 : 0, c2 ? .7 : 1.2, c2 ? Math.sin(c2 * 1.6) * .55 : 0); body.add(cr); } head.position.set(0, 1.3, .55); eyes(0, 0, .16); }
      else { for (var fl = 0; fl < 4; fl++) body.add(B.cone(.7 - fl * .14, 1.0, mat(fl % 2 ? cC : cA, { emissive: new T.Color(fl % 2 ? cC : cA), emissiveIntensity: .6 }), Math.sin(fl * 2) * .15, .5 + fl * .45, 0, 8)); head.position.set(0, 1.1, .45); eyes(0, 0, .16); }
    } else {                         // 四足：長毛象、蟾蜍、迅猛龍、九頭蛇
      if (kind === 'toad') { body.add(q(mA, 1.4, .9, 1.4, 0, .6, 0)); body.add(q(mC, 1.1, .3, 1.0, 0, .3, .15)); head.position.set(0, .9, .7); head.add(q(mA, 1.1, .5, .6, 0, 0, 0)); [-1, 1].forEach(function (s) { head.add(B.sph(.16, mA, s * .38, .32, 0)); head.add(q(mE, .12, .12, .05, s * .38, .34, .14)); }); leg(-.6, .5, .35, .3, mB, -.4); leg(.6, .5, .35, .3, mB, .4); leg(-.6, -.5, .45, .4, mB, -.6); leg(.6, -.5, .45, .4, mB, .6); }
      else if (kind === 'raptor') { body.add(q(mA, .8, .8, 1.6, 0, 1.5, 0)); body.add(q(mC, .6, .4, 1.2, 0, 1.2, .1)); var tl2 = q(mA, .3, .3, 1.6, 0, 1.55, -1.4); tl2.rotation.x = .2; body.add(tl2); head.position.set(0, 2.2, 1.0); head.add(q(mA, .55, .5, 1.0, 0, 0, .2)); head.add(q(mat('#e8e0d0'), .45, .06, .6, 0, -.2, .35)); eyes(.12, .2, .22); leg(-.3, 0, 1.1, .3, mB); leg(.3, 0, 1.1, .3, mB); }
      else if (kind === 'hydra') { body.add(q(mA, 1.6, 1.2, 2.0, 0, 1.2, 0)); body.add(q(mC, 1.2, .3, 1.6, 0, .7, .1)); for (var hd = -1; hd <= 1; hd++) { var nk = new T.Group(); nk.position.set(hd * .5, 1.7, .8); nk.rotation.z = -hd * .35; nk.rotation.x = -.3; for (var ns = 0; ns < 4; ns++) nk.add(q(ns % 2 ? mA : mB, .35, .4, .35, 0, ns * .38, 0)); nk.add(q(mA, .5, .4, .7, 0, 1.6, .2)); nk.add(q(mE, .1, .1, .05, .16, 1.68, .48)); nk.add(q(mE, .1, .1, .05, -.16, 1.68, .48)); body.add(nk); } head.position.set(0, 1.4, 1.0); leg(-.6, .7, .7, .4, mB); leg(.6, .7, .7, .4, mB); leg(-.6, -.7, .7, .4, mB); leg(.6, -.7, .7, .4, mB); }
      else { body.add(q(mA, 1.8, 1.6, 2.6, 0, 2.0, 0)); for (var fr = 0; fr < 4; fr++) body.add(q(mB, 1.85, .25, .4, 0, 1.3, -1.0 + fr * .6)); head.position.set(0, 2.4, 1.45); head.add(q(mA, 1.1, 1.0, .8, 0, 0, 0)); eyes(.15, .42, .32); var trk = new T.Group(); trk.position.set(0, -.3, .45); for (var tk2 = 0; tk2 < 4; tk2++) trk.add(q(mB, .3 - tk2 * .03, .4, .3, 0, -tk2 * .35, tk2 * .05)); head.add(trk); [-1, 1].forEach(function (s) { var tu = B.cone(.08, 1.0, mat('#e8e0c8'), s * .4, -.4, .6, 6); tu.rotation.x = 1.9; head.add(tu); }); leg(-.55, .8, 1.2, .5, mB); leg(.55, .8, 1.2, .5, mB); leg(-.55, -.8, 1.2, .5, mB); leg(.55, -.8, 1.2, .5, mB); }
    }
    g.traverse(function (o) { if (o.isMesh) { o.castShadow = true; } });
    g.userData = { body: body, legs: legs, head: head, arms: [], wings: [], animal: sprite, t: Math.random() * 10 };
    return g;
  };
  L3.animateAnimal = function (fig, t, walk) {
    var u = fig.userData;
    u.legs.forEach(function (lg, i) { lg.rotation.x = Math.sin(t * 9 + (i % 2 ? 0 : Math.PI) + (i > 1 ? Math.PI : 0)) * .5 * walk; });
    u.body.position.y = Math.abs(Math.sin(t * 9)) * .05 * walk + Math.sin(t * 2.2) * .015;
    if (u.head) u.head.rotation.y = Math.sin(t * .9) * .15 * (1 - walk);
  };
  // ─── 地圖物件（寶箱、神殿、傳送點、出口、古井…），世界和圖鑑共用 ───
  L3.objModel = function (o) {
    var b = B.Builder();
    if (o.kind === 'tunnel') { for (var wi = 0; wi < 8; wi++) { var wa = wi / 8 * 6.283; b.add('box', '#7e7a70', Math.cos(wa) * .42, 0, Math.sin(wa) * .42, .26, .4, .26, wa); } b.add('cyl', '#101418', 0, .05, 0, .6, .36, .6); b.add('box', '#4a3422', -.5, .4, 0, .08, 1.0, .08); b.add('box', '#4a3422', .5, .4, 0, .08, 1.0, .08); b.add('box', '#4a3422', 0, 1.35, 0, 1.1, .08, .1); b.add('prism', '#5a3a2a', 0, 1.45, 0, 1.3, .35, .8); }
    else if (o.kind === 'road') { b.add('box', '#4a3020', 0, 0, 0, .12, 1.1, .12); b.add('box', '#8a6a40', 0, .75, .02, .9, .3, .06); }
    else if (o.kind === 'chest') { var cc = o.rare ? '#8a3a2a' : '#7a5030'; b.add('box', cc, 0, 0, 0, .7, .4, .45); if (!o.open) b.add('box', O.shade(cc, .1), 0, .4, 0, .72, .18, .47); else { b.tilt(-1.1, 0, function () { b.add('box', O.shade(cc, .1), 0, .4, -.22, .72, .1, .47); }); } b.add('box', '#b8963a', 0, .3, .23, .1, .14, .03); }
    else if (o.kind === 'shrine') { var sc = o.used ? '#606068' : (S.SHRINES[o.shrine] || {}).color || '#7a9ab0'; b.add('box', '#8a8a84', 0, 0, 0, .8, .25, .8); b.add('box', '#9a9a94', 0, .25, 0, .4, .9, .4); b.add('sph', sc, 0, 1.25, 0, .4, .4, .4, 0, o.used ? null : { glow: .8 }); }
    else if (o.kind === 'fire') { for (var i = 0; i < 7; i++) { var a = i / 7 * 6.283; b.add('box', '#7e7a70', Math.cos(a) * .35, 0, Math.sin(a) * .35, .2, .14, .2, a); } b.add('cone', '#d8702a', 0, .05, 0, .35, .6, .35, 0, { glow: 1.4 }); }
    else if (o.kind === 'waypoint' || o.kind === 'portal') { b.add('cyl', '#6a6a74', 0, 0, 0, 1.2, .2, 1.2); b.add('cyl', o.town ? '#4a6a9a' : '#5a4a8a', 0, .2, 0, .9, .05, .9, 0, { glow: .8 }); }
    else if (o.kind === 'tent') { var tc = o.color || '#7a3a30'; b.add('box', '#c8b890', 0, 0, 0, 1.6, .9, 1.3); b.add('box', O.shade(tc, -.05), 0, .9, 0, 1.75, .25, 1.45); b.add('box', tc, 0, 1.15, 0, 1.2, .25, 1.05); b.add('box', '#3a2a1e', 0, 0, .66, .5, .7, .04); b.add('cyl', '#4a3422', 0, 1.4, 0, .05, .5, .05); }
    else if (o.kind === 'wflag') { var fc = o.color || '#7a3a30'; b.add('box', '#5a5048', 0, 0, 0, .5, .15, .5); b.add('cyl', '#4a3422', 0, .15, 0, .07, 3.6, .07); b.add('box', fc, .45, 2.6, 0, .85, 1.1, .04); b.add('box', '#d8c8a0', .45, 2.6, .03, .3, .3, .02); }
    else if (o.kind === 'cavein') { b.add('box', '#5a5048', 0, 0, 0, 1.8, 1.5, .5); b.add('box', '#0a0806', 0, 0, .1, 1.0, 1.1, .45); b.add('box', '#6a6058', -.7, 1.3, 0, .5, .4, .5); b.add('box', '#6a6058', .6, 1.4, 0, .6, .35, .5); }
    else if (o.kind === 'caveout') { b.add('cyl', '#d8c8a0', 0, 0, 0, .5, .08, .5); b.add('box', '#c8b890', 0, .08, 0, .12, .9, .12); b.add('box', '#e0a040', 0, 1, 0, .22, .22, .22); }
    else if (o.kind === 'exit' || o.kind === 'up' || o.kind === 'sidedoor') { b.add('box', '#4a4038', 0, 0, 0, 1.4, 1.3, .4); b.add('box', '#0a0806', 0, 0, .05, .8, 1.0, .35); }
    else if (o.kind === 'npc' && o.chest) { b.add('box', o.shared ? '#4a5a8a' : '#8a6a30', 0, 0, 0, .7, .5, .5); b.add('box', '#5a5a60', 0, .5, 0, .74, .12, .54); }
    else if (o.kind === 'sally') { b.add('cyl', '#6a3a2a', 0, 0, 0, .7, .55, .7); b.add('cyl', '#d8c8a0', 0, .55, 0, .66, .04, .66); b.add('box', '#4a3422', .45, 0, 0, .07, 1.9, .07); b.add('box', o.out ? '#5a7a8a' : '#a04030', .78, 1.35, 0, .6, .45, .04); }
    else if (o.kind === 'cauldron') { b.add('box', '#7e7a70', 0, 0, 0, .9, .35, .9); b.add('cyl', '#3a3634', 0, .35, 0, .8, .55, .8); b.add('cyl', o.cdUntil && o.cdUntil > performance.now() ? '#3a2a1e' : '#c88a2a', 0, .88, 0, .6, .05, .6, 0, o.cdUntil && o.cdUntil > performance.now() ? null : { glow: .9 }); b.add('box', '#4a3422', -.5, .3, 0, .08, 1.1, .08); b.add('box', '#4a3422', .5, .3, 0, .08, 1.1, .08); b.add('box', '#4a3422', 0, 1.35, 0, 1.1, .08, .08); }
    else return null;
    var g = b.build(); g.traverse(function (m) { if (m.isInstancedMesh) { m.castShadow = true; m.receiveShadow = true; } });
    return g;
  };
  // ─── 城防：城門、箭樓、投石車 ───
  L3.fort = function (kind, opt) {
    opt = opt || {};
    var b = B.Builder(), stone = ['#8a8680', '#7e7a74', '#949088'], wood = '#6a4a32', roof = opt.roof || '#5a3a2a';
    if (kind === 'gate') {
      for (var y = 0; y < 6; y++) for (var x = -3; x <= 3; x++) { if (Math.abs(x) <= 1 && y < 4) continue; b.add('box', stone[(x + y + 9) % 3], x * .5, y * .45, 0, .5, .45, 1.2); }
      b.add('box', opt.mine ? '#5a6a4a' : '#5a3a2a', 0, 0, .05, 1.5, 1.8, .9);
      for (var i = -1; i <= 1; i++) b.add('box', '#3a2a1e', i * .5, 0, .52, .08, 1.8, .06);
      b.add('box', '#8a7a5a', 0, 1.95, .52, 1.6, .12, .08);
      for (var m = -3; m <= 3; m += 2) b.add('box', stone[1], m * .5, 2.7, .4, .45, .4, .3);
      b.add('box', wood, 0, 2.7, -.1, 2.6, 1.0, .9); b.add('prism', roof, 0, 3.7, -.1, 3.2, .9, 1.3);
      [-1, 1].forEach(function (s) { b.add('cyl', '#4a3422', s * 1.2, 3.0, .55, .06, 1.2, .06); b.add('box', opt.mine ? '#3e5470' : '#7a3434', s * 1.2 + s * .25, 3.6, .55, .5, .6, .03); });
    } else if (kind === 'tower') {
      for (var ty = 0; ty < 6; ty++) b.add('box', stone[ty % 3], 0, ty * .45, 0, 1.2 - ty * .04, .45, 1.2 - ty * .04);
      [-1, 1].forEach(function (sx) { [-1, 1].forEach(function (sz) { b.add('box', wood, sx * .45, 2.7, sz * .45, .12, .9, .12); }); });
      b.add('box', '#7a5a3a', 0, 2.7, 0, 1.2, .14, 1.2);
      b.add('cone', roof, 0, 3.6, 0, 1.9, .9, 1.9);
      b.add('box', '#3a2a1e', 0, 3.0, .62, .5, .3, .04);
    } else if (kind === 'banner') {   // 帥旗：石座、旗桿、大旗
      b.add('box', stone[0], 0, 0, 0, 1.0, .3, 1.0); b.add('box', stone[2], 0, .3, 0, .7, .2, .7);
      b.add('cyl', '#4a3422', 0, .5, 0, .1, 4.2, .1); b.add('sph', '#c8a040', 0, 4.7, 0, .22, .22, .22, 0, { metal: 1 });
      b.add('box', opt.flag || '#8a3030', .62, 3.4, 0, 1.15, 1.6, .04); b.add('box', '#d8c8a0', .62, 3.4, .03, .5, .5, .02);
      b.add('box', '#3a2a1e', .62, 4.24, 0, 1.25, .08, .06);
    } else if (kind === 'ram') {      // 衝車：四輪木車、斜頂、吊著一根大木
      b.add('box', wood, 0, .35, 0, 1.3, .2, 2.4);
      [-1, 1].forEach(function (s) { [-.8, .8].forEach(function (z) { b.add('cyl', '#3a2a1e', s * .7, .1, z, .5, .12, .5); }); });
      [-1, 1].forEach(function (s) { b.add('box', '#5a3e28', s * .55, .55, 0, .1, 1.2, 2.2); });
      b.add('prism', '#6a4a30', 0, 1.75, 0, 1.6, .7, 2.6); b.add('box', '#7a5a3a', 0, .95, .35, .32, .32, 2.6); b.add('box', '#8a8a8a', 0, .95, 1.7, .4, .4, .2);
    } else if (kind === 'granary') {  // 糧倉：圓倉、茅草頂、穀袋
      b.add('cyl', '#8a6a44', 0, 0, 0, 1.6, 1.4, 1.6); b.add('cyl', '#6a4a2c', 0, .5, 0, 1.64, .1, 1.64); b.add('cone', '#a8905a', 0, 1.4, 0, 2.1, 1.1, 2.1);
      b.add('box', '#3a2a1e', 0, .1, .8, .5, .8, .04);
      [[-1, .9], [1, .8], [.6, 1.1]].forEach(function (p) { b.add('sph', '#c8b078', p[0], .2, p[1], .45, .4, .45); });
    } else if (kind === 'beacon') {   // 烽火台：夯土台、柴堆
      b.add('box', '#9a7a52', 0, 0, 0, 1.4, 1.6, 1.4); b.add('box', '#866a46', 0, 1.6, 0, 1.0, .5, 1.0);
      for (var bi = 0; bi < 5; bi++) { var ba = bi / 5 * 6.283; b.add('cyl', '#5a3a22', Math.cos(ba) * .2, 2.1, Math.sin(ba) * .2, .1, .7, .1, ba); }
      if (opt.lit) b.add('cone', '#e07a2a', 0, 2.3, 0, .7, 1.2, .7, 0, { glow: 1 });
    } else {   // 投石車
      b.add('box', wood, 0, .3, 0, 1.6, .2, 1.0);
      [-1, 1].forEach(function (s) { b.add('cyl', '#3a2a1e', s * .6, .15, .55, .5, .1, .5); b.add('cyl', '#3a2a1e', s * .6, .15, -.55, .5, .1, .5); b.add('box', wood, 0, .5, s * .4, .14, 1.2, .14); });
      b.add('box', '#7a5a3a', 0, 1.6, 0, 1.0, .1, .1);
      b.add('sph', opt.ball || '#7a7268', 0, .6, -.5, .4, .4, .4);
    }
    var g = b.build();
    g.traverse(function (o) { if (o.isInstancedMesh) { o.castShadow = true; o.receiveShadow = true; } });
    return g;
  };
})(window.Sango);
