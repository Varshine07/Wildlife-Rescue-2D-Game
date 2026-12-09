(function (global) {
  'use strict';

  const WR = (global.WR = global.WR || {});

  class InputManager {
    constructor(canvas) {
      this.canvas = canvas || null;
      this.keysDown = new Set();
      this.keysJustPressed = new Set();
      this.mouse = {
        x: WR.GAME_WIDTH / 2,
        y: WR.GAME_HEIGHT / 2,
        inside: false,
        clicked: false,
        clickX: 0,
        clickY: 0
      };
      this._boundKeyDown = this._onKeyDown.bind(this);
      this._boundKeyUp = this._onKeyUp.bind(this);
      this._boundMouseMove = this._onMouseMove.bind(this);
      this._boundMouseDown = this._onMouseDown.bind(this);
      this._boundMouseLeave = this._onMouseLeave.bind(this);
      this._boundBlur = this._onBlur.bind(this);

      if (typeof window !== 'undefined') {
        this.attach();
      }
    }

    attach() {
      window.addEventListener('keydown', this._boundKeyDown);
      window.addEventListener('keyup', this._boundKeyUp);
      window.addEventListener('blur', this._boundBlur);
      if (this.canvas) {
        this.canvas.addEventListener('mousemove', this._boundMouseMove);
        this.canvas.addEventListener('mousedown', this._boundMouseDown);
        this.canvas.addEventListener('mouseleave', this._boundMouseLeave);
      }
    }

    destroy() {
      if (typeof window !== 'undefined') {
        window.removeEventListener('keydown', this._boundKeyDown);
        window.removeEventListener('keyup', this._boundKeyUp);
        window.removeEventListener('blur', this._boundBlur);
      }
      if (this.canvas) {
        this.canvas.removeEventListener('mousemove', this._boundMouseMove);
        this.canvas.removeEventListener('mousedown', this._boundMouseDown);
        this.canvas.removeEventListener('mouseleave', this._boundMouseLeave);
      }
    }

    _onBlur() {
      this.keysDown.clear();
      this.keysJustPressed.clear();
    }

    _onKeyDown(e) {
      const code = e.code;
      const handled = [
        'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
        'Space', 'KeyW', 'KeyA', 'KeyS', 'KeyD',
        'KeyE', 'KeyR', 'KeyQ', 'KeyM', 'Escape',
        'ShiftLeft', 'ShiftRight', 'Enter'
      ];
      if (handled.includes(code)) {
        e.preventDefault();
      }
      if (!this.keysDown.has(code)) {
        this.keysJustPressed.add(code);
      }
      this.keysDown.add(code);
    }

    _onKeyUp(e) {
      this.keysDown.delete(e.code);
    }

    _toLogicalPos(clientX, clientY) {
      if (!this.canvas) return { x: clientX, y: clientY };
      const rect = this.canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return { x: 0, y: 0 };
      return {
        x: ((clientX - rect.left) / rect.width) * WR.GAME_WIDTH,
        y: ((clientY - rect.top) / rect.height) * WR.GAME_HEIGHT
      };
    }

    _onMouseMove(e) {
      const pos = this._toLogicalPos(e.clientX, e.clientY);
      this.mouse.x = pos.x;
      this.mouse.y = pos.y;
      this.mouse.inside = true;
    }

    _onMouseDown(e) {
      if (e.button !== 0) return;
      const pos = this._toLogicalPos(e.clientX, e.clientY);
      this.mouse.x = pos.x;
      this.mouse.y = pos.y;
      this.mouse.clicked = true;
      this.mouse.clickX = pos.x;
      this.mouse.clickY = pos.y;
    }

    _onMouseLeave() {
      this.mouse.inside = false;
    }

    isDown(code) {
      return this.keysDown.has(code);
    }

    wasPressed(code) {
      return this.keysJustPressed.has(code);
    }

    getMoveAxis() {
      let dx = 0;
      let dy = 0;
      if (this.isDown('KeyA') || this.isDown('ArrowLeft')) dx -= 1;
      if (this.isDown('KeyD') || this.isDown('ArrowRight')) dx += 1;
      if (this.isDown('KeyW') || this.isDown('ArrowUp')) dy -= 1;
      if (this.isDown('KeyS') || this.isDown('ArrowDown')) dy += 1;
      if (dx !== 0 && dy !== 0) {
        const inv = 1 / Math.SQRT2;
        dx *= inv;
        dy *= inv;
      }
      return { dx, dy };
    }

    isRunning() {
      return this.isDown('ShiftLeft') || this.isDown('ShiftRight');
    }

    consumeAction() {
      return this.wasPressed('KeyE');
    }

    consumeJump() {
      return this.wasPressed('Space');
    }

    consumeClick() {
      if (!this.mouse.clicked) return null;
      this.mouse.clicked = false;
      return { x: this.mouse.clickX, y: this.mouse.clickY };
    }

    endFrame() {
      this.keysJustPressed.clear();
      this.mouse.clicked = false;
    }
  }

  WR.InputManager = InputManager;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = InputManager;
  }
})(typeof window !== 'undefined' ? window : globalThis);
