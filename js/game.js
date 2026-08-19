'use strict';
// --- GAME FUNCTIONS ---
function cycleWeapon(dir) {
  const max = state.maxUnlocked;
  let next = state.currentWeapon + dir;
  if (next < 0) next = max; else if (next > max) next = 0;
  switchWeapon(next);
}
function switchWeapon(idx) {
  if (idx === state.currentWeapon || idx < 0 || idx > state.maxUnlocked) return;
  state.currentWeapon = idx; state.reloading = false; updateWeaponModel(); updateHUD();
}
function fireWeapon() {
  const w = WEAPONS[state.currentWeapon];
  const now = performance.now() / 1000;
  if (state.reloading || state.dead || state.paused || state.won) return;
  if (now - state.lastFireTime < w.fireRate) return;
  if (state.ammo[state.currentWeapon] <= 0) { audio.play('empty', 0.2); reload(); return; }
  state.lastFireTime = now;
  if (w.melee) {
    audio.play('knife', 0.3);
    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    enemies.forEach(e => {
      if (e.dead) return;
      const dist = camera.position.distanceTo(e.group.position);
      if (dist < w.range) {
        const dirToEnemy = e.group.position.clone().sub(camera.position).normalize();
        if (forward.dot(dirToEnemy) > 0.5) hitEnemy(e, w.damage, false);
      }
    });
    if (currentWeaponModel) {
      const origRot = currentWeaponModel.rotation.x;
      currentWeaponModel.rotation.x = -0.5;
      setTimeout(() => { if (currentWeaponModel) currentWeaponModel.rotation.x = origRot; }, 150);
    }
    updateHUD(); return;
  }
  if (w.magSize !== Infinity) state.ammo[state.currentWeapon]--;
  if (w.type === 'projectile') {
    const projSound = w.name === 'ROCKET LAUNCHER' ? 'rocket' : w.name === 'PLASMA RIFLE' ? 'plasma' : w.name === 'GRENADE LAUNCHER' ? 'grenade' : 'crossbow';
    audio.play(projSound, 0.35);
    flashMuzzle(); spawnProjectile(w);
  } else {
    const shotSound = w.name === 'SHOTGUN' ? 'shotgun' : w.name === 'SNIPER' ? 'sniper' : w.name === 'MINIGUN' ? 'minigun' : w.name === 'RAILGUN' ? 'rail' : w.name === 'FLAMETHROWER' ? 'flame' : 'shoot';
    audio.play(shotSound, 0.3);
    flashMuzzle();
    const adsSpread = state.ads ? 0.32 : 1;
    for (let p = 0; p < w.pellets; p++) {
      const direction = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
      if (typeof applySpread === 'function') {
        const jitter = applySpread(w.spread * adsSpread, state.bloom);
        direction.x += jitter.x;
        direction.z += jitter.z;
      } else {
        direction.x += (Math.random() - 0.5) * w.spread * adsSpread;
        direction.y += (Math.random() - 0.5) * w.spread * adsSpread;
      }
      direction.normalize();
      hitscanShot(direction, w);
    }
  }
  // Recoil applies after the shot resolves so the first shot stays accurate.
  if (typeof addRecoil === 'function') addRecoil(state, w);
  if (state.ammo[state.currentWeapon] === 0 && state.reserveAmmo[state.currentWeapon] > 0) reload();
  updateHUD();
}
function flashMuzzle() {
  muzzleFlash.visible = true; state.muzzleFlashTimer = 0.05;
  if (currentWeaponModel) {
    currentWeaponModel.position.z += 0.08; currentWeaponModel.rotation.x -= 0.05;
    setTimeout(() => { if (currentWeaponModel) { currentWeaponModel.position.z = -0.5; currentWeaponModel.rotation.x = 0; } }, 80);
  }
}
function hitscanShot(direction, w) {
  const origin = camera.position.clone();
  const raycaster = new THREE.Raycaster(origin, direction, 0.1, w.range);
  const targets = mapObjects.slice();
  const enemyHitMap = [];
  enemies.forEach(e => { if (!e.dead) e.group.traverse(child => { if (child.isMesh) { targets.push(child); enemyHitMap.push({ mesh: child, enemy: e }); } }); });
  const hits = raycaster.intersectObjects(targets);
  if (hits.length > 0) {
    const hit = hits[0];
    let victim = null;
    for (const rec of enemyHitMap) if (rec.mesh === hit.object) { victim = rec.enemy; break; }
    if (victim) { const isHeadshot = hit.object === victim.head; hitEnemy(victim, isHeadshot ? w.damage * 2.5 : w.damage, isHeadshot); createImpactSpark(hit.point, 0x00e5ff); }
    else { createImpactSpark(hit.point, 0x999999); if (typeof addDecal === 'function') addDecal(hit.point); }
  }
  const tracerColor = w.name === 'RAILGUN' ? 0x66aaff : w.name === 'FLAMETHROWER' ? 0xff6622 : w.name === 'SHOTGUN' ? 0xffaa66 : 0x00e5ff;
  const tracerOp = w.name === 'FLAMETHROWER' ? 0.22 : w.name === 'RAILGUN' ? 0.85 : w.name === 'SHOTGUN' ? 0.3 : 0.5;
  if (w.name !== 'FLAMETHROWER' || Math.random() < 0.35) createTracer(origin, direction, w.range, tracerOp, tracerColor);
}

