(function (global) {
  'use strict';

  const SectOA = global.SectOA = global.SectOA || {};
  const DATA = SectOA.DATA;
  const UI = SectOA.UI;
  if (!UI || !DATA) return;

  const proto = UI.prototype;

  function escHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  const origApplyPrefs = proto.applyPrefs;
  const origBindStatic = proto.bindStaticEvents;
  const origPlayClick = proto.playClick;
  const origSwitchTab = proto.switchTab;
  const origRender = proto.render;
  const origRenderActive = proto.renderActiveView;
  const origRenderRail = proto.renderRailBadges;
  const origRenderWorld = proto.renderWorld;
  const origRenderEstate = proto.renderEstate;
  const origRenderMaster = proto.renderMaster;
  const origRenderReinc = proto.renderReincarnation;
  const origRenderModals = proto.renderModals;
  const origApplyHash = proto.applyHashHooks;
  const origToggleBoss = proto.toggleBossKey;

  // 1. WebAudio SFX Sync & Achievement Notifications
  proto.applyPrefs = function () {
    origApplyPrefs.call(this);
    if (SectOA.AudioV10) SectOA.AudioV10.setEnabled(!!this.soundEnabled);
  };

  proto.playClick = function (freq) {
    if (this.soundEnabled && SectOA.AudioV10) {
      const idx = Math.round(((freq || 520) - 480) / 45);
      SectOA.AudioV10.playPluck(Math.max(0, idx));
      return;
    }
    origPlayClick.call(this, freq);
  };

  proto.bindStaticEvents = function () {
    origBindStatic.call(this);
    this.v10MapZoom = this.v10MapZoom || 1;
    this.v10MapPan = this.v10MapPan || { x: 0, y: 0 };
    this.v10MapFullscreen = false;
    this.v11CodexTab = this.v11CodexTab || 'achievements';
    this._v10Drag = null;
    if (!this._v10DragListenersBound) {
      this._v10DragListenersBound = true;
      global.addEventListener('mousemove', e => {
        const d = this._v10Drag;
        if (!d) return;
        const dx = e.clientX - d.startX;
        const dy = e.clientY - d.startY;
        if (Math.hypot(dx, dy) > 4) {
          this.v10MapPan = { x: d.originX + dx, y: d.originY + dy };
          if (typeof d.apply === 'function') d.apply();
        }
      });
      global.addEventListener('mouseup', () => {
        this._v10Drag = null;
      });
    }
  };

  proto.toggleBossKey = function (force) {
    if (this.v10MapFullscreen && force === undefined) {
      this.v10MapFullscreen = false;
      this.renderWorld();
      return;
    }
    origToggleBoss.call(this, force);
  };

  proto.switchTab = function (tab) {
    origSwitchTab.call(this, tab);
    if (this.soundEnabled && SectOA.AudioV10) {
      SectOA.AudioV10.playPluck(2);
    }
  };

  proto.render = function () {
    origRender.call(this);
    const r = this.engine && this.engine.run;
    if (r && Array.isArray(r.recentAchievements) && r.recentAchievements.length) {
      const items = r.recentAchievements.splice(0, r.recentAchievements.length);
      items.forEach(a => this.toast(`🏆 成就解锁【${a.name}】+${a.daoReward} 轮回点！`));
      if (this.soundEnabled && SectOA.AudioV10) SectOA.AudioV10.playAchieve();
    }
  };

  proto.renderRailBadges = function () {
    origRenderRail.call(this);
    const b = document.getElementById('badge-codex');
    if (b && typeof this.engine.getAscensionStatus === 'function') {
      b.classList.toggle('hidden', !this.engine.getAscensionStatus().canAscend);
    }
  };

  proto.renderActiveView = function () {
    if (this.activeTab === 'codex') {
      this.renderCodex();
      return;
    }
    origRenderActive.call(this);
  };

  // 2. Qingzhou Big World Map Overhaul (Fullscreen + Wheel Zoom + Drag Pan + Crisp Label Pills)
  proto.renderWorld = function () {
    origRenderWorld.call(this);
    const canvas = document.getElementById('world-canvas');
    if (!canvas) return;
    const svg = canvas.querySelector('.qingzhou-map-svg');
    const oldWrap = canvas.querySelector('.qingzhou-map-wrap');
    const mapCard = oldWrap ? oldWrap.closest('.panel-card') : null;
    if (!svg || !oldWrap || !mapCard) return;

    mapCard.classList.add('v10-map-card');
    mapCard.classList.toggle('map-fullscreen', !!this.v10MapFullscreen);

    // Enlarge SVG pins & add readable pill backgrounds behind every label + sub-label
    svg.querySelectorAll('.map-node').forEach(g => {
      const type = g.getAttribute('data-map-type');
      const circle = g.querySelector('circle');
      if (circle) {
        const newR = type === 'home' ? 17 : (type === 'sect' ? 14 : 11.5);
        circle.setAttribute('r', String(newR));
        if (g.classList.contains('selected') && !g.querySelector('.v10-node-pulse')) {
          const pulse = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
          pulse.setAttribute('r', String(newR + 6));
          pulse.setAttribute('class', 'v10-node-pulse');
          g.insertBefore(pulse, circle);
        }
      }
      const lbl = g.querySelector('.map-node-label');
      if (lbl && !g.querySelector('.v10-node-pill')) {
        const txt = (lbl.textContent || '').trim();
        const rVal = circle ? Number(circle.getAttribute('r') || 12) : 12;
        lbl.setAttribute('y', String(rVal + 17));
        const pw = Math.max(46, Math.round(txt.length * 13.5 + 14));
        const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
        rect.setAttribute('x', String(-pw / 2));
        rect.setAttribute('y', String(rVal + 4));
        rect.setAttribute('width', String(pw));
        rect.setAttribute('height', '18');
        rect.setAttribute('rx', '5');
        rect.setAttribute('class', 'v10-node-pill');
        g.insertBefore(rect, lbl);
      }
      const sub = g.querySelector('.map-node-sub');
      if (sub && !g.querySelector('.v10-node-sub-pill')) {
        const stxt = (sub.textContent || '').trim();
        const rVal = circle ? Number(circle.getAttribute('r') || 12) : 12;
        sub.setAttribute('y', String(-rVal - 7));
        const spw = Math.max(36, Math.round(stxt.length * 10.5 + 12));
        const srect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
        srect.setAttribute('x', String(-spw / 2));
        srect.setAttribute('y', String(-rVal - 18));
        srect.setAttribute('width', String(spw));
        srect.setAttribute('height', '14');
        srect.setAttribute('rx', '4');
        srect.setAttribute('class', 'v10-node-sub-pill');
        g.insertBefore(srect, sub);
      }
    });

    // Replace tight wrap with interactive zoom/pan viewport
    const viewport = document.createElement('div');
    viewport.className = 'v10-map-viewport';
    viewport.innerHTML = `
      <div class="v10-map-toolbar">
        <span class="v10-map-zoom-badge tabular" id="v10-zoom-badge">${Math.round((this.v10MapZoom || 1) * 100)}%</span>
        <button class="btn-ghost-sm" id="v10-btn-zoom-in" title="放大地图">放大 +</button>
        <button class="btn-ghost-sm" id="v10-btn-zoom-out" title="缩小地图">缩小 -</button>
        <button class="btn-ghost-sm" id="v10-btn-zoom-reset" title="恢复居中视角">重置</button>
        <button class="${this.v10MapFullscreen ? 'btn-primary-xs' : 'btn-amber-sm'}" id="v10-btn-map-full">${this.v10MapFullscreen ? '退出全屏' : '全屏览图'}</button>
      </div>
      <div class="v10-map-stage" id="v10-map-stage"></div>
      <div class="v10-map-hint">滚轮缩放 · 拖拽移动视野 · 点击任意宗门/坊市/灵矿查看与出征</div>
    `;
    oldWrap.replaceWith(viewport);
    const stage = viewport.querySelector('#v10-map-stage');
    stage.appendChild(svg);

    const applyTransform = () => {
      const z = this.v10MapZoom || 1;
      const maxPanX = (z - 1) * viewport.clientWidth * 0.45;
      const maxPanY = (z - 1) * viewport.clientHeight * 0.45;
      this.v10MapPan.x = Math.max(-maxPanX, Math.min(maxPanX, this.v10MapPan.x || 0));
      this.v10MapPan.y = Math.max(-maxPanY, Math.min(maxPanY, this.v10MapPan.y || 0));
      stage.style.transform = `translate(${this.v10MapPan.x}px, ${this.v10MapPan.y}px) scale(${z})`;
      const zb = viewport.querySelector('#v10-zoom-badge');
      if (zb) zb.textContent = `${Math.round(z * 100)}%`;
    };
    applyTransform();

    viewport.querySelector('#v10-btn-zoom-in').addEventListener('click', e => {
      e.stopPropagation();
      this.v10MapZoom = Math.min(2.4, +((this.v10MapZoom || 1) + 0.25).toFixed(2));
      applyTransform();
    });
    viewport.querySelector('#v10-btn-zoom-out').addEventListener('click', e => {
      e.stopPropagation();
      this.v10MapZoom = Math.max(1, +((this.v10MapZoom || 1) - 0.25).toFixed(2));
      applyTransform();
    });
    viewport.querySelector('#v10-btn-zoom-reset').addEventListener('click', e => {
      e.stopPropagation();
      this.v10MapZoom = 1;
      this.v10MapPan = { x: 0, y: 0 };
      applyTransform();
    });
    viewport.querySelector('#v10-btn-map-full').addEventListener('click', e => {
      e.stopPropagation();
      this.v10MapFullscreen = !this.v10MapFullscreen;
      this.renderWorld();
    });

    viewport.addEventListener('wheel', e => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.16 : -0.16;
      this.v10MapZoom = Math.max(1, Math.min(2.4, +((this.v10MapZoom || 1) + delta).toFixed(2)));
      applyTransform();
    }, { passive: false });

    viewport.addEventListener('mousedown', e => {
      if (e.target.closest('.v10-map-toolbar') || e.target.closest('.map-node')) return;
      this._v10Drag = {
        startX: e.clientX,
        startY: e.clientY,
        originX: this.v10MapPan.x || 0,
        originY: this.v10MapPan.y || 0,
        apply: applyTransform
      };
    });
  };

  // 3. v10 Dynamic Sect Hall Panorama Landmarks
  proto.renderEstate = function () {
    origRenderEstate.call(this);
    const canvas = document.getElementById('estate-canvas');
    if (!canvas) return;
    const oldBanner = canvas.querySelector('.hero-banner');
    if (!oldBanner) return;

    const r = this.engine.run;
    const territory = this.engine.getShopTerritory();
    const terrImg = DATA.ASSETS.territories[r.territoryId];
    const beastLvl = (r.beast && r.beast.hatched) ? Math.max(1, r.beast.stage || 1) : 0;

    const landmarksHtml = (DATA.ESTATE_LANDMARKS || []).map(lm => {
      const lvl = lm.id === 'beast' ? beastLvl : this.engine.getBuildingLevel(lm.id);
      const tierCls = lvl >= 5 ? 'tier-4' : (lvl >= 3 ? 'tier-3' : (lvl >= 2 ? 'tier-2' : (lvl >= 1 ? 'tier-1' : 'tier-0')));
      const stageTitle = (lm.tierNames && lm.tierNames[Math.min(lvl, lm.tierNames.length - 1)]) || lm.name;
      return `
        <button class="v10-landmark ${tierCls}" data-v10-lm="${lm.id}" style="left:${lm.x}%;top:${lm.y}%" title="${escHtml(stageTitle)} (点击定位基建)">
          <span>${escHtml(lm.name)}</span>
          <span class="v10-landmark-lvl">${lvl === 0 ? '未建' : `Lv.${lvl}`}</span>
        </button>
      `;
    }).join('');

    const pano = document.createElement('div');
    pano.className = 'v10-estate-panorama';
    pano.innerHTML = `
      <img class="v10-pano-bg art-img" src="${escHtml(terrImg)}" alt="${escHtml(territory.name)}" onerror="this.remove()" />
      <div class="v10-pano-veil"></div>
      ${landmarksHtml}
      <div class="v10-pano-footer">
        <div class="hero-banner-title">${escHtml(this.t(r.sectName))} · ${escHtml(this.t(territory.name))}（宗门动态山门全景）</div>
        <div class="hero-banner-sub tabular">
          <span>第 ${this.engine.currentYear()} 年 · ${(r.tick % 12) + 1} 旬</span>
          <span>总战力 ${this.engine.getSectTotalPower()}</span>
          <span>灵石 ${r.stones} (${this.engine.estimateIncomePerTick() >= 0 ? '+' : ''}${this.engine.estimateIncomePerTick()}/旬)</span>
          <span>灵草 ${r.herbs} (+${this.engine.estimateHerbsPerTick()}/旬)</span>
        </div>
      </div>
    `;
    oldBanner.replaceWith(pano);

    pano.querySelectorAll('[data-v10-lm]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.v10Lm;
        let targetEl = null;
        if (id === 'beast') {
          targetEl = canvas.querySelector('#v3-btn-hatch-beast, #v3-btn-feed-beast-food')?.closest('.panel-card');
        } else {
          const bBtn = canvas.querySelector(`[data-upgrade-bld="${id}"]`);
          targetEl = bBtn ? bBtn.closest('.building-card') : null;
        }
        if (targetEl) {
          targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
          targetEl.classList.remove('v10-bld-flash');
          void targetEl.offsetWidth;
          targetEl.classList.add('v10-bld-flash');
        }
      });
    });
  };

  // 4. Master Palace: Ascension Realm Endgame Panel & True Immortal Seal
  proto.renderMaster = function () {
    origRenderMaster.call(this);
    const canvas = document.getElementById('master-canvas');
    if (!canvas || typeof this.engine.getAscensionStatus !== 'function') return;

    const st = this.engine.getAscensionStatus();
    const anchor = canvas.querySelector('#v9-auto-panel') || canvas.querySelector('.master-hero');
    if (!anchor) return;

    const badgeText = st.ascensions > 0
      ? `<span class="v11-ascend-badge">✨ 已历飞升 ${st.ascensions} 劫</span>`
      : '';

    const ascHtml = `
      <div class="panel-card v11-ascend-panel" id="v11-ascend-panel">
        <div class="panel-head">
          <div>
            <span class="panel-title">问道飞升 · 登临上界终极试炼 ${badgeText}</span>
            <div class="panel-sub">境界、开宗年限、宗门威望与历劫印记四项同时达成后，方可引动飞升仙光、解锁仙界专属轮回词条！</div>
          </div>
          <button class="${st.canAscend ? 'btn-amber-sm' : 'btn-ghost-sm'}" id="v11-btn-ascend" ${st.canAscend ? '' : 'disabled'}>
            ${st.canAscend ? '引动接引仙门 ✨' : '飞升机缘未至'}
          </button>
        </div>
        <div class="v11-ascend-reqs">
          <div class="trait-box" style="margin-bottom:0">
            <div class="trait-box-head">
              <strong>一、大乘道果境</strong>
              <span class="badge-pill ${st.realmOk ? 'badge-green' : 'badge-gray'}">${st.realmOk ? '已达成' : escHtml(st.realmName)}</span>
            </div>
            <div class="trait-box-desc">需掌门踏入【大乘期】或【渡劫期】</div>
          </div>
          <div class="trait-box" style="margin-bottom:0">
            <div class="trait-box-head">
              <strong>二、青州宗门威望</strong>
              <span class="badge-pill ${st.fameOk ? 'badge-green' : 'badge-gray'}">${st.fameOk ? '已达成' : `战${st.totalPower}/5000`}</span>
            </div>
            <div class="trait-box-desc">总战力 ≥ 5,000 或 掌门威望 ≥ 600</div>
          </div>
          <div class="trait-box" style="margin-bottom:0">
            <div class="trait-box-head">
              <strong>三、青州历劫印记</strong>
              <span class="badge-pill ${st.deedOk ? 'badge-green' : 'badge-gray'}">${st.deedOk ? '已达成' : `传记${st.finishedStories}卷`}</span>
            </div>
            <div class="trait-box-desc">完结 1 卷大剧情或收服 1 处附属宗门</div>
          </div>
          <div class="trait-box" style="margin-bottom:0">
            <div class="trait-box-head">
              <strong>四、开宗年限</strong>
              <span class="badge-pill ${st.yearOk ? 'badge-green' : 'badge-gray'}">${st.yearOk ? '已达成' : `第${st.currentYear}/10年`}</span>
            </div>
            <div class="trait-box-desc">宗门立世满 10 年</div>
          </div>
        </div>
      </div>
    `;
    anchor.insertAdjacentHTML('afterend', ascHtml);

    const ascBtn = document.getElementById('v11-btn-ascend');
    if (ascBtn) {
      ascBtn.addEventListener('click', () => {
        const res = this.engine.openAscensionCeremony();
        if (!res.ok) this.toast(res.msg);
      });
    }
  };

  // 5. Reincarnation Shop: Badge Ascension-Locked Perks
  proto.renderReincarnation = function () {
    origRenderReinc.call(this);
    const canvas = document.getElementById('reincarnation-canvas');
    if (!canvas) return;
    const ascCnt = (this.engine.meta && this.engine.meta.ascensions) || 0;
    if (ascCnt >= 1) return;

    const lockedIds = new Set([
      ...(DATA.SHOP_CONSTITUTIONS || []).filter(x => x.requiresAscension).map(x => `constitutions:${x.id}`),
      ...(DATA.SHOP_HEIRLOOMS || []).filter(x => x.requiresAscension).map(x => x.id)
    ]);
    canvas.querySelectorAll('[data-v9-perk], [data-v9-heir]').forEach(btn => {
      const key = btn.dataset.v9Perk || btn.dataset.v9Heir;
      if (lockedIds.has(key)) {
        btn.disabled = true;
        btn.textContent = '🔒 需完成飞升解锁';
      }
    });
  };

  // 6. v11 Codex & Achievements Hall View
  proto.renderCodex = function () {
    const canvas = document.getElementById('codex-canvas');
    if (!canvas) return;
    if (typeof this.engine.syncCodexAndAchievements === 'function') {
      this.engine.syncCodexAndAchievements(true);
    }

    const meta = this.engine.meta;
    const codex = meta.codex || { constitutions: [], manuals: [], legends: [], artifactTiers: [] };
    const achUnlocked = meta.achievements || [];
    const allAch = DATA.ACHIEVEMENTS || [];
    const allConsts = [...DATA.CONSTITUTIONS, ...(DATA.EXTRA_CONSTITUTIONS || [])];
    const allManuals = DATA.MANUALS || [];
    const allLegends = (DATA.WORLD_NPCS || []).filter(n => n.isLegend);
    const tab = this.v11CodexTab || 'achievements';

    const storiesHtml = (DATA.STORY_CHAINS || []).map(ch => {
      const done = (this.engine.run.storyProgress && this.engine.run.storyProgress[ch.id]) || 0;
      const tot = ch.chapters.length;
      return `
        <div class="v11-ach-card ${done >= tot ? 'unlocked' : ''}">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
            <strong style="font-size:13px">${escHtml(ch.title)}</strong>
            <span class="badge-pill ${done >= tot ? 'badge-amber' : 'badge-blue'}">${done >= tot ? '全卷完结' : `进度 ${done}/${tot}折`}</span>
          </div>
          <div style="font-size:11.5px;color:var(--text-secondary)">${escHtml(ch.subtitle)}（第 ${ch.minYear} 年起触发）</div>
        </div>
      `;
    }).join('');

    let bodyHtml = '';
    if (tab === 'achievements') {
      bodyHtml = `
        <div class="v11-codex-grid">
          ${allAch.map(a => {
            const ok = achUnlocked.includes(a.id);
            return `
              <div class="v11-ach-card ${ok ? 'unlocked' : 'locked'}">
                <div>
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
                    <strong style="font-size:13px">${ok ? '🏆' : '🔒'} ${escHtml(a.name)}</strong>
                    <span class="badge-pill ${ok ? 'badge-amber' : 'badge-gray'}">+${a.daoReward} 轮回点</span>
                  </div>
                  <div style="font-size:11px;color:var(--accent);margin-top:2px">${escHtml(a.cat)}</div>
                  <div style="font-size:11.5px;color:var(--text-secondary);margin-top:4px">${escHtml(a.desc)}</div>
                </div>
                <div style="font-size:11px;font-weight:700;color:${ok ? 'var(--green)' : 'var(--text-muted)'}">${ok ? '已永久达成' : '尚未达成'}</div>
              </div>
            `;
          }).join('')}
        </div>
      `;
    } else if (tab === 'constitutions') {
      bodyHtml = `
        <div class="v11-codex-grid">
          ${allConsts.map(c => {
            const seen = codex.constitutions.includes(c.id);
            return `
              <div class="v11-ach-card ${seen ? 'unlocked' : 'locked'}">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
                  <strong style="font-size:13px">${escHtml(c.name)}</strong>
                  ${this.rarityBadge(c.rarity || '普通')}
                </div>
                <div style="font-size:11.5px;color:var(--text-secondary);margin-top:4px">${seen ? escHtml(c.desc) : '尚未在掌门或门下弟子中遭遇此体质'}</div>
              </div>
            `;
          }).join('')}
        </div>
      `;
    } else if (tab === 'manuals') {
      bodyHtml = `
        <div class="v11-codex-grid">
          ${allManuals.map(mn => {
            const seen = codex.manuals.includes(mn.id);
            return `
              <div class="v11-ach-card ${seen ? 'unlocked' : 'locked'}">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
                  <strong style="font-size:13px">${escHtml(mn.name)}</strong>
                  <span class="badge-pill ${seen ? 'badge-blue' : 'badge-gray'}">${(DATA.MANUAL_GRADE_NAMES && DATA.MANUAL_GRADE_NAMES[mn.grade]) || `${mn.grade || 1}阶`}</span>
                </div>
                <div style="font-size:11.5px;color:var(--text-secondary);margin-top:4px">${seen ? escHtml(mn.desc) : '尚未收录进宗门藏经阁或个人研习'}</div>
              </div>
            `;
          }).join('')}
        </div>
      `;
    } else if (tab === 'legends') {
      bodyHtml = `
        <div class="v11-codex-grid">
          ${allLegends.map(lg => {
            const seen = codex.legends.includes(lg.id);
            return `
              <div class="v11-ach-card ${seen ? 'unlocked' : 'locked'}">
                <div style="display:flex;align-items:center;gap:10px">
                  ${this.artImg(this.engine.getNpcPortrait(lg), 'pt-36', lg.name)}
                  <div>
                    <strong style="font-size:13px">${seen ? escHtml(lg.name) : '???（传奇隐士）'}</strong>
                    <div style="font-size:11px;color:var(--text-muted)">${seen ? escHtml(lg.title || '风云传奇') : '待其在青州出世后显影'}</div>
                  </div>
                </div>
                <div style="font-size:11.5px;color:var(--text-secondary);margin-top:4px">${seen ? escHtml(lg.desc || '青州风云金榜天骄人物') : '随着年份推移或轮回赐福唤醒此传奇'}</div>
              </div>
            `;
          }).join('')}
        </div>
      `;
    } else {
      const ascSt = this.engine.getAscensionStatus();
      bodyHtml = `
        <div class="panel-card v11-ascend-panel" style="margin-bottom:12px">
          <div class="panel-head">
            <div>
              <span class="panel-title">青州仙劫 · 飞升纪念碑与大剧情进度</span>
              <div class="panel-sub">累计飞升：${meta.ascensions || 0} 次 · 累计大胜护门战：${(meta.lifetimeStats && meta.lifetimeStats.warsWon) || 0} 次 · 完结奇遇传记：${(meta.lifetimeStats && meta.lifetimeStats.storiesFinished) || 0} 卷</div>
            </div>
            ${ascSt.canAscend ? `<button class="btn-amber-sm" data-v11-open-ascend="1">立即前往飞升大典 →</button>` : ''}
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px">
            ${(meta.ascendedTitles || []).length
              ? meta.ascendedTitles.map(t => `<span class="v11-ascend-badge">✨ ${escHtml(t)}</span>`).join('')
              : '<span style="font-size:12px;color:var(--text-muted)">尚无飞升仙号，踏入大乘期完成问道飞升即可永镌青史！</span>'}
          </div>
          <div class="v11-codex-grid">${storiesHtml}</div>
        </div>
      `;
    }

    canvas.innerHTML = `
      <div class="panel-card">
        <div class="panel-head">
          <div>
            <span class="panel-title">仙途万象图鉴 & 宗门成就殿</span>
            <div class="panel-sub">跨世永久记录你在青州收集的体质、道经、传奇奇遇与飞升勋业</div>
          </div>
          <span class="badge-pill badge-amber tabular">可用轮回点 ${meta.daoPoints}</span>
        </div>
        <div class="metric-grid" style="grid-template-columns:repeat(5,1fr)">
          <div class="metric-box"><div class="metric-label">仙途成就</div><div class="metric-value tabular">${achUnlocked.length}/${allAch.length}</div></div>
          <div class="metric-box"><div class="metric-label">收录体质</div><div class="metric-value tabular">${codex.constitutions.length}/${allConsts.length}</div></div>
          <div class="metric-box"><div class="metric-label">藏经道法</div><div class="metric-value tabular">${codex.manuals.length}/${allManuals.length}</div></div>
          <div class="metric-box"><div class="metric-label">传奇照面</div><div class="metric-value tabular">${codex.legends.length}/${allLegends.length}</div></div>
          <div class="metric-box"><div class="metric-label">白日飞升</div><div class="metric-value tabular" style="color:var(--amber)">${meta.ascensions || 0} 次</div></div>
        </div>
        <div class="v11-codex-tabs">
          <button class="filter-pill ${tab === 'achievements' ? 'active' : ''}" data-v11-codex="achievements">仙途成就 (${achUnlocked.length}/${allAch.length})</button>
          <button class="filter-pill ${tab === 'constitutions' ? 'active' : ''}" data-v11-codex="constitutions">万象体质 (${codex.constitutions.length}/${allConsts.length})</button>
          <button class="filter-pill ${tab === 'manuals' ? 'active' : ''}" data-v11-codex="manuals">道藏功法 (${codex.manuals.length}/${allManuals.length})</button>
          <button class="filter-pill ${tab === 'legends' ? 'active' : ''}" data-v11-codex="legends">传奇风华 (${codex.legends.length}/${allLegends.length})</button>
          <button class="filter-pill ${tab === 'ascension' ? 'active' : ''}" data-v11-codex="ascension">飞升与大剧情</button>
        </div>
        ${bodyHtml}
      </div>
    `;

    canvas.querySelectorAll('[data-v11-codex]').forEach(btn => {
      btn.addEventListener('click', () => {
        this.v11CodexTab = btn.dataset.v11Codex;
        this.renderCodex();
      });
    });
    const openAsc = canvas.querySelector('[data-v11-open-ascend]');
    if (openAsc) {
      openAsc.addEventListener('click', () => this.engine.openAscensionCeremony());
    }
  };

  // 7. v11 Story Chain & Ascension Ceremony Modals
  proto.renderModals = function () {
    const r = this.engine.run;
    const backdrop = document.getElementById('modal-backdrop');
    const card = document.getElementById('modal-card');

    if (r && r.activeAscensionModal && !r.ended) {
      this.customModalOpen = false;
      const st = this.engine.getAscensionStatus();
      backdrop.classList.remove('hidden');
      card.innerHTML = `
        <div class="modal-head">
          <span class="modal-title">✨ 仙门大开 · 问道飞升仪式</span>
          <span class="badge-pill badge-amber">第 ${r.lifeNumber} 世</span>
        </div>
        <div class="v11-story-art"><img src="${escHtml(DATA.ASSETS.scenes.tribulation)}" alt="仙" /></div>
        <div class="v11-story-desc">
          九霄之上金莲涌现，接引仙光笼罩「${escHtml(r.sectName)}」护山灵峰！掌门已修成 <strong>${escHtml(st.realmName)}</strong>（总战力 ${st.totalPower}），今当抉择去留：
        </div>
        <div class="v11-choice-list">
          <button class="v11-choice-card" data-v11-asc-act="ascend">
            <div>
              <strong>🚀 破界飞升仙界（圆满飞升结局）</strong>
              <div style="font-size:11.5px;color:var(--text-secondary)">永镌飞升史册 + 轮回结算 + 额外 +260 轮回点 + 解锁仙界专属词条【真仙转世身】【仙界引渡令】！</div>
            </div>
            <span class="badge-pill badge-amber">+260 点</span>
          </button>
          <button class="v11-choice-card" data-v11-asc-act="stay">
            <div>
              <strong>⛰️ 暂留青州镇守山门（继续游玩）</strong>
              <div style="font-size:11.5px;color:var(--text-secondary)">暂辞仙诏留守下界：获赐 +80 轮回点，且全宗战力获得永久 +25%「真仙庇佑」光环！</div>
            </div>
            <span class="badge-pill badge-green">战力 +25%</span>
          </button>
        </div>
        <div style="display:flex;justify-content:flex-end;margin-top:12px">
          <button class="btn-ghost-sm" data-v11-asc-act="close">稍后再议</button>
        </div>
      `;
      card.querySelectorAll('[data-v11-asc-act]').forEach(btn => {
        btn.addEventListener('click', () => {
          const res = this.engine.resolveAscensionChoice(btn.dataset.v11AscAct);
          if (res.msg) this.toast(res.msg);
        });
      });
      return;
    }

    if (r && r.activeStory && !r.ended) {
      this.customModalOpen = false;
      const st = r.activeStory;
      backdrop.classList.remove('hidden');
      card.innerHTML = `
        <div class="modal-head">
          <span class="modal-title">📜 ${escHtml(st.title)} · ${escHtml(st.chapterTitle)}</span>
          <span class="badge-pill badge-purple">第 ${st.chapterIdx + 1}/${st.totalChapters} 折</span>
        </div>
        <div class="v11-story-art"><img src="${escHtml(st.art)}" alt="奇" /></div>
        <div class="v11-story-desc">${escHtml(st.desc)}</div>
        <div class="v11-choice-list">
          ${st.choices.map((ch, idx) => `
            <button class="v11-choice-card" data-v11-story-choice="${idx}">
              <div>
                <strong>${escHtml(ch.label)}</strong>
                <div style="font-size:11.5px;color:var(--text-secondary)">${escHtml(ch.hint)}</div>
              </div>
              <span class="badge-pill ${ch.costStones ? 'badge-amber' : 'badge-blue'}">${ch.costStones ? `-${ch.costStones}灵石` : '择此行事 →'}</span>
            </button>
          `).join('')}
        </div>
      `;
      card.querySelectorAll('[data-v11-story-choice]').forEach(btn => {
        btn.addEventListener('click', () => {
          const res = this.engine.resolveStoryChoice(Number(btn.dataset.v11StoryChoice));
          this.toast(res.msg);
        });
      });
      return;
    }

    origRenderModals.call(this);
  };

  // 8. Hash Dev Hooks for Headless Visual QA (#tab=codex, #codex=legends, #demo=story|ascension|ult)
  proto.applyHashHooks = function () {
    const hash = (global.location && global.location.hash) || '';
    if (hash.includes('codex=legends')) {
      this.v11CodexTab = 'legends';
    }
    origApplyHash.call(this);
    if (!hash) return;
    if (hash.includes('ff=') && !hash.includes('demo=') && this.qaIsolated) {
      const m = hash.match(/ff=(\d+)/);
      const targetTicks = m ? Math.max(0, Math.min(200, parseInt(m[1], 10) || 0)) : 0;
      let guard = 0;
      while (this.engine.run.tick < targetTicks && !this.engine.run.ended && guard < 40) {
        guard++;
        if (this.engine.run.activeStory) this.engine.run.activeStory = null;
        if (this.engine.run.activeAuction) this.engine.closeAuction();
        if (this.engine.run.activeTournament) this.engine.resolveTournament('fair');
        if (this.engine.run.activeTribulation) {
          this.engine.tribulationAction('endure');
          if (this.engine.run.activeTribulation) this.engine.closeTribulation();
        }
        this.engine.stepTick();
      }
      if (this.engine.run.activeStory) this.engine.run.activeStory = null;
      if (this.engine.run.activeAuction) this.engine.closeAuction();
      this.render();
    }
    if (!this.qaIsolated) return;
    if (hash.includes('demo=story')) {
      this.engine.triggerStoryChain('ancient_sword_tomb', 0);
    } else if (hash.includes('demo=ascension')) {
      this.engine.run.master.realmIdx = 25;
      this.engine.run.master.prestige = 800;
      this.engine.openAscensionCeremony();
    } else if (hash.includes('demo=ult')) {
      this.engine.startDuel({ kind: 'npc', npcId: 'npc_xiaobao' });
      this.renderModals();
      if (this.v8Stage && typeof this.v8Stage.triggerUltimate === 'function') {
        this.v8Stage.triggerUltimate('left', 'wanjian', '万剑归宗', '-680');
        this.v8Stage.renderFrame(0.32);
      }
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
