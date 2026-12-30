import { runRail } from "./world/rail.js";
import { renderCity } from "./optics.js";
import { treeDetail } from "./world/trees.js";
import { islands } from "./terrain.js";
import { center } from "./world/zoning.js";
import { visitSite } from "./cameras.js";
import { renderer, scene, uniforms, buildTerrain, districtsW, polyDist } from "./terrain.js";
import { motion, routes } from "./world/mobility.js";
import { populate, clear, pois, counts, lots, themes } from "./world/zoning.js";
import { setupLighting, lighting } from "./lighting.js";
import { finishSigns } from "./world/details.js";
import { finish, detailLevel } from "./materials.js";
import { camera, update, human } from "./cameras.js";
import { bake, mapFrame } from "./minimap.js";
const $ = (id) => document.getElementById(id);
async function stage(n, text) {
  document.querySelector("progress").value = n;
  $("stage").textContent = text;
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
}
await stage(14, "Surveying terrain and roads");
buildTerrain();
await stage(46, "Building 18 districts");
populate();
await stage(68, "Connecting utilities and streets");
routes(clear);
finish();
finishSigns();
setupLighting();
lighting(camera, 0);
console.info(
  JSON.stringify(pois.map((p) => [p.label, p.x | 0, p.z | 0, p.r])),
  lots.length,
  JSON.stringify(Array.from({ length: 83 }, (_, i) => i + 1).filter((i) => !counts[i])),
);
await stage(80, "Mapping landmarks");
bake();
await stage(95, "Lighting the skyline");
renderer.render(scene, camera);
const directory = [
  ...pois,
  ...districtsW.map(({ p }, i) => {
    const [x, z] = center(p);
    return { x, z, r: 9, label: themes[i][0] };
  }),
  ...islands.map((m) => ({ ...m, r: 6 })),
  ...lots.map((p) => ({ ...p, label: p.name })),
];
function showPlaces() {
  const query = $("search").value.toLowerCase();
  $("results").replaceChildren();
  for (const site of directory
    .filter((p) => ((p.rail ? "railway " + p.line + " " : "") + p.label).toLowerCase().includes(query))
    .slice(0, 70)) {
    const btn = document.createElement("button");
    btn.textContent = site.label;
    btn.onclick = () => {
      visitSite(site.x, site.z, site.r, site.rail ? site.y : undefined);
      $("places").hidden = true;
    };
    $("results").append(btn);
  }
  if (!$("results").children.length) $("results").textContent = "No locations found";
}
$("find").onclick = () => {
  $("places").hidden = !$("places").hidden;
  if (!$("places").hidden) {
    showPlaces();
    $("search").focus();
  }
};
$("search").oninput = showPlaces;
$("search").onkeydown = (e) => {
  if (e.code === "Escape") $("places").hidden = true;
  if (e.code === "Enter") $("results").firstElementChild?.click();
};
$("loading").remove();
document.body.id = "ready";
let last = performance.now(),
  prev = last,
  n = 0;
const nativeScale = renderer.getPixelRatio();
let slow = 0,
  smooth = 0,
  scale = nativeScale;
renderer.setAnimationLoop(() => {
  const now = performance.now(),
    dt = Math.min(0.12, (now - prev) / 1000);
  update(Math.min(0.12, (now - prev) / 1000));
  lighting(camera, Math.min(0.12, (now - prev) / 1000));
  prev = now;
  uniforms.time.value = now / 1000;
  detailLevel(camera);
  treeDetail(camera);
  runRail(dt);
  motion(camera, now / 1000, dt);
  renderCity(camera);
  mapFrame();
  n++;
  if (now - last > 750) {
    const { x, y, z } = camera.position;
    const i = districtsW.findIndex((d) => polyDist(x, z, d.p) > 0);
    $("district").textContent = themes[i]?.[0] || "Regional Atlas";
    $("info").textContent =
      Math.round((n * 1000) / (now - last)) + " FPS　" + (human ? "HUMAN" : "ALT " + y.toFixed(1));
    // Adapt the world render buffer under sustained load. HUD and minimap stay at native resolution.
    const fps = (n * 1000) / (now - last);
    // A healthy 60 Hz display typically reports 59–61 FPS.
    slow = fps < 58 ? slow + 1 : 0;
    smooth = fps >= 59 ? smooth + 1 : 0;
    if (slow >= 2 && scale > 0.69) {
      scale = Math.max(0.68, scale * 0.86);
      renderer.setPixelRatio(scale);
      slow = 0;
    } else if (smooth >= 12 && scale < nativeScale) {
      scale = Math.min(nativeScale, scale / 0.86);
      renderer.setPixelRatio(scale);
      smooth = 0;
    }
    last = now;
    n = 0;
  }
});
