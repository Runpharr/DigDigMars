import { describe, expect, it } from 'vitest';
import { GEMS, LAYERS, NO_GEM_DEPTH } from '../src/config';
import { cellAt, gemIndex, generateChunk, layerIndexAt } from '../src/systems/terrain';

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
        expect(cellAt(5, c, depth)).toMatchObject({ solid: true, gem: null });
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
