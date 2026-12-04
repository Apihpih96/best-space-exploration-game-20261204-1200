// Solar storms: telegraphed fronts of charged plasma that sweep out of Aster across the whole
// system, burning any hull they catch in the open. A planet's atmosphere shelters a ship.

import { STORM } from './config.js';
import { dist } from './vec.js';

/** The width of the burning band, in world units. */
export const FRONT_WIDTH = 240;

export function createStorms() {
  return {
    nextAt: STORM.firstAtSec,
    front: null, // { bornAt } while a front is crossing the system
    warned: false,
    count: 0,
  };
}

/** The front's outer radius at time `now`, or null while no front is crossing. */
export function frontRadius(storms, now, starRadius) {
  if (!storms.front) return null;
  const t = (now - storms.front.bornAt) / STORM.frontSeconds;
  if (t >= 1) return null;
  return starRadius + t * (11000 - starRadius);
}

/** Whether the point is inside the burning band right now. */
export function inFront(storms, now, starRadius, x, y, star) {
  const r = frontRadius(storms, now, starRadius);
  if (r === null) return false;
  const d = dist(x, y, star.x, star.y);
  return d < r && d > r - FRONT_WIDTH;
}

/** Seconds until the front's outer radius reaches the point's distance (when one is rising). */
export function secondsToArrival(storms, now, starRadius, x, y, star) {
  const r = frontRadius(storms, now, starRadius);
  if (r === null) return null;
  const d = dist(x, y, star.x, star.y);
  const t = ((d - starRadius) / (11000 - starRadius)) * STORM.frontSeconds;
  return Math.max(0, t - (now - storms.front.bornAt));
}

/**
 * Advances the storm schedule. `nextGap()` supplies the quiet gap after a front passes (the
 * game passes a seeded draw, so a run replays the same weather). Returns an event string when
 * the phase changes: 'warn' when a front begins telegraphing, 'arrive' when it leaves the
 * star, 'pass' when it exits.
 */
export function stepStorms(storms, now, dt, starRadius, nextGap) {
  let event = null;
  if (!storms.front) {
    if (!storms.warned && now >= storms.nextAt - STORM.warnSec) {
      storms.warned = true;
      event = 'warn';
    }
    if (now >= storms.nextAt) {
      storms.front = { bornAt: now };
      storms.warned = false;
      storms.count++;
      event = 'arrive';
    }
  } else if (frontRadius(storms, now, starRadius) === null) {
    storms.front = null;
    storms.nextAt = now + nextGap();
    event = 'pass';
  }
  return event;
}
