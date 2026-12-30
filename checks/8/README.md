# Look-development comparison (checks/7 → checks/8)

`checks/7` is the baseline captured from commit `d4f2a19` before the visual pass.
`checks/8` is the same view list after it. Both were produced by the same camera
code path (`renderCity()` + a read-back of the WebGL drawing buffer) so the two
sets are directly comparable.

Reproduce (server in one terminal, capture in another):

```sh
npm ci
node pack.mjs --textures
node serve.mjs                 # http://127.0.0.1:8027/?local
node capture.mjs 8             # writes checks/8/*.jpg
CAPTURE_VIEWS=street,night node capture.mjs 8   # quick subset
```

`capture.mjs` is a thin harness around the views used by `verify.mjs`: posed
cameras call `motion()`, `treeDetail()`, `detailLevel()`, `lighting()` and
`renderCity()` in the same order as the shipped checks, and live views read the
buffer after the running animation loop has drawn a frame.

## View list

| File | Content |
|---|---|
| `street.jpg` | Walk mode, default third-person framing down a mixed-use street |
| `drive.jpg` | Drive mode after accelerating |
| `drone.jpg` | Drone view above the core |
| `night.jpg` | Night mode at street level |
| `aerial.jpg`, `top.jpg` | Aerial overview and top-down atlas |
| `skyline.jpg`, `block.jpg`, `homes.jpg` | Skyline, intersection and residential parcels |
| `water.jpg`, `shore.jpg` | Harbour water with planar reflection, shoreline |
| `vehicle.jpg`, `vehicleSide.jpg` | Vehicle close-ups (rear three-quarter, side) |
| `pedestrian.jpg`, `pedestrianFront.jpg` | Pedestrian close-ups |
| `minimap.jpg` | HUD/minimap crop |

## What changed between the two sets

1. Sky and atmosphere: the HDRI deck is now tinted in HDR (warm horizon, cool
   zenith), gets two procedural cloud layers, a soft highlight shoulder, an
   analytic sun disc plus halo, and a new night branch (deep navy, city glow,
   stars, moon halo).
2. Grade: `src/grade.js` became a single look description (exposure, sun/fill
   balance, haze, contact shade, sky gain, contrast, saturation, vignette,
   grain) mirrored into shader uniforms, and the post pass now applies chroma,
   split tone, a display-referred S-curve, vignette and grain.
3. Lighting: key/fill retuned, moonlit key at night, lamp pools enlarged, LED
   and beacon gain reduced so night bloom stops clipping.
4. Ground: turf/sand rebuilt from two texture scales with district-scale
   patchiness, paving darkened, asphalt fill tones warmed and darkened.
5. Buildings: five glazing families per tower (district, bronze, teal, smoked,
   silver) instead of one blue material.
6. Camera: walk boom lengthened (0.39 → 0.62 world units), higher pivot,
   stronger shoulder offset, wider zoom range and a 56° lens.
7. Night windows: emissive window cards are no longer gated per texture tile,
   so occupied rooms vary per floor and per building.

`checks/7` shows the state the brief describes as the flat prototype look:
washed pale sky, milky mid-tones, one blue glass material across the skyline,
a five-metre boom that put the character across half the frame, and a night
image that was mostly black with a single blown-out street lamp.

## Pass 5 — shoreline and quay exposure

The 16-shot set was re-captured after one last materials fix. Two separate
double-multiplications were clipping the brightest surfaces to paper white:

1. **Sand.** `groundFinish()` splatted a warm `×1.78` dune tone on top of a
   near-white shared base map, so the albedo reached ~1.0 and the beach blew out.
   The shore now replaces the base tile with the sand scan (warm shell tones,
   two detail scales, a wet darker band near the waterline) and sits ~10% below
   the old level.
2. **Quay / plaza slabs.** The same base map was multiplied by a `×5.5` paving
   gain, which clipped every wide concrete apron. The gain is now `×2.98` and
   keeps the slab bevel/seam highlights.
3. **Terrain albedo.** Bare ground (quays, lots, plazas, aprons) bypassed the
   baked vertex colours entirely and rendered the near-white tile at ~0.87
   linear — the source of the "pastel aerial". The tile is now a multiplicative
   detail (0.70–1.05 around a joint grid) and the vertex colour carries the
   albedo, so concrete is concrete-grey, urban lots are darker, and the atlas
   view has real tonal separation.

`capture.mjs` also grew a fix: posed views are now built lazily, so a subset run
(`CAPTURE_VIEWS=shore,water,homes`) no longer throws when the vehicle-relative
views are evaluated before a car has spawned.

## Verification (final set)

| Check | Result |
|---|---|
| `node capture.mjs 8` | exit 0, 16 shots, 774 s, `errors 0` |
| `node traffic.test.mjs` | pass (316 blocked, 0 red violations, maxStep 0.029, distance 1542) |
| `node report.mjs` | exit 0, no findings |
| `src/world/audit.js` survey | buildings 6095, towers 240, towerProfiles 240, archetypes 25, problems 0, gaps 0, wetEnds 0, railIssues 0, repeats 0, designs 6095 |
| Draw calls / triangles (street pose) | 493 / 3.83 M (baseline `d4f2a19`: 516 / 3.94 M) |
| Programs / textures / GL error | 66 / 93 / 0 |
| `npm run pack` | `Terrian-realistic.html` 23,169,350 B |
| Packed build smoke test | boots, weather Mist→Rain→Clear, night, drive all toggle, 0 console errors |
