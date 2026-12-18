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
    return (prefix || 'v5') + '_' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
  }

  const origInitV4 = proto.initV4RunFields;
  const origStartNewRun = proto.startNewRun;
  const origCreateDisciple = proto.createDisciple;
  const origGetManualBonus = proto.getManualBonus;
  const origGetMasterPower = proto.getMasterPower;
  const origGetDisciplePower = proto.getDisciplePower;
  const origEstimateIncome = proto.estimateIncomePerTick;
  const origEstimateHerbs = proto.estimateHerbsPerTick;
  const origGetCraftChance = proto.getCraftChance;
  const origRecalcArray = proto.recalcArrayMax;
  const origCalcExposure = proto.calcExposure;
  const origTribulationAction = proto.tribulationAction;
  const origStartDuel = proto.startDuel;
  const origDuelMove = proto.duelMove;
  const origPoachNpc = proto.poachNpc;
  const origResolveApproval = proto.resolveApproval;
  const origBuildLB = proto.buildLeaderboardEntries;
  const origStepTick = proto.stepTick;

  proto.getPathDef = function (id) {
    return DATA.CULTIVATION_PATHS.find(p => p.id === id) || DATA.CULTIVATION_PATHS[0];
  };

  proto.inferDefaultPath = function (rootId, constId, talentIds) {
    const tSet = new Set(talentIds || []);
    if (rootId === 'sword_mut' || constId === 'sword_bone' || constId === 'flawless_sword' || constId === 'sword_immortal' || tSet.has('t_sword_supreme') || tSet.has('t_sword_wall')) return 'sword';
    if (constId === 'nether_demon' || constId === 'blood_asura' || constId === 'spirit_devour' || tSet.has('t_tianni_orb') || tSet.has('t_spring_autumn') || tSet.has('t_not_immortal')) return 'demon';
    if (constId === 'jade_pill' || constId === 'azure_lotus' || constId === 'treasure_magnet' || tSet.has('t_pill_flame') || tSet.has('t_yaolao_fire') || tSet.has('t_bronze_mirror')) return 'alchemy';
    if (constId === 'vajra_body' || constId === 'ancient_holy' || constId === 'supreme_bone' || constId === 'xuanhuang_earth' || tSet.has('t_born_might') || tSet.has('t_tahua_zizai') || tSet.has('t_wanwu_ding') || tSet.has('t_stone_talisman')) return 'body';
    if (constId === 'scheme_master' || constId === 'shadow_assassin' || rootId === 'shadow_mut' || tSet.has('t_array_prodigy') || tSet.has('t_watertight')) return 'array';
    return 'spell';
  };

  proto.getManualMastery = function (holder, manualId) {
    if (!holder || !manualId) return { stage: 1, exp: 0 };
    if (!holder.manualMastery) holder.manualMastery = {};
    if (!holder.manualMastery[manualId]) holder.manualMastery[manualId] = { stage: 1, exp: 0 };
    return holder.manualMastery[manualId];
  };

  proto.advanceManualMastery = function (holder, manualId, expGain) {
    if (!holder || !manualId) return false;
    const st = this.getManualMastery(holder, manualId);
    if (st.stage >= 5) return false;
    st.exp += expGain;
    let leveled = false;
    while (st.stage < 5 && st.exp >= DATA.MANUAL_THRESHOLDS[st.stage]) {
      st.exp -= DATA.MANUAL_THRESHOLDS[st.stage];
      st.stage += 1;
      leveled = true;
    }
    return leveled;
  };

  proto.initV5RunFields = function (run) {
    if (!run) return;
    const m = run.master;
    if (m) {
      if (!m.cultPath) m.cultPath = 'sword';
      if (!m.manualMastery) m.manualMastery = {};
    }
    for (const d of (run.disciples || [])) {
      if (!d.cultPath) d.cultPath = this.inferDefaultPath(d.rootId, d.constId, d.talents);
      if (!d.manualMastery) d.manualMastery = {};
      if (typeof d.isLegend !== 'boolean') d.isLegend = false;
    }
    // Ensure any new LEGEND_VISITS / 10 Legend NPCs exist in worldNpcs even for migrated runs
    if (Array.isArray(run.worldNpcs)) {
      const existingIds = new Set(run.worldNpcs.map(x => x.id));
      for (const def of DATA.WORLD_NPCS) {
        if (!existingIds.has(def.id)) {
          run.worldNpcs.push(Object.assign({}, def, {
            exp: 0,
            relation: 10,
            alive: true,
            recruited: false,
            defeated: false,
            isSpouse: false
          }));
        }
      }
      for (const n of run.worldNpcs) {
        if (!n.cultPath) n.cultPath = this.inferDefaultPath(n.rootId, n.constId, [n.talentId]);
        if (typeof n.isLegend !== 'boolean') n.isLegend = !!DATA.WORLD_NPCS.find(x => x.id === n.id && x.isLegend);
      }
    }
  };

  proto.initV4RunFields = function (run) {
    origInitV4.call(this, run);
    this.initV5RunFields(run);
  };

  proto.startNewRun = function (isInitial) {
    origStartNewRun.call(this, true);
    this.initV5RunFields(this.run);
    if (!isInitial) {
      this.save();
      this.emit();
    }
  };

  proto.createDisciple = function (opts) {
    opts = opts || {};
    const d = origCreateDisciple.call(this, opts);

    // Prevent exclusive protagonist talents from appearing on random recruits
    if (!opts.forcedTalents && !opts.forcedTalent) {
      const nonExcl = DATA.TALENTS.filter(t => !t.exclusive);
      d.talents = (d.talents || []).map(tid => {
        const tl = this.getTalent(tid);
        if (tl && tl.exclusive) {
          return DATA.pickWeighted(nonExcl, 1.0).id;
        }
        return tid;
      });
      this.computeIsQilin(d);
    }

    d.cultPath = opts.forcedPath || this.inferDefaultPath(d.rootId, d.constId, d.talents);
    d.manualMastery = {};
    d.isLegend = !!opts.isLegend;
    return d;
  };

  // Switch Paths & Study Manual
  proto.setMasterPath = function (pathId) {
    if (!DATA.CULTIVATION_PATHS.some(p => p.id === pathId)) return { ok: false, msg: '无效修炼方向' };
    this.run.master.cultPath = pathId;
    this.recalcArrayMax();
    this.save();
    this.emit();
    return { ok: true, msg: `宗主修炼方向已切换为【${this.getPathDef(pathId).name}】` };
  };

  proto.setDisciplePath = function (id, pathId) {
    const d = this.run.disciples.find(x => x.id === id);
    if (!d) return { ok: false, msg: '未找到弟子' };
    if (!DATA.CULTIVATION_PATHS.some(p => p.id === pathId)) return { ok: false, msg: '无效修炼方向' };
    d.cultPath = pathId;
    this.recalcArrayMax();
    this.save();
    this.emit();
    return { ok: true, msg: `${d.name} 已专攻【${this.getPathDef(pathId).name}】` };
  };

  proto.studyManualMaster = function () {
    const m = this.run.master;
    if (!m.manualId) return { ok: false, msg: '请先为宗主装配一部镇派功法' };
    if (m.ap < 1) return { ok: false, msg: '本旬行动点(AP)不足' };
    if (this.run.stones < 45) return { ok: false, msg: '灵石不足 45' };

    m.ap -= 1;
    this.run.stones -= 45;
    const leveled = this.advanceManualMastery(m, m.manualId, 55);
    const expGain = Math.round(this.getRealm(m.realmIdx).reqExp * 0.15);
    m.exp += expGain;
    const man = this.getManual(m.manualId);
    const st = this.getManualMastery(m, m.manualId);
    const stageName = DATA.MANUAL_STAGES[st.stage];
    const msg = leveled
      ? `【功法突破！】宗主将${man.name}参悟至【${stageName}】境界！个人修为 +${expGain}`
      : `参悟${man.name}熟练度 +55（当前：${stageName}），修为 +${expGain}`;
    if (leveled) this.postMessage('sect', { type: 'system', text: msg });
    this.save();
    this.emit();
    return { ok: true, msg };
  };

  // Manual Bonus: Path Synergy (+35%) x Proficiency Multiplier
  proto.getManualBonus = function (holder, manualId) {
    const res = origGetManualBonus.call(this, holder, manualId);
    const man = this.getManual(manualId);
    if (!man) return res;
    if (holder && holder.cultPath && man.path === holder.cultPath) {
      res.cult *= 1.35;
      res.power *= 1.35;
    }
    const st = this.getManualMastery(holder, manualId);
    const mult = DATA.MANUAL_STAGE_MULTS[st.stage] || 1.0;
    res.cult *= mult;
    res.power *= mult;
    return res;
  };

  proto.getMasterPower = function () {
    let pwr = origGetMasterPower.call(this);
    const path = this.run && this.run.master && this.run.master.cultPath;
    if (path === 'sword') pwr = Math.round(pwr * 1.22);
    else if (path === 'demon') pwr = Math.round(pwr * 1.18);
    else if (path === 'body') pwr = Math.round(pwr * 1.10);
    return pwr;
  };

  proto.getDisciplePower = function (d) {
    let pwr = origGetDisciplePower.call(this, d);
    if (d.cultPath === 'sword') pwr = Math.round(pwr * 1.22);
    else if (d.cultPath === 'demon') pwr = Math.round(pwr * 1.18);
    else if (d.cultPath === 'body') pwr = Math.round(pwr * 1.10);
    return pwr;
  };

  proto.estimateIncomePerTick = function () {
    let income = origEstimateIncome.call(this);
    if (this.run.master && this.run.master.cultPath === 'alchemy') income += 12;
    for (const d of this.run.disciples) {
      if (d.cultPath === 'alchemy' && d.job !== 'expedition') income += 12;
    }
    return Math.round(income);
  };

  proto.estimateHerbsPerTick = function () {
    let herbs = origEstimateHerbs.call(this);
    if (this.run.master && this.run.master.cultPath === 'alchemy') herbs += 3;
    for (const d of this.run.disciples) {
      if (d.cultPath === 'alchemy' && d.job !== 'expedition') herbs += 3;
      for (const tid of (d.talents || [])) {
        herbs += this.getTalent(tid).herbBonus || 0;
      }
    }
    return herbs;
  };

  proto.getCraftChance = function (pillId) {
    let c = origGetCraftChance.call(this, pillId);
    let alchCount = this.run.master && this.run.master.cultPath === 'alchemy' ? 1 : 0;
    let hasYaolao = false;
    for (const d of this.run.disciples) {
      if (d.cultPath === 'alchemy') alchCount++;
      if ((d.talents || []).includes('t_yaolao_fire')) hasYaolao = true;
    }
    c += Math.min(0.20, alchCount * 0.05) + (hasYaolao ? 0.12 : 0);
    return clamp(c, 0.10, 0.98);
  };

  proto.recalcArrayMax = function () {
    origRecalcArray.call(this);
    let arrCount = this.run.master && this.run.master.cultPath === 'array' ? 1 : 0;
    for (const d of (this.run.disciples || [])) {
      if (d.cultPath === 'array') arrCount++;
    }
    if (arrCount > 0) {
      this.run.arrayMaxHp = Math.round(this.run.arrayMaxHp * (1 + arrCount * 0.08));
      this.run.arrayHp = Math.min(this.run.arrayMaxHp, this.run.arrayHp);
    }
  };

  proto.calcExposure = function () {
    let exp = origCalcExposure.call(this);
    let arrCount = this.run.master && this.run.master.cultPath === 'array' ? 1 : 0;
    for (const d of (this.run.disciples || [])) {
      if (d.cultPath === 'array') arrCount++;
    }
    this.run.exposure = clamp(exp - arrCount * 2, 2, 100);
    return this.run.exposure;
  };

  proto.tribulationAction = function (cmd) {
    const trib = this.run.activeTribulation;
    if (trib && !trib._v5BodyBonus) {
      trib._v5BodyBonus = true;
      if (this.run.master.cultPath === 'body') trib.bonus += 0.08;
    }
    return origTribulationAction.call(this, cmd);
  };

  // Duel Path Tactical Effects
  proto.startDuel = function (opts) {
    const res = origStartDuel.call(this, opts);
    if (res && !res.ok) return res;
    const d = this.run.activeDuel;
    if (d && this.run.master.cultPath === 'body') {
      d.myMaxHp = Math.round(d.myMaxHp * 1.35);
      d.myHp = d.myMaxHp;
      d.logs.push('【体修护体】宗主肉身成圣，斗法气血上限暴涨 +35%！');
    }
    return res || { ok: !!d };
  };

  proto.duelMove = function (move) {
    const d = this.run.activeDuel;
    if (!d || d.finished) return;
    const path = this.run.master.cultPath;
    const preEnemyHp = d.enemyHp;
    const preMyHp = d.myHp;

    origDuelMove.call(this, move);

    if (d.finished) return;
    const dmgDealt = Math.max(0, preEnemyHp - d.enemyHp);
    if (path === 'sword' && move === 'strike') {
      const extra = Math.round(dmgDealt * 0.20);
      d.enemyHp = Math.max(0, d.enemyHp - extra);
      if (extra > 0) d.logs.push(`【剑修锐气】剑芒余威追加伤害 +${extra}！`);
    } else if (path === 'body' && move === 'guard') {
      const extra = Math.round(dmgDealt * 0.30);
      d.enemyHp = Math.max(0, d.enemyHp - extra);
      if (extra > 0) d.logs.push(`【体修反震】金刚铁骨额外反伤 +${extra}！`);
    } else if (path === 'demon' && (move === 'strike' || move === 'ultimate')) {
      const steal = Math.round(dmgDealt * 0.15);
      if (steal > 0) {
        d.myHp = Math.min(d.myMaxHp, d.myHp + steal);
        d.logs.push(`【魔修嗜血】汲取敌手精血回复气血 +${steal}！`);
      }
    } else if (path === 'spell') {
      d.myQi = Math.min(100, d.myQi + 10);
      if (move === 'ultimate') {
        const extra = Math.round(dmgDealt * 0.25);
        d.enemyHp = Math.max(0, d.enemyHp - extra);
        if (extra > 0) d.logs.push(`【法修神通】法术增幅追加 +${extra} 伤害！`);
      }
    } else if (path === 'alchemy' && move === 'meditate') {
      const extraHeal = Math.round(d.myMaxHp * 0.12);
      d.myHp = Math.min(d.myMaxHp, d.myHp + extraHeal);
    } else if (path === 'array') {
      const dmgTaken = Math.max(0, preMyHp - d.myHp);
      const refund = Math.round(dmgTaken * 0.18);
      if (refund > 0) d.myHp = Math.min(d.myMaxHp, d.myHp + refund);
    }

    // Properly resolve duel victory if extra path damage finished the opponent
    if (d.enemyHp <= 0 && !d.finished) {
      const m = this.run.master;
      d.finished = true;
      d.won = true;
      m.duelWins = (m.duelWins || 0) + 1;
      if (d.kind === 'explore_boss' && this.run.activeExplore) {
        const ex = this.run.activeExplore;
        ex.stones *= 2;
        ex.herbs *= 2;
        ex.exp = Math.round(ex.exp * 1.6);
        this.run.stones += ex.stones;
        this.run.herbs += ex.herbs;
        m.exp += ex.exp;
        this.addPrestige(28);
        d.logs.push(`【流派绝杀！】古战场宝藏翻倍收获：+${ex.stones} 灵石、+${ex.herbs} 灵草、+${ex.exp} 修为！`);
        this.run.activeExplore = null;
      } else {
        const lootStones = 95;
        const expGain = Math.round(this.getRealm(m.realmIdx).reqExp * 0.25);
        this.run.stones += lootStones;
        m.exp += expGain;
        this.addPrestige(25);
        if (d.npcId) {
          const npc = this.run.worldNpcs.find(x => x.id === d.npcId);
          if (npc) {
            npc.defeated = true;
            npc.relation = clamp((npc.relation || 0) + 12, -100, 100);
          }
        }
        d.logs.push(`【斗法获胜！】流派神通斩落敌手！威望 +25、灵石 +${lootStones}、修为 +${expGain}。`);
      }
      this.checkUnlockTitles();
    }

    this.save();
    this.emit();
  };

  // Recruit World NPC helper (handles Legend Protagonist + signature manual unlock!)
  proto.recruitWorldNpc = function (n, noteText) {
    if (!n || n.recruited) return null;
    n.recruited = true;
    const realm = this.getRealm(n.realmIdx);
    const newDisc = this.createDisciple({
      forcedRank: realm.tier >= 3 ? 'true' : 'inner',
      forcedRealm: n.realmIdx,
      forcedRoot: n.rootId,
      forcedConst: n.constId,
      forcedTalents: [n.talentId],
      forcedPath: n.cultPath,
      isLegend: !!n.isLegend
    });
    newDisc.name = n.name;
    newDisc.age = n.age;
    newDisc.portrait = n.portrait;
    newDisc.loyalty = clamp(65 + Math.round((n.relation || 0) * 0.25), 55, 95);
    newDisc.lastNote = noteText || `从「${n.sectName}」加入本宗！`;

    if (n.signatureManualId) {
      if (!this.run.manuals.includes(n.signatureManualId)) {
        this.run.manuals.push(n.signatureManualId);
      }
      newDisc.manualId = n.signatureManualId;
      newDisc.manualMastery[n.signatureManualId] = { stage: 2, exp: 0 };
    }

    this.computeIsQilin(newDisc);
    this.run.disciples.push(newDisc);
    this.run.stats.recruitedTotal += 1;
    this.run.yearStats.recruited += 1;
    if (newDisc.isQilin) this.run.stats.qilinCount = (this.run.stats.qilinCount || 0) + 1;

    if (n.isLegend) {
      const manName = n.signatureManualId ? this.getManual(n.signatureManualId)?.name : '';
      this.postMessage('sect', {
        sender: newDisc.name,
        role: '传奇主角入门',
        avatarTone: 'av-amber',
        avatarImg: this.portraitOf(newDisc),
        text: `【震古烁今！传奇主角「${newDisc.name}」入宗！】${manName ? `并顺手将绝学${manName}献入藏经阁！` : ''}`
      });
    }
    return newDisc;
  };

  proto.poachNpc = function (npcId) {
    const n = this.run.worldNpcs.find(x => x.id === npcId && x.alive && !x.recruited);
    if (n && n.isLegend) {
      const m = this.run.master;
      if (m.ap < 1) return { ok: false, msg: '本旬宗主行动点(AP)已用尽' };
      const realm = this.getRealm(n.realmIdx);
      const cost = Math.round(110 + realm.tier * 65);
      if (this.run.stones < cost) return { ok: false, msg: `诚意招募需要 ${cost} 灵石` };

      m.ap -= 1;
      this.run.stones -= cost;
      const myPower = this.getMasterPower();
      const npcPower = this.getNpcPower(n);
      const ratio = myPower / Math.max(1, npcPower);
      let chance = 0.38 + (n.relation || 0) * 0.004 + (ratio - 0.8) * 0.20 + (m.prestige || 0) * 0.002 + (m.titleId === 'poacher' ? 0.15 : 0);
      chance = clamp(chance, 0.15, 0.95);
      if (Math.random() < chance) {
        this.recruitWorldNpc(n, `被宗主重金与诚意邀入宗门（传奇主角）！`);
        m.poachCount = (m.poachCount || 0) + 1;
        this.addPrestige(25);
        this.checkUnlockTitles();
        this.checkGoals();
        this.save();
        this.emit();
        return { ok: true, msg: `招募成功！传奇主角「${n.name}」正式加入本宗！` };
      } else {
        n.relation = clamp((n.relation || 0) - 5, -100, 100);
        this.save();
        this.emit();
        return { ok: false, msg: `招募失败（成功率 ${Math.round(chance * 100)}%），「${n.name}」婉拒了邀约` };
      }
    }

    const beforeIds = new Set(this.run.disciples.map(d => d.id));
    const res = origPoachNpc.call(this, npcId);
    if (res && res.ok && n && n.signatureManualId) {
      if (!this.run.manuals.includes(n.signatureManualId)) this.run.manuals.push(n.signatureManualId);
      const added = this.run.disciples.find(d => !beforeIds.has(d.id));
      if (added) added.manualId = n.signatureManualId;
    }
    return res;
  };

  proto.buildLeaderboardEntries = function () {
    const entries = origBuildLB.call(this);
    for (const e of entries) {
      if (e.isMaster) {
        e.cultPath = this.run.master.cultPath || 'sword';
        e.isLegend = false;
      } else if (e.isMine) {
        const d = this.run.disciples.find(x => x.id === e.id);
        e.cultPath = d ? d.cultPath : 'spell';
        e.isLegend = !!(d && d.isLegend);
      } else if (e.npc) {
        e.cultPath = e.npc.cultPath || 'spell';
        e.isLegend = !!e.npc.isLegend;
      }
    }
    return entries;
  };

  proto.resolveApproval = function (channelId, msgId, actionId, extra) {
    const ch = this.run.channels[channelId];
    const msg = ch && ch.messages.find(m => m.id === msgId);
    const app = msg && msg.approval;
    if (app && !app.resolved && app.kind === 'legend_visit') {
      const p = app.payload || {};
      const visit = DATA.LEGEND_VISITS.find(v => v.npcId === p.npcId);
      const choice = visit && visit.choices.find(c => c.id === actionId);
      const npc = this.run.worldNpcs.find(n => n.id === p.npcId);
      if (!choice || !npc) return;

      const eff = choice.eff || {};
      if (eff.stones && eff.stones < 0 && this.run.stones < Math.abs(eff.stones)) return;
      if (eff.herbs && eff.herbs < 0 && this.run.herbs < Math.abs(eff.herbs)) return;
      if (eff.stones) this.run.stones = Math.max(0, this.run.stones + eff.stones);
      if (eff.herbs) this.run.herbs = Math.max(0, this.run.herbs + eff.herbs);
      if (eff.pill) this.run.pills[eff.pill] = (this.run.pills[eff.pill] || 0) + 1;
      if (eff.masterExpPct) this.run.master.exp += Math.round(this.getRealm(this.run.master.realmIdx).reqExp * eff.masterExpPct);
      if (eff.rel) npc.relation = clamp((npc.relation || 0) + eff.rel, -100, 100);

      if (typeof eff.recruitChance === 'number') {
        if (!npc.recruited && Math.random() < eff.recruitChance) {
          this.recruitWorldNpc(npc, `奇遇造访山门后欣然入宗！`);
          app.resolutionText = choice.res;
        } else {
          npc.relation = clamp((npc.relation || 0) + 18, -100, 100);
          app.resolutionText = choice.failRes || choice.res;
        }
      } else {
        app.resolutionText = choice.res;
      }
      app.resolved = true;
      this.save();
      this.emit();
      return;
    }
    return origResolveApproval.call(this, channelId, msgId, actionId, extra);
  };

  proto.stepTick = function () {
    if (!this.run || this.run.ended) return;
    if (this.run.activeWar || this.run.activeTournament || this.run.activeTribulation || this.run.activeSummit || this.run.activeDuel || this.run.activeExplore) {
      return;
    }

    origStepTick.call(this);
    if (this.run.ended) return;

    this.initV5RunFields(this.run);

    // 1. Advance manual mastery & path cultivation bonus
    const m = this.run.master;
    if (m.manualId) this.advanceManualMastery(m, m.manualId, 10);
    if (m.cultPath === 'demon' || m.cultPath === 'spell') {
      const rate = m.cultPath === 'demon' ? 0.28 : 0.18;
      m.exp += Math.round((10 + this.getRealm(m.realmIdx).tier * 6) * rate);
    }

    for (const d of this.run.disciples) {
      if (d.manualId) this.advanceManualMastery(d, d.manualId, 10);
      if (d.job !== 'expedition' && (d.cultPath === 'demon' || d.cultPath === 'spell')) {
        const rate = d.cultPath === 'demon' ? 0.28 : 0.18;
        d.exp += Math.round((7 + this.getRealm(d.realmIdx).tier * 4) * rate);
      }
      if (d.cultPath === 'demon' && !d.soulMarked && Math.random() < 0.25) {
        d.ambition = clamp(d.ambition + 1, 0, 100);
      }
    }

    // 2. Periodic Legend Protagonist Visit (6% chance when no pending fortune approval)
    const hasPendingFortune = this.run.channels.fortune.messages.some(msg => msg.type === 'approval' && msg.approval && !msg.approval.resolved);
    if (!hasPendingFortune && this.run.tick >= 4 && Math.random() < 0.06) {
      const candidates = DATA.LEGEND_VISITS.filter(v => {
        const n = this.run.worldNpcs.find(x => x.id === v.npcId);
        return n && n.alive && !n.recruited;
      });
      if (candidates.length) {
        const visit = pickRandom(candidates);
        const npc = this.run.worldNpcs.find(x => x.id === visit.npcId);
        this.postMessage('fortune', {
          type: 'approval',
          sender: npc.name,
          role: '传奇造访',
          avatarTone: 'av-amber',
          avatarImg: DATA.ASSETS.portraits[npc.portrait % DATA.ASSETS.portraits.length],
          image: DATA.ASSETS.scenes.encounter,
          text: visit.text,
          approval: {
            id: uid('legv'),
            kind: 'legend_visit',
            title: visit.title,
            payload: { npcId: visit.npcId },
            resolved: false,
            resolutionText: '',
            actions: visit.choices.map(c => ({ id: c.id, label: c.label, style: c.id === 'invite' ? 'primary' : 'ghost' }))
          }
        });
      }
    }

    this.save();
    this.emit();
  };
})(typeof window !== 'undefined' ? window : globalThis);
