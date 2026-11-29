// Tumbleyard world state: the list of bodies, the ground, spawning and
// removing parts, and the three challenges that give free play a goal.
// The world is plain data; the physics engine steps it, the renderer draws it.

import { makeBody } from './physics.js';
import { MATERIALS } from './materials.js';

export const WORLD_WIDTH = 1280;
export const WORLD_HEIGHT = 800;
export const GROUND_Y = 724;

let nextBodyId = 1;

export function createWorld() {
  nextBodyId = 1;
  const world = {
    width: WORLD_WIDTH,
    height: WORLD_HEIGHT,
    gravity: 980,
    paused: false,
    bodies: [],
    particles: [],
    drag: null,
    challengeId: 'topple',
    challenge: null,
    stats: { spawned: 0, removed: 0, hardestHit: 0, toppled: 0 },
    time: 0,
    message: '',
    messageTimer: 0,
  };
  addGround(world);
  setChallenge(world, 'topple');
  return world;
}

function addGround(world) {
  const groundMaterial = MATERIALS.stone;
  const ground = makeBody({
    id: nextBodyId++,
    kind: 'box',
    x: WORLD_WIDTH / 2,
    y: GROUND_Y + 38,
    width: WORLD_WIDTH + 80,
    height: 76,
    angle: 0,
    static: true,
    material: 'stone',
    density: groundMaterial.density,
    restitution: groundMaterial.restitution,
    friction: groundMaterial.friction,
  });
  ground.ground = true;
  world.bodies.push(ground);
  const leftWall = makeBody({
    id: nextBodyId++,
    kind: 'box',
    x: -30,
    y: WORLD_HEIGHT / 2,
    width: 60,
    height: WORLD_HEIGHT * 2,
    static: true,
    material: 'stone',
    density: 1,
    restitution: 0.1,
    friction: 0.5,
  });
  leftWall.ground = true;
  world.bodies.push(leftWall);
  const rightWall = makeBody({
    id: nextBodyId++,
    kind: 'box',
    x: WORLD_WIDTH + 30,
    y: WORLD_HEIGHT / 2,
    width: 60,
    height: WORLD_HEIGHT * 2,
    static: true,
    material: 'stone',
    density: 1,
    restitution: 0.1,
    friction: 0.5,
  });
  rightWall.ground = true;
  world.bodies.push(rightWall);
}

export function spawnBody(world, spec) {
  const material = MATERIALS[spec.material];
  const body = makeBody({
    id: nextBodyId++,
    kind: spec.kind,
    x: spec.x,
    y: spec.y,
    angle: spec.angle || 0,
    radius: spec.radius,
    width: spec.width,
    height: spec.height,
    static: Boolean(spec.static),
    pinned: Boolean(spec.static),
    material: spec.material,
    density: material.density,
    restitution: material.restitution,
    friction: material.friction,
  });
  if (spec.kind === 'circle' && spec.material === 'star') body.isStar = true;
  world.bodies.push(body);
  world.stats.spawned += 1;
  return body;
}

export function removeBody(world, body) {
  const index = world.bodies.indexOf(body);
  if (index >= 0) {
    world.bodies.splice(index, 1);
    world.stats.removed += 1;
    burst(world, body.x, body.y, 14, '#cbb98a');
    // The removed part may have been holding others up: wake the whole yard
    // so nothing hangs in the air asleep.
    for (const other of world.bodies) {
      if (!other.static) {
        other.asleep = false;
        other.sleepTimer = 0;
      }
    }
  }
}

export function clearParts(world) {
  world.bodies = world.bodies.filter((body) => body.ground);
  world.particles = [];
  world.drag = null;
  world.stats.spawned = 0;
  world.stats.removed = 0;
  world.stats.toppled = 0;
  world.stats.hardestHit = 0;
  if (world.challenge) world.challenge.progress = 0;
  if (world.challenge) world.challenge.done = false;
}

