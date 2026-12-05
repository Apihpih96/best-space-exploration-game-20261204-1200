// The screenshot stager: a named stage drops the survey into a scripted mid-run state so a
// screenshot shows the game as it is actually played — real code, real render, a deterministic
// arrangement set from the world seed. Driven by query parameters (?shot=<stage>&seed=<n>),
// the same way the kit's starter stages its shots.

import { SHIP, SCAN, SITES } from './config.js';
import { pushLog } from './ui.js';

export const STAGES = ['title', 'flight', 'map', 'discovery'];

/**
 * Applies one stage to a game that was just built and is still on its title screen.
 * Returns true when a stage was applied; the caller then pauses and flags readiness.
 */
export function applyStage(game, name, audio) {
  if (name === 'title' || !STAGES.includes(name)) return name === 'title';

  game.phase = 'play';
  const ship = game.ship;

  if (name === 'flight') {
    // Cruising off the second planet with a skim band in reach and two relays standing.
    const gas = game.world.planets.find((p) => p.kind === 'gas');
    const pos = game.positions[gas.id];
    ship.x = pos.x - gas.radius * 1.7;
    ship.y = pos.y + gas.radius * 1.25;
    ship.angle = Math.PI * 0.78;
    ship.vx = Math.cos(ship.angle) * 210;
    ship.vy = Math.sin(ship.angle) * 210;
    ship.thrusting = true; // the drive plume is part of the story this shot tells
    ship.fuel = 63;
    ship.hull = 81;
    ship.scooping = gas.id;
    game.data = 130;
    game.relaysUp = 2;
    game.day = 4;
    game.time = 4 * 60 + 26;
    markUpTo(game, 2);
    game.world.sites.filter((s) => s.kind === 'relay').slice(0, 2).forEach((s) => { s.up = true; s.scanned = true; s.known = true; });
    game.log.length = 0;
    pushLog(game, 'CONTACT — Fold 41 plotted by nav chart', '');
    pushLog(game, `SCOOPING ${gas.name.toUpperCase()} — FUEL ↑`, 'find');
    pushLog(game, 'SURVEYED — Bones of the Thalra', '');
    pushLog(game, 'RELAY 2 STANDING', 'relay');
    pushLog(game, 'STORMFRONT PASSED — hull 84', 'warn');
    game.storms.nextAt = game.time + 34;
  }

  if (name === 'map') {
    // The chart, open over the same run: most of the system plotted.
    applyStage(game, 'flight', audio);
    game.mapOpen = true;
    game.storms.nextAt = game.time + 60;
    game.world.sites.slice(0, 6).forEach((s) => { s.known = true; });
    const far = game.world.sites.find((s) => s.kind === 'relay' && !s.up);
    if (far) { far.known = true; game.waypoint = { kind: 'relay', name: far.name, x: far.x, y: far.y }; }
  }

  if (name === 'discovery') {
    // A first contact: the scan ring closing on a derelict nobody has logged.
    const target = game.world.sites.find((s) => s.kind === 'derelict');
    ship.x = target.x + SCAN.range * 0.45;
    ship.y = target.y - SCAN.range * 0.4;
    ship.angle = Math.atan2(target.y - ship.y, target.x - ship.x);
    ship.vx = 40;
    ship.vy = -30;
    ship.fuel = 88;
    ship.hull = 100;
    game.data = 45;
    game.relaysUp = 1;
    game.day = 2;
    game.time = 2 * 60 + 12;
    target.known = true;
    game.scanTarget = target;
    target.progress = 0.62;
    game.storms.nextAt = game.time + 45;
    game.log.length = 0;
    pushLog(game, 'RELAY 1 STANDING', 'relay');
    pushLog(game, `CONTACT — ${target.name.toUpperCase()}`, '');
    game.stormWarning = true;
    game.stormWarnIn = 9;
  }

  if (audio) audio.rumble(false);
  return true;
}

/** Marks the first `n` non-relay sites scanned, as a part-flown run would be. */
function markUpTo(game, n) {
  let done = 0;
  for (const s of game.world.sites) {
    if (s.kind === 'relay' || done >= n) continue;
    s.known = true;
    s.scanned = true;
    s.progress = 1;
    done++;
  }
  game.scannedCount = done + 2;
}
