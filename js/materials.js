import * as T from "three";
import { scene, uniforms } from "./terrain.js";
let seed = 42;
const noise = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function surface(type, rough, metal, light) {
  const maps = ["map", "roughnessMap", "metalnessMap", "bumpMap", "emissiveMap"];
  const m = new T.MeshStandardMaterial({ roughness: 1, metalness: 1, bumpScale: 0.002, emissive: light });
  for (const [i, key] of maps.entries()) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 256;
    const c = canvas.getContext("2d");
    const gray = (v) => "rgb(" + [v, v, v].join() + ")";
    c.fillStyle = gray([215, rough, metal, 130, type === "trim" ? 245 : 0][i]);
    c.fillRect(0, 0, 256, 256);
    if (type === "glass" || type === "solar") {
      for (let x = 0; x < 256; x += 16)
        for (let y = 0; y < 256; y += 16) {
          c.fillStyle = gray([151 + noise() * 104, 42, 95, 65, type === "glass" && noise() < 0.25 ? 196 : 0][i]);
          c.fillRect(x + 1, y + 1, 14, 13);
          if (!i) {
            c.fillStyle = "#ffffff52";
            c.fillRect(x + 1, y + 1, 14, 2);
            c.fillStyle = "#141e28";
            c.fillRect(x, y + 14, 16, 2);
          }
        }
    } else if (i !== 4) {
      for (let j = 0; j < 12500; j++) {
        c.fillStyle = noise() < 0.5 ? "#0002" : "#fff2";
        c.fillRect(noise() * 256, noise() * 256, type === "steel" ? 32 : 2, 1);
      }
      if (type === "stone") {
        c.fillStyle = "#0003";
        for (let j = 0; j < 256; j += 64) {
          c.fillRect(j, 0, 1, 256);
          c.fillRect(0, j, 256, 1);
        }
      }
    }
    if (["wood", "brick", "rib"].includes(type) && (i === 0 || i === 3)) {
      c.fillStyle = i ? "#333" : "#655e53";
      c.fillRect(0, 0, 256, 256);
      const height = type === "brick" ? 16 : type === "wood" ? 32 : 256,
        width = type === "brick" ? 44 : type === "wood" ? 128 : 12;
      for (let row = 0; row < 256; row += height)
        for (let col = -width; col < 256; col += width) {
          const left = col + ((row / height) % 2) * width * 0.5;
          c.fillStyle = gray((i ? 145 : 174) + noise() * 65);
          c.fillRect(left, row, width - 1, height - 1);
          c.fillStyle = "#0003";
          c.fillRect(left, row, type === "rib" ? 4 : width - 1, type === "rib" ? height : 2);
          if (type !== "rib")
            for (let n = 0; n < 160; n++) {
              c.fillStyle = noise() > 0.5 ? "#0002" : "#fff3";
              c.fillRect(left + noise() * width, row + noise() * height, type === "wood" ? 14 : 1.3, 1);
            }
        }
    }
    const tex = (m[key] = new T.CanvasTexture(canvas));
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    if (i === 0 || i === 4) tex.colorSpace = T.SRGBColorSpace;
  }
  if (type === "glass") m.bumpScale = 0;
  if (["wood", "brick", "stone", "rib"].includes(type)) {
    const pixels = m.bumpMap.image.getContext("2d").getImageData(0, 0, 256, 256).data;
    const H = (x, y) => pixels[4 * ((x & 255) + (y & 255) * 256)] / 255;
    const rgb = new Uint8Array(256 * 256 * 4);
    for (let y = 0; y < 256; y++)
      for (let x = 0; x < 256; x++) {
        const n = new T.Vector3(H(x - 1, y) - H(x + 1, y), H(x, y + 1) - H(x, y - 1), 1).normalize();
        rgb.set([128 + 127 * n.x, 128 + 127 * n.y, 128 + 127 * n.z, 255], 4 * (x + 256 * y));
      }
    const normal = (m.normalMap = new T.DataTexture(rgb, 256, 256));
    normal.wrapS = normal.wrapT = T.RepeatWrapping;
    normal.flipY = true;
    normal.generateMipmaps = true;
    normal.minFilter = T.LinearMipmapLinearFilter;
    normal.magFilter = T.LinearFilter;
    normal.needsUpdate = true;
    m.bumpMap = null;
  }
  if (["wood", "brick", "rib", "stone"].includes(type)) {
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace(
        "#include <uv_vertex>",
        `
 #include <uv_vertex>
 vec3 dims=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
 vec2 scaleUV=max(vec2(.16),vec2(abs(normal.x)>.7?dims.z:dims.x,abs(normal.y)>.7?dims.z:dims.y)*1.8);
 vMapUv*=scaleUV; vNormalMapUv*=scaleUV;vRoughnessMapUv*=scaleUV;`,
      );
    };
  }
  if (type === "glass")
    m.onBeforeCompile = (s) => {
      s.uniforms.dark = uniforms.dark;
      s.fragmentShader =
        "uniform float dark;\nvarying float shade;\n" +
        s.fragmentShader
          .replace(
            "#include <emissivemap_fragment>",
            `
 #include <emissivemap_fragment>
 totalEmissiveRadiance*=mix(vec3(1.,.83,.56),vec3(.39,.85,2.75),smoothstep(.33,.68,shade))*(.44+shade*.65);`,
          )
          .replace(
            "#include <opaque_fragment>",
            `
 float fresnel=pow(max(0.,1.-abs(dot(normalize(vViewPosition),normal))),3.);
 vec3 refl=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
 float col=atan(refl.z,refl.x)*17.;
 float silhouette=.04+.28*fract(sin(floor(col*.55)*31.)*276.2);
 float skyline=smoothstep(silhouette-.13,silhouette+.13,refl.y);
 vec3 sky=mix(vec3(.54,.67,.79),vec3(.043,.18,.36),clamp(refl.y,0.,1.));
 vec2 panes=fract(vMapUv*16.);
 float rail=smoothstep(.0,.036,min(panes.x,1.-panes.x))*smoothstep(.0,.07,min(panes.y,1.-panes.y));
 outgoingLight+=mix(vec3(.035,.064,.09),sky,skyline)*(.22+fresnel*.8)*(1.-dark*.92);
 // Recessed sills, room walls and Venetian blinds at close range.
 vec3 viewDir=normalize(vViewPosition);
 vec3 upView=mat3(viewMatrix)*vec3(0.,1.,0.);
 vec2 ray=vec2(dot(viewDir,cross(upView,normal)),dot(viewDir,upView))/max(.31,abs(dot(normal,viewDir)));
 vec2 back=panes-ray*.18;
 float room=step(.065,back.x)*step(back.x,.935)*step(.13,back.y)*step(back.y,.91);
 float blind=step(.72,fract(sin(dot(floor(vMapUv*16.),vec2(33.7,47.1)))*786.13));
 float detail=1.-smoothstep(3.,18.,length(vViewPosition));
 vec3 office=mix(vec3(.025,.036,.052),vec3(.12,.099,.071),room);
 office+=vec3(.14,.125,.086)*step(.76,back.y)*room;
 outgoingLight=mix(outgoingLight,outgoingLight*.74+office*(1.-dark*.8),detail*.65);
 outgoingLight+=vec3(.12,.115,.092)*blind*step(.46,panes.y)*step(.22,fract(panes.y*13.))*detail;
 outgoingLight*=mix(1.,.28+.72*rail,1.-smoothstep(12.,32.,length(vViewPosition)));
 #include <opaque_fragment>`,
          );
      s.vertexShader =
        "varying float shade;\n" +
        s.vertexShader.replace(
          "#include <uv_vertex>",
          `#include <uv_vertex>
 vec2 tiles=vec2(max(.125,floor(length(instanceMatrix[0].xyz)*(6.+fract(instanceMatrix[3].z)*4.))/16.),max(.0625,floor(length(instanceMatrix[1].xyz)*4.5)/16.));
 shade=fract(instanceMatrix[3].x*3.31+instanceMatrix[3].z*7.17);
 vec2 shift= floor(fract(instanceMatrix[3].xz*.735)*16.)/16.;
 vMapUv+=shift/tiles; vEmissiveMapUv+=shift/tiles;
 vMapUv*=tiles; vEmissiveMapUv*=tiles; vBumpMapUv*=tiles; vRoughnessMapUv*=tiles; vMetalnessMapUv*=tiles;`,
        );
    };
  return m;
}
// Intersecting cutout planes carry procedurally drawn branches and foliage.
function canopy(pine) {
  const cv = document.createElement("canvas");
  cv.width = cv.height = 512;
  const ctx = cv.getContext("2d");
  ctx.fillStyle = "#352912";
  ctx.fillRect(249, 120, 13, 392);
  for (let j = 0; j < 115; j++) {
    const side = j % 2 ? 1 : -1,
      t = j / 115,
      dx = side * (pine ? 215 * (1 - t) : 210 * Math.sin(Math.PI * t) ** 0.47) * (0.56 + noise() * 0.48);
    const y = pine ? 448 - 410 * t : 392 - 340 * t;
    ctx.strokeStyle = "#493a29";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(256, y + 37);
    ctx.lineTo(256 + dx, y);
    ctx.stroke();
    for (let i = 0; i < 115; i++) {
      const l = noise(),
        x = 256 + dx * l + (noise() - 0.5) * 56,
        v = y + (1 - l) * 35 + (noise() - 0.5) * 66;
      const g = 65 + t * 95 + noise() * 95;
      ctx.fillStyle = "rgb(" + [g, g, g].join() + ")";
      ctx.beginPath();
      ctx.ellipse(x, v, 4 + noise() * 9, 3 + noise() * 6, noise() * 3, 0, 6.29);
      ctx.fill();
    }
  }
  const map = new T.CanvasTexture(cv);
  map.anisotropy = 2;
  const pos = [],
    uv = [],
    idx = [];
  for (let n = 0; n < 3; n++) {
    let a = (n * Math.PI) / 3;
    for (const [x, y] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]) {
      pos.push(
        (x - 0.5) * Math.cos(a) + (y - 0.5) * 0.26 * Math.sin(a),
        y - 0.5,
        (x - 0.5) * Math.sin(a) - (y - 0.5) * 0.26 * Math.cos(a),
      );
      uv.push(x, y);
    }
    let i = n * 4;
    idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return [g, new T.MeshLambertMaterial({ map, alphaTest: 0.44, side: T.DoubleSide })];
}
const [pine, needles] = canopy(true),
  [oak, leaves] = canopy(false);
