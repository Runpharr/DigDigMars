# DigDigMars
A fun mobile or browser game: drill into Mars for Gems, fly them back to the Surface, sell them, upgrade your CyberRig, and go deeper.

**Play:** https://runpharr.github.io/DigDigMars/

## Controls
- **Phone:** the D-pad in the bottom-left. Press ▼ ◀ ▶ to drill that way, and ▲ to fly. Press between two arms for a diagonal (▲ + ◀ flies left), or use two thumbs: hold ▲ and tap ◀ or ▶ to steer. Carrying an Escape Bore? Tap BORE twice to bore straight up to the Surface with your Gems.
- **Water:** from 30 m down, damp-looking rock hides Water Pockets. Drill into one and its water floods the bottom of your Shaft. Water slows you and burns Fuel faster; the Depot's PUMP button clears it.
- **Earthquakes:** every 6–10 Runs (the Depot counts down, and the Boss warns you), an Earthquake fills most of your Shaft with Rubble: easy digging, fresh Gems. BRACE at the Depot keeps the top of your Shaft open, 20 m at a time.
- **Cave-ins:** from 40 m down, the Shaft above you can collapse into Rubble during a Run (dust and a rumble warn you first). Drill back through; braced Shaft never collapses.
- **Goals:** GOALS on the Depot panel shows the Boss's daily and weekly Missions (claim rewards there) and your Milestones.
- **Sound:** the ♪ button on the HUD cycles music and effects → effects only → mute.
- **Keyboard:** arrow keys or WASD. Enter opens or closes the Depot at the Surface. B twice fires the Escape Bore.

## Develop
```
npm install
npm run dev      # http://localhost:5173  (add -- --host to open it on your phone over Wi-Fi)
npm test
npm run build
```

Every push to `main` builds, tests and deploys to GitHub Pages (`.github/workflows/deploy.yml`).
Game vocabulary is in [GLOSSARY.md](GLOSSARY.md); design decisions and tuning are in [.claude/skills/digdigmars/design.md](.claude/skills/digdigmars/design.md).
