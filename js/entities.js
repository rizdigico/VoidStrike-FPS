'use strict';
const enemies = [];
const ENEMY_COUNT = 8;
const BOT_NAMES = ['Wraith', 'Viper', 'Ghost', 'Phantom', 'Wolfe', 'Havok', 'Raven', 'Cobra', 'Blaze', 'Frost', 'Shadow', 'Nyx'];

// --- ENEMY CLASSES & DIFFICULTY ---
// speed/dmg/fireRate are [min, max] jitter ranges; accuracy is a base hit chance
// that difficulty tweaks. fireRange is the engagement distance per class.
const ENEMY_CLASSES = {
  grunt:  { hp: 100, speed: [3.0, 4.2], dmg: [6, 12],  fireRate: [0.45, 0.8],  accuracy: 0.60, spread: 0.09, fireRange: 45 },
  rusher: { hp: 70,  speed: [6.0, 7.2], dmg: [4, 8],   fireRate: [0.18, 0.35], accuracy: 0.40, spread: 0.13, fireRange: 12 },
  tank:   { hp: 220, speed: [1.8, 2.4], dmg: [14, 22], fireRate: [0.9, 1.4],   accuracy: 0.50, spread: 0.10, fireRange: 35 },
  sniper: { hp: 90,  speed: [2.2, 3.2], dmg: [22, 32], fireRate: [1.2, 1.8],   accuracy: 0.90, spread: 0.02, fireRange: 90 },
};
// Deterministic roster per difficulty; index picks from the roster (with
// per-enemy stat jitter applied later).
const ENEMY_ROSTERS = {
  easy:   ['grunt', 'rusher', 'grunt', 'sniper', 'grunt', 'rusher', 'grunt', 'grunt'],
  normal: ['grunt', 'rusher', 'grunt', 'tank', 'grunt', 'sniper', 'rusher', 'sniper'],
  hard:   ['tank', 'sniper', 'rusher', 'tank', 'sniper', 'rusher', 'sniper', 'grunt'],
};
const DIFFICULTY_SCALING = {
  easy:   { hp: 0.8, dmg: 0.8, acc: -0.15, fire: 1.2 },
  normal: { hp: 1.0, dmg: 1.0, acc: 0,     fire: 1.0 },
  hard:   { hp: 1.4, dmg: 1.25, acc: 0.1,  fire: 0.85 },
};
const CLASS_COLORS = { grunt: null, rusher: 0xc2334a, tank: 0x2e3448, sniper: 0x33507c };
const CLASS_ACCENTS = { grunt: 0x00e5ff, rusher: 0xff5533, tank: 0xffaa33, sniper: 0x66eeff };

function enemyClassFor(index) {
  const roster = ENEMY_ROSTERS[state.difficulty] || ENEMY_ROSTERS.normal;
  return roster[index % roster.length];
}

function applyEnemyClass(enemy, index) {
  const cls = enemyClassFor(index);
  const def = ENEMY_CLASSES[cls];
  const diff = DIFFICULTY_SCALING[state.difficulty] || DIFFICULTY_SCALING.normal;
  enemy.class = cls;
  enemy.maxHealth = Math.round(def.hp * diff.hp);
  enemy.health = enemy.maxHealth;
  enemy.speed = def.speed[0] + Math.random() * (def.speed[1] - def.speed[0]);
  enemy.dmg = (def.dmg[0] + Math.random() * (def.dmg[1] - def.dmg[0])) * diff.dmg;
  enemy.fireRate = (def.fireRate[0] + Math.random() * (def.fireRate[1] - def.fireRate[0])) * diff.fire;
  enemy.accuracy = Math.max(0.12, Math.min(0.98, def.accuracy + diff.acc));
  enemy.spread = def.spread * (state.difficulty === 'easy' ? 1.3 : state.difficulty === 'hard' ? 0.85 : 1);
  enemy.fireRange = def.fireRange;
  enemy.lastHealth = enemy.maxHealth;
}

