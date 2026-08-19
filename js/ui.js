'use strict';
// --- HUD RENDERING ---
function createHitNumber(position, damage, headshot) {
  const canvas = document.createElement('canvas'); canvas.width = 128; canvas.height = 64;
  const ctx = canvas.getContext('2d'); ctx.font = 'bold 40px Arial'; ctx.textAlign = 'center';
  ctx.fillStyle = headshot ? '#ffd700' : '#ffffff'; ctx.strokeStyle = '#000000'; ctx.lineWidth = 3;
  const text = (headshot ? '★ ' : '') + damage;
  ctx.strokeText(text, 64, 44); ctx.fillText(text, 64, 44);
  const texture = new THREE.CanvasTexture(canvas);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true }));
  sprite.position.copy(position); sprite.scale.set(2, 1, 1); scene.add(sprite);
  const startTime = performance.now();
  function animateHit() {
    const elapsed = (performance.now() - startTime) / 1000;
    if (elapsed > 0.8) { scene.remove(sprite); sprite.material.map.dispose(); sprite.material.dispose(); return; }
    sprite.position.y += 0.02; sprite.material.opacity = 1 - elapsed / 0.8;
    requestAnimationFrame(animateHit);
  }
  animateHit();
}
function createTracer(start, direction, range, opacity = 0.5, color = 0x00e5ff) {
  const end = start.clone().add(direction.clone().multiplyScalar(Math.min(range, 60)));
  const geometry = new THREE.BufferGeometry().setFromPoints([start, end]);
  const material = new THREE.LineBasicMaterial({ color, transparent: true, opacity });
  const line = new THREE.Line(geometry, material); scene.add(line);
  const startTime = performance.now();
  function fadeTracer() {
    const elapsed = (performance.now() - startTime) / 1000;
    if (elapsed > 0.1) { scene.remove(line); geometry.dispose(); material.dispose(); return; }
    material.opacity = opacity * (1 - elapsed / 0.1);
    requestAnimationFrame(fadeTracer);
  }
  fadeTracer();
}
function reload() {
  const w = WEAPONS[state.currentWeapon];
  if (w.magSize === Infinity || state.reloading || state.dead || state.paused) return;
  if (state.ammo[state.currentWeapon] >= w.magSize) return;
  if (state.reserveAmmo[state.currentWeapon] <= 0) return;
  state.reloading = true; state.reloadStart = performance.now() / 1000;
  audio.play('reload', 0.3);
}
function finishReload() {
  const w = WEAPONS[state.currentWeapon];
  const needed = w.magSize - state.ammo[state.currentWeapon];
  const available = Math.min(needed, state.reserveAmmo[state.currentWeapon]);
  state.ammo[state.currentWeapon] += available; state.reserveAmmo[state.currentWeapon] -= available;
  state.reloading = false; updateHUD();
}
function addKillFeed(killer, victim, weapon, headshot = false) {
  const feed = document.getElementById('killFeed');
  const entry = document.createElement('div');
  entry.className = 'kill-entry' + (headshot ? ' headshot' : '');
  entry.innerHTML = `<span class="killer">${killer}</span>${weapon ? `<span class="weapon-icon">[${weapon}]</span>` : ''}<span class="victim">${victim}</span>${headshot ? ' ★' : ''}`;
  feed.appendChild(entry);
  setTimeout(() => entry.remove(), 3500);
}

// --- CROSSHAIR STYLE (driven by state.settings.crosshair: 'cross' | 'dot' | 'none') ---
function applyCrosshairStyle() {
  const ch = document.getElementById('crosshair');
  if (!ch) return;
  const style = (state.settings && state.settings.crosshair) || 'cross';
  ch.classList.remove('style-cross', 'style-dot', 'style-none');
  ch.classList.add('style-' + style);
  const bloom = state.bloom || 0;
  const size = 26 + bloom * 90 + (state.ads ? -8 : 0);
  ch.style.width = Math.max(10, size) + 'px';
  ch.style.height = Math.max(10, size) + 'px';
}

