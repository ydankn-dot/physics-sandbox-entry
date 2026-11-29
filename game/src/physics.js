// Tumbleyard physics engine: circles and rotated boxes under gravity.
// A small impulse solver, written for this game: fixed-step semi-implicit
// Euler integration, SAT collision tests, sequential impulses with Coulomb
// friction and positional correction. No libraries, no network, no clock:
// step() advances the world by exactly dt every call, so the same inputs
// always give the same world.

export const FIXED_DT = 1 / 120;

export function makeBody(options) {
  const body = {
    id: options.id,
    kind: options.kind, // 'circle' | 'box'
    x: options.x,
    y: options.y,
    vx: 0,
    vy: 0,
    angle: options.angle || 0,
    angularVelocity: 0,
    static: Boolean(options.static),
    material: options.material || 'wood',
    density: options.density,
    restitution: options.restitution,
    friction: options.friction,
    // circle
    radius: options.radius || 0,
    // box
    width: options.width || 0,
    height: options.height || 0,
    // bookkeeping
    age: 0,
    sleepTimer: 0,
    asleep: false,
    maxImpact: 0,
    pinned: Boolean(options.pinned),
  };
  if (body.kind === 'circle') {
    body.mass = body.static ? 0 : body.density * Math.PI * body.radius * body.radius / 1000;
  } else {
    body.mass = body.static ? 0 : body.density * body.width * body.height / 1000;
  }
  body.invMass = body.mass > 0 ? 1 / body.mass : 0;
  if (body.kind === 'circle') {
    body.inertia = body.static ? 0 : 0.5 * body.mass * body.radius * body.radius;
  } else {
    body.inertia = body.static ? 0 : (body.mass * (body.width * body.width + body.height * body.height)) / 12;
  }
  body.invInertia = body.inertia > 0 ? 1 / body.inertia : 0;
  return body;
}

// Corners of a rotated box, in world space.
export function boxCorners(body) {
  const cos = Math.cos(body.angle);
  const sin = Math.sin(body.angle);
  const hw = body.width / 2;
  const hh = body.height / 2;
  const local = [
    [-hw, -hh],
    [hw, -hh],
    [hw, hh],
    [-hw, hh],
  ];
  return local.map(([lx, ly]) => ({
    x: body.x + lx * cos - ly * sin,
    y: body.y + lx * sin + ly * cos,
  }));
}

// Axes of a box (its two edge normals).
function boxAxes(body) {
  const cos = Math.cos(body.angle);
  const sin = Math.sin(body.angle);
  return [
    { x: cos, y: sin },
    { x: -sin, y: cos },
  ];
}

function projectOnto(points, axis) {
  let min = Infinity;
  let max = -Infinity;
  for (const p of points) {
    const value = p.x * axis.x + p.y * axis.y;
    if (value < min) min = value;
    if (value > max) max = value;
  }
  return { min, max };
}

function overlapOnAxis(aPoints, bPoints, axis) {
  const a = projectOnto(aPoints, axis);
  const b = projectOnto(bPoints, axis);
  return Math.min(a.max, b.max) - Math.max(a.min, b.min);
}

// Closest point on a box to a point, in world space.
function closestPointOnBox(body, px, py) {
  const cos = Math.cos(-body.angle);
  const sin = Math.sin(-body.angle);
  const dx = px - body.x;
  const dy = py - body.y;
  const lx = dx * cos - dy * sin;
  const ly = dx * sin + dy * cos;
  const cx = Math.max(-body.width / 2, Math.min(body.width / 2, lx));
  const cy = Math.max(-body.height / 2, Math.min(body.height / 2, ly));
  const cos2 = Math.cos(body.angle);
  const sin2 = Math.sin(body.angle);
  return {
    x: body.x + cx * cos2 - cy * sin2,
    y: body.y + cx * sin2 + cy * cos2,
    inside: lx === cx && ly === cy,
  };
}

// A contact: the two bodies, the point, the normal (from a to b) and depth.
function makeContact(a, b, px, py, nx, ny, depth) {
  return { a, b, px, py, nx, ny, depth };
}

function collideCircleCircle(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const distSq = dx * dx + dy * dy;
  const radii = a.radius + b.radius;
  if (distSq >= radii * radii || distSq === 0) return null;
  const dist = Math.sqrt(distSq);
  return makeContact(a, b, a.x + (dx / dist) * a.radius, a.y + (dy / dist) * a.radius, dx / dist, dy / dist, radii - dist);
}