function applyEnemyLook(enemy) {
  const base = CLASS_COLORS[enemy.class] || 0x2a3150;
  const accent = CLASS_ACCENTS[enemy.class];
  const bodyColor = enemy.class === 'grunt'
    ? new THREE.Color().setHSL((enemy.index * 0.11 + 0.03) % 1, 0.7, 0.35)
    : new THREE.Color(base);
  enemy.body.material.color.copy(bodyColor);
  enemy.body.material.emissive.setHex(0x000000);
  if (Array.isArray(enemy.head.material) && enemy.head.material[5]) enemy.head.material[5].emissive.setHex(accent);
}

function createEnemy(index) {
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x2a3150, roughness: 0.55, metalness: 0.25, map: TEX.armor || null });
  const legMat = new THREE.MeshStandardMaterial({ color: 0x1a1e30, roughness: 0.7, map: TEX.armor || null });
  const padMat = new THREE.MeshStandardMaterial({ color: 0x151a2c, roughness: 0.45, metalness: 0.5, map: TEX.metal || null });
  const weaponMat = new THREE.MeshStandardMaterial({ color: 0x3a4156, roughness: 0.35, metalness: 0.7 });
  const headMat = new THREE.MeshStandardMaterial({ color: 0x1c2233, roughness: 0.5, metalness: 0.3 });
  const visorMat = new THREE.MeshStandardMaterial({
    color: 0x0a0e1a, roughness: 0.2, metalness: 0.7, emissive: 0x00e5ff, emissiveIntensity: 0.8,
  });

  // Legs — geometry offset so the mesh origin is the hip pivot (swing looks natural)
  const legGeo = new THREE.BoxGeometry(0.34, 0.72, 0.34);
  legGeo.translate(0, -0.36, 0);
  const lLeg = new THREE.Mesh(legGeo, legMat); lLeg.position.set(-0.15, 0.72, 0); lLeg.castShadow = true; group.add(lLeg);
  const rLeg = new THREE.Mesh(legGeo, legMat); rLeg.position.set(0.15, 0.72, 0); rLeg.castShadow = true; group.add(rLeg);

  // Hip/pelvis plate — static block that also guarantees a low-body hit zone
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.4, 0.36), padMat);
  pelvis.position.set(0, 0.35, 0); pelvis.castShadow = true; group.add(pelvis);

  // Torso — slightly tapered boxy chest (4-segment cylinder, faces aligned to axes)
  const torsoGeo = new THREE.CylinderGeometry(0.5, 0.36, 0.78, 4, 1);
  torsoGeo.rotateY(Math.PI / 4);
  const body = new THREE.Mesh(torsoGeo, bodyMat);
  body.position.y = 1.26; body.castShadow = true; group.add(body);

  // Neck
  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.14), padMat);
  neck.position.set(0, 1.7, 0); group.add(neck);

  // Head — helmet box with an emissive visor on the front (-z) face.
  // Single mesh on purpose: the raycaster hits `head`, so it stays the headshot target.
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.36), [headMat, headMat, headMat, headMat, headMat, visorMat]);
  head.position.y = 1.85; head.castShadow = true; group.add(head);

  // Shoulder pads
  const padGeo = new THREE.BoxGeometry(0.3, 0.16, 0.42);
  const lPad = new THREE.Mesh(padGeo, padMat); lPad.position.set(-0.36, 1.56, 0); group.add(lPad);
  const rPad = new THREE.Mesh(padGeo, padMat); rPad.position.set(0.36, 1.56, 0); group.add(rPad);

  // Arms — geometry offset so the mesh origin is the shoulder pivot
  const armGeo = new THREE.BoxGeometry(0.2, 0.7, 0.2);
  armGeo.translate(0, -0.35, 0);
  const lArm = new THREE.Mesh(armGeo, bodyMat); lArm.position.set(-0.53, 1.56, 0); group.add(lArm);
  const rArm = new THREE.Mesh(armGeo, bodyMat); rArm.position.set(0.53, 1.56, 0); group.add(rArm);

  // Weapon — rifle held in both hands
  const weapon = new THREE.Group();
  const rifleBody = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.13, 0.8), weaponMat);
  rifleBody.position.set(0.2, 1.32, -0.4); weapon.add(rifleBody);
  const rifleBarrel = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.35), weaponMat);
  rifleBarrel.position.set(0.2, 1.32, -0.95); weapon.add(rifleBarrel);
  const rifleStock = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.2), weaponMat);
  rifleStock.position.set(0.2, 1.3, -0.05); weapon.add(rifleStock);
  group.add(weapon);

  // Health bar billboards above the head
  const hpBarBg = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.12), new THREE.MeshBasicMaterial({ color: 0x333333 }));
  hpBarBg.position.y = 2.3; group.add(hpBarBg);
  const hpBar = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.08), new THREE.MeshBasicMaterial({ color: 0x44ff44 }));
  hpBar.position.set(0, 2.3, 0.01); group.add(hpBar);

  const spawn = getMapSpawns()[Math.floor(Math.random() * getMapSpawns().length)];
  group.position.set(spawn[0], spawn[1], spawn[2]);
  scene.add(group);

  const enemy = {
    group, body, head, hpBar, hpBarBg, lArm, rArm, lLeg, rLeg,
    name: BOT_NAMES[index % BOT_NAMES.length] + '_' + (index + 1),
    index,
    health: 100, maxHealth: 100,
    state: 'patrol', speed: 3, fireRate: 0.6,
    lastFire: 0, lastSeen: 0,
    patrolTarget: new THREE.Vector3(Math.random() * 160 - 80, 0, Math.random() * 160 - 80),
    patrolTimer: 0, velocity: new THREE.Vector3(),
    dead: false, respawnTimer: 0, alertTimer: 0,
    strafeDir: Math.random() > 0.5 ? 1 : -1, strafeTimer: 0,
    animT: 0, losBlockedTimer: 0,
  };
  applyEnemyClass(enemy, index);
  applyEnemyLook(enemy);
  return enemy;
}

