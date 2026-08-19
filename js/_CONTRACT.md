# VoidStrike — Codebase Contract (read before editing anything)

This file is the single source of truth for the VoidStrike revamp. Every agent MUST
read this file **first**, then read the files you own, before editing anything.

## Repo root
`C:/Users/aariz/Kimi_HQ/arsenal-fps` (git remote = `https://github.com/rizdigico/VoidStrike-FPS`)

## Running the game
- Dev server: `npx http-server . -p 8080` from repo root, open `http://localhost:8080/`.
- E2E suite (Playwright, headless chromium + swiftshader, bundled static server on 8097):
  `npm test` from repo root. **You own zero files in `test/` — never touch `test/run-e2e.js`.**
  After your edits, run `npm test` and report the pass count in your summary.
  It must stay 26/26 green after your changes (some assertions will be updated by the
  integrator later — your job is to not break existing behavior).

## Script loading & conventions
`index.html` loads classic scripts in this order (all in `js/`):
`audio, weapons, core, maps, pickups, viewmodel, entities, input, game, ui, physics, modes, boot, menu`.

Rules for every file:
- First line must be `'use strict';`
- NO `import` / `export` / ES modules. Plain classic scripts, globals live on `window`.
- THREE r128 API only (`THREE.MeshStandardMaterial`, `THREE.Box3`, `THREE.Raycaster`,
  `THREE.PerspectiveCamera`, etc.). No new npm dependencies. Vanilla JS only.
- All file edits must pass `node --check js/<file>.js` (run from repo root).

## Global names (do NOT rename/remove — many files and the E2E tests depend on them)
| Symbol | Defined in | Purpose |
|---|---|---|
| `state` | core.js | All game state (fields below) |
| `scene`, `camera`, `renderer` | core.js | THREE scene graph |
| `ambientLight`, `dirLight`, `hemiLight` | core.js | Lights |
| `matFloor, matWall, matWall2, matCrate, matMetal, matRed, matBlue` | core.js | Shared materials |
| `playerCollider`, `EYE_HEIGHT` (1.7), `CROUCH_HEIGHT` (1.05) | core.js | Player metrics |
| `collidables` (array of `{box: THREE.Box3}`) | maps.js | Solid geometry for player/enemy collision |
| `mapObjects` (array of meshes) | maps.js | Raycast target for hitscan/projectiles |
| `mapMeshes` (array of meshes) | maps.js | Added by `addBox`, disposed on map rebuild |
| `addBox(x,y,z,w,h,d,mat)` | maps.js | Adds a solid box: collidables + mapObjects + mapMeshes |
| `MAPS` (array) | maps.js | Map registry; each entry `{id, name, tagline, skyColor, fogColor, fogDensity, lightColor, accent, spawns:[], build(){}}` |
| `currentMapIndex`, `buildMap(i)`, `getCurrentMap()`, `getMapSpawns()` | maps.js | Map lifecycle |
| `WEAPONS` (array) | weapons.js | Weapon registry (see section below) |
| `weaponGroup`, `currentWeaponModel`, `createWeaponModel(i)`, `updateWeaponModel()`, `muzzleFlash` | viewmodel.js | First-person weapon models |
| `enemies` (array), `ENEMY_COUNT` | entities.js | Bots |
| `createEnemy(i)`, `updateEnemyAI(e,dt)`, `moveEnemy`, `enemyShoot`, `respawnEnemy(e)` | entities.js | Bot lifecycle & AI |
| `keys`, `mouseDown` | input.js | Input state |
| `audio` | audio.js | `audio.play(name, vol)` sound effects |
| `fireWeapon`, `switchWeapon(i)`, `cycleWeapon(dir)` | game.js | Combat API |
| `reload`, `finishReload` | ui.js | Ammo reload logic (calls `updateHUD`) |
| `hitscanShot`, `spawnProjectile`, `updateProjectiles`, `removeProjectile`, `explode` | game.js | Projectile/explosion API |
| `spawnParticle`, `updateFx`, `createImpactSpark`, `shake` | game.js | VFX |
| `hitEnemy`, `killEnemy`, `hurtPlayer`, `playerDeath`, `respawnPlayer`, `gameWin` | game.js | Combat/flow |
| `updatePlayer`, `gameLoop` | game.js | Simulation |
| `resetGame`, `startGame`, `pauseGame`, `resumeGame` | game.js | Game flow |
| `createHitNumber`, `createTracer`, `reload`, `addKillFeed`, `updateHUD`, `drawMinimap` | ui.js | UI |
| `window.VS` | boot.js | Debug/test hook (fields below) |
| `window.Modes` | modes.js | Mode hooks — **guarded**: game.js calls `if (window.Modes && Modes.onKill) ...` etc. modes.js must define `Modes` as a plain global. |

### `state` fields (core.js) — may add fields, never remove/rename
`mode: 'classic'`, `mapIndex: 0`, `difficulty: 'normal'`,
`settings: { sensitivity: 1, volume: 0.7 }`,
`playing, paused, dead, won, health, currentWeapon, ammo[], reserveAmmo[], kills, deaths,
killsWithWeapon, killsToUpgrade, maxUnlocked, lastFireTime, reloading, reloadStart,
sprinting, crouching, canJump, velocity, yaw, pitch, stepTimer, muzzleFlashTimer,
damageTimer, hitMarkerTimer, shakeMag`.