const bark = new T.MeshLambertMaterial();
for (const m of [bark, leaves, needles]) {
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
 float nearTree=smoothstep(9.8,11.1,distance(cameraPosition,instanceMatrix[3].xyz));
 transformed*=nearTree;`,
    );
  };
}
export const mats = {
  bark,
  led: new T.MeshBasicMaterial(),
  needles,
  leaves,
  brick: surface("brick", 202, 10, 0),
  wood: surface("wood", 187, 4, 0),
  rib: surface("rib", 139, 126, 0),
  stone: surface("stone", 205, 8, 0),
  glass: surface("glass", 53, 42, 0xffcc92),
  steel: surface("steel", 115, 155, 0),
  solar: surface("solar", 65, 140, 0),
  road: surface("road", 241, 5, 0),
  trim: surface("trim", 70, 70, 0x354646),
  plain: new T.MeshLambertMaterial({ flatShading: true }),
};
const geo = {
  trunk: new T.CylinderGeometry(0.29, 0.5, 1, 5, 1, true),
  pine,
  oak,
  box: new T.BoxGeometry(),
  bed: new T.CylinderGeometry(0.5, 0.5, 1, 8),
  round: new T.CylinderGeometry(0.5, 0.5, 1, 12),
  tower: new T.CylinderGeometry(0.52, 0.55, 1, 8).rotateY(Math.PI / 8),
  ball: new T.SphereGeometry(0.5, 10, 7),
  cone: new T.ConeGeometry(0.5, 1, 6),
  leaf: new T.DodecahedronGeometry(0.5),
  ring: new T.TorusGeometry(0.46, 0.04, 6, 36),
  roof: new T.CylinderGeometry(0.54, 0.54, 1, 3).rotateX(Math.PI / 2),
};
const groups = new Map(),
  obj = new T.Object3D(),
  color = new T.Color();
export function part(shape, mat, tint, x, y, z, w, h, d, yaw = 0, roll = 0, pitch = 0) {
  if (mat === "foliage") mat = shape === "oak" ? "leaves" : "needles";
  // Keep high-volume batches spatially local for Three's frustum culling.
  const isDetail =
    shape === "bed" ||
    shape === "leaf" ||
    (shape === "box" && (Math.min(w, h, d) < 0.045 || Math.max(w, h, d) < 0.22));
  const tile = isDetail
    ? Math.floor((x + 24) / 48) * 100 + Math.floor((z + 24) / 48)
    : (shape === "box" && mat === "plain") || shape === "pine" || shape === "oak"
      ? Math.floor((x + 60) / 120) * 100 + Math.floor((z + 60) / 120)
      : 0;
  const small = isDetail;
  const key = shape + mat + ":" + tile + ":" + small;
  if (!groups.has(key)) groups.set(key, { shape, mat, small, data: [] });
  obj.position.set(x, y, z);
  obj.rotation.set(pitch, yaw, roll, "YXZ");
  obj.scale.set(w, h, d);
  obj.updateMatrix();
  groups.get(key).data.push(...obj.matrix.elements, ...color.set(tint).toArray());
}
const fine = [];
export function detailLevel(camera) {
  for (const m of fine) {
    const b = m.boundingSphere;
    m.visible = camera.position.distanceTo(b.center) - b.radius < 29 && camera.position.y < 105;
  }
}
export function finish() {
  for (const { shape, mat, small, data } of groups.values()) {
    const mesh = new T.InstancedMesh(
      geo[shape],
      small && ["steel", "stone", "rib"].includes(mat) ? mats.plain : mats[mat],
      data.length / 19,
    );
    for (let j = 0; j < data.length; j += 19) {
      mesh.setMatrixAt(j / 19, obj.matrix.fromArray(data, j));
      mesh.setColorAt(j / 19, color.fromArray(data, j + 16));
    }
    mesh.castShadow = !small && mat !== "trim";
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    if (small) fine.push(mesh);
    scene.add(mesh);
  }
  groups.clear();
}
