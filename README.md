# Grand Theft Azalea: Savannah

![Title screen: the riverfront at sunset, framed by azaleas and Spanish moss](docs/title.jpg)

A drivable, walkable Savannah, Georgia that runs in a browser tab. It covers River Street and the Talmadge Bridge, the squares, Forsyth Park, Truman Parkway, Oglethorpe Mall, the Armstrong campus, Savannah Mall, Sandfly and Isle of Hope. Streets, buildings, trees and hills come from maps, aerial photos and laser surveys.

**Play it:** https://trevors.github.io/grand-theft-azalea/

It is a parody with no violence in it. People step out of the way, and nobody gets carjacked.

## Controls

| Key | Does |
| --- | --- |
| W A S D | Walk or drive |
| Shift | Run |
| Space | Jump, or handbrake |
| Q, E or mouse | Turn the camera |
| F | Get in or out of a parked car |
| Z | Self-driving on or off. On foot, calls your car to you |
| N | GPS: search for somewhere to go |
| M | Map, routes and quick travel |
| V | Change the camera |
| X | Launch or land the drone |
| J | Read about a place, or join in |
| B | City guide: events, rides, photos |
| R, G | Radio (nine stations), horn |
| H | Hide everything on screen |

Self-driving follows the GPS, or cruises if you have not set a place. Steer, brake or press Space to take over, and hold the gas to hurry it. **Sound** opens a mixer for music, cars, city, bugs and birds, and the GPS voice.

With the drone up: W A S D flies, Q and E turn, Space and C go up and down, Shift goes fast, the mouse or arrows aim the camera, the wheel zooms, L follows your car, O orbits, V switches view, P takes a photo, R records a video and K brings it back.

On a phone, use the on-screen stick and buttons. A computer with a graphics card gives the best picture. The game lowers its own quality when frames run slow.

## Run it locally

There is no build step. Serve the folder and open it:

```sh
python3 -m http.server 8000
```

Then go to http://localhost:8000. three.js loads from a CDN, so you need to be online.

## What is where

| Path | Holds |
| --- | --- |
| `src/app.js` | Start-up, the main loop, the interface |
| `src/world.js`, `src/rt.js`, `src/post.js` | Materials, traced light, film look |
| `src/city.js`, `src/signals.js` | Street network, traffic, driving physics, collisions |
| `src/auto.js` | Self-driving: the line, the speeds, and who goes first |
| `src/wreck.js` | Dents, broken lamps, shaken trees and people tumbling |
| `src/lively.js`, `src/talk.js` | Street life: pairs and groups, errands, parking, porches and yard work, onlookers, and what people say |
| `src/title.js` | Title film and the places you can start |
| `src/south.js` | Everything south of the Victorian District, streamed in 1,024 m tiles |
| `src/pave.js`, `src/homes.js`, `src/kinds.js` | Southside road surfaces, houses and shops |
| `src/spots.js`, `src/mall.js` | Places built by hand: Jalapeños, Jenkins, the Isle of Hope marina, and Oglethorpe Mall inside and out |
| `src/drone.js` | The drone, photos and video |
| `src/music.js`, `src/sound.js` | Nineteen original songs, played by a small synthesizer band, and every other sound |
| `src/gps.js` | Routing, turn-by-turn directions and the voice |
| `src/cars.js`, `src/cast.js`, `src/people.js` | Car bodies, people and how they move |
| `src/arch.js`, `src/church.js`, `src/river.js`, `src/park.js` | Houses, churches, riverfront and bridge, Forsyth Park |
| `data/` | Map data, ready for the game |
| `tools/south/` | The scripts that made `data/so` from public downloads |
| `tools/test/smoke.py` | Loads the game in headless Chrome and checks nothing broke |

The scripts for the downtown data are not here. They grew over many passes and read some city records that can't be shared.

## Licenses

The code is MIT. Data and assets have their own terms, listed in [CREDITS.md](CREDITS.md). The street data comes from OpenStreetMap, under the Open Database License.
