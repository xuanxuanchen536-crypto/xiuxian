(function (global) {
  'use strict';

  const SectOA = global.SectOA = global.SectOA || {};
  const DATA = SectOA.DATA;
  if (!DATA) return;

  // 1. Clean legacy removed legend portraits & register v15 bespoke artwork
  DATA.ASSETS.legends = {};
  DATA.ASSETS.scenes = DATA.ASSETS.scenes || {};
  DATA.ASSETS.scenes.ascension = 'assets/scenes/scene_tribulation.jpg';

  DATA.ASSETS.buildings = {
    lingtian: 'assets/buildings/bld_lingtian.jpg',
    danfang:  'assets/scenes/scene_alchemy.jpg',
    cangjing: 'assets/territories/terr_spirit_valley.jpg',
    yingxian: 'assets/buildings/bld_yingxian.jpg',
    lianqi:   'assets/buildings/bld_lianqi.jpg',
    huzhen:   'assets/buildings/bld_huzhen.jpg'
  };

  DATA.ASSETS.beasts = {
    gold_rat:     'assets/beasts/beast_gold_rat.jpg',
    water_turtle: 'assets/beasts/beast_water_turtle.jpg',
    nine_fox:     'assets/beasts/beast_nine_fox.jpg',
    thunder_roc:  'assets/beasts/beast_thunder_roc.jpg',
    wood_deer:    'assets/beasts/beast_wood_deer.jpg',
    taotie:       'assets/scenes/scene_beast.jpg'
  };

  DATA.ASSETS.mines = {
    mine_jade:   'assets/mines/mine_jade.jpg',
    mine_iron:   'assets/mines/mine_iron.jpg',
    mine_fire:   'assets/mines/mine_fire.jpg',
    mine_purple: 'assets/mines/mine_purple.jpg'
  };

  // 2. 太古护山大阵 (4 Switchable Arrays, Levels 1~5)
  DATA.SECT_ARRAYS = [
    {
      id: 'juling',
      name: '聚灵锁天阵',
      shortName: '聚灵阵',
      color: '#10b981',
      badgeCls: 'badge-green',
      stoneMult: [0, 0.15, 0.22, 0.30, 0.37, 0.45],
      cultBonus: [0, 0.12, 0.18, 0.24, 0.30, 0.36],
      desc: '引四海地脉灵气聚于山门，大幅提升灵石产出 (+15%~45%) 与全宗修炼速度 (+12%~36%)。'
    },
    {
      id: 'zhuxian',
      name: '诛仙剑阵',
      shortName: '诛仙阵',
      color: '#38bdf8',
      badgeCls: 'badge-blue',
      openNukePct: [0, 0.08, 0.11, 0.14, 0.18, 0.22],
      powerMult: [0, 0.06, 0.09, 0.12, 0.15, 0.18],
      desc: '四象剑气悬天！宗门总战力 +6%~18%，且2D决战开场先手齐射剑雨轰杀敌阵 8%~22% 气血！'
    },
    {
      id: 'jiugong',
      name: '九宫八卦阵',
      shortName: '八卦阵',
      color: '#f59e0b',
      badgeCls: 'badge-amber',
      shieldPct: [0, 0.16, 0.21, 0.26, 0.31, 0.36],
      reflectPct: [0, 0.12, 0.16, 0.20, 0.24, 0.28],
      arrayHpBonus: [0, 0.20, 0.30, 0.40, 0.50, 0.60],
      desc: '金光八卦镇守八方：护山耐久 +20%~60%，战前全军凝起 16%~36% 灵盾并反震敌军 12%~28% 伤害！'
    },
    {
      id: 'xuesha',
      name: '十方血煞阵',
      shortName: '血煞阵',
      color: '#f43f5e',
      badgeCls: 'badge-red',
      dmgMult: [0, 0.10, 0.14, 0.18, 0.22, 0.26],
      lifestealPct: [0, 0.12, 0.15, 0.18, 0.21, 0.24],
      desc: '煞气冲霄、以战养战：2D 战阵我方伤害 +10%~26%，且每次出手吸血回复所造成伤害的 12%~24%！'
    }
  ];

  DATA.ARRAY_UPGRADE_COSTS = {
    stones:   [450, 1100, 2400, 5200, 9800],
    starIron: [2,   4,    7,    11,   16]
  };

  // 3. 本命法宝觉醒器灵 (Awakenable at Refine Level >= +5)
  DATA.ARTIFACT_SPIRITS = [
    {
      id: 'sword_spirit',
      name: '太初剑灵',
      color: '#38bdf8',
      powerPct: 0.18,
      cultPct: 0.06,
      tribBonus: 0,
      extraDmgPct: 0.18,
      desc: '剑意通玄！法宝战力加成额外 +18%，2D决战佩戴者出手追加 18% 剑芒连斩。'
    },
    {
      id: 'thunder_spirit',
      name: '紫霄雷灵',
      color: '#a855f7',
      powerPct: 0.12,
      cultPct: 0.05,
      tribBonus: 0.10,
      breakArmorPct: 0.15,
      desc: '引九霄紫雷淬炼器魂！渡劫成功率 +10%，战斗攻击无视护盾并额外造成 15% 雷殛伤害。'
    },
    {
      id: 'lotus_spirit',
      name: '青莲丹灵',
      color: '#10b981',
      powerPct: 0.06,
      cultPct: 0.20,
      tribBonus: 0.04,
      healPct: 0.08,
      desc: '莲香温养经脉：修炼效率额外 +20%，战斗每回合回血 8% 气血护体。'
    },
    {
      id: 'shield_spirit',
      name: '玄武盾灵',
      color: '#f59e0b',
      powerPct: 0.14,
      cultPct: 0.04,
      tribBonus: 0.06,
      startShieldPct: 0.25,
      desc: '厚重玄甲护主！开战即自带 25% 最大气血玄武灵盾，抗压能力拉满。'
    }
  ];

  // 4. 十年青州世界变局 (World Events every 10 years, starting Year 6)
  DATA.WORLD_EVENTS = [
    {
      id: 'demon_tide',
      name: '域外魔潮裂隙',
      nodeName: '幽冥魔潮眼',
      x: 230,
      y: 460,
      desc: '北境虚空裂开九幽通道，域外天魔源源涌出！青州各派正在急调人马竞逐清剿功勋或趁乱掠宝。',
      coopLabel: '联合诸宗共御魔潮',
      ambushLabel: '趁火打劫截杀夺宝',
      coopRewardText: '威望+160 · 轮回点+22 · 高阶古籍+精铁 · 盟友大赞',
      ambushRewardText: '暴掠 +900 灵石 + 妖丹灵核×3（曝光度+15 · 各宗大怒）'
    },
    {
      id: 'sword_palace',
      name: '上古剑帝遗宫',
      nodeName: '太初剑帝宫',
      x: 725,
      y: 65,
      desc: '万里云海破开一座上古剑帝行宫，万剑共鸣引动青州诸强争先破阵抢夺帝君剑经！',
      coopLabel: '正大光明破阵夺经',
      ambushLabel: '暗袭争先者独吞重宝',
      coopRewardText: '威望+150 · 轮回点+20 · 天/仙阶剑典或神兵 · 全宗+6%修为',
      ambushRewardText: '独吞 +850 灵石 + 星辰精铁×5（曝光度+14 · 众宗敌视）'
    },
    {
      id: 'pill_vault',
      name: '太古药王秘藏',
      nodeName: '万药仙府',
      x: 560,
      y: 475,
      desc: '地底万药鼎鸣震四野，尘封千载的元婴/化神神丹丹库现世，各方炼丹宗门纷纷起兵争抢！',
      coopLabel: '堂堂入府分取神丹',
      ambushLabel: '放毒抢库横扫丹藏',
      coopRewardText: '威望+140 · 轮回点+20 · 元婴丹/化神丹/渡厄丹大礼包',
      ambushRewardText: '横扫 +780 灵石 +180 灵草 + 丹药（曝光度+15 · 众宗敌视）'
    }
  ];

  // 5. 宗门四大分峰堂口
  DATA.PEAK_FACTIONS = [
    { id: 'sword_peak',   name: '剑道主峰', icon: '⚔', paths: ['sword'],            desc: '由剑修弟子聚合而成的锐利剑脉，主司外战征伐。' },
    { id: 'alchemy_peak', name: '丹鼎灵峰', icon: '⚗', paths: ['alchemy'],          desc: '丹修执掌的后勤药脉，主司炼丹、灵田与灵石生财。' },
    { id: 'array_peak',   name: '玄阵秘峰', icon: '☯', paths: ['array', 'spell'],   desc: '法修与阵修聚首之峰，护阵、破禁与灵机推演中枢。' },
    { id: 'war_peak',     name: '体魔战峰', icon: '🛡', paths: ['body', 'demon'],   desc: '体修与魔修血战之峰，战力强横但须谨防坐大生变。' }
  ];
})(typeof window !== 'undefined' ? window : globalThis);
