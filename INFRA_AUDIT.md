# VoidStrike — Infrastructure Audit

Date: 2026-08-01 (updated after the full modular revamp + E2E green)
Scope: serving / dependency / CDN / deploy infrastructure for the static browser FPS.

## Build state — VERIFIED

- `npm test` == `node test/run-e2e.js`, Playwright headless Chromium (swiftshader).
- `npm start` == `http-server . -p 8080 -c-1` — serves the repo root on port 8080
  with caching disabled so on-disk edits are picked up live.
- `npm ls --depth=0` is clean: `http-server`, `playwright` (dev only).

## package.json — FINAL

- Name `voidstrike-fps`, scripts `start` and `test` only.
- Removed `@playwright/test`; the suite uses the plain `playwright` library.
- `npm start` → `http-server . -p 8080 -c-1` (caching off).
- `npm test` → `node test/run-e2e.js` (full Playwright end-to-end suite, **33
  checks, all green**).

## Repository URL — RESOLVED

- `package.json` points at `github.com/rizdigico/VoidStrike-FPS`.
- git remote `origin` == `https://github.com/rizdigico/VoidStrike-FPS.git`,
  branch `master`, auth verified, last push target confirmed.

## Architecture — modular JS (was single-file)

The game no longer lives in one `<script>` block. `index.html` now loads
13 small modules in dependency order:

```
index.html → js/audio.js → js/weapons.js → js/core.js → js/maps.js
→ js/viewmodel.js → js/entities.js → js/input.js → js/game.js
→ js/ui.js → js/physics.js → js/modes.js → js/boot.js → js/menu.js
```

Each module owns one concern (weapons table, map builder, enemy AI, HUD,
physics helpers, mode hooks, menu navigation, etc.). `boot.js` exposes the
`window.VS` test/debug hook and wires the start/play-again/respawn/menu
buttons. `js/_CONTRACT.md` documents the cross-module data contracts — it is
build/reference documentation and is **not** loaded by the page.

## Gameplay fixes — COMPLETE

| Original issue | Resolution |
|----------------|------------|
| Enemy AI shot through walls | `enemyShoot` (entities.js) raycasts against `mapObjects` from the enemy eye to the player; a nearer wall hit spawns a wall tracer and does **zero damage**. Verified by E2E test [9]. |
| Guns fired through geometry on spawn | Player spawns at the active map's first spawn in `resetGame`; tests pin enemies (`window.__calmEnemies`) for deterministic health asserts. |
| One-directional weapon scroll | `cycleWeapon` wraps within unlocked weapons in both directions. |
| Duplicate `mousedown` listeners | Single listener in `input.js`. |
| Old hitboxes | `Box3` per-mesh collision bounds for player, enemies, and projectiles. |
| Survival mode was knife-only | `Modes.onGameReset` now sets `maxUnlocked = WEAPONS.length - 1` for survival, so the full 12-weapon roster is usable. |
| ENTER THE VOID left stale mode/map | `startBtn` now hard-sets Classic / Nexus / Normal before `startGame()`. |
| Stale HUD after mode change | `menuPlayBtn` calls `updateHUD()` after `startGame()` so the objective, wheel and ammo reflect the new mode. |

## Game content

- **12 weapons** (indices 0–11): Knife, Pistol, SMG, Shotgun, Rifle, Sniper,
  Crossbow, Rocket Launcher, Minigun, Plasma Rifle, Grenade Launcher, Golden
  Blade.
- **5 maps**: Nexus Arena (byte-identical to the original central arena),
  Warehouse Depot, Crystal Courtyard, Neon Warp, Shattered Towers.
- **4 modes**: Classic, Deathmatch, Survival, Timed — each with a self-contained
  `mode-` DOM badge set (banner / score / timer / over / restart).
- **4 enemy classes**: Grunt, Rusher, Tank, Sniper — with per-class speed,
  health, fire rate, accuracy, spread and engagement range; 3 difficulty tiers
  scale them further.
- **13-map load-time validation**: `maps.js` builds every map at load and lands
  on `buildMap(0)`, so a broken map definition never reaches the menu.

## CDN / offline audit — PASS

- Exactly ONE external fallback resource: `three.r128.min.js` lives locally; if
  it fails to load, `index.html` injects the r128 CDN copy from cdnjs
  (`https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js`,
  HTTPS, liveness verified).
- r128 is old (2021) but pinned and functional; the game's API surface is
  r128-compatible. Any version bump must be deliberate.

## Serving / deployment — VERIFIED OK, no changes

- `vercel.json`: valid static config (SPA catch-all to `/index.html`). Works
  for a static root.
- `.github/workflows/deploy.yml`: valid GitHub Pages workflow
  (configure-pages → upload-pages-artifact → deploy-pages) triggered on push
  to `master`. GitHub Pages source must be set to **"GitHub Actions"**.

## Project structure

```
arsenal-fps/               # repo checkout (dir name is legacy; game is VoidStrike)
├── index.html             # markup + CSS + Three.js loader + script order
├── three.r128.min.js      # local Three.js (603 KB) — offline play
├── js/                    # game modules (13 files)
├── test/run-e2e.js        # Playwright end-to-end suite (33 checks)
├── package.json
├── README.md
└── INFRA_AUDIT.md
```

## How to run / verify

```bash
npm start          # → http://localhost:8080
npm test           # → boots a static server on :8097, runs 33 E2E checks
```
