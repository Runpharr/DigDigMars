// The Boss and his rocket, drawn in code. No Phaser; plain Canvas 2D.
// A generic smug billionaire in a fishbowl helmet and shades: a satirical type, not any real person.

export const BOSS_PORTRAIT = 120; // square
export const BOSS_FIGURE_W = 44;
export const BOSS_FIGURE_H = 92;
export const ROCKET_W = 96;
export const ROCKET_H = 230;

const SKIN = '#f1c7a0';
const HAIR = '#3a2a1e';
const JACKET = '#1d1d24';
const GOLD = '#ffd23f';

/** Head and shoulders, for the Depot panel. */
export function drawBossPortrait(ctx: CanvasRenderingContext2D) {
  const S = BOSS_PORTRAIT;
  ctx.clearRect(0, 0, S, S);
  const cx = S / 2;

  // shoulders: black jacket, popped collar, gold badge
  ctx.fillStyle = JACKET;
  ctx.beginPath();
  ctx.moveTo(8, S);
  ctx.quadraticCurveTo(10, 86, cx, 84);
  ctx.quadraticCurveTo(S - 10, 86, S - 8, S);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(cx - 12, 86);
  ctx.lineTo(cx, 104);
  ctx.lineTo(cx + 12, 86);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.arc(cx + 28, 102, 6, 0, Math.PI * 2);
  ctx.fill();

  head(ctx, cx, 54, 1);

  // fishbowl helmet with a glint
  ctx.strokeStyle = 'rgba(200,235,255,0.9)';
  ctx.lineWidth = 4;
  ctx.fillStyle = 'rgba(160,220,255,0.18)';
  ctx.beginPath();
  ctx.arc(cx, 54, 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, 54, 36, Math.PI * 1.1, Math.PI * 1.35);
  ctx.stroke();
  ctx.fillStyle = '#9aa3ad';
  ctx.fillRect(cx - 34, 92, 68, 8); // helmet ring
}

/** A smug face: swoopy hair, shades, a big grin. Scaled by k around (cx, cy). */
function head(ctx: CanvasRenderingContext2D, cx: number, cy: number, k: number) {
  ctx.fillStyle = SKIN;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 4 * k, 26 * k, 30 * k, 0, 0, Math.PI * 2);
  ctx.fill();
  // hair swoop
  ctx.fillStyle = HAIR;
  ctx.beginPath();
  ctx.moveTo(cx - 27 * k, cy - 2 * k);
  ctx.quadraticCurveTo(cx - 28 * k, cy - 30 * k, cx + 2 * k, cy - 30 * k);
  ctx.quadraticCurveTo(cx + 30 * k, cy - 30 * k, cx + 27 * k, cy - 4 * k);
  ctx.quadraticCurveTo(cx + 10 * k, cy - 22 * k, cx - 27 * k, cy - 2 * k);
  ctx.fill();
  // shades
  ctx.fillStyle = '#111';
  ctx.beginPath();
  ctx.roundRect(cx - 22 * k, cy - 2 * k, 19 * k, 11 * k, 4 * k);
  ctx.roundRect(cx + 3 * k, cy - 2 * k, 19 * k, 11 * k, 4 * k);
  ctx.fill();
  ctx.fillRect(cx - 4 * k, cy + 1 * k, 8 * k, 2 * k);
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillRect(cx - 18 * k, cy, 6 * k, 2 * k);
  ctx.fillRect(cx + 7 * k, cy, 6 * k, 2 * k);
  // grin
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#7a3b2a';
  ctx.lineWidth = Math.max(1, 2 * k);
  ctx.beginPath();
  ctx.moveTo(cx - 14 * k, cy + 16 * k);
  ctx.quadraticCurveTo(cx, cy + 30 * k, cx + 14 * k, cy + 16 * k);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

