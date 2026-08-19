'use strict';
// --- MAIN MENU (GAME SETUP) ---
// Owns #mainMenu: mode/map/difficulty selection, settings sliders, crosshair
// picker, and the #menuBtn / #menuPlayBtn / #menuBackBtn / #quitBtn wiring.

// Defensive defaults (state.settings already exists in core.js).
if (!state.settings) state.settings = {};
if (typeof state.settings.crosshair !== 'string') state.settings.crosshair = 'cross';

const _menuModes = (typeof Modes !== 'undefined') ? Modes : (window.Modes || null);
const MODE_FALLBACK = [
  { id: 'classic', name: 'CLASSIC', desc: 'Gun-game ladder to the Golden Blade' },
  { id: 'deathmatch', name: 'DEATHMATCH', desc: 'First to 20 kills wins' },
  { id: 'survival', name: 'SURVIVAL', desc: '5 waves, 3 lives — survive' },
  { id: 'timed', name: 'TIME TRIAL', desc: 'Most kills in 60 seconds' },
];

function normalizeModeDefs(defs) {
  if (Array.isArray(defs)) return defs.filter((d) => d && d.id);
  if (defs && typeof defs === 'object') {
    const out = [];
    for (const k of Object.keys(defs)) {
      const v = defs[k];
      if (typeof v === 'string') out.push({ id: k, name: v, desc: '' });
      else if (v && typeof v === 'object') out.push({ id: v.id || k, name: v.name || String(k).toUpperCase(), desc: v.desc || '' });
    }
    return out;
  }
  return null;
}
const MODE_DEFS = normalizeModeDefs(_menuModes && _menuModes.MODE_DEFS) || MODE_FALLBACK;

const DIFFS = [
  { id: 'easy', name: 'EASY' },
  { id: 'normal', name: 'NORMAL' },
  { id: 'hard', name: 'HARD' },
];

const menuState = {
  mode: state.mode || 'classic',
  mapIndex: typeof state.mapIndex === 'number' ? state.mapIndex : 0,
  difficulty: state.difficulty || 'normal',
};

function menuEl(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = text;
  return node;
}

// --- MODE CARDS ---
function buildModeCards() {
  const container = document.getElementById('menuModes');
  if (!container) return;
  container.innerHTML = '';
  MODE_DEFS.forEach((def) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'menu-card mode-card';
    card.dataset.mode = def.id;
    card.appendChild(menuEl('span', 'card-name', String(def.name).toUpperCase()));
    card.appendChild(menuEl('span', 'card-desc', def.desc || ''));
    if (def.id === menuState.mode) card.classList.add('selected');
    card.addEventListener('click', () => selectMode(def.id));
    container.appendChild(card);
  });
}
function selectMode(id) {
  menuState.mode = id;
  document.querySelectorAll('#menuModes .mode-card').forEach((c) => {
    c.classList.toggle('selected', c.dataset.mode === id);
  });
}

// --- MAP CARDS ---
function buildMapCards() {
  const container = document.getElementById('menuMaps');
  if (!container) return;
  container.innerHTML = '';
  if (typeof MAPS === 'undefined' || !MAPS || !MAPS.length) {
    container.appendChild(menuEl('div', 'card-desc', 'NO ARENAS AVAILABLE'));
    return;
  }
  MAPS.forEach((m, i) => {
    if (!m || !m.name) return;
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'menu-card map-card';
    card.dataset.mapIndex = String(i);
    card.appendChild(menuEl('span', 'card-name', String(m.name).toUpperCase()));
    card.appendChild(menuEl('span', 'card-desc', m.tagline || ''));
    if (i === menuState.mapIndex) card.classList.add('selected');
    card.addEventListener('click', () => selectMap(i));
    container.appendChild(card);
  });
}
function selectMap(i) {
  if (typeof MAPS === 'undefined' || !MAPS || !MAPS.length) return;
  const idx = Math.max(0, Math.min(MAPS.length - 1, i));
  menuState.mapIndex = idx;
  document.querySelectorAll('#menuMaps .map-card').forEach((c) => {
    c.classList.toggle('selected', Number(c.dataset.mapIndex) === idx);
  });
}

