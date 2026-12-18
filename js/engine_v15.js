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
    return (prefix || 'v15') + '_' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
  }

  const origInitV13 = proto.initV13RunFields;
  const origStartNewRun = proto.startNewRun;
  const origGetArtifactBonus = proto.getArtifactBonus;
  const origGetSectTotalPower = proto.getSectTotalPower;
  const origEstimateGross = proto.estimateGrossIncomePerTick;
  const origEstimateHerbs = proto.estimateHerbsPerTick;
  const origRecalcArray = proto.recalcArrayMax;
  const origBuildWarRosters = proto.buildWarRosters;
  const origStartWar = proto.startWar;
  const origWarAction = proto.warAction;
  const origResolveApproval = proto.resolveApproval;
  const origStepTick = proto.stepTick;

  function addChronicle(run, text) {
    if (!run) return;
    if (!Array.isArray(run.worldChronicle)) run.worldChronicle = [];
    const yr = Math.floor((run.tick || 0) / 12) + 1;
    const xun = ((run.tick || 0) % 12) + 1;
    run.worldChronicle.unshift({ tick: run.tick, date: `第${yr}年·${xun}旬`, text });
    if (run.worldChronicle.length > 24) run.worldChronicle.length = 24;
  }

  // 1. State Initialization & Bound Heirloom Artifact Inheritance
  proto.initV15RunFields = function (run) {
    if (this.meta && this.meta.boundArtifact === undefined) {
      this.meta.boundArtifact = null;
    }
    if (!run) return;
    if (!run.sectArray || typeof run.sectArray !== 'object') {
      run.sectArray = { activeId: 'juling', levels: { zhuxian: 0, jiugong: 0, juling: 1, xuesha: 0 } };
    }
    if (!run.sectArray.levels) run.sectArray.levels = { zhuxian: 0, jiugong: 0, juling: 1, xuesha: 0 };
    if (!run.sectArray.activeId) run.sectArray.activeId = 'juling';
    if (!Array.isArray(run.incomingThreats)) run.incomingThreats = [];
    if (!Array.isArray(run.playerAllies)) run.playerAllies = [];
    if (run.worldEvent === undefined) run.worldEvent = null;
    if (typeof run.nextWorldEventYear !== 'number') run.nextWorldEventYear = 6;
    if (!run.forgeMaterials || typeof run.forgeMaterials !== 'object') run.forgeMaterials = { starIron: 0, spiritCore: 0 };
    if (!run.peakBuffs || typeof run.peakBuffs !== 'object') run.peakBuffs = {};
    if (!run.vassalDecreeYears || typeof run.vassalDecreeYears !== 'object') run.vassalDecreeYears = {};
    if (!run.taxHolidaySects || typeof run.taxHolidaySects !== 'object') run.taxHolidaySects = {};
    if (typeof run.lastPeakDecreeYear !== 'number') run.lastPeakDecreeYear = -1;
    for (const art of (run.artifacts || [])) {
      if (typeof art.refineLevel !== 'number') art.refineLevel = 0;
      if (art.spiritId === undefined) art.spiritId = null;
    }
  };

  proto.initV13RunFields = function (run) {
    if (typeof origInitV13 === 'function') origInitV13.call(this, run);
    this.initV15RunFields(run);
  };

  proto.startNewRun = function (isInitial) {
    origStartNewRun.call(this, isInitial);
    this.initV15RunFields(this.run);

    // Inherit Bound Awakened Heirloom Artifact across reincarnations!
    if (this.meta && this.meta.boundArtifact && this.run) {
      const cloned = JSON.parse(JSON.stringify(this.meta.boundArtifact));
      cloned.id = uid('bound_art');
      cloned.stolenBy = null;
      cloned.equippedBy = null;
      this.run.artifacts.push(cloned);
      if (typeof this.equipArtifact === 'function') {
        this.equipArtifact('master', cloned.id);
      }
      this.postMessage('sect', {
        type: 'system',
        text: `【本命仙兵护世】前世铭刻的【${cloned.name}】(+${cloned.refineLevel || 0}) 随掌门轮回重临山门，已自动护主佩戴！`
      });
    }
    this.recalcArrayMax();
    if (!isInitial) {
      this.save();
      this.emit();
    }
  };

  // 2. Artifact Refinement, Spirit Awakening & Reincarnation Binding
  proto.getArtifactBonus = function (artifactId) {
    const base = origGetArtifactBonus.call(this, artifactId);
    const art = this.getArtifact(artifactId);
    if (!art || art.stolenBy) return base;
    const refMult = 1 + (art.refineLevel || 0) * 0.14;
    const out = {
      powerPct: +(base.powerPct * refMult).toFixed(3),
      cultPct: +(base.cultPct * refMult).toFixed(3),
      stoneTick: base.stoneTick,
      herbTick: base.herbTick,
      tribBonus: base.tribBonus,
      surviveBonus: base.surviveBonus,
      spyBonus: base.spyBonus,
      ambitionTick: base.ambitionTick
    };
    if (art.spiritId) {
      const sp = (DATA.ARTIFACT_SPIRITS || []).find(x => x.id === art.spiritId);
      if (sp) {
        out.powerPct = +(out.powerPct + (sp.powerPct || 0)).toFixed(3);
        out.cultPct = +(out.cultPct + (sp.cultPct || 0)).toFixed(3);
        out.tribBonus = +(out.tribBonus + (sp.tribBonus || 0)).toFixed(3);
      }
    }
    return out;
  };

  proto.getRefineCost = function (art) {
    if (!art) return null;
    const lvl = art.refineLevel || 0;
    if (lvl >= 9) return null;
    return {
      stones: Math.round(180 * Math.pow(1.48, lvl)),
      starIron: 1 + Math.floor(lvl / 2)
    };
  };

  proto.refineArtifact = function (artId) {
    const art = this.getArtifact(artId);
    if (!art) return { ok: false, msg: '未找到该法宝' };
    if (art.stolenBy) return { ok: false, msg: '已被叛徒盗走，无法祭炼' };
    const lvl = art.refineLevel || 0;
    if (lvl >= 9) return { ok: false, msg: `【${art.name}】已祭炼至 +9 极境！` };
    const cost = this.getRefineCost(art);
    if (this.run.stones < cost.stones) return { ok: false, msg: `灵石不足 ${cost.stones}` };
    const iron = (this.run.forgeMaterials && this.run.forgeMaterials.starIron) || 0;
    if (iron < cost.starIron) return { ok: false, msg: `星辰精铁不足 ${cost.starIron} 块` };

    this.run.stones -= cost.stones;
    this.run.forgeMaterials.starIron -= cost.starIron;
    art.refineLevel = lvl + 1;
    this.postMessage('sect', {
      type: 'system',
      text: `【本命祭炼】耗费 ${cost.stones} 灵石与 ${cost.starIron} 精铁，将【${art.name}】祭炼至 +${art.refineLevel}！（词条增幅 +${art.refineLevel * 14}%）`
    });
    this.save();
    this.emit();
    return { ok: true, msg: `祭炼成功！${art.name} 晋升为 +${art.refineLevel}` };
  };

  proto.awakenArtifactSpirit = function (artId, spiritId) {
    const art = this.getArtifact(artId);
    if (!art) return { ok: false, msg: '未找到该法宝' };
    if ((art.refineLevel || 0) < 5) return { ok: false, msg: '需先将法宝祭炼至 +5 以上方可承载器灵！' };
    const sp = (DATA.ARTIFACT_SPIRITS || []).find(x => x.id === spiritId);
    if (!sp) return { ok: false, msg: '未知器灵法相' };
    if (this.run.stones < 1200) return { ok: false, msg: '觉醒器灵需耗费 1200 灵石' };
    const cores = (this.run.forgeMaterials && this.run.forgeMaterials.spiritCore) || 0;
    if (cores < 3) return { ok: false, msg: '觉醒器灵需消耗 3 枚妖丹灵核' };

    this.run.stones -= 1200;
    this.run.forgeMaterials.spiritCore -= 3;
    art.spiritId = sp.id;
    this.postMessage('sect', {
      type: 'system',
      text: `【器灵苏醒！】灵光冲霄，【${art.name}】成功觉醒「${sp.name}」器灵！（${sp.desc}）`
    });
    this.save();
    this.emit();
    return { ok: true, msg: `成功觉醒【${sp.name}】！` };
  };

  proto.bindArtifactForReincarnation = function (artId) {
    const art = this.getArtifact(artId);
    if (!art) return { ok: false, msg: '未找到该法宝' };
    if (!art.spiritId && (art.refineLevel || 0) < 5) {
      return { ok: false, msg: '至少需祭炼至 +5 或觉醒器灵方能铭刻跨轮回印记！' };
    }
    this.meta.boundArtifact = JSON.parse(JSON.stringify(art));
    this.save();
    this.emit();
    return { ok: true, msg: `已将【${art.name}】铭刻为跨世本命仙兵！下一世开局将直接护主佩戴！` };
  };

  // 3. 太古护山大阵 (Switchable Sect Arrays + Passive & Combat Integration)
  proto.getActiveArrayInfo = function () {
    const sa = (this.run && this.run.sectArray) || { activeId: 'juling', levels: { juling: 1 } };
    const def = (DATA.SECT_ARRAYS || []).find(a => a.id === sa.activeId) || (DATA.SECT_ARRAYS && DATA.SECT_ARRAYS[0]);
    const level = (sa.levels && sa.levels[def ? def.id : 'juling']) || 0;
    return { def, level };
  };

  proto.unlockOrUpgradeArray = function (arrayId) {
    const def = (DATA.SECT_ARRAYS || []).find(a => a.id === arrayId);
    if (!def) return { ok: false, msg: '未知护山大阵' };
    this.initV15RunFields(this.run);
    const curLvl = this.run.sectArray.levels[arrayId] || 0;
    if (curLvl >= 5) return { ok: false, msg: `【${def.name}】已修至五阶圆满` };
    const stones = DATA.ARRAY_UPGRADE_COSTS.stones[curLvl] || 9800;
    const iron = DATA.ARRAY_UPGRADE_COSTS.starIron[curLvl] || 16;
    if (this.run.stones < stones) return { ok: false, msg: `灵石不足 ${stones}` };
    const curIron = (this.run.forgeMaterials && this.run.forgeMaterials.starIron) || 0;
    if (curIron < iron) return { ok: false, msg: `星辰精铁不足 ${iron} 块` };

    this.run.stones -= stones;
    this.run.forgeMaterials.starIron -= iron;
    this.run.sectArray.levels[arrayId] = curLvl + 1;
    this.run.sectArray.activeId = arrayId;
    this.recalcArrayMax();
    this.postMessage('sect', {
      type: 'system',
      text: `【太古阵成！】耗费 ${stones} 灵石与 ${iron} 精铁，将【${def.name}】布设至 ${curLvl + 1} 阶并立即启用！`
    });
    this.save();
    this.emit();
    return { ok: true, msg: `【${def.name}】已晋升至 ${curLvl + 1} 阶并启用！` };
  };

  proto.setActiveArray = function (arrayId) {
    this.initV15RunFields(this.run);
    const lvl = this.run.sectArray.levels[arrayId] || 0;
    if (lvl <= 0) return { ok: false, msg: '请先激活此护山大阵' };
    this.run.sectArray.activeId = arrayId;
    this.recalcArrayMax();
    const def = DATA.SECT_ARRAYS.find(a => a.id === arrayId);
    this.save();
    this.emit();
    return { ok: true, msg: `护山阵眼已切换为【${def ? def.name : arrayId}】(${lvl}阶)` };
  };

  proto.getSectTotalPower = function () {
    let pwr = origGetSectTotalPower.call(this);
    const arr = this.getActiveArrayInfo();
    if (arr.def && arr.def.id === 'zhuxian' && arr.level > 0) {
      const m = (arr.def.powerMult && arr.def.powerMult[arr.level]) || 0;
      pwr = Math.round(pwr * (1 + m));
    }
    return pwr;
  };

  proto.estimateGrossIncomePerTick = function () {
    let inc = origEstimateGross.call(this);
    const arr = this.getActiveArrayInfo();
    if (arr.def && arr.def.id === 'juling' && arr.level > 0) {
      const m = (arr.def.stoneMult && arr.def.stoneMult[arr.level]) || 0;
      inc = Math.round(inc * (1 + m));
    }
    return inc;
  };

  proto.estimateHerbsPerTick = function () {
    let herbs = origEstimateHerbs.call(this);
    const arr = this.getActiveArrayInfo();
    if (arr.def && arr.def.id === 'juling' && arr.level > 0) {
      herbs += arr.level * 2;
    }
    return herbs;
  };

  proto.recalcArrayMax = function () {
    origRecalcArray.call(this);
    if (!this.run) return;
    const arr = this.getActiveArrayInfo();
    if (arr.def && arr.def.id === 'jiugong' && arr.level > 0) {
      const mult = (arr.def.arrayHpBonus && arr.def.arrayHpBonus[arr.level]) || 0;
      this.run.arrayMaxHp = Math.round(this.run.arrayMaxHp * (1 + mult));
      if (this.run.arrayHp > this.run.arrayMaxHp) this.run.arrayHp = this.run.arrayMaxHp;
    }
  };

  // 4. 附属宗门政令 & 攻守同盟 & 抵御压境大军
  proto.vassalDecree = function (sectId, cmd) {
    this.initV15RunFields(this.run);
    const s = (this.run.sects || []).find(x => x.id === sectId && x.relation === 'vassal');
    if (!s) return { ok: false, msg: '该宗门并非我宗附属' };
    const yr = this.currentYear();

    if (cmd === 'seize_mine') {
      const owned = (this.run.publicMines || []).filter(m => m.owner === sectId);
      if (!owned.length) return { ok: false, msg: `「${s.name}」当前并未占据任何公共灵矿` };
      for (const m of owned) {
        m.owner = 'home';
        m.garrisonIds = [];
        const def = DATA.WORLD_MAP.mines.find(x => x.id === m.id);
        m.garrisonPower = Math.max(def ? def.defPower : 300, 320);
      }
      s.attitude = clamp(s.attitude - 15, -100, 100);
      this.postMessage('diplomacy', {
        type: 'system',
        text: `【宗主政令·收归祖脉】责令附属「${s.name}」交出旗下 ${owned.length} 座公共灵矿管理权，此后直属我宗采掘！`
      });
      this.save();
      this.emit();
      return { ok: true, msg: `成功收归「${s.name}」名下 ${owned.length} 座公共灵矿！` };
    }

    if (cmd === 'levy_elite') {
      if ((this.run.vassalDecreeYears[sectId] || 0) >= yr - 1) {
        return { ok: false, msg: `征调「${s.name}」精锐每 2 年限用 1 次` };
      }
      this.run.vassalDecreeYears[sectId] = yr;
      s.attitude = clamp(s.attitude - 20, -100, 100);
      s.power = Math.max(150, Math.round(s.power * 0.88));
      const disc = this.createDisciple({ forcedRank: 'inner', forcedRealm: clamp(Math.floor(this.run.master.realmIdx * 0.72), 4, 15) });
      disc.loyalty = 74;
      disc.lastNote = `奉宗主国政令从「${s.name}」征调入宗效命。`;
      this.run.disciples.push(disc);
      this.postMessage('sect', {
        sender: disc.name,
        role: `${s.name}征调弟子`,
        avatarImg: this.portraitOf(disc),
        text: `弟子奉「${s.name}」宗门委派前来听调，愿为宗主效犬马之劳！`
      });
      this.save();
      this.emit();
      return { ok: true, msg: `从「${s.name}」征调精锐「${disc.name}」（${this.getRealm(disc.realmIdx).name}）入宗！` };
    }

    if (cmd === 'tax_holiday') {
      this.run.taxHolidaySects[sectId] = 12;
      s.attitude = clamp(s.attitude + 35, -100, 100);
      this.postMessage('diplomacy', {
        type: 'system',
        text: `【宗主怀柔】特赦「${s.name}」一年岁贡（12旬），该宗上下感恩戴德（好感 +35）！`
      });
      this.save();
      this.emit();
      return { ok: true, msg: `已减免「${s.name}」一年岁贡，好感 +35！` };
    }

    return { ok: false, msg: '未知宗主政令' };
  };

  proto.formAlliance = function (sectId) {
    this.initV15RunFields(this.run);
    const s = (this.run.sects || []).find(x => x.id === sectId && x.relation === 'neutral');
    if (!s) return { ok: false, msg: '仅可与中立宗门缔结同盟' };
    if (this.run.playerAllies.includes(sectId)) return { ok: false, msg: `已与「${s.name}」结成攻守同盟` };
    if ((s.attitude || 0) < 40) return { ok: false, msg: `需好感 ≥ 40 方可缔结攻守同盟（当前 ${s.attitude || 0}）` };
    if (this.run.stones < 200) return { ok: false, msg: '缔盟盟礼需 200 灵石' };

    this.run.stones -= 200;
    this.run.playerAllies.push(sectId);
    s.attitude = clamp(s.attitude + 20, -100, 100);
    this.addPrestige(18);
    addChronicle(this.run, `我宗与「${s.name}」正式焚香缔结【青州攻守同盟】！`);
    this.postMessage('diplomacy', {
      type: 'system',
      text: `【青州结盟】「${s.name}」与我宗缔结攻守同盟！全宗修炼 +6%，强敌压境时可随时急召其精锐驰援！`
    });
    this.save();
    this.emit();
    return { ok: true, msg: `成功与「${s.name}」缔结攻守同盟！` };
  };

  proto.counterIncomingThreat = function (threatId, mode) {
    this.initV15RunFields(this.run);
    const idx = this.run.incomingThreats.findIndex(x => x.id === threatId);
    if (idx === -1) return { ok: false, msg: '该敌军动向已结束' };
    const th = this.run.incomingThreats[idx];

    if (mode === 'appease') {
      const cost = Math.max(120, Math.round(th.power * 0.08));
      if (this.run.stones < cost) return { ok: false, msg: `斡旋退兵需备厚礼 ${cost} 灵石` };
      this.run.stones -= cost;
      this.run.incomingThreats.splice(idx, 1);
      const s = this.run.sects.find(x => x.id === th.sectId);
      if (s) {
        s.attitude = clamp(s.attitude + 15, -100, 100);
        s.warCooldown = 12;
      }
      this.postMessage('diplomacy', {
        type: 'system',
        text: `【重金斡旋】遣使奉上 ${cost} 灵石厚礼，成功劝退「${th.sectName}」压境大军。`
      });
      this.save();
      this.emit();
      return { ok: true, msg: `已耗费 ${cost} 灵石劝退「${th.sectName}」大军！` };
    }

    if (mode === 'call_ally') {
      if (th.allyReinforceId) return { ok: false, msg: '已急召盟宗精锐，正在赶赴山门！' };
      const ally = (this.run.sects || []).find(s =>
        s.id !== th.sectId &&
        s.relation === 'neutral' &&
        (this.run.playerAllies.includes(s.id) || s.attitude >= 35)
      );
      if (!ally) return { ok: false, msg: '当前无同盟或好感 ≥ 35 的友好宗门可急召助阵！' };
      const isFormal = this.run.playerAllies.includes(ally.id);
      if (!isFormal) {
        if (this.run.stones < 160) return { ok: false, msg: '非正式同盟请援需酬谢 160 灵石' };
        this.run.stones -= 160;
      }
      th.allyReinforceId = ally.id;
      this.postMessage('diplomacy', {
        type: 'system',
        text: `【盟军驰援！】「${ally.name}」闻讯尽起精锐赶赴我宗山门，决战时将并肩御敌！`
      });
      this.save();
      this.emit();
      return { ok: true, msg: `已急召「${ally.name}」精锐协防山门！` };
    }

    if (mode === 'intercept') {
      if (this.run.activeWar) return { ok: false, msg: '当前已在战事之中，请先决出胜负！' };
      this.run.incomingThreats.splice(idx, 1);
      this._pendingDefenseAllyId = th.allyReinforceId || (this.run.playerAllies[0] || null);
      this._pendingPreemptiveCut = 0.12;
      this.startWar(th.sectId, 'defend');
      return { ok: true, msg: `我宗主动出击半道迎战「${th.sectName}」，打乱其前锋（敌军先折损 12%）！` };
    }

    return { ok: false, msg: '未知御敌指令' };
  };

  // 5. 十年青州世界变局竞速
  proto.triggerWorldEvent = function (forceIdx) {
    this.initV15RunFields(this.run);
    const list = DATA.WORLD_EVENTS || [];
    if (!list.length) return null;
    const idx = typeof forceIdx === 'number'
      ? (forceIdx % list.length)
      : (Math.floor((this.currentYear() || 1) / 6) % list.length);
    const tpl = list[idx];
    this.run.worldEvent = {
      id: tpl.id,
      name: tpl.name,
      nodeName: tpl.nodeName,
      x: tpl.x,
      y: tpl.y,
      desc: tpl.desc,
      coopLabel: tpl.coopLabel,
      ambushLabel: tpl.ambushLabel,
      coopRewardText: tpl.coopRewardText,
      ambushRewardText: tpl.ambushRewardText,
      remainTicks: 12,
      rivalProgress: 12,
      topRivalId: 'tianjian',
      resolved: false
    };
    addChronicle(this.run, `【青州巨变】${tpl.name}于「${tpl.nodeName}」现世，诸强尽皆动身争夺！`);
    this.postMessage('diplomacy', {
      type: 'system',
      text: `【青州十年大变局 · ${tpl.name}】限时 12 旬开启！可前往「青州山河」选择合纵共赴或趁火打劫，切勿被他宗独占头筹！`
    });
    return this.run.worldEvent;
  };

  proto.participateWorldEvent = function (mode) {
    this.initV15RunFields(this.run);
    const ev = this.run.worldEvent;
    if (!ev || ev.resolved) return { ok: false, msg: '当前青州暂无活跃的世界变局' };
    const r = this.run;
    ev.resolved = true;

    if (mode === 'ambush') {
      r.stones += 850;
      r.forgeMaterials.starIron = (r.forgeMaterials.starIron || 0) + 4;
      r.forgeMaterials.spiritCore = (r.forgeMaterials.spiritCore || 0) + 3;
      r.exposure = clamp((r.exposure || 0) + 15, 2, 100);
      for (const s of (r.sects || [])) {
        if (s.relation === 'neutral') s.attitude = clamp(s.attitude - 20, -100, 100);
      }
      addChronicle(r, `我宗于【${ev.name}】趁火打劫横扫各派探宝队，独吞重宝，青州群雄大怒！`);
      this.postMessage('diplomacy', { type: 'system', text: `【暗袭独吞！】于「${ev.name}」截获灵石 +850、精铁 +4、灵核 +3，各宗好感 -20！` });
    } else {
      const m = r.master;
      m.prestige = (m.prestige || 0) + 150;
      this.meta.daoPoints += 20;
      r.stones += 320;
      r.herbs += 60;
      r.pills.yuanying = (r.pills.yuanying || 0) + 1;
      r.pills.due = (r.pills.due || 0) + 1;
      const hiMan = (DATA.MANUALS || []).filter(mn => (mn.grade || 2) >= 3 && !(r.manuals || []).includes(mn.id));
      if (hiMan.length && typeof this.grantManualToSect === 'function') {
        this.grantManualToSect(pickRandom(hiMan).id, ev.name);
      }
      for (const d of (r.disciples || [])) {
        d.exp += Math.round(this.getRealm(d.realmIdx).reqExp * 0.12);
      }
      for (const s of (r.sects || [])) {
        if (r.playerAllies.includes(s.id) || s.attitude >= 10) s.attitude = clamp(s.attitude + 15, -100, 100);
      }
      addChronicle(r, `我宗在【${ev.name}】力压群雄、主持大局，获赐仙缘与诸派敬服！`);
      this.postMessage('sect', { type: 'system', text: `【变局扬名！】完成「${ev.name}」：威望 +150、轮回点 +20、元婴/渡厄丹各×1、全宗修为精进！` });
    }

    r.worldEvent = null;
    r.nextWorldEventYear = this.currentYear() + 10;
    this.save();
    this.emit();
    return { ok: true, msg: `已定鼎「${ev.name}」大局！` };
  };

  // 6. 宗门分峰堂口与掌门制衡
  proto.getPeakFactions = function () {
    const r = this.run;
    if (!r) return [];
    const totalPower = Math.max(1, (r.disciples || []).reduce((acc, d) => acc + this.getDisciplePower(d), 0));
    return (DATA.PEAK_FACTIONS || []).map(pk => {
      const members = (r.disciples || []).filter(d => pk.paths.includes(d.cultPath || 'spell'));
      const power = members.reduce((s, d) => s + this.getDisciplePower(d), 0);
      const avgLoyalty = members.length ? Math.round(members.reduce((s, d) => s + (d.loyalty || 60), 0) / members.length) : 100;
      const avgAmbition = members.length ? Math.round(members.reduce((s, d) => s + (d.ambition || 0), 0) / members.length) : 0;
      const sharePct = Math.round((power / totalPower) * 100);
      const leader = members.slice().sort((a, b) => this.getDisciplePower(b) - this.getDisciplePower(a))[0] || null;
      const risk = members.length >= 2 && sharePct >= 45 && (avgLoyalty < 65 || avgAmbition >= 55) ? 'high' : 'normal';
      const buffTicks = (r.peakBuffs && r.peakBuffs[pk.id]) || 0;
      return { id: pk.id, name: pk.name, icon: pk.icon, desc: pk.desc, members, count: members.length, power, sharePct, avgLoyalty, avgAmbition, leader, risk, buffTicks };
    });
  };

  proto.peakDecree = function (peakId, cmd) {
    this.initV15RunFields(this.run);
    const peaks = this.getPeakFactions();
    const pk = peaks.find(p => p.id === peakId);
    if (!pk || pk.count === 0) return { ok: false, msg: '该分峰暂无弟子聚首' };
    const yr = this.currentYear();
    if (this.run.lastPeakDecreeYear === yr) return { ok: false, msg: `本年度已下达过分峰政令，明年再议` };

    if (cmd === 'appoint') {
      if (this.run.stones < 180) return { ok: false, msg: '册封峰主仪轨需 180 灵石' };
      this.run.stones -= 180;
      this.run.lastPeakDecreeYear = yr;
      this.run.peakBuffs[peakId] = 12;
      for (const d of pk.members) d.loyalty = clamp(d.loyalty + 12, 0, 100);
      this.postMessage('sect', { type: 'system', text: `【分峰册封】正式册封「${pk.leader ? pk.leader.name : pk.name}」掌理【${pk.name}】，本峰全员忠诚 +12、一年修炼 +15%！` });
    } else if (cmd === 'reward') {
      if (this.run.stones < 120) return { ok: false, msg: '赏赐峰脉灵晶需 120 灵石' };
      this.run.stones -= 120;
      this.run.lastPeakDecreeYear = yr;
      for (const d of pk.members) d.loyalty = clamp(d.loyalty + 15, 0, 100);
      this.postMessage('sect', { type: 'system', text: `【灵脉赏赐】特批 120 灵石拨付【${pk.name}】，峰下弟子忠诚 +15！` });
    } else if (cmd === 'balance') {
      this.run.lastPeakDecreeYear = yr;
      for (const d of pk.members) {
        d.ambition = clamp(d.ambition - 18, 0, 100);
        d.loyalty = clamp(d.loyalty - 4, 0, 100);
      }
      this.postMessage('sect', { type: 'system', text: `【掌门制衡】调换【${pk.name}】执事轮值、平抑山头野心，全峰野心 -18！` });
    } else {
      return { ok: false, msg: '未知分峰政令' };
    }

    this.save();
    this.emit();
    return { ok: true, msg: `已向【${pk.name}】颁布政令！` };
  };

  // 7. 2D 战场深度联动：阵法特效、器灵光球、盟军驰援、先手迎击
  proto.buildWarRosters = function (w, sectId, kind, fugitive, marchOpts) {
    origBuildWarRosters.call(this, w, sectId, kind, fugitive, marchOpts);
    const r = this.run;
    if (!w || !w.isFullRosterV13) return;

    // 1. Attach Spirit metadata to equipped holders in leftUnits
    for (const u of (w.leftUnits || [])) {
      let artId = null;
      if (u.isMaster) artId = r.master && r.master.artifactId;
      else {
        const d = (r.disciples || []).find(x => x.id === u.id);
        if (d) artId = d.artifactId;
      }
      if (artId) {
        const art = this.getArtifact(artId);
        if (art && art.spiritId) {
          const sp = (DATA.ARTIFACT_SPIRITS || []).find(x => x.id === art.spiritId);
          if (sp) {
            u.spiritId = sp.id;
            u.spiritColor = sp.color;
            u.spiritName = sp.name;
            if (sp.startShieldPct) {
              u.shield = (u.shield || 0) + Math.round(u.maxHp * sp.startShieldPct);
            }
          }
        }
      }
    }

    // 2. Place called Ally Reinforcements on Defense War
    if (this._pendingDefenseAllyId && !(w.leftUnits || []).some(x => x.id === 'ally_defend')) {
      const ally = (r.sects || []).find(s => s.id === this._pendingDefenseAllyId);
      if (ally) {
        const pwr = Math.max(140, Math.round((w.myPower || 300) * 0.28));
        const allyUnit = {
          id: 'ally_defend',
          side: 'left',
          name: `${ally.name}援军`,
          roleLabel: '同盟精锐',
          cultPath: (DATA.SECT_CULT_PATHS && DATA.SECT_CULT_PATHS[ally.id]?.cultPath) || 'sword',
          spriteKey: 'sp_sword',
          portraitSrc: DATA.ASSETS.sects[ally.id] || DATA.ASSETS.npc,
          rawPower: pwr,
          maxHp: Math.round(pwr * 2.2 + 120),
          hp: Math.round(pwr * 2.2 + 120),
          atk: Math.max(24, Math.round(pwr * 0.44 + 14)),
          shield: 0,
          alive: true
        };
        w.leftUnits.push(allyUnit);
        w.leftMaxHp = w.leftUnits.reduce((s, u) => s + u.maxHp, 0);
        w.leftHp = w.leftMaxHp;
      }
    }

    // 3. Preemptive Intercept cut (-12% enemy HP)
    if (this._pendingPreemptiveCut > 0) {
      const cut = this._pendingPreemptiveCut;
      for (const ru of (w.rightUnits || [])) {
        ru.hp = Math.max(10, Math.round(ru.hp * (1 - cut)));
      }
      w.enemyHp = w.rightUnits.reduce((s, u) => s + Math.max(0, u.hp), 0);
    }

    // 4. 九宫八卦阵：Opening all-unit golden shield
    const arr = this.getActiveArrayInfo();
    if (arr.def && arr.level > 0) {
      w.activeArrayId = arr.def.id;
      w.activeArrayLevel = arr.level;
      w.activeArrayName = arr.def.name;
      w.activeArrayColor = arr.def.color;
      if (arr.def.id === 'jiugong') {
        const spct = (arr.def.shieldPct && arr.def.shieldPct[arr.level]) || 0.16;
        for (const lu of (w.leftUnits || [])) {
          lu.shield = (lu.shield || 0) + Math.round(lu.maxHp * spct);
        }
      }
    }
  };

  proto.startWar = function (sectId, kind, fugitive, marchOpts) {
    origStartWar.call(this, sectId, kind, fugitive, marchOpts);
    this._pendingDefenseAllyId = null;
    this._pendingPreemptiveCut = 0;
    const w = this.run && this.run.activeWar;
    if (!w || !w.isFullRosterV13) return;

    // 诛仙剑阵：Opening Sword Rain volley
    const arr = this.getActiveArrayInfo();
    if (arr.def && arr.def.id === 'zhuxian' && arr.level > 0 && Array.isArray(w.rightUnits)) {
      const pct = (arr.def.openNukePct && arr.def.openNukePct[arr.level]) || 0.08;
      const actor = w.leftUnits[0];
      const openEvents = [];
      let totalOpen = 0;
      for (const ru of w.rightUnits) {
        if (!ru.alive) continue;
        const dmg = Math.max(18, Math.round(ru.maxHp * pct));
        ru.hp = Math.max(1, ru.hp - dmg);
        totalOpen += dmg;
        openEvents.push({
          side: 'left',
          actorId: actor ? actor.id : 'master',
          targetId: ru.id,
          actorName: arr.def.name,
          targetName: ru.name,
          cultPath: 'sword',
          isUlt: false,
          isArrayOpening: true,
          dmg,
          killed: false
        });
      }
      w.enemyHp = w.rightUnits.reduce((s, u) => s + Math.max(0, u.hp), 0);
      w.lastEvents = openEvents;
      w.eventSeq = (w.eventSeq || 0) + 1;
      w.logs.push(`【${arr.def.name}·先声夺人】四象剑雨自云霄直落敌阵，开局齐斩敌军 ${totalOpen} 气血！`);
    }
    this.save();
    this.emit();
  };

  proto.warAction = function (cmd) {
    const w = this.run && this.run.activeWar;
    if (!w || !w.isFullRosterV13 || w.finished) {
      return origWarAction.call(this, cmd);
    }
    const prevLen = (w.lastEvents || []).length;
    origWarAction.call(this, cmd);
    if (!this.run || this.run.ended || !this.run.activeWar) return;
    const nw = this.run.activeWar;
    if (nw.finished || cmd === 'retreat' || cmd === 'surrender') return;

    const arr = this.getActiveArrayInfo();
    const notes = [];
    // Apply Array & Awakened Spirit combat passives for this round's volley
    for (const ev of (nw.lastEvents || [])) {
      if (ev.side === 'left') {
        const lu = (nw.leftUnits || []).find(u => u.id === ev.actorId);
        const ru = (nw.rightUnits || []).find(u => u.id === ev.targetId);
        if (lu && lu.spiritId === 'sword_spirit' && ru && ru.alive) {
          const extra = Math.max(10, Math.round(ev.dmg * 0.18));
          ru.hp = Math.max(0, ru.hp - extra);
          if (ru.hp <= 0) { ru.alive = false; ev.killed = true; }
          ev.dmg += extra;
        } else if (lu && lu.spiritId === 'thunder_spirit' && ru && ru.alive) {
          const extra = Math.max(8, Math.round(ev.dmg * 0.15));
          ru.hp = Math.max(0, ru.hp - extra);
          if (ru.hp <= 0) { ru.alive = false; ev.killed = true; }
          ev.dmg += extra;
        } else if (lu && lu.spiritId === 'lotus_spirit' && lu.alive) {
          lu.hp = Math.min(lu.maxHp, lu.hp + Math.round(lu.maxHp * 0.08));
        }
        if (arr.def && arr.def.id === 'xuesha' && arr.level > 0 && lu && lu.alive) {
          const steal = Math.round(ev.dmg * ((arr.def.lifestealPct && arr.def.lifestealPct[arr.level]) || 0.12));
          if (steal > 0) lu.hp = Math.min(lu.maxHp, lu.hp + steal);
        }
      } else if (ev.side === 'right' && arr.def && arr.def.id === 'jiugong' && arr.level > 0) {
        const ru = (nw.rightUnits || []).find(u => u.id === ev.actorId);
        if (ru && ru.alive && ev.dmg > 0) {
          const refl = Math.max(6, Math.round(ev.dmg * ((arr.def.reflectPct && arr.def.reflectPct[arr.level]) || 0.14)));
          ru.hp = Math.max(0, ru.hp - refl);
          if (ru.hp <= 0) {
            ru.alive = false;
            notes.push(`八卦阵反震斩落【${ru.name}】`);
          }
        }
      }
    }
    if (notes.length) nw.logs.push(`【护山灵阵】${notes.join('、')}！`);
    nw.enemyHp = nw.rightUnits.reduce((s, u) => s + Math.max(0, u.hp), 0);
    nw.leftHp = nw.leftUnits.reduce((s, u) => s + Math.max(0, u.hp), 0);

    // Check if reflect/spirit bonus finished enemy formation
    if (nw.rightUnits.every(u => !u.alive) && !nw.finished) {
      if (typeof this.finalizeV13WarVictory === 'function') {
        this.finalizeV13WarVictory(nw);
        nw.logs.push('【阵道神兵破敌！】灵阵与器灵合力斩尽最后一敌！');
      } else {
        nw.finished = true;
        nw.won = true;
      }
    }
    this.save();
    this.emit();
  };

  // 8. 压迫感 & 和谐共荣地缘脉冲 (Geopolitical Pulse)
  proto.runGeopoliticalPulse = function () {
    const r = this.run;
    if (!r || r.ended) return;

    // A. Decrement tax holidays & apply/decrement peak buffs
    for (const sid of Object.keys(r.taxHolidaySects || {})) {
      if (r.taxHolidaySects[sid] > 0) r.taxHolidaySects[sid] -= 1;
      if (r.taxHolidaySects[sid] <= 0) delete r.taxHolidaySects[sid];
    }
    for (const pid of Object.keys(r.peakBuffs || {})) {
      if (r.peakBuffs[pid] > 0) {
        const pkDef = (DATA.PEAK_FACTIONS || []).find(p => p.id === pid);
        if (pkDef) {
          for (const d of (r.disciples || [])) {
            if (pkDef.paths.includes(d.cultPath || 'spell')) {
              d.exp += Math.max(2, Math.round(this.getRealm(d.realmIdx).reqExp * 0.012));
            }
          }
        }
        r.peakBuffs[pid] -= 1;
      }
      if (r.peakBuffs[pid] <= 0) delete r.peakBuffs[pid];
    }

    // B. Alliance Cult Synergy (+6% reqExp trickle)
    if (r.playerAllies.length > 0 && r.tick % 4 === 0) {
      const allyFactor = Math.min(0.24, r.playerAllies.length * 0.06);
      r.master.exp += Math.round(this.getRealm(r.master.realmIdx).reqExp * 0.03 * allyFactor * 10);
      for (const d of (r.disciples || [])) {
        d.exp += Math.round(this.getRealm(d.realmIdx).reqExp * 0.03 * allyFactor * 8);
      }
    }

    // C. Advance Incoming Enemy Marches -> Launch 2D War when arrived!
    for (let i = r.incomingThreats.length - 1; i >= 0; i--) {
      const th = r.incomingThreats[i];
      th.remainTicks -= 1;
      if (th.remainTicks <= 0) {
        if (r.activeWar) {
          th.remainTicks = 1;
          continue;
        }
        r.incomingThreats.splice(i, 1);
        this._pendingDefenseAllyId = th.allyReinforceId || (r.playerAllies[0] || null);
        this.postMessage('diplomacy', {
          type: 'system',
          text: `【兵临城下！】「${th.sectName}」大军已兵临护山大阵外，立刻升阵迎战！`
        });
        this.startWar(th.sectId, 'defend');
        return;
      }
    }

    // D. Early Year 1~2 Safe Border Tension / Friendly Neighbor (tick 8 & 20)
    if ((r.tick === 8 || r.tick === 20) && !r.channels.diplomacy.messages.some(m => m.approval && !m.approval.resolved)) {
      const isFriendly = r.tick === 20;
      const neighbor = r.sects.find(s => s.id === (isFriendly ? 'baicao' : 'heifeng')) || r.sects[0];
      if (neighbor && neighbor.relation === 'neutral') {
        this.postMessage('diplomacy', {
          type: 'approval',
          sender: neighbor.name,
          role: isFriendly ? '友宗使者' : '邻寨巡山',
          avatarImg: DATA.ASSETS.sects[neighbor.id],
          text: isFriendly
            ? `「${neighbor.name}」派来采药弟子赠上两捆鲜灵草，诚邀贵宗共研丹道、互通有无：`
            : `「${neighbor.name}」见我宗初立，遣山匪在山下设卡索要“过山香火钱”：`,
          approval: {
            id: uid('v15_dip'),
            kind: isFriendly ? 'harmony_gift' : 'border_tension',
            title: isFriendly ? `「${neighbor.name}」邻邦睦好来访` : `「${neighbor.name}」山脚设卡挑衅`,
            payload: { sectId: neighbor.id },
            resolved: false,
            resolutionText: '',
            actions: isFriendly
              ? [
                  { id: 'reciprocate', label: '回礼30灵石加深情谊 (+20灵草 · 好感+22)', style: 'primary' },
                  { id: 'accept_only', label: '仅收下灵草示好 (+15灵草 · 好感+8)', style: 'ghost' }
                ]
              : [
                  { id: 'defy', label: '拔剑驱逐匪徒！(威望+8 · 好感-15)', style: 'primary' },
                  { id: 'bribe', label: '破财消灾 (-45灵石 · 好感+10)', style: 'ghost' }
                ]
          }
        });
      }
    }

    // E. Year 3+ Visible Incoming Enemy Marches (creates clear countdown urgency!)
    const myPow = this.getSectTotalPower();
    if (r.tick >= 24 && r.tick % 12 === 6 && r.incomingThreats.length === 0 && !r.overlordId) {
      const candidates = (r.sects || []).filter(s =>
        s.relation === 'neutral' &&
        s.warCooldown === 0 &&
        !(s.marriedTicks > 0) &&
        !r.playerAllies.includes(s.id) &&
        (s.attitude <= -10 || s.strategy === 'expand' || s.strategy === 'contain') &&
        s.power >= myPow * 0.65 &&
        s.power <= myPow * 2.8
      );
      if (candidates.length && Math.random() < 0.62) {
        const attacker = pickRandom(candidates);
        const threat = {
          id: uid('th'),
          sectId: attacker.id,
          sectName: attacker.name,
          power: attacker.power,
          totalTicks: 4,
          remainTicks: 4,
          reason: attacker.strategy === 'contain' ? '合纵讨伐青云崛起' : '觊觎山门灵脉',
          allyReinforceId: null
        };
        r.incomingThreats.push(threat);
        addChronicle(r, `【敌军压境】「${attacker.name}」点起战兵（战力 ${attacker.power}）扑向我宗，4 旬后抵达！`);
        this.postMessage('diplomacy', {
          type: 'system',
          text: `【急报！兵锋压境】探马回报「${attacker.name}」大军已离宗扑向我方（预计 4 旬抵山门），请在顶部应急条或青州地图「主动迎击 / 急召同盟 / 斡旋退兵」！`
        });
      }
    }

    // F. Rival-vs-Rival Geopolitics (makes Qingzhou feel alive & competitive!)
    if (r.tick >= 24 && r.tick % 18 === 0) {
      const neutrals = (r.sects || []).filter(s => s.relation === 'neutral');
      if (neutrals.length >= 2) {
        const sorted = neutrals.slice().sort((a, b) => b.power - a.power);
        const big = sorted[0];
        const small = sorted[sorted.length - 1];
        if (big.id !== small.id && big.power > small.power * 1.45 && big.greed >= 0.4 && Math.random() < 0.55) {
          const gain = Math.min(450, Math.round(small.power * 0.14));
          big.power = Math.min(60000, big.power + gain);
          small.power = Math.max(220, Math.round(small.power * 0.85));
          const note = `【青州诸强兼并】「${big.name}」发兵挫败「${small.name}」，掠夺地盘后战力再涨 +${gain}！`;
          addChronicle(r, note);
          this.postMessage('diplomacy', { type: 'system', text: note });
        }
      }
    }

    // G. Friendly Harmonious Alliance Events (every 18 ticks when allied)
    if (r.playerAllies.length > 0 && r.tick % 18 === 9 && !r.channels.diplomacy.messages.some(m => m.approval && !m.approval.resolved)) {
      const allyId = pickRandom(r.playerAllies);
      const ally = r.sects.find(s => s.id === allyId && s.relation === 'neutral');
      if (ally) {
        this.postMessage('diplomacy', {
          type: 'approval',
          sender: ally.name,
          role: '攻守同盟',
          avatarImg: DATA.ASSETS.sects[ally.id],
          text: `盟宗「${ally.name}」邀我宗开展季度灵脉互市与弟子游学交流：`,
          approval: {
            id: uid('v15_ally'),
            kind: 'ally_exchange',
            title: `「${ally.name}」同盟互通互学`,
            payload: { sectId: ally.id },
            resolved: false,
            resolutionText: '',
            actions: [
              { id: 'exchange_study', label: '互派弟子论道 (-80灵石 · 全宗+12%修为 & 精铁+2)', style: 'primary' },
              { id: 'trade_herbs', label: '灵材平价互市 (+25灵草 · 忠+3)', style: 'ghost' }
            ]
          }
        });
      }
    }

    // H. 10-Year Qingzhou World Event Spawning & Progression
    const curYear = this.currentYear();
    if (!r.worldEvent && curYear >= (r.nextWorldEventYear || 6)) {
      this.triggerWorldEvent();
    } else if (r.worldEvent) {
      const ev = r.worldEvent;
      ev.remainTicks -= 1;
      ev.rivalProgress = Math.min(100, (ev.rivalProgress || 0) + 8);
      if (ev.remainTicks <= 0) {
        const winner = (r.sects || []).filter(s => s.relation === 'neutral').sort((a, b) => b.power - a.power)[0];
        if (winner) {
          winner.power = Math.min(60000, Math.round(winner.power * 1.12));
          addChronicle(r, `我宗未及参战，「${winner.name}」独占【${ev.name}】机缘，实力猛增！`);
          this.postMessage('diplomacy', { type: 'system', text: `【机缘旁落！】「${winner.name}」先一步收割了【${ev.name}】重宝，战力暴涨 12%！` });
        }
        r.worldEvent = null;
        r.nextWorldEventYear = curYear + 10;
      }
    }
  };

  proto.resolveApproval = function (channelId, msgId, actionId, extra) {
    const ch = this.run && this.run.channels && this.run.channels[channelId];
    const msg = ch ? ch.messages.find(m => m.id === msgId) : null;
    const app = msg && msg.approval;
    if (app && !app.resolved && (app.kind === 'harmony_gift' || app.kind === 'border_tension' || app.kind === 'ally_exchange')) {
      const s = this.run.sects.find(x => x.id === app.payload.sectId);
      if (app.kind === 'harmony_gift') {
        if (actionId === 'reciprocate') {
          if (this.run.stones < 30) return { ok: false, msg: '灵石不足 30，无法回礼' };
          this.run.stones -= 30;
          this.run.herbs += 20;
          if (s) s.attitude = clamp(s.attitude + 22, -100, 100);
          app.resolutionText = '礼尚往来结下善缘 (+20灵草 · 好感+22)。';
        } else {
          this.run.herbs += 15;
          if (s) s.attitude = clamp(s.attitude + 8, -100, 100);
          app.resolutionText = '笑纳友宗灵草 (+15灵草 · 好感+8)。';
        }
      } else if (app.kind === 'border_tension') {
        if (actionId === 'defy') {
          this.addPrestige(8);
          if (s) s.attitude = clamp(s.attitude - 15, -100, 100);
          app.resolutionText = '叱退外敌匪徒，保住山门威严（威望+8）。';
        } else {
          if (this.run.stones < 45) return { ok: false, msg: '灵石不足 45，无法破财消灾' };
          this.run.stones -= 45;
          if (s) s.attitude = clamp(s.attitude + 10, -100, 100);
          app.resolutionText = '暂施小利安抚邻寨，赢得喘息之机。';
        }
      } else if (app.kind === 'ally_exchange') {
        if (actionId === 'exchange_study') {
          if (this.run.stones < 80) return { ok: false, msg: '盟宗论道游学需 80 灵石招待费' };
          this.run.stones -= 80;
          this.run.forgeMaterials.starIron = (this.run.forgeMaterials.starIron || 0) + 2;
          this.run.master.exp += Math.round(this.getRealm(this.run.master.realmIdx).reqExp * 0.12);
          for (const d of (this.run.disciples || [])) d.exp += Math.round(this.getRealm(d.realmIdx).reqExp * 0.12);
          app.resolutionText = '同盟游学收获颇丰：全宗修为 +12%，另获赠星辰精铁×2！';
        } else {
          this.run.herbs += 25;
          for (const d of (this.run.disciples || [])) d.loyalty = clamp(d.loyalty + 3, 0, 100);
          app.resolutionText = '与盟宗互通药市：灵草 +25，全宗士气稳固！';
        }
      }
      app.resolved = true;
      this.save();
      this.emit();
      return { ok: true };
    }
    return origResolveApproval.call(this, channelId, msgId, actionId, extra);
  };

  proto.stepTick = function () {
    if (!this.run || this.run.ended) return;
    if (this.run.activeWar || this.run.activeTournament || this.run.activeTribulation || this.run.activeSummit || this.run.activeDuel || this.run.activeExplore || this.run.activeAuction || this.run.activeStory || this.run.activeAscensionModal) {
      return;
    }
    origStepTick.call(this);
    if (!this.run || this.run.ended) return;
    this.initV15RunFields(this.run);
    this.runGeopoliticalPulse();
    this.save();
    this.emit();
  };
})(typeof window !== 'undefined' ? window : globalThis);
