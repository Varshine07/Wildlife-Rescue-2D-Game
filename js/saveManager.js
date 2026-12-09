(function (global) {
  'use strict';

  const WR = (global.WR = global.WR || {});
  const STORAGE_KEY = 'wildlife_rescue_save_v1';

  const DEFAULT_SAVE = {
    unlockedLevel: 1,
    completedLevels: {},
    bestScores: {},
    bestTimes: {},
    settings: {
      masterVolume: 0.7,
      muted: false,
      showRouteHints: true,
      particlesEnabled: true
    }
  };

  function cloneDefault() {
    return JSON.parse(JSON.stringify(DEFAULT_SAVE));
  }

  class SaveManager {
    constructor(storage) {
      this.storage = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
      this.data = this.load();
    }

    load() {
      try {
        if (!this.storage) return cloneDefault();
        const raw = this.storage.getItem(STORAGE_KEY);
        if (!raw) return cloneDefault();
        const parsed = JSON.parse(raw);
        return {
          ...cloneDefault(),
          ...parsed,
          settings: {
            ...DEFAULT_SAVE.settings,
            ...(parsed.settings || {})
          },
          completedLevels: { ...(parsed.completedLevels || {}) },
          bestScores: { ...(parsed.bestScores || {}) },
          bestTimes: { ...(parsed.bestTimes || {}) }
        };
      } catch (_err) {
        return cloneDefault();
      }
    }

    save() {
      try {
        if (this.storage) {
          this.storage.setItem(STORAGE_KEY, JSON.stringify(this.data));
        }
      } catch (_err) {
        // Ignore storage quota errors gracefully
      }
    }

    isLevelUnlocked(levelNum) {
      return levelNum <= (this.data.unlockedLevel || 1);
    }

    isLevelCompleted(levelNum) {
      return Boolean(this.data.completedLevels[levelNum]);
    }

    getBestScore(levelNum) {
      return this.data.bestScores[levelNum] || 0;
    }

    getTotalScore() {
      return Object.values(this.data.bestScores).reduce((sum, s) => sum + s, 0);
    }

    recordLevelComplete(levelNum, score, elapsedSeconds) {
      this.data.completedLevels[levelNum] = true;
      if (levelNum >= this.data.unlockedLevel && levelNum < 5) {
        this.data.unlockedLevel = levelNum + 1;
      }
      if (score > (this.data.bestScores[levelNum] || 0)) {
        this.data.bestScores[levelNum] = score;
      }
      const prevTime = this.data.bestTimes[levelNum];
      if (prevTime === undefined || elapsedSeconds < prevTime) {
        this.data.bestTimes[levelNum] = Math.round(elapsedSeconds * 10) / 10;
      }
      this.save();
    }

    getSettings() {
      return this.data.settings;
    }

    updateSettings(patch) {
      this.data.settings = { ...this.data.settings, ...patch };
      this.save();
    }

    resetProgress() {
      const keepSettings = { ...this.data.settings };
      this.data = cloneDefault();
      this.data.settings = keepSettings;
      this.save();
    }
  }

  WR.SaveManager = SaveManager;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = SaveManager;
  }
})(typeof window !== 'undefined' ? window : globalThis);
