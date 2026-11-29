// Tumbleyard sound: tiny synthesized thuds and pops through WebAudio.
// No audio files, no network: every sound is an oscillator shaped in code.
// Audio starts only after the player's first gesture, so it never blocks
// loading and never plays in a silent screenshot run.

let audioContext = null;
let masterGain = null;

export function ensureAudio() {
  if (audioContext) {
    if (audioContext.state === 'suspended') audioContext.resume();
    return;
  }
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return;
  audioContext = new AudioContextClass();
  masterGain = audioContext.createGain();
  masterGain.gain.value = 0.16;
  masterGain.connect(audioContext.destination);
}

// A short filtered thud; louder for harder impacts.
export function playThud(strength) {
  if (!audioContext || !masterGain) return;
  const clamped = Math.max(0, Math.min(1, strength));
  if (clamped < 0.08) return;
  const now = audioContext.currentTime;
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  const filter = audioContext.createBiquadFilter();
  oscillator.type = 'sine';
  oscillator.frequency.setValueAtTime(150 + clamped * 60, now);
  oscillator.frequency.exponentialRampToValueAtTime(55, now + 0.12);
  filter.type = 'lowpass';
  filter.frequency.value = 700;
  gain.gain.setValueAtTime(0.25 + clamped * 0.6, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
  oscillator.connect(filter);
  filter.connect(gain);
  gain.connect(masterGain);
  oscillator.start(now);
  oscillator.stop(now + 0.16);
}

// A bright two-note chime for finishing a challenge.
export function playWinChime() {
  if (!audioContext || !masterGain) return;
  const now = audioContext.currentTime;
  [523.25, 659.25, 783.99].forEach((frequency, index) => {
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.type = 'triangle';
    oscillator.frequency.value = frequency;
    const start = now + index * 0.11;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.5, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.5);
    oscillator.connect(gain);
    gain.connect(masterGain);
    oscillator.start(start);
    oscillator.stop(start + 0.55);
  });
}
