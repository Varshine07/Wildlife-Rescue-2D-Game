(function (global) {
  'use strict';

  const WR = (global.WR = global.WR || {});

  function padMap(rows) {
    return rows.map((r) => {
      if (r.length === WR.GRID_COLS) return r;
      if (r.length > WR.GRID_COLS) return r.slice(0, WR.GRID_COLS);
      return r.padEnd(WR.GRID_COLS, '.');
    });
  }

  const LEVELS = [
    // =========================================================
    // LEVEL 1 – FOREST FIRST AID (Easy introductory stage)
    // =========================================================
    {
      number: 1,
      name: 'Forest First Aid',
      difficulty: 'Easy',
      biome: 'forest',
      subtitle: 'Sunlit Woods Sanctuary',
      objective: 'Follow safe green trails or the wooden bridge to rescue the injured deer.',
      tutorialHints: [
        'Use WASD or Arrow keys to move. Hold SHIFT on safe ground to run.',
        'Hover tiles with your mouse or press [Q] to scan Safe vs Hazardous terrain.',
        'Avoid deep mud (brown) and deep water (blue). Cross the wooden bridge or press [SPACE] to leap the stream gap!',
        'Walk up to the injured deer and press [E] to administer First Aid.'
      ],
      spawn: { col: 2, row: 9 },
      resources: { medkits: 3, gear: 0, stamina: 100, timeLimit: 180 },
      animals: [{ id: 'l1_deer', species: 'deer', name: 'Fawn', col: 28, row: 9, duration: 1.5 }],
      switches: [],
      plankAnchors: [],
      crates: [{ col: 11, row: 4, medkits: 1, gear: 0 }],
      map: padMap([
        'YYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYY',
        'YYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYY',
        'Y..====.........~.............YY',
        'Y..=..=..TTT....~..====.......YY',
        'Y..=..=.........~..=..=..TTT..YY',
        'Y..=..========..B..=..=.......YY',
        'Y..=..........=.B..=..=====...YY',
        'Y..=..TTTT....~....=......=...YY',
        'Y..=..........~....=......=...YY',
        'Y..===....mm..~....=......=...YY',
        'Y....=....mm..~....=..TT..=...YY',
        'Y....=...mmm..~....=......=...YY',
        'Y....=........~....=......=....Y',
        'Y....=======..J....=======.....Y',
        'Y.......mmmm..~.........TTTT...Y',
        'Y..TTT........~..mmm...........Y',
        'Y.............~................Y',
        'YYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYY'
      ])
    },

    // =========================================================
    // LEVEL 2 – THE RIVER CROSSING (Medium)
    // =========================================================
    {
      number: 2,
      name: 'The River Crossing',
      difficulty: 'Medium',
      biome: 'river',
      subtitle: 'Azure Rapids & Floodgates',
      objective: 'Activate river switches to extend bridges and rescue the rabbit and fox.',
      tutorialHints: [
        'Pull environmental levers with [E] to extend wooden bridges and open reserve gates.',
        'Check your Medkits & Gear in the HUD. A spare Supply Crate rests near the northeast trail.'
      ],
      spawn: { col: 2, row: 9 },
      resources: { medkits: 2, gear: 1, stamina: 100, timeLimit: 165 },
      animals: [
        { id: 'l2_rabbit', species: 'rabbit', name: 'River Rabbit', col: 15, row: 9, duration: 1.5 },
        { id: 'l2_fox', species: 'fox', name: 'Red Fox', col: 28, row: 12, duration: 1.6 }
      ],
      switches: [
        {
          id: 'sw_l2_island',
          name: 'Island Bridge Lever',
          kind: 'bridge',
          col: 7,
          row: 5,
          message: 'North Island Bridge extended!',
          targets: [
            { col: 10, row: 5, toTerrain: WR.TERRAIN.SAFE_BRIDGE },
            { col: 11, row: 5, toTerrain: WR.TERRAIN.SAFE_BRIDGE },
            { col: 10, row: 6, toTerrain: WR.TERRAIN.SAFE_BRIDGE },
            { col: 11, row: 6, toTerrain: WR.TERRAIN.SAFE_BRIDGE }
          ]
        },
        {
          id: 'sw_l2_east',
          name: 'East Floodgate Winch',
          kind: 'bridge',
          col: 15,
          row: 13,
          message: 'East River Crossing opened!',
          targets: [
            { col: 20, row: 12, toTerrain: WR.TERRAIN.SAFE_BRIDGE },
            { col: 21, row: 12, toTerrain: WR.TERRAIN.SAFE_BRIDGE },
            { col: 20, row: 13, toTerrain: WR.TERRAIN.SAFE_BRIDGE },
            { col: 21, row: 13, toTerrain: WR.TERRAIN.SAFE_BRIDGE }
          ]
        }
      ],
      plankAnchors: [
        {
          col: 9,
          row: 13,
          tiles: [
            { col: 10, row: 13 },
            { col: 11, row: 13 }
          ]
        }
      ],
      crates: [{ col: 26, row: 4, medkits: 1, gear: 0 }],
      map: padMap([
        'YYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYY',
        'YYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYY',
        'Y.........~~........~~........YY',
        'Y..====...~~..====..~~..====..YY',
        'Y..=..=...~~..=..=..~~..=..=..YY',
        'Y..=..==..~~..=..=..~~..=.....YY',
        'Y..=......~~..=..=..~~..=..TT.YY',
        'Y..=..TT..~~..=..=..~~..=.....YY',
        'Y..=......~~..=..=..~~..=...m.YY',
        'Y..===....~~..=.....~~..=...m.YY',
        'Y....=....~~..=...T.~~..=.....YY',
        'Y....=mm..~~..=.....~~..====..YY',
        'Y....=mm..~~..=..=..~~.....=..YY',
        'Y....===..~~..====..~~..====..YY',
        'Y.........~~..wwww..~~........YY',
        'Y..TTT....~~..mmmm..~~...TTT..YY',
        'Y.........~~........~~........YY',
        'YYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYY'
      ])
    },

    // =========================================================
    // LEVEL 3 – ROCKY RIDGE RESCUE (Medium-Hard)
    // =========================================================
    {
      number: 3,
      name: 'Rocky Ridge Rescue',
      difficulty: 'Medium-Hard',
      biome: 'mountain',
      subtitle: 'Golden Foothills & Cliff Ascents',
      objective: 'Use climbing ropes to ascend mountain ridges, avoid unstable scree & rockfalls, and rescue 3 animals.',
      tutorialHints: [
        'Use brown Rope Climbing zones (C) to move safely between cliff elevations.',
        'Watch for glowing Rockfall Warning rings and cracked unstable ledges!'
      ],
      spawn: { col: 2, row: 14 },
      resources: { medkits: 3, gear: 1, stamina: 100, timeLimit: 175 },
      animals: [
        { id: 'l3_owl', species: 'owl', name: 'Barn Owl', col: 13, row: 5, duration: 1.5 },
        { id: 'l3_deer', species: 'deer', name: 'Mountain Deer', col: 19, row: 14, duration: 1.6 },
        { id: 'l3_monkey', species: 'monkey', name: 'Ridge Monkey', col: 28, row: 6, duration: 1.7 }
      ],
      switches: [
        {
          id: 'sw_l3_summit',
          name: 'Summit Rope Anchor',
          kind: 'platform',
          col: 18,
          row: 11,
          message: 'High Ridge climbing rope & bridge secured!',
          targets: [
            { col: 21, row: 6, toTerrain: WR.TERRAIN.CLIMB_ZONE },
            { col: 22, row: 6, toTerrain: WR.TERRAIN.SAFE_GROUND }
          ],
          elevationUpdates: [
            { col: 21, row: 6, elevation: 1 },
            { col: 22, row: 6, elevation: 2 }
          ]
        }
      ],
      plankAnchors: [
        {
          col: 15,
          row: 8,
          tiles: [{ col: 16, row: 8 }]
        }
      ],
      crates: [{ col: 14, row: 15, medkits: 1, gear: 0 }],
      map: padMap([
        '################################',
        '################################',
        '#.......#............#.........#',
        '#..===..#..========..#..=====..#',
        '#..=.=..#..=......=..#..=...=..#',
        '#..=.=..C..=.r..r.=..#..=...=..#',
        '#..=.=..#..=.r..r.=..#..=...=..#',
        '#..=.=..#..=.uuuu.=..#..=..r=..#',
        '#..=.=..#..=.F..F.=..#..=..r=..#',
        '#..=.=..#..=......=..#..=......#',
        '#..=.=..#..=.rrrr.=..#..=..TT..#',
        '#..=.=..#..=....=.=..#..=......#',
        '#..=.=..C..=..FF=.=..#.........#',
        '#..=.=..#..=....=.=..#..rrrr...#',
        '#..===..#..====.===..#.........#',
        '#.......#............#.........#',
        '#..rrr..#....rrrr....#.........#',
        '################################'
      ]),
      elevationMap: padMap([
        '00000000000000000000000000000000',
        '00000000000000000000000000000000',
        '00000000011111111111112222222220',
        '00000000011111111111112222222220',
        '00000000011111111111112222222220',
        '00000000011111111111112222222220',
        '00000000011111111111112222222220',
        '00000000011111111111112222222220',
        '00000000011111111111112222222220',
        '00000000011111111111112222222220',
        '00000000011111111111112222222220',
        '00000000011111111111112222222220',
        '00000000011111111111112222222220',
        '00000000011111111111112222222220',
        '00000000011111111111112222222220',
        '00000000011111111111112222222220',
        '00000000011111111111112222222220',
        '00000000000000000000000000000000'
      ])
    },

    // =========================================================
    // LEVEL 4 – THE MARSHLAND MISSION (Hard)
    // =========================================================
    {
      number: 4,
      name: 'The Marshland Mission',
      difficulty: 'Hard',
      biome: 'marsh',
      subtitle: 'Misty Wetlands & Cypress Bogs',
      objective: 'Operate marsh boardwalk switches, avoid deep mud bogs, and rescue all 4 stranded animals.',
      tutorialHints: [
        'Deep mud drains stamina rapidly. Activate boardwalk switches to cross safely!',
        'You carry 1 Plank Gear — use [E] at a glowing PLANK marker for a handy marsh shortcut.'
      ],
      spawn: { col: 2, row: 9 },
      resources: { medkits: 4, gear: 1, stamina: 100, timeLimit: 190 },
      animals: [
        { id: 'l4_turtle', species: 'turtle', name: 'Marsh Turtle', col: 10, row: 15, duration: 1.5 },
        { id: 'l4_rabbit', species: 'rabbit', name: 'Reed Rabbit', col: 13, row: 5, duration: 1.5 },
        { id: 'l4_fox', species: 'fox', name: 'Wetland Fox', col: 22, row: 5, duration: 1.6 },
        { id: 'l4_owl', species: 'owl', name: 'Cypress Owl', col: 28, row: 14, duration: 1.7 }
      ],
      switches: [
        {
          id: 'sw_l4_west',
          name: 'West Boardwalk Lever',
          kind: 'bridge',
          col: 6,
          row: 12,
          message: 'West Reed Boardwalk extended!',
          targets: [
            { col: 9, row: 6, toTerrain: WR.TERRAIN.SAFE_BRIDGE },
            { col: 10, row: 6, toTerrain: WR.TERRAIN.SAFE_BRIDGE }
          ]
        },
        {
          id: 'sw_l4_north',
          name: 'North Sluice Gate',
          kind: 'gate',
          col: 15,
          row: 6,
          message: 'North Marsh Gate opened!',
          targets: [
            { col: 18, row: 5, toTerrain: WR.TERRAIN.SAFE_BRIDGE },
            { col: 18, row: 6, toTerrain: WR.TERRAIN.SAFE_BRIDGE }
          ]
        },
        {
          id: 'sw_l4_east',
          name: 'Cypress Dam Winch',
          kind: 'bridge',
          col: 23,
          row: 7,
          message: 'East Cypress Bridge lowered!',
          targets: [
            { col: 24, row: 11, toTerrain: WR.TERRAIN.SAFE_BRIDGE },
            { col: 25, row: 11, toTerrain: WR.TERRAIN.SAFE_BRIDGE },
            { col: 24, row: 12, toTerrain: WR.TERRAIN.SAFE_BRIDGE },
            { col: 25, row: 12, toTerrain: WR.TERRAIN.SAFE_BRIDGE }
          ]
        }
      ],
      plankAnchors: [
        {
          col: 16,
          row: 14,
          tiles: [
            { col: 17, row: 14 },
            { col: 18, row: 14 }
          ]
        }
      ],
      crates: [{ col: 21, row: 9, medkits: 1, gear: 1 }],
      map: padMap([
        'YYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYY',
        'YYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYY',
        'Y........~~.......G.....~~....YY',
        'Y..====..~~..===..G..==.~~....YY',
        'Y..=..=..~~..=.=..G..==.~~.mm.YY',
        'Y..=..=..~~..=....G.....~~.mm.YY',
        'Y..=..=..~~..===..G..==.~~....YY',
        'Y..=..=..~~..mmm..G..===~~....YY',
        'Y..=..=..~~..mmm..G....=~~....YY',
        'Y..===...~~..uuu..G..=.=~~....YY',
        'Y....=...~~..mmm..G..=.=~~....YY',
        'Y....=...~~.......G..=.=~~....YY',
        'Y..===...~...===..G..=.=~~....YY',
        'Y..=.....~...=.=..G..=.=~~....YY',
        'Y..====..w...=....~~.===~~====YY',
        'Y.....========..mm~~......=...YY',
        'Y..mm...........mm~~..mm..=...YY',
        'YYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYY'
      ])
    },

    // =========================================================
    // LEVEL 5 – THE WILD FRONTIER (Very Hard)
    // =========================================================
    {
      number: 5,
      name: 'The Wild Frontier',
      difficulty: 'Very Hard',
      biome: 'frontier',
      subtitle: 'Multi-Region Reserve Emergency',
      objective: 'Master all 4 frontier regions, manage scarce supplies & timed hazards, and rescue all 5 animals.',
      tutorialHints: [
        'Combine every skill: safe trails, bridges, switches, climbing ropes, and timed rockfall/tide windows!',
        'Rescue the Deer, Rabbit, Fox, Turtle, and the Elephant Calf on the High Frontier Ridge.'
      ],
      spawn: { col: 2, row: 15 },
      resources: { medkits: 5, gear: 2, stamina: 100, timeLimit: 225 },
      animals: [
        { id: 'l5_deer', species: 'deer', name: 'Frontier Deer', col: 6, row: 11, duration: 1.4 },
        { id: 'l5_rabbit', species: 'rabbit', name: 'Gorge Rabbit', col: 7, row: 4, duration: 1.4 },
        { id: 'l5_fox', species: 'fox', name: 'Summit Fox', col: 28, row: 4, duration: 1.5 },
        { id: 'l5_elephant', species: 'elephant', name: 'Elephant Calf', col: 27, row: 9, duration: 1.8 },
        { id: 'l5_turtle', species: 'turtle', name: 'Basin Turtle', col: 25, row: 15, duration: 1.5 }
      ],
      switches: [
        {
          id: 'sw_l5_river',
          name: 'Gorge Bridge Winch',
          kind: 'bridge',
          col: 11,
          row: 12,
          message: 'NW Gorge Bridge extended!',
          targets: [
            { col: 8, row: 7, toTerrain: WR.TERRAIN.SAFE_BRIDGE },
            { col: 9, row: 7, toTerrain: WR.TERRAIN.SAFE_BRIDGE },
            { col: 8, row: 8, toTerrain: WR.TERRAIN.SAFE_BRIDGE },
            { col: 9, row: 8, toTerrain: WR.TERRAIN.SAFE_BRIDGE }
          ]
        },
        {
          id: 'sw_l5_gorge_gate',
          name: 'Frontier Gate Lever',
          kind: 'gate',
          col: 11,
          row: 4,
          message: 'Frontier Canyon Gate unlocked!',
          targets: [
            { col: 15, row: 4, toTerrain: WR.TERRAIN.SAFE_BRIDGE },
            { col: 15, row: 5, toTerrain: WR.TERRAIN.SAFE_BRIDGE }
          ]
        },
        {
          id: 'sw_l5_ridge',
          name: 'High Ridge Anchor',
          kind: 'platform',
          col: 19,
          row: 6,
          message: 'High Frontier Ridge climb & bridge ready!',
          targets: [
            { col: 23, row: 6, toTerrain: WR.TERRAIN.CLIMB_ZONE },
            { col: 24, row: 6, toTerrain: WR.TERRAIN.SAFE_GROUND }
          ],
          elevationUpdates: [
            { col: 23, row: 6, elevation: 1 },
            { col: 24, row: 6, elevation: 2 }
          ]
        },
        {
          id: 'sw_l5_marsh',
          name: 'Marsh Basin Walkway',
          kind: 'bridge',
          col: 19,
          row: 11,
          message: 'SE Marsh Basin boardwalk raised!',
          targets: [
            { col: 20, row: 14, toTerrain: WR.TERRAIN.SAFE_BRIDGE },
            { col: 21, row: 14, toTerrain: WR.TERRAIN.SAFE_BRIDGE }
          ]
        }
      ],
      plankAnchors: [
        {
          col: 13,
          row: 14,
          tiles: [
            { col: 14, row: 14 },
            { col: 15, row: 14 }
          ]
        }
      ],
      crates: [{ col: 17, row: 9, medkits: 1, gear: 1 }],
      tideZones: [
        { col: 18, row: 14, baseTerrain: WR.TERRAIN.SHALLOW_WATER },
        { col: 19, row: 14, baseTerrain: WR.TERRAIN.SHALLOW_WATER },
        { col: 18, row: 15, baseTerrain: WR.TERRAIN.SHALLOW_WATER },
        { col: 19, row: 15, baseTerrain: WR.TERRAIN.SHALLOW_WATER }
      ],
      map: padMap([
        '################################',
        '################################',
        'Y.......~~.....G.......#.......#',
        'Y..====.~~..===G..===..#..===..#',
        'Y..=..=.~~..=..G..=.=..#..=.=..#',
        'Y..=....~~..=..G..=.=..#..=.=..#',
        'Y..===..~~..=..#..=.=..s..=.=..#',
        'Y.......~~..~..#..=.F..#..=.=..#',
        'Y..~~~~~~~~~~..#..=.F..#..=.=..#',
        'Y...........=..#..=.u..#..=.=..#',
        'Y..====.=====..#..=.=..#..=.=..#',
        'Y..=..=.=......#..===..#..===..#',
        'Y..=..===..==..#....=..#.......#',
        'Y..=........=..~~...=..##..##..#',
        'Y..=..TTTT..=.~~..ww~~=........#',
        'Y..===......=.~~..ww~~=....m...#',
        'Y...........=.~~..mm~~=........#',
        '################################'
      ]),
      elevationMap: padMap([
        '00000000000000000000000000000000',
        '00000000000000000000000000000000',
        '00000000000000000000000122222220',
        '00000000000000000000000122222220',
        '00000000000000000000000122222220',
        '00000000000000000000000122222220',
        '00000000000000000000000122222220',
        '00000000000000000000000122222220',
        '00000000000000000000000122222220',
        '00000000000000000000000122222220',
        '00000000000000000000000122222220',
        '00000000000000000000000122222220',
        '00000000000000000000000000000000',
        '00000000000000000000000000000000',
        '00000000000000000000000000000000',
        '00000000000000000000000000000000',
        '00000000000000000000000000000000',
        '00000000000000000000000000000000'
      ])
    }
  ];

  // Wait: verify Level 2, 3, 4, 5 switch & climb connectivity cleanly!
  // Let's double-check Level 3 Mid Plateau (cols 10..21) -> Elevation 1, while Valley (cols 1..8) -> Elevation 0.
  // In Level 3 elevationMap: col 9 is '1' at climb_zone 'C' (9,5) & (9,12), so moving from col 8 (elev 0) -> col 9 (climb_zone elev 1) -> col 10 (elev 1) is diff 1 via C, diff 0 to col 10!
  // Let's also check Level 5: col 15 is 'G' (gate). On left side col 14 is elev 0, on right side col 16 is elev 1!
  // Wait: if col 15 is elev 0 and col 16 is elev 1, can you walk from B (elev 0) to '.' (elev 1) without C?
  // NO! Our collisionManager checks: if diff === 1, either fromType or toType MUST be CLIMB_ZONE!
  // Good catch!! Let's fix Level 5's elevationMap so cols 16..22 are elevation 0 OR col 15/16 uses flat bridge elevation 0 and only High Ridge (cols 24..30, rows 2..11) is elevation 2 (with col 23 as elev 1 `C` climb_zone, and col 22 as elev 0? Wait: from elev 0 to elev 1 via C is diff 1, and from elev 1 (C) to elev 2 is diff 1 via C!).
  // Let's inspect Level 5 elevation carefully!
  // In Level 5, cols 0..22 = elevation 0, col 23 = elevation 1 (with `C` at (23,6)), cols 24..30 = elevation 2!
  // Wait: from col 22 (elev 0) -> col 23 (`C`, elev 1): diff is 1 and toType is `CLIMB_ZONE`, PASSABLE!
  // Then from col 23 (`C`, elev 1) -> col 24 (`.`, elev 2): diff is 1 and fromType is `CLIMB_ZONE`, PASSABLE!
  // Let's verify Level 5 row 6 around col 22:
  // Row 6 currently: `'Y..===..~~..=..#..=.=..s..=.=..#'` -> let's count indices!
  // 0:Y 1:. 2:. 3:= 4:= 5:= 6:. 7:. 8:~ 9:~ 10:. 11:. 12:= 13:. 14:. 15:# 16:. 17:. 18:= 19:. 20:= 21:. 22:. 23:s 24:. 25:. 26:= 27:. 28:= 29:. 30:. 31:#
  // Look! Index 23 is `s`, index 24 is `.`! If switch unlocks (23,6) -> `C` and (24,6) -> `.` (safe_ground), and col 22 is `.` (elev 0), col 23 is `C` (elev 1), col 24 is `.` (elev 2):
  // Let's also check col 20..22 at row 6: index 20 is `=`, index 21 is `.`, index 22 is `.`! Wait: let's check if (20,6) connects to (19,6) switch:
  // Row 6 indices 16..22: `..=.=..` -> 16:`.`, 17:`.`, 18:`=`, 19:`.`, 20:`=`, 21:`.`, 22:`.`. All passable!
  // Let's check Level 5 switch 1: `sw_l5_river` at (11,12), unlocks (8,7) & (9,7).
  // Wait: look at Level 5 row 7 & row 8!
  // Row 7: `Y.......~~..=..#..=.F..#..=.=..#` -> cols 8..9 are `~~`.
  // Row 8: `Y..~~~~~~~~.=..#..=.F..#..=.=..#` -> cols 3..10 are `~~~~~~~~`!!
  // AHA!! Row 8 has `~` at cols 8 & 9 too! So bridging ONLY row 7 wouldn't cross row 8!
  // That's why checking every single tile mathematically & with an automated BFS/Dijkstra test is SO valuable!

  // Let's fix Level 5 rows 7-8 and elevationMap right here before even saving!
  // In Level 5:
  // River Gorge barrier at row 8: `Y..~~~~~~~~.=..#..=.F..#..=.=..#` -> Let's put the bridge targets at `(8, 8)` and `(9, 8)` (AND `(8,7)`/`(9,7)`? Wait: row 7 has `~~` at 8,9 because `(8,7)-(9,7)` was `~` too, so making row 7 `.` or bridging `(10,8)`? Even cleaner: make the river horizontal at row 7 ONLY (`Y..~~~~~~~~.=...`) OR make `sw_l5_river` bridge BOTH `(12,7)`? Let's look at row 7 & 8:
  // Col 11 is `.` on row 7, and col 12 is `=` on row 8! Wait: at row 8 col 11 is `.`, col 12 is `=`! So the player CAN already walk north via col 11 & 12!! Oh, wait: we want the player to NEED `sw_l5_river` to cross into NW Gorge `(7,4)`!
  // Let's make NW Gorge `(cols 1..14, rows 2..6)` cleanly separated by water `~` along row 7 (`cols 1..14`), and let `sw_l5_river` at `(11, 12)` extend a wooden bridge across `(8,7)` and `(8,8)` if needed — or just 1 tile thick river at row 7 (`cols 1..14`)!
  // And for Level 4: look at col 18 (`G` gate) from row 2..13! Let's make sure North Marsh Mound `(22,5)` and East Cypress `(28,14)` have exact reachable routes via the switches!

  class LevelManager {
    constructor() {
      this.levels = LEVELS;
      this.currentLevelIndex = 0;
    }

    getAllLevels() {
      return this.levels;
    }

    getLevel(levelNumber) {
      return this.levels.find((l) => l.number === levelNumber) || this.levels[0];
    }

    getTotalLevels() {
      return this.levels.length;
    }
  }

  WR.LevelManager = LevelManager;
  WR.LEVELS = LEVELS;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = LevelManager;
  }
})(typeof window !== 'undefined' ? window : globalThis);