// Small dust / spark particles, purely visual.
export function burst(world, x, y, count, colour) {
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + world.time;
    const speed = 60 + ((i * 37) % 140);
    world.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 60,
      life: 0.5 + ((i * 13) % 10) / 30,
      age: 0,
      colour,
      size: 2 + ((i * 7) % 4),
    });
  }
}

export function updateParticles(world, dt) {
  for (const particle of world.particles) {
    particle.age += dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vy += 500 * dt;
  }
  world.particles = world.particles.filter((p) => p.age < p.life);
}

// ---- Challenges: a goal beyond free play. Each one watches the world and
// reports progress from 0 to 1; reaching 1 shows the win banner. ----

export const CHALLENGES = [
  {
    id: 'topple',
    title: 'Topple the Tower',
    goal: 'Knock the golden star off the top of the tower.',
    hint: 'Fling balls at it, or pull a block out from the base.',
  },
  {
    id: 'bridge',
    title: 'Bridge the Gap',
    goal: 'Get the wheel up onto the high platform on the right.',
    hint: 'The wall is sheer: build a ramp of planks and pin it, then roll the wheel up.',
  },
  {
    id: 'star',
    title: 'Star Drop',
    goal: 'Drop the star into the glowing goal ring.',
    hint: 'Build a ramp, or knock the star loose and let it roll home.',
  },
];

export function setChallenge(world, challengeId) {
  const definition = CHALLENGES.find((c) => c.id === challengeId) || CHALLENGES[0];
  world.challengeId = definition.id;
  world.challenge = {
    id: definition.id,
    title: definition.title,
    goal: definition.goal,
    hint: definition.hint,
    progress: 0,
    done: false,
    starStartY: 0,
    starStartX: 0,
  };
}

// Called every frame: measure how close the current challenge is to done.
export function updateChallenge(world) {
  const challenge = world.challenge;
  if (!challenge || challenge.done) return;
  if (challenge.id === 'topple') {
    const star = world.bodies.find((b) => b.isStar);
    if (!star) return;
    if (challenge.starStartY === 0) {
      challenge.starStartY = star.y;
      challenge.starStartX = star.x;
    }
    const fallen = Math.max(0, star.y - challenge.starStartY);
    const drifted = Math.abs(star.x - challenge.starStartX);
    challenge.progress = Math.min(1, Math.max(fallen / 260, drifted / 220));
    if (challenge.progress >= 1) finishChallenge(world, 'Tower toppled! The star is down.');
  } else if (challenge.id === 'bridge') {
    const wheel = world.bodies.find((b) => b.isWheel);
    if (!wheel) return;
    const startX = challenge.starStartX || 330;
    challenge.starStartX = startX;
    challenge.progress = Math.min(1, Math.max(0, (wheel.x - startX) / 620));
    if (wheel.x > 980 && wheel.y < GROUND_Y - 10 && Math.abs(wheel.vy) < 120) {
      challenge.progress = 1;
      finishChallenge(world, 'Bridge crossed! The wheel made it over.');
    }
  } else if (challenge.id === 'star') {
    const star = world.bodies.find((b) => b.isStar);
    if (!star) return;
    const goal = { x: 1050, y: GROUND_Y - 46 };
    const distance = Math.hypot(star.x - goal.x, star.y - goal.y);
    challenge.progress = Math.min(1, Math.max(0, 1 - distance / 700));
    if (distance < 70) {
      challenge.progress = 1;
      finishChallenge(world, 'Star home! Right in the goal ring.');
    }
  }
}

function finishChallenge(world, message) {
  world.challenge.done = true;
  world.challenge.progress = 1;
  world.message = message;
  world.messageTimer = 4;
  burst(world, WORLD_WIDTH / 2, 300, 60, '#ffd94a');
}

export function showMessage(world, message, seconds) {
  world.message = message;
  world.messageTimer = seconds || 2.5;
}
