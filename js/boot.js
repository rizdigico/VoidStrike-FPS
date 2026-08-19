'use strict';
// --- EVENT WIRING ---
document.getElementById('startBtn').addEventListener('click', () => { state.mode = 'classic'; state.mapIndex = 0; state.difficulty = 'normal'; startGame(); });
document.getElementById('respawnBtn').addEventListener('click', () => { if (!state.paused) respawnPlayer(); });
document.getElementById('playAgainBtn').addEventListener('click', () => { resetGame(); document.getElementById('victoryScreen').style.display = 'none'; document.getElementById('hud').style.display = 'block'; renderer.domElement.requestPointerLock(); });
document.getElementById('resumeBtn').addEventListener('click', resumeGame);
document.addEventListener('pointerlockchange', () => {
  if (!document.pointerLockElement && state.playing && !state.dead && !state.won && !state.paused) pauseGame();
});
renderer.domElement.addEventListener('click', () => {
  if (state.playing && !state.dead && !state.won && !document.pointerLockElement) {
    const p = renderer.domElement.requestPointerLock && renderer.domElement.requestPointerLock();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  }
});
(function offerFullWindow() {
  const btn = document.getElementById('openTabBtn');
  if (!btn) return;
  try {
    if (window.self !== window.top) {
      btn.style.display = 'inline-block';
      btn.href = window.location.href;
    }
  } catch (e) {
    btn.style.display = 'inline-block';
    btn.href = window.location.href;
  }
})();
window.addEventListener('resize', () => { camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); renderer.setSize(window.innerWidth, window.innerHeight); });

// --- TEST / DEBUG HOOK ---
window.VS = {
  get state() { return state; },
  WEAPONS, enemies, projectiles,
  startGame,
  fire: fireWeapon,
  switchTo: switchWeapon,
  cycleWeapon,
  reload,
  hurt: (d, src) => hurtPlayer(d, src || 'TEST'),
  kill: (i) => killEnemy(enemies[i], false),
  explode: (x, y, z, r, dmg) => explode(new THREE.Vector3(x, y, z), r || 7, dmg || 110),
  respawn: respawnPlayer,
  pauseGame, resumeGame,
  updateHUD,
  getCamera: () => ({ x: camera.position.x, y: camera.position.y, z: camera.position.z }),
  stepOnce: (dt) => { const d = dt || 0.016; updatePlayer(d); enemies.forEach(e => updateEnemyAI(e, d)); updateProjectiles(d); updateFx(d); if (typeof updatePickups === 'function') updatePickups(d); if (typeof updateViewmodel === 'function') updateViewmodel(d); },
  throwGrenade: () => { if (typeof throwGrenade === 'function') throwGrenade(); },
  bash: () => { if (typeof meleeBash === 'function') meleeBash(); },
  setMode: (m) => { state.mode = m; },
  setMap: (i) => { state.mapIndex = i; },
  setDifficulty: (d) => { state.difficulty = d; },
  teleport: (x, y, z) => { camera.position.set(x, y, z); state.yaw = 0; state.pitch = 0; },
  getMapInfo: () => ({ id: getCurrentMap().id, name: getCurrentMap().name, index: currentMapIndex, count: MAPS.length }),
  getModesInfo: () => (window.Modes && Modes.getInfo) ? Modes.getInfo() : null,
};
requestAnimationFrame(gameLoop);
updateHUD();
