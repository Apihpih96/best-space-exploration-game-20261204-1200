// Everything the player sees on the survey canvas: the dying star Aster and its corona,
// the five planets with their atmospheres and skim bands, every kind of site, the Lark
// herself, the stormfronts, and the survey's effects. Drawing is deterministic per frame:
// all animation phases come from game time, never Math.random, so a seed replays exactly.

import { WORLD, SHIP, SCOOP, PALETTE } from './config.js';
import { FRONT_WIDTH, frontRadius } from './storm.js';
import { dist } from './vec.js';

/** Star layers for the parallax field: seeded positions, sizes and tints. */
export function createStarfield(rng, count = 420) {
  const stars = [];
  for (let i = 0; i < count; i++) {
    stars.push({
      x: rng.range(-WORLD.systemRadius * 1.35, WORLD.systemRadius * 1.35),
      y: rng.range(-WORLD.systemRadius * 1.35, WORLD.systemRadius * 1.35),
      size: rng.range(0.5, 2.1),
      depth: rng.range(0.25, 1),
      tint: rng.pick(['#cfe8ff', '#ffffff', '#ffe9c4', '#b9c8ff', '#9fd8ff']),
    });
  }
  return stars;
}

/** Background nebula washes: big soft ellipses in the two deep-space blues. */
export function createNebulae(rng, count = 7) {
  const blobs = [];
  for (let i = 0; i < count; i++) {
    blobs.push({
      x: rng.range(-WORLD.systemRadius, WORLD.systemRadius),
      y: rng.range(-WORLD.systemRadius, WORLD.systemRadius),
      r: rng.range(2400, 5200),
      color: rng.pick([PALETTE.nebula1, PALETTE.nebula2, '#241436', '#0a2340']),
      alpha: rng.range(0.16, 0.34),
      squash: rng.range(0.45, 0.85),
      angle: rng.angle(),
    });
  }
  return blobs;
}

/** The camera: centred on the ship, eased, and eased wider as she speeds up. */
export function createCamera() {
  return { x: 0, y: 0, zoom: 1 };
}

export function stepCamera(camera, game, dt, width, height) {
  const targetZoom = game.ship ? 1.05 - 0.3 * Math.min(1, Math.hypot(game.ship.vx, game.ship.vy) / WORLD.speedSoftCap) : 1;
  camera.zoom += (targetZoom - camera.zoom) * Math.min(1, 3 * dt);
  const k = Math.min(1, 5 * dt);
  camera.x += (game.ship.x - camera.x) * k;
  camera.y += (game.ship.y - camera.y) * k;
  return { cx: width / 2, cy: height / 2 };
}

/** Apply the camera transform to the context for world-space drawing. */
function worldTransform(ctx, camera, cx, cy) {
  ctx.setTransform(
    camera.zoom, 0, 0,
    camera.zoom,
    cx - camera.x * camera.zoom,
    cy - camera.y * camera.zoom,
  );
}

/** The full frame. `view` is { width, height } in device pixels. */
export function drawScene(ctx, game, view) {
  const { width, height } = view;
  const cam = game.camera;
  const cx = width / 2;
  const cy = height / 2;

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = PALETTE.space;
  ctx.fillRect(0, 0, width, height);
  drawNebulae(ctx, game, cam, cx, cy);
  worldTransform(ctx, cam, cx, cy);
  drawStarfield(ctx, game);
  drawStormFront(ctx, game);
  drawStar(ctx, game);
  drawPlanets(ctx, game);
  drawGate(ctx, game);
  drawSites(ctx, game);
  drawEffects(ctx, game);
  drawWaypointLine(ctx, game);
  if (game.phase === 'play' || game.phase === 'end') drawShip(ctx, game);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (game.waypoint && game.phase === 'play') drawEdgeMarker(ctx, game, cx, cy);
  if (game.paused && game.phase === 'play') drawPaused(ctx, view);
}

