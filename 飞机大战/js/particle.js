class Particle {
  constructor() {
    this.active = false;
    this.x = 0;
    this.y = 0;
    this.vx = 0;
    this.vy = 0;
    this.ax = 0;
    this.ay = 0;
    this.life = 0;
    this.maxLife = 0;
    this.size = 0;
    this.startSize = 0;
    this.endSize = 0;
    this.color = '#ffffff';
    this.glowColor = 'rgba(255,255,255,0.5)';
    this.glow = true;
    this.glowSize = 10;
    this.shape = 'circle';
    this.rotation = 0;
    this.rotationSpeed = 0;
    this.fadeIn = false;
    this.trail = false;
    this.trailLength = 5;
    this.trailPoints = [];
  }

  init(options) {
    this.active = true;
    this.x = options.x || 0;
    this.y = options.y || 0;
    this.vx = options.vx || 0;
    this.vy = options.vy || 0;
    this.ax = options.ax || 0;
    this.ay = options.ay || 0;
    this.life = options.life || 1;
    this.maxLife = this.life;
    this.startSize = options.size || 3;
    this.endSize = options.endSize || 0;
    this.size = this.startSize;
    this.color = options.color || '#ffffff';
    this.glowColor = options.glowColor || 'rgba(255,255,255,0.5)';
    this.glow = options.glow !== false;
    this.glowSize = options.glowSize || 10;
    this.shape = options.shape || 'circle';
    this.rotation = options.rotation || 0;
    this.rotationSpeed = options.rotationSpeed || 0;
    this.fadeIn = options.fadeIn || false;
    this.trail = options.trail || false;
    this.trailLength = options.trailLength || 5;
    this.trailPoints = [];
  }

  update(dt) {
    if (!this.active) return;

    if (this.trail) {
      this.trailPoints.push({ x: this.x, y: this.y, alpha: this.life / this.maxLife });
      if (this.trailPoints.length > this.trailLength) {
        this.trailPoints.shift();
      }
    }

    this.vx += this.ax * dt;
    this.vy += this.ay * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.rotation += this.rotationSpeed * dt;

    this.life -= dt;

    const t = 1 - this.life / this.maxLife;
    this.size = Utils.lerp(this.startSize, this.endSize, t);

    if (this.life <= 0) {
      this.active = false;
    }
  }

  draw(ctx) {
    if (!this.active) return;

    let alpha = this.life / this.maxLife;
    if (this.fadeIn) {
      const fadeT = 1 - this.life / this.maxLife;
      if (fadeT < 0.2) {
        alpha *= fadeT / 0.2;
      }
    }

    ctx.save();
    ctx.globalAlpha = alpha;

    if (this.trail && this.trailPoints.length > 1) {
      for (let i = 0; i < this.trailPoints.length - 1; i++) {
        const p1 = this.trailPoints[i];
        const p2 = this.trailPoints[i + 1];
        const trailAlpha = (i / this.trailPoints.length) * alpha * 0.5;
        ctx.globalAlpha = trailAlpha;
        if (this.glow) {
          ctx.shadowColor = this.glowColor;
          ctx.shadowBlur = this.glowSize * 0.5;
        }
        ctx.strokeStyle = this.color;
        ctx.lineWidth = this.size * (i / this.trailPoints.length);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
      }
      ctx.globalAlpha = alpha;
    }

    if (this.glow) {
      ctx.shadowColor = this.glowColor;
      ctx.shadowBlur = this.glowSize;
    }

    ctx.fillStyle = this.color;

    if (this.shape === 'circle') {
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
      ctx.fill();
    } else if (this.shape === 'square') {
      ctx.translate(this.x, this.y);
      ctx.rotate(this.rotation);
      ctx.fillRect(-this.size / 2, -this.size / 2, this.size, this.size);
    } else if (this.shape === 'triangle') {
      ctx.translate(this.x, this.y);
      ctx.rotate(this.rotation);
      ctx.beginPath();
      ctx.moveTo(0, -this.size);
      ctx.lineTo(-this.size, this.size);
      ctx.lineTo(this.size, this.size);
      ctx.closePath();
      ctx.fill();
    } else if (this.shape === 'star') {
      this.drawStar(ctx, this.x, this.y, 5, this.size, this.size / 2);
    }

    ctx.restore();
  }

  drawStar(ctx, cx, cy, spikes, outerRadius, innerRadius) {
    let rot = (Math.PI / 2) * 3;
    let x = cx;
    let y = cy;
    const step = Math.PI / spikes;

    ctx.beginPath();
    ctx.moveTo(cx, cy - outerRadius);

    for (let i = 0; i < spikes; i++) {
      x = cx + Math.cos(rot) * outerRadius;
      y = cy + Math.sin(rot) * outerRadius;
      ctx.lineTo(x, y);
      rot += step;

      x = cx + Math.cos(rot) * innerRadius;
      y = cy + Math.sin(rot) * innerRadius;
      ctx.lineTo(x, y);
      rot += step;
    }

    ctx.lineTo(cx, cy - outerRadius);
    ctx.closePath();
    ctx.fill();
  }
}