// --- DIFFICULTY CARDS ---
function buildDiffCards() {
  const container = document.getElementById('menuDifficulty');
  if (!container) return;
  container.innerHTML = '';
  DIFFS.forEach((d) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'menu-card diff-card';
    card.dataset.diff = d.id;
    card.appendChild(menuEl('span', 'card-name', d.name));
    if (d.id === menuState.difficulty) card.classList.add('selected');
    card.addEventListener('click', () => selectDiff(d.id));
    container.appendChild(card);
  });
}
function selectDiff(id) {
  menuState.difficulty = id;
  document.querySelectorAll('#menuDifficulty .diff-card').forEach((c) => {
    c.classList.toggle('selected', c.dataset.diff === id);
  });
}

// --- SETTINGS (live writes to state.settings) ---
function updateSegButtons(seg) {
  if (!seg) return;
  const cur = (state.settings && state.settings.crosshair) || 'cross';
  seg.querySelectorAll('.seg-btn').forEach((b) => {
    b.classList.toggle('active', (b.dataset.crosshair || 'cross') === cur);
  });
}
function bindSettings() {
  const sens = document.getElementById('menuSensitivity');
  const vol = document.getElementById('menuVolume');
  const sensVal = document.getElementById('menuSensitivityVal');
  const volVal = document.getElementById('menuVolumeVal');
  if (sens) {
    const initial = (state.settings.sensitivity != null) ? state.settings.sensitivity : 1;
    sens.value = String(initial);
    if (sensVal) sensVal.textContent = initial.toFixed(2);
    sens.addEventListener('input', () => {
      const v = parseFloat(sens.value);
      if (!isNaN(v)) {
        state.settings.sensitivity = v;
        if (sensVal) sensVal.textContent = v.toFixed(2);
        if (typeof saveSettings === 'function') saveSettings();
      }
    });
  }
  if (vol) {
    const initial = (state.settings.volume != null) ? state.settings.volume : 0.7;
    vol.value = String(initial);
    if (volVal) volVal.textContent = initial.toFixed(2);
    vol.addEventListener('input', () => {
      const v = parseFloat(vol.value);
      if (!isNaN(v)) {
        state.settings.volume = v;
        if (volVal) volVal.textContent = v.toFixed(2);
        if (typeof saveSettings === 'function') saveSettings();
      }
    });
  }
  const fov = document.getElementById('menuFov');
  const fovVal = document.getElementById('menuFovVal');
  if (fov) {
    const initial = (state.settings.fov != null) ? state.settings.fov : 75;
    fov.value = String(initial);
    if (fovVal) fovVal.textContent = String(Math.round(initial));
    fov.addEventListener('input', () => {
      const v = parseFloat(fov.value);
      if (!isNaN(v)) {
        state.settings.fov = v;
        camera.fov = v;
        camera.updateProjectionMatrix();
        if (fovVal) fovVal.textContent = String(Math.round(v));
        if (typeof saveSettings === 'function') saveSettings();
      }
    });
  }
  const seg = document.getElementById('menuCrosshair');
  if (seg) {
    seg.addEventListener('click', (e) => {
      const btn = e.target.closest('.seg-btn');
      if (!btn) return;
      state.settings.crosshair = btn.dataset.crosshair || 'cross';
      if (typeof applyCrosshairStyle === 'function') applyCrosshairStyle();
      if (typeof saveSettings === 'function') saveSettings();
      updateSegButtons(seg);
    });
  }
  updateSegButtons(seg);
}

// --- VOLUME: route every sound effect through the volume setting ---
if (audio && typeof audio.play === 'function') {
  const _play = audio.play.bind(audio);
  audio.play = (name, vol) => _play(name, (vol == null ? 1 : vol) * (state.settings.volume || 0.7));
}

// --- MENU NAVIGATION ---
const blocker = document.getElementById('blocker');
const mainMenu = document.getElementById('mainMenu');

