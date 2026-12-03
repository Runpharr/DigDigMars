// Selling, refuelling, repairs and Upgrades. Pure logic: no Phaser.
import {
  FREE_FUEL_FLOOR, FUEL_PRICE, GEMS, REPAIR_PRICE, UPGRADES,
  type GemId, type UpgradeId,
} from '../config';
import type { Cargo, Profile, Upgrades } from './profile';

export interface RigStats {
  drillSpeed: number;
  maxFuel: number;
  cargoCapacity: number;
  maxHull: number;
  maxRise: number; // top climb speed, px/s
}

function upgradeDef(id: UpgradeId) {
  return UPGRADES.find((u) => u.id === id)!;
}

export function rigStats(upgrades: Upgrades): RigStats {
  const at = (id: UpgradeId) => {
    const def = upgradeDef(id);
    return def.levels[Math.min(upgrades[id], def.levels.length - 1)];
  };
  return { drillSpeed: at('drill'), maxFuel: at('fuel'), cargoCapacity: at('cargo'), maxHull: at('hull'), maxRise: at('jets') };
}

export function gemDef(id: GemId) {
  return GEMS.find((g) => g.id === id)!;
}

export function cargoValue(cargo: Cargo): number {
  let total = 0;
  for (const [id, count] of Object.entries(cargo)) total += gemDef(id as GemId).value * (count ?? 0);
  return total;
}

export function cargoCount(cargo: Cargo): number {
  return Object.values(cargo).reduce<number>((sum, n) => sum + (n ?? 0), 0);
}

/** Sell every Gem in cargo. Returns the HypeCoin earned. */
export function sellAll(profile: Profile): number {
  const earned = cargoValue(profile.cargo);
  profile.hypeCoin += earned;
  profile.cargo = {};
  return earned;
}

export interface Quote {
  amount: number; // units of Fuel or Hull
  cost: number; // HypeCoin
}

/**
 * Fill as much of the tank as the Astronaut can afford.
 * When they are broke and nearly empty, the Boss tops them up to FREE_FUEL_FLOOR for free,
 * so the game can never get stuck.
 */
export function refuelQuote(profile: Profile, stats: RigStats): Quote {
  const missing = Math.max(0, Math.floor(stats.maxFuel - profile.fuel));
  const affordable = Math.min(missing, Math.floor(profile.hypeCoin / FUEL_PRICE));
  const freeFloor = Math.max(0, Math.ceil(Math.min(stats.maxFuel, FREE_FUEL_FLOOR) - profile.fuel));
  if (affordable < freeFloor) return { amount: freeFloor, cost: 0 };
  return { amount: affordable, cost: Math.ceil(affordable * FUEL_PRICE) };
}

export function refuel(profile: Profile, stats: RigStats): Quote {
  const q = refuelQuote(profile, stats);
  profile.fuel = Math.min(stats.maxFuel, profile.fuel + q.amount);
  profile.hypeCoin = Math.max(0, profile.hypeCoin - q.cost);
  return q;
}

export function repairQuote(profile: Profile, stats: RigStats): Quote {
  const missing = Math.max(0, Math.ceil(stats.maxHull - profile.hull));
  const amount = Math.min(missing, Math.floor(profile.hypeCoin / REPAIR_PRICE));
  return { amount, cost: Math.ceil(amount * REPAIR_PRICE) };
}

export function repair(profile: Profile, stats: RigStats): Quote {
  const q = repairQuote(profile, stats);
  profile.hull = Math.min(stats.maxHull, profile.hull + q.amount);
  profile.hypeCoin = Math.max(0, profile.hypeCoin - q.cost);
  return q;
}

/** Price of the next level, or null at max level. */
export function upgradePrice(id: UpgradeId, level: number): number | null {
  const def = upgradeDef(id);
  return level < def.prices.length ? def.prices[level] : null;
}

/** Buy the next level if affordable. A bigger Fuel Tank or Hull also adds the extra capacity. */
export function buyUpgrade(profile: Profile, id: UpgradeId): boolean {
  const price = upgradePrice(id, profile.upgrades[id]);
  if (price === null || profile.hypeCoin < price) return false;
  const before = rigStats(profile.upgrades);
  profile.hypeCoin -= price;
  profile.upgrades[id] += 1;
  const after = rigStats(profile.upgrades);
  if (id === 'fuel') profile.fuel += after.maxFuel - before.maxFuel;
  if (id === 'hull') profile.hull += after.maxHull - before.maxHull;
  return true;
}
