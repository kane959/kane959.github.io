class SpatialGrid {
  constructor(cellSize = 60) {
    this.cellSize = cellSize;
    this.grid = new Map();
    this.width = CONFIG.GAME_WIDTH;
    this.height = CONFIG.GAME_HEIGHT;
  }

  clear() {
    this.grid.clear();
  }

  insert(obj) {
    const cells = this.getCellsForObject(obj);
    for (const key of cells) {
      if (!this.grid.has(key)) {
        this.grid.set(key, []);
      }
      this.grid.get(key).push(obj);
    }
  }

  getCellsForObject(obj) {
    const bounds = obj.getBounds ? obj.getBounds() : obj;
    const x1 = Math.floor(bounds.x / this.cellSize);
    const y1 = Math.floor(bounds.y / this.cellSize);
    const x2 = Math.floor((bounds.x + bounds.width) / this.cellSize);
    const y2 = Math.floor((bounds.y + bounds.height) / this.cellSize);

    const cells = [];
    for (let x = x1; x <= x2; x++) {
      for (let y = y1; y <= y2; y++) {
        cells.push(`${x},${y}`);
      }
    }
    return cells;
  }

  query(obj) {
    const cells = this.getCellsForObject(obj);
    const results = new Set();
    for (const key of cells) {
      const objects = this.grid.get(key);
      if (objects) {
        for (const other of objects) {
          if (other !== obj) {
            results.add(other);
          }
        }
      }
    }
    return Array.from(results);
  }

  queryNear(x, y, radius) {
    const cellRadius = Math.ceil(radius / this.cellSize);
    const cx = Math.floor(x / this.cellSize);
    const cy = Math.floor(y / this.cellSize);
    const results = new Set();

    for (let dx = -cellRadius; dx <= cellRadius; dx++) {
      for (let dy = -cellRadius; dy <= cellRadius; dy++) {
        const key = `${cx + dx},${cy + dy}`;
        const objects = this.grid.get(key);
        if (objects) {
          for (const obj of objects) {
            results.add(obj);
          }
        }
      }
    }
    return Array.from(results);
  }
}
