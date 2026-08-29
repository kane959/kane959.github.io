'use strict';

// ============ 常量 ============
const TILE = 40, COLS = 13, ROWS = 13;
const W = TILE * COLS, H = TILE * ROWS;
const T_EMPTY = 0, T_BRICK = 1, T_STEEL = 2, T_BASE = 3;
const DIR_UP = 0, DIR_RIGHT = 1, DIR_DOWN = 2, DIR_LEFT = 3;
const DIR_VEC = [[0,-1],[1,0],[0,1],[-1,0]];

// ============ 状态 ============
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;

const state = {
    mode: 0, players: 1,
    map: [], tanks: [], bullets: [], explosions: [],
    enemiesLeft: 0, enemySpawnTimer: 0,
    baseAlive: true, lastTime: 0,
};

const keys = {};
window.addEventListener('keydown', e => {
    keys[e.code] = true;
    if (['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)) e.preventDefault();
});
window.addEventListener('keyup', e => { keys[e.code] = false; });

// ============ 地图布局 ============
const MAP_LAYOUT = [
    ".............",
    ".BB.BB.BB.BB.",
    ".BB.BB.BB.BB.",
    ".............",
    ".BB.SS.SS.BB.",
    ".BB.SS.SS.BB.",
    ".............",
    ".BB.BB.BB.BB.",
    ".BB.BB.BB.BB.",
    ".............",
    ".....BBB.....",
    ".....B#B.....",
    ".....BBB.....",
];

function buildMap() {
    state.map = [];
    for (let r = 0; r < ROWS; r++) {
        const row = [];
        for (let c = 0; c < COLS; c++) {
            const ch = MAP_LAYOUT[r][c];
            row.push(ch === 'B' ? T_BRICK : ch === 'S' ? T_STEEL : ch === '#' ? T_BASE : T_EMPTY);
        }
        state.map.push(row);
    }
    state.baseAlive = true;
}

// ============ 工具 ============
function rectsOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
    return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

function hitMap(x, y, w, h) {
    const c1 = Math.floor(x / TILE), c2 = Math.floor((x + w - 1) / TILE);
    const r1 = Math.floor(y / TILE), r2 = Math.floor((y + h - 1) / TILE);
    for (let r = r1; r <= r2; r++) {
        for (let c = c1; c <= c2; c++) {
            if (r < 0 || c < 0 || r >= ROWS || c >= COLS) return true;
            const t = state.map[r][c];
            if (t === T_BRICK || t === T_STEEL || t === T_BASE) return true;
        }
    }
    return false;
}

function mapHitBullet(x, y, w, h) {
    const c1 = Math.floor(x / TILE), c2 = Math.floor((x + w - 1) / TILE);
    const r1 = Math.floor(y / TILE), r2 = Math.floor((y + h - 1) / TILE);
    for (let r = r1; r <= r2; r++) {
        for (let c = c1; c <= c2; c++) {
            if (r < 0 || c < 0 || r >= ROWS || c >= COLS) continue;
            const t = state.map[r][c];
            if (t !== T_EMPTY) return { r, c, type: t };
        }
    }
    return null;
}

function explode(x, y, count) {
    for (let i = 0; i < count; i++) {
        state.explosions.push(new Particle(x, y, 4 + Math.random() * 4));
    }
}

function playerSpawn(id) {
    return id === 0
        ? [3 * TILE + 2, 12 * TILE + 2]
        : [9 * TILE + 2, 12 * TILE + 2];
}

function enemySpawnPoints() {
    return [[0, 0], [6 * TILE, 0], [12 * TILE, 0]];
}

function shade(hex, amt) {
    const c = hex.replace('#','');
    const num = parseInt(c, 16);
    let r = Math.max(0, Math.min(255, (num >> 16) + amt));
    let g = Math.max(0, Math.min(255, ((num >> 8) & 0xff) + amt));
    let b = Math.max(0, Math.min(255, (num & 0xff) + amt));
    return '#' + ((r << 16) | (g << 8) | b).toString(16).padStart(6, '0');
}


// ============ Tank ============
class Tank {
    constructor(x, y, opts) {
        this.x = x; this.y = y;
        this.w = TILE - 4; this.h = TILE - 4;
        this.dir = opts.dir ?? DIR_UP;
        this.speed = opts.speed ?? 90;
        this.color = opts.color;
        this.isPlayer = !!opts.isPlayer;
        this.playerId = opts.playerId ?? 0;
        this.lives = opts.lives ?? 3;
        this.score = 0;
        this.dead = false;
        this.cooldown = 0;
        this.fireDelay = opts.fireDelay ?? 0.5;
        this.bulletSpeed = opts.bulletSpeed ?? 240;
        this.spawnInvuln = 1.5;
        this.aiDirTimer = 0;
        this.aiFireTimer = Math.random() * 1.5;
    }

    get cx() { return this.x + this.w / 2; }
    get cy() { return this.y + this.h / 2; }

    tryMove(dx, dy, dt) {
        const nx = this.x + dx * this.speed * dt;
        const ny = this.y + dy * this.speed * dt;
        if (nx < 0 || nx + this.w > W || ny < 0 || ny + this.h > H) return false;
        if (hitMap(nx, ny, this.w, this.h)) return false;
        for (const t of state.tanks) {
            if (t === this || t.dead) continue;
            if (rectsOverlap(nx, ny, this.w, this.h, t.x, t.y, t.w, t.h)) return false;
        }
        this.x = nx; this.y = ny;
        return true;
    }

    move(dir, dt) {
        this.dir = dir;
        const [dx, dy] = DIR_VEC[dir];
        if (dx !== 0) {
            const half = TILE / 2;
            const target = Math.round(this.y / half) * half;
            if (Math.abs(this.y - target) < this.speed * dt) this.y = target;
            else this.y += Math.sign(target - this.y) * this.speed * dt * 0.6;
        } else if (dy !== 0) {
            const half = TILE / 2;
            const target = Math.round(this.x / half) * half;
            if (Math.abs(this.x - target) < this.speed * dt) this.x = target;
            else this.x += Math.sign(target - this.x) * this.speed * dt * 0.6;
        }
        this.tryMove(dx, dy, dt);
    }

    fire() {
        if (this.cooldown > 0 || this.dead) return;
        this.cooldown = this.fireDelay;
        const [dx, dy] = DIR_VEC[this.dir];
        const bx = this.cx + dx * (this.w / 2);
        const by = this.cy + dy * (this.h / 2);
        state.bullets.push(new Bullet(bx, by, this.dir, this.bulletSpeed, this, this.isPlayer));
    }

    update(dt) {
        if (this.dead) return;
        this.cooldown = Math.max(0, this.cooldown - dt);
        this.spawnInvuln = Math.max(0, this.spawnInvuln - dt);
        if (this.isPlayer) this.updatePlayer(dt);
        else this.updateAI(dt);
    }

    updatePlayer(dt) {
        const km = this.playerId === 0
            ? { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', fire: 'KeyJ' }
            : { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', fire: 'Space' };
        if (keys[km.up]) this.move(DIR_UP, dt);
        else if (keys[km.down]) this.move(DIR_DOWN, dt);
        else if (keys[km.left]) this.move(DIR_LEFT, dt);
        else if (keys[km.right]) this.move(DIR_RIGHT, dt);
        if (keys[km.fire]) this.fire();
    }

    updateAI(dt) {
        this.aiDirTimer -= dt;
        this.aiFireTimer -= dt;
        if (this.aiDirTimer <= 0) {
            const targets = state.tanks.filter(t => t.isPlayer && !t.dead);
            let newDir;
            if (Math.random() < 0.35 && targets.length) {
                const tgt = targets[Math.floor(Math.random() * targets.length)];
                const dx = tgt.cx - this.cx, dy = tgt.cy - this.cy;
                if (Math.abs(dx) > Math.abs(dy)) newDir = dx > 0 ? DIR_RIGHT : DIR_LEFT;
                else newDir = dy > 0 ? DIR_DOWN : DIR_UP;
            } else {
                newDir = Math.floor(Math.random() * 4);
            }
            this.dir = newDir;
            this.aiDirTimer = 0.8 + Math.random() * 1.6;
        }
        const [dx, dy] = DIR_VEC[this.dir];
        const moved = this.tryMove(dx, dy, dt);
        if (!moved) this.aiDirTimer = 0;
        if (this.aiFireTimer <= 0) {
            this.fire();
            this.aiFireTimer = 1.0 + Math.random() * 1.5;
        }
    }

    hit() {
        if (this.spawnInvuln > 0) return false;
        if (this.isPlayer) {
            this.lives--;
            explode(this.cx, this.cy, 20);
            if (this.lives <= 0) {
                this.dead = true;
            } else {
                const [rx, ry] = playerSpawn(this.playerId);
                this.x = rx; this.y = ry; this.dir = DIR_UP;
                this.spawnInvuln = 2;
            }
        } else {
            this.dead = true;
            explode(this.cx, this.cy, 24);
        }
        return true;
    }

    draw() {
        if (this.dead) return;
        const flash = this.spawnInvuln > 0 && Math.floor(this.spawnInvuln * 10) % 2 === 0;
        if (flash) ctx.globalAlpha = 0.4;
        drawTank(ctx, this.x, this.y, this.w, this.h, this.dir, this.color, this.isPlayer);
        ctx.globalAlpha = 1;
    }
}

// ============ Bullet ============
class Bullet {
    constructor(x, y, dir, speed, owner, fromPlayer) {
        this.x = x - 3; this.y = y - 3;
        this.w = 6; this.h = 6;
        this.dir = dir; this.speed = speed;
        this.owner = owner; this.fromPlayer = fromPlayer;
        this.dead = false;
    }

    update(dt) {
        const [dx, dy] = DIR_VEC[this.dir];
        this.x += dx * this.speed * dt;
        this.y += dy * this.speed * dt;

        if (this.x < 0 || this.x > W || this.y < 0 || this.y > H) {
            this.dead = true; explode(this.x, this.y, 8); return;
        }

        const hit = mapHitBullet(this.x, this.y, this.w, this.h);
        if (hit) {
            if (hit.type === T_BRICK) {
                state.map[hit.r][hit.c] = T_EMPTY;
                explode(this.x + 3, this.y + 3, 10);
                this.dead = true; return;
            } else if (hit.type === T_STEEL) {
                explode(this.x + 3, this.y + 3, 8);
                this.dead = true; return;
            } else if (hit.type === T_BASE) {
                state.map[hit.r][hit.c] = T_EMPTY;
                state.baseAlive = false;
                explode(hit.c * TILE + TILE/2, hit.r * TILE + TILE/2, 40);
                this.dead = true;
                gameOver(false);
                return;
            }
        }

        for (const t of state.tanks) {
            if (t === this.owner || t.dead) continue;
            if (this.fromPlayer === t.isPlayer) continue;
            if (rectsOverlap(this.x, this.y, this.w, this.h, t.x, t.y, t.w, t.h)) {
                if (t.hit()) {
                    if (this.fromPlayer && !t.isPlayer) this.owner.score += 100;
                }
                this.dead = true;
                return;
            }
        }

        for (const b of state.bullets) {
            if (b === this || b.dead) continue;
            if (rectsOverlap(this.x, this.y, this.w, this.h, b.x, b.y, b.w, b.h)) {
                this.dead = b.dead = true;
                explode(this.x, this.y, 8);
                return;
            }
        }
    }

    draw() {
        ctx.fillStyle = '#fff';
        ctx.fillRect(this.x, this.y, this.w, this.h);
        ctx.fillStyle = '#f5c518';
        ctx.fillRect(this.x + 1, this.y + 1, this.w - 2, this.h - 2);
    }
}

// ============ Particle ============
class Particle {
    constructor(x, y, size) {
        this.x = x; this.y = y;
        const a = Math.random() * Math.PI * 2;
        const s = 40 + Math.random() * 80;
        this.vx = Math.cos(a) * s;
        this.vy = Math.sin(a) * s;
        this.life = 0.4 + Math.random() * 0.3;
        this.max = this.life;
        this.size = size;
        this.hue = 20 + Math.random() * 40;
    }
    update(dt) {
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        this.vx *= 0.9; this.vy *= 0.9;
        this.life -= dt;
    }
    draw() {
        const t = this.life / this.max;
        ctx.fillStyle = `hsla(${this.hue}, 100%, ${50 + t*30}%, ${t})`;
        const s = this.size * t;
        ctx.fillRect(this.x - s/2, this.y - s/2, s, s);
    }
}


// ============ 绘制 ============
function drawTank(ctx, x, y, w, h, dir, color, isPlayer) {
    ctx.save();
    ctx.translate(x + w/2, y + h/2);
    ctx.rotate(dir * Math.PI / 2);
    ctx.translate(-w/2, -h/2);

    ctx.fillStyle = '#222';
    ctx.fillRect(0, 2, 5, h - 4);
    ctx.fillRect(w - 5, 2, 5, h - 4);
    ctx.fillStyle = '#444';
    for (let i = 0; i < 4; i++) {
        ctx.fillRect(0, 4 + i * (h - 8) / 3, 5, 2);
        ctx.fillRect(w - 5, 4 + i * (h - 8) / 3, 5, 2);
    }

    ctx.fillStyle = color;
    ctx.fillRect(5, 4, w - 10, h - 8);
    ctx.fillStyle = shade(color, 30);
    ctx.fillRect(5, 4, w - 10, 3);
    ctx.fillStyle = shade(color, -30);
    ctx.fillRect(5, h - 7, w - 10, 3);

    ctx.fillStyle = shade(color, -10);
    ctx.fillRect(w/2 - 5, h/2 - 5, 10, 10);
    ctx.fillStyle = '#111';
    ctx.fillRect(w/2 - 2, 0, 4, h/2 - 2);

    if (isPlayer) {
        ctx.fillStyle = '#fff';
        ctx.fillRect(w/2 - 1, h/2 - 1, 2, 2);
    }
    ctx.restore();
}

function drawMap() {
    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
            const t = state.map[r][c];
            const x = c * TILE, y = r * TILE;
            if (t === T_BRICK) drawBrick(x, y);
            else if (t === T_STEEL) drawSteel(x, y);
            else if (t === T_BASE) drawBase(x, y);
        }
    }
}

function drawBrick(x, y) {
    ctx.fillStyle = '#7a3b1f';
    ctx.fillRect(x, y, TILE, TILE);
    ctx.fillStyle = '#a0522d';
    const s = TILE / 4;
    for (let i = 0; i < 4; i++) {
        for (let j = 0; j < 4; j++) {
            const off = (i % 2 === 0) ? 0 : s / 2;
            ctx.fillRect(x + j * s + off, y + i * s, s - 1, s - 1);
        }
    }
}

function drawSteel(x, y) {
    ctx.fillStyle = '#5a5a5a';
    ctx.fillRect(x, y, TILE, TILE);
    ctx.fillStyle = '#8a8a8a';
    const h = TILE/2;
    ctx.fillRect(x + 2, y + 2, h - 3, h - 3);
    ctx.fillRect(x + h + 1, y + 2, h - 3, h - 3);
    ctx.fillRect(x + 2, y + h + 1, h - 3, h - 3);
    ctx.fillRect(x + h + 1, y + h + 1, h - 3, h - 3);
    ctx.strokeStyle = '#3a3a3a';
    ctx.strokeRect(x + 0.5, y + 0.5, TILE - 1, TILE - 1);
}

function drawBase(x, y) {
    if (!state.baseAlive) {
        ctx.fillStyle = '#333';
        ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = '#111';
        ctx.fillRect(x + 8, y + 20, 8, 8);
        ctx.fillRect(x + 22, y + 12, 6, 6);
        return;
    }
    ctx.fillStyle = '#111';
    ctx.fillRect(x, y, TILE, TILE);
    ctx.fillStyle = '#f5c518';
    ctx.fillRect(x + 14, y + 6, 12, 8);
    ctx.fillRect(x + 10, y + 14, 20, 14);
    ctx.fillRect(x + 4, y + 16, 6, 10);
    ctx.fillRect(x + 30, y + 16, 6, 10);
    ctx.fillRect(x + 14, y + 28, 12, 6);
    ctx.fillStyle = '#000';
    ctx.fillRect(x + 16, y + 9, 2, 2);
    ctx.fillRect(x + 22, y + 9, 2, 2);
    ctx.fillStyle = '#e74c3c';
    ctx.fillRect(x + 18, y + 12, 4, 3);
}

function drawGround() {
    ctx.fillStyle = '#0a0a0a';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(255,255,255,0.03)';
    ctx.lineWidth = 1;
    for (let i = 1; i < COLS; i++) {
        ctx.beginPath();
        ctx.moveTo(i * TILE + 0.5, 0);
        ctx.lineTo(i * TILE + 0.5, H);
        ctx.stroke();
    }
    for (let i = 1; i < ROWS; i++) {
        ctx.beginPath();
        ctx.moveTo(0, i * TILE + 0.5);
        ctx.lineTo(W, i * TILE + 0.5);
        ctx.stroke();
    }
}


// ============ 游戏流程 ============
function startGame(players) {
    state.players = players;
    state.mode = 1;
    state.tanks = [];
    state.bullets = [];
    state.explosions = [];
    state.enemiesLeft = 8;
    state.enemySpawnTimer = 0;
    buildMap();

    const [p1x, p1y] = playerSpawn(0);
    state.tanks.push(new Tank(p1x, p1y, {
        isPlayer: true, playerId: 0, color: '#f5c518',
        speed: 110, fireDelay: 0.35, bulletSpeed: 300, lives: 3
    }));
    if (players === 2) {
        const [p2x, p2y] = playerSpawn(1);
        state.tanks.push(new Tank(p2x, p2y, {
            isPlayer: true, playerId: 1, color: '#3498db',
            speed: 110, fireDelay: 0.35, bulletSpeed: 300, lives: 3
        }));
    }

    hideOverlay();
    updateHUD();
}

function spawnEnemy() {
    if (state.enemiesLeft <= 0) return;
    const activeEnemies = state.tanks.filter(t => !t.isPlayer && !t.dead).length;
    if (activeEnemies >= 4) return;

    const points = enemySpawnPoints().sort(() => Math.random() - 0.5);
    for (const [x, y] of points) {
        let occupied = false;
        for (const t of state.tanks) {
            if (t.dead) continue;
            if (rectsOverlap(x, y, TILE - 4, TILE - 4, t.x, t.y, t.w, t.h)) { occupied = true; break; }
        }
        if (!occupied) {
            state.tanks.push(new Tank(x + 2, y + 2, {
                isPlayer: false, color: '#c0392b',
                speed: 55 + Math.random() * 25,
                fireDelay: 0.8, bulletSpeed: 200, dir: DIR_DOWN
            }));
            state.enemiesLeft--;
            return;
        }
    }
}

function gameOver(win) {
    if (state.mode !== 1) return;
    state.mode = win ? 2 : 3;
    const overlay = document.getElementById('overlay');
    const title = document.getElementById('overlayTitle');
    const sub = document.getElementById('overlaySub');
    title.textContent = win ? 'VICTORY!' : 'GAME OVER';
    title.className = win ? 'win' : 'lose';
    const p1 = state.tanks.find(t => t.playerId === 0);
    const p2 = state.tanks.find(t => t.playerId === 1);
    let msg = `P1 得分：${p1?.score ?? 0}`;
    if (p2) msg += ` · P2 得分：${p2.score}`;
    sub.textContent = msg;
    overlay.querySelector('.btn-group').innerHTML =
        '<button class="btn" data-mode="1">再来一局（单人）</button>' +
        '<button class="btn" data-mode="2">再来一局（双人）</button>';
    overlay.classList.add('show');
}

function hideOverlay() {
    document.getElementById('overlay').classList.remove('show');
}

function updateHUD() {
    const p1 = state.tanks.find(t => t.playerId === 0);
    const p2 = state.tanks.find(t => t.playerId === 1);
    document.getElementById('score1').textContent = p1?.score ?? 0;
    document.getElementById('score2').textContent = p2?.score ?? 0;
    document.getElementById('enemies').textContent =
        state.enemiesLeft + state.tanks.filter(t => !t.isPlayer && !t.dead).length;

    const l1 = document.getElementById('lives1');
    const l2 = document.getElementById('lives2');
    l1.innerHTML = '';
    l2.innerHTML = '';
    for (let i = 0; i < (p1?.lives ?? 0); i++) {
        const s = document.createElement('span'); s.className = 'life-icon'; l1.appendChild(s);
    }
    if (p2) {
        for (let i = 0; i < p2.lives; i++) {
            const s = document.createElement('span'); s.className = 'life-icon p2'; l2.appendChild(s);
        }
    } else {
        l2.innerHTML = '<span style="color:#666;font-size:11px;">— 单人 —</span>';
    }
}

// ============ 主循环 ============
function loop(now) {
    const dt = Math.min(0.05, (now - state.lastTime) / 1000 || 0);
    state.lastTime = now;

    if (state.mode === 1) update(dt);
    render();
    requestAnimationFrame(loop);
}

function update(dt) {
    state.enemySpawnTimer -= dt;
    if (state.enemySpawnTimer <= 0) {
        spawnEnemy();
        state.enemySpawnTimer = 3;
    }

    for (const t of state.tanks) t.update(dt);
    for (const b of state.bullets) b.update(dt);
    for (const p of state.explosions) p.update(dt);

    state.bullets = state.bullets.filter(b => !b.dead);
    state.explosions = state.explosions.filter(p => p.life > 0);

    const playersAlive = state.tanks.filter(t => t.isPlayer && !t.dead).length;
    if (playersAlive === 0) gameOver(false);
    else if (state.enemiesLeft === 0 && state.tanks.every(t => t.isPlayer || t.dead)) gameOver(true);

    updateHUD();
}

function render() {
    drawGround();
    drawMap();
    for (const t of state.tanks) t.draw();
    for (const b of state.bullets) b.draw();
    for (const p of state.explosions) p.draw();
}

// ============ 事件绑定 ============
document.getElementById('overlay').addEventListener('click', e => {
    const btn = e.target.closest('[data-mode]');
    if (btn) startGame(parseInt(btn.dataset.mode, 10));
});

// 初始化
buildMap();
render();
requestAnimationFrame(loop);

