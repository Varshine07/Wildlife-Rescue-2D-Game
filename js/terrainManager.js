(function (global) {
  'use strict';

  const WR = (global.WR = global.WR || {});

  class TerrainManager {
    constructor() {
      this.cols = WR.GRID_COLS;
      this.rows = WR.GRID_ROWS;
      this.tileSize = WR.TILE_SIZE;
      this.grid = [];
      this.elevations = [];
      this.biome = 'forest';
      this.unstableTimers = new Map();
      this.collapsedTiles = new Set();
      this.rockfallZones = [];
      this.tideZones = [];
      this.plankAnchors = [];
      this.decorations = [];
      this.particles = [];
      this.waterfalls = [];
      this.lilypads = [];
      this.time = 0;
      this.rockfallPhase = 0;
      this.tidePhase = 0;
      this._staticCache = null;
      this._cacheDirty = true;
    }

    loadLevel(levelConfig) {
      this.biome = levelConfig.biome || 'forest';
      this.grid = [];
      this.elevations = [];
      this.unstableTimers.clear();
      this.collapsedTiles.clear();
      this.rockfallZones = [];
      this.tideZones = [];
      this.plankAnchors = (levelConfig.plankAnchors || []).map((p) => ({ ...p, deployed: false }));
      this.decorations = [];
      this.particles = [];
      this.waterfalls = [];
      this.lilypads = [];
      this.time = 0;
      this.rockfallPhase = 0;
      this.tidePhase = 0;
      this._cacheDirty = true;

      const blueprint = levelConfig.map;
      for (let r = 0; r < this.rows; r++) {
        const rowArr = [];
        const elevRow = [];
        const line = blueprint[r] || '.'.repeat(this.cols);
        const elevLine = (levelConfig.elevationMap && levelConfig.elevationMap[r]) || '0'.repeat(this.cols);
        for (let c = 0; c < this.cols; c++) {
          const ch = line[c] || '.';
          const terrain = WR.TILE_CHAR_MAP[ch] || WR.TERRAIN.SAFE_GROUND;
          rowArr.push(terrain);
          elevRow.push(parseInt(elevLine[c] || '0', 10) || 0);
          if (terrain === WR.TERRAIN.ROCKFALL_ZONE) {
            this.rockfallZones.push({ col: c, row: r, active: false, warn: false });
          }
        }
        this.grid.push(rowArr);
        this.elevations.push(elevRow);
      }

      if (levelConfig.tideZones) {
        this.tideZones = levelConfig.tideZones.map((t) => ({ ...t, flooded: false, warn: false }));
      }

      this._generateDecorations();
      this._initAmbientParticles();
    }

    _generateDecorations() {
      // Deterministic pseudo-random per tile for consistent detailed artwork
      for (let r = 0; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) {
          const t = this.grid[r][c];
          const seed = ((c * 73856093) ^ (r * 19349663)) >>> 0;
          const rnd = (seed % 100) / 100;
          if (t === WR.TERRAIN.SAFE_GROUND && r >= WR.PLAY_START_ROW) {
            if (rnd < 0.28) {
              this.decorations.push({
                type: 'flower',
                col: c,
                row: r,
                offsetX: ((seed >> 3) % 24) + 8,
                offsetY: ((seed >> 7) % 24) + 8,
                color: ['#ffe066', '#ff8fab', '#a2d2ff', '#fff3b0'][seed % 4],
                phase: rnd * Math.PI * 2
              });
            } else if (rnd < 0.55) {
              this.decorations.push({
                type: 'tuft',
                col: c,
                row: r,
                offsetX: ((seed >> 4) % 26) + 7,
                offsetY: ((seed >> 8) % 24) + 8,
                phase: rnd * Math.PI * 2
              });
            }
          } else if (t === WR.TERRAIN.MUD && rnd < 0.4) {
            this.decorations.push({
              type: 'reed',
              col: c,
              row: r,
              offsetX: ((seed >> 2) % 22) + 9,
              offsetY: ((seed >> 6) % 22) + 9,
              phase: rnd * Math.PI * 2
            });
          } else if (t === WR.TERRAIN.DEEP_WATER && (this.biome === 'marsh' || this.biome === 'frontier') && rnd < 0.25) {
            this.lilypads.push({
              col: c,
              row: r,
              offsetX: 12 + (seed % 16),
              offsetY: 12 + ((seed >> 4) % 16),
              hasBloom: seed % 3 === 0,
              phase: rnd * Math.PI * 2
            });
          }

          if (r === WR.PLAY_START_ROW && t === WR.TERRAIN.DEEP_WATER && (this.biome === 'river' || this.biome === 'frontier')) {
            this.waterfalls.push({ col: c, row: r });
          }
        }
      }
    }

    _initAmbientParticles() {
      const count = this.biome === 'marsh' ? 28 : 22;
      for (let i = 0; i < count; i++) {
        this.particles.push({
          x: Math.random() * WR.GAME_WIDTH,
          y: Math.random() * WR.GAME_HEIGHT,
          vx: this.biome === 'mountain' ? 28 + Math.random() * 20 : 12 + Math.random() * 16,
          vy: this.biome === 'marsh' ? -4 + Math.random() * 8 : 10 + Math.random() * 14,
          size: 2.5 + Math.random() * 3.5,
          phase: Math.random() * Math.PI * 2,
          kind: this.biome === 'marsh' ? 'firefly' : this.biome === 'mountain' ? 'mist' : 'leaf'
        });
      }
    }

    getTile(col, row) {
      if (col < 0 || col >= this.cols || row < 0 || row >= this.rows) {
        return WR.TERRAIN.CLIFF_WALL;
      }
      return this.grid[row][col];
    }

    getElevation(col, row) {
      if (col < 0 || col >= this.cols || row < 0 || row >= this.rows) return 0;
      return this.elevations[row][col] || 0;
    }

    setTile(col, row, terrainType) {
      if (col >= 0 && col < this.cols && row >= 0 && row < this.rows) {
        if (this.grid[row][col] !== terrainType) {
          this.grid[row][col] = terrainType;
          this._cacheDirty = true;
        }
      }
    }

    getTileAtWorld(x, y) {
      const { col, row } = WR.utils.worldToTile(x, y);
      return { col, row, type: this.getTile(col, row), elevation: this.getElevation(col, row) };
    }

    getInfo(terrainType) {
      return WR.TERRAIN_INFO[terrainType] || WR.TERRAIN_INFO.safe_ground;
    }

    stepUnstableTile(col, row, dt) {
      const key = `${col},${row}`;
      if (this.grid[row]?.[col] !== WR.TERRAIN.UNSTABLE_GROUND) return false;
      const cur = (this.unstableTimers.get(key) || 0) + dt;
      this.unstableTimers.set(key, cur);
      if (cur >= 1.15) {
        this.setTile(col, row, WR.TERRAIN.COLLAPSED);
        this.collapsedTiles.add(key);
        return true;
      }
      return false;
    }

    getUnstableProgress(col, row) {
      return (this.unstableTimers.get(`${col},${row}`) || 0) / 1.15;
    }

    deployPlankAt(col, row) {
      const anchor = this.plankAnchors.find((a) => !a.deployed && Math.abs(a.col - col) <= 1 && Math.abs(a.row - row) <= 1);
      if (!anchor) return null;
      anchor.deployed = true;
      for (const tile of anchor.tiles) {
        this.setTile(tile.col, tile.row, WR.TERRAIN.SAFE_BRIDGE);
      }
      return anchor;
    }

    findNearbyPlankAnchor(x, y, maxDist = 58) {
      for (const anchor of this.plankAnchors) {
        if (anchor.deployed) continue;
        const center = WR.utils.tileToWorldCenter(anchor.col, anchor.row);
        if (WR.utils.dist(x, y, center.x, center.y) <= maxDist) {
          return anchor;
        }
      }
      return null;
    }

    update(dt, levelNum) {
      this.time += dt;

      // Update ambient particles (leaves, fireflies, mountain wind)
      for (const p of this.particles) {
        p.phase += dt * 2.2;
        p.x += (p.vx + Math.sin(p.phase) * 8) * dt;
        p.y += (p.vy + Math.cos(p.phase * 0.8) * 5) * dt;
        if (p.x > WR.GAME_WIDTH + 16) p.x = -16;
        if (p.x < -16) p.x = WR.GAME_WIDTH + 16;
        if (p.y > WR.GAME_HEIGHT + 16) p.y = -16;
        if (p.y < -16) p.y = WR.GAME_HEIGHT + 16;
      }

      // Rockfall cycles (Levels 3 & 5)
      if (this.rockfallZones.length > 0) {
        const cycle = levelNum === 5 ? 6.5 : 7.5;
        this.rockfallPhase = (this.time % cycle) / cycle;
        const isWarn = this.rockfallPhase >= 0.52 && this.rockfallPhase < 0.78;
        const isActive = this.rockfallPhase >= 0.78;
        for (const z of this.rockfallZones) {
          z.warn = isWarn;
          z.active = isActive;
        }
      }

      // Timed marsh tide surges (Level 5)
      if (this.tideZones.length > 0) {
        const tideCycle = 14.0;
        this.tidePhase = (this.time % tideCycle) / tideCycle;
        const warn = this.tidePhase >= 0.5 && this.tidePhase < 0.68;
        const flooded = this.tidePhase >= 0.68 && this.tidePhase < 0.92;
        for (const tz of this.tideZones) {
          tz.warn = warn;
          tz.flooded = flooded;
          const cur = this.getTile(tz.col, tz.row);
          if (flooded && cur !== WR.TERRAIN.SAFE_BRIDGE) {
            this.setTile(tz.col, tz.row, WR.TERRAIN.DEEP_WATER);
          } else if (!flooded && cur === WR.TERRAIN.DEEP_WATER) {
            this.setTile(tz.col, tz.row, tz.baseTerrain || WR.TERRAIN.SHALLOW_WATER);
          }
        }
      }
    }

    isHazardActiveAt(col, row) {
      const rf = this.rockfallZones.find((z) => z.col === col && z.row === row);
      if (rf && rf.active) return 'rockfall';
      return null;
    }

    _ensureStaticCache() {
      if (typeof document === 'undefined') return null;
      if (!this._staticCache) {
        this._staticCache = document.createElement('canvas');
        this._staticCache.width = WR.GAME_WIDTH;
        this._staticCache.height = WR.GAME_HEIGHT;
      }
      if (this._cacheDirty) {
        const cctx = this._staticCache.getContext('2d');
        this._renderBackdrop(cctx);
        const ts = this.tileSize;
        for (let r = 0; r < this.rows; r++) {
          for (let c = 0; c < this.cols; c++) {
            const t = this.grid[r][c];
            if (t !== WR.TERRAIN.DEEP_WATER && t !== WR.TERRAIN.MUD && t !== WR.TERRAIN.UNSTABLE_GROUND) {
              this._renderTile(cctx, c, r, c * ts, r * ts, ts);
            }
          }
        }
        this._cacheDirty = false;
      }
      return this._staticCache;
    }

    render(ctx) {
      const ts = this.tileSize;
      const cache = this._ensureStaticCache();
      if (cache) {
        ctx.drawImage(cache, 0, 0);
        // Render only animated tiles on top of cached static terrain
        for (let r = 0; r < this.rows; r++) {
          for (let c = 0; c < this.cols; c++) {
            const t = this.grid[r][c];
            if (t === WR.TERRAIN.DEEP_WATER || t === WR.TERRAIN.MUD || t === WR.TERRAIN.UNSTABLE_GROUND) {
              this._renderTile(ctx, c, r, c * ts, r * ts, ts);
            }
          }
        }
      } else {
        this._renderBackdrop(ctx);
        for (let r = 0; r < this.rows; r++) {
          for (let c = 0; c < this.cols; c++) {
            this._renderTile(ctx, c, r, c * ts, r * ts, ts);
          }
        }
      }

      this._renderWaterfallsAndLilies(ctx);
      this._renderDecorations(ctx);
      this._renderPlankAnchors(ctx);
      this._renderHazardTelegraphs(ctx);
    }

    _renderWaterfallsAndLilies(ctx) {
      const ts = this.tileSize;
      for (const lp of this.lilypads) {
        if (this.grid[lp.row]?.[lp.col] !== WR.TERRAIN.DEEP_WATER) continue;
        const bob = Math.sin(this.time * 1.8 + lp.phase) * 1.2;
        const wx = lp.col * ts + lp.offsetX;
        const wy = lp.row * ts + lp.offsetY + bob;
        ctx.fillStyle = '#4f9e51';
        ctx.beginPath();
        ctx.arc(wx, wy, 7, 0.35, Math.PI * 2 - 0.1);
        ctx.lineTo(wx, wy);
        ctx.closePath();
        ctx.fill();
        if (lp.hasBloom) {
          ctx.fillStyle = '#ffa6c1';
          ctx.beginPath();
          ctx.arc(wx + 1, wy - 1, 2.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      for (const wf of this.waterfalls) {
        const x = wf.col * ts;
        const y = (wf.row - 1) * ts;
        const flow = (this.time * 28) % 16;
        ctx.save();
        ctx.fillStyle = '#2d8ac4';
        ctx.fillRect(x + 4, y + 8, ts - 8, ts - 6);
        ctx.strokeStyle = 'rgba(220, 248, 255, 0.72)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x + 12, y + 10 + flow * 0.4);
        ctx.lineTo(x + 12, y + 26 + flow * 0.4);
        ctx.moveTo(x + 26, y + 6 + flow * 0.6);
        ctx.lineTo(x + 26, y + 24 + flow * 0.6);
        ctx.stroke();
        // Foam pool at base
        ctx.fillStyle = 'rgba(235, 250, 255, 0.68)';
        ctx.beginPath();
        ctx.ellipse(x + ts / 2, y + ts + 2, 16 + Math.sin(this.time * 7) * 2, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    renderForegroundEffects(ctx) {
      // Sunbeams & ambient particles
      ctx.save();
      if (this.biome === 'forest' || this.biome === 'frontier') {
        const beamGrad = ctx.createLinearGradient(0, 0, 520, 560);
        beamGrad.addColorStop(0, 'rgba(255, 246, 190, 0.10)');
        beamGrad.addColorStop(1, 'rgba(255, 246, 190, 0)');
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(90, 0);
        ctx.lineTo(290, 0);
        ctx.lineTo(660, WR.GAME_HEIGHT);
        ctx.lineTo(390, WR.GAME_HEIGHT);
        ctx.closePath();
        ctx.fill();
      }

      for (const p of this.particles) {
        if (p.kind === 'firefly') {
          const glow = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(p.phase * 2));
          ctx.fillStyle = `rgba(210, 255, 115, ${glow})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 0.9, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.kind === 'mist') {
          ctx.fillStyle = 'rgba(230, 244, 255, 0.14)';
          ctx.beginPath();
          ctx.ellipse(p.x, p.y, p.size * 4.5, p.size * 1.4, 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(Math.sin(p.phase) * 0.8);
          ctx.fillStyle = p.phase % 2 > 1 ? 'rgba(132, 208, 92, 0.72)' : 'rgba(232, 185, 76, 0.68)';
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size * 1.3, p.size * 0.65, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
      ctx.restore();
    }

    _renderBackdrop(ctx) {
      const palettes = {
        forest: ['#1a472a', '#2c6e3d'],
        river: ['#173d3d', '#286454'],
        mountain: ['#2d3c47', '#4a5d66'],
        marsh: ['#19332b', '#264d3f'],
        frontier: ['#1b4232', '#2f5e42']
      };
      const [c1, c2] = palettes[this.biome] || palettes.forest;
      const g = ctx.createLinearGradient(0, 0, 0, WR.GAME_HEIGHT);
      g.addColorStop(0, c1);
      g.addColorStop(1, c2);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, WR.GAME_WIDTH, WR.GAME_HEIGHT);
    }

    _renderTile(ctx, col, row, x, y, ts) {
      const t = this.grid[row][col];
      const elev = this.elevations[row][col] || 0;
      const seed = ((col * 374761393) ^ (row * 668265263)) >>> 0;

      // Elevation lift tint
      const grassBase = this.biome === 'marsh'
        ? (seed % 2 === 0 ? '#3a6f4b' : '#356745')
        : this.biome === 'mountain'
          ? (elev >= 2 ? '#608c5a' : elev === 1 ? '#517d4f' : '#467346')
          : (seed % 2 === 0 ? '#46964c' : '#408c46');

      if (t === WR.TERRAIN.SAFE_GROUND) {
        ctx.fillStyle = grassBase;
        ctx.fillRect(x, y, ts, ts);
      } else if (t === WR.TERRAIN.TRAIL) {
        ctx.fillStyle = grassBase;
        ctx.fillRect(x, y, ts, ts);
        ctx.fillStyle = '#c8a46e';
        ctx.beginPath();
        ctx.roundRect(x + 2, y + 2, ts - 4, ts - 4, 8);
        ctx.fill();
        ctx.fillStyle = '#b48d56';
        ctx.beginPath();
        ctx.arc(x + 12 + (seed % 14), y + 14 + ((seed >> 4) % 12), 2.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (t === WR.TERRAIN.MUD) {
        ctx.fillStyle = grassBase;
        ctx.fillRect(x, y, ts, ts);
        ctx.fillStyle = '#5e432c';
        ctx.beginPath();
        ctx.roundRect(x + 1, y + 1, ts - 2, ts - 2, 9);
        ctx.fill();
        ctx.fillStyle = '#4a3320';
        ctx.beginPath();
        ctx.ellipse(x + 20, y + 22, 12, 7, 0.2, 0, Math.PI * 2);
        ctx.fill();
        // Mud shimmer
        ctx.strokeStyle = 'rgba(170, 140, 105, 0.28)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(x + 18, y + 18, 6 + Math.sin(this.time * 2 + col) * 1.5, 0.2, 2.3);
        ctx.stroke();
      } else if (t === WR.TERRAIN.DEEP_WATER) {
        const wave = Math.sin(this.time * 2.8 + col * 0.7 + row * 0.4) * 3;
        const wg = ctx.createLinearGradient(x, y, x, y + ts);
        wg.addColorStop(0, '#186291');
        wg.addColorStop(1, '#134d75');
        ctx.fillStyle = wg;
        ctx.fillRect(x, y, ts, ts);
        ctx.strokeStyle = 'rgba(145, 224, 255, 0.42)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x + 5, y + 14 + wave);
        ctx.quadraticCurveTo(x + 20, y + 10 + wave, x + 35, y + 15 + wave);
        ctx.moveTo(x + 8, y + 29 - wave * 0.7);
        ctx.quadraticCurveTo(x + 22, y + 25 - wave * 0.7, x + 34, y + 30 - wave * 0.7);
        ctx.stroke();
      } else if (t === WR.TERRAIN.SHALLOW_WATER) {
        ctx.fillStyle = '#3c93b8';
        ctx.fillRect(x, y, ts, ts);
        ctx.fillStyle = 'rgba(210, 232, 220, 0.35)';
        ctx.beginPath();
        ctx.ellipse(x + 14, y + 15, 7, 5, 0, 0, Math.PI * 2);
        ctx.ellipse(x + 27, y + 27, 6, 4, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (t === WR.TERRAIN.SAFE_BRIDGE) {
        ctx.fillStyle = '#185c88';
        ctx.fillRect(x, y, ts, ts);
        ctx.fillStyle = '#996436';
        ctx.fillRect(x + 2, y + 3, ts - 4, ts - 6);
        ctx.fillStyle = '#b77d48';
        for (let p = 0; p < 4; p++) {
          ctx.fillRect(x + 3 + p * 9, y + 5, 7, ts - 10);
        }
        ctx.fillStyle = '#623d1e';
        ctx.fillRect(x + 2, y + 2, ts - 4, 3);
        ctx.fillRect(x + 2, y + ts - 5, ts - 4, 3);
      } else if (t === WR.TERRAIN.ROCKY_GROUND) {
        ctx.fillStyle = '#6e777d';
        ctx.fillRect(x, y, ts, ts);
        ctx.fillStyle = '#8b959c';
        ctx.beginPath();
        ctx.ellipse(x + 13, y + 15, 8, 6, 0.2, 0, Math.PI * 2);
        ctx.ellipse(x + 27, y + 26, 9, 6, -0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#535b61';
        ctx.beginPath();
        ctx.arc(x + 24, y + 12, 4, 0, Math.PI * 2);
        ctx.fill();
      } else if (t === WR.TERRAIN.UNSTABLE_GROUND) {
        const prog = this.getUnstableProgress(col, row);
        const shake = prog > 0 ? Math.sin(this.time * 45) * 2.5 : 0;
        ctx.fillStyle = prog > 0.5 ? '#c46b2b' : '#b88346';
        ctx.fillRect(x + shake, y, ts, ts);
        ctx.strokeStyle = '#3d2511';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x + 6 + shake, y + 8);
        ctx.lineTo(x + 20 + shake, y + 21);
        ctx.lineTo(x + 33 + shake, y + 12);
        ctx.moveTo(x + 20 + shake, y + 21);
        ctx.lineTo(x + 14 + shake, y + 34);
        ctx.stroke();
      } else if (t === WR.TERRAIN.COLLAPSED) {
        ctx.fillStyle = '#1f1612';
        ctx.fillRect(x, y, ts, ts);
        ctx.strokeStyle = '#573b27';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 2, y + 2, ts - 4, ts - 4);
      } else if (t === WR.TERRAIN.FALLEN_TREE) {
        ctx.fillStyle = grassBase;
        ctx.fillRect(x, y, ts, ts);
        // Shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
        ctx.beginPath();
        ctx.roundRect(x + 3, y + 14, ts - 4, 18, 7);
        ctx.fill();
        // Fallen log with bark & moss
        ctx.fillStyle = '#694323';
        ctx.beginPath();
        ctx.roundRect(x + 2, y + 10, ts - 4, 18, 7);
        ctx.fill();
        ctx.fillStyle = '#855732';
        ctx.fillRect(x + 6, y + 13, ts - 12, 5);
        ctx.fillStyle = '#4f9c4b';
        ctx.beginPath();
        ctx.arc(x + 14, y + 12, 4, 0, Math.PI * 2);
        ctx.arc(x + 26, y + 24, 3.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (t === WR.TERRAIN.STEEP_SLOPE) {
        ctx.fillStyle = '#6d6963';
        ctx.fillRect(x, y, ts, ts);
        ctx.strokeStyle = '#47433f';
        ctx.lineWidth = 2.2;
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.moveTo(x + 6, y + 10 + i * 10);
          ctx.lineTo(x + 20, y + 17 + i * 10);
          ctx.lineTo(x + 34, y + 10 + i * 10);
          ctx.stroke();
        }
      } else if (t === WR.TERRAIN.CLIMB_ZONE) {
        ctx.fillStyle = '#605a52';
        ctx.fillRect(x, y, ts, ts);
        // Rope ladder / cliff anchor
        ctx.strokeStyle = '#d9b06c';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x + 11, y + 2);
        ctx.lineTo(x + 11, y + ts - 2);
        ctx.moveTo(x + 29, y + 2);
        ctx.lineTo(x + 29, y + ts - 2);
        ctx.stroke();
        ctx.strokeStyle = '#b07b3c';
        ctx.lineWidth = 2.5;
        for (let ry = 8; ry < ts; ry += 9) {
          ctx.beginPath();
          ctx.moveTo(x + 10, y + ry);
          ctx.lineTo(x + 30, y + ry);
          ctx.stroke();
        }
      } else if (t === WR.TERRAIN.JUMP_GAP) {
        ctx.fillStyle = '#186291';
        ctx.fillRect(x, y, ts, ts);
        // Stepping stone edge indicator
        ctx.fillStyle = '#9aa7ad';
        ctx.beginPath();
        ctx.ellipse(x + 20, y + 20, 11, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 232, 130, 0.7)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 3]);
        ctx.strokeRect(x + 4, y + 4, ts - 8, ts - 8);
        ctx.setLineDash([]);
      } else if (t === WR.TERRAIN.CLIFF_WALL) {
        ctx.fillStyle = '#384046';
        ctx.fillRect(x, y, ts, ts);
        ctx.fillStyle = '#535d66';
        ctx.beginPath();
        ctx.moveTo(x + 2, y + 18);
        ctx.lineTo(x + 12, y + 4);
        ctx.lineTo(x + 27, y + 6);
        ctx.lineTo(x + 38, y + 16);
        ctx.lineTo(x + 38, y + 26);
        ctx.lineTo(x + 2, y + 26);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#6c7782';
        ctx.fillRect(x + 6, y + 5, 16, 4);
        ctx.fillStyle = '#262c30';
        ctx.fillRect(x, y + ts - 8, ts, 8);
      } else if (t === WR.TERRAIN.CLOSED_GATE) {
        ctx.fillStyle = grassBase;
        ctx.fillRect(x, y, ts, ts);
        ctx.fillStyle = '#7b4d2b';
        ctx.fillRect(x + 3, y + 8, ts - 6, 24);
        ctx.fillStyle = '#c4924c';
        ctx.fillRect(x + 6, y + 13, ts - 12, 4);
        ctx.fillRect(x + 6, y + 23, ts - 12, 4);
        ctx.fillStyle = '#e85a4f';
        ctx.beginPath();
        ctx.arc(x + 20, y + 20, 4, 0, Math.PI * 2);
        ctx.fill();
      } else if (t === WR.TERRAIN.ROCKFALL_ZONE) {
        ctx.fillStyle = '#73706a';
        ctx.fillRect(x, y, ts, ts);
        ctx.strokeStyle = 'rgba(232, 90, 79, 0.55)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x + 3, y + 3, ts - 6, ts - 6);
      } else if (t === WR.TERRAIN.BUSH_WALL) {
        ctx.fillStyle = grassBase;
        ctx.fillRect(x, y, ts, ts);
        if (this.biome === 'marsh') {
          // Misty cypress tree & mossy base
          ctx.fillStyle = '#503d2a';
          ctx.fillRect(x + 17, y + 22, 6, 15);
          ctx.fillStyle = '#235237';
          ctx.beginPath();
          ctx.arc(x + 20, y + 18, 15, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#377a52';
          ctx.beginPath();
          ctx.arc(x + 18, y + 13, 10, 0, Math.PI * 2);
          ctx.fill();
        } else if (seed % 3 === 0) {
          // Layered evergreen pine tree
          ctx.fillStyle = '#52341c';
          ctx.fillRect(x + 17, y + 26, 6, 11);
          ctx.fillStyle = '#184b27';
          ctx.beginPath();
          ctx.moveTo(x + 20, y + 4);
          ctx.lineTo(x + 5, y + 28);
          ctx.lineTo(x + 35, y + 28);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#28703b';
          ctx.beginPath();
          ctx.moveTo(x + 20, y + 2);
          ctx.lineTo(x + 9, y + 20);
          ctx.lineTo(x + 31, y + 20);
          ctx.closePath();
          ctx.fill();
        } else {
          // Lush broadleaf sanctuary canopy
          ctx.fillStyle = '#1b4d24';
          ctx.beginPath();
          ctx.arc(x + 20, y + 22, 16, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#2a6f35';
          ctx.beginPath();
          ctx.arc(x + 15, y + 17, 11, 0, Math.PI * 2);
          ctx.arc(x + 26, y + 18, 10, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#3f9149';
          ctx.beginPath();
          ctx.arc(x + 20, y + 13, 8, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Draw crisp cliff drop edge when adjacent south tile has lower elevation
      if (row + 1 < this.rows && elev > (this.elevations[row + 1][col] || 0)) {
        ctx.fillStyle = 'rgba(20, 26, 30, 0.48)';
        ctx.fillRect(x, y + ts - 6, ts, 6);
      }
    }

    _renderDecorations(ctx) {
      const ts = this.tileSize;
      for (const d of this.decorations) {
        if (this.grid[d.row]?.[d.col] === WR.TERRAIN.COLLAPSED) continue;
        const wx = d.col * ts + d.offsetX;
        const wy = d.row * ts + d.offsetY;
        const sway = Math.sin(this.time * 2.3 + d.phase) * 1.8;
        if (d.type === 'flower') {
          ctx.fillStyle = d.color;
          ctx.beginPath();
          ctx.arc(wx + sway, wy, 3, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fff';
          ctx.beginPath();
          ctx.arc(wx + sway, wy, 1.1, 0, Math.PI * 2);
          ctx.fill();
        } else if (d.type === 'tuft') {
          ctx.strokeStyle = '#67b96b';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(wx, wy + 3);
          ctx.lineTo(wx - 2 + sway, wy - 3);
          ctx.moveTo(wx + 2, wy + 3);
          ctx.lineTo(wx + 3 + sway, wy - 4);
          ctx.stroke();
        } else if (d.type === 'reed') {
          ctx.strokeStyle = '#879e55';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(wx, wy + 5);
          ctx.lineTo(wx + sway, wy - 7);
          ctx.stroke();
          ctx.fillStyle = '#5c3c22';
          ctx.fillRect(wx + sway - 1.5, wy - 8, 3, 5);
        }
      }
    }

    _renderPlankAnchors(ctx) {
      const ts = this.tileSize;
      for (const anchor of this.plankAnchors) {
        if (anchor.deployed) continue;
        const cx = anchor.col * ts + ts / 2;
        const cy = anchor.row * ts + ts / 2;
        const pulse = 0.65 + 0.35 * Math.sin(this.time * 4);
        ctx.save();
        ctx.strokeStyle = `rgba(245, 200, 90, ${pulse})`;
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 3]);
        ctx.strokeRect(cx - 16, cy - 16, 32, 32);
        ctx.setLineDash([]);
        ctx.fillStyle = '#f5c85a';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('PLANK', cx, cy + 4);
        ctx.restore();
      }
    }

    _renderHazardTelegraphs(ctx) {
      const ts = this.tileSize;
      for (const z of this.rockfallZones) {
        const cx = z.col * ts + ts / 2;
        const cy = z.row * ts + ts / 2;
        if (z.warn) {
          const pulse = 0.4 + 0.5 * Math.sin(this.time * 14);
          ctx.fillStyle = `rgba(245, 165, 50, ${pulse * 0.45})`;
          ctx.beginPath();
          ctx.arc(cx, cy, 18, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffdf78';
          ctx.font = 'bold 14px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('⚠', cx, cy + 5);
        } else if (z.active) {
          ctx.fillStyle = 'rgba(232, 70, 60, 0.52)';
          ctx.beginPath();
          ctx.arc(cx, cy, 19, 0, Math.PI * 2);
          ctx.fill();
          // Falling boulder visual
          ctx.fillStyle = '#5c5852';
          ctx.beginPath();
          ctx.arc(cx, cy - 2, 11, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#857f76';
          ctx.beginPath();
          ctx.arc(cx - 3, cy - 5, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      for (const tz of this.tideZones) {
        if (tz.warn) {
          const cx = tz.col * ts + ts / 2;
          const cy = tz.row * ts + ts / 2;
          ctx.fillStyle = 'rgba(80, 195, 255, 0.35)';
          ctx.fillRect(cx - 18, cy - 18, 36, 36);
        }
      }
    }
  }

  WR.TerrainManager = TerrainManager;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = TerrainManager;
  }
})(typeof window !== 'undefined' ? window : globalThis);
