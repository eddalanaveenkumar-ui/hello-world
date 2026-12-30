# Runtime architecture

* The ground is XZ with +Y up. terrain.js maps a normalized 882 × 489 plan onto 576 × 362 centered units and samples 864 × 544 cells. The regional constant is 480 / 32.9 units per km. Local scale in config.js uses a 0.143-unit person and a 0.349-unit car, approximately 12 metres per unit locally. These scales disagree. Preserve road clearances and collision proportions during migration.
* buildTerrain runs rail preparation and street grading. fillers, landmarks and buildings generate plans before landscape and addTerrain finish the shared ground. roads, sidewalk, world/details and promenade place roadside assets and create routes. materials batches parts by material. visibility partitions transforms into 4 or 8 unit cells and terrain into 80-cell tiles. trees uses a separate 8-unit grid.
* The traffic worker advances a 30 Hz shared solver through two transferable buffers. mobility interpolates the snapshots. drive checks road deck and actor rectangles. cameras uses OrbitControls, eye-height movement and chase mode. roads.motion also updates the worker bridge and draws nearby NPCs, portraits, coaches and player. transit runs trains separately.
* The render loop updates lighting, detail, trains and motion, then engine.renderCity schedules puddles, water depth/refraction, reflection, shadow refresh, HDR and conditional bloom. Regional views bypass HDR. water.js owns the custom shader. The minimap runs separately at roughly 15 Hz. The adaptive scale floor is 0.68. Weather and sound controls remain available.

## Foundation changes

src/chunks.js retains the shared vertex, colour, normal and UV arrays. Each coarse tile owns its stitched index array. focus synchronously acquires near index buffers at sphere distance 32 and schedules one adjacent tile per idle callback below 42. A move resets stale requests. Above 46 the geometry returns to the free list. No geometry disposal on reuse because the vertex attributes belong to the whole terrain. This changes index residency, not the whole-world heightfield or texture residency.

src/visibility.js tracks the last compaction epoch and destination offset of immutable cell runs. The renderer receives only the contiguous interval enclosing changed runs, merged with outstanding updates. FOV and aspect invalidate cached focus. Re-entering an evicted run forces a copy.

src/performance.js adds an opt-in report for ?audit. At most eight query objects and 600 frame records are retained. No synchronous GPU read, no query issue when a timer is already running. Disjoint results are discarded. Unavailable GPU or heap fields remain null. profile.sim measures motion and snapshot submission rather than worker CPU. GPU queries cover renderCity. The slowest 1% of intervals are averaged before inversion. Samples include drawing scale and flight flag.

## On-foot candidate

src/locomotion.js holds actor state and advances a bounded fixed 90 Hz accumulator. Local height is about 0.14 units. src/play.js samples triangle height, sidewalk bends and the closest road deck, queries the static spatial index plus proximate traffic and positions a damped shoulder boom. The sweep uses overlapping spheres and retracts before a hit. Ground queries and static collision do not depend on visible LOD. src/materials.js indexes selected upright structural batches. src/roads.js draws the player before regular actors using the same procedural skeleton and close-detail surfaces. src/npcs.js varies the pelvis, knees, ankles and wrists with stance and travel. The car uses the existing road solver. The player replaces the overhead origin in src/minimap.js.

Normal gameplay starts directly at pedestrian scale. Developer mode keeps the previous warmups and inspection paths. Search and minimap dispatch through the same placement routine. Map travel is disabled while driving. Motion blur is capped at 0.95 pixel displacement per tap.

## Cascade

valley.js runs locally after road grading and before water data encoding. waterfall.js registers the cliff, scan shader, rocks, collision boxes and foliage before instance finalization. GPU effects are built once, share the refraction texture and clock, and reduce particle counts with distance. The impact uses local coordinates transformed by point().

wakes.js binds a 160 by 160 RGBA8 window to the water vertex and fragment stages. Red encodes signed displacement, green advected foam, blue wake strength and alpha stored wet history. Terrain wetness still uses the existing tide shader. The solver shifts only the overlapping rows, refreshes exposed terrain cells, samples encoded current and applies up to three 30 Hz steps per frame. Persistent arrays avoid allocating new textures each tick. Idle locations suspend simulation. launchRoutes.js defines the three small craft paths, separately from the stationary container fleet.

environment.js shares a light direction across sky, water, shadows and the atmospheric pass. The HDR environment remains prefiltered at startup. soundscape.js uses Web Audio noise filters, camera-relative pan and distance attenuation, activated by the existing sound toggle. No downloaded audio is involved.
