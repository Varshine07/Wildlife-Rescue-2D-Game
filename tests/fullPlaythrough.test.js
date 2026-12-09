const assert = require('assert');
const WR = require('../js/gameState.js');
const TerrainManager = require('../js/terrainManager.js');
const CollisionManager = require('../js/collisionManager.js');
const RouteManager = require('../js/routeManager.js');
const SwitchManager = require('../js/switchManager.js');
const ResourceManager = require('../js/resourceManager.js');
const AnimalManager = require('../js/animalManager.js');
const RescueManager = require('../js/rescueManager.js');
const Player = require('../js/player.js');
const LevelManager = require('../js/levelManager.js');

function walkPathWithPhysics(player, path, terrain, resources, rescue, route) {
  const dt = 0.05;
  for (let i = 1; i < path.length; i++) {
    const target = WR.utils.tileToWorldCenter(path[i].col, path[i].row);
    let steps = 0;
    while (WR.utils.dist(player.x, player.y, target.x, target.y) > 5 && steps < 180) {
      const dx = target.x - player.x;
      const dy = target.y - player.y;
      const len = Math.hypot(dx, dy) || 1;
      const mockInput = {
        getMoveAxis: () => ({ dx: dx / len, dy: dy / len }),
        isRunning: () => false,
        consumeJump: () => false
      };
      terrain.update(dt, 1);
      resources.update(dt);
      player.update(dt, mockInput, rescue, route);
      const crate = resources.collectCrateAt(player.x, player.y);
      if (crate) player.triggerCarrying(1.5);
      steps++;
    }
    assert.ok(
      WR.utils.dist(player.x, player.y, target.x, target.y) <= 8,
      `Ranger got stuck trying to reach (${path[i].col},${path[i].row}) from (${Math.round(player.x)},${Math.round(player.y)})`
    );
  }
}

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
  const player = new Player(collision, terrain, resources, null);

  player.spawn(lvl.spawn.col, lvl.spawn.row);

  let safetyLoop = 0;
  while (!animals.allRescued() && safetyLoop < 30) {
    safetyLoop++;
    const pTile = WR.utils.worldToTile(player.x, player.y);

    // Prefer nearest reachable unrescued animal; otherwise nearest reachable unactivated switch
    let goal = null;
    let goalType = null;
    let bestPath = null;

    for (const a of animals.animals) {
      if (a.rescued) continue;
      const res = route.findSafestRoute(pTile.col, pTile.row, a.col, a.row);
      if (res && (!bestPath || res.totalCost < bestPath.totalCost)) {
        bestPath = res;
        goal = a;
        goalType = 'animal';
      }
    }

    if (!goal) {
      for (const sw of swMgr.switches) {
        if (sw.activated) continue;
        const res = route.findSafestRoute(pTile.col, pTile.row, sw.col, sw.row);
        if (res && (!bestPath || res.totalCost < bestPath.totalCost)) {
          bestPath = res;
          goal = sw;
          goalType = 'switch';
        }
      }
    }

    assert.ok(goal && bestPath, `Level ${lvl.number}: No reachable animal or switch from (${pTile.col},${pTile.row})`);

    walkPathWithPhysics(player, bestPath.path, terrain, resources, rescue, route);

    if (goalType === 'switch') {
      assert.strictEqual(swMgr.activateSwitch(goal), true, `Level ${lvl.number}: Activate ${goal.name}`);
    } else if (goalType === 'animal') {
      assert.strictEqual(rescue.startRescue(goal), true, `Level ${lvl.number}: Start rescue ${goal.name}`);
      while (rescue.isRescuing()) {
        rescue.update(0.1);
      }
      assert.strictEqual(goal.rescued, true, `Level ${lvl.number}: Finish rescue ${goal.name}`);
    }
  }

  assert.strictEqual(animals.allRescued(), true, `Level ${lvl.number} must finish with all animals rescued`);
  assert.ok(resources.health > 0, `Level ${lvl.number} finished with HP=${resources.health}`);
  assert.ok(!resources.isOutOfTime(), `Level ${lvl.number} finished with timeLeft=${resources.timeLeft.toFixed(1)}s`);
  console.log(
    `[PASS] Level ${lvl.number} (${lvl.name}): rescued ${animals.getRescuedCount()}/${animals.getTotalCount()}, HP=${Math.ceil(resources.health)}, timeLeft=${resources.timeLeft.toFixed(1)}s, score=${resources.score}`
  );
}
