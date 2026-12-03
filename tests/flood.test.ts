import { describe, expect, it } from 'vitest';
import { PUMP_PRICE, WATER_POCKET_MAX } from '../src/config';
import { floodBody, pocketTiles, pour, pumpFloods, pumpQuote, releaseWater, tileKey } from '../src/systems/flood';
import { freshProfile } from '../src/systems/profile';

/**
 * A tiny map drawn as text: '#' rock, '.' open, '~' Flood, 'P' unopened Water Pocket.
 * Row 0 is depth `top`. Columns start at 0.
 */
function grid(rows: string[], top = 40) {
  const at = (c: number, d: number) => rows[d - top]?.[c] ?? '#';
  const wet = new Set<number>();
  rows.forEach((r, i) => [...r].forEach((ch, c) => ch === '~' && wet.add(tileKey(c, top + i))));
  return {
    wet,
    solid: (c: number, d: number) => at(c, d) === '#' || at(c, d) === 'P',
    pocket: (c: number, d: number) => at(c, d) === 'P',
    open: (c: number, d: number) => at(c, d) === '.',
  };
}
const keys = (spots: { col: number; depth: number }[]) => spots.map((s) => tileKey(s.col, s.depth)).sort((a, b) => a - b);
const spot = (col: number, depth: number) => tileKey(col, depth);

describe('pour', () => {
  it('fills the bottom of a Shaft first, from the bottom up', () => {
    const g = grid([
      '#.#',
      '#.#',
      '#.#',
      '#.#',
    ]);
    const filled = pour([{ col: 1, depth: 40 }], 2, g.open);
    expect(filled).toEqual([{ col: 1, depth: 43 }, { col: 1, depth: 42 }]);
  });

  it('spreads across a floor before it rises', () => {
    const g = grid([
      '#.###',
      '#....',
      '#####',
    ]);
    expect(keys(pour([{ col: 1, depth: 40 }], 4, g.open))).toEqual(keys([
      { col: 1, depth: 41 }, { col: 2, depth: 41 }, { col: 3, depth: 41 }, { col: 4, depth: 41 },
    ]));
  });

  it('runs down a side tunnel into a deeper hole instead of pooling at the top', () => {
    const g = grid([
      '...##',
      '##.##',
      '##.##',
    ]);
    // Poured at the left end of a flat tunnel, it finds the drop and fills it.
    expect(keys(pour([{ col: 0, depth: 40 }], 2, g.open))).toEqual(keys([{ col: 2, depth: 42 }, { col: 2, depth: 41 }]));
  });

  it('can only climb by filling: a basin fills up and then spills over its lip', () => {
    const g = grid([
      '#....',
      '#.#.#',
      '#.#.#',
    ]);
    // Poured into the left hole: it fills that (2 tiles), climbs to the top row, then crosses into the right hole.
    const filled = pour([{ col: 1, depth: 41 }], 4, g.open);
    expect(filled.slice(0, 2)).toEqual([{ col: 1, depth: 42 }, { col: 1, depth: 41 }]);
    expect(keys(filled.slice(2))).toEqual(keys([{ col: 3, depth: 42 }, { col: 3, depth: 41 }]));
  });

  it('loses water that has nowhere to go', () => {
    const g = grid(['#.#'], 0);
    expect(pour([{ col: 1, depth: 0 }], 5, g.open)).toHaveLength(1);
  });
});

