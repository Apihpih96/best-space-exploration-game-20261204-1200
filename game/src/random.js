// Voidfarer - Seeded Random Number Generator
// Mulberry32 for deterministic generation

export class SeededRandom {
  constructor(seed = Date.now()) {
    this.seed = seed >>> 0;
    this.state = this.seed;
  }

  // Mulberry32 algorithm
  next() {
    this.state = (this.state + 0x6D2B79F5) >>> 0;
    let t = Math.imul(this.state ^ (this.state >>> 15), 1 | this.state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  // Random float in [min, max)
  float(min = 0, max = 1) {
    return this.next() * (max - min) + min;
  }

  // Random integer in [min, max]
  int(min, max) {
    return Math.floor(this.next() * (max - min + 1)) + min;
  }

  // Random element from array
  choice(arr) {
    return arr[this.int(0, arr.length - 1)];
  }

  // Weighted random choice
  weightedChoice(items, weightKey = 'weight') {
    const total = items.reduce((sum, item) => sum + (item[weightKey] || 1), 0);
    let r = this.next() * total;
    for (const item of items) {
      r -= item[weightKey] || 1;
      if (r <= 0) return item;
    }
    return items[items.length - 1];
  }

  // Random point in circle
  pointInCircle(radius) {
    const r = Math.sqrt(this.next()) * radius;
    const theta = this.next() * Math.PI * 2;
    return { x: r * Math.cos(theta), y: r * Math.sin(theta) };
  }

  // Random angle
  angle() {
    return this.next() * Math.PI * 2;
  }

  // Boolean with probability
  chance(prob) {
    return this.next() < prob;
  }

  // Shuffle array in place (Fisher-Yates)
  shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = this.int(0, i);
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  // Reset to initial seed
  reset() {
    this.state = this.seed;
  }

  // Clone with same state
  clone() {
    const r = new SeededRandom();
    r.state = this.state;
    r.seed = this.seed;
    return r;
  }
}

// Global default instance
export const globalRandom = new SeededRandom();

// Helper functions using global random
export const rand = {
  next: () => globalRandom.next(),
  float: (min, max) => globalRandom.float(min, max),
  int: (min, max) => globalRandom.int(min, max),
  choice: (arr) => globalRandom.choice(arr),
  weightedChoice: (items, key) => globalRandom.weightedChoice(items, key),
  pointInCircle: (r) => globalRandom.pointInCircle(r),
  angle: () => globalRandom.angle(),
  chance: (p) => globalRandom.chance(p),
  shuffle: (arr) => globalRandom.shuffle(arr),
  setSeed: (seed) => { globalRandom.seed = seed >>> 0; globalRandom.state = globalRandom.seed; },
};