### `window.VS` fields (boot.js) — must keep working
`state` (getter), `WEAPONS`, `enemies`, `projectiles`, `startGame`, `fire`, `switchTo`,
`cycleWeapon`, `reload`, `hurt(d,src)`, `kill(i)`, `explode(x,y,z,r,dmg)`, `respawn`,
`pauseGame`, `resumeGame`, `updateHUD`, `getCamera()`, `stepOnce(dt)`.
You may ADD fields (e.g. `setMode`, `setMap`, `setDifficulty`) but never remove existing ones.

## HUD element IDs (game.js / ui.js / boot.js reference them; E2E depends on them)
`blocker, startBtn, hud, crosshair, hitMarker, healthWrap, healthFill, healthText,
ammoWrap, weaponName, ammoCount, ammoReserve, scoreDisplay, killCount, objective,
killFeed, damageOverlay, minimap, minimapCanvas, weaponWheel, fps, pauseHint,
pauseScreen, resumeBtn, deathScreen, deathInfo, respawnBtn, victoryScreen, finalKills,
gameStats, playAgainBtn`.
UI may ADD elements (menus, settings, banners) but must never remove/rename these.

## Weapon registry contract (weapons.js)
- Fields per weapon: `name, type ('hitscan'|'projectile'|'melee'), damage, fireRate,
  magSize (Infinity for melee), reserve (Infinity for melee), range, spread, speed,
  auto (bool), pellets, reloadTime, color, moveSpeed`; optional `melee:true`,
  `splash:true, splashRadius:N`.
- **Order invariant (HARD)**: indices 0..8 are exactly `KNIFE, PISTOL, SMG, SHOTGUN,
  RIFLE, SNIPER, CROSSBOW, ROCKET LAUNCHER, GOLDEN BLADE`. `WEAPONS[WEAPONS.length-1]`
  (GOLDEN BLADE) is the victory weapon — the game ends when the player kills
  `state.killsToUpgrade` enemies with it. New weapons are inserted **after**
  ROCKET LAUNCHER and **before** GOLDEN BLADE only.
- `moveSpeed` is a movement multiplier; `hitscanShot` uses Raycaster near=0.1 far=`w.range`
  against `mapObjects` + enemy meshes; headshot = `hit.object === victim.head`, 2.5x damage.

## Enemy contract (entities.js)
- `createEnemy(index)` must return an object with at least:
  `group, body, head, hpBar, hpBarBg, lArm, rArm, lLeg, rLeg, name, health, maxHealth,
  state, speed, fireRate, lastFire, lastSeen, patrolTarget, patrolTimer, velocity, dead,
  respawnTimer, alertTimer, strafeDir, strafeTimer, animT`.
- `enemy.group.position` y should be ~0-1; the head mesh is the headshot target.
- Keep `ENEMY_COUNT` (8) driving the initial creation loop. May add class variants.
- **KNOWN BUG TO FIX**: `enemyShoot` currently deals damage with only a random chance and
  no wall check — enemies shoot through walls. Fix: raycast LOS from the enemy eye toward
  the player against `mapObjects`; if any hit is closer than the distance to the player,
  the shot is blocked (no damage, but tracer/spark at the wall impact).

## Modes hook contract (game.js → modes.js)
game.js calls these guarded hooks (modes.js must be safe to be absent):
- `Modes.onKill(enemy, headshot)` — after a kill is counted.
- `Modes.onPlayerDeath(killedBy)` — after the player dies.
- `Modes.onGameReset()` — at the end of `resetGame()`.
Modes may call `gameWin()`, `respawnPlayer()`, read `state`, and manipulate its own DOM.
Do NOT edit game.js's existing logic.

## File ownership (agents must NOT edit files they don't own)
- A Modes → `js/modes.js` (new)
- B Maps → `js/maps.js`
- C Entities/AI → `js/entities.js`
- D Weapons → `js/weapons.js`, `js/viewmodel.js`
- E Physics/combat → `js/game.js`, `js/input.js`, `js/physics.js` (new)
- F UI → `index.html`, `js/ui.js`, `js/menu.js` (new)
- G Core/atmosphere → `js/core.js`

The integrator (parent agent) owns `test/`, `js/_CONTRACT.md`, README/INFRA docs, git.

## Mode & difficulty IDs (fixed — used across modes.js / menu.js / maps / AI)
- Modes: `classic` (default, gun-game ladder), `deathmatch` (FFA first-to-20), `survival` (5 waves, 3 lives), `timed` (60s kill race). `state.mode` holds the active id.
- Difficulty: `easy`, `normal` (default), `hard`. `state.difficulty` holds it.
- For non-classic modes, modes.js sets `state.killsToUpgrade = 9999` on reset so game.js's classic ladder never triggers its own victory; classic sets it back to `1`.

## Atmosphere hook (cross-file, maps.js → core.js)
maps.js `buildMap()` must call `if (window.applyAtmosphere) applyAtmosphere(getCurrentMap());`
at the very end (after `MAPS[index].build()`). core.js defines `applyAtmosphere(map)` that applies
per-map `skyColor/fogColor/fogDensity/lightColor/accent` to scene.background, scene.fog, lights.

## Before finishing
1. `node --check` every file you edited.
2. `npm test` from repo root — must remain green.
3. Do not commit, push, or restart servers. Just report pass/fail + a short summary of
   what you changed and any new globals/IDs you introduced.
