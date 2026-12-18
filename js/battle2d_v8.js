(function (global) {
  'use strict';

  const SectOA = global.SectOA = global.SectOA || {};
  const DATA = SectOA.DATA;
  if (!DATA) return;

  DATA.ASSETS.arenas = DATA.ASSETS.arenas || {};
  // Drop-in full-body sprite map (populated when standalone RGBA PNG sprites are generated)
  DATA.ASSETS.sprites = DATA.ASSETS.sprites || {};

  function getArenaBgImage(mode) {
    if (typeof Image === 'undefined' || !DATA.ASSETS.arenas) return null;
    const key = mode === 'war' ? 'war' : (mode === 'summit' ? 'summit' : 'tourney');
    const src = DATA.ASSETS.arenas[key];
    if (!src) return null;
    if (!PORTRAIT_CACHE[src]) {
      const img = new Image();
      img._loaded = false;
      img.onload = () => { img._loaded = img.naturalWidth > 0; };
      img.src = src;
      PORTRAIT_CACHE[src] = img;
    }
    return PORTRAIT_CACHE[src];
  }

  const IMG_CACHE = {};
  const PORTRAIT_CACHE = {};
  function getSpriteImage(key) {
    if (typeof Image === 'undefined') return null;
    const src = DATA.ASSETS.sprites[key];
    if (!src) return null;
    if (!IMG_CACHE[key]) {
      const img = new Image();
      img._loaded = false;
      img.onload = () => { img._loaded = img.naturalWidth > 0; };
      img.src = src;
      IMG_CACHE[key] = img;
    }
    return IMG_CACHE[key];
  }

  function getPortraitImage(src) {
    if (typeof Image === 'undefined' || !src) return null;
    if (!PORTRAIT_CACHE[src]) {
      const img = new Image();
      img._loaded = false;
      img.onload = () => { img._loaded = img.naturalWidth > 0; };
      img.src = src;
      PORTRAIT_CACHE[src] = img;
    }
    return PORTRAIT_CACHE[src];
  }

  const ROBE_PALETTE = {
    sp_master:      { robe: '#f8fafc', trim: '#f59e0b', sash: '#38bdf8', weapon: 'sword' },
    sp_elder:       { robe: '#1e3a8a', trim: '#fbbf24', sash: '#93c5fd', weapon: 'whisk' },
    sp_sword:       { robe: '#e0f2fe', trim: '#0284c7', sash: '#38bdf8', weapon: 'sword' },
    sp_body:        { robe: '#78350f', trim: '#fbbf24', sash: '#f97316', weapon: 'fist' },
    sp_demon:       { robe: '#27121b', trim: '#e11d48', sash: '#fb7185', weapon: 'saber' },
    sp_spell:       { robe: '#312e81', trim: '#a78bfa', sash: '#c4b5fd', weapon: 'orb' },
    sp_alchemy:     { robe: '#065f46', trim: '#34d399', sash: '#a7f3d0', weapon: 'cauldron' },
    sp_array:       { robe: '#134e4a', trim: '#2dd4bf', sash: '#99f6e4', weapon: 'fan' },
    sp_beast:       { robe: '#0e7490', trim: '#fde047', sash: '#22d3ee', weapon: 'dragon' },
    sp_enemy_sword: { robe: '#334155', trim: '#38bdf8', sash: '#94a3b8', weapon: 'sword' },
    sp_enemy_demon: { robe: '#450a0a', trim: '#f43f5e', sash: '#fb7185', weapon: 'halberd' },
    sp_enemy_boss:  { robe: '#3b0764', trim: '#f59e0b', sash: '#c084fc', weapon: 'scepter' }
  };

  function spriteKeyForPath(pathId, isMaster, isElder) {
    if (isMaster) return 'sp_master';
    if (isElder) return 'sp_elder';
    const map = {
      sword: 'sp_sword',
      body: 'sp_body',
      demon: 'sp_demon',
      spell: 'sp_spell',
      alchemy: 'sp_alchemy',
      array: 'sp_array'
    };
    return map[pathId] || 'sp_sword';
  }

  function enemySpriteKey(sectId, enemyPath) {
    if (sectId === 'xuesha' || sectId === 'heifeng' || enemyPath === 'demon') return 'sp_enemy_demon';
    if (sectId === 'tianjian' || sectId === 'xuanbing' || enemyPath === 'sword') return 'sp_enemy_sword';
    return 'sp_enemy_boss';
  }

  const PATH_COLORS = {
    sp_master: '#f59e0b',
    sp_elder: '#3b82f6',
    sp_sword: '#0ea5e9',
    sp_body: '#d97706',
    sp_demon: '#e11d48',
    sp_spell: '#8b5cf6',
    sp_alchemy: '#10b981',
    sp_array: '#14b8a6',
    sp_beast: '#06b6d4',
    sp_enemy_sword: '#38bdf8',
    sp_enemy_demon: '#f43f5e',
    sp_enemy_boss: '#a855f7'
  };

  class BattleStage {
    constructor(canvas, config) {
      this.canvas = canvas;
      this.ctx = canvas ? canvas.getContext('2d') : null;
      this.config = config || {};
      this.mode = this.config.mode || 'war';
      this.speedMult = this.config.speedMult || 1;
      this.arrayPct = typeof this.config.arrayPct === 'number' ? this.config.arrayPct : 1;
      this.left = (this.config.left || []).map(f => Object.assign({ hpPct: 1, lunge: 0, shake: 0, hitFlash: 0, scale: 1 }, f));
      this.right = (this.config.right || []).map(f => Object.assign({ hpPct: 1, lunge: 0, shake: 0, hitFlash: 0, scale: 1 }, f));
      this.projectiles = [];
      this.effects = [];
      this.floatTexts = [];
      this.timers = [];
      this.screenShake = 0;
      this.bannerText = '';
      this.t = 0;
      this.lastTs = 0;
      this.destroyed = false;
      this.rafId = null;

      // Preload sprites & portraits immediately
      for (const f of [...this.left, ...this.right]) {
        getSpriteImage(f.spriteKey);
        if (f.portraitSrc) getPortraitImage(f.portraitSrc);
      }
      this.renderFrame(0.016);
      this.loop = this.loop.bind(this);
      if (typeof global.requestAnimationFrame === 'function') {
        this.rafId = global.requestAnimationFrame(this.loop);
      }
    }

    isStealth() {
      if (typeof this.config.isStealth === 'function' && this.config.isStealth()) return true;
      return typeof document !== 'undefined' && document.body.classList.contains('no-art');
    }

    setSpeed(mult) {
      this.speedMult = mult === 2 ? 2 : 1;
    }

    updateHp(side, hpPct) {
      const list = side === 'left' ? this.left : this.right;
      for (const f of list) f.hpPct = Math.max(0, Math.min(1, hpPct));
    }

    triggerAction(side, type, dmgText) {
      if (this.destroyed) return;
      const fromList = side === 'left' ? this.left : this.right;
      const toList = side === 'left' ? this.right : this.left;
      const actor = fromList[0];
      const target = toList[0];
      if (!actor || !target) return;

      const dir = side === 'left' ? 1 : -1;
      actor.lunge = dir * 24;

      if (type === 'heal' || type === 'meditate') {
        for (let i = 0; i < 12; i++) {
          this.effects.push({
            kind: 'heal_mote',
            x: actor.x + (Math.random() - 0.5) * 44,
            y: actor.y - 10 - Math.random() * 45,
            vy: -42 - Math.random() * 25,
            life: 0.75,
            maxLife: 0.75,
            color: '#10b981'
          });
        }
        if (dmgText) this.addFloatText(actor.x, actor.y - 78, dmgText, '#10b981');
        return;
      }

      if (type === 'ultimate' || type === 'talisman' || type === 'spell') {
        this.effects.push({
          kind: 'pillar',
          x: target.x,
          y: target.y,
          life: 0.65,
          maxLife: 0.65,
          color: type === 'talisman' ? '#38bdf8' : '#a855f7'
        });
        target.shake = 12;
        target.hitFlash = 0.35;
        this.screenShake = 6;
        if (dmgText) this.addFloatText(target.x, target.y - 84, dmgText, '#fbbf24');
        return;
      }

      // Flying Sword / Body / Demon projectiles
      const count = type === 'sword' || type === 'strike' ? 3 : 2;
      const color = type === 'demon' || type === 'enemy_hit' ? '#f43f5e' : (type === 'body' || type === 'guard' ? '#f59e0b' : '#38bdf8');
      for (let i = 0; i < count; i++) {
        this.projectiles.push({
          kind: type === 'demon' || type === 'enemy_hit' ? 'crescent' : 'sword',
          x: actor.x + dir * 20,
          y: actor.y - 36 + (i - 1) * 16,
          tx: target.x,
          ty: target.y - 36 + (i - 1) * 10,
          vx: dir * 640,
          life: 0.42,
          color,
          hitDone: false,
          dmgText: i === 0 ? dmgText : '',
          target
        });
      }
      if (type === 'body' || type === 'guard') {
        this.effects.push({ kind: 'ring', x: actor.x, y: actor.y - 30, life: 0.45, maxLife: 0.45, color: '#f59e0b' });
      }
    }

    addFloatText(x, y, text, color) {
      this.floatTexts.push({ x, y, text, color: color || '#ef4444', life: 1.0, maxLife: 1.0 });
    }

    clearTimers() {
      for (const id of this.timers) clearTimeout(id);
      this.timers = [];
    }

    playMatchSequence(match, onDone) {
      this.clearTimers();
      this.bannerText = '';
      this.updateHp('left', 1);
      this.updateHp('right', 1);
      if (!match || !match.a || !match.b) {
        this.bannerText = match && match.a ? `${match.a.name} 轮空晋级` : '';
        if (onDone) onDone();
        return;
      }

      const sp = this.speedMult;
      const aWins = match.winner && match.winner.id === match.a.id;
      const t = ms => Math.round(ms / sp);
      const pathType = p => (p === 'demon' ? 'demon' : (p === 'body' ? 'body' : (p === 'spell' ? 'spell' : 'sword')));

      const steps = [
        [80,   () => { this.triggerAction('left', pathType(match.a.cultPath), `-${Math.round(match.a.basePower * 0.25)}`); this.updateHp('right', 0.78); }],
        [620,  () => { this.triggerAction('right', pathType(match.b.cultPath), `-${Math.round(match.b.basePower * 0.24)}`); this.updateHp('left', 0.75); }],
        [1180, () => { this.triggerAction('left', 'spell', `-${Math.round(match.a.basePower * 0.34)}`); this.updateHp('right', aWins ? 0.42 : 0.56); }],
        [1740, () => { this.triggerAction('right', 'demon', `-${Math.round(match.b.basePower * 0.31)}`); this.updateHp('left', aWins ? 0.52 : 0.30); }],
        [2320, () => {
          if (aWins) {
            this.triggerAction('left', 'ultimate', '绝学破防！');
            this.updateHp('right', 0);
          } else {
            this.triggerAction('right', 'ultimate', '绝学破防！');
            this.updateHp('left', 0);
          }
          this.bannerText = `胜者：${match.winner.name}`;
          if (onDone) onDone();
        }]
      ];
      for (const [delay, fn] of steps) {
        this.timers.push(setTimeout(() => { if (!this.destroyed) fn(); }, t(delay)));
      }
    }

    loop(ts) {
      if (this.destroyed) return;
      const dt = this.lastTs ? Math.min(0.05, (ts - this.lastTs) / 1000) : 0.016;
      this.lastTs = ts;
      this.renderFrame(dt * this.speedMult);
      this.rafId = global.requestAnimationFrame(this.loop);
    }

    renderFrame(dt) {
      this.t += dt;
      if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - dt * 24);

      for (const f of [...this.left, ...this.right]) {
        if (f.lunge !== 0) f.lunge *= Math.pow(0.05, dt * 3);
        if (Math.abs(f.lunge) < 0.3) f.lunge = 0;
        if (f.shake > 0) f.shake = Math.max(0, f.shake - dt * 28);
        if (f.hitFlash > 0) f.hitFlash = Math.max(0, f.hitFlash - dt * 2);
      }

      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const p = this.projectiles[i];
        p.x += p.vx * dt;
        p.y += (p.vy || 0) * dt;
        p.life -= dt;
        const dist = Math.hypot(p.x - p.tx, p.y - p.ty);
        if (!p.hitDone && (dist < 28 || p.life <= 0.04) && p.target) {
          p.hitDone = true;
          p.target.shake = 9;
          p.target.hitFlash = 0.25;
          if (p.dmgText) this.addFloatText(p.target.x, p.target.y - 72, p.dmgText, p.color);
          this.effects.push({ kind: 'ring', x: p.tx, y: p.ty, life: 0.3, maxLife: 0.3, color: p.color });
          p.life = Math.min(p.life, 0.02);
        }
        if (p.life <= 0) this.projectiles.splice(i, 1);
      }

      for (let i = this.effects.length - 1; i >= 0; i--) {
        const ef = this.effects[i];
        ef.life -= dt;
        if (ef.vy) ef.y += ef.vy * dt;
        if (ef.life <= 0) this.effects.splice(i, 1);
      }

      for (let i = this.floatTexts.length - 1; i >= 0; i--) {
        const ft = this.floatTexts[i];
        ft.y -= 28 * dt;
        ft.life -= dt;
        if (ft.life <= 0) this.floatTexts.splice(i, 1);
      }

      if (!this.ctx || !this.canvas) return;
      if (this.isStealth()) {
        this.drawStealthChart();
      } else {
        this.drawArena();
      }
    }

    drawStealthChart() {
      const ctx = this.ctx;
      const W = this.canvas.width;
      const H = this.canvas.height;
      const isDark = typeof document !== 'undefined' && document.body.classList.contains('theme-dark');
      ctx.save();
      ctx.fillStyle = isDark ? '#181b22' : '#ffffff';
      ctx.fillRect(0, 0, W, H);

      ctx.strokeStyle = isDark ? '#2a303c' : '#e5e7eb';
      ctx.lineWidth = 1;
      for (let y = 36; y < H - 24; y += 34) {
        ctx.beginPath(); ctx.moveTo(42, y); ctx.lineTo(W - 20, y); ctx.stroke();
      }
      ctx.fillStyle = isDark ? '#9ca3af' : '#4b5563';
      ctx.font = '600 11px sans-serif';
      ctx.fillText('Cluster Load-Test & SLA Throughput (QPS / P99 ms)', 44, 22);

      const drawWave = (color, amp, freq, phase, basePct) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let x = 42; x <= W - 24; x += 12) {
          const val = Math.sin((x * freq) + this.t * 2 + phase) * amp;
          const y = H * (1 - basePct * 0.72 - 0.14) + val;
          if (x === 42) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      };
      const lHp = this.left[0] ? this.left[0].hpPct : 0.8;
      const rHp = this.right[0] ? this.right[0].hpPct : 0.6;
      drawWave('#3370ff', 10, 0.024, 0, lHp);
      drawWave('#dc2626', 12, 0.031, 1.8, rHp);

      ctx.fillStyle = '#3370ff';
      ctx.fillText(`Primary Node: ${Math.round(lHp * 100)}% SLA`, 44, H - 8);
      ctx.fillStyle = '#dc2626';
      ctx.fillText(`Peer Node: ${Math.round(rHp * 100)}% Load`, 220, H - 8);
      ctx.restore();
    }

    drawArena() {
      const ctx = this.ctx;
      const W = this.canvas.width;
      const H = this.canvas.height;
      ctx.save();
      if (this.screenShake > 0) {
        ctx.translate((Math.random() - 0.5) * this.screenShake, (Math.random() - 0.5) * this.screenShake);
      }

      // 1. Sky & Mist Mountain Backdrop
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      if (this.mode === 'war') {
        sky.addColorStop(0, '#0f172a');
        sky.addColorStop(0.65, '#1e293b');
        sky.addColorStop(1, '#334155');
      } else {
        sky.addColorStop(0, '#e2ece9');
        sky.addColorStop(0.55, '#eef3f2');
        sky.addColorStop(1, '#cbd5e1');
      }
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);
      const arenaBg = getArenaBgImage(this.mode);
      if (arenaBg && arenaBg._loaded) {
        ctx.drawImage(arenaBg, 0, 0, W, H);
        ctx.fillStyle = this.mode === 'war' ? 'rgba(15, 23, 42, 0.24)' : 'rgba(15, 23, 42, 0.14)';
        ctx.fillRect(0, 0, W, H);
      } else {
        // Distant misty peaks silhouette (procedural fallback)
        ctx.fillStyle = this.mode === 'war' ? 'rgba(30, 41, 59, 0.85)' : 'rgba(148, 163, 184, 0.30)';
        ctx.beginPath();
        ctx.moveTo(0, H - 45);
        ctx.lineTo(110, H - 108);
        ctx.lineTo(240, H - 62);
        ctx.lineTo(390, H - 122);
        ctx.lineTo(540, H - 70);
        ctx.lineTo(680, H - 110);
        ctx.lineTo(W, H - 55);
        ctx.lineTo(W, H);
        ctx.lineTo(0, H);
        ctx.closePath();
        ctx.fill();

        // Stone Martial Platform Floor
        const floorGrad = ctx.createLinearGradient(0, H - 52, 0, H);
        floorGrad.addColorStop(0, this.mode === 'war' ? '#334155' : '#94a3b8');
        floorGrad.addColorStop(1, this.mode === 'war' ? '#1e293b' : '#64748b');
        ctx.fillStyle = floorGrad;
        ctx.fillRect(0, H - 52, W, 52);
      }

      // Arena center ring
      if (this.mode !== 'war') {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(W / 2, H - 24, 150, 18, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (this.arrayPct > 0) {
        // Sect Guard Array Jade Dome on left side
        ctx.save();
        ctx.strokeStyle = `rgba(16, 185, 129, ${0.25 + this.arrayPct * 0.55})`;
        ctx.fillStyle = `rgba(16, 185, 129, ${0.06 + this.arrayPct * 0.08})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        const domeR = Math.min(Math.round(W * 0.28), Math.max(165, H - 55));
        ctx.arc(Math.round(W * 0.22), H - 16, domeR, Math.PI, 0);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // 2. Draw Left & Right Formations (defer nameplates/HP bars until after VFX)
      const nameplates = [];
      const drawFighter = (f, idx, isRight) => {
        const bob = Math.sin(this.t * 3.1 + idx * 1.3) * 2.5;
        const shk = f.shake > 0 ? Math.sin(this.t * 50) * f.shake * 0.5 : 0;
        const fx = f.x + f.lunge + shk;
        const fy = f.y + bob;
        const aura = PATH_COLORS[f.spriteKey] || '#38bdf8';

        // Ground shadow & spirit aura ring
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.beginPath();
        ctx.ellipse(fx, f.y + 4, 24 * f.scale, 6 * f.scale, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = aura;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(fx, f.y + 4, 29 * f.scale, 7.5 * f.scale, 0, 0, Math.PI * 2);
        ctx.stroke();

        const img = getSpriteImage(f.spriteKey);
        const portImg = f.portraitSrc ? getPortraitImage(f.portraitSrc) : null;
        const hasSprite = !!(img && img._loaded);
        const size = Math.round((hasSprite ? 110 : 92) * (f.scale || 1));
        nameplates.push({ fx, fy, size, f, isRight });
        const pal = ROBE_PALETTE[f.spriteKey] || ROBE_PALETTE.sp_sword;
        const sway = Math.sin(this.t * 3.8 + idx) * 3.5;

        ctx.save();
        ctx.translate(fx, fy);
        if (isRight) ctx.scale(-1, 1);
        if (f.hpPct <= 0) ctx.globalAlpha = 0.35;
        if (hasSprite) {
          ctx.drawImage(img, -size / 2, -size + 6, size, size);
        } else {
          const s = f.scale || 1;
          // 1. Fluttering back sash ribbon
          ctx.strokeStyle = pal.sash;
          ctx.lineWidth = 4 * s;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(-4 * s, -48 * s);
          ctx.quadraticCurveTo(-24 * s, -36 * s + sway, -32 * s, -16 * s - sway);
          ctx.stroke();

          // 2. Layered Xianxia Martial/Taoist Robe Body
          ctx.fillStyle = pal.robe;
          ctx.strokeStyle = pal.trim;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(-11 * s, -52 * s);
          ctx.lineTo(11 * s, -52 * s);
          ctx.lineTo(19 * s, -6 * s);
          ctx.quadraticCurveTo(0, -1 * s, -19 * s, -6 * s);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Inner collar & gold/trim sash belt
          ctx.strokeStyle = pal.trim;
          ctx.lineWidth = 2 * s;
          ctx.beginPath();
          ctx.moveTo(-8 * s, -51 * s);
          ctx.lineTo(0, -34 * s);
          ctx.lineTo(8 * s, -51 * s);
          ctx.stroke();
          ctx.fillStyle = pal.trim;
          ctx.fillRect(-11 * s, -34 * s, 22 * s, 4 * s);

          // 3. Path-specific 2D Weapon / Artifact
          ctx.save();
          if (pal.weapon === 'sword' || pal.weapon === 'halberd') {
            ctx.translate(18 * s, -38 * s);
            ctx.rotate(-0.45 + Math.sin(this.t * 4 + idx) * 0.08);
            ctx.fillStyle = '#e0f2fe';
            ctx.strokeStyle = aura;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(0, -34 * s);
            ctx.lineTo(3.5 * s, 0);
            ctx.lineTo(-3.5 * s, 0);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = pal.trim;
            ctx.fillRect(-7 * s, 0, 14 * s, 3 * s);
          } else if (pal.weapon === 'saber') {
            ctx.translate(19 * s, -36 * s);
            ctx.rotate(-0.3);
            ctx.strokeStyle = '#fb7185';
            ctx.lineWidth = 4 * s;
            ctx.beginPath();
            ctx.arc(-6 * s, -12 * s, 18 * s, -0.7, 0.8);
            ctx.stroke();
          } else if (pal.weapon === 'orb') {
            const oy = -42 * s + Math.sin(this.t * 5) * 3;
            ctx.fillStyle = aura;
            ctx.beginPath();
            ctx.arc(20 * s, oy, 7 * s, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#fde047';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(20 * s, oy, 11 * s, 0, Math.PI * 1.4);
            ctx.stroke();
          } else if (pal.weapon === 'cauldron') {
            ctx.fillStyle = '#d97706';
            ctx.strokeStyle = '#34d399';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(19 * s, -32 * s, 8 * s, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          } else if (pal.weapon === 'fan') {
            ctx.fillStyle = '#ccfbf1';
            ctx.strokeStyle = '#14b8a6';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(15 * s, -30 * s);
            ctx.arc(15 * s, -30 * s, 14 * s, -1.2, 0.1);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          } else if (pal.weapon === 'fist') {
            ctx.fillStyle = 'rgba(245, 158, 11, 0.45)';
            ctx.strokeStyle = '#fbbf24';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(16 * s, -34 * s, 8 * s, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          } else {
            ctx.strokeStyle = pal.trim;
            ctx.lineWidth = 2.5 * s;
            ctx.beginPath();
            ctx.moveTo(16 * s, -8 * s);
            ctx.lineTo(19 * s, -54 * s);
            ctx.stroke();
            ctx.fillStyle = aura;
            ctx.beginPath();
            ctx.arc(19 * s, -56 * s, 5 * s, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();

          // 4. Head Medallion (Actual Flow-Painted Portrait Clipped + Jade/Gold Frame)
          const hr = 18 * s;
          const hy = -68 * s;
          ctx.save();
          ctx.beginPath();
          ctx.arc(0, hy, hr, 0, Math.PI * 2);
          ctx.closePath();
          ctx.clip();
          if (isRight) ctx.scale(-1, 1); // Keep portrait face orientation upright & un-distorted
          if (portImg && portImg._loaded) {
            ctx.drawImage(portImg, -hr, hy - hr, hr * 2, hr * 2);
          } else {
            ctx.fillStyle = pal.robe;
            ctx.fillRect(-hr, hy - hr, hr * 2, hr * 2);
          }
          ctx.restore();
          ctx.strokeStyle = pal.trim;
          ctx.lineWidth = 2.2 * s;
          ctx.beginPath();
          ctx.arc(0, hy, hr, 0, Math.PI * 2);
          ctx.stroke();
        }
        if (f.hitFlash > 0) {
          ctx.fillStyle = `rgba(255,255,255,${f.hitFlash * 0.65})`;
          ctx.beginPath();
          ctx.arc(0, -size * 0.45, size * 0.32, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      };

      const drawNameplate = ({ fx, fy, size, f, isRight }) => {
        // Nameplate & mini HP bar (drawn above projectiles/effects so VFX never clips text)
        const barW = 54;
        const bx = fx - barW / 2;
        const by = fy - size - 8;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
        ctx.fillRect(bx - 1, by - 1, barW + 2, 7);
        ctx.fillStyle = isRight ? '#ef4444' : '#10b981';
        ctx.fillRect(bx, by, Math.round(barW * Math.max(0, f.hpPct)), 5);

        const label = f.name || '';
        ctx.font = '600 10.5px sans-serif';
        ctx.textAlign = 'center';
        if (label) {
          const tw = Math.ceil(ctx.measureText(label).width);
          const pw = tw + 10;
          const ph = 15;
          const px = fx - pw / 2;
          const py = by - 17;
          ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
          if (typeof ctx.roundRect === 'function') {
            ctx.beginPath();
            ctx.roundRect(px, py, pw, ph, 4);
            ctx.fill();
          } else {
            ctx.fillRect(px, py, pw, ph);
          }
          ctx.fillStyle = '#f8fafc';
          ctx.fillText(label, fx, by - 6);
        }
      };

      this.left.forEach((f, idx) => drawFighter(f, idx, false));
      this.right.forEach((f, idx) => drawFighter(f, idx, true));

      // 3. Draw Projectiles (Flying Swords & Demon Crescents rotated along velocity vector)
      for (const p of this.projectiles) {
        ctx.save();
        ctx.translate(p.x, p.y);
        const angle = Math.atan2(p.vy || 0, p.vx || 1);
        ctx.rotate(angle);
        ctx.fillStyle = p.color;
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1.5;
        if (p.kind === 'sword') {
          ctx.beginPath();
          ctx.moveTo(22, 0);
          ctx.lineTo(-14, -4);
          ctx.lineTo(-10, 0);
          ctx.lineTo(-14, 4);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, 14, -Math.PI * 0.45, Math.PI * 0.45);
          ctx.lineWidth = 4;
          ctx.strokeStyle = p.color;
          ctx.stroke();
        }
        ctx.restore();
      }

      // 4. Draw Effects (Lightning Pillar, Impact Rings, Heal Motes)
      for (const ef of this.effects) {
        const alpha = Math.max(0, ef.life / ef.maxLife);
        ctx.save();
        if (ef.kind === 'pillar') {
          const w = 34 * (1 - alpha * 0.3);
          const grad = ctx.createLinearGradient(ef.x - w, 0, ef.x + w, 0);
          grad.addColorStop(0, 'transparent');
          grad.addColorStop(0.5, ef.color);
          grad.addColorStop(1, 'transparent');
          ctx.globalAlpha = alpha;
          ctx.fillStyle = grad;
          ctx.fillRect(ef.x - w, 0, w * 2, ef.y + 8);
          ctx.fillStyle = '#fff';
          ctx.fillRect(ef.x - 4, 0, 8, ef.y + 8);
        } else if (ef.kind === 'ring') {
          ctx.globalAlpha = alpha;
          ctx.strokeStyle = ef.color;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(ef.x, ef.y, 12 + (1 - alpha) * 28, 0, Math.PI * 2);
          ctx.stroke();
        } else if (ef.kind === 'heal_mote') {
          ctx.globalAlpha = alpha;
          ctx.fillStyle = ef.color;
          ctx.beginPath();
          ctx.arc(ef.x, ef.y, 4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 4b. v10 Signature Ultimate VFX (below nameplates so text stays crisp)
      if (typeof this.drawUltEffects === 'function') {
        this.drawUltEffects(ctx, W, H);
      }

      // 4c. Fighter Nameplates & HP Bars above VFX
      nameplates.forEach(drawNameplate);

      // 5. Floating Damage / Heal Texts
      for (const ft of this.floatTexts) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
        ctx.font = '800 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = 'rgba(0,0,0,0.65)';
        ctx.lineWidth = 3;
        ctx.strokeText(ft.text, ft.x, ft.y);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
      }

      // 6. Victory Banner on Canvas
      if (this.bannerText) {
        ctx.save();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
        ctx.fillRect(W / 2 - 120, 12, 240, 28);
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(W / 2 - 120, 12, 240, 28);
        ctx.fillStyle = '#fde047';
        ctx.font = '700 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(this.bannerText, W / 2, 31);
        ctx.restore();
      }
      ctx.restore();
    }

    destroy() {
      this.destroyed = true;
      this.clearTimers();
      if (this.rafId && typeof global.cancelAnimationFrame === 'function') {
        global.cancelAnimationFrame(this.rafId);
      }
      this.rafId = null;
    }
  }

  SectOA.Battle2D = {
    BattleStage,
    spriteKeyForPath,
    enemySpriteKey
  };
})(typeof window !== 'undefined' ? window : globalThis);
