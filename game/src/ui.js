// UI rendering: HUD, menus, discovery log, status messages
import { CONFIG } from './config.js';

export class UI {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.messages = [];
    this.messageTimer = 0;
    this.logEntries = [];
    this.maxLogEntries = 50;
  }

  addMessage(text, duration = 3, type = 'info') {
    this.messages.push({ text, duration, type, timer: duration, alpha: 1 });
    this.messageTimer = duration;
  }

  addLogEntry(text, type = 'info') {
    const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    this.logEntries.unshift({ text, type, timestamp });
    if (this.logEntries.length > this.maxLogEntries) {
      this.logEntries.pop();
    }
  }

  update(dt) {
    // Update message timers
    for (let i = this.messages.length - 1; i >= 0; i--) {
      const msg = this.messages[i];
      msg.timer -= dt;
      msg.alpha = Math.min(1, msg.timer * 2);
      if (msg.timer <= 0) {
        this.messages.splice(i, 1);
      }
    }
  }

  render(ship, planets, gameState, mission, cameraX, cameraY) {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    ctx.save();

    switch (gameState) {
      case CONFIG.STATE.TITLE:
        this.renderTitleScreen(ctx, w, h);
        break;
      case CONFIG.STATE.PLAYING:
      case CONFIG.STATE.SCANNING:
        this.renderHUD(ctx, w, h, ship, planets, mission);
        this.renderMessages(ctx, w, h);
        this.renderMiniMap(ctx, w, h, ship, planets);
        this.renderLog(ctx, w, h);
        this.renderTargetInfo(ctx, w, h, ship, planets);
        break;
      case CONFIG.STATE.DISCOVERY:
        this.renderHUD(ctx, w, h, ship, planets, mission);
        this.renderDiscoveryScreen(ctx, w, h, mission.lastScanReport);
        break;
      case CONFIG.STATE.VICTORY:
        this.renderHUD(ctx, w, h, ship, planets, mission);
        this.renderVictoryScreen(ctx, w, h, mission);
        break;
      case CONFIG.STATE.DEFEAT:
        this.renderHUD(ctx, w, h, ship, planets, mission);
        this.renderDefeatScreen(ctx, w, h, mission);
        break;
      case CONFIG.STATE.PAUSED:
        this.renderHUD(ctx, w, h, ship, planets, mission);
        this.renderPauseScreen(ctx, w, h);
        break;
    }

    ctx.restore();
  }

  renderTitleScreen(ctx, w, h) {
    // Background gradient
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#0a0a1a');
    grad.addColorStop(0.5, '#050510');
    grad.addColorStop(1, '#0a0a1a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Title
    ctx.fillStyle = '#e8e8f0';
    ctx.font = 'bold 48px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('VOID RUNNER', w / 2, h / 2 - 120);

    ctx.font = '18px monospace';
    ctx.fillStyle = '#60c8ff';
    ctx.fillText('A Space Exploration Game', w / 2, h / 2 - 70);

    // Decorative line
    ctx.strokeStyle = '#3a3a5a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(w / 2 - 150, h / 2 - 40);
    ctx.lineTo(w / 2 + 150, h / 2 - 40);
    ctx.stroke();

    // Mission brief
    ctx.font = '14px monospace';
    ctx.fillStyle = '#b0b0c8';
    ctx.textAlign = 'left';
    const briefing = [
      'MISSION: Survey the Prospera System',
      '',
      'Your ship, the RV-7 "Void Runner", has been',
      'dispatched to catalog planetary bodies and',
      'identify resources for colonial expansion.',
      '',
      'OBJECTIVES:',
      '• Scan at least 85% of system planets',
      '• Survive hazards: stellar corona, toxic atmospheres',
      '• Manage fuel — return to base (center) to refuel',
      '• Avoid hull breach — zero hull means mission failure',
      '',
      'CONTROLS:',
      '  WASD / Arrows  — Thrust / Turn / Reverse',
      '  SHIFT          — Boost (consumes extra fuel)',
      '  SPACE          — Scan nearest planet in range',
      '  P / ESC        — Pause',
      '  ENTER / E      — Confirm / Continue',
      '',
      'Press ENTER to begin mission'
    ];

    let y = h / 2 - 10;
    for (const line of briefing) {
      if (line.startsWith('MISSION:') || line.startsWith('OBJECTIVES:') || line.startsWith('CONTROLS:')) {
        ctx.fillStyle = '#60c8ff';
        ctx.font = 'bold 14px monospace';
      } else if (line.startsWith('•') || line.startsWith('  ')) {
        ctx.fillStyle = '#c8c8e0';
        ctx.font = '13px monospace';
      } else {
        ctx.fillStyle = '#b0b0c8';
        ctx.font = '13px monospace';
      }
      ctx.fillText(line, w / 2 - 300, y);
      y += line.startsWith('  ') ? 18 : 20;
    }

    // Pulsing prompt
    const pulse = 0.7 + Math.sin(Date.now() * 0.003) * 0.3;
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#60c8ff';
    ctx.font = 'bold 16px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('▶ PRESS ENTER TO LAUNCH ◀', w / 2, h - 60);
    ctx.globalAlpha = 1;

    // Version
    ctx.fillStyle = '#3a3a5a';
    ctx.font = '11px monospace';
    ctx.textAlign = 'right';
    ctx.fillText('Void Runner v1.0  |  make.fun bounty entry', w - 20, h - 20);
  }

  renderHUD(ctx, w, h, ship, planets, mission) {
    const fuelRatio = ship.getFuelRatio();
    const hullRatio = ship.getHullRatio();

    // Top bar background
    ctx.fillStyle = CONFIG.COLORS.UI_BG;
    ctx.fillRect(0, 0, w, 80);
    ctx.strokeStyle = CONFIG.COLORS.UI_BORDER;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 80);
    ctx.lineTo(w, 80);
    ctx.stroke();

    // Ship name / mission
    ctx.fillStyle = CONFIG.COLORS.UI_ACCENT;
    ctx.font = 'bold 16px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('RV-7 VOID RUNNER', 20, 28);

    ctx.fillStyle = CONFIG.COLORS.UI_TEXT;
    ctx.font = '12px monospace';
    ctx.fillText(`MISSION: Prospera System Survey`, 20, 48);

    // Time
    const timeLeft = Math.max(0, mission.timeLimit - mission.elapsedTime);
    const mins = Math.floor(timeLeft / 60);
    const secs = Math.floor(timeLeft % 60);
    ctx.fillStyle = timeLeft < 300 ? CONFIG.COLORS.UI_WARNING : CONFIG.COLORS.UI_TEXT;
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${mins}:${secs.toString().padStart(2, '0')}`, w / 2, 32);
    ctx.font = '11px monospace';
    ctx.fillText('MISSION TIME', w / 2, 50);

    // Scanned count
    const scanned = planets.filter(p => p.scanned).length;
    const total = planets.length;
    const pct = Math.floor((scanned / total) * 100);
    ctx.fillStyle = pct >= 85 ? CONFIG.COLORS.UI_SUCCESS : CONFIG.COLORS.UI_TEXT;
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`${scanned}/${total} (${pct}%)`, w - 20, 32);
    ctx.font = '11px monospace';
    ctx.fillText('PLANETS SURVEYED', w - 20, 50);

    // Fuel bar (left)
    this.renderResourceBar(ctx, 20, 62, 200, 14, fuelRatio,
      fuelRatio > 0.5 ? CONFIG.COLORS.FUEL_HIGH :
      fuelRatio > 0.25 ? CONFIG.COLORS.FUEL_MID :
      fuelRatio > 0.1 ? CONFIG.COLORS.FUEL_LOW : CONFIG.COLORS.FUEL_CRITICAL,
      `FUEL: ${Math.floor(ship.fuel)}/${ship.maxFuel}`);

    // Hull bar (right)
    this.renderResourceBar(ctx, w - 220, 62, 200, 14, hullRatio,
      hullRatio > 0.5 ? CONFIG.COLORS.HULL_HIGH :
      hullRatio > 0.25 ? CONFIG.COLORS.HULL_MID :
      hullRatio > 0.1 ? CONFIG.COLORS.HULL_LOW : CONFIG.COLORS.HULL_CRITICAL,
      `HULL: ${Math.floor(ship.hull)}/${ship.maxHull}`);

    // Speed indicator
    ctx.fillStyle = CONFIG.COLORS.UI_TEXT;
    ctx.font = '11px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`SPD: ${Math.floor(ship.speed)}`, 20, h - 20);
    ctx.textAlign = 'right';
    ctx.fillText(`POS: ${Math.floor(ship.x)}, ${Math.floor(ship.y)}`, w - 20, h - 20);

    // Scan range indicator
    if (ship.scanning || this.findScannablePlanet(ship, planets)) {
      this.renderScanHint(ctx, w, h, ship, planets);
    }

    // Base indicator
    this.renderBaseIndicator(ctx, w, h, ship, cameraX, cameraY);
  }

  renderResourceBar(ctx, x, y, width, height, ratio, color, label) {
    // Background
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.fillRect(x, y, width, height);
    ctx.strokeStyle = CONFIG.COLORS.UI_BORDER;
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, width, height);

    // Fill
    const fillWidth = Math.max(0, width * ratio);
    const grad = ctx.createLinearGradient(x, y, x + width, y);
    grad.addColorStop(0, color);
    grad.addColorStop(1, this.darkenColor(color, 0.3));
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, fillWidth, height);

    // Label
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + width / 2, y + height / 2);
    ctx.textBaseline = 'alphabetic';
  }

  darkenColor(color, factor) {
    // Simple darken for hex colors
    if (color.startsWith('#')) {
      const r = parseInt(color.slice(1, 3), 16);
      const g = parseInt(color.slice(3, 5), 16);
      const b = parseInt(color.slice(5, 7), 16);
      return `rgb(${Math.floor(r * (1 - factor))}, ${Math.floor(g * (1 - factor))}, ${Math.floor(b * (1 - factor))})`;
    }
    return color;
  }

  findScannablePlanet(ship, planets) {
    for (const planet of planets) {
      if (!planet.scanned && planet.isInScanRange(ship.x, ship.y, CONFIG.SHIP.SCAN_RANGE)) {
        return planet;
      }
    }
    return null;
  }

  renderScanHint(ctx, w, h, ship, planets) {
    const target = this.findScannablePlanet(ship, planets);
    if (!target) return;

    ctx.fillStyle = 'rgba(96, 200, 255, 0.15)';
    ctx.fillRect(w / 2 - 150, h - 100, 300, 40);
    ctx.strokeStyle = CONFIG.COLORS.UI_ACCENT;
    ctx.lineWidth = 1;
    ctx.strokeRect(w / 2 - 150, h - 100, 300, 40);

    ctx.fillStyle = CONFIG.COLORS.UI_ACCENT;
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`[SPACE] Scan ${target.name} (${target.getTypeInfo().name})`, w / 2, h - 75);

    if (ship.fuel < CONFIG.SHIP.SCAN_FUEL_COST) {
      ctx.fillStyle = CONFIG.COLORS.UI_DANGER;
      ctx.font = '11px monospace';
      ctx.fillText('INSUFFICIENT FUEL FOR SCAN', w / 2, h - 60);
    }
  }

  renderBaseIndicator(ctx, w, h, ship) {
    // Base is at center (0,0)
    const dx = -ship.x;
    const dy = -ship.y;
    const dist = Math.sqrt(dx * dx + dy * dy);

    if (dist < 5000) { // Only show when reasonably close
      const angle = Math.atan2(dy, dx);
      const indicatorR = 60;
      const ix = w / 2 + Math.cos(angle) * indicatorR;
      const iy = h / 2 + Math.sin(angle) * indicatorR;

      // Base marker
      ctx.fillStyle = 'rgba(64, 255, 128, 0.8)';
      ctx.beginPath();
      ctx.moveTo(ix, iy - 12);
      ctx.lineTo(ix + 10, iy + 6);
      ctx.lineTo(ix - 10, iy + 6);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#40ff80';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Distance
      ctx.fillStyle = '#40ff80';
      ctx.font = '10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${Math.floor(dist)}m`, ix, iy + 22);

      // Refuel prompt if close
      if (dist < 100 && ship.fuel < ship.maxFuel * 0.9) {
        ctx.fillStyle = 'rgba(64, 255, 128, 0.9)';
        ctx.font = 'bold 12px monospace';
        ctx.fillText('BASE IN RANGE — DOCK TO REFUEL', w / 2, h / 2 + 100);
      }
    }
  }

  renderMiniMap(ctx, w, h, ship, planets) {
    const mapSize = 160;
    const margin = 10;
    const x = w - mapSize - margin;
    const y = 90;
    const scale = 0.25; // System units to map pixels

    // Background
    ctx.fillStyle = 'rgba(5, 5, 15, 0.9)';
    ctx.fillRect(x, y, mapSize, mapSize);
    ctx.strokeStyle = CONFIG.COLORS.UI_BORDER;
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, mapSize, mapSize);

    // Center (star/base)
    const cx = x + mapSize / 2;
    const cy = y + mapSize / 2;

    // Star
    ctx.fillStyle = CONFIG.VISUAL.STAR_GLOW;
    ctx.beginPath();
    ctx.arc(cx, cy, 6, 0, Math.PI * 2);
    ctx.fill();

    // Planet orbits (faint)
    ctx.strokeStyle = 'rgba(80, 80, 120, 0.2)';
    ctx.lineWidth = 0.5;
    for (const planet of planets) {
      const r = planet.orbitRadius * scale;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Planets
    for (const planet of planets) {
      const pos = planet.getPosition();
      const px = cx + pos.x * scale;
      const py = cy + pos.y * scale;
      const pr = Math.max(2, planet.radius * scale * 0.5);

      if (planet.scanned) {
        ctx.fillStyle = '#40ff80';
      } else {
        ctx.fillStyle = planet.color;
      }
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();

      // Scanned marker
      if (planet.scanned) {
        ctx.fillStyle = '#05050a';
        ctx.font = 'bold 6px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('✓', px, py);
        ctx.textBaseline = 'alphabetic';
      }
    }

    // Ship
    const sx = cx + ship.x * scale;
    const sy = cy + ship.y * scale;
    ctx.fillStyle = '#60c8ff';
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(ship.angle);
    ctx.beginPath();
    ctx.moveTo(0, -5);
    ctx.lineTo(3, 3);
    ctx.lineTo(-3, 3);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Label
    ctx.fillStyle = CONFIG.COLORS.UI_TEXT;
    ctx.font = '10px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('SYSTEM MAP', x + mapSize / 2, y - 4);
  }

  renderLog(ctx, w, h) {
    const logW = 320;
    const logH = 200;
    const x = 10;
    const y = h - logH - 10;

    // Background
    ctx.fillStyle = 'rgba(5, 5, 15, 0.85)';
    ctx.fillRect(x, y, logW, logH);
    ctx.strokeStyle = CONFIG.COLORS.UI_BORDER;
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, logW, logH);

    // Header
    ctx.fillStyle = CONFIG.COLORS.UI_ACCENT;
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('MISSION LOG', x + 8, y + 18);

    // Entries
    ctx.font = '10px monospace';
    ctx.textAlign = 'left';
    let lineY = y + 32;
    for (const entry of this.logEntries.slice(0, 8)) {
      if (lineY > y + logH - 12) break;

      switch (entry.type) {
        case 'discovery':
          ctx.fillStyle = CONFIG.COLORS.UI_SUCCESS;
          break;
        case 'warning':
          ctx.fillStyle = CONFIG.COLORS.UI_WARNING;
          break;
        case 'danger':
          ctx.fillStyle = CONFIG.COLORS.UI_DANGER;
          break;
        default:
          ctx.fillStyle = CONFIG.COLORS.UI_TEXT;
      }
      ctx.fillText(`[${entry.timestamp}] ${entry.text}`, x + 8, lineY);
      lineY += 14;
    }
  }

  renderTargetInfo(ctx, w, h, ship, planets) {
    if (!ship.scanning || !ship.scanTarget) return;

    const target = ship.scanTarget;
    const typeInfo = target.getTypeInfo();
    const dist = Math.floor(target.getDistance(ship.x, ship.y));

    const boxW = 280;
    const boxH = 140;
    const x = w / 2 - boxW / 2;
    const y = h / 2 - boxH / 2 - 60;

    ctx.fillStyle = 'rgba(5, 5, 15, 0.95)';
    ctx.fillRect(x, y, boxW, boxH);
    ctx.strokeStyle = CONFIG.COLORS.UI_ACCENT;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, boxW, boxH);

    ctx.fillStyle = CONFIG.COLORS.UI_ACCENT;
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('SCAN IN PROGRESS', w / 2, y + 24);

    ctx.fillStyle = CONFIG.COLORS.UI_TEXT;
    ctx.font = '12px monospace';
    ctx.fillText(target.name, w / 2, y + 48);
    ctx.fillText(`${typeInfo.name} Class • ${dist}m away`, w / 2, y + 66);

    ctx.font = '11px monospace';
    ctx.fillText(`Resources: ${target.resources}  •  Hazard: ${Math.floor(target.hazard * 100)}%`, w / 2, y + 86);

    // Progress bar
    const barW = 200;
    const barH = 8;
    const bx = w / 2 - barW / 2;
    const by = y + 100;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.fillRect(bx, by, barW, barH);
    ctx.fillStyle = CONFIG.COLORS.UI_ACCENT;
    ctx.fillRect(bx, by, barW * ship.scanProgress, barH);

    ctx.font = '10px monospace';
    ctx.fillText(`${Math.floor(ship.scanProgress * 100)}%`, w / 2, by + 24);
  }

  renderMessages(ctx, w, h) {
    let y = 90;
    for (const msg of this.messages) {
      ctx.globalAlpha = msg.alpha;
      ctx.fillStyle = 'rgba(5, 5, 15, 0.9)';
      const padding = 12;
      const textW = ctx.measureText(msg.text).width;
      ctx.fillRect(w / 2 - textW / 2 - padding, y - 16, textW + padding * 2, 28);

      ctx.strokeStyle = msg.type === 'warning' ? CONFIG.COLORS.UI_WARNING :
                        msg.type === 'danger' ? CONFIG.COLORS.UI_DANGER :
                        msg.type === 'success' ? CONFIG.COLORS.UI_SUCCESS : CONFIG.COLORS.UI_ACCENT;
      ctx.lineWidth = 1;
      ctx.strokeRect(w / 2 - textW / 2 - padding, y - 16, textW + padding * 2, 28);

      ctx.fillStyle = ctx.strokeStyle;
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(msg.text, w / 2, y);
      y += 35;
    }
    ctx.globalAlpha = 1;
  }

  renderDiscoveryScreen(ctx, w, h, report) {
    if (!report) return;

    // Overlay
    ctx.fillStyle = 'rgba(0, 0, 0, 0.85)';
    ctx.fillRect(0, 0, w, h);

    // Panel
    const panelW = 600;
    const panelH = 480;
    const x = (w - panelW) / 2;
    const y = (h - panelH) / 2;

    ctx.fillStyle = 'rgba(10, 10, 25, 0.95)';
    ctx.fillRect(x, y, panelW, panelH);
    ctx.strokeStyle = CONFIG.COLORS.UI_ACCENT;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, panelW, panelH);

    // Header
    ctx.fillStyle = CONFIG.COLORS.UI_SUCCESS;
    ctx.font = 'bold 24px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('SCAN COMPLETE', w / 2, y + 40);

    ctx.fillStyle = CONFIG.COLORS.UI_TEXT;
    ctx.font = '16px monospace';
    ctx.fillText(report.planetName, w / 2, y + 70);
    ctx.font = '13px monospace';
    ctx.fillText(`${report.type} Class  |  Resources: ${report.resources}  |  Hazard: ${Math.floor(report.hazard * 100)}%`, w / 2, y + 95);

    // Divider
    ctx.strokeStyle = CONFIG.COLORS.UI_BORDER;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 40, y + 110);
    ctx.lineTo(x + panelW - 40, y + 110);
    ctx.stroke();

    // Discoveries
    ctx.fillStyle = CONFIG.COLORS.UI_ACCENT;
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('DISCOVERIES:', x + 40, y + 135);

    let dy = y + 160;
    if (report.discoveries.length === 0) {
      ctx.fillStyle = CONFIG.COLORS.UI_TEXT;
      ctx.font = '12px monospace';
      ctx.fillText('No significant findings.', x + 40, dy);
    } else {
      for (const d of report.discoveries) {
        ctx.fillStyle = d.type === 'artifact' ? '#e0a0ff' :
                        d.type === 'energy' ? '#ffd040' :
                        d.type === 'science' ? '#40ffe0' :
                        d.type === 'resource' ? '#80ff80' :
                        d.type === 'salvage' ? '#ffa060' :
                        d.type === 'hazard' ? '#ff6060' : CONFIG.COLORS.UI_TEXT;
        ctx.font = 'bold 12px monospace';
        ctx.fillText(`► ${d.name}  (${d.type.toUpperCase()})`, x + 50, dy);
        dy += 20;
        ctx.fillStyle = '#b0b0c8';
        ctx.font = '11px monospace';
        ctx.fillText(d.desc, x + 70, dy);
        dy += 18;
        ctx.fillStyle = CONFIG.COLORS.UI_SUCCESS;
        ctx.font = 'bold 11px monospace';
        ctx.fillText(`SCIENCE VALUE: +${d.value}`, x + 70, dy);
        dy += 24;
      }
    }

    // Total value
    const totalValue = report.discoveries.reduce((sum, d) => sum + d.value, 0);
    dy += 10;
    ctx.strokeStyle = CONFIG.COLORS.UI_BORDER;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 40, dy);
    ctx.lineTo(x + panelW - 40, dy);
    ctx.stroke();
    dy += 20;
    ctx.fillStyle = CONFIG.COLORS.UI_SUCCESS;
    ctx.font = 'bold 16px monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`TOTAL SCIENCE VALUE: ${totalValue}`, x + panelW - 40, dy);

    // Continue prompt
    const pulse = 0.7 + Math.sin(Date.now() * 0.003) * 0.3;
    ctx.globalAlpha = pulse;
    ctx.fillStyle = CONFIG.COLORS.UI_ACCENT;
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('PRESS ENTER TO CONTINUE', w / 2, y + panelH - 30);
    ctx.globalAlpha = 1;
  }

  renderVictoryScreen(ctx, w, h, mission) {
    // Overlay
    ctx.fillStyle = 'rgba(0, 0, 0, 0.9)';
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = CONFIG.COLORS.UI_SUCCESS;
    ctx.font = 'bold 48px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('MISSION COMPLETE', w / 2, h / 2 - 60);

    ctx.fillStyle = CONFIG.COLORS.UI_TEXT;
    ctx.font = '16px monospace';
    ctx.fillText('Prospera System Survey Successful', w / 2, h / 2 - 10);

    const scanned = mission.planetsScanned;
    const total = mission.totalPlanets;
    const science = mission.totalScienceValue;

    ctx.font = '14px monospace';
    ctx.fillStyle = '#b0b0c8';
    ctx.fillText(`Planets Surveyed: ${scanned}/${total}`, w / 2, h / 2 + 30);
    ctx.fillText(`Total Science Value: ${science}`, w / 2, h / 2 + 55);
    ctx.fillText(`Fuel Remaining: ${Math.floor(mission.fuelRemaining)}`, w / 2, h / 2 + 80);
    ctx.fillText(`Hull Integrity: ${Math.floor(mission.hullRemaining)}%`, w / 2, h / 2 + 105);

    const pulse = 0.7 + Math.sin(Date.now() * 0.003) * 0.3;
    ctx.globalAlpha = pulse;
    ctx.fillStyle = CONFIG.COLORS.UI_SUCCESS;
    ctx.font = 'bold 14px monospace';
    ctx.fillText('PRESS ENTER TO VIEW FINAL REPORT', w / 2, h / 2 + 160);
    ctx.globalAlpha = 1;
  }

  renderDefeatScreen(ctx, w, h, mission) {
    // Overlay
    ctx.fillStyle = 'rgba(0, 0, 0, 0.9)';
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = CONFIG.COLORS.UI_DANGER;
    ctx.font = 'bold 48px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('MISSION FAILED', w / 2, h / 2 - 60);

    ctx.fillStyle = CONFIG.COLORS.UI_TEXT;
    ctx.font = '16px monospace';
    let reason = 'Unknown';
    if (mission.defeatReason === 'hull') reason = 'Hull Breach — Ship Destroyed';
    else if (mission.defeatReason === 'fuel') reason = 'Fuel Exhausted — Stranded in Void';
    else if (mission.defeatReason === 'time') reason = 'Time Expired — Mission Timeout';
    ctx.fillText(reason, w / 2, h / 2 - 10);

    const scanned = mission.planetsScanned;
    const total = mission.totalPlanets;
    const science = mission.totalScienceValue;

    ctx.font = '14px monospace';
    ctx.fillStyle = '#b0b0c8';
    ctx.fillText(`Planets Surveyed: ${scanned}/${total}`, w / 2, h / 2 + 30);
    ctx.fillText(`Science Value Collected: ${science}`, w / 2, h / 2 + 55);

    const pulse = 0.7 + Math.sin(Date.now() * 0.003) * 0.3;
    ctx.globalAlpha = pulse;
    ctx.fillStyle = CONFIG.COLORS.UI_DANGER;
    ctx.font = 'bold 14px monospace';
    ctx.fillText('PRESS ENTER TO RETRY', w / 2, h / 2 + 160);
    ctx.globalAlpha = 1;
  }

  renderPauseScreen(ctx, w, h) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = CONFIG.COLORS.UI_ACCENT;
    ctx.font = 'bold 32px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', w / 2, h / 2 - 20);

    ctx.fillStyle = CONFIG.COLORS.UI_TEXT;
    ctx.font = '14px monospace';
    ctx.fillText('Press P or ESC to resume', w / 2, h / 2 + 30);
  }
}