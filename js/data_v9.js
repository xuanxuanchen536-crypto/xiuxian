(function (global) {
  'use strict';

  const SectOA = global.SectOA = global.SectOA || {};
  const DATA = SectOA.DATA;
  if (!DATA) return;

  // 1. Expand SHOP_ROOTS (4 -> 9)
  DATA.SHOP_ROOTS.push(
    { id: 'sword_mut_shop',   name: '太初剑灵根',       cost: 60,  cultMult: 1.85, powerMult: 1.42, desc: '纯粹剑胎灵根，修炼与御剑战力兼优，剑修宗主首选。' },
    { id: 'solar_glass_shop', name: '大日琉璃火灵根',   cost: 95,  cultMult: 2.15, powerMult: 1.48, desc: '至阳至圣璃火道体，炼丹暴击且专克九幽魔道。' },
    { id: 'void_space_shop',  name: '太虚空间灵根',     cost: 110, cultMult: 2.28, powerMult: 1.52, desc: '一步挪移百里，古战场亲探与大比身法如入无人之境。' },
    { id: 'qilin_myth_shop',  name: '先天麒麟圣灵根',   cost: 145, cultMult: 2.80, powerMult: 1.72, desc: '天地瑞兽气运所钟，破境瓶颈极薄，四方天骄望风归附。' },
    { id: 'primordial_shop',  name: '鸿蒙创世道根',     cost: 260, cultMult: 3.30, powerMult: 1.95, desc: '太初第一缕混沌道气所化！修炼一日千里，战力威压青州！' }
  );

  // 2. Expand SHOP_CONSTITUTIONS (6 -> 12)
  DATA.SHOP_CONSTITUTIONS.push(
    { id: 'pill_sage',         name: '丹道药圣体',   cost: 55,  desc: '开局自带 2 级丹房！全宗成丹率额外 +20%，每旬自产灵草 +8。' },
    { id: 'smith_lord',        name: '百炼器尊体',   cost: 65,  desc: '开局携带 5 块星辰精铁！炼器炸炉率大幅下降，道器/绝世概率倍增。' },
    { id: 'wealth_destiny',    name: '天命聚宝体',   cost: 80,  desc: '开局额外带 250 灵石，且全宗每旬灵石总收益额外 +40%！' },
    { id: 'demon_sovereign',   name: '九幽魔尊体',   cost: 90,  desc: '掌门战力 +35%，且自带帝王级魔威，门人野心减半。' },
    { id: 'ancient_holy_shop', name: '荒古无敌圣体', cost: 125, desc: '肉身成圣！掌门战力 +55%，大境界渡劫基础成功率额外 +20%。' },
    { id: 'wushi_emperor',     name: '无始大帝体',   cost: 240, desc: '【神话终极神体】兼备帝王威压、万毒不侵、气运之子，且掌门战力 +70%、渡劫 +25%！' }
  );

  // 3. Expand SHOP_TERRITORIES (4 -> 8) + safe existing image mappings
  DATA.SHOP_TERRITORIES.push(
    { id: 'herb_valley',   name: '百草灵药谷',     cost: 60,  mineYield: 32,  cultBonus: 0.28, defenseBonus: 0.20, exposureBase: 10, desc: '开局自带 1 级灵田与 1 级丹房，灵草产出翻倍且弟子忠诚稳健。' },
    { id: 'demon_abyss',   name: '九幽魔渊祭坛',   cost: 110, mineYield: 62,  cultBonus: 0.45, defenseBonus: 0.55, exposureBase: 26, desc: '魔气森森的险峻洞天！自带 2 级护阵，魔修弟子修炼速度再暴涨。' },
    { id: 'penglai_isle',  name: '蓬莱浮空仙岛',   cost: 150, mineYield: 78,  cultBonus: 0.52, defenseBonus: 0.85, exposureBase: 22, desc: '悬于东海云雾之巅，护阵防御 +85%，行军防御稳如泰山！' },
    { id: 'kunlun_origin', name: '太古昆仑祖脉',   cost: 280, mineYield: 145, cultBonus: 0.80, defenseBonus: 0.90, exposureBase: 40, desc: '【神话洞天】开局自带 2 级灵田/丹房/藏经/炼器/护阵，日进斗金！' }
  );
  Object.assign(DATA.ASSETS.territories, {
    herb_valley:   DATA.ASSETS.territories.spirit_valley,
    demon_abyss:   DATA.ASSETS.dungeons.nether_rift,
    penglai_isle:  DATA.ASSETS.territories.sword_cliff,
    kunlun_origin: DATA.ASSETS.territories.purple_vein
  });

  // 4. Expand SHOP_HEIRLOOMS (5 -> 11)
  DATA.SHOP_HEIRLOOMS.push(
    { id: 'break_pill_box', name: '破境丹药宝匣', cost: 45,  desc: '开局携带筑基丹×3、结金丹×2，再也不怕境界卡壳！' },
    { id: 'iron_vault',     name: '星辰神铁宝库', cost: 50,  desc: '开局携带星辰精铁×12、妖丹灵核×6，炼器冲仙器快人一步！' },
    { id: 'beast_egg',      name: '太古神兽灵卵', cost: 75,  desc: '开局直接孵化一头 2 阶护山灵兽镇守山门！' },
    { id: 'manual_chest',   name: '藏经古卷箱',   cost: 85,  desc: '开局藏经阁即随机收录 2 部珍稀地阶或天阶功法！' },
    { id: 'legend_jade',    name: '传奇引路玉佩', cost: 120, desc: '开局额外出世 2 位传奇主角且对其初始好感 +35！' },
    { id: 'immortal_blade', name: '前世仙器残兵', cost: 180, desc: '掌门开局即手持 3 词条【仙器雏形】本命神兵横扫同辈！' }
  );

  // 5. Permanent Reincarnation Dao Tree (8 multi-level perks persisting forever)
  const SHOP_DAO_TREE = [
    { id: 'start_realm',    name: '转生境界起点', maxLvl: 4, costs: [40, 80, 140, 220], desc: '每级提高新世开局宗主境界（炼气五层 → 九层 → 筑基初 → 筑基圆满）。' },
    { id: 'dao_comprehend', name: '悟道灵慧根',   maxLvl: 5, baseCost: 30, desc: '每级全宗弟子与掌门参悟功法熟练度效率 +25%。' },
    { id: 'dao_alchemy',    name: '丹道宗师意',   maxLvl: 5, baseCost: 35, desc: '每级炼丹成丹率 +6%，掌门与弟子大境界破境基础成功率 +3%。' },
    { id: 'dao_forge',      name: '神匠锻造诀',   maxLvl: 5, baseCost: 35, desc: '每级炼器炸炉率 -3%，道器/绝世/仙器出率 +2%。' },
    { id: 'dao_march',      name: '缩地成寸步',   maxLvl: 3, baseCost: 45, desc: '每级青州舆图行军路程减少 1 旬（最低 1 旬闪电突袭！）。' },
    { id: 'dao_build',      name: '洞天营建术',   maxLvl: 5, baseCost: 30, desc: '每级升级洞府建筑所需灵石永久减免 10%。' },
    { id: 'dao_luck',       name: '麒麟天骄运',   maxLvl: 5, baseCost: 40, desc: '每级山门招新刷出稀有灵根与特殊体质概率 +25%。' },
    { id: 'dao_wealth',     name: '聚宝祖脉气',   maxLvl: 5, baseCost: 30, desc: '每级开局多带 150 灵石，且全宗每旬灵石总收入 +12%。' }
  ];

  // 6. Current-Life Instant Blessings (redeem once per run)
  const SHOP_INSTANT_BLESSINGS = [
    { id: 'bl_rain',   name: '天降甘霖补给', cost: 25, desc: '当世立即获赐 +600 灵石与 +80 灵草，解燃眉之急。' },
    { id: 'bl_xisui',  name: '先天洗髓丹匣', cost: 30, desc: '当世立即获得【洗髓丹】×1 +【培元丹】×2，打造麒麟弟子。' },
    { id: 'bl_trib',   name: '天劫护道礼包', cost: 35, desc: '当世立即获得【渡厄丹】×2 +【九霄神雷符】×2，渡劫稳如泰山。' },
    { id: 'bl_legend', name: '引动天机召贤', cost: 40, desc: '立即唤醒 1 位尚未出世的传奇主角降临风云榜，且初见好感 +30！' }
  ];

  DATA.SHOP_DAO_TREE = SHOP_DAO_TREE;
  DATA.SHOP_INSTANT_BLESSINGS = SHOP_INSTANT_BLESSINGS;

  // 7. Register Nano Banana 3 painted map, arena backdrops, and 2D RGBA sprites
  DATA.ASSETS.maps = Object.assign(DATA.ASSETS.maps || {}, {
    qingzhou: 'assets/maps/qingzhou_map.jpg'
  });
  DATA.ASSETS.arenas = Object.assign(DATA.ASSETS.arenas || {}, {
    war: 'assets/arenas/arena_war.jpg',
    tourney: 'assets/arenas/arena_tourney.jpg',
    summit: 'assets/arenas/arena_summit.jpg'
  });
  DATA.ASSETS.sprites = Object.assign(DATA.ASSETS.sprites || {}, {
    sp_master: 'assets/sprites/sp_master.png',
    sp_elder: 'assets/sprites/sp_elder.png',
    sp_sword: 'assets/sprites/sp_sword.png',
    sp_body: 'assets/sprites/sp_body.png',
    sp_demon: 'assets/sprites/sp_demon.png',
    sp_spell: 'assets/sprites/sp_spell.png',
    sp_alchemy: 'assets/sprites/sp_alchemy.png',
    sp_array: 'assets/sprites/sp_array.png',
    sp_beast: 'assets/sprites/sp_beast.png',
    sp_enemy_sword: 'assets/sprites/sp_enemy_sword.png',
    sp_enemy_demon: 'assets/sprites/sp_enemy_demon.png',
    sp_enemy_boss: 'assets/sprites/sp_enemy_boss.png'
  });
})(typeof window !== 'undefined' ? window : globalThis);
