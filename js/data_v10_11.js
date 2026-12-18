(function (global) {
  'use strict';

  const SectOA = global.SectOA = global.SectOA || {};
  const DATA = SectOA.DATA;
  if (!DATA) return;

  // 1. v10 Signature 2D Battle Ultimates (unleashed by high-proficiency cultivators / ult commands)
  DATA.SIGNATURE_ULTS = {
    wanjian:  { id: 'wanjian',  name: '万剑归宗',   path: 'sword',   color: '#38bdf8', accent: '#fde047', desc: '化出金色剑阵法相，千百柄青霜剑影悬空坠落破阵！' },
    qinglian: { id: 'qinglian', name: '青莲异火',   path: 'alchemy', color: '#10b981', accent: '#fbbf24', desc: '脚踏碧翠莲台，焚天妖火席卷敌阵，兼具回春护道之效。' },
    huanggu:  { id: 'huanggu',  name: '荒古金身',   path: 'body',    color: '#f59e0b', accent: '#fef08a', desc: '万丈金身法相撑破苍穹，重拳震碎敌军阵脚。' },
    leiyu:    { id: 'leiyu',    name: '九天雷狱',   path: 'spell',   color: '#a855f7', accent: '#e0f2fe', desc: '引动紫霄神雷连续轰击敌阵，电蛇狂舞、慑人心魄。' },
    tuntian:  { id: 'tuntian',  name: '吞天黑洞',   path: 'demon',   color: '#e11d48', accent: '#18181b', desc: '幽冥黑洞漩涡吞噬灵气与神识，邪威滔天。' },
    xingdou:  { id: 'xingdou',  name: '周天星斗阵', path: 'array',   color: '#14b8a6', accent: '#fde68a', desc: '八卦星图旋转降临，群星光柱封锁战局并强化护宗大阵。' }
  };

  // 2. v10 Dynamic Sect Hall Panorama Landmarks
  DATA.ESTATE_LANDMARKS = [
    { id: 'lingtian', name: '灵脉药田', x: 16, y: 66, tierNames: ['荒草坡', '初开灵田', '翠谷梯田', '灵雾药园', '聚灵仙圃', '先天灵植界'] },
    { id: 'danfang',  name: '太上丹房', x: 31, y: 42, tierNames: ['残破丹灶', '石砌药庐', '百草丹阁', '玄火鼎堂', '九转丹宫', '太上炼丹圣殿'] },
    { id: 'cangjing', name: '万卷藏经', x: 49, y: 31, tierNames: ['漏雨竹棚', '木架书楼', '青瓦藏经阁', '重檐道藏殿', '金玉仙书楼', '混沌道经总坛'] },
    { id: 'yingxian', name: '青云迎仙', x: 66, y: 54, tierNames: ['断碑荒径', '迎客亭台', '白玉山门牌坊', '凌云仙阶', '飞瀑迎仙殿', '九霄万仙朝拜台'] },
    { id: 'lianqi',   name: '百炼器坊', x: 82, y: 64, tierNames: ['露天铁砧', '地火锻坊', '玄铁器堂', '星辰铸剑台', '天火神兵阁', '造化仙器祖炉'] },
    { id: 'huzhen',   name: '护山大阵', x: 50, y: 16, tierNames: ['无阵设防', '聚石迷阵', '两仪剑阵', '八卦天罡阵', '太虚周天幕', '不朽混元仙阵'] },
    { id: 'beast',    name: '护山灵兽', x: 85, y: 30, tierNames: ['尚无灵兽', '一阶灵兽', '二阶灵兽', '三阶瑞兽', '四阶圣兽', '五阶太古神兽'] }
  ];

  // 3. v11 Multi-Chapter Xianxia Grand Story Chains (4 chains × 3 chapters)
  DATA.STORY_CHAINS = [
    {
      id: 'ancient_sword_tomb',
      title: '《古剑冢异变》',
      subtitle: '青州南境剑鸣三日不绝，上古剑宗遗蜕重现人间',
      art: DATA.ASSETS.dungeons.ancient_tomb,
      minYear: 2,
      chapters: [
        {
          title: '第一折 · 剑气冲霄',
          desc: '南境古剑冢深夜突发万丈青光，方圆百里佩剑弟子手中飞剑同时脱鞘朝南鸣拜！探子回报剑冢外围已被残存剑意封锁，正有几家旁门准备强闯。',
          choices: [
            { label: '掌门亲率剑队封锁外围', hint: '耗 120 灵石，稳占先机并获剑道声望', costStones: 120, reward: { prestige: 45, stones: 80, starIron: 2 }, log: '我宗抢先立下警戒阵旗，阻退旁门散修，拾得古剑残铁 2 块并声望 +45。' },
            { label: '按兵不动，暗中拾取逸散剑铁', hint: '零风险稳健获星辰精铁 +1、灵石 +90', reward: { stones: 90, starIron: 1 }, log: '趁乱在外围搜集逸散剑坯与灵石，全宗秋毫无犯。' }
          ]
        },
        {
          title: '第二折 · 剑灵试炼',
          desc: '冢门大开！一缕沉睡万年的青莲剑灵浮现石阶之上，冷眼审视来人：「欲入内殿传承剑道者，需受我三道斩神剑意，敢接否？」',
          choices: [
            { label: '以武证道，硬接三道剑意！', hint: '获剑冢古卷与大量修为（战力＜180 将负轻伤）', reward: { masterExp: 260, randomManualTier: 3, prestige: 60 }, riskLowPower: 180, log: '掌门引剑诀迎战剑灵三击，剑意反哺全身并得藏经古卷 1 部！' },
            { label: '奉上灵石与丹药敬奉古礼', hint: '耗 160 灵石换取剑灵好感，稳妥得丹药', costStones: 160, reward: { pillId: 'peiyuan', pillCnt: 2, prestige: 35 }, log: '剑灵见你守礼谦逊，挥袖赐下两枚上古培元丹！' }
          ]
        },
        {
          title: '终折 · 执掌太初古剑',
          desc: '剑冢最深处，一柄半截青铜古剑插于祭坛中央，四周剑煞与剑道法则交织轰鸣。此时取剑，可承上古剑宗一脉遗泽！',
          choices: [
            { label: '拔出古剑重铸宗门底蕴！', hint: '全宗弟子战力精进、获星辰精铁×3与天材灵石', reward: { stones: 420, starIron: 3, allPowerBoost: 0.08, prestige: 120 }, log: '太初剑鸣震动青州！古剑归宗后全宗剑意盎然，收获灵石 420 与精铁 3 块！' },
            { label: '散去剑煞化灵雨润泽山门', hint: '全宗忠诚 +12，全宗寿元上限 +3 年，灵草 +95 并修复护阵', reward: { herbs: 95, allLoyalty: 12, arrayRepair: 60, lifespanBonus: 3, prestige: 90 }, log: '剑煞化为绵绵灵雨遍洒青云山，护阵修复、灵草丰茂、全宗寿元绵长，众弟子无不感念！' }
          ]
        }
      ]
    },
    {
      id: 'nether_demon_tide',
      title: '《九幽魔潮起》',
      subtitle: '西域裂隙魔雾翻涌，正魔两道暗流汹涌',
      art: DATA.ASSETS.dungeons.nether_rift,
      minYear: 3,
      chapters: [
        {
          title: '第一折 · 魔渊裂隙初现',
          desc: '西境九幽裂隙突然扩大三丈，滚滚魔气令沿途妖兽发狂！执法长老急报，已有外门弟子因受魔音蛊惑而心神不宁。',
          choices: [
            { label: '颁布净心敕令并派队巡防', hint: '耗 100 灵石稳住全宗忠诚 +6、曝光 -5', costStones: 100, reward: { allLoyalty: 6, exposure: -5, prestige: 40 }, log: '掌门迅速稳住军心并立巡山防线，暗中压下了魔潮动乱。' },
            { label: '趁魔物暴走猎取妖丹灵核', hint: '获妖丹灵核×2、灵石 +110，曝光 +4', reward: { spiritCore: 2, stones: 110, exposure: 4 }, log: '遣精锐猎魔小队击溃前锋妖潮，缴获妖丹灵核 2 枚！' }
          ]
        },
        {
          title: '第二折 · 正魔合纵抉择',
          desc: '魔潮蔓延至各宗边界，天剑阁与血煞宗竟同时派使者登门：天剑阁邀你共组除魔义师，血煞宗却暗送魔功秘卷邀你坐山观虎斗。',
          choices: [
            { label: '响应正道盟约，出资襄助除魔', hint: '耗 180 灵石，正道大宗好感上升，得破境丹', costStones: 180, reward: { pillId: 'zhuji', pillCnt: 1, sectAttitude: 14, prestige: 80 }, log: '我宗义薄云天，青州诸正宗纷纷赞叹，回赠筑基丹 1 枚！' },
            { label: '收下暗礼两不相帮，坐收渔利', hint: '白得 260 灵石与秘卷，曝光度微增', reward: { stones: 260, randomManualTier: 2, exposure: 6 }, log: '掌门笑纳重礼却只口头敷衍两家，闷声发了一笔大财！' }
          ]
        },
        {
          title: '终折 · 决战魔渊之主',
          desc: '裂隙深处一尊化神魔将残躯试图降临！若让其现世，青州生灵涂炭；若倾力镇压，此战必名震九州！',
          choices: [
            { label: '祭出镇宗神雷全力诛魔！', hint: '消耗大但获巨额灵石 550、妖丹灵核×3 与威望 +150', reward: { stones: 550, spiritCore: 3, prestige: 150, exposure: -8 }, log: '神雷劈散魔影，残躯化为晶核宝藏！青州万民共颂我宗护法之功！' },
            { label: '构筑封印大阵将其炼化为灵脉', hint: '护山阵永久增固（上限+15%）并得灵草 +120、结金丹', reward: { herbs: 120, arrayRepair: 100, arrayPermanentBonus: 0.15, pillId: 'jiejin', pillCnt: 1, prestige: 110 }, log: '九幽魔气经八卦阵逆转反哺，护山大阵根基永久增固，化作浓郁灵源滋养山门！' }
          ]
        }
      ]
    },
    {
      id: 'pill_emperor_ruin',
      title: '《上古丹帝遗府》',
      subtitle: '东方百草谷丹香飘千里，七彩丹劫照亮苍穹',
      art: DATA.ASSETS.scenes.alchemy,
      minYear: 3,
      chapters: [
        {
          title: '第一折 · 丹香引雷',
          desc: '青州东方百草深谷突然升起七彩祥云，古籍记载的【太素丹帝药府】重现尘寰，谷口外散落着千年灵芝与残留丹火。',
          choices: [
            { label: '急采千年灵芝运回丹房', hint: '立即收获灵草 +85、灵石 +100', reward: { herbs: 85, stones: 100, prestige: 30 }, log: '我宗弟子采药手法娴熟，满载千年灵芝而归！' },
            { label: '顺灵脉寻踪直入药府内庭', hint: '耗时耗力，获培元丹与丹道心得', reward: { pillId: 'peiyuan', pillCnt: 2, masterExp: 160, prestige: 45 }, log: '避开毒瘴踏入内庭，寻获封印完整的培元灵丹！' }
          ]
        },
        {
          title: '第二折 · 药王残魂考较',
          desc: '一座古朴青铜丹鼎前，药王残魂轻抚白须问道：「凡修丹者，当以济世救门为本，抑或夺天地造化独善其身？」',
          choices: [
            { label: '「当悬壶护宗，泽被同门！」', hint: '全宗忠诚 +10，获丹药秘卷与洗髓丹', reward: { allLoyalty: 10, pillId: 'xisui', pillCnt: 1, randomManualTier: 3 }, log: '药王大笑颔首：「仁心入药，方可成圣！」当即赐下洗髓奇丹与古经！' },
            { label: '「当以天地为炉，逆天夺寿！」', hint: '掌门修为暴涨 +320 并获高阶突破丹', reward: { masterExp: 320, pillId: 'yuanying', pillCnt: 1, prestige: 70 }, log: '药王眼中精芒一闪：「好一个逆天之心！」将一瓶元婴奇丹抛予掌门！' }
          ]
        },
        {
          title: '终折 · 承继九转丹鼎',
          desc: '考核已过，药王残魂散尽前留下一鼎九转灵丹与满园灵种，任凭有缘宗门执掌归去。',
          choices: [
            { label: '搬回灵种扩大宗门药园', hint: '灵草 +160、灵石 +380、护山大阵完全补满', reward: { herbs: 160, stones: 380, arrayFullRepair: true, prestige: 100 }, log: '上古灵种植入药田，护山大阵灵光充盈恢复全盛，全宗丹药材料充沛无比！' },
            { label: '吞服九转残丹冲关破障！', hint: '掌门修为大增 +550 并得结金丹×2', reward: { masterExp: 550, pillId: 'jiejin', pillCnt: 2, prestige: 130 }, log: '九转药力在经脉中轰然化开，掌门道基凝练如玉！' }
          ]
        }
      ]
    },
    {
      id: 'qingzhou_dao_summit',
      title: '《青州仙门论道》',
      subtitle: '群雄齐聚青州浮玉台，十年一届的问道盛事启幕',
      art: DATA.ASSETS.scenes.tournament,
      minYear: 4,
      chapters: [
        {
          title: '第一折 · 群雄帖至',
          desc: '青州九大势力共发论道金帖！各派天骄云集浮玉仙台，若能在这等场合占得一席之地，本宗招募名门天骄与外交话语权将大幅提升。',
          choices: [
            { label: '备足灵茶奇珍体面赴会', hint: '耗 150 灵石赚足排面，名望 +70、他宗好感 +10', costStones: 150, reward: { prestige: 70, sectAttitude: 10 }, log: '我宗风度翩翩礼仪周全，令四方名宿刮目相看！' },
            { label: '轻车简从暗查各宗虚实', hint: '零花费获情报灵石 +120', reward: { stones: 120, prestige: 35 }, log: '借论道之机探明各派底牌，顺便摆摊售符小赚一笔。' }
          ]
        },
        {
          title: '第二折 · 论道辩法交锋',
          desc: '台下诸派长老围绕「法侣财地孰重」辩论不休，主座白眉真君忽然点名请你这位青云掌门发表高见。',
          choices: [
            { label: '「道法自然，唯财侣相辅方成仙业！」', hint: '舌战群儒！全宗修炼灵石齐增', reward: { stones: 300, masterExp: 240, prestige: 85 }, log: '一番务实又玄妙的论道令众人拍案叫绝，诸派纷纷奉上束脩灵石！' },
            { label: '直接拔剑示意：「道理尽在剑锋之上！」', hint: '强硬立威！威望暴涨 +110、全宗战力微增', reward: { prestige: 110, allPowerBoost: 0.06, exposure: 5 }, log: '寒光一闪震慑四座，青云霸主气象初显！' }
          ]
        },
        {
          title: '终折 · 问鼎青州盟主',
          desc: '盛会压轴开启仙品拍卖与道台切磋，各派齐望此届魁首之席花落谁家。',
          choices: [
            { label: '勇夺论道魁首，执青州牛耳！', hint: '威望 +180、灵石 +500、稀世锻材', reward: { stones: 500, prestige: 180, starIron: 2, spiritCore: 2 }, log: '青云宗一举登顶青州论道榜首！天道垂青，珍宝灵材尽归囊中！' },
            { label: '低调结交四方散修与豪杰', hint: '随机获 4 阶以内古籍 + 化神丹×1', reward: { randomManualTier: 4, pillId: 'huashen', pillCnt: 1, prestige: 95 }, log: '与多位隐世高人把酒言欢，获赠稀世高阶古籍与化神奇丹！' }
          ]
        }
      ]
    }
  ];

  // 4. v11 Achievements & Codex Milestones (18 items)
  DATA.ACHIEVEMENTS = [
    { id: 'ach_first_sect',    cat: '宗门崛起', name: '开山立派',   desc: '旗下拥有至少 5 名弟子，青云火种初燃。',         daoReward: 12, checkKey: 'disc_5' },
    { id: 'ach_rich_sect',     cat: '宗门崛起', name: '腰缠万贯',   desc: '单世灵石储备曾达到 2,000 以上。',              daoReward: 15, checkKey: 'stones_2000' },
    { id: 'ach_max_bld',       cat: '宗门崛起', name: '仙宫气象',   desc: '任一洞府建筑升至满级 Lv.5。',                  daoReward: 20, checkKey: 'bld_5' },
    { id: 'ach_full_house',    cat: '宗门崛起', name: '万宗来朝',   desc: '门下弟子规模达到 12 人及以上。',                daoReward: 22, checkKey: 'disc_12' },

    { id: 'ach_zhuji',         cat: '问道长生', name: '大道筑基',   desc: '掌门成功踏入筑基期，正式脱去凡胎。',          daoReward: 15, checkKey: 'realm_zhuji' },
    { id: 'ach_jindan',        cat: '问道长生', name: '金丹大道',   desc: '掌门凝结金丹，寿延六百载。',                  daoReward: 25, checkKey: 'realm_jindan' },
    { id: 'ach_yuanying',      cat: '问道长生', name: '元婴老祖',   desc: '掌门修成元婴，跻身青州一流强者。',            daoReward: 35, checkKey: 'realm_yuanying' },
    { id: 'ach_huashen',       cat: '问道长生', name: '化神尊者',   desc: '掌门突破化神期，举手投足引动天地法则。',      daoReward: 45, checkKey: 'realm_huashen' },
    { id: 'ach_dacheng',       cat: '问道长生', name: '大乘半仙',   desc: '掌门踏入大乘期，已触及飞升仙界门槛！',        daoReward: 60, checkKey: 'realm_dacheng' },

    { id: 'ach_first_vassal',  cat: '纵横青州', name: '初震四方',   desc: '成功征服并收服至少 1 座外部宗门为附属。',      daoReward: 18, checkKey: 'vassal_1' },
    { id: 'ach_mine_lord',     cat: '纵横青州', name: '矿脉大亨',   desc: '在青州舆图上同时占领至少 2 座公共灵矿。',      daoReward: 22, checkKey: 'mine_2' },
    { id: 'ach_legend_ally',   cat: '纵横青州', name: '群雄归附',   desc: '成功招揽或结盟至少 1 位小说传奇主角。',        daoReward: 25, checkKey: 'legend_1' },
    { id: 'ach_story_hero',    cat: '纵横青州', name: '天机行者',   desc: '完整走完至少 1 条青州奇遇大事件三折剧情线。',  daoReward: 28, checkKey: 'story_1' },
    { id: 'ach_war_veteran',   cat: '纵横青州', name: '百战护道',   desc: '累计在宗门大战中获胜 3 次以上。',               daoReward: 24, checkKey: 'war_3' },

    { id: 'ach_forge_god',     cat: '轮回传奇', name: '神兵天成',   desc: '在图鉴中收录到「绝世神兵」或「仙器雏形」宝器。', daoReward: 30, checkKey: 'art_legend' },
    { id: 'ach_codex_const',   cat: '轮回传奇', name: '万体宗师',   desc: '仙途图鉴累计收录 12 种以上不同先天体质。',      daoReward: 25, checkKey: 'codex_const_12' },
    { id: 'ach_codex_manual',  cat: '轮回传奇', name: '道藏宗主',   desc: '仙途图鉴累计收录 10 部以上不同仙阶功法。',      daoReward: 25, checkKey: 'codex_manual_10' },
    { id: 'ach_ascended_one',  cat: '轮回传奇', name: '白日飞升',   desc: '完成至少 1 次终极「问道飞升」飞升仙界仪式！',  daoReward: 80, checkKey: 'ascended_1' }
  ];

  // 5. Append Ascension-exclusive perks to Reincarnation Hall (requires meta.ascensions >= 1)
  DATA.SHOP_CONSTITUTIONS.push({
    id: 'true_immortal_body',
    name: '真仙转世身',
    cost: 220,
    requiresAscension: true,
    desc: '【飞升专属】真仙一缕仙魂重修！掌门战力 +85%、大劫基础成功率 +30%，开局即获大量修为感悟！'
  });

  DATA.SHOP_HEIRLOOMS.push({
    id: 'ascend_edict',
    name: '仙界引渡令',
    cost: 160,
    requiresAscension: true,
    desc: '【飞升专属】携带上界符诏下凡：开局洞府全建筑 +1 级、灵石 +800、高阶破境丹（结金/元婴）各×2！'
  });
})(typeof window !== 'undefined' ? window : globalThis);
