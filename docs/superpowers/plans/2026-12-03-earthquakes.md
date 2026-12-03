# Earthquakes, Rubble and Shaft Supports Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every 6–10 Runs, an Earthquake refills most of the Shaft below the braced depth with Rubble that holds fresh Gems. Supports are bought 20 m at a time.

**Architecture:** The rules live in a new pure module, `src/systems/quake.ts` (Earthquake, run countdown, bracing), plus `rubbleCell` in `terrain.ts`. GameScene ticks the countdown whenever the CyberRig reaches the Surface and redraws the changed tiles. UIScene adds a BRACE button and a countdown line.

**Tech Stack:** Phaser 3.90, TypeScript, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-02-earthquakes-design.md`

## Global Constraints
- All numbers go in `src/config.ts`, mirrored in `.claude/skills/digdigmars/design.md`:
  - `QUAKE_MIN_RUNS = 6`, `QUAKE_MAX_RUNS = 10`, `QUAKE_WARN_RUNS = 2`
  - `QUAKE_FILL_CHANCE = 0.85`, `RUBBLE_HARDNESS = 0.5`
  - `BRACE_STEP = 20`, `BRACE_PRICE = 100` (section k costs `BRACE_PRICE * (k + 1)`)
- Pure systems never import Phaser.
- Tile keys are `depth * WORLD_COLS + col`.
- A tile counts as braced when its depth row `< bracedTo`.

## Review Focus
- A burst Water Pocket that turns into Rubble must never burst again. The pocket check also excludes Rubble.
- Drilling Rubble must remove it from `rubble` and add it to `dug`. The two sets never overlap after a load (save sanitize).
- Floods inside the braced section survive an Earthquake. Every Flood below it is removed.
- An Earthquake with nothing dug changes nothing and still counts (`quakes += 1`).
- Escape Bore tiles carved through caves or Boulders and later turned into Rubble must count as solid (`solidAt` checks `rubble` first).

---

### Task 1: Quake rules (pure)
**Files:**
- Create: `src/systems/quake.ts`, `tests/quake.test.ts`
- Modify: `config.ts`, `profile.ts` (`rubble: number[]`, `quakeIn: number` (fresh 8), `quakes: number`, `bracedTo: number`), `save.ts`, `terrain.ts`, `milestones.ts` (`quake-1` 'Aftershock', +100, `[p.quakes, 1]`), `boss.ts` (moments `quake {filled}`, `quakeSoon {runs}`, `braced {to}`)

**Produces:**
- `earthquake(p: Profile): { filled: number[]; drained: number[] }`
- `nextQuakeIn(roll: number): number`
- `endRun(p: Profile, roll: number): { kind: 'quake'; filled: number[]; drained: number[] } | { kind: 'warning'; runsLeft: number } | null`
- `bracePrice(p: Profile): number | null`
- `buyBrace(p: Profile): number | null`
- `rubbleCell(seed: number, quakes: number, col: number, depth: number): Cell`

**Tests:**
- `earthquake` fills about 85% of the dug tiles below `bracedTo`, never braced ones, and moves them from `dug` to `rubble`.
- It removes Floods below `bracedTo` and keeps those above.
- It increments `quakes`.
- `endRun` counts down, warns at 2 and 1, quakes at 0, then resets to 6..10.
- `bracePrice`: 100 / 200 / 300, null once `bracedTo >= deepest`. `buyBrace` charges and adds 20.
- Save round-trip keeps the new fields and drops `rubble` keys that are also in `dug`.
- The Aftershock Milestone pays out. Boss lines stay at or under 90 chars.

### Task 2: Art, scene wiring and sound
- Tileset rows 8 → 9: `TILE.rubble(layer) = 128 + layer` (solid), `TILE.strut = 47`.
- GameScene:
  - `rubble` set; `solidAt` checks it first.
  - A `drawTile` helper is shared by `fillChunk` and the Earthquake redraw.
  - Drill hardness ×0.5 on Rubble.
  - `openGround` takes Rubble out of the set and draws struts on braced tiles.
  - `endRun` runs on arrival and on recall. On a quake: shake, `sfx.quake()`, toast, `track({type:'quake'})`, and the Boss `quake` moment.
- `braces` tile layer; the `EVENTS.braced` event redraws struts.

### Task 3: Depot
- PUMP and BRACE are half-width at y 482.
- UPGRADES heading left-aligned, with the countdown text right-aligned on the same row.
- BRACE click: `buyBrace`, emit `braced`, Boss `braced`, save.

### Task 4: Verify, docs, ship
- Phone-sized browser check (back up and restore the save). Update `design.md`, `GLOSSARY.md` and `README.md`. Commit, push, and confirm the deploy.
