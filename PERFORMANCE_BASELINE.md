# 6dca98e performance baseline

Chromium, ANGLE Vulkan SwiftShader, two virtual CPU cores, no /dev/dri, 640 × 360 CSS pixels, default adaptive resolution. No WebGPU adapter returned. The game launched at /?local without script interception. Four live frames submitted 2,980,277 triangles each with 873 geometries and 96 textures. The three observed frame intervals were 12025, 9889 and 8189 ms. Main loop CPU samples before map/UI were 95.2, 64.3, 85.8 and 79.5 ms. Software rasterization and GPU queue stalls dominate. Do not extrapolate these measurements to an RTX card.

foundation.mjs then pauses animation for repeatable camera probes. Readback total includes synchronization and JPEG encoding. Geometry and texture counts are WebGL resource counts, not bytes. See evidence/base.log. Historical ground-level captures at 960 × 540 are in Promenade. The historical 200-second replay is described in the acceptance notes.

Budget remains 16.67 ms at 1920 × 1080. Require warm moving sequences and transitions on the physical target. Record frame distribution, resolution scale, simultaneous submissions, CPU and GPU timings, disjoint intervals and memory through repeated traversal before sign-off.

## Focused experiments

The synthetic benchmark places 120,000 coloured instances and moves the camera through a repeated route of 200 samples. It clears each pending range between frames as the driver does on upload. Requested buffer ranges decreased from 141,712,640 to 121,624,320 bytes over the measured pass, with 1,864,640 instances submitted in both. This is a 14.2% reduction in requested bytes. CPU pass times are noisy and do not establish a speedup.

Full-size synthetic tile replay at 864 × 544 cells crossed 77 tiles. It retained eight 153,600-byte high-detail index arrays at peak versus 11,280,384 bytes of full terrain indices at baseline. That comparison excludes the unchanged shared vertex buffers, low LOD indices, renderer overhead and other scene assets. It is specific to this route. All 3,140 acquisitions were released including 580 prefetched tiles. A separate irregular 93 × 89 grid passed directed edge cancellation and projected area checks in both LODs.

## Engine validation

Same four camera probes in candidate.log. Draw calls and triangle totals match the baseline. Atlas matched byte for byte. Beach and river frames look consistent with minor differences between runs. Both builds returned byte-identical beach frames within their own round trips. Final geometry count 920 vs 929, 97 textures on both. Four live CPU samples 45.4, 58.4, 39.2 and 102.5 ms under shared software rendering load. No speed claim. The engine-only HTML ran via loopback with zero external requests, GL error 0 and two live samples, no valid GPU timer data. file:// navigation returned ERR_BLOCKED_BY_ADMINISTRATOR. The verified scope is local streaming, cache correctness and profiling. Physical throughput, sustained browser memory and GPU-specific compression/occlusion tradeoffs remain open.

## Third-person validation

gameplay.mjs drove fixed updates through normal camera and key handlers at 800 × 450. Six controlled renders, zero GL and console errors. Each state was inspected. See evidence/third.log. Jump reached approximately 0.060 units above the preceding running sample. The captured drive step covered 0.056525 units. In the log, travel denotes the car odometer. The inactive walker's last state remains stored while driving. The near camera at spawn pulled back after clearing an obstruction. No full-map clipping claim.

The initial portable third-person launch at 480 × 270 reported 8,355 and 12,254 ms intervals under concurrent software rendering. These are short launch samples only. The first screenshot exposed map overlap. The revised CSS passed isolated Chromium rectangle tests at 480 × 270, 375 × 667, 540 × 960, 800 × 450 and 1920 × 1080. The HTML bundle is independently booted through localhost with requests to other addresses blocked. See final.json for the last startup. Do not compare different resolutions, shader warmup states or different cameras as an FPS gain.
