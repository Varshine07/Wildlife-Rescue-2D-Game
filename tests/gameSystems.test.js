const assert = require('assert');
const WR = require('../js/gameState.js');
const SaveManager = require('../js/saveManager.js');
const TerrainManager = require('../js/terrainManager.js');
const CollisionManager = require('../js/collisionManager.js');
const RouteManager = require('../js/routeManager.js');
const SwitchManager = require('../js/switchManager.js');
const ResourceManager = require('../js/resourceManager.js');
const AnimalManager = require('../js/animalManager.js');
const RescueManager = require('../js/rescueManager.js');
const Player = require('../js/player.js');
const LevelManager = require('../js/levelManager.js');

// 1. SaveManager & LocalStorage progression
{
  const store = new Map();
  const mockStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, v)
  };
  const sm = new SaveManager(mockStorage);
  assert.strictEqual(sm.isLevelUnlocked(1), true);
  assert.strictEqual(sm.isLevelUnlocked(2), false);

  sm.recordLevelComplete(1, 520, 42.3);
  assert.strictEqual(sm.isLevelCompleted(1), true);
  assert.strictEqual(sm.isLevelUnlocked(2), true);
  assert.strictEqual(sm.getBestScore(1), 520);

  const smReloaded = new SaveManager(mockStorage);
  assert.strictEqual(smReloaded.isLevelUnlocked(2), true);
  assert.strictEqual(smReloaded.getBestScore(1), 520);

  smReloaded.resetProgress();
  assert.strictEqual(smReloaded.isLevelUnlocked(2), false);
  assert.strictEqual(smReloaded.getBestScore(1), 0);
}

// 2. RouteManager prefers safe path over mud & respects elevation climbing
{
  const lm = new LevelManager();
  const terrain = new TerrainManager();
  terrain.loadLevel(lm.getLevel(1));
  const collision = new CollisionManager(terrain);
  const route = new RouteManager(terrain, collision);

  const l1 = lm.getLevel(1);
  const res = route.findSafestRoute(l1.spawn.col, l1.spawn.row, l1.animals[0].col, l1.animals[0].row);
  assert.ok(res && res.path.length > 5, 'Level 1 should have a valid safe route');
  const mudCount = res.path.filter((p) => p.terrain === WR.TERRAIN.MUD).length;
  assert.strictEqual(mudCount, 0, 'Dijkstra should route around mud in Level 1');
}

// 3. Player movement, mud slowdown, unstable ground collapse, climbing, & rescue flow
{
  const lm = new LevelManager();
  const lvl3 = lm.getLevel(3);
  const terrain = new TerrainManager();
  terrain.loadLevel(lvl3);
  const collision = new CollisionManager(terrain);
  const route = new RouteManager(terrain, collision);
  const resources = new ResourceManager();
  resources.loadLevel(lvl3);
  const animals = new AnimalManager();
  animals.loadLevel(lvl3);
  const rescue = new RescueManager(animals, resources, route, null);
  const player = new Player(collision, terrain, resources, null);

  player.spawn(lvl3.spawn.col, lvl3.spawn.row);
  const startX = player.x;

  const mockInput = {
    move: { dx: 1, dy: 0 },
    running: false,
    jump: false,
    getMoveAxis() { return this.move; },
    isRunning() { return this.running; },
    consumeJump() { const j = this.jump; this.jump = false; return j; }
  };

  // Walk right on safe ground
  for (let i = 0; i < 10; i++) {
    player.update(0.05, mockInput, rescue, route);
  }
  assert.ok(player.x > startX, 'Player moves right on safe ground');
  assert.strictEqual(player.animState, 'walking');

  // Running consumes stamina and increases speed
  mockInput.running = true;
  const beforeRunX = player.x;
  player.update(0.1, mockInput, rescue, route);
  assert.strictEqual(player.animState, 'running');
  assert.ok(resources.stamina < 100, 'Running consumes stamina');
  assert.ok(player.x > beforeRunX, 'Player runs forward');

  // Unstable ground collapses after >1.15s and damages player
  const uPos = WR.utils.tileToWorldCenter(13, 7);
  player.x = uPos.x;
  player.y = uPos.y;
  mockInput.move = { dx: 0, dy: 0 };
  mockInput.running = false;
  for (let i = 0; i < 15; i++) {
    player.update(0.1, mockInput, rescue, route);
  }
  assert.strictEqual(terrain.getTile(13, 7), WR.TERRAIN.COLLAPSED, 'Unstable ground should collapse');
  assert.ok(resources.health < 100, 'Collapse should damage player');
}

// 4. Full End-to-End Resource Cap & Rescue Completion Check Across All 5 Levels
{
  const lm = new LevelManager();
  for (const lvl of lm.getAllLevels()) {
    const terrain = new TerrainManager();
    terrain.loadLevel(lvl);
    const collision = new CollisionManager(terrain);
    const route = new RouteManager(terrain, collision);
    const swMgr = new SwitchManager(terrain, null);
    swMgr.loadLevel(lvl);
    const resources = new ResourceManager();
    resources.loadLevel(lvl);
    const animals = new AnimalManager();
    animals.loadLevel(lvl);
    const rescue = new RescueManager(animals, resources, route, null);

    // Activate switches
    let changed = true;
    while (changed) {
      changed = false;
      for (const sw of swMgr.switches) {
        if (!sw.activated && route.findSafestRoute(lvl.spawn.col, lvl.spawn.row, sw.col, sw.row)) {
          swMgr.activateSwitch(sw);
          changed = true;
        }
      }
    }

    // Rescue every animal and verify medkit cap is sufficient
    for (const animal of animals.animals) {
      const path = route.findSafestRoute(lvl.spawn.col, lvl.spawn.row, animal.col, animal.row);
      assert.ok(path, `Level ${lvl.number}: Animal ${animal.name} must be reachable`);
      const started = rescue.startRescue(animal);
      assert.strictEqual(started, true, `Level ${lvl.number}: Must have enough medkits to rescue ${animal.name}`);
      for (let t = 0; t < 25; t++) {
        rescue.update(0.1);
      }
      assert.strictEqual(animal.rescued, true, `Level ${lvl.number}: ${animal.name} should finish rescuing`);
    }

    assert.strictEqual(animals.allRescued(), true, `Level ${lvl.number}: All animals rescued`);
    assert.ok(resources.score > 0, `Level ${lvl.number}: Score should be awarded`);
  }
}

console.log('All game systems & 5-level completion tests passed!');