function collideCircleBox(circle, box) {
  const closest = closestPointOnBox(box, circle.x, circle.y);
  const dx = circle.x - closest.x;
  const dy = circle.y - closest.y;
  const distSq = dx * dx + dy * dy;
  if (!closest.inside && distSq >= circle.radius * circle.radius) return null;
  let nx;
  let ny;
  let depth;
  let px = closest.x;
  let py = closest.y;
  if (closest.inside) {
    // Circle centre is inside the box: push out along the smallest exit.
    const corners = boxCorners(box);
    const axes = boxAxes(box);
    let best = Infinity;
    let bestAxis = axes[0];
    for (const axis of axes) {
      const proj = projectOnto(corners, axis);
      const centre = circle.x * axis.x + circle.y * axis.y;
      const exit = Math.min(centre - proj.min, proj.max - centre) + circle.radius;
      if (exit < best) {
        best = exit;
        bestAxis = axis;
      }
    }
    const sign = (circle.x - box.x) * bestAxis.x + (circle.y - box.y) * bestAxis.y >= 0 ? 1 : -1;
    nx = bestAxis.x * sign;
    ny = bestAxis.y * sign;
    depth = best;
  } else {
    const dist = Math.sqrt(distSq);
    nx = dx / dist;
    ny = dy / dist;
    depth = circle.radius - dist;
  }
  // Normal must point from the box to the circle here; the solver expects
  // the normal from a to b, and the caller passes (circle, box) or (box, circle).
  return { px, py, nx, ny, depth, circleFirst: true };
}

function collideBoxBox(a, b) {
  const aCorners = boxCorners(a);
  const bCorners = boxCorners(b);
  const axes = [...boxAxes(a), ...boxAxes(b)];
  let minOverlap = Infinity;
  let minAxis = axes[0];
  for (const axis of axes) {
    const overlap = overlapOnAxis(aCorners, bCorners, axis);
    if (overlap <= 0) return [];
    if (overlap < minOverlap) {
      minOverlap = overlap;
      minAxis = axis;
    }
  }
  // Make the normal point from a to b.
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (dx * minAxis.x + dy * minAxis.y < 0) {
    minAxis = { x: -minAxis.x, y: -minAxis.y };
  }
  // Candidate contact points: corners of each box inside the other.
  const points = [];
  for (const p of bCorners) {
    const local = toLocal(a, p.x, p.y);
    if (Math.abs(local.x) <= a.width / 2 + 1 && Math.abs(local.y) <= a.height / 2 + 1) points.push(p);
  }
  for (const p of aCorners) {
    const local = toLocal(b, p.x, p.y);
    if (Math.abs(local.x) <= b.width / 2 + 1 && Math.abs(local.y) <= b.height / 2 + 1) points.push(p);
  }
  if (points.length === 0) {
    // Edge crossing with no corner inside: use the midpoint between centres.
    return [makeContact(a, b, (a.x + b.x) / 2, (a.y + b.y) / 2, minAxis.x, minAxis.y, minOverlap)];
  }
  // Keep the two most separated points: a face contact needs two points,
  // one at each end of the shared edge, or the stack has no rotational
  // stability and tips off a single point.
  let chosen = points;
  if (points.length > 2) {
    let bestPair = [points[0], points[1]];
    let bestDistance = -1;
    for (let i = 0; i < points.length; i++) {
      for (let j = i + 1; j < points.length; j++) {
        const ddx = points[i].x - points[j].x;
        const ddy = points[i].y - points[j].y;
        const distance = ddx * ddx + ddy * ddy;
        if (distance > bestDistance) {
          bestDistance = distance;
          bestPair = [points[i], points[j]];
        }
      }
    }
    chosen = bestPair;
  }
  return chosen.map((p) => makeContact(a, b, p.x, p.y, minAxis.x, minAxis.y, minOverlap));
}

function toLocal(body, px, py) {
  const cos = Math.cos(-body.angle);
  const sin = Math.sin(-body.angle);
  const dx = px - body.x;
  const dy = py - body.y;
  return { x: dx * cos - dy * sin, y: dx * sin + dy * cos };
}

// Wake a sleeping body: it joins the simulation again.
export function wakeBody(body) {
  body.asleep = false;
  body.sleepTimer = 0;
}

// A sleeping body behaves as a static one until something wakes it.
function effectiveInvMass(body) {
  return body.asleep ? 0 : body.invMass;
}

function effectiveInvInertia(body) {
  return body.asleep ? 0 : body.invInertia;
}

function bodySpeed(body) {
  return Math.hypot(body.vx, body.vy);
}

