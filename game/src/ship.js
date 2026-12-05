// Player ship: movement, rendering, fuel/hull management
import { CONFIG } from './config.js';

export class Ship {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.angle = -Math.PI / 2; // Facing up
    this.velocity = { x: 0, y: 0 };
    this.speed = 0;

    // Resources
    this.fuel = CONFIG.SHIP.MAX_FUEL;
    this.maxFuel = CONFIG.SHIP.MAX_FUEL;
    this.hull = CONFIG.SHIP.MAX_HULL;
    this.maxHull = CONFIG.SHIP.MAX_HULL;

    // State
    this.boosting = false;
    this.scanning = false;
    this.scanProgress = 0;
    this.scanTarget = null;
    this.inDangerZone = false;

    // Visual
    this.thrustParticles = [];
    this.trail = [];
    this.maxTrail = 30;
    this.rotation = 0; // Visual rotation for smoothing
    this.shake = 0; // Screen shake when taking damage
  }

  update(dt, input, planets, star) {
    this.handleInput(dt, input);
    this.updatePhysics(dt);
    this.updateResources(dt);
    this.updateVisuals(dt);
    this.checkHazards(planets, star);
  }

  handleInput(dt, input) {
    // Rotation
    let turnInput = 0;
    if (input.isGroupDown('LEFT')) turnInput -= 1;
    if (input.isGroupDown('RIGHT')) turnInput += 1;
    this.angle += turnInput * CONFIG.SHIP.TURN_SPEED * dt;
    this.rotation = this.angle; // For rendering

    // Thrust
    const thrusting = input.isGroupDown('UP');
    this.boosting = thrusting && input.isGroupDown('BOOST') && this.fuel > 0;

    const accel = this.boosting ? CONFIG.SHIP.BASE_SPEED * CONFIG.SHIP.BOOST_MULTIPLIER : CONFIG.SHIP.BASE_SPEED;
    if (thrusting) {
      this.velocity.x += Math.cos(this.angle) * accel * dt;
      this.velocity.y += Math.sin(this.angle) * accel * dt;
    }

    // Reverse thrust
    if (input.isGroupDown('DOWN')) {
      this.velocity.x -= Math.cos(this.angle) * CONFIG.SHIP.BASE_SPEED * 0.5 * dt;
      this.velocity.y -= Math.sin(this.angle) * CONFIG.SHIP.BASE_SPEED * 0.5 * dt;
    }

    // Scanning
    if (input.wasGroupPressed('SCAN') && !this.scanning && this.fuel >= CONFIG.SHIP.SCAN_FUEL_COST) {
      this.startScan(planets);
    }

    // Cancel scan
    if (this.scanning && (input.wasGroupPressed('SCAN') || input.wasGroupPressed('BACK'))) {
      this.cancelScan();
    }
  }

  startScan(planets) {
    // Find nearest planet in range
    let nearest = null;
    let nearestDist = Infinity;
    for (const planet of planets) {
      if (planet.scanned) continue;
      if (planet.isInScanRange(this.x, this.y, CONFIG.SHIP.SCAN_RANGE)) {
        const dist = planet.getDistance(this.x, this.y);
        if (dist < nearestDist) {
          nearestDist = dist;
          nearest = planet;
        }
      }
    }

    if (nearest) {
      this.scanning = true;
      this.scanTarget = nearest;
      this.scanProgress = 0;
      this.fuel -= CONFIG.SHIP.SCAN_FUEL_COST;
    }
  }

  cancelScan() {
    this.scanning = false;
    this.scanTarget = null;
    this.scanProgress = 0;
  }

  updateScan(dt) {
    if (!this.scanning || !this.scanTarget) return;

    this.scanProgress += dt / CONFIG.SHIP.SCAN_TIME;
    if (this.scanProgress >= 1) {
      this.completeScan();
    }
  }

  completeScan() {
    if (this.scanTarget) {
      const report = this.scanTarget.generateScanReport();
      this.scanning = false;
      this.scanTarget = null;
      this.scanProgress = 0;
      return report;
    }
    return null;
  }

  updatePhysics(dt) {
    // Apply velocity
    this.x += this.velocity.x * dt;
    this.y += this.velocity.y * dt;

    // Space drag (simulate inertia)
    const drag = 0.98;
    this.velocity.x *= drag;
    this.velocity.y *= drag;

    this.speed = Math.sqrt(this.velocity.x ** 2 + this.velocity.y ** 2);

    // Add to trail
    this.trail.unshift({ x: this.x, y: this.y, alpha: 1 });
    if (this.trail.length > this.maxTrail) this.trail.pop();
  }

  updateResources(dt) {
    // Fuel consumption
    if (this.boosting) {
      this.fuel -= CONFIG.SHIP.BOOST_FUEL_COST * dt;
    } else if (this.speed > 10) {
      this.fuel -= CONFIG.SHIP.IDLE_FUEL_COST * dt;
    }

    this.fuel = Math.max(0, this.fuel);

    // Hull damage from hazards
    if (this.inDangerZone) {
      this.hull -= 5 * dt; // 5 HP per second in danger zone
      this.hull = Math.max(0, this.hull);
      this.shake = 0.3;
    } else {
      this.shake = Math.max(0, this.shake - dt * 2);
    }
  }

  updateVisuals(dt) {
    // Thrust particles
    if (this.speed > 20 || this.boosting) {
      const count = this.boosting ? 3 : 1;
      for (let i = 0; i < count; i++) {
        const spread = (Math.random() - 0.5) * 0.5;
        const backAngle = this.angle + Math.PI + spread;
        const speed = this.boosting ? 200 : 100;
        this.thrustParticles.push({
          x: this.x - Math.cos(this.angle) * 12,
          y: this.y - Math.sin(this.angle) * 12,
          vx: Math.cos(backAngle) * speed * Math.random(),
          vy: Math.sin(backAngle) * speed * Math.random(),
          life: 1,
          maxLife: this.boosting ? 0.6 : 0.4,
          size: this.boosting ? 4 : 2,
          color: this.boosting ? '#ff8040' : '#60c8ff'
        });
      }
    }

    // Update particles
    for (const p of this.thrustParticles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      p.vx *= 0.95;
      p.vy *= 0.95;
    }
    this.thrustParticles = this.thrustParticles.filter(p => p.life > 0);

    // Update trail
    for (const t of this.trail) {
      t.alpha *= 0.92;
    }
  }

  checkHazards(planets, star) {
    this.inDangerZone = false;

    // Star danger zone
    if (star && star.contains(this.x, this.y)) {
      this.inDangerZone = true;
    }

    // Planet hazard zones (atmospheric entry)
    for (const planet of planets) {
      const pos = planet.getPosition();
      const dx = pos.x - this.x;
      const dy = pos.y - this.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < planet.radius * 1.3) {
        this.inDangerZone = true;
        // Apply hazard damage based on planet type
        this.hull -= planet.hazard * 2 * dt;
        this.hull = Math.max(0, this.hull);
      }
    }
  }

  // Refuel at base (home position)
  refuel(amount) {
    this.fuel = Math.min(this.maxFuel, this.fuel + amount);
  }

  repairHull(amount) {
    this.hull = Math.min(this.maxHull, this.hull + amount);
  }

  getFuelRatio() {
    return this.fuel / this.maxFuel;
  }

  getHullRatio() {
    return this.hull / this.maxHull;
  }

  isDead() {
    return this.hull <= 0 || (this.fuel <= 0 && this.speed < 5);
  }

  render(ctx, cameraX, cameraY) {
    const sx = this.x - cameraX;
    const sy = this.y - cameraY;

    // Screen shake
    if (this.shake > 0) {
      ctx.save();
      ctx.translate(
        (Math.random() - 0.5) * this.shake * 10,
        (Math.random() - 0.5) * this.shake * 10
      );
    }

    // Trail
    ctx.strokeStyle = 'rgba(96, 200, 255, 0.3)';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    let first = true;
    for (const t of this.trail) {
      const tx = t.x - cameraX;
      const ty = t.y - cameraY;
      if (first) {
        ctx.moveTo(tx, ty);
        first = false;
      } else {
        ctx.lineTo(tx, ty);
      }
    }
    ctx.stroke();

    // Thrust particles
    for (const p of this.thrustParticles) {
      const px = p.x - cameraX;
      const py = p.y - cameraY;
      const alpha = p.life / p.maxLife;
      ctx.globalAlpha = alpha * 0.8;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(px, py, p.size * alpha, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Ship body
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(this.rotation);

    // Engine glow when thrusting
    if (this.speed > 10 || this.boosting) {
      const glowSize = this.boosting ? 25 : 15;
      const engineGradient = ctx.createRadialGradient(0, 15, 0, 0, 15, glowSize);
      engineGradient.addColorStop(0, this.boosting ? 'rgba(255, 128, 64, 0.8)' : 'rgba(96, 200, 255, 0.6)');
      engineGradient.addColorStop(1, 'rgba(255, 128, 64, 0)');
      ctx.fillStyle = engineGradient;
      ctx.beginPath();
      ctx.ellipse(0, 15, glowSize, glowSize * 0.6, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Ship hull
    const hullGradient = ctx.createLinearGradient(0, -18, 0, 15);
    hullGradient.addColorStop(0, '#4a5a6a');
    hullGradient.addColorStop(0.5, '#3a4a5a');
    hullGradient.addColorStop(1, '#2a3a4a');
    ctx.fillStyle = hullGradient;
    ctx.strokeStyle = '#5a7a8a';
    ctx.lineWidth = 2;

    // Ship shape (arrow-like)
    ctx.beginPath();
    ctx.moveTo(0, -18);           // Nose
    ctx.lineTo(10, 5);            // Right wing
    ctx.lineTo(6, 12);            // Right engine
    ctx.lineTo(0, 8);             // Center back
    ctx.lineTo(-6, 12);           // Left engine
    ctx.lineTo(-10, 5);           // Left wing
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cockpit
    ctx.fillStyle = 'rgba(100, 200, 255, 0.7)';
    ctx.beginPath();
    ctx.ellipse(0, -6, 5, 3, 0, 0, Math.PI * 2);
    ctx.fill();

    // Accent stripes
    ctx.strokeStyle = '#60c8ff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-4, -10);
    ctx.lineTo(-4, 5);
    ctx.moveTo(4, -10);
    ctx.lineTo(4, 5);
    ctx.stroke();

    // Scan indicator
    if (this.scanning && this.scanTarget) {
      const scanRadius = CONFIG.SHIP.SCAN_RANGE;
      const progress = this.scanProgress;
      ctx.strokeStyle = `rgba(96, 200, 255, ${0.5 + Math.sin(Date.now() * 0.01) * 0.3})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 4]);
      ctx.lineDashOffset = -Date.now() * 0.05;
      ctx.beginPath();
      ctx.arc(0, 0, scanRadius * (0.5 + progress * 0.5), -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress);
      ctx.stroke();
      ctx.setLineDash([]);

      // Scan progress text
      ctx.fillStyle = '#60c8ff';
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`SCANNING ${Math.floor(progress * 100)}%`, 0, -scanRadius - 15);
    }

    ctx.restore();

    if (this.shake > 0) {
      ctx.restore();
    }
  }
}