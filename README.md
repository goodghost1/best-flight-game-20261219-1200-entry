# FOLDLINE POST: fold 3 wing shapes, ride 5 wind currents, thread 45 rings, deliver 30 letters across 3 courses before dusk, combo x5, 9 stamps

[![make.fun](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/goodghost1/best-flight-game-20261219-1200-entry/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/goodghost1/best-flight-game-20261219-1200-entry/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)

You are Foldline Seven, a giant paper plane flying the evening post over
rice terraces, a river, a lighthouse coast and a storm ridge. Your wings
**fold into 3 shapes in flight** — **1 DART** (narrow, fast, stalls at
54kt), **2 GLIDER** (wide, climbs in thermals, stalls at 38kt) and
**3 LOOP** (curled tips, turns inside a ring, recovers stalls) — and the
wind is **visible**: **5 named currents** stream across the sky as coloured
ribbons (gold terrace, teal sea breeze, rose thermal, violet storm shear,
white ridge lift). Ride one for lift, speed and combo time; ride it in its
synergy fold and it pays half again.

Across **3 courses** (Terrace Dawn, Coastal Post, Last Light Storm) you
thread **45 target rings** and deliver **30 letters**: gold letter rings
take the parcel slung under your keel (fragile ones hate hard banking,
urgent ones pay for beating the clock, heavy ones drag until delivered),
teal speed gates want a dart dive over their printed knots, violet fold
gates only pay full points in their named fold, and rose thermal rings
refill your lift reserve. Consecutive rings stack a **combo to x5** that a
miss snaps. Paper is your airframe: rain cells soften it, gust fronts
(visible as a curtain of streaks and leaves, with a warning lamp) wrench it, ring edges crease one wing
and bias your roll, sun patches and two green refold pads per course (skim one low and slow)
iron the creases out. Flapping spends stamina and lift; pitching trades
speed for height; the dusk clock is always running. Finish by landing on
the lit **strip 07** — under 72kt, centred and with paper over 70% for an
S grade — with **7 post goals** checked per course and
**9 collectible stamps** (Gold Rider, Letter Streak, Storm Shear, Gentle
Hands, Before Dusk…) across the whole route. Radio calls from Sari the
postmistress and Bimo at the lighthouse talk you home, rival post plane
Kirana flies the same route in the sky and on the chart (beat her ring
count for a bonus), a glide-slope and localizer plate lights up on final approach,
and a counter strip tracks rings, letters, goals and the rival.

The chase view keeps the aircraft in frame over recognisable terrain —
patchwork fields, terrace steps, river, villages, windmills, boats, a
rotating lighthouse beam and the post office at the strip — with lit
instruments throughout: altitude, speed and heading tapes, artificial
horizon, vario, fold selector, paper integrity, lift reserve, wind,
active warning lamps, a goals strip and a live mini course chart, all hugging
the frame edges so the flight view owns the screen. A nose camera
(C) puts you on the spine. Title, briefing, delivery report, crash
report, pause and help screens complete the loop, with synthesised wind,
flap, fold-rustle and chime audio — no files, no network.

## Play

Static files, no network, keyboard and mouse. Serve the folder and open
the game:

```
node serve.ts        # then open http://localhost:8080
```

Arrows/WASD bank and pitch (or hold the mouse / touch to steer,
two-finger tap cycles the fold), 1/2/3 fold,
Space flap, Shift dive, Q/E rudder, C camera, P pause, M mute, H help,
Enter launch/next, R refly, Esc title. Screenshot staging lives at
`?shot=cover|coastal|storm|approach|title|landed|loss` and `?shot=autotest` flies course 1
start to finish with the autopilot.

## Layout

- `game/js/config-courses.js` — 3 folds, 5 currents, 3 courses, 7 goals, 9 stamps
- `game/js/state-flight.js` — flight model, rings, currents, weather, damage, landing
- `game/js/world-projection.js` — chase-camera projection shared by renderers
- `game/js/render-sky-terrain.js` — sky, volcano, terraces, sea, villages, strip 07
- `game/js/render-currents-rings.js` — wind ribbons, target rings, patches, trail
- `game/js/render-paper-plane.js` — faceted fold-morphing paper plane and parcel
- `game/js/render-hud-instruments.js` — edge-hugging lit tapes, compass, fold chips, mini chart, radio, lamps
- `game/js/render-screens.js` — title diagram, briefing, delivery/crash reports, help
- `game/js/input-controls.js` — keyboard and mouse steering
- `game/js/audio-post.js` — synthesised wind, flap, fold and chime audio
- `game/js/autopilot-shots.js` — autopilot policy and fixed-seed screenshot staging
- `game/js/rng.js` — deterministic course layout and screenshot seeds
- `game/js/main.js` — fixed-step loop, layered rendering, screen flow
- `serve.ts` — tiny local static server for playing from the repo
- `main.ts` — hands game/ and screenshots/ in with the dossier
