// Procedural naming: seeded syllables build planet, site and anomaly names so every
// seed names its own system. Fixed head words for the fixed cast (star, ship, gate).

const ONSET = ['V', 'Ker', 'Thal', 'Mor', 'Ash', 'Bel', 'Cor', 'Dra', 'Eri', 'Fen', 'Hal', 'Ith', 'Jor', 'Lor', 'Nym', 'Ora', 'Pyr', 'Quen', 'Rho', 'Sel', 'Tir', 'Ux', 'Vael', 'Wren', 'Xan', 'Yal', 'Zeph'];
const NUCLEUS = ['a', 'e', 'i', 'o', 'u', 'ae', 'ia', 'ou', 'ei'];
const CODA = ['', '', 'n', 'r', 's', 'th', 'l', 'm', 'x', 'rn', 'ss', 'ne'];

const DERELICT_HEAD = ['Wreck', 'Hulk', 'Bones', 'Coffin', 'Ghost', 'Relic'];
const DERELICT_TAIL = ['of the {name}', 'of the {name}', '{name}', '{name}', 'of the {name}'];
const ANOMALY_HEAD = ['Fold', 'Wisp', 'Knot', 'Lens', 'Shimmer', 'Rift'];
const CACHE_HEAD = ['Cache', 'Store', 'Cistern', 'Larder'];

export function planetName(rng) {
  return syllable(rng) + syllable(rng, true);
}

export function derelictName(rng, planet) {
  const head = rng.pick(DERELICT_HEAD);
  const shape = rng.pick(DERELICT_TAIL);
  return `${head} ${shape.replace('{name}', planet)}`;
}

export function anomalyName(rng) {
  return `${rng.pick(ANOMALY_HEAD)} ${rng.int(2, 98)}`;
}

export function cacheName(rng, planet) {
  return `${rng.pick(CACHE_HEAD)} near ${planet}`;
}

function syllable(rng, final = false) {
  const onset = rng.pick(ONSET);
  const nucleus = rng.pick(NUCLEUS);
  const coda = final ? rng.pick([...CODA, 'ra', 'lis', 'mir']) : rng.pick(CODA);
  return (onset + nucleus + coda).toLowerCase().replace(/^./, (c) => c.toUpperCase());
}

export function relayLabel(index) {
  return `Relay ${index + 1}`;
}
