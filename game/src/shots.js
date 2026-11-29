// Tumbleyard screenshot scenes: when the page opens with ?scene=<name>,
// the game builds that scene from its seed and runs the physics forward a
// fixed number of steps before the first paint, so the screenshot always
// shows the same moment: a tower mid-collapse, a bridge under load, a
// domino run mid-topple, or a busy sandbox. The same code runs the game
// interactively; the query only picks the starting build and the warm-up.

import { buildScene } from './scenes.js';
import { stepWorld, FIXED_DT } from './physics.js';
import { clearParts } from './world.js';

// How many fixed steps each scene runs before its screenshot moment.
export const SHOT_WARMUP = {
  tower: 150,
  bridge: 240,
  star: 90,
  domino: 130,
  playground: 200,
  collapse: 120,
};

// Read ?scene= and ?seed= from the page URL. Defaults: playground, seed 7.
export function readShotQuery() {
  const params = new URLSearchParams(window.location.search);
  return {
    scene: params.get('scene') || 'playground',
    seed: Number.parseInt(params.get('seed') || '7', 10) || 7,
  };
}

// Build the scene and warm it up. Returns the scene name used.
export function applyShotScene(world, sceneName, seed) {
  clearParts(world);
  buildScene(world, sceneName, seed);
  const steps = SHOT_WARMUP[sceneName] || 120;
  for (let i = 0; i < steps; i++) {
    stepWorld(world, FIXED_DT);
    world.time += FIXED_DT;
  }
  return sceneName;
}
