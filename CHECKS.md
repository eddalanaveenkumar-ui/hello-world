# Reproduce the foundation checks

Use Node 22 or 24 and a local Chrome or Chromium. Set CHROME to the executable path if needed. In a clean source extraction run npm ci, then npm start. Visit http://127.0.0.1:8027/?local. Use another terminal in the same folder for tests. Do not use the committed Windows dependency tree on another platform.

```sh
node traffic.test.mjs
node coach.test.mjs
node visibility.test.mjs
node terrain-cache.test.mjs
node compaction.test.mjs
node monitor.test.mjs
node solids.test.mjs
node stream-benchmark.mjs
node foundation.mjs probe
node pack.mjs local-build.html
node offline-check.mjs local-build.html offline
```

For a browser where file navigation is restricted, LOOPBACK=1 runs only the standalone HTML through an ephemeral loopback server and rejects all additional HTTP requests. Direct file navigation is a separate test. On the target computer use HARDWARE=1 with offline-check.mjs for a headed 1920 × 1080 sample. On PowerShell set $env:HARDWARE='1' first. Confirm the adapter string and inspect sample scale and GPU query counts. A timer extension can be absent. The portable audit hook is available by appending ?audit to the standalone URL and calling window.cityAudit.report() in the console. A report with no valid GPU samples cannot establish a GPU budget.

STILLS=1 with foundation.mjs skips startup warmup and the live loop for explicit camera captures. Use only for visual inspection. The test script changes the served main module for this mode. Normal foundation.mjs executes the actual startup and four live frames before taking control of the camera. Raster readback time includes all queued work.

## Walk candidate probes

Run node locomotion.test.mjs for the synthetic terrain, wall and frequency probes. With the modular server on port 8027 run node gameplay.mjs third. It instruments the served main module to suppress the uncontrolled animation loop and first draw, advances the real update functions in fixed 1/60-second increments with key events and saves six frames from the actual renderer. It does not time normal gameplay. For a real standalone boot run LOOPBACK=1 node offline-check.mjs Terrian-walk.html walk from the extracted root after copying the HTML into city and running npm ci there. To sample developer camera transitions set the environment variable DEV=1. Normal gameplay hides atlas controls, so a hardware run should skip the developer buttons or select developer mode.

## Cascade cloud regression

Use a separate clean folder, npm ci and npm start. Open http://127.0.0.1:8027/?local or set TERRIAN_PREVIEW_URL to that route on another port. Chrome or Chromium is required for browser probes. Use CHROME to identify another installed executable.

From the project directory with the local server running, the following reproduce controlled checks. The water probe supplies a fixed render clock and changes the camera between frames. The impact probe uses a controlled obstacle. Browser probes that override the animation loop cannot measure gameplay frame rate.

```sh
node camera-orbit.test.mjs
node water-sim.test.mjs
node wake-events.test.mjs
node baseline.mjs play
WATER=1 node cloud-regression.mjs current.network
node traffic-state.test.mjs current.network
node route-test.mjs current.network routes 7200
COMPACT=1 node mobility-profile.mjs current.network
node survey-site.mjs map.json
python geography.py map.json map.png
node pack.mjs Cascade.html
LOOPBACK=1 node offline-check.mjs Cascade.html standalone
```

geography.py and measure.py require Pillow. The other checks use Node. Use npm run pack with a filename to generate another standalone game. No test requires connected personal hardware. The network fixture and survey contain generated scene data. Do not use them as live city inputs. The offline smoke serves only the single packed HTML to Chromium and rejects network dependencies. The audit timer is for diagnostics and may have too few samples to estimate tail latency.
