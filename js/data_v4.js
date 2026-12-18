(function (global) {
  'use strict';

  const SectOA = global.SectOA = global.SectOA || {};
  const DATA = SectOA.DATA;
  if (!DATA) return;

  // 1. 7-Tier Rarity Meta Mapping
  const RARITY_META = {
    '普通': { tierCls: 'tier-common', ringCls: 'rar-gray',   boxCls: '',          score: 1 },
    '良才': { tierCls: 'tier-good',   ringCls: 'rar-green',  boxCls: '',          score: 3 },
    '奇遇': { tierCls: 'tier-odd',    ringCls: 'rar-cyan',   boxCls: '',          score: 5 },
    '稀有': { tierCls: 'tier-rare',   ringCls: 'rar-blue',   boxCls: '',          score: 6 },
    '天骄': { tierCls: 'tier-rare',   ringCls: 'rar-blue',   boxCls: '',          score: 7 },
    '异变': { tierCls: 'tier-epic',   ringCls: 'rar-purple', boxCls: 'tb-epic',   score: 10 },
    '绝世': { tierCls: 'tier-epic',   ringCls: 'rar-purple', boxCls: 'tb-epic',   score: 12 },
    '传说': { tierCls: 'tier-legend', ringCls: 'rar-legend', boxCls: 'tb-legend', score: 16 },
    '神话': { tierCls: 'tier-mythic', ringCls: 'rar-mythic', boxCls: 'tb-mythic', score: 22 }
  };

  function normalizeRarityColors(list) {
    const colorMap = {
      '普通': 'gray',
      '良才': 'green',
      '奇遇': 'cyan',
      '稀有': 'blue',
      '天骄': 'blue',
      '异变': 'purple',
      '绝世': 'purple',
      '传说': 'legend',
      '神话': 'mythic'
    };
    for (const item of list) {
      if (item.rarity && colorMap[item.rarity]) {
        item.color = colorMap[item.rarity];
      }
    }
  }

  normalizeRarityColors(DATA.ROOTS);
  normalizeRarityColors(DATA.CONSTITUTIONS);
  normalizeRarityColors(DATA.TALENTS);

  // 2. 21 Named World Cultivators (7 Sect Masters + 10 Young Prodigies + 4 Wandering Legends)
  const WORLD_NPCS = [
    // 7 Sect Masters
    { id: 'npc_gu',     name: '顾长歌',   sectId: 'tianjian', sectName: '天剑阁', role: 'master',  roleTitle: '天剑阁主', age: 185, realmIdx: 19, rootId: 'sword_mut',     constId: 'sword_immortal', talentId: 't_sword_supreme', portrait: 4,  poachable: false, desc: '青州正道剑修第一人，一手太虚剑意出神入化。' },
    { id: 'npc_ming',   name: '冥骨老祖', sectId: 'xuesha',   sectName: '血煞宗', role: 'master',  roleTitle: '血煞老祖', age: 210, realmIdx: 18, rootId: 'shadow_mut',    constId: 'blood_asura',    talentId: 't_overlord_might', portrait: 5,  poachable: false, desc: '魔道巨擘，嗜血好杀，常在暗处收容各派叛徒。' },
    { id: 'npc_jin',    name: '金算盘',   sectId: 'wanbao',   sectName: '万宝楼', role: 'master',  roleTitle: '万宝楼主', age: 140, realmIdx: 17, rootId: 'earth_heaven',  constId: 'treasure_magnet',talentId: 't_midas_touch',   portrait: 1,  poachable: false, desc: '笑眯眯的商业大能，坐拥半个青州的灵石矿脉。' },
    { id: 'npc_qing',   name: '青囊居士', sectId: 'baicao',   sectName: '百草谷', role: 'master',  roleTitle: '百草谷主', age: 162, realmIdx: 16, rootId: 'single_wood',   constId: 'jade_pill',      talentId: 't_pill_flame',    portrait: 10, poachable: false, desc: '九品炼丹大宗师，青州半数结金丹出自其手。' },
    { id: 'npc_xue',    name: '雪无瑕',   sectId: 'xuanbing', sectName: '玄冰宫', role: 'master',  roleTitle: '玄冰宫主', age: 150, realmIdx: 17, rootId: 'ice_mut',       constId: 'taiyin_moon',    talentId: 't_immortal_rebirth', portrait: 6, poachable: false, desc: '冰肌玉骨的绝代女修，常年闭关鲜少问世。' },
    { id: 'npc_tie',    name: '铁面虎',   sectId: 'heifeng',  sectName: '黑风寨', role: 'master',  roleTitle: '黑风寨主', age: 88,  realmIdx: 10, rootId: 'two_fire_gold', constId: 'vajra_body',     talentId: 't_born_might',    portrait: 2,  poachable: false, desc: '靠拦路打劫起家的筑基匪首，欺软怕硬。' },
    { id: 'npc_mo',     name: '墨清风',   sectId: 'qingzhu',  sectName: '青竹门', role: 'master',  roleTitle: '青竹掌门', age: 95,  realmIdx: 11, rootId: 'two_wood_water',constId: 'azure_lotus',    talentId: 't_mortal_karma',  portrait: 1,  poachable: false, desc: '温厚守礼的邻宗掌门，对年轻后辈颇为关照。' },

    // 10 Rival Sect Young Prodigies (age <= 65, eligible for 天骄榜 & Poachable)
    { id: 'npc_lu',     name: '陆玄清',   sectId: 'tianjian', sectName: '天剑阁', role: 'prodigy', roleTitle: '剑子',     age: 24,  realmIdx: 14, rootId: 'sword_mut',     constId: 'supreme_bone',   talentId: 't_qilin_destiny', portrait: 0,  poachable: true,  desc: '天剑阁百年一遇的至尊骨剑子，常年霸榜青州天骄前二！' },
    { id: 'npc_ruoxue', name: '白若雪',   sectId: 'tianjian', sectName: '天剑阁', role: 'prodigy', roleTitle: '剑姬',     age: 21,  realmIdx: 11, rootId: 'single_gold',   constId: 'flawless_sword', talentId: 't_decisive_kill', portrait: 8,  poachable: true,  desc: '高冷骄傲的天剑阁女剑修，出手绝不留情。' },
    { id: 'npc_li',     name: '厉血幽',   sectId: 'xuesha',   sectName: '血煞宗', role: 'prodigy', roleTitle: '血魔子',   age: 27,  realmIdx: 14, rootId: 'shadow_mut',    constId: 'double_pupils',  talentId: 't_emperor_aura',  portrait: 5,  poachable: true,  desc: '天生重瞳的魔道杀神，传言曾单剑屠灭三座邪修据点。' },
    { id: 'npc_qian',   name: '钱万贯',   sectId: 'wanbao',   sectName: '万宝楼', role: 'prodigy', roleTitle: '少楼主',   age: 25,  realmIdx: 12, rootId: 'earth_heaven',  constId: 'qilin_auspice',  talentId: 't_golden_dragon', portrait: 3,  poachable: true,  desc: '身负麒麟瑞兽体的超级富二代，全靠砸仙器与灵石堆境界。' },
    { id: 'npc_zhi',    name: '苏芷',     sectId: 'baicao',   sectName: '百草谷', role: 'prodigy', roleTitle: '药仙子',   age: 22,  realmIdx: 10, rootId: 'single_wood',   constId: 'chaos_lotus',    talentId: 't_pill_flame',    portrait: 7,  poachable: true,  desc: '温婉灵动的百草谷小师妹，暗藏混沌青莲体的绝世资质！' },
    { id: 'npc_ning',   name: '苏凝霜',   sectId: 'xuanbing', sectName: '玄冰宫', role: 'prodigy', roleTitle: '冰圣女',   age: 23,  realmIdx: 13, rootId: 'ice_mut',       constId: 'pure_yin',       talentId: 't_seven_apertures',portrait: 6,  poachable: true,  desc: '玄冰宫当代圣女，冷若冰霜，却极易因仰慕强者而动心。' },
    { id: 'npc_yan',    name: '炎无极',   sectId: 'wanbao',   sectName: '万宝楼', role: 'prodigy', roleTitle: '客卿天骄', age: 29,  realmIdx: 12, rootId: 'solar_glass',   constId: 'crimson_flame',  talentId: 't_thunder_favored',portrait: 2,  poachable: true,  desc: '万宝楼高薪聘请的客卿天才，只要你出价更高便肯跳槽。' },
    { id: 'npc_ye',     name: '夜无声',   sectId: 'xuesha',   sectName: '血煞宗', role: 'prodigy', roleTitle: '影杀卫',   age: 26,  realmIdx: 11, rootId: 'wind_mut',      constId: 'shadow_assassin',talentId: 't_heaven_cloak',  portrait: 9,  poachable: true,  desc: '神出鬼没的暗杀高手，若能挖回当暗桩堪称无敌。' },
    { id: 'npc_zhu',    name: '林青竹',   sectId: 'qingzhu',  sectName: '青竹门', role: 'prodigy', roleTitle: '大师兄',   age: 23,  realmIdx: 8,  rootId: 'three_true',    constId: 'xuanniao_destiny',talentId: 't_unyielding',    portrait: 1,  poachable: true,  desc: '踏实勤勉的邻宗大师兄，自带天命玄鸟体福缘。' },
    { id: 'npc_hu',     name: '胡媚儿',   sectId: 'xuanbing', sectName: '玄冰宫', role: 'prodigy', roleTitle: '内门仙子', age: 20,  realmIdx: 9,  rootId: 'yinyang_twin',  constId: 'charming_bone',  talentId: 't_mortal_karma',  portrait: 11, poachable: true,  desc: '妩媚灵动，极擅交际，在青州年轻一辈中人脉极广。' },

    // 4 Wandering Geniuses (散修)
    { id: 'npc_taibai', name: '李太白',   sectId: null,       sectName: '青莲散修', role: 'wanderer',roleTitle: '酒剑仙',   age: 34,  realmIdx: 15, rootId: 'qilin_myth',    constId: 'drunken_immortal',talentId: 't_sword_supreme', portrait: 3,  poachable: true,  desc: '吟诗饮酒的绝代散修剑仙，只服强者与美酒！' },
    { id: 'npc_haotian',name: '石昊天',   sectId: null,       sectName: '荒野散修', role: 'wanderer',roleTitle: '荒古少年', age: 18,  realmIdx: 9,  rootId: 'chaos_root',    constId: 'ancient_holy',   talentId: 't_ring_grandpa',  portrait: 0,  poachable: true,  desc: '落魄山村走出的神秘少年，身上似乎藏着逆天大秘。' },
    { id: 'npc_qianqian',name:'苏浅浅',   sectId: null,       sectName: '游侠散修', role: 'wanderer',roleTitle: '红衣女侠', age: 20,  realmIdx: 8,  rootId: 'single_fire',   constId: 'dragon_phoenix', talentId: 't_eu_luck',       portrait: 8,  poachable: true,  desc: '古道热肠的红衣侠女，结交好感后极易被招揽入门。' },
    { id: 'npc_xiaobao',name: '莫小宝',   sectId: null,       sectName: '寻矿散修', role: 'wanderer',roleTitle: '寻宝童子', age: 19,  realmIdx: 6,  rootId: 'star_true',     constId: 'ore_affinity',   talentId: 't_vein_seeker',   portrait: 3,  poachable: true,  desc: '嗅觉胜过灵犬的矿脉奇才，最喜欢去赌石坊碰运气。' }
  ];

  // 3. 8 Unlockable Master Titles
  const MASTER_TITLES = [
    { id: 'novice',      name: '初出茅庐', badge: 'gray',   desc: '初任掌门，暂无额外称号加成。' },
    { id: 'gambler',     name: '赌石圣手', badge: 'amber',  desc: '青州赌石坊切出大奖累计 3 次解锁：赌石极品爆率额外 +15%。' },
    { id: 'duelist',     name: '百战剑豪', badge: 'blue',   desc: '约战斗法或护山斩将累计胜 3 场解锁：宗主斗法伤害 +15%。' },
    { id: 'poacher',     name: '挖角狂魔', badge: 'purple', desc: '成功重金挖角外部天骄 2 人解锁：此后挖角成功率额外 +15%。' },
    { id: 'founder',     name: '开宗宗师', badge: 'cyan',   desc: '自创神通并推演至地阶及以上解锁：自创神通全属性 +20%。' },
    { id: 'lover',       name: '红尘仙侣', badge: 'legend', desc: '与道侣情深意笃（完成 2 次双修或与名门结缘）解锁：双修修为收益 +30%。' },
    { id: 'top_prodigy', name: '青州第一天骄', badge: 'mythic', desc: '宗主本人登顶青州天骄榜榜首解锁：个人威望获取速度 +25%。' },
    { id: 'supreme',     name: '青州至尊', badge: 'mythic', desc: '宗主登顶青州战力总榜第一解锁：全宗总战力 +12%，所有弟子忠诚上限安稳 +10！' }
  ];

  // 4. Custom Manual Elements & Styles
  const CUSTOM_ELEMENTS = [
    { id: 'sword', name: '太虚剑意', tag: 'sword', cultBonus: 0.14, powerBonus: 0.24 },
    { id: 'fire',  name: '焚天真火', tag: 'fire',  cultBonus: 0.16, powerBonus: 0.22 },
    { id: 'ice',   name: '玄冥寒冰', tag: 'ice',   cultBonus: 0.18, powerBonus: 0.18 },
    { id: 'wood',  name: '长生乙木', tag: 'wood',  cultBonus: 0.24, powerBonus: 0.12 },
    { id: 'demon', name: '九幽魔元', tag: 'demonic', cultBonus: 0.20, powerBonus: 0.24 },
    { id: 'myth',  name: '鸿蒙混沌', tag: 'myth',  cultBonus: 0.22, powerBonus: 0.22 }
  ];

  const CUSTOM_STYLES = [
    { id: 'balanced', name: '总诀（攻守兼备）', cultMod: 0.08, powerMod: 0.08 },
    { id: 'burst',    name: '斩仙式（极致爆发）', cultMod: 0.02, powerMod: 0.18 },
    { id: 'meditate', name: '吐纳篇（极速修炼）', cultMod: 0.18, powerMod: 0.02 },
    { id: 'guard',    name: '镇岳经（护体镇魂）', cultMod: 0.06, powerMod: 0.12 },
    { id: 'secret',   name: '秘传典（全面精深）', cultMod: 0.12, powerMod: 0.12 }
  ];

  // 5. Gamble Stone Tiers
  const GAMBLE_STONES = [
    { id: 'low',  name: '青皮老坑石', cost: 30,  badge: 'green',  desc: '矿洞边缘常见原石，小赌怡情，大概率开出灵草、聚气丹或小赚灵石。' },
    { id: 'mid',  name: '古矿裂纹石', cost: 90,  badge: 'blue',   desc: '隐隐透出灵光的古矿毛料，有机会切出极品灵石、洗髓丹或上古残兵！' },
    { id: 'high', name: '太初紫雾石', cost: 220, badge: 'purple', desc: '传说封存着太古神源的奇石，血亏或一刀暴富、直接切出绝世法宝！' }
  ];

  // 6. Ancient Battlefield Exploration Nodes
  const EXPLORE_NODES = [
    { depth: 1, name: '浅层·残破剑冢外围', riskPct: 15, stoneMin: 55, stoneMax: 110, herbMin: 15, herbMax: 30, expPct: 0.18 },
    { depth: 2, name: '中层·古宗崩塌藏宝殿', riskPct: 40, stoneMin: 130, stoneMax: 240, herbMin: 25, herbMax: 55, expPct: 0.30 },
    { depth: 3, name: '深渊·太古仙尊陨落核', riskPct: 65, stoneMin: 280, stoneMax: 520, herbMin: 50, herbMax: 95, expPct: 0.50 }
  ];

  // 7. Prepend v4 Work Jargon Terms
  DATA.WORK_DICT.unshift(
    ['青州第一天骄', '行业Top1高潜新星'],
    ['青州风云榜', '行业人才与战力榜'],
    ['青州天骄榜', '行业35岁以下高潜榜'],
    ['青州战力榜', '行业大咖综合实力榜'],
    ['青州至尊', '行业头部一号位'],
    ['宗主行宫', '总监个人工作台'],
    ['青州赌石坊', '盲盒风险投资摊'],
    ['古战场亲探', '一线高危项目亲征'],
    ['自创神通', '自研核心专利SOP'],
    ['道侣双修', '核心合伙人深度协同'],
    ['少宗主', '嫡系头号接班人'],
    ['重金挖角', '高薪猎头挖人'],
    ['约战斗法', '公开业务PK对决'],
    ['结交论道', '行业茶话会建联'],
    ['赌石坊', '盲盒投资摊'],
    ['道侣', '职场黄金搭档'],
    ['宗主', '部门总监']
  );

  DATA.RARITY_META = RARITY_META;
  DATA.WORLD_NPCS = WORLD_NPCS;
  DATA.MASTER_TITLES = MASTER_TITLES;
  DATA.CUSTOM_ELEMENTS = CUSTOM_ELEMENTS;
  DATA.CUSTOM_STYLES = CUSTOM_STYLES;
  DATA.GAMBLE_STONES = GAMBLE_STONES;
  DATA.EXPLORE_NODES = EXPLORE_NODES;
})(typeof window !== 'undefined' ? window : globalThis);
