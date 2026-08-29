class Player {
  constructor(shipIndex = 0) {
    this.shipIndex = shipIndex;
    this.ship = CONFIG.SHIPS[shipIndex];
    this.x = CONFIG.GAME_WIDTH / 2;
    this.y = CONFIG.GAME_HEIGHT - 100;
    this.width = 40;
    this.height = 48;
    this.speed = this.ship.speed;
    this.baseSpeed = this.ship.speed;
    this.hp = this.ship.hp;
    this.maxHp = this.ship.hp;
    this.baseMaxHp = this.ship.hp;
    this.shield = 0;
    this.weaponLevel = 1;
    this.maxWeaponLevel = 5;
    this.bombs = 3;
    this.score = 0;
    this.coins = 0;
    this.kills = 0;
    this.invincibleTime = 0;
    this.ultimateCharge = 0;
    this.ultimateMax = 100;
    this.wingmen = 0;
    this.maxWingmen = 2;
    this.magnet = false;
    this.magnetTime = 0;
    this.slowMotion = false;
    this.slowMotionTime = 0;
    this.shieldReflect = false;
    this.shieldReflectTime = 0;
    this.clones = 0;
    this.cloneTime = 0;

    this.targetX = this.x;
    this.targetY = this.y;
    this.tiltAngle = 0;
    this.fireTimer = 0;
    this.wingmanFireTimer = 0;
    this.engineParticleTimer = 0;

    this.baseAttack = this.ship.attack;
    this.attackMult = 1;
    this.coinMult = 1;

    this.damageFlash = 0;
  }

  setUpgrades(upgrades) {
    if (upgrades) {
      this.attackMult = 1 + (upgrades.attack || 0) * 0.05;
      this.maxHp = this.baseMaxHp + (upgrades.hp || 0) * 10;
      this.hp = this.maxHp;
      this.speed = this.baseSpeed * (1 + (upgrades.speed || 0) * 0.03);
      this.coinMult = 1 + (upgrades.coin || 0) * 0.1;
    }
  }

  move(dx, dy, dt) {
    const moveSpeed = this.speed * dt * 60;
    this.x += dx * moveSpeed;
    this.y += dy * moveSpeed;

    this.x = Utils.clamp(this.x, this.width / 2, CONFIG.GAME_WIDTH - this.width / 2);
    this.y = Utils.clamp(this.y, this.height / 2, CONFIG.GAME_HEIGHT - this.height / 2);

    this.tiltAngle = Utils.lerp(this.tiltAngle, dx * 0.3, 0.1);
  }

  moveTo(targetX, targetY, dt) {
    const dx = targetX - this.x;
    const dy = targetY - this.y;
    const dist = Math.sqrt(dx * dx + dy * dy);

    if (dist < 1) {
      this.tiltAngle = Utils.lerp(this.tiltAngle, 0, 0.1);
      return;
    }

    const moveSpeed = this.speed * dt * 60;
    if (dist <= moveSpeed) {
      this.x = targetX;
      this.y = targetY;
    } else {
      const ratio = moveSpeed / dist;
      this.x += dx * ratio;
      this.y += dy * ratio;
    }

    this.tiltAngle = Utils.lerp(this.tiltAngle, (dx / dist) * 0.3, 0.1);

    this.x = Utils.clamp(this.x, this.width / 2, CONFIG.GAME_WIDTH - this.width / 2);
    this.y = Utils.clamp(this.y, this.height / 2, CONFIG.GAME_HEIGHT - this.height / 2);
  }

  update(dt, bulletManager, particleSystem) {
    if (this.invincibleTime > 0) {
      this.invincibleTime -= dt;
    }

    if (this.damageFlash > 0) {
      this.damageFlash -= dt;
    }

    if (this.magnetTime > 0) {
      this.magnetTime -= dt;
      if (this.magnetTime <= 0) {
        this.magnet = false;
      }
    }

    if (this.slowMotionTime > 0) {
      this.slowMotionTime -= dt;
      if (this.slowMotionTime <= 0) {
        this.slowMotion = false;
      }
    }

    if (this.shieldReflectTime > 0) {
      this.shieldReflectTime -= dt;
      if (this.shieldReflectTime <= 0) {
        this.shieldReflect = false;
      }
    }

    if (this.cloneTime > 0) {
      this.cloneTime -= dt;
      if (this.cloneTime <= 0) {
        this.clones = 0;
      }
    }

    this.fireTimer += dt * 1000;
    if (this.fireTimer >= this.ship.fireRate) {
      this.fireTimer = 0;
      const muzzleY = this.y - this.height / 2;
      bulletManager.playerFire(this.x, muzzleY, this.weaponLevel, this.ship);
      this.emitMuzzleFlash(particleSystem, this.x, muzzleY - 8);

      if (this.clones > 0) {
        bulletManager.playerFire(this.x - 40, muzzleY, Math.max(1, this.weaponLevel - 1), this.ship);
        this.emitMuzzleFlash(particleSystem, this.x - 40, muzzleY - 8);
        if (this.clones > 1) {
          bulletManager.playerFire(this.x + 40, muzzleY, Math.max(1, this.weaponLevel - 1), this.ship);
          this.emitMuzzleFlash(particleSystem, this.x + 40, muzzleY - 8);
        }
      }
    }

    if (this.wingmen > 0) {
      this.wingmanFireTimer += dt * 1000;
      if (this.wingmanFireTimer >= 200) {
        this.wingmanFireTimer = 0;
        const wingOffset = 35;
        if (this.wingmen >= 1) {
          bulletManager.wingmanFire(this.x - wingOffset, this.y + 10, this.ship);
        }
        if (this.wingmen >= 2) {
          bulletManager.wingmanFire(this.x + wingOffset, this.y + 10, this.ship);
        }
      }
    }

    this.engineParticleTimer += dt;
    if (this.engineParticleTimer >= 0.02) {
      this.engineParticleTimer = 0;
      this.emitEngineTrail(particleSystem);
    }

    if (this.ultimateCharge < this.ultimateMax) {
      this.ultimateCharge = Math.min(this.ultimateMax, this.ultimateCharge + dt * 5);
    }
  }

  takeDamage(damage, particleSystem) {
    if (this.invincibleTime > 0) return false;

    if (this.shield > 0) {
      this.shield--;
      this.invincibleTime = 0.3;
      this.damageFlash = 0.15;
      particleSystem.shieldBreak(this.x, this.y, this.ship.color, this.ship.glowColor);
      return true;
    }

    this.hp -= damage;
    this.invincibleTime = 1.2;
    this.damageFlash = 0.4;

    particleSystem.damageHit(this.x, this.y);
    particleSystem.burst(this.x, this.y, 20, {
      minSpeed: 3, maxSpeed: 7, minSize: 2, maxSize: 5,
      minLife: 0.3, maxLife: 0.6,
      color: '#ff3366', glowColor: 'rgba(255, 51, 102, 0.9)',
      shape: 'triangle', rotationSpeed: 10,
    });

    if (this.hp <= 0) {
      this.hp = 0;
      return true;
    }
    return true;
  }

  heal(amount) {
    this.hp = Math.min(this.maxHp, this.hp + amount);
  }

  addShield() {
    this.shield = Math.min(3, this.shield + 1);
  }

  upgradeWeapon() {
    this.weaponLevel = Math.min(this.maxWeaponLevel, this.weaponLevel + 1);
  }

  addBomb() {
    this.bombs = Math.min(9, this.bombs + 1);
  }

  addWingman() {
    this.wingmen = Math.min(this.maxWingmen, this.wingmen + 1);
  }

  activateMagnet(duration = 10) {
    this.magnet = true;
    this.magnetTime = duration;
  }

  addScore(points) {
    this.score += points;
  }

  addCoins(amount) {
    this.coins += Math.floor(amount * this.coinMult);
  }

  addKill() {
    this.kills++;
    this.ultimateCharge = Math.min(this.ultimateMax, this.ultimateCharge + 2);
  }

  canUseUltimate() {
    return this.ultimateCharge >= this.ultimateMax;
  }

  useUltimate() {
    if (!this.canUseUltimate()) return false;
    this.ultimateCharge = 0;

    switch (this.ship.ultimate) {
      case 'laser':
        return { type: 'laser', duration: 1.5 };
      case 'nuke':
        return { type: 'nuke', damage: 200, radius: CONFIG.GAME_WIDTH };
      case 'slowmo':
        this.slowMotion = true;
        this.slowMotionTime = 5;
        return { type: 'slowmo', duration: 5 };
      case 'shield':
        this.shieldReflect = true;
        this.shieldReflectTime = 5;
        this.shield = Math.max(this.shield, 1);
        return { type: 'shield', duration: 5 };
      case 'clone':
        this.clones = 2;
        this.cloneTime = 8;
        return { type: 'clone', duration: 8 };
      default:
        return { type: 'nuke', damage: 100, radius: CONFIG.GAME_WIDTH };
    }
  }

  useBomb() {
    if (this.bombs <= 0) return false;
    this.bombs--;
    return true;
  }

  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.tiltAngle);

    if (this.invincibleTime > 0 && Math.floor(this.invincibleTime * 10) % 2 === 0) {
      ctx.globalAlpha = 0.4;
    }

    if (this.damageFlash > 0) {
      ctx.globalAlpha = 0.8;
    }

    this.drawShip(ctx);

    ctx.restore();

    if (this.magnet) {
      this.drawMagnetField(ctx);
    }

    if (this.shield > 0) {
      this.drawShield(ctx);
    }

    if (this.shieldReflect) {
      this.drawReflectShield(ctx);
    }

    if (this.wingmen > 0) {
      this.drawWingmen(ctx);
    }

    if (this.clones > 0) {
      this.drawClones(ctx);
    }
  }

  drawShip(ctx) {
    const w = this.width;
    const h = this.height;
    const color = this.damageFlash > 0 ? '#ffffff' : this.ship.color;
    const glowColor = this.ship.glowColor;
    const time = Date.now() / 1000;

    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 15;

    switch (this.ship.id) {
      case 'phantom':
        this.drawPhantom(ctx, w, h, color, glowColor, time);
        break;
      case 'thunder':
        this.drawThunder(ctx, w, h, color, glowColor, time);
        break;
      case 'ghost':
        this.drawGhost(ctx, w, h, color, glowColor, time);
        break;
      case 'titan':
        this.drawTitan(ctx, w, h, color, glowColor, time);
        break;
      case 'quantum':
        this.drawQuantum(ctx, w, h, color, glowColor, time);
        break;
      default:
        this.drawDefaultShip(ctx, w, h, color, glowColor, time);
    }
  }

  drawPhantom(ctx, w, h, color, glowColor, time) {
    const points = [
      { x: 0, y: -h / 2 },
      { x: -w / 5, y: -h / 6 },
      { x: -w / 2, y: h / 4 },
      { x: -w / 3, y: h / 2 },
      { x: -w / 8, y: h / 3 },
      { x: 0, y: h / 2.2 },
      { x: w / 8, y: h / 3 },
      { x: w / 3, y: h / 2 },
      { x: w / 2, y: h / 4 },
      { x: w / 5, y: -h / 6 },
    ];

    ctx.shadowBlur = 20;
    const darkColor = Utils.hexToRgba(color, 0.5);
    Neon.drawGradientPolygon(ctx, points, '#ffffff', darkColor);

    Neon.drawMetallicHighlight(ctx, points, '#ffffff', 0.4);

    const innerPoints = [
      { x: 0, y: -h / 2 + 8 },
      { x: -w / 8, y: -h / 8 },
      { x: -w / 8, y: h / 5 },
      { x: 0, y: h / 5 },
      { x: w / 8, y: h / 5 },
      { x: w / 8, y: -h / 8 },
    ];
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(10, 20, 40, 0.9)';
    ctx.beginPath();
    ctx.moveTo(innerPoints[0].x, innerPoints[0].y);
    for (let i = 1; i < innerPoints.length; i++) {
      ctx.lineTo(innerPoints[i].x, innerPoints[i].y);
    }
    ctx.closePath();
    ctx.fill();

    Neon.drawPanelLines(ctx, innerPoints, 2, Utils.hexToRgba(color, 0.4), 0.3);

    Neon.drawEnergyVein(ctx, time, innerPoints, color, 0.35);

    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(0, -h / 10, 3, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.globalAlpha = 0.7;
    ctx.shadowBlur = 6;
    ctx.beginPath();
    ctx.moveTo(-w / 2, h / 4);
    ctx.lineTo(-w / 2 - 5, h / 4 + 8);
    ctx.moveTo(w / 2, h / 4);
    ctx.lineTo(w / 2 + 5, h / 4 + 8);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  drawThunder(ctx, w, h, color, glowColor, time) {
    const points = [
      { x: 0, y: -h / 2 },
      { x: -w / 3.5, y: -h / 5 },
      { x: -w / 2, y: 0 },
      { x: -w / 2.5, y: h / 2.2 },
      { x: -w / 6, y: h / 3 },
      { x: 0, y: h / 2.5 },
      { x: w / 6, y: h / 3 },
      { x: w / 2.5, y: h / 2.2 },
      { x: w / 2, y: 0 },
      { x: w / 3.5, y: -h / 5 },
    ];

    ctx.shadowBlur = 18;
    const darkColor = '#991133';
    Neon.drawGradientPolygon(ctx, points, '#ffffff', darkColor);

    Neon.drawMetallicHighlight(ctx, points, '#ffffff', 0.35);

    ctx.shadowBlur = 0;
    ctx.fillStyle = '#2a1a2a';
    ctx.fillRect(-w / 6, -h / 4, w / 3, h / 3);

    const pulse = Math.sin(time * 6) * 0.3 + 0.7;
    ctx.globalAlpha = 0.5 * pulse;
    ctx.strokeStyle = CONFIG.COLORS.NEON_YELLOW;
    ctx.lineWidth = 1.5;
    ctx.shadowColor = CONFIG.GLOW_COLORS.YELLOW;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.moveTo(-w / 8, -h / 5);
    ctx.lineTo(-w / 10, h / 5);
    ctx.lineTo(w / 10, -h / 5);
    ctx.lineTo(w / 8, h / 5);
    ctx.stroke();
    ctx.globalAlpha = 1;

    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 10;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-w / 2.5, -h / 8);
    ctx.lineTo(-w / 2.5 - 7, -h / 8 - 10);
    ctx.lineTo(-w / 2.5 - 7, h / 6);
    ctx.lineTo(-w / 2.5, h / 6);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(w / 2.5, -h / 8);
    ctx.lineTo(w / 2.5 + 7, -h / 8 - 10);
    ctx.lineTo(w / 2.5 + 7, h / 6);
    ctx.lineTo(w / 2.5, h / 6);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ffee00';
    ctx.shadowColor = CONFIG.GLOW_COLORS.YELLOW;
    ctx.shadowBlur = 15;
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.shadowBlur = 5;
    ctx.beginPath();
    ctx.arc(0, 0, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  drawGhost(ctx, w, h, color, glowColor, time) {
    const offset = Math.sin(time * 8) * 1.5;

    const points = [
      { x: 0, y: -h / 2 },
      { x: -w / 4 + offset, y: -h / 6 },
      { x: -w / 2, y: h / 5 },
      { x: -w / 3, y: h / 2 },
      { x: 0, y: h / 2.8 },
      { x: w / 3, y: h / 2 },
      { x: w / 2, y: h / 5 },
      { x: w / 4 - offset, y: -h / 6 },
    ];

    ctx.globalAlpha = 0.85;
    ctx.shadowBlur = 25;
    const darkColor = '#550088';
    Neon.drawGradientPolygon(ctx, points, '#dd88ff', darkColor);
    ctx.globalAlpha = 1;

    ctx.shadowBlur = 0;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.globalAlpha = 0.4;
    ctx.setLineDash([4, 8]);
    ctx.lineDashOffset = time * 20;
    for (let i = 0; i < 3; i++) {
      const y = -h / 4 + i * h / 6;
      ctx.beginPath();
      ctx.moveTo(-w / 3, y);
      ctx.lineTo(w / 3, y);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;

    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 15;
    ctx.fillStyle = '#e0d0ff';
    ctx.beginPath();
    ctx.arc(0, -h / 10, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(0, -h / 10, 2.5, 0, Math.PI * 2);
    ctx.fill();

    const beamAlpha = 0.15 + Math.sin(time * 5) * 0.08;
    ctx.globalAlpha = beamAlpha;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(0, -h / 2 - 10);
    ctx.lineTo(0, -h / 2 - 30);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  drawTitan(ctx, w, h, color, glowColor, time) {
    const points = [
      { x: 0, y: -h / 2 },
      { x: -w / 3, y: -h / 4 },
      { x: -w / 1.8, y: h / 6 },
      { x: -w / 2, y: h / 2 },
      { x: -w / 6, y: h / 2.3 },
      { x: 0, y: h / 2 },
      { x: w / 6, y: h / 2.3 },
      { x: w / 2, y: h / 2 },
      { x: w / 1.8, y: h / 6 },
      { x: w / 3, y: -h / 4 },
    ];

    ctx.shadowBlur = 22;
    const darkColor = '#aa6a00';
    Neon.drawGradientPolygon(ctx, points, '#ffdd44', darkColor);

    Neon.drawMetallicHighlight(ctx, points, '#ffffff', 0.3);

    const innerPoints = [
      { x: 0, y: -h / 2 + 6 },
      { x: -w / 5, y: -h / 8 },
      { x: -w / 5, y: h / 4 },
      { x: 0, y: h / 3 },
      { x: w / 5, y: h / 4 },
      { x: w / 5, y: -h / 8 },
    ];
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(30, 20, 0, 0.9)';
    ctx.beginPath();
    ctx.moveTo(innerPoints[0].x, innerPoints[0].y);
    for (let i = 1; i < innerPoints.length; i++) {
      ctx.lineTo(innerPoints[i].x, innerPoints[i].y);
    }
    ctx.closePath();
    ctx.fill();

    Neon.drawPanelLines(ctx, innerPoints, 3, Utils.hexToRgba(color, 0.5), 0.4);

    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#fffacd';
    ctx.beginPath();
    ctx.arc(0, -h / 12, 6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.shadowBlur = 5;
    ctx.beginPath();
    ctx.arc(0, -h / 12, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowColor = CONFIG.GLOW_COLORS.ORANGE;
    ctx.fillStyle = CONFIG.COLORS.NEON_ORANGE;
    ctx.shadowBlur = 8;
    ctx.fillRect(-w / 8, h / 3, 4, 8);
    ctx.fillRect(w / 8 - 4, h / 3, 4, 8);

    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.moveTo(-w / 3, -h / 4);
    ctx.lineTo(-w / 3, -h / 2 - 8);
    ctx.moveTo(w / 3, -h / 4);
    ctx.lineTo(w / 3, -h / 2 - 8);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.shadowBlur = 6;
    ctx.beginPath();
    ctx.arc(-w / 3, -h / 2 - 8, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(w / 3, -h / 2 - 8, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  drawQuantum(ctx, w, h, color, glowColor, time) {
    const pulse = 1 + Math.sin(time * 6) * 0.05;

    const points = [
      { x: 0, y: -h / 2 },
      { x: -w / 4, y: -h / 5 },
      { x: -w / 2, y: 0 },
      { x: -w / 3, y: h / 2.2 },
      { x: -w / 8, y: h / 3 },
      { x: 0, y: h / 2 },
      { x: w / 8, y: h / 3 },
      { x: w / 3, y: h / 2.2 },
      { x: w / 2, y: 0 },
      { x: w / 4, y: -h / 5 },
    ];

    ctx.shadowBlur = 20;
    ctx.save();
    ctx.scale(pulse, pulse);
    const darkColor = '#006644';
    Neon.drawGradientPolygon(ctx, points, '#88ffcc', darkColor);
    ctx.restore();

    Neon.drawEnergyRing(ctx, 0, 0, w * 0.4, time, color, glowColor, 6);

    ctx.shadowBlur = 0;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.arc(0, 0, w / 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;

    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#ccffee';
    ctx.save();
    ctx.rotate(time * 2);
    ctx.fillRect(-3, -8, 6, 16);
    ctx.fillRect(-8, -3, 16, 6);
    ctx.restore();

    ctx.save();
    ctx.rotate(-time * 1.5);
    ctx.globalAlpha = 0.4;
    ctx.fillStyle = color;
    ctx.fillRect(-2.5, -6, 5, 12);
    ctx.fillRect(-6, -2.5, 12, 5);
    ctx.restore();
    ctx.globalAlpha = 1;

    ctx.globalAlpha = 0.3;
    ctx.fillStyle = color;
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 15;
    ctx.beginPath();
    ctx.arc(0, 0, w / 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    for (let i = 0; i < 4; i++) {
      const angle = time * 2.5 + (i / 4) * Math.PI * 2;
      const r = w * 0.45;
      const px = Math.cos(angle) * r;
      const py = Math.sin(angle) * r;
      ctx.globalAlpha = 0.5 + Math.sin(time * 4 + i) * 0.3;
      ctx.fillStyle = color;
      ctx.shadowBlur = 8;
      ctx.fillRect(px - 1.5, py - 1.5, 3, 3);
    }
    ctx.globalAlpha = 1;
  }

  emitEngineTrail(particleSystem) {
    const color = this.ship.color;
    const glow = this.ship.glowColor;
    const y = this.y + this.height / 2 - 5;

    switch (this.ship.id) {
      case 'phantom':
        particleSystem.engineTrail(this.x - 10, y, color, glow, 0.7);
        particleSystem.engineTrail(this.x + 10, y, color, glow, 0.7);
        break;
      case 'thunder':
        particleSystem.engineTrail(this.x - 14, y + 2, '#ff6633', 'rgba(255, 102, 51, 0.9)', 1.2);
        particleSystem.engineTrail(this.x + 14, y + 2, '#ff6633', 'rgba(255, 102, 51, 0.9)', 1.2);
        particleSystem.engineTrail(this.x - 6, y + 8, '#ffaa00', 'rgba(255, 170, 0, 0.8)', 0.8);
        particleSystem.engineTrail(this.x + 6, y + 8, '#ffaa00', 'rgba(255, 170, 0, 0.8)', 0.8);
        break;
      case 'ghost':
        particleSystem.engineTrail(this.x - 8, y, '#aa66ff', 'rgba(170, 102, 255, 0.7)', 0.6);
        particleSystem.engineTrail(this.x + 8, y, '#aa66ff', 'rgba(170, 102, 255, 0.7)', 0.6);
        break;
      case 'titan':
        particleSystem.engineTrail(this.x - 16, y + 4, '#ffcc00', 'rgba(255, 204, 0, 0.9)', 1.3);
        particleSystem.engineTrail(this.x + 16, y + 4, '#ffcc00', 'rgba(255, 204, 0, 0.9)', 1.3);
        particleSystem.engineTrail(this.x, y + 10, '#ffee88', 'rgba(255, 238, 136, 0.8)', 1.0);
        break;
      case 'quantum':
        particleSystem.engineTrail(this.x - 9, y, color, glow, 0.7);
        particleSystem.engineTrail(this.x + 9, y, color, glow, 0.7);
        particleSystem.emit({
          x: this.x + Utils.rand(-6, 6),
          y: y + Utils.rand(0, 4),
          vx: Utils.rand(-0.3, 0.3),
          vy: Utils.rand(1, 3),
          life: Utils.rand(0.3, 0.6),
          size: Utils.rand(1, 3),
          endSize: 0,
          color: '#00ffaa',
          glowColor: 'rgba(0, 255, 170, 0.6)',
          glow: true,
          glowSize: 6,
          shape: 'square',
          rotationSpeed: Utils.rand(-3, 3),
        });
        break;
      default:
        particleSystem.engineTrail(this.x - 8, y, color, glow, 0.8);
        particleSystem.engineTrail(this.x + 8, y, color, glow, 0.8);
    }
  }

  emitMuzzleFlash(particleSystem, x, y) {
    particleSystem.burst(x, y, 4, {
      minSpeed: 1, maxSpeed: 3,
      minSize: 1, maxSize: 3,
      minLife: 0.05, maxLife: 0.15,
      color: this.ship.color,
      glowColor: this.ship.glowColor,
      glow: true,
      glowSize: 8,
      shape: 'circle',
    });
  }

  drawDefaultShip(ctx, w, h, color, glowColor, time) {
    const points = [
      { x: 0, y: -h / 2 },
      { x: -w / 4, y: -h / 4 },
      { x: -w / 2, y: h / 4 },
      { x: -w / 3, y: h / 2 },
      { x: 0, y: h / 2.5 },
      { x: w / 3, y: h / 2 },
      { x: w / 2, y: h / 4 },
      { x: w / 4, y: -h / 4 },
    ];

    ctx.shadowBlur = 15;
    const darkColor = Utils.hexToRgba(color, 0.4);
    Neon.drawGradientPolygon(ctx, points, '#ffffff', darkColor);

    Neon.drawMetallicHighlight(ctx, points, '#ffffff', 0.25);

    const innerPoints = [
      { x: 0, y: -h / 2 + 5 },
      { x: -w / 6, y: -h / 6 },
      { x: -w / 5, y: h / 6 },
      { x: 0, y: h / 4 },
      { x: w / 5, y: h / 6 },
      { x: w / 6, y: -h / 6 },
    ];
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#1a1a3a';
    ctx.beginPath();
    ctx.moveTo(innerPoints[0].x, innerPoints[0].y);
    for (let i = 1; i < innerPoints.length; i++) {
      ctx.lineTo(innerPoints[i].x, innerPoints[i].y);
    }
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = color;
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(0, -h / 8, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  drawShield(ctx) {
    const radius = this.width * 0.9;
    const time = Date.now() / 1000;

    ctx.save();
    ctx.globalAlpha = 0.3 + Math.sin(time * 3) * 0.1;
    ctx.strokeStyle = this.ship.color;
    ctx.lineWidth = 2;
    ctx.shadowColor = this.ship.glowColor;
    ctx.shadowBlur = 20;

    ctx.beginPath();
    ctx.arc(this.x, this.y, radius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.globalAlpha = 0.15;
    ctx.fillStyle = this.ship.color;
    ctx.beginPath();
    ctx.arc(this.x, this.y, radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    for (let i = 0; i < 3; i++) {
      const angle = time * 2 + i * (Math.PI * 2 / 3);
      ctx.beginPath();
      ctx.arc(this.x, this.y, radius - 2, angle, angle + 0.5);
      ctx.stroke();
    }

    ctx.restore();
  }

  drawReflectShield(ctx) {
    const radius = this.width * 1.1;
    const time = Date.now() / 1000;

    ctx.save();
    ctx.globalAlpha = 0.5 + Math.sin(time * 5) * 0.2;
    ctx.strokeStyle = CONFIG.COLORS.NEON_YELLOW;
    ctx.lineWidth = 3;
    ctx.shadowColor = CONFIG.GLOW_COLORS.YELLOW;
    ctx.shadowBlur = 25;

    ctx.beginPath();
    ctx.arc(this.x, this.y, radius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.globalAlpha = 0.3 + Math.sin(time * 4) * 0.15;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.shadowBlur = 15;
    ctx.setLineDash([6, 12]);
    ctx.lineDashOffset = time * 60;
    ctx.beginPath();
    ctx.arc(this.x, this.y, radius + 3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.globalAlpha = 0.15 + Math.sin(time * 3) * 0.05;
    ctx.fillStyle = CONFIG.COLORS.NEON_YELLOW;
    ctx.shadowBlur = 30;
    ctx.beginPath();
    ctx.arc(this.x, this.y, radius - 2, 0, Math.PI * 2);
    ctx.fill();

    for (let i = 0; i < 6; i++) {
      const angle = time * 1.5 + (i / 6) * Math.PI * 2;
      const x = this.x + Math.cos(angle) * (radius + 5);
      const y = this.y + Math.sin(angle) * (radius + 5);
      ctx.globalAlpha = 0.6 + Math.sin(time * 6 + i) * 0.3;
      ctx.fillStyle = '#ffffff';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(x, y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  drawMagnetField(ctx) {
    const time = Date.now() / 1000;
    const radius = this.width * 2.5;
    const pulseCount = 3;

    ctx.save();
    ctx.globalAlpha = 0.25;

    for (let i = 0; i < pulseCount; i++) {
      const phase = ((time * 1.5 + i / pulseCount) % 1);
      const r = radius * 0.3 + phase * radius * 0.7;
      const alpha = (1 - phase) * 0.4;

      ctx.globalAlpha = alpha;
      ctx.strokeStyle = CONFIG.COLORS.NEON_MAGENTA;
      ctx.lineWidth = 2;
      ctx.shadowColor = CONFIG.GLOW_COLORS.MAGENTA;
      ctx.shadowBlur = 15;

      ctx.beginPath();
      ctx.arc(this.x, this.y, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.globalAlpha = 0.15;
    ctx.strokeStyle = CONFIG.COLORS.NEON_MAGENTA;
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    ctx.lineDashOffset = time * 30;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(this.x, this.y, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.globalAlpha = 0.08 + Math.sin(time * 3) * 0.03;
    ctx.fillStyle = CONFIG.COLORS.NEON_MAGENTA;
    ctx.shadowBlur = 20;
    ctx.beginPath();
    ctx.arc(this.x, this.y, radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  drawWingmen(ctx) {
    const wingY = this.y + 20;
    const offset = 35;

    for (let i = 0; i < this.wingmen; i++) {
      const x = this.x + (i === 0 ? -offset : offset);
      ctx.save();
      ctx.translate(x, wingY);
      ctx.scale(0.5, 0.5);

      ctx.shadowColor = this.ship.glowColor;
      ctx.shadowBlur = 10;
      ctx.fillStyle = this.ship.color;

      ctx.beginPath();
      ctx.moveTo(0, -20);
      ctx.lineTo(-15, 10);
      ctx.lineTo(-10, 20);
      ctx.lineTo(0, 15);
      ctx.lineTo(10, 20);
      ctx.lineTo(15, 10);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    }
  }

  drawClones(ctx) {
    const offset = 45;
    const time = Date.now() / 1000;

    for (let i = 0; i < this.clones; i++) {
      const x = this.x + (i === 0 ? -offset : offset);
      const y = this.y + Math.sin(time * 2 + i) * 6;
      const glitchOffset = Math.sin(time * 15 + i) * 2;

      ctx.save();
      ctx.globalAlpha = 0.35 + Math.sin(time * 4 + i) * 0.15;
      ctx.translate(x + glitchOffset, y);

      ctx.shadowColor = this.ship.glowColor;
      ctx.shadowBlur = 25;
      ctx.fillStyle = this.ship.color;

      ctx.beginPath();
      ctx.moveTo(0, -this.height / 2);
      ctx.lineTo(-this.width / 4, -this.height / 4);
      ctx.lineTo(-this.width / 2, this.height / 4);
      ctx.lineTo(-this.width / 3, this.height / 2);
      ctx.lineTo(0, this.height / 2.5);
      ctx.lineTo(this.width / 3, this.height / 2);
      ctx.lineTo(this.width / 2, this.height / 4);
      ctx.lineTo(this.width / 4, -this.height / 4);
      ctx.closePath();
      ctx.fill();

      ctx.globalAlpha = 0.15;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.shadowBlur = 10;
      ctx.setLineDash([3, 6]);
      ctx.lineDashOffset = time * 40 + i * 10;
      ctx.beginPath();
      ctx.moveTo(0, -this.height / 2 - 6);
      ctx.lineTo(0, this.height / 2 + 6);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.restore();
    }
  }

  getBounds() {
    return {
      x: this.x - this.width / 2 * 0.6,
      y: this.y - this.height / 2 * 0.6,
      width: this.width * 0.6,
      height: this.height * 0.6,
    };
  }

  getMagnetRange() {
    return this.magnet ? 150 : 60;
  }
}
