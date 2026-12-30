# Grand Theft Azalea: Savannah

![Title screen: a wedding by the Forsyth fountain at sunset, with a hurricane coming](docs/title.jpg)

Savannah, Georgia and the rest of Chatham County, in a browser tab. You can walk it, drive it, fly over it or let the car do the work. The map runs from River Street and the squares to the Southside, Sandfly and Isle of Hope, and out to Tybee Island, Pooler, the port and the airport. Streets, buildings, trees and hills come from maps, aerial photos and laser surveys.

There is a story, too. Your cousin Magnolia is getting married in Forsyth Park on Saturday, and Hurricane Magnolia is due the same day. It has seven chapters. Start it from the title screen or from the Weather app on your phone.

**Play it:** https://trevors.github.io/grand-theft-azalea/

**Weather does things here.** Rain runs down the gutters and pools in the low spots. The surge comes up River Street, bends around the buildings and floats the parked cars. In a gale, trees come down, power poles take their wires with them, and roofs lose shingles. You can also knock over a small tree or a lamp post with your car.

It is a parody with no violence in it. People step out of the way, and nobody gets carjacked.

## Controls

| Key | Does |
| --- | --- |
| W A S D | Walk or drive |
| Shift | Run |
| Space | Jump, or handbrake |
| Q, E or mouse | Turn the camera |
| F | Get in or out of a car, open a door, or do what the button on screen says |
| Z | Self-driving on or off. On foot, calls your car to you |
| N | GPS: search for somewhere to go |
| K | Skip ahead: jump to the place on your GPS and move the clock on |
| I | Phone |
| M | Map, routes and quick travel |
| V | Change the camera |
| X | Launch or land the drone |
| 1 | Take out the sweet tea, or put it away. Hold the mouse button to squirt |
| J | Read about a place, or join in |
| Esc | Pause: map, city guide, light and weather, sound, controls |
| B | City guide: events and photos |
| R, G | Radio (eleven stations), horn |
| H | Hide everything on screen |

Self-driving follows the GPS, or cruises if you have not set a place. Steer, brake or press Space to take over, and hold the gas to hurry it. **Sound** opens a mixer for music, cars, city, bugs and birds, and the GPS voice.

