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

  function pickRandom(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function uid(prefix) {
    return (prefix || 'v12') + '_' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
  }

  const origInitV10 = proto.initV10RunFields;
  const origStartNewRun = proto.startNewRun;
  const origCreateDisciple = proto.createDisciple;
  const origGetBuildingCost = proto.getBuildingCost;
  const origEstimateIncome = proto.estimateIncomePerTick;
  const origPoachNpc = proto.poachNpc;
  const origRedeemBlessing = proto.redeemInstantBlessing;
  const origResolveApproval = proto.resolveApproval;
  const origSyncCodex = proto.syncCodexAndAchievements;
  const origCheckAch = proto.checkAchievementCondition;
  const origStepTick = proto.stepTick;

  const REMOVED_CELEBS = new Set(['npc_taibai', 'npc_haotian']);

  // 1. Purge celebrities & initialize v12 AI / economy fields
  proto.purgeCelebritiesFromRun = function (run) {
    if (!run || !Array.isArray(run.worldNpcs)) return;
    run.worldNpcs = run.worldNpcs.filter(n => n && !n.isLegend && !REMOVED_CELEBS.has(n.id));
    for (const n of DATA.WORLD_NPCS) {
      if (!n.isLegend && !REMOVED_CELEBS.has(n.id) && !run.worldNpcs.some(x => x.id === n.id)) {
        run.worldNpcs.push(Object.assign({ alive: true, recruited: false, relation: 0, defeated: false, exp: 0, emerged: true }, n));
      }
    }
    if (Array.isArray(run.disciples)) {
      for (const d of run.disciples) {
        if (d && d.isLegend) d.isLegend = false;
      }
    }
  };

  proto.initV12RunFields = function (run) {
    if (!run) return;
    this.purgeCelebritiesFromRun(run);
    for (const n of (run.worldNpcs || [])) {
      if (typeof n.exp !== 'number') n.exp = 0;
      if (typeof n.emerged !== 'boolean') n.emerged = true;
    }
    for (const s of (run.sects || [])) {
      if (typeof s.basePowerInit !== 'number') s.basePowerInit = s.power;
      if (!s.strategy) {
        s.strategy = s.attitude < -15 ? 'expand' : (s.power < 700 ? 'develop' : 'mine');
      }
      if (!s.strategyReason) {
        s.strategyReason = s.strategy === 'expand' ? '四出巡猎，图谋扩土' : '稳扎稳打，培养门下天骄';
      }
      if (!s.aiMemory || typeof s.aiMemory !== 'object') {
        s.aiMemory = { lastProdigyTick: 0, lastActionTick: 0, coalitionNotified: false };
      }
      if (typeof s.basePowerSnapshot !== 'number') s.basePowerSnapshot = s.power;
    }
    if (typeof run.grossLastTick !== 'number') run.grossLastTick = 0;
    if (typeof run.upkeepLastTick !== 'number') run.upkeepLastTick = 0;
  };

  proto.initV10RunFields = function (run) {
    if (typeof origInitV10 === 'function') origInitV10.call(this, run);
    this.initV12RunFields(run);
  };

  proto.startNewRun = function (isInitial) {
    origStartNewRun.call(this, isInitial);
    this.initV12RunFields(this.run);

    // Repurpose legend_jade ('招贤纳士令') effect cleanly without celebrity legends
    const setup = (this.meta && this.meta.selectedSetup) || {};
    const hSet = new Set([setup.heirloom, setup.heirloom2].filter(x => x && x !== 'none'));
    if (hSet.has('legend_jade')) {
      const goodRoots = ['three_true', 'two_wood_water', 'two_fire_gold', 'single_gold', 'single_wood'];
      const goodConsts = ['azure_lotus', 'jade_pill', 'vajra_body', 'star_body'];
      const rec = this.createDisciple({
        forcedRank: 'inner',
        forcedRealm: 4,
        forcedRoot: pickRandom(goodRoots),
        forcedConst: pickRandom(goodConsts),
        forcedPers: ['loyal_heart', 'diligent']
      });
      rec.loyalty = 92;
      this.run.disciples.push(rec);
      this.run.pills.peiyuan = (this.run.pills.peiyuan || 0) + 1;
    }
    this.save();
    this.emit();
  };

  proto.redeemInstantBlessing = function (id) {
    if (id === 'bl_legend') {
      const def = (DATA.SHOP_INSTANT_BLESSINGS || []).find(x => x.id === id);
      if (!def) return { ok: false, msg: '未知赐福' };
      if (this.run.ended) return { ok: false, msg: '此世已终结，请转世后兑换' };
      if ((this.run.usedBlessings || []).includes(id)) return { ok: false, msg: '此项当世已兑换过' };
      if (this.meta.daoPoints < def.cost) return { ok: false, msg: `轮回点不足（需要 ${def.cost} 点）` };

      this.meta.daoPoints -= def.cost;
      this.run.usedBlessings.push(id);
      if (typeof this.postRecruitBatch === 'function') this.postRecruitBatch(3);
      this.postMessage('sect', { type: 'system', text: `【轮回即时赐福】消耗 ${def.cost} 轮回点兑换「${def.name}」，在山门招新频道加开一场特招会！` });
      this.save();
      this.emit();
      return { ok: true, msg: '已发布青云聚贤帖，请前往「山门传讯-招新」钦点弟子！' };
    }
    return origRedeemBlessing.call(this, id);
  };

  // 2. Strict Tiered Rarity Roll (Curb 麒麟子 & Peerless Constitution Flooding)
  proto.rollTieredRoot = function (luckBonus) {
    const all = DATA.ROOTS || [];
    const mythicPool = all.filter(r => (r.weight || 1) <= 1.2);
    const geniusPool = all.filter(r => (r.weight || 1) > 1.2 && (r.weight || 1) <= 4.5);
    const goodPool = all.filter(r => (r.weight || 1) > 4.5 && (r.weight || 1) <= 16);
    const commonPool = all.filter(r => (r.weight || 1) > 16);

    const pMythic = 0.0025 + luckBonus * 0.12;
    const pGenius = 0.025 + luckBonus * 0.45;
    const pGood = 0.25 + luckBonus * 0.70;

    const r = Math.random();
    if (r < pMythic && mythicPool.length) return pickRandom(mythicPool);
    if (r < pMythic + pGenius && geniusPool.length) return pickRandom(geniusPool);
    if (r < pMythic + pGenius + pGood && goodPool.length) return pickRandom(goodPool);
    return pickRandom(commonPool.length ? commonPool : all);
  };

  proto.rollTieredConstitution = function (luckBonus) {
    const all = DATA.CONSTITUTIONS || [];
    const mythicPool = all.filter(c => c.rarity === '神话' || c.rarity === '传说' || c.rarity === '绝世');
    const rarePool = all.filter(c => c.rarity === '稀有' || c.rarity === '奇遇');
    const goodPool = all.filter(c => c.rarity === '良才');
    const commonPool = all.filter(c => c.id === 'mortal' || c.rarity === '普通');

    const pMythic = 0.0025 + luckBonus * 0.12;
    const pRare = 0.065 + luckBonus * 0.75;
    const pGood = 0.20 + luckBonus * 0.55;

    const r = Math.random();
    if (r < pMythic && mythicPool.length) return pickRandom(mythicPool);
    if (r < pMythic + pRare && rarePool.length) return pickRandom(rarePool);
    if (r < pMythic + pRare + pGood && goodPool.length) return pickRandom(goodPool);
    return pickRandom(commonPool.length ? commonPool : all);
  };

  proto.createDisciple = function (opts) {
    opts = opts || {};
    const yingxianLvl = this.run ? this.getBuildingLevel('yingxian') : 0;
    const daoLuck = typeof this.getDaoTreeLevel === 'function' ? this.getDaoTreeLevel('dao_luck') : 0;
    const hasSonOfLuck = this.run && this.hasMasterConst('son_of_luck');
    const luckBonus = clamp(yingxianLvl * 0.012 + daoLuck * 0.006 + (hasSonOfLuck ? 0.018 : 0), 0, 0.09);

    const patchedOpts = Object.assign({}, opts);
    if (!patchedOpts.forcedRoot && !patchedOpts.forcedRootPool) {
      patchedOpts.forcedRoot = this.rollTieredRoot(luckBonus).id;
    }
    if (!patchedOpts.forcedConst) {
      patchedOpts.forcedConst = this.rollTieredConstitution(luckBonus).id;
    }
    return origCreateDisciple.call(this, patchedOpts);
  };

  // 3. Rebalanced Economy: Steep Building Cost Curve & Disciple/Building Upkeep
  proto.getBuildingCost = function (id) {
    const b = DATA.BUILDINGS.find(x => x.id === id);
    if (!b) return 999999;
    const lvl = this.getBuildingLevel(id);
    if (lvl >= b.maxLevel) return null;
    const mults = DATA.V12_BUILDING_MULTS || [1.5, 4.2, 10.5, 24.0, 52.0];
    const base = b.baseCost * (mults[lvl] || Math.pow(lvl + 1, 2.2));
    const bLvl = typeof this.getDaoTreeLevel === 'function' ? this.getDaoTreeLevel('dao_build') : 0;
    const discount = Math.min(0.45, 0.08 * bLvl);
    return Math.max(15, Math.round(base * (1 - discount)));
  };

  const origEstimateHerbs = proto.estimateHerbsPerTick;

  proto.estimateGrossIncomePerTick = function () {
    const raw = origEstimateIncome.call(this);
    let mineStones = 0;
    if (this.run && Array.isArray(this.run.publicMines)) {
      for (const ms of this.run.publicMines) {
        if (ms.owner === 'home') {
          const def = DATA.WORLD_MAP && Array.isArray(DATA.WORLD_MAP.mines) && DATA.WORLD_MAP.mines.find(x => x.id === ms.id);
          if (def) mineStones += (def.stones || 0);
        }
      }
    }
    return Math.round(raw * 0.85) + mineStones;
  };

  proto.estimateHerbsPerTick = function () {
    let herbs = typeof origEstimateHerbs === 'function' ? origEstimateHerbs.call(this) : 0;
    if (this.run && Array.isArray(this.run.publicMines)) {
      for (const ms of this.run.publicMines) {
        if (ms.owner === 'home') {
          const def = DATA.WORLD_MAP && Array.isArray(DATA.WORLD_MAP.mines) && DATA.WORLD_MAP.mines.find(x => x.id === ms.id);
          if (def) herbs += (def.herbs || 0);
        }
      }
    }
    return herbs;
  };

  proto.estimateUpkeepPerTick = function () {
    const r = this.run;
    if (!r) return 0;
    const rates = DATA.V12_RANK_UPKEEP || { servant: 0, outer: 1, inner: 3, true: 7, elder: 14 };
    let up = 0;
    for (const d of (r.disciples || [])) {
      up += rates[d.rank] || 0;
    }
    for (const [bid, lvl] of Object.entries(r.buildings || {})) {
      if (bid === 'lingtian') continue; // 灵田是产出建筑不收维护费
      const n = Number(lvl) || 0;
      if (n >= 3) up += (n - 2) * 2;
    }
    return Math.round(up);
  };

  proto.estimateIncomePerTick = function () {
    return Math.round(this.estimateGrossIncomePerTick() - this.estimateUpkeepPerTick());
  };

  // Tighten poaching rival sect prodigies
  proto.poachNpc = function (npcId) {
    const n = (this.run.worldNpcs || []).find(x => x.id === npcId && x.alive && !x.recruited);
    if (!n) return { ok: false, msg: '未找到该修士' };
    if (!n.poachable || n.role === 'master') return { ok: false, msg: '一宗之主岂肯轻易背弃祖业，无法挖角！' };
    if ((this.run.master && this.run.master.ap) < 1) return { ok: false, msg: '本旬宗主行动点(AP)已用尽' };
    const mTier = this.getRealm(this.run.master.realmIdx).tier;
    const nTier = this.getRealm(n.realmIdx).tier;
    if (n.realmIdx > this.run.master.realmIdx + 1 || nTier > mTier + 1) {
      return { ok: false, msg: `「${n.name}」境界高出宗主，绝不肯轻易屈居门下！` };
    }
    const v4Cost = Math.round(110 + nTier * 65);
    const v12Cost = n.sectId ? (220 + n.realmIdx * 35) : v4Cost;
    if (n.sectId) {
      if ((n.relation || 0) < 75) {
        return { ok: false, msg: `「${n.name}」身为名门天骄，需好感 ≥ 75 方有机会挖角（当前 ${n.relation || 0}）` };
      }
      if (this.run.stones < v12Cost) {
        return { ok: false, msg: `重金礼聘宗门天骄需要 ${v12Cost} 灵石` };
      }
    }
    const quote = typeof this.getPoachChance === 'function' ? this.getPoachChance(npcId) : null;
    const res = origPoachNpc.call(this, npcId);
    if (n.sectId && res && (res.ok || (res.msg && !res.msg.includes('AP') && !res.msg.includes('灵石不足')))) {
      const extraCost = v12Cost - v4Cost;
      if (extraCost !== 0) {
        this.run.stones = Math.max(0, this.run.stones - extraCost);
      }
      const rivalSect = this.run.sects.find(s => s.id === n.sectId);
      if (rivalSect && !res.ok) rivalSect.attitude = clamp(rivalSect.attitude - 15, -100, 100);
      this.save();
      this.emit();
    }
    if (res && typeof res.msg === 'string' && quote) {
      res.msg = res.msg.replace(/成功率 \d+%/, `成功率 ${quote.pct}%`);
    }
    return res;
  };

  // 4. Living Rival Sects: Prodigy Spawning, NPC Realm Growth & Thinking Geopolitical AI
  proto.spawnRivalSectProdigy = function (sect) {
    if (!sect || !this.run) return null;
    const used = new Set([
      ...(this.run.disciples || []).map(d => d.name),
      ...(this.run.worldNpcs || []).map(n => n.name)
    ]);
    const cfg = (DATA.SECT_CULT_PATHS && DATA.SECT_CULT_PATHS[sect.id]) || {
      cultPath: 'sword',
      roleTitle: '天骄',
      prodigyConstPool: ['sword_bone', 'thunder_war', 'star_body']
    };
    const isStrongSect = sect.power >= 2000;
    const eliteRoll = Math.random();
    const rootPool = isStrongSect && eliteRoll < 0.25
      ? ['single_gold', 'single_fire', 'single_wood', 'thunder_mut', 'ice_mut', 'sword_mut']
      : ['three_true', 'two_wood_water', 'two_fire_gold', 'single_gold', 'single_water'];
    const rootObj = this.getRoot(pickRandom(rootPool));

    // Rival 麒麟子 chance (higher for grand sects)
    let constId;
    if (eliteRoll < (isStrongSect ? 0.18 : 0.07)) {
      const rarePool = ['ancient_holy', 'innate_dao', 'sword_bone', 'nether_demon', 'thunder_war'];
      constId = pickRandom(rarePool);
    } else {
      constId = pickRandom(cfg.prodigyConstPool);
    }
    const constObj = this.getConst(constId);
    const talents = (DATA.TALENTS || []).filter(t => !t.exclusive);
    const tal = talents.length ? pickRandom(talents) : { id: 't_diligent' };
    const realmBase = Math.min(20, Math.max(5, Math.floor(Math.log2(Math.max(250, sect.power) / 180) * 3.4) + randInt(1, 4)));
    const gender = (sect.id === 'xuanbing' || constId === 'pure_yin' || Math.random() < 0.4) ? 'f' : 'm';
    const portrait = gender === 'f' ? randInt(6, 11) : randInt(0, 5);
    const name = DATA.randomName(used);

    const npc = {
      id: uid('rprod'),
      name,
      sectId: sect.id,
      sectName: sect.name,
      role: 'prodigy',
      roleTitle: constObj.rarity === '传说' || constObj.rarity === '绝世' ? `${cfg.roleTitle}·麒麟子` : cfg.roleTitle,
      cultPath: cfg.cultPath,
      age: randInt(17, 24),
      realmIdx: realmBase,
      rootId: rootObj.id,
      constId: constObj.id,
      talentId: tal.id,
      portrait,
      poachable: true,
      alive: true,
      recruited: false,
      relation: 0,
      defeated: false,
      exp: 0,
      emerged: true,
      desc: `「${sect.name}」新近收归门下的${constObj.name}苗子，正值锐意进取之年。`
    };
    this.run.worldNpcs.push(npc);

    // Prodigy elevates sect strength modestly
    const isRare = constObj.rarity === '传说' || constObj.rarity === '绝世';
    const powerBump = Math.round(Math.min(360, sect.power * (isRare ? 0.03 : 0.015) + 30));
    sect.power += powerBump;
    if (sect.aiMemory) sect.aiMemory.lastProdigyTick = this.run.tick;

    const note = `「${sect.name}」吸纳门下新锐【${npc.name}】（${constObj.name} · ${this.getRealm(npc.realmIdx).name}），宗门气象大振！`;
    if (typeof SectOA.addWorldChronicle === 'function') SectOA.addWorldChronicle(this.run, note);
    else if (Array.isArray(this.run.worldChronicle)) {
      this.run.worldChronicle.unshift({ date: `第${this.currentYear()}年`, text: note });
      if (this.run.worldChronicle.length > 18) this.run.worldChronicle.pop();
    }
    if (constObj.rarity === '传说' || constObj.rarity === '绝世') {
      this.postMessage('diplomacy', { type: 'system', text: `【他宗麒麟子出世】${note}` });
    }
    return npc;
  };

  proto.growRivalSectsAndProdigies = function () {
    const r = this.run;
    if (!r) return;

    // 1. Living NPCs in Qingzhou cultivate & advance realms over the years
    for (const n of (r.worldNpcs || [])) {
      if (!n.alive || n.recruited) continue;
      if (r.tick % 12 === 0) n.age += 1;
      const curRealm = this.getRealm(n.realmIdx);
      const root = this.getRoot(n.rootId);
      const con = this.getConst(n.constId);
      const gain = Math.round((14 + curRealm.tier * 9) * (root.cultMult || 1) * (1 + (con.cultBonus || 0)));
      n.exp = (n.exp || 0) + gain;

      const nextR = DATA.REALMS[n.realmIdx + 1];
      if (nextR && n.realmIdx < 25 && n.exp >= curRealm.reqExp * 1.15) {
        n.exp = 0;
        n.realmIdx += 1;
        if (nextR.tier > curRealm.tier && nextR.tier >= 3) {
          const msg = `风云榜修士「${n.name}」(${n.sectName}) 破关踏入【${nextR.name}】！`;
          if (Array.isArray(r.worldChronicle)) {
            r.worldChronicle.unshift({ date: `第${this.currentYear()}年`, text: msg });
            if (r.worldChronicle.length > 18) r.worldChronicle.pop();
          }
        }
      }
    }

    // 2. Rival Sects grow with logistic damping so players can catch up without 180k inflation
    if (r.tick % 6 === 0) {
      const mPower = this.getSectTotalPower();
      for (const s of (r.sects || [])) {
        if (s.relation === 'destroyed') continue;
        const ownedMines = (r.publicMines || []).filter(m => m.owner === s.id).length;
        const prodigyCount = (r.worldNpcs || []).filter(n => n.sectId === s.id && n.alive && !n.recruited).length;
        const stratMult = s.strategy === 'develop' ? 1.25 : (s.strategy === 'contain' ? 1.15 : (s.strategy === 'recover' ? 0.65 : 1.0));
        const softCap = Math.min(48000, Math.max(2200, (s.basePowerInit || 500) * 6.5));
        const damp = Math.max(0.10, 1 - s.power / softCap);
        const pctRate = (0.004 + Math.min(0.006, prodigyCount * 0.0015)) * stratMult * damp;
        let growth = Math.round(s.power * pctRate) + ownedMines * 10 + Math.round(6 * damp);
        if (mPower > s.power * 2.2 && s.relation === 'neutral') {
          const cap = Math.max(18, Math.round(s.power * 0.025));
          growth += Math.min(cap, Math.round((mPower - s.power) * 0.004));
        }
        s.power = Math.min(60000, s.power + Math.max(4, growth));
      }
    }

    // 3. Periodically spawn new rival sect prodigies (every 18 ticks / 1.5 years)
    if (r.tick >= 12 && r.tick % 18 === 0) {
      const eligible = (r.sects || []).filter(s => {
        if (s.relation !== 'neutral') return false;
        const cnt = (r.worldNpcs || []).filter(n => n.sectId === s.id && n.role === 'prodigy' && n.alive && !n.recruited).length;
        return cnt < 4;
      });
      if (eligible.length) {
        const chosen = pickRandom(eligible);
        this.spawnRivalSectProdigy(chosen);
      }
    }
  };

  proto.evaluateSectStrategy = function (sect) {
    const r = this.run;
    const myPower = this.getSectTotalPower();
    const neutrals = (r.sects || []).filter(s => s.relation === 'neutral');
    const avgPower = neutrals.length ? neutrals.reduce((acc, x) => acc + x.power, 0) / neutrals.length : 1500;
    const playerMines = (r.publicMines || []).filter(m => m.owner === 'home').length;
    const vassals = (r.sects || []).filter(s => s.relation === 'vassal').length;
    const playerThreat = myPower / Math.max(500, avgPower) + vassals * 0.35 + playerMines * 0.25;
    const myMines = (r.publicMines || []).filter(m => m.owner === sect.id).length;
    const freeMine = (r.publicMines || []).find(m => !m.owner && !(m.id === 'mine_jade' && sect.power >= 2000 && r.tick < 72));
    const freeDef = freeMine ? (DATA.WORLD_MAP.mines || []).find(x => x.id === freeMine.id) : null;

    if (sect.power < (sect.basePowerSnapshot || 500) * 0.72) {
      sect.strategy = 'recover';
      sect.strategyReason = '宗门早前战损较重，正在整顿山门恢复元气';
    } else if (sect.relation === 'neutral' && playerThreat >= 1.55 && sect.attitude < 25) {
      sect.strategy = 'contain';
      sect.strategyReason = `忌惮「${r.sectName}」势大崛起，联合诸宗抱团抗衡`;
    } else if (r.tick >= 36 && myMines === 0 && freeMine && freeDef && sect.power >= freeDef.defPower * 0.9) {
      sect.strategy = 'mine';
      sect.strategyReason = `觊觎无主公共灵矿【${freeDef.name}】，遣门下高手筹备抢占`;
    } else if (sect.greed >= 0.55 && neutrals.some(o => o.id !== sect.id && sect.power > o.power * 1.25)) {
      sect.strategy = 'expand';
      sect.strategyReason = '麾下战意正盛，正在寻隙吞并弱邻与夺矿';
    } else if (sect.attitude >= 15 && playerThreat >= 1.15) {
      sect.strategy = 'diplomacy';
      sect.strategyReason = `见青云声望日隆，意欲交好结盟以求守望相助`;
    } else {
      sect.strategy = 'develop';
      sect.strategyReason = '深耕洞府灵脉，全力栽培本宗天骄弟子破境';
    }
    sect.basePowerSnapshot = Math.max(sect.basePowerSnapshot || sect.power, Math.round(sect.power * 0.85));
    return sect.strategy;
  };

  proto.runIntelligentSectAI = function () {
    const r = this.run;
    if (!r || r.activeWar || r.tick < 6 || r.tick % 6 !== 0) return;

    const myPower = this.getSectTotalPower();
    const record = (text) => {
      if (Array.isArray(r.worldChronicle)) {
        r.worldChronicle.unshift({ date: `第${this.currentYear()}年`, text });
        if (r.worldChronicle.length > 18) r.worldChronicle.pop();
      }
    };

    for (const s of (r.sects || [])) {
      this.evaluateSectStrategy(s);

      // Vassal rebellion check if vassal rebounds close to player strength
      if (s.relation === 'vassal' && s.power >= myPower * 0.68 && s.attitude < 20 && Math.random() < 0.35) {
        s.relation = 'neutral';
        s.attitude = -35;
        const msg = `【附属反叛！】「${s.name}」实力恢复（战力 ${s.power}），撕毁附属契约重立门庭！`;
        this.postMessage('diplomacy', { type: 'system', text: msg });
        record(msg);
        continue;
      }

      if (s.relation !== 'neutral') continue;

      if (s.strategy === 'contain') {
        // Seek alliance with another threatened sect
        const partner = (r.sects || []).find(o => o.id !== s.id && o.relation === 'neutral' && o.attitude < 35 && !(r.sectAlliances[s.id] || []).includes(o.id));
        if (partner && Math.random() < 0.45) {
          r.sectAlliances[s.id] = r.sectAlliances[s.id] || [];
          r.sectAlliances[partner.id] = r.sectAlliances[partner.id] || [];
          r.sectAlliances[s.id].push(partner.id);
          r.sectAlliances[partner.id].push(s.id);
          const msg = `【合纵抗霸】忌惮我宗扩张，「${s.name}」与「${partner.name}」正式缔结攻守同盟！`;
          record(msg);
          if (!s.aiMemory.coalitionNotified) {
            s.aiMemory.coalitionNotified = true;
            this.postMessage('diplomacy', { type: 'system', text: msg });
          }
        }
      } else if (s.strategy === 'mine' && r.tick >= 36 && Math.random() < 0.55) {
        // Claim unowned mine (leave starter mine_jade open early) OR raid a poorly defended rival/player mine
        const sOwnedMines = (r.publicMines || []).filter(ms => ms.owner === s.id).length;
        const targetMine = (r.publicMines || []).find(ms => {
          const def = (DATA.WORLD_MAP.mines || []).find(x => x.id === ms.id);
          if (!def) return false;
          if (!ms.owner) {
            if (sOwnedMines >= 1) return false;
            if (ms.id === 'mine_jade' && s.power >= 2000 && r.tick < 72) return false;
            return s.power >= def.defPower * 0.9;
          }
          if (ms.owner === 'home') return !(s.marriedTicks > 0) && s.attitude < 10 && s.power * 0.34 > (ms.garrisonPower || def.defPower);
          if (ms.owner !== s.id) {
            const ownerSect = r.sects.find(o => o.id === ms.owner);
            return ownerSect && s.power > ownerSect.power * 1.15;
          }
          return false;
        });
        if (targetMine) {
          const def = DATA.WORLD_MAP.mines.find(x => x.id === targetMine.id);
          if (targetMine.owner === 'home') {
            const msg = `【灵矿告急】「${s.name}」遣精锐突袭【${def ? def.name : targetMine.id}】，驻守弟子立即迎战！`;
            this.postMessage('diplomacy', { type: 'system', text: msg });
            record(msg);
            this.startMineDefense(s.id, targetMine.id);
            return;
          }
          targetMine.owner = s.id;
          targetMine.garrisonIds = [];
          targetMine.garrisonPower = Math.max(def ? def.defPower : 300, Math.round(s.power * 0.32));
          record(`「${s.name}」遣精锐夺占青州公共灵矿【${def ? def.name : targetMine.id}】。`);
        }
      } else if (s.strategy === 'diplomacy' && Math.random() < 0.25 && (!s.aiMemory.lastActionTick || r.tick - s.aiMemory.lastActionTick >= 24)) {
        s.aiMemory.lastActionTick = r.tick;
        this.postMessage('diplomacy', {
          type: 'approval',
          sender: s.name,
          role: '宗门使者',
          avatarImg: DATA.ASSETS.sects[s.id],
          text: `「${s.name}」使者携带灵草登门拜山，望与「${r.sectName}」互通有无、守望相助：`,
          approval: {
            id: uid('ally'),
            kind: 'sect_ally_plea',
            title: `「${s.name}」缔交友好国书`,
            payload: { sectId: s.id },
            resolved: false,
            resolutionText: '',
            actions: [
              { id: 'accept', label: '准予修好 (+25好感 · 得35灵草)', style: 'primary' },
              { id: 'extort', label: '趁机索要岁币 (+140灵石 · 好感-35)', style: 'danger' },
              { id: 'decline', label: '礼貌回绝', style: 'ghost' }
            ]
          }
        });
      }
    }
  };

  proto.resolveApproval = function (channelId, msgId, actionId, extra) {
    const ch = this.run && this.run.channels && this.run.channels[channelId];
    const msg = ch ? ch.messages.find(m => m.id === msgId) : null;
    const app = msg && msg.approval;
    if (app && !app.resolved && app.kind === 'sect_ally_plea') {
      const s = this.run.sects.find(x => x.id === app.payload.sectId);
      app.resolved = true;
      if (actionId === 'accept' && s) {
        s.attitude = clamp(s.attitude + 25, -100, 100);
        this.run.herbs += 35;
        app.resolutionText = `与「${s.name}」签下修好文书，获赠灵草 35 株。`;
      } else if (actionId === 'extort' && s) {
        s.attitude = clamp(s.attitude - 35, -100, 100);
        this.run.stones += 140;
        app.resolutionText = `强索岁币 140 灵石，「${s.name}」含恨而归。`;
      } else {
        app.resolutionText = '婉拒了对方使者。';
      }
      this.save();
      this.emit();
      return;
    }
    return origResolveApproval.call(this, channelId, msgId, actionId, extra);
  };

  // Update codex & achievement so ach_legend_ally & codex.legends track Qingzhou rival prodigies & masters
  proto.checkAchievementCondition = function (checkKey) {
    if (checkKey === 'legend_1') {
      const npcs = (this.run && this.run.worldNpcs) || [];
      return npcs.some(n => !n.isLegend && (n.recruited || n.guestAlly));
    }
    return origCheckAch.call(this, checkKey);
  };

  proto.syncCodexAndAchievements = function (silent) {
    const res = origSyncCodex.call(this, silent);
    if (this.meta && this.meta.codex && this.run) {
      for (const n of (this.run.worldNpcs || [])) {
        if (!n.isLegend && (n.recruited || n.guestAlly || n.defeated || (n.relation || 0) >= 20)) {
          if (!this.meta.codex.legends.includes(n.id)) this.meta.codex.legends.push(n.id);
        }
      }
    }
    return res;
  };

  // 5. stepTick Hook: Passive Exp Pacing, Upkeep Enforcement, Rival AI (with full modal guard)
  proto.stepTick = function () {
    if (!this.run || this.run.ended) return;
    if (this.run.activeWar || this.run.activeTournament || this.run.activeTribulation || this.run.activeSummit || this.run.activeDuel || this.run.activeExplore || this.run.activeAuction || this.run.activeStory || this.run.activeAscensionModal) {
      return;
    }

    const r = this.run;
    const preMasterExp = r.master.exp || 0;
    const preDiscExp = new Map((r.disciples || []).map(d => [d.id, d.exp || 0]));

    r.grossLastTick = this.estimateGrossIncomePerTick();
    r.upkeepLastTick = this.estimateUpkeepPerTick();

    origStepTick.call(this);
    if (r.ended) return;

    // Dampen passive tick cultivation exp gain (0.64x) without slashing breakthroughs or expedition spikes
    if ((r.master.exp || 0) > preMasterExp) {
      const delta = r.master.exp - preMasterExp;
      r.master.exp = preMasterExp + Math.max(1, Math.round(delta * 0.64));
    }
    for (const d of (r.disciples || [])) {
      const prev = preDiscExp.get(d.id);
      if (prev !== undefined && d.exp > prev) {
        d.exp = prev + Math.max(1, Math.round((d.exp - prev) * 0.64));
      }
    }

    // Treasury deficit guard
    if (r.stones < 0) {
      r.stones = 0;
      for (const d of (r.disciples || [])) {
        if (d.rank === 'inner' || d.rank === 'true' || d.rank === 'elder') {
          d.loyalty = clamp(d.loyalty - 1, 0, 100);
        }
      }
      if (r.tick % 6 === 0) {
        this.postMessage('sect', { type: 'system', text: '【灵石告急】宗门俸禄入不敷出，核心门人心生怨气！请削减高阶冗余或抢占灵矿。' });
      }
    }

    // Living Rival Sects, Prodigies & Intelligent Geopolitical AI
    if (r.activeWar) {
      this.save();
      this.emit();
      return;
    }
    this.growRivalSectsAndProdigies();
    this.runIntelligentSectAI();
    this.save();
    this.emit();
  };
})(typeof window !== 'undefined' ? window : globalThis);
