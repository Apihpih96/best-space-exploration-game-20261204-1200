// Voidfarer - UI System
// HUD, log, menus, and overlays

import { CONFIG } from './config.js';

export class UI {
  constructor(canvas) {
    this.canvas = canvas;
    this.log = [];
    this.maxLogLines = CONFIG.UI.LOG_MAX_LINES;
    this.messages = []; // Transient messages
    this.currentState = CONFIG.STATE.TITLE;
    this.selectedMenuItem = 0;

    // Planet info panel
    this.hoveredPlanet = null;
    this.selectedPlanet = null;
    this.panelAlpha = 0;

    // Scan result display
    this.scanResults = [];
    this.scanResultTimer = 0;

    // Win/Lose
    this.winData = null;
  }

  setState(state) {
    this.currentState = state;
    this.selectedMenuItem = 0;
  }

  getState() {
    return this.currentState;
  }

  addLog(entry) {
    const timestamp = this._formatTime(Date.now());
    this.log.unshift({ text: entry, time: timestamp, age: 0 });
    if (this.log.length > this.maxLogLines) this.log.pop();
  }

  addMessage(text, duration = CONFIG.UI.MESSAGE_DURATION, type = 'info') {
    this.messages.push({ text, duration, age: 0, type, alpha: 1 });
  }

  _formatTime(ms) {
    const date = new Date(ms);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  }

  update(dt, ship, planetSystem, input) {
    // Update log ages
    for (const entry of this.log) {
      entry.age += dt;
    }

    // Update messages
    for (let i = this.messages.length - 1; i >= 0; i--) {
      const m = this.messages[i];
      m.age += dt;
      m.alpha = 1 - Math.min(1, m.age / m.duration);
      if (m.age >= m.duration) this.messages.splice(i, 1);
    }

    // Update panel alpha
    const targetAlpha = (this.hoveredPlanet || this.selectedPlanet) ? 1 : 0;
    this.panelAlpha += (targetAlpha - this.panelAlpha) * 0.15;

    // Update scan results
    if (this.scanResultTimer > 0) {
      this.scanResultTimer -= dt;
    }

    // Handle menu input
    if (this.currentState === CONFIG.STATE.TITLE) {
      if (input.wasPressed('ArrowUp') || input.wasPressed('KeyW')) {
        this.selectedMenuItem = (this.selectedMenuItem - 1 + 3) % 3;
      }
      if (input.wasPressed('ArrowDown') || input.wasPressed('KeyS')) {
        this.selectedMenuItem = (this.selectedMenuItem + 1) % 3;
      }
      if (input.getConfirm()) {
        if (this.selectedMenuItem === 0) return 'start';
        if (this.selectedMenuItem === 1) return 'howto';
        if (this.selectedMenuItem === 2) return 'credits';
      }
    }

    if (this.currentState === CONFIG.STATE.PLAYING) {
      // Check for planet hover/selection
      this._updatePlanetInteraction(ship, planetSystem, input);
    }

    if ((this.currentState === CONFIG.STATE.WON || this.currentState === CONFIG.STATE.LOST) && input.getConfirm()) {
      return 'restart';
    }

    return null;
  }

  _updatePlanetInteraction(ship, planetSystem, input) {
    const mouse = input.getMousePos();
    const worldX = mouse.x + ship.x - this.canvas.width / 2;
    const worldY = mouse.y + ship.y - this.canvas.height / 2;

    this.hoveredPlanet = planetSystem.getPlanetAt(worldX, worldY);

    if (input.wasMouseClicked() && this.hoveredPlanet) {
      this.selectedPlanet = this.hoveredPlanet;
    } else if (input.wasMouseClicked() && !this.hoveredPlanet) {
      this.selectedPlanet = null;
    }

    // Dock with Enter when near planet
    if (input.wasPressed('Enter') || input.wasPressed('KeyF')) {
      const result = planetSystem.getNearestPlanet(ship.x, ship.y, 100);
      if (result.planet && result.distance <= 100) {
        this.selectedPlanet = result.planet;
        if (ship.tryDock(planetSystem)) {
          this.addLog(`Docked with ${result.planet.name}. Refueling...`);
        }
      }
    }

    // Undock with same key
    if (ship.docked && (input.wasPressed('Enter') || input.wasPressed('KeyF') || input.getThrust())) {
      ship.undock();
      this.addLog(`Undocked from ${ship.dockTarget?.name || 'station'}.`);
    }
  }

