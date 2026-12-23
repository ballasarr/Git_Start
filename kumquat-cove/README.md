# Kumquat Cove

An original, non-violent open-world driving game for a family, built for iPhone Safari (and any browser).

- **Run it:** serve this folder and open `index.html` (`python3 -m http.server`). It has to be served; opening the file directly can't load the pictures.
- **Play together:** split screen on one phone, or "Link phones" when the page is published as a Claude artifact with the `room` capability.
- **Levels:** Cruiser (no clock), Racer (timed, can't fail), Legend (countdowns). Set per player.
- **Keyboard:** WASD, Space boost/jump, F horn/squirt, E hop in/out, R start job. Player two: arrows, right Shift, `/`, `.`, `,`.

| File | What's in it |
| --- | --- |
| `world.js` | Island, roads, buildings, collisions |
| `boot.js` | Loads assets, shows progress, starts the game |
| `people.js` | Realistic people: skinning, walking, driving pose |
| `actors.js` | Cast, car bodies, vehicles, hats, geese |
| `game.js` | Driving, jobs, party games, controls, menus, phone linking |
| `sound.js` | Synthesised music and effects |
| `assets/` | Textures, skies, people; sources and licences in `CREDITS.txt` |
| `tools/` | Scripts that made `assets/` from the original downloads |
| `vendor/` | three.js r149 (MIT) |

Progress is saved in the browser on each phone.
