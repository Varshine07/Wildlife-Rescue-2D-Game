(function (global) {
  'use strict';

  const WR = (global.WR = global.WR || {});

  function bootstrap() {
    const canvas = document.getElementById('gameCanvas');
    if (!canvas) return;
    const engine = new WR.GameEngine(canvas);
    WR.engine = engine;
    engine.start();
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', bootstrap);
    } else {
      bootstrap();
    }
  }
})(typeof window !== 'undefined' ? window : globalThis);
