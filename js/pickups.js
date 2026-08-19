'use strict';
// --- WORLD PICKUPS (health / ammo / damage / speed) ---
// Positions live on each map (`MAPS[i].pickups`) so arenas can place orbs
// away from spawn corners and the deterministic E2E combat spots.

var pickups = [];

const PICKUP_DEFAULTS = [
  [36, 16, 'health'], [-36, -16, 'health'], [58, -46, 'ammo'], [-58, 46, 'ammo'],
  [22, 52, 'damage'], [-22, -52, 'speed'], [76, 26, 'health'], [-76, -26, 'ammo'],
];

function clearPickups() {
  for (let i = 0; i < pickups.length; i++) {
    const p = pickups[i];
    scene.remove(p.group);
    p.group.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose && m.dispose());
        else if (o.material.dispose) o.material.dispose();
      }
    });
  }
  pickups.length = 0;
}

function addPickup(x, z, kind) {
  const group = new THREE.Group();
  const colors = { health: 0x44ff88, ammo: 0xffcc33, damage: 0xff3355, speed: 0x44aaff };
  const color = colors[kind] || 0xffffff;
  const geo = kind === 'health'
    ? new THREE.OctahedronGeometry(0.34, 0)
    : kind === 'damage'
      ? new THREE.TetrahedronGeometry(0.38, 0)
      : kind === 'speed'
        ? new THREE.ConeGeometry(0.28, 0.55, 6)
        : new THREE.BoxGeometry(0.42, 0.42, 0.42);
  const mat = new THREE.MeshStandardMaterial({
    color, emissive: color, emissiveIntensity: 0.75, metalness: 0.35, roughness: 0.35,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 1.15;
  group.add(mesh);
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.42, 0.025, 6, 16),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55 })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.08;
  group.add(ring);
  const light = new THREE.PointLight(color, 0.55, 7);
  light.position.y = 1.15;
  group.add(light);
  group.position.set(x, 0, z);
  scene.add(group);
  pickups.push({
    group, mesh, ring, kind, alive: true, respawn: 0, x, z,
    bob: Math.random() * Math.PI * 2,
  });
}

function spawnPickups() {
  clearPickups();
  const map = (typeof getCurrentMap === 'function') ? getCurrentMap() : null;
  const list = (map && map.pickups && map.pickups.length) ? map.pickups : PICKUP_DEFAULTS;
  for (let i = 0; i < list.length; i++) {
    const row = list[i];
    if (!row || row.length < 3) continue;
    addPickup(row[0], row[1], row[2]);
  }
}

function updatePickups(dt) {
  if (!state.playing || state.paused || state.dead || state.won) return;
  const px = camera.position.x;
  const pz = camera.position.z;
  for (let i = 0; i < pickups.length; i++) {
    const p = pickups[i];
    if (!p.alive) {
      p.respawn -= dt;
      if (p.respawn <= 0) {
        p.alive = true;
        p.group.visible = true;
      }
      continue;
    }
    p.bob += dt * 2.4;
    p.mesh.position.y = 1.15 + Math.sin(p.bob) * 0.16;
    p.mesh.rotation.y += dt * 1.7;
    if (p.ring) p.ring.rotation.z += dt * 0.8;
    const dx = px - p.x;
    const dz = pz - p.z;
    if (dx * dx + dz * dz < 1.55) collectPickup(p);
  }
}

function collectPickup(p) {
  p.alive = false;
  p.group.visible = false;
  p.respawn = 16;
  if (p.kind === 'health') {
    const before = state.health;
    state.health = Math.min(100, state.health + 35);
    audio.play('heal', 0.4);
    if (typeof toastPickup === 'function') toastPickup(state.health > before ? '+35 HP' : 'HP FULL');
  } else if (p.kind === 'ammo') {
    for (let i = 0; i <= state.maxUnlocked && i < WEAPONS.length; i++) {
      const w = WEAPONS[i];
      if (w.magSize === Infinity) continue;
      state.ammo[i] = w.magSize;
      state.reserveAmmo[i] = w.reserve;
    }
    audio.play('pickup', 0.4);
    if (typeof toastPickup === 'function') toastPickup('AMMO REFILL');
  } else if (p.kind === 'damage') {
    state.damageBoost = 8;
    audio.play('upgrade', 0.35);
    if (typeof toastPickup === 'function') toastPickup('DAMAGE ×1.6');
  } else if (p.kind === 'speed') {
    state.speedBoost = 8;
    audio.play('upgrade', 0.35);
    if (typeof toastPickup === 'function') toastPickup('SPEED UP');
  }
  if (typeof updateHUD === 'function') updateHUD();
}

// Rebuild orbs whenever the arena is rebuilt.
const _origBuildMapForPickups = buildMap;
buildMap = function (index) {
  const result = _origBuildMapForPickups(index);
  spawnPickups();
  return result;
};

spawnPickups();