describe('Water Pockets', () => {
  it('finds the whole connected pocket', () => {
    const g = grid([
      '#PP#',
      '#P##',
      '###P',
    ]);
    expect(keys(pocketTiles(1, 40, g.pocket))).toEqual(keys([{ col: 1, depth: 40 }, { col: 2, depth: 40 }, { col: 1, depth: 41 }]));
  });

  it('caps a huge pocket', () => {
    expect(pocketTiles(3, 100, (_c, d) => d >= 30)).toHaveLength(WATER_POCKET_MAX);
  });

  it('drilling into a pocket from the side floods the Shaft below the breach', () => {
    // A 2x2 pocket; the CyberRig sits at (3, 41), above a Shaft, and drills left into the pocket.
    const g = grid([
      '#PP##',
      '#PP.#',
      '###.#',
      '###.#',
      '###..',
    ]);
    const wet = new Set<number>();
    const change = releaseWater([{ col: 2, depth: 41 }], wet, g.pocket, g.solid);
    expect(keys(change.burst)).toEqual(keys([{ col: 1, depth: 40 }, { col: 2, depth: 40 }, { col: 1, depth: 41 }, { col: 2, depth: 41 }]));
    // 4 tiles of water. The breach is on the pocket's bottom row, so it all runs out and fills the Shaft from the bottom.
    expect(change.filled).toEqual([{ col: 3, depth: 44 }, { col: 4, depth: 44 }, { col: 3, depth: 43 }, { col: 3, depth: 42 }]);
    expect(wet.has(spot(1, 41))).toBe(false); // the pocket drained
  });

  it('drilling into the top of a pocket leaves it full', () => {
    const g = grid([
      '#.#',
      '#P#',
      '#P#',
    ]);
    const wet = new Set<number>();
    releaseWater([{ col: 1, depth: 41 }], wet, g.pocket, g.solid);
    expect([...wet].sort()).toEqual([spot(1, 41), spot(1, 42)].sort());
  });
});

describe('Floods', () => {
  it('finds a connected Flood', () => {
    const g = grid([
      '#~~#',
      '#~#~',
    ]);
    expect(floodBody(1, 40, g.wet)).toHaveLength(3);
  });

  it('drain lower when their floor is drilled away', () => {
    // A 2-tile Flood at the bottom of a Shaft; the CyberRig drills the floor (col 1, depth 42).
    const g = grid([
      '#~#',
      '#~#',
      '###',
    ]);
    const solid = (c: number, d: number) => !(c === 1 && d === 42) && g.solid(c, d);
    const change = releaseWater([{ col: 1, depth: 42 }], g.wet, g.pocket, solid);
    expect(change.drained).toHaveLength(2);
    expect([...g.wet].sort()).toEqual([spot(1, 41), spot(1, 42)].sort());
  });

  it('spill into a side tunnel drilled at their surface, keeping the same amount of water', () => {
    const g = grid([
      '#~#',
      '#~#',
      '#~#',
      '###',
    ]);
    const solid = (c: number, d: number) => !(c === 2 && d === 42) && g.solid(c, d);
    releaseWater([{ col: 2, depth: 42 }], g.wet, g.pocket, solid);
    expect(g.wet.size).toBe(3);
    expect(g.wet.has(spot(2, 42))).toBe(true);
    expect(g.wet.has(spot(1, 40))).toBe(false);
  });

  it('nothing happens when the new tile touches no water', () => {
    const g = grid(['#.#', '#.#']);
    const change = releaseWater([{ col: 1, depth: 41 }], g.wet, g.pocket, g.solid);
    expect(change).toEqual({ burst: [], drained: [], filled: [] });
  });
});

describe('pumping', () => {
  it('costs per tile and clears every Flood', () => {
    const p = freshProfile(1);
    p.water = [1, 2, 3];
    p.hypeCoin = 100;
    expect(pumpQuote(p)).toBe(3 * PUMP_PRICE);
    expect(pumpFloods(p)).toBe(3 * PUMP_PRICE);
    expect(p.water).toEqual([]);
    expect(p.hypeCoin).toBe(100 - 3 * PUMP_PRICE);
  });

  it("won't pump without the HypeCoin, or with nothing to pump", () => {
    const p = freshProfile(1);
    p.water = [1, 2, 3];
    p.hypeCoin = 1;
    expect(pumpFloods(p)).toBeNull();
    expect(p.water).toHaveLength(3);
    p.water = [];
    p.hypeCoin = 100;
    expect(pumpFloods(p)).toBeNull();
  });
});
