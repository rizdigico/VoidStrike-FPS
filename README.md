# VoidStrike

A fast, chaotic **browser FPS** built on Three.js. No bundler, no build step —
the whole game is a single self-contained page you can play offline in any
modern browser. Start with a knife, fight through waves of AI bots, and make
every kill count: **gun-game ladder, team deathmatch, survival horde, and timed
kill races**, across five hand-built arenas.

## Quick start

```bash
npm start          # serves http://localhost:8080 and opens the game
# or, with no install:
npx http-server . -p 8080
```

Then click **ENTER THE VOID** — or open `index.html` directly (works best over
HTTP for pointer-lock/mouselook).

## Features

- **4 game modes** — Classic (gun-game to the Golden Blade), Deathmatch (first
  to 20), Survival (5 waves × 30s, 3 lives, enemies toughen each wave), and
  Timed (most kills in 60s). Each mode has its own objective HUD and a restart
  button.
- **7 designed arenas** with real albedo textures (concrete, metal, crate, ice,
  lava, stone, neon grid) — three-lane Nexus dock, warehouse aisles, formal
  courtyard, H-plan neon streets, four-keep ruins, twin-furnace foundry, frost keep.
- **14-weapon progression** — knife → pistol → SMG → shotgun → rifle → sniper →
  crossbow → rocket launcher → minigun → plasma rifle → grenade launcher →
  railgun → flamethrower → golden blade. Each kill upgrades you (Classic only);
  every mode can also unlock the full arsenal.
- **HITSCAN + projectile combat** — accurate hitscan weapons with bloom, plus
  physics-driven crossbow bolts, rockets, plasma bolts and grenades that arc,
  collide, and detonate with area splash.
- **Wall-bouncing AI** — bots can *see* you through line-of-sight raycasts and
  cannot shoot through walls (or each other). Rushers, Grunts, Tanks and
  Snipers pick their engagement distance per class.
- **3 difficulty levels** — Easy / Normal / Hard scale enemy health and fire
  rate.
- **Headshots** (2.5× damage) with floating damage numbers and hit markers.
- **Full FPS movement** — sprint, crouch, jump, **slide** (sprint+crouch),
  ADS (right-click), view-model sway, sniper/rail scope, procedural muzzle
  flash and screen shake.
- **World pickups** — health orbs, ammo crates, damage boosts and speed boosts
  respawn around every arena.
- **Utility combat** — throwable grenades (G, 2 per life) and a melee bash (F).
- **Killstreaks & juice** — double/triple/mega banners, damage-direction ticks,
  reload bar, compass, Tab scoreboard, persistent high scores.
- **Procedural audio** — every gunshot, hit, explosion, reload and voice cue is
  generated at runtime with the Web Audio API. No asset files needed.
- **Complete HUD** — health, ammo/magazine, kill feed, weapon wheel, objective
  tracker, minimap, damage overlay, hit/miss markers, mode badges, wave & timer.
- **Pause / death / victory** screens with fast respawn and "play again".

## Controls

| Input | Action |
|-------|--------|
| **W A S D** (or arrows) | Move |
| **Mouse** | Aim / look |
| **Left Click** | Shoot (hold for automatic weapons) |
| **R** | Reload (manual; auto-reloads when the mag is empty) |
| **Right Click** | Aim down sights (tighter spread, FOV zoom, sniper scope) |
| **Space** | Jump |
| **Shift** | Sprint (faster on light weapons) |
| **Ctrl** | Crouch. Sprint + crouch while moving = **slide** |
| **G** | Throw a grenade (2 per life) |
| **F** | Melee bash |
| **Tab** | Scoreboard |
| **L** | Toggle flashlight |
| **1 – 0 / - = [ ]** | Select a weapon (only unlocked ones) |
| **Scroll Wheel** | Cycle through unlocked weapons |
| **Esc** | Pause / resume |
| **Enter the Void / PLAY** | Lock pointer & start |

## Game modes

| Mode | How you win | Weapons | Extra |
|------|-------------|---------|-------|
| **Classic** | Kill with the **Golden Blade** | Earn one per kill (ladder) | Gun-game |
| **Deathmatch** | First to 20 kills | All unlocked | Score HUD |
| **Survival** | Survive 5 waves | All unlocked, full ammo each wave | 3 lives, wave boss-scaling |
| **Timed** | Most kills in 60s | All unlocked | Countdown timer |

The mode/map/difficulty are selected in the **GAME SETUP** menu (`menuBtn`)
before you start, and the **QUIT TO MENU** button (`quitBtn`) drops you back to
the blocker at any time.

## Weapons

