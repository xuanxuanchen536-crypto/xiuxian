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
    return (prefix || 'v4') + '_' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
  }

  const origInitV3 = proto.initV3RunFields;
  const origStartNewRun = proto.startNewRun;
  const origGetManual = proto.getManual;
  const origGetManualBonus = proto.getManualBonus;
  const origGetSectTotalPower = proto.getSectTotalPower;
  const origStepTick = proto.stepTick;
  const origRemoveDisciple = proto.removeDisciple;

  proto.getRarityMeta = function (rarity) {
    return (DATA.RARITY_META && DATA.RARITY_META[rarity]) || { tierCls: 'tier-common', ringCls: 'rar-gray', boxCls: '', score: 1 };
  };

  proto.getTitleDef = function (id) {
    return DATA.MASTER_TITLES.find(t => t.id === id) || DATA.MASTER_TITLES[0];
  };

  proto.initV4RunFields = function (run) {
    if (!run) return;
    const m = run.master;
    if (m) {
      if (typeof m.ap !== 'number') m.ap = 3;
      if (typeof m.maxAp !== 'number') m.maxAp = 3;
      if (typeof m.prestige !== 'number') m.prestige = 10;
      if (!m.titleId) m.titleId = 'novice';
      if (!Array.isArray(m.unlockedTitles)) m.unlockedTitles = ['novice'];
      if (m.spouse === undefined) m.spouse = null;
      if (typeof m.heirBorn !== 'boolean') m.heirBorn = false;
      if (typeof m.gambleWins !== 'number') m.gambleWins = 0;
      if (typeof m.duelWins !== 'number') m.duelWins = 0;
      if (typeof m.poachCount !== 'number') m.poachCount = 0;
      if (typeof m.dualCount !== 'number') m.dualCount = 0;
    }

    if (!Array.isArray(run.worldNpcs) || run.worldNpcs.length === 0) {
      run.worldNpcs = DATA.WORLD_NPCS.map(n => Object.assign({}, n, {
        exp: randInt(0, 40),
        relation: n.sectId === 'qingzhu' ? 20 : (n.sectId === 'xuesha' ? -15 : 5),
        alive: true,
        recruited: false,
        defeated: false,
        isSpouse: false
      }));
    }

    if (run.customManual === undefined) {
      run.customManual = this.meta && this.meta.legacyManual ? this.clone(this.meta.legacyManual) : null;
    }
    if (run.customManual && !run.manuals.includes('custom_sect_art')) {
      run.manuals.unshift('custom_sect_art');
    }

    if (run.activeDuel === undefined) run.activeDuel = null;
    if (run.activeExplore === undefined) run.activeExplore = null;
    if (run.lastGambleLog === undefined) run.lastGambleLog = null;
  };

  proto.initV3RunFields = function (run) {
    origInitV3.call(this, run);
    this.initV4RunFields(run);
  };

  proto.startNewRun = function (isInitial) {
    origStartNewRun.call(this, true);
    this.initV4RunFields(this.run);
    if (!isInitial) {
      this.save();
      this.emit();
    }
  };

  proto.getManual = function (id) {
    if (id === 'custom_sect_art' && this.run && this.run.customManual) {
      return this.run.customManual;
    }
    return origGetManual.call(this, id);
  };

  proto.getManualBonus = function (holder, manualId) {
    const res = origGetManualBonus.call(this, holder, manualId);
    if (manualId === 'custom_sect_art' && this.run && this.run.master && this.run.master.titleId === 'founder') {
      res.cult *= 1.20;
      res.power *= 1.20;
    }
    return res;
  };

  proto.getSectTotalPower = function () {
    let total = origGetSectTotalPower.call(this);
    if (this.run && this.run.master && this.run.master.titleId === 'supreme') {
      total = Math.round(total * 1.12);
    }
    return total;
  };

  proto.removeDisciple = function (id) {
    const removed = origRemoveDisciple.call(this, id);
    if (removed && this.run.master && this.run.master.spouse && this.run.master.spouse.id === id) {
      this.run.master.spouse = null;
    }
    return removed;
  };

  // Master Titles
  proto.unlockTitle = function (titleId) {
    const m = this.run.master;
    if (!m.unlockedTitles.includes(titleId)) {
      m.unlockedTitles.push(titleId);
      const def = this.getTitleDef(titleId);
      m.titleId = titleId;
      this.postMessage('sect', {
        type: 'system',
        text: `【宗主称号解锁】恭喜掌门达成壮举，解锁并佩戴称号【${def.name}】（${def.desc}）！`
      });
    }
  };

  proto.setMasterTitle = function (titleId) {
    const m = this.run.master;
    if (!m.unlockedTitles.includes(titleId)) return { ok: false, msg: '尚未解锁该称号' };
    m.titleId = titleId;
    this.save();
    this.emit();
    return { ok: true, msg: `已佩戴称号【${this.getTitleDef(titleId).name}】` };
  };

  proto.checkUnlockTitles = function () {
    const m = this.run.master;
    if (m.gambleWins >= 3) this.unlockTitle('gambler');
    if (m.duelWins >= 3) this.unlockTitle('duelist');
    if (m.poachCount >= 2) this.unlockTitle('poacher');
    if (this.run.customManual && this.run.customManual.grade >= 2) this.unlockTitle('founder');
    if (m.dualCount >= 2) this.unlockTitle('lover');

    const pBoard = this.getProdigyLeaderboard();
    if (pBoard.masterRank === 1) this.unlockTitle('top_prodigy');
    const sBoard = this.getPowerLeaderboard();
    if (sBoard.masterRank === 1) this.unlockTitle('supreme');
  };

  proto.addPrestige = function (amt) {
    const m = this.run.master;
    const mult = m.titleId === 'top_prodigy' ? 1.25 : 1.0;
    m.prestige = Math.max(0, (m.prestige || 0) + Math.round(amt * mult));
  };

  // NPC Power & Dual Leaderboards
  proto.getNpcPower = function (npc) {
    const realm = this.getRealm(npc.realmIdx);
    const root = this.getRoot(npc.rootId);
    const con = this.getConst(npc.constId);
    const tl = this.getTalent(npc.talentId);
    const roleMult = npc.role === 'master' ? 1.35 : (npc.role === 'prodigy' ? 1.18 : 1.08);
    return Math.round(realm.basePower * (root.powerMult + con.powerBonus) * (1 + (tl.powerMod || 0)) * roleMult);
  };

  proto.calcRarityScore = function (rootId, constId, talentIds) {
    const r = this.getRoot(rootId);
    const c = this.getConst(constId);
    let score = this.getRarityMeta(r.rarity).score + this.getRarityMeta(c.rarity).score;
    for (const tid of (talentIds || [])) {
      score += this.getRarityMeta(this.getTalent(tid).rarity).score;
    }
    return score;
  };

  proto.getMasterEffectiveTraits = function () {
    const m = this.run.master;
    const rootId = m.customRootId || m.rootId;
    const constId = m.customConstId || m.constId;
    const shopRoot = this.getShopRoot();
    const shopConst = this.getShopConst();
    const rootName = m.customRootId ? this.getRoot(m.customRootId).name : shopRoot.name;
    const rootRarity = m.customRootId ? this.getRoot(m.customRootId).rarity : (shopRoot.id === 'chaos_root' ? '神话' : (shopRoot.id === 'thunder_mut' ? '异变' : (shopRoot.id === 'two_spirit' ? '良才' : '普通')));
    const constName = m.customConstId ? this.getConst(m.customConstId).name : shopConst.name;
    const constRarity = m.customConstId ? this.getConst(m.customConstId).rarity : (shopConst.id === 'chaos_saint' ? '神话' : (shopConst.id === 'mortal' ? '普通' : '传说'));
    const rarityScore = this.getRarityMeta(rootRarity).score + this.getRarityMeta(constRarity).score + 10;
    return { rootId, constId, rootName, rootRarity, constName, constRarity, rarityScore };
  };

  proto.buildLeaderboardEntries = function () {
    const r = this.run;
    const m = r.master;
    const mt = this.getMasterEffectiveTraits();
    const entries = [];

    // 1. Master
    entries.push({
      id: 'master',
      name: `${r.sectName}·${m.name}`,
      rawName: m.name,
      sectName: r.sectName,
      roleTitle: this.getTitleDef(m.titleId).name,
      age: m.age,
      realmIdx: m.realmIdx,
      realmName: this.getRealm(m.realmIdx).name,
      portrait: DATA.ASSETS.master,
      rootName: mt.rootName,
      rootRarity: mt.rootRarity,
      constName: mt.constName,
      constRarity: mt.constRarity,
      talentName: '掌门气运',
      talentRarity: '传说',
      power: this.getMasterPower(),
      rarityScore: mt.rarityScore,
      isQilin: mt.rarityScore >= 32,
      isMine: true,
      isMaster: true,
      npc: null
    });

    // 2. Living Disciples
    for (const d of r.disciples) {
      const root = this.getRoot(d.rootId);
      const con = this.getConst(d.constId);
      const tl = this.getTalent((d.talents && d.talents[0]) || DATA.TALENTS[0].id);
      entries.push({
        id: d.id,
        name: d.name,
        rawName: d.name,
        sectName: r.sectName,
        roleTitle: DATA.RANKS[d.rank].name,
        age: d.age,
        realmIdx: d.realmIdx,
        realmName: this.getRealm(d.realmIdx).name,
        portrait: this.portraitOf(d),
        rootName: root.name,
        rootRarity: root.rarity,
        constName: con.name,
        constRarity: con.rarity,
        talentName: tl.name,
        talentRarity: tl.rarity,
        power: this.getDisciplePower(d),
        rarityScore: this.calcRarityScore(d.rootId, d.constId, d.talents),
        isQilin: !!d.isQilin,
        isMine: true,
        isMaster: false,
        npc: null
      });
    }

    // 3. Living unrecruited World NPCs
    for (const n of (r.worldNpcs || [])) {
      if (!n.alive || n.recruited) continue;
      const root = this.getRoot(n.rootId);
      const con = this.getConst(n.constId);
      const tl = this.getTalent(n.talentId);
      const power = this.getNpcPower(n);
      const rarityScore = this.calcRarityScore(n.rootId, n.constId, [n.talentId]);
      const isQilin = root.rarity === '神话' || con.rarity === '神话' || tl.rarity === '神话' || rarityScore >= 28;
      entries.push({
        id: n.id,
        name: n.name,
        rawName: n.name,
        sectName: n.sectName,
        roleTitle: n.roleTitle,
        age: n.age,
        realmIdx: n.realmIdx,
        realmName: this.getRealm(n.realmIdx).name,
        portrait: DATA.ASSETS.portraits[n.portrait % DATA.ASSETS.portraits.length],
        rootName: root.name,
        rootRarity: root.rarity,
        constName: con.name,
        constRarity: con.rarity,
        talentName: tl.name,
        talentRarity: tl.rarity,
        power,
        rarityScore,
        isQilin,
        isMine: false,
        isMaster: false,
        npc: n
      });
    }
    return entries;
  };

  proto.getPowerLeaderboard = function () {
    const list = this.buildLeaderboardEntries().sort((a, b) => b.power - a.power);
    list.forEach((e, i) => { e.rank = i + 1; });
    const masterEntry = list.find(e => e.isMaster) || list[0];
    return { list, masterRank: masterEntry ? masterEntry.rank : 99, masterEntry };
  };

  proto.getProdigyLeaderboard = function () {
    const list = this.buildLeaderboardEntries()
      .filter(e => e.age <= 65)
      .map(e => {
        e.prodigyScore = Math.round(e.power * 0.45 + e.rarityScore * 45 + (e.isQilin ? 350 : 0));
        return e;
      })
      .sort((a, b) => b.prodigyScore - a.prodigyScore);
    list.forEach((e, i) => { e.rank = i + 1; });
    const masterEntry = list.find(e => e.isMaster) || null;
    const topMine = list.find(e => e.isMine) || null;
    return { list, masterRank: masterEntry ? masterEntry.rank : 99, topMine };
  };

  // NPC Interactions (Befriend, Poach, Spouse, Dual Cultivate, Heir)
  proto.befriendNpc = function (npcId) {
    const m = this.run.master;
    const n = this.run.worldNpcs.find(x => x.id === npcId && x.alive && !x.recruited);
    if (!n) return { ok: false, msg: '未找到该修士' };
    if (m.ap < 1) return { ok: false, msg: '本旬宗主行动点(AP)已用尽，推进一旬可恢复' };
    if (this.run.stones < 40) return { ok: false, msg: '灵石不足 40' };

    m.ap -= 1;
    this.run.stones -= 40;
    n.relation = clamp((n.relation || 0) + 22, -100, 100);
    const expGain = Math.round(this.getRealm(m.realmIdx).reqExp * 0.12);
    m.exp += expGain;
    this.addPrestige(5);
    this.checkUnlockTitles();

    this.postMessage('sect', { type: 'system', text: `【结交论道】掌门携礼拜访「${n.name}」（好感升至 ${n.relation}），互相印证大道后修为 +${expGain}！` });
    this.save();
    this.emit();
    return { ok: true, msg: `与 ${n.name} 论道畅谈，好感 +22，修为 +${expGain}` };
  };

  proto.poachNpc = function (npcId) {
    const m = this.run.master;
    const n = this.run.worldNpcs.find(x => x.id === npcId && x.alive && !x.recruited);
    if (!n) return { ok: false, msg: '未找到该修士' };
    if (!n.poachable || n.role === 'master') return { ok: false, msg: '一宗之主岂肯轻易背弃祖业，无法挖角！' };
    if (m.ap < 1) return { ok: false, msg: '本旬宗主行动点(AP)已用尽' };

    const realm = this.getRealm(n.realmIdx);
    const cost = Math.round(110 + realm.tier * 65);
    if (this.run.stones < cost) return { ok: false, msg: `重金挖角需要 ${cost} 灵石` };

    m.ap -= 1;
    this.run.stones -= cost;

    const myPower = this.getMasterPower();
    const npcPower = this.getNpcPower(n);
    const ratio = myPower / Math.max(1, npcPower);
    let chance = 0.28 + (n.relation || 0) * 0.004 + (ratio - 0.8) * 0.25 + (m.prestige || 0) * 0.002;
    if (!n.sectId) chance += 0.22; // 散修更容易招募
    if (m.titleId === 'poacher') chance += 0.15;
    chance = clamp(chance, 0.12, 0.94);

    if (Math.random() < chance) {
      n.recruited = true;
      const newDisc = this.createDisciple({
        forcedRank: realm.tier >= 3 ? 'true' : 'inner',
        forcedRealm: n.realmIdx,
        forcedRoot: n.rootId,
        forcedConst: n.constId,
        forcedTalents: [n.talentId]
      });
      newDisc.name = n.name;
      newDisc.age = n.age;
      newDisc.portrait = n.portrait;
      newDisc.loyalty = clamp(65 + Math.round((n.relation || 0) * 0.25), 55, 95);
      newDisc.lastNote = `被掌门从「${n.sectName}」重金诚意挖角入门！`;
      this.computeIsQilin(newDisc);
      this.run.disciples.push(newDisc);
      this.run.stats.recruitedTotal += 1;
      this.run.yearStats.recruited += 1;
      if (newDisc.isQilin) this.run.stats.qilinCount = (this.run.stats.qilinCount || 0) + 1;

      if (n.sectId) {
        const former = this.run.sects.find(s => s.id === n.sectId);
        if (former) former.attitude -= 30;
      }
      m.poachCount = (m.poachCount || 0) + 1;
      this.addPrestige(18);
      this.checkUnlockTitles();
      this.checkGoals();

      this.postMessage('sect', {
        sender: newDisc.name,
        role: '天骄投诚',
        avatarImg: this.portraitOf(newDisc),
        text: `掌门求贤若渴，我已辞别「${n.sectName}」，正式拜入${this.run.sectName}效犬马之劳！`
      });
      this.save();
      this.emit();
      return { ok: true, msg: `挖角成功！「${n.name}」正式加入本宗！` };
    } else {
      n.relation = clamp((n.relation || 0) - 8, -100, 100);
      this.save();
      this.emit();
      return { ok: false, msg: `挖角失败（成功率 ${Math.round(chance * 100)}%），对方婉拒了你的重金邀约` };
    }
  };

  proto.proposeSpouseNpc = function (npcId) {
    const m = this.run.master;
    if (m.spouse) return { ok: false, msg: '宗主已有道侣，切莫贪心' };
    const n = this.run.worldNpcs.find(x => x.id === npcId && x.alive && !x.recruited);
    if (!n) return { ok: false, msg: '未找到该修士' };
    if ((n.relation || 0) < 60) return { ok: false, msg: `需好感度达到 60 以上方可缔结仙侣（当前 ${n.relation || 0}）` };

    n.isSpouse = true;
    m.spouse = {
      id: n.id,
      name: n.name,
      portrait: DATA.ASSETS.portraits[n.portrait % DATA.ASSETS.portraits.length],
      realmIdx: n.realmIdx,
      rootId: n.rootId,
      constId: n.constId,
      source: 'npc'
    };
    if (n.sectId) {
      const s = this.run.sects.find(x => x.id === n.sectId);
      if (s) s.attitude += 35;
    }
    this.addPrestige(15);
    this.postMessage('sect', { type: 'system', text: `【仙侣奇缘】宗主与「${n.name}」（${n.sectName}）正式结为双修道侣，传为青州佳话！` });
    this.save();
    this.emit();
    return { ok: true, msg: `恭喜宗主与「${n.name}」结为道侣！` };
  };

  proto.marryDiscipleAsMaster = function (discipleId) {
    const m = this.run.master;
    if (m.spouse) return { ok: false, msg: '宗主已有道侣' };
    const d = this.run.disciples.find(x => x.id === discipleId);
    if (!d) return { ok: false, msg: '未找到弟子' };
    if (d.loyalty < 85) return { ok: false, msg: '需弟子忠诚度达到 85 以上方可缔结道侣' };

    d.isMasterSpouse = true;
    d.loyalty = 100;
    m.spouse = {
      id: d.id,
      name: d.name,
      portrait: this.portraitOf(d),
      realmIdx: d.realmIdx,
      rootId: d.rootId,
      constId: d.constId,
      source: 'disciple'
    };
    this.addPrestige(10);
    this.postMessage('sect', { type: 'system', text: `【情定山门】宗主与门下爱徒「${d.name}」结为道侣，此后双修共进！` });
    this.save();
    this.emit();
    return { ok: true, msg: `已与 ${d.name} 结为宗主道侣！` };
  };

  proto.dualCultivate = function () {
    const m = this.run.master;
    if (!m.spouse) return { ok: false, msg: '请先结交一位道侣' };
    if (m.ap < 1) return { ok: false, msg: '本旬行动点(AP)不足' };

    m.ap -= 1;
    m.dualCount = (m.dualCount || 0) + 1;
    let pct = 0.35;
    if (m.titleId === 'lover') pct *= 1.30;
    const gain = Math.round(this.getRealm(m.realmIdx).reqExp * pct);
    m.exp += gain;
    this.addPrestige(5);

    if (m.spouse.source === 'disciple') {
      const sd = this.run.disciples.find(x => x.id === m.spouse.id);
      if (sd) {
        sd.exp += Math.round(this.getRealm(sd.realmIdx).reqExp * 0.35);
        sd.loyalty = 100;
      }
    }
    this.checkUnlockTitles();
    this.postMessage('sect', { type: 'system', text: `【道侣双修】宗主与道侣「${m.spouse.name}」双修共悟，宗主修为暴涨 +${gain}！` });
    this.save();
    this.emit();
    return { ok: true, msg: `双修圆满！修为 +${gain}` };
  };

  proto.adoptHeir = function () {
    const m = this.run.master;
    if (!m.spouse) return { ok: false, msg: '需先缔结道侣方可诞育或收继少宗主' };
    if (m.heirBorn) return { ok: false, msg: '本世已有少宗主坐镇' };
    if (m.ap < 1) return { ok: false, msg: '本旬行动点(AP)不足' };
    if (this.run.stones < 180) return { ok: false, msg: '培养少宗主需筹备 180 灵石礼金' };

    m.ap -= 1;
    this.run.stones -= 180;
    m.heirBorn = true;

    const sp = m.spouse;
    const mt = this.getMasterEffectiveTraits();
    const heirRoot = this.getRarityMeta(this.getRoot(sp.rootId).rarity).score >= this.getRarityMeta(mt.rootRarity).score
      ? sp.rootId
      : (DATA.ROOTS.some(r => r.id === mt.rootId) ? mt.rootId : sp.rootId);
    const heirConst = this.getRarityMeta(this.getConst(sp.constId).rarity).score >= this.getRarityMeta(mt.constRarity).score
      ? sp.constId
      : (DATA.CONSTITUTIONS.some(c => c.id === mt.constId) ? mt.constId : sp.constId);

    const trueCount = this.run.disciples.filter(d => d.rank === 'true').length;
    const heirRank = trueCount < 3 ? 'true' : 'inner';
    const highTalents = DATA.TALENTS.filter(t => !t.exclusive && (t.rarity === '神话' || t.rarity === '绝世'));
    const heir = this.createDisciple({
      forcedRank: heirRank,
      forcedRealm: 4,
      forcedRoot: heirRoot,
      forcedConst: heirConst,
      forcedTalents: [pickRandom(highTalents).id, 't_lucky_star'],
      forcedPers: ['loyal_heart', 'respect_master']
    });
    heir.age = 15;
    heir.loyalty = 100;
    heir.ambition = 0;
    heir.masterId = 'master';
    heir.lastNote = '乃宗主嫡系少宗主，肩负光大宗门的重任！';
    this.computeIsQilin(heir);
    this.run.disciples.push(heir);
    this.run.stats.recruitedTotal += 1;
    this.run.yearStats.recruited += 1;
    if (heir.isQilin) this.run.stats.qilinCount = (this.run.stats.qilinCount || 0) + 1;

    this.addPrestige(25);
    this.postMessage('sect', {
      sender: '宗门喜报',
      role: '少宗主降世',
      avatarTone: 'av-amber',
      avatarImg: this.portraitOf(heir),
      text: `【宗门大喜！】宗主与道侣「${sp.name}」的嫡传少宗主「${heir.name}」开脉成功！继承【${this.getRoot(heir.rootId).name} · ${this.getConst(heir.constId).name}】，全宗欢腾！`
    });
    this.save();
    this.emit();
    return { ok: true, msg: `少宗主「${heir.name}」已入宗门！` };
  };

  // Master Activity 1: 青州赌石坊
  proto.gambleStone = function (tierId) {
    const m = this.run.master;
    const tier = DATA.GAMBLE_STONES.find(g => g.id === tierId);
    if (!tier) return { ok: false, msg: '无效原石档位' };
    if (m.ap < 1) return { ok: false, msg: '本旬行动点(AP)已用尽' };
    if (this.run.stones < tier.cost) return { ok: false, msg: `灵石不足 ${tier.cost}` };

    m.ap -= 1;
    this.run.stones -= tier.cost;

    let luck = m.titleId === 'gambler' ? 0.15 : 0;
    if (this.hasMasterConst('son_of_luck')) luck += 0.12;
    const roll = Math.random() + luck;

    let log = '';
    let won = false;
    if (tierId === 'low') {
      if (roll >= 0.85) {
        this.run.pills.juqi = (this.run.pills.juqi || 0) + 1;
        this.run.stones += 55;
        log = '切出晶莹灵髓！获得 55 灵石 + 【聚气丹】×1！';
        won = true;
      } else if (roll >= 0.45) {
        this.run.herbs += 22;
        this.run.stones += 32;
        log = '切出伴生药玉！小赚 32 灵石 + 22 灵草。';
        won = true;
      } else {
        log = '一刀下去全是普通花岗岩，血亏 30 灵石……';
      }
    } else if (tierId === 'mid') {
      if (roll >= 0.86) {
        this.run.pills.xisui = (this.run.pills.xisui || 0) + 1;
        this.run.stones += 160;
        log = '【大涨！】切出玉髓丹匣，内藏 160 灵石 + 【洗髓丹】×1！';
        won = true;
      } else if (roll >= 0.48) {
        const gain = randInt(115, 165);
        this.run.stones += gain;
        log = `切出上品灵晶一块，转手卖出 +${gain} 灵石！`;
        won = true;
      } else {
        this.run.herbs += 12;
        log = '只切出一缕残灵（+12灵草），亏了大半本钱。';
      }
    } else {
      if (roll >= 0.85) {
        const gain = randInt(480, 680);
        this.run.stones += gain;
        const base = pickRandom(DATA.ARTIFACT_BASES);
        const af1 = pickRandom(DATA.ARTIFACT_AFFIXES);
        const af2 = pickRandom(DATA.ARTIFACT_AFFIXES.filter(x => x.id !== af1.id));
        const art = {
          id: uid('art'),
          name: `太初·${af1.name}${base.name}`,
          baseId: base.id,
          rarity: '绝世',
          rarityTier: 3,
          color: 'purple',
          affixes: [af1.id, af2.id],
          equippedBy: null,
          stolenBy: null
        };
        this.run.artifacts.push(art);
        log = `【惊天仙缘！！】切开紫雾神源，竟藏着 +${gain} 灵石与绝世神兵【${art.name}】！`;
        won = true;
      } else if (roll >= 0.50) {
        const gain = randInt(290, 380);
        this.run.stones += gain;
        const expGain = Math.round(this.getRealm(m.realmIdx).reqExp * 0.25);
        m.exp += expGain;
        log = `切出太古灵源！获 +${gain} 灵石并吸收灵气使修为 +${expGain}！`;
        won = true;
      } else {
        log = '紫雾散尽竟是一块空壳废石，当场血亏 220 灵石！';
      }
    }

    if (won) {
      m.gambleWins = (m.gambleWins || 0) + 1;
      this.addPrestige(4);
      this.checkUnlockTitles();
    }
    this.run.lastGambleLog = `[${tier.name}] ${log}`;
    this.save();
    this.emit();
    return { ok: true, won, msg: log };
  };

  // Master Activity 2: 自创神通
  proto.createCustomManual = function (name, elementId, styleId) {
    const m = this.run.master;
    if (this.run.customManual) return { ok: false, msg: '本宗已有开山自创神通，可直接推演升阶' };
    if (m.ap < 1) return { ok: false, msg: '本旬行动点(AP)已用尽' };
    if (this.run.stones < 120) return { ok: false, msg: '创功需耗 120 灵石推演' };

    const el = DATA.CUSTOM_ELEMENTS.find(e => e.id === elementId) || DATA.CUSTOM_ELEMENTS[0];
    const st = DATA.CUSTOM_STYLES.find(s => s.id === styleId) || DATA.CUSTOM_STYLES[0];
    const cleanName = (name || '').trim().slice(0, 12) || `青云${el.name.slice(0, 2)}诀`;
    const wrappedName = cleanName.startsWith('《') ? cleanName : `《${cleanName}》`;

    m.ap -= 1;
    this.run.stones -= 120;

    const man = {
      id: 'custom_sect_art',
      name: wrappedName,
      elementId: el.id,
      styleId: st.id,
      grade: 1,
      reqCangjing: 0,
      cost: 0,
      cultBonus: Number((el.cultBonus + st.cultMod).toFixed(2)),
      powerBonus: Number((el.powerBonus + st.powerMod).toFixed(2)),
      ambitionDelta: 0,
      tag: el.tag,
      desc: `玄阶自创神通（${el.name}·${st.name}），可由掌门与全宗弟子修习并跨世传承！`
    };
    this.run.customManual = man;
    if (!this.run.manuals.includes('custom_sect_art')) this.run.manuals.unshift('custom_sect_art');
    m.manualId = 'custom_sect_art';
    this.meta.legacyManual = this.clone(man);
    this.addPrestige(20);

    this.postMessage('sect', {
      type: 'system',
      text: `【开宗创法！】宗主闭关悟道，结合${el.name}与${st.name}创出本宗镇派神通${man.name}，已录入藏经阁！`
    });
    this.save();
    this.emit();
    return { ok: true, msg: `自创神通${man.name}成功！` };
  };

  proto.upgradeCustomManual = function () {
    const man = this.run.customManual;
    if (!man) return { ok: false, msg: '尚未自创神通' };
    if (man.grade >= 4) return { ok: false, msg: '已推演至仙阶巅峰，无可再升' };
    if (this.run.master.ap < 1) return { ok: false, msg: '本旬行动点(AP)不足' };
    const cost = 150 * man.grade;
    if (this.run.stones < cost) return { ok: false, msg: `推演升阶需要 ${cost} 灵石` };

    this.run.master.ap -= 1;
    this.run.stones -= cost;
    man.grade += 1;
    man.cultBonus = Number((man.cultBonus + 0.10).toFixed(2));
    man.powerBonus = Number((man.powerBonus + 0.12).toFixed(2));
    const gradeNames = ['', '玄阶', '地阶', '天阶', '仙阶'];
    man.desc = `${gradeNames[man.grade]}自创神通，全宗可修习且跨世传承（修炼+${Math.round(man.cultBonus * 100)}%，战力+${Math.round(man.powerBonus * 100)}%）。`;
    this.meta.legacyManual = this.clone(man);
    this.addPrestige(15);
    this.checkUnlockTitles();

    this.postMessage('sect', { type: 'system', text: `【神通升阶】本宗自创绝学${man.name}推演成功，晋升为【${gradeNames[man.grade]}】神通！` });
    this.save();
    this.emit();
    return { ok: true, msg: `${man.name} 晋升为【${gradeNames[man.grade]}】！` };
  };

  // Master Activity 3: 古战场亲探 (3-Depth Push Your Luck)
  proto.startMasterExplore = function () {
    const m = this.run.master;
    if (this.run.activeExplore) return { ok: false, msg: '已在探索中' };
    if (m.ap < 1) return { ok: false, msg: '本旬行动点(AP)已用尽' };
    m.ap -= 1;

    const node = DATA.EXPLORE_NODES[0];
    this.run.activeExplore = {
      depth: 1,
      nodeName: node.name,
      stones: randInt(node.stoneMin, node.stoneMax),
      herbs: randInt(node.herbMin, node.herbMax),
      exp: Math.round(this.getRealm(m.realmIdx).reqExp * node.expPct),
      logs: [`宗主御剑降临「${node.name}」，随手搜刮到一批遗落资源。`]
    };
    this.run.speed = 0;
    this.save();
    this.emit();
    return { ok: true };
  };

  proto.exploreAdvance = function () {
    const ex = this.run.activeExplore;
    if (!ex || ex.depth >= 3) return { ok: false };

    const nextDepth = ex.depth + 1;
    const node = DATA.EXPLORE_NODES[nextDepth - 1];
    ex.depth = nextDepth;
    ex.nodeName = node.name;

    if (Math.random() * 100 < node.riskPct) {
      // Guardian Ambush -> launches Strategy Duel!
      const bossPwr = Math.round(this.getMasterPower() * (0.95 + nextDepth * 0.14));
      ex.logs.push(`【警报！】踏入「${node.name}」惊动了太古镇墓残魂（战力 ${bossPwr}），退路被封！`);
      this.startDuel({
        kind: 'explore_boss',
        enemyName: `古战场守护灵·第${nextDepth}重残魂`,
        enemyPortrait: DATA.ASSETS.sects.tianjian,
        enemyPower: bossPwr
      });
      return { ok: true, ambushed: true };
    }

    const addS = randInt(node.stoneMin, node.stoneMax);
    const addH = randInt(node.herbMin, node.herbMax);
    const addE = Math.round(this.getRealm(this.run.master.realmIdx).reqExp * node.expPct);
    ex.stones += addS;
    ex.herbs += addH;
    ex.exp += addE;
    ex.logs.push(`深入「${node.name}」避开禁制，收获 +${addS} 灵石、+${addH} 灵草、+${addE} 修为！`);
    this.save();
    this.emit();
    return { ok: true, ambushed: false };
  };

  proto.exploreRetreat = function () {
    const ex = this.run.activeExplore;
    if (!ex) return;
    this.run.stones += ex.stones;
    this.run.herbs += ex.herbs;
    this.run.master.exp += ex.exp;
    this.addPrestige(6 * ex.depth);
    this.postMessage('sect', {
      type: 'system',
      text: `【古战场归来】宗主亲探古战场第 ${ex.depth} 层见好就收，带回灵石 +${ex.stones}、灵草 +${ex.herbs}、个人修为 +${ex.exp}！`
    });
    this.run.activeExplore = null;
    this.save();
    this.emit();
  };

  // Turn-Based Strategy Duel (约战斗法 / 守护灵迎战)
  const INTENT_POOL = [
    { id: 'heavy',   label: '蓄力重斩（下回合高伤，用【灵盾反制】可完美格挡反杀！）' },
    { id: 'defend',  label: '凝气守御（下回合减伤，用【神通绝学】可直接破盾！）' },
    { id: 'charge',  label: '掐诀聚灵（准备放大招，快用【御剑强攻】打断！）' },
    { id: 'exposed', label: '灵力涣散（破绽大开，绝佳输出时机！）' }
  ];

  proto.startDuel = function (opts) {
    const m = this.run.master;
    const curYear = this.currentYear();
    if (opts && opts.kind !== 'explore_boss') {
      if ((m.ap || 0) < 1) {
        return { ok: false, msg: '本旬宗主行动点(AP)不足，无法发起斗法切磋' };
      }
      if (opts.npcId) {
        const npcCheck = this.run.worldNpcs.find(x => x.id === opts.npcId);
        if (npcCheck && npcCheck.lastDuelYear === curYear) {
          return { ok: false, msg: `本年度已与「${npcCheck.name}」斗法切磋过，明年再来讨教吧` };
        }
        if (npcCheck) npcCheck.lastDuelYear = curYear;
      }
      m.ap -= 1;
    }
    const myPwr = this.getMasterPower();
    let enemyName = opts.enemyName || '青州修士';
    let enemyPortrait = opts.enemyPortrait || DATA.ASSETS.portraits[0];
    let enemyPower = opts.enemyPower || 100;

    if (opts.npcId) {
      const n = this.run.worldNpcs.find(x => x.id === opts.npcId);
      if (n) {
        enemyName = `${n.roleTitle}·${n.name}`;
        enemyPortrait = DATA.ASSETS.portraits[n.portrait % DATA.ASSETS.portraits.length];
        enemyPower = this.getNpcPower(n);
      }
    }

    const myMaxHp = Math.max(120, Math.round(myPwr * 3.2));
    const enemyMaxHp = Math.max(120, Math.round(enemyPower * 3.0));

    this.run.activeDuel = {
      kind: opts.kind || 'npc',
      npcId: opts.npcId || null,
      enemyName,
      enemyPortrait,
      enemyPower,
      myMaxHp,
      myHp: myMaxHp,
      myQi: 40,
      enemyMaxHp,
      enemyHp: enemyMaxHp,
      round: 1,
      intent: pickRandom(INTENT_POOL),
      logs: [`战鼓鸣！宗主（战力 ${myPwr}）与「${enemyName}」（战力 ${enemyPower}）展开策略斗法！`],
      finished: false,
      won: false
    };
    this.run.speed = 0;
    this.save();
    this.emit();
    return { ok: true };
  };

  proto.duelMove = function (move) {
    const d = this.run.activeDuel;
    if (!d || d.finished) return;

    const m = this.run.master;
    const myPwr = this.getMasterPower();
    const titleMult = m.titleId === 'duelist' ? 1.15 : 1.0;
    const intentId = d.intent.id;

    let myDmg = 0;
    let enemyDmg = Math.round(d.enemyPower * (0.42 + Math.random() * 0.18));
    let msg = '';

    if (move === 'ultimate') {
      if (d.myQi < 50) return;
      d.myQi -= 50;
      const mult = intentId === 'defend' ? 1.65 : (intentId === 'exposed' ? 1.8 : 1.35);
      myDmg = Math.round(myPwr * 0.95 * titleMult * mult);
      msg = intentId === 'defend'
        ? `神通破盾！绝学直贯敌阵造成 ${myDmg} 点巨额伤害！`
        : `宗主祭出杀招神通，造成 ${myDmg} 点灵力轰击！`;
      if (intentId === 'charge') enemyDmg = Math.round(enemyDmg * 0.4);
    } else if (move === 'guard') {
      d.myQi = Math.min(100, d.myQi + 22);
      if (intentId === 'heavy') {
        enemyDmg = Math.round(enemyDmg * 0.15);
        myDmg = Math.round(myPwr * 0.72 * titleMult);
        msg = `【完美格挡！】灵盾卸去重斩并顺势反震，反伤敌手 ${myDmg} 点！`;
      } else {
        enemyDmg = Math.round(enemyDmg * 0.45);
        myDmg = Math.round(myPwr * 0.25 * titleMult);
        msg = `结印护体减免了大半伤害，顺手反击 ${myDmg} 点。`;
      }
    } else if (move === 'meditate') {
      const heal = Math.round(d.myMaxHp * 0.20);
      d.myHp = Math.min(d.myMaxHp, d.myHp + heal);
      d.myQi = Math.min(100, d.myQi + 40);
      msg = `宗主急速吐纳，气血回复 +${heal}、灵气 +40！`;
    } else {
      // strike
      d.myQi = Math.min(100, d.myQi + 18);
      if (intentId === 'charge') {
        myDmg = Math.round(myPwr * 0.75 * titleMult);
        enemyDmg = Math.round(enemyDmg * 0.35);
        msg = `【打断蓄力！】御剑抢攻打断敌方吟唱，造成 ${myDmg} 点伤害！`;
      } else if (intentId === 'exposed') {
        myDmg = Math.round(myPwr * 0.85 * titleMult);
        msg = `【抓准破绽！】剑光暴刺造成 ${myDmg} 点暴击伤害！`;
      } else if (intentId === 'defend') {
        myDmg = Math.round(myPwr * 0.35 * titleMult);
        msg = `敌方守御严密，剑招仅造成 ${myDmg} 点伤害。`;
      } else {
        myDmg = Math.round(myPwr * 0.58 * titleMult);
        if (intentId === 'heavy') enemyDmg = Math.round(enemyDmg * 1.45);
        msg = `宗主御剑强攻，造成 ${myDmg} 点伤害！`;
      }
    }

    d.enemyHp = Math.max(0, d.enemyHp - myDmg);
    d.logs.push(`第${d.round}合：${msg}`);

    if (d.enemyHp > 0) {
      if (intentId === 'exposed') enemyDmg = Math.round(enemyDmg * 0.5);
      d.myHp = Math.max(0, d.myHp - enemyDmg);
      d.logs.push(`「${d.enemyName}」反手攻来，宗主气血 -${enemyDmg}。`);
    }

    if (d.enemyHp <= 0) {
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
        d.logs.push(`【斩杀守护灵！】古战场宝藏翻倍收获：+${ex.stones} 灵石、+${ex.herbs} 灵草、+${ex.exp} 修为！`);
        this.postMessage('sect', { type: 'system', text: `【古战场凯旋】宗主单剑斩杀守护残魂，满载 +${ex.stones} 灵石归宗！` });
        this.run.activeExplore = null;
      } else {
        const lootStones = randInt(70, 140);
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
        d.logs.push(`【斗法获胜！】名动青州！威望 +25、灵石 +${lootStones}、修为 +${expGain}。`);
      }
      this.checkUnlockTitles();
    } else if (d.myHp <= 0) {
      d.finished = true;
      d.won = false;
      m.exp = Math.round(m.exp * 0.75);
      if (d.kind === 'explore_boss' && this.run.activeExplore) {
        d.logs.push(`【惜败撤退！】宗主负伤遁出古战场，未能带出深渊宝藏。`);
        this.run.activeExplore = null;
      } else {
        d.logs.push(`【切磋落败！】宗主拱手认输，折损些许修为感悟。`);
      }
    } else {
      d.round += 1;
      d.intent = pickRandom(INTENT_POOL);
    }

    this.save();
    this.emit();
  };

  proto.closeDuel = function () {
    if (this.run.activeDuel && this.run.activeDuel.finished) {
      this.run.activeDuel = null;
      this.save();
      this.emit();
    }
  };

  // Override stepTick to pause during Duel/Explore, refill AP, and grow World NPCs
  proto.stepTick = function () {
    if (!this.run || this.run.ended) return;
    if (this.run.activeWar || this.run.activeTournament || this.run.activeTribulation || this.run.activeSummit || this.run.activeDuel || this.run.activeExplore) {
      return;
    }

    origStepTick.call(this);
    if (this.run.ended) return;

    this.initV4RunFields(this.run);
    const m = this.run.master;
    m.ap = Math.min(m.maxAp || 3, (m.ap || 0) + 2);

    if (typeof this.growRivalSectsAndProdigies !== 'function') {
      const xun = this.run.tick % 12;
      for (const n of (this.run.worldNpcs || [])) {
        if (!n.alive || n.recruited) continue;
        if (xun === 0) n.age += 1;
        const r = this.getRealm(n.realmIdx);
        const root = this.getRoot(n.rootId);
        n.exp += Math.round((8 + r.tier * 4) * root.cultMult);
        if (n.exp >= r.reqExp && n.realmIdx < DATA.REALMS.length - 4) {
          n.exp -= r.reqExp;
          n.realmIdx += 1;
        }
      }
    }

    if (m.titleId === 'supreme') {
      for (const d of this.run.disciples) {
        d.loyalty = clamp(d.loyalty + 1, 0, 100);
      }
    }

    this.checkUnlockTitles();
    this.save();
    this.emit();
  };
})(typeof window !== 'undefined' ? window : globalThis);
