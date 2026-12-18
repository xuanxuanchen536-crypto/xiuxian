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
  const origRenderChatMsg = proto.renderChatMessage;
  const origRenderDir = proto.renderDirectory;
  const origRenderInspector = proto.renderDiscipleInspector;
  const origRenderEstate = proto.renderEstate;
  const origRenderAffairs = proto.renderAffairs;
  const origRenderWorld = proto.renderWorld;
  const origRenderModals = proto.renderModals;

  proto.bindStaticEvents = function () {
    origBindStatic.call(this);
    document.addEventListener('keydown', e => {
      if (e.key === 'Tab' && this.bossMode) {
        e.preventDefault();
        const chatV = document.getElementById('boss-chat-view');
        const xlsV = document.getElementById('boss-excel-view');
        const titleEl = document.getElementById('boss-title-text');
        if (chatV && xlsV) {
          const toExcel = !xlsV.classList.contains('hidden');
          chatV.classList.toggle('hidden', !toExcel);
          xlsV.classList.toggle('hidden', toExcel);
          if (titleEl) {
            titleEl.textContent = !toExcel ? '云表格 · Q4 研发中心预算与人效核算表' : '产品研发中心 · Q4 核心迭代协同工作台';
          }
        }
      }
    });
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

  // Enhance Recruit Candidate Cards with Qilin & Talents
  proto.renderChatMessage = function (chId, m) {
    let html = origRenderChatMsg.call(this, chId, m);
    if (m.type === 'approval' && m.approval && m.approval.kind === 'recruit' && m.approval.payload && m.approval.payload.candidates) {
      for (const c of m.approval.payload.candidates) {
        const talentsHtml = (c.talents || []).map(tid => {
          const tl = this.engine.getTalent(tid);
          return `<span class="badge-pill badge-${tl.color}">${escHtml(tl.name)}</span>`;
        }).join('');
        const qilinTag = c.isQilin ? `<span class="badge-pill badge-gold">${this.t('麒麟子')}</span>` : '';
        const marker = `<strong>${escHtml(c.name)}</strong>`;
        if (html.includes(marker)) {
          html = html.replace(marker, `${marker}${qilinTag}${talentsHtml}`);
        }
      }
    }
    return html;
  };

  // Enhance Directory List Rows with Qilin gold ring & badge
  proto.renderDirectory = function () {
    origRenderDir.call(this);
    const listEl = document.getElementById('disciple-list');
    if (!listEl) return;
    listEl.querySelectorAll('.disciple-row-card').forEach(card => {
      const d = this.engine.run.disciples.find(x => x.id === card.dataset.did);
      if (!d) return;
      if (d.isQilin) {
        const frame = card.querySelector('.art-frame');
        if (frame) {
          frame.className = frame.className.replace(/rar-\w+/g, '') + ' rar-gold';
        }
        const nameEl = card.querySelector('.d-row-name');
        if (nameEl && !nameEl.querySelector('.badge-gold')) {
          nameEl.insertAdjacentHTML('beforeend', ` <span class="badge-pill badge-gold" style="font-size:10px;padding:0 5px">${this.t('麒麟子')}</span>`);
        }
      }
      if (d.job === 'spy') {
        const nameEl = card.querySelector('.d-row-name');
        if (nameEl) nameEl.insertAdjacentHTML('beforeend', ` <span class="badge-pill badge-purple" style="font-size:10px;padding:0 5px">${this.t('暗桩')}</span>`);
      }
    });
  };

  // Enhance Disciple Inspector with Talents, Equipment, Lineage & Demonic Arts
  proto.renderDiscipleInspector = function () {
    origRenderInspector.call(this);
    const pane = document.getElementById('disciple-inspector');
    const d = this.engine.run.disciples.find(x => x.id === this.selectedDiscipleId);
    if (!pane || !d) return;

    const r = this.engine.run;
    const isDemonic = r.doctrine && r.doctrine.path === 'demonic';
    const hasBeast = r.beast && r.beast.hatched;

    // 1. Add Qilin / SoulMark / Lineage / Spy badges to hero title
    const heroH2 = pane.querySelector('.profile-hero h2');
    if (heroH2 && heroH2.parentNode) {
      const badges = [];
      if (d.isQilin) badges.push(`<span class="badge-pill badge-gold">${this.t('麒麟子')}</span>`);
      if (d.soulMarked) badges.push(`<span class="badge-pill badge-red">${this.t('生死魂印')}</span>`);
      if (d.masterId === 'master') badges.push(`<span class="badge-pill badge-blue">${this.t('关门亲传')}</span>`);
      else if (d.masterId) {
        const mEld = r.disciples.find(x => x.id === d.masterId);
        if (mEld) badges.push(`<span class="badge-pill badge-subtle">师承:${escHtml(mEld.name)}</span>`);
      }
      if (d.job === 'spy') badges.push(`<span class="badge-pill badge-purple">${this.t('暗桩')}潜伏中</span>`);
      if (badges.length) heroH2.insertAdjacentHTML('afterend', badges.join(''));
    }
    if (d.isQilin) {
      const pf = pane.querySelector('.profile-hero .art-frame');
      if (pf) pf.className = pf.className.replace(/rar-\w+/g, '') + ' rar-gold';
    }

    // 2. Insert Innate Destiny Talents inside left panel card
    const cards = pane.querySelectorAll('.grid-2 .panel-card');
    if (cards[0]) {
      const talentsHtml = `
        <div class="panel-head" style="margin-top:12px"><span class="panel-title">${this.t('先天命格')}</span></div>
        ${(d.talents || []).map(tid => {
          const tl = this.engine.getTalent(tid);
          return `
            <div class="trait-box">
              <div class="trait-box-head">
                <strong>${escHtml(tl.name)}</strong>
                <span class="badge-pill badge-${tl.color}">${tl.rarity}</span>
              </div>
              <div class="trait-box-desc">${escHtml(this.t(tl.desc))}</div>
            </div>
          `;
        }).join('')}
      `;
      cards[0].insertAdjacentHTML('beforeend', talentsHtml);
    }

    // 3. Insert Equipment, Lineage & Demonic/Beast actions into right panel card
    if (cards[1]) {
      const unlockedManuals = r.manuals.map(id => this.engine.getManual(id)).filter(Boolean);
      const availArtifacts = r.artifacts.filter(a => !a.stolenBy && (!a.equippedBy || a.equippedBy === d.id));
      const v3Html = `
        <div style="margin-top:16px;padding-top:14px;border-top:1px solid var(--border-color)">
          <div class="panel-head"><span class="panel-title">${this.t('镇派功法')}与${this.t('本命法宝')}装配</span></div>
          <div class="equip-bar">
            <div>
              <div style="font-size:11.5px;color:var(--text-muted);margin-bottom:4px">${this.t('镇派功法')}</div>
              <select id="v3-disc-manual" class="search-input" style="height:30px">
                <option value="">未装配功法</option>
                ${unlockedManuals.map(man => `<option value="${man.id}" ${d.manualId === man.id ? 'selected' : ''}>${escHtml(man.name)}</option>`).join('')}
              </select>
            </div>
            <div>
              <div style="font-size:11.5px;color:var(--text-muted);margin-bottom:4px">${this.t('本命法宝')}</div>
              <select id="v3-disc-artifact" class="search-input" style="height:30px">
                <option value="">未佩戴法宝</option>
                ${availArtifacts.map(art => `<option value="${art.id}" ${d.artifactId === art.id ? 'selected' : ''}>${escHtml(art.name)} (${art.rarity})</option>`).join('')}
              </select>
            </div>
          </div>

          <div style="font-size:12px;color:var(--text-muted);margin-bottom:6px">师承与掌门特别手段：</div>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <button class="btn-primary-sm" id="v3-btn-accept" ${d.masterId === 'master' ? 'disabled' : ''}>${this.t('收为关门亲传')}</button>
            ${hasBeast ? `<button class="btn-amber-sm" id="v3-btn-feed-beast">${this.t('喂护山神兽')}</button>` : ''}
            ${isDemonic ? `
              <button class="btn-danger-sm" id="v3-btn-soulmark" ${d.soulMarked ? 'disabled' : ''}>${this.t('种生死魂印')} (-40)</button>
              <button class="btn-danger-sm" id="v3-btn-absorb">${this.t('吸功炼化')}</button>
              <button class="btn-danger-sm" id="v3-btn-possess">${this.t('夺舍肉身')} (-200)</button>
            ` : ''}
          </div>
        </div>
      `;
      cards[1].insertAdjacentHTML('beforeend', v3Html);

      document.getElementById('v3-disc-manual').addEventListener('change', e => {
        this.engine.equipManual(d.id, e.target.value);
      });
      document.getElementById('v3-disc-artifact').addEventListener('change', e => {
        this.engine.equipArtifact(d.id, e.target.value);
      });
      document.getElementById('v3-btn-accept').addEventListener('click', () => {
        const res = this.engine.acceptPersonalDisciple(d.id);
        this.toast(res.msg);
      });
      const fb = document.getElementById('v3-btn-feed-beast');
      if (fb) fb.addEventListener('click', () => {
        const res = this.engine.feedDiscipleToBeast(d.id);
        this.toast(res.msg);
      });
      if (isDemonic) {
        document.getElementById('v3-btn-soulmark').addEventListener('click', () => this.toast(this.engine.soulMarkDisciple(d.id).msg));
        document.getElementById('v3-btn-absorb').addEventListener('click', () => this.toast(this.engine.absorbDisciple(d.id).msg));
        document.getElementById('v3-btn-possess').addEventListener('click', () => this.toast(this.engine.possessDisciple(d.id).msg));
      }
    }
  };

  // Enhance Estate with Guardian Beast Sanctuary, Cangjing Manuals, Lianqi Forging
  proto.renderEstate = function () {
    origRenderEstate.call(this);
    const canvas = document.getElementById('estate-canvas');
    if (!canvas) return;
    const r = this.engine.run;
    const bState = r.beast || { hatched: false };
    const bDef = bState.hatched ? this.engine.getBeastDef(bState.id) : null;
    const cjLvl = this.engine.getBuildingLevel('cangjing');
    const lqLvl = this.engine.getBuildingLevel('lianqi');
    const forgeStones = 60 + 25 * lqLvl;
    const forgeHerbs = 15 + 5 * lqLvl;
    const stages = ['', '幼年期', '成长期', '成熟体', '返祖神兽'];

    const v3EstateHtml = `
      <div class="panel-card">
        <div class="panel-head">
          <span class="panel-title">${this.t('御兽灵囿')} · ${this.t('护山灵兽')}</span>
          ${bDef ? `<span class="badge-pill badge-green">${escHtml(bDef.name)} · ${stages[bState.stage] || ''} (战力+${bDef.basePower * bState.stage})</span>` : `<span class="badge-pill badge-gray">待孵化</span>`}
        </div>
        <div class="scene-banner">${this.artImg(DATA.ASSETS.scenes.beast, '', '兽')}</div>
        ${!bState.hatched ? `
          <div class="beast-card">
            <div style="font-size:12.5px;color:var(--text-secondary)">后山灵穴可孵化护山瑞兽或太古凶兽，提供偷财、护阵、招新、强战或吞噬叛徒等强力被动！</div>
            <button class="btn-primary-sm" id="v3-btn-hatch-beast">孵化护山灵卵 (-50灵石 -20灵草)</button>
          </div>
        ` : `
          <div class="beast-card">
            <div style="flex:1;min-width:220px">
              <div style="font-size:12.5px;color:var(--text-secondary);margin-bottom:6px">${escHtml(this.t(bDef.desc))}</div>
              <div class="mini-row"><span>成长进度 (当前 ${bState.stage}/4 阶)</span><strong class="tabular">${bState.stage >= 4 ? '已至巅峰' : `${bState.exp} / ${bState.stage * 60}`}</strong></div>
              <div class="bar-track"><div class="bar-fill green" style="width:${bState.stage >= 4 ? 100 : Math.min(100, Math.round((bState.exp / (bState.stage * 60)) * 100))}%"></div></div>
            </div>
            <button class="btn-primary-sm" id="v3-btn-feed-beast-food" ${bState.stage >= 4 ? 'disabled' : ''}>喂养灵草 (-30灵石 -25灵草)</button>
          </div>
        `}
      </div>

      <div class="grid-2">
        <div class="panel-card">
          <div class="panel-head">
            <span class="panel-title">藏经阁 · ${this.t('镇派功法')}</span>
            <span class="panel-sub">当前藏经阁 Lv.${cjLvl} · 已收录 ${r.manuals.length}/${DATA.MANUALS.length}</span>
          </div>
          <div style="display:flex;flex-direction:column;gap:7px;max-height:360px;overflow-y:auto">
            ${DATA.MANUALS.map(man => {
              const owned = r.manuals.includes(man.id);
              const locked = cjLvl < man.reqCangjing;
              return `
                <div class="pill-row">
                  <div class="pill-row-main">
                    <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
                      <strong>${escHtml(man.name)}</strong>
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
        </div>

        <div class="panel-card">
          <div class="panel-head">
            <span class="panel-title">炼器坊 · ${this.t('本命神兵')}</span>
            <button class="btn-primary-sm" id="v3-btn-forge" ${lqLvl < 1 ? 'disabled' : ''}>${lqLvl < 1 ? '需1级炼器坊' : `开炉炼器 (-${forgeStones}灵石 -${forgeHerbs}灵草)`}</button>
          </div>
          <div class="scene-banner compact">${this.artImg(DATA.ASSETS.scenes.forge, '', '器')}</div>
          <div style="display:flex;flex-direction:column;gap:7px;max-height:240px;overflow-y:auto">
            ${r.artifacts.length === 0
              ? `<div style="padding:18px;text-align:center;color:var(--text-muted);font-size:12px">暂无铸造法宝，建造炼器坊后即可开炉锻造随机词条神兵！</div>`
              : r.artifacts.map(art => {
                  const holder = art.equippedBy === 'master' ? this.t('掌门')
                    : (art.equippedBy ? (r.disciples.find(d => d.id === art.equippedBy)?.name || '未知') : null);
                  const afText = (art.affixes || []).map(id => DATA.ARTIFACT_AFFIXES.find(a => a.id === id)?.desc || '').join(' / ');
                  return `
                    <div class="trait-box" style="margin-bottom:0">
                      <div class="trait-box-head">
                        <strong>${escHtml(art.name)}</strong>
                        ${art.stolenBy
                          ? `<span class="badge-pill badge-red">被叛徒盗走</span>`
                          : (holder ? `<span class="badge-pill badge-green">佩戴：${escHtml(holder)}</span>` : `<span class="badge-pill badge-${art.color}">${art.rarity} · 闲置</span>`)
                        }
                      </div>
                      <div class="trait-box-desc">${escHtml(afText)}</div>
                    </div>
                  `;
                }).join('')
            }
          </div>
        </div>
      </div>
    `;

    canvas.insertAdjacentHTML('beforeend', v3EstateHtml);

    const hatchBtn = document.getElementById('v3-btn-hatch-beast');
    if (hatchBtn) hatchBtn.addEventListener('click', () => this.toast(this.engine.hatchBeast().msg));
    const feedFoodBtn = document.getElementById('v3-btn-feed-beast-food');
    if (feedFoodBtn) feedFoodBtn.addEventListener('click', () => this.toast(this.engine.feedBeast().msg));
    document.getElementById('v3-btn-forge').addEventListener('click', () => this.toast(this.engine.forgeArtifact().msg));
    canvas.querySelectorAll('[data-unlock-manual]').forEach(btn => {
      btn.addEventListener('click', () => this.toast(this.engine.unlockManual(btn.dataset.unlockManual).msg));
    });
  };

  // Enhance Affairs with Master Equip, Doctrines & Factions
  proto.renderAffairs = function () {
    origRenderAffairs.call(this);
    const canvas = document.getElementById('affairs-canvas');
    if (!canvas) return;
    const r = this.engine.run;
    const m = r.master;

    // 1. Add Master manual & artifact equip bar inside first panel-card
    const firstCard = canvas.querySelector('.panel-card');
    if (firstCard) {
      const unlockedManuals = r.manuals.map(id => this.engine.getManual(id)).filter(Boolean);
      const availArtifacts = r.artifacts.filter(a => !a.stolenBy && (!a.equippedBy || a.equippedBy === 'master'));
      const customNote = m.customRootId ? `<div style="font-size:11.5px;color:var(--purple);margin-bottom:8px">夺舍肉身：${this.engine.getRoot(m.customRootId).name} · ${this.engine.getConst(m.customConstId).name}</div>` : '';
      firstCard.insertAdjacentHTML('beforeend', `
        <div style="margin-top:12px;padding-top:10px;border-top:1px solid var(--border-color)">
          ${customNote}
          <div class="equip-bar" style="margin-bottom:0">
            <select id="v3-master-manual" class="search-input" style="height:29px">
              <option value="">掌门未配功法</option>
              ${unlockedManuals.map(man => `<option value="${man.id}" ${m.manualId === man.id ? 'selected' : ''}>${escHtml(man.name)}</option>`).join('')}
            </select>
            <select id="v3-master-artifact" class="search-input" style="height:29px">
              <option value="">掌门未佩法宝</option>
              ${availArtifacts.map(art => `<option value="${art.id}" ${m.artifactId === art.id ? 'selected' : ''}>${escHtml(art.name)}</option>`).join('')}
            </select>
          </div>
        </div>
      `);
      document.getElementById('v3-master-manual').addEventListener('change', e => this.engine.equipManual('master', e.target.value));
      document.getElementById('v3-master-artifact').addEventListener('change', e => this.engine.equipArtifact('master', e.target.value));
    }

    // 2. Append Doctrine & Lineage Factions panels
    const curDoc = r.doctrine ? r.doctrine.path : 'neutral';
    const factions = this.engine.getFactions();

    canvas.insertAdjacentHTML('beforeend', `
      <div class="panel-card">
        <div class="panel-head">
          <div>
            <span class="panel-title">宗门道统路线（决定门派禁术与外交手段）</span>
            <div class="panel-sub">首次立道免费；此后改道需灵石并冷却 12 旬，外交态度奖励每世仅首次生效</div>
          </div>
          <div style="display:flex;gap:6px">
            ${curDoc === 'righteous' ? `<button class="btn-primary-sm" id="v3-btn-righteous-pact">正气盟约 (-80灵石)</button>` : ''}
            ${curDoc === 'merchant' ? `<button class="btn-amber-sm" id="v3-btn-hire-merc">雇佣散修军团 (-150灵石)</button>` : ''}
          </div>
        </div>
        <div class="grid-2" style="grid-template-columns:repeat(4,minmax(0,1fr));gap:10px">
          ${DATA.DOCTRINES.map(doc => {
            const status = this.engine.getDoctrineSwitchStatus(doc.id);
            const isCurrent = curDoc === doc.id;
            const buttonText = isCurrent
              ? '已定此道'
              : status.ticksLeft > 0
                ? `冷却 ${status.ticksLeft} 旬`
                : status.cost > 0
                  ? `改换道统 (-${status.cost}灵石)`
                  : '首次立道（免费）';
            return `
            <div class="shop-item ${isCurrent ? 'selected' : ''}">
              <div>
                <div class="shop-item-top">
                  <span class="shop-item-name">${escHtml(this.t(doc.name))}</span>
                  <span class="badge-pill badge-${doc.badge}">${isCurrent ? '当前道统' : (status.ticksLeft > 0 ? '冷却中' : '可选')}</span>
                </div>
                <div class="shop-item-desc" style="margin-top:5px">${escHtml(this.t(doc.desc))}</div>
                <div style="font-size:11px;color:var(--text-muted);margin-top:5px">${escHtml(status.msg)}</div>
              </div>
              <button class="${isCurrent ? 'btn-primary-sm' : 'btn-ghost-sm'}" data-set-doctrine="${doc.id}" ${isCurrent || !status.ok ? 'disabled' : ''}>
                ${buttonText}
              </button>
            </div>`;
          }).join('')}
        </div>
      </div>

      <div class="panel-card">
        <div class="panel-head">
          <span class="panel-title">师徒谱系与${this.t('派系山头')}</span>
          <span class="panel-sub">长老会自行收徒拉山头，处置其门生将引起长老不满</span>
        </div>
        <div class="faction-grid">
          ${factions.map(f => `
            <div class="faction-card">
              <div style="display:flex;align-items:center;gap:9px;margin-bottom:8px">
                ${this.artImg(f.leaderPortrait, 'pt-36', f.leaderName)}
                <div>
                  <strong style="font-size:13px">${escHtml(this.t(f.name))}</strong>
                  <div style="font-size:11px;color:var(--text-muted)">派系战力 ${f.power} · 均忠 ${f.avgLoyalty}</div>
                </div>
              </div>
              <div style="font-size:11.5px;color:var(--text-secondary)">
                门下（${f.members.length}人）：${f.members.length ? f.members.map(x => escHtml(x.name)).join('、') : '暂无门生'}
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `);

    const rpBtn = document.getElementById('v3-btn-righteous-pact');
    if (rpBtn) rpBtn.addEventListener('click', () => this.toast(this.engine.righteousPact().msg));
    const hmBtn = document.getElementById('v3-btn-hire-merc');
    if (hmBtn) hmBtn.addEventListener('click', () => this.toast(this.engine.hireMercenaries().msg));
    canvas.querySelectorAll('[data-set-doctrine]').forEach(btn => {
      btn.addEventListener('click', () => this.toast(this.engine.setDoctrine(btn.dataset.setDoctrine).msg));
    });
  };

  // Enhance World with Espionage, Marriage & Merchant Loans
  proto.renderWorld = function () {
    origRenderWorld.call(this);
    const canvas = document.getElementById('world-canvas');
    if (!canvas) return;
    const r = this.engine.run;
    const isMerchant = r.doctrine && r.doctrine.path === 'merchant';

    // Add Spy / Marriage / Loan buttons to each sect row
    const rows = canvas.querySelectorAll('table.oa-table tbody tr');
    rows.forEach((tr, idx) => {
      const s = r.sects[idx];
      if (!s) return;
      const actionWrap = tr.querySelector('td:last-child > div');
      if (!actionWrap) return;
      actionWrap.insertAdjacentHTML('beforeend', `
        <button class="btn-ghost-sm" data-v3-spy="${s.id}">${this.t('派驻暗桩')}</button>
        <button class="btn-ghost-sm" data-v3-marry="${s.id}" ${s.marriedTicks > 0 ? 'disabled' : ''}>${s.marriedTicks > 0 ? `联姻(${s.marriedTicks}旬)` : this.t('宗门联姻')}</button>
        ${isMerchant ? `<button class="btn-amber-sm" data-v3-loan="${s.id}">${this.t('商道放款')}(-150)</button>` : ''}
      `);
    });

    const spies = r.disciples.filter(d => d.job === 'spy');
    canvas.insertAdjacentHTML('beforeend', `
      <div class="grid-2">
        <div class="panel-card">
          <div class="panel-head">
            <span class="panel-title">无间道 · ${this.t('派驻暗桩')}情报局</span>
            <span class="panel-sub">${spies.length} 名卧底潜伏中</span>
          </div>
          ${spies.length === 0
            ? `<div style="font-size:12.5px;color:var(--text-muted)">暂无外派暗桩。可在上方势力榜任选宗门派驻暗桩窃取灵石、偷学功法或破坏敌阵！</div>`
            : spies.map(sp => {
                const target = r.sects.find(s => s.id === sp.spySectId);
                const profile = this.engine.getSpyProfile(sp);
                return `
                  <div class="pill-row" style="margin-bottom:6px">
                    <div style="display:flex;align-items:center;gap:8px">
                      ${this.artImg(this.engine.portraitOf(sp), 'pt-28', sp.name)}
                      <div>
                        <strong>${escHtml(sp.name)}</strong>
                        <span style="font-size:11.5px;color:var(--text-muted)">潜伏于「${escHtml(target ? target.name : '')}」· 忠${sp.loyalty}</span>
                        <div style="font-size:11.5px;color:var(--text-muted)">下次成功率 ${Math.round(profile.successRate * 100)}% · 每3旬经费 ${profile.upkeep}</div>
                      </div>
                    </div>
                    <div style="display:flex;align-items:center;gap:6px">
                      <span class="badge-pill ${profile.exposure >= 60 ? 'badge-red' : (profile.exposure >= 30 ? 'badge-amber' : 'badge-green')} tabular">暴露 ${profile.exposure}%</span>
                      <button class="btn-ghost-sm" data-recall-spy="${sp.id}">召回</button>
                    </div>
                  </div>
                `;
              }).join('')
          }
        </div>

        <div class="panel-card">
          <div class="panel-head">
            <span class="panel-title">商业债权 · 风险账本</span>
            <span class="panel-sub">${(r.loans || []).length} 笔放款待收回</span>
          </div>
          ${(r.loans || []).length === 0
            ? `<div style="font-size:12.5px;color:var(--text-muted)">万金商盟可放出 150 灵石，6 旬后按账面概率收回 230；违约仅追回 30、好感 -20，不再以宗抵债。</div>`
            : r.loans.map(ln => `
              <div class="pill-row" style="margin-bottom:6px">
                <div>
                  <strong>${escHtml(ln.sectName)}</strong> · 足额回款 ${ln.amount} / 坏账追回 ${ln.defaultRecovery ?? 30}
                  <div style="font-size:11.5px;color:var(--text-muted)">回款率 ${Math.round((ln.repayChance ?? 0.68) * 100)}% · 违约不会获得附属</div>
                </div>
                <span class="badge-pill badge-amber tabular">剩余 ${ln.ticksLeft} 旬</span>
              </div>
            `).join('')
          }
        </div>
      </div>
    `);

    canvas.querySelectorAll('[data-v3-spy]').forEach(btn => {
      btn.addEventListener('click', () => this.openDiscipleSelectModal('spy', btn.dataset.v3Spy));
    });
    canvas.querySelectorAll('[data-v3-marry]').forEach(btn => {
      btn.addEventListener('click', () => this.openDiscipleSelectModal('marry', btn.dataset.v3Marry));
    });
    canvas.querySelectorAll('[data-v3-loan]').forEach(btn => {
      btn.addEventListener('click', () => this.toast(this.engine.issueLoan(btn.dataset.v3Loan).msg));
    });
    canvas.querySelectorAll('[data-recall-spy]').forEach(btn => {
      btn.addEventListener('click', () => this.engine.recallSpy(btn.dataset.recallSpy));
    });
  };

  proto.openDiscipleSelectModal = function (mode, sectId) {
    const s = this.engine.run.sects.find(x => x.id === sectId);
    const free = this.engine.run.disciples.filter(d => d.job !== 'expedition' && d.job !== 'spy' && d.job !== 'marching' && !(d.injuryTicks > 0));
    if (!s) return;

    this.customModalOpen = true;
    const backdrop = document.getElementById('modal-backdrop');
    const card = document.getElementById('modal-card');
    backdrop.classList.remove('hidden');

    const title = mode === 'spy' ? `派驻暗桩潜伏「${s.name}」` : `挑选弟子与「${s.name}」联姻`;
    const desc = mode === 'spy'
      ? '每 3 旬行动并消耗 18 灵石；成功暴露 +12，失败 +24，断供暴露 +18 且忠诚 -6。暴露会压低后续成功率，满值或被识破时负伤归宗、对方好感 -30；高忠诚可降低反水风险。'
      : '联姻弟子将嫁/入赘对方宗门，换取好感 +45、两年免战及每旬 +20 商路分红！';

    card.innerHTML = `
      <div class="modal-head">
        <span class="modal-title">${escHtml(this.t(title))}</span>
      </div>
      <div style="font-size:12.5px;color:var(--text-secondary);margin-bottom:12px">${escHtml(this.t(desc))}</div>
      ${free.length === 0
        ? `<div style="padding:14px;background:var(--bg-subtle);border-radius:8px;margin-bottom:14px">暂无空闲弟子</div>`
        : `<select id="v3-sel-disc" class="search-input" style="margin-bottom:14px">
            ${free.map(d => `<option value="${d.id}">${escHtml(d.name)} · 忠${d.loyalty} · ${this.engine.getConst(d.constId).name}${mode === 'spy' ? ` · 初始成功率 ${Math.round(this.engine.getSpyProfile(d).successRate * 100)}%` : ''}</option>`).join('')}
          </select>`
      }
      <div style="display:flex;gap:8px;justify-content:flex-end">
        <button class="btn-ghost-sm" id="v3-sel-cancel">取消</button>
        <button class="btn-primary-sm" id="v3-sel-ok" ${free.length === 0 ? 'disabled' : ''}>确认派遣</button>
      </div>
    `;
    document.getElementById('v3-sel-cancel').addEventListener('click', () => {
      this.customModalOpen = false;
      backdrop.classList.add('hidden');
    });
    const okBtn = document.getElementById('v3-sel-ok');
    if (okBtn && free.length > 0) {
      okBtn.addEventListener('click', () => {
        const did = document.getElementById('v3-sel-disc').value;
        const res = mode === 'spy' ? this.engine.dispatchSpy(did, sectId) : this.engine.proposeMarriage(did, sectId);
        this.customModalOpen = false;
        backdrop.classList.add('hidden');
        this.toast(res.msg);
      });
    }
  };

  // Support 5-Year Summit Modal in renderModals
  proto.renderModals = function () {
    const r = this.engine.run;
    if (!r.ended && !r.activeTribulation && !r.activeWar && r.activeSummit) {
      this.customModalOpen = false;
      const sm = r.activeSummit;
      const backdrop = document.getElementById('modal-backdrop');
      const card = document.getElementById('modal-card');
      backdrop.classList.remove('hidden');

      card.innerHTML = `
        <div class="modal-head">
          <span class="modal-title">第 ${sm.year} 年 · ${this.t('青州仙盟论剑')}</span>
          <span class="badge-pill badge-gold">五年一度天骄盛会</span>
        </div>
        <div class="scene-banner compact">${this.artImg(DATA.ASSETS.scenes.tournament, '', '剑')}</div>
        <div style="font-size:12.5px;color:var(--text-secondary);margin-bottom:10px">
          青州各大名门天骄齐聚论剑台！夺魁即奖 +500 灵石、+15 轮回点与绝世神兵！（麒麟子出战战力额外 +30%）
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px">
          ${sm.rivals.map(rv => `<span class="badge-pill badge-subtle">${escHtml(rv.name)} (战力${rv.power})</span>`).join('')}
        </div>
        ${!sm.finished ? `
          <div style="display:flex;gap:8px;align-items:center;margin-bottom:10px">
            <select id="v3-summit-champ" class="search-input" style="flex:1;height:32px">
              ${r.disciples.map(d => `<option value="${d.id}">${escHtml(d.name)} ${d.isQilin ? '[麒麟子]' : ''} · 战力${this.engine.getDisciplePower(d)}</option>`).join('')}
            </select>
            <button class="btn-primary-sm" id="v3-btn-run-summit">登台论剑！</button>
          </div>
        ` : `
          <div class="battle-log-box">${sm.logs.map(l => `<div>${escHtml(this.t(l))}</div>`).join('')}</div>
          <div style="display:flex;justify-content:flex-end">
            <button class="btn-primary-sm" id="v3-btn-close-summit">凯旋退场</button>
          </div>
        `}
      `;
      const runBtn = document.getElementById('v3-btn-run-summit');
      if (runBtn) runBtn.addEventListener('click', () => this.engine.runSummit(document.getElementById('v3-summit-champ').value));
      const closeBtn = document.getElementById('v3-btn-close-summit');
      if (closeBtn) closeBtn.addEventListener('click', () => this.engine.closeSummit());
      return;
    }

    origRenderModals.call(this);
  };
})(typeof window !== 'undefined' ? window : globalThis);
