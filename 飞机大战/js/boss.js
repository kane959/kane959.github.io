class Boss {
  constructor() {
    this.active = false;
    this.name = '核心意识';
    this.phase = 1;
    this.totalPhases = 4;
    this.x = CONFIG.GAME_WIDTH / 2;
    this.y = -100;
    this.targetY = 120;
    this.width = 120;
    this.height = 100;
    this.hp = 500;
    this.maxHp = 500;
    this.speed = 1;
    this.color = '#ff3366';
    this.glowColor = 'rgba(255, 51, 102, 0.8)';

    this.phaseTimer = 0;
    this.attackTimer = 0;
    this.currentAttack = 0;
    this.moveDirection = 1;
    this.moveTimer = 0;

    this.entering = true;
    this.enterProgress = 0;

    this.spiralAngle = 0;
    this.patternTimer = 0;
    this.summonTimer = 0;

    this.damageFlash = 0;
    this.rotation = 0;

    this.shield = 0;
    this.maxShield = 0;
    this.shieldBroken = false;
    this.shieldBreakTimer = 0;
    this.shieldRegenTimer = 0;
  }

  init(difficulty = 1) {
    this.active = true;
    this.phase = 1;
    this.x = CONFIG.GAME_WIDTH / 2;
    this.y = -100;
    this.targetY = 120;
    this.maxHp = 500 * difficulty;
    this.hp = this.maxHp;
    this.speed = 1.5;
    this.phaseTimer = 0;
    this.attackTimer = 0;
    this.currentAttack = 0;
    this.moveDirection = 1;
    this.moveTimer = 0;
    this.entering = true;
    this.enterProgress = 0;
    this.spiralAngle = 0;
    this.patternTimer = 0;
    this.summonTimer = 0;
    this.damageFlash = 0;
    this.rotation = 0;

    this.maxShield = 150 * difficulty;
    this.shield = this.maxShield;
    this.shieldBroken = false;
    this.shieldBreakTimer = 0;
    this.shieldRegenTimer = 0;
  }

  update(dt, player, bulletManager, particleSystem, enemyManager) {
    if (!this.active) return;

    if (this.damageFlash > 0) {
      this.damageFlash -= dt;
    }

    if (this.entering) {
      this.enterProgress += dt * 0.5;
      this.y = Utils.lerp(-100, this.targetY, Utils.easeOutElastic(this.enterProgress));
      if (this.enterProgress >= 1) {
        this.entering = false;
        this.enterProgress = 1;
      }
      return;
    }

    this.phaseTimer += dt;
    this.attackTimer += dt;
    this.patternTimer += dt;
    this.summonTimer += dt;
    this.moveTimer += dt;

    if (this.shieldBreakTimer > 0) {
      this.shieldBreakTimer -= dt;
      if (this.shieldBreakTimer <= 0) {
        this.shieldBroken = false;
        this.shield = this.maxShield * 0.5;
      }
      this.rotation = Math.sin(this.phaseTimer * 10) * 0.1;
      return;
    }

    if (this.shieldBroken) {
      this.shieldRegenTimer += dt;
      if (this.shieldRegenTimer >= 8) {
        this.shieldBroken = false;
        this.shield = this.maxShield * 0.5;
        this.shieldRegenTimer = 0;
      }
    } else if (this.shield < this.maxShield) {
      this.shield = Math.min(this.maxShield, this.shield + this.maxShield * 0.1 * dt);
    }

    this.moveX(dt);
    this.executeAttacks(dt, player, bulletManager, particleSystem);
    this.summonEnemies(dt, enemyManager);

    const phaseThresholds = [0.75, 0.5, 0.25, 0];
    const hpPercent = this.hp / this.maxHp;

    for (let i = this.totalPhases - 1; i >= 0; i--) {
      if (hpPercent <= phaseThresholds[i] && this.phase <= i + 1) {
        this.phase = i + 2;
        this.onPhaseChange(particleSystem);
        break;
      }
    }

    this.rotation = Math.sin(this.phaseTimer * 0.5) * 0.05;
  }

  moveX(dt) {
    const moveSpeed = this.speed * (1 + (this.phase - 1) * 0.3);
    this.x += this.moveDirection * moveSpeed * dt * 60;

    if (this.x < this.width / 2 + 20) {
      this.x = this.width / 2 + 20;
      this.moveDirection = 1;
    } else if (this.x > CONFIG.GAME_WIDTH - this.width / 2 - 20) {
      this.x = CONFIG.GAME_WIDTH - this.width / 2 - 20;
      this.moveDirection = -1;
    }
  }

  executeAttacks(dt, player, bulletManager, particleSystem) {
    const attackInterval = this.getAttackInterval();

    if (this.attackTimer >= attackInterval) {
      this.attackTimer = 0;
      this.currentAttack = (this.currentAttack + 1) % this.getAttackCount();
      this.fireAttack(player, bulletManager);
    }

    if (this.phase >= 2) {
      this.spiralAngle += dt * 2;
      if (this.patternTimer >= 0.15) {
        this.patternTimer = 0;
        this.fireSpiral(bulletManager);
      }
    }
  }

  getAttackInterval() {
    const intervals = [2000, 1500, 1200, 800];
    return intervals[this.phase - 1] || 2000;
  }

  getAttackCount() {
    return Math.min(this.phase + 1, 4);
  }

  fireAttack(player, bulletManager) {
    const attackIndex = this.currentAttack % this.getAttackCount();

    switch (attackIndex) {
      case 0:
        this.fireCircle(bulletManager);
        break;
      case 1:
        this.fireFan(bulletManager, player);
        break;
      case 2:
        this.fireHoming(bulletManager, player);
        break;
      case 3:
        this.fireLaser(bulletManager, player);
        break;
    }
  }

  fireCircle(bulletManager) {
    const count = 16 + this.phase * 4;
    bulletManager.firePattern(this.x, this.y + this.height / 2, 'circle', {
      count,
      speed: 2.5 + this.phase * 0.5,
      spread: 360,
      startAngle: this.spiralAngle,
      color: '#ff00aa',
      glowColor: 'rgba(255, 0, 170, 0.8)',
      damage: 10,
    });
  }

  fireSpiral(bulletManager) {
    const arms = 3 + Math.floor(this.phase / 2);
    for (let i = 0; i < arms; i++) {
      const angle = this.spiralAngle + (i / arms) * Math.PI * 2;
      const speed = 2 + this.phase * 0.3;
      bulletManager.fire({
        x: this.x,
        y: this.y + this.height / 2,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        isPlayer: false,
        color: '#aa00ff',
        glowColor: 'rgba(170, 0, 255, 0.8)',
        damage: 8,
        width: 6,
        height: 6,
        type: 'big',
      });
    }
  }

  fireFan(bulletManager, player) {
    const dx = player.x - this.x;
    const dy = player.y - this.y;
    const angle = Math.atan2(dy, dx);

    const count = 7 + this.phase * 2;
    const spreadRad = Math.PI / 3;

    for (let i = 0; i < count; i++) {
      const a = angle - spreadRad / 2 + (i / (count - 1)) * spreadRad;
      const speed = 4 + this.phase * 0.5;
      bulletManager.fire({
        x: this.x,
        y: this.y + this.height / 2,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        isPlayer: false,
        color: '#ff6666',
        glowColor: 'rgba(255, 102, 102, 0.8)',
        damage: 10,
      });
    }
  }

  fireHoming(bulletManager, player) {
    const count = 2 + this.phase;
    for (let i = 0; i < count; i++) {
      const offsetX = (i - (count - 1) / 2) * 30;
      bulletManager.fire({
        x: this.x + offsetX,
        y: this.y + this.height / 2,
        vx: 0,
        vy: 2,
        isPlayer: false,
        color: '#ff0066',
        glowColor: 'rgba(255, 0, 102, 0.8)',
        damage: 15,
        width: 10,
        height: 10,
        type: 'big',
        homing: true,
        turnRate: 1.5 + this.phase * 0.3,
        life: 5,
      });
    }
  }

  fireLaser(bulletManager, player) {
    setTimeout(() => {
      if (!this.active) return;
      const laserCount = 1 + Math.floor(this.phase / 2);
      for (let i = 0; i < laserCount; i++) {
        const targetX = player.x + (i - (laserCount - 1) / 2) * 80;
        bulletManager.fire({
          x: targetX,
          y: this.y + this.height / 2,
          vx: 0,
          vy: 8,
          isPlayer: false,
          color: '#ff3366',
          glowColor: 'rgba(255, 51, 102, 0.9)',
          damage: 20,
          width: 12,
          height: 30,
          type: 'laser',
          life: 2,
        });
      }
    }, 500);
  }

  summonEnemies(dt, enemyManager) {
    if (this.phase >= 2 && this.summonTimer >= 5) {
      this.summonTimer = 0;
      const count = 2 + this.phase;
      for (let i = 0; i < count; i++) {
        const x = Utils.rand(50, CONFIG.GAME_WIDTH - 50);
        enemyManager.spawn('scout', x, -30 - i * 30);
      }
    }
  }

  onPhaseChange(particleSystem) {
    particleSystem.explosion(this.x, this.y, this.color, this.glowColor, 'large');
    particleSystem.ringShockwave(this.x, this.y, this.color, this.glowColor, 120);
    this.attackTimer = 0;
    this.patternTimer = 0;
    this.spiralAngle = 0;

    if (window.game && window.game.effects) {
      window.game.effects.shake(10, 400);
      window.game.effects.flash('#ffffff', 0.3, 0.3);
      window.game.effects.zoomTo(1.08, 0.15);
      setTimeout(() => {
        if (window.game && window.game.effects) {
          window.game.effects.zoomTo(1, 0.3);
        }
      }, 200);
    }

    if (window.game && window.game.glitch) {
      window.game.glitch.triggerScreenGlitch(500, 0.7);
    }

    if (window.game && window.game.ui) {
      const phaseNames = ['', '一', '二', '三', '四'];
      window.game.ui.showWarning();
      window.game.ui.addFloatingText(
        CONFIG.GAME_WIDTH / 2,
        CONFIG.GAME_HEIGHT / 2,
        `⚠ 第${phaseNames[this.phase]}阶段 ⚠`,
        '#ff3366',
        22
      );
      setTimeout(() => {
        if (window.game && window.game.ui) {
          window.game.ui.hideWarning();
        }
      }, 2000);
    }

    if (window.game && window.game.audio) {
      window.game.audio.playBossWarning();
    }
  }

  takeDamage(damage, particleSystem) {
    if (!this.active || this.entering) return false;

    let actualDamage = damage;

    if (!this.shieldBroken && this.shield > 0) {
      const shieldDamage = Math.min(this.shield, damage);
      this.shield -= shieldDamage;
      actualDamage = damage * 0.2;

      particleSystem.burst(this.x, this.y, 5, {
        minSpeed: 2, maxSpeed: 5, minSize: 2, maxSize: 4,
        minLife: 0.1, maxLife: 0.3,
        color: '#00f0ff', glowColor: 'rgba(0, 240, 255, 0.8)',
        shape: 'circle',
      });

      if (this.shield <= 0) {
        this.shieldBroken = true;
        this.shieldBreakTimer = 3;
        this.shieldRegenTimer = 0;
        particleSystem.explosion(this.x, this.y, '#00f0ff', 'rgba(0, 240, 255, 0.9)', 'large');
        if (window.game && window.game.effects) {
          window.game.effects.shake(8, 300);
        }
      }
    }

    this.hp -= actualDamage;
    this.damageFlash = 0.1;

    if (this.hp <= 0) {
      this.hp = 0;
      this.active = false;
      return true;
    }
    return false;
  }

  draw(ctx) {
    if (!this.active) return;

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.rotation);

    if (this.damageFlash > 0) {
      ctx.globalAlpha = 0.7;
    }

    const w = this.width;
    const h = this.height;
    const time = this.phaseTimer;
    const bodyColor = this.damageFlash > 0 ? '#ffffff' : this.color;
    const phaseColors = CONFIG.BOSS_COLORS[`phase${Math.min(this.phase, 4)}`] || CONFIG.BOSS_COLORS.phase1;

    // Layer 1: Outer shell glow aura
    ctx.shadowColor = this.glowColor;
    ctx.shadowBlur = 35;
    ctx.globalAlpha = 0.15 + Math.sin(time * 2) * 0.05;
    ctx.fillStyle = bodyColor;
    ctx.beginPath();
    ctx.moveTo(0, -h / 2 - 8);
    ctx.lineTo(-w / 3, -h / 4 - 4);
    ctx.lineTo(-w / 2, 0);
    ctx.lineTo(-w / 2.5, h / 3);
    ctx.lineTo(-w / 4, h / 2 + 4);
    ctx.lineTo(0, h / 3 + 4);
    ctx.lineTo(w / 4, h / 2 + 4);
    ctx.lineTo(w / 2.5, h / 3);
    ctx.lineTo(w / 2, 0);
    ctx.lineTo(w / 3, -h / 4 - 4);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;

    // Layer 2: Main body with gradient
    const outerPoints = [
      { x: 0, y: -h / 2 },
      { x: -w / 3, y: -h / 4 },
      { x: -w / 2, y: 0 },
      { x: -w / 2.5, y: h / 3 },
      { x: -w / 4, y: h / 2 },
      { x: 0, y: h / 3 },
      { x: w / 4, y: h / 2 },
      { x: w / 2.5, y: h / 3 },
      { x: w / 2, y: 0 },
      { x: w / 3, y: -h / 4 },
    ];
    Neon.drawGradientPolygon(ctx, outerPoints, '#ffffff', phaseColors.bodyDark);
    Neon.drawMetallicHighlight(ctx, outerPoints, '#ffffff', 0.3);

    // Layer 3: Inner skeleton
    const innerPoints = [
      { x: 0, y: -h / 3 },
      { x: -w / 4, y: -h / 6 },
      { x: -w / 5, y: h / 4 },
      { x: 0, y: h / 5 },
      { x: w / 5, y: h / 4 },
      { x: w / 4, y: -h / 6 },
    ];
    Neon.drawPanelLines(ctx, innerPoints, 3, Utils.hexToRgba(bodyColor, 0.5), 0.4);

    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(15, 5, 25, 0.9)';
    ctx.beginPath();
    ctx.moveTo(innerPoints[0].x, innerPoints[0].y);
    for (let i = 1; i < innerPoints.length; i++) {
      ctx.lineTo(innerPoints[i].x, innerPoints[i].y);
    }
    ctx.closePath();
    ctx.fill();

    // Energy core
    const coreColor = phaseColors.core;
    const corePulse = 12 + Math.sin(time * 3) * 2;
    ctx.shadowColor = coreColor;
    ctx.shadowBlur = 35;
    ctx.fillStyle = coreColor;
    ctx.beginPath();
    ctx.arc(0, 0, corePulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowBlur = 15;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, Math.PI * 2);
    ctx.fill();

    // Phase 2+: Orbiting energy points with tethers
    if (this.phase >= 2) {
      ctx.save();
      ctx.rotate(time * 2);
      const orbitColor = phaseColors.orbit || '#ffee00';
      const orbitGlow = Utils.hexToRgba(orbitColor, 0.8);

      for (let i = 0; i < 6; i++) {
        const angle = (i / 6) * Math.PI * 2;
        const ox = Math.cos(angle) * 35;
        const oy = Math.sin(angle) * 35;

        // Energy tether line
        ctx.globalAlpha = 0.3 + Math.sin(time * 4 + i) * 0.15;
        ctx.strokeStyle = orbitColor;
        ctx.lineWidth = 1;
        ctx.shadowColor = orbitGlow;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(ox, oy);
        ctx.stroke();

        // Orbiting point
        ctx.globalAlpha = 0.7 + Math.sin(time * 5 + i) * 0.3;
        ctx.fillStyle = orbitColor;
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(ox, oy, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.restore();
    }

    // Phase 4: Double arc vortex with particles
    if (this.phase >= 4) {
      const arcColor = phaseColors.arc || '#ff00aa';

      // First arc
      ctx.save();
      ctx.rotate(-time * 3);
      ctx.strokeStyle = arcColor;
      ctx.lineWidth = 3;
      ctx.shadowColor = Utils.hexToRgba(arcColor, 0.8);
      ctx.shadowBlur = 20;
      ctx.beginPath();
      ctx.arc(0, 0, 50, 0, Math.PI * 1.5);
      ctx.stroke();
      ctx.restore();

      // Second reverse arc
      ctx.save();
      ctx.rotate(time * 2.5);
      ctx.globalAlpha = 0.6;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.shadowColor = Utils.hexToRgba(arcColor, 0.6);
      ctx.shadowBlur = 12;
      ctx.setLineDash([4, 6]);
      ctx.lineDashOffset = time * 40;
      ctx.beginPath();
      ctx.arc(0, 0, 54, Math.PI * 0.5, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
      ctx.restore();

      // Arc particles
      for (let i = 0; i < 8; i++) {
        const angle = -time * 3 + (i / 8) * Math.PI * 1.5;
        const r = 50;
        ctx.globalAlpha = 0.4 + Math.sin(time * 6 + i) * 0.3;
        ctx.fillStyle = arcColor;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(Math.cos(angle) * r, Math.sin(angle) * r, 2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    ctx.restore();

    if (!this.shieldBroken && this.shield > 0) {
      this.drawShield(ctx);
    }

    if (this.shieldBreakTimer > 0) {
      this.drawShieldBreak(ctx);
    }
  }

  drawShieldBreak(ctx) {
    const time = this.phaseTimer;
    ctx.save();
    ctx.globalAlpha = 0.3 + Math.sin(time * 20) * 0.2;
    ctx.strokeStyle = '#ff0000';
    ctx.lineWidth = 2;
    ctx.shadowColor = '#ff0000';
    ctx.shadowBlur = 20;

    // Cracked circle
    const radius = this.width * 0.6;
    ctx.beginPath();
    ctx.arc(this.x, this.y, radius, 0, Math.PI * 2);
    ctx.stroke();

    // Crack lines
    ctx.globalAlpha = 0.4 + Math.sin(time * 15) * 0.2;
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2 + Math.sin(time * 10 + i) * 0.3;
      const innerR = radius * 0.3;
      const outerR = radius * (0.7 + Math.random() * 0.3);
      ctx.beginPath();
      ctx.moveTo(
        this.x + Math.cos(angle) * innerR,
        this.y + Math.sin(angle) * innerR
      );
      ctx.lineTo(
        this.x + Math.cos(angle + 0.2) * outerR,
        this.y + Math.sin(angle + 0.2) * outerR
      );
      ctx.stroke();
    }

    ctx.restore();
  }

  drawShield(ctx) {
    const shieldRatio = this.shield / this.maxShield;
    const radius = this.width * 0.6 + Math.sin(this.phaseTimer * 3) * 3;
    const alpha = 0.2 + shieldRatio * 0.3;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = '#00f0ff';
    ctx.lineWidth = 2 + (1 - shieldRatio) * 2;
    ctx.shadowColor = 'rgba(0, 240, 255, 0.8)';
    ctx.shadowBlur = 20;

    ctx.beginPath();
    ctx.arc(this.x, this.y, radius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.globalAlpha = alpha * 0.4;
    ctx.fillStyle = '#00f0ff';
    ctx.beginPath();
    ctx.arc(this.x, this.y, radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  getBounds() {
    return {
      x: this.x - this.width / 2 * 0.7,
      y: this.y - this.height / 2 * 0.7,
      width: this.width * 0.7,
      height: this.height * 0.7,
    };
  }

  getHpPercent() {
    return this.hp / this.maxHp;
  }
}
