(function (global) {
  'use strict';

  const SectOA = global.SectOA = global.SectOA || {};
  const DATA = SectOA.DATA;
  const UI = SectOA.UI;
  const Battle2D = SectOA.Battle2D;
  if (!UI || !DATA || !Battle2D) return;

  const proto = UI.prototype;

  function escHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  const origApplyHash = proto.applyHashHooks;
  const origRenderModals = proto.renderModals;
  const origRenderTourneyContent = proto.renderTournamentModalContent;

  proto.destroyV8Stage = function () {
    if (this.v8Stage) {
      this.v8Stage.destroy();
      this.v8Stage = null;
    }
    this.v8StageKey = null;
    this.v8WrapEl = null;
  };

  proto.applyHashHooks = function () {
    origApplyHash.call(this);
    const hash = (global.location && global.location.hash) || '';
    if (!hash || hash.length < 2) return;
    const parts = hash.slice(1).split('&');
    for (const part of parts) {
      const [k, v] = part.split('=');
      if (k === 'demo' && v && this.qaIsolated) {
        if (v === 'war') {
          this.engine.run.activeTournament = null;
          this.engine.run.activeDuel = null;
          this.engine.startWar('xuesha', 'attack');
        } else if (v === 'duel') {
          this.engine.run.activeTournament = null;
          this.engine.run.activeWar = null;
          this.engine.startDuel({ kind: 'npc', npcId: 'npc_xiaobao' });
        } else if (v === 'tournament') {
          this.engine.run.activeWar = null;
          this.engine.run.activeDuel = null;
          while (this.engine.run.disciples.length < 5) {
            this.engine.run.disciples.push(this.engine.createDisciple({ forcedRank: this.engine.run.disciples.length % 2 === 0 ? 'servant' : 'outer', forcedRealm: 3 }));
          }
          this.engine.run.lastTournamentYear = -1;
          this.engine.startTournament('normal');
          if (this.engine.run.activeTournament) {
            this.clearTourneyTimer();
            this.tourneyReveal.count = 999;
            this.renderTournamentModalContent();
          }
        }
      }
    }
  };

  proto.mountOrReuseStage = function (slotEl, key, height, buildConfigFn) {
    if (!slotEl) return null;
    if (this.v8Stage && this.v8StageKey === key && this.v8WrapEl) {
      slotEl.replaceWith(this.v8WrapEl);
      return this.v8Stage;
    }
    this.destroyV8Stage();
    const wrap = document.createElement('div');
    wrap.className = 'battle2d-wrap';
    const canvas = document.createElement('canvas');
    canvas.className = 'battle2d-canvas';
    canvas.width = 760;
    canvas.height = height || 220;
    wrap.appendChild(canvas);
    slotEl.replaceWith(wrap);

    const cfg = buildConfigFn();
    cfg.isStealth = () => !!(this.bossMode || document.body.classList.contains('no-art'));
    this.v8Stage = new Battle2D.BattleStage(canvas, cfg);
    this.v8StageKey = key;
    this.v8WrapEl = wrap;
    return this.v8Stage;
  };

  proto.renderModals = function () {
    const r = this.engine.run;
    const prevWrap = (this.v8WrapEl && this.v8WrapEl.parentNode) ? this.v8WrapEl : null;
    if (prevWrap) prevWrap.remove(); // Detach temporarily so origRenderModals doesn't nuke our live canvas

    origRenderModals.call(this);

    const backdrop = document.getElementById('modal-backdrop');
    const card = document.getElementById('modal-card');
    if (!backdrop || backdrop.classList.contains('hidden')) {
      this.destroyV8Stage();
      return;
    }

    // 1. Active War -> 2D Formation Battle Canvas
    if (!r.ended && !r.activeTribulation && !r.activeDuel && !r.activeExplore && !r.activeAuction && r.activeWar) {
      const w = r.activeWar;
      const banner = card.querySelector('.scene-banner');
      if (banner) {
        const slot = document.createElement('div');
        slot.id = 'v8-war-slot';
        banner.replaceWith(slot);

        const warKey = `war_${w.sectId}_${w.kind}`;
        const enemyPct = Math.max(0, w.enemyHp / Math.max(1, w.enemyMaxHp));
        const arrPct = Math.max(0, r.arrayHp / Math.max(1, r.arrayMaxHp));
        const stage = this.mountOrReuseStage(slot, warKey, 230, () => {
          const left = [{ name: this.t('掌门'), spriteKey: 'sp_master', portraitSrc: DATA.ASSETS.master, x: 86, y: 185, scale: 1.04, hpPct: arrPct }];
          const squadIds = Array.isArray(w.marchMemberIds) && w.marchMemberIds.length ? w.marchMemberIds : r.disciples.slice(0, 3).map(d => d.id);
          const slots = [[145, 148], [190, 200], [250, 165]];
          squadIds.slice(0, 3).forEach((did, idx) => {
            const disc = r.disciples.find(x => x.id === did);
            if (!disc) return;
            const sk = Battle2D.spriteKeyForPath(disc.cultPath || 'sword', false, disc.rank === 'elder');
            left.push({ name: disc.name, spriteKey: sk, portraitSrc: this.engine.portraitOf(disc), x: slots[idx][0], y: slots[idx][1], scale: 0.90, hpPct: arrPct });
          });
          if (r.beast && r.beast.hatched) {
            const bDef = this.engine.getBeastDef(r.beast.id);
            left.push({ name: bDef ? bDef.name : '护山灵兽', spriteKey: 'sp_beast', portraitSrc: DATA.ASSETS.scenes.beast, x: 48, y: 145, scale: 0.94, hpPct: 1 });
          }

          const bossKey = Battle2D.enemySpriteKey(w.sectId);
          const guardKey = Battle2D.enemySpriteKey(w.sectId, w.sectId === 'xuesha' ? 'demon' : 'sword');
          const sectPort = DATA.ASSETS.sects[w.sectId] || DATA.ASSETS.npc;
          const right = [
            { name: w.enemyName, spriteKey: bossKey, portraitSrc: sectPort, x: 660, y: 185, scale: 1.06, hpPct: enemyPct },
            { name: '敌宗护法', spriteKey: guardKey, portraitSrc: sectPort, x: 575, y: 148, scale: 0.88, hpPct: enemyPct },
            { name: '精锐弟子', spriteKey: guardKey, portraitSrc: sectPort, x: 515, y: 200, scale: 0.86, hpPct: enemyPct }
          ];
          return { mode: 'war', left, right, arrayPct: arrPct };
        });

        if (stage) {
          stage.arrayPct = arrPct;
          stage.updateHp('left', arrPct);
          stage.updateHp('right', enemyPct);
          if (this.v8PendingFx) {
            const fx = this.v8PendingFx.kind;
            this.v8PendingFx = null;
            if (fx === 'talisman') stage.triggerAction('left', 'talisman', '神雷轰敌！');
            else if (fx === 'master_charge') stage.triggerAction('left', 'ultimate', '掌门亲征！');
            else stage.triggerAction('left', 'sword', '剑阵齐鸣');
            if (w.enemyHp > 0) {
              setTimeout(() => { if (!stage.destroyed) stage.triggerAction('right', 'enemy_hit', ''); }, 260);
            }
          } else if (w.round === 1 && stage.effects.length === 0) {
            stage.triggerAction('left', 'sword', '护阵开战');
          }
        }
      }

      const bindFx = (id, kind) => {
        const btn = document.getElementById(id);
        if (btn) btn.addEventListener('click', () => { this.v8PendingFx = { kind }; }, { capture: true });
      };
      bindFx('btn-war-attack', 'attack');
      bindFx('btn-war-charge', 'master_charge');
      bindFx('btn-war-talisman', 'talisman');
      return;
    }

    // 2. Active Strategy Duel -> 2D 1v1 Arena Canvas
    if (!r.ended && !r.activeTribulation && r.activeDuel) {
      const d = r.activeDuel;
      const arena = card.querySelector('.duel-arena');
      if (arena) {
        const slot = document.createElement('div');
        slot.id = 'v8-duel-slot';
        arena.prepend(slot);

        const myPct = Math.max(0, d.myHp / Math.max(1, d.myMaxHp));
        const enPct = Math.max(0, d.enemyHp / Math.max(1, d.enemyMaxHp));
        const duelKey = `duel_${d.enemyName}`;
        const stage = this.mountOrReuseStage(slot, duelKey, 195, () => ({
          mode: 'duel',
          left: [{
            name: this.engine.getMasterName(),
            isMaster: true,
            cultPath: (r.master && r.master.cultPath) || 'sword',
            spriteKey: 'sp_master',
            portraitSrc: DATA.ASSETS.master,
            x: 205, y: 168, scale: 1.08, hpPct: myPct
          }],
          right: [{
            name: d.enemyName,
            cultPath: d.enemyPath || 'sword',
            spriteKey: Battle2D.enemySpriteKey('', d.enemyPath || 'sword'),
            portraitSrc: d.enemyPortrait,
            x: 555, y: 168, scale: 1.08, hpPct: enPct
          }]
        }));

        if (stage) {
          stage.updateHp('left', myPct);
          stage.updateHp('right', enPct);
          if (this.v8PendingFx) {
            const mv = this.v8PendingFx.kind;
            this.v8PendingFx = null;
            const mPath = (r.master && r.master.cultPath) || 'sword';
            const ePath = d.enemyPath || 'sword';
            if (mv === 'meditate') stage.triggerAction('left', 'heal', '+灵气气血');
            else if (mv === 'ultimate') {
              if (typeof stage.triggerUnitAttack === 'function') stage.triggerUnitAttack(stage.left[0], stage.right[0], mPath, '神通绝学！', true);
              else stage.triggerAction('left', 'ultimate', '神通绝学！');
            } else if (mv === 'guard') stage.triggerAction('left', 'body', '灵盾反制');
            else stage.triggerAction('left', mPath, '出手交锋');
            if (!d.finished) {
              setTimeout(() => { if (!stage.destroyed) stage.triggerAction('right', ePath, ''); }, 520);
            }
          } else if (d.round === 1 && stage.effects.length === 0) {
            stage.triggerAction('left', (r.master && r.master.cultPath) || 'sword', '亮剑！');
          }
        }
      }

      const bindDuelFx = (id, kind) => {
        const btn = document.getElementById(id);
        if (btn) btn.addEventListener('click', () => { this.v8PendingFx = { kind }; }, { capture: true });
      };
      bindDuelFx('v4-duel-strike', 'strike');
      bindDuelFx('v4-duel-guard', 'guard');
      bindDuelFx('v4-duel-ult', 'ultimate');
      bindDuelFx('v4-duel-med', 'meditate');
      return;
    }

    // 3. Active Summit -> 2D Alliance Summit Arena (uses ACTUAL chosen champion + 'summit' backdrop!)
    if (!r.ended && !r.activeTribulation && !r.activeWar && r.activeSummit) {
      const sm = r.activeSummit;
      const banner = card.querySelector('.scene-banner');
      if (banner) {
        const slot = document.createElement('div');
        slot.id = 'v8-summit-slot';
        banner.replaceWith(slot);
        const topRival = sm.rivals[0] || { name: '青州天骄', power: 500 };
        const disc = (sm.chosenId && r.disciples.find(d => d.id === sm.chosenId)) || r.disciples[0];
        const stage = this.mountOrReuseStage(slot, `summit_${sm.year}_${disc ? disc.id : 'none'}`, 200, () => ({
          mode: 'summit',
          left: [{ id: disc ? disc.id : 'me', name: disc ? disc.name : '本宗天骄', cultPath: disc ? disc.cultPath : 'sword', spriteKey: disc ? Battle2D.spriteKeyForPath(disc.cultPath, false, disc.rank === 'elder') : 'sp_sword', portraitSrc: disc ? this.engine.portraitOf(disc) : DATA.ASSETS.portraits[0], x: 205, y: 168, scale: 1.06, hpPct: 1 }],
          right: [{ id: 'rv', name: topRival.name, cultPath: 'sword', spriteKey: 'sp_enemy_sword', portraitSrc: DATA.ASSETS.portraits[2], x: 555, y: 168, scale: 1.06, hpPct: 1 }]
        }));
        if (stage && sm.finished && !stage.bannerText) {
          stage.playMatchSequence({
            a: { id: disc ? disc.id : 'me', name: disc ? disc.name : '我方种子', cultPath: disc ? disc.cultPath : 'sword', basePower: disc ? this.engine.getDisciplePower(disc) : 500 },
            b: { id: 'rv', name: topRival.name, cultPath: 'sword', basePower: topRival.power },
            winner: sm.won ? { id: disc ? disc.id : 'me', name: disc ? disc.name : '我方种子' } : { id: 'rv', name: topRival.name }
          });
        }
      }
      return;
    }

    // 4. Active Tournament handled cleanly via renderTournamentModalContent hook below
    if (!r.ended && !r.activeTribulation && !r.activeWar && !r.activeSummit && r.activeTournament) {
      return;
    }

    // Other modals (ended/tribulation/explore/auction/custom) -> no 2D battle canvas active
    this.destroyV8Stage();
  };

  proto.renderTournamentModalContent = function () {
    const prevWrap = (this.v8WrapEl && this.v8WrapEl.parentNode) ? this.v8WrapEl : null;
    if (prevWrap) prevWrap.remove();

    origRenderTourneyContent.call(this);

    const r = this.engine.run;
    const t = r.activeTournament;
    const card = document.getElementById('modal-card');
    if (!t || !card) return;

    const allMatches = [];
    for (const rd of (t.rounds || [])) {
      for (const m of (rd.matches || [])) {
        if (m.a && m.b) allMatches.push({ label: `${rd.name}: ${m.a.name} vs ${m.b.name}`, match: m });
      }
    }
    if (!allMatches.length && t.contestants && t.contestants.length >= 2) {
      const a = t.contestants[0];
      const b = t.contestants[1];
      allMatches.push({
        label: `压轴表演赛: ${a.name} vs ${b.name}`,
        match: { a, b, winner: a.basePower >= b.basePower ? a : b }
      });
    }

    const banner = card.querySelector('.scene-banner');
    if (banner && allMatches.length) {
      const selIdx = typeof this.v8TourneyMatchIdx === 'number' && allMatches[this.v8TourneyMatchIdx]
        ? this.v8TourneyMatchIdx
        : allMatches.length - 1;
      this.v8TourneyMatchIdx = selIdx;
      const chosen = allMatches[selIdx].match;
      this.v8TourneySpeed = this.v8TourneySpeed || 1;

      const wrapHtml = document.createElement('div');
      wrapHtml.innerHTML = `
        <div class="battle2d-toolbar">
          <span style="font-size:12px;font-weight:600">2D 擂台实战交锋：</span>
          <select id="v8-t-match" class="search-input" style="flex:1;height:27px;min-width:160px">
            ${allMatches.map((it, idx) => `<option value="${idx}" ${idx === selIdx ? 'selected' : ''}>${escHtml(it.label)}</option>`).join('')}
          </select>
          <button class="btn-ghost-sm" id="v8-t-speed">${this.v8TourneySpeed}x 倍速</button>
          <button class="btn-primary-xs" id="v8-t-replay">重播交锋</button>
        </div>
        <div id="v8-tourney-slot"></div>
      `;
      banner.replaceWith(wrapHtml);

      const slot = document.getElementById('v8-tourney-slot');
      const mKey = `trn_${t.uid}_${selIdx}`;
      const wasSame = this.v8StageKey === mKey;
      const stage = this.mountOrReuseStage(slot, mKey, 200, () => ({
        mode: 'tournament',
        speedMult: this.v8TourneySpeed,
        left: [{ name: chosen.a.name, spriteKey: Battle2D.spriteKeyForPath(chosen.a.cultPath || 'sword', false, chosen.a.rank === 'elder'), portraitSrc: chosen.a.portrait, x: 205, y: 168, scale: 1.06, hpPct: 1 }],
        right: [{ name: chosen.b.name, spriteKey: Battle2D.spriteKeyForPath(chosen.b.cultPath || 'spell', false, chosen.b.rank === 'elder'), portraitSrc: chosen.b.portrait, x: 555, y: 168, scale: 1.06, hpPct: 1 }]
      }));
      if (stage && !wasSame) {
        stage.setSpeed(this.v8TourneySpeed);
        stage.playMatchSequence(chosen);
      }

      document.getElementById('v8-t-match').addEventListener('change', e => {
        this.v8TourneyMatchIdx = parseInt(e.target.value, 10);
        this.renderTournamentModalContent();
      });
      document.getElementById('v8-t-speed').addEventListener('click', () => {
        this.v8TourneySpeed = this.v8TourneySpeed === 1 ? 2 : 1;
        document.getElementById('v8-t-speed').textContent = `${this.v8TourneySpeed}x 倍速`;
        if (this.v8Stage) this.v8Stage.setSpeed(this.v8TourneySpeed);
      });
      document.getElementById('v8-t-replay').addEventListener('click', () => {
        if (this.v8Stage) this.v8Stage.playMatchSequence(chosen);
      });
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
