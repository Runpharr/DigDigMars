// Water Pockets and Floods: where water goes when the ground opens. Pure logic: no Phaser.
//
// Water comes in whole tiles. When it's released (a pocket bursts, or a Flood's floor or wall is
// drilled away) it flows like this: from where it starts, water can reach every open tile it can get
// to without climbing (down, left, right). It fills the deepest of those first. Each tile it fills
// lets it climb one step (the tile above becomes reachable), so a basin fills from the bottom up and
// spills over into the next one once it's full.
import { PUMP_PRICE, WATER_POCKET_MAX, WATER_START_DEPTH, WORLD_COLS } from '../config';
import type { Spot } from './escapeBore';
import type { Profile } from './profile';

export const tileKey = (col: number, depth: number) => depth * WORLD_COLS + col;
export const keySpot = (key: number): Spot => ({ col: key % WORLD_COLS, depth: Math.floor(key / WORLD_COLS) });

const SIDES: Array<[number, number]> = [[-1, 0], [1, 0], [0, -1], [0, 1]];

/** The Water Pocket containing (col, depth): its connected pocket tiles, at most WATER_POCKET_MAX. */
export function pocketTiles(col: number, depth: number, isPocket: (col: number, depth: number) => boolean): Spot[] {
  if (!isPocket(col, depth)) return [];
  const seen = new Set([tileKey(col, depth)]);
  const out: Spot[] = [{ col, depth }];
  for (let i = 0; i < out.length && out.length < WATER_POCKET_MAX; i++) {
    for (const [dc, dd] of SIDES) {
      const c = out[i].col + dc;
      const d = out[i].depth + dd;
      if (c < 0 || c >= WORLD_COLS || d < WATER_START_DEPTH || seen.has(tileKey(c, d)) || !isPocket(c, d)) continue;
      seen.add(tileKey(c, d));
      out.push({ col: c, depth: d });
      if (out.length >= WATER_POCKET_MAX) break;
    }
  }
  return out;
}

/** Every Flood tile connected to (col, depth), which must itself be one. */
export function floodBody(col: number, depth: number, wet: Set<number>): Spot[] {
  const start = tileKey(col, depth);
  if (!wet.has(start)) return [];
  const seen = new Set([start]);
  const out: Spot[] = [{ col, depth }];
  for (let i = 0; i < out.length; i++) {
    for (const [dc, dd] of SIDES) {
      const c = out[i].col + dc;
      const d = out[i].depth + dd;
      const k = tileKey(c, d);
      if (c < 0 || c >= WORLD_COLS || d < 0 || seen.has(k) || !wet.has(k)) continue;
      seen.add(k);
      out.push({ col: c, depth: d });
    }
  }
  return out;
}

/**
 * Pour `volume` tiles of water starting from `sources`. `open(col, depth)` says whether a tile can
 * take water (open ground, not already flooded). Returns the tiles that fill, in the order they
 * fill (deepest first). Water with nowhere to go (it would reach the sky) is lost.
 */
