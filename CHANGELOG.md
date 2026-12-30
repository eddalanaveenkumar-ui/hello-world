# Development history

* 6dca98e — preserved Promenade source and separate standalone hash.
* 83cb1c1 — P0.1 audit, coverage ledger, architecture and browser baseline.
* 20fbb45 — P0.2 coarse terrain retained, fine index residency pooled, asynchronous prefetch, partial instance uploads, FOV invalidation, developer CPU and GPU instrumentation, spatial collision primitives.
* Third-person candidate — P0.3 normal camera, controls, player, animation, movement and minimap integration. First integration failed because spawn lacked its character import. Fixed before first successful render. The first six-view test destructured a live module property before changing modes, giving an obsolete human value at exit. The corrected probe samples the module after input and asserts both mode flags. First images showed excessive velocity blur and a sidewalk-end start. Adjusted the position and shader tap distance. The reference and first-pass evidence remain in the package.

## Cascade, based on 4467804

- d00d897 keeps the player on the current road layer during exit, tests the boom against the underside of a deck, and types measure.py with an empty histogram error.
- 13bb0c3 excavates the pool and stream, adapts the supplied GPU effects, and adds scanned triplanar rock, local wave propagation, advection, foam, launch buoyancy, rain, swimming and pointer disturbances.
- 6bcb4a8 adds two launch routes, their clearance checks, graphics and water controls, and idle suspension.
- a0cb47f embeds outcrops in the bank, plants wet margins, changes street seating and flowers, and adds local water and footstep audio.
- a9ce749 adds controlled gameplay checks for settings and audio activation.
- eabd9dc uses a stable traffic worker state layout and adds deterministic trajectory and wake-event tests. The water capture clock advances between viewpoints to allow a physics step after a camera move.

The supplied HTML is the source of the local waterfall effect. Only the adapted portions are included. See scans/SOURCES.md for Poly Haven asset terms. The original user images are comparison material only. The standalone build includes the Three.js license.

## Riverwalk

- Feet and knees follow curbs in world units. Characters lose their ground contact shade during jumps and swimming.
- The Walk controller now recognizes the raised water surface at Cedar Falls.
- After a turn and its retreat both stall, vehicles can reserve a short reverse path to the original lane before releasing their old reservation. A prolonged crossing can retain geometric clearance without repeatedly delaying progress for the discretionary buffer.
- Added placement, feeder, browser, and per-vehicle traffic replay checks. See START.md in the distribution for comparison and limits.
