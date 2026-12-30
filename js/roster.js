/*
 * 八百武將：依史實歸屬分到各陣營，守城時從自己陣營的名冊抽出守將與副將
 *   - 重複的名字只算第一次出現的陣營
 *   - STR：謀士（守城時放計策、智力高、武力低）  BRAVE：猛將（武力高）
 *   - 守將每月輪替：同一座城不同月份可能換人；已收為部下或本月戰死的不會出現
 */
(function (S) {
  'use strict';
  var C = S.Conq, G = S.G;
  var RAW = {
    guardian: '曹操 許褚 夏侯惇 夏侯淵 曹仁 曹洪 曹純 曹休 曹真 曹爽 曹彰 曹丕 曹植 曹昂 曹安民 曹遵 曹訓 曹羲 夏侯尚 夏侯霸 夏侯威 夏侯恩 夏侯傑 夏侯德 夏侯楙 夏侯玄 夏侯和 典韋 張遼 樂進 于禁 李典 徐晃 張郃 臧霸 郝昭 牛金 王雙 郭淮 孫禮 滿寵 毌丘儉 文欽 文鴦 諸葛誕 鄧艾 鍾會 司馬懿 司馬師 司馬昭 司馬望 司馬孚 賈充 羊祜 杜預 王濬 衛瓘 胡奮 胡遵 陳泰 王基 鄧忠 師纂 荀彧 荀攸 郭嘉 程昱 賈詡 劉曄 蔣濟 陳群 鍾繇 華歆 王朗 辛毗 董昭 杜襲 桓階 陳矯 毛玠 崔琰 楊修 司馬朗 呂虔 李通 朱靈 史渙 韓浩 任峻 卞喜 秦琪 孔秀 韓福 孟坦 王植 蔡陽 秦朗 樂綝 張虎 賈逵 張既 杜畿 蘇則 田豫 牽招 王凌 許儀 典滿 路招 馮楷 文稷',
    berserker: '董卓 呂布 華雄 李傕 郭汜 張濟 樊稠 徐榮 胡軫 牛輔 董旻 董璜 李儒 李肅 段煨 胡赤兒 李蒙 王方 楊奉 韓暹 高順 陳宮 侯成 宋憲 魏續 郝萌 曹性 成廉 魏越 張邈 張超 薛蘭 李封 秦宜祿 許汜 王楷 李暹 李別 伍習 宋果',
    ranger: '劉表 黃忠 文聘 蔡瑁 黃祖 劉磐 張允 王威 蒯越 蒯良 劉琦 劉琮 蔡和 蔡中 蔡勳 伊籍 韓嵩 王粲 傅巽 鄧義 劉先 宋忠 霍峻 鞏志 金旋 劉度 劉賢 邢道榮 趙範 陳應 鮑隆 楊齡 黃射 陳就 蘇飛 陳生 張羽 習珍 鄧濟 張虎兒',
    elementalist: '張角 張寶 張梁 管亥 裴元紹 周倉 廖化 程遠志 鄧茂 馬元義 波才 彭脫 卜己 張曼成 趙弘 韓忠 孫仲 高昇 嚴政 何儀 黃邵 何曼 劉辟 龔都 郭太 楊鳳 于毒 白繞 眭固 張牛角 張白騎 李大目 左髭丈八 雷公 浮雲 白雀 楊醜 于氐根 黃龍 羅市 青牛角 郭大賢 唐周 劉石 五鹿',
    necro: '張魯 楊昂 楊任 楊松 閻圃 張衛 楊柏 昌奇 楊帛 張富 張修 李休 李伏 杜濩 朴胡 袁約 程銀 侯選 張盛 楊秋 劉雄鳴 祝奧',
    assassin: '劉璋 張任 嚴顏 冷苞 鄧賢 吳懿 劉璝 雷銅 黃權 法正 張松 孟達 李嚴 費觀 吳班 楊懷 高沛 王累 鄭度 劉巴 許靖 秦宓 張肅 劉循 劉焉 趙韙 龐羲 賈龍 任岐 譙周 杜瓊 卓膺 扈瑁 李恢 董和 彭羕 呂乂 費詩 王商 嚴顏',
    beastmaster: '孟獲 祝融 孟優 兀突骨 帶來 木鹿 朵思 金環三結 董荼那 阿會喃 忙牙長 楊鋒 雍闓 高定 朱褒 鄂煥 沙摩柯 越吉 迷當 俄何燒戈 徹里吉 雅丹 軻比能 步度根 蹋頓 樓班 丘力居 烏延 蘇僕延 去卑 呼廚泉 於夫羅 劉豹 治無戴 李求承',
    monk: '公孫瓚 趙雲 嚴綱 田楷 單經 公孫越 公孫範 關靖 公孫續 鄒丹 王門 劉緯臺 李移子 樂何當 公孫度 公孫康 公孫恭 公孫淵 卑衍 楊祚 柳毅 陽儀 劉虞 鮮于輔 鮮于銀 閻柔 齊周 尾敦 段訓 張純 張舉 劉政',
    lancer: '馬騰 馬超 龐德 馬岱 韓遂 馬休 馬鐵 閻行 成宜 李堪 張橫 梁興 馬玩 王國 宋建 北宮伯玉 邊章 李文侯 麴演 蔣石 王承 趙衢 楊阜 姜敘 梁寬 尹奉 趙昂 龐淯 張猛 黃衍 蘇伯',
    engineer: '袁紹 麴義 顏良 文醜 高覽 淳于瓊 審配 田豐 沮授 許攸 逢紀 郭圖 辛評 袁譚 袁尚 袁熙 高幹 蔣奇 韓猛 呂威璜 眭元進 韓莒子 趙叡 蔣義渠 張顗 馬延 焦觸 張南 呂曠 呂翔 審榮 陳琳 郭援 崔巨業 韓馥 耿武 閔純 沮鵠 王修 管統 陰夔 嚴敬 岑璧 蘇由 尹楷 朱漢 鞠義',
    qinshi: '孫策 周瑜 程普 黃蓋 韓當 太史慈 蔣欽 周泰 甘寧 凌統 呂蒙 魯肅 陸遜 張昭 孫尚香 孫權 孫堅 孫靜 孫賁 孫輔 孫瑜 孫皎 孫韶 孫桓 孫翊 孫匡 陳武 董襲 徐盛 丁奉 潘璋 朱然 朱桓 呂範 全琮 賀齊 吾粲 虞翻 張紘 顧雍 諸葛瑾 闞澤 步騭 駱統 陸績 嚴畯 薛綜 程秉 朱治 朱據 凌操 宋謙 賈華 譚雄 謝旌 陸抗 陸凱 諸葛恪 孫峻 孫綝 丁封 留贊 呂岱 鍾離牧 吳景 祖茂 周魴 胡綜 潘濬 陳表 是儀',
    jianxian: '劉備 關羽 張飛 簡雍 孫乾 陳到 糜芳 糜竺 關平 關興 關索 張苞 魏延 王平 姜維 諸葛亮 龐統 徐庶 馬良 馬謖 馬忠 張翼 張嶷 句扶 廖立 霍弋 宗預 鄧芝 費禕 董允 蔣琬 楊儀 向寵 向朗 傅僉 傅肜 趙廣 趙統 諸葛瞻 諸葛尚 黃崇 羅憲 閻宇 陳式 高翔 馮習 程畿 輔匡 劉封 郤正 來敏 胡濟 士仁 張南 馬承 王連',
    neutral: '張繡 紀靈 陶謙 劉繇 張燕 嚴白虎 士燮 韓玄 袁術 楊弘 張勳 橋蕤 雷薄 陳蘭 梁綱 樂就 李豐 陳紀 閻象 袁胤 劉勳 金尚 曹豹 陳登 陳珪 笮融 許耽 孔融 孔伷 劉岱 王匡 張楊 鮑信 鮑忠 喬瑁 袁遺 王允 皇甫嵩 朱儁 盧植 何進 丁原 蹇碩 伍孚 嚴輿 許貢 鄒靖 士壹 士徽 士武 吳巨 賴恭 張津 區景 薛禮 周昕 周昂 周喁 許昭 王晟 太史享 張闓 胡車兒 張先 祖郎 鄭寶 雷緒 梅成 陳策'
  };
  // 擴充到八百武將：各勢力再補一批，另有一批在野武將（不屬於任何勢力，會在城外遊歷，或出現在比武、訪賢事件）
  var MORE = {
    guardian: '曹泰 曹肇 曹據 曹宇 曹彪 曹熊 曹衝 曹叡 曹芳 曹髦 曹奐 夏侯儒 夏侯獻 路昭 程武 程曉 梁習 杜恕 鄭渾 倉慈 田疇 國淵',
    qinshi: '孫和 孫亮 孫休 孫皓 孫奐 孫異 孫秀 孫登 孫慮 孫霸 陸胤 陸景 陸機 陸雲 張溫 張承 顧譚 顧承',
    jianxian: '張遵 關統 關彝 法邈 費恭 董厥 樊建 諸葛喬 黃皓 陳祗 王伉 張紹 劉禪 劉永',
    neutral: '樊能 于糜 張英 陳橫 韓胤 舒邵 荀正 呂由',
    assassin: '楊洪 何宗 張裔 馬秦 高勝 李邈 李朝 吳蘭',
    engineer: '袁買 王摩 韓荀 鄧昇 何茂 臧洪 張導',
    elementalist: '馬相 趙祗 胡才 李樂 張饒 管承 徐和',
    ranger: '劉望之 綦毋闓 蒯祺 蔡諷 劉虎',
    berserker: '董越 楊定 李應 胡封 孫觀',
    lancer: '成公英 龐柔 馬秋 韋康',
    monk: '范方 王讚 王建',
    beastmaster: '爨習 孟琰',
  };
  Object.keys(MORE).forEach(function (f) { RAW[f] = (RAW[f] || '') + ' ' + MORE[f]; });
  var WANDER_MORE = '司馬徽 龐德公 黃承彥 崔州平 石韜 孟建 許劭 管寧 邴原 華佗 張機 于吉 左慈 管輅 禰衡 趙岐 鄭玄 蔡邕 蔡琰 王越 史阿 胡昭 焦先 吉平 吉邈 吉穆 耿紀 韋晃 金禕 伏完 王子服 吳碩 楊彪 劉寵 駱俊 陳逸 蓋勳 傅燮 傅幹 閻忠 王烈 襄楷 戲志才 鄭泰 何顒 荀爽 荀悅 陳寔 杜夔 李意其 普淨 貂蟬 甄宓 大喬 小喬 黃月英 孟公威 張奐 鄧展 司馬芝';
  // 謀士與猛將（影響守城時的兵種與能力）
  var STR = ('荀彧 荀攸 郭嘉 程昱 賈詡 劉曄 蔣濟 陳群 鍾繇 華歆 王朗 辛毗 董昭 杜襲 桓階 陳矯 毛玠 崔琰 楊修 司馬朗 司馬懿 司馬孚 賈充 鍾會 李儒 陳宮 許汜 王楷 蒯越 蒯良 伊籍 韓嵩 王粲 傅巽 劉先 宋忠 閻圃 楊松 張修 黃權 法正 張松 王累 鄭度 劉巴 許靖 秦宓 譙周 杜瓊 董和 彭羕 呂乂 王商 關靖 劉虞 齊周 楊阜 成公英 田豐 沮授 許攸 逢紀 郭圖 辛評 審配 陳琳 王修 魯肅 張昭 虞翻 張紘 顧雍 諸葛瑾 闞澤 步騭 駱統 陸績 嚴畯 薛綜 程秉 是儀 胡綜 諸葛亮 龐統 徐庶 馬良 馬謖 簡雍 孫乾 糜竺 費禕 董允 蔣琬 楊儀 郤正 來敏 陳登 陳珪 孔融 王允 盧植 張角 張寶 唐周 張魯 木鹿 朵思').split(' ');
  var BRAVE = ('許褚 典韋 夏侯惇 夏侯淵 張遼 徐晃 張郃 曹彰 文鴦 呂布 華雄 高順 黃忠 魏延 周倉 管亥 張衛 嚴顏 張任 孟獲 祝融 兀突骨 沙摩柯 趙雲 公孫瓚 馬超 龐德 閻行 顏良 文醜 麴義 孫策 太史慈 甘寧 周泰 凌統 丁奉 關羽 張飛 關興 張苞 姜維 紀靈 張繡 胡車兒').split(' ');
  var strSet = {}, braveSet = {}; STR.forEach(function (n) { strSet[n] = 1; }); BRAVE.forEach(function (n) { braveSet[n] = 1; });

  var Ro = S.Roster = { fac: {}, all: [], owner: {} };
  // 陣營主公與開局武將先佔位，避免被別的陣營搶走
  Object.keys(C.FACTIONS).forEach(function (f) { var F = C.FACTIONS[f]; [F.lord, F.hero].concat(F.gens).forEach(function (n) { if (!Ro.owner[n]) Ro.owner[n] = f; }); });
  C.NEUTRAL.gens.forEach(function (n) { if (!Ro.owner[n]) Ro.owner[n] = 'neutral'; });
  Object.keys(RAW).forEach(function (f) { RAW[f].split(/\s+/).forEach(function (n) { if (n && !Ro.owner[n]) Ro.owner[n] = f; }); });
  Object.keys(Ro.owner).forEach(function (n) { var f = Ro.owner[n]; (Ro.fac[f] = Ro.fac[f] || []).push(n); Ro.all.push(n); });
  // 在野武將：沒有勢力的名字加進在野名單
  Ro.wanderers = [];
  if (S.Off && S.Off.WANDER) WANDER_MORE.split(' ').forEach(function (n) { if (n && !Ro.owner[n] && S.Off.WANDER.indexOf(n) < 0) S.Off.WANDER.push(n); });
  if (S.Off && S.Off.WANDER) Ro.wanderers = S.Off.WANDER.filter(function (n) { return !Ro.owner[n]; });
  Ro.count = Ro.all.length + Ro.wanderers.length;
  Ro.isStr = function (n) { return !!strSet[n]; };
  Ro.isBrave = function (n) { return !!braveSet[n]; };

  // 能力：名冊裡沒有固定數值的人，依名字算出穩定的數值；謀士、猛將各有加成
  if (S.Off && S.Off.data) {
    var data0 = S.Off.data, fixed = {};
    S.Off.data = function (name) {
      var d = data0(name);
      if (!fixed[name] && !d.fixed) {
        fixed[name] = 1;
        var n = 0; for (var i = 0; i < name.length; i++) n = (n * 131 + name.charCodeAt(i)) >>> 0;
        if (strSet[name] && d.type !== 'str') { d.type = 'str'; d.w = 28 + n % 25; d.z = 74 + (n >> 4) % 22; d.tac = ['fire', 'thunder', 'confuse', 'heal', 'rally'][n % 5]; }
        else if (braveSet[name] && d.w < 85) { d.w = 85 + n % 12; d.t = Math.max(d.t, 70 + (n >> 3) % 20); }
      }
      return d;
    };
  }

  // 在野名士（比武、救村、訪賢招攬的對象）不會出現在守城名單
  var wander = {}; ((S.Off && S.Off.WANDER) || []).forEach(function (n) { wander[n] = 1; });
  function hash(s) { var n = 0; for (var i = 0; i < s.length; i++) n = (n * 31 + s.charCodeAt(i)) >>> 0; return n; }
  Ro.fallen = {};   // 本月戰死：{月: {名字:1}}
  Ro.available = function (owner) {
    var f = owner && Ro.fac[owner] ? owner : 'neutral', q = G.hero && G.hero.conq, m = q ? q.month : 0, dead = Ro.fallen[m] || {};
    var lord = (C.FACTIONS[f] || {}).lord;
    return (Ro.fac[f] || []).filter(function (n) { return n !== lord && !wander[n] && !(S.Off && S.Off.has(n)) && !dead[n]; });
  };
  // 守城武將：主將 + n 名副將（依城與月份固定）
  Ro.garrison = function (owner, id, n) {
    var pool = Ro.available(owner), q = G.hero && G.hero.conq, m = q ? q.month : 0, out = [];
    if (!pool.length) return out;
    var h0 = hash(id + ':' + m);
    for (var k = 0; out.length < Math.min(n, pool.length) && k < pool.length * 3; k++) { var nm = pool[(h0 + k * 7919) % pool.length]; if (out.indexOf(nm) < 0) out.push(nm); }
    return out;
  };
  // 主將：主城由主公親守，其他城從名冊抽（每月輪替）
  C.general = function (owner, id) {
    var F = C.FACTIONS[owner];
    if (F && id === F.cap && !F.indep && !(S.Off && S.Off.has(F.lord))) return F.lord;   // 自立門戶的主公就是主角自己，不會出來守城
    var g = Ro.garrison(owner, id, 1)[0];
    return g || '無名校尉';
  };
  Ro.deputies = function (owner, id, n) { var g = C.general(owner, id); return Ro.garrison(owner, id, n + 1).filter(function (x) { return x !== g; }).slice(0, n); };
})(window.Sango);
