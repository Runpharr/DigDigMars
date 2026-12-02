// The Escape Bore: a costly one-use blast straight up, keeping all the Gems. Pure logic: no Phaser.
import { ESCAPE_BORE_PRICE, ESCAPE_BORE_RISE, PAD_COLS } from '../config';
import type { Profile } from './profile';

/** Buy one if affordable and not already carrying one. */
export function buyEscapeBore(profile: Profile): boolean {
  if (profile.escapeBore || profile.hypeCoin < ESCAPE_BORE_PRICE) return false;
  profile.hypeCoin -= ESCAPE_BORE_PRICE;
  profile.escapeBore = true;
  return true;
}

export interface BorePlan {
  reachesSurface: boolean; // true: the CyberRig ends up at the Depot
  landDepth: number; // where it stops underground (0 when it reaches the Surface)
  carve: number[]; // depths in this column that become open Shaft
}

/**
 * Where a Bore fired at (col, fromDepth) ends up and which tiles it carves.
 * Underground, the tile right under the landing spot is left as a plug so the CyberRig
 * doesn't fall straight back down the new Shaft. `solidBelow(depth)` says whether a tile
 * in this column is rock right now; if the plug spot is open (a cave), it lands lower.
 */
export function planEscapeBore(col: number, fromDepth: number, solidBelow: (depth: number) => boolean): BorePlan {
  const target = fromDepth - ESCAPE_BORE_RISE;
  if (target <= 0) {
    const top = col < PAD_COLS ? 1 : 0;
    const carve: number[] = [];
    for (let d = top; d < fromDepth; d++) carve.push(d);
    return { reachesSurface: true, landDepth: 0, carve };
  }

  let land = target;
  while (land + 1 < fromDepth - 1 && !solidBelow(land + 1)) land++;
  const carve: number[] = [];
  for (let d = land; d < fromDepth; d++) if (d !== land + 1) carve.push(d);
  return { reachesSurface: false, landDepth: land, carve };
}
