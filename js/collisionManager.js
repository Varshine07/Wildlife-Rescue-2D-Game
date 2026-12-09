(function (global) {
  'use strict';

  const WR = (global.WR = global.WR || {});

  class CollisionManager {
    constructor(terrainManager) {
      this.terrain = terrainManager;
    }

    canOccupyPoint(x, y, radius, fromElev = null, ignoreHazards = false, fromType = null) {
      const minX = x - radius;
      const maxX = x + radius;
      const minY = y - radius;
      const maxY = y + radius;

      if (minX < 2 || maxX > WR.GAME_WIDTH - 2 || minY < WR.PLAY_START_ROW * WR.TILE_SIZE + 2 || maxY > WR.GAME_HEIGHT - 2) {
        return false;
      }

      const samples = [
        { px: minX, py: minY },
        { px: maxX, py: minY },
        { px: minX, py: maxY },
        { px: maxX, py: maxY },
        { px: x, py: y }
      ];

      const centerTile = WR.utils.worldToTile(x, y);
      const centerType = this.terrain.getTile(centerTile.col, centerTile.row);

      for (const s of samples) {
        const { col, row } = WR.utils.worldToTile(s.px, s.py);
        const type = this.terrain.getTile(col, row);
        const info = this.terrain.getInfo(type);
        if (!info.passable && !ignoreHazards) {
          return false;
        }
        if (fromElev !== null && !ignoreHazards) {
          const targetElev = this.terrain.getElevation(col, row);
          const diff = Math.abs(targetElev - fromElev);
          if (diff > 1) return false;
          if (
            diff === 1 &&
            type !== WR.TERRAIN.CLIMB_ZONE &&
            centerType !== WR.TERRAIN.CLIMB_ZONE &&
            fromType !== WR.TERRAIN.CLIMB_ZONE
          ) {
            return false;
          }
        }
      }
      return true;
    }

    canStepTile(fromCol, fromRow, toCol, toRow, allowLockedGates = false) {
      if (toCol < 0 || toCol >= WR.GRID_COLS || toRow < WR.PLAY_START_ROW || toRow >= WR.GRID_ROWS) {
        return false;
      }
      const fromType = this.terrain.getTile(fromCol, fromRow);
      const toType = this.terrain.getTile(toCol, toRow);
      const info = this.terrain.getInfo(toType);

      if (!info.passable) {
        if (allowLockedGates && toType === WR.TERRAIN.CLOSED_GATE) {
          // Considered conditionally reachable via switch
        } else {
          return false;
        }
      }

      const fromElev = this.terrain.getElevation(fromCol, fromRow);
      const toElev = this.terrain.getElevation(toCol, toRow);
      const diff = Math.abs(toElev - fromElev);
      if (diff > 1) return false;
      if (diff === 1 && fromType !== WR.TERRAIN.CLIMB_ZONE && toType !== WR.TERRAIN.CLIMB_ZONE) {
        return false;
      }
      return true;
    }

    moveEntity(entity, vx, vy, dt) {
      const fromTile = WR.utils.worldToTile(entity.x, entity.y);
      const fromElev = this.terrain.getElevation(fromTile.col, fromTile.row);
      const fromType = this.terrain.getTile(fromTile.col, fromTile.row);
      const radius = entity.radius || 12;

      let nextX = entity.x;
      let nextY = entity.y;
      let blocked = false;

      if (vx !== 0) {
        const candX = entity.x + vx * dt;
        if (this.canOccupyPoint(candX, entity.y, radius, fromElev, entity.isJumping, fromType)) {
          nextX = candX;
        } else {
          blocked = true;
        }
      }

      if (vy !== 0) {
        const curTile = WR.utils.worldToTile(nextX, entity.y);
        const curElev = this.terrain.getElevation(curTile.col, curTile.row);
        const curType = this.terrain.getTile(curTile.col, curTile.row);
        const candY = entity.y + vy * dt;
        if (this.canOccupyPoint(nextX, candY, radius, curElev, entity.isJumping, curType)) {
          nextY = candY;
        } else {
          blocked = true;
        }
      }

      entity.x = nextX;
      entity.y = nextY;
      return { blocked, x: nextX, y: nextY };
    }
  }

  WR.CollisionManager = CollisionManager;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = CollisionManager;
  }
})(typeof window !== 'undefined' ? window : globalThis);
