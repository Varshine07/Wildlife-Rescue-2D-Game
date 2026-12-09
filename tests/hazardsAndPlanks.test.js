const assert = require('assert');
const WR = require('../js/gameState.js');
const TerrainManager = require('../js/terrainManager.js');
const CollisionManager = require('../js/collisionManager.js');
const ResourceManager = require('../js/resourceManager.js');
const LevelManager = require('../js/levelManager.js');
const Player = require('../js/player.js');

const lm = new LevelManager();

// 1. Plank anchor deployment & gear cost (Level 2)
{
  const lvl2 = lm.getLevel(2);
  const terrain = new TerrainManager();
  terrain.loadLevel(lvl2);
  const resources = new ResourceManager();
  resources.loadLevel(lvl2);

  const anchorPos = WR.utils.tileToWorldCenter(9, 13);
  const found = terrain.findNearbyPlankAnchor(anchorPos.x, anchorPos.y);
  assert.ok(found, 'Plank anchor should be discoverable near (9,13)');
  assert.strictEqual(terrain.getTile(10, 13), WR.TERRAIN.DEEP_WATER);

  assert.strictEqual(resources.consumeGear(1), true);
  terrain.deployPlankAt(found.col, found.row);
  assert.strictEqual(terrain.getTile(10, 13), WR.TERRAIN.SAFE_BRIDGE);
  assert.strictEqual(terrain.getTile(11, 13), WR.TERRAIN.SAFE_BRIDGE);
  assert.strictEqual(terrain.findNearbyPlankAnchor(anchorPos.x, anchorPos.y), null, 'Deployed anchor should not trigger again');
}

// 2. Rockfall cycle & damage (Level 3)
{
  const lvl3 = lm.getLevel(3);
  const terrain = new TerrainManager();
  terrain.loadLevel(lvl3);
  const collision = new CollisionManager(terrain);
  const resources = new ResourceManager();
  resources.loadLevel(lvl3);
  const player = new Player(collision, terrain, resources, null);

  // Advance time into active rockfall phase (>= 0.78 * 7.5 = 5.85s)
  terrain.update(6.1, 3);
  const rf = terrain.rockfallZones[0];
  assert.ok(rf, 'Level 3 has rockfall zones');
  assert.strictEqual(rf.active, true, 'Rockfall should be active at 6.1s');
  assert.strictEqual(terrain.isHazardActiveAt(rf.col, rf.row), 'rockfall');

  const pos = WR.utils.tileToWorldCenter(rf.col, rf.row);
  player.x = pos.x;
  player.y = pos.y;
  const mockInput = {
    getMoveAxis: () => ({ dx: 0, dy: 0 }),
    isRunning: () => false,
    consumeJump: () => false
  };
  player.update(0.05, mockInput, null, null);
  assert.ok(resources.health < 100, 'Standing in active rockfall should damage ranger');
}

// 3. Timed marsh tide surges flood & recede (Level 5)
{
  const lvl5 = lm.getLevel(5);
  const terrain = new TerrainManager();
  terrain.loadLevel(lvl5);

  const tz = terrain.tideZones[0];
  assert.strictEqual(terrain.getTile(tz.col, tz.row), WR.TERRAIN.SHALLOW_WATER);

  // Advance into flooded phase (0.68..0.92 of 14s => ~10.0s)
  terrain.update(10.0, 5);
  assert.strictEqual(terrain.getTile(tz.col, tz.row), WR.TERRAIN.DEEP_WATER, 'Tide surge should flood tile');

  // Advance past flood (e.g. +3.5s => 13.5s, 0.96 of 14s)
  terrain.update(3.5, 5);
  assert.strictEqual(terrain.getTile(tz.col, tz.row), WR.TERRAIN.SHALLOW_WATER, 'Tide surge should recede');
}

// 4. Jump across gap & timer defeat check
{
  const lvl1 = lm.getLevel(1);
  const terrain = new TerrainManager();
  terrain.loadLevel(lvl1);
  const collision = new CollisionManager(terrain);
  const resources = new ResourceManager();
  resources.loadLevel(lvl1);
  const player = new Player(collision, terrain, resources, null);
  player.spawn(14, 13);

  const jumped = player.triggerJump(1, 0);
  assert.strictEqual(jumped, true, 'Player should jump eastward across safe path');
  assert.strictEqual(player.isJumping, true);

  resources.update(resources.maxTime + 1);
  assert.strictEqual(resources.isOutOfTime(), true);
  assert.strictEqual(resources.isDefeated(), true);
}

console.log('All hazards, planks, tides, and jump physics tests passed!');
