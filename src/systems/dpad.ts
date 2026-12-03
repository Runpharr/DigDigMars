// D-pad direction math. Pure logic: no Phaser.

export interface Direction {
  x: -1 | 0 | 1;
  y: -1 | 0 | 1;
}

const DIAGONAL_FROM = Math.PI / 6; // within 30 degrees of an axis is a straight arm; 30..60 is a diagonal

/**
 * Snap a thumb's offset from the D-pad centre (screen coordinates, y down) to one of 8 directions,
 * or to none inside the centre hub. Straight arms get the wider share (60 degrees each, diagonals 30),
 * so a thumb that drifts a little while holding ▲ doesn't start moving sideways.
 * Every press is full strength: no slide-to-accelerate.
 */
export function dpadDirection(dx: number, dy: number, hubRadius: number): Direction {
  if (Math.hypot(dx, dy) < hubRadius) return { x: 0, y: 0 };
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  const fromHorizontal = Math.atan2(ay, ax); // 0 on the left/right axis, PI/2 on up/down
  const x = fromHorizontal < Math.PI / 2 - DIAGONAL_FROM ? Math.sign(dx) : 0;
  const y = fromHorizontal > DIAGONAL_FROM ? Math.sign(dy) : 0;
  return { x: (x || 0) as Direction['x'], y: (y || 0) as Direction['y'] };
}

/** Several thumbs on the pad at once: add them up (opposites cancel). */
export function combineDirections(dirs: Direction[]): Direction {
  const clamp = (v: number) => Math.max(-1, Math.min(1, v)) as -1 | 0 | 1;
  return {
    x: clamp(dirs.reduce((s, d) => s + d.x, 0)),
    y: clamp(dirs.reduce((s, d) => s + d.y, 0)),
  };
}
