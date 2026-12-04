import { describe, expect, it } from 'vitest';
import { CAVEIN_START_DEPTH, WORLD_COLS } from '../src/config';
import { caveInChance, collapse, pickCaveIn } from '../src/systems/caveIn';
import { freshProfile } from '../src/systems/profile';

const key = (c: number, d: number) => d * WORLD_COLS + c;

describe('caveInChance', () => {
  it('is zero above the start depth and grows deeper down', () => {
    expect(caveInChance(CAVEIN_START_DEPTH - 1)).toBe(0);
    expect(caveInChance(CAVEIN_START_DEPTH + 50)).toBeGreaterThan(caveInChance(CAVEIN_START_DEPTH + 10));
  });
});

describe('pickCaveIn', () => {
  const shaft = (from: number, to: number) => new Set(Array.from({ length: to - from }, (_, i) => key(5, from + i)));

  it('picks a few dug tiles of the Shaft just above the rig, never its own tile', () => {
    const dug = shaft(0, 100);
    const spots = pickCaveIn(5, 80, (c, d) => dug.has(key(c, d)), 0, () => 0.5)!;
    expect(spots.length).toBeGreaterThanOrEqual(2);
    expect(spots.length).toBeLessThanOrEqual(4);
    for (const s of spots) {
      expect(s.col).toBe(5);
      expect(s.depth).toBeLessThan(80);
      expect(s.depth).toBeGreaterThanOrEqual(80 - 8);
    }
  });

  it('never collapses braced tiles', () => {
    const dug = shaft(0, 100);
    expect(pickCaveIn(5, 80, (c, d) => dug.has(key(c, d)), 90, () => 0.5)).toBeNull();
  });

  it('needs open Shaft above to collapse', () => {
    expect(pickCaveIn(5, 80, () => false, 0, () => 0.5)).toBeNull();
  });
});

describe('collapse', () => {
  it('turns the tiles into Rubble and washes out any water in them', () => {
    const p = freshProfile(1);
    p.dug = [key(5, 70), key(5, 71), key(5, 72)];
    p.water = [key(5, 71), key(5, 72)];
    collapse(p, [{ col: 5, depth: 71 }, { col: 5, depth: 72 }]);
    expect(p.dug).toEqual([key(5, 70)]);
    expect(p.rubble.sort()).toEqual([key(5, 71), key(5, 72)].sort());
    expect(p.water).toEqual([]);
  });
});
