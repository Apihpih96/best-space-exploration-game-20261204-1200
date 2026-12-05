// Starwane's conductor: it builds the Selene Drift from one seed, runs the survey loop —
// flight, scans, storms, the dying of Aster — and decides when the Lark is home or lost.
// Keyboard and mouse only. The query string carries the screenshot stager's parameters
// (?shot=<stage>&seed=<n>), which freeze a scripted run for the dossier's shots.

import { WORLD, SHIP, SCAN, SITES, STORM, DAYS, REWARDS, PALETTE } from './config.js';
import { buildWorld, planetPositions } from './world.js';
import { createRng } from './rng.js';
import { createShip, stepShip, shelterAt } from './physics.js';
import { createStorms, stepStorms, inFront } from './storm.js';
import { createStarfield, createNebulae, createCamera, stepCamera, drawScene } from './render.js';
import { drawSystemMap, mapPick } from './map.js';
import { bindHud, pushLog, syncHud, showEnd } from './ui.js';
import { applyStage } from './stage.js';
import { createAudio } from './audio.js';
import { dist } from './vec.js';

const canvas = document.getElementById('space');
const ctx = canvas.getContext('2d');
const audio = createAudio();
const hud = bindHud();

const query = new URLSearchParams(window.location.search);
const stageName = query.get('shot');
const seed = Number.parseInt(query.get('seed') ?? '1', 10) || 1;

/** A fresh survey: world, ship, weather, empty log, the title screen up. */
function newGame(seedValue) {
  const world = buildWorld(seedValue);
  const game = {
    seed: seedValue,
    world,
    ship: createShip(world.spawn.x, world.spawn.y, world.spawn.angle),
    positions: planetPositions(world, 0),
    stars: createStarfield(createRng(seedValue ^ 0x51ab3e)),
    nebulae: createNebulae(createRng(seedValue ^ 0x7f4ac2)),
    camera: createCamera(),
    storms: createStorms(),
    gapRng: createRng(seedValue ^ 0x9e3779b9),
    effects: [],
    phase: 'title',
    time: 0,
    dayTime: 0,
    day: 1,
    starDim: 0,
    data: 0,
    relaysUp: 0,
    scannedCount: 0,
    sitesTotal: world.sites.length,
    gateOpen: false,
    mapOpen: false,
    paused: false,
    frozen: false,
    stormWarning: false,
    stormWarnIn: 0,
    stormActive: false,
    scanTarget: null,
    waypoint: null,
    log: [],
    scanTickAt: 0,
    keys: {},
  };
  game.nextGap = () => game.gapRng.range(STORM.minGapSec, STORM.maxGapSec);
  return game;
}

let game = newGame(seed);
window.__starwaneNewGame = (s) => { game = newGame(s); window.__starwaneGame = game; };

// ---- input ----

const KEYMAP = {
  KeyW: 'thrust', ArrowUp: 'thrust',
  KeyS: 'brake', ArrowDown: 'brake',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
  Space: 'scan', KeyE: 'scan',
};

window.addEventListener('keydown', (e) => {
  if (e.code === 'Enter' && game.phase === 'title') {
    game.phase = 'play';
    audio.resume();
    audio.launch();
    pushLog(game, 'LAUNCH — the Lark clears dock at the inner world');
    pushLog(game, 'SURVEY ORDER — raise 5 relays, ride the gate home');
    return;
  }
  if (e.code === 'KeyR' && game.phase === 'end') {
    const nextSeed = (game.seed * 1103515245 + 12345) >>> 0;
    game = newGame(nextSeed);
    window.__starwaneGame = game;
    game.phase = 'play';
    audio.resume();
    audio.launch();
    pushLog(game, `NEW SURVEY — seed ${nextSeed}, the Drift rearranged`);
    return;
  }
  if (e.code === 'KeyM' && game.phase === 'play') {
    game.mapOpen = !game.mapOpen;
    return;
  }
  if (e.code === 'KeyP' && game.phase === 'play') {
    game.paused = !game.paused;
    return;
  }
  const key = KEYMAP[e.code];
  if (key) {
    game.keys[key] = true;
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
  }
});

