const assert = require('assert');
const WR = require('../js/gameState.js');
const LevelManager = require('../js/levelManager.js');

// Verify all required 10 game states exist
const expectedStates = [
  'MAIN_MENU',
  'INTRO',
  'LEVEL_INTRO',
  'PLAYING',
  'INTERACTING',
  'RESCUING',
  'PAUSED',
  'LEVEL_COMPLETE',
  'GAME_OVER',
  'VICTORY'
];
for (const s of expectedStates) {
  assert.strictEqual(WR.STATES[s], s, `Missing state ${s}`);
}

// Verify all 8 core terrain types exist with valid metadata
const expectedTerrains = [
  'safe_ground',
  'mud',
  'deep_water',
  'rocky_ground',
  'unstable_ground',
  'fallen_tree',
  'steep_slope',
  'safe_bridge'
];
for (const t of expectedTerrains) {
  assert.ok(WR.TERRAIN_INFO[t], `Missing terrain metadata for ${t}`);
}

// Verify 5 distinct levels and increasing wildlife rescue scope
const lm = new LevelManager();
const all = lm.getAllLevels();
assert.strictEqual(all.length, 5);
assert.deepStrictEqual(
  all.map((l) => l.animals.length),
  [1, 2, 3, 4, 5],
  'Levels 1..5 should rescue 1, 2, 3, 4, and 5 animals respectively'
);

console.log('All game states, terrain definitions, and level metadata checks passed!');
