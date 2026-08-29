class UIManager {
  constructor() {
    this.elements = {};
    this.floatingTexts = [];
    this.initElements();
  }

  initElements() {
    this.elements = {
      mainMenu: document.getElementById('main-menu'),
      gameHud: document.getElementById('game-hud'),
      pauseMenu: document.getElementById('pause-menu'),
      gameOver: document.getElementById('game-over'),
      upgradeMenu: document.getElementById('upgrade-menu'),
      warningText: document.getElementById('warning-text'),
      bossBar: document.getElementById('boss-bar'),
      vignette: document.getElementById('vignette-overlay'),
      glitchOverlay: document.getElementById('glitch-overlay'),

      hpBar: document.getElementById('hp-bar'),
      hpText: document.getElementById('hp-text'),
      shieldIndicator: document.getElementById('shield-indicator'),
      shieldCount: document.getElementById('shield-count'),
      weaponDots: document.querySelectorAll('.wl-dot'),
      scoreValue: document.getElementById('score-value'),
      coinValue: document.getElementById('coin-value'),
      waveValue: document.getElementById('wave-value'),
      bombValue: document.getElementById('bomb-value'),
      bossName: document.getElementById('boss-name'),
      bossHpFill: document.getElementById('boss-hp-fill'),
      bossPhaseDots: document.querySelectorAll('.phase-dot'),
      ultimateBtn: document.getElementById('ultimate-btn'),
      ultimateCooldown: document.getElementById('ultimate-cooldown'),
      highScore: document.getElementById('high-score'),

      finalScore: document.getElementById('final-score'),
      finalHighscore: document.getElementById('final-highscore'),
      finalCoins: document.getElementById('final-coins'),
      finalKills: document.getElementById('final-kills'),
      finalTime: document.getElementById('final-time'),
      newRecord: document.getElementById('new-record'),

      shipName: document.getElementById('ship-name'),
      statAttack: document.getElementById('stat-attack'),
      statSpeed: document.getElementById('stat-speed'),
      statHp: document.getElementById('stat-hp'),
      upgradeCoins: document.getElementById('upgrade-coins'),
      lvlAttack: document.getElementById('lvl-attack'),
      lvlHp: document.getElementById('lvl-hp'),
      lvlSpeed: document.getElementById('lvl-speed'),
      lvlCoin: document.getElementById('lvl-coin'),
    };
  }

  showScreen(screenName) {
    ['mainMenu', 'gameHud', 'pauseMenu', 'gameOver', 'upgradeMenu'].forEach(name => {
      if (this.elements[name]) {
        this.elements[name].classList.add('hidden');
      }
    });

    if (this.elements[screenName]) {
      this.elements[screenName].classList.remove('hidden');
    }
  }

  showMainMenu() {
    this.showScreen('mainMenu');
  }

  showGameHud() {
    this.showScreen('gameHud');
    this.hideBossBar();
  }

  showPauseMenu() {
    if (this.elements.pauseMenu) {
      this.elements.pauseMenu.classList.remove('hidden');
    }
  }

  hidePauseMenu() {
    if (this.elements.pauseMenu) {
      this.elements.pauseMenu.classList.add('hidden');
    }
  }

  showGameOver(stats) {
    this.showScreen('gameOver');

    if (this.elements.finalScore) {
      this.elements.finalScore.textContent = Utils.formatNumber(stats.score);
    }
    if (this.elements.finalHighscore) {
      this.elements.finalHighscore.textContent = Utils.formatNumber(stats.highScore);
    }
    if (this.elements.finalCoins) {
      this.elements.finalCoins.textContent = Utils.formatNumber(stats.coins);
    }
    if (this.elements.finalKills) {
      this.elements.finalKills.textContent = stats.kills;
    }
    if (this.elements.finalTime) {
      this.elements.finalTime.textContent = Utils.formatTime(stats.time);
    }
    if (this.elements.newRecord) {
      if (stats.isNewRecord) {
        this.elements.newRecord.classList.remove('hidden');
      } else {
        this.elements.newRecord.classList.add('hidden');
      }
    }
  }

  showUpgradeMenu(coins, upgrades) {
    this.showScreen('upgradeMenu');
    this.updateUpgradeUI(coins, upgrades);
  }

  updateHud(player, wave) {
    if (this.elements.hpBar) {
      const hpPercent = (player.hp / player.maxHp) * 100;
      this.elements.hpBar.style.width = hpPercent + '%';
      if (hpPercent < 30) {
        this.elements.hpBar.classList.add('low');
      } else {
        this.elements.hpBar.classList.remove('low');
      }
    }

    if (this.elements.hpText) {
      this.elements.hpText.textContent = `${Math.ceil(player.hp)}/${player.maxHp}`;
    }

    if (this.elements.shieldIndicator && this.elements.shieldCount) {
      if (player.shield > 0) {
        this.elements.shieldIndicator.classList.add('active');
        this.elements.shieldCount.textContent = player.shield;
      } else {
        this.elements.shieldIndicator.classList.remove('active');
      }
    }

    if (this.elements.weaponDots) {
      this.elements.weaponDots.forEach((dot, i) => {
        if (i < player.weaponLevel) {
          dot.classList.add('active');
        } else {
          dot.classList.remove('active');
        }
      });
    }

    if (this.elements.scoreValue) {
      this.elements.scoreValue.textContent = Utils.formatNumber(player.score);
    }

    if (this.elements.coinValue) {
      this.elements.coinValue.textContent = Utils.formatNumber(player.coins);
    }

    if (this.elements.waveValue) {
      this.elements.waveValue.textContent = wave;
    }

    if (this.elements.bombValue) {
      this.elements.bombValue.textContent = player.bombs;
    }

    if (this.elements.ultimateBtn && this.elements.ultimateCooldown) {
      const chargePercent = (player.ultimateCharge / player.ultimateMax) * 100;
      this.elements.ultimateCooldown.style.height = (100 - chargePercent) + '%';
      this.elements.ultimateBtn.disabled = !player.canUseUltimate();
    }

    if (this.elements.vignette) {
      if (player.hp / player.maxHp < 0.3) {
        this.elements.vignette.classList.add('danger');
      } else {
        this.elements.vignette.classList.remove('danger');
      }
    }
  }

  showBossBar(name, hpPercent, phase, totalPhases) {
    if (this.elements.bossBar) {
      this.elements.bossBar.classList.remove('hidden');
    }
    if (this.elements.bossName) {
      this.elements.bossName.textContent = name;
      this.elements.bossName.setAttribute('data-text', name);
    }
    if (this.elements.bossHpFill) {
      this.elements.bossHpFill.style.width = (hpPercent * 100) + '%';
    }
    if (this.elements.bossPhaseDots) {
      this.elements.bossPhaseDots.forEach((dot, i) => {
        if (i < totalPhases - phase + 1) {
          dot.classList.add('active');
        } else {
          dot.classList.remove('active');
        }
      });
    }
  }

  hideBossBar() {
    if (this.elements.bossBar) {
      this.elements.bossBar.classList.add('hidden');
    }
  }

  showWarning() {
    if (this.elements.warningText) {
      this.elements.warningText.classList.remove('hidden');
    }
  }

  hideWarning() {
    if (this.elements.warningText) {
      this.elements.warningText.classList.add('hidden');
    }
  }

  updateShipSelector(shipIndex) {
    const ship = CONFIG.SHIPS[shipIndex];
    if (!ship) return;

    if (this.elements.shipName) {
      this.elements.shipName.textContent = ship.name;
    }

    const maxStat = 200;
    if (this.elements.statAttack) {
      this.elements.statAttack.style.width = (ship.attack / 25 * 100) + '%';
    }
    if (this.elements.statSpeed) {
      this.elements.statSpeed.style.width = (ship.speed / 7 * 100) + '%';
    }
    if (this.elements.statHp) {
      this.elements.statHp.style.width = (ship.hp / 200 * 100) + '%';
    }
  }

  updateUpgradeUI(coins, upgrades) {
    if (this.elements.upgradeCoins) {
      this.elements.upgradeCoins.textContent = Utils.formatNumber(coins);
    }
    if (this.elements.lvlAttack) this.elements.lvlAttack.textContent = upgrades.attack || 0;
    if (this.elements.lvlHp) this.elements.lvlHp.textContent = upgrades.hp || 0;
    if (this.elements.lvlSpeed) this.elements.lvlSpeed.textContent = upgrades.speed || 0;
    if (this.elements.lvlCoin) this.elements.lvlCoin.textContent = upgrades.coin || 0;
  }

  updateHighScore(score) {
    if (this.elements.highScore) {
      this.elements.highScore.textContent = Utils.formatNumber(score);
    }
  }

  triggerGlitch() {
    if (this.elements.glitchOverlay) {
      this.elements.glitchOverlay.classList.remove('active');
      void this.elements.glitchOverlay.offsetWidth;
      this.elements.glitchOverlay.classList.add('active');
    }
  }

  addFloatingText(x, y, text, color = '#ffffff', size = 16) {
    this.floatingTexts.push({
      x, y, text, color, size,
      life: 1,
      maxLife: 1,
      vy: -2,
    });
  }

  updateFloatingTexts(dt) {
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y += ft.vy * dt * 60;
      ft.life -= dt;
      if (ft.life <= 0) {
        this.floatingTexts.splice(i, 1);
      }
    }
  }

  drawFloatingTexts(ctx) {
    for (const ft of this.floatingTexts) {
      const alpha = ft.life / ft.maxLife;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `bold ${ft.size}px "Courier New", monospace`;
      ctx.textAlign = 'center';
      ctx.fillStyle = ft.color;
      ctx.shadowColor = ft.color;
      ctx.shadowBlur = 10;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
  }

  clearFloatingTexts() {
    this.floatingTexts = [];
  }
}