/** Full body, standing by his rocket at the Surface. */
export function drawBossFigure(ctx: CanvasRenderingContext2D) {
  const W = BOSS_FIGURE_W;
  const H = BOSS_FIGURE_H;
  ctx.clearRect(0, 0, W, H);
  const cx = W / 2;
  // legs and boots
  ctx.fillStyle = '#2b2b33';
  ctx.fillRect(cx - 9, 62, 7, 24);
  ctx.fillRect(cx + 2, 62, 7, 24);
  ctx.fillStyle = '#111';
  ctx.fillRect(cx - 11, 84, 10, 8);
  ctx.fillRect(cx + 1, 84, 10, 8);
  // jacket and arms (one on the hip, one waving)
  ctx.fillStyle = JACKET;
  ctx.beginPath();
  ctx.roundRect(cx - 12, 36, 24, 30, 5);
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.strokeStyle = JACKET;
  ctx.beginPath();
  ctx.moveTo(cx - 10, 40);
  ctx.lineTo(cx - 18, 54);
  ctx.lineTo(cx - 11, 60);
  ctx.moveTo(cx + 10, 40);
  ctx.lineTo(cx + 18, 26);
  ctx.stroke();
  ctx.fillStyle = SKIN;
  ctx.beginPath();
  ctx.arc(cx + 19, 23, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = GOLD;
  ctx.fillRect(cx + 3, 42, 5, 5);
  head(ctx, cx, 20, 0.42);
  // helmet
  ctx.strokeStyle = 'rgba(200,235,255,0.9)';
  ctx.lineWidth = 2;
  ctx.fillStyle = 'rgba(160,220,255,0.18)';
  ctx.beginPath();
  ctx.arc(cx, 20, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

/** A sleek silver rocket with red fins and his gold badge. Flame is drawn separately (particles). */
export function drawRocket(ctx: CanvasRenderingContext2D) {
  const W = ROCKET_W;
  const H = ROCKET_H;
  ctx.clearRect(0, 0, W, H);
  const cx = W / 2;
  const bodyW = 40;
  // fins
  ctx.fillStyle = '#d8312a';
  ctx.beginPath();
  ctx.moveTo(cx - bodyW / 2, H - 70);
  ctx.lineTo(4, H - 4);
  ctx.lineTo(cx - bodyW / 2, H - 22);
  ctx.closePath();
  ctx.moveTo(cx + bodyW / 2, H - 70);
  ctx.lineTo(W - 4, H - 4);
  ctx.lineTo(cx + bodyW / 2, H - 22);
  ctx.closePath();
  ctx.fill();
  // body
  const grad = ctx.createLinearGradient(cx - bodyW / 2, 0, cx + bodyW / 2, 0);
  grad.addColorStop(0, '#8e98a3');
  grad.addColorStop(0.4, '#f4f6f8');
  grad.addColorStop(1, '#7c8590');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(cx, 4);
  ctx.quadraticCurveTo(cx + bodyW / 2 + 4, 60, cx + bodyW / 2, H - 20);
  ctx.lineTo(cx - bodyW / 2, H - 20);
  ctx.quadraticCurveTo(cx - bodyW / 2 - 4, 60, cx, 4);
  ctx.fill();
  ctx.strokeStyle = '#3a3f46';
  ctx.lineWidth = 2;
  ctx.stroke();
  // nose cone, window, badge, stripes
  ctx.fillStyle = '#d8312a';
  ctx.beginPath();
  ctx.moveTo(cx, 4);
  ctx.quadraticCurveTo(cx + 12, 22, cx + 15, 40);
  ctx.lineTo(cx - 15, 40);
  ctx.quadraticCurveTo(cx - 12, 22, cx, 4);
  ctx.fill();
  ctx.fillStyle = '#39c6ff';
  ctx.strokeStyle = '#3a3f46';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, 74, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.arc(cx, 120, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1d1d24';
  ctx.font = 'bold 12px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('B', cx, 121);
  ctx.fillStyle = '#d8312a';
  ctx.fillRect(cx - bodyW / 2 + 1, H - 60, bodyW - 2, 6);
  // engine bell
  ctx.fillStyle = '#4a4f57';
  ctx.fillRect(cx - 12, H - 20, 24, 14);
}
