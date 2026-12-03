import { describe, expect, it } from 'vitest';
import { ESCAPE_BORE_PRICE, ESCAPE_BORE_UNLOCK_DEPTH, MAX_DEPTH, PAD_COLS } from '../src/config';

const RISE = 500; // a capped rise, to test the side-pocket landing
import { buyEscapeBore, escapeBoreUnlocked, planEscapeBore } from '../src/systems/escapeBore';
import { freshProfile } from '../src/systems/profile';

const allSolid = () => true;
const unlocked = () => {
  const p = freshProfile(1);
  p.deepest = ESCAPE_BORE_UNLOCK_DEPTH;
  return p;
};

describe('buyEscapeBore', () => {
  it('is locked until the Astronaut has reached the unlock depth', () => {
    const p = freshProfile(1);
    p.hypeCoin = ESCAPE_BORE_PRICE * 2;
    p.deepest = ESCAPE_BORE_UNLOCK_DEPTH - 1;
    expect(escapeBoreUnlocked(p)).toBe(false);
    expect(buyEscapeBore(p)).toBe(false);
    p.deepest = ESCAPE_BORE_UNLOCK_DEPTH;
    expect(buyEscapeBore(p)).toBe(true);
  });

  it('buys one when affordable', () => {
    const p = unlocked();
    p.hypeCoin = ESCAPE_BORE_PRICE + 5;
    expect(buyEscapeBore(p)).toBe(true);
    expect(p.escapeBore).toBe(true);
    expect(p.hypeCoin).toBe(5);
  });

  it('refuses when broke', () => {
    const p = unlocked();
    p.hypeCoin = ESCAPE_BORE_PRICE - 1;
    expect(buyEscapeBore(p)).toBe(false);
    expect(p.escapeBore).toBe(false);
  });

  it('carries only one at a time', () => {
    const p = unlocked();
    p.hypeCoin = ESCAPE_BORE_PRICE * 3;
    buyEscapeBore(p);
    expect(buyEscapeBore(p)).toBe(false);
    expect(p.hypeCoin).toBe(ESCAPE_BORE_PRICE * 2);
  });
});

const has = (plan: { carve: { col: number; depth: number }[] }, col: number, depth: number) =>
  plan.carve.some((s) => s.col === col && s.depth === depth);

describe('planEscapeBore', () => {
  it('from shallower than the rise, reaches the Surface and carves the whole column', () => {
    const plan = planEscapeBore(5, 40, allSolid);
    expect(plan.reachesSurface).toBe(true);
    expect(plan.carve.map((s) => s.depth)).toEqual(Array.from({ length: 40 }, (_, i) => i));
  });

  it('by default bores all the way to the Surface, however deep', () => {
    const plan = planEscapeBore(6, MAX_DEPTH - 1, allSolid);
    expect(plan.reachesSurface).toBe(true);
    expect(plan.carve.length).toBe(MAX_DEPTH - 1);
    expect(ESCAPE_BORE_PRICE).toBe(2000);
  });

  it('never carves the landing pad', () => {
    const plan = planEscapeBore(PAD_COLS - 1, 30, allSolid);
    expect(has(plan, PAD_COLS - 1, 0)).toBe(false);
    expect(has(plan, PAD_COLS - 1, 1)).toBe(true);
  });

  it('with a capped rise, from deep down, rises that far and opens a pocket left and right to land in', () => {
    const from = 800;
    const land = from - RISE;
    const plan = planEscapeBore(4, from, allSolid, RISE);
    expect(plan.reachesSurface).toBe(false);
    expect(plan.land.depth).toBe(land);
    expect(Math.abs(plan.land.col - 4)).toBe(1); // in a side pocket, not over the Shaft
    expect(has(plan, 3, land)).toBe(true);
    expect(has(plan, 5, land)).toBe(true);
    expect(has(plan, 4, land + 1)).toBe(true); // the new Shaft is open all the way down
    expect(has(plan, 4, from - 1)).toBe(true);
    expect(has(plan, 3, land + 1)).toBe(false); // the pocket's floor stays rock
  });

  it('at the edge of the world, opens only the pocket that fits', () => {
    const plan = planEscapeBore(0, 800, allSolid, RISE);
    expect(plan.land.col).toBe(1);
    expect(plan.carve.some((s) => s.col < 0)).toBe(false);
  });

  it('lands in the pocket that has a floor, or lower if neither does', () => {
    const from = 800;
    const land = from - RISE;
    expect(planEscapeBore(4, from, (c, d) => !(c === 3 && d === land + 1), RISE).land).toEqual({ col: 5, depth: land });
    const cave = (_c: number, d: number) => d !== land + 1 && d !== land + 2;
    expect(planEscapeBore(4, from, cave, RISE).land.depth).toBe(land + 2);
  });
});

describe('saving a carried Escape Bore', () => {
  it('survives a save and load, and old saves start without one', async () => {
    const { loadProfile, saveProfile } = await import('../src/systems/save');
    const store = new Map<string, string>();
    const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
    const p = freshProfile(7);
    p.escapeBore = true;
    saveProfile(storage, p);
    expect(loadProfile(storage, 1).escapeBore).toBe(true);

    const old = JSON.parse(store.get('digdigmars.save')!);
    delete old.profile.escapeBore;
    store.set('digdigmars.save', JSON.stringify(old));
    expect(loadProfile(storage, 1).escapeBore).toBe(false);
  });
});
