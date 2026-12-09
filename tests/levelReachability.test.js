const assert = require('assert');
const WR = require('../js/gameState.js');
const TerrainManager = require('../js/terrainManager.js');
const CollisionManager = require('../js/collisionManager.js');
const RouteManager = require('../js/routeManager.js');
const SwitchManager = require('../js/switchManager.js');
const LevelManager = require('../js/levelManager.js');

function simulateLevelReachability(level) {
  const terrain = new TerrainManager();
  terrain.loadLevel(level);
  const collision = new CollisionManager(terrain);
  const route = new RouteManager(terrain, collision);
  const swMgr = new SwitchManager(terrain, null);
  swMgr.loadLevel(level);

  const initiallyReachable = level.animals.filter((a) =>
    Boolean(route.findSafestRoute(level.spawn.col, level.spawn.row, a.col, a.row))
  ).length;

  // Iteratively activate any reachable switches until fixed point
  let changed = true;
  while (changed) {
    changed = false;
    for (const sw of swMgr.switches) {
      if (sw.activated) continue;
      const res = route.findSafestRoute(level.spawn.col, level.spawn.row, sw.col, sw.row);
      if (res) {
        swMgr.activateSwitch(sw);
        changed = true;
      }
    }
  }

  // Verify every animal is reachable
  const unreachable = [];
  for (const a of level.animals) {
    const res = route.findSafestRoute(level.spawn.col, level.spawn.row, a.col, a.row);
    if (!res) {
      unreachable.push(a);
    }
  }

  // Verify every crate is reachable
  const unreachableCrates = [];
  for (const c of level.crates || []) {
    const res = route.findSafestRoute(level.spawn.col, level.spawn.row, c.col, c.row);
    if (!res) unreachableCrates.push(c);
  }

  return {
    initiallyReachable,
    totalAnimals: level.animals.length,
    unreachable,
    unreachableCrates,
    activatedSwitches: swMgr.switches.filter((s) => s.activated).length,
    totalSwitches: swMgr.switches.length
  };
}

const lm = new LevelManager();
for (const lvl of lm.getAllLevels()) {
  assert.strictEqual(lvl.map.length, WR.GRID_ROWS, `Level ${lvl.number} row count`);
  lvl.map.forEach((row, idx) => {
    assert.strictEqual(row.length, WR.GRID_COLS, `Level ${lvl.number} row ${idx} length`);
  });

  const result = simulateLevelReachability(lvl);
  console.log(
    `Level ${lvl.number} (${lvl.name}): initial ${result.initiallyReachable}/${result.totalAnimals}, switches ${result.activatedSwitches}/${result.totalSwitches}, unreachable animals: ${result.unreachable.length}, unreachable crates: ${result.unreachableCrates.length}`
  );
  assert.strictEqual(result.unreachable.length, 0, `Level ${lvl.number} has unreachable animals`);
  assert.strictEqual(result.unreachableCrates.length, 0, `Level ${lvl.number} has unreachable crates`);
  assert.strictEqual(result.activatedSwitches, result.totalSwitches, `Level ${lvl.number} has unreachable switches`);
}
