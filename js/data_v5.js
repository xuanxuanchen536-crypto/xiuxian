(function (global) {
  'use strict';

  const SectOA = global.SectOA = global.SectOA || {};
  const DATA = SectOA.DATA;
  if (!DATA) return;

  // 1. Six Cultivation Paths (六大修炼方向)
  const CULTIVATION_PATHS = [
    { id: 'sword',   name: '剑修', cls: 'path-sword',   desc: '锐不可当：斗法与大比战力 +22%，宗主策略斗法【御剑强攻】伤害 +20%。' },
    { id: 'body',    name: '体修', cls: 'path-body',    desc: '铜皮铁骨：秘境折损率 -45%，斗法气血 +35% 且【灵盾反制】反伤 +30%，掌门渡劫 +8%。' },
    { id: 'demon',   name: '魔修', cls: 'path-demon',   desc: '霸道诡谲：修炼 +28%、战力 +18%，斗法攻击附带 15% 吸血回复（门人野心略增）。' },
    { id: 'spell',   name: '法修', cls: 'path-spell',   desc: '神通万千：修炼 +18%，斗法每回合额外回灵 +10，【神通绝学】伤害 +25%。' },
    { id: 'alchemy', name: '丹修', cls: 'path-alchemy', desc: '济世生财：在宗每旬额外产 +3 灵草与 +12 灵石，每人提升丹房成丹率 +5%（上限 +20%）。' },
    { id: 'array',   name: '阵修', cls: 'path-array',   desc: '算无遗策：每人提升护山大阵 +8%、暗桩潜伏 +18%、斗法减伤 18%，并降曝光度 2 点。' }
  ];

  // 2. Annotate existing 12 Manuals with path & grade (1:黄阶 2:玄阶 3:地阶 4:天阶 5:仙阶)
  const existingPatch = {
    qinglian_sword:  { path: 'sword',   grade: 2, rarity: '良才' },
    taixu_sword:     { path: 'sword',   grade: 3, rarity: '天骄' },
    xueshen_demon:   { path: 'demon',   grade: 2, rarity: '良才' },
    beiming_devour:  { path: 'demon',   grade: 4, rarity: '绝世' },
    evergreen_wood:  { path: 'spell',   grade: 2, rarity: '良才' },
    dari_flame:      { path: 'spell',   grade: 3, rarity: '天骄' },
    xuanbing_mind:   { path: 'spell',   grade: 2, rarity: '良才' },
    mingwang_body:   { path: 'body',    grade: 3, rarity: '天骄' },
    tianji_veil:     { path: 'array',   grade: 2, rarity: '良才' },
    wanjin_abacus:   { path: 'alchemy', grade: 2, rarity: '良才' },
    ziwei_royal:     { path: 'spell',   grade: 4, rarity: '绝世' },
    hongmeng_sutra:  { path: 'spell',   grade: 5, rarity: '神话' }
  };
  for (const m of DATA.MANUALS) {
    const p = existingPatch[m.id] || { path: 'spell', grade: 2, rarity: '良才' };
    m.path = p.path;
    m.grade = p.grade;
    m.rarity = p.rarity;
  }

  // Push 18 new signature manuals -> 30 total Manuals covering all 6 paths (黄阶~仙阶)
  DATA.MANUALS.push(
    // Sword
    { id: 'qingyuan_sword', name: '《青元剑诀》', path: 'sword', grade: 3, rarity: '天骄', reqCangjing: 2, cost: 115, cultBonus: 0.24, powerBonus: 0.30, ambitionDelta: 0, tag: 'sword', desc: '稳健绵长的青竹剑意，大成后可衍化青元剑芒，攻守兼备。' },
    { id: 'dayan_sword',    name: '《大衍神剑诀》', path: 'sword', grade: 4, rarity: '绝世', reqCangjing: 4, cost: 245, cultBonus: 0.30, powerBonus: 0.44, ambitionDelta: 0, tag: 'sword', desc: '分神御剑千百柄，同阶群战与仙盟论剑的无上剑经！' },
    { id: 'zhuxian_sword',  name: '《诛仙四剑真解》', path: 'sword', grade: 5, rarity: '神话', reqCangjing: 5, cost: 360, cultBonus: 0.40, powerBonus: 0.62, ambitionDelta: 2, tag: 'sword', desc: '非铜非铁亦非钢，神鬼难当！全游戏最强杀伐剑修仙经。' },

    // Body
    { id: 'manhuang_body',  name: '《蛮荒炼体诀》', path: 'body', grade: 1, rarity: '普通', reqCangjing: 0, cost: 35,  cultBonus: 0.10, powerBonus: 0.16, ambitionDelta: 0, tag: 'body', desc: '以妖兽精血淬炼筋骨的基础体修法门，开局即可抄录。' },
    { id: 'fansheng_body',  name: '《梵圣真魔功》', path: 'body', grade: 4, rarity: '绝世', reqCangjing: 4, cost: 235, cultBonus: 0.26, powerBonus: 0.45, ambitionDelta: 1, tag: 'body', desc: '修成三头六臂金身法相，体修横推秘境的顶级硬功。' },
    { id: 'bajiu_body',     name: '《八九玄功》', path: 'body', grade: 4, rarity: '绝世', reqCangjing: 4, cost: 255, cultBonus: 0.32, powerBonus: 0.48, ambitionDelta: 0, tag: 'body', desc: '肉身成圣、七十二般变化的太古炼体宝典。' },
    { id: 'huanggu_body',   name: '《荒古镇狱劲》', path: 'body', grade: 5, rarity: '神话', reqCangjing: 5, cost: 350, cultBonus: 0.38, powerBonus: 0.58, ambitionDelta: 0, tag: 'body', desc: '举手投足象鸣震天，一拳轰碎护山大阵的神话级体修仙经！' },

    // Demon
    { id: 'fenjue_flame',   name: '《焚诀·异火吞噬篇》', path: 'demon', grade: 3, rarity: '天骄', reqCangjing: 3, cost: 165, cultBonus: 0.34, powerBonus: 0.36, ambitionDelta: 2, tag: 'fire', desc: '可吞噬万火不断进化的逆天功法！修炼速度远超同阶。' },
    { id: 'tianmo_dafa',    name: '《天魔解体大法》', path: 'demon', grade: 3, rarity: '天骄', reqCangjing: 2, cost: 130, cultBonus: 0.26, powerBonus: 0.40, ambitionDelta: 3, tag: 'demonic', desc: '燃烧气血换取恐怖爆发，魔修临阵拼命的狠辣绝学。' },
    { id: 'tuntian_demon',  name: '《吞天魔功》', path: 'demon', grade: 5, rarity: '神话', reqCangjing: 5, cost: 360, cultBonus: 0.52, powerBonus: 0.54, ambitionDelta: 4, tag: 'demonic', desc: '上古禁忌魔经：凡胎亦可炼化诸天本源化道，威能冠绝魔道！' },

    // Spell
    { id: 'wuxing_spell',   name: '《五行衍道诀》', path: 'spell', grade: 1, rarity: '普通', reqCangjing: 0, cost: 35,  cultBonus: 0.14, powerBonus: 0.12, ambitionDelta: 0, tag: 'wood', desc: '平缓稳妥的五行基础法修入门诀，最适合杂灵根弟子打底。' },
    { id: 'taiyi_thunder',  name: '《太乙神雷诀》', path: 'spell', grade: 3, rarity: '天骄', reqCangjing: 3, cost: 155, cultBonus: 0.24, powerBonus: 0.36, ambitionDelta: 0, tag: 'sword', desc: '召引九天神雷轰敌，雷灵根施展威力惊天地泣鬼神。' },
    { id: 'jiuzhuan_star',  name: '《九转星辰法》', path: 'spell', grade: 4, rarity: '绝世', reqCangjing: 4, cost: 240, cultBonus: 0.38, powerBonus: 0.40, ambitionDelta: 0, tag: 'myth', desc: '引周天星力灌体，神通绵绵不绝，极其适合长线挂机修炼。' },

    // Alchemy
    { id: 'shennong_herb',  name: '《神农百草经》', path: 'alchemy', grade: 1, rarity: '普通', reqCangjing: 0, cost: 35,  cultBonus: 0.12, powerBonus: 0.08, ambitionDelta: -2, tag: 'wood', desc: '识百草、养灵田的基础丹修典籍，丹修弟子入门必读。' },
    { id: 'jiulian_pill',   name: '《九炼丹经》', path: 'alchemy', grade: 3, rarity: '天骄', reqCangjing: 3, cost: 150, cultBonus: 0.26, powerBonus: 0.20, ambitionDelta: -2, tag: 'fire', desc: '以丹入道，修习者炼丹暴击且寿元绵长。' },
    { id: 'fentian_alchemy',name: '《焚天丹帝录》', path: 'alchemy', grade: 4, rarity: '绝世', reqCangjing: 4, cost: 230, cultBonus: 0.35, powerBonus: 0.34, ambitionDelta: 0, tag: 'fire', desc: '古之丹帝遗留秘录，既能炼出十成丹药，亦能以丹火焚敌！' },

    // Array
    { id: 'qimen_array',    name: '《奇门八卦阵图》', path: 'array', grade: 3, rarity: '天骄', reqCangjing: 2, cost: 125, cultBonus: 0.20, powerBonus: 0.26, ambitionDelta: -1, tag: 'spy', desc: '布阵困敌、推演天机，守山门与外派潜伏皆为神技。' },
    { id: 'dayan_soul',     name: '《大衍诀》', path: 'array', grade: 4, rarity: '绝世', reqCangjing: 4, cost: 240, cultBonus: 0.38, powerBonus: 0.32, ambitionDelta: -2, tag: 'spy', desc: '专修神识分裂控阵，修成后神念覆盖百里，一切暗算无所遁形。' },
    { id: 'lunhui_heaven',  name: '《轮回天功》', path: 'array', grade: 5, rarity: '神话', reqCangjing: 5, cost: 355, cultBonus: 0.46, powerBonus: 0.48, ambitionDelta: -2, tag: 'myth', desc: '布周天轮回古阵镇压山门气运，全宗攻防皆臻化境！' }
  );

  const MANUAL_STAGES = ['', '入门', '小成', '大成', '圆满', '化境'];
  const MANUAL_STAGE_MULTS = [1, 1.0, 1.2, 1.45, 1.75, 2.1];
  const MANUAL_THRESHOLDS = [0, 60, 120, 200, 320, 999999];
  const MANUAL_GRADE_NAMES = ['', '黄阶', '玄阶', '地阶', '天阶', '仙阶'];
  const MANUAL_GRADE_RARITY = ['', '普通', '良才', '天骄', '绝世', '神话'];

  // 3. 10 Exclusive Legend Protagonist Mythic Talents (weight 0.001 + exclusive: true)
  DATA.TALENTS.push(
    { id: 't_green_bottle',   name: '掌天小绿瓶',   rarity: '神话', color: 'mythic', weight: 0.001, exclusive: true, cultMod: 0.42, powerMod: 0.32, stoneBonus: 10, herbBonus: 14, spyBonus: 0.20, survivalBonus: 0.45, exposureMod: -4, ambitionMod: -15, loyaltyMod: 6,  desc: '【韩立专属】凝聚天地月华催熟灵药，在宗每旬 +14 灵草！稳健苟道第一人，打不过必跑。' },
    { id: 't_yaolao_fire',    name: '药老与异火',   rarity: '神话', color: 'mythic', weight: 0.001, exclusive: true, cultMod: 0.48, powerMod: 0.42, stoneBonus: 8,  herbBonus: 0,  spyBonus: 0.10, survivalBonus: 0.20, exposureMod: 5,  ambitionMod: 2,   loyaltyMod: 10, desc: '【萧炎专属】戒指残魂师尊兼掌异火，丹房成丹率 +12%，越阶挑战从无敌手！' },
    { id: 't_tahua_zizai',    name: '他化自在法',   rarity: '神话', color: 'mythic', weight: 0.001, exclusive: true, cultMod: 0.50, powerMod: 0.60, stoneBonus: 0,  herbBonus: 0,  spyBonus: 0,    survivalBonus: 0.25, exposureMod: 8,  ambitionMod: 4,   loyaltyMod: 8,  desc: '【石昊专属】独断万古的体道神通！大比与仙盟论剑战力毁天灭地。' },
    { id: 't_wanwu_ding',     name: '万物母气鼎',   rarity: '神话', color: 'mythic', weight: 0.001, exclusive: true, cultMod: 0.44, powerMod: 0.58, stoneBonus: 6,  herbBonus: 0,  spyBonus: 0,    survivalBonus: 0.35, exposureMod: 6,  ambitionMod: 0,   loyaltyMod: 10, desc: '【叶凡专属】玄黄母气护体破万法，肉身硬抗天劫与毒计。' },
    { id: 't_tianni_orb',     name: '天逆珠·极境',  rarity: '神话', color: 'mythic', weight: 0.001, exclusive: true, cultMod: 0.45, powerMod: 0.55, stoneBonus: 0,  herbBonus: 0,  spyBonus: 0.15, survivalBonus: 0.20, exposureMod: 4,  ambitionMod: 8,   loyaltyMod: 0,  desc: '【王林专属】顺为凡、逆则仙！魔道杀伐之气凛冽，极境神识碾压同代。' },
    { id: 't_spring_autumn',  name: '春秋蝉算计',   rarity: '神话', color: 'mythic', weight: 0.001, exclusive: true, cultMod: 0.50, powerMod: 0.38, stoneBonus: 18, herbBonus: 0,  spyBonus: 0.40, survivalBonus: 0.35, exposureMod: -5, ambitionMod: 25,  loyaltyMod: -12,desc: '【方源专属】五百年老魔重生！卧底算计无解但野心极高，谨防被其反客为主！' },
    { id: 't_stone_talisman', name: '神秘祖石符',   rarity: '神话', color: 'mythic', weight: 0.001, exclusive: true, cultMod: 0.40, powerMod: 0.48, stoneBonus: 5,  herbBonus: 5,  spyBonus: 0,    survivalBonus: 0.25, exposureMod: 3,  ambitionMod: 0,   loyaltyMod: 10, desc: '【林动专属】石符淬体锻神，武动乾坤、愈战愈勇。' },
    { id: 't_bronze_mirror',  name: '妖封铜镜欠条', rarity: '神话', color: 'mythic', weight: 0.001, exclusive: true, cultMod: 0.38, powerMod: 0.34, stoneBonus: 30, herbBonus: 4,  spyBonus: 0.15, survivalBonus: 0.20, exposureMod: 2,  ambitionMod: 5,   loyaltyMod: 4,  desc: '【孟浩专属】见钱眼开第一财神！每旬额外生财 +30 灵石，最喜欢收欠条。' },
    { id: 't_not_immortal',   name: '不为成仙·吞天',rarity: '神话', color: 'mythic', weight: 0.001, exclusive: true, cultMod: 0.58, powerMod: 0.62, stoneBonus: 0,  herbBonus: 0,  spyBonus: 0.10, survivalBonus: 0.30, exposureMod: 6,  ambitionMod: 6,   loyaltyMod: 4,  desc: '【狠人大帝专属】一介凡胎逆天斩尽诸王！不问成仙，只为红尘一念。' },
    { id: 't_sword_wall',     name: '剑气长城本命剑',rarity:'神话', color: 'mythic', weight: 0.001, exclusive: true, cultMod: 0.36, powerMod: 0.52, stoneBonus: 4,  herbBonus: 0,  spyBonus: 0,    survivalBonus: 0.25, exposureMod: 2,  ambitionMod: -20, loyaltyMod: 22, desc: '【陈平安专属】讲理又护短的剑修楷模，忠肝义胆绝不背叛，一剑开天门！' }
  );

  // 4. 10 Legendary Novel Protagonists (added to WORLD_NPCS -> 31 total)
  DATA.WORLD_NPCS.push(
    { id: 'leg_hanli',      name: '韩立',     sectId: null, sectName: '黄枫散修', role: 'wanderer', roleTitle: '传奇散修', isLegend: true, cultPath: 'spell',   signatureManualId: 'qingyuan_sword', age: 22, realmIdx: 10, rootId: 'five_mixed',      constId: 'mortal',         talentId: 't_green_bottle',   portrait: 3,  poachable: true, desc: '外号“韩老魔”，四系杂灵根起家却揣着掌天小绿瓶，行事极其稳健，打不过就撒腿跑路！' },
    { id: 'leg_xiaoyan',    name: '萧炎',     sectId: null, sectName: '迦南散修', role: 'wanderer', roleTitle: '传奇天骄', isLegend: true, cultPath: 'alchemy', signatureManualId: 'fenjue_flame',   age: 20, realmIdx: 9,  rootId: 'solar_glass',     constId: 'crimson_flame',  talentId: 't_yaolao_fire',    portrait: 0,  poachable: true, desc: '“三十年河东，三十年河西！”身怀药老指点与焚诀异火，既是炼丹宗师又是越阶战神。' },
    { id: 'leg_shihao',     name: '石昊',     sectId: null, sectName: '石村少年', role: 'wanderer', roleTitle: '荒天帝幼苗',isLegend: true, cultPath: 'body',    signatureManualId: 'huanggu_body',   age: 18, realmIdx: 11, rootId: 'qilin_myth',      constId: 'supreme_bone',   talentId: 't_tahua_zizai',    portrait: 2,  poachable: true, desc: '爱吃凶兽肉的传奇体修少年，至尊骨再塑无敌路，投喂点灵兽肉便极易动心归附！' },
    { id: 'leg_yefan',      name: '叶凡',     sectId: null, sectName: '荒古游侠', role: 'wanderer', roleTitle: '荒古圣体', isLegend: true, cultPath: 'body',    signatureManualId: 'bajiu_body',     age: 24, realmIdx: 13, rootId: 'primordial_myth', constId: 'ancient_holy',   talentId: 't_wanwu_ding',     portrait: 2,  poachable: true, desc: '打破荒古圣体诅咒的奇才，头顶万物母气鼎，一双金拳横扫同代天骄。' },
    { id: 'leg_wanglin',    name: '王林',     sectId: null, sectName: '恒岳散修', role: 'wanderer', roleTitle: '顺凡逆仙', isLegend: true, cultPath: 'demon',   signatureManualId: 'beiming_devour', age: 26, realmIdx: 14, rootId: 'shadow_mut',      constId: 'ghost_shadow',   talentId: 't_tianni_orb',     portrait: 5,  poachable: true, desc: '白发冷峻的铁血魔修，“顺为凡，逆则仙”，极重恩义却也杀伐果断。' },
    { id: 'leg_fangyuan',   name: '方源',     sectId: null, sectName: '魔道蛊修', role: 'wanderer', roleTitle: '春秋老魔', isLegend: true, cultPath: 'demon',   signatureManualId: 'tuntian_demon',  age: 28, realmIdx: 13, rootId: 'four_mixed',      constId: 'scheme_master',  talentId: 't_spring_autumn',  portrait: 5,  poachable: true, desc: '重活五百年的极致利己主义者，算计与战力俱为顶尖——招入宗门务必看紧或下魂印！' },
    { id: 'leg_lindong',    name: '林动',     sectId: null, sectName: '炎城散修', role: 'wanderer', roleTitle: '武祖雏形', isLegend: true, cultPath: 'body',    signatureManualId: 'fansheng_body',  age: 21, realmIdx: 10, rootId: 'thunder_mut',     constId: 'thunder_war',    talentId: 't_stone_talisman', portrait: 0,  poachable: true, desc: '青阳镇走出的坚毅少年，得神秘祖石符淬体，护短重情，绝境爆种能力极强。' },
    { id: 'leg_menghao',    name: '孟浩',     sectId: null, sectName: '靠山散修', role: 'wanderer', roleTitle: '封妖财神', isLegend: true, cultPath: 'alchemy', signatureManualId: 'wanjin_abacus',  age: 23, realmIdx: 11, rootId: 'earth_heaven',    constId: 'treasure_magnet',talentId: 't_bronze_mirror',  portrait: 1,  poachable: true, desc: '手里揣着一叠欠条的青衫书生，丹道天赋出众且最擅长把别人宗门薅秃！' },
    { id: 'leg_henren',     name: '狠人大帝', sectId: null, sectName: '南岭红颜', role: 'wanderer', roleTitle: '绝世女帝', isLegend: true, cultPath: 'demon',   signatureManualId: 'tuntian_demon',  age: 30, realmIdx: 17, rootId: 'five_mixed',      constId: 'spirit_devour',  talentId: 't_not_immortal',   portrait: 9,  poachable: true, desc: '戴着鬼脸面具的绝代风华女子，以凡胎俗骨修出吞天魔功，战力冠绝青州天骄榜！' },
    { id: 'leg_chenpingan', name: '陈平安',   sectId: null, sectName: '落魄剑客', role: 'wanderer', roleTitle: '山崖剑修', isLegend: true, cultPath: 'sword',   signatureManualId: 'taixu_sword',    age: 21, realmIdx: 11, rootId: 'sword_mut',       constId: 'sword_bone',     talentId: 't_sword_wall',     portrait: 1,  poachable: true, desc: '背着剑箱一步步丈量天下的年轻剑修，心性纯善稳重，对掌门讲规矩极有好感。' }
  );

  // 5. Legendary Visit Encounters (for fortune channel)
  const LEGEND_VISITS = [
    {
      npcId: 'leg_hanli',
      title: '黄枫散修「韩立」夜访灵田',
      text: '一名皮肤微黑的青年散修悄然求见，愿以两枚罕见丹药交换贵宗灵田借用一宿（似乎在催熟某种奇异灵草）。',
      choices: [
        { id: 'help', label: '慷慨借出灵田并赠灵草 (-20灵草，好感+40，得聚气丹)', eff: { herbs: -20, rel: 40, pill: 'juqi' }, res: '韩立暗暗记下这份香火情，临走留下两瓶精纯聚气丹。' },
        { id: 'invite', label: '开出高薪与保护条件诚邀入宗 (-120灵石，55%直接招募！)', eff: { stones: -120, recruitChance: 0.55 }, res: '韩立权衡利弊后觉得背靠大宗好乘凉，欣然入宗！', failRes: '韩立警惕地抱拳辞别：“在下散漫惯了，日后再叙。”（好感+15）' }
      ]
    },
    {
      npcId: 'leg_xiaoyan',
      title: '黑袍少年「萧炎」山门求购火晶',
      text: '背负玄重尺的黑袍青年登门拜访，表示愿高价交换我宗库房里的一缕地火晶髓，顺便帮你炼一炉丹。',
      choices: [
        { id: 'gift', label: '直接相赠火晶交个朋友 (好感+45，免费炼得筑基丹)', eff: { rel: 45, pill: 'zhuji' }, res: '萧炎大喜：“此恩萧炎铭记！这颗刚出炉的筑基丹权作谢礼！”' },
        { id: 'invite', label: '奉上丹房长老席位盛情邀请 (-150灵石，60%直接入宗！)', eff: { stones: -150, recruitChance: 0.60 }, res: '药老在戒指里点点头，萧炎当即拜入贵宗！', failRes: '萧炎婉拒：“三年之约未了，暂不入宗门。”（好感+20）' }
      ]
    },
    {
      npcId: 'leg_shihao',
      title: '「石昊」蹲在山门外烤凶兽肉',
      text: '一个啃着硕大妖兽腿的少年流着口水看你宗门：“喂，你们家后山好像有好吃的灵兽，分我两顿呗？”',
      choices: [
        { id: 'feast', label: '灵膳堂管够！请他吃顿饱的 (-60灵石，好感+45)', eff: { stones: -60, rel: 45 }, res: '石昊吃得满嘴流油，拍胸脯表示以后罩着你！' },
        { id: 'invite', label: '“入我宗门，天天管饱！” (-160灵石，60%直接拐进宗门！)', eff: { stones: -160, recruitChance: 0.60 }, res: '吃货少年石昊当场扛起大鼎拜入山门！', failRes: '石昊擦擦嘴跑去别处找兽奶喝了（好感+20）。' }
      ]
    },
    {
      npcId: 'leg_chenpingan',
      title: '青衫剑客「陈平安」借宿藏经阁廊檐',
      text: '风雪夜，一名背剑少年自备干粮在山门外避雪，见你出来连忙起身行礼，顺手帮你修好了门口松动的石阶。',
      choices: [
        { id: 'tea', label: '请入大殿共饮热茶论剑 (好感+40，掌门修为+25%)', eff: { rel: 40, masterExpPct: 0.25 }, res: '一壶清茶论道至天明，陈平安对贵宗门风大为赞赏。' },
        { id: 'invite', label: '赠予十两银钱灵石诚邀留下 (-100灵石，65%直接入宗！)', eff: { stones: -100, recruitChance: 0.65 }, res: '陈平安思忖片刻认真点头：“好，我留下来讲道理、练剑。”', failRes: '陈平安谢绝好意，踏雪继续南行（好感+20）。' }
      ]
    }
  ];

  // 6. Prepend v5 Work Jargon Terms
  DATA.WORK_DICT.unshift(
    ['功法熟练度', 'SOP技能掌握度'],
    ['传奇主角', '行业顶级大牛'],
    ['剑修', '核心架构岗'],
    ['体修', '高抗压运维岗'],
    ['魔修', '狼性增长岗'],
    ['法修', '全栈算法岗'],
    ['丹修', '供应链后勤岗'],
    ['阵修', '安全风控岗'],
    ['黄阶', 'T1级'], ['玄阶', 'T2级'], ['地阶', 'T3级'], ['天阶', 'T4级'], ['仙阶', 'T5专家级']
  );

  DATA.CULTIVATION_PATHS = CULTIVATION_PATHS;
  DATA.MANUAL_STAGES = MANUAL_STAGES;
  DATA.MANUAL_STAGE_MULTS = MANUAL_STAGE_MULTS;
  DATA.MANUAL_THRESHOLDS = MANUAL_THRESHOLDS;
  DATA.MANUAL_GRADE_NAMES = MANUAL_GRADE_NAMES;
  DATA.MANUAL_GRADE_RARITY = MANUAL_GRADE_RARITY;
  DATA.LEGEND_VISITS = LEGEND_VISITS;
})(typeof window !== 'undefined' ? window : globalThis);
