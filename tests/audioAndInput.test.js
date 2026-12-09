const assert = require('assert');
const WR = require('../js/gameState.js');
const SaveManager = require('../js/saveManager.js');
const AudioManager = require('../js/audioManager.js');
const InputManager = require('../js/inputManager.js');

// 1. AudioManager headless & SaveManager sync
{
  const store = new Map();
  const mockStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, v)
  };
  const sm = new SaveManager(mockStorage);
  const audio = new AudioManager(sm);

  assert.strictEqual(audio.muted, false);
  audio.setVolume(0.45);
  assert.strictEqual(audio.volume, 0.45);
  assert.strictEqual(sm.getSettings().masterVolume, 0.45);

  audio.toggleMute();
  assert.strictEqual(audio.muted, true);
  assert.strictEqual(sm.getSettings().muted, true);

  // Safe no-op calls without Web Audio context
  audio.playClick();
  audio.playRescueSuccess();
  audio.playVictory();
}

// 2. InputManager movement normalization & action consumption
{
  const input = new InputManager(null);
  input._onKeyDown({ code: 'KeyW', preventDefault() {} });
  input._onKeyDown({ code: 'KeyD', preventDefault() {} });
  input._onKeyDown({ code: 'ShiftLeft', preventDefault() {} });
  input._onKeyDown({ code: 'KeyE', preventDefault() {} });
  input._onKeyDown({ code: 'Space', preventDefault() {} });

  const axis = input.getMoveAxis();
  const mag = Math.hypot(axis.dx, axis.dy);
  assert.ok(Math.abs(mag - 1.0) < 1e-6, 'Diagonal movement vector must be unit length');
  assert.strictEqual(input.isRunning(), true);
  assert.strictEqual(input.consumeAction(), true);
  assert.strictEqual(input.consumeJump(), true);

  input.endFrame();
  assert.strictEqual(input.consumeAction(), false, 'Just-pressed flags clear after endFrame');

  input._onKeyUp({ code: 'KeyW' });
  input._onKeyUp({ code: 'KeyD' });
  const stopped = input.getMoveAxis();
  assert.strictEqual(stopped.dx, 0);
  assert.strictEqual(stopped.dy, 0);
}

console.log('All audio and input manager tests passed!');
