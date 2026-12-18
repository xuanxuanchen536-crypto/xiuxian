(function (global) {
  'use strict';

  const SectOA = global.SectOA = global.SectOA || {};
  const DATA = SectOA.DATA;

  const SAVE_KEY = 'sect_oa_save_v2';
  const LEGACY_SAVE_KEY = 'sect_oa_save_v1';

  const DEFAULT_META = {
    daoPoints: 0,
    lifeCount: 1,
    unlockedPerks: {
      roots: ['five_mixed'],
      constitutions: ['mortal'],
      territories: ['broken_temple'],
      heirlooms: ['none']
    },
    selectedSetup: {
      root: 'five_mixed',
      constitution: 'mortal',
      territory: 'broken_temple',
      heirloom: 'none'
    },
    achievements: [],
    history: []
  };

  const RARITY_ORDER = ['普通', '良才', '天骄', '异变', '绝世'];

  const MATCH_FLAVOR = [
    (w, l) => `${w} 剑气如虹，连压三招将 ${l} 逼出擂台！`,
    (w, l) => `${l} 术法将成之际，${w} 闪身贴近一掌定乾坤！`,
    (w, l) => `双方缠斗三十余合，${w} 灵力绵长略胜半筹，险胜 ${l}。`,
    (w, l) => `${w} 抓住 ${l} 破绽，祭出护身法诀一举夺胜！`,
    (w, l) => `擂台灵光炸裂，${w} 势如破竹击败 ${l}！`,
    (w, l) => `${l} 终究气力不继拱手认输，${w} 晋级下一轮！`
  ];

  const TRIBULATION_NAMES = {
    2: '筑基关',
    3: '三九雷劫',
    4: '六九天劫',
    5: '九九天劫',
    6: '心魔大劫',
    7: '渡劫雷海',
    8: '飞升天劫'
  };

  const TRIBULATION_BASE = {
    2: 0.75,
    3: 0.62,
    4: 0.55,
    5: 0.50,
    6: 0.45,
    7: 0.42,
    8: 0.40
  };

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function pickRandom(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function uid(prefix) {
    return (prefix || 'id') + '_' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
  }

  function formatDate(tick) {
    const year = Math.floor(tick / 12) + 1;
    const xun = (tick % 12) + 1;
    return `第${year}年·${xun}旬`;
  }

  class SectEngine {
    constructor() {
      this.meta = this.clone(DEFAULT_META);
      this.run = null;
      this.listeners = [];
      this.load();
    }

    clone(obj) {
      return JSON.parse(JSON.stringify(obj));
    }

    onChange(fn) {
      this.listeners.push(fn);
    }

    emit() {
      for (const fn of this.listeners) {
        try { fn(this); } catch (e) { console.error(e); }
      }
    }

    save() {
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(SAVE_KEY, JSON.stringify({
            meta: this.meta,
            run: this.run
          }));
        }
      } catch (e) {
        // Ignore storage quota errors
      }
    }

    load() {
      try {
        if (typeof localStorage !== 'undefined') {
          const rawV2 = localStorage.getItem(SAVE_KEY);
          if (rawV2) {
            const parsed = JSON.parse(rawV2);
            if (parsed && parsed.meta) {
              this.meta = Object.assign(this.clone(DEFAULT_META), parsed.meta);
            }
            if (parsed && parsed.run) {
              this.run = parsed.run;
              this.ensureRunDefaults(this.run);
              return;
            }
          }
          // Migrate v1 meta if present
          const rawV1 = localStorage.getItem(LEGACY_SAVE_KEY);
          if (rawV1) {
            const parsedV1 = JSON.parse(rawV1);
            if (parsedV1 && parsedV1.meta) {
              this.meta = Object.assign(this.clone(DEFAULT_META), parsedV1.meta);
            }
          }
        }
      } catch (e) {
        // Fallback to fresh run
      }
      this.startNewRun(true);
    }

    ensureRunDefaults(run) {
      if (!run) return;
      if (!run.buildings) {
        run.buildings = { lingtian: 0, danfang: 0, cangjing: 0, yingxian: 0, lianqi: 0, huzhen: 0 };
      }
      for (const b of DATA.BUILDINGS) {
        if (typeof run.buildings[b.id] !== 'number') run.buildings[b.id] = 0;
      }
      if (typeof run.herbs !== 'number') run.herbs = 20;
      if (!run.pills) run.pills = {};
      if (!Array.isArray(run.expeditions)) run.expeditions = [];
      if (!Array.isArray(run.goals)) run.goals = [];
      if (!run.yearStats) {
        run.yearStats = { recruited: 0, expeditions: 0, builds: 0, crafts: 0, wars: 0, masterBreaks: 0 };
      }
      if (typeof run.lastTournamentYear !== 'number') run.lastTournamentYear = 0;
      if (typeof run.extraRecruitYear !== 'number') run.extraRecruitYear = 0;
      if (typeof run.lifespanBonus !== 'number') run.lifespanBonus = 0;
      if (typeof run.arrayFortifyBonus !== 'number') run.arrayFortifyBonus = 0;
      if (run.activeTribulation === undefined) run.activeTribulation = null;
      if (run.master && typeof run.master.pillBonus !== 'number') run.master.pillBonus = 0;

      if (!run.channels.fortune) {
        run.channels.fortune = {
          id: 'fortune',
          name: '机缘奇遇',
          desc: '天降机缘与随机事件抉择',
          badge: '缘',
          colorClass: 'ch-fortune',
          unread: 0,
          messages: []
        };
      }

      const activeExpIds = new Set(run.expeditions.map(e => e.id));
      for (const d of run.disciples) {
        if (!d.gender) d.gender = Math.random() < 0.5 ? 'm' : 'f';
        if (typeof d.portrait !== 'number') {
          d.portrait = d.gender === 'f' ? randInt(6, 11) : randInt(0, 5);
        }
        if (d.job === 'expedition' && !activeExpIds.has(d.expeditionId)) {
          d.job = 'cultivate';
          d.expeditionId = null;
        }
      }
    }

    // Lookup & basic helpers
    currentYear() {
      return Math.floor(this.run.tick / 12) + 1;
    }

    portraitOf(d) {
      if (!d) return DATA.ASSETS.master;
      const idx = typeof d.portrait === 'number' ? d.portrait : 0;
      return DATA.ASSETS.portraits[((idx % DATA.ASSETS.portraits.length) + DATA.ASSETS.portraits.length) % DATA.ASSETS.portraits.length];
    }

    removeDisciple(id) {
      const idx = this.run.disciples.findIndex(x => x.id === id);
      if (idx === -1) return null;
      const removed = this.run.disciples.splice(idx, 1)[0];
      if (removed.partnerId) {
        const partner = this.run.disciples.find(x => x.id === removed.partnerId);
        if (partner) partner.partnerId = null;
      }
      for (const exp of this.run.expeditions) {
        exp.memberIds = exp.memberIds.filter(mid => mid !== id);
      }
      if (Array.isArray(this.run.marches)) {
        for (const mr of this.run.marches) {
          mr.memberIds = (mr.memberIds || []).filter(mid => mid !== id);
        }
      }
      if (Array.isArray(this.run.publicMines)) {
        for (const ms of this.run.publicMines) {
          if (Array.isArray(ms.garrisonIds)) ms.garrisonIds = ms.garrisonIds.filter(mid => mid !== id);
        }
      }
      return removed;
    }

    getRealm(idx) {
      return DATA.REALMS[clamp(idx, 0, DATA.REALMS.length - 1)];
    }

    getRoot(id) {
      return DATA.ROOTS.find(r => r.id === id) || DATA.ROOTS[0];
    }

    getConst(id) {
      return DATA.CONSTITUTIONS.find(c => c.id === id) || DATA.CONSTITUTIONS[0];
    }

    getPers(id) {
      return DATA.PERSONALITIES.find(p => p.id === id) || DATA.PERSONALITIES[0];
    }

    getShopTerritory() {
      return DATA.SHOP_TERRITORIES.find(t => t.id === this.run.territoryId) || DATA.SHOP_TERRITORIES[0];
    }

    getShopRoot() {
      return DATA.SHOP_ROOTS.find(r => r.id === this.run.master.rootId) || DATA.SHOP_ROOTS[0];
    }

    getShopConst() {
      return DATA.SHOP_CONSTITUTIONS.find(c => c.id === this.run.master.constId) || DATA.SHOP_CONSTITUTIONS[0];
    }

    hasMasterConst(id) {
      return this.run.master.constId === id || this.run.master.constId === 'chaos_saint';
    }

    getBuildingLevel(id) {
      return (this.run && this.run.buildings && this.run.buildings[id]) || 0;
    }

    getBuildingCost(id) {
      const b = DATA.BUILDINGS.find(x => x.id === id);
      if (!b) return 999999;
      const lvl = this.getBuildingLevel(id);
      if (lvl >= b.maxLevel) return null;
      return Math.round(b.baseCost * Math.pow(lvl + 1, 1.6));
    }

    getMasterMaxAge() {
      const r = this.getRealm(this.run.master.realmIdx);
      return r.lifespan + (this.run.lifespanBonus || 0);
    }

    getDiscipleMaxAge(d) {
      const r = this.getRealm(d.realmIdx);
      const c = this.getConst(d.constId);
      const base = c.id === 'evergreen_life' ? Math.round(r.lifespan * 1.8) : r.lifespan;
      return base + (this.run.lifespanBonus || 0);
    }

    recalcArrayMax() {
      const territory = this.getShopTerritory();
      const huzhenLvl = this.getBuildingLevel('huzhen');
      const oldMax = this.run.arrayMaxHp || 100;
      const newMax = Math.round(100 * (1 + territory.defenseBonus + (this.run.arrayBonus || 0) + (this.run.arrayFortifyBonus || 0) + 0.25 * huzhenLvl));
      this.run.arrayMaxHp = newMax;
      if (newMax > oldMax) {
        this.run.arrayHp = Math.min(newMax, this.run.arrayHp + (newMax - oldMax));
      } else {
        this.run.arrayHp = Math.min(newMax, this.run.arrayHp);
      }
    }

    upgradeBuilding(id) {
      const b = DATA.BUILDINGS.find(x => x.id === id);
      if (!b) return { ok: false, msg: '未知建筑' };
      const lvl = this.getBuildingLevel(id);
      if (lvl >= b.maxLevel) return { ok: false, msg: '已达最高等级' };
      const cost = this.getBuildingCost(id);
      if (this.run.stones < cost) return { ok: false, msg: `灵石不足 ${cost}` };

      this.run.stones -= cost;
      this.run.buildings[id] = lvl + 1;
      this.run.yearStats.builds += 1;
      if (id === 'huzhen') this.recalcArrayMax();

      this.postMessage('sect', {
        type: 'system',
        text: `【洞府扩建】「${b.name}」成功升至 ${lvl + 1} 级！`
      });
      this.checkGoals();
      this.save();
      this.emit();
      return { ok: true, msg: `${b.name} 升至 Lv.${lvl + 1}` };
    }

    // Start new run
    startNewRun(isInitial) {
      const setup = this.meta.selectedSetup || DEFAULT_META.selectedSetup;
      const territory = DATA.SHOP_TERRITORIES.find(t => t.id === setup.territory) || DATA.SHOP_TERRITORIES[0];
      const masterRoot = DATA.SHOP_ROOTS.find(r => r.id === setup.root) || DATA.SHOP_ROOTS[0];
      const masterConst = DATA.SHOP_CONSTITUTIONS.find(c => c.id === setup.constitution) || DATA.SHOP_CONSTITUTIONS[0];

      let startStones = 130;
      let startTalismans = 1;
      let arrayBonus = 0;

      if (setup.heirloom === 'wealth_pouch') startStones += 400;
      if (setup.heirloom === 'thunder_talismans') startTalismans += 2;
      if (setup.heirloom === 'array_scroll') arrayBonus = 0.30;

      const buildings = { lingtian: 0, danfang: 0, cangjing: 0, yingxian: 0, lianqi: 0, huzhen: 0 };
      if (territory.id === 'spirit_valley') buildings.lingtian = 1;
      else if (territory.id === 'sword_cliff') { buildings.huzhen = 1; buildings.lianqi = 1; }
      else if (territory.id === 'purple_vein') { buildings.lingtian = 2; buildings.danfang = 1; }

      const maxHp = Math.round(100 * (1 + territory.defenseBonus + arrayBonus + 0.25 * buildings.huzhen));

      this.run = {
        sectName: '青云宗',
        lifeNumber: this.meta.lifeCount,
        tick: 0,
        speed: 1,
        ended: false,
        endSummary: null,
        territoryId: territory.id,
        stones: startStones,
        herbs: 20,
        pills: {},
        lastStoneDelta: 0,
        greedRatio: 35,
        exposure: territory.exposureBase,
        tournamentPool: 0,
        lastTournamentYear: 0,
        extraRecruitYear: 0,
        lifespanBonus: 0,
        arrayHp: maxHp,
        arrayMaxHp: maxHp,
        arrayBonus: arrayBonus,
        arrayFortifyBonus: 0,
        talismans: startTalismans,
        overlordId: null,
        vassalSinceTick: 0,
        treasures: [],
        fugitives: [],
        disciples: [],
        buildings,
        expeditions: [],
        goals: [],
        yearStats: { recruited: 0, expeditions: 0, builds: 0, crafts: 0, wars: 0, masterBreaks: 0 },
        sects: DATA.EXTERNAL_SECTS.map(s => ({
          id: s.id,
          name: s.name,
          style: s.style,
          power: s.basePower,
          attitude: s.attitude,
          greed: s.greed,
          desc: s.desc,
          relation: 'neutral',
          warCooldown: 0
        })),
        master: {
          name: '掌门',
          age: 22,
          realmIdx: 2,
          exp: 0,
          rootId: masterRoot.id,
          constId: masterConst.id,
          bonusPower: 0,
          pillBonus: 0
        },
        channels: {
          sect: { id: 'sect', name: '宗门大群', desc: '全宗日常汇报、突破喜报与突发公告', badge: '群', colorClass: 'ch-all', unread: 0, messages: [] },
          secret: { id: 'secret', name: '执法堂密报', desc: '同门倾轧、下毒刺杀与内鬼泄密密函', badge: '密', colorClass: 'ch-secret', unread: 0, messages: [] },
          diplomacy: { id: 'diplomacy', name: '外联部通牒', desc: '周边宗门交涉、索贡逼降与战事预警', badge: '外', colorClass: 'ch-diplomacy', unread: 0, messages: [] },
          recruit: { id: 'recruit', name: '山门招新', desc: '年度门徒考核筛选与入门审批', badge: '招', colorClass: 'ch-recruit', unread: 0, messages: [] },
          expedition: { id: 'expedition', name: '秘境探险组', desc: '秘境远征战报与宝物上交审批', badge: '秘', colorClass: 'ch-expedition', unread: 0, messages: [] },
          fortune: { id: 'fortune', name: '机缘奇遇', desc: '天降机缘与随机事件抉择', badge: '缘', colorClass: 'ch-fortune', unread: 0, messages: [] }
        },
        activeChannel: 'sect',
        activeWar: null,
        activeTournament: null,
        activeTribulation: null,
        stats: {
          peakPower: 0,
          peakRealmIdx: 2,
          recruitedTotal: 0,
          tournamentsHeld: 0,
          coupsSurvived: 0,
          assassinationsStopped: 0,
          vassalsGained: 0,
          betrayedOverlord: false,
          defectorsReturned: 0
        }
      };

      const d1 = this.createDisciple({ forcedRank: 'inner', forcedRealm: 2, forcedPers: ['loyal_heart', 'diligent'] });
      const d2 = this.createDisciple({ forcedRank: 'outer', forcedRealm: 1, forcedPers: ['greedy', 'smooth_talker'] });
      const d3 = this.createDisciple({ forcedRank: 'servant', forcedRealm: 0, forcedConst: 'ore_affinity', forcedPers: ['slacker', 'cautious'] });
      this.run.disciples.push(d1, d2, d3);

      if (setup.heirloom === 'loyal_guard') {
        const guard = this.createDisciple({
          forcedRank: 'true',
          forcedRealm: 9,
          forcedRoot: 'sword_mut',
          forcedConst: 'sword_bone',
          forcedPers: ['loyal_heart', 'protective']
        });
        guard.loyalty = 100;
        guard.ambition = 0;
        this.run.disciples.push(guard);
      }

      this.run.stats.peakPower = this.getSectTotalPower();
      this.generateGoals();

      const sectDisplay = (this.meta && this.meta.customSectName) || this.run.sectName || '青云宗';
      this.run.sectName = sectDisplay;
      this.postMessage('sect', {
        sender: '宗门值日司',
        role: '系统公告',
        avatarImg: DATA.ASSETS.npc,
        image: DATA.ASSETS.scenes.newyear,
        text: `【第${this.run.lifeNumber}世开宗立项】掌门接管「${sectDisplay}」，驻地：${territory.name}。可前往「洞府」建设灵田丹房、去「秘境」派人探险；每年1旬招新、12旬大比。`
      });

      this.postRecruitBatch(5);
      if (!isInitial) {
        this.save();
        this.emit();
      }
    }

    createDisciple(opts) {
      opts = opts || {};
      const used = new Set(this.run ? this.run.disciples.map(d => d.name) : []);
      const yingxianLvl = this.run ? this.getBuildingLevel('yingxian') : 0;
      const baseLuck = this.run && this.hasMasterConst('son_of_luck') ? 2.1 : 1.0;
      const luckMult = baseLuck * (1 + 0.15 * yingxianLvl);

      let root;
      if (opts.forcedRoot) root = this.getRoot(opts.forcedRoot);
      else if (opts.forcedRootPool) root = this.getRoot(pickRandom(opts.forcedRootPool));
      else root = DATA.pickWeighted(DATA.ROOTS, luckMult);

      const constitution = opts.forcedConst ? this.getConst(opts.forcedConst) : DATA.pickWeighted(DATA.CONSTITUTIONS, luckMult);

      let gender = opts.forcedGender;
      if (!gender) {
        if (constitution.id === 'charming_bone' || constitution.id === 'pure_yin') gender = 'f';
        else if (constitution.id === 'pure_yang') gender = 'm';
        else gender = Math.random() < 0.5 ? 'm' : 'f';
      }
      const portrait = gender === 'f' ? randInt(6, 11) : randInt(0, 5);

      let traits = [];
      if (opts.forcedPers && opts.forcedPers.length === 2) {
        traits = opts.forcedPers.slice();
      } else {
        const p1 = pickRandom(DATA.PERSONALITIES);
        const candidates = DATA.PERSONALITIES.filter(p =>
          p.id !== p1.id &&
          !p1.conflicts.includes(p.id) &&
          !p.conflicts.includes(p1.id)
        );
        const p2 = pickRandom(candidates.length ? candidates : DATA.PERSONALITIES.filter(p => p.id !== p1.id));
        traits = [p1.id, p2.id];
      }

      const pObj1 = this.getPers(traits[0]);
      const pObj2 = this.getPers(traits[1]);
      const loyalty = 64 + constitution.loyaltyMod + pObj1.loyaltyBias + pObj2.loyaltyBias + randInt(-6, 8);
      const ambition = 28 + pObj1.ambition + pObj2.ambition + randInt(-6, 8);

      const realmIdx = opts.forcedRealm !== undefined ? opts.forcedRealm : randInt(0, 2);
      const rank = opts.forcedRank || 'outer';
      const job = rank === 'servant' ? 'mining' : (rank === 'outer' && Math.random() < 0.45 ? 'mining' : 'cultivate');

      return {
        id: uid('disc'),
        name: DATA.randomName(used),
        gender,
        portrait,
        age: randInt(15, 24),
        rank,
        elderRole: null,
        job,
        expeditionId: null,
        realmIdx,
        exp: randInt(0, 15),
        rootId: root.id,
        constId: constitution.id,
        traits,
        loyalty: clamp(loyalty, 15, 100),
        ambition: clamp(ambition, 0, 100),
        contribution: randInt(0, 20),
        partnerId: null,
        rivalIds: [],
        friendIds: [],
        awakened: false,
        joinedTick: this.run ? this.run.tick : 0,
        lastNote: '新入宗门，正潜心适应门规。'
      };
    }

    getMasterPower() {
      const m = this.run.master;
      const realm = this.getRealm(m.realmIdx);
      const root = this.getShopRoot();
      let mult = root.powerMult;
      if (this.hasMasterConst('sword_heart')) mult += 0.45;
      if (m.constId === 'chaos_saint') mult += 0.15;
      return Math.round(realm.basePower * mult + (m.bonusPower || 0));
    }

    getDisciplePower(d) {
      const realm = this.getRealm(d.realmIdx);
      const root = this.getRoot(d.rootId);
      const c = this.getConst(d.constId);
      const rank = DATA.RANKS[d.rank] || DATA.RANKS.outer;
      let mult = root.powerMult + c.powerBonus;
      if (d.awakened) mult += 0.35;
      if (d.traits.includes('arrogant')) mult += 0.08;
      if (d.traits.includes('battle_maniac')) mult += 0.10;
      return Math.round(realm.basePower * mult * rank.powerBonus) + (d.bonusPower || 0);
    }

    getSectTotalPower() {
      let sum = this.getMasterPower();
      for (const d of this.run.disciples) {
        sum += this.getDisciplePower(d);
      }
      for (const t of this.run.treasures) {
        sum += t.power;
      }
      const lianqiLvl = this.getBuildingLevel('lianqi');
      return Math.round(sum * (1 + 0.04 * lianqiLvl));
    }

    getElder(role) {
      return this.run.disciples.find(d => d.rank === 'elder' && d.elderRole === role) || null;
    }

    calcExposure() {
      const territory = this.getShopTerritory();
      let exp = territory.exposureBase;
      for (const d of this.run.disciples) {
        exp += this.getConst(d.constId).exposure || 0;
        if (d.rootId === 'chaos_root') exp += 10;
        if (this.getRealm(d.realmIdx).tier >= 3) exp += 3;
      }
      for (const t of this.run.treasures) {
        exp += t.exposure;
      }
      const vassals = this.run.sects.filter(s => s.relation === 'vassal').length;
      exp += vassals * 6;
      const cautiousCount = this.run.disciples.filter(d => d.traits.includes('cautious')).length;
      exp = Math.max(2, exp - cautiousCount * 2);
      this.run.exposure = clamp(Math.round(exp), 2, 100);
      return this.run.exposure;
    }

    estimateIncomePerTick() {
      const territory = this.getShopTerritory();
      const lingtianLvl = this.getBuildingLevel('lingtian');
      let income = territory.mineYield + 10 * lingtianLvl;

      for (const d of this.run.disciples) {
        const c = this.getConst(d.constId);
        if (d.job === 'mining') {
          const base = d.rank === 'servant' ? 14 : 11;
          income += base * (1 + (c.mineBonus || 0));
        }
        if (c.id === 'jade_pill' && d.rank !== 'servant') {
          income += 10;
        }
      }

      const alchemyElder = this.getElder('alchemy');
      if (alchemyElder) {
        income += 16 + this.getRealm(alchemyElder.realmIdx).tier * 8;
      }

      for (const s of this.run.sects) {
        if (s.relation === 'vassal') {
          if (this.run.taxHolidaySects && this.run.taxHolidaySects[s.id] > 0) continue;
          income += Math.min(260, Math.max(15, Math.round(s.power * 0.024)));
        }
      }

      if (this.run.overlordId) {
        income *= 0.75;
      }
      return Math.round(income);
    }

    estimateHerbsPerTick() {
      return 1 + 2 * this.getBuildingLevel('lingtian');
    }

    // Chat helpers
    postMessage(channelId, msg) {
      const ch = this.run.channels[channelId];
      if (!ch) return null;
      const entry = Object.assign({
        id: uid('msg'),
        tick: this.run.tick,
        date: formatDate(this.run.tick),
        type: 'chat',
        sender: '系统',
        role: '',
        avatarTone: '',
        avatarImg: null,
        image: null,
        text: '',
        approval: null
      }, msg);

      ch.messages.push(entry);
      if (ch.messages.length > 90) {
        ch.messages.splice(0, ch.messages.length - 90);
      }
      if (this.run.activeChannel !== channelId || entry.type === 'approval') {
        ch.unread = (ch.unread || 0) + 1;
      }
      return entry;
    }

    setActiveChannel(channelId) {
      if (!this.run.channels[channelId]) return;
      this.run.activeChannel = channelId;
      this.run.channels[channelId].unread = 0;
      this.emit();
    }

    getPendingApprovalsCount() {
      let count = 0;
      for (const ch of Object.values(this.run.channels)) {
        for (const m of ch.messages) {
          if (m.type === 'approval' && m.approval && !m.approval.resolved) {
            count++;
          }
        }
      }
      return count;
    }

    // Annual KPI Goals
    generateGoals() {
      const year = this.currentYear();
      const danfangLvl = this.getBuildingLevel('danfang');
      const pool = DATA.GOAL_TYPES.filter(g => {
        if (g.reqDanfang && danfangLvl < g.reqDanfang) return false;
        if (g.minYear && year < g.minYear) return false;
        return true;
      });

      const chosen = [];
      const copy = pool.slice();
      while (chosen.length < 3 && copy.length > 0) {
        const idx = Math.floor(Math.random() * copy.length);
        const gt = copy.splice(idx, 1)[0];
        let target = gt.targetBase || 1;
        let desc = gt.desc;
        if (gt.id === 'powerReach') {
          target = Math.max(120, Math.round(this.getSectTotalPower() * 1.25));
          desc = `本年宗门总战力达到 ${target}`;
        } else if (gt.id === 'stonesHold') {
          target = Math.max(300, Math.round(this.run.stones * 1.5));
          desc = `本年灵石储备达到 ${target}`;
        }
        chosen.push({
          id: uid('goal'),
          type: gt.id,
          name: gt.name,
          desc,
          target,
          rewardStones: Math.min(600, 80 + 40 * year),
          rewardHerbs: 20,
          rewardDao: 3,
          done: false
        });
      }
      this.run.goals = chosen;
    }

    getGoalProgress(goal) {
      const ys = this.run.yearStats;
      let cur = 0;
      switch (goal.type) {
        case 'recruit': cur = ys.recruited; break;
        case 'expedition': cur = ys.expeditions; break;
        case 'build': cur = ys.builds; break;
        case 'craft': cur = ys.crafts; break;
        case 'masterBreak': cur = ys.masterBreaks; break;
        case 'warWin': cur = ys.wars; break;
        case 'powerReach': cur = this.getSectTotalPower(); break;
        case 'stonesHold': cur = this.run.stones; break;
      }
      return { cur: Math.min(cur, goal.target), target: goal.target, raw: cur };
    }

    checkGoals() {
      if (!this.run.goals) return;
      for (const g of this.run.goals) {
        if (g.done) continue;
        const prog = this.getGoalProgress(g);
        if (prog.raw >= g.target) {
          g.done = true;
          this.run.stones += g.rewardStones;
          this.run.herbs += g.rewardHerbs;
          this.meta.daoPoints += g.rewardDao;
          this.postMessage('sect', {
            type: 'system',
            text: `【年度KPI达成】「${g.name}」圆满完成！奖励灵石 +${g.rewardStones}、灵草 +${g.rewardHerbs}、轮回点 +${g.rewardDao}。`
          });
        }
      }
    }

    // Core simulation step (1 tick = 1 旬, 12 旬 = 1 年)
    stepTick() {
      if (!this.run || this.run.ended) return;
      if (this.run.activeWar || this.run.activeTournament || this.run.activeTribulation) return;

      this.run.tick += 1;
      const tick = this.run.tick;
      const xun = tick % 12;

      // 1. Income, herbs & greed split
      const gross = this.estimateIncomePerTick();
      const herbsGain = this.estimateHerbsPerTick();
      this.run.stones += gross;
      this.run.herbs += herbsGain;
      this.run.lastStoneDelta = gross;

      const greed = this.run.greedRatio;
      const masterShareFactor = 0.4 + (greed / 100) * 1.45;
      const discipleShareFactor = clamp(1.38 - (greed / 100) * 1.15, 0.28, 1.3);

      // 2. Master aging & passive cultivation
      const m = this.run.master;
      if (xun === 0) m.age += 1;
      const mRealm = this.getRealm(m.realmIdx);
      if (m.age >= this.getMasterMaxAge()) {
        this.endRun('寿命大限已至，坐化于宗门密室。', 'lifespan');
        return;
      }

      const territory = this.getShopTerritory();
      const mRoot = this.getShopRoot();
      const masterGain = (10 + mRealm.tier * 6) * mRoot.cultMult * (1 + territory.cultBonus + this.run.arrayBonus * 0.5) * masterShareFactor;
      m.exp += Math.round(masterGain);

      if (this.run.arrayHp < this.run.arrayMaxHp) {
        this.run.arrayHp = Math.min(this.run.arrayMaxHp, this.run.arrayHp + Math.ceil(this.run.arrayMaxHp * 0.08));
      }

      // 3. Disciples loop
      const preachElder = this.getElder('preach');
      const alchemyElder = this.getElder('alchemy');
      const preachBonus = preachElder ? (0.18 + this.getRealm(preachElder.realmIdx).tier * 0.05) : 0;
      const cangjingBonus = 0.06 * this.getBuildingLevel('cangjing');
      const emperorAura = this.hasMasterConst('emperor_aura');
      const masterPower = this.getMasterPower();

      const deadIds = [];
      const defectQueue = [];

      for (const d of this.run.disciples) {
        if (xun === 0) d.age += 1;
        const r = this.getRealm(d.realmIdx);
        const c = this.getConst(d.constId);
        const maxAge = this.getDiscipleMaxAge(d);
        if (d.age >= maxAge) {
          deadIds.push(d.id);
          continue;
        }

        let loyaltyDelta = 0;
        if (greed >= 60) {
          loyaltyDelta -= d.traits.includes('greedy') ? 3.2 : 1.5;
        } else if (greed <= 25) {
          loyaltyDelta += 1.4;
        }
        if (emperorAura) loyaltyDelta += 1.2;
        if (d.traits.includes('loyal_heart')) loyaltyDelta += 0.8;
        if (d.traits.includes('slacker')) loyaltyDelta += 0.5;
        if (d.traits.includes('opportunist') && this.run.overlordId) loyaltyDelta -= 1.0;
        d.loyalty = clamp(Math.round(d.loyalty + loyaltyDelta), 0, 100);

        let ambDelta = 0;
        if (d.traits.includes('ambitious')) ambDelta += 1.4;
        if (d.traits.includes('treacherous')) ambDelta += 0.9;
        if (d.traits.includes('arrogant') && d.rank !== 'true' && d.rank !== 'elder') ambDelta += 0.7;
        if (emperorAura) ambDelta *= 0.45;
        if (masterPower > this.getDisciplePower(d) * 1.6) ambDelta -= 0.6;
        d.ambition = clamp(Math.round(d.ambition + ambDelta), 0, 100);

        // Cultivation (skip normal cultivation gain if on dungeon expedition; expedition gives reward on return)
        if (d.job !== 'expedition') {
          const root = this.getRoot(d.rootId);
          const p1 = this.getPers(d.traits[0]);
          const p2 = this.getPers(d.traits[1]);
          const traitCult = 1 + p1.cultMod + p2.cultMod;
          const jobMult = d.job === 'mining' ? 0.55 : 1.0;
          const rankShare = DATA.RANKS[d.rank].shareWeight;
          const partnerMult = d.partnerId ? (c.id === 'pure_yin' ? 1.45 : 1.2) : 1.0;
          const expGain = (7 + r.tier * 4) * root.cultMult * (1 + c.cultBonus + territory.cultBonus + preachBonus + cangjingBonus + this.run.arrayBonus * 0.5) * traitCult * jobMult * (0.65 + rankShare * 0.22) * discipleShareFactor * partnerMult;
          d.exp += Math.max(2, Math.round(expGain));
          d.contribution += d.job === 'mining' ? 4 : 2;
        }

        if (d.exp >= r.reqExp && d.realmIdx < DATA.REALMS.length - 3) {
          const nextRCheck = DATA.REALMS[d.realmIdx + 1];
          const isMajorBoundary = nextRCheck && nextRCheck.tier > r.tier && nextRCheck.tier >= 2;
          if (!(isMajorBoundary && this._v7HandlesDiscipleMajorBreak)) {
            const alchBonus = alchemyElder ? 0.15 : 0;
            const daoBonus = c.id === 'innate_dao' ? 0.25 : 0;
            const chance = clamp(0.62 + alchBonus + daoBonus, 0.35, 0.98);
            if (Math.random() < chance) {
              d.exp -= r.reqExp;
              d.realmIdx += 1;
              const nr = this.getRealm(d.realmIdx);
              d.lastNote = `突破至${nr.name}！`;
              if (nr.tier >= 2 || Math.random() < 0.35) {
                this.postMessage('sect', {
                  sender: d.name,
                  role: DATA.RANKS[d.rank].name,
                  avatarTone: 'av-green',
                  avatarImg: this.portraitOf(d),
                  text: `弟子侥幸冲破关隘，已踏入【${nr.name}】！多谢掌门栽培。`
                });
              }
            } else {
              d.exp = Math.round(r.reqExp * 0.72);
            }
          }
        }

        if (c.id === 'underdog_fate' && !d.awakened && Math.random() < 0.045) {
          d.awakened = true;
          d.realmIdx = Math.min(d.realmIdx + 2, DATA.REALMS.length - 4);
          d.lastNote = '觉醒废柴逆袭体质，一朝顿悟连破两境！';
          this.postMessage('sect', {
            sender: d.name,
            role: DATA.RANKS[d.rank].name,
            avatarTone: 'av-amber',
            avatarImg: this.portraitOf(d),
            text: `三十年河东，三十年河西！弟子今日偶得古碑剑意灌顶，竟连破两境至【${this.getRealm(d.realmIdx).name}】！`
          });
        }

        if (d.loyalty <= 14 && !d.traits.includes('loyal_heart') && d.job !== 'expedition') {
          if (Math.random() < 0.45) defectQueue.push(d);
        }
      }

      for (const id of deadIds) {
        const dead = this.removeDisciple(id);
        if (dead) {
          this.postMessage('sect', { type: 'system', text: `${dead.name}（${this.getRealm(dead.realmIdx).name}）寿元耗尽，安然坐化。` });
        }
      }

      for (const d of defectQueue) {
        this.triggerDefection(d, '不满宗门待遇与资源分配');
      }

      // 4. Active expeditions progress
      this.advanceExpeditions();

      // 5. External sects & fugitives growth
      for (const s of this.run.sects) {
        s.power = Math.round(s.power * (1 + Math.random() * 0.012));
        if (s.warCooldown > 0) s.warCooldown -= 1;
      }
      for (const f of this.run.fugitives) {
        f.power = Math.round(f.power * 1.07 + 15);
        f.countdown -= 1;
      }

      // 6. Stats & exposure
      this.calcExposure();
      const totalPower = this.getSectTotalPower();
      if (totalPower > this.run.stats.peakPower) this.run.stats.peakPower = totalPower;

      // 7. Expire stale encounters (>12 ticks old)
      for (const m of this.run.channels.fortune.messages) {
        if (m.type === 'approval' && m.approval && !m.approval.resolved && tick - m.tick > 12) {
          m.approval.resolved = true;
          m.approval.resolutionText = '机缘稍纵即逝，已过期作废。';
        }
      }

      // 8. Annual rhythm: xun === 0 (New Year) and xun === 11 (Annual Tournament)
      if (xun === 0) {
        this.handleNewYear(tick);
      } else if (xun === 11) {
        this.handleYearEndTournament();
      }

      // 9. Check KPI goals & organic drama/encounters
      this.checkGoals();
      this.runTickEvents(tick);

      this.save();
      this.emit();
    }

    handleNewYear(tick) {
      const year = this.currentYear();
      // 1. Expire unfinished goals
      const missed = (this.run.goals || []).filter(g => !g.done).length;
      if (missed > 0) {
        this.postMessage('sect', {
          type: 'system',
          text: `【年度KPI结算】上年度尚有 ${missed} 项指标未完成，已自动归档过期。`
        });
      }

      // 2. Year-report message
      const ys = this.run.yearStats;
      this.postMessage('sect', {
        sender: '宗门司礼监',
        role: '岁末年报',
        avatarTone: 'av-amber',
        avatarImg: DATA.ASSETS.npc,
        image: DATA.ASSETS.scenes.newyear,
        text: `爆竹声中一岁除！迈入第 ${year} 年。去年累计招新 ${ys.recruited} 人、秘境探险 ${ys.expeditions} 次、基建 ${ys.builds} 次、炼丹 ${ys.crafts} 颗，当前总战力 ${this.getSectTotalPower()}。`
      });

      // 3. Reset yearStats & generate 3 new goals
      this.run.yearStats = { recruited: 0, expeditions: 0, builds: 0, crafts: 0, wars: 0, masterBreaks: 0 };
      this.generateGoals();

      // 4. Expire unresolved recruit approvals
      for (const m of this.run.channels.recruit.messages) {
        if (m.type === 'approval' && m.approval && m.approval.kind === 'recruit' && !m.approval.resolved) {
          m.approval.resolved = true;
          m.approval.resolutionText = '本期招新已截止。';
        }
      }

      // 5. Post annual recruit batch (5 + yingxian bonuses)
      const yx = this.getBuildingLevel('yingxian');
      const count = 5 + (yx >= 2 ? 1 : 0) + (yx >= 4 ? 1 : 0);
      this.postRecruitBatch(count);
    }

    handleYearEndTournament() {
      const curYear = this.currentYear();
      if (this.run.lastTournamentYear === curYear) return;

      // Expire older unresolved tournament prompts
      for (const m of this.run.channels.sect.messages) {
        if (m.type === 'approval' && m.approval && m.approval.kind === 'tournament_prompt' && !m.approval.resolved) {
          m.approval.resolved = true;
          m.approval.resolutionText = '跨年已作废。';
        }
      }

      const eligible = this.run.disciples.filter(d => d.job !== 'expedition');
      if (eligible.length >= 3) {
        this.postMessage('sect', {
          type: 'approval',
          sender: '宗门执事堂',
          role: '岁末大比',
          avatarTone: 'av-amber',
          avatarImg: DATA.ASSETS.npc,
          image: DATA.ASSETS.scenes.tournament,
          text: `第 ${curYear} 年【宗门大比】筹备就绪！请掌门定夺本期大比奖池规格，胜者可晋升真传/长老，末位可贬去挖矿。`,
          approval: {
            id: uid('app'),
            kind: 'tournament_prompt',
            title: `第 ${curYear} 年宗门大比立项审批`,
            resolved: false,
            resolutionText: '',
            actions: [
              { id: 't_cheap', label: '寒酸激励 (免费)', style: 'ghost' },
              { id: 't_normal', label: '常规奖池 (-60灵石)', style: 'primary' },
              { id: 't_rich', label: '豪奢重赏 (-180灵石)', style: 'amber' }
            ]
          }
        });
        this.run.speed = 0;
      } else {
        this.postMessage('sect', {
          type: 'system',
          text: `岁末空闲弟子不足 3 人，第 ${curYear} 年宗门大比遗憾取消。`
        });
      }
    }

    runTickEvents(tick) {
      // A. Returning fugitive revenge
      const readyFugitiveIdx = this.run.fugitives.findIndex(f => f.countdown <= 0);
      if (readyFugitiveIdx !== -1 && !this.run.activeWar) {
        const fug = this.run.fugitives.splice(readyFugitiveIdx, 1)[0];
        this.run.stats.defectorsReturned += 1;
        this.postMessage('diplomacy', {
          type: 'approval',
          sender: fug.name + '（叛徒）',
          role: '带敌复仇',
          avatarTone: 'av-danger',
          image: DATA.ASSETS.scenes.war,
          text: `昔日之辱百倍奉还！我已投靠「${fug.patronName}」，今日携 ${fug.power} 战力兵临山门，请旧主出来受死！`,
          approval: {
            id: uid('app'),
            kind: 'fugitive_revenge',
            title: `叛徒「${fug.name}」杀回山门`,
            urgent: true,
            payload: { fugitive: fug },
            resolved: false,
            resolutionText: '',
            actions: [
              { id: 'fight', label: '迎战清剿', style: 'danger' },
              { id: 'bribe', label: `破财买命 (-${Math.max(80, Math.round(this.run.stones * 0.35))}灵石)`, style: 'ghost' }
            ]
          }
        });
        this.run.speed = 0;
        return;
      }

      // B. Coup check
      const masterPower = this.getMasterPower();
      const usurper = this.run.disciples.find(d =>
        d.job !== 'expedition' &&
        !d.traits.includes('loyal_heart') &&
        d.ambition >= 68 &&
        d.loyalty <= 55 &&
        this.getDisciplePower(d) >= masterPower * 0.92 &&
        this.run.disciples.length >= 4
      );
      if (usurper && Math.random() < 0.28) {
        this.triggerCoupEvent(usurper);
        return;
      }

      // C. Secret Assassination / Framing
      const plotter = this.run.disciples.find(d =>
        d.job !== 'expedition' &&
        (d.traits.includes('treacherous') || d.traits.includes('vengeful') || d.constId === 'poison_calamity') &&
        d.loyalty < 75 &&
        this.run.disciples.length >= 2
      );
      if (plotter && Math.random() < 0.22) {
        this.triggerIntrigueEvent(plotter);
      }

      // D. External Sect Covetous Ultimatum (protected in early Year 1 until tick >= 18)
      if (!this.run.overlordId && tick >= 18 && Math.random() < clamp((this.run.exposure - 10) / 140, 0, 0.30)) {
        const myPower = this.getSectTotalPower();
        const bullies = this.run.sects.filter(s =>
          s.relation === 'neutral' &&
          s.warCooldown === 0 &&
          !(s.marriedTicks > 0) &&
          !(Array.isArray(this.run.playerAllies) && this.run.playerAllies.includes(s.id)) &&
          s.power > myPower * 1.08 &&
          (tick >= 24 || s.power <= myPower * 2.2) &&
          s.greed > 0.3
        );
        if (bullies.length) {
          this.triggerExternalUltimatum(pickRandom(bullies));
        }
      }

      // E. Encounters in fortune channel (0.12 chance when tick >= 2 and no unresolved encounter)
      const hasPendingEncounter = this.run.channels.fortune.messages.some(
        m => m.type === 'approval' && m.approval && !m.approval.resolved
      );
      if (!hasPendingEncounter && tick >= 2 && Math.random() < 0.12) {
        this.triggerRandomEncounter();
      }

      // F. Light ambient expedition/social event (chance lowered to 0.20)
      if (this.run.disciples.length > 0 && Math.random() < 0.20) {
        this.triggerExpeditionOrSocial();
      }

      // G. Ambient chatter
      if (this.run.disciples.length > 0 && Math.random() < 0.42) {
        this.postAmbientChatter();
      }
    }

    postRecruitBatch(count) {
      const n = count || 5;
      const candidates = [];
      for (let i = 0; i < n; i++) {
        candidates.push(this.createDisciple());
      }
      this.postMessage('recruit', {
        type: 'approval',
        sender: '知客执事',
        role: '山门招新',
        avatarTone: 'av-green',
        avatarImg: DATA.ASSETS.npc,
        image: DATA.ASSETS.scenes.recruit,
        text: `第 ${this.currentYear()} 年山门考核结束，现有 ${n} 名新晋修士等候掌门钦点录用（可收为外门或充作杂役挖矿）：`,
        approval: {
          id: uid('app'),
          kind: 'recruit',
          title: `第 ${this.currentYear()} 年山门新晋弟子录用审批`,
          payload: { candidates },
          resolved: false,
          resolutionText: '',
          actions: []
        }
      });
    }

    extraRecruit() {
      const curYear = this.currentYear();
      if (this.run.extraRecruitYear === curYear) {
        return { ok: false, msg: '今年已加急招新过一次，请等待明年开山收徒' };
      }
      if (this.run.stones < 60) {
        return { ok: false, msg: '灵石不足 60' };
      }
      this.run.stones -= 60;
      this.run.extraRecruitYear = curYear;
      this.postRecruitBatch(3);
      this.save();
      this.emit();
      return { ok: true, msg: '已消耗 60 灵石发布加急招新榜！' };
    }

    postAmbientChatter() {
      const free = this.run.disciples.filter(d => d.job !== 'expedition');
      if (!free.length) return;
      const d = pickRandom(free);
      const r = this.getRealm(d.realmIdx);
      const lines = [
        `今日吐纳了三个周天，感觉离下一重境界又近了一步。`,
        `后山灵矿的寒气有点重，掌门能不能考虑下发两瓶热身丹？`,
        `听说隔壁「${pickRandom(this.run.sects).name}」最近又在扩招了，咱们宗门可得抓紧呀。`,
        `刚在藏经阁翻到半本残篇，虽然看不懂但觉得很厉害！`,
        d.traits.includes('slacker') ? `修炼好累，先去灵泉边晒半个时辰太阳……` : `今天也要加倍内卷，争取岁末大比杀进前三！`,
        this.run.greedRatio >= 60 ? `小声嘀咕：这个月宗门克扣得也太狠了吧，丹药都不够塞牙缝的。` : `掌门对大家真是大方，跟着掌门干有盼头！`
      ];
      this.postMessage('sect', {
        sender: d.name,
        role: `${DATA.RANKS[d.rank].name}·${r.name}`,
        avatarImg: this.portraitOf(d),
        text: pickRandom(lines)
      });
    }

    triggerExpeditionOrSocial() {
      const free = this.run.disciples.filter(d => d.job !== 'expedition');
      if (!free.length) return;
      const d = pickRandom(free);
      const c = this.getConst(d.constId);

      if (free.length >= 2 && Math.random() < 0.45) {
        const other = pickRandom(free.filter(x => x.id !== d.id));
        if (other && !d.partnerId && !other.partnerId && c.id !== 'lone_star' && this.getConst(other.constId).id !== 'lone_star' && Math.random() < 0.35) {
          d.partnerId = other.id;
          other.partnerId = d.id;
          d.lastNote = `与${other.name}结为道侣，双修共进。`;
          other.lastNote = `与${d.name}结为道侣，双修共进。`;
          this.postMessage('sect', {
            sender: '宗门喜报',
            role: '同门情缘',
            avatarTone: 'av-purple',
            avatarImg: this.portraitOf(d),
            text: `【好事成双】${d.name} 与 ${other.name} 情投意合，正式结为双修道侣，二人修炼效率显著提升！`
          });
          return;
        }
      }

      const bonus = randInt(16, 42) + (c.id === 'koi_luck' ? 30 : 0);
      this.run.stones += bonus;
      this.postMessage('expedition', {
        sender: d.name,
        role: '巡山简报',
        avatarTone: 'av-green',
        avatarImg: this.portraitOf(d),
        text: `巡查山门外围清理散修妖兽，带回灵石 ${bonus} 枚缴入宗库。`
      });
    }

    // Encounters
    triggerRandomEncounter(forcedEventId) {
      const danfangLvl = this.getBuildingLevel('danfang');
      const year = this.currentYear();
      const dCount = this.run.disciples.length;

      let event;
      if (forcedEventId) {
        event = DATA.ENCOUNTERS.find(e => e.id === forcedEventId);
      } else {
        const eligible = DATA.ENCOUNTERS.filter(e => {
          const req = e.requires;
          if (!req) return true;
          if (req.danfang && danfangLvl < req.danfang) return false;
          if (req.minYear && year < req.minYear) return false;
          if (req.minDisciples && dCount < req.minDisciples) return false;
          return true;
        });
        if (!eligible.length) return null;
        event = pickRandom(eligible);
      }
      if (!event) return null;

      let choices = event.choices;
      if (event.id === 'wanbao_auction' && (!this.run.treasures || this.run.treasures.length === 0)) {
        choices = choices.filter(c => !(c.effect && c.effect.sellTreasure));
      }

      return this.postMessage('fortune', {
        type: 'approval',
        sender: '天机阁游报',
        role: '机缘奇遇',
        avatarTone: 'av-purple',
        avatarImg: DATA.ASSETS.npc,
        image: event.image || DATA.ASSETS.scenes.encounter,
        text: event.text,
        approval: {
          id: uid('app'),
          kind: 'encounter',
          title: event.title,
          payload: { eventId: event.id },
          resolved: false,
          resolutionText: '',
          actions: choices.map(c => ({
            id: c.id,
            label: c.label,
            style: c.id === choices[0].id ? 'primary' : 'ghost'
          }))
        }
      });
    }

    applyEncounterEffect(eff) {
      if (!eff) return;
      if (typeof eff.stones === 'number') {
        this.run.stones = Math.max(0, this.run.stones + eff.stones);
      }
      if (typeof eff.herbs === 'number') {
        this.run.herbs = Math.max(0, this.run.herbs + eff.herbs);
      }
      if (typeof eff.exposure === 'number') {
        this.run.exposure = clamp(this.run.exposure + eff.exposure, 2, 100);
      }
      if (typeof eff.loyaltyAll === 'number') {
        for (const d of this.run.disciples) {
          d.loyalty = clamp(d.loyalty + eff.loyaltyAll, 0, 100);
        }
      }
      if (typeof eff.ambitionAll === 'number') {
        for (const d of this.run.disciples) {
          d.ambition = clamp(d.ambition + eff.ambitionAll, 0, 100);
        }
      }
      if (typeof eff.masterExpPct === 'number') {
        const req = this.getRealm(this.run.master.realmIdx).reqExp;
        this.run.master.exp = Math.max(0, Math.round(this.run.master.exp + req * eff.masterExpPct));
      }
      if (typeof eff.arrayHpPct === 'number') {
        this.run.arrayHp = clamp(Math.round(this.run.arrayHp + this.run.arrayMaxHp * eff.arrayHpPct), 1, this.run.arrayMaxHp);
      }
      if (typeof eff.talisman === 'number') {
        this.run.talismans = Math.max(0, this.run.talismans + eff.talisman);
      }
      if (eff.pill) {
        this.run.pills[eff.pill.id] = (this.run.pills[eff.pill.id] || 0) + (eff.pill.n || 1);
      }
      if (eff.treasure) {
        const t = this.clone(pickRandom(DATA.TREASURES));
        this.run.treasures.push(t);
      }
      if (eff.sellTreasure) {
        if (this.run.treasures.length > 0) {
          this.run.treasures.sort((a, b) => b.value - a.value);
          const sold = this.run.treasures.shift();
          this.run.stones += sold.value;
        }
      }
      if (eff.attitude) {
        for (const [sid, delta] of Object.entries(eff.attitude)) {
          const s = this.run.sects.find(x => x.id === sid);
          if (s) s.attitude += delta;
        }
      }
      if (eff.recruit) {
        const r = eff.recruit;
        const count = r.count || 1;
        for (let i = 0; i < count; i++) {
          const nd = this.createDisciple({
            forcedRank: r.rank || 'outer',
            forcedConst: r.forcedConst,
            forcedRoot: r.forcedRoot,
            forcedRootPool: r.forcedRootPool,
            forcedPers: r.forcedPers,
            forcedGender: r.gender
          });
          this.run.disciples.push(nd);
          this.run.stats.recruitedTotal += 1;
          this.run.yearStats.recruited += 1;
        }
      }
      if (eff.loseServant) {
        const target = this.run.disciples.find(d => d.rank === 'servant' && d.job !== 'expedition')
          || this.run.disciples.find(d => d.job !== 'expedition');
        if (target) this.removeDisciple(target.id);
      }
    }

    // Alchemy
    getCraftChance(pillId) {
      const danfangLvl = this.getBuildingLevel('danfang');
      const alchElder = this.getElder('alchemy');
      let c = 0.60 + 0.06 * danfangLvl;
      if (alchElder) {
        c += 0.10;
        if (alchElder.traits.includes('pill_nerd')) c += 0.05;
      }
      return clamp(c, 0.10, 0.97);
    }

    craftPill(pillId) {
      const pill = DATA.PILLS.find(p => p.id === pillId);
      if (!pill) return { ok: false, msg: '未知丹方' };
      const danfangLvl = this.getBuildingLevel('danfang');
      if (danfangLvl < pill.reqDanfang) return { ok: false, msg: `需要 ${pill.reqDanfang} 级丹房` };
      if (this.run.herbs < pill.herbs) return { ok: false, msg: `灵草不足 ${pill.herbs}` };
      if (this.run.stones < pill.stones) return { ok: false, msg: `灵石不足 ${pill.stones}` };

      this.run.herbs -= pill.herbs;
      this.run.stones -= pill.stones;

      const chance = this.getCraftChance(pillId);
      const success = Math.random() < chance;
      if (success) {
        this.run.pills[pillId] = (this.run.pills[pillId] || 0) + 1;
        this.run.yearStats.crafts += 1;
        this.postMessage('sect', { type: 'system', text: `【丹房成丹】成功炼制「${pill.name}」×1！` });
        this.checkGoals();
        this.save();
        this.emit();
        return { ok: true, msg: `炼制成功！获得「${pill.name}」×1` };
      } else {
        this.postMessage('sect', { type: 'system', text: `【丹房炸炉】炼制「${pill.name}」火候失控，药材化为焦灰。` });
        this.save();
        this.emit();
        return { ok: false, msg: `炼制失败，灵草与灵石已消耗` };
      }
    }

    usePill(pillId, targetId) {
      const pill = DATA.PILLS.find(p => p.id === pillId);
      if (!pill) return { ok: false, msg: '未知丹药' };
      const owned = this.run.pills[pillId] || 0;
      if (owned <= 0) return { ok: false, msg: `库存「${pill.name}」不足` };

      if (pillId === 'due') {
        return { ok: false, msg: '渡厄丹仅可在掌门突破大境界渡天劫时服用' };
      }

      const isMaster = targetId === 'master';
      const disc = isMaster ? null : this.run.disciples.find(d => d.id === targetId);
      if (!isMaster && !disc) return { ok: false, msg: '未找到目标弟子' };

      if (pill.targetMode === 'disciple' && isMaster) {
        return { ok: false, msg: `${pill.name}仅限弟子服用` };
      }

      let msg = '';
      if (pillId === 'juqi') {
        if (isMaster) {
          const req = this.getRealm(this.run.master.realmIdx).reqExp;
          const add = Math.round(req * 0.30);
          this.run.master.exp += add;
          msg = `掌门服下聚气丹，修为精进 +${add}`;
        } else {
          const req = this.getRealm(disc.realmIdx).reqExp;
          const add = Math.round(req * 0.30);
          disc.exp += add;
          msg = `${disc.name} 服下聚气丹，修为 +${add}，忠诚 +8`;
        }
      } else if (pillId === 'qingxin') {
        disc.ambition = clamp(disc.ambition - 20, 0, 100);
        disc.loyalty = clamp(disc.loyalty + 10, 0, 100);
        msg = `${disc.name} 服下清心丹，野心大减、心性沉稳`;
      } else if (pillId === 'zhuji' || pillId === 'jiejin') {
        const maxTier = pillId === 'zhuji' ? 2 : 3;
        if (isMaster) {
          const mr = this.getRealm(this.run.master.realmIdx);
          this.run.master.exp = Math.max(this.run.master.exp, mr.reqExp);
          this.run.master.pillBonus = (this.run.master.pillBonus || 0) + 0.15;
          msg = `掌门服下${pill.name}，修为直接圆满且下一次渡劫成功率 +15%！`;
        } else {
          const dr = this.getRealm(disc.realmIdx);
          if (dr.tier > maxTier) {
            return { ok: false, msg: `${disc.name} 境界已高于该丹药适用上限` };
          }
          if (disc.realmIdx < DATA.REALMS.length - 3) {
            disc.realmIdx += 1;
            disc.exp = 0;
            const nr = this.getRealm(disc.realmIdx);
            disc.lastNote = `借${pill.name}之力突破至${nr.name}！`;
            msg = `${disc.name} 吞服${pill.name}，稳稳突破至【${nr.name}】！`;
          } else {
            return { ok: false, msg: '该弟子已达可突破上限' };
          }
        }
      } else if (pillId === 'xisui') {
        const curRoot = this.getRoot(disc.rootId);
        const curIdx = RARITY_ORDER.indexOf(curRoot.rarity);
        if (curIdx >= RARITY_ORDER.length - 1) {
          return { ok: false, msg: `${disc.name} 己身已是绝世灵根，洗髓丹无法再提升！` };
        }
        const higherRoots = DATA.ROOTS.filter(r => RARITY_ORDER.indexOf(r.rarity) > curIdx);
        const newRoot = pickRandom(higherRoots);
        disc.rootId = newRoot.id;
        disc.lastNote = `服洗髓丹脱胎换骨，蜕变为【${newRoot.name}】！`;
        msg = `${disc.name} 洗髓成功！灵根由「${curRoot.name}」蜕变为【${newRoot.name}】（${newRoot.rarity}）！`;
      }

      this.run.pills[pillId] = owned - 1;
      if (disc) disc.loyalty = clamp(disc.loyalty + 8, 0, 100);

      this.postMessage('sect', { type: 'system', text: `【赐丹】${msg}` });
      this.save();
      this.emit();
      return { ok: true, msg };
    }

    // Expeditions (秘境)
    dispatchExpedition(dungeonId, memberIds) {
      const dungeon = DATA.DUNGEONS.find(d => d.id === dungeonId);
      if (!dungeon) return { ok: false, msg: '未知秘境' };
      const masterTier = this.getRealm(this.run.master.realmIdx).tier;
      if (masterTier < dungeon.minTier) return { ok: false, msg: `需要掌门达到更高大境界（Tier ${dungeon.minTier}）` };
      if (!Array.isArray(memberIds) || memberIds.length === 0 || memberIds.length > 3) {
        return { ok: false, msg: '请选择 1~3 名空闲弟子' };
      }

      const members = [];
      for (const id of memberIds) {
        const d = this.run.disciples.find(x => x.id === id && x.job !== 'expedition' && x.job !== 'marching' && x.job !== 'spy');
        if (!d) return { ok: false, msg: '所选弟子包含无效、探险中、驻守/行军或卧底成员' };
        members.push(d);
      }

      const expId = uid('exp');
      let teamPower = 0;
      for (const d of members) {
        d.job = 'expedition';
        d.expeditionId = expId;
        teamPower += this.getDisciplePower(d);
      }

      this.run.expeditions.push({
        id: expId,
        dungeonId: dungeon.id,
        dungeonName: dungeon.name,
        memberIds: members.map(m => m.id),
        teamPower,
        totalTicks: dungeon.ticks,
        ticksLeft: dungeon.ticks
      });

      this.postMessage('expedition', {
        type: 'system',
        text: `【出征秘境】${members.map(m => m.name).join('、')} 奉命前往「${dungeon.name}」（预计 ${dungeon.ticks} 旬返回）。`
      });
      this.save();
      this.emit();
      return { ok: true, msg: `已派遣队伍前往「${dungeon.name}」` };
    }

    advanceExpeditions() {
      const remaining = [];
      for (const exp of this.run.expeditions) {
        exp.ticksLeft -= 1;
        if (exp.ticksLeft > 0) {
          remaining.push(exp);
          continue;
        }
        this.resolveExpedition(exp);
      }
      this.run.expeditions = remaining;
    }

    getExpeditionMemberDeathChance(dungeon, member, teamPower) {
      if (!dungeon || !member) return 0;
      const ratio = dungeon.reqPower > 0 ? (teamPower / dungeon.reqPower) : 1;
      let deathChance = dungeon.danger * clamp(1.4 - 0.6 * ratio, 0.3, 1.4);
      const traits = member.traits || [];
      if (traits.includes('cautious')) deathChance *= 0.6;
      if (traits.includes('battle_maniac')) deathChance *= 1.3;
      if (member.constId === 'vajra_body') deathChance *= 0.65;
      if (member.cultPath === 'body') deathChance *= 0.55;
      if (member.rootId === 'void_space') deathChance *= 0.45;
      return clamp(deathChance, 0.01, 0.95);
    }

    getExpeditionRisk(dungeonId, memberIds) {
      const dungeon = DATA.DUNGEONS.find(d => d.id === dungeonId);
      if (!dungeon) return null;
      const members = (memberIds || []).map(id => this.run.disciples.find(d => d.id === id)).filter(Boolean);
      let teamPower = 0;
      for (const m of members) teamPower += this.getDisciplePower(m);
      const ratio = dungeon.reqPower > 0 ? (teamPower / dungeon.reqPower) : 1;
      const perMember = members.map(m => {
        const chance = this.getExpeditionMemberDeathChance(dungeon, m, teamPower);
        return { id: m.id, name: m.name, chance, pct: Math.round(chance * 100) };
      });
      let wipeChance = perMember.length ? 1 : 0;
      for (const p of perMember) wipeChance *= p.chance;
      return {
        dungeon,
        teamPower,
        ratio,
        members: perMember,
        wipeChance,
        wipePct: Math.round(wipeChance * 1000) / 10,
        baseDangerPct: Math.round(dungeon.danger * 100)
      };
    }

    resolveExpedition(exp) {
      const dungeon = DATA.DUNGEONS.find(d => d.id === exp.dungeonId) || DATA.DUNGEONS[0];
      const members = exp.memberIds.map(id => this.run.disciples.find(d => d.id === id)).filter(Boolean);
      let teamPower = 0;
      for (const m of members) teamPower += this.getDisciplePower(m);

      const ratio = dungeon.reqPower > 0 ? (teamPower / dungeon.reqPower) : 1;
      const survivors = [];
      const fallen = [];

      for (const m of members) {
        const deathChance = this.getExpeditionMemberDeathChance(dungeon, m, teamPower);
        if (Math.random() < deathChance) {
          fallen.push(m);
          this.removeDisciple(m.id);
        } else {
          survivors.push(m);
        }
      }

      const scale = Math.min(Math.max(ratio, 0.35), 1.5);
      const stonesGain = survivors.length > 0 ? Math.round(randInt(dungeon.stonesMin, dungeon.stonesMax) * scale) : 0;
      const herbsGain = survivors.length > 0 && dungeon.herbsMax > 0 ? Math.round(randInt(dungeon.herbsMin, dungeon.herbsMax) * scale) : 0;

      this.run.stones += stonesGain;
      this.run.herbs += herbsGain;
      this.run.yearStats.expeditions += 1;

      const expPct = dungeon.special === 'exp_boost' ? 0.50 : 0.20;
      let luckBonus = 0;
      for (const s of survivors) {
        const req = this.getRealm(s.realmIdx).reqExp;
        s.exp += Math.round(req * expPct);
        s.contribution += 15;
        s.job = 'cultivate';
        s.expeditionId = null;
        s.lastNote = `自「${dungeon.name}」历练生还，收获颇丰。`;
        if (s.constId === 'koi_luck' || s.constId === 'star_body' || s.traits.includes('curious')) {
          luckBonus = 0.10;
        }
      }

      let extraNotes = [];
      if (survivors.length > 0 && dungeon.special === 'xisui_pill' && Math.random() < 0.35) {
        this.run.pills.xisui = (this.run.pills.xisui || 0) + 1;
        extraNotes.push('在遗址丹匣中拾得完整【洗髓丹】×1');
      }

      if (survivors.length > 0 && dungeon.special === 'rescue_genius' && Math.random() < 0.30) {
        const rareRoots = DATA.ROOTS.filter(r => RARITY_ORDER.indexOf(r.rarity) >= RARITY_ORDER.indexOf('异变'));
        const resc = this.createDisciple({
          forcedRank: 'inner',
          forcedRealm: Math.min(this.run.master.realmIdx, 12),
          forcedRoot: pickRandom(rareRoots).id
        });
        this.run.disciples.push(resc);
        this.run.stats.recruitedTotal += 1;
        this.run.yearStats.recruited += 1;
        extraNotes.push(`救出隐世异变灵根修士「${resc.name}」并愿归附我宗内门`);
      }

      const casualtyText = fallen.length > 0 ? `不幸折损：${fallen.map(f => f.name).join('、')}。` : '全员平安凯旋！';
      const lootText = survivors.length > 0
        ? `带回灵石 +${stonesGain}、灵草 +${herbsGain}${extraNotes.length ? '；' + extraNotes.join('，') : ''}。`
        : '全军覆没，颗粒无收。';

      this.postMessage('expedition', {
        sender: survivors[0] ? survivors[0].name : '秘境残讯',
        role: `${dungeon.name}战报`,
        avatarTone: fallen.length > 0 ? 'av-danger' : 'av-green',
        avatarImg: survivors[0] ? this.portraitOf(survivors[0]) : null,
        image: DATA.ASSETS.dungeons[dungeon.id],
        text: `「${dungeon.name}」探险结束！${casualtyText}${lootText}`
      });

      if (survivors.length > 0 && Math.random() < (dungeon.treasureChance + luckBonus)) {
        const treasure = this.clone(pickRandom(DATA.TREASURES));
        const finder = survivors[0];
        this.postMessage('expedition', {
          type: 'approval',
          sender: finder.name,
          role: '秘境重宝',
          avatarTone: 'av-amber',
          avatarImg: this.portraitOf(finder),
          image: DATA.ASSETS.dungeons[dungeon.id],
          text: `掌门！队伍在「${dungeon.name}」深处掘出奇珍【${treasure.name}】（战力+${treasure.power}，曝光+${treasure.exposure}），请定夺归属！`,
          approval: {
            id: uid('app'),
            kind: 'loot',
            title: `秘境重宝【${treasure.name}】归属审批`,
            payload: { finderId: finder.id, finderName: finder.name, treasure },
            resolved: false,
            resolutionText: '',
            actions: [
              { id: 'keep', label: '充公入库（归掌门掌控）', style: 'primary' },
              { id: 'reward', label: '赏赐立功弟子（忠+18，修为暴涨）', style: 'ghost' },
              { id: 'pool', label: `折价放入大比奖池 (+${Math.round(treasure.value * 0.8)}灵石)`, style: 'amber' }
            ]
          }
        });
      }

      this.checkGoals();
    }

    // Intrigue, Coup & Ultimatum
    triggerIntrigueEvent(plotter) {
      const lawElder = this.getElder('law');
      const victims = this.run.disciples.filter(d => d.id !== plotter.id && d.job !== 'expedition');
      const targetMaster = plotter.loyalty < 42 && Math.random() < 0.45;
      const victim = !targetMaster && victims.length ? pickRandom(victims) : null;
      if (!targetMaster && !victim) return;

      if (lawElder && lawElder.traits.includes('treacherous') && Math.random() < 0.45) {
        const innocent = this.run.disciples.find(d => d.id !== lawElder.id && d.traits.includes('loyal_heart'));
        if (innocent) {
          this.postMessage('secret', {
            type: 'approval',
            sender: `${lawElder.name}（执法长老）`,
            role: '内审密报',
            avatarTone: 'av-purple',
            avatarImg: this.portraitOf(lawElder),
            image: DATA.ASSETS.scenes.coup,
            text: `掌门急阅！属下截获密信，忠心耿耿的「${innocent.name}」疑似与外敌勾结！（注：执法长老性格笑里藏刀，此情报真伪难辨）`,
            approval: {
              id: uid('app'),
              kind: 'intrigue_frame',
              title: `执法长老呈报：涉嫌通敌案`,
              urgent: true,
              payload: { reporterId: lawElder.id, targetId: innocent.id, isFramed: true },
              resolved: false,
              resolutionText: '',
              actions: [
                { id: 'punish_target', label: `宁可错杀：废除${innocent.name}并逐出`, style: 'danger' },
                { id: 'investigate', label: '明察秋毫：反查执法长老 (-25灵石)', style: 'primary' },
                { id: 'ignore', label: '压下此事，不予追究', style: 'ghost' }
              ]
            }
          });
          this.run.speed = 0;
          return;
        }
      }

      const interceptChance = lawElder && !lawElder.traits.includes('treacherous')
        ? clamp(0.45 + lawElder.loyalty * 0.004 + (lawElder.traits.includes('hate_evil') ? 0.2 : 0) - (plotter.constId === 'ghost_shadow' ? 0.25 : 0), 0.2, 0.92)
        : 0.22;

      if (Math.random() < interceptChance) {
        const targetLabel = targetMaster ? '掌门茶水' : `同门「${victim.name}」丹药`;
        this.postMessage('secret', {
          type: 'approval',
          sender: lawElder ? `${lawElder.name}（执法长老）` : '匿名暗桩',
          role: '紧急密报',
          avatarTone: 'av-danger',
          avatarImg: lawElder ? this.portraitOf(lawElder) : null,
          image: DATA.ASSETS.scenes.coup,
          text: `掌门慎行！昨夜发现「${plotter.name}」鬼鬼祟祟往${targetLabel}中掺入散功蚀骨散，人赃并获！请问如何处置？`,
          approval: {
            id: uid('app'),
            kind: 'intrigue_plot',
            title: `截获暗杀阴谋：${plotter.name}`,
            urgent: true,
            payload: { plotterId: plotter.id, victimId: victim ? victim.id : null, targetMaster },
            resolved: false,
            resolutionText: '',
            actions: [
              { id: 'execute', label: '清理门户：当众处决立威', style: 'danger' },
              { id: 'demote_mine', label: '贬为杂役挖矿（忠-25）', style: 'amber' },
              { id: 'blackmail', label: '私下敲诈封口 (+60灵石，留隐患)', style: 'ghost' }
            ]
          }
        });
        this.run.speed = 0;
      } else {
        if (targetMaster) {
          if (this.hasMasterConst('poison_immune')) {
            this.postMessage('secret', {
              sender: '系统护体',
              role: '暗算失败',
              avatarTone: 'av-green',
              text: `「${plotter.name}」暗中对你下毒，但你身具【万毒不侵体】安然无恙，顺手将其废黜逐出宗门！`
            });
            this.triggerDefection(plotter, '行刺掌门败露');
          } else if (this.getMasterPower() > this.getDisciplePower(plotter) * 1.4) {
            this.postMessage('secret', {
              sender: '宗门警报',
              role: '遇刺重伤',
              avatarTone: 'av-danger',
              text: `「${plotter.name}」趁你闭关之际偷袭暗算！幸亏你修为深厚勉强击退叛徒（修为受损），叛徒已连夜逃亡！`
            });
            this.run.master.exp = Math.max(0, Math.round(this.run.master.exp * 0.4));
            this.triggerDefection(plotter, '刺杀掌门未遂逃亡');
          } else {
            this.endRun(`遭阴狠弟子「${plotter.name}」在丹药中下剧毒暗算，一代掌门就此陨落。`, 'assassinated');
          }
        } else if (victim) {
          const victimImmune = victim.constId === 'vajra_body' || victim.constId === 'pure_yang' || victim.constId === 'poison_calamity';
          if (victimImmune) {
            this.postMessage('secret', {
              sender: '宗门密报',
              role: '同门火并',
              avatarImg: this.portraitOf(victim),
              text: `「${plotter.name}」企图暗算「${victim.name}」，不料对方体质硬朗反遭重创，二人结下死仇！`
            });
            plotter.loyalty = clamp(plotter.loyalty - 15, 0, 100);
            victim.lastNote = `遭${plotter.name}偷袭未遂，对其恨之入骨。`;
          } else {
            this.removeDisciple(victim.id);
            plotter.ambition = clamp(plotter.ambition + 12, 0, 100);
            this.postMessage('sect', {
              type: 'system',
              text: `【惨案】「${victim.name}」在后山离奇暴毙，执法堂怀疑系同门暗算，却苦无实证（实为${plotter.name}所为）。`
            });
          }
        }
      }
    }

    triggerCoupEvent(usurper) {
      const followers = this.run.disciples.filter(d => d.id !== usurper.id && d.loyalty < 45 && !d.traits.includes('loyal_heart'));
      this.postMessage('sect', {
        type: 'approval',
        sender: `${usurper.name}（${DATA.RANKS[usurper.rank].name}）`,
        role: '政变逼宫',
        avatarTone: 'av-danger',
        avatarImg: this.portraitOf(usurper),
        image: DATA.ASSETS.scenes.coup,
        text: `【联名弹劾掌门紧急通知】掌门德不配位、修为浅薄！我已联合 ${followers.length} 名同门请掌门退位让贤，由我执掌大局！`,
        approval: {
          id: uid('app'),
          kind: 'coup',
          title: `宗门政变：${usurper.name} 逼宫夺权`,
          urgent: true,
          payload: { usurperId: usurper.id, followerIds: followers.map(f => f.id) },
          resolved: false,
          resolutionText: '',
          actions: [
            { id: 'crush', label: '血腥镇压（掌门与忠心弟子联手平叛）', style: 'danger' },
            { id: 'talisman', label: `祭出九霄神雷符秒杀叛首 (剩${this.run.talismans}张)`, style: 'primary' },
            { id: 'concede', label: '体面退位（主动兵解进入轮回结算）', style: 'ghost' }
          ]
        }
      });
      this.run.speed = 0;
    }

    triggerExternalUltimatum(sect) {
      sect.warCooldown = 10;
      const tribute = Math.max(80, Math.round(this.run.stones * 0.45));
      const lootTreasure = this.run.treasures.length > 0 ? this.run.treasures[0] : null;
      this.postMessage('diplomacy', {
        type: 'approval',
        sender: `${sect.name}·外事长老`,
        role: sect.style,
        avatarTone: 'av-danger',
        avatarImg: DATA.ASSETS.sects[sect.id],
        image: DATA.ASSETS.scenes.war,
        text: lootTreasure
          ? `【外联部红头通牒】贵宗近日宝光冲天，区区小派岂能守住「${lootTreasure.name}」？限三息内交出重宝或俯首称臣，否则踏平山门！`
          : `【外联部红头通牒】我「${sect.name}」素来护佑青州安宁，贵宗灵脉肥沃，请即刻上贡 ${tribute} 灵石或并入我宗成为附属！`,
        approval: {
          id: uid('app'),
          kind: 'ultimatum',
          title: `强敌压境：${sect.name} 发来通牒`,
          urgent: true,
          payload: { sectId: sect.id, tribute, treasureId: lootTreasure ? lootTreasure.id : null },
          resolved: false,
          resolutionText: '',
          actions: [
            { id: 'war', label: `硬刚开战 (敌战力约 ${sect.power})`, style: 'danger' },
            { id: 'pay', label: lootTreasure ? `忍痛献出【${lootTreasure.name}】消灾` : `破财消灾 (-${tribute}灵石)`, style: 'amber' },
            { id: 'vassal', label: '战略投降成为附属（每旬交25%贡品，卧薪尝胆）', style: 'ghost' },
            { id: 'redirect', label: '万宝楼贿赂：祸水东引 (-110灵石)', style: 'primary' }
          ]
        }
      });
      this.run.speed = 0;
    }

    triggerDefection(disciple, reason) {
      const removed = this.removeDisciple(disciple.id);
      if (!removed) return;

      const stolenStones = Math.min(this.run.stones, randInt(15, 65));
      this.run.stones -= stolenStones;

      const patrons = this.run.sects.filter(s => s.id === 'xuesha' || s.id === 'heifeng' || s.id === 'tianjian');
      const patron = pickRandom(patrons);

      const fug = {
        id: disciple.id,
        name: disciple.name,
        power: Math.round(this.getDisciplePower(disciple) * 1.35 + 120),
        patronId: patron.id,
        patronName: patron.name,
        countdown: randInt(10, 22),
        reason
      };
      this.run.fugitives.push(fug);

      this.postMessage('sect', {
        type: 'system',
        text: `“${disciple.name}”已退出群聊（${reason}，顺手卷走了 ${stolenStones} 灵石，切记小心其日后杀回）！`
      });
    }

    // Resolve Approval Cards
    resolveApproval(channelId, msgId, actionId, extra) {
      const ch = this.run.channels[channelId];
      if (!ch) return;
      const msg = ch.messages.find(m => m.id === msgId);
      if (!msg || !msg.approval || msg.approval.resolved) return;

      const app = msg.approval;
      const p = app.payload || {};

      if (app.kind === 'recruit') {
        const candIdx = extra && extra.candidateIndex;
        const assignRank = (extra && extra.rank) || 'outer';
        if (actionId === 'reject_all') {
          app.resolved = true;
          app.resolutionText = '已结束本批招新。';
        } else if (actionId === 'hire_one' && p.candidates && p.candidates[candIdx]) {
          const cand = p.candidates[candIdx];
          if (cand._hired) return;
          cand._hired = true;
          cand.rank = assignRank;
          cand.job = assignRank === 'servant' ? 'mining' : 'cultivate';
          this.run.disciples.push(cand);
          this.run.stats.recruitedTotal += 1;
          this.run.yearStats.recruited += 1;
          this.postMessage('sect', {
            type: 'system',
            text: `欢迎新同门「${cand.name}」（${this.getRoot(cand.rootId).name} / ${this.getConst(cand.constId).name}）入职【${DATA.RANKS[assignRank].name}】！`
          });
          if (p.candidates.every(c => c._hired)) {
            app.resolved = true;
            app.resolutionText = '本期候选弟子已全部录用。';
          }
        }
      } else if (app.kind === 'encounter') {
        const event = DATA.ENCOUNTERS.find(e => e.id === p.eventId);
        const choice = event && event.choices.find(c => c.id === actionId);
        if (!choice) return { ok: false, msg: '无效奇遇抉择' };
        const reqEff = choice.effect || {};
        if (typeof reqEff.stones === 'number' && reqEff.stones < 0 && this.run.stones < Math.abs(reqEff.stones)) {
          return { ok: false, msg: `灵石不足 ${Math.abs(reqEff.stones)}，无法选择此项！` };
        }
        if (typeof reqEff.herbs === 'number' && reqEff.herbs < 0 && this.run.herbs < Math.abs(reqEff.herbs)) {
          return { ok: false, msg: `灵草不足 ${Math.abs(reqEff.herbs)}，无法选择此项！` };
        }
        if (reqEff.sellTreasure && (!this.run.treasures || this.run.treasures.length === 0)) {
          return { ok: false, msg: '镇宗宝库中暂无可拍卖古宝，无法交割！' };
        }
        const success = typeof choice.chance === 'number' ? Math.random() < choice.chance : true;
        if (success) {
          this.applyEncounterEffect(choice.effect);
          app.resolved = true;
          app.resolutionText = choice.ok;
        } else {
          this.applyEncounterEffect(choice.fail);
          app.resolved = true;
          app.resolutionText = choice.failText || choice.ok;
        }
      } else if (app.kind === 'loot') {
        const t = p.treasure;
        const finder = this.run.disciples.find(d => d.id === p.finderId);
        if (actionId === 'keep') {
          this.run.treasures.push(t);
          if (finder) finder.loyalty = clamp(finder.loyalty - 8, 0, 100);
          app.resolved = true;
          app.resolutionText = `掌门已将【${t.name}】收入镇宗宝库。`;
        } else if (actionId === 'reward') {
          if (finder) {
            finder.loyalty = clamp(finder.loyalty + 18, 0, 100);
            finder.exp += Math.round(this.getRealm(finder.realmIdx).reqExp * 0.65);
            finder.lastNote = `获掌门赏赐【${t.name}】，感恩戴德。`;
          }
          app.resolved = true;
          app.resolutionText = `已将【${t.name}】赐予立功弟子 ${p.finderName}。`;
        } else if (actionId === 'pool') {
          const add = Math.round(t.value * 0.8);
          this.run.tournamentPool += add;
          app.resolved = true;
          app.resolutionText = `已折价 ${add} 灵石注入下次宗门大比奖池。`;
        }
      } else if (app.kind === 'intrigue_frame') {
        const target = this.run.disciples.find(d => d.id === p.targetId);
        const reporter = this.run.disciples.find(d => d.id === p.reporterId);
        if (actionId === 'punish_target' && target) {
          this.triggerDefection(target, '遭执法长老诬陷而被冤枉逐出');
          for (const d of this.run.disciples) {
            if (d.traits.includes('righteous') || d.traits.includes('hate_evil')) {
              d.loyalty = clamp(d.loyalty - 15, 0, 100);
            }
          }
          app.resolved = true;
          app.resolutionText = `已将${target.name}逐出山门（忠良寒心，实乃冤案）。`;
        } else if (actionId === 'investigate') {
          if (this.run.stones < 25) return;
          this.run.stones -= 25;
          if (reporter) {
            reporter.elderRole = null;
            reporter.rank = 'outer';
            reporter.loyalty = clamp(reporter.loyalty - 25, 0, 100);
          }
          if (target) target.loyalty = clamp(target.loyalty + 15, 0, 100);
          app.resolved = true;
          app.resolutionText = `明察秋毫！查明系执法长老栽赃陷害，已将其罢免降职！`;
        } else {
          app.resolved = true;
          app.resolutionText = `掌门按兵不动，暂未深究。`;
        }
      } else if (app.kind === 'intrigue_plot') {
        const plotter = this.run.disciples.find(d => d.id === p.plotterId);
        this.run.stats.assassinationsStopped += 1;
        if (actionId === 'execute') {
          if (plotter) this.removeDisciple(plotter.id);
          app.resolved = true;
          app.resolutionText = `已将逆徒当众正法，全宗震慑！`;
        } else if (actionId === 'demote_mine') {
          if (plotter) {
            plotter.rank = 'servant';
            plotter.elderRole = null;
            plotter.job = 'mining';
            plotter.loyalty = clamp(plotter.loyalty - 25, 0, 100);
          }
          app.resolved = true;
          app.resolutionText = `已废除职务，贬去后山矿脉戴罪立功。`;
        } else if (actionId === 'blackmail') {
          this.run.stones += 60;
          if (plotter) plotter.ambition = clamp(plotter.ambition + 15, 0, 100);
          app.resolved = true;
          app.resolutionText = `私下敲诈了60灵石并压下此事（隐患犹存）。`;
        }
      } else if (app.kind === 'coup') {
        const usurper = this.run.disciples.find(d => d.id === p.usurperId);
        if (actionId === 'concede') {
          app.resolved = true;
          app.resolutionText = '掌门选择体面退位。';
          this.endRun(`面对门下权臣「${usurper ? usurper.name : '逆贼'}」逼宫，选择退位让贤、兵解重修。`, 'coup_concede');
          return;
        } else if (actionId === 'talisman') {
          if (this.run.talismans <= 0) return;
          this.run.talismans -= 1;
          if (usurper) this.removeDisciple(usurper.id);
          this.run.stats.coupsSurvived += 1;
          this.run.yearStats.wars += 1;
          for (const d of this.run.disciples) d.loyalty = clamp(d.loyalty + 10, 0, 100);
          app.resolved = true;
          app.resolutionText = `九霄神雷从天而降！逆首当场灰飞烟灭，全宗跪服。`;
        } else if (actionId === 'crush') {
          const rebelIds = new Set([p.usurperId, ...(p.followerIds || [])]);
          let rebelPower = 0;
          let loyalPower = this.getMasterPower();
          for (const d of this.run.disciples) {
            if (rebelIds.has(d.id)) rebelPower += this.getDisciplePower(d);
            else if (d.loyalty >= 55) loyalPower += this.getDisciplePower(d);
          }
          if (loyalPower >= rebelPower) {
            for (const rid of rebelIds) this.removeDisciple(rid);
            this.run.stats.coupsSurvived += 1;
            this.run.yearStats.wars += 1;
            app.resolved = true;
            app.resolutionText = `平叛成功！护宗班底（战力${loyalPower}）击溃叛军（战力${rebelPower}），清洗了叛党。`;
          } else {
            app.resolved = true;
            app.resolutionText = `平叛失败！叛军实力碾压护宗力量。`;
            this.endRun(`门下政变爆发，护宗战力（${loyalPower}）不敌叛党（${rebelPower}），宗门易主。`, 'coup_lost');
            return;
          }
        }
      } else if (app.kind === 'ultimatum') {
        const sect = this.run.sects.find(s => s.id === p.sectId);
        if (!sect) { app.resolved = true; return; }
        if (actionId === 'war') {
          app.resolved = true;
          app.resolutionText = `已回绝通牒，开启护山大战！`;
          this.startWar(sect.id, 'defend');
        } else if (actionId === 'pay') {
          if (p.treasureId) {
            const tIdx = this.run.treasures.findIndex(t => t.id === p.treasureId);
            if (tIdx !== -1) this.run.treasures.splice(tIdx, 1);
            app.resolved = true;
            app.resolutionText = `已忍痛交出重宝换取暂时安宁。`;
          } else {
            if (this.run.stones < p.tribute) return;
            this.run.stones -= p.tribute;
            app.resolved = true;
            app.resolutionText = `已缴纳 ${p.tribute} 灵石破财消灾。`;
          }
          for (const d of this.run.disciples) {
            if (d.traits.includes('hate_evil') || d.traits.includes('battle_maniac')) {
              d.loyalty = clamp(d.loyalty - 10, 0, 100);
            }
          }
        } else if (actionId === 'vassal') {
          this.becomeVassal(sect.id);
          app.resolved = true;
          app.resolutionText = `已签署附属协议，暂居「${sect.name}」麾下卧薪尝胆。`;
        } else if (actionId === 'redirect') {
          if (this.run.stones < 110) return;
          this.run.stones -= 110;
          sect.attitude += 10;
          app.resolved = true;
          app.resolutionText = `花费110灵石托万宝楼放出假风声，成功将祸水引往别处！`;
        }
      } else if (app.kind === 'fugitive_revenge') {
        const fug = p.fugitive;
        if (actionId === 'fight') {
          app.resolved = true;
          app.resolutionText = `迎战叛徒 ${fug.name}！`;
          this.startWar(fug.patronId, 'fugitive', fug);
        } else if (actionId === 'bribe') {
          const cost = Math.max(80, Math.round(this.run.stones * 0.35));
          if (this.run.stones < cost) return;
          this.run.stones -= cost;
          app.resolved = true;
          app.resolutionText = `破财 ${cost} 灵石买平安，叛徒冷笑离去。`;
        }
      } else if (app.kind === 'tournament_prompt') {
        const costMap = { t_cheap: 0, t_normal: 60, t_rich: 180 };
        const tierMap = { t_cheap: 'low', t_normal: 'normal', t_rich: 'rich' };
        const cost = costMap[actionId] || 0;
        if (this.run.stones < cost) return;
        const res = this.startTournament(tierMap[actionId] || 'low');
        if (!res.ok) return;
        this.run.stones -= cost;
        app.resolved = true;
        app.resolutionText = `已批复开启大比（投入奖池 ${cost} 灵石）。`;
      }

      this.checkGoals();
      this.save();
      this.emit();
    }

    // Master cultivation & Tribulation
    masterCultivate() {
      const m = this.run.master;
      const r = this.getRealm(m.realmIdx);
      if (this.run.stones < 20) return false;
      this.run.stones -= 20;
      const gain = Math.round((28 + r.tier * 16) * this.getShopRoot().cultMult);
      m.exp += gain;
      this.postMessage('sect', { type: 'system', text: `掌门消耗 20 灵石闭关吐纳，修为精进 +${gain}。` });
      this.save();
      this.emit();
      return true;
    }

    masterBreakthrough() {
      const m = this.run.master;
      const r = this.getRealm(m.realmIdx);
      const nextR = DATA.REALMS[m.realmIdx + 1];
      if (!nextR) return { ok: false, msg: '已达飞升极限' };
      if (m.exp < r.reqExp || this.run.stones < r.breakCost) return { ok: false, msg: '修为或灵石不足' };

      // Crossing major tier >= 2 triggers Tribulation
      if (nextR.tier > r.tier && nextR.tier >= 2) {
        this.run.stones -= r.breakCost;
        const huzhenLvl = this.getBuildingLevel('huzhen');
        const rootMult = this.getShopRoot().powerMult;
        const bonus = (rootMult - 1) * 0.30 + 0.03 * huzhenLvl + (m.pillBonus || 0);
        const name = TRIBULATION_NAMES[nextR.tier] || '破境天劫';
        this.run.activeTribulation = {
          toIdx: m.realmIdx + 1,
          toName: nextR.name,
          tier: nextR.tier,
          name,
          baseChance: TRIBULATION_BASE[nextR.tier] || 0.50,
          bonus,
          usedTalisman: false,
          usedPill: false,
          logs: [`劫云汇聚山巅！【${name}】即将降临，突破目标：${nextR.name}。`],
          finished: false,
          success: false
        };
        this.run.speed = 0;
        this.save();
        this.emit();
        return { ok: true, msg: `${name}降临！` };
      }

      // Minor realm direct breakthrough
      this.run.stones -= r.breakCost;
      m.exp -= r.reqExp;
      m.realmIdx += 1;
      this.run.yearStats.masterBreaks += 1;
      const nr = this.getRealm(m.realmIdx);
      if (m.realmIdx > this.run.stats.peakRealmIdx) this.run.stats.peakRealmIdx = m.realmIdx;
      this.postMessage('sect', {
        sender: '宗门天鼓',
        role: '境界突破',
        avatarTone: 'av-amber',
        text: `【震动宗门】掌门闭关破境成功，踏入【${nr.name}】！威压笼罩百里，全宗人心大振！`
      });
      for (const d of this.run.disciples) {
        d.loyalty = clamp(d.loyalty + 6, 0, 100);
      }
      this.checkGoals();
      this.save();
      this.emit();
      return { ok: true, msg: `突破至 ${nr.name}` };
    }

    tribulationAction(cmd) {
      const trib = this.run.activeTribulation;
      if (!trib || trib.finished) return { ok: false };

      if (cmd === 'talisman') {
        if (trib.usedTalisman || this.run.talismans <= 0) return { ok: false, msg: '无可用神雷符' };
        this.run.talismans -= 1;
        trib.usedTalisman = true;
        trib.bonus += 0.20;
        trib.logs.push(`祭出【九霄神雷符】以雷抗雷！渡劫成功率 +20%。`);
      } else if (cmd === 'pill') {
        if (trib.usedPill || (this.run.pills.due || 0) <= 0) return { ok: false, msg: '无可用渡厄丹' };
        this.run.pills.due -= 1;
        trib.usedPill = true;
        trib.bonus += 0.35;
        trib.logs.push(`吞服护道奇丹【渡厄丹】！渡劫成功率 +35%。`);
      } else if (cmd === 'endure') {
        const rate = clamp(trib.baseChance + trib.bonus, 0.05, 0.97);
        const pctStr = Math.round(rate * 100);
        const success = Math.random() < rate;
        trib.finished = true;
        trib.success = success;

        const m = this.run.master;
        const curRealm = this.getRealm(m.realmIdx);
        const targetRealm = this.getRealm(trib.toIdx);

        if (success) {
          m.exp = Math.max(0, m.exp - curRealm.reqExp);
          m.realmIdx = trib.toIdx;
          m.pillBonus = 0;
          this.run.yearStats.masterBreaks += 1;
          if (m.realmIdx > this.run.stats.peakRealmIdx) this.run.stats.peakRealmIdx = m.realmIdx;
          for (const d of this.run.disciples) d.loyalty = clamp(d.loyalty + 6, 0, 100);
          trib.logs.push(`【渡劫成功！】（成功率 ${pctStr}%）天劫散去、紫气东来，掌门正式踏入【${targetRealm.name}】！`);
          this.postMessage('sect', {
            sender: '宗门天鼓',
            role: '渡劫飞跃',
            avatarTone: 'av-amber',
            image: DATA.ASSETS.scenes.tribulation,
            text: `【惊世异象】掌门硬抗【${trib.name}】成功破境至【${targetRealm.name}】，全宗忠诚大涨！`
          });
          if (targetRealm.id === 'feisheng') {
            this.run.activeTribulation = null;
            this.endRun('掌门渡过九重飞升天劫，功德圆满、白日飞升仙界！', 'ascended');
            return { ok: true };
          }
        } else {
          m.exp = Math.round(curRealm.reqExp * 0.30);
          m.age += 3 * trib.tier;
          trib.logs.push(`【渡劫受挫！】（成功率 ${pctStr}%）雷威余波震伤道基，修为跌至三成，寿元折损 ${3 * trib.tier} 年！`);
          this.postMessage('sect', {
            type: 'system',
            text: `掌门冲击【${targetRealm.name}】渡劫受挫重伤退关，仍需重新积蓄灵力。`
          });
          if (targetRealm.id === 'feisheng' && Math.random() < 0.5) {
            this.run.activeTribulation = null;
            this.endRun('冲击飞升天劫时道基崩碎，遗憾陨落于九天雷海之中。', 'tribulation');
            return { ok: true };
          }
        }
        this.checkGoals();
      }

      this.save();
      this.emit();
      return { ok: true };
    }

    closeTribulation() {
      if (this.run.activeTribulation && this.run.activeTribulation.finished) {
        this.run.activeTribulation = null;
        this.save();
        this.emit();
      }
    }

    preachToSect() {
      if (this.run.stones < 30) return false;
      this.run.stones -= 30;
      for (const d of this.run.disciples) {
        if (d.job !== 'expedition') {
          d.exp += 18 + this.getRealm(this.run.master.realmIdx).tier * 8;
        }
        d.loyalty = clamp(d.loyalty + 5, 0, 100);
      }
      this.postMessage('sect', {
        sender: '掌门',
        role: '群公告',
        text: `今日于大殿开坛讲道，望众弟子好生体悟（在宗弟子修为大进、全体忠诚+5）。`
      });
      this.save();
      this.emit();
      return true;
    }

    hostFeast() {
      if (this.run.stones < 50) return false;
      this.run.stones -= 50;
      for (const d of this.run.disciples) {
        d.loyalty = clamp(d.loyalty + 14, 0, 100);
      }
      this.postMessage('sect', {
        sender: '掌门',
        role: '宗门团建',
        avatarTone: 'av-green',
        text: `灵膳堂加餐！赏下灵酒灵果犒劳全宗上下（全体忠诚+14）。`
      });
      this.save();
      this.emit();
      return true;
    }

    setGreedRatio(val) {
      this.run.greedRatio = clamp(Number(val) || 35, 10, 80);
      this.save();
      this.emit();
    }

    // Disciple management
    setDiscipleRank(id, newRank, elderRole) {
      const d = this.run.disciples.find(x => x.id === id);
      if (!d) return { ok: false, msg: '未找到弟子' };

      if (newRank === 'true') {
        const count = this.run.disciples.filter(x => x.rank === 'true' && x.id !== id).length;
        if (count >= DATA.RANKS.true.max) return { ok: false, msg: '真传弟子限额 3 人，请先调整他人职位' };
      }
      if (newRank === 'elder') {
        const count = this.run.disciples.filter(x => x.rank === 'elder' && x.id !== id).length;
        if (count >= DATA.RANKS.elder.max) return { ok: false, msg: '宗门长老限额 3 人' };
        const role = elderRole || 'law';
        const conflict = this.run.disciples.find(x => x.rank === 'elder' && x.elderRole === role && x.id !== id);
        if (conflict) conflict.elderRole = null;
        d.elderRole = role;
      } else {
        d.elderRole = null;
      }

      const oldOrder = DATA.RANKS[d.rank].order;
      const newOrder = DATA.RANKS[newRank].order;
      d.rank = newRank;
      if (d.job !== 'expedition') {
        if (newRank === 'servant') d.job = 'mining';
        else if (d.job === 'mining' && newOrder >= 3) d.job = 'cultivate';
      }

      if (newOrder > oldOrder) {
        d.loyalty = clamp(d.loyalty + 12, 0, 100);
        d.lastNote = `获提拔为${DATA.RANKS[newRank].name}。`;
      } else if (newOrder < oldOrder) {
        d.loyalty = clamp(d.loyalty - (d.traits.includes('vengeful') ? 26 : 16), 0, 100);
        d.lastNote = `被贬为${DATA.RANKS[newRank].name}，心怀芥蒂。`;
      }

      this.save();
      this.emit();
      return { ok: true };
    }

    setDiscipleJob(id, job) {
      const d = this.run.disciples.find(x => x.id === id);
      if (!d || d.job === 'expedition' || d.job === 'marching' || d.job === 'spy') return;
      d.job = job;
      this.save();
      this.emit();
    }

    rewardDisciple(id) {
      const d = this.run.disciples.find(x => x.id === id);
      if (!d || this.run.stones < 25) return false;
      this.run.stones -= 25;
      d.loyalty = clamp(d.loyalty + 16, 0, 100);
      d.exp += 22;
      d.lastNote = '获掌门单独开小灶赏赐灵石。';
      this.save();
      this.emit();
      return true;
    }

    expelDisciple(id) {
      const d = this.run.disciples.find(x => x.id === id);
      if (!d) return;
      this.triggerDefection(d, '被掌门强制辞退清理出宗');
      this.save();
      this.emit();
    }

    // Tournament Bracket System (once per year)
    startTournament(tier) {
      const curYear = this.currentYear();
      if (this.run.lastTournamentYear === curYear) {
        return { ok: false, msg: `第 ${curYear} 年宗门大比已举办过，请待明年再战` };
      }

      const poolDisciples = this.run.disciples.filter(d => d.job !== 'expedition');
      if (poolDisciples.length < 3) {
        return { ok: false, msg: '至少需要 3 名在宗空闲弟子才能举办大比' };
      }

      this.run.lastTournamentYear = curYear;
      const poolBonus = this.run.tournamentPool;
      this.run.tournamentPool = 0;
      this.run.stats.tournamentsHeld += 1;

      const contestants = poolDisciples.map(d => {
        const base = this.getDisciplePower(d);
        return {
          id: d.id,
          name: d.name,
          rank: d.rank,
          portrait: this.portraitOf(d),
          basePower: base,
          constId: d.constId,
          traits: d.traits.slice(),
          score: base
        };
      }).sort((a, b) => b.basePower - a.basePower);

      // Pad to next power of 2 for knockout bracket
      let size = 1;
      while (size < contestants.length) size *= 2;
      const seeds = contestants.slice();
      while (seeds.length < size) seeds.push(null);

      let currentRound = [];
      for (let i = 0; i < size / 2; i++) {
        currentRound.push([seeds[i], seeds[size - 1 - i]]);
      }

      const rounds = [];
      let firstRoundLosers = [];
      let semiLosers = [];
      let runnerUp = null;
      let champion = null;

      const calcMatchScore = (c) => {
        let mod = 0.75 + Math.random() * 0.50;
        if (c.constId === 'underdog_fate') mod += 0.30;
        if (c.traits.includes('battle_maniac')) mod += 0.14;
        if (c.traits.includes('slacker')) mod -= 0.15;
        return Math.round(c.basePower * mod);
      };

      let roundIdx = 0;
      while (currentRound.length > 0) {
        const totalInRound = currentRound.length * 2;
        const roundName = totalInRound === 2 ? '决赛'
          : (totalInRound === 4 ? '半决赛'
          : (totalInRound === 8 ? '八强赛' : '初赛'));

        const matches = [];
        const winners = [];

        for (const [a, b] of currentRound) {
          if (!b) {
            matches.push({ a, b: null, winner: a, upset: false, line: `${a.name} 种子轮空，直接晋级！` });
            winners.push(a);
            continue;
          }
          const scoreA = calcMatchScore(a);
          const scoreB = calcMatchScore(b);
          const winner = scoreA >= scoreB ? a : b;
          const loser = winner === a ? b : a;
          winner.score = Math.max(winner.score, winner === a ? scoreA : scoreB);
          loser.score = winner === a ? scoreB : scoreA;

          const upset = winner.basePower < loser.basePower;
          const tpl = pickRandom(MATCH_FLAVOR);
          const line = (upset ? '【爆冷】' : '') + tpl(winner.name, loser.name);

          matches.push({ a, b, winner, loser, upset, line });
          winners.push(winner);

          if (roundIdx === 0) firstRoundLosers.push(loser);
          if (totalInRound === 4) semiLosers.push(loser);
          if (totalInRound === 2) {
            champion = winner;
            runnerUp = loser;
          }
        }

        rounds.push({ name: roundName, matches });
        if (winners.length <= 1) {
          if (!champion) champion = winners[0];
          break;
        }
        const nextPairs = [];
        for (let i = 0; i < winners.length; i += 2) {
          nextPairs.push([winners[i], winners[i + 1] || null]);
        }
        currentRound = nextPairs;
        roundIdx++;
      }

      if (!runnerUp) runnerUp = contestants[1] || champion;
      const third = semiLosers.length
        ? semiLosers.slice().sort((a, b) => b.score - a.score)[0]
        : (contestants[2] || runnerUp);
      const loser = firstRoundLosers.length
        ? firstRoundLosers.slice().sort((a, b) => a.score - b.score)[0]
        : contestants[contestants.length - 1];

      const logs = [];
      logs.push(`第 ${curYear} 年宗门大比开锣！共 ${contestants.length} 名弟子登台，额外奖池 ${poolBonus} 灵石。`);
      for (const rd of rounds) {
        for (const m of rd.matches) logs.push(`【${rd.name}】${m.line}`);
      }

      const prizeExp = tier === 'rich' ? 120 : (tier === 'normal' ? 65 : 30);
      const champDisc = this.run.disciples.find(d => d.id === champion.id);
      if (champDisc) {
        champDisc.exp += prizeExp + Math.round(poolBonus * 0.5);
        champDisc.contribution += 35;
      }

      if (tier === 'rich') {
        for (const c of contestants) {
          const d = this.run.disciples.find(x => x.id === c.id);
          if (d) d.loyalty = clamp(d.loyalty + (d.id === champion.id ? 10 : 3), 0, 100);
        }
      } else if (tier === 'low') {
        for (const c of contestants) {
          const d = this.run.disciples.find(x => x.id === c.id);
          if (d && (d.traits.includes('arrogant') || d.traits.includes('greedy'))) {
            d.loyalty = clamp(d.loyalty - 4, 0, 100);
          }
        }
      }

      this.run.activeTournament = {
        uid: uid('trn'),
        year: curYear,
        tier,
        poolBonus,
        contestants,
        rounds,
        champion,
        runnerUp,
        third,
        loser,
        logs,
        resolved: false
      };
      this.run.speed = 0;
      this.save();
      this.emit();
      return { ok: true };
    }

    resolveTournament(mode, riggedId) {
      const t = this.run.activeTournament;
      if (!t) return;
      const champ = this.run.disciples.find(d => d.id === t.champion.id);
      const loser = this.run.disciples.find(d => d.id === t.loser.id);

      if (mode === 'fair') {
        if (champ && DATA.RANKS[champ.rank].order < 4) {
          const trueCount = this.run.disciples.filter(d => d.rank === 'true').length;
          const targetRank = trueCount < DATA.RANKS.true.max ? 'true' : 'inner';
          this.setDiscipleRank(champ.id, targetRank);
        }
        if (loser && loser.id !== t.champion.id && loser.rank !== 'servant') {
          this.setDiscipleRank(loser.id, 'servant');
        }
        this.postMessage('sect', {
          type: 'system',
          text: `【大比结案】掌门按战绩公正封赏：冠军「${t.champion.name}」获晋升，末位「${t.loser.name}」调往矿脉历练。`
        });
      } else if (mode === 'rigged' && riggedId) {
        const favorite = this.run.disciples.find(d => d.id === riggedId);
        if (favorite) {
          const trueCount = this.run.disciples.filter(d => d.rank === 'true').length;
          if (trueCount < DATA.RANKS.true.max) this.setDiscipleRank(favorite.id, 'true');
          else this.setDiscipleRank(favorite.id, 'inner');
          favorite.loyalty = clamp(favorite.loyalty + 22, 0, 100);
        }
        for (const d of this.run.disciples) {
          if (d.id !== riggedId) {
            d.loyalty = clamp(d.loyalty - (d.traits.includes('hate_evil') ? 24 : 12), 0, 100);
          }
        }
        this.postMessage('sect', {
          type: 'system',
          text: `【黑幕风暴】掌门强行保送心腹「${favorite ? favorite.name : ''}」上位！全宗哗然，人心浮动！`
        });
        if (champ && champ.id !== riggedId && !champ.traits.includes('loyal_heart')) {
          this.triggerDefection(champ, '大比夺冠却遭黑幕夺走名额');
        }
      }

      this.run.activeTournament = null;
      this.save();
      this.emit();
    }

    // External Diplomacy & War
    becomeVassal(sectId) {
      this.run.overlordId = sectId;
      this.run.vassalSinceTick = this.run.tick;
      for (const s of this.run.sects) {
        if (s.id === sectId) s.relation = 'overlord';
        else if (s.relation === 'overlord') s.relation = 'neutral';
      }
      this.postMessage('diplomacy', {
        type: 'system',
        text: `宗门暂向「${this.run.sects.find(s => s.id === sectId).name}」称臣纳贡，每旬上交25%灵石，换取宗主国庇护。`
      });
      this.save();
      this.emit();
    }

    diplomacyAction(sectId, action) {
      const sect = this.run.sects.find(s => s.id === sectId);
      if (!sect) return { ok: false, msg: '目标宗门不存在' };

      if (action === 'gift') {
        if (this.run.stones < 80) return { ok: false, msg: '灵石不足 80' };
        this.run.stones -= 80;
        sect.attitude += 25;
        this.postMessage('diplomacy', { type: 'system', text: `向「${sect.name}」送出厚礼（-80灵石），对方态度好转。` });
      } else if (action === 'demand_vassal') {
        const myPower = this.getSectTotalPower();
        if (myPower >= sect.power * 1.25) {
          sect.relation = 'vassal';
          sect.attitude -= 20;
          this.run.stats.vassalsGained += 1;
          this.postMessage('diplomacy', {
            sender: `${sect.name}掌门`,
            role: '俯首称臣',
            avatarTone: 'av-green',
            avatarImg: DATA.ASSETS.sects[sect.id],
            text: `贵宗威震八方，我宗愿签下附属文书，此后每旬奉上岁贡灵石，但求保全道统！`
          });
        } else {
          sect.attitude -= 30;
          this.startWar(sect.id, 'attack');
          return { ok: true };
        }
      } else if (action === 'attack') {
        this.startWar(sect.id, 'attack');
        return { ok: true };
      } else if (action === 'rebel') {
        this.run.overlordId = null;
        sect.relation = 'neutral';
        this.run.stats.betrayedOverlord = true;
        this.startWar(sect.id, 'rebel');
        return { ok: true };
      }

      this.save();
      this.emit();
      return { ok: true };
    }

    startWar(sectId, kind, fugitive) {
      const sect = this.run.sects.find(s => s.id === sectId);
      const enemyName = kind === 'fugitive' && fugitive
        ? `叛徒 ${fugitive.name}（${fugitive.patronName}援军）`
        : (sect ? sect.name : '未知强敌');
      const enemyPower = kind === 'fugitive' && fugitive
        ? fugitive.power
        : (sect ? sect.power : 500);

      this.run.activeWar = {
        sectId,
        kind,
        enemyName,
        enemyMaxHp: enemyPower,
        enemyHp: enemyPower,
        myPower: this.getSectTotalPower(),
        round: 1,
        logs: [`战鼓擂响！我宗（总战力 ${this.getSectTotalPower()}）与「${enemyName}」（战力 ${enemyPower}）展开决战！`],
        finished: false,
        won: false
      };
      this.run.speed = 0;
      this.save();
      this.emit();
    }

    warAction(cmd) {
      const w = this.run.activeWar;
      if (!w || w.finished) return;

      const myPower = this.getSectTotalPower();
      w.myPower = myPower;

      if (cmd === 'talisman') {
        if (this.run.talismans <= 0) return;
        this.run.talismans -= 1;
        const dmg = Math.max(450, Math.round(w.enemyMaxHp * 0.48));
        w.enemyHp = Math.max(0, w.enemyHp - dmg);
        w.logs.push(`【底牌！】掌门祭出「九霄神雷符」，天雷滚滚炸掉敌军 ${dmg} 战力！`);
      } else if (cmd === 'surrender' && w.kind === 'defend') {
        this.becomeVassal(w.sectId);
        w.finished = true;
        w.won = false;
        w.logs.push(`掌门见势不妙选择开阵请降，沦为对方附属宗门，保全了门人。`);
        this.run.activeWar = null;
        this.save();
        this.emit();
        return;
      } else {
        const boost = cmd === 'master_charge' ? 1.25 : 1.0;
        const myDmg = Math.round((myPower * 0.38 + randInt(25, 90)) * boost);
        const enemyDmg = Math.round((w.enemyHp * 0.24 + randInt(15, 55)) * (w.kind === 'attack' ? 1.15 : 0.92));

        w.enemyHp = Math.max(0, w.enemyHp - myDmg);
        w.logs.push(`第${w.round}合：护山剑阵齐鸣，重创敌方 ${myDmg} 战力！`);

        if (w.enemyHp > 0) {
          this.run.arrayHp = Math.max(0, this.run.arrayHp - Math.round(enemyDmg * 0.08));
          w.logs.push(`敌宗猛攻护山大阵，大阵耐久降至 ${this.run.arrayHp}/${this.run.arrayMaxHp}。`);
          if (cmd === 'master_charge' && this.getMasterPower() < w.enemyMaxHp * 0.35 && Math.random() < 0.25) {
            w.logs.push(`掌门孤军深入遭暗算负伤，修为有所折损！`);
            this.run.master.exp = Math.max(0, Math.round(this.run.master.exp * 0.6));
          }
        }
        w.round += 1;
      }

      if (w.enemyHp <= 0) {
        w.finished = true;
        w.won = true;
        this.run.yearStats.wars += 1;
        const lootStones = Math.max(90, Math.round(w.enemyMaxHp * 0.22));
        this.run.stones += lootStones;
        const sect = this.run.sects.find(s => s.id === w.sectId);
        if (sect && (w.kind === 'attack' || w.kind === 'rebel')) {
          sect.power = Math.max(150, Math.round(sect.power * 0.55));
          sect.relation = 'vassal';
          this.run.stats.vassalsGained += 1;
          w.logs.push(`【大获全胜！】击溃「${sect.name}」并迫使其签下附属契约！缴获灵石 ${lootStones}！`);
        } else {
          if (sect) sect.power = Math.max(200, Math.round(sect.power * 0.72));
          w.logs.push(`【守门告捷！】击退来敌「${w.enemyName}」，缴获战利品 ${lootStones} 灵石！`);
        }
        this.postMessage('diplomacy', {
          type: 'system',
          text: w.logs[w.logs.length - 1]
        });
        this.checkGoals();
      } else if (this.run.arrayHp <= 0) {
        w.finished = true;
        w.won = false;
        this.endRun(`护山大阵崩碎，山门被「${w.enemyName}」彻底踏平。`, 'conquered');
        return;
      }

      this.save();
      this.emit();
    }

    closeWarModal() {
      if (this.run.activeWar && this.run.activeWar.finished) {
        this.run.activeWar = null;
        this.save();
        this.emit();
      }
    }

    // Reincarnation Settlement & Shop
    previewDaoPoints() {
      if (!this.run) return 0;
      const years = Math.floor(this.run.tick / 12);
      const realmBonus = this.run.stats.peakRealmIdx * 12;
      const powerBonus = Math.floor(Math.sqrt(this.run.stats.peakPower) * 1.4);
      const vassalBonus = this.run.stats.vassalsGained * 25;
      const dramaBonus = this.run.stats.coupsSurvived * 15 + (this.run.stats.betrayedOverlord ? 45 : 0);
      const lifeBonus = years * 4;
      return Math.max(18, realmBonus + powerBonus + vassalBonus + dramaBonus + lifeBonus);
    }

    endRun(reason, endType) {
      if (this.run.ended) return;
      this.run.ended = true;
      this.run.speed = 0;

      let earned = this.previewDaoPoints();
      if (endType === 'ascended') earned += 150;

      this.meta.daoPoints += earned;
      this.meta.lifeCount += 1;

      const summary = {
        lifeNumber: this.run.lifeNumber,
        sectName: this.run.sectName,
        years: Math.floor(this.run.tick / 12) + 1,
        peakRealm: this.getRealm(this.run.stats.peakRealmIdx).name,
        peakPower: this.run.stats.peakPower,
        vassals: this.run.stats.vassalsGained,
        reason,
        endType,
        earnedPoints: earned
      };

      this.run.endSummary = summary;
      this.meta.history.unshift(summary);
      if (this.meta.history.length > 15) this.meta.history.pop();

      this.save();
      this.emit();
    }

    buyOrSelectPerk(category, itemId) {
      const catMap = {
        roots: { list: DATA.SHOP_ROOTS, setupKey: 'root' },
        constitutions: { list: DATA.SHOP_CONSTITUTIONS, setupKey: 'constitution' },
        territories: { list: DATA.SHOP_TERRITORIES, setupKey: 'territory' },
        heirlooms: { list: DATA.SHOP_HEIRLOOMS, setupKey: 'heirloom' }
      };
      const cfg = catMap[category];
      if (!cfg) return { ok: false, msg: '无效分类' };

      const item = cfg.list.find(x => x.id === itemId);
      if (!item) return { ok: false, msg: '未找到词条' };

      const unlocked = this.meta.unlockedPerks[category];
      if (!unlocked.includes(itemId)) {
        if (this.meta.daoPoints < item.cost) {
          return { ok: false, msg: `轮回点不足（需要 ${item.cost} 点）` };
        }
        this.meta.daoPoints -= item.cost;
        unlocked.push(itemId);
      }

      this.meta.selectedSetup[cfg.setupKey] = itemId;
      this.save();
      this.emit();
      return { ok: true, msg: `已装配：${item.name}` };
    }

    reincarnateNow(reason) {
      if (!this.run.ended) {
        this.endRun(reason || '掌门决定主动兵解重修，携此世道果转生下一世。', 'voluntary');
        return;
      }
      this.startNewRun(false);
    }

    renameSect(name) {
      const clean = (name || '').trim().slice(0, 14);
      if (!clean) return;
      this.run.sectName = clean;
      this.save();
      this.emit();
    }
  }

  SectOA.Engine = SectEngine;
})(typeof window !== 'undefined' ? window : globalThis);
