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

  // Removed novel-celebrity legend portraits in v12/v15 cleanup
  DATA.ASSETS.legends = {};

  const origPortraitOf = proto.portraitOf;
  const origInitV5 = proto.initV5RunFields;
  const origRecruitNpc = proto.recruitWorldNpc;
  const origBuildLB = proto.buildLeaderboardEntries;
  const origProposeSpouse = proto.proposeSpouseNpc;
  const origStartDuel = proto.startDuel;
  const origStepTick = proto.stepTick;

  proto.getNpcPortrait = function (npc) {
    if (npc && DATA.ASSETS.legends && DATA.ASSETS.legends[npc.id]) {
      return DATA.ASSETS.legends[npc.id];
    }
    const idx = npc && typeof npc.portrait === 'number' ? npc.portrait : 0;
    return DATA.ASSETS.portraits[((idx % DATA.ASSETS.portraits.length) + DATA.ASSETS.portraits.length) % DATA.ASSETS.portraits.length];
  };

  proto.portraitOf = function (d) {
    if (d && d.legendId && DATA.ASSETS.legends && DATA.ASSETS.legends[d.legendId]) {
      return DATA.ASSETS.legends[d.legendId];
    }
    return origPortraitOf.call(this, d);
  };

  proto.initV5RunFields = function (run) {
    origInitV5.call(this, run);
    if (run && Array.isArray(run.disciples)) {
      for (const d of run.disciples) {
        if (d.isLegend && !d.legendId) {
          const match = DATA.WORLD_NPCS.find(n => n.isLegend && n.name === d.name);
          if (match) d.legendId = match.id;
        }
      }
    }
  };

  proto.recruitWorldNpc = function (n, noteText) {
    const newDisc = origRecruitNpc.call(this, n, noteText);
    if (newDisc && n && n.id) {
      newDisc.legendId = n.id;
      if (n.isLegend && DATA.ASSETS.legends && DATA.ASSETS.legends[n.id]) {
        const msgs = this.run.channels && this.run.channels.sect && this.run.channels.sect.messages;
        const last = msgs && msgs[msgs.length - 1];
        if (last && last.sender === newDisc.name) {
          last.avatarImg = this.portraitOf(newDisc);
        }
      }
    }
    return newDisc;
  };

  proto.buildLeaderboardEntries = function () {
    const entries = origBuildLB.call(this);
    for (const e of entries) {
      if (!e.isMine && e.npc) {
        e.portrait = this.getNpcPortrait(e.npc);
      }
    }
    return entries;
  };

  proto.proposeSpouseNpc = function (npcId) {
    const res = origProposeSpouse.call(this, npcId);
    if (res && res.ok && this.run.master.spouse && this.run.master.spouse.id === npcId) {
      const npc = this.run.worldNpcs.find(x => x.id === npcId);
      if (npc) this.run.master.spouse.portrait = this.getNpcPortrait(npc);
      this.save();
      this.emit();
    }
    return res;
  };

  proto.startDuel = function (opts) {
    const res = origStartDuel.call(this, opts);
    if (res && !res.ok) return res;
    const duel = this.run.activeDuel;
    if (duel && opts && opts.npcId) {
      const n = this.run.worldNpcs.find(x => x.id === opts.npcId);
      if (n) {
        duel.enemyPortrait = this.getNpcPortrait(n);
        duel.enemyPath = n.cultPath || 'spell';
      }
    }
    return res || { ok: !!duel };
  };

  proto.stepTick = function () {
    origStepTick.call(this);
    if (!this.run || this.run.ended) return;
    const msgs = this.run.channels && this.run.channels.fortune && this.run.channels.fortune.messages;
    if (msgs && msgs.length) {
      for (let i = msgs.length - 1; i >= Math.max(0, msgs.length - 4); i--) {
        const m = msgs[i];
        if (m && m.approval && m.approval.kind === 'legend_visit' && m.approval.payload && m.approval.payload.npcId) {
          const npc = this.run.worldNpcs.find(x => x.id === m.approval.payload.npcId);
          if (npc) m.avatarImg = this.getNpcPortrait(npc);
        }
      }
    }
  };

  // QoL: One-click equip optimal path-matched manual across Master + all Disciples
  proto.autoEquipOptimalManuals = function () {
    const r = this.run;
    const unlocked = (r.manuals || []).map(id => this.getManual(id)).filter(Boolean);
    if (!unlocked.length) {
      return { ok: false, count: 0, msg: '藏经阁暂无已收录功法，请先抄录功法' };
    }

    const scoreManual = (man, pathId) => {
      if (!man) return -1;
      const base = (man.cultBonus || 0) + (man.powerBonus || 0);
      return base * (man.path === pathId ? 1.35 : 1.0);
    };

    const pickBest = (holder) => {
      const curMan = holder.manualId ? this.getManual(holder.manualId) : null;
      const curScore = scoreManual(curMan, holder.cultPath || 'spell');
      let best = curMan;
      let bestScore = curScore;
      for (const man of unlocked) {
        const sc = scoreManual(man, holder.cultPath || 'spell');
        if (sc > bestScore + 1e-6) {
          best = man;
          bestScore = sc;
        }
      }
      return best && (!curMan || best.id !== curMan.id) ? best : null;
    };

    let count = 0;
    const mBest = pickBest(r.master);
    if (mBest) {
      r.master.manualId = mBest.id;
      count++;
    }
    for (const d of r.disciples) {
      const best = pickBest(d);
      if (best) {
        d.manualId = best.id;
        count++;
      }
    }

    if (count === 0) {
      return { ok: true, count: 0, msg: '全宗上下已皆佩戴当前最优契合功法' };
    }
    this.save();
    this.emit();
    return { ok: true, count, msg: `一键智能配装完成：已为 ${count} 位修士换装最契合功法！` };
  };

  // QoL: One-click reward all low-loyalty disciples (< 65)
  proto.rewardLowLoyaltyDisciples = function () {
    const r = this.run;
    const targets = r.disciples
      .filter(d => d.loyalty < 65)
      .sort((a, b) => a.loyalty - b.loyalty);

    if (!targets.length) {
      return { ok: false, count: 0, spent: 0, msg: '全宗弟子忠诚均 ≥ 65，门心稳定' };
    }
    if (r.stones < 20) {
      return { ok: false, count: 0, spent: 0, msg: '灵石不足 20，无法进行批量赏赐' };
    }

    let count = 0;
    let spent = 0;
    for (const d of targets) {
      if (r.stones < 20) break;
      r.stones -= 20;
      spent += 20;
      d.loyalty = clamp(d.loyalty + 12, 0, 100);
      d.lastNote = '获掌门专项赏赐灵石稳心，倍感关怀。';
      count++;
    }

    this.postMessage('sect', {
      type: 'system',
      text: `【一键赏赐稳心】掌门体恤门下，定向赏赐 ${count} 名低忠诚弟子（忠诚 +12），共耗 ${spent} 灵石。`
    });
    this.save();
    this.emit();
    return { ok: true, count, spent, msg: `已赏赐 ${count} 名低忠诚弟子（忠诚 +12，耗 ${spent} 灵石）` };
  };

  DATA.WORK_DICT.unshift(
    ['一键智能配装', '批量SOP分配'],
    ['一键全宗配装', '批量SOP分配'],
    ['一键赏赐稳心', '定向团队关怀'],
    ['立绘鉴赏', '原图预览']
  );
})(typeof window !== 'undefined' ? window : globalThis);
