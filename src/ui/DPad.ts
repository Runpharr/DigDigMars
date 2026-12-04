import Phaser from 'phaser';
import type { Stick } from '../events';
import { combineDirections, dpadDirection, type Direction } from '../systems/dpad';

/**
 * An 8-way D-pad. A press counts the instant it lands, with no slide needed: the direction is
 * picked from where the thumb is relative to the centre, snapped to the 4 arrows or the 4
 * diagonals between them (so ▲ + ◀ thrusts and steers with one thumb). Sliding the thumb changes
 * direction without lifting. Any touch inside its zone (the lower-left of the screen) grabs it.
 * Two thumbs work too: hold ▲ with one and tap ◀ or ▶ with the other to steer while flying.
 */
export class DPad {
  readonly vector: Stick = { x: 0, y: 0 };
  enabled = true;
  private thumbs = new Map<number, Direction>(); // each finger on the pad, by pointer id
  private arms: Record<'up' | 'down' | 'left' | 'right', Phaser.GameObjects.Rectangle>;
  private parts: Phaser.GameObjects.GameObject[] = [];

  constructor(
    private scene: Phaser.Scene,
    private cx: number,
    private cy: number,
    private size: number, // distance from centre to the end of an arm
    private zone: Phaser.Geom.Rectangle,
  ) {
    const armW = size * 0.78; // arm thickness: each arm is a big tap target
    const armL = size * 0.95;
    const off = size - armL / 2;
    const arm = (dx: number, dy: number) => {
      const horizontal = dx !== 0;
      const r = scene.add
        .rectangle(cx + dx * off, cy + dy * off, horizontal ? armL : armW, horizontal ? armW : armL, 0xffffff, 0.14)
        .setStrokeStyle(4, 0xffffff, 0.4);
      this.parts.push(r);
      return r;
    };
    this.arms = { up: arm(0, -1), down: arm(0, 1), left: arm(-1, 0), right: arm(1, 0) };
    const hub = scene.add.circle(cx, cy, armW * 0.42, 0x000000, 0.25);
    this.parts.push(hub);

    const label = (dx: number, dy: number, text: string) =>
      this.parts.push(
        scene.add
          .text(cx + dx * size * 0.62, cy + dy * size * 0.62, text, { fontSize: '40px', color: '#ffffff' })
          .setOrigin(0.5)
          .setAlpha(0.75),
      );
    label(0, -1, '▲');
    label(0, 1, '▼');
    label(-1, 0, '◀');
    label(1, 0, '▶');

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
    for (const p of this.parts) (p as unknown as Phaser.GameObjects.Components.Visible).setVisible(visible);
    if (!visible) this.release();
  }

  /** Where a pointer is in layout coordinates (the canvas is drawn at RENDER_SCALE). */
  private at(p: Phaser.Input.Pointer) {
    return this.scene.cameras.main.getWorldPoint(p.x, p.y);
  }

  private onDown(p: Phaser.Input.Pointer) {
    const { x, y } = this.at(p);
    if (!this.enabled || this.thumbs.has(p.id) || !this.zone.contains(x, y)) return;
    this.track(p);
  }

  private onMove(p: Phaser.Input.Pointer) {
    if (this.thumbs.has(p.id)) this.track(p);
  }

  private onUp(p: Phaser.Input.Pointer) {
    if (!this.thumbs.delete(p.id)) return;
    this.update();
  }

  private track(p: Phaser.Input.Pointer) {
    const { x, y } = this.at(p);
    this.thumbs.set(p.id, dpadDirection(x - this.cx, y - this.cy, this.size * 0.16));
    this.update();
  }

  private update() {
    const { x, y } = combineDirections([...this.thumbs.values()]);
    this.vector.x = x;
    this.vector.y = y;
    this.highlight();
  }

  private highlight() {
    const on = (r: Phaser.GameObjects.Rectangle, active: boolean) => r.setFillStyle(0xffffff, active ? 0.45 : 0.14);
    on(this.arms.up, this.vector.y < 0);
    on(this.arms.down, this.vector.y > 0);
    on(this.arms.left, this.vector.x < 0);
    on(this.arms.right, this.vector.x > 0);
  }

  private release() {
    this.thumbs.clear();
    this.update();
  }
}
