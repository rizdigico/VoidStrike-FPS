'use strict';
// --- GAME MODES (hooks called by game.js: onKill / onPlayerDeath / onGameReset) ---
// game.js guards every call with `window.Modes && ...`, so this file is safe to
// be absent. Non-classic modes set state.killsToUpgrade = 9999 on reset so the
// classic gun-game ladder never fires its own victory in game.js.

const MODE_SCORE_TARGET = 20;   // deathmatch: first to 20 kills
const MODE_WAVE_TOTAL = 5;      // survival: 5 waves
const MODE_WAVE_SECONDS = 30;   // survival: 30 seconds per wave
const MODE_LIVES_TOTAL = 3;     // survival: 3 lives
const MODE_TIMED_SECONDS = 60;  // timed: 60 second kill race
const DIFF_MULT = { easy: 0.8, normal: 1, hard: 1.3 };

// Per-mode runtime state. Classic and timed read their score from state.kills;
// deathmatch tracks its own score; survival tracks wave + lives.
const modeState = { score: 0, wave: 1, lives: MODE_LIVES_TOTAL, timeLeft: MODE_TIMED_SECONDS };

let modeTimer = null;    // setInterval for survival waves / timed countdown
let bannerTimer = null;  // setTimeout for the wave/status banner
let respawnTimer = null; // setTimeout for survival auto-respawn

// --- Self-contained DOM (unique mode- ids, appended to document.body) ---
function ensureModeEl(id, tag, cssText) {
  let el = document.getElementById(id);
  if (!el) {
    el = document.createElement(tag || 'div');
    el.id = id;
    el.style.cssText = cssText;
    document.body.appendChild(el);
  }
  return el;
}

const BANNER_STYLE = 'position:fixed;top:36%;left:50%;transform:translate(-50%,-50%);z-index:150;pointer-events:none;color:#ffd700;font-size:60px;font-weight:900;letter-spacing:8px;text-transform:uppercase;text-shadow:0 0 30px rgba(255,215,0,0.8),0 0 80px rgba(255,215,0,0.4);font-family:"Segoe UI",Roboto,Arial,sans-serif;white-space:nowrap;display:none;';
const BADGE_STYLE = 'position:fixed;top:64px;right:28px;z-index:100;pointer-events:none;background:rgba(2,8,20,0.8);border-radius:4px;padding:6px 16px;font-size:16px;font-weight:800;letter-spacing:1px;font-family:"Segoe UI",Roboto,Arial,sans-serif;display:none;';

function showBanner(text, ms) {
  const b = ensureModeEl('mode-banner', 'div', BANNER_STYLE);
  b.textContent = text;
  b.style.display = 'block';
  if (bannerTimer) clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => { b.style.display = 'none'; bannerTimer = null; }, ms || 2000);
}
function hideBanner() {
  if (bannerTimer) { clearTimeout(bannerTimer); bannerTimer = null; }
  const b = document.getElementById('mode-banner');
  if (b) b.style.display = 'none';
}

function getScoreBadge() { return ensureModeEl('mode-score', 'div', BADGE_STYLE + 'border:1px solid rgba(255,215,0,0.5);color:#ffd700;'); }
function getTimerBadge() { return ensureModeEl('mode-timer', 'div', BADGE_STYLE + 'border:1px solid rgba(0,229,255,0.5);color:#00e5ff;'); }
function hideBadge(id) { const el = document.getElementById(id); if (el) el.style.display = 'none'; }