// --- PROJECTILES (crossbow bolts + rockets) ---
const projectiles = [];
function spawnProjectile(w) {
  const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
  const start = camera.position.clone().add(dir.clone().multiplyScalar(0.6));
  start.y -= 0.15;
  const isRocket = w.name === 'ROCKET LAUNCHER';
  const isPlasma = w.name === 'PLASMA RIFLE';
  const isNade = w.name === 'GRENADE LAUNCHER';
  const projColor = isRocket ? 0xcc5533 : (w.color || 0xbbbbbb);
  const geo = isRocket ? new THREE.CylinderGeometry(0.06, 0.06, 0.35, 8)
    : isPlasma ? new THREE.SphereGeometry(0.12, 8, 8)
    : isNade ? new THREE.SphereGeometry(0.1, 6, 6)
    : new THREE.CylinderGeometry(0.025, 0.025, 0.32, 6);
  const mat = new THREE.MeshStandardMaterial({
    color: projColor, metalness: isRocket ? 0.7 : 0.4, roughness: 0.3,
    emissive: (isPlasma || isRocket) ? projColor : 0x000000,
    emissiveIntensity: isPlasma ? 0.9 : isRocket ? 0.35 : 0,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(start); mesh.quaternion.copy(camera.quaternion);
  scene.add(mesh);
  let light = null;
  if (w.splash || isPlasma) { light = new THREE.PointLight(w.color || 0xff8833, 1.2, 6); light.position.copy(start); scene.add(light); }
  projectiles.push({ mesh, light, vel: dir.clone().multiplyScalar(w.speed), damage: w.damage, splash: !!w.splash, radius: w.splashRadius || 0, range: w.range, traveled: 0, age: 0, isRocket, startPos: start.clone(), gravity: isNade ? 12 : 0 });
  createTracer(start, dir, 10, 0.6, projColor);
}
function updateProjectiles(dt) {
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    p.age += dt;
    if (p.gravity) p.vel.y -= p.gravity * dt;
    p.mesh.position.add(p.vel.clone().multiplyScalar(dt));
    if (p.light) p.light.position.copy(p.mesh.position);
    p.traveled += p.vel.length() * dt;
    const pos = p.mesh.position;
    const groundHit = p.gravity ? pos.y < 0.15 : pos.y < 0;
    if (p.traveled > p.range || p.age > 8 || groundHit || pos.y > 50 || Math.abs(pos.x) > 100 || Math.abs(pos.z) > 100) {
      removeProjectile(i, p);
      if (p.splash) explode(pos, p.radius, p.damage); else createImpactSpark(pos, 0x999999);
      continue;
    }
    let hitMap = false;
    for (const c of collidables) if (c.box.containsPoint(pos)) { hitMap = true; break; }
    if (hitMap) {
      removeProjectile(i, p);
      if (p.splash) explode(pos, p.radius, p.damage); else createImpactSpark(pos, 0x999999);
      continue;
    }
    let hitEnemyObj = null;
    for (const e of enemies) { if (!e.dead && e.group.position.distanceTo(pos) < 0.9) { hitEnemyObj = e; break; } }
    if (hitEnemyObj) {
      removeProjectile(i, p);
      if (p.splash) explode(pos, p.radius, p.damage);
      else { hitEnemy(hitEnemyObj, p.damage, false); createImpactSpark(pos, 0x00e5ff); }
    }
  }
}
function removeProjectile(idx, p) {
  scene.remove(p.mesh); p.mesh.geometry.dispose(); p.mesh.material.dispose();
  if (p.light) scene.remove(p.light);
  projectiles.splice(idx, 1);
}

// --- EXPLOSIONS & PARTICLES ---
const fx = [];
const particles = [];
function explode(pos, radius, dmg) {
  audio.play('explosion', 0.5);
  enemies.forEach(e => { if (!e.dead) { const d = e.group.position.distanceTo(pos); if (d < radius) hitEnemy(e, dmg * Math.max(0.25, 1 - d / radius * 0.7), false); } });
  const pd = camera.position.distanceTo(pos);
  if (pd < radius) hurtPlayer(dmg * Math.max(0.15, 1 - pd / radius * 0.7), 'Explosion');
  if (pd < radius * 1.2 && typeof applyKnockback === 'function') {
    const kb = Math.max(0, 3 - pd);
    if (kb > 0) applyKnockback(camera, pos, kb);
  }
  const light = new THREE.PointLight(0xffaa44, 3, radius * 3); light.position.copy(pos); scene.add(light);
  const sw = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffaa44, transparent: true, opacity: 0.7, wireframe: true }));
  sw.position.copy(pos); scene.add(sw);
  let bill = null;
  if (typeof SPRITE !== 'undefined' && SPRITE.explode) {
    bill = new THREE.Sprite(new THREE.SpriteMaterial({ map: SPRITE.explode, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    bill.position.copy(pos);
    bill.scale.set(2, 2, 1);
    scene.add(bill);
  }
  fx.push({ type: 'explosion', light, sw, bill, t: 0, dur: 0.6, radius });
  for (let i = 0; i < 14; i++) {
    const vel = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.9, Math.random() - 0.5).normalize().multiplyScalar(4 + Math.random() * 8);
    spawnParticle(pos, vel, [0xff8844, 0xffaa44, 0xff5533][i % 3]);
  }
  if (pd < 35) shake(Math.max(0.15, (1 - pd / 35) * 0.6));
}
function spawnParticle(pos, vel, color) {
  if (particles.length > 80) { const old = particles.shift(); scene.remove(old.mesh); old.mesh.geometry.dispose(); old.mesh.material.dispose(); }
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.09), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 }));
  mesh.position.copy(pos); scene.add(mesh);
  particles.push({ mesh, vel, t: 0, life: 0.5 + Math.random() * 0.4 });
}
function updateFx(dt) {
  for (let i = fx.length - 1; i >= 0; i--) {
    const f = fx[i]; f.t += dt; const k = f.t / f.dur;
    f.sw.scale.setScalar(1 + k * f.radius * 2.2); f.sw.material.opacity = 0.7 * (1 - k); f.light.intensity = 3 * (1 - k);
    if (f.bill) { f.bill.scale.setScalar(1.5 + k * f.radius * 1.6); f.bill.material.opacity = 1 - k; }
    if (f.t >= f.dur) {
      scene.remove(f.light); scene.remove(f.sw); f.sw.geometry.dispose(); f.sw.material.dispose();
      if (f.bill) scene.remove(f.bill);
      fx.splice(i, 1);
    }
  }
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i]; p.t += dt; p.vel.y -= 9.8 * dt;
    p.mesh.position.add(p.vel.clone().multiplyScalar(dt));
    const k 
 = 1 - p.t / p.life; p.mesh.material.opacity = Math.max(0, k);
    if (p.t >= p.life) { scene.remove(p.mesh); p.mesh.geometry.dispose(); p.mesh.material.dispose(); particles.splice(i, 1); }
  }
}
function createImpactSpark(pos, color) {
  for (let i = 0; i < 5; i++) {
    const vel = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(2 + Math.random() * 3);
    spawnParticle(pos, vel, color);
  }
}
function shake(mag) { state.shakeMag = Math.min(1.2, Math.max(state.shakeMag, mag)); }
function hitEnemy(enemy, damage, headshot) {
  if (state.damageBoost > 0) damage *= 1.6;
  enemy.health -= damage;
  audio.play('hit', 0.3);
  const ch = document.getElementById('crosshair'); ch.classList.add('hit');
  const hm = document.getElementById('hitMarker'); hm.classList.toggle('headshot', !!headshot); hm.style.opacity = '1';
  state.hitMarkerTimer = 0.15;
  const hitPos = enemy.group.position.clone(); hitPos.y += 2.5;
  createHitNumber(hitPos, Math.round(damage), headshot);
  enemies.forEach(e => { if (!e.dead && e.group.position.distanceTo(camera.position) < 40) { e.state = 'chase'; e.alertTimer = 5; } });
  if (enemy.health <= 0) killEnemy(enemy, headshot);
  const hpFrac = Math.max(0, enemy.health / enemy.maxHealth);
  enemy.hpBar.scale.x = hpFrac;
  enemy.hpBar.material.color.setHex(hpFrac > 0.5 ? 0x44ff44 : hpFrac > 0.25 ? 0xffaa00 : 0xff4444);
  enemy.body.material.emissive.setHex(0xff0000);
  setTimeout(() => { enemy.body.material.emissive.setHex(0x000000); }, 100);
}
function killEnemy(enemy, headshot) {
  enemy.dead = true; enemy.health = 0; enemy.respawnTimer = 3 + Math.random() * 2;
  state.kills++; state.killsWithWeapon++;
  registerKillStreak();
  audio.play('kill', 0.4);
  enemy.group.rotation.x = Math.PI / 2; enemy.group.position.y = 0.3;
  const weaponName = WEAPONS[state.currentWeapon].name;
  addKillFeed('You', enemy.name, weaponName, headshot);
  if (state.killsWithWeapon >= state.killsToUpgrade && state.currentWeapon < WEAPONS.length - 1) {
    state.currentWeapon++; state.killsWithWeapon = 0;
    state.maxUnlocked = state.currentWeapon;
    state.ammo[state.currentWeapon] = WEAPONS[state.currentWeapon].magSize === Infinity ? Infinity : WEAPONS[state.currentWeapon].magSize;
    state.reserveAmmo[state.currentWeapon] = WEAPONS[state.currentWeapon].reserve === Infinity ? Infinity : WEAPONS[state.currentWeapon].reserve;
    updateWeaponModel(); audio.play('upgrade', 0.4);
    addKillFeed('⚡', 'WEAPON UPGRADE: ' + WEAPONS[state.currentWeapon].name, '', false);
  }
  if (state.currentWeapon === WEAPONS.length - 1 && state.killsWithWeapon >= state.killsToUpgrade) gameWin();
  updateHUD();
  if (window.Modes && Modes.onKill) Modes.onKill(enemy, headshot);
}


