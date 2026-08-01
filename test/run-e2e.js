/**
 * VoidStrike — end-to-end test suite.
 *
 * Runs the real game in headless Chromium (via Playwright) against a static
 * file server, drives it through the exported `window.VS` hook, and asserts
 * on game state, HUD output, weapon/ammo/reload behavior, combat, deaths,
 * respawns, weapon upgrades, the victory sequence, and pause/resume.
 *
 * Usage: npm test   (== node test/run-e2e.js)
 */

'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const PORT = 8097;
const BASE = `http://localhost:${PORT}`;

// ---------------------------------------------------------------------------
// Minimal static file server (no external deps, no cache so edits are fresh)
// ---------------------------------------------------------------------------
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.wasm': 'application/wasm',
};

function startServer() {
  const server = http.createServer((req, res) => {
    let urlPath;
    try { urlPath = decodeURIComponent(new URL(req.url, BASE).pathname); }
    catch (e) { urlPath = '/'; }
    if (urlPath === '/') urlPath = '/index.html';
    const file = path.normalize(path.join(ROOT, urlPath));
    if (!file.startsWith(ROOT)) { res.writeHead(403); res.end('forbidden'); return; }
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404); res.end('not found'); return; }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      res.end(data);
    });
  });
  return new Promise((resolve) => {
    server.listen(PORT, '127.0.0.1', () => resolve(server));
  });
}

// ---------------------------------------------------------------------------
// Test harness
// ---------------------------------------------------------------------------
const results = [];
let pageErrors = [];
let consoleErrors = [];

async function test(name, fn) {
  try {
    await fn();
    results.push({ name, ok: true });
    console.log(`  \u2714 ${name}`);
  } catch (err) {
    results.push({ name, ok: false, err });
    console.error(`  \u2716 ${name}\n      ${err.message}`);
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg || 'assertion failed');
}

async function evaluate(page, fn, ...args) {
  return page.evaluate(({ src, args: a }) => {
    const f = new Function('return ' + src)();
    return f(...a);
  }, { src: fn.toString(), args });
}

/** Dispatch a real KeyboardEvent with a specific `code` (e.g. 'KeyW').
 *  The game's input handlers listen on `document`, so dispatch there. */
async function sendKey(page, code, down) {
  await page.evaluate(({ code, down }) => {
    document.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code }));
  }, { code, down });
}

/**
 * Freeze all enemies so the AI cannot interfere with deterministic assertions.
 * Players now spawn at map-corner spawn points that can be within enemy LOS
 * (and even on the same coordinates as an enemy spawn), so a "peaceful" spawn
 * is no longer guaranteed. Defined on the page (window.__calmEnemies) so it can
 * also run synchronously in the same task as startGame(). See note above.
 */
