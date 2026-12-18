(function (global) {
  'use strict';

  const SectOA = global.SectOA = global.SectOA || {};
  const DATA = SectOA.DATA;
  const EngineClass = SectOA.Engine;

  const PREFS_KEY = 'sect_oa_prefs';

  function escHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  class SectUI {
    constructor() {
      const rawHash = (global.location && global.location.hash) || '';
      const rawSearch = (global.location && global.location.search) || '';
      this.qaIsolated = /[?&]qa=/.test(rawSearch) || rawHash.includes('qa=') || rawSearch.includes('demo=') || rawHash.includes('demo=');
      this.engine = new EngineClass();
      if (this.qaIsolated) {
        this.engine.save = () => {};
        if (this.engine.meta) {
          this.engine.meta.selectedSetup = {
            root: 'five_mixed',
            constitution: 'mortal',
            territory: 'broken_temple',
            heirloom: 'none'
          };
        }
        this.engine.startNewRun(true);
      }
      this.activeTab = 'messages';
      this.selectedDiscipleId = null;
      this.dirSearch = '';
      this.dirRankFilter = 'all';

      this.workJargon = false;
      this.darkMode = false;
      this.artEnabled = true;
      this.soundEnabled = false;
      this.bossMode = false;
      this.preBossSpeed = 1;
      this.timer = null;
      this.audioCtx = null;

      this.customModalOpen = false;
      this.tourneyReveal = { uid: null, count: 0, timer: null };

      this.loadPrefs();
      this.applyPrefs();
      this.bindStaticEvents();
      this.applyHashHooks();

      this.engine.onChange(() => this.render());
      this.restartLoop();
      this.render();
    }

    loadPrefs() {
      try {
        const raw = localStorage.getItem(PREFS_KEY);
        if (raw) {
          const p = JSON.parse(raw);
          this.workJargon = !!p.jargon;
          this.darkMode = !!p.dark;
          this.artEnabled = p.art !== false;
          this.soundEnabled = !!p.sound;
        }
      } catch (e) {}
    }

    savePrefs() {
      try {
        localStorage.setItem(PREFS_KEY, JSON.stringify({
          jargon: this.workJargon,
          dark: this.darkMode,
          art: this.artEnabled,
          sound: this.soundEnabled
        }));
      } catch (e) {}
    }

    applyPrefs() {
      document.body.classList.toggle('theme-dark', this.darkMode);
      document.body.classList.toggle('no-art', !this.artEnabled);
      const jargonBtn = document.getElementById('btn-toggle-jargon');
      const themeBtn = document.getElementById('btn-toggle-theme');
      const artBtn = document.getElementById('btn-toggle-art');
      if (jargonBtn) jargonBtn.classList.toggle('active', this.workJargon);
      if (themeBtn) themeBtn.classList.toggle('active', this.darkMode);
      if (artBtn) artBtn.classList.toggle('active', this.artEnabled);
      const offIcon = document.getElementById('sound-icon-off');
      const onIcon = document.getElementById('sound-icon-on');
      if (offIcon && onIcon) {
        offIcon.classList.toggle('hidden', this.soundEnabled);
        onIcon.classList.toggle('hidden', !this.soundEnabled);
      }
      const soundBtn = document.getElementById('btn-toggle-sound');
      if (soundBtn) {
        soundBtn.title = this.soundEnabled ? '提示音已开启（点击静音）' : '声音已静音（点击开启极轻按键提示音）';
      }
      document.title = '青州仙途 · 掌门问道录';
    }

    applyHashHooks() {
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
          if (this.engine.run.activeTournament) {
            this.engine.resolveTournament('fair');
          }
          if (this.engine.run.activeWar) {
            while (this.engine.run.activeWar && !this.engine.run.activeWar.finished && !this.engine.run.ended) {
              this.engine.warAction('attack');
            }
            if (this.engine.run.activeWar && this.engine.run.activeWar.finished) {
              this.engine.closeWarModal();
            }
          }
          if (this.engine.run.activeTribulation) {
            while (this.engine.run.activeTribulation && !this.engine.run.activeTribulation.finished && !this.engine.run.ended) {
              this.engine.tribulationAction('endure');
            }
            if (this.engine.run.activeTribulation && this.engine.run.activeTribulation.finished) {
              this.engine.closeTribulation();
            }
          }
          this.engine.stepTick();
        }
      }
      if (targetTab && document.getElementById(`view-${targetTab}`)) {
        this.switchTab(targetTab);
      }
    }

    t(text) {
      return DATA.translateText(text, this.workJargon);
    }

    artImg(src, cls, fallbackText, rarityColor) {
      const rar = rarityColor ? ` rar-${rarityColor}` : '';
      const fb = escHtml((fallbackText || '仙').slice(0, 1));
      const imgTag = src
        ? `<img class="art-img" src="${escHtml(src)}" alt="" loading="lazy" onerror="this.remove()" />`
        : '';
      return `<div class="art-frame ${cls || ''}${rar}"><span class="art-fallback">${fb}</span>${imgTag}</div>`;
    }

    playClick(freq) {
      if (!this.soundEnabled) return;
      try {
        const AudioCtor = global.AudioContext || global.webkitAudioContext;
        if (!AudioCtor) return;
        if (!this.audioCtx) this.audioCtx = new AudioCtor();
        const ctx = this.audioCtx;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq || 560;
        gain.gain.setValueAtTime(0.025, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.06);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.065);
      } catch (e) {}
    }

    toast(msg) {
      const stack = document.getElementById('toast-stack');
      if (!stack) return;
      const el = document.createElement('div');
      el.className = 'toast-item';
      el.textContent = this.t(msg);
      stack.appendChild(el);
      setTimeout(() => {
        if (el.parentNode) el.parentNode.removeChild(el);
      }, 2800);
    }

    restartLoop() {
      if (this.timer) clearInterval(this.timer);
      const sp = this.engine.run ? this.engine.run.speed : 0;
      if (sp > 0 && !this.bossMode) {
        const ms = sp === 2 ? 2000 : 4000;
        this.timer = setInterval(() => {
          this.engine.stepTick();
        }, ms);
      }
    }

    setSpeed(sp) {
      this.engine.run.speed = sp;
      this.restartLoop();
      this.renderTopbar();
    }

    toggleBossKey(force) {
      const next = typeof force === 'boolean' ? force : !this.bossMode;
      this.bossMode = next;
      const overlay = document.getElementById('boss-overlay');
      if (this.bossMode) {
        this.preBossSpeed = this.engine.run.speed;
        this.engine.run.speed = 0;
        this.restartLoop();
        overlay.classList.remove('hidden');
        overlay.setAttribute('aria-hidden', 'false');
        document.title = '飞书 · Q4 核心链路优化评审群';
      } else {
        overlay.classList.add('hidden');
        overlay.setAttribute('aria-hidden', 'true');
        this.engine.run.speed = this.preBossSpeed || 0;
        this.restartLoop();
        document.title = '青州仙途 · 掌门问道录';
        this.renderTopbar();
      }
    }

    bindStaticEvents() {
      document.querySelectorAll('.rail-item').forEach(btn => {
        btn.addEventListener('click', () => {
          this.switchTab(btn.dataset.tab);
        });
      });

      document.querySelectorAll('.speed-btn[data-speed]').forEach(btn => {
        btn.addEventListener('click', () => {
          this.playClick(600);
          this.setSpeed(Number(btn.dataset.speed));
        });
      });

      document.getElementById('btn-step-tick').addEventListener('click', () => {
        this.playClick(640);
        this.engine.stepTick();
      });

      document.getElementById('btn-toggle-jargon').addEventListener('click', () => {
        this.workJargon = !this.workJargon;
        this.savePrefs();
        this.applyPrefs();
        this.toast(this.workJargon ? '已开启【职场黑话伪装模式】' : '已切回【修仙原味模式】');
        this.render();
      });

      document.getElementById('btn-toggle-art').addEventListener('click', () => {
        this.artEnabled = !this.artEnabled;
        this.savePrefs();
        this.applyPrefs();
        this.toast(this.artEnabled ? '已显示立绘与场景插画' : '已隐藏插画（纯文字隐蔽模式）');
        this.render();
      });

      document.getElementById('btn-toggle-theme').addEventListener('click', () => {
        this.darkMode = !this.darkMode;
        this.savePrefs();
        this.applyPrefs();
      });

      document.getElementById('btn-toggle-sound').addEventListener('click', () => {
        this.soundEnabled = !this.soundEnabled;
        this.savePrefs();
        this.applyPrefs();
        if (this.soundEnabled) this.playClick(680);
        this.toast(this.soundEnabled ? '已开启极轻提示音' : '已切换为全静音模式');
      });

      document.getElementById('btn-boss-key').addEventListener('click', () => this.toggleBossKey(true));

      document.addEventListener('keydown', e => {
        const bd = document.getElementById('modal-backdrop');
        const modalOpen = bd && !bd.classList.contains('hidden');
        if (e.key === 'Escape') {
          if (this.customModalOpen && modalOpen) {
            e.preventDefault();
            this.customModalOpen = false;
            bd.classList.add('hidden');
          } else if (this.bossMode) {
            e.preventDefault();
            this.toggleBossKey(false);
          }
        } else if (e.code === 'Space' && !this.bossMode && !modalOpen && e.target.tagName !== 'INPUT' && e.target.tagName !== 'SELECT' && e.target.tagName !== 'TEXTAREA') {
          e.preventDefault();
          this.setSpeed(this.engine.run.speed > 0 ? 0 : 1);
        }
      });

      document.getElementById('btn-rename-sect').addEventListener('click', () => this.openRenameModal());

      document.getElementById('btn-quick-recruit').addEventListener('click', () => {
        const res = this.engine.extraRecruit();
        this.toast(res.msg);
        if (res.ok) this.engine.setActiveChannel('recruit');
      });
      document.getElementById('btn-quick-tournament').addEventListener('click', () => {
        const res = this.engine.startTournament('normal');
        if (!res.ok) this.toast(res.msg);
      });
      document.getElementById('btn-cmd-preach').addEventListener('click', () => {
        const status = this.engine.getCommandStatus('preach');
        if (!status.ok) this.toast(status.msg);
        else if (!this.engine.preachToSect()) this.toast('讲道未能执行');
        else this.playClick(660);
      });
      document.getElementById('btn-cmd-feast').addEventListener('click', () => {
        const status = this.engine.getCommandStatus('feast');
        if (!status.ok) this.toast(status.msg);
        else if (!this.engine.hostFeast()) this.toast('灵宴未能执行');
        else this.playClick(660);
      });
      document.getElementById('btn-cmd-seclusion').addEventListener('click', () => {
        const status = this.engine.getCommandStatus('seclusion');
        if (!status.ok) this.toast(status.msg);
        else if (!this.engine.masterCultivate()) this.toast('闭关未能执行');
        else this.playClick(660);
      });

      document.getElementById('btn-dir-recruit').addEventListener('click', () => {
        const res = this.engine.extraRecruit();
        this.toast(res.msg);
        if (res.ok) {
          this.engine.setActiveChannel('recruit');
          this.switchTab('messages');
        }
      });
      document.getElementById('dir-search').addEventListener('input', e => {
        this.dirSearch = e.target.value.trim();
        this.renderDirectory();
      });
      document.querySelectorAll('#dir-rank-filters .filter-pill').forEach(btn => {
        btn.addEventListener('click', () => {
          document.querySelectorAll('#dir-rank-filters .filter-pill').forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          this.dirRankFilter = btn.dataset.rank;
          this.renderDirectory();
        });
      });
    }

    switchTab(tab) {
      this.activeTab = tab;
      document.querySelectorAll('.rail-item').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.tab === tab);
      });
      document.querySelectorAll('.tab-view').forEach(view => {
        view.classList.toggle('active', view.id === `view-${tab}`);
      });
      this.renderActiveView();
    }

    render() {
      this.restartLoopIfSpeedChanged();
      this.renderTopbar();
      this.renderRailBadges();
      this.renderActiveView();
      this.renderModals();
    }

    restartLoopIfSpeedChanged() {
      if (this._lastSpeed !== this.engine.run.speed) {
        this._lastSpeed = this.engine.run.speed;
        this.restartLoop();
      }
    }

    renderTopbar() {
      const r = this.engine.run;
      const mRealm = this.engine.getRealm(r.master.realmIdx);
      const territory = this.engine.getShopTerritory();

      document.getElementById('top-sect-name').textContent = this.t(r.sectName);
      document.getElementById('top-territory-badge').textContent = this.t(territory.name);

      const vassalBadge = document.getElementById('top-vassal-badge');
      if (r.overlordId) {
        const ov = r.sects.find(s => s.id === r.overlordId);
        vassalBadge.textContent = this.t(`附属·${ov ? ov.name : ''}`);
        vassalBadge.classList.remove('hidden');
      } else {
        vassalBadge.classList.add('hidden');
      }

      document.getElementById('top-date').textContent = `第${Math.floor(r.tick / 12) + 1}年·${(r.tick % 12) + 1}旬`;
      document.getElementById('top-master-realm').textContent = this.t(mRealm.name);
      document.getElementById('top-stones').textContent = r.stones;

      const deltaEl = document.getElementById('top-stone-delta');
      const est = this.engine.estimateIncomePerTick();
      deltaEl.textContent = est >= 0 ? `+${est}` : `${est}`;
      deltaEl.className = est >= 0 ? 'delta-pos' : 'delta-neg';

      document.getElementById('top-power').textContent = this.engine.getSectTotalPower();
      document.getElementById('top-exposure').textContent = `${r.exposure}%`;

      document.querySelectorAll('[data-jargon-key="dateLabel"]').forEach(el => el.textContent = this.workJargon ? '财年' : '纪年');
      document.querySelectorAll('[data-jargon-key="masterLabel"]').forEach(el => el.textContent = this.workJargon ? '总监' : '掌门');
      document.querySelectorAll('[data-jargon-key="stoneLabel"]').forEach(el => el.textContent = this.workJargon ? '预算' : '灵石');
      document.querySelectorAll('[data-jargon-key="powerLabel"]').forEach(el => el.textContent = this.workJargon ? '战力值' : '总战力');
      document.querySelectorAll('[data-jargon-key="exposureLabel"]').forEach(el => el.textContent = this.workJargon ? '树大招风' : '曝光度');

      document.getElementById('jargon-btn-text').textContent = this.workJargon ? '切回修仙' : '黑话伪装';
      document.getElementById('art-btn-text').textContent = this.artEnabled ? '画面' : '纯文';

      document.querySelectorAll('.speed-btn[data-speed]').forEach(btn => {
        btn.classList.toggle('active', Number(btn.dataset.speed) === r.speed);
      });
    }

    renderRailBadges() {
      const r = this.engine.run;
      const pending = this.engine.getPendingApprovalsCount();
      const totalUnread = Object.values(r.channels).reduce((a, c) => a + (c.unread || 0), 0);

      const railAvatar = document.getElementById('rail-master-avatar');
      if (railAvatar) {
        railAvatar.innerHTML = this.artImg(DATA.ASSETS.master, 'pt-36', '掌');
      }

      const msgBadge = document.getElementById('badge-messages');
      if (pending > 0 || totalUnread > 0) {
        msgBadge.textContent = pending > 0 ? pending : totalUnread;
        msgBadge.classList.remove('hidden');
      } else {
        msgBadge.classList.add('hidden');
      }

      document.getElementById('rail-disciple-count').textContent = r.disciples.length;
      document.getElementById('rail-life-num').textContent = `第${r.lifeNumber}世`;

      const expCountEl = document.getElementById('rail-dungeon-count');
      if (r.expeditions && r.expeditions.length > 0) {
        expCountEl.textContent = r.expeditions.length;
        expCountEl.classList.remove('hidden');
      } else {
        expCountEl.classList.add('hidden');
      }

      const m = r.master;
      const mRealm = this.engine.getRealm(m.realmIdx);
      const hasNextRealm = !!DATA.REALMS[m.realmIdx + 1];
      document.getElementById('badge-affairs').classList.toggle('hidden', !(hasNextRealm && m.exp >= mRealm.reqExp && r.stones >= mRealm.breakCost));
      document.getElementById('badge-world').classList.toggle('hidden', r.fugitives.length === 0);

      const estBadge = document.getElementById('badge-estate');
      if (estBadge) {
        const minBuildCost = (DATA.BUILDINGS || []).reduce((min, b) => {
          const c = this.engine.getBuildingCost(b.id);
          return (c != null && c < min) ? c : min;
        }, Infinity);
        estBadge.classList.toggle('hidden', !(r.stones >= minBuildCost && minBuildCost < Infinity));
      }
    }

    renderActiveView() {
      if (this.activeTab === 'messages') this.renderMessagesView();
      else if (this.activeTab === 'estate') this.renderEstate();
      else if (this.activeTab === 'directory') this.renderDirectory();
      else if (this.activeTab === 'dungeon') this.renderDungeon();
      else if (this.activeTab === 'affairs') this.renderAffairs();
      else if (this.activeTab === 'world') this.renderWorld();
      else if (this.activeTab === 'reincarnation') this.renderReincarnation();
    }

    // View 1: Messages
    renderMessagesView() {
      const r = this.engine.run;
      const pending = this.engine.getPendingApprovalsCount();
      document.getElementById('pending-approvals-summary').textContent = pending > 0 ? `${pending} 项待批示` : '暂无待批';

      const chList = document.getElementById('channel-list');
      chList.innerHTML = Object.values(r.channels).map(ch => {
        const last = ch.messages[ch.messages.length - 1];
        const preview = last ? this.t(last.text).slice(0, 26) : '暂无新消息';
        return `
          <button class="channel-item ${r.activeChannel === ch.id ? 'active' : ''}" data-ch="${ch.id}">
            <div class="channel-icon ${ch.colorClass}">${this.t(ch.badge)}</div>
            <div class="channel-meta">
              <div class="channel-row">
                <span class="channel-name">${this.t(ch.name)}</span>
                ${ch.unread > 0 ? `<span class="unread-pill">${ch.unread}</span>` : ''}
              </div>
              <div class="channel-preview">${escHtml(preview)}</div>
            </div>
          </button>
        `;
      }).join('');

      chList.querySelectorAll('.channel-item').forEach(btn => {
        btn.addEventListener('click', () => {
          this.playClick(500);
          this.engine.setActiveChannel(btn.dataset.ch);
        });
      });

      const m = r.master;
      const mr = this.engine.getRealm(m.realmIdx);
      const pct = Math.min(100, Math.round((m.exp / mr.reqExp) * 100));
      document.getElementById('sidebar-mini-panel').innerHTML = `
        <div class="mini-row"><span>${this.t('掌门战力')}</span><strong class="tabular">${this.engine.getMasterPower()}</strong></div>
        <div class="mini-row"><span>${this.t('灵草库存')}</span><strong class="tabular">${r.herbs}</strong></div>
        <div class="mini-row"><span>${this.t('掌门私留')}</span><strong class="tabular">${r.greedRatio}%</strong></div>
        <div class="mini-row"><span>${this.t('突破进度')}</span><strong class="tabular">${pct}%</strong></div>
        <div class="bar-track" style="margin-top:6px"><div class="bar-fill" style="width:${pct}%"></div></div>
      `;

      const activeCh = r.channels[r.activeChannel] || r.channels.sect;
      document.getElementById('active-channel-name').textContent = this.t(activeCh.name);
      document.getElementById('active-channel-desc').textContent = this.t(activeCh.desc);

      document.getElementById('btn-quick-recruit').textContent = this.t('加急招新 (-60)');
      document.getElementById('btn-quick-tournament').textContent = this.t('开启大比');
      const commandButtons = [
        ['preach', 'btn-cmd-preach', '开坛讲道 (-30灵石)', '讲道冷却'],
        ['feast', 'btn-cmd-feast', '赐下灵宴 (-50灵石)', '灵宴冷却'],
        ['seclusion', 'btn-cmd-seclusion', '掌门闭关 (-20灵石)', '闭关冷却']
      ];
      for (const [command, id, readyText, cooldownText] of commandButtons) {
        const btn = document.getElementById(id);
        const status = this.engine.getCommandStatus(command);
        btn.textContent = this.t(status.ticksLeft > 0 ? `${cooldownText} ${status.ticksLeft}旬` : readyText);
        btn.disabled = status.ticksLeft > 0;
        btn.title = status.msg;
      }

      const stream = document.getElementById('chat-stream');
      if (!activeCh.messages.length) {
        stream.innerHTML = `<div class="chat-empty">${this.t('风平浪静，暂无人发言')}</div>`;
        return;
      }

      stream.innerHTML = activeCh.messages.map(msg => this.renderChatMessage(activeCh.id, msg)).join('');

      stream.querySelectorAll('[data-app-action]').forEach(btn => {
        btn.addEventListener('click', () => {
          this.playClick(640);
          const msgId = btn.dataset.msgId;
          const actId = btn.dataset.appAction;
          const candIdx = btn.dataset.candIdx !== undefined ? Number(btn.dataset.candIdx) : undefined;
          const rank = btn.dataset.rank;
          const res = this.engine.resolveApproval(activeCh.id, msgId, actId, { candidateIndex: candIdx, rank });
          if (res && res.ok === false && res.msg) this.toast(res.msg);
        });
      });

      stream.scrollTop = stream.scrollHeight;
    }

    renderChatMessage(chId, m) {
      if (m.type === 'system') {
        return `<div class="msg-row system-row"><div class="msg-system-pill">${escHtml(m.date)} · ${escHtml(this.t(m.text))}</div></div>`;
      }

      const initial = escHtml((this.t(m.sender) || '系').slice(0, 1));
      const avClass = m.avatarTone || '';
      const avatarHtml = m.avatarImg
        ? this.artImg(m.avatarImg, `pt-36 ${avClass}`, initial)
        : `<div class="msg-avatar ${avClass}">${initial}</div>`;

      const sceneBanner = m.image
        ? `<div class="scene-banner compact">${this.artImg(m.image, '', '图')}</div>`
        : '';

      let extra = '';
      if (m.type === 'approval' && m.approval) {
        const app = m.approval;
        const cardCls = app.resolved ? 'resolved' : (app.urgent ? 'urgent' : 'amber');
        let bodyHtml = '';

        if (app.kind === 'recruit' && app.payload && app.payload.candidates) {
          bodyHtml = `<div class="candidate-grid">` + app.payload.candidates.map((c, idx) => {
            const root = this.engine.getRoot(c.rootId);
            const con = this.engine.getConst(c.constId);
            const p1 = this.engine.getPers(c.traits[0]);
            const p2 = this.engine.getPers(c.traits[1]);
            const realm = this.engine.getRealm(c.realmIdx);
            const portraitSrc = this.engine.portraitOf(c);
            return `
              <div class="candidate-row">
                ${this.artImg(portraitSrc, 'pt-48', c.name, root.color)}
                <div class="candidate-info">
                  <div class="candidate-name-line">
                    <strong>${escHtml(c.name)}</strong>
                    <span class="badge-pill badge-gray">${escHtml(this.t(realm.name))}</span>
                    <span class="badge-pill badge-${root.color}">${escHtml(root.name)}</span>
                    <span class="badge-pill badge-${con.color}">${escHtml(con.name)}</span>
                  </div>
                  <div class="candidate-sub">
                    性格：${escHtml(p1.name)}、${escHtml(p2.name)} · 初始忠诚 ${c.loyalty} · ${escHtml(con.desc)}
                  </div>
                </div>
                <div>
                  ${c._hired
                    ? `<span class="badge-pill badge-green">已录用</span>`
                    : (app.resolved ? '' : `
                      <div style="display:flex;gap:5px">
                        <button class="btn-primary-xs" data-msg-id="${m.id}" data-app-action="hire_one" data-cand-idx="${idx}" data-rank="outer">${this.t('收为外门')}</button>
                        <button class="btn-ghost-sm" style="padding:3px 7px;font-size:11px" data-msg-id="${m.id}" data-app-action="hire_one" data-cand-idx="${idx}" data-rank="servant">${this.t('充作杂役')}</button>
                      </div>
                    `)
                  }
                </div>
              </div>
            `;
          }).join('') + `</div>`;

          if (!app.resolved) {
            bodyHtml += `<div class="oa-actions"><button class="btn-ghost-sm" data-msg-id="${m.id}" data-app-action="reject_all">结束本批招新</button></div>`;
          }
        } else if (!app.resolved) {
          bodyHtml = `<div class="oa-actions">` + app.actions.map(a => {
            const btnCls = a.style === 'danger' ? 'btn-danger-sm'
              : (a.style === 'primary' ? 'btn-primary-sm'
              : (a.style === 'amber' ? 'btn-amber-sm' : 'btn-ghost-sm'));
            return `<button class="${btnCls}" data-msg-id="${m.id}" data-app-action="${a.id}">${escHtml(this.t(a.label))}</button>`;
          }).join('') + `</div>`;
        }

        if (app.resolved) {
          bodyHtml += `<div class="oa-resolved-note">已批复：${escHtml(this.t(app.resolutionText))}</div>`;
        }

        extra = `
          <div class="oa-card ${cardCls}">
            ${sceneBanner}
            <div class="oa-card-top">
              <span class="oa-card-title">${escHtml(this.t(app.title))}</span>
              <span class="badge-pill ${app.resolved ? 'badge-gray' : (app.urgent ? 'badge-red' : 'badge-amber')}">
                ${app.resolved ? '已归档' : (app.urgent ? '加急待批' : '待掌门批示')}
              </span>
            </div>
            <div class="oa-card-desc">${escHtml(this.t(m.text))}</div>
            ${bodyHtml}
          </div>
        `;
      }

      return `
        <div class="msg-row">
          ${avatarHtml}
          <div class="msg-body">
            <div class="msg-head">
              <span class="msg-sender">${escHtml(this.t(m.sender))}</span>
              ${m.role ? `<span class="msg-role-tag">${escHtml(this.t(m.role))}</span>` : ''}
              <span class="msg-time">${escHtml(m.date)}</span>
            </div>
            ${m.type === 'approval' ? extra : `
              <div class="msg-bubble">
                ${sceneBanner}
                <div>${escHtml(this.t(m.text))}</div>
              </div>
            `}
          </div>
        </div>
      `;
    }

    // View 2: Estate (Hero Banner, KPI Goals, Buildings, Alchemy)
    renderEstate() {
      const r = this.engine.run;
      const territory = this.engine.getShopTerritory();
      const terrImg = DATA.ASSETS.territories[r.territoryId];
      const danfangLvl = this.engine.getBuildingLevel('danfang');
      const craftPct = Math.round(this.engine.getCraftChance() * 100);

      const buildingEffectLine = (b, lvl) => {
        if (b.id === 'lingtian') return `每旬 +${10 * lvl} 灵石 / +${2 * lvl} 灵草 → 下级 +${10 * (lvl + 1)} / +${2 * (lvl + 1)}`;
        if (b.id === 'danfang') return `可炼 ${lvl} 阶丹 · 成丹率+${6 * lvl}% → 下级 ${lvl + 1} 阶`;
        if (b.id === 'cangjing') return `修炼效率 +${6 * lvl}% → 下级 +${6 * (lvl + 1)}%`;
        if (b.id === 'yingxian') return `稀有率 +${15 * lvl}% · 2/4级加招新名额`;
        if (b.id === 'lianqi') return `总战力 +${4 * lvl}% → 下级 +${4 * (lvl + 1)}%`;
        if (b.id === 'huzhen') return `阵法耐久 +${25 * lvl}% · 渡劫 +${3 * lvl}%`;
        return '';
      };

      const canvas = document.getElementById('estate-canvas');
      canvas.innerHTML = `
        <div class="hero-banner">
          <img class="art-img" src="${escHtml(terrImg)}" alt="" onerror="this.remove()" />
          <div class="hero-banner-overlay">
            <div class="hero-banner-title">${escHtml(this.t(r.sectName))} · ${escHtml(this.t(territory.name))}</div>
            <div class="hero-banner-sub tabular">
              <span>第 ${this.engine.currentYear()} 年 · ${(r.tick % 12) + 1} 旬</span>
              <span>总战力 ${this.engine.getSectTotalPower()}</span>
              <span>${this.t('灵石')} ${r.stones} (${this.engine.estimateIncomePerTick() >= 0 ? '+' : ''}${this.engine.estimateIncomePerTick()}/旬)</span>
              <span>${this.t('灵草')} ${r.herbs} (+${this.engine.estimateHerbsPerTick()}/旬)</span>
            </div>
          </div>
        </div>

        <div class="panel-card">
          <div class="panel-head">
            <span class="panel-title">本年度${this.t('宗门')}KPI指标</span>
            <span class="panel-sub">达成每项即奖灵石、灵草与 +3 轮回点</span>
          </div>
          <div class="grid-3">
            ${(r.goals || []).map(g => {
              const prog = this.engine.getGoalProgress(g);
              const pct = g.done ? 100 : Math.min(100, Math.round((prog.cur / Math.max(1, prog.target)) * 100));
              return `
                <div class="trait-box" style="margin-bottom:0">
                  <div class="trait-box-head">
                    <strong>${escHtml(this.t(g.name))}</strong>
                    <span class="badge-pill ${g.done ? 'badge-green' : 'badge-blue'} tabular">${g.done ? '已达成' : `${prog.cur} / ${prog.target}`}</span>
                  </div>
                  <div class="trait-box-desc" style="margin-bottom:6px">${escHtml(this.t(g.desc))}</div>
                  <div class="bar-track" style="margin-bottom:6px"><div class="bar-fill ${g.done ? 'green' : ''}" style="width:${pct}%"></div></div>
                  <div style="font-size:11px;color:var(--text-muted)">奖励：${this.t('灵石')}+${g.rewardStones} · ${this.t('灵草')}+${g.rewardHerbs} · ${this.t('轮回点')}+${g.rewardDao}</div>
                </div>
              `;
            }).join('')}
          </div>
        </div>

        <div class="panel-card">
          <div class="panel-head">
            <span class="panel-title">${this.t('洞府')}基建</span>
            <span class="panel-sub">最高 5 级，升级立即可用</span>
          </div>
          <div class="building-grid">
            ${DATA.BUILDINGS.map(b => {
              const lvl = this.engine.getBuildingLevel(b.id);
              const cost = this.engine.getBuildingCost(b.id);
              const pips = Array.from({ length: b.maxLevel }, (_, i) => `<span class="level-pip ${i < lvl ? 'filled' : ''}"></span>`).join('');
              return `
                <div class="building-card">
                  <div>
                    <div class="building-top">
                      <div class="building-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${b.icon}</svg></div>
                      <div style="flex:1;min-width:0">
                        <div style="display:flex;justify-content:space-between;align-items:center">
                          <strong>${escHtml(this.t(b.name))}</strong>
                          <span class="badge-pill badge-subtle tabular">Lv.${lvl}/${b.maxLevel}</span>
                        </div>
                        <div class="level-pips">${pips}</div>
                      </div>
                    </div>
                    <div style="font-size:11.5px;color:var(--text-secondary);margin-top:8px">${escHtml(this.t(b.desc))}</div>
                    <div style="font-size:11px;color:var(--text-muted);margin-top:4px">${escHtml(this.t(buildingEffectLine(b, lvl)))}</div>
                  </div>
                  <button class="${cost === null ? 'btn-ghost-sm' : 'btn-primary-sm'}" data-upgrade-bld="${b.id}" ${cost === null ? 'disabled' : ''}>
                    ${cost === null ? '已满级' : `升级 (-${cost} ${this.t('灵石')})`}
                  </button>
                </div>
              `;
            }).join('')}
          </div>
        </div>

        <div class="panel-card">
          <div class="panel-head">
            <div>
              <span class="panel-title">${this.t('丹房')}炼丹</span>
              <div class="panel-sub">当前丹房 Lv.${danfangLvl} · 成丹率 ${craftPct}% · 库存${this.t('灵草')} ${r.herbs}</div>
            </div>
          </div>
          <div class="scene-banner">${this.artImg(DATA.ASSETS.scenes.alchemy, '', '丹')}</div>
          <div style="display:flex;flex-direction:column;gap:8px">
            ${DATA.PILLS.map(p => {
              const owned = r.pills[p.id] || 0;
              const locked = danfangLvl < p.reqDanfang;
              return `
                <div class="pill-row">
                  <div class="pill-row-main">
                    <div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap">
                      <strong>${escHtml(p.name)}</strong>
                      <span class="badge-pill ${locked ? 'badge-red' : 'badge-blue'}">需${p.reqDanfang}级${this.t('丹房')}</span>
                      <span class="badge-pill badge-subtle tabular">库存 ${owned}</span>
                    </div>
                    <div style="font-size:12px;color:var(--text-secondary);margin-top:3px">
                      配方：${this.t('灵草')} ${p.herbs} + ${this.t('灵石')} ${p.stones} · ${escHtml(this.t(p.desc))}
                    </div>
                  </div>
                  <div style="display:flex;gap:6px;flex-shrink:0">
                    <button class="btn-primary-sm" data-craft-pill="${p.id}" ${locked ? 'disabled' : ''}>炼制</button>
                    <button class="btn-ghost-sm" data-use-pill="${p.id}" ${owned <= 0 || p.targetMode === 'tribulation' ? 'disabled' : ''}>
                      ${p.targetMode === 'tribulation' ? '渡劫可用' : '使用'}
                    </button>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `;

      canvas.querySelectorAll('[data-upgrade-bld]').forEach(btn => {
        btn.addEventListener('click', () => {
          this.playClick(640);
          const res = this.engine.upgradeBuilding(btn.dataset.upgradeBld);
          this.toast(res.msg);
        });
      });
      canvas.querySelectorAll('[data-craft-pill]').forEach(btn => {
        btn.addEventListener('click', () => {
          this.playClick(620);
          const res = this.engine.craftPill(btn.dataset.craftPill);
          this.toast(res.msg);
        });
      });
      canvas.querySelectorAll('[data-use-pill]').forEach(btn => {
        btn.addEventListener('click', () => this.openUsePillModal(btn.dataset.usePill));
      });
    }

    openUsePillModal(pillId) {
      const pill = DATA.PILLS.find(p => p.id === pillId);
      if (!pill) return;
      const r = this.engine.run;
      const options = [];

      if (pill.targetMode === 'any') {
        options.push(`<option value="master">${this.t('掌门')} (${this.t(this.engine.getRealm(r.master.realmIdx).name)})</option>`);
      }
      for (const d of r.disciples) {
        const dr = this.engine.getRealm(d.realmIdx);
        const root = this.engine.getRoot(d.rootId);
        if (pillId === 'xisui' && root.rarity === '绝世') continue;
        if (pillId === 'zhuji' && dr.tier > 2) continue;
        if (pillId === 'jiejin' && dr.tier > 3) continue;
        options.push(`<option value="${d.id}">${escHtml(d.name)} · ${this.t(dr.name)} · ${root.name}</option>`);
      }

      this.customModalOpen = true;
      const backdrop = document.getElementById('modal-backdrop');
      const card = document.getElementById('modal-card');
      backdrop.classList.remove('hidden');
      card.innerHTML = `
        <div class="modal-head">
          <span class="modal-title">赐服「${escHtml(pill.name)}」</span>
          <span class="badge-pill badge-blue">库存 ${r.pills[pillId] || 0}</span>
        </div>
        <div style="font-size:12.5px;color:var(--text-secondary);margin-bottom:12px">${escHtml(this.t(pill.desc))}</div>
        ${options.length === 0
          ? `<div style="padding:12px;background:var(--bg-subtle);border-radius:8px;margin-bottom:14px;font-size:12.5px">当前暂无符合适用条件的服用对象。</div>`
          : `<select id="pill-target-select" class="search-input" style="margin-bottom:14px">${options.join('')}</select>`
        }
        <div style="display:flex;gap:8px;justify-content:flex-end">
          <button class="btn-ghost-sm" id="btn-pill-cancel">取消</button>
          <button class="btn-primary-sm" id="btn-pill-confirm" ${options.length === 0 ? 'disabled' : ''}>确认服用</button>
        </div>
      `;
      document.getElementById('btn-pill-cancel').addEventListener('click', () => {
        this.customModalOpen = false;
        backdrop.classList.add('hidden');
      });
      const confirmBtn = document.getElementById('btn-pill-confirm');
      if (confirmBtn && options.length > 0) {
        confirmBtn.addEventListener('click', () => {
          const targetId = document.getElementById('pill-target-select').value;
          const res = this.engine.usePill(pillId, targetId);
          this.customModalOpen = false;
          backdrop.classList.add('hidden');
          this.toast(res.msg);
        });
      }
    }

    // View 3: Directory
    renderDirectory() {
      const r = this.engine.run;
      let list = r.disciples.slice();

      if (this.dirRankFilter !== 'all') {
        list = list.filter(d => d.rank === this.dirRankFilter);
      }
      if (this.dirSearch) {
        const q = this.dirSearch.toLowerCase();
        list = list.filter(d => {
          const root = this.engine.getRoot(d.rootId).name;
          const con = this.engine.getConst(d.constId).name;
          const p1 = this.engine.getPers(d.traits[0]).name;
          const p2 = this.engine.getPers(d.traits[1]).name;
          return (d.name + root + con + p1 + p2).toLowerCase().includes(q);
        });
      }

      list.sort((a, b) => DATA.RANKS[b.rank].order - DATA.RANKS[a.rank].order || this.engine.getDisciplePower(b) - this.engine.getDisciplePower(a));

      if (!this.selectedDiscipleId || !r.disciples.some(d => d.id === this.selectedDiscipleId)) {
        this.selectedDiscipleId = list[0] ? list[0].id : (r.disciples[0] ? r.disciples[0].id : null);
      }

      const listEl = document.getElementById('disciple-list');
      if (!list.length) {
        listEl.innerHTML = `<div style="padding:20px;text-align:center;color:var(--text-muted);font-size:12.5px">暂无符合条件的门下弟子</div>`;
      } else {
        listEl.innerHTML = list.map(d => {
          const rk = DATA.RANKS[d.rank];
          const realm = this.engine.getRealm(d.realmIdx);
          const con = this.engine.getConst(d.constId);
          const root = this.engine.getRoot(d.rootId);
          return `
            <button class="disciple-row-card ${d.id === this.selectedDiscipleId ? 'active' : ''}" data-did="${d.id}">
              <div style="display:flex;align-items:center;gap:9px">
                ${this.artImg(this.engine.portraitOf(d), 'pt-36', d.name, root.color)}
                <div style="flex:1;min-width:0">
                  <div class="d-row-top">
                    <span class="d-row-name">${escHtml(d.name)}</span>
                    <span class="badge-pill badge-${rk.badge}">${escHtml(this.t(d.elderRole ? DATA.ELDER_ROLES[d.elderRole].name : rk.name))}</span>
                  </div>
                  <div class="d-row-sub">
                    <span>${escHtml(this.t(realm.name))} · ${escHtml(con.name)}</span>
                    <span class="tabular">忠${d.loyalty} / 战${this.engine.getDisciplePower(d)}</span>
                  </div>
                </div>
              </div>
            </button>
          `;
        }).join('');

        listEl.querySelectorAll('.disciple-row-card').forEach(btn => {
          btn.addEventListener('click', () => {
            this.playClick(500);
            this.selectedDiscipleId = btn.dataset.did;
            this.renderDirectory();
          });
        });
      }

      this.renderDiscipleInspector();
    }

    renderDiscipleInspector() {
      const pane = document.getElementById('disciple-inspector');
      const d = this.engine.run.disciples.find(x => x.id === this.selectedDiscipleId);
      if (!d) {
        pane.innerHTML = `<div class="panel-card" style="text-align:center;padding:40px;color:var(--text-muted)">暂无弟子档案，请在「山门招新」录用新人。</div>`;
        return;
      }

      const rk = DATA.RANKS[d.rank];
      const realm = this.engine.getRealm(d.realmIdx);
      const root = this.engine.getRoot(d.rootId);
      const con = this.engine.getConst(d.constId);
      const p1 = this.engine.getPers(d.traits[0]);
      const p2 = this.engine.getPers(d.traits[1]);
      const partner = d.partnerId ? this.engine.run.disciples.find(x => x.id === d.partnerId) : null;
      const expPct = Math.min(100, Math.round((d.exp / realm.reqExp) * 100));
      const onExp = d.job === 'expedition';

      pane.innerHTML = `
        <div class="profile-hero">
          <div class="profile-left">
            ${this.artImg(this.engine.portraitOf(d), 'pt-96', d.name, root.color)}
            <div>
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
                <h2 style="font-size:18px;font-weight:700">${escHtml(d.name)}</h2>
                <span class="badge-pill badge-${rk.badge}">${escHtml(this.t(d.elderRole ? DATA.ELDER_ROLES[d.elderRole].name : rk.name))}</span>
                <span class="badge-pill badge-blue">${escHtml(this.t(realm.name))}</span>
                ${onExp ? `<span class="badge-pill badge-amber">${this.t('秘境探险中')}</span>` : ''}
                ${d.awakened ? '<span class="badge-pill badge-amber">已觉醒逆袭</span>' : ''}
                ${partner ? `<span class="badge-pill badge-purple">${this.t('道侣')}：${escHtml(partner.name)}</span>` : ''}
              </div>
              <div style="font-size:12px;color:var(--text-muted);margin-top:6px">
                骨龄 ${d.age} / ${this.engine.getDiscipleMaxAge(d)} 岁 · 近期动态：${escHtml(this.t(d.lastNote))}
              </div>
            </div>
          </div>
          <div style="display:flex;gap:7px">
            <button class="btn-primary-sm" id="btn-ins-reward">赏赐 (-25灵石)</button>
            <button class="btn-danger-sm" id="btn-ins-expel">逐出宗门</button>
          </div>
        </div>

        <div class="metric-grid">
          <div class="metric-box">
            <div class="metric-label">个人战力</div>
            <div class="metric-value tabular">${this.engine.getDisciplePower(d)}</div>
          </div>
          <div class="metric-box">
            <div class="metric-label">宗门忠诚度</div>
            <div class="metric-value tabular" style="color:${d.loyalty < 35 ? 'var(--red)' : 'var(--green)'}">${d.loyalty} / 100</div>
          </div>
          <div class="metric-box">
            <div class="metric-label">野心指数</div>
            <div class="metric-value tabular" style="color:${d.ambition >= 65 ? 'var(--red)' : 'var(--text-primary)'}">${d.ambition} / 100</div>
          </div>
          <div class="metric-box">
            <div class="metric-label">${this.t('修为')}进度</div>
            <div class="metric-value tabular">${expPct}%</div>
          </div>
        </div>

        <div class="grid-2">
          <div class="panel-card">
            <div class="panel-head"><span class="panel-title">灵根与特殊体质</span></div>
            <div class="trait-box">
              <div class="trait-box-head">
                <strong>${escHtml(root.name)}</strong>
                <span class="badge-pill badge-${root.color}">${root.rarity} · 修炼×${root.cultMult}</span>
              </div>
              <div class="trait-box-desc">${escHtml(root.desc)}</div>
            </div>
            <div class="trait-box">
              <div class="trait-box-head">
                <strong>${escHtml(con.name)}</strong>
                <span class="badge-pill badge-${con.color}">${con.rarity}</span>
              </div>
              <div class="trait-box-desc">${escHtml(con.desc)}</div>
            </div>
            <div class="panel-head" style="margin-top:12px"><span class="panel-title">性格词条（决定私下行为）</span></div>
            ${[p1, p2].map(p => `
              <div class="trait-box">
                <div class="trait-box-head">
                  <strong>${escHtml(p.name)}</strong>
                  <span class="badge-pill badge-${p.color}">性格</span>
                </div>
                <div class="trait-box-desc">${escHtml(this.t(p.desc))}</div>
              </div>
            `).join('')}
          </div>

          <div class="panel-card">
            <div class="panel-head"><span class="panel-title">职级任免与日常分工</span></div>
            <div style="margin-bottom:14px">
              <div style="font-size:12px;color:var(--text-muted);margin-bottom:6px">日常岗位分工：</div>
              <div style="display:flex;gap:6px;flex-wrap:wrap">
                <button class="${d.job === 'cultivate' ? 'btn-primary-sm' : 'btn-ghost-sm'}" data-set-job="cultivate" ${onExp ? 'disabled' : ''}>闭关修炼</button>
                <button class="${d.job === 'mining' ? 'btn-primary-sm' : 'btn-ghost-sm'}" data-set-job="mining" ${onExp ? 'disabled' : ''}>${this.t('后山挖矿')} (+灵石)</button>
                <button class="${onExp ? 'btn-primary-sm' : 'btn-ghost-sm'}" id="btn-ins-goto-dungeon">${this.t('派往秘境')}</button>
              </div>
            </div>

            <div style="margin-bottom:14px">
              <div style="font-size:12px;color:var(--text-muted);margin-bottom:6px">调整宗门职级（影响资源分配权重）：</div>
              <div style="display:flex;gap:6px;flex-wrap:wrap">
                ${['servant', 'outer', 'inner', 'true'].map(rkId => `
                  <button class="${d.rank === rkId ? 'btn-primary-sm' : 'btn-ghost-sm'}" data-set-rank="${rkId}">${this.t(DATA.RANKS[rkId].name)}</button>
                `).join('')}
              </div>
            </div>

            <div>
              <div style="font-size:12px;color:var(--text-muted);margin-bottom:6px">任命三大长老席位（赋予全宗光环）：</div>
              <div style="display:flex;flex-direction:column;gap:6px">
                ${Object.values(DATA.ELDER_ROLES).map(er => `
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:7px 9px;background:var(--bg-subtle);border-radius:7px;border:1px solid var(--border-color)">
                    <div style="font-size:12px">
                      <strong>${this.t(er.name)}</strong>
                      <div style="color:var(--text-muted);font-size:11px">${escHtml(this.t(er.desc))}</div>
                    </div>
                    <button class="${d.rank === 'elder' && d.elderRole === er.id ? 'btn-primary-sm' : 'btn-ghost-sm'}" data-set-elder="${er.id}">
                      ${d.rank === 'elder' && d.elderRole === er.id ? '现任' : '任命'}
                    </button>
                  </div>
                `).join('')}
              </div>
            </div>
          </div>
        </div>
      `;

      document.getElementById('btn-ins-reward').addEventListener('click', () => {
        if (!this.engine.rewardDisciple(d.id)) this.toast('灵石不足 25');
        else this.playClick(620);
      });
      document.getElementById('btn-ins-expel').addEventListener('click', () => {
        this.engine.expelDisciple(d.id);
        this.toast(`${d.name} 已被逐出宗门`);
      });
      document.getElementById('btn-ins-goto-dungeon').addEventListener('click', () => {
        this.switchTab('dungeon');
      });
      pane.querySelectorAll('[data-set-job]').forEach(btn => {
        btn.addEventListener('click', () => this.engine.setDiscipleJob(d.id, btn.dataset.setJob));
      });
      pane.querySelectorAll('[data-set-rank]').forEach(btn => {
        btn.addEventListener('click', () => {
          const res = this.engine.setDiscipleRank(d.id, btn.dataset.setRank);
          if (!res.ok) this.toast(res.msg);
        });
      });
      pane.querySelectorAll('[data-set-elder]').forEach(btn => {
        btn.addEventListener('click', () => {
          const res = this.engine.setDiscipleRank(d.id, 'elder', btn.dataset.setElder);
          if (!res.ok) this.toast(res.msg);
        });
      });
    }

    // View 4: Dungeons (Expeditions)
    renderDungeon() {
      const r = this.engine.run;
      const masterTier = this.engine.getRealm(r.master.realmIdx).tier;
      const freeCount = r.disciples.filter(d => d.job !== 'expedition').length;

      const canvas = document.getElementById('dungeon-canvas');
      canvas.innerHTML = `
        <div class="panel-card">
          <div class="panel-head">
            <span class="panel-title">进行中的${this.t('秘境')}远征</span>
            <span class="panel-sub">当前空闲可派弟子：${freeCount} 人</span>
          </div>
          ${r.expeditions.length === 0
            ? `<div style="font-size:12.5px;color:var(--text-muted)">暂无外派队伍，可从下方挑选秘境组队出发。</div>`
            : `<div style="display:flex;flex-direction:column;gap:10px">
                ${r.expeditions.map(exp => {
                  const pct = Math.round(((exp.totalTicks - exp.ticksLeft) / Math.max(1, exp.totalTicks)) * 100);
                  const mems = exp.memberIds.map(id => r.disciples.find(d => d.id === id)).filter(Boolean);
                  return `
                    <div class="trait-box" style="margin-bottom:0">
                      <div class="trait-box-head">
                        <div style="display:flex;align-items:center;gap:8px">
                          <strong>${escHtml(exp.dungeonName)}</strong>
                          <div style="display:flex;gap:4px">
                            ${mems.map(m => this.artImg(this.engine.portraitOf(m), 'pt-28', m.name)).join('')}
                          </div>
                          <span style="font-size:12px;color:var(--text-secondary)">${mems.map(m => m.name).join('、')}</span>
                        </div>
                        <span class="badge-pill badge-amber tabular">剩余 ${exp.ticksLeft} 旬</span>
                      </div>
                      <div class="bar-track" style="margin-top:6px"><div class="bar-fill green" style="width:${pct}%"></div></div>
                    </div>
                  `;
                }).join('')}
              </div>`
          }
        </div>

        <div class="dungeon-grid">
          ${DATA.DUNGEONS.map(dg => {
            const locked = masterTier < dg.minTier;
            const img = DATA.ASSETS.dungeons[dg.id];
            const dangerPct = Math.round(dg.danger * 100);
            return `
              <div class="dungeon-card">
                <div class="dungeon-img-wrap">
                  ${this.artImg(img, '', dg.name)}
                </div>
                <div class="dungeon-body">
                  <div>
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:4px">
                      <strong style="font-size:14.5px">${escHtml(dg.name)}</strong>
                      ${locked
                        ? `<span class="badge-pill badge-red">需${this.t('掌门')}Tier ${dg.minTier}</span>`
                        : `<span class="badge-pill badge-amber tabular">危险 ${dangerPct}%</span>`
                      }
                    </div>
                    <div style="font-size:12px;color:var(--text-secondary);margin-bottom:8px">${escHtml(this.t(dg.desc))}</div>
                    <div style="display:flex;flex-wrap:wrap;gap:5px;font-size:11px">
                      <span class="badge-pill badge-subtle tabular">推荐战力 ${dg.reqPower}</span>
                      <span class="badge-pill badge-subtle tabular">耗时 ${dg.ticks} 旬</span>
                      <span class="badge-pill badge-blue tabular">${this.t('灵石')} ${dg.stonesMin}~${dg.stonesMax}</span>
                      ${dg.herbsMax > 0 ? `<span class="badge-pill badge-green tabular">${this.t('灵草')} ${dg.herbsMin}~${dg.herbsMax}</span>` : ''}
                    </div>
                  </div>
                  <button class="btn-primary-sm" data-dispatch-dg="${dg.id}" ${locked ? 'disabled' : ''}>组队派遣</button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `;

      canvas.querySelectorAll('[data-dispatch-dg]').forEach(btn => {
        btn.addEventListener('click', () => this.openDispatchModal(btn.dataset.dispatchDg));
      });
    }

    openDispatchModal(dungeonId) {
      const dg = DATA.DUNGEONS.find(d => d.id === dungeonId);
      if (!dg) return;
      const free = this.engine.run.disciples.filter(d => d.job !== 'expedition' && d.job !== 'marching' && d.job !== 'spy' && !(d.injuryTicks > 0));

      this.customModalOpen = true;
      const backdrop = document.getElementById('modal-backdrop');
      const card = document.getElementById('modal-card');
      backdrop.classList.remove('hidden');

      card.innerHTML = `
        <div class="modal-head">
          <span class="modal-title">派遣探索「${escHtml(dg.name)}」</span>
          <span class="badge-pill badge-subtle tabular">推荐战力 ${dg.reqPower}</span>
        </div>
        <div class="scene-banner compact">${this.artImg(DATA.ASSETS.dungeons[dg.id], '', dg.name)}</div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;font-size:12.5px">
          <span>勾选 1~3 名空闲弟子组成远征队：</span>
          <span id="dg-team-estimate" class="badge-pill badge-gray tabular">已选 0/3 · 战力 0</span>
        </div>
        <div style="max-height:240px;overflow-y:auto;display:flex;flex-direction:column;gap:6px;margin-bottom:14px">
          ${free.length === 0
            ? `<div style="padding:18px;text-align:center;color:var(--text-muted)">暂无空闲弟子可派遣</div>`
            : free.map(d => {
                const pwr = this.engine.getDisciplePower(d);
                return `
                  <label style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 10px;background:var(--bg-subtle);border:1px solid var(--border-color);border-radius:8px;cursor:pointer">
                    <div style="display:flex;align-items:center;gap:8px">
                      <input type="checkbox" class="dg-member-cb" value="${d.id}" data-pwr="${pwr}" />
                      ${this.artImg(this.engine.portraitOf(d), 'pt-28', d.name)}
                      <span><strong>${escHtml(d.name)}</strong> · ${escHtml(this.t(this.engine.getRealm(d.realmIdx).name))}</span>
                    </div>
                    <div style="display:flex;align-items:center;gap:8px">
                      <span class="badge-pill badge-subtle tabular dg-member-risk" data-risk-for="${d.id}">折损 —</span>
                      <span class="tabular" style="font-size:12px">战力 ${pwr}</span>
                    </div>
                  </label>
                `;
              }).join('')
          }
        </div>
        <div style="display:flex;gap:8px;justify-content:flex-end">
          <button class="btn-ghost-sm" id="btn-dg-cancel">取消</button>
          <button class="btn-primary-sm" id="btn-dg-confirm" disabled>确认出发</button>
        </div>
      `;

      const updateEst = () => {
        const checked = [...card.querySelectorAll('.dg-member-cb:checked')];
        if (checked.length > 3) {
          checked[checked.length - 1].checked = false;
          this.toast('最多选择 3 名弟子');
          return updateEst();
        }
        const total = checked.reduce((s, cb) => s + Number(cb.dataset.pwr), 0);
        const ids = checked.map(cb => cb.value);
        const risk = this.engine.getExpeditionRisk(dungeonId, ids);
        const ratio = dg.reqPower > 0 ? total / dg.reqPower : 1;
        const estEl = document.getElementById('dg-team-estimate');
        let label = '未选人';
        let cls = 'badge-gray';
        if (checked.length > 0 && risk) {
          const wipe = risk.wipeChance;
          if (wipe < 0.03) { label = '稳妥'; cls = 'badge-green'; }
          else if (wipe < 0.12) { label = '有风险'; cls = 'badge-amber'; }
          else { label = '九死一生'; cls = 'badge-red'; }
        } else if (checked.length > 0) {
          if (ratio >= 1.2) { label = '稳妥'; cls = 'badge-green'; }
          else if (ratio >= 0.8) { label = '有风险'; cls = 'badge-amber'; }
          else { label = '九死一生'; cls = 'badge-red'; }
        }
        estEl.className = `badge-pill ${cls} tabular`;
        estEl.textContent = checked.length > 0 && risk
          ? `已选 ${checked.length}/3 · 战力 ${total} · 全灭风险 ${risk.wipePct}% · ${label}`
          : `已选 ${checked.length}/3 · 战力 ${total} · ${label}`;
        card.querySelectorAll('.dg-member-risk').forEach(el => {
          const mRisk = risk && risk.members.find(m => m.id === el.dataset.riskFor);
          if (!mRisk) {
            el.className = 'badge-pill badge-subtle tabular dg-member-risk';
            el.textContent = '折损 —';
            return;
          }
          el.className = `badge-pill tabular dg-member-risk ${mRisk.pct >= 35 ? 'badge-red' : (mRisk.pct >= 15 ? 'badge-amber' : 'badge-green')}`;
          el.textContent = `折损 ${mRisk.pct}%`;
        });
        document.getElementById('btn-dg-confirm').disabled = checked.length === 0;
      };

      card.querySelectorAll('.dg-member-cb').forEach(cb => cb.addEventListener('change', updateEst));
      document.getElementById('btn-dg-cancel').addEventListener('click', () => {
        this.customModalOpen = false;
        backdrop.classList.add('hidden');
      });
      document.getElementById('btn-dg-confirm').addEventListener('click', () => {
        const ids = [...card.querySelectorAll('.dg-member-cb:checked')].map(cb => cb.value);
        const res = this.engine.dispatchExpedition(dungeonId, ids);
        this.customModalOpen = false;
        backdrop.classList.add('hidden');
        this.toast(res.msg);
      });
    }

    // View 5: Sect Affairs
    renderAffairs() {
      const r = this.engine.run;
      const m = r.master;
      const mr = this.engine.getRealm(m.realmIdx);
      const nextR = DATA.REALMS[m.realmIdx + 1];
      const expPct = Math.min(100, Math.round((m.exp / mr.reqExp) * 100));
      const canBreak = m.exp >= mr.reqExp && r.stones >= mr.breakCost && nextR;
      const seclusionStatus = this.engine.getCommandStatus('seclusion');
      const mRoot = this.engine.getShopRoot();
      const mConst = this.engine.getShopConst();
      const territory = this.engine.getShopTerritory();

      const canvas = document.getElementById('affairs-canvas');
      canvas.innerHTML = `
        <div class="grid-2">
          <div class="panel-card">
            <div class="panel-head">
              <div style="display:flex;align-items:center;gap:10px">
                ${this.artImg(DATA.ASSETS.master, 'pt-48', '掌')}
                <div>
                  <div class="panel-title">${this.t('掌门修为与个人突破')}</div>
                  <div class="panel-sub">${escHtml(mRoot.name)} · ${escHtml(mConst.name)} · 骨龄 ${m.age}/${this.engine.getMasterMaxAge()}</div>
                </div>
              </div>
              <span class="badge-pill badge-blue">${this.t(mr.name)}</span>
            </div>
            <div class="metric-grid" style="grid-template-columns:repeat(3,1fr);margin-bottom:12px">
              <div class="metric-box">
                <div class="metric-label">掌门战力</div>
                <div class="metric-value tabular">${this.engine.getMasterPower()}</div>
              </div>
              <div class="metric-box">
                <div class="metric-label">当前${this.t('修为')}</div>
                <div class="metric-value tabular">${m.exp} / ${mr.reqExp}</div>
              </div>
              <div class="metric-box">
                <div class="metric-label">破境消耗</div>
                <div class="metric-value tabular">${mr.breakCost}</div>
              </div>
            </div>
            <div class="bar-track" style="margin-bottom:12px">
              <div class="bar-fill green" style="width:${expPct}%"></div>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <button class="btn-ghost-sm" id="btn-aff-cult" ${seclusionStatus.ticksLeft > 0 ? 'disabled' : ''} title="${escHtml(seclusionStatus.msg)}">${seclusionStatus.ticksLeft > 0 ? `闭关冷却 ${seclusionStatus.ticksLeft}旬` : `${this.t('掌门闭关')} (-20灵石)`}</button>
              <button class="btn-primary-sm" id="btn-aff-break" ${canBreak ? '' : 'disabled'}>
                ${nextR ? `突破至【${this.t(nextR.name)}】(-${mr.breakCost}灵石)` : '已臻化境'}
              </button>
            </div>
          </div>

          <div class="panel-card">
            <div class="panel-head">
              <div>
                <div class="panel-title">${this.t('掌门私留')}与宗门资源分配</div>
                <div class="panel-sub">权衡“独修镇压一切”与“藏富于门下”</div>
              </div>
              <span class="badge-pill ${r.greedRatio >= 60 ? 'badge-red' : (r.greedRatio <= 25 ? 'badge-green' : 'badge-blue')} tabular">私留 ${r.greedRatio}%</span>
            </div>
            <input type="range" class="greed-slider" id="greed-slider" min="10" max="80" step="5" value="${r.greedRatio}" />
            <div style="display:flex;justify-content:space-between;font-size:11.5px;color:var(--text-muted);margin-bottom:10px">
              <span>10% 仁德明君（弟子快、忠高）</span>
              <span>35% 均衡</span>
              <span>80% 独修暴君（自身狂飙、弟子易叛）</span>
            </div>
            <div style="background:var(--bg-subtle);border:1px solid var(--border-color);border-radius:8px;padding:9px 11px;font-size:12px;color:var(--text-secondary)">
              当前驻地：<strong>${this.t(territory.name)}</strong>（每旬基础产出 ${territory.mineYield} 灵石）·
              护山大阵耐久：<strong class="tabular">${r.arrayHp}/${r.arrayMaxHp}</strong> ·
              底牌：<strong>九霄神雷符 × ${r.talismans}</strong>
            </div>
          </div>
        </div>

        <div class="grid-2">
          <div class="panel-card">
            <div class="panel-head">
              <span class="panel-title">${this.t('宗门组织与大比')}</span>
              <div style="display:flex;gap:6px">
                <button class="btn-primary-sm" id="btn-aff-tourney">${this.t('立即开启大比')}</button>
              </div>
            </div>
            <table class="oa-table">
              <thead><tr><th>职位</th><th>在岗人数</th><th>核心作用</th></tr></thead>
              <tbody>
                <tr><td>${this.t('长老')} (限3)</td><td class="tabular">${r.disciples.filter(d => d.rank === 'elder').length} / 3</td><td>提供执法/炼丹/传功光环</td></tr>
                <tr><td>${this.t('真传')} (限3)</td><td class="tabular">${r.disciples.filter(d => d.rank === 'true').length} / 3</td><td>宗门继承人候选，高资源倾斜</td></tr>
                <tr><td>${this.t('内门')}/${this.t('外门')}</td><td class="tabular">${r.disciples.filter(d => d.rank === 'inner' || d.rank === 'outer').length}</td><td>中坚战力与探险主力</td></tr>
                <tr><td>${this.t('杂役')}</td><td class="tabular">${r.disciples.filter(d => d.rank === 'servant').length}</td><td>专职后山挖矿创收</td></tr>
              </tbody>
            </table>
          </div>

          <div class="panel-card">
            <div class="panel-head">
              <span class="panel-title">镇宗宝库（怀璧其罪之源）</span>
              <span class="panel-sub">宝物加成总战力，也会提高曝光度</span>
            </div>
            ${r.treasures.length === 0
              ? `<div style="padding:20px;text-align:center;color:var(--text-muted);font-size:12.5px">暂未收录镇宗异宝，可多派队伍前往「秘境」探险寻宝。</div>`
              : r.treasures.map(t => `
                <div class="trait-box">
                  <div class="trait-box-head">
                    <strong>${escHtml(t.name)}</strong>
                    <span class="badge-pill badge-amber">战力+${t.power} · 曝光+${t.exposure}</span>
                  </div>
                  <div class="trait-box-desc">${escHtml(t.desc)}</div>
                </div>
              `).join('')
            }
          </div>
        </div>
      `;

      document.getElementById('btn-aff-cult').addEventListener('click', () => {
        const status = this.engine.getCommandStatus('seclusion');
        if (!status.ok) this.toast(status.msg);
        else if (!this.engine.masterCultivate()) this.toast('闭关未能执行');
      });
      document.getElementById('btn-aff-break').addEventListener('click', () => {
        const res = this.engine.masterBreakthrough();
        this.toast(res.msg);
      });
      document.getElementById('greed-slider').addEventListener('input', e => {
        this.engine.setGreedRatio(e.target.value);
      });
      document.getElementById('btn-aff-tourney').addEventListener('click', () => {
        const res = this.engine.startTournament('normal');
        if (!res.ok) this.toast(res.msg);
      });
    }

    // View 6: External World
    renderWorld() {
      const r = this.engine.run;
      const myPower = this.engine.getSectTotalPower();
      const overlord = r.overlordId ? r.sects.find(s => s.id === r.overlordId) : null;

      const canvas = document.getElementById('world-canvas');
      canvas.innerHTML = `
        <div class="grid-2">
          <div class="panel-card">
            <div class="panel-head">
              <span class="panel-title">声望与${this.t('曝光度')}</span>
              <span class="badge-pill ${r.exposure >= 45 ? 'badge-red' : 'badge-amber'} tabular">${r.exposure}%</span>
            </div>
            <div class="bar-track" style="margin-bottom:8px">
              <div class="bar-fill ${r.exposure >= 45 ? 'red' : 'amber'}" style="width:${r.exposure}%"></div>
            </div>
            <div style="font-size:12px;color:var(--text-secondary)">
              怀璧其罪：坐拥极品灵矿、荒古圣体或镇宗重宝会显著拉高曝光度，曝光度越高越容易引来周边强宗上门索贡或逼降。
            </div>
          </div>

          <div class="panel-card">
            <div class="panel-head">
              <span class="panel-title">宗门外交身份</span>
              <span class="badge-pill ${overlord ? 'badge-amber' : 'badge-green'}">${overlord ? this.t(`附属·${overlord.name}`) : '独立自主'}</span>
            </div>
            ${overlord ? `
              <div style="font-size:12.5px;color:var(--text-secondary);margin-bottom:10px">
                当前依附于「${escHtml(overlord.name)}」（战力 ${overlord.power}），每旬自动上交25%灵石，其余势力不敢轻犯。
              </div>
              <button class="btn-danger-sm" id="btn-rebel-overlord">卧薪尝胆·反水背刺旧主！</button>
            ` : `
              <div style="font-size:12.5px;color:var(--text-secondary)">
                当前为独立宗门。我宗总战力 <strong class="tabular">${myPower}</strong>；当你战力达到弱小邻宗的 1.25 倍以上时，可直接发函逼迫对方称臣上贡！
              </div>
            `}
          </div>
        </div>

        <div class="panel-card">
          <div class="panel-head">
            <span class="panel-title">青州修仙势力榜</span>
            <span class="panel-sub">弱肉强食，可送礼交好、逼降收编或主动攻伐</span>
          </div>
          <table class="oa-table">
            <thead>
              <tr><th>宗门名称</th><th>派系</th><th>综合战力</th><th>关系</th><th>好感度</th><th>外交操作</th></tr>
            </thead>
            <tbody>
              ${r.sects.map(s => {
                const relBadge = s.relation === 'overlord' ? '<span class="badge-pill badge-red">宗主国</span>'
                  : (s.relation === 'vassal' ? '<span class="badge-pill badge-green">我方附属</span>'
                  : '<span class="badge-pill badge-gray">独立</span>');
                return `
                  <tr>
                    <td>
                      <div style="display:flex;align-items:center;gap:10px">
                        ${this.artImg(DATA.ASSETS.sects[s.id], 'pt-36', s.name)}
                        <div>
                          <strong>${escHtml(s.name)}</strong>
                          <div style="font-size:11px;color:var(--text-muted)">${escHtml(s.desc)}</div>
                        </div>
                      </div>
                    </td>
                    <td>${escHtml(s.style)}</td>
                    <td class="tabular"><strong>${s.power}</strong></td>
                    <td>${relBadge}</td>
                    <td class="tabular">${s.attitude}</td>
                    <td>
                      <div style="display:flex;gap:5px;flex-wrap:wrap">
                        <button class="btn-ghost-sm" data-dip="${s.id}" data-act="gift">送礼(-80)</button>
                        ${s.relation === 'neutral' ? `
                          <button class="btn-amber-sm" data-dip="${s.id}" data-act="demand_vassal">逼降收编</button>
                          <button class="btn-danger-sm" data-dip="${s.id}" data-act="attack">出兵攻伐</button>
                        ` : ''}
                      </div>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>

        <div class="panel-card">
          <div class="panel-head">
            <span class="panel-title">在逃叛徒追缉名单（三十年河东预警）</span>
            <span class="panel-sub">${r.fugitives.length} 人潜逃中</span>
          </div>
          ${r.fugitives.length === 0
            ? `<div style="font-size:12.5px;color:var(--text-muted)">目前宗门安稳，暂无叛逃在外的弟子。</div>`
            : `<table class="oa-table">
                <thead><tr><th>叛徒</th><th>投靠势力</th><th>当前估算战力</th><th>预计杀回倒计时</th><th>叛逃原因</th></tr></thead>
                <tbody>
                  ${r.fugitives.map(f => `
                    <tr>
                      <td><strong>${escHtml(f.name)}</strong></td>
                      <td>${escHtml(f.patronName)}</td>
                      <td class="tabular" style="color:var(--red)">${f.power}</td>
                      <td class="tabular">${f.countdown} 旬后</td>
                      <td>${escHtml(f.reason)}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>`
          }
        </div>
      `;

      const reb = document.getElementById('btn-rebel-overlord');
      if (reb && overlord) {
        reb.addEventListener('click', () => this.engine.diplomacyAction(overlord.id, 'rebel'));
      }
      canvas.querySelectorAll('[data-dip]').forEach(btn => {
        btn.addEventListener('click', () => {
          const res = this.engine.diplomacyAction(btn.dataset.dip, btn.dataset.act);
          if (res && !res.ok) this.toast(res.msg);
        });
      });
    }

    // View 7: Reincarnation Hall
    renderReincarnation() {
      const meta = this.engine.meta;
      const r = this.engine.run;
      const preview = this.engine.previewDaoPoints();

      const renderShopCat = (title, catKey, list, selectedId) => `
        <div class="panel-card">
          <div class="panel-head">
            <span class="panel-title">${title}</span>
            <span class="panel-sub">已解锁可直接免费切换装配，下一世生效</span>
          </div>
          <div class="shop-grid">
            ${list.map(item => {
              const unlocked = meta.unlockedPerks[catKey].includes(item.id);
              const selected = selectedId === item.id;
              return `
                <div class="shop-item ${selected ? 'selected' : ''}">
                  <div>
                    <div class="shop-item-top">
                      <span class="shop-item-name">${escHtml(this.t(item.name))}</span>
                      <span class="badge-pill ${unlocked ? 'badge-green' : 'badge-amber'}">${unlocked ? (selected ? '已装配' : '已拥有') : `${item.cost} 点`}</span>
                    </div>
                    <div class="shop-item-desc" style="margin-top:5px">${escHtml(this.t(item.desc))}</div>
                  </div>
                  <button class="${selected ? 'btn-primary-sm' : 'btn-ghost-sm'}" data-shop-cat="${catKey}" data-shop-id="${item.id}">
                    ${selected ? '当前装配' : (unlocked ? '点击装配' : `解锁 (${item.cost}点)`)}
                  </button>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `;

      const canvas = document.getElementById('reincarnation-canvas');
      canvas.innerHTML = `
        <div class="scene-banner">${this.artImg(DATA.ASSETS.scenes.reincarnation, '', '轮')}</div>
        <div class="panel-card" style="display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap">
          <div>
            <div class="panel-title">轮回道果台 · 可用${this.t('轮回点')}：<span style="color:var(--accent)" class="tabular">${meta.daoPoints}</span></div>
            <div class="panel-sub" style="margin-top:3px">本世（第${r.lifeNumber}世）当前结算预计可获 <strong class="tabular">+${preview}</strong> 轮回点</div>
          </div>
          <button class="btn-danger-sm" id="btn-voluntary-reincarnate">${this.t('主动兵解重修')}（立刻结算并开启下一世配置）</button>
        </div>

        ${renderShopCat('一、转生掌门灵根', 'roots', DATA.SHOP_ROOTS, meta.selectedSetup.root)}
        ${renderShopCat('二、转生掌门体质', 'constitutions', DATA.SHOP_CONSTITUTIONS, meta.selectedSetup.constitution)}
        ${renderShopCat('三、开局宗门地盘与灵矿', 'territories', DATA.SHOP_TERRITORIES, meta.selectedSetup.territory)}
        ${renderShopCat('四、前世传家底牌', 'heirlooms', DATA.SHOP_HEIRLOOMS, meta.selectedSetup.heirloom)}

        <div class="panel-card">
          <div class="panel-head"><span class="panel-title">历代轮回档案</span></div>
          ${meta.history.length === 0
            ? `<div style="font-size:12.5px;color:var(--text-muted)">尚无前世履历，这是你的第一世。</div>`
            : `<table class="oa-table">
                <thead><tr><th>世数</th><th>宗门</th><th>巅峰境界</th><th>巅峰战力</th><th>收编附属</th><th>获轮回点</th><th>结局</th></tr></thead>
                <tbody>
                  ${meta.history.map(h => `
                    <tr>
                      <td>第${h.lifeNumber}世</td>
                      <td>${escHtml(h.sectName)}</td>
                      <td>${escHtml(h.peakRealm)}</td>
                      <td class="tabular">${h.peakPower}</td>
                      <td class="tabular">${h.vassals}</td>
                      <td class="tabular">+${h.earnedPoints}</td>
                      <td>${escHtml(h.reason)}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>`
          }
        </div>
      `;

      document.getElementById('btn-voluntary-reincarnate').addEventListener('click', () => {
        this.engine.reincarnateNow();
      });

      canvas.querySelectorAll('[data-shop-cat]').forEach(btn => {
        btn.addEventListener('click', () => {
          const res = this.engine.buyOrSelectPerk(btn.dataset.shopCat, btn.dataset.shopId);
          this.toast(res.msg);
        });
      });
    }

    // Modals (Priority: ended > activeTribulation > activeWar > activeTournament)
    clearTourneyTimer() {
      if (this.tourneyReveal.timer) {
        clearInterval(this.tourneyReveal.timer);
        this.tourneyReveal.timer = null;
      }
    }

    renderModals() {
      const r = this.engine.run;
      const backdrop = document.getElementById('modal-backdrop');
      const card = document.getElementById('modal-card');

      if (!r.activeTournament && this.tourneyReveal.timer) {
        this.clearTourneyTimer();
        this.tourneyReveal.uid = null;
      }

      if (!r.ended) {
        this.endModalDismissed = false;
      }

      if (r.ended && r.endSummary) {
        this.clearTourneyTimer();
        this.customModalOpen = false;
        if (this.endModalDismissed) {
          backdrop.classList.add('hidden');
          return;
        }
        const s = r.endSummary;
        backdrop.classList.remove('hidden');
        card.innerHTML = `
          <div class="modal-head">
            <span class="modal-title">${s.endType === 'ascended' ? '白日飞升 · 功德圆满' : '此世落幕 · 轮回结算'}</span>
            <span class="badge-pill badge-purple">第 ${s.lifeNumber} 世</span>
          </div>
          <div class="scene-banner compact">${this.artImg(DATA.ASSETS.scenes.reincarnation, '', '轮')}</div>
          <div style="font-size:13.5px;margin-bottom:14px;color:var(--text-primary)">${escHtml(this.t(s.reason))}</div>
          <div class="metric-grid" style="grid-template-columns:repeat(4,1fr)">
            <div class="metric-box"><div class="metric-label">存续年数</div><div class="metric-value tabular">${s.years} 年</div></div>
            <div class="metric-box"><div class="metric-label">巅峰境界</div><div class="metric-value">${escHtml(this.t(s.peakRealm))}</div></div>
            <div class="metric-box"><div class="metric-label">巅峰战力</div><div class="metric-value tabular">${s.peakPower}</div></div>
            <div class="metric-box"><div class="metric-label">获得轮回点</div><div class="metric-value tabular" style="color:var(--accent)">+${s.earnedPoints}</div></div>
          </div>
          <div style="font-size:12.5px;color:var(--text-secondary);margin-bottom:14px">
            当前累计可用轮回点：<strong style="color:var(--accent)" class="tabular">${this.engine.meta.daoPoints}</strong>。你可以先去轮回商店选购下世灵根/体质/极品灵矿，也可以直接开启下一世！
          </div>
          <div style="display:flex;gap:10px;justify-content:flex-end">
            <button class="btn-ghost-sm" id="btn-end-shop">进入轮回商店配置下世</button>
            <button class="btn-primary-sm" id="btn-end-next">立刻开启第 ${this.engine.meta.lifeCount} 世</button>
          </div>
        `;
        document.getElementById('btn-end-shop').addEventListener('click', () => {
          this.endModalDismissed = true;
          backdrop.classList.add('hidden');
          this.switchTab('reincarnation');
        });
        document.getElementById('btn-end-next').addEventListener('click', () => {
          this.endModalDismissed = false;
          this.engine.startNewRun(false);
          backdrop.classList.add('hidden');
        });
        return;
      }

      if (r.activeTribulation) {
        this.customModalOpen = false;
        const tb = r.activeTribulation;
        const rate = Math.round(this.engine.getTribulationRate() * 100);
        const dueOwned = r.pills.due || 0;
        backdrop.classList.remove('hidden');
        card.innerHTML = `
          <div class="modal-head">
            <span class="modal-title">${this.t(tb.name)} · 突破「${escHtml(this.t(tb.toName))}」</span>
            <span class="badge-pill badge-purple tabular">成功率 ${rate}%</span>
          </div>
          <div class="scene-banner compact">${this.artImg(DATA.ASSETS.scenes.tribulation, '', '劫')}</div>
          <div class="battle-log-box">
            ${tb.logs.map(l => `<div>${escHtml(this.t(l))}</div>`).join('')}
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end">
            ${tb.finished
              ? `<button class="btn-primary-sm" id="btn-trib-close">出关</button>`
              : `
                <button class="btn-ghost-sm" id="btn-trib-talisman" ${tb.usedTalisman || r.talismans <= 0 ? 'disabled' : ''}>祭出神雷符 (+20% · 剩${r.talismans})</button>
                <button class="btn-amber-sm" id="btn-trib-pill" ${tb.usedPill || dueOwned <= 0 ? 'disabled' : ''}>服用渡厄丹 (+35% · 剩${dueOwned})</button>
                <button class="btn-primary-sm" id="btn-trib-endure">硬抗天劫</button>
              `
            }
          </div>
        `;
        if (tb.finished) {
          document.getElementById('btn-trib-close').addEventListener('click', () => this.engine.closeTribulation());
        } else {
          document.getElementById('btn-trib-talisman').addEventListener('click', () => this.engine.tribulationAction('talisman'));
          document.getElementById('btn-trib-pill').addEventListener('click', () => this.engine.tribulationAction('pill'));
          document.getElementById('btn-trib-endure').addEventListener('click', () => this.engine.tribulationAction('endure'));
        }
        return;
      }

      if (r.activeWar) {
        this.customModalOpen = false;
        const w = r.activeWar;
        const enemyPct = Math.round((w.enemyHp / w.enemyMaxHp) * 100);
        const arrayPct = Math.round((r.arrayHp / r.arrayMaxHp) * 100);
        backdrop.classList.remove('hidden');
        card.innerHTML = `
          <div class="modal-head">
            <span class="modal-title">护山大战 · 对阵「${escHtml(w.enemyName)}」</span>
            <span class="badge-pill badge-red">第 ${w.round} 回合</span>
          </div>
          <div class="scene-banner compact">${this.artImg(DATA.ASSETS.scenes.war, '', '战')}</div>
          <div class="grid-2">
            <div>
              <div class="mini-row"><span>我方护山大阵</span><strong class="tabular">${r.arrayHp}/${r.arrayMaxHp}</strong></div>
              <div class="bar-track"><div class="bar-fill green" style="width:${arrayPct}%"></div></div>
            </div>
            <div>
              <div class="mini-row"><span>敌方剩余战力</span><strong class="tabular">${w.enemyHp}/${w.enemyMaxHp}</strong></div>
              <div class="bar-track"><div class="bar-fill red" style="width:${enemyPct}%"></div></div>
            </div>
          </div>
          <div class="battle-log-box">
            ${w.logs.map(l => `<div>${escHtml(this.t(l))}</div>`).join('')}
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end">
            ${w.finished
              ? `<button class="btn-primary-sm" id="btn-war-close">凯旋收兵</button>`
              : `
                <button class="btn-primary-sm" id="btn-war-attack">结阵齐攻</button>
                <button class="btn-amber-sm" id="btn-war-charge">掌门亲征 (伤害+25%)</button>
                <button class="btn-ghost-sm" id="btn-war-talisman" ${r.talismans > 0 ? '' : 'disabled'}>祭九霄神雷符 (剩${r.talismans})</button>
                ${w.kind === 'defend' ? `<button class="btn-danger-sm" id="btn-war-surrender">开阵请降(成为附属)</button>` : ''}
              `
            }
          </div>
        `;
        if (w.finished) {
          document.getElementById('btn-war-close').addEventListener('click', () => this.engine.closeWarModal());
        } else {
          document.getElementById('btn-war-attack').addEventListener('click', () => this.engine.warAction('attack'));
          document.getElementById('btn-war-charge').addEventListener('click', () => this.engine.warAction('master_charge'));
          document.getElementById('btn-war-talisman').addEventListener('click', () => this.engine.warAction('talisman'));
          const sur = document.getElementById('btn-war-surrender');
          if (sur) sur.addEventListener('click', () => this.engine.warAction('surrender'));
        }
        return;
      }

      if (r.activeTournament) {
        this.customModalOpen = false;
        const t = r.activeTournament;
        const tUid = t.uid || `${t.champion.id}_${t.year}`;
        if (this.tourneyReveal.uid !== tUid) {
          this.clearTourneyTimer();
          this.tourneyReveal.uid = tUid;
          this.tourneyReveal.count = 1;
          if (t.rounds.length > 1) {
            this.tourneyReveal.timer = setInterval(() => {
              if (!this.engine.run.activeTournament) {
                this.clearTourneyTimer();
                return;
              }
              this.tourneyReveal.count += 1;
              if (this.tourneyReveal.count >= t.rounds.length) {
                this.clearTourneyTimer();
              }
              this.renderTournamentModalContent();
            }, 400);
          }
        }
        backdrop.classList.remove('hidden');
        this.renderTournamentModalContent();
        return;
      }

      if (!this.customModalOpen) {
        backdrop.classList.add('hidden');
      }
    }

    renderTournamentModalContent() {
      const r = this.engine.run;
      const t = r.activeTournament;
      if (!t) return;
      const card = document.getElementById('modal-card');
      const revealedRounds = t.rounds.slice(0, Math.min(t.rounds.length, Math.max(1, this.tourneyReveal.count)));
      const allDone = revealedRounds.length >= t.rounds.length;

      card.innerHTML = `
        <div class="modal-head">
          <span class="modal-title">第 ${t.year || this.engine.currentYear()} 年 · ${this.t('宗门大比')}对阵战报</span>
          <div style="display:flex;gap:6px;align-items:center">
            ${!allDone ? `<button class="btn-ghost-sm" id="btn-t-skip">跳过直播</button>` : `<span class="badge-pill badge-amber">冠军：${escHtml(t.champion.name)}</span>`}
          </div>
        </div>
        <div class="scene-banner compact">${this.artImg(DATA.ASSETS.scenes.tournament, '', '比')}</div>

        <div class="bracket-list">
          ${revealedRounds.map(rd => `
            <div class="bracket-round">
              <div class="bracket-round-title">${escHtml(rd.name)}</div>
              ${rd.matches.map(m => `<div class="match-line">${escHtml(this.t(m.line))}</div>`).join('')}
            </div>
          `).join('')}
        </div>

        ${allDone ? `
          <div class="podium">
            ${t.runnerUp ? `
              <div class="podium-slot">
                <span class="badge-pill badge-gray">亚军</span>
                ${this.artImg(t.runnerUp.portrait, 'pt-48', t.runnerUp.name)}
                <strong>${escHtml(t.runnerUp.name)}</strong>
                <span style="font-size:11px;color:var(--text-muted)" class="tabular">战力 ${t.runnerUp.basePower}</span>
              </div>
            ` : '<div class="podium-slot" style="display:none"></div>'}
            <div class="podium-slot gold">
              <span class="badge-pill badge-amber">本届冠军</span>
              ${this.artImg(t.champion.portrait, 'pt-48', t.champion.name)}
              <strong>${escHtml(t.champion.name)}</strong>
              <span style="font-size:11px;color:var(--text-muted)" class="tabular">战力 ${t.champion.basePower}</span>
            </div>
            ${t.third ? `
              <div class="podium-slot">
                <span class="badge-pill badge-subtle">季军</span>
                ${this.artImg(t.third.portrait, 'pt-48', t.third.name)}
                <strong>${escHtml(t.third.name)}</strong>
                <span style="font-size:11px;color:var(--text-muted)" class="tabular">战力 ${t.third.basePower}</span>
              </div>
            ` : '<div class="podium-slot" style="display:none"></div>'}
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:space-between;align-items:center">
            <div style="display:flex;gap:6px;align-items:center">
              <select id="rig-select" class="search-input" style="width:165px;height:30px">
                ${r.disciples.map(d => `<option value="${d.id}">${escHtml(d.name)} (${this.t(DATA.RANKS[d.rank].name)})</option>`).join('')}
              </select>
              <button class="btn-danger-sm" id="btn-t-rig">暗箱保送此人上位</button>
            </div>
            <button class="btn-primary-sm" id="btn-t-fair">按排名公正升赏（末位贬去挖矿）</button>
          </div>
        ` : `<div style="text-align:center;font-size:12px;color:var(--text-muted);padding:6px">擂台激战中，正在播报下一轮对阵……</div>`}
      `;

      const skipBtn = document.getElementById('btn-t-skip');
      if (skipBtn) {
        skipBtn.addEventListener('click', () => {
          this.clearTourneyTimer();
          this.tourneyReveal.count = t.rounds.length;
          this.renderTournamentModalContent();
        });
      }
      if (allDone) {
        document.getElementById('btn-t-fair').addEventListener('click', () => this.engine.resolveTournament('fair'));
        document.getElementById('btn-t-rig').addEventListener('click', () => {
          const rid = document.getElementById('rig-select').value;
          this.engine.resolveTournament('rigged', rid);
        });
      }
    }

    openRenameModal() {
      this.customModalOpen = true;
      const backdrop = document.getElementById('modal-backdrop');
      const card = document.getElementById('modal-card');
      backdrop.classList.remove('hidden');
      card.innerHTML = `
        <div class="modal-head">
          <span class="modal-title">修改宗门 / 协作空间名称</span>
        </div>
        <input id="rename-input" class="search-input" value="${escHtml(this.engine.run.sectName)}" maxlength="14" style="margin-bottom:14px" />
        <div style="display:flex;gap:8px;justify-content:flex-end">
          <button class="btn-ghost-sm" id="btn-rn-cancel">取消</button>
          <button class="btn-primary-sm" id="btn-rn-save">保存</button>
        </div>
      `;
      document.getElementById('btn-rn-cancel').addEventListener('click', () => {
        this.customModalOpen = false;
        backdrop.classList.add('hidden');
      });
      document.getElementById('btn-rn-save').addEventListener('click', () => {
        this.engine.renameSect(document.getElementById('rename-input').value);
        this.customModalOpen = false;
        backdrop.classList.add('hidden');
      });
    }
  }

  SectOA.UI = SectUI;

  global.addEventListener('DOMContentLoaded', () => {
    global.__sectUI = new SectUI();
  });
})(typeof window !== 'undefined' ? window : globalThis);