window.addEventListener('keyup', (e) => {
  const key = KEYMAP[e.code];
  if (key) game.keys[key] = false;
});

canvas.addEventListener('click', (e) => {
  if (game.phase !== 'play' || !game.mapOpen) return;
  const rect = canvas.getBoundingClientRect();
  const sx = (e.clientX - rect.left) * (canvas.width / rect.width);
  const sy = (e.clientY - rect.top) * (canvas.height / rect.height);
  const pick = mapPick(game, sx, sy, canvas.width, canvas.height);
  game.waypoint = pick;
  audio.resume();
  if (pick.kind === 'point') audio.contact();
  if (pick.name) pushLog(game, `COURSE PLOTTED — ${pick.name}`);
});

function resize() {
  canvas.width = Math.floor(window.innerWidth * (window.devicePixelRatio || 1));
  canvas.height = Math.floor(window.innerHeight * (window.devicePixelRatio || 1));
}
window.addEventListener('resize', resize);
resize();

// ---- effects ----

function spawnRing(x, y, from, to, color, life = 0.9) {
  game.effects.push({ type: 'ring', x, y, from, to, color, age: 0, life });
}

function spawnSparks(x, y, color, n = 8, speed = 60) {
  for (let i = 0; i < n; i++) {
    game.effects.push({ type: 'spark', x, y, angle: (i / n) * Math.PI * 2 + game.time, from: 4, to: speed * (0.6 + (i % 3) * 0.3), color, age: 0, life: 0.7 });
  }
}

function stepEffects(dt) {
  for (const e of game.effects) e.age += dt;
  game.effects = game.effects.filter((e) => e.age < e.life);
}

// ---- discovery and scanning ----

/** The nearest site worth acting on inside scan range, or null. */
function findScanTarget() {
  let best = null;
  let bestD = SCAN.range;
  for (const s of game.world.sites) {
    const wanted = s.kind === 'relay' ? !s.up && game.ship.fuel >= SCAN.relayFuel : !s.scanned;
    if (!wanted) continue;
    const d = dist(game.ship.x, game.ship.y, s.x, s.y);
    if (d < bestD) { best = s; bestD = d; }
  }
  return best;
}

function stepDiscoveryAndScan(dt) {
  // First contact: anything unknown drifting into sensor range is named and logged.
  for (const s of game.world.sites) {
    if (s.known) continue;
    if (dist(game.ship.x, game.ship.y, s.x, s.y) < 1100) {
      s.known = true;
      spawnRing(s.x, s.y, 10, 90, PALETTE_ACCENT, 1.1);
      audio.contact();
      pushLog(game, `CONTACT — ${s.name}`);
    }
  }

  const target = findScanTarget();
  if (target !== game.scanTarget) {
    if (game.scanTarget) game.scanTarget.progress = Math.min(game.scanTarget.progress, 0.99);
    game.scanTarget = target;
  }
  const holding = (game.keys.scan === true) && target !== null && game.phase === 'play';
  if (target) {
    if (holding) {
      const seconds = target.kind === 'relay' ? SCAN.relaySeconds : SCAN.siteSeconds;
      target.progress = Math.min(1, target.progress + dt / seconds);
      if (game.time - game.scanTickAt > 0.34) {
        game.scanTickAt = game.time;
        audio.scanTick();
      }
      if (target.progress >= 1) completeScan(target);
    }
  }
}

