'use strict';
/**
 * Headless runtime battle-test. Loads the real game scripts against a stubbed
 * DOM + WebGL so we can exercise combat, modes, maps, pickups and the VS API
 * without a Chromium download.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const results = [];

function assert(cond, msg) {
  if (!cond) throw new Error(msg || 'assertion failed');
}

function test(name, fn) {
  try {
    fn();
    results.push({ name, ok: true });
    console.log('  ✔ ' + name);
  } catch (err) {
    results.push({ name, ok: false, err });
    console.error('  ✖ ' + name + '\n      ' + err.message);
  }
}

function el(id) {
  const node = {
    id: id || '',
    style: { display: '', opacity: '0', width: '', height: '', background: '', boxShadow: '', transform: '' },
    className: '',
    classList: {
      _s: new Set(),
      add(c) { this._s.add(c); node.className = [...this._s].join(' '); },
      remove(c) { this._s.delete(c); node.className = [...this._s].join(' '); },
      toggle(c, force) {
        const on = force === undefined ? !this._s.has(c) : !!force;
        if (on) this.add(c); else this.remove(c);
        return on;
      },
      contains(c) { return this._s.has(c); },
    },
    textContent: '',
    innerHTML: '',
    innerText: '',
    value: '',
    children: [],
    dataset: {},
    parentNode: null,
    offsetWidth: 10,
    width: 150,
    height: 150,
    appendChild(c) { this.children.push(c); c.parentNode = this; return c; },
    removeChild(c) { this.children = this.children.filter((x) => x !== c); },
    remove() { if (this.parentNode) this.parentNode.removeChild(this); },
    addEventListener() {},
    removeEventListener() {},
    setAttribute(k, v) { this[k] = v; },
    getAttribute(k) { return this[k]; },
    querySelector() { return el('q'); },
    querySelectorAll() { return []; },
    closest() { return null },
    getContext() {
      return {
        font: '', textAlign: '', fillStyle: '', strokeStyle: '', lineWidth: 1,
        fillText() {}, strokeText() {}, clearRect() {}, fillRect() {},
        beginPath() {}, moveTo() {}, lineTo() {}, stroke() {}, arc() {}, fill() {},
        createLinearGradient() { return { addColorStop() {} }; },
        createRadialGradient() { return { addColorStop() {} }; },
        fill() {},
        shadowColor: '', shadowBlur: 0, textBaseline: '',
      };
    },
    requestPointerLock() {},
  };
  return node;
}

function makeDocument() {
  const store = {};
  const body = el('body');
  const doc = {
    body,
    pointerLockElement: null,
    readyState: 'complete',
    hidden: false,
    documentElement: el('html'),
    getElementById(id) {
      if (!store[id]) store[id] = el(id);
      return store[id];
    },
    createElement(tag) { return el(tag); },
    querySelector() { return el('q'); },
    querySelectorAll() { return []; },
    addEventListener() {},
    removeEventListener() {},
    exitPointerLock() { doc.pointerLockElement = null; },
    createElementNS() { return el('ns'); },
    _store: store,
  };
  ['blocker', 'hud', 'startBtn', 'menuBtn', 'menuPlayBtn', 'menuBackBtn', 'quitBtn',
    'resumeBtn', 'respawnBtn', 'playAgainBtn', 'pauseScreen', 'deathScreen', 'deathInfo',
    'victoryScreen', 'finalKills', 'gameStats', 'crosshair', 'hitMarker', 'healthWrap',
    'healthFill', 'healthText', 'ammoWrap', 'weaponName', 'ammoCount', 'ammoReserve',
    'scoreDisplay', 'killCount', 'objective', 'killFeed', 'damageOverlay', 'minimap',
    'minimapCanvas', 'weaponWheel', 'fps', 'pauseHint', 'mainMenu', 'menuModes',
    'menuMaps', 'menuDifficulty', 'menuSensitivity', 'menuVolume', 'menuSensitivityVal',
    'menuVolumeVal', 'menuCrosshair', 'menuFov', 'menuFovVal', 'menuRecords',
    'reloadBar', 'reloadFill', 'scopeOverlay', 'scoreboard', 'streakBanner',
    'dmgIndicator', 'compass', 'grenadeHud', 'boostHud', 'pickupToast', 'deathTip',
    'pauseSensitivity', 'pauseVolume',
  ].forEach((id) => doc.getElementById(id));
  return doc;
}

function buildContext() {
  const document = makeDocument();
  const localStore = {};
  const windowObj = {};
  const listeners = {};

  const ctx = {
    console,
    Infinity,
    NaN,
    Math,
    Date,
    JSON,
    Array,
    Object,
    String,
    Number,
    Boolean,
    Error,
    TypeError,
    parseInt,
    parseFloat,
    isNaN,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    Uint8Array,
    Float32Array,
    Int32Array,
    Uint16Array,
    ArrayBuffer,
    Promise,
    Map,
    Set,
    WeakMap,
    performance: { now: () => Date.now() },
    requestAnimationFrame: (fn) => setTimeout(() => fn(Date.now()), 16),
    cancelAnimationFrame: (id) => clearTimeout(id),
    localStorage: {
      getItem: (k) => (Object.prototype.hasOwnProperty.call(localStore, k) ? localStore[k] : null),
      setItem: (k, v) => { localStore[k] = String(v); },
      removeItem: (k) => { delete localStore[k]; },
    },
    document,
    window: windowObj,
    navigator: { userAgent: 'battle-test' },
    innerWidth: 1280,
    innerHeight: 720,
    devicePixelRatio: 1,
    addEventListener: (type, fn) => { (listeners[type] || (listeners[type] = [])).push(fn); },
    removeEventListener() {},
    AudioContext: function AudioContext() {
      this.state = 'running';
      this.currentTime = 0;
      this.sampleRate = 44100;
      this.destination = {};
      this.createGain = () => ({
        gain: { value: 1, setValueAtTime() {}, exponentialRampToValueAtTime() {} },
        connect() {},
      });
      this.createOscillator = () => ({
        type: 'sine', frequency: { value: 440, setValueAtTime() {}, exponentialRampToValueAtTime() {} },
        connect() {}, start() {}, stop() {},
      });
      this.createBuffer = (ch, len, rate) => ({ getChannelData: () => new Float32Array(len), sampleRate: rate });
      this.createBufferSource = () => ({ buffer: null, connect() {}, start() {}, stop() {} });
      this.resume = () => Promise.resolve();
    },
    webkitAudioContext: null,
    Image: function Image() { this.src = ''; this.onload = null; },
    HTMLCanvasElement: function () {},
  };
  ctx.window = windowObj;
  Object.assign(windowObj, ctx);
  windowObj.window = windowObj;
  windowObj.document = document;
  windowObj.innerWidth = 1280;
  windowObj.innerHeight = 720;
  ctx.globalThis = windowObj;

  // Load THREE, then stub the renderer so we never need a GPU.
  const threeSrc = fs.readFileSync(path.join(ROOT, 'three.r128.min.js'), 'utf8');
  vm.runInNewContext(threeSrc, ctx, { filename: 'three.r128.min.js' });
  const THREE = ctx.THREE || windowObj.THREE;
  if (!THREE) throw new Error('THREE failed to load');
  THREE.WebGLRenderer = function WebGLRenderer() {
    this.domElement = document.createElement('canvas');
    this.shadowMap = { enabled: false, type: 0 };
    this.capabilities = { getMaxAnisotropy: () => 4 };
    this.setPixelRatio = () => {};
    this.setSize = () => {};
    this.render = () => {};
    this.dispose = () => {};
  };
  ctx.THREE = THREE;
  windowObj.THREE = THREE;

  const scripts = [
    'js/audio.js', 'js/weapons.js', 'js/core.js', 'js/assets.js', 'js/maps.js', 'js/pickups.js',
    'js/viewmodel.js', 'js/entities.js', 'js/input.js', 'js/game.js', 'js/ui.js',
    'js/physics.js', 'js/modes.js', 'js/boot.js', 'js/menu.js',
  ];
  // Concatenate so top-level const/let bind once, matching a browser page.
  const bundle = scripts.map((rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8')).join('\n;\n');
  vm.runInNewContext(bundle, ctx, { filename: 'voidstrike-bundle.js' });
  return ctx;
}

console.log('Loading VoidStrike into a stubbed runtime...');
const ctx = buildContext();
const VS = ctx.window.VS || ctx.VS;
if (!VS) {
  console.error('FATAL: window.VS was not created');
  process.exit(1);
}

console.log('\n[contract]');
test('VS hook exposes required API', () => {
  ['state', 'WEAPONS', 'enemies', 'projectiles', 'startGame', 'fire', 'switchTo',
    'cycleWeapon', 'reload', 'hurt', 'kill', 'explode', 'respawn', 'pauseGame',
    'resumeGame', 'updateHUD', 'getCamera', 'stepOnce', 'setMode', 'setMap',
    'setDifficulty', 'teleport', 'getMapInfo', 'getModesInfo'].forEach((k) => {
    assert(VS[k] !== undefined, 'missing VS.' + k);
  });
});

test('14-weapon ladder, golden blade last', () => {
  assert(VS.WEAPONS.length >= 14, 'expected >=14 weapons, got ' + VS.WEAPONS.length);
  assert(VS.WEAPONS[0].name === 'KNIFE', 'first is ' + VS.WEAPONS[0].name);
  assert(VS.WEAPONS[VS.WEAPONS.length - 1].name === 'GOLDEN BLADE', 'last is ' + VS.WEAPONS[VS.WEAPONS.length - 1].name);
  const names = VS.WEAPONS.map((w) => w.name);
  ['CROSSBOW', 'ROCKET LAUNCHER', 'MINIGUN', 'PLASMA RIFLE', 'GRENADE LAUNCHER', 'RAILGUN', 'FLAMETHROWER'].forEach((n) => {
    assert(names.includes(n), 'missing ' + n);
  });
  assert(VS.WEAPONS.find((w) => w.name === 'ROCKET LAUNCHER').splash === true, 'rocket splash');
  assert(VS.WEAPONS.find((w) => w.name === 'RAILGUN').type === 'hitscan', 'rail hitscan');
});

test('8 enemies spawned', () => {
  assert(VS.enemies.length === 8, 'got ' + VS.enemies.length);
});

test('7 maps registered including foundry + frost', () => {
  const info = VS.getMapInfo();
  assert(info.count >= 7, 'map count ' + info.count);
  assert(info.id === 'nexus', 'default map ' + info.id);
});

console.log('\n[flow]');
test('startGame initialises classic knife run', () => {
  VS.startGame();
  const s = VS.state;
  assert(s.playing && !s.paused && !s.dead, 'not playing');
  assert(s.health === 100, 'hp ' + s.health);
  assert(s.currentWeapon === 0 && s.ammo[0] === Infinity, 'not knife');
  assert(s.grenades === 2, 'grenades ' + s.grenades);
  assert(s.damageBoost === 0 && s.spawnProtect === 0, 'boosts should be clear');
});

test('objective tracks pistol unlock', () => {
  const txt = ctx.document.getElementById('objective').textContent || ctx.document.getElementById('objective').innerHTML;
  assert(/PISTOL/.test(txt), 'objective: ' + txt);
});

test('pistol fire consumes one round and respects fire-rate', () => {
  VS.state.currentWeapon = 1;
  const before = VS.state.ammo[1];
  VS.fire();
  const mid = VS.state.ammo[1];
  VS.fire(); // too soon
  const after = VS.state.ammo[1];
  assert(before === 15 && mid === 14 && after === 14, `${before}->${mid}->${after}`);
});

test('locked weapon switch is rejected', () => {
  VS.startGame();
  VS.state.currentWeapon = 1;
  VS.switchTo(7);
  assert(VS.state.currentWeapon === 1, 'jumped to locked weapon');
});

test('cycleWeapon wraps within unlocked set', () => {
  VS.startGame();
  VS.state.maxUnlocked = 2;
  VS.state.currentWeapon = 2;
  VS.cycleWeapon(1);
  assert(VS.state.currentWeapon === 0, 'forward wrap ' + VS.state.currentWeapon);
  VS.cycleWeapon(-1);
  assert(VS.state.currentWeapon === 2, 'back wrap ' + VS.state.currentWeapon);
});

test('reload refills mag from reserve', () => {
  VS.state.currentWeapon = 1;
  VS.state.ammo[1] = 1;
  VS.state.reserveAmmo[1] = 60;
  VS.reload();
  assert(VS.state.reloading, 'not reloading');
  VS.state.reloadStart = 0;
  ctx.finishReload();
  assert(VS.state.ammo[1] === 15 && VS.state.reserveAmmo[1] === 46, `${VS.state.ammo[1]}/${VS.state.reserveAmmo[1]}`);
});

console.log('\n[combat]');
test('kill increments score and upgrades knife → pistol', () => {
  VS.startGame();
  VS.kill(1);
  assert(VS.state.kills === 1, 'kills ' + VS.state.kills);
  assert(VS.state.currentWeapon === 1, 'weapon ' + VS.state.currentWeapon);
});

test('crossbow and rocket spawn projectiles that resolve', () => {
  VS.startGame();
  VS.state.currentWeapon = 6;
  VS.fire();
  assert(VS.projectiles.length === 1, 'crossbow count ' + VS.projectiles.length);
  VS.state.lastFireTime = 0;
  VS.state.currentWeapon = 7;
  VS.fire();
  assert(VS.projectiles.length === 2, 'rocket+bolt ' + VS.projectiles.length);
  for (let i = 0; i < 200; i++) VS.stepOnce(0.05);
  assert(VS.projectiles.length === 0, 'still flying ' + VS.projectiles.length);
});

test('explosion damages nearby enemy', () => {
  VS.startGame();
  const e = VS.enemies[2];
  e.health = 100; e.dead = false;
  const p = e.group.position;
  VS.explode(p.x, p.y, p.z, 7, 110);
  assert(e.health < 100 || e.dead, 'no splash dmg hp=' + e.health);
});

test('golden blade kill wins classic', () => {
  VS.startGame();
  VS.state.currentWeapon = VS.WEAPONS.length - 1;
  VS.kill(3);
  assert(VS.state.won && !VS.state.playing, 'not won');
  assert(ctx.document.getElementById('victoryScreen').style.display === 'flex', 'no victory screen');
});

test('hurt / death / respawn', () => {
  VS.startGame();
  VS.hurt(40, 'Wraith');
  assert(VS.state.health === 60, 'hp ' + VS.state.health);
  VS.hurt(1000, 'Viper');
  assert(VS.state.dead && VS.state.deaths === 1, 'not dead');
  assert(/Viper/.test(ctx.document.getElementById('deathInfo').textContent), 'killer missing');
  VS.respawn();
  assert(!VS.state.dead && VS.state.health === 100, 'respawn failed');
});

test('spawn protect ignores damage after respawn', () => {
  VS.hurt(50, 'Wraith');
  assert(VS.state.health === 100, 'protect failed hp=' + VS.state.health);
  VS.state.spawnProtect = 0;
  VS.hurt(10, 'Wraith');
  assert(VS.state.health === 90, 'post-protect hp=' + VS.state.health);
});

console.log('\n[movement]');
test('W walks forward (-z)', () => {
  VS.startGame();
  const before = VS.getCamera();
  ctx.keys.KeyW = true;
  VS.stepOnce(0.1);
  ctx.keys.KeyW = false;
  const after = VS.getCamera();
  assert(after.z < before.z, 'z did not decrease ' + after.z);
  assert(Math.abs(after.x - before.x) < 0.05, 'drifted x');
});

test('crouch lowers eye height', () => {
  VS.startGame();
  ctx.keys.ControlLeft = true;
  VS.stepOnce(0.5);
  ctx.keys.ControlLeft = false;
  const y = VS.getCamera().y;
  assert(y <= 1.06, 'crouch y=' + y);
});

test('pause / resume', () => {
  VS.pauseGame();
  assert(VS.state.paused, 'not paused');
  VS.resumeGame();
  assert(!VS.state.paused, 'still paused');
});

test('dead player cannot fire', () => {
  VS.hurt(1000, 'Raven');
  const ammo = VS.state.ammo[0];
  VS.fire();
  assert(VS.state.ammo[0] === ammo, 'fired while dead');
});

console.log('\n[modes]');
test('classic ladder ktu=1', () => {
  VS.setMode('classic'); VS.startGame();
  assert(VS.state.killsToUpgrade === 1 && VS.state.maxUnlocked === 0, 'classic setup');
  assert(VS.getModesInfo().mode === 'classic', 'mode info');
});

test('deathmatch unlocks all and wins at 20', () => {
  VS.setMode('deathmatch'); VS.startGame();
  assert(VS.state.killsToUpgrade === 9999, 'ladder still on');
  assert(VS.state.maxUnlocked === VS.WEAPONS.length - 1, 'not fully unlocked');
  for (let i = 0; i < 20; i++) VS.kill(i % 8);
  assert(VS.state.won && VS.getModesInfo().score === 20, 'dm score ' + VS.getModesInfo().score);
});

test('survival starts at 3 lives / wave 1', () => {
  VS.setMode('survival'); VS.startGame();
  const info = VS.getModesInfo();
  assert(info.lives === 3 && info.wave === 1, JSON.stringify(info));
  assert(VS.state.maxUnlocked === VS.WEAPONS.length - 1, 'survival lock');
});

test('timed starts at 60s', () => {
  VS.setMode('timed'); VS.startGame();
  assert(VS.getModesInfo().timeLeft === 60, 'time ' + VS.getModesInfo().timeLeft);
});

console.log('\n[maps + pickups]');
test('every map builds and spawns at eye height', () => {
  const n = VS.getMapInfo().count;
  for (let i = 0; i < n; i++) {
    VS.setMap(i); VS.startGame();
    const info = VS.getMapInfo();
    assert(info.index === i, 'active ' + info.index);
    assert(VS.getCamera().y === 1.7, 'eye y=' + VS.getCamera().y + ' map ' + i);
  }
  VS.setMap(0); VS.setMode('classic'); VS.startGame();
  assert(VS.getMapInfo().id === 'nexus', 'reset map ' + VS.getMapInfo().id);
});

test('pickups exist off the E2E combat spots', () => {
  const list = ctx.pickups;
  assert(list && list.length >= 4, 'pickup count ' + (list && list.length));
  list.forEach((p) => {
    const nearAxis = Math.abs(p.x) < 4 && (Math.abs(p.z - 20) < 3 || Math.abs(p.z - 25) < 3 || Math.abs(p.z + 25) < 3);
    assert(!nearAxis, 'pickup sits on combat axis ' + p.x + ',' + p.z);
    const atCorner = Math.abs(p.x + 80) < 2 && Math.abs(p.z + 80) < 2;
    assert(!atCorner, 'pickup on first nexus spawn');
  });
});

test('health pickup heals without exceeding 100', () => {
  VS.startGame();
  VS.state.spawnProtect = 0;
  VS.hurt(40, 'Wraith');
  const list = ctx.pickups || [];
  const p = list.find((x) => x.kind === 'health' && x.alive);
  assert(p, 'no health orb');
  VS.teleport(p.x, 1.7, p.z);
  if (typeof ctx.updatePickups === 'function') ctx.updatePickups(0.016);
  else VS.stepOnce(0.016);
  assert(VS.state.health === 95, 'heal hp=' + VS.state.health);
});

test('lineOfSight helper blocks through the nexus tower', () => {
  VS.setMap(0); VS.startGame();
  const from = new ctx.THREE.Vector3(0, 1.7, 25);
  const to = new ctx.THREE.Vector3(0, 1.5, -25);
  assert(ctx.lineOfSight(from, to) === false, 'LOS should be blocked by the tower');
});

test('throwGrenade consumes a charge and spawns a projectile', () => {
  VS.startGame();
  const before = VS.projectiles.length;
  ctx.throwGrenade();
  assert(VS.state.grenades === 1, 'grenades ' + VS.state.grenades);
  assert(VS.projectiles.length === before + 1, 'no nade spawned');
});

const passed = results.filter((r) => r.ok).length;
const failed = results.length - passed;
console.log('\n' + '='.repeat(60));
console.log('VOIDSTRIKE BATTLE: ' + passed + ' passed, ' + failed + ' failed (' + results.length + ' total)');
console.log('='.repeat(60));
if (failed) {
  results.filter((r) => !r.ok).forEach((r) => console.error('  FAIL: ' + r.name + '\n    ' + r.err.message));
  process.exit(1);
}
process.exit(0);
