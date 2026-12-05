// Voidfarer - Planet System
// Planet generation, rendering, and scanning logic

import { CONFIG } from './config.js';
import { SeededRandom } from './random.js';

export class Planet {
  constructor(data) {
    this.id = data.id;
    this.name = data.name;
    this.type = data.type;
    this.x = data.x;
    this.y = data.y;
    this.radius = data.radius;
    this.color = data.color;
    this.glowColor = data.glowColor;
    this.resources = data.resources; // Array of resource keys
    this.rotation = data.rotation || 0;
    this.rotationSpeed = data.rotationSpeed || 0.0001;
    this.angle = data.angle || 0;
    this.distance = data.distance || 0;

    // Scan state
    this.scanned = false;
    this.scanProgress = 0; // 0 to 1
    this.discoveredResources = [];
    this.surveyComplete = false;
    this.visited = false;
  }

  // Check if point is within planet radius
  contains(x, y) {
    const dx = x - this.x;
    const dy = y - this.y;
    return dx * dx + dy * dy <= this.radius * this.radius;
  }

  // Distance from point to planet surface
  distanceTo(x, y) {
    const dx = x - this.x;
    const dy = y - this.y;
    return Math.sqrt(dx * dx + dy * dy) - this.radius;
  }

  // Update planet (rotation, etc.)
  update(dt) {
    this.rotation += this.rotationSpeed * dt * 1000;
  }

  // Perform a scan, return discovered resources
  scan(scanPower = 1.0) {
    if (this.surveyComplete) return [];

    this.scanned = true;
    this.scanProgress = Math.min(1, this.scanProgress + 0.15 * scanPower);

    const newlyDiscovered = [];
    const thresholds = CONFIG.DISCOVERY;

    for (const resourceKey of this.resources) {
      if (this.discoveredResources.includes(resourceKey)) continue;

      let threshold = thresholds.BASIC_SCAN;
      if (resourceKey === 'life_signs' || resourceKey === 'artifacts') {
        threshold = thresholds.DETAILED_SCAN;
      }
      if (resourceKey === 'artifacts') {
        threshold = thresholds.FULL_SURVEY;
      }

      if (this.scanProgress >= threshold) {
        this.discoveredResources.push(resourceKey);
        newlyDiscovered.push(resourceKey);
      }
    }

    if (this.scanProgress >= thresholds.FULL_SURVEY) {
      this.surveyComplete = true;
    }

    return newlyDiscovered;
  }

  // Get scan progress for UI
  getScanProgress() {
    return this.scanProgress;
  }

  // Get display name for planet type
  getTypeDisplay() {
    return this.type.name;
  }

  serialize() {
    return {
      id: this.id,
      name: this.name,
      type: this.type.name,
      x: this.x,
      y: this.y,
      radius: this.radius,
      color: this.color,
      glowColor: this.glowColor,
      resources: this.resources,
      rotation: this.rotation,
      rotationSpeed: this.rotationSpeed,
      angle: this.angle,
      distance: this.distance,
      scanned: this.scanned,
      scanProgress: this.scanProgress,
      discoveredResources: this.discoveredResources,
      surveyComplete: this.surveyComplete,
      visited: this.visited,
    };
  }

  static deserialize(data) {
    const type = CONFIG.PLANET_TYPES.find(t => t.name === data.type) || CONFIG.PLANET_TYPES[0];
    const planet = new Planet({
      id: data.id,
      name: data.name,
      type,
      x: data.x,
      y: data.y,
      radius: data.radius,
      color: data.color,
      glowColor: data.glowColor,
      resources: data.resources,
      rotation: data.rotation,
      rotationSpeed: data.rotationSpeed,
      angle: data.angle,
      distance: data.distance,
    });
    planet.scanned = data.scanned;
    planet.scanProgress = data.scanProgress;
    planet.discoveredResources = data.discoveredResources;
    planet.surveyComplete = data.surveyComplete;
    planet.visited = data.visited;
    return planet;
  }
}

export class PlanetSystem {
  constructor(seed = 12345) {
    this.rng = new SeededRandom(seed);
    this.planets = [];
    this.sun = null;
    this._generate();
  }

