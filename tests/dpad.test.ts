import { describe, expect, it } from 'vitest';
import { combineDirections, dpadDirection } from '../src/systems/dpad';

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

  it("keeps straight arms for presses within 30 degrees of the axis, so a sliding thumb doesn't drift sideways", () => {
    expect(dpadDirection(100, -55, 20)).toEqual({ x: 1, y: 0 });
    expect(dpadDirection(-55, -100, 20)).toEqual({ x: 0, y: -1 });
    expect(dpadDirection(-62, -100, 20)).toEqual({ x: -1, y: -1 }); // past 30 degrees: the diagonal
  });

  it('adds up two thumbs, so one can hold up while the other steers', () => {
    expect(combineDirections([{ x: 0, y: -1 }, { x: -1, y: 0 }])).toEqual({ x: -1, y: -1 });
    expect(combineDirections([{ x: 1, y: 0 }, { x: -1, y: 0 }])).toEqual({ x: 0, y: 0 });
    expect(combineDirections([{ x: 1, y: -1 }, { x: 1, y: 0 }])).toEqual({ x: 1, y: -1 });
    expect(combineDirections([])).toEqual({ x: 0, y: 0 });
  });
});
