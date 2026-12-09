const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

// Build a lightweight browser DOM + Canvas 2D environment to run the real GameEngine end-to-end
function createMockElement(id = '') {
  const listeners = {};
  const attrs = {};
  const classes = new Set();
  return {
    id,
    innerHTML: '',
    textContent: '',
    value: '70',
    style: {},
    classList: {
      add: (c) => classes.add(c),
      remove: (c) => classes.delete(c),
      toggle: (c, force) => {
        if (force === undefined) {
          if (classes.has(c)) classes.delete(c);
          else classes.add(c);
        } else if (force) classes.add(c);
        else classes.delete(c);
      },
      contains: (c) => classes.has(c)
    },
    addEventListener: (evt, fn) => {
      listeners[evt] = listeners[evt] || [];
      listeners[evt].push(fn);
    },
    removeEventListener: () => {},
    click: () => (listeners.click || []).forEach((fn) => fn({ target: this })),
    blur: () => {},
    setAttribute: (k, v) => (attrs[k] = String(v)),
    getAttribute: (k) => attrs[k] || null,
    querySelector: () => createMockElement('qs'),
    querySelectorAll: () => [],
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 720 }),
    getContext: () => createMockCtx()
  };
}

function createMockCtx() {
  const grad = { addColorStop: () => {} };
  return {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'round',
    font: '12px sans-serif',
    textAlign: 'left',
    globalAlpha: 1,
    save: () => {},
    restore: () => {},
    clearRect: () => {},
    fillRect: () => {},
    strokeRect: () => {},
    beginPath: () => {},
    closePath: () => {},
    moveTo: () => {},
    lineTo: () => {},
    quadraticCurveTo: () => {},
    bezierCurveTo: () => {},
    arc: () => {},
    ellipse: () => {},
    roundRect: () => {},
    fill: () => {},
    stroke: () => {},
    drawImage: () => {},
    translate: () => {},
    rotate: () => {},
    setLineDash: () => {},
    fillText: () => {},
    measureText: (t) => ({ width: String(t).length * 7 }),
    createLinearGradient: () => grad
  };
}

const domIds = [
  'gameCanvas', 'ui-overlay', 'hud-overlay',
  'hud-level-num', 'hud-level-name', 'hud-rescued', 'hud-medkits',
  'hud-gear', 'hud-score', 'hud-timer', 'hud-health-bar', 'hud-health-val',
  'hud-stamina-bar', 'hud-stamina-val', 'hud-objective',
  'btn-route-toggle', 'btn-mute-hud', 'btn-restart-hud', 'btn-pause-hud'
];
const elements = new Map(domIds.map((id) => [id, createMockElement(id)]));
const storageMap = new Map();

