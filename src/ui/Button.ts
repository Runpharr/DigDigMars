import Phaser from 'phaser';
import { MIN_TAP } from '../config';
import { sfx } from '../audio/sfx';

export interface ButtonStyle {
  fill?: number;
  fontSize?: number;
}

/** A big, touch-friendly button. Height is never below MIN_TAP. */
export class Button extends Phaser.GameObjects.Container {
  private bg: Phaser.GameObjects.Rectangle;
  private label: Phaser.GameObjects.Text;
  private enabled = true;
  private fill: number;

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
    const h = Math.max(height, MIN_TAP);
    this.fill = style.fill ?? 0xff7a1a;
    this.bg = scene.add.rectangle(0, 0, width, h, this.fill).setStrokeStyle(3, 0xffffff, 0.5);
    this.label = scene.add
      .text(0, 0, text, {
        fontFamily: 'Arial Black, Arial, sans-serif',
        fontSize: `${style.fontSize ?? 30}px`,
        color: '#ffffff',
        align: 'center',
        wordWrap: { width: width - 24 },
      })
      .setOrigin(0.5);
    this.add([this.bg, this.label]);
    this.setSize(width, h);

    this.bg.setInteractive({ useHandCursor: true });
    this.bg.on('pointerdown', () => {
      if (this.enabled) this.setScale(0.96);
    });
    this.bg.on('pointerout', () => this.setScale(1));
    this.bg.on('pointerup', () => {
      this.setScale(1);
      if (!this.enabled) return;
      sfx.click();
      onClick();
    });
    scene.add.existing(this);
  }

  setText(text: string): this {
    this.label.setText(text);
    return this;
  }

  setEnabled(enabled: boolean): this {
    this.enabled = enabled;
    this.bg.setFillStyle(enabled ? this.fill : 0x555555);
    this.label.setAlpha(enabled ? 1 : 0.6);
    return this;
  }
}
