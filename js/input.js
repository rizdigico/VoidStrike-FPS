'use strict';
// --- INPUT HANDLING ---
var keys = {};
var mouseDown = false;
var mouseRight = false;

document.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (e.code === 'Tab') e.preventDefault();
  if (!state.playing || state.dead || state.won) return;
  if (e.code === 'KeyR') reload();
  if (e.code === 'Escape') { e.preventDefault(); if (state.paused) resumeGame(); else pauseGame(); }
  if (e.code === 'KeyG') { if (typeof throwGrenade === 'function') throwGrenade(); }
  if (e.code === 'KeyF') { if (typeof meleeBash === 'function') meleeBash(); }
  if (e.code === 'KeyH') state.inspecting = !state.inspecting;
  if (e.code === 'KeyL') {
    state.settings.flashlight = state.settings.flashlight === false;
    if (typeof saveSettings === 'function') saveSettings();
  }
  if (e.code === 'Tab') state.scoreboard = true;
  if (e.code.startsWith('Digit')) {
    const d = parseInt(e.code.charAt(5), 10);
    const idx = d === 0 ? 9 : d - 1;
    if (idx >= 0 && idx < WEAPONS.length && idx <= state.maxUnlocked) switchWeapon(idx);
  }
  if (e.code === 'Minus' && 10 <= state.maxUnlocked) switchWeapon(10);
  if (e.code === 'Equal' && 11 <= state.maxUnlocked) switchWeapon(11);
  if (e.code === 'BracketLeft' && 12 <= state.maxUnlocked) switchWeapon(12);
  if (e.code === 'BracketRight' && 13 <= state.maxUnlocked) switchWeapon(13);
});
document.addEventListener('keyup', (e) => {
  keys[e.code] = false;
  if (e.code === 'Tab') state.scoreboard = false;
  if (e.code === 'KeyH') { /* inspect stays latched until toggled */ }
});

var _lookX = null, _lookY = null;
document.addEventListener('mousemove', (e) => {
  if (!state.playing || state.dead || state.paused) return;
  const locked = !!document.pointerLockElement;
  let dx = e.movementX || 0;
  let dy = e.movementY || 0;
  if (!locked) {
    // Preview / iframe fallback: hold LMB and drag to look.
    if (!mouseDown && !mouseRight) { _lookX = _lookY = null; return; }
    if (_lookX != null) { dx = e.clientX - _lookX; dy = e.clientY - _lookY; }
    else { dx = 0; dy = 0; }
    _lookX = e.clientX; _lookY = e.clientY;
  }
  const sens = (state.settings.sensitivity || 1) * (state.ads ? 0.55 : 1);
  state.yaw -= dx * 0.002 * sens;
  state.pitch -= dy * 0.002 * sens;
  state.pitch = Math.max(-Math.PI / 2.1, Math.min(Math.PI / 2.1, state.pitch));
});

document.addEventListener('mousedown', (e) => {
  if (e.button === 2) {
    mouseRight = true;
    if (state.playing && !state.dead && !state.paused && !state.won) state.ads = true;
    return;
  }
  if (e.button !== 0) return;
  mouseDown = true;
  if (state.playing && !state.dead && !state.paused && !state.won) fireWeapon();
});
document.addEventListener('mouseup', (e) => {
  if (e.button === 0) mouseDown = false;
  if (e.button === 2) { mouseRight = false; state.ads = false; }
});

document.addEventListener('wheel', (e) => {
  if (!state.playing || state.dead || state.paused || state.won) return;
  cycleWeapon(e.deltaY > 0 ? 1 : -1);
});

document.addEventListener('contextmenu', (e) => { e.preventDefault(); });
document.addEventListener('blur', () => { mouseDown = false; mouseRight = false; if (state) state.ads = false; });
