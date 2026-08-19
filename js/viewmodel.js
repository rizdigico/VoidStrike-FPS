'use strict';
// --- WEAPON MODELS (procedural, attached to camera) ---
const weaponGroup = new THREE.Group();
camera.add(weaponGroup);
scene.add(camera);

// Shared reference to the MINIGUN's barrel ring (null unless the minigun is equipped)
let minigunBarrelGroup = null;

// Muzzle flash — created before updateWeaponModel() so it can be tinted per weapon
const flashGeo = new THREE.SphereGeometry(0.06, 4, 4);
const flashMat = new THREE.MeshBasicMaterial({ color: 0xccffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
const muzzleFlash = new THREE.Mesh(flashGeo, flashMat);
muzzleFlash.visible = false;
camera.add(muzzleFlash);
muzzleFlash.position.set(0.25, -0.2, -0.95);
const DEFAULT_FLASH_COLOR = 0xccffff;

function createWeaponModel(weaponIndex) {
  const w = WEAPONS[weaponIndex];
  const group = new THREE.Group();

  if (w.melee) {
    // Blade
    const handle = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.15, 0.04),
      new THREE.MeshStandardMaterial({ color: 0x554433 })
    );
    handle.position.y = -0.05;
    group.add(handle);
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.03, 0.25, 0.01),
      new THREE.MeshStandardMaterial({ color: w.color, metalness: 0.9, roughness: 0.1 })
    );
    blade.position.y = 0.15;
    group.add(blade);
    if (w.name === 'GOLDEN BLADE') {
      const glow = new THREE.PointLight(0xffd700, 1.2, 4);
      glow.position.y = 0.15;
      group.add(glow);
    }
  } else if (w.name === 'MINIGUN') {
    // 6-barrel rotating cylinder (spin animated below) + long center barrel + ammo box
    const barrelRing = new THREE.Group();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const barrel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.018, 0.55, 8),
        new THREE.MeshStandardMaterial({ color: 0x2a2a2a, metalness: 0.9, roughness: 0.3 })
      );
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(Math.cos(a) * 0.05, Math.sin(a) * 0.05, -0.6);
      barrelRing.add(barrel);
    }
    minigunBarrelGroup = barrelRing;
    group.add(barrelRing);
    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.03, 0.8, 10),
      new THREE.MeshStandardMaterial({ color: 0x333333, metalness: 0.9, roughness: 0.3 })
    );
    core.rotation.x = Math.PI / 2; core.position.z = -0.65; group.add(core);
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.09, 0.11, 0.5),
      new THREE.MeshStandardMaterial({ color: w.color, metalness: 0.8, roughness: 0.35 })
    );
    body.position.z = -0.2; group.add(body);
    const ammoBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.16, 0.16),
      new THREE.MeshStandardMaterial({ color: 0x2a2a2a, metalness: 0.7, roughness: 0.4 })
    );
    ammoBox.position.set(0, -0.14, -0.12); group.add(ammoBox);
    const grip = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.12, 0.06),
      new THREE.MeshStandardMaterial({ color: 0x1f1f1f, metalness: 0.5, roughness: 0.6 })
    );
    grip.position.set(0, -0.1, 0.02); grip.rotation.x = -0.25; group.add(grip);
  } else if (w.name === 'PLASMA RIFLE') {
    // Sleek tube with a glowing teal core + energy cells
    const tube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.045, 0.8, 12),
      new THREE.MeshStandardMaterial({ color: 0x22333a, metalness: 0.7, roughness: 0.3 })
    );
    tube.rotation.x = Math.PI / 2; tube.position.z = -0.4; group.add(tube);
    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, 0.55, 8),
      new THREE.MeshStandardMaterial({ color: 0x00ffcc, emissive: 0x00ffcc, emissiveIntensity: 1.6, roughness: 0.4 })
    );
    core.rotation.x = Math.PI / 2; core.position.z = -0.35; group.add(core);
    const glow = new THREE.PointLight(0x00ffcc, 0.8, 3);
    glow.position.z = -0.35; group.add(glow);
    for (let i = 0; i < 3; i++) {
      const cell = new THREE.Mesh(
        new THREE.BoxGeometry(0.03, 0.05, 0.05),
        new THREE.MeshStandardMaterial({ color: 0x00ffcc, emissive: 0x00ffcc, emissiveIntensity: 1.2, roughness: 0.4 })
      );
      cell.position.set(0.055, 0.02, -0.15 - i * 0.09);
      group.add(cell);
    }
    const stock = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.05, 0.2),
      new THREE.MeshStandardMaterial({ color: 0x22333a, metalness: 0.6, roughness: 0.4 })
    );
    stock.position.set(0, -0.01, 0.18); group.add(stock);
  } else if (w.name === 'GRENADE LAUNCHER') {
    // Chunky under-slung fat barrel + drum magazine (olive/dark green)
    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 0.75, 10),
      new THREE.MeshStandardMaterial({ color: w.color, metalness: 0.35, roughness: 0.5 })
    );
    barrel.rotation.x = Math.PI / 2; barrel.position.z = -0.35; group.add(barrel);
    const muzzle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.07, 0.08, 10),
      new THREE.MeshStandardMaterial({ color: 0x2f3a24, metalness: 0.4, roughness: 0.5 })
    );
    muzzle.rotation.x = Math.PI / 2; muzzle.position.z = -0.68; group.add(muzzle);
    const drum = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 0.09, 12),
      new THREE.MeshStandardMaterial({ color: 0x2f3a24, metalness: 0.4, roughness: 0.5 })
    );
    drum.rotation.x = Math.PI / 2; drum.position.set(0, -0.11, -0.25); group.add(drum);
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.07, 0.07, 0.45),
      new THREE.MeshStandardMaterial({ color: w.color, metalness: 0.3, roughness: 0.5 })
    );
    body.position.z = -0.1; group.add(body);
    const grip = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.14, 0.06),
      new THREE.MeshStandardMaterial({ color: 0x2f3a24, metalness: 0.4, roughness: 0.5 })
    );
    grip.position.set(0, -0.08, 0.05); grip.rotation.x = -0.2; group.add(grip);
    const sight = new THREE.Mesh(
      new THREE.BoxGeometry(0.025, 0.05, 0.05),
      new THREE.MeshStandardMaterial({ color: 0x2f3a24, metalness: 0.5, roughness: 0.5 })
    );
    sight.position.set(0, 0.06, -0.35); group.add(sight);
  } else if (w.name === 'SHOTGUN') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.7), new THREE.MeshStandardMaterial({ color: w.color, metalness: 0.5 }));
    body.position.z = -0.35; group.add(body);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.4, 8), new THREE.MeshStandardMaterial({ color: 0x333333, metalness: 0.9 }));
    barrel.rotation.x = Math.PI / 2; barrel.position.z = -0.7; group.add(barrel);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 0.2), new THREE.MeshStandardMaterial({ color: 0x664422 }));
    stock.position.set(0, -0.02, 0.1); group.add(stock);
  } else if (w.name === 'SNIPER') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, 0.9), new THREE.MeshStandardMaterial({ color: w.color, metalness: 0.5 }));
    body.position.z = -0.45; group.add(body);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.5, 8), new THREE.MeshStandardMaterial({ color: 0x333333, metalness: 0.9 }));
    barrel.rotation.x = Math.PI / 2; barrel.position.z = -0.95; group.add(barrel);
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.15, 8), new THREE.MeshStandardMaterial({ color: 0x222222, metalness: 0.9 }));
    scope.position.set(0, 0.05, -0.4); scope.rotation.z = Math.PI / 2; group.add(scope);
  } else if (w.name === 'RIFLE') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.65), new THREE.MeshStandardMaterial({ color: w.color, metalness: 0.5 }));
    body.position.z = -0.33; group.add(body);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.3, 8), new THREE.MeshStandardMaterial({ color: 0x333333, metalness: 0.9 }));
    barrel.rotation.x = Math.PI / 2; barrel.position.z = -0.65; group.add(barrel);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 0.04), new THREE.MeshStandardMaterial({ color: 0x333333 }));
    mag.position.set(0, -0.08, -0.25); group.add(mag);
  } else if (w.name === 'SMG') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.45), new THREE.MeshStandardMaterial({ color: w.color, metalness: 0.5 }));
    body.position.z = -0.23; group.add(body);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.15, 8), new THREE.MeshStandardMaterial({ color: 0x333333, metalness: 0.9 }));
    barrel.rotation.x = Math.PI / 2; barrel.position.z = -0.4; group.add(barrel);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.15), new THREE.MeshStandardMaterial({ color: 0x444444 }));
    stock.position.set(0, 0, 0.15); group.add(stock);
  } else if (w.name === 'CROSSBOW') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.6), new THREE.MeshStandardMaterial({ color: w.color, metalness: 0.4 }));
    body.position.z = -0.3; group.add(body);
    const limbs = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.04, 0.04), new THREE.MeshStandardMaterial({ color: 0x6b5632 }));
    limbs.position.set(0, 0.02, -0.55); group.add(limbs);
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.25, 6), new THREE.MeshStandardMaterial({ color: 0xcccccc, metalness: 0.8 }));
    bolt.rotation.x = Math.PI / 2; bolt.position.z = -0.72; group.add(bolt);
  } else if (w.name === 'ROCKET LAUNCHER') {
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.9, 10), new THREE.MeshStandardMaterial({ color: w.color, metalness: 0.6 }));
    tube.rotation.x = Math.PI / 2; tube.position.z = -0.45; group.add(tube);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.14, 0.06), new THREE.MeshStandardMaterial({ color: 0x333333 }));
    grip.position.set(0, -0.09, -0.15); group.add(grip);
    const sight = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.06, 0.03), new THREE.MeshStandardMaterial({ color: 0x222222 }));
    sight.position.set(0, 0.06, 0.1); group.add(sight);
  } else if (w.name === 'RAILGUN') {
    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(0.045, 0.045, 0.95),
      new THREE.MeshStandardMaterial({ color: 0x1a2433, metalness: 0.8, roughness: 0.25 })
    );
    rail.position.z = -0.48; group.add(rail);
    const coil = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.04, 0.7, 10),
      new THREE.MeshStandardMaterial({ color: 0x66aaff, emissive: 0x2266aa, emissiveIntensity: 1.1, metalness: 0.6, roughness: 0.3 })
    );
    coil.rotation.x = Math.PI / 2; coil.position.z = -0.45; group.add(coil);
    const glow = new THREE.PointLight(0x66aaff, 0.7, 3);
    glow.position.z = -0.7; group.add(glow);
    const stock = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.06, 0.18),
      new THREE.MeshStandardMaterial({ color: 0x1a2433, metalness: 0.6, roughness: 0.4 })
    );
    stock.position.set(0, -0.02, 0.16); group.add(stock);
  } else if (w.name === 'FLAMETHROWER') {
    const tank = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.07, 0.28, 10),
      new THREE.MeshStandardMaterial({ color: 0x444444, metalness: 0.7, roughness: 0.35 })
    );
    tank.position.set(0, -0.02, -0.05); group.add(tank);
    const nozzle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.05, 0.45, 8),
      new THREE.MeshStandardMaterial({ color: w.color, metalness: 0.4, roughness: 0.45 })
    );
    nozzle.rotation.x = Math.PI / 2; nozzle.position.z = -0.4; group.add(nozzle);
    const pilot = new THREE.Mesh(
      new THREE.SphereGeometry(0.03, 6, 6),
      new THREE.MeshStandardMaterial({ color: 0xffaa33, emissive: 0xff6622, emissiveIntensity: 1.4 })
    );
    pilot.position.z = -0.64; group.add(pilot);
    const grip = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.13, 0.06),
      new THREE.MeshStandardMaterial({ color: 0x2a2a2a })
    );
    grip.position.set(0, -0.1, 0.08); grip.rotation.x = -0.2; group.add(grip);
  } else { // PISTOL
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.06, 0.2), new THREE.MeshStandardMaterial({ color: w.color, metalness: 0.6 }));
    body.position.z = -0.1; group.add(body);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.1, 0.04), new THREE.MeshStandardMaterial({ color: 0x333333 }));
    grip.position.set(0, -0.06, 0); grip.rotation.x = -0.2; group.add(grip);
  }

  group.position.set(0.25, -0.25, -0.5);
  return group;
}

