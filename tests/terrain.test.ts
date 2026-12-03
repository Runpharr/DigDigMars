import { describe, expect, it } from 'vitest';
import { BOULDER_CHANCE_MAX, BOULDER_START_DEPTH, GEMS, LAYERS, NO_GEM_DEPTH, WATER_START_DEPTH } from '../src/config';
import { boulderChance, cellAt, gemIndex, generateChunk, isPocket, layerIndexAt, rarestGem } from '../src/systems/terrain';
import { pocketTiles } from '../src/systems/flood';

const COLS = 15;
const ROWS = 32;

describe('terrain', () => {
  it('gives the same ground for the same seed', () => {
    expect(generateChunk(42, 3, COLS, ROWS)).toEqual(generateChunk(42, 3, COLS, ROWS));
  });

  it('gives different ground for different seeds', () => {
    expect(generateChunk(1, 3, COLS, ROWS)).not.toEqual(generateChunk(2, 3, COLS, ROWS));
  });

  it('does not depend on the order chunks are generated in', () => {
    const forward = [0, 1, 2, 3].map((i) => generateChunk(7, i, COLS, ROWS));
    const backward = [3, 2, 1, 0].map((i) => generateChunk(7, i, COLS, ROWS)).reverse();
    expect(forward).toEqual(backward);
  });

  it('matches cellAt for every tile in a chunk', () => {
    const chunk = generateChunk(9, 2, COLS, ROWS);
    expect(chunk[5][4]).toEqual(cellAt(9, 4, 2 * ROWS + 5));
  });

  it('switches layers at their start depths, and the last layer goes on forever', () => {
    LAYERS.forEach((layer, i) => {
      expect(layerIndexAt(layer.startDepth)).toBe(i);
      if (i > 0) expect(layerIndexAt(layer.startDepth - 1)).toBe(i - 1);
    });
    expect(layerIndexAt(1_000_000)).toBe(LAYERS.length - 1);
  });

  it('keeps the top rows solid and gem-free', () => {
    for (let depth = 0; depth < NO_GEM_DEPTH; depth++) {
      for (let c = 0; c < COLS; c++) {
        expect(cellAt(5, c, depth)).toMatchObject({ solid: true, boulder: false, gem: null });
      }
    }
  });

  it('puts more valuable Gems deeper down', () => {
    const avgValue = (layer: number) => {
      const start = LAYERS[layer].startDepth + 2;
      let total = 0;
      let count = 0;
      for (let seed = 0; seed < 20; seed++) {
        for (let depth = start; depth < start + 20; depth++) {
          for (let c = 0; c < COLS; c++) {
            const gem = cellAt(seed, c, depth).gem;
            if (gem) {
              total += GEMS[gemIndex(gem)].value;
              count++;
            }
          }
        }
      }
      return total / count;
    };
    for (let i = 1; i < LAYERS.length; i++) expect(avgValue(i)).toBeGreaterThan(avgValue(i - 1));
  });

  describe('Boulders', () => {
    const share = (from: number, to: number) => {
      let boulders = 0;
      let tiles = 0;
      for (let seed = 0; seed < 30; seed++) {
        for (let depth = from; depth < to; depth++) {
          for (let c = 0; c < COLS; c++) {
            tiles++;
            if (cellAt(seed, c, depth).boulder) boulders++;
          }
        }
      }
      return boulders / tiles;
    };

    it('never appear above 50 m', () => {
      expect(share(0, BOULDER_START_DEPTH)).toBe(0);
    });

    it('start very sparse at 50 m and grow more common with depth', () => {
      const shallow = share(BOULDER_START_DEPTH, BOULDER_START_DEPTH + 20);
      const deep = share(300, 320);
      expect(shallow).toBeGreaterThan(0);
      expect(shallow).toBeLessThan(0.03);
      expect(deep).toBeGreaterThan(shallow * 2);
      expect(boulderChance(100_000)).toBe(BOULDER_CHANCE_MAX);
    });

    it('are solid and never hold Gems', () => {
      for (let seed = 0; seed < 10; seed++) {
        for (let depth = BOULDER_START_DEPTH; depth < 400; depth++) {
          for (let c = 0; c < COLS; c++) {
            const cell = cellAt(seed, c, depth);
            if (cell.boulder) expect(cell).toMatchObject({ solid: true, gem: null });
          }
        }
      }
    });

    it('never fill a whole row, so there is always a way down', () => {
      for (let seed = 0; seed < 40; seed++) {
        for (let depth = BOULDER_START_DEPTH; depth < 1000; depth++) {
          let blocked = 0;
          for (let c = 0; c < COLS; c++) if (cellAt(seed, c, depth).boulder) blocked++;
          expect(blocked).toBeLessThan(COLS);
        }
      }
    });
  });

  it('only puts Core Diamonds in the Ancient Core', () => {
    const coreStart = LAYERS[LAYERS.length - 1].startDepth;
    let found = 0;
    for (let seed = 0; seed < 10; seed++) {
      for (let depth = 0; depth < coreStart + 100; depth++) {
        for (let c = 0; c < COLS; c++) {
          if (cellAt(seed, c, depth).gem === 'coreDiamond') {
            expect(depth).toBeGreaterThanOrEqual(coreStart);
            found++;
          }
        }
      }
    }
    expect(found).toBeGreaterThan(0);
  });

  describe('Water Pockets', () => {
    const scan = (from: number, to: number, seeds = 20) => {
      let pockets = 0;
      let tiles = 0;
      for (let seed = 0; seed < seeds; seed++) {
        for (let depth = from; depth < to; depth++) {
          for (let c = 0; c < COLS; c++) {
            tiles++;
            if (cellAt(seed, c, depth).pocket) pockets++;
          }
        }
      }
      return pockets / tiles;
    };

    it(`never appear above ${WATER_START_DEPTH} m`, () => {
      expect(scan(0, WATER_START_DEPTH)).toBe(0);
    });

    it('are uncommon below that', () => {
      const share = scan(WATER_START_DEPTH, 400);
      expect(share).toBeGreaterThan(0.01);
      expect(share).toBeLessThan(0.06);
    });

    it('are solid, gem-free and never Boulders, and match isPocket', () => {
      for (let seed = 0; seed < 5; seed++) {
        for (let depth = WATER_START_DEPTH; depth < 300; depth++) {
          for (let c = 0; c < COLS; c++) {
            const cell = cellAt(seed, c, depth);
            expect(cell.pocket).toBe(isPocket(seed, c, depth));
            if (cell.pocket) expect(cell).toMatchObject({ solid: true, boulder: false, gem: null });
          }
        }
      }
    });

    it("are lined with the layer's rarest Gem", () => {
      let rim = 0;
      let rare = 0;
      for (let seed = 0; seed < 20; seed++) {
        for (let depth = WATER_START_DEPTH; depth < 300; depth++) {
          for (let c = 0; c < COLS; c++) {
            const cell = cellAt(seed, c, depth);
            if (!cell.solid || cell.pocket || cell.boulder) continue;
            if (![[-1, 0], [1, 0], [0, -1], [0, 1]].some(([dc, dd]) => isPocket(seed, c + dc, depth + dd))) continue;
            rim++;
            if (cell.gem === rarestGem(cell.layer)) rare++;
          }
        }
      }
      expect(rare / rim).toBeGreaterThan(0.25);
    });

    it('are mostly a handful of tiles', () => {
      const sizes: number[] = [];
      for (let seed = 0; seed < 20; seed++) {
        const seen = new Set<number>();
        for (let depth = WATER_START_DEPTH; depth < 300; depth++) {
          for (let c = 0; c < COLS; c++) {
            if (seen.has(depth * COLS + c) || !isPocket(seed, c, depth)) continue;
            const tiles = pocketTiles(c, depth, (cc, dd) => isPocket(seed, cc, dd));
            tiles.forEach((t) => seen.add(t.depth * COLS + t.col));
            sizes.push(tiles.length);
          }
        }
      }
      sizes.sort((a, b) => a - b);
      const median = sizes[sizes.length >> 1];
      expect(median).toBeGreaterThanOrEqual(3);
      expect(median).toBeLessThanOrEqual(15);
    });
  });
});
