# Architecture

## Why plain `<script>` files
The scripts are classic scripts loaded by `index.html` in a fixed order, not ES modules. Browsers refuse to load
ES modules from `file://`, and the project is meant to work by double-clicking `index.html`. All scripts therefore share
one global scope: the feature files use the engine's top-level names directly (`K` = Vector3, `fi`/`ei` = geometry and
attribute classes, `fp` = body classes, `bf` = time formatter, and so on). These are short minified names; do not
reuse them for new top-level declarations.

## Load order (index.html)
1. `js/data/catalog.js` defines `window.COSMIC_CATALOG` (bodies, sidebar sections, switches, presets).
2. `js/i18n/dictionary.js` defines `const I18N_DATA`.
3. `js/core/engine.js` defines Three.js, the physics engine, scene, controls, UI and graphs. It merges `COSMIC_CATALOG` into its tables.
4. `js/features/*.js` and `js/i18n/i18n-runtime.js` only declare functions (`BELT`, `RISKOK`, `RAMP`/`PT`/`TEX`, `RINGS`, `GRID`, `DRAG`, `COLLIDE`, `ALERTS`, `MS`/`MOONS`, `I18N_INIT`).
5. `js/main.js` creates the simulation and UI, then calls the features in this order: `BELT, MOONS, TEX, RINGS, GRID, DRAG, COLLIDE, ALERTS, I18N_INIT`. The language layer runs last so it also translates the panels the other features add.

## Features and their handles
Each feature attaches what other code (and the tests) may need to `window.cosmic.simulation`:

| File | Function | Handle | Purpose |
|---|---|---|---|
| small-bodies.js | `BELT` | `sim.belt` | synthetic asteroid belt (seeded, Kepler orbits, drawn as points), Halley and 67P |
| risk-filter.js | `RISKOK` | - | used by the engine's collision-risk warning |
| planet-textures.js | `PT`, `TEX` | `sim.tex` | textures generated on first activation (one body per frame) |
| saturn-rings.js | `RINGS` | `sim.rings` | ring geometry with a radial opacity profile |
| moons.js | `MS`, `MOONS` | - | per-parent visual scale, enabling a moon enables its parent, fixed timestep shrinks for fast moons |
| body-sizes.js | `CR`, `SIZES` | `sim.sizes` | drawn size = the same exaggeration (default x40) of every body's real radius, with a minimum on-screen size; stable `contactRadius` per body |
| grid-measure.js | `GRID` | `sim.measure` | distance rings, units, ruler, scale notice |
| interaction.js | `DRAG` | `sim.interact` | drag/throw/velocity/place, `create`/`remove`, undo history, save/load |
| collisions.js | `COLLIDE` | `sim.collide`, `sim.collisionLog` | detection on drawn or physical radii, responses, effects, panel, launcher |
| alerts.js | `ALERTS` | `sim.alertLog` | alerts list and event log in the sidebar |
| i18n-runtime.js | `I18N_INIT` | `window.cosmic.i18n` | `t(key)`, `tr(text)`, `setLang(l)` |

## Edits made to the engine bundle
The engine is a minified Vite build and its source is not available, so the changes below were applied as small patches:
* catalogue tables (`D`, `j`, `P`, `dp`) take their extra entries from `window.COSMIC_CATALOG`;
* `scaleFor` uses `MS` for moons of planets other than Earth;
* camera near/far/max distance and the grid size were enlarged for the outer solar system;
* the inspector shows a class label and a data note per body;
* `setClimateVisual` skips bodies flagged `noClimateLook`; climate warnings are issued only for Earth;
* the collision-risk warning calls `RISKOK`;
* `Body` instances may carry `custom`, `held` and `config.fragment` flags used by the features.

## Physics and data notes
* Newtonian N-body gravity with the engine's integrators; no physics parameter is altered to improve frame rate or looks.
* Planet orbits start at perihelion from (a, e, i); moons start on circular orbits in their planet's equatorial plane (approximation).
* Collision responses: classic modes (Merge, Bounce, Impact, Fragmentation, Visual only) and the default **Realistic** mode (impact angle from the relative position and velocity, hit-and-run, cratering, partial and catastrophic disruption using remnant-mass relations, airburst in atmospheres, tidal disruption inside the Roche limit). All are simplified models; see the full description in the project documentation.
* Drawn sizes keep the real proportions (Sun about 109 x Earth, Jupiter about 11 x Earth) because one exaggeration factor is applied to every body; a minimum on-screen radius (default 4 px) keeps small bodies visible when far away, so at the default zoom the planets look alike and only zooming in shows their true proportions. The previous per-type enlargement can be restored in the "Body sizes" panel. Orbit distances and moon orbits use their own visualization scales (see the notice in the app).
* Contact can follow the drawn (enlarged) size (the stable `contactRadius`, not the zoom-dependent drawn size) or the physical radius; moon-planet pairs always use physical radii.
* **Data sources:** masses, radii, orbital elements, rotation and tilt were written from NASA Planetary Fact Sheet and NASA/JPL satellite data as rounded values and were not re-fetched from the network. The least certain values are Haumea and Makemake (mass, radius) and the axial tilts of Haumea, Makemake and Eris (set to 0). Comet orbital elements are from memory with an arbitrary start phase.

## Known limitations
* No argument of perihelion or ascending node for planets; moon orbits are circular without real inclinations.
* The belt and comets are not part of the N-body gravity and cannot be selected or hit.
* Missing: Nix, Hydra, Kerberos, Styx, Nereid; named asteroids; near-Earth objects; Kuiper belt objects; star type in "Create object"; rings of other planets; a "change Earth's orbit" preset.
* The climate model has no greenhouse effect for other planets (equilibrium temperature only).
* Not tested: touch screens, mobile browsers, real GPUs, browsers other than Chromium, simulations of many simulated years.
* With proportional sizes, planets are tiny compared with their distances, so random drawn-contact collisions are rare; use the drop magnet or the Impactor launcher.
* The engine bundle cannot be split further or made readable without its original source.