const sandbox = {
  console,
  Math,
  Number,
  String,
  Boolean,
  Array,
  Object,
  Map,
  Set,
  Int32Array,
  Float64Array,
  Uint8Array,
  JSON,
  performance: { now: () => Date.now() },
  requestAnimationFrame: () => 1,
  cancelAnimationFrame: () => {},
  setTimeout: () => 1,
  clearTimeout: () => {},
  localStorage: {
    getItem: (k) => (storageMap.has(k) ? storageMap.get(k) : null),
    setItem: (k, v) => storageMap.set(k, String(v))
  },
  document: {
    readyState: 'complete',
    getElementById: (id) => elements.get(id) || createMockElement(id),
    createElement: (tag) => createMockElement(tag),
    addEventListener: () => {}
  },
  addEventListener: () => {},
  removeEventListener: () => {}
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
vm.createContext(sandbox);

const scripts = [
  'js/gameState.js',
  'js/saveManager.js',
  'js/audioManager.js',
  'js/inputManager.js',
  'js/terrainManager.js',
  'js/collisionManager.js',
  'js/routeManager.js',
  'js/switchManager.js',
  'js/resourceManager.js',
  'js/animalManager.js',
  'js/rescueManager.js',
  'js/player.js',
  'js/levelManager.js',
  'js/uiManager.js',
  'js/gameEngine.js'
];

for (const rel of scripts) {
  const code = fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');
  vm.runInContext(code, sandbox, { filename: rel });
}

const WR = sandbox.WR;
const engine = new WR.GameEngine(elements.get('gameCanvas'));

assert.strictEqual(engine.state, WR.STATES.MAIN_MENU);
engine.render();

// Start adventure -> Intro -> Skip Intro -> Level 1 Briefing -> Play
engine.handleUIAction('playStory');
assert.strictEqual(engine.state, WR.STATES.INTRO);
engine.render();

engine.handleUIAction('nextIntro');
assert.strictEqual(engine.introSceneIdx, 1);
engine.render();

engine.handleUIAction('nextIntro');
assert.strictEqual(engine.introSceneIdx, 2);
engine.render();

engine.handleUIAction('skipIntro');
assert.strictEqual(engine.state, WR.STATES.LEVEL_INTRO);
assert.strictEqual(engine.currentLevel.number, 1);

// Test Pause/Resume & Restart on Level 1
engine.handleUIAction('beginPlay');
assert.strictEqual(engine.state, WR.STATES.PLAYING);
engine.togglePause();
assert.strictEqual(engine.state, WR.STATES.PAUSED);
engine.togglePause();
assert.strictEqual(engine.state, WR.STATES.PLAYING);
engine.handleUIAction('restartLevel');
assert.strictEqual(engine.state, WR.STATES.PLAYING);

// Play through ALL 5 levels via actual GameEngine.update() & GameEngine.render()
for (let levelNum = 1; levelNum <= 5; levelNum++) {
  assert.strictEqual(engine.currentLevel.number, levelNum);
  assert.strictEqual(engine.state, WR.STATES.PLAYING);

  // Toggle Route Scanner ON
  engine.route.scannerEnabled = true;

  let guard = 0;
  while (engine.state !== WR.STATES.LEVEL_COMPLETE && guard < 40) {
    guard++;
    const pTile = WR.utils.worldToTile(engine.player.x, engine.player.y);

    // Find next target (animal first, then switch)
    let target = null;
    let targetPath = null;
    for (const a of engine.animals.animals) {
      if (a.rescued) continue;
      const res = engine.route.findSafestRoute(pTile.col, pTile.row, a.col, a.row);
      if (res && (!targetPath || res.totalCost < targetPath.totalCost)) {
        targetPath = res;
        target = a;
      }
    }
    if (!target) {
      for (const sw of engine.switches.switches) {
        if (sw.activated) continue;
        const res = engine.route.findSafestRoute(pTile.col, pTile.row, sw.col, sw.row);
        if (res && (!targetPath || res.totalCost < targetPath.totalCost)) {
          targetPath = res;
          target = sw;
        }
      }
    }
    assert.ok(target && targetPath, `Level ${levelNum}: Expected reachable target`);

    // Drive engine input along each waypoint tile
    for (let i = 1; i < targetPath.path.length; i++) {
      const wp = WR.utils.tileToWorldCenter(targetPath.path[i].col, targetPath.path[i].row);
      let ticks = 0;
      while (WR.utils.dist(engine.player.x, engine.player.y, wp.x, wp.y) > 6 && ticks < 180) {
        ticks++;
        const dx = wp.x - engine.player.x;
        const dy = wp.y - engine.player.y;
        engine.input.keysDown.clear();
        if (dx > 3) engine.input.keysDown.add('KeyD');
        else if (dx < -3) engine.input.keysDown.add('KeyA');
        if (dy > 3) engine.input.keysDown.add('KeyS');
        else if (dy < -3) engine.input.keysDown.add('KeyW');

        engine.update(0.05);
        engine.render();
        engine.input.endFrame();
      }
    }

    // Trigger [E] interaction at target
    engine.input.keysDown.clear();
    engine.input._onKeyDown({ code: 'KeyE', preventDefault() {} });
    engine.update(0.05);
    engine.render();
    engine.input.endFrame();

    // Wait out rescue animation if rescuing
    while (engine.state === WR.STATES.RESCUING) {
      engine.update(0.1);
      engine.render();
      engine.input.endFrame();
    }
  }

  assert.strictEqual(engine.state, WR.STATES.LEVEL_COMPLETE, `Level ${levelNum} should reach LEVEL_COMPLETE`);
  assert.strictEqual(engine.save.isLevelCompleted(levelNum), true, `Level ${levelNum} should be marked completed in SaveManager`);
  console.log(
    `[ENGINE PASS] Level ${levelNum} (${engine.currentLevel.name}): Rescued ${engine.animals.getRescuedCount()}/${engine.animals.getTotalCount()}, Score=${engine.resources.score}, HUD="${elements.get('hud-rescued').textContent}"`
  );

  // Advance to next level (or Victory after Level 5)
  engine.handleUIAction('nextLevel');
  if (levelNum < 5) {
    assert.strictEqual(engine.state, WR.STATES.LEVEL_INTRO);
    engine.handleUIAction('beginPlay');
  }
}

assert.strictEqual(engine.state, WR.STATES.VICTORY, 'After Level 5, GameEngine should enter VICTORY state');
engine.render();
const victoryHtml = elements.get('ui-overlay').innerHTML;
assert.ok(victoryHtml.includes('EVERY LIFE MATTERS'), 'Victory overlay displays EVERY LIFE MATTERS');
assert.ok(victoryHtml.includes('RESCUE COMPLETE'), 'Victory overlay displays RESCUE COMPLETE');
assert.ok(victoryHtml.includes('YOU ARE A GUARDIAN OF THE WILD'), 'Victory overlay displays YOU ARE A GUARDIAN OF THE WILD');
console.log('[ENGINE PASS] Final VICTORY sequence verified with all required text and SaveManager total score:', engine.save.getTotalScore());
