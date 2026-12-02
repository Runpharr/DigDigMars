import Phaser from 'phaser';
import { GEMS, LAYERS, RIG_SIZE, TILE_SIZE } from '../config';
import { REG } from '../events';
import { createRng, randomSeed } from '../systems/rng';
import { loadProfile } from '../systems/save';

// Tile indices in the generated 'tiles' texture.
export const TILE = {
  rock: (layer: number) => layer, // 0..4
  back: (layer: number) => 5 + layer, // 5..9, the dark wall behind dug-out tunnels
  gem: (gem: number) => 10 + gem, // 10..15
  firstGem: 10,
} as const;

const css = (c: number) => '#' + c.toString(16).padStart(6, '0');
const shade = (c: number, f: number) => {
  const ch = (shift: number) => Math.max(0, Math.min(255, Math.round(((c >> shift) & 0xff) * f)));
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
};

/**
 * Loads saved progress and builds the placeholder art in code (no image files yet).
 * Real art can replace these textures later by loading an atlas here under the same keys.
 */
export class PreloadScene extends Phaser.Scene {
  constructor() {
    super('Preload');
  }

  create() {
    this.registry.set(REG.profile, loadProfile(window.localStorage, randomSeed()));
    this.registry.set(REG.stick, { x: 0, y: 0 });
    this.makeTiles();
    this.makeRig();
    this.makePixel();
    this.scene.start('Menu');
  }

  private makeTiles() {
    const T = TILE_SIZE;
    const tex = this.textures.createCanvas('tiles', T * 16, T)!;
    const ctx = tex.getContext();

    LAYERS.forEach((layer, i) => {
      this.drawRock(ctx, TILE.rock(i) * T, layer.color, i, 1);
      this.drawRock(ctx, TILE.back(i) * T, shade(layer.color, 0.32), i + 10, 0.5);
    });

    GEMS.forEach((gem, i) => {
      const x = TILE.gem(i) * T + T / 2;
      const y = T / 2;
      const r = 18 + i * 1.2;
      ctx.save();
      ctx.shadowColor = css(gem.color);
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.moveTo(x, y - r);
      ctx.lineTo(x + r * 0.85, y - r * 0.2);
      ctx.lineTo(x, y + r);
      ctx.lineTo(x - r * 0.85, y - r * 0.2);
      ctx.closePath();
      ctx.fillStyle = css(gem.color);
      ctx.fill();
      ctx.restore();
      ctx.lineWidth = 3;
      ctx.strokeStyle = css(shade(gem.color, 0.45));
      ctx.stroke();
      // facets and highlight
      ctx.beginPath();
      ctx.moveTo(x - r * 0.85, y - r * 0.2);
      ctx.lineTo(x + r * 0.85, y - r * 0.2);
      ctx.moveTo(x, y - r);
      ctx.lineTo(x, y + r);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = css(shade(gem.color, 0.7));
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.moveTo(x - r * 0.15, y - r * 0.8);
      ctx.lineTo(x - r * 0.55, y - r * 0.25);
      ctx.lineTo(x - r * 0.15, y - r * 0.25);
      ctx.closePath();
      ctx.fill();
    });

    tex.refresh();
  }

  private drawRock(ctx: CanvasRenderingContext2D, x0: number, color: number, seed: number, contrast: number) {
    const T = TILE_SIZE;
    const rng = createRng(seed * 977 + 13);
    ctx.fillStyle = css(color);
    ctx.fillRect(x0, 0, T, T);
    for (let i = 0; i < 34; i++) {
      const light = rng() < 0.5;
      ctx.fillStyle = css(shade(color, light ? 1 + 0.25 * contrast : 1 - 0.3 * contrast));
      const s = 3 + Math.floor(rng() * 6);
      ctx.fillRect(x0 + Math.floor(rng() * (T - s)), Math.floor(rng() * (T - s)), s, s);
    }
    // a darker edge so neighbouring tiles read as separate blocks
    ctx.strokeStyle = css(shade(color, 1 - 0.35 * contrast));
    ctx.lineWidth = 2;
    ctx.strokeRect(x0 + 1, 1, T - 2, T - 2);
  }

  private makeRig() {
    const S = RIG_SIZE;
    const tex = this.textures.createCanvas('rig', S, S)!;
    const ctx = tex.getContext();
    // drill bit (points down)
    ctx.fillStyle = '#9aa3ad';
    ctx.beginPath();
    ctx.moveTo(S * 0.28, S * 0.62);
    ctx.lineTo(S * 0.72, S * 0.62);
    ctx.lineTo(S * 0.5, S);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#5b636b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(S * 0.36, S * 0.72);
    ctx.lineTo(S * 0.64, S * 0.72);
    ctx.moveTo(S * 0.42, S * 0.84);
    ctx.lineTo(S * 0.58, S * 0.84);
    ctx.stroke();
    // body
    ctx.fillStyle = '#f2f2ee';
    ctx.strokeStyle = '#2b2b2b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(S * 0.08, S * 0.06, S * 0.84, S * 0.6, 10);
    ctx.fill();
    ctx.stroke();
    // orange stripe
    ctx.fillStyle = '#ff7a1a';
    ctx.fillRect(S * 0.1, S * 0.46, S * 0.8, S * 0.08);
    // cockpit window
    ctx.fillStyle = '#39c6ff';
    ctx.beginPath();
    ctx.arc(S * 0.5, S * 0.28, S * 0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath();
    ctx.arc(S * 0.46, S * 0.24, S * 0.04, 0, Math.PI * 2);
    ctx.fill();
    tex.refresh();
  }

  private makePixel() {
    const g = this.make.graphics({ x: 0, y: 0 }, false);
    g.fillStyle(0xffffff);
    g.fillRect(0, 0, 6, 6);
    g.generateTexture('pixel', 6, 6);
    g.destroy();
  }
}
