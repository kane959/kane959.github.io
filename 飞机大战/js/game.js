const GameState = {
  MENU: 'menu',
  PLAYING: 'playing',
  PAUSED: 'paused',
  GAME_OVER: 'gameOver',
  UPGRADE: 'upgrade',
};

const GameMode = {
  STORY: 'story',
  ENDLESS: 'endless',
  BULLET: 'bullet',
  BOSS_RUSH: 'bossrush',
};

class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');

    this.state = GameState.MENU;
    this.mode = GameMode.ENDLESS;
    this.running = false;

    this.lastTime = 0;
    this.deltaTime = 0;
    this.gameTime = 0;

    this.shipIndex = 0;
    this.difficulty = 1;
    this.level = 1;

    this.highScore = 0;
    this.totalCoins = 0;
    this.upgrades = {
      attack: 0,
      hp: 0,
      speed: 0,
      coin: 0,
    };

    this.quality = 'medium';

    this.initSystems();
    this.loadData();
    this.resizeCanvas();
  }

  initSystems() {
    this.input = new InputManager(this.canvas);
    this.audio = new AudioManager();
    this.ui = new UIManager();

    this.quality = this.detectPerformance();
    const qualityConfig = CONFIG.QUALITY[this.quality.toUpperCase()] || CONFIG.QUALITY.MEDIUM;

    this.background = new BackgroundSystem(this.quality);
    this.particles = new ParticleSystem(qualityConfig.particles);
    this.bullets = new BulletManager(300);
    this.powerups = new PowerUpManager(40);
    this.enemies = new EnemyManager(80);
    this.boss = new Boss();
    this.glitch = new GlitchManager();
    this.effects = new EffectsManager();
    this.enemyGrid = new SpatialGrid(60);
    this.enemyBulletGrid = new SpatialGrid(50);
    this.waveManager = new WaveManager();
    this.storyManager = new StoryManager();
    this.achievementManager = new AchievementManager();
    this.leaderboard = new Leaderboard();

    this.player = null;
  }

  detectPerformance() {
    if (this.input && this.input.isMobile) return 'low';

    const memory = navigator.deviceMemory || 4;
    const cores = navigator.hardwareConcurrency || 4;

    if (memory <= 2 || cores <= 2) return 'low';
    if (memory >= 8 && cores >= 6) return 'high';
    return 'medium';
  }

  loadData() {
    this.highScore = Utils.getStorage(CONFIG.STORAGE_KEYS.HIGH_SCORE, 0);
    this.totalCoins = Utils.getStorage(CONFIG.STORAGE_KEYS.COINS, 0);
    this.upgrades = Utils.getStorage(CONFIG.STORAGE_KEYS.UPGRADES, { attack: 0, hp: 0, speed: 0, coin: 0 });
    this.shipIndex = Utils.getStorage(CONFIG.STORAGE_KEYS.SELECTED_SHIP, 0);
    const settings = Utils.getStorage(CONFIG.STORAGE_KEYS.SETTINGS, {});
    if (settings.quality) this.quality = settings.quality;
    if (settings.soundEnabled !== undefined) {
      this.audio.setEnabled(settings.soundEnabled);
    }

    this.loadUnlockedShips();

    this.ui.updateHighScore(this.highScore);
    this.ui.updateShipSelector(this.shipIndex);
  }

  loadUnlockedShips() {
    const unlocked = Utils.getStorage(CONFIG.STORAGE_KEYS.UNLOCKED_SHIPS, ['phantom', 'thunder', 'ghost']);
    for (const ship of CONFIG.SHIPS) {
      ship.locked = !unlocked.includes(ship.id);
    }
  }

  saveUnlockedShips() {
    const unlocked = CONFIG.SHIPS.filter(s => !s.locked).map(s => s.id);
    Utils.setStorage(CONFIG.STORAGE_KEYS.UNLOCKED_SHIPS, unlocked);
  }

  unlockRewards() {
    if (!this.player) return;

    const totalKills = this.achievementManager.achievements.hunter.counter >= 50 ? 500 : this.player.kills;
    const bossKills = this.achievementManager.achievements.bossSlayer.counter;
    const score = this.player.score;

    let unlockedAny = false;

    const titan = CONFIG.SHIPS.find(s => s.id === 'titan');
    if (titan && titan.locked && (this.mode === GameMode.STORY && this.state === GameState.GAME_OVER && this.player.score > 10000 || totalKills >= 500)) {
      titan.locked = false;
      unlockedAny = true;
      this.ui.addFloatingText(CONFIG.GAME_WIDTH / 2, CONFIG.GAME_HEIGHT / 2, '战机解锁：泰坦-γ', '#ffee00', 20);
    }

    const quantum = CONFIG.SHIPS.find(s => s.id === 'quantum');
    if (quantum && quantum.locked && (bossKills >= 3 || score >= 50000)) {
      quantum.locked = false;
      unlockedAny = true;
      this.ui.addFloatingText(CONFIG.GAME_WIDTH / 2, CONFIG.GAME_HEIGHT / 2, '战机解锁：量子-δ', '#00ff88', 20);
    }

    if (unlockedAny) {
      this.saveUnlockedShips();
      if (this.audio) this.audio.playPowerUp();
    }
  }

  saveData() {
    Utils.setStorage(CONFIG.STORAGE_KEYS.HIGH_SCORE, this.highScore);
    Utils.setStorage(CONFIG.STORAGE_KEYS.COINS, this.totalCoins);
    Utils.setStorage(CONFIG.STORAGE_KEYS.UPGRADES, this.upgrades);
    Utils.setStorage(CONFIG.STORAGE_KEYS.SELECTED_SHIP, this.shipIndex);
    Utils.setStorage(CONFIG.STORAGE_KEYS.SETTINGS, {
      quality: this.quality,
      soundEnabled: this.audio.enabled,
    });
  }

  resizeCanvas() {
    const container = document.getElementById('game-container');
    const containerWidth = window.innerWidth;
    const containerHeight = window.innerHeight;

    const gameRatio = CONFIG.GAME_WIDTH / CONFIG.GAME_HEIGHT;
    const containerRatio = containerWidth / containerHeight;

    let canvasWidth, canvasHeight;

    if (containerRatio > gameRatio) {
      canvasHeight = containerHeight;
      canvasWidth = canvasHeight * gameRatio;
    } else {
      canvasWidth = containerWidth;
      canvasHeight = canvasWidth / gameRatio;
    }

    this.canvas.style.width = canvasWidth + 'px';
    this.canvas.style.height = canvasHeight + 'px';

    this.canvas.width = CONFIG.GAME_WIDTH;
    this.canvas.height = CONFIG.GAME_HEIGHT;
  }

  start(mode) {
    this.audio.resume();

    this.mode = mode;
    this.gameTime = 0;
    this.difficulty = 1;
    this.level = 1;
    this.bulletHellTimer = 0;
    this.bossRushIndex = 0;
    this.bossRushTransition = 0;

    this.player = new Player(this.shipIndex);
    this.player.setUpgrades(this.upgrades);

    this.enemies.reset();
    this.bullets.clear();
    this.powerups.clear();
    this.particles.clear();
    this.ui.clearFloatingTexts();
    this.effects.reset();
    this.glitch.setIntensity(0);
    this.boss.active = false;
    this.background.setBossMode(false);

    this.waveManager.reset();
    this.storyManager.reset();

    if (mode === GameMode.STORY) {
      this.storyManager.startLevel(0);
      this.background.setLevel(1);
      this.audio.startMusic(this.storyManager.getLevelTheme());
    } else if (mode === GameMode.BOSS_RUSH) {
      this.background.setLevel(3);
      this.spawnBoss();
    } else if (mode === GameMode.BULLET) {
      this.background.setLevel(2);
      this.bulletHellTimer = 0;
      this.audio.startMusic('inferno');
    } else {
      this.background.setLevel(1);
      this.audio.startMusic('normal');
    }

    this.level = this.mode === GameMode.STORY ? this.storyManager.currentLevel + 1 : 1;

    this.state = GameState.PLAYING;
    this.ui.showGameHud();

    this.glitch.triggerScreenGlitch(300, 0.5);
    this.effects.shake(5, 200);

    if (!this.running) {
      this.running = true;
      this.lastTime = performance.now();
      requestAnimationFrame((time) => this.gameLoop(time));
    }
  }

  gameLoop(currentTime) {
    if (!this.running) return;

    this.deltaTime = Math.min((currentTime - this.lastTime) / 1000, 0.05);
    this.lastTime = currentTime;

    const timeScale = this.effects.getTimeScale();
    const scaledDt = this.deltaTime * timeScale;

    if (this.state === GameState.PLAYING) {
      this.update(scaledDt);
    }

    this.render();

    this.input.update();

    requestAnimationFrame((time) => this.gameLoop(time));
  }

  update(dt) {
    this.gameTime += dt;

    this.handleInput(dt);

    this.background.update(dt);
    this.glitch.update(dt);
    this.effects.update(dt);
    this.particles.update(dt);
    this.ui.updateFloatingTexts(dt);

    this.player.update(dt, this.bullets, this.particles);

    this.enemies.update(dt, this.player, this.bullets, this.particles);

    this.updateSpawning(dt);

    if (this.boss.active) {
      this.boss.update(dt, this.player, this.bullets, this.particles, this.enemies);
      this.ui.showBossBar(this.boss.name, this.boss.getHpPercent(), this.boss.phase, this.boss.totalPhases);
    }

    this.bullets.update(dt, this.player);
    this.powerups.update(dt, this.player);

    this.checkCollisions();
    this.checkGameOver();
    this.updateDifficulty();
    this.achievementManager.checkRuntimeAchievements(this.player, this.getCurrentWave(), this.gameTime);
    this.ui.updateHud(this.player, this.getCurrentWave());
  }

  updateSpawning(dt) {
    if (this.boss.active) return;

    let result = null;

    switch (this.mode) {
      case GameMode.STORY:
        result = this.storyManager.update(dt, this);
        if (result === 'spawnBoss' && !this.boss.active) {
          this.spawnBoss();
        } else if (result === 'levelComplete') {
          if (this.storyManager.nextLevel()) {
            this.level = this.storyManager.currentLevel + 1;
            this.background.setLevel(this.level);
            this.ui.addFloatingText(
              CONFIG.GAME_WIDTH / 2,
              CONFIG.GAME_HEIGHT / 3,
              `LEVEL ${this.level}: ${this.storyManager.getCurrentLevel().name}`,
              '#ffee00',
              20
            );
          } else {
            this.gameVictory();
          }
        }
        break;

      case GameMode.ENDLESS:
        result = this.waveManager.update(dt, this);
        if (result === 'boss' && !this.boss.active) {
          this.spawnBoss();
        }
        break;

      case GameMode.BULLET:
        this.updateBulletHell(dt);
        break;

      case GameMode.BOSS_RUSH:
        if (!this.boss.active && this.state === GameState.PLAYING) {
          this.bossRushIndex++;
          this.difficulty = 1 + this.bossRushIndex * 0.8;
          this.bossRushTransition = 3;
          this.ui.addFloatingText(
            CONFIG.GAME_WIDTH / 2,
            CONFIG.GAME_HEIGHT / 3,
            `BOSS ${this.bossRushIndex + 1} 即将到来...`,
            '#ff3366',
            20
          );
        }
        if (this.bossRushTransition > 0) {
          this.bossRushTransition -= dt;
          if (this.bossRushTransition <= 0) {
            this.spawnBoss();
          }
        }
        break;
    }
  }

  updateBulletHell(dt) {
    this.bulletHellTimer += dt * 1000;

    const patterns = [
      { types: ['turret'], count: 1, interval: 2500, groupSize: 1 },
      { types: ['sniper'], count: 2, interval: 3000, groupSize: 1 },
      { types: ['interceptor', 'turret'], count: 4, interval: 2000, groupSize: 2 },
      { types: ['elite'], count: 2, interval: 5000, groupSize: 1 },
    ];

    const cycle = Math.floor(this.gameTime / 20) % patterns.length;
    const config = patterns[cycle];

    if (this.bulletHellTimer >= config.interval) {
      this.bulletHellTimer = 0;
      for (let i = 0; i < config.groupSize; i++) {
        const type = Utils.randomChoice(config.types);
        const x = Utils.rand(60, CONFIG.GAME_WIDTH - 60);
        this.enemies.spawn(type, x, -50 - i * 40);
      }
    }
  }

  getCurrentWave() {
    if (this.mode === GameMode.STORY) {
      return this.storyManager.currentLevel + 1;
    }
    if (this.mode === GameMode.ENDLESS) {
      return this.waveManager.getWave();
    }
    return this.level;
  }

  gameVictory() {
    this.state = GameState.GAME_OVER;
    this.audio.stopMusic();
    this.audio.playVictory();

    const isNewRecord = this.player.score > this.highScore;
    if (isNewRecord) {
      this.highScore = this.player.score;
    }

    this.totalCoins += this.player.coins;

    this.leaderboard.add(
      this.player.score,
      this.mode,
      this.getCurrentWave(),
      this.player.kills,
      this.gameTime
    );

    this.unlockRewards();
    this.saveData();
    this.achievementManager.save();

    this.effects.shake(...Object.values(CONFIG.SHAKE_INTENSITY.BOSS_DEATH));
    this.glitch.triggerScreenGlitch(1000, 0.8);

    setTimeout(() => {
      this.ui.showGameOver({
        score: this.player.score,
        highScore: this.highScore,
        coins: this.player.coins,
        kills: this.player.kills,
        time: this.gameTime,
        isNewRecord,
        victory: true,
        mode: this.mode,
      });
      this.ui.updateHighScore(this.highScore);
    }, 1500);
  }

  handleInput(dt) {
    if (this.input.isMobile) {
      if (this.input.dragActive) {
        this.player.moveTo(this.input.dragTarget.x, this.input.dragTarget.y, dt);
      }
    } else if (this.input.isPointerActive()) {
      const pos = this.input.getPointerPos();
      this.player.moveTo(pos.x, pos.y - 30, dt);
    } else {
      const dir = this.input.getMoveDirection();
      if (dir.x !== 0 || dir.y !== 0) {
        this.player.move(dir.x, dir.y, dt);
      }
    }

    if (this.input.wasKeyPressed('Space')) {
      this.useUltimate();
    }

    if (this.input.wasKeyPressed('KeyB')) {
      this.useBomb();
    }

    if (this.input.wasKeyPressed('KeyP') || this.input.wasKeyPressed('Escape')) {
      this.togglePause();
    }
  }

  checkCollisions() {
    const playerBounds = this.player.getBounds();
    this.enemyGrid.clear();
    for (const enemy of this.enemies.getActiveEnemies()) {
      this.enemyGrid.insert(enemy);
    }

    for (const bullet of this.bullets.getPlayerBullets()) {
      const bulletBounds = bullet.getBounds();
      const nearbyEnemies = this.enemyGrid.query(bulletBounds);
      let hit = false;

      for (const enemy of nearbyEnemies) {
        if (!enemy.active) continue;
        if (Utils.rectCollide(bulletBounds, enemy.getBounds())) {
          const killed = enemy.takeDamage(bullet.damage, this.particles);
          if (killed) {
            this.onEnemyKilled(enemy);
          } else {
            this.particles.hitSpark(bullet.x, bullet.y, enemy.color, enemy.glowColor);
          }
          hit = true;
          if (!bullet.piercing || bullet.pierceCount <= 0) {
            bullet.active = false;
          } else {
            bullet.pierceCount--;
          }
          break;
        }
      }

      if (!hit && this.boss.active && bullet.active) {
        if (Utils.rectCollide(bulletBounds, this.boss.getBounds())) {
          const killed = this.boss.takeDamage(bullet.damage, this.particles);
          if (killed) {
            this.onBossKilled();
          }
          if (!bullet.piercing || bullet.pierceCount <= 0) {
            bullet.active = false;
          } else {
            bullet.pierceCount--;
          }
        }
      }
    }

    if (this.player.invincibleTime <= 0) {
      this.enemyBulletGrid.clear();
      for (const bullet of this.bullets.getEnemyBullets()) {
        this.enemyBulletGrid.insert(bullet);
      }

      const nearbyBullets = this.enemyBulletGrid.query(playerBounds);
      for (const bullet of nearbyBullets) {
        if (!bullet.active) continue;
        if (Utils.rectCollide(playerBounds, bullet.getBounds())) {
          if (this.player.shieldReflect) {
            bullet.isPlayer = true;
            bullet.vy = -Math.abs(bullet.vy);
            bullet.damage *= 2;
            continue;
          }
          this.player.takeDamage(bullet.damage, this.particles);
          bullet.active = false;
          this.effects.shake(...Object.values(CONFIG.SHAKE_INTENSITY.HIT));
          this.glitch.setIntensity(0.3, 200);
          break;
        }
      }

      const nearbyEnemies = this.enemyGrid.query(playerBounds);
      for (const enemy of nearbyEnemies) {
        if (!enemy.active) continue;
        if (Utils.rectCollide(playerBounds, enemy.getBounds())) {
          this.player.takeDamage(20, this.particles);
          enemy.takeDamage(50, this.particles);
          this.effects.shake(...Object.values(CONFIG.SHAKE_INTENSITY.HIT));
          this.glitch.setIntensity(0.4, 300);
          break;
        }
      }
    }

    const pickups = this.powerups.checkCollisions(this.player, this.particles);
    for (const pickup of pickups) {
      this.onPowerUpPicked(pickup);
    }
  }

  onEnemyKilled(enemy) {
    if (enemy.dropped) return;
    enemy.dropped = true;

    const reward = enemy.getReward();
    this.player.addScore(reward.score);
    this.player.addCoins(reward.coins);
    this.player.addKill();

    const explodeSize = enemy.type === 'elite' || enemy.type === 'bomber' ? 'medium' : 'small';
    this.particles.explosion(enemy.x, enemy.y, enemy.color, enemy.glowColor, explodeSize);
    this.effects.shake(...Object.values(CONFIG.SHAKE_INTENSITY.KILL));

    this.ui.addFloatingText(enemy.x, enemy.y, `+${reward.score}`, '#ffee00', 14);

    const dropChance = enemy.type === 'elite' ? 0.6 :
                       enemy.type === 'shield' ? 0.4 :
                       enemy.type === 'bomber' ? 0.3 : 0.15;

    if (Math.random() < dropChance) {
      this.powerups.spawnRandom(enemy.x, enemy.y, 0.3);
    }

    if (enemy.type === 'elite') {
      this.powerups.spawnCoins(enemy.x, enemy.y, 5);
      this.effects.shake(...Object.values(CONFIG.SHAKE_INTENSITY.ELITE_KILL));
    }

    this.achievementManager.checkKillAchievements(this.player, enemy);
  }

  onBossKilled() {
    this.player.addScore(5000);
    this.player.addCoins(100);
    this.player.addKill();

    this.particles.explosion(this.boss.x, this.boss.y, '#ff3366', 'rgba(255, 51, 102, 0.9)', 'huge');
    this.particles.ringShockwave(this.boss.x, this.boss.y, '#ff3366', 'rgba(255, 51, 102, 0.9)', 200);
    this.effects.shake(...Object.values(CONFIG.SHAKE_INTENSITY.BOSS_DEATH));
    this.effects.startSlowMotion(0.2, 1.5);
    this.glitch.triggerScreenGlitch(1000, 1);
    this.audio.playVictory();

    this.ui.addFloatingText(this.boss.x, this.boss.y, 'BOSS DEFEATED!', '#ffee00', 24);

    this.achievementManager.checkBossAchievement();

    this.enemies.clearAll(this.particles);
    this.bullets.clear();

    this.background.setBossMode(false);
    this.ui.hideBossBar();
    this.audio.stopBossMusic();

    if (this.mode === GameMode.STORY) {
      this.audio.startMusic(this.storyManager.getLevelTheme());
    } else if (this.mode === GameMode.BULLET) {
      this.audio.startMusic('inferno');
    } else {
      this.audio.startMusic('normal');
    }

    for (let i = 0; i < 5; i++) {
      setTimeout(() => {
        if (this.state === GameState.PLAYING) {
          this.powerups.spawnRandom(
            Utils.rand(80, CONFIG.GAME_WIDTH - 80),
            Utils.rand(100, 300),
            0.1
          );
        }
      }, i * 200);
    }

    if (this.mode === GameMode.BOSS_RUSH) {
      this.difficulty = 1 + this.bossRushIndex * 0.8;
    } else if (this.mode === GameMode.ENDLESS) {
      this.difficulty += 0.5;
      this.level++;
      this.background.setLevel(this.level);
    } else if (this.mode === GameMode.STORY) {
      this.difficulty += 0.3;
    } else if (this.mode === GameMode.BULLET) {
      this.difficulty += 0.4;
    }
  }

  onPowerUpPicked(pickup) {
    this.audio.playPickup();
    this.effects.shake(...Object.values(CONFIG.SHAKE_INTENSITY.PICKUP));

    if (pickup.type === 'weapon') {
      this.audio.playPowerUp();
    }

    this.ui.addFloatingText(
      this.player.x,
      this.player.y - 30,
      pickup.name,
      CONFIG.POWERUP_TYPES[pickup.type].color,
      12
    );
  }

  spawnBoss() {
    this.boss.init(this.difficulty);
    this.enemies.clearAll(this.particles);
    this.background.setBossMode(true);
    this.audio.stopBossMusic();
    this.audio.startBossMusic();
    this.audio.playBossWarning();
    this.ui.showWarning();
    this.effects.shake(...Object.values(CONFIG.SHAKE_INTENSITY.BOSS_APPEAR));
    this.glitch.triggerScreenGlitch(500, 0.8);
    this.effects.zoomTo(1.05, 0.5);

    setTimeout(() => {
      this.ui.hideWarning();
      this.effects.zoomTo(1, 0.3);
    }, 1500);
  }

  useUltimate() {
    if (!this.player.canUseUltimate()) return;

    const result = this.player.useUltimate();
    if (!result) return;

    this.audio.playUltimate();
    this.effects.shake(...Object.values(CONFIG.SHAKE_INTENSITY.ULTIMATE));
    this.glitch.triggerScreenGlitch(300, 0.6);
    this.effects.flash('#ffffff', 0.5, 0.3);

    switch (result.type) {
      case 'nuke':
        for (const enemy of this.enemies.getActiveEnemies()) {
          enemy.takeDamage(result.damage, this.particles);
        }
        if (this.boss.active) {
          this.boss.takeDamage(result.damage, this.particles);
        }
        this.bullets.getEnemyBullets().forEach(b => b.active = false);
        this.particles.explosion(
          CONFIG.GAME_WIDTH / 2,
          CONFIG.GAME_HEIGHT / 2,
          '#ff3366',
          'rgba(255, 51, 102, 0.9)',
          'huge'
        );
        break;
      case 'laser':
        setTimeout(() => {
          for (const enemy of this.enemies.getActiveEnemies()) {
            enemy.takeDamage(50, this.particles);
          }
          if (this.boss.active) {
            this.boss.takeDamage(80, this.particles);
          }
        }, 500);
        break;
    }
  }

  useBomb() {
    if (!this.player.useBomb()) return;

    this.audio.playExplosion('large');
    this.effects.shake(...Object.values(CONFIG.SHAKE_INTENSITY.ULTIMATE));
    this.glitch.triggerScreenGlitch(200, 0.5);
    this.effects.flash('#ffffff', 0.4, 0.2);

    for (const enemy of this.enemies.getActiveEnemies()) {
      enemy.takeDamage(100, this.particles);
    }
    if (this.boss.active) {
      this.boss.takeDamage(50, this.particles);
    }
    this.bullets.getEnemyBullets().forEach(b => b.active = false);

    this.particles.explosion(
      CONFIG.GAME_WIDTH / 2,
      CONFIG.GAME_HEIGHT / 2,
      '#ffee00',
      'rgba(255, 238, 0, 0.9)',
      'large'
    );
  }

  updateDifficulty() {
    this.difficulty = 1 + this.gameTime / 60 * 0.2;
  }

  checkGameOver() {
    if (this.player.hp <= 0) {
      this.gameOver();
    }
  }

  gameOver() {
    this.state = GameState.GAME_OVER;
    this.audio.stopMusic();
    this.audio.playGameOver();

    const isNewRecord = this.player.score > this.highScore;
    if (isNewRecord) {
      this.highScore = this.player.score;
    }

    this.totalCoins += this.player.coins;

    this.leaderboard.add(
      this.player.score,
      this.mode,
      this.getCurrentWave(),
      this.player.kills,
      this.gameTime
    );

    this.unlockRewards();
    this.saveData();
    this.achievementManager.save();

    this.effects.shake(...Object.values(CONFIG.SHAKE_INTENSITY.BOSS_DEATH));
    this.glitch.triggerScreenGlitch(800, 0.7);

    setTimeout(() => {
      this.ui.showGameOver({
        score: this.player.score,
        highScore: this.highScore,
        coins: this.player.coins,
        kills: this.player.kills,
        time: this.gameTime,
        isNewRecord,
        mode: this.mode,
      });
      this.ui.updateHighScore(this.highScore);
    }, 1000);
  }

  togglePause() {
    if (this.state === GameState.PLAYING) {
      this.state = GameState.PAUSED;
      this.ui.showPauseMenu();
    } else if (this.state === GameState.PAUSED) {
      this.state = GameState.PLAYING;
      this.ui.hidePauseMenu();
    }
  }

  resume() {
    if (this.state === GameState.PAUSED) {
      this.state = GameState.PLAYING;
      this.ui.hidePauseMenu();
    }
  }

  restart() {
    this.start(this.mode);
  }

  goToMenu() {
    this.state = GameState.MENU;
    this.audio.stopMusic();
    this.ui.showMainMenu();
    this.ui.updateHighScore(this.highScore);
  }

  render() {
    const ctx = this.ctx;
    const canvas = this.canvas;

    ctx.fillStyle = CONFIG.COLORS.BG_DARK;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    this.effects.applyPreRender(ctx, canvas);

    this.background.draw(ctx);
    this.background.drawPulseRings(ctx);

    if (this.state === GameState.PLAYING || this.state === GameState.PAUSED || this.state === GameState.GAME_OVER) {
      this.powerups.draw(ctx);
      this.enemies.draw(ctx);
      if (this.boss.active) {
        this.boss.draw(ctx);
      }
      this.bullets.draw(ctx);
      if (this.player) {
        this.player.draw(ctx);
      }
      this.particles.draw(ctx);
      this.ui.drawFloatingTexts(ctx);
    }

    if (this.player) {
      this.input.hudState = {
        ultimateReady: this.player.canUseUltimate(),
        bombs: this.player.bombs,
      };
    }
    this.input.draw(ctx);
    this.effects.applyPostRender(ctx, canvas);

    if (this.mode === GameMode.ENDLESS && this.state === GameState.PLAYING) {
      this.drawWaveTransition(ctx);
    }
    if (this.mode === GameMode.BOSS_RUSH && this.bossRushTransition > 0 && this.state === GameState.PLAYING) {
      this.drawBossRushTransition(ctx);
    }
  }

  changeShip(direction) {
    const availableShips = CONFIG.SHIPS.filter(s => !s.locked);
    const currentIdx = availableShips.findIndex(s => s.id === CONFIG.SHIPS[this.shipIndex].id);
    let newIdx = currentIdx + direction;
    if (newIdx < 0) newIdx = availableShips.length - 1;
    if (newIdx >= availableShips.length) newIdx = 0;

    this.shipIndex = CONFIG.SHIPS.findIndex(s => s.id === availableShips[newIdx].id);
    this.ui.updateShipSelector(this.shipIndex);
    this.saveData();
    this.drawShipPreview();
  }

  drawWaveTransition(ctx) {
    const info = this.waveManager.getRestInfo();
    if (!info.active) return;

    const time = Date.now() / 1000;
    const cx = CONFIG.GAME_WIDTH / 2;
    const cy = CONFIG.GAME_HEIGHT / 2;

    ctx.save();

    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.fillRect(0, 0, CONFIG.GAME_WIDTH, CONFIG.GAME_HEIGHT);

    if (info.announce) {
      const alpha = info.timer > 0.5 ? 1 : info.timer / 0.5;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#00f0ff';
      ctx.font = 'bold 28px "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.shadowColor = 'rgba(0, 240, 255, 0.8)';
      ctx.shadowBlur = 20;
      ctx.fillText(info.text, cx, cy - 20);
      ctx.shadowBlur = 0;
    } else {
      const countdown = info.countdown;
      const pulse = 1 + Math.sin(time * 3) * 0.1;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(pulse, pulse);

      ctx.fillStyle = '#ffaa00';
      ctx.font = 'bold 72px "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.shadowColor = 'rgba(255, 170, 0, 0.9)';
      ctx.shadowBlur = 30;
      ctx.fillText(countdown, 0, 0);

      ctx.restore();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 18px "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.shadowColor = 'rgba(255, 255, 255, 0.6)';
      ctx.shadowBlur = 10;
      ctx.fillText(info.text, cx, cy + 50);

      ctx.shadowBlur = 0;
    }

    ctx.restore();
  }

  drawBossRushTransition(ctx) {
    const time = Date.now() / 1000;
    const cx = CONFIG.GAME_WIDTH / 2;
    const cy = CONFIG.GAME_HEIGHT / 2;
    const countdown = Math.ceil(this.bossRushTransition);

    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
    ctx.fillRect(0, 0, CONFIG.GAME_WIDTH, CONFIG.GAME_HEIGHT);

    ctx.fillStyle = '#ff3366';
    ctx.font = 'bold 24px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(255, 51, 102, 0.8)';
    ctx.shadowBlur = 20;
    ctx.fillText(`BOSS ${this.bossRushIndex + 1}`, cx, cy - 30);

    const pulse = 1 + Math.sin(time * 3) * 0.1;
    ctx.save();
    ctx.translate(cx, cy + 25);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = '#ffaa00';
    ctx.font = 'bold 48px "Courier New", monospace';
    ctx.fillText(countdown, 0, 0);
    ctx.restore();

    ctx.restore();
  }

  drawShipPreview() {
    const canvas = document.getElementById('ship-preview-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const ship = CONFIG.SHIPS[this.shipIndex];
    const previewPlayer = {
      x: canvas.width / 2,
      y: canvas.height / 2,
      width: 50,
      height: 60,
      ship: ship,
      tiltAngle: 0,
    };

    ctx.save();
    ctx.translate(previewPlayer.x, previewPlayer.y);

    ctx.shadowColor = ship.glowColor;
    ctx.shadowBlur = 20;
    ctx.fillStyle = ship.color;

    const w = 50;
    const h = 60;
    ctx.beginPath();
    ctx.moveTo(0, -h / 2);
    ctx.lineTo(-w / 4, -h / 4);
    ctx.lineTo(-w / 2, h / 4);
    ctx.lineTo(-w / 3, h / 2);
    ctx.lineTo(-w / 6, h / 3);
    ctx.lineTo(0, h / 2.5);
    ctx.lineTo(w / 6, h / 3);
    ctx.lineTo(w / 3, h / 2);
    ctx.lineTo(w / 2, h / 4);
    ctx.lineTo(w / 4, -h / 4);
    ctx.closePath();
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.fillStyle = '#1a1a3a';
    ctx.beginPath();
    ctx.moveTo(0, -h / 2 + 5);
    ctx.lineTo(-w / 6, -h / 6);
    ctx.lineTo(-w / 5, h / 6);
    ctx.lineTo(0, h / 4);
    ctx.lineTo(w / 5, h / 6);
    ctx.lineTo(w / 6, -h / 6);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  openUpgrade() {
    this.state = GameState.UPGRADE;
    this.ui.showUpgradeMenu(this.totalCoins, this.upgrades);
  }

  upgrade(type) {
    const costs = { attack: 100, hp: 100, speed: 100, coin: 150 };
    const cost = costs[type] * (1 + (this.upgrades[type] || 0) * 0.5);
    const roundedCost = Math.floor(cost);

    if (this.totalCoins >= roundedCost) {
      this.totalCoins -= roundedCost;
      this.upgrades[type] = (this.upgrades[type] || 0) + 1;
      this.saveData();
      this.ui.updateUpgradeUI(this.totalCoins, this.upgrades);
      this.audio.playPowerUp();
      return true;
    }
    return false;
  }

  getUpgradeCost(type) {
    const costs = { attack: 100, hp: 100, speed: 100, coin: 150 };
    const cost = costs[type] * (1 + (this.upgrades[type] || 0) * 0.5);
    return Math.floor(cost);
  }

  setQuality(quality) {
    this.quality = quality;
    this.saveData();
  }

  setSoundEnabled(enabled) {
    this.audio.setEnabled(enabled);
    this.saveData();
  }
}
