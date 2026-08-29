const Neon = {
  drawGlowRect(ctx, x, y, width, height, color, glowColor, glowSize = 15) {
    ctx.save();
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = glowSize;
    ctx.fillStyle = color;
    ctx.fillRect(x, y, width, height);
    ctx.restore();
  },

  drawGlowCircle(ctx, x, y, radius, color, glowColor, glowSize = 20) {
    ctx.save();
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = glowSize;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  },

  drawMultiGlowCircle(ctx, x, y, radius, color, glowColor) {
    ctx.save();
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 30;
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.6;
    ctx.beginPath();
    ctx.arc(x, y, radius * 1.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowBlur = 15;
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowBlur = 5;
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x, y, radius * 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  },

  drawGlowLine(ctx, x1, y1, x2, y2, color, glowColor, lineWidth = 2, glowSize = 10) {
    ctx.save();
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = glowSize;
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.restore();
  },

  drawGlowText(ctx, text, x, y, color, glowColor, fontSize = 16, glowSize = 10, align = 'center') {
    ctx.save();
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = glowSize;
    ctx.fillStyle = color;
    ctx.font = `bold ${fontSize}px "Courier New", monospace`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y);
    ctx.restore();
  },

  drawGlowPolygon(ctx, points, color, glowColor, glowSize = 15) {
    if (points.length < 3) return;
    ctx.save();
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = glowSize;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) {
      ctx.lineTo(points[i].x, points[i].y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  },

  drawHoloPanel(ctx, x, y, width, height, color = '#00f0ff', alpha = 0.15) {
    ctx.save();
    const cornerSize = 10;

    ctx.fillStyle = Utils.hexToRgba('#0a0a2e', alpha + 0.5);
    ctx.fillRect(x, y, width, height);

    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.shadowColor = color;
    ctx.shadowBlur = 10;

    ctx.beginPath();
    ctx.moveTo(x + cornerSize, y);
    ctx.lineTo(x + width - cornerSize, y);
    ctx.moveTo(x + width, y + cornerSize);
    ctx.lineTo(x + width, y + height - cornerSize);
    ctx.moveTo(x + width - cornerSize, y + height);
    ctx.lineTo(x + cornerSize, y + height);
    ctx.moveTo(x, y + height - cornerSize);
    ctx.lineTo(x, y + cornerSize);
    ctx.stroke();

    ctx.globalAlpha = 0.3;
    ctx.fillStyle = color;
    ctx.fillRect(x, y + height / 2 - 0.5, width, 1);
    ctx.restore();
  },

  drawProgressBar(ctx, x, y, width, height, progress, fillColor, glowColor, bgColor = 'rgba(0,0,0,0.5)') {
    ctx.save();

    ctx.fillStyle = bgColor;
    ctx.strokeStyle = glowColor;
    ctx.lineWidth = 1;
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 5;
    ctx.fillRect(x, y, width, height);
    ctx.strokeRect(x, y, width, height);

    const fillWidth = Math.max(0, Math.min(width, width * progress));
    if (fillWidth > 0) {
      ctx.shadowBlur = 10;
      const gradient = ctx.createLinearGradient(x, y, x + fillWidth, y);
      gradient.addColorStop(0, fillColor);
      gradient.addColorStop(1, Utils.hexToRgba(fillColor, 0.7));
      ctx.fillStyle = gradient;
      ctx.fillRect(x, y, fillWidth, height);

      const shineX = x + fillWidth * 0.3;
      ctx.globalAlpha = 0.4;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(shineX - 2, y, 4, height);
    }

    ctx.restore();
  },

  drawGradientPolygon(ctx, points, colorTop, colorBottom) {
    if (points.length < 3) return;
    let minY = Infinity, maxY = -Infinity;
    for (const p of points) {
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
    const gradient = ctx.createLinearGradient(0, minY, 0, maxY);
    gradient.addColorStop(0, colorTop);
    gradient.addColorStop(0.5, Utils.hexToRgba(colorTop, 0.8));
    gradient.addColorStop(1, colorBottom);
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) {
      ctx.lineTo(points[i].x, points[i].y);
    }
    ctx.closePath();
    ctx.fill();
  },

  drawPanelLines(ctx, points, count, color, alpha = 0.3) {
    if (points.length < 3) return;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) {
      ctx.lineTo(points[i].x, points[i].y);
    }
    ctx.closePath();
    ctx.clip();

    let minY = Infinity, maxY = -Infinity;
    for (const p of points) {
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
    const spacing = (maxY - minY) / (count + 1);
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    for (let i = 1; i <= count; i++) {
      const y = minY + spacing * i;
      ctx.beginPath();
      ctx.moveTo(-100, y);
      ctx.lineTo(100, y);
      ctx.stroke();
    }
    ctx.restore();
  },

  drawEnergyVein(ctx, time, points, color, alpha = 0.4) {
    if (points.length < 3) return;
    let minY = Infinity, maxY = -Infinity, centerX = 0;
    for (const p of points) {
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
      centerX += p.x;
    }
    centerX /= points.length;
    const pulse = Math.sin(time * 4) * 0.3 + 0.7;
    ctx.save();
    ctx.globalAlpha = alpha * pulse;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.shadowColor = color;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.moveTo(centerX, minY);
    ctx.lineTo(centerX, maxY);
    ctx.stroke();
    ctx.restore();
  },

  drawEnergyRing(ctx, cx, cy, radius, time, color, glowColor, segments = 8) {
    const segAngle = (Math.PI * 2) / segments;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 10;
    ctx.lineCap = 'round';
    for (let i = 0; i < segments; i++) {
      const alpha = 0.3 + Math.sin(time * 3 + i * 0.8) * 0.3;
      ctx.globalAlpha = Math.max(0.1, alpha);
      const startAngle = time * 1.5 + i * segAngle;
      const endAngle = startAngle + segAngle * 0.6;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, startAngle, endAngle);
      ctx.stroke();
    }
    ctx.restore();
  },

  drawMetallicHighlight(ctx, points, color, alpha = 0.3) {
    if (points.length < 3) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.shadowColor = color;
    ctx.shadowBlur = 4;
    ctx.beginPath();
    ctx.moveTo(points[0].x + 2, points[0].y + 2);
    for (let i = 1; i < Math.min(3, points.length); i++) {
      ctx.lineTo(points[i].x, points[i].y + 1);
    }
    ctx.stroke();
    ctx.restore();
  },
};
