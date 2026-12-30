# Open gates
* Default camera is elevated. Walk moves the camera directly without a player capsule, jump, swimming, stair handling or animation graph. Drive finds a free road position, not a persistent parked car. Chase has no swept wall collision. Search and minimap initiate camera flights.
* Static placement tests and road collision do not prove prop clearance in motion. Historical pedestrian queues and repeated towers remain. Regional scale is compressed relative to local characters.
* All source transforms and texture channels remain resident. Existing focus can skip changed FOV and unnecessary instance uploads occur on camera motion. Three renderer memory counters exclude CPU arrays. Main-thread submission time excludes asynchronous GPU execution.
* SwiftShader cannot validate 1080p timing. No physical GPU here. Waterfall, pool and local wakes depend on water validation. See TASK_TRACKER for dependent phases.

## Third-person candidate

The baseline camera issue above applies to 6dca98e. The new normal play path defaults to a visible third-person actor. The original inspection controls remain in developer mode. The controller has limitations.

* Capsules cover selected upright box, tower, round and trunk batches. Inclined meshes, small scenery, separately generated palms, rails, overhead slabs and every door or ledge have not been fitted. Nearby agents use conservative rectangles. The player checks traffic, but pedestrians do not actively route around the on-foot player. A camera boom can retract too far in narrow spaces. Test live occlusions on the target.
* Step height is a fixed threshold. A synthetic staircase and slope are not a full-world traversal. Foot probes do not provide full skeletal IK. The swim pose is a surface stroke. Deep terrain, bridge transitions, motion blending and hand contact need in-world checks.
* Vehicle entry uses nearest free road placement and exit chooses a clear side. The car is not persistent after exit. No door or seat animation, free vehicle selection, aircraft or boat pilot. The requested third-person gate remains open.
* Map scale, district diversity, additional water phases, weather, traffic AI and HUD production work remain tracked. No claim of photorealism or of 60 FPS. Desktop Chrome with SwiftShader is the only browser exercised in this iteration.
