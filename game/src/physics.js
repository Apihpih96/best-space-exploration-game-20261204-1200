// The Lark's flight model: thrust and retro burn, turn rate, the pull of Aster and of every
// planet's well, drag past the handling soft cap, collisions with planets, and the skim-scoop
// that trades hull for fuel inside a planet's atmosphere band.

import { WORLD, SHIP, SCOOP } from './config.js';
import { clamp, clampLen, dist, len } from './vec.js';

export function createShip(x, y, angle) {
  return {
    x, y, angle,
    vx: Math.cos(angle) * 40,
    vy: Math.sin(angle) * 40,
    thrusting: false,
    braking: false,
    turning: 0, // -1 left, 1 right
    fuel: SHIP.startFuel,
    hull: SHIP.startHull,
    scooping: null, // planet id while in a skim band
    adriftFor: 0, // seconds at zero fuel and near-zero speed
    hitFlash: 0,
  };
}

/** The combined gravitational pull at a point: Aster's well plus each planet's, both clamped. */
export function gravityAt(world, positions, x, y) {
  let gx = 0;
  let gy = 0;
  const ds = dist(x, y, world.star.x, world.star.y);
  const safe = Math.max(ds, WORLD.gravityMinDist);
  const s = WORLD.gravityStrength / (safe * safe);
  gx += ((world.star.x - x) / ds) * s;
  gy += ((world.star.y - y) / ds) * s;
  for (let i = 0; i < world.planets.length; i++) {
    const p = world.planets[i];
    const px = positions[i].x;
    const py = positions[i].y;
    const d = dist(x, y, px, py);
    if (d > p.radius * 14) continue;
    const sd = Math.max(d, WORLD.gravityMinDist);
    const g = (WORLD.gravityStrength * WORLD.planetGravityScale * (p.radius / 120)) / (sd * sd);
    gx += ((px - x) / d) * g;
    gy += ((py - y) / d) * g;
  }
  return { gx, gy };
}

/** The scoop state inside a planet's band: which planet, its fuel rate, its hull cost. */
export function scoopAt(world, positions, ship) {
  for (let i = 0; i < world.planets.length; i++) {
    const p = world.planets[i];
    const d = dist(ship.x, ship.y, positions[i].x, positions[i].y);
    if (d > p.atmo * SCOOP.bandOut) continue;
    if (d < p.radius + SHIP.radius) continue; // colliding, not skimming
    if (d < p.atmo * SCOOP.bandIn || d > p.atmo * SCOOP.bandOut) continue;
    const rate = p.kind === 'gas' ? SCOOP.rateGiant : SCOOP.rateRocky;
    return { planet: p, rate, hullCost: SCOOP.hullCost };
  }
  return null;
}

/** A planet whose atmosphere shelters the point from stormfronts, or null. */
export function shelterAt(world, positions, x, y) {
  for (let i = 0; i < world.planets.length; i++) {
    const p = world.planets[i];
    if (dist(x, y, positions[i].x, positions[i].y) < p.atmo * SCOOP.shelterMult) return p;
  }
  return null;
}

/**
 * One fixed step of the flight model. `control` carries turn/thrust/brake intents.
 * Returns the events that happened this step: { crashed, scoopChanged, scoop }.
 */
export function stepShip(world, ship, positions, control, dt, fuelBurn = true) {
  const events = { crashed: 0, scoopChanged: false };
  ship.turning = clamp(control.turn ?? 0, -1, 1);
  const wantThrust = control.thrust === true && ship.fuel > 0;
  const wantBrake = control.brake === true && ship.fuel > 0;
  ship.thrusting = wantThrust;
  ship.braking = wantBrake;

  if (ship.angle === undefined) ship.angle = 0;
  ship.angle += ship.turning * SHIP.turnRate * dt;

  if (wantThrust) {
    ship.vx += Math.cos(ship.angle) * SHIP.thrust * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.thrust * dt;
    if (fuelBurn) ship.fuel = Math.max(0, ship.fuel - SHIP.burnMain * dt);
  }
  if (wantBrake) {
    const speed = len(ship.vx, ship.vy);
    if (speed > 1) {
      const dec = Math.min(SHIP.brake * dt, speed);
      ship.vx -= (ship.vx / speed) * dec;
      ship.vy -= (ship.vy / speed) * dec;
      if (fuelBurn) ship.fuel = Math.max(0, ship.fuel - SHIP.burnBrake * dt);
    }
  }

  const g = gravityAt(world, positions, ship.x, ship.y);
  ship.vx += g.gx * dt;
  ship.vy += g.gy * dt;

  // Drag bleeds velocity past the soft cap, so speed costs no fuel but tops out.
  const speed = len(ship.vx, ship.vy);
  if (speed > WORLD.speedSoftCap) {
    const excess = speed - WORLD.speedSoftCap;
    const drop = excess * WORLD.speedDrag * dt;
    [ship.vx, ship.vy] = clampLen(ship.vx, ship.vy, Math.max(WORLD.speedSoftCap, speed - drop));
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // Bouncing off a planet: pushed clear, velocity reflected and damped, hull dented by impact.
  for (let i = 0; i < world.planets.length; i++) {
    const p = world.planets[i];
    const px = positions[i].x;
    const py = positions[i].y;
    const d = dist(ship.x, ship.y, px, py);
    const min = p.radius + SHIP.radius;
    if (d < min && d > 0.001) {
      const nx = (ship.x - px) / d;
      const ny = (ship.y - py) / d;
      ship.x = px + nx * min;
      ship.y = py + ny * min;
      const vn = ship.vx * nx + ship.vy * ny;
      if (vn < 0) {
        ship.vx -= 1.7 * vn * nx;
        ship.vy -= 1.7 * vn * ny;
        ship.vx *= 0.55;
        ship.vy *= 0.55;
        events.crashed = Math.min(30, Math.abs(vn) * 0.05 + 4);
        ship.hull = Math.max(0, ship.hull - events.crashed);
        ship.hitFlash = 0.5;
      }
    }
  }

  // Star is death by heat well before its surface, but only when very close.
  const ds = dist(ship.x, ship.y, world.star.x, world.star.y);
  if (ds < WORLD.starRadius * 0.35) {
    ship.hull = Math.max(0, ship.hull - 26 * dt);
  }

  const scoop = scoopAt(world, positions, ship);
  if ((scoop?.planet.id ?? null) !== ship.scooping) {
    ship.scooping = scoop?.planet.id ?? null;
    events.scoopChanged = true;
  }
  if (scoop) {
    ship.fuel = Math.min(SHIP.maxFuel, ship.fuel + scoop.rate * dt);
    ship.hull = Math.max(0, ship.hull - scoop.hullCost * dt);
  }

  // Adrift: dry tank, barely moving, no band in reach — the survey is over.
  if (ship.fuel <= 0 && !scoop && len(ship.vx, ship.vy) < 26) {
    ship.adriftFor += dt;
  } else {
    ship.adriftFor = 0;
  }

  ship.hitFlash = Math.max(0, ship.hitFlash - dt);
  return { events, scoop };
}
