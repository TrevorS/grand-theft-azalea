# The planes

Three packed files, made by the scripts in `tools/planes/`.

| File | What it is | Made from | License |
| --- | --- | --- | --- |
| `prop.bin` | The propeller plane and its cockpit | [FlightGear c172p](https://github.com/c172p-team/c172p), a Cessna 172P, by the c172p team | GPL 2 |
| `jet.bin` | The jet and its cockpit | [Citation-Bravo](https://github.com/FGMEMBERS/Citation-Bravo) for FlightGear, by Syd Adams and others | GPL 2 |
| `snd.bin` | Engine, wind, tire, flap and stall sounds | Recordings in c172p and in [CitationX](https://github.com/FGMEMBERS/CitationX) | GPL 2 |

These files stay under the GPL, not the MIT license the code has. The originals are at the links above, and the scripts are the changes: parts nobody sees were dropped, textures made smaller, the maker's marks and registration removed, and the paint redone in the game's colors. The full text is in `LICENSE` beside this file.

How they fly is worked out in `src/flight.js`:

- **Propeller plane.** Lift, drag, control and propeller tables come from the 172P model in [JSBSim](https://github.com/JSBSim-Team/jsbsim), which took them from wind tunnel and flight test reports. The propeller pulls harder than the real one so you aren't waiting on the runway: 20 percent, or 42 percent with Flying help on.
- **Jet.** Wing area, weight and thrust are the Citation Bravo's. Its stability numbers are the ones published for a small business jet in Jan Roskam's *Airplane Flight Dynamics*.
