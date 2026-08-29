class AchievementManager {
  constructor() {
    this.achievements = {
      firstBlood: {
        id: 'firstBlood',
        name: '初战告捷',
        desc: '首次击杀敌人',
        unlocked: false,
        check: (ctx) => ctx.player.kills >= 1,
      },
      hunter: {
        id: 'hunter',
        name: '猎手',
        desc: '单局击杀50个敌人',
        unlocked: false,
        check: (ctx) => ctx.player.kills >= 50,
      },
      eliteSlayer: {
        id: 'eliteSlayer',
        name: '精英杀手',
        desc: '击杀10个精英怪',
        unlocked: false,
        counter: 0,
        check: (ctx) => ctx.counter >= 10,
      },
      bossSlayer: {
        id: 'bossSlayer',
        name: 'Boss克星',
        desc: '击败3个Boss',
        unlocked: false,
        counter: 0,
        check: (ctx) => ctx.counter >= 3,
      },
      millionaire: {
        id: 'millionaire',
        name: '富豪',
        desc: '单局收集500金币',
        unlocked: false,
        check: (ctx) => ctx.player.coins >= 500,
      },
      survivor: {
        id: 'survivor',
        name: '幸存者',
        desc: '存活超过3分钟',
        unlocked: false,
        check: (ctx) => ctx.gameTime >= 180,
      },
      weaponMaster: {
        id: 'weaponMaster',
        name: '武器大师',
        desc: '武器升到满级',
        unlocked: false,
        check: (ctx) => ctx.player.weaponLevel >= 5,
      },
      untouchable: {
        id: 'untouchable',
        name: '无伤大师',
        desc: '无伤通过第5波',
        unlocked: false,
        check: (ctx) => ctx.wave >= 5 && ctx.player.hp === ctx.player.maxHp,
      },
    };

    this.load();
  }

  load() {
    const saved = Utils.getStorage(CONFIG.STORAGE_KEYS.ACHIEVEMENTS, {});
    for (const id in saved) {
      if (this.achievements[id]) {
        this.achievements[id].unlocked = saved[id].unlocked || false;
        if (saved[id].counter !== undefined) {
          this.achievements[id].counter = saved[id].counter;
        }
      }
    }
  }

  save() {
    const data = {};
    for (const id in this.achievements) {
      data[id] = {
        unlocked: this.achievements[id].unlocked,
        counter: this.achievements[id].counter || 0,
      };
    }
    Utils.setStorage(CONFIG.STORAGE_KEYS.ACHIEVEMENTS, data);
  }

  checkKillAchievements(player, enemy) {
    const ctx = { player };
    this.check('firstBlood', ctx);
    this.check('hunter', ctx);

    if (enemy.type === 'elite') {
      this.achievements.eliteSlayer.counter++;
      this.check('eliteSlayer', { player, counter: this.achievements.eliteSlayer.counter });
    }
  }

  checkBossAchievement() {
    this.achievements.bossSlayer.counter++;
    this.check('bossSlayer', { counter: this.achievements.bossSlayer.counter });
  }

  checkRuntimeAchievements(player, wave, gameTime) {
    this.check('millionaire', { player });
    this.check('survivor', { player, gameTime });
    this.check('weaponMaster', { player });
    this.check('untouchable', { player, wave });
  }

  check(id, ctx) {
    const ach = this.achievements[id];
    if (!ach || ach.unlocked) return;

    if (ach.check(ctx)) {
      ach.unlocked = true;
      this.unlock(ach);
    }
  }

  unlock(achievement) {
    this.save();

    if (window.game && window.game.ui) {
      window.game.ui.addFloatingText(
        CONFIG.GAME_WIDTH / 2,
        CONFIG.GAME_HEIGHT / 2,
        `🏆 成就解锁：${achievement.name}`,
        '#ffee00',
        20
      );
    }

    if (window.game && window.game.audio) {
      window.game.audio.playPowerUp();
    }
  }

  getUnlockedList() {
    return Object.values(this.achievements).filter(a => a.unlocked);
  }

  getProgress() {
    const all = Object.values(this.achievements);
    const unlocked = all.filter(a => a.unlocked).length;
    return { unlocked, total: all.length };
  }
}