| # | Weapon | Type | Notes |
|---|--------|------|-------|
| 1 | **Knife** | Melee | Infinite ammo, fastest movement |
| 2 | **Pistol** | Hitscan | Reliable, quick reload (15+60) |
| 3 | **SMG** | Auto hitscan | 30-round mag, shreds up close (30+120) |
| 4 | **Shotgun** | Hitscan | 8 pellets/shell, 25m range (6+30) |
| 5 | **Rifle** | Auto hitscan | Balanced 5.56mm, 120m range (25+100) |
| 6 | **Sniper** | Hitscan | 95 dmg, 200m, pin-point (5+20) |
| 7 | **Crossbow** | Projectile | Silent heavy bolt, 110 dmg, no splash (4+24) |
| 8 | **Rocket Launcher** | Projectile | Splash radius 7, watch your feet (1+8) |
| 9 | **Minigun** | Auto hitscan | 100-round mag, 15 dmg/shot, bloom (100+300) |
| 10 | **Plasma Rifle** | Projectile | 60 dmg, 3.5m splash, energy bolt (12+60) |
| 11 | **Grenade Launcher** | Projectile | 90 dmg, 8m splash, arcing (4+16) |
| 12 | **Railgun** | Hitscan | 125 dmg, pinpoint beam, ADS scope (3+12) |
| 13 | **Flamethrower** | Auto hitscan | Short-range fire stream (80+160) |
| 14 | **Golden Blade** | Melee | Infinite ammo. Finish the game with it |

Headshots deal **2.5× damage** and light up the screen with a red hit marker.

## Arenas

1. **Nexus Arena** — breached orbital dock, three-lane combat with a central
   tower for hard cover.
2. **Warehouse Depot** — rusted cargo stacks and conveyor lanes.
3. **Crystal Courtyard** — reflective open plaza with sightlines for snipers.
4. **Neon Warp** — dark, neon-lit corridors and moving cover.
5. **Shattered Towers** — multi-level ruins with vertical play.
6. **Abyss Foundry** — sunken forge with lava channels and iron catwalks.
7. **Frost Spire** — frozen pillars and long sightlines for snipers.

## Architecture

The game is vanilla JavaScript split into small, single-responsibility modules
loaded in dependency order by `index.html`:

```
index.html            # markup + CSS + Three.js loader + SPA routing
three.r128.min.js     # local Three.js (offline) — CDN fallback if missing
js/
├── audio.js          # procedural Web Audio sound bank
├── weapons.js        # 12-weapon definition table (damage, fire rate, spread, splash, color)
├── core.js           # state, renderer, camera, lights, fog, atmosphere, globals
├── maps.js           # 5 arena definitions + buildMap / map switching
├── viewmodel.js      # first-person weapon model / sway / flash
├── entities.js       # enemy classes, AI (patrol→chase, LOS, strafe), spawns
├── input.js          # keyboard / mouse / wheel bindings
├── game.js           # loop, fire/combat, projectiles, explosions, movement, game flow
├── ui.js             # HUD, kill feed, weapon wheel, objective, crosshair styles
├── physics.js        # line-of-sight raycasts, knockback, recoil, bloom, spread
├── modes.js          # Classic / Deathmatch / Survival / Timed mode hooks + DOM badges
├── boot.js           # `window.VS` test/debug hook + event wiring + gameLoop start
└── menu.js           # main-menu cards (mode/map/difficulty), settings, volume routing
test/
└── run-e2e.js        # Playwright end-to-end suite
package.json          # dev tooling: `start` + `test`
```

**Physics & combat notes**
- Enemy vision/fire use a `THREE.Raycaster` against every `mapObject` wall, so
  bots **cannot shoot through walls** — blocked shots spawn a wall tracer and
  deal no damage.
- Rockets, plasma bolts and grenades obey gravity where appropriate and
  resolve on impact, map collision, range expiry, or `y > 50`.
- Bloom/recoil/knockback helpers are applied through a guarded API so script
  load order is never brittle (`typeof === 'function'` checks).

## Testing (Playwright)

The repo ships a **33-check** end-to-end suite that boots the real game in
headless Chromium and verifies page load, the 12-weapon arsenal, HUD object
text, firing/ammo/fire-rate, reload (manual + auto), weapon-switch bounds,
scroll wrapping, hitscan damage, kills/upgrades/killfeed, projectile spawns,
projectile resolution, splash damage, the Golden Blade victory, damage/death/
respawn, movement/crouch, pause/resume, **game modes (victory + survival
auto-respawn + timed countdown)**, **map switching**, an **LOS wall-block
test that proves bots can't shoot through the Nexus tower**, and the
**main-menu card + play-button wiring** — ending with a zero page-error sweep.

```bash
npm install                 # playwright + http-server (dev only)
npx playwright install chromium
npm test                    # runs the E2E suite against http://localhost:8097
npm run test:battle         # headless runtime battle-test (no browser download)
```

> These are *dev-only* dependencies — the game itself has **zero** runtime
> dependencies and runs with no install.

## Run it locally

```bash
npm start          # http-server . -p 8080 -c-1
open http://localhost:8080
```

## License

ISC