function registerKillStreak() {
  const now = performance.now() / 1000;
  if (now - (state.lastKillTime || 0) < 3.2) state.killStreak = (state.killStreak || 0) + 1;
  else state.killStreak = 1;
  state.lastKillTime = now;
  if (state.killStreak > (state.bestStreak || 0)) state.bestStreak = state.killStreak;
  if (state.killStreak >= 2) {
    audio.play('streak', 0.4);
    if (typeof showStreak === 'function') showStreak(state.killStreak);
  }
}

function hurtPlayer(damage, source) {
  if (state.dead || !state.playing) return;
  if (state.spawnProtect > 0) return;
  state.health -= damage;
  if (typeof showDamageDir === 'function') showDamageDir(source);
  audio.play('hurt', 0.3);
  const overlay = document.getElementById('damageOverlay'); overlay.style.opacity = '0.6';
  state.damageTimer = 0.3; shake(0.2);
  if (state.health <= 0) { state.health = 0; playerDeath(source || 'Unknown'); }
  updateHUD();
}
function playerDeath(killedBy) {
  state.dead = true; state.deaths++;
  document.getElementById('deathScreen').style.display = 'flex';
  document.getElementById('deathInfo').textContent = `Killed by ${killedBy}`;
  const tip = document.getElementById('deathTip');
  if (tip) {
    const tips = [
      'Tip: ADS with right-click to tighten your spread.',
      'Tip: Sprint + crouch to slide around corners.',
      'Tip: Grab the red orb for a damage boost.',
      'Tip: G throws a grenade — you carry two per life.',
      'Tip: F bashes nearby bots without spending ammo.',
      'Tip: Headshots deal 2.5× damage. Aim high.',
    ];
    tip.textContent = tips[Math.floor(Math.random() * tips.length)];
  }
  document.exitPointerLock();
  audio.play('hurt', 0.5);
  if (window.Modes && Modes.onPlayerDeath) Modes.onPlayerDeath(killedBy);
}
function respawnPlayer() {
  state.dead = false; state.health = 100; state.reloading = false;
  state.grenades = 2; state.spawnProtect = 1.2; state.ads = false; state.sliding = false;
  const w = WEAPONS[state.currentWeapon];
  state.ammo[state.currentWeapon] = w.magSize === Infinity ? Infinity : w.magSize;
  state.reserveAmmo[state.currentWeapon] = w.reserve === Infinity ? Infinity : w.reserve;
  const spawn = pickSafeSpawn();
  camera.position.set(spawn[0], 1.7, spawn[2]);
  document.getElementById('deathScreen').style.display = 'none';
  renderer.domElement.requestPointerLock(); updateHUD();
}

