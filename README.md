# Current build

Read CONTROLS.md for the Drone, Walk and Drive controls and CHECKS.md for setup. Normal gameplay starts in third-person Walk mode. Drone and Drive are available from the same toolbar.

# Hawkins City Atlas

Run `npm start` from this folder and open [the local preview](http://127.0.0.1:8027/?local). The local mode uses the installed Three.js r160 files. Use [the CDN preview](http://127.0.0.1:8027/) to use the import map in index.html. On a clean installation, run `npm install` first.

## Explore

- Use **N** for dusk-to-night lighting and **V** to switch between walking and flying.
- Fly with WASD and Q/E. Drag to orbit, scroll to zoom, and use Shift to move faster.
- In Walk mode click the scene to capture the mouse. Press Esc to release it.
- Press **F** or choose **Drive** to start on a nearby street. Use W to accelerate, S to brake and reverse, and A/D to steer. The chase camera follows the vehicle. The road boundary limits movement. Use Walk or Drone to leave the car.
- The small map is north-up, with an arrow for heading and dots for nearby traffic. Use **+** for a full regional view or **Rail** for the train diagram.
- Click the magnifying glass to search districts, named sites and islands. Try Fort Calder, Hawkins International, Westfield Zoo, Central Station, Prism Strip, Logistics or Vista. Enter flies to the first result.
- Use the map’s plus button to expand it. Scroll over the map to zoom and click a destination to travel. Walking mode follows nearby streets. The large view starts with the full region.

## Railway

Click **Rail** on the minimap to open the network. The small white squares move with the four trains. Select a station circle to fly to it, or search for **Central Station**, **Crosstown** or **Coast**. Use **Streets** to switch back.

The ground-level teal Crosstown railway runs from Westfield to Eastgate. The elevated orange Coast Metro runs from North Hills to Sunset Strand. The two lines share a split-level interchange at Central. Trains run on separate tracks and reverse at the ends of each line. They pause for six seconds at stops. The map moves the camera to a station. Boarding and ticketing are outside this simulation.

The route generator reserves the rail corridors before infill. Both track pairs, the mainline ballast bed, metro viaduct, train positions and the atlas use the same survey points and distance along the line. Tests check platform alignment, grade, terrain, airfields, parcel clearances, support positions and map navigation.

## Street detail

At street level, the renderer adds facade reveals, shading fins, roof fixtures, window blinds and textured masonry. A building's profile combines its scaled dimensions and available facade choices. Shared architectural families can still resemble one another.

Roadside utility corridors use spun cement (RCC) poles: a tapered shaft with mould seams on a concrete plinth, galvanised clamp bands and twin crossarms, brown porcelain pin insulators, a spool rack, climbing steps, copper grounding, transformer cans on some poles, and sagging catenary conductors.

Street lighting follows the supplied lamp catalogue: seven cast-iron fittings on a moulded post with base flange and collar. Twin heritage lanterns line the expressways and long avenues, a five-head candelabra stands on medians, interchanges and roundabouts, and the remaining streets rotate through the classic hexagonal gas lantern and the garden disc-hat, saucer, glass-cone and ring-stack fittings. Heritage lanterns glow amber through gas glass; the garden fittings are frosted white. Each lamp casts its own pool of light.

Nearby trees use tapered branches, wind and leaf clusters. Vehicles have profiled bodies, reflective glass, rotating wheel details and brake lights. Pedestrian stride, arm swing and foot placement follow movement speed. Distant objects use simpler geometry.

Wood, stone, brick and ribbed cladding have procedural normal and roughness maps. Close views use soft directional shadows, wind-driven palm fronds, clear-coated car bodies and higher resolution face and garment geometry. When WebGL2 floating point targets are supported the renderer adds screen-space ambient occlusion, camera motion blur, bloom, integrated height fog and ACES tone mapping. A separate low-resolution mirrored camera updates at intervals near water. The high-altitude overview uses direct rendering.

## Traffic

The display interpolates a 30 Hz simulation running in a dedicated worker. Drivers reserve their turn paths before committing. The worker sends complete position and signal snapshots to the renderer. Junction lights and approaching agents use one phase clock, with an amber interval and a clearance period. Other junctions can use a shared priority lock. Each agent checks lane spacing and a local grid of oriented footprints before moving. Vehicles choose between continuing straight and joining the crossing road at linked junctions. Drivers check the outgoing lane and sample a curved connection for obstructions. They can reverse, take an alternate turn or turn around at a dead end. Every manoeuvre is simulated continuously, even outside the view. This is local navigation and has no destination planner. Tight queues can still block movement.

## Verification

Run `node serve.mjs --test 6` for the final phase checks. These include a 30-second traffic sample, five view benchmarks, signal and route metrics, and screenshots under [checks/6](checks/6). For earlier phase views use the corresponding number from 0 to 5.

Run `npm test` with Chrome installed. First, four 120-second traffic scenarios check oriented footprints on every simulation tick. Additional tests check queue braking, irregular frame times and overlapping spawns. The script uses the installed r160 modules, a separate server on port 8026, and a 1080 × 680 headless window. It exercises camera switching, walking, both map sizes, night lighting and the search control. It regenerates the day, night, street, military and map screenshots, the 18-district contact sheet, close-ups of a vehicle and a pedestrian, survey.json and [City-survey.md](City-survey.md). Run `node report.mjs` to rebuild the report from the last JSON result.

The district survey assigns parcels to the first polygon containing their center. Buildings outside those polygons count toward the regional total. Each procedural plan declares how many buildings it represents. For example, a three-house terrace counts as three, a connected tower complex with a shared podium counts as one, and an open play area counts as zero.

The placement test compares parcel bounds with other parcels, roads, water, runways, roundabouts and interchange reserves. It samples the terrain under each foundation on a 13 × 13 grid. Within each district, it searches a half-unit grid for unclaimed, buildable sites with a clearance radius of 0.76 units. This checks parcels and foundations. A separate traffic check samples agent footprints 19 times during the city tour and tracks signal violations throughout. Neither check tests every decorative mesh.

Static instance batches are grouped spatially and updated when the camera moves. The renderer lowers resolution after two samples below 58 FPS and restores it gradually after sustained smooth frames. The HUD stays at native resolution. The survey records 32 frames per district and a separate 240-frame street sample. The street result includes the 95th percentile frame interval. Intervals above 16.7 ms miss the 60 FPS frame budget. Performance varies with display, GPU, browser load and view direction.
