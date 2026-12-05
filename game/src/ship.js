// Voidfarer - Player Ship
// Ship physics, rendering, and systems

import { CONFIG } from './config.js';

export class Ship {
  constructor(x = 0, y = 0) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.angle = -Math.PI / 2; // Pointing up
    this.angularVelocity = 0;

    // Resources
    this.fuel = CONFIG.SHIP.MAX_FUEL;
    this.maxFuel = CONFIG.SHIP.MAX_FUEL;
    this.hull = CONFIG.SHIP.HULL_MAX;
    this.maxHull = CONFIG.SHIP.HULL_MAX;

    // Systems
    this.scanCooldown = 0;
    this.scanning = false;
    this.scanProgress = 0;
    this.scanTarget = null;

    // Visual
    this.thrusting = false;
    this.reverseThrusting = false;
    this.turningLeft = false;
    this.turningRight = false;
    this.thrustParticles = [];
    this.trailParticles = [];
    this.engineGlow = 0;

    // State
    this.alive = true;
    this.docked = false;
    this.dockTarget = null;
  }

  update(dt, input, planetSystem) {
    if (!this.alive) return;

    // Handle docking
    if (this.docked && this.dockTarget) {
      this.x = this.dockTarget.x;
      this.y = this.dockTarget.y;
      this.vx = 0;
      this.vy = 0;
      // Refuel while docked
      this.fuel = Math.min(this.maxFuel, this.fuel + dt * 50);
      // Repair hull slowly
      this.hull = Math.min(this.maxHull, this.hull + dt * 5);
      return;
    }

    // Input handling
    this.thrusting = input.getThrust();
    this.reverseThrusting = input.getReverse();
    this.turningLeft = input.getTurnLeft();
    this.turningRight = input.getTurnRight();

    // Rotation
    let targetAngularVel = 0;
    if (this.turningLeft) targetAngularVel -= CONFIG.SHIP.TURN_RATE;
    if (this.turningRight) targetAngularVel += CONFIG.SHIP.TURN_RATE;
    this.angularVelocity = this._lerp(this.angularVelocity, targetAngularVel, 0.15);
    this.angle += this.angularVelocity * dt;

    // Thrust
    let thrustPower = 0;
    if (this.thrusting && this.fuel > 0) {
      thrustPower = 1;
      this.fuel -= CONFIG.SHIP.FUEL_CONSUMPTION_THRUST * dt;
    } else if (this.reverseThrusting && this.fuel > 0) {
      thrustPower = -0.5;
      this.fuel -= CONFIG.SHIP.FUEL_CONSUMPTION_THRUST * 0.5 * dt;
    }

    // Apply thrust
    if (thrustPower !== 0) {
      const ax = Math.cos(this.angle) * CONFIG.SHIP.ACCELERATION * thrustPower;
      const ay = Math.sin(this.angle) * CONFIG.SHIP.ACCELERATION * thrustPower;
      this.vx += ax * dt;
      this.vy += ay * dt;
      this._spawnThrustParticles(thrustPower > 0);
    }

    // Idle fuel consumption
    this.fuel -= CONFIG.SHIP.FUEL_CONSUMPTION_IDLE * dt;
    this.fuel = Math.max(0, this.fuel);

    // Drag
    this.vx *= CONFIG.SHIP.DRAG;
    this.vy *= CONFIG.SHIP.DRAG;

    // Cap speed
    const speed = Math.hypot(this.vx, this.vy);
    if (speed > CONFIG.SHIP.MAX_SPEED) {
      this.vx = (this.vx / speed) * CONFIG.SHIP.MAX_SPEED;
      this.vy = (this.vy / speed) * CONFIG.SHIP.MAX_SPEED;
    }

    // Update position
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // Scan system
    if (this.scanCooldown > 0) {
      this.scanCooldown -= dt;
    }

    if (input.getScan() && this.scanCooldown <= 0 && this.fuel >= CONFIG.SHIP.FUEL_CONSUMPTION_SCAN) {
      this._startScan(planetSystem);
    }

    // Update scan progress
    if (this.scanning) {
      this.scanProgress += dt / 1.5; // 1.5 second scan
      if (this.scanProgress >= 1) {
        this._completeScan(planetSystem);
      }
    }

    // Update particles
    this._updateParticles(dt);
    this.engineGlow = this._lerp(this.engineGlow, this.thrusting ? 1 : 0, 0.2);
  }

  _startScan(planetSystem) {
    const result = planetSystem.getNearestPlanet(this.x, this.y, CONFIG.SHIP.SCAN_RANGE);
    if (result.planet) {
      this.scanning = true;
      this.scanProgress = 0;
      this.scanTarget = result.planet;
      this.scanCooldown = CONFIG.SHIP.SCAN_COOLDOWN;
      this.fuel -= CONFIG.SHIP.FUEL_CONSUMPTION_SCAN;
      this.scanTarget.visited = true;
    }
  }

  _completeScan(planetSystem) {
    if (this.scanTarget) {
      const discovered = this.scanTarget.scan();
      this.scanning = false;
      this.scanProgress = 0;
      this.scanTarget = null;
      return discovered;
    }
    this.scanning = false;
    this.scanProgress = 0;
    this.scanTarget = null;
    return [];
  }

  _updateParticles(dt) {
    // Thrust particles
    for (let i = this.thrustParticles.length - 1; i >= 0; i--) {
      const p = this.thrustParticles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.alpha = p.life / p.maxLife;
      p.size *= 0.98;
      if (p.life <= 0) this.thrustParticles.splice(i, 1);
    }

    // Trail particles
    for (let i = this.trailParticles.length - 1; i >= 0; i--) {
      const p = this.trailParticles[i];
      p.life -= dt;
      p.alpha = p.life / p.maxLife;
      if (p.life <= 0) this.trailParticles.splice(i, 1);
    }

    // Add trail particle occasionally
    if (Math.random() < 0.3 * dt * 60) {
      this.trailParticles.push({
        x: this.x,
        y: this.y,
        size: 2 + Math.random() * 2,
        alpha: 0.3,
        maxLife: 0.5 + Math.random() * 0.5,
        life: 0.5 + Math.random() * 0.5,
        color: CONFIG.COLORS.SHIP_THRUST,
      });
    }
  }

  _spawnThrustParticles(forward = true) {
    const backAngle = this.angle + (forward ? Math.PI : 0);
    const spread = 0.4;
    const count = forward ? 3 : 1;

    for (let i = 0; i < count; i++) {
      const angle = backAngle + (Math.random() - 0.5) * spread;
      const speed = 100 + Math.random() * 200;
      this.thrustParticles.push({
        x: this.x + Math.cos(backAngle) * 12,
        y: this.y + Math.sin(backAngle) * 12,
        vx: Math.cos(angle) * speed + this.vx * 0.3,
        vy: Math.sin(angle) * speed + this.vy * 0.3,
        size: 2 + Math.random() * 3,
        alpha: 0.8,
        maxLife: 0.2 + Math.random() * 0.3,
        life: 0.2 + Math.random() * 0.3,
        color: forward ? CONFIG.COLORS.SHIP_THRUST : '#8ab4f8',
      });
    }
  }

  _lerp(a, b, t) {
    return a + (b - a) * t;
  }

  // Dock with a planet
  tryDock(planetSystem) {
    const result = planetSystem.getNearestPlanet(this.x, this.y, 80);
    if (result.planet && result.distance <= 80 && this.vx === 0 && this.vy === 0) {
      this.docked = true;
      this.dockTarget = result.planet;
      return true;
    }
    return false;
  }

  // Undock
  undock() {
    this.docked = false;
    this.dockTarget = null;
  }

  // Take damage
  damage(amount) {
    this.hull = Math.max(0, this.hull - amount);
    if (this.hull <= 0) {
      this.alive = false;
    }
  }

  // Refuel
  refuel(amount) {
    this.fuel = Math.min(this.maxFuel, this.fuel + amount);
  }

  // Repair
  repair(amount) {
    this.hull = Math.min(this.maxHull, this.hull + amount);
  }

  // Get fuel percentage
  getFuelPercent() {
    return this.fuel / this.maxFuel;
  }

  // Get hull percentage
  getHullPercent() {
    return this.hull / this.maxHull;
  }

  // Check if can scan
  canScan() {
    return this.scanCooldown <= 0 && this.fuel >= CONFIG.SHIP.FUEL_CONSUMPTION_SCAN && !this.scanning;
  }

  render(ctx, cameraX, cameraY) {
    const sx = this.x - cameraX;
    const sy = this.y - cameraY;

    // Render trail particles
    for (const p of this.trailParticles) {
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x - cameraX, p.y - cameraY, p.size, 0, Math.PI * 2);
      ctx.fill();
    }

    // Render thrust particles
    for (const p of this.thrustParticles) {
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x - cameraX, p.y - cameraY, p.size, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.globalAlpha = 1;

    // Engine glow
    if (this.engineGlow > 0.05) {
      const backAngle = this.angle + Math.PI;
      const glowX = sx + Math.cos(backAngle) * 10;
      const glowY = sy + Math.sin(backAngle) * 10;
      const grad = ctx.createRadialGradient(glowX, glowY, 0, glowX, glowY, 30 * this.engineGlow);
      grad.addColorStop(0, `rgba(78, 205, 196, ${0.6 * this.engineGlow})`);
      grad.addColorStop(0.5, `rgba(78, 205, 196, ${0.2 * this.engineGlow})`);
      grad.addColorStop(1, 'rgba(78, 205, 196, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(glowX, glowY, 30 * this.engineGlow, 0, Math.PI * 2);
      ctx.fill();
    }

    // Ship body
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(this.angle);

    // Ship shadow/depth
    ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(-10, 10);
    ctx.lineTo(0, 6);
    ctx.lineTo(10, 10);
    ctx.closePath();
    ctx.fill();

    // Ship main body
    const bodyGrad = ctx.createLinearGradient(0, -18, 0, 10);
    bodyGrad.addColorStop(0, '#ffffff');
    bodyGrad.addColorStop(0.5, '#c8d0e0');
    bodyGrad.addColorStop(1, '#8a9bb8');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(-10, 10);
    ctx.lineTo(-4, 6);
    ctx.lineTo(4, 6);
    ctx.lineTo(10, 10);
    ctx.closePath();
    ctx.fill();

    // Cockpit
    const cockpitGrad = ctx.createLinearGradient(0, -12, 0, 2);
    cockpitGrad.addColorStop(0, 'rgba(74, 144, 217, 0.9)');
    cockpitGrad.addColorStop(1, 'rgba(40, 80, 140, 0.9)');
    ctx.fillStyle = cockpitGrad;
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(-5, 2);
    ctx.lineTo(5, 2);
    ctx.closePath();
    ctx.fill();

    // Wing accents
    ctx.fillStyle = 'rgba(74, 144, 217, 0.8)';
    ctx.beginPath();
    ctx.moveTo(-10, 8);
    ctx.lineTo(-14, 14);
    ctx.lineTo(-6, 8);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(10, 8);
    ctx.lineTo(14, 14);
    ctx.lineTo(6, 8);
    ctx.closePath();
    ctx.fill();

    // Center line
    ctx.strokeStyle = 'rgba(74, 144, 217, 0.6)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(0, 10);
    ctx.stroke();

    ctx.restore();

    // Scan indicator
    if (this.scanning && this.scanTarget) {
      const tx = this.scanTarget.x - cameraX;
      const ty = this.scanTarget.y - cameraY;
      ctx.strokeStyle = `rgba(74, 144, 217, ${0.5 + 0.3 * Math.sin(Date.now() / 200)})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([10, 5]);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      ctx.setLineDash([]);

      // Scan progress ring on target
      ctx.strokeStyle = `rgba(74, 144, 217, 0.8)`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(tx, ty, this.scanTarget.radius + 10 + 5 * Math.sin(Date.now() / 100), 0, Math.PI * 2 * this.scanProgress);
      ctx.stroke();
    }

    // Scan range indicator (when scan ready)
    if (this.canScan() && !this.scanning) {
      ctx.strokeStyle = 'rgba(74, 144, 217, 0.15)';
      ctx.lineWidth = 1;
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.arc(sx, sy, CONFIG.SHIP.SCAN_RANGE, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Dock indicator
    if (this.docked && this.dockTarget) {
      ctx.fillStyle = CONFIG.COLORS.UI_GOOD;
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('DOCKED - REFUELING', sx, sy - 40);
    }
  }

  serialize() {
    return {
      x: this.x,
      y: this.y,
      vx: this.vx,
      vy: this.vy,
      angle: this.angle,
      angularVelocity: this.angularVelocity,
      fuel: this.fuel,
      maxFuel: this.maxFuel,
      hull: this.hull,
      maxHull: this.maxHull,
      alive: this.alive,
      docked: this.docked,
      dockTargetId: this.dockTarget?.id || null,
    };
  }

  static deserialize(data, planetSystem) {
    const ship = new Ship(data.x, data.y);
    ship.vx = data.vx;
    ship.vy = data.vy;
    ship.angle = data.angle;
    ship.angularVelocity = data.angularVelocity;
    ship.fuel = data.fuel;
    ship.maxFuel = data.maxFuel;
    ship.hull = data.hull;
    ship.maxHull = data.maxHull;
    ship.alive = data.alive;
    ship.docked = data.docked;
    if (data.dockTargetId) {
      ship.dockTarget = planetSystem.planets.find(p => p.id === data.dockTargetId) || null;
    }
    return ship;
  }
}