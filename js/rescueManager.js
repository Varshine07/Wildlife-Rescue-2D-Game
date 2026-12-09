(function (global) {
  'use strict';

  const WR = (global.WR = global.WR || {});

  class RescueManager {
    constructor(animalManager, resourceManager, routeManager, audioManager) {
      this.animals = animalManager;
      this.resources = resourceManager;
      this.route = routeManager;
      this.audio = audioManager;
      this.activeTarget = null;
      this.toastMessages = [];
      this.sparkles = [];
    }

    reset() {
      this.activeTarget = null;
      this.toastMessages = [];
      this.sparkles = [];
    }

    pushToast(text, color = '#6ce896', duration = 2.6) {
      this.toastMessages.push({
        text,
        color,
        life: duration,
        maxLife: duration
      });
    }

    startRescue(animal) {
      if (!animal || animal.rescued || this.activeTarget) return false;
      if (!this.resources.hasMedkit(animal.medkitCost)) {
        this.pushToast('Out of First-Aid Medkits! Find a supply crate.', '#ff7b6b', 2.6);
        if (this.audio) this.audio.playWarning();
        return false;
      }
      this.activeTarget = animal;
      animal.state = 'rescuing';
      animal.rescueProgress = 0;
      if (this.audio) this.audio.playRescueStart();
      return true;
    }

    update(dt) {
      for (let i = this.toastMessages.length - 1; i >= 0; i--) {
        this.toastMessages[i].life -= dt;
        if (this.toastMessages[i].life <= 0) {
          this.toastMessages.splice(i, 1);
        }
      }

      for (let i = this.sparkles.length - 1; i >= 0; i--) {
        const s = this.sparkles[i];
        s.life -= dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        if (s.life <= 0) this.sparkles.splice(i, 1);
      }

      if (!this.activeTarget) return { completedRescue: null };

      const animal = this.activeTarget;
      if (Math.random() < dt * 14) {
        this.sparkles.push({
          x: animal.x + (Math.random() - 0.5) * 26,
          y: animal.y + (Math.random() - 0.5) * 14,
          vx: (Math.random() - 0.5) * 18,
          vy: -22 - Math.random() * 18,
          life: 0.65,
          color: Math.random() < 0.5 ? '#8ef5ae' : '#ffe066'
        });
      }
      animal.rescueProgress = Math.min(1, animal.rescueProgress + dt / animal.rescueDuration);
      if (animal.rescueProgress >= 1) {
        this.resources.consumeMedkit(animal.medkitCost);
        animal.state = 'recovered';
        animal.rescued = true;
        animal.healBurst = 1.0;

        for (let k = 0; k < 14; k++) {
          const ang = (Math.PI * 2 * k) / 14;
          this.sparkles.push({
            x: animal.x,
            y: animal.y,
            vx: Math.cos(ang) * 48,
            vy: Math.sin(ang) * 48 - 10,
            life: 0.85,
            color: k % 2 === 0 ? '#7ef5a6' : '#ffe066'
          });
        }

        // Safe-route efficiency bonus
        const efficiency = this.route ? this.route.getSafetyEfficiency() : 1.0;
        const safeBonus = Math.round(120 * efficiency);
        const totalAward = animal.points + safeBonus;
        this.resources.addScore(totalAward);

        if (this.audio) this.audio.playRescueSuccess();
        this.pushToast(
          `Rescued ${animal.name}! +${totalAward} pts (Safe Route Bonus +${safeBonus})`,
          '#7ef5a6',
          3.1
        );

        this.activeTarget = null;
        return { completedRescue: animal, points: totalAward };
      }
      return { completedRescue: null };
    }

    isRescuing() {
      return Boolean(this.activeTarget);
    }

    renderToasts(ctx) {
      for (const s of this.sparkles) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, s.life / 0.85);
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      let y = 104;
      ctx.save();
      for (const t of this.toastMessages) {
        const alpha = Math.min(1, t.life / 0.4);
        ctx.globalAlpha = alpha;
        ctx.font = 'bold 14px sans-serif';
        const w = ctx.measureText(t.text).width + 32;
        const x = WR.GAME_WIDTH / 2 - w / 2;
        ctx.fillStyle = 'rgba(10, 26, 17, 0.9)';
        ctx.strokeStyle = t.color;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(x, y, w, 30, 9);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = t.color;
        ctx.textAlign = 'center';
        ctx.fillText(t.text, WR.GAME_WIDTH / 2, y + 20);
        y += 36;
      }
      ctx.restore();
    }
  }

  WR.RescueManager = RescueManager;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = RescueManager;
  }
})(typeof window !== 'undefined' ? window : globalThis);
