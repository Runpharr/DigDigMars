import Phaser from 'phaser';
import { MIN_TAP, UI_FONT } from '../config';
import { sfx } from '../audio/sfx';

export interface ButtonStyle {
  fill?: number;
  fontSize?: number;
}

const RADIUS = 18;

/** A big, touch-friendly button: rounded, with a soft shadow. Height is never below MIN_TAP. */
export class Button extends Phaser.GameObjects.Container {
  private bg: Phaser.GameObjects.Graphics;
  private hit: Phaser.GameObjects.Zone;
  private label: Phaser.GameObjects.Text;
  private enabled = true;
  private fill: number;
  private bw: number;
  private bh: number;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    width: number,
    height: number,
    text: string,
    onClick: () => void,
    style: ButtonStyle = {},
  ) {
    super(scene, x, y);
    this.bw = width;
    this.bh = Math.max(height, MIN_TAP);
    this.fill = style.fill ?? 0xff7a1a;
    this.bg = scene.add.graphics();
    this.label = scene.add
      .text(0, 0, text, {
        fontFamily: UI_FONT,
        fontStyle: 'bold',
        fontSize: `${style.fontSize ?? 30}px`,
        color: '#ffffff',
        align: 'center',
        wordWrap: { width: width - 28 },
        lineSpacing: -2,
      })
      .setOrigin(0.5);
    this.hit = scene.add.zone(0, 0, width, this.bh);
    this.add([this.bg, this.label, this.hit]);
    this.setSize(width, this.bh);
    this.draw();

    this.hit.setInteractive({ useHandCursor: true });
    this.hit.on('pointerdown', () => {
      if (this.enabled) this.setScale(0.97);
    });
    this.hit.on('pointerout', () => this.setScale(1));
    this.hit.on('pointerup', () => {
      this.setScale(1);
      if (!this.enabled) return;
      sfx.click();
      onClick();
    });
    scene.add.existing(this);
  }

  private draw() {
    const { bw: w, bh: h } = this;
    const g = this.bg.clear();
    if (this.enabled) {
      g.fillStyle(0x000000, 0.28).fillRoundedRect(-w / 2, -h / 2 + 5, w, h, RADIUS); // shadow
      g.fillStyle(this.fill, 1).fillRoundedRect(-w / 2, -h / 2, w, h, RADIUS);
      g.fillStyle(0xffffff, 0.12).fillRoundedRect(-w / 2 + 3, -h / 2 + 3, w - 6, h / 2 - 3, RADIUS - 4); // soft sheen
    } else {
      g.fillStyle(0xffffff, 0.08).fillRoundedRect(-w / 2, -h / 2, w, h, RADIUS);
      g.lineStyle(2, 0xffffff, 0.12).strokeRoundedRect(-w / 2, -h / 2, w, h, RADIUS);
    }
  }

  setText(text: string): this {
    this.label.setText(text);
    return this;
  }

  setEnabled(enabled: boolean): this {
    if (enabled === this.enabled) return this;
    this.enabled = enabled;
    this.draw();
    this.label.setAlpha(enabled ? 1 : 0.45);
    return this;
  }
}
