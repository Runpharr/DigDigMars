// Generates a Drill Site's ground from a seed. Pure logic: no Phaser.
import {
  BOULDER_CHANCE_MAX, BOULDER_CHANCE_PER_M, BOULDER_CHANCE_START, BOULDER_CLUMP_SHARE,
  BOULDER_START_DEPTH, CAVE_START_DEPTH, CAVE_THRESHOLD, GEMS, LAYERS, NO_GEM_DEPTH,
  type GemId, type LayerDef,
} from '../config';
import { hash3 } from './rng';

export interface Cell {
  layer: number; // index into LAYERS
  solid: boolean;
  boulder: boolean; // solid rock that can't be drilled
  gem: GemId | null;
}

const CAVE_SALT = 0x5eedcafe;
const GEM_SALT = 0x6e3b10c;
const BOULDER_SALT = 0xb0b1de5;
const CLUMP_SALT = 0xc1a3b5;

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

/** Chance that a tile at this depth is a Boulder. Zero above BOULDER_START_DEPTH. */
export function boulderChance(depth: number): number {
  if (depth < BOULDER_START_DEPTH) return 0;
  return Math.min(BOULDER_CHANCE_MAX, BOULDER_CHANCE_START + (depth - BOULDER_START_DEPTH) * BOULDER_CHANCE_PER_M);
}

/** Smooth value noise on a 3-tile lattice, 0..1. */
function caveNoise(seed: number, col: number, depth: number): number {
  const cell = 3;
  const gx = col / cell;
  const gy = depth / cell;
  const i = Math.floor(gx);
  const j = Math.floor(gy);
  const fx = gx - i;
  const fy = gy - j;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const at = (a: number, b: number) => hash3(seed ^ CAVE_SALT, a, b);
  const top = at(i, j) + (at(i + 1, j) - at(i, j)) * sx;
  const bottom = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * sx;
  return top + (bottom - top) * sy;
}

function isBoulder(seed: number, col: number, depth: number): boolean {
  const chance = boulderChance(depth);
  if (chance === 0) return false;
  if (hash3(seed ^ BOULDER_SALT, col, depth) < chance) return true;
  // Clumps: some 2x2 blocks are mostly Boulder, so they read as big rocks rather than speckles.
  return (
    hash3(seed ^ CLUMP_SALT, col >> 1, depth >> 1) < chance * BOULDER_CLUMP_SHARE &&
    hash3(seed ^ CLUMP_SALT ^ 0xff, col, depth) < 0.75
  );
}

/** The ground at one tile. Same seed, column and depth always give the same Cell. */
export function cellAt(seed: number, col: number, depth: number): Cell {
  const layer = layerIndexAt(depth);

  // Caves: smooth noise above a threshold, so they form irregular pockets rather than speckles or squares.
  if (depth >= CAVE_START_DEPTH && caveNoise(seed, col, depth) > CAVE_THRESHOLD) {
    return { layer, solid: false, boulder: false, gem: null };
  }

  if (isBoulder(seed, col, depth)) return { layer, solid: true, boulder: true, gem: null };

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
  return { layer, solid: true, boulder: false, gem };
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
