(function (global) {
  'use strict';

  const WR = (global.WR = global.WR || {});

  class RouteManager {
    constructor(terrainManager, collisionManager) {
      this.terrain = terrainManager;
      this.collision = collisionManager;
      this.scannerEnabled = false;
      this.activeRoute = null;
      this.safeSteps = 0;
      this.hazardSteps = 0;
    }

    resetStats() {
      this.safeSteps = 0;
      this.hazardSteps = 0;
      this.activeRoute = null;
    }

    recordMovement(terrainType, dt) {
      const info = this.terrain.getInfo(terrainType);
      if (info.safety === 'SAFE') {
        this.safeSteps += dt;
      } else if (info.safety === 'HAZARD' || terrainType === WR.TERRAIN.MUD) {
        this.hazardSteps += dt;
      }
    }

    getSafetyEfficiency() {
      const total = this.safeSteps + this.hazardSteps;
      if (total <= 0.1) return 1.0;
      return WR.utils.clamp(this.safeSteps / total, 0, 1);
    }

    findSafestRoute(startCol, startRow, goalCol, goalRow, options = {}) {
      const cols = WR.GRID_COLS;
      const rows = WR.GRID_ROWS;
      const allowGates = Boolean(options.allowGates);
      const allowPlankBridges = Boolean(options.allowPlankBridges);

      const plankSet = new Set();
      if (allowPlankBridges && this.terrain.plankAnchors) {
        for (const a of this.terrain.plankAnchors) {
          if (!a.deployed) {
            for (const t of a.tiles) {
              plankSet.add(`${t.col},${t.row}`);
            }
          }
        }
      }

      const dist = new Float64Array(cols * rows).fill(Infinity);
      const prev = new Int32Array(cols * rows).fill(-1);
      const visited = new Uint8Array(cols * rows);

      const startIdx = startRow * cols + startCol;
      const goalIdx = goalRow * cols + goalCol;
      dist[startIdx] = 0;

      // Simple priority queue array (grid is small: 576 tiles)
      const queue = [{ idx: startIdx, cost: 0 }];
      const dirs = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1]
      ];

      while (queue.length > 0) {
        queue.sort((a, b) => a.cost - b.cost);
        const current = queue.shift();
        if (!current) break;
        const u = current.idx;
        if (visited[u]) continue;
        visited[u] = 1;
        if (u === goalIdx) break;

        const uc = u % cols;
        const ur = Math.floor(u / cols);

        for (const [dc, dr] of dirs) {
          const nc = uc + dc;
          const nr = ur + dr;
          if (nc < 0 || nc >= cols || nr < WR.PLAY_START_ROW || nr >= rows) continue;

          const v = nr * cols + nc;
          if (visited[v]) continue;

          const key = `${nc},${nr}`;
          const toType = this.terrain.getTile(nc, nr);
          const isPlankCandidate = plankSet.has(key);

          let canStep = this.collision.canStepTile(uc, ur, nc, nr, allowGates);
          if (!canStep && isPlankCandidate) {
            canStep = true;
          }
          if (!canStep) continue;

          let stepCost = this.terrain.getInfo(toType).routeCost;
          if (isPlankCandidate) stepCost = 1.2;
          if (allowGates && toType === WR.TERRAIN.CLOSED_GATE) stepCost = 1.5;

          const alt = dist[u] + stepCost;
          if (alt < dist[v]) {
            dist[v] = alt;
            prev[v] = u;
            queue.push({ idx: v, cost: alt });
          }
        }
      }

      if (dist[goalIdx] === Infinity) return null;

      const path = [];
      let cur = goalIdx;
      while (cur !== -1) {
        const c = cur % cols;
        const r = Math.floor(cur / cols);
        path.push({
          col: c,
          row: r,
          terrain: this.terrain.getTile(c, r)
        });
        cur = prev[cur];
      }
      path.reverse();
      return { path, totalCost: dist[goalIdx] };
    }

    updateRoutePreview(player, animals, switches, hoverTile) {
      if (!this.scannerEnabled) {
        this.activeRoute = null;
        return;
      }
      const pTile = WR.utils.worldToTile(player.x, player.y);
      let targetTile = null;

      if (hoverTile && hoverTile.row >= WR.PLAY_START_ROW) {
        const info = this.terrain.getInfo(this.terrain.getTile(hoverTile.col, hoverTile.row));
        if (info.passable) {
          targetTile = hoverTile;
        }
      }

      if (!targetTile && animals && animals.length > 0) {
        const pending = animals.filter((a) => !a.rescued);
        if (pending.length > 0) {
          // Find nearest reachable injured animal
          let best = null;
          for (const a of pending) {
            const aTile = WR.utils.worldToTile(a.x, a.y);
            const res = this.findSafestRoute(pTile.col, pTile.row, aTile.col, aTile.row);
            if (res && (!best || res.totalCost < best.totalCost)) {
              best = res;
            }
          }
          if (best) {
            this.activeRoute = best.path;
            return;
          }
          // If blocked by switch/gate, route to nearest unactivated switch
          const unpressed = (switches || []).filter((s) => !s.activated);
          for (const sw of unpressed) {
            const sTile = WR.utils.worldToTile(sw.x, sw.y);
            const res = this.findSafestRoute(pTile.col, pTile.row, sTile.col, sTile.row);
            if (res && (!best || res.totalCost < best.totalCost)) {
              best = res;
            }
          }
          this.activeRoute = best ? best.path : null;
          return;
        }
      }

      if (targetTile) {
        const res = this.findSafestRoute(pTile.col, pTile.row, targetTile.col, targetTile.row);
        this.activeRoute = res ? res.path : null;
      } else {
        this.activeRoute = null;
      }
    }

    render(ctx, mouse) {
      if (this.activeRoute && this.activeRoute.length > 1) {
        ctx.save();
        for (let i = 1; i < this.activeRoute.length; i++) {
          const prevNode = this.activeRoute[i - 1];
          const node = this.activeRoute[i];
          const p1 = WR.utils.tileToWorldCenter(prevNode.col, prevNode.row);
          const p2 = WR.utils.tileToWorldCenter(node.col, node.row);
          const info = this.terrain.getInfo(node.terrain);
          ctx.strokeStyle =
            info.safety === 'SAFE'
              ? 'rgba(110, 245, 145, 0.85)'
              : info.safety === 'CAUTION'
                ? 'rgba(247, 200, 90, 0.85)'
                : 'rgba(255, 107, 92, 0.88)';
          ctx.lineWidth = 3.5;
          ctx.setLineDash([6, 5]);
          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.stroke();
        }
        ctx.setLineDash([]);
        const last = this.activeRoute[this.activeRoute.length - 1];
        const endPos = WR.utils.tileToWorldCenter(last.col, last.row);
        ctx.fillStyle = 'rgba(110, 245, 145, 0.9)';
        ctx.beginPath();
        ctx.arc(endPos.x, endPos.y, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Hover terrain inspector badge when mouse is inside canvas
      if (mouse && mouse.inside && mouse.y >= WR.PLAY_START_ROW * WR.TILE_SIZE) {
        const { col, row } = WR.utils.worldToTile(mouse.x, mouse.y);
        const type = this.terrain.getTile(col, row);
        const info = this.terrain.getInfo(type);
        const elev = this.terrain.getElevation(col, row);

        ctx.save();
        ctx.strokeStyle =
          info.safety === 'SAFE'
            ? 'rgba(110, 245, 145, 0.7)'
            : info.safety === 'CAUTION'
              ? 'rgba(247, 200, 90, 0.8)'
              : 'rgba(255, 95, 85, 0.85)';
        ctx.lineWidth = 2;
        ctx.strokeRect(col * WR.TILE_SIZE + 2, row * WR.TILE_SIZE + 2, WR.TILE_SIZE - 4, WR.TILE_SIZE - 4);

        if (this.scannerEnabled || info.safety !== 'SAFE') {
          const boxW = 205;
          const boxH = 44;
          const bx = WR.utils.clamp(mouse.x + 14, 10, WR.GAME_WIDTH - boxW - 10);
          const by = WR.utils.clamp(mouse.y - 52, WR.PLAY_START_ROW * WR.TILE_SIZE + 4, WR.GAME_HEIGHT - boxH - 8);
          ctx.fillStyle = 'rgba(10, 24, 16, 0.9)';
          ctx.strokeStyle = 'rgba(160, 224, 175, 0.35)';
          ctx.beginPath();
          ctx.roundRect(bx, by, boxW, boxH, 8);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#fff';
          ctx.font = 'bold 12px sans-serif';
          ctx.fillText(`${info.name}${elev > 0 ? ` (Elev ${elev})` : ''}`, bx + 9, by + 17);

          ctx.fillStyle =
            info.safety === 'SAFE' ? '#70f095' : info.safety === 'CAUTION' ? '#ffd166' : '#ff7b6b';
          ctx.font = 'bold 11px sans-serif';
          ctx.fillText(info.safety, bx + boxW - 58, by + 17);

          ctx.fillStyle = '#c9dfd0';
          ctx.font = '11px sans-serif';
          const shortDesc = info.desc.length > 34 ? info.desc.slice(0, 33) + '…' : info.desc;
          ctx.fillText(shortDesc, bx + 9, by + 34);
        }
        ctx.restore();
      }
    }
  }

  WR.RouteManager = RouteManager;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = RouteManager;
  }
})(typeof window !== 'undefined' ? window : globalThis);
