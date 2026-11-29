// Tumbleyard renderer: draws the yard, the parts and the effects on a 2D
// canvas. Materials get texture (wood grain, metal rivets, stone speckle)
// so the scene reads as built, not dumped; impacts leave dust and sparks.

import { MATERIALS } from './materials.js';
import { GROUND_Y, WORLD_WIDTH } from './world.js';

// Sky, hills and ground are drawn from code every frame: no image assets.
export function drawBackground(ctx, width, height) {
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#7ec3ee');
  sky.addColorStop(0.55, '#a8d8f5');
  sky.addColorStop(1, '#e8f4dc');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  // Sun with a soft halo.
  const sun = ctx.createRadialGradient(1120, 90, 10, 1120, 90, 120);
  sun.addColorStop(0, 'rgba(255, 244, 180, 0.95)');
  sun.addColorStop(0.35, 'rgba(255, 236, 140, 0.55)');
  sun.addColorStop(1, 'rgba(255, 236, 140, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(980, 0, 280, 220);
  ctx.fillStyle = '#ffdf5e';
  ctx.beginPath();
  ctx.arc(1120, 90, 42, 0, Math.PI * 2);
  ctx.fill();

  // Drifting clouds.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  drawCloud(ctx, 180, 110, 1);
  drawCloud(ctx, 520, 70, 0.7);
  drawCloud(ctx, 880, 150, 0.85);

  // Far hills.
  ctx.fillStyle = '#8fc98a';
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y);
  ctx.quadraticCurveTo(220, GROUND_Y - 130, 480, GROUND_Y);
  ctx.quadraticCurveTo(760, GROUND_Y - 90, 1040, GROUND_Y);
  ctx.quadraticCurveTo(1180, GROUND_Y - 60, WORLD_WIDTH, GROUND_Y);
  ctx.lineTo(WORLD_WIDTH, GROUND_Y + 4);
  ctx.lineTo(0, GROUND_Y + 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#79b874';
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y);
  ctx.quadraticCurveTo(320, GROUND_Y - 70, 640, GROUND_Y);
  ctx.quadraticCurveTo(960, GROUND_Y - 80, WORLD_WIDTH, GROUND_Y);
  ctx.lineTo(WORLD_WIDTH, GROUND_Y + 4);
  ctx.lineTo(0, GROUND_Y + 4);
  ctx.closePath();
  ctx.fill();

  // Ground: dirt with a grassy top.
  const dirt = ctx.createLinearGradient(0, GROUND_Y, 0, height);
  dirt.addColorStop(0, '#8a6a42');
  dirt.addColorStop(1, '#6b4e2e');
  ctx.fillStyle = dirt;
  ctx.fillRect(0, GROUND_Y, width, height - GROUND_Y);
  ctx.fillStyle = '#5da24f';
  ctx.fillRect(0, GROUND_Y, width, 14);
  ctx.fillStyle = '#4c8a41';
  ctx.fillRect(0, GROUND_Y + 14, width, 4);
  // Grass tufts.
  ctx.strokeStyle = '#4c8a41';
  ctx.lineWidth = 2;
  for (let x = 24; x < width; x += 46) {
    const sway = ((x * 7) % 11) - 5;
    ctx.beginPath();
    ctx.moveTo(x, GROUND_Y);
    ctx.lineTo(x + sway, GROUND_Y - 12);
    ctx.moveTo(x + 8, GROUND_Y);
    ctx.lineTo(x + 8 - sway, GROUND_Y - 9);
    ctx.stroke();
  }
}

function drawCloud(ctx, x, y, scale) {
  ctx.beginPath();
  ctx.arc(x, y, 26 * scale, 0, Math.PI * 2);
  ctx.arc(x + 28 * scale, y - 8 * scale, 22 * scale, 0, Math.PI * 2);
  ctx.arc(x + 58 * scale, y, 24 * scale, 0, Math.PI * 2);
  ctx.arc(x + 28 * scale, y + 8 * scale, 22 * scale, 0, Math.PI * 2);
  ctx.fill();
}

