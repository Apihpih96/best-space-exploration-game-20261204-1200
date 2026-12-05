// Seeded random number generator (Mulberry32)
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

  // Random float in [0, 1)
  float() {
    return this.next();
  }

  // Random float in [min, max)
  range(min, max) {
    return min + this.next() * (max - min);
  }

  // Random integer in [min, max]
  int(min, max) {
    return Math.floor(this.range(min, max + 1));
  }

  // Random boolean with probability p
  bool(p = 0.5) {
    return this.next() < p;
  }

  // Random element from array
  choice(arr) {
    return arr[this.int(0, arr.length - 1)];
  }

  // Weighted random choice
  weightedChoice(items, weightFn) {
    const total = items.reduce((sum, item) => sum + weightFn(item), 0);
    let r = this.next() * total;
    for (const item of items) {
      r -= weightFn(item);
      if (r <= 0) return item;
    }
    return items[items.length - 1];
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

  // Generate a new seed
  newSeed() {
    return this.int(0, 4294967295);
  }
}

// Global default instance
export const random = new SeededRandom();