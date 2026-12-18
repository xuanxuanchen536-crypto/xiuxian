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

  function uid(prefix) {
    return (prefix || 'v9') + '_' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
  }

  const origInitV7 = proto.initV7RunFields;
  const origStartNewRun = proto.startNewRun;
  const origHasMasterConst = proto.hasMasterConst;
  const origGetMasterPower = proto.getMasterPower;
  const origEstimateIncome = proto.estimateIncomePerTick;
  const origEstimateHerbs = proto.estimateHerbsPerTick;
  const origGetBuildingCost = proto.getBuildingCost;
  const origGetCraftChance = proto.getCraftChance;
  const origGetForgeProbs = proto.getForgeProbabilities;
  const origCalcTravel = proto.calcMapTravelTicks;
  const origAdvanceMastery = proto.advanceManualMastery;
  const origMasterBreak = proto.masterBreakthrough;
  const origGrantManual = proto.grantManualToSect;
  const origForge = proto.forgeArtifact;
  const origBuyMarket = proto.buyMarketItem;
  const origAuctionBid = proto.auctionBid;
  const origStepTick = proto.stepTick;

  // 1. State Init & Migration
  proto.initV9RunFields = function (run) {
    if (this.meta) {
      if (!this.meta.daoTree) this.meta.daoTree = {};
      if (this.meta.selectedSetup && !this.meta.selectedSetup.heirloom2) {
        this.meta.selectedSetup.heirloom2 = 'none';
      }
    }
    if (!run) return;
    run.masterAuto = Object.assign({
      autoBreak: true,
      autoTrib: true,
      tribMinRate: 0.70,
      autoEquipMaster: true,
      autoEquipAll: true,
      autoExpPill: false
    }, run.masterAuto || {});
    if (!Array.isArray(run.usedBlessings)) run.usedBlessings = [];
  };

  proto.initV7RunFields = function (run) {
    origInitV7.call(this, run);
    this.initV9RunFields(run);
  };

  // 2. Permanent Dao Tree & Expanded Reincarnation Methods
  proto.getDaoTreeLevel = function (id) {
    return (this.meta && this.meta.daoTree && this.meta.daoTree[id]) || 0;
  };

  proto.getDaoTreeCost = function (id) {
    const def = (DATA.SHOP_DAO_TREE || []).find(x => x.id === id);
    if (!def) return null;
    const lvl = this.getDaoTreeLevel(id);
    if (lvl >= def.maxLvl) return null;
    if (Array.isArray(def.costs)) return def.costs[lvl];
    return def.baseCost * (lvl + 1);
  };

  proto.upgradeDaoTree = function (id) {
    const def = (DATA.SHOP_DAO_TREE || []).find(x => x.id === id);
    if (!def) return { ok: false, msg: '未知轮回道果' };
    const lvl = this.getDaoTreeLevel(id);
    if (lvl >= def.maxLvl) return { ok: false, msg: `【${def.name}】已修至圆满` };
    const cost = this.getDaoTreeCost(id);
    if (this.meta.daoPoints < cost) return { ok: false, msg: `轮回点不足（需要 ${cost} 点）` };

    this.meta.daoPoints -= cost;
    this.meta.daoTree[id] = lvl + 1;
    this.save();
    this.emit();
    return { ok: true, msg: `【${def.name}】升至 Lv.${lvl + 1}！` };
  };

  proto.buyOrSelectHeirloomSlot = function (slotIdx, itemId) {
    const item = DATA.SHOP_HEIRLOOMS.find(x => x.id === itemId);
    if (!item) return { ok: false, msg: '未找到前世秘宝' };
    const unlocked = this.meta.unlockedPerks.heirlooms;
    if (!unlocked.includes(itemId)) {
      if (this.meta.daoPoints < item.cost) return { ok: false, msg: `轮回点不足（需要 ${item.cost} 点）` };
      this.meta.daoPoints -= item.cost;
      unlocked.push(itemId);
    }
    const s = this.meta.selectedSetup;
    if (slotIdx === 2) {
      if (itemId !== 'none' && s.heirloom === itemId) s.heirloom = 'none';
      s.heirloom2 = itemId;
    } else {
      if (itemId !== 'none' && s.heirloom2 === itemId) s.heirloom2 = 'none';
      s.heirloom = itemId;
    }
    this.save();
    this.emit();
    return { ok: true, msg: `秘宝槽位${slotIdx}已装配：${item.name}` };
  };

  proto.redeemInstantBlessing = function (id) {
    const def = (DATA.SHOP_INSTANT_BLESSINGS || []).find(x => x.id === id);
    if (!def) return { ok: false, msg: '未知赐福' };
    if (this.run.ended) return { ok: false, msg: '此世已终结，请转世后兑换' };
    if ((this.run.usedBlessings || []).includes(id)) return { ok: false, msg: '此项当世已兑换过' };
    if (this.meta.daoPoints < def.cost) return { ok: false, msg: `轮回点不足（需要 ${def.cost} 点）` };

    this.meta.daoPoints -= def.cost;
    this.run.usedBlessings.push(id);
    if (id === 'bl_rain') {
      this.run.stones += 600;
      this.run.herbs += 80;
    } else if (id === 'bl_xisui') {
      this.run.pills.xisui = (this.run.pills.xisui || 0) + 1;
      this.run.pills.peiyuan = (this.run.pills.peiyuan || 0) + 2;
    } else if (id === 'bl_trib') {
      this.run.pills.due = (this.run.pills.due || 0) + 2;
      this.run.talismans = (this.run.talismans || 0) + 2;
    } else if (id === 'bl_legend') {
      const hidden = (this.run.worldNpcs || []).filter(n => n.isLegend && n.emerged === false);
      if (hidden.length) {
        const chosen = pickRandom(hidden);
        chosen.emerged = true;
        chosen.relation = clamp((chosen.relation || 0) + 30, -100, 100);
        this.postMessage('fortune', {
          type: 'system',
          avatarImg: this.getNpcPortrait(chosen),
          text: `【引动天机】轮回赐福唤醒传奇「${chosen.name}」提前降世，且对你初见好感 +30！`
        });
      } else {
        this.run.stones += 240;
        this.run.herbs += 40;
      }
    }
    this.postMessage('sect', { type: 'system', text: `【轮回即时赐福】消耗 ${def.cost} 轮回点兑换「${def.name}」生效！` });
    this.save();
    this.emit();
    return { ok: true, msg: `已兑现「${def.name}」！` };
  };

  // 3. Apply New Shop Constitutions / Roots / Dao Tree to Core Multipliers
  proto.hasMasterConst = function (id) {
    const cid = this.run && this.run.master && this.run.master.constId;
    if (id === 'emperor_aura' && (cid === 'demon_sovereign' || cid === 'wushi_emperor')) return true;
    if (cid === 'wushi_emperor' && (id === 'poison_immune' || id === 'son_of_luck')) return true;
    return origHasMasterConst.call(this, id);
  };

  proto.getMasterPower = function () {
    let pwr = origGetMasterPower.call(this);
    const cid = this.run && this.run.master && this.run.master.constId;
    if (cid === 'demon_sovereign') pwr = Math.round(pwr * 1.35);
    else if (cid === 'ancient_holy_shop') pwr = Math.round(pwr * 1.55);
    else if (cid === 'wushi_emperor') pwr = Math.round(pwr * 1.70);
    return pwr;
  };

  proto.estimateIncomePerTick = function () {
    let inc = origEstimateIncome.call(this);
    const cid = this.run && this.run.master && this.run.master.constId;
    if (cid === 'wealth_destiny') inc = Math.round(inc * 1.40);
    const wLvl = this.getDaoTreeLevel('dao_wealth');
    if (wLvl > 0) inc = Math.round(inc * (1 + 0.12 * wLvl));
    return inc;
  };

  proto.estimateHerbsPerTick = function () {
    let herbs = origEstimateHerbs.call(this);
    const cid = this.run && this.run.master && this.run.master.constId;
    if (cid === 'pill_sage') herbs += 8;
    if (this.run && this.run.territoryId === 'herb_valley') herbs += 6;
    return herbs;
  };

  proto.getBuildingCost = function (id) {
    const raw = origGetBuildingCost.call(this, id);
    if (raw == null) return null;
    const bLvl = this.getDaoTreeLevel('dao_build');
    return Math.max(10, Math.round(raw * (1 - 0.10 * bLvl)));
  };

  proto.getCraftChance = function (pillId) {
    let c = origGetCraftChance.call(this, pillId);
    if (this.run && this.run.master && this.run.master.constId === 'pill_sage') c += 0.20;
    c += 0.06 * this.getDaoTreeLevel('dao_alchemy');
    return clamp(c, 0.10, 0.99);
  };

  proto.getForgeProbabilities = function (useStarIron) {
    const probs = origGetForgeProbs.call(this, useStarIron);
    const fLvl = this.getDaoTreeLevel('dao_forge');
    const isSmithLord = this.run && this.run.master && this.run.master.constId === 'smith_lord';
    const failDrop = (fLvl * 0.03) + (isSmithLord ? 0.05 : 0);
    if (failDrop > 0) {
      const takenFail = Math.min(probs.fail, failDrop);
      probs.fail = +(probs.fail - takenFail).toFixed(3);
      probs.dao = +(probs.dao + takenFail * 0.65).toFixed(3);
      probs.peerless = +(probs.peerless + takenFail * 0.35).toFixed(3);
    }
    return probs;
  };

  proto.calcMapTravelTicks = function (fromId, toId) {
    const base = origCalcTravel.call(this, fromId, toId);
    return Math.max(1, base - this.getDaoTreeLevel('dao_march'));
  };

  proto.advanceManualMastery = function (holder, manualId, expGain) {
    const cLvl = this.getDaoTreeLevel('dao_comprehend');
    const scaled = Math.round(expGain * (1 + 0.25 * cLvl));
    return origAdvanceMastery.call(this, holder, manualId, scaled);
  };

  proto.masterBreakthrough = function () {
    const m = this.run.master;
    const r = this.getRealm(m.realmIdx);
    const nextR = DATA.REALMS[m.realmIdx + 1];
    const res = origMasterBreak.call(this);
    if (res && res.ok && this.run.activeTribulation && nextR && nextR.tier > r.tier && nextR.tier >= 2) {
      const tb = this.run.activeTribulation;
      tb.bonus += 0.03 * this.getDaoTreeLevel('dao_alchemy');
      if (m.constId === 'ancient_holy_shop') tb.bonus += 0.20;
      else if (m.constId === 'wushi_emperor') tb.bonus += 0.25;
      this.save();
      this.emit();
    }
    return res;
  };

  // Start New Run: Apply Dual Heirlooms, Dao Tree & New Territories/Constitutions
  proto.startNewRun = function (isInitial) {
    origStartNewRun.call(this, true);
    this.initV9RunFields(this.run);

    const setup = this.meta.selectedSetup || {};
    const hSet = new Set([setup.heirloom, setup.heirloom2].filter(x => x && x !== 'none'));

    // 1. Dao Tree starting bonuses
    const realmStartMap = [2, 5, 8, 9, 12];
    const srLvl = clamp(this.getDaoTreeLevel('start_realm'), 0, 4);
    if (srLvl > 0) {
      this.run.master.realmIdx = Math.max(this.run.master.realmIdx, realmStartMap[srLvl]);
      this.run.stats.peakRealmIdx = Math.max(this.run.stats.peakRealmIdx, this.run.master.realmIdx);
    }
    const wLvl = this.getDaoTreeLevel('dao_wealth');
    if (wLvl > 0) this.run.stones += 150 * wLvl;

    // 2. Expanded Constitutions
    const cid = this.run.master.constId;
    if (cid === 'pill_sage') this.run.buildings.danfang = Math.max(this.run.buildings.danfang, 2);
    if (cid === 'smith_lord') this.run.forgeMaterials.starIron = (this.run.forgeMaterials.starIron || 0) + 5;
    if (cid === 'wealth_destiny') this.run.stones += 250;

    // 3. Expanded Territories
    const tid = this.run.territoryId;
    if (tid === 'herb_valley') {
      this.run.buildings.lingtian = Math.max(this.run.buildings.lingtian, 1);
      this.run.buildings.danfang = Math.max(this.run.buildings.danfang, 1);
    } else if (tid === 'demon_abyss') {
      this.run.buildings.huzhen = Math.max(this.run.buildings.huzhen, 2);
    } else if (tid === 'kunlun_origin') {
      for (const k of ['lingtian', 'danfang', 'cangjing', 'lianqi', 'huzhen']) {
        this.run.buildings[k] = Math.max(this.run.buildings[k] || 0, 2);
      }
    }

    // 4. Dual Heirloom Slot Bonuses (apply heirloom2 if distinct from slot 1, plus 6 new heirlooms)
    const h2 = setup.heirloom2;
    if (h2 && h2 !== 'none' && h2 !== setup.heirloom) {
      if (h2 === 'wealth_pouch') this.run.stones += 400;
      if (h2 === 'thunder_talismans') this.run.talismans += 2;
      if (h2 === 'array_scroll') this.run.arrayBonus += 0.30;
      if (h2 === 'loyal_guard') {
        const guard = this.createDisciple({ forcedRank: 'true', forcedRealm: 9, forcedRoot: 'sword_mut', forcedConst: 'sword_bone', forcedPers: ['loyal_heart', 'diligent'] });
        guard.loyalty = 100;
        guard.ambition = 0;
        this.run.disciples.push(guard);
      }
    }
    if (hSet.has('break_pill_box')) {
      this.run.pills.zhuji = (this.run.pills.zhuji || 0) + 3;
      this.run.pills.jiejin = (this.run.pills.jiejin || 0) + 2;
    }
    if (hSet.has('iron_vault')) {
      this.run.forgeMaterials.starIron = (this.run.forgeMaterials.starIron || 0) + 12;
      this.run.forgeMaterials.spiritCore = (this.run.forgeMaterials.spiritCore || 0) + 6;
    }
    if (hSet.has('beast_egg') && !(this.run.beast && this.run.beast.hatched)) {
      const b = pickRandom(DATA.BEASTS);
      this.run.beast = { id: b.id, hatched: true, stage: 2, exp: 0 };
    }
    if (hSet.has('manual_chest')) {
      const g34 = DATA.MANUALS.filter(m => (m.grade || 2) >= 3 && (m.grade || 2) <= 4 && !this.run.manuals.includes(m.id));
      for (let i = 0; i < 2 && g34.length; i++) {
        const picked = g34.splice(Math.floor(Math.random() * g34.length), 1)[0];
        this.run.manuals.push(picked.id);
      }
    }
    if (hSet.has('legend_jade')) {
      const hidden = (this.run.worldNpcs || []).filter(n => n.isLegend && n.emerged === false);
      for (let i = 0; i < 2 && hidden.length; i++) {
        const picked = hidden.splice(Math.floor(Math.random() * hidden.length), 1)[0];
        picked.emerged = true;
        picked.relation = clamp((picked.relation || 0) + 35, -100, 100);
      }
    }
    if (hSet.has('immortal_blade')) {
      const base = DATA.ARTIFACT_BASES[0];
      const afs = DATA.ARTIFACT_AFFIXES.slice(0, 3);
      const art = {
        id: uid('art'),
        name: `前世仙兵·${base.name}`,
        baseId: base.id,
        rarity: '仙器雏形',
        rarityTier: 5,
        color: 'gold',
        badgeCls: 'tier-mythic',
        affixes: afs.map(a => a.id),
        equippedBy: 'master',
        stolenBy: null
      };
      this.run.artifacts.push(art);
      this.run.master.artifactId = art.id;
    }

    this.recalcArrayMax();
    this.autoEquipBestForMaster(true);
    this.run.stats.peakPower = this.getSectTotalPower();
    if (!isInitial) {
      this.save();
      this.emit();
    }
  };

  // 4. Master Auto-Optimal Equip (Manuals + Artifacts) & Sect Artifact Distribution
  proto.scoreManualForHolder = function (man, holder) {
    if (!man || !holder) return -1;
    const base = (man.cultBonus || 0) + (man.powerBonus || 0);
    const syn = man.path === (holder.cultPath || 'sword') ? 1.35 : 1.0;
    const st = this.getManualMastery(holder, man.id);
    const stMult = DATA.MANUAL_STAGE_MULTS[st.stage] || 1.0;
    return base * syn * stMult;
  };

  proto.scoreArtifact = function (art) {
    if (!art || art.stolenBy) return -1;
    const b = this.getArtifactBonus(art.id);
    return (art.rarityTier || 0) * 0.25 + b.powerPct * 2.0 + b.cultPct * 1.4 + b.tribBonus * 1.5;
  };

  proto.autoEquipBestForMaster = function (silent) {
    const r = this.run;
    const m = r.master;
    let changed = [];

    // 1. Optimal Manual for Master
    const unlocked = (r.manuals || []).map(id => this.getManual(id)).filter(Boolean);
    if (unlocked.length) {
      const curMan = m.manualId ? this.getManual(m.manualId) : null;
      let bestMan = curMan;
      let bestSc = this.scoreManualForHolder(curMan, m);
      for (const man of unlocked) {
        const sc = this.scoreManualForHolder(man, m);
        if (sc > bestSc + 1e-6) { bestMan = man; bestSc = sc; }
      }
      if (bestMan && (!curMan || bestMan.id !== curMan.id)) {
        m.manualId = bestMan.id;
        changed.push(`功法【${bestMan.name}】`);
      }
    }

    // 2. Strongest Artifact for Master (can reclaim from disciple if Master has weaker weapon)
    const validArts = (r.artifacts || []).filter(a => !a.stolenBy);
    if (validArts.length) {
      const curArt = m.artifactId ? this.getArtifact(m.artifactId) : null;
      let bestArt = curArt;
      let bestScore = this.scoreArtifact(curArt);
      for (const art of validArts) {
        const sc = this.scoreArtifact(art);
        if (sc > bestScore + 1e-6) { bestArt = art; bestScore = sc; }
      }
      if (bestArt && (!curArt || bestArt.id !== curArt.id)) {
        this.equipArtifact('master', bestArt.id);
        changed.push(`法宝【${bestArt.name}】`);
      }
    }

    if (changed.length && !silent) {
      this.postMessage('sect', { type: 'system', text: `【自动换装】宗主已自动装配最优最强的 ${changed.join('与')}！` });
    }
    return changed.length;
  };

  proto.autoDistributeArtifactsToDisciples = function () {
    const r = this.run;
    const freeArts = (r.artifacts || [])
      .filter(a => !a.stolenBy && !a.equippedBy)
      .sort((a, b) => this.scoreArtifact(b) - this.scoreArtifact(a));
    if (!freeArts.length) return 0;

    const rankedDiscs = (r.disciples || []).slice().sort((a, b) => {
      return (DATA.RANKS[b.rank].order - DATA.RANKS[a.rank].order) || (this.getDisciplePower(b) - this.getDisciplePower(a));
    });

    let count = 0;
    for (const d of rankedDiscs) {
      if (!freeArts.length) break;
      const curArt = d.artifactId ? this.getArtifact(d.artifactId) : null;
      const curScore = this.scoreArtifact(curArt);
      if (this.scoreArtifact(freeArts[0]) > curScore + 1e-6) {
        const nextArt = freeArts.shift();
        this.equipArtifact(d.id, nextArt.id);
        count++;
      }
    }
    return count;
  };

  proto.runAutoEquipAll = function (silent) {
    const ma = (this.run && this.run.masterAuto) || {};
    let total = 0;
    if (ma.autoEquipMaster) total += this.autoEquipBestForMaster(silent);
    if (ma.autoEquipAll) {
      total += this.autoDistributeArtifactsToDisciples();
      const res = this.autoEquipOptimalManuals();
      if (res && res.count) total += res.count;
    }
    return total;
  };

  // Trigger auto-equip automatically on new manual / artifact acquisition
  proto.grantManualToSect = function (manualId, sourceText) {
    const ok = origGrantManual.call(this, manualId, sourceText);
    if (ok && this.run.masterAuto && this.run.masterAuto.autoEquipMaster) {
      this.autoEquipBestForMaster(true);
    }
    return ok;
  };
  proto.forgeArtifact = function (useStarIron) {
    const res = origForge.call(this, useStarIron);
    if (res && res.ok) this.runAutoEquipAll(true);
    return res;
  };
  proto.buyMarketItem = function (idx) {
    const res = origBuyMarket.call(this, idx);
    if (res && res.ok) this.runAutoEquipAll(true);
    return res;
  };
  proto.auctionBid = function (lotIdx) {
    const res = origAuctionBid.call(this, lotIdx);
    if (res && res.ok) this.runAutoEquipAll(true);
    return res;
  };

  // 5. Master Auto-Breakthrough & Smart Tribulation Pill Usage
  proto.tryAutoMasterBreakthrough = function () {
    const r = this.run;
    const m = r.master;
    const ma = r.masterAuto || {};
    if (!ma.autoBreak || r.ended || r.activeTribulation) return 0;

    // Optional: Auto Exp Pills if enabled
    if (ma.autoExpPill) {
      const curR = this.getRealm(m.realmIdx);
      if (m.exp < curR.reqExp) {
        for (const pid of ['lingyuan', 'peiyuan', 'juqi']) {
          if ((r.pills[pid] || 0) > 0) {
            this.usePill(pid, 'master');
            break;
          }
        }
      }
    }

    let breaks = 0;
    let safety = 0;
    while (safety < 6 && !r.ended && !r.activeTribulation) {
      safety++;
      const mr = this.getRealm(m.realmIdx);
      const nextR = DATA.REALMS[m.realmIdx + 1];
      if (!nextR || m.exp < mr.reqExp || r.stones < mr.breakCost) break;

      if (nextR.tier === mr.tier) {
        const res = this.masterBreakthrough();
        if (!res || !res.ok) break;
        breaks++;
      } else {
        if (nextR.id === 'feisheng') {
          if (!m._notifiedFeishengReady) {
            m._notifiedFeishengReady = true;
            this.postMessage('sect', {
              type: 'system',
              text: '【问道可期】宗主修为已臻渡劫圆满！可前往「仙途图鉴-飞升与大剧情」或「掌门仙宫」主持飞升大典，避免自动飞升匆忙结局。'
            });
          }
          break;
        }
        if (!ma.autoTrib) break;
        // Pre-compute full projected tribulation success rate before opening a blocking modal
        const basePool = { 2: 0.38, 3: 0.32, 4: 0.26, 5: 0.22, 6: 0.18, 7: 0.15, 8: 0.12 };
        const tierPillId = DATA.TIER_BREAK_PILL[nextR.tier];
        const huzhenLvl = this.getBuildingLevel('huzhen');
        const rootMult = this.getShopRoot().powerMult;
        const artTrib = m.artifactId && typeof this.getArtifactBonus === 'function' ? (this.getArtifactBonus(m.artifactId).tribBonus || 0) : 0;
        const beastTrib = (r.beast && r.beast.hatched && r.beast.id === 'thunder_roc') ? 0.05 * (r.beast.stage || 1) : 0;
        let proj = (basePool[nextR.tier] || 0.20) + (rootMult - 1) * 0.30 + 0.03 * huzhenLvl + (m.pillBonus || 0)
          + artTrib + beastTrib
          + 0.03 * this.getDaoTreeLevel('dao_alchemy')
          + (m.constId === 'ancient_holy_shop' ? 0.20 : (m.constId === 'wushi_emperor' ? 0.25 : (m.constId === 'true_immortal_body' ? 0.30 : 0)))
          + (m.cultPath === 'body' ? 0.08 : 0);
        if (m.readyBreakPillTier === nextR.tier || (tierPillId && (r.pills[tierPillId] || 0) > 0)) proj += 0.30;
        if ((r.pills.due || 0) > 0) proj += 0.35;
        if ((r.talismans || 0) > 0) proj += 0.20;

        if (proj < (ma.tribMinRate || 0.70)) {
          if (m._lastAutoBreakWarnRealm !== m.realmIdx) {
            m._lastAutoBreakWarnRealm = m.realmIdx;
            const pillDef = tierPillId ? (DATA.PILLS || []).find(p => p.id === tierPillId) : null;
            this.postMessage('sect', {
              type: 'system',
              text: `【自动渡劫暂缓】冲刺【${nextR.name}】当前预估成功率仅 ${Math.round(proj * 100)}%（阈值 ${Math.round((ma.tribMinRate || 0.70) * 100)}%），建议炼制「${pillDef ? pillDef.name : '破境丹'}」或「渡厄丹」后再行冲关。`
            });
          }
          break;
        }

        const res = this.masterBreakthrough();
        if (!res || !res.ok || !r.activeTribulation) break;
        const tb = r.activeTribulation;
        if (!tb.usedTierPill && tb.tierPillId && (r.pills[tb.tierPillId] || 0) > 0) {
          this.tribulationAction('tier_pill');
        }
        const extraPassives = artTrib + beastTrib + (m.cultPath === 'body' ? 0.08 : 0);
        const getRate = () => typeof this.getTribulationRate === 'function'
          ? this.getTribulationRate()
          : clamp(tb.baseChance + tb.bonus + extraPassives, 0.05, 0.97);
        let rate = getRate();
        if (rate < (ma.tribMinRate || 0.70) && !tb.usedPill && (r.pills.due || 0) > 0) {
          this.tribulationAction('pill');
          rate = getRate();
        }
        if (rate < (ma.tribMinRate || 0.70) && !tb.usedTalisman && r.talismans > 0) {
          this.tribulationAction('talisman');
          rate = getRate();
        }
        if (rate >= (ma.tribMinRate || 0.70)) {
          this.tribulationAction('endure');
          this.closeTribulation();
          breaks++;
        } else {
          break;
        }
      }
    }
    return breaks;
  };

  proto.toggleMasterAuto = function (key) {
    if (!this.run.masterAuto) this.initV9RunFields(this.run);
    this.run.masterAuto[key] = !this.run.masterAuto[key];
    this.save();
    this.emit();
    return { ok: true };
  };

  proto.stepTick = function () {
    if (!this.run || this.run.ended) return;
    if (this.run.activeWar || this.run.activeTournament || this.run.activeTribulation || this.run.activeSummit || this.run.activeDuel || this.run.activeExplore || this.run.activeAuction) {
      return;
    }

    origStepTick.call(this);
    if (this.run.ended) return;

    this.initV9RunFields(this.run);
    this.runAutoEquipAll(true);
    this.tryAutoMasterBreakthrough();
    this.save();
    this.emit();
  };
})(typeof window !== 'undefined' ? window : globalThis);
