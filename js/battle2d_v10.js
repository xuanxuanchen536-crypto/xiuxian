(function (global) {
  'use strict';

  const SectOA = global.SectOA = global.SectOA || {};
  const DATA = SectOA.DATA;
  const Battle2D = SectOA.Battle2D;
  if (!DATA || !Battle2D || !Battle2D.BattleStage) return;

  const StageProto = Battle2D.BattleStage.prototype;
  const origTriggerAction = StageProto.triggerAction;
  const origRenderFrame = StageProto.renderFrame;

  StageProto.resolveUltimateKey = function (fighter) {
    if (!fighter) return 'wanjian';
    if (fighter.ultKey && DATA.SIGNATURE_ULTS && DATA.SIGNATURE_ULTS[fighter.ultKey]) {
      return fighter.ultKey;
    }
    const sk = fighter.spriteKey || 'sp_sword';
    const map = {
      sp_master: 'wanjian',
      sp_sword: 'wanjian',
      sp_enemy_sword: 'wanjian',
      sp_alchemy: 'qinglian',
      sp_body: 'huanggu',
      sp_spell: 'leiyu',
      sp_elder: 'leiyu',
      sp_demon: 'tuntian',
      sp_enemy_demon: 'tuntian',
      sp_enemy_boss: 'tuntian',
      sp_array: 'xingdou',
      sp_beast: 'xingdou'
    };
    return map[sk] || 'wanjian';
  };

  StageProto.triggerUltimate = function (side, ultKey, customTitle, dmgText) {
    if (this.destroyed) return;
    const fromList = side === 'left' ? this.left : this.right;
    const toList = side === 'left' ? this.right : this.left;
    const actor = fromList[0];
    const target = toList[0];
    if (!actor || !target) return;

    const ults = DATA.SIGNATURE_ULTS || {};
    const resolvedKey = (ultKey && ults[ultKey]) ? ultKey : this.resolveUltimateKey(actor);
    const meta = ults[resolvedKey] || { name: '绝学破阵', color: '#38bdf8', accent: '#fde047' };
    const title = customTitle || meta.name;

    this.ultEffects = this.ultEffects || [];
    const dir = side === 'left' ? 1 : -1;
    actor.lunge = dir * 24;
    this.screenShake = 11;

    const swords = resolvedKey === 'wanjian'
      ? Array.from({ length: 14 }, (_, i) => ({
          ox: -75 + (i % 7) * 24 + (Math.random() - 0.5) * 10,
          oy: -195 - Math.floor(i / 7) * 45,
          delay: i * 0.04
        }))
      : null;

    this.ultEffects.push({
      kind: resolvedKey,
      sx: actor.x,
      sy: actor.y,
      tx: target.x,
      ty: target.y,
      color: meta.color,
      accent: meta.accent,
      life: 1.35,
      maxLife: 1.35,
      swords,
      hitApplied: false,
      target,
      dmgText
    });

    this.bannerText = `【化境绝学 · ${title}】`;
    this.bannerTimer = 1.4;
    if (SectOA.AudioV10) SectOA.AudioV10.playUlt(resolvedKey);

    // Immediate hit visual + impact float text so instant/headless snapshots show dramatic clash
    target.shake = 12;
    target.hitFlash = 0.35;
    if (dmgText) {
      this.addFloatText(target.x, target.y - 52, `绝学 ${dmgText}`, meta.accent || meta.color);
    }
  };

  StageProto.triggerAction = function (side, type, dmgText) {
    if (type === 'ultimate' || type === 'ult' || type === 'talisman') {
      const fromList = side === 'left' ? this.left : this.right;
      const actor = fromList[0];
      const ultKey = type === 'talisman' ? 'leiyu' : this.resolveUltimateKey(actor);
      const title = type === 'talisman' ? '九霄神雷符' : null;
      this.triggerUltimate(side, ultKey, title, dmgText);
      return;
    }
    origTriggerAction.call(this, side, type, dmgText);
  };

  StageProto.renderFrame = function (dt) {
    if (this.destroyed) return;
    if (this.ultEffects && this.ultEffects.length) {
      for (let i = this.ultEffects.length - 1; i >= 0; i--) {
        const u = this.ultEffects[i];
        u.life -= dt;
        if (u.life <= 0) this.ultEffects.splice(i, 1);
      }
    }
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.bannerText = '';
    }
    origRenderFrame.call(this, dt);
  };

  StageProto.drawUltEffects = function (ctx, W, H) {
    if (!this.ultEffects || !this.ultEffects.length) return;
    for (const u of this.ultEffects) {
      const prog = 1 - Math.max(0, u.life / u.maxLife); // 0 -> 1
      const alpha = Math.min(1, u.life * 2.2);
      ctx.save();
      ctx.globalAlpha = alpha;

      if (u.kind === 'wanjian') {
        // Golden Sword Array Mandala above target + cascading flying blades
        const cx = u.tx;
        const cy = Math.max(28, u.ty - 166);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(prog * Math.PI * 2);
        ctx.strokeStyle = u.accent;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, 0, 74, 22, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = u.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, 52, 15, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        for (const sw of (u.swords || [])) {
          const sp = Math.max(0, Math.min(1, (prog - sw.delay) * 2.1));
          if (sp <= 0) continue;
          const x = u.tx + sw.ox * (1 - sp * 0.65);
          const y = u.ty + sw.oy * (1 - sp) - 10;
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(Math.atan2(u.ty - y, u.tx - x) + Math.PI / 2);
          ctx.fillStyle = '#e0f2fe';
          ctx.strokeStyle = u.color;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(0, -18);
          ctx.lineTo(3.5, 8);
          ctx.lineTo(-3.5, 8);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      } else if (u.kind === 'qinglian') {
        // Blooming emerald lotus petals + turquoise-gold fire tongues
        for (let k = 0; k < 7; k++) {
          const ang = (k / 7) * Math.PI - Math.PI / 2;
          const rad = 28 + prog * 28;
          ctx.fillStyle = k % 2 === 0 ? 'rgba(16, 185, 129, 0.45)' : 'rgba(251, 191, 36, 0.35)';
          ctx.strokeStyle = '#34d399';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.ellipse(u.tx + Math.sin(ang) * rad, u.ty - 14, 14, 34 * Math.min(1, prog * 2), ang * 0.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      } else if (u.kind === 'huanggu') {
        // Towering golden Dharmakaya halo behind caster + shockwaves at target
        ctx.strokeStyle = u.accent;
        ctx.fillStyle = 'rgba(245, 158, 11, 0.22)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(u.sx, u.sy - 62, 48 + prog * 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        for (let r = 0; r < 3; r++) {
          ctx.strokeStyle = u.color;
          ctx.beginPath();
          ctx.arc(u.tx, u.ty - 26, 22 + prog * 68 + r * 14, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else if (u.kind === 'leiyu') {
        // Violet storm flash + 4 forked heavenly lightning bolts
        ctx.fillStyle = `rgba(139, 92, 246, ${0.14 * (1 - prog)})`;
        ctx.fillRect(0, 0, W, H);
        for (let b = -1; b <= 2; b++) {
          const bx = u.tx + b * 22;
          ctx.strokeStyle = b === 0 ? '#ffffff' : u.color;
          ctx.lineWidth = b === 0 ? 4 : 2.5;
          ctx.beginPath();
          ctx.moveTo(bx, 0);
          let cy = 0;
          let cx = bx;
          while (cy < u.ty - 10) {
            cy += 28;
            cx = bx + Math.sin(cy * 0.35 + prog * 24 + b) * 14;
            ctx.lineTo(cx, Math.min(u.ty, cy));
          }
          ctx.stroke();
        }
      } else if (u.kind === 'tuntian') {
        // Dark-crimson void singularity vortex
        const vx = u.tx;
        const vy = u.ty - 46;
        const rad = 36 + Math.sin(prog * Math.PI) * 18;
        const grad = ctx.createRadialGradient(vx, vy, 4, vx, vy, rad);
        grad.addColorStop(0, '#09090b');
        grad.addColorStop(0.6, '#881337');
        grad.addColorStop(1, 'transparent');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(vx, vy, rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fb7185';
        ctx.lineWidth = 2;
        for (let a = 0; a < 4; a++) {
          const baseA = prog * 9 + a * (Math.PI / 2);
          ctx.beginPath();
          ctx.arc(vx, vy, rad * 0.72, baseA, baseA + 0.9);
          ctx.stroke();
        }
      } else {
        // Zhou Tian Xing Dou Array
        const sx = u.tx;
        const sy = u.ty - 32;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(prog * Math.PI * 2.5);
        ctx.strokeStyle = u.accent;
        ctx.lineWidth = 2;
        for (let i = 0; i < 6; i++) {
          const a1 = (i / 6) * Math.PI * 2;
          const a2 = ((i + 2) / 6) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a1) * 54, Math.sin(a1) * 26);
          ctx.lineTo(Math.cos(a2) * 54, Math.sin(a2) * 26);
          ctx.stroke();
        }
        ctx.restore();
      }
      ctx.restore();
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
