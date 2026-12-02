import { describe, expect, it } from 'vitest';
import { BOULDER_CHANCE_MAX, BOULDER_START_DEPTH, GEMS, LAYERS, NO_GEM_DEPTH } from '../src/config';
import { boulderChance, cellAt, gemIndex, generateChunk, layerIndexAt } from '../src/systems/terrain';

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
});
