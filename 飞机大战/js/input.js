class InputManager {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = {};
    this.mouse = {
      x: 0,
      y: 0,
      down: false,
      justPressed: false,
      justReleased: false,
    };
    this.dragOffset = { x: 0, y: 0 };
    this.isDragging = false;

    this.keyJustPressed = {};
    this.keyJustReleased = {};

    this.joystick = {
      up: false,
      down: false,
      left: false,
      right: false,
    };

    this.isMobile = this.detectMobile();

    // 移动端：手指拖动飞机跟随（目标点，飞机显示在手指上方避免遮挡）
    this.dragActive = false;
    this.dragTouchId = null;
    this.dragTarget = { x: CONFIG.GAME_WIDTH / 2, y: CONFIG.GAME_HEIGHT - 120 };
    this.dragFingerOffset = 55;

    this.buttons = {
      ultimate: {
        x: CONFIG.GAME_WIDTH - 58,
        y: CONFIG.GAME_HEIGHT - 130,
        radius: 42,
        active: false,
        touchId: null,
      },
      bomb: {
        x: CONFIG.GAME_WIDTH - 58,
        y: CONFIG.GAME_HEIGHT - 222,
        radius: 34,
        active: false,
        touchId: null,
      },
    };

    this.ultimatePressed = false;
    this.bombPressed = false;

    // 由 game.render 每帧写入，用于画布按钮显示状态
    this.hudState = {
      ultimateReady: false,
      bombs: 0,
    };

    this.bindEvents();
  }

  detectMobile() {
    return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) ||
           (window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  }

  bindEvents() {
    window.addEventListener('keydown', (e) => {
      if (!this.keys[e.code]) {
        this.keyJustPressed[e.code] = true;
      }
      this.keys[e.code] = true;

      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
      this.keyJustReleased[e.code] = true;
    });

    this.canvas.addEventListener('mousedown', (e) => {
      if (this.isMobile) return;
      this.mouse.down = true;
      this.mouse.justPressed = true;
      const pos = this.getCanvasPos(e.clientX, e.clientY);
      this.mouse.x = pos.x;
      this.mouse.y = pos.y;
      this.isDragging = true;
      this.dragOffset.x = 0;
      this.dragOffset.y = 0;
    });

    this.canvas.addEventListener('mousemove', (e) => {
      if (this.isMobile) return;
      const pos = this.getCanvasPos(e.clientX, e.clientY);
      if (this.isDragging) {
        this.dragOffset.x = pos.x - this.mouse.x;
        this.dragOffset.y = pos.y - this.mouse.y;
      }
      this.mouse.x = pos.x;
      this.mouse.y = pos.y;
    });

    window.addEventListener('mouseup', (e) => {
      if (this.mouse.down) {
        this.mouse.justReleased = true;
      }
      this.mouse.down = false;
      this.isDragging = false;
    });

    this.canvas.addEventListener('touchstart', (e) => {
      e.preventDefault();
      for (let i = 0; i < e.changedTouches.length; i++) {
        const touch = e.changedTouches[i];
        const pos = this.getCanvasPos(touch.clientX, touch.clientY);
        this.handleTouchStart(touch.identifier, pos.x, pos.y);
      }
    }, { passive: false });

    this.canvas.addEventListener('touchmove', (e) => {
      e.preventDefault();
      for (let i = 0; i < e.changedTouches.length; i++) {
        const touch = e.changedTouches[i];
        const pos = this.getCanvasPos(touch.clientX, touch.clientY);
        this.handleTouchMove(touch.identifier, pos.x, pos.y);
      }
    }, { passive: false });

    this.canvas.addEventListener('touchend', (e) => {
      e.preventDefault();
      for (let i = 0; i < e.changedTouches.length; i++) {
        const touch = e.changedTouches[i];
        this.handleTouchEnd(touch.identifier);
      }
    }, { passive: false });

    this.canvas.addEventListener('touchcancel', (e) => {
      e.preventDefault();
      for (let i = 0; i < e.changedTouches.length; i++) {
        const touch = e.changedTouches[i];
        this.handleTouchEnd(touch.identifier);
      }
    }, { passive: false });
  }

  handleTouchStart(id, x, y) {
    if (!this.buttons.ultimate.active && this.isInButton(x, y, this.buttons.ultimate)) {
      this.buttons.ultimate.active = true;
      this.buttons.ultimate.touchId = id;
      this.ultimatePressed = true;
      return;
    }

    if (!this.buttons.bomb.active && this.isInButton(x, y, this.buttons.bomb)) {
      this.buttons.bomb.active = true;
      this.buttons.bomb.touchId = id;
      this.bombPressed = true;
      return;
    }

    if (!this.dragActive) {
      this.dragActive = true;
      this.dragTouchId = id;
      this.updateDragTarget(x, y);
    }
  }

  updateDragTarget(x, y) {
    this.dragTarget.x = x;
    this.dragTarget.y = y - this.dragFingerOffset;
  }

  handleTouchMove(id, x, y) {
    if (this.dragActive && this.dragTouchId === id) {
      this.updateDragTarget(x, y);
    }
  }

  handleTouchEnd(id) {
    if (this.dragActive && this.dragTouchId === id) {
      this.dragActive = false;
      this.dragTouchId = null;
    }

    if (this.buttons.ultimate.active && this.buttons.ultimate.touchId === id) {
      this.buttons.ultimate.active = false;
      this.buttons.ultimate.touchId = null;
    }

    if (this.buttons.bomb.active && this.buttons.bomb.touchId === id) {
      this.buttons.bomb.active = false;
      this.buttons.bomb.touchId = null;
    }
  }

  isInButton(x, y, button) {
    const dx = x - button.x;
    const dy = y - button.y;
    return Math.sqrt(dx * dx + dy * dy) <= button.radius;
  }

  getCanvasPos(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = this.canvas.width / rect.width;
    const scaleY = this.canvas.height / rect.height;
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
    };
  }

  update() {
    this.joystick.up = this.keys['KeyW'] || this.keys['ArrowUp'];
    this.joystick.down = this.keys['KeyS'] || this.keys['ArrowDown'];
    this.joystick.left = this.keys['KeyA'] || this.keys['ArrowLeft'];
    this.joystick.right = this.keys['KeyD'] || this.keys['ArrowRight'];

    this.mouse.justPressed = false;
    this.mouse.justReleased = false;
    this.keyJustPressed = {};
    this.keyJustReleased = {};
    this.dragOffset.x = 0;
    this.dragOffset.y = 0;

    if (this.ultimatePressed) {
      this.keyJustPressed['Space'] = true;
      this.ultimatePressed = false;
    }
    if (this.bombPressed) {
      this.keyJustPressed['KeyB'] = true;
      this.bombPressed = false;
    }
  }

  isKeyDown(code) {
    return !!this.keys[code];
  }

  wasKeyPressed(code) {
    return !!this.keyJustPressed[code];
  }

  wasKeyReleased(code) {
    return !!this.keyJustReleased[code];
  }

  getMoveDirection() {
    let dx = 0;
    let dy = 0;

    if (this.joystick.left) dx -= 1;
    if (this.joystick.right) dx += 1;
    if (this.joystick.up) dy -= 1;
    if (this.joystick.down) dy += 1;

    const len = Math.sqrt(dx * dx + dy * dy);
    if (len > 1) {
      dx /= len;
      dy /= len;
    }

    return { x: dx, y: dy };
  }

  isPointerActive() {
    if (this.isMobile) return false;
    return this.mouse.down;
  }

  getPointerPos() {
    return { x: this.mouse.x, y: this.mouse.y };
  }

  isPointerDown() {
    return this.isPointerActive();
  }

  wasPointerPressed() {
    return this.mouse.justPressed;
  }

  draw(ctx) {
    if (!this.isMobile) return;

    if (this.dragActive) {
      ctx.save();
      ctx.globalAlpha = 0.35;
      ctx.strokeStyle = '#00f0ff';
      ctx.lineWidth = 2;
      ctx.shadowColor = '#00f0ff';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(this.dragTarget.x, this.dragTarget.y, 18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    const defs = {
      ultimate: { color: '#ff00aa', label: '大招' },
      bomb: { color: '#ffee00', label: '炸弹' },
    };

    for (const key of ['ultimate', 'bomb']) {
      const btn = this.buttons[key];
      const def = defs[key];
      const ready = key === 'ultimate' ? this.hudState.ultimateReady : this.hudState.bombs > 0;

      ctx.save();
      ctx.globalAlpha = btn.active ? 0.7 : (ready ? 0.55 : 0.28);
      ctx.strokeStyle = btn.active ? '#ffffff' : def.color;
      ctx.lineWidth = 3;
      ctx.shadowColor = btn.active ? '#ffffff' : def.color;
      ctx.shadowBlur = 15;
      ctx.beginPath();
      ctx.arc(btn.x, btn.y, btn.radius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = btn.active ? 0.5 : (ready ? 0.3 : 0.14);
      ctx.fillStyle = def.color;
      ctx.beginPath();
      ctx.arc(btn.x, btn.y, btn.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = ready ? 1 : 0.5;
      ctx.fillStyle = ready ? '#ffffff' : '#8899aa';
      ctx.font = 'bold 15px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowBlur = 0;
      ctx.fillText(def.label, btn.x, btn.y - (key === 'bomb' ? 6 : 0));

      if (key === 'bomb') {
        ctx.font = 'bold 12px sans-serif';
        ctx.fillText('×' + this.hudState.bombs, btn.x, btn.y + 12);
      }

      ctx.restore();
    }
  }
}