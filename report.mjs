import { readFile, writeFile } from "node:fs/promises";
const s = JSON.parse(await readFile("survey.json", "utf8"));
const run=await readFile("checks/6/metrics.json","utf8").then(JSON.parse).catch(()=>null);
const names =
  "Police headquarters|Police precinct|Highway patrol|Sheriff’s office|Main fire station|Forest fire station|Hospital|Clinic|Ambulance depot|Coast guard|Lifeguard tower|Prison|Power plant|Substation|Water treatment|Water tower|Wastewater works|Landfill|Recycling|Sanitation depot|Telecom tower|Control tower|Cargo terminal|Rescue hangar|Port authority|Customs|Dry dock|Bus garage|Rail yard|Impound|City hall|Courthouse|Mail centre|Licensing office|Campus|Library|Ranger station|Park maintenance|Animal shelter|Public works|House|Apartments|Townhouses|Villa|Trailer park|Farmhouse and barn|Lodge|Student halls|Mall|Supermarket|Corner shop|Fuel station|Strip mall|Hardware store|Auto dealer and garage|Boutique|Antiques|Drive-through|Diner|Coffee shop|Grill|Kiosks|Tavern|Club|Brewery|Ice cream shop|Cinema|Bowling and arcade|Hotel|Stadium|Gym|Golf club|Community park|Marina|Amusement park|Office tower|Bank|Research centre|Factory|Warehouse|Self-storage|Lumber yard|Seafood processing".split(
    "|",
  );
const special = {
  terminal: "Airport terminal",
  Military: "Military base",
  lookout: "Scenic viewpoint",
  zoo: "Zoo or safari park",
  quay: "Port quay",
  deck: "Boardwalk",
  Central: "Central station",
  play: "Playground",
  farm: "Farm",
  plaza: "Plaza",
  grove: "Grove",
};
const md = [
  "# Hawkins city survey",
  "",
  s.buildings.toLocaleString("en-US") +
    " buildings on " +
    s.parcels.toLocaleString("en-US") +
    " parcels. The total includes " +
    s.outside +
    " buildings outside the 18 district polygons. Counts come from the number of structures in each building plan. Multi-building sites count once in the parcel column.",
  "",
  "## District results",
  "",
  "|District|Parcels|Buildings|Gaps|Unsupported|Overlaps|FPS|Render scale|",
  "|---|---:|---:|---:|---:|---:|---:|---:|",
  ...s.rows.map((r) =>
    [
      r.district,
      r.parcels,
      r.buildings,
      r.gaps,
      r.unsupported,
      r.overlaps,
      r.fps,
      Number(r.renderScale.toFixed(3)),
    ].join(" | "),
  ),
  "",
  "The test took a 32-frame aerial sample over each district at a 1080 × 680 viewport in headless Chrome. Frame rates vary with hardware, camera position and system load. Gap counts refer to unoccupied buildable samples with a 0.76-unit clearance radius on a 0.5-unit grid. Foundation checks use 169 samples per parcel. These checks cover parcel footprints and foundations. Decorative meshes are outside their scope.",
  "",
  ...(s.street
    ? [
        `The ${s.street.frames}-frame street sample averaged ${s.street.fps} FPS at a render scale of ${s.street.renderScale.toFixed(2)}. Its 95th percentile frame interval was ${s.street.p95ms} ms.`,
        "",
      ]
    : []),
  ...(run&&run.audit.buildings===s.buildings?[
    "## Final phase benchmark",
    "",
    "Headless Chromium at 1080 × 680 on "+run.adapter+". Averages describe the recorded samples. They cannot guarantee a minimum on other devices or through every transition.",
    "",
    "|View|FPS|Draw calls|Render scale|",
    "|---|---:|---:|---:|",
    ...Object.entries({street:{fps:run.fps,calls:run.perf.calls,scale:run.ratio},...run.views}).map(([k,v])=>[k,v.fps.toFixed(1),Math.round(v.calls),v.scale.toFixed(2)].join(" | ")),
    "",
    "During "+run.trafficTest.seconds.toFixed(1)+" simulated seconds, "+run.trafficTest.stationary+" vehicles made no forward progress. The test found "+run.trafficTest.collisions+" contacts in "+run.trafficTest.samples+" samples.",
    "",
    s.towers+" towers use "+s.archetypes.length+" archetypes. The survey recorded "+s.drives+" residential access paths.",
    ""
  ]:[]),
  "## Design and traffic checks",
  "",
  `The survey found ${s.designs.toLocaleString("en-US")} distinct building profiles and ${s.repeats} duplicates. The comparison uses scaled dimensions and available facade parameters. Buildings can share a design family and look similar from a distance.`,
  "",
  `The tour checked ${s.traffic.agents.toLocaleString("en-US")} moving agents for overlapping footprints at ${s.rows.length + 1} points in time. It detected ${s.traffic.contacts} contacts. Across ${s.traffic.ticks} simulation ticks there were ${s.traffic.entries.toLocaleString("en-US")} controlled entries and ${s.traffic.redViolations} signal violations. Vehicles completed ${s.traffic.turns} changes of road. The simulation recorded ${s.traffic.turnarounds} turnarounds including pedestrians, and ${s.traffic.detours} congestion-related manoeuvres across those two categories. The largest horizontal step was ${s.traffic.maxStep.toFixed(4)} world units at 30 Hz. At the end, ${s.traffic.waiting} agents had a current obstruction timer above 15 seconds. This measures the current manoeuvre. A sequence of attempts can take longer.`,
  "",
  "## Regional railway",
  "",
  ...s.rail.lines.map((l) => `- **${l.name}** (${l.km.toFixed(2)} km) runs through ${l.stops.join(" → ")}.`),
  "",
  `The two lines serve ${s.stats.railwayStations} distinct stations, including the shared interchange at Central. The survey counted ${s.rail.piers} supports and a maximum track grade of ${(s.rail.grade * 100).toFixed(1)}%. It found ${s.rail.issues.length} railway alignment issues. Route lengths count each double-track line once.`,
  "",
  "## Infrastructure and activity",
  "",
  "|Feature|Count|",
  "|---|---:|",
  ...Object.entries({ ...s.stats, islandConnections: s.exits, wetRoadEnds: s.wetEnds.length }).map(
    ([k, v]) => k.replace(/([A-Z])/g, " $1") + " | " + v,
  ),
  "",
  "Palm trees are included in the tree total. Traffic counts include route assignments across the region. Only nearby agents are drawn. The airport has two terminal sites. Fort Calder occupies the former second airfield.",
  "",
  "## Site inventory",
  "",
  "|Plan|Sites|",
  "|---|---:|",
  ...Object.entries(s.counts).map(([k, v]) => (names[Number(k) - 1] || special[k] || k) + " | " + v),
].join("\n");
await writeFile("City-survey.md", md + "\n");