function getGameOver() {
  const ov = ensureModeEl('mode-over', 'div',
    'position:fixed;inset:0;z-index:300;display:none;flex-direction:column;align-items:center;justify-content:center;color:#fff;text-align:center;background:radial-gradient(ellipse at center,rgba(10,14,30,0.94) 0%,rgba(2,3,10,0.98) 70%);font-family:"Segoe UI",Roboto,Arial,sans-serif;');
  if (!ov.firstChild) {
    const title = document.createElement('div');
    title.style.cssText = 'font-size:60px;font-weight:900;letter-spacing:10px;text-transform:uppercase;color:#ff2d95;text-shadow:0 0 40px rgba(255,45,149,0.6);';
    title.textContent = 'MISSION FAILED';
    const stats = document.createElement('div');
    stats.id = 'mode-over-stats';
    stats.style.cssText = 'color:#9aa7c7;font-size:17px;margin-top:12px;';
    const btn = document.createElement('button');
    btn.id = 'modeRestartBtn';
    btn.style.cssText = 'margin-top:28px;padding:14px 52px;font-size:18px;font-weight:800;letter-spacing:3px;color:#02122a;background:linear-gradient(135deg,#ff2d95,#cc0055);box-shadow:0 0 24px rgba(255,45,149,0.4);border:none;cursor:pointer;text-transform:uppercase;border-radius:4px;font-family:inherit;';
    btn.textContent = 'PLAY AGAIN';
    btn.addEventListener('click', () => {
      resetGame();
      hideGameOver();
      renderer.domElement.requestPointerLock();
    });
    ov.appendChild(title); ov.appendChild(stats); ov.appendChild(btn);
  }
  return ov;
}
function showGameOver(statsText) {
  const ov = getGameOver();
  ov.querySelector('#mode-over-stats').textContent = statsText;
  ov.style.display = 'flex';
}
function hideGameOver() {
  const ov = document.getElementById('mode-over');
  if (ov) ov.style.display = 'none';
}

// --- Timer helpers ---
function stopModeTimer() {
  if (modeTimer !== null) { clearInterval(modeTimer); modeTimer = null; }
}
function startModeTimer(fn, ms) {
  stopModeTimer();
  modeTimer = setInterval(fn, ms);
}
function clearRespawnTimer() {
  if (respawnTimer !== null) { clearTimeout(respawnTimer); respawnTimer = null; }
}

// --- Survival helpers ---
function applyWaveBuff() {
  const mult = DIFF_MULT[state.difficulty] || 1;
  const hp = Math.round((100 + (modeState.wave - 1) * 25) * mult);
  enemies.forEach(e => { e.maxHealth = hp; e.health = hp; });
}
function refillWeaponAmmo() {
  const i = state.currentWeapon;
  const w = WEAPONS[i];
  state.ammo[i] = w.magSize === Infinity ? Infinity : w.magSize;
  state.reserveAmmo[i] = w.reserve === Infinity ? Infinity : w.reserve;
}
function startSurvivalWaves() {
  startModeTimer(() => {
    if (state.mode !== 'survival' || !state.playing || state.won || state.dead) return;
    modeState.wave++;
    if (modeState.wave > MODE_WAVE_TOTAL) {
      stopModeTimer();
      gameWin();
      return;
    }
    applyWaveBuff();
    refillWeaponAmmo();
    updateHUD();
    showBanner('WAVE ' + modeState.wave + '/' + MODE_WAVE_TOTAL, 2000);
  }, MODE_WAVE_SECONDS * 1000);
}
function startTimedCountdown() {
  startModeTimer(() => {
    if (state.mode !== 'timed' || !state.playing || state.won || state.dead) return;
    modeState.timeLeft--;
    getTimerBadge().textContent = 'TIME ' + modeState.timeLeft;
    if (typeof updateHUD === 'function') updateHUD();
    if (modeState.timeLeft <= 0) {
      stopModeTimer();
      gameWin();
    }
  }, 1000);
}

