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
  const origRenderDir = proto.renderDirectory;
  const origRenderEstate = proto.renderEstate;
  const origRenderMaster = proto.renderMaster;
  const origRenderModals = proto.renderModals;

  proto.openArtLightbox = function (src, label) {
    let box = document.getElementById('art-lightbox');
    if (box) box.remove();
    box = document.createElement('div');
    box.id = 'art-lightbox';
    box.className = 'art-lightbox';
    box.innerHTML = `
      <div class="art-lightbox-card">
        <img src="${escHtml(src)}" alt="${escHtml(label || '立绘')}" />
        <div class="art-lightbox-foot">
          <span>${escHtml(this.t(label || '立绘鉴赏'))}</span>
          <button class="btn-ghost-sm" id="v6-lightbox-close">关闭预览</button>
        </div>
      </div>
    `;
    box.addEventListener('click', e => {
      if (e.target === box || e.target.id === 'v6-lightbox-close') {
        box.remove();
      }
    });
    document.body.appendChild(box);
  };

  proto.bindStaticEvents = function () {
    origBindStatic.call(this);
    document.addEventListener('click', e => {
      if (this.bossMode || document.body.classList.contains('no-art')) return;
      const targetImg = e.target.closest('.profile-hero .art-frame img, .master-hero .art-frame img, .scene-banner img, .master-terr-banner img');
      if (!targetImg || e.target.closest('#art-lightbox') || e.target.closest('#boss-overlay')) return;
      if (!targetImg.getAttribute('src')) return;
      this.openArtLightbox(targetImg.getAttribute('src'), targetImg.getAttribute('alt') || '原图鉴赏');
    });
  };

  // 1. Directory Smart Toolbar: Path Filters + Sort + 1-Click QoL Actions
  proto.renderDirectory = function () {
    origRenderDir.call(this);
    this.v6PathFilter = this.v6PathFilter || 'all';
    this.v6SortBy = this.v6SortBy || 'power';

    const listPane = document.querySelector('.directory-list-pane');
    const listEl = document.getElementById('disciple-list');
    if (!listPane || !listEl) return;

    let toolbar = listPane.querySelector('.v6-dir-toolbar');
    if (!toolbar) {
      toolbar = document.createElement('div');
      toolbar.className = 'v6-dir-toolbar';
      listPane.insertBefore(toolbar, listEl);
    }

    const pathPills = [
      { id: 'all', name: '全流派' },
      ...DATA.CULTIVATION_PATHS.map(p => ({ id: p.id, name: this.t(p.name) })),
      { id: 'special', name: `★天骄${this.t('麒麟子')}` }
    ];

    toolbar.innerHTML = `
      <div class="filter-pills" id="v6-path-filters">
        ${pathPills.map(fp => `
          <button class="filter-pill ${this.v6PathFilter === fp.id ? 'active' : ''}" data-v6path="${fp.id}">${escHtml(fp.name)}</button>
        `).join('')}
      </div>
      <div class="v6-qol-row">
        <select id="v6-dir-sort" class="search-input" aria-label="排序方式">
          <option value="power" ${this.v6SortBy === 'power' ? 'selected' : ''}>战力从高到低</option>
          <option value="realm" ${this.v6SortBy === 'realm' ? 'selected' : ''}>境界从高到低</option>
          <option value="loyalty" ${this.v6SortBy === 'loyalty' ? 'selected' : ''}>忠诚从低到高</option>
          <option value="age" ${this.v6SortBy === 'age' ? 'selected' : ''}>骨龄从小到大</option>
        </select>
        <button class="btn-primary-xs" id="v6-btn-auto-equip" title="按流派契合度为全宗自动换装最优功法">${this.t('一键智能配装')}</button>
        <button class="btn-amber-sm" style="padding:3px 8px;font-size:11px" id="v6-btn-reward-low" title="赏赐忠诚<65的弟子各20灵石(+12忠)">${this.t('一键赏赐稳心')}</button>
      </div>
    `;

    toolbar.querySelectorAll('[data-v6path]').forEach(btn => {
      btn.addEventListener('click', () => {
        this.v6PathFilter = btn.dataset.v6path;
        this.renderDirectory();
      });
    });
    const sortSel = document.getElementById('v6-dir-sort');
    if (sortSel) {
      sortSel.addEventListener('change', () => {
        this.v6SortBy = sortSel.value;
        this.renderDirectory();
      });
    }
    const autoBtn = document.getElementById('v6-btn-auto-equip');
    if (autoBtn) {
      autoBtn.addEventListener('click', () => {
        this.playClick(600);
        this.toast(this.engine.autoEquipOptimalManuals().msg);
      });
    }
    const rewBtn = document.getElementById('v6-btn-reward-low');
    if (rewBtn) {
      rewBtn.addEventListener('click', () => {
        this.playClick(560);
        this.toast(this.engine.rewardLowLoyaltyDisciples().msg);
      });
    }

    // Apply live path filtering + sorting on rendered cards
    const cards = [...listEl.querySelectorAll('.disciple-row-card')];
    if (cards.length > 0) {
      const discMap = new Map(this.engine.run.disciples.map(d => [d.id, d]));
      const visible = [];
      for (const card of cards) {
        const d = discMap.get(card.dataset.did);
        if (!d) continue;
        let show = true;
        if (this.v6PathFilter === 'special') {
          show = !!(d.isQilin || d.isLegend);
        } else if (this.v6PathFilter !== 'all') {
          show = (d.cultPath || 'spell') === this.v6PathFilter;
        }
        card.classList.toggle('hidden', !show);
        if (show) visible.push({ card, d });
      }

      visible.sort((a, b) => {
        if (this.v6SortBy === 'realm') {
          return (b.d.realmIdx - a.d.realmIdx) || (this.engine.getDisciplePower(b.d) - this.engine.getDisciplePower(a.d));
        }
        if (this.v6SortBy === 'loyalty') {
          return (a.d.loyalty - b.d.loyalty) || (this.engine.getDisciplePower(b.d) - this.engine.getDisciplePower(a.d));
        }
        if (this.v6SortBy === 'age') {
          return (a.d.age - b.d.age) || (this.engine.getDisciplePower(b.d) - this.engine.getDisciplePower(a.d));
        }
        return this.engine.getDisciplePower(b.d) - this.engine.getDisciplePower(a.d);
      });

      for (const item of visible) {
        listEl.appendChild(item.card);
      }

      const oldEmpty = listEl.querySelector('.v6-empty-hint');
      if (oldEmpty) oldEmpty.remove();
      if (visible.length === 0) {
        listEl.insertAdjacentHTML('beforeend', `<div class="v6-empty-hint">该修炼方向暂无符合条件的弟子</div>`);
      }
    }
  };

  // 2. Estate 藏经阁: Add 1-Click Auto-Equip Button
  proto.renderEstate = function () {
    origRenderEstate.call(this);
    const canvas = document.getElementById('estate-canvas');
    if (!canvas) return;
    const panels = [...canvas.querySelectorAll('.panel-card')];
    const cjPanel = panels.find(p => p.textContent.includes('藏经阁 ·'));
    if (!cjPanel) return;
    const head = cjPanel.querySelector('.panel-head');
    if (head && !head.querySelector('#v6-estate-auto-equip')) {
      head.insertAdjacentHTML('beforeend', `<button class="btn-primary-xs" id="v6-estate-auto-equip">${this.t('一键全宗配装')}</button>`);
      document.getElementById('v6-estate-auto-equip').addEventListener('click', () => {
        this.playClick(600);
        this.toast(this.engine.autoEquipOptimalManuals().msg);
      });
    }
  };

  // 3. Master Palace: Scenic Territory Banner below Master Hero
  proto.renderMaster = function () {
    origRenderMaster.call(this);
    const canvas = document.getElementById('master-canvas');
    if (!canvas) return;
    const hero = canvas.querySelector('.master-hero');
    const territory = this.engine.getShopTerritory();
    const terrImg = DATA.ASSETS.territories[this.engine.run.territoryId] || DATA.ASSETS.territories.broken_temple;
    if (hero && territory && terrImg) {
      hero.insertAdjacentHTML('afterend', `
        <div class="master-terr-banner">
          ${this.artImg(terrImg, '', territory.name)}
          <div class="master-terr-overlay">
            <div class="master-terr-title">${escHtml(this.t(this.engine.run.sectName))} · ${escHtml(this.t(territory.name))}</div>
            <div class="master-terr-sub">灵脉日产 ${territory.mineYield} 灵石 · 修炼速度 +${Math.round(territory.cultBonus * 100)}% · 护阵增幅 +${Math.round(territory.defenseBonus * 100)}%（点击任意立绘/山景可放大鉴赏）</div>
          </div>
        </div>
      `);
    }
  };

  // 4. Duel Arena: Cultivation Path Badges + Atmospheric Backdrop
  proto.renderModals = function () {
    origRenderModals.call(this);
    const r = this.engine.run;
    if (!r.ended && !r.activeTribulation && r.activeDuel) {
      const card = document.getElementById('modal-card');
      const arena = card && card.querySelector('.duel-arena');
      if (!arena) return;
      arena.classList.add('v6-duel-atmo');
      const fighters = arena.querySelectorAll('.duel-fighters > div');
      if (fighters.length >= 3) {
        const leftName = fighters[0].querySelector('strong');
        if (leftName && !leftName.parentNode.querySelector('.path-sword,.path-body,.path-demon,.path-spell,.path-alchemy,.path-array')) {
          leftName.insertAdjacentHTML('afterend', ' ' + this.pathBadge(r.master.cultPath || 'sword'));
        }
        const rightName = fighters[2].querySelector('strong');
        const enemyPath = r.activeDuel.enemyPath;
        if (rightName && enemyPath && !rightName.parentNode.querySelector('.path-sword,.path-body,.path-demon,.path-spell,.path-alchemy,.path-array')) {
          rightName.insertAdjacentHTML('afterend', ' ' + this.pathBadge(enemyPath));
        }
      }
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
