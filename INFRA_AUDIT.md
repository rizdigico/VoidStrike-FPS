# VoidStrike — Infrastructure Audit

Date: 2026-08-01 (updated after full build + E2E)
Scope: serving/dependency/CDN/deploy infrastructure for the single-file static site.

## Gameplay refactor — COMPLETE

The original prototype's known bugs were all addressed in the VoidStrike rewrite:

| Original issue | Resolution |
|----------------|------------|
| Ground missing from collidables | Ground handled by design — the player is y-clamped at eye height, projectiles despawn at `y < 0`, enemies never change y. Adding the floor to collidables would only break horizontal raycasts. |
| One-directional weapon scroll | `cycleWeapon` now wraps: cycling within unlocked weapons (0..currentWeapon) in both directions. |
| Duplicate mousedown listeners | Single `mousedown` listener in the input section. |
| Old hitboxes | Collision rebuilt on `Box3` per-mesh bounds for player, enemies, and projectiles. |

## package.json — UPDATED

Rewritten. Valid JSON, dependency tree verified clean (`npm ls --depth=0`: http-server@14.1.1, playwright@1.62.1, no errors).

- Name: `arsenal-fps` → `voidstrike-fps`.
- `npm start` → `http-server . -p 8080 -c-1` (serves repo root on port 8080, caching disabled).
- `npm test` → `node test/run-e2e.js` — full Playwright end-to-end suite (25 checks, all green).
- Removed `@playwright/test` (the suite uses the plain `playwright` library).

## Repository URL — RESOLVED

- package.json points at `github.com/rizdigico/VoidStrike-FPS` (the push target).
- git remote `origin` was reset to `https://github.com/rizdigico/VoidStrike-FPS.git` before the push.
- `.github/workflows/deploy.yml` deploys on push to `master`. GitHub Pages source must be set to "GitHub Actions" (the previous `gh api .../pages` attempt failed with 422; the Actions workflow avoids that path entirely — see `.omc/state/last-tool-error.json`).

## Deployment — VERIFIED OK, no changes

- `vercel.json`: valid for static deploy (@vercel/static build + SPA catch-all route to /index.html). Works; modern Vercel needs no config at all for a static root.
- `.github/workflows/deploy.yml`: valid GitHub Pages workflow (configure-pages → upload-pages-artifact → deploy-pages).

## CDN / offline audit — PASS

index.html has exactly ONE external fallback resource:

- Line ~184: `https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js` — HTTPS, liveness verified.
- The repo ships a local `three.r128.min.js` (603 KB) loaded first; the CDN is only hit if the local copy is missing → fully offline-capable.
- Version note: r128 is old (2021) but pinned and functional; the game's API usage is r128-compatible. Any version bump must be deliberate.

## Placeholder directories — NOT created (deliberate)

Single-file layout is preferred per project direction; everything (HTML/CSS/JS) stays in `index.html`. Node modules / tooling live at repo root via package.json only.

## Local workspace leakage

`.omc/` (tool state) contains session state, not project files. It is already tracked from the original foundation commit and left as-is — out of scope for this pass.
