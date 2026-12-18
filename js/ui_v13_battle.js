(function (global) {
  'use strict';

  const SectOA = global.SectOA = global.SectOA || {};
  const DATA = SectOA.DATA;
  const UI = SectOA.UI;
  const Battle2D = SectOA.Battle2D;
  if (!UI || !DATA || !Battle2D) return;

  const proto = UI.prototype;

  function escHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  const origBindStatic = proto.bindStaticEvents;
  const origRenderTopbar = proto.renderTopbar;
  const origRenderMaster = proto.renderMaster;
  const origRenderDirectory = proto.renderDirectory;
  const origRenderInspector = proto.renderDiscipleInspector;
  const origRenderReinc = proto.renderReincarnation;
  const origRenderModals = proto.renderModals;
  const origRenderTourneyContent = proto.renderTournamentModalContent;
  const origOpenRename = proto.openRenameModal;
  const origApplyHash = proto.applyHashHooks;
  const origDestroyV8 = proto.destroyV8Stage;
  const origOpenMarchModal = proto.openMarchModal;

  function injuryBadgeHtml(engine, x) {
    if (!x || !(x.injuryTicks > 0)) return '';
    const severe = x.injuryLevel === 'severe';
    return `<span class="badge-pill badge-red v13-injury-pill" title="负伤期间不可出征/参战">${severe ? '重伤' : '轻伤'} · 余${x.injuryTicks}旬</span>`;
  }

  function clearWarAutoTimer(ui) {
    if (ui._v13WarAutoTimer) {
      clearInterval(ui._v13WarAutoTimer);
      ui._v13WarAutoTimer = null;
    }
  }

  proto.destroyV8Stage = function () {
    clearWarAutoTimer(this);
    origDestroyV8.call(this);
  };

  // 1. Visible Topbar Sect Rename Control & Master Rename Support
  proto.bindStaticEvents = function () {
    origBindStatic.call(this);
    this.v13WarSpeed = this.v13WarSpeed || 1;
    this.v13WarAuto = false;

    const topName = document.getElementById('top-sect-name');
    if (topName) {
      topName.title = '点击修改宗门名称与掌门道号';
      topName.addEventListener('click', () => this.openRenameModal());
      if (!document.getElementById('v13-btn-rename-top')) {
        const btn = document.createElement('button');
        btn.id = 'v13-btn-rename-top';
        btn.className = 'v13-sect-rename-chip';
        btn.type = 'button';
        btn.textContent = '✎ 改名';
        btn.title = '修改宗门名称与掌门道号';
        btn.addEventListener('click', () => this.openRenameModal());
        topName.insertAdjacentElement('afterend', btn);
      }
    }
  };

  proto.renderTopbar = function () {
    origRenderTopbar.call(this);
    const masterChip = document.getElementById('top-master-realm');
    if (masterChip && this.engine) {
      const mName = this.engine.getMasterName();
      if (mName && mName !== '掌门') {
        const realmText = masterChip.textContent;
        masterChip.textContent = `${mName} · ${realmText}`;
      }
    }
  };

  proto.openRenameModal = function () {
    this.customModalOpen = true;
    const backdrop = document.getElementById('modal-backdrop');
    const card = document.getElementById('modal-card');
    card.classList.remove('v13-war-modal');
    backdrop.classList.remove('hidden');
    const curSect = this.engine.run.sectName || '青云宗';
    const curMaster = this.engine.getMasterName();
    card.innerHTML = `
      <div class="modal-head">
        <span class="modal-title">修改宗门名号与掌门道号</span>
        <span class="badge-pill badge-blue">跨轮回永久继承</span>
      </div>
      <div style="display:flex;flex-direction:column;gap:10px;margin-bottom:14px">
        <div>
          <label style="display:block;font-size:12px;color:var(--text-secondary);margin-bottom:4px">宗门名称（最多 14 字）</label>
          <input id="rename-input" class="search-input" value="${escHtml(curSect)}" maxlength="14" style="width:100%" />
        </div>
        <div>
          <label style="display:block;font-size:12px;color:var(--text-secondary);margin-bottom:4px">掌门道号（最多 10 字）</label>
          <input id="v13-master-name-input" class="search-input" value="${escHtml(curMaster)}" maxlength="10" style="width:100%" />
        </div>
      </div>
      <div style="display:flex;gap:8px;justify-content:flex-end">
        <button class="btn-ghost-sm" id="btn-rn-cancel">取消</button>
        <button class="btn-primary-sm" id="btn-rn-save">保存生效</button>
      </div>
    `;
    document.getElementById('btn-rn-cancel').addEventListener('click', () => {
      this.customModalOpen = false;
      backdrop.classList.add('hidden');
    });
    document.getElementById('btn-rn-save').addEventListener('click', () => {
      const sVal = document.getElementById('rename-input').value;
      const mVal = document.getElementById('v13-master-name-input').value;
      this.engine.renameSectAndMaster(sVal, mVal);
      this.customModalOpen = false;
      backdrop.classList.add('hidden');
      this.toast(`已更名：${this.engine.run.sectName} · ${this.engine.getMasterName()}`);
    });
  };

  proto.renderMaster = function () {
    origRenderMaster.call(this);
    const canvas = document.getElementById('master-canvas');
    if (!canvas) return;
    const titleEl = canvas.querySelector('.master-hero-title, h2, .panel-title');
    const heroCard = canvas.querySelector('.master-hero');
    if (heroCard && !heroCard.querySelector('#v13-master-rename-btn')) {
      const bar = document.createElement('div');
      bar.style.cssText = 'display:flex;justify-content:flex-end;gap:8px;margin-top:8px';
      bar.innerHTML = `<button class="btn-ghost-sm" id="v13-master-rename-btn">✎ 修改宗门名 / 掌门道号</button>`;
      heroCard.appendChild(bar);
      bar.querySelector('#v13-master-rename-btn').addEventListener('click', () => this.openRenameModal());
    }
    if (titleEl && this.engine) {
      const mName = this.engine.getMasterName();
      if (mName && mName !== '掌门' && titleEl.textContent.includes('掌门')) {
        titleEl.textContent = titleEl.textContent.replace('掌门', mName);
      }
    }
    // 掌门负伤提示（重伤/轻伤不可亲征、不可参战）
    const m = this.engine.run && this.engine.run.master;
    if (m && m.injuryTicks > 0 && !canvas.querySelector('#v13-master-injury')) {
      const info = this.engine.getMasterInjuryInfo();
      const box = document.createElement('div');
      box.id = 'v13-master-injury';
      box.className = 'panel-card';
      box.style.cssText = 'margin:8px 0;border:1px solid var(--red);padding:8px 12px;font-size:12.5px;color:var(--red)';
      box.innerHTML = `【${info.label}】掌门负伤未愈（余 ${info.ticks} 旬）：期间不可亲征、不可参战，战力按 ${Math.round(info.powerMult * 100)}% 折算。`;
      if (heroCard && heroCard.parentNode) heroCard.insertAdjacentElement('afterend', box);
      else canvas.insertAdjacentElement('afterbegin', box);
    }
  };

  // 2. Garrison Status Labels in Directory & Inspector + 负伤状态可见
  proto.renderDirectory = function () {
    origRenderDirectory.call(this);
    const list = document.getElementById('disciple-list');
    if (!list) return;
    const r = this.engine.run;
    list.querySelectorAll('.disciple-row-card[data-did]').forEach(row => {
      const d = (r.disciples || []).find(x => x.id === row.dataset.did);
      if (d && d.injuryTicks > 0 && !row.querySelector('.v13-injury-pill')) {
        const top = row.querySelector('.d-row-top') || row.querySelector('div');
        if (top) top.insertAdjacentHTML('beforeend', ' ' + injuryBadgeHtml(this.engine, d));
      }
      if (typeof this.engine.getDiscipleGarrisonMineName !== 'function') return;
      const mineName = this.engine.getDiscipleGarrisonMineName(row.dataset.did);
      if (mineName && !row.querySelector('.v13-garrison-pill')) {
        const metaRow = row.querySelector('.row-sub, .row-meta, div:last-child');
        if (metaRow) {
          metaRow.insertAdjacentHTML('beforeend', ` <span class="badge-pill badge-green v13-garrison-pill" style="font-size:10px;padding:0 5px">驻守·${escHtml(mineName)}</span>`);
        }
      }
    });
  };

  proto.renderDiscipleInspector = function () {
    origRenderInspector.call(this);
    const ins = document.getElementById('disciple-inspector');
    if (!ins) return;
    const d = this.engine.run.disciples.find(x => x.id === this.selectedDiscipleId);
    if (!d) return;
    const head = ins.querySelector('.profile-hero .hero-badges, .profile-hero');
    if (d.injuryTicks > 0 && head && !head.querySelector('.v13-injury-pill')) {
      head.insertAdjacentHTML('afterbegin', injuryBadgeHtml(this.engine, d));
    }
    if (d.injuryTicks > 0 && !ins.querySelector('#v13-injury-note')) {
      const info = this.engine.getDiscipleInjuryInfo(d);
      const box = document.createElement('div');
      box.id = 'v13-injury-note';
      box.className = 'panel-card';
      box.style.cssText = 'margin-top:10px;border:1px solid var(--red);padding:10px 12px;font-size:12.5px';
      box.innerHTML = `
        <div style="font-weight:700;color:var(--red);margin-bottom:4px">【${info.label}】${info.ticks} 旬内不可出征、不可参战、不可驻守灵矿、不可探险</div>
        <div style="color:var(--text-secondary)">伤势记录：${escHtml(this.t(info.note || d.lastNote))}</div>
        <div style="color:var(--text-secondary)">当前战力已按 ${Math.round(info.powerMult * 100)}% 折算；修为已受损，随旬数推进自然痊愈。</div>
      `;
      const hero = ins.querySelector('.profile-hero');
      if (hero && hero.parentNode) hero.insertAdjacentElement('afterend', box);
      else ins.insertAdjacentElement('afterbegin', box);
    }
    if (typeof this.engine.getDiscipleGarrisonMineName !== 'function') return;
    const mineName = this.engine.getDiscipleGarrisonMineName(d.id);
    if (mineName && head && !head.querySelector('.v13-garrison-pill')) {
      head.insertAdjacentHTML('beforeend', `<span class="badge-pill badge-green v13-garrison-pill">驻守·${escHtml(mineName)}</span>`);
    }
  };

  // 行军出征弹窗：明示代价、禁用伤员、受冷却限制
  proto.openMarchModal = function (kind, targetId) {
    const eng = this.engine;
    const r = eng.run;
    if (typeof eng.getExpeditionLock === 'function') {
      const lock = eng.getExpeditionLock(targetId);
      if (lock > 0) {
        this.toast(`该方向我军新挫未稳，须休整 ${lock} 旬后方可再次出兵。`);
        return;
      }
    }
    origOpenMarchModal.call(this, kind, targetId);
    const card = document.getElementById('modal-card');
    if (!card) return;

    const warn = document.createElement('div');
    warn.className = 'v13-march-warn';
    warn.style.cssText = 'margin:6px 0 10px;padding:8px 10px;border:1px solid var(--amber);border-radius:6px;font-size:12px;line-height:1.6;color:var(--text-secondary)';
    warn.innerHTML = `
      <strong style="color:var(--amber)">【军令如山 · 出征并非无损】</strong><br/>
      · 战中倒下者将落盘为<strong style="color:var(--red)">重伤（6 旬不可出征/参战，战力与修为受损）</strong>，气血大损者记轻伤（3 旬）。<br/>
      · 战败或撤退：遗弃行军物资（灵石）、随军门人忠诚下滑，且<strong style="color:var(--red)">数旬内不得对同一目标再次出兵</strong>。<br/>
      · 夺矿失利同样全员负伤并损失物资。<br/>
      · 负伤弟子与负伤掌门无法随军，将留山疗伤。
    `;
    const head = card.querySelector('.modal-head');
    if (head) head.insertAdjacentElement('afterend', warn);
    else card.insertAdjacentElement('afterbegin', warn);

    card.querySelectorAll('.v7-march-chk').forEach(chk => {
      const d = (r.disciples || []).find(x => x.id === chk.value);
      if (!d || !(d.injuryTicks > 0)) return;
      chk.checked = false;
      chk.disabled = true;
      const row = chk.closest('label');
      if (row) {
        row.style.opacity = '0.6';
        row.insertAdjacentHTML('beforeend', ' ' + injuryBadgeHtml(eng, d));
      }
    });

    const mc = document.getElementById('v7-march-master');
    if (mc && typeof eng.isMasterInjured === 'function' && eng.isMasterInjured()) {
      mc.checked = false;
      mc.disabled = true;
      const info = eng.getMasterInjuryInfo();
      const lab = mc.closest('label');
      if (lab) {
        lab.style.opacity = '0.6';
        lab.insertAdjacentHTML('beforeend', ` <span class="badge-pill badge-red">掌门${info.label}·余${info.ticks}旬</span>`);
      }
    }
  };

  // 3. Reincarnation: Clean Save Reset Option
  proto.renderReincarnation = function () {
    origRenderReinc.call(this);
    const resetAnchor = document.getElementById('btn-voluntary-reincarnate');
    if (resetAnchor && resetAnchor.parentNode && !document.getElementById('v13-btn-reset-save')) {
      const btn = document.createElement('button');
      btn.id = 'v13-btn-reset-save';
      btn.className = 'btn-ghost-sm';
      btn.textContent = '清理旧档重开纯净青州';
      btn.addEventListener('click', () => {
        if (global.confirm('确定清空当前浏览器本地存档并重新开启纯净第1世？（轮回点与图鉴也将一并清空）')) {
          const res = this.engine.resetCleanSave();
          this.toast(res.msg);
        }
      });
      resetAnchor.parentNode.insertBefore(btn, resetAnchor);
    }
  };

  // Layout helper placing N units across 1-3 well-spaced formation columns smoothly
  function layoutFormation(units, isRight, W, H) {
    const cnt = units.length;
    const cols = cnt <= 2 ? 1 : (cnt <= 4 ? 2 : 3);
    const perCol = Math.ceil(cnt / cols);
    const scaleBase = cnt >= 8 ? 0.78 : (cnt >= 5 ? 0.88 : 0.96);
    const baseYTop = 152;
    const baseYBot = H - 20;
    return units.map((u, idx) => {
      const col = Math.floor(idx / perCol);
      const row = idx % perCol;
      const rowsInCol = col === cols - 1 ? cnt - col * perCol : perCol;
      const yStep = rowsInCol > 1 ? (baseYBot - baseYTop) / (rowsInCol - 1) : 0;
      const y = rowsInCol === 1 ? Math.round((baseYTop + baseYBot) / 2) : Math.round(baseYTop + row * yStep);
      const colGap = cols === 3 ? 105 : 112;
      const stagger = row % 2 === 1 ? (isRight ? -16 : 16) : (isRight ? 10 : -10);
      const x = isRight
        ? Math.round(W - 76 - col * colGap + stagger)
        : Math.round(76 + col * colGap + stagger);
      const scale = +(scaleBase * (u.isMaster || u.isBoss ? 1.08 : 0.94)).toFixed(2);
      return {
        id: u.id,
        name: u.name,
        isMaster: !!u.isMaster,
        isBoss: !!u.isBoss,
        cultPath: u.cultPath || 'sword',
        spriteKey: u.spriteKey || 'sp_sword',
        portraitSrc: u.portraitSrc,
        x,
        y,
        scale,
        hpPct: Math.max(0, Math.min(1, u.hp / Math.max(1, u.maxHp))),
        alive: !!u.alive
      };
    });
  }

  // 4. Full-Roster Battlefield + Summit/Duel Fixes
  proto.renderModals = function () {
    const r = this.engine.run;
    const cardEl = document.getElementById('modal-card');
    if (cardEl) cardEl.classList.remove('v13-war-modal');

    // A. Full-Roster v13 War Modal
    if (r && !r.ended && !r.activeStory && !r.activeAscensionModal && !r.activeTribulation && !r.activeDuel && !r.activeExplore && !r.activeAuction && r.activeWar && r.activeWar.isFullRosterV13) {
      const w = r.activeWar;
      const backdrop = document.getElementById('modal-backdrop');
      const card = document.getElementById('modal-card');
      this.customModalOpen = false;
      backdrop.classList.remove('hidden');
      card.classList.add('v13-war-modal');

      const prevWrap = (this.v8WrapEl && this.v8WrapEl.parentNode) ? this.v8WrapEl : null;
      if (prevWrap) prevWrap.remove();

      const aliveL = w.leftUnits.filter(u => u.alive).length;
      const aliveR = w.rightUnits.filter(u => u.alive).length;
      const enemyPct = Math.max(0, Math.round((w.enemyHp / Math.max(1, w.enemyMaxHp)) * 100));
      const isAttack = w.kind === 'attack';
      const isMineDefense = w.kind === 'mine_defend';
      const usesFieldHp = isAttack || isMineDefense;
      const leftBarLabel = isAttack ? '我方远征军兵力' : (isMineDefense ? '我方守矿驻军兵力' : '我方守军/护山大阵');
      const leftHpCur = usesFieldHp ? w.leftHp : r.arrayHp;
      const leftHpMax = usesFieldHp ? w.leftMaxHp : r.arrayMaxHp;
      const leftPct = Math.max(0, Math.round((leftHpCur / Math.max(1, leftHpMax)) * 100));
      const cdText = w.ultCooldown > 0 ? `全军绝学 (调息${w.ultCooldown})` : '全军绝学齐发!';
      const warTitle = isAttack ? '青州远征大战' : (isMineDefense ? `公共灵矿保卫战 · ${w.mineName || ''}` : '护山大阵决战');

      // 战前军令 / 战后结算（伤亡与代价必须明示，不得暗示无损）
      const preWarWarn = w.finished ? '' : `
        <div style="margin:6px 0;padding:7px 10px;border:1px solid var(--amber);border-radius:6px;font-size:12px;line-height:1.6;color:var(--text-secondary)">
          <strong style="color:var(--amber)">【军令如山】此战伤亡将真实落盘：</strong>
          倒下者<strong style="color:var(--red)">重伤 6 旬</strong>（不可出征/参战/驻守/探险，战力与修为受损）；气血低于 35% 者记<strong style="color:var(--amber)">轻伤 3 旬</strong>。
          ${isAttack
            ? '远征战败或鸣金撤退：<strong style="color:var(--red)">遗弃行军物资（灵石）+ 随军门人忠诚下滑 + 数旬内不得再对该宗出兵</strong>，并非无损。'
            : (isMineDefense
              ? '守矿失守或撤退：<strong style="color:var(--red)">交出灵矿 + 遗弃物资 + 守军忠诚下滑</strong>；健康守军撤返，伤员离场，<strong>山门与护山大阵不受影响</strong>。'
              : '守山战败则<strong style="color:var(--red)">护山大阵崩碎、宗门覆灭</strong>。')}
        </div>`;

      let settlementHtml = '';
      if (w.finished) {
        const rep = w.casualtyReport || { severe: [], minor: [], master: null, beast: null, guests: [] };
        const rows = [];
        if (rep.severe.length) rows.push(`<div><span class="badge-pill badge-red">重伤</span> ${escHtml(rep.severe.join('、'))} —— 6 旬内不可出征/参战，战力与修为受损</div>`);
        if (rep.minor.length) rows.push(`<div><span class="badge-pill badge-amber">轻伤</span> ${escHtml(rep.minor.join('、'))} —— 3 旬内不可出征/参战</div>`);
        if (rep.master) rows.push(`<div><span class="badge-pill badge-red">掌门${rep.master.level === 'severe' ? '重伤' : '轻伤'}</span> ${escHtml(rep.master.name)} —— 余 ${rep.master.ticks} 旬不可亲征/参战</div>`);
        if (rep.beast) rows.push(`<div><span class="badge-pill badge-amber">灵兽</span> ${escHtml(rep.beast.name)} —— 余 ${rep.beast.ticks} 旬不可上阵</div>`);
        if (rep.guests.length) rows.push(`<div><span class="badge-pill badge-subtle">友军/临时单位</span> ${escHtml(rep.guests.join('、'))} 负伤退场（非本宗存档角色，不落盘）</div>`);
        if (!rows.length) rows.push('<div>此战我方无人负伤落盘。</div>');
        const penalty = w._v13Penalty || null;
        const outcomeTitle = w.won ? '【战损结算 · 凯旋】' : (w.retreated ? '【战损结算 · 鸣金撤退】' : '【战损结算 · 战败】');
        settlementHtml = `
          <div style="margin:6px 0;padding:9px 11px;border:1px solid var(--red);border-radius:6px;font-size:12.5px;line-height:1.7">
            <div style="font-weight:700;color:var(--red);margin-bottom:4px">${outcomeTitle}</div>
            ${rows.join('')}
            ${penalty ? `<div style="margin-top:4px;color:var(--text-secondary)">代价：遗弃行军物资 <strong class="tabular">${penalty.stonesLost}</strong> 灵石；随军门人忠诚 <strong class="tabular">-${penalty.loyaltyLoss}</strong>；<strong style="color:var(--red)">${penalty.lockTicks} 旬内不得再对该目标出兵</strong>。</div>` : ''}
            ${w.won ? '' : `<div style="margin-top:4px;color:var(--text-secondary)">${isAttack ? '护山大阵完好，但远征军须回山休整。' : (isMineDefense ? `【${escHtml(w.mineName || '灵矿')}】已失守，守军撤回山门；宗门与护山大阵不受影响。` : '')}</div>`}
          </div>`;
      }

      card.innerHTML = `
        <div class="modal-head">
          <span class="modal-title">${escHtml(warTitle)} · 「${escHtml(r.sectName)}」 vs 「${escHtml(w.enemyName)}」</span>
          <span class="badge-pill badge-red">第 ${w.round} 回合</span>
        </div>
        ${preWarWarn}
        ${settlementHtml}
        <div class="v13-war-hud">
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
            <span class="badge-pill badge-green tabular">我方存活 ${aliveL}/${w.leftUnits.length}</span>
            <span class="badge-pill badge-red tabular">敌方存活 ${aliveR}/${w.rightUnits.length}</span>
          </div>
          <div style="display:flex;gap:6px;align-items:center">
            <button class="${this.v13WarAuto ? 'btn-primary-xs' : 'btn-ghost-sm'}" id="v13-war-auto" ${w.finished ? 'disabled' : ''}>${this.v13WarAuto ? '⏸ 自动激战中' : '▶ 自动激战'}</button>
            <button class="btn-ghost-sm" id="v13-war-speed">${this.v13WarSpeed || 1}x 倍速</button>
          </div>
        </div>
        <div id="v13-war-slot"></div>
        <div class="grid-2" style="margin-top:8px">
          <div>
            <div class="mini-row"><span>${leftBarLabel}</span><strong class="tabular">${leftHpCur}/${leftHpMax}</strong></div>
            <div class="bar-track"><div class="bar-fill green" style="width:${leftPct}%"></div></div>
          </div>
          <div>
            <div class="mini-row"><span>敌方残存战力</span><strong class="tabular">${w.enemyHp}/${w.enemyMaxHp}</strong></div>
            <div class="bar-track"><div class="bar-fill red" style="width:${enemyPct}%"></div></div>
          </div>
        </div>
        <div class="battle-log-box">
          ${w.logs.map(l => `<div>${escHtml(this.t(l))}</div>`).join('')}
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end">
          ${w.finished
            ? `<button class="btn-primary-sm" id="btn-war-close">${w.won ? '凯旋收兵' : (w.retreated ? '收拢残部回山' : '清点伤亡回山')}</button>`
            : `
              <button class="btn-primary-sm" id="btn-war-attack">全军齐攻</button>
              <button class="btn-amber-sm" id="btn-war-charge" ${w.ultCooldown > 0 ? 'disabled' : ''}>${cdText}</button>
              <button class="btn-ghost-sm" id="btn-war-guard">稳阵护体</button>
              <button class="btn-ghost-sm" id="btn-war-talisman" ${r.talismans > 0 ? '' : 'disabled'}>祭九霄神雷符 (剩${r.talismans})</button>
              ${w.kind === 'defend'
                ? `<button class="btn-danger-sm" id="btn-war-surrender">开阵请降</button>`
                : ((w.kind === 'attack' || isMineDefense) ? `<button class="btn-danger-sm" id="btn-war-retreat" title="撤退并非无损：伤员落盘、遗弃物资、忠诚下滑，守矿撤退还会交出灵矿">${isMineDefense ? '弃矿撤军（真实伤亡·失去灵矿）' : '鸣金撤军（损兵折将·非无损）'}</button>` : '')}
            `}
        </div>
      `;

      const slot = document.getElementById('v13-war-slot');
      const warKey = `v13war_${w.sectId}_${w.kind}_${w.leftUnits.length}_${w.rightUnits.length}`;
      const W = 860;
      const H = 330;
      const stage = this.mountOrReuseStage(slot, warKey, H, () => ({
        mode: 'war',
        speedMult: this.v13WarSpeed || 1,
        arrayPct: w.kind === 'defend' ? Math.max(0, r.arrayHp / Math.max(1, r.arrayMaxHp)) : 0,
        left: layoutFormation(w.leftUnits, false, W, H),
        right: layoutFormation(w.rightUnits, true, W, H)
      }));

      if (stage) {
        if (stage.canvas && stage.canvas.width !== W) {
          stage.canvas.width = W;
          stage.canvas.height = H;
        }
        stage.setSpeed(this.v13WarSpeed || 1);
        stage.arrayPct = w.kind === 'defend' ? Math.max(0, r.arrayHp / Math.max(1, r.arrayMaxHp)) : 0;
        stage.syncUnits(w.leftUnits, w.rightUnits);
        const volleyKey = `${w.sectId}_${w.kind}_${w.eventSeq || 0}`;
        if (Array.isArray(w.lastEvents) && w.lastEvents.length && this._v13PlayedWarKey !== volleyKey) {
          this._v13PlayedWarKey = volleyKey;
          stage.playWarVolley(w.lastEvents, !!w._instantDemoSeed);
        }
        stage.renderFrame(0.016);
      }

      if (w.finished) {
        clearWarAutoTimer(this);
        this.v13WarAuto = false;
        document.getElementById('btn-war-close').addEventListener('click', () => {
          this._v13PlayedWarKey = null;
          this.engine.closeWarModal();
        });
      } else {
        const autoBtn = document.getElementById('v13-war-auto');
        autoBtn.addEventListener('click', () => {
          this.v13WarAuto = !this.v13WarAuto;
          if (!this.v13WarAuto) clearWarAutoTimer(this);
          this.renderModals();
        });
        document.getElementById('v13-war-speed').addEventListener('click', () => {
          const cur = this.v13WarSpeed || 1;
          this.v13WarSpeed = cur === 1 ? 2 : (cur === 2 ? 0.75 : 1);
          if (this.v8Stage) this.v8Stage.setSpeed(this.v13WarSpeed);
          document.getElementById('v13-war-speed').textContent = `${this.v13WarSpeed}x 倍速`;
          if (this.v13WarAuto) {
            clearWarAutoTimer(this);
            const delayMs = Math.round(1650 / (this.v13WarSpeed || 1));
            this._v13WarAutoTimer = setInterval(() => {
              const curWar = this.engine.run && this.engine.run.activeWar;
              if (!curWar || curWar.finished || !this.v13WarAuto) {
                clearWarAutoTimer(this);
                return;
              }
              const action = this.engine.getAutoWarAction();
              if (action) this.engine.warAction(action);
            }, delayMs);
          }
        });
        document.getElementById('btn-war-attack').addEventListener('click', () => this.engine.warAction('attack'));
        document.getElementById('btn-war-charge').addEventListener('click', () => this.engine.warAction('master_charge'));
        document.getElementById('btn-war-guard').addEventListener('click', () => this.engine.warAction('guard'));
        document.getElementById('btn-war-talisman').addEventListener('click', () => this.engine.warAction('talisman'));
        const sur = document.getElementById('btn-war-surrender');
        if (sur) sur.addEventListener('click', () => this.engine.warAction('surrender'));
        const ret = document.getElementById('btn-war-retreat');
        if (ret) {
          ret.addEventListener('click', () => {
            const warning = isMineDefense
              ? `确定放弃【${w.mineName || '灵矿'}】并撤军？伤员将真实落盘，灵矿转交敌宗，同时遗弃物资、守军忠诚下滑，数旬内不得再夺此矿；山门不受影响。`
              : '鸣金撤军并非无损：阵亡者将重伤 6 旬不可出征、遗弃行军物资、随军门人忠诚下滑，且数旬内不得再对该宗出兵。确定撤军？';
            if (!global.confirm(warning)) return;
            this.engine.warAction('retreat');
          });
        }

        if (this.v13WarAuto && !this._v13WarAutoTimer) {
          const delayMs = Math.round(1650 / (this.v13WarSpeed || 1));
          this._v13WarAutoTimer = setInterval(() => {
            const curWar = this.engine.run && this.engine.run.activeWar;
            if (!curWar || curWar.finished || !this.v13WarAuto) {
              clearWarAutoTimer(this);
              return;
            }
            const action = this.engine.getAutoWarAction();
              if (action) this.engine.warAction(action);
          }, delayMs);
        }
      }
      return;
    }

    clearWarAutoTimer(this);
    origRenderModals.call(this);

    // Duel Master Name + CultPath sync
    if (r && !r.ended && !r.activeTribulation && r.activeDuel && this.v8Stage) {
      const d = r.activeDuel;
      const st = this.v8Stage;
      if (st.left[0]) {
        st.left[0].name = d.masterName || this.engine.getMasterName();
        st.left[0].isMaster = true;
        st.left[0].cultPath = (r.master && r.master.cultPath) || 'sword';
      }
      if (st.right[0]) {
        st.right[0].cultPath = d.enemyPath || 'sword';
        st.right[0].spriteKey = Battle2D.enemySpriteKey('', d.enemyPath || 'sword');
      }
    }
  };

  // 5. Tournament Speed Cycle (0.75x / 1x / 2x) + Hide Duplicate Podium Slots
  proto.renderTournamentModalContent = function () {
    origRenderTourneyContent.call(this);
    const spdBtn = document.getElementById('v8-t-speed');
    if (spdBtn) {
      const clone = spdBtn.cloneNode(true);
      spdBtn.replaceWith(clone);
      clone.textContent = `${this.v8TourneySpeed || 1}x 倍速`;
      clone.addEventListener('click', () => {
        const cur = this.v8TourneySpeed || 1;
        this.v8TourneySpeed = cur === 1 ? 2 : (cur === 2 ? 0.75 : 1);
        clone.textContent = `${this.v8TourneySpeed}x 倍速`;
        if (this.v8Stage) this.v8Stage.setSpeed(this.v8TourneySpeed);
      });
    }

    const r = this.engine.run;
    const t = r && r.activeTournament;
    const card = document.getElementById('modal-card');
    if (t && card) {
      const slots = card.querySelectorAll('.podium .podium-slot');
      if (slots.length === 3) {
        if (!t.runnerUp) slots[0].style.display = 'none';
        if (!t.third) slots[2].style.display = 'none';
      }
    }
  };

  // 6. Hash Dev Hooks (#demo=war, #demo=rename)
  proto.applyHashHooks = function () {
    origApplyHash.call(this);
    const hash = (global.location && global.location.hash) || '';
    if (!hash || !this.qaIsolated) return;
    if (hash.includes('demo=war')) {
      const r = this.engine.run;
      // Give master & 4 path-diverse disciples rich visual mix for full-roster QA
      while (r.disciples.length < 4) {
        const paths = ['body', 'spell', 'alchemy', 'array'];
        const nd = this.engine.createDisciple({ forcedRank: 'inner', forcedRealm: 6 });
        nd.cultPath = paths[r.disciples.length % paths.length];
        r.disciples.push(nd);
      }
      r.disciples.forEach((d, idx) => {
        const paths = ['sword', 'body', 'spell', 'alchemy', 'array', 'demon'];
        d.cultPath = paths[idx % paths.length];
      });
      this.engine.startWar('xuesha', 'defend');
      this.engine.warAction('attack');
      if (r.activeWar) r.activeWar._instantDemoSeed = true;
      this._v13PlayedWarKey = null;
      this.renderModals();
    } else if (hash.includes('demo=rename')) {
      this.openRenameModal();
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
