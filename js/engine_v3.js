(function (global) {
  'use strict';

  const SectOA = global.SectOA = global.SectOA || {};
  const DATA = SectOA.DATA;
  const Engine = SectOA.Engine;
  if (!Engine || !DATA) return;

  const proto = Engine.prototype;
  const RARITY_TIERS = ['普通', '良才', '天骄', '异变', '绝世', '神话'];
  const HIGH_RARITIES = new Set(['绝世', '传说', '神话']);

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
    return (prefix || 'v3') + '_' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
  }

  // Save originals
  const origEnsure = proto.ensureRunDefaults;
  const origStartNewRun = proto.startNewRun;
  const origCreateDisciple = proto.createDisciple;
  const origGetMasterPower = proto.getMasterPower;
  const origGetDisciplePower = proto.getDisciplePower;
  const origGetSectTotalPower = proto.getSectTotalPower;
  const origEstimateIncome = proto.estimateIncomePerTick;
  const origEstimateHerbs = proto.estimateHerbsPerTick;
  const origRecalcArray = proto.recalcArrayMax;
  const origStepTick = proto.stepTick;
  const origRemoveDisciple = proto.removeDisciple;
  const origTriggerDefection = proto.triggerDefection;
  const origResolveApproval = proto.resolveApproval;
  const origUsePill = proto.usePill;
  const origTribulationAction = proto.tribulationAction;
  const origWarAction = proto.warAction;
  const origApplyEffect = proto.applyEncounterEffect;

  // Lookup helpers
  proto.getTalent = function (id) {
    return DATA.TALENTS.find(t => t.id === id) || DATA.TALENTS[0];
  };

  proto.getManual = function (id) {
    return DATA.MANUALS.find(m => m.id === id) || null;
  };

  proto.getArtifact = function (id) {
    return (this.run && this.run.artifacts || []).find(a => a.id === id) || null;
  };

  proto.getBeastDef = function (id) {
    return DATA.BEASTS.find(b => b.id === id) || null;
  };

  proto.getDoctrineDef = function (id) {
    return DATA.DOCTRINES.find(d => d.id === id) || DATA.DOCTRINES[0];
  };

  proto.computeIsQilin = function (d) {
    if (!d) return false;
    const root = this.getRoot(d.rootId);
    const con = this.getConst(d.constId);
    const talents = (d.talents || []).map(tid => this.getTalent(tid));
    if (root.rarity === '神话' || con.rarity === '神话' || talents.some(t => t.rarity === '神话')) {
      d.isQilin = true;
      return true;
    }
    let highCount = 0;
    if (HIGH_RARITIES.has(root.rarity)) highCount++;
    if (HIGH_RARITIES.has(con.rarity)) highCount++;
    if (talents.some(t => HIGH_RARITIES.has(t.rarity))) highCount++;
    d.isQilin = highCount >= 2;
    return d.isQilin;
  };

  proto.initV3RunFields = function (run) {
    if (!run) return;
    if (!run.doctrine) run.doctrine = { path: 'neutral', points: { righteous: 0, demonic: 0, merchant: 0 } };
    if (!Array.isArray(run.manuals)) run.manuals = ['qinglian_sword'];
    if (!Array.isArray(run.artifacts)) run.artifacts = [];
    if (!run.beast) run.beast = { id: null, stage: 0, exp: 0, hatched: false };
    if (!Array.isArray(run.loans)) run.loans = [];
    if (typeof run.mercenaryPower !== 'number') run.mercenaryPower = 0;
    if (typeof run.mercenaryTicks !== 'number') run.mercenaryTicks = 0;
    if (typeof run.lastSummitYear !== 'number') run.lastSummitYear = 0;
    if (typeof run.lastCalamityYear !== 'number') run.lastCalamityYear = 0;
    if (run.activeSummit === undefined) run.activeSummit = null;
    if (run.stats && typeof run.stats.qilinCount !== 'number') run.stats.qilinCount = 0;

    if (run.master) {
      if (run.master.manualId === undefined) run.master.manualId = null;
      if (run.master.artifactId === undefined) run.master.artifactId = null;
      if (run.master.customRootId === undefined) run.master.customRootId = null;
      if (run.master.customConstId === undefined) run.master.customConstId = null;
    }

    if (run.channels && !run.channels.dm) {
      run.channels.dm = {
        id: 'dm',
        name: '弟子私信',
        desc: '门人单独请示、献宝、告状与谈心小窗',
        badge: '私',
        colorClass: 'ch-dm',
        unread: 0,
        messages: []
      };
    }

    for (const s of (run.sects || [])) {
      if (typeof s.marriedTicks !== 'number') s.marriedTicks = 0;
    }

    for (const d of (run.disciples || [])) {
      if (!Array.isArray(d.talents) || d.talents.length === 0) {
        const t1 = DATA.pickWeighted(DATA.TALENTS, 1);
        d.talents = [t1.id];
      }
      if (d.masterId === undefined) d.masterId = null;
      if (d.manualId === undefined) d.manualId = null;
      if (d.artifactId === undefined) d.artifactId = null;
      if (typeof d.soulMarked !== 'boolean') d.soulMarked = false;
      if (d.spySectId === undefined) d.spySectId = null;
      if (typeof d.spyExposure !== 'number') d.spyExposure = 0;
      if (typeof d.spyMissions !== 'number') d.spyMissions = 0;
      if (typeof d.isQilin !== 'boolean') this.computeIsQilin(d);
    }
  };

  proto.ensureRunDefaults = function (run) {
    origEnsure.call(this, run);
    this.initV3RunFields(run);
  };

  proto.startNewRun = function (isInitial) {
    origStartNewRun.call(this, true);
    this.initV3RunFields(this.run);

    // Refresh initial recruit batch candidates to ensure talents/isQilin are properly flagged
    for (const d of this.run.disciples) {
      this.computeIsQilin(d);
    }
    this.recalcArrayMax();
    this.run.stats.peakPower = this.getSectTotalPower();

    if (!isInitial) {
      this.save();
      this.emit();
    }
  };

  proto.createDisciple = function (opts) {
    opts = opts || {};
    const d = origCreateDisciple.call(this, opts);

    const yingxianLvl = this.run ? this.getBuildingLevel('yingxian') : 0;
    let luckMult = (this.run && this.hasMasterConst('son_of_luck') ? 2.1 : 1.0) * (1 + 0.15 * yingxianLvl);
    if (this.run && this.run.beast && this.run.beast.hatched && this.run.beast.id === 'nine_fox') {
      luckMult *= (1 + 0.25 * this.run.beast.stage);
    }
    if (this.run && this.run.doctrine && this.run.doctrine.path === 'righteous') {
      luckMult *= 1.2;
    }

    let talents = [];
    if (opts.forcedTalents && opts.forcedTalents.length) {
      talents = opts.forcedTalents.slice();
    } else if (opts.forcedTalent) {
      talents = [opts.forcedTalent];
    } else {
      const t1 = DATA.pickWeighted(DATA.TALENTS, luckMult);
      talents.push(t1.id);
      if (Math.random() < 0.30) {
        const t2 = DATA.pickWeighted(DATA.TALENTS.filter(x => x.id !== t1.id), luckMult);
        if (t2) talents.push(t2.id);
      }
    }

    d.talents = talents;
    d.masterId = null;
    d.manualId = null;
    d.artifactId = null;
    d.soulMarked = false;
    d.spySectId = null;
    d.spyExposure = 0;
    d.spyMissions = 0;

    for (const tid of talents) {
      const t = this.getTalent(tid);
      d.loyalty = clamp(d.loyalty + (t.loyaltyMod || 0), 10, 100);
      d.ambition = clamp(d.ambition + (t.ambitionMod || 0), 0, 100);
    }
    this.computeIsQilin(d);
    return d;
  };

  proto.getManualBonus = function (holder, manualId) {
    const man = this.getManual(manualId);
    if (!man) return { cult: 0, power: 0 };
    let cult = man.cultBonus || 0;
    let power = man.powerBonus || 0;
    // Tag synergy (+25% relative)
    let syn = false;
    const rootId = holder.rootId || '';
    const constId = holder.constId || holder.customConstId || '';
    if (man.tag === 'sword' && (rootId === 'sword_mut' || constId === 'sword_bone' || constId === 'flawless_sword' || constId === 'sword_immortal')) syn = true;
    if (man.tag === 'fire' && (rootId === 'single_fire' || rootId === 'solar_glass' || constId === 'crimson_flame')) syn = true;
    if (man.tag === 'ice' && (rootId === 'ice_mut' || constId === 'taiyin_moon' || constId === 'pure_yin')) syn = true;
    if (man.tag === 'demonic' && (constId === 'nether_demon' || constId === 'blood_asura' || constId === 'spirit_devour')) syn = true;
    if (man.tag === 'wood' && (rootId === 'single_wood' || constId === 'azure_lotus' || constId === 'evergreen_life')) syn = true;
    if (man.tag === 'myth' && (constId === 'ziwei_emperor' || constId === 'chaos_lotus' || constId === 'wushi_dao')) syn = true;
    if (syn) {
      cult *= 1.25;
      power *= 1.25;
    }
    return { cult, power };
  };

  proto.getArtifactBonus = function (artifactId) {
    const art = this.getArtifact(artifactId);
    if (!art || art.stolenBy) return { powerPct: 0, cultPct: 0, stoneTick: 0, herbTick: 0, tribBonus: 0, surviveBonus: 0, spyBonus: 0, ambitionTick: 0 };
    const res = { powerPct: 0, cultPct: 0, stoneTick: 0, herbTick: 0, tribBonus: 0, surviveBonus: 0, spyBonus: 0, ambitionTick: 0 };
    for (const afId of (art.affixes || [])) {
      const af = DATA.ARTIFACT_AFFIXES.find(x => x.id === afId);
      if (!af) continue;
      if (af.powerPct) res.powerPct += af.powerPct;
      if (af.cultPct) res.cultPct += af.cultPct;
      if (af.stoneTick) res.stoneTick += af.stoneTick;
      if (af.herbTick) res.herbTick += af.herbTick;
      if (af.tribBonus) res.tribBonus += af.tribBonus;
      if (af.surviveBonus) res.surviveBonus += af.surviveBonus;
      if (af.spyBonus) res.spyBonus += af.spyBonus;
      if (af.ambitionTick) res.ambitionTick += af.ambitionTick;
    }
    return res;
  };

  proto.getMasterPower = function () {
    let base = origGetMasterPower.call(this);
    const m = this.run.master;
    let mult = 1.0;
    if (m.customRootId) {
      const cr = this.getRoot(m.customRootId);
      mult += Math.max(0, (cr.powerMult - 1) * 0.6);
    }
    if (m.customConstId) {
      const cc = this.getConst(m.customConstId);
      mult += cc.powerBonus || 0;
    }
    if (m.manualId) {
      mult += this.getManualBonus({ rootId: m.customRootId || m.rootId, constId: m.customConstId || m.constId }, m.manualId).power;
    }
    if (m.artifactId) {
      mult += this.getArtifactBonus(m.artifactId).powerPct;
    }
    return Math.round(base * mult);
  };

  proto.getDisciplePower = function (d) {
    const base = origGetDisciplePower.call(this, d);
    let mult = 1.0;
    for (const tid of (d.talents || [])) {
      mult += this.getTalent(tid).powerMod || 0;
    }
    if (d.manualId) {
      mult += this.getManualBonus(d, d.manualId).power;
    }
    if (d.artifactId) {
      mult += this.getArtifactBonus(d.artifactId).powerPct;
    }
    if (this.run && this.run.doctrine && this.run.doctrine.path === 'demonic') {
      mult += 0.12;
    }
    return Math.round(base * mult);
  };

  proto.getSectTotalPower = function () {
    let total = origGetSectTotalPower.call(this);
    if (this.run.mercenaryTicks > 0) {
      total += this.run.mercenaryPower || 0;
    }
    if (this.run.beast && this.run.beast.hatched) {
      const b = this.getBeastDef(this.run.beast.id);
      if (b) total += b.basePower * this.run.beast.stage;
      if (this.run.beast.id === 'thunder_roc') {
        total = Math.round(total * (1 + 0.06 * this.run.beast.stage));
      }
    }
    return total;
  };

  proto.estimateIncomePerTick = function () {
    let income = origEstimateIncome.call(this);
    for (const d of this.run.disciples) {
      if (d.constId === 'treasure_magnet') income += 12;
      for (const tid of (d.talents || [])) {
        income += this.getTalent(tid).stoneBonus || 0;
      }
      if (d.manualId === 'wanjin_abacus') income += 14;
      if (d.artifactId) income += this.getArtifactBonus(d.artifactId).stoneTick;
    }
    if (this.run.master.artifactId) {
      income += this.getArtifactBonus(this.run.master.artifactId).stoneTick;
    }
    if (this.run.beast && this.run.beast.hatched && this.run.beast.id === 'gold_rat') {
      income += 20 * this.run.beast.stage;
    }
    for (const s of this.run.sects) {
      if (s.marriedTicks > 0) income += 20;
    }
    if (this.run.doctrine && this.run.doctrine.path === 'merchant') {
      income = Math.round(income * 1.20);
    }
    return Math.round(income);
  };

  proto.estimateHerbsPerTick = function () {
    let herbs = origEstimateHerbs.call(this);
    if (this.run.beast && this.run.beast.hatched && this.run.beast.id === 'wood_deer') {
      herbs += 4 * this.run.beast.stage;
    }
    for (const d of this.run.disciples) {
      if (d.artifactId) herbs += this.getArtifactBonus(d.artifactId).herbTick;
    }
    return herbs;
  };

  proto.recalcArrayMax = function () {
    origRecalcArray.call(this);
    if (this.run.beast && this.run.beast.hatched && this.run.beast.id === 'water_turtle') {
      const bonus = 1 + 0.30 * this.run.beast.stage;
      this.run.arrayMaxHp = Math.round(this.run.arrayMaxHp * bonus);
      this.run.arrayHp = Math.min(this.run.arrayMaxHp, this.run.arrayHp);
    }
  };

  proto.getPoachChance = function (npcId) {
    const n = (this.run.worldNpcs || []).find(x => x.id === npcId && x.alive && !x.recruited);
    if (!n) return null;
    const m = this.run.master;
    const myPower = this.getMasterPower();
    const npcPower = this.getNpcPower(n);
    const ratio = myPower / Math.max(1, npcPower);
    let chance;
    if (n.isLegend) {
      chance = 0.38 + (n.relation || 0) * 0.004 + (ratio - 0.8) * 0.20 + (m.prestige || 0) * 0.002 + (m.titleId === 'poacher' ? 0.15 : 0);
      chance = clamp(chance, 0.15, 0.95);
    } else {
      chance = 0.28 + (n.relation || 0) * 0.004 + (ratio - 0.8) * 0.25 + (m.prestige || 0) * 0.002;
      if (!n.sectId) chance += 0.22;
      if (m.titleId === 'poacher') chance += 0.15;
      chance = clamp(chance, 0.12, 0.94);
    }
    const nTier = this.getRealm(n.realmIdx).tier;
    const mTier = this.getRealm(m.realmIdx).tier;
    const cost = n.sectId ? (220 + n.realmIdx * 35) : Math.round(110 + nTier * 65);
    let blockedReason = '';
    if (!n.poachable || n.role === 'master') blockedReason = '无法挖角';
    else if (n.realmIdx > m.realmIdx + 1 || nTier > mTier + 1) blockedReason = '境界过高';
    else if (n.isLegend && !n.questDone) blockedReason = '需完成专属机缘';
    else if (n.isLegend && (n.relation || 0) < 70) blockedReason = '好感需≥70';
    else if (n.isLegend && mTier < nTier) blockedReason = '需大境界压制';
    else if (n.sectId && (n.relation || 0) < 75) blockedReason = '好感需≥75';
    return { chance, pct: Math.round(chance * 100), cost, blockedReason };
  };

  // Artifact & Disciple cleanup
  proto.removeDisciple = function (id) {
    const d = this.run.disciples.find(x => x.id === id);
    if (d && d.artifactId) {
      const art = this.getArtifact(d.artifactId);
      if (art && this._defectingId !== id) {
        art.equippedBy = null;
      }
      d.artifactId = null;
    }
    return origRemoveDisciple.call(this, id);
  };

  proto.triggerDefection = function (disciple, reason) {
    const art = disciple.artifactId ? this.getArtifact(disciple.artifactId) : null;
    const elderMaster = disciple.masterId && disciple.masterId !== 'master'
      ? this.run.disciples.find(x => x.id === disciple.masterId)
      : null;

    this._defectingId = disciple.id;
    origTriggerDefection.call(this, disciple, reason);
    this._defectingId = null;

    if (art) {
      const fug = this.run.fugitives.find(f => f.id === disciple.id);
      art.equippedBy = null;
      if (fug) {
        art.stolenBy = fug.id;
        fug.power += Math.round(220 * (1 + (art.rarityTier || 1) * 0.4));
        this.postMessage('sect', {
          type: 'system',
          text: `【雪上加霜】叛徒「${disciple.name}」竟连同你赐予的本命神兵【${art.name}】一并卷走！`
        });
      }
    }
    if (elderMaster && reason && reason.includes('辞退')) {
      elderMaster.loyalty = clamp(elderMaster.loyalty - 22, 0, 100);
      this.postMessage('dm', {
        sender: elderMaster.name,
        role: '长老不满',
        avatarImg: this.portraitOf(elderMaster),
        text: `掌门！${disciple.name}乃老夫亲手教导的爱徒，您说赶就赶，未免太不把老夫放在眼里了！（忠诚 -22）`
      });
    }
  };

  proto.warAction = function (cmd) {
    const w = this.run.activeWar;
    const fugId = w && w.kind === 'fugitive' ? null : null;
    // Track fugitive stolen artifact recovery if war ends in victory
    const beforeFinished = w && w.finished;
    origWarAction.call(this, cmd);
    if (w && !beforeFinished && w.finished && w.won) {
      for (const art of this.run.artifacts) {
        if (art.stolenBy && w.enemyName.includes(this.run.fugitives.find(f => f.id === art.stolenBy)?.name || '__')) {
          art.stolenBy = null;
        }
      }
      // Also recover any stolen artifact whose fugitive is no longer in fugitives
      const activeFugIds = new Set(this.run.fugitives.map(f => f.id));
      for (const art of this.run.artifacts) {
        if (art.stolenBy && !activeFugIds.has(art.stolenBy)) {
          art.stolenBy = null;
          this.postMessage('sect', { type: 'system', text: `【失物归赵】战场上成功夺回被盗神兵【${art.name}】！` });
        }
      }
    }
  };

  // Override usePill for 洗髓丹 -> 神话 upgrade & Qilin recalc
  proto.usePill = function (pillId, targetId) {
    if (pillId === 'xisui') {
      const owned = this.run.pills.xisui || 0;
      if (owned <= 0) return { ok: false, msg: '库存「洗髓丹」不足' };
      const disc = this.run.disciples.find(d => d.id === targetId);
      if (!disc) return { ok: false, msg: '未找到目标弟子' };
      const curRoot = this.getRoot(disc.rootId);
      const curIdx = RARITY_TIERS.indexOf(curRoot.rarity);
      if (curIdx >= RARITY_TIERS.length - 1) {
        return { ok: false, msg: `${disc.name} 已是最高【神话】灵根，洗髓丹无法再提升！` };
      }
      const higherRoots = DATA.ROOTS.filter(r => RARITY_TIERS.indexOf(r.rarity) > curIdx);
      const newRoot = pickRandom(higherRoots);
      disc.rootId = newRoot.id;
      disc.loyalty = clamp(disc.loyalty + 8, 0, 100);
      this.run.pills.xisui = owned - 1;
      const wasQilin = disc.isQilin;
      this.computeIsQilin(disc);
      const qilinNote = (!wasQilin && disc.isQilin) ? ' 惊现【麒麟子】气象！' : '';
      disc.lastNote = `服洗髓丹脱胎换骨，蜕变为【${newRoot.name}】！`;
      const msg = `${disc.name} 洗髓成功！灵根由「${curRoot.name}」蜕变为【${newRoot.name}】（${newRoot.rarity}）！${qilinNote}`;
      this.postMessage('sect', { type: 'system', text: `【赐丹】${msg}` });
      this.save();
      this.emit();
      return { ok: true, msg };
    }
    return origUsePill.call(this, pillId, targetId);
  };

  // Doctrine & Forbidden Arts
  proto.setDoctrine = function (path) {
    if (!DATA.DOCTRINES.some(d => d.id === path)) return { ok: false, msg: '无效道统' };
    this.run.doctrine.path = path;
    if (path === 'righteous') {
      for (const s of this.run.sects) {
        if (s.id === 'tianjian' || s.id === 'baicao') s.attitude += 12;
        if (s.id === 'xuesha') s.attitude -= 15;
      }
    } else if (path === 'demonic') {
      for (const s of this.run.sects) {
        if (s.id === 'tianjian' || s.id === 'xuanbing') s.attitude -= 20;
        if (s.id === 'xuesha') s.attitude += 15;
      }
    }
    const def = this.getDoctrineDef(path);
    this.postMessage('sect', { type: 'system', text: `【宗门立道】掌门正式定下宗门路线为「${def.name}」！` });
    this.save();
    this.emit();
    return { ok: true, msg: `宗门路线已切换为「${def.name}」` };
  };

  proto.righteousPact = function () {
    if (this.run.doctrine.path !== 'righteous') return { ok: false, msg: '仅【正道玄门】路线可用' };
    if (this.run.stones < 80) return { ok: false, msg: '灵石不足 80' };
    this.run.stones -= 80;
    this.run.exposure = clamp(this.run.exposure - 15, 2, 100);
    for (const d of this.run.disciples) d.loyalty = clamp(d.loyalty + 12, 0, 100);
    this.postMessage('sect', { type: 'system', text: `【正气盟约】宗门昭告正道清誉，曝光度 -15%，全宗忠诚 +12！` });
    this.save();
    this.emit();
    return { ok: true, msg: '正气盟约发动成功！' };
  };

  proto.soulMarkDisciple = function (id) {
    if (this.run.doctrine.path !== 'demonic') return { ok: false, msg: '仅【九幽魔宗】路线可种生死魂印' };
    const d = this.run.disciples.find(x => x.id === id);
    if (!d) return { ok: false, msg: '未找到弟子' };
    if (d.soulMarked) return { ok: false, msg: '该弟子已被种下魂印' };
    if (this.run.stones < 40) return { ok: false, msg: '灵石不足 40' };
    this.run.stones -= 40;
    d.soulMarked = true;
    d.loyalty = 100;
    d.lastNote = '已被掌门强行种下生死魂印，生死皆由掌门一念决定。';
    for (const other of this.run.disciples) {
      if (other.id !== id && !other.soulMarked) other.loyalty = clamp(other.loyalty - 5, 0, 100);
    }
    this.postMessage('secret', { type: 'system', text: `【魔门禁术】掌门在「${d.name}」识海种下生死魂印，其表面忠诚永固，众未受印弟子心生畏惧。` });
    this.save();
    this.emit();
    return { ok: true, msg: `已对 ${d.name} 种下生死魂印` };
  };

  proto.absorbDisciple = function (id) {
    if (this.run.doctrine.path !== 'demonic') return { ok: false, msg: '仅【九幽魔宗】路线可用吸功炼化' };
    const d = this.run.disciples.find(x => x.id === id);
    if (!d) return { ok: false, msg: '未找到弟子' };
    const dPower = this.getDisciplePower(d);
    const gainExp = Math.round(this.getRealm(d.realmIdx).reqExp * 0.80);
    const elderMaster = d.masterId && d.masterId !== 'master'
      ? this.run.disciples.find(x => x.id === d.masterId)
      : null;

    this.removeDisciple(d.id);
    this.run.master.exp += gainExp;
    this.run.master.bonusPower = (this.run.master.bonusPower || 0) + Math.round(dPower * 0.20);
    this.run.exposure = clamp(this.run.exposure + 8, 2, 100);

    for (const other of this.run.disciples) {
      if (!other.soulMarked) other.loyalty = clamp(other.loyalty - 12, 0, 100);
    }
    if (elderMaster) elderMaster.loyalty = clamp(elderMaster.loyalty - 25, 0, 100);

    this.postMessage('secret', { type: 'system', text: `【吸功大法】掌门密室吸干「${d.name}」毕生修为！掌门修为 +${gainExp}、永久战力 +${Math.round(dPower * 0.20)}，全宗人心惶惶。` });
    this.save();
    this.emit();
    return { ok: true, msg: `已吸功炼化 ${d.name}，掌门战力永久大涨！` };
  };

  proto.possessDisciple = function (id) {
    if (this.run.doctrine.path !== 'demonic') return { ok: false, msg: '仅【九幽魔宗】路线可用夺舍禁术' };
    const d = this.run.disciples.find(x => x.id === id);
    if (!d) return { ok: false, msg: '未找到弟子' };
    if (this.run.stones < 200) return { ok: false, msg: '灵石不足 200' };

    this.run.stones -= 200;
    const oldAge = this.run.master.age;
    this.run.master.age = d.age;
    this.run.master.customRootId = d.rootId;
    this.run.master.customConstId = d.constId;
    this.removeDisciple(d.id);
    this.run.exposure = clamp(this.run.exposure + 15, 2, 100);

    for (const other of this.run.disciples) {
      if (!other.soulMarked) other.loyalty = clamp(other.loyalty - 20, 0, 100);
    }

    const rName = this.getRoot(this.run.master.customRootId).name;
    const cName = this.getConst(this.run.master.customConstId).name;
    this.postMessage('secret', { type: 'system', text: `【惊世夺舍】掌门以老迈之躯（${oldAge}岁）夺舍「${d.name}」肉身！重获 ${d.age} 岁青春骨龄与【${rName} / ${cName}】！` });
    this.save();
    this.emit();
    return { ok: true, msg: `夺舍成功！继承 ${d.age} 岁骨龄与顶级根骨！` };
  };

  proto.getLoanQuote = function (sectId) {
    const s = this.run.sects.find(x => x.id === sectId);
    if (!s) return null;
    let repayChance = 0.68 + (s.attitude || 0) * 0.0015;
    if (s.relation === 'vassal') repayChance += 0.08;
    if (s.relation === 'hostile') repayChance -= 0.12;
    return {
      principal: 150,
      amount: 230,
      ticks: 6,
      repayChance: clamp(repayChance, 0.45, 0.85),
      defaultRecovery: 30
    };
  };

  proto.issueLoan = function (sectId) {
    if (this.run.doctrine.path !== 'merchant') return { ok: false, msg: '仅【万金商盟】路线可发放商道借款' };
    const s = this.run.sects.find(x => x.id === sectId);
    if (!s) return { ok: false, msg: '目标宗门不存在' };
    if (this.run.loans.some(l => l.sectId === sectId)) return { ok: false, msg: '该宗门尚有未结清借款' };
    const quote = this.getLoanQuote(sectId);
    if (this.run.stones < quote.principal) return { ok: false, msg: `灵石不足 ${quote.principal}` };

    this.run.stones -= quote.principal;
    this.run.loans.push({
      sectId,
      sectName: s.name,
      principal: quote.principal,
      amount: quote.amount,
      ticksLeft: quote.ticks,
      repayChance: quote.repayChance,
      defaultRecovery: quote.defaultRecovery
    });
    this.postMessage('diplomacy', {
      type: 'system',
      text: `【商道放款】向「${s.name}」借出 ${quote.principal} 灵石，6 旬后足额偿还 ${quote.amount} 的概率为 ${Math.round(quote.repayChance * 100)}%；违约仅追回 ${quote.defaultRecovery}，不以宗抵债。`
    });
    this.save();
    this.emit();
    return { ok: true, msg: `已放款 ${quote.principal}；回款率 ${Math.round(quote.repayChance * 100)}%，违约可能亏损 ${quote.principal - quote.defaultRecovery}` };
  };

  proto.hireMercenaries = function () {
    if (this.run.doctrine.path !== 'merchant') return { ok: false, msg: '仅【万金商盟】路线可雇佣散修军团' };
    if (this.run.stones < 150) return { ok: false, msg: '灵石不足 150' };
    this.run.stones -= 150;
    this.run.mercenaryPower = 600 + this.getRealm(this.run.master.realmIdx).tier * 250;
    this.run.mercenaryTicks = 12;
    this.postMessage('sect', { type: 'system', text: `【散修佣兵团】砸下重金雇佣佣兵护宗 1 年，全宗总战力临时暴涨 +${this.run.mercenaryPower}！` });
    this.save();
    this.emit();
    return { ok: true, msg: `雇佣成功！总战力临时 +${this.run.mercenaryPower}` };
  };

  // Lineage & Factions
  proto.acceptPersonalDisciple = function (id) {
    const d = this.run.disciples.find(x => x.id === id);
    if (!d) return { ok: false, msg: '未找到弟子' };
    if (d.masterId === 'master') return { ok: false, msg: '已是掌门亲传弟子' };
    const count = this.run.disciples.filter(x => x.masterId === 'master').length;
    if (count >= 2) return { ok: false, msg: '掌门关门亲传限额 2 人' };
    d.masterId = 'master';
    d.loyalty = clamp(d.loyalty + 18, 0, 100);
    d.lastNote = '拜入掌门门下成为关门亲传，倍感荣耀。';
    this.postMessage('sect', { type: 'system', text: `【收徒大典】掌门正式收「${d.name}」为关门亲传弟子！` });
    this.save();
    this.emit();
    return { ok: true, msg: `已收 ${d.name} 为关门亲传` };
  };

  proto.getFactions = function () {
    const factions = [];
    const masterLine = this.run.disciples.filter(d => d.masterId === 'master');
    factions.push({
      id: 'master',
      name: '掌门嫡系一脉',
      leaderName: '掌门（本人）',
      leaderPortrait: DATA.ASSETS.master,
      members: masterLine,
      power: this.getMasterPower() + masterLine.reduce((s, d) => s + this.getDisciplePower(d), 0),
      avgLoyalty: masterLine.length ? Math.round(masterLine.reduce((s, d) => s + d.loyalty, 0) / masterLine.length) : 100
    });

    const elders = this.run.disciples.filter(d => d.rank === 'elder');
    for (const el of elders) {
      const mems = this.run.disciples.filter(d => d.masterId === el.id);
      const group = [el, ...mems];
      factions.push({
        id: el.id,
        name: `${el.name}长老一脉`,
        leaderName: `${el.name}（${el.elderRole ? DATA.ELDER_ROLES[el.elderRole].name : '长老'}）`,
        leaderPortrait: this.portraitOf(el),
        members: mems,
        power: group.reduce((s, d) => s + this.getDisciplePower(d), 0),
        avgLoyalty: Math.round(group.reduce((s, d) => s + d.loyalty, 0) / group.length)
      });
    }

    const unaligned = this.run.disciples.filter(d => d.rank !== 'elder' && !d.masterId);
    factions.push({
      id: 'unaligned',
      name: '寒门散修盟（无师承）',
      leaderName: '普通弟子群体',
      leaderPortrait: DATA.ASSETS.npc,
      members: unaligned,
      power: unaligned.reduce((s, d) => s + this.getDisciplePower(d), 0),
      avgLoyalty: unaligned.length ? Math.round(unaligned.reduce((s, d) => s + d.loyalty, 0) / unaligned.length) : 0
    });

    return factions;
  };

  // Espionage & Marriage
  proto.getSpyProfile = function (d) {
    let skill = 0.55;
    if (d.constId === 'scheme_master' || d.constId === 'shadow_assassin') skill += 0.25;
    if (d.rootId === 'shadow_mut') skill += 0.20;
    for (const tid of (d.talents || [])) {
      const talent = this.getTalent(tid);
      if (talent) skill += talent.spyBonus || 0;
    }
    if (d.artifactId) skill += this.getArtifactBonus(d.artifactId).spyBonus || 0;
    const exposure = clamp(d.spyExposure || 0, 0, 100);
    return {
      exposure,
      upkeep: 18,
      successRate: clamp(skill - exposure * 0.003, 0.15, 0.92)
    };
  };

  proto.dispatchSpy = function (discipleId, sectId) {
    const d = this.run.disciples.find(x => x.id === discipleId);
    const s = this.run.sects.find(x => x.id === sectId);
    if (!d || !s) return { ok: false, msg: '无效对象' };
    if (d.job === 'expedition' || d.job === 'spy' || d.job === 'marching') return { ok: false, msg: '该弟子正在执行任务中' };
    if (d.injuryTicks > 0) return { ok: false, msg: '伤员不可执行潜伏任务' };
    d.job = 'spy';
    d.spySectId = sectId;
    d.spyExposure = 0;
    d.spyMissions = 0;
    d.lastNote = `奉命潜伏于「${s.name}」担任商业/军事暗桩。`;
    this.postMessage('secret', {
      type: 'system',
      text: `【无间道启程】「${d.name}」易容混入「${s.name}」外门担任宗门暗桩！`
    });
    this.save();
    this.emit();
    return { ok: true, msg: `已派 ${d.name} 潜入 ${s.name}` };
  };

  proto.recallSpy = function (discipleId) {
    const d = this.run.disciples.find(x => x.id === discipleId);
    if (!d || d.job !== 'spy') return;
    d.job = 'cultivate';
    d.spySectId = null;
    d.spyExposure = 0;
    d.lastNote = '结束潜伏卧底任务平安归宗。';
    this.postMessage('secret', { type: 'system', text: `暗桩「${d.name}」已平安撤回宗门。` });
    this.save();
    this.emit();
  };

  proto.proposeMarriage = function (discipleId, sectId) {
    const d = this.run.disciples.find(x => x.id === discipleId);
    const s = this.run.sects.find(x => x.id === sectId);
    if (!d || !s) return { ok: false, msg: '无效对象' };
    if (d.job === 'expedition' || d.job === 'spy') return { ok: false, msg: '任务中弟子不可联姻' };

    this.removeDisciple(d.id);
    s.attitude += 45;
    s.marriedTicks = 24;
    this.postMessage('diplomacy', {
      sender: `${s.name}媒使`,
      role: '宗门联姻',
      avatarImg: DATA.ASSETS.sects[s.id],
      text: `两姓联姻、秦晋之好！感谢贵宗送来贤才「${d.name}」结缘，此后两年双方互市免战且每旬奉上商路分红 +20 灵石！`
    });
    this.save();
    this.emit();
    return { ok: true, msg: `已与 ${s.name} 联姻成功（2年免战+每旬+20灵石）` };
  };

  // Manuals & Artifact Forging
  proto.unlockManual = function (manualId) {
    const man = this.getManual(manualId);
    if (!man) return { ok: false, msg: '未知功法' };
    if (this.run.manuals.includes(manualId)) return { ok: false, msg: '已收录该功法' };
    const cjLvl = this.getBuildingLevel('cangjing');
    if (cjLvl < man.reqCangjing) return { ok: false, msg: `需要 ${man.reqCangjing} 级藏经阁` };
    if (this.run.stones < man.cost) return { ok: false, msg: `灵石不足 ${man.cost}` };
    this.run.stones -= man.cost;
    this.run.manuals.push(manualId);
    this.postMessage('sect', { type: 'system', text: `【藏经阁扩容】消耗 ${man.cost} 灵石抄录镇派功法【${man.name}】入阁！` });
    this.save();
    this.emit();
    return { ok: true, msg: `已收录【${man.name}】` };
  };

  proto.equipManual = function (targetId, manualId) {
    if (manualId && !this.run.manuals.includes(manualId)) return { ok: false, msg: '尚未解锁该功法' };
    if (targetId === 'master') {
      this.run.master.manualId = manualId || null;
    } else {
      const d = this.run.disciples.find(x => x.id === targetId);
      if (!d) return { ok: false, msg: '未找到弟子' };
      d.manualId = manualId || null;
    }
    this.save();
    this.emit();
    return { ok: true, msg: '功法配置已更新' };
  };

  proto.forgeArtifact = function () {
    const lqLvl = this.getBuildingLevel('lianqi');
    if (lqLvl < 1) return { ok: false, msg: '请先在洞府建造 1 级【炼器坊】' };
    const stoneCost = 60 + 25 * lqLvl;
    const herbCost = 15 + 5 * lqLvl;
    if (this.run.stones < stoneCost) return { ok: false, msg: `灵石不足 ${stoneCost}` };
    if (this.run.herbs < herbCost) return { ok: false, msg: `灵草不足 ${herbCost}` };

    this.run.stones -= stoneCost;
    this.run.herbs -= herbCost;

    const smithBonus = this.run.disciples.some(d => d.constId === 'master_smith' || (d.talents || []).includes('t_artisan_soul')) ? 1 : 0;
    const tierScore = lqLvl + smithBonus + (Math.random() < 0.3 ? 1 : 0);
    const rarity = tierScore >= 5 ? '绝世' : (tierScore >= 3 ? '天骄' : '良才');
    const color = rarity === '绝世' ? 'purple' : (rarity === '天骄' ? 'blue' : 'green');

    const base = pickRandom(DATA.ARTIFACT_BASES);
    const af1 = pickRandom(DATA.ARTIFACT_AFFIXES);
    const af2 = pickRandom(DATA.ARTIFACT_AFFIXES.filter(x => x.id !== af1.id));

    const artifact = {
      id: uid('art'),
      name: `${af1.name}·${base.name}`,
      baseId: base.id,
      rarity,
      rarityTier: rarity === '绝世' ? 3 : (rarity === '天骄' ? 2 : 1),
      color,
      affixes: [af1.id, af2.id],
      equippedBy: null,
      stolenBy: null
    };
    this.run.artifacts.push(artifact);
    this.postMessage('sect', {
      type: 'system',
      image: DATA.ASSETS.scenes.forge,
      text: `【神兵出炉】炼器坊火光冲天，成功铸出 ${rarity} 法宝【${artifact.name}】（${af1.desc} / ${af2.desc}）！`
    });
    this.save();
    this.emit();
    return { ok: true, msg: `铸出【${artifact.name}】！`, artifact };
  };

  proto.equipArtifact = function (targetId, artifactId) {
    // Clear previous equipped artifact on target
    if (targetId === 'master') {
      if (this.run.master.artifactId) {
        const prev = this.getArtifact(this.run.master.artifactId);
        if (prev) prev.equippedBy = null;
      }
      this.run.master.artifactId = null;
    } else {
      const d = this.run.disciples.find(x => x.id === targetId);
      if (!d) return { ok: false, msg: '未找到弟子' };
      if (d.artifactId) {
        const prev = this.getArtifact(d.artifactId);
        if (prev) prev.equippedBy = null;
      }
      d.artifactId = null;
    }

    if (artifactId) {
      const art = this.getArtifact(artifactId);
      if (!art || art.stolenBy) return { ok: false, msg: '法宝不可用' };
      // Unassign previous owner if equipped elsewhere
      if (art.equippedBy === 'master') this.run.master.artifactId = null;
      else if (art.equippedBy) {
        const oldHolder = this.run.disciples.find(x => x.id === art.equippedBy);
        if (oldHolder) oldHolder.artifactId = null;
      }
      art.equippedBy = targetId;
      if (targetId === 'master') this.run.master.artifactId = art.id;
      else this.run.disciples.find(x => x.id === targetId).artifactId = art.id;
    }

    this.save();
    this.emit();
    return { ok: true, msg: '法宝装配已更新' };
  };

  // Guardian Beast
  proto.hatchBeast = function () {
    if (this.run.beast && this.run.beast.hatched) return { ok: false, msg: '已有护山灵兽' };
    if (this.run.stones < 50 || this.run.herbs < 20) return { ok: false, msg: '需灵石 50 与灵草 20' };
    this.run.stones -= 50;
    this.run.herbs -= 20;
    const b = pickRandom(DATA.BEASTS);
    this.run.beast = { id: b.id, stage: 1, exp: 0, hatched: true };
    this.recalcArrayMax();
    this.postMessage('sect', {
      type: 'system',
      image: DATA.ASSETS.scenes.beast,
      text: `【瑞兽降临】后山灵卵破壳，孵出护山灵兽【${b.name}】（幼年期）！`
    });
    this.save();
    this.emit();
    return { ok: true, msg: `成功孵化【${b.name}】！` };
  };

  proto.feedBeast = function () {
    if (!this.run.beast || !this.run.beast.hatched) return { ok: false, msg: '尚未孵化护山灵兽' };
    if (this.run.beast.stage >= 4) return { ok: false, msg: '灵兽已臻返祖神兽巅峰' };
    if (this.run.stones < 30 || this.run.herbs < 25) return { ok: false, msg: '需灵石 30 与灵草 25' };
    this.run.stones -= 30;
    this.run.herbs -= 25;

    const tamer = this.run.disciples.some(d => d.constId === 'beast_tamer' || (d.talents || []).includes('t_beast_whisper'));
    const gain = tamer ? 45 : 30;
    this.run.beast.exp += gain;
    const req = this.run.beast.stage * 60;
    let evolved = false;
    if (this.run.beast.exp >= req && this.run.beast.stage < 4) {
      this.run.beast.exp -= req;
      this.run.beast.stage += 1;
      evolved = true;
      this.recalcArrayMax();
      const bDef = this.getBeastDef(this.run.beast.id);
      this.postMessage('sect', { type: 'system', text: `【灵兽进阶】护山神兽「${bDef.name}」气息暴涨，迈入第 ${this.run.beast.stage} 阶！` });
    }
    this.save();
    this.emit();
    return { ok: true, msg: evolved ? '灵兽进阶了！' : `喂养成功，灵兽成长 +${gain}` };
  };

  proto.feedDiscipleToBeast = function (id) {
    if (!this.run.beast || !this.run.beast.hatched) return { ok: false, msg: '请先孵化护山灵兽' };
    const d = this.run.disciples.find(x => x.id === id);
    if (!d) return { ok: false, msg: '未找到弟子' };
    const bDef = this.getBeastDef(this.run.beast.id);
    const mult = this.run.beast.id === 'taotie' ? 1.6 : 1.0;

    this.removeDisciple(d.id);
    this.run.beast.exp += Math.round(80 * mult);
    while (this.run.beast.stage < 4 && this.run.beast.exp >= this.run.beast.stage * 60) {
      this.run.beast.exp -= this.run.beast.stage * 60;
      this.run.beast.stage += 1;
    }
    this.recalcArrayMax();

    const isDemo = this.run.doctrine && this.run.doctrine.path === 'demonic';
    for (const other of this.run.disciples) {
      other.ambition = clamp(other.ambition - 15, 0, 100);
      if (!isDemo && !other.soulMarked) other.loyalty = clamp(other.loyalty - 6, 0, 100);
    }

    this.postMessage('secret', {
      type: 'system',
      text: `【震慑全宗】逆徒「${d.name}」被拖往后山投喂护山灵兽「${bDef.name}」！众弟子胆寒，全宗野心 -15！`
    });
    this.save();
    this.emit();
    return { ok: true, msg: `已将 ${d.name} 投喂给 ${bDef.name}！` };
  };

  // 5-Year Summit & 10-Year Calamity
  proto.triggerSummit = function () {
    const curYear = this.currentYear();
    this.run.lastSummitYear = curYear;
    const scale = Math.max(250, Math.round(this.getSectTotalPower() * 0.45 + curYear * 90));
    const rivals = [
      { id: 'r1', name: '天剑阁圣子·陆玄清', sect: '天剑阁', power: Math.round(scale * 1.15) },
      { id: 'r2', name: '血煞宗魔子·厉血幽', sect: '血煞宗', power: Math.round(scale * 1.05) },
      { id: 'r3', name: '玄冰宫圣女·苏凝霜', sect: '玄冰宫', power: Math.round(scale * 0.95) },
      { id: 'r4', name: '万宝楼少主·钱万贯', sect: '万宝楼', power: Math.round(scale * 0.85) }
    ];
    this.run.activeSummit = {
      year: curYear,
      rivals,
      chosenId: null,
      logs: [],
      won: false,
      finished: false
    };
    this.run.speed = 0;
  };

  proto.runSummit = function (discipleId) {
    const sm = this.run.activeSummit;
    if (!sm || sm.finished) return { ok: false };
    const champ = this.run.disciples.find(d => d.id === discipleId);
    if (!champ) return { ok: false, msg: '请选择出战弟子' };

    sm.chosenId = champ.id;
    let pwr = this.getDisciplePower(champ);
    if (champ.isQilin) pwr = Math.round(pwr * 1.30);
    if ((champ.talents || []).includes('t_qilin_destiny')) pwr = Math.round(pwr * 1.25);

    sm.logs = [`我宗派出「${champ.name}」（论剑折算战力 ${pwr}）登台迎战青州四宗天骄！`];
    let wins = 0;
    for (const rv of sm.rivals) {
      const myRoll = Math.round(pwr * (0.85 + Math.random() * 0.35));
      const rvRoll = Math.round(rv.power * (0.85 + Math.random() * 0.30));
      if (myRoll >= rvRoll) {
        wins++;
        sm.logs.push(`【胜】「${champ.name}」剑光惊世，力压「${rv.name}」（${myRoll} vs ${rvRoll}）！`);
      } else {
        sm.logs.push(`【负】「${champ.name}」惜败于「${rv.name}」（${myRoll} vs ${rvRoll}），止步本轮。`);
        break;
      }
    }

    sm.finished = true;
    sm.won = wins === sm.rivals.length;
    if (sm.won) {
      this.run.stones += 500;
      this.meta.daoPoints += 15;
      champ.exp += Math.round(this.getRealm(champ.realmIdx).reqExp * 0.8);
      champ.loyalty = clamp(champ.loyalty + 20, 0, 100);
      // Award a top artifact
      const art = {
        id: uid('art'),
        name: '仙盟魁首·紫霄剑',
        baseId: 'azure_sword',
        rarity: '绝世',
        rarityTier: 3,
        color: 'purple',
        affixes: ['af_immortal', 'af_slay'],
        equippedBy: null,
        stolenBy: null
      };
      this.run.artifacts.push(art);
      sm.logs.push(`【登顶天骄榜！】全胜夺魁！获仙盟赏赐 +500 灵石、+15 轮回点与绝世神兵【${art.name}】！`);
      this.postMessage('sect', { type: 'system', text: `【名震青州】门下「${champ.name}」横扫青州仙盟论剑夺得魁首，赏赐绝世神兵【${art.name}】与 500 灵石！` });
    } else if (wins >= 2) {
      this.run.stones += 180;
      this.meta.daoPoints += 5;
      sm.logs.push(`【斩获佳绩】连胜 ${wins} 场位列前茅，获赏 +180 灵石、+5 轮回点。`);
    } else {
      sm.logs.push(`【重在参与】虽未能夺魁，我宗弟子亦见识了天下群雄风采。`);
    }

    this.save();
    this.emit();
    return { ok: true };
  };

  proto.closeSummit = function () {
    if (this.run.activeSummit && this.run.activeSummit.finished) {
      this.run.activeSummit = null;
      this.save();
      this.emit();
    }
  };

  // Resolve v3 approvals (calamity, dm_event, Qilin fanfare)
  proto.resolveApproval = function (channelId, msgId, actionId, extra) {
    const ch = this.run.channels[channelId];
    const msg = ch && ch.messages.find(m => m.id === msgId);
    const app = msg && msg.approval;

    if (app && !app.resolved) {
      if (app.kind === 'dm_event') {
        const p = app.payload || {};
        const d = this.run.disciples.find(x => x.id === p.discipleId);
        const target = p.targetId ? this.run.disciples.find(x => x.id === p.targetId) : null;
        const ev = DATA.DM_EVENTS.find(e => e.id === p.eventId);
        const choice = ev && ev.choices.find(c => c.id === actionId);
        if (!choice) return;
        const eff = choice.eff || {};
        if (eff.stones && eff.stones < 0 && this.run.stones < Math.abs(eff.stones)) return;
        if (eff.stones) this.run.stones = Math.max(0, this.run.stones + eff.stones);
        if (eff.herbs) this.run.herbs = Math.max(0, this.run.herbs + eff.herbs);
        if (d) {
          if (eff.setCultivate && d.job === 'mining') d.job = 'cultivate';
          if (eff.loyalty) d.loyalty = clamp(d.loyalty + eff.loyalty, 0, 100);
          if (eff.expPct) d.exp += Math.round(this.getRealm(d.realmIdx).reqExp * eff.expPct);
          if (eff.marryPartner && target && !d.partnerId && !target.partnerId) {
            d.partnerId = target.id;
            target.partnerId = d.id;
            target.loyalty = clamp(target.loyalty + (eff.loyalty || 10), 0, 100);
          }
        }
        if (target) {
          if (eff.targetAmb) target.ambition = clamp(target.ambition + eff.targetAmb, 0, 100);
          if (eff.targetLoyalty) target.loyalty = clamp(target.loyalty + eff.targetLoyalty, 0, 100);
        }
        if (eff.masterExpPct) {
          this.run.master.exp += Math.round(this.getRealm(this.run.master.realmIdx).reqExp * eff.masterExpPct);
        }
        app.resolved = true;
        app.resolutionText = choice.res;
        this.save();
        this.emit();
        return;
      }

      if (app.kind === 'calamity') {
        if (actionId === 'hero') {
          if (this.run.stones < 150) return;
          this.run.stones -= 150;
          this.meta.daoPoints += 25;
          this.run.arrayHp = Math.max(10, Math.round(this.run.arrayHp * 0.6));
          for (const s of this.run.sects) {
            s.attitude += 30;
            s.power = Math.round(s.power * 0.85);
          }
          app.resolved = true;
          app.resolutionText = '我宗倾力击退兽潮勇夺盟主之位！全州好感 +30，获得轮回点 +25！';
        } else if (actionId === 'watch') {
          for (const s of this.run.sects) s.power = Math.round(s.power * 0.72);
          app.resolved = true;
          app.resolutionText = '保存实力坐山观虎斗，各大邻宗在兽潮中实力均遭重创！';
        } else if (actionId === 'loot') {
          this.run.stones += 400;
          this.run.exposure = clamp(this.run.exposure + 15, 2, 100);
          for (const s of this.run.sects) {
            s.attitude -= 25;
            s.power = Math.round(s.power * 0.78);
          }
          app.resolved = true;
          app.resolutionText = '趁火打劫洗劫外宗库房净赚 +400 灵石，各方对你恨得牙痒！';
        }
        this.save();
        this.emit();
        return;
      }

      // Check Qilin hiring before original resolveApproval marks _hired
      if (app.kind === 'recruit' && actionId === 'hire_one' && extra && app.payload && app.payload.candidates) {
        const cand = app.payload.candidates[extra.candidateIndex];
        if (cand && !cand._hired && cand.isQilin) {
          this.run.stats.qilinCount = (this.run.stats.qilinCount || 0) + 1;
          this._pendingQilinBanner = cand;
        }
      }
    }

    const ret = origResolveApproval.call(this, channelId, msgId, actionId, extra);

    if (this._pendingQilinBanner) {
      const qc = this._pendingQilinBanner;
      this._pendingQilinBanner = null;
      this.postMessage('sect', {
        sender: '宗门天鼓',
        role: '麒麟子降世',
        avatarTone: 'av-amber',
        avatarImg: this.portraitOf(qc),
        text: `【紫气东来三万里！】招收的「${qc.name}」竟身负【${this.getRoot(qc.rootId).name} · ${this.getConst(qc.constId).name}】，乃千载难逢的麒麟子！`
      });
      this.save();
      this.emit();
    }
    return ret;
  };

  // Override stepTick to weave v3 systems cleanly around original tick
  proto.stepTick = function () {
    if (!this.run || this.run.ended) return;
    if (this.run.activeWar || this.run.activeTournament || this.run.activeTribulation || this.run.activeSummit) return;

    this.initV3RunFields(this.run);

    // Snapshot disciple realms & soulMarked status before tick
    const preRealms = new Map();
    const soulMarkedIds = new Set();
    for (const d of this.run.disciples) {
      preRealms.set(d.id, d.realmIdx);
      if (d.soulMarked) soulMarkedIds.add(d.id);
    }

    // Run v2 stepTick
    origStepTick.call(this);
    if (this.run.ended) return;

    // 1. Enforce soulMarked loyalty lock & artifact ambition/beast/manual cultivation bonuses
    for (const d of this.run.disciples) {
      if (soulMarkedIds.has(d.id) || d.soulMarked) {
        d.loyalty = 100;
      }
      // Manual & Talent extra cultivation progress + ambition ticks
      const realm = this.getRealm(d.realmIdx);
      let extraCult = 0;
      for (const tid of (d.talents || [])) extraCult += this.getTalent(tid).cultMod || 0;
      if (d.manualId) {
        const man = this.getManual(d.manualId);
        if (man) {
          extraCult += this.getManualBonus(d, d.manualId).cult;
          if (man.ambitionDelta) d.ambition = clamp(d.ambition + Math.round(man.ambitionDelta * 0.25), 0, 100);
        }
      }
      if (d.artifactId) {
        const ab = this.getArtifactBonus(d.artifactId);
        extraCult += ab.cultPct;
        if (ab.ambitionTick) d.ambition = clamp(d.ambition + ab.ambitionTick, 0, 100);
      }
      if (this.run.beast && this.run.beast.hatched && this.run.beast.id === 'wood_deer') {
        extraCult += 0.06 * this.run.beast.stage;
      }
      if (extraCult > 0 && d.job !== 'expedition') {
        d.exp += Math.round((8 + realm.tier * 4) * extraCult);
      }

      // Personal apprentice breakthrough feedback to Master!
      const oldIdx = preRealms.get(d.id);
      if (oldIdx !== undefined && d.realmIdx > oldIdx && d.masterId === 'master') {
        const mGain = Math.round(this.getRealm(this.run.master.realmIdx).reqExp * 0.15);
        this.run.master.exp += mGain;
        this.postMessage('sect', {
          type: 'system',
          text: `【教学相长】亲传弟子「${d.name}」突破境界，反哺掌门感悟，掌门修为 +${mGain}！`
        });
      }
    }

    // 2. Master manual/artifact cult bonus
    const m = this.run.master;
    if (m.manualId || m.artifactId) {
      const mb = this.getManualBonus({ rootId: m.customRootId || m.rootId, constId: m.customConstId || m.constId }, m.manualId);
      const ab = this.getArtifactBonus(m.artifactId);
      const mCult = mb.cult + ab.cultPct;
      if (mCult > 0) {
        m.exp += Math.round((10 + this.getRealm(m.realmIdx).tier * 6) * mCult);
      }
    }

    // 3. Mercenary & Marriage countdowns
    if (this.run.mercenaryTicks > 0) {
      this.run.mercenaryTicks -= 1;
      if (this.run.mercenaryTicks === 0) this.run.mercenaryPower = 0;
    }
    for (const s of this.run.sects) {
      if (s.marriedTicks > 0) s.marriedTicks -= 1;
    }

    // 4. Loans maturation
    const remLoans = [];
    for (const ln of this.run.loans) {
      ln.ticksLeft -= 1;
      if (ln.ticksLeft > 0) {
        remLoans.push(ln);
      } else {
        const debtor = this.run.sects.find(x => x.id === ln.sectId);
        const repayChance = typeof ln.repayChance === 'number' ? ln.repayChance : 0.68;
        const recovery = typeof ln.defaultRecovery === 'number' ? ln.defaultRecovery : 30;
        if (Math.random() < repayChance) {
          this.run.stones += ln.amount;
          this.postMessage('diplomacy', { type: 'system', text: `【借款收回】「${ln.sectName}」如期连本带利归还灵石 +${ln.amount}！` });
        } else {
          this.run.stones += recovery;
          if (debtor) debtor.attitude = clamp((debtor.attitude || 0) - 20, -100, 100);
          const loss = Math.max(0, (ln.principal || 150) - recovery);
          this.postMessage('diplomacy', {
            type: 'system',
            text: `【商道坏账】「${ln.sectName}」资金链断裂，仅追回 ${recovery} 灵石，实际亏损 ${loss}；双方好感 -20，债务不会转化为附属。`
          });
        }
      }
    }
    this.run.loans = remLoans;

    // 5. Elders adopt unaffiliated disciples
    if (this.run.tick % 4 === 0) {
      const elders = this.run.disciples.filter(d => d.rank === 'elder');
      for (const el of elders) {
        const count = this.run.disciples.filter(d => d.masterId === el.id).length;
        if (count < 2) {
          const cand = this.run.disciples.find(d => d.rank !== 'elder' && !d.masterId && d.job !== 'expedition' && d.job !== 'spy');
          if (cand) {
            cand.masterId = el.id;
            cand.loyalty = clamp(cand.loyalty + 6, 0, 100);
          }
        }
      }
    }

    // 6. Spies (暗桩) action every 3 ticks
    if (this.run.tick % 3 === 0) {
      for (const sp of this.run.disciples.filter(d => d.job === 'spy' && d.spySectId)) {
        const targetSect = this.run.sects.find(s => s.id === sp.spySectId);
        if (!targetSect) {
          sp.job = 'cultivate';
          sp.spySectId = null;
          sp.spyExposure = 0;
          continue;
        }
        const profile = this.getSpyProfile(sp);
        let canAct = true;
        if (this.run.stones < profile.upkeep) {
          canAct = false;
          sp.spyExposure = clamp(profile.exposure + 18, 0, 100);
          sp.loyalty = clamp(sp.loyalty - 6, 0, 100);
          this.postMessage('secret', {
            sender: sp.name,
            role: `${targetSect.name}暗桩`,
            avatarImg: this.portraitOf(sp),
            text: `【潜伏断供】本旬无力支付 ${profile.upkeep} 灵石经费，行动暂停；暴露 +18、忠诚 -6。`
          });
        } else {
          this.run.stones -= profile.upkeep;
        }

        // Double-agent betrayal check
        if (!sp.soulMarked && sp.loyalty < 45 && (sp.traits.includes('opportunist') || sp.traits.includes('greedy')) && Math.random() < 0.22) {
          this.postMessage('dm', {
            sender: sp.name,
            role: '暗桩反水',
            avatarImg: this.portraitOf(sp),
            text: `掌门别等了，${targetSect.name}给的实在太多了，我已经在这里当上真传，有空来投降吧~`
          });
          this.triggerDefection(sp, `卧底${targetSect.name}被对方高薪策反`);
          continue;
        }

        if (canAct) {
          sp.spyMissions = (sp.spyMissions || 0) + 1;
          if (Math.random() < profile.successRate) {
            sp.spyExposure = clamp(profile.exposure + 12, 0, 100);
            const roll = Math.random();
            if (roll < 0.45) {
              const loot = randInt(45, 100);
              this.run.stones += loot;
              this.postMessage('secret', {
                sender: sp.name,
                role: `${targetSect.name}暗桩`,
                avatarImg: this.portraitOf(sp),
                text: `【加密密电】行动成功，暗中汇回灵石 +${loot}；经费 -${profile.upkeep}，暴露升至 ${sp.spyExposure}%。`
              });
            } else if (roll < 0.72) {
              const locked = DATA.MANUALS.filter(m => !this.run.manuals.includes(m.id) && m.reqCangjing <= 4);
              if (locked.length) {
                const stolenMan = pickRandom(locked);
                this.run.manuals.push(stolenMan.id);
                this.postMessage('secret', {
                  sender: sp.name,
                  role: `${targetSect.name}暗桩`,
                  avatarImg: this.portraitOf(sp),
                  text: `【窃取秘籍】已将【${stolenMan.name}】拓印传回；经费 -${profile.upkeep}，暴露升至 ${sp.spyExposure}%。`
                });
              }
            } else {
              targetSect.power = Math.max(180, Math.round(targetSect.power * 0.94));
              this.postMessage('secret', {
                sender: sp.name,
                role: `${targetSect.name}暗桩`,
                avatarImg: this.portraitOf(sp),
                text: `【破坏阵眼】「${targetSect.name}」综合战力下降 6%；经费 -${profile.upkeep}，暴露升至 ${sp.spyExposure}%。`
              });
            }
          } else {
            sp.spyExposure = clamp(profile.exposure + 24, 0, 100);
            this.postMessage('secret', {
              sender: sp.name,
              role: `${targetSect.name}暗桩`,
              avatarImg: this.portraitOf(sp),
              text: `【行动受挫】本次未获得收益，经费 -${profile.upkeep}，暴露升至 ${sp.spyExposure}%。`
            });
          }
        }

        if (sp.spyExposure >= 100 || Math.random() < sp.spyExposure / 500) {
          targetSect.attitude = clamp((targetSect.attitude || 0) - 30, -100, 100);
          sp.job = 'cultivate';
          sp.spySectId = null;
          sp.injuryTicks = Math.max(sp.injuryTicks || 0, 3);
          sp.injuryLevel = 'minor';
          sp.injuryTickSet = this.run.tick;
          sp.injuryNote = '暗桩身份暴露，负伤逃回';
          sp.exp = Math.max(0, Math.round((sp.exp || 0) * 0.85));
          this.postMessage('secret', {
            sender: sp.name,
            role: '身份暴露',
            avatarImg: this.portraitOf(sp),
            text: `【暗桩暴露】身份被「${targetSect.name}」识破，负伤逃回：轻伤 3 旬、修为损失 15%，对方好感 -30。`
          });
          sp.spyExposure = 0;
        }
      }
    }

    // 7. 1-on-1 Disciple DM (弟子私信)
    const hasPendingDM = this.run.channels.dm.messages.some(m => m.type === 'approval' && m.approval && !m.approval.resolved);
    if (!hasPendingDM && this.run.disciples.length > 0 && Math.random() < 0.22) {
      const free = this.run.disciples.filter(d => d.job !== 'expedition' && d.job !== 'spy');
      if (free.length) {
        const sender = pickRandom(free);
        const eligible = DATA.DM_EVENTS.filter(ev => ev.filter(sender, this.run));
        if (eligible.length) {
          const ev = pickRandom(eligible);
          const others = this.run.disciples.filter(x => x.id !== sender.id);
          const target = others.length ? pickRandom(others) : null;
          this.postMessage('dm', {
            type: 'approval',
            sender: sender.name,
            role: `${DATA.RANKS[sender.rank].name}私聊`,
            avatarImg: this.portraitOf(sender),
            text: ev.text(sender, target),
            approval: {
              id: uid('dm'),
              kind: 'dm_event',
              title: `${sender.name} · ${ev.title}`,
              payload: { eventId: ev.id, discipleId: sender.id, targetId: target ? target.id : null },
              resolved: false,
              resolutionText: '',
              actions: ev.choices.map(c => ({ id: c.id, label: c.label, style: c.id === ev.choices[0].id ? 'primary' : 'ghost' }))
            }
          });
        }
      }
    }

    // 8. 5-Year Summit & 10-Year Calamity
    const curYear = this.currentYear();
    const xun = this.run.tick % 12;
    if (curYear % 5 === 0 && xun === 6 && this.run.lastSummitYear !== curYear && this.run.disciples.length > 0) {
      this.triggerSummit();
    } else if (curYear % 10 === 0 && xun === 9 && this.run.lastCalamityYear !== curYear) {
      this.run.lastCalamityYear = curYear;
      this.postMessage('diplomacy', {
        type: 'approval',
        sender: '青州各大掌门应急群',
        role: '十年浩劫',
        avatarTone: 'av-danger',
        avatarImg: DATA.ASSETS.npc,
        image: DATA.ASSETS.scenes.war,
        text: `【域外天魔与十年兽潮大劫爆发！】青州群雄在应急群里互相甩锅踢皮球，天剑阁催促我宗即刻表态！`,
        approval: {
          id: uid('cal'),
          kind: 'calamity',
          title: `第 ${curYear} 年 · 青州十年大劫应急决策`,
          urgent: true,
          resolved: false,
          resolutionText: '',
          actions: [
            { id: 'hero', label: '倾力抗劫争当盟主 (-150灵石，大涨好感与 +25轮回点)', style: 'primary' },
            { id: 'watch', label: '保存实力坐山观虎斗（邻宗重创，稳健发育）', style: 'ghost' },
            { id: 'loot', label: '趁火打劫洗劫邻宗 (+400灵石，全州交恶)', style: 'danger' }
          ]
        }
      });
      this.run.speed = 0;
    }

    this.save();
    this.emit();
  };

  // Hook tribulationAction to check soulMarked backlash on failure & beast/artifact tribulation bonus
  proto.tribulationAction = function (cmd) {
    const trib = this.run.activeTribulation;
    if (trib && !trib._v3BonusApplied) {
      trib._v3BonusApplied = true;
      if (this.run.master.artifactId) {
        trib.bonus += this.getArtifactBonus(this.run.master.artifactId).tribBonus;
      }
      if (this.run.beast && this.run.beast.hatched && this.run.beast.id === 'thunder_roc') {
        trib.bonus += 0.05 * this.run.beast.stage;
      }
    }
    const res = origTribulationAction.call(this, cmd);
    if (cmd === 'endure' && trib && trib.finished && !trib.success && !this.run.ended) {
      const marked = this.run.disciples.filter(d => d.soulMarked);
      if (marked.length > 0 && Math.random() < 0.25) {
        const rebel = pickRandom(marked);
        rebel.soulMarked = false;
        this.triggerDefection(rebel, '趁掌门渡劫重伤震碎生死魂印反噬逃亡');
      }
    }
    return res;
  };
})(typeof window !== 'undefined' ? window : globalThis);
