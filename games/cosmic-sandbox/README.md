# Cosmic Sandbox

An interactive solar-system simulator in the browser (Three.js, no server, works offline): the Sun, the 8 planets,
Pluto and four other dwarf planets, 21 moons, an asteroid belt and comets; you can drag, throw and create objects,
measure distances, and watch collisions with explosions sized by the energy of the impact. The interface is available
in Bahasa Indonesia and English.

It is an **educational simulation**: physics, temperatures and collision outcomes are simplified approximations,
not precise astronomical or climate predictions. Astronomical figures were written from NASA reference data and
were not re-fetched from the network (see `docs/ARCHITECTURE.md`).

## Run it

* **Project folder:** open `index.html` in a modern browser with WebGL. No server and no internet connection are needed. (Tested only in Chromium; other browsers are untested.)
* **Single file:** open `dist/cosmic-sandbox.html` (the same app in one file, handy to share).
* Rebuild the single file after changing the sources: `python tools/build_single_file.py`

## Folder layout

```
cosmic-sandbox/
├─ index.html                 page markup + the ordered list of scripts
├─ css/
│  └─ styles.css              all styles (observatory theme, panels, sidebar, graphs)
├─ js/
│  ├─ data/
│  │  └─ catalog.js           planets, dwarf planets, moons, per-body switches, presets (data only)
│  ├─ i18n/
│  │  ├─ dictionary.js        English -> Bahasa Indonesia strings and sentence patterns (data only)
│  │  └─ i18n-runtime.js      language switch, key based translator, DOM translation, number format
│  ├─ core/
│  │  └─ engine.js            Three.js + the original simulator core (minified bundle, lightly patched)
│  ├─ features/               one file per feature, built on the engine
│  │  ├─ small-bodies.js      asteroid belt and comets
│  │  ├─ risk-filter.js       removes false "collision course" warnings
│  │  ├─ planet-textures.js   procedural planet and moon textures
│  │  ├─ saturn-rings.js      Saturn rings
│  │  ├─ moons.js             visual scale of moon orbits, parent activation, adaptive timestep
│  │  ├─ body-sizes.js        body sizes proportional to the real radii (same exaggeration for every body)
│  │  ├─ grid-measure.js      adaptive grid rings, units, two-object ruler
│  │  ├─ interaction.js       drag / throw / set velocity / place, create objects, undo, save and load
│  │  ├─ collisions.js        collision detection, realistic response, explosions, events panel, impactor launcher
│  │  └─ alerts.js            sidebar alerts list (replaces pop-up toasts)
│  └─ main.js                 start-up: creates the simulation and starts every feature
├─ docs/
│  ├─ ARCHITECTURE.md         how the pieces fit together, bundle edits, physics and data notes, limitations
│  ├─ USER_GUIDE.md           how to use the controls
│  ├─ DEVELOPMENT.md          how to add a body, a translation or a feature; build and test
│  └─ CHANGELOG.md            what was added in each stage
├─ tests/                     Playwright browser tests (see tests/README.md)
├─ tools/
│  └─ build_single_file.py    builds dist/cosmic-sandbox.html
└─ dist/
   └─ cosmic-sandbox.html     the single-file build
```

## Tests

```bash
pip install playwright && playwright install chromium
python tests/test_regression.py        # catalogue, physics, features, grid, language, memory, accessibility, WebGL fallback
python tests/test_collisions.py modes  # more groups: realistic, scale, tidal
```
See `tests/README.md` for details and what is not covered.