// Choose a spawn point that isn't embedded inside solid geometry.
function pickSafeSpawn() {
  const spawns = getMapSpawns();
  for (let tries = 0; tries < 24; tries++) {
    const s = spawns[Math.floor(Math.random() * spawns.length)];
    const box = new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(s[0], 1, s[2]), new THREE.Vector3(0.8, 1.8, 0.8));
    let blocked = false;
    for (const c of collidables) if (box.intersectsBox(c.box)) { blocked = true; break; }
    if (!blocked) return s;
  }
  return spawns[0];
}
function gameWin() {
  state.won = true; state.playing = false;
  if (typeof saveHighScore === 'function') saveHighScore(state.mode, state.kills);
  document.getElementById('victoryScreen').style.display = 'flex';
  document.getElementById('finalKills').textContent = state.kills;
  document.getElementById('gameStats').textContent = `Deaths: ${state.deaths}  |  K/D: ${(state.kills / Math.max(1, state.deaths)).toFixed(2)}  |  Weapon: GOLDEN BLADE`;
  document.exitPointerLock(); audio.play('upgrade', 0.5);
}

// --- PLAYER MOVEMENT ---
function updatePlayer(dt) {
  if (state.dead || !state.playing || state.paused) return;
  const w = WEAPONS[state.currentWeapon];
  const wantCrouch = keys['ControlLeft'] || keys['ControlRight'];
  const forward = new THREE.Vector3(-Math.sin(state.yaw), 0, -Math.cos(state.yaw));
  const right = new THREE.Vector3(Math.cos(state.yaw), 0, -Math.sin(state.yaw));
  const moveDir = new THREE.Vector3();
  if (keys['KeyW'] || keys['ArrowUp']) moveDir.add(forward);
  if (keys['KeyS'] || keys['ArrowDown']) moveDir.sub(forward);
  if (keys['KeyA'] || keys['ArrowLeft']) moveDir.sub(right);
  if (keys['KeyD'] || keys['ArrowRight']) moveDir.add(right);
  if (moveDir.length() > 0) moveDir.normalize();
  const wantSprint = (keys['ShiftLeft'] || keys['ShiftRight']) && !state.ads;
  if (!state.sliding && wantCrouch && wantSprint && moveDir.length() > 0 && state.canJump) {
    state.sliding = true;
    state.slideTimer = 0.55;
    state._slideDir = moveDir.clone();
    audio.play('slide', 0.25);
  }
  state.sprinting = wantSprint && !wantCrouch && !state.sliding;
  if (state.sliding) {
    state.slideTimer -= dt;
    if (state.slideTimer <= 0 || !wantCrouch) state.sliding = false;
  }
  state.crouching = wantCrouch || state.sliding;
  state.ads = !!(mouseRight && !state.sliding && !state.dead);
  let baseSpeed = (state.sprinting ? 10 : 6) * w.moveSpeed;
  if (state.speedBoost > 0) baseSpeed *= 1.35;
  if (state.ads) baseSpeed *= 0.72;
  let speed = state.crouching ? baseSpeed * 0.5 : baseSpeed;
  if (state.sliding) speed = 13.5 * w.moveSpeed;
  const wish = state.sliding && state._slideDir ? state._slideDir : moveDir;
  const accel = state.canJump ? 12 : 4;
  const targetX = wish.x * speed;
  const targetZ = wish.z * speed;
  state.velocity.x += (targetX - state.velocity.x) * Math.min(1, dt * accel);
  state.velocity.z += (targetZ - state.velocity.z) * Math.min(1, dt * accel);
  const newPos = camera.position.clone();
  newPos.x += state.velocity.x * dt; newPos.z += state.velocity.z * dt;
  newPos.x = Math.max(-95, Math.min(95, newPos.x)); newPos.z = Math.max(-95, Math.min(95, newPos.z));
  const playerBox = new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(newPos.x, newPos.y - 0.9, newPos.z), new THREE.Vector3(0.8, 1.8, 0.8));
  let blocked = false;
  for (const c of collidables) if (playerBox.intersectsBox(c.box)) { blocked = true; break; }
  if (!blocked) { camera.position.x = newPos.x; camera.position.z = newPos.z; }
  else {
    const slideX = camera.position.clone(); slideX.x = newPos.x;
    const boxX = new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(slideX.x, camera.position.y - 0.9, camera.position.z), new THREE.Vector3(0.8, 1.8, 0.8));
    let blockedX = false;
    for (const c of collidables) if (boxX.intersectsBox(c.box)) { blockedX = true; break; }
    if (!blockedX) camera.position.x = slideX.x;
    const slideZ = camera.position.clone(); slideZ.z = newPos.z;
    const boxZ = new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(camera.position.x, camera.position.y - 0.9, slideZ.z), new THREE.Vector3(0.8, 1.8, 0.8));
    let blockedZ = false;
    for (const c of collidables) if (boxZ.intersectsBox(c.box)) { blockedZ = true; break; }
    if (!blockedZ) camera.position.z = slideZ.z;
  }
  // Push the player out of nearby enemy bodies (separation).
  for (const e of enemies) {
    if (e.dead) continue;
    const sepDx = camera.position.x - e.group.position.x;
    const sepDz = camera.position.z - e.group.position.z;
    const sepD2 = sepDx * sepDx + sepDz * sepDz;
    if (sepD2 >= 0.9 * 0.9 || sepD2 === 0) continue;
    const sepD = Math.sqrt(sepD2);
    const push = (0.9 - sepD) / sepD;
    camera.position.x = Math.max(-95, Math.min(95, camera.position.x + sepDx * push));
    camera.position.z = Math.max(-95, Math.min(95, camera.position.z + sepDz * push));
  }
  const wasAir = !state.canJump;
  const fallSpeed = state.velocity.y;
  if (keys['Space'] && state.canJump) { state.velocity.y = 7; state.canJump = false; audio.play('jump', 0.2); }
  state.velocity.y -= 20 * dt;
  camera.position.y += state.velocity.y * dt;
  const targetEye = state.crouching ? CROUCH_HEIGHT : EYE_HEIGHT;
  if (camera.position.y <= targetEye) {
    camera.position.y = targetEye; state.velocity.y = 0; state.canJump = true;
    if (wasAir && fallSpeed < -5) { audio.play('land', 0.22); shake(0.08); }
  }
  camera.rotation.set(0, 0, 0);
  camera.rotateY(state.yaw); camera.rotateX(state.pitch);
  if (state.shakeMag > 0.001) {
    camera.rotation.x += (Math.random() - 0.5) * state.shakeMag * 0.04;
    camera.rotation.y += (Math.random() - 0.5) * state.shakeMag * 0.04;
    state.shakeMag *= (1 - dt * 4);
  } else state.shakeMag = 0;
  if (moveDir.length() > 0 && camera.position.y <= targetEye + 0.01) {
    state.stepTimer += dt * (state.sprinting ? 1.5 : 1) * (state.crouching ? 0.5 : 1);
    if (state.stepTimer > 1.8) { state.stepTimer = 0; audio.play('step', 0.1); }
  }
  if (state.damageBoost > 0) state.damageBoost = Math.max(0, state.damageBoost - dt);
  if (state.speedBoost > 0) state.speedBoost = Math.max(0, state.speedBoost - dt);
  if (state.spawnProtect > 0) state.spawnProtect = Math.max(0, state.spawnProtect - dt);
  if (mouseDown && w.auto && state.playing && !state.dead && !state.paused) fireWeapon();
}

