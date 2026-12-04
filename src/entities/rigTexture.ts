import Phaser from 'phaser';
import { RENDER_SCALE, RIG_SIZE } from '../config';
import { drawRig, RIG_TEX, rigTextureKey } from '../art/rigArt';
import type { Upgrades } from '../systems/profile';

/** Make (once) and return the texture key for the CyberRig with these Upgrade levels. */
export function ensureRigTexture(scene: Phaser.Scene, upgrades: Upgrades): string {
  const key = rigTextureKey(upgrades);
  if (!scene.textures.exists(key)) {
    const tex = scene.textures.createCanvas(key, RIG_TEX * RENDER_SCALE, RIG_TEX * RENDER_SCALE)!; // drawn sharp, shown at 1 / RENDER_SCALE
    const ctx = tex.getContext();
    ctx.scale(RENDER_SCALE, RENDER_SCALE);
    drawRig(ctx, upgrades);
    tex.refresh();
  }
  return key;
}

/** Point a rig sprite at the right texture and keep its physics body in the lower-middle. */
export function applyRigLook(sprite: Phaser.Physics.Arcade.Sprite, upgrades: Upgrades) {
  sprite.setTexture(ensureRigTexture(sprite.scene, upgrades)).setScale(1 / RENDER_SCALE);
  const body = sprite.body as Phaser.Physics.Arcade.Body | null;
  if (body) {
    // size and offset are in texture pixels; the body scales with the sprite
    body.setSize(RIG_SIZE * RENDER_SCALE, RIG_SIZE * RENDER_SCALE, false);
    body.setOffset(((RIG_TEX - RIG_SIZE) / 2) * RENDER_SCALE, (RIG_TEX - RIG_SIZE) * RENDER_SCALE);
  }
}