function completeScan(site) {
  site.progress = 0;
  spawnRing(site.x, site.y, 6, 120, site.kind === 'relay' ? PALETTE_RELAY : PALETTE_FUEL, 1.2);
  audio.scanDone();
  if (site.kind === 'relay') {
    site.up = true;
    site.scanned = true;
    site.known = true;
    game.ship.fuel = Math.max(0, game.ship.fuel - SCAN.relayFuel);
    game.relaysUp++;
    game.scannedCount++;
    spawnRing(game.world.star.x, game.world.star.y, 100, 600, PALETTE_RELAY, 1.6);
    audio.relay();
    pushLog(game, `${site.name.toUpperCase()} STANDING — ${game.relaysUp} of ${SITES.relays}`, 'relay');
    if (game.relaysUp === SITES.relays) openGate();
    return;
  }
  site.scanned = true;
  game.scannedCount++;
  if (site.kind === 'derelict') {
    game.data += REWARDS.dataDerelict;
    game.ship.hull = Math.min(SHIP.maxHull, game.ship.hull + Math.round(REWARDS.hullPatch * 0.7));
    plotNavChart(site);
    pushLog(game, `SURVEYED — ${site.name}: parts salvaged, hull patched`, '');
  } else if (site.kind === 'anomaly') {
    game.data += REWARDS.dataAnomaly;
    plotNavChart(site);
    pushLog(game, `SURVEYED — ${site.name}: ${Math.round(REWARDS.dataAnomaly)} data banked`, 'good');
  } else if (site.kind === 'cache') {
    game.ship.fuel = Math.min(SHIP.maxFuel, game.ship.fuel + REWARDS.fuelCell);
    game.data += REWARDS.dataCache;
    pushLog(game, `SALVAGED — ${site.name}: fuel cell +${REWARDS.fuelCell}`, 'find');
  }
}

/** A nav chart: the nearest unlogged sites are plotted on the map at once. */
function plotNavChart(site) {
  const unknown = game.world.sites
    .filter((s) => !s.known && !s.scanned)
    .sort((a, b) => dist(site.x, site.y, a.x, a.y) - dist(site.x, site.y, b.x, b.y))
    .slice(0, REWARDS.navChartSites);
  for (const s of unknown) {
    s.known = true;
    spawnRing(s.x, s.y, 4, 40, PALETTE_ACCENT, 1.4);
  }
  if (unknown.length > 0) {
    pushLog(game, `NAV CHART — ${unknown.length} contacts plotted`, 'good');
  }
}

function openGate() {
  game.gateOpen = true;
  audio.gate();
  spawnRing(game.world.star.x, game.world.star.y, WORLD.starRadius, 1400, PALETTE_GOLD, 2.2);
  pushLog(game, 'ALL RELAYS STANDING — JUMP GATE OPEN AT ASTER', 'gold');
}

// ---- the survey loop ----

function stepGame(dt) {
  game.time += dt;

  // Day cycle and Aster's dying light.
  game.dayTime += dt;
  if (game.dayTime >= DAYS.lengthSec) {
    game.dayTime -= DAYS.lengthSec;
    game.day++;
    if (game.day <= DAYS.count) {
      pushLog(game, `DAY ${game.day} — Aster's light fades`, 'warn');
      audio.warn();
    }
  }
  game.starDim = Math.min(1, ((game.day - 1) + game.dayTime / DAYS.lengthSec) / DAYS.count);

  // Planets and flight.
  game.positions = planetPositions(game.world, game.time);
  const control = {
    turn: (game.keys.right ? 1 : 0) - (game.keys.left ? 1 : 0),
    thrust: game.keys.thrust === true,
    brake: game.keys.brake === true,
  };
  const before = { hull: game.ship.hull };
  const { scoop } = stepShip(game.world, game.ship, game.positions, control, dt);
  if (game.ship.hull < before.hull - 3 && game.ship.hitFlash > 0.45) {
    audio.crash();
    spawnSparks(game.ship.x, game.ship.y, PALETTE_DANGER);
  }
  if (scoop && game.ship.scooping !== null && Math.random() < 0.1) {
    spawnSparks(game.ship.x, game.ship.y, PALETTE_FUEL, 3, 30);
  }

  // Stormfronts: telegraph, sweep, shelter, damage, push.
  const event = stepStorms(game.storms, game.time, dt, WORLD.starRadius, game.nextGap);
  if (event === 'warn') {
    game.stormWarning = true;
    game.stormWarnIn = STORM.warnSec;
    audio.warn();
    pushLog(game, 'WARNING — stormfront building in Aster', 'warn');
  }
  if (event === 'arrive') {
    game.stormWarning = false;
    game.stormActive = true;
    audio.rumble(true);
    pushLog(game, 'STORMFRONT SWEEPING THE DRIFT', 'warn');
  }
  if (event === 'pass') {
    game.stormActive = false;
    audio.rumble(false);
    pushLog(game, 'STORMFRONT PASSED', '');
  }
  if (game.stormWarning) game.stormWarnIn = Math.max(0, game.stormWarnIn - dt);
  if (game.stormActive) {
    const shelter = shelterAt(game.world, game.positions, game.ship.x, game.ship.y);
    if (!shelter && inFront(game.storms, game.time, WORLD.starRadius, game.ship.x, game.ship.y, game.world.star)) {
      game.ship.hull = Math.max(0, game.ship.hull - STORM.damage * dt);
      const d = dist(game.ship.x, game.ship.y, game.world.star.x, game.world.star.y) || 1;
      game.ship.vx += ((game.ship.x - game.world.star.x) / d) * STORM.push * dt;
      game.ship.vy += ((game.ship.y - game.world.star.y) / d) * STORM.push * dt;
      if (Math.random() < 0.2) spawnSparks(game.ship.x, game.ship.y, PALETTE_DANGER, 3, 40);
    }
  }

  stepDiscoveryAndScan(dt);
  stepEffects(dt);

  // Course complete.
  if (game.waypoint && dist(game.ship.x, game.ship.y, game.waypoint.x, game.waypoint.y) < 220) {
    pushLog(game, `COURSE COMPLETE — ${game.waypoint.name ?? 'mark'}`, 'good');
    game.waypoint = null;
  }

  // Endings: the gate, a cracked hull, a dry tank, a dead star.
  if (game.gateOpen && dist(game.ship.x, game.ship.y, game.world.star.x, game.world.star.y) < SITES.gateRadius) {
    endGame('home');
  } else if (game.ship.hull <= 0) {
    endGame('hull');
  } else if (game.ship.adriftFor > 6) {
    endGame('adrift');
  } else if (game.day > DAYS.count) {
    endGame('aster');
  }
}

