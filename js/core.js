'use strict';
const state = {
  mode: 'classic',
  mapIndex: 0,
  difficulty: 'normal',
  settings: { sensitivity: 1, volume: 0.7, crosshair: 'cross', fov: 75, flashlight: true },
  playing: false,
  paused: false,
  dead: false,
  won: false,
  health: 100,
  currentWeapon: 0,
  ammo: [],
  reserveAmmo: [],
  kills: 0,
  deaths: 0,
  killsWithWeapon: 0,
  killsToUpgrade: 1,
  maxUnlocked: 0,
  lastFireTime: 0,
  reloading: false,
  reloadStart: 0,
  sprinting: false,
  crouching: false,
  moveForward: false, moveBackward: false, moveLeft: false, moveRight: false,
  jump: false,
  canJump: true,
  velocity: new THREE.Vector3(),
  yaw: 0,
  pitch: 0,
  stepTimer: 0,
  muzzleFlashTimer: 0,
  damageTimer: 0,
  hitMarkerTimer: 0,
  shakeMag: 0,
  bloom: 0,
  ads: false,
  sliding: false,
  slideTimer: 0,
  killStreak: 0,
  lastKillTime: 0,
  bestStreak: 0,
  grenades: 2,
  lastGrenadeTime: 0,
  lastBashTime: 0,
  damageBoost: 0,
  speedBoost: 0,
  spawnProtect: 0,
  scoreboard: false,
  inspecting: false,
  wasAirborne: false,
};

// Initialize ammo
WEAPONS.forEach((w, i) => {
  state.ammo[i] = w.magSize === Infinity ? Infinity : w.magSize;
  state.reserveAmmo[i] = w.reserve === Infinity ? Infinity : w.reserve;
});

// --- THREE.JS SETUP ---
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x070b18);
scene.fog = new THREE.FogExp2(0x070b18, 0.007);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 500);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

// --- LIGHTING ---
const ambientLight = new THREE.AmbientLight(0x404070, 0.6);
scene.add(ambientLight);

const dirLight = new THREE.DirectionalLight(0xccddff, 0.9);
dirLight.position.set(50, 80, 30);
dirLight.castShadow = true;
dirLight.shadow.mapSize.width = 2048;
dirLight.shadow.mapSize.height = 2048;
dirLight.shadow.camera.near = 0.5;
dirLight.shadow.camera.far = 200;
dirLight.shadow.camera.left = -100;
dirLight.shadow.camera.right = 100;
dirLight.shadow.camera.top = 100;
dirLight.shadow.camera.bottom = -100;
dirLight.shadow.radius = 4;
scene.add(dirLight);

const hemiLight = new THREE.HemisphereLight(0x6688ff, 0x331122, 0.35);
scene.add(hemiLight);

// Atmospheric point lights (kept in an array so applyAtmosphere can retint/scatter them)
const pointLights = [];
const pointColors = [0x00e5ff, 0xff2d95, 0x00ff88, 0xff8800, 0x8833ff];
for (let i = 0; i < 5; i++) {
  const pl = new THREE.PointLight(pointColors[i], 0.6, 40);
  pl.position.set(Math.random() * 160 - 80, 8, Math.random() * 160 - 80);
  scene.add(pl);
  pointLights.push(pl);
}

// --- MATERIALS ---
const matFloor = new THREE.MeshStandardMaterial({ color: 0x141a2e, roughness: 0.9 });
const matWall = new THREE.MeshStandardMaterial({ color: 0x2a2f45, roughness: 0.8 });
const matWall2 = new THREE.MeshStandardMaterial({ color: 0x232842, roughness: 0.7 });
const matCrate = new THREE.MeshStandardMaterial({ color: 0x55452c, roughness: 0.9 });
const matMetal = new THREE.MeshStandardMaterial({ color: 0x39415c, roughness: 0.35, metalness: 0.8 });
const matRed = new THREE.MeshStandardMaterial({ color: 0xcc3344, roughness: 0.5 });
const matBlue = new THREE.MeshStandardMaterial({ color: 0x3344cc, roughness: 0.5 });

const playerCollider = { radius: 0.5, height: 1.8 };
const EYE_HEIGHT = 1.7;
const CROUCH_HEIGHT = 1.05;

