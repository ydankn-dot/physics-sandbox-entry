// Tumbleyard preset scenes: the starting builds a player gets, and the
// staged scenes the screenshots are taken from. Every scene is built from a
// seed, so the same scene name always builds the same yard.

import { spawnBody, GROUND_Y, WORLD_WIDTH } from './world.js';
import { mulberry32, randomRange } from './rng.js';

function box(world, x, y, width, height, material, angle) {
  return spawnBody(world, {
    kind: 'box',
    x,
    y,
    width,
    height,
    angle: angle || 0,
    material: material || 'wood',
  });
}

function ball(world, x, y, radius, material) {
  return spawnBody(world, {
    kind: 'circle',
    x,
    y,
    radius,
    material: material || 'rubber',
  });
}

// A tower of beams with a golden star on top: the Topple challenge.
// One column of wide beams, alternating wide and narrow so the tower steps
// in as it rises: every beam sits flat on the full face below it, so the
// tower stands until something knocks it.
export function buildTower(world, seed) {
  const random = mulberry32(seed);
  const centreX = 640;
  let topY = GROUND_Y;
  for (let level = 0; level < 6; level++) {
    const jitter = randomRange(random, -1.5, 1.5);
    const width = level % 2 === 0 ? 184 : 128;
    const height = level % 2 === 0 ? 40 : 46;
    const y = topY - height / 2 - 2;
    box(world, centreX + jitter, y, width, height, 'wood');
    topY = y - height / 2;
  }
  {
    // Spare metal blocks resting on the ground, well clear of the tower.
    box(world, centreX - 172, GROUND_Y - 24, 60, 46, 'metal');
    box(world, centreX + 172, GROUND_Y - 24, 60, 46, 'metal');
  }
  // Cap beam and the star.
  const capY = topY - 11 - 2;
  box(world, centreX, capY, 240, 22, 'wood');
  const star = ball(world, centreX, capY - 11 - 2 - 26, 26, 'star');
  star.isStar = true;
  // A few loose balls waiting to be flung.
  ball(world, 180, GROUND_Y - 26, 26, 'rubber');
  ball(world, 250, GROUND_Y - 26, 20, 'rubber');
  ball(world, 1080, GROUND_Y - 26, 26, 'rubber');
  return world;
}

// A high stone platform on the right and a wheel on the left: the Bridge
// challenge. The wheel cannot climb the platform's sheer wall, so the
// player builds a ramp of planks up to it. A launch ramp gives the wheel
// speed; a starter ramp shows the idea, held up by a fixed pin.
export function buildBridge(world, seed) {
  const random = mulberry32(seed);
  void random;
  // Far platform: its top is 120 above the ground.
  spawnBody(world, {
    kind: 'box', x: 1060, y: GROUND_Y - 60, width: 220, height: 120,
    static: true, material: 'stone',
  });
  // Launch ramp on the left, sloping down to the right to build speed.
  const ramp = box(world, 300, GROUND_Y - 60, 260, 24, 'wood', 0.42);
  ramp.static = true;
  ramp.invMass = 0;
  ramp.invInertia = 0;
  // Starter ramp: one plank climbing from the ground to the platform top.
  box(world, 875, GROUND_Y - 90, 300, 20, 'wood', -0.54);
  // A fixed pin under the starter ramp's middle, holding it up: the ramp's
  // underside passes just above this point.
  spawnBody(world, {
    kind: 'circle', x: 875, y: GROUND_Y - 66, radius: 14,
    static: true, material: 'metal',
  });
  // The wheel that has to climb up.
  const wheel = ball(world, 220, GROUND_Y - 130, 34, 'metal');
  wheel.isWheel = true;
  // Spare planks stacked at the side.
  box(world, 150, GROUND_Y - 12, 180, 20, 'wood');
  box(world, 150, GROUND_Y - 34, 180, 20, 'wood');
  ball(world, 1100, GROUND_Y - 140, 24, 'rubber');
  return world;
}