The phone has apps for picking up passengers or getting a ride (Goober), renting a place to sleep (Y'allBnB), planes, maps, messages, radio, photos, horoscopes, the night sky and the weather. Clawd, the crab, takes typed requests.

**Sweet tea** is a squirt gun with a mason jar on top. People cover their faces and tell you what they think of it. The jar fills itself back up.

**Your face** (on the pause screen, or in the phone menu) puts a photo of you on the player. Take one or pick one, then drag three circles onto the eyes and mouth. The photo stays in your browser and isn't uploaded.

**Look**, under Light and weather, is the finish on the picture: Console, Comic or Plain.

**Planes** are at the airport. **Fly a plane** on the title or pause screen puts you in one on the runway. There are two: a four-seat propeller plane built from a Cessna 172, which lifts off at about 58 knots, and a small jet built from a Citation Bravo, which lifts off at about 110.

| Key | In a plane |
| --- | --- |
| W, S | More or less power |
| Arrows | Climb, descend and bank |
| Q, E | Turn the nose |
| Space | Brakes |
| V | Behind the plane, in the seat, or out on the wing |
| L | Flaps |
| C | Wheels up or down (jet) |
| Y | Flying help on or off |
| F | Get out |

**Flying help** starts on. It holds the bank and climb you ask for, works the flaps and wheels, and stops you stalling. Turn it off and the plane does what the numbers say: it stalls, swings on takeoff and needs trimming. Walls, trees, water and hard landings break things either way. Clouds are solid enough to fly into, and some have rain under them.

With the drone up, you hang from it. W A S D flies, Q and E turn, Space and C go up and down, Shift goes fast, the mouse or arrows aim the camera, the wheel zooms, L follows your car, O orbits, V switches view, P takes a photo, R records a video and K brings it back.

### On a phone

The bottom left corner is a stick on foot and a steering wheel in the car. Tap the middle of the wheel for the horn. The bottom right has the pedals or buttons for whatever you are doing. Dragging anywhere else looks around, and two fingers zoom. The pink X at the top right closes whatever is open. The small button above the wheel turns on tilt. Menu, then Controls, has the rest:

| Setting | Does |
| --- | --- |
| Tilt to drive and fly | Turn the phone like a wheel. Safari asks to use motion the first time, so tap Allow. In a plane, tilt to bank and bring the top edge toward you to climb. However you hold it on the runway is level |
| Look by moving the phone | Turn the phone to look around, on foot or with the drone |
| Shake for car or radio | On foot, calls your car. Driving, changes the station |
| Rumble | Crashes, curbs, brick, thunder and landings. Vibration on Android, a low hum from the speaker on an iPhone |
| Steering, gas pedal, buttons, look speed | Arrows instead of the wheel, automatic gas, left-handed, slower or faster |

To keep it on your Home Screen, open it in Safari, tap Share, then Add to Home Screen. In Chrome, use Install app. It then opens full screen, and once you have played a part of town it works there without a connection.

A controller works too, and rumbles on a computer or an Android phone.

A computer with a graphics card gives the best picture. The game draws the scene at a size your machine can keep up with, sharpens it over several frames, and changes that size by itself when frames run slow.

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
| `src/look.js` | The colours everything uses |
| `src/touch.js`, `src/feel.js` | Touch controls, tilt, shake, and rumble |
| `src/lean.js`, `m/` | The smaller version for phones: half-size pictures and trees grown ahead of time |
| `sw.js`, `manifest.webmanifest`, `icons/` | Home Screen app and offline play |
| `src/world.js`, `src/rt.js`, `src/post.js` | Materials, traced light, film look |
| `src/city.js`, `src/signals.js` | Street network, traffic, driving physics, collisions |
| `src/auto.js` | Self-driving: the line, the speeds, and who goes first |
| `src/flow.js` | Moving water: the shallow water equations, solved on the graphics card over the 384 m around you |
| `src/glow.js` | Night light: every lamp, headlight and lit window, spread by radiance cascades |
| `src/fell.js` | Falling trees and poles, roof debris, sparks, and things that float |
| `src/wreck.js` | Dents, broken lamps, shaken trees and people tumbling |
| `src/lively.js`, `src/talk.js` | Street life: pairs and groups, errands, parking, porches and yard work, onlookers, and what people say |
| `src/storm.js` | The story, the hurricane, the surge and the wedding |
| `src/county.js` | The rest of Chatham County: ground, 185,000 buildings, roads and trees |
| `src/parkway.js` | Guardrail, exit signs and mile posts on the parkways and interstates |
| `src/sights.js` | Tybee light and pier, Fort Pulaski, the port and the airport |
| `src/planes.js`, `src/hangar.js` | The planes, their cockpits and gauges, and loading the models |
| `src/flight.js` | How they fly, land and break |
| `src/plumes.js`, `src/planesnd.js` | Propeller blur, jet fans, exhaust, heat haze and trails, and the sound |
| `src/touch.js`, `src/knobs.js` | Phone controls, and the wheel, pedals and jar drawn for them |
| `src/tea.js`, `src/face.js` | The squirt gun, and your face on the player |
| `src/phone.js`, `src/trips.js` | The phone, and passengers |
| `src/stars.js` | Real stars, planets and moon |
| `src/dj.js` | Radio hosts |
| `src/title.js` | Title film and the places you can start |
| `src/south.js` | Everything south of the Victorian District, streamed in 1,024 m tiles |
| `src/pave.js`, `src/homes.js`, `src/kinds.js` | Southside road surfaces, houses and shops |
| `src/spots.js`, `src/mall.js` | Places built by hand: Jalapeños, Jenkins, the Isle of Hope marina, and Oglethorpe Mall inside and out |
| `src/drone.js` | The drone, photos and video |
| `src/music.js`, `src/sound.js` | Thirty-two original songs, played by a small synthesizer band, and every other sound |
| `src/gps.js` | Routing, turn-by-turn directions and the voice |
| `src/cars.js`, `src/cast.js`, `src/people.js` | Car bodies, people and how they move |
| `src/arch.js`, `src/church.js`, `src/river.js`, `src/park.js` | Houses, churches, riverfront and bridge, Forsyth Park |
| `data/` | Map data, ready for the game |
| `data/county.*`, `data/stars.json` | The wider county and the star catalog |
| `planes/`, `tools/planes/` | Plane models and sounds with [their own license](planes/README.md), and the scripts that packed them |
| `tools/downtown/` | How `data/block.json` got its addresses, names, years and parcel lines |
| `tools/ground/` | `lots.py` lays out the grass strips, sidewalks and yards on each downtown block |
| `tools/south/` | The scripts that made `data/so` from public downloads |
| `tools/phone/` | `grow.py` remakes `m/`. Run `stamp.py` after changing any map, picture or model, so installed copies fetch it |
| `tools/test/smoke.py` | Loads the game in headless Chrome and checks nothing broke |

## How the big effects work

- **Water.** A grid of 512 by 512 cells follows you. Each cell knows the ground height from the laser survey and whether a wall stands there. Every step works out how much water crosses each edge, so water speeds up in narrow streets and slows on open ground. The surge level, the river and the rain feed it, and cars push it.
- **Light.** The street around you is drawn as a small plan of lights and obstacles. Short rays packed close together and long rays spread apart carry light across it, so a headlight throws a shadow behind a parked car. The cost stays the same however many lights there are. The method is Alexander Sannikov's [radiance cascades](https://github.com/Raikiri/RadianceCascadesPaper).
- **The hurricane.** One shape in the sky, with an eye, a wall and spiral bands, turning around its own centre. The eye is about a mile across, so it is much smaller than a real one.
- **Clouds.** From a plane, the clouds are a real volume. For each spot on screen the graphics card walks out through the sky and adds up how much cloud and rain is in the way and how much sun gets through. The same shapes decide when you are inside one.
- **Falling trees.** Every branch and leaf knows which tree it belongs to, and the graphics card tips the whole tree at once.

The water and light need WebGL 2 with float textures. Where those are missing, the game uses a flat flood.

The scripts for the downtown and county data are not here. They grew over many passes and read some city records that can't be shared.

## Licenses

The code is MIT. The plane models and sounds in `planes/` are GPL 2. Data and assets have their own terms, listed in [CREDITS.md](CREDITS.md). The street data comes from OpenStreetMap, under the Open Database License.
