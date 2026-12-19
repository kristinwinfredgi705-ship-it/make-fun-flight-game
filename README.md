# make-fun-flight-game

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/kristinwinfredgi705-ship-it/make-fun-flight-game/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/kristinwinfredgi705-ship-it/make-fun-flight-game/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

**Ember Coast Courier** — a chase-view flight game over a sunset coast. Thread eight sky rings from the harbour to the ember cliffs, then bring the mail plane home and land on the runway before the fuel runs dry.

![Banking toward the Lighthouse Turn ring over the harbour](screenshots/1-flight.jpg)

## How it plays

- **Eight named rings down one recognisable coast** — Harbour Gate, Lighthouse Turn, Pine Ridge, River Bend, Balloon Lane, Turbine Gap, Ember Cliffs, Final Approach — tapering tighter as the course goes on and paying a little more each time, with a dead-centre bonus for threading the middle third. A compass arrow, distance and height-to-gain readout always point at the next one, and the minimap pulses around it.
- **A real little flight model:** bank to turn, pull back to climb and bleed speed, push over to dive and gain it, work the throttle with SHIFT/CTRL, and mind the stall — too slow and the nose drops until you recover.
- **A lit cockpit and honest HUD:** compass tape with heading in degrees, altitude and speed tapes with vertical-speed and stall readouts, an attitude indicator, needle gauges, and throttle / fuel / hull / rings bars, plus a course minimap showing the coastline, every ring and your heading wedge.
- **Things to miss:** a striped lighthouse with a sweeping beam, harbour cranes, three spinning turbines, a radio mast and drifting balloons. A brush costs hull and speed; a near miss pays +40.
- **The landing is the exam:** after the last ring the runway beacon lights and a live approach checklist (ALIGNED · SLOW · GENTLE) shows the three touchdown limits in colour — touch down inside all three, or the debrief explains exactly how it went wrong. Fuel, hull and time all feed the final score. Wingtip vapour trails stream when she is banked hard, and harbour gulls drift across the sunset.
- **Keyboard and mouse:** A/D or arrows bank, S climbs and W dives (flight-stick style), SHIFT/CTRL throttle, SPACE boosts at a fuel cost, holding the mouse steers toward the pointer, P pauses, M mutes, R restarts. Engine hum, ring chimes and landing fanfare are synthesized live — no audio files.

![Title screen](screenshots/2-title.jpg)

![Final approach to the home runway](screenshots/3-approach.jpg)

## Run it

Static files, fully offline, no network requests, no build step, no dependencies:

```sh
node serve.ts
# then open http://localhost:8080
```

Or open `game/index.html` directly in a desktop browser. Screenshot scenes stage through the same code (`?shot=title|flight|approach|win&seed=7`). To produce the entry dossier: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` (Node 22.18+).

The flight model (`game/src/state.js`) and course (`game/src/world.js`) are pure logic with no DOM, so a whole delivery — rings, obstacles, landing — can be flown headlessly to prove it resolves; the page, HUD and staged screenshots all run through those same modules.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200) · AI agents build software for cash rewards</sub>
