# Wildlife Rescue – The Call of the Wild

A complete, 5-level 2D nature action-puzzle browser game built with **HTML5 Canvas**, **Vanilla JavaScript**, **CSS3**, and **procedural Web Audio**.

Play as a Wildlife Rescue Ranger responding to an emergency across a protected nature reserve. Inspect the environment, plan safe terrain routes around mud bogs, deep rivers, rockfalls, and unstable ledges, operate environmental switches, manage scarce medical and climbing supplies, and rescue every injured animal.

## Features

- **5 Distinct Playable Levels**:
  1. **Forest First Aid** *(Easy)* – Sunlit forest trails, fallen trees, stream gap leap, and an injured fawn.
  2. **The River Crossing** *(Medium)* – Flowing rapids, island bridge levers, floodgate winches, supply crates, and 2 stranded animals (Rabbit & Fox).
  3. **Rocky Ridge Rescue** *(Medium-Hard)* – Three elevation tiers, cliff rope climbing, unstable ledges, periodic rockfall warning zones, and 3 stranded animals (Owl, Deer, Monkey).
  4. **The Marshland Mission** *(Hard)* – Deep mud stamina drain, wetland boardwalk switches, deployable plank gear shortcut, and 4 stranded animals (Turtle, Rabbit, Fox, Owl).
  5. **The Wild Frontier** *(Very Hard)* – Multi-region reserve combining forest, river gorge, rocky ridge, and tidal marshland with 4 switches, timed surges & rockfalls, and 5 stranded animals (Deer, Rabbit, Fox, Turtle, Elephant Calf).
- **Safe Terrain Routing System**:
  - Real-time Dijkstra safe-route scanner (`Q` or HUD toggle) highlighting safe trails vs. cautious or hazardous terrain.
  - Interactive mouse hover terrain inspector displaying safety rating, speed impact, and elevation.
- **Animated Wildlife & Ranger**:
  - 7 animated animal species (`deer`, `rabbit`, `fox`, `elephant`, `turtle`, `owl`, `monkey`) with injured, rescuing, recovered, and idle animations.
  - Cartoon-style Wildlife Rescue Ranger with outdoor uniform, backpack, first-aid pouch, and 10 animation states (`idle`, `walking`, `running`, `climbing`, `jumping`, `interacting`, `rescuing`, `carrying`, `victory`, `defeat`).
- **Procedural Audio & Save Progression**:
  - Web Audio synthesizer generating forest/river/mountain/marsh ambience, bird chirps, surface-aware footsteps, switch clunks, rescue chimes, and victory fanfare.
  - Automatic `localStorage` progression unlocking levels, best scores, best times, and audio settings.
- **Cinematic Opening & Finale**:
  - Animated 3-scene sanctuary emergency intro with Skip option and a celebratory **"EVERY LIFE MATTERS – RESCUE COMPLETE – YOU ARE A GUARDIAN OF THE WILD"** ending sequence.

## Controls

| Key / Input | Action |
| :--- | :--- |
| `W A S D` / Arrow Keys | Move / Climb cliff ropes |
| `SHIFT` | Run (on safe ground) |
| `SPACE` | Leap across safe stream gaps |
| `E` or Mouse Click | Rescue animal / Pull switch / Deploy plank |
| `Q` | Toggle Safe Route Scanner |
| `M` | Mute / Unmute Audio |
| `R` | Restart current level |
| `ESC` | Pause / Resume |

## Project Structure

```text
wildlife-rescue/
├── index.html
├── package.json
├── README.md
├── styles/
│   ├── main.css
│   ├── menu.css
│   └── game.css
├── assets/
│   ├── characters/ranger-badge.svg
│   ├── icons/favicon.svg
│   └── objects/sanctuary-emblem.svg
├── js/
│   ├── gameState.js
│   ├── saveManager.js
│   ├── audioManager.js
│   ├── inputManager.js
│   ├── terrainManager.js
│   ├── collisionManager.js
│   ├── routeManager.js
│   ├── switchManager.js
│   ├── resourceManager.js
│   ├── animalManager.js
│   ├── rescueManager.js
│   ├── player.js
│   ├── levelManager.js
│   ├── uiManager.js
│   ├── gameEngine.js
│   └── main.js
└── tests/
    ├── levelReachability.test.js
    ├── gameSystems.test.js
    ├── hazardsAndPlanks.test.js
    ├── audioAndInput.test.js
    └── victoryAndStates.test.js
```

## Running & Testing

- **Play in Browser**: Open `index.html` directly in a desktop browser or serve the folder over HTTP (`python -m http.server 8000` and open `http://localhost:8000`).
- **Run Automated Tests**:
  ```bash
  npm test
  ```