for (let i = 0; i < ENEMY_COUNT; i++) enemies.push(createEnemy(i));

// --- ENEMY AI ---
function updateEnemyAI(enemy, dt) {
  if (enemy.dead) { enemy.respawnTimer -= dt; if (enemy.respawnTimer <= 0) respawnEnemy(enemy); return; }
  const pos = enemy.group.position;
  const playerPos = camera.position.clone(); playerPos.y = 0;
  const enemyPos = pos.clone(); enemyPos.y = 0;
  const toPlayer = playerPos.clone().sub(enemyPos);
  const distToPlayer = toPlayer.length();
  const dirToPlayer = toPlayer.clone().normalize();
  enemy.group.rotation.y = Math.atan2(dirToPlayer.x, dirToPlayer.z);
  enemy.hpBar.lookAt(camera.position); enemy.hpBarBg.lookAt(camera.position);
  const now = performance.now() / 1000;
  // Alert when this enemy is damaged (game.js hitEnemy also alerts nearby;
  // this internal lastHealth check is a safety net that never relies on it)
  if (enemy.health < enemy.lastHealth) enemy.alertTimer = Math.max(enemy.alertTimer, 3);
  enemy.lastHealth = enemy.health;
  if (enemy.alertTimer > 0) { enemy.alertTimer -= dt; enemy.state = 'chase'; enemy.losBlockedTimer = 0; }
  // Line-of-sight tracking
  let canSee = false;
  if (distToPlayer < 50) {
    const rayDir = playerPos.clone().sub(enemyPos).normalize();
    const ray = new THREE.Raycaster(enemyPos.clone().add(new THREE.Vector3(0, 1.5, 0)), rayDir, 0, distToPlayer);
    const hits = ray.intersectObjects(mapObjects);
    canSee = hits.length === 0 || hits[0].distance > distToPlayer - 1;
    if (canSee) { enemy.state = 'chase'; enemy.lastSeen = now; enemy.losBlockedTimer = 0; }
  }
  // Give up on a chase if the player has been out of sight for a while
  if (!canSee && enemy.alertTimer <= 0) {
    enemy.losBlockedTimer += dt;
    if (enemy.state === 'chase' && enemy.losBlockedTimer > 2.5) {
      enemy.state = 'patrol';
      enemy.patrolTarget.set(Math.random() * 160 - 80, 0, Math.random() * 160 - 80);
      enemy.patrolTimer = now;
    }
  }
  let moving = false;
  switch (enemy.state) {
    case 'patrol': {
      const toPat = enemy.patrolTarget.clone().sub(enemyPos);
      if (toPat.length() < 2 || now - enemy.patrolTimer > 10) { enemy.patrolTarget.set(Math.random() * 160 - 80, 0, Math.random() * 160 - 80); enemy.patrolTimer = now; }
      moveEnemy(enemy, toPat.normalize(), enemy.speed * 0.5, dt); moving = true;
      break;
    }
    case 'chase': {
      enemy.strafeTimer -= dt;
      if (enemy.strafeTimer <= 0) { enemy.strafeDir *= -1; enemy.strafeTimer = 1 + Math.random() * 2; }
      const strafeVec = new THREE.Vector3(-dirToPlayer.z, 0, dirToPlayer.x).multiplyScalar(enemy.strafeDir);
      const cls = enemy.class;
      // Per-class distance bands: rushers close in, snipers keep their range
      const keepFar = cls === 'sniper' ? 15 : cls === 'rusher' ? 4 : cls === 'tank' ? 6 : 8;
      const keepNear = cls === 'sniper' ? 45 : cls === 'rusher' ? 14 : 20;
      const fleeing = enemy.health < enemy.maxHealth * 0.28 && cls !== 'tank' && distToPlayer < 14;
      if (fleeing) { moving = true; moveEnemy(enemy, dirToPlayer.clone().negate(), enemy.speed * 0.95, dt); }
      else if (distToPlayer > keepNear) { moving = true; moveEnemy(enemy, dirToPlayer, enemy.speed, dt); }
      else if (distToPlayer < keepFar) { moving = true; moveEnemy(enemy, dirToPlayer.clone().negate(), enemy.speed * 0.7, dt); }
      moveEnemy(enemy, strafeVec, enemy.speed * 0.4, dt); moving = true;
      if (now - enemy.lastFire > enemy.fireRate && distToPlayer < enemy.fireRange) { enemyShoot(enemy, dirToPlayer); enemy.lastFire = now; }
      break;
    }
  }
  enemy.animT += dt * (moving ? 8 : 2);
  const swing = moving ? Math.sin(enemy.animT) * 0.5 : 0;
  const breathe = Math.sin(enemy.animT * 0.35) * 0.03;
  enemy.lArm.rotation.x = swing * 0.25;
  enemy.rArm.rotation.x = -swing * 0.25;
  enemy.lLeg.rotation.x = moving ? -swing * 0.8 : 0;
  enemy.rLeg.rotation.x = moving ? swing * 0.8 : 0;
  if (enemy.body) enemy.body.scale.y = 1 + breathe;
  const hpFrac = Math.max(0, enemy.health / enemy.maxHealth);
  enemy.hpBar.scale.x = hpFrac;
  enemySeparation(enemy);
}
function moveEnemy(enemy, direction, speed, dt) {
  if (speed <= 0) return;
  const tryMove = (dirX, dirZ, spd) => {
    const newPos = enemy.group.position.clone();
    newPos.x += dirX * spd * dt; newPos.z += dirZ * spd * dt;
    newPos.x = Math.max(-95, Math.min(95, newPos.x)); newPos.z = Math.max(-95, Math.min(95, newPos.z));
    const enemyBox = new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(newPos.x, 1, newPos.z), new THREE.Vector3(1, 2, 1));
    for (const c of collidables) if (enemyBox.intersectsBox(c.box)) return false;
    enemy.group.position.x = newPos.x; enemy.group.position.z = newPos.z;
    return true;
  };
  if (tryMove(direction.x, direction.z, speed)) return;
  if (tryMove(-direction.z, direction.x, speed * 0.85)) return;
  tryMove(direction.z, -direction.x, speed * 0.85);
}
function enemySeparation(enemy) {
  const p = enemy.group.position;
  for (const other of enemies) {
    if (other === enemy || other.dead) continue;
    const o = other.group.position;
    const dx = p.x - o.x, dz = p.z - o.z;
    const d = Math.sqrt(dx * dx + dz * dz);
    if (d > 0.001 && d < 1.2) {
      const push = (1.2 - d) * 0.5;
      const nx = Math.max(-95, Math.min(95, p.x + (dx / d) * push));
      const nz = Math.max(-95, Math.min(95, p.z + (dz / d) * push));
      const box = new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(nx, 1, nz), new THREE.Vector3(1, 2, 1));
      let blocked = false;
      for (const c of collidables) if (box.intersectsBox(c.box)) { blocked = true; break; }
      if (!blocked) { p.x = nx; p.z = nz; }
    }
  }
}
function enemyShoot(enemy, dir) {
  const eye = enemy.group.position.clone(); eye.y += 1.5;
  const toPlayer = camera.position.clone().sub(eye);
  const distToPlayer = toPlayer.length();
  const dirToPlayer = toPlayer.clone().normalize();
  // Wall check: ray from the enemy eye toward the player. If the map blocks the
  // line before the player, the shot hits the wall (tracer stops there, no damage).
  const ray = new THREE.Raycaster(eye, dirToPlayer, 0.1, distToPlayer);
  const hits = ray.intersectObjects(mapObjects);
  if (hits.length > 0 && hits[0].distance < distToPlayer - 0.6) {
    createTracer(eye, dirToPlayer, hits[0].distance, 0.3);
    audio.play('shoot', 0.15);
    return;
  }
  // Clear line of sight — apply class/difficulty spread and roll to hit
  dir.x += (Math.random() - 0.5) * enemy.spread;
  dir.y += (Math.random() - 0.5) * enemy.spread * 0.5;
  dir.z += (Math.random() - 0.5) * enemy.spread;
  dir.normalize();
  const damage = enemy.dmg * (0.85 + Math.random() * 0.3);
  const hitChance = Math.max(0.08, enemy.accuracy * Math.max(0.2, 1 - distToPlayer / 120));
  if (Math.random() < hitChance) hurtPlayer(damage, enemy.name);
  createTracer(eye, dir, 60, 0.3);
  audio.play('shoot', 0.15);
}
function respawnEnemy(enemy) {
  applyEnemyClass(enemy, enemy.index);
  applyEnemyLook(enemy);
  enemy.dead = false;
  enemy.lastFire = 0; enemy.lastSeen = 0; enemy.alertTimer = 0; enemy.losBlockedTimer = 0;
  enemy.animT = 0; enemy.strafeTimer = 0;
  enemy.strafeDir = Math.random() > 0.5 ? 1 : -1;
  const spawn = getMapSpawns()[Math.floor(Math.random() * getMapSpawns().length)];
  enemy.group.position.set(spawn[0], spawn[1], spawn[2]);
  enemy.group.rotation.set(0, 0, 0);
  enemy.hpBar.scale.x = 1; enemy.hpBar.material.color.setHex(0x44ff44);
  enemy.state = 'patrol'; enemy.patrolTimer = 0;
  enemy.patrolTarget.set(Math.random() * 160 - 80, 0, Math.random() * 160 - 80);
}