function drawNebulae(ctx, game, cam, cx, cy) {
  const dim = 1 - game.starDim * 0.25;
  for (const n of game.nebulae) {
    const sx = (n.x - cam.x * 0.35) * cam.zoom * 0.9 + cx;
    const sy = (n.y - cam.y * 0.35) * cam.zoom * 0.9 + cy;
    const r = n.r * cam.zoom * 0.9;
    if (sx + r < 0 || sx - r > ctx.canvas.width || sy + r < 0 || sy - r > ctx.canvas.height) continue;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, r);
    g.addColorStop(0, withAlpha(n.color, n.alpha * dim));
    g.addColorStop(1, withAlpha(n.color, 0));
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(n.angle);
    ctx.scale(1, n.squash);
    ctx.fillStyle = g;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.restore();
  }
}

function drawStarfield(ctx, game) {
  for (const s of game.stars) {
    const px = s.x + (s.x - game.camera.x) * (s.depth - 1) * 0.06;
    const py = s.y + (s.y - game.camera.y) * (s.depth - 1) * 0.06;
    if (dist(px, py, game.camera.x, game.camera.y) > 2600 / game.camera.zoom) continue;
    ctx.globalAlpha = 0.35 + s.depth * 0.65;
    ctx.fillStyle = s.tint;
    ctx.fillRect(px - s.size / 2, py - s.size / 2, s.size, s.size);
  }
  ctx.globalAlpha = 1;
}

