# Hawkins city survey

6,097 buildings on 5,248 parcels. The total includes 564 buildings outside the 18 district polygons. Counts come from the number of structures in each building plan. Multi-building sites count once in the parcel column.

## District results

|District|Parcels|Buildings|Gaps|Unsupported|Overlaps|FPS|Render scale|
|---|---:|---:|---:|---:|---:|---:|---:|
Meridian Core | 406 | 423 | 0 | 0 | 0 | 114 | 1
Old Quarter | 293 | 328 | 0 | 0 | 0 | 111 | 1
South Exchange | 474 | 501 | 0 | 0 | 0 | 120 | 1
Sunset Strand | 215 | 229 | 0 | 0 | 0 | 128 | 1
Vector Labs | 265 | 275 | 0 | 0 | 0 | 124 | 1
University Heights | 453 | 565 | 0 | 0 | 0 | 118 | 1
Juniper Hills | 621 | 796 | 0 | 0 | 0 | 125 | 1
Westfield | 333 | 417 | 0 | 0 | 0 | 122 | 1
Copper Junction | 387 | 470 | 0 | 0 | 0 | 109 | 1
Freight District | 277 | 381 | 0 | 0 | 0 | 121 | 1
Aero West | 69 | 79 | 0 | 0 | 0 | 127 | 1
Eastgate | 158 | 171 | 0 | 0 | 0 | 130 | 1
Pine Ridge | 203 | 240 | 0 | 0 | 0 | 124 | 1
Prism Strip | 130 | 145 | 0 | 0 | 0 | 130 | 1
Docklands | 159 | 185 | 0 | 0 | 0 | 137 | 1
Runway South | 154 | 205 | 0 | 0 | 0 | 126 | 1
Highland Terrace | 33 | 28 | 0 | 0 | 0 | 110 | 1
Azure Point | 80 | 95 | 0 | 0 | 0 | 144 | 1

The test took a 32-frame aerial sample over each district at a 1080 × 680 viewport in headless Chrome. Frame rates vary with hardware, camera position and system load. Gap counts refer to unoccupied buildable samples with a 0.76-unit clearance radius on a 0.5-unit grid. Foundation checks use 169 samples per parcel. These checks cover parcel footprints and foundations. Decorative meshes are outside their scope.

The 240-frame street sample averaged 116 FPS at a render scale of 1.00. Its 95th percentile frame interval was 14 ms.

## Final phase benchmark

Headless Chromium at 1080 × 680 on ANGLE (AMD, AMD Radeon 780M Graphics (0x00001900) Direct3D11 vs_5_0 ps_5_0, D3D11). Averages describe the recorded samples. They cannot guarantee a minimum on other devices or through every transition.

|View|FPS|Draw calls|Render scale|
|---|---:|---:|---:|
street | 110.5 | 203 | 1.00
aerial | 101.0 | 304 | 1.00
drive | 116.4 | 207 | 0.86
top | 84.5 | 708 | 0.86
night | 100.2 | 203 | 1.00

During 30.5 simulated seconds, 0 vehicles made no forward progress. The test found 0 contacts in 30 samples.

240 towers use 25 archetypes. The survey recorded 936 residential access paths.

## Design and traffic checks

The survey found 6,097 distinct building profiles and 0 duplicates. The comparison uses scaled dimensions and available facade parameters. Buildings can share a design family and look similar from a distance.

The tour checked 5,517 moving agents for overlapping footprints at 19 points in time. It detected 0 contacts. Across 1546 simulation ticks there were 3,423 controlled entries and 0 signal violations. Vehicles completed 2760 changes of road. The simulation recorded 4502 turnarounds including pedestrians, and 3120 congestion-related manoeuvres across those two categories. The largest horizontal step was 0.0650 world units at 30 Hz. At the end, 2 agents had a current obstruction timer above 15 seconds. This measures the current manoeuvre. A sequence of attempts can take longer.

## Regional railway

- **Crosstown** (26.78 km) runs through Westfield → Copper Junction → Old Quarter → Central → Vector Labs → North Pass → Eastgate.
- **Coast Metro** (13.10 km) runs through North Hills → University Heights → Central → Meridian → South Exchange → Sunset Strand.

The two lines serve 12 distinct stations, including the shared interchange at Central. The survey counted 50 supports and a maximum track grade of 4.0%. It found 0 railway alignment issues. Route lengths count each double-track line once.

## Infrastructure and activity

|Feature|Count|
|---|---:|
trees | 29551
aircraft | 6
ships | 17
containers | 2810
traffic Signals | 1244
toll Gates | 6
gantries | 23
power Poles | 779
billboards | 74
beacons | 450
compounds | 4639
secure | 668
railway Stations | 12
passenger Trains | 4
median Trees | 462
palms | 717
vehicles | 3044
pedestrians | 2473
island Connections | 18
wet Road Ends | 0

Palm trees are included in the tree total. Traffic counts include route assignments across the region. Only nearby agents are drawn. The airport has two terminal sites. Fort Calder occupies the former second airfield.

## Site inventory

|Plan|Sites|
|---|---:|
Police headquarters | 21
Police precinct | 9
Highway patrol | 22
Sheriff’s office | 13
Main fire station | 14
Forest fire station | 27
Hospital | 29
Clinic | 21
Ambulance depot | 23
Coast guard | 9
Lifeguard tower | 32
Prison | 19
Power plant | 3
Substation | 12
Water treatment | 13
Water tower | 14
Wastewater works | 18
Landfill | 9
Recycling | 6
Sanitation depot | 12
Telecom tower | 33
Control tower | 2
Cargo terminal | 13
Rescue hangar | 11
Port authority | 13
Customs | 13
Dry dock | 17
Bus garage | 36
Rail yard | 21
Impound | 16
City hall | 6
Courthouse | 9
Mail centre | 14
Licensing office | 12
Campus | 16
Library | 37
Ranger station | 39
Park maintenance | 7
Animal shelter | 10
Public works | 15
House | 252
Apartments | 102
Townhouses | 259
Villa | 43
Trailer park | 235
Farmhouse and barn | 95
Lodge | 85
Student halls | 60
Mall | 27
Supermarket | 23
Corner shop | 519
Fuel station | 28
Strip mall | 14
Hardware store | 12
Auto dealer and garage | 26
Boutique | 13
Antiques | 11
Drive-through | 7
Diner | 24
Coffee shop | 493
Grill | 30
Kiosks | 30
Tavern | 20
Club | 14
Brewery | 9
Ice cream shop | 548
Cinema | 16
Bowling and arcade | 8
Hotel | 56
Stadium | 1
Gym | 25
Golf club | 25
Community park | 586
Marina | 11
Amusement park | 1
Office tower | 109
Bank | 18
Research centre | 23
Factory | 12
Warehouse | 58
Self-storage | 12
Lumber yard | 10
Seafood processing | 19
Airport terminal | 2
Military base | 1
Scenic viewpoint | 5
Zoo or safari park | 2
Port quay | 14
Boardwalk | 46
Central station | 1
Playground | 453
Farm | 87
Plaza | 2
