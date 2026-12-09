(function (global) {
  'use strict';

  const WR = (global.WR = global.WR || {});

  class Player {
    constructor(collisionManager, terrainManager, resourceManager, audioManager) {
      this.collision = collisionManager;
      this.terrain = terrainManager;
      this.resources = resourceManager;
      this.audio = audioManager;

      this.x = 100;
      this.y = 300;
      this.radius = 12;
      this.baseSpeed = 148;
      this.facing = 1; // 1 right, -1 left
      this.dirY = 0;
      this.animState = 'idle'; // idle|walking|running|climbing|jumping|interacting|rescuing|carrying|victory|defeat
      this.animTime = 0;
      this.interactTimer = 0;
      this.carryingTimer = 0;
      this.isJumping = false;
      this.jumpTimer = 0;
      this.jumpDuration = 0.36;
      this.jumpVx = 0;
      this.jumpVy = 0;
      this.jumpHeight = 0;
      this.footprintParticles = [];
    }

    spawn(col, row) {
      const pos = WR.utils.tileToWorldCenter(col, row);
      this.x = pos.x;
      this.y = pos.y;
      this.facing = 1;
      this.animState = 'idle';
      this.animTime = 0;
      this.interactTimer = 0;
      this.carryingTimer = 0;
      this.isJumping = false;
      this.jumpHeight = 0;
      this.footprintParticles = [];
    }

    triggerInteract() {
      this.interactTimer = 0.35;
      this.animState = 'interacting';
    }

    triggerCarrying(duration = 4.5) {
      this.carryingTimer = duration;
    }

    triggerJump(dx, dy) {
      if (this.isJumping) return false;
      if (this.resources.stamina < 8) return false;
      const len = Math.hypot(dx, dy);
      const jdx = len > 0.1 ? dx / len : this.facing;
      const jdy = len > 0.1 ? dy / len : 0;

      // Verify landing point is safe and within bounds
      const landX = this.x + jdx * 54;
      const landY = this.y + jdy * 54;
      const curTile = WR.utils.worldToTile(this.x, this.y);
      const curElev = this.terrain.getElevation(curTile.col, curTile.row);
      if (!this.collision.canOccupyPoint(landX, landY, this.radius, curElev, false)) {
        // Try shorter leap (38px)
        const shortX = this.x + jdx * 38;
        const shortY = this.y + jdy * 38;
        if (!this.collision.canOccupyPoint(shortX, shortY, this.radius, curElev, false)) {
          return false;
        }
        this.jumpVx = jdx * (38 / this.jumpDuration);
        this.jumpVy = jdy * (38 / this.jumpDuration);
      } else {
        this.jumpVx = jdx * (54 / this.jumpDuration);
        this.jumpVy = jdy * (54 / this.jumpDuration);
      }

      this.isJumping = true;
      this.jumpTimer = 0;
      this.resources.drainStamina(8);
      if (this.audio) this.audio.playJump();
      return true;
    }

    update(dt, input, rescueManager, routeManager) {
      this.animTime += dt;

      for (let i = this.footprintParticles.length - 1; i >= 0; i--) {
        const p = this.footprintParticles[i];
        p.life -= dt;
        p.r += dt * 16;
        if (p.life <= 0) this.footprintParticles.splice(i, 1);
      }

      if (this.resources.health <= 0) {
        this.animState = 'defeat';
        return;
      }

      if (rescueManager && rescueManager.isRescuing()) {
        this.animState = 'rescuing';
        return;
      }

      if (this.interactTimer > 0) {
        this.interactTimer -= dt;
        this.animState = 'interacting';
        return;
      }

      if (this.carryingTimer > 0) {
        this.carryingTimer = Math.max(0, this.carryingTimer - dt);
      }

      const axis = input.getMoveAxis();
      if (axis.dx > 0.1) this.facing = 1;
      else if (axis.dx < -0.1) this.facing = -1;
      this.dirY = axis.dy;

      // Jumping leap arc
      if (this.isJumping) {
        this.jumpTimer += dt;
        const prog = Math.min(1, this.jumpTimer / this.jumpDuration);
        this.jumpHeight = Math.sin(prog * Math.PI) * 18;
        this.collision.moveEntity(this, this.jumpVx, this.jumpVy, dt);
        this.animState = 'jumping';
        if (prog >= 1) {
          this.isJumping = false;
          this.jumpHeight = 0;
        }
        return;
      }

      if (input.consumeJump()) {
        if (this.triggerJump(axis.dx, axis.dy)) {
          this.animState = 'jumping';
          return;
        }
      }

      const tileInfo = this.terrain.getTileAtWorld(this.x, this.y);
      const tMeta = this.terrain.getInfo(tileInfo.type);
      const moving = Math.abs(axis.dx) > 0.01 || Math.abs(axis.dy) > 0.01;

      const wantsRun = input.isRunning() && tMeta.canRun && this.resources.stamina > 6;
      const speedMult = tMeta.speedMult * (wantsRun ? 1.48 : 1.0);
      const speed = this.baseSpeed * speedMult;

      if (moving) {
        this.collision.moveEntity(this, axis.dx * speed, axis.dy * speed, dt);

        if (routeManager) {
          routeManager.recordMovement(tileInfo.type, dt);
        }

        if (wantsRun) {
          this.resources.drainStamina(16 * dt);
        } else if (tMeta.staminaCost > 0) {
          this.resources.drainStamina(tMeta.staminaCost * dt);
          if (this.resources.stamina <= 0 && (tileInfo.type === WR.TERRAIN.MUD || tileInfo.type === WR.TERRAIN.UNSTABLE_GROUND)) {
            if (this.resources.takeDamage(14)) {
              if (this.audio) this.audio.playHurt();
              if (rescueManager) rescueManager.pushToast('Exhausted in hazardous terrain! -14 HP', '#ff7b6b', 2.0);
            }
          }
        } else {
          this.resources.recoverStamina(12 * dt);
        }

        if (this.audio) {
          this.audio.playFootstep(tileInfo.type, dt);
        }

        // Surface visual feedback
        if (
          (tileInfo.type === WR.TERRAIN.MUD || tileInfo.type === WR.TERRAIN.SHALLOW_WATER || wantsRun) &&
          Math.random() < dt * 9
        ) {
          this.footprintParticles.push({
            x: this.x,
            y: this.y + 12,
            r: 3,
            life: 0.45,
            color:
              tileInfo.type === WR.TERRAIN.SHALLOW_WATER
                ? 'rgba(175, 232, 255, 0.7)'
                : tileInfo.type === WR.TERRAIN.MUD
                  ? 'rgba(84, 58, 35, 0.65)'
                  : 'rgba(215, 200, 165, 0.5)'
          });
        }

        if (tileInfo.type === WR.TERRAIN.CLIMB_ZONE) {
          this.animState = 'climbing';
        } else if (wantsRun) {
          this.animState = 'running';
        } else if (this.carryingTimer > 0) {
          this.animState = 'carrying';
        } else {
          this.animState = 'walking';
        }
      } else {
        this.resources.recoverStamina(tMeta.staminaCost === 0 ? 18 * dt : 5 * dt);
        this.animState = this.carryingTimer > 0 ? 'carrying' : 'idle';
      }

      // Check unstable ground collapse under feet
      const curTile = WR.utils.worldToTile(this.x, this.y);
      if (this.terrain.getTile(curTile.col, curTile.row) === WR.TERRAIN.UNSTABLE_GROUND) {
        const collapsed = this.terrain.stepUnstableTile(curTile.col, curTile.row, dt);
        if (collapsed) {
          if (this.resources.takeDamage(28)) {
            if (this.audio) this.audio.playHurt();
            if (rescueManager) rescueManager.pushToast('Unstable ledge collapsed! -28 HP', '#ff7b6b', 2.2);
          }
          // Nudge to nearest safe adjacent tile if trapped
          this._nudgeToSafeNeighbor(curTile.col, curTile.row);
        }
      }

      // Check active rockfall hazard
      if (this.terrain.isHazardActiveAt(curTile.col, curTile.row) === 'rockfall') {
        if (this.resources.takeDamage(34)) {
          if (this.audio) this.audio.playHurt();
          if (rescueManager) rescueManager.pushToast('Struck by falling rock! -34 HP', '#ff7b6b', 2.2);
        }
      }
    }

    _nudgeToSafeNeighbor(col, row) {
      const dirs = [
        [0, 1],
        [0, -1],
        [1, 0],
        [-1, 0]
      ];
      for (const [dc, dr] of dirs) {
        const nc = col + dc;
        const nr = row + dr;
        const pos = WR.utils.tileToWorldCenter(nc, nr);
        if (this.collision.canOccupyPoint(pos.x, pos.y, this.radius, null, false)) {
          this.x = pos.x;
          this.y = pos.y;
          return;
        }
      }
    }

    render(ctx) {
      // Footprint/splash ripples
      for (const p of this.footprintParticles) {
        ctx.save();
        ctx.strokeStyle = p.color;
        ctx.globalAlpha = p.life / 0.45;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, p.r, p.r * 0.5, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      this.drawRanger(ctx, this.x, this.y, this.animState, this.animTime, this.facing, this.jumpHeight);
    }

    drawRanger(ctx, x, y, state, t, facing = 1, jumpHeight = 0) {
      const moving = state === 'walking' || state === 'running' || state === 'carrying';
      const speedFreq = state === 'running' ? 14 : 9;
      const stride = moving ? Math.sin(t * speedFreq) : 0;
      const bob = moving ? Math.abs(Math.sin(t * speedFreq)) * 2.2 : Math.sin(t * 2.5) * 0.8;
      const kneel = state === 'rescuing' || state === 'defeat' ? 5 : 0;
      const lean = state === 'running' ? 0.14 * facing : 0;

      ctx.save();
      ctx.translate(x, y);

      // Ground shadow
      const shadowScale = Math.max(0.55, 1 - jumpHeight / 28);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
      ctx.beginPath();
      ctx.ellipse(0, 14, 12 * shadowScale, 5 * shadowScale, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.translate(0, -jumpHeight - bob + kneel);
      ctx.rotate(lean);

      // Rescue Backpack & First-Aid pouch (behind torso depending on facing)
      const packX = -facing * 7;
      ctx.fillStyle = '#7c4d26';
      ctx.beginPath();
      ctx.roundRect(packX - 5, -9, 10, 14, 3);
      ctx.fill();
      // First-aid pouch with white medical cross
      ctx.fillStyle = '#d9483b';
      ctx.beginPath();
      ctx.roundRect(packX - 3.5, -5, 7, 7, 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(packX - 1, -4, 2, 5);
      ctx.fillRect(packX - 2.5, -2.5, 5, 2);

      // Legs & Khaki Trousers + Hiking Boots
      const legSwing = state === 'climbing' ? Math.sin(t * 10) * 4 : stride * 5;
      // Left leg
      ctx.strokeStyle = '#c4a672';
      ctx.lineWidth = 4.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-3.5, 4);
      ctx.lineTo(-4 - legSwing * 0.5, 11 - kneel * 0.5);
      ctx.stroke();
      // Right leg
      ctx.beginPath();
      ctx.moveTo(3.5, 4);
      ctx.lineTo(4 + legSwing * 0.5, 11 - kneel * 0.5);
      ctx.stroke();

      // Hiking boots
      ctx.fillStyle = '#4e331e';
      ctx.beginPath();
      ctx.ellipse(-4 - legSwing * 0.5, 12.5 - kneel * 0.5, 3.3, 2, 0, 0, Math.PI * 2);
      ctx.ellipse(4 + legSwing * 0.5, 12.5 - kneel * 0.5, 3.3, 2, 0, 0, Math.PI * 2);
      ctx.fill();

      // Forest-Green Rescue Jacket Torso
      ctx.fillStyle = '#256b40';
      ctx.beginPath();
      ctx.roundRect(-7.5, -10, 15, 16, 4);
      ctx.fill();
      // Khaki collar / utility belt
      ctx.fillStyle = '#c8ab76';
      ctx.fillRect(-7, 2, 14, 2.5);
      ctx.fillStyle = '#f5b942';
      ctx.fillRect(-1.5, 2, 3, 2.5);

      // Arms (with special poses for climbing, rescuing, interacting, carrying, victory)
      ctx.strokeStyle = '#2f824e';
      ctx.lineWidth = 3.8;
      if (state === 'victory') {
        const wave = Math.sin(t * 7) * 2;
        ctx.beginPath();
        ctx.moveTo(-7, -7);
        ctx.lineTo(-13, -16 + wave);
        ctx.moveTo(7, -7);
        ctx.lineTo(13, -16 - wave);
        ctx.stroke();
      } else if (state === 'climbing') {
        const climb = Math.sin(t * 10) * 5;
        ctx.beginPath();
        ctx.moveTo(-7, -7);
        ctx.lineTo(-9, -15 + climb);
        ctx.moveTo(7, -7);
        ctx.lineTo(9, -15 - climb);
        ctx.stroke();
      } else if (state === 'rescuing' || state === 'interacting') {
        const reach = Math.sin(t * 9) * 2;
        ctx.beginPath();
        ctx.moveTo(facing * 5, -6);
        ctx.lineTo(facing * 13, -1 + reach);
        ctx.moveTo(-facing * 5, -6);
        ctx.lineTo(facing * 8, 2);
        ctx.stroke();
      } else if (state === 'carrying') {
        ctx.beginPath();
        ctx.moveTo(facing * 5, -6);
        ctx.lineTo(facing * 11, -2);
        ctx.stroke();
        // Carried medical supply case
        ctx.fillStyle = '#f2ece1';
        ctx.fillRect(facing * 6, -5, 9, 7);
        ctx.fillStyle = '#e85a4f';
        ctx.fillRect(facing * 9.5, -3.5, 2, 4);
        ctx.fillRect(facing * 8.5, -2.5, 4, 2);
      } else {
        ctx.beginPath();
        ctx.moveTo(-7.5, -7);
        ctx.lineTo(-9.5, 1 + stride * 3.5);
        ctx.moveTo(7.5, -7);
        ctx.lineTo(9.5, 1 - stride * 3.5);
        ctx.stroke();
      }

      // Head & friendly expression
      ctx.fillStyle = '#f1c29b';
      ctx.beginPath();
      ctx.arc(0, -16, 7.2, 0, Math.PI * 2);
      ctx.fill();

      // Eyes
      ctx.fillStyle = '#221a15';
      ctx.beginPath();
      ctx.arc(facing * 2.5 - 1.5, -16.2, 1.1, 0, Math.PI * 2);
      ctx.arc(facing * 2.5 + 2.2, -16.2, 1.1, 0, Math.PI * 2);
      ctx.fill();

      // Friendly smile / determined expression
      ctx.strokeStyle = '#7a4532';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      if (state === 'defeat') {
        ctx.arc(facing * 2, -12.2, 2.2, Math.PI + 0.3, -0.3);
      } else {
        ctx.arc(facing * 2, -14.2, 2.3, 0.2, Math.PI - 0.2);
      }
      ctx.stroke();

      // Ranger Hat (wide-brim olive-tan safari hat with emerald ribbon)
      ctx.fillStyle = '#9c7c4c';
      ctx.beginPath();
      ctx.ellipse(0, -21, 10.5, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#b3905c';
      ctx.beginPath();
      ctx.roundRect(-6, -26.5, 12, 6, 3);
      ctx.fill();
      ctx.fillStyle = '#2b7a4b';
      ctx.fillRect(-6, -22.5, 12, 2);

      ctx.restore();
    }
  }

  WR.Player = Player;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = Player;
  }
})(typeof window !== 'undefined' ? window : globalThis);
