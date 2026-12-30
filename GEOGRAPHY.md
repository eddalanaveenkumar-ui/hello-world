# Hawkins regional plan

The design uses the existing 576 by 362 world. North is decreasing Z. The map in evidence/map.png covers the central survey from X −230 to 230 and Z −130 to 130. It marks the new falls site on the survey made before excavation. District boundaries come from districtsW. Bounds in evidence/bounds.txt are enclosing rectangles only. A record of the exact polygons is in evidence/districts.json.

Sea level is zero. Coastal flats occupy roughly 0–0.5, terraces 0.5–1, foothills 1–3 and uplands above 3. Water surfaces in this build share sea level except the elevated feeder. Human scale and regional travel scale differ, as in src/config.js. The falls use their own local conversion. No expansion of the world boundary is planned.

|Region|Transport and water relationship|Land use and intended density|
|---|---|---|
|Meridian Core and Old Quarter|Bridges link the river banks to University Heights. Arterials connect the western freight belt with the inner port.|Highest pedestrian and office density near transit. Mature shade trees in older, shorter blocks.|
|University Heights and Vector Labs|The north river collects the hill catchments and empties towards the sheltered harbour. Preserve both bridge approaches.|Medium campus density with public lawns and a planted river setback.|
|Juniper Hills and Highland Terrace|Use the northwest river bend and approach roads as the edge of hillside housing.|Low density hillside villas rising to pine woodland. Reserve steep slopes for trails.|
|Westfield and Copper Junction|Western ring and interchange connect rural settlements to the city.|Suburban centres surrounded by farms and pasture, thinning into forested uplands.|
|Freight District and Aero West|Keep freight approaches independent of local pedestrian streets and runway clear zones.|Low residential density. Rail yards, warehouses and logistics. No tall vegetation on approach paths.|
|South Exchange and Runway South|Bridge and causeway routes connect the inner port to the southern peninsula.|Mixed employment and airport service uses with height restrictions.|
|Sunset Strand and Prism Strip|Southern beaches and the inner bay support a coastal promenade.|Entertainment frontage with palms, dune grasses and dense foot traffic on retail blocks.|
|Docklands and Eastgate|Freight quays open onto the east bay, with road connections north to the ridge and west to Vector Labs.|Industrial shoreline and medium residential blocks inland. Reserve tidal coves outside berths for wetland planting.|
|Pine Ridge and Azure Point|The northeast coastal divide drains north to Cedar Falls and east to the open shore. Protect the highway and ridge tunnel corridors.|Pine uplands, parkland and sparse coastal housing. The falls are a walking destination.|
|Outer islands|Separate boat access from the main freight approach and avoid extending the mainland grid.|Low density. Preserve rocky promontories, dune pockets and space for subtropical vegetation.|

## Cedar Falls

A finite 10 by 10.4 patch at (160, −112.925) tapers into the existing heightfield. A 1.59-high feeder passes a rock sill. Three ballistic sheets fall into an asymmetric plunge basin. A sinuous outlet runs north into the ocean. The terrain triangles supply walking heights, wave bed data and wet shading. The outcrop meshes use simplified collision boxes. The feeder is a separate flowing surface and does not yet support elevated swimming.

This plan describes intended use. Regional erosion, new wetland hydrology, connected trails, habitat transitions and population balancing across all regions remain open. The city, transit, coast, airfields and islands predate the falls work.