// Find every contact between two bodies (an array: empty when apart, one
// for a circle touch, up to two for a box face). Sleeping bodies still make
// contacts: a pile at rest needs to know what holds it up, so a body whose
// support slides away can be woken. Only two static bodies skip the test.
export function collideBodies(a, b) {
  if (a.static && b.static) return [];
  if (a.kind === 'circle' && b.kind === 'circle') {
    const hit = collideCircleCircle(a, b);
    return hit ? [hit] : [];
  }
  if (a.kind === 'box' && b.kind === 'box') return collideBoxBox(a, b);
  if (a.kind === 'circle' && b.kind === 'box') {
    const hit = collideCircleBox(a, b);
    if (!hit) return [];
    // Normal from a (circle) to b (box) is the reverse of box-to-circle.
    return [makeContact(a, b, hit.px, hit.py, -hit.nx, -hit.ny, hit.depth)];
  }
  const hit = collideCircleBox(b, a);
  if (!hit) return [];
  return [makeContact(a, b, hit.px, hit.py, hit.nx, hit.ny, hit.depth)];
}

// Velocity of a point on a body, including rotation.
function pointVelocity(body, px, py) {
  const rx = px - body.x;
  const ry = py - body.y;
  return {
    x: body.vx - body.angularVelocity * ry,
    y: body.vy + body.angularVelocity * rx,
  };
}

function applyImpulse(body, px, py, ix, iy) {
  if (effectiveInvMass(body) === 0) return;
  body.vx += ix * body.invMass;
  body.vy += iy * body.invMass;
  const rx = px - body.x;
  const ry = py - body.y;
  body.angularVelocity += body.invInertia * (rx * iy - ry * ix);
}

// Resolve one contact with a restitution + friction impulse.
function solveContact(contact) {
  const { a, b } = contact;
  const totalInvMass = effectiveInvMass(a) + effectiveInvMass(b);
  if (totalInvMass === 0) return;
  const ra = { x: contact.px - a.x, y: contact.py - a.y };
  const rb = { x: contact.px - b.x, y: contact.py - b.y };
  const va = pointVelocity(a, contact.px, contact.py);
  const vb = pointVelocity(b, contact.px, contact.py);
  const rvx = vb.x - va.x;
  const rvy = vb.y - va.y;
  const velAlongNormal = rvx * contact.nx + rvy * contact.ny;
  if (velAlongNormal > 0) return;

  // Bounce uses the bouncier of the two materials, so a rubber ball still
  // bounces off stone — but only for a real impact. Below a gentle tap the
  // restitution is zero, or resting stacks would jitter forever.
  const impactSpeed = Math.abs(velAlongNormal);
  const restitution = impactSpeed > 80 ? Math.max(a.restitution, b.restitution) : 0;
  const crossA = ra.x * contact.ny - ra.y * contact.nx;
  const crossB = rb.x * contact.ny - rb.y * contact.nx;
  const normalMass =
    totalInvMass + effectiveInvInertia(a) * crossA * crossA + effectiveInvInertia(b) * crossB * crossB;
  let normalImpulse = (-(1 + restitution) * velAlongNormal) / normalMass;
  const impact = Math.abs(velAlongNormal);
  if (impact > a.maxImpact) a.maxImpact = impact;
  if (impact > b.maxImpact) b.maxImpact = impact;
  applyImpulse(a, contact.px, contact.py, -contact.nx * normalImpulse, -contact.ny * normalImpulse);
  applyImpulse(b, contact.px, contact.py, contact.nx * normalImpulse, contact.ny * normalImpulse);

  // Friction: tangent impulse, clamped by Coulomb's law.
  const tx = -contact.ny;
  const ty = contact.nx;
  const va2 = pointVelocity(a, contact.px, contact.py);
  const vb2 = pointVelocity(b, contact.px, contact.py);
  const velAlongTangent = (vb2.x - va2.x) * tx + (vb2.y - va2.y) * ty;
  const friction = Math.sqrt(a.friction * b.friction);
  let tangentImpulse = -velAlongTangent / normalMass;
  const maxFriction = friction * normalImpulse;
  tangentImpulse = Math.max(-maxFriction, Math.min(maxFriction, tangentImpulse));
  applyImpulse(a, contact.px, contact.py, -tx * tangentImpulse, -ty * tangentImpulse);
  applyImpulse(b, contact.px, contact.py, tx * tangentImpulse, ty * tangentImpulse);
}

// Push overlapping bodies apart so stacks do not sink.
function correctPosition(contact) {
  const { a, b } = contact;
  const totalInvMass = effectiveInvMass(a) + effectiveInvMass(b);
  if (totalInvMass === 0) return;
  const percent = 0.6;
  const slop = 0.5;
  const correction = (Math.max(contact.depth - slop, 0) / totalInvMass) * percent;
  a.x -= contact.nx * correction * effectiveInvMass(a);
  a.y -= contact.ny * correction * effectiveInvMass(a);
  b.x += contact.nx * correction * effectiveInvMass(b);
  b.y += contact.ny * correction * effectiveInvMass(b);
}

