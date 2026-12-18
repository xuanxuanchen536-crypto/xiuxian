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

  function pushUnique(arr, val) {
    if (val && !arr.includes(val)) arr.push(val);
  }

  const origInitV9 = proto.initV9RunFields;
  const origStartNewRun = proto.startNewRun;
  const origBuyPerk = proto.buyOrSelectPerk;
  const origBuyHeirloom = proto.buyOrSelectHeirloomSlot;
  const origGetMasterPower = proto.getMasterPower;
  const origGetSectTotalPower = proto.getSectTotalPower;
  const origMasterBreak = proto.masterBreakthrough;
  const origCraftPill = proto.craftPill;
  const origForgeArtifact = proto.forgeArtifact;
  const origWarAction = proto.warAction;
  const origEndRun = proto.endRun;
  const origStepTick = proto.stepTick;

  // 1. State Initialization & Persistence
  proto.initV10RunFields = function (run) {
    if (this.meta) {
      if (!this.meta.codex) {
        this.meta.codex = { constitutions: [], manuals: [], legends: [], artifactTiers: [] };
      }
      if (!Array.isArray(this.meta.codex.constitutions)) this.meta.codex.constitutions = [];
      if (!Array.isArray(this.meta.codex.manuals)) this.meta.codex.manuals = [];
      if (!Array.isArray(this.meta.codex.legends)) this.meta.codex.legends = [];
      if (!Array.isArray(this.meta.codex.artifactTiers)) this.meta.codex.artifactTiers = [];
      if (!Array.isArray(this.meta.achievements)) this.meta.achievements = [];
      if (typeof this.meta.ascensions !== 'number') this.meta.ascensions = 0;
      if (!Array.isArray(this.meta.ascendedTitles)) this.meta.ascendedTitles = [];
      this.meta.lifetimeStats = Object.assign({
        warsWon: 0,
        tourneys: 0,
        pillsCrafted: 0,
        forges: 0,
        storiesFinished: 0
      }, this.meta.lifetimeStats || {});
    }
    if (!run) return;
    if (!run.storyProgress || typeof run.storyProgress !== 'object') run.storyProgress = {};
    if (run.activeStory === undefined) run.activeStory = null;
    if (typeof run.activeAscensionModal !== 'boolean') run.activeAscensionModal = false;
    if (typeof run.ascensionDeclinedStay !== 'boolean') run.ascensionDeclinedStay = false;
    if (typeof run.immortalAuraBonus !== 'number') run.immortalAuraBonus = 0;
    if (!Array.isArray(run.recentAchievements)) run.recentAchievements = [];
    if (typeof run.peakStonesRun !== 'number') run.peakStonesRun = run.stones || 0;
  };

  proto.initV9RunFields = function (run) {
    if (typeof origInitV9 === 'function') origInitV9.call(this, run);
    this.initV10RunFields(run);
  };

  // Ensure initial Engine constructed in DOM/Node has codex synced silently
  proto.startNewRun = function (isInitial) {
    origStartNewRun.call(this, isInitial);
    this.initV10RunFields(this.run);

    const setup = (this.meta && this.meta.selectedSetup) || {};
    const hSet = new Set([setup.heirloom, setup.heirloom2].filter(x => x && x !== 'none'));
    const canUseAscend = (this.meta && this.meta.ascensions >= 1);

    if (canUseAscend && setup.constitution === 'true_immortal_body' && this.run.master) {
      this.run.master.exp = (this.run.master.exp || 0) + 180;
    }
    if (canUseAscend && hSet.has('ascend_edict')) {
      for (const k of ['lingtian', 'danfang', 'cangjing', 'yingxian', 'lianqi', 'huzhen']) {
        this.run.buildings[k] = Math.min(5, (this.run.buildings[k] || 0) + 1);
      }
      this.run.stones += 800;
      this.run.pills.jiejin = (this.run.pills.jiejin || 0) + 2;
      this.run.pills.yuanying = (this.run.pills.yuanying || 0) + 2;
      if (typeof this.recalcArrayMax === 'function') this.recalcArrayMax();
    }

    this.syncCodexAndAchievements(true);
    this.save();
    this.emit();
  };

  // 2. Ascension Lock Enforcement on Shop Perks
  proto.buyOrSelectPerk = function (category, itemId) {
    const listMap = {
      roots: DATA.SHOP_ROOTS,
      constitutions: DATA.SHOP_CONSTITUTIONS,
      territories: DATA.SHOP_TERRITORIES,
      heirlooms: DATA.SHOP_HEIRLOOMS
    };
    const item = (listMap[category] || []).find(x => x.id === itemId);
    if (item && item.requiresAscension && (this.meta.ascensions || 0) < 1) {
      return { ok: false, msg: '需先至少完成一次【问道飞升】方可解锁此仙界词条！' };
    }
    return origBuyPerk.call(this, category, itemId);
  };

  proto.buyOrSelectHeirloomSlot = function (slotIdx, itemId) {
    const item = (DATA.SHOP_HEIRLOOMS || []).find(x => x.id === itemId);
    if (item && item.requiresAscension && (this.meta.ascensions || 0) < 1) {
      return { ok: false, msg: '需先至少完成一次【问道飞升】方可解锁此仙界秘宝！' };
    }
    return origBuyHeirloom.call(this, slotIdx, itemId);
  };

  // 3. Ascension Body Power, Tribulation & Immortal Aura Multipliers
  proto.getMasterPower = function () {
    let pwr = origGetMasterPower.call(this);
    if (this.run && this.run.master && this.run.master.constId === 'true_immortal_body') {
      pwr = Math.round(pwr * 1.85);
    }
    return pwr;
  };

  proto.getSectTotalPower = function () {
    let pwr = origGetSectTotalPower.call(this);
    if (this.run && this.run.immortalAuraBonus > 0) {
      pwr = Math.round(pwr * (1 + this.run.immortalAuraBonus));
    }
    return pwr;
  };

  proto.masterBreakthrough = function () {
    const m = this.run.master;
    const r = this.getRealm(m.realmIdx);
    const nextR = DATA.REALMS[m.realmIdx + 1];
    const res = origMasterBreak.call(this);
    if (res && res.ok && this.run.activeTribulation && nextR && nextR.tier > r.tier && nextR.tier >= 2) {
      if (m.constId === 'true_immortal_body') {
        this.run.activeTribulation.bonus += 0.30;
        this.save();
        this.emit();
      }
    }
    return res;
  };

  // 4. Codex Collection & Achievements Milestone Evaluator
  proto.checkAchievementCondition = function (checkKey) {
    const r = this.run;
    const meta = this.meta;
    const codex = (meta && meta.codex) || { constitutions: [], manuals: [], legends: [], artifactTiers: [] };
    const ls = (meta && meta.lifetimeStats) || {};
    const m = (r && r.master) || { realmIdx: 0 };
    const discs = (r && r.disciples) || [];
    const peakRealm = Math.max(m.realmIdx || 0, (r && r.stats && r.stats.peakRealmIdx) || 0);
    const blds = (r && r.buildings) || {};
    const maxBld = Math.max(0, ...Object.values(blds).map(v => Number(v) || 0));
    const mineOwned = (r && r.publicMines || []).filter(x => x.owner === 'home').length;
    const vassals = (r && r.sects || []).filter(s => s.relation === 'vassal').length;

    switch (checkKey) {
      case 'disc_5': return discs.length >= 5;
      case 'disc_12': return discs.length >= 12;
      case 'stones_2000': return ((r && r.peakStonesRun) || 0) >= 2000 || ((r && r.stones) || 0) >= 2000;
      case 'bld_5': return maxBld >= 5;
      case 'realm_zhuji': return peakRealm >= 9;
      case 'realm_jindan': return peakRealm >= 13;
      case 'realm_yuanying': return peakRealm >= 17;
      case 'realm_huashen': return peakRealm >= 21;
      case 'realm_dacheng': return peakRealm >= 25;
      case 'vassal_1': return vassals >= 1 || ((r && r.stats && r.stats.vassalsGained) || 0) >= 1;
      case 'mine_2': return mineOwned >= 2;
      case 'legend_1': return discs.some(d => d.isLegend) || (r && r.worldNpcs || []).some(n => n.isLegend && n.allyJoined);
      case 'story_1': return (ls.storiesFinished || 0) >= 1;
      case 'war_3': return (ls.warsWon || 0) >= 3;
      case 'art_legend': return codex.artifactTiers.includes('绝世神兵') || codex.artifactTiers.includes('仙器雏形');
      case 'codex_const_12': return codex.constitutions.length >= 12;
      case 'codex_manual_10': return codex.manuals.length >= 10;
      case 'ascended_1': return (meta.ascensions || 0) >= 1;
      default: return false;
    }
  };

  proto.syncCodexAndAchievements = function (silent) {
    if (!this.meta || !this.run) return 0;
    this.initV10RunFields(this.run);

    const codex = this.meta.codex;
    const r = this.run;
    r.peakStonesRun = Math.max(r.peakStonesRun || 0, r.stones || 0);

    // 1. Collect discovered constitutions
    if (r.master && r.master.constId) pushUnique(codex.constitutions, r.master.constId);
    for (const d of (r.disciples || [])) {
      if (d.constId) pushUnique(codex.constitutions, d.constId);
    }

    // 2. Collect discovered manuals
    for (const mid of (r.manuals || [])) pushUnique(codex.manuals, mid);
    if (r.master && r.master.manualId) pushUnique(codex.manuals, r.master.manualId);
    for (const d of (r.disciples || [])) {
      if (d.manualId) pushUnique(codex.manuals, d.manualId);
      for (const om of (d.ownedManuals || [])) pushUnique(codex.manuals, om);
    }

    // 3. Collect legends (emerged or recruited)
    for (const npc of (r.worldNpcs || [])) {
      if (npc.isLegend && (npc.emerged || npc.allyJoined)) pushUnique(codex.legends, npc.id);
    }
    for (const d of (r.disciples || [])) {
      if (d.isLegend) {
        const match = (DATA.WORLD_NPCS || []).find(n => n.isLegend && n.name === d.name);
        if (match) pushUnique(codex.legends, match.id);
      }
    }

    // 4. Collect artifact tiers
    for (const a of (r.artifacts || [])) {
      if (a && a.rarity) pushUnique(codex.artifactTiers, a.rarity);
    }
    if (r.master && r.master.artifact && r.master.artifact.rarity) {
      pushUnique(codex.artifactTiers, r.master.artifact.rarity);
    }

    // 5. Evaluate all 18 achievements
    let unlockedNow = 0;
    for (const ach of (DATA.ACHIEVEMENTS || [])) {
      if (this.meta.achievements.includes(ach.id)) continue;
      if (this.checkAchievementCondition(ach.checkKey)) {
        this.meta.achievements.push(ach.id);
        this.meta.daoPoints += ach.daoReward;
        unlockedNow++;
        if (!silent) {
          r.recentAchievements.push({ id: ach.id, name: ach.name, daoReward: ach.daoReward });
          this.postMessage('sect', {
            type: 'system',
            text: `【仙途成就达成】「${ach.name}」解锁！永久获赐 +${ach.daoReward} 轮回点！`
          });
        }
      }
    }
    return unlockedNow;
  };

  proto.craftPill = function (pillId) {
    const res = origCraftPill.call(this, pillId);
    if (res && res.ok && this.meta && this.meta.lifetimeStats) {
      this.meta.lifetimeStats.pillsCrafted += 1;
      this.syncCodexAndAchievements();
      this.save();
    }
    return res;
  };

  proto.forgeArtifact = function (useStarIron) {
    const res = origForgeArtifact.call(this, useStarIron);
    if (res && res.ok && this.meta && this.meta.lifetimeStats) {
      this.meta.lifetimeStats.forges += 1;
      this.syncCodexAndAchievements();
      this.save();
    }
    return res;
  };

  proto.warAction = function (cmd) {
    const wasFinished = !!(this.run.activeWar && this.run.activeWar.finished);
    origWarAction.call(this, cmd);
    const w = this.run.activeWar;
    if (!wasFinished && w && w.finished && w.won && this.meta && this.meta.lifetimeStats) {
      this.meta.lifetimeStats.warsWon += 1;
      this.syncCodexAndAchievements();
      this.save();
      this.emit();
    }
  };

  proto.endRun = function (reason, endType) {
    if (endType === 'ascended' && !this._v11AscensionCredited && this.meta && this.run && !this.run.ended) {
      this._v11AscensionCredited = true;
      this.meta.ascensions = (this.meta.ascensions || 0) + 1;
      const title = `第${this.meta.ascensions}劫·青州真仙`;
      pushUnique(this.meta.ascendedTitles, title);
      this.meta.daoPoints += 260;
      if (this.run.master) this.run.master.realmIdx = Math.max(this.run.master.realmIdx || 0, 27);
      if (this.run.stats) this.run.stats.peakRealmIdx = Math.max(this.run.stats.peakRealmIdx || 0, 27);
    }
    this.syncCodexAndAchievements(true);
    try {
      return origEndRun.call(this, reason, endType);
    } finally {
      this._v11AscensionCredited = false;
    }
  };

  // 5. v11 Multi-Chapter Grand Story Chains
  proto.triggerStoryChain = function (chainId, chapterIdx) {
    const chains = DATA.STORY_CHAINS || [];
    const chain = chainId ? chains.find(c => c.id === chainId) : chains[0];
    if (!chain) return { ok: false, msg: '未知奇遇剧情' };
    const idx = typeof chapterIdx === 'number'
      ? clamp(chapterIdx, 0, chain.chapters.length - 1)
      : clamp((this.run.storyProgress[chain.id] || 0), 0, chain.chapters.length - 1);
    const chap = chain.chapters[idx];
    if (!chap) return { ok: false, msg: '该奇遇已完结' };

    this.run.activeStory = {
      chainId: chain.id,
      title: chain.title,
      subtitle: chain.subtitle,
      art: chain.art,
      chapterIdx: idx,
      totalChapters: chain.chapters.length,
      chapterTitle: chap.title,
      desc: chap.desc,
      choices: chap.choices
    };
    this.run.speed = 0;
    this.save();
    this.emit();
    return { ok: true, story: this.run.activeStory };
  };

  proto.maybeTriggerStoryChain = function () {
    const r = this.run;
    if (!r || r.ended) return;
    if (r.activeWar || r.activeDuel || r.activeTribulation || r.activeTournament || r.activeAuction || r.activeStory || r.activeAscensionModal) return;
    if (r.tick < 16 || r.tick % 16 !== 4) return;

    const year = this.currentYear();
    const candidates = (DATA.STORY_CHAINS || []).filter(c => {
      const done = r.storyProgress[c.id] || 0;
      return done < c.chapters.length && year >= (c.minYear || 1);
    });
    if (!candidates.length) return;
    const chosen = candidates[Math.floor(Math.random() * candidates.length)];
    this.triggerStoryChain(chosen.id, r.storyProgress[chosen.id] || 0);
  };

  proto.resolveStoryChoice = function (choiceIdx) {
    const st = this.run && this.run.activeStory;
    if (!st) return { ok: false, msg: '当前无进行中的天机剧情' };
    const ch = st.choices[choiceIdx];
    if (!ch) return { ok: false, msg: '无效抉择' };
    if (ch.costStones && this.run.stones < ch.costStones) {
      return { ok: false, msg: `灵石不足 ${ch.costStones}，请选择另一项稳妥之策！` };
    }

    if (ch.costStones) this.run.stones -= ch.costStones;
    const rew = ch.reward || {};
    let riskNote = '';
    let fallbackNote = '';

    if (ch.riskLowPower && this.getMasterPower() < ch.riskLowPower) {
      if (typeof this.inflictMasterWarInjury === 'function') {
        this.inflictMasterWarInjury('minor', '硬接剑灵三道剑意，道基震荡');
      } else {
        this.run.master.injuryTicks = Math.max(this.run.master.injuryTicks || 0, 3);
        this.run.master.injuryLevel = 'minor';
        this.run.master.injuryTickSet = this.run.tick;
        this.run.master.exp = Math.max(0, Math.round((this.run.master.exp || 0) * 0.85));
      }
      riskNote = `；掌门战力不足 ${ch.riskLowPower}，硬接剑意后负轻伤（3旬不可亲征）`;
    }

    if (rew.stones) this.run.stones += rew.stones;
    if (rew.herbs) this.run.herbs += rew.herbs;
    if (rew.prestige) this.run.master.prestige = (this.run.master.prestige || 0) + rew.prestige;
    if (rew.masterExp) this.run.master.exp = (this.run.master.exp || 0) + rew.masterExp;
    if (rew.exposure) this.run.exposure = clamp((this.run.exposure || 0) + rew.exposure, 0, 100);
    if (rew.lifespanBonus) this.run.lifespanBonus = (this.run.lifespanBonus || 0) + rew.lifespanBonus;
    if (rew.arrayPermanentBonus) {
      this.run.arrayFortifyBonus = (this.run.arrayFortifyBonus || 0) + rew.arrayPermanentBonus;
      if (typeof this.recalcArrayMax === 'function') this.recalcArrayMax();
    }
    if (rew.starIron) {
      this.run.forgeMaterials = this.run.forgeMaterials || { starIron: 0, spiritCore: 0 };
      this.run.forgeMaterials.starIron = (this.run.forgeMaterials.starIron || 0) + rew.starIron;
    }
    if (rew.spiritCore) {
      this.run.forgeMaterials = this.run.forgeMaterials || { starIron: 0, spiritCore: 0 };
      this.run.forgeMaterials.spiritCore = (this.run.forgeMaterials.spiritCore || 0) + rew.spiritCore;
    }
    if (rew.pillId) {
      this.run.pills[rew.pillId] = (this.run.pills[rew.pillId] || 0) + (rew.pillCnt || 1);
    }
    if (rew.allLoyalty) {
      for (const d of this.run.disciples) d.loyalty = clamp(d.loyalty + rew.allLoyalty, 0, 100);
    }
    if (rew.allPowerBoost) {
      for (const d of this.run.disciples) {
        d.bonusPower = (d.bonusPower || 0) + Math.max(5, Math.round(this.getDisciplePower(d) * rew.allPowerBoost));
      }
      this.run.master.bonusPower = (this.run.master.bonusPower || 0) + Math.max(8, Math.round(this.getMasterPower() * rew.allPowerBoost));
    }
    if (rew.arrayFullRepair) {
      this.run.arrayHp = this.run.arrayMaxHp;
    } else if (rew.arrayRepair) {
      this.run.arrayHp = Math.min(this.run.arrayMaxHp, this.run.arrayHp + rew.arrayRepair);
    }
    if (rew.sectAttitude) {
      for (const s of (this.run.sects || [])) {
        if (s.attitude > -30) s.attitude = clamp(s.attitude + rew.sectAttitude, -100, 100);
      }
    }
    if (rew.randomManualTier) {
      const pool = (DATA.MANUALS || []).filter(m => (m.grade || 2) <= rew.randomManualTier && !this.run.manuals.includes(m.id));
      let granted = null;
      if (pool.length && typeof this.grantManualToSect === 'function') {
        const chosen = pool[Math.floor(Math.random() * pool.length)];
        const ok = this.grantManualToSect(chosen.id, st.title);
        if (ok !== false) granted = chosen;
      }
      if (!granted) {
        this.run.stones += 120;
        fallbackNote = '（本宗藏经已录尽该阶古籍，改赐灵石 +120）';
      }
    }

    const curDone = st.chapterIdx + 1;
    this.run.storyProgress[st.chainId] = Math.max(this.run.storyProgress[st.chainId] || 0, curDone);
    if (curDone >= st.totalChapters && this.meta && this.meta.lifetimeStats) {
      this.meta.lifetimeStats.storiesFinished += 1;
    }

    const summaryText = `${st.title}（${st.chapterTitle}）：${ch.log}${riskNote}${fallbackNote}`;
    this.postMessage('fortune', { type: 'system', image: st.art, text: `【青州奇遇】${summaryText}` });
    if (Array.isArray(this.run.worldChronicle)) {
      this.run.worldChronicle.unshift({ date: `第${this.currentYear()}年`, text: summaryText });
      if (this.run.worldChronicle.length > 18) this.run.worldChronicle.pop();
    }

    this.run.activeStory = null;
    this.syncCodexAndAchievements();
    this.save();
    this.emit();
    return { ok: true, msg: `${ch.log}${riskNote}${fallbackNote}` };
  };

  // 6. v11 Ascension Realm Endgame
  proto.getAscensionStatus = function () {
    const r = this.run;
    const m = (r && r.master) || { realmIdx: 0, prestige: 0 };
    const realmOk = m.realmIdx >= 25; // 大乘期(25), 渡劫期(26), 飞升仙界(27)
    const totalPower = this.getSectTotalPower();
    const fameOk = totalPower >= 5000 || (m.prestige || 0) >= 600;
    const finishedStories = Object.keys(r.storyProgress || {}).filter(k => {
      const ch = (DATA.STORY_CHAINS || []).find(x => x.id === k);
      return ch && (r.storyProgress[k] || 0) >= ch.chapters.length;
    }).length;
    const deedOk = this.currentYear() >= 10 || finishedStories >= 1 || ((r.stats && r.stats.vassalsGained) || 0) >= 1;
    const canAscend = !r.ended && realmOk && (fameOk || deedOk || m.realmIdx >= 26);

    return {
      realmOk,
      fameOk,
      deedOk,
      canAscend,
      realmName: this.getRealm(m.realmIdx).name,
      totalPower,
      prestige: m.prestige || 0,
      finishedStories,
      ascensions: (this.meta && this.meta.ascensions) || 0
    };
  };

  proto.openAscensionCeremony = function () {
    const st = this.getAscensionStatus();
    if (!st.canAscend) {
      return { ok: false, msg: '需踏入【大乘期】且兼备宗门威望（战力≥5000或威望≥600）或历劫印记方可引动仙门！' };
    }
    this.run.activeAscensionModal = true;
    this.run.speed = 0;
    this.save();
    this.emit();
    return { ok: true };
  };

  proto.resolveAscensionChoice = function (action) {
    if (!this.run.activeAscensionModal && action !== 'close') {
      const st = this.getAscensionStatus();
      if (!st.canAscend) return { ok: false, msg: '尚不满足飞升条件' };
    }

    if (action === 'close') {
      this.run.activeAscensionModal = false;
      this.save();
      this.emit();
      return { ok: true };
    }

    if (action === 'stay') {
      this.run.activeAscensionModal = false;
      if (!this.run.ascensionDeclinedStay) {
        this.run.ascensionDeclinedStay = true;
        this.run.immortalAuraBonus = 0.25;
        this.meta.daoPoints += 80;
        this.postMessage('sect', {
          type: 'system',
          text: '【真仙留世】掌门暂辞接引仙光，留守青云镇压青州！获赐 +80 轮回点且全宗战力永久 +25%！'
        });
      }
      this.syncCodexAndAchievements();
      this.save();
      this.emit();
      return { ok: true, msg: '已择留守青州，全宗获仙气加持 +25%！' };
    }

    if (action === 'ascend') {
      this.run.activeAscensionModal = false;
      this.meta.ascensions = (this.meta.ascensions || 0) + 1;
      const title = `第${this.meta.ascensions}劫·青州真仙`;
      pushUnique(this.meta.ascendedTitles, title);
      this.meta.daoPoints += 260;
      this.run.master.realmIdx = Math.max(this.run.master.realmIdx, 27);
      this.run.stats.peakRealmIdx = Math.max(this.run.stats.peakRealmIdx || 0, 27);
      this._v11AscensionCredited = true;
      this.syncCodexAndAchievements(true);
      this.endRun('掌门渡尽九霄仙劫，破界飞升仙界！青州万古传颂真仙圣名！', 'ascended');
      return { ok: true, msg: '白日飞升成功！+260 飞升轮回点与仙界专属轮回词条已解锁！' };
    }

    return { ok: false, msg: '未知飞升指令' };
  };

  // 7. stepTick Hook
  proto.stepTick = function () {
    if (!this.run || this.run.ended) return;
    if (this.run.activeWar || this.run.activeTournament || this.run.activeTribulation || this.run.activeSummit || this.run.activeDuel || this.run.activeExplore || this.run.activeAuction || this.run.activeStory || this.run.activeAscensionModal) return;
    origStepTick.call(this);
    if (!this.run.ended) {
      this.maybeTriggerStoryChain();
      this.syncCodexAndAchievements();
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