  showScanResults(discovered, planet) {
    this.scanResults = discovered.map(key => ({ key, planet: planet.name }));
    this.scanResultTimer = 4;
    for (const d of discovered) {
      const res = CONFIG.RESOURCES[d];
      this.addLog(`Scan complete: ${res.name} detected on ${planet.name} (Value: ${res.value})`);
    }
  }

  setWinData(data) {
    this.winData = data;
  }

  render(ctx, ship, planetSystem) {
    const w = this.canvas.width;
    const h = this.canvas.height;

    if (this.currentState === CONFIG.STATE.TITLE) {
      this._renderTitleScreen(ctx, w, h);
      return;
    }

    if (this.currentState === CONFIG.STATE.PLAYING) {
      this._renderHUD(ctx, ship, planetSystem, w, h);
      this._renderLog(ctx, w, h);
      this._renderMessages(ctx, w, h);
      this._renderPlanetPanel(ctx, w, h);
      this._renderScanResults(ctx, w, h);
      this._renderControlsHelp(ctx, w, h);
      return;
    }

    if (this.currentState === CONFIG.STATE.WON) {
      this._renderHUD(ctx, ship, planetSystem, w, h);
      this._renderWinScreen(ctx, w, h);
      return;
    }

    if (this.currentState === CONFIG.STATE.LOST) {
      this._renderHUD(ctx, ship, planetSystem, w, h);
      this._renderLoseScreen(ctx, w, h);
      return;
    }
  }

