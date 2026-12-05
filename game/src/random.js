// A small seeded random generator (splitmix32): the same seed deals the same star map,
// the same asteroids and the same resource nodes, which is what makes the screenshot
// scenes repeatable. Nothing here reads Math.random, so a seeded run is fully fixed.

export function createRandom(seed) {
  let state = (seed | 0) >>> 0;
  return function random() {
    state = (state + 0x9e3779b9) >>> 0;
    let z = state;
    z = Math.imul(z ^ (z >>> 16), 0x21f0aaad);
    z = Math.imul(z ^ (z >>> 15), 0x735a2d97);
    z = (z ^ (z >>> 15)) >>> 0;
    return z / 4294967296;
  };
}

/** A whole number in [min, max) from a seeded stream. */
export function randomInt(random, min, max) {
  return min + Math.floor(random() * (max - min));
}

/** One item picked from an array by a seeded stream. */
export function randomPick(random, items) {
  return items[Math.floor(random() * items.length)];
}
