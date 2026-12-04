// A tiny seeded PRNG (mulberry32) so the whole star system is reproducible from one
// integer: the same seed builds the same worlds, which the screenshot stager relies on.

export function createRng(seed) {
  let a = seed >>> 0;
  const next = () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    range(lo, hi) { return lo + next() * (hi - lo); },
    int(lo, hi) { return Math.floor(rangeOf(next, lo, hi + 1)); },
    pick(list) { return list[Math.floor(next() * list.length)]; },
    angle() { return next() * Math.PI * 2; },
  };
}

function rangeOf(next, lo, hi) {
  return lo + next() * (hi - lo);
}