function syncSelections() {
  menuState.mode = state.mode || 'classic';
  if (typeof MAPS !== 'undefined' && MAPS && MAPS.length) {
    menuState.mapIndex = (typeof state.mapIndex === 'number') ? Math.min(state.mapIndex, MAPS.length - 1) : 0;
  } else menuState.mapIndex = 0;
  menuState.difficulty = state.difficulty || 'normal';
  selectMode(menuState.mode);
  selectMap(menuState.mapIndex);
  selectDiff(menuState.difficulty);
  const sens = document.getElementById('menuSensitivity');
  const vol = document.getElementById('menuVolume');
  const sensVal = document.getElementById('menuSensitivityVal');
  const volVal = document.getElementById('menuVolumeVal');
  if (sens) sens.value = String((state.settings.sensitivity != null) ? state.settings.sensitivity : 1);
  if (vol) vol.value = String((state.settings.volume != null) ? state.settings.volume : 0.7);
  if (sensVal) sensVal.textContent = ((state.settings.sensitivity != null) ? state.settings.sensitivity : 1).toFixed(2);
  if (volVal) volVal.textContent = ((state.settings.volume != null) ? state.settings.volume : 0.7).toFixed(2);
  updateSegButtons(document.getElementById('menuCrosshair'));
  const fov = document.getElementById('menuFov');
  const fovVal = document.getElementById('menuFovVal');
  if (fov) fov.value = String((state.settings.fov != null) ? state.settings.fov : 75);
  if (fovVal) fovVal.textContent = String(Math.round((state.settings.fov != null) ? state.settings.fov : 75));
  refreshRecords();
}

function refreshRecords() {
  const el = document.getElementById('menuRecords');
  if (!el) return;
  const scores = (typeof loadScores === 'function') ? loadScores() : {};
  const modes = ['classic', 'deathmatch', 'survival', 'timed'];
  el.innerHTML = modes.map((m) => {
    const v = scores[m];
    return '<div class="record-row"><span>' + m.toUpperCase() + '</span><span>' + (v != null ? v + ' KILLS' : '—') + '</span></div>';
  }).join('');
}
function openMainMenu() {
  syncSelections();
  if (blocker) blocker.style.display = 'none';
  if (mainMenu) mainMenu.style.display = 'flex';
}
function closeMainMenuToBlocker() {
  if (mainMenu) mainMenu.style.display = 'none';
  if (blocker) blocker.style.display = 'flex';
}

document.getElementById('menuBtn').addEventListener('click', openMainMenu);
document.getElementById('menuBackBtn').addEventListener('click', closeMainMenuToBlocker);
document.getElementById('menuPlayBtn').addEventListener('click', () => {
  state.mode = menuState.mode;
  state.mapIndex = menuState.mapIndex;
  state.difficulty = menuState.difficulty;
  if (mainMenu) mainMenu.style.display = 'none';
  if (blocker) blocker.style.display = 'none';
  startGame();
  // resetGame() renders the HUD before Modes.onGameReset() applies the
  // mode's killsToUpgrade/maxUnlocked — re-render once so the objective,
  // weapon wheel and ammo reflect the freshly started mode.
  updateHUD();
});
document.getElementById('quitBtn').addEventListener('click', () => {
  state.playing = false;
  state.paused = false;
  if (document.exitPointerLock) document.exitPointerLock();
  const ps = document.getElementById('pauseScreen');
  if (ps) ps.style.display = 'none';
  if (mainMenu) mainMenu.style.display = 'none';
  if (blocker) blocker.style.display = 'flex';
});

// --- INIT ---
buildModeCards();
buildMapCards();
buildDiffCards();
bindSettings();
if (typeof applyCrosshairStyle === 'function') applyCrosshairStyle();

(function bindPauseSettings() {
  const ps = document.getElementById('pauseSensitivity');
  const pv = document.getElementById('pauseVolume');
  if (ps) {
    ps.value = String(state.settings.sensitivity || 1);
    ps.addEventListener('input', () => {
      const v = parseFloat(ps.value);
      if (!isNaN(v)) { state.settings.sensitivity = v; if (typeof saveSettings === 'function') saveSettings(); }
    });
  }
  if (pv) {
    pv.value = String(state.settings.volume != null ? state.settings.volume : 0.7);
    pv.addEventListener('input', () => {
      const v = parseFloat(pv.value);
      if (!isNaN(v)) { state.settings.volume = v; if (typeof saveSettings === 'function') saveSettings(); }
    });
  }
})();
