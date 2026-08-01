'use strict';
// --- INPUT HANDLING ---
const keys = {};
let mouseDown = false;

document.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (!state.playing || state.dead || state.won) return;
  if (e.code === 'KeyR') reload();
  if (e.code === 'Escape') { e.preventDefault(); if (state.paused) resumeGame(); else pauseGame(); }
  if (e.code.startsWith('Digit')) {
    const idx = parseInt(e.code.charAt(5), 10) - 1;
    if (idx >= 0 && idx < WEAPONS.length && idx <= state.maxUnlocked) switchWeapon(idx);
  }
});
document.addEventListener('keyup', (e) => { keys[e.code] = false; });

document.addEventListener('mousemove', (e) => {
  if (!state.playing || state.dead || state.paused) return;
  const sens = state.settings.sensitivity || 1;
  state.yaw -= e.movementX * 0.002 * sens;
  state.pitch -= e.movementY * 0.002 * sens;
  state.pitch = Math.max(-Math.PI / 2.1, Math.min(Math.PI / 2.1, state.pitch));
});

document.addEventListener('mousedown', (e) => {
  if (e.button !== 0) return;
  mouseDown = true;
  if (state.playing && !state.dead && !state.paused && !state.won) fireWeapon();
});
document.addEventListener('mouseup', (e) => { if (e.button === 0) mouseDown = false; });

document.addEventListener('wheel', (e) => {
  if (!state.playing || state.dead || state.paused || state.won) return;
  cycleWeapon(e.deltaY > 0 ? 1 : -1);
});
