// Voidfarer - Starfield & Background Rendering
// Parallax stars, nebula layers, and ambient particles

import { CONFIG } from './config.js';
import { SeededRandom } from './random.js';

export class Starfield {
  constructor(seed = 12345) {
    this.rng = new SeededRandom(seed);
    this.stars = [];
    this.nebulae = [];
    this.particles = [];
    this.time = 0;
    this._generate();
  }

  _generate() {
    // Stars with multiple depth layers for parallax
    for (let i = 0; i < CONFIG.STAR_COUNT; i++) {
      const depth = this.rng.float(0.15, 1.0); // 0.15 = far, 1.0 = near
      this.stars.push({
        x: this.rng.float(-4000, 4000),
        y: this.rng.float(-4000, 4000),
        size: this.rng.float(0.5, 2.5) * depth,
        brightness: this.rng.float(0.3, 1.0),
        color: this._starColor(),
        depth,
        twinklePhase: this.rng.float(0, Math.PI * 2),
        twinkleSpeed: this.rng.float(0.5, 2.0),
      });
    }

    // Nebula layers
    for (let i = 0; i < CONFIG.NEBULA_LAYERS; i++) {
      this.nebulae.push({
        x: this.rng.float(-3000, 3000),
        y: this.rng.float(-3000, 3000),
        radius: this.rng.float(800, 1800),
        color: this._nebulaColor(),
        alpha: this.rng.float(0.02, 0.06),
        rotation: this.rng.float(0, Math.PI * 2),
        rotationSpeed: this.rng.float(-0.0001, 0.0001),
        depth: this.rng.float(0.05, 0.15),
      });
    }

    // Ambient dust particles
    for (let i = 0; i < CONFIG.PARTICLE_COUNT; i++) {
      this.particles.push({
        x: this.rng.float(-5000, 5000),
        y: this.rng.float(-5000, 5000),
        size: this.rng.float(0.3, 1.2),
        alpha: this.rng.float(0.1, 0.4),
        speed: this.rng.float(0.5, 2.0),
        angle: this.rng.float(0, Math.PI * 2),
        depth: this.rng.float(0.3, 0.8),
      });
    }
  }

  _starColor() {
    const r = this.rng.next();
    if (r < 0.4) return '#ffffff';       // White
    if (r < 0.6) return '#fff8e7';       // Warm white
    if (r < 0.75) return '#ffe8c4';      // Yellowish
    if (r < 0.9) return '#c8d8ff';       // Bluish
    return '#ffd4b8';                    // Orangeish
  }

  _nebulaColor() {
    const colors = [
      '#4a90d9', // Blue
      '#6c5ce7', // Purple
      '#2ecc71', // Teal
      '#e84393', // Pink
      '#f39c12', // Gold
    ];
    return this.rng.choice(colors);
  }

  update(dt, cameraX, cameraY) {
    this.time += dt;

    // Update particle drift
    for (const p of this.particles) {
      p.x += Math.cos(p.angle) * p.speed * dt * 10;
      p.y += Math.sin(p.angle) * p.speed * dt * 10;

      // Wrap around camera view
      const viewDist = 6000;
      if (p.x < cameraX - viewDist) p.x += viewDist * 2;
      if (p.x > cameraX + viewDist) p.x -= viewDist * 2;
      if (p.y < cameraY - viewDist) p.y += viewDist * 2;
      if (p.y > cameraY + viewDist) p.y -= viewDist * 2;
    }

    // Update nebula rotation
    for (const n of this.nebulae) {
      n.rotation += n.rotationSpeed * dt * 1000;
    }
  }

  render(ctx, cameraX, cameraY, width, height) {
    // Far stars (background)
    this._renderLayer(ctx, cameraX, cameraY, width, height, 0.15, 0.4);
    // Nebulae
    this._renderNebulae(ctx, cameraX, cameraY);
    // Mid stars
    this._renderLayer(ctx, cameraX, cameraY, width, height, 0.4, 0.7);
    // Particles
    this._renderParticles(ctx, cameraX, cameraY, width, height);
    // Near stars (foreground)
    this._renderLayer(ctx, cameraX, cameraY, width, height, 0.7, 1.0);
  }

  _renderLayer(ctx, camX, camY, width, height, minDepth, maxDepth) {
    const halfW = width * 0.5;
    const halfH = height * 0.5;

    for (const s of this.stars) {
      if (s.depth < minDepth || s.depth > maxDepth) continue;

      // Parallax offset
      const px = s.x - camX * (1 - s.depth) * 0.5;
      const py = s.y - camY * (1 - s.depth) * 0.5;

      // Cull
      const r = s.size * 2;
      if (px < -r || px > width + r || py < -r || py > height + r) continue;

      // Twinkle
      const twinkle = 0.7 + 0.3 * Math.sin(this.time * s.twinkleSpeed + s.twinklePhase);
      const alpha = s.brightness * twinkle;

      ctx.globalAlpha = alpha;
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(px, py, s.size * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  _renderNebulae(ctx, camX, camY) {
    for (const n of this.nebulae) {
      const px = n.x - camX * (1 - n.depth) * 0.3;
      const py = n.y - camY * (1 - n.depth) * 0.3;

      // Cull roughly
      if (px < -n.radius - 500 || py < -n.radius - 500) continue;

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(n.rotation);

      const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, n.radius);
      grad.addColorStop(0, this._hexToRgba(n.color, n.alpha * 0.5));
      grad.addColorStop(0.5, this._hexToRgba(n.color, n.alpha * 0.2));
      grad.addColorStop(1, this._hexToRgba(n.color, 0));

      ctx.globalAlpha = 1;
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(0, 0, n.radius, n.radius * 0.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  _renderParticles(ctx, camX, camY, width, height) {
    for (const p of this.particles) {
      const px = p.x - camX * (1 - p.depth) * 0.4;
      const py = p.y - camY * (1 - p.depth) * 0.4;

      if (px < -10 || px > width + 10 || py < -10 || py > height + 10) continue;

      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(px, py, p.size * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  _hexToRgba(hex, alpha) {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  // For save/load
  serialize() {
    return {
      stars: this.stars.map(s => ({ ...s, twinklePhase: s.twinklePhase })),
      nebulae: this.nebulae.map(n => ({ ...n })),
      particles: this.particles.map(p => ({ ...p })),
      time: this.time,
    };
  }

  static deserialize(data, seed) {
    const sf = new Starfield(seed);
    sf.stars = data.stars;
    sf.nebulae = data.nebulae;
    sf.particles = data.particles;
    sf.time = data.time;
    return sf;
  }
}