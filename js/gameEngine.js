(function (global) {
  'use strict';

  const WR = (global.WR = global.WR || {});

  const INTRO_SCENES = [
    {
      title: 'The Whispering Pines Sanctuary',
      body: 'High among emerald valleys, rushing rivers, and sunlit peaks, wild creatures thrive under the watch of the Reserve Rangers.'
    },
    {
      title: 'Emergency Signal Received!',
      body: 'A sudden storm and landslide have shaken the reserve! Distress beacons echo from five regions—wild animals are injured and stranded.'
    },
    {
      title: 'Five Rescue Regions Await',
      body: 'Inspect the terrain carefully, avoid mudslides, rapids, and crumbling ledges, operate reserve switches, and rescue every creature safely.'
    }
  ];

  class GameEngine {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');

      this.save = new WR.SaveManager();
      this.audio = new WR.AudioManager(this.save);
      this.input = new WR.InputManager(canvas);
      this.terrain = new WR.TerrainManager();
      this.collision = new WR.CollisionManager(this.terrain);
      this.route = new WR.RouteManager(this.terrain, this.collision);
      this.switches = new WR.SwitchManager(this.terrain, this.audio);
      this.resources = new WR.ResourceManager();
      this.animals = new WR.AnimalManager();
      this.rescue = new WR.RescueManager(this.animals, this.resources, this.route, this.audio);
      this.player = new WR.Player(this.collision, this.terrain, this.resources, this.audio);
      this.levels = new WR.LevelManager();

      this.ui = new WR.UIManager({
        saveManager: this.save,
        audioManager: this.audio,
        levelManager: this.levels,
        onAction: (action, payload) => this.handleUIAction(action, payload)
      });

      this.state = WR.STATES.MAIN_MENU;
      this.currentLevel = this.levels.getLevel(1);
      this.globalTime = 0;
      this.introSceneIdx = 0;
      this.introTimer = 0;
      this.transitionAlpha = 0;
      this.lastFrameTime = 0;
      this.rafId = null;
      this.birds = Array.from({ length: 7 }, (_, i) => ({
        x: i * 190,
        y: 85 + (i % 3) * 45,
        speed: 36 + (i % 4) * 12,
        phase: i * 1.1
      }));

      this.route.scannerEnabled = Boolean(this.save.getSettings().showRouteHints);
      this.ui.showMainMenu();
    }

    start() {
      this.lastFrameTime = performance.now();
      const loop = (now) => {
        const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
        this.lastFrameTime = now;
        this.update(dt);
        this.render();
        this.input.endFrame();
        this.rafId = requestAnimationFrame(loop);
      };
      this.rafId = requestAnimationFrame(loop);
    }

    stop() {
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      this.audio.stopAmbience();
    }

    handleUIAction(action, payload) {
      if (action === 'playStory') {
        this.audio.ensureContext();
        this.audio.startAmbience('forest');
        this.startIntro();
      } else if (action === 'skipIntro') {
        this.loadLevel(1);
      } else if (action === 'nextIntro') {
        if (this.introSceneIdx + 1 >= INTRO_SCENES.length) {
          this.loadLevel(1);
        } else {
          this.introSceneIdx += 1;
          this.introTimer = 0;
          const sc = INTRO_SCENES[this.introSceneIdx];
          this.ui.showIntroControls(sc.title, sc.body, this.introSceneIdx, INTRO_SCENES.length);
        }
      } else if (action === 'levelSelect') {
        this.state = WR.STATES.MAIN_MENU;
        this.ui.showLevelSelect();
      } else if (action === 'startLevel') {
        this.audio.ensureContext();
        this.loadLevel(payload);
      } else if (action === 'beginPlay') {
        this.state = WR.STATES.PLAYING;
        this.ui.clearOverlay();
        this.ui.showHUD(true);
        this.audio.startAmbience(this.currentLevel.biome);
        this.audio.setBiome(this.currentLevel.biome);
      } else if (action === 'togglePause') {
        this.togglePause();
      } else if (action === 'resume') {
        if (this.state === WR.STATES.PAUSED) {
          this.state = WR.STATES.PLAYING;
          this.ui.clearOverlay();
        }
      } else if (action === 'restartLevel') {
        this.loadLevel(this.currentLevel.number, true);
      } else if (action === 'nextLevel') {
        const nextNum = this.currentLevel.number + 1;
        if (nextNum <= this.levels.getTotalLevels()) {
          this.loadLevel(nextNum);
        } else {
          this.enterVictory();
        }
      } else if (action === 'showVictory') {
        this.enterVictory();
      } else if (action === 'mainMenu') {
        this.state = WR.STATES.MAIN_MENU;
        this.ui.showMainMenu();
      } else if (action === 'toggleRoute') {
        this.route.scannerEnabled = !this.route.scannerEnabled;
      } else if (action === 'toggleMute') {
        this.audio.toggleMute();
      }
    }

    startIntro() {
      this.state = WR.STATES.INTRO;
      this.introSceneIdx = 0;
      this.introTimer = 0;
      this.transitionAlpha = 1;
      const sc = INTRO_SCENES[0];
      this.ui.showIntroControls(sc.title, sc.body, 0, INTRO_SCENES.length);
    }

    loadLevel(levelNum, skipBriefing = false) {
      const level = this.levels.getLevel(levelNum);
      this.currentLevel = level;
      this.terrain.loadLevel(level);
      this.switches.loadLevel(level);
      this.resources.loadLevel(level);
      this.animals.loadLevel(level);
      this.rescue.reset();
      this.route.resetStats();
      this.player.spawn(level.spawn.col, level.spawn.row);
      this.transitionAlpha = 1;
      this.audio.setBiome(level.biome);

      if (skipBriefing) {
        this.state = WR.STATES.PLAYING;
        this.ui.clearOverlay();
        this.ui.showHUD(true);
      } else {
        this.state = WR.STATES.LEVEL_INTRO;
        this.ui.showLevelIntro(level);
      }
    }

    togglePause() {
      if (this.state === WR.STATES.PLAYING || this.state === WR.STATES.RESCUING) {
        this.state = WR.STATES.PAUSED;
        this.ui.showPauseMenu();
      } else if (this.state === WR.STATES.PAUSED) {
        this.state = WR.STATES.PLAYING;
        this.ui.clearOverlay();
      }
    }

    enterVictory() {
      this.state = WR.STATES.VICTORY;
      this.transitionAlpha = 1;
      this.audio.playVictory();
      this.ui.showVictoryOverlay(this.save.getTotalScore());
    }

    update(dt) {
      this.globalTime += dt;
      if (this.transitionAlpha > 0) {
        this.transitionAlpha = Math.max(0, this.transitionAlpha - dt * 2.2);
      }

      for (const b of this.birds) {
        b.x += b.speed * dt;
        b.phase += dt * 7;
        if (b.x > WR.GAME_WIDTH + 40) b.x = -40;
      }

      if (this.state === WR.STATES.INTRO) {
        this.introTimer += dt;
        if (this.input.wasPressed('Escape')) {
          this.handleUIAction('skipIntro');
          return;
        }
        if (this.input.wasPressed('Enter') || this.input.wasPressed('Space')) {
          this.handleUIAction('nextIntro');
          return;
        }
        if (this.introTimer >= 8.0) {
          this.handleUIAction('nextIntro');
        }
        return;
      }

      if (
        this.state === WR.STATES.MAIN_MENU ||
        this.state === WR.STATES.LEVEL_INTRO ||
        this.state === WR.STATES.PAUSED ||
        this.state === WR.STATES.LEVEL_COMPLETE ||
        this.state === WR.STATES.GAME_OVER ||
        this.state === WR.STATES.VICTORY
      ) {
        if (this.state === WR.STATES.PAUSED && this.input.wasPressed('Escape')) {
          this.togglePause();
        } else if (this.state === WR.STATES.LEVEL_INTRO && (this.input.wasPressed('Enter') || this.input.wasPressed('Space'))) {
          this.handleUIAction('beginPlay');
        } else if (this.state === WR.STATES.LEVEL_COMPLETE && this.input.wasPressed('Enter')) {
          this.handleUIAction(this.currentLevel.number < this.levels.getTotalLevels() ? 'nextLevel' : 'showVictory');
        } else if (this.state === WR.STATES.GAME_OVER && this.input.wasPressed('KeyR')) {
          this.loadLevel(this.currentLevel.number, true);
        }
        return;
      }

      // Global gameplay shortcuts
      if (this.input.wasPressed('Escape')) {
        this.togglePause();
        return;
      }
      if (this.input.wasPressed('KeyR')) {
        this.loadLevel(this.currentLevel.number, true);
        return;
      }
      if (this.input.wasPressed('KeyQ')) {
        this.route.scannerEnabled = !this.route.scannerEnabled;
      }
      if (this.input.wasPressed('KeyM')) {
        this.audio.toggleMute();
      }

      // Update world systems
      this.terrain.update(dt, this.currentLevel.number);
      this.switches.update(dt);
      this.animals.update(dt);
      this.resources.update(dt);

      // Update player
      this.player.update(dt, this.input, this.rescue, this.route);

      // Automatic supply crate pickup
      const crate = this.resources.collectCrateAt(this.player.x, this.player.y);
      if (crate) {
        this.audio.playSwitch();
        this.player.triggerCarrying(3.8);
        const parts = [];
        if (crate.medkits) parts.push(`+${crate.medkits} Medkit`);
        if (crate.gear) parts.push(`+${crate.gear} Plank Gear`);
        this.rescue.pushToast(`Collected Supply Crate (${parts.join(', ')})!`, '#ffd166', 2.8);
      }

      // Handle [E] or Canvas Click interactions
      const clicked = this.input.consumeClick();
      if (clicked && !this.rescue.isRescuing()) {
        if (WR.utils.dist(clicked.x, clicked.y, this.player.x, this.player.y) <= 78) {
          this._handleInteraction();
        } else {
          // Check if player clicked on a distant animal or switch to give helpful distance feedback
          const farAnimal = this.animals.findNearbyInjured(clicked.x, clicked.y, 28);
          const farSwitch = this.switches.findNearbySwitch(clicked.x, clicked.y, 28);
          if (farAnimal) {
            this.rescue.pushToast(`Move closer to ${farAnimal.name} and press [E] to rescue.`, '#ffd166', 2.0);
          } else if (farSwitch && !farSwitch.activated) {
            this.rescue.pushToast(`Move closer to ${farSwitch.name} and press [E] to activate.`, '#ffd166', 2.0);
          }
        }
      } else if (this.input.consumeAction() && !this.rescue.isRescuing()) {
        this._handleInteraction();
      }

      // Update active rescue
      const rescueOutcome = this.rescue.update(dt);
      if (this.rescue.isRescuing()) {
        this.state = WR.STATES.RESCUING;
      } else if (this.state === WR.STATES.RESCUING) {
        this.state = WR.STATES.PLAYING;
      }

      if (rescueOutcome.completedRescue) {
        this.player.triggerCarrying(2.0);
        if (this.animals.allRescued()) {
          this._completeCurrentLevel();
          return;
        }
      }

      // Check defeat conditions
      if (this.resources.isDefeated()) {
        this.state = WR.STATES.GAME_OVER;
        this.audio.playHurt();
        const reason =
          this.resources.health <= 0
            ? 'The ranger sustained too many terrain injuries. Watch for unstable ground and rockfalls!'
            : 'Time ran out before all wildlife could be reached!';
        this.ui.showGameOver(reason);
        return;
      }

      // Update Route Scanner preview
      const hoverTile = this.input.mouse.inside
        ? WR.utils.worldToTile(this.input.mouse.x, this.input.mouse.y)
        : null;
      this.route.updateRoutePreview(this.player, this.animals.animals, this.switches.switches, hoverTile);

      // Sync HUD
      this.ui.updateHUD({
        level: this.currentLevel,
        rescued: this.animals.getRescuedCount(),
        total: this.animals.getTotalCount(),
        resources: this.resources,
        routeEnabled: this.route.scannerEnabled
      });
    }

    _handleInteraction() {
      // 1. Check nearby injured animal
      const animal = this.animals.findNearbyInjured(this.player.x, this.player.y, 60);
      if (animal) {
        this.rescue.startRescue(animal);
        return;
      }

      // 2. Check nearby environmental switch
      const sw = this.switches.findNearbySwitch(this.player.x, this.player.y, 58);
      if (sw && !sw.activated) {
        this.player.triggerInteract();
        this.switches.activateSwitch(sw);
        this.resources.addScore(100);
        this.rescue.pushToast(sw.message, '#f5c85a', 2.8);
        return;
      }

      // 3. Check nearby Plank Anchor (consumes 1 Plank Gear)
      const anchor = this.terrain.findNearbyPlankAnchor(this.player.x, this.player.y, 58);
      if (anchor) {
        if (!this.resources.hasGear(1)) {
          this.rescue.pushToast('Need 1 Plank Gear to deploy walkway here!', '#ff7b6b', 2.4);
          this.audio.playWarning();
          return;
        }
        this.resources.consumeGear(1);
        this.player.triggerInteract();
        this.terrain.deployPlankAt(anchor.col, anchor.row);
        this.audio.playBridgeMove();
        this.resources.addScore(90);
        this.rescue.pushToast('Deployed temporary wooden walkway!', '#f5c85a', 2.6);
      }
    }

    _completeCurrentLevel() {
      const efficiency = this.route.getSafetyEfficiency();
      const timeBonus = Math.round(this.resources.timeLeft * 3);
      const supplyBonus = this.resources.medkits * 50 + this.resources.gear * 40;
      this.resources.addScore(timeBonus + supplyBonus);

      const totalScore = this.resources.score;
      const elapsed = this.resources.maxTime - this.resources.timeLeft;
      this.save.recordLevelComplete(this.currentLevel.number, totalScore, elapsed);
      this.audio.playLevelComplete();

      this.state = WR.STATES.LEVEL_COMPLETE;
      this.ui.showLevelComplete({
        level: this.currentLevel,
        score: totalScore,
        timeLeft: this.resources.timeLeft,
        efficiencyPct: Math.round(efficiency * 100),
        hasNext: this.currentLevel.number < this.levels.getTotalLevels()
      });
    }

    render() {
      const ctx = this.ctx;
      ctx.clearRect(0, 0, WR.GAME_WIDTH, WR.GAME_HEIGHT);

      if (this.state === WR.STATES.MAIN_MENU) {
        this._renderScenicSanctuary(ctx, false);
      } else if (this.state === WR.STATES.INTRO) {
        this._renderIntroScene(ctx);
      } else if (this.state === WR.STATES.VICTORY) {
        this._renderVictoryScene(ctx);
      } else {
        this.terrain.render(ctx);
        this.route.render(ctx, this.input.mouse);
        this.resources.renderCrates(ctx, this.globalTime);
        this.switches.render(ctx, this.player);
        this.animals.render(ctx, this.player);
        this.player.render(ctx);
        this.terrain.renderForegroundEffects(ctx);
        this._renderNearbyPlankPrompt(ctx);
        this._renderTerrainActionCue(ctx);
        this._renderTutorialTip(ctx);
        this.rescue.renderToasts(ctx);
      }

      if (this.transitionAlpha > 0) {
        ctx.fillStyle = `rgba(6, 16, 10, ${this.transitionAlpha})`;
        ctx.fillRect(0, 0, WR.GAME_WIDTH, WR.GAME_HEIGHT);
      }
    }

    _renderNearbyPlankPrompt(ctx) {
      const anchor = this.terrain.findNearbyPlankAnchor(this.player.x, this.player.y, 58);
      if (!anchor) return;
      const pos = WR.utils.tileToWorldCenter(anchor.col, anchor.row);
      ctx.save();
      ctx.fillStyle = 'rgba(10, 26, 17, 0.92)';
      ctx.strokeStyle = '#f5c85a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(pos.x - 74, pos.y - 44, 148, 22, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff3c4';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('[E] Deploy Plank (1 Gear)', pos.x, pos.y - 29);
      ctx.restore();
    }

    _renderTerrainActionCue(ctx) {
      const pTile = WR.utils.worldToTile(this.player.x, this.player.y);
      let cue = null;
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const t = this.terrain.getTile(pTile.col + dc, pTile.row + dr);
          if (t === WR.TERRAIN.JUMP_GAP) {
            cue = '[SPACE] Leap Stream Gap';
          } else if (t === WR.TERRAIN.CLIMB_ZONE) {
            cue = 'Climb Cliff Rope (Move Across)';
          }
        }
      }
      if (!cue) return;
      ctx.save();
      ctx.fillStyle = 'rgba(10, 26, 17, 0.88)';
      ctx.strokeStyle = '#5cc4e8';
      ctx.lineWidth = 1.4;
      const w = 186;
      ctx.beginPath();
      ctx.roundRect(this.player.x - w / 2, this.player.y - 54, w, 21, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#dff7ff';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(cue, this.player.x, this.player.y - 40);
      ctx.restore();
    }

    _renderTutorialTip(ctx) {
      const hints = this.currentLevel?.tutorialHints;
      if (!hints || hints.length === 0 || this.currentLevel.number > 2) return;
      const idx = Math.floor(this.globalTime / 7) % hints.length;
      ctx.save();
      ctx.fillStyle = 'rgba(8, 22, 14, 0.78)';
      ctx.beginPath();
      ctx.roundRect(WR.GAME_WIDTH / 2 - 360, WR.GAME_HEIGHT - 36, 720, 26, 8);
      ctx.fill();
      ctx.fillStyle = '#d7f2df';
      ctx.font = '12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`💡 Tip: ${hints[idx]}`, WR.GAME_WIDTH / 2, WR.GAME_HEIGHT - 19);
      ctx.restore();
    }

    _renderScenicSanctuary(ctx, isVictory) {
      const sky = ctx.createLinearGradient(0, 0, 0, WR.GAME_HEIGHT);
      sky.addColorStop(0, isVictory ? '#f29f58' : '#1b4952');
      sky.addColorStop(0.45, isVictory ? '#f6d383' : '#589b88');
      sky.addColorStop(1, '#265c37');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, WR.GAME_WIDTH, WR.GAME_HEIGHT);

      // Sun
      ctx.fillStyle = isVictory ? 'rgba(255, 240, 170, 0.9)' : 'rgba(255, 232, 165, 0.7)';
      ctx.beginPath();
      ctx.arc(980, 145, 58, 0, Math.PI * 2);
      ctx.fill();

      // Parallax Mountains
      ctx.fillStyle = '#2d4d4d';
      ctx.beginPath();
      ctx.moveTo(0, 390);
      ctx.lineTo(220, 190);
      ctx.lineTo(440, 330);
      ctx.lineTo(700, 150);
      ctx.lineTo(960, 320);
      ctx.lineTo(1160, 200);
      ctx.lineTo(1280, 350);
      ctx.lineTo(1280, 720);
      ctx.lineTo(0, 720);
      ctx.closePath();
      ctx.fill();

      // Waterfall & River
      ctx.fillStyle = '#4bb3db';
      ctx.fillRect(675, 250, 44, 210);
      ctx.fillStyle = 'rgba(225, 248, 255, 0.65)';
      const foam = Math.sin(this.globalTime * 6) * 4;
      ctx.beginPath();
      ctx.ellipse(697, 460 + foam * 0.3, 36, 12, 0, 0, Math.PI * 2);
      ctx.fill();

      // Foreground Rolling Meadow
      ctx.fillStyle = '#3b8244';
      ctx.beginPath();
      ctx.moveTo(0, 440);
      ctx.quadraticCurveTo(320, 405, 640, 445);
      ctx.quadraticCurveTo(960, 480, 1280, 430);
      ctx.lineTo(1280, 720);
      ctx.lineTo(0, 720);
      ctx.closePath();
      ctx.fill();

      // Sparkling River Bend
      ctx.fillStyle = '#287ca8';
      ctx.beginPath();
      ctx.moveTo(670, 455);
      ctx.bezierCurveTo(750, 520, 420, 610, 520, 720);
      ctx.lineTo(660, 720);
      ctx.bezierCurveTo(590, 610, 860, 520, 725, 455);
      ctx.closePath();
      ctx.fill();

      // Flying Birds
      ctx.strokeStyle = '#1b2e26';
      ctx.lineWidth = 2;
      for (const b of this.birds) {
        const wing = Math.sin(b.phase) * 5;
        ctx.beginPath();
        ctx.moveTo(b.x - 8, b.y + wing);
        ctx.quadraticCurveTo(b.x - 3, b.y - 4, b.x, b.y);
        ctx.quadraticCurveTo(b.x + 3, b.y - 4, b.x + 8, b.y + wing);
        ctx.stroke();
      }

      // Pine Trees Silhouette
      const treeXs = [80, 170, 260, 1020, 1110, 1200];
      for (const tx of treeXs) {
        ctx.fillStyle = '#1a472a';
        ctx.beginPath();
        ctx.moveTo(tx, 340);
        ctx.lineTo(tx - 38, 455);
        ctx.lineTo(tx + 38, 455);
        ctx.closePath();
        ctx.fill();
      }

      // Animated Wildlife in Sanctuary
      this.animals.drawAnimal(ctx, 'deer', 270, 540, 'idle', this.globalTime * 2);
      this.animals.drawAnimal(ctx, 'rabbit', 360, 560, 'idle', this.globalTime * 2.5);
      this.animals.drawAnimal(ctx, 'elephant', 910, 545, 'idle', this.globalTime * 1.8);
    }

    _renderIntroScene(ctx) {
      if (this.introSceneIdx === 0) {
        this._renderScenicSanctuary(ctx, false);
      } else if (this.introSceneIdx === 1) {
        this._renderScenicSanctuary(ctx, false);
        // Storm tint & emergency radio pulse
        ctx.fillStyle = 'rgba(20, 24, 34, 0.45)';
        ctx.fillRect(0, 0, WR.GAME_WIDTH, WR.GAME_HEIGHT);
        const pulse = (this.globalTime * 1.6) % 1;
        ctx.strokeStyle = `rgba(255, 115, 85, ${1 - pulse})`;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(640, 440, 20 + pulse * 140, 0, Math.PI * 2);
        ctx.stroke();
        this.player.drawRanger(ctx, 640, 470, 'interacting', this.globalTime, 1, 0);
      } else {
        // Reserve Map showing 5 rescue regions
        ctx.fillStyle = '#163626';
        ctx.fillRect(0, 0, WR.GAME_WIDTH, WR.GAME_HEIGHT);
        ctx.fillStyle = '#c8b07d';
        ctx.beginPath();
        ctx.roundRect(140, 70, 1000, 490, 24);
        ctx.fill();
        ctx.strokeStyle = '#75532a';
        ctx.lineWidth = 8;
        ctx.stroke();

        // Map regions & route path
        const pins = [
          { x: 280, y: 380, label: '1. Forest First Aid' },
          { x: 470, y: 240, label: '2. River Crossing' },
          { x: 680, y: 180, label: '3. Rocky Ridge' },
          { x: 840, y: 370, label: '4. Marshland' },
          { x: 1000, y: 250, label: '5. Wild Frontier' }
        ];
        ctx.strokeStyle = '#6e4720';
        ctx.lineWidth = 4;
        ctx.setLineDash([10, 7]);
        ctx.beginPath();
        pins.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.stroke();
        ctx.setLineDash([]);

        pins.forEach((p, idx) => {
          const glow = 0.6 + 0.4 * Math.sin(this.globalTime * 4 + idx);
          ctx.fillStyle = `rgba(232, 90, 79, ${glow})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 16, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#1f2e1f';
          ctx.font = 'bold 15px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(p.label, p.x, p.y - 26);
        });
      }
    }

    _renderVictoryScene(ctx) {
      this._renderScenicSanctuary(ctx, true);

      // All 7 recovered animals celebrating in the thriving reserve!
      this.animals.drawAnimal(ctx, 'deer', 210, 520, 'recovered', this.globalTime * 2.4);
      this.animals.drawAnimal(ctx, 'rabbit', 320, 565, 'recovered', this.globalTime * 2.8);
      this.animals.drawAnimal(ctx, 'fox', 430, 535, 'recovered', this.globalTime * 2.6);
      this.animals.drawAnimal(ctx, 'turtle', 530, 580, 'recovered', this.globalTime * 2.1);
      this.animals.drawAnimal(ctx, 'owl', 810, 515, 'recovered', this.globalTime * 2.5);
      this.animals.drawAnimal(ctx, 'monkey', 920, 560, 'recovered', this.globalTime * 2.7);
      this.animals.drawAnimal(ctx, 'elephant', 1050, 535, 'recovered', this.globalTime * 2.2);

      // Ranger standing proudly cheering in the center
      this.player.drawRanger(ctx, 640, 525, 'victory', this.globalTime, 1, 0);
    }
  }

  WR.GameEngine = GameEngine;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = GameEngine;
  }
})(typeof window !== 'undefined' ? window : globalThis);
