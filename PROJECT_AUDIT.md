# Promenade baseline · 6dca98e11aac0f18857468996bf0a8858c7a94b2

Verified rollback.bundle with git bundle verify and checked SHA-256 of the original standalone before development. Restore to a new folder with `git clone rollback.bundle restored`. Use npm ci there for platform binaries. The separate foundation branch excludes tracked Windows dependency changes and old generated pages. No cloud push.

The runtime entry is index.html → src/main.js. The parallel js directory is legacy. Node 24, Three r160, esbuild 0.28.2 and playwright-core 1.66.1 are installed. serve.mjs rewrites the CDN map only for /?local. pack.mjs builds the photo module, inlines the traffic worker, Three license and ES module. The saved Promenade standalone was untracked. scans/SOURCES.md records Poly Haven channels and MakeHuman CC0 provenance.

The historical City-survey.md lists 18 districts and 6,097 structures. The 6dca98e acceptance report records 3,044 cars and 2,473 pedestrians in a 200 s replay, zero counted red entries and an 18.57 s longest stop. This is historical evidence, not a new replay. Existing checks include traffic.test.mjs, coach.test.mjs, stress.mjs, camera-test.mjs, verify-water.mjs and browser probes. Checkpoints differ in capture order and shadow refreshes. Do not use historical FPS for sign-off.

## Baseline source inventory

* src/anatomy.js (143106 B, SHA256 62d81e4e57bd) — anatomy, headData, handData

* src/buildings/district.js (3130 B, SHA256 d0fc2c28f8b2) — streetFront

* src/buildings/facade.js (5014 B, SHA256 244086701d26) — frontage, crown

* src/buildings/retail.js (2260 B, SHA256 ef891a76903f) — displays, displayBay

* src/buildings/skyline.js (7609 B, SHA256 5769ae5767e5) — skyline

* src/buildings.js (25452 B, SHA256 8db68b3c0fbb) — kit, build

* src/cameras.js (7278 B, SHA256 85ddc54bfd36) — camera, human, flight, teleport, visitSite, update

* src/coach.js (16422 B, SHA256 8e3f46ad2233) — coach

* src/config.js (253 B, SHA256 a6ca9a4f07e2) — scale

* src/drive.js (3387 B, SHA256 c5a9fdc9a8fc) — player, enter, drive

* src/engine.js (9198 B, SHA256 eb0cc416aec1) — renderCity

* src/fillers.js (17978 B, SHA256 8a2441ba3864) — themes, lots, center, clear, populate

* src/grade.js (119 B, SHA256 43c651806bee) — grade

* src/landmarks.js (15722 B, SHA256 61e3322a6093) — landmarks

* src/lighting.js (5860 B, SHA256 c7cb10e3b50a) — setupLighting, lighting

* src/main.js (5559 B, SHA256 1091f3e1dc8e) — profile

* src/materials.js (15980 B, SHA256 2214c9f81c3e) — mats, part, detailLevel, finish

* src/minimap.js (8741 B, SHA256 d129d64c6210) — bake, mapFrame

* src/npcs.js (7697 B, SHA256 d9a0068fcd12) — hairGeometry, pedestrian

* src/photo.js (1510 B, SHA256 f2764ba2dde9) — scans, climate, skySample

* src/photos.js (20085857 B, SHA256 8cdccab1cc6d) — 

* src/portrait.js (5919 B, SHA256 4e6cdaeca04f) — portraits, portrait

* src/roads.js (16029 B, SHA256 da218616989e) — traffic, routes, motion

* src/sidewalk.js (3970 B, SHA256 5f380e1e5c01) — joinWalks, walkHeight

* src/surfaces.js (4808 B, SHA256 b7b12cafba7f) — grain, groundFinish, paving

* src/terrain.js (73351 B, SHA256 ea1457c69d88) — MW, garrison, lights, gradeLot, landscape, vergeColor, vergeSurface, addTerrain, islands, buildTerrain, street, sandy, highwayBuffer, wooded

* src/transit.js (18611 B, SHA256 29f0add4078d) — lines, trains, nearStation, prepareRail, trackAt, runRail, buildRail, railSurvey

* src/vehicles.js (25438 B, SHA256 a85e5dc0ee79) — draw, startModels, endModels, drawAgent

* src/visibility.js (9896 B, SHA256 53ef4d910bf3) — stream, surfaceTile, focus, gridTiles

* src/water.js (8800 B, SHA256 1058448b5541) — REFRACTION, wetSurface, refract, waterMaterial

* src/weather.js (3987 B, SHA256 deb718c45e79) — updateWeather

* src/world/audit.js (3581 B, SHA256 f018039ee552) — survey

* src/world/details.js (7563 B, SHA256 f5676d8a5938) — stats, hash, identify, board, lotSign, finishSigns, lamps, beacon, treeAt, compound

* src/world/furniture.js (2259 B, SHA256 9c5e115149fc) — streetscape

* src/world/mobility.js (3058 B, SHA256 29f8c2d7681f) — trafficSystem

* src/world/palm.js (3682 B, SHA256 8f6471712318) — palmAt, plantPalms

* src/world/promenade.js (2708 B, SHA256 2a482adff1fd) — promenade

* src/world/traffic.js (20971 B, SHA256 2e8c1038c867) — giveWay, phaseAt, prepareRoad, intersects, simulation

* src/world/trafficWorker.js (1754 B, SHA256 ff2b9108f2cf) — 

* src/world/trees.js (10293 B, SHA256 caa77603e489) — rememberTree, treeDetail

* src/world/understory.js (1548 B, SHA256 d12152428975) — rosette, contact

* src/world/verge.js (1718 B, SHA256 792cefbed473) — shoulder
