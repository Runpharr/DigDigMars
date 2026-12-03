import { describe, expect, it } from 'vitest';
import { checkMilestones, MILESTONES } from '../src/systems/milestones';
import { freshProfile } from '../src/systems/profile';

describe('Milestones', () => {
  it('have unique ids', () => {
    expect(new Set(MILESTONES.map((m) => m.id)).size).toBe(MILESTONES.length);
  });

  it('a fresh Astronaut has reached none', () => {
    expect(checkMilestones(freshProfile(1))).toEqual([]);
  });

  it('pays each one out once, when reached', () => {
    const p = freshProfile(1);
    p.deepest = 61;
    const got = checkMilestones(p).map((m) => m.id);
    expect(got).toEqual(['depth-25', 'depth-60']);
    expect(p.hypeCoin).toBe(150);
    expect(checkMilestones(p)).toEqual([]);
    expect(p.hypeCoin).toBe(150);
  });

  it('counts Gems found, rare finds and lifetime value mined', () => {
    const p = freshProfile(1);
    p.gemsFound = { rustQuartz: 99, coreDiamond: 1 };
    p.lifetimeMined = 12_000;
    const got = checkMilestones(p).map((m) => m.id);
    expect(got).toEqual(expect.arrayContaining(['first-gem', 'gems-100', 'gem-diamond', 'mined-1k', 'mined-10k']));
    expect(got).not.toContain('gem-ruby');
    expect(got).not.toContain('mined-50k');
  });

  it('Century says it unlocks the Escape Bore', () => {
    expect(MILESTONES.find((m) => m.id === 'depth-100')?.unlocks).toBe('Escape Bore');
  });
});

describe('Making a Splash', () => {
  it('is reached by bursting a Water Pocket', async () => {
    const { trackProgress } = await import('../src/systems/progress');
    const p = freshProfile(1);
    const news = trackProgress(p, { type: 'pocket' });
    expect(p.pocketsBurst).toBe(1);
    expect(news.milestones.map((m) => m.id)).toEqual(['pocket-1']);
  });
});
