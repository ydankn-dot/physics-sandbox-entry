// Materials for Tumbleyard: what each kind of part is made of, how heavy and
// bouncy it is, and what it looks like. The physics engine reads density,
// restitution and friction; the renderer reads the colours.
export const MATERIALS = {
  wood: {
    label: 'Wood',
    density: 1.0,
    restitution: 0.15,
    friction: 0.55,
    fill: '#b07a3e',
    edge: '#7d5222',
    grain: '#8f5f2a',
  },
  metal: {
    label: 'Metal',
    density: 2.6,
    restitution: 0.2,
    friction: 0.35,
    fill: '#9aa7b5',
    edge: '#5d6b7a',
    grain: '#7c8b9c',
  },
  rubber: {
    label: 'Rubber',
    density: 0.8,
    restitution: 0.82,
    friction: 0.9,
    fill: '#e05252',
    edge: '#9c2f2f',
    grain: '#c23c3c',
  },
  stone: {
    label: 'Stone',
    density: 3.2,
    restitution: 0.05,
    friction: 0.7,
    fill: '#8d8d96',
    edge: '#5a5a63',
    grain: '#6f6f78',
  },
  glass: {
    label: 'Glass',
    density: 1.1,
    restitution: 0.3,
    friction: 0.15,
    fill: 'rgba(150, 210, 235, 0.75)',
    edge: '#5f9db5',
    grain: 'rgba(255, 255, 255, 0.55)',
  },
  star: {
    label: 'Star',
    density: 0.9,
    restitution: 0.4,
    friction: 0.4,
    fill: '#ffd94a',
    edge: '#c79a12',
    grain: '#fff0a8',
  },
};

// Toolbar palette: the parts a player can spawn, in toolbar order.
export const PALETTE = [
  { id: 'grab', label: 'Grab', hint: 'Drag parts, fling them' },
  { id: 'ball', label: 'Ball', hint: 'Bouncy rubber ball' },
  { id: 'box', label: 'Box', hint: 'Wooden crate' },
  { id: 'plank', label: 'Plank', hint: 'Long wooden beam' },
  { id: 'wheel', label: 'Wheel', hint: 'Heavy metal wheel' },
  { id: 'block', label: 'Stone', hint: 'Heavy stone block' },
  { id: 'pin', label: 'Pin', hint: 'Fixed anchor peg' },
  { id: 'erase', label: 'Erase', hint: 'Remove a part' },
];

// Gravity presets shown on the gravity slider.
export const GRAVITY_PRESETS = [
  { id: 'moon', label: 'Moon', value: 320 },
  { id: 'earth', label: 'Earth', value: 980 },
  { id: 'jupiter', label: 'Jupiter', value: 2200 },
];
