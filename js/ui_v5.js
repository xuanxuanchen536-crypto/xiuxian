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

  const origRenderMaster = proto.renderMaster;
  const origRenderDir = proto.renderDirectory;
  const origRenderInspector = proto.renderDiscipleInspector;
  const origRenderEstate = proto.renderEstate;
  const origRenderRankings = proto.renderRankings;

  proto.pathBadge = function (pathId) {
    const p = this.engine.getPathDef(pathId);
    return `<span class="badge-pill ${p.cls}">${escHtml(this.t(p.name))}</span>`;
  };

  // 1. Master Palace: Path Selector & Equipped Manual Mastery + Study Button
  proto.renderMaster = function () {
    origRenderMaster.call(this);
    const canvas = document.getElementById('master-canvas');
    if (!canvas) return;
    const m = this.engine.run.master;
    const curPath = this.engine.getPathDef(m.cultPath || 'sword');
    const man = m.manualId ? this.engine.getManual(m.manualId) : null;
    const st = man ? this.engine.getManualMastery(m, man.id) : null;
    const stageName = st ? DATA.MANUAL_STAGES[st.stage] : '';
    const nextReq = st ? DATA.MANUAL_THRESHOLDS[st.stage] : 1;
    const masteryPct = st ? (st.stage >= 5 ? 100 : Math.min(100, Math.round((st.exp / nextReq) * 100))) : 0;

    const hero = canvas.querySelector('.master-hero');
    if (hero) {
      const h2 = hero.querySelector('h2');
      if (h2) h2.insertAdjacentHTML('afterend', this.pathBadge(curPath.id));

      const titleSel = hero.querySelector('#v4-title-select');
      if (titleSel && titleSel.parentNode && titleSel.parentNode.parentNode) {
        titleSel.parentNode.parentNode.insertAdjacentHTML('beforeend', `
          <div style="display:flex;align-items:center;gap:6px;font-size:12px">
            <span style="color:var(--text-muted)">修炼方向:</span>
            <select id="v5-master-path" class="search-input" style="width:105px;height:26px">
              ${DATA.CULTIVATION_PATHS.map(p => `<option value="${p.id}" ${m.cultPath === p.id ? 'selected' : ''}>${escHtml(this.t(p.name))}</option>`).join('')}
            </select>
          </div>
        `);
        document.getElementById('v5-master-path').addEventListener('change', e => {
          this.toast(this.engine.setMasterPath(e.target.value).msg);
        });
      }

      // Add path desc & manual mastery box below master-hero
      const synergetic = man && man.path === m.cultPath;
      hero.insertAdjacentHTML('afterend', `
        <div class="panel-card" style="padding:12px 16px">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">
            <div style="font-size:12px;color:var(--text-secondary)">
              ${this.pathBadge(curPath.id)} <span style="margin-left:6px">${escHtml(this.t(curPath.desc))}</span>
            </div>
            ${man ? `
              <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
                <span style="font-size:12px">
                  当前功法：<strong>${escHtml(man.name)}</strong>
                  <span class="badge-pill badge-purple">${stageName} (×${DATA.MANUAL_STAGE_MULTS[st.stage]})</span>
                  ${synergetic ? `<span class="badge-pill tier-good">流派契合 +35%</span>` : ''}
                </span>
                <div class="bar-track" style="width:90px"><div class="bar-fill purple" style="width:${masteryPct}%"></div></div>
                <button class="btn-primary-xs" id="v5-btn-study-manual" ${st.stage >= 5 ? 'disabled' : ''}>${st.stage >= 5 ? '已臻化境' : '参悟功法 (-45灵石 -1AP)'}</button>
              </div>
            ` : `<span style="font-size:12px;color:var(--text-muted)">尚未装配镇派功法（可前往「宗门大政」或「洞天福地-藏经阁」装配）</span>`}
          </div>
        </div>
      `);
      const studyBtn = document.getElementById('v5-btn-study-manual');
      if (studyBtn) studyBtn.addEventListener('click', () => this.toast(this.engine.studyManualMaster().msg));
    }
  };

  // 2. Directory List Rows: Path & Legend badges
  proto.renderDirectory = function () {
    origRenderDir.call(this);
    const listEl = document.getElementById('disciple-list');
    if (!listEl) return;
    listEl.querySelectorAll('.disciple-row-card').forEach(card => {
      const d = this.engine.run.disciples.find(x => x.id === card.dataset.did);
      if (!d) return;
      const nameEl = card.querySelector('.d-row-name');
      if (nameEl) {
        const pathPill = this.pathBadge(d.cultPath || 'spell');
        const legPill = d.isLegend ? `<span class="badge-pill legend-tag" style="font-size:10px;padding:0 5px">★${this.t('传奇主角')}</span>` : '';
        nameEl.insertAdjacentHTML('beforeend', ` ${pathPill}${legPill}`);
      }
    });
  };

  // 3. Disciple Inspector: Path Selector & Manual Proficiency
  proto.renderDiscipleInspector = function () {
    origRenderInspector.call(this);
    const pane = document.getElementById('disciple-inspector');
    const d = this.engine.run.disciples.find(x => x.id === this.selectedDiscipleId);
    if (!pane || !d) return;

    const heroH2 = pane.querySelector('.profile-hero h2');
    if (heroH2) {
      const tags = [this.pathBadge(d.cultPath || 'spell')];
      if (d.isLegend) tags.push(`<span class="badge-pill legend-tag">★${this.t('传奇主角')}</span>`);
      heroH2.insertAdjacentHTML('afterend', tags.join(''));
    }

    const equipBar = pane.querySelector('.equip-bar');
    if (equipBar) {
      const man = d.manualId ? this.engine.getManual(d.manualId) : null;
      const st = man ? this.engine.getManualMastery(d, man.id) : null;
      const stageName = st ? DATA.MANUAL_STAGES[st.stage] : '';
      const synergetic = man && man.path === d.cultPath;
      const nextReq = st ? DATA.MANUAL_THRESHOLDS[st.stage] : 1;
      const pct = st ? (st.stage >= 5 ? 100 : Math.min(100, Math.round((st.exp / nextReq) * 100))) : 0;

      equipBar.insertAdjacentHTML('beforebegin', `
        <div style="margin-bottom:10px">
          <div style="font-size:11.5px;color:var(--text-muted);margin-bottom:4px">修炼方向（流派专攻）：</div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
            <select id="v5-disc-path" class="search-input" style="width:120px;height:29px">
              ${DATA.CULTIVATION_PATHS.map(p => `<option value="${p.id}" ${d.cultPath === p.id ? 'selected' : ''}>${escHtml(this.t(p.name))}</option>`).join('')}
            </select>
            <span style="font-size:11.5px;color:var(--text-secondary)">${escHtml(this.t(this.engine.getPathDef(d.cultPath).desc))}</span>
          </div>
        </div>
      `);

      if (man) {
        equipBar.insertAdjacentHTML('afterend', `
          <div class="mastery-bar-wrap" style="margin-bottom:12px">
            <div class="mini-row" style="font-size:12px">
              <span>${escHtml(man.name)} · 熟练度 <strong>${stageName}</strong> (×${DATA.MANUAL_STAGE_MULTS[st.stage]}) ${synergetic ? `<span class="badge-pill tier-good">流派契合 +35%</span>` : ''}</span>
              <span class="tabular">${st.stage >= 5 ? '化境' : `${st.exp}/${nextReq}`}</span>
            </div>
            <div class="bar-track" style="margin-top:4px"><div class="bar-fill purple" style="width:${pct}%"></div></div>
          </div>
        `);
      }

      document.getElementById('v5-disc-path').addEventListener('change', e => {
        this.toast(this.engine.setDisciplePath(d.id, e.target.value).msg);
      });
    }
  };

  // 4. Estate 藏经阁: Path Filters + Grade & Path Tags across 30 Manuals
  proto.renderEstate = function () {
    origRenderEstate.call(this);
    const canvas = document.getElementById('estate-canvas');
    if (!canvas) return;
    const r = this.engine.run;
    const cjLvl = this.engine.getBuildingLevel('cangjing');
    this.manualPathFilter = this.manualPathFilter || 'all';

    // Find the 藏经阁 panel-card
    const panels = [...canvas.querySelectorAll('.panel-card')];
    const cjPanel = panels.find(p => p.textContent.includes('藏经阁 ·'));
    if (!cjPanel) return;

    const list = DATA.MANUALS.filter(m => this.manualPathFilter === 'all' || m.path === this.manualPathFilter);
    const filterPills = [
      { id: 'all', name: '全部' },
      ...DATA.CULTIVATION_PATHS.map(p => ({ id: p.id, name: this.t(p.name) }))
    ];

    cjPanel.innerHTML = `
      <div class="panel-head">
        <span class="panel-title">藏经阁 · ${this.t('镇派功法')}</span>
        <span class="panel-sub">Lv.${cjLvl} · 已收录 ${r.manuals.length}/${DATA.MANUALS.length} 部</span>
      </div>
      <div class="filter-pills" style="margin-bottom:10px" id="v5-manual-filters">
        ${filterPills.map(fp => `
          <button class="filter-pill ${this.manualPathFilter === fp.id ? 'active' : ''}" data-mpath="${fp.id}">${escHtml(fp.name)}</button>
        `).join('')}
      </div>
      <div style="display:flex;flex-direction:column;gap:7px;max-height:360px;overflow-y:auto">
        ${list.map(man => {
          const owned = r.manuals.includes(man.id);
          const locked = cjLvl < man.reqCangjing;
          const gradeName = DATA.MANUAL_GRADE_NAMES[man.grade || 2] || '玄阶';
          const gradeRar = DATA.MANUAL_GRADE_RARITY[man.grade || 2] || '良才';
          return `
            <div class="pill-row">
              <div class="pill-row-main">
                <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap">
                  <strong>${escHtml(man.name)}</strong>
                  ${this.rarityBadge(gradeRar, this.t(gradeName))}
                  ${this.pathBadge(man.path || 'spell')}
                  <span class="badge-pill ${owned ? 'badge-green' : (locked ? 'badge-red' : 'badge-blue')}">${owned ? '已收录' : `需${man.reqCangjing}级藏经阁`}</span>
                </div>
                <div style="font-size:11.5px;color:var(--text-secondary);margin-top:2px">修炼+${Math.round(man.cultBonus * 100)}% 战力+${Math.round(man.powerBonus * 100)}% · ${escHtml(man.desc)}</div>
              </div>
              ${owned
                ? `<span class="badge-pill badge-subtle">可在人物/掌门页装配</span>`
                : `<button class="btn-primary-sm" data-unlock-manual="${man.id}" ${locked ? 'disabled' : ''}>抄录 (-${man.cost})</button>`
              }
            </div>
          `;
        }).join('')}
      </div>
    `;

    cjPanel.querySelectorAll('[data-mpath]').forEach(btn => {
      btn.addEventListener('click', () => {
        this.manualPathFilter = btn.dataset.mpath;
        this.renderEstate();
      });
    });
    cjPanel.querySelectorAll('[data-unlock-manual]').forEach(btn => {
      btn.addEventListener('click', () => this.toast(this.engine.unlockManual(btn.dataset.unlockManual).msg));
    });
  };

  // 5. Rankings: CultPath badges, ★传奇主角 badge & Filter Pills
  proto.renderRankings = function () {
    this.rankFilterMode = this.rankFilterMode || 'all';
    const mode = this.rankingMode || 'prodigy';
    const board = mode === 'prodigy' ? this.engine.getProdigyLeaderboard() : this.engine.getPowerLeaderboard();

    origRenderRankings.call(this);
    const canvas = document.getElementById('rankings-canvas');
    if (!canvas) return;

    // Add filter pills in header
    const headCard = canvas.querySelector('.panel-card');
    if (headCard) {
      headCard.insertAdjacentHTML('beforeend', `
        <div class="filter-pills" style="width:100%;margin-top:8px;padding-top:8px;border-top:1px solid var(--border-color)" id="v5-rank-filters">
          <button class="filter-pill ${this.rankFilterMode === 'all' ? 'active' : ''}" data-rf="all">全部修士</button>
          <button class="filter-pill ${this.rankFilterMode === 'rival_prodigy' ? 'active' : ''}" data-rf="rival_prodigy">他宗麒麟子</button>
          <button class="filter-pill ${this.rankFilterMode === 'mine' ? 'active' : ''}" data-rf="mine">仅看本宗</button>
        </div>
      `);
      headCard.querySelectorAll('[data-rf]').forEach(btn => {
        btn.addEventListener('click', () => {
          this.rankFilterMode = btn.dataset.rf;
          this.renderRankings();
        });
      });
    }

    // Filter rows & inject path + legend badges
    const displayed = board.list.slice(0, 40);
    const tbody = canvas.querySelector('table.rank-table tbody');
    if (tbody) {
      const m = this.engine.run.master;
      const filtered = displayed.filter(e => {
        if (this.rankFilterMode === 'rival_prodigy') return !!(e.npc && e.npc.sectId && e.npc.role === 'prodigy');
        if (this.rankFilterMode === 'mine') return e.isMine;
        return true;
      });
      // Re-render tbody cleanly if filtered or to inject v5 badges on all 40 entries
      tbody.innerHTML = filtered.map(e => {
        const rankCls = e.rank <= 3 ? `top-${e.rank}` : '';
        const ring = this.engine.getRarityMeta(e.constRarity).ringCls;
        const npc = e.npc;
        const poachCost = npc ? (npc.sectId ? (220 + npc.realmIdx * 35) : Math.round(110 + this.engine.getRealm(npc.realmIdx).tier * 65)) : 0;
        const poachQuote = npc && npc.poachable ? this.engine.getPoachChance(npc.id) : null;
        return `
          <tr class="${e.isMine ? 'rank-row-me' : ''}">
            <td><span class="rank-num ${rankCls}">${e.rank}</span></td>
            <td>
              <div style="display:flex;align-items:center;gap:9px">
                ${this.artImg(e.portrait, `pt-36 ${e.isQilin ? 'rar-mythic' : ring}`, e.rawName)}
                <div>
                  <div style="display:flex;align-items:center;gap:4px;flex-wrap:wrap">
                    <strong>${escHtml(e.name)}</strong>
                    ${this.pathBadge(e.cultPath || 'spell')}
                    ${e.isLegend ? `<span class="badge-pill legend-tag">★${this.t('传奇主角')}</span>` : ''}
                    ${e.isQilin ? this.rarityBadge('神话', this.t('麒麟子')) : ''}
                    ${e.isMine ? `<span class="badge-pill badge-blue">${e.isMaster ? '本人' : '本宗'}</span>` : ''}
                  </div>
                  <div style="font-size:11px;color:var(--text-muted)">${escHtml(this.t(e.sectName))} · ${escHtml(this.t(e.roleTitle))}${npc ? ` · 好感 ${npc.relation || 0}` : ''}</div>
                </div>
              </div>
            </td>
            <td>
              <div>${escHtml(this.t(e.realmName))}</div>
              <div style="font-size:11px;color:var(--text-muted)">${e.age} 岁</div>
            </td>
            <td>
              <div style="display:flex;flex-wrap:wrap;gap:4px">
                ${this.rarityBadge(e.rootRarity, e.rootName)}
                ${this.rarityBadge(e.constRarity, e.constName)}
                ${this.rarityBadge(e.talentRarity, e.talentName)}
              </div>
            </td>
            <td class="tabular">
              ${mode === 'prodigy'
                ? `<strong>${e.prodigyScore}</strong><div style="font-size:11px;color:var(--text-muted)">战力 ${e.power}</div>`
                : `<strong>${e.power}</strong>`
              }
            </td>
            <td>
              ${npc ? `
                <div style="display:flex;gap:4px;flex-wrap:wrap">
                  <button class="btn-danger-sm" style="padding:3px 8px;font-size:11.5px" data-npc-duel="${npc.id}">${this.t('约战斗法')}</button>
                  <button class="btn-ghost-sm" style="padding:3px 8px;font-size:11.5px" data-npc-befriend="${npc.id}">${this.t('结交论道')}(-40)</button>
                  ${npc.poachable ? (poachQuote && poachQuote.blockedReason
                    ? `<button class="btn-ghost-sm" disabled title="暂不可挖角：${escHtml(poachQuote.blockedReason)}">${escHtml(poachQuote.blockedReason)}</button>`
                    : `<button class="btn-primary-xs" data-npc-poach="${npc.id}" title="最终成功率 ${poachQuote ? poachQuote.pct : 0}%（含好感、战力比、威望与称号加成）">${this.t('重金挖角')} ${poachQuote ? poachQuote.pct : 0}%(-${poachCost})</button>`) : ''}
                  ${!m.spouse && (npc.relation || 0) >= 60 ? `<button class="btn-amber-sm" style="padding:3px 8px;font-size:11.5px" data-npc-spouse="${npc.id}">结为道侣</button>` : ''}
                </div>
              ` : `<span style="font-size:11.5px;color:var(--text-muted)">${e.isMaster ? '登峰造极' : '本宗主力'}</span>`}
            </td>
          </tr>
        `;
      }).join('');

      tbody.querySelectorAll('[data-npc-duel]').forEach(btn => {
        btn.addEventListener('click', () => {
          const res = this.engine.startDuel({ kind: 'npc', npcId: btn.dataset.npcDuel });
          if (res && !res.ok && res.msg) this.toast(res.msg);
        });
      });
      tbody.querySelectorAll('[data-npc-befriend]').forEach(btn => {
        btn.addEventListener('click', () => this.toast(this.engine.befriendNpc(btn.dataset.npcBefriend).msg));
      });
      tbody.querySelectorAll('[data-npc-poach]').forEach(btn => {
        btn.addEventListener('click', () => this.toast(this.engine.poachNpc(btn.dataset.npcPoach).msg));
      });
      tbody.querySelectorAll('[data-npc-spouse]').forEach(btn => {
        btn.addEventListener('click', () => this.toast(this.engine.proposeSpouseNpc(btn.dataset.npcSpouse).msg));
      });
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