  _generate() {
    // Create sun at origin
    this.sun = {
      x: 0,
      y: 0,
      radius: CONFIG.SYSTEM.SUN_RADIUS,
      glowRadius: CONFIG.SYSTEM.SUN_GLOW_RADIUS,
      color: '#fff8d0',
      glowColor: '#f1c40f',
      temperature: 5800,
    };

    // Generate planets
    const planetCount = this.rng.int(CONFIG.SYSTEM.MIN_PLANETS, CONFIG.SYSTEM.MAX_PLANETS);
    const usedAngles = [];

    for (let i = 0; i < planetCount; i++) {
      // Pick distance with some spacing
      let distance, angle, attempts = 0;
      do {
        distance = this.rng.float(CONFIG.SYSTEM.MIN_DISTANCE, CONFIG.SYSTEM.MAX_DISTANCE);
        angle = this.rng.float(0, Math.PI * 2);
        attempts++;
      } while (attempts < 50 && this._tooCloseToOthers(distance, angle, usedAngles));

      usedAngles.push({ distance, angle });

      // Weighted planet type selection
      const type = this.rng.weightedChoice(CONFIG.PLANET_TYPES);
      const radius = this.rng.float(...type.radius);

      // Determine resources for this planet (1-3 resources from type's list)
      const resourceCount = this.rng.int(1, Math.min(3, type.resources.length));
      const resources = this.rng.shuffle([...type.resources]).slice(0, resourceCount);

      // Planet name
      const prefixes = ['Alpha', 'Beta', 'Gamma', 'Delta', 'Epsilon', 'Zeta', 'Eta', 'Theta', 'Iota', 'Kappa'];
      const suffixes = ['Prime', 'Secundus', 'Tertius', 'IV', 'V', 'VI', 'Major', 'Minor'];
      const name = `${this.rng.choice(prefixes)} ${this.rng.choice(suffixes)}-${i + 1}`;

      const planet = new Planet({
        id: `planet_${i}`,
        name,
        type,
        x: Math.cos(angle) * distance,
        y: Math.sin(angle) * distance,
        radius,
        color: type.color,
        glowColor: type.glow,
        resources,
        rotation: this.rng.float(0, Math.PI * 2),
        rotationSpeed: this.rng.float(0.00005, 0.0003),
        angle,
        distance,
      });

      this.planets.push(planet);
    }

    // Sort by distance from sun
    this.planets.sort((a, b) => a.distance - b.distance);
  }

  _tooCloseToOthers(distance, angle, used) {
    for (const u of used) {
      const angularDiff = Math.abs(angle - u.angle);
      const wrappedDiff = Math.min(angularDiff, Math.PI * 2 - angularDiff);
      const distDiff = Math.abs(distance - u.distance);
      if (wrappedDiff < 0.4 && distDiff < 200) return true;
    }
    return false;
  }

  update(dt) {
    for (const planet of this.planets) {
      planet.update(dt);
    }
  }

  // Get planet at position
  getPlanetAt(x, y) {
    for (const planet of this.planets) {
      if (planet.contains(x, y)) return planet;
    }
    return null;
  }

  // Get nearest planet to position
  getNearestPlanet(x, y, maxDist = Infinity) {
    let nearest = null;
    let nearestDist = maxDist;

    for (const planet of this.planets) {
      const d = planet.distanceTo(x, y);
      if (d < nearestDist) {
        nearestDist = d;
        nearest = planet;
      }
    }
    return { planet: nearest, distance: nearestDist };
  }

  // Get all planets
  getAll() {
    return this.planets;
  }

  // Get scanned planets count
  getScannedCount() {
    return this.planets.filter(p => p.scanned).length;
  }

  // Get fully surveyed planets count
  getSurveyedCount() {
    return this.planets.filter(p => p.surveyComplete).length;
  }

  // Get total discovered resource value
  getTotalResourceValue() {
    let total = 0;
    for (const planet of this.planets) {
      for (const resKey of planet.discoveredResources) {
        total += CONFIG.RESOURCES[resKey]?.value || 0;
      }
    }
    return total;
  }

  // Check win condition
  checkWinCondition() {
    const surveyed = this.getSurveyedCount();
    const value = this.getTotalResourceValue();
    const hasLife = this.planets.some(p => p.discoveredResources.includes('life_signs'));
    const hasArtifacts = this.planets.some(p => p.discoveredResources.includes('artifacts'));

    return {
      win: surveyed >= CONFIG.WIN.MIN_PLANETS_SURVEYED &&
           value >= CONFIG.WIN.MIN_TOTAL_VALUE &&
           hasLife &&
           hasArtifacts,
      surveyed,
      value,
      hasLife,
      hasArtifacts,
    };
  }

  serialize() {
    return {
      sun: this.sun,
      planets: this.planets.map(p => p.serialize()),
    };
  }

  static deserialize(data, seed) {
    const sys = new PlanetSystem(seed);
    sys.sun = data.sun;
    sys.planets = data.planets.map(p => Planet.deserialize(p));
    return sys;
  }
}