# Tests

Browser tests written with Playwright (Chromium). They load `index.html` from disk, drive the app through
`window.cosmic.*` and the on-screen controls, and print `PASS`/`FAIL` lines.

```bash
pip install playwright
playwright install chromium
python tests/test_regression.py            # catalogue, physics, original features, grid, language, memory, accessibility, WebGL fallback
python tests/test_collisions.py modes      # classic collision modes
python tests/test_collisions.py realistic  # impact angle, hit-and-run, airburst ...
python tests/test_collisions.py scale tidal
python tests/test_regression.py catalog --url file:///path/to/dist/cosmic-sandbox.html   # test the single-file build
```

* The tests use software WebGL, so they run without a GPU (slower than a real browser).
* A full run takes several minutes; run one group at a time on a slow machine.
* The simulation runs while the test is driven, so positions are compared in the same JavaScript tick where needed.
* Not covered: touch screens, mobile browsers, real GPUs, other browsers, long simulations (years of simulated time).
