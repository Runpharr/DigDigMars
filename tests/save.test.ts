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
    expect(p.upgrades.drill).toBe(49); // clamped to the top level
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

describe('saving Milestones and Missions', () => {
  it('round-trips them, and old saves start empty', async () => {
    const { freshProfile } = await import('../src/systems/profile');
    const { refreshMissions } = await import('../src/systems/missions');
    const { loadProfile, saveProfile } = await import('../src/systems/save');
    const store = new Map<string, string>();
    const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
    const p = freshProfile(9);
    p.milestones = ['depth-25', 'bogus'];
    p.gemsFound = { dustOpal: 4 };
    refreshMissions(p, new Date(2026, 11, 2));
    saveProfile(storage, p);
    const back = loadProfile(storage, 1);
    expect(back.milestones).toEqual(['depth-25']);
    expect(back.gemsFound).toEqual({ dustOpal: 4 });
    expect(back.missions.daily).toHaveLength(3);

    const old = JSON.parse(store.get('digdigmars.save')!);
    delete old.profile.milestones;
    delete old.profile.missions;
    delete old.profile.gemsFound;
    store.set('digdigmars.save', JSON.stringify(old));
    const legacy = loadProfile(storage, 1);
    expect(legacy.milestones).toEqual([]);
    expect(legacy.missions.daily).toEqual([]);
  });
});

describe('saving Floods', () => {
  it('round-trips Flood tiles and pockets burst, and old saves start dry', async () => {
    const { freshProfile } = await import('../src/systems/profile');
    const { loadProfile, saveProfile } = await import('../src/systems/save');
    const store = new Map<string, string>();
    const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
    const p = freshProfile(9);
    p.water = [600, 615, 615, -3, 1.5] as number[];
    p.pocketsBurst = 2;
    saveProfile(storage, p);
    const back = loadProfile(storage, 1);
    expect(back.water).toEqual([600, 615]);
    expect(back.pocketsBurst).toBe(2);

    const old = JSON.parse(store.get('digdigmars.save')!);
    delete old.profile.water;
    delete old.profile.pocketsBurst;
    store.set('digdigmars.save', JSON.stringify(old));
    const legacy = loadProfile(storage, 1);
    expect(legacy.water).toEqual([]);
    expect(legacy.pocketsBurst).toBe(0);
  });
});
