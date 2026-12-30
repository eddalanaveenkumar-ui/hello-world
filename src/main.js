import {settings} from './environment.js'
import {banks} from "./waterfall.js"
import {site} from "./valley.js"
import {groundAt} from "./terrain.js"
import {treeAt} from "./world/details.js"
import {developer} from './locomotion.js'
import { monitor } from "./performance.js";
import { player } from "./drive.js";
import { scale as dimensions } from "./config.js";
console.info("Calibrated scale", JSON.stringify(dimensions));
import { runRail, prepareRail, trackAt, nearStation } from "./transit.js";
import { renderCity } from "./engine.js";
import { treeDetail } from "./world/trees.js";
import { islands, addTerrain, landscape } from "./terrain.js";
import { center } from "./fillers.js";
import { visitSite } from "./cameras.js";
import { renderer, scene, uniforms, buildTerrain, districtsW, polyDist } from "./terrain.js";
import { motion, routes } from "./roads.js";
import { populate, clear, pois, counts, lots, themes } from "./fillers.js";
import { setupLighting, lighting } from "./lighting.js";
import { finishSigns } from "./world/details.js";
import { part, finish, detailLevel } from "./materials.js";
import { beginPlay, camera, update, human, flight } from "./cameras.js";
import { bake, mapFrame } from "./minimap.js";
const $ = (id) => document.getElementById(id);
async function stage(n, text) {
  document.querySelector("progress").value = n;
  $("stage").textContent = text;
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
}
await stage(14, "Surveying terrain and roads");
buildTerrain(prepareRail, trackAt, nearStation);
await stage(46, "Building 18 districts");
populate();
landscape(lots);
addTerrain();
await stage(68, "Connecting utilities and streets");
routes(clear);
banks(scene,groundAt,treeAt,part);
finish();
finishSigns();
setupLighting();
beginPlay();
lighting(camera, 0);
console.info(
  JSON.stringify(pois.map((p) => [p.label, p.x | 0, p.z | 0, p.r])),
  lots.length,
  JSON.stringify(Array.from({ length: 83 }, (_, i) => i + 1).filter((i) => !counts[i])),
);
await stage(80, "Mapping landmarks");
bake();
await stage(95, "Lighting the skyline");
// Prime both material variants and LOD buffers before removing the loading screen.
for (const y of (developer?[515, 1, 23]:[])) {
  const c=camera.clone(); c.position.y=y; c.lookAt(5,0,2);
  detailLevel(c); treeDetail(c); motion(c,0,0); renderCity(c, true);
}
detailLevel(camera); treeDetail(camera); if(!developer)motion(camera,0,0); renderCity(camera);
const directory = [
  {...site,r:3,label:"Cedar Falls • Waterfall and Lake"},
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
let lastMap = 0;
let last = performance.now(),
  prev = last,
  n = 0;
let nativeScale = renderer.getPixelRatio();
let slow = 0,
  smooth = 0,
  scale = nativeScale;
settings(uniforms,factor=>{
  nativeScale=Math.min(1.5,Math.min(devicePixelRatio,1.35)*factor)
  scale=nativeScale
  slow=smooth=0
  renderer.setPixelRatio(scale)
})
renderer.info.autoReset = false;
export const profile = {};
const auditing = new URLSearchParams(location.search).has('audit');
const meter = auditing ? monitor(renderer) : null;
if(meter) addEventListener('pagehide',()=>meter.dispose());
renderer.setAnimationLoop(() => {
  renderer.info.reset();
  const now = performance.now(),
    dt = Math.min(0.12, (now - prev) / 1000);
  update(dt);
  lighting(camera, dt);
  prev = now;
  uniforms.time.value = now / 1000;
  detailLevel(camera);
  treeDetail(camera);
  runRail(dt);
  const simStart = performance.now();
  motion(camera, now / 1000, dt);
  const drawStart = performance.now();
  meter?.begin();
  renderCity(camera, !!flight);
  profile.sim = drawStart - simStart;
  profile.render = performance.now() - drawStart;
  profile.cpu = performance.now() - now;
  if (now - lastMap > 66) {
    mapFrame();
    lastMap = now;
  }
  meter?.end(now,profile,!!flight);
  n++;
  if (now - last > 750) {
    const { x, y, z } = camera.position;
    const i = districtsW.findIndex((d) => polyDist(x, z, d.p) > 0);
    $("district").textContent = themes[i]?.[0] || "Regional Atlas";
    $("info").textContent =
      Math.round((n * 1000) / (now - last)) +
      " FPS　" +
      (player.active
        ? Math.round(Math.abs(player.v) * 43) + " KM/H"
        : human
          ? "HUMAN"
          : "ALT " + y.toFixed(1));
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

// Optional local instrumentation for the portable build. Keep default UI unchanged.
if(auditing){
  window.cityAudit={report:meter.report,renderer,profile,player,get flying(){return !!flight},camera};
}
