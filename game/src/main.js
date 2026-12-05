// Main game entry point and game loop
import { CONFIG } from './config.js';
import { InputManager } from './input.js';
import { Background, Star } from './background.js';
import { Planet, createPlanet } from './planet.js';
import { Ship } from './ship.js';
import { UI } from './ui.js';
import { SeededRandom } from './random.js';

class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.input = new InputManager();
    this.ui = new UI(canvas);

    // Game state
    this.state = CONFIG.STATE.TITLE;
    this.seed = Date.now();
    this.rng = new SeededRandom(this.seed);

    // Game objects
    this.background = null;
    this.star = null;
    this.planets = [];
    this.ship = null;

    // Mission tracking
    this.mission = {
      elapsedTime: 0,
      timeLimit: CONFIG.MISSION.TIME_LIMIT,
      planetsScanned: 0,
      totalPlanets: 0,
      totalScienceValue: 0,
      fuelRemaining: 0,
      hullRemaining: 0,
      defeatReason: null,
      lastScanReport: null
    };

    // Camera
    this.cameraX = 0;
    this.cameraY = 0;

    // Timing
    this.lastTime = 0;
    this.running = false;

    // Initialize
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    // Fixed resolution for consistency
    this.canvas.width = CONFIG.CANVAS_WIDTH;
    this.canvas.height = CONFIG.CANVAS_HEIGHT;
  }

  init() {
    // Generate new seed for each run
    this.seed = this.rng.newSeed();
    this.rng = new SeededRandom(this.seed);

    // Create background
    this.background = new Background(this.seed);

    // Create central star
    const starRadius = CONFIG.SYSTEM.STAR_RADIUS;
    this.star = new Star(0, 0, starRadius, this.seed + 1000);

    // Create planets
    this.planets = [];
    const planetCount = this.rng.int(CONFIG.SYSTEM.MIN_PLANETS, CONFIG.SYSTEM.MAX_PLANETS);
    let currentOrbit = CONFIG.SYSTEM.MIN_ORBIT_RADIUS;

    for (let i = 0; i < planetCount; i++) {
      // Add spacing
      currentOrbit += this.rng.range(CONFIG.SYSTEM.MIN_PLANET_SPACING, CONFIG.SYSTEM.MIN_PLANET_SPACING * 2);
      if (currentOrbit > CONFIG.SYSTEM.MAX_ORBIT_RADIUS) {
        currentOrbit = CONFIG.SYSTEM.MAX_ORBIT_RADIUS;
      }

      const orbitAngle = this.rng.range(0, Math.PI * 2);
      const planet = createPlanet(i, currentOrbit, orbitAngle, this.seed);
      this.planets.push(planet);
    }

    this.mission.totalPlanets = this.planets.length;

    // Create ship at base (center)
    this.ship = new Ship(0, 0);

    // Camera follows ship
    this.cameraX = 0;
    this.cameraY = 0;

    // Reset mission
    this.mission.elapsedTime = 0;
    this.mission.planetsScanned = 0;
    this.mission.totalScienceValue = 0;
    this.mission.defeatReason = null;
    this.mission.lastScanReport = null;

    // Clear UI
    this.ui.logEntries = [];
    this.ui.messages = [];
    this.ui.addLogEntry('Mission initialized. Awaiting launch orders.', 'info');
    this.ui.addLogEntry(`System seed: ${this.seed}`, 'info');
    this.ui.addLogEntry(`${this.planets.length} planetary bodies detected.`, 'info');
  }

  start() {
    this.init();
    this.state = CONFIG.STATE.PLAYING;
    this.running = true;
    this.lastTime = performance.now();
    this.loop();
  }

  loop() {
    if (!this.running) return;

    const now = performance.now();
    const dt = Math.min((now - this.lastTime) / 1000, 1 / 30); // Cap at 30fps minimum
    this.lastTime = now;

    this.update(dt);
    this.render();

    requestAnimationFrame(() => this.loop());
  }

  update(dt) {
    this.input.clear();

    switch (this.state) {
      case CONFIG.STATE.TITLE:
        if (this.input.wasGroupPressed('CONFIRM')) {
          this.start();
        }
        break;

      case CONFIG.STATE.PLAYING:
      case CONFIG.STATE.SCANNING:
        this.updatePlaying(dt);
        break;

      case CONFIG.STATE.DISCOVERY:
        if (this.input.wasGroupPressed('CONFIRM')) {
          this.state = CONFIG.STATE.PLAYING;
        }
        break;

      case CONFIG.STATE.VICTORY:
      case CONFIG.STATE.DEFEAT:
        if (this.input.wasGroupPressed('CONFIRM')) {
          this.state = CONFIG.STATE.TITLE;
        }
        break;

      case CONFIG.STATE.PAUSED:
        if (this.input.wasGroupPressed('PAUSE')) {
          this.state = CONFIG.STATE.PLAYING;
        }
        break;
    }

    this.ui.update(dt);
  }

  updatePlaying(dt) {
    // Pause
    if (this.input.wasGroupPressed('PAUSE')) {
      this.state = CONFIG.STATE.PAUSED;
      return;
    }

    // Update mission time
    this.mission.elapsedTime += dt;
    if (this.mission.elapsedTime >= this.mission.timeLimit) {
      this.defeat('time');
      return;
    }

    // Update game objects
    this.background.update(dt, this.ship.velocity.x, this.ship.velocity.y);
    this.star.update(dt);

    for (const planet of this.planets) {
      planet.update(dt);
    }

    // Update ship (pass planets for scanning)
    const scanReport = this.ship.update(dt, this.input, this.planets, this.star);

    // Handle scan completion
    if (scanReport) {
      this.handleScanComplete(scanReport);
    }

    // Update camera to follow ship smoothly
    this.cameraX += (this.ship.x - this.cameraX) * 0.1;
    this.cameraY += (this.ship.y - this.cameraY) * 0.1;

    // Check base proximity for refuel/repair
    this.checkBaseInteraction();

    // Check win/lose conditions
    if (this.ship.isDead()) {
      this.defeat(this.ship.hull <= 0 ? 'hull' : 'fuel');
      return;
    }

    this.checkVictory();
  }

  checkBaseInteraction() {
    const dist = Math.sqrt(this.ship.x ** 2 + this.ship.y ** 2);
    if (dist < 80) {
      // At base - refuel and repair
      const wasLowFuel = this.ship.fuel < this.ship.maxFuel * 0.9;
      const wasDamaged = this.ship.hull < this.ship.maxHull * 0.9;

      this.ship.refuel(CONFIG.MISSION.BASE_FUEL_REWARD * 0.1); // Gradual refuel
      this.ship.repairHull(CONFIG.MISSION.BASE_HULL_REPAIR * 0.05); // Gradual repair

      if (wasLowFuel && this.ship.fuel >= this.ship.maxFuel * 0.95) {
        this.ui.addMessage('FUEL TANKS FULL', 2, 'success');
        this.ui.addLogEntry('Fuel replenished at base station.', 'success');
      }
      if (wasDamaged && this.ship.hull >= this.ship.maxHull * 0.95) {
        this.ui.addMessage('HULL REPAIRS COMPLETE', 2, 'success');
        this.ui.addLogEntry('Hull integrity restored at base station.', 'success');
      }
    }
  }

  handleScanComplete(report) {
    this.mission.lastScanReport = report;
    this.mission.planetsScanned++;
    this.mission.totalScienceValue += report.discoveries.reduce((sum, d) => sum + d.value, 0);

    this.ui.addMessage(`SCAN COMPLETE: ${report.planetName}`, 3, 'success');
    this.ui.addLogEntry(`Scanned ${report.planetName} (${report.type}) — ${report.discoveries.length} discoveries`, 'discovery');

    for (const d of report.discoveries) {
      this.ui.addLogEntry(`  Found: ${d.name} (+${d.value} science)`, 'discovery');
    }

    this.state = CONFIG.STATE.DISCOVERY;
  }

  checkVictory() {
    const scanned = this.planets.filter(p => p.scanned).length;
    const required = Math.ceil(this.planets.length * CONFIG.MISSION.SURVEY_TARGET);

    if (scanned >= required) {
      // Check if back at base
      const dist = Math.sqrt(this.ship.x ** 2 + this.ship.y ** 2);
      if (dist < 100) {
        this.victory();
      } else {
        // Show return to base hint
        if (Math.random() < 0.01) { // Occasional reminder
          this.ui.addMessage(`Survey complete! Return to base (${Math.floor(dist)}m)`, 3, 'info');
        }
      }
    }
  }

  victory() {
    this.state = CONFIG.STATE.VICTORY;
    this.mission.fuelRemaining = this.ship.fuel;
    this.mission.hullRemaining = this.ship.hull;
    this.ui.addMessage('MISSION COMPLETE — SURVEY SUCCESSFUL', 5, 'success');
    this.ui.addLogEntry('MISSION SUCCESS: All objectives met. Returning to base.', 'success');
  }

  defeat(reason) {
    this.state = CONFIG.STATE.DEFEAT;
    this.mission.defeatReason = reason;
    this.mission.fuelRemaining = this.ship.fuel;
    this.mission.hullRemaining = this.ship.hull;
    this.mission.planetsScanned = this.planets.filter(p => p.scanned).length;

    const msg = reason === 'hull' ? 'HULL BREACH — SHIP LOST' :
                reason === 'fuel' ? 'FUEL EXHAUSTED — STRANDED' :
                'MISSION TIMEOUT';
    this.ui.addMessage(msg, 5, 'danger');
    this.ui.addLogEntry(`MISSION FAILED: ${msg}`, 'danger');
  }

  render() {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    // Clear
    ctx.fillStyle = '#05050a';
    ctx.fillRect(0, 0, w, h);

    if (this.state === CONFIG.STATE.TITLE) {
      // Render a preview background for title
      this.background.render(ctx, 0, 0);
      this.star.render(ctx, 0, 0);
      for (const planet of this.planets) {
        planet.render(ctx, 0, 0);
      }
    } else {
      // Game world
      this.background.render(ctx, this.cameraX, this.cameraY);
      this.star.render(ctx, this.cameraX, this.cameraY);

      // Planets
      for (const planet of this.planets) {
        const isTargeted = this.ship.scanning && this.ship.scanTarget === planet;
        const isScanning = this.ship.scanning && this.ship.scanTarget === planet;
        planet.render(ctx, this.cameraX, this.cameraY, isTargeted, isScanning);
      }

      // Ship
      this.ship.render(ctx, this.cameraX, this.cameraY);
    }

    // UI
    this.ui.render(this.ship, this.planets, this.state, this.mission, this.cameraX, this.cameraY);

    // Update status for screen readers
    this.updateStatusText();
  }

  updateStatusText() {
    const status = document.getElementById('status');
    if (!status) return;

    let text = '';
    switch (this.state) {
      case CONFIG.STATE.TITLE:
        text = 'Void Runner — Press Enter to start';
        break;
      case CONFIG.STATE.PLAYING:
        const scanned = this.planets.filter(p => p.scanned).length;
        text = `Playing — Fuel: ${Math.floor(this.ship.fuel)}/${this.ship.maxFuel}, Hull: ${Math.floor(this.ship.hull)}/${this.ship.maxHull}, Scanned: ${scanned}/${this.planets.length}`;
        break;
      case CONFIG.STATE.SCANNING:
        text = `Scanning ${this.ship.scanTarget?.name || 'target'} — ${Math.floor(this.ship.scanProgress * 100)}%`;
        break;
      case CONFIG.STATE.DISCOVERY:
        text = `Discovery: ${this.mission.lastScanReport?.planetName || 'Unknown'}`;
        break;
      case CONFIG.STATE.VICTORY:
        text = 'Mission complete — Victory';
        break;
      case CONFIG.STATE.DEFEAT:
        text = `Mission failed — ${this.mission.defeatReason}`;
        break;
      case CONFIG.STATE.PAUSED:
        text = 'Paused';
        break;
    }
    status.textContent = text;
  }
}

// Initialize game when DOM is ready
const canvas = document.getElementById('game');
const game = new Game(canvas);

// Expose for debugging
window.game = game;