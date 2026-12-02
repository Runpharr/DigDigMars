# DigDigMars design notes

> DRAFT. These are starting assumptions, not final decisions. Run `/grill-with-docs` to work through them, and update this file as decisions are made.

## Core loop

1. Dig down through Martian rock with a drill.
2. Collect ore and artifacts, while managing fuel/energy and cargo space.
3. Return to the surface base to sell ore and refuel.
4. Buy upgrades (drill speed, fuel tank, cargo, hull) so you can dig deeper.
5. Repeat, reaching harder layers that hold more valuable finds.

## Controls

- Mobile: a virtual joystick or swipe to move and dig, plus a button to return to base.
- Desktop: arrows/WASD.

## World

- Tile-based terrain, generated from a seed, in horizontal layers that get harder with depth.
- Layers (open question): regolith → basalt → ice → iron-rich rock → ancient core

## Open questions

- Session length target (2-minute runs, or longer saves)?
- Win condition, or endless digging?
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
