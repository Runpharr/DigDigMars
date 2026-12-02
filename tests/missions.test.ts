import { describe, expect, it } from 'vitest';
import {
  claimableCount, claimMission, DAILY_COUNT, dayKey, hoursUntilNewDay, missionText, recordMission, refreshMissions,
  sanitizeBoard, weekKey, WEEKLY_COUNT, type Mission,
} from '../src/systems/missions';
import { freshProfile } from '../src/systems/profile';

const wed = new Date(2026, 11, 2, 15, 30); // Wednesday 2 Dec 2026, 3:30 pm local
const thu = new Date(2026, 11, 3, 9, 0);
const nextMon = new Date(2026, 11, 7, 9, 0);

describe('mission days and weeks', () => {
  it('uses the local date, and the Monday of the week', () => {
    expect(dayKey(wed)).toBe('2026-12-02');
    expect(weekKey(wed)).toBe('2026-11-30');
    expect(weekKey(new Date(2026, 11, 6))).toBe('2026-11-30'); // Sunday is still that week
    expect(weekKey(nextMon)).toBe('2026-12-07');
    expect(hoursUntilNewDay(wed)).toBe(9);
  });
});

describe('refreshMissions', () => {
  it('hands out 3 daily and 1 weekly Missions, each a different kind', () => {
    const p = freshProfile(42);
    expect(refreshMissions(p, wed)).toBe(true);
    expect(p.missions.daily).toHaveLength(DAILY_COUNT);
    expect(p.missions.weekly).toHaveLength(WEEKLY_COUNT);
    expect(new Set(p.missions.daily.map((m) => m.kind)).size).toBe(DAILY_COUNT);
    for (const m of [...p.missions.daily, ...p.missions.weekly]) {
      expect(m.target).toBeGreaterThan(0);
      expect(m.reward).toBeGreaterThan(0);
      expect(missionText(m)).not.toContain('undefined');
    }
  });

  it('keeps the same Missions all day, and gives new ones the next day', () => {
    const p = freshProfile(42);
    refreshMissions(p, wed);
    const today = JSON.stringify(p.missions.daily);
    const week = JSON.stringify(p.missions.weekly);
    expect(refreshMissions(p, new Date(2026, 11, 2, 23, 59))).toBe(false);
    expect(refreshMissions(p, thu)).toBe(true);
    expect(p.missions.dayKey).toBe('2026-12-03');
    expect(JSON.stringify(p.missions.weekly)).toBe(week); // same week
    const other = freshProfile(42);
    refreshMissions(other, wed);
    expect(JSON.stringify(other.missions.daily)).toBe(today); // same day, same Drill Site: same Missions
  });

  it('sizes Missions to how deep the Astronaut has been', () => {
    const rookie = freshProfile(7);
    const veteran = freshProfile(7);
    veteran.deepest = 300;
    refreshMissions(rookie, wed);
    refreshMissions(veteran, wed);
    const sum = (ms: Mission[]) => ms.reduce((a, m) => a + m.reward, 0);
    expect(sum(veteran.missions.daily)).toBeGreaterThan(sum(rookie.missions.daily));
  });

  it("only asks for Gems from layers they've reached, and depths they've already been to", () => {
    for (let seed = 1; seed < 40; seed++) {
      const p = freshProfile(seed);
      p.deepest = 30;
      refreshMissions(p, wed);
      for (const m of p.missions.daily) {
        if (m.kind === 'gemType') expect(['rustQuartz', 'dustOpal']).toContain(m.gem);
        if (m.kind === 'depth') expect(m.target).toBeLessThanOrEqual(30);
      }
    }
  });
});

describe('progress and claiming', () => {
  const board = (missions: Mission[]) => {
    const p = freshProfile(1);
    p.missions = { dayKey: 'x', daily: missions, weekKey: 'x', weekly: [] };
    return p;
  };
  const m = (kind: Mission['kind'], target: number, extra: Partial<Mission> = {}): Mission =>
    ({ id: kind, kind, target, progress: 0, reward: 100, claimed: false, ...extra });

  it('counts each kind of event towards the right Missions', () => {
    const p = board([m('gems', 2), m('gemType', 1, { gem: 'iceSapphire' }), m('drill', 2), m('depth', 50), m('sell', 300), m('haul', 200)]);
    recordMission(p, { type: 'gem', gem: 'rustQuartz' });
    recordMission(p, { type: 'drill' });
    recordMission(p, { type: 'depth', depth: 40 });
    recordMission(p, { type: 'sell', value: 120 });
    recordMission(p, { type: 'haul', value: 150 });
    expect(p.missions.daily.map((x) => x.progress)).toEqual([1, 0, 1, 40, 120, 150]);
    const done = [
      ...recordMission(p, { type: 'gem', gem: 'iceSapphire' }),
      ...recordMission(p, { type: 'drill' }),
      ...recordMission(p, { type: 'depth', depth: 55 }),
      ...recordMission(p, { type: 'sell', value: 200 }),
      ...recordMission(p, { type: 'haul', value: 210 }),
    ].map((x) => x.kind);
    expect(done).toEqual(['gems', 'gemType', 'drill', 'depth', 'sell', 'haul']);
    expect(claimableCount(p)).toBe(6);
  });

  it('pays a finished Mission once, and not before it is finished', () => {
    const p = board([m('gems', 1)]);
    expect(claimMission(p, 'gems')).toBe(0);
    recordMission(p, { type: 'gem', gem: 'dustOpal' });
    expect(claimMission(p, 'gems')).toBe(100);
    expect(p.hypeCoin).toBe(100);
    expect(claimMission(p, 'gems')).toBe(0);
    expect(claimableCount(p)).toBe(0);
  });
});

describe('sanitizeBoard', () => {
  it('keeps a good board and drops a broken one', () => {
    const p = freshProfile(3);
    refreshMissions(p, wed);
    expect(sanitizeBoard(JSON.parse(JSON.stringify(p.missions)))).toEqual(JSON.parse(JSON.stringify(p.missions)));
    expect(sanitizeBoard({ dayKey: 'x', daily: [{ id: 1 }] }).daily).toEqual([]);
    expect(sanitizeBoard('junk').dayKey).toBe('');
  });
});
