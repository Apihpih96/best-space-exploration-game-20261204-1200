// The Selene Drift, built from one seed: the dying star Aster, five planets on slow orbits,
// and the survey's targets — derelict hulks, deep-space anomalies, supply caches and the five
// relay pylons. Deterministic: the same seed always builds the same system.

import { createRng } from './rng.js';
import { planetName, derelictName, anomalyName, cacheName } from './names.js';
import { WORLD, SITES } from './config.js';
import { dist } from './vec.js';

export const KIND_DERELICT = 'derelict';
export const KIND_ANOMALY = 'anomaly';
export const KIND_CACHE = 'cache';
export const KIND_RELAY = 'relay';

/** A planet surface's identity: the colours its renderer shades it from. */
const SURFACES = [
  { kind: 'scorched', surface: '#b06a41', shade: '#5a2c1a', atmo: '#ff9d6b', marks: 5 },
  { kind: 'gas', surface: '#c99a58', shade: '#7a4f26', atmo: '#ffd9a0', bands: 6 },
  { kind: 'ocean', surface: '#3f8fa8', shade: '#173d55', atmo: '#7dd8ff', caps: true, marks: 4 },
  { kind: 'desert', surface: '#c2a15f', shade: '#6e5326', atmo: '#e8d9a0', marks: 6 },
  { kind: 'ice', surface: '#a8c4d8', shade: '#48647e', atmo: '#cfe8ff', caps: true, marks: 3 },
];

function buildPlanets(rng) {
  const planets = [];
  const orbits = [1550, 2750, 4250, 5900, 7700];
  for (let i = 0; i < orbits.length; i++) {
    const surface = SURFACES[i] ?? SURFACES[0];
    const giant = surface.kind === 'gas';
    const radius = giant ? rng.range(190, 245) : rng.range(72, 125);
    const orbit = orbits[i] + rng.range(-140, 140);
    const marks = [];
    for (let m = 0; m < (surface.marks ?? 0); m++) {
      marks.push({ angle: rng.angle(), at: rng.range(0.2, 0.75), size: rng.range(0.12, 0.3), dark: rng.next() < 0.6 });
    }
    const bands = [];
    for (let b = 0; b < (surface.bands ?? 0); b++) {
      bands.push({ at: (b + 0.5) / (surface.bands ?? 1) * 2 - 1, alpha: rng.range(0.10, 0.26), dark: rng.next() < 0.5 });
    }
    planets.push({
      id: i,
      name: planetName(rng),
      kind: surface.kind,
      surface: surface.surface,
      shade: surface.shade,
      atmoColor: surface.atmo,
      caps: surface.caps === true,
      bands,
      marks,
      radius,
      atmo: radius * 1.5,
      orbit,
      angle: rng.angle(),
      speed: 0.0075 * Math.pow(1550 / orbit, 1.5), // slow Keplerian drift, inner planets quicker
    });
  }
  return planets;
}

/** A free position at a radius between lo and hi that keeps clear of every planet's orbit ring. */
function freeSpot(rng, planets, lo, hi, clearOrbit = 320, tries = 60) {
  for (let t = 0; t < tries; t++) {
    const r = rng.range(lo, hi);
    const a = rng.angle();
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    let ok = true;
    for (const p of planets) {
      const ringGap = Math.abs(Math.hypot(x, y) - p.orbit);
      if (ringGap < clearOrbit + p.radius || dist(x, y, 0, 0) < WORLD.starRadius + 700) ok = false;
      if (ok) {
        const px = Math.cos(p.angle) * p.orbit;
        const py = Math.sin(p.angle) * p.orbit;
        if (dist(x, y, px, py) < p.radius + 650) ok = false;
      }
      if (!ok) break;
    }
    if (ok) return { x, y };
  }
  // Falls back to a spot on a clear radius ray; deterministic and never empty.
  const r = lo + (hi - lo) * 0.5;
  return { x: Math.cos(rng.angle()) * r, y: Math.sin(rng.angle()) * r };
}

