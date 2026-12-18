(function (global) {
  'use strict';

  const SectOA = global.SectOA = global.SectOA || {};
  const Battle2D = SectOA.Battle2D;
  if (!Battle2D || !Battle2D.BattleStage) return;

  const StageProto = Battle2D.BattleStage.prototype;
  const origSyncUnits = StageProto.syncUnits;
  const origPlayWarVolley = StageProto.playWarVolley;
  const origDrawUlt = StageProto.drawUltEffects;

  StageProto.syncUnits = function (leftUnits, rightUnits) {
    if (typeof origSyncUnits === 'function') {
      origSyncUnits.call(this, leftUnits, rightUnits);
    }
    for (const u of (leftUnits || [])) {
      const f = this.left.find(x => x.id === u.id || x.name === u.name);
      if (f) {
        if (u.spiritColor) f.spiritColor = u.spiritColor;
        if (u.spiritName) f.spiritName = u.spiritName;
      }
    }
  };

  StageProto.playWarVolley = function (events, instantSeed) {
    if (!Array.isArray(events) || !events.length || this.destroyed) return;
    const arrayOpenings = events.filter(e => e.isArrayOpening);
    const normalEvents = events.filter(e => !e.isArrayOpening);

    if (arrayOpenings.length) {
      const sp = this.speedMult || 1;
      arrayOpenings.forEach((ev, idx) => {
        const tgt = this.right.find(u => (ev.targetId && u.id === ev.targetId) || (ev.targetName && u.name === ev.targetName)) || this.right[0];
        if (!tgt) return;
        const fireOpen = () => {
          if (this.destroyed) return;
          this.effects.push({ kind: 'pillar', x: tgt.x, y: tgt.y, life: 0.65, maxLife: 0.65, color: this.activeArrayColor || '#38bdf8' });
          tgt.shake = 10;
          tgt.hitFlash = 0.28;
          this.addFloatText(tgt.x, tgt.y - 76, `阵斩 -${ev.dmg}`, this.activeArrayColor || '#38bdf8');
        };
        if (instantSeed && idx < 3) fireOpen();
        else this.timers.push(setTimeout(fireOpen, Math.round((idx * 90) / sp)));
      });
    }

    if (normalEvents.length && typeof origPlayWarVolley === 'function') {
      origPlayWarVolley.call(this, normalEvents, instantSeed);
    }
  };

  StageProto.drawUltEffects = function (ctx, W, H) {
    if (!this.isStealth()) {
      // 1. Render Active Sect Array Rune Circle / Aura Ring on Left Formation
      if (this.activeArrayId && this.mode === 'war') {
        const col = this.activeArrayColor || '#10b981';
        const cx = Math.round(W * 0.23);
        const cy = H - 22;
        ctx.save();
        ctx.strokeStyle = col;
        ctx.globalAlpha = 0.36 + 0.14 * Math.sin(this.t * 2.5);
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 5]);
        ctx.beginPath();
        ctx.ellipse(cx, cy, Math.round(W * 0.20), 26, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        if (this.activeArrayName) {
          const labelText = `✦ ${this.activeArrayName}`;
          ctx.font = '700 11px sans-serif';
          const tw = Math.ceil(ctx.measureText(labelText).width);
          const pw = tw + 18;
          const ph = 20;
          const px = Math.round(W * 0.5 - pw * 0.5);
          const py = 8;
          ctx.globalAlpha = 0.88;
          ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
          ctx.beginPath();
          if (ctx.roundRect) ctx.roundRect(px, py, pw, ph, 10);
          else ctx.rect(px, py, pw, ph);
          ctx.fill();
          ctx.strokeStyle = col;
          ctx.lineWidth = 1.2;
          ctx.stroke();
          ctx.globalAlpha = 0.98;
          ctx.fillStyle = col;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(labelText, Math.round(W * 0.5), py + ph * 0.5 + 0.5);
        }
        ctx.restore();
      }

      // 2. Render Orbiting Spirit Artifact Orbs beside Awakened Spirit Holders
      for (const f of [...this.left, ...this.right]) {
        if (f.spiritColor && f.hpPct > 0) {
          const sx = f.x + Math.cos(this.t * 3.4) * 26;
          const sy = f.y - 68 + Math.sin(this.t * 3.4) * 7;
          ctx.save();
          ctx.fillStyle = f.spiritColor;
          ctx.shadowColor = f.spiritColor;
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.arc(sx, sy, 5.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.2;
          ctx.stroke();
          ctx.restore();
        }
      }
    }
    if (typeof origDrawUlt === 'function') origDrawUlt.call(this, ctx, W, H);
  };
})(typeof window !== 'undefined' ? window : globalThis);
