(function (global) {
  'use strict';

  const WR = (global.WR = global.WR || {});

  class UIManager {
    constructor({ saveManager, audioManager, levelManager, onAction }) {
      this.save = saveManager;
      this.audio = audioManager;
      this.levels = levelManager;
      this.onAction = onAction;

      this.overlay = document.getElementById('ui-overlay');
      this.hud = document.getElementById('hud-overlay');

      // Cache HUD elements
      this.elLevelNum = document.getElementById('hud-level-num');
      this.elLevelName = document.getElementById('hud-level-name');
      this.elRescued = document.getElementById('hud-rescued');
      this.elMedkits = document.getElementById('hud-medkits');
      this.elGear = document.getElementById('hud-gear');
      this.elScore = document.getElementById('hud-score');
      this.elTimer = document.getElementById('hud-timer');
      this.elHealthBar = document.getElementById('hud-health-bar');
      this.elHealthVal = document.getElementById('hud-health-val');
      this.elStaminaBar = document.getElementById('hud-stamina-bar');
      this.elStaminaVal = document.getElementById('hud-stamina-val');
      this.elObjective = document.getElementById('hud-objective');
      this.btnRoute = document.getElementById('btn-route-toggle');
      this.btnMute = document.getElementById('btn-mute-hud');
      this.btnRestart = document.getElementById('btn-restart-hud');
      this.btnPause = document.getElementById('btn-pause-hud');

      this._bindHudButtons();
    }

    _bindHudButtons() {
      if (this.btnRoute) {
        this.btnRoute.addEventListener('click', () => {
          this.btnRoute.blur();
          this.audio.playClick();
          this.onAction('toggleRoute');
        });
      }
      if (this.btnMute) {
        this.btnMute.addEventListener('click', () => {
          this.btnMute.blur();
          this.onAction('toggleMute');
        });
      }
      if (this.btnRestart) {
        this.btnRestart.addEventListener('click', () => {
          this.btnRestart.blur();
          this.audio.playClick();
          this.onAction('restartLevel');
        });
      }
      if (this.btnPause) {
        this.btnPause.addEventListener('click', () => {
          this.btnPause.blur();
          this.audio.playClick();
          this.onAction('togglePause');
        });
      }
    }

    showHUD(visible) {
      if (!this.hud) return;
      this.hud.classList.toggle('hidden', !visible);
    }

    updateHUD({ level, rescued, total, resources, routeEnabled }) {
      if (!level) return;
      this.elLevelNum.textContent = `LEVEL ${level.number}`;
      this.elLevelName.textContent = level.name;
      this.elRescued.textContent = `${rescued} / ${total}`;
      this.elMedkits.textContent = `${resources.medkits}`;
      this.elMedkits.classList.toggle('warning', resources.medkits <= 0 && rescued < total);
      this.elGear.textContent = `${resources.gear}`;
      this.elScore.textContent = `${resources.score}`;
      this.elTimer.textContent = WR.utils.formatTime(resources.timeLeft);
      this.elTimer.classList.toggle('warning', resources.timeLeft <= 25);

      const hpPct = Math.round((resources.health / resources.maxHealth) * 100);
      this.elHealthBar.style.width = `${hpPct}%`;
      this.elHealthVal.textContent = `${Math.ceil(resources.health)}`;

      const stPct = Math.round((resources.stamina / resources.maxStamina) * 100);
      this.elStaminaBar.style.width = `${stPct}%`;
      this.elStaminaVal.textContent = `${Math.ceil(resources.stamina)}`;

      this.elObjective.textContent = level.objective;

      if (this.btnRoute) {
        this.btnRoute.classList.toggle('active', Boolean(routeEnabled));
      }
      if (this.btnMute) {
        this.btnMute.textContent = this.audio.muted ? '🔇' : '🔊';
      }
    }

    clearOverlay() {
      if (!this.overlay) return;
      this.overlay.innerHTML = '';
      this.overlay.classList.remove('active');
    }

    _renderModal(html, active = true) {
      if (!this.overlay) return;
      this.overlay.innerHTML = html;
      this.overlay.classList.toggle('active', active);
    }

    showMainMenu() {
      this.showHUD(false);
      const totalScore = this.save.getTotalScore();
      const muteLabel = this.audio.muted ? '🔇 Sound: Off' : '🔊 Sound: On';

      this._renderModal(`
        <div class="menu-backdrop">
          <div class="menu-card">
            <div class="game-logo-wrap">
              <img src="assets/objects/sanctuary-emblem.svg" alt="Sanctuary Emblem" width="54" height="54" style="margin-bottom:6px;filter:drop-shadow(0 4px 10px rgba(0,0,0,0.45));">
              <div><span class="game-logo-kicker">PROTECTED RESERVE EMERGENCY</span></div>
              <h1 class="game-logo-title">WILDLIFE RESCUE</h1>
              <div class="game-logo-subtitle">THE CALL OF THE WILD</div>
            </div>
            <div class="main-menu-buttons">
              <button class="btn-primary btn-play-span" data-action="playStory">▶ Start Rescue Adventure</button>
              <button class="btn-secondary" data-action="levelSelect">🗺️ Level Selection</button>
              <button class="btn-secondary" data-action="howToPlay">📖 How to Play</button>
              <button class="btn-secondary" data-action="settings">⚙️ Settings</button>
              <button class="btn-secondary" data-action="toggleMute">${muteLabel}</button>
              <button class="btn-secondary" data-action="credits" style="grid-column: 1 / -1;">🌿 Credits</button>
            </div>
            <div class="menu-footer-bar">
              <span>5 Distinct Reserve Regions • Safe Terrain Routing</span>
              <span>Best Reserve Score: <strong style="color:#f5b942">${totalScore}</strong></span>
            </div>
          </div>
        </div>
      `);

      this.overlay.querySelectorAll('[data-action]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.audio.playClick();
          const act = btn.getAttribute('data-action');
          if (act === 'toggleMute') {
            this.onAction('toggleMute');
            this.showMainMenu();
          } else if (act === 'howToPlay') {
            this.showHowToPlay();
          } else if (act === 'settings') {
            this.showSettings();
          } else if (act === 'credits') {
            this.showCredits();
          } else {
            this.onAction(act);
          }
        });
      });
    }

    showIntroControls(sceneTitle, sceneBody, sceneIdx, totalScenes) {
      this.showHUD(false);
      this._renderModal(`
        <div style="position:absolute;inset:0;pointer-events:none;display:flex;flex-direction:column;justify-content:flex-end;padding:24px 30px;">
          <div style="max-width:680px;background:rgba(8,22,14,0.84);border:1px solid rgba(160,225,175,0.34);border-radius:14px;padding:16px 20px;pointer-events:auto;">
            <div style="font-size:0.74rem;letter-spacing:0.15em;color:#f5b942;font-weight:800;margin-bottom:4px;">SANCTUARY DISPATCH (${sceneIdx + 1}/${totalScenes})</div>
            <h2 style="font-size:1.25rem;margin-bottom:6px;color:#fff;">${sceneTitle}</h2>
            <p style="font-size:0.93rem;line-height:1.45;color:#d6eadc;">${sceneBody}</p>
          </div>
          <div class="intro-hud-bar" style="pointer-events:auto;">
            <button class="btn-secondary" data-action="skipIntro">Skip Intro ⏭</button>
            <button class="btn-primary" data-action="nextIntro">${sceneIdx + 1 >= totalScenes ? 'Begin Mission ▶' : 'Next ▶'}</button>
          </div>
        </div>
      `);
      this.overlay.querySelector('[data-action="skipIntro"]').addEventListener('click', () => {
        this.audio.playClick();
        this.onAction('skipIntro');
      });
      this.overlay.querySelector('[data-action="nextIntro"]').addEventListener('click', () => {
        this.audio.playClick();
        this.onAction('nextIntro');
      });
    }

    showLevelSelect() {
      this.showHUD(false);
      const cards = this.levels
        .getAllLevels()
        .map((lvl) => {
          const unlocked = this.save.isLevelUnlocked(lvl.number);
          const completed = this.save.isLevelCompleted(lvl.number);
          const best = this.save.getBestScore(lvl.number);
          return `
            <div class="level-tile ${unlocked ? 'unlocked' : 'locked'}">
              <canvas class="level-thumb" data-thumb="${lvl.number}" width="240" height="92"></canvas>
              <div class="level-info">
                <div class="level-header-row">
                  <span>LEVEL ${lvl.number}</span>
                  <span class="badge-diff">${lvl.difficulty}</span>
                </div>
                <div class="level-name">${lvl.name}</div>
                <div class="level-meta">${lvl.animals.length} Animal${lvl.animals.length > 1 ? 's' : ''} • ${completed ? `<span class="badge-done">✔ Completed (${best} pts)</span>` : unlocked ? 'Ready for Rescue' : '🔒 Locked'}</div>
                <button class="${unlocked ? 'btn-primary' : 'btn-secondary'}" style="margin-top:auto;padding:7px 12px;font-size:0.84rem;" ${unlocked ? `data-start-level="${lvl.number}"` : 'disabled'}>
                  ${completed ? 'Replay Level' : unlocked ? 'Start Rescue' : 'Complete Previous'}
                </button>
              </div>
            </div>
          `;
        })
        .join('');

      this._renderModal(`
        <div class="menu-backdrop">
          <div class="menu-card">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <h2>🗺️ Reserve Level Selection</h2>
              <button class="btn-secondary" data-action="backMenu">← Back</button>
            </div>
            <div class="level-grid">${cards}</div>
          </div>
        </div>
      `);

      this.overlay.querySelectorAll('canvas[data-thumb]').forEach((c) => {
        this._paintLevelThumb(c, Number(c.getAttribute('data-thumb')));
      });

      this.overlay.querySelectorAll('[data-start-level]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.audio.playClick();
          this.onAction('startLevel', Number(btn.getAttribute('data-start-level')));
        });
      });

      this.overlay.querySelector('[data-action="backMenu"]').addEventListener('click', () => {
        this.audio.playClick();
        this.showMainMenu();
      });
    }

    _paintLevelThumb(canvas, levelNum) {
      const ctx = canvas.getContext('2d');
      const w = canvas.width;
      const h = canvas.height;
      const palettes = {
        1: ['#1d4f2f', '#4ea854', '#3085b8'],
        2: ['#183f45', '#2784b3', '#996436'],
        3: ['#2e3a42', '#6e7b82', '#d9a45b'],
        4: ['#1a352b', '#3a6f4b', '#5e432c'],
        5: ['#1d3b32', '#3b7d4c', '#85909b']
      };
      const [sky, ground, accent] = palettes[levelNum] || palettes[1];
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, sky);
      grad.addColorStop(1, ground);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Stylized terrain silhouette per biome
      ctx.fillStyle = accent;
      if (levelNum === 1) {
        ctx.fillRect(w * 0.56, 0, 18, h);
        ctx.fillStyle = '#996436';
        ctx.fillRect(w * 0.53, h * 0.45, 32, 16);
      } else if (levelNum === 2) {
        ctx.beginPath();
        ctx.moveTo(0, h * 0.48);
        ctx.bezierCurveTo(w * 0.35, h * 0.32, w * 0.65, h * 0.72, w, h * 0.48);
        ctx.lineTo(w, h);
        ctx.lineTo(0, h);
        ctx.fill();
      } else if (levelNum === 3) {
        ctx.beginPath();
        ctx.moveTo(0, h);
        ctx.lineTo(w * 0.35, h * 0.25);
        ctx.lineTo(w * 0.65, h * 0.52);
        ctx.lineTo(w * 0.85, h * 0.16);
        ctx.lineTo(w, h);
        ctx.fill();
      } else if (levelNum === 4) {
        ctx.beginPath();
        ctx.ellipse(w * 0.45, h * 0.62, 56, 20, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#996436';
        ctx.fillRect(w * 0.22, h * 0.48, 120, 10);
      } else {
        ctx.beginPath();
        ctx.moveTo(w * 0.45, h);
        ctx.lineTo(w * 0.75, h * 0.18);
        ctx.lineTo(w, h * 0.48);
        ctx.lineTo(w, h);
        ctx.fill();
      }

      // Draw wildlife emblem
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText(`REGION ${levelNum}`, 10, 20);
    }

    showHowToPlay(fromPause = false) {
      if (!fromPause) this.showHUD(false);
      this._renderModal(`
        <div class="menu-backdrop">
          <div class="menu-card">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <h2>📖 Ranger Field Guide</h2>
              <button class="btn-secondary" data-action="backNav">← Back</button>
            </div>
            <div class="guide-columns">
              <div class="guide-panel">
                <h3>🎮 Controls</h3>
                <ul class="controls-list">
                  <li><span>Move / Climb</span><span><span class="kbd">W</span> <span class="kbd">A</span> <span class="kbd">S</span> <span class="kbd">D</span> / Arrows</span></li>
                  <li><span>Run (Safe Ground)</span><span><span class="kbd">SHIFT</span></span></li>
                  <li><span>Leap Safe Gap</span><span><span class="kbd">SPACE</span></span></li>
                  <li><span>Rescue / Switch / Plank</span><span><span class="kbd">E</span> or Click</span></li>
                  <li><span>Safe Route Scanner</span><span><span class="kbd">Q</span> or Mouse Hover</span></li>
                  <li><span>Restart Level</span><span><span class="kbd">R</span></span></li>
                  <li><span>Pause Menu</span><span><span class="kbd">ESC</span></span></li>
                </ul>
              </div>
              <div class="guide-panel">
                <h3>🌿 Terrain Routing Rules</h3>
                <ul class="terrain-list">
                  <li><span><span class="terrain-swatch" style="background:#4ea854"></span>Safe Meadow / Trail</span><span>Full Speed</span></li>
                  <li><span><span class="terrain-swatch" style="background:#9c6b3b"></span>Wooden Bridge</span><span>Safe Water Crossing</span></li>
                  <li><span><span class="terrain-swatch" style="background:#6b4f35"></span>Deep Mud</span><span>Slow + Stamina Drain</span></li>
                  <li><span><span class="terrain-swatch" style="background:#d9913b"></span>Unstable Ground</span><span>Collapses in 1.1s!</span></li>
                  <li><span><span class="terrain-swatch" style="background:#b8864b"></span>Climbing Rope (C)</span><span>Bridge Cliff Elevations</span></li>
                  <li><span><span class="terrain-swatch" style="background:#d9534f"></span>Rockfall / Water</span><span>Wait or Route Around</span></li>
                </ul>
              </div>
            </div>
            <p style="font-size:0.86rem;color:#c9dfd0;text-align:center;">
              Tip: Every animal requires 1 Medkit. Collect Supply Crates along safe detours and use switches to unlock safe crossings!
            </p>
          </div>
        </div>
      `);
      this.overlay.querySelector('[data-action="backNav"]').addEventListener('click', () => {
        this.audio.playClick();
        if (fromPause) {
          this.showPauseMenu();
        } else {
          this.showMainMenu();
        }
      });
    }

    showSettings() {
      this.showHUD(false);
      const s = this.save.getSettings();
      this._renderModal(`
        <div class="menu-backdrop">
          <div class="menu-card compact" style="text-align:left;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
              <h2>⚙️ Reserve Settings</h2>
              <button class="btn-secondary" data-action="backMenu">← Back</button>
            </div>
            <div class="setting-row">
              <span>Master Volume</span>
              <input type="range" id="set-vol" min="0" max="100" value="${Math.round(this.audio.volume * 100)}">
            </div>
            <div class="setting-row">
              <span>Mute Audio</span>
              <button class="btn-secondary" id="set-mute">${this.audio.muted ? 'Muted 🔇' : 'Active 🔊'}</button>
            </div>
            <div class="setting-row">
              <span>Route Hints Default</span>
              <button class="btn-secondary" id="set-hints">${s.showRouteHints ? 'Enabled' : 'Manual [Q]'}</button>
            </div>
            <div class="setting-row">
              <span>Reset Saved Progress</span>
              <button class="btn-danger" id="set-reset">Reset Save</button>
            </div>
          </div>
        </div>
      `);

      this.overlay.querySelector('[data-action="backMenu"]').addEventListener('click', () => {
        this.audio.playClick();
        this.showMainMenu();
      });
      this.overlay.querySelector('#set-vol').addEventListener('input', (e) => {
        this.audio.setVolume(Number(e.target.value) / 100);
      });
      this.overlay.querySelector('#set-mute').addEventListener('click', (e) => {
        const m = this.audio.toggleMute();
        e.target.textContent = m ? 'Muted 🔇' : 'Active 🔊';
      });
      this.overlay.querySelector('#set-hints').addEventListener('click', (e) => {
        const next = !this.save.getSettings().showRouteHints;
        this.save.updateSettings({ showRouteHints: next });
        e.target.textContent = next ? 'Enabled' : 'Manual [Q]';
      });
      this.overlay.querySelector('#set-reset').addEventListener('click', (e) => {
        this.save.resetProgress();
        e.target.textContent = 'Progress Reset ✔';
      });
    }

    showCredits() {
      this.showHUD(false);
      this._renderModal(`
        <div class="menu-backdrop">
          <div class="menu-card compact">
            <img src="assets/characters/ranger-badge.svg" alt="Ranger Badge" width="56" height="56" style="margin-bottom:8px;">
            <h2>🌿 Wildlife Rescue</h2>
            <p style="color:#f5b942;margin:6px 0 14px;font-weight:700;">THE CALL OF THE WILD</p>
            <p style="font-size:0.9rem;line-height:1.55;color:#d6eadc;">
              Designed & engineered with HTML5 Canvas, Vanilla JavaScript, procedural Web Audio synthesis, and Dijkstra safe-terrain routing.<br><br>
              Dedicated to wildlife rangers and conservation guardians protecting habitats across the world.
            </p>
            <div class="modal-actions">
              <button class="btn-primary" data-action="backMenu">Back to Menu</button>
            </div>
          </div>
        </div>
      `);
      this.overlay.querySelector('[data-action="backMenu"]').addEventListener('click', () => {
        this.audio.playClick();
        this.showMainMenu();
      });
    }

    showLevelIntro(level) {
      this.showHUD(false);
      const tips = (level.tutorialHints || []).map((t) => `<li>${t}</li>`).join('');
      this._renderModal(`
        <div class="menu-backdrop">
          <div class="menu-card compact" style="text-align:left;width:min(580px, 92%);">
            <div style="font-size:0.78rem;letter-spacing:0.15em;color:#f5b942;font-weight:800;">LEVEL ${level.number} • ${level.difficulty.toUpperCase()}</div>
            <h2 style="font-size:1.65rem;margin:4px 0 4px;">${level.name}</h2>
            <div style="color:#9be2b0;font-size:0.9rem;margin-bottom:12px;">${level.subtitle}</div>
            <p style="font-size:0.95rem;line-height:1.45;margin-bottom:12px;">${level.objective}</p>
            ${tips ? `<ul style="margin:0 0 14px 18px;font-size:0.86rem;color:#d3e7d9;line-height:1.5;">${tips}</ul>` : ''}
            <div class="summary-stats">
              <div class="stat-box"><div class="label">Injured Animals</div><div class="val">${level.animals.length}</div></div>
              <div class="stat-box"><div class="label">Supplies</div><div class="val">🩺 ${level.resources.medkits} • 🪢 ${level.resources.gear}</div></div>
            </div>
            <div class="modal-actions">
              <button class="btn-secondary" data-action="levelSelect">Levels</button>
              <button class="btn-primary" data-action="beginPlay">Begin Rescue ▶</button>
            </div>
          </div>
        </div>
      `);
      this.overlay.querySelector('[data-action="levelSelect"]').addEventListener('click', () => {
        this.audio.playClick();
        this.showLevelSelect();
      });
      this.overlay.querySelector('[data-action="beginPlay"]').addEventListener('click', () => {
        this.audio.playClick();
        this.onAction('beginPlay');
      });
    }

    showPauseMenu() {
      this._renderModal(`
        <div class="menu-backdrop">
          <div class="menu-card compact">
            <h2>⏸ Mission Paused</h2>
            <p style="color:#b6cabd;margin:8px 0 16px;">Take a breath and inspect the safest terrain route.</p>
            <div class="modal-actions" style="flex-direction:column;">
              <button class="btn-primary" data-action="resume">▶ Resume Rescue</button>
              <button class="btn-secondary" data-action="pauseGuide">📖 Ranger Field Guide</button>
              <button class="btn-secondary" data-action="restartLevel">↻ Restart Level</button>
              <button class="btn-secondary" data-action="levelSelect">🗺️ Level Selection</button>
              <button class="btn-secondary" data-action="mainMenu">🏠 Main Menu</button>
            </div>
          </div>
        </div>
      `);
      this.overlay.querySelectorAll('[data-action]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.audio.playClick();
          const act = btn.getAttribute('data-action');
          if (act === 'pauseGuide') {
            this.showHowToPlay(true);
          } else {
            this.onAction(act);
          }
        });
      });
    }

    showLevelComplete({ level, score, timeLeft, efficiencyPct, hasNext }) {
      this._renderModal(`
        <div class="menu-backdrop">
          <div class="menu-card compact">
            <span class="game-logo-kicker">MISSION ACCOMPLISHED</span>
            <h2 style="font-size:1.65rem;margin-bottom:4px;">Level ${level.number} Complete!</h2>
            <p style="color:#9be2b0;">All wildlife in ${level.name} safely rescued.</p>
            <div class="summary-stats">
              <div class="stat-box"><div class="label">Total Score</div><div class="val">${score}</div></div>
              <div class="stat-box"><div class="label">Safe Route Rating</div><div class="val">${efficiencyPct}%</div></div>
              <div class="stat-box"><div class="label">Time Remaining</div><div class="val">${WR.utils.formatTime(timeLeft)}</div></div>
              <div class="stat-box"><div class="label">Animals Saved</div><div class="val">${level.animals.length}/${level.animals.length}</div></div>
            </div>
            <div class="modal-actions">
              <button class="btn-secondary" data-action="restartLevel">Replay</button>
              ${hasNext ? '<button class="btn-primary" data-action="nextLevel">Next Level ▶</button>' : '<button class="btn-gold" data-action="showVictory">View Reserve Finale ✨</button>'}
            </div>
          </div>
        </div>
      `);
      this.overlay.querySelectorAll('[data-action]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.audio.playClick();
          this.onAction(btn.getAttribute('data-action'));
        });
      });
    }

    showGameOver(reason) {
      this._renderModal(`
        <div class="menu-backdrop">
          <div class="menu-card compact">
            <span class="game-logo-kicker" style="color:#ff8a7a;border-color:rgba(255,120,100,0.4);">RESCUE INTERRUPTED</span>
            <h2 style="font-size:1.6rem;margin-bottom:8px;">Mission Failed</h2>
            <p style="color:#e6c5c0;margin-bottom:14px;">${reason}</p>
            <div class="modal-actions">
              <button class="btn-primary" data-action="restartLevel">↻ Retry Level (R)</button>
              <button class="btn-secondary" data-action="levelSelect">Level Select</button>
              <button class="btn-secondary" data-action="mainMenu">Main Menu</button>
            </div>
          </div>
        </div>
      `);
      this.overlay.querySelectorAll('[data-action]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.audio.playClick();
          this.onAction(btn.getAttribute('data-action'));
        });
      });
    }

    showVictoryOverlay(totalScore) {
      this.showHUD(false);
      this._renderModal(`
        <div style="position:absolute;inset:0;pointer-events:none;display:flex;flex-direction:column;align-items:center;justify-content:space-between;padding:24px;">
          <div style="text-align:center;background:rgba(8,22,14,0.82);border:1px solid rgba(245,185,66,0.45);border-radius:16px;padding:18px 34px;pointer-events:auto;">
            <div style="font-size:0.9rem;letter-spacing:0.22em;color:#f5b942;font-weight:800;">EVERY LIFE MATTERS</div>
            <h1 style="font-size:2.2rem;margin:4px 0;color:#8ef5ae;">RESCUE COMPLETE</h1>
            <div style="font-size:1.15rem;letter-spacing:0.14em;color:#fff6d6;font-weight:700;">YOU ARE A GUARDIAN OF THE WILD</div>
            <div style="margin-top:8px;color:#b8dec4;font-size:0.95rem;">Reserve Total Score: <strong style="color:#f5b942">${totalScore}</strong></div>
          </div>
          <div class="modal-actions" style="background:rgba(8,22,14,0.82);padding:12px 20px;border-radius:14px;pointer-events:auto;">
            <button class="btn-primary" data-action="levelSelect">Replay Any Region</button>
            <button class="btn-secondary" data-action="mainMenu">Main Menu</button>
          </div>
        </div>
      `);
      this.overlay.querySelectorAll('[data-action]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.audio.playClick();
          this.onAction(btn.getAttribute('data-action'));
        });
      });
    }
  }

  WR.UIManager = UIManager;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = UIManager;
  }
})(typeof window !== 'undefined' ? window : globalThis);
