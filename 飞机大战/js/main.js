window.addEventListener('load', () => {
  const canvas = document.getElementById('game-canvas');
  const game = new Game(canvas);
  window.game = game;

  game.ui.showMainMenu();
  game.drawShipPreview();

  window.addEventListener('resize', () => {
    game.resizeCanvas();
  });

  document.querySelectorAll('[data-mode]').forEach(btn => {
    btn.addEventListener('click', () => {
      const mode = btn.getAttribute('data-mode');
      game.audio.resume();
      game.start(mode);
    });
  });

  document.getElementById('ship-prev').addEventListener('click', () => {
    game.changeShip(-1);
  });

  document.getElementById('ship-next').addEventListener('click', () => {
    game.changeShip(1);
  });

  document.getElementById('btn-upgrade').addEventListener('click', () => {
    game.openUpgrade();
  });

  document.getElementById('btn-settings').addEventListener('click', () => {
    game.togglePause();
  });

  document.getElementById('pause-btn').addEventListener('click', () => {
    game.togglePause();
  });

  document.getElementById('ultimate-btn').addEventListener('click', () => {
    game.useUltimate();
  });

  document.getElementById('btn-resume').addEventListener('click', () => {
    game.resume();
  });

  document.getElementById('btn-restart').addEventListener('click', () => {
    game.restart();
  });

  document.getElementById('btn-quit').addEventListener('click', () => {
    game.goToMenu();
  });

  document.getElementById('btn-retry').addEventListener('click', () => {
    game.restart();
  });

  document.getElementById('btn-menu').addEventListener('click', () => {
    game.goToMenu();
  });

  document.getElementById('btn-upgrade-back').addEventListener('click', () => {
    game.goToMenu();
  });

  document.querySelectorAll('.upgrade-card').forEach(card => {
    const type = card.getAttribute('data-type');
    const btn = card.querySelector('.upgrade-btn');
    if (btn) {
      btn.addEventListener('click', () => {
        game.upgrade(type);
        updateUpgradeCosts(game);
      });
    }
  });

  document.getElementById('toggle-sound').addEventListener('change', (e) => {
    game.setSoundEnabled(e.target.checked);
  });

  document.getElementById('quality-select').addEventListener('change', (e) => {
    game.setQuality(e.target.value);
  });

  function updateUpgradeCosts(game) {
    const types = ['attack', 'hp', 'speed', 'coin'];
    const cards = document.querySelectorAll('.upgrade-card');
    cards.forEach((card, i) => {
      const type = types[i];
      const costEl = card.querySelector('.upgrade-cost');
      if (costEl && type) {
        costEl.textContent = game.getUpgradeCost(type) + ' ◆';
      }
    });
  }

  updateUpgradeCosts(game);

  setTimeout(() => {
    game.drawShipPreview();
  }, 100);

  console.log('%c CYBER STRIKE ', 'background: #00f0ff; color: #000; font-size: 20px; font-weight: bold;');
  console.log('%c 赛博战机已就绪，按空格释放大招！ ', 'color: #ff00aa; font-size: 14px;');
});
