import {developer,hero} from './locomotion.js'
import { traffic } from "./roads.js";
import { player } from "./drive.js";
import {
  MW,
  MH,
  sandy,
  garrison,
  wAt,
  roads,
  airportsW,
  districtsW,
  beachesW,
  wooded,
  clamp,
} from "./terrain.js";
import { lines, trains } from "./transit.js";
import { camera, teleport, human, visitSite } from "./cameras.js";
import { pois, lots } from "./fillers.js";
import { Vector3 } from "three";
const canvas = document.querySelector("#map"),
  ctx = canvas.getContext("2d"),
  frame = document.querySelector("#atlas");
const cache = document.createElement("canvas"),
  c = cache.getContext("2d"),
  dir = new Vector3();
canvas.width = 960;
canvas.height = 532;
cache.width = 3840;
cache.height = 2128;
c.scale(4, 4);
const X = (x) => 480 + (x * 960) / MW,
  Z = (z) => 266 + (z * 532) / MH;
function path(pts, color, width) {
  c.beginPath();
  for (const [x, z] of pts) c.lineTo(X(x), Z(z));
  if (width) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke();
  } else {
    c.fillStyle = color;
    c.fill();
  }
}
export function bake() {
  for (let x = -MW / 2; x < MW / 2; x++)
    for (let z = -MH / 2; z < MH / 2; z++) {
      c.fillStyle =
        wAt(x, z) < 0 ? "#397996" : sandy(x, z) ? "#eed6a3" : wooded(x, z) ? "#53785a" : "#9ab586";
      c.fillRect(X(x), Z(z), 2, 2);
    }
  beachesW.forEach((p) => path(p, "#c3b98d", 5));
  districtsW.forEach((d, i) => path(d.p, ["#b2b7ac", "#b2b6b2", "#bcb5a6", "#97b8ab", "#abb2b6"][i % 5]));
  path(garrison.poly, "#69704d");
  airportsW.forEach((a) => {
    path(a.poly, "#747c89");
    a.runways.forEach((p) => path(p, "#d4ddec", 3));
  });
  for (const p of lots) {
    c.save();
    c.translate(X(p.x), Z(p.z));
    c.rotate(-p.a);
    c.fillStyle = ["grove", "play", 73].includes(p.id) ? "#548854" : "#828d8d";
    c.fillRect(-1.6 * p.r, -1.6 * p.r, 3.2 * p.r, 3.2 * p.r);
    c.restore();
  }
  c.lineJoin = c.lineCap = "round";
  for (const main of [false, true])
    for (const casing of [true, false])
      for (const r of roads) {
        if (main !== r.w > 0.95) continue;
        path(
          Array.from(r.x, (x, i) => [x, r.z[i]]),
          casing ? "#445259" : main ? "#ffd078" : "#f9f7ef",
          r.w * 1.51 + (casing ? 0.69 : 0),
        );
      }
  for (const l of lines) {
    const route = l.points.map((p) => [p.x, p.z]);
    path(route, "#fff7e2", 3.9);
    path(route, l.hex, 2.54);
    c.setLineDash([1.2, 4]);
    path(route, "#fffef2", 0.87);
    c.setLineDash([]);
    for (const s of l.stops) {
      c.fillStyle = "#142b35";
      c.beginPath();
      c.arc(X(s.x), Z(s.z), 3.8, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "white";
      c.beginPath();
      c.arc(X(s.x), Z(s.z), 2.25, 0, Math.PI * 2);
      c.fill();
    }
  }
}
let zoom = 1,
  override = 0,
  ox = 0,
  oz = 0;
const mx = (x) => (X(x) - ox) * zoom,
  mz = (z) => (Z(z) - oz) * zoom;
const colors = [
  "#80dbff",
  "#80dbff",
  "#afdd80",
  "#ffcf72",
  "#ff91c4",
  "#59e3df",
  "#ffce65",
  "#ff706b",
  "#f5f5eb",
  "#cda3ff",
];
export function mapFrame() {
  const origin=(developer||(!human&&!player.active))?camera.position:player.active?player.p:hero.p;
  const big = frame.classList.contains("big"),
    scale = big ? 1 : 1.65;
  zoom =
    override || (big ? 1 : human || player.active ? 16 : Math.max(1.3, Math.min(12, 90 / camera.position.y)));
  ox = clamp(X(origin.x) - 480 / zoom, 0, 960 - 960 / zoom);
  oz = clamp(Z(origin.z) - 266 / zoom, 0, 532 - 532 / zoom);
  if (!big) {
    ox = X(origin.x) - 480 / zoom;
    oz = Z(origin.z) - 266 / zoom;
    ctx.fillStyle = "#397996";
    ctx.fillRect(0, 0, 960, 532);
  }
  ctx.drawImage(cache, ox * 4, oz * 4, 3840 / zoom, 2128 / zoom, 0, 0, 960, 532);
  const railMode = frame.classList.contains("rail");
  if (railMode) {
    ctx.fillStyle = "#071b2dd6";
    ctx.fillRect(0, 0, 960, 532);
    for (const l of lines) {
      ctx.beginPath();
      for (const p of l.points) ctx.lineTo(mx(p.x), mz(p.z));
      ctx.strokeStyle = l.vertical ? "#ff9762" : "#6be5df";
      ctx.lineWidth = 5;
      ctx.stroke();
    }
    for (const t of trains) {
      ctx.fillStyle = "#fff";
      ctx.fillRect(mx(t.x) - 3, mz(t.z) - 3, 6, 6);
    }
  }
  pois.forEach(({ x, z, label, rail, hex }, i) => {
    if (!!rail !== railMode || (!big && (mx(x) < 247 || mx(x) > 713 || mz(z) < 30 || mz(z) > 502))) return;
    if (rail) {
      const name = label.replace(" Station", "");
      const [dx, dz] = {
        Westfield: [0, 24],
        "Copper Junction": [-24, -16],
        "Old Quarter": [-4, 24],
        Central: [-12, -16],
        "Vector Labs": [15, 18],
        "North Pass": [0, -16],
        Eastgate: [0, 24],
        "North Hills": [14, 5],
        "University Heights": [-16, 5],
        Meridian: [14, 5],
        "South Exchange": [14, 5],
        "Sunset Strand": [14, 5],
      }[name] || [12, 5];
      ctx.save();
      ctx.translate(mx(x), mz(z));
      ctx.beginPath();
      ctx.arc(0, 0, name === "Central" ? 9 : 7, 0, Math.PI * 2);
      ctx.fillStyle = hex;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = "white";
      ctx.stroke();
      ctx.textAlign =
        dx > 0 ? "left" : name === "Central" || name === "University Heights" ? "right" : "center";
      ctx.font = "bold 15px system-ui";
      ctx.fillStyle = "#fff";
      ctx.strokeStyle = "#071b2d";
      ctx.lineWidth = 4;
      ctx.strokeText(name, dx, dz);
      ctx.fillText(name, dx, dz);
      ctx.restore();
      return;
    }
    ctx.beginPath();
    ctx.arc(mx(x), mz(z), 6 * scale, 0, Math.PI * 2);
    ctx.fillStyle = hex || colors[(i + 8) % colors.length];
    ctx.strokeStyle = rail ? "#fffefa" : "#071c29";
    ctx.lineWidth = 3 * scale;
    ctx.stroke();
    ctx.fill();
    if (big) {
      ctx.font = "bold 16px system-ui";
      ctx.strokeText(label, mx(x) + 10, mz(z) - 7);
      ctx.fillText(label, mx(x) + 10, mz(z) - 7);
    }
  });
  if (railMode) return;
  if (!big && zoom > 4 && traffic) {
    ctx.fillStyle = "#204056";
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 1.75;
    for (const { walk, p } of traffic.agents) {
      if (walk || Math.abs(mx(p.x) - 480) > 270 || Math.abs(mz(p.z) - 266) > 270) continue;
      ctx.beginPath();
      ctx.arc(mx(p.x), mz(p.z), 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }
  camera.getWorldDirection(dir);
  const { x, z } = origin,
    theta = Math.atan2(dir.z, dir.x),
    f = Math.atan(Math.tan((camera.fov * Math.PI) / 360) * camera.aspect);
  ctx.save();
  ctx.translate(clamp(mx(x), 8, 952), clamp(mz(z), 8, 524));
  ctx.rotate(theta);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, 46 * scale, -f, f);
  ctx.closePath();
  ctx.fillStyle = "#76fff696";
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(15 * scale, 0);
  ctx.lineTo(-9 * scale, 10 * scale);
  ctx.lineTo(-5 * scale, 0);
  ctx.lineTo(-9 * scale, -10 * scale);
  ctx.closePath();
  ctx.fillStyle = "white";
  ctx.strokeStyle = "#008d92";
  ctx.lineWidth = 4 * scale;
  ctx.stroke();
  ctx.fill();
  ctx.restore();
}
canvas.onclick = (e) => {
  const rect = canvas.getBoundingClientRect();
  if (frame.classList.contains("rail")) {
    const x = ((e.clientX - rect.left) * 960) / rect.width,
      z = ((e.clientY - rect.top) * 532) / rect.height;
    const stop = pois.find((p) => p.rail && Math.hypot(x - mx(p.x), z - mz(p.z)) < 9);
    if (stop) {
      document.querySelector("#expand").click();
      visitSite(stop.x, stop.z, stop.r, stop.y);
    }
    return;
  }
  const span = frame.classList.contains("big") ? 960 : 532;
  teleport(
    (((480 + ((e.clientX - rect.left) / rect.width - 0.5) * span) / zoom + ox - 480) * MW) / 960,
    (((((e.clientY - rect.top) / rect.height) * 532) / zoom + oz - 266) * MH) / 532,
  );
};
canvas.addEventListener(
  "wheel",
  (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (frame.classList.contains("rail")) return;
    override = clamp(zoom * Math.exp(-e.deltaY * 0.002), 1, 22);
    mapFrame();
  },
  { passive: false },
);
const railButton = document.querySelector("#railMap");
function railMode(enabled) {
  frame.classList.toggle("rail", enabled);
  railButton.classList.toggle("active", enabled);
  railButton.setAttribute("aria-pressed", String(enabled));
  railButton.textContent = enabled ? "Streets" : "Rail";
  document.querySelector("#mapTitle").textContent = enabled ? "RAIL  /  SELECT STATION" : "STREET MAP　↑ N";
}
railButton.onclick = () => {
  frame.classList.add("big");
  document.querySelector("#expand").textContent = "−";
  railMode(!frame.classList.contains("rail"));
  override = 0;
  mapFrame();
};
document.querySelector("#expand").onclick = (e) => {
  railMode(false);
  e.currentTarget.textContent = frame.classList.toggle("big") ? "−" : "+";
  override = 0;
  mapFrame();
};
