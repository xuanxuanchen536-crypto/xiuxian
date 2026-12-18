(function (global) {
  'use strict';

  const SectOA = global.SectOA = global.SectOA || {};
  const DATA = SectOA.DATA;
  if (!DATA) return;

  // 1. Expand & Rebalance Pills: Cultivation Exp Pills + Tier Breakthrough Pills (+30%) + Utility Pills
  const pillPatch = {
    juqi:    { category: 'exp',   expPct: 0.30, reqDanfang: 1, herbs: 10, stones: 10,  targetMode: 'any',         desc: '基础修为丹，令掌门或弟子修为增加当前境界需求的 30%。' },
    qingxin: { category: 'util',  reqDanfang: 1, herbs: 15, stones: 20,  targetMode: 'disciple',    desc: '稳固心神：令指定弟子野心 -20、忠诚 +10。' },
    zhuji:   { category: 'break', breakTier: 2, breakBonus: 0.30, reqDanfang: 2, herbs: 25, stones: 45,  targetMode: 'any', desc: '炼气圆满突破筑基期时服用，突破成功率 +30%！' },
    xisui:   { category: 'util',  reqDanfang: 3, herbs: 40, stones: 80,  targetMode: 'disciple',    desc: '伐毛洗髓！使非绝世灵根弟子重随并晋升至更高稀有度的灵根。' },
    jiejin:  { category: 'break', breakTier: 3, breakBonus: 0.30, reqDanfang: 3, herbs: 50, stones: 120, targetMode: 'any', desc: '筑基圆满突破金丹期时服用，突破成功率 +30%！' },
    due:     { category: 'util',  reqDanfang: 5, herbs: 80, stones: 260, targetMode: 'tribulation', desc: '护道奇丹！掌门突破大境界渡天劫时服用，可提升 35% 渡劫成功率。' }
  };
  for (const p of DATA.PILLS) {
    if (pillPatch[p.id]) Object.assign(p, pillPatch[p.id]);
  }
  DATA.PILLS.push(
    { id: 'peiyuan',  name: '培元丹',     category: 'exp',   expPct: 0.55, reqDanfang: 2, herbs: 22,  stones: 35,  targetMode: 'any', desc: '中阶修为丹，直接增加当前境界需求 55% 修为。' },
    { id: 'lingyuan', name: '灵元丹',     category: 'exp',   expPct: 0.85, reqDanfang: 4, herbs: 45,  stones: 110, targetMode: 'any', desc: '高阶修为丹，直接增加当前境界需求 85% 修为！' },
    { id: 'yuanying', name: '元婴丹',     category: 'break', breakTier: 4, breakBonus: 0.30, reqDanfang: 4, herbs: 75,  stones: 240, targetMode: 'any', desc: '金丹圆满突破元婴期时服用，突破成功率 +30%！' },
    { id: 'huashen',  name: '化神丹',     category: 'break', breakTier: 5, breakBonus: 0.30, reqDanfang: 5, herbs: 100, stones: 420, targetMode: 'any', desc: '元婴圆满突破化神期时服用，突破成功率 +30%！' },
    { id: 'heti',     name: '合体渡劫丹', category: 'break', breakTier: 6, breakBonus: 0.30, reqDanfang: 5, herbs: 130, stones: 650, targetMode: 'any', desc: '化神圆满冲击大乘/渡劫期时服用，突破成功率 +30%！' }
  );

  DATA.TIER_BREAK_PILL = { 2: 'zhuji', 3: 'jiejin', 4: 'yuanying', 5: 'huashen', 6: 'heti', 7: 'heti', 8: 'heti' };

  // 2. Artifact Forging Tiers (balanced probability pool; fails possible)
  DATA.FORGE_TIERS = [
    { id: 'fail',     name: '炸炉废渣', rarity: '普通', color: 'gray',   badge: 'tier-common', rarityTier: -1, affixCount: 0 },
    { id: 'common',   name: '凡品',     rarity: '普通', color: 'gray',   badge: 'tier-common', rarityTier: 0,  affixCount: 1 },
    { id: 'spirit',   name: '灵品',     rarity: '良才', color: 'green',  badge: 'tier-good',   rarityTier: 1,  affixCount: 1 },
    { id: 'treasure', name: '宝品',     rarity: '稀有', color: 'blue',   badge: 'tier-rare',   rarityTier: 2,  affixCount: 2 },
    { id: 'dao',      name: '道器',     rarity: '天骄', color: 'purple', badge: 'tier-epic',   rarityTier: 3,  affixCount: 2 },
    { id: 'peerless', name: '绝世神兵', rarity: '传说', color: 'red',    badge: 'tier-legend', rarityTier: 4,  affixCount: 2 },
    { id: 'immortal', name: '仙器雏形', rarity: '神话', color: 'gold',   badge: 'tier-mythic', rarityTier: 5,  affixCount: 3 }
  ];

  // 3. Manual Proficiency Curve & Cangjing Contribution Costs
  DATA.MANUAL_STAGE_MULTS = [1, 0.55, 0.85, 1.25, 1.65, 2.15];
  DATA.MANUAL_CONTRIB_COSTS = { 1: 30, 2: 90, 3: 220, 4: 450, 5: 900 };

  // 4. Staged Legend Protagonist Emergence & Exclusive Quests
  DATA.LEGEND_CONFIG = {
    leg_hanli:      { earlyRealmIdx: 6,  minYear: 1, quest: { title: '借灵田催熟百年灵草', kind: 'herbs',    amount: 60,  relGain: 45, desc: '赠予 60 灵草助其催熟本命药园，韩立必记此恩情！' } },
    leg_chenpingan: { earlyRealmIdx: 7,  minYear: 1, quest: { title: '雪夜剑术公平印证',   kind: 'duel',     amount: 1,   relGain: 45, desc: '先在风云榜「约战斗法」中堂堂正正胜过陈平安一次，再回来结交！' } },
    leg_xiaoyan:    { earlyRealmIdx: 7,  minYear: 1, quest: { title: '筹措异火淬炼丹材',   kind: 'herbs',    amount: 45,  extraStones: 140, relGain: 45, desc: '助其筹备 45 灵草与 140 灵石压制体内核火，药老必首肯！' } },
    leg_shihao:     { earlyRealmIdx: 8,  minYear: 2, quest: { title: '奉上太古妖兽灵核',   kind: 'material', materialKey: 'spiritCore', amount: 2, extraStones: 100, relGain: 45, desc: '献上 2 枚妖丹灵核与 100 灵石炖一锅宝药兽肉，大胃荒天帝瞬间好感爆棚！' } },
    leg_lindong:    { earlyRealmIdx: 8,  minYear: 2, quest: { title: '赠予涅槃培元灵丹',   kind: 'pill',     pillId: 'peiyuan', amount: 1, relGain: 45, desc: '相赠 1 枚【培元丹】助其稳固祖石雷劫根基。' } },
    leg_menghao:    { earlyRealmIdx: 9,  minYear: 3, quest: { title: '先还清封妖一脉欠条', kind: 'stones',   amount: 240, relGain: 45, desc: '打赏 240 灵石诚意铺路（孟财神认钱不认人，舍不得灵石休想挖动）。' } },
    leg_yefan:      { earlyRealmIdx: 10, minYear: 4, quest: { title: '共破圣体源石桎梏',   kind: 'pill',     pillId: 'zhuji',   amount: 1, relGain: 45, desc: '献上 1 枚【筑基丹】助其打通苦海神桥枷锁。' } },
    leg_wanglin:    { earlyRealmIdx: 10, minYear: 5, quest: { title: '寻获太古极境星铁',   kind: 'material', materialKey: 'starIron', amount: 3, relGain: 45, desc: '交付 3 块【星辰精铁】重铸其古神分身禁幡。' } },
    leg_fangyuan:   { earlyRealmIdx: 10, minYear: 5, quest: { title: '暗黑利益交换盟约',   kind: 'stones',   amount: 260, relGain: 45, desc: '支付 260 灵石实利打动春秋老魔（提示：若成功招入务必小心其高野心）。' } },
    leg_henren:     { earlyRealmIdx: 13, minYear: 7, quest: { title: '红尘论道献破境宝丹', kind: 'pill',     pillId: 'jiejin', amount: 1, reqMasterTier: 3, relGain: 45, desc: '需宗主亲登【金丹期】以上，并奉上 1 枚【结金丹】以表大道同途之诚！' } }
  };

  // 5. Qingzhou Interactive World Map (1000 x 540 viewBox)
  DATA.WORLD_MAP = {
    width: 1000,
    height: 540,
    home: { id: 'home', type: 'home', name: '本宗驻地', x: 495, y: 275 },
    sects: [
      { id: 'qingzhu',  type: 'sect', x: 335, y: 385 },
      { id: 'heifeng',  type: 'sect', x: 205, y: 260 },
      { id: 'baicao',   type: 'sect', x: 645, y: 405 },
      { id: 'wanbao',   type: 'sect', x: 725, y: 245 },
      { id: 'xuanbing', type: 'sect', x: 350, y: 115 },
      { id: 'tianjian', type: 'sect', x: 630, y: 100 },
      { id: 'xuesha',   type: 'sect', x: 165, y: 115 }
    ],
    markets: [
      { id: 'mkt_qingyun', type: 'market', name: '青云散修坊市', x: 435, y: 345, desc: '本宗南侧山脚的散修集市，常年售卖黄阶/玄阶功法与常用丹药。' },
      { id: 'mkt_wanbao',  type: 'market', name: '万宝通商镇',   x: 815, y: 310, desc: '东境最繁华的修仙重镇，专供器胚精铁与高阶丹丸。' },
      { id: 'mkt_beihan',  type: 'market', name: '北寒黑市',     x: 275, y: 185, desc: '黑白两道混杂的地下黑市，货源古怪，偶有稀有炼器材料流出。' }
    ],
    mines: [
      { id: 'mine_jade',   type: 'mine', name: '翠玉灵矿',   x: 555, y: 345, stones: 28, herbs: 6,  starIron: 0.4, defPower: 260,  desc: '灵气温和的翡翠灵脉，适合建宗初期率先抢占。' },
      { id: 'mine_iron',   type: 'mine', name: '寒铁玄脉',   x: 265, y: 335, stones: 22, herbs: 2,  starIron: 1.0, defPower: 420,  desc: '盛产炼器所需的星辰精铁矿脉！占领后每旬稳产矿材。' },
      { id: 'mine_fire',   type: 'mine', name: '赤焰晶窟',   x: 800, y: 155, stones: 38, herbs: 12, starIron: 0.8, defPower: 900,  desc: '地火孕育的赤焰矿窟，灵石与稀有灵草产出俱佳。' },
      { id: 'mine_purple', type: 'mine', name: '太初紫晶脉', x: 500, y: 135, stones: 65, herbs: 15, starIron: 1.4, defPower: 1800, desc: '青州第一公共祖脉！各路强宗必争之兵家重地。' }
    ],
    dungeons: [
      { id: 'misty_forest', type: 'dungeon', name: '迷雾灵林', x: 415, y: 435 },
      { id: 'beast_valley', type: 'dungeon', name: '万兽谷',   x: 135, y: 365 },
      { id: 'ancient_tomb', type: 'dungeon', name: '上古剑冢', x: 735, y: 435 },
      { id: 'fire_abyss',   type: 'dungeon', name: '地火熔渊', x: 875, y: 215 },
      { id: 'star_ruins',   type: 'dungeon', name: '坠星遗迹', x: 490, y: 55 },
      { id: 'nether_rift',  type: 'dungeon', name: '九幽裂隙', x: 95,  y: 185 }
    ],
    edges: [
      ['home', 'mkt_qingyun'], ['home', 'mine_jade'], ['home', 'mine_purple'], ['home', 'wanbao'],
      ['mkt_qingyun', 'qingzhu'], ['mkt_qingyun', 'misty_forest'], ['mkt_qingyun', 'mine_iron'],
      ['qingzhu', 'heifeng'], ['qingzhu', 'baicao'], ['qingzhu', 'misty_forest'],
      ['heifeng', 'mine_iron'], ['heifeng', 'beast_valley'], ['heifeng', 'mkt_beihan'], ['heifeng', 'xuesha'],
      ['mkt_beihan', 'xuanbing'], ['mkt_beihan', 'xuesha'], ['xuesha', 'nether_rift'],
      ['xuanbing', 'mine_purple'], ['xuanbing', 'tianjian'], ['xuanbing', 'star_ruins'],
      ['tianjian', 'star_ruins'], ['tianjian', 'wanbao'], ['tianjian', 'mine_fire'],
      ['mine_jade', 'baicao'], ['baicao', 'ancient_tomb'], ['baicao', 'mkt_wanbao'],
      ['wanbao', 'mkt_wanbao'], ['wanbao', 'mine_fire'], ['mine_fire', 'fire_abyss'], ['mkt_wanbao', 'ancient_tomb']
    ]
  };

  // 6. Work Jargon Translations (longest phrases first)
  DATA.WORK_DICT.unshift(
    ['青州万宝拍卖会', '年度算力竞价招标会'],
    ['青州拍卖会', '季度资源竞标会'],
    ['合体渡劫丹', 'P9晋升凭证'],
    ['星辰精铁', '核心算力芯片'],
    ['妖丹灵核', '高优业务组件'],
    ['仙器雏形', '旗舰级架构'],
    ['绝世神兵', 'S级标杆方案'],
    ['青州舆图', '区域节点拓扑'],
    ['修仙坊市', '外部供应链市场'],
    ['公共灵矿', '共享算力集群'],
    ['行军出征', '跨区部署调度'],
    ['长老托管', '中层自动化审批'],
    ['血海深仇', '竞品死磕清单'],
    ['坐化留碑', '离职知识沉淀'],
    ['培元丹', '中级绩效包'],
    ['灵元丹', '高级绩效包'],
    ['元婴丹', 'P7晋升凭证'],
    ['化神丹', 'P8晋升凭证'],
    ['爆炉', '构建失败'],
    ['炸炉', '编译崩溃']
  );
})(typeof window !== 'undefined' ? window : globalThis);
