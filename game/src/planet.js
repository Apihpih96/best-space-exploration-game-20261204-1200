// Planet generation, rendering, and orbital mechanics
import { CONFIG } from './config.js';
import { SeededRandom } from './random.js';

export class Planet {
  constructor(data) {
    this.id = data.id;
    this.name = data.name;
    this.type = data.type; // Index into PLANET_TYPES
    this.orbitRadius = data.orbitRadius;
    this.orbitAngle = data.orbitAngle;
    this.orbitSpeed = data.orbitSpeed;
    this.radius = data.radius;
    this.rotation = data.rotation;
    this.rotationSpeed = data.rotationSpeed;
    this.color = data.color;
    this.atmosphereColor = data.atmosphereColor;
    this.resources = data.resources; // 'low', 'medium', 'high', 'very high', 'maximum'
    this.hazard = data.hazard;
    this.scanned = false;
    this.discoveries = data.discoveries || [];
    this.surfaceDetail = data.surfaceDetail || [];
    this.rng = new SeededRandom(data.seed);
    this.generateSurface();
  }

  generateSurface() {
    // Generate surface detail pattern for rendering
    this.surfaceDetail = [];
    const detailCount = Math.floor(this.radius * 0.8);
    for (let i = 0; i < detailCount; i++) {
      this.surfaceDetail.push({
        angle: this.rng.range(0, Math.PI * 2),
        distance: this.rng.range(0, this.radius * 0.85),
        size: this.rng.range(1, Math.max(2, this.radius * 0.15)),
        shade: this.rng.range(-40, 40)
      });
    }

    // Generate craters for rocky/barren
    if (['Barren', 'Rocky', 'Ancient'].includes(CONFIG.PLANET_TYPES[this.type].name)) {
      const craterCount = this.rng.int(2, 5);
      for (let i = 0; i < craterCount; i++) {
        this.surfaceDetail.push({
          angle: this.rng.range(0, Math.PI * 2),
          distance: this.rng.range(0, this.radius * 0.7),
          size: this.rng.range(this.radius * 0.15, this.radius * 0.35),
          isCrater: true,
          depth: this.rng.range(0.3, 0.6)
        });
      }
    }

    // Generate ice caps for ice planets
    if (CONFIG.PLANET_TYPES[this.type].name === 'Ice') {
      this.surfaceDetail.push({
        isIceCap: true,
        pole: 'north',
        extent: this.rng.range(0.3, 0.5)
      });
      this.surfaceDetail.push({
        isIceCap: true,
        pole: 'south',
        extent: this.rng.range(0.3, 0.5)
      });
    }
  }

  update(dt) {
    this.orbitAngle += this.orbitSpeed * dt;
    this.rotation += this.rotationSpeed * dt;
  }

  getPosition() {
    return {
      x: Math.cos(this.orbitAngle) * this.orbitRadius,
      y: Math.sin(this.orbitAngle) * this.orbitRadius
    };
  }

  getTypeInfo() {
    return CONFIG.PLANET_TYPES[this.type];
  }

  // Check if ship is in scan range
  isInScanRange(shipX, shipY, scanRange) {
    const pos = this.getPosition();
    const dx = pos.x - shipX;
    const dy = pos.y - shipY;
    return dx * dx + dy * dy <= scanRange * scanRange;
  }

  // Get distance from ship
  getDistance(shipX, shipY) {
    const pos = this.getPosition();
    const dx = pos.x - shipX;
    const dy = pos.y - shipY;
    return Math.sqrt(dx * dx + dy * dy);
  }

