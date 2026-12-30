# Drone, Walk and Drive controls

Launch the standalone file in a WebGL2 browser, or use the modular instructions in CHECKS.md. The initial Walk view follows a pedestrian on a downtown sidewalk. Choose Drone, Walk or Drive from the toolbar. Drone uses the original orbit camera: WASD pan, Q/E altitude, drag to orbit, scroll to zoom and Shift to boost. V switches between Drone and Walk; the character stays at their last position while flying. Click the scene to capture the pointer, move the mouse to orbit, press Escape to release. Use the wheel for distance and Q to swap shoulders. WASD moves relative to the camera. Hold Alt for walking, Shift to sprint, C or left Control to crouch. Space jumps. Deep water switches to surface movement.

F or Drive starts the existing free-drive car on an available street. WASD drives. Slow down before F, Walk or Drone to leave the vehicle. Entry selects a free lane position. It is not an animated door interaction with persistent parked cars. The map and search travel to a nearby street on foot or navigate the aerial camera in Drone mode. N toggles lighting, R changes weather and M toggles sound.

Append ?dev to the standalone URL or use /?local&dev with the included server to enable the additional top, overview and original eye-level inspection controls. Use ?audit or ?dev&audit for the corresponding diagnostics. The game does not require an account.

## Cascade

Use the magnifying glass in Walk and choose Cedar Falls or type "falls" and press Enter. This places the walker on the downstream bank. In Drive stop and return to Walk first. Drone uses the existing location flight. The Water & weather section in search contains wave height, wind speed and angle, turbidity, foam, spray, sun elevation and render-scale presets. R cycles the original weather modes, N toggles night and M switches audio. A primary press on nearby visible water generates a ring and spray. The ray test covers terrain within 4.85 world units. Pointer lock may constrain aiming.
