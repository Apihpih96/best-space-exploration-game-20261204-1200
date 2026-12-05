// Background rendering: stars, nebulae, star field
import { CONFIG } from './config.js';
import { SeededRandom } from './random.js';

export class Background {
  constructor(seed) {
    this.rng = new SeededRandom(seed);
    this.stars = [];
    this.nebulae = [];
    this.canvasWidth = CONFIG.CANVAS_WIDTH;
    this.canvasHeight = CONFIG.CANVAS_HEIGHT;
    this.generate();
  }

  generate() {
    // Generate background stars (parallax layers)
    this.stars = [];
    for (let layer = 0; layer < 3; layer++) {
      const count = CONFIG.VISUAL.BG_STARS / 3;
      const size = 0.5 + layer * 0.5;
      const alpha = 0.3 + layer * 0.2;
      const speed = 0.05 * (layer + 1);

      for (let i = 0; i < count; i++) {
        this.stars.push({
          x: this.rng.range(0, this.canvasWidth),
          y: this.rng.range(0, this.canvasHeight),
          size: size * this.rng.range(0.5, 1.5),
          alpha: alpha * this.rng.range(0.5, 1),
          color: this.rng.bool(0.7) ? '#ffffff' : (this.rng.bool(0.5) ? '#fff8e8' : '#c8e8ff'),
          speed,
          layer
        });
      }
    }

    // Generate nebula clouds
    this.nebulae = [];
    for (let i = 0; i < CONFIG.VISUAL.NEBULA_LAYERS; i++) {
      const cx = this.rng.range(0, this.canvasWidth);
      const cy = this.rng.range(0, this.canvasHeight);
      const radius = this.rng.range(200, 400);
      const color = this.rng.choice([
        { r: 120, g: 60, b: 180 },  // Purple
        { r: 60, g: 120, b: 180 },  // Blue
        { r: 180, g: 60, b: 100 },  // Red/pink
        { r: 100, g: 180, b: 120 }, // Teal
      ]);
      this.nebulae.push({
        x: cx,
        y: cy,
        radius,
        color,
        alpha: this.rng.range(0.02, 0.06),
        rotation: this.rng.range(0, Math.PI * 2),
        rotSpeed: this.rng.range(-0.0001, 0.0001)
      });
    }
  }

  update(dt, cameraX, cameraY) {
    // Update star positions for parallax
    for (const star of this.stars) {
      star.x -= cameraX * star.speed * dt * 60;
      star.y -= cameraY * star.speed * dt * 60;

      // Wrap around
      if (star.x < -10) star.x = this.canvasWidth + 10;
      if (star.x > this.canvasWidth + 10) star.x = -10;
      if (star.y < -10) star.y = this.canvasHeight + 10;
      if (star.y > this.canvasHeight + 10) star.y = -10;
    }

    // Update nebulae
    for (const nebula of this.nebulae) {
      nebula.rotation += nebula.rotSpeed * dt * 60;
    }
  }

  render(ctx, cameraX, cameraY) {
    // Render nebulae first (behind stars)
    for (const nebula of this.nebulae) {
      ctx.save();
      ctx.translate(nebula.x - cameraX * 0.1, nebula.y - cameraY * 0.1);
      ctx.rotate(nebula.rotation);

      const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, nebula.radius);
      gradient.addColorStop(0, `rgba(${nebula.color.r}, ${nebula.color.g}, ${nebula.color.b}, ${nebula.alpha})`);
      gradient.addColorStop(0.5, `rgba(${nebula.color.r}, ${nebula.color.g}, ${nebula.color.b}, ${nebula.alpha * 0.3})`);
      gradient.addColorStop(1, `rgba(${nebula.color.r}, ${nebula.color.g}, ${nebula.color.b}, 0)`);

      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.ellipse(0, 0, nebula.radius, nebula.radius * 0.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Render stars
    for (const star of this.stars) {
      ctx.globalAlpha = star.alpha;
      ctx.fillStyle = star.color;
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

// Star rendering (the central star of the system)
export class Star {
  constructor(x, y, radius, seed) {
    this.x = x;
    this.y = y;
    this.radius = radius;
    this.rng = new SeededRandom(seed);
    this.pulsePhase = 0;
    this.coronaParticles = [];
    this.generateCorona();
  }

  generateCorona() {
    for (let i = 0; i < 30; i++) {
      this.coronaParticles.push({
        angle: this.rng.range(0, Math.PI * 2),
        distance: this.rng.range(this.radius * 1.1, this.radius * 1.8),
        size: this.rng.range(2, 8),
        speed: this.rng.range(0.3, 1.2),
        alpha: this.rng.range(0.1, 0.4),
        color: this.rng.bool(0.6) ? CONFIG.VISUAL.STAR_COLOR : CONFIG.VISUAL.STAR_GLOW
      });
    }
  }

  update(dt) {
    this.pulsePhase += dt * 2;
    for (const p of this.coronaParticles) {
      p.angle += p.speed * dt * 0.5;
      p.distance = this.radius * 1.1 + Math.sin(this.pulsePhase + p.angle * 3) * (this.radius * 0.3);
    }
  }

  render(ctx, cameraX, cameraY) {
    const sx = this.x - cameraX;
    const sy = this.y - cameraY;

    // Corona glow
    const coronaGradient = ctx.createRadialGradient(sx, sy, this.radius, sx, sy, this.radius * 2.5);
    coronaGradient.addColorStop(0, 'rgba(255, 216, 96, 0.15)');
    coronaGradient.addColorStop(0.5, 'rgba(255, 200, 50, 0.05)');
    coronaGradient.addColorStop(1, 'rgba(255, 180, 20, 0)');
    ctx.fillStyle = coronaGradient;
    ctx.beginPath();
    ctx.arc(sx, sy, this.radius * 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Corona particles
    for (const p of this.coronaParticles) {
      const px = sx + Math.cos(p.angle) * p.distance;
      const py = sy + Math.sin(p.angle) * p.distance;
      ctx.globalAlpha = p.alpha * (0.7 + Math.sin(this.pulsePhase * 2 + p.angle) * 0.3);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(px, py, p.size, 0, Math.PI * 2);
      ctx.fill();
    }

    // Star surface
    const starGradient = ctx.createRadialGradient(sx, sy, 0, sx, sy, this.radius);
    starGradient.addColorStop(0, '#fffef0');
    starGradient.addColorStop(0.3, '#fff8d0');
    starGradient.addColorStop(0.7, '#ffd860');
    starGradient.addColorStop(1, '#ffb020');
    ctx.fillStyle = starGradient;
    ctx.beginPath();
    ctx.arc(sx, sy, this.radius, 0, Math.PI * 2);
    ctx.fill();

    // Core highlight
    ctx.globalAlpha = 0.6;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(sx - this.radius * 0.2, sy - this.radius * 0.2, this.radius * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Check if a point is inside the star (danger zone)
  contains(x, y) {
    const dx = x - this.x;
    const dy = y - this.y;
    return dx * dx + dy * dy < this.radius * this.radius * 1.2; // Extended danger zone
  }
}