// Seeded random numbers for Tumbleyard.
// Every random choice in the game comes from here, so a scene built from a
// seed plays back exactly the same way every time it loads.
export function mulberry32(seed) {
  let state = seed >>> 0;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

// Pick a number in [min, max) from a seeded stream.
export function randomRange(random, min, max) {
  return min + random() * (max - min);
}

// Pick one item from an array using a seeded stream.
export function randomPick(random, items) {
  return items[Math.floor(random() * items.length)];
}
