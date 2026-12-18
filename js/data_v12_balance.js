(function (global) {
  'use strict';

  const SectOA = global.SectOA = global.SectOA || {};
  const DATA = SectOA.DATA;
  if (!DATA) return;

  // 1. Remove ALL novel celebrity characters & legendary visit/config scaffolding
  const CELEBRITY_IDS = new Set(['npc_taibai', 'npc_haotian']);
  if (Array.isArray(DATA.WORLD_NPCS)) {
    for (let i = DATA.WORLD_NPCS.length - 1; i >= 0; i--) {
      const n = DATA.WORLD_NPCS[i];
      if (!n || n.isLegend || CELEBRITY_IDS.has(n.id)) {
        DATA.WORLD_NPCS.splice(i, 1);
      }
    }
    // Add balanced original prodigies for sects that lacked named juniors (黑风寨 & 百草谷/散修)
    const addIfMissing = (npc) => {
      if (!DATA.WORLD_NPCS.some(x => x.id === npc.id)) DATA.WORLD_NPCS.push(npc);
    };
    addIfMissing({
      id: 'npc_heifeng_prodigy',
      name: '雷豹',
      sectId: 'heifeng',
      sectName: '黑风寨',
      role: 'prodigy',
      roleTitle: '狂战悍将',
      age: 26,
      realmIdx: 7,
      rootId: 'two_fire_gold',
      constId: 'vajra_body',
      talentId: 't_born_might',
      portrait: 2,
      poachable: true,
      desc: '黑风寨新近崛起的狂暴体修，肉身横练、悍不畏死。'
    });
    addIfMissing({
      id: 'npc_baicao_prodigy',
      name: '叶青瓷',
      sectId: 'baicao',
      sectName: '百草谷',
      role: 'prodigy',
      roleTitle: '灵植天骄',
      age: 21,
      realmIdx: 9,
      rootId: 'two_wood_water',
      constId: 'azure_lotus',
      talentId: 't_pill_flame',
      portrait: 7,
      poachable: true,
      desc: '百草谷新代炼丹翘楚，深谙千草药性，极受谷主器重。'
    });
  }

  if (Array.isArray(DATA.LEGEND_VISITS)) DATA.LEGEND_VISITS.length = 0;
  DATA.LEGEND_CONFIG = {};
  DATA.LEGENDS_REMOVED = true;

  // 2. Repurpose legacy legend shop perks & achievement cleanly
  if (Array.isArray(DATA.SHOP_HEIRLOOMS)) {
    const lj = DATA.SHOP_HEIRLOOMS.find(x => x.id === 'legend_jade');
    if (lj) {
      lj.name = '招贤纳士令';
      lj.cost = 95;
      lj.desc = '开局自带 1 名高忠诚良才内门弟子，并额外获赠培元丹 × 1。';
    }
  }

  if (Array.isArray(DATA.SHOP_INSTANT_BLESSINGS)) {
    const bl = DATA.SHOP_INSTANT_BLESSINGS.find(x => x.id === 'bl_legend');
    if (bl) {
      bl.name = '青云聚贤帖';
      bl.cost = 35;
      bl.desc = '当世立即广发英雄帖，在山门招新频道触发一次 3 名高潜候选特招会！';
    }
  }

  if (Array.isArray(DATA.ACHIEVEMENTS)) {
    const ach = DATA.ACHIEVEMENTS.find(x => x.id === 'ach_legend_ally');
    if (ach) {
      ach.name = '广纳群雄';
      ach.desc = '成功招揽或结交客卿至少 1 位青州风云榜宗门/散修天骄。';
    }
  }

  // 3. v12 Pacing Balance: Building Cost Curve, Rank Upkeep, Mine & Dungeon Stone Dampening
  DATA.V12_BUILDING_MULTS = [1.5, 4.2, 10.5, 24.0, 52.0];
  DATA.V12_RANK_UPKEEP = { servant: 0, outer: 1, inner: 3, true: 7, elder: 14 };

  if (DATA.WORLD_MAP && Array.isArray(DATA.WORLD_MAP.mines)) {
    for (const mn of DATA.WORLD_MAP.mines) {
      mn.stones = Math.max(12, Math.round(mn.stones * 0.60));
    }
  }
  if (Array.isArray(DATA.DUNGEONS)) {
    for (const dg of DATA.DUNGEONS) {
      dg.stonesMin = Math.max(25, Math.round(dg.stonesMin * 0.60));
      dg.stonesMax = Math.max(45, Math.round(dg.stonesMax * 0.60));
    }
  }

  // 4. Thinking Rival Sect AI Strategies & Preferred Paths
  DATA.SECT_STRATEGIES = {
    develop:   { id: 'develop',   name: '闭关潜修', badge: 'badge-blue',   desc: '专注培育门下天骄破境、积蓄底蕴' },
    expand:    { id: 'expand',    name: '扩张吞并', badge: 'badge-red',    desc: '四处征伐弱邻、强抢灵脉以壮声威' },
    mine:      { id: 'mine',      name: '争夺灵矿', badge: 'badge-amber',  desc: '遣精锐弟子争夺青州公共灵矿财源' },
    contain:   { id: 'contain',   name: '合纵抗霸', badge: 'badge-purple', desc: '联合受威胁诸宗缔结盟约、共抗强敌' },
    diplomacy: { id: 'diplomacy', name: '广结善缘', badge: 'badge-green',  desc: '主动示好强邻或遣使缔结攻守盟约' },
    recover:   { id: 'recover',   name: '休养生息', badge: 'badge-gray',   desc: '战损未愈，暂避锋芒以稳固山门' }
  };

  DATA.SECT_CULT_PATHS = {
    tianjian: { cultPath: 'sword',   roleTitle: '剑子',   prodigyConstPool: ['sword_bone', 'vajra_body', 'pure_yang', 'star_body'] },
    xuesha:   { cultPath: 'demon',   roleTitle: '血魔子', prodigyConstPool: ['nether_demon', 'ghost_shadow', 'poison_calamity', 'lone_star'] },
    wanbao:   { cultPath: 'array',   roleTitle: '少执事', prodigyConstPool: ['koi_luck', 'ore_affinity', 'star_body', 'jade_pill'] },
    baicao:   { cultPath: 'alchemy', roleTitle: '丹传',   prodigyConstPool: ['azure_lotus', 'jade_pill', 'evergreen_life', 'pure_yin'] },
    xuanbing: { cultPath: 'spell',   roleTitle: '冰女',   prodigyConstPool: ['pure_yin', 'star_body', 'charming_bone', 'evergreen_life'] },
    heifeng:  { cultPath: 'body',    roleTitle: '悍将',   prodigyConstPool: ['vajra_body', 'thunder_war', 'lone_star', 'ore_affinity'] },
    qingzhu:  { cultPath: 'sword',   roleTitle: '真传',   prodigyConstPool: ['azure_lotus', 'sword_bone', 'evergreen_life', 'underdog_fate'] }
  };
})(typeof window !== 'undefined' ? window : globalThis);
