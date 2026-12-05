// Voidfarer - Main Game Entry Point
// Initializes systems, runs game loop, handles state transitions

import { CONFIG } from './config.js';
import { InputManager } from './input.js';
import { Starfield } from './starfield.js';
import { PlanetSystem } from './planets.js';
import { Ship } from './ship.js';
import { UI } from './ui.js';
import { SeededRandom } from './random.js';

// Demo mode: 'title', 'gameplay', 'discovery', 'victory'
const DEMO_MODE = new URLSearchParams(window.location.search).get('demo') || null;

class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');

    // Core systems
    this.input = new InputManager(canvas);
    this.starfield = new Starfield(42);
    this.planetSystem = new PlanetSystem(42);
    this.ship = new Ship(0, -800); // Start near first planet
    this.ui = new UI(canvas);

    // Game state
    this.running = false;
    this.lastTime = 0;
    this.seed = 42;

    // Camera
    this.cameraX = 0;
    this.cameraY = 0;
    this.cameraLerp = 0.1;

    // Loading
    this.loading = true;
    this.loadProgress = 0;

    // Demo mode state
    this.demoMode = DEMO_MODE;
    this.demoTimer = 0;

    // Size handling
    this.resize();
    window.addEventListener('resize', () => this.resize());

    // Initialize
    this._init();
  }

  _init() {
    // Simulate loading
    const steps = ['Initializing navigation...', 'Generating star system...', 'Calibrating sensors...', 'Ready'];
    let step = 0;
    const loadingEl = document.getElementById('loading');
    const loadBar = document.getElementById('loadBar');
    const loadText = document.getElementById('loadText');

    const loadInterval = setInterval(() => {
      step++;
      this.loadProgress = step / steps.length;
      if (loadText) loadText.textContent = `${Math.round(this.loadProgress * 100)}%`;
      if (loadBar) loadBar.style.width = `${this.loadProgress * 100}%`;

      if (step >= steps.length) {
        clearInterval(loadInterval);
        this.loading = false;
        if (loadingEl) loadingEl.style.display = 'none';
        this.start();
      }
    }, 300);
  }

  _setupDemo() {
    if (!this.demoMode) return;

    // Hide loading immediately in demo mode
    const loadingEl = document.getElementById('loading');
    if (loadingEl) loadingEl.style.display = 'none';
    this.loading = false;

    switch (this.demoMode) {
      case 'title':
        // Stay on title screen
        this.ui.setState(CONFIG.STATE.TITLE);
        this.running = true;
        this.lastTime = performance.now();
        break;

      case 'gameplay':
        // Start game, position ship in interesting location
        this.ui.setState(CONFIG.STATE.PLAYING);
        this.ui.addLog('Survey ship VOIDFARER online.');
        this.ui.addLog('Mission: Complete planetary survey of target system.');
        // Position ship between planets for good screenshot
        const p1 = this.planetSystem.planets[0];
        const p2 = this.planetSystem.planets[1];
        if (p1 && p2) {
          this.ship.x = (p1.x + p2.x) / 2;
          this.ship.y = (p1.y + p2.y) / 2;
        }
        this.cameraX = this.ship.x;
        this.cameraY = this.ship.y;
        this.running = true;
        this.lastTime = performance.now();
        break;

      case 'discovery':
        // Start game, scan first planet to show discovery
        this.ui.setState(CONFIG.STATE.PLAYING);
        this.ui.addLog('Survey ship VOIDFARER online.');
        // Position ship at first planet
        const planet = this.planetSystem.planets[0];
        if (planet) {
          this.ship.x = planet.x;
          this.ship.y = planet.y;
          this.ship.docked = true;
          this.ship.dockTarget = planet;
          planet.visited = true;
          // Simulate a scan that found resources
          planet.scanned = true;
          planet.scanProgress = 1;
          planet.surveyComplete = true;
          planet.discoveredResources = ['water', 'minerals', 'life_signs'];
          this.ui.showScanResults(['water', 'minerals', 'life_signs'], planet);
        }
        this.cameraX = this.ship.x;
        this.cameraY = this.ship.y;
        this.running = true;
        this.lastTime = performance.now();
        break;

      case 'victory':
        // Show victory screen
        this.ui.setState(CONFIG.STATE.WON);
        this.ui.setWinData({
          surveyed: 6,
          value: 520,
          hasLife: true,
          hasArtifacts: true,
        });
        this.ui.addLog('SURVEY COMPLETE. All mission objectives achieved.');
        this.running = true;
        this.lastTime = performance.now();
        break;
    }
  }

  resize() {
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = window.innerWidth * dpr;
    this.canvas.height = window.innerHeight * dpr;
    this.canvas.style.width = window.innerWidth + 'px';
    this.canvas.style.height = window.innerHeight + 'px';
    this.ctx.scale(dpr, dpr);
    this.logicalWidth = window.innerWidth;
    this.logicalHeight = window.innerHeight;
  }

  start() {
    this._setupDemo();
    if (!this.demoMode) {
      this.ui.addLog('Survey ship VOIDFARER online.');
      this.ui.addLog('Mission: Complete planetary survey of target system.');
      this.ui.addLog('Manage fuel. Scan planets. Discover resources.');
      this.ui.addMessage('Survey mission initiated. Good luck, Captain.', 5000, 'info');
    }
    requestAnimationFrame((t) => this._loop(t));
  }

  _loop(time) {
    if (!this.running) return;

    const dt = Math.min(1/30, (time - this.lastTime) / 1000);
    this.lastTime = time;

    this._update(dt);
    this._render();

    requestAnimationFrame((t) => this._loop(t));
  }

  _update(dt) {
    // Update input (skip in demo mode)
    if (!this.demoMode) {
      this.input.update();
    }

    // Demo mode: just update visual systems, no gameplay logic
    if (this.demoMode) {
      this.starfield.update(dt, this.cameraX, this.cameraY);
      this.planetSystem.update(dt);
      // Update camera to follow ship
      this.cameraX += (this.ship.x - this.cameraX) * this.cameraLerp * 60 * dt;
      this.cameraY += (this.ship.y - this.cameraY) * this.cameraLerp * 60 * dt;
      this.ui.update(dt, this.ship, this.planetSystem, this.input);
      return;
    }

    // Handle state-specific updates
    const state = this.ui.getState();

    if (state === CONFIG.STATE.TITLE) {
      const action = this.ui.update(dt, this.ship, this.planetSystem, this.input);
      if (action === 'start') {
        this.ui.setState(CONFIG.STATE.PLAYING);
        this.ui.addLog('Beginning survey operation...');
      }
      return;
    }

    if (state === CONFIG.STATE.PLAYING) {
      // Check pause
      if (this.input.getPause()) {
        this.ui.setState(CONFIG.STATE.PAUSED);
        return;
      }

      // Update systems
      this.starfield.update(dt, this.cameraX, this.cameraY);
      this.planetSystem.update(dt);

      // Update ship
      const scanResults = this.ship.update(dt, this.input, this.planetSystem);
      if (scanResults && scanResults.length > 0) {
        this.ui.showScanResults(scanResults, this.ship.scanTarget);
      }

      // Update camera to follow ship
      this.cameraX += (this.ship.x - this.cameraX) * this.cameraLerp * 60 * dt;
      this.cameraY += (this.ship.y - this.cameraY) * this.cameraLerp * 60 * dt;

      // Update UI
      const uiAction = this.ui.update(dt, this.ship, this.planetSystem, this.input);
      if (uiAction === 'restart') {
        this._restart();
      }

      // Check win/lose
      this._checkConditions();
    }

    if (state === CONFIG.STATE.PAUSED) {
      if (this.input.getPause() || this.input.getConfirm()) {
        this.ui.setState(CONFIG.STATE.PLAYING);
      }
    }

    if (state === CONFIG.STATE.WON || state === CONFIG.STATE.LOST) {
      const action = this.ui.update(dt, this.ship, this.planetSystem, this.input);
      if (action === 'restart') {
        this._restart();
      }
    }
  }

  _checkConditions() {
    // Lose: out of fuel and not moving, or hull destroyed
    if (!this.ship.alive) {
      this._lose('Hull breached. Ship destroyed.');
      return;
    }

    if (this.ship.fuel <= 0 && Math.hypot(this.ship.vx, this.ship.vy) < 5 && !this.ship.docked) {
      // Give a moment before game over
      this._lose('Fuel exhausted. Stranded in deep space.');
      return;
    }

    // Win: check win condition
    const winCheck = this.planetSystem.checkWinCondition();
    if (winCheck.win) {
      this._win(winCheck);
    }
  }

  _win(data) {
    this.ui.setState(CONFIG.STATE.WON);
    this.ui.setWinData(data);
    this.ui.addLog('SURVEY COMPLETE. All mission objectives achieved.');
    this.ui.addMessage('SURVEY COMPLETE! Transmission sent to Command.', 10000, 'success');
  }

  _lose(reason) {
    this.ui.setState(CONFIG.STATE.LOST);
    this.ui.setWinData({
      reason,
      surveyed: this.planetSystem.getSurveyedCount(),
      value: this.planetSystem.getTotalResourceValue(),
    });
    this.ui.addLog(`MISSION FAILED: ${reason}`);
    this.ui.addMessage(reason, 10000, 'danger');
  }

  _restart() {
    // Regenerate with new seed
    this.seed = Math.floor(Math.random() * 1000000);
    this.starfield = new Starfield(this.seed);
    this.planetSystem = new PlanetSystem(this.seed);
    this.ship = new Ship(0, -800);
    this.ui = new UI(this.canvas);
    this.cameraX = 0;
    this.cameraY = 0;
    this.ui.setState(CONFIG.STATE.PLAYING);
    this.ui.addLog('Survey ship VOIDFARER online.');
    this.ui.addLog('Mission: Complete planetary survey of target system.');
    this.ui.addLog('Manage fuel. Scan planets. Discover resources.');
    this.ui.addMessage('New survey initiated. Good luck, Captain.', 5000, 'info');
  }

  _render() {
    const ctx = this.ctx;
    const w = this.logicalWidth;
    const h = this.logicalHeight;

    // Clear
    ctx.fillStyle = CONFIG.COLORS.BG;
    ctx.fillRect(0, 0, w, h);

    // Render starfield (background)
    this.starfield.render(ctx, this.cameraX, this.cameraY, w, h);

    // Render sun
    this._renderSun(ctx);

    // Render planets
    for (const planet of this.planetSystem.planets) {
      this._renderPlanet(ctx, planet);
    }

    // Render ship
    this.ship.render(ctx, this.cameraX, this.cameraY);

    // Render UI
    this.ui.render(ctx, this.ship, this.planetSystem);
  }

  _renderSun(ctx) {
    const sun = this.planetSystem.sun;
    const sx = sun.x - this.cameraX;
    const sy = sun.y - this.cameraY;
    const w = this.logicalWidth;
    const h = this.logicalHeight;

    // Cull if off screen
    if (sx < -sun.glowRadius || sx > w + sun.glowRadius || sy < -sun.glowRadius || sy > h + sun.glowRadius) return;

    // Glow layers
    for (let i = 3; i >= 1; i--) {
      const radius = sun.glowRadius * (i / 3);
      const alpha = 0.08 * (i / 3);
      const grad = ctx.createRadialGradient(sx, sy, 0, sx, sy, radius);
      grad.addColorStop(0, `rgba(241, 196, 15, ${alpha})`);
      grad.addColorStop(0.5, `rgba(243, 156, 18, ${alpha * 0.5})`);
      grad.addColorStop(1, 'rgba(243, 156, 18, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(sx, sy, radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // Corona particles
    const time = Date.now() / 1000;
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2 + time * 0.3;
      const r = sun.radius + Math.sin(time * 2 + i) * 8;
      const px = sx + Math.cos(angle) * r;
      const py = sy + Math.sin(angle) * r;
      ctx.fillStyle = `rgba(255, 220, 100, ${0.4 + 0.2 * Math.sin(time * 3 + i)})`;
      ctx.beginPath();
      ctx.arc(px, py, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Sun surface
    const surfaceGrad = ctx.createRadialGradient(sx, sy, 0, sx, sy, sun.radius);
    surfaceGrad.addColorStop(0, '#fffde7');
    surfaceGrad.addColorStop(0.3, '#fff8d0');
    surfaceGrad.addColorStop(0.7, '#f1c40f');
    surfaceGrad.addColorStop(1, '#e6a800');
    ctx.fillStyle = surfaceGrad;
    ctx.beginPath();
    ctx.arc(sx, sy, sun.radius, 0, Math.PI * 2);
    ctx.fill();

    // Sun spots
    ctx.fillStyle = 'rgba(200, 150, 0, 0.3)';
    for (let i = 0; i < 5; i++) {
      const angle = (i * 2.3 + time * 0.1) % (Math.PI * 2);
      const r = sun.radius * 0.4;
      const px = sx + Math.cos(angle) * r;
      const py = sy + Math.sin(angle) * r;
      ctx.beginPath();
      ctx.arc(px, py, 8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _renderPlanet(ctx, planet) {
    const px = planet.x - this.cameraX;
    const py = planet.y - this.cameraY;
    const w = this.logicalWidth;
    const h = this.logicalHeight;

    // Cull
    if (px < -planet.radius - 50 || px > w + planet.radius + 50 || py < -planet.radius - 50 || py > h + planet.radius + 50) return;

    // Atmosphere glow
    if (planet.scanned || planet.surveyComplete) {
      const glowGrad = ctx.createRadialGradient(px, py, planet.radius, px, py, planet.radius + 30);
      glowGrad.addColorStop(0, planet.glowColor + '40');
      glowGrad.addColorStop(1, planet.glowColor + '00');
      ctx.fillStyle = glowGrad;
      ctx.beginPath();
      ctx.arc(px, py, planet.radius + 30, 0, Math.PI * 2);
      ctx.fill();
    }

    // Scan ring if being scanned
    if (this.ship.scanning && this.ship.scanTarget === planet) {
      ctx.strokeStyle = `rgba(74, 144, 217, ${0.5 + 0.3 * Math.sin(Date.now() / 150)})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([10, 5]);
      ctx.beginPath();
      ctx.arc(px, py, planet.radius + 20 + 10 * Math.sin(Date.now() / 100), 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Planet body
    const bodyGrad = ctx.createRadialGradient(
      px - planet.radius * 0.3, py - planet.radius * 0.3, 0,
      px, py, planet.radius
    );
    bodyGrad.addColorStop(0, this._lightenColor(planet.color, 0.3));
    bodyGrad.addColorStop(0.5, planet.color);
    bodyGrad.addColorStop(1, this._darkenColor(planet.color, 0.4));
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.arc(px, py, planet.radius, 0, Math.PI * 2);
    ctx.fill();

    // Surface details (simple bands)
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(planet.rotation);

    ctx.strokeStyle = this._darkenColor(planet.color, 0.2);
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const y = -planet.radius * 0.6 + i * planet.radius * 0.6;
      const width = Math.sqrt(Math.max(0, planet.radius * planet.radius - y * y)) * 2;
      ctx.globalAlpha = 0.3;
      ctx.beginPath();
      ctx.moveTo(-width / 2, y);
      ctx.quadraticCurveTo(0, y + 5, width / 2, y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    // Scan status indicator
    if (planet.surveyComplete) {
      ctx.fillStyle = CONFIG.COLORS.UI_GOOD;
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('✓ SURVEYED', px, py - planet.radius - 18);
    } else if (planet.scanned) {
      ctx.fillStyle = CONFIG.COLORS.UI_ACCENT;
      ctx.font = '10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${Math.round(planet.scanProgress * 100)}%`, px, py - planet.radius - 18);
    }

    // Name label when hovered/selected
    if ((this.ui.hoveredPlanet === planet || this.ui.selectedPlanet === planet) && !planet.surveyComplete) {
      ctx.fillStyle = 'rgba(10, 14, 26, 0.9)';
      ctx.strokeStyle = CONFIG.COLORS.UI_ACCENT;
      ctx.lineWidth = 1;
      const name = planet.name;
      const nameW = ctx.measureText(name).width + 20;
      const x = px - nameW / 2;
      const y = py + planet.radius + 20;
      ctx.beginPath();
      ctx.roundRect(x, y, nameW, 22, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = CONFIG.COLORS.UI_TEXT;
      ctx.font = '11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(name, px, y + 15);
      ctx.textAlign = 'left';
    }

    // Dock indicator
    if (this.ship.docked && this.ship.dockTarget === planet) {
      ctx.fillStyle = CONFIG.COLORS.UI_GOOD;
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('● DOCKED', px, py + planet.radius + 35);
      ctx.textAlign = 'left';
    }
  }

  _lightenColor(hex, amount) {
    const r = Math.min(255, parseInt(hex.slice(1, 3), 16) + 255 * amount);
    const g = Math.min(255, parseInt(hex.slice(3, 5), 16) + 255 * amount);
    const b = Math.min(255, parseInt(hex.slice(5, 7), 16) + 255 * amount);
    return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
  }

  _darkenColor(hex, amount) {
    const r = Math.max(0, parseInt(hex.slice(1, 3), 16) - 255 * amount);
    const g = Math.max(0, parseInt(hex.slice(3, 5), 16) - 255 * amount);
    const b = Math.max(0, parseInt(hex.slice(5, 7), 16) - 255 * amount);
    return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
  }
}

// Initialize game when DOM ready
document.addEventListener('DOMContentLoaded', () => {
  const canvas = document.getElementById('game');
  window.game = new Game(canvas);
});

// Export for potential testing
export { Game };