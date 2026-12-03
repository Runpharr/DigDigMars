// Generates a Drill Site's ground from a seed. Pure logic: no Phaser.
import {
  BOULDER_CHANCE_MAX, BOULDER_CHANCE_PER_M, BOULDER_CHANCE_START, BOULDER_CLUMP_SHARE,
  BOULDER_START_DEPTH, CAVE_START_DEPTH, CAVE_THRESHOLD, GEMS, LAYERS, NO_GEM_DEPTH, RIM_GEM_CHANCE,
  WATER_START_DEPTH, WATER_THRESHOLD, type GemId, type LayerDef,
} from '../config';
import { hash3 } from './rng';

export interface Cell {
  layer: number; // index into LAYERS
  solid: boolean;
  boulder: boolean; // solid rock that can't be drilled
  pocket: boolean; // part of a hidden Water Pocket: looks like damp rock until drilled into
  gem: GemId | null;
}

const CAVE_SALT = 0x5eedcafe;
const GEM_SALT = 0x6e3b10c;
const BOULDER_SALT = 0xb0b1de5;
const CLUMP_SALT = 0xc1a3b5;
const WATER_SALT = 0x3a7e5;
const RIM_SALT = 0x51de;
const RUBBLE_SALT = 0x7ab61e;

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

/** Smooth value noise on a `cell`-tile lattice, 0..1. */
function smoothNoise(seed: number, col: number, depth: number, cell: number): number {
  const gx = col / cell;
  const gy = depth / cell;
  const i = Math.floor(gx);
  const j = Math.floor(gy);
  const fx = gx - i;
  const fy = gy - j;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const at = (a: number, b: number) => hash3(seed, a, b);
  const top = at(i, j) + (at(i + 1, j) - at(i, j)) * sx;
  const bottom = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * sx;
  return top + (bottom - top) * sy;
}

const isCave = (seed: number, col: number, depth: number) =>
  depth >= CAVE_START_DEPTH && smoothNoise(seed ^ CAVE_SALT, col, depth, 3) > CAVE_THRESHOLD;

/** Is this tile part of a Water Pocket? (Caves win: a pocket never sits in open space.) */
export function isPocket(seed: number, col: number, depth: number): boolean {
  return (
    depth >= WATER_START_DEPTH &&
    smoothNoise(seed ^ WATER_SALT, col, depth, 4) > WATER_THRESHOLD &&
    !isCave(seed, col, depth)
  );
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
  if (isCave(seed, col, depth)) return { layer, solid: false, boulder: false, pocket: false, gem: null };
  if (isPocket(seed, col, depth)) return { layer, solid: true, boulder: false, pocket: true, gem: null };
  if (isBoulder(seed, col, depth)) return { layer, solid: true, boulder: true, pocket: false, gem: null };

  let gem: GemId | null = null;
  const rim = [[-1, 0], [1, 0], [0, -1], [0, 1]].some(([dc, dd]) => isPocket(seed, col + dc, depth + dd));
  if (rim && hash3(seed ^ RIM_SALT, col, depth) < RIM_GEM_CHANCE) {
    // Rock around a Water Pocket often holds the layer's rarest Gem.
    gem = rarestGem(layer);
  } else if (depth >= NO_GEM_DEPTH) {
    gem = rollGem(layer, hash3(seed ^ GEM_SALT, col, depth));
  }
  return { layer, solid: true, boulder: false, pocket: false, gem };
}

/** A tile an Earthquake filled back in. Its Gems are rolled anew after every Earthquake. */
export function rubbleCell(seed: number, quakes: number, col: number, depth: number): Cell {
  const layer = layerIndexAt(depth);
  const gem = depth >= NO_GEM_DEPTH ? rollGem(layer, hash3(seed ^ RUBBLE_SALT ^ Math.imul(quakes, 0x9e3779b1), col, depth)) : null;
  return { layer, solid: true, boulder: false, pocket: false, gem };
}

/** Which of a layer's Gems (if any) a roll in [0, 1) lands on. */
function rollGem(layer: number, roll: number): GemId | null {
  for (const { gem, chance } of LAYERS[layer].gems) {
    if (roll < chance) return gem;
    roll -= chance;
  }
  return null;
}

/** The most valuable Gem a layer can hold. */
export function rarestGem(layer: number): GemId {
  const value = (id: GemId) => GEMS[gemIndex(id)].value;
  return LAYERS[layer].gems.map((g) => g.gem).reduce((a, b) => (value(b) > value(a) ? b : a));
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
