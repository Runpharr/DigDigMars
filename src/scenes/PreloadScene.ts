import Phaser from 'phaser';
import { DARKNESS_SCALE, GAME_HEIGHT, GAME_WIDTH, RENDER_SCALE, TILE_SIZE } from '../config';
import {
  BOSS_FIGURE_H, BOSS_FIGURE_W, BOSS_PORTRAIT, drawBossFigure, drawBossPortrait, drawRocket, ROCKET_H, ROCKET_W,
} from '../art/bossArt';
import { drawTileset, TILESET_COLS, TILESET_ROWS } from '../art/tileArt';
import { ensureRigTexture } from '../entities/rigTexture';
import { REG } from '../events';
import type { Profile } from '../systems/profile';
import { randomSeed } from '../systems/rng';
import { checkMilestones } from '../systems/milestones';
import { refreshMissions } from '../systems/missions';
import { loadProfile } from '../systems/save';
import { loadSettings } from '../systems/settings';
import { sfx } from '../audio/sfx';

/**
 * Loads saved progress and builds the art in code (no image files yet).
 * Real art can replace these textures later by loading an atlas here under the same keys.
 */
export class PreloadScene extends Phaser.Scene {
  constructor() {
    super('Preload');
  }

  create() {
    const profile = loadProfile(window.localStorage, randomSeed());
    refreshMissions(profile, new Date());
    checkMilestones(profile); // saves from before Milestones get credit for what they've already done
    this.registry.set(REG.profile, profile);
    this.registry.set(REG.stick, { x: 0, y: 0 });
    sfx.setMode(loadSettings(window.localStorage).sound);
    sfx.attach(this.sound);

    // Drawn at RENDER_SCALE: the tilemap uses tiles this big on layers scaled back down.
    const tiles = this.textures.createCanvas('tiles', TILESET_COLS * TILE_SIZE * RENDER_SCALE, TILESET_ROWS * TILE_SIZE * RENDER_SCALE)!;
    const tctx = tiles.getContext();
    tctx.scale(RENDER_SCALE, RENDER_SCALE);
    tctx.imageSmoothingQuality = 'high';
    drawTileset(tctx);
    tiles.refresh();

    ensureRigTexture(this, (profile as Profile).upgrades);
    this.makePixel();
    this.makeDarkness();
    this.makeCanvas('boss-portrait', BOSS_PORTRAIT, BOSS_PORTRAIT, drawBossPortrait);
    this.makeCanvas('boss-figure', BOSS_FIGURE_W, BOSS_FIGURE_H, drawBossFigure);
    this.makeCanvas('rocket', ROCKET_W, ROCKET_H, drawRocket);
    this.scene.start('Menu');
  }

  /** Art drawn at RENDER_SCALE for sharpness; images using it are shown at 1 / RENDER_SCALE. */
  private makeCanvas(key: string, w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
    const tex = this.textures.createCanvas(key, w * RENDER_SCALE, h * RENDER_SCALE)!;
    const ctx = tex.getContext();
    ctx.scale(RENDER_SCALE, RENDER_SCALE);
    draw(ctx);
    tex.refresh();
  }

  private makePixel() {
    const g = this.make.graphics({ x: 0, y: 0 }, false);
    g.fillStyle(0xffffff);
    g.fillRect(0, 0, 6, 6);
    g.generateTexture('pixel', 6, 6);
    g.destroy();
  }

  /**
   * A shadow with a soft clear circle where the CyberRig's lights reach. It is drawn at half
   * resolution and shown at double size (DARKNESS_SCALE), so centred on the CyberRig it covers the
   * whole screen even when the rig is far from the screen's centre.
   */
  private makeDarkness() {
    const tex = this.textures.createCanvas('darkness', GAME_WIDTH, GAME_HEIGHT)!;
    const ctx = tex.getContext();
    const r = (px: number) => px / DARKNESS_SCALE;
    const grad = ctx.createRadialGradient(GAME_WIDTH / 2, GAME_HEIGHT / 2, r(90), GAME_WIDTH / 2, GAME_HEIGHT / 2, r(560));
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.3, 'rgba(0,0,0,0.3)');
    grad.addColorStop(0.65, 'rgba(0,0,0,0.8)');
    grad.addColorStop(1, 'rgba(0,0,0,1)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    tex.refresh();
  }
}
