# Changelog

Work was done in stages on top of the original single-file build.

1. **Audit** of the bundled build: architecture, physics engine, collision detector, UI, test baseline.
2. **Catalogue**: 8 planets, Pluto, Ceres, Haumea, Makemake, Eris (orbits from a, e, i), later switched on by default.
3. **Small bodies and moons**: 21 moons with correct parents, adaptive timestep, per-parent visual scale, synthetic asteroid belt, Halley and 67P; procedural textures; Saturn rings.
4. **Grid and measurement**: adaptive rings, units, two-object ruler, visual-scale notice.
5. **Interaction**: drag, throw, set velocity, place, create/duplicate/delete, undo, save/load.
6. **Collisions**: classic response modes, explosion effects sized by energy, events panel, impactor launcher, drawing-based contact and drop magnet.
7. **Language**: Bahasa Indonesia / English with a separate dictionary, key based translator, locale number formatting.
8. **Quality**: faster textures, accessibility, regression and memory tests, WebGL fallback message, documentation.
9. **Body sizes**: every body is drawn at the same exaggeration of its real radius, so the Sun is larger than Jupiter and Saturn and the ratios match the real ones; minimum on-screen size for tiny bodies; stable contact radius.
10. **Later changes**: pop-up toasts replaced by the sidebar Alerts list; realistic collision model (impact angle, hit-and-run, partial and catastrophic disruption, airburst, tidal disruption); all planets active at start-up; project split into folders with a single-file build.
