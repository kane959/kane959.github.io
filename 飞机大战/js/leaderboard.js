class Leaderboard {
  constructor(maxEntries = 10) {
    this.maxEntries = maxEntries;
    this.entries = Utils.getStorage(CONFIG.STORAGE_KEYS.LEADERBOARD, []);
  }

  add(score, mode, wave, kills, time) {
    this.entries.push({
      score,
      mode,
      wave,
      kills,
      time,
      date: new Date().toISOString(),
    });

    this.entries.sort((a, b) => b.score - a.score);
    this.entries = this.entries.slice(0, this.maxEntries);

    Utils.setStorage(CONFIG.STORAGE_KEYS.LEADERBOARD, this.entries);
  }

  getTop(count = 10) {
    return this.entries.slice(0, count);
  }

  isHighScore(score) {
    if (this.entries.length === 0) return true;
    return score > this.entries[this.entries.length - 1].score;
  }

  clear() {
    this.entries = [];
    Utils.setStorage(CONFIG.STORAGE_KEYS.LEADERBOARD, []);
  }

  format(entries = this.entries) {
    return entries.map((entry, index) => ({
      rank: index + 1,
      score: Utils.formatNumber(entry.score),
      mode: this.getModeName(entry.mode),
      wave: entry.wave,
      kills: entry.kills,
      time: Utils.formatTime(entry.time),
      date: new Date(entry.date).toLocaleDateString(),
    }));
  }

  getModeName(mode) {
    const names = {
      story: '剧情闯关',
      endless: '无尽模式',
      bullet: '弹幕挑战',
      bossrush: 'Boss Rush',
    };
    return names[mode] || mode;
  }
}