/** A position just off one planet's orbit ring, like a wreck drifting along its lane. */
function laneSpot(rng, planets, pick, offset = 620) {
  const p = planets[pick % planets.length];
  const side = rng.next() < 0.5 ? -1 : 1;
  const r = p.orbit + side * (p.radius + offset + rng.range(0, 260));
  const a = rng.angle();
  return { x: Math.cos(a) * r, y: Math.sin(a) * r };
}

function buildSites(rng, planets) {
  const sites = [];
  let id = 0;
  const push = (kind, name, x, y, extra = {}) => {
    sites.push({ id: id++, kind, name, x, y, known: false, scanned: false, progress: 0, ...extra });
  };

  // The five relay pylons, spaced around the system on widening radii.
  for (let i = 0; i < SITES.relays; i++) {
    const r = 2100 + i * ((8100 - 2100) / Math.max(1, SITES.relays - 1));
    const a = (i / SITES.relays) * Math.PI * 2 + rng.range(-0.5, 0.5);
    const spot = freeSpotAt(rng, planets, Math.cos(a) * r, Math.sin(a) * r);
    push(KIND_RELAY, `Relay ${i + 1}`, spot.x, spot.y, { up: false, relayIndex: i });
  }

  // Derelicts: two along planet lanes, four adrift in the deep.
  for (let i = 0; i < SITES.derelicts; i++) {
    const spot = i < 2 ? laneSpot(rng, planets, i, 540) : freeSpot(rng, planets, 1900, 8600);
    push(KIND_DERELICT, derelictName(rng, planets[i % planets.length].name), spot.x, spot.y);
  }

  // Anomalies: deep-space phenomena between the orbits.
  for (let i = 0; i < SITES.anomalies; i++) {
    const spot = freeSpot(rng, planets, 2100, 8900);
    push(KIND_ANOMALY, anomalyName(rng), spot.x, spot.y);
  }

  // Caches: supply stores hidden along the planet lanes.
  for (let i = 0; i < SITES.caches; i++) {
    const spot = laneSpot(rng, planets, i + 2, 430);
    push(KIND_CACHE, cacheName(rng, planets[(i + 2) % planets.length].name), spot.x, spot.y);
  }

  return sites;
}

/** Nudges a wanted spot to the nearest clear position on its ray, keeping determinism. */
function freeSpotAt(rng, planets, x, y) {
  const r = Math.hypot(x, y);
  const a = Math.atan2(y, x);
  for (let t = 0; t < 40; t++) {
    const rr = r + t * 120 * (t % 2 === 0 ? 1 : -1);
    if (rr < WORLD.starRadius + 700 || rr > WORLD.systemRadius) continue;
    const cx = Math.cos(a) * rr;
    const cy = Math.sin(a) * rr;
    let ok = true;
    for (const p of planets) {
      if (Math.abs(rr - p.orbit) < 300 + p.radius) ok = false;
    }
    if (ok) return { x: cx, y: cy };
  }
  return { x, y };
}

/**
 * The whole system for one seed: the star (with its dimming schedule left to the game),
 * the planets, and every site. `spawn` is where the Lark starts — off the inner planet,
 * pointing along its orbit.
 */
export function buildWorld(seed) {
  const rng = createRng(seed);
  const planets = buildPlanets(rng);
  const sites = buildSites(rng, planets);
  const inner = planets[0];
  const spawn = {
    x: Math.cos(inner.angle) * inner.orbit + inner.radius * 2.4,
    y: Math.sin(inner.angle) * inner.orbit + inner.radius * 2.4,
    angle: inner.angle + Math.PI / 2,
  };
  return {
    seed,
    star: { x: WORLD.starAt.x, y: WORLD.starAt.y },
    planets,
    sites,
    spawn,
  };
}

/** The planets' positions at simulation time `t` seconds (their slow orbits). */
export function planetPositions(world, t) {
  return world.planets.map((p) => {
    const a = p.angle + p.speed * t;
    return { x: Math.cos(a) * p.orbit, y: Math.sin(a) * p.orbit };
  });
}
