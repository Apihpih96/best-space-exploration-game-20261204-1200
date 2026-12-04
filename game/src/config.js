// Every tunable of Starwane in one place: world scale, ship handling, fuel and hull
// economy, scan timings, storm and day cycles, and the palette the renderers share.

export const WORLD = {
  systemRadius: 9200,        // how far the outermost bodies sit from the star
  starAt: { x: 0, y: 0 },
  starRadius: 340,
  starRadiusEnd: 150,        // the star shrinks to this as Aster dims
  gravityStrength: 2.6e6,    // star pull: strength / dist^2 (clamped)
  planetGravityScale: 0.18,  // planets pull at a fraction of their "mass" share
  gravityMinDist: 260,       // clamp distance so wells never explode
  speedSoftCap: 760,         // drag above this speed bleeds velocity, not fuel
  speedDrag: 0.55,
};

export const SHIP = {
  radius: 15,
  turnRate: 3.6,             // rad/s
  thrust: 250,               // u/s^2
  brake: 170,
  maxFuel: 100,
  maxHull: 100,
  burnMain: 4.0,             // fuel/s at full thrust
  burnBrake: 2.6,
  startFuel: 90,
  startHull: 100,
};

export const SCOOP = {
  bandIn: 1.0,               // scoop band measured in planet atmo radii multiples
  bandOut: 1.45,
  rateRocky: 4.5,            // fuel/s while inside the band
  rateGiant: 11,
  hullCost: 1.1,             // hull/s of skimming (drag heating)
  shelterMult: 2.6,          // within atmo * this of a planet, storms cannot touch you
};

export const SCAN = {
  range: 300,
  siteSeconds: 1.7,          // scan hold for derelict / anomaly / cache
  relaySeconds: 2.6,         // activation hold for a relay
  relayFuel: 8,              // fuel spent to raise a relay
  cancelDist: 380,
};

export const SITES = {
  derelicts: 6,
  anomalies: 5,
  caches: 5,
  relays: 5,
  gateRadius: 260,           // fly this close to the star with all relays up to win
};

export const STORM = {
  firstAtSec: 70,
  minGapSec: 62,
  maxGapSec: 96,
  warnSec: 13,               // telegraph before the front leaves the star
  frontSeconds: 24,          // front travels from star to system edge in this time
  damage: 7,                 // hull/s while exposed
  push: 150,                 // u/s^2 outward shove while exposed
};

export const DAYS = {
  lengthSec: 80,
  count: 12,                 // Aster dies after this many days
};

export const REWARDS = {
  fuelCell: 24,
  hullPatch: 28,
  navChartSites: 3,          // a nav chart reveals this many nearby unknown sites
  dataDerelict: 45,
  dataAnomaly: 60,
  dataCache: 25,
};

// The palette: deep space blues with a warm dying star, one accent per site family.
export const PALETTE = {
  space: '#050810',
  nebula1: '#1b1035',
  nebula2: '#071a2e',
  starCore: '#ffd9a0',
  starMid: '#ff9d4d',
  starEdge: '#b03a1e',
  hull: '#cfd6e4',
  hullDark: '#5c6579',
  accent: '#6ee7ff',
  fuel: '#7dffb0',
  danger: '#ff5d5d',
  gold: '#ffd166',
  relay: '#c084fc',
  text: '#dfe8f4',
  dim: '#8a94a8',
  panel: 'rgba(8, 12, 22, 0.82)',
  panelEdge: 'rgba(110, 231, 255, 0.35)',
};
