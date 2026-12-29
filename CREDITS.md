# Credits and data terms

## Map data

| Source | Used for | Terms |
| --- | --- | --- |
| [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors | Streets, names, lanes, signals, water, docks, railroads, fences, house numbers | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) |
| [Overture Maps](https://docs.overturemaps.org/attribution/) buildings, December 2026 | Building outlines | ODbL 1.0. Includes OpenStreetMap, Microsoft and Esri data |
| Overture Maps places, December 2026 | Place names, and what each shop sells | [CDLA Permissive 2.0](https://cdla.dev/permissive-2-0/) and the source terms on Overture's attribution page |
| USGS 3D Elevation Program, 2018-19 | Ground, heights, roof shapes, tree crowns, bridges | US public domain |
| USDA NAIP, 2025 | Aerial photo, lawns, roof colors | US public domain |
| NOAA tide predictions and Atlas 14 rainfall | River level, storms | US public domain |
| MarineCadastre ship positions | The line and speed of ships | US public domain |
| City of Savannah tree list, street lights, storm drains and parks, through [SAGIS](https://www.sagis.org) | Downtown only | Marked by the city for public use or download |
| Chatham County pavement outlines, 2008, through SAGIS | Downtown street and lane edges | The layer states no terms |
| Chatham County pavement, building footprints, parcel lines and building facts, and speed limits, through SAGIS | Southside roads, lots, fences, and the age, size and outside walls of houses | The layers state no terms. |
| Chatham County parcel digest 2025, through SAGIS | Downtown street addresses, years built and parcel lines | The layers state no terms. Owner fields were never downloaded |
| [Historic American Buildings Survey](https://www.loc.gov/pictures/collection/hh/), Library of Congress, through the [Digital Library of Georgia](https://dlg.usg.edu) | Names, dates and architects of historic buildings downtown | No known restrictions |
| Chatham County building footprints and year built, through SAGIS | Buildings outside the old map | The layers state no terms |
| [USA Structures](https://gis-fema.hub.arcgis.com/pages/usa-structures) (FEMA, Oak Ridge National Laboratory) | Buildings, their use and height, outside the old map | US public domain |
| [Microsoft US building footprints](https://github.com/microsoft/USBuildingFootprints) | Buildings and heights outside the old map | ODbL 1.0 |
| USGS Annual NLCD land cover, 2025, and NLCD tree canopy, 2021 (US Forest Service) | Marsh, water, pavement and trees outside the old map | US public domain |
| NOAA C-CAP land cover | Marsh and water outside the old map | US public domain |
| [d3-celestial](https://github.com/ofrohn/d3-celestial) star data | Stars and constellation lines | BSD 3-Clause, text below |
| NASA JPL approximate planet positions | Where the planets are | US public domain |
| Natural Earth | The map on the painted Globe | Public domain |

`data/so/`, `data/block.json`, `data/county.bin` and `data/county_net.json` are derived from OpenStreetMap and Overture data and are offered under the ODbL.

### Left out on purpose

The city's address points, historic building outlines with their dates, and bus stops need a data-sharing agreement, and photographs from the 1960s survey cards need permission. None of them are in this repository. Neither are owner names, mailing addresses or sale prices.

What stands in for them:

- Addresses come from OpenStreetMap, Overture and the county's parcel digest.
- Years come from the federal survey or the county digest. For about half the buildings neither has one, so the Years slider uses the middle of the nearest neighbors' years. Those guesses are never shown on a building's card.
- The notes on 57 buildings around Monterey Square were written for this project from facts on the survey cards.
- Story counts come from, or were checked against, laser height.

A private copy can carry the restricted files as `data/extra.json` and `data/survey.json`. The game loads them only when the page sets `globalThis.EXTRA = 1`.

If you look after one of these sources and something here should change, please open an issue.

## Assets

| Source | Used for | Terms |
| --- | --- | --- |
| [three.js](https://threejs.org) 0.180 | Rendering, loaded from jsDelivr | MIT |
| [MakeHuman](http://www.makehumancommunity.org) | Bodies and clothes | CC0 |
| [Poly Haven](https://polyhaven.com) | Surface textures and furniture | CC0 |
| [CMU Graphics Lab Motion Capture Database](http://mocap.cs.cmu.edu) | How people move | Free to use. The data was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217 |
| The New York Public Library | Stereo photograph of the Pulaski Monument | No known restrictions |
| [FlightGear c172p](https://github.com/c172p-team/c172p), [Citation-Bravo](https://github.com/FGMEMBERS/Citation-Bravo) and [CitationX](https://github.com/FGMEMBERS/CitationX) | The two planes, their cockpits and their sounds | GPL 2, for the files in `planes/` only. See [planes/README.md](planes/README.md) |
| [JSBSim](https://github.com/JSBSim-Team/jsbsim) | Measured numbers for how a 172 flies | LGPL 2.1 |
| [Shrikhand](https://github.com/jonpinhorn/shrikhand) and [Overpass](https://github.com/RedHatOfficial/Overpass) | Lettering | SIL Open Font License 1.1, texts in `title/` |

The title art is original. It is drawn over the game's own pictures by `tools/art/title_art.py`.

## Methods

No code was copied for these. The ideas are from:

- Radiance cascades, by Alexander Sannikov, for light at night.
- The simplified shallow water scheme of Bates, Horritt and Fewtrell (2010), used in flood mapping, for moving water.

## d3-celestial license

Copyright (c) 2015, Olaf Frohn. All rights reserved.

Redistribution and use in source and binary forms, with or without modification, are permitted provided that the following conditions are met:

1. Redistributions of source code must retain the above copyright notice, this list of conditions and the following disclaimer.
2. Redistributions in binary form must reproduce the above copyright notice, this list of conditions and the following disclaimer in the documentation and/or other materials provided with the distribution.
3. Neither the name of the copyright holder nor the names of its contributors may be used to endorse or promote products derived from this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
