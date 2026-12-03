import { describe, expect, it } from 'vitest';
import { bossLine, BOSS_LINE_MAX, type BossMoment } from '../src/systems/boss';

const moments: BossMoment[] = [
  { kind: 'firstHello' },
  { kind: 'hello' },
  { kind: 'returned', haul: 240, record: null },
  { kind: 'returned', haul: 0, record: null },
  { kind: 'returned', haul: 90, record: 130 },
  { kind: 'recalled', charged: 60 },
  { kind: 'recalled', charged: 0 },
  { kind: 'bored', haul: 300 },
  { kind: 'sold', earned: 410 },
  { kind: 'upgraded', name: 'Drill Speed' },
  { kind: 'boreBought' },
  { kind: 'newMissions' },
  { kind: 'missionClaimed', reward: 120 },
  { kind: 'pumped', cost: 45 },
  { kind: 'quake', filled: 120 },
  { kind: 'quake', filled: 0 },
  { kind: 'quakeSoon', runs: 2 },
  { kind: 'quakeSoon', runs: 1 },
  { kind: 'braced', to: 1000 },
];

describe('bossLine', () => {
  it('has something short to say for every moment, at every roll', () => {
    for (const m of moments) {
      for (const roll of [0, 0.34, 0.67, 0.999]) {
        const line = bossLine(m, roll);
        expect(line.length).toBeGreaterThan(0);
        expect(line.length).toBeLessThanOrEqual(BOSS_LINE_MAX);
        expect(line).not.toMatch(/[{}]/); // every placeholder filled
      }
    }
  });

  it('fills in the numbers', () => {
    expect(bossLine({ kind: 'recalled', charged: 60 }, 0)).toContain('60');
    expect(bossLine({ kind: 'sold', earned: 410 }, 0)).toContain('410');
    expect(bossLine({ kind: 'upgraded', name: 'Drill Speed' }, 0)).toContain('Drill Speed');
  });

  it('talks about a new depth record before the haul', () => {
    expect(bossLine({ kind: 'returned', haul: 90, record: 130 }, 0.5)).toContain('130 m');
  });

  it('notices an empty cargo hold, and a free rescue', () => {
    const empty = bossLine({ kind: 'returned', haul: 0, record: null }, 0);
    expect(empty).not.toMatch(/\d+ HC/);
    expect(bossLine({ kind: 'recalled', charged: 0 }, 0)).toMatch(/free/i);
  });

  it('picks the same line for the same roll', () => {
    const m: BossMoment = { kind: 'hello' };
    expect(bossLine(m, 0.2)).toBe(bossLine(m, 0.2));
  });
});
