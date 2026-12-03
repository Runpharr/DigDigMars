# Earthquakes, Rubble and Shaft Supports — design

## Why
Every dug tile stays dug forever, so the shallow ground gets mined out, and every Run turns into a long flight down an empty Shaft. Earthquakes refill the Shaft with Rubble that holds fresh Gems. That makes old ground worth digging again and finishes the Flood rule ("filled in by an Earthquake"). Shaft Supports give HypeCoin a lasting use: keeping your route down open.

## Goals
- Every few Runs, an Earthquake fills most of the Shaft with Rubble.
- Rubble drills faster than untouched ground and holds new Gems.
- You always get warned ahead of time. An Earthquake never happens during a Run.
- Supports, bought 20 m at a time from the Surface down, keep the braced section open.

## Non-goals / anti-goals
- No real-time clock: you shouldn't be punished for not playing.
- No Earthquake underground and no surprise loss of Gems or Hull. Cave-ins are a separate feature.
- Pumping doesn't change. Natural caves are left alone (they were never dug).

## Approaches considered (Supports)
- **A. Brace down to a depth, 20 m per purchase (chosen by the user).** One Depot button, and everything dug above the braced depth survives.
- B. Place braces by hand on tiles. Rejected: it needs a new button underground and more to manage.

## The design
- **Countdown:** `quakeIn` counts Runs. A Run ends each time the CyberRig gets back to the Surface, whether it lands or is recalled. When the count reaches 0, the Earthquake hits on arrival, and the next one is set 6–10 Runs away (random). Existing saves start with a fresh random count.
- **Warning:** the Boss warns you when you land with 2 and 1 Runs left. The Depot always shows "Earthquake in N Runs".
- **The quake:** a screen shake, a rumble sound and a Boss line at the Surface. Each dug tile below the braced depth turns into Rubble with an 85% chance; the rest stay open. Every Flood tile below the braced depth is removed. Floods inside the braced section stay.
- **Rubble:** solid, with half its layer's hardness (drill time and Fuel), and its own look per layer (loose, chunky blocks). On every Earthquake it rerolls Gems from the layer's normal table, using a salt plus the Earthquake count, so the Gems really are new. Burst Water Pockets that turn into Rubble never burst again. Drilling Rubble digs it as usual.
- **Supports:** `bracedTo` in metres, in steps of 20. The Depot's BRACE button buys the next 20 m. The section from k×20 to (k+1)×20 m costs 100×(k+1) HC, so 0–20 m costs 100, 20–40 m costs 200, and so on. You can only brace a section that starts above your deepest point. Braced tiles get a visible strut overlay.
- **Depot layout:** PUMP and BRACE share the row at y 482 as half-width buttons.
- **Save:** new `rubble: number[]`, `quakeIn`, `quakes` and `bracedTo`, all checked when loaded.
- **Progress:** a Milestone, "Aftershock" (+100), for surviving your first Earthquake.

## Left to the builder
- The exact art and sound.
- Where the countdown text sits on the Depot.
- The Boss's wording.
- All the numbers live in `config.ts`.
