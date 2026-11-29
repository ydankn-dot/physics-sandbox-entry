// Tumbleyard boot and game loop.
// The loop runs the physics at a fixed 120 Hz step, draws every animation
// frame, and keeps the HUD (toolbar, challenge card, gravity control) in
// sync with the world. A ?scene= URL builds a staged scene for screenshots;
// without one, the game opens on the current challenge's scene.

import { createWorld, setChallenge, clearParts, updateChallenge, updateParticles, showMessage, CHALLENGES, GROUND_Y } from './world.js';
import { buildScene } from './scenes.js';
import { stepWorld, FIXED_DT } from './physics.js';
import { drawWorld } from './render.js';
import { createInput } from './input.js';
import { readShotQuery, applyShotScene } from './shots.js';
import { PALETTE, GRAVITY_PRESETS } from './materials.js';
import { playThud, playWinChime, ensureAudio } from './audio.js';

const canvas = document.getElementById('yard');
const ctx = canvas.getContext('2d');
const toolbar = document.getElementById('toolbar');
const challengeTitle = document.getElementById('challenge-title');
const challengeGoal = document.getElementById('challenge-goal');
const challengeHint = document.getElementById('challenge-hint');
const challengeBar = document.getElementById('challenge-bar');
const challengeDone = document.getElementById('challenge-done');
const messageBox = document.getElementById('message');
const pauseButton = document.getElementById('pause-button');
const clearButton = document.getElementById('clear-button');
const rebuildButton = document.getElementById('rebuild-button');
const challengeSelect = document.getElementById('challenge-select');
const gravityRange = document.getElementById('gravity-range');
const gravityLabel = document.getElementById('gravity-label');
const statsLine = document.getElementById('stats-line');

const world = createWorld();
const params = new URLSearchParams(window.location.search);
const shotMode = params.has('scene');
let wasDone = false;

const input = createInput(world, canvas, {
  onToolChange,
  onTogglePause: togglePause,
  onClear: clearYard,
  onRebuild: rebuildScene,
  onToggleGravityPanel: () => gravityRange.focus(),
});

buildToolbar();
buildChallengeSelect();
applyChallenge('topple');

if (shotMode) {
  // Screenshot run: staged scene, warmed up, deterministic. applyChallenge
  // already built the tower scene above; the shot scene replaces it, and
  // the challenge card is switched to match the scene being shot.
  const shot = readShotQuery();
  document.body.classList.add('shot');
  const challengeForScene = {
    tower: 'topple',
    bridge: 'bridge',
    star: 'star',
    domino: 'topple',
    playground: 'topple',
    collapse: 'topple',
  };
  applyChallenge(challengeForScene[shot.scene] || 'topple');
  applyShotScene(world, shot.scene, shot.seed);
  updateHud();
}

let lastTime = performance.now();
let accumulator = 0;
let lastThudAt = 0;

function frame(now) {
  const elapsed = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;
  if (!world.paused) {
    accumulator += elapsed;
    let guard = 0;
    while (accumulator >= FIXED_DT && guard < 8) {
      const contacts = stepWorld(world, FIXED_DT);
      world.time += FIXED_DT;
      for (const contact of contacts) {
        const impact = Math.max(contact.a.maxImpact, contact.b.maxImpact);
        if (impact > 500 && now - lastThudAt > 90) {
          lastThudAt = now;
          playThud(impact / 1600);
          if (impact > world.stats.hardestHit) world.stats.hardestHit = Math.round(impact);
        }
      }
      updateParticles(world, FIXED_DT);
      updateChallenge(world);
      accumulator -= FIXED_DT;
      guard += 1;
    }
    if (accumulator > FIXED_DT * 8) accumulator = 0;
  }
  if (world.messageTimer > 0) {
    world.messageTimer -= elapsed;
    if (world.messageTimer <= 0) world.message = '';
  }
  if (world.challenge && world.challenge.done && !wasDone) {
    wasDone = true;
    playWinChime();
  }
  drawWorld(ctx, world, input.aim);
  updateHud();
  requestAnimationFrame(frame);
}

