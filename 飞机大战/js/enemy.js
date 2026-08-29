class Enemy {
  constructor() {
    this.active = false;
    this.type = 'scout';
    this.config = null;
    this.x = 0;
    this.y = 0;
    this.width = 30;
    this.height = 30;
    this.hp = 20;
    this.maxHp = 20;
    this.speed = 2;
    this.fireRate = 2000;
    this.fireTimer = 0;
    this.pattern = 'straight';
    this.bulletPattern = 'normal';
    this.score = 10;
    this.coins = 1;
    this.color = '#ff6666';
    this.glowColor = 'rgba(255, 102, 102, 0.8)';
    this.hasShield = false;
    this.shieldHp = 0;
    this.maxShieldHp = 0;
    this.phase = 0;

    this.startX = 0;
    this.startY = 0;
    this.lifeTime = 0;
    this.waveOffset = 0;
    this.tiltAngle = 0;
    this.targetX = 0;
    this.movePhase = 0;
    this.healTargets = [];
    this.healFlash = 0;
    this.knockbackX = 0;
    this.knockbackY = 0;
    this.knockbackTimer = 0;
  }

  init(type, x, y) {
    this.type = type;
    this.config = CONFIG.ENEMY_TYPES[type];
    if (!this.config) {
      this.config = CONFIG.ENEMY_TYPES.scout;
    }

    this.active = true;
    this.x = x;
    this.y = y;
    this.startX = x;
    this.startY = y;
    this.width = this.config.width;
    this.height = this.config.height;
    this.hp = this.config.hp;
    this.maxHp = this.config.hp;
    this.speed = this.config.speed;
    this.fireRate = this.config.fireRate;
    this.fireTimer = Utils.rand(500, this.fireRate);
    this.pattern = this.config.pattern;
    this.bulletPattern = this.config.bulletPattern || 'normal';
    this.score = this.config.score;
    this.coins = this.config.coins;
    this.color = this.config.color;
    this.glowColor = Utils.hexToRgba(this.config.color, 0.8);
    this.hasShield = !!this.config.shieldHp;
    this.shieldHp = this.config.shieldHp || 0;
    this.maxShieldHp = this.config.shieldHp || 0;
    this.lifeTime = 0;
    this.waveOffset = Math.random() * Math.PI * 2;
    this.movePhase = 0;
    this.targetX = x;
  }

  update(dt, player, bulletManager, particleSystem, allEnemies = []) {
    if (!this.active) return;

    this.lifeTime += dt;
    this.movePhase += dt;

    switch (this.pattern) {
      case 'straight':
        this.y += this.speed * dt * 60;
        break;
      case 'chase':
        const dx = player.x - this.x;
        const distX = Math.abs(dx);
        if (distX > 2) {
          const dir = Math.sign(dx);
          this.x += dir * this.speed * 0.5 * dt * 60;
          this.tiltAngle = Utils.lerp(this.tiltAngle, dir * 0.2, 0.1);
        }
        this.y += this.speed * dt * 60;
        break;
      case 'wave':
        this.x = this.startX + Math.sin(this.lifeTime * 3 + this.waveOffset) * 60;
        this.y += this.speed * dt * 60;
        this.tiltAngle = Math.cos(this.lifeTime * 3 + this.waveOffset) * 0.3;
        break;
      case 'mixed':
        if (this.lifeTime < 2) {
          this.y += this.speed * dt * 60;
        } else {
          this.y += this.speed * 0.5 * dt * 60;
          const dx = player.x - this.x;
          if (Math.abs(dx) > 5) {
            this.x += Math.sign(dx) * this.speed * 0.8 * dt * 60;
          }
        }
        break;
      case 'kamikaze':
        this.updateKamikaze(dt, player);
        break;
      case 'healer':
        this.updateHealer(dt, player, allEnemies);
        break;
      case 'sniper':
        this.updateSniper(dt, player);
        break;
      case 'turret':
        this.updateTurret(dt, player);
        break;
      default:
        this.y += this.speed * dt * 60;
    }

    if (this.knockbackTimer > 0) {
      this.knockbackTimer -= dt;
      const t = this.knockbackTimer / 0.12;
      this.x += this.knockbackX * t * dt * 60;
      this.y += this.knockbackY * t * dt * 60;
    }

    this.x = Utils.clamp(this.x, this.width / 2, CONFIG.GAME_WIDTH - this.width / 2);

    this.fireTimer -= dt * 1000;
    if (this.fireTimer <= 0 && this.y > 0 && this.y < CONFIG.GAME_HEIGHT - 100) {
      this.fireTimer = this.fireRate + Utils.rand(-200, 200);
      this.shoot(player, bulletManager);
    }

    if (this.y > CONFIG.GAME_HEIGHT + 50 || this.y < -200) {
      this.active = false;
    }

    if (this.pattern === 'kamikaze' && this.active) {
      const bounds = this.getBounds();
      const playerBounds = player.getBounds();
      if (Utils.rectCollide(bounds, playerBounds)) {
        player.takeDamage(this.config.explosionDamage || 30, particleSystem);
        this.hp = 0;
        this.active = false;
        particleSystem.explosion(this.x, this.y, this.color, this.glowColor, 'medium');
      }
    }
  }

  updateKamikaze(dt, player) {
    const dx = player.x - this.x;
    const dy = player.y - this.y;
    const dist = Math.sqrt(dx * dx + dy * dy);

    if (dist > 5) {
      this.x += (dx / dist) * this.speed * dt * 60;
      this.y += (dy / dist) * this.speed * dt * 60;
    }

    const angle = Math.atan2(dy, dx) - Math.PI / 2;
    this.tiltAngle = Utils.lerp(this.tiltAngle, angle, 0.2);
  }

  updateHealer(dt, player, allEnemies) {
    this.y += this.speed * dt * 60;

    this.healTargets = [];
    this.healFlash = 0;

    for (const enemy of allEnemies) {
      if (enemy === this || !enemy.active) continue;
      const dx = enemy.x - this.x;
      const dy = enemy.y - this.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < 120 && enemy.hp < enemy.maxHp) {
        enemy.hp = Math.min(enemy.maxHp, enemy.hp + (this.config.healAmount || 15) * dt);
        this.healTargets.push(enemy);
        this.healFlash = 0.3;
      }
    }
  }

  updateSniper(dt, player) {
    if (this.lifeTime < 1.5) {
      this.y += this.speed * dt * 60;
    } else {
      const dx = player.x - this.x;
      this.x += Math.sign(dx) * this.speed * 0.3 * dt * 60;
      this.tiltAngle = Utils.lerp(this.tiltAngle, Math.sign(dx) * 0.1, 0.05);
    }
  }

  updateTurret(dt, player) {
    this.y += this.speed * dt * 60;
    this.tiltAngle = Math.sin(this.lifeTime * 2) * 0.2;
  }

  shoot(player, bulletManager) {
    switch (this.bulletPattern) {
      case 'spread':
        bulletManager.firePattern(this.x, this.y + this.height / 2, 'fan', {
          count: 5,
          speed: 3,
          angle: 60,
          direction: 'down',
          color: '#ff00aa',
          glowColor: 'rgba(255, 0, 170, 0.8)',
          damage: 8,
        });
        break;
      case 'homing':
        bulletManager.fire({
          x: this.x,
          y: this.y + this.height / 2,
          vx: 0,
          vy: 3,
          isPlayer: false,
          color: '#ff00aa',
          glowColor: 'rgba(255, 0, 170, 0.8)',
          damage: 10,
          width: 8,
          height: 8,
          type: 'big',
          homing: true,
          turnRate: 2,
          life: 4,
        });
        break;
      case 'sniperShot':
        {
          const dx = player.x - this.x;
          const dy = player.y - this.y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          const speed = 8;
          bulletManager.fire({
            x: this.x,
            y: this.y + this.height / 2,
            vx: (dx / dist) * speed,
            vy: (dy / dist) * speed,
            isPlayer: false,
            color: '#ff66cc',
            glowColor: 'rgba(255, 102, 204, 0.9)',
            damage: 20,
            width: 6,
            height: 14,
            type: 'laser',
            life: 5,
          });
        }
        break;
      case 'circleBurst':
        bulletManager.firePattern(this.x, this.y + this.height / 2, 'circle', {
          count: 16,
          speed: 2.5,
          color: '#cc00ff',
          glowColor: 'rgba(204, 0, 255, 0.8)',
          damage: 10,
          width: 6,
          height: 6,
        });
        break;
      case 'double':
        bulletManager.fire({
          x: this.x - 10,
          y: this.y + this.height / 2,
          vx: 0,
          vy: 5,
          isPlayer: false,
          color: this.color,
          glowColor: this.glowColor,
          damage: 10,
        });
        bulletManager.fire({
          x: this.x + 10,
          y: this.y + this.height / 2,
          vx: 0,
          vy: 5,
          isPlayer: false,
          color: this.color,
          glowColor: this.glowColor,
          damage: 10,
        });
        break;
      default:
        bulletManager.fire({
          x: this.x,
          y: this.y + this.height / 2,
          vx: 0,
          vy: 5,
          isPlayer: false,
          color: this.color,
          glowColor: this.glowColor,
          damage: 10,
        });
    }
  }

  takeDamage(damage, particleSystem) {
    if (this.hasShield && this.shieldHp > 0) {
      this.shieldHp -= damage;
      if (this.shieldHp <= 0) {
        this.shieldHp = 0;
        particleSystem.burst(this.x, this.y, 15, {
          minSpeed: 2, maxSpeed: 5, minSize: 3, maxSize: 5,
          minLife: 0.3, maxLife: 0.5,
          color: '#00aaff', glowColor: 'rgba(0, 170, 255, 0.8)',
        });
      }
      return false;
    }

    this.hp -= damage;
    this.knockbackTimer = 0.12;
    this.knockbackX = (Math.random() - 0.5) * 12;
    this.knockbackY = (Math.random() - 0.5) * 8 - 4;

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
    ctx.rotate(Math.PI);
    ctx.rotate(this.tiltAngle * -1);

    ctx.shadowColor = this.glowColor;
    ctx.shadowBlur = 12;

    this.drawBody(ctx);

    ctx.restore();

    if (this.healTargets && this.healTargets.length > 0) {
      this.drawHealBeam(ctx);
    }

    if (this.hasShield && this.shieldHp > 0) {
      this.drawShield(ctx);
    }

    if (this.hp < this.maxHp && this.type !== 'scout') {
      this.drawHpBar(ctx);
    }
  }

  drawBody(ctx) {
    const w = this.width;
    const h = this.height;
    const time = Date.now() / 1000;

    switch (this.type) {
      case 'scout':
        this.drawScoutEnhanced(ctx, w, h, time);
        break;
      case 'fighter':
        this.drawFighterEnhanced(ctx, w, h, time);
        break;
      case 'bomber':
        this.drawBomberEnhanced(ctx, w, h, time);
        break;
      case 'interceptor':
        this.drawInterceptorEnhanced(ctx, w, h, time);
        break;
      case 'shield':
        this.drawShieldEnemyEnhanced(ctx, w, h, time);
        break;
      case 'elite':
        this.drawEliteEnhanced(ctx, w, h, time);
        break;
      case 'kamikaze':
        this.drawKamikazeEnhanced(ctx, w, h, time);
        break;
      case 'healer':
        this.drawHealerEnhanced(ctx, w, h, time);
        break;
      case 'sniper':
        this.drawSniperEnhanced(ctx, w, h, time);
        break;
      case 'turret':
        this.drawTurretEnhanced(ctx, w, h, time);
        break;
      default:
        ctx.fillStyle = this.color;
        ctx.fillRect(-w / 2, -h / 2, w, h);
    }
  }

  drawScoutEnhanced(ctx, w, h, time) {
    const points = [
      { x: 0, y: -h / 2 },
      { x: -w / 2, y: h / 3 },
      { x: -w / 4, y: h / 2 },
      { x: w / 4, y: h / 2 },
      { x: w / 2, y: h / 3 },
    ];
    const darkColor = Utils.hexToRgba(this.color, 0.4);
    Neon.drawGradientPolygon(ctx, points, '#ffffff', darkColor);
    Neon.drawMetallicHighlight(ctx, points, '#ffffff', 0.2);

    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(20, 10, 20, 0.85)';
    ctx.beginPath();
    ctx.moveTo(0, -h / 3);
    ctx.lineTo(-w / 5, h / 5);
    ctx.lineTo(w / 5, h / 5);
    ctx.closePath();
    ctx.fill();

    ctx.shadowColor = this.glowColor;
    ctx.shadowBlur = 6;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, -h / 6, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowBlur = 4;
    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.arc(-w / 6, h / 3, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(w / 6, h / 3, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  drawFighterEnhanced(ctx, w, h, time) {
    const points = [
      { x: 0, y: -h / 2 },
      { x: -w / 2, y: 0 },
      { x: -w / 3, y: h / 2 },
      { x: 0, y: h / 3 },
      { x: w / 3, y: h / 2 },
      { x: w / 2, y: 0 },
    ];
    const darkColor = Utils.hexToRgba(this.color, 0.35);
    Neon.drawGradientPolygon(ctx, points, '#ffffff', darkColor);
    Neon.drawMetallicHighlight(ctx, points, '#ffffff', 0.25);

    ctx.shadowBlur = 0;
    ctx.strokeStyle = Utils.hexToRgba(this.color, 0.5);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-w / 4, -h / 6);
    ctx.lineTo(-w / 4, h / 3);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(w / 4, -h / 6);
    ctx.lineTo(w / 4, h / 3);
    ctx.stroke();

    ctx.fillStyle = 'rgba(20, 10, 25, 0.85)';
    ctx.beginPath();
    ctx.arc(0, 0, w / 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowColor = this.glowColor;
    ctx.shadowBlur = 8;
    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.arc(-w / 4, h / 3, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(w / 4, h / 3, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  drawBomberEnhanced(ctx, w, h, time) {
    const points = [
      { x: 0, y: -h / 2 },
      { x: -w / 2, y: -h / 4 },
      { x: -w / 2.5, y: h / 2 },
      { x: w / 2.5, y: h / 2 },
      { x: w / 2, y: -h / 4 },
    ];
    const darkColor = Utils.hexToRgba(this.color, 0.3);
    Neon.drawGradientPolygon(ctx, points, '#ffffff', darkColor);
    Neon.drawMetallicHighlight(ctx, points, '#ffffff', 0.2);

    const innerPoints = [
      { x: -w / 4, y: -h / 4 },
      { x: w / 4, y: -h / 4 },
      { x: w / 4, y: h / 3 },
      { x: -w / 4, y: h / 3 },
    ];
    Neon.drawPanelLines(ctx, innerPoints, 2, Utils.hexToRgba(this.color, 0.5), 0.35);

    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(20, 10, 20, 0.7)';
    ctx.fillRect(-w / 4, -h / 4, w / 2, h / 3);

    ctx.shadowColor = this.glowColor;
    ctx.shadowBlur = 10;
    ctx.fillStyle = this.color;
    ctx.fillRect(-w / 4, h / 3, 5, 8);
    ctx.fillRect(w / 4 - 5, h / 3, 5, 8);

    ctx.shadowBlur = 6;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, -w / 4, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  drawInterceptorEnhanced(ctx, w, h, time) {
    const points = [
      { x: 0, y: -h / 2 },
      { x: -w / 2, y: h / 4 },
      { x: -w / 3, y: h / 2 },
      { x: w / 3, y: h / 2 },
      { x: w / 2, y: h / 4 },
    ];
    const darkColor = Utils.hexToRgba(this.color, 0.35);
    Neon.drawGradientPolygon(ctx, points, '#ffffff', darkColor);
    Neon.drawMetallicHighlight(ctx, points, '#ffffff', 0.3);

    ctx.shadowBlur = 0;
    ctx.strokeStyle = Utils.hexToRgba(this.color, 0.4);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-w / 3, -h / 6);
    ctx.lineTo(-w / 2 - 4, h / 4);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(w / 3, -h / 6);
    ctx.lineTo(w / 2 + 4, h / 4);
    ctx.stroke();

    ctx.shadowColor = this.glowColor;
    ctx.shadowBlur = 8;
    ctx.fillStyle = CONFIG.COLORS.NEON_YELLOW;
    ctx.beginPath();
    ctx.arc(0, -h / 6, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.shadowBlur = 4;
    ctx.beginPath();
    ctx.arc(0, -h / 6, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  drawShieldEnemyEnhanced(ctx, w, h, time) {
    const points = [
      { x: 0, y: -h / 2 },
      { x: -w / 2.5, y: -h / 4 },
      { x: -w / 2.5, y: h / 4 },
      { x: 0, y: h / 2 },
      { x: w / 2.5, y: h / 4 },
      { x: w / 2.5, y: -h / 4 },
    ];
    const darkColor = '#004466';
    Neon.drawGradientPolygon(ctx, points, '#88ccff', darkColor);
    Neon.drawMetallicHighlight(ctx, points, '#ffffff', 0.2);

    ctx.shadowBlur = 0;
    ctx.strokeStyle = Utils.hexToRgba('#00aaff', 0.5);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2 - Math.PI / 2;
      const r = w * 0.35;
      const px = Math.cos(angle) * r;
      const py = Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();

    ctx.shadowColor = this.glowColor;
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, w / 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = `${w / 4}px Arial`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#00aaff';
    ctx.shadowBlur = 6;
    ctx.fillText('⛨', 0, 0);
  }

  drawEliteEnhanced(ctx, w, h, time) {
    const points = [
      { x: 0, y: -h / 2 },
      { x: -w / 3, y: -h / 3 },
      { x: -w / 2, y: 0 },
      { x: -w / 3, y: h / 2 },
      { x: 0, y: h / 3 },
      { x: w / 3, y: h / 2 },
      { x: w / 2, y: 0 },
      { x: w / 3, y: -h / 3 },
    ];
    const darkColor = '#330066';
    Neon.drawGradientPolygon(ctx, points, '#cc88ff', darkColor);
    Neon.drawMetallicHighlight(ctx, points, '#ffffff', 0.3);

    Neon.drawEnergyRing(ctx, 0, 0, w * 0.35, time, this.color, this.glowColor, 6);

    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(15, 5, 30, 0.85)';
    ctx.beginPath();
    ctx.arc(0, 0, w / 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowColor = this.glowColor;
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, w / 6, 0, Math.PI * 2);
    ctx.fill();

    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2;
      const r = w * 0.42;
      const sparkAlpha = 0.4 + Math.sin(time * 5 + i * 0.8) * 0.3;
      ctx.globalAlpha = sparkAlpha;
      ctx.fillStyle = this.color;
      ctx.shadowBlur = 6;
      ctx.beginPath();
      ctx.arc(Math.cos(angle) * r, Math.sin(angle) * r, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  drawKamikazeEnhanced(ctx, w, h, time) {
    const flicker = 0.7 + Math.sin(time * 15) * 0.3;
    const points = [
      { x: 0, y: -h / 2 },
      { x: -w / 2.5, y: 0 },
      { x: -w / 3, y: h / 2 },
      { x: w / 3, y: h / 2 },
      { x: w / 2.5, y: 0 },
    ];
    const darkColor = '#660000';
    Neon.drawGradientPolygon(ctx, points, '#ff6644', darkColor);

    ctx.shadowBlur = 0;
    ctx.strokeStyle = CONFIG.COLORS.NEON_YELLOW;
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.6 * flicker;
    ctx.beginPath();
    ctx.moveTo(-w / 3, -h / 6);
    ctx.lineTo(w / 3, h / 6);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(w / 3, -h / 6);
    ctx.lineTo(-w / 3, h / 6);
    ctx.stroke();
    ctx.globalAlpha = 1;

    ctx.shadowColor = this.glowColor;
    ctx.shadowBlur = 12 * flicker;
    ctx.fillStyle = CONFIG.COLORS.NEON_YELLOW;
    ctx.beginPath();
    ctx.arc(0, 0, w / 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.shadowBlur = 5;
    ctx.beginPath();
    ctx.arc(0, 0, w / 8, 0, Math.PI * 2);
    ctx.fill();
  }

  drawHealerEnhanced(ctx, w, h, time) {
    const pulse = 0.6 + Math.sin(time * 5) * 0.4;
    const points = [
      { x: 0, y: -h / 2 },
      { x: -w / 2, y: -h / 6 },
      { x: -w / 3, y: h / 2 },
      { x: w / 3, y: h / 2 },
      { x: w / 2, y: -h / 6 },
    ];
    const darkColor = '#004422';
    Neon.drawGradientPolygon(ctx, points, '#88ffaa', darkColor);
    Neon.drawMetallicHighlight(ctx, points, '#ffffff', 0.2);

    ctx.shadowBlur = 0;
    ctx.globalAlpha = 0.5 * pulse;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.shadowColor = this.glowColor;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.moveTo(-w / 6, 0);
    ctx.lineTo(w / 6, 0);
    ctx.moveTo(0, -w / 6);
    ctx.lineTo(0, w / 6);
    ctx.stroke();
    ctx.globalAlpha = 1;

    ctx.shadowColor = this.glowColor;
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(0, -h / 6, w / 6, h / 8, 0, 0, Math.PI * 2);
    ctx.fill();

    for (let i = 0; i < 3; i++) {
      const angle = time * 3 + (i / 3) * Math.PI * 2;
      const r = w * 0.4;
      ctx.globalAlpha = 0.3 + Math.sin(time * 4 + i) * 0.2;
      ctx.fillStyle = this.color;
      ctx.shadowBlur = 6;
      ctx.beginPath();
      ctx.arc(Math.cos(angle) * r, Math.sin(angle) * r, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  drawSniperEnhanced(ctx, w, h, time) {
    const points = [
      { x: 0, y: -h / 2 },
      { x: -w / 3, y: 0 },
      { x: -w / 4, y: h / 2 },
      { x: w / 4, y: h / 2 },
      { x: w / 3, y: 0 },
    ];
    const darkColor = '#440033';
    Neon.drawGradientPolygon(ctx, points, '#ff99cc', darkColor);
    Neon.drawMetallicHighlight(ctx, points, '#ffffff', 0.25);

    ctx.shadowBlur = 0;
    ctx.strokeStyle = Utils.hexToRgba(this.color, 0.6);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -h / 2 - 4);
    ctx.lineTo(0, -h / 2 - 14);
    ctx.stroke();

    ctx.shadowColor = this.glowColor;
    ctx.shadowBlur = 8;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(0, -h / 6, w / 6, h / 8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowBlur = 4;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 2]);
    ctx.lineDashOffset = time * 30;
    ctx.beginPath();
    ctx.arc(0, -h / 6, w / 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = CONFIG.COLORS.NEON_RED;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(0, -h / 2 - 14, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  drawTurretEnhanced(ctx, w, h, time) {
    const outerR = w / 2.5;
    const innerR = w / 5;

    const outerGradient = ctx.createRadialGradient(0, 0, innerR, 0, 0, outerR);
    outerGradient.addColorStop(0, '#ffffff');
    outerGradient.addColorStop(0.4, this.color);
    outerGradient.addColorStop(1, Utils.hexToRgba(this.color, 0.3));
    ctx.fillStyle = outerGradient;
    ctx.beginPath();
    ctx.arc(0, 0, outerR, 0, Math.PI * 2);
    ctx.fill();

    Neon.drawEnergyRing(ctx, 0, 0, outerR + 2, time, this.color, this.glowColor, 8);

    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(15, 5, 25, 0.9)';
    ctx.beginPath();
    ctx.arc(0, 0, innerR, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowColor = this.glowColor;
    ctx.shadowBlur = 12;
    ctx.fillStyle = this.color;
    for (let i = 0; i < 4; i++) {
      const angle = (i / 4) * Math.PI * 2 + time * 1.5;
      const or = outerR * 0.7;
      ctx.beginPath();
      ctx.arc(Math.cos(angle) * or, Math.sin(angle) * or, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.shadowBlur = 6;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, innerR / 2, 0, Math.PI * 2);
    ctx.fill();
  }

  drawHealBeam(ctx) {
    const time = Date.now() / 1000;

    ctx.save();
    for (const target of this.healTargets) {
      if (!target.active) continue;

      const dx = target.x - this.x;
      const dy = target.y - this.y;
      const dist = Math.sqrt(dx * dx + dy * dy);

      const pulse = 0.6 + Math.sin(time * 8 + dist * 0.05) * 0.4;
      const alpha = 0.3 + pulse * 0.4;

      ctx.globalAlpha = alpha;
      ctx.strokeStyle = '#00ff88';
      ctx.lineWidth = 2 + pulse;
      ctx.shadowColor = 'rgba(0, 255, 136, 0.9)';
      ctx.shadowBlur = 12 + pulse * 6;

      ctx.beginPath();
      ctx.moveTo(this.x, this.y);
      ctx.lineTo(target.x, target.y);
      ctx.stroke();

      ctx.globalAlpha = alpha * 0.6;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.shadowBlur = 4;
      ctx.setLineDash([4, 4]);
      ctx.lineDashOffset = time * 40;
      ctx.beginPath();
      ctx.moveTo(this.x, this.y);
      ctx.lineTo(target.x, target.y);
      ctx.stroke();
      ctx.setLineDash([]);

      const midX = (this.x + target.x) / 2;
      const midY = (this.y + target.y) / 2;
      ctx.globalAlpha = alpha * 0.8;
      ctx.fillStyle = '#00ff88';
      ctx.shadowBlur = 15;
      ctx.beginPath();
      ctx.arc(midX, midY, 3 + pulse * 2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  drawShield(ctx) {
    const radius = this.width * 0.8;
    const shieldAlpha = 0.3 + (this.shieldHp / this.maxShieldHp) * 0.3;

    ctx.save();
    ctx.globalAlpha = shieldAlpha;
    ctx.strokeStyle = '#00aaff';
    ctx.lineWidth = 2;
    ctx.shadowColor = 'rgba(0, 170, 255, 0.8)';
    ctx.shadowBlur = 15;

    ctx.beginPath();
    ctx.arc(this.x, this.y, radius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.globalAlpha = shieldAlpha * 0.5;
    ctx.fillStyle = '#00aaff';
    ctx.beginPath();
    ctx.arc(this.x, this.y, radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  drawHpBar(ctx) {
    const barWidth = this.width * 0.8;
    const barHeight = 4;
    const barX = this.x - barWidth / 2;
    const barY = this.y - this.height / 2 - 10;

    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.fillRect(barX, barY, barWidth, barHeight);

    const hpRatio = this.hp / this.maxHp;
    ctx.fillStyle = hpRatio > 0.3 ? '#00ff88' : '#ff3366';
    ctx.shadowColor = hpRatio > 0.3 ? 'rgba(0, 255, 136, 0.8)' : 'rgba(255, 51, 102, 0.8)';
    ctx.shadowBlur = 5;
    ctx.fillRect(barX, barY, barWidth * hpRatio, barHeight);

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

  getReward() {
    return {
      score: this.score,
      coins: this.coins,
    };
  }
}

class EnemyManager {
  constructor(maxEnemies = 80) {
    this.maxEnemies = maxEnemies;
    this.pool = [];
    this.enemies = [];
    this._activeCache = [];
    this._cacheDirty = true;

    for (let i = 0; i < maxEnemies; i++) {
      this.pool.push(new Enemy());
    }

    this.wave = 1;
    this.difficulty = 1;
  }

  reset() {
    for (const enemy of this.pool) {
      enemy.active = false;
    }
    this.enemies = [];
    this._activeCache = [];
    this._cacheDirty = true;
    this.wave = 1;
    this.difficulty = 1;
  }

  spawn(type, x, y) {
    let enemy = this.pool.find(e => !e.active);
    if (!enemy) {
      enemy = this.pool[0];
    }
    enemy.init(type, x, y);
    this.enemies.push(enemy);
    this._cacheDirty = true;
    return enemy;
  }

  update(dt, player, bulletManager, particleSystem) {
    const activeEnemies = this.getActiveEnemies();

    for (const enemy of this.pool) {
      if (enemy.active) {
        enemy.update(dt, player, bulletManager, particleSystem, activeEnemies);
      }
    }

    const prevCount = this.enemies.length;
    this.enemies = this.enemies.filter(e => e.active);
    if (this.enemies.length !== prevCount) {
      this._cacheDirty = true;
    }

    return null;
  }

  draw(ctx) {
    const active = this.getActiveEnemies();
    for (const enemy of active) {
      enemy.draw(ctx);
    }
  }

  getActiveEnemies() {
    if (this._cacheDirty) {
      this._activeCache = this.pool.filter(e => e.active);
      this._cacheDirty = false;
    }
    return this._activeCache;
  }

  getCount() {
    return this.getActiveEnemies().length;
  }

  getWave() {
    return this.wave;
  }

  clearAll(particleSystem) {
    for (const enemy of this.pool) {
      if (enemy.active) {
        enemy.active = false;
        particleSystem.explosion(enemy.x, enemy.y, enemy.color, enemy.glowColor, 'small');
      }
    }
    this.enemies = [];
    this._activeCache = [];
    this._cacheDirty = true;
  }
}