function throwGrenade() {
  if (!state.playing || state.dead || state.paused || state.won) return;
  const now = performance.now() / 1000;
  if ((state.grenades || 0) <= 0) { audio.play('empty', 0.2); return; }
  if (now - (state.lastGrenadeTime || 0) < 0.9) return;
  state.lastGrenadeTime = now;
  state.grenades--;
  const fake = { name: 'GRENADE LAUNCHER', type: 'projectile', damage: 80, speed: 28, range: 140, splash: true, splashRadius: 6.5, color: 0x66cc33 };
  audio.play('grenade', 0.35);
  spawnProjectile(fake);
  if (typeof updateHUD === 'function') updateHUD();
}

function meleeBash() {
  if (!state.playing || state.dead || state.paused || state.won) return;
  const now = performance.now() / 1000;
  if (now - (state.lastBashTime || 0) < 0.7) return;
  state.lastBashTime = now;
  audio.play('bash', 0.35);
  const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
  enemies.forEach((e) => {
    if (e.dead) return;
    const dist = camera.position.distanceTo(e.group.position);
    if (dist < 2.4) {
      const dirToEnemy = e.group.position.clone().sub(camera.position).normalize();
      if (forward.dot(dirToEnemy) > 0.35) hitEnemy(e, 42, false);
    }
  });
  if (currentWeaponModel) {
    const orig = currentWeaponModel.rotation.z;
    currentWeaponModel.rotation.z = 0.7;
    setTimeout(() => { if (currentWeaponModel) currentWeaponModel.rotation.z = orig; }, 140);
  }
}