/** Aster: layered corona, flares that lean out as she dims, radius shrinking to her grave. */
function drawStar(ctx, game) {
  const dim = game.starDim;
  const r = WORLD.starRadius + (WORLD.starRadiusEnd - WORLD.starRadius) * dim;
  const { x, y } = game.world.star;
  const viewR = r * 2.6;
  const cull = dist(game.camera.x, game.camera.y, x, y) - viewR > 3200 / game.camera.zoom;
  if (cull) return;

  const g = ctx.createRadialGradient(x, y, r * 0.1, x, y, viewR);
  g.addColorStop(0, PALETTE.starCore);
  g.addColorStop(0.28, PALETTE.starMid);
  g.addColorStop(0.52, PALETTE.starEdge);
  g.addColorStop(1, withAlpha(PALETTE.starEdge, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, viewR, 0, Math.PI * 2);
  ctx.fill();

  // The photosphere, hotter at the centre, cooler and smaller as the star dies.
  const core = ctx.createRadialGradient(x, y, 0, x, y, r);
  core.addColorStop(0, '#fff6e0');
  core.addColorStop(0.7, dim > 0.55 ? '#ff8748' : PALETTE.starMid);
  core.addColorStop(1, dim > 0.55 ? '#c33f1c' : PALETTE.starEdge);
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();

  // Flares: thin arcs lifting off the limb, pinned to game time.
  ctx.strokeStyle = withAlpha('#ffd9a0', 0.5 - dim * 0.3);
  ctx.lineWidth = 2.5;
  for (let f = 0; f < 6; f++) {
    const a = f * 1.047 + game.time * 0.05 + f * f * 0.7;
    const lift = r * (0.12 + 0.1 * Math.sin(game.time * 0.9 + f * 2.1));
    ctx.beginPath();
    ctx.arc(x, y, r + lift, a - 0.22, a + 0.22);
    ctx.stroke();
  }
}

function drawPlanets(ctx, game) {
  for (let i = 0; i < game.positions.length; i++) {
    const p = game.world.planets[i];
    const pos = game.positions[i];
    const cull = dist(game.camera.x, game.camera.y, pos.x, pos.y) - p.atmo * 2.2 > 2600 / game.camera.zoom;
    if (cull) continue;

    // Far glow of the atmosphere.
    const atmo = ctx.createRadialGradient(pos.x, pos.y, p.radius * 0.9, pos.x, pos.y, p.atmo * 1.7);
    atmo.addColorStop(0, withAlpha(p.atmoColor, 0.34));
    atmo.addColorStop(1, withAlpha(p.atmoColor, 0));
    ctx.fillStyle = atmo;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, p.atmo * 1.7, 0, Math.PI * 2);
    ctx.fill();

    // The body, lit from Aster's side.
    const starAngle = Math.atan2(game.world.star.y - pos.y, game.world.star.x - pos.x);
    const litX = pos.x + Math.cos(starAngle) * p.radius * 0.4;
    const litY = pos.y + Math.sin(starAngle) * p.radius * 0.4;
    const body = ctx.createRadialGradient(litX, litY, p.radius * 0.1, pos.x, pos.y, p.radius);
    body.addColorStop(0, p.surface);
    body.addColorStop(0.72, p.surface);
    body.addColorStop(1, p.shade);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, p.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, p.radius, 0, Math.PI * 2);
    ctx.clip();

    if (p.kind === 'gas') {
      for (const b of p.bands) {
        ctx.fillStyle = withAlpha(b.dark ? p.shade : p.atmoColor, b.alpha);
        const by = pos.y + b.at * p.radius;
        ctx.fillRect(pos.x - p.radius, by - p.radius * 0.09, p.radius * 2, p.radius * 0.18);
      }
    } else {
      for (const m of p.marks) {
        const mx = pos.x + Math.cos(m.angle) * m.at * p.radius * 0.8;
        const my = pos.y + Math.sin(m.angle) * m.at * p.radius * 0.8;
        ctx.fillStyle = withAlpha(m.dark ? p.shade : p.atmoColor, 0.4);
        ctx.beginPath();
        ctx.ellipse(mx, my, p.radius * m.size, p.radius * m.size * 0.62, m.angle, 0, Math.PI * 2);
        ctx.fill();
      }
      if (p.caps) {
        ctx.fillStyle = withAlpha('#e8f4ff', 0.75);
        ctx.beginPath();
        ctx.ellipse(pos.x, pos.y - p.radius * 0.92, p.radius * 0.55, p.radius * 0.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(pos.x, pos.y + p.radius * 0.92, p.radius * 0.5, p.radius * 0.18, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    // The rim the dying star throws across the night side.
    const rim = ctx.createRadialGradient(pos.x, pos.y, p.radius * 0.86, pos.x, pos.y, p.radius);
    rim.addColorStop(0, 'rgba(0,0,0,0)');
    rim.addColorStop(1, withAlpha('#02040a', 0.55));
    ctx.fillStyle = rim;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, p.radius, 0, Math.PI * 2);
    ctx.fill();

    // The skim band, bright while the Lark rides it.
    const riding = game.ship && game.ship.scooping === p.id;
    if (riding || game.ship && dist(game.ship.x, game.ship.y, pos.x, pos.y) < p.atmo * SCOOP.bandOut * 2.2) {
      ctx.strokeStyle = withAlpha(PALETTE.fuel, riding ? 0.85 : 0.28);
      ctx.lineWidth = riding ? 3 : 1.5;
      ctx.setLineDash([10, 12]);
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, p.atmo * (SCOOP.bandIn + SCOOP.bandOut) / 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Name, close enough to read.
    const near = game.ship && dist(game.ship.x, game.ship.y, pos.x, pos.y) < p.atmo * 7;
    if (near) {
      ctx.fillStyle = withAlpha(PALETTE.text, 0.85);
      ctx.font = '13px ui-monospace, Menlo, Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(p.name.toUpperCase(), pos.x, pos.y - p.radius - 16);
      ctx.fillStyle = withAlpha(PALETTE.dim, 0.9);
      ctx.font = '10px ui-monospace, Menlo, Consolas, monospace';
      ctx.fillText(p.kind === 'gas' ? 'GAS GIANT · RICH SCOOP' : `${p.kind.toUpperCase()} WORLD`, pos.x, pos.y - p.radius - 4);
    }
  }
}

/** The jump gate at Aster: gold rings pulsing once all five relays stand. */
function drawGate(ctx, game) {
  if (!game.gateOpen) return;
  const { x, y } = game.world.star;
  const pulse = 0.6 + 0.4 * Math.sin(game.time * 3);
  ctx.strokeStyle = withAlpha(PALETTE.gold, 0.5 + 0.4 * pulse);
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(x, y, WORLD.starRadius + 90 + pulse * 14, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = withAlpha(PALETTE.gold, 0.25);
  ctx.beginPath();
  ctx.arc(x, y, WORLD.starRadius + 170, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = withAlpha(PALETTE.gold, 0.95);
  ctx.font = '14px ui-monospace, Menlo, Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.fillText('JUMP GATE OPEN', x, y - WORLD.starRadius - 210);
}

function drawSites(ctx, game) {
  const sensorRange = 1600;
  for (const s of game.world.sites) {
    const d = dist(game.ship.x, game.ship.y, s.x, s.y);
    const visible = s.known || s.scanned || d < sensorRange;
    if (!visible) continue;
    if (dist(game.camera.x, game.camera.y, s.x, s.y) > 2400 / game.camera.zoom) continue;
    ctx.save();
    ctx.translate(s.x, s.y);
    if (s.kind === KIND_DRAW.derelict) drawDerelict(ctx, s, game);
    else if (s.kind === KIND_DRAW.anomaly) drawAnomaly(ctx, s, game);
    else if (s.kind === KIND_DRAW.cache) drawCache(ctx, s, game);
    else if (s.kind === KIND_DRAW.relay) drawRelay(ctx, s, game);
    ctx.restore();
    if (s.known && !s.scanned) {
      ctx.fillStyle = withAlpha(PALETTE.dim, 0.8);
      ctx.font = '10px ui-monospace, Menlo, Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(s.name.toUpperCase(), s.x, s.y - 26);
    }
    if (game.scanTarget === s) drawScanProgress(ctx, s, game);
  }
}

const KIND_DRAW = { derelict: 'derelict', anomaly: 'anomaly', cache: 'cache', relay: 'relay' };

function drawDerelict(ctx, s, game) {
  const bob = Math.sin(game.time * 0.7 + s.id) * 0.08;
  ctx.rotate(s.id * 1.3 + bob);
  ctx.fillStyle = '#39404f';
  ctx.beginPath();
  ctx.moveTo(-34, -7);
  ctx.lineTo(20, -10);
  ctx.lineTo(36, 0);
  ctx.lineTo(18, 9);
  ctx.lineTo(-30, 6);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#5c6579';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = '#232936';
  ctx.beginPath();
  ctx.moveTo(-12, -8);
  ctx.lineTo(-4, 7);
  ctx.moveTo(8, -9);
  ctx.lineTo(14, 8);
  ctx.stroke();
  const blink = (Math.sin(game.time * 2.4 + s.id * 2) > 0.2) ? 0.9 : 0.15;
  ctx.fillStyle = withAlpha(PALETTE.danger, blink);
  ctx.beginPath();
  ctx.arc(30, 0, 3, 0, Math.PI * 2);
  ctx.fill();
}

function drawAnomaly(ctx, s, game) {
  const pulse = Math.sin(game.time * 1.6 + s.id * 1.9);
  for (let ring = 0; ring < 3; ring++) {
    const r = 12 + ring * 11 + pulse * 4;
    ctx.strokeStyle = withAlpha(PALETTE.accent, 0.5 - ring * 0.14);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, r, r * (0.55 + 0.1 * Math.sin(game.time + ring)), game.time * 0.3 + ring, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = withAlpha('#eaf6ff', 0.14);
  ctx.beginPath();
  ctx.arc(0, 0, 9 + pulse * 2, 0, Math.PI * 2);
  ctx.fill();
}

function drawCache(ctx, s, game) {
  ctx.rotate(Math.sin(game.time * 0.5 + s.id) * 0.15);
  ctx.fillStyle = '#4a4436';
  ctx.fillRect(-14, -9, 28, 18);
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2;
  ctx.strokeRect(-14, -9, 28, 18);
  ctx.beginPath();
  ctx.moveTo(0, -9);
  ctx.lineTo(0, 9);
  ctx.stroke();
  ctx.fillStyle = withAlpha(PALETTE.gold, Math.sin(game.time * 3 + s.id) > 0 ? 0.9 : 0.2);
  ctx.fillRect(-2.5, -2.5, 5, 5);
}

function drawRelay(ctx, s, game) {
  if (s.up) {
    const ring = (game.time * 60 + s.relayIndex * 130) % 420;
    ctx.strokeStyle = withAlpha(PALETTE.relay, 0.5 * (1 - ring / 420));
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 30 + ring, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#2a3040';
  ctx.beginPath();
  ctx.moveTo(-9, 16);
  ctx.lineTo(0, -26);
  ctx.lineTo(9, 16);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = s.up ? PALETTE.relay : '#5c6579';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-14, 6);
  ctx.lineTo(14, 6);
  ctx.stroke();
  const glow = s.up ? 0.85 : (Math.sin(game.time * 1.4 + s.relayIndex) > 0.55 ? 0.7 : 0.12);
  ctx.fillStyle = withAlpha(s.up ? PALETTE.relay : PALETTE.accent, glow);
  ctx.beginPath();
  ctx.arc(0, -26, s.up ? 5 : 3.4, 0, Math.PI * 2);
  ctx.fill();
  if (s.up) {
    ctx.fillStyle = withAlpha(PALETTE.relay, 0.95);
    ctx.font = '11px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('RELAY UP', 0, -40);
  }
}

function drawScanProgress(ctx, s, game) {
  const frac = s.progress / (s.kind === 'relay' ? 1 : 1); // stored 0..1 by the scan step
  ctx.strokeStyle = withAlpha(PALETTE.accent, 0.9);
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, 34, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
  ctx.stroke();
  const ring = (game.time * 90) % 300;
  ctx.strokeStyle = withAlpha(PALETTE.accent, 0.35 * (1 - ring / 300));
  ctx.beginPath();
  ctx.arc(0, 0, 34 + ring, 0, Math.PI * 2);
  ctx.stroke();
}

/** The Lark: a survey wedge with twin sensor booms and a drive plume when she burns. */
function drawShip(ctx, game) {
  const s = game.ship;
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle);

  if (s.hitFlash > 0) {
    ctx.fillStyle = withAlpha(PALETTE.danger, s.hitFlash * 0.5);
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.fill();
  }

  if (s.thrusting && s.fuel > 0) {
    const flick = 12 + Math.sin(game.time * 40) * 5;
    const plume = ctx.createLinearGradient(-16, 0, -16 - flick - 16, 0);
    plume.addColorStop(0, withAlpha('#ffd9a0', 0.95));
    plume.addColorStop(0.4, withAlpha(PALETTE.starMid, 0.7));
    plume.addColorStop(1, withAlpha(PALETTE.starEdge, 0));
    ctx.fillStyle = plume;
    ctx.beginPath();
    ctx.moveTo(-14, -5);
    ctx.lineTo(-16 - flick - 14, 0);
    ctx.lineTo(-14, 5);
    ctx.closePath();
    ctx.fill();
  }
  if (s.braking && s.fuel > 0) {
    ctx.fillStyle = withAlpha(PALETTE.accent, 0.8);
    ctx.fillRect(12, -6, 3 + Math.sin(game.time * 30) * 2, 2.5);
    ctx.fillRect(12, 3.5, 3 + Math.cos(game.time * 30) * 2, 2.5);
  }
  if (s.turning !== 0 && s.fuel > 0) {
    ctx.fillStyle = withAlpha(PALETTE.accent, 0.7);
    const side = s.turning > 0 ? -1 : 1;
    ctx.fillRect(-6, side * 9, 4, 2);
  }

  // Twin sensor booms.
  ctx.strokeStyle = PALETTE.hullDark;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-2, -5);
  ctx.lineTo(14, -16);
  ctx.moveTo(-2, 5);
  ctx.lineTo(14, 16);
  ctx.stroke();
  ctx.fillStyle = PALETTE.hullDark;
  ctx.beginPath();
  ctx.arc(14, -16, 2.6, 0, Math.PI * 2);
  ctx.arc(14, 16, 2.6, 0, Math.PI * 2);
  ctx.fill();

  // The wedge hull with its dark spine.
  ctx.fillStyle = PALETTE.hull;
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-6, -9);
  ctx.lineTo(-14, -4);
  ctx.lineTo(-14, 4);
  ctx.lineTo(-6, 9);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#39404f';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = PALETTE.accent;
  ctx.beginPath();
  ctx.arc(6, 0, 2.4, 0, Math.PI * 2);
  ctx.fill();

  // Scoop sparkle while riding a band.
  if (s.scooping !== null) {
    for (let i = 0; i < 5; i++) {
      const a = game.time * 6 + i * 1.257;
      const r = 24 + ((game.time * 40 + i * 37) % 22);
      ctx.fillStyle = withAlpha(PALETTE.fuel, 0.7 * (1 - ((game.time * 40 + i * 37) % 22) / 22));
      ctx.fillRect(Math.cos(a) * r - 1.5, Math.sin(a) * r - 1.5, 3, 3);
    }
  }
  ctx.restore();
}

function drawEffects(ctx, game) {
  for (const e of game.effects) {
    const t = e.age / e.life;
    if (e.type === 'ring') {
      ctx.strokeStyle = withAlpha(e.color, (1 - t) * 0.8);
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.from + (e.to - e.from) * t, 0, Math.PI * 2);
      ctx.stroke();
    } else if (e.type === 'spark') {
      const a = e.angle + t * 0.8;
      const r = e.from + (e.to - e.from) * t;
      ctx.fillStyle = withAlpha(e.color, 1 - t);
      ctx.fillRect(e.x + Math.cos(a) * r, e.y + Math.sin(a) * r, 3, 3);
    }
  }
}

function drawWaypointLine(ctx, game) {
  if (!game.waypoint || game.phase !== 'play') return;
  ctx.strokeStyle = withAlpha(PALETTE.gold, 0.5);
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 10]);
  ctx.beginPath();
  ctx.moveTo(game.ship.x, game.ship.y);
  ctx.lineTo(game.waypoint.x, game.waypoint.y);
  ctx.stroke();
  ctx.setLineDash([]);
  const pulse = 6 + Math.sin(game.time * 4) * 3;
  ctx.strokeStyle = withAlpha(PALETTE.gold, 0.95);
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(game.waypoint.x - pulse, game.waypoint.y);
  ctx.lineTo(game.waypoint.x, game.waypoint.y - pulse);
  ctx.lineTo(game.waypoint.x + pulse, game.waypoint.y);
  ctx.lineTo(game.waypoint.x, game.waypoint.y + pulse);
  ctx.closePath();
  ctx.stroke();
}

