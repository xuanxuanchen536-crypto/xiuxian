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

  const origRenderTopbar = proto.renderTopbar;
  const origRenderWorld = proto.renderWorld;
  const origRenderEstate = proto.renderEstate;
  const origRenderCodex = proto.renderCodex;

  // 1. Topbar: Format negative stone delta cleanly (e.g., '-12' instead of '+-12')
  proto.renderTopbar = function () {
    origRenderTopbar.call(this);
    const deltaEl = document.getElementById('top-stone-delta');
    if (deltaEl && this.engine) {
      const est = this.engine.estimateIncomePerTick();
      deltaEl.textContent = est >= 0 ? `+${est}` : `${est}`;
      deltaEl.className = est >= 0 ? 'delta-pos' : 'delta-neg';
    }
  };

  // 2. World Map & Sect Intelligence: Rival-Owned Mines + Sect Strategy AI + Rival Prodigies
  proto.renderWorld = function () {
    origRenderWorld.call(this);
    const canvas = document.getElementById('world-canvas');
    if (!canvas) return;
    const r = this.engine.run;

    // A. Update Public Mine SVG markers when owned by a rival sect
    const svg = canvas.querySelector('.qingzhou-map-svg');
    if (svg) {
      for (const ms of (r.publicMines || [])) {
        if (!ms.owner || ms.owner === 'home') continue;
        const ownerSect = (r.sects || []).find(s => s.id === ms.owner);
        const nodeG = svg.querySelector(`.map-node[data-map-type="mine"][data-map-id="${ms.id}"]`);
        if (nodeG && ownerSect) {
          nodeG.classList.remove('node-mine', 'node-ally');
          nodeG.classList.add('node-sect');
          const sub = nodeG.querySelector('.map-node-sub');
          if (sub) sub.textContent = `${ownerSect.name.slice(0, 2)}占`;
        }
      }
    }

    // B. Update Selected Node Detail if it's a rival-owned Mine or a Sect
    const sel = this.v7SelectedNode || {};
    const detailEl = canvas.querySelector('.v7-node-detail');
    if (detailEl && sel.type === 'mine') {
      const ms = (r.publicMines || []).find(x => x.id === sel.id);
      const mineDef = (DATA.WORLD_MAP.mines || []).find(x => x.id === sel.id);
      if (ms && ms.owner && ms.owner !== 'home' && mineDef) {
        const ownerSect = (r.sects || []).find(s => s.id === ms.owner);
        const reqDef = Math.max(mineDef.defPower, ms.garrisonPower || 0);
        const badge = detailEl.querySelector('.badge-pill');
        if (badge && ownerSect) {
          badge.className = 'badge-pill badge-red';
          badge.textContent = `${ownerSect.name}占领中（守军 ${reqDef}）`;
        }
        const marchBtn = detailEl.querySelector('#v7-march-mine');
        if (marchBtn && ownerSect) {
          const travel = this.engine.calcMapTravelTicks('home', mineDef.id);
          marchBtn.className = 'btn-danger-sm';
          marchBtn.textContent = `攻夺敌矿 (${travel}旬)`;
        }
      }
    } else if (detailEl && sel.type === 'sect') {
      const s = (r.sects || []).find(x => x.id === sel.id);
      if (s) {
        const stMeta = (DATA.SECT_STRATEGIES && DATA.SECT_STRATEGIES[s.strategy]) || { name: '蓄势待发', badge: 'badge-blue' };
        const prodigies = (r.worldNpcs || []).filter(n => n.sectId === s.id && n.role === 'prodigy' && n.alive && !n.recruited);
        const prodText = prodigies.length
          ? prodigies.map(p => `${escHtml(p.name)}（${escHtml(this.engine.getRealm(p.realmIdx).name)} · ${escHtml(this.engine.getConst(p.constId).name)}）`).join('、')
          : '暂缺（择机招揽新锐中）';
        detailEl.insertAdjacentHTML('beforeend', `
          <div style="margin-top:8px;padding-top:8px;border-top:1px dashed var(--border-color);font-size:12px;display:flex;flex-direction:column;gap:4px">
            <div><span class="badge-pill ${stMeta.badge}">当前方略：${escHtml(stMeta.name)}</span> <span style="color:var(--text-secondary)">${escHtml(s.strategyReason || '')}</span></div>
            <div><strong style="color:var(--accent)">宗门天骄/麒麟子：</strong><span style="color:var(--text-secondary)">${prodText}</span></div>
          </div>
        `);
      }
    }

    // C. Inject AI Strategy & Prodigy Chips into External Sects Table rows
    canvas.querySelectorAll('table.oa-table tbody tr').forEach(tr => {
      const dipBtn = tr.querySelector('[data-dip]');
      if (!dipBtn) return;
      const sect = (r.sects || []).find(s => s.id === dipBtn.dataset.dip);
      if (!sect) return;
      const stMeta = (DATA.SECT_STRATEGIES && DATA.SECT_STRATEGIES[sect.strategy]) || { name: '蓄势待发', badge: 'badge-blue' };
      const prodigies = (r.worldNpcs || []).filter(n => n.sectId === sect.id && n.role === 'prodigy' && n.alive && !n.recruited);
      const infoDiv = tr.querySelector('td:first-child > div > div');
      if (infoDiv && !infoDiv.querySelector('.v12-sect-ai-line')) {
        const names = prodigies.slice(0, 3).map(p => `${escHtml(p.name)}(${escHtml(this.engine.getConst(p.constId).name)})`).join(' · ');
        infoDiv.insertAdjacentHTML('beforeend', `
          <div class="v12-sect-ai-line" style="margin-top:4px;display:flex;flex-wrap:wrap;gap:5px;align-items:center;font-size:11px">
            <span class="badge-pill ${stMeta.badge}">${escHtml(stMeta.name)}</span>
            <span style="color:var(--text-secondary)">${escHtml(sect.strategyReason || '')}</span>
            ${prodigies.length ? `<span class="badge-pill badge-purple">天骄${prodigies.length}人：${names}</span>` : ''}
          </div>
        `);
      }
    });
  };

  // 3. Estate: Display Gross Income, Disciple Upkeep, Building Maintenance & Net Balance
  proto.renderEstate = function () {
    origRenderEstate.call(this);
    const canvas = document.getElementById('estate-canvas');
    if (!canvas || typeof this.engine.estimateGrossIncomePerTick !== 'function') return;
    const pano = canvas.querySelector('.v10-estate-panorama') || canvas.querySelector('.hero-banner');
    if (!pano) return;

    const r = this.engine.run;
    const gross = this.engine.estimateGrossIncomePerTick();
    const upkeepTotal = this.engine.estimateUpkeepPerTick();
    const rates = DATA.V12_RANK_UPKEEP || { servant: 0, outer: 2, inner: 5, true: 12, elder: 22 };
    const discUpkeep = (r.disciples || []).reduce((acc, d) => acc + (rates[d.rank] || 0), 0);
    const bldUpkeep = Math.max(0, upkeepTotal - discUpkeep);
    const net = gross - upkeepTotal;
    const deficitTicks = r.deficitTicks || 0;
    const arrearsStage = r.arrearsStage || 0;
    const stageNames = ['', '欠薪', '停工潮', '离心离德'];
    const arrearsHtml = deficitTicks > 0
      ? `<div style="width:100%;font-size:11.5px;color:var(--red)">已连续赤字 ${deficitTicks} 旬${arrearsStage ? ` · ${stageNames[arrearsStage]}` : ''}。${arrearsStage >= 3 ? '产出减半，核心弟子每 6 旬离宗 1 人。' : arrearsStage === 2 ? '产出下降 25%，全体忠诚下降。' : arrearsStage === 1 ? '核心弟子忠诚加速下降。' : '满 6 旬将触发欠薪后果。'}</div>`
      : `<div style="width:100%;font-size:11.5px;color:var(--text-muted)">财政稳定，暂无欠薪危机。</div>`;

    const econHtml = `
      <div class="panel-card" style="padding:10px 14px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">
        <div style="font-size:12.5px;font-weight:700">宗门灵石收支账目（每旬）</div>
        <div style="display:flex;flex-wrap:wrap;gap:10px;font-size:12px" class="tabular">
          <span class="badge-pill badge-green">总产出 +${gross}</span>
          <span class="badge-pill badge-amber">弟子俸禄 -${discUpkeep}</span>
          <span class="badge-pill badge-gray">阵阁维护 -${bldUpkeep}</span>
          <span class="badge-pill ${net >= 0 ? 'badge-blue' : 'badge-red'}">净盈余 ${net >= 0 ? `+${net}` : net} / 旬</span>
        </div>
        ${arrearsHtml}
      </div>
    `;
    pano.insertAdjacentHTML('afterend', econHtml);
  };

  // 4. Codex: Show Qingzhou Sect Masters & Rival Prodigies cleanly in the 'legends' tab
  proto.renderCodex = function () {
    origRenderCodex.call(this);
    const canvas = document.getElementById('codex-canvas');
    if (!canvas) return;
    const npcs = (this.engine.run && this.engine.run.worldNpcs) || DATA.WORLD_NPCS || [];
    const codex = (this.engine.meta && this.engine.meta.codex) || { legends: [] };
    const seenIds = new Set(codex.legends || []);
    const seenCount = npcs.filter(n => seenIds.has(n.id) || n.recruited || n.guestAlly || n.defeated).length;

    // Update 4th KPI card & tab button label
    const metricBoxes = canvas.querySelectorAll('.metric-box');
    if (metricBoxes[3]) {
      const lbl = metricBoxes[3].querySelector('.metric-label');
      const val = metricBoxes[3].querySelector('.metric-value');
      if (lbl) lbl.textContent = '青州群雄';
      if (val) val.textContent = `${seenCount}/${npcs.length}`;
    }
    const legBtn = canvas.querySelector('[data-v11-codex="legends"]');
    if (legBtn) legBtn.textContent = `青州群雄录 (${seenCount}/${npcs.length})`;

    if ((this.v11CodexTab || 'achievements') === 'legends') {
      const grid = canvas.querySelector('.v11-codex-grid');
      if (grid) {
        grid.innerHTML = npcs.map(n => {
          const seen = seenIds.has(n.id) || n.recruited || n.guestAlly || n.defeated || (n.relation || 0) >= 20;
          const con = this.engine.getConst(n.constId);
          const realm = this.engine.getRealm(n.realmIdx);
          return `
            <div class="v11-ach-card ${seen ? 'unlocked' : 'locked'}">
              <div style="display:flex;align-items:center;gap:10px">
                ${this.artImg(this.engine.getNpcPortrait(n), 'pt-36', n.name)}
                <div>
                  <strong style="font-size:13px">${escHtml(n.name)}</strong>
                  <div style="font-size:11px;color:var(--text-muted)">${escHtml(n.sectName || '散修')} · ${escHtml(n.roleTitle || '修士')} · ${escHtml(realm.name)}</div>
                </div>
              </div>
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-top:4px">
                ${this.rarityBadge(con.rarity || '普通', con.name)}
                <span style="font-size:11px;color:${seen ? 'var(--green)' : 'var(--text-muted)'}">${n.recruited ? '已招入本宗' : (seen ? '已深交/交锋' : '待结交/切磋')}</span>
              </div>
            </div>
          `;
        }).join('');
      }
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
