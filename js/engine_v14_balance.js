(function (global) {
  'use strict';

  const SectOA = global.SectOA = global.SectOA || {};
  const DATA = SectOA.DATA;
  const Engine = SectOA.Engine;
  if (!Engine || !DATA) return;

  const proto = Engine.prototype;
  const VOLUNTARY_MIN_TICKS = 36;
  const DOCTRINE_SWITCH_COOLDOWN = 12;
  const DOCTRINE_SWITCH_BASE_COST = 120;
  const DOCTRINE_SWITCH_STEP_COST = 60;
  const SECT_COMMAND_COOLDOWN = 12;
  const MASTER_CULTIVATE_COOLDOWN = 3;

  const origEnsureRunDefaults = proto.ensureRunDefaults;
  const origStartNewRun = proto.startNewRun;
  const origEndRun = proto.endRun;
  const origReincarnateNow = proto.reincarnateNow;
  const origMasterCultivate = proto.masterCultivate;
  const origPreachToSect = proto.preachToSect;
  const origHostFeast = proto.hostFeast;
  const origStepTick = proto.stepTick;
  const origEstimateGrossIncomePerTick = proto.estimateGrossIncomePerTick;
  const origGetAscensionStatus = proto.getAscensionStatus;
  const origOpenAscensionCeremony = proto.openAscensionCeremony;
  const origTribulationAction = proto.tribulationAction;

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function numberOr(value, fallback) {
    return typeof value === 'number' && isFinite(value) ? value : fallback;
  }

  function initReincarnationLedger(engine) {
    const meta = engine.meta || (engine.meta = {});
    const ledger = meta.reincarnationLedger || (meta.reincarnationLedger = {
      highestRealmIdx: 0,
      highestPower: 0,
      highestYears: 0,
      maxVassals: 0,
      maxCoups: 0,
      betrayedOverlord: false,
      migrated: false
    });

    ledger.highestRealmIdx = numberOr(ledger.highestRealmIdx, 0);
    ledger.highestPower = numberOr(ledger.highestPower, 0);
    ledger.highestYears = numberOr(ledger.highestYears, 0);
    ledger.maxVassals = numberOr(ledger.maxVassals, 0);
    ledger.maxCoups = numberOr(ledger.maxCoups, 0);
    ledger.betrayedOverlord = !!ledger.betrayedOverlord;

    if (!ledger.migrated) {
      for (const h of (meta.history || [])) {
        const realm = DATA.REALMS.find(x => x.name === h.peakRealm);
        if (realm) ledger.highestRealmIdx = Math.max(ledger.highestRealmIdx, DATA.REALMS.indexOf(realm));
        ledger.highestPower = Math.max(ledger.highestPower, numberOr(h.peakPower, 0));
        ledger.highestYears = Math.max(ledger.highestYears, Math.max(0, numberOr(h.years, 1) - 1));
        ledger.maxVassals = Math.max(ledger.maxVassals, numberOr(h.vassals, 0));
      }
      ledger.migrated = true;
    }
    return ledger;
  }

  function initDoctrineFields(run) {
    if (!run.doctrine) {
      run.doctrine = { path: 'neutral', points: { righteous: 0, demonic: 0, merchant: 0 } };
    }
    const doctrine = run.doctrine;
    if (!doctrine.points) doctrine.points = { righteous: 0, demonic: 0, merchant: 0 };
    if (!doctrine.attitudeGranted || typeof doctrine.attitudeGranted !== 'object') {
      doctrine.attitudeGranted = {};
      if (doctrine.path && doctrine.path !== 'neutral') doctrine.attitudeGranted[doctrine.path] = true;
    }
    doctrine.switchCount = numberOr(doctrine.switchCount, 0);
    doctrine.paidSwitchCount = numberOr(doctrine.paidSwitchCount, 0);
    doctrine.switchReadyTick = numberOr(doctrine.switchReadyTick, 0);

    for (const sect of (run.sects || [])) {
      sect.attitude = clamp(numberOr(sect.attitude, 0), -100, 100);
    }
  }

  proto.initV14RunFields = function (run, isNewRun) {
    if (!run) return;
    initReincarnationLedger(this);
    initDoctrineFields(run);

    if (!run.stats) run.stats = {};
    run.stats.peakRealmIdx = numberOr(run.stats.peakRealmIdx, numberOr(run.master && run.master.realmIdx, 0));
    run.stats.peakPower = numberOr(run.stats.peakPower, 0);

    if (!run.commandCooldowns || typeof run.commandCooldowns !== 'object') {
      run.commandCooldowns = { sect: 0, seclusion: 0 };
    }
    run.commandCooldowns.sect = numberOr(run.commandCooldowns.sect, 0);
    run.commandCooldowns.seclusion = numberOr(run.commandCooldowns.seclusion, 0);
    run.deficitTicks = numberOr(run.deficitTicks, 0);
    run.arrearsStage = numberOr(run.arrearsStage, 0);

    if (isNewRun || !run.reincarnationBaseline) {
      run.reincarnationBaseline = {
        peakRealmIdx: run.stats.peakRealmIdx,
        peakPower: run.stats.peakPower
      };
    }
  };

  proto.ensureRunDefaults = function (run) {
    origEnsureRunDefaults.call(this, run);
    this.initV14RunFields(run, false);
  };

  proto.startNewRun = function (isInitial) {
    origStartNewRun.call(this, isInitial);
    this.initV14RunFields(this.run, true);
    this.run.speed = 0;
    this.postMessage('sect', {
      type: 'system',
      text: '【时间已暂停】请先阅读山门事务，再点击「1x」或「下一旬」开始推进时间。'
    });
    this.save();
    this.emit();
  };

  proto.getReincarnationSettlement = function (endType) {
    const run = this.run;
    if (!run) return { points: 0, canVoluntary: false, reason: '当前没有进行中的轮回' };

    const ledger = initReincarnationLedger(this);
    const baseline = run.reincarnationBaseline || { peakRealmIdx: 0, peakPower: 0 };
    const stats = run.stats || {};
    const years = Math.floor(numberOr(run.tick, 0) / 12);
    const peakRealmIdx = numberOr(stats.peakRealmIdx, 0);
    const peakPower = Math.max(0, numberOr(stats.peakPower, 0));

    const realmFloor = Math.max(numberOr(baseline.peakRealmIdx, 0), ledger.highestRealmIdx);
    const powerFloor = Math.max(numberOr(baseline.peakPower, 0), ledger.highestPower);
    const realmGain = Math.max(0, peakRealmIdx - realmFloor);
    const powerGain = Math.max(0, Math.sqrt(peakPower) - Math.sqrt(powerFloor));
    const yearsGain = Math.max(0, years - ledger.highestYears);
    const vassalsGain = Math.max(0, numberOr(stats.vassalsGained, 0) - ledger.maxVassals);
    const coupsGain = Math.max(0, numberOr(stats.coupsSurvived, 0) - ledger.maxCoups);
    const betrayalGain = stats.betrayedOverlord && !ledger.betrayedOverlord ? 1 : 0;

    const breakdown = {
      realm: realmGain * 12,
      power: Math.floor(powerGain * 1.4),
      life: yearsGain * 4,
      vassals: vassalsGain * 25,
      drama: coupsGain * 15 + betrayalGain * 45
    };
    const points = breakdown.realm + breakdown.power + breakdown.life + breakdown.vassals + breakdown.drama;
    const ticksLeft = Math.max(0, VOLUNTARY_MIN_TICKS - numberOr(run.tick, 0));
    let reason = '';

    if (run.ended) reason = '此世已经结算';
    else if (ticksLeft > 0) reason = `主动兵解需至少经营 3 年，还差 ${ticksLeft} 旬`;
    else if (points <= 0) reason = '尚无超过历史结算上限的新成就';

    return {
      points,
      breakdown,
      canVoluntary: !run.ended && ticksLeft === 0 && points > 0,
      ticksLeft,
      reason
    };
  };

  proto.previewDaoPoints = function () {
    return this.getReincarnationSettlement().points;
  };

  proto.commitReincarnationLedger = function () {
    const run = this.run;
    if (!run) return;
    const ledger = initReincarnationLedger(this);
    const stats = run.stats || {};
    ledger.highestRealmIdx = Math.max(ledger.highestRealmIdx, numberOr(stats.peakRealmIdx, 0));
    ledger.highestPower = Math.max(ledger.highestPower, numberOr(stats.peakPower, 0));
    ledger.highestYears = Math.max(ledger.highestYears, Math.floor(numberOr(run.tick, 0) / 12));
    ledger.maxVassals = Math.max(ledger.maxVassals, numberOr(stats.vassalsGained, 0));
    ledger.maxCoups = Math.max(ledger.maxCoups, numberOr(stats.coupsSurvived, 0));
    ledger.betrayedOverlord = ledger.betrayedOverlord || !!stats.betrayedOverlord;
  };

  proto.endRun = function (reason, endType) {
    const wasEnded = !!(this.run && this.run.ended);
    const result = origEndRun.call(this, reason, endType);
    if (!wasEnded && this.run && this.run.ended) {
      this.commitReincarnationLedger();
      this.save();
    }
    return result;
  };

  proto.reincarnateNow = function (reason) {
    if (!this.run) return { ok: false, msg: '当前没有进行中的轮回' };
    if (!this.run.ended) {
      const settlement = this.getReincarnationSettlement('voluntary');
      if (!settlement.canVoluntary) return { ok: false, msg: settlement.reason };
      origReincarnateNow.call(this, reason);
      return { ok: true, msg: `此世结算完成，获得 ${settlement.points} 轮回点` };
    }
    origReincarnateNow.call(this, reason);
    return { ok: true, msg: '已开启下一世' };
  };

  proto.getCommandStatus = function (command) {
    const run = this.run;
    if (!run) return { ok: false, cost: 0, ticksLeft: 0, msg: '当前没有进行中的轮回' };

    const config = {
      preach: { cost: 30, cooldownKey: 'sect', cooldown: SECT_COMMAND_COOLDOWN, name: '开坛讲道' },
      feast: { cost: 50, cooldownKey: 'sect', cooldown: SECT_COMMAND_COOLDOWN, name: '赐下灵宴' },
      seclusion: { cost: 20, cooldownKey: 'seclusion', cooldown: MASTER_CULTIVATE_COOLDOWN, name: '掌门闭关' }
    }[command];
    if (!config) return { ok: false, cost: 0, ticksLeft: 0, msg: '无效指令' };

    if (!run.commandCooldowns) run.commandCooldowns = { sect: 0, seclusion: 0 };
    const readyTick = numberOr(run.commandCooldowns[config.cooldownKey], 0);
    const ticksLeft = Math.max(0, readyTick - numberOr(run.tick, 0));
    let msg = `${config.name}需 ${config.cost} 灵石`;
    if (ticksLeft > 0) msg = `${config.name}冷却中，还需 ${ticksLeft} 旬`;
    else if (numberOr(run.stones, 0) < config.cost) msg = `灵石不足，需要 ${config.cost}`;

    return {
      ok: ticksLeft === 0 && numberOr(run.stones, 0) >= config.cost,
      cost: config.cost,
      cooldown: config.cooldown,
      ticksLeft,
      msg
    };
  };

  function runCommand(engine, command, action) {
    const status = engine.getCommandStatus(command);
    if (!status.ok) return false;
    const result = action.call(engine);
    if (!result) return false;
    const cooldownKey = command === 'seclusion' ? 'seclusion' : 'sect';
    engine.run.commandCooldowns[cooldownKey] = numberOr(engine.run.tick, 0) + status.cooldown;
    engine.save();
    engine.emit();
    return true;
  }

  proto.masterCultivate = function () {
    return runCommand(this, 'seclusion', origMasterCultivate);
  };

  proto.preachToSect = function () {
    return runCommand(this, 'preach', origPreachToSect);
  };

  proto.hostFeast = function () {
    return runCommand(this, 'feast', origHostFeast);
  };

  proto.estimateGrossIncomePerTick = function () {
    const gross = origEstimateGrossIncomePerTick.call(this);
    const run = this.run;
    const stage = run ? numberOr(run.arrearsStage, 0) : 0;
    if (stage >= 3) return Math.round(gross * 0.5);
    if (stage >= 2) return Math.round(gross * 0.75);
    return gross;
  };

  function getArrearsStage(deficitTicks) {
    if (deficitTicks >= 24) return 3;
    if (deficitTicks >= 12) return 2;
    if (deficitTicks >= 6) return 1;
    return 0;
  }

  proto.stepTick = function () {
    const run = this.run;
    if (!run || run.ended) return origStepTick.call(this);
    const tickBefore = numberOr(run.tick, 0);
    const stonesBefore = numberOr(run.stones, 0);

    origStepTick.call(this);
    if (!this.run || this.run.ended || this.run.tick === tickBefore) return;

    const r = this.run;
    const operatingShortfall = stonesBefore + numberOr(r.lastStoneDelta, 0) < 0;
    if (!operatingShortfall) {
      const hadDeficit = numberOr(r.deficitTicks, 0) > 0 || numberOr(r.arrearsStage, 0) > 0;
      if (hadDeficit) {
        this.postMessage('sect', { type: 'system', text: '【财政恢复】宗门收支重新转正，欠薪危机解除。' });
      }
      r.deficitTicks = 0;
      r.arrearsStage = 0;
      if (hadDeficit) {
        this.save();
        this.emit();
      }
      return;
    }

    r.deficitTicks = numberOr(r.deficitTicks, 0) + 1;
    const previousStage = numberOr(r.arrearsStage, 0);
    const stage = getArrearsStage(r.deficitTicks);
    r.arrearsStage = stage;

    if (stage >= 1) {
      for (const disciple of (r.disciples || [])) {
        if (disciple.rank === 'inner' || disciple.rank === 'true' || disciple.rank === 'elder') {
          disciple.loyalty = clamp(numberOr(disciple.loyalty, 0) - 1, 0, 100);
        } else if (stage >= 2) {
          disciple.loyalty = clamp(numberOr(disciple.loyalty, 0) - 1, 0, 100);
        }
      }
    }

    if (stage > previousStage) {
      const messages = {
        1: '【欠薪】核心弟子已连续 6 旬未领足俸禄，忠诚持续下降。',
        2: '【停工潮】欠薪满 1 年，宗门产出下降 25%，全体弟子忠诚下降。',
        3: '【离心离德】欠薪满 2 年，宗门产出减半，核心弟子开始离宗。'
      };
      this.postMessage('sect', { type: 'system', text: messages[stage] });
    }

    if (stage >= 3 && r.deficitTicks % 6 === 0) {
      const rankOrder = { elder: 4, true: 3, inner: 2, outer: 1, servant: 0 };
      const leaver = (r.disciples || [])
        .filter(d => d.rank !== 'servant')
        .sort((a, b) => (rankOrder[b.rank] || 0) - (rankOrder[a.rank] || 0))[0];
      if (leaver) {
        this.removeDisciple(leaver.id);
        this.postMessage('sect', { type: 'system', text: `【弟子离宗】「${leaver.name}」因宗门长期欠薪，收拾行囊下山而去。` });
      }
    }

    this.save();
    this.emit();
  };

  proto.getTribulationPassiveBonus = function () {
    const run = this.run;
    if (!run || !run.master) return 0;
    const master = run.master;
    let bonus = 0;
    if (master.artifactId && typeof this.getArtifactBonus === 'function') {
      bonus += numberOr(this.getArtifactBonus(master.artifactId).tribBonus, 0);
    }
    if (run.beast && run.beast.hatched && run.beast.id === 'thunder_roc') {
      bonus += 0.05 * numberOr(run.beast.stage, 1);
    }
    if (master.cultPath === 'body') bonus += 0.08;
    return bonus;
  };

  proto.getTribulationRate = function () {
    const trib = this.run && this.run.activeTribulation;
    if (!trib) return 0;
    const passiveBonus = trib._v14PassivesApplied ? 0 : this.getTribulationPassiveBonus();
    return clamp(numberOr(trib.baseChance, 0) + numberOr(trib.bonus, 0) + passiveBonus, 0.05, 0.97);
  };

  proto.tribulationAction = function (cmd) {
    const trib = this.run && this.run.activeTribulation;
    if (trib) {
      trib._v3BonusApplied = true;
      trib._v5BodyBonus = true;
      if (cmd === 'endure' && !trib._v14PassivesApplied) {
        trib.bonus += this.getTribulationPassiveBonus();
        trib._v14PassivesApplied = true;
      }
    }
    return origTribulationAction.call(this, cmd);
  };

  proto.getAscensionStatus = function () {
    const status = origGetAscensionStatus.call(this);
    const run = this.run;
    const currentYear = this.currentYear();
    const yearOk = currentYear >= 10;
    const deedOk = status.finishedStories >= 1 || numberOr(run && run.stats && run.stats.vassalsGained, 0) >= 1;
    return Object.assign(status, {
      currentYear,
      yearOk,
      deedOk,
      canAscend: !!(run && !run.ended && status.realmOk && yearOk && status.fameOk && deedOk)
    });
  };

  proto.openAscensionCeremony = function () {
    const status = this.getAscensionStatus();
    if (!status.canAscend) {
      return { ok: false, msg: '飞升需同时满足：踏入大乘、开宗满 10 年、宗门威望达标，并完成一卷大剧情或收服一处附属。' };
    }
    return origOpenAscensionCeremony.call(this);
  };

  proto.getDoctrineSwitchStatus = function (path) {
    const run = this.run;
    const doctrine = run && run.doctrine;
    if (!doctrine || !DATA.DOCTRINES.some(d => d.id === path)) {
      return { ok: false, current: false, cost: 0, ticksLeft: 0, msg: '无效道统' };
    }
    if (doctrine.path === path) {
      return { ok: false, current: true, cost: 0, ticksLeft: 0, msg: '当前已立此道' };
    }

    const firstSelection = doctrine.path === 'neutral' && doctrine.switchCount === 0;
    const cost = firstSelection ? 0 : DOCTRINE_SWITCH_BASE_COST + DOCTRINE_SWITCH_STEP_COST * doctrine.paidSwitchCount;
    const ticksLeft = Math.max(0, doctrine.switchReadyTick - numberOr(run.tick, 0));
    let msg = firstSelection ? '首次立道免费' : `改换道统需 ${cost} 灵石`;

    if (ticksLeft > 0) msg = `道统改换冷却中，还需 ${ticksLeft} 旬`;
    else if (numberOr(run.stones, 0) < cost) msg = `灵石不足，需要 ${cost}`;

    return {
      ok: ticksLeft === 0 && numberOr(run.stones, 0) >= cost,
      current: false,
      firstSelection,
      cost,
      ticksLeft,
      msg
    };
  };

  proto.setDoctrine = function (path) {
    const run = this.run;
    if (!run) return { ok: false, msg: '当前没有进行中的轮回' };
    initDoctrineFields(run);

    const status = this.getDoctrineSwitchStatus(path);
    if (!status.ok) return { ok: false, msg: status.msg };
    if (status.cost > 0) run.stones -= status.cost;

    const doctrine = run.doctrine;
    const previousPath = doctrine.path;
    const notes = [];

    if (previousPath === 'demonic' && path !== 'demonic') {
      let released = 0;
      for (const disciple of (run.disciples || [])) {
        if (!disciple.soulMarked) continue;
        disciple.soulMarked = false;
        disciple.loyalty = clamp(numberOr(disciple.loyalty, 0) - 20, 0, 100);
        disciple.lastNote = '掌门改换道统，识海魂印崩解，反噬令其心神动摇。';
        released += 1;
      }
      if (released) notes.push(`${released} 名弟子的魂印崩解，忠诚 -20`);
    }

    if (path !== 'neutral' && !doctrine.attitudeGranted[path]) {
      for (const sect of (run.sects || [])) {
        if (path === 'righteous') {
          if (sect.id === 'tianjian' || sect.id === 'baicao') sect.attitude += 12;
          if (sect.id === 'xuesha') sect.attitude -= 15;
        } else if (path === 'demonic') {
          if (sect.id === 'tianjian' || sect.id === 'xuanbing') sect.attitude -= 20;
          if (sect.id === 'xuesha') sect.attitude += 15;
        }
      }
      doctrine.attitudeGranted[path] = true;
      notes.push('首次立道的外交态度变化已结算');
    }

    for (const sect of (run.sects || [])) {
      sect.attitude = clamp(numberOr(sect.attitude, 0), -100, 100);
    }

    doctrine.path = path;
    doctrine.switchCount += 1;
    if (!status.firstSelection) doctrine.paidSwitchCount += 1;
    doctrine.switchReadyTick = numberOr(run.tick, 0) + DOCTRINE_SWITCH_COOLDOWN;

    const def = this.getDoctrineDef(path);
    const costText = status.cost > 0 ? `，消耗 ${status.cost} 灵石` : '';
    const noteText = notes.length ? `。${notes.join('；')}` : '';
    this.postMessage('sect', {
      type: 'system',
      text: `【宗门立道】掌门将宗门路线改为「${def.name}」${costText}${noteText}。改换道统后需冷却 ${DOCTRINE_SWITCH_COOLDOWN} 旬。`
    });
    this.save();
    this.emit();
    return { ok: true, msg: `宗门路线已切换为「${def.name}」${noteText}` };
  };
})(typeof window !== 'undefined' ? window : globalThis);
