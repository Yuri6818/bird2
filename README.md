# Nightjar Lagoon - Babylon.js (real 3D)

Open `index.html` in a modern browser (Chrome, Edge, Firefox, Safari). Needs WebGL. Works from a double-click, VS Code Live Server, or any static host (Vercel, Netlify, GitHub Pages): put all the files at the root, no build step.

Files
- index.html, style.css - page and look
- babylon.js - the Babylon.js engine (v9.36, included so it works offline)
- terrain.js - shared ground height (scene, birds and effects all use it)
- sim.js - bird behaviour: flight paths, dives, hunting, rolls, perching
- world.js - sky shader, terrain, lake with reflections, forest, shore, lighting
- birds3d.js - the 3D birds (modelled body, neck, tail, hinged flapping wings)
- audio.js - sound made in the browser (wind, water, calls, generative music)
- main.js - camera, controls, effects, interface

Controls
- ENTER THE LAGOON, then the flock lifts off
- Click a bird, its tag, or the Flock list to follow it; 1-9/0 pick, [ ] or arrows cycle, Esc = back to the wide view
- Drag = look, wheel = zoom, click the lake = drop bait
- C camera (Follow / Orbit / Wide / Director), L labels, T trails, D auto day, M sound+music, P pause, H hide UI
- Panel: Hour, Wind, Glare, Volume, Birds, Photo (saves a PNG), Quality (low / medium / high, reloads)

Quality: High = reflections + shadows + bloom; Medium = lighter; Low = no reflections or shadows. The game also lowers its render resolution by itself if the frame rate drops. Add ?q=low to the address to force a level.
# bird2
