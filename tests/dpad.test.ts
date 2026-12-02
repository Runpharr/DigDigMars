import { describe, expect, it } from 'vitest';
import { dpadDirection } from '../src/systems/dpad';

describe('D-pad', () => {
  it('ignores presses inside the centre hub', () => {
    expect(dpadDirection(5, -5, 20)).toEqual({ x: 0, y: 0 });
  });

  it('gives full strength the moment an arm is pressed, however close to the hub', () => {
    expect(dpadDirection(0, -21, 20)).toEqual({ x: 0, y: -1 }); // up
    expect(dpadDirection(0, 200, 20)).toEqual({ x: 0, y: 1 }); // down
    expect(dpadDirection(-30, 0, 20)).toEqual({ x: -1, y: 0 }); // left
    expect(dpadDirection(30, 2, 20)).toEqual({ x: 1, y: 0 }); // right
  });

  it('snaps between arms to the diagonals, so up + left thrusts and steers', () => {
    expect(dpadDirection(-50, -50, 20)).toEqual({ x: -1, y: -1 });
    expect(dpadDirection(50, -50, 20)).toEqual({ x: 1, y: -1 });
    expect(dpadDirection(50, 50, 20)).toEqual({ x: 1, y: 1 });
    expect(dpadDirection(-50, 50, 20)).toEqual({ x: -1, y: 1 });
  });

  it('keeps straight arms for presses within about 22 degrees of the axis', () => {
    expect(dpadDirection(100, -35, 20)).toEqual({ x: 1, y: 0 });
    expect(dpadDirection(-35, -100, 20)).toEqual({ x: 0, y: -1 });
  });
});