export function pour(sources: Spot[], volume: number, open: (col: number, depth: number) => boolean): Spot[] {
  const seen = new Set<number>();
  const reachable: Array<Spot & { order: number }> = []; // a heap: deepest first, then first found
  let order = 0;
  const before = (a: Spot & { order: number }, b: Spot & { order: number }) =>
    a.depth !== b.depth ? a.depth > b.depth : a.order < b.order;
  const push = (s: Spot & { order: number }) => {
    reachable.push(s);
    for (let i = reachable.length - 1; i > 0; ) {
      const parent = (i - 1) >> 1;
      if (!before(reachable[i], reachable[parent])) break;
      [reachable[i], reachable[parent]] = [reachable[parent], reachable[i]];
      i = parent;
    }
  };
  const pop = () => {
    const top = reachable[0];
    const last = reachable.pop()!;
    if (reachable.length > 0) {
      reachable[0] = last;
      for (let i = 0; ; ) {
        const l = i * 2 + 1;
        const r = l + 1;
        let best = i;
        if (l < reachable.length && before(reachable[l], reachable[best])) best = l;
        if (r < reachable.length && before(reachable[r], reachable[best])) best = r;
        if (best === i) break;
        [reachable[i], reachable[best]] = [reachable[best], reachable[i]];
        i = best;
      }
    }
    return top;
  };

  // Everything water can reach from here without climbing.
  const flow = (col: number, depth: number) => {
    const stack: Spot[] = [{ col, depth }];
    while (stack.length) {
      const s = stack.pop()!;
      if (s.col < 0 || s.col >= WORLD_COLS || s.depth < 0) continue;
      const k = tileKey(s.col, s.depth);
      if (seen.has(k) || !open(s.col, s.depth)) continue;
      seen.add(k);
      push({ ...s, order: order++ });
      stack.push({ col: s.col, depth: s.depth + 1 }, { col: s.col - 1, depth: s.depth }, { col: s.col + 1, depth: s.depth });
    }
  };

  for (const s of sources) flow(s.col, s.depth);
  const filled: Spot[] = [];
  while (filled.length < volume && reachable.length > 0) {
    const s = pop();
    filled.push({ col: s.col, depth: s.depth });
    flow(s.col, s.depth - 1); // the water level rose: it can climb one step here
  }
  return filled;
}

export interface FloodChange {
  burst: Spot[]; // pocket tiles that just opened up
  drained: Spot[]; // Flood tiles that emptied (their water moved)
  filled: Spot[]; // tiles that are now Flood, in the order they filled
}

/**
 * Some tiles were just carved out of the ground (drilled, or blasted by the Escape Bore).
 * Burst any Water Pocket they cut into, let any Flood they touch flow into the new space,
 * and work out where all that water settles. Updates `wet` (the Flood tiles) in place.
 * `pocket(col, depth)`: an unopened Water Pocket tile. `solid(col, depth)`: rock right now,
 * not counting the pockets this call bursts (the caller opens those).
 */
export function releaseWater(
  carved: Spot[],
  wet: Set<number>,
  pocket: (col: number, depth: number) => boolean,
  solid: (col: number, depth: number) => boolean,
): FloodChange {
  const burst: Spot[] = [];
  const burstKeys = new Set<number>();
  const drained: Spot[] = [];
  const sources: Spot[] = [];
  let volume = 0;

  for (const s of carved) {
    if (burstKeys.has(tileKey(s.col, s.depth))) continue;
    const tiles = pocketTiles(s.col, s.depth, (c, d) => !burstKeys.has(tileKey(c, d)) && pocket(c, d));
    for (const t of tiles) {
      burstKeys.add(tileKey(t.col, t.depth));
      burst.push(t);
      sources.push(t);
    }
    volume += tiles.length;
  }

  // Floods touching the new space (or in it) flow again.
  for (const s of [...carved, ...burst]) {
    for (const [dc, dd] of [[0, 0], ...SIDES]) {
      const c = s.col + dc;
      const d = s.depth + dd;
      if (!wet.has(tileKey(c, d))) continue;
      for (const t of floodBody(c, d, wet)) {
        wet.delete(tileKey(t.col, t.depth));
        drained.push(t);
        sources.push(t);
        volume++;
      }
    }
  }
  if (volume === 0) return { burst, drained, filled: [] };

  const open = (c: number, d: number) => !wet.has(tileKey(c, d)) && (burstKeys.has(tileKey(c, d)) || !solid(c, d));
  const filled = pour(sources, volume, open);
  for (const t of filled) wet.add(tileKey(t.col, t.depth));
  return { burst, drained, filled };
}

/** What pumping out every Flood costs. */
export function pumpQuote(profile: Profile): number {
  return profile.water.length * PUMP_PRICE;
}

/** Pump out every Flood if the Astronaut can pay. Returns what it cost, or null if they can't. */
export function pumpFloods(profile: Profile): number | null {
  const cost = pumpQuote(profile);
  if (cost === 0 || profile.hypeCoin < cost) return null;
  profile.hypeCoin -= cost;
  profile.water = [];
  return cost;
}
