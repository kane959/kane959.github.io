class BackgroundSystem {
  constructor(quality = 'medium') {
    this.stars = [];
    this.starLayers = 3;
    this.gridOffset = 0;
    this.particles = [];
    this.dataStreams = [];
    this.time = 0;
    this.nebulae = [];
    this.level = 1;
    this.bossMode = false;
    this.bossIntensity = 0;
    this.bossPulseTimer = 0;
    this.scanlineOffset = 0;
    this.buildings = [];
    this.theme = null;
    this.quality = quality;
    this.dustParticles = [];
    this.shootingStars = [];
    this.buildingWindowData = [];

    this.themes = {
      forest: {
        primary: '#00ff88',
        secondary: '#00f0ff',
        accent: '#00aaff',
        bgTop: '#020a10',
        bgBottom: '#051a1a',
        starColors: ['#ffffff', '#aaffee', '#00ffaa'],
        streamColor: 'rgba(0, 255, 170, 0.5)',
        buildingType: 'crystals',
        buildingColor: 'rgba(0, 255, 136, 0.15)',
      },
      city: {
        primary: '#00aaff',
        secondary: '#00f0ff',
        accent: '#aa00ff',
        bgTop: '#020510',
        bgBottom: '#0a1a3a',
        starColors: ['#ffffff', '#aaddff', '#00f0ff'],
        streamColor: 'rgba(0, 240, 255, 0.5)',
        buildingType: 'skyscrapers',
        buildingColor: 'rgba(0, 170, 255, 0.2)',
      },
      space: {
        primary: '#aa00ff',
        secondary: '#ff00aa',
        accent: '#00f0ff',
        bgTop: '#080210',
        bgBottom: '#1a0520',
        starColors: ['#ffffff', '#ffccff', '#ff00aa'],
        streamColor: 'rgba(255, 0, 170, 0.4)',
        buildingType: 'asteroids',
        buildingColor: 'rgba(170, 0, 255, 0.12)',
      },
      inferno: {
        primary: '#ff0066',
        secondary: '#ff3366',
        accent: '#ffaa00',
        bgTop: '#1a0208',
        bgBottom: '#3a0a0a',
        starColors: ['#ffffff', '#ffaaaa', '#ff6633'],
        streamColor: 'rgba(255, 80, 80, 0.5)',
        buildingType: 'towers',
        buildingColor: 'rgba(255, 51, 102, 0.18)',
      },
      matrix: {
        primary: '#00ff88',
        secondary: '#00cc44',
        accent: '#aaff00',
        bgTop: '#020802',
        bgBottom: '#051a05',
        starColors: ['#ccffcc', '#aaffaa', '#00ff88'],
        streamColor: 'rgba(0, 255, 136, 0.6)',
        buildingType: 'columns',
        buildingColor: 'rgba(0, 255, 136, 0.12)',
      },
    };

    this.initStars();
    this.initNebulae();
    this.initDataStreams();
    this.initBuildings();
    this.initDustParticles();
    this.initShootingStars();
    this.setLevel(1);
  }

  initStars() {
    const qualityConfig = CONFIG.QUALITY[this.quality.toUpperCase()] || CONFIG.QUALITY.MEDIUM;
    const totalStars = qualityConfig.stars || 120;
    for (let i = 0; i < totalStars; i++) {
      const layer = i % 3;
      this.stars.push({
        x: Math.random() * CONFIG.GAME_WIDTH,
        y: Math.random() * CONFIG.GAME_HEIGHT,
        size: layer === 0 ? 0.5 : layer === 1 ? 1 : 1.5,
        speed: layer === 0 ? 0.3 : layer === 1 ? 0.8 : 1.5,
        layer,
        twinkle: Math.random() * Math.PI * 2,
        twinkleSpeed: 1 + Math.random() * 2,
        color: this.getStarColor(layer),
      });
    }
  }

  getStarColor(layer) {
    if (this.theme && this.theme.starColors) {
      return this.theme.starColors[layer] || '#ffffff';
    }
    const colors = ['#ffffff', '#aaddff', '#00f0ff'];
    return colors[layer] || '#ffffff';
  }

  initNebulae() {
    for (let i = 0; i < 4; i++) {
      this.nebulae.push({
        x: Math.random() * CONFIG.GAME_WIDTH,
        y: Math.random() * CONFIG.GAME_HEIGHT,
        radius: 80 + Math.random() * 120,
        color: i % 2 === 0 ? 'rgba(0, 240, 255, 0.08)' : 'rgba(170, 0, 255, 0.08)',
        speed: 0.1 + Math.random() * 0.2,
        drift: (Math.random() - 0.5) * 0.3,
      });
    }
  }

  initDataStreams() {
    for (let i = 0; i < 10; i++) {
      this.dataStreams.push({
        x: Math.random() * CONFIG.GAME_WIDTH,
        y: -100 - Math.random() * 500,
        speed: 1 + Math.random() * 2,
        chars: this.generateDataStream(),
        charCount: 8 + Math.floor(Math.random() * 8),
        charSize: 10,
        color: this.theme ? this.theme.streamColor : `rgba(0, ${200 + Math.floor(Math.random() * 55)}, ${100 + Math.floor(Math.random() * 100)}, 0.6)`,
      });
    }
  }

  generateDataStream() {
    const chars = '01アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン';
    let result = '';
    for (let i = 0; i < 15; i++) {
      result += chars[Math.floor(Math.random() * chars.length)];
    }
    return result;
  }

  initBuildings() {
    const themeKeys = Object.keys(this.themes);
    const themeKey = themeKeys[(this.level - 1) % themeKeys.length];
    const theme = this.themes[themeKey];
    const type = theme.buildingType;
    const count = type === 'skyscrapers' ? 12 : 8;

    this.buildings = [];
    this.buildingWindowData = [];
    for (let i = 0; i < count; i++) {
      const width = 30 + Math.random() * 50;
      const height = type === 'crystals' ? 60 + Math.random() * 100 : 80 + Math.random() * 180;
      this.buildings.push({
        x: Math.random() * CONFIG.GAME_WIDTH,
        y: -height - Math.random() * 300,
        width,
        height,
        speed: type === 'asteroids' ? 0.8 + Math.random() * 0.5 : 1.5 + Math.random() * 1,
        type,
        lights: Math.floor(Math.random() * 5) + 3,
      });
      this.buildingWindowData.push({
        windows: this.generateBuildingWindows(width, height),
        flickerTimer: Math.random() * 2,
        flickerSpeed: 0.5 + Math.random() * 2,
      });
    }
  }

  generateBuildingWindows(bw, bh) {
    const windows = [];
    const cols = Math.floor(bw / 8);
    const rows = Math.floor(bh / 10);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (Math.random() > 0.3) {
          windows.push({
            ox: -bw / 2 + 4 + c * 8,
            oy: 10 + r * 10,
            on: Math.random() > 0.3,
            flickerPhase: Math.random() * Math.PI * 2,
          });
        }
      }
    }
    return windows;
  }

  initDustParticles() {
    const count = 30;
    this.dustParticles = [];
    for (let i = 0; i < count; i++) {
      this.dustParticles.push({
        x: Math.random() * CONFIG.GAME_WIDTH,
        y: Math.random() * CONFIG.GAME_HEIGHT,
        size: 0.5 + Math.random() * 2,
        speed: 0.2 + Math.random() * 0.6,
        alpha: 0.1 + Math.random() * 0.3,
        drift: (Math.random() - 0.5) * 0.5,
        pulse: Math.random() * Math.PI * 2,
      });
    }
  }

  initShootingStars() {
    this.shootingStars = [];
    for (let i = 0; i < 3; i++) {
      this.shootingStars.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        life: 0,
        maxLife: 0,
        trail: [],
        cooldown: Math.random() * 8,
        cooldownMax: 5 + Math.random() * 10,
      });
    }
  }

  setLevel(level) {
    this.level = level;
    const themeKeys = ['forest', 'city', 'space', 'inferno', 'matrix'];
    const themeKey = themeKeys[(level - 1) % themeKeys.length];
    this.theme = this.themes[themeKey];
    this.themeColors = {
      primary: this.theme.primary,
      secondary: this.theme.secondary,
      accent: this.theme.accent,
    };

    for (const star of this.stars) {
      star.color = this.getStarColor(star.layer);
    }
    for (const stream of this.dataStreams) {
      stream.color = this.theme.streamColor;
    }

    this.initBuildings();
  }

  setBossMode(active) {
    this.bossMode = active;
  }

  update(dt) {
    this.time += dt;

    for (const star of this.stars) {
      star.y += star.speed * dt * 60;
      star.twinkle += star.twinkleSpeed * dt;
      if (star.y > CONFIG.GAME_HEIGHT + 10) {
        star.y = -10;
        star.x = Math.random() * CONFIG.GAME_WIDTH;
      }
    }

    for (const nebula of this.nebulae) {
      nebula.y += nebula.speed * dt * 60;
      nebula.x += nebula.drift * dt * 60;
      if (nebula.y > CONFIG.GAME_HEIGHT + nebula.radius) {
        nebula.y = -nebula.radius;
        nebula.x = Math.random() * CONFIG.GAME_WIDTH;
      }
    }

    for (const stream of this.dataStreams) {
      stream.y += stream.speed * dt * 60;
      if (stream.y > CONFIG.GAME_HEIGHT + 100) {
        stream.y = -200 - Math.random() * 300;
        stream.x = Math.random() * CONFIG.GAME_WIDTH;
        stream.chars = this.generateDataStream();
      }
    }

    for (const building of this.buildings) {
      building.y += building.speed * dt * 60;
      if (building.y > CONFIG.GAME_HEIGHT + building.height) {
        building.y = -building.height - Math.random() * 200;
        building.x = Math.random() * CONFIG.GAME_WIDTH;
      }
    }

    this.gridOffset += 2 * dt * 60;
    if (this.gridOffset > 50) {
      this.gridOffset -= 50;
    }

    if (this.bossMode) {
      this.bossIntensity = Math.min(1, this.bossIntensity + dt * 2);
      this.bossPulseTimer += dt;
      this.scanlineOffset += dt * 60;
      if (this.scanlineOffset > 40) this.scanlineOffset -= 40;
    } else {
      this.bossIntensity = Math.max(0, this.bossIntensity - dt * 2);
      this.bossPulseTimer += dt;
    }

    // Update dust particles
    for (const dust of this.dustParticles) {
      dust.y += dust.speed * dt * 30;
      dust.x += Math.sin(this.time * 0.5 + dust.pulse) * dust.drift * dt * 30;
      if (dust.y > CONFIG.GAME_HEIGHT + 10) {
        dust.y = -10;
        dust.x = Math.random() * CONFIG.GAME_WIDTH;
      }
    }

    // Update shooting stars
    for (const star of this.shootingStars) {
      if (star.active) {
        star.life -= dt;
        star.x += star.vx * dt * 60;
        star.y += star.vy * dt * 60;
        star.trail.push({ x: star.x, y: star.y });
        if (star.trail.length > 20) star.trail.shift();
        if (star.life <= 0 || star.x < -50 || star.x > CONFIG.GAME_WIDTH + 50 || star.y > CONFIG.GAME_HEIGHT + 50) {
          star.active = false;
          star.cooldown = star.cooldownMax;
        }
      } else {
        star.cooldown -= dt;
        if (star.cooldown <= 0) {
          star.active = true;
          star.life = 0.8 + Math.random() * 0.5;
          star.maxLife = star.life;
          star.x = Math.random() * CONFIG.GAME_WIDTH;
          star.y = Math.random() * CONFIG.GAME_HEIGHT * 0.4;
          const angle = -0.3 + (Math.random() - 0.5) * 0.6;
          const speed = 6 + Math.random() * 4;
          star.vx = Math.cos(angle) * speed;
          star.vy = Math.sin(angle) * speed;
          star.trail = [];
        }
      }
    }

    // Update building window flicker
    for (const data of this.buildingWindowData) {
      data.flickerTimer += dt;
    }
  }

  draw(ctx) {
    this.drawBackgroundGradient(ctx);
    this.drawNebulae(ctx);
    this.drawBuildings(ctx);
    this.drawGrid(ctx);
    this.drawStars(ctx);
    this.drawDataStreams(ctx);
    this.drawDustParticles(ctx);
    this.drawShootingStars(ctx);
    this.drawBossAtmosphere(ctx);
    this.drawPulseRings(ctx);
  }

  drawBackgroundGradient(ctx) {
    const topColor = this.bossMode
      ? '#1a0208'
      : (this.theme ? this.theme.bgTop : '#05051a');
    const bottomColor = this.bossMode
      ? '#3a0505'
      : (this.theme ? this.theme.bgBottom : '#020210');

    const gradient = ctx.createLinearGradient(0, 0, 0, CONFIG.GAME_HEIGHT);
    gradient.addColorStop(0, topColor);
    gradient.addColorStop(1, bottomColor);

    ctx.save();
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, CONFIG.GAME_WIDTH, CONFIG.GAME_HEIGHT);
    ctx.restore();
  }

  drawBuildings(ctx) {
    if (!this.theme) return;

    ctx.save();
    ctx.fillStyle = this.theme.buildingColor;

    for (let bi = 0; bi < this.buildings.length; bi++) {
      const building = this.buildings[bi];
      if (building.y + building.height < 0 || building.y > CONFIG.GAME_HEIGHT) continue;

      const { x, y, width, height, type } = building;
      const windowData = this.buildingWindowData[bi];

      if (type === 'skyscrapers') {
        ctx.fillStyle = this.theme.buildingColor;
        ctx.fillRect(x - width / 2, y, width, height);

        // Draw windows with flicker
        if (windowData && windowData.windows) {
          for (const win of windowData.windows) {
            const flicker = Math.sin(windowData.flickerTimer * windowData.flickerSpeed + win.flickerPhase);
            const isOn = win.on && flicker > -0.3;
            const alpha = isOn ? 0.3 + (flicker + 0.3) * 0.3 : 0.05;
            ctx.fillStyle = Utils.hexToRgba(
              isOn ? this.theme.primary : this.theme.secondary,
              alpha
            );
            ctx.fillRect(x + win.ox, y + win.oy, 3, 3);
          }
        }
        ctx.fillStyle = this.theme.buildingColor;
      } else if (type === 'crystals') {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - width / 2, y + height);
        ctx.lineTo(x + width / 2, y + height);
        ctx.closePath();
        ctx.fill();
      } else if (type === 'towers') {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - width / 2, y + height);
        ctx.lineTo(x + width / 2, y + height);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = Utils.hexToRgba(this.theme.accent, 0.4);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + height);
        ctx.stroke();
      } else if (type === 'asteroids') {
        ctx.beginPath();
        ctx.arc(x, y + height / 2, width / 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = Utils.hexToRgba(this.theme.secondary, 0.3);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(x, y + height / 2, width / 3, 0, Math.PI * 2);
        ctx.stroke();
      } else if (type === 'columns') {
        ctx.fillRect(x - width / 2, y, width, height);
        ctx.strokeStyle = Utils.hexToRgba(this.theme.primary, 0.3);
        ctx.lineWidth = 1;
        ctx.strokeRect(x - width / 2, y, width, height);
      }
    }

    ctx.restore();
  }

  drawBossAtmosphere(ctx) {
    if (this.bossIntensity <= 0) return;

    ctx.save();
    ctx.globalAlpha = this.bossIntensity * 0.25;
    ctx.fillStyle = '#ff0000';
    ctx.fillRect(0, 0, CONFIG.GAME_WIDTH, CONFIG.GAME_HEIGHT);

    ctx.globalAlpha = this.bossIntensity * 0.4;
    ctx.strokeStyle = '#ff0000';
    ctx.lineWidth = 2;
    const scanY = (this.scanlineOffset % 40) * (CONFIG.GAME_HEIGHT / 40);
    ctx.beginPath();
    ctx.moveTo(0, scanY);
    ctx.lineTo(CONFIG.GAME_WIDTH, scanY);
    ctx.stroke();

    ctx.globalAlpha = this.bossIntensity * 0.15;
    ctx.fillStyle = '#000000';
    const vignette = ctx.createRadialGradient(
      CONFIG.GAME_WIDTH / 2, CONFIG.GAME_HEIGHT / 2, 100,
      CONFIG.GAME_WIDTH / 2, CONFIG.GAME_HEIGHT / 2, CONFIG.GAME_HEIGHT
    );
    vignette.addColorStop(0, 'transparent');
    vignette.addColorStop(1, '#000000');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, CONFIG.GAME_WIDTH, CONFIG.GAME_HEIGHT);

    ctx.restore();
  }

  drawNebulae(ctx) {
    for (const nebula of this.nebulae) {
      const gradient = ctx.createRadialGradient(
        nebula.x, nebula.y, 0,
        nebula.x, nebula.y, nebula.radius
      );
      gradient.addColorStop(0, nebula.color);
      gradient.addColorStop(1, 'transparent');

      ctx.save();
      ctx.globalAlpha = 0.6 + Math.sin(this.time + nebula.x) * 0.2;
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(nebula.x, nebula.y, nebula.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  drawGrid(ctx) {
    const gridSize = 50;
    const horizonY = CONFIG.GAME_HEIGHT * 0.3;
    const bottomY = CONFIG.GAME_HEIGHT;

    ctx.save();
    ctx.strokeStyle = Utils.hexToRgba(this.themeColors.primary, 0.1);
    ctx.lineWidth = 1;

    const verticalLines = 10;
    for (let i = 0; i <= verticalLines; i++) {
      const ratio = i / verticalLines;
      const bottomX = ratio * CONFIG.GAME_WIDTH;
      const topX = CONFIG.GAME_WIDTH / 2 + (ratio - 0.5) * 100;

      ctx.beginPath();
      ctx.moveTo(topX, horizonY);
      ctx.lineTo(bottomX, bottomY);
      ctx.stroke();
    }

    const horizontalLines = 8;
    for (let i = 0; i <= horizontalLines; i++) {
      const ratio = i / horizontalLines;
      const y = horizonY + (bottomY - horizonY) * ratio;
      const width = 100 + (CONFIG.GAME_WIDTH - 100) * ratio;
      const x = (CONFIG.GAME_WIDTH - width) / 2;

      const offsetRatio = ((this.gridOffset / gridSize) + i) % 1;
      const offsetY = horizonY + (bottomY - horizonY) * ((i + offsetRatio) / horizontalLines);
      const offsetWidth = 100 + (CONFIG.GAME_WIDTH - 100) * ((i + offsetRatio) / horizontalLines);
      const offsetX = (CONFIG.GAME_WIDTH - offsetWidth) / 2;

      ctx.globalAlpha = 0.15 * (1 - ratio * 0.5);
      ctx.beginPath();
      ctx.moveTo(offsetX, offsetY);
      ctx.lineTo(offsetX + offsetWidth, offsetY);
      ctx.stroke();
    }

    ctx.restore();
  }

  drawStars(ctx) {
    for (const star of this.stars) {
      const alpha = 0.5 + Math.sin(star.twinkle) * 0.3;
      ctx.save();
      ctx.globalAlpha = alpha;
      if (star.layer === 2) {
        ctx.shadowColor = star.color;
        ctx.shadowBlur = 4;
      }
      ctx.fillStyle = star.color;
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  drawDataStreams(ctx) {
    ctx.save();
    ctx.font = '10px "Courier New", monospace';

    for (const stream of this.dataStreams) {
      for (let i = 0; i < stream.charCount; i++) {
        const charY = stream.y + i * stream.charSize;
        if (charY < 0 || charY > CONFIG.GAME_HEIGHT) continue;

        const alpha = i === 0 ? 1 : (1 - i / stream.charCount) * 0.6;
        const char = stream.chars[i % stream.chars.length];

        ctx.globalAlpha = alpha;
        ctx.fillStyle = i === 0 ? '#ffffff' : stream.color;
        if (i === 0) {
          ctx.shadowColor = stream.color;
          ctx.shadowBlur = 5;
        } else {
          ctx.shadowBlur = 0;
        }
        ctx.fillText(char, stream.x, charY);
      }
    }

    ctx.restore();
  }

  drawPulseRings(ctx) {
    const pulseCount = 2;
    for (let i = 0; i < pulseCount; i++) {
      const phase = (this.time * 0.5 + i / pulseCount) % 1;
      const x = CONFIG.GAME_WIDTH * (0.3 + i * 0.4);
      const y = CONFIG.GAME_HEIGHT * 0.4;
      const radius = 20 + phase * 200;
      const alpha = (1 - phase) * 0.15;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = this.themeColors.primary;
      ctx.lineWidth = 2;
      ctx.shadowColor = this.themeColors.primary;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  drawDustParticles(ctx) {
    ctx.save();
    for (const dust of this.dustParticles) {
      const alpha = dust.alpha * (0.6 + Math.sin(this.time * 2 + dust.pulse) * 0.4);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = this.theme ? this.theme.primary : '#ffffff';
      ctx.shadowColor = this.theme ? this.theme.primary : 'rgba(255,255,255,0.5)';
      ctx.shadowBlur = 3;
      ctx.beginPath();
      ctx.arc(dust.x, dust.y, dust.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawShootingStars(ctx) {
    ctx.save();
    for (const star of this.shootingStars) {
      if (!star.active) continue;
      const alpha = star.life / star.maxLife;

      // Trail
      if (star.trail.length > 1) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.lineCap = 'round';
        for (let i = 0; i < star.trail.length - 1; i++) {
          const t = i / star.trail.length;
          ctx.globalAlpha = alpha * t * 0.5;
          ctx.shadowColor = 'rgba(255, 255, 255, 0.8)';
          ctx.shadowBlur = 4;
          ctx.beginPath();
          ctx.moveTo(star.trail[i].x, star.trail[i].y);
          ctx.lineTo(star.trail[i + 1].x, star.trail[i + 1].y);
          ctx.stroke();
        }
      }

      // Head
      ctx.globalAlpha = alpha;
      ctx.shadowColor = 'rgba(255, 255, 255, 0.9)';
      ctx.shadowBlur = 8;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(star.x, star.y, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
