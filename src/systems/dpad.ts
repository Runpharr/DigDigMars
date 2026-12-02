// D-pad direction math. Pure logic: no Phaser.

export interface Direction {
  x: -1 | 0 | 1;
  y: -1 | 0 | 1;
}

const OCTANTS: Record<number, Direction> = {
  0: { x: 1, y: 0 },
  1: { x: 1, y: 1 },
  2: { x: 0, y: 1 },
  3: { x: -1, y: 1 },
  4: { x: -1, y: 0 },
  [-4]: { x: -1, y: 0 },
  [-3]: { x: -1, y: -1 },
  [-2]: { x: 0, y: -1 },
  [-1]: { x: 1, y: -1 },
};

/**
 * Snap a thumb's offset from the D-pad centre (screen coordinates, y down) to one of 8 directions,
 * or to none inside the centre hub. Every press is full strength: no slide-to-accelerate.
 */
export function dpadDirection(dx: number, dy: number, hubRadius: number): Direction {
  if (Math.hypot(dx, dy) < hubRadius) return { x: 0, y: 0 };
  const octant = Math.round(Math.atan2(dy, dx) / (Math.PI / 4));
  return { ...OCTANTS[octant] };
}
