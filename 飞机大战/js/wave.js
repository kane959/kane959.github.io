class WaveManager {
  constructor() {
    this.wave = 1;
    this.waveTimer = 0;
    this.waveDuration = 30000;
    this.spawnTimer = 0;
    this.spawnInterval = 1500;
    this.difficulty = 1;
    this.waveStarted = false;
    this.enemiesSpawnedInWave = 0;
    this.maxEnemiesInWave = 10;
    this.restTime = 0;
    this.restTotal = 0;
    this.waveAnnounceTimer = 0;
    this.waveAnnounceText = '';
  }

  reset() {
    this.wave = 1;
    this.waveTimer = 0;
    this.spawnTimer = 0;
    this.spawnInterval = 1500;
    this.difficulty = 1;
    this.waveStarted = false;
    this.enemiesSpawnedInWave = 0;
    this.maxEnemiesInWave = 10;
    this.restTime = 0;
    this.restTotal = 0;
    this.waveAnnounceTimer = 0;
    this.waveAnnounceText = '';
  }

  update(dt, game) {
    if (this.restTime > 0) {
      this.restTime -= dt * 1000;
      if (this.restTime <= 0 && this.waveAnnounceTimer <= 0) {
        this.waveAnnounceTimer = 1.5;
        const config = this.getWaveConfig(this.wave);
        this.waveAnnounceText = `WAVE ${this.wave}: ${config.name}`;
      }
      return null;
    }

    if (this.waveAnnounceTimer > 0) {
      this.waveAnnounceTimer -= dt;
      if (this.waveAnnounceTimer <= 0) {
        this.waveAnnounceText = '';
      }
    }

    this.waveTimer += dt * 1000;

    const waveConfig = this.getWaveConfig(this.wave);

    if (!this.waveStarted) {
      this.waveStarted = true;
      this.enemiesSpawnedInWave = 0;
      this.maxEnemiesInWave = waveConfig.count;
      this.spawnInterval = waveConfig.interval;
      this.onWaveStart(game);
    }

    this.spawnTimer += dt * 1000;
    if (this.spawnTimer >= this.spawnInterval && this.enemiesSpawnedInWave < this.maxEnemiesInWave) {
      this.spawnTimer = 0;
      this.spawnWaveGroup(game, waveConfig);
      this.enemiesSpawnedInWave += waveConfig.groupSize;
    }

    if (this.waveTimer >= this.waveDuration && this.enemiesSpawnedInWave >= this.maxEnemiesInWave) {
      this.waveTimer = 0;
      this.waveStarted = false;
      this.wave++;
      this.difficulty = 1 + this.wave * 0.1;
      this.restTime = waveConfig.restDuration || 2000;
      this.restTotal = this.restTime;

      if (this.wave % 10 === 0) {
        return 'boss';
      }
      return 'waveComplete';
    }

    return null;
  }

  getWaveConfig(wave) {
    const themes = [
      { name: '侦察机群', types: ['scout'], count: 8, groupSize: 2, interval: 1200 },
      { name: '战斗编队', types: ['fighter'], count: 6, groupSize: 2, interval: 1500 },
      { name: '混合突袭', types: ['scout', 'fighter'], count: 10, groupSize: 3, interval: 1400 },
      { name: '拦截机潮', types: ['interceptor', 'kamikaze'], count: 12, groupSize: 3, interval: 1000 },
      { name: '重装甲队', types: ['bomber', 'shield'], count: 6, groupSize: 2, interval: 2000 },
      { name: '精英巡逻', types: ['elite', 'fighter'], count: 8, groupSize: 2, interval: 1800 },
      { name: '狙击小队', types: ['sniper', 'scout'], count: 10, groupSize: 2, interval: 2200 },
      { name: '维修支援', types: ['healer', 'fighter'], count: 10, groupSize: 3, interval: 1700 },
      { name: '弹幕堡垒', types: ['turret', 'shield'], count: 8, groupSize: 2, interval: 2500 },
      { name: '全面进攻', types: ['scout', 'fighter', 'interceptor'], count: 15, groupSize: 4, interval: 1300 },
      { name: '噩梦波次', types: ['elite', 'bomber', 'shield'], count: 12, groupSize: 3, interval: 1600 },
      { name: '终极混合', types: ['elite', 'turret', 'sniper', 'kamikaze'], count: 14, groupSize: 4, interval: 1800 },
    ];

    const themeIndex = (wave - 1) % themes.length;
    const base = themes[themeIndex];
    const difficultyScale = 1 + Math.floor((wave - 1) / 8) * 0.3;

    return {
      ...base,
      count: Math.floor(base.count * difficultyScale),
      interval: Math.max(500, base.interval - Math.floor((wave - 1) / 8) * 100),
      restDuration: 2000,
    };
  }

  spawnWaveGroup(game, config) {
    const type = Utils.randomChoice(config.types);
    const formation = this.getFormation(config.types, config.groupSize);

    for (let i = 0; i < config.groupSize; i++) {
      const pos = formation[i % formation.length];
      game.enemies.spawn(type, pos.x, pos.y);
    }
  }

  getFormation(types, groupSize) {
    const formations = {
      line: (count) => {
        const y = -40;
        const spacing = (CONFIG.GAME_WIDTH - 100) / (count - 1 || 1);
        return Array.from({ length: count }, (_, i) => ({
          x: 50 + spacing * i,
          y,
        }));
      },
      vshape: (count) => {
        return Array.from({ length: count }, (_, i) => {
          const t = i / (count - 1 || 1);
          const x = CONFIG.GAME_WIDTH / 2 + (t - 0.5) * 200;
          const y = -40 - Math.abs(t - 0.5) * 80;
          return { x, y };
        });
      },
      diamond: (count) => {
        const centerX = CONFIG.GAME_WIDTH / 2;
        return Array.from({ length: count }, (_, i) => {
          const angle = (i / count) * Math.PI * 2;
          return {
            x: centerX + Math.cos(angle) * 80,
            y: -40 - Math.abs(Math.sin(angle)) * 60,
          };
        });
      },
      random: (count) => {
        return Array.from({ length: count }, () => ({
          x: Utils.rand(50, CONFIG.GAME_WIDTH - 50),
          y: -40 - Utils.rand(0, 100),
        }));
      },
    };

    const formationNames = ['line', 'vshape', 'diamond', 'random'];
    const formationName = Utils.randomChoice(formationNames);
    return formations[formationName](groupSize);
  }

  onWaveStart(game) {
    const config = this.getWaveConfig(this.wave);
    game.ui.addFloatingText(
      CONFIG.GAME_WIDTH / 2,
      CONFIG.GAME_HEIGHT / 3,
      `WAVE ${this.wave}: ${config.name}`,
      '#00f0ff',
      18
    );
  }

  getRestInfo() {
    if (this.restTime > 0) {
      return {
        active: true,
        countdown: Math.ceil(this.restTime / 1000),
        nextWave: this.wave,
        text: this.wave % 10 === 0 ? '⚠ BOSS APPROACHING ⚠' : '准备下一波...',
      };
    }
    if (this.waveAnnounceTimer > 0) {
      return {
        active: true,
        announce: true,
        text: this.waveAnnounceText,
        timer: this.waveAnnounceTimer,
      };
    }
    return { active: false };
  }

  getWave() {
    return this.wave;
  }
}
