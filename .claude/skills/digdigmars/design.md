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
- **Gems:** 6 types, each worth more than the one before. They are named here as placeholders: Rust Quartz, Dust Opal, Iron Garnet, Ice Sapphire, Magma Ruby, Core Diamond. Each layer has its own main Gem; the ancient core holds both Magma Ruby and the rarest, Core Diamond.
- **Layers:** 5 layers, regolith → basalt → ice → iron-rich rock → ancient core. Each is harder to drill and burns more Fuel than the one above it. The ancient core goes on forever, so the game is mostly endless.

## World

- Tile-based terrain, generated from a seed, in horizontal layers that get harder with depth.

## Open questions

- Win condition beyond endless digging?
- Hazards: lava pockets, cave-ins, dust storms?
- Monetization (none / ads / one-time purchase)?
- Art style (pixel art or vector)?

## Tuning (mirror of src/config.ts)

| Constant | Value | Notes |
|---|---|---|
| TILE_SIZE | 64 px | at 720×1280 base |
| START_FUEL | 100 | |
| FUEL_PER_TILE | 1 | |
| START_CARGO | 10 | |