async function calmEnemies(page) {
  await evaluate(page, () => { window.__calmEnemies(); });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Ignore benign audio/SwiftShader chatter that headless Chromium produces.
const BENIGN = /AudioContext|NotAllowedError|SpeechSynthesis|swiftshader|software rasterizer/i;

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
(async () => {
  const server = await startServer();
  console.log(`Static server up at ${BASE}`);

  const browser = await chromium.launch({
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--no-sandbox'],
  });

  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });

  // Deterministic pointer-lock shim: requestPointerLock/exitPointerLock
  // dispatch pointerlockchange and drive document.pointerLockElement, so the
  // game's pause-on-lock-loss logic behaves identically to a real browser.
  await page.addInitScript(() => {
    let lockedEl = null;
    Object.defineProperty(document, 'pointerLockElement', {
      configurable: true,
      get: () => lockedEl,
    });
    Element.prototype.requestPointerLock = function () {
      lockedEl = this;
      document.dispatchEvent(new Event('pointerlockchange'));
    };
    document.exitPointerLock = function () {
      lockedEl = null;
      document.dispatchEvent(new Event('pointerlockchange'));
    };
    // Deterministic-enemy helper for tests: freeze all AI so assertions are
    // stable. Must run synchronously in the SAME task as startGame() — an enemy
    // with clear LOS can fire on the very first frame after spawning.
    window.__calmEnemies = function () {
      const now = performance.now() / 1000;
      VS.enemies.forEach((e) => {
        e.speed = 0; e.state = 'patrol'; e.alertTimer = 0;
        e.fireRange = 0; e.lastFire = now + 99999; e.respawnTimer = 99999;
        e.dead = false; e.health = e.maxHealth = 100;
      });
    };
  });

  page.on('pageerror', (err) => { pageErrors.push(String(err)); });
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });

  console.log('\n[1] Page load & bootstrap');
  await test('page loads with zero page errors', async () => {
    await page.goto(BASE + '/', { waitUntil: 'load' });
    await page.waitForFunction(() => window.VS !== undefined, null, { timeout: 15000 });
  });

  await test('weapon arsenal is complete (>=12 weapons, golden blade last)', async () => {
    const info = await evaluate(page, () => ({
      count: VS.WEAPONS.length,
      first: VS.WEAPONS[0].name,
      last: VS.WEAPONS[VS.WEAPONS.length - 1].name,
      hasCrossbow: VS.WEAPONS.some((w) => w.name === 'CROSSBOW'),
      hasRocket: VS.WEAPONS.some((w) => w.name === 'ROCKET LAUNCHER'),
      hasMinigun: VS.WEAPONS.some((w) => w.name === 'MINIGUN'),
      hasPlasma: VS.WEAPONS.some((w) => w.name === 'PLASMA RIFLE'),
      hasGrenade: VS.WEAPONS.some((w) => w.name === 'GRENADE LAUNCHER'),
      rocketIsSplash: VS.WEAPONS.find((w) => w.name === 'ROCKET LAUNCHER').splash === true,
      crossbowIsProjectile: VS.WEAPONS.find((w) => w.name === 'CROSSBOW').type === 'projectile',
      goldenIsMelee: VS.WEAPONS[VS.WEAPONS.length - 1].melee === true,
      minigunAuto: VS.WEAPONS.find((w) => w.name === 'MINIGUN').auto === true,
      plasmaIsProjectile: VS.WEAPONS.find((w) => w.name === 'PLASMA RIFLE').type === 'projectile',
      grenadeSplash: VS.WEAPONS.find((w) => w.name === 'GRENADE LAUNCHER').splash === true,
    }));
    assert(info.count >= 12, `expected at least 12 weapons, got ${info.count}`);
    assert(info.first === 'KNIFE', `first weapon should be KNIFE, got ${info.first}`);
    assert(info.last === 'GOLDEN BLADE', `last weapon should be GOLDEN BLADE, got ${info.last}`);
    assert(info.hasCrossbow && info.hasRocket && info.hasMinigun && info.hasPlasma && info.hasGrenade, 'missing one of CROSSBOW/ROCKET LAUNCHER/MINIGUN/PLASMA RIFLE/GRENADE LAUNCHER');
    assert(info.rocketIsSplash && info.crossbowIsProjectile && info.goldenIsMelee, 'weapon type flags wrong');
    assert(info.minigunAuto && info.plasmaIsProjectile && info.grenadeSplash, 'new weapon flags wrong');
  });

  await test('8 enemies are spawned', async () => {
    const n = await evaluate(page, () => VS.enemies.length);
    assert(n === 8, `expected 8 enemies, got ${n}`);
  });

  console.log('\n[2] Game start & HUD');
  await test('startGame initialises playing state and shows HUD', async () => {
    await evaluate(page, () => { VS.startGame(); window.__calmEnemies(); }); // spawn can sit in enemy LOS
    const s = await evaluate(page, () => ({
      playing: VS.state.playing,
      paused: VS.state.paused,
      dead: VS.state.dead,
      health: VS.state.health,
      weapon: VS.state.currentWeapon,
      ammo: VS.state.ammo[0],
      blockerHidden: document.getElementById('blocker').style.display === 'none',
      hudShown: document.getElementById('hud').style.display === 'block',
      weaponName: document.getElementById('weaponName').textContent,
    }));
    assert(s.playing && !s.paused && !s.dead, 'game should be playing, not paused/dead');
    assert(s.health === 100, 'health should be 100');
    assert(s.weapon === 0 && s.ammo === Infinity, 'should start with knife + infinite ammo');
    assert(s.blockerHidden && s.hudShown, 'HUD/blocker visibility wrong');
    assert(s.weaponName === 'KNIFE', `weaponName should be KNIFE, got ${s.weaponName}`);
  });

  await test('objective text tracks unlock progress', async () => {
    const txt = await evaluate(page, () => document.getElementById('objective').textContent);
    assert(/1 KILL TO UNLOCK PISTOL/.test(txt), `objective text wrong: "${txt}"`);
  });

  console.log('\n[3] Firing, ammo & reload');
  await test('firing the pistol consumes ammo', async () => {
    // Gun-game locks weapons until earned — select the pistol directly.
    await evaluate(page, () => { VS.state.currentWeapon = 1; });
    const before = await evaluate(page, () => VS.state.ammo[1]);
    await evaluate(page, () => VS.fire());
    await sleep(300);
    const after = await evaluate(page, () => VS.state.ammo[1]);
    assert(before === 15 && after === 14, `pistol ammo should go 15->14, got ${before}->${after}`);
  });

  await test('firing respects fire-rate (double-tap = single shot)', async () => {
    await evaluate(page, () => { VS.state.currentWeapon = 1; });
    await evaluate(page, () => VS.fire());
    await sleep(30); // too fast — second shot must be rejected by fireRate
    await evaluate(page, () => VS.fire());
    await sleep(300);
    const after = await evaluate(page, () => VS.state.ammo[1]);
    assert(after === 13, `ammo should be 13 (one accepted shot), got ${after}`);
  });

  await test('weapon switching is bounded (cannot jump to locked weapons)', async () => {
    const before = await evaluate(page, () => VS.state.currentWeapon);
    await evaluate(page, () => VS.switchTo(7)); // locked
    const after = await evaluate(page, () => VS.state.currentWeapon);
    assert(before === after, 'locked weapon switch must be rejected');
  });

  await test('scroll wheel cycles within unlocked weapons (wraps)', async () => {
    await evaluate(page, () => { VS.startGame(); window.__calmEnemies(); });
    await evaluate(page, () => {
      VS.state.maxUnlocked = 2;  // SMG unlocked (0,1,2)
      VS.state.currentWeapon = 2;
      VS.cycleWeapon(1);          // forward at max -> wraps to 0
    });
    const a = await evaluate(page, () => VS.state.currentWeapon);
    assert(a === 0, `forward cycle at max should wrap to 0, got ${a}`);
    await evaluate(page, () => VS.cycleWeapon(-1)); // backward at 0 -> wraps to max
    const b = await evaluate(page, () => VS.state.currentWeapon);
    assert(b === 2, `backward cycle at 0 should wrap to max, got ${b}`);
    await evaluate(page, () => VS.cycleWeapon(-1)); // 2 -> 1
    const c = await evaluate(page, () => VS.state.currentWeapon);
    assert(c === 1, `backward cycle should step to 1, got ${c}`);
  });

  await test('reload refills magazine from reserve', async () => {
    await evaluate(page, () => { VS.state.currentWeapon = 1; VS.state.ammo[1] = 1; VS.state.reserveAmmo[1] = 60; VS.reload(); });
    const mid = await evaluate(page, () => ({ reloading: VS.state.reloading, ammo: VS.state.ammo[1] }));
    assert(mid.reloading, 'reload should set reloading=true');
    // Poll for completion: headless swiftshader can stall rAF on early frames,
    // so a fixed sleep is flaky — wait up to 8s of wall time instead.
    const deadline = Date.now() + 8000;
    let end = null;
    while (Date.now() < deadline) {
      end = await evaluate(page, () => ({ reloading: VS.state.reloading, ammo: VS.state.ammo[1], reserve: VS.state.reserveAmmo[1] }));
      if (!end.reloading) break;
      await sleep(150);
    }
    assert(end && !end.reloading, 'reload should finish');
    assert(end.ammo === 15 && end.reserve === 46, `ammo 15/46 expected, got ${end.ammo}/${end.reserve}`);
  });

  await test('empty magazine triggers auto-reload', async () => {
    await evaluate(page, () => { VS.state.currentWeapon = 1; VS.state.ammo[1] = 0; VS.state.reserveAmmo[1] = 30; });
    await evaluate(page, () => VS.fire());
    await sleep(400);
    const s = await evaluate(page, () => ({ reloading: VS.state.reloading, ammo: VS.state.ammo[1] }));
    assert(s.reloading, 'auto-reload should engage on empty mag');
  });

  console.log('\n[4] Combat');
  await test('hitscan fire damages a nearby enemy', async () => {
    await evaluate(page, () => { VS.startGame(); window.__calmEnemies(); });
    await evaluate(page, () => {
      // Player spawns at the map corner now — stand on the axis in front of the enemy.
      VS.teleport(0, 1.7, 20);
      // Place an enemy directly in front of the player for a guaranteed hit.
      const e = VS.enemies[0];
      e.group.position.set(0, 1.5, 8);
      e.group.updateMatrixWorld(true); // raycast uses matrixWorld; force refresh
      e.health = 100;
      e.dead = false;
      VS.state.currentWeapon = 4; // RIFLE, 28 dmg (direct select: later weapons are locked)
      VS.fire();
    });
    await sleep(400);
    const h = await evaluate(page, () => ({ hp: VS.enemies[0].health, kills: VS.state.kills }));
    assert(h.hp < 100, `enemy should be damaged, hp=${h.hp}`);
    assert(h.kills === 0, 'enemy should not be dead yet');
  });

  await test('killing an enemy increments kills, adds killfeed entry and upgrades weapon', async () => {
    await evaluate(page, () => {
      VS.startGame(); // resets: weapon 0, kills 0
      VS.kill(1);
    });
    await sleep(400);
    const s = await evaluate(page, () => ({
      kills: VS.state.kills,
      weapon: VS.state.currentWeapon,
      feedEntries: document.querySelectorAll('#killFeed .kill-entry').length,
      killCount: document.getElementById('killCount').textContent,
    }));
    assert(s.kills === 1, `kills should be 1, got ${s.kills}`);
    assert(s.weapon === 1, `weapon should upgrade to PISTOL(1), got ${s.weapon}`);
    assert(s.feedEntries >= 1, 'killfeed should have an entry');
    assert(s.killCount === '1', `killCount HUD should be 1, got ${s.killCount}`);
  });

  await test('crossbow fires a projectile entity', async () => {
    await evaluate(page, () => {
      VS.startGame();
      VS.state.currentWeapon = 6; // CROSSBOW
      VS.fire();
    });
    await sleep(100);
    const n = await evaluate(page, () => VS.projectiles.length);
    assert(n === 1, `expected 1 projectile in flight, got ${n}`);
  });

  await test('rocket launcher fires a splash projectile', async () => {
    await evaluate(page, () => {
      VS.startGame();
      VS.state.currentWeapon = 7; // ROCKET LAUNCHER
      VS.fire();
    });
    await sleep(100);
    const n = await evaluate(page, () => VS.projectiles.length);
    assert(n === 1, `expected 1 rocket in flight, got ${n}`);
  });

  await test('in-flight projectiles resolve (expire/impact) over time', async () => {
    await sleep(6500);
    const n = await evaluate(page, () => VS.projectiles.length);
    assert(n === 0, `expected all projectiles resolved, ${n} still flying`);
  });

  await test('explosion damages enemies in radius', async () => {
    await evaluate(page, () => {
      VS.startGame();
      const e = VS.enemies[2];
      e.health = 100; e.dead = false;
      const p = e.group.position;
      VS.explode(p.x, p.y, p.z, 7, 110);
    });
    await sleep(400);
    const s = await evaluate(page, () => ({ hp: VS.enemies[2].health, dead: VS.enemies[2].dead }));
    assert(s.hp < 100 || s.dead, `enemy should take splash damage, hp=${s.hp} dead=${s.dead}`);
  });

  await test('golden blade kill triggers victory screen', async () => {
    await evaluate(page, () => {
      VS.startGame();
      VS.state.currentWeapon = VS.WEAPONS.length - 1; // GOLDEN BLADE (victory weapon)
      VS.kill(3);
    });
    await sleep(400);
    const s = await evaluate(page, () => ({
      won: VS.state.won,
      playing: VS.state.playing,
      victoryShown: document.getElementById('victoryScreen').style.display === 'flex',
      finalKills: document.getElementById('finalKills').textContent,
    }));
    assert(s.won && !s.playing, 'game should be won');
    assert(s.victoryShown, 'victory screen should be visible');
    assert(parseInt(s.finalKills, 10) >= 1, 'final kills should be shown');
  });

  console.log('\n[5] Damage, death & respawn');
  await test('taking damage reduces health and shows damage overlay', async () => {
    await evaluate(page, () => { VS.startGame(); window.__calmEnemies(); }); // exact health assert
    await evaluate(page, () => { VS.hurt(40, 'Wraith'); });
    const s = await evaluate(page, () => ({ health: VS.state.health, overlay: document.getElementById('damageOverlay').style.opacity }));
    assert(s.health === 60, `health should be 60, got ${s.health}`);
    assert(s.overlay === '0.6', 'damage overlay should flash');
  });

  await test('lethal damage triggers death screen', async () => {
    await evaluate(page, () => { VS.hurt(1000, 'Viper'); });
    const s = await evaluate(page, () => ({
      dead: VS.state.dead,
      deaths: VS.state.deaths,
      shown: document.getElementById('deathScreen').style.display === 'flex',
      info: document.getElementById('deathInfo').textContent,
    }));
    assert(s.dead && s.shown, 'death screen should show');
    assert(s.deaths === 1, `deaths should be 1, got ${s.deaths}`);
    assert(/Viper/.test(s.info), `death info should name killer, got "${s.info}"`);
  });

  await test('respawn restores health and hides death screen', async () => {
    await evaluate(page, () => VS.respawn());
    const s = await evaluate(page, () => ({
      dead: VS.state.dead,
      health: VS.state.health,
      hidden: document.getElementById('deathScreen').style.display === 'none',
    }));
    assert(!s.dead && s.health === 100 && s.hidden, 'respawn should restore player');
  });

  console.log('\n[6] Movement, pause & misc');
  await test('W key moves the player forward', async () => {
    await evaluate(page, () => { VS.startGame(); });
    const before = await evaluate(page, () => VS.getCamera());
    await sendKey(page, 'KeyW', true);
    await sleep(120);
    await evaluate(page, () => VS.stepOnce(0.1));
    await sendKey(page, 'KeyW', false);
    const after = await evaluate(page, () => VS.getCamera());
    assert(after.z < before.z, `player should move forward (-z), z=${after.z}`);
    assert(Math.abs(after.x - before.x) < 0.01, 'player should not drift sideways');
  });

  await test('pause shows pause screen, resume hides it', async () => {
    await evaluate(page, () => VS.pauseGame());
    const p = await evaluate(page, () => ({ paused: VS.state.paused, shown: document.getElementById('pauseScreen').style.display === 'flex' }));
    assert(p.paused && p.shown, 'pause should freeze + show screen');
    await evaluate(page, () => VS.resumeGame());
    const r = await evaluate(page, () => ({ paused: VS.state.paused, hidden: document.getElementById('pauseScreen').style.display === 'none' }));
    assert(!r.paused && r.hidden, 'resume should unfreeze + hide screen');
  });

  await test('crouch key lowers eye height (via updatePlayer)', async () => {
    await evaluate(page, () => { VS.startGame(); });
    await sendKey(page, 'ControlLeft', true);
    await evaluate(page, () => VS.stepOnce(0.5));
    const y = await evaluate(page, () => VS.getCamera().y);
    await sendKey(page, 'ControlLeft', false);
    assert(y <= 1.06, `crouched eye height should be ~1.05, got ${y}`);
  });

  await test('firing while dead is a no-op', async () => {
    await evaluate(page, () => { VS.hurt(1000, 'Raven'); });
    const ammoBefore = await evaluate(page, () => VS.state.ammo[0]);
    await evaluate(page, () => VS.fire());
    const ammoAfter = await evaluate(page, () => VS.state.ammo[0]);
    assert(ammoBefore === ammoAfter, 'dead player cannot fire');
  });

  console.log('\n[7] Game modes');
  await test('classic: kill ladder starts at KNIFE (killsToUpgrade=1)', async () => {
    const s = await evaluate(page, () => {
      VS.setMode('classic'); VS.startGame();
      return { ktu: VS.state.killsToUpgrade, max: VS.state.maxUnlocked, mode: VS.getModesInfo().mode };
    });
    assert(s.ktu === 1 && s.max === 0 && s.mode === 'classic', `classic ladder wrong: ktu=${s.ktu} max=${s.max} mode=${s.mode}`);
    const k = await evaluate(page, () => { VS.kill(0); return { kills: VS.state.kills, score: VS.getModesInfo().score }; });
    assert(k.kills === 1 && k.score === 1, `classic kill should count, got kills=${k.kills} score=${k.score}`);
  });

  await test('deathmatch: all weapons unlocked, first to 20 wins', async () => {
    await evaluate(page, () => { VS.setMode('deathmatch'); VS.startGame(); });
    const s = await evaluate(page, () => ({
      ktu: VS.state.killsToUpgrade,
      max: VS.state.maxUnlocked,
      mode: VS.getModesInfo().mode,
    }));
    assert(s.ktu === 9999, `deathmatch ladder should be disabled, ktu=${s.ktu}`);
    assert(s.max === (await evaluate(page, () => VS.WEAPONS.length)) - 1, `deathmatch should unlock every weapon, max=${s.max}`);
    assert(s.mode === 'deathmatch', `mode should be deathmatch, got ${s.mode}`);
    await evaluate(page, () => { for (let i = 0; i < 20; i++) VS.kill(i % 8); });
    const w = await evaluate(page, () => ({
      won: VS.state.won,
      playing: VS.state.playing,
      shown: document.getElementById('victoryScreen').style.display === 'flex',
      score: VS.getModesInfo().score,
    }));
    assert(w.won && !w.playing && w.shown, 'deathmatch should end in victory at 20 kills');
    assert(w.score === 20, `deathmatch score should be 20, got ${w.score}`);
  });

  await test('survival: 3 lives, wave 1, all weapons, auto-respawn on death', async () => {
    await evaluate(page, () => { VS.setMode('survival'); VS.startGame(); window.__calmEnemies(); }); // post-respawn health assert must be exact
    const s = await evaluate(page, () => ({
      lives: VS.getModesInfo().lives,
      wave: VS.getModesInfo().wave,
      max: VS.state.maxUnlocked,
    }));
    assert(s.lives === 3 && s.wave === 1, `survival start wrong: lives=${s.lives} wave=${s.wave}`);
    assert(s.max === (await evaluate(page, () => VS.WEAPONS.length)) - 1, `survival should unlock all weapons, max=${s.max}`);
    await evaluate(page, () => VS.hurt(1000, 'Wraith'));
    const d = await evaluate(page, () => ({
      lives: VS.getModesInfo().lives,
      dead: VS.state.dead,
      shown: document.getElementById('deathScreen').style.display === 'flex',
    }));
    assert(d.lives === 2 && d.dead && d.shown, `survival death should cost a life, lives=${d.lives} dead=${d.dead} shown=${d.shown}`);
    await sleep(1600); // survival auto-respawn fires at 1.2s
    const r = await evaluate(page, () => ({ dead: VS.state.dead, health: VS.state.health }));
    assert(!r.dead && r.health === 100, `survival should auto-respawn, dead=${r.dead} hp=${r.health}`);
  });

  await test('timed: 60s countdown ticks down and kills count', async () => {
    await evaluate(page, () => { VS.setMode('timed'); VS.startGame(); });
    const t0 = await evaluate(page, () => VS.getModesInfo().timeLeft);
    assert(t0 === 60, `timed should start at 60s, got ${t0}`);
    await sleep(1500);
    const t1 = await evaluate(page, () => VS.getModesInfo().timeLeft);
    assert(t1 < 60, `timed countdown should tick, still ${t1}`);
    await evaluate(page, () => VS.kill(0));
    const k = await evaluate(page, () => ({ kills: VS.state.kills, mode: VS.getModesInfo().mode }));
    assert(k.kills === 1 && k.mode === 'timed', `timed kill should count, kills=${k.kills} mode=${k.mode}`);
  });

  // Back to a clean classic state for the remaining tests.
  await evaluate(page, () => { VS.setMode('classic'); VS.startGame(); });

  console.log('\n[8] Maps');
  await test('all maps registered, each builds and spawns the player at eye height', async () => {
    const info = await evaluate(page, () => VS.getMapInfo());
    assert(info.count >= 5, `expected at least 5 maps, got ${info.count}`);
    assert(info.id === 'nexus' && info.index === 0, 'initial map should be nexus at index 0');
    for (let i = 0; i < info.count; i++) {
      const r = await evaluate(page, (idx) => { VS.setMap(idx); VS.startGame(); return VS.getMapInfo(); }, i);
      assert(r.index === i, `map ${i} should be active, got index ${r.index}`);
      const cam = await evaluate(page, () => VS.getCamera());
      assert(cam.y === 1.7, `player eye height wrong on map ${i}, y=${cam.y}`);
    }
    await evaluate(page, () => { VS.setMap(0); VS.startGame(); });
    const reset = await evaluate(page, () => VS.getMapInfo());
    assert(reset.id === 'nexus', `reset should return to nexus, got ${reset.id}`);
  });

  console.log('\n[9] Line-of-sight wall blocking');
  await test('enemy fire is blocked by walls (no shooting through cover)', async () => {
    await evaluate(page, () => { VS.setMode('classic'); VS.startGame(); window.__calmEnemies(); });
    await evaluate(page, () => {
      VS.teleport(0, 1.7, 25); // north of the nexus central tower (spans z -6..6)
      const e = VS.enemies[0];
      e.group.position.set(0, 1.5, -25); // other side of the tower
      e.group.updateMatrixWorld(true);
      e.health = 100; e.maxHealth = 100; e.dead = false;
      e.state = 'chase'; e.alertTimer = 10; e.lastFire = 0;
      e.fireRate = 0.05; e.fireRange = 90; // fires constantly, would hit if LOS were clear
    });
    for (let i = 0; i < 8; i++) {
      await evaluate(page, () => VS.stepOnce(0.4));
      await sleep(60);
    }
    const s = await evaluate(page, () => ({ health: VS.state.health, fired: VS.enemies[0].lastFire, kills: VS.state.kills }));
    assert(s.health === 100, `player should take NO damage through the tower, health=${s.health}`);
    assert(s.fired > 0, 'enemy should have fired (shots were wall-blocked)');
    assert(s.kills === 0, 'no kills should have happened');
  });

  console.log('\n[10] Main menu');
  await test('menu opens with mode/map cards and play button starts the selected setup', async () => {
    await evaluate(page, () => { VS.setMode('classic'); VS.startGame(); VS.pauseGame(); });
    await page.click('#quitBtn');
    const q = await evaluate(page, () => ({ blocker: document.getElementById('blocker').style.display, paused: VS.state.paused }));
    assert(q.blocker === 'flex' && !q.paused, `quit should return to blocker, blocker=${q.blocker} paused=${q.paused}`);
    await page.click('#menuBtn');
    const m = await evaluate(page, () => ({
      menu: document.getElementById('mainMenu').style.display,
      blocker: document.getElementById('blocker').style.display,
      maps: document.querySelectorAll('#menuMaps .map-card').length,
      modes: document.querySelectorAll('#menuModes .mode-card').length,
      diffs: document.querySelectorAll('#menuDifficulty .diff-card').length,
    }));
    assert(m.menu === 'flex' && m.blocker === 'none', 'menu should open over the blocker');
    assert(m.maps >= 5 && m.modes === 4 && m.diffs === 3, `cards wrong: maps=${m.maps} modes=${m.modes} diffs=${m.diffs}`);
    await evaluate(page, () => { document.querySelectorAll('#menuMaps .map-card')[1].click(); });
    await page.click('#menuPlayBtn');
    const p = await evaluate(page, () => ({
      playing: VS.state.playing,
      mapIndex: VS.state.mapIndex,
      infoIndex: VS.getMapInfo().index,
      mode: VS.state.mode,
    }));
    assert(p.playing && p.mapIndex === 1 && p.infoIndex === 1 && p.mode === 'classic', `play button should start selected map, playing=${p.playing} idx=${p.infoIndex} mode=${p.mode}`);
    // Clean slate for the final error sweep.
    await evaluate(page, () => { VS.setMode('classic'); VS.setMap(0); VS.startGame(); });
  });

  await test('no page errors or console errors across the whole run', async () => {
    await sleep(500);
    const pageErrs = pageErrors.filter((e) => !BENIGN.test(e));
    const consoleErrs = consoleErrors.filter((e) => !BENIGN.test(e));
    if (pageErrs.length) throw new Error(`page errors: ${pageErrs.join(' | ')}`);
    if (consoleErrs.length) throw new Error(`console errors: ${consoleErrs.join(' | ')}`);
  });

  await browser.close();
  server.close();

  // ----------------------------------------------------------------------
  const passed = results.filter((r) => r.ok).length;
  const failed = results.length - passed;
  console.log(`\n${'='.repeat(60)}`);
  console.log(`VOIDSTRIKE E2E: ${passed} passed, ${failed} failed (${results.length} total)`);
  console.log('='.repeat(60));
  if (failed > 0) {
    results.filter((r) => !r.ok).forEach((r) => console.error(`  FAIL: ${r.name}\n    ${r.err && r.err.message}`));
    process.exit(1);
  }
  process.exit(0);
})().catch((err) => {
  console.error('FATAL:', err);
  process.exit(1);
});
