import Phaser from 'phaser';
import { RIG_SIZE } from '../config';
import { drawRig, RIG_TEX, rigTextureKey } from '../art/rigArt';
import type { Upgrades } from '../systems/profile';

/** Make (once) and return the texture key for the CyberRig with these Upgrade levels. */
export function ensureRigTexture(scene: Phaser.Scene, upgrades: Upgrades): string {
  const key = rigTextureKey(upgrades);
  if (!scene.textures.exists(key)) {
    const tex = scene.textures.createCanvas(key, RIG_TEX, RIG_TEX)!;
    drawRig(tex.getContext(), upgrades);
    tex.refresh();
  }
  return key;
}

/** Point a rig sprite at the right texture and keep its physics body in the lower-middle. */
export function applyRigLook(sprite: Phaser.Physics.Arcade.Sprite, upgrades: Upgrades) {
  sprite.setTexture(ensureRigTexture(sprite.scene, upgrades));
  const body = sprite.body as Phaser.Physics.Arcade.Body | null;
  if (body) {
    body.setSize(RIG_SIZE, RIG_SIZE, false);
    body.setOffset((RIG_TEX - RIG_SIZE) / 2, RIG_TEX - RIG_SIZE);
  }
}
