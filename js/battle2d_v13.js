(function (global) {
  'use strict';

  const SectOA = global.SectOA = global.SectOA || {};
  const DATA = SectOA.DATA;
  const Battle2D = SectOA.Battle2D;
  if (!DATA || !Battle2D || !Battle2D.BattleStage) return;

  const StageProto = Battle2D.BattleStage.prototype;
  const origSetSpeed = StageProto.setSpeed;
  const origTriggerAction = StageProto.triggerAction;
  const origPlayMatch = StageProto.playMatchSequence;
  const origRenderFrame = StageProto.renderFrame;
  const origDrawUlt = StageProto.drawUltEffects;

  // 1. Support 0.75x / 1x / 2x Speed Multipliers
  StageProto.setSpeed = function (mult) {
    if (mult === 0.75 || mult === 1 || mult === 2) {
      this.speedMult = mult;
      return;
    }
    origSetSpeed.call(this, mult);
  };

  // 2. Sync unit HP / Shield / Alive state cleanly for full-roster war
  StageProto.syncUnits = function (leftUnits, rightUnits) {
    const syncList = (liveArr, incoming) => {
      if (!Array.isArray(incoming)) return;
      for (const u of incoming) {
        const f = liveArr.find(x => x.id === u.id || x.name === u.name);
        if (f) {
          f.hpPct = Math.max(0, Math.min(1, u.hp / Math.max(1, u.maxHp)));
          f.alive = !!u.alive;
          f.shield = u.shield || 0;
        }
      }
    };
    syncList(this.left, leftUnits);
    syncList(this.right, rightUnits);
  };

  // 3. Path-Specific Attack Visuals (Sword / Body / Demon / Spell / Alchemy / Array / Beast)
  StageProto.triggerUnitAttack = function (actor, target, cultPath, dmgText, isUlt) {
    if (this.destroyed || !actor || !target) return;
    const path = cultPath || 'sword';
    const dir = actor.x <= target.x ? 1 : -1;
    actor.lunge = dir * 22;

    if (isUlt && typeof this.triggerUltimate === 'function') {
      const ultMap = {
        sword: 'wanjian',
        alchemy: 'qinglian',
        body: 'huanggu',
        spell: 'leiyu',
        demon: 'tuntian',
        array: 'xingdou',
        beast: 'xingdou'
      };
      const uk = ultMap[path] || 'wanjian';
      const uDef = DATA.SIGNATURE_ULTS && DATA.SIGNATURE_ULTS[uk];
      this.ultEffects = this.ultEffects || [];
      this.ultEffects.push({
        kind: uk,
        sx: actor.x,
        sy: actor.y,
        tx: target.x,
        ty: target.y,
        color: (uDef && uDef.color) || '#38bdf8',
        accent: (uDef && uDef.accent) || '#fde047',
        life: 1.25,
        maxLife: 1.25,
        swords: uk === 'wanjian'
          ? Array.from({ length: 10 }, (_, i) => ({ ox: -55 + (i % 5) * 24, oy: -165 - Math.floor(i / 5) * 38, delay: i * 0.04 }))
          : null
      });
      this.screenShake = Math.max(this.screenShake || 0, 6);
      if (SectOA.AudioV10 && typeof SectOA.AudioV10.playUlt === 'function') {
        SectOA.AudioV10.playUlt(uk);
      }
    }

    const spawnProj = (sx, sy, tx, ty, speed, kind, pColor, text) => {
      const dx = tx - sx;
      const dy = ty - sy;
      const dist = Math.max(1, Math.hypot(dx, dy));
      const vx = (dx / dist) * speed;
      const vy = (dy / dist) * speed;
      const life = Math.max(0.45, dist / speed + 0.14);
      this.projectiles.push({
        kind, x: sx, y: sy, tx, ty, vx, vy, life,
        color: pColor, hitDone: false, dmgText: text || '', target
      });
    };

    // Caster charge halo
    const colorMap = {
      sword: '#38bdf8',
      body: '#f59e0b',
      demon: '#f43f5e',
      spell: '#a855f7',
      alchemy: '#10b981',
      array: '#14b8a6',
      beast: '#22d3ee'
    };
    const col = colorMap[path] || '#38bdf8';
    this.effects.push({ kind: 'ring', x: actor.x, y: actor.y - 34, life: 0.42, maxLife: 0.42, color: col });

    if (path === 'body') {
      actor.lunge = dir * 36;
      spawnProj(actor.x + dir * 24, actor.y - 32, target.x, target.y - 32, 680, 'sword', '#f59e0b', dmgText);
      this.effects.push({ kind: 'ring', x: target.x, y: target.y - 26, life: 0.55, maxLife: 0.55, color: '#fbbf24' });
    } else if (path === 'spell') {
      for (let i = 0; i < 3; i++) {
        spawnProj(actor.x + dir * 16, actor.y - 46 + (i - 1) * 18, target.x, target.y - 36 + (i - 1) * 10, 620, 'crescent', '#a855f7', i === 0 ? dmgText : '');
      }
    } else if (path === 'alchemy') {
      for (let i = 0; i < 2; i++) {
        spawnProj(actor.x + dir * 18, actor.y - 38 + i * 14, target.x, target.y - 32, 580, 'crescent', '#10b981', i === 0 ? dmgText : '');
      }
      this.effects.push({ kind: 'heal_mote', x: actor.x, y: actor.y - 38, vy: -32, life: 0.7, maxLife: 0.7, color: '#34d399' });
    } else if (path === 'array' || path === 'beast') {
      for (let i = 0; i < 2; i++) {
        spawnProj(actor.x + dir * 20, actor.y - 42 + i * 16, target.x, target.y - 32, 660, 'sword', col, i === 0 ? dmgText : '');
      }
      this.effects.push({ kind: 'ring', x: target.x, y: target.y - 28, life: 0.5, maxLife: 0.5, color: col });
    } else if (path === 'demon') {
      for (let i = 0; i < 2; i++) {
        spawnProj(actor.x + dir * 18, actor.y - 38 + (i - 0.5) * 18, target.x, target.y - 32, 640, 'crescent', '#f43f5e', i === 0 ? dmgText : '');
      }
    } else {
      for (let i = 0; i < 3; i++) {
        spawnProj(actor.x + dir * 18, actor.y - 42 + (i - 1) * 15, target.x, target.y - 32 + (i - 1) * 8, 680, 'sword', actor.isMaster ? '#fde047' : '#38bdf8', i === 0 ? dmgText : '');
      }
    }
  };

  // Preserve compatibility with direct triggerAction(side, type, dmgText) calls
  StageProto.triggerAction = function (side, type, dmgText) {
    if (type === 'ultimate' || type === 'ult' || type === 'talisman' || type === 'heal' || type === 'meditate') {
      origTriggerAction.call(this, side, type, dmgText);
      return;
    }
    const fromList = side === 'left' ? this.left : this.right;
    const toList = side === 'left' ? this.right : this.left;
    const actor = fromList[0];
    const target = toList[0];
    if (!actor || !target) return;
    const path = ['sword', 'body', 'demon', 'spell', 'alchemy', 'array', 'beast'].includes(type) ? type : (actor.cultPath || 'sword');
    this.triggerUnitAttack(actor, target, path, dmgText, false);
  };

  // 4. Full-Roster Battlefield Volley Playback
  StageProto.playWarVolley = function (events, instantSeed) {
    if (!Array.isArray(events) || !events.length || this.destroyed) return;
    const findUnit = (id, name, list) => list.find(u => (id && u.id === id) || (name && u.name === name)) || list[0];
    const sp = this.speedMult || 1;
    events.forEach((ev, idx) => {
      const fromList = ev.side === 'left' ? this.left : this.right;
      const toList = ev.side === 'left' ? this.right : this.left;
      const actor = findUnit(ev.actorId, ev.actorName, fromList);
      const target = findUnit(ev.targetId, ev.targetName, toList);
      if (!actor || !target) return;
      const txt = ev.killed ? `-${ev.dmg} 斩落!` : `-${ev.dmg}`;
      const fire = () => {
        if (this.destroyed) return;
        if (ev.isTalisman) {
          this.effects.push({ kind: 'pillar', x: target.x, y: target.y, life: 0.75, maxLife: 0.75, color: '#38bdf8' });
          target.shake = 12;
          target.hitFlash = 0.35;
          this.screenShake = Math.max(this.screenShake || 0, 8);
          this.addFloatText(target.x, target.y - 82, txt, '#38bdf8');
          return;
        }
        this.triggerUnitAttack(actor, target, ev.cultPath, txt, !!ev.isUlt);
      };
      if (instantSeed && idx < 4) {
        fire();
      } else {
        const delay = Math.round((idx * 120) / sp);
        this.timers.push(setTimeout(fire, delay));
      }
    });
  };

  // 5. Weighty 5.2s Multi-Exchange Tournament / Summit Playback
  StageProto.playMatchSequence = function (match, onDone) {
    this.clearTimers();
    this.bannerText = '';
    this.updateHp('left', 1);
    this.updateHp('right', 1);
    if (!match || !match.a || !match.b) {
      this.bannerText = match && match.a ? `${match.a.name} 轮空晋级` : '';
      if (onDone) onDone();
      return;
    }

    const sp = this.speedMult || 1;
    const aWins = match.winner && match.winner.id === match.a.id;
    const t = ms => Math.round(ms / sp);
    const pA = match.a.cultPath || 'sword';
    const pB = match.b.cultPath || 'spell';
    const leftActor = this.left[0];
    const rightActor = this.right[0];

    const steps = [
      [150,  () => { this.triggerUnitAttack(leftActor, rightActor, pA, `-${Math.round(match.a.basePower * 0.18)}`, false); this.updateHp('right', 0.84); }],
      [1100, () => { this.triggerUnitAttack(rightActor, leftActor, pB, `-${Math.round(match.b.basePower * 0.18)}`, false); this.updateHp('left', 0.82); }],
      [2150, () => { this.triggerUnitAttack(leftActor, rightActor, pA, `-${Math.round(match.a.basePower * 0.25)}`, false); this.updateHp('right', aWins ? 0.56 : 0.64); }],
      [3200, () => { this.triggerUnitAttack(rightActor, leftActor, pB, `-${Math.round(match.b.basePower * 0.24)}`, false); this.updateHp('left', aWins ? 0.58 : 0.42); }],
      [4250, () => {
        if (aWins) {
          this.triggerUnitAttack(leftActor, rightActor, pA, '绝学破防!', true);
          this.updateHp('right', 0);
        } else {
          this.triggerUnitAttack(rightActor, leftActor, pB, '绝学破防!', true);
          this.updateHp('left', 0);
        }
        this.bannerText = `胜者：${match.winner.name}`;
        if (onDone) onDone();
      }]
    ];
    for (const [delay, fn] of steps) {
      this.timers.push(setTimeout(() => { if (!this.destroyed) fn(); }, t(delay)));
    }
  };

  // 6. Master Celestial Aura + Orbiting Swords rendered inside BattleStage
  StageProto.drawUltEffects = function (ctx, W, H) {
    if (!this.isStealth()) {
      for (const f of [...this.left, ...this.right]) {
        if (f.isMaster && f.hpPct > 0) {
          ctx.save();
          // Golden rotating Dao aura ring at Master's feet
          ctx.strokeStyle = 'rgba(251, 191, 36, 0.78)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(f.x, f.y + 4, 34 * (f.scale || 1), 9 * (f.scale || 1), 0, 0, Math.PI * 2);
          ctx.stroke();

          // 3 Orbiting celestial swords behind Master
          for (let i = 0; i < 3; i++) {
            const ang = this.t * 2.2 + i * ((Math.PI * 2) / 3);
            const sx = f.x + Math.cos(ang) * 28;
            const sy = f.y - 54 + Math.sin(ang) * 10;
            ctx.save();
            ctx.translate(sx, sy);
            ctx.rotate(0.25 + Math.sin(this.t * 3 + i) * 0.12);
            ctx.fillStyle = '#e0f2fe';
            ctx.strokeStyle = '#fbbf24';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(0, -14);
            ctx.lineTo(2.5, 4);
            ctx.lineTo(-2.5, 4);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          }
          ctx.restore();
        }
      }
    }
    if (typeof origDrawUlt === 'function') origDrawUlt.call(this, ctx, W, H);
  };
})(typeof window !== 'undefined' ? window : globalThis);
