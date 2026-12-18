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

  const origInitV12 = proto.initV12RunFields;
  const origStartNewRun = proto.startNewRun;
  const origRenameSect = proto.renameSect;
  const origStartWar = proto.startWar;
  const origWarAction = proto.warAction;
  const origStartDuel = proto.startDuel;
  const origStartTourney = proto.startTournament;
  const origStepTick = proto.stepTick;
  const origDispatchMarch = proto.dispatchMarch;
  const origDispatchExpedition = proto.dispatchExpedition;
  const origGetDisciplePower = proto.getDisciplePower;
  const origGetMasterPower = proto.getMasterPower;
  const origDiplomacyAction = proto.diplomacyAction;

  // 7. 宗门战伤亡落盘：战斗结果必须写回真实角色（弟子 / 掌门 / 护山灵兽），
  //    并让进攻战败、主动撤退、夺矿失利付出真实但不过度的代价。
  const V13_CAS = {
    SEVERE_TICKS: 6,          // 重伤：6 旬不可出征/参战
    MINOR_TICKS: 3,           // 轻伤：3 旬不可出征/参战
    SEVERE_POWER: 0.5,        // 重伤期间战力系数
    MINOR_POWER: 0.8,         // 轻伤期间战力系数
    SEVERE_EXP_KEEP: 0.55,    // 重伤损失 45% 当前修为
    MINOR_EXP_KEEP: 0.85,     // 轻伤损失 15% 当前修为
    MINOR_HP_RATIO: 0.35,     // 幸存但气血低于 35% 记轻伤
    RETREAT_LOCK: 4,          // 撤退后对同一目标再次出兵冷却（旬）
    DEFEAT_LOCK: 6,           // 战败后对同一目标再次出兵冷却（旬）
    MINE_FAIL_LOCK: 6,        // 夺矿失利后对同一灵矿再次出兵冷却（旬）
    RETREAT_STONE_RATE: 0.06, RETREAT_STONE_MIN: 30, RETREAT_LOYALTY: 4,
    DEFEAT_STONE_RATE: 0.15, DEFEAT_STONE_MIN: 60, DEFEAT_LOYALTY: 12,
    MINE_STONE_RATE: 0.10, MINE_STONE_MIN: 40, MINE_LOYALTY: 5
  };

  function injuryLevelOf(x) {
    if (!x || !(x.injuryTicks > 0)) return 'none';
    return x.injuryLevel === 'severe' ? 'severe' : 'minor';
  }

  function injuryLabelOf(x) {
    const lv = injuryLevelOf(x);
    if (lv === 'severe') return '重伤';
    if (lv === 'minor') return '轻伤';
    return '';
  }

  function spriteKeyForUnit(pathId, isMaster, isElder, isEnemyBoss, isEnemySectId) {
    if (isMaster && !isEnemyBoss) return 'sp_master';
    if (isEnemyBoss) {
      if (isEnemySectId === 'xuesha' || isEnemySectId === 'heifeng') return 'sp_enemy_demon';
      if (isEnemySectId === 'tianjian' || isEnemySectId === 'xuanbing') return 'sp_enemy_sword';
      return 'sp_enemy_boss';
    }
    if (isElder) return 'sp_elder';
    const map = {
      sword: 'sp_sword',
      body: 'sp_body',
      demon: 'sp_demon',
      spell: 'sp_spell',
      alchemy: 'sp_alchemy',
      array: 'sp_array',
      beast: 'sp_beast'
    };
    return map[pathId] || 'sp_sword';
  }

  // 1. Persistent Sect & Master Renaming + Clean Reset
  proto.initV13RunFields = function (run) {
    if (this.meta) {
      if (!this.meta.customSectName) this.meta.customSectName = (run && run.sectName) || '青云宗';
      if (!this.meta.customMasterName) this.meta.customMasterName = '掌门';
    }
    if (!run) return;
    // Align named sect NPCs' cultPath with their sect's signature path so visuals match lore
    if (DATA.SECT_CULT_PATHS && Array.isArray(run.worldNpcs)) {
      for (const n of run.worldNpcs) {
        if (n && n.sectId && DATA.SECT_CULT_PATHS[n.sectId] && !n._v13PathSynced) {
          n.cultPath = DATA.SECT_CULT_PATHS[n.sectId].cultPath;
          n._v13PathSynced = true;
        }
      }
    }
    if (this.meta && this.meta.customSectName) run.sectName = this.meta.customSectName;
    if (run.master && this.meta && this.meta.customMasterName) {
      run.master.name = run.master.name && run.master.name !== '掌门'
        ? run.master.name
        : this.meta.customMasterName;
    }
    this.ensureV13CasualtyFields(run);
  };

  proto.initV12RunFields = function (run) {
    if (typeof origInitV12 === 'function') origInitV12.call(this, run);
    this.initV13RunFields(run);
  };

  proto.startNewRun = function (isInitial) {
    origStartNewRun.call(this, isInitial);
    this.initV13RunFields(this.run);
    if (this.meta && this.meta.customSectName) this.run.sectName = this.meta.customSectName;
    if (this.run.master && this.meta && this.meta.customMasterName) {
      this.run.master.name = this.meta.customMasterName;
    }
    this.save();
    this.emit();
  };

  proto.getMasterName = function () {
    return (this.run && this.run.master && this.run.master.name)
      || (this.meta && this.meta.customMasterName)
      || '掌门';
  };

  proto.renameSect = function (name) {
    const clean = (name || '').trim().slice(0, 14);
    if (!clean) return;
    if (this.meta) this.meta.customSectName = clean;
    origRenameSect.call(this, clean);
  };

  proto.renameSectAndMaster = function (sectName, masterName) {
    const sClean = (sectName || '').trim().slice(0, 14);
    const mClean = (masterName || '').trim().slice(0, 10);
    if (sClean) {
      if (this.meta) this.meta.customSectName = sClean;
      this.run.sectName = sClean;
    }
    if (mClean) {
      if (this.meta) this.meta.customMasterName = mClean;
      if (this.run && this.run.master) this.run.master.name = mClean;
    }
    this.save();
    this.emit();
    return { ok: true, sectName: this.run.sectName, masterName: this.getMasterName() };
  };

  proto.resetCleanSave = function () {
    try {
      if (global.localStorage) {
        global.localStorage.removeItem('sect_oa_save_v2');
        global.localStorage.removeItem('sect_oa_save_v1');
      }
    } catch (e) {}
    this.meta = {
      daoPoints: 0,
      lifeCount: 1,
      unlockedPerks: { roots: ['five_mixed'], constitutions: ['mortal'], territories: ['broken_temple'], heirlooms: ['none'] },
      selectedSetup: { root: 'five_mixed', constitution: 'mortal', territory: 'broken_temple', heirloom: 'none', heirloom2: 'none' },
      achievements: [],
      history: [],
      daoTree: {},
      codex: { constitutions: [], manuals: [], legends: [], artifactTiers: [] },
      ascensions: 0,
      ascendedTitles: [],
      lifetimeStats: { warsWon: 0, tourneys: 0, pillsCrafted: 0, forges: 0, storiesFinished: 0 },
      customSectName: '青云宗',
      customMasterName: '掌门'
    };
    this.startNewRun(false);
    return { ok: true, msg: '已重置为纯净第一世开局！' };
  };

  // 1b. 伤亡落盘核心：字段安全默认 / 负伤写入 / 自然恢复 / 战力折损 / 出征与参战限制
  proto.ensureV13CasualtyFields = function (run) {
    if (!run) return;
    if (!run.expeditionLocks || typeof run.expeditionLocks !== 'object') run.expeditionLocks = {};
    if (run.master) {
      if (typeof run.master.injuryTicks !== 'number' || run.master.injuryTicks < 0) run.master.injuryTicks = 0;
      if (!run.master.injuryLevel) run.master.injuryLevel = 'none';
      if (typeof run.master.injuryNote !== 'string') run.master.injuryNote = '';
      if (run.master.injuryTicks === 0) run.master.injuryLevel = 'none';
      else if (run.master.injuryLevel !== 'severe') run.master.injuryLevel = 'minor';
    }
    if (run.beast) {
      if (typeof run.beast.injuryTicks !== 'number' || run.beast.injuryTicks < 0) run.beast.injuryTicks = 0;
      if (!run.beast.injuryLevel) run.beast.injuryLevel = 'none';
      if (run.beast.injuryTicks === 0) run.beast.injuryLevel = 'none';
      else if (run.beast.injuryLevel !== 'severe') run.beast.injuryLevel = 'minor';
    }
    for (const d of (run.disciples || [])) {
      if (!d) continue;
      if (typeof d.injuryTicks !== 'number' || d.injuryTicks < 0) d.injuryTicks = 0;
      if (!d.injuryLevel) d.injuryLevel = 'none';
      if (typeof d.injuryNote !== 'string') d.injuryNote = '';
      if (d.injuryTicks === 0) d.injuryLevel = 'none';
      else if (d.injuryLevel !== 'severe') d.injuryLevel = 'minor';
    }
  };

  proto.isDiscipleInjured = function (d) {
    return !!(d && d.injuryTicks > 0);
  };

  proto.isMasterInjured = function () {
    const m = this.run && this.run.master;
    return !!(m && m.injuryTicks > 0);
  };

  proto.getInjuryInfo = function (x) {
    const lv = injuryLevelOf(x);
    return {
      level: lv,
      ticks: lv === 'none' ? 0 : (x.injuryTicks || 0),
      label: injuryLabelOf(x),
      powerMult: lv === 'severe' ? V13_CAS.SEVERE_POWER : (lv === 'minor' ? V13_CAS.MINOR_POWER : 1),
      note: (x && x.injuryNote) || ''
    };
  };

  proto.getDiscipleInjuryInfo = function (d) { return this.getInjuryInfo(d); };
  proto.getMasterInjuryInfo = function () { return this.getInjuryInfo(this.run && this.run.master); };

  proto.getExpeditionLock = function (targetId) {
    const locks = (this.run && this.run.expeditionLocks) || {};
    return locks[targetId] || 0;
  };

  // 负伤写入：只加状态、扣修为，绝不删除角色，避免一次战斗清空存档
  proto.inflictV13Injury = function (target, level, note) {
    if (!target) return;
    const prevTicks = target.injuryTicks > 0 ? target.injuryTicks : 0;
    const prevLevel = injuryLevelOf(target);
    const newLevel = (prevLevel === 'severe' || level === 'severe') ? 'severe' : 'minor';
    const ticks = newLevel === 'severe' ? V13_CAS.SEVERE_TICKS : V13_CAS.MINOR_TICKS;
    target.injuryLevel = newLevel;
    target.injuryTicks = Math.max(prevTicks, ticks);
    target.injuryNote = note || '';
    target.injuryTickSet = this.run ? this.run.tick : 0;
  };

  proto.inflictDiscipleWarInjury = function (d, level, note) {
    if (!d) return;
    this.inflictV13Injury(d, level, note);
    const keep = level === 'severe' ? V13_CAS.SEVERE_EXP_KEEP : V13_CAS.MINOR_EXP_KEEP;
    d.exp = Math.max(0, Math.round((d.exp || 0) * keep));
    if (d.job === 'marching' || d.job === 'mining') d.job = 'cultivate';
    d.lastNote = `${note}，${injuryLabelOf(d)}未愈（余 ${d.injuryTicks} 旬不可出征）。`;
    d.injuryNote = `${note}，${injuryLabelOf(d)}未愈（余 ${d.injuryTicks} 旬不可出征）。`;
  };

  proto.inflictMasterWarInjury = function (level, note) {
    const m = this.run && this.run.master;
    if (!m) return;
    this.inflictV13Injury(m, level, note);
    const keep = level === 'severe' ? V13_CAS.SEVERE_EXP_KEEP : V13_CAS.MINOR_EXP_KEEP;
    m.exp = Math.max(0, Math.round((m.exp || 0) * keep));
    m.injuryNote = `${note}，${injuryLabelOf(m)}未愈（余 ${m.injuryTicks} 旬不可亲征）。`;
  };

  // 自然恢复：随 tick 递减，归零即痊愈
  proto.tickV13Recovery = function () {
    const r = this.run;
    if (!r) return;
    const heal = (x, name, isMaster) => {
      if (!x || !(x.injuryTicks > 0) || x.injuryTickSet === r.tick) return;
      x.injuryTicks -= 1;
      if (x.injuryTicks <= 0) {
        x.injuryTicks = 0;
        x.injuryLevel = 'none';
        x.injuryNote = '';
        if (!isMaster) {
          x.lastNote = '伤势痊愈，已重返岗位。';
        } else {
          x.injuryNote = '';
        }
        this.postMessage('sect', { type: 'system', text: `【伤愈】「${name}」伤势痊愈，已可重新出征。` });
      }
    };
    for (const d of (r.disciples || [])) heal(d, d.name, false);
    if (r.master) heal(r.master, this.getMasterName(), true);
    if (r.beast) heal(r.beast, '护山灵兽', false);
  };

  proto.tickV13ExpeditionLocks = function () {
    const r = this.run;
    if (!r || !r.expeditionLocks) return;
    for (const k of Object.keys(r.expeditionLocks)) {
      r.expeditionLocks[k] -= 1;
      if (r.expeditionLocks[k] <= 0) delete r.expeditionLocks[k];
    }
  };

  // 战力折损（可见）
  proto.getDisciplePower = function (d) {
    let pwr = origGetDisciplePower.call(this, d);
    const lv = injuryLevelOf(d);
    if (lv !== 'none') {
      pwr = Math.max(1, Math.round(pwr * (lv === 'severe' ? V13_CAS.SEVERE_POWER : V13_CAS.MINOR_POWER)));
    }
    return pwr;
  };

  proto.getMasterPower = function () {
    let pwr = origGetMasterPower.call(this);
    const lv = injuryLevelOf(this.run && this.run.master);
    if (lv !== 'none') {
      pwr = Math.max(1, Math.round(pwr * (lv === 'severe' ? V13_CAS.SEVERE_POWER : V13_CAS.MINOR_POWER)));
    }
    return pwr;
  };

  // 出征限制：重伤/轻伤弟子与掌门不可出征；刚战败/撤退的目标有冷却
  proto.dispatchMarch = function (opts) {
    const r = this.run;
    if (!r) return origDispatchMarch.call(this, opts);
    this.ensureV13CasualtyFields(r);
    opts = opts || {};
    const targetName = (opts.kind === 'mine' || opts.kind === 'occupy_mine')
      ? ((DATA.WORLD_MAP.mines || []).find(x => x.id === opts.targetId) || {}).name || opts.targetId
      : ((r.sects || []).find(s => s.id === opts.targetId) || {}).name || opts.targetId;

    const lock = this.getExpeditionLock(opts.targetId);
    if (lock > 0) {
      return { ok: false, msg: `「${targetName}」方向我军新挫未稳，须休整 ${lock} 旬后方可再次出兵。` };
    }
    if (opts.includeMaster && this.isMasterInjured()) {
      const mi = this.getMasterInjuryInfo();
      return { ok: false, msg: `掌门${mi.label}未愈（余 ${mi.ticks} 旬），无法亲征；可改派弟子或待伤势痊愈。` };
    }
    const rawIds = Array.isArray(opts.memberIds) ? opts.memberIds : [];
    const healthyIds = [];
    const blockedNames = [];
    for (const id of rawIds) {
      const d = r.disciples.find(x => x.id === id);
      if (!d) continue;
      if (d.injuryTicks > 0) blockedNames.push(d.name);
      else healthyIds.push(id);
    }
    if (blockedNames.length) {
      if (!healthyIds.length && !opts.includeMaster) {
        return { ok: false, msg: `所选弟子皆负伤未愈（${blockedNames.join('、')}），无法出征。` };
      }
      this.postMessage('diplomacy', {
        type: 'system',
        text: `【点兵】${blockedNames.join('、')} 负伤未愈，本次留山疗伤，不随军出征。`
      });
    }
    return origDispatchMarch.call(this, Object.assign({}, opts, { memberIds: healthyIds }));
  };

  proto.dispatchExpedition = function (dungeonId, memberIds) {
    const r = this.run;
    if (r && Array.isArray(memberIds)) {
      this.ensureV13CasualtyFields(r);
      const hurt = memberIds
        .map(id => r.disciples.find(x => x.id === id))
        .filter(d => d && d.injuryTicks > 0);
      if (hurt.length) {
        return { ok: false, msg: `${hurt.map(d => d.name).join('、')} 负伤未愈，无法前往秘境探险。` };
      }
    }
    return origDispatchExpedition.call(this, dungeonId, memberIds);
  };

  // 外交面板直接发起的攻伐同样受冷却约束
  proto.diplomacyAction = function (sectId, action) {
    const r = this.run;
    if (r && (action === 'attack' || action === 'demand_vassal')) {
      this.ensureV13CasualtyFields(r);
      const lock = this.getExpeditionLock(sectId);
      if (lock > 0) {
        const sect = (r.sects || []).find(s => s.id === sectId);
        return { ok: false, msg: `「${sect ? sect.name : sectId}」方向我军新挫未稳，须休整 ${lock} 旬后方可再次出兵。` };
      }
    }
    return origDiplomacyAction.call(this, sectId, action);
  };

  // 2. Full-Roster Unit-Based Sect War (All combatants on field until full wipeout)
  proto.buildWarRosters = function (w, sectId, kind, fugitive, marchOpts) {
    const r = this.run;
    this.ensureV13CasualtyFields(r);
    const sect = (r.sects || []).find(s => s.id === sectId);
    const pending = this._pendingMarchArrival;
    const wantMaster = kind === 'defend' || (kind !== 'mine_defend' && (!marchOpts || (pending && pending.includeMaster !== false) || (marchOpts.includeMaster === true)));
    const masterHurt = this.isMasterInjured();
    const includeMaster = wantMaster && !masterHurt;
    let droppedPower = 0;
    const benched = [];
    if (wantMaster && masterHurt) {
      droppedPower += this.getMasterPower();
      benched.push(`${this.getMasterName()}（${injuryLabelOf(r.master)}）`);
    }

    // Build LEFT units (Master + dispatched/home disciples + Beast + Guest/Ally)
    const leftUnits = [];
    if (includeMaster) {
      const mPwr = Math.max(20, this.getMasterPower());
      leftUnits.push({
        id: 'master',
        side: 'left',
        isMaster: true,
        name: this.getMasterName(),
        roleLabel: '宗主',
        cultPath: (r.master && r.master.cultPath) || 'sword',
        spriteKey: 'sp_master',
        portraitSrc: DATA.ASSETS.master,
        rawPower: mPwr
      });
    }

    let poolDiscs = [];
    if (kind === 'mine_defend') {
      const mine = (r.publicMines || []).find(m => m.id === w.mineId);
      const garrisonIds = marchOpts && Array.isArray(marchOpts.memberIds)
        ? marchOpts.memberIds
        : ((mine && mine.garrisonIds) || []);
      poolDiscs = garrisonIds.map(id => r.disciples.find(d => d.id === id)).filter(Boolean);
    } else if (marchOpts && Array.isArray(marchOpts.memberIds) && marchOpts.memberIds.length) {
      poolDiscs = marchOpts.memberIds.map(id => r.disciples.find(d => d.id === id)).filter(Boolean);
    } else {
      poolDiscs = r.disciples.filter(d => d.job !== 'expedition' && d.job !== 'marching' && d.job !== 'spy');
    }
    const hurtDiscs = poolDiscs.filter(d => d.injuryTicks > 0);
    if (hurtDiscs.length) {
      droppedPower += hurtDiscs.reduce((s, d) => s + this.getDisciplePower(d), 0);
      for (const d of hurtDiscs) benched.push(`${d.name}（${injuryLabelOf(d)}）`);
      poolDiscs = poolDiscs.filter(d => !(d.injuryTicks > 0));
    }
    poolDiscs = poolDiscs.slice().sort((a, b) => this.getDisciplePower(b) - this.getDisciplePower(a));

    for (const d of poolDiscs) {
      const pwr = Math.max(12, this.getDisciplePower(d));
      leftUnits.push({
        id: d.id,
        side: 'left',
        isMaster: false,
        name: d.name,
        roleLabel: (DATA.RANKS[d.rank] && DATA.RANKS[d.rank].name) || '弟子',
        cultPath: d.cultPath || 'sword',
        spriteKey: spriteKeyForUnit(d.cultPath || 'sword', false, d.rank === 'elder', false),
        portraitSrc: this.portraitOf(d),
        rawPower: pwr
      });
    }

    if (kind === 'defend' && r.beast && r.beast.hatched) {
      const bDef = typeof this.getBeastDef === 'function' ? this.getBeastDef(r.beast.id) : null;
      const bStage = r.beast.stage || 1;
      if (r.beast.injuryTicks > 0) {
        if (bDef) droppedPower += bDef.basePower * bStage;
        benched.push(`护山灵兽（${injuryLabelOf(r.beast)}）`);
      } else {
        const bPwr = Math.max(80, Math.round((w.myPower || 300) * 0.22 + bStage * 90));
        leftUnits.push({
          id: 'beast',
          side: 'left',
          isBeast: true,
          name: bDef ? bDef.name : '护山灵兽',
          roleLabel: `${bStage}阶灵兽`,
          cultPath: 'beast',
          spriteKey: 'sp_beast',
          portraitSrc: DATA.ASSETS.scenes.beast || DATA.ASSETS.master,
          rawPower: bPwr
        });
      }
    }

    if (pending && pending.allySectId) {
      const ally = r.sects.find(s => s.id === pending.allySectId);
      if (ally) {
        leftUnits.push({
          id: 'ally_flank',
          side: 'left',
          name: `${ally.name}援军`,
          roleLabel: '盟宗奇兵',
          cultPath: (DATA.SECT_CULT_PATHS && DATA.SECT_CULT_PATHS[ally.id]?.cultPath) || 'sword',
          spriteKey: 'sp_sword',
          portraitSrc: DATA.ASSETS.sects[ally.id] || DATA.ASSETS.npc,
          rawPower: Math.max(120, Math.round((w.myPower || 300) * 0.26))
        });
      }
    }

    if (w.guestAllyUnit) {
      leftUnits.push(w.guestAllyUnit);
    }

    if (leftUnits.length === 0) {
      leftUnits.push({
        id: 'guard_fallback',
        side: 'left',
        name: '护山弟子',
        roleLabel: '守门人',
        cultPath: 'sword',
        spriteKey: 'sp_sword',
        portraitSrc: DATA.ASSETS.portraits[0],
        rawPower: Math.max(60, w.myPower || 100)
      });
    }

    // Scale left units to exact effective squadPower / homePower (so ambush/flank/guest bonuses hold!)
    // 负伤者已剔除，其战力同步从参战总战力中扣除，避免"剔除伤员却白得全额战力"。
    const rawLeftSum = Math.max(1, leftUnits.reduce((s, u) => s + u.rawPower, 0));
    const baseTotal = w.myPower || rawLeftSum;
    const targetLeftTotal = Math.max(120, Math.round(Math.max(0, baseTotal - droppedPower)));
    w.benchedNames = benched;
    w.droppedPower = droppedPower;
    const defShieldPerUnit = kind === 'defend' ? Math.round((r.arrayHp || 100) * 0.85 / leftUnits.length) : 0;
    for (const u of leftUnits) {
      const scaled = Math.max(40, Math.round(targetLeftTotal * (u.rawPower / rawLeftSum)));
      u.maxHp = Math.round(scaled * 2.2 + 80);
      u.hp = u.maxHp;
      u.atk = Math.max(16, Math.round(scaled * 0.42 + 12));
      u.shield = defShieldPerUnit;
      u.alive = true;
    }

    // Build RIGHT units using actual named Sect Master + Rival Sect Prodigies + Elders
    const rightUnits = [];
    const sectCfg = (DATA.SECT_CULT_PATHS && DATA.SECT_CULT_PATHS[sectId]) || { cultPath: 'sword', roleTitle: '护法' };
    const sectPort = DATA.ASSETS.sects[sectId] || DATA.ASSETS.npc;
    const realMaster = (r.worldNpcs || []).find(n => n.sectId === sectId && n.role === 'master' && n.alive);
    const realProdigies = (r.worldNpcs || [])
      .filter(n => n.sectId === sectId && n.role === 'prodigy' && n.alive && !n.recruited)
      .slice(0, 4);

    if (kind === 'fugitive' && fugitive) {
      rightUnits.push({
        id: 'fug_boss',
        side: 'right',
        isBoss: true,
        name: fugitive.name,
        roleLabel: '叛逃宿敌',
        cultPath: 'demon',
        spriteKey: 'sp_enemy_demon',
        portraitSrc: DATA.ASSETS.portraits[2],
        rawWeight: 1.6
      });
    } else if (realMaster) {
      rightUnits.push({
        id: realMaster.id,
        side: 'right',
        isBoss: true,
        name: realMaster.name,
        roleLabel: realMaster.roleTitle || '敌宗宗主',
        cultPath: realMaster.cultPath || sectCfg.cultPath,
        spriteKey: spriteKeyForUnit(realMaster.cultPath || sectCfg.cultPath, false, false, true, sectId),
        portraitSrc: this.getNpcPortrait(realMaster),
        rawWeight: 1.8
      });
    } else {
      rightUnits.push({
        id: 'enemy_boss',
        side: 'right',
        isBoss: true,
        name: sect ? `${sect.name}主` : w.enemyName,
        roleLabel: '敌宗首脑',
        cultPath: sectCfg.cultPath,
        spriteKey: spriteKeyForUnit(sectCfg.cultPath, false, false, true, sectId),
        portraitSrc: sectPort,
        rawWeight: 1.8
      });
    }

    for (const np of realProdigies) {
      rightUnits.push({
        id: np.id,
        side: 'right',
        name: np.name,
        roleLabel: np.roleTitle || sectCfg.roleTitle,
        cultPath: np.cultPath || sectCfg.cultPath,
        spriteKey: spriteKeyForUnit(np.cultPath || sectCfg.cultPath, false, false, false, sectId),
        portraitSrc: this.getNpcPortrait(np),
        rawWeight: 1.15
      });
    }

    // Pad rival sect formation to at least 4-6 combatants with sect-themed defenders
    const altPaths = [sectCfg.cultPath, sectId === 'xuesha' || sectId === 'heifeng' ? 'demon' : 'array', 'spell', 'body'];
    const guardNames = ['护山长老', '执法执事', '真传剑卫', '内门精锐'];
    let padIdx = 0;
    while (rightUnits.length < Math.min(6, Math.max(4, leftUnits.length))) {
      const gp = altPaths[padIdx % altPaths.length];
      rightUnits.push({
        id: `enemy_guard_${padIdx}`,
        side: 'right',
        name: `${sect ? sect.name.slice(0, 2) : ''}${guardNames[padIdx % guardNames.length]}`,
        roleLabel: '敌宗精锐',
        cultPath: gp,
        spriteKey: spriteKeyForUnit(gp, false, padIdx === 0, false, sectId),
        portraitSrc: sectPort,
        rawWeight: 0.78
      });
      padIdx++;
    }

    const totalRightHp = Math.max(180, w.enemyMaxHp || 500);
    const totalRWeight = Math.max(1, rightUnits.reduce((s, u) => s + u.rawWeight, 0));
    for (const u of rightUnits) {
      const share = u.rawWeight / totalRWeight;
      u.maxHp = Math.max(55, Math.round(totalRightHp * share * 2.15));
      u.hp = u.maxHp;
      u.atk = Math.max(14, Math.round(totalRightHp * share * 0.38 + 10));
      u.shield = 0;
      u.alive = true;
    }

    w.leftUnits = leftUnits;
    w.rightUnits = rightUnits;
    w.enemyMaxHp = rightUnits.reduce((s, u) => s + u.maxHp, 0);
    w.enemyHp = w.enemyMaxHp;
    w.leftMaxHp = leftUnits.reduce((s, u) => s + u.maxHp, 0);
    w.leftHp = w.leftMaxHp;
    w.isFullRosterV13 = true;
    w.squadPower = targetLeftTotal;
    w.ultCooldown = 0;
    w.eventSeq = 0;
    w.fugitiveId = fugitive ? fugitive.id : null;
    w.lastEvents = [];
    w.includeMaster = includeMaster;
  };

  proto.startWar = function (sectId, kind, fugitive, marchOpts) {
    const isMineDefense = kind === 'mine_defend';
    // 直接（未经行军）发起的攻伐受"新挫未稳"冷却限制；行军抵达的攻伐由 dispatchMarch 把关
    if (this.run && kind === 'attack' && !marchOpts) {
      this.ensureV13CasualtyFields(this.run);
      const lock = this.getExpeditionLock(sectId);
      if (lock > 0) {
        const sect = (this.run.sects || []).find(s => s.id === sectId);
        this.postMessage('diplomacy', {
          type: 'system',
          text: `【按兵不动】「${sect ? sect.name : sectId}」方向我军新挫未稳，须休整 ${lock} 旬后方可再次出兵。`
        });
        this.save();
        this.emit();
        return { ok: false, msg: `该方向须休整 ${lock} 旬后方可再次出兵。` };
      }
    }

    // Capture guestAlly before v7 startWar clears it so we can place them physically on the battlefield!
    const guest = (this.run.worldNpcs || []).find(n => n.alive && n.guestAlly);
    const guestAllyBefore = guest ? guest.guestAlly : false;
    let guestUnit = null;
    if (guest && !isMineDefense) {
      guestUnit = {
        id: guest.id,
        side: 'left',
        name: `${guest.name}(客卿)`,
        roleLabel: guest.roleTitle || '客卿大能',
        cultPath: guest.cultPath || 'sword',
        spriteKey: spriteKeyForUnit(guest.cultPath || 'sword', false, true, false),
        portraitSrc: this.getNpcPortrait(guest),
        rawPower: Math.max(180, this.getNpcPower(guest))
      };
    }

    origStartWar.call(this, sectId, kind, fugitive, marchOpts);
    const w = this.run.activeWar;
    if (!w) return;
    if (isMineDefense) {
      if (guest) guest.guestAlly = guestAllyBefore;
      const enemySect = (this.run.sects || []).find(s => s.id === sectId);
      const mine = (this.run.publicMines || []).find(m => m.id === (marchOpts && marchOpts.mineId));
      const mineDef = (DATA.WORLD_MAP.mines || []).find(m => m.id === (marchOpts && marchOpts.mineId));
      const raidPower = marchOpts && marchOpts.enemyPower > 0
        ? Math.round(marchOpts.enemyPower)
        : Math.max(100, Math.round((enemySect ? enemySect.power : 500) * 0.34));
      w.enemyMaxHp = raidPower;
      w.enemyHp = raidPower;
      w.myPower = Math.max(1, Math.round((marchOpts && marchOpts.squadPower) || w.myPower));
      w.mineId = mine ? mine.id : (marchOpts && marchOpts.mineId);
      w.mineName = mineDef ? mineDef.name : w.mineId;
      delete w.marchMemberIds;
    }
    if (guestUnit) w.guestAllyUnit = guestUnit;
    this.buildWarRosters(w, sectId, kind, fugitive, marchOpts);
    this._pendingMarchArrival = null;

    w.logs = [isMineDefense
      ? `【灵矿告急】「${w.enemyName}」突袭【${w.mineName}】，我方 ${w.leftUnits.length} 名驻守弟子（战力 ${w.squadPower}）列阵迎战 ${w.rightUnits.length} 名来犯者！`
      : `战鼓震天！我方 ${w.leftUnits.length} 人（战力 ${w.squadPower}）布阵迎战「${w.enemyName}」 ${w.rightUnits.length} 名强者！`];
    if (Array.isArray(w.benchedNames) && w.benchedNames.length) {
      w.logs.push(`【伤员留山】${w.benchedNames.join('、')} 负伤未愈，本次无法上阵（参战战力已扣除 ${w.droppedPower || 0}）。`);
    }
    w.logs.push(isMineDefense
      ? '【军令】守矿伤亡真实落盘；失守或撤退将交出灵矿、遗弃物资并令守军忠诚下滑，但山门与护山大阵不受影响。'
      : '【军令】此战落败或撤退皆有真实代价：阵亡者重伤 6 旬不可出征、赔偿行军物资、门人忠诚下滑，且短期内无法对同一目标再次出兵。');
    this.save();
    this.emit();
  };

  proto.startMineDefense = function (sectId, mineId) {
    const r = this.run;
    if (!r || r.ended || r.activeWar) return { ok: false, msg: '当前另有战事，无法开启守矿战。' };
    const sect = (r.sects || []).find(s => s.id === sectId);
    const mine = (r.publicMines || []).find(m => m.id === mineId && m.owner === 'home');
    const mineDef = (DATA.WORLD_MAP.mines || []).find(m => m.id === mineId);
    if (!sect || !mine || !mineDef) return { ok: false, msg: '灵矿或来犯宗门状态已变化。' };

    this.ensureV13CasualtyFields(r);
    this.syncMineGarrisons();
    const memberIds = (mine.garrisonIds || []).filter(id => {
      const d = r.disciples.find(x => x.id === id);
      return d && !(d.injuryTicks > 0);
    });
    if (!memberIds.length) {
      mine.owner = sectId;
      mine.garrisonIds = [];
      mine.garrisonPower = Math.max(mineDef.defPower, Math.round(sect.power * 0.32));
      this.postMessage('diplomacy', {
        type: 'system',
        text: `【灵矿失守】我宗在【${mineDef.name}】已无健康守军，「${sect.name}」未经交战占据矿场；山门与护山大阵不受影响。`
      });
      this.save();
      this.emit();
      return { ok: true, resolved: true };
    }

    const squadPower = memberIds.reduce((sum, id) => {
      const d = r.disciples.find(x => x.id === id);
      return sum + (d ? this.getDisciplePower(d) : 0);
    }, 0);
    this.startWar(sectId, 'mine_defend', null, {
      mineId,
      memberIds,
      squadPower,
      enemyPower: Math.max(100, Math.round(sect.power * 0.34))
    });
    return { ok: !!(r.activeWar && r.activeWar.kind === 'mine_defend') };
  };

  // 2b. 战后结算：把 roster 上每个我方单位的结局写回真实角色
  proto.settleV13WarCasualties = function (w, outcome) {
    const r = this.run;
    const report = { severe: [], minor: [], master: null, beast: null, guests: [] };
    if (!w || !Array.isArray(w.leftUnits) || !r) return report;
    if (w._v13Settled) return w.casualtyReport || report;
    w._v13Settled = true;
    this.ensureV13CasualtyFields(r);

    const srcLabel = w.kind === 'mine_defend'
      ? `守卫【${w.mineName || '公共灵矿'}】${outcome === 'retreat' ? '撤退' : (outcome === 'defeat' ? '失守' : '')}负伤`
      : (outcome === 'retreat'
        ? `攻打「${w.enemyName}」撤军负伤`
        : (outcome === 'defeat' ? `攻打「${w.enemyName}」失利负伤` : `「${w.enemyName}」之战负伤`));

    for (const u of w.leftUnits) {
      if (!u) continue;
      const fallen = u.alive === false || (u.hp || 0) <= 0;
      const hpRatio = u.maxHp > 0 ? Math.max(0, u.hp || 0) / u.maxHp : 0;
      const level = fallen ? 'severe' : (hpRatio < V13_CAS.MINOR_HP_RATIO ? 'minor' : null);
      if (!level) continue;

      if (u.isMaster) {
        if (!r.master) continue;
        this.inflictMasterWarInjury(level, srcLabel);
        report.master = { name: this.getMasterName(), level, ticks: r.master.injuryTicks };
        continue;
      }
      if (u.isBeast) {
        if (!r.beast) continue;
        this.inflictV13Injury(r.beast, level, `${srcLabel}，${level === 'severe' ? '重伤' : '轻伤'}未愈`);
        report.beast = { name: u.name, level, ticks: r.beast.injuryTicks };
        continue;
      }
      const d = r.disciples.find(x => x.id === u.id);
      if (!d) {
        // 客卿 / 盟宗援军 / 护山 fallback：非本宗存档角色，仅记录
        report.guests.push(u.name);
        continue;
      }
      this.inflictDiscipleWarInjury(d, level, srcLabel);
      if (level === 'severe') report.severe.push(d.name);
      else report.minor.push(d.name);
    }

    w.casualtyReport = report;
    try { this.syncMineGarrisons(); } catch (e) {}
    return report;
  };

  proto.describeV13Casualties = function (w) {
    const rep = (w && w.casualtyReport) || null;
    if (!rep) return '';
    const parts = [];
    if (rep.severe.length) parts.push(`重伤：${rep.severe.join('、')}`);
    if (rep.minor.length) parts.push(`轻伤：${rep.minor.join('、')}`);
    if (rep.master) parts.push(`${rep.master.name}（${rep.master.level === 'severe' ? '重伤' : '轻伤'}·余${rep.master.ticks}旬）`);
    if (rep.beast) parts.push(`${rep.beast.name}（${rep.beast.level === 'severe' ? '重伤' : '轻伤'}·余${rep.beast.ticks}旬）`);
    if (rep.guests.length) parts.push(`友军负伤退场：${rep.guests.join('、')}`);
    return parts.join('；');
  };

  // 进攻战败 / 主动撤退 / 夺矿失利的真实代价：行军物资 + 忠诚 + 出兵冷却
  proto.getV13WarParticipants = function (w) {
    if (!w) return [];
    if (Array.isArray(w.marchMemberIds) && w.marchMemberIds.length) return w.marchMemberIds.slice();
    return (w.leftUnits || [])
      .filter(u => u && !u.isMaster && !u.isBeast)
      .map(u => u.id);
  };

  proto.applyV13ExpeditionPenalty = function (targetId, mode, memberIds) {
    const r = this.run;
    if (!r) return null;
    this.ensureV13CasualtyFields(r);
    const cfg = mode === 'retreat'
      ? { rate: V13_CAS.RETREAT_STONE_RATE, min: V13_CAS.RETREAT_STONE_MIN, loyalty: V13_CAS.RETREAT_LOYALTY, lock: V13_CAS.RETREAT_LOCK }
      : (mode === 'mine'
        ? { rate: V13_CAS.MINE_STONE_RATE, min: V13_CAS.MINE_STONE_MIN, loyalty: V13_CAS.MINE_LOYALTY, lock: V13_CAS.MINE_FAIL_LOCK }
        : { rate: V13_CAS.DEFEAT_STONE_RATE, min: V13_CAS.DEFEAT_STONE_MIN, loyalty: V13_CAS.DEFEAT_LOYALTY, lock: V13_CAS.DEFEAT_LOCK });

    const stonesLost = Math.min(Math.max(0, r.stones || 0), Math.max(cfg.min, Math.round((r.stones || 0) * cfg.rate)));
    r.stones = Math.max(0, (r.stones || 0) - stonesLost);

    const names = [];
    for (const id of (memberIds || [])) {
      const d = r.disciples.find(x => x.id === id);
      if (!d) continue;
      d.loyalty = clamp((d.loyalty || 0) - cfg.loyalty, 15, 100);
      if (d.job === 'marching') d.job = 'cultivate';
      names.push(d.name);
    }

    if (targetId) r.expeditionLocks[targetId] = Math.max(r.expeditionLocks[targetId] || 0, cfg.lock);

    return { stonesLost, loyaltyLoss: cfg.loyalty, lockTicks: cfg.lock, names };
  };

  proto.settleV13MineDefenseLoss = function (w, outcome) {
    const r = this.run;
    if (!r || !w || w._v13MineLossSettled) return w && w._v13Penalty;
    w._v13MineLossSettled = true;
    this.settleV13WarCasualties(w, outcome);
    const pen = this.applyV13ExpeditionPenalty(w.mineId, outcome === 'retreat' ? 'retreat' : 'mine', this.getV13WarParticipants(w));
    w._v13Penalty = pen;
    const mine = (r.publicMines || []).find(m => m.id === w.mineId);
    const sect = (r.sects || []).find(s => s.id === w.sectId);
    const mineDef = (DATA.WORLD_MAP.mines || []).find(m => m.id === w.mineId);
    if (mine && sect) {
      mine.owner = sect.id;
      mine.garrisonIds = [];
      mine.garrisonPower = Math.max(mineDef ? mineDef.defPower : 300, Math.round(sect.power * 0.32));
    }
    w.mineLost = true;
    const casText = this.describeV13Casualties(w);
    const actionLabel = outcome === 'retreat' ? '主动撤矿' : '守矿战败';
    w.logs.push(`【${actionLabel}】我宗交出【${w.mineName}】：${casText ? casText + '；' : ''}遗弃物资 ${pen.stonesLost} 灵石，守军忠诚 -${pen.loyaltyLoss}，${pen.lockTicks} 旬内不得再夺此矿。山门与护山大阵不受影响。`);
    this.postMessage('diplomacy', {
      type: 'system',
      text: `【灵矿失守】「${w.enemyName}」占据【${w.mineName}】。${casText ? casText + '；' : ''}损失物资 ${pen.stonesLost} 灵石，${pen.lockTicks} 旬内不得再夺此矿；山门不受影响。`
    });
    return pen;
  };

  proto.selectV13WarTarget = function (targets) {
    return (targets || []).slice().sort((a, b) => {
      const aRatio = (a.hp || 0) / Math.max(1, a.maxHp || 1);
      const bRatio = (b.hp || 0) / Math.max(1, b.maxHp || 1);
      if (Math.abs(aRatio - bRatio) > 0.001) return aRatio - bRatio;
      return (a.hp || 0) - (b.hp || 0);
    })[0] || null;
  };

  proto.getAutoWarAction = function () {
    const r = this.run;
    const w = r && r.activeWar;
    if (!w || !w.isFullRosterV13 || w.finished) return null;
    const aliveLeft = w.leftUnits.filter(u => u.alive);
    const aliveRight = w.rightUnits.filter(u => u.alive);
    if (!aliveLeft.length || !aliveRight.length) return 'attack';
    const leftRatio = w.leftUnits.reduce((sum, u) => sum + Math.max(0, u.hp), 0) /
      Math.max(1, w.leftUnits.reduce((sum, u) => sum + u.maxHp, 0));
    const enemyRatio = w.rightUnits.reduce((sum, u) => sum + Math.max(0, u.hp), 0) /
      Math.max(1, w.rightUnits.reduce((sum, u) => sum + u.maxHp, 0));
    const canRetreat = w.kind === 'attack' || w.kind === 'mine_defend';
    if (canRetreat && leftRatio <= 0.24 && enemyRatio >= 0.35) return 'retreat';
    if ((r.talismans || 0) > 0 && aliveRight.length >= 2 && (enemyRatio > 0.55 || leftRatio < 0.5)) return 'talisman';
    const hasCritical = aliveLeft.some(u => u.hp / Math.max(1, u.maxHp) < 0.35);
    if ((leftRatio < 0.52 || hasCritical) && w.round % 3 !== 0) return 'guard';
    return w.ultCooldown <= 0 ? 'master_charge' : 'attack';
  };

  proto.finalizeV13WarVictory = function (w) {
    const r = this.run;
    if (!w || !r || w.finished) return;
    w.finished = true;
    w.won = true;
    r.yearStats.wars += 1;
    const lootStones = Math.max(90, Math.round((w.enemyMaxHp || 500) * 0.14));
    r.stones += lootStones;
    // 即使大捷，倒下/重创者同样落盘为重伤、轻伤
    this.settleV13WarCasualties(w, 'win');
    const sect = r.sects.find(s => s.id === w.sectId);
    if (w.kind === 'mine_defend') {
      if (sect) sect.power = Math.max(200, Math.round(sect.power * 0.72));
      w.logs.push(`【守矿大捷】驻守弟子全歼来犯者，保住【${w.mineName}】并缴获 ${lootStones} 灵石；健康守军继续留驻，伤员回山休养。`);
    } else if (sect && (w.kind === 'attack' || w.kind === 'rebel')) {
      sect.power = Math.max(150, Math.round(sect.power * 0.55));
      sect.relation = 'vassal';
      r.stats.vassalsGained += 1;
      w.logs.push(`【全歼敌阵！】我军击溃「${sect.name}」全员并迫使其归附！缴获灵石 ${lootStones}！`);
    } else {
      if (sect) sect.power = Math.max(200, Math.round(sect.power * 0.72));
      w.logs.push(`【守门大捷！】全歼来犯强敌，缴获战利品 ${lootStones} 灵石！`);
    }
    if (w.kind === 'attack' || w.kind === 'rebel') {
      const pool = DATA.MANUALS.filter(m => (m.grade || 2) >= 3 && (m.grade || 2) <= 4 && !r.manuals.includes(m.id));
      if (pool.length && Math.random() < 0.65 && typeof this.grantManualToSect === 'function') {
        this.grantManualToSect(pickRandom(pool).id, `攻破「${w.enemyName}」抄没藏经阁`);
      }
      if (r.forgeMaterials) r.forgeMaterials.starIron = (r.forgeMaterials.starIron || 0) + 2;
    }
    if (Array.isArray(w.marchMemberIds)) {
      for (const id of w.marchMemberIds) {
        const d = r.disciples.find(x => x.id === id);
        if (d && d.job === 'marching') d.job = 'cultivate';
      }
    }
    const winCasText = this.describeV13Casualties(w);
    if (winCasText) {
      w.logs.push(`【战损落盘】此战我方并非无损——${winCasText}。负伤者需留山疗伤，期满方可再战。`);
    }
    if (w.kind === 'fugitive') {
      if (w.fugitiveId && Array.isArray(r.fugitives)) {
        r.fugitives = r.fugitives.filter(f => f.id !== w.fugitiveId);
      }
      const activeFugIds = new Set((r.fugitives || []).map(f => f.id));
      for (const art of (r.artifacts || [])) {
        if (art.stolenBy && (art.stolenBy === w.fugitiveId || !activeFugIds.has(art.stolenBy))) {
          art.stolenBy = null;
          this.postMessage('sect', { type: 'system', text: `【失物归赵】击败叛徒成功夺回被盗神兵【${art.name}】！` });
        }
      }
    }
    if (this.meta && this.meta.lifetimeStats) this.meta.lifetimeStats.warsWon += 1;
    if (Array.isArray(r.worldChronicle)) {
      r.worldChronicle.unshift({ date: `第${this.currentYear()}年`, text: w.logs[w.logs.length - 1] });
      if (r.worldChronicle.length > 24) r.worldChronicle.length = 24;
    }
    this.postMessage('diplomacy', { type: 'system', text: w.logs[w.logs.length - 1] });
    this.checkGoals();
    if (typeof this.syncCodexAndAchievements === 'function') this.syncCodexAndAchievements();
  };

  proto.warAction = function (cmd) {
    const w = this.run.activeWar;
    if (!w || !w.isFullRosterV13) {
      return origWarAction.call(this, cmd);
    }
    if (w.finished) return;
    const r = this.run;

    // Surrender (defend only)
    if (cmd === 'surrender' && w.kind === 'defend') {
      return origWarAction.call(this, cmd);
    }

    // Retreat is available to expeditions and mine garrisons, never rebel or fugitive gate battles.
    if (cmd === 'retreat' && (w.kind === 'attack' || w.kind === 'mine_defend')) {
      w.finished = true;
      w.won = false;
      w.retreated = true;
      w.lastEvents = [];
      if (w.kind === 'mine_defend') {
        this.settleV13MineDefenseLoss(w, 'retreat');
        this.save();
        this.emit();
        return;
      }
      this.settleV13WarCasualties(w, 'retreat');
      const pen = this.applyV13ExpeditionPenalty(w.sectId, 'retreat', this.getV13WarParticipants(w));
      w._v13Penalty = pen;
      const casText = this.describeV13Casualties(w);
      w.logs.push(`【鸣金收兵】我方自「${w.enemyName}」阵前撤退：并非无损——${casText ? casText + '；' : ''}遗弃行军物资 ${pen.stonesLost} 灵石，随军门人忠诚 -${pen.loyaltyLoss}，且 ${pen.lockTicks} 旬内无法再对该宗出兵。`);
      this.postMessage('diplomacy', {
        type: 'system',
        text: `【撤军休整】攻打「${w.enemyName}」未果撤军：${casText ? casText + '；' : ''}损失物资 ${pen.stonesLost} 灵石，${pen.lockTicks} 旬内不得再犯。`
      });
      this.save();
      this.emit();
      return;
    }

    const events = [];
    const aliveLeft = () => w.leftUnits.filter(u => u.alive);
    const aliveRight = () => w.rightUnits.filter(u => u.alive);

    if (cmd === 'talisman') {
      if ((r.talismans || 0) <= 0) return;
      r.talismans -= 1;
      const actor = aliveLeft()[0] || w.leftUnits[0];
      let kills = 0;
      for (const tgt of aliveRight()) {
        const dmg = Math.max(120, Math.round(tgt.maxHp * 0.42 + (w.squadPower * 0.14)));
        tgt.hp = Math.max(0, tgt.hp - dmg);
        const killed = tgt.hp <= 0;
        if (killed) { tgt.alive = false; kills++; }
        events.push({
          side: 'left', actorId: actor.id, targetId: tgt.id,
          actorName: actor.name, targetName: tgt.name,
          cultPath: 'spell', isUlt: true, isTalisman: true, dmg, killed
        });
      }
      w.logs.push(`【九霄神雷符！】天雷遍落敌阵，轰杀 ${kills} 名强敌并重创全军！`);
    } else {
      const isBurst = cmd === 'master_charge' || cmd === 'ult_burst';
      const isGuard = cmd === 'guard';
      if (isBurst && w.ultCooldown > 0) {
        w.logs.push(`绝学尚在调息（剩余 ${w.ultCooldown} 回合），本回合改为结阵齐攻！`);
      }
      const useBurst = isBurst && w.ultCooldown <= 0;
      if (useBurst) w.ultCooldown = 2;
      else if (w.ultCooldown > 0) w.ultCooldown -= 1;

      if (isGuard) {
        for (const u of aliveLeft()) {
          const heal = Math.round(u.maxHp * 0.12);
          u.hp = Math.min(u.maxHp, u.hp + heal);
          u.shield = (u.shield || 0) + Math.round(u.maxHp * 0.18);
        }
        w.logs.push(`第 ${w.round} 回合：【稳阵护体】我方全军回复 12% 气血并凝起灵盾！`);
      }

      // 1. Every living LEFT unit attacks a living RIGHT unit with its own cultPath
      const dmgMult = useBurst ? 1.42 : (isGuard ? 0.65 : 1.0);
      for (const actor of aliveLeft()) {
        const targets = aliveRight();
        if (!targets.length) break;
        const tgt = this.selectV13WarTarget(targets);
        const variance = 0.88 + Math.random() * 0.24;
        const isUlt = useBurst || actor.isMaster && (w.round % 2 === 1);
        const dmg = Math.max(12, Math.round(actor.atk * dmgMult * variance));
        tgt.hp = Math.max(0, tgt.hp - dmg);
        const killed = tgt.hp <= 0;
        if (killed) tgt.alive = false;
        events.push({
          side: 'left', actorId: actor.id, targetId: tgt.id,
          actorName: actor.name, targetName: tgt.name,
          cultPath: actor.cultPath || 'sword', isUlt, dmg, killed
        });
      }

      // 2. Every surviving RIGHT unit counterattacks a living LEFT unit
      const incomingMult = isGuard ? 0.55 : (w.kind === 'attack' ? 1.06 : 0.92);
      for (const actor of aliveRight()) {
        const targets = aliveLeft();
        if (!targets.length) break;
        const tgt = this.selectV13WarTarget(targets);
        const variance = 0.86 + Math.random() * 0.26;
        let dmg = Math.max(10, Math.round(actor.atk * incomingMult * variance));
        if (tgt.shield > 0) {
          const absorbed = Math.min(tgt.shield, dmg);
          tgt.shield -= absorbed;
          dmg -= absorbed;
        }
        tgt.hp = Math.max(0, tgt.hp - dmg);
        const killed = tgt.hp <= 0;
        if (killed) tgt.alive = false;
        events.push({
          side: 'right', actorId: actor.id, targetId: tgt.id,
          actorName: actor.name, targetName: tgt.name,
          cultPath: actor.cultPath || 'demon', isUlt: !!actor.isBoss && (w.round % 2 === 0), dmg, killed
        });
      }

      const leftKills = events.filter(e => e.side === 'left' && e.killed).map(e => e.targetName);
      const rightKills = events.filter(e => e.side === 'right' && e.killed).map(e => e.targetName);
      const totLeftDmg = events.filter(e => e.side === 'left').reduce((s, e) => s + e.dmg, 0);
      w.logs.push(`第 ${w.round} 回合：我军齐出造成 ${totLeftDmg} 伤害${leftKills.length ? `，斩落【${leftKills.join('、')}】` : ''}！${rightKills.length ? ` 我方【${rightKills.join('、')}】力竭退阵。` : ''}`);
      w.round += 1;
    }

    w.eventSeq = (w.eventSeq || 0) + 1;
    w.lastEvents = events;
    w.enemyHp = w.rightUnits.reduce((s, u) => s + Math.max(0, u.hp), 0);
    w.leftHp = w.leftUnits.reduce((s, u) => s + Math.max(0, u.hp), 0);

    // Sync home arrayHp ONLY on home defense war!
    if (w.kind === 'defend' || w.kind === 'rebel') {
      const ratio = w.leftHp / Math.max(1, w.leftMaxHp);
      r.arrayHp = Math.max(w.leftUnits.some(u => u.alive) ? 1 : 0, Math.round(r.arrayMaxHp * ratio));
    }

    if (w.logs.length > 24) w.logs.splice(0, w.logs.length - 24);

    // Full elimination win/loss checks
    if (aliveRight().length === 0) {
      this.finalizeV13WarVictory(w);
    } else if (aliveLeft().length === 0) {
      w.finished = true;
      w.won = false;
      // 无论哪一类战争，我方伤亡都必须落盘
      this.settleV13WarCasualties(w, 'defeat');
      if (w.kind === 'attack') {
        // Expedition defeat: squad withdraws battered, NO home array wipeout / Game Over,
        // but casualties + supplies + loyalty + re-attack lock are real.
        const pen = this.applyV13ExpeditionPenalty(w.sectId, 'defeat', this.getV13WarParticipants(w));
        w._v13Penalty = pen;
        const casText = this.describeV13Casualties(w);
        w.logs.push(`【远征战败】远征队伍全员力竭，狼狈逃回山门：${casText ? casText + '；' : ''}遗弃行军物资 ${pen.stonesLost} 灵石，随军门人忠诚 -${pen.loyaltyLoss}，${pen.lockTicks} 旬内无法再对该宗出兵（宗门护山大阵完好）。`);
        this.postMessage('diplomacy', {
          type: 'system',
          text: `【远征失利】攻打「${w.enemyName}」遭全线击溃：${casText ? casText + '；' : ''}损失物资 ${pen.stonesLost} 灵石，${pen.lockTicks} 旬内不得再犯。`
        });
      } else if (w.kind === 'mine_defend') {
        this.settleV13MineDefenseLoss(w, 'defeat');
      } else {
        r.arrayHp = 0;
        this.endRun(`守军全数力竭，护山大阵崩碎，山门被「${w.enemyName}」彻底踏平。`, 'conquered');
        return;
      }
    }

    this.save();
    this.emit();
  };

  // 3. Duel Path Preservation
  proto.startDuel = function (opts) {
    const res = origStartDuel.call(this, opts);
    if (res && !res.ok) return res;
    const d = this.run && this.run.activeDuel;
    if (!d) return res || { ok: false };
    if (opts && opts.npcId) {
      const n = (this.run.worldNpcs || []).find(x => x.id === opts.npcId);
      if (n && n.cultPath) d.enemyPath = n.cultPath;
    }
    d.masterName = this.getMasterName();
    this.save();
    this.emit();
    return res || { ok: true };
  };

  // 4. Tournament Unique Podium Deduplication
  proto.startTournament = function (tier) {
    const res = origStartTourney.call(this, tier);
    const t = this.run && this.run.activeTournament;
    if (res && res.ok && t) {
      const pool = (t.contestants || []).slice();
      const unique = [];
      const seen = new Set();
      if (t.champion && !seen.has(t.champion.id)) {
        unique.push(t.champion);
        seen.add(t.champion.id);
      }
      for (const c of pool) {
        if (c && !seen.has(c.id)) {
          unique.push(c);
          seen.add(c.id);
        }
      }
      t.champion = unique[0] || t.champion;
      t.runnerUp = unique[1] || null;
      t.third = unique[2] || null;
      this.save();
      this.emit();
    }
    return res;
  };

  // 5. Public Mine Garrison Pruning & Real Power Sync（负伤者不得驻守）
  proto.syncMineGarrisons = function () {
    const r = this.run;
    if (!r || !Array.isArray(r.publicMines)) return;
    for (const ms of r.publicMines) {
      if (ms.owner !== 'home') continue;
      const aliveIds = (ms.garrisonIds || []).filter(id => r.disciples.some(d => d.id === id));
      const healthyIds = aliveIds.filter(id => {
        const d = r.disciples.find(x => x.id === id);
        return d && !(d.injuryTicks > 0);
      });
      if (healthyIds.length !== aliveIds.length) {
        for (const id of aliveIds) {
          if (healthyIds.includes(id)) continue;
          const d = r.disciples.find(x => x.id === id);
          if (d && d.job === 'marching') d.job = 'cultivate';
        }
      }
      ms.garrisonIds = healthyIds;
      const mineDef = (DATA.WORLD_MAP.mines || []).find(x => x.id === ms.id);
      const discSum = healthyIds.reduce((sum, id) => {
        const d = r.disciples.find(x => x.id === id);
        return sum + (d ? this.getDisciplePower(d) : 0);
      }, 0);
      ms.garrisonPower = Math.max(mineDef ? Math.round(mineDef.defPower * 0.45) : 100, discSum);
    }
  };

  // 夺矿失利（无战场、纯战力比对）同样落盘代价：全员轻伤 + 物资 + 忠诚 + 冷却
  proto.handleV13MineMarchFailures = function (snapshot) {
    const r = this.run;
    if (!r || !Array.isArray(snapshot) || !snapshot.length) return;
    const liveIds = new Set((r.marches || []).map(m => m.id));
    for (const mr of snapshot) {
      if (liveIds.has(mr.id)) continue;
      if (mr.kind !== 'occupy_mine' && mr.kind !== 'mine') continue;
      // 无论成败，先把行军状态归位，避免卡在 marching
      for (const id of (mr.memberIds || [])) {
        const d = r.disciples.find(x => x.id === id);
        if (d && d.job === 'marching') d.job = 'cultivate';
      }
      const ms = (r.publicMines || []).find(x => x.id === mr.targetId);
      if (ms && ms.owner === 'home') continue;

      this.ensureV13CasualtyFields(r);
      const hurtNames = [];
      for (const id of (mr.memberIds || [])) {
        const d = r.disciples.find(x => x.id === id);
        if (!d) continue;
        this.inflictDiscipleWarInjury(d, 'minor', `夺取「${mr.targetName}」失利负伤`);
        hurtNames.push(d.name);
      }
      const pen = this.applyV13ExpeditionPenalty(mr.targetId, 'mine', mr.memberIds);
      this.postMessage('diplomacy', {
        type: 'system',
        text: `【夺矿失利】夺取「${mr.targetName}」无功而返：${hurtNames.length ? hurtNames.join('、') + ' 负伤（轻伤，' + V13_CAS.MINOR_TICKS + ' 旬不可出征）；' : ''}损失行军物资 ${pen.stonesLost} 灵石，门人忠诚 -${pen.loyaltyLoss}，${pen.lockTicks} 旬内不得再夺此矿。`
      });
    }
  };

  proto.getDiscipleGarrisonMineName = function (discId) {
    const r = this.run;
    if (!r || !Array.isArray(r.publicMines)) return null;
    const ms = r.publicMines.find(m => m.owner === 'home' && Array.isArray(m.garrisonIds) && m.garrisonIds.includes(discId));
    if (!ms) return null;
    const def = (DATA.WORLD_MAP.mines || []).find(x => x.id === ms.id);
    return def ? def.name : ms.id;
  };

  // 6. Hook stepTick for March Arrival Metadata, Casualty Recovery, Locks & Garrison Sync
  proto.stepTick = function () {
    const marchSnapshot = (this.run && Array.isArray(this.run.marches))
      ? this.run.marches.map(m => ({
        id: m.id,
        kind: m.kind,
        targetId: m.targetId,
        targetName: m.targetName,
        memberIds: (m.memberIds || []).slice()
      }))
      : [];
    if (this.run && Array.isArray(this.run.marches)) {
      const arriving = [...this.run.marches].reverse().find(m => m.remainTicks <= 1 && m.kind === 'attack_sect');
      this._pendingMarchArrival = arriving || null;
    }
    origStepTick.call(this);
    this._pendingMarchArrival = null;
    if (this.run && !this.run.ended) {
      this.ensureV13CasualtyFields(this.run);
      this.tickV13Recovery();
      this.tickV13ExpeditionLocks();
      this.handleV13MineMarchFailures(marchSnapshot);
      this.syncMineGarrisons();
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
