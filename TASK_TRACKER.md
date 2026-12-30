# Persistent development ledger

Only VERIFIED counts. Dependencies are the preceding gate unless specified. Acceptance criteria and detailed scope are in DEVELOPMENT_PLAN.md under the same phase. Empty metrics mean unmeasured.

|ID|Task|Priority|Depends on|Status|Files|Evidence and cost|Outstanding|Checkpoint|
|---|---|---|---|---|---|---|---|---|
|0.1|Complete repository audit|P0|—|VERIFIED|Audit, architecture, issues, plan, baseline, tracker, foundation.mjs|Launch, atlas, shore, traffic and wheel checks passed. No production change|Hardware separate|audit-6dca98e|
|0.2|Engine performance foundation|P0|0.1|VERIFIED|src/chunks.js, visibility.js, performance.js, main.js and probes|Synthetic uploads down 14.2%, 1600 camera moves passed|4 camera probes passed, target GPU separate|p0-engine|
|0.3|Third-person gameplay foundation|P0|0.2|IN PROGRESS|play.js, measure.py, camera-orbit and cloud-regression|54684 deck samples, 2160 synthetic orbit steps, exit checks|Full-world solids, contact animation and foot placement|eabd9dc|
|1.1|Geographical master planning|P1|0.3|IN PROGRESS|GEOGRAPHY.md, survey-site.mjs, geography.py|18 district polygons, transport and height survey|Habitat and population design validation|eabd9dc|
|1.2|Terrain reconstruction|P1|1.1|IN PROGRESS|valley.js, terrain.js|Localized feeder and underwater outlet. See soundings in release.log|Regional erosion, ridgelines, LOD survey|eabd9dc|
|1.3|Transportation infrastructure|P1|1.2|IN PROGRESS|play.js, cloud-regression.mjs|Fort Calder layer and traffic checks|Broader transportation construction|eabd9dc|
|2.1|Architecture and city development|P2|1.3|BLOCKED|—|—|Await prerequisite|—|
|2.2|Vegetation and biome development|P2|2.1|IN PROGRESS|world/details.js, waterfall.js, world/gardens.js|Culled bank foliage and flower beds. Check bank.jpg|Regional vegetation and wind|eabd9dc|
|2.3|Water system development|P2|2.2 + water render tests|IN PROGRESS|water.js, waterfall.js, wakes.js, launchRoutes.js, water_sim.js|Half-resolution bed, wake and event tests|Current around boulders, elevated ripples, dynamic large ships|eabd9dc|
|2.4|Street-level environmental details|P2|2.3|IN PROGRESS|fillers.js, world/gardens.js|Matched downtown bench and border screenshots|More occupied frontages and activities|eabd9dc|
|3.1|Physically based materials|P3|2.4|IN PROGRESS|waterfall.js, scans|Two verified rock scan maps|Broader material library|eabd9dc|
|3.2|Lighting and reflections|P3|3.1|IN PROGRESS|engine.js, environment.js, lighting.js|Sun control shared by direct, sky and water shaders|Dynamic environment recapture|eabd9dc|
|3.3|Dynamic weather and atmosphere|P3|3.2|IN PROGRESS|weather.js, wakes.js|Rain stamps in wake-events test|Storms and drying|eabd9dc|
|4.1|Vehicle physics and controls|P4|3.3|IN PROGRESS|play.js, cloud-regression.mjs|Immediate brake and reverse, same-deck exit|Additional vehicle classes|eabd9dc|
|4.2|Traffic intelligence|P4|4.1|IN PROGRESS|trafficState.js, trafficWorker.js, route-test.mjs|827550 paired states, route windows, CPU profile|Congestion, routing, worst-case tick time|eabd9dc|
|4.3|Pedestrians and character realism|P4|4.2|BLOCKED|—|—|Await prerequisite|—|
|4.4|Wildlife and environmental interactions|P4|4.3|BLOCKED|—|—|Await prerequisite|—|
|4.5|Spatial audio|P4|4.4|IN PROGRESS|soundscape.js, weather.js|Audio context activation in Walk|Listening assessment, crowds, aircraft and wildlife|eabd9dc|
|5.1|Gameplay interface|P5|4.5|IN PROGRESS|index.html, main.js, environment.js|Three gameplay modes, search and settings, 5 viewport layouts|Full settings and pause features|eabd9dc|
|5.2|Final optimization|P5|5.1|IN PROGRESS|environment.js, main.js, mobility-profile.mjs|Scale ceilings, worker CPU timings and cloud audit|Wider optimization and stable frame pacing|eabd9dc|
|5.3|Final quality assurance|P5|5.2|IN PROGRESS|cloud-regression, baseline, water-check and offline-check|See release evidence|Whole-map regression sweep|eabd9dc|
|5.4|Release packaging|P5|5.3|IN PROGRESS|pack.mjs and documentation|Standalone and modular checkpoint packages|Full production acceptance|eabd9dc|

The physical benchmark was cancelled. The performance target is unverified. Independent prototypes and regression probes do not close their parent gates. Measurements and acceptance details are in the release report. Riverwalk adds a 260-second queue replay and swept reverse recovery. The feeder browser probe covers 780 steps. Whole-map coverage remains open.