export function drawGoalRing(ctx, world) {
  if (world.challengeId !== 'star') return;
  const gx = 1050;
  const gy = GROUND_Y - 46;
  const pulse = 1 + 0.06 * Math.sin(world.time * 3);
  ctx.save();
  ctx.strokeStyle = '#ffd94a';
  ctx.lineWidth = 5;
  ctx.setLineDash([12, 8]);
  ctx.beginPath();
  ctx.arc(gx, gy, 64 * pulse, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(255, 217, 74, 0.18)';
  ctx.beginPath();
  ctx.arc(gx, gy, 64 * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8a6d00';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('GOAL', gx, gy + 5);
  ctx.restore();
}

function drawWoodGrain(ctx, body) {
  ctx.strokeStyle = MATERIALS.wood.grain;
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.55;
  const half = body.kind === 'box' ? body.width / 2 - 6 : body.radius - 4;
  ctx.beginPath();
  ctx.moveTo(-half, -body.height / 6);
  ctx.lineTo(half, -body.height / 6);
  ctx.moveTo(-half, body.height / 6);
  ctx.lineTo(half, body.height / 6);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

export function drawBody(ctx, body) {
  const material = MATERIALS[body.material] || MATERIALS.wood;
  ctx.save();
  ctx.translate(body.x, body.y);
  ctx.rotate(body.angle);
  ctx.fillStyle = material.fill;
  ctx.strokeStyle = material.edge;
  ctx.lineWidth = 3;
  if (body.kind === 'circle') {
    ctx.beginPath();
    ctx.arc(0, 0, body.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (body.material === 'metal') {
      // Hub and spokes: a wheel.
      ctx.fillStyle = material.edge;
      ctx.beginPath();
      ctx.arc(0, 0, body.radius * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = material.grain;
      ctx.lineWidth = 3;
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * body.radius * 0.25, Math.sin(a) * body.radius * 0.25);
        ctx.lineTo(Math.cos(a) * body.radius * 0.85, Math.sin(a) * body.radius * 0.85);
        ctx.stroke();
      }
    } else if (body.isStar) {
      drawStarShape(ctx, 0, 0, body.radius);
    } else {
      // Shine arc on balls.
      ctx.strokeStyle = material.grain;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, body.radius * 0.62, Math.PI * 1.1, Math.PI * 1.7);
      ctx.stroke();
    }
  } else {
    const hw = body.width / 2;
    const hh = body.height / 2;
    ctx.beginPath();
    ctx.rect(-hw, -hh, body.width, body.height);
    ctx.fill();
    ctx.stroke();
    if (body.material === 'wood') drawWoodGrain(ctx, body);
    if (body.material === 'metal') {
      ctx.fillStyle = material.edge;
      for (const [rx, ry] of [[-hw + 10, -hh + 10], [hw - 10, -hh + 10], [-hw + 10, hh - 10], [hw - 10, hh - 10]]) {
        ctx.beginPath();
        ctx.arc(rx, ry, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (body.material === 'stone') {
      ctx.fillStyle = material.grain;
      for (const [rx, ry] of [[-hw / 2, -hh / 3], [hw / 3, hh / 4], [0, -hh / 2 + 6]]) {
        ctx.beginPath();
        ctx.arc(rx, ry, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (body.material === 'glass') {
      ctx.strokeStyle = material.grain;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-hw + 8, hh - 8);
      ctx.lineTo(hw - 8, -hh + 8);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawStarShape(ctx, x, y, radius) {
  ctx.fillStyle = '#fff0a8';
  ctx.strokeStyle = '#c79a12';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? radius * 0.95 : radius * 0.45;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

export function drawParticles(ctx, world) {
  for (const particle of world.particles) {
    const fade = 1 - particle.age / particle.life;
    ctx.globalAlpha = fade;
    ctx.fillStyle = particle.colour;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// The aim line while dragging, and the ghost of the part about to spawn.
export function drawAim(ctx, aim) {
  if (!aim) return;
  ctx.save();
  if (aim.kind === 'drag' && aim.fromX !== undefined) {
    ctx.strokeStyle = 'rgba(40, 40, 40, 0.7)';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(aim.fromX, aim.fromY);
    ctx.lineTo(aim.x, aim.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(40, 40, 40, 0.7)';
    ctx.beginPath();
    ctx.arc(aim.fromX, aim.fromY, 6, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = '#3a3a3a';
    ctx.strokeStyle = '#222';
    ctx.lineWidth = 2;
    if (aim.shape === 'circle') {
      ctx.beginPath();
      ctx.arc(aim.x, aim.y, aim.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.save();
      ctx.translate(aim.x, aim.y);
      ctx.rotate(aim.angle || 0);
      ctx.fillRect(-aim.width / 2, -aim.height / 2, aim.width, aim.height);
      ctx.strokeRect(-aim.width / 2, -aim.height / 2, aim.width, aim.height);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

export function drawWorld(ctx, world, aim) {
  drawBackground(ctx, world.width, world.height);
  drawGoalRing(ctx, world);
  for (const body of world.bodies) {
    if (body.ground) continue;
    drawBody(ctx, body);
  }
  drawParticles(ctx, world);
  drawAim(ctx, aim);
}
