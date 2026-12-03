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

/**
 * His rocket: a tall stainless-steel ship with a rounded nose, two small forward flaps, two big
 * aft flaps and a cluster of engines. Brushed metal, weld rings and his small gold badge.
 * Flame is drawn separately (particles).
 */
export function drawRocket(ctx: CanvasRenderingContext2D) {
  const W = ROCKET_W;
  const H = ROCKET_H;
  ctx.clearRect(0, 0, W, H);
  const cx = W / 2;
  const bw = 44; // body width
  const left = cx - bw / 2;
  const right = cx + bw / 2;
  const noseH = 58;
  const base = H - 16; // bottom of the steel body; engines below
  const LINE = '#2a2e33';

  const steel = (x0: number, x1: number) => {
    const g = ctx.createLinearGradient(x0, 0, x1, 0);
    g.addColorStop(0, '#6f7780');
    g.addColorStop(0.22, '#c9ced3');
    g.addColorStop(0.42, '#f7f8f9');
    g.addColorStop(0.6, '#b9bfc6');
    g.addColorStop(0.85, '#8a929b');
    g.addColorStop(1, '#5d646c');
    return g;
  };
  const flapFill = (x0: number, x1: number) => {
    const g = ctx.createLinearGradient(x0, 0, x1, 0);
    g.addColorStop(0, '#5b6168');
    g.addColorStop(0.5, '#a7adb4');
    g.addColorStop(1, '#5b6168');
    return g;
  };

  // aft flaps: big swept panels low on each side
  for (const side of [-1, 1]) {
    const x = side < 0 ? left : right;
    ctx.fillStyle = flapFill(Math.min(x, x + side * 24), Math.max(x, x + side * 24));
    ctx.beginPath();
    ctx.moveTo(x, base - 78);
    ctx.lineTo(x + side * 20, base - 52);
    ctx.lineTo(x + side * 24, base - 6);
    ctx.lineTo(x, base - 10);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = LINE;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  // forward flaps: small panels just below the nose
  for (const side of [-1, 1]) {
    const x = side < 0 ? left + 3 : right - 3;
    ctx.fillStyle = flapFill(Math.min(x, x + side * 16), Math.max(x, x + side * 16));
    ctx.beginPath();
    ctx.moveTo(x, noseH - 18);
    ctx.lineTo(x + side * 13, noseH - 4);
    ctx.lineTo(x + side * 15, noseH + 24);
    ctx.lineTo(x, noseH + 26);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = LINE;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // the body: a straight steel cylinder with a rounded (ogive) nose
  ctx.fillStyle = steel(left, right);
  ctx.beginPath();
  ctx.moveTo(left, base);
  ctx.lineTo(left, noseH);
  ctx.bezierCurveTo(left, noseH * 0.35, cx - 8, 3, cx, 2);
  ctx.bezierCurveTo(cx + 8, 3, right, noseH * 0.35, right, noseH);
  ctx.lineTo(right, base);
  ctx.closePath();
  ctx.fill();
  ctx.save();
  ctx.clip();
  // weld rings and faint vertical brushing
  ctx.strokeStyle = 'rgba(40,44,50,0.28)';
  ctx.lineWidth = 1;
  for (let y = noseH + 4; y < base; y += 13) {
    ctx.beginPath();
    ctx.moveTo(left, y);
    ctx.lineTo(right, y);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  for (const x of [cx - 9, cx - 2, cx + 6]) {
    ctx.beginPath();
    ctx.moveTo(x, 10);
    ctx.lineTo(x, base);
    ctx.stroke();
  }
  // the ship's darker leeward side, with a tile pattern
  ctx.fillStyle = 'rgba(25,28,33,0.55)';
  ctx.fillRect(left, 0, 9, base);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  for (let y = 6; y < base; y += 6) for (let x = left + 1; x < left + 9; x += 4) ctx.fillRect(x + ((y / 6) % 2) * 2, y, 2, 3);
  ctx.restore();
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(left, base);
  ctx.lineTo(left, noseH);
  ctx.bezierCurveTo(left, noseH * 0.35, cx - 8, 3, cx, 2);
  ctx.bezierCurveTo(cx + 8, 3, right, noseH * 0.35, right, noseH);
  ctx.lineTo(right, base);
  ctx.stroke();

  // a row of small cabin windows, and his gold badge
  ctx.fillStyle = '#1b2a3a';
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.roundRect(cx - 9 + i * 7, noseH + 10, 4, 6, 1.5);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(140,210,255,0.7)';
  for (let i = 0; i < 3; i++) ctx.fillRect(cx - 8 + i * 7, noseH + 11, 1.5, 2);
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.arc(cx + 4, 128, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1d1d24';
  ctx.font = 'bold 10px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('B', cx + 4, 129);

  // engine skirt and three engine bells
  ctx.fillStyle = '#3d4248';
  ctx.fillRect(left + 2, base, bw - 4, 4);
  for (const dx of [-12, 0, 12]) {
    const g = ctx.createLinearGradient(cx + dx - 5, 0, cx + dx + 5, 0);
    g.addColorStop(0, '#2b2f34');
    g.addColorStop(0.5, '#7a8089');
    g.addColorStop(1, '#2b2f34');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(cx + dx - 3, base + 4);
    ctx.lineTo(cx + dx + 3, base + 4);
    ctx.lineTo(cx + dx + 5.5, H - 1);
    ctx.lineTo(cx + dx - 5.5, H - 1);
    ctx.closePath();
    ctx.fill();
  }
}