/** A gold chevron on the screen edge pointing at an off-screen waypoint. */
function drawEdgeMarker(ctx, game, cx, cy) {
  const cam = game.camera;
  const dx = game.waypoint.x - cam.x;
  const dy = game.waypoint.y - cam.y;
  const halfW = cx / cam.zoom;
  const halfH = cy / cam.zoom;
  if (Math.abs(dx) < halfW - 40 && Math.abs(dy) < halfH - 40) return;
  const a = Math.atan2(dy, dx);
  const ex = cam.x + Math.cos(a) * (halfW - 34);
  const ey = cam.y + Math.sin(a) * (halfH - 34);
  ctx.save();
  ctx.translate(ex, ey);
  ctx.rotate(a);
  ctx.fillStyle = withAlpha(PALETTE.gold, 0.9);
  ctx.beginPath();
  ctx.moveTo(10, 0);
  ctx.lineTo(-6, -7);
  ctx.lineTo(-6, 7);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawStormFront(ctx, game) {
  const r = frontRadius(game.storms, game.time, WORLD.starRadius);
  if (r === null) return;
  const { x, y } = game.world.star;
  const inner = r - FRONT_WIDTH;
  const g = ctx.createRadialGradient(x, y, inner, x, y, r);
  g.addColorStop(0, withAlpha(PALETTE.starEdge, 0));
  g.addColorStop(0.55, withAlpha('#ff7a4d', 0.34));
  g.addColorStop(1, withAlpha(PALETTE.starMid, 0.12));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.arc(x, y, inner, 0, Math.PI * 2, true);
  ctx.fill();
  // The burning leading edge, scalloped by plasma tongues pinned to time.
  ctx.strokeStyle = withAlpha('#ffd166', 0.5);
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let a = 0; a <= Math.PI * 2 + 0.02; a += 0.05) {
    const jag = 1 + 0.035 * Math.sin(a * 24 + game.time * 2.2) + 0.02 * Math.sin(a * 41 - game.time * 3.1);
    const px = x + Math.cos(a) * r * jag;
    const py = y + Math.sin(a) * r * jag;
    if (a === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
}

function drawPaused(ctx, view) {
  ctx.fillStyle = 'rgba(3, 5, 10, 0.55)';
  ctx.fillRect(0, 0, view.width, view.height);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '28px ui-monospace, Menlo, Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.fillText('PAUSED', view.width / 2, view.height / 2);
  ctx.font = '13px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText('P — resume', view.width / 2, view.height / 2 + 28);
}

/** '#rrggbb' + alpha into 'rgba(...)'. */
export function withAlpha(hex, alpha) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
