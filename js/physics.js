'use strict';
// --- PHYSICS HELPERS (pure global helpers, no DOM) ---
// Loaded as a classic script (see index.html script order). Depends on the
// globals established by core.js / maps.js: THREE, mapObjects, collidables.

// True when nothing blocks the straight line between fromVec3 and toVec3.
// Uses a Raycaster against mapObjects; any hit strictly closer than the
// target distance counts as blocking. (Enemy LOS fix lives in entities.js.)
function lineOfSight(fromVec3, toVec3) {
  const dir = new THREE.Vector3().subVectors(toVec3, fromVec3);
  const dist = dir.length();
  if (dist < 0.1) return true;
  dir.normalize();
  const ray = new THREE.Raycaster(fromVec3, dir, 0.1, dist);
  const hits = ray.intersectObjects(mapObjects);
  return hits.length === 0 || hits[0].distance >= dist;
}

// Nudges obj.position horizontally away from fromVec3 by `strength` units.
// Clamped to world bounds (+/-95) with the same Box3 slide-snap pattern that
// updatePlayer uses against collidables. Only x/z are modified.
function applyKnockback(obj, fromVec3, strength) {
  const dx = obj.position.x - fromVec3.x;
  const dz = obj.position.z - fromVec3.z;
  const dist = Math.max(0.001, Math.sqrt(dx * dx + dz * dz));
  const nx = dx / dist;
  const nz = dz / dist;
  const newPos = obj.position.clone();
  newPos.x += nx * strength;
  newPos.z += nz * strength;
  newPos.x = Math.max(-95, Math.min(95, newPos.x));
  newPos.z = Math.max(-95, Math.min(95, newPos.z));
  const box = new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(newPos.x, newPos.y - 0.9, newPos.z), new THREE.Vector3(0.8, 1.8, 0.8));
  let blocked = false;
  for (const c of collidables) if (box.intersectsBox(c.box)) { blocked = true; break; }
  if (!blocked) { obj.position.x = newPos.x; obj.position.z = newPos.z; return; }
  const slideX = obj.position.clone(); slideX.x = newPos.x;
  const boxX = new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(slideX.x, slideX.y - 0.9, slideX.z), new THREE.Vector3(0.8, 1.8, 0.8));
  let blockedX = false;
  for (const c of collidables) if (boxX.intersectsBox(c.box)) { blockedX = true; break; }
  if (!blockedX) obj.position.x = slideX.x;
  const slideZ = obj.position.clone(); slideZ.z = newPos.z;
  const boxZ = new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(slideZ.x, slideZ.y - 0.9, slideZ.z), new THREE.Vector3(0.8, 1.8, 0.8));
  let blockedZ = false;
  for (const c of collidables) if (boxZ.intersectsBox(c.box)) { blockedZ = true; break; }
  if (!blockedZ) obj.position.z = slideZ.z;
}

// Small view kick after firing: pitch rises with damage, bloom grows with
// weapon spread. Both clamped (pitch +/-1.4, bloom 0.12).
function addRecoil(stateObj, weapon) {
  stateObj.pitch += 0.004 + weapon.damage * 0.00012;
  if (stateObj.pitch > 1.4) stateObj.pitch = 1.4;
  if (stateObj.pitch < -1.4) stateObj.pitch = -1.4;
  stateObj.bloom = (stateObj.bloom || 0) + weapon.spread * 0.6;
  if (stateObj.bloom > 0.12) stateObj.bloom = 0.12;
}

// Bloom decays back to zero over time.
function decayBloom(stateObj, dt) {
  const b = (stateObj.bloom || 0) - dt * 0.25;
  stateObj.bloom = b > 0 ? b : 0;
}

// Returns a THREE.Vector3 whose x/z are jitter amounts (y = 0) scaled by
// baseSpread * (1 + bloom * 2). Add it to the shot direction and normalize.
function applySpread(baseSpread, bloom, rng) {
  const r = rng || Math.random;
  const jitter = baseSpread * (1 + (bloom || 0) * 2);
  return new THREE.Vector3((r() - 0.5) * jitter, 0, (r() - 0.5) * jitter);
}
