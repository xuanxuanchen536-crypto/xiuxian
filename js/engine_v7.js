(function (global) {
  'use strict';

  const SectOA = global.SectOA = global.SectOA || {};
  const DATA = SectOA.DATA;
  const Engine = SectOA.Engine;
  if (!Engine || !DATA) return;

  const proto = Engine.prototype;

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
    return (prefix || 'v7') + '_' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
  }

  const origInitV5 = proto.initV5RunFields;
  const origStartNewRun = proto.startNewRun;
  const origCreateDisciple = proto.createDisciple;
  const origBuildLB = proto.buildLeaderboardEntries;
  const origForge = proto.forgeArtifact;
  const origBefriend = proto.befriendNpc;
  const origPoach = proto.poachNpc;
  const origUsePill = proto.usePill;
  const origMasterBreak = proto.masterBreakthrough;
  const origTribAction = proto.tribulationAction;
  const origStartTourney = proto.startTournament;
  const origResolveTourney = proto.resolveTournament;
  const origUnlockManual = proto.unlockManual;
  const origAutoEquip = proto.autoEquipOptimalManuals;
  const origResolveExp = proto.resolveExpedition;
  const origStartWar = proto.startWar;
  const origWarAction = proto.warAction;
  const origCloseWar = proto.closeWarModal;
  const origExploreRetreat = proto.exploreRetreat;
  const origGetDiscPower = proto.getDisciplePower;
  const origGetManualBonus = proto.getManualBonus;
  const origStepTick = proto.stepTick;

  function addChronicle(run, text) {
    if (!run.worldChronicle) run.worldChronicle = [];
    const yr = Math.floor(run.tick / 12) + 1;
    const xun = (run.tick % 12) + 1;
    run.worldChronicle.unshift({ tick: run.tick, date: `第${yr}年·${xun}旬`, text });
    if (run.worldChronicle.length > 24) run.worldChronicle.length = 24;
  }

  // 1. State Initialization & Save Migration
  proto.rollMarketStock = function () {
    const g12 = DATA.MANUALS.filter(m => (m.grade || 2) <= 2);
    const chosenManuals = [];
    const pool = g12.slice();
    while (chosenManuals.length < 3 && pool.length) {
      const idx = Math.floor(Math.random() * pool.length);
      const m = pool.splice(idx, 1)[0];
      chosenManuals.push({
        kind: 'manual',
        id: m.id,
        name: m.name,
        grade: m.grade || 2,
        price: m.cost || (m.grade === 1 ? 35 : 95),
        sold: false,
        desc: `${DATA.MANUAL_GRADE_NAMES[m.grade || 2]} · ${m.desc}`
      });
    }
    const pillChoices = ['juqi', 'peiyuan', 'zhuji', 'jiejin', 'yuanying', 'qingxin'].map(pid => DATA.PILLS.find(p => p.id === pid)).filter(Boolean);
    const chosenPills = [];
    for (let i = 0; i < 3; i++) {
      const p = pickRandom(pillChoices);
      chosenPills.push({
        kind: 'pill',
        id: p.id,
        name: p.name,
        price: Math.round((p.stones + p.herbs * 2) * 1.4),
        sold: false,
        desc: p.desc
      });
    }
    const matItems = [
      { kind: 'material', id: 'starIron',   name: '星辰精铁×2', amount: 2, price: 85,  sold: false, desc: '炼器玄铁精粹，可提升高阶与仙器铸造概率。' },
      { kind: 'material', id: 'spiritCore', name: '妖丹灵核×1', amount: 1, price: 70,  sold: false, desc: '凝练灵核，可用于高阶奇遇或传奇机缘任务。' }
    ];
    return [...chosenManuals, ...chosenPills, ...matItems];
  };

  proto.initV7RunFields = function (run) {
    if (!run) return;
    if (!run.forgeMaterials) run.forgeMaterials = { starIron: 2, spiritCore: 1 };
    if (!Array.isArray(run.marches)) run.marches = [];
    if (!Array.isArray(run.publicMines) || run.publicMines.length === 0) {
      run.publicMines = DATA.WORLD_MAP.mines.map(m => ({ id: m.id, owner: null, garrisonIds: [], garrisonPower: 0 }));
    }
    if (!Array.isArray(run.marketStock) || run.marketStock.length === 0) {
      run.marketStock = this.rollMarketStock();
    }
    if (run.activeAuction === undefined) run.activeAuction = null;
    if (!run.sectAlliances) {
      run.sectAlliances = { tianjian: ['xuanbing'], xuanbing: ['tianjian'], baicao: ['qingzhu'], qingzhu: ['baicao'] };
    }
    if (!run.elderDelegation) run.elderDelegation = { alchemyAuto: false, preachAuto: false, lawAuto: true };
    if (typeof run.cangjingSteleBonus !== 'number') run.cangjingSteleBonus = 0;
    if (!Array.isArray(run.worldChronicle)) run.worldChronicle = [];
    if (!run.manualContribCosts) run.manualContribCosts = Object.assign({}, DATA.MANUAL_CONTRIB_COSTS);

    // Disciples own personal redeemed manuals list + causal vendetta
    for (const d of (run.disciples || [])) {
      if (!Array.isArray(d.ownedManuals)) d.ownedManuals = d.manualId ? [d.manualId] : [];
      if (d.manualId && !d.ownedManuals.includes(d.manualId)) d.ownedManuals.push(d.manualId);
      if (d.vendettaSectId === undefined) d.vendettaSectId = null;
    }

    // Staged Legend Protagonist Emergence (only initialize once per run)
    if (!run._v7LegendsInit && Array.isArray(run.worldNpcs)) {
      run._v7LegendsInit = true;
      const legends = run.worldNpcs.filter(n => n.isLegend);
      const yr = Math.floor((run.tick || 0) / 12) + 1;
      if (yr <= 1) {
        // Year 1 fresh/early run: pick 2-3 Year-1 legends at suppressed early realmIdx
        const pool = legends.filter(l => (DATA.LEGEND_CONFIG[l.id]?.minYear || 1) <= 2);
        const keepCount = Math.min(pool.length, 3);
        const shuffled = pool.slice().sort(() => Math.random() - 0.5);
        const keepIds = new Set(shuffled.slice(0, keepCount).map(x => x.id));
        for (const n of legends) {
          const cfg = DATA.LEGEND_CONFIG[n.id];
          n.emerged = keepIds.has(n.id);
          if (cfg && !n.recruited) n.realmIdx = cfg.earlyRealmIdx;
          n.questDone = !!n.questDone;
          n.lastBefriendYear = typeof n.lastBefriendYear === 'number' ? n.lastBefriendYear : -1;
          n.guestAlly = !!n.guestAlly;
        }
      } else {
        for (const n of legends) {
          if (typeof n.emerged !== 'boolean') n.emerged = true;
          if (typeof n.questDone !== 'boolean') n.questDone = false;
          if (typeof n.lastBefriendYear !== 'number') n.lastBefriendYear = -1;
          n.guestAlly = !!n.guestAlly;
        }
      }
      for (const n of run.worldNpcs) {
        if (typeof n.emerged !== 'boolean') n.emerged = true;
        if (typeof n.lastBefriendYear !== 'number') n.lastBefriendYear = -1;
        n.guestAlly = !!n.guestAlly;
      }
    }
  };

  proto.initV5RunFields = function (run) {
    origInitV5.call(this, run);
    this.initV7RunFields(run);
  };

  proto._v7HandlesDiscipleMajorBreak = true;

  proto.startNewRun = function (isInitial) {
    origStartNewRun.call(this, true);
    // Start with only Grade 1 starter manuals so higher-tier ones come from markets/dungeons/plunder
    this.run.manuals = ['wuxing_spell', 'manhuang_body'];
    if (this.meta && this.meta.customManual && !this.run.manuals.includes('custom_sect_art')) {
      this.run.manuals.unshift('custom_sect_art');
    }
    this.run._v7LegendsInit = false;
    this.initV7RunFields(this.run);
    addChronicle(this.run, `新纪元开启，青州诸强并立，首批传奇幼苗已悄然出世。`);
    if (!isInitial) {
      this.save();
      this.emit();
    }
  };

  proto.createDisciple = function (opts) {
    const d = origCreateDisciple.call(this, opts);
    d.ownedManuals = d.manualId ? [d.manualId] : [];
    d.vendettaSectId = null;
    return d;
  };

  // Exclude un-emerged Legends from leaderboards
  proto.buildLeaderboardEntries = function () {
    const entries = origBuildLB.call(this);
    return entries.filter(e => !e.npc || e.npc.emerged !== false);
  };

  // 2. Forging Overhaul: Tiered Odds + Fail/Scrap + StarIron Boost + Dismantle
  proto.getForgeProbabilities = function (useStarIron) {
    const lqLvl = Math.max(1, Math.min(5, this.getBuildingLevel('lianqi') || 1));
    const table = {
      1: { fail: 0.25, common: 0.40, spirit: 0.25, treasure: 0.09, dao: 0.01, peerless: 0.00, immortal: 0.00 },
      2: { fail: 0.20, common: 0.34, spirit: 0.28, treasure: 0.14, dao: 0.03, peerless: 0.01, immortal: 0.00 },
      3: { fail: 0.15, common: 0.26, spirit: 0.29, treasure: 0.20, dao: 0.07, peerless: 0.03, immortal: 0.00 },
      4: { fail: 0.10, common: 0.20, spirit: 0.26, treasure: 0.24, dao: 0.14, peerless: 0.06, immortal: 0.00 },
      5: { fail: 0.06, common: 0.14, spirit: 0.24, treasure: 0.26, dao: 0.19, peerless: 0.11, immortal: 0.00 }
    };
    const probs = Object.assign({}, table[lqLvl]);
    const hasSmith = this.run.disciples.some(d => d.constId === 'master_smith' || (d.talents || []).includes('t_artisan_soul'));
    if (hasSmith) {
      const shift = Math.min(probs.fail, 0.03);
      probs.fail = +(probs.fail - shift).toFixed(3);
      probs.dao = +(probs.dao + 0.02).toFixed(3);
      probs.peerless = +(probs.peerless + 0.01).toFixed(3);
    }
    if (useStarIron) {
      const takeCommon = Math.min(probs.common, 0.05);
      const takeSpirit = Math.min(probs.spirit, 0.02);
      probs.common = +(probs.common - takeCommon).toFixed(3);
      probs.spirit = +(probs.spirit - takeSpirit).toFixed(3);
      probs.immortal = +(probs.immortal + 0.04).toFixed(3);
      probs.peerless = +(probs.peerless + (takeCommon + takeSpirit - 0.04)).toFixed(3);
    }
    return probs;
  };

  proto.forgeArtifact = function (useStarIron) {
    const lqLvl = this.getBuildingLevel('lianqi');
    if (lqLvl < 1) return { ok: false, msg: '请先在洞府建造 1 级【炼器坊】' };
    const stoneCost = 60 + 25 * lqLvl;
    const herbCost = 15 + 5 * lqLvl;
    if (this.run.stones < stoneCost) return { ok: false, msg: `灵石不足 ${stoneCost}` };
    if (this.run.herbs < herbCost) return { ok: false, msg: `灵草不足 ${herbCost}` };
    if (useStarIron && (this.run.forgeMaterials?.starIron || 0) < 3) {
      return { ok: false, msg: '星辰精铁不足 3 块，无法催生仙器胚！' };
    }

    this.run.stones -= stoneCost;
    this.run.herbs -= herbCost;
    if (useStarIron) this.run.forgeMaterials.starIron -= 3;

    const probs = this.getForgeProbabilities(!!useStarIron);
    const roll = Math.random();
    let acc = 0;
    let chosenTier = DATA.FORGE_TIERS[1];
    for (const t of DATA.FORGE_TIERS) {
      acc += probs[t.id] || 0;
      if (roll <= acc) {
        chosenTier = t;
        break;
      }
    }

    if (chosenTier.id === 'fail') {
      this.run.forgeMaterials.starIron = (this.run.forgeMaterials.starIron || 0) + 1;
      this.postMessage('sect', {
        type: 'system',
        image: DATA.ASSETS.scenes.forge,
        text: `【炼器炸炉】器鼎火候失控导致炼废，炉渣中只抢救回 1 块星辰精铁。`
      });
      this.save();
      this.emit();
      return { ok: false, failedForge: true, msg: '炼器炸炉！未成兵刃，回收残铁 +1' };
    }

    const base = pickRandom(DATA.ARTIFACT_BASES);
    const pool = DATA.ARTIFACT_AFFIXES.slice().sort(() => Math.random() - 0.5);
    const affixes = pool.slice(0, chosenTier.affixCount);
    const afDesc = affixes.map(a => a.desc).join(' / ');

    const artifact = {
      id: uid('art'),
      name: `${affixes[0].name}·${base.name}`,
      baseId: base.id,
      rarity: chosenTier.name,
      rarityTier: chosenTier.rarityTier,
      color: chosenTier.color,
      badgeCls: chosenTier.badge,
      affixes: affixes.map(a => a.id),
      equippedBy: null,
      stolenBy: null
    };
    this.run.artifacts.push(artifact);
    this.postMessage('sect', {
      type: 'system',
      image: DATA.ASSETS.scenes.forge,
      text: `【开炉成器】炼出 ${chosenTier.name} 法宝【${artifact.name}】（${afDesc}）！`
    });
    this.save();
    this.emit();
    return { ok: true, msg: `炼出 ${chosenTier.name}【${artifact.name}】！`, artifact };
  };

  proto.dismantleArtifact = function (artifactId) {
    const idx = this.run.artifacts.findIndex(a => a.id === artifactId);
    if (idx === -1) return { ok: false, msg: '未找到该法宝' };
    const art = this.run.artifacts[idx];
    if (art.stolenBy) return { ok: false, msg: '已被叛徒盗走，无法回炉' };
    if (art.equippedBy) return { ok: false, msg: '请先卸下佩戴后再回炉拆解' };

    this.run.artifacts.splice(idx, 1);
    const tier = Math.max(0, art.rarityTier || 0);
    const ironGain = 1 + tier;
    const stoneGain = 20 * (tier + 1);
    this.run.forgeMaterials.starIron = (this.run.forgeMaterials.starIron || 0) + ironGain;
    this.run.stones += stoneGain;
    this.save();
    this.emit();
    return { ok: true, msg: `拆解【${art.name}】回炉：获得星辰精铁 +${ironGain}、灵石 +${stoneGain}` };
  };

  // 3. Balanced Befriend + Legend Exclusive Quests + Realm-Gated Poaching + Guest Ally
  proto.befriendNpc = function (npcId) {
    const n = this.run.worldNpcs.find(x => x.id === npcId && x.alive && !x.recruited);
    if (!n) return { ok: false, msg: '未找到该修士' };
    const curYear = this.currentYear();
    if (n.lastBefriendYear === curYear) {
      return { ok: false, msg: `本年度已与「${n.name}」论道过，明年再来拜访吧` };
    }
    if ((n.relation || 0) >= 85) {
      return { ok: false, msg: `日常论道最多结交至好感 85，已属生死至交！` };
    }
    const prevRel = n.relation || 0;
    const res = origBefriend.call(this, npcId);
    if (res && res.ok) {
      n.lastBefriendYear = curYear;
      if (prevRel < 85 && n.relation > 85) n.relation = 85;
      this.save();
      this.emit();
    }
    return res;
  };

  proto.doLegendQuest = function (npcId) {
    const m = this.run.master;
    const n = this.run.worldNpcs.find(x => x.id === npcId && x.alive && !x.recruited && x.emerged !== false);
    if (!n) return { ok: false, msg: '未找到该修士' };
    if (n.questDone) return { ok: false, msg: '专属机缘已完成' };
    const cfg = DATA.LEGEND_CONFIG[npcId];
    if (!cfg || !cfg.quest) return { ok: false, msg: '该修士暂无专属机缘' };
    if (m.ap < 1) return { ok: false, msg: '本旬行动点(AP)不足' };

    const q = cfg.quest;
    const masterTier = this.getRealm(m.realmIdx).tier;
    if (q.reqMasterTier && masterTier < q.reqMasterTier) {
      return { ok: false, msg: `需宗主修为达到 Tier ${q.reqMasterTier} 方可触发此机缘` };
    }

    if (q.kind === 'herbs') {
      if (this.run.herbs < q.amount) return { ok: false, msg: `灵草不足 ${q.amount}` };
      if (q.extraStones && this.run.stones < q.extraStones) return { ok: false, msg: `灵石不足 ${q.extraStones}` };
      this.run.herbs -= q.amount;
      if (q.extraStones) this.run.stones -= q.extraStones;
    } else if (q.kind === 'stones') {
      if (this.run.stones < q.amount) return { ok: false, msg: `灵石不足 ${q.amount}` };
      this.run.stones -= q.amount;
    } else if (q.kind === 'pill') {
      if ((this.run.pills[q.pillId] || 0) < q.amount) {
        const pName = DATA.PILLS.find(x => x.id === q.pillId)?.name || q.pillId;
        return { ok: false, msg: `库存【${pName}】不足 ${q.amount}` };
      }
      this.run.pills[q.pillId] -= q.amount;
    } else if (q.kind === 'material') {
      if ((this.run.forgeMaterials[q.materialKey] || 0) < q.amount) {
        return { ok: false, msg: `材料不足 ${q.amount}` };
      }
      if (q.extraStones && this.run.stones < q.extraStones) return { ok: false, msg: `灵石不足 ${q.extraStones}` };
      this.run.forgeMaterials[q.materialKey] -= q.amount;
      if (q.extraStones) this.run.stones -= q.extraStones;
    } else if (q.kind === 'duel') {
      if (!n.defeated) return { ok: false, msg: `请先在风云榜向「${n.name}」发起约战斗法并取得胜利！` };
    }

    m.ap -= 1;
    n.questDone = true;
    n.relation = clamp((n.relation || 0) + (q.relGain || 45), -100, 100);
    this.addPrestige(12);
    addChronicle(this.run, `宗主完成「${n.name}」专属机缘【${q.title}】，好感暴涨至 ${n.relation}。`);
    this.postMessage('sect', { type: 'system', text: `【机缘深交】完成「${n.name}」专属委托「${q.title}」，好感 +${q.relGain}（当前 ${n.relation}）！` });
    this.save();
    this.emit();
    return { ok: true, msg: `机缘达成！「${n.name}」好感升至 ${n.relation}` };
  };

  proto.poachNpc = function (npcId) {
    const n = this.run.worldNpcs.find(x => x.id === npcId && x.alive && !x.recruited);
    if (!n) return { ok: false, msg: '未找到该修士' };
    const mTier = this.getRealm(this.run.master.realmIdx).tier;
    const nTier = this.getRealm(n.realmIdx).tier;
    if (nTier > mTier + 1) {
      return { ok: false, msg: `对方境界远超宗主，绝不屈居门下！可先结交至好感 ≥ 45 邀为【客卿盟友】` };
    }
    if (n.isLegend) {
      if (!n.questDone) return { ok: false, msg: `必须先完成「${n.name}」的【专属机缘】方可诚邀入宗` };
      if ((n.relation || 0) < 70) return { ok: false, msg: `传奇骄傲极甚，需好感 ≥ 70 方肯斟酌入门（当前 ${n.relation || 0}）` };
      if (mTier < nTier) return { ok: false, msg: `宗主需达到不低于「${n.name}」的大境界才能镇住此等传奇` };
    }
    return origPoach.call(this, npcId);
  };

  proto.inviteGuestAlly = function (npcId) {
    const m = this.run.master;
    const n = this.run.worldNpcs.find(x => x.id === npcId && x.alive && !x.recruited);
    if (!n) return { ok: false, msg: '未找到该修士' };
    if (n.guestAlly) return { ok: false, msg: `「${n.name}」已是本宗客卿盟友，下次大战必出手助拳` };
    if ((n.relation || 0) < 45) return { ok: false, msg: `需好感 ≥ 45 方可邀为客卿助拳（当前 ${n.relation || 0}）` };
    if (m.ap < 1) return { ok: false, msg: '本旬行动点(AP)不足' };
    if (this.run.stones < 120) return { ok: false, msg: '聘请客卿供奉需要 120 灵石' };

    m.ap -= 1;
    this.run.stones -= 120;
    n.guestAlly = true;
    this.postMessage('sect', { type: 'system', text: `【客卿盟约】大能「${n.name}」受聘担任本宗客卿，下次宗门大战将助阵强攻！` });
    this.save();
    this.emit();
    return { ok: true, msg: `已聘「${n.name}」为本宗客卿，下次大战助战伤害 +30%！` };
  };

  // 4. Cultivation Exp Pills & Tiered Breakthrough Pills (+30%)
  proto.usePill = function (pillId, targetId) {
    const pill = DATA.PILLS.find(p => p.id === pillId);
    if (!pill) return { ok: false, msg: '未知丹药' };
    const owned = this.run.pills[pillId] || 0;
    if (owned <= 0) return { ok: false, msg: `库存「${pill.name}」不足` };

    if (pill.category === 'exp') {
      const isMaster = targetId === 'master';
      const disc = isMaster ? null : this.run.disciples.find(d => d.id === targetId);
      if (!isMaster && !disc) return { ok: false, msg: '未找到目标弟子' };
      const holder = isMaster ? this.run.master : disc;
      const req = this.getRealm(holder.realmIdx).reqExp;
      const add = Math.round(req * (pill.expPct || 0.30));
      holder.exp += add;
      this.run.pills[pillId] = owned - 1;
      if (disc) disc.loyalty = clamp(disc.loyalty + 8, 0, 100);
      const msg = `${isMaster ? '掌门' : disc.name} 服下【${pill.name}】，修为精进 +${add}！`;
      this.postMessage('sect', { type: 'system', text: `【赐丹】${msg}` });
      this.save();
      this.emit();
      return { ok: true, msg };
    }

    if (pill.category === 'break') {
      const isMaster = targetId === 'master';
      const disc = isMaster ? null : this.run.disciples.find(d => d.id === targetId);
      if (!isMaster && !disc) return { ok: false, msg: '未找到目标弟子' };

      if (isMaster) {
        this.run.master.readyBreakPillTier = pill.breakTier;
        this.run.pills[pillId] = owned - 1;
        const msg = `掌门事先炼化【${pill.name}】，下次冲击第 ${pill.breakTier} 大境界天劫时成功率 +30%！`;
        this.postMessage('sect', { type: 'system', text: `【护道蓄势】${msg}` });
        this.save();
        this.emit();
        return { ok: true, msg };
      }

      const dr = this.getRealm(disc.realmIdx);
      if (dr.tier > pill.breakTier) {
        return { ok: false, msg: `${disc.name} 境界已高于【${pill.name}】适用范围` };
      }
      this.run.pills[pillId] = owned - 1;
      disc.breakPillTier = pill.breakTier;
      disc.loyalty = clamp(disc.loyalty + 10, 0, 100);

      const nextR = DATA.REALMS[disc.realmIdx + 1];
      let msg = `${disc.name} 吞服【${pill.name}】，下次冲关大境界成功率 +30%！`;
      if (nextR && nextR.tier === pill.breakTier && disc.exp >= dr.reqExp) {
        const rate = clamp(0.32 + 0.30 + (disc.constId === 'innate_dao' ? 0.15 : 0), 0.10, 0.96);
        if (Math.random() < rate) {
          disc.exp -= dr.reqExp;
          disc.realmIdx += 1;
          disc.breakPillTier = null;
          msg = `${disc.name} 借【${pill.name}】(+30%)之力一举破关，踏入【${nextR.name}】！`;
          disc.lastNote = `借${pill.name}破境成功，踏入${nextR.name}！`;
        } else {
          disc.exp = Math.round(dr.reqExp * 0.80);
          disc.breakPillTier = null;
          msg = `${disc.name} 服下【${pill.name}】仍遗憾冲关未果，保留八成修为择日再战！`;
        }
      }
      this.postMessage('sect', { type: 'system', text: `【破境赐丹】${msg}` });
      this.save();
      this.emit();
      return { ok: true, msg };
    }

    return origUsePill.call(this, pillId, targetId);
  };

  proto.masterBreakthrough = function () {
    const m = this.run.master;
    const r = this.getRealm(m.realmIdx);
    const nextR = DATA.REALMS[m.realmIdx + 1];
    const res = origMasterBreak.call(this);
    if (res && res.ok && this.run.activeTribulation && nextR && nextR.tier > r.tier && nextR.tier >= 2) {
      const tb = this.run.activeTribulation;
      const basePool = { 2: 0.38, 3: 0.32, 4: 0.26, 5: 0.22, 6: 0.18, 7: 0.15, 8: 0.12 };
      tb.baseChance = basePool[nextR.tier] || 0.20;
      tb.tierPillId = DATA.TIER_BREAK_PILL[nextR.tier] || 'heti';
      tb.usedTierPill = false;
      if (m.readyBreakPillTier === nextR.tier) {
        m.readyBreakPillTier = null;
        tb.usedTierPill = true;
        tb.bonus += 0.30;
        const pillName = DATA.PILLS.find(x => x.id === tb.tierPillId)?.name || '破境丹';
        tb.logs.push(`体内预先炼化的【${pillName}】药力涌动，突破成功率 +30%！`);
      }
      this.save();
      this.emit();
    }
    return res;
  };

  proto.tribulationAction = function (cmd) {
    const tb = this.run.activeTribulation;
    if (cmd === 'tier_pill' && tb && !tb.finished) {
      if (tb.usedTierPill || !tb.tierPillId || (this.run.pills[tb.tierPillId] || 0) <= 0) {
        return { ok: false, msg: '无可用对应破境丹' };
      }
      this.run.pills[tb.tierPillId] -= 1;
      tb.usedTierPill = true;
      tb.bonus += 0.30;
      const pillName = DATA.PILLS.find(x => x.id === tb.tierPillId)?.name || '破境丹';
      tb.logs.push(`当场吞服【${pillName}】引动大道共鸣！破境成功率 +30%。`);
      this.save();
      this.emit();
      return { ok: true };
    }
    return origTribAction.call(this, cmd);
  };

  // 5. Tiered Promotion Tournament (杂役→外门前三 / 外门→内门前三 / 内门→真传第一)
  proto.startTournament = function (tier) {
    const curYear = this.currentYear();
    if (this.run.lastTournamentYear === curYear) {
      return { ok: false, msg: `第 ${curYear} 年宗门大比已举办过，请待明年再战` };
    }
    const poolDisciples = this.run.disciples.filter(d => d.job !== 'expedition' && d.job !== 'marching' && d.job !== 'spy');
    if (poolDisciples.length < 3) {
      return { ok: false, msg: '至少需要 3 名在宗空闲弟子才能举办大比' };
    }

    this.run.lastTournamentYear = curYear;
    const poolBonus = this.run.tournamentPool || 0;
    this.run.tournamentPool = 0;
    this.run.stats.tournamentsHeld += 1;

    const makeCont = (d) => ({
      id: d.id,
      name: d.name,
      rank: d.rank,
      cultPath: d.cultPath || 'spell',
      realmName: this.getRealm(d.realmIdx).name,
      portrait: this.portraitOf(d),
      basePower: this.getDisciplePower(d),
      constId: d.constId,
      traits: d.traits.slice(),
      score: 0
    });

    const runBracket = (rankKey, label, promoteTo, promoteLimit) => {
      const list = poolDisciples
        .filter(d => rankKey === 'true' ? (d.rank === 'true' || d.rank === 'elder') : d.rank === rankKey)
        .map(makeCont)
        .sort((a, b) => b.basePower - a.basePower);
      if (list.length === 0) return null;
      if (list.length === 1) {
        list[0].score = list[0].basePower;
        return {
          rankKey, label, promoteTo, promoteLimit,
          contestants: list,
          rounds: [{ name: '独秀出线', matches: [{ a: list[0], b: null, winner: list[0], loser: null, upset: false, line: `${list[0].name} 本组无人可敌，直接锁定出线晋升！` }] }],
          ranked: [list[0]],
          promotedIds: promoteTo ? [list[0].id] : []
        };
      }

      let size = 1;
      while (size < list.length) size *= 2;
      const seeds = list.slice();
      while (seeds.length < size) seeds.push(null);

      let currentRound = [];
      for (let i = 0; i < size / 2; i++) currentRound.push([seeds[i], seeds[size - 1 - i]]);

      const rounds = [];
      const losersOrder = [];
      let champ = null;
      let runner = null;
      const scoreMod = (c) => {
        let mod = 0.78 + Math.random() * 0.44;
        if (c.constId === 'underdog_fate') mod += 0.25;
        if (c.traits.includes('battle_maniac')) mod += 0.14;
        if (c.traits.includes('slacker')) mod -= 0.15;
        return Math.round(c.basePower * mod);
      };

      while (currentRound.length > 0) {
        const total = currentRound.length * 2;
        const rName = total === 2 ? '决赛' : (total === 4 ? '半决赛' : '初赛');
        const matches = [];
        const winners = [];
        for (const [a, b] of currentRound) {
          if (!b) {
            a.score = Math.max(a.score, a.basePower);
            matches.push({ a, b: null, winner: a, loser: null, upset: false, line: `${a.name} 轮空晋级` });
            winners.push(a);
            continue;
          }
          const sA = scoreMod(a);
          const sB = scoreMod(b);
          const winner = sA >= sB ? a : b;
          const loser = winner === a ? b : a;
          winner.score = Math.max(winner.score, Math.max(sA, sB));
          loser.score = Math.max(loser.score, Math.min(sA, sB));
          const upset = winner.basePower < loser.basePower;
          matches.push({
            a, b, winner, loser, upset,
            line: `${upset ? '【以弱胜强】' : ''}${winner.name} (${winner.basePower}) 击败 ${loser.name} (${loser.basePower})`
          });
          winners.push(winner);
          losersOrder.unshift(loser);
          if (total === 2) { champ = winner; runner = loser; }
        }
        rounds.push({ name: rName, matches });
        if (winners.length <= 1) {
          if (!champ) champ = winners[0];
          break;
        }
        const next = [];
        for (let i = 0; i < winners.length; i += 2) next.push([winners[i], winners[i + 1] || null]);
        currentRound = next;
      }

      const ranked = [];
      if (champ) ranked.push(champ);
      if (runner && !ranked.includes(runner)) ranked.push(runner);
      for (const l of losersOrder) if (!ranked.includes(l)) ranked.push(l);
      const promotedIds = promoteTo ? ranked.slice(0, promoteLimit).map(c => c.id) : [];
      return { rankKey, label, promoteTo, promoteLimit, contestants: list, rounds, ranked, promotedIds };
    };

    const brackets = [
      runBracket('servant', '杂役组（前三晋升外门）', 'outer', 3),
      runBracket('outer',   '外门组（前三晋升内门）', 'inner', 3),
      runBracket('inner',   '内门组（第一晋升真传）', 'true',  1),
      runBracket('true',    '真传·长老论剑组',       null,    0)
    ].filter(Boolean);

    // Grant every contestant experience, contribution & manual mastery
    const expGainBase = tier === 'rich' ? 95 : (tier === 'normal' ? 55 : 30);
    for (const d of poolDisciples) {
      d.exp += expGainBase + Math.round(poolBonus * 0.15);
      d.contribution += 15;
      if (d.manualId) this.advanceManualMastery(d, d.manualId, 12);
    }

    const allRanked = brackets.flatMap(b => b.ranked).sort((a, b) => b.basePower - a.basePower);
    const champion = (brackets.find(b => b.rankKey === 'inner')?.ranked[0]) || (brackets.find(b => b.rankKey === 'outer')?.ranked[0]) || allRanked[0];
    const runnerUp = allRanked[1] || champion;
    const third = allRanked[2] || runnerUp;
    const loser = allRanked[allRanked.length - 1] || champion;

    const flatRounds = brackets.flatMap(b => b.rounds.map(rd => ({
      name: `${b.label} · ${rd.name}`,
      matches: rd.matches
    })));
    const logs = flatRounds.flatMap(rd => rd.matches.map(m => `【${rd.name}】${m.line}`));

    this.run.activeTournament = {
      uid: uid('trn'),
      year: curYear,
      tier,
      poolBonus,
      isTieredV7: true,
      brackets,
      contestants: allRanked,
      rounds: flatRounds,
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
  };

  proto.resolveTournament = function (mode, riggedId) {
    const t = this.run.activeTournament;
    if (!t || !t.isTieredV7 || mode !== 'fair') {
      return origResolveTourney.call(this, mode, riggedId);
    }

    const promotedNames = [];
    for (const br of (t.brackets || [])) {
      if (!br.promoteTo || !br.promotedIds.length) continue;
      for (const cid of br.promotedIds) {
        const d = this.run.disciples.find(x => x.id === cid);
        if (!d) continue;
        // If promoting to 'true' and cap reached, still elevate or replace lowest-power true if stronger
        if (br.promoteTo === 'true') {
          const curTrues = this.run.disciples.filter(x => x.rank === 'true' && x.id !== d.id);
          if (curTrues.length >= DATA.RANKS.true.max) {
            const weakest = curTrues.slice().sort((a, b) => this.getDisciplePower(a) - this.getDisciplePower(b))[0];
            if (weakest && this.getDisciplePower(d) >= this.getDisciplePower(weakest) * 0.85) {
              weakest.rank = 'inner';
              weakest.lastNote = '大比真传席位更替，暂退居内门砥砺。';
            } else {
              d.contribution += 35;
              d.loyalty = clamp(d.loyalty + 8, 0, 100);
              d.lastNote = '内门大比夺魁，真传席满故重赏贡献！';
              continue;
            }
          }
        }
        const res = this.setDiscipleRank(d.id, br.promoteTo);
        if (res && res.ok) {
          d.contribution += 25;
          promotedNames.push(`${d.name}→${DATA.RANKS[br.promoteTo].name}`);
        }
      }
    }
    this.addPrestige(10);
    this.postMessage('sect', {
      type: 'system',
      text: `【分阶大比圆满】按各组战绩晋升：${promotedNames.length ? promotedNames.join('，') : '全体磨砺精进（暂无可晋升名额）'}！`
    });
    this.run.activeTournament = null;
    this.save();
    this.emit();
  };

  // 6. Manual Acquisition & Disciple Contribution Redemption
  proto.unlockManual = function (manualId) {
    const man = this.getManual(manualId);
    if (!man) return { ok: false, msg: '未知功法' };
    if ((man.grade || 2) >= 3) {
      return { ok: false, msg: '地阶及以上功法无法直接抄录，需靠秘境、奇遇、拍卖或攻破敌宗掠夺！' };
    }
    if ((man.grade || 2) === 2) {
      return { ok: false, msg: '玄阶功法请前往【青州舆图 → 修仙坊市】采购入阁！' };
    }
    return origUnlockManual.call(this, manualId);
  };

  proto.grantManualToSect = function (manualId, sourceText) {
    const man = this.getManual(manualId);
    if (!man) return false;
    if (this.run.manuals.includes(manualId)) return false;
    this.run.manuals.push(manualId);
    this.postMessage('sect', {
      type: 'system',
      text: `【珍稀典籍入阁】${sourceText || '机缘所得'}：收录【${man.name}】（${DATA.MANUAL_GRADE_NAMES[man.grade || 2]}）进入藏经阁！`
    });
    return true;
  };

  proto.grantManualExemptToDisciple = function (discipleId, manualId) {
    const d = this.run.disciples.find(x => x.id === discipleId);
    const man = this.getManual(manualId);
    if (!d || !man || !this.run.manuals.includes(manualId)) return { ok: false, msg: '无法特批该功法' };
    if (!Array.isArray(d.ownedManuals)) d.ownedManuals = [];
    if (!d.ownedManuals.includes(manualId)) d.ownedManuals.push(manualId);
    d.manualId = manualId;
    d.loyalty = clamp(d.loyalty + 10, 0, 100);
    this.save();
    this.emit();
    return { ok: true, msg: `掌门特批免贡，${d.name} 已获授【${man.name}】！` };
  };

  proto.runDiscipleManualRedemption = function () {
    const unlocked = (this.run.manuals || []).map(id => this.getManual(id)).filter(Boolean);
    if (!unlocked.length) return 0;
    const scoreMan = (man, pathId) => man ? (man.cultBonus + man.powerBonus) * (man.path === pathId ? 1.35 : 1.0) : -1;

    let redeemed = 0;
    for (const d of this.run.disciples) {
      if (!Array.isArray(d.ownedManuals)) d.ownedManuals = d.manualId ? [d.manualId] : [];
      const curMan = d.manualId ? this.getManual(d.manualId) : null;
      const curScore = scoreMan(curMan, d.cultPath || 'spell');

      let candidate = null;
      let bestScore = curScore;
      for (const man of unlocked) {
        const grade = man.grade || 2;
        const cost = this.run.manualContribCosts[grade] || 90;
        const already = d.ownedManuals.includes(man.id) || grade <= 1;
        if (!already && d.contribution < cost) continue;
        const sc = scoreMan(man, d.cultPath || 'spell');
        if (sc > bestScore + 0.02) {
          candidate = { man, cost: already ? 0 : cost };
          bestScore = sc;
        }
      }
      if (candidate) {
        if (candidate.cost > 0) d.contribution -= candidate.cost;
        if (!d.ownedManuals.includes(candidate.man.id)) d.ownedManuals.push(candidate.man.id);
        d.manualId = candidate.man.id;
        d.lastNote = `凭宗门贡献(${candidate.cost})在藏经阁换得【${candidate.man.name}】！`;
        if (candidate.cost > 0) {
          this.postMessage('sect', {
            type: 'system',
            text: `【藏经阁兑换】${d.name} 积攒够 ${candidate.cost} 贡献，自行兑换并转修【${candidate.man.name}】！`
          });
        }
        redeemed++;
      }
    }
    return redeemed;
  };

  proto.autoEquipOptimalManuals = function () {
    const r = this.run;
    const unlocked = (r.manuals || []).map(id => this.getManual(id)).filter(Boolean);
    if (!unlocked.length) return origAutoEquip.call(this);

    const scoreMan = (man, pathId) => man ? (man.cultBonus + man.powerBonus) * (man.path === pathId ? 1.35 : 1.0) : -1;
    const pickBestFor = (holder, isMaster) => {
      const ownedSet = new Set(holder.ownedManuals || []);
      const avail = isMaster ? unlocked : unlocked.filter(m => (m.grade || 2) <= 1 || ownedSet.has(m.id) || m.id === holder.manualId);
      const curMan = holder.manualId ? this.getManual(holder.manualId) : null;
      const curScore = scoreMan(curMan, holder.cultPath || 'spell');
      let best = curMan;
      let bestScore = curScore;
      for (const m of avail) {
        const sc = scoreMan(m, holder.cultPath || 'spell');
        if (sc > bestScore + 1e-6) { best = m; bestScore = sc; }
      }
      return best && (!curMan || best.id !== curMan.id) ? best : null;
    };

    let count = 0;
    const mBest = pickBestFor(r.master, true);
    if (mBest) { r.master.manualId = mBest.id; count++; }
    for (const d of r.disciples) {
      const b = pickBestFor(d, false);
      if (b) { d.manualId = b.id; count++; }
    }
    if (count === 0) return { ok: true, count: 0, msg: '全宗上下已佩戴各自已兑换权限内的最优功法' };
    this.save();
    this.emit();
    return { ok: true, count, msg: `一键智能配装完成：已为 ${count} 位修士换装最契合功法！` };
  };

  // Manual & material drops from Dungeons & Explore
  proto.resolveExpedition = function (exp) {
    const dungeon = DATA.DUNGEONS.find(d => d.id === exp.dungeonId) || DATA.DUNGEONS[0];
    origResolveExp.call(this, exp);
    const anySurvivor = (exp.memberIds || []).some(id => this.run.disciples.some(d => d.id === id));
    if (!anySurvivor) return;
    const minGrade = dungeon.minTier >= 3 ? 3 : 2;
    const pool = DATA.MANUALS.filter(m => (m.grade || 2) >= minGrade && (m.grade || 2) <= dungeon.minTier + 1 && !this.run.manuals.includes(m.id));
    if (pool.length && Math.random() < (0.20 + dungeon.minTier * 0.08)) {
      const found = pickRandom(pool);
      this.grantManualToSect(found.id, `弟子自「${dungeon.name}」石室拓回古卷`);
    }
    if (Math.random() < (0.35 + dungeon.minTier * 0.10)) {
      this.run.forgeMaterials.starIron = (this.run.forgeMaterials.starIron || 0) + 1;
      this.run.forgeMaterials.spiritCore = (this.run.forgeMaterials.spiritCore || 0) + 1;
    }
  };

  proto.exploreRetreat = function () {
    const ex = this.run.activeExplore;
    const depth = ex ? ex.depth : 0;
    const res = origExploreRetreat.call(this);
    if (depth >= 2) {
      const pool = DATA.MANUALS.filter(m => (m.grade || 2) >= 3 && (m.grade || 2) <= depth + 2 && !this.run.manuals.includes(m.id));
      if (pool.length && Math.random() < 0.35 * depth) {
        this.grantManualToSect(pickRandom(pool).id, `宗主亲探古战场第${depth}层残殿`);
        this.save();
        this.emit();
      }
    }
    return res;
  };

  // 7. World Map Marching, Public Mines, Markets, NPC Wars, Auctions & Elder Delegation
  proto.getMapNodeCoord = function (id) {
    if (id === 'home') return DATA.WORLD_MAP.home;
    return DATA.WORLD_MAP.sects.find(x => x.id === id)
      || DATA.WORLD_MAP.markets.find(x => x.id === id)
      || DATA.WORLD_MAP.mines.find(x => x.id === id)
      || DATA.WORLD_MAP.dungeons.find(x => x.id === id)
      || DATA.WORLD_MAP.home;
  };

  proto.calcMapTravelTicks = function (fromId, toId) {
    const a = this.getMapNodeCoord(fromId);
    const b = this.getMapNodeCoord(toId);
    const dist = Math.hypot((a.x || 0) - (b.x || 0), (a.y || 0) - (b.y || 0));
    return clamp(Math.round(dist / 95), 2, 6);
  };

  proto.dispatchMarch = function ({ kind, targetId, memberIds, includeMaster, allySectId }) {
    const m = this.run.master;
    const ids = Array.isArray(memberIds) ? memberIds.slice() : [];
    const squad = ids.map(id => this.run.disciples.find(d => d.id === id && d.job !== 'expedition' && d.job !== 'marching')).filter(Boolean);
    if (!includeMaster && squad.length === 0) {
      return { ok: false, msg: '至少需选派 1 名弟子或宗主亲征！' };
    }
    let allyFlank = false;
    if (allySectId) {
      if (this.run.stones < 150) return { ok: false, msg: '买通邻宗两面夹击需要 150 灵石' };
      this.run.stones -= 150;
      allyFlank = true;
    }

    const totalTicks = this.calcMapTravelTicks('home', targetId);
    let squadPower = includeMaster ? this.getMasterPower() : 0;
    for (const d of squad) {
      d.job = 'marching';
      squadPower += this.getDisciplePower(d);
    }

    const targetName = (kind === 'mine' || kind === 'occupy_mine')
      ? (DATA.WORLD_MAP.mines.find(x => x.id === targetId)?.name || targetId)
      : (this.run.sects.find(s => s.id === targetId)?.name || targetId);

    this.run.marches.push({
      id: uid('mar'),
      kind, // 'attack_sect' | 'occupy_mine'
      targetId,
      targetName,
      memberIds: squad.map(d => d.id),
      includeMaster: !!includeMaster,
      squadPower: Math.round(squadPower * (allyFlank ? 1.35 : 1.0)),
      allySectId: allySectId || null,
      allyFlank,
      totalTicks,
      remainTicks: totalTicks,
      ambushed: false
    });

    this.postMessage('diplomacy', {
      type: 'system',
      text: `【点兵出征】队伍开拔前往「${targetName}」（战力 ${squadPower}${allyFlank ? '，另有盟宗夹击！' : ''}），预计 ${totalTicks} 旬抵达。`
    });
    this.save();
    this.emit();
    return { ok: true, msg: `大军已出发前往「${targetName}」，预计 ${totalTicks} 旬抵达！` };
  };

  proto.recallMineGarrison = function (mineId) {
    const ms = (this.run.publicMines || []).find(x => x.id === mineId);
    if (!ms || ms.owner !== 'home') return { ok: false, msg: '我宗未占领此灵矿' };
    for (const id of ms.garrisonIds) {
      const d = this.run.disciples.find(x => x.id === id);
      if (d && d.job === 'marching') d.job = 'cultivate';
    }
    ms.owner = null;
    ms.garrisonIds = [];
    ms.garrisonPower = 0;
    this.save();
    this.emit();
    return { ok: true, msg: '已撤回该公共灵矿驻守弟子' };
  };

  proto.buyMarketItem = function (idx) {
    const item = this.run.marketStock && this.run.marketStock[idx];
    if (!item || item.sold) return { ok: false, msg: '该货物已售罄' };
    if (this.run.stones < item.price) return { ok: false, msg: `灵石不足 ${item.price}` };

    this.run.stones -= item.price;
    item.sold = true;
    if (item.kind === 'manual') {
      this.grantManualToSect(item.id, '修仙坊市采购');
    } else if (item.kind === 'pill') {
      this.run.pills[item.id] = (this.run.pills[item.id] || 0) + 1;
    } else if (item.kind === 'material') {
      this.run.forgeMaterials[item.id] = (this.run.forgeMaterials[item.id] || 0) + (item.amount || 1);
    }
    this.save();
    this.emit();
    return { ok: true, msg: `购得「${item.name}」！` };
  };

  proto.openAuction = function () {
    const highManuals = DATA.MANUALS.filter(m => (m.grade || 2) >= 3 && !this.run.manuals.includes(m.id));
    const lots = [];
    if (highManuals.length) {
      const lot1Man = pickRandom(highManuals);
      lots.push({ id: 'lot_man', kind: 'manual', refId: lot1Man.id, name: `${lot1Man.name}（${DATA.MANUAL_GRADE_NAMES[lot1Man.grade || 3]}）`, price: 180 + (lot1Man.grade || 3) * 80, step: 60, highBidder: '万宝楼护法', isMine: false, closed: false });
    }
    lots.push(
      { id: 'lot_pill', kind: 'pill', refId: 'yuanying', name: '高阶破境丹礼匣（元婴丹+化神丹各1）', price: 220, step: 55, highBidder: '天剑阁执事', isMine: false, closed: false },
      { id: 'lot_mat', kind: 'material', refId: 'starIron', name: '太古星辰精铁×5 + 灵核×3', price: 160, step: 45, highBidder: '血煞宗长老', isMine: false, closed: false }
    );
    if (lots.length < 3) {
      lots.push({ id: 'lot_mat2', kind: 'material', refId: 'spiritCore', name: '九幽灵核×4 + 星辰精铁×3', price: 190, step: 50, highBidder: '玄冰宫客卿', isMine: false, closed: false });
    }
    this.run.activeAuction = {
      year: this.currentYear(),
      lots,
      round: 1,
      logs: [`第 ${this.currentYear()} 年【青州万宝拍卖会】正式开锤！${lots.length} 件重宝现身，各大宗门代表齐聚竞价。`]
    };
    this.run.speed = 0;
    this.save();
    this.emit();
    return { ok: true };
  };

  proto.auctionBid = function (lotIdx) {
    const auc = this.run.activeAuction;
    const lot = auc && auc.lots[lotIdx];
    if (!lot || lot.closed) return { ok: false, msg: '该拍品已成交' };
    if (lot.kind === 'manual' && this.run.manuals.includes(lot.refId)) {
      return { ok: false, msg: '此功法本宗已收录，无需重复竞拍！' };
    }
    const nextPrice = lot.isMine ? lot.price : (lot.price + lot.step);
    if (this.run.stones < nextPrice) return { ok: false, msg: `灵石不足 ${nextPrice}` };

    lot.price = nextPrice;
    lot.isMine = true;
    lot.highBidder = this.run.sectName;
    auc.logs.push(`本宗果断加价至 ${nextPrice} 灵石竞拍「${lot.name}」！`);

    // 55% chance rival counters up to 1.8x initial price, else hammered to player
    if (Math.random() < 0.55 && lot.price < 520) {
      const rival = pickRandom(this.run.sects).name;
      lot.price += lot.step;
      lot.isMine = false;
      lot.highBidder = rival;
      auc.logs.push(`「${rival}」紧追喊价 ${lot.price} 灵石！`);
    } else {
      lot.closed = true;
      this.run.stones -= lot.price;
      if (lot.kind === 'manual') this.grantManualToSect(lot.refId, '万宝拍卖会高价拍得');
      else if (lot.kind === 'pill') {
        this.run.pills.yuanying = (this.run.pills.yuanying || 0) + 1;
        this.run.pills.huashen = (this.run.pills.huashen || 0) + 1;
      } else if (lot.kind === 'material') {
        if (lot.id === 'lot_mat2') {
          this.run.forgeMaterials.spiritCore = (this.run.forgeMaterials.spiritCore || 0) + 4;
          this.run.forgeMaterials.starIron = (this.run.forgeMaterials.starIron || 0) + 3;
        } else {
          this.run.forgeMaterials.starIron = (this.run.forgeMaterials.starIron || 0) + 5;
          this.run.forgeMaterials.spiritCore = (this.run.forgeMaterials.spiritCore || 0) + 3;
        }
      }
      auc.logs.push(`【落锤成交！】本宗以 ${lot.price} 灵石成功拍下「${lot.name}」！`);
      this.addPrestige(10);
    }
    this.save();
    this.emit();
    return { ok: true };
  };

  proto.auctionPass = function (lotIdx) {
    const auc = this.run.activeAuction;
    const lot = auc && auc.lots[lotIdx];
    if (!lot || lot.closed) return;
    lot.closed = true;
    auc.logs.push(`「${lot.name}」由 ${lot.highBidder} 以 ${lot.price} 灵石拍走。`);
    this.save();
    this.emit();
  };

  proto.closeAuction = function () {
    this.run.activeAuction = null;
    this.save();
    this.emit();
  };

  proto.toggleElderDelegation = function (key) {
    if (!this.run.elderDelegation) this.run.elderDelegation = {};
    this.run.elderDelegation[key] = !this.run.elderDelegation[key];
    this.save();
    this.emit();
    return { ok: true };
  };

  // War hooks: support marching squad + guest ally + plunder Grade 3-4 manuals + restore marchers
  proto.startWar = function (sectId, kind, fugitive, marchOpts) {
    origStartWar.call(this, sectId, kind, fugitive);
    const w = this.run.activeWar;
    if (!w) return;
    if (marchOpts) {
      w.myPower = marchOpts.squadPower;
      w.marchMemberIds = marchOpts.memberIds || [];
      w.logs.push(`出征精锐（含盟宗协同）抵达前线，总参战战力：${w.myPower}！`);
    }
    const guest = this.run.worldNpcs.find(n => n.alive && n.guestAlly);
    if (guest) {
      guest.guestAlly = false;
      w.myPower = Math.round(w.myPower * 1.30);
      w.logs.push(`【客卿助阵】「${guest.name}」信守盟约现身助拳，我方战力暴涨 30%！`);
    }
    this.save();
    this.emit();
  };

  proto.warAction = function (cmd) {
    const w = this.run.activeWar;
    const wasFinished = w && w.finished;
    origWarAction.call(this, cmd);
    if (w && !wasFinished && w.finished && w.won) {
      // Plunder Grade 3-4 manual when conquering enemy sect
      if (w.kind === 'attack' || w.kind === 'rebel') {
        const pool = DATA.MANUALS.filter(m => (m.grade || 2) >= 3 && (m.grade || 2) <= 4 && !this.run.manuals.includes(m.id));
        if (pool.length && Math.random() < 0.65) {
          this.grantManualToSect(pickRandom(pool).id, `攻破「${w.enemyName}」抄没藏经阁`);
        }
        this.run.forgeMaterials.starIron = (this.run.forgeMaterials.starIron || 0) + 2;
      }
      // Restore marching members
      if (Array.isArray(w.marchMemberIds)) {
        for (const id of w.marchMemberIds) {
          const d = this.run.disciples.find(x => x.id === id);
          if (d && d.job === 'marching') d.job = 'cultivate';
        }
      }
      addChronicle(this.run, `大战告捷：${this.run.sectName} 击败「${w.enemyName}」！`);
      this.save();
      this.emit();
    }
  };

  proto.closeWarModal = function () {
    const w = this.run.activeWar;
    if (w && Array.isArray(w.marchMemberIds)) {
      for (const id of w.marchMemberIds) {
        const d = this.run.disciples.find(x => x.id === id);
        if (d && d.job === 'marching') d.job = 'cultivate';
      }
    }
    return origCloseWar.call(this);
  };

  // Vendetta bonus vs hated enemy sect + Cangjing Stele manual bonus
  proto.getDisciplePower = function (d) {
    let pwr = origGetDiscPower.call(this, d);
    if (this.run.activeWar && d.vendettaSectId && d.vendettaSectId === this.run.activeWar.sectId) {
      pwr = Math.round(pwr * 1.35);
    }
    return pwr;
  };

  proto.getManualBonus = function (holder, manualId) {
    const res = origGetManualBonus.call(this, holder, manualId);
    const stele = (this.run && this.run.cangjingSteleBonus) || 0;
    if (stele > 0) {
      res.cult *= (1 + stele);
      res.power *= (1 + stele * 0.5);
    }
    return res;
  };

  // Main Tick Extensions: Marches, Public Mines, NPC Politics, Legend Emergence, Elder Delegation & Major Tier Gate
  proto.stepTick = function () {
    if (!this.run || this.run.ended) return;
    if (this.run.activeWar || this.run.activeTournament || this.run.activeTribulation || this.run.activeSummit || this.run.activeDuel || this.run.activeExplore || this.run.activeAuction) {
      return;
    }

    this.initV7RunFields(this.run);

    // Snapshot elders near lifespan limit to detect 坐化留碑
    const oldElders = this.run.disciples
      .filter(d => d.rank === 'elder' && this.getRealm(d.realmIdx).tier >= 2)
      .map(d => ({ id: d.id, name: d.name }));

    origStepTick.call(this);
    if (this.run.ended) return;

    // Evaluate MAJOR tier disciple breakthroughs cleanly with Pill + Contribution gate (without reqExp-1 hack)
    const alchemyElder = this.run.disciples.some(d => d.rank === 'elder' && d.elderRole === 'alchemy');
    const daoAlchLvl = typeof this.getDaoTreeLevel === 'function' ? this.getDaoTreeLevel('dao_alchemy') : 0;
    for (const d of this.run.disciples) {
      const dr = this.getRealm(d.realmIdx);
      const nextR = DATA.REALMS[d.realmIdx + 1];
      if (!nextR || nextR.tier <= dr.tier || nextR.tier < 2 || d.exp < dr.reqExp) continue;

      const reqPillId = DATA.TIER_BREAK_PILL[nextR.tier];
      const basePool = { 2: 0.30, 3: 0.24, 4: 0.18, 5: 0.14, 6: 0.10, 7: 0.08, 8: 0.06 };
      let rate = basePool[nextR.tier] || 0.15;
      if (d.breakPillTier === nextR.tier) {
        rate += 0.30;
      } else if (d.rank !== 'servant' && reqPillId && (this.run.pills[reqPillId] || 0) > 0 && d.contribution >= 35) {
        this.run.pills[reqPillId] -= 1;
        d.contribution -= 35;
        d.breakPillTier = nextR.tier;
        rate += 0.30;
      }
      if (alchemyElder) rate += 0.10;
      if (d.constId === 'innate_dao') rate += 0.15;
      rate += 0.03 * daoAlchLvl;
      rate = clamp(rate, 0.08, 0.96);

      if (Math.random() < rate) {
        d.exp = 0;
        d.realmIdx += 1;
        d.breakPillTier = null;
        d.lastNote = `冲破大境界壁垒，晋入【${nextR.name}】！`;
        this.postMessage('sect', {
          sender: d.name,
          role: DATA.RANKS[d.rank].name,
          avatarImg: this.portraitOf(d),
          text: `弟子积蓄圆满、破而后立，终跨过大境界天堑晋入【${nextR.name}】！`
        });
      } else {
        d.exp = Math.round(dr.reqExp * 0.80);
        d.breakPillTier = null;
        d.lastNote = '冲击大境界失利，急需对应破境丹相助！';
      }
    }

    // 坐化留碑 (Elder passing leaves permanent manual comprehension bonus)
    for (const oe of oldElders) {
      if (!this.run.disciples.some(d => d.id === oe.id) && !this.run.fugitives.some(f => f.name === oe.name)) {
        this.run.cangjingSteleBonus = +clamp((this.run.cangjingSteleBonus || 0) + 0.08, 0, 0.60).toFixed(2);
        this.postMessage('sect', {
          type: 'system',
          text: `【坐化留碑】「${oe.name}」临终将平生感悟刻于藏经阁石碑，全宗功法修习永久 +8%！`
        });
      }
    }

    // Advance Marches (with halfway ambush & home defense check)
    for (let i = this.run.marches.length - 1; i >= 0; i--) {
      const mr = this.run.marches[i];
      mr.remainTicks -= 1;

      // Halfway Ambush check
      if (!mr.ambushed && mr.remainTicks > 0 && mr.kind === 'attack_sect') {
        const allies = (this.run.sectAlliances[mr.targetId] || []).filter(sid => this.run.sects.some(s => s.id === sid && s.relation !== 'vassal'));
        if (allies.length && Math.random() < 0.35) {
          mr.ambushed = true;
          const ambSect = this.run.sects.find(s => s.id === allies[0]);
          const dmgRatio = 0.18;
          mr.squadPower = Math.max(50, Math.round(mr.squadPower * (1 - dmgRatio)));
          this.postMessage('diplomacy', {
            type: 'system',
            text: `【半路截杀！】前往「${mr.targetName}」途中遭其盟友「${ambSect ? ambSect.name : '伏兵'}」伏击，大军战力受损 18%！`
          });
        }
      }

      if (mr.remainTicks <= 0) {
        this.run.marches.splice(i, 1);
        if (mr.kind === 'attack_sect') {
          const sect = this.run.sects.find(s => s.id === mr.targetId);
          this.startWar(mr.targetId, 'attack', null, { squadPower: mr.squadPower, memberIds: mr.memberIds });
          addChronicle(this.run, `远征军抵达「${sect ? sect.name : mr.targetName}」山门，两军决战一触即发！`);
          break; // pause stepTick on modal open
        } else if (mr.kind === 'occupy_mine' || mr.kind === 'mine') {
          const mineDef = DATA.WORLD_MAP.mines.find(x => x.id === mr.targetId);
          const ms = this.run.publicMines.find(x => x.id === mr.targetId);
          if (mineDef && ms) {
            const prevOwner = ms.owner;
            const prevGp = ms.garrisonPower || 0;
            const reqPower = prevOwner && prevOwner !== 'home'
              ? Math.max(mineDef.defPower, prevGp) * 0.85
              : (prevOwner === 'home' ? 0 : mineDef.defPower * 0.85);
            if (mr.squadPower >= reqPower) {
              if (prevOwner === 'home') {
                for (const did of (ms.garrisonIds || [])) {
                  if (!mr.memberIds.includes(did)) {
                    const prevD = this.run.disciples.find(x => x.id === did);
                    if (prevD && prevD.job === 'marching') prevD.job = 'cultivate';
                  }
                }
              } else if (prevOwner && prevOwner !== 'home') {
                const prevSect = this.run.sects.find(s => s.id === prevOwner);
                if (prevSect) {
                  prevSect.attitude = clamp(prevSect.attitude - 28, -100, 100);
                  this.postMessage('diplomacy', {
                    type: 'system',
                    text: `【强夺敌矿！】我宗击败「${prevSect.name}」守军（${prevGp}），夺占【${mineDef.name}】！对方好感 -28！`
                  });
                }
              }
              ms.owner = 'home';
              ms.garrisonIds = mr.memberIds.slice();
              ms.garrisonPower = mr.squadPower;
              if (!prevOwner || prevOwner === 'home') {
                this.postMessage('diplomacy', { type: 'system', text: `【占领灵矿！】我宗精锐成功进驻【${mineDef.name}】，此后每旬稳产矿源！` });
              }
              addChronicle(this.run, `我宗成功夺占公共灵矿【${mineDef.name}】。`);
            } else {
              for (const did of mr.memberIds) {
                const d = this.run.disciples.find(x => x.id === did);
                if (d && d.job === 'marching') d.job = 'cultivate';
              }
              const defLabel = prevOwner && prevOwner !== 'home' ? `敌宗守军(${Math.max(mineDef.defPower, prevGp)})` : `矿灵守军(${mineDef.defPower})`;
              this.postMessage('diplomacy', { type: 'system', text: `【夺矿失利】队伍战力(${mr.squadPower})不敌【${mineDef.name}】${defLabel}，无功而返。` });
            }
          }
        }
      }
    }

    // Home-empty raid warning when marching out
    if (this.run.marches.length > 0 && !this.run.activeWar && Math.random() < 0.14) {
      const homePower = this.getSectTotalPower();
      const totalDeployed = this.run.marches.reduce((s, m) => s + m.squadPower, 0);
      if (homePower < totalDeployed) {
        const hostiles = this.run.sects.filter(s => s.relation === 'neutral' && s.attitude < 20 && !(s.marriedTicks > 0));
        if (hostiles.length) {
          const raider = pickRandom(hostiles);
          this.postMessage('diplomacy', { type: 'system', text: `【调虎离山！】「${raider.name}」趁我宗大军出征老家空虚，突袭山门！` });
          this.startWar(raider.id, 'defend');
          this.save();
          this.emit();
          return;
        }
      }
    }

    // Public Mines starIron drop (stones & herbs are now unified into estimateGrossIncomePerTick & estimateHerbsPerTick!)
    for (const ms of (this.run.publicMines || [])) {
      if (ms.owner === 'home') {
        const def = DATA.WORLD_MAP.mines.find(x => x.id === ms.id);
        if (def && Math.random() < def.starIron) {
          this.run.forgeMaterials.starIron = (this.run.forgeMaterials.starIron || 0) + 1;
        }
      }
    }

    // Disciple Contribution Auto-Redemption from Cangjing
    this.runDiscipleManualRedemption();

    // Elder Delegation Automation
    const del = this.run.elderDelegation || {};
    if (del.alchemyAuto && this.run.tick % 2 === 0 && alchemyElder) {
      const elderDisc = this.run.disciples.find(d => d.rank === 'elder' && d.elderRole === 'alchemy');
      if (elderDisc && elderDisc.loyalty < 55 && !del.lawAuto && Math.random() < 0.35) {
        const steal = Math.min(this.run.stones, 35);
        this.run.stones -= steal;
        this.postMessage('secret', { type: 'system', text: `炼丹长老「${elderDisc.name}」趁托管权限暗中私吞灵石 ${steal}！` });
      } else if (this.run.herbs >= 25 && this.run.stones >= 45 && this.getBuildingLevel('danfang') >= 2) {
        this.craftPill(Math.random() < 0.5 ? 'peiyuan' : 'zhuji');
      }
    }
    const preachElder = this.run.disciples.some(d => d.rank === 'elder' && d.elderRole === 'preach');
    if (del.preachAuto && preachElder) {
      for (const d of this.run.disciples) {
        if (d.manualId) this.advanceManualMastery(d, d.manualId, 12);
      }
    }

    // Periodic World Events every 6 ticks: Market refresh + NPC Politics + Staged Legend Emergence
    if (this.run.tick % 6 === 0) {
      this.run.marketStock = this.rollMarketStock();

      // NPC Sects Clash / Rise
      if (this.run.sects.length >= 2) {
        const a = pickRandom(this.run.sects);
        const b = pickRandom(this.run.sects.filter(x => x.id !== a.id));
        if (a && b && a.power > b.power * 0.85) {
          const gain = Math.round(b.power * 0.08);
          a.power += gain;
          b.power = Math.max(150, Math.round(b.power * 0.92));
          addChronicle(this.run, `「${a.name}」与「${b.name}」争夺青州灵脉爆发大战，「${a.name}」略占上风。`);
        }
      }

      // Emerge next Legend protagonist if year matches
      const curYear = this.currentYear();
      const hiddenLegends = this.run.worldNpcs.filter(n => n.isLegend && n.emerged === false && (DATA.LEGEND_CONFIG[n.id]?.minYear || 1) <= curYear);
      if (hiddenLegends.length) {
        const nxt = pickRandom(hiddenLegends);
        nxt.emerged = true;
        nxt.realmIdx = Math.min(DATA.REALMS.length - 4, Math.max(nxt.realmIdx, Math.min(this.run.master.realmIdx + 2, 16)));
        addChronicle(this.run, `天机骤变！传奇修士「${nxt.name}」正式横空出世，现身青州风云榜！`);
        this.postMessage('fortune', {
          type: 'system',
          avatarImg: this.getNpcPortrait(nxt),
          text: `【传奇现世】名动青州的「${nxt.name}」今日正式入榜！可在「榜单」查看其专属机缘委托。`
        });
      }
    }

    // Triennial Grand Auction (Year 3, 6, 9... at Xun 6)
    const curYear = this.currentYear();
    const curXun = (this.run.tick % 12) + 1;
    if (curYear >= 3 && curYear % 3 === 0 && curXun === 6 && !this.run.activeAuction) {
      this.openAuction();
    }

    this.save();
    this.emit();
  };
})(typeof window !== 'undefined' ? window : globalThis);
