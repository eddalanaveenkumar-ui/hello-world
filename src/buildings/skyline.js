import { hash, beacon } from "../world/details.js";

// Plan, taper, number of setbacks, rotation, characteristic facade, crown.
const forms = [
  ["Ocean Deco", "box", 0.08, 3, 0, "ribs", "fin"],
  ["Crescent", "round", 0.03, 0, 0, "terrace", "garden"],
  ["Helix", "box", 0.12, 0, 1.31, "bands", "solar"],
  ["Atrium", "box", 0, 0, 0, "split", "bridge"],
  ["Seaview", "round", 0.12, 2, 0, "terrace", "fin"],
  ["Monolith", "box", 0.26, 0, 0, "ribs", "blade"],
  ["Exchange", "tower", 0.28, 4, 0, "ribs", "mast"],
  ["Prism", "prism", 0.18, 0, 0.12, "bands", "blade"],
  ["Forum", "box", 0, 0, 0, "concrete", "solar"],
  ["Lattice", "box", 0.02, 0, 0, "brace", "mast"],
  ["Cylinder", "round", 0, 0, 0, "bands", "mast"],
  ["Pyramid", "box", 0.64, 6, 0, "neon", "mast"],
  ["Twins", "box", 0.08, 0, 0, "split", "bridge"],
  ["Commerce", "tower", 0.22, 3, 0, "ribs", "fin"],
  ["Spiral", "tower", 0.39, 0, 2.4, "bands", "mast"],
  ["Brickell", "box", 0, 0, 0, "terrace", "solar"],
  ["Tide", "round", 0.21, 0, 0.78, "terrace", "garden"],
  ["Deco Heights", "tower", 0.33, 4, 0, "concrete", "fin"],
  ["Pencil", "box", 0.12, 0, 0, "ribs", "mast"],
  ["Arboretum", "box", 0.44, 5, 0, "garden", "garden"],
  ["Casino", "tower", 0.14, 2, 0, "neon", "blade"],
  ["Prism Club", "round", 0.08, 0, 0, "neon", "mast"],
  ["Harbour Suites", "box", 0.09, 2, 0, "terrace", "fin"],
  ["Spire", "tower", 0.5, 7, 0, "bands", "mast"],
  ["Pier Point", "box", 0.15, 2, 0, "brace", "blade"],
];
let serial = 0;
export function skyline(p, b, h, u, w, v, wall, glass, accent) {
  const ordinal=serial++ * 17
  const district=p.di===0?[0,3,5,6,9,12,13,18,22,23]:p.di===4?[2,14,19,24,8]:p.di===3||p.di===17?[0,1,4,15,16,17,22]:null
  const index = district?district[ordinal%district.length]:ordinal%forms.length;
  const [name, shape, taper, steps, twist, skin, top] = forms[index];
  const seed = p.variant,
    noise = (i) => hash(i + seed * 37.1);
  // Five glazing families (district tint, bronze, teal, smoked, silver) keep
  // neighbouring towers from reading as copies of one blue material.
  const family = Math.floor(noise(44) * 5);
  const glazeHue = [0, 0.5, -0.085, 0.05, -0.34][family],
    glazeSat = [0, 0.03, 0.1, -0.05, -0.13][family],
    glazeLit = [0, 0.05, -0.04, -0.09, 0.15][family];
  const finish = glass
    .clone()
    .offsetHSL(glazeHue + (noise(4) - 0.5) * 0.05, glazeSat, glazeLit + noise(3) * 0.11);
  const trim = skin === "neon" ? accent : wall,
    steel = 0x394957;
  const maxRatio = index === 18 ? 10 : 3.8 + noise(7) * 2.36;
  const height = Math.min(h * (0.86 + 0.28 * noise(6)), (maxRatio * w * p.profile[0]) / p.profile[1]),
    n = Math.max(5, Math.min(35, Math.round(height / (0.275 + 0.12 * seed))));
  const rise = height / n,
    width = w * (index === 18 ? 0.53 : twist ? 0.79 : 1.045),
    depth = width * (0.68 + 0.29 * noise(1));
  const crown = 0.15 + noise(9) * 0.23;
  p.tower = {
    name,
    height: (v + height + crown) * p.r * p.profile[1],
    width: width * p.r * p.profile[0],
    depth: depth * p.r * p.profile[2],
    finish: finish.getHex(),
  };
  const panels = skin === "split" ? [-1, 1] : [0];
  for (const side of panels) {
    const cx = u + width * side * 0.29,
      count = side < 0 && index === 12 ? Math.floor(0.78 * n) : n;
    const W = side ? width * 0.38 : width,
      D = side ? depth * 0.81 : depth;
    // Opaque service cores and inset loggias interrupt the glazed ribbon.
    const balconySide=noise(19)<.5?1:-1
    const masonry=noise(52)>.46 && shape==="box" && !twist
    const stone=noise(53)>.5?0xb79e7e:0xbeb8aa
    let sw, sd;
    for (let i = 0; i < count; i++) {
      const t = i / n,
        angle = t * twist;
      const scale = 1 - taper * (steps ? Math.floor(t * steps) / steps : t);
      const y = v + i * rise;
      sw = W * scale;
      sd = D * scale;
      const balcony = skin === "terrace" || skin === "garden",
        lip = balcony ? 0.136 : 0.049;
      b(finish, cx, y, 0, sw, rise + 0.002, sd, "glass", shape, angle);
      b(
        trim,
        cx,
        y + rise - 0.038,
        0,
        sw + lip,
        0.038,
        sd + lip,
        skin === "neon" ? "trim" : "steel",
        shape,
        angle,
      );
      if(masonry){
        const k=balconySide
        b(stone,cx-sw*k*.354,y,0,sw*.235,rise+.003,sd+.088,"stone")
        if(i<8){
          for(const j of [-1,1]){
            b(steel,cx+sw*k*.17,y+.016,j*(sd*.5+.066),sw*.55,.031,.145,"steel")
            b(0x899894,cx+sw*k*.17,y+.04,j*(sd*.5+.128),sw*.55,.078,.011,"glass")
            b(steel,cx+sw*k*.17,y+.115,j*(sd*.5+.128),sw*.56,.01,.018,"steel")
          }
          b(stone,cx+k*sw*.434,y,0,.034,rise,sd+.246,"stone")
        }
      }
      if(shape==="round" && i<6){
        const az=noise(25)*6.28
        for(let j=0;j<9;j++){
          const phi=az+j*.214
          b(stone,cx+.492*sw*Math.sin(phi),y,.492*sd*Math.cos(phi),.034,rise,.127,"steel","box",phi)
        }
      }
      if (balcony) b(0x84a8ad, cx, y + 0.022, 0, sw + 0.094, 0.056, sd + 0.094, "glass", shape, angle);
      // Rail caps, fluted piers and shaded lintels retain a continuous
      // rhythm as the terraces step back. Thin members use detail batches.
      if (balcony) {
        b(steel,cx,y+.079,0,sw+.102,.008,sd+.102,"steel",shape,angle)
        if(shape==="box" && !twist)
          for(const x of [-.46,0,.46]) b(steel,cx+x*sw,y,0,.009,.081,sd+.108,"steel")
      }
      if (skin === "ribs" || skin === "concrete") {
        const patina = noise(8)>.5?0xb29a73:0x829a9d
        for(const k of [-1,1]){
          b(patina,cx+k*sw*.453,y,0,.014,rise,sd+.057,"steel")
          b(steel,cx,y,sd*k*.328,sw+.042,rise,.023,"steel")
        }
        if(i%4===0)b(trim,cx,y+.012,0,sw+.089,.018,sd+.093,"stone",shape)
      }
      if (skin === "garden" && i % 3 === 1)
        for (let j = -1; j <= 1; j++)
          b(0x588447, cx + j * sw * 0.31, y + 0.009, sd * 0.5 + 0.04, 0.14, 0.13, 0.102, "plain", "leaf");
      if (skin === "brace")
        for (const k of [-1, 1])
          b(
            0xd8dddc,
            cx,
            y + rise * 0.45,
            k * (sd * 0.5 + 0.018),
            Math.hypot(sw, rise),
            0.04,
            0.036,
            "steel",
            "box",
            0,
            (i % 2 ? 1 : -1) * Math.atan2(rise, sw),
          );
      if (skin === "ribs" || skin === "concrete")
        for (let k = -2; k <= 2; k++)
          b(trim, cx + sw * 0.211 * k, y, 0, skin === "ribs" ? 0.022 : 0.065, rise, sd + 0.075, "stone");
    }
    const y = v + rise * count;
    b(steel, cx, y, 0, sw * 0.59, crown * 0.51, sd * 0.59, "steel", shape);
    if (top === "garden")
      for (let j = 0; j < 7; j++) {
        const a = (j * 6.28) / 7;
        b(
          0x426d41,
          cx + sw * 0.36 * Math.cos(a),
          y,
          sd * 0.36 * Math.sin(a),
          0.155,
          0.16,
          0.155,
          "plain",
          "leaf",
        );
      }
    if(top==="fin"){
      for(let j=0;j<3;j++){
        const w=.82-.17*j
        b(j===1?steel:trim,cx,y+j*crown*.21,0,sw*w,crown*.21,sd*w,"stone",shape)
        b(0xc1a971,cx,y+(j+1)*crown*.21,0,sw*w+.018,.014,sd*w+.018,"steel",shape)
      }
    }
    if (top === "mast") b(steel, cx, y, 0, 0.037, crown * 2.7, 0.037, "steel", "round");
    if (top === "fin" || top === "blade")
      for (let j = -1; j <= 1; j++)
        b(trim, cx + j * sw * 0.24, y, 0, 0.065, crown * (j === 0 ? 1.46 : 0.92), sd * 0.76, "trim");
    if (top === "solar") b(0x304355, cx, y + crown * 0.51, 0, sw * 0.64, 0.039, sd * 0.67, "solar");
    if (height > 3)
      beacon(
        p.x + p.r * cx * p.profile[0] * Math.cos(p.a),
        p.y + (y + crown * (top === "mast" ? 2.7 : 1)) * p.r * p.profile[1],
        p.z - p.r * cx * p.profile[0] * Math.sin(p.a),
      );
  }
  if (top === "bridge")
    for (const t of index === 3 ? [0.85, 0.94] : [0.42, 0.71])
      b(steel, u, v + height * t, 0, width * 0.42, 0.23, depth * 0.37, "glass");
}