// A star perched on a ledge, a goal ring on the ground: the Star challenge.
export function buildStarDrop(world, seed) {
  const random = mulberry32(seed);
  void random;
  // Ledge holding the star.
  spawnBody(world, {
    kind: 'box', x: 300, y: 420, width: 220, height: 24,
    static: true, material: 'stone',
  });
  spawnBody(world, {
    kind: 'box', x: 210, y: 520, width: 40, height: 200,
    static: true, material: 'stone',
  });
  const star = ball(world, 300, 380, 26, 'star');
  star.isStar = true;
  // Dominoes of crates leading toward the ledge.
  for (let i = 0; i < 5; i++) {
    box(world, 560 + i * 70, GROUND_Y - 46, 34, 92, 'wood', 0);
  }
  // A heavy metal ball perched on crates beside the ledge: knock the crates
  // and it rolls into the ledge.
  box(world, 760, GROUND_Y - 24, 92, 46, 'wood');
  box(world, 760, GROUND_Y - 70, 92, 46, 'wood');
  ball(world, 760, GROUND_Y - 140, 40, 'metal');
  ball(world, 950, GROUND_Y - 26, 26, 'rubber');
  ball(world, 1020, GROUND_Y - 26, 20, 'rubber');
  return world;
}

// A long domino run of crates and planks, mid-topple.
export function buildDomino(world, seed) {
  const random = mulberry32(seed);
  let x = 180;
  for (let i = 0; i < 11; i++) {
    // Tall, heavy dominoes: the first three lean well past the tipping point
    // (a 34 by 120 box balances on its corner at 0.28 rad), so the run
    // starts on its own, and each fall carries enough momentum to push the
    // next one past its own tipping point.
    const tilt = i === 0 ? 0.55 : i === 1 ? 0.5 : i === 2 ? 0.45 : 0;
    box(world, x, GROUND_Y - 60, 34, 120, 'metal', tilt);
    // Spacing 68: a falling domino's top corner reaches 62 px from its
    // centre, and the next domino's face is 51 px away, so each fall lands
    // on the next one instead of stopping short of it.
    x += 68 + randomRange(random, -2, 2);
  }
  // A ball rolling into the row, to knock the first domino with real momentum.
  const pusher = ball(world, 90, GROUND_Y - 120, 30, 'rubber');
  pusher.vx = 600;
  // A plank seesaw at the end with balls on it.
  const seesaw = box(world, 1080, GROUND_Y - 90, 260, 18, 'wood', 0.22);
  void seesaw;
  spawnBody(world, {
    kind: 'circle', x: 1080, y: GROUND_Y - 40, radius: 16,
    static: true, material: 'metal',
  });
  ball(world, 1000, GROUND_Y - 130, 24, 'rubber');
  ball(world, 1180, GROUND_Y - 200, 24, 'rubber');
  return world;
}

// A busy free-play yard: tower, ramp, balls, planks and a wheel.
export function buildPlayground(world, seed) {
  const random = mulberry32(seed);
  buildTower(world, seed + 11);
  // A ramp with a wheel rolling down it toward the tower.
  const ramp = box(world, 220, GROUND_Y - 120, 300, 24, 'wood', 0.38);
  ramp.static = true;
  ramp.invMass = 0;
  ramp.invInertia = 0;
  const wheel = ball(world, 140, GROUND_Y - 210, 34, 'metal');
  wheel.isWheel = true;
  // Scattered balls and planks.
  for (let i = 0; i < 5; i++) {
    ball(world, 900 + randomRange(random, -40, 40), GROUND_Y - 60 - i * 55, 22, 'rubber');
  }
  box(world, 1000, GROUND_Y - 12, 220, 20, 'wood', 0.06);
  box(world, 1010, GROUND_Y - 34, 200, 20, 'wood', -0.05);
  box(world, 460, GROUND_Y - 60, 60, 120, 'stone');
  const star = ball(world, 460, GROUND_Y - 150, 24, 'star');
  star.isStar = true;
  return world;
}

// The tower with a wrecking ball already on its way in: the cover shot
// catches the tower mid-collapse, beams tilting and the star coming down.
export function buildCollapse(world, seed) {
  buildTower(world, seed);
  const wrecker = ball(world, 200, 560, 30, 'metal');
  wrecker.vx = 900;
  wrecker.vy = -40;
  return world;
}

export const SCENES = {
  tower: buildTower,
  bridge: buildBridge,
  star: buildStarDrop,
  domino: buildDomino,
  playground: buildPlayground,
  collapse: buildCollapse,
};

export function buildScene(world, sceneName, seed) {
  const builder = SCENES[sceneName] || buildPlayground;
  return builder(world, seed);
}
