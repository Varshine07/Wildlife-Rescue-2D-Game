(function (global) {
  'use strict';

  const WR = (global.WR = global.WR || {});

  class SwitchManager {
    constructor(terrainManager, audioManager) {
      this.terrain = terrainManager;
      this.audio = audioManager;
      this.switches = [];
      this.effects = [];
    }

    loadLevel(levelConfig) {
      this.effects = [];
      this.switches = (levelConfig.switches || []).map((sw, idx) => {
        const pos = WR.utils.tileToWorldCenter(sw.col, sw.row);
        return {
          id: sw.id || `sw_${idx}`,
          name: sw.name || 'Environmental Lever',
          kind: sw.kind || 'bridge',
          col: sw.col,
          row: sw.row,
          x: pos.x,
          y: pos.y,
          activated: false,
          leverAngle: -0.5,
          targets: sw.targets || [],
          elevationUpdates: sw.elevationUpdates || [],
          message: sw.message || 'Path opened!'
        };
      });
    }

    findNearbySwitch(x, y, maxDist = 52) {
      for (const sw of this.switches) {
        if (WR.utils.dist(x, y, sw.x, sw.y) <= maxDist) {
          return sw;
        }
      }
      return null;
    }

    activateSwitch(sw) {
      if (!sw || sw.activated) return false;
      sw.activated = true;

      for (const t of sw.targets) {
        this.terrain.setTile(t.col, t.row, t.toTerrain);
        const center = WR.utils.tileToWorldCenter(t.col, t.row);
        this.effects.push({
          x: center.x,
          y: center.y,
          life: 0.9,
          maxLife: 0.9,
          color: sw.kind === 'bridge' ? '#f5c85a' : '#6ce896'
        });
      }

      for (const eu of sw.elevationUpdates) {
        if (this.terrain.elevations[eu.row]) {
          this.terrain.elevations[eu.row][eu.col] = eu.elevation;
        }
      }

      if (this.audio) {
        this.audio.playSwitch();
        if (sw.kind === 'bridge' || sw.kind === 'platform') {
          this.audio.playBridgeMove();
        }
      }
      return true;
    }

    update(dt) {
      for (const sw of this.switches) {
        const targetAngle = sw.activated ? 0.55 : -0.55;
        sw.leverAngle = WR.utils.lerp(sw.leverAngle, targetAngle, Math.min(1, dt * 8));
      }
      for (let i = this.effects.length - 1; i >= 0; i--) {
        this.effects[i].life -= dt;
        if (this.effects[i].life <= 0) {
          this.effects.splice(i, 1);
        }
      }
    }

    render(ctx, player) {
      for (const sw of this.switches) {
        ctx.save();
        ctx.translate(sw.x, sw.y);

        // Shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
        ctx.beginPath();
        ctx.ellipse(0, 11, 14, 6, 0, 0, Math.PI * 2);
        ctx.fill();

        // Stone & timber pedestal
        ctx.fillStyle = '#4e585e';
        ctx.beginPath();
        ctx.roundRect(-12, -2, 24, 14, 4);
        ctx.fill();
        ctx.fillStyle = '#75828a';
        ctx.fillRect(-10, -1, 20, 4);

        // Indicator crystal
        ctx.fillStyle = sw.activated ? '#5ce68a' : '#f5b942';
        ctx.beginPath();
        ctx.arc(0, 6, 3.5, 0, Math.PI * 2);
        ctx.fill();

        // Lever arm
        ctx.save();
        ctx.translate(0, -1);
        ctx.rotate(sw.leverAngle);
        ctx.strokeStyle = '#c89552';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -15);
        ctx.stroke();
        ctx.fillStyle = sw.activated ? '#5ce68a' : '#e85a4f';
        ctx.beginPath();
        ctx.arc(0, -16, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Nearby prompt
        if (player && !sw.activated && WR.utils.dist(player.x, player.y, sw.x, sw.y) <= 56) {
          ctx.fillStyle = 'rgba(10, 26, 17, 0.9)';
          ctx.strokeStyle = '#f5c85a';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.roundRect(-62, -44, 124, 22, 6);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#fff5cf';
          ctx.font = 'bold 11px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(`[E] ${sw.name}`, 0, -29);
        }
        ctx.restore();
      }

      for (const fx of this.effects) {
        const p = 1 - fx.life / fx.maxLife;
        ctx.save();
        ctx.strokeStyle = fx.color;
        ctx.globalAlpha = 1 - p;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(fx.x, fx.y, 10 + p * 26, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  WR.SwitchManager = SwitchManager;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = SwitchManager;
  }
})(typeof window !== 'undefined' ? window : globalThis);
