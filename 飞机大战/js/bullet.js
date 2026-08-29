class Bullet {
  constructor() {
    this.active = false;
    this.x = 0;
    this.y = 0;
    this.vx = 0;
    this.vy = 0;
    this.width = 4;
    this.height = 12;
    this.damage = 10;
    this.isPlayer = true;
    this.color = '#00f0ff';
    this.glowColor = 'rgba(0, 240, 255, 0.8)';
    this.type = 'normal';
    this.piercing = false;
    this.pierceCount = 0;
    this.life = 3;
    this.homing = false;
    this.turnRate = 0;
    this.target = null;
    this.trail = false;
    this.trailPoints = [];
    this.rotation = 0;
  }

  init(options) {
    this.active = true;
    this.x = options.x || 0;
    this.y = options.y || 0;
    this.vx = options.vx || 0;
    this.vy = options.vy || -8;
    this.width = options.width || 4;
    this.height = options.height || 12;
    this.damage = options.damage || 10;
    this.isPlayer = options.isPlayer !== false;
    this.color = options.color || (this.isPlayer ? '#00f0ff' : '#ff3366');
    this.glowColor = options.glowColor || (this.isPlayer ? 'rgba(0, 240, 255, 0.8)' : 'rgba(255, 51, 102, 0.8)');
    this.type = options.type || 'normal';
    this.piercing = options.piercing || false;
    this.pierceCount = options.pierceCount || 0;
    this.life = options.life || 3;
    this.homing = options.homing || false;
    this.turnRate = options.turnRate || 0;
    this.target = options.target || null;
    this.trail = options.trail !== false;
    this.trailPoints = [];
    this.rotation = Math.atan2(this.vy, this.vx) + Math.PI / 2;
  }

  update(dt, player) {
    if (!this.active) return;

    if (this.trail) {
      this.trailPoints.push({ x: this.x, y: this.y });
      if (this.trailPoints.length > 6) {
        this.trailPoints.shift();
      }
    }

    if (this.homing && player) {
      const targetAngle = Math.atan2(player.y - this.y, player.x - this.x) + Math.PI / 2;
      let angleDiff = targetAngle - this.rotation;
      while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
      while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
      const turn = Utils.clamp(angleDiff, -this.turnRate * dt, this.turnRate * dt);
      this.rotation += turn;
      const speed = Math.sqrt(this.vx * this.vx + this.vy * this.vy);
      this.vx = Math.sin(this.rotation) * speed;
      this.vy = -Math.cos(this.rotation) * speed;
    }

    this.x += this.vx * dt * 60;
    this.y += this.vy * dt * 60;

    this.life -= dt;

    if (this.life <= 0 ||
        this.y < -50 || this.y > CONFIG.GAME_HEIGHT + 50 ||
        this.x < -50 || this.x > CONFIG.GAME_WIDTH + 50) {
      this.active = false;
    }
  }

  draw(ctx) {
    if (!this.active) return;

    ctx.save();

    if (this.trail && this.trailPoints.length > 1) {
      for (let i = 0; i < this.trailPoints.length - 1; i++) {
        const alpha = (i / this.trailPoints.length) * 0.5;
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = this.color;
        ctx.shadowColor = this.glowColor;
        ctx.shadowBlur = 8;
        ctx.lineWidth = this.width * (i / this.trailPoints.length);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(this.trailPoints[i].x, this.trailPoints[i].y);
        ctx.lineTo(this.trailPoints[i + 1].x, this.trailPoints[i + 1].y);
        ctx.stroke();
      }
    }

    ctx.globalAlpha = 1;
    ctx.shadowColor = this.glowColor;
    ctx.shadowBlur = 12;

    if (this.type === 'laser') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(this.x - this.width / 2, this.y - this.height / 2, this.width, this.height);
      ctx.fillStyle = this.color;
      ctx.fillRect(this.x - this.width / 2 - 1, this.y - this.height / 2, this.width + 2, this.height);
    } else if (this.type === 'big') {
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.width, 0, Math.PI * 2);
      ctx.fillStyle = this.color;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.width * 0.5, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    } else if (this.type === 'diamond') {
      ctx.translate(this.x, this.y);
      ctx.rotate(this.rotation);
      ctx.fillStyle = this.color;
      ctx.beginPath();
      ctx.moveTo(0, -this.height / 2);
      ctx.lineTo(this.width / 2, 0);
      ctx.lineTo(0, this.height / 2);
      ctx.lineTo(-this.width / 2, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(0, -this.height / 4);
      ctx.lineTo(this.width / 4, 0);
      ctx.lineTo(0, this.height / 4);
      ctx.lineTo(-this.width / 4, 0);
      ctx.closePath();
      ctx.fill();
    } else if (this.type === 'hexagon') {
      ctx.translate(this.x, this.y);
      ctx.rotate(this.rotation);
      ctx.fillStyle = this.color;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const angle = (i / 6) * Math.PI * 2 - Math.PI / 2;
        const r = this.width;
        const px = Math.cos(angle) * r;
        const py = Math.sin(angle) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, this.width / 3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.translate(this.x, this.y);
      ctx.rotate(this.rotation);
      ctx.fillStyle = this.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, this.width / 2, this.height / 2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(0, -this.height / 4, this.width / 4, this.height / 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }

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
}

class BulletManager {
  constructor(maxBullets = 200) {
    this.maxBullets = maxBullets;
    this.pool = [];
    this.playerBullets = [];
    this.enemyBullets = [];

    for (let i = 0; i < maxBullets; i++) {
      this.pool.push(new Bullet());
    }
  }

  fire(options) {
    let bullet = this.pool.find(b => !b.active);
    if (!bullet) {
      bullet = this.pool[0];
    }
    bullet.init(options);

    if (bullet.isPlayer) {
      this.playerBullets.push(bullet);
    } else {
      this.enemyBullets.push(bullet);
    }

    return bullet;
  }

  firePattern(x, y, pattern, options = {}) {
    const config = CONFIG.BULLET_PATTERNS[pattern] || CONFIG.BULLET_PATTERNS.circle;

    if (pattern === 'circle') {
      const count = options.count || config.count;
      const speed = options.speed || config.speed;
      const spread = options.spread || config.spread;
      const startAngle = options.startAngle || -Math.PI / 2;

      for (let i = 0; i < count; i++) {
        const angle = startAngle + (i / count) * (spread * Math.PI / 180);
        this.fire({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          isPlayer: false,
          color: options.color || '#ff00aa',
          glowColor: options.glowColor || 'rgba(255, 0, 170, 0.8)',
          damage: options.damage || 10,
          width: options.width || 6,
          height: options.height || 6,
          type: 'big',
        });
      }
    } else if (pattern === 'spiral') {
      const count = options.count || config.count;
      const speed = options.speed || config.speed;
      const rotationSpeed = options.rotationSpeed || config.rotationSpeed;
      const time = options.time || 0;

      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2 + time * rotationSpeed;
        this.fire({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          isPlayer: false,
          color: options.color || '#aa00ff',
          glowColor: options.glowColor || 'rgba(170, 0, 255, 0.8)',
          damage: options.damage || 8,
          width: options.width || 5,
          height: options.height || 5,
          type: 'big',
        });
      }
    } else if (pattern === 'fan') {
      const count = options.count || config.count;
      const speed = options.speed || config.speed;
      const angle = options.angle || config.angle;
      const direction = options.direction || 'down';
      const baseAngle = direction === 'down' ? Math.PI / 2 : -Math.PI / 2;
      const spreadRad = (angle * Math.PI) / 180;

      for (let i = 0; i < count; i++) {
        const a = baseAngle - spreadRad / 2 + (i / (count - 1)) * spreadRad;
        this.fire({
          x,
          y,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          isPlayer: false,
          color: options.color || '#ff6666',
          glowColor: options.glowColor || 'rgba(255, 102, 102, 0.8)',
          damage: options.damage || 8,
        });
      }
    }
  }

  playerFire(x, y, weaponLevel, ship) {
    const baseDamage = ship ? ship.attack : 10;
    const baseColor = ship ? ship.color : '#00f0ff';
    const baseGlow = ship ? ship.glowColor : 'rgba(0, 240, 255, 0.8)';

    const fireBullets = (offsetX, damageMult = 1, vx = 0) => {
      this.fire({
        x: x + offsetX,
        y: y - 10,
        vx: vx,
        vy: -12,
        isPlayer: true,
        damage: baseDamage * damageMult,
        color: baseColor,
        glowColor: baseGlow,
        type: weaponLevel >= 4 ? 'laser' : 'normal',
        width: weaponLevel >= 4 ? 6 : 4,
        height: weaponLevel >= 4 ? 20 : 14,
        piercing: weaponLevel >= 5,
        pierceCount: weaponLevel >= 5 ? 2 : 0,
      });
    };

    switch (weaponLevel) {
      case 1:
        fireBullets(0);
        break;
      case 2:
        fireBullets(-8);
        fireBullets(8);
        break;
      case 3:
        fireBullets(0, 1.2);
        fireBullets(-12);
        fireBullets(12);
        break;
      case 4:
        fireBullets(-6, 1);
        fireBullets(6, 1);
        fireBullets(-15, 0.8, -1);
        fireBullets(15, 0.8, 1);
        break;
      case 5:
      default:
        fireBullets(0, 1.5);
        fireBullets(-10, 1);
        fireBullets(10, 1);
        fireBullets(-20, 0.8, -1.5);
        fireBullets(20, 0.8, 1.5);
        break;
    }
  }

  wingmanFire(x, y, ship) {
    const baseDamage = ship ? ship.attack * 0.5 : 5;
    const baseColor = ship ? ship.color : '#00f0ff';
    const baseGlow = ship ? ship.glowColor : 'rgba(0, 240, 255, 0.8)';

    this.fire({
      x,
      y: y - 5,
      vx: 0,
      vy: -10,
      isPlayer: true,
      damage: baseDamage,
      color: baseColor,
      glowColor: baseGlow,
      type: 'normal',
      width: 3,
      height: 10,
    });
  }

  update(dt, player) {
    for (const bullet of this.pool) {
      if (bullet.active) {
        bullet.update(dt, bullet.homing && !bullet.isPlayer ? player : null);
      }
    }

    this.playerBullets = this.playerBullets.filter(b => b.active);
    this.enemyBullets = this.enemyBullets.filter(b => b.active);
  }

  draw(ctx) {
    for (const bullet of this.pool) {
      if (bullet.active) {
        bullet.draw(ctx);
      }
    }
  }

  clear() {
    for (const bullet of this.pool) {
      bullet.active = false;
    }
    this.playerBullets = [];
    this.enemyBullets = [];
  }

  getPlayerBullets() {
    return this.pool.filter(b => b.active && b.isPlayer);
  }

  getEnemyBullets() {
    return this.pool.filter(b => b.active && !b.isPlayer);
  }
}
