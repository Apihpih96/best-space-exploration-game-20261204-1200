// The system map: Aster, every planet's orbit, and the contacts the survey has plotted so
// far, drawn over the canvas in screen space. A click plots a course — the map snaps to the
// nearest plotted body, else plots to the point. The transform is kept on the game so clicks
// invert through exactly the scale the map drew with.

import { WORLD, PALETTE } from './config.js';
import { dist } from './vec.js';

/** The transform a map click inverts through: system radius fitted into the screen. */
export function mapTransform(game, width, height) {
  const scale = (Math.min(width, height) * 0.44) / WORLD.systemRadius;
  return { scale, offx: width / 2, offy: height / 2 };
}

/** A map click at screen (sx, sy) as a world point, with the body it snapped to, if any. */
export function mapPick(game, sx, sy, width, height) {
  const { scale, offx, offy } = mapTransform(game, width, height);
  const wx = (sx - offx) / scale;
  const wy = (sy - offy) / scale;
  let best = null;
  let bestDist = 60 / scale; // 60 px of snap
  for (const p of game.world.planets) {
    const pos = game.positions[p.id];
    const d = dist(wx, wy, pos.x, pos.y);
    if (d < bestDist + p.radius * scale) { best = { kind: 'planet', name: p.name, x: pos.x, y: pos.y }; bestDist = d; }
  }
  for (const s of game.world.sites) {
    if (!s.known && !s.scanned && !s.up) continue;
    const d = dist(wx, wy, s.x, s.y);
    if (d < bestDist) { best = { kind: s.kind, name: s.name, x: s.x, y: s.y }; bestDist = d; }
  }
  const dstar = dist(wx, wy, game.world.star.x, game.world.star.y);
  if (dstar < bestDist) best = { kind: 'star', name: 'Aster', x: 0, y: 0 };
  return best ?? { kind: 'point', name: null, x: wx, y: wy };
}

export function drawSystemMap(ctx, game, width, height) {
  const { scale, offx, offy } = mapTransform(game, width, height);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = 'rgba(4, 7, 14, 0.9)';
  ctx.fillRect(0, 0, width, height);

  ctx.translate(offx, offy);
  ctx.scale(scale, scale);

  // Orbit rings.
  ctx.strokeStyle = 'rgba(110, 231, 255, 0.16)';
  ctx.lineWidth = 1.4 / scale;
  for (const p of game.world.planets) {
    ctx.beginPath();
    ctx.arc(0, 0, p.orbit, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Aster and the gate ring when it stands open.
  const starR = (WORLD.starRadius + (WORLD.starRadiusEnd - WORLD.starRadius) * game.starDim) * 1.6;
  const star = ctx.createRadialGradient(0, 0, 0, 0, 0, starR * 2.4);
  star.addColorStop(0, PALETTE.starMid);
  star.addColorStop(1, 'rgba(176, 58, 30, 0)');
  ctx.fillStyle = star;
  ctx.beginPath();
  ctx.arc(0, 0, starR * 2.4, 0, Math.PI * 2);
  ctx.fill();
  if (game.gateOpen) {
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 3 / scale;
    ctx.beginPath();
    ctx.arc(0, 0, WORLD.starRadius + 170, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Planets and their names.
  ctx.textAlign = 'center';
  for (const p of game.world.planets) {
    const pos = game.positions[p.id];
    ctx.fillStyle = p.surface;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, Math.max(5 / scale, p.radius), 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = withAlphaMap(p.atmoColor, 0.6);
    ctx.lineWidth = 1.2 / scale;
    ctx.stroke();
    ctx.fillStyle = 'rgba(223, 232, 244, 0.9)';
    ctx.font = `${13 / scale}px ui-monospace, Menlo, Consolas, monospace`;
    ctx.fillText(p.name.toUpperCase(), pos.x, pos.y - p.radius - 14 / scale);
  }

  // Plotted contacts only: the deep stays dark until the survey finds it.
  for (const s of game.world.sites) {
    if (!s.known && !s.scanned && !s.up) continue;
    const color = s.up ? PALETTE.relay : s.scanned ? PALETTE.fuel : PALETTE.accent;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 5 / scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = withAlphaMap(color, 0.4);
    ctx.lineWidth = 1 / scale;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 10 / scale, 0, Math.PI * 2);
    ctx.stroke();
    if (s.up) {
      ctx.fillStyle = withAlphaMap(PALETTE.relay, 0.95);
      ctx.font = `${12 / scale}px ui-monospace, Menlo, Consolas, monospace`;
      ctx.fillText('▲ UP', s.x, s.y - 16 / scale);
    }
  }

  // Course line and waypoint diamond.
  if (game.waypoint) {
    ctx.strokeStyle = withAlphaMap(PALETTE.gold, 0.7);
    ctx.lineWidth = 1.6 / scale;
    ctx.setLineDash([8 / scale, 8 / scale]);
    ctx.beginPath();
    ctx.moveTo(game.ship.x, game.ship.y);
    ctx.lineTo(game.waypoint.x, game.waypoint.y);
    ctx.stroke();
    ctx.setLineDash([]);
    const w = 9 / scale;
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 2 / scale;
    ctx.beginPath();
    ctx.moveTo(game.waypoint.x - w, game.waypoint.y);
    ctx.lineTo(game.waypoint.x, game.waypoint.y - w);
    ctx.lineTo(game.waypoint.x + w, game.waypoint.y);
    ctx.lineTo(game.waypoint.x, game.waypoint.y + w);
    ctx.closePath();
    ctx.stroke();
  }

  // The Lark, with her heading.
  ctx.save();
  ctx.translate(game.ship.x, game.ship.y);
  ctx.rotate(game.ship.angle);
  ctx.fillStyle = PALETTE.hull;
  const u = 7 / scale;
  ctx.beginPath();
  ctx.moveTo(u * 2.4, 0);
  ctx.lineTo(-u, -u);
  ctx.lineTo(-u * 0.4, 0);
  ctx.lineTo(-u, u);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.restore();

  // Screen-space caption.
  ctx.fillStyle = 'rgba(223, 232, 244, 0.92)';
  ctx.font = '15px ui-monospace, Menlo, Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.fillText('SELENE DRIFT — SURVEY CHART', width / 2, 46);
  ctx.fillStyle = 'rgba(138, 148, 168, 0.9)';
  ctx.font = '12px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('click — plot a course · M — return to the helm', width / 2, 68);
}

function withAlphaMap(hex, alpha) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
