class StoryManager {
  constructor() {
    this.levels = [
      {
        id: 1,
        name: '电子森林',
        theme: 'forest',
        waves: [
          { types: ['scout'], count: 10, interval: 1200, groupSize: 2 },
          { types: ['scout', 'fighter'], count: 12, interval: 1300, groupSize: 3 },
          { types: ['fighter'], count: 8, interval: 1400, groupSize: 2 },
        ],
        boss: false,
        bossType: null,
        dialog: [
          { speaker: '系统', text: '进入电子森林，敌方侦察机正在巡逻。' },
        ],
      },
      {
        id: 2,
        name: '数据城市',
        theme: 'city',
        waves: [
          { types: ['fighter', 'interceptor'], count: 14, interval: 1200, groupSize: 3 },
          { types: ['bomber', 'scout'], count: 10, interval: 1600, groupSize: 2 },
          { types: ['shield', 'fighter'], count: 12, interval: 1500, groupSize: 3 },
        ],
        boss: true,
        bossType: 'mini',
        dialog: [
          { speaker: '系统', text: '侦测到敌方重型单位，准备迎击。' },
        ],
      },
      {
        id: 3,
        name: '核心战区',
        theme: 'inferno',
        waves: [
          { types: ['interceptor', 'fighter'], count: 16, interval: 1100, groupSize: 4 },
          { types: ['bomber', 'shield'], count: 12, interval: 1700, groupSize: 3 },
          { types: ['elite', 'fighter'], count: 10, interval: 1800, groupSize: 2 },
        ],
        boss: true,
        bossType: 'mini',
        dialog: [
          { speaker: '系统', text: '核心战区陷入混战，精英敌人出现。' },
        ],
      },
      {
        id: 4,
        name: '量子领域',
        theme: 'space',
        waves: [
          { types: ['interceptor', 'elite'], count: 18, interval: 1100, groupSize: 4 },
          { types: ['shield', 'bomber', 'elite'], count: 14, interval: 1600, groupSize: 3 },
          { types: ['elite'], count: 8, interval: 2000, groupSize: 2 },
        ],
        boss: true,
        bossType: 'mini',
        dialog: [
          { speaker: '系统', text: '量子领域扭曲了空间，小心异常弹幕。' },
        ],
      },
      {
        id: 5,
        name: 'Boss总攻',
        theme: 'matrix',
        waves: [
          { types: ['scout', 'fighter', 'interceptor'], count: 20, interval: 1000, groupSize: 5 },
          { types: ['bomber', 'shield', 'elite'], count: 16, interval: 1600, groupSize: 4 },
          { types: ['elite', 'bomber'], count: 12, interval: 1800, groupSize: 3 },
        ],
        boss: true,
        bossType: 'final',
        dialog: [
          { speaker: '系统', text: '最终目标：核心意识。决战开始！' },
        ],
      },
    ];

    this.currentLevel = 0;
    this.currentWave = 0;
    this.waveInLevel = 0;
    this.spawnTimer = 0;
    this.waveTimer = 0;
    this.levelComplete = false;
  }

  reset() {
    this.currentLevel = 0;
    this.currentWave = 0;
    this.waveInLevel = 0;
    this.spawnTimer = 0;
    this.waveTimer = 0;
    this.levelComplete = false;
  }

  getCurrentLevel() {
    return this.levels[this.currentLevel];
  }

  startLevel(levelIndex) {
    this.currentLevel = levelIndex;
    this.currentWave = 0;
    this.waveInLevel = 0;
    this.spawnTimer = 0;
    this.waveTimer = 0;
    this.levelComplete = false;
  }

  update(dt, game) {
    const level = this.getCurrentLevel();
    if (!level) return 'gameComplete';

    this.waveTimer += dt * 1000;

    const waveConfig = level.waves[this.waveInLevel];
    if (!waveConfig) {
      if (level.boss && !game.boss.active) {
        return 'spawnBoss';
      }
      this.levelComplete = true;
      return 'levelComplete';
    }

    this.spawnTimer += dt * 1000;
    if (this.spawnTimer >= waveConfig.interval && this.currentWave < waveConfig.count) {
      this.spawnTimer = 0;
      this.spawnWaveGroup(game, waveConfig);
      this.currentWave += waveConfig.groupSize;
    }

    if (this.currentWave >= waveConfig.count && this.waveTimer >= 8000) {
      this.waveTimer = 0;
      this.currentWave = 0;
      this.waveInLevel++;
    }

    return null;
  }

  spawnWaveGroup(game, config) {
    const formation = this.getFormation(config.groupSize);
    for (let i = 0; i < config.groupSize; i++) {
      const pos = formation[i];
      const type = Utils.randomChoice(config.types);
      game.enemies.spawn(type, pos.x, pos.y);
    }
  }

  getFormation(count) {
    const y = -40;
    const spacing = (CONFIG.GAME_WIDTH - 100) / Math.max(count - 1, 1);
    return Array.from({ length: count }, (_, i) => ({
      x: 50 + spacing * i,
      y: y - Utils.rand(0, 80),
    }));
  }

  nextLevel() {
    this.currentLevel++;
    this.currentWave = 0;
    this.waveInLevel = 0;
    this.spawnTimer = 0;
    this.waveTimer = 0;
    this.levelComplete = false;
    return this.currentLevel < this.levels.length;
  }

  isComplete() {
    return this.currentLevel >= this.levels.length;
  }

  getLevelTheme() {
    const level = this.getCurrentLevel();
    return level ? level.theme : 'forest';
  }
}
