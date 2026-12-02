import { describe, expect, it } from 'vitest';
import { ESCAPE_BORE_PRICE, ESCAPE_BORE_RISE, PAD_COLS } from '../src/config';
import { buyEscapeBore, planEscapeBore } from '../src/systems/escapeBore';
import { freshProfile } from '../src/systems/profile';

const allSolid = () => true;

describe('buyEscapeBore', () => {
  it('buys one when affordable', () => {
    const p = freshProfile(1);
    p.hypeCoin = ESCAPE_BORE_PRICE + 5;
    expect(buyEscapeBore(p)).toBe(true);
    expect(p.escapeBore).toBe(true);
    expect(p.hypeCoin).toBe(5);
  });

  it('refuses when broke', () => {
    const p = freshProfile(1);
    p.hypeCoin = ESCAPE_BORE_PRICE - 1;
    expect(buyEscapeBore(p)).toBe(false);
    expect(p.escapeBore).toBe(false);
  });

  it('carries only one at a time', () => {
    const p = freshProfile(1);
    p.hypeCoin = ESCAPE_BORE_PRICE * 3;
    buyEscapeBore(p);
    expect(buyEscapeBore(p)).toBe(false);
    expect(p.hypeCoin).toBe(ESCAPE_BORE_PRICE * 2);
  });
});

describe('planEscapeBore', () => {
  it('from shallower than the rise, reaches the Surface and carves the whole column', () => {
    const plan = planEscapeBore(5, 40, allSolid);
    expect(plan.reachesSurface).toBe(true);
    expect(plan.carve).toEqual(Array.from({ length: 40 }, (_, i) => i)); // depths 0..39
  });

  it('never carves the landing pad', () => {
    const plan = planEscapeBore(PAD_COLS - 1, 30, allSolid);
    expect(plan.reachesSurface).toBe(true);
    expect(plan.carve).not.toContain(0);
    expect(plan.carve).toContain(1);
  });

  it('from deep down, rises ESCAPE_BORE_RISE and leaves a plug under the CyberRig', () => {
    const from = 800;
    const plan = planEscapeBore(4, from, allSolid);
    const land = from - ESCAPE_BORE_RISE;
    expect(plan.reachesSurface).toBe(false);
    expect(plan.landDepth).toBe(land);
    expect(plan.carve).toContain(land);
    expect(plan.carve).not.toContain(land + 1); // the plug it stands on
    expect(plan.carve).toContain(land + 2);
    expect(plan.carve).toContain(from - 1);
    expect(plan.carve).not.toContain(from);
  });

  it('lands lower when the plug spot is open (a cave), so the CyberRig still has a floor', () => {
    const from = 800;
    const land = from - ESCAPE_BORE_RISE;
    const solid = (depth: number) => depth !== land + 1 && depth !== land + 2;
    const plan = planEscapeBore(4, from, solid);
    expect(plan.landDepth).toBe(land + 2);
    expect(plan.carve).not.toContain(land + 3);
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
