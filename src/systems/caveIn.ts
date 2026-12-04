// Cave-ins: deep down, a stretch of the Shaft just above the CyberRig can collapse into Rubble
// during a Run. Pure logic: no Phaser.
import {
  CAVEIN_CHANCE_MAX, CAVEIN_CHANCE_PER_M, CAVEIN_MAX_ABOVE, CAVEIN_MAX_TILES, CAVEIN_MIN_TILES, CAVEIN_START_DEPTH, WORLD_COLS,
} from '../config';
import type { Spot } from './escapeBore';
import type { Profile } from './profile';

/** Chance per second of a cave-in starting, at this depth (m). */
export function caveInChance(depth: number): number {
  if (depth < CAVEIN_START_DEPTH) return 0;
  return Math.min(CAVEIN_CHANCE_MAX, (depth - CAVEIN_START_DEPTH + 1) * CAVEIN_CHANCE_PER_M);
}

/**
 * Which tiles collapse: a run of dug Shaft in the rig's column, starting a row or two above the
 * rig (never its own tile) and within CAVEIN_MAX_ABOVE rows. Braced tiles hold. Null if there's none.
 * `dug(col, depth)` says whether a tile is open, dug Shaft; `roll` gives numbers in [0, 1).
 */
export function pickCaveIn(
  col: number,
  rigDepth: number,
  dug: (col: number, depth: number) => boolean,
  bracedTo: number,
  roll: () => number,
): Spot[] | null {
  const open: number[] = [];
  for (let d = rigDepth - 1; d >= Math.max(bracedTo, rigDepth - CAVEIN_MAX_ABOVE); d--) {
    if (!dug(col, d)) break; // only the Shaft that's actually above the rig
    open.push(d);
  }
  const skip = 1 + Math.floor(roll() * 2); // leave a gap over the rig's head
  const want = CAVEIN_MIN_TILES + Math.floor(roll() * (CAVEIN_MAX_TILES - CAVEIN_MIN_TILES + 1));
  const fall = open.slice(skip, skip + want);
  return fall.length >= CAVEIN_MIN_TILES ? fall.map((depth) => ({ col, depth })) : null;
}

/** The tiles fall in: dug Shaft becomes Rubble, and any Flood water in them is gone. */
export function collapse(p: Profile, spots: Spot[]): void {
  const keys = new Set(spots.map((s) => s.depth * WORLD_COLS + s.col));
  p.dug = p.dug.filter((k) => !keys.has(k));
  p.water = p.water.filter((k) => !keys.has(k));
  p.rubble = [...new Set([...p.rubble, ...keys])];
}