// Objective text for non-classic modes (classic keeps its exact ladder text).
function modeObjectiveText() {
  const modes = (typeof Modes !== 'undefined') ? Modes : (window.Modes || null);
  if (modes && typeof modes.getObjective === 'function') {
    try { const t = modes.getObjective(); if (t) return String(t); } catch (e) { /* fall through */ }
  }
  if (modes && modes.MODE_DEFS) {
    const defs = Array.isArray(modes.MODE_DEFS)
      ? modes.MODE_DEFS
      : Object.keys(modes.MODE_DEFS).map((k) => modes.MODE_DEFS[k]);
    for (let i = 0; i < defs.length; i++) {
      const d = defs[i];
      if (d && (d.id === state.mode || d.name === state.mode)) return String(d.name || d.id).toUpperCase();
    }
  }
  return String(state.mode).toUpperCase() + ' MODE';
}

function updateHUD() {
  const w = WEAPONS[state.currentWeapon];

  // Health: width + color transition, low-health pulse.
  const healthWrap = document.getElementById('healthWrap');
  const healthFill = document.getElementById('healthFill');
  const healthText = document.getElementById('healthText');
  const hp = Math.max(0, Math.min(100, state.health));
  const frac = hp / 100;
  let c1 = '#00e5ff', c2 = '#00ff88';
  if (frac <= 0.25) { c1 = '#ff2d95'; c2 = '#ff3344'; }
  else if (frac <= 0.5) { c1 = '#ffaa00'; c2 = '#ff5533'; }
  healthFill.style.width = hp + '%';
  healthFill.style.background = 'linear-gradient(90deg, ' + c1 + ', ' + c2 + ')';
  healthFill.style.boxShadow = '0 0 12px ' + (frac <= 0.5 ? 'rgba(255,80,60,0.6)' : 'rgba(0,255,136,0.45)');
  healthText.textContent = Math.round(hp) + ' HP';
  healthWrap.classList.toggle('low', frac <= 0.25);

  // Ammo: low-mag warning (red when mag <= 20% for finite mags).
  const ammoWrap = document.getElementById('ammoWrap');
  document.getElementById('ammoCount').textContent = w.magSize === Infinity ? '∞' : state.ammo[state.currentWeapon];
  document.getElementById('ammoReserve').textContent = w.reserve === Infinity ? '∞' : state.reserveAmmo[state.currentWeapon];
  document.getElementById('weaponName').textContent = w.name;
  ammoWrap.classList.toggle('low', w.magSize !== Infinity && state.ammo[state.currentWeapon] <= Math.ceil(w.magSize * 0.2));
  document.getElementById('killCount').textContent = state.kills;

  // Objective: golden-blade line, classic ladder, or mode-specific text.
  const obj = document.getElementById('objective');
  if (state.currentWeapon >= WEAPONS.length - 1) {
    obj.innerHTML = '<span class="gold">KILL WITH THE GOLDEN BLADE TO CLAIM VICTORY</span>';
  } else if (state.mode && state.mode !== 'classic') {
    obj.textContent = modeObjectiveText();
  } else {
    const next = WEAPONS[state.currentWeapon + 1].name;
    const need = state.killsToUpgrade - state.killsWithWeapon;
    obj.innerHTML = need + (need === 1 ? ' KILL' : ' KILLS') + ' TO UNLOCK <span class="weapon">' + next + '</span>';
  }

  // Weapon wheel: unlocked / active / locked states with per-weapon colors.
  const wheel = document.getElementById('weaponWheel');
  wheel.innerHTML = '';
  WEAPONS.forEach((wp, i) => {
    const slot = document.createElement('div');
    const unlocked = i <= state.maxUnlocked;
    slot.className = 'weapon-slot' + (i === state.currentWeapon ? ' active' : '') + (unlocked ? '' : ' locked');
    const colorHex = '#' + ('000000' + wp.color.toString(16)).slice(-6);
    const keyLabel = i < 9 ? String(i + 1) : ['0', '-', '=', '[', ']'][i - 9] || String(i + 1);
    let inner = '<span class="key">' + keyLabel + '</span>';
    inner += '<span class="wdot" style="background:' + colorHex + ';color:' + colorHex + '"></span>';
    inner += '<span class="wname">' + wp.name + '</span>';
    if (!unlocked) inner += '<span class="wlock">LOCKED</span>';
    else if (wp.type !== 'melee' && wp.magSize !== Infinity) inner += '<span class="wammo">' + state.ammo[i] + '/' + state.reserveAmmo[i] + '</span>';
    slot.innerHTML = inner;
    wheel.appendChild(slot);
  });

  applyCrosshairStyle();
  const gEl = document.getElementById('grenadeHud');
  if (gEl) gEl.textContent = 'G  ×' + (state.grenades == null ? 2 : state.grenades);
}

