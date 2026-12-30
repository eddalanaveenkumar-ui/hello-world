// Look controls shared by the sky, lighting, post grade, water and vehicles.
// Everything the art direction exposes lives here so a single object describes
// the image: exposure and contrast, sun/fill balance, aerial perspective,
// contact shading, sky richness and the colour split between shadows and light.
export const grade = {
  exposure: 1.04, // scene exposure for the sunlit daytime image
  night: 1.12, // exposure floor that keeps night readable without lifting blacks
  sun: 3.95, // directional sun strength
  fill: 1.38, // sky/bounce fill, the main lever on shadow contrast
  haze: 0.0041, // atmospheric density for aerial perspective
  shade: 0.098, // screen-space contact shading strength
  reflection: 0.9, // vehicle paint and glass environment reflection
  sky: 0.56, // sky radiance gain, keeps the cloud deck below clipping
  contrast: 0.24, // filmic S-curve around mid grey
  saturation: 1.17, // chroma gain before tone mapping
  vignette: 0.26, // corner falloff for a lensed frame
  grain: 0.008, // sensor grain, hides banding in the haze
};
// Uniform mirrors so shaders can read the same numbers without an update call.
export const look = Object.fromEntries(
  Object.entries(grade).map(([key, value]) => [key, { value }]),
);
export function syncLook() {
  for (const key in look) look[key].value = grade[key];
}
