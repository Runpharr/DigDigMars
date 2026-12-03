// The one place that reads and writes saved progress. Versioned, and safe against bad data.
import { BRACE_STEP, GEMS, QUAKE_MAX_RUNS, UPGRADES } from '../config';
import { MILESTONES } from './milestones';
import { sanitizeBoard } from './missions';
import { freshProfile, type Cargo, type Profile } from './profile';

export const SAVE_KEY = 'digdigmars.save';
export const SAVE_VERSION = 1;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function saveProfile(storage: StorageLike, profile: Profile): void {
  try {
    storage.setItem(SAVE_KEY, JSON.stringify({ version: SAVE_VERSION, profile }));
  } catch {
    // Storage full or blocked (private mode): keep playing without saving.
  }
}

/** Load the saved Profile, or a fresh one if there is none or it can't be trusted. */
export function loadProfile(storage: StorageLike, newSeed: number): Profile {
  try {
    const raw = storage.getItem(SAVE_KEY);
    if (!raw) return freshProfile(newSeed);
    const profile = migrate(JSON.parse(raw));
    return profile ? sanitize(profile, newSeed) : freshProfile(newSeed);
  } catch {
    return freshProfile(newSeed);
  }
}

/** Bring older save files up to SAVE_VERSION. Returns null for files we can't read. */
function migrate(data: unknown): Record<string, unknown> | null {
  if (!isObject(data) || typeof data.version !== 'number') return null;
  switch (data.version) {
    case 1:
      return isObject(data.profile) ? data.profile : null;
    default:
      return null; // a newer or unknown format
  }
}

function sanitize(raw: Record<string, unknown>, newSeed: number): Profile {
  const base = freshProfile(isInt(raw.seed) ? (raw.seed as number) : newSeed);
  const num = (v: unknown, fallback: number) =>
    typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : fallback;

  const upgrades = { ...base.upgrades };
  const savedUpgrades = raw.upgrades;
  if (isObject(savedUpgrades)) {
    for (const def of UPGRADES) {
      const lvl = savedUpgrades[def.id];
      if (isInt(lvl)) upgrades[def.id] = Math.min(Math.max(lvl as number, 0), def.levels.length - 1);
    }
  }

  const gemCounts = (saved: unknown): Cargo => {
    const out: Cargo = {};
    if (isObject(saved)) {
      for (const g of GEMS) {
        const n = saved[g.id];
        if (isInt(n) && (n as number) > 0) out[g.id] = n as number;
      }
    }
    return out;
  };
  const cargo = gemCounts(raw.cargo);
  const known = new Set(MILESTONES.map((m) => m.id));
  const milestones = Array.isArray(raw.milestones)
    ? [...new Set(raw.milestones.filter((id): id is string => typeof id === 'string' && known.has(id)))]
    : [];

  const tiles = (v: unknown) => (Array.isArray(v) ? [...new Set(v.filter((n): n is number => isInt(n) && n >= 0))] : []);
  const dug = tiles(raw.dug);
  const water = tiles(raw.water);
  const dugSet = new Set(dug);
  const rubble = tiles(raw.rubble).filter((k) => !dugSet.has(k));
  const count = (v: unknown) => (isInt(v) && (v as number) > 0 ? (v as number) : 0);

  return {
    hypeCoin: num(raw.hypeCoin, base.hypeCoin),
    upgrades,
    deepest: num(raw.deepest, 0),
    seed: base.seed,
    fuel: num(raw.fuel, base.fuel),
    hull: num(raw.hull, base.hull),
    cargo,
    dug,
    water,
    rubble,
    quakeIn: isInt(raw.quakeIn) && (raw.quakeIn as number) >= 1 ? Math.min(raw.quakeIn as number, QUAKE_MAX_RUNS) : base.quakeIn,
    quakes: count(raw.quakes),
    bracedTo: Math.floor(num(raw.bracedTo, 0) / BRACE_STEP) * BRACE_STEP,
    escapeBore: raw.escapeBore === true,
    lifetimeMined: num(raw.lifetimeMined, 0),
    gemsFound: gemCounts(raw.gemsFound),
    pocketsBurst: isInt(raw.pocketsBurst) && (raw.pocketsBurst as number) > 0 ? (raw.pocketsBurst as number) : 0,
    milestones,
    missions: sanitizeBoard(raw.missions),
  };
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isInt(v: unknown): boolean {
  return typeof v === 'number' && Number.isInteger(v);
}
