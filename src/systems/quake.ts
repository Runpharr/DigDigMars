// Earthquakes refill the Shaft with Rubble between Runs; Shaft Supports keep the top of it open.
// Pure logic: no Phaser.
import {
  BRACE_PRICE, BRACE_STEP, QUAKE_FILL_CHANCE, QUAKE_MAX_RUNS, QUAKE_MIN_RUNS, QUAKE_WARN_RUNS, WORLD_COLS,
} from '../config';
import type { Profile } from './profile';
import { hash3 } from './rng';

const QUAKE_SALT = 0x9ea4e;

export interface QuakeChange {
  filled: number[]; // tiles turned from open Shaft into Rubble
  drained: number[]; // Flood tiles removed
}

export type RunEnd = ({ kind: 'quake' } & QuakeChange) | { kind: 'warning'; runsLeft: number } | null;

const depthOf = (key: number) => Math.floor(key / WORLD_COLS);

/** Shake the Shaft: most dug tiles below the Supports become Rubble, and Floods below them go. */
export function earthquake(p: Profile): QuakeChange {
  const filled: number[] = [];
  const dug: number[] = [];
  for (const key of p.dug) {
    const below = depthOf(key) >= p.bracedTo;
    if (below && hash3(p.seed ^ QUAKE_SALT ^ Math.imul(p.quakes + 1, 0x85ebca6b), key % WORLD_COLS, depthOf(key)) < QUAKE_FILL_CHANCE) {
      filled.push(key);
    } else {
      dug.push(key);
    }
  }
  const drained = p.water.filter((key) => depthOf(key) >= p.bracedTo);
  p.dug = dug;
  p.rubble = [...new Set([...p.rubble, ...filled])];
  p.water = p.water.filter((key) => depthOf(key) < p.bracedTo);
  p.quakes += 1;
  return { filled, drained };
}

/** Runs until the next Earthquake after one hits; `roll` in [0, 1). */
export function nextQuakeIn(roll: number): number {
  return QUAKE_MIN_RUNS + Math.min(QUAKE_MAX_RUNS - QUAKE_MIN_RUNS, Math.floor(roll * (QUAKE_MAX_RUNS - QUAKE_MIN_RUNS + 1)));
}

/** A Run just ended at the Surface: count down, warn, or shake. `roll` picks the next countdown. */
export function endRun(p: Profile, roll: number): RunEnd {
  p.quakeIn -= 1;
  if (p.quakeIn <= 0) {
    p.quakeIn = nextQuakeIn(roll);
    return { kind: 'quake', ...earthquake(p) };
  }
  return p.quakeIn <= QUAKE_WARN_RUNS ? { kind: 'warning', runsLeft: p.quakeIn } : null;
}

/** Price of bracing the next 20 m, or null if that section starts deeper than you've been. */
export function bracePrice(p: Profile): number | null {
  if (p.bracedTo >= p.deepest) return null;
  return BRACE_PRICE * (p.bracedTo / BRACE_STEP + 1);
}

/** Buy the next section of Supports. Returns what it cost, or null if it can't be bought. */
export function buyBrace(p: Profile): number | null {
  const price = bracePrice(p);
  if (price === null || p.hypeCoin < price) return null;
  p.hypeCoin -= price;
  p.bracedTo += BRACE_STEP;
  return price;
}
