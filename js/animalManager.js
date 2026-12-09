(function (global) {
  'use strict';

  const WR = (global.WR = global.WR || {});

  const ANIMAL_META = {
    deer: { label: 'Injured Deer', points: 250, medkits: 1 },
    rabbit: { label: 'Injured Rabbit', points: 200, medkits: 1 },
    fox: { label: 'Injured Fox', points: 275, medkits: 1 },
    elephant: { label: 'Elephant Calf', points: 450, medkits: 1 },
    turtle: { label: 'Marsh Turtle', points: 250, medkits: 1 },
    owl: { label: 'Barn Owl', points: 300, medkits: 1 },
    monkey: { label: 'Ridge Monkey', points: 325, medkits: 1 }
  };

  class AnimalManager {
    constructor() {
      this.animals = [];
      this.time = 0;
    }

    loadLevel(levelConfig) {
      this.time = 0;
      this.animals = (levelConfig.animals || []).map((a, idx) => {
        const pos = WR.utils.tileToWorldCenter(a.col, a.row);
        const meta = ANIMAL_META[a.species] || ANIMAL_META.deer;
        return {
          id: a.id || `animal_${idx}`,
          species: a.species,
          name: a.name || meta.label,
          col: a.col,
          row: a.row,
          x: pos.x,
          y: pos.y,
          state: 'injured', // injured | rescuing | recovered | idle
          rescued: false,
          rescueProgress: 0,
          rescueDuration: a.duration || 1.6,
          points: meta.points,
          medkitCost: a.medkitCost || meta.medkits,
          phase: idx * 1.4,
          healBurst: 0
        };
      });
    }

    getRescuedCount() {
      return this.animals.filter((a) => a.rescued).length;
    }

    getTotalCount() {
      return this.animals.length;
    }

    allRescued() {
      return this.animals.length > 0 && this.animals.every((a) => a.rescued);
    }

    findNearbyInjured(x, y, maxDist = 56) {
      let closest = null;
      let bestDist = Infinity;
      for (const a of this.animals) {
        if (a.rescued) continue;
        const d = WR.utils.dist(x, y, a.x, a.y);
        if (d <= maxDist && d < bestDist) {
          bestDist = d;
          closest = a;
        }
      }
      return closest;
    }

    update(dt) {
      this.time += dt;
      for (const a of this.animals) {
        a.phase += dt * 3;
        if (a.healBurst > 0) {
          a.healBurst = Math.max(0, a.healBurst - dt);
        }
      }
    }

    render(ctx, player) {
      for (const a of this.animals) {
        this.drawAnimal(ctx, a.species, a.x, a.y, a.state, a.phase, a.rescueProgress, a.healBurst);

        // Interaction prompt when player is nearby
        if (player && !a.rescued && a.state === 'injured') {
          const dist = WR.utils.dist(player.x, player.y, a.x, a.y);
          if (dist <= 62) {
            ctx.save();
            ctx.fillStyle = 'rgba(10, 26, 17, 0.92)';
            ctx.strokeStyle = '#6ce896';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.roundRect(a.x - 66, a.y - 46, 132, 22, 7);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#e8ffef';
            ctx.font = 'bold 11px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(`[E] Rescue ${a.name}`, a.x, a.y - 31);
            ctx.restore();
          }
        }
      }
    }

    drawAnimal(ctx, species, x, y, state = 'idle', phase = 0, rescueProgress = 0, healBurst = 0) {
      const isInjured = state === 'injured';
      const isRecovered = state === 'recovered';
      const shiver = isInjured ? Math.sin(phase * 4.5) * 1.1 : 0;
      const hop = isRecovered ? Math.abs(Math.sin(phase * 1.8)) * 5 : Math.sin(phase * 0.9) * 1.2;

      ctx.save();
      ctx.translate(x + shiver, y - hop);

      // Soft ground shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
      ctx.beginPath();
      ctx.ellipse(0, 14 + hop, species === 'elephant' ? 18 : 13, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      // Distress pulse ring for injured animals
      if (isInjured) {
        const pulse = 0.45 + 0.4 * Math.sin(phase * 2.2);
        ctx.strokeStyle = `rgba(255, 118, 92, ${pulse})`;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(0, 11, 18 + Math.sin(phase * 2.2) * 2, 9, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      if (species === 'deer') this._drawDeer(ctx, phase, isInjured);
      else if (species === 'rabbit') this._drawRabbit(ctx, phase, isInjured);
      else if (species === 'fox') this._drawFox(ctx, phase, isInjured);
      else if (species === 'elephant') this._drawElephant(ctx, phase, isInjured);
      else if (species === 'turtle') this._drawTurtle(ctx, phase, isInjured);
      else if (species === 'owl') this._drawOwl(ctx, phase, isInjured);
      else if (species === 'monkey') this._drawMonkey(ctx, phase, isInjured);

      // Injured bandage & alert badge
      if (isInjured) {
        ctx.fillStyle = '#fff5ea';
        ctx.strokeStyle = '#e85a4f';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(-5, 3, 10, 5, 2);
        ctx.fill();
        ctx.stroke();

        // Floating medical alert badge
        const bob = Math.sin(phase * 2) * 2;
        ctx.fillStyle = '#e85a4f';
        ctx.beginPath();
        ctx.arc(0, -25 + bob, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.fillRect(-1.5, -29 + bob, 3, 8);
        ctx.fillRect(-4, -26.5 + bob, 8, 3);
      }

      // Rescuing progress ring
      if (state === 'rescuing') {
        ctx.strokeStyle = 'rgba(255,255,255,0.25)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, -2, 22, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#6ce896';
        ctx.beginPath();
        ctx.arc(0, -2, 22, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * rescueProgress);
        ctx.stroke();
      }

      // Recovered happy heart & sparkles
      if (isRecovered) {
        const hb = Math.sin(phase * 1.6) * 2;
        ctx.fillStyle = '#6ce896';
        ctx.font = 'bold 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('💚', 0, -24 + hb);
        if (healBurst > 0) {
          ctx.strokeStyle = `rgba(110, 245, 145, ${healBurst})`;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(0, 0, 18 + (1 - healBurst) * 24, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      ctx.restore();
    }

    _drawDeer(ctx, phase, isInjured) {
      const earTilt = Math.sin(phase * 1.4) * 0.1;
      // Legs
      ctx.strokeStyle = '#9e6234';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-7, 4);
      ctx.lineTo(-8, 13);
      ctx.moveTo(6, 4);
      ctx.lineTo(isInjured ? 9 : 7, 13);
      ctx.stroke();

      // Body
      ctx.fillStyle = '#c47b42';
      ctx.beginPath();
      ctx.ellipse(0, 2, 12, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      // Fawn spots
      ctx.fillStyle = '#f8e3c4';
      ctx.beginPath();
      ctx.arc(-4, 0, 1.6, 0, Math.PI * 2);
      ctx.arc(2, -1, 1.5, 0, Math.PI * 2);
      ctx.arc(5, 2, 1.4, 0, Math.PI * 2);
      ctx.fill();

      // Neck & head
      ctx.fillStyle = '#cc8449';
      ctx.beginPath();
      ctx.roundRect(4, -10, 6, 11, 3);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(8, -11, 6.5, 5, isInjured ? 0.25 : -0.1, 0, Math.PI * 2);
      ctx.fill();

      // Ears & small antlers
      ctx.save();
      ctx.translate(6, -15);
      ctx.rotate(earTilt);
      ctx.fillStyle = '#b66e37';
      ctx.beginPath();
      ctx.ellipse(-2, -3, 2, 4.5, -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#e5cba8';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(1, 0);
      ctx.lineTo(0, -6);
      ctx.moveTo(0, -3);
      ctx.lineTo(3, -5);
      ctx.stroke();
      ctx.restore();

      // Eye & nose
      ctx.fillStyle = '#241811';
      ctx.beginPath();
      ctx.arc(10, -12, 1.3, 0, Math.PI * 2);
      ctx.arc(14, -10, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }

    _drawRabbit(ctx, phase, isInjured) {
      const earWiggle = Math.sin(phase * 2) * 0.14;
      // Fluffy tail
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-10, 4, 4, 0, Math.PI * 2);
      ctx.fill();
      // Body
      ctx.fillStyle = '#eadbc8';
      ctx.beginPath();
      ctx.ellipse(0, 4, 10, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();
      // Head
      ctx.fillStyle = '#f3e7d8';
      ctx.beginPath();
      ctx.arc(6, -4, 6, 0, Math.PI * 2);
      ctx.fill();
      // Long ears
      ctx.save();
      ctx.translate(5, -9);
      ctx.rotate(isInjured ? -0.4 : earWiggle);
      ctx.fillStyle = '#eadbc8';
      ctx.beginPath();
      ctx.ellipse(-2, -6, 2.2, 6, -0.2, 0, Math.PI * 2);
      ctx.ellipse(2, -6, 2.2, 6, 0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f4a9b8';
      ctx.beginPath();
      ctx.ellipse(-2, -6, 1, 3.8, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      // Eye & pink nose
      ctx.fillStyle = '#221a16';
      ctx.beginPath();
      ctx.arc(8, -5, 1.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f2849e';
      ctx.beginPath();
      ctx.arc(11.5, -3.5, 1.3, 0, Math.PI * 2);
      ctx.fill();
    }

    _drawFox(ctx, phase, isInjured) {
      const tailSway = Math.sin(phase * 1.8) * 0.18;
      // Bushy tail
      ctx.save();
      ctx.translate(-9, 4);
      ctx.rotate(tailSway);
      ctx.fillStyle = '#d95d24';
      ctx.beginPath();
      ctx.ellipse(-5, -1, 8, 4.2, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff8ef';
      ctx.beginPath();
      ctx.arc(-11, -3, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Body
      ctx.fillStyle = '#e0692b';
      ctx.beginPath();
      ctx.ellipse(0, 3, 11, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      // Cream chest
      ctx.fillStyle = '#fff1df';
      ctx.beginPath();
      ctx.ellipse(6, 4, 4.5, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      // Head
      ctx.fillStyle = '#e77333';
      ctx.beginPath();
      ctx.ellipse(7, -6, 6.5, 5.2, isInjured ? 0.2 : 0, 0, Math.PI * 2);
      ctx.fill();
      // Pointed ears
      ctx.fillStyle = '#c44b19';
      ctx.beginPath();
      ctx.moveTo(3, -10);
      ctx.lineTo(5, -17);
      ctx.lineTo(8, -11);
      ctx.moveTo(7, -10);
      ctx.lineTo(10, -17);
      ctx.lineTo(12, -10);
      ctx.fill();
      // Eye & nose
      ctx.fillStyle = '#1f1612';
      ctx.beginPath();
      ctx.arc(9, -7, 1.3, 0, Math.PI * 2);
      ctx.arc(13.5, -5.5, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }

    _drawElephant(ctx, phase, isInjured) {
      const trunkCurl = Math.sin(phase * 1.5) * 2.5;
      // Sturdy legs
      ctx.fillStyle = '#737d87';
      ctx.fillRect(-10, 4, 5, 9);
      ctx.fillRect(4, 4, 5, 9);
      // Body
      ctx.fillStyle = '#85909b';
      ctx.beginPath();
      ctx.ellipse(-1, 1, 14, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      // Head
      ctx.fillStyle = '#8f9aa6';
      ctx.beginPath();
      ctx.arc(9, -5, 8, 0, Math.PI * 2);
      ctx.fill();
      // Big floppy ear
      ctx.fillStyle = '#717c87';
      ctx.beginPath();
      ctx.ellipse(3, -5, 5.5, 7.5, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#c9a0a8';
      ctx.beginPath();
      ctx.ellipse(3, -5, 3, 4.8, -0.2, 0, Math.PI * 2);
      ctx.fill();
      // Trunk
      ctx.strokeStyle = '#8f9aa6';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(15, -3);
      ctx.quadraticCurveTo(20, 2, 16, 7 + (isInjured ? 2 : trunkCurl));
      ctx.stroke();
      // Eye
      ctx.fillStyle = '#1d2228';
      ctx.beginPath();
      ctx.arc(11, -7, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }

    _drawTurtle(ctx, phase, isInjured) {
      const headPeek = isInjured ? 0 : Math.sin(phase * 1.5) * 1.5;
      // Flippers
      ctx.fillStyle = '#5f9456';
      ctx.beginPath();
      ctx.ellipse(-6, 7, 4, 2.5, 0.3, 0, Math.PI * 2);
      ctx.ellipse(6, 7, 4, 2.5, -0.3, 0, Math.PI * 2);
      ctx.fill();
      // Head
      ctx.fillStyle = '#6da663';
      ctx.beginPath();
      ctx.arc(11 + headPeek, 1, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1d291a';
      ctx.beginPath();
      ctx.arc(12.5 + headPeek, 0, 1.1, 0, Math.PI * 2);
      ctx.fill();
      // Dome shell
      ctx.fillStyle = '#3f6b3c';
      ctx.beginPath();
      ctx.arc(0, 4, 11, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#b4c97d';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 4, 10.5, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = '#5c8d4f';
      ctx.beginPath();
      ctx.arc(0, -1, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    _drawOwl(ctx, phase, isInjured) {
      const wingFlap = isInjured ? 0 : Math.sin(phase * 2.2) * 0.22;
      // Wings
      ctx.fillStyle = '#8b6343';
      ctx.save();
      ctx.rotate(wingFlap);
      ctx.beginPath();
      ctx.ellipse(-9, 1, 4.5, 8, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.save();
      ctx.rotate(-wingFlap);
      ctx.beginPath();
      ctx.ellipse(9, 1, 4.5, 8, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Body
      ctx.fillStyle = '#a87c56';
      ctx.beginPath();
      ctx.ellipse(0, 0, 9.5, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      // Cream chest
      ctx.fillStyle = '#f2e3cd';
      ctx.beginPath();
      ctx.ellipse(0, 3, 6, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      // Facial disc & golden eyes
      ctx.fillStyle = '#fff5e4';
      ctx.beginPath();
      ctx.arc(-3.5, -5, 3.6, 0, Math.PI * 2);
      ctx.arc(3.5, -5, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f5b942';
      ctx.beginPath();
      ctx.arc(-3.5, -5, 2.2, 0, Math.PI * 2);
      ctx.arc(3.5, -5, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1d1612';
      ctx.beginPath();
      ctx.arc(-3.5, -5, 1.1, 0, Math.PI * 2);
      ctx.arc(3.5, -5, 1.1, 0, Math.PI * 2);
      ctx.fill();
      // Beak
      ctx.fillStyle = '#e08b26';
      ctx.beginPath();
      ctx.moveTo(-2, -3);
      ctx.lineTo(2, -3);
      ctx.lineTo(0, 0.5);
      ctx.fill();
    }

    _drawMonkey(ctx, phase, isInjured) {
      const tailCurl = Math.sin(phase * 1.9) * 3;
      // Curled tail
      ctx.strokeStyle = '#8d5b32';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-8, 4);
      ctx.bezierCurveTo(-16, 2, -18, -10 + tailCurl, -11, -11 + tailCurl);
      ctx.stroke();

      // Body
      ctx.fillStyle = '#9c6639';
      ctx.beginPath();
      ctx.ellipse(0, 3, 9, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e6c199';
      ctx.beginPath();
      ctx.ellipse(0, 4, 5, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Head & ears
      ctx.fillStyle = '#9c6639';
      ctx.beginPath();
      ctx.arc(-6, -8, 3.2, 0, Math.PI * 2);
      ctx.arc(6, -8, 3.2, 0, Math.PI * 2);
      ctx.arc(0, -7, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f0cba3';
      ctx.beginPath();
      ctx.ellipse(0, -6, 4.8, 4.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#221812';
      ctx.beginPath();
      ctx.arc(-2, -7.5, 1.1, 0, Math.PI * 2);
      ctx.arc(2, -7.5, 1.1, 0, Math.PI * 2);
      ctx.fill();
      if (!isInjured) {
        ctx.strokeStyle = '#472814';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(0, -5, 2, 0.1, Math.PI - 0.1);
        ctx.stroke();
      }
    }
  }

  WR.AnimalManager = AnimalManager;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = AnimalManager;
  }
})(typeof window !== 'undefined' ? window : globalThis);
