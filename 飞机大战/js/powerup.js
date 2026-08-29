class PowerUp {
  constructor() {
    this.active = false;
    this.type = 'coin';
    this.x = 0;
    this.y = 0;
    this.speed = 1.5;
    this.width = 24;
    this.height = 24;
    this.value = 1;
    this.color = '#ffee00';
    this.glowColor = 'rgba(255, 238, 0, 0.8)';
    this.icon = '◆';
    this.name = '金币';
    this.rotation = 0;
    this.bobOffset = 0;
    this.bobPhase = 0;
    this.magnetSpeed = 0;
  }

  init(type, x, y) {
    const config = CONFIG.POWERUP_TYPES[type] || CONFIG.POWERUP_TYPES.coin;
    this.active = true;
    this.type = type;
    this.x = x;
    this.y = y;
    this.speed = 1.5;
    this.width = 24;
    this.height = 24;
    this.value = config.value;
    this.color = config.color;
    this.glowColor = Utils.hexToRgba(config.color, 0.8);
    this.icon = config.icon;
    this.name = config.name;
    this.rotation = 0;
    this.bobPhase = Math.random() * Math.PI * 2;
    this.magnetSpeed = 0;
  }

  update(dt, player) {
    if (!this.active) return;

    this.bobPhase += dt * 3;
    this.bobOffset = Math.sin(this.bobPhase) * 3;
    this.rotation += dt * 2;

    const magnetRange = player.getMagnetRange();
    const dx = player.x - this.x;
    const dy = player.y - this.y;
    const dist = Math.sqrt(dx * dx + dy * dy);

    if (dist < magnetRange) {
      const pullStrength = Utils.clamp(1 - dist / magnetRange, 0, 1) * 8;
      this.x += (dx / dist) * pullStrength * dt * 60;
      this.y += (dy / dist) * pullStrength * dt * 60;
    } else {
      this.y += this.speed * dt * 60;
    }

    if (this.y > CONFIG.GAME_HEIGHT + 50) {
      this.active = false;
    }
  }

  draw(ctx) {
    if (!this.active) return;

    const drawY = this.y + this.bobOffset;

    ctx.save();
    ctx.translate(this.x, drawY);

    ctx.shadowColor = this.glowColor;
    ctx.shadowBlur = 15;

    ctx.save();
    ctx.rotate(this.rotation * 0.3);
    ctx.strokeStyle = this.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    const size = this.width / 2 + 3 + Math.sin(this.bobPhase * 2) * 2;
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const x = Math.cos(angle) * size;
      const y = Math.sin(angle) * size;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.arc(0, 0, this.width / 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 14px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.icon, 0, 0);

    ctx.restore();
  }

  getBounds() {
    return {
      x: this.x - this.width / 2,
      y: this.y - this.height / 2,
      width: this.width,
      height: this.height,
    };
  }

  apply(player, particleSystem) {
    switch (this.type) {
      case 'weapon':
        player.upgradeWeapon();
        break;
      case 'shield':
        player.addShield();
        break;
      case 'health':
        player.heal(this.value);
        break;
      case 'bomb':
        player.addBomb();
        break;
      case 'wingman':
        player.addWingman();
        break;
      case 'magnet':
        player.activateMagnet(10);
        break;
      case 'coin':
        player.addCoins(this.value);
        break;
    }

    particleSystem.pickupSparkle(this.x, this.y, this.color, this.glowColor);

    return {
      type: this.type,
      value: this.value,
      name: this.name,
    };
  }
}

class PowerUpManager {
  constructor(maxPowerups = 30) {
    this.maxPowerups = maxPowerups;
    this.pool = [];

    for (let i = 0; i < maxPowerups; i++) {
      this.pool.push(new PowerUp());
    }
  }

  spawn(type, x, y) {
    let powerup = this.pool.find(p => !p.active);
    if (!powerup) {
      powerup = this.pool[0];
    }
    powerup.init(type, x, y);
    return powerup;
  }

  spawnRandom(x, y, coinChance = 0.6) {
    const rand = Math.random();
    if (rand < coinChance) {
      this.spawn('coin', x, y);
      return;
    }

    const types = ['weapon', 'shield', 'health', 'bomb', 'wingman', 'magnet'];
    const weights = [0.25, 0.2, 0.2, 0.15, 0.1, 0.1];

    let r = Math.random();
    for (let i = 0; i < types.length; i++) {
      r -= weights[i];
      if (r <= 0) {
        this.spawn(types[i], x, y);
        return;
      }
    }
    this.spawn('weapon', x, y);
  }

  spawnCoins(x, y, count) {
    for (let i = 0; i < count; i++) {
      const offsetX = Utils.rand(-20, 20);
      const offsetY = Utils.rand(-10, 10);
      setTimeout(() => {
        this.spawn('coin', x + offsetX, y + offsetY);
      }, i * 50);
    }
  }

  update(dt, player) {
    for (const powerup of this.pool) {
      if (powerup.active) {
        powerup.update(dt, player);
      }
    }
  }

  draw(ctx) {
    for (const powerup of this.pool) {
      if (powerup.active) {
        powerup.draw(ctx);
      }
    }
  }

  checkCollisions(player, particleSystem) {
    const results = [];
    const playerBounds = player.getBounds();

    for (const powerup of this.pool) {
      if (!powerup.active) continue;

      if (Utils.rectCollide(playerBounds, powerup.getBounds())) {
        const result = powerup.apply(player, particleSystem);
        powerup.active = false;
        results.push(result);
      }
    }

    return results;
  }

  clear() {
    for (const powerup of this.pool) {
      powerup.active = false;
    }
  }

  getActiveCount() {
    return this.pool.filter(p => p.active).length;
  }
}