const decals = [];
function addDecal(pos) {
  if (decals.length > 36) {
    const old = decals.shift();
    scene.remove(old.mesh);
    old.mesh.geometry.dispose();
    old.mesh.material.dispose();
  }
  const mesh = new THREE.Mesh(
    new THREE.CircleGeometry(0.09, 6),
    new THREE.MeshBasicMaterial({ color: 0x222222, transparent: true, opacity: 0.7, depthWrite: false })
  );
  mesh.position.copy(pos);
  mesh.lookAt(camera.position);
  scene.add(mesh);
  decals.push({ mesh, t: 0 });
}


// --- MAIN GAME LOOP ---
let lastTime = 0, fpsFrames = 0, fpsTime = 0;
function gameLoop(time) {
  requestAnimationFrame(gameLoop);
  const dt = Math.min((time - lastTime) / 1000, 0.05);
  lastTime = time;
  fpsFrames++; fpsTime += dt;
  if (fpsTime >= 1) { document.getElementById('fps').textContent = `${Math.round(fpsFrames / fpsTime)} FPS`; fpsFrames = 0; fpsTime = 0; }
  if (!state.playing || state.paused) { renderer.render(scene, camera); return; }
  updatePlayer(dt);
  if (typeof decayBloom === 'function') decayBloom(state, dt);
  if (typeof updatePickups === 'function') updatePickups(dt);
  if (typeof updateViewmodel === 'function') updateViewmodel(dt);
  if (typeof updateReloadBar === 'function') updateReloadBar();
  if (typeof updateCompass === 'function') updateCompass();
  if (typeof updateScoreboard === 'function') updateScoreboard();
  if (typeof updateBoostHud === 'function') updateBoostHud();
  enemies.forEach(e => updateEnemyAI(e, dt));
  updateProjectiles(dt);
  updateFx(dt);
  if (state.health <= 25 && state.playing && !state.dead && Math.floor(time / 700) !== Math.floor((time - dt * 1000) / 700)) {
    audio.play('heartbeat', 0.2);
  }
  if (state.reloading) {
    const w = WEAPONS[state.currentWeapon];
    if (performance.now() / 1000 - state.reloadStart >= w.reloadTime) finishReload();
  }
  if (state.muzzleFlashTimer > 0) { state.muzzleFlashTimer -= dt; if (state.muzzleFlashTimer <= 0) muzzleFlash.visible = false; }
  if (state.damageTimer > 0) { state.damageTimer -= dt; if (state.damageTimer <= 0) document.getElementById('damageOverlay').style.opacity = '0'; }
  if (state.hitMarkerTimer > 0) {
    state.hitMarkerTimer -= dt;
    if (state.hitMarkerTimer <= 0) { document.getElementById('crosshair').classList.remove('hit'); document.getElementById('hitMarker').style.opacity = '0'; }
  }
  drawMinimap();
  renderer.render(scene, camera);
}

