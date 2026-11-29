// Tumbleyard input: mouse and keyboard tools for the sandbox.
// Grab drags and flings parts with a spring; the spawn tools place a part
// where the pointer is; Erase removes one; Pin drops a fixed anchor peg.
// Number keys 1-8 switch tools, Space pauses, C clears, R rebuilds the scene.

import { spawnBody, removeBody, showMessage, GROUND_Y } from './world.js';
import { pickBody, wakeBody } from './physics.js';
import { ensureAudio } from './audio.js';

// Sizes for each spawn tool, in world pixels.
const SPAWN_SIZES = {
  ball: { kind: 'circle', radius: 26, material: 'rubber' },
  box: { kind: 'box', width: 92, height: 46, material: 'wood' },
  plank: { kind: 'box', width: 220, height: 20, material: 'wood' },
  wheel: { kind: 'circle', radius: 34, material: 'metal' },
  block: { kind: 'box', width: 64, height: 64, material: 'stone' },
  pin: { kind: 'circle', radius: 14, material: 'metal' },
};

export function createInput(world, canvas, hooks) {
  const input = {
    tool: 'grab',
    mouse: { x: 0, y: 0, down: false },
    dragging: null,
    dragStart: null,
    lastMoves: [],
    aim: null,
  };

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = world.width / rect.width;
    const scaleY = world.height / rect.height;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  function setTool(tool) {
    input.tool = tool;
    input.dragging = null;
    world.drag = null;
    input.aim = null;
    hooks.onToolChange(tool);
  }

  function spawnAt(tool, point) {
    const size = SPAWN_SIZES[tool];
    if (!size) return;
    const spec = {
      kind: size.kind,
      x: point.x,
      y: point.y,
      radius: size.radius,
      width: size.width,
      height: size.height,
      material: size.material,
      static: tool === 'pin',
    };
    if (tool === 'plank') spec.angle = 0;
    if (tool === 'wheel') spec.isWheel = false;
    const body = spawnBody(world, spec);
    if (tool === 'wheel') body.isWheel = true;
    if (tool === 'pin') showMessage(world, 'Pin placed: a fixed anchor peg.');
    return body;
  }

  canvas.addEventListener('pointerdown', (event) => {
    ensureAudio();
    const point = canvasPoint(event);
    input.mouse = { x: point.x, y: point.y, down: true };
    input.lastMoves = [{ x: point.x, y: point.y, t: performance.now() }];
    canvas.setPointerCapture(event.pointerId);
    if (input.tool === 'grab') {
      const body = pickBody(world, point.x, point.y);
      if (body) {
        wakeBody(body);
        input.dragging = body;
        input.dragStart = { x: point.x, y: point.y };
        world.drag = { body, x: point.x, y: point.y };
      }
    } else if (input.tool === 'erase') {
      const body = pickBody(world, point.x, point.y);
      if (body) removeBody(world, body);
    } else {
      spawnAt(input.tool, point);
    }
  });

  canvas.addEventListener('pointermove', (event) => {
    const point = canvasPoint(event);
    input.mouse.x = point.x;
    input.mouse.y = point.y;
    input.lastMoves.push({ x: point.x, y: point.y, t: performance.now() });
    if (input.lastMoves.length > 6) input.lastMoves.shift();
    if (world.drag) {
      world.drag.x = point.x;
      world.drag.y = point.y;
      input.aim = { kind: 'drag', fromX: input.dragging.x, fromY: input.dragging.y, x: point.x, y: point.y };
    } else if (input.tool !== 'grab' && input.tool !== 'erase') {
      const size = SPAWN_SIZES[input.tool];
      input.aim = {
        shape: size.kind,
        x: point.x,
        y: point.y,
        radius: size.radius,
        width: size.width,
        height: size.height,
        angle: 0,
      };
    } else {
      input.aim = null;
    }
  });

  function endDrag() {
    if (world.drag && input.dragging) {
      // Fling: the release velocity comes from the pointer's recent motion.
      const moves = input.lastMoves;
      if (moves.length >= 2) {
        const first = moves[0];
        const last = moves[moves.length - 1];
        const dt = Math.max(1, last.t - first.t) / 1000;
        const vx = (last.x - first.x) / dt;
        const vy = (last.y - first.y) / dt;
        const speed = Math.hypot(vx, vy);
        const maxSpeed = 1400;
        const scale = speed > maxSpeed ? maxSpeed / speed : 1;
        input.dragging.vx = vx * scale * 0.9;
        input.dragging.vy = vy * scale * 0.9;
      }
    }
    input.dragging = null;
    input.dragStart = null;
    world.drag = null;
    input.aim = null;
    input.mouse.down = false;
  }

  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('pointerleave', () => {
    input.aim = null;
  });

  window.addEventListener('keydown', (event) => {
    if (event.target && (event.target.tagName === 'INPUT' || event.target.tagName === 'SELECT')) return;
    const tools = ['grab', 'ball', 'box', 'plank', 'wheel', 'block', 'pin', 'erase'];
    const index = Number.parseInt(event.key, 10) - 1;
    if (index >= 0 && index < tools.length) {
      setTool(tools[index]);
      return;
    }
    if (event.key === ' ') {
      event.preventDefault();
      hooks.onTogglePause();
    } else if (event.key === 'c' || event.key === 'C') {
      hooks.onClear();
    } else if (event.key === 'r' || event.key === 'R') {
      hooks.onRebuild();
    } else if (event.key === 'g' || event.key === 'G') {
      hooks.onToggleGravityPanel();
    }
  });

  input.setTool = setTool;
  input.spawnAt = spawnAt;
  return input;
}
