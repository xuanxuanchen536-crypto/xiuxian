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

  const origLoadPrefs = proto.loadPrefs;
  const origApplyPrefs = proto.applyPrefs;
  const origApplyHash = proto.applyHashHooks;
  const origBindStatic = proto.bindStaticEvents;
  const origRenderTopbar = proto.renderTopbar;
  const origRenderMaster = proto.renderMaster;
  const origRenderWorld = proto.renderWorld;
  const origRenderReinc = proto.renderReincarnation;

  // 1. Force real game visuals (disable OA disguise/no-art); keep dual theme switch
  proto.loadPrefs = function () {
    origLoadPrefs.call(this);
    this.workJargon = false;
    this.artEnabled = true;
    this.bossMode = false;
    this.v9HeirloomSlot = this.v9HeirloomSlot || 1;
  };

  proto.applyPrefs = function () {
    this.workJargon = false;
    this.artEnabled = true;
    origApplyPrefs.call(this);
    document.body.classList.remove('no-art');
    const lbl = document.getElementById('v9-theme-label');
    if (lbl) lbl.textContent = this.darkMode ? '玄墨流金' : '青绿宣纸';
  };

  proto.applyHashHooks = function () {
    const hash = (global.location && global.location.hash) || '';
    if (hash.includes('theme=dark')) {
      this.darkMode = true;
      this.applyPrefs();
    } else if (hash.includes('theme=light')) {
      this.darkMode = false;
      this.applyPrefs();
    }
    origApplyHash.call(this);
  };

  proto.bindStaticEvents = function () {
    origBindStatic.call(this);
    // Sync theme label whenever toggle-theme is clicked
    const tb = document.getElementById('btn-toggle-theme');
    if (tb) {
      tb.addEventListener('click', () => {
        const lbl = document.getElementById('v9-theme-label');
        if (lbl) lbl.textContent = this.darkMode ? '玄墨流金' : '青绿宣纸';
      });
    }
  };

  proto.renderTopbar = function () {
    origRenderTopbar.call(this);
    const lbl = document.getElementById('v9-theme-label');
    if (lbl) lbl.textContent = this.darkMode ? '玄墨流金' : '青绿宣纸';
  };

  // 2. Master Palace: Auto-Breakthrough & Auto-Optimal Equip Hub
  proto.renderMaster = function () {
    origRenderMaster.call(this);
    const canvas = document.getElementById('master-canvas');
    if (!canvas) return;
    const ma = this.engine.run.masterAuto || {};
    const anchor = canvas.querySelector('.master-terr-banner') || canvas.querySelector('.master-hero');
    if (!anchor) return;

    const autoHtml = `
      <div class="panel-card" id="v9-auto-panel">
        <div class="panel-head">
          <div>
            <span class="panel-title">宗主全自动护道托管</span>
            <div class="panel-sub">开启后自动突破小境、智能服破境丹渡大劫、自动穿戴最强最契合功法与法宝</div>
          </div>
          <button class="btn-primary-xs" id="v9-btn-equip-now">立即最优配装</button>
        </div>
        <div class="v9-auto-grid">
          <div class="v9-auto-chip">
            <span>自动突破小境</span>
            <button class="${ma.autoBreak ? 'btn-primary-xs' : 'btn-ghost-sm'}" data-v9-auto="autoBreak">${ma.autoBreak ? '已开启' : '手动'}</button>
          </div>
          <div class="v9-auto-chip">
            <span>自动吃丹渡大劫 (≥70%)</span>
            <button class="${ma.autoTrib ? 'btn-primary-xs' : 'btn-ghost-sm'}" data-v9-auto="autoTrib">${ma.autoTrib ? '已开启' : '手动'}</button>
          </div>
          <div class="v9-auto-chip">
            <span>宗主自动最强功法/法宝</span>
            <button class="${ma.autoEquipMaster ? 'btn-primary-xs' : 'btn-ghost-sm'}" data-v9-auto="autoEquipMaster">${ma.autoEquipMaster ? '已开启' : '手动'}</button>
          </div>
          <div class="v9-auto-chip">
            <span>全宗法宝智能顺位分发</span>
            <button class="${ma.autoEquipAll ? 'btn-primary-xs' : 'btn-ghost-sm'}" data-v9-auto="autoEquipAll">${ma.autoEquipAll ? '已开启' : '手动'}</button>
          </div>
          <div class="v9-auto-chip">
            <span>自动服用库藏修为丹</span>
            <button class="${ma.autoExpPill ? 'btn-primary-xs' : 'btn-ghost-sm'}" data-v9-auto="autoExpPill">${ma.autoExpPill ? '已开启' : '手动'}</button>
          </div>
          <div class="v9-auto-chip">
            <span style="color:var(--text-muted)">快捷闭关破境</span>
            <button class="btn-amber-sm" style="padding:2px 8px;font-size:11px" id="v9-btn-auto-break-now">立即检查突破</button>
          </div>
        </div>
      </div>
    `;
    anchor.insertAdjacentHTML('afterend', autoHtml);

    canvas.querySelectorAll('[data-v9-auto]').forEach(btn => {
      btn.addEventListener('click', () => this.engine.toggleMasterAuto(btn.dataset.v9Auto));
    });
    const eqBtn = document.getElementById('v9-btn-equip-now');
    if (eqBtn) {
      eqBtn.addEventListener('click', () => {
        const changed = this.engine.runAutoEquipAll(false);
        this.engine.save();
        this.engine.emit();
        this.toast(changed > 0 ? `已自动刷新并优化 ${changed} 项功法/法宝装配！` : '当前已是最优最强装配！');
      });
    }
    const brBtn = document.getElementById('v9-btn-auto-break-now');
    if (brBtn) {
      brBtn.addEventListener('click', () => {
        const cnt = this.engine.tryAutoMasterBreakthrough();
        this.toast(cnt > 0 ? `成功自动突破 ${cnt} 个境界！` : '当前修为、灵石或安全渡劫丹药尚未达标');
      });
    }
  };

  // 3. World Map: Layered Song-Dynasty Blue-Green Shanshui Terrain Backdrop inside SVG
  proto.renderWorld = function () {
    origRenderWorld.call(this);
    const svg = document.querySelector('#world-canvas .qingzhou-map-svg');
    if (!svg || svg.querySelector('.v9-map-terrain')) return;

    const customMap = DATA.ASSETS.maps && DATA.ASSETS.maps.qingzhou;
    const isDark = document.body.classList.contains('theme-dark');
    const terrainSvg = customMap
      ? `<g class="v9-map-terrain"><image href="${escHtml(customMap)}" x="0" y="0" width="1000" height="540" preserveAspectRatio="xMidYMid slice" opacity="${isDark ? '0.68' : '0.88'}" /></g>`
      : `
        <g class="v9-map-terrain" opacity="${isDark ? '0.55' : '0.85'}">
          <defs>
            <linearGradient id="v9River" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="${isDark ? '#1e4e5f' : '#7fb5ad'}" stop-opacity="0.65"/>
              <stop offset="100%" stop-color="${isDark ? '#153b4a' : '#a7d2cb'}" stop-opacity="0.45"/>
            </linearGradient>
          </defs>
          <!-- Northern snowy peaks (玄冰/坠星) -->
          <path d="M180,95 L280,25 L380,82 L490,18 L610,75 L730,28 L840,95 L840,145 L180,145 Z" fill="${isDark ? '#1f2b38' : '#b7c7c2'}" />
          <!-- Western volcanic & shadow ridge (血煞/九幽) -->
          <path d="M0,70 L170,55 L240,195 L155,345 L185,465 L0,490 Z" fill="${isDark ? '#2a1820' : '#d8c2b8'}" opacity="0.65" />
          <!-- Central emerald spiritual ranges -->
          <path d="M295,210 Q420,165 555,215 T830,195 L870,380 Q610,435 320,395 Z" fill="${isDark ? '#132724' : '#cde0d4'}" opacity="0.6" />
          <!-- Winding Qingzhou Jade River -->
          <path d="M25,130 C210,190 360,120 495,255 C610,365 770,315 980,445" fill="none" stroke="url(#v9River)" stroke-width="18" stroke-linecap="round" />
          <path d="M460,540 C480,415 530,360 585,295" fill="none" stroke="url(#v9River)" stroke-width="10" stroke-linecap="round" />
          <!-- Decorative Song Mountain Silhouettes -->
          <polygon points="445,235 495,180 545,235" fill="${isDark ? '#1c3b35' : '#8cb3a0'}" opacity="0.55" />
          <polygon points="615,155 660,108 705,155" fill="${isDark ? '#1c3b35' : '#8cb3a0'}" opacity="0.5" />
          <polygon points="315,350 355,295 395,350" fill="${isDark ? '#1c3b35' : '#96bca8'}" opacity="0.55" />
          <!-- Map Seal Stamp -->
          <rect x="24" y="22" width="112" height="28" rx="4" fill="${isDark ? 'rgba(19,27,36,0.85)' : 'rgba(251,247,238,0.88)'}" stroke="#c4963f" stroke-width="1.2"/>
          <text x="80" y="40" text-anchor="middle" font-size="13" font-weight="700" fill="${isDark ? '#ecc066' : '#8a5d14'}">青州山河全图</text>
        </g>
      `;
    svg.insertAdjacentHTML('afterbegin', terrainSvg);
  };

  // 4. Expanded 6-Section Reincarnation Hall (轮回仙境 · 道果商城)
  proto.renderReincarnation = function () {
    const meta = this.engine.meta;
    const r = this.engine.run;
    const settlement = this.engine.getReincarnationSettlement('voluntary');
    const preview = settlement.points;
    const canReincarnate = r.ended || settlement.canVoluntary;
    const settlementHint = r.ended
      ? '此世已经结算，可开启下一世'
      : settlement.canVoluntary
        ? `预计现在兵解可结算 <strong>+${preview} 轮回点</strong>`
        : `${escHtml(settlement.reason)}；当前可结算 <strong>+${preview} 轮回点</strong>`;
    const curSlot = this.v9HeirloomSlot || 1;
    const h1 = (meta.selectedSetup && meta.selectedSetup.heirloom) || 'none';
    const h2 = (meta.selectedSetup && meta.selectedSetup.heirloom2) || 'none';

    const renderCat = (title, sub, catKey, list, selectedId) => `
      <div class="panel-card">
        <div class="panel-head">
          <div>
            <span class="panel-title">${title}</span>
            <div class="panel-sub">${sub}</div>
          </div>
        </div>
        <div class="shop-grid">
          ${list.map(item => {
            const unlocked = meta.unlockedPerks[catKey].includes(item.id);
            const selected = selectedId === item.id;
            return `
              <div class="shop-item ${selected ? 'selected' : ''}">
                <div>
                  <div class="shop-item-top">
                    <span class="shop-item-name">${escHtml(item.name)}</span>
                    <span class="badge-pill ${selected ? 'badge-green' : (unlocked ? 'badge-blue' : 'badge-amber')}">${selected ? '已装配' : (unlocked ? '已解锁' : `${item.cost} 轮回点`)}</span>
                  </div>
                  <div class="shop-item-desc" style="margin-top:5px">${escHtml(item.desc)}</div>
                </div>
                <button class="${selected ? 'btn-primary-sm' : 'btn-ghost-sm'}" data-v9-perk="${catKey}:${item.id}" ${selected ? 'disabled' : ''}>
                  ${selected ? '已生效' : (unlocked ? '免费切换' : `解锁 (${item.cost})`)}
                </button>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;

    const canvas = document.getElementById('reincarnation-canvas');
    canvas.innerHTML = `
      <div class="panel-card" style="display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap">
        <div>
          <div style="font-size:13px;color:var(--text-muted)">道果余额（永久跨世继承）</div>
          <div style="font-size:28px;font-weight:700;color:var(--accent)" class="tabular">${meta.daoPoints} <span style="font-size:14px;font-weight:500">轮回点</span></div>
          <div style="font-size:12px;color:var(--text-secondary)">当前第 ${r.lifeNumber || meta.lifeCount} 世 · ${settlementHint}</div>
          <div style="font-size:11px;color:var(--text-muted);margin-top:3px">只结算超过本世开局与历史最高纪录的新境界、战力、年数、附属和历劫成就</div>
        </div>
        <div style="display:flex;gap:8px;align-items:center">
          <button class="btn-danger-sm" id="btn-voluntary-reincarnate" ${canReincarnate ? '' : 'disabled'}>${r.ended ? '开启下一世轮回 →' : (settlement.canVoluntary ? '主动兵解重修' : '尚未满足兵解条件')}</button>
        </div>
      </div>

      <div class="scene-banner">${this.artImg(DATA.ASSETS.scenes.reincarnation, '', '轮')}</div>

      <div class="panel-card">
        <div class="panel-head">
          <div>
            <span class="panel-title">一、本世即时赐福（当世立竿见影 · 每世限兑 1 次）</span>
            <div class="panel-sub">无需重开下一世，直接在本世危急关头换取天材地宝或广发聚贤帖特招天骄</div>
          </div>
        </div>
        <div class="v9-blessing-grid">
          ${(DATA.SHOP_INSTANT_BLESSINGS || []).map(bl => {
            const used = (r.usedBlessings || []).includes(bl.id);
            return `
              <div class="v9-dao-card ${used ? 'maxed' : ''}">
                <div>
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
                    <strong style="font-size:13px">${escHtml(bl.name)}</strong>
                    <span class="badge-pill ${used ? 'badge-gray' : 'badge-amber'}">${used ? '已兑换' : `${bl.cost}点`}</span>
                  </div>
                  <div style="font-size:11.5px;color:var(--text-secondary);margin-top:4px">${escHtml(bl.desc)}</div>
                </div>
                <button class="btn-primary-sm" data-v9-bless="${bl.id}" ${used || r.ended ? 'disabled' : ''}>${used ? '当世已兑' : `立即赐福 (-${bl.cost})`}</button>
              </div>
            `;
          }).join('')}
        </div>
      </div>

      <div class="panel-card">
        <div class="panel-head">
          <div>
            <span class="panel-title">二、永久轮回道果树（多级叠加 · 万世永存）</span>
            <div class="panel-sub">所有道果升级永久生效，让每一世起点越来越高、修行炼器愈发顺畅</div>
          </div>
        </div>
        <div class="v9-dao-grid">
          ${(DATA.SHOP_DAO_TREE || []).map(node => {
            const lvl = this.engine.getDaoTreeLevel(node.id);
            const nextCost = this.engine.getDaoTreeCost(node.id);
            const maxed = lvl >= node.maxLvl;
            const pips = Array.from({ length: node.maxLvl }, (_, i) => `<span class="v9-pip ${i < lvl ? 'on' : ''}"></span>`).join('');
            return `
              <div class="v9-dao-card ${maxed ? 'maxed' : ''}">
                <div>
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:4px">
                    <strong style="font-size:13px">${escHtml(node.name)}</strong>
                    <span class="badge-pill ${maxed ? 'badge-amber' : 'badge-blue'}">Lv.${lvl}/${node.maxLvl}</span>
                  </div>
                  <div class="v9-pips" style="margin-bottom:5px">${pips}</div>
                  <div style="font-size:11.5px;color:var(--text-secondary)">${escHtml(node.desc)}</div>
                </div>
                <button class="${maxed ? 'btn-ghost-sm' : 'btn-primary-xs'}" data-v9-dao="${node.id}" ${maxed ? 'disabled' : ''}>
                  ${maxed ? '道果圆满' : `参悟升级 (-${nextCost}点)`}
                </button>
              </div>
            `;
          }).join('')}
        </div>
      </div>

      ${renderCat(`三、掌门先天灵根（${DATA.SHOP_ROOTS.length}项）`, '决定修炼基准流速与渡劫底蕴，下一世开局生效', 'roots', DATA.SHOP_ROOTS, meta.selectedSetup.root)}
      ${renderCat(`四、掌门逆天体质（${DATA.SHOP_CONSTITUTIONS.length}项）`, '赋予御下威压、防刺杀、丹器圣手或无上气运', 'constitutions', DATA.SHOP_CONSTITUTIONS, meta.selectedSetup.constitution)}
      ${renderCat(`五、开局宗门福地（${DATA.SHOP_TERRITORIES.length}项）`, '决定初始灵脉产量、宗门防御与起步基建', 'territories', DATA.SHOP_TERRITORIES, meta.selectedSetup.territory)}

      <div class="panel-card">
        <div class="panel-head">
          <div>
            <span class="panel-title">六、前世秘宝与传承（双槽位 · ${DATA.SHOP_HEIRLOOMS.length}项同时带 2 件）</span>
            <div class="panel-sub">槽位一：<strong>${escHtml((DATA.SHOP_HEIRLOOMS.find(x => x.id === h1) || {}).name || '无')}</strong> · 槽位二：<strong>${escHtml((DATA.SHOP_HEIRLOOMS.find(x => x.id === h2) || {}).name || '无')}</strong></div>
          </div>
          <div class="segmented-tabs">
            <button class="seg-tab ${curSlot === 1 ? 'active' : ''}" id="v9-slot-1">配置槽位一</button>
            <button class="seg-tab ${curSlot === 2 ? 'active' : ''}" id="v9-slot-2">配置槽位二</button>
          </div>
        </div>
        <div class="shop-grid">
          ${DATA.SHOP_HEIRLOOMS.map(item => {
            const unlocked = meta.unlockedPerks.heirlooms.includes(item.id);
            const activeSlot = (curSlot === 1 ? h1 : h2) === item.id;
            const otherSlot = (curSlot === 1 ? h2 : h1) === item.id && item.id !== 'none';
            return `
              <div class="shop-item ${activeSlot ? 'selected' : ''}">
                <div>
                  <div class="shop-item-top">
                    <span class="shop-item-name">${escHtml(item.name)}</span>
                    <span class="badge-pill ${activeSlot ? 'badge-green' : (otherSlot ? 'badge-purple' : (unlocked ? 'badge-blue' : 'badge-amber'))}">
                      ${activeSlot ? `槽${curSlot}已装` : (otherSlot ? '另一槽位中' : (unlocked ? '已解锁' : `${item.cost} 轮回点`))}
                    </span>
                  </div>
                  <div class="shop-item-desc" style="margin-top:5px">${escHtml(item.desc)}</div>
                </div>
                <button class="${activeSlot ? 'btn-primary-sm' : 'btn-ghost-sm'}" data-v9-heir="${item.id}" ${activeSlot ? 'disabled' : ''}>
                  ${activeSlot ? '当前已装配' : (unlocked ? `装入槽位${curSlot}` : `解锁并装入 (${item.cost})`)}
                </button>
              </div>
            `;
          }).join('')}
        </div>
      </div>

      <div class="panel-card">
        <div class="panel-head">
          <span class="panel-title">历世掌门轮回编年史</span>
          <span class="panel-sub">共 ${meta.history.length} 世归档</span>
        </div>
        ${meta.history.length === 0
          ? `<div style="font-size:12.5px;color:var(--text-muted)">尚无前世归档记录，待本世终结或飞升后写入史册。</div>`
          : `<table class="oa-table"><thead><tr><th>世次</th><th>宗门</th><th>经历</th><th>巅峰境界</th><th>峰值战力</th><th>获得轮回点</th><th>结局</th></tr></thead><tbody>
              ${meta.history.map(h => `
                <tr><td>第${h.lifeNumber}世</td><td>${escHtml(h.sectName)}</td><td>${h.years}年</td><td>${escHtml(h.peakRealm)}</td><td class="tabular">${h.peakPower}</td><td class="tabular" style="color:var(--green)">+${h.earnedPoints}</td><td style="font-size:11.5px;color:var(--text-secondary)">${escHtml(h.reason)}</td></tr>
              `).join('')}
            </tbody></table>`
        }
      </div>
    `;

    document.getElementById('btn-voluntary-reincarnate').addEventListener('click', () => {
      const res = this.engine.reincarnateNow();
      if (res && res.msg) this.toast(res.msg);
    });
    document.getElementById('v9-slot-1').addEventListener('click', () => { this.v9HeirloomSlot = 1; this.renderReincarnation(); });
    document.getElementById('v9-slot-2').addEventListener('click', () => { this.v9HeirloomSlot = 2; this.renderReincarnation(); });
    canvas.querySelectorAll('[data-v9-bless]').forEach(btn => {
      btn.addEventListener('click', () => this.toast(this.engine.redeemInstantBlessing(btn.dataset.v9Bless).msg));
    });
    canvas.querySelectorAll('[data-v9-dao]').forEach(btn => {
      btn.addEventListener('click', () => this.toast(this.engine.upgradeDaoTree(btn.dataset.v9Dao).msg));
    });
    canvas.querySelectorAll('[data-v9-perk]').forEach(btn => {
      btn.addEventListener('click', () => {
        const [cat, id] = btn.dataset.v9Perk.split(':');
        this.toast(this.engine.buyOrSelectPerk(cat, id).msg);
      });
    });
    canvas.querySelectorAll('[data-v9-heir]').forEach(btn => {
      btn.addEventListener('click', () => this.toast(this.engine.buyOrSelectHeirloomSlot(curSlot, btn.dataset.v9Heir).msg));
    });
  };
})(typeof window !== 'undefined' ? window : globalThis);
