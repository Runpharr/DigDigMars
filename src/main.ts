import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, GRAVITY, RENDER_SCALE } from './config';
import { REG } from './events';
import { GameScene } from './scenes/GameScene';
import { MenuScene } from './scenes/MenuScene';
import { PreloadScene } from './scenes/PreloadScene';
import { UIScene } from './scenes/UIScene';
import type { Profile } from './systems/profile';
import { saveProfile } from './systems/save';

// Text is drawn to its own canvas: render it at RENDER_SCALE too, or the zoomed cameras blur it.
const factory = Phaser.GameObjects.GameObjectFactory.prototype as unknown as {
  text: (x: number, y: number, text: string | string[], style?: Phaser.Types.GameObjects.Text.TextStyle) => Phaser.GameObjects.Text;
};
const addText = factory.text;
factory.text = function (x, y, text, style) {
  return addText.call(this, x, y, text, { resolution: RENDER_SCALE, ...style });
};

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'app',
  backgroundColor: '#1a0d0a',
  width: GAME_WIDTH * RENDER_SCALE,
  height: GAME_HEIGHT * RENDER_SCALE,
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  input: { activePointers: 4 }, // two thumbs on the D-pad, plus buttons
  render: { roundPixels: true },
  physics: {
    default: 'arcade',
    arcade: { gravity: { x: 0, y: GRAVITY }, tileBias: 32 },
  },
  scene: [PreloadScene, MenuScene, GameScene, UIScene],
});

// Dev builds expose the game for debugging in the browser console.
if (import.meta.env.DEV) (window as unknown as { __game: Phaser.Game }).__game = game;

// Save whenever the page is hidden or loses focus (phone locked, app switched, tab closed).
// Phaser pauses its own loop while the page is hidden.
const persist = () => {
  const profile = game.registry.get(REG.profile) as Profile | undefined;
  if (profile) saveProfile(window.localStorage, profile);
};
document.addEventListener('visibilitychange', () => {
  if (document.hidden) persist();
});
window.addEventListener('pagehide', persist);
window.addEventListener('blur', persist);