  _renderTitleScreen(ctx, w, h) {
    // Background gradient
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#050508');
    grad.addColorStop(0.5, '#0a0e1a');
    grad.addColorStop(1, '#050508');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Title
    ctx.textAlign = 'center';
    ctx.font = 'bold 48px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#e8eef4';
    ctx.fillText('VOIDFARER', w / 2, h / 2 - 100);

    ctx.font = '20px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#4a90d9';
    ctx.fillText('Star System Survey', w / 2, h / 2 - 60);

    // Subtitle
    ctx.font = '14px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#6b7a94';
    ctx.fillText('Navigate · Scan · Survive · Discover', w / 2, h / 2 - 30);

    // Menu
    const items = ['Begin Survey', 'How to Play', 'Credits'];
    const startY = h / 2 + 30;
    for (let i = 0; i < items.length; i++) {
      const selected = i === this.selectedMenuItem;
      ctx.font = selected ? 'bold 20px "Segoe UI", system-ui, sans-serif' : '18px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = selected ? '#4ecdc4' : '#c8d0e0';
      ctx.fillText(items[i], w / 2, startY + i * 40);

      if (selected) {
        // Selection indicator
        ctx.fillStyle = '#4ecdc4';
        ctx.beginPath();
        ctx.arc(w / 2 - 120, startY + i * 40 - 8, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Controls hint
    ctx.font = '12px monospace';
    ctx.fillStyle = '#4a4a5a';
    ctx.fillText('↑/↓ or W/S to navigate  •  Enter/Space to select', w / 2, h - 40);

    // Version
    ctx.font = '10px monospace';
    ctx.fillStyle = '#2a2a3a';
    ctx.fillText('Voidfarer v1.0  •  make.fun Best Space Exploration Game 2026', w / 2, h - 15);
  }

  _renderHUD(ctx, ship, planetSystem, w, h) {
    const padding = 16;
    const barH = 18;
    const barW = 220;
    const gap = 10;

    // Panel background
    const panelW = barW + padding * 2;
    const panelH = 140;
    ctx.fillStyle = CONFIG.COLORS.UI_BG;
    ctx.strokeStyle = CONFIG.COLORS.UI_BORDER;
    ctx.lineWidth = 1;
    this._roundRect(ctx, padding, padding, panelW, panelH, 8);
    ctx.fill();
    ctx.stroke();

    let y = padding + 24;

    // Fuel bar
    this._renderBar(ctx, padding + 16, y, barW, barH, ship.getFuelPercent(),
      CONFIG.COLORS.UI_ACCENT, 'FUEL', `${Math.ceil(ship.fuel)}/${ship.maxFuel}`);
    y += barH + gap;

    // Hull bar
    this._renderBar(ctx, padding + 16, y, barW, barH, ship.getHullPercent(),
      ship.getHullPercent() > 0.3 ? CONFIG.COLORS.UI_GOOD : CONFIG.COLORS.UI_DANGER,
      'HULL', `${Math.ceil(ship.hull)}/${ship.maxHull}`);
    y += barH + gap;

    // Scan status
    const scanReady = ship.canScan() && !ship.scanning;
    this._renderBar(ctx, padding + 16, y, barW, barH,
      ship.scanning ? ship.scanProgress : (scanReady ? 1 : 0),
      ship.scanning ? '#f39c12' : (scanReady ? CONFIG.COLORS.UI_GOOD : '#4a4a5a'),
      'SCANNER', ship.scanning ? `SCANNING ${Math.floor(ship.scanProgress * 100)}%` : (scanReady ? 'READY' : `COOLDOWN ${Math.ceil(ship.scanCooldown)}s`));

    // Mission stats - top right
    this._renderMissionStats(ctx, planetSystem, w, h);

    // Scan range indicator on minimap area (bottom right)
    this._renderMinimap(ctx, ship, planetSystem, w, h);
  }

  _renderBar(ctx, x, y, w, h, progress, color, label, value) {
    // Background
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    this._roundRect(ctx, x, y, w, h, 4);
    ctx.fill();

    // Fill
    const fillW = Math.max(0, w * progress);
    if (fillW > 0) {
      const grad = ctx.createLinearGradient(x, y, x + w, y);
      grad.addColorStop(0, color);
      grad.addColorStop(1, this._lightenColor(color, 0.3));
      ctx.fillStyle = grad;
      this._roundRect(ctx, x, y, fillW, h, 4);
      ctx.fill();
    }

    // Border
    ctx.strokeStyle = 'rgba(255,255,255,0.1)';
    ctx.lineWidth = 1;
    this._roundRect(ctx, x, y, w, h, 4);
    ctx.stroke();

    // Label
    ctx.font = '11px monospace';
    ctx.fillStyle = CONFIG.COLORS.UI_TEXT_DIM;
    ctx.textAlign = 'left';
    ctx.fillText(label, x, y - 4);

    // Value
    ctx.font = 'bold 12px monospace';
    ctx.fillStyle = CONFIG.COLORS.UI_TEXT;
    ctx.textAlign = 'right';
    ctx.fillText(value, x + w, y + h - 4);
  }

  _renderMissionStats(ctx, planetSystem, w, h) {
    const stats = [
      { label: 'SURVEYED', value: `${planetSystem.getSurveyedCount()}/${planetSystem.planets.length}`, color: CONFIG.COLORS.UI_GOOD },
      { label: 'SCANNED', value: `${planetSystem.getScannedCount()}/${planetSystem.planets.length}`, color: CONFIG.COLORS.UI_ACCENT },
      { label: 'VALUE', value: planetSystem.getTotalResourceValue().toLocaleString(), color: CONFIG.COLORS.UI_WARN },
    ];

    const boxW = 160;
    const boxH = 80;
    const x = w - boxW - 16;
    const y = 16;

    ctx.fillStyle = CONFIG.COLORS.UI_BG;
    ctx.strokeStyle = CONFIG.COLORS.UI_BORDER;
    ctx.lineWidth = 1;
    this._roundRect(ctx, x, y, boxW, boxH, 8);
    ctx.fill();
    ctx.stroke();

    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = CONFIG.COLORS.UI_TEXT_DIM;
    ctx.fillText('MISSION STATUS', x + boxW / 2, y + 20);

    for (let i = 0; i < stats.length; i++) {
      const s = stats[i];
      const sy = y + 38 + i * 16;
      ctx.font = '10px monospace';
      ctx.fillStyle = CONFIG.COLORS.UI_TEXT_DIM;
      ctx.fillText(s.label, x + 40, sy);
      ctx.font = 'bold 13px monospace';
      ctx.fillStyle = s.color;
      ctx.fillText(s.value, x + boxW - 20, sy);
    }
  }

  _renderMinimap(ctx, ship, planetSystem, w, h) {
    const mapSize = 180;
    const x = w - mapSize - 16;
    const y = h - mapSize - 16;
    const scale = mapSize / 4000; // 4000 unit world radius

    // Background
    ctx.fillStyle = 'rgba(5, 5, 8, 0.9)';
    ctx.strokeStyle = CONFIG.COLORS.UI_BORDER;
    ctx.lineWidth = 1;
    this._roundRect(ctx, x, y, mapSize, mapSize, 8);
    ctx.fill();
    ctx.stroke();

    // Sun
    const cx = x + mapSize / 2;
    const cy = y + mapSize / 2;
    ctx.fillStyle = '#f1c40f';
    ctx.globalAlpha = 0.3;
    ctx.beginPath();
    ctx.arc(cx, cy, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Planets
    for (const planet of planetSystem.planets) {
      const px = cx + planet.x * scale;
      const py = cy + planet.y * scale;
      const pr = Math.max(2, planet.radius * scale);

      if (planet.surveyComplete) {
        ctx.fillStyle = CONFIG.COLORS.UI_GOOD;
      } else if (planet.scanned) {
        ctx.fillStyle = CONFIG.COLORS.UI_ACCENT;
      } else {
        ctx.fillStyle = CONFIG.COLORS.UI_TEXT_DIM;
      }
      ctx.globalAlpha = planet.scanned ? 1 : 0.4;
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // Ship
    const sx = cx + ship.x * scale;
    const sy = cy + ship.y * scale;
    ctx.fillStyle = '#4ecdc4';
    ctx.beginPath();
    ctx.arc(sx, sy, 4, 0, Math.PI * 2);
    ctx.fill();

    // Scan range circle
    ctx.strokeStyle = 'rgba(74, 144, 217, 0.2)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(sx, sy, CONFIG.SHIP.SCAN_RANGE * scale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Label
    ctx.font = '9px monospace';
    ctx.fillStyle = CONFIG.COLORS.UI_TEXT_DIM;
    ctx.textAlign = 'center';
    ctx.fillText('MINIMAP', cx, y - 4);
  }

  _renderLog(ctx, w, h) {
    const x = 16;
    const y = h - 200;
    const width = 380;
    const lineH = 18;

    // Background
    ctx.fillStyle = CONFIG.COLORS.UI_BG;
    ctx.strokeStyle = CONFIG.COLORS.UI_BORDER;
    ctx.lineWidth = 1;
    this._roundRect(ctx, x, y, width, this.maxLogLines * lineH + 16, 8);
    ctx.fill();
    ctx.stroke();

    // Title
    ctx.font = 'bold 11px monospace';
    ctx.fillStyle = CONFIG.COLORS.UI_TEXT_DIM;
    ctx.textAlign = 'left';
    ctx.fillText('SHIP LOG', x + 12, y + 18);

    // Entries
    ctx.font = '11px monospace';
    for (let i = 0; i < this.log.length; i++) {
      const entry = this.log[i];
      const ey = y + 36 + i * lineH;
      const alpha = Math.max(0.3, 1 - entry.age / 60);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = CONFIG.COLORS.UI_TEXT;
      ctx.fillText(`[${entry.time}] ${entry.text}`, x + 12, ey);
    }
    ctx.globalAlpha = 1;
  }

  _renderMessages(ctx, w, h) {
    for (let i = 0; i < this.messages.length; i++) {
      const m = this.messages[i];
      const x = w / 2;
      const y = 120 + i * 36;

      ctx.globalAlpha = m.alpha;
      ctx.font = 'bold 14px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';

      let color = CONFIG.COLORS.UI_TEXT;
      if (m.type === 'warning') color = CONFIG.COLORS.UI_WARN;
      if (m.type === 'danger') color = CONFIG.COLORS.UI_DANGER;
      if (m.type === 'success') color = CONFIG.COLORS.UI_GOOD;
      if (m.type === 'discovery') color = '#9b59b6';

      // Background pill
      const textW = ctx.measureText(m.text).width;
      const padX = 24, padY = 10;
      ctx.fillStyle = `rgba(10, 14, 26, ${0.95 * m.alpha})`;
      ctx.strokeStyle = `${color}${Math.floor(m.alpha * 255).toString(16).padStart(2, '0')}`;
      ctx.lineWidth = 2;
      this._roundRect(ctx, x - textW / 2 - padX, y - padY, textW + padX * 2, padY * 2, 20);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = color;
      ctx.fillText(m.text, x, y + 5);
    }
    ctx.globalAlpha = 1;
  }

  _renderPlanetPanel(ctx, w, h) {
    if (this.panelAlpha < 0.05) return;
    const planet = this.selectedPlanet || this.hoveredPlanet;
    if (!planet) return;

    const panelW = 280;
    const x = w - panelW - 16;
    const y = 110;
    const lineH = 20;

    const resources = planet.discoveredResources.length > 0
      ? planet.discoveredResources.map(k => CONFIG.RESOURCES[k].name).join(', ')
      : 'Unknown';

    const lines = [
      { label: 'DESIGNATION', value: planet.name },
      { label: 'CLASS', value: planet.getTypeDisplay() },
      { label: 'DISTANCE', value: `${Math.round(planet.distance)} km` },
      { label: 'RADIUS', value: `${Math.round(planet.radius)} km` },
      { label: 'SCAN', value: planet.surveyComplete ? 'COMPLETE' : (planet.scanned ? `${Math.round(planet.scanProgress * 100)}%` : 'PENDING') },
      { label: 'RESOURCES', value: resources },
    ];

    const panelH = 60 + lines.length * lineH;

    ctx.globalAlpha = this.panelAlpha * 0.95;
    ctx.fillStyle = CONFIG.COLORS.UI_BG;
    ctx.strokeStyle = planet === this.selectedPlanet ? CONFIG.COLORS.UI_ACCENT : CONFIG.COLORS.UI_BORDER;
    ctx.lineWidth = planet === this.selectedPlanet ? 2 : 1;
    this._roundRect(ctx, x, y, panelW, panelH, 8);
    ctx.fill();
    ctx.stroke();
    ctx.globalAlpha = this.panelAlpha;

    // Header
    ctx.font = 'bold 12px monospace';
    ctx.fillStyle = CONFIG.COLORS.UI_TEXT;
    ctx.textAlign = 'left';
    ctx.fillText('PLANETARY SURVEY', x + 16, y + 24);

    // Divider
    ctx.strokeStyle = CONFIG.COLORS.UI_BORDER;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 12, y + 30);
    ctx.lineTo(x + panelW - 12, y + 30);
    ctx.stroke();

    // Lines
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const ly = y + 50 + i * lineH;
      ctx.font = '10px monospace';
      ctx.fillStyle = CONFIG.COLORS.UI_TEXT_DIM;
      ctx.fillText(line.label, x + 16, ly);
      ctx.font = 'bold 11px monospace';
      ctx.fillStyle = CONFIG.COLORS.UI_TEXT;
      ctx.textAlign = 'right';
      ctx.fillText(line.value, x + panelW - 16, ly);
    }
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  }

  _renderScanResults(ctx, w, h) {
    if (this.scanResultTimer <= 0 || this.scanResults.length === 0) return;

    const x = w / 2 - 200;
    const y = h / 2 - 80;
    const width = 400;
    const height = 40 + this.scanResults.length * 30;

    ctx.globalAlpha = Math.min(1, this.scanResultTimer);
    ctx.fillStyle = CONFIG.COLORS.UI_BG;
    ctx.strokeStyle = '#9b59b6';
    ctx.lineWidth = 2;
    this._roundRect(ctx, x, y, width, height, 12);
    ctx.fill();
    ctx.stroke();

    ctx.font = 'bold 16px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#9b59b6';
    ctx.textAlign = 'center';
    ctx.fillText('SCAN RESULTS', w / 2, y + 30);

    for (let i = 0; i < this.scanResults.length; i++) {
      const r = this.scanResults[i];
      const res = CONFIG.RESOURCES[r.key];
      const ry = y + 60 + i * 30;

      // Icon/color dot
      ctx.fillStyle = res.color;
      ctx.beginPath();
      ctx.arc(w / 2 - 120, ry - 6, 6, 0, Math.PI * 2);
      ctx.fill();

      ctx.font = 'bold 13px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = res.color;
      ctx.textAlign = 'left';
      ctx.fillText(res.name, w / 2 - 100, ry);

      ctx.font = '12px monospace';
      ctx.fillStyle = CONFIG.COLORS.UI_WARN;
      ctx.textAlign = 'right';
      ctx.fillText(`+${res.value} VALUE`, w / 2 + 100, ry);
    }
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  }

  _renderControlsHelp(ctx, w, h) {
    const help = [
      '↑/W Thrust  ↓/S Reverse  ←/A Turn Left  →/D Turn Right',
      'SPACE/E Scan  F/Enter Dock  ESC/P Pause',
    ];

    ctx.font = '10px monospace';
    ctx.fillStyle = CONFIG.COLORS.UI_TEXT_DIM;
    ctx.textAlign = 'center';
    for (let i = 0; i < help.length; i++) {
      ctx.fillText(help[i], w / 2, h - 30 + i * 16);
    }
    ctx.textAlign = 'left';
  }

  _renderWinScreen(ctx, w, h) {
    this._renderOverlay(ctx, w, h, '#2ecc71', 'SURVEY COMPLETE', [
      `Planets Surveyed: ${this.winData.surveyed}`,
      `Total Value: ${this.winData.value}`,
      `Discoveries: ${this.winData.hasLife ? 'Life Signs ✓' : 'Life Signs ✗'}  ${this.winData.hasArtifacts ? 'Artifacts ✓' : 'Artifacts ✗'}`,
      '',
      'Press Enter/Space to fly again',
    ]);
  }

  _renderLoseScreen(ctx, w, h) {
    this._renderOverlay(ctx, w, h, '#e74c3c', 'MISSION FAILED', [
      this.winData?.reason || 'Ship lost in the void',
      '',
      `Planets Surveyed: ${this.winData?.surveyed || 0}`,
      `Total Value: ${this.winData?.value || 0}`,
      '',
      'Press Enter/Space to restart',
    ]);
  }

  _renderOverlay(ctx, w, h, color, title, lines) {
    // Darken background
    ctx.fillStyle = 'rgba(5, 5, 8, 0.9)';
    ctx.fillRect(0, 0, w, h);

    // Panel
    const panelW = 400;
    const lineH = 30;
    const panelH = 120 + lines.length * lineH;
    const x = (w - panelW) / 2;
    const y = (h - panelH) / 2;

    ctx.fillStyle = CONFIG.COLORS.UI_BG;
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    this._roundRect(ctx, x, y, panelW, panelH, 16);
    ctx.fill();
    ctx.stroke();

    // Title
    ctx.font = 'bold 32px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.fillText(title, w / 2, y + 60);

    // Lines
    ctx.font = '16px "Segoe UI", system-ui, sans-serif';
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      let lineColor = CONFIG.COLORS.UI_TEXT;
      if (line.includes('✓')) lineColor = CONFIG.COLORS.UI_GOOD;
      if (line.includes('✗')) lineColor = CONFIG.COLORS.UI_DANGER;
      ctx.fillStyle = lineColor;
      ctx.fillText(line, w / 2, y + 100 + i * lineH);
    }
    ctx.textAlign = 'left';
  }

  // Helpers
  _roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  _lightenColor(hex, amount) {
    const r = Math.min(255, parseInt(hex.slice(1, 3), 16) + 255 * amount);
    const g = Math.min(255, parseInt(hex.slice(3, 5), 16) + 255 * amount);
    const b = Math.min(255, parseInt(hex.slice(5, 7), 16) + 255 * amount);
    return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
  }
}