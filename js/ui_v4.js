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

  const origBindStatic = proto.bindStaticEvents;
  const origApplyHash = proto.applyHashHooks;
  const origRenderActive = proto.renderActiveView;
  const origRenderRail = proto.renderRailBadges;
  const origRenderChatMsg = proto.renderChatMessage;
  const origRenderDir = proto.renderDirectory;
  const origRenderInspector = proto.renderDiscipleInspector;
  const origRenderModals = proto.renderModals;

  proto.rarityBadge = function (rarity, text) {
    const meta = this.engine.getRarityMeta(rarity);
    return `<span class="badge-pill ${meta.tierCls}">${escHtml(text || rarity)}</span>`;
  };

  proto.upgradeTraitColorsInHtml = function (html) {
    return html
      .replace(/badge-legend/g, 'tier-legend')
      .replace(/badge-mythic/g, 'tier-mythic')
      .replace(/badge-gold/g, 'tier-mythic')
      .replace(/rar-gold/g, 'rar-mythic');
  };

  proto.bindStaticEvents = function () {
    origBindStatic.call(this);
    this.rankingMode = this.rankingMode || 'prodigy';
    const railAv = document.getElementById('rail-master-avatar');
    if (railAv) {
      railAv.addEventListener('click', () => {
        this.playClick(540);
        this.switchTab('master');
      });
    }
  };

  proto.applyHashHooks = function () {
    const hash = (global.location && global.location.hash) || '';
    if (!hash || hash.length < 2) return;
    const parts = hash.slice(1).split('&');
    let targetTab = null;
    let ffCount = 0;
    for (const part of parts) {
      const [k, v] = part.split('=');
      if (k === 'tab' && v) targetTab = v;
      if (k === 'ff' && v) ffCount = Math.max(0, Math.min(200, parseInt(v, 10) || 0));
    }
    if (ffCount > 0 && this.qaIsolated) {
      for (let i = 0; i < ffCount; i++) {
        if (this.engine.run.ended) break;
        if (this.engine.run.activeTournament) this.engine.resolveTournament('fair');
        if (this.engine.run.activeSummit) {
          if (!this.engine.run.activeSummit.finished && this.engine.run.disciples.length > 0) {
            this.engine.runSummit(this.engine.run.disciples[0].id);
          }
          this.engine.closeSummit();
        }
        if (this.engine.run.activeDuel) {
          while (this.engine.run.activeDuel && !this.engine.run.activeDuel.finished && !this.engine.run.ended) {
            this.engine.duelMove('strike');
          }
          if (this.engine.run.activeDuel && this.engine.run.activeDuel.finished) this.engine.closeDuel();
        }
        if (this.engine.run.activeExplore) {
          this.engine.exploreRetreat();
        }
        if (this.engine.run.activeWar) {
          while (this.engine.run.activeWar && !this.engine.run.activeWar.finished && !this.engine.run.ended) {
            this.engine.warAction('attack');
          }
          if (this.engine.run.activeWar && this.engine.run.activeWar.finished) this.engine.closeWarModal();
        }
        if (this.engine.run.activeTribulation) {
          while (this.engine.run.activeTribulation && !this.engine.run.activeTribulation.finished && !this.engine.run.ended) {
            this.engine.tribulationAction('endure');
          }
          if (this.engine.run.activeTribulation && this.engine.run.activeTribulation.finished) this.engine.closeTribulation();
        }
        this.engine.stepTick();
      }
    }
    if (targetTab && document.getElementById(`view-${targetTab}`)) {
      this.switchTab(targetTab);
    }
  };

  proto.renderRailBadges = function () {
    origRenderRail.call(this);
    const r = this.engine.run;
    const m = r.master;
    const mr = this.engine.getRealm(m.realmIdx);
    const badgeM = document.getElementById('badge-master');
    if (badgeM) {
      const canBreak = m.exp >= mr.reqExp && r.stones >= mr.breakCost && DATA.REALMS[m.realmIdx + 1];
      badgeM.classList.toggle('hidden', !canBreak);
    }
  };

  proto.renderActiveView = function () {
    if (this.activeTab === 'master') this.renderMaster();
    else if (this.activeTab === 'rankings') this.renderRankings();
    else origRenderActive.call(this);
  };

  proto.renderChatMessage = function (chId, m) {
    const html = origRenderChatMsg.call(this, chId, m);
    return this.upgradeTraitColorsInHtml(html);
  };

  proto.renderDirectory = function () {
    origRenderDir.call(this);
    const listEl = document.getElementById('disciple-list');
    if (!listEl) return;
    listEl.querySelectorAll('.disciple-row-card').forEach(card => {
      const d = this.engine.run.disciples.find(x => x.id === card.dataset.did);
      if (!d) return;
      const root = this.engine.getRoot(d.rootId);
      const con = this.engine.getConst(d.constId);
      const rMeta = this.engine.getRarityMeta(root.rarity);
      const cMeta = this.engine.getRarityMeta(con.rarity);
      const bestRing = d.isQilin ? 'rar-mythic' : (cMeta.score >= rMeta.score ? cMeta.ringCls : rMeta.ringCls);
      const frame = card.querySelector('.art-frame');
      if (frame) {
        frame.className = frame.className.replace(/rar-\w+/g, '').trim() + ' ' + bestRing;
      }
      const goldBadge = card.querySelector('.badge-gold');
      if (goldBadge) goldBadge.className = 'badge-pill tier-mythic';
    });
  };

  proto.renderDiscipleInspector = function () {
    origRenderInspector.call(this);
    const pane = document.getElementById('disciple-inspector');
    const d = this.engine.run.disciples.find(x => x.id === this.selectedDiscipleId);
    if (!pane || !d) return;

    // 1. Apply 7-tier rarity colors to trait boxes & badges
    const root = this.engine.getRoot(d.rootId);
    const con = this.engine.getConst(d.constId);
    const talents = (d.talents || []).map(tid => this.engine.getTalent(tid));
    const rarityList = [root.rarity, con.rarity, ...talents.map(t => t.rarity)];

    const leftCard = pane.querySelector('.grid-2 .panel-card');
    if (leftCard) {
      const boxes = leftCard.querySelectorAll('.trait-box');
      // boxes: [0]=root, [1]=const, [2..3]=personalities, [4..]=talents
      const targetIndices = [0, 1];
      for (let i = 4; i < boxes.length; i++) targetIndices.push(i);
      targetIndices.forEach((boxIdx, rIdx) => {
        const box = boxes[boxIdx];
        const rar = rarityList[rIdx];
        if (!box || !rar) return;
        const meta = this.engine.getRarityMeta(rar);
        if (meta.boxCls) box.classList.add(meta.boxCls);
        const pill = box.querySelector('.badge-pill');
        if (pill) {
          pill.className = `badge-pill ${meta.tierCls}`;
        }
      });
    }

    // 2. Hero ring & Qilin pill upgrade
    const cMeta = this.engine.getRarityMeta(con.rarity);
    const rMeta = this.engine.getRarityMeta(root.rarity);
    const bestRing = d.isQilin ? 'rar-mythic' : (cMeta.score >= rMeta.score ? cMeta.ringCls : rMeta.ringCls);
    const heroFrame = pane.querySelector('.profile-hero .art-frame');
    if (heroFrame) {
      heroFrame.className = heroFrame.className.replace(/rar-\w+/g, '').trim() + ' ' + bestRing;
    }
    pane.querySelectorAll('.badge-gold').forEach(b => b.className = 'badge-pill tier-mythic');

    // 3. Add "结为宗主道侣" button if eligible
    const m = this.engine.run.master;
    const actionWrap = pane.querySelector('#v3-btn-accept')?.parentNode;
    if (actionWrap && !m.spouse && d.loyalty >= 85) {
      actionWrap.insertAdjacentHTML('beforeend', `<button class="btn-amber-sm" id="v4-btn-marry-master">${this.t('结为宗主道侣')}</button>`);
      document.getElementById('v4-btn-marry-master').addEventListener('click', () => {
        const res = this.engine.marryDiscipleAsMaster(d.id);
        this.toast(res.msg);
      });
    }
  };

  // New View: 宗主行宫 (Master Palace)
  proto.renderMaster = function () {
    const r = this.engine.run;
    const m = r.master;
    const mr = this.engine.getRealm(m.realmIdx);
    const nextR = DATA.REALMS[m.realmIdx + 1];
    const expPct = Math.min(100, Math.round((m.exp / mr.reqExp) * 100));
    const canBreak = m.exp >= mr.reqExp && r.stones >= mr.breakCost && nextR;
    const seclusionStatus = this.engine.getCommandStatus('seclusion');
    const mt = this.engine.getMasterEffectiveTraits();
    const titleDef = this.engine.getTitleDef(m.titleId);

    const pwrBoard = this.engine.getPowerLeaderboard();
    const prodBoard = this.engine.getProdigyLeaderboard();

    const apPips = Array.from({ length: m.maxAp || 3 }, (_, i) => `<span class="ap-pip ${i < (m.ap || 0) ? 'active' : ''}"></span>`).join('');
    const gradeNames = ['', '玄阶', '地阶', '天阶', '仙阶'];

    const canvas = document.getElementById('master-canvas');
    canvas.innerHTML = `
      <div class="master-hero">
        <div style="display:flex;gap:16px;align-items:center;flex-wrap:wrap">
          ${this.artImg(DATA.ASSETS.master, 'pt-96 rar-mythic', '掌')}
          <div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
              <h2 style="font-size:19px;font-weight:700">${escHtml(this.t(r.sectName))} · ${escHtml(this.t(m.name))}</h2>
              <span class="badge-pill badge-blue">${escHtml(this.t(mr.name))}</span>
              ${this.rarityBadge(titleDef.badge === 'mythic' ? '神话' : (titleDef.badge === 'legend' ? '传说' : '天骄'), titleDef.name)}
              <span class="badge-pill badge-subtle tabular">骨龄 ${m.age}/${this.engine.getMasterMaxAge()}</span>
            </div>
            <div style="display:flex;gap:8px;align-items:center;margin-top:6px;flex-wrap:wrap;font-size:12px">
              <span>${this.rarityBadge(mt.rootRarity, mt.rootName)}</span>
              <span>${this.rarityBadge(mt.constRarity, mt.constName)}</span>
              <span class="badge-pill badge-gray tabular">个人战力 ${this.engine.getMasterPower()}</span>
              <span class="badge-pill badge-amber tabular">威望 ${m.prestige || 0}</span>
              <span class="badge-pill badge-purple tabular">战力榜第 ${pwrBoard.masterRank} 名</span>
              ${prodBoard.masterRank <= prodBoard.list.length ? `<span class="badge-pill tier-mythic tabular">天骄榜第 ${prodBoard.masterRank} 名</span>` : ''}
            </div>
            <div style="display:flex;align-items:center;gap:12px;margin-top:8px;flex-wrap:wrap">
              <div style="display:flex;align-items:center;gap:6px;font-size:12px">
                <span style="color:var(--text-muted)">本旬行动点(AP):</span>
                <div class="ap-pips">${apPips}</div>
                <strong class="tabular">${m.ap || 0}/${m.maxAp || 3}</strong>
              </div>
              <div style="display:flex;align-items:center;gap:6px;font-size:12px">
                <span style="color:var(--text-muted)">佩戴称号:</span>
                <select id="v4-title-select" class="search-input" style="width:155px;height:26px">
                  ${(m.unlockedTitles || ['novice']).map(tid => {
                    const td = this.engine.getTitleDef(tid);
                    return `<option value="${tid}" ${m.titleId === tid ? 'selected' : ''}>${escHtml(this.t(td.name))}</option>`;
                  }).join('')}
                </select>
              </div>
            </div>
          </div>
        </div>
        <div style="display:flex;flex-direction:column;gap:8px;min-width:210px">
          <div class="mini-row" style="font-size:12px"><span>突破${this.t('修为')}</span><strong class="tabular">${m.exp} / ${mr.reqExp} (${expPct}%)</strong></div>
          <div class="bar-track"><div class="bar-fill green" style="width:${expPct}%"></div></div>
          <div style="display:flex;gap:7px">
            <button class="btn-ghost-sm" id="v4-btn-cult" ${seclusionStatus.ticksLeft > 0 ? 'disabled' : ''} title="${escHtml(seclusionStatus.msg)}">${seclusionStatus.ticksLeft > 0 ? `闭关冷却 ${seclusionStatus.ticksLeft}旬` : `${this.t('掌门闭关')} (-20)`}</button>
            <button class="btn-primary-sm" id="v4-btn-break" ${canBreak ? '' : 'disabled'}>${nextR ? `突破至${this.t(nextR.name)}` : '已飞升'}</button>
          </div>
        </div>
      </div>

      <div class="panel-card">
        <div class="panel-head">
          <div>
            <span class="panel-title">仙侣奇缘与宗门传承</span>
            <div class="panel-sub">与名门天骄或门下亲信缔结道侣，双修共进并诞育【少宗主】</div>
          </div>
          <div style="display:flex;gap:7px;flex-wrap:wrap">
            ${m.spouse ? `
              <button class="btn-primary-sm" id="v4-btn-dual">${this.t('道侣双修')} (-1 AP)</button>
              <button class="btn-amber-sm" id="v4-btn-heir" ${m.heirBorn ? 'disabled' : ''}>${m.heirBorn ? '少宗主已降世' : `${this.t('诞育少宗主')} (-180灵石)`}</button>
            ` : `<button class="btn-ghost-sm" id="v4-btn-goto-rank">前往风云榜物色道侣 →</button>`}
          </div>
        </div>
        ${!m.spouse ? `
          <div style="font-size:12.5px;color:var(--text-secondary)">
            当前尚未缔结道侣。可前往「风云金榜」结交外部天骄至好感 ≥ 60 缔结仙侣，或在「弟子图鉴」选择忠诚 ≥ 85 的弟子结为宗主道侣。
          </div>
        ` : `
          <div style="display:flex;align-items:center;gap:12px">
            ${this.artImg(m.spouse.portrait, 'pt-48 rar-legend', m.spouse.name)}
            <div>
              <strong>道侣：${escHtml(m.spouse.name)}</strong>
              <span class="badge-pill tier-legend" style="margin-left:6px">${escHtml(this.engine.getConst(m.spouse.constId).name)}</span>
              <div style="font-size:12px;color:var(--text-muted);margin-top:3px">已累计双修 ${m.dualCount || 0} 次 · 每次双修直接增加宗主 35% 当前境界修为与威望！</div>
            </div>
          </div>
        `}
      </div>

      <div class="activity-grid">
        <div class="panel-card">
          <div class="panel-head">
            <span class="panel-title">${this.t('青州赌石坊')}</span>
            <span class="badge-pill badge-amber">每次 -1 AP</span>
          </div>
          <div style="font-size:12px;color:var(--text-secondary);margin-bottom:10px">
            一刀穷一刀富！切开太古矿石有机会暴富翻倍、切出洗髓丹甚至绝世神兵！
          </div>
          <div style="display:flex;flex-direction:column;gap:7px;margin-bottom:10px">
            ${DATA.GAMBLE_STONES.map(gs => `
              <div class="pill-row">
                <div>
                  <strong style="font-size:12.5px">${escHtml(gs.name)}</strong>
                  <div style="font-size:11px;color:var(--text-muted)">${escHtml(gs.desc)}</div>
                </div>
                <button class="btn-primary-xs" data-gamble="${gs.id}" style="flex-shrink:0">切石 (-${gs.cost})</button>
              </div>
            `).join('')}
          </div>
          ${r.lastGambleLog ? `<div style="padding:8px 10px;border-radius:7px;background:var(--accent-soft);color:var(--accent);font-size:12px">${escHtml(this.t(r.lastGambleLog))}</div>` : ''}
        </div>

        <div class="panel-card" style="display:flex;flex-direction:column;justify-content:space-between">
          <div>
            <div class="panel-head">
              <span class="panel-title">${this.t('古战场亲探')}</span>
              <span class="badge-pill badge-red">高风险高回报 · -1 AP</span>
            </div>
            <div class="scene-banner compact">${this.artImg(DATA.ASSETS.scenes.encounter, '', '探')}</div>
            <div style="font-size:12px;color:var(--text-secondary);margin-bottom:12px">
              不再只派弟子跑腿！宗主亲自御剑深入古战场三层禁地：每进一层战利品翻倍，但可能惊动守护残魂进入策略斗法——赢了宝藏再翻倍，见好就收则稳稳落袋！
            </div>
          </div>
          <button class="btn-primary-sm" id="v4-btn-explore">御剑亲探古战场 (-1 AP)</button>
        </div>

        <div class="panel-card">
          <div class="panel-head">
            <span class="panel-title">开宗立派 · ${this.t('自创神通')}</span>
            <span class="badge-pill badge-purple">可跨世传承</span>
          </div>
          ${!r.customManual ? `
            <div style="font-size:12px;color:var(--text-secondary);margin-bottom:10px">耗费 120 灵石与 1 AP 融合大道，创出本宗独一无二的镇派绝学！</div>
            <div style="display:flex;flex-direction:column;gap:7px">
              <input id="v4-cm-name" class="search-input" placeholder="输入神通名字（如：太初斩天诀）" maxlength="12" />
              <select id="v4-cm-elem" class="search-input">
                ${DATA.CUSTOM_ELEMENTS.map(e => `<option value="${e.id}">${escHtml(e.name)} (修炼+${Math.round(e.cultBonus * 100)}% 战力+${Math.round(e.powerBonus * 100)}%)</option>`).join('')}
              </select>
              <select id="v4-cm-style" class="search-input">
                ${DATA.CUSTOM_STYLES.map(s => `<option value="${s.id}">${escHtml(s.name)}</option>`).join('')}
              </select>
              <button class="btn-primary-sm" id="v4-btn-create-manual">耗 120 灵石开宗创法 (-1 AP)</button>
            </div>
          ` : `
            <div class="trait-box tb-epic">
              <div class="trait-box-head">
                <strong>${escHtml(r.customManual.name)}</strong>
                <span class="badge-pill tier-epic">${gradeNames[r.customManual.grade]}神通</span>
              </div>
              <div class="trait-box-desc">${escHtml(this.t(r.customManual.desc))}</div>
            </div>
            <div style="font-size:12px;color:var(--text-muted);margin-bottom:10px">
              当前加成：修炼 +${Math.round(r.customManual.cultBonus * 100)}% · 战力 +${Math.round(r.customManual.powerBonus * 100)}%
            </div>
            <button class="btn-primary-sm" id="v4-btn-upgrade-manual" ${r.customManual.grade >= 4 ? 'disabled' : ''}>
              ${r.customManual.grade >= 4 ? '已臻仙阶巅峰' : `推演升阶至【${gradeNames[r.customManual.grade + 1]}】(-${150 * r.customManual.grade}灵石)`}
            </button>
          `}
        </div>
      </div>
    `;

    document.getElementById('v4-title-select').addEventListener('change', e => this.toast(this.engine.setMasterTitle(e.target.value).msg));
    document.getElementById('v4-btn-cult').addEventListener('click', () => {
      const status = this.engine.getCommandStatus('seclusion');
      if (!status.ok) this.toast(status.msg);
      else if (!this.engine.masterCultivate()) this.toast('闭关未能执行');
    });
    document.getElementById('v4-btn-break').addEventListener('click', () => this.toast(this.engine.masterBreakthrough().msg));
    const gotoRank = document.getElementById('v4-btn-goto-rank');
    if (gotoRank) gotoRank.addEventListener('click', () => this.switchTab('rankings'));
    const dualBtn = document.getElementById('v4-btn-dual');
    if (dualBtn) dualBtn.addEventListener('click', () => this.toast(this.engine.dualCultivate().msg));
    const heirBtn = document.getElementById('v4-btn-heir');
    if (heirBtn) heirBtn.addEventListener('click', () => this.toast(this.engine.adoptHeir().msg));

    canvas.querySelectorAll('[data-gamble]').forEach(btn => {
      btn.addEventListener('click', () => {
        this.playClick(640);
        this.toast(this.engine.gambleStone(btn.dataset.gamble).msg);
      });
    });
    document.getElementById('v4-btn-explore').addEventListener('click', () => {
      const res = this.engine.startMasterExplore();
      if (!res.ok) this.toast(res.msg);
    });
    const cmBtn = document.getElementById('v4-btn-create-manual');
    if (cmBtn) {
      cmBtn.addEventListener('click', () => {
        const res = this.engine.createCustomManual(
          document.getElementById('v4-cm-name').value,
          document.getElementById('v4-cm-elem').value,
          document.getElementById('v4-cm-style').value
        );
        this.toast(res.msg);
      });
    }
    const upBtn = document.getElementById('v4-btn-upgrade-manual');
    if (upBtn) upBtn.addEventListener('click', () => this.toast(this.engine.upgradeCustomManual().msg));
  };

  // New View: 青州风云双榜 (Prodigy & Power Leaderboards)
  proto.renderRankings = function () {
    const mode = this.rankingMode || 'prodigy';
    const board = mode === 'prodigy' ? this.engine.getProdigyLeaderboard() : this.engine.getPowerLeaderboard();
    const m = this.engine.run.master;

    const canvas = document.getElementById('rankings-canvas');
    canvas.innerHTML = `
      <div class="panel-card" style="display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap">
        <div>
          <div class="panel-title">${this.t('青州风云榜')} · ${mode === 'prodigy' ? this.t('青州天骄榜') : this.t('青州战力榜')}</div>
          <div class="panel-sub" style="margin-top:3px">
            ${mode === 'prodigy'
              ? '收录青州 65 岁以下绝世天骄，按战力、资质稀有度与麒麟子潜力综合排座！'
              : '横跨全州宗主、长老与散修强者的战力总榜，可随时约战切磋、结交或挖角！'
            }
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
          <span class="badge-pill badge-blue tabular">宗主本旬AP: ${m.ap || 0}/${m.maxAp || 3}</span>
          <span class="badge-pill badge-amber tabular">宗主当前排名: 第 ${board.masterRank <= board.list.length ? board.masterRank : '未入'} 名</span>
          <div class="segmented-tabs">
            <button class="seg-tab ${mode === 'prodigy' ? 'active' : ''}" id="v4-tab-prodigy">${this.t('青州天骄榜')}</button>
            <button class="seg-tab ${mode === 'power' ? 'active' : ''}" id="v4-tab-power">${this.t('青州战力榜')}</button>
          </div>
        </div>
      </div>

      <div class="panel-card">
        <table class="oa-table rank-table">
          <thead>
            <tr>
              <th style="width:54px">名次</th>
              <th>修士与所属宗门</th>
              <th>境界 · 骨龄</th>
              <th>灵根 · 特殊体质 · 命格</th>
              <th>${mode === 'prodigy' ? '天骄评定 / 战力' : '综合战力'}</th>
              <th>宗主交互 (-1 AP)</th>
            </tr>
          </thead>
          <tbody>
            ${board.list.slice(0, 30).map(e => {
              const rankCls = e.rank <= 3 ? `top-${e.rank}` : '';
              const ring = this.engine.getRarityMeta(e.constRarity).ringCls;
              const npc = e.npc;
              const poachCost = npc ? (npc.sectId ? (220 + npc.realmIdx * 35) : Math.round(110 + this.engine.getRealm(npc.realmIdx).tier * 65)) : 0;
              return `
                <tr class="${e.isMine ? 'rank-row-me' : ''}">
                  <td><span class="rank-num ${rankCls}">${e.rank}</span></td>
                  <td>
                    <div style="display:flex;align-items:center;gap:9px">
                      ${this.artImg(e.portrait, `pt-36 ${e.isQilin ? 'rar-mythic' : ring}`, e.rawName)}
                      <div>
                        <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap">
                          <strong>${escHtml(e.name)}</strong>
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
                        ${npc.poachable ? `<button class="btn-primary-xs" data-npc-poach="${npc.id}">${this.t('重金挖角')}(-${poachCost})</button>` : ''}
                        ${!m.spouse && (npc.relation || 0) >= 60 ? `<button class="btn-amber-sm" style="padding:3px 8px;font-size:11.5px" data-npc-spouse="${npc.id}">结为道侣</button>` : ''}
                      </div>
                    ` : `<span style="font-size:11.5px;color:var(--text-muted)">${e.isMaster ? '登峰造极' : '本宗主力'}</span>`}
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;

    document.getElementById('v4-tab-prodigy').addEventListener('click', () => { this.rankingMode = 'prodigy'; this.renderRankings(); });
    document.getElementById('v4-tab-power').addEventListener('click', () => { this.rankingMode = 'power'; this.renderRankings(); });
    canvas.querySelectorAll('[data-npc-duel]').forEach(btn => {
      btn.addEventListener('click', () => {
        const res = this.engine.startDuel({ kind: 'npc', npcId: btn.dataset.npcDuel });
        if (res && !res.ok && res.msg) this.toast(res.msg);
      });
    });
    canvas.querySelectorAll('[data-npc-befriend]').forEach(btn => {
      btn.addEventListener('click', () => this.toast(this.engine.befriendNpc(btn.dataset.npcBefriend).msg));
    });
    canvas.querySelectorAll('[data-npc-poach]').forEach(btn => {
      btn.addEventListener('click', () => this.toast(this.engine.poachNpc(btn.dataset.npcPoach).msg));
    });
    canvas.querySelectorAll('[data-npc-spouse]').forEach(btn => {
      btn.addEventListener('click', () => this.toast(this.engine.proposeSpouseNpc(btn.dataset.npcSpouse).msg));
    });
  };

  // Interactive Modals: activeDuel & activeExplore (Priority: ended > activeTribulation > activeDuel > activeExplore > activeWar > activeSummit > activeTournament)
  proto.renderModals = function () {
    const r = this.engine.run;
    const backdrop = document.getElementById('modal-backdrop');
    const card = document.getElementById('modal-card');

    if (!r.ended && !r.activeTribulation && r.activeDuel) {
      this.customModalOpen = false;
      const d = r.activeDuel;
      const myHpPct = Math.round((d.myHp / Math.max(1, d.myMaxHp)) * 100);
      const enHpPct = Math.round((d.enemyHp / Math.max(1, d.enemyMaxHp)) * 100);
      backdrop.classList.remove('hidden');
      card.innerHTML = `
        <div class="modal-head">
          <span class="modal-title">${this.t('约战斗法')} · 对阵「${escHtml(d.enemyName)}」</span>
          <span class="badge-pill badge-purple tabular">第 ${d.round} 回合</span>
        </div>
        <div class="duel-arena">
          <div class="duel-fighters">
            <div>
              <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px">
                ${this.artImg(DATA.ASSETS.master, 'pt-48', '掌')}
                <div>
                  <strong>${escHtml(this.engine.getMasterName())}</strong>
                  <div style="font-size:11.5px;color:var(--text-muted)" class="tabular">气血 ${d.myHp}/${d.myMaxHp} · 灵气 ${d.myQi}/100</div>
                </div>
              </div>
              <div class="bar-track" style="margin-bottom:4px"><div class="bar-fill green" style="width:${myHpPct}%"></div></div>
              <div class="bar-track"><div class="bar-fill" style="width:${d.myQi}%"></div></div>
            </div>
            <div class="duel-vs">VS</div>
            <div>
              <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px;justify-content:flex-end;text-align:right">
                <div>
                  <strong>${escHtml(d.enemyName)}</strong>
                  <div style="font-size:11.5px;color:var(--text-muted)" class="tabular">气血 ${d.enemyHp}/${d.enemyMaxHp}</div>
                </div>
                ${this.artImg(d.enemyPortrait, 'pt-48', d.enemyName)}
              </div>
              <div class="bar-track"><div class="bar-fill red" style="width:${enHpPct}%"></div></div>
            </div>
          </div>
          ${!d.finished ? `
            <div class="intent-banner">
              <span>敌方下回合意图：${escHtml(this.t(d.intent.label))}</span>
            </div>
          ` : ''}
        </div>
        <div class="battle-log-box">
          ${d.logs.map(l => `<div>${escHtml(this.t(l))}</div>`).join('')}
        </div>
        ${d.finished ? `
          <div style="display:flex;justify-content:flex-end">
            <button class="btn-primary-sm" id="v4-btn-duel-close">收剑离场</button>
          </div>
        ` : `
          <div class="duel-moves">
            <button class="btn-primary-sm" id="v4-duel-strike">御剑强攻 (+18灵气 · 克制蓄力)</button>
            <button class="btn-ghost-sm" id="v4-duel-guard">灵盾反制 (+22灵气 · 格挡重斩)</button>
            <button class="btn-amber-sm" id="v4-duel-ult" ${d.myQi < 50 ? 'disabled' : ''}>神通绝学 (-50灵气 · 强行破盾)</button>
            <button class="btn-ghost-sm" id="v4-duel-med">吐纳回灵 (+20%血 +40灵气)</button>
          </div>
        `}
      `;

      if (d.finished) {
        document.getElementById('v4-btn-duel-close').addEventListener('click', () => this.engine.closeDuel());
      } else {
        document.getElementById('v4-duel-strike').addEventListener('click', () => this.engine.duelMove('strike'));
        document.getElementById('v4-duel-guard').addEventListener('click', () => this.engine.duelMove('guard'));
        document.getElementById('v4-duel-ult').addEventListener('click', () => this.engine.duelMove('ultimate'));
        document.getElementById('v4-duel-med').addEventListener('click', () => this.engine.duelMove('meditate'));
      }
      return;
    }

    if (!r.ended && !r.activeTribulation && !r.activeDuel && r.activeExplore) {
      this.customModalOpen = false;
      const ex = r.activeExplore;
      const nextNode = DATA.EXPLORE_NODES[ex.depth];
      backdrop.classList.remove('hidden');
      card.innerHTML = `
        <div class="modal-head">
          <span class="modal-title">${this.t('古战场亲探')} · ${escHtml(ex.nodeName)}</span>
          <span class="badge-pill badge-amber">第 ${ex.depth}/3 层</span>
        </div>
        <div class="scene-banner compact">${this.artImg(DATA.ASSETS.scenes.encounter, '', '探')}</div>
        <div class="explore-steps">
          ${DATA.EXPLORE_NODES.map(n => `
            <div class="explore-step ${n.depth <= ex.depth ? 'active' : ''}">第${n.depth}层 · 遇敌险 ${n.riskPct}%</div>
          `).join('')}
        </div>
        <div class="metric-grid" style="grid-template-columns:repeat(3,1fr);margin-bottom:10px">
          <div class="metric-box"><div class="metric-label">暂存${this.t('灵石')}</div><div class="metric-value tabular">${ex.stones}</div></div>
          <div class="metric-box"><div class="metric-label">暂存${this.t('灵草')}</div><div class="metric-value tabular">${ex.herbs}</div></div>
          <div class="metric-box"><div class="metric-label">感悟${this.t('修为')}</div><div class="metric-value tabular">${ex.exp}</div></div>
        </div>
        <div class="battle-log-box">
          ${ex.logs.map(l => `<div>${escHtml(this.t(l))}</div>`).join('')}
        </div>
        <div style="display:flex;gap:8px;justify-content:flex-end">
          <button class="btn-primary-sm" id="v4-exp-retreat">见好就收 · 满载回宗</button>
          ${nextNode ? `<button class="btn-danger-sm" id="v4-exp-advance">继续深入第${nextNode.depth}层 (遇险率 ${nextNode.riskPct}%)</button>` : ''}
        </div>
      `;
      document.getElementById('v4-exp-retreat').addEventListener('click', () => this.engine.exploreRetreat());
      const advBtn = document.getElementById('v4-exp-advance');
      if (advBtn) advBtn.addEventListener('click', () => this.engine.exploreAdvance());
      return;
    }

    origRenderModals.call(this);
  };
})(typeof window !== 'undefined' ? window : globalThis);
