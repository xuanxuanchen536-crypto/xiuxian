(function (global) {
  'use strict';

  const SectOA = global.SectOA = global.SectOA || {};

  // Realms progression (28 steps from 炼气一层 to 渡劫飞升)
  const REALMS = [
    { id: 'qi_1', name: '炼气一层', tier: 1, basePower: 12, reqExp: 40, lifespan: 90, breakCost: 12 },
    { id: 'qi_2', name: '炼气二层', tier: 1, basePower: 18, reqExp: 55, lifespan: 95, breakCost: 15 },
    { id: 'qi_3', name: '炼气三层', tier: 1, basePower: 26, reqExp: 72, lifespan: 100, breakCost: 20 },
    { id: 'qi_4', name: '炼气四层', tier: 1, basePower: 36, reqExp: 92, lifespan: 105, breakCost: 25 },
    { id: 'qi_5', name: '炼气五层', tier: 1, basePower: 48, reqExp: 115, lifespan: 110, breakCost: 30 },
    { id: 'qi_6', name: '炼气六层', tier: 1, basePower: 64, reqExp: 140, lifespan: 115, breakCost: 36 },
    { id: 'qi_7', name: '炼气七层', tier: 1, basePower: 82, reqExp: 170, lifespan: 120, breakCost: 44 },
    { id: 'qi_8', name: '炼气八层', tier: 1, basePower: 104, reqExp: 205, lifespan: 125, breakCost: 52 },
    { id: 'qi_9', name: '炼气九层', tier: 1, basePower: 130, reqExp: 245, lifespan: 130, breakCost: 65 },

    { id: 'zhuji_1', name: '筑基初期', tier: 2, basePower: 195, reqExp: 340, lifespan: 220, breakCost: 100 },
    { id: 'zhuji_2', name: '筑基中期', tier: 2, basePower: 265, reqExp: 430, lifespan: 240, breakCost: 130 },
    { id: 'zhuji_3', name: '筑基后期', tier: 2, basePower: 350, reqExp: 540, lifespan: 260, breakCost: 165 },
    { id: 'zhuji_4', name: '筑基圆满', tier: 2, basePower: 460, reqExp: 680, lifespan: 280, breakCost: 220 },

    { id: 'jindan_1', name: '金丹初期', tier: 3, basePower: 690, reqExp: 920, lifespan: 480, breakCost: 320 },
    { id: 'jindan_2', name: '金丹中期', tier: 3, basePower: 920, reqExp: 1180, lifespan: 520, breakCost: 410 },
    { id: 'jindan_3', name: '金丹后期', tier: 3, basePower: 1220, reqExp: 1480, lifespan: 560, breakCost: 520 },
    { id: 'jindan_4', name: '金丹圆满', tier: 3, basePower: 1620, reqExp: 1850, lifespan: 620, breakCost: 680 },

    { id: 'yuanying_1', name: '元婴初期', tier: 4, basePower: 2450, reqExp: 2500, lifespan: 1000, breakCost: 950 },
    { id: 'yuanying_2', name: '元婴中期', tier: 4, basePower: 3250, reqExp: 3200, lifespan: 1120, breakCost: 1200 },
    { id: 'yuanying_3', name: '元婴后期', tier: 4, basePower: 4300, reqExp: 4100, lifespan: 1250, breakCost: 1550 },
    { id: 'yuanying_4', name: '元婴圆满', tier: 4, basePower: 5700, reqExp: 5200, lifespan: 1400, breakCost: 2000 },

    { id: 'huashen_1', name: '化神初期', tier: 5, basePower: 8400, reqExp: 7000, lifespan: 2200, breakCost: 2800 },
    { id: 'huashen_2', name: '化神中期', tier: 5, basePower: 11400, reqExp: 9000, lifespan: 2450, breakCost: 3600 },
    { id: 'huashen_3', name: '化神后期', tier: 5, basePower: 15500, reqExp: 11500, lifespan: 2700, breakCost: 4600 },
    { id: 'huashen_4', name: '化神圆满', tier: 5, basePower: 21000, reqExp: 14500, lifespan: 3000, breakCost: 6000 },

    { id: 'dacheng', name: '大乘期', tier: 6, basePower: 33000, reqExp: 22000, lifespan: 5000, breakCost: 9500 },
    { id: 'dujie', name: '渡劫期', tier: 7, basePower: 52000, reqExp: 34000, lifespan: 8000, breakCost: 15000 },
    { id: 'feisheng', name: '飞升仙界', tier: 8, basePower: 90000, reqExp: 999999, lifespan: 99999, breakCost: 99999 }
  ];

  // 14 Spirit Roots
  const ROOTS = [
    { id: 'five_mixed', name: '五系杂灵根', rarity: '普通', color: 'gray', weight: 22, cultMult: 0.72, powerMult: 0.90, desc: '五行驳杂，吐纳缓慢，全靠勤勉与资源硬堆。' },
    { id: 'four_mixed', name: '四系伪灵根', rarity: '普通', color: 'gray', weight: 18, cultMult: 0.86, powerMult: 0.95, desc: '四气交错，勉强可入仙途，但筑基门槛偏高。' },
    { id: 'three_true', name: '三系真灵根', rarity: '良才', color: 'green', weight: 16, cultMult: 1.05, powerMult: 1.00, desc: '中规中矩的修行底子，宗门中坚力量。' },
    { id: 'two_wood_water', name: '水木双灵根', rarity: '良才', color: 'green', weight: 10, cultMult: 1.25, powerMult: 1.04, desc: '生生不息，修炼平稳且适合炼丹与持久战。' },
    { id: 'two_fire_gold', name: '金火双灵根', rarity: '良才', color: 'green', weight: 9, cultMult: 1.26, powerMult: 1.12, desc: '锋锐炽烈，斗法凶猛，常出好战之士。' },
    { id: 'two_earth_wood', name: '土木双灵根', rarity: '良才', color: 'green', weight: 8, cultMult: 1.22, powerMult: 1.06, desc: '厚重沉稳，护宗守阵或经营灵田皆是一把好手。' },
    { id: 'single_gold', name: '金系天灵根', rarity: '天骄', color: 'blue', weight: 4, cultMult: 1.65, powerMult: 1.22, desc: '极品单灵根，杀伐凌厉，最适合修习剑道与护法。' },
    { id: 'single_wood', name: '木系天灵根', rarity: '天骄', color: 'blue', weight: 4, cultMult: 1.65, powerMult: 1.10, desc: '乙木精纯，生机绵长，炼丹与突破顺遂无比。' },
    { id: 'single_water', name: '水系天灵根', rarity: '天骄', color: 'blue', weight: 4, cultMult: 1.65, powerMult: 1.14, desc: '上善若水，灵力绵密无瑕，很少遭遇心魔反噬。' },
    { id: 'single_fire', name: '火系天灵根', rarity: '天骄', color: 'blue', weight: 4, cultMult: 1.68, powerMult: 1.20, desc: '离火纯阳，进境极快且炼丹成色出众。' },
    { id: 'thunder_mut', name: '九霄雷灵根', rarity: '异变', color: 'purple', weight: 2.2, cultMult: 1.95, powerMult: 1.38, desc: '天地肃杀雷霆变异灵根，同阶斗法堪称一骑绝尘。' },
    { id: 'ice_mut', name: '玄冰异灵根', rarity: '异变', color: 'cyan', weight: 2.2, cultMult: 1.90, powerMult: 1.32, desc: '极寒凝练，神识清冷，不易被私欲或毒计轻易左右。' },
    { id: 'sword_mut', name: '太初剑灵根', rarity: '异变', color: 'purple', weight: 1.8, cultMult: 2.00, powerMult: 1.44, desc: '万中无一的纯粹剑胎灵根，大比与外战中的绝对杀器。' },
    { id: 'chaos_root', name: '混沌鸿蒙灵根', rarity: '绝世', color: 'amber', weight: 0.7, cultMult: 2.55, powerMult: 1.55, desc: '万法归宗、五行兼济的传说灵根，必定引起四方宗门觊觎！' }
  ];

  // 20 Constitutions (rich gameplay hooks + flavor)
  const CONSTITUTIONS = [
    { id: 'mortal', name: '凡胎俗骨', rarity: '普通', color: 'gray', weight: 28, cultBonus: 0, powerBonus: 0, mineBonus: 0, loyaltyMod: 0, exposure: 0, desc: '寻常肉身，胜在心性踏实、不招灾祸。' },
    { id: 'sword_bone', name: '天生剑骨', rarity: '绝世', color: 'purple', weight: 3.5, cultBonus: 0.25, powerBonus: 0.35, mineBonus: 0, loyaltyMod: -2, exposure: 4, desc: '剑气自肋骨而生，斗法战力暴增35%，越阶挑战如家常便饭。' },
    { id: 'ancient_holy', name: '荒古圣体', rarity: '传说', color: 'amber', weight: 1.4, cultBonus: 0.45, powerBonus: 0.55, mineBonus: 0, loyaltyMod: 0, exposure: 12, desc: '气血如龙、震古烁今！极易招来外部强宗觊觎（宗门曝光度+12）。' },
    { id: 'nether_demon', name: '九幽魔体', rarity: '稀有', color: 'red', weight: 3.0, cultBonus: 0.32, powerBonus: 0.30, mineBonus: 0, loyaltyMod: -8, exposure: 5, desc: '修魔道功法事半功倍，斗法凶戾，但极易心生叛念或与正道同门冲突。' },
    { id: 'thunder_war', name: '雷劫战体', rarity: '稀有', color: 'purple', weight: 3.2, cultBonus: 0.20, powerBonus: 0.32, mineBonus: 0, loyaltyMod: 0, exposure: 3, desc: '越战越勇，每次大比或外战后都有额外概率顿悟。' },
    { id: 'vajra_body', name: '金刚不坏体', rarity: '稀有', color: 'blue', weight: 4.5, cultBonus: 0.10, powerBonus: 0.24, mineBonus: 0.15, loyaltyMod: 6, exposure: 1, desc: '铜皮铁骨、硬扛暗杀与毒药，守山门与外战生存率极高。' },
    { id: 'pure_yin', name: '纯阴玄体', rarity: '稀有', color: 'cyan', weight: 3.5, cultBonus: 0.35, powerBonus: 0.15, mineBonus: 0, loyaltyMod: 0, exposure: 6, desc: '吐纳如风，与同门结为道侣可使双方修炼速度额外飙升。' },
    { id: 'pure_yang', name: '纯阳道体', rarity: '稀有', color: 'amber', weight: 3.5, cultBonus: 0.34, powerBonus: 0.22, mineBonus: 0, loyaltyMod: 4, exposure: 4, desc: '阳刚炽烈，免疫部分阴毒暗算，且对魔道敌人有额外震慑。' },
    { id: 'innate_dao', name: '先天道胎', rarity: '传说', color: 'amber', weight: 1.5, cultBonus: 0.55, powerBonus: 0.30, mineBonus: 0, loyaltyMod: 5, exposure: 10, desc: '近道之身，几乎没有修炼瓶颈，破境成功率大幅提升。' },
    { id: 'azure_lotus', name: '青莲木灵体', rarity: '良才', color: 'green', weight: 5.5, cultBonus: 0.22, powerBonus: 0.08, mineBonus: 0.25, loyaltyMod: 8, exposure: 1, desc: '草木亲和，在灵田与丹房劳作效率出众，性格也偏向温和。' },
    { id: 'star_body', name: '星辰灵体', rarity: '稀有', color: 'blue', weight: 3.8, cultBonus: 0.30, powerBonus: 0.20, mineBonus: 0, loyaltyMod: 2, exposure: 3, desc: '夜引星辉入体，历练秘境时常能感应隐藏上古遗迹。' },
    { id: 'poison_calamity', name: '厄难毒体', rarity: '稀有', color: 'purple', weight: 3.2, cultBonus: 0.28, powerBonus: 0.26, mineBonus: 0, loyaltyMod: -5, exposure: 5, desc: '万毒不侵却孤寒难近；若与同门交恶，下毒刺杀几乎必中！' },
    { id: 'ghost_shadow', name: '幽冥鬼体', rarity: '稀有', color: 'purple', weight: 3.5, cultBonus: 0.22, powerBonus: 0.20, mineBonus: 0, loyaltyMod: -6, exposure: 2, desc: '隐匿行迹一绝，潜行侦查与暗中截杀极难被执法长老察觉。' },
    { id: 'jade_pill', name: '玲珑药体', rarity: '良才', color: 'green', weight: 5.0, cultBonus: 0.18, powerBonus: 0.05, mineBonus: 0.10, loyaltyMod: 6, exposure: 2, desc: '通晓百草药性，担任炼丹长老或留守宗门时能显著增加灵石与丹药收益。' },
    { id: 'underdog_fate', name: '废柴逆袭体', rarity: '奇遇', color: 'amber', weight: 4.5, cultBonus: -0.15, powerBonus: 0.05, mineBonus: 0.10, loyaltyMod: 5, exposure: 0, desc: '前期看似平庸迟钝，但每次受挫或大比时都有概率觉醒奇遇、战力暴涨！' },
    { id: 'koi_luck', name: '锦鲤气运体', rarity: '奇遇', color: 'green', weight: 4.2, cultBonus: 0.15, powerBonus: 0.08, mineBonus: 0.20, loyaltyMod: 5, exposure: 3, desc: '出门必捡宝，外出历练和挖矿时极易带回稀有灵药、法宝或高额灵石。' },
    { id: 'lone_star', name: '天煞孤星', rarity: '奇遇', color: 'red', weight: 3.6, cultBonus: 0.28, powerBonus: 0.34, mineBonus: 0, loyaltyMod: -4, exposure: 2, desc: '绝情绝性，独修战力极高，但几乎不交道侣且所在派系易起波折。' },
    { id: 'ore_affinity', name: '寒铁矿脉亲和', rarity: '良才', color: 'cyan', weight: 6.5, cultBonus: 0.05, powerBonus: 0.05, mineBonus: 0.85, loyaltyMod: 4, exposure: 0, desc: '天生的寻矿奇才！派去挖矿时产出暴增85%，还能顺手挖出灵晶碎块。' },
    { id: 'charming_bone', name: '媚骨天生', rarity: '稀有', color: 'purple', weight: 3.8, cultBonus: 0.18, powerBonus: 0.10, mineBonus: 0, loyaltyMod: -3, exposure: 4, desc: '极易吸引同门倾心与抱团，既能帮你稳住弟子，也可能因红颜祸水引发争风吃醋。' },
    { id: 'evergreen_life', name: '长生青木体', rarity: '良才', color: 'green', weight: 4.2, cultBonus: 0.15, powerBonus: 0.08, mineBonus: 0.15, loyaltyMod: 8, exposure: 1, desc: '寿元天生比同阶多出一倍，熬也能熬成宗门活化石。' }
  ];

  // 18 Personality Traits (each disciple gets 2 non-conflicting traits)
  const PERSONALITIES = [
    { id: 'loyal_heart', name: '忠肝义胆', color: 'green', conflicts: ['treacherous', 'opportunist', 'ambitious'], loyaltyBias: 18, ambition: -25, cultMod: 0.05, desc: '对宗门死心塌地，绝不背叛，甚至愿替掌门挡下致命刺杀。' },
    { id: 'righteous', name: '重情重义', color: 'green', conflicts: ['treacherous', 'opportunist'], loyaltyBias: 12, ambition: -10, cultMod: 0.02, desc: '极重同门情谊，若好友遭不公对待会立刻为你鸣不平。' },
    { id: 'hate_evil', name: '嫉恶如仇', color: 'blue', conflicts: ['treacherous', 'greedy'], loyaltyBias: 6, ambition: 0, cultMod: 0.04, desc: '看不惯暗算与黑幕，担任执法长老时查内鬼效率极高，但最恨掌门偏私。' },
    { id: 'law_abiding', name: '循规蹈矩', color: 'blue', conflicts: ['ambitious', 'battle_maniac'], loyaltyBias: 10, ambition: -15, cultMod: 0, desc: '恪守门规，绝少惹是生非，是极稳健的内门骨干。' },
    { id: 'ambitious', name: '野心勃勃', color: 'red', conflicts: ['loyal_heart', 'law_abiding', 'slacker'], loyaltyBias: -14, ambition: 35, cultMod: 0.16, desc: '不甘久居人下！一旦实力逼近掌门或手握重权，极易策划夺权政变。' },
    { id: 'treacherous', name: '笑里藏刀', color: 'red', conflicts: ['loyal_heart', 'righteous', 'hate_evil'], loyaltyBias: -16, ambition: 28, cultMod: 0.06, desc: '表面恭敬，背地里极爱下毒暗算同门或向敌宗泄密；切忌任命为执法长老！' },
    { id: 'vengeful', name: '睚眦必报', color: 'amber', conflicts: ['slacker', 'smooth_talker'], loyaltyBias: -6, ambition: 12, cultMod: 0.08, desc: '谁降他职、克扣他资源，他就记一辈子，叛逃后必定杀回来复仇。' },
    { id: 'opportunist', name: '见利忘义', color: 'amber', conflicts: ['loyal_heart', 'righteous'], loyaltyBias: -12, ambition: 15, cultMod: 0, desc: '哪边灵石多就往哪边倒；宗门落难或大敌压境时最先带头退群。' },
    { id: 'arrogant', name: '恃才傲物', color: 'purple', conflicts: ['cautious', 'slacker'], loyaltyBias: -5, ambition: 18, cultMod: 0.10, desc: '自认天下第一，赏赐不到位便摆脸色，但在大比中爆发力极强。' },
    { id: 'diligent', name: '天道酬勤', color: 'cyan', conflicts: ['slacker'], loyaltyBias: 6, ambition: 4, cultMod: 0.22, desc: '每日苦修不辍的卷王，修炼速度+22%，哪怕灵根一般也能稳步追赶。' },
    { id: 'slacker', name: '躺平咸鱼', color: 'gray', conflicts: ['diligent', 'ambitious', 'arrogant', 'battle_maniac'], loyaltyBias: 8, ambition: -30, cultMod: -0.18, desc: '修炼全靠随缘，但心态极佳、从不造反也不内卷，干杂役倒很安心。' },
    { id: 'greedy', name: '贪财好利', color: 'amber', conflicts: ['hate_evil'], loyaltyBias: -8, ambition: 8, cultMod: 0.02, desc: '见钱眼开，对掌门私留比例极其敏感，历练时偶尔会偷偷私藏一半宝物。' },
    { id: 'pill_nerd', name: '痴迷炼丹', color: 'green', conflicts: ['battle_maniac'], loyaltyBias: 5, ambition: -8, cultMod: 0.06, desc: '沉迷丹炉药香，在炼丹与后勤岗位表现极佳，常能搓出意外好丹。' },
    { id: 'battle_maniac', name: '好战狂徒', color: 'red', conflicts: ['slacker', 'law_abiding', 'pill_nerd'], loyaltyBias: 0, ambition: 14, cultMod: 0.12, desc: '热衷大比和外战，打赢就士气爆棚，久不打架反而手痒生事。' },
    { id: 'cautious', name: '谨小慎微', color: 'cyan', conflicts: ['arrogant', 'battle_maniac'], loyaltyBias: 4, ambition: -10, cultMod: 0.02, desc: '三思而后行，外出历练极少翻车，宗门暴露风声时懂得收敛锋芒。' },
    { id: 'smooth_talker', name: '八面玲珑', color: 'blue', conflicts: ['vengeful'], loyaltyBias: 4, ambition: 10, cultMod: 0.02, desc: '交际花体质，能迅速和全宗结交人脉，既可稳固宗门也能快速拉拢派系。' },
    { id: 'protective', name: '护短狂魔', color: 'purple', conflicts: [], loyaltyBias: 6, ambition: 5, cultMod: 0.05, desc: '极度护着自己小圈子的人，谁欺负他道侣或挚友，他敢直接拼命。' },
    { id: 'curious', name: '好奇宝宝', color: 'cyan', conflicts: [], loyaltyBias: 2, ambition: 0, cultMod: 0.04, desc: '秘境里看见发光石头都要摸一摸，奇遇触发率高，偶尔也带回怪麻烦。' }
  ];

  // 5 Sect Ranks
  const RANKS = {
    servant: { id: 'servant', name: '杂役', order: 1, shareWeight: 0.35, max: 99, powerBonus: 0.90, badge: 'gray' },
    outer:   { id: 'outer',   name: '外门', order: 2, shareWeight: 0.8,  max: 99, powerBonus: 1.00, badge: 'cyan' },
    inner:   { id: 'inner',   name: '内门', order: 3, shareWeight: 1.4,  max: 99, powerBonus: 1.12, badge: 'blue' },
    true:    { id: 'true',    name: '真传', order: 4, shareWeight: 2.3,  max: 3,  powerBonus: 1.28, badge: 'purple' },
    elder:   { id: 'elder',   name: '长老', order: 5, shareWeight: 3.0,  max: 3,  powerBonus: 1.40, badge: 'amber' }
  };

  const ELDER_ROLES = {
    law:      { id: 'law',      name: '执法长老', desc: '忠诚越高越能提前截获暗杀与内鬼；切忌任用笑里藏刀者！' },
    alchemy:  { id: 'alchemy',  name: '炼丹长老', desc: '大幅提升全宗闭关破境成功率，并每旬额外炼制灵石收益。' },
    preach:   { id: 'preach',   name: '传功长老', desc: '全宗弟子修炼速度显著提升，加快筑基与金丹人才孵化。' }
  };

  // External Sects
  const EXTERNAL_SECTS = [
    { id: 'tianjian', name: '天剑阁', style: '正道霸主', basePower: 4200, attitude: 10, greed: 0.55, desc: '名门正派魁首，剑修如云；表面讲规矩，见到绝世剑骨或仙器也照样“代为保管”。' },
    { id: 'xuesha',   name: '血煞宗', style: '嗜血魔宗', basePower: 3400, attitude: -35, greed: 0.85, desc: '最喜欢收容正道叛逃弟子，最常趁火打劫、索要供奉甚至直接灭门。' },
    { id: 'wanbao',   name: '万宝楼', style: '商业巨鳄', basePower: 2900, attitude: 25, greed: 0.35, desc: '有钱能使鬼推磨的修仙商会，花灵石可请他们调停战事或购买情报。' },
    { id: 'baicao',   name: '百草谷', style: '丹道圣地', basePower: 1850, attitude: 20, greed: 0.25, desc: '与世无争的医丹大宗，对高曝光灵矿兴趣一般，偏爱交换珍惜灵药。' },
    { id: 'xuanbing', name: '玄冰宫', style: '清冷强宗', basePower: 2600, attitude: 0,  greed: 0.45, desc: '常年隐于极北冰原，门下皆为清冷女修，看中好苗子会发函索徒。' },
    { id: 'heifeng',  name: '黑风寨', style: '嚣张弱邻', basePower: 380,  attitude: -25, greed: 0.70, desc: '盘踞邻山的修仙土匪，前期总来敲诈，后期最适合被你打成附属矿工。' },
    { id: 'qingzhu',  name: '青竹门', style: '温和邻宗', basePower: 520,  attitude: 30, greed: 0.20, desc: '同在青州讨生活的小宗门，可交好守望相助，亦可趁势兼并收编。' }
  ];

  // Reincarnation Shop Perks
  const SHOP_ROOTS = [
    { id: 'five_mixed', name: '五系杂灵根（原身）', cost: 0, cultMult: 0.85, powerMult: 0.95, desc: '开局默认杂灵根，全靠掌门私吞资源硬堆。' },
    { id: 'two_spirit', name: '金火双灵根', cost: 35, cultMult: 1.35, powerMult: 1.15, desc: '修炼提速35%，个人斗法威力显著增强。' },
    { id: 'thunder_mut', name: '九霄雷灵根', cost: 80, cultMult: 1.95, powerMult: 1.38, desc: '天雷护体、进境极快，轻易力压同阶野心长老。' },
    { id: 'chaos_root', name: '先天混沌天灵根', cost: 160, cultMult: 2.60, powerMult: 1.60, desc: '修仙界巅峰根骨，轻松独步天下、冲击飞升！' }
  ];

  const SHOP_CONSTITUTIONS = [
    { id: 'mortal', name: '凡胎俗骨（原身）', cost: 0, desc: '无额外加成，依靠手腕平衡宗门。' },
    { id: 'emperor_aura', name: '帝王霸体', cost: 50, desc: '自带宗主威压：全宗弟子野心增长减半，每旬忠诚自然微涨。' },
    { id: 'poison_immune', name: '万毒不侵体', cost: 65, desc: '彻底免疫弟子下毒与刺杀暗算，安心养狼也不怕被背刺！' },
    { id: 'son_of_luck', name: '气运之子体', cost: 85, desc: '山门招新刷出天灵根与绝世体质的概率翻倍，奇遇频繁降临。' },
    { id: 'sword_heart', name: '剑心通明体', cost: 75, desc: '掌门个人战力+45%，单挑政变与外敌时如砍瓜切菜。' },
    { id: 'chaos_saint', name: '鸿蒙道祖体', cost: 180, desc: '集合威压、防毒、气运与战力+50%于一身的转生终极体质。' }
  ];

  const SHOP_TERRITORIES = [
    { id: 'broken_temple', name: '荒山破庙', cost: 0, mineYield: 14, cultBonus: 0, defenseBonus: 0, exposureBase: 4, desc: '四面漏风的破道观，好在人迹罕至，前期极少惹强敌注意。' },
    { id: 'spirit_valley', name: '青翠灵谷（小型灵矿）', cost: 45, mineYield: 36, cultBonus: 0.25, defenseBonus: 0.15, exposureBase: 10, desc: '灵气+25%，后山自带小型下品灵矿，杂役挖矿收益翻倍。' },
    { id: 'sword_cliff', name: '太古剑崖（剑气灵脉）', cost: 95, mineYield: 52, cultBonus: 0.35, defenseBonus: 0.65, exposureBase: 18, desc: '护山大阵防御+65%，全宗剑修与大比悟道速度极快，极难被强攻破门。' },
    { id: 'purple_vein', name: '紫府玄脉福地（极品灵矿）', cost: 165, mineYield: 98, cultBonus: 0.55, defenseBonus: 0.45, exposureBase: 36, desc: '坐拥极品上品灵矿！灵石暴涨且挖矿易出异宝，但开局极高曝光度会引来各大宗门轮番敲门！' }
  ];

  const SHOP_HEIRLOOMS = [
    { id: 'none', name: '两手空空', cost: 0, desc: '轻装上阵，白手起家。' },
    { id: 'loyal_guard', name: '前世忠心剑侍', cost: 55, desc: '开局自带一名100%忠诚、筑基初期且具【天生剑骨】的护道剑侍。' },
    { id: 'thunder_talismans', name: '九霄神雷符 × 2', cost: 40, desc: '开局携带2张一次性底牌，危急关头可秒伤来犯强敌或镇压政变。' },
    { id: 'wealth_pouch', name: '万宝灵石袋', cost: 30, desc: '开局额外携带 400 灵石，前期想怎么挥霍就怎么挥霍。' },
    { id: 'array_scroll', name: '上古聚灵阵图', cost: 70, desc: '全宗修炼速度永久+20%，且护山大阵耐久上限+30%。' }
  ];

  // Treasures pool
  const TREASURES = [
    { id: 'jade_slip', name: '太虚残卷', power: 90, exposure: 6, value: 120, desc: '记录上古剑意的残破玉简，参悟或赏赐可暴涨修为。' },
    { id: 'soul_pill', name: '九转聚婴丹', power: 140, exposure: 8, value: 180, desc: '助长破境的神丹，服用可大幅推进当前瓶颈进度。' },
    { id: 'spirit_mirror', name: '玄天照妖镜', power: 220, exposure: 12, value: 260, desc: '镇宗级法器，既能护宗克敌，也会散发宝光引来外界觊觎。' },
    { id: 'dragon_cauldron', name: '紫阳焚天鼎', power: 340, exposure: 16, value: 380, desc: '炼丹与砸人皆宜的古宝，拥有它后魔宗与大派都会眼红。' },
    { id: 'immortal_sword', name: '诛邪古剑', power: 520, exposure: 22, value: 550, desc: '传说曾斩过化神大能的仙剑碎片，实乃怀璧其罪的祸水至宝！' }
  ];

  // Illustration assets (relative paths; fallback renders automatically if missing)
  const ASSETS = {
    portraits: [
      'assets/portraits/p01.jpg',
      'assets/portraits/p02.jpg',
      'assets/portraits/p03.jpg',
      'assets/portraits/p04.jpg',
      'assets/portraits/p05.jpg',
      'assets/portraits/p06.jpg',
      'assets/portraits/p07.jpg',
      'assets/portraits/p08.jpg',
      'assets/portraits/p09.jpg',
      'assets/portraits/p10.jpg',
      'assets/portraits/p11.jpg',
      'assets/portraits/p12.jpg'
    ],
    master: 'assets/portraits/master.jpg',
    npc: 'assets/portraits/npc_steward.jpg',
    scenes: {
      recruit: 'assets/scenes/scene_recruit.jpg',
      tournament: 'assets/scenes/scene_tournament.jpg',
      war: 'assets/scenes/scene_war.jpg',
      tribulation: 'assets/scenes/scene_tribulation.jpg',
      reincarnation: 'assets/scenes/scene_reincarnation.jpg',
      alchemy: 'assets/scenes/scene_alchemy.jpg',
      coup: 'assets/scenes/scene_coup.jpg',
      encounter: 'assets/scenes/scene_encounter.jpg',
      newyear: 'assets/scenes/scene_newyear.jpg'
    },
    territories: {
      broken_temple: 'assets/territories/terr_broken_temple.jpg',
      spirit_valley: 'assets/territories/terr_spirit_valley.jpg',
      sword_cliff: 'assets/territories/terr_sword_cliff.jpg',
      purple_vein: 'assets/territories/terr_purple_vein.jpg'
    },
    sects: {
      tianjian: 'assets/sects/sect_tianjian.jpg',
      xuesha: 'assets/sects/sect_xuesha.jpg',
      wanbao: 'assets/sects/sect_wanbao.jpg',
      baicao: 'assets/sects/sect_baicao.jpg',
      xuanbing: 'assets/sects/sect_xuanbing.jpg',
      heifeng: 'assets/sects/sect_heifeng.jpg',
      qingzhu: 'assets/sects/sect_qingzhu.jpg'
    },
    dungeons: {
      misty_forest: 'assets/dungeons/dg_misty_forest.jpg',
      beast_valley: 'assets/dungeons/dg_beast_valley.jpg',
      ancient_tomb: 'assets/dungeons/dg_ancient_tomb.jpg',
      fire_abyss: 'assets/dungeons/dg_fire_abyss.jpg',
      star_ruins: 'assets/dungeons/dg_star_ruins.jpg',
      nether_rift: 'assets/dungeons/dg_nether_rift.jpg'
    }
  };

  // Estate Buildings (maxLevel 5; upgrade cost = round(baseCost * (lvl+1)^1.6))
  const BUILDINGS = [
    {
      id: 'lingtian',
      name: '灵田药圃',
      baseCost: 60,
      maxLevel: 5,
      desc: '每级每旬产出 +10 灵石与 +2 灵草，炼丹之本。',
      icon: '<path d="M12 22v-9"/><path d="M12 13C7 13 4 9.5 4 5c4.5 0 8 3 8 8z"/><path d="M12 13c5 0 8-3.5 8-8-4.5 0-8 3-8 8z"/>'
    },
    {
      id: 'danfang',
      name: '丹房',
      baseCost: 90,
      maxLevel: 5,
      desc: '决定可炼制丹药的最高品阶（1~5级），且每级提升6%成丹率。',
      icon: '<path d="M6 10h12l-1.5 8a3 3 0 0 1-3 2.5h-3a3 3 0 0 1-3-2.5L6 10z"/><path d="M9 6h6"/><path d="M8 10c0-2 1.5-4 4-4s4 2 4 4"/>'
    },
    {
      id: 'cangjing',
      name: '藏经阁',
      baseCost: 100,
      maxLevel: 5,
      desc: '收录各派功法典籍，每级提升全宗弟子 6% 修炼效率。',
      icon: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>'
    },
    {
      id: 'yingxian',
      name: '迎仙阁',
      baseCost: 80,
      maxLevel: 5,
      desc: '2级与4级各增加1名年度招新名额；每级提升15%稀有灵根与体质概率。',
      icon: '<path d="M3 21h18"/><path d="M5 21V9l7-5 7 5v12"/><path d="M9 21v-6h6v6"/>'
    },
    {
      id: 'lianqi',
      name: '炼器坊',
      baseCost: 120,
      maxLevel: 5,
      desc: '锻造法器兵刃，每级提升宗门总战力 4%。',
      icon: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>'
    },
    {
      id: 'huzhen',
      name: '护山大阵',
      baseCost: 110,
      maxLevel: 5,
      desc: '每级提升 25% 护山大阵耐久上限，并增加掌门渡劫成功率 3%。',
      icon: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>'
    }
  ];

  // Alchemy Pills
  const PILLS = [
    { id: 'juqi', name: '聚气丹', reqDanfang: 1, herbs: 10, stones: 10, targetMode: 'any', desc: '使掌门或弟子修为增加当前境界需求的 30%。' },
    { id: 'qingxin', name: '清心丹', reqDanfang: 1, herbs: 15, stones: 20, targetMode: 'disciple', desc: '稳固心神：令指定弟子野心 -20、忠诚 +10。' },
    { id: 'zhuji', name: '筑基丹', reqDanfang: 2, herbs: 25, stones: 40, targetMode: 'any', desc: '筑基及以下弟子直接破境；掌门服用则补满修为且渡劫成功率 +15%。' },
    { id: 'xisui', name: '洗髓丹', reqDanfang: 3, herbs: 40, stones: 80, targetMode: 'disciple', desc: '伐毛洗髓！使非绝世灵根弟子重随并晋升至更高稀有度的灵根。' },
    { id: 'jiejin', name: '结金丹', reqDanfang: 4, herbs: 60, stones: 150, targetMode: 'any', desc: '金丹及以下弟子直接破境；掌门服用则补满修为且渡劫成功率 +15%。' },
    { id: 'due', name: '渡厄丹', reqDanfang: 5, herbs: 80, stones: 260, targetMode: 'tribulation', desc: '护道奇丹！掌门突破大境界渡天劫时服用，可提升 35% 渡劫成功率。' }
  ];

  // Expeditions / Dungeons
  const DUNGEONS = [
    { id: 'misty_forest', name: '迷雾灵林', minTier: 1, ticks: 3, danger: 0.08, reqPower: 80, stonesMin: 60, stonesMax: 120, herbsMin: 15, herbsMax: 30, treasureChance: 0.08, special: '', desc: '外围灵气充沛的迷雾林海，适合练气弟子磨砺搜集基础灵草。' },
    { id: 'beast_valley', name: '万兽谷', minTier: 1, ticks: 4, danger: 0.15, reqPower: 200, stonesMin: 120, stonesMax: 220, herbsMin: 20, herbsMax: 40, treasureChance: 0.15, special: '', desc: '妖兽横行的山谷，兽核与灵草丰厚，但战力不足恐遭兽潮围攻。' },
    { id: 'ancient_tomb', name: '上古剑冢', minTier: 2, ticks: 5, danger: 0.22, reqPower: 600, stonesMin: 200, stonesMax: 380, herbsMin: 0, herbsMax: 0, treasureChance: 0.30, special: 'exp_boost', desc: '埋葬万千古剑的秘地，生还者可感悟剑意额外获得 50% 当前境界修为。' },
    { id: 'fire_abyss', name: '地火熔渊', minTier: 2, ticks: 5, danger: 0.25, reqPower: 900, stonesMin: 250, stonesMax: 420, herbsMin: 50, herbsMax: 90, treasureChance: 0.25, special: '', desc: '地心火脉沸腾之地，盛产火属性珍稀灵草与赤炼灵晶。' },
    { id: 'star_ruins', name: '坠星遗迹', minTier: 3, ticks: 6, danger: 0.32, reqPower: 2500, stonesMin: 500, stonesMax: 900, herbsMin: 30, herbsMax: 60, treasureChance: 0.45, special: 'xisui_pill', desc: '天外陨星砸出的古宗遗址，有 35% 概率在丹匣中拾得完整【洗髓丹】。' },
    { id: 'nether_rift', name: '九幽裂隙', minTier: 4, ticks: 8, danger: 0.42, reqPower: 6000, stonesMin: 1200, stonesMax: 2000, herbsMin: 60, herbsMax: 120, treasureChance: 0.65, special: 'rescue_genius', desc: '虚空裂缝深处，极高概率带回古宝，并有 30% 概率救出隐世异变灵根高人归附！' }
  ];

  // 16 Data-driven Encounters (机缘奇遇)
  const ENCOUNTERS = [
    {
      id: 'demon_saintess',
      title: '魔宗圣女重伤垂危',
      text: '巡山弟子在后山密林发现一名身受重伤的女子，竟是血煞宗出逃的圣女！救还是擒？',
      image: ASSETS.scenes.encounter,
      choices: [
        { id: 'save', label: '耗30灵石救治并秘密收留', chance: 0.6, effect: { stones: -30, recruit: { count: 1, rank: 'inner', forcedConst: 'nether_demon', gender: 'f' } }, ok: '圣女感念救命之恩，拜入宗门内门（九幽魔体）！', fail: { stones: -80, attitude: { xuesha: -20 } }, failText: '圣女伤重失控反噬，耗费80灵石才稳住局面，消息传出令血煞宗极为不满。' },
        { id: 'handover', label: '绑送天剑阁领赏 (+120灵石)', effect: { stones: 120, attitude: { tianjian: 15, xuesha: -25 } }, ok: '天剑阁赏下120灵石嘉奖，血煞宗将你记入黑名单。' },
        { id: 'ignore', label: '多一事不如少一事，视而不见', effect: {}, ok: '山风吹过，权当无事发生。' }
      ]
    },
    {
      id: 'talking_sword',
      title: '会说话的破铁剑',
      text: '杂役打扫废墟时挖出一柄锈迹斑斑的断剑，剑身竟嗡嗡作响，自称“太古剑魂”！',
      image: ASSETS.scenes.encounter,
      choices: [
        { id: 'worship', label: '供奉于密室参悟剑意 (掌门修为+50%，曝光+3)', effect: { masterExpPct: 0.5, exposure: 3 }, ok: '断剑吐露半部剑诀，掌门修为大进！' },
        { id: 'melt', label: '废铁也是铁，回炉卖给万宝楼 (+150灵石)', effect: { stones: 150 }, ok: '剑魂惨叫着被熔成灵铁，换回150灵石。' }
      ]
    },
    {
      id: 'mortal_dynasty',
      title: '凡人王朝求护国仙师',
      text: '山下大周皇朝遭遇妖乱，皇帝派使者携重礼上山，恳请我宗派人庇佑京城三月。',
      image: ASSETS.scenes.encounter,
      choices: [
        { id: 'guard', label: '派人护国 (+200灵石，曝光+4)', effect: { stones: 200, exposure: 4 }, ok: '皇室奉上200灵石香火供奉，宗门声名远播。' },
        { id: 'decline', label: '修仙者不涉尘俗，婉拒', effect: {}, ok: '礼貌送走使者，继续埋头苟道发育。' }
      ]
    },
    {
      id: 'wanbao_auction',
      title: '万宝楼地下拍卖会邀约',
      text: '万宝楼送来烫金请帖，今晚将流拍一份上古秘宝残图，同时也高价收购各派库存古宝。',
      image: ASSETS.scenes.encounter,
      choices: [
        { id: 'bid', label: '豪掷200灵石拍下残图宝物', effect: { stones: -200, treasure: true }, ok: '顺利拍得一件镇宗异宝！' },
        { id: 'sell', label: '拍卖库存最贵重宝换取灵石', effect: { sellTreasure: true }, ok: '交割完成，宗库灵石大涨！' },
        { id: 'watch', label: '只喝灵茶不出价，凑个热闹', effect: {}, ok: '白嫖了一壶灵茶，心满意足回山。' }
      ]
    },
    {
      id: 'vein_surge',
      title: '后山灵脉突发异动',
      text: '矿洞深处灵气喷涌，露出一簇罕见的高纯度灵晶脉，但岩层隐隐有坍塌之兆。',
      image: ASSETS.scenes.encounter,
      choices: [
        { id: 'mine_hard', label: '冒险加派人手抢采 (+150灵石，70%无伤)', chance: 0.7, effect: { stones: 150 }, ok: '抢在塌方前采出大量灵晶，入账150灵石！', fail: { loseServant: true }, failText: '矿洞局部坍塌！一名杂役未能及时撤出。' },
        { id: 'seal', label: '封山养脉 (曝光-5，灵草+20)', effect: { exposure: -5, herbs: 20 }, ok: '收敛灵气波动后灵草滋生，周边宗门也放松了警惕。' }
      ]
    },
    {
      id: 'falling_star',
      title: '天降流星坠落外山',
      text: '夜半一道璀璨星芒坠落在十里外荒坡，散发着惊人的星辰灵气波动！',
      image: ASSETS.scenes.encounter,
      choices: [
        { id: 'snatch', label: '率众火速抢夺星核 (50%获重宝)', chance: 0.5, effect: { treasure: true }, ok: '在其余势力赶到前截获天外异宝！', fail: { loyaltyAll: -3, arrayHpPct: -0.3 }, failText: '与散修混战一场空手而归，弟子微伤士气略挫。' },
        { id: 'wait', label: '静观其变，不趟浑水', effect: {}, ok: '外山打得头破血流，我宗稳坐钓鱼台。' }
      ]
    },
    {
      id: 'wandering_daoist',
      title: '游方老道山门传功',
      text: '一位鹤发童颜的云游道人自称与掌门有缘，愿以大梦心法点拨一二，只是酒资颇贵。',
      image: ASSETS.scenes.encounter,
      choices: [
        { id: 'listen', label: '奉上50灵石恭敬听讲 (掌门修为+80%)', effect: { stones: -50, masterExpPct: 0.8 }, ok: '老道拂尘轻扫，掌门如醍醐灌顶、修为暴涨！' },
        { id: 'chase', label: '江湖骗子也敢行骗？驱逐下山', effect: {}, ok: '老道摇摇头哈哈大笑着化风而去。' }
      ]
    },
    {
      id: 'herb_brawl',
      title: '弟子争夺灵草当众斗殴',
      text: '两名年轻弟子在灵田边因一株百年朱果归属大打出手，引来不少人围观。',
      image: ASSETS.scenes.encounter,
      requires: { minDisciples: 2 },
      choices: [
        { id: 'punish', label: '各打五十大板，朱果充公 (忠诚-2，野心-5)', effect: { loyaltyAll: -2, ambitionAll: -5 }, ok: '严明门规后众人噤若寒蝉，不敢造次。' },
        { id: 'duel', label: '耗10灵草设擂台公平比试 (忠诚+2)', effect: { herbs: -10, loyaltyAll: 2 }, ok: '以武会友分出胜负，全宗尚武风气大盛！' }
      ]
    },
    {
      id: 'fox_spirit',
      title: '受伤白狐夜叩山门',
      text: '风雪夜一只通体雪白的灵狐化作少女叩门借宿，怀里似乎揣着一株罕见雪莲。',
      image: ASSETS.scenes.encounter,
      choices: [
        { id: 'host', label: '好生收留照料 (60%获灵草+50)', chance: 0.6, effect: { herbs: 50 }, ok: '白狐伤愈后留下50株极品灵草悄然辞别。', fail: { stones: -60 }, failText: '原是采补妖修伪装，临走顺走了库房60灵石！' },
        { id: 'slay', label: '非我族类！斩妖立威 (忠诚+3，曝光+2)', effect: { loyaltyAll: 3, exposure: 2 }, ok: '弟子们齐声称赞掌门果断除妖。' }
      ]
    },
    {
      id: 'qingzhu_sos',
      title: '青竹门飞剑传书求援',
      text: '邻居青竹门遭妖兽群围攻山门，发来紧急求救玉简，许诺战后必有厚报（其实主要是交情）。',
      image: ASSETS.scenes.encounter,
      choices: [
        { id: 'help', label: '出兵驰援 (-50灵石，青竹门好感+30)', effect: { stones: -50, attitude: { qingzhu: 30 }, arrayHpPct: -0.2 }, ok: '解了青竹门之围，双方情谊深厚，我宗阵法略有损耗。' },
        { id: 'ignore', label: '自扫门前雪，坐视不理 (好感-20)', effect: { attitude: { qingzhu: -20 } }, ok: '青竹门苦战击退兽群后对贵宗颇有微词。' }
      ]
    },
    {
      id: 'rogue_offer',
      title: '散修献宝求入宗门',
      text: '一名资质不俗的流浪散修厌倦了刀口舔血的日子，带着半张灵图跪在山门外求收留。',
      image: ASSETS.scenes.recruit,
      choices: [
        { id: 'accept', label: '纳入外门（天骄级单灵根，曝光+5）', effect: { recruit: { count: 1, rank: 'outer', forcedRootPool: ['single_gold', 'single_wood', 'single_water', 'single_fire'] }, exposure: 5 }, ok: '得一名天骄根骨好手入外门，消息亦传至坊市！' },
        { id: 'refuse', label: '来历不明，婉拒入门', effect: {}, ok: '散修叹息一声起身远去。' }
      ]
    },
    {
      id: 'heart_demon',
      title: '掌门闭关突发心魔劫',
      text: '连日操劳宗门庶务，掌门识海中忽然翻涌心魔幻象，若不及时镇压恐伤及道基！',
      image: ASSETS.scenes.tribulation,
      choices: [
        { id: 'suppress', label: '咬牙强行炼化心魔 (60%大进，40%走火)', chance: 0.6, effect: { masterExpPct: 0.7 }, ok: '道心通透！反借心魔磨砺大涨70%修为！', fail: { masterExpPct: -0.4 }, failText: '一时气血逆行，折损了四成修为进度。' },
        { id: 'calm', label: '耗40灵石购静心香安稳调息', effect: { stones: -40 }, ok: '心魔徐徐消散，有惊无险。' }
      ]
    },
    {
      id: 'cauldron_boom',
      title: '丹房紫烟冲天丹炉炸了',
      text: '轰隆一声巨响！炼丹学徒火候失控炸毁了丹炉，满院药渣乱飞。',
      image: ASSETS.scenes.alchemy,
      requires: { danfang: 1 },
      choices: [
        { id: 'rebuild', label: '自掏60灵石重建安抚大家', effect: { stones: -60 }, ok: '很快换上新丹炉，弟子们感慨掌门宽厚。' },
        { id: 'scapegoat', label: '严厉追责让炼丹管事背锅 (忠诚-3)', effect: { loyaltyAll: -3 }, ok: '虽省下灵石，众人却觉得掌门过于刻薄。' }
      ]
    },
    {
      id: 'ancient_cave',
      title: '百里外古修洞府现世',
      text: '地脉地震震开了一座无主金丹修士洞府，方圆百里小宗门纷纷闻风而动！',
      image: ASSETS.scenes.encounter,
      choices: [
        { id: 'all_in', label: '全宗精锐尽出抢占头筹 (+300灵石，曝光+8)', effect: { stones: 300, exposure: 8 }, ok: '大肆搜刮洞府满载300灵石而归，也彻底暴露了实力！' },
        { id: 'stealth', label: '秘密派两人潜入碰运气 (40%获古宝)', chance: 0.4, effect: { treasure: true }, ok: '趁乱摸走一件遗落古宝，悄无声息退回！', fail: {}, failText: '大派封锁了入口，潜入小组空手折返。' }
      ]
    },
    {
      id: 'mountain_orphans',
      title: '战乱流民孤儿乞食山门',
      text: '山下闹旱灾兼妖祸，两名根骨尚可的孤儿跪在山门雪地里求一口热饭。',
      image: ASSETS.scenes.recruit,
      choices: [
        { id: 'take', label: '悉数收留充作杂役，有口饭吃', effect: { recruit: { count: 2, rank: 'servant' } }, ok: '两名忠厚杂役加入后山开矿种田。' },
        { id: 'feed', label: '花20灵石施粥打发下山 (全宗忠诚+3)', effect: { stones: -20, loyaltyAll: 3 }, ok: '流民感恩离去，门内弟子见掌门仁慈倍感安心。' }
      ]
    },
    {
      id: 'xuesha_envoy',
      title: '血煞宗密使暗夜来访',
      text: '黑衣使者潜入大殿，许诺只要我宗配合提供正道情报，便愿结暗盟并奉上厚礼。',
      image: ASSETS.scenes.coup,
      choices: [
        { id: 'ally', label: '暗中收钱结盟 (+150灵石，血煞+40，天剑-30)', effect: { stones: 150, attitude: { xuesha: 40, tianjian: -30 } }, ok: '收下魔宗定金，正魔两道风评暗暗生变。' },
        { id: 'kill', label: '当殿斩使立威！(血煞-40，忠诚+5)', effect: { attitude: { xuesha: -40 }, loyaltyAll: 5 }, ok: '斩杀魔使震慑四方，门下正气凛然！' }
      ]
    }
  ];

  // Annual KPI Goal definitions
  const GOAL_TYPES = [
    { id: 'recruit', name: '广纳贤才', targetBase: 2, desc: '本年录用至少 2 名新弟子' },
    { id: 'expedition', name: '秘境历练', targetBase: 2, desc: '本年完成 2 次秘境探险' },
    { id: 'build', name: '基建扩建', targetBase: 2, desc: '本年升级 2 次洞府建筑' },
    { id: 'craft', name: '丹香满宗', targetBase: 2, reqDanfang: 1, desc: '本年成功炼制 2 颗丹药' },
    { id: 'masterBreak', name: '道果精进', targetBase: 1, desc: '掌门本年至少突破 1 次境界' },
    { id: 'powerReach', name: '宗门强盛', desc: '本年总战力提升至目标值' },
    { id: 'stonesHold', name: '灵石充盈', desc: '本年灵石储备达到目标值' },
    { id: 'warWin', name: '扬威立万', targetBase: 1, minYear: 2, desc: '本年打赢 1 场对外或平叛大战' }
  ];

  // Work Jargon Replacement Dictionary (ordered longest-first to avoid partial collisions)
  const WORK_DICT = [
    ['荒山破庙', '初创工位间'],
    ['青翠灵谷（小型灵矿）', '标准研发园区'],
    ['太古剑崖（剑气灵脉）', '高防核心机房'],
    ['紫府玄脉福地（极品灵矿）', '黄金CBD总部大楼'],
    ['青翠灵谷', '标准研发园'],
    ['太古剑崖', '核心高防区'],
    ['紫府玄脉福地', 'CBD总部'],
    ['九霄神雷符', '法务紧急律师函'],
    ['护山大阵', '防火墙与风控体系'],
    ['联名弹劾掌门紧急通知', '全员联名要求换帅公开信'],
    ['外联部红头通牒', '竞品/甲方强硬商务函'],
    ['执法堂密报', '内审风控匿名举报'],
    ['山门招新', 'HR校招/社招通道'],
    ['秘境探险组', '海外拓展攻坚小组'],
    ['宗门大群', '事业部全员大群'],
    ['宗门大比', '季度晋升答辩评审'],
    ['掌门闭关', '总监独立闭门述职'],
    ['掌门私留', '高管绩效留存'],
    ['开坛讲道', '全员方法论赋能培训'],
    ['赐下灵宴', '部门豪华团建聚餐'],
    ['附属宗门', '外包子公司'],
    ['宗主国', '母公司大甲方'],
    ['执法长老', '风控合规总监'],
    ['炼丹长老', '后勤供应链总监'],
    ['传功长老', '技术导师TL'],
    ['真传弟子', '核心高潜管培生'],
    ['内门弟子', '正式骨干员工'],
    ['外门弟子', '外包/初级专员'],
    ['杂役弟子', '实习生与后勤'],
    ['筑基初期', 'P6初级'], ['筑基中期', 'P6中级'], ['筑基后期', 'P6高级'], ['筑基圆满', 'P6+'],
    ['金丹初期', 'P7初级'], ['金丹中期', 'P7中级'], ['金丹后期', 'P7高级'], ['金丹圆满', 'P7+'],
    ['元婴初期', 'P8初级'], ['元婴中期', 'P8中级'], ['元婴后期', 'P8高级'], ['元婴圆满', 'P8+'],
    ['化神初期', 'P9初级'], ['化神中期', 'P9中级'], ['化神后期', 'P9高级'], ['化神圆满', 'P9+'],
    ['炼气', 'P5-'],
    ['大乘期', 'VP级'],
    ['渡劫期', '年终终极述职'],
    ['飞升仙界', '敲钟上市退休'],
    ['兵解重修', '主动离职重开'],
    ['灵田药圃', '物料仓'],
    ['炼器坊', '研发实验室'],
    ['藏经阁', '知识库'],
    ['迎仙阁', '招聘中心'],
    ['丹房', '福利中心'],
    ['洞府', '工区'],
    ['秘境', '外部项目'],
    ['丹药', '福利券'],
    ['灵草', '物料'],
    ['天劫', '晋升答辩'],
    ['奇遇', '商机'],
    ['灵石', '部门预算'],
    ['修为', 'KPI进度'],
    ['灵矿', '现金牛业务'],
    ['挖矿', '跑基础业务'],
    ['叛逃', '跳槽去竞品'],
    ['暗杀', '职场背刺甩锅'],
    ['下毒', '穿小鞋挖坑'],
    ['曝光度', '行业树大招风度'],
    ['轮回点', '履历沉淀值'],
    ['轮回', '跨周期重启'],
    ['掌门', '部门总监'],
    ['宗门', '事业部'],
    ['长老', '核心合伙人'],
    ['真传', '高潜核心'],
    ['内门', '正式员工'],
    ['外门', '初级专员'],
    ['杂役', '实习生'],
    ['弟子', '团队成员'],
    ['道侣', '职场黄金搭档']
  ];

  // Name generator pools
  const SURNAMES = ['林', '陈', '苏', '萧', '陆', '叶', '顾', '沈', '楚', '白', '秦', '韩', '江', '谢', '唐', '周', '温', '方', '齐', '柳', '宁', '程'];
  const GIVEN_1 = ['清', '玄', '青', '墨', '寒', '星', '云', '尘', '明', '景', '辞', '风', '灵', '洛', '羽', '渊', '雪', '炎', '霄', '慕', '知', '安'];
  const GIVEN_2 = ['风', '霜', '轩', '瑶', '歌', '澜', '泽', '辞', '夜', '宁', '微', '芷', '初', '恒', '川', '意', '鸣', '音', '舒', '野'];

  function randomName(usedSet) {
    for (let i = 0; i < 40; i++) {
      const s = SURNAMES[Math.floor(Math.random() * SURNAMES.length)];
      const g1 = GIVEN_1[Math.floor(Math.random() * GIVEN_1.length)];
      const useTwo = Math.random() < 0.65;
      const g2 = useTwo ? GIVEN_2[Math.floor(Math.random() * GIVEN_2.length)] : '';
      const name = s + g1 + g2;
      if (!usedSet || !usedSet.has(name)) return name;
    }
    return '无名' + Math.floor(100 + Math.random() * 899);
  }

  function pickWeighted(list, luckMult) {
    const weighted = list.map(item => {
      let w = item.weight || 1;
      if (luckMult && luckMult > 1 && w < 8) {
        w *= luckMult;
      }
      return { item, w };
    });
    const total = weighted.reduce((acc, x) => acc + x.w, 0);
    let r = Math.random() * total;
    for (const x of weighted) {
      r -= x.w;
      if (r <= 0) return x.item;
    }
    return list[0];
  }

  function translateText(text, isWorkJargon) {
    if (!isWorkJargon || !text || typeof text !== 'string') return text;
    let out = text;
    for (let i = 0; i < WORK_DICT.length; i++) {
      const [src, dst] = WORK_DICT[i];
      if (out.indexOf(src) !== -1) {
        out = out.split(src).join(dst);
      }
    }
    return out;
  }

  SectOA.DATA = {
    ASSETS,
    REALMS,
    ROOTS,
    CONSTITUTIONS,
    PERSONALITIES,
    RANKS,
    ELDER_ROLES,
    EXTERNAL_SECTS,
    SHOP_ROOTS,
    SHOP_CONSTITUTIONS,
    SHOP_TERRITORIES,
    SHOP_HEIRLOOMS,
    TREASURES,
    BUILDINGS,
    PILLS,
    DUNGEONS,
    ENCOUNTERS,
    GOAL_TYPES,
    WORK_DICT,
    randomName,
    pickWeighted,
    translateText
  };
})(typeof window !== 'undefined' ? window : globalThis);
