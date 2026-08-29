class GlitchManager {
  constructor() {
    this.active = true;
    this.intensity = 0;
    this.targetIntensity = 0;
    this.timer = 0;
    this.screenGlitchTimer = 0;
    this.screenGlitchActive = false;
    this.screenGlitchDuration = 0;

    this.glitchOffsetX = 0;
    this.glitchOffsetY = 0;
    this.rgbSplit = 0;

    this.scanlineOffset = 0;
    this.noiseCanvas = null;
    this.noiseData = null;

    this.textGlitchTimer = 0;
    this.textGlitchActive = false;

    this.initNoise();
  }

  initNoise() {
    this.noiseCanvas = document.createElement('canvas');
    this.noiseCanvas.width = 200;
    this.noiseCanvas.height = 200;
    const ctx = this.noiseCanvas.getContext('2d');
    const imageData = ctx.createImageData(200, 200);
    const data = imageData.data;

    for (let i = 0; i < data.length; i += 4) {
      const val = Math.random() * 255;
      data[i] = val;
      data[i + 1] = val;
      data[i + 2] = val;
      data[i + 3] = Math.random() * 50;
    }

    ctx.putImageData(imageData, 0, 0);
  }

  setIntensity(intensity, duration = 0) {
    this.targetIntensity = intensity;
    if (duration > 0) {
      this.timer = duration;
    }
  }

  triggerScreenGlitch(duration, intensity = 1) {
    this.screenGlitchActive = true;
    this.screenGlitchDuration = duration;
    this.targetIntensity = intensity;
    this.intensity = intensity;
  }

  update(dt) {
    if (this.timer > 0) {
      this.timer -= dt * 1000;
      if (this.timer <= 0) {
        this.targetIntensity = 0;
      }
    }

    this.intensity = Utils.lerp(this.intensity, this.targetIntensity, dt * 5);

    if (this.intensity > 0.1) {
      this.glitchOffsetX = (Math.random() - 0.5) * 10 * this.intensity;
      this.glitchOffsetY = (Math.random() - 0.5) * 5 * this.intensity;
      this.rgbSplit = 2 + Math.random() * 4 * this.intensity;
    } else {
      this.glitchOffsetX = 0;
      this.glitchOffsetY = 0;
      this.rgbSplit = 0;
    }

    if (this.screenGlitchActive) {
      this.screenGlitchDuration -= dt * 1000;
      if (this.screenGlitchDuration <= 0) {
        this.screenGlitchActive = false;
      }
    }

    this.scanlineOffset += dt * 100;
    if (this.scanlineOffset > 10) this.scanlineOffset = 0;

    this.textGlitchTimer -= dt * 1000;
    if (this.textGlitchTimer <= 0) {
      this.textGlitchActive = !this.textGlitchActive;
      this.textGlitchTimer = 100 + Math.random() * 500;
    }
  }

  applyPreRender(ctx) {
    if (this.intensity < 0.1) return;

    ctx.save();
    ctx.translate(this.glitchOffsetX, this.glitchOffsetY);
  }

  applyPostRender(ctx, canvas) {
    if (this.intensity < 0.05 && !this.screenGlitchActive) return;

    const width = canvas.width;
    const height = canvas.height;

    if (this.rgbSplit > 0.5) {
      const imageData = ctx.getImageData(0, 0, width, height);
      const data = imageData.data;
      const split = Math.floor(this.rgbSplit);

      for (let y = 0; y < height; y++) {
        const rowOffset = y * width * 4;
        for (let x = 0; x < width; x++) {
          const i = rowOffset + x * 4;
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];

          const leftX = Math.max(0, x - split);
          const rightX = Math.min(width - 1, x + split);

          const leftI = rowOffset + leftX * 4;
          const rightI = rowOffset + rightX * 4;

          data[i] = data[leftI];
          data[i + 2] = data[rightI + 2];
        }
      }

      ctx.putImageData(imageData, 0, 0);
    }

    if (this.screenGlitchActive) {
      const glitchLines = Math.floor(5 + this.intensity * 10);
      for (let i = 0; i < glitchLines; i++) {
        const y = Math.random() * height;
        const lineHeight = 1 + Math.random() * 5;
        const offset = (Math.random() - 0.5) * 30 * this.intensity;

        const imageData = ctx.getImageData(0, y, width, lineHeight);
        ctx.putImageData(imageData, offset, y);
      }
    }

    if (this.intensity > 0.3) {
      ctx.save();
      ctx.globalAlpha = 0.05 * this.intensity;
      ctx.globalCompositeOperation = 'overlay';
      const patternWidth = 100;
      const patternHeight = 100;
      for (let y = 0; y < height; y += patternHeight) {
        for (let x = 0; x < width; x += patternWidth) {
          ctx.drawImage(
            this.noiseCanvas,
            0, 0, patternWidth, patternHeight,
            x, y, patternWidth, patternHeight
          );
        }
      }
      ctx.restore();
    }

    ctx.restore();
  }

  drawScanlines(ctx, width, height) {
    ctx.save();
    ctx.globalAlpha = 0.08;
    ctx.fillStyle = '#000000';

    const lineSpacing = 4;
    for (let y = this.scanlineOffset; y < height; y += lineSpacing) {
      ctx.fillRect(0, y, width, 1);
    }

    ctx.restore();
  }

  isTextGlitching() {
    return this.textGlitchActive;
  }

  getGlitchTextOffset() {
    if (!this.textGlitchActive) return { x: 0, y: 0 };
    return {
      x: (Math.random() - 0.5) * 3,
      y: (Math.random() - 0.5) * 2,
    };
  }
}