function updateHud() {
  const challenge = world.challenge;
  if (challenge) {
    challengeTitle.textContent = challenge.title;
    challengeGoal.textContent = challenge.goal;
    challengeHint.textContent = challenge.hint;
    challengeBar.style.width = `${Math.round(challenge.progress * 100)}%`;
    challengeDone.style.display = challenge.done ? 'block' : 'none';
  }
  messageBox.textContent = world.message;
  messageBox.style.opacity = world.message ? '1' : '0';
  pauseButton.textContent = world.paused ? '▶ Play' : '⏸ Pause';
  const nearest = GRAVITY_PRESETS.reduce((best, preset) =>
    Math.abs(preset.value - world.gravity) < Math.abs(best.value - world.gravity) ? preset : best);
  gravityLabel.textContent = `Gravity: ${nearest.label} (${Math.round(world.gravity)})`;
  const parts = world.bodies.filter((b) => !b.ground).length;
  statsLine.textContent =
    `${parts} parts · ${world.stats.spawned} spawned · hardest hit ${world.stats.hardestHit} · ` +
    `drag with the mouse, fling to throw · keys 1–8 tools, Space pause, C clear, R rebuild`;
}

function buildToolbar() {
  toolbar.innerHTML = '';
  PALETTE.forEach((tool, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'tool';
    button.dataset.tool = tool.id;
    button.title = `${tool.hint} (key ${index + 1})`;
    button.innerHTML = `<span class="tool-name">${tool.label}</span><span class="tool-key">${index + 1}</span>`;
    button.addEventListener('click', () => {
      ensureAudio();
      input.setTool(tool.id);
    });
    toolbar.appendChild(button);
  });
  onToolChange(input.tool);
}

function onToolChange(tool) {
  for (const button of toolbar.querySelectorAll('.tool')) {
    button.classList.toggle('active', button.dataset.tool === tool);
  }
}

function buildChallengeSelect() {
  challengeSelect.innerHTML = '';
  for (const challenge of CHALLENGES) {
    const option = document.createElement('option');
    option.value = challenge.id;
    option.textContent = challenge.title;
    challengeSelect.appendChild(option);
  }
  challengeSelect.addEventListener('change', () => applyChallenge(challengeSelect.value));
}

// Each challenge opens on its own scene: the tower for Topple, the gap
// for Bridge, the ledge for Star Drop.
function sceneForChallenge(challengeId) {
  if (challengeId === 'topple') return 'tower';
  if (challengeId === 'bridge') return 'bridge';
  return 'star';
}

function applyChallenge(challengeId) {
  setChallenge(world, challengeId);
  challengeSelect.value = world.challengeId;
  wasDone = false;
  clearParts(world);
  buildScene(world, sceneForChallenge(world.challengeId), 7);
  showMessage(world, `${world.challenge.title}: ${world.challenge.goal}`, 3);
}

function togglePause() {
  world.paused = !world.paused;
  showMessage(world, world.paused ? 'Paused. Press Space to play.' : 'Playing.');
}

function clearYard() {
  clearParts(world);
  showMessage(world, 'Yard cleared. Build something new!');
}

function rebuildScene() {
  clearParts(world);
  buildScene(world, sceneForChallenge(world.challengeId), 7);
  showMessage(world, 'Scene rebuilt.');
}

pauseButton.addEventListener('click', () => {
  ensureAudio();
  togglePause();
});
clearButton.addEventListener('click', clearYard);
rebuildButton.addEventListener('click', rebuildScene);
gravityRange.addEventListener('input', () => {
  world.gravity = Number.parseInt(gravityRange.value, 10);
  updateHud();
});

updateHud();
requestAnimationFrame(frame);