function updateReloadBar() {
  const bar = document.getElementById('reloadBar');
  const fill = document.getElementById('reloadFill');
  if (!bar || !fill) return;
  if (!state.reloading) { bar.style.opacity = '0'; return; }
  const w = WEAPONS[state.currentWeapon];
  const t = performance.now() / 1000 - state.reloadStart;
  const k = w.reloadTime > 0 ? Math.min(1, t / w.reloadTime) : 1;
  bar.style.opacity = '1';
  fill.style.width = (k * 100) + '%';
}

function toastPickup(text) {
  const el = document.getElementById('pickupToast');
  if (!el) return;
  el.textContent = text;
  el.classList.remove('show');
  void el.offsetWidth;
  el.classList.add('show');
}

function showStreak(n) {
  const el = document.getElementById('streakBanner');
  if (!el) return;
  const names = { 2: 'DOUBLE KILL', 3: 'TRIPLE KILL', 4: 'MEGA KILL', 5: 'UNSTOPPABLE', 6: 'GODLIKE' };
  el.textContent = names[n] || (n + ' KILL STREAK');
  el.classList.remove('show');
  void el.offsetWidth;
  el.classList.add('show');
}

function showDamageDir(source) {
  const wrap = document.getElementById('dmgIndicator');
  if (!wrap) return;
  let from = null;
  if (source && typeof source === 'string') {
    for (let i = 0; i < enemies.length; i++) {
      if (enemies[i].name === source && !enemies[i].dead) { from = enemies[i].group.position; break; }
    }
  }
  if (!from) return;
  const dx = from.x - camera.position.x;
  const dz = from.z - camera.position.z;
  let ang = Math.atan2(dx, dz) - state.yaw;
  const tick = document.createElement('div');
  tick.className = 'dmg-tick';
  tick.style.transform = 'translate(-50%,-50%) rotate(' + (ang * 180 / Math.PI) + 'deg)';
  wrap.appendChild(tick);
  setTimeout(() => tick.remove(), 650);
}

function updateCompass() {
  const el = document.getElementById('compass');
  if (!el) return;
  const deg = ((-state.yaw * 180 / Math.PI) % 360 + 360) % 360;
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const idx = Math.round(deg / 45) % 8;
  el.textContent = dirs[idx] + '  ' + Math.round(deg) + '°';
}

function updateScoreboard() {
  const el = document.getElementById('scoreboard');
  if (!el) return;
  if (!state.scoreboard || !state.playing || state.paused) { el.style.display = 'none'; return; }
  el.style.display = 'block';
  let html = '<div class="sb-title">VOIDSTRIKE</div><div class="sb-row you"><span>YOU</span><span>' + state.kills + ' K</span><span>' + state.deaths + ' D</span><span>' + Math.round(state.health) + ' HP</span></div>';
  enemies.forEach((e) => {
    html += '<div class="sb-row' + (e.dead ? ' dead' : '') + '"><span>' + e.name + '</span><span>' + String(e.class || 'bot').toUpperCase() + '</span><span>' + Math.max(0, Math.round(e.health)) + ' HP</span></div>';
  });
  el.innerHTML = html;
}

