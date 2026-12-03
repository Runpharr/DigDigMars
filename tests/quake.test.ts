import { describe, expect, it } from 'vitest';
import { BRACE_PRICE, BRACE_STEP, QUAKE_MAX_RUNS, QUAKE_MIN_RUNS, RUBBLE_HARDNESS, WORLD_COLS } from '../src/config';
import { freshProfile } from '../src/systems/profile';
import { bracePrice, buyBrace, earthquake, endRun, nextQuakeIn } from '../src/systems/quake';
import { cellAt, rubbleCell } from '../src/systems/terrain';
import { trackProgress } from '../src/systems/progress';
import { loadProfile, saveProfile } from '../src/systems/save';

const key = (col: number, depth: number) => depth * WORLD_COLS + col;

/** A Profile with a straight Shaft dug down column 5 from 0 to `to` m. */
function dugShaft(to: number) {
  const p = freshProfile(42);
  for (let d = 0; d < to; d++) p.dug.push(key(5, d));
  p.deepest = to;
  return p;
}

describe('earthquake', () => {
  it('fills most of the Shaft below the braced depth with Rubble, and none of it above', () => {
    const p = dugShaft(400);
    p.bracedTo = 40;
    const { filled } = earthquake(p);
    for (const k of filled) expect(Math.floor(k / WORLD_COLS)).toBeGreaterThanOrEqual(40);
    const share = filled.length / 360;
    expect(share).toBeGreaterThan(0.75);
    expect(share).toBeLessThan(0.95);
    for (let d = 0; d < 40; d++) expect(p.dug).toContain(key(5, d));
    for (const k of filled) {
      expect(p.dug).not.toContain(k);
      expect(p.rubble).toContain(k);
    }
    expect(p.quakes).toBe(1);
  });

  it('removes the Floods below the braced depth and keeps the ones above', () => {
    const p = dugShaft(100);
    p.bracedTo = 20;
    p.water = [key(5, 10), key(5, 50), key(5, 51)];
    const { drained } = earthquake(p);
    expect(p.water).toEqual([key(5, 10)]);
    expect(drained.sort()).toEqual([key(5, 50), key(5, 51)].sort());
  });

  it('still counts with nothing dug', () => {
    const p = freshProfile(1);
    expect(earthquake(p)).toEqual({ filled: [], drained: [] });
    expect(p.quakes).toBe(1);
  });

  it('gives fresh Gems: a later Earthquake rolls Rubble Gems anew', () => {
    const seed = 7;
    let differs = false;
    for (let d = 5; d < 200 && !differs; d++) {
      if (rubbleCell(seed, 1, 3, d).gem !== rubbleCell(seed, 2, 3, d).gem) differs = true;
    }
    expect(differs).toBe(true);
    const c = rubbleCell(seed, 1, 3, 80);
    expect(c.solid).toBe(true);
    expect(c.pocket).toBe(false);
    expect(c.boulder).toBe(false);
    expect(c.layer).toBe(cellAt(seed, 3, 80).layer);
    expect(RUBBLE_HARDNESS).toBe(0.5);
  });
});

describe('endRun', () => {
  it('counts Runs down, warns two Runs ahead, then shakes and starts a new countdown', () => {
    const p = dugShaft(60);
    p.quakeIn = 3;
    expect(endRun(p, 0.5)).toEqual({ kind: 'warning', runsLeft: 2 });
    expect(endRun(p, 0.5)).toEqual({ kind: 'warning', runsLeft: 1 });
    const hit = endRun(p, 0);
    expect(hit?.kind).toBe('quake');
    expect(p.quakes).toBe(1);
    expect(p.quakeIn).toBe(QUAKE_MIN_RUNS);
    expect(endRun(p, 0)).toBeNull();
  });

  it('spaces Earthquakes 6 to 10 Runs apart', () => {
    expect(nextQuakeIn(0)).toBe(QUAKE_MIN_RUNS);
    expect(nextQuakeIn(0.9999)).toBe(QUAKE_MAX_RUNS);
  });
});

describe('Shaft Supports', () => {
  it('cost more for each deeper 20 m section, and only where you have been', () => {
    const p = freshProfile(1);
    p.deepest = 45;
    p.hypeCoin = 1000;
    expect(bracePrice(p)).toBe(BRACE_PRICE);
    expect(buyBrace(p)).toBe(100);
    expect(p.bracedTo).toBe(BRACE_STEP);
    expect(bracePrice(p)).toBe(200);
    expect(buyBrace(p)).toBe(200);
    expect(p.bracedTo).toBe(40);
    expect(bracePrice(p)).toBe(300); // 40..60 starts above 45 m
    expect(buyBrace(p)).toBe(300);
    expect(bracePrice(p)).toBeNull(); // 60 m is deeper than you've been
    expect(p.hypeCoin).toBe(400);
  });

  it("can't be bought without the HypeCoin", () => {
    const p = freshProfile(1);
    p.deepest = 30;
    p.hypeCoin = 50;
    expect(buyBrace(p)).toBeNull();
    expect(p.bracedTo).toBe(0);
    expect(p.hypeCoin).toBe(50);
  });
});

describe('Aftershock', () => {
  it('is reached by living through an Earthquake', () => {
    const p = freshProfile(1);
    earthquake(p);
    expect(trackProgress(p, null).milestones.map((m) => m.id)).toEqual(['quake-1']);
  });
});

describe('saving Earthquakes', () => {
  it('round-trips Rubble, the countdown and Supports, and old saves get defaults', () => {
    const store = new Map<string, string>();
    const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
    const p = freshProfile(9);
    p.dug = [30, 45];
    p.rubble = [45, 60, 60, -1];
    p.quakeIn = 4;
    p.quakes = 3;
    p.bracedTo = 40;
    saveProfile(storage, p);
    const back = loadProfile(storage, 1);
    expect(back.rubble).toEqual([60]); // 45 is dug, so it isn't Rubble
    expect(back.quakeIn).toBe(4);
    expect(back.quakes).toBe(3);
    expect(back.bracedTo).toBe(40);

    const old = JSON.parse(store.get('digdigmars.save')!);
    for (const f of ['rubble', 'quakeIn', 'quakes', 'bracedTo']) delete old.profile[f];
    old.profile.bracedTo = 33; // not a whole section
    store.set('digdigmars.save', JSON.stringify(old));
    const legacy = loadProfile(storage, 1);
    expect(legacy.rubble).toEqual([]);
    expect(legacy.quakeIn).toBe(QUAKE_MAX_RUNS);
    expect(legacy.quakes).toBe(0);
    expect(legacy.bracedTo).toBe(20);
  });
});
