// The Escape Bore: a costly one-use bore straight up to the Surface, keeping all the Gems. Pure logic: no Phaser.
import { ESCAPE_BORE_PRICE, ESCAPE_BORE_RISE, ESCAPE_BORE_UNLOCK_DEPTH, PAD_COLS, WORLD_COLS } from '../config';
import type { Profile } from './profile';

/** The Depot only sells it once the Astronaut has been this deep. */
export function escapeBoreUnlocked(profile: Profile): boolean {
  return profile.deepest >= ESCAPE_BORE_UNLOCK_DEPTH;
}

/** Buy one if unlocked, affordable and not already carrying one. */
export function buyEscapeBore(profile: Profile): boolean {
  if (!escapeBoreUnlocked(profile) || profile.escapeBore || profile.hypeCoin < ESCAPE_BORE_PRICE) return false;
  profile.hypeCoin -= ESCAPE_BORE_PRICE;
  profile.escapeBore = true;
  return true;
}

export interface Spot {
  col: number;
  depth: number;
}

export interface BorePlan {
  reachesSurface: boolean; // true: the CyberRig ends up at the Depot
  land: Spot; // where it stops underground (ignored when it reaches the Surface)
  carve: Spot[]; // tiles that become open Shaft
}

/**
 * Where a Bore fired at (col, fromDepth) ends up and which tiles it carves.
 * Underground, the blast also opens a side pocket one tile left and right at the top of the new
 * Shaft, and the CyberRig lands in one that has rock under it, so it doesn't fall straight back
 * down. From there the Astronaut can drill back across to their old tunnel.
 * `solid(col, depth)` says whether a tile is rock right now. If neither pocket has a floor
 * (a cave), it stops a little lower where one does. With the default `rise` (the whole world)
 * it always reaches the Surface.
 */
export function planEscapeBore(
  col: number,
  fromDepth: number,
  solid: (col: number, depth: number) => boolean,
  rise = ESCAPE_BORE_RISE,
): BorePlan {
  const target = fromDepth - rise;
  if (target <= 0) {
    const top = col < PAD_COLS ? 1 : 0;
    const carve: Spot[] = [];
    for (let d = top; d < fromDepth; d++) carve.push({ col, depth: d });
    return { reachesSurface: true, land: { col, depth: 0 }, carve };
  }

  const sides = [col - 1, col + 1].filter((c) => c >= 0 && c < WORLD_COLS);
  let landDepth = target;
  let landCol = sides.find((c) => solid(c, landDepth + 1));
  while (landCol === undefined && landDepth + 1 < fromDepth - 1) {
    landDepth++;
    landCol = sides.find((c) => solid(c, landDepth + 1));
  }

  const carve: Spot[] = [];
  for (let d = landDepth; d < fromDepth; d++) carve.push({ col, depth: d });
  for (const c of sides) carve.push({ col: c, depth: landDepth });
  return { reachesSurface: false, land: { col: landCol ?? col, depth: landDepth }, carve };
}