// --- GAME FLOW ---
function resetGame() {
  state.playing = true; state.paused = false; state.dead = false; state.won = false;
  state.health = 100; state.kills = 0; state.deaths = 0;
  state.currentWeapon = 0; state.killsWithWeapon = 0; state.reloading = false; state.shakeMag = 0;
  state.bloom = 0;
  state.maxUnlocked = 0;
  state.velocity.set(0, 0, 0);
  state.lastFireTime = 0;
  state.ads = false; state.sliding = false; state.slideTimer = 0;
  state.killStreak = 0; state.lastKillTime = 0;
  state.grenades = 2; state.lastGrenadeTime = 0; state.lastBashTime = 0;
  state.damageBoost = 0; state.speedBoost = 0; state.spawnProtect = 0;
  state.inspecting = false; state.scoreboard = false;
  WEAPONS.forEach((w, i) => {
    state.ammo[i] = w.magSize === Infinity ? Infinity : w.magSize;
    state.reserveAmmo[i] = w.reserve === Infinity ? Infinity : w.reserve;
  });
  document.getElementById('victoryScreen').style.display = 'none';
  document.getElementById('deathScreen').style.display = 'none';
  document.getElementById('pauseScreen').style.display = 'none';
  while (projectiles.length > 0) removeProjectile(0, projectiles[0]);
  buildMap(state.mapIndex);
  // Spawn the player on the active map's first spawn point.
  const spawn = getMapSpawns()[0];
  camera.position.set(spawn[0], 1.7, spawn[2]); state.yaw = 0; state.pitch = 0;
  updateWeaponModel(); updateHUD();
  enemies.forEach(e => respawnEnemy(e));
  if (window.Modes && Modes.onGameReset) Modes.onGameReset();
}
function startGame() { audio.init(); audio.resume(); resetGame(); document.getElementById('blocker').style.display = 'none'; document.getElementById('hud').style.display = 'block'; renderer.domElement.requestPointerLock(); }
function pauseGame() {
  if (!state.playing || state.dead || state.won) return;
  state.paused = true; document.getElementById('pauseScreen').style.display = 'flex';
  if (document.pointerLockElement) document.exitPointerLock();
}
function resumeGame() { state.paused = false; document.getElementById('pauseScreen').style.display = 'none'; audio.resume(); renderer.domElement.requestPointerLock(); }
