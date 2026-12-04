// Procedural terrain art, drawn into one tileset canvas. No Phaser; plain Canvas 2D.
//
// Rock is drawn from noise that wraps at the tile edges, so neighbouring tiles join without seams
// and the ground reads as one mass instead of a grid of blocks. Tunnel backgrounds come in 16
// versions per layer (one per combination of solid neighbours) with a jagged rock lip and soft
// shadow along each solid side, so dug tunnels look carved rather than cut out square.
import { GEMS, LAYERS, TILE_SIZE } from '../config';
import { createRng } from '../systems/rng';

const S = TILE_SIZE;
export const TILESET_COLS = 16;
export const TILESET_ROWS = 9;
export const ROCK_VARIANTS = 4;
export const BOULDER_VARIANTS = 2;

/** Tile indices in the tileset. */
export const TILE = {
  rock: (layer: number, variant: number) => layer * ROCK_VARIANTS + variant, // 0..19
  boulder: (layer: number, variant: number) => 20 + layer * BOULDER_VARIANTS + variant, // 20..29
  transition: (layer: number) => 30 + layer - 1, // 30..33: the jagged top row of layers 1..4
  gem: (gem: number) => 34 + gem, // 34..39
  damp: (layer: number) => 40 + layer, // 40..44: a hidden Water Pocket, rock with a damp sheen
  water: 45, // a Flood tile
  waterTop: 46, // a Flood tile with the water's surface across its top
  strut: 47, // Shaft Supports, drawn over a braced tunnel
  back: (layer: number, mask: number) => 48 + layer * 16 + mask, // 48..127
  rubble: (layer: number) => 128 + layer, // 128..132: loose ground an Earthquake left
  firstGem: 34,
  lastSolid: 33, // every index up to here collides, plus the damp and Rubble tiles
} as const;

/** Every tile index the CyberRig collides with. */
export const SOLID_TILES = [
  ...Array.from({ length: TILE.lastSolid + 1 }, (_, i) => i),
  ...LAYERS.map((_, layer) => TILE.damp(layer)),
  ...LAYERS.map((_, layer) => TILE.rubble(layer)),
];

/** Where the water's surface sits in a waterTop tile, in px from its top. */
export const WATERLINE = 12;

/** Neighbour bits for tunnel backgrounds: set when that neighbour is solid rock. */
export const MASK = { up: 1, right: 2, down: 4, left: 8 } as const;

type RGB = [number, number, number];

interface LayerStyle {
  dark: number;
  light: number;
  vein: number | null;
  veinWidth: number; // 0..1, how much of the ridge counts as vein
  veinGlow: boolean;
  strata: number; // strength of horizontal banding
  pebbles: number; // pebbles per tile variant
}

const STYLES: LayerStyle[] = [
  { dark: 0x7a2e14, light: 0xe8834f, vein: null, veinWidth: 0, veinGlow: false, strata: 0.05, pebbles: 5 }, // regolith
  { dark: 0x2a2224, light: 0x7d6e6e, vein: 0x8a7a72, veinWidth: 0.05, veinGlow: false, strata: 0.09, pebbles: 3 }, // basalt
  { dark: 0x4f7c92, light: 0xe2f4fb, vein: 0xf7fdff, veinWidth: 0.06, veinGlow: false, strata: 0.03, pebbles: 1 }, // ice
  { dark: 0x3e170f, light: 0xa85438, vein: 0xd84a2a, veinWidth: 0.07, veinGlow: false, strata: 0.06, pebbles: 3 }, // iron-rich
  { dark: 0x1c0a0f, light: 0x5c2a33, vein: 0xff7a1a, veinWidth: 0.08, veinGlow: true, strata: 0.04, pebbles: 2 }, // ancient core
];

// ---------- colour helpers ----------

