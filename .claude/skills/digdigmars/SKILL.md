---
name: digdigmars
description: Project guide for DigDigMars, a 2D digging game on Mars built with Phaser 3 + TypeScript + Vite, playable in mobile browsers and wrapped for iOS/Android with Capacitor. Use whenever writing, changing, running, or testing game code, adding scenes/entities/assets, handling touch input or screen sizes, tuning gameplay, or making design decisions for this project.
---

# DigDigMars

A 2D game about digging down through Mars. It must be fully playable in a **mobile browser first**. Desktop browsers and the Capacitor native builds come second.

## Stack

- **Phaser 3** for rendering, input, physics (Arcade), and tweens
- **TypeScript** in strict mode
- **Vite** for the dev server and build
- **Capacitor** for the iOS/Android wrappers (`npx cap sync` after `npm run build`)
- **Vitest** for unit tests of pure game logic

Do not add another engine, framework, or state library unless the user agrees to it.

## Project layout

```
src/
  main.ts            # Phaser.Game config + scene list
  config.ts          # tuning constants (see design.md); no magic numbers elsewhere
  scenes/            # Boot, Preload, Menu, Game, UI (HUD as a parallel scene), GameOver
  entities/          # Player, Drill, Ore, etc. Classes extend Phaser.GameObjects.*
  systems/           # pure TS logic (terrain gen, inventory, upgrades, save) with no Phaser imports
  ui/                # buttons, joystick, panels
public/assets/       # sprites, atlases, audio (kebab-case filenames)
tests/               # Vitest tests for src/systems
```

## Conventions

- Keep game rules in `src/systems/` as plain TypeScript so they can be unit tested. Scenes and entities wire those systems to Phaser.
- Put every tunable number in `src/config.ts`.
- One scene per file. Pass data between scenes with `this.scene.start('Key', data)` or the registry, never with globals.
- Draw the HUD in a separate `UI` scene that runs in parallel, so the camera does not move it.
- Use texture atlases instead of many loose images. Load assets only in `Preload`.
- Use seeded RNG for terrain so a seed always reproduces the same bug.
- Save to `localStorage` through one `systems/save.ts` module, with a version number on the data.

## Mobile rules

- **Scaling:** `scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH }` at a portrait base resolution of **720×1280**. Keep UI within safe-area margins of at least 48 px at the top and bottom.
- **Input:** design for touch first. Tap targets must be at least 88 px at base resolution. Map keyboard controls (arrows/WASD) to the same actions for desktop. Never rely on hover.
- **Pointers:** set `input.activePointers: 2` if a joystick and a button can be held at the same time.
- **Performance:** target 60 fps on a mid-range phone. Pool frequently spawned objects (particles, debris) instead of creating and destroying them. Cull off-screen tiles (use a Tilemap for terrain). Keep draw calls low with atlases.
- **Audio:** browsers block sound until the first user gesture. Unlock audio on the first tap in `Menu`.
- **Lifecycle:** pause the game on `visibilitychange` or blur, and save progress at that moment.
- **Viewport:** the HTML needs `<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">` plus CSS `touch-action: none` on the canvas to stop scrolling and pinch-zoom.

## Run and test

```
npm install
npm run dev          # Vite dev server at http://localhost:5173
npm run dev -- --host   # also serve on the LAN, so you can open it on a phone over the same Wi-Fi
npm run build        # type-check + production build into dist/
npm run preview      # serve the production build
npm test             # Vitest
npx cap sync && npx cap open android   # (or ios) native builds
```

Before calling a change done:
1. `npm run build` passes with no TypeScript errors.
2. `npm test` passes.
3. Gameplay changes get checked in the browser using Chrome DevTools device emulation (a portrait phone), with both touch and keyboard.

If the project has not been scaffolded yet, create it with `npm create vite@latest . -- --template vanilla-ts`, then `npm i phaser`, and set up the layout above.

## Game design

The current design and tuning values are in [design.md](design.md). Read it before changing gameplay. When the user decides something new about the design, record it in that file.
