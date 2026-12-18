(function (global) {
  'use strict';

  const SectOA = global.SectOA = global.SectOA || {};
  const DATA = SectOA.DATA;

  // 1. Add v3 scene assets
  DATA.ASSETS.scenes.beast = 'assets/scenes/scene_beast.jpg';
  DATA.ASSETS.scenes.forge = 'assets/scenes/scene_forge.jpg';

  // 2. Expand ROOTS (+10 -> 24 total, including 神话 rarity)
  DATA.ROOTS.push(
    { id: 'wind_mut', name: '风系异灵根', rarity: '异变', color: 'cyan', weight: 2.3, cultMult: 1.85, powerMult: 1.28, desc: '身法如电、御风无影，秘境探险与躲避暗算得天独厚。' },
    { id: 'shadow_mut', name: '暗影异灵根', rarity: '异变', color: 'purple', weight: 2.0, cultMult: 1.88, powerMult: 1.30, desc: '隐遁气息的绝佳根骨，担任暗桩卧底时极难被敌宗识破。' },
    { id: 'star_true', name: '星光真灵根', rarity: '良才', color: 'blue', weight: 6.5, cultMult: 1.32, powerMult: 1.12, desc: '昼吐朝阳夜纳星辉，修行平稳而无瓶颈。' },
    { id: 'earth_heaven', name: '厚土天灵根', rarity: '天骄', color: 'blue', weight: 3.6, cultMult: 1.66, powerMult: 1.18, desc: '防御厚重如岳，护阵镇山及矿脉开采均属上乘。' },
    { id: 'yinyang_twin', name: '阴阳双生灵根', rarity: '绝世', color: 'amber', weight: 0.9, cultMult: 2.15, powerMult: 1.45, desc: '阴阳相济、生生不息，功法与法宝威力额外放大。' },
    { id: 'solar_glass', name: '大日琉璃火灵根', rarity: '绝世', color: 'amber', weight: 0.8, cultMult: 2.20, powerMult: 1.48, desc: '至阳至圣的琉璃神火，专克九幽魔修与一切阴毒诡计。' },
    { id: 'void_space', name: '太虚空间灵根', rarity: '绝世', color: 'purple', weight: 0.8, cultMult: 2.30, powerMult: 1.50, desc: '举手投足撕裂虚空，秘境折损率极低且极难被围杀。' },
    { id: 'qilin_myth', name: '先天麒麟圣灵根', rarity: '神话', color: 'gold', weight: 0.32, cultMult: 3.10, powerMult: 1.85, desc: '瑞兽气运凝结而成的神话圣根！万邪不侵，天生具备麒麟子气象。' },
    { id: 'primordial_myth', name: '鸿蒙创世道根', rarity: '神话', color: 'gold', weight: 0.25, cultMult: 3.30, powerMult: 1.95, desc: '开天辟地第一缕道气所化，修炼一日千里，必引八方震动！' },
    { id: 'eternal_myth', name: '万劫不灭仙灵根', rarity: '神话', color: 'gold', weight: 0.28, cultMult: 3.00, powerMult: 1.90, desc: '历万劫而不朽的仙级根骨，同阶斗法堪称绝对无敌。' }
  );

  // 3. Expand CONSTITUTIONS (+28 -> 48 total)
  DATA.CONSTITUTIONS.push(
    // 18 良才 / 奇遇 / 稀有
    { id: 'master_smith', name: '百炼神匠体', rarity: '良才', color: 'blue', weight: 4.5, cultBonus: 0.12, powerBonus: 0.10, mineBonus: 0.25, loyaltyMod: 6, exposure: 2, desc: '天生亲近器火，在宗门内时炼器坊出产高品阶神兵概率大增！' },
    { id: 'beast_tamer', name: '通灵御兽体', rarity: '良才', color: 'green', weight: 4.5, cultBonus: 0.15, powerBonus: 0.12, mineBonus: 0, loyaltyMod: 6, exposure: 1, desc: '能听懂异兽心声，喂养护山灵兽时灵兽成长速度额外 +50%。' },
    { id: 'scheme_master', name: '天机算尽体', rarity: '稀有', color: 'purple', weight: 3.2, cultBonus: 0.18, powerBonus: 0.12, mineBonus: 0, loyaltyMod: -4, exposure: 0, desc: '心智近妖，外派潜伏敌宗当暗桩时窃密与挑拨成功率暴涨。' },
    { id: 'greedy_wolf', name: '贪狼吞月体', rarity: '稀有', color: 'red', weight: 3.0, cultBonus: 0.30, powerBonus: 0.34, mineBonus: 0, loyaltyMod: -8, exposure: 4, desc: '越杀越强、贪欲炽盛，战力凶猛但极其考验掌门驾驭手腕。' },
    { id: 'taiyin_moon', name: '太阴月华体', rarity: '稀有', color: 'cyan', weight: 3.2, cultBonus: 0.36, powerBonus: 0.18, mineBonus: 0, loyaltyMod: 2, exposure: 5, desc: '夜晚吐纳月华，修炼平稳迅捷，且极适合修习冰系功法。' },
    { id: 'xuanhuang_earth', name: '玄黄厚土体', rarity: '良才', color: 'amber', weight: 4.8, cultBonus: 0.14, powerBonus: 0.22, mineBonus: 0.35, loyaltyMod: 8, exposure: 1, desc: '沉稳厚重、挖矿极快，且在守山门大战中堪比人形盾牌。' },
    { id: 'glass_heart', name: '琉璃净心体', rarity: '良才', color: 'cyan', weight: 4.2, cultBonus: 0.24, powerBonus: 0.08, mineBonus: 0, loyaltyMod: 14, exposure: 1, desc: '心如琉璃无垢，野心极低、从不参与宗门宫斗暗算。' },
    { id: 'crimson_flame', name: '赤炎焚天体', rarity: '稀有', color: 'red', weight: 3.4, cultBonus: 0.26, powerBonus: 0.32, mineBonus: 0, loyaltyMod: 0, exposure: 4, desc: '体蕴真火，斗法爆裂猛烈，炼丹与火系功法均有奇效。' },
    { id: 'abyss_water', name: '玄水真灵体', rarity: '良才', color: 'blue', weight: 4.4, cultBonus: 0.25, powerBonus: 0.15, mineBonus: 0.10, loyaltyMod: 6, exposure: 2, desc: '灵力源源不绝，大比持久战与秘境探索生存能力极强。' },
    { id: 'wind_thunder', name: '风雷双翼体', rarity: '稀有', color: 'purple', weight: 3.0, cultBonus: 0.28, powerBonus: 0.30, mineBonus: 0, loyaltyMod: -2, exposure: 4, desc: '风雷相生、来去如风，单挑切磋时往往先发制人。' },
    { id: 'wither_bloom', name: '枯荣轮回体', rarity: '稀有', color: 'green', weight: 2.8, cultBonus: 0.32, powerBonus: 0.20, mineBonus: 0.20, loyaltyMod: 4, exposure: 4, desc: '一念花开、一念枯寂，每次濒死或受挫后修为反增。' },
    { id: 'blood_asura', name: '血海修罗体', rarity: '稀有', color: 'red', weight: 2.8, cultBonus: 0.25, powerBonus: 0.40, mineBonus: 0, loyaltyMod: -6, exposure: 6, desc: '修魔道功法的绝佳杀胚，宗门外战中杀气冲霄。' },
    { id: 'treasure_magnet', name: '万金聚宝体', rarity: '奇遇', color: 'amber', weight: 3.8, cultBonus: 0.10, powerBonus: 0.08, mineBonus: 0.50, loyaltyMod: 4, exposure: 3, desc: '天生的招财猫！挖矿收益 +50%，在宗门每旬额外生财 12 灵石。' },
    { id: 'flawless_sword', name: '无垢剑胎', rarity: '稀有', color: 'blue', weight: 3.0, cultBonus: 0.26, powerBonus: 0.36, mineBonus: 0, loyaltyMod: 4, exposure: 5, desc: '剑心无尘，佩戴剑系功法与飞剑法宝时威力再上一层楼。' },
    { id: 'hundred_apertures', name: '百窍玲珑体', rarity: '良才', color: 'cyan', weight: 4.2, cultBonus: 0.32, powerBonus: 0.12, mineBonus: 0, loyaltyMod: 4, exposure: 2, desc: '全身窍穴通透，参悟藏经阁典籍事半功倍。' },
    { id: 'shadow_assassin', name: '影杀无踪体', rarity: '稀有', color: 'purple', weight: 2.8, cultBonus: 0.20, powerBonus: 0.28, mineBonus: 0, loyaltyMod: -5, exposure: 0, desc: '藏形匿影一绝，担任外派卧底暗桩几乎不会被察觉。' },
    { id: 'drunken_immortal', name: '酒剑仙体', rarity: '奇遇', color: 'amber', weight: 3.4, cultBonus: 0.22, powerBonus: 0.33, mineBonus: 0, loyaltyMod: 3, exposure: 3, desc: '饮灵酒即增战力，平日看似散漫，大比上常醉剑封神。' },
    { id: 'spirit_devour', name: '吞灵魔躯', rarity: '稀有', color: 'red', weight: 2.6, cultBonus: 0.38, powerBonus: 0.26, mineBonus: 0, loyaltyMod: -9, exposure: 5, desc: '可强行吞噬天地灵气乃至他人修为，进境飞快却易惹祸端。' },

    // 10 传说 / 神话级体质
    { id: 'supreme_bone', name: '至尊骨', rarity: '神话', color: 'gold', weight: 0.42, cultBonus: 0.70, powerBonus: 0.85, mineBonus: 0, loyaltyMod: 2, exposure: 16, desc: '胸怀天生至尊骨，同代无敌！但极易招来外部大宗甚至老魔觊觎！' },
    { id: 'double_pupils', name: '重瞳者', rarity: '神话', color: 'gold', weight: 0.40, cultBonus: 0.80, powerBonus: 0.78, mineBonus: 0, loyaltyMod: 0, exposure: 15, desc: '重瞳本是无敌路，一眼破万法！悟道与斗法双双臻至绝巅。' },
    { id: 'chaos_lotus', name: '混沌青莲体', rarity: '神话', color: 'gold', weight: 0.35, cultBonus: 0.90, powerBonus: 0.75, mineBonus: 0.25, loyaltyMod: 8, exposure: 18, desc: '青莲开混沌，万法不沾身！全属性顶尖的神话级麒麟子圣体。' },
    { id: 'qilin_auspice', name: '麒麟瑞兽体', rarity: '神话', color: 'gold', weight: 0.38, cultBonus: 0.85, powerBonus: 0.70, mineBonus: 0.50, loyaltyMod: 15, exposure: 14, desc: '身负天地祥瑞，宗门气运暴涨，连带矿产和同门都受益无穷！' },
    { id: 'ziwei_emperor', name: '紫微帝星体', rarity: '神话', color: 'gold', weight: 0.36, cultBonus: 0.75, powerBonus: 0.65, mineBonus: 0, loyaltyMod: 10, exposure: 14, desc: '紫微帝星降世，天生威仪自成，仙盟论剑中尽显王者风采。' },
    { id: 'samsara_embryo', name: '轮回仙胎', rarity: '神话', color: 'gold', weight: 0.35, cultBonus: 0.88, powerBonus: 0.66, mineBonus: 0, loyaltyMod: 6, exposure: 15, desc: '自带九世轮回印记，几乎没有破境瓶颈，修行势不可挡。' },
    { id: 'wushi_dao', name: '无始道体', rarity: '神话', color: 'gold', weight: 0.34, cultBonus: 0.82, powerBonus: 0.80, mineBonus: 0, loyaltyMod: 4, exposure: 16, desc: '先天天地共鸣之身，正统大道之基，战力深不可测。' },
    { id: 'dragon_phoenix', name: '太古龙凰体', rarity: '传说', color: 'amber', weight: 0.95, cultBonus: 0.60, powerBonus: 0.68, mineBonus: 0, loyaltyMod: 2, exposure: 12, desc: '龙吟凤鸣交织血脉，肉身与神魂兼修的顶级强体。' },
    { id: 'sword_immortal', name: '先天剑仙体', rarity: '传说', color: 'amber', weight: 1.00, cultBonus: 0.58, powerBonus: 0.65, mineBonus: 0, loyaltyMod: 4, exposure: 11, desc: '生而为剑、剑意通神，一旦配齐飞剑秘典便可跨阶斩敌。' },
    { id: 'xuanniao_destiny', name: '天命玄鸟体', rarity: '传说', color: 'amber', weight: 1.05, cultBonus: 0.55, powerBonus: 0.52, mineBonus: 0.20, loyaltyMod: 12, exposure: 10, desc: '天命玄鸟垂青，忠厚有福缘，常能化险为夷带动全宗。' }
  );

  // 4. 32 Innate Destiny Talents (先天命格)
  const TALENTS = [
    // 5 神话
    { id: 't_qilin_destiny', name: '天命麒麟子', rarity: '神话', color: 'gold', weight: 0.45, cultMod: 0.45, powerMod: 0.35, stoneBonus: 12, spyBonus: 0.1, survivalBonus: 0.25, exposureMod: 6, ambitionMod: -5, loyaltyMod: 10, desc: '天地钟灵毓秀集于一身！仙盟论剑与大比战力额外飙升。' },
    { id: 't_emperor_aura', name: '大帝之姿', rarity: '神话', color: 'gold', weight: 0.40, cultMod: 0.40, powerMod: 0.45, stoneBonus: 0, spyBonus: 0, survivalBonus: 0.20, exposureMod: 8, ambitionMod: 10, loyaltyMod: 0, desc: '举手投足震慑同辈，修炼与战力俱为顶峰，需以厚禄笼络。' },
    { id: 't_immortal_rebirth', name: '仙人转世', rarity: '神话', color: 'gold', weight: 0.42, cultMod: 0.55, powerMod: 0.28, stoneBonus: 8, spyBonus: 0.15, survivalBonus: 0.20, exposureMod: 4, ambitionMod: -8, loyaltyMod: 6, desc: '保留部分前世仙界见闻，破境如饮水般顺畅。' },
    { id: 't_golden_dragon', name: '气运金龙', rarity: '神话', color: 'gold', weight: 0.45, cultMod: 0.32, powerMod: 0.26, stoneBonus: 20, spyBonus: 0.1, survivalBonus: 0.30, exposureMod: 5, ambitionMod: 0, loyaltyMod: 8, desc: '金龙护体、诸邪退避，秘境寻宝与宗门生财宛如开挂。' },
    { id: 't_sword_supreme', name: '剑道独尊', rarity: '神话', color: 'gold', weight: 0.40, cultMod: 0.30, powerMod: 0.52, stoneBonus: 0, spyBonus: 0, survivalBonus: 0.15, exposureMod: 6, ambitionMod: 4, loyaltyMod: 4, desc: '一剑破万法！同阶对决几乎立于不败之地。' },

    // 绝世 / 天骄 / 良才 / 普通 (27)
    { id: 't_ring_grandpa', name: '随身老爷爷', rarity: '绝世', color: 'purple', weight: 1.5, cultMod: 0.35, powerMod: 0.22, stoneBonus: 5, spyBonus: 0, survivalBonus: 0.20, exposureMod: 2, ambitionMod: 4, loyaltyMod: 2, desc: '戒指里住着渡劫残魂指点修行，不时掏出秘境保命绝招。' },
    { id: 't_speed_read', name: '一目十行', rarity: '天骄', color: 'blue', weight: 4.5, cultMod: 0.24, powerMod: 0.05, stoneBonus: 0, spyBonus: 0.1, survivalBonus: 0, exposureMod: 0, ambitionMod: 0, loyaltyMod: 4, desc: '藏经阁功法一点就通，修炼效率远超常人。' },
    { id: 't_pill_flame', name: '丹火伴生', rarity: '天骄', color: 'blue', weight: 4.0, cultMod: 0.14, powerMod: 0.08, stoneBonus: 10, spyBonus: 0, survivalBonus: 0, exposureMod: 1, ambitionMod: -2, loyaltyMod: 5, desc: '掌心自带灵火，助益炼丹与宗门灵石营收。' },
    { id: 't_eu_luck', name: '欧皇附体', rarity: '绝世', color: 'purple', weight: 1.8, cultMod: 0.18, powerMod: 0.12, stoneBonus: 15, spyBonus: 0.1, survivalBonus: 0.25, exposureMod: 2, ambitionMod: 0, loyaltyMod: 5, desc: '出门必踩狗屎运，秘境里总能苟到最后摸回奇珍。' },
    { id: 't_born_might', name: '天生神力', rarity: '良才', color: 'green', weight: 7.5, cultMod: 0.06, powerMod: 0.18, stoneBonus: 4, spyBonus: 0, survivalBonus: 0.05, exposureMod: 0, ambitionMod: 0, loyaltyMod: 3, desc: '力能扛鼎，挖矿与近战斗法都不含糊。' },
    { id: 't_dodge_doom', name: '趋吉避凶', rarity: '天骄', color: 'blue', weight: 4.5, cultMod: 0.08, powerMod: 0.06, stoneBonus: 0, spyBonus: 0.15, survivalBonus: 0.30, exposureMod: -2, ambitionMod: -4, loyaltyMod: 4, desc: '直觉敏锐至极，秘境死伤率大降，暗算极难得手。' },
    { id: 't_sharp_tongue', name: '嘴强王者', rarity: '普通', color: 'gray', weight: 8.0, cultMod: 0, powerMod: 0.04, stoneBonus: 2, spyBonus: 0.15, survivalBonus: 0, exposureMod: 1, ambitionMod: 5, loyaltyMod: 0, desc: '大群里舌战群儒第一名，去敌宗挑拨离间也有奇效。' },
    { id: 't_midas_touch', name: '点石成金', rarity: '天骄', color: 'blue', weight: 4.0, cultMod: 0.05, powerMod: 0.04, stoneBonus: 18, spyBonus: 0, survivalBonus: 0, exposureMod: 1, ambitionMod: 2, loyaltyMod: 2, desc: '商业奇才，人在宗门坐，每旬也能生出额外灵石。' },
    { id: 't_pro_slacker', name: '带薪摸鱼王', rarity: '普通', color: 'gray', weight: 9.0, cultMod: -0.05, powerMod: 0, stoneBonus: 3, spyBonus: 0, survivalBonus: 0.10, exposureMod: -1, ambitionMod: -15, loyaltyMod: 10, desc: '绝对不内卷也不造反，只要发工资就死心塌地划水。' },
    { id: 't_rebel_bone', name: '天生反骨', rarity: '普通', color: 'gray', weight: 6.0, cultMod: 0.12, powerMod: 0.16, stoneBonus: 0, spyBonus: 0, survivalBonus: 0, exposureMod: 0, ambitionMod: 22, loyaltyMod: -10, desc: '修炼极拼但天生不服管教，建议尽早安抚或种下魂印。' },
    { id: 't_death_loyal', name: '护宗死士', rarity: '天骄', color: 'blue', weight: 4.2, cultMod: 0.10, powerMod: 0.20, stoneBonus: 0, spyBonus: 0, survivalBonus: 0.05, exposureMod: 0, ambitionMod: -20, loyaltyMod: 22, desc: '誓死捍卫山门，绝对忠于掌门，决不叛逃。' },
    { id: 't_beast_whisper', name: '兽语者', rarity: '良才', color: 'green', weight: 6.5, cultMod: 0.08, powerMod: 0.08, stoneBonus: 0, spyBonus: 0, survivalBonus: 0.15, exposureMod: 0, ambitionMod: -2, loyaltyMod: 5, desc: '万兽谷如入无人之境，还能协助后山喂养护山灵兽。' },
    { id: 't_array_prodigy', name: '阵道奇才', rarity: '天骄', color: 'blue', weight: 4.2, cultMod: 0.12, powerMod: 0.14, stoneBonus: 4, spyBonus: 0.10, survivalBonus: 0.10, exposureMod: -1, ambitionMod: 0, loyaltyMod: 4, desc: '精通阵法推演，破阵潜入或护卫山门均是一绝。' },
    { id: 't_poison_genius', name: '毒道鬼才', rarity: '良才', color: 'purple', weight: 5.0, cultMod: 0.12, powerMod: 0.16, stoneBonus: 0, spyBonus: 0.12, survivalBonus: 0.05, exposureMod: 1, ambitionMod: 8, loyaltyMod: -4, desc: '精通百毒配伍，若与同门交恶千万小心饮食。' },
    { id: 't_mortal_karma', name: '红尘仙缘', rarity: '良才', color: 'green', weight: 6.5, cultMod: 0.16, powerMod: 0.06, stoneBonus: 6, spyBonus: 0.10, survivalBonus: 0.05, exposureMod: 0, ambitionMod: -4, loyaltyMod: 6, desc: '最懂人情世故，红尘历练时往往能顺带结下善缘。' },
    { id: 't_decisive_kill', name: '杀伐果断', rarity: '天骄', color: 'blue', weight: 4.5, cultMod: 0.10, powerMod: 0.24, stoneBonus: 0, spyBonus: 0, survivalBonus: 0.08, exposureMod: 2, ambitionMod: 5, loyaltyMod: 0, desc: '出手绝不留情，擂台赛场和对外征伐中的一柄尖刀。' },
    { id: 't_watertight', name: '滴水不漏', rarity: '良才', color: 'cyan', weight: 6.0, cultMod: 0.08, powerMod: 0.08, stoneBonus: 2, spyBonus: 0.25, survivalBonus: 0.12, exposureMod: -3, ambitionMod: -2, loyaltyMod: 5, desc: '办事稳妥极难泄密，完美胜任潜伏敌宗的商业暗桩。' },
    { id: 't_lucky_star', name: '福星高照', rarity: '良才', color: 'green', weight: 6.5, cultMod: 0.10, powerMod: 0.06, stoneBonus: 8, spyBonus: 0, survivalBonus: 0.15, exposureMod: 0, ambitionMod: -3, loyaltyMod: 6, desc: '自带微弱福运，所到之处灾厄远离。' },
    { id: 't_unyielding', name: '百折不挠', rarity: '良才', color: 'green', weight: 7.0, cultMod: 0.14, powerMod: 0.14, stoneBonus: 0, spyBonus: 0, survivalBonus: 0.15, exposureMod: 0, ambitionMod: 2, loyaltyMod: 5, desc: '越挫越勇，破境失败也不气馁。' },
    { id: 't_thunder_favored', name: '雷霆眷顾', rarity: '绝世', color: 'purple', weight: 1.8, cultMod: 0.24, powerMod: 0.30, stoneBonus: 0, spyBonus: 0, survivalBonus: 0.10, exposureMod: 4, ambitionMod: 2, loyaltyMod: 2, desc: '引九霄微雷淬体，斗法威势惊人。' },
    { id: 't_vein_seeker', name: '灵脉寻踪', rarity: '良才', color: 'cyan', weight: 6.5, cultMod: 0.04, powerMod: 0.04, stoneBonus: 14, spyBonus: 0, survivalBonus: 0.05, exposureMod: 0, ambitionMod: -2, loyaltyMod: 4, desc: '天生嗅觉灵敏，总能摸出矿洞与秘境暗藏的灵晶。' },
    { id: 't_photographic', name: '过目不忘', rarity: '良才', color: 'blue', weight: 6.0, cultMod: 0.18, powerMod: 0.08, stoneBonus: 0, spyBonus: 0.12, survivalBonus: 0, exposureMod: 0, ambitionMod: 0, loyaltyMod: 3, desc: '秘籍功法看一遍就能背诵，亦擅长窃听抄录敌派典籍。' },
    { id: 't_seven_apertures', name: '玲珑七窍', rarity: '绝世', color: 'purple', weight: 1.9, cultMod: 0.28, powerMod: 0.18, stoneBonus: 6, spyBonus: 0.20, survivalBonus: 0.12, exposureMod: 2, ambitionMod: 0, loyaltyMod: 5, desc: '悟性奇高、八面通透，无论修行还是权谋皆游刃有余。' },
    { id: 't_overlord_might', name: '霸王威压', rarity: '天骄', color: 'red', weight: 3.8, cultMod: 0.14, powerMod: 0.28, stoneBonus: 0, spyBonus: 0, survivalBonus: 0.05, exposureMod: 3, ambitionMod: 10, loyaltyMod: -2, desc: '霸气侧漏，斗法先声夺人。' },
    { id: 't_generous_kid', name: '散财童子', rarity: '普通', color: 'gray', weight: 7.5, cultMod: 0.08, powerMod: 0.05, stoneBonus: -4, spyBonus: 0.05, survivalBonus: 0.08, exposureMod: 0, ambitionMod: -8, loyaltyMod: 12, desc: '花钱大手大脚却深受同门爱戴，人缘极佳。' },
    { id: 't_heaven_cloak', name: '天机遮蔽', rarity: '绝世', color: 'purple', weight: 1.8, cultMod: 0.20, powerMod: 0.16, stoneBonus: 0, spyBonus: 0.30, survivalBonus: 0.20, exposureMod: -6, ambitionMod: -2, loyaltyMod: 4, desc: '天机难测！极大降低宗门曝光度，卧底绝不露馅。' },
    { id: 't_artisan_soul', name: '神匠之魂', rarity: '天骄', color: 'blue', weight: 4.0, cultMod: 0.10, powerMod: 0.14, stoneBonus: 10, spyBonus: 0, survivalBonus: 0.05, exposureMod: 1, ambitionMod: -3, loyaltyMod: 6, desc: '热爱锻造打铁，坐镇宗门可显著拔高炼器坊出货品质。' }
  ];

  // 5. Expand PERSONALITIES (+8 -> 26 total)
  DATA.PERSONALITIES.push(
    { id: 'respect_master', name: '尊师重道', color: 'green', conflicts: ['betray_master', 'treacherous', 'ambitious'], loyaltyBias: 16, ambition: -20, cultMod: 0.06, desc: '对师长敬若神明，拜师后忠诚极稳，绝不背刺师尊。' },
    { id: 'betray_master', name: '欺师灭祖', color: 'red', conflicts: ['respect_master', 'loyal_heart'], loyaltyBias: -18, ambition: 30, cultMod: 0.12, desc: '野心狂徒，一旦实力超越师尊或掌门极易起逆心！' },
    { id: 'love_brain', name: '恋爱脑', color: 'purple', conflicts: ['lone_star', 'cautious'], loyaltyBias: 4, ambition: -10, cultMod: 0.02, desc: '极易和同门结成道侣，满脑子风花雪月无心争权。' },
    { id: 'social_butterfly', name: '社交牛逼症', color: 'cyan', conflicts: ['slacker'], loyaltyBias: 5, ambition: 4, cultMod: 0.02, desc: '见谁都能聊成挚友，去外宗联姻或当暗桩如鱼得水。' },
    { id: 'penny_pincher', name: '铁公鸡', color: 'amber', conflicts: ['generous_kid'], loyaltyBias: -4, ambition: 6, cultMod: 0.04, desc: '一毛不拔但极其会攒私房钱，痛恨掌门高抽成。' },
    { id: 'paranoid', name: '阴郁偏执', color: 'red', conflicts: ['smooth_talker', 'slacker'], loyaltyBias: -10, ambition: 14, cultMod: 0.10, desc: '总觉得全宗上下都在害自己，受一点委屈便要伺机报复。' },
    { id: 'chivalrous', name: '侠肝义胆', color: 'blue', conflicts: ['treacherous', 'opportunist', 'betray_master'], loyaltyBias: 10, ambition: -8, cultMod: 0.05, desc: '路见不平拔刀相助，极受正道名门赞赏。' },
    { id: 'politician', name: '权谋老手', color: 'purple', conflicts: ['slacker', 'love_brain'], loyaltyBias: -4, ambition: 20, cultMod: 0.05, desc: '极善在宗门山头间纵横捭阖、安插亲信。' }
  );

  // 6. Doctrines (正道 / 魔道 / 商道)
  const DOCTRINES = [
    { id: 'neutral', name: '清修无为', badge: 'gray', desc: '无偏无倚的传统修仙路线，各项数值平稳。' },
    { id: 'righteous', name: '正道玄门', badge: 'blue', desc: '广结正道善缘：每年招新稀有率+20%、天剑阁/百草谷好感提升，可发动【正气盟约】大幅降曝光与稳忠诚；但禁用魔道禁术。' },
    { id: 'demonic', name: '九幽魔宗', badge: 'red', desc: '不择手段求长生！全宗战力+12%，解锁禁术【生死魂印】【吸功炼化】【夺舍肉身】；代价是正道大宗敌视度增加。' },
    { id: 'merchant', name: '万金商盟', badge: 'amber', desc: '和气生财：全宗灵石产出+20%，解锁【放灵石高利贷】给周边宗门及【雇佣散修军团】用钱砸赢战争！' }
  ];

  // 7. Manuals (藏经阁镇派功法)
  const MANUALS = [
    { id: 'qinglian_sword', name: '《青莲剑歌》', reqCangjing: 0, cost: 0, cultBonus: 0.12, powerBonus: 0.14, ambitionDelta: 0, tag: 'sword', desc: '开山祖师传下的基础剑诀，中正平和。' },
    { id: 'taixu_sword', name: '《太虚剑典》', reqCangjing: 2, cost: 110, cultBonus: 0.22, powerBonus: 0.30, ambitionDelta: 0, tag: 'sword', desc: '凌厉剑道真传，剑骨或剑灵根修习战力再+25%！' },
    { id: 'xueshen_demon', name: '《九幽血神经》', reqCangjing: 2, cost: 120, cultBonus: 0.28, powerBonus: 0.34, ambitionDelta: 4, tag: 'demonic', desc: '魔道绝学，修习者进境极快但野心暗增；魔体极佳契合。' },
    { id: 'beiming_devour', name: '《北冥吞天功》', reqCangjing: 4, cost: 240, cultBonus: 0.42, powerBonus: 0.36, ambitionDelta: 5, tag: 'demonic', desc: '吸纳天地灵机化为己用，修炼暴涨却略易生心魔。' },
    { id: 'evergreen_wood', name: '《长生青木诀》', reqCangjing: 1, cost: 70, cultBonus: 0.24, powerBonus: 0.10, ambitionDelta: -3, tag: 'wood', desc: '静心养气，延缓躁动，适合后勤丹师与忠诚骨干。' },
    { id: 'dari_flame', name: '《大日焚天诀》', reqCangjing: 3, cost: 160, cultBonus: 0.25, powerBonus: 0.35, ambitionDelta: 1, tag: 'fire', desc: '至阳真火功法，纯阳或火灵根弟子施展威力暴增！' },
    { id: 'xuanbing_mind', name: '《玄冰凝神录》', reqCangjing: 2, cost: 105, cultBonus: 0.24, powerBonus: 0.22, ambitionDelta: -4, tag: 'ice', desc: '冰心清净，压制私欲同时提供不俗寒冰战力。' },
    { id: 'mingwang_body', name: '《不动明王功》', reqCangjing: 3, cost: 150, cultBonus: 0.18, powerBonus: 0.32, ambitionDelta: -2, tag: 'body', desc: '护体金身绝学，守山门与外战抗伤极强。' },
    { id: 'tianji_veil', name: '《天机敛息术》', reqCangjing: 1, cost: 80, cultBonus: 0.16, powerBonus: 0.14, ambitionDelta: -2, tag: 'spy', desc: '隐藏修为波动，外派卧底或保命潜行神技。' },
    { id: 'wanjin_abacus', name: '《万金算经》', reqCangjing: 2, cost: 95, cultBonus: 0.15, powerBonus: 0.12, ambitionDelta: 0, tag: 'merchant', desc: '商盟秘传生财之道，佩戴者每旬额外带来灵石收益。' },
    { id: 'ziwei_royal', name: '《紫微皇极经》', reqCangjing: 4, cost: 250, cultBonus: 0.36, powerBonus: 0.42, ambitionDelta: -1, tag: 'myth', desc: '皇道正统绝学，最适合掌门与紫微帝星麒麟子修习。' },
    { id: 'hongmeng_sutra', name: '《鸿蒙万道经》', reqCangjing: 5, cost: 340, cultBonus: 0.50, powerBonus: 0.55, ambitionDelta: -2, tag: 'myth', desc: '藏经阁镇压气运的至高仙经，全面拔升修为与神通！' }
  ];

  // 8. Artifact Bases & 16 Affixes
  const ARTIFACT_BASES = [
    { id: 'azure_sword', name: '青锋飞剑', icon: '剑' },
    { id: 'heavy_blade', name: '玄铁重剑', icon: '刃' },
    { id: 'gold_cauldron', name: '紫金丹鼎', icon: '鼎' },
    { id: 'soul_banner', name: '招魂魔幡', icon: '幡' },
    { id: 'fortune_abacus', name: '乾坤算盘', icon: '盘' },
    { id: 'dragon_mirror', name: '九龙护心镜', icon: '镜' },
    { id: 'immortal_rope', name: '缚仙索', icon: '索' },
    { id: 'chaos_seal', name: '鸿蒙镇世印', icon: '印' }
  ];

  const ARTIFACT_AFFIXES = [
    { id: 'af_sharp', name: '锋锐', powerPct: 0.16, desc: '战力 +16%' },
    { id: 'af_slay', name: '破军', powerPct: 0.24, desc: '战力 +24%' },
    { id: 'af_gather', name: '聚灵', cultPct: 0.18, desc: '修炼 +18%' },
    { id: 'af_dao', name: '悟道', cultPct: 0.26, desc: '修炼 +26%' },
    { id: 'af_mine', name: '噬金', stoneTick: 18, desc: '每旬额外生财 +18 灵石' },
    { id: 'af_wealth', name: '招财', stoneTick: 28, desc: '每旬额外生财 +28 灵石' },
    { id: 'af_thunder', name: '避雷', tribBonus: 0.08, desc: '掌门佩戴渡劫 +8%' },
    { id: 'af_shield', name: '护心', surviveBonus: 0.20, desc: '秘境与战斗保命率提高' },
    { id: 'af_blood', name: '嗜血', powerPct: 0.28, ambitionTick: 1, desc: '战力 +28%，但每旬微增野心' },
    { id: 'af_calm', name: '定神', cultPct: 0.14, ambitionTick: -1, desc: '修炼 +14%，每旬平抑野心' },
    { id: 'af_shadow', name: '隐息', powerPct: 0.10, spyBonus: 0.20, desc: '战力 +10%，卧底潜伏加成' },
    { id: 'af_herb', name: '青木', herbTick: 4, desc: '每旬额外凝聚 +4 灵草' },
    { id: 'af_swift', name: '御风', powerPct: 0.14, cultPct: 0.12, desc: '战力 +14%、修炼 +12%' },
    { id: 'af_star', name: '星陨', powerPct: 0.20, stoneTick: 12, desc: '战力 +20%、生财 +12 灵石' },
    { id: 'af_loyal', name: '镇魂', cultPct: 0.12, ambitionTick: -2, desc: '修炼 +12%、大幅压制反心' },
    { id: 'af_immortal', name: '仙韵', powerPct: 0.30, cultPct: 0.25, desc: '稀有仙品词条：战力 +30%、修炼 +25%' }
  ];

  // 9. Guardian Beasts (护山灵兽)
  const BEASTS = [
    { id: 'gold_rat', name: '寻宝噬金鼠', basePower: 90, desc: '机灵古怪的灵兽，每旬悄悄去周边宗门摸回 (20 × 阶级) 灵石！' },
    { id: 'water_turtle', name: '玄水镇山龟', basePower: 120, desc: '盘踞护山阵眼，每阶提升护山大阵耐久上限 +30%，防御固若金汤。' },
    { id: 'nine_fox', name: '九尾魅惑狐', basePower: 110, desc: '祥瑞魅灵，每阶大幅提升山门招新出现绝世/神话麒麟子的概率 (+25%)。' },
    { id: 'thunder_roc', name: '太古紫雷鹏', basePower: 180, desc: '振翅卷起万钧雷霆，大幅拔高全宗总战力并在掌门渡劫时助阵 (+5%/阶)。' },
    { id: 'wood_deer', name: '青木长生鹿', basePower: 100, desc: '步步生莲，每旬产出额外 (4 × 阶) 灵草并加速全宗弟子修炼 (+6%/阶)。' },
    { id: 'taotie', name: '太古凶兽饕餮', basePower: 260, desc: '战力最恐怖的护山凶兽！可将不听话的叛逆弟子拖去喂它，吞噬后成长飙升！' }
  ];

  // 10. 1-on-1 Disciple DM Templates (弟子私信)
  const DM_EVENTS = [
    {
      id: 'dm_transfer',
      title: '申请调离苦差事',
      filter: d => d.job === 'mining',
      text: d => `掌门在吗？弟子在后山矿洞挖得手都磨出茧了，能不能调我去闭关修炼呀？`,
      choices: [
        { id: 'approve', label: '准了，回洞府安心修炼 (忠+12)', eff: { setCultivate: true, loyalty: 12 }, res: '已批准调岗，该弟子干劲十足！' },
        { id: 'comfort', label: '先发 15 灵石补助，继续挖 (忠+4)', eff: { stones: -15, loyalty: 4 }, res: '画饼配灵石安抚成功，继续在矿洞劳作。' },
        { id: 'reject', label: '少废话，矿指标没完成不许走 (忠-10)', eff: { loyalty: -10 }, res: '严词驳回申请，该弟子颇有怨言。' }
      ]
    },
    {
      id: 'dm_gift',
      title: '私下孝敬掌门灵草',
      filter: () => true,
      text: d => `掌门师尊辛劳！弟子巡山时顺手采了几株上等灵草，悄悄塞到您桌案上了，请笑纳~`,
      choices: [
        { id: 'accept', label: '收下灵草并口头表扬 (+18灵草，忠+6)', eff: { herbs: 18, loyalty: 6 }, res: '收下孝敬并嘉奖一番，弟子乐滋滋退下了。' },
        { id: 'reward_back', label: '赏 25 灵石鼓励 (+18灵草，修为暴涨，忠+18)', eff: { herbs: 18, stones: -25, expPct: 0.35, loyalty: 18 }, res: '重赏之下弟子死心塌地！' }
      ]
    },
    {
      id: 'dm_snitch',
      title: '深夜打小报告',
      filter: (d, run) => run.disciples.some(x => x.id !== d.id && x.ambition >= 55),
      text: (d, target) => `掌门密阅！我这几天总看见「${target ? target.name : '某同门'}」鬼鬼祟祟打听库房和阵法布防，您可得留个心眼！`,
      choices: [
        { id: 'thank', label: '奖赏 20 灵石嘉奖忠诚，敲打嫌疑人', eff: { stones: -20, loyalty: 10, targetAmb: -15 }, res: '嘉奖举报人并敲打震慑了心怀异志者。' },
        { id: 'ignore', label: '同门间别猜忌，压下此事', eff: { loyalty: -4 }, res: '此事暂且按下不表。' }
      ]
    },
    {
      id: 'dm_love',
      title: '恳请掌门赐婚结缘',
      filter: (d, run) => !d.partnerId && run.disciples.some(x => x.id !== d.id && !x.partnerId),
      text: (d, target) => `弟子与「${target ? target.name : '同门'}」倾心已久，想请掌门做主为我们赐下双修契约！`,
      choices: [
        { id: 'bless', label: '赐 30 灵石作贺礼成全二人 (双方忠+15)', eff: { stones: -30, marryPartner: true, loyalty: 15 }, res: '成就一对神仙眷侣，全宗洋溢喜气！' },
        { id: 'forbid', label: '修仙岂能儿女情长！驳回 (忠-12)', eff: { loyalty: -12 }, res: '棒打鸳鸯，弟子黯然退下。' }
      ]
    },
    {
      id: 'dm_raise',
      title: '委婉讨要修行资源',
      filter: () => true,
      text: d => `掌门，最近突破到关键卡点了，急需一笔灵石买辅助丹材，不知宗门能否特批一点？`,
      choices: [
        { id: 'give', label: '特批 35 灵石支持破境 (忠+14，修为+40%)', eff: { stones: -35, loyalty: 14, expPct: 0.40 }, res: '特批预算到位，弟子修为大进！' },
        { id: 'draw_cake', label: '好好干，年底大比赢了自然有 (忠-5)', eff: { loyalty: -5 }, res: '熟练画下大饼，弟子似懂非懂地走了。' }
      ]
    },
    {
      id: 'dm_enlighten',
      title: '修行突有感悟求点拨',
      filter: () => true,
      text: d => `掌门师尊，弟子刚才演练法诀突然灵台一震，有处关窍卡住，恳请掌门指点迷津！`,
      choices: [
        { id: 'teach', label: '亲自传功点拨（双方各增修为，忠+10）', eff: { expPct: 0.45, masterExpPct: 0.12, loyalty: 10 }, res: '教学相长，师徒二人修为均有精进！' },
        { id: 'self', label: '去藏经阁自己翻书悟去', eff: { expPct: 0.15 }, res: '弟子独自回房苦读典籍去了。' }
      ]
    },
    {
      id: 'dm_bully',
      title: '哭诉遭同门排挤',
      filter: (d, run) => run.disciples.length >= 2,
      text: (d, target) => `呜呜掌门，${target ? target.name : '师兄'}仗着境界高抢我修炼灵位，还嘲笑我灵根差！`,
      choices: [
        { id: 'defend', label: '严厉训斥欺凌者，为弱者撑腰 (忠+16)', eff: { loyalty: 16, targetLoyalty: -10 }, res: '掌门秉公主持公道，弱势弟子感动落泪。' },
        { id: 'survival', label: '修仙界弱肉强食，赢回来再说 (战力微增)', eff: { loyalty: -4, expPct: 0.25 }, res: '弟子咬牙擦干眼泪发奋苦修！' }
      ]
    },
    {
      id: 'dm_treasure_rumor',
      title: '密报坊市打折情报',
      filter: () => true,
      text: d => `掌门，我山下表亲传信说万宝楼正低价甩卖一批压箱底灵药，50 灵石能换一大捆！`,
      choices: [
        { id: 'buy', label: '立刻拨款抢购 (-50灵石，+45灵草)', eff: { stones: -50, herbs: 45, loyalty: 6 }, res: '抄底买入 45 株灵草，血赚！' },
        { id: 'pass', label: '多半是临期假药，不买', eff: {}, res: '谨慎避坑，省下灵石。' }
      ]
    }
  ];

  // 11. Prepend v3 Work Jargon replacements (longest first)
  DATA.WORK_DICT.unshift(
    ['青州仙盟论剑', '全国行业峰会路演'],
    ['天命麒麟子', '天选SP超级管培生'],
    ['先天命格', '核心隐藏潜质'],
    ['正道玄门', '合规白马大厂路线'],
    ['九幽魔宗', '极端狼性内卷路线'],
    ['万金商盟', '纯资本并购变现路线'],
    ['清修无为', '稳健常规路线'],
    ['生死魂印', '永久竞业绑定协议'],
    ['吸功炼化', '绩效末位吞并'],
    ['夺舍肉身', '借壳更名上位'],
    ['关门亲传', '总监嫡系管培'],
    ['护山神兽', '自研大模型底座'],
    ['护山灵兽', '自研大模型底座'],
    ['御兽灵囿', '大模型孵化中心'],
    ['本命神兵', '核心生产力套件'],
    ['本命法宝', '核心生产力套件'],
    ['镇派功法', '企业内部SOP秘籍'],
    ['弟子私信', '下属1对1私聊'],
    ['派驻暗桩', '外派商业情报员'],
    ['宗门联姻', '战略交叉持股联营'],
    ['放高利贷', '供应链金融过桥贷'],
    ['麒麟子', 'SP级超级人才'],
    ['派系山头', '内部业务山头'],
    ['暗桩', '商业情报员'],
    ['联姻', '战略联营'],
    ['神兽', '核心大模型']
  );

  DATA.TALENTS = TALENTS;
  DATA.DOCTRINES = DOCTRINES;
  DATA.MANUALS = MANUALS;
  DATA.ARTIFACT_BASES = ARTIFACT_BASES;
  DATA.ARTIFACT_AFFIXES = ARTIFACT_AFFIXES;
  DATA.BEASTS = BEASTS;
  DATA.DM_EVENTS = DM_EVENTS;
})(typeof window !== 'undefined' ? window : globalThis);
