# Kumquat Cove

An original, non-violent open-world driving game for a family, built for iPhone Safari (and any browser).

- **Run it:** serve this folder and open `index.html` (`python3 -m http.server`), or open the file directly on a computer.
- **Play together:** split screen on one phone, or "Link phones" when the page is published as a Claude artifact with the `room` capability.
- **Levels:** Cruiser (no clock), Racer (timed, can't fail), Legend (countdowns). Set per player.
- **Keyboard:** WASD, Space boost/jump, F horn/squirt, E hop in/out, R start job. Player two: arrows, right Shift, `/`, `.`, `,`.

| File | What's in it |
| --- | --- |
| `world.js` | Island, roads, buildings, collisions |
| `actors.js` | Animals, vehicles, hats, geese |
| `game.js` | Driving, jobs, party games, controls, menus, phone linking |
| `sound.js` | Synthesised music and effects |
| `vendor/` | three.js r149 (MIT) |

Progress is saved in the browser on each phone.