// --- PER-MAP ATMOSPHERE ---
// maps.js buildMap() calls `applyAtmosphere(getCurrentMap())` after each map
// builds. Applies the map's sky/fog/light/accent values to the shared scene
// and retints the point lights so every arena glows with its own accent.
function applyAtmosphere(map) {
  if (!map ||
      typeof map.skyColor === 'undefined' ||
      typeof map.fogColor === 'undefined' ||
      typeof map.fogDensity === 'undefined' ||
      typeof map.lightColor === 'undefined' ||
      typeof map.accent === 'undefined') return;

  // Sky + fog (fog is recreated — density changes per map)
  if (scene.background) scene.background.setHex(map.skyColor);
  else scene.background = new THREE.Color(map.skyColor);
  scene.fog = new THREE.FogExp2(map.fogColor, map.fogDensity);

  // Key light keeps its intensity, takes the map's light color
  dirLight.color.setHex(map.lightColor);

  // Fill lights get a subtle accent tint
  const accentColor = new THREE.Color(map.accent);
  ambientLight.color.copy(new THREE.Color(0x404070).lerp(accentColor, 0.3));
  hemiLight.color.copy(new THREE.Color(0x6688ff).lerp(accentColor, 0.25));
  hemiLight.groundColor.copy(new THREE.Color(0x331122).lerp(accentColor, 0.15));

  // Scatter the 5 accent point lights across the arena with varied intensities
  const spread = [[-60, 8, -60], [60, 8, -60], [-60, 8, 60], [60, 8, 60], [0, 8, 0]];
  const intensities = [0.8, 0.55, 0.7, 0.45, 0.65];
  for (let i = 0; i < pointLights.length && i < spread.length; i++) {
    const pl = pointLights[i];
    pl.color.setHex(map.accent);
    pl.intensity = intensities[i];
    pl.position.set(spread[i][0], spread[i][1], spread[i][2]);
  }

  if (window._dustPoints && window._dustPoints.material) {
    window._dustPoints.material.color.setHex(map.accent);
  }
}

// --- SETTINGS PERSISTENCE ---
function loadSettings() {
  try {
    const raw = localStorage.getItem('voidstrike-settings');
    if (!raw) return;
    const s = JSON.parse(raw);
    if (typeof s.sensitivity === 'number') state.settings.sensitivity = s.sensitivity;
    if (typeof s.volume === 'number') state.settings.volume = s.volume;
    if (typeof s.crosshair === 'string') state.settings.crosshair = s.crosshair;
    if (typeof s.fov === 'number') state.settings.fov = Math.max(60, Math.min(110, s.fov));
    if (typeof s.flashlight === 'boolean') state.settings.flashlight = s.flashlight;
  } catch (e) { /* ignore quota / parse */ }
}
function saveSettings() {
  try { localStorage.setItem('voidstrike-settings', JSON.stringify(state.settings)); } catch (e) { /* ignore */ }
}
function loadScores() {
  try { return JSON.parse(localStorage.getItem('voidstrike-scores') || '{}'); } catch (e) { return {}; }
}
function saveHighScore(mode, kills) {
  try {
    const s = loadScores();
    if (!s[mode] || kills > s[mode]) {
      s[mode] = kills;
      localStorage.setItem('voidstrike-scores', JSON.stringify(s));
      return true;
    }
  } catch (e) { /* ignore */ }
  return false;
}
loadSettings();
if (typeof state.settings.fov === 'number') camera.fov = state.settings.fov;

// --- STARFIELD + DUST (persist across map rebuilds) ---
(function buildAtmosphereFX() {
  const starPos = [];
  for (let i = 0; i < 900; i++) {
    const th = Math.random() * Math.PI * 2;
    const ph = Math.acos(2 * Math.random() - 1);
    const r = 170 + Math.random() * 20;
    starPos.push(r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph) * 0.65, r * Math.sin(ph) * Math.sin(th));
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xccf6ff, size: 0.55, transparent: true, opacity: 0.85 }));
  scene.add(stars);

  const dustPos = [];
  for (let i = 0; i < 140; i++) dustPos.push(Math.random() * 170 - 85, 0.4 + Math.random() * 10, Math.random() * 170 - 85);
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.Float32BufferAttribute(dustPos, 3));
  const dustPoints = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0x88c8ff, size: 0.09, transparent: true, opacity: 0.32 }));
  scene.add(dustPoints);
  window._dustPoints = dustPoints;
  (function tickDust() {
    requestAnimationFrame(tickDust);
    dustPoints.rotation.y += 0.00018;
    stars.rotation.y += 0.00004;
  })();
})();