let currentWeaponModel = null;
function updateWeaponModel() {
  if (currentWeaponModel) weaponGroup.remove(currentWeaponModel);
  currentWeaponModel = createWeaponModel(state.currentWeapon);
  weaponGroup.add(currentWeaponModel);
  // Per-weapon muzzle flash tint (optional w.flashColor; existing weapons keep the default)
  const w = WEAPONS[state.currentWeapon];
  muzzleFlash.material.color.setHex(w.flashColor !== undefined ? w.flashColor : DEFAULT_FLASH_COLOR);
}
updateWeaponModel();

// Shoulder-mounted flashlight (intensity driven by map darkness + setting).
const flashlight = new THREE.SpotLight(0xcce8ff, 0.0, 48, 0.42, 0.5, 1);
flashlight.position.set(0.15, -0.05, 0.1);
const flashlightTarget = new THREE.Object3D();
flashlightTarget.position.set(0, 0, -1);
camera.add(flashlight);
camera.add(flashlightTarget);
flashlight.target = flashlightTarget;

let _adsAmount = 0;
function updateViewmodel(dt) {
  const w = WEAPONS[state.currentWeapon];
  const wantAds = !!(state.ads && !state.sliding && !w.melee);
  _adsAmount += ((wantAds ? 1 : 0) - _adsAmount) * Math.min(1, (dt || 0.016) * 10);

  if (currentWeaponModel) {
    const hipX = 0.25, hipY = -0.25, hipZ = -0.5;
    const adsX = 0.0, adsY = -0.16, adsZ = -0.38;
    currentWeaponModel.position.x = hipX + (adsX - hipX) * _adsAmount;
    currentWeaponModel.position.z = hipZ + (adsZ - hipZ) * _adsAmount;
    const moving = (keys['KeyW'] || keys['KeyS'] || keys['KeyA'] || keys['KeyD']) && camera.position.y <= EYE_HEIGHT + 0.01;
    const bobAmt = (moving ? 0.006 : 0.0015) * (1 - _adsAmount * 0.85);
    const bobSpd = moving ? 8 : 2;
    currentWeaponModel.position.y = (hipY + (adsY - hipY) * _adsAmount) + Math.sin(performance.now() / 1000 * bobSpd) * bobAmt;
    if (state.reloading) {
      currentWeaponModel.rotation.x = -0.55;
      currentWeaponModel.rotation.z = 0.25;
    } else if (state.inspecting) {
      currentWeaponModel.rotation.y = Math.sin(performance.now() / 400) * 0.8;
      currentWeaponModel.rotation.x = 0.25;
    } else {
      currentWeaponModel.rotation.y = 0;
      currentWeaponModel.rotation.z = 0;
    }
  }

  if (minigunBarrelGroup && currentWeaponModel && minigunBarrelGroup.parent === currentWeaponModel) {
    const spinning = mouseDown && !state.reloading && w.name === 'MINIGUN';
    minigunBarrelGroup.rotation.z += spinning ? 0.48 : 0.02;
  }

  const dark = (typeof getCurrentMap === 'function' && getCurrentMap() && getCurrentMap().fogDensity > 0.008) ? 1.15 : 0.28;
  flashlight.intensity = (state.settings.flashlight !== false && state.playing && !state.dead) ? dark : 0;

  const baseFov = (state.settings && state.settings.fov) || 75;
  let targetFov = baseFov;
  if (wantAds) targetFov = (w.name === 'SNIPER' || w.name === 'RAILGUN') ? 28 : Math.max(48, baseFov - 22);
  else if (state.sprinting && !state.ads) targetFov = baseFov + 6;
  camera.fov += (targetFov - camera.fov) * Math.min(1, (dt || 0.016) * 9);
  camera.updateProjectionMatrix();

  const scope = document.getElementById('scopeOverlay');
  if (scope) {
    const show = wantAds && _adsAmount > 0.65 && (w.name === 'SNIPER' || w.name === 'RAILGUN');
    scope.classList.toggle('on', show);
  }
}

(function animateMinigun() {
  requestAnimationFrame(animateMinigun);
  if (!state.playing || state.paused) {
    if (minigunBarrelGroup && currentWeaponModel && minigunBarrelGroup.parent === currentWeaponModel) {
      minigunBarrelGroup.rotation.z += 0.02;
    }
  }
})();