  render(ctx, cameraX, cameraY, isTargeted = false, isScanning = false) {
    const pos = this.getPosition();
    const sx = pos.x - cameraX;
    const sy = pos.y - cameraY;

    // Don't render if too far off screen (with margin)
    const margin = this.radius + 50;
    if (sx < -margin || sx > CONFIG.CANVAS_WIDTH + margin ||
        sy < -margin || sy > CONFIG.CANVAS_HEIGHT + margin) {
      return;
    }

    // Orbit path (subtle)
    ctx.strokeStyle = 'rgba(80, 80, 120, 0.15)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(-cameraX, -cameraY, this.orbitRadius, this.orbitRadius, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Planet shadow
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = '#000000';
    ctx.beginPath();
    ctx.ellipse(sx + this.radius * 0.15, sy + this.radius * 0.15, this.radius * 0.95, this.radius * 0.95, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Atmosphere glow
    if (this.atmosphereColor) {
      const atmRadius = this.radius * 1.15;
      const atmGradient = ctx.createRadialGradient(sx, sy, this.radius, sx, sy, atmRadius);
      const atmColor = this.atmosphereColor;
      atmGradient.addColorStop(0, atmColor + '00');
      atmGradient.addColorStop(0.5, atmColor + '33');
      atmGradient.addColorStop(1, atmColor + '00');
      ctx.fillStyle = atmGradient;
      ctx.beginPath();
      ctx.arc(sx, sy, atmRadius, 0, Math.PI * 2);
      ctx.fill();
    }

    // Planet body
    const planetGradient = ctx.createRadialGradient(
      sx - this.radius * 0.3, sy - this.radius * 0.3, 0,
      sx, sy, this.radius
    );
    const baseColor = this.color;
    const r = parseInt(baseColor.slice(1, 3), 16);
    const g = parseInt(baseColor.slice(3, 5), 16);
    const b = parseInt(baseColor.slice(5, 7), 16);
    planetGradient.addColorStop(0, `rgb(${Math.min(255, r + 40)}, ${Math.min(255, g + 40)}, ${Math.min(255, b + 40)})`);
    planetGradient.addColorStop(0.7, baseColor);
    planetGradient.addColorStop(1, `rgb(${Math.max(0, r - 40)}, ${Math.max(0, g - 40)}, ${Math.max(0, b - 40)})`);
    ctx.fillStyle = planetGradient;
    ctx.beginPath();
    ctx.arc(sx, sy, this.radius, 0, Math.PI * 2);
    ctx.fill();

    // Surface detail
    ctx.save();
    ctx.beginPath();
    ctx.arc(sx, sy, this.radius, 0, Math.PI * 2);
    ctx.clip();

    for (const detail of this.surfaceDetail) {
      if (detail.isCrater) {
        // Crater
        const dx = Math.cos(detail.angle + this.rotation) * detail.distance;
        const dy = Math.sin(detail.angle + this.rotation) * detail.distance;
        const craterGradient = ctx.createRadialGradient(
          sx + dx, sy + dy, 0,
          sx + dx, sy + dy, detail.size
        );
        craterGradient.addColorStop(0, `rgba(0, 0, 0, ${detail.depth * 0.5})`);
        craterGradient.addColorStop(0.5, `rgba(0, 0, 0, ${detail.depth * 0.2})`);
        craterGradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = craterGradient;
        ctx.beginPath();
        ctx.arc(sx + dx, sy + dy, detail.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (detail.isIceCap) {
        // Ice cap - rendered as a bright region at pole
        const poleY = detail.pole === 'north' ? -this.radius : this.radius;
        const capHeight = this.radius * detail.extent;
        const capGradient = ctx.createLinearGradient(sx, sy + poleY - capHeight, sx, sy + poleY);
        capGradient.addColorStop(0, 'rgba(220, 240, 255, 0.6)');
        capGradient.addColorStop(1, 'rgba(220, 240, 255, 0)');
        ctx.fillStyle = capGradient;
        ctx.beginPath();
        ctx.arc(sx, sy + poleY, this.radius, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Regular surface feature
        const dx = Math.cos(detail.angle + this.rotation) * detail.distance;
        const dy = Math.sin(detail.angle + this.rotation) * detail.distance;
        const featureColor = `rgb(${Math.min(255, Math.max(0, r + detail.shade))}, ${Math.min(255, Math.max(0, g + detail.shade))}, ${Math.min(255, Math.max(0, b + detail.shade))})`;
        ctx.fillStyle = featureColor;
        ctx.beginPath();
        ctx.arc(sx + dx, sy + dy, detail.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();

    // Scan indicator
    if (isScanning) {
      const pulseRadius = this.radius * (1.5 + Math.sin(Date.now() * 0.01) * 0.3);
      ctx.strokeStyle = 'rgba(96, 200, 255, 0.8)';
      ctx.lineWidth = 2;
      ctx.setLineDash([10, 5]);
      ctx.lineDashOffset = -Date.now() * 0.05;
      ctx.beginPath();
      ctx.arc(sx, sy, pulseRadius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Target indicator
    if (isTargeted && !this.scanned) {
      const pulse = 1 + Math.sin(Date.now() * 0.005) * 0.15;
      ctx.strokeStyle = 'rgba(255, 200, 64, 0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy, this.radius * pulse, 0, Math.PI * 2);
      ctx.stroke();

      // Brackets
      const br = this.radius * pulse * 1.1;
      ctx.lineWidth = 3;
      const bracketLen = 12;
      // Top-left
      ctx.beginPath();
      ctx.moveTo(sx - br, sy - br);
      ctx.lineTo(sx - br + bracketLen, sy - br);
      ctx.moveTo(sx - br, sy - br);
      ctx.lineTo(sx - br, sy - br + bracketLen);
      ctx.stroke();
      // Top-right
      ctx.beginPath();
      ctx.moveTo(sx + br, sy - br);
      ctx.lineTo(sx + br - bracketLen, sy - br);
      ctx.moveTo(sx + br, sy - br);
      ctx.lineTo(sx + br, sy - br + bracketLen);
      ctx.stroke();
      // Bottom-left
      ctx.beginPath();
      ctx.moveTo(sx - br, sy + br);
      ctx.lineTo(sx - br + bracketLen, sy + br);
      ctx.moveTo(sx - br, sy + br);
      ctx.lineTo(sx - br, sy + br - bracketLen);
      ctx.stroke();
      // Bottom-right
      ctx.beginPath();
      ctx.moveTo(sx + br, sy + br);
      ctx.lineTo(sx + br - bracketLen, sy + br);
      ctx.moveTo(sx + br, sy + br);
      ctx.lineTo(sx + br, sy + br - bracketLen);
      ctx.stroke();
    }

    // Scanned indicator
    if (this.scanned) {
      ctx.fillStyle = 'rgba(64, 255, 128, 0.8)';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('SCANNED', sx, sy - this.radius - 8);
    }
  }

  // Generate a scan report
  generateScanReport() {
    const typeInfo = this.getTypeInfo();
    const resourceLevels = { 'low': 1, 'medium': 2, 'high': 3, 'very high': 4, 'maximum': 5 };
    const resourceLevel = resourceLevels[this.resources] || 1;

    // Determine number of discoveries based on resource level and hazard
    const discoveryCount = Math.min(
      Math.floor(resourceLevel * 1.5 + this.rng.range(0, 2)),
      CONFIG.DISCOVERIES.length
    );

    const shuffled = [...CONFIG.DISCOVERIES];
    this.rng.shuffle(shuffled);
    this.discoveries = shuffled.slice(0, discoveryCount).map(d => ({
      ...d,
      timestamp: Date.now()
    }));

    this.scanned = true;
    return {
      planetName: this.name,
      type: typeInfo.name,
      resources: this.resources,
      hazard: typeInfo.hazard,
      discoveries: this.discoveries
    };
  }
}

// Planet factory
export function createPlanet(id, orbitRadius, orbitAngle, seed, typeOverride = null) {
  const rng = new SeededRandom(seed + id * 1000);
  const typeInfo = typeOverride || rng.weightedChoice(CONFIG.PLANET_TYPES, t => t.weight);
  const typeIndex = CONFIG.PLANET_TYPES.findIndex(t => t === typeInfo);

  // Orbital speed based on Kepler's third law (simplified)
  const orbitSpeed = 0.08 / Math.sqrt(orbitRadius / 100) * rng.range(0.8, 1.2);

  // Planet size
  const radius = rng.range(CONFIG.SYSTEM.PLANET_MIN_RADIUS, CONFIG.SYSTEM.PLANET_MAX_RADIUS);

  // Rotation
  const rotationSpeed = rng.range(0.005, 0.03) * (rng.bool() ? 1 : -1);

  return new Planet({
    id,
    name: generatePlanetName(rng),
    type: typeIndex,
    orbitRadius,
    orbitAngle,
    orbitSpeed,
    radius,
    rotation: rng.range(0, Math.PI * 2),
    rotationSpeed,
    color: typeInfo.color,
    atmosphereColor: typeInfo.atmosphere,
    resources: typeInfo.resources,
    hazard: typeInfo.hazard,
    seed: seed + id * 1000 + 5000
  });
}

function generatePlanetName(rng) {
  const prefixes = ['Alpha', 'Beta', 'Gamma', 'Delta', 'Epsilon', 'Zeta', 'Eta', 'Theta', 'Iota', 'Kappa',
    'Prime', 'Major', 'Minor', 'Nova', 'Ultima', 'Proxima', 'Astra', 'Void', 'Nexus', 'Core'];
  const suffixes = ['Prime', 'Secundus', 'Tertius', 'Quartus', 'Quintus', 'Major', 'Minor',
    'Alpha', 'Beta', 'Gamma', 'Delta', 'X', 'VII', 'IX', 'XII'];

  // 50% chance of "Prefix Suffix", 30% "Prefix Number", 20% "Name Number"
  const roll = rng.float();
  if (roll < 0.5) {
    return `${rng.choice(prefixes)} ${rng.choice(suffixes)}`;
  } else if (roll < 0.8) {
    return `${rng.choice(prefixes)} ${rng.int(1, 9)}`;
  } else {
    const names = ['Aldebaran', 'Rigel', 'Vega', 'Sirius', 'Procyon', 'Altair', 'Antares', 'Spica',
      'Pollux', 'Castor', 'Regulus', 'Deneb', 'Fomalhaut', 'Achernar', 'Canopus'];
    return `${rng.choice(names)} ${rng.int(1, 12)}`;
  }
}