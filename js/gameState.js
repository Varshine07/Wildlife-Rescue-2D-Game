(function (global) {
  'use strict';

  const WR = (global.WR = global.WR || {});

  WR.GAME_WIDTH = 1280;
  WR.GAME_HEIGHT = 720;
  WR.TILE_SIZE = 40;
  WR.GRID_COLS = 32; // 32 * 40 = 1280
  WR.GRID_ROWS = 18; // 18 * 40 = 720
  WR.PLAY_START_ROW = 2; // Top 80px reserved for canopy & floating HUD

  WR.STATES = Object.freeze({
    MAIN_MENU: 'MAIN_MENU',
    INTRO: 'INTRO',
    LEVEL_INTRO: 'LEVEL_INTRO',
    PLAYING: 'PLAYING',
    INTERACTING: 'INTERACTING',
    RESCUING: 'RESCUING',
    PAUSED: 'PAUSED',
    LEVEL_COMPLETE: 'LEVEL_COMPLETE',
    GAME_OVER: 'GAME_OVER',
    VICTORY: 'VICTORY'
  });

  WR.TERRAIN = Object.freeze({
    SAFE_GROUND: 'safe_ground',
    TRAIL: 'trail',
    MUD: 'mud',
    DEEP_WATER: 'deep_water',
    SHALLOW_WATER: 'shallow_water',
    ROCKY_GROUND: 'rocky_ground',
    UNSTABLE_GROUND: 'unstable_ground',
    COLLAPSED: 'collapsed',
    FALLEN_TREE: 'fallen_tree',
    STEEP_SLOPE: 'steep_slope',
    CLIMB_ZONE: 'climb_zone',
    SAFE_BRIDGE: 'safe_bridge',
    JUMP_GAP: 'jump_gap',
    CLIFF_WALL: 'cliff_wall',
    CLOSED_GATE: 'closed_gate',
    ROCKFALL_ZONE: 'rockfall_zone',
    BUSH_WALL: 'bush_wall'
  });

  // Character codes used in compact ASCII level blueprints
  WR.TILE_CHAR_MAP = Object.freeze({
    '.': WR.TERRAIN.SAFE_GROUND,
    '=': WR.TERRAIN.TRAIL,
    'm': WR.TERRAIN.MUD,
    '~': WR.TERRAIN.DEEP_WATER,
    'w': WR.TERRAIN.SHALLOW_WATER,
    'r': WR.TERRAIN.ROCKY_GROUND,
    'u': WR.TERRAIN.UNSTABLE_GROUND,
    'T': WR.TERRAIN.FALLEN_TREE,
    's': WR.TERRAIN.STEEP_SLOPE,
    'C': WR.TERRAIN.CLIMB_ZONE,
    'B': WR.TERRAIN.SAFE_BRIDGE,
    'J': WR.TERRAIN.JUMP_GAP,
    '#': WR.TERRAIN.CLIFF_WALL,
    'G': WR.TERRAIN.CLOSED_GATE,
    'F': WR.TERRAIN.ROCKFALL_ZONE,
    'Y': WR.TERRAIN.BUSH_WALL
  });

  WR.TERRAIN_INFO = Object.freeze({
    safe_ground: {
      name: 'Safe Meadow',
      safety: 'SAFE',
      color: '#4ea854',
      speedMult: 1.0,
      staminaCost: 0,
      canRun: true,
      passable: true,
      routeCost: 1.0,
      desc: 'Firm natural ground. Full speed and stamina recovery.'
    },
    trail: {
      name: 'Ranger Trail',
      safety: 'SAFE',
      color: '#c9a66b',
      speedMult: 1.08,
      staminaCost: 0,
      canRun: true,
      passable: true,
      routeCost: 0.9,
      desc: 'Cleared ranger path. Fastest, safest route.'
    },
    safe_bridge: {
      name: 'Wooden Bridge',
      safety: 'SAFE',
      color: '#9c6b3b',
      speedMult: 1.0,
      staminaCost: 0,
      canRun: true,
      passable: true,
      routeCost: 1.0,
      desc: 'Sturdy timber crossing over water or bog.'
    },
    mud: {
      name: 'Deep Mud',
      safety: 'CAUTION',
      color: '#6b4f35',
      speedMult: 0.44,
      staminaCost: 10,
      canRun: false,
      passable: true,
      routeCost: 4.5,
      desc: 'Thick bog mud. Slows movement and drains stamina.'
    },
    shallow_water: {
      name: 'Shallow Ford',
      safety: 'CAUTION',
      color: '#4b9ec2',
      speedMult: 0.72,
      staminaCost: 4,
      canRun: false,
      passable: true,
      routeCost: 2.3,
      desc: 'Ankle-deep stream crossing. Safe if traversed calmly.'
    },
    rocky_ground: {
      name: 'Rocky Scree',
      safety: 'CAUTION',
      color: '#889196',
      speedMult: 0.68,
      staminaCost: 4.5,
      canRun: false,
      passable: true,
      routeCost: 2.6,
      desc: 'Uneven mountain stones. Drains mild stamina.'
    },
    unstable_ground: {
      name: 'Unstable Ground',
      safety: 'HAZARD',
      color: '#d9913b',
      speedMult: 0.8,
      staminaCost: 8,
      canRun: false,
      passable: true,
      routeCost: 7.5,
      desc: 'Cracked earth! Collapses after ~1.1s under weight.'
    },
    rockfall_zone: {
      name: 'Rockfall Zone',
      safety: 'HAZARD',
      color: '#d9534f',
      speedMult: 0.85,
      staminaCost: 5,
      canRun: true,
      passable: true,
      routeCost: 8.5,
      desc: 'Periodic falling boulders! Wait for clear window or detour.'
    },
    climb_zone: {
      name: 'Climbing Route',
      safety: 'CAUTION',
      color: '#b8864b',
      speedMult: 0.56,
      staminaCost: 11,
      canRun: false,
      passable: true,
      routeCost: 2.2,
      desc: 'Anchored cliff handholds. Climb safely using W/S.'
    },
    jump_gap: {
      name: 'Stream Gap',
      safety: 'CAUTION',
      color: '#61b5cf',
      speedMult: 0.75,
      staminaCost: 0,
      canRun: false,
      passable: true,
      routeCost: 2.0,
      desc: 'Narrow gap. Press SPACE to leap safely across.'
    },
    deep_water: {
      name: 'Deep Water',
      safety: 'BLOCKED',
      color: '#1e699c',
      speedMult: 0,
      staminaCost: 0,
      canRun: false,
      passable: false,
      routeCost: Infinity,
      desc: 'Fast-flowing deep river. Needs a bridge or switch.'
    },
    fallen_tree: {
      name: 'Fallen Tree',
      safety: 'BLOCKED',
      color: '#5c3c22',
      speedMult: 0,
      staminaCost: 0,
      canRun: false,
      passable: false,
      routeCost: Infinity,
      desc: 'Massive fallen trunk blocking the path.'
    },
    steep_slope: {
      name: 'Steep Slope',
      safety: 'HAZARD',
      color: '#736d68',
      speedMult: 0.35,
      staminaCost: 14,
      canRun: false,
      passable: false,
      routeCost: Infinity,
      desc: 'Too steep to climb directly! Find a climbing route.'
    },
    cliff_wall: {
      name: 'Cliff Wall',
      safety: 'BLOCKED',
      color: '#464d52',
      speedMult: 0,
      staminaCost: 0,
      canRun: false,
      passable: false,
      routeCost: Infinity,
      desc: 'Sheer rock wall. Impassable.'
    },
    closed_gate: {
      name: 'Locked Barrier',
      safety: 'BLOCKED',
      color: '#7f5434',
      speedMult: 0,
      staminaCost: 0,
      canRun: false,
      passable: false,
      routeCost: Infinity,
      desc: 'Reserve gate. Activate the matching environmental switch.'
    },
    collapsed: {
      name: 'Collapsed Pit',
      safety: 'BLOCKED',
      color: '#2b1f18',
      speedMult: 0,
      staminaCost: 0,
      canRun: false,
      passable: false,
      routeCost: Infinity,
      desc: 'Collapsed unstable ground. Cannot cross.'
    },
    bush_wall: {
      name: 'Dense Thicket',
      safety: 'BLOCKED',
      color: '#22592c',
      speedMult: 0,
      staminaCost: 0,
      canRun: false,
      passable: false,
      routeCost: Infinity,
      desc: 'Thick sanctuary undergrowth. Route around it.'
    }
  });

  WR.utils = {
    clamp(val, min, max) {
      return Math.max(min, Math.min(max, val));
    },
    lerp(a, b, t) {
      return a + (b - a) * t;
    },
    dist(x1, y1, x2, y2) {
      return Math.hypot(x2 - x1, y2 - y1);
    },
    formatTime(seconds) {
      const s = Math.max(0, Math.ceil(seconds));
      const m = Math.floor(s / 60);
      const rem = s % 60;
      return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
    },
    tileToWorldCenter(col, row) {
      return {
        x: col * WR.TILE_SIZE + WR.TILE_SIZE / 2,
        y: row * WR.TILE_SIZE + WR.TILE_SIZE / 2
      };
    },
    worldToTile(x, y) {
      return {
        col: WR.utils.clamp(Math.floor(x / WR.TILE_SIZE), 0, WR.GRID_COLS - 1),
        row: WR.utils.clamp(Math.floor(y / WR.TILE_SIZE), 0, WR.GRID_ROWS - 1)
      };
    }
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = WR;
  }
})(typeof window !== 'undefined' ? window : globalThis);
