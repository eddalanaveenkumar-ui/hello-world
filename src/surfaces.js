import {scans} from './photo.js';
import * as T from "three";

// Periodic, five-octave value noise. Derive all channels from a single
// height field so aggregate and mortar catch light at the same locations.
const cache = new Map();
export function grain(kind) {
  if (cache.has(kind)) return cache.get(kind);
  let seed = 17 + kind.charCodeAt(0);
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const N = 256,
    height = new Float32Array(N * N);
  const fade = (t) => t * t * (3 - 2 * t);
  for (let f = 4; f <= 64; f *= 2) {
    const grid = Float32Array.from({ length: f * f }, random);
    const at = (x, y) => grid[(y % f) * f + (x % f)];
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const u = (i * f) / N,
          v = ((j * f) / N) * (kind === "bark" ? 0.25 : 1),
          x = u | 0,
          y = v | 0;
        const a = fade(u - x),
          b = fade(v - y);
        const row = (k) => (1 - a) * at(x, k) + a * at(x + 1, k);
        height[j * N + i] += ((1 - b) * row(y) + b * row(y + 1) - 0.5) * Math.pow(4 / f, 0.48);
      }
  }
  for (let i = 0; i < N * N; i++) height[i] += (random() - 0.5) * (kind === "asphalt" ? 0.94 : 0.41);
  const h = (x, y) => height[(x & 255) + ((y & 255) << 8)];
  const maps = {};
  for (const key of ["map", "roughnessMap", "normalMap"]) {
    const cv = document.createElement("canvas");
    cv.width = cv.height = N;
    const ctx = cv.getContext("2d"),
      data = ctx.createImageData(N, N);
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const i = (x + y * N) * 4,
          d = h(x, y);
        if (key === "normalMap") {
          const k = kind === "bark" ? 0.9 : 0.24;
          const a = k * (h(x - 1, y) - h(x + 1, y)),
            b = k * (h(x, y + 1) - h(x, y - 1)),
            g = 127 / Math.sqrt(1 + a * a + b * b);
          data.data.set([128 + g * a, 128 + g * b, 128 + g, 255], i);
        } else {
          const c =
            key === "roughnessMap"
              ? kind === "asphalt"
                ? 166 + Math.max(-25, Math.min(25, 30 * d))
                : 217 + 10 * d
              : 221 + 43 * d;
          data.data.set([c, c, c, 255], i);
        }
      }
    ctx.putImageData(data, 0, 0);
    const tex = (maps[key] = new T.CanvasTexture(cv));
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.anisotropy = 4;
  }
  cache.set(kind, maps);
  return maps;
}
export function groundFinish(map) {
  const m = new T.MeshStandardMaterial({ vertexColors: true, map, roughness: 0.93 });
  m.onBeforeCompile = (s) => {
    for (const kind of ["grass", "sand"]) s.uniforms[kind] = { value: (kind==="grass"?scans.leafy_grass:scans.coast_sand_01).map };
    s.fragmentShader =
      "uniform sampler2D grass, sand;\n" +
      s.fragmentShader.replace(
        "#include <map_fragment>",
        `
      // The shared terrain map is a near-white joint grid; treat it purely as a
      // multiplicative detail so the baked vertex colour carries the albedo.
      // (Splatting it instead compounded to ~0.75 linear and bleached quays.)
      float joint=clamp((texture2D(map,vMapUv).g-.30)/.56,0.,1.);
      vec3 albedo=vColor*vec3(mix(.70,1.05,joint));
      // Turf: clover-green base, dry straw patches and a second, darker cut so
      // lawns read as ground cover rather than a flat green plate.
      vec3 turf=texture2D(grass,vMapUv*16.).rgb*vec3(1.34,1.72,1.40);
      vec3 dry=texture2D(grass,mat2(.64,.77,-.77,.64)*vMapUv*5.73).rgb;
      float straw=smoothstep(.05,.30,dry.g);
      turf*=mix(vec3(.66,.66,.53),vec3(1.44,1.21,.87),straw);
      float meadow=texture2D(grass,vMapUv*.0156).g;          // district-scale variation
      turf*=mix(.72,1.20,smoothstep(.18,.74,meadow));
      turf*=mix(vec3(.84,.93,.78),vec3(1.07,1.02,.92),texture2D(grass,vMapUv*2.3).r);
      // Sand: warm shell/shingle tones kept well below blown-out white, with a
      // wet darkening near the waterline and shingle-scale grain.
      vec3 dune=texture2D(sand,vMapUv*7.).rgb*vec3(1.36,1.26,1.03);
      dune*=mix(.74,1.10,smoothstep(.20,.80,texture2D(sand,vMapUv*.031).g));
      dune*=mix(.70,1.06,smoothstep(.10,.55,texture2D(sand,vMapUv*2.1).g));
      float duneMask=smoothstep(.06,.20,vColor.r-vColor.b);
      albedo=mix(albedo,turf,smoothstep(.008,.05,vColor.g-vColor.r));
      albedo=mix(albedo,dune,duneMask);
      // Replace, don't compound: the shared base map is a near-white joint grid,
      // so multiplying by it doubled the albedo and bleached the shoreline.
      diffuseColor.rgb=albedo*(1.-.10*duneMask);`,
      );
  };
  return m;
}
export function paving(kind) {
  const m = new T.MeshStandardMaterial({ ...scans.concrete_floor_worn_001, normalScale:new T.Vector2(.43,.43) });
  m.onBeforeCompile = (s) => {
    s.vertexShader = "varying vec2 slab;\n"+s.vertexShader.replace(
      "#include <uv_vertex>",
      `#include <uv_vertex>
      vec3 dims=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
      // Segment-relative joins keep cuts perpendicular to curved walks.
      vec2 planeUV=vec2(position.x+.5,position.z+.5);
      slab=planeUV*max(vec2(1.),floor(dims.xz*vec2(6.,7.)+.5));
      vMapUv=vec2(abs(normal.x)>.8?planeUV.y*dims.z:planeUV.x*dims.x,abs(normal.y)>.5?planeUV.y*dims.z:(position.y+.5)*dims.y)*3.+instanceMatrix[3].xz*.42;
      vNormalMapUv=vMapUv;vRoughnessMapUv=vMapUv;`,
    );
    s.fragmentShader = "varying vec2 slab;\n"+s.fragmentShader.replace(
      "#include <map_fragment>",
      `#include <map_fragment>
      vec2 cut=abs(fract(slab+.5)-.5);
      float join=min(cut.x,cut.y), blur=max(.004,fwidth(join)*.65);
      float nearby=1.-smoothstep(1.,4.,length(vViewPosition));
      float seam=1.-smoothstep(.004,.008+blur,join);
      float bevel=smoothstep(.008,.021,join)*(1.-smoothstep(.021,.039,join));
      // 5.5x compounded with the near-white slab scan into clipped whites on
      // broad quays; ~2.9 keeps sunlit concrete light-grey under ACES.
      diffuseColor.rgb*=vec3(2.98,2.92,2.80)*(1.+nearby*(.12*bevel-.53*seam-.14*(1.-smoothstep(.02,.15,join))));`,
    );
  };
  return m;
}
