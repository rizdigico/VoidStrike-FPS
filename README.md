# VoidStrike

A fast, chaotic, **single-file browser FPS** built on Three.js. No build step, no bundler, no server-side game code — the whole game lives in **one `index.html`** you can just open in a browser.

You start with a humble knife and fight waves of AI bots. Every kill upgrades you to the next weapon. Make it all the way to the **Golden Blade** and land the final kill to win. Think classic gun-game, but running entirely in your browser.

## Features

- **9-weapon gun game** — knife → pistol → SMG → shotgun → rifle → sniper → crossbow → rocket launcher → golden blade, one kill at a time
- **AI bots** that wander, chase, strafe, and shoot back
- **Hitscan + projectile combat** — hitscan pellets with spread, and physics-driven crossbow bolts and explosive rockets with splash damage
- **Headshots** (2.5× damage) with damage numbers and hit markers
- **Sprint, crouch, jump, reload, auto-reload** and full first-person movement with bob and step sounds
- **HUD** with health, ammo, kill feed, objective tracker, minimap, damage indicators and a live weapon wheel
- **Procedural audio** via Web Audio API (no audio files needed) — gunshots, explosions, hits, reloads, upgrades, deaths
- **Pause** (Esc) and **death / victory screens** with instant respawn
- Offline-capable: ships with a local copy of Three.js and falls back to a CDN only if it's missing

## Run It

### The easy way (just open the file)

The entire game is self-contained in `index.html` plus a local `three.r128.min.js`. If both files sit side by side, **no internet connection is needed at all**.

> Double-click `index.html`, or drag it into any modern browser. That's it.

### Serve it locally (recommended)

Some browsers are picky about `file://` pages — pointer lock and other APIs behave more reliably over HTTP:

```bash
npm start          # serves the folder at http://localhost:8080 and opens it
# or without installing:
npx http-server .
```

`npm start` runs `http-server` from devDependencies with caching disabled. No installation is required beyond Node for the `npx` variant.

## Controls

| Input | Action |
|-------|--------|
| **W A S D** (or arrow keys) | Move |
| **Mouse** | Aim / look |
| **Left Click** | Shoot (hold for automatic weapons) |
| **R** | Reload |
| **Space** | Jump |
| **Shift** | Sprint |
| **Ctrl** | Crouch (moves slower, harder to hit) |
| **1 – 9** | Select weapon (unlocked weapons only) |
| **Scroll Wheel** | Cycle through unlocked weapons |
| **Esc** | Pause / resume |
| **Click** the start screen | Lock pointer & begin |

## Weapons

Progression order — one kill advances you to the next weapon. Melee weapons never run out of ammo.

| # | Weapon | Type | Notes |
|---|--------|------|-------|
| 1 | **Knife** | Melee | Silent, fast, brutal up close. Fastest movement. |
| 2 | **Pistol** | Hitscan | Reliable sidearm. Accurate and quick to reload. |
| 3 | **SMG** | Auto hitscan | High fire rate, shreds at close range. |
| 4 | **Shotgun** | Hitscan | 8 pellets per shell — devastating up close, useless far away. |
| 5 | **Rifle** | Auto hitscan | Balanced automatic for mid-range fights. |
| 6 | **Sniper** | Hitscan | Huge damage, pin-point accurate, slow. Land those headshots. |
| 7 | **Crossbow** | Projectile | Silent heavy bolt. Pure damage, no splash. |
| 8 | **Rocket Launcher** | Projectile | Single rocket with area splash damage. Watch your own feet. |
| 9 | **Golden Blade** | Melee | The endgame. One kill with it and **you win**. |

Headshots deal **2.5× damage** and are worth chasing on every weapon.

## Mechanics

- **Gun game progression** — each kill instantly upgrades you to the next weapon with full ammo. Locked weapons show up greyed out on the weapon wheel until you earn them.
- **Sprint** — hold Shift to move faster. Heavier weapons (sniper, rocket launcher, shotgun) are slower even at sprint; knives let you fly around the map. Sprinting is based on your equipped weapon's move-speed modifier.
- **Crouch** — hold Ctrl to duck to a lower eye height; you move slower but present a smaller target.
- **Jump** — Space. Useful for clearing crates, dodging bots, and generally being hard to hit.
- **Reload** — manual with R, or automatic when your mag runs dry. Watch your ammo.
- **Projectiles** — crossbow bolts and rockets are real physics objects: they fly, arc, collide with the map, and rockets detonate on impact with a damage-dealing explosion that can hurt you too.
- **Bots** — AI enemies roam the map, detect you, chase, strafe, and shoot back within range. Kill them to climb the weapon ladder. They respawn so the pressure never stops.
- **Health & respawn** — take damage and the screen flashes red. When you drop, hit **Respawn** and jump right back in — your weapon progress is kept.
- **Win** — get a kill with the **Golden Blade** and the game is yours.

## Tech

- [Three.js `r128`](https://threejs.org/) — local copy with CDN fallback
- Vanilla JavaScript, all game logic in one `<script>` block
- Web Audio API for fully procedural sound (no asset files)
- Pointer Lock API for mouse-look
- Everything is drawn with Three.js primitives — no textures, no models, no assets

## Project Structure

```
arsenal-fps/
├── index.html          # The entire game. HTML + CSS + JS in one file.
├── three.r128.min.js   # Local Three.js copy (offline play; CDN fallback if removed)
├── test/
│   └── run-e2e.js      # Playwright end-to-end suite
├── package.json        # Dev/test tooling only (start + test scripts)
└── README.md
```

## Testing (Playwright)

The repo ships a full end-to-end suite that boots the real game in headless Chromium and verifies page load, the 9-weapon arsenal, HUD state, firing/ammo/fire-rate, reload (manual + auto), weapon-switch bounds, hitscan damage, kills/upgrades/killfeed, crossbow & rocket projectiles, explosions, the victory sequence, damage/death/respawn, movement, crouch, pause/resume, and a final zero page-error check.

```bash
npm install          # install dev deps (playwright, http-server)
npx playwright install chromium   # downloads the browser binary
npm test             # runs the E2E suite against http://localhost:8097
```

> These are dev-only dependencies — the game itself has **zero** runtime dependencies and needs no `npm install` to play.

## Heritage

VoidStrike grew out of an earlier prototype internally code-named *arsenal*. That legacy lives on only in the repo/folder names — the game is entirely VoidStrike now.

## Credits

- Built with [Three.js](https://threejs.org/) (MIT)
- Sound: generated at runtime with the Web Audio API
- Everything else: hand-rolled vanilla JS in a single HTML file

## License

ISC
