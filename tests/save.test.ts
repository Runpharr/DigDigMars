import { describe, expect, it } from 'vitest';
import { freshProfile } from '../src/systems/profile';
import { SAVE_KEY, SAVE_VERSION, loadProfile, saveProfile, type StorageLike } from '../src/systems/save';

function memoryStorage(initial: Record<string, string> = {}): StorageLike & { data: Record<string, string> } {
  const data = { ...initial };
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => {
      data[k] = v;
    },
  };
}

describe('save', () => {
  it('round-trips a Profile', () => {
    const storage = memoryStorage();
    const p = freshProfile(123);
    p.hypeCoin = 456;
    p.upgrades.cargo = 2;
    p.cargo = { dustOpal: 3 };
    p.dug = [7, 22, 37];
    p.deepest = 40;
    saveProfile(storage, p);
    expect(loadProfile(storage, 999)).toEqual(p);
  });

  it('starts fresh with the new seed when there is no save', () => {
    expect(loadProfile(memoryStorage(), 77)).toEqual(freshProfile(77));
  });

  it('starts fresh when the save is corrupted', () => {
    const storage = memoryStorage({ [SAVE_KEY]: '{not json' });
    expect(loadProfile(storage, 5)).toEqual(freshProfile(5));
  });

  it('starts fresh for an unknown save version', () => {
    const storage = memoryStorage({ [SAVE_KEY]: JSON.stringify({ version: SAVE_VERSION + 1, profile: {} }) });
    expect(loadProfile(storage, 5)).toEqual(freshProfile(5));
  });

  it('repairs bad fields instead of crashing', () => {
    const storage = memoryStorage({
      [SAVE_KEY]: JSON.stringify({
        version: SAVE_VERSION,
        profile: {
          seed: 10,
          hypeCoin: -50,
          upgrades: { drill: 99, fuel: 'lots' },
          cargo: { rustQuartz: 2, fakeGem: 5, dustOpal: -1 },
          dug: [1, 'x', -3, 4],
          fuel: null,
        },
      }),
    });
    const p = loadProfile(storage, 5);
    const fresh = freshProfile(10);
    expect(p.seed).toBe(10);
    expect(p.hypeCoin).toBe(0);
    expect(p.upgrades.drill).toBe(4);
    expect(p.upgrades.fuel).toBe(0);
    expect(p.cargo).toEqual({ rustQuartz: 2 });
    expect(p.dug).toEqual([1, 4]);
    expect(p.fuel).toBe(fresh.fuel);
  });

  it('keeps playing if storage throws', () => {
    const broken: StorageLike = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('full');
      },
    };
    expect(() => saveProfile(broken, freshProfile(1))).not.toThrow();
    expect(loadProfile(broken, 3)).toEqual(freshProfile(3));
  });
});
