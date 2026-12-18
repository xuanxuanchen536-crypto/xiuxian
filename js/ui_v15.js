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

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  // Global weak-network auto-retry for asset images (up to 2 retries with backoff)
  if (typeof document !== 'undefined' && !global.__v15ImgRetryBound) {
    global.__v15ImgRetryBound = true;
    document.addEventListener('error', (ev) => {
      const el = ev && ev.target;
      if (!el || el.tagName !== 'IMG') return;
      const rawSrc = el.getAttribute('src') || '';
      if (!rawSrc.startsWith('assets/')) return;
      const attempt = parseInt(el.dataset.v15Retry || '0', 10);
      if (attempt >= 2) return;
      el.dataset.v15Retry = String(attempt + 1);
      const base = rawSrc.replace(/([?&])retry=\d+/, '').replace(/[?&]$/, '');
      const sep = base.includes('?') ? '&' : '?';
      setTimeout(() => {
        if (el.isConnected) el.src = `${base}${sep}retry=${attempt + 1}`;
      }, attempt === 0 ? 700 : 1600);
    }, true);
  }

  const origRender = proto.render;
  const origRenderMaster = proto.renderMaster;
  const origRenderEstate = proto.renderEstate;
  const origRenderAffairs = proto.renderAffairs;
  const origRenderWorld = proto.renderWorld;
  const origRenderModals = proto.renderModals;
  const origApplyHash = proto.applyHashHooks;

  // 1. Global Live Urgency & Countdown Strip (#v15-urgency-bar)
  proto.renderUrgencyBar = function () {
    const stage = document.getElementById('main-stage');
    if (!stage || !this.engine || !this.engine.run) return;
    let bar = document.getElementById('v15-urgency-bar');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'v15-urgency-bar';
      bar.className = 'v15-urgency-bar';
      stage.prepend(bar);
    }

    const r = this.engine.run;
    const m = r.master || {};
    const curYear = this.engine.currentYear();
    const threats = r.incomingThreats || [];
    const we = r.worldEvent;
    const pendingCnt = typeof this.engine.getPendingApprovalsCount === 'function' ? this.engine.getPendingApprovalsCount() : 0;

    // Smart breakthrough pill check
    let pillHintHtml = '';
    const mr = this.engine.getRealm(m.realmIdx);
    const nextR = DATA.REALMS[m.realmIdx + 1];
    if (nextR && nextR.tier > mr.tier && m.exp >= mr.reqExp) {
      const reqPillId = DATA.TIER_BREAK_PILL && DATA.TIER_BREAK_PILL[nextR.tier];
      const pillDef = reqPillId ? (DATA.PILLS || []).find(p => p.id === reqPillId) : null;
      if (reqPillId && (r.pills[reqPillId] || 0) <= 0 && m.readyBreakPillTier !== nextR.tier) {
        pillHintHtml = `<button class="v15-urg-pill guide" id="v15-urg-goto-danfang">💊 破境缺「${escHtml(pillDef ? pillDef.name : '破境丹')}」→ 去炼丹</button>`;
      }
    }

    // World Event countdown or active button
    let worldHtml = '';
    if (we) {
      worldHtml = `<button class="v15-urg-pill world-active" id="v15-urg-goto-we">⚡ ${escHtml(we.name)} · 剩${we.remainTicks}旬 (敌进度${we.rivalProgress}%)</button>`;
    } else {
      const targetYear = r.nextWorldEventYear || 6;
      const ticksLeft = Math.max(0, (targetYear - 1) * 12 - (r.tick || 0));
      const yLeft = Math.floor(ticksLeft / 12);
      const xLeft = ticksLeft % 12;
      worldHtml = `<button class="v15-urg-pill" id="v15-urg-goto-world">🧭 下场青州大变局：${yLeft > 0 ? `${yLeft}年` : ''}${xLeft}旬</button>`;
    }

    // Incoming enemy threat countdown
    let threatHtml = '';
    if (threats.length) {
      const th = threats[0];
      threatHtml = `
        <button class="v15-urg-pill threat" id="v15-urg-threat-go">⚠ ${escHtml(th.sectName)}压境·剩${th.remainTicks}旬</button>
        <button class="btn-danger-sm" style="padding:2px 8px;font-size:11px;border-radius:999px" id="v15-urg-intercept">迎击</button>
        <button class="btn-ghost-sm" style="padding:2px 8px;font-size:11px" id="v15-urg-ally">召盟</button>
        <button class="btn-ghost-sm" style="padding:2px 8px;font-size:11px" id="v15-urg-appease">斡旋</button>
      `;
    }

    const arrInfo = typeof this.engine.getActiveArrayInfo === 'function' ? this.engine.getActiveArrayInfo() : { def: null, level: 0 };
    const allyCount = (r.playerAllies || []).length;

    bar.innerHTML = `
      <div class="v15-urg-left">
        ${threatHtml || `<span style="color:var(--text-secondary)">🏔 山门暂安 · 护山大阵：<strong>${escHtml(arrInfo.def ? arrInfo.def.name : '聚灵阵')}</strong> Lv.${arrInfo.level}</span>`}
        ${worldHtml}
        ${pillHintHtml}
      </div>
      <div class="v15-urg-right">
        ${allyCount > 0 ? `<span class="badge-pill badge-green">同盟 ${allyCount} 宗 (+${allyCount * 6}%修炼)</span>` : ''}
        ${pendingCnt > 0 ? `<button class="v15-urg-pill" id="v15-urg-msg">📩 待批玉简 (${pendingCnt})</button>` : ''}
      </div>
    `;

    const bind = (id, fn) => { const el = document.getElementById(id); if (el) el.addEventListener('click', fn); };
    bind('v15-urg-goto-danfang', () => this.switchTab('estate'));
    bind('v15-urg-goto-we', () => this.switchTab('world'));
    bind('v15-urg-goto-world', () => this.switchTab('world'));
    bind('v15-urg-threat-go', () => this.switchTab('world'));
    bind('v15-urg-msg', () => this.switchTab('messages'));
    if (threats.length) {
      const tid = threats[0].id;
      bind('v15-urg-intercept', () => this.toast(this.engine.counterIncomingThreat(tid, 'intercept').msg));
      bind('v15-urg-ally', () => this.toast(this.engine.counterIncomingThreat(tid, 'call_ally').msg));
      bind('v15-urg-appease', () => this.toast(this.engine.counterIncomingThreat(tid, 'appease').msg));
    }
  };

  proto.render = function () {
    origRender.call(this);
    this.renderUrgencyBar();
  };

  // 2. Master Palace: Smart Missing-Pill Guide + Bound Heirloom Status
  proto.renderMaster = function () {
    origRenderMaster.call(this);
    const canvas = document.getElementById('master-canvas');
    if (!canvas || !this.engine || !this.engine.run) return;
    const r = this.engine.run;
    const m = r.master;
    const mr = this.engine.getRealm(m.realmIdx);
    const nextR = DATA.REALMS[m.realmIdx + 1];
    const anchor = canvas.querySelector('#v9-auto-panel') || canvas.querySelector('.master-hero');
    if (!anchor) return;

    const bound = this.engine.meta && this.engine.meta.boundArtifact;
    const arr = this.engine.getActiveArrayInfo();
    let guideHtml = '';
    if (nextR && nextR.tier > mr.tier && m.exp >= mr.reqExp) {
      const reqPillId = DATA.TIER_BREAK_PILL[nextR.tier];
      const pillDef = reqPillId ? DATA.PILLS.find(p => p.id === reqPillId) : null;
      const missingTier = reqPillId && (r.pills[reqPillId] || 0) <= 0 && m.readyBreakPillTier !== nextR.tier;
      const missingDue = (r.pills.due || 0) <= 0;
      if (missingTier || missingDue) {
        guideHtml = `
          <div class="v15-guide-banner" id="v15-master-pill-guide">
            <div>
              <strong>突破【${escHtml(nextR.name)}】缺丹提醒：</strong>
              ${missingTier && pillDef ? `缺少「${escHtml(pillDef.name)}」(+30% · 需${pillDef.reqDanfang}级丹房)` : ''}
              ${missingDue ? ` · 建议备 1 枚「渡厄丹」(+35% 护道防爆)` : ''}
            </div>
            <div style="display:flex;gap:6px">
              <button class="btn-primary-xs" id="v15-goto-estate-dan">前往丹房炼丹 →</button>
              <button class="btn-ghost-sm" id="v15-goto-world-mkt">去坊市碰运气 →</button>
            </div>
          </div>
        `;
      }
    }

    const summaryHtml = `
      ${guideHtml}
      <div class="panel-card" id="v15-master-heritage">
        <div class="panel-head">
          <div>
            <span class="panel-title">宗主仙兵铭刻 & 护山大阵概览</span>
            <div class="panel-sub">跨轮回本命仙兵与当前开启的山门大阵共同护持宗主仙途</div>
          </div>
          <button class="btn-ghost-sm" id="v15-goto-estate-array">前往洞天祭炼 / 调阵 →</button>
        </div>
        <div class="v15-grid-2">
          <div class="v15-card">
            <div style="font-size:12px;color:var(--text-muted)">跨轮回本命铭刻仙兵</div>
            <strong>${bound ? `✨ ${escHtml(bound.name)} (+${bound.refineLevel || 0})` : '尚未铭刻（需先将法宝祭炼至 +5 或觉醒器灵）'}</strong>
          </div>
          <div class="v15-card">
            <div style="font-size:12px;color:var(--text-muted)">当前主宰护山大阵</div>
            <strong>${arr.def ? `☯ ${escHtml(arr.def.name)} Lv.${arr.level}` : '聚灵阵 Lv.1'}</strong>
          </div>
        </div>
      </div>
    `;
    anchor.insertAdjacentHTML('afterend', summaryHtml);

    const bind = (id, tab) => { const el = document.getElementById(id); if (el) el.addEventListener('click', () => this.switchTab(tab)); };
    bind('v15-goto-estate-dan', 'estate');
    bind('v15-goto-world-mkt', 'world');
    bind('v15-goto-estate-array', 'estate');
  };

  // 3. Estate: Building Art Cards, Hatch-Specific Beast Portrait, 4 Sect Arrays & Artifact Refinement
  proto.renderEstate = function () {
    origRenderEstate.call(this);
    const canvas = document.getElementById('estate-canvas');
    if (!canvas || !this.engine || !this.engine.run) return;
    const r = this.engine.run;

    // A. Inject Song-painting illustration into each building card
    const bCards = canvas.querySelectorAll('.building-grid .building-card');
    bCards.forEach((card, idx) => {
      const b = DATA.BUILDINGS[idx];
      const imgPath = b && DATA.ASSETS.buildings && DATA.ASSETS.buildings[b.id];
      if (b && imgPath && !card.querySelector('.v15-bld-art-wrap')) {
        const topDiv = card.querySelector('div');
        if (topDiv) {
          topDiv.insertAdjacentHTML('afterbegin', `<div class="v15-bld-art-wrap"><img src="${escHtml(imgPath)}" alt="${escHtml(b.name)}" /></div>`);
        }
      }
    });

    // B. Replace Beast Card thumbnail with bespoke Beast Portrait when hatched
    if (r.beast && r.beast.hatched && DATA.ASSETS.beasts && DATA.ASSETS.beasts[r.beast.id]) {
      const beastArt = DATA.ASSETS.beasts[r.beast.id];
      canvas.querySelectorAll('.panel-card').forEach(pCard => {
        if (pCard.innerHTML.includes('v3-btn-feed-beast-food') || pCard.innerHTML.includes('护山灵兽')) {
          const frame = pCard.querySelector('.art-frame');
          if (frame && !pCard.querySelector('.v15-beast-art')) {
            frame.outerHTML = `<div class="v15-beast-art"><img src="${escHtml(beastArt)}" alt="灵兽" /></div>`;
          }
        }
      });
    }

    // C. Build 「太古护山大阵 · 阵坛」 & 「本命法宝祭炼 & 器灵觉醒」
    const sa = r.sectArray || { activeId: 'juling', levels: { juling: 1 } };
    const iron = (r.forgeMaterials && r.forgeMaterials.starIron) || 0;
    const cores = (r.forgeMaterials && r.forgeMaterials.spiritCore) || 0;
    const validArts = (r.artifacts || []).filter(a => !a.stolenBy);
    const bound = this.engine.meta && this.engine.meta.boundArtifact;

    const arraysHtml = `
      <div class="panel-card" id="v15-array-altar">
        <div class="panel-head">
          <div>
            <span class="panel-title">太古护山大阵 · 阵坛（四阵切换 · 2D战场实装）</span>
            <div class="panel-sub">消耗灵石与星辰精铁布设大阵；切换后实时生效于宗门产出与 2D 护山决战！当前精铁：${iron} 块</div>
          </div>
          <span class="badge-pill badge-amber tabular">灵石 ${r.stones}</span>
        </div>
        <div class="v15-grid-4">
          ${(DATA.SECT_ARRAYS || []).map(arr => {
            const lvl = (sa.levels && sa.levels[arr.id]) || 0;
            const isActive = sa.activeId === arr.id && lvl > 0;
            const nextStone = lvl < 5 ? DATA.ARRAY_UPGRADE_COSTS.stones[lvl] : null;
            const nextIron = lvl < 5 ? DATA.ARRAY_UPGRADE_COSTS.starIron[lvl] : null;
            return `
              <div class="v15-card ${isActive ? 'active' : ''}">
                <div>
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:4px">
                    <strong style="font-size:13px">${escHtml(arr.name)}</strong>
                    <span class="badge-pill ${isActive ? 'badge-green' : (lvl > 0 ? arr.badgeCls : 'badge-gray')}">${isActive ? `启用中 Lv.${lvl}` : (lvl > 0 ? `Lv.${lvl}` : '未布设')}</span>
                  </div>
                  <div style="font-size:11.5px;color:var(--text-secondary);margin-top:5px">${escHtml(arr.desc)}</div>
                </div>
                <div style="display:flex;gap:6px;flex-wrap:wrap">
                  ${lvl > 0 && !isActive ? `<button class="btn-ghost-sm" data-v15-arr-use="${arr.id}">切换启用</button>` : ''}
                  <button class="${lvl < 5 ? 'btn-primary-xs' : 'btn-ghost-sm'}" data-v15-arr-up="${arr.id}" ${lvl >= 5 ? 'disabled' : ''}>
                    ${lvl >= 5 ? '已满阶' : (lvl === 0 ? `布阵 (-${nextStone}石 -${nextIron}铁)` : `升阶 (-${nextStone}石 -${nextIron}铁)`)}
                  </button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;

    const refHtml = `
      <div class="panel-card" id="v15-artifact-refine">
        <div class="panel-head">
          <div>
            <span class="panel-title">本命法宝祭炼 & 器灵觉醒（跨轮回铭刻）</span>
            <div class="panel-sub">每祭炼 +1 提升全词条 14% 威力；+5 后可消耗 1200 灵石 + 3 灵核觉醒器灵并铭刻带入下一世！当前妖丹灵核：${cores} 枚</div>
          </div>
          ${bound ? `<span class="badge-pill badge-amber">已铭刻跨世：${escHtml(bound.name)} (+${bound.refineLevel || 0})</span>` : ''}
        </div>
        ${validArts.length === 0
          ? `<div style="font-size:12.5px;color:var(--text-muted)">宗门宝库暂无可用法宝，请先建造【炼器坊】锻造法宝。</div>`
          : `<div class="v15-grid-2">
              ${validArts.slice(0, 6).map(art => {
                const refLvl = art.refineLevel || 0;
                const refCost = this.engine.getRefineCost(art);
                const sp = art.spiritId ? (DATA.ARTIFACT_SPIRITS || []).find(x => x.id === art.spiritId) : null;
                const holderLabel = art.equippedBy === 'master' ? '宗主佩戴' : (art.equippedBy ? '弟子佩戴' : '宝库闲置');
                return `
                  <div class="v15-card ${sp ? 'active' : ''}">
                    <div>
                      <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
                        <strong>${escHtml(art.name)} ${refLvl > 0 ? `<span style="color:var(--amber)">+${refLvl}</span>` : ''}</strong>
                        <span class="badge-pill ${sp ? 'badge-purple' : 'badge-blue'}">${sp ? `✨ ${escHtml(sp.name)}` : escHtml(art.rarity)} · ${holderLabel}</span>
                      </div>
                      <div style="font-size:11.5px;color:var(--text-secondary);margin-top:4px">
                        ${sp ? escHtml(sp.desc) : `祭炼等级 +${refLvl}/9（每级全加成 +14%）；+5 可觉醒器灵`}
                      </div>
                    </div>
                    <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
                      ${refCost
                        ? `<button class="btn-primary-xs" data-v15-refine="${art.id}">祭炼 +${refLvl + 1} (-${refCost.stones}石 -${refCost.starIron}铁)</button>`
                        : `<span class="badge-pill badge-amber">已臻 +9 极境</span>`}
                      ${refLvl >= 5 && !sp
                        ? (DATA.ARTIFACT_SPIRITS || []).map(spd => `<button class="btn-amber-sm" style="padding:2px 7px;font-size:11px" data-v15-awaken="${art.id}:${spd.id}">觉醒·${escHtml(spd.name)}</button>`).join('')
                        : ''}
                      ${(refLvl >= 5 || sp)
                        ? `<button class="btn-ghost-sm" style="padding:2px 7px;font-size:11px" data-v15-bind="${art.id}">铭刻跨世</button>`
                        : ''}
                    </div>
                  </div>
                `;
              }).join('')}
            </div>`
        }
      </div>
    `;

    canvas.insertAdjacentHTML('beforeend', arraysHtml + refHtml);

    canvas.querySelectorAll('[data-v15-arr-use]').forEach(btn => {
      btn.addEventListener('click', () => this.toast(this.engine.setActiveArray(btn.dataset.v15ArrUse).msg));
    });
    canvas.querySelectorAll('[data-v15-arr-up]').forEach(btn => {
      btn.addEventListener('click', () => this.toast(this.engine.unlockOrUpgradeArray(btn.dataset.v15ArrUp).msg));
    });
    canvas.querySelectorAll('[data-v15-refine]').forEach(btn => {
      btn.addEventListener('click', () => this.toast(this.engine.refineArtifact(btn.dataset.v15Refine).msg));
    });
    canvas.querySelectorAll('[data-v15-awaken]').forEach(btn => {
      btn.addEventListener('click', () => {
        const [aid, sid] = btn.dataset.v15Awaken.split(':');
        this.toast(this.engine.awakenArtifactSpirit(aid, sid).msg);
      });
    });
    canvas.querySelectorAll('[data-v15-bind]').forEach(btn => {
      btn.addEventListener('click', () => this.toast(this.engine.bindArtifactForReincarnation(btn.dataset.v15Bind).msg));
    });
  };

  // 4. Sect Affairs: 4 Peak Factions & Master Balance Decrees
  proto.renderAffairs = function () {
    origRenderAffairs.call(this);
    const canvas = document.getElementById('affairs-canvas');
    if (!canvas || !this.engine || typeof this.engine.getPeakFactions !== 'function') return;
    const peaks = this.engine.getPeakFactions();

    const html = `
      <div class="panel-card" id="v15-peaks-panel">
        <div class="panel-head">
          <div>
            <span class="panel-title">宗门分峰堂口与掌门制衡（每年限颁 1 次峰令）</span>
            <div class="panel-sub">弟子依修炼流派聚集成峰；若某一峰战力占比 ≥ 45% 且忠诚偏低，务必及时赏赐或分权削藩！</div>
          </div>
        </div>
        <div class="v15-grid-4">
          ${peaks.map(pk => `
            <div class="v15-card ${pk.risk === 'high' ? 'risk-high' : (pk.buffTicks > 0 ? 'active' : '')}">
              <div>
                <div style="display:flex;justify-content:space-between;align-items:center;gap:4px">
                  <strong>${pk.icon} ${escHtml(pk.name)} (${pk.count}人)</strong>
                  <span class="badge-pill ${pk.risk === 'high' ? 'badge-red' : 'badge-blue'}">占宗 ${pk.sharePct}%</span>
                </div>
                <div style="font-size:11.5px;color:var(--text-secondary);margin-top:4px">${escHtml(pk.desc)}</div>
                <div style="font-size:11px;color:var(--text-muted);margin-top:4px">
                  峰首：${pk.leader ? escHtml(pk.leader.name) : '空缺'} · 均忠 ${pk.avgLoyalty}
                </div>
              </div>
              <div style="display:flex;gap:5px;flex-wrap:wrap">
                <button class="btn-primary-xs" data-v15-peak="${pk.id}:appoint" ${pk.count === 0 ? 'disabled' : ''}>册封峰主 (-180)</button>
                <button class="btn-ghost-sm" style="padding:2px 6px;font-size:11px" data-v15-peak="${pk.id}:reward" ${pk.count === 0 ? 'disabled' : ''}>赏赐 (-120)</button>
                <button class="btn-danger-sm" style="padding:2px 6px;font-size:11px" data-v15-peak="${pk.id}:balance" ${pk.count === 0 ? 'disabled' : ''}>削藩调任</button>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
    canvas.insertAdjacentHTML('beforeend', html);
    canvas.querySelectorAll('[data-v15-peak]').forEach(btn => {
      btn.addEventListener('click', () => {
        const [pid, cmd] = btn.dataset.v15Peak.split(':');
        this.toast(this.engine.peakDecree(pid, cmd).msg);
      });
    });
  };

  // 5. World View: Red Enemy Threat Paths, Green Alliance Links, Golden 10Y World Event, Mine Art & Vassal Decrees
  proto.renderWorld = function () {
    origRenderWorld.call(this);
    const canvas = document.getElementById('world-canvas');
    if (!canvas || !this.engine || !this.engine.run) return;
    const r = this.engine.run;
    const wm = DATA.WORLD_MAP;
    const svg = canvas.querySelector('.qingzhou-map-svg');

    // A. Inject Red Enemy Marches, Green Alliance Lines, and Golden 10-Year World Event Node into SVG
    if (svg && wm) {
      const home = wm.home;
      const overlayParts = [];
      for (const allyId of (r.playerAllies || [])) {
        const sn = wm.sects.find(x => x.id === allyId);
        if (sn) {
          overlayParts.push(`<line x1="${home.x}" y1="${home.y}" x2="${sn.x}" y2="${sn.y}" class="v15-ally-line" />`);
        }
      }
      for (const th of (r.incomingThreats || [])) {
        const sn = wm.sects.find(x => x.id === th.sectId);
        if (sn) {
          const pct = clamp((th.totalTicks - th.remainTicks) / Math.max(1, th.totalTicks), 0.15, 0.9);
          const tx = Math.round(sn.x + (home.x - sn.x) * pct);
          const ty = Math.round(sn.y + (home.y - sn.y) * pct);
          overlayParts.push(`
            <line x1="${sn.x}" y1="${sn.y}" x2="${home.x}" y2="${home.y}" class="v15-threat-line" />
            <g transform="translate(${tx},${ty})">
              <circle r="10" class="v15-threat-dot" />
              <text y="-14" text-anchor="middle" font-size="11" font-weight="700" fill="#ef4444" class="v15-svg-label">⚔ ${escHtml(th.sectName)} · ${th.remainTicks}旬</text>
            </g>
          `);
        }
      }
      if (r.worldEvent) {
        const we = r.worldEvent;
        overlayParts.push(`
          <g class="map-node v15-we-node" transform="translate(${we.x},${we.y})">
            <circle r="13" />
            <text y="26" text-anchor="middle" class="map-node-label v15-svg-label">⚡ ${escHtml(we.nodeName)}</text>
            <text y="-17" text-anchor="middle" font-size="11" font-weight="700" fill="#f59e0b" class="v15-svg-label">变局剩${we.remainTicks}旬</text>
          </g>
        `);
      }
      if (overlayParts.length) {
        svg.insertAdjacentHTML('beforeend', `<g class="v15-map-overlays">${overlayParts.join('')}</g>`);
      }
    }

    // B. Active 10-Year World Event & Incoming Threats Action Panel above Map Card
    const panels = [];
    if (r.worldEvent) {
      const we = r.worldEvent;
      panels.push(`
        <div class="panel-card" id="v15-world-event-card" style="border-color:var(--gold-line)">
          <div class="panel-head">
            <div>
              <span class="panel-title">⚡ 青州十年大变局 · ${escHtml(we.name)}（剩 ${we.remainTicks} 旬）</span>
              <div class="panel-sub">${escHtml(we.desc)}</div>
            </div>
            <span class="badge-pill badge-amber">诸宗争夺进度 ${we.rivalProgress}%</span>
          </div>
          <div class="bar-track" style="margin-bottom:10px"><div class="bar-fill amber" style="width:${we.rivalProgress}%"></div></div>
          <div style="display:flex;gap:10px;flex-wrap:wrap">
            <button class="btn-primary-sm" id="v15-we-coop">${escHtml(we.coopLabel)}（${escHtml(we.coopRewardText)}）</button>
            <button class="btn-danger-sm" id="v15-we-ambush">${escHtml(we.ambushLabel)}（${escHtml(we.ambushRewardText)}）</button>
          </div>
        </div>
      `);
    }
    if ((r.incomingThreats || []).length > 0) {
      panels.push(r.incomingThreats.map(th => `
        <div class="panel-card" style="border-color:var(--red)">
          <div class="panel-head">
            <div>
              <span class="panel-title" style="color:var(--red)">⚔ 强敌大军压境 · 「${escHtml(th.sectName)}」（战力 ${th.power} · 距山门仅 ${th.remainTicks} 旬）</span>
              <div class="panel-sub">来犯缘由：${escHtml(th.reason)} ${th.allyReinforceId ? '· ✅ 盟宗援军已在路上' : ''}</div>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              <button class="btn-danger-sm" data-v15-th-act="${th.id}:intercept">主动迎击（敌先折损12%）</button>
              <button class="btn-primary-xs" data-v15-th-act="${th.id}:call_ally" ${th.allyReinforceId ? 'disabled' : ''}>${th.allyReinforceId ? '盟军已至' : '急召盟宗协防'}</button>
              <button class="btn-ghost-sm" data-v15-th-act="${th.id}:appease">重金斡旋 (-${Math.max(120, Math.round(th.power * 0.08))}石)</button>
            </div>
          </div>
        </div>
      `).join(''));
    }
    if (panels.length) {
      canvas.insertAdjacentHTML('afterbegin', panels.join(''));
    }

    // C. Enhance Selected Node Card: Public Mine Artwork OR Sect Alliance/Vassal Decrees
    const detail = canvas.querySelector('.v7-node-detail');
    const sel = this.v7SelectedNode;
    if (detail && sel) {
      if (sel.type === 'mine' && DATA.ASSETS.mines && DATA.ASSETS.mines[sel.id]) {
        detail.insertAdjacentHTML('afterbegin', `<div class="v15-mine-art"><img src="${escHtml(DATA.ASSETS.mines[sel.id])}" alt="灵矿" /></div>`);
      } else if (sel.type === 'sect') {
        const s = (r.sects || []).find(x => x.id === sel.id);
        if (s && s.relation === 'vassal') {
          detail.insertAdjacentHTML('beforeend', `
            <div style="margin-top:10px;padding-top:10px;border-top:1px dashed var(--border-color);display:flex;gap:8px;flex-wrap:wrap;align-items:center">
              <strong style="font-size:12px">👑 宗主政令：</strong>
              <button class="btn-primary-xs" data-v15-vdec="${s.id}:seize_mine">收归其公共灵矿</button>
              <button class="btn-amber-sm" style="padding:3px 9px;font-size:11.5px" data-v15-vdec="${s.id}:levy_elite">征调精锐入宗</button>
              <button class="btn-ghost-sm" style="padding:3px 9px;font-size:11.5px" data-v15-vdec="${s.id}:tax_holiday">豁免岁贡一年 (+35好感)</button>
            </div>
          `);
        } else if (s && s.relation === 'neutral') {
          const isAlly = (r.playerAllies || []).includes(s.id);
          detail.insertAdjacentHTML('beforeend', `
            <div style="margin-top:10px;padding-top:10px;border-top:1px dashed var(--border-color);display:flex;gap:8px;flex-wrap:wrap;align-items:center">
              ${isAlly
                ? `<span class="badge-pill badge-green">🤝 已缔结青州攻守同盟（共享修炼加成 + 危急免费助阵）</span>`
                : `<button class="btn-primary-xs" id="v15-btn-ally" data-sid="${s.id}">🤝 缔结攻守同盟 (-200灵石 · 需好感≥40)</button>`}
            </div>
          `);
        }
      }
    }

    // Bind World Event, Threat & Vassal/Alliance Controls
    const coopBtn = document.getElementById('v15-we-coop');
    if (coopBtn) coopBtn.addEventListener('click', () => this.toast(this.engine.participateWorldEvent('coop').msg));
    const ambBtn = document.getElementById('v15-we-ambush');
    if (ambBtn) ambBtn.addEventListener('click', () => this.toast(this.engine.participateWorldEvent('ambush').msg));
    canvas.querySelectorAll('[data-v15-th-act]').forEach(btn => {
      btn.addEventListener('click', () => {
        const [tid, mode] = btn.dataset.v15ThAct.split(':');
        this.toast(this.engine.counterIncomingThreat(tid, mode).msg);
      });
    });
    canvas.querySelectorAll('[data-v15-vdec]').forEach(btn => {
      btn.addEventListener('click', () => {
        const [sid, cmd] = btn.dataset.v15Vdec.split(':');
        this.toast(this.engine.vassalDecree(sid, cmd).msg);
      });
    });
    const allyBtn = document.getElementById('v15-btn-ally');
    if (allyBtn) {
      allyBtn.addEventListener('click', () => this.toast(this.engine.formAlliance(allyBtn.dataset.sid).msg));
    }
  };

  // 6. Modals Sync: Inject Active Array Visuals into 2D War & Use scene_ascension.jpg in Ascension Modal
  proto.renderModals = function () {
    origRenderModals.call(this);
    const r = this.engine && this.engine.run;
    if (!r) return;

    if (r.activeAscensionModal && !r.ended) {
      const ascImg = document.querySelector('#modal-card .v11-story-art img');
      if (ascImg && DATA.ASSETS.scenes && DATA.ASSETS.scenes.ascension) {
        ascImg.src = DATA.ASSETS.scenes.ascension;
      }
      return;
    }

    if (r.activeWar && r.activeWar.isFullRosterV13 && this.v8Stage) {
      const w = r.activeWar;
      this.v8Stage.activeArrayId = w.activeArrayId || null;
      this.v8Stage.activeArrayColor = w.activeArrayColor || '#10b981';
      this.v8Stage.activeArrayName = w.activeArrayName || '';
      if (typeof this.v8Stage.syncUnits === 'function') {
        this.v8Stage.syncUnits(w.leftUnits, w.rightUnits);
      }
    }
  };

  // 7. Hash Dev Hooks for QA (#demo=worldevent, #demo=threat, #demo=arraywar)
  proto.applyHashHooks = function () {
    origApplyHash.call(this);
    const hash = (global.location && global.location.hash) || '';
    if (!hash) return;
    if (hash.includes('demo=worldevent')) {
      this.engine.triggerWorldEvent(0);
      this.engine.run.incomingThreats = [{
        id: 'th_demo', sectId: 'xuesha', sectName: '血煞宗', power: 1450,
        totalTicks: 4, remainTicks: 2, reason: '合纵觊觎灵脉', allyReinforceId: null
      }];
      this.switchTab('world');
      this.renderUrgencyBar();
    } else if (hash.includes('demo=arraywar')) {
      this.engine.initV15RunFields(this.engine.run);
      this.engine.run.sectArray.activeId = 'zhuxian';
      this.engine.run.sectArray.levels.zhuxian = 3;
      this.engine.run.master.cultPath = 'sword';
      this.engine.run.master.realmIdx = Math.max(this.engine.run.master.realmIdx || 0, 7);
      this.engine.startWar('heifeng', 'defend');
      this.engine.warAction('attack');
      if (this.engine.run.activeWar) this.engine.run.activeWar._instantDemoSeed = true;
      this.renderModals();
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
