# Development

## Run, build, test
* Run: open `index.html`. Build the single file: `python tools/build_single_file.py` (needs only Python).
* Tests: see `tests/README.md` (Playwright + Chromium).

## Add a body
Add an object to `bodies` in `js/data/catalog.js` (copy a neighbour). Fields used: `id`, `name`, `type` (`planet` or `moon`), `classLabel`, `dataNote`, `mass` (kg), `radius` (km), `orbitRadius` (km, distance at start), `parentId`, `rotationPeriod` (s), `rotationAxis`, `color`, `active`, `initialPhase`, `velocityFactor` (1 = circular; use sqrt(1+e) when starting at perihelion), `inclination` (rad), `trailSampleSeconds`, `albedo`, `temperature`. Then add a matching entry to `sections` and a switch in `params` (copy an existing pair). Optional: a texture profile in `PT` (`js/features/planet-textures.js`); unknown ids get a grey cratered texture tinted with `color`. Add the Indonesian name to `js/i18n/dictionary.js` if it differs from the English one.

## Add or change a translation
`js/i18n/dictionary.js`: `exact` maps an English string to Indonesian; `patterns` are regular expressions for dynamic sentences (`$1` captured text, `$n1` body name translated, `$u1` dictionary lookup). Rules: write numbers in English format (1.41, 1,000), because the runtime converts them; keep the English text identical to the source string (it is the lookup key); a missing entry shows English. Patterns that match a whole string (`^...$`) run first and only one of them applies; partial patterns then run in order.

## Add a feature
1. Create `js/features/my-feature.js` with `'use strict';` and `function MY_FEATURE(sim){ ... }`.
2. Add its `<script src>` to `index.html`, after `js/core/engine.js` and before `js/main.js`.
3. Call `MY_FEATURE(em)` in `js/main.js`, before `I18N_INIT(em)` if it adds visible text.
4. Add its strings to the dictionary and a test to `tests/`.
Use the engine through `sim` (`sim.physics`, `sim.stateManager`, `sim.sceneManager`, `sim.onFrame(cb)`, `sim.setParam`, `sim.selectBody`, ...). Prefer in-place edits of `ph.bodies` / `ph.activeBodies` when a feature may run inside a physics step (the integrator holds a reference to the array).

## Sizes
Use `CR(body)` (stable contact radius, scene units) for drawn-contact tests, moon-orbit scaling and effect size. Do not use `body.visualRadius` for logic: it includes the zoom-dependent minimum on-screen size.

## Conventions
* Do not change physical parameters to make visuals or FPS better; separate drawn size from physical size.
* Everything created must be disposed (geometry, material, textures, listeners, DOM) when removed.
* Respect `prefers-reduced-motion`; give every control a text label.

## Engine bundle
`js/core/engine.js` is minified; its original sources are not part of this project. To maintain the engine itself, obtain the original Vite project and rebuild; then re-apply the small edits listed in `docs/ARCHITECTURE.md`.
