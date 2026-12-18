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

  const origApplyHash = proto.applyHashHooks;
  const origRenderWorld = proto.renderWorld;
  const origRenderEstate = proto.renderEstate;
  const origRenderAffairs = proto.renderAffairs;
  const origRenderInspector = proto.renderDiscipleInspector;
  const origRenderRankings = proto.renderRankings;
  const origRenderModals = proto.renderModals;
  const origRenderTourneyContent = proto.renderTournamentModalContent;

  proto.applyHashHooks = function () {
    if (this.engine.run.activeAuction) this.engine.closeAuction();
    origApplyHash.call(this);
    if (this.engine.run.activeAuction) this.engine.closeAuction();
  };

  // 1. World View: Interactive Qingzhou Map + Markets + Public Mines + Marching Dispatch
  proto.openMarchModal = function (kind, targetId) {
    const r = this.engine.run;
    const targetName = (kind === 'mine' || kind === 'occupy_mine')
      ? (DATA.WORLD_MAP.mines.find(x => x.id === targetId)?.name || targetId)
      : (r.sects.find(s => s.id === targetId)?.name || targetId);
    const travel = this.engine.calcMapTravelTicks('home', targetId);
    const idleDisciples = r.disciples.filter(d => d.job !== 'expedition' && d.job !== 'marching');
    const neutralAllies = r.sects.filter(s => s.id !== targetId && s.relation !== 'overlord' && s.attitude >= 10);

    this.customModalOpen = true;
    const backdrop = document.getElementById('modal-backdrop');
    const card = document.getElementById('modal-card');
    backdrop.classList.remove('hidden');

    card.innerHTML = `
      <div class="modal-head">
        <span class="modal-title">${this.t('行军出征')} → 「${escHtml(targetName)}」</span>
        <span class="badge-pill badge-blue">预计路程 ${travel} 旬</span>
      </div>
      <div style="font-size:12px;color:var(--text-secondary);margin-bottom:10px">
        选派队伍出征期间，驻守老家的留守战力若低于出征战力，可能遭敌对邻宗趁虚突袭山门！
      </div>
      <div style="display:flex;align-items:center;gap:12px;margin-bottom:10px;flex-wrap:wrap">
        <label style="display:flex;align-items:center;gap:6px;font-size:12.5px;font-weight:600;cursor:pointer">
          <input type="checkbox" id="v7-march-master" ${kind === 'attack_sect' ? 'checked' : ''} />
          宗主亲征（战力 ${this.engine.getMasterPower()}）
        </label>
        ${kind === 'attack_sect' && neutralAllies.length ? `
          <select id="v7-march-ally" class="search-input" style="width:220px;height:28px">
            <option value="">不雇佣邻宗夹击</option>
            ${neutralAllies.map(s => `<option value="${s.id}">买通「${escHtml(s.name)}」夹击 (-150灵石 · 战力+35%)</option>`).join('')}
          </select>
        ` : ''}
      </div>
      <div style="max-height:210px;overflow-y:auto;display:flex;flex-direction:column;gap:5px;margin-bottom:12px">
        ${idleDisciples.length === 0
          ? `<div style="padding:12px;text-align:center;color:var(--text-muted);font-size:12px">暂无空闲弟子可选派</div>`
          : idleDisciples.map((d, idx) => `
              <label class="pill-row" style="cursor:pointer;padding:6px 10px">
                <span style="display:flex;align-items:center;gap:8px">
                  <input type="checkbox" class="v7-march-chk" value="${d.id}" ${idx < 2 ? 'checked' : ''} />
                  <strong>${escHtml(d.name)}</strong>
                  <span class="badge-pill badge-subtle">${escHtml(this.engine.getRealm(d.realmIdx).name)}</span>
                  ${this.pathBadge(d.cultPath || 'spell')}
                </span>
                <span class="tabular" style="font-size:12px">战力 ${this.engine.getDisciplePower(d)}</span>
              </label>
            `).join('')
        }
      </div>
      <div style="display:flex;justify-content:flex-end;gap:8px">
        <button class="btn-ghost-sm" id="v7-march-cancel">取消</button>
        <button class="btn-primary-sm" id="v7-march-go">擂鼓出兵</button>
      </div>
    `;

    document.getElementById('v7-march-cancel').addEventListener('click', () => {
      this.customModalOpen = false;
      backdrop.classList.add('hidden');
    });
    document.getElementById('v7-march-go').addEventListener('click', () => {
      const includeMaster = !!document.getElementById('v7-march-master')?.checked;
      const memberIds = [...card.querySelectorAll('.v7-march-chk:checked')].map(el => el.value);
      const allySectId = document.getElementById('v7-march-ally')?.value || '';
      const res = this.engine.dispatchMarch({ kind, targetId, memberIds, includeMaster, allySectId });
      if (res.ok) {
        this.customModalOpen = false;
        backdrop.classList.add('hidden');
      }
      this.toast(res.msg);
    });
  };

  proto.renderWorld = function () {
    origRenderWorld.call(this);
    const canvas = document.getElementById('world-canvas');
    if (!canvas) return;

    const r = this.engine.run;
    const wm = DATA.WORLD_MAP;
    this.v7SelectedNode = this.v7SelectedNode || { type: 'market', id: 'mkt_qingyun' };
    const sel = this.v7SelectedNode;

    const nodeLookup = new Map();
    nodeLookup.set('home', wm.home);
    wm.sects.forEach(s => nodeLookup.set(s.id, s));
    wm.markets.forEach(m => nodeLookup.set(m.id, m));
    wm.mines.forEach(m => nodeLookup.set(m.id, m));
    wm.dungeons.forEach(d => nodeLookup.set(d.id, d));

    const edgesSvg = wm.edges.map(([aId, bId]) => {
      const a = nodeLookup.get(aId);
      const b = nodeLookup.get(bId);
      if (!a || !b) return '';
      return `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" class="map-road" />`;
    }).join('');

    const marchesSvg = (r.marches || []).map(mr => {
      const to = nodeLookup.get(mr.targetId) || wm.home;
      const pct = Math.min(1, Math.max(0.1, (mr.totalTicks - mr.remainTicks) / Math.max(1, mr.totalTicks)));
      const cx = Math.round(wm.home.x + (to.x - wm.home.x) * pct);
      const cy = Math.round(wm.home.y + (to.y - wm.home.y) * pct);
      return `
        <line x1="${wm.home.x}" y1="${wm.home.y}" x2="${to.x}" y2="${to.y}" class="map-march-line" />
        <g transform="translate(${cx},${cy})">
          <circle r="9" class="map-march-dot" />
          <text y="-13" text-anchor="middle" class="map-march-lbl">战${mr.squadPower} · ${mr.remainTicks}旬</text>
        </g>
      `;
    }).join('');

    const renderNode = (id, type, x, y, label, fillCls, subLabel) => {
      const active = sel.id === id ? 'selected' : '';
      const rSize = type === 'home' ? 14 : (type === 'sect' ? 11 : 9);
      return `
        <g class="map-node ${fillCls} ${active}" data-map-type="${type}" data-map-id="${id}" transform="translate(${x},${y})">
          <circle r="${rSize}" />
          <text y="${rSize + 13}" text-anchor="middle" class="map-node-label">${escHtml(label)}</text>
          ${subLabel ? `<text y="${-rSize - 5}" text-anchor="middle" class="map-node-sub">${escHtml(subLabel)}</text>` : ''}
        </g>
      `;
    };

    const sectsSvg = wm.sects.map(sn => {
      const s = r.sects.find(x => x.id === sn.id);
      const relCls = s && s.relation === 'vassal' ? 'node-ally' : (s && s.relation === 'overlord' ? 'node-boss' : 'node-sect');
      return renderNode(sn.id, 'sect', sn.x, sn.y, s ? s.name : sn.id, relCls, s ? `战${s.power}` : '');
    }).join('');

    const marketsSvg = wm.markets.map(mk => renderNode(mk.id, 'market', mk.x, mk.y, mk.name, 'node-market', '坊市')).join('');
    const minesSvg = wm.mines.map(mn => {
      const st = (r.publicMines || []).find(x => x.id === mn.id);
      const sub = st && st.owner === 'home' ? '★我占' : `守${mn.defPower}`;
      return renderNode(mn.id, 'mine', mn.x, mn.y, mn.name, st && st.owner === 'home' ? 'node-ally' : 'node-mine', sub);
    }).join('');
    const dgsSvg = wm.dungeons.map(dg => renderNode(dg.id, 'dungeon', dg.x, dg.y, dg.name, 'node-dungeon', '')).join('');
    const homeSvg = renderNode('home', 'home', wm.home.x, wm.home.y, this.t(r.sectName), 'node-home', `总战${this.engine.getSectTotalPower()}`);

    // Build Selected Node Detail HTML
    let detailHtml = '';
    if (sel.type === 'market') {
      const mk = wm.markets.find(x => x.id === sel.id) || wm.markets[0];
      detailHtml = `
        <div class="panel-head">
          <div>
            <span class="panel-title">${escHtml(this.t(mk.name))} · ${this.t('修仙坊市')}</span>
            <div class="panel-sub">${escHtml(mk.desc)}（每 6 旬自动换货）</div>
          </div>
          <span class="badge-pill badge-blue tabular">灵石 ${r.stones}</span>
        </div>
        <div class="v7-market-grid">
          ${(r.marketStock || []).map((item, idx) => `
            <div class="pill-row">
              <div class="pill-row-main">
                <strong>${escHtml(item.name)}</strong>
                <div style="font-size:11px;color:var(--text-muted)">${escHtml(item.desc)}</div>
              </div>
              <button class="btn-primary-xs" data-v7-buy="${idx}" ${item.sold ? 'disabled' : ''}>
                ${item.sold ? '已售罄' : `购买 (-${item.price})`}
              </button>
            </div>
          `).join('')}
        </div>
      `;
    } else if (sel.type === 'mine') {
      const mn = wm.mines.find(x => x.id === sel.id) || wm.mines[0];
      const st = (r.publicMines || []).find(x => x.id === mn.id) || { owner: null };
      const travel = this.engine.calcMapTravelTicks('home', mn.id);
      detailHtml = `
        <div class="panel-head">
          <div>
            <span class="panel-title">${escHtml(mn.name)} · ${this.t('公共灵矿')}</span>
            <div class="panel-sub">${escHtml(mn.desc)}</div>
          </div>
          <span class="badge-pill ${st.owner === 'home' ? 'badge-green' : 'badge-amber'}">${st.owner === 'home' ? '本宗占领中' : `无主/守军战力 ${mn.defPower}`}</span>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">
          <div style="font-size:12.5px;color:var(--text-secondary)">
            每旬产量：<strong>+${mn.stones} 灵石</strong>、<strong>+${mn.herbs} 灵草</strong>、<strong>${Math.round(mn.starIron * 100)}% 产星辰精铁</strong> · 行军距离 ${travel} 旬
          </div>
          <div style="display:flex;gap:8px">
            ${st.owner === 'home'
              ? `<button class="btn-ghost-sm" id="v7-recall-mine">撤回矿脉驻军</button>`
              : `<button class="btn-primary-sm" id="v7-march-mine">派队强占 (${travel}旬)</button>`
            }
          </div>
        </div>
      `;
    } else if (sel.type === 'sect') {
      const s = r.sects.find(x => x.id === sel.id) || r.sects[0];
      const travel = this.engine.calcMapTravelTicks('home', s.id);
      const allyNames = (r.sectAlliances[s.id] || []).map(id => r.sects.find(x => x.id === id)?.name).filter(Boolean).join('、') || '无';
      detailHtml = `
        <div class="panel-head">
          <div style="display:flex;align-items:center;gap:10px">
            ${this.artImg(DATA.ASSETS.sects[s.id], 'pt-36', s.name)}
            <div>
              <span class="panel-title">${escHtml(s.name)}（战力 ${s.power}）</span>
              <div class="panel-sub">${escHtml(s.style)} · 盟友：${escHtml(allyNames)} · 路程 ${travel} 旬</div>
            </div>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <button class="btn-ghost-sm" data-v7-gift="${s.id}">送礼 (-80)</button>
            ${s.relation === 'neutral' ? `<button class="btn-danger-sm" id="v7-march-sect">${this.t('行军出征')} (${travel}旬)</button>` : ''}
          </div>
        </div>
        <div style="font-size:12px;color:var(--text-secondary)">提示：攻打拥有盟友的宗门可能触发半路伏击，请确保留守战力或买通邻宗反手夹击！</div>
      `;
    } else {
      detailHtml = `
        <div class="panel-head">
          <span class="panel-title">${escHtml(this.t(r.sectName))} · ${this.t('青州舆图')}调度中心</span>
          <div style="display:flex;gap:6px">
            ${r.activeAuction ? `<button class="btn-amber-sm" id="v7-open-auc">进入万宝拍卖会</button>` : ''}
            <button class="btn-ghost-sm" id="v7-goto-dungeon">前往秘境探险 →</button>
          </div>
        </div>
        <div style="font-size:12.5px;color:var(--text-secondary)">
          点击上方地图中的<strong>宗门、坊市或公共灵矿</strong>节点，可查看情报、采购黄/玄阶功法与稀缺材料、或点兵行军抢占地盘！当前行军中队伍：${r.marches.length} 支。
        </div>
      `;
    }

    const chronicleHtml = (r.worldChronicle || []).slice(0, 5).map(c => `<div><span class="badge-pill badge-subtle">${escHtml(c.date)}</span> ${escHtml(c.text)}</div>`).join('');

    const mapCardHtml = `
      <div class="panel-card">
        <div class="panel-head">
          <div>
            <span class="panel-title">${this.t('青州舆图')} · 地理距离与实时战局</span>
            <div class="panel-sub">行军需要路程，留守空虚会遭偷家，打盟友会遇半路伏击</div>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;font-size:11px">
            <span class="badge-pill badge-blue">● 本宗</span>
            <span class="badge-pill badge-red">● 他宗</span>
            <span class="badge-pill badge-amber">● 坊市</span>
            <span class="badge-pill badge-green">● 公共灵矿</span>
          </div>
        </div>
        <div class="qingzhou-map-wrap">
          <svg viewBox="0 0 ${wm.width} ${wm.height}" class="qingzhou-map-svg">
            ${edgesSvg}
            ${marchesSvg}
            ${dgsSvg}
            ${marketsSvg}
            ${minesSvg}
            ${sectsSvg}
            ${homeSvg}
          </svg>
        </div>
        ${(r.marches || []).length ? `
          <div class="v7-marches-bar">
            ${r.marches.map(m => `<span class="badge-pill badge-red">出征→${escHtml(m.targetName)} (战${m.squadPower} · 余${m.remainTicks}旬)</span>`).join('')}
          </div>
        ` : ''}
        <div class="v7-node-detail">${detailHtml}</div>
        ${chronicleHtml ? `<div class="v7-chronicle-box">${chronicleHtml}</div>` : ''}
      </div>
    `;

    canvas.insertAdjacentHTML('afterbegin', mapCardHtml);

    // Override attack buttons on the sect table so they dispatch realistic marches
    canvas.querySelectorAll('[data-dip][data-act="attack"]').forEach(btn => {
      const clone = btn.cloneNode(true);
      btn.replaceWith(clone);
      clone.textContent = `${this.t('行军出征')}(${this.engine.calcMapTravelTicks('home', clone.dataset.dip)}旬)`;
      clone.addEventListener('click', () => this.openMarchModal('attack_sect', clone.dataset.dip));
    });

    canvas.querySelectorAll('[data-map-id]').forEach(el => {
      el.addEventListener('click', () => {
        this.v7SelectedNode = { type: el.dataset.mapType, id: el.dataset.mapId };
        this.renderWorld();
      });
    });
    canvas.querySelectorAll('[data-v7-buy]').forEach(btn => {
      btn.addEventListener('click', () => this.toast(this.engine.buyMarketItem(parseInt(btn.dataset.v7Buy, 10)).msg));
    });
    const mMineBtn = document.getElementById('v7-march-mine');
    if (mMineBtn) mMineBtn.addEventListener('click', () => this.openMarchModal('occupy_mine', sel.id));
    const recBtn = document.getElementById('v7-recall-mine');
    if (recBtn) recBtn.addEventListener('click', () => this.toast(this.engine.recallMineGarrison(sel.id).msg));
    const mSectBtn = document.getElementById('v7-march-sect');
    if (mSectBtn) mSectBtn.addEventListener('click', () => this.openMarchModal('attack_sect', sel.id));
    canvas.querySelectorAll('[data-v7-gift]').forEach(btn => {
      btn.addEventListener('click', () => {
        const res = this.engine.diplomacyAction(btn.dataset.v7Gift, 'gift');
        if (res && !res.ok) this.toast(res.msg);
      });
    });
    const gd = document.getElementById('v7-goto-dungeon');
    if (gd) gd.addEventListener('click', () => this.switchTab('dungeon'));
    const oa = document.getElementById('v7-open-auc');
    if (oa) oa.addEventListener('click', () => this.renderModals());
  };

  // 2. Estate: Forge Odds + Materials + Dismantle + Manual Source/Contrib Labels
  proto.renderEstate = function () {
    origRenderEstate.call(this);
    const canvas = document.getElementById('estate-canvas');
    if (!canvas) return;
    const r = this.engine.run;

    // A. Enhance Forge Panel with Materials, Live Odds & Dismantle buttons
    const panels = [...canvas.querySelectorAll('.panel-card')];
    const forgePanel = panels.find(p => p.textContent.includes('炼器坊 ·'));
    if (forgePanel) {
      const probs = this.engine.getForgeProbabilities(!!this.v7UseStarIron);
      const mats = r.forgeMaterials || { starIron: 0, spiritCore: 0 };
      const oldBtn = document.getElementById('v3-btn-forge');
      if (oldBtn) {
        const clone = oldBtn.cloneNode(true);
        oldBtn.replaceWith(clone);
        clone.id = 'v7-btn-forge';
        clone.addEventListener('click', () => {
          const chk = document.getElementById('v7-use-star-iron');
          const res = this.engine.forgeArtifact(!!(chk && chk.checked));
          this.toast(res.msg);
        });
      }

      const probStrip = `
        <div class="forge-prob-bar">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px">
            <span style="font-size:11.5px">材料库存：<strong>${this.t('星辰精铁')} ${mats.starIron || 0}</strong> · <strong>${this.t('妖丹灵核')} ${mats.spiritCore || 0}</strong></span>
            <label style="font-size:11.5px;display:flex;align-items:center;gap:5px;cursor:pointer">
              <input type="checkbox" id="v7-use-star-iron" ${this.v7UseStarIron ? 'checked' : ''} ${(mats.starIron || 0) < 3 ? 'disabled' : ''} />
              投入3精铁催生仙器胚
            </label>
          </div>
          <div style="display:flex;gap:4px;flex-wrap:wrap;font-size:10.5px">
            <span class="badge-pill badge-red">炸炉 ${Math.round(probs.fail * 100)}%</span>
            <span class="badge-pill tier-common">凡 ${Math.round(probs.common * 100)}%</span>
            <span class="badge-pill tier-good">灵 ${Math.round(probs.spirit * 100)}%</span>
            <span class="badge-pill tier-rare">宝 ${Math.round(probs.treasure * 100)}%</span>
            <span class="badge-pill tier-epic">道 ${Math.round(probs.dao * 100)}%</span>
            <span class="badge-pill tier-legend">绝世 ${Math.round(probs.peerless * 100)}%</span>
            ${probs.immortal > 0 ? `<span class="badge-pill tier-mythic">仙器 ${Math.round(probs.immortal * 100)}%</span>` : ''}
          </div>
        </div>
      `;
      const banner = forgePanel.querySelector('.scene-banner');
      if (banner) banner.insertAdjacentHTML('afterend', probStrip);

      const starChk = document.getElementById('v7-use-star-iron');
      if (starChk) {
        starChk.addEventListener('change', () => {
          this.v7UseStarIron = starChk.checked;
          this.renderEstate();
        });
      }

      // Add Dismantle buttons to unequipped idle artifacts
      forgePanel.querySelectorAll('.trait-box').forEach((box, idx) => {
        const art = r.artifacts[idx];
        if (!art || art.stolenBy || art.equippedBy) return;
        const head = box.querySelector('.trait-box-head');
        if (head) {
          head.insertAdjacentHTML('beforeend', `<button class="btn-ghost-sm" style="padding:1px 6px;font-size:10.5px" data-v7-dismantle="${art.id}">拆解回炉</button>`);
        }
      });
      forgePanel.querySelectorAll('[data-v7-dismantle]').forEach(btn => {
        btn.addEventListener('click', () => this.toast(this.engine.dismantleArtifact(btn.dataset.v7Dismantle).msg));
      });
    }

    // B. Enhance 藏经阁 manual rows with source & contribution exchange threshold
    const cjPanel = panels.find(p => p.textContent.includes('藏经阁 ·'));
    if (cjPanel) {
      const list = DATA.MANUALS.filter(m => (this.manualPathFilter || 'all') === 'all' || m.path === this.manualPathFilter);
      cjPanel.querySelectorAll('.pill-row').forEach((row, i) => {
        const man = list[i];
        if (!man) return;
        const owned = r.manuals.includes(man.id);
        const contrib = (r.manualContribCosts && r.manualContribCosts[man.grade || 2]) || 90;
        const srcTag = (man.grade || 2) >= 3 ? '秘境/奇遇/拍卖/抄家' : ((man.grade || 2) === 2 ? '青州坊市采购' : '开宗抄录');
        const btn = row.querySelector('[data-unlock-manual]');
        if (btn && (man.grade || 2) >= 2 && !owned) {
          btn.outerHTML = `<span class="badge-pill badge-amber">${srcTag}</span>`;
        }
        const sub = row.querySelector('.pill-row-main div:last-child');
        if (sub) {
          sub.insertAdjacentHTML('afterbegin', `<span class="badge-pill badge-subtle" style="margin-right:4px">兑换需${contrib}贡献</span>`);
        }
      });
    }
  };

  // 3. Affairs View: Elder Delegation Card
  proto.renderAffairs = function () {
    origRenderAffairs.call(this);
    const canvas = document.getElementById('affairs-canvas');
    if (!canvas) return;
    const r = this.engine.run;
    const del = r.elderDelegation || {};
    const alchElder = r.disciples.find(d => d.rank === 'elder' && d.elderRole === 'alchemy');
    const preachElder = r.disciples.find(d => d.rank === 'elder' && d.elderRole === 'preach');
    const lawElder = r.disciples.find(d => d.rank === 'elder' && d.elderRole === 'law');

    canvas.insertAdjacentHTML('beforeend', `
      <div class="panel-card">
        <div class="panel-head">
          <div>
            <span class="panel-title">${this.t('长老托管')} · 高层自动化政令</span>
            <div class="panel-sub">甩手掌柜必备！但若长老忠诚 < 55 且无执法监督，可能暗中克扣贪墨灵石！</div>
          </div>
          <span class="badge-pill badge-purple tabular">历代石碑传承 +${Math.round((r.cangjingSteleBonus || 0) * 100)}%</span>
        </div>
        <div class="delegation-grid">
          <div class="pill-row">
            <div>
              <strong>炼丹长老自动补丹</strong>
              <div style="font-size:11px;color:var(--text-muted)">${alchElder ? `${escHtml(alchElder.name)} (忠${alchElder.loyalty})` : '尚未任命炼丹长老'}</div>
            </div>
            <button class="${del.alchemyAuto ? 'btn-primary-xs' : 'btn-ghost-sm'}" data-v7-del="alchemyAuto" ${!alchElder ? 'disabled' : ''}>${del.alchemyAuto ? '托管开启' : '未开启'}</button>
          </div>
          <div class="pill-row">
            <div>
              <strong>传功长老自动授课</strong>
              <div style="font-size:11px;color:var(--text-muted)">${preachElder ? `${escHtml(preachElder.name)} (忠${preachElder.loyalty})` : '尚未任命传功长老'}</div>
            </div>
            <button class="${del.preachAuto ? 'btn-primary-xs' : 'btn-ghost-sm'}" data-v7-del="preachAuto" ${!preachElder ? 'disabled' : ''}>${del.preachAuto ? '授课开启' : '未开启'}</button>
          </div>
          <div class="pill-row">
            <div>
              <strong>执法长老反腐督查</strong>
              <div style="font-size:11px;color:var(--text-muted)">${lawElder ? `${escHtml(lawElder.name)} (忠${lawElder.loyalty})` : '尚未任命执法长老'}</div>
            </div>
            <button class="${del.lawAuto ? 'btn-primary-xs' : 'btn-ghost-sm'}" data-v7-del="lawAuto" ${!lawElder ? 'disabled' : ''}>${del.lawAuto ? '督查开启' : '未开启'}</button>
          </div>
        </div>
      </div>
    `);

    canvas.querySelectorAll('[data-v7-del]').forEach(btn => {
      btn.addEventListener('click', () => this.engine.toggleElderDelegation(btn.dataset.v7Del));
    });
  };

  // 4. Disciple Inspector: Show Contribution & Grant Exempt Manual
  proto.renderDiscipleInspector = function () {
    origRenderInspector.call(this);
    const pane = document.getElementById('disciple-inspector');
    const d = this.engine.run.disciples.find(x => x.id === this.selectedDiscipleId);
    if (!pane || !d) return;

    const r = this.engine.run;
    const ownedSet = new Set(d.ownedManuals || []);
    const unowned = (r.manuals || [])
      .map(id => this.engine.getManual(id))
      .filter(m => m && (m.grade || 2) >= 2 && !ownedSet.has(m.id));

    const equipBar = pane.querySelector('.equip-bar');
    if (equipBar) {
      equipBar.insertAdjacentHTML('afterend', `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin:6px 0 10px;font-size:12px">
          <span>宗门贡献：<strong class="tabular">${d.contribution || 0}</strong>（积攒够自动去藏经阁兑换高阶功法）</span>
          ${unowned.length ? `
            <div style="display:flex;gap:5px;align-items:center">
              <select id="v7-exempt-manual" class="search-input" style="width:140px;height:26px;font-size:11px">
                ${unowned.map(m => `<option value="${m.id}">${escHtml(m.name)}</option>`).join('')}
              </select>
              <button class="btn-amber-sm" style="padding:3px 8px;font-size:11px" id="v7-btn-exempt">掌门特批免贡授法</button>
            </div>
          ` : ''}
        </div>
      `);
      const exBtn = document.getElementById('v7-btn-exempt');
      if (exBtn) {
        exBtn.addEventListener('click', () => {
          const mid = document.getElementById('v7-exempt-manual').value;
          this.toast(this.engine.grantManualExemptToDisciple(d.id, mid).msg);
        });
      }
    }
  };

  // 5. Rankings: Exclusive Legend Quests & Guest Ally
  proto.renderRankings = function () {
    origRenderRankings.call(this);
    const canvas = document.getElementById('rankings-canvas');
    if (!canvas) return;
    const tbody = canvas.querySelector('table.rank-table tbody');
    if (!tbody) return;

    tbody.querySelectorAll('tr').forEach(tr => {
      const duelBtn = tr.querySelector('[data-npc-duel]');
      if (!duelBtn) return;
      const npcId = duelBtn.dataset.npcDuel;
      const npc = this.engine.run.worldNpcs.find(x => x.id === npcId);
      if (!npc) return;
      const wrap = duelBtn.parentNode;
      const cfg = DATA.LEGEND_CONFIG[npcId];
      if (cfg && cfg.quest && !npc.questDone) {
        wrap.insertAdjacentHTML('beforeend', `<button class="btn-amber-sm" style="padding:3px 8px;font-size:11.5px" data-v7-quest="${npc.id}" title="${escHtml(cfg.quest.desc)}">专属机缘</button>`);
      }
      if ((npc.relation || 0) >= 45 && !npc.guestAlly) {
        wrap.insertAdjacentHTML('beforeend', `<button class="btn-ghost-sm" style="padding:3px 8px;font-size:11.5px" data-v7-ally="${npc.id}">邀为客卿(-120)</button>`);
      }
    });

    tbody.querySelectorAll('[data-v7-quest]').forEach(btn => {
      btn.addEventListener('click', () => this.toast(this.engine.doLegendQuest(btn.dataset.v7Quest).msg));
    });
    tbody.querySelectorAll('[data-v7-ally]').forEach(btn => {
      btn.addEventListener('click', () => this.toast(this.engine.inviteGuestAlly(btn.dataset.v7Ally).msg));
    });
  };

  // 6. Modals: Tribulation Tier Pill (+30%), Tiered Promotion Tournament & Triennial Auction
  proto.renderModals = function () {
    const r = this.engine.run;
    const backdrop = document.getElementById('modal-backdrop');
    const card = document.getElementById('modal-card');

    if (!r.ended && r.activeAuction) {
      this.customModalOpen = false;
      const auc = r.activeAuction;
      backdrop.classList.remove('hidden');
      card.innerHTML = `
        <div class="modal-head">
          <span class="modal-title">第 ${auc.year} 年 · ${this.t('青州万宝拍卖会')}</span>
          <span class="badge-pill badge-amber tabular">宗门灵石 ${r.stones}</span>
        </div>
        <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:12px">
          ${auc.lots.map((lot, idx) => `
            <div class="auction-lot-card">
              <div>
                <strong>${escHtml(lot.name)}</strong>
                <div style="font-size:11.5px;color:var(--text-muted)">当前最高出价：${escHtml(lot.highBidder)} · <strong class="tabular">${lot.price} 灵石</strong></div>
              </div>
              <div style="display:flex;gap:6px">
                ${lot.closed
                  ? `<span class="badge-pill ${lot.isMine ? 'badge-green' : 'badge-gray'}">${lot.isMine ? '已拍得' : '已成交'}</span>`
                  : `<button class="btn-primary-xs" data-v7-bid="${idx}">加价竞拍 (${lot.isMine ? lot.price : lot.price + lot.step})</button>
                     <button class="btn-ghost-sm" data-v7-pass="${idx}">放弃</button>`
                }
              </div>
            </div>
          `).join('')}
        </div>
        <div class="battle-log-box" style="max-height:110px">
          ${auc.logs.slice(-6).map(l => `<div>${escHtml(this.t(l))}</div>`).join('')}
        </div>
        <div style="display:flex;justify-content:flex-end">
          <button class="btn-primary-sm" id="v7-btn-close-auc">结束离场</button>
        </div>
      `;
      card.querySelectorAll('[data-v7-bid]').forEach(btn => {
        btn.addEventListener('click', () => {
          const res = this.engine.auctionBid(parseInt(btn.dataset.v7Bid, 10));
          if (res && !res.ok) this.toast(res.msg);
        });
      });
      card.querySelectorAll('[data-v7-pass]').forEach(btn => {
        btn.addEventListener('click', () => this.engine.auctionPass(parseInt(btn.dataset.v7Pass, 10)));
      });
      document.getElementById('v7-btn-close-auc').addEventListener('click', () => this.engine.closeAuction());
      return;
    }

    origRenderModals.call(this);

    // Enhance Tribulation Modal with specific Tier Breakthrough Pill (+30%) button
    if (!r.ended && r.activeTribulation && !r.activeTribulation.finished) {
      const tb = r.activeTribulation;
      if (tb.tierPillId) {
        const pill = DATA.PILLS.find(p => p.id === tb.tierPillId);
        const owned = r.pills[tb.tierPillId] || 0;
        const endureBtn = document.getElementById('btn-trib-endure');
        if (pill && endureBtn && !document.getElementById('v7-btn-trib-tierpill')) {
          endureBtn.insertAdjacentHTML('beforebegin', `
            <button class="btn-amber-sm" id="v7-btn-trib-tierpill" ${tb.usedTierPill || owned <= 0 ? 'disabled' : ''}>
              ${tb.usedTierPill ? `已用${pill.name}(+30%)` : `服${pill.name} (+30% · 剩${owned})`}
            </button>
          `);
          document.getElementById('v7-btn-trib-tierpill').addEventListener('click', () => this.engine.tribulationAction('tier_pill'));
        }
      }
    }

    // Enhance Tiered Tournament Modal via renderTournamentModalContent (survives reveal interval!)
  };

  proto.renderTournamentModalContent = function () {
    origRenderTourneyContent.call(this);
    const t = this.engine.run.activeTournament;
    const card = document.getElementById('modal-card');
    if (!t || !t.isTieredV7 || !card) return;
    const bList = card.querySelector('.bracket-list');
    if (bList && t.brackets && !card.querySelector('.bracket-grid')) {
      bList.insertAdjacentHTML('beforebegin', `
        <div class="bracket-grid">
          ${t.brackets.map(br => `
            <div class="bracket-card">
              <div style="font-size:12px;font-weight:700;margin-bottom:5px;color:var(--accent)">${escHtml(br.label)}</div>
              <div style="display:flex;flex-direction:column;gap:4px">
                ${br.ranked.slice(0, 4).map((c, idx) => {
                  const prom = br.promotedIds.includes(c.id);
                  const destRank = br.promoteTo && DATA.RANKS[br.promoteTo] ? DATA.RANKS[br.promoteTo].name : '';
                  return `
                    <div style="display:flex;justify-content:space-between;align-items:center;font-size:11.5px">
                      <span>#${idx + 1} ${escHtml(c.name)}</span>
                      ${prom && destRank ? `<span class="badge-pill badge-green" style="font-size:10px">晋升→${destRank}</span>` : `<span class="tabular" style="color:var(--text-muted)">战${c.basePower}</span>`}
                    </div>
                  `;
                }).join('')}
              </div>
            </div>
          `).join('')}
        </div>
      `);
    }
    const fairBtn = document.getElementById('btn-t-fair');
    if (fairBtn) fairBtn.textContent = '按各组战绩公正晋升封赏';
  };
})(typeof window !== 'undefined' ? window : globalThis);
