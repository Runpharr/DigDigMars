import Phaser from 'phaser';
import type { Stick } from '../events';

const DEADZONE = 0.18;

/**
 * A fixed virtual thumbstick. Any touch that starts inside its zone (the lower-left of the screen)
 * grabs it, so the player doesn't have to hit the knob exactly.
 */
export class Joystick {
  readonly vector: Stick = { x: 0, y: 0 };
  enabled = true;
  private pointerId: number | null = null;
  private thumb: Phaser.GameObjects.Arc;
  private base: Phaser.GameObjects.Arc;

  constructor(
    scene: Phaser.Scene,
    private cx: number,
    private cy: number,
    private radius: number,
    private zone: Phaser.Geom.Rectangle,
  ) {
    this.base = scene.add.circle(cx, cy, radius, 0xffffff, 0.1).setStrokeStyle(4, 0xffffff, 0.35);
    this.thumb = scene.add.circle(cx, cy, radius * 0.42, 0xffffff, 0.4).setStrokeStyle(3, 0xffffff, 0.7);
    // direction hints
    const hint = (dx: number, dy: number, label: string) =>
      scene.add
        .text(cx + dx * radius * 0.72, cy + dy * radius * 0.72, label, { fontSize: '26px', color: '#ffffff' })
        .setOrigin(0.5)
        .setAlpha(0.45);
    hint(0, -1, '▲');
    hint(0, 1, '▼');
    hint(-1, 0, '◀');
    hint(1, 0, '▶');

    scene.input.on('pointerdown', this.onDown, this);
    scene.input.on('pointermove', this.onMove, this);
    scene.input.on('pointerup', this.onUp, this);
    scene.input.on('pointerupoutside', this.onUp, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.input.off('pointerdown', this.onDown, this);
      scene.input.off('pointermove', this.onMove, this);
      scene.input.off('pointerup', this.onUp, this);
      scene.input.off('pointerupoutside', this.onUp, this);
    });
  }

  setVisible(visible: boolean) {
    this.base.setVisible(visible);
    this.thumb.setVisible(visible);
    if (!visible) this.release();
  }

  private onDown(p: Phaser.Input.Pointer) {
    if (!this.enabled || this.pointerId !== null || !this.zone.contains(p.x, p.y)) return;
    this.pointerId = p.id;
    this.track(p);
  }

  private onMove(p: Phaser.Input.Pointer) {
    if (p.id === this.pointerId) this.track(p);
  }

  private onUp(p: Phaser.Input.Pointer) {
    if (p.id === this.pointerId) this.release();
  }

  private track(p: Phaser.Input.Pointer) {
    let dx = p.x - this.cx;
    let dy = p.y - this.cy;
    const len = Math.hypot(dx, dy);
    if (len > this.radius) {
      dx = (dx / len) * this.radius;
      dy = (dy / len) * this.radius;
    }
    this.thumb.setPosition(this.cx + dx, this.cy + dy);
    const nx = dx / this.radius;
    const ny = dy / this.radius;
    const out = Math.hypot(nx, ny) < DEADZONE;
    this.vector.x = out ? 0 : nx;
    this.vector.y = out ? 0 : ny;
  }

  private release() {
    this.pointerId = null;
    this.vector.x = 0;
    this.vector.y = 0;
    this.thumb.setPosition(this.cx, this.cy);
  }
}
