(function (global) {
  'use strict';

  const WR = (global.WR = global.WR || {});

  class ResourceManager {
    constructor() {
      this.medkits = 3;
      this.maxMedkits = 3;
      this.gear = 1;
      this.maxGear = 1;
      this.stamina = 100;
      this.maxStamina = 100;
      this.health = 100;
      this.maxHealth = 100;
      this.timeLeft = 180;
      this.maxTime = 180;
      this.score = 0;
      this.crates = [];
      this.damageCooldown = 0;
    }

    loadLevel(levelConfig) {
      const res = levelConfig.resources || {};
      this.medkits = res.medkits ?? 3;
      this.maxMedkits = this.medkits;
      this.gear = res.gear ?? 0;
      this.maxGear = this.gear;
      this.stamina = res.stamina ?? 100;
      this.maxStamina = this.stamina;
      this.health = 100;
      this.maxHealth = 100;
      this.timeLeft = res.timeLimit ?? 180;
      this.maxTime = this.timeLeft;
      this.score = 0;
      this.damageCooldown = 0;
      this.crates = (levelConfig.crates || []).map((c, i) => {
        const pos = WR.utils.tileToWorldCenter(c.col, c.row);
        return {
          id: `crate_${i}`,
          col: c.col,
          row: c.row,
          x: pos.x,
          y: pos.y,
          medkits: c.medkits || 0,
          gear: c.gear || 0,
          collected: false
        };
      });
    }

    hasMedkit(count = 1) {
      return this.medkits >= count;
    }

    consumeMedkit(count = 1) {
      if (this.medkits < count) return false;
      this.medkits -= count;
      return true;
    }

    hasGear(count = 1) {
      return this.gear >= count;
    }

    consumeGear(count = 1) {
      if (this.gear < count) return false;
      this.gear -= count;
      return true;
    }

    drainStamina(amount) {
      this.stamina = Math.max(0, this.stamina - amount);
    }

    recoverStamina(amount) {
      this.stamina = Math.min(this.maxStamina, this.stamina + amount);
    }

    takeDamage(amount) {
      if (this.damageCooldown > 0) return false;
      this.health = Math.max(0, this.health - amount);
      this.damageCooldown = 0.9;
      return true;
    }

    heal(amount) {
      this.health = Math.min(this.maxHealth, this.health + amount);
    }

    addScore(points) {
      this.score = Math.max(0, this.score + Math.round(points));
    }

    collectCrateAt(x, y, maxDist = 36) {
      for (const crate of this.crates) {
        if (crate.collected) continue;
        if (WR.utils.dist(x, y, crate.x, crate.y) <= maxDist) {
          crate.collected = true;
          this.medkits += crate.medkits;
          this.gear += crate.gear;
          this.addScore(75);
          return crate;
        }
      }
      return null;
    }

    update(dt) {
      if (this.damageCooldown > 0) {
        this.damageCooldown = Math.max(0, this.damageCooldown - dt);
      }
      this.timeLeft = Math.max(0, this.timeLeft - dt);
    }

    isOutOfTime() {
      return this.timeLeft <= 0;
    }

    isDefeated() {
      return this.health <= 0 || this.timeLeft <= 0;
    }

    renderCrates(ctx, time) {
      for (const crate of this.crates) {
        if (crate.collected) continue;
        const bob = Math.sin(time * 3 + crate.col) * 2;
        ctx.save();
        ctx.translate(crate.x, crate.y + bob);

        ctx.fillStyle = 'rgba(0,0,0,0.32)';
        ctx.beginPath();
        ctx.ellipse(0, 11 - bob, 13, 5, 0, 0, Math.PI * 2);
        ctx.fill();

        // Supply box
        ctx.fillStyle = '#a8703b';
        ctx.beginPath();
        ctx.roundRect(-12, -10, 24, 20, 4);
        ctx.fill();
        ctx.strokeStyle = '#633c18';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Medical cross badge
        ctx.fillStyle = '#fff';
        ctx.fillRect(-5, -4, 10, 8);
        ctx.fillStyle = '#e85a4f';
        ctx.fillRect(-1.5, -3, 3, 6);
        ctx.fillRect(-3.5, -1, 7, 2);

        ctx.restore();
      }
    }
  }

  WR.ResourceManager = ResourceManager;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = ResourceManager;
  }
})(typeof window !== 'undefined' ? window : globalThis);
