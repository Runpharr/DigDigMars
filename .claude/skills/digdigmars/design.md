# DigDigMars design notes

> DRAFT. These are starting assumptions, not final decisions. Run `/grill-with-docs` to work through them, and update this file as decisions are made.

## Core loop

1. Dig down through Martian rock with a drill.
2. Collect ore and artifacts, while managing fuel/energy and cargo space.
3. Return to the surface base to sell ore and refuel.
4. Buy upgrades (drill speed, fuel tank, cargo, hull, jets) so you can dig deeper.
5. Repeat, reaching harder layers that hold more valuable finds.

## Decisions (2026-12-01)

Terms follow [GLOSSARY.md](../../../GLOSSARY.md); where this file says "ore" or "drill", read Gem and CyberRig.

- **Controls:** ~~virtual joystick~~ an 8-way D-pad in the bottom-left (changed 2026-12-02: the joystick needed a slide before it moved, which felt laggy). A press counts instantly at full strength; pressing between two arms gives the diagonal, so ▲ + ◀ thrusts and steers with one thumb. Down, left and right drill that way; up flies on thrust (the CyberRig never drills up). Desktop maps arrows/WASD to the same actions. (2026-12-03 playtest fixes: two thumbs work, so hold ▲ with one and tap ◀/▶ with the other, their directions add up; straight arms now cover 60° each and diagonals 30°, so a thumb drifting while holding ▲ doesn't start sideways movement; sideways speed is 175 px/s, down from 230, and eases in over about 0.2 s so a quick tap is a nudge.)
- **Corner assist** (2026-12-03): thrusting up just off-centre under a Shaft would catch the rig's edge on the rim. When the opening above is clear but the rig's edge would hit rock beside it, the rig slides into line with the opening (240 px/s), like slightly rounded corners. While steering sideways it only does this once the rig has bumped its head.
- **Darkness** (2026-12-03 fix): the shadow is a half-resolution screen-sized texture shown at double size and centred on the CyberRig every frame, so it always reaches the screen's bottom edge (it used to stop 120 px short) and the circle of light stays on the rig when the camera lags.
- **Run length:** an early Run lasts about 2–5 minutes from leaving the Surface to getting back. Fuel Upgrades let later Runs go deeper and longer.
- **Gems:** 6 types, each worth more than the one before. They are named here as placeholders: Rust Quartz, Dust Opal, Ice Sapphire, Iron Garnet, Magma Ruby, Core Diamond (Ice Sapphire comes before Iron Garnet so each layer's main Gem matches its layer). Each layer has its own main Gem; the ancient core holds both Magma Ruby and the rarest, Core Diamond.
- **Layers:** 5 layers, regolith → basalt → ice → iron-rich rock → ancient core. Each is harder to drill and burns more Fuel than the one above it. The ancient core goes on forever, so the game is mostly endless.

## MVP choices (2026-12-02, made while building; change freely)

- **Landing pad:** the Surface Depot sits on the first 3 columns. That pad can't be drilled, so the Emergency Recall always lands on solid ground.
- **The Depot panel** opens by itself when the CyberRig lands back at the Surface. Sell, Refuel, Repair and Upgrades are all on it. When it opens by itself, DIG! stays greyed out for 1 second so a thumb still on the D-pad can't close it by accident (playtest fix, 2026-12-02).
- **The Boss's free Fuel:** if the Astronaut is broke and below 30 Fuel, refuelling tops up to 30 for free, so the game can never get stuck.
- **Emergency Recall** never takes HypeCoin below 0.
- **Shaft persistence:** every dug tile is saved, so the Shaft is still there on the next Run (until Earthquakes exist).
- **Caves:** small open pockets from 10 m down, for variety (reshaped in round 2, below).
- **Hard landings:** falling faster than 520 px/s damages the Hull.

## Round 2 decisions (2026-12-02, from playtest feedback)

- **Boulders** are the first hazard: granite lumps that can't be drilled. None above 50 m; about 1 in 120 tiles at 50 m, rising by 0.04% per metre to a cap of 1 in 10. About a third of them come in small 2×2 clumps. No Gems inside. Pushing into one sparks and rattles, with a warning at most every 4 seconds.
- **Ground looks like one mass, not blocks:** rock texture wraps seamlessly across tiles; each rock variant has its own interior pattern blended into a shared edge band, so there's no visible grid or repeat. Every layer has its own look: speckled regolith, banded basalt, cracked ice, red-veined iron rock, and dark Ancient Core with glowing magma veins.
- **Carved tunnels:** dug tiles and caves get a jagged rock lip and soft shadow on every side that touches rock, recalculated as you dig. Layer boundaries are jagged instead of straight lines.
- **Caves** are now irregular blobs from smooth noise (about 5% of tiles from 10 m down) instead of 2×2 squares. This reshapes caves in existing saves; dug tiles stay dug.
- **Darkness:** the dig darkens from 4 m down to 88% at about 130 m, leaving a lit circle around the CyberRig.
- **The CyberRig changes with Upgrades** (art in `src/art/rigArt.ts`; redrawn 2026-12-03 with metal shading, a glass cockpit with the helmeted Astronaut, a headlight, a drill collar and fluted bit):
  - Drill Speed: the bit goes steel → bronze → gold → diamond (glows) → plasma (glows), getting longer with more grooves.
  - Fuel Tank: red side tanks, 1 small pair → bigger pair → a second pair below → glowing gauges.
  - Cargo Hold: the hopper on top gets wider and taller, with a yellow rim and Gem glints in bigger holds.
  - Hull: white → riveted grey → orange armour → titanium with blue trim → black and gold.
  - Jets: thruster pods on the upper corners, small → bigger → orange-striped → glowing blue nozzles.
  - The Depot panel shows your current CyberRig, so you see the change the moment you buy.
- **Surface:** distant hills, a pale sun and two moons in the sky.

## Escape Bore (2026-12-02, built from GLOSSARY.md)

- **Unlock:** the Depot sells it only once you've been 100 m deep; before that its row says "Reach 100 m to unlock" (playtest change, 2026-12-02).
- **Buying:** 1,250 HypeCoin (was 300, then 2,000; changed 2026-12-03) at the Depot, in its own row under the Upgrades. Only one can be carried; the row says LOADED while you have it. It's kept in the save.
- **Firing:** a purple BORE button shows underground while carrying one (where DEPOT sits at the Surface). Tap once to arm it (it says FIRE! for 2 seconds), then tap again to fire, so a stray tap can't waste it. Keyboard: B twice.
- **Effect** (animated since 2026-12-03): a shake and a flash, then you watch the CyberRig bore straight up its column (0.9–4.5 s depending on depth; the camera keeps up, rock dust in the layer's colour, a grinding roar), carving the new Shaft as it goes through everything: rock, Boulders, Rubble and Water Pockets. It pops out at the Surface and hops onto the Depot's pad, with all its Gems, Fuel and Hull untouched, and the Depot opens as on any landing. Gems in its path are destroyed.
  - It always reaches the Surface now (ESCAPE_BORE_RISE is the whole world's depth). The older capped behaviour below is still in the code: set ESCAPE_BORE_RISE back to 500 to bring it back.
  - With a capped rise, deeper bores stop that far up and also drills one tile left and right there, landing the CyberRig in a side pocket with rock under it, so it doesn't fall back down the new Shaft. From there the Astronaut drills back across to their old tunnel to get out. If neither pocket has rock under it (a cave), it stops a little lower where one does (playtest change, 2026-12-02; this replaced a rock plug).
- **The new Shaft** it leaves stays dug, all the way down, so it's a quick way back down next Run.

## The Boss and lifetime value mined (2026-12-02)

- **Look:** a generic smug billionaire in a fishbowl space helmet, shades, swoopy hair and a black jacket with a gold badge, plus a tall stainless-steel rocket (rounded nose, two small forward flaps, two big aft flaps, three engines, a darker tiled side and a small gold "B" badge; redrawn 2026-12-03, was silver with red fins) (art in `src/art/bossArt.ts`). No real person's or company's name or likeness.
- **At the Surface:** his rocket is parked on the right of the Surface (column 12) with the Boss waving beside it. When the CyberRig goes underground he hops in and blasts off. When it gets back, his rocket lands (about 1 second), then the Depot opens. After an Emergency Recall he's already there (the fade hides the landing).
- **He talks** from a speech bubble at the top of the Depot panel (lines in `src/systems/boss.ts`, picked at random from a few per moment): a welcome on your first visit, bragging about a new depth record (10 m or deeper), reacting to your haul or an empty hold, charging you for a rescue, the Escape Bore, selling, Upgrades, and buying a Bore.
- **Lifetime value mined:** the HypeCoin value of every Gem ever dug into the cargo hold (including Gems later lost to an Emergency Recall; not Gems lost to a full hold). Shown on the Depot panel ("Mined … HC") and the title screen. Saves from before this start at 0.

## Sound (2026-12-02)

- **No audio files:** every sound and the music are synthesized with Web Audio in `src/audio/sfx.ts`, on Phaser's own audio context (so Phaser unlocks it on the first tap on iPhone and pauses it when the tab is hidden).
- **Effects:** drill grinding (lower and rougher in harder rock), thruster roar, Gem chimes (rarer Gems ring higher; Magma Ruby and Core Diamond add a third note), cargo-full buzz, Boulder clank, hard-landing crunch, clang and two-beep damage alarm (kept above 300 Hz so phone speakers play it), low-Fuel beeps, Emergency Recall alarm, Escape Bore arm beep and blast, the Boss's rocket whoosh, button clicks, a coin jingle when selling, a rising arpeggio for Upgrades and the Escape Bore, and the Boss "talking" in blips.
- **Music:** a slow, spacey loop in A minor pentatonic (the same key as the Gem chimes): a soft pad, a bass note and sparse random plucks. It gets more muffled the deeper you dig.
- **Sound button** on the HUD (top-right): ♪ ON (music and effects) → SFX (effects only) → MUTE. Remembered in `digdigmars.settings`, separate from the save.

## Milestones and Missions (2026-12-02)

- **Goals screen:** a purple GOALS button beside DIG! on the Depot panel opens it. It says "GOALS / N ready!" when Mission rewards are waiting.
- **Milestones** (18, in `src/systems/milestones.ts`) are permanent and pay HypeCoin once, the moment they're reached, anywhere: depths (25, 60, 100, 110, 180, 300, 500, 1000 m), Gems dug up (first, 100), first Water Pocket burst, first Earthquake, first Magma Ruby and Core Diamond, and Lifetime Mined (1k, 10k, 50k, 250k HC). Century (100 m) is the Escape Bore unlock. Rewards run 25–4000 HC. Saves from before this get paid for Milestones they'd already reached when the game loads.
- **Missions** (in `src/systems/missions.ts`) come from the Boss: 3 daily (new at local midnight) and 1 weekly (new every Monday, about 4× bigger). Kinds: dig up N Gems, dig up N of one Gem (only Gems from layers you've reached), reach a depth you've already been to, sell N HC of Gems, drill N tiles, bring home an N HC haul. Targets and rewards grow with your deepest dive. The same day on the same Drill Site always gives the same Missions.
- **Claiming:** finished Missions show a green CLAIM button on the Goals screen; the Boss comments when you claim. Alerts (toast and sound) pop up the moment a Milestone is reached or a Mission is finished, even underground. The Boss announces new Missions when you open the Depot on a new day.

## Water Pockets and Floods (2026-12-02, built from GLOSSARY.md)

- **Water Pockets** (in `src/systems/terrain.ts`) are blobs of tiles from 30 m down, made by smooth noise (about 3% of tiles; usually around 3 tiles, sometimes over 10; capped at 40 per burst). They look like rock with a subtle damp sheen: darker, cooler, with a few glints. The rock touching a pocket holds the layer's rarest Gem 30% of the time (Basalt Ice Sapphire, Ice Iron Garnet, Iron Magma Ruby, Core Diamond).
- **Bursting:** drilling into any pocket tile, or blasting through one with the Escape Bore, opens the whole pocket. Its tiles become open space and their water (one tile each) is released.
- **Where water goes** (in `src/systems/flood.ts`): whole tiles. From where it starts, water reaches every open tile it can get to without climbing and fills the deepest first; each filled tile lets it climb one step. So it fills the lowest part of the Shaft, spreads across floors, runs down side tunnels into deeper holes, and spills from one basin into the next. Drilling into the top of a pocket leaves it full; drilling in at its bottom drains it into your Shaft. Drilling away a Flood's floor or wall lets it flow again. Water that would reach the sky is lost.
- **In a Flood** the CyberRig moves at 55% sideways, rises at most 230 (dry: 380), sinks at most 170 (so no hard landings), has 60% of gravity held up, and thrusting and drilling burn 1.75× Fuel. Bubbles and splash sounds mark going in and out.
- **Floods stay** in the save until pumped. The Depot's blue PUMP button clears every Flood for 3 HC per tile (all or nothing). Fuel and Repair now share one row to make room.
- An Earthquake also clears every Flood below the Shaft Supports.

## Earthquakes, Rubble and Shaft Supports (2026-12-03, spec in docs/superpowers/specs/2026-12-02-earthquakes-design.md)

- **Countdown** (in `src/systems/quake.ts`): counted in Runs, not real time. A Run ends every time the CyberRig reaches the Surface (landing, Escape Bore home, or Emergency Recall). The first Earthquake comes after 10 Runs, then every 6–10 Runs (random). From 2 Runs ahead, a toast and the Boss warn on landing (unless the Boss is bragging about a depth record), and the Depot always shows "Earthquake in N Runs" beside UPGRADES.
- **The Earthquake** hits as you arrive at the Surface: a long shake, a rumble, toasts, and a Boss line. Each dug tile below the Supports becomes Rubble 85% of the time; the rest stay open. Every Flood below the Supports is removed; Floods inside the braced section stay. Natural caves never fill.
- **Rubble** looks like loose chunky blocks of the layer's rock. It is solid, half the layer's hardness (half the drill time and Fuel), and holds Gems from the layer's normal table, rolled anew after every Earthquake. A burst Water Pocket that turns to Rubble never bursts again.
- **Shaft Supports:** the Depot's BRACE button (beside PUMP) braces the next 20 m from the Surface down: 0–20 m costs 100 HC, 20–40 m 200, 40–60 m 300, and so on. A section can only be bought once you've been below its top. Every dug tile above the braced depth survives Earthquakes and shows steel struts with hazard stripes.
- **Aftershock** (+100 HC) is a new Milestone for living through your first Earthquake (18 Milestones now).

## World

- Tile-based terrain, generated from a seed, in horizontal layers that get harder with depth.
- Layer start depths: Regolith 0 m, Basalt 25 m, Ice 60 m, Iron-rich Rock 110 m, Ancient Core 180 m.

## Open questions

- Win condition beyond endless digging?
- Hazards: lava pockets, cave-ins, dust storms? (Water Pockets are in.)
- Monetization (none / ads / one-time purchase)?
- Art style (pixel art or vector)?

## Tuning (mirror of src/config.ts)

| Constant | Value | Notes |
|---|---|---|
| TILE_SIZE | 64 px | at 720×1280 base; the world is 15 tiles wide |
| Starting Fuel / Hull / Cargo | 100 / 100 / 10 | Upgrade levels in `UPGRADES` |
| BASE_DRILL_MS | 330 | per point of hardness (Regolith 1 … Ancient Core 6) |
| FUEL_PER_HARDNESS | 0.5 | Fuel per drilled tile × hardness |
| THRUST_FUEL_PER_SEC | 3 | +4% per unit of Cargo Weight |
| FUEL_PRICE / REPAIR_PRICE | 0.6 / 1 | HypeCoin per unit |
| RESCUE_FEE / BROKEN_HULL_REPAIR_BILL | 60 / 120 | Emergency Recall |
| Gem values | 15, 35, 80, 180, 400, 1000 | weights 1, 1, 2, 2, 3, 3 |
| Upgrades | 50 levels each (UPGRADE_LEVELS) | stats on a smooth curve: Drill 1→6x, Fuel 100→1500, Cargo 10→120, Hull 100→1500, Jets 380→900; prices start 120–150 and grow 15% a level (top level about 123k HC). The rig art has 5 looks: one at the first buy, then a new one every 12 levels. |
| Jets (top climb speed) | 380, 460, 560, 680, 820 px/s | thrust scales with it (THRUST_ACCEL at BASE_RISE_SPEED 380); Fuel per second is unchanged, so faster climbs cost less Fuel per metre. Floods still cap the climb at FLOOD_MAX_RISE. |
| WATER_START_DEPTH / WATER_THRESHOLD | 30 m / 0.88 | about 3% of tiles below 30 m are Water Pocket |
| WATER_POCKET_MAX / RIM_GEM_CHANCE | 40 / 0.3 | |
| FLOOD_MOVE_FACTOR / FLOOD_FUEL_FACTOR | 0.55 / 1.75 | |
| FLOOD_MAX_FALL / FLOOD_MAX_RISE / FLOOD_BUOYANCY | 170 / 230 / 0.6 | |
| PUMP_PRICE | 3 | HypeCoin per Flood tile |
| MOVE_SPEED / SIDE_ACCEL / SIDE_DECEL | 175 / 900 / 2000 | sideways px/s and px/s² |
| CORNER_ASSIST_SPEED | 240 | px/s |
| ESCAPE_BORE_PRICE / ESCAPE_BORE_RISE | 1250 / MAX_DEPTH | always reaches the Surface |
| QUAKE_MIN_RUNS / QUAKE_MAX_RUNS / QUAKE_WARN_RUNS | 6 / 10 / 2 | Runs between Earthquakes; the first is after 10 |
| QUAKE_FILL_CHANCE / RUBBLE_HARDNESS | 0.85 / 0.5 | |
| BRACE_STEP / BRACE_PRICE | 20 m / 100 | section k costs BRACE_PRICE × (k + 1) |

## Look, feel and sound pass (2026-12-03, playtest)

- Buttons are rounded with a soft shadow and sheen, in a bold system sans-serif (UI_FONT) instead of Arial Black; disabled ones fade instead of turning grey.
- The Depot holds only selling and services (Sell, Refuel, Repair, Pump, Brace, the Earthquake countdown) plus UPGRADES, GOALS and DIG!. The five Upgrades and the Escape Bore live on their own UPGRADES page with a BACK button.
- Sound: the drill is a soft low rumble with a gentle chunky pulse that carries over back-to-back tiles (it used to buzz and restart every tile). Square and saw waves are now triangle, and all effects pass through a 4.2 kHz roll-off and a compressor.

## Sharper rendering (2026-12-03)

- The canvas is drawn at RENDER_SCALE (2) times the 720x1280 layout, and every camera zooms by 2 (menus and UI with a top-left origin, the game camera centred so follow and bounds work as before). Layout coordinates are unchanged everywhere.
- Text renders at 2x (a one-line wrap of the text factory in main.ts). The CyberRig, Boss, portrait and rocket textures are drawn at 2x and shown at half scale; the D-pad converts touches with the camera.
- The darkness is now a world object on the CyberRig instead of a screen overlay.
- The terrain tileset is drawn at 2x too: the tilemap uses 128 px tiles on layers scaled by 1/2, so a tile still covers 64 world pixels and all tile lookups are unchanged. Vector parts (Gems, pebbles, cracks, Rubble, water, struts) draw sharp at 2x; the smooth noise rock is computed at 64 px and scaled up.

## Cave-ins (2026-12-03, built from GLOSSARY.md)

- Rules in `src/systems/caveIn.ts`. During a Run, from 40 m down, a cave-in can start: the chance per second grows 0.006% per m below 40 m (about one every 4-5 minutes at 100 m, every 2 minutes near 200 m; at most 1% a second), with at least 45 s between them.
- 2-4 tiles of dug Shaft in the CyberRig's column, starting a row or two above its head and within 8 rows, collapse into Rubble. Braced tiles never collapse. Any Flood water in them is gone.
- 1.5 s of warning first: dust falling from those tiles in the layer's colour, a rumble, a shake and a toast. Tiles the CyberRig is in when they fall are skipped, so it is never buried.
- Rubble drills at half hardness, so a cave-in costs time and Fuel rather than trapping you.