function updateBoostHud() {
  const el = document.getElementById('boostHud');
  if (!el) return;
  const bits = [];
  if (state.damageBoost > 0) bits.push('DMG ' + state.damageBoost.toFixed(1) + 's');
  if (state.speedBoost > 0) bits.push('SPD ' + state.speedBoost.toFixed(1) + 's');
  if (state.spawnProtect > 0) bits.push('SHIELD');
  el.textContent = bits.join('  ·  ');
  el.style.opacity = bits.length ? '1' : '0';
}


// --- MINIMAP ---
function drawMinimap() {
  const canvas = document.getElementById('minimapCanvas');
  const ctx = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  const scale = w / 200;
  const playerX = camera.position.x, playerZ = camera.position.z;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(2,8,20,0.55)'; ctx.fillRect(0, 0, w, h);
  // subtle grid
  ctx.strokeStyle = 'rgba(0,229,255,0.08)'; ctx.lineWidth = 1;
  for (let gx = 0; gx <= w; gx += 25) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, h); ctx.stroke(); }
  for (let gy = 0; gy <= h; gy += 25) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(w, gy); ctx.stroke(); }
  // walls
  ctx.fillStyle = 'rgba(110,150,210,0.5)';
  collidables.forEach(c => {
    const cx = (c.box.min.x + c.box.max.x) / 2, cz = (c.box.min.z + c.box.max.z) / 2;
    const cw = (c.box.max.x - c.box.min.x) * scale, cd = (c.box.max.z - c.box.min.z) * scale;
    ctx.fillRect((cx - playerX) * scale + w / 2 - cw / 2, (cz - playerZ) * scale + h / 2 - cd / 2, cw, cd);
  });
  if (typeof pickups !== 'undefined') {
    pickups.forEach((p) => {
      if (!p.alive) return;
      const pxp = (p.x - playerX) * scale + w / 2;
      const pzp = (p.z - playerZ) * scale + h / 2;
      ctx.fillStyle = p.kind === 'health' ? '#44ff88' : p.kind === 'ammo' ? '#ffcc33' : p.kind === 'damage' ? '#ff3355' : '#44aaff';
      ctx.beginPath(); ctx.arc(pxp, pzp, 2.2, 0, Math.PI * 2); ctx.fill();
    });
  }
  // enemies (size scales with distance)
  enemies.forEach(e => {
    if (e.dead) return;
    const dx = e.group.position.x - playerX, dz = e.group.position.z - playerZ;
    const ex = dx * scale + w / 2, ez = dz * scale + h / 2;
    const dist = Math.max(1, Math.sqrt(dx * dx + dz * dz));
    const r = Math.max(2, 5 - dist * 0.02);
    ctx.fillStyle = '#ff4455';
    ctx.beginPath(); ctx.arc(ex, ez, r, 0, Math.PI * 2); ctx.fill();
  });
  // player + facing cone
  const lookX = w / 2 - Math.sin(state.yaw), lookZ = h / 2 - Math.cos(state.yaw);
  ctx.strokeStyle = 'rgba(68,255,136,0.22)'; ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(w / 2, h / 2);
  ctx.lineTo(lookX - Math.sin(state.yaw - 0.35) * 22, lookZ - Math.cos(state.yaw - 0.35) * 22);
  ctx.moveTo(w / 2, h / 2);
  ctx.lineTo(lookX - Math.sin(state.yaw + 0.35) * 22, lookZ - Math.cos(state.yaw + 0.35) * 22);
  ctx.stroke();
  ctx.fillStyle = '#44ff88'; ctx.beginPath(); ctx.arc(w / 2, h / 2, 4, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#44ff88'; ctx.lineWidth = 2; ctx.beginPath();
  ctx.moveTo(w / 2, h / 2); ctx.lineTo(w / 2 - Math.sin(state.yaw) * 11, h / 2 - Math.cos(state.yaw) * 11); ctx.stroke();
}