class ParticleSystem {
  constructor(maxParticles = 150) {
    this.maxParticles = maxParticles;
    this.particles = [];
    this.pool = [];

    for (let i = 0; i < maxParticles; i++) {
      this.pool.push(new Particle());
    }
  }

  emit(options) {
    let particle = this.pool.find(p => !p.active);
    if (!particle) {
      particle = this.pool[0];
    }
    particle.init(options);
    return particle;
  }

  burst(x, y, count, options = {}) {
    for (let i = 0; i < count; i++) {
      const angle = Utils.rand(0, Math.PI * 2);
      const speed = Utils.rand(options.minSpeed || 1, options.maxSpeed || 4);
      this.emit({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: Utils.rand(options.minLife || 0.3, options.maxLife || 1),
        size: Utils.rand(options.minSize || 2, options.maxSize || 5),
        endSize: options.endSize || 0,
        color: options.color || '#ffffff',
        glowColor: options.glowColor || 'rgba(255,255,255,0.5)',
        glow: options.glow !== false,
        glowSize: options.glowSize || 10,
        shape: options.shape || 'circle',
        rotationSpeed: options.rotationSpeed || 0,
        trail: options.trail || false,
        ax: options.ax || 0,
        ay: options.ay || 0,
      });
    }
  }

  explosion(x, y, color, glowColor, size = 'medium') {
    const configs = {
      small: { count: 20, minSpeed: 2, maxSpeed: 5, minSize: 2, maxSize: 4, minLife: 0.3, maxLife: 0.6 },
      medium: { count: 40, minSpeed: 3, maxSpeed: 8, minSize: 3, maxSize: 6, minLife: 0.4, maxLife: 0.8 },
      large: { count: 80, minSpeed: 4, maxSpeed: 12, minSize: 4, maxSize: 8, minLife: 0.5, maxLife: 1.2 },
      huge: { count: 150, minSpeed: 5, maxSpeed: 15, minSize: 5, maxSize: 10, minLife: 0.6, maxLife: 1.5 },
    };
    const cfg = configs[size] || configs.medium;

    this.burst(x, y, cfg.count, {
      minSpeed: cfg.minSpeed,
      maxSpeed: cfg.maxSpeed,
      minSize: cfg.minSize,
      maxSize: cfg.maxSize,
      minLife: cfg.minLife,
      maxLife: cfg.maxLife,
      color,
      glowColor,
      glow: true,
      glowSize: 15,
      shape: 'circle',
      trail: true,
      trailLength: 8,
    });

    for (let i = 0; i < 3; i++) {
      this.emit({
        x,
        y,
        vx: 0,
        vy: 0,
        life: 0.3 + i * 0.1,
        size: 10 + i * 15,
        endSize: 80 + i * 40,
        color,
        glowColor,
        glow: true,
        glowSize: 30,
        shape: 'circle',
        fadeIn: true,
      });
    }
  }

