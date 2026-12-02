# DigDigMars design notes

> DRAFT. These are starting assumptions, not final decisions. Run `/grill-with-docs` to work through them, and update this file as decisions are made.

## Core loop

1. Dig down through Martian rock with a drill.
2. Collect ore and artifacts, while managing fuel/energy and cargo space.
3. Return to the surface base to sell ore and refuel.
4. Buy upgrades (drill speed, fuel tank, cargo, hull) so you can dig deeper.
5. Repeat, reaching harder layers that hold more valuable finds.

## Decisions (2026-12-01)

Terms follow [GLOSSARY.md](../../../GLOSSARY.md); where this file says "ore" or "drill", read Gem and CyberRig.

- **Controls:** virtual joystick in the bottom-left. Down, left and right drill that way; up flies on thrust (the CyberRig never drills up). Desktop maps arrows/WASD to the same actions.
- **Run length:** an early Run lasts about 2–5 minutes from leaving the Surface to getting back. Fuel Upgrades let later Runs go deeper and longer.
- **Gems:** 6 types, each worth more than the one before. They are named here as placeholders: Rust Quartz, Dust Opal, Ice Sapphire, Iron Garnet, Magma Ruby, Core Diamond (Ice Sapphire comes before Iron Garnet so each layer's main Gem matches its layer). Each layer has its own main Gem; the ancient core holds both Magma Ruby and the rarest, Core Diamond.
- **Layers:** 5 layers, regolith → basalt → ice → iron-rich rock → ancient core. Each is harder to drill and burns more Fuel than the one above it. The ancient core goes on forever, so the game is mostly endless.

## MVP choices (2026-12-02, made while building; change freely)

- **Landing pad:** the Surface Depot sits on the first 3 columns. That pad can't be drilled, so the Emergency Recall always lands on solid ground.
- **The Depot panel** opens by itself when the CyberRig lands back at the Surface. Sell, Refuel, Repair and Upgrades are all on it.
- **The Boss's free Fuel:** if the Astronaut is broke and below 30 Fuel, refuelling tops up to 30 for free, so the game can never get stuck.
- **Emergency Recall** never takes HypeCoin below 0.
- **Shaft persistence:** every dug tile is saved, so the Shaft is still there on the next Run (until Earthquakes exist).
- **Caves:** small open pockets from 10 m down, for variety.
- **Hard landings:** falling faster than 520 px/s damages the Hull.

## World

- Tile-based terrain, generated from a seed, in horizontal layers that get harder with depth.
- Layer start depths: Regolith 0 m, Basalt 25 m, Ice 60 m, Iron-rich Rock 110 m, Ancient Core 180 m.

## Open questions

- Win condition beyond endless digging?
- Hazards: lava pockets, cave-ins, dust storms?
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
| First Upgrade prices | 120–150 | about 1–2 full cargo holds |