const rgb = (c: number): RGB => [(c >> 16) & 0xff, (c >> 8) & 0xff, c & 0xff];
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const scale = (a: RGB, f: number): RGB => [a[0] * f, a[1] * f, a[2] * f];
const css = (c: RGB, alpha = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${alpha})`;
const clamp01 = (t: number) => Math.max(0, Math.min(1, t));

// ---------- tile-periodic value noise ----------

/** Noise over a SxS tile that wraps at the edges (so tiles join seamlessly). Values in 0..1. */
function periodicNoise(seed: number, octaves: Array<[cells: number, amp: number]>): Float32Array {
  const out = new Float32Array(S * S);
  const rng = createRng(seed);
  let total = 0;
  for (const [cells, amp] of octaves) {
    total += amp;
    const lattice = Array.from({ length: cells * cells }, () => rng());
    const at = (i: number, j: number) => lattice[((j % cells) + cells) % cells * cells + (((i % cells) + cells) % cells)];
    const step = S / cells;
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const gx = x / step;
        const gy = y / step;
        const i = Math.floor(gx);
        const j = Math.floor(gy);
        const fx = gx - i;
        const fy = gy - j;
        const sx = fx * fx * (3 - 2 * fx);
        const sy = fy * fy * (3 - 2 * fy);
        const top = at(i, j) + (at(i + 1, j) - at(i, j)) * sx;
        const bottom = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * sx;
        out[y * S + x] += (top + (bottom - top) * sy) * amp;
      }
    }
  }
  for (let k = 0; k < out.length; k++) out[k] /= total;
  return out;
}

/**
 * The colour of a layer's rock at each pixel of a tile: noise, strata and veins.
 * `pattern` picks a different noise for the same layer (0 is the shared base).
 */
function rockField(layer: number, pattern = 0): RGB[] {
  const style = STYLES[layer];
  const base = rgb(LAYERS[layer].color);
  const dark = rgb(style.dark);
  const light = rgb(style.light);
  const seed = layer * 101 + pattern * 7001;
  const n1 = periodicNoise(seed + 1, [[4, 0.5], [8, 0.3], [16, 0.2]]);
  const n2 = periodicNoise(seed + 2, [[2, 0.6], [4, 0.4]]);
  const n3 = periodicNoise(seed + 3, [[4, 0.6], [8, 0.4]]);
  const out: RGB[] = [];
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const k = y * S + x;
      const t = clamp01((n1[k] - 0.5) * 1.8 + 0.5);
      let c = t < 0.5 ? mix(dark, base, t * 2) : mix(base, light, (t - 0.5) * 2);
      // horizontal strata, warped by noise; 3 bands per tile keeps it periodic
      const band = Math.sin(((y * 3) / S) * Math.PI * 2 + n2[k] * 5);
      c = scale(c, 1 + band * style.strata);
      if (style.vein !== null) {
        const ridge = 1 - Math.abs(n3[k] * 2 - 1); // 1 on the ridge lines
        const v = clamp01((ridge - (1 - style.veinWidth)) / style.veinWidth);
        if (v > 0) c = mix(c, rgb(style.vein), style.veinGlow ? Math.min(1, v * 1.4) : v * 0.85);
      }
      out.push(c);
    }
  }
  return out;
}

/** A jagged edge profile along a tile side: periodic, so neighbouring tiles' lips line up. */
function lipDepth(t: number, phase: number): number {
  return Math.max(2, 5 + 3 * Math.sin((t / S) * Math.PI * 4 + phase) + 2 * Math.sin((t / S) * Math.PI * 10 + phase * 2.3));
}

// ---------- drawing ----------

function tileOrigin(index: number): [number, number] {
  return [(index % TILESET_COLS) * S, Math.floor(index / TILESET_COLS) * S];
}

let fieldCanvas: HTMLCanvasElement | null = null;
function fieldCtx(): CanvasRenderingContext2D {
  if (!fieldCanvas) {
    fieldCanvas = document.createElement('canvas');
    fieldCanvas.width = fieldCanvas.height = S;
  }
  return fieldCanvas.getContext('2d')!;
}

function putField(ctx: CanvasRenderingContext2D, index: number, pixel: (x: number, y: number) => RGB) {
  const img = fieldCtx().createImageData(S, S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const c = pixel(x, y);
      const k = (y * S + x) * 4;
      img.data[k] = c[0];
      img.data[k + 1] = c[1];
      img.data[k + 2] = c[2];
      img.data[k + 3] = 255;
    }
  }
  const [ox, oy] = tileOrigin(index);
  // putImageData ignores the canvas transform, so go through a tile-sized canvas and drawImage,
  // which the tileset's scale (RENDER_SCALE) applies to: smooth noise upscales cleanly.
  fieldCtx().putImageData(img, 0, 0);
  ctx.drawImage(fieldCanvas!, ox, oy);
}

/** Pebbles and chips inside a tile, kept away from the edges so they never break the seams. */
function drawPebbles(ctx: CanvasRenderingContext2D, index: number, layer: number, variant: number) {
  const style = STYLES[layer];
  const rng = createRng(1000 + layer * 17 + variant * 7919);
  const [ox, oy] = tileOrigin(index);
  const count = style.pebbles + Math.floor(rng() * 3) - 1;
  for (let i = 0; i < count; i++) {
    const r = 2.5 + rng() * 4.5;
    const x = ox + 10 + rng() * (S - 20);
    const y = oy + 10 + rng() * (S - 20);
    const shade = rng() < 0.5 ? style.dark : style.light;
    ctx.fillStyle = css(rgb(shade), 0.75);
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * (0.6 + rng() * 0.3), rng() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.35, 0, Math.PI * 2);
    ctx.fill();
  }
  // an occasional hairline crack
  if (variant === 3) {
    ctx.strokeStyle = css(rgb(style.dark), 0.6);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    let x = ox + 14 + rng() * 10;
    let y = oy + 14 + rng() * 10;
    ctx.moveTo(x, y);
    for (let s = 0; s < 4; s++) {
      x += 6 + rng() * 6;
      y += (rng() - 0.3) * 10;
      ctx.lineTo(Math.min(x, ox + S - 10), Math.min(Math.max(y, oy + 10), oy + S - 10));
    }
    ctx.stroke();
  }
}

function drawBoulder(ctx: CanvasRenderingContext2D, index: number, field: RGB[], variant: number) {
  putField(ctx, index, (x, y) => scale(field[y * S + x], 0.8));
  const [ox, oy] = tileOrigin(index);
  const rng = createRng(5000 + index);
  const cx = ox + S / 2 + (rng() - 0.5) * 3;
  const cy = oy + S / 2 + 1;
  const points: Array<[number, number]> = [];
  const lumps = 9 + variant * 2;
  for (let i = 0; i < lumps; i++) {
    const a = (i / lumps) * Math.PI * 2;
    const r = S * 0.43 + (rng() - 0.5) * 6;
    points.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.94]);
  }
  const path = () => {
    ctx.beginPath();
    points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.closePath();
  };
  // shadow
  ctx.save();
  ctx.translate(2, 4);
  path();
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fill();
  ctx.restore();
  // body: cool granite, clearly different from every layer's warm rock
  path();
  const grad = ctx.createRadialGradient(cx - 9, cy - 11, 3, cx, cy, S * 0.5);
  grad.addColorStop(0, '#9aa2ad');
  grad.addColorStop(0.55, '#5b626d');
  grad.addColorStop(1, '#2f333a');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#16181c';
  ctx.stroke();
  // speckles and cracks
  ctx.save();
  path();
  ctx.clip();
  for (let i = 0; i < 26; i++) {
    ctx.fillStyle = rng() < 0.5 ? 'rgba(20,22,26,0.5)' : 'rgba(210,216,224,0.35)';
    ctx.fillRect(ox + 8 + rng() * (S - 16), oy + 8 + rng() * (S - 16), 2, 2);
  }
  ctx.strokeStyle = 'rgba(15,16,20,0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - 4, cy - 18);
  ctx.lineTo(cx + 2, cy - 6);
  ctx.lineTo(cx - 3, cy + 4);
  ctx.lineTo(cx + 6, cy + 16);
  ctx.stroke();
  ctx.restore();
}

function drawGem(ctx: CanvasRenderingContext2D, index: number, gem: number) {
  const def = GEMS[gem];
  const [ox, oy] = tileOrigin(index);
  const x = ox + S / 2;
  const y = oy + S / 2;
  const r = 18 + gem * 1.2;
  const c = rgb(def.color);
  // a dark socket, so the Gem looks embedded in the rock
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(x + 1, y + 2, r * 0.95, r * 0.85, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.shadowColor = css(c);
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.lineTo(x + r * 0.85, y - r * 0.2);
  ctx.lineTo(x, y + r);
  ctx.lineTo(x - r * 0.85, y - r * 0.2);
  ctx.closePath();
  ctx.fillStyle = css(c);
  ctx.fill();
  ctx.restore();
  ctx.lineWidth = 3;
  ctx.strokeStyle = css(scale(c, 0.45));
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - r * 0.85, y - r * 0.2);
  ctx.lineTo(x + r * 0.85, y - r * 0.2);
  ctx.moveTo(x, y - r);
  ctx.lineTo(x, y + r);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = css(scale(c, 0.7));
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.moveTo(x - r * 0.15, y - r * 0.8);
  ctx.lineTo(x - r * 0.55, y - r * 0.25);
  ctx.lineTo(x - r * 0.15, y - r * 0.25);
  ctx.closePath();
  ctx.fill();
}

/** Rock with a hidden Water Pocket behind it: darker, cooler, with a few glistening drops. Subtle on purpose. */
function drawDamp(ctx: CanvasRenderingContext2D, index: number, field: RGB[], layer: number) {
  putField(ctx, index, (x, y) => mix(scale(field[y * S + x], 0.8), [40, 70, 110], 0.14));
  const [ox, oy] = tileOrigin(index);
  const rng = createRng(7100 + layer);
  // dark seep streaks running down
  ctx.strokeStyle = 'rgba(10,20,40,0.28)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 3; i++) {
    const x = ox + 12 + rng() * (S - 24);
    const y = oy + 8 + rng() * 20;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + (rng() - 0.5) * 8, y + 14, x + (rng() - 0.5) * 6, y + 22 + rng() * 14);
    ctx.stroke();
  }
  // glistening drops
  for (let i = 0; i < 4; i++) {
    const x = ox + 10 + rng() * (S - 20);
    const y = oy + 10 + rng() * (S - 20);
    const r = 1.8 + rng() * 1.6;
    ctx.fillStyle = 'rgba(150,200,255,0.55)';
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 1.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.fillRect(x - r * 0.5, y - r * 0.7, 1.5, 1.5);
  }
}

/** Rubble: loose, chunky blocks of the layer's rock with dark gaps between them. */
function drawRubble(ctx: CanvasRenderingContext2D, index: number, field: RGB[], layer: number) {
  putField(ctx, index, (x, y) => scale(field[y * S + x], 0.32));
  const [ox, oy] = tileOrigin(index);
  const rng = createRng(9300 + layer);
  const base = rgb(LAYERS[layer].color);
  // a loose grid of tilted chunks, so the whole tile is covered with only thin gaps
  for (let gy = 0; gy < 3; gy++) {
    for (let gx = 0; gx < 3; gx++) {
      const cx = ox + 11 + gx * 21 + (rng() - 0.5) * 6;
      const cy = oy + 11 + gy * 21 + (rng() - 0.5) * 6;
      const r = 10 + rng() * 3;
      const sides = 5 + Math.floor(rng() * 2);
      const turn = rng() * Math.PI;
      const shade = 0.75 + rng() * 0.45;
      const c = scale(mix(base, field[Math.floor(cy - oy) * S + Math.floor(cx - ox)], 0.5), shade);
      ctx.beginPath();
      for (let i = 0; i < sides; i++) {
        const a = turn + (i / sides) * Math.PI * 2;
        const rr = r * (0.8 + rng() * 0.3);
        const px = cx + Math.cos(a) * rr;
        const py = cy + Math.sin(a) * rr;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = `rgb(${c[0]},${c[1]},${c[2]})`;
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.5)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      // a lit top edge
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.fillRect(cx - r * 0.4, cy - r * 0.6, r * 0.7, 2);
    }
  }
}

/** Shaft Supports: two steel posts and a crossbeam, on a see-through tile over the tunnel. */
function drawStrut(ctx: CanvasRenderingContext2D, index: number) {
  const [ox, oy] = tileOrigin(index);
  ctx.clearRect(ox, oy, S, S);
  const beam = (x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = '#7f8891';
    ctx.fillRect(ox + x, oy + y, w, h);
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    if (w < h) ctx.fillRect(ox + x + 1, oy + y, 2, h);
    else ctx.fillRect(ox + x, oy + y + 1, w, 2);
    ctx.strokeStyle = '#2b2f33';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(ox + x + 0.75, oy + y + 0.75, w - 1.5, h - 1.5);
  };
  beam(2, 0, 8, S);
  beam(S - 10, 0, 8, S);
  beam(2, 2, S - 4, 7);
  // hazard stripes on the crossbeam and bolts where it meets the posts
  ctx.save();
  ctx.beginPath();
  ctx.rect(ox + 11, oy + 3, S - 22, 5);
  ctx.clip();
  for (let x = 0; x < S; x += 10) {
    ctx.fillStyle = '#ffc400';
    ctx.beginPath();
    ctx.moveTo(ox + x, oy + 8);
    ctx.lineTo(ox + x + 5, oy + 3);
    ctx.lineTo(ox + x + 10, oy + 3);
    ctx.lineTo(ox + x + 5, oy + 8);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = '#2b2f33';
  for (const x of [6, S - 6]) {
    ctx.beginPath();
    ctx.arc(ox + x, oy + 5.5, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Flood water: opaque here, the layer that shows it is drawn see-through. `top`: has the surface. */
function drawWater(ctx: CanvasRenderingContext2D, index: number, top: boolean) {
  const [ox, oy] = tileOrigin(index);
  ctx.clearRect(ox, oy, S, S);
  const y0 = top ? WATERLINE : 0;
  const grad = ctx.createLinearGradient(0, oy, 0, oy + S);
  grad.addColorStop(0, '#3f8fd6');
  grad.addColorStop(1, '#1d4f8f');
  ctx.fillStyle = grad;
  ctx.fillRect(ox, oy + y0, S, S - y0);
  // soft ripples (periodic across the tile, so neighbours join)
  ctx.strokeStyle = 'rgba(160,215,255,0.35)';
  ctx.lineWidth = 2;
  for (const [y, phase] of [[24, 0], [44, 2]] as const) {
    if (y < y0 + 4) continue;
    ctx.beginPath();
    for (let x = 0; x <= S; x += 4) {
      const yy = oy + y + Math.sin((x / S) * Math.PI * 4 + phase) * 2;
      if (x === 0) ctx.moveTo(ox + x, yy);
      else ctx.lineTo(ox + x, yy);
    }
    ctx.stroke();
  }
  if (top) {
    ctx.fillStyle = '#bfe6ff';
    ctx.fillRect(ox, oy + WATERLINE, S, 3);
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    for (let x = 6; x < S; x += 22) ctx.fillRect(ox + x, oy + WATERLINE + 5, 8, 2);
  }
}

const LIP_PHASE = { up: 0.4, right: 1.9, down: 3.1, left: 4.6 };

/** A tunnel background: dark rock, with a jagged lip and soft shadow along each solid side. */
function drawBack(ctx: CanvasRenderingContext2D, index: number, field: RGB[], mask: number) {
  putField(ctx, index, (x, y) => {
    const rock = field[y * S + x];
    let color = scale(mix(rock, [20, 14, 18], 0.2), 0.3);
    let shade = 1;
    const sides: Array<[number, number, number]> = []; // [bit, distance to edge, position along edge]
    if (mask & MASK.up) sides.push([LIP_PHASE.up, y, x]);
    if (mask & MASK.down) sides.push([LIP_PHASE.down, S - 1 - y, x]);
    if (mask & MASK.left) sides.push([LIP_PHASE.left, x, y]);
    if (mask & MASK.right) sides.push([LIP_PHASE.right, S - 1 - x, y]);
    for (const [phase, dist, along] of sides) {
      const lip = lipDepth(along, phase);
      if (dist < lip) {
        // the rock lip itself, darker toward its broken edge
        const edge = lip - dist < 2 ? 0.45 : 0.72 + 0.2 * (dist / lip);
        return scale(rock, Math.min(1, edge));
      }
      shade = Math.min(shade, 0.45 + 0.55 * clamp01((dist - lip) / 14));
    }
    color = scale(color, shade);
    return color;
  });
}

/** Draws every terrain tile into ctx (a TILESET_COLS x TILESET_ROWS grid of TILE_SIZE tiles). */
export function drawTileset(ctx: CanvasRenderingContext2D) {
  const fields = LAYERS.map((_, i) => rockField(i));

  LAYERS.forEach((_, layer) => {
    const field = fields[layer];
    for (let v = 0; v < ROCK_VARIANTS; v++) {
      // Each variant has its own pattern inside, fading into the shared base field near the
      // edges. Edges always match (so no seams), but the middles differ (so no visible repeat).
      const inner = rockField(layer, v + 1);
      putField(ctx, TILE.rock(layer, v), (x, y) => {
        const edge = Math.min(x, y, S - 1 - x, S - 1 - y);
        const w = clamp01((edge - 4) / 14);
        return mix(field[y * S + x], inner[y * S + x], w * w * (3 - 2 * w));
      });
      if (v > 0) drawPebbles(ctx, TILE.rock(layer, v), layer, v);
    }
    drawDamp(ctx, TILE.damp(layer), field, layer);
    drawRubble(ctx, TILE.rubble(layer), field, layer);
    for (let v = 0; v < BOULDER_VARIANTS; v++) drawBoulder(ctx, TILE.boulder(layer, v), field, v);
    for (let mask = 0; mask < 16; mask++) drawBack(ctx, TILE.back(layer, mask), field, mask);

    if (layer > 0) {
      // The first row of a new layer: the layer above reaches down in a jagged band.
      const above = fields[layer - 1];
      putField(ctx, TILE.transition(layer), (x, y) => {
        const edge = 7 + 5 * Math.sin((x / S) * Math.PI * 4 + layer) + 3 * Math.sin((x / S) * Math.PI * 10 + layer * 3);
        if (y < edge - 1.5) return above[y * S + x];
        if (y < edge + 1.5) return scale(field[y * S + x], 0.45);
        return field[y * S + x];
      });
    }
  });

  GEMS.forEach((_, i) => drawGem(ctx, TILE.gem(i), i));
  drawWater(ctx, TILE.water, false);
  drawWater(ctx, TILE.waterTop, true);
  drawStrut(ctx, TILE.strut);
}
