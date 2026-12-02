// Generates a Drill Site's ground from a seed. Pure logic: no Phaser.
import {
  CAVE_CHANCE, CAVE_START_DEPTH, GEMS, LAYERS, NO_GEM_DEPTH,
  type GemId, type LayerDef,
} from '../config';
import { hash3 } from './rng';

export interface Cell {
  layer: number; // index into LAYERS
  solid: boolean;
  gem: GemId | null;
}

const CAVE_SALT = 0x5eedcafe;
const GEM_SALT = 0x6e3b10c;

/** Which layer a depth (0 = the Surface row) belongs to. The last layer goes on forever. */
export function layerIndexAt(depth: number): number {
  let index = 0;
  for (let i = 0; i < LAYERS.length; i++) {
    if (depth >= LAYERS[i].startDepth) index = i;
  }
  return index;
}

export function layerAt(depth: number): LayerDef {
  return LAYERS[layerIndexAt(depth)];
}

/** The ground at one tile. Same seed, column and depth always give the same Cell. */
export function cellAt(seed: number, col: number, depth: number): Cell {
  const layer = layerIndexAt(depth);

  // Caves: open pockets made of 2x2 blocks, so they read as rooms rather than noise.
  if (depth >= CAVE_START_DEPTH && hash3(seed ^ CAVE_SALT, col >> 1, depth >> 1) < CAVE_CHANCE) {
    return { layer, solid: false, gem: null };
  }

  let gem: GemId | null = null;
  if (depth >= NO_GEM_DEPTH) {
    let roll = hash3(seed ^ GEM_SALT, col, depth);
    for (const { gem: id, chance } of LAYERS[layer].gems) {
      if (roll < chance) {
        gem = id;
        break;
      }
      roll -= chance;
    }
  }
  return { layer, solid: true, gem };
}

/** A block of rows, starting at depth chunkIndex * rows. */
export function generateChunk(seed: number, chunkIndex: number, cols: number, rows: number): Cell[][] {
  const out: Cell[][] = [];
  for (let r = 0; r < rows; r++) {
    const depth = chunkIndex * rows + r;
    const row: Cell[] = [];
    for (let c = 0; c < cols; c++) row.push(cellAt(seed, c, depth));
    out.push(row);
  }
  return out;
}

export function gemIndex(id: GemId): number {
  return GEMS.findIndex((g) => g.id === id);
}