  engineTrail(x, y, color, glowColor, intensity = 1) {
    const count = Math.floor(2 * intensity);
    for (let i = 0; i < count; i++) {
      this.emit({
        x: x + Utils.rand(-3, 3),
        y: y + Utils.rand(0, 5),
        vx: Utils.rand(-0.5, 0.5),
        vy: Utils.rand(2, 5),
        ay: 1,
        life: Utils.rand(0.2, 0.5),
        size: Utils.rand(2, 4),
        endSize: 0,
        color,
        glowColor,
        glow: true,
        glowSize: 8,
        shape: 'circle',
      });
    }
  }

  pickupSparkle(x, y, color, glowColor) {
    for (let i = 0; i < 15; i++) {
      const angle = (i / 15) * Math.PI * 2;
      const speed = Utils.rand(2, 5);
      this.emit({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 2,
        ay: 0.5,
        life: Utils.rand(0.5, 0.8),
        size: Utils.rand(2, 4),
        endSize: 0,
        color,
        glowColor,
        glow: true,
        glowSize: 12,
        shape: 'star',
        rotationSpeed: Utils.rand(-5, 5),
      });
    }
  }

  damageHit(x, y) {
    this.burst(x, y, 10, {
      minSpeed: 2, maxSpeed: 6, minSize: 2, maxSize: 4,
      minLife: 0.2, maxLife: 0.4,
      color: '#ff3366', glowColor: 'rgba(255, 51, 102, 0.8)',
      glow: true, glowSize: 10,
      shape: 'triangle', rotationSpeed: 10,
    });
  }

  hitSpark(x, y, color, glowColor) {
    for (let i = 0; i < 5; i++) {
      const angle = (i / 5) * Math.PI * 2 + Math.random() * 0.5;
      const speed = 2 + Math.random() * 4;
      this.emit({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        ay: 2,
        life: 0.15 + Math.random() * 0.2,
        size: 2 + Math.random() * 2,
        endSize: 0,
        color: '#ffffff',
        glowColor: glowColor || 'rgba(255, 255, 255, 0.8)',
        glow: true,
        glowSize: 6,
        shape: 'circle',
      });
    }
    this.emit({
      x, y,
      vx: 0, vy: 0,
      life: 0.15,
      size: 4,
      endSize: 12,
      color: color || '#ffffff',
      glowColor: glowColor || 'rgba(255, 255, 255, 0.6)',
      glow: true,
      glowSize: 15,
      shape: 'circle',
      fadeIn: true,
    });
  }

  ringShockwave(x, y, color, glowColor, maxRadius = 80) {
    for (let i = 0; i < 3; i++) {
      this.emit({
        x, y,
        vx: 0, vy: 0,
        life: 0.3 + i * 0.1,
        size: 5 + i * 3,
        endSize: maxRadius + i * 20,
        color: color || '#ffffff',
        glowColor: glowColor || 'rgba(255, 255, 255, 0.5)',
        glow: true,
        glowSize: 20,
        shape: 'circle',
        fadeIn: true,
      });
    }
    // Ring particles
    for (let i = 0; i < 16; i++) {
      const angle = (i / 16) * Math.PI * 2;
      const speed = 3 + Math.random() * 4;
      this.emit({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        ay: 0,
        life: 0.4 + Math.random() * 0.3,
        size: 2 + Math.random() * 2,
        endSize: 0,
        color: color || '#ffffff',
        glowColor: glowColor || 'rgba(255, 255, 255, 0.7)',
        glow: true,
        glowSize: 8,
        shape: 'circle',
        trail: true,
        trailLength: 4,
      });
    }
  }

  update(dt) {
    for (const p of this.pool) {
      if (p.active) {
        p.update(dt);
      }
    }
  }

  draw(ctx) {
    for (const p of this.pool) {
      if (p.active) {
        p.draw(ctx);
      }
    }
  }

  clear() {
    for (const p of this.pool) {
      p.active = false;
    }
  }

  getActiveCount() {
    return this.pool.filter(p => p.active).length;
  }
}
