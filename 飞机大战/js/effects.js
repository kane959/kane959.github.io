class EffectsManager {
  constructor() {
    this.shakeX = 0;
    this.shakeY = 0;
    this.shakePower = 0;
    this.shakeDuration = 0;
    this.shakeTimer = 0;
    this.shakeActive = false;

    this.slowMotion = false;
    this.slowMotionFactor = 0.2;
    this.slowMotionDuration = 0;
    this.slowMotionTimer = 0;

    this.zoom = 1;
    this.targetZoom = 1;
    this.zoomDuration = 0;
    this.zoomTimer = 0;

    this.flashColor = null;
    this.flashAlpha = 0;
    this.flashDuration = 0;
    this.flashTimer = 0;

    this.rotation = 0;
    this.rotationShake = 0;

    this.timeScale = 1;
  }

  shake(power, duration) {
    this.shakePower = power;
    this.shakeDuration = duration;
    this.shakeTimer = duration;
    this.shakeActive = true;
  }

  startSlowMotion(factor = 0.2, duration = 1) {
    this.slowMotion = true;
    this.slowMotionFactor = factor;
    this.slowMotionDuration = duration;
    this.slowMotionTimer = duration;
  }

  stopSlowMotion() {
    this.slowMotion = false;
    this.timeScale = 1;
  }

  zoomTo(zoom, duration = 0.5) {
    this.targetZoom = zoom;
    this.zoomDuration = duration;
    this.zoomTimer = duration;
  }

  flash(color, alpha = 0.5, duration = 0.2) {
    this.flashColor = color;
    this.flashAlpha = alpha;
    this.flashDuration = duration;
    this.flashTimer = duration;
  }

  update(dt) {
    if (this.shakeActive) {
      this.shakeTimer -= dt * 1000;
      if (this.shakeTimer <= 0) {
        this.shakeActive = false;
        this.shakeX = 0;
        this.shakeY = 0;
      } else {
        const progress = this.shakeTimer / this.shakeDuration;
        const currentPower = this.shakePower * progress;
        this.shakeX = (Math.random() - 0.5) * currentPower * 2;
        this.shakeY = (Math.random() - 0.5) * currentPower * 2;
        this.rotationShake = (Math.random() - 0.5) * currentPower * 0.5;
      }
    } else {
      this.rotationShake *= 0.9;
    }

    if (this.slowMotion) {
      this.slowMotionTimer -= dt;
      if (this.slowMotionTimer <= 0) {
        this.slowMotion = false;
        this.timeScale = 1;
      } else {
        this.timeScale = this.slowMotionFactor;
      }
    }

    if (this.zoomTimer > 0) {
      this.zoomTimer -= dt;
      const progress = 1 - this.zoomTimer / this.zoomDuration;
      this.zoom = Utils.lerp(this.zoom, this.targetZoom, progress);
      if (this.zoomTimer <= 0) {
        this.zoom = this.targetZoom;
      }
    }

    if (this.flashTimer > 0) {
      this.flashTimer -= dt;
      const progress = this.flashTimer / this.flashDuration;
      this.flashAlpha = 0.5 * progress;
    }

    this.rotation = this.rotationShake * (Math.PI / 180);
  }

  applyPreRender(ctx, canvas) {
    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;

    ctx.save();
    ctx.translate(centerX + this.shakeX, centerY + this.shakeY);
    ctx.rotate(this.rotation);
    ctx.scale(this.zoom, this.zoom);
    ctx.translate(-centerX, -centerY);
  }

  applyPostRender(ctx, canvas) {
    if (this.flashTimer > 0 && this.flashColor) {
      ctx.save();
      ctx.globalAlpha = this.flashAlpha;
      ctx.fillStyle = this.flashColor;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.restore();
    }

    if (this.slowMotion) {
      const time = Date.now() / 1000;
      const pulse = 0.5 + Math.sin(time * 2) * 0.5;
      const alpha = 0.12 + pulse * 0.06;

      ctx.save();

      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#7b00ff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const gradient = ctx.createRadialGradient(
        canvas.width / 2, canvas.height / 2, canvas.width * 0.2,
        canvas.width / 2, canvas.height / 2, canvas.width * 0.8
      );
      gradient.addColorStop(0, 'rgba(123, 0, 255, 0)');
      gradient.addColorStop(0.5, 'rgba(123, 0, 255, 0.08)');
      gradient.addColorStop(1, 'rgba(60, 0, 120, 0.18)');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.globalAlpha = 0.06;
      for (let y = 0; y < canvas.height; y += 3) {
        const scanAlpha = 0.06 + Math.sin(y * 0.5 + time * 3) * 0.03;
        ctx.globalAlpha = scanAlpha;
        ctx.fillStyle = '#9933ff';
        ctx.fillRect(0, y, canvas.width, 1.5);
      }

      ctx.restore();
    }

    // Persistent CRT scanlines (subtle)
    const time = Date.now() / 1000;
    ctx.save();
    ctx.globalAlpha = 0.04;
    ctx.fillStyle = '#000000';
    for (let y = 0; y < canvas.height; y += 3) {
      ctx.fillRect(0, y, canvas.width, 1);
    }
    // Occasional brighter scanline
    const brightLine = Math.floor((time * 60) % canvas.height);
    ctx.globalAlpha = 0.06;
    ctx.fillRect(0, brightLine, canvas.width, 2);
    ctx.restore();

    ctx.restore();
  }

  getTimeScale() {
    return this.timeScale;
  }

  reset() {
    this.shakeActive = false;
    this.shakeX = 0;
    this.shakeY = 0;
    this.shakePower = 0;
    this.slowMotion = false;
    this.timeScale = 1;
    this.zoom = 1;
    this.targetZoom = 1;
    this.flashTimer = 0;
    this.rotation = 0;
    this.rotationShake = 0;
  }
}