// --- Public API (guarded hooks + info) ---
const Modes = {
  MODE_DEFS: [
    { id: 'classic', name: 'Classic', desc: 'Gun-game ladder — every kill upgrades your arsenal. Land the final kill with the GOLDEN BLADE.' },
    { id: 'deathmatch', name: 'Deathmatch', desc: 'Free-for-all. First to 20 kills wins — all weapons unlocked.' },
    { id: 'survival', name: 'Survival', desc: 'Hold the line through 5 waves of 30 seconds with 3 lives. Enemies toughen up every wave.' },
    { id: 'timed', name: 'Timed', desc: 'Kill race — rack up as many kills as possible in 60 seconds.' },
  ],

  onGameReset() {
    stopModeTimer();
    clearRespawnTimer();
    hideBanner();
    hideGameOver();
    hideBadge('mode-score');
    hideBadge('mode-timer');
    const m = state.mode;
    if (m !== 'deathmatch' && m !== 'survival' && m !== 'timed') {
      // classic (default): pure gun-game ladder, hooks are no-ops
      state.killsToUpgrade = 1;
      return;
    }
    state.killsToUpgrade = 9999; // disable the classic ladder victory in game.js
    modeState.score = 0;
    modeState.wave = 1;
    modeState.lives = MODE_LIVES_TOTAL;
    modeState.timeLeft = MODE_TIMED_SECONDS;
    if (m === 'deathmatch') {
      state.maxUnlocked = WEAPONS.length - 1; // all weapons free
      getScoreBadge().textContent = 'SCORE 0/' + MODE_SCORE_TARGET;
      getScoreBadge().style.display = 'block';
      showBanner('FIRST TO ' + MODE_SCORE_TARGET, 2000);
    } else if (m === 'survival') {
      state.maxUnlocked = WEAPONS.length - 1; // all weapons free
      applyWaveBuff();
      refillWeaponAmmo();
      showBanner('WAVE 1/' + MODE_WAVE_TOTAL, 2000);
      startSurvivalWaves();
    } else { // timed
      state.maxUnlocked = WEAPONS.length - 1; // all weapons free
      getTimerBadge().textContent = 'TIME ' + modeState.timeLeft;
      getTimerBadge().style.display = 'block';
      startTimedCountdown();
    }
  },

  onKill(enemy, headshot) {
    if (!state.playing || state.won) return;
    if (state.mode === 'deathmatch') {
      modeState.score++;
      getScoreBadge().textContent = 'SCORE ' + modeState.score + '/' + MODE_SCORE_TARGET;
      if (modeState.score >= MODE_SCORE_TARGET) gameWin();
    }
    // survival & timed read their score from state.kills (already on the HUD)
  },

  onPlayerDeath(killedBy) {
    if (!state.playing) return;
    if (state.mode === 'survival') {
      modeState.lives--;
      if (modeState.lives <= 0) {
        stopModeTimer();
        clearRespawnTimer();
        state.won = true;
        state.playing = false;
        document.exitPointerLock();
        document.getElementById('deathScreen').style.display = 'none';
        showGameOver('WAVE ' + modeState.wave + '/' + MODE_WAVE_TOTAL + '  |  KILLS: ' + state.kills + '  |  DEATHS: ' + state.deaths);
      } else {
        showBanner(modeState.lives + (modeState.lives === 1 ? ' LIFE' : ' LIVES') + ' LEFT', 2000);
        clearRespawnTimer();
        respawnTimer = setTimeout(() => {
          respawnTimer = null;
          if (state.dead && state.playing && !state.won && state.mode === 'survival') respawnPlayer();
        }, 1200);
      }
    }
    // deathmatch & timed: default death screen + RESPAWN button
  },

  getInfo() {
    let score = state.kills;
    if (state.mode === 'deathmatch') score = modeState.score;
    return {
      mode: state.mode,
      score,
      wave: modeState.wave,
      lives: modeState.lives,
      timeLeft: modeState.timeLeft,
    };
  },

  getObjective() {
    if (state.mode === 'deathmatch') return 'FIRST TO 20  ·  ' + modeState.score + '/20';
    if (state.mode === 'survival') return 'WAVE ' + modeState.wave + '/5  ·  ' + modeState.lives + ' LIVES  ·  ' + state.kills + ' KILLS';
    if (state.mode === 'timed') return state.kills + ' KILLS  ·  ' + modeState.timeLeft + 's LEFT';
    return '';
  },
};

window.Modes = Modes;
