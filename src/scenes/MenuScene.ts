import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, RENDER_SCALE } from '../config';
import { REG } from '../events';
import type { Profile } from '../systems/profile';
import { Button } from '../ui/Button';
import { sfx } from '../audio/sfx';

export class MenuScene extends Phaser.Scene {
  constructor() {
    super('Menu');
  }

  create() {
    this.cameras.main.setZoom(RENDER_SCALE).setOrigin(0, 0);
    const cx = GAME_WIDTH / 2;
    const profile = this.registry.get(REG.profile) as Profile;

    const g = this.add.graphics();
    g.fillGradientStyle(0x3a1408, 0x3a1408, 0xb8471c, 0xb8471c, 1);
    g.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    g.fillStyle(0xe8a26b, 1);
    g.fillCircle(cx + 180, 300, 70);

    this.add
      .text(cx, 420, 'DIG DIG\nMARS', {
        fontFamily: 'Arial Black, Arial, sans-serif',
        fontSize: '120px',
        color: '#ffe2c4',
        align: 'center',
        stroke: '#3a1408',
        strokeThickness: 14,
      })
      .setOrigin(0.5);

    this.add
      .text(cx, 640, 'Drill for Gems. Fly them home.\nSell. Upgrade. Go deeper.', {
        fontFamily: 'Arial, sans-serif',
        fontSize: '32px',
        color: '#ffe2c4',
        align: 'center',
      })
      .setOrigin(0.5);

    const start = () => {
      // Browsers block sound until the first user gesture; this tap is it.
      this.sound.unlock();
      sfx.startMusic();
      this.scene.start('Game');
      this.scene.launch('UI');
    };

    new Button(this, cx, 820, 420, 130, profile.deepest > 0 ? 'CONTINUE' : 'PLAY', start, { fontSize: 48 });

    this.add
      .text(cx, 1010, 'D-pad ▼ ◀ ▶ drills   ·   ▲ flies\nKeyboard: arrows or WASD', {
        fontFamily: 'Arial, sans-serif',
        fontSize: '26px',
        color: '#ffd0a8',
        align: 'center',
      })
      .setOrigin(0.5)
      .setAlpha(0.85);

    if (profile.deepest > 0) {
      this.add
        .text(cx, 1120, `Deepest: ${profile.deepest} m   ·   ${Math.floor(profile.hypeCoin)} HypeCoin
Lifetime mined: ${Math.floor(profile.lifetimeMined)} HC`, {
          fontFamily: 'Arial, sans-serif',
          fontSize: '26px',
          color: '#ffe2c4',
          align: 'center',
        })
        .setOrigin(0.5);
    }

    this.input.keyboard?.once('keydown-ENTER', start);
    this.input.keyboard?.once('keydown-SPACE', start);
  }
}