function endGame(outcome) {
  game.phase = 'end';
  game.stormActive = false;
  audio.rumble(false);
  if (outcome === 'home') audio.win();
  else audio.lose();
  showEnd(game, outcome);
}

// ---- frame ----

let last = performance.now();
let acc = 0;
const STEP = 1 / 60;

function frame(now) {
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.1) dt = 0.1;
  if (game.phase === 'play' && !game.paused && !game.frozen) {
    acc += dt;
    while (acc >= STEP) {
      stepGame(STEP);
      acc -= STEP;
      if (game.phase !== 'play') break;
    }
  } else if (game.phase !== 'play') {
    game.time += dt * 0.2; // the title and end screens keep the sky barely breathing
  }

  const view = { width: canvas.width, height: canvas.height };
  if (game.phase === 'title') {
    // The camera drifts near Aster while the brief is on screen.
    const a = game.time * 0.05;
    game.camera.x = Math.cos(a) * 900;
    game.camera.y = Math.sin(a) * 900;
    game.camera.zoom = 0.9;
    game.positions = planetPositions(game.world, game.time);
  } else {
    stepCamera(game.camera, game, game.phase === 'end' ? dt : Math.min(dt, 0.05), view.width, view.height);
  }
  drawScene(ctx, game, view);
  if (game.mapOpen && game.phase === 'play') drawSystemMap(ctx, game, view.width, view.height);
  syncHud(game);

  if (stageName && !window.__starwaneStageReady) {
    window.__starwaneStageReady = true;
    if (stageName !== 'title') {
      game.frozen = true;
      applyStage(game, stageName, audio);
      game.camera.x = game.ship.x;
      game.camera.y = game.ship.y;
      game.camera.zoom = 1;
    }
  }
  window.__starwaneReady = true;
  requestAnimationFrame(frame);
}

window.__starwaneGame = game;
requestAnimationFrame(frame);

// The accent colours the step code paints with.
const PALETTE_ACCENT = PALETTE.accent;
const PALETTE_FUEL = PALETTE.fuel;
const PALETTE_RELAY = PALETTE.relay;
const PALETTE_GOLD = PALETTE.gold;
const PALETTE_DANGER = PALETTE.danger;