// One fixed step of the whole world. Returns the contacts found, so the
// game can play impact sounds and spawn particles from them.
export function stepWorld(world, dt) {
  const gravity = world.paused ? 0 : world.gravity;
  for (const body of world.bodies) {
    if (body.static || body.asleep) continue;
    body.vy += gravity * dt;
    // Gentle air drag keeps fast parts from running away forever.
    body.vx *= 0.999;
    body.vy *= 0.9995;
    body.angularVelocity *= 0.995;
    body.x += body.vx * dt;
    body.y += body.vy * dt;
    body.angle += body.angularVelocity * dt;
    body.age += dt;
    body.maxImpact = 0;
  }

  // Drag spring: pull the grabbed body toward the pointer.
  if (world.drag && world.drag.body) {
    const dragged = world.drag.body;
    if (!dragged.static) {
      const kx = (world.drag.x - dragged.x) * 22 - dragged.vx * 4;
      const ky = (world.drag.y - dragged.y) * 22 - dragged.vy * 4;
      dragged.vx += kx * dt * 12;
      dragged.vy += ky * dt * 12;
      dragged.angularVelocity *= 0.94;
    }
  }

  const contacts = [];
  const bodies = world.bodies;
  for (let i = 0; i < bodies.length; i++) {
    for (let j = i + 1; j < bodies.length; j++) {
      const a = bodies[i];
      const b = bodies[j];
      // Cheap broad phase: bounding circles.
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const reach = boundingRadius(a) + boundingRadius(b);
      if (dx * dx + dy * dy > reach * reach) continue;
      contacts.push(...collideBodies(a, b));
    }
  }
  // A hard impact wakes whatever it touches, so a collapse spreads through
  // a sleeping pile instead of stopping at the first asleep body. This runs
  // before the solve, while the impact speed is still visible: a pivoting
  // body moves slowly at its centre but fast at its far edge, so the wake
  // test uses the velocity at the contact point, not the centre.
  for (const contact of contacts) {
    const va = pointVelocity(contact.a, contact.px, contact.py);
    const vb = pointVelocity(contact.b, contact.px, contact.py);
    const impact = Math.hypot(vb.x - va.x, vb.y - va.y);
    if (impact > 50) {
      if (contact.a.asleep) wakeBody(contact.a);
      if (contact.b.asleep) wakeBody(contact.b);
    }
  }

  // A sleeping body with nothing touching it any more has lost its support:
  // wake it, or it would hang in the air where its pile used to be.
  const touched = new Set();
  for (const contact of contacts) {
    touched.add(contact.a.id);
    touched.add(contact.b.id);
  }
  for (const body of world.bodies) {
    if (body.asleep && !touched.has(body.id)) wakeBody(body);
  }

  // Forty velocity passes: a tall stack needs the load to propagate down
  // level by level, one level per pass. Positions are corrected once, after
  // the velocities settle: correcting inside the loop would re-apply the
  // same measured depth every pass and launch the pile apart.
  for (let iteration = 0; iteration < 40; iteration++) {
    for (const contact of contacts) solveContact(contact);
  }
  for (const contact of contacts) correctPosition(contact);

  // Put calm bodies to sleep: a settled stack stops accumulating the tiny
  // residual velocity a tall pile leaves behind, so it stands until disturbed.
  for (const body of world.bodies) {
    if (body.static || body.asleep || body.age < 0.5) continue;
    if (bodySpeed(body) < 8 && Math.abs(body.angularVelocity) < 0.05) {
      body.sleepTimer += dt;
      if (body.sleepTimer > 0.25) {
        body.asleep = true;
        body.vx = 0;
        body.vy = 0;
        body.angularVelocity = 0;
      }
    } else {
      body.sleepTimer = 0;
    }
  }

  // Keep everything inside the yard; the floor and walls are static bodies,
  // this is only a safety net for anything that tunnels out.
  for (const body of world.bodies) {
    if (body.static) continue;
    if (body.y > world.height + 400 || body.x < -400 || body.x > world.width + 400) {
      body.dead = true;
    }
  }
  return contacts;
}

export function boundingRadius(body) {
  if (body.kind === 'circle') return body.radius;
  return Math.hypot(body.width, body.height) / 2;
}

// Topmost non-static body under a point, or null.
export function pickBody(world, x, y) {
  for (let i = world.bodies.length - 1; i >= 0; i--) {
    const body = world.bodies[i];
    if (body.static || body.ground) continue;
    if (body.kind === 'circle') {
      const dx = x - body.x;
      const dy = y - body.y;
      if (dx * dx + dy * dy <= body.radius * body.radius) return body;
    } else {
      const local = toLocal(body, x, y);
      if (Math.abs(local.x) <= body.width / 2 && Math.abs(local.y) <= body.height / 2) return body;
    }
  }
  return null;
}